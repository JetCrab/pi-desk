export interface DeliverableItem {
  path: string
  title: string
  // 旧记录缺少类型，按文件处理。
  kind?: 'file' | 'directory'
}

export function parseItems(value: unknown): DeliverableItem[] | null {
  if (!Array.isArray(value) || !value.length) return null
  const items: DeliverableItem[] = []
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') return null
    const { path, title, kind } = raw as Record<string, unknown>
    if (typeof path !== 'string' || !path.trim() || path.length > 4096 || path.includes('\0'))
      return null
    if (typeof title !== 'string' || !title.trim() || title.length > 40) return null
    if (kind !== undefined && kind !== 'file' && kind !== 'directory') return null
    items.push({ path: path.trim(), title: title.trim(), ...(kind ? { kind } : {}) })
  }
  return items
}

export interface DeliverableBatch {
  entryId: string
  items: DeliverableItem[]
}

export interface DeliverableListResult {
  deliveries: DeliverableBatch[]
  hasMore: boolean
}
