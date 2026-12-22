import type {
  JsonValue,
  ParametersSchema,
  WorkspaceCommandSummary,
  WorkspaceOperation,
  WorkspaceSnapshotItem
} from './contract.js'
import { shortWorkspaceTitle } from './l4-workspace-title.js'

export type WorkspaceDetailTab = 'overview' | 'records'
export type WorkspaceFormValue = string | boolean
export type WorkspaceForm = Record<string, WorkspaceFormValue>
export type WorkspaceCommandDraft = {
  commandId: string
  workspaceRef: string
  values: WorkspaceForm
  confirmation: Record<string, JsonValue> | null
}
export type WorkspaceDialogState = {
  workspaceId: string
  tab: WorkspaceDetailTab
  command: WorkspaceCommandDraft | null
}

export function initialWorkspaceForm(schema: ParametersSchema): WorkspaceForm {
  const values: WorkspaceForm = {}
  for (const [name, property] of Object.entries(schema.properties)) {
    const value = property.default ?? property.enum?.[0]
    if (property.type === 'boolean') {
      values[name] = value === true
    } else {
      values[name] =
        value === undefined ? '' : typeof value === 'string' ? value : JSON.stringify(value)
    }
  }
  return values
}

export function parseWorkspaceForm(
  schema: ParametersSchema,
  values: WorkspaceForm
): Record<string, JsonValue> {
  const result: Record<string, JsonValue> = {}
  for (const [name, property] of Object.entries(schema.properties)) {
    const raw = values[name]
    if (property.type === 'boolean') {
      result[name] = raw === true
      continue
    }
    const text = typeof raw === 'string' ? raw.trim() : ''
    if (!text) {
      if (property.required && property.default === undefined) throw new Error(`${name} 是必填参数`)
      if (property.default !== undefined) result[name] = property.default
      continue
    }
    if (property.enum) {
      const value = property.enum.find(
        (item) => (typeof item === 'string' ? item : JSON.stringify(item)) === text
      )
      if (value === undefined) throw new Error(`${name} 不是允许的值`)
      result[name] = value
    } else if (property.type === 'integer' || property.type === 'number') {
      const value = Number(text)
      if (!Number.isFinite(value) || (property.type === 'integer' && !Number.isInteger(value))) {
        throw new Error(`${name} 必须是${property.type === 'integer' ? '整数' : '数字'}`)
      }
      result[name] = value
    } else if (property.type === 'array') {
      let value: unknown
      try {
        value = JSON.parse(text)
      } catch {
        throw new Error(`${name} 必须是 JSON 数组`)
      }
      if (!Array.isArray(value)) throw new Error(`${name} 必须是 JSON 数组`)
      result[name] = value as JsonValue[]
    } else {
      result[name] = text
    }
  }
  return result
}

export function workspaceDisplayName(workspace: WorkspaceSnapshotItem): string {
  return shortWorkspaceTitle(workspace.occupation?.requirement ?? workspace.definition)
}

export function workspaceProjectName(cwd: string): string {
  return (
    cwd
      .replace(/[\\/]+$/u, '')
      .split(/[\\/]/u)
      .at(-1) || cwd
  )
}

export function workspaceGroups(workspaces: WorkspaceSnapshotItem[]): {
  current: WorkspaceSnapshotItem | undefined
  occupied: WorkspaceSnapshotItem[]
  available: WorkspaceSnapshotItem[]
} {
  return {
    current: workspaces.find((workspace) => workspace.active),
    occupied: workspaces
      .filter((workspace) => workspace.status === 'occupied' && !workspace.active)
      .sort((left, right) => right.occupation!.occupiedAt - left.occupation!.occupiedAt),
    available: workspaces.filter((workspace) => workspace.status === 'available')
  }
}

export function workspaceDuration(milliseconds: number): string {
  const seconds = Math.floor(Math.max(0, milliseconds) / 1000)
  if (!seconds) return '不到 1 秒'
  if (seconds < 60) return `${seconds} 秒`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时 ${minutes % 60} 分钟`
  return `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`
}

export function workspaceOperations(operations: WorkspaceOperation[]): WorkspaceOperation[] {
  return [...operations].reverse().sort((left, right) => right.startedAt - left.startedAt)
}

const commandNames = new Map(
  Object.entries({
    provision: '初始化工作区',
    start: '启动服务',
    stop: '停止服务',
    status: '查询服务状态',
    build: '构建项目',
    test: '运行测试',
    reset: '重置工作区',
    remove: '删除工作区',
    'prepare-runtime': '准备运行环境',
    'prepare-branch': '准备需求分支'
  })
)

export function commandName(id: string): string {
  return commandNames.get(id) ?? id
}

export function operationName(operation: WorkspaceOperation): string {
  return commandName(operation.command)
}

export function recordGroups(
  operations: WorkspaceOperation[],
  query: string,
  failed: boolean,
  date: Intl.DateTimeFormat,
  commands: readonly WorkspaceCommandSummary[]
): Map<string, WorkspaceOperation[]> {
  const groups = new Map<string, WorkspaceOperation[]>()
  const needle = query.trim().toLowerCase()
  for (const op of operations) {
    if (failed && op.result !== 'failed') continue
    const description = commands.find((c) => c.id === op.command)?.description ?? ''
    if (!`${op.command} ${operationName(op)} ${description}`.toLowerCase().includes(needle))
      continue
    const key = date.format(op.startedAt)
    const group = groups.get(key)
    if (group) group.push(op)
    else groups.set(key, [op])
  }
  return groups
}

export function workspaceTimeFormatter(locale: 'zh-CN' | 'en'): Intl.DateTimeFormat {
  let timeZone = 'UTC'
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    // 浏览器无法识别时区时按 UTC 展示。
  }
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }
  try {
    return new Intl.DateTimeFormat(locale, options)
  } catch {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
  }
}

export function workspaceTime(value: number | null, formatter: Intl.DateTimeFormat): string {
  if (value === null) return '运行中'
  return formatter.format(value)
}

export function operationLabel(operation: WorkspaceOperation): {
  label: string
  tone: 'success' | 'error' | 'warning'
} {
  if (operation.result === 'success') return { label: '成功', tone: 'success' }
  if (operation.result === 'failed') return { label: '失败', tone: 'error' }
  if (operation.result === 'unknown') return { label: '结果未知', tone: 'warning' }
  return { label: '运行中', tone: 'warning' }
}

export function commandActionLabel(command: WorkspaceCommandSummary): string {
  if (command.onSuccess === 'available') return '重置工作区'
  if (command.onSuccess === 'removed') return '删除工作区'
  return '执行'
}

export function commandImpact(command: WorkspaceCommandSummary): string | null {
  if (command.onSuccess === 'removed')
    return '将删除工作区目录及其中的项目文件、依赖和插件元数据，删除后不可恢复。'
  if (command.onSuccess === 'available')
    return '未提交文件可能被清理，请先保存或提交。重置将清除当前需求、来源会话关联和本次占用记录，恢复为可用工作区；来源聊天本身不会被删除。'
  return null
}
