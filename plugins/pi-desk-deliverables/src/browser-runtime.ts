import type { PluginPushMessage, PluginSource } from '@jetcrab/pi-desk-sdk/browser'
import type { DeliverableBatch, DeliverableItem } from './contract.js'

export function deliverableFileKind(
  item: DeliverableItem
): 'directory' | 'image' | 'html' | 'text' {
  if (item.kind === 'directory') return 'directory'
  if (/\.(?:png|jpe?g|gif|webp)$/i.test(item.path)) return 'image'
  return /\.html?$/i.test(item.path) ? 'html' : 'text'
}

export function deliverableNames(batches: readonly DeliverableBatch[]): Map<string, string> {
  const names = new Map<string, string>()
  const byName = new Map<string, Set<string>>()
  for (const { items } of batches) {
    for (const { path } of items) {
      const name = path.split('/').at(-1)!
      const paths = byName.get(name) ?? new Set<string>()
      paths.add(path)
      byName.set(name, paths)
    }
  }
  for (const [name, paths] of byName) {
    const candidates = [...paths]
    for (const path of paths) {
      const parts = path.split('/')
      let label = name
      for (let i = parts.length - 2; i >= 0; i--) {
        const ambiguous = candidates.some(
          (other) => other !== path && (other === label || other.endsWith(`/${label}`))
        )
        if (!ambiguous) break
        label = `${parts[i]}/${label}`
      }
      names.set(path, label)
    }
  }
  return names
}

export interface DeliverablePushEvent {
  source: PluginSource
  delivery: DeliverableBatch
}

export interface DeliverableLoadError {
  kind: 'session-unavailable' | 'error'
  message: string
}

export function deliverableLoadError(cause: unknown): DeliverableLoadError {
  if (cause instanceof Error && 'code' in cause && cause.code === 404) {
    return { kind: 'session-unavailable', message: '当前会话尚未加载交付物功能' }
  }
  return { kind: 'error', message: cause instanceof Error ? cause.message : String(cause) }
}

type DeliverablePushListener = (event: DeliverablePushEvent) => void

const listeners = new Set<DeliverablePushListener>()

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function parseItems(value: unknown): DeliverableItem[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) return null
  const items: DeliverableItem[] = []
  for (const raw of value) {
    const item = record(raw)
    if (!item || typeof item.path !== 'string' || typeof item.title !== 'string') return null
    const path = item.path.trim()
    const title = item.title.trim()
    if (!path || !title || title.length > 40) return null
    if (item.kind !== undefined && item.kind !== 'file' && item.kind !== 'directory') return null
    items.push({ path, title, ...(item.kind ? { kind: item.kind } : {}) })
  }
  return items
}

export function parseDeliverableBatch(value: unknown): DeliverableBatch | null {
  const data = record(value)
  const items = parseItems(data?.items)
  return data && typeof data.entryId === 'string' && data.entryId && items
    ? { entryId: data.entryId, items }
    : null
}

export function publishDeliverablePush(message: PluginPushMessage): DeliverableBatch | null {
  if (message.event !== 'added' || message.target.scope !== 'session') return null
  const delivery = parseDeliverableBatch(message.data)
  if (!delivery) return null
  const event = { source: message.target.source, delivery }
  for (const listener of [...listeners]) listener(event)
  return delivery
}

export function subscribeDeliverablePush(listener: DeliverablePushListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetDeliverableBrowserRuntime(): void {
  listeners.clear()
}
