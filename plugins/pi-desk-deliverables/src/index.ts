import type { ExtensionAPI, ExtensionContext, SessionEntry } from '@earendil-works/pi-coding-agent'
import {
  bindSessionPlugin,
  PluginMethodError,
  type PluginJsonObject
} from '@jetcrab/pi-desk-sdk/session'
import type { DeliverableBatch, DeliverableItem, DeliverableListResult } from './contract.js'
import { parseItems } from './contract.js'
import { referencedFiles } from './references.js'

function jsonObject(value: unknown): PluginJsonObject {
  return JSON.parse(JSON.stringify(value)) as PluginJsonObject
}

function isCandidate(entry: SessionEntry): boolean {
  if (entry.type !== 'message') return false
  const message = entry.message
  if (message.role === 'toolResult') return message.toolName === 'deliverable' && !message.isError
  return (
    message.role === 'assistant' &&
    message.content.some((part) => part.type === 'text' && /[`\[]/.test(part.text))
  )
}

async function readItems(entry: SessionEntry, cwd: string): Promise<DeliverableItem[]> {
  if (entry.type !== 'message') return []
  const message = entry.message
  // 旧版本只在成功的工具结果中保存路径，保留这些记录的原始标题和类型。
  if (message.role === 'toolResult') {
    const details = message.details
    return details && typeof details === 'object' && 'items' in details
      ? (parseItems(details.items) ?? [])
      : []
  }
  if (message.role !== 'assistant') return []
  const text = message.content
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n')
  try {
    return await referencedFiles(cwd, text)
  } catch (error) {
    console.warn('[会话文件] 解析消息失败', { entryId: entry.id, error })
    return []
  }
}

class SessionFiles {
  private readonly entries: SessionEntry[]
  private readonly cache = new Map<string, Promise<DeliverableItem[]>>()

  constructor(
    private readonly cwd: string,
    branch: SessionEntry[]
  ) {
    this.entries = branch.filter(isCandidate)
  }

  private items(entry: SessionEntry): Promise<DeliverableItem[]> {
    let result = this.cache.get(entry.id)
    if (!result) {
      result = readItems(entry, this.cwd)
      this.cache.set(entry.id, result)
    }
    return result
  }

  async append(entry: SessionEntry): Promise<DeliverableBatch | null> {
    if (!isCandidate(entry) || this.entries.at(-1)?.id === entry.id) return null
    this.entries.push(entry)
    const items = await this.items(entry)
    return items.length ? { entryId: entry.id, items } : null
  }

  async list(input: PluginJsonObject): Promise<DeliverableListResult> {
    for (const key of Object.keys(input)) {
      if (key !== 'limit' && key !== 'beforeEntryId')
        throw new PluginMethodError(400, `未知输入字段：${key}`)
    }
    const limit = input.limit === undefined ? 20 : input.limit
    if (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new PluginMethodError(400, 'limit 必须是 1-100 的整数')
    }
    const cursor = input.beforeEntryId
    const end =
      cursor === undefined
        ? this.entries.length
        : this.entries.findIndex((entry) => entry.id === cursor)
    if (end < 0) throw new PluginMethodError(400, 'beforeEntryId 不属于当前会话分支')
    const deliveries: DeliverableBatch[] = []
    const seen = new Set<string>()
    // 从最近引用向前取一页。已读消息只复用当前分支的内存结果，不重复检查文件系统。
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]!
      const items = (await this.items(entry)).filter((item) => !seen.has(item.path))
      for (const item of items) seen.add(item.path)
      if (i >= end || !items.length) continue
      if (deliveries.length === limit) return { deliveries, hasMore: true }
      deliveries.push({ entryId: entry.id, items })
    }
    return { deliveries, hasMore: false }
  }
}

export default function extension(pi: ExtensionAPI): void {
  const plugin = bindSessionPlugin(pi, 'deliverables')
  let files: SessionFiles | undefined
  function restore(_event: unknown, context: ExtensionContext): void {
    files = new SessionFiles(context.cwd, context.sessionManager.getBranch())
  }
  plugin.registerMethod('list', async (input) =>
    jsonObject(files ? await files.list(input) : { deliveries: [], hasMore: false })
  )
  pi.on('session_start', restore)
  pi.on('session_tree', restore)
  pi.on('turn_end', async (event, context) => {
    const current = files
    const entry = context.sessionManager.getEntry(event.messageEntryId)
    if (!current || !entry) return
    const delivery = await current.append(entry)
    if (files === current && delivery) plugin.push('added', jsonObject(delivery))
  })
  pi.on('session_shutdown', () => {
    files = undefined
  })
}
