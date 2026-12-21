import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BrowserBeforeLeaveHandler } from '@jetcrab/pi-desk-sdk/browser'
import type {
  L2McpServerConfig,
  L2McpSettings
} from '@common/l2_biz/pi-settings/l2-pi-settings-contract'
import { useL4ConfirmDialog } from '@client/l4_foundation/ui/l4-confirm-dialog'
import { createL2PiSettingsBiz, parseL2McpImport } from '../l2-pi-settings-biz'
import {
  buildL2McpDraft,
  createL2McpDraft,
  isL2McpShorthand,
  L2McpInputError,
  validateL2McpImport,
  type L2McpDraft,
  type L2McpSettingsRow
} from '../l2-pi-settings-model'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'

export type L2McpEditor =
  | { kind: 'manual'; draft: L2McpDraft; initial: string }
  | {
      kind: 'json'
      text: string
      preview: Record<string, L2McpServerConfig> | null
      overwrite: boolean
    }

function errorMessage(cause: unknown): string {
  return cause instanceof Error ? cause.message : '请求失败，请重试。'
}

export interface L2McpCheck {
  loading: boolean
  output?: string
  error?: string
}

export interface L2PiSettingsController {
  cwd: string | null
  displayCwd: string | null
  ready: boolean
  mcp: L2McpSettings | null
  editor: L2McpEditor | null
  setOverwrite(overwrite: boolean): void
  loading: boolean
  pending: boolean
  loadError: string | null
  error: { field: string; message: string } | null
  notice: string | null
  checks: ReadonlyMap<string, L2McpCheck>
  rows: L2McpSettingsRow[]
  dirty: boolean
  dialog: React.JSX.Element | null
  retry(): void
  cancelEdit(): Promise<void>
  setCwd(cwd: string | null): Promise<void>
  startManual(row?: L2McpSettingsRow): void
  setEnabled(row: L2McpSettingsRow, enabled: boolean): Promise<void>
  runCheck(name: string): Promise<void>
  updateDraft(patch: Partial<L2McpDraft>): void
  updateJson(text: string): void
  saveEditor(testConnection?: boolean): Promise<void>
  remove(name: string): Promise<void>
  beforeLeave(): Promise<boolean>
}

