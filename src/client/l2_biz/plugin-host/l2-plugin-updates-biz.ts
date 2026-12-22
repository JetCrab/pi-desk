import { z } from 'zod'
import {
  L2PluginManagementItemSchema,
  type L2PluginManagementItem,
  type L2PluginManagementSnapshot
} from '@common/l2_biz/plugin/l2-plugin-management-contract'
import { l4PluginSourceIdentity } from '@common/l4_foundation/plugin/l4-plugin-package'

const cacheKey = 'pi-desk:plugin-updates'
const hintSchema = L2PluginManagementItemSchema.pick({
  source: true,
  version: true,
  updateTag: true,
  availableVersion: true
})
type UpdateHint = z.infer<typeof hintSchema>

export function readPluginUpdates(): UpdateHint[] {
  try {
    const raw = window.localStorage.getItem(cacheKey)
    if (!raw) return []
    return z.array(hintSchema).parse(JSON.parse(raw))
  } catch {
    return []
  }
}

export function pluginUpdateHints(plugins: L2PluginManagementItem[]): UpdateHint[] {
  return plugins
    .filter((item) => item.kind === 'package' && item.updateAvailable && !item.operation)
    .map(({ source, version, updateTag, availableVersion }) => ({
      source,
      version,
      updateTag,
      availableVersion
    }))
}

export function savePluginUpdates(hints: UpdateHint[]): void {
  try {
    if (hints.length) window.localStorage.setItem(cacheKey, JSON.stringify(hints))
    else window.localStorage.removeItem(cacheKey)
  } catch (error) {
    console.warn('[Pi Desk][PluginManagement] 无法保存可更新提示', error)
  }
}

// 缓存只补充尚未检查的展示信息，不恢复插件清单或运行状态。
export function withPluginUpdates(
  snapshot: L2PluginManagementSnapshot,
  hints: UpdateHint[]
): L2PluginManagementSnapshot {
  if (!hints.length) return snapshot
  const bySource = new Map(hints.map((hint) => [hint.source, hint]))
  return {
    ...snapshot,
    plugins: snapshot.plugins.map((item) => {
      if (
        item.kind !== 'package' ||
        item.operation ||
        item.updateError ||
        item.updateAvailable !== null
      )
        return item
      const hint = bySource.get(item.source)
      if (!hint || hint.version !== item.version || hint.updateTag !== item.updateTag) return item
      return { ...item, updateAvailable: true, availableVersion: hint.availableVersion }
    })
  }
}

interface UpdateTarget {
  version: string | null
  target?: string | null
  submitting: boolean
  error?: string
}

// 服务端接受任务后会清除可更新标记；当前页面保留本批身份，进度仍以实时清单为准。
export class L2PluginUpdateRun {
  private targets = new Map<string, UpdateTarget>()
  private readonly listeners = new Set<() => void>()

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  snapshot = (): ReadonlyMap<string, UpdateTarget> => this.targets

  private publish(next: Map<string, UpdateTarget>): void {
    this.targets = next
    for (const listener of this.listeners) listener()
  }

  start(plugins: L2PluginManagementItem[], sources: string[]): void {
    const continuing =
      [...this.targets.values()].some((item) => item.submitting) ||
      plugins.some(
        (item) => item.operation?.action === 'update' && item.operation.phase !== 'failed'
      )
    const next = continuing ? new Map(this.targets) : new Map<string, UpdateTarget>()
    const selected = new Set(sources)
    for (const item of plugins) {
      if (selected.has(item.source))
        next.set(l4PluginSourceIdentity(item.source), {
          version: item.version,
          target: item.availableVersion,
          submitting: true
        })
    }
    this.publish(next)
  }

  submitted(results: { source: string; error: string | null }[]): void {
    const next = new Map(this.targets)
    for (const { source, error } of results) {
      const key = l4PluginSourceIdentity(source)
      const target = next.get(key)
      if (target) next.set(key, { ...target, submitting: false, error: error ?? undefined })
    }
    this.publish(next)
  }

  clear(sources?: string[]): void {
    const next = sources ? new Map(this.targets) : new Map<string, UpdateTarget>()
    for (const source of sources ?? []) next.delete(l4PluginSourceIdentity(source))
    this.publish(next)
  }
}

type PluginUpdateState = NonNullable<L2PluginManagementItem['operation']>['phase'] | 'done'
export interface PluginUpdateRow {
  phase: PluginUpdateState
  version?: string | null
  target?: string | null
  error?: string
}

export function pluginUpdateRows(
  plugins: L2PluginManagementItem[],
  targets: ReadonlyMap<string, UpdateTarget>
): Map<string, PluginUpdateRow> {
  const rows = new Map<string, PluginUpdateRow>()
  for (const plugin of plugins) {
    const target = targets.get(l4PluginSourceIdentity(plugin.source))
    const operation = plugin.operation?.action === 'update' ? plugin.operation : null
    if (!target && !operation) continue
    if (
      !operation &&
      !target?.submitting &&
      !target?.error &&
      (plugin.operation || plugin.updateAvailable)
    )
      continue
    const phase = target?.submitting
      ? 'queued'
      : (operation?.phase ?? (target?.error ? 'failed' : 'done'))
    rows.set(plugin.source, {
      phase,
      version: target?.version,
      target: target?.target,
      error: target?.error
    })
  }
  return rows
}
