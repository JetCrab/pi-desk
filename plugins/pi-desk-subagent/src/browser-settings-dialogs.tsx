import { useState } from 'react'
import {
  PluginButton,
  PluginConfirmDialog,
  PluginDialog,
  PluginSelect
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  modelLabel,
  thinkingLabel,
  thinkingOptions,
  type AgentSetting,
  type Change,
  type Edit,
  type ModelCatalog
} from './browser-settings-data.js'

const keep = { value: 'keep', label: '保持不变' }

export function BatchDialog({
  agents,
  models,
  onClose,
  onApply
}: {
  agents: AgentSetting[]
  models: ModelCatalog
  onClose(): void
  onApply(edit: Edit): void
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(false)
  const [status, setStatus] = useState(keep.value)
  const [model, setModel] = useState(keep.value)
  const [thinking, setThinking] = useState(keep.value)
  const folded = agents.length > 5 && !expanded
  const disabled =
    status === 'off' || (status === keep.value && agents.some((item) => item.disabled))
  const useDefault = model === '' || (model === keep.value && agents.some((item) => !item.model))
  const edit: Edit = {}
  if (status !== keep.value) edit.disabled = status === 'off'
  if (!disabled && model !== keep.value) edit.model = model
  if (!disabled && !useDefault && thinking !== keep.value) edit.thinking = thinking || null

  return (
    <PluginDialog
      open
      title={`批量设置 ${agents.length} 个角色`}
      onOpenChange={onClose}
      footer={
        <>
          <PluginButton variant="secondary" onClick={onClose}>
            取消
          </PluginButton>
          <PluginButton
            variant="primary"
            disabled={!Object.keys(edit).length}
            onClick={() => onApply(edit)}
          >
            应用到列表
          </PluginButton>
        </>
      }
    >
      <div className="sa-batch-fields">
        <div className="sa-batch-names">
          {(folded ? agents.slice(0, 3) : agents).map((agent) => agent.name).join('、')}
          {agents.length > 5 && (
            <PluginButton
              size="sm"
              variant="ghost"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {folded ? `另 ${agents.length - 3} 个` : '收起名单'}
            </PluginButton>
          )}
        </div>
        <PluginSelect
          label="启用状态"
          value={status}
          options={[keep, { value: 'on', label: '全部启用' }, { value: 'off', label: '全部停用' }]}
          onValueChange={(value) => setStatus(value ?? keep.value)}
        />
        <PluginSelect
          label="模型"
          value={disabled ? keep.value : model}
          options={[
            keep,
            { value: '', label: '角色默认模型' },
            ...Array.from(models, ([key, item]) => ({
              value: key,
              label: `${modelLabel(models, key)} · ${item.provider}`,
              textValue: `${modelLabel(models, key)} ${key}`
            }))
          ]}
          disabled={disabled}
          popupClassName="sa-batch-models"
          onValueChange={(value) => setModel(value ?? keep.value)}
        />
        <PluginSelect
          label="思考等级"
          value={disabled ? keep.value : model === '' ? '' : useDefault ? keep.value : thinking}
          options={[keep, ...thinkingOptions]}
          disabled={disabled || useDefault}
          onValueChange={(value) => setThinking(value ?? keep.value)}
          description={
            disabled
              ? status === 'off'
                ? '停用后保留原有模型和思考等级。'
                : '包含已停用角色，全部启用后可设置模型。'
              : useDefault
                ? '使用角色默认模型时，思考等级由角色决定。'
                : undefined
          }
        />
      </div>
    </PluginDialog>
  )
}

export function ReviewDialog({
  changes,
  models,
  onUndo,
  onSave,
  onClose
}: {
  changes: Change[]
  models: ModelCatalog
  onUndo(name?: string): void
  onSave(): void
  onClose(): void
}): React.JSX.Element {
  const [confirm, setConfirm] = useState(false)
  function describe(key: keyof Edit, agent: AgentSetting): string {
    if (key === 'disabled') return agent.disabled ? '停用' : '启用'
    if (key === 'thinking') return thinkingLabel(agent.thinking)
    const provider = models.get(agent.model)?.provider
    return modelLabel(models, agent.model) + (provider ? ` · ${provider}` : '')
  }
  const labels = { disabled: '状态', model: '模型', thinking: '思考等级' }
  return (
    <PluginDialog
      open
      size="lg"
      title={`未保存的更改 · ${changes.length} 个角色`}
      onOpenChange={onClose}
      footer={
        <>
          <PluginButton
            variant="ghost"
            style={{ marginRight: 'auto' }}
            onClick={() => setConfirm(true)}
          >
            撤销全部
          </PluginButton>
          <PluginButton variant="secondary" onClick={onClose}>
            继续编辑
          </PluginButton>
          <PluginButton variant="primary" onClick={onSave}>
            保存全部
          </PluginButton>
        </>
      }
    >
      {changes.map(({ before, after }) => (
        <div className="sa-review-item" key={after.name}>
          <div>
            <strong>{after.name}</strong>
            {(['disabled', 'model', 'thinking'] as const).map(
              (key) =>
                before[key] !== after[key] && (
                  <div className="sa-review-diff" key={key}>
                    <span>{labels[key]}</span>
                    <span>{describe(key, before)}</span>
                    <span>→</span>
                    <span>{describe(key, after)}</span>
                  </div>
                )
            )}
          </div>
          <PluginButton
            variant="ghost"
            aria-label={`撤销 ${after.name} 的更改`}
            onClick={() => onUndo(after.name)}
          >
            撤销
          </PluginButton>
        </div>
      ))}
      <PluginConfirmDialog
        open={confirm}
        title="撤销全部更改？"
        description={`${changes.length} 个角色将恢复到上次保存的配置。`}
        confirmLabel="撤销全部"
        tone="danger"
        onConfirm={() => onUndo()}
        onOpenChange={setConfirm}
      />
    </PluginDialog>
  )
}