export function useL2PiSettings(
  clientId: string,
  onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
): L2PiSettingsController {
  const t = useL2PiSettingsText()
  const biz = useMemo(() => createL2PiSettingsBiz(clientId), [clientId])
  const { confirm, dialog } = useL4ConfirmDialog()
  const [cwd, setCwdState] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<{ cwd: string | null; data: L2McpSettings } | null>(null)
  const mcp = snapshot?.data ?? null
  const displayCwd = snapshot ? snapshot.cwd : cwd
  const [editor, setEditor] = useState<L2McpEditor | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<{ field: string; message: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [checks, setChecks] = useState<Map<string, L2McpCheck>>(() => new Map())
  const controller = useRef<AbortController | null>(null)
  const epoch = useRef(0)
  const confirmRef = useRef(confirm)
  const textRef = useRef(t)
  useEffect(() => {
    confirmRef.current = confirm
    textRef.current = t
  }, [confirm, t])
  const ready = snapshot !== null && snapshot.cwd === cwd && !loading && !loadError
  const dirty =
    ready &&
    ((editor?.kind === 'manual' && JSON.stringify(editor.draft) !== editor.initial) ||
      (editor?.kind === 'json' && Boolean(editor.text)))

  const beforeLeave = useCallback(async (): Promise<boolean> => {
    if (pending) return false
    if (
      dirty &&
      !(await confirmRef.current({
        title: textRef.current('放弃未保存的修改？'),
        description: textRef.current('当前修改尚未保存。放弃后将保留已保存的配置。'),
        confirmLabel: textRef.current('放弃修改')
      }))
    )
      return false
    setEditor(null)
    setError(null)
    return true
  }, [dirty, pending])

  useEffect(() => {
    onBeforeLeaveChange(beforeLeave)
    return () => onBeforeLeaveChange(null)
  }, [beforeLeave, onBeforeLeaveChange])

  const load = useCallback(
    async (signal: AbortSignal, currentEpoch: number, resetEditor = false): Promise<boolean> => {
      setLoading(true)
      setLoadError(null)
      try {
        const result = await biz.getMcp(cwd, signal)
        if (signal.aborted || epoch.current !== currentEpoch) return false
        setSnapshot({ cwd, data: result })
        if (resetEditor) {
          setEditor(null)
          setChecks(new Map())
        }
        return true
      } catch (cause) {
        if (!signal.aborted && epoch.current === currentEpoch) {
          console.warn('[Pi Desk][MCP] 读取配置失败', { cwd, message: errorMessage(cause) })
          setLoadError(errorMessage(cause))
        }
        return false
      } finally {
        if (!signal.aborted && epoch.current === currentEpoch) setLoading(false)
      }
    },
    [biz, cwd]
  )

  useEffect(() => {
    const current = new AbortController()
    controller.current = current
    const currentEpoch = ++epoch.current
    void load(current.signal, currentEpoch, true)
    return () => current.abort()
  }, [load])

  const retry = (): void => {
    if (controller.current)
      void load(controller.current.signal, epoch.current, snapshot?.cwd !== cwd)
  }

  const cancelEdit = async (): Promise<void> => {
    await beforeLeave()
  }

  const setCwd = async (next: string | null): Promise<void> => {
    if (next === cwd || !(await beforeLeave())) return
    controller.current?.abort()
    setError(null)
    setNotice(null)
    setChecks(new Map())
    setLoadError(null)
    setLoading(true)
    setCwdState(next)
  }

  const startManual = (row?: L2McpSettingsRow): void => {
    const draft = createL2McpDraft(
      row?.name ?? null,
      row ? { ...row.local, enabled: row.config.enabled !== false } : undefined
    )
    setError(null)
    setNotice(null)
    setEditor({ kind: 'manual', draft, initial: JSON.stringify(draft) })
  }

  const updateDraft = (patch: Partial<L2McpDraft>): void => {
    setEditor((current) =>
      current?.kind === 'manual' ? { ...current, draft: { ...current.draft, ...patch } } : current
    )
    setError(null)
    setNotice(null)
  }

  const setOverwrite = (overwrite: boolean): void => {
    if (editor?.kind === 'json') setEditor({ ...editor, overwrite })
  }

  const updateJson = (text: string): void => {
    if (!mcp) return
    setNotice(null)
    setError(null)
    let preview = null
    if (text.trim()) {
      try {
        const servers = parseL2McpImport(text)
        validateL2McpImport(servers, cwd, mcp.inherited)
        preview = servers
      } catch (cause) {
        setError({ field: 'json', message: errorMessage(cause) })
      }
    }
    setEditor({ kind: 'json', text, preview, overwrite: false })
  }

  const mutation = async (
    action: (signal: AbortSignal) => Promise<unknown>,
    changedNames: string[]
  ): Promise<boolean> => {
    const signal = controller.current?.signal
    if (!signal || !ready || pending) return false
    const currentEpoch = epoch.current
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await action(signal)
      if (signal.aborted || epoch.current !== currentEpoch) return false
      setEditor(null)
      setChecks((current) => {
        const next = new Map(current)
        for (const name of changedNames) next.delete(name)
        return next
      })
      setNotice('已保存。新会话使用新配置；已有会话需重载 Pi 配置。')
      // 保留展示快照；重新读取完成前由 ready 阻止旧配置参与下一次写入。
      return await load(signal, currentEpoch)
    } catch (cause) {
      if (!signal.aborted && epoch.current === currentEpoch)
        setError({
          field: cause instanceof L2McpInputError ? cause.field : 'save',
          message: errorMessage(cause)
        })
      return false
    } finally {
      if (!signal.aborted && epoch.current === currentEpoch) setPending(false)
    }
  }

  const setEnabled = async (row: L2McpSettingsRow, enabled: boolean): Promise<void> => {
    // 继承项只写项目简写，不能把生效配置里的全局连接参数复制到项目。
    const servers = { [row.name]: { ...row.local, enabled } }
    await mutation((signal) => biz.replaceMcp({ cwd, servers }, signal), [row.name])
  }

  const saveEditor = async (testConnection = false): Promise<void> => {
    if (!editor || !mcp || !ready || pending) return
    if (
      testConnection &&
      (editor.kind !== 'manual' || !editor.draft.enabled || mcp.projectTrusted === false)
    )
      return
    try {
      const servers =
        editor.kind === 'manual'
          ? buildL2McpDraft(
              editor.draft,
              editor.draft.originalName ? mcp.local[editor.draft.originalName] : undefined
            )
          : editor.preview
      if (!servers) return
      const collisions = Object.keys(servers).filter((name) => Object.hasOwn(mcp.local, name))
      if (editor.kind === 'json' && collisions.length && !editor.overwrite) {
        throw new L2McpInputError('json', '请明确勾选替换已有配置。')
      }
      if (
        editor.kind === 'manual' &&
        collisions.some((name) => name !== editor.draft.originalName)
      ) {
        throw new L2McpInputError('name', '该名称已存在，请编辑已有服务或使用其他名称。')
      }
      const saved = await mutation(
        (signal) => biz.replaceMcp({ cwd, servers }, signal),
        Object.keys(servers)
      )
      if (saved && testConnection && editor.kind === 'manual') {
        await runCheck(editor.draft.name.trim())
      }
    } catch (cause) {
      setError({
        field: cause instanceof L2McpInputError ? cause.field : 'save',
        message: errorMessage(cause)
      })
    }
  }

  const remove = async (name: string): Promise<void> => {
    if (!mcp || !ready || pending || !Object.hasOwn(mcp.local, name)) return
    const restore = cwd !== null && Object.hasOwn(mcp.inherited, name)
    if (
      !(await confirmRef.current({
        title: `${textRef.current(restore ? '恢复全局配置' : '删除服务')} · ${name}`,
        description: textRef.current(
          restore ? '删除本项目配置后，将恢复使用同名全局配置。' : '此范围内的服务配置将被删除。'
        ),
        confirmLabel: textRef.current(restore ? '恢复全局配置' : '删除服务')
      }))
    )
      return
    await mutation((signal) => biz.deleteMcp(cwd, name, signal), [name])
  }

  const runCheck = async (name: string): Promise<void> => {
    const signal = controller.current?.signal
    if (!signal || signal.aborted || !ready || !mcp || mcp.projectTrusted === false) return
    const checking = { loading: true }
    setChecks((current) => new Map(current).set(name, checking))
    let result: L2McpCheck
    try {
      const { output } = await biz.checkMcp(cwd, name, signal)
      result = { loading: false, output: output.slice(0, 32768) }
    } catch (cause) {
      result = { loading: false, error: errorMessage(cause) }
    }
    if (signal.aborted) return
    // 修改或移除服务后，旧连接的结果不再适用于该行。
    setChecks((current) =>
      current.get(name) === checking ? new Map(current).set(name, result) : current
    )
  }

  const rows = mcp
    ? [...new Set([...Object.keys(mcp.inherited), ...Object.keys(mcp.local)])].map((name) => {
        const local = mcp.local[name]
        const inherited = mcp.inherited[name]
        const shorthand = Boolean(local && inherited && isL2McpShorthand(local))
        return {
          name,
          config: shorthand ? { ...inherited, ...local } : (local ?? inherited),
          local: local ?? null,
          source:
            displayCwd === null
              ? '全局'
              : local
                ? inherited
                  ? '项目覆盖'
                  : '仅此项目'
                : '继承全局'
        }
      })
    : []

  return {
    cwd,
    displayCwd,
    ready,
    mcp,
    editor,
    setOverwrite,
    loading,
    pending,
    loadError,
    error,
    notice,
    checks,
    rows,
    dirty,
    dialog,
    retry,
    cancelEdit,
    setCwd,
    startManual,
    setEnabled,
    runCheck,
    updateDraft,
    updateJson,
    saveEditor,
    remove,
    beforeLeave
  }
}
