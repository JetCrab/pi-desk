import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  copyBrowserText,
  type BrowserPluginHost,
  type BrowserSessionSidebarTabTarget,
  type PluginJsonObject
} from '@jetcrab/pi-desk-sdk/browser'
import {
  getWorkspaceSubmissions,
  reconcileWorkspaceSubmissions,
  sameWorkspaceSource,
  submitWorkspaceCommand,
  subscribeWorkspaceChanged,
  subscribeWorkspaceSubmissions,
  withWorkspaceSnapshotTimeout,
  type WorkspaceSubmission
} from './browser-runtime.js'
import type {
  JsonValue,
  WorkspaceCommandSummary,
  WorkspaceService,
  WorkspaceSnapshot,
  WorkspaceSnapshotItem
} from './contract.js'
import { useServiceInspections } from './l2-workspace-inspections.js'
import {
  initialWorkspaceForm,
  parseWorkspaceForm,
  type WorkspaceCommandDraft,
  type WorkspaceDetailTab,
  type WorkspaceDialogState,
  type WorkspaceFormValue
} from './l2-workspace-browser-model.js'

function snapshotFrom(value: PluginJsonObject): WorkspaceSnapshot {
  if (!Array.isArray(value.definitions) || !Array.isArray(value.workspaces)) {
    throw new Error('工作区快照格式无效')
  }
  return value as unknown as WorkspaceSnapshot
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export type WorkspaceBrowserController = {
  snapshot: WorkspaceSnapshot | null
  services: Record<string, WorkspaceService>
  refreshing: boolean
  error: string | null
  pending: string | null
  connectionReady: boolean
  dialog: WorkspaceDialogState | null
  workspace: WorkspaceSnapshotItem | null
  command: WorkspaceCommandSummary | null
  commandInvalid: boolean
  commandRunning: boolean
  commandSubmitting: boolean
  submissions: readonly WorkspaceSubmission[]
  refresh(): Promise<WorkspaceSnapshot | null>
  openDetail(workspaceId: string): void
  closeDetail(): void
  selectTab(tab: WorkspaceDetailTab): void
  openCommand(item: WorkspaceSnapshotItem, commandId: string): void
  backToDetail(): void
  setValue(name: string, value: WorkspaceFormValue): void
  executeCommand(): void
  confirmCommand(): Promise<void>
  cancelConfirm(): void
  switchActive(item: WorkspaceSnapshotItem): Promise<void>
  goToSourceSession(): Promise<void>
  previewProject(): void
  copyWorkspace(target: 'root' | 'url'): Promise<void>
}

export function useWorkspaceBrowserBiz(
  target: BrowserSessionSidebarTabTarget,
  host: BrowserPluginHost,
  signal: AbortSignal
): WorkspaceBrowserController {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null)
  const [dialog, setDialog] = useState<WorkspaceDialogState | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const pendingRef = useRef<string | null>(null)
  const refreshEpoch = useRef(0)
  const invokeService = useCallback(
    (ref: string): Promise<PluginJsonObject> =>
      host.piDesk.invokeSession(target.source, 'inspect', { workspace: ref }),
    [host, target.source]
  )
  const { services, inspect, clearInspections } = useServiceInspections(invokeService, signal)
  const allSubmissions = useSyncExternalStore(
    subscribeWorkspaceSubmissions,
    getWorkspaceSubmissions,
    getWorkspaceSubmissions
  )
  const submissions = allSubmissions.filter((item) =>
    sameWorkspaceSource(item.source, target.source)
  )
  const connectionReady = useSyncExternalStore(
    host.connection.subscribe,
    () => host.connection.getSnapshot().status === 'ready',
    () => false
  )

  const invoke = useCallback(
    (method: string, input: PluginJsonObject = {}): Promise<PluginJsonObject> =>
      host.piDesk.invokeSession(target.source, method, input),
    [host, target.source]
  )

  const applySnapshot = useCallback(
    (next: WorkspaceSnapshot): void => {
      setSnapshot(next)
      reconcileWorkspaceSubmissions(target.source, next)
      setDialog((current) => {
        if (!current) return null
        const item = next.workspaces.find((entry) => entry.id === current.workspaceId)
        if (!item) return null
        // 手工表单只绑定打开时的 assignment，不能悄悄接管重新分配后的工作区。
        if (current.command) {
          const selected = next.definitions
            .find((entry) => entry.id === item.definition)
            ?.commands.find((entry) => entry.id === current.command?.commandId)
          if (
            current.command.workspaceRef !== (item.workspaceRef ?? item.id) ||
            !selected?.from.includes(item.status)
          ) {
            return { ...current, tab: 'overview', command: null }
          }
        }
        return current
      })
    },
    [target.source]
  )

  const refresh = useCallback(
    async (affected?: string | null): Promise<WorkspaceSnapshot | null> => {
      if (signal.aborted) return null
      const epoch = ++refreshEpoch.current
      setRefreshing(true)
      try {
        const next = snapshotFrom(await withWorkspaceSnapshotTimeout(invoke('snapshot')))
        if (signal.aborted || epoch !== refreshEpoch.current) return null
        setRefreshError(null)
        applySnapshot(next)
        void inspect(next, affected)
        return next
      } catch (cause) {
        if (!signal.aborted && epoch === refreshEpoch.current) {
          console.warn('[workspace] 读取工作区失败', {
            workId: target.source.workId,
            error: messageOf(cause)
          })
          clearInspections()
          setRefreshError(messageOf(cause))
        }
        return null
      } finally {
        if (!signal.aborted && epoch === refreshEpoch.current) setRefreshing(false)
      }
    },
    [applySnapshot, invoke, inspect, clearInspections, signal, target.source.workId]
  )

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      if (connectionReady) {
        void refresh()
      } else {
        clearInspections()
        setDialog((current) =>
          current?.command?.confirmation
            ? { ...current, command: { ...current.command, confirmation: null } }
            : current
        )
      }
    })
    const unsubscribe = subscribeWorkspaceChanged((event) => {
      const source = target.source
      if (
        connectionReady &&
        event.source.workId === source.workId &&
        event.source.sessionId === source.sessionId &&
        event.source.branchId === source.branchId
      ) {
        void refresh(event.workspaceId)
      }
    })
    return () => {
      active = false
      refreshEpoch.current += 1
      unsubscribe()
    }
  }, [connectionReady, refresh, clearInspections, target.source])

  const workspace = snapshot?.workspaces.find((item) => item.id === dialog?.workspaceId) ?? null
  const definition = snapshot?.definitions.find((item) => item.id === workspace?.definition)
  const command =
    definition?.commands.find((item) => item.id === dialog?.command?.commandId) ?? null
  const submission = submissions.find((item) => item.workspaceId === workspace?.id)
  const commandSubmitting = Boolean(submission && !submission.error)
  const commandRunning = Boolean(
    workspace?.occupation?.operations.some((operation) => operation.result === null)
  )
  const commandInvalid = Boolean(
    dialog?.command &&
    (!workspace ||
      !command ||
      dialog.command.workspaceRef !== (workspace.workspaceRef ?? workspace.id) ||
      !command.from.includes(workspace.status))
  )

  function beginAction(key: string): boolean {
    if (pendingRef.current || !connectionReady || signal.aborted) return false
    pendingRef.current = key
    setPending(key)
    setActionError(null)
    return true
  }

  function endAction(): void {
    pendingRef.current = null
    if (!signal.aborted) setPending(null)
  }

  function reportActionError(cause: unknown): void {
    console.warn('[workspace] 工作区操作失败', {
      action: pendingRef.current,
      workId: target.source.workId,
      error: messageOf(cause)
    })
    if (!signal.aborted) setActionError(messageOf(cause))
  }

  function closeDetail(): void {
    setDialog(null)
    setActionError(null)
  }

  function openDetail(workspaceId: string): void {
    if (pendingRef.current) return
    setActionError(null)
    setDialog({ workspaceId, tab: 'overview', command: null })
  }

  function selectTab(tab: WorkspaceDetailTab): void {
    setDialog((current) => (current ? { ...current, tab } : null))
  }

  function openCommand(item: WorkspaceSnapshotItem, commandId: string): void {
    if (
      !connectionReady ||
      pendingRef.current ||
      item.issue ||
      item.occupation?.operations.some((op) => op.result === null)
    )
      return
    const submission = submissions.find((s) => s.workspaceId === item.id)
    if (submission && !submission.error) return
    const selected = snapshot?.definitions
      .find((def) => def.id === item.definition)
      ?.commands.find((c) => c.id === commandId && c.from.includes(item.status))
    if (!selected) return
    const ref = item.workspaceRef ?? item.id
    const retry =
      submission?.draft.workspaceRef === ref && submission.draft.commandId === commandId
        ? submission.draft
        : null
    const noParams = Object.keys(selected.parameters.properties).length === 0
    const draft: WorkspaceCommandDraft = {
      commandId,
      workspaceRef: ref,
      values: retry?.values ?? initialWorkspaceForm(selected.parameters),
      confirmation: noParams && selected.onSuccess !== 'occupied' ? {} : null
    }
    setActionError(null)
    if (noParams && selected.onSuccess === 'occupied' && !retry) {
      void submit(item.id, draft, {})
      return
    }
    setDialog({ workspaceId: item.id, tab: 'overview', command: draft })
  }

  function backToDetail(): void {
    if (pendingRef.current) return
    setActionError(null)
    setDialog((current) => (current ? { ...current, command: null } : null))
  }

  function setValue(name: string, value: WorkspaceFormValue): void {
    setDialog((current) =>
      current?.command
        ? {
            ...current,
            command: { ...current.command, values: { ...current.command.values, [name]: value } }
          }
        : current
    )
  }

  function cancelConfirm(): void {
    if (pendingRef.current) return
    setDialog((current) =>
      current?.command && command && Object.keys(command.parameters.properties).length === 0
        ? null
        : current?.command
          ? { ...current, command: { ...current.command, confirmation: null } }
          : current
    )
  }

  async function runCommand(parameters: Record<string, JsonValue>): Promise<void> {
    const draft = dialog?.command
    if (
      !draft ||
      !workspace ||
      !command ||
      commandInvalid ||
      commandSubmitting ||
      commandRunning ||
      workspace.issue ||
      pendingRef.current ||
      !connectionReady ||
      signal.aborted
    )
      return
    await submit(workspace.id, draft, parameters)
  }

  async function submit(
    workspaceId: string,
    draft: WorkspaceCommandDraft,
    parameters: Record<string, JsonValue>
  ): Promise<void> {
    setActionError(null)
    if (dialog?.command) setDialog(null)
    const value = await submitWorkspaceCommand({ source: target.source, workspaceId, draft }, () =>
      invoke('run', {
        workspace: draft.workspaceRef,
        command: draft.commandId,
        parameters
      })
    )
    if (signal.aborted) return
    // 受理响应建立基线；关闭弹窗和其他工作区操作不等待响应或刷新。
    refreshEpoch.current += 1
    setRefreshing(false)
    if (value?.snapshot && typeof value.snapshot === 'object' && !Array.isArray(value.snapshot)) {
      try {
        applySnapshot(snapshotFrom(value.snapshot as PluginJsonObject))
      } catch (cause) {
        console.warn('[workspace] 命令受理快照无效，将重新读取', { error: messageOf(cause) })
      }
    }
    void refresh(workspaceId)
  }

  function executeCommand(): void {
    if (
      !dialog?.command ||
      !command ||
      commandInvalid ||
      commandSubmitting ||
      commandRunning ||
      workspace?.issue ||
      pendingRef.current
    )
      return
    try {
      const parameters = parseWorkspaceForm(command.parameters, dialog.command.values)
      setActionError(null)
      if (command.onSuccess === 'occupied') {
        void runCommand(parameters)
      } else {
        setDialog({ ...dialog, command: { ...dialog.command, confirmation: parameters } })
      }
    } catch (cause) {
      setActionError(messageOf(cause))
    }
  }

  async function confirmCommand(): Promise<void> {
    if (dialog?.command?.confirmation) await runCommand(dialog.command.confirmation)
  }

  async function switchActive(workspace: WorkspaceSnapshotItem): Promise<void> {
    if (
      !workspace.workspaceRef ||
      workspace.issue ||
      workspace.occupation?.operations.some((op) => op.result === null) ||
      submissions.some((s) => s.workspaceId === workspace.id && !s.error) ||
      !beginAction(`use:${workspace.id}`)
    )
      return
    try {
      const next = snapshotFrom(
        await invoke('use', { workspace: workspace.active ? null : workspace.workspaceRef })
      )
      if (!signal.aborted) {
        refreshEpoch.current += 1
        setRefreshing(false)
        applySnapshot(next)
      }
    } catch (cause) {
      reportActionError(cause)
    } finally {
      endAction()
    }
  }

  async function goToSourceSession(): Promise<void> {
    const sessionId = workspace?.occupation?.sourceSessionId
    if (!sessionId || !beginAction(`session:${workspace.id}`)) return
    try {
      await host.workSessions.goTo({ sessionId, cwd: target.cwd })
      if (!signal.aborted) closeDetail()
    } catch (cause) {
      reportActionError(cause)
    } finally {
      endAction()
    }
  }

  function previewProject(): void {
    if (!workspace || !host.projects?.preview) return
    const directory = workspace.root
    closeDetail()
    try {
      host.projects.preview(directory)
    } catch (cause) {
      host.notify({ level: 'error', title: '打开项目预览失败', description: messageOf(cause) })
    }
  }

  async function copyWorkspace(target: 'root' | 'url'): Promise<void> {
    if (!workspace) return
    const value = target === 'root' ? workspace.root : services[workspace.workspaceRef ?? '']?.url
    if (!value) return
    const copied = await copyBrowserText(value)
    if (!signal.aborted)
      host.notify({
        level: copied ? 'success' : 'error',
        title: copied ? (target === 'root' ? '工作目录已复制' : '服务地址已复制') : '复制失败'
      })
  }

  return {
    snapshot,
    services: connectionReady ? services : {},
    refreshing,
    error: actionError ?? submission?.error ?? refreshError,
    pending,
    connectionReady,
    dialog,
    workspace,
    command,
    commandInvalid,
    commandRunning,
    commandSubmitting,
    submissions,
    refresh,
    openDetail,
    closeDetail,
    selectTab,
    openCommand,
    backToDetail,
    setValue,
    executeCommand,
    confirmCommand,
    cancelConfirm,
    switchActive,
    goToSourceSession,
    previewProject,
    copyWorkspace
  }
}
