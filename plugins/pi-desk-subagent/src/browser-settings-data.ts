export type AgentSetting = {
  name: string
  model: string
  thinking: string | null
  disabled: boolean
}
export type ModelOption = { provider: string; modelId: string; name: string }
export type SettingsData = { agents: AgentSetting[]; models: ModelOption[] }
export type ModelCatalog = ReadonlyMap<string, ModelOption>
export type Edit = Partial<Omit<AgentSetting, 'name'>>
export type Change = { before: AgentSetting; after: AgentSetting }

export const thinkingOptions = [
  { value: '', label: '角色默认' },
  { value: 'off', label: '关闭' },
  { value: 'minimal', label: '极低' },
  { value: 'low', label: '低' },
  { value: 'medium', label: '中' },
  { value: 'high', label: '高' },
  { value: 'xhigh', label: '极高' },
  { value: 'max', label: '最大' }
]

export function thinkingLabel(value: string | null): string {
  return thinkingOptions.find((option) => option.value === (value ?? ''))?.label ?? String(value)
}

export function modelLabel(models: ModelCatalog, value: string): string {
  if (!value) return '角色默认模型'
  const model = models.get(value)
  return model ? model.name || model.modelId : `${value}（当前不可用）`
}

export function matchesAgent(agent: AgentSetting, models: ModelCatalog, query: string): boolean {
  const label = modelLabel(models, agent.model)
  const provider = models.get(agent.model)?.provider ?? ''
  return `${agent.name} ${label} ${provider}`.toLowerCase().includes(query)
}

export function editAgent(agent: AgentSetting, edit: Edit): AgentSetting {
  const disabled = edit.disabled ?? agent.disabled
  if (disabled) return { ...agent, disabled }
  const model = edit.model ?? agent.model
  const thinking = edit.thinking === undefined ? agent.thinking : edit.thinking
  return { name: agent.name, disabled, model, thinking: model ? thinking : null }
}

// 只记录相对最近一次宿主快照的差异，列表筛选和排序不参与保存。
export function updateChanges(
  current: ReadonlyMap<string, Change>,
  agents: AgentSetting[],
  edit: Edit
): Map<string, Change> {
  const next = new Map(current)
  for (const agent of agents) {
    const before = current.get(agent.name)?.before ?? agent
    const after = editAgent(agent, edit)
    if (
      before.disabled === after.disabled &&
      before.model === after.model &&
      before.thinking === after.thinking
    ) {
      next.delete(agent.name)
    } else {
      next.set(agent.name, { before, after })
    }
  }
  return next
}
