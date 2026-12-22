import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type {
  BrowserPluginHost,
  BrowserSettingsPageImplementation,
  BrowserSettingsPageTarget
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginAlert,
  PluginButton,
  PluginCheckbox,
  PluginConfirmDialog,
  PluginEmptyState,
  PluginErrorBoundary,
  PluginHostProvider,
  PluginInput,
  PluginLoadingState,
  PluginSelect,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  matchesAgent,
  thinkingLabel,
  thinkingOptions,
  updateChanges,
  type AgentSetting,
  type Change,
  type Edit,
  type ModelCatalog,
  type SettingsData
} from './browser-settings-data.js'
import { BatchDialog, ReviewDialog } from './browser-settings-dialogs.js'
import { ModelPicker, ModelValue } from './browser-settings-model.js'
import { styles } from './browser-settings-styles.js'

const filters = { all: '全部', enabled: '已启用', disabled: '已停用' }
type Filter = keyof typeof filters

const AgentRow = memo(function AgentRow({
  agent,
  models,
  changed,
  selected,
  saving,
  onEdit,
  onSelect
}: {
  agent: AgentSetting
  models: ModelCatalog
  changed: boolean
  selected: boolean | undefined
  saving: boolean
  onEdit(agents: AgentSetting[], edit: Edit): void
  onSelect(agents: AgentSetting[], checked: boolean): void
}): React.JSX.Element {
  const { name, model, disabled, thinking } = agent
  const selecting = selected !== undefined
  const editable = !selecting && !disabled
  return (
    <div
      className="sa-row"
      role="group"
      aria-label={name}
      data-disabled={disabled}
      data-selected={selected}
    >
      <div className="sa-name" data-changed={changed}>
        {selecting && (
          <label>
            <PluginCheckbox
              aria-label={`选择 ${name}`}
              checked={selected}
              onChange={(event) => onSelect([agent], event.target.checked)}
            />
          </label>
        )}
        {name}
      </div>
      {editable ? (
        <ModelPicker
          label={`${name} 模型`}
          models={models}
          value={model}
          disabled={saving}
          onChange={(value) => onEdit([agent], { model: value })}
        />
      ) : (
        <div className="sa-model">
          <ModelValue models={models} value={model} />
        </div>
      )}
      <div className="sa-thinking">
        <span aria-hidden="true">思考</span>
        {editable && model ? (
          <PluginSelect
            className="sa-level-field"
            triggerClassName="sa-level-trigger"
            label={`${name} 思考等级`}
            options={thinkingOptions}
            value={thinking ?? ''}
            disabled={saving}
            onValueChange={(value) => onEdit([agent], { thinking: value || null })}
          />
        ) : (
          <span
            className="sa-level-text"
            title={!model ? '使用角色默认模型时，思考等级由角色决定' : undefined}
          >
            {thinkingLabel(thinking)}
          </span>
        )}
      </div>
      <button
        className="sa-switch"
        type="button"
        role="switch"
        aria-label={`启用 ${name}`}
        aria-checked={!disabled}
        disabled={saving || selecting}
        onClick={() => onEdit([agent], { disabled: !disabled })}
      >
        <span />
      </button>
    </div>
  )
})

function Settings({
  host,
  target,
  signal
}: {
  host: BrowserPluginHost
  target: BrowserSettingsPageTarget
  signal: AbortSignal
}): React.JSX.Element {
  const [snapshot, setSnapshot] = useState<SettingsData | null>(null)
  const [changes, setChanges] = useState(new Map<string, Change>())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const leaveResolver = useRef<((allowed: boolean) => void) | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const [dialog, setDialog] = useState<'batch' | 'review' | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const dirty = changes.size > 0

  useEffect(() => {
    target.setBeforeLeave(() => {
      if (saving) return false
      if (!dirty) return true
      return new Promise<boolean>((resolve) => {
        leaveResolver.current?.(false)
        leaveResolver.current = resolve
        setConfirmLeave(true)
      })
    })
    return () => {
      target.setBeforeLeave(null)
      leaveResolver.current?.(false)
      leaveResolver.current = null
    }
  }, [target, dirty, saving])

  function resolveLeave(allow: boolean): void {
    leaveResolver.current?.(allow)
    leaveResolver.current = null
    setConfirmLeave(false)
  }

  const load = useCallback((): void => {
    void host.piDesk
      .invokeGlobal('settings-get', {})
      .then((data) => {
        if (!signal.aborted) setSnapshot(data as SettingsData)
      })
      .catch((cause: unknown) => {
        if (!signal.aborted) setError(cause instanceof Error ? cause.message : String(cause))
      })
  }, [host, signal])

  useEffect(load, [load])

  const edit = useCallback((agents: AgentSetting[], patch: Edit): void => {
    setChanges((current) => updateChanges(current, agents, patch))
    setError(null)
  }, [])

  const select = useCallback((agents: AgentSetting[], checked: boolean): void => {
    setSelected((current) => {
      const next = new Set(current)
      for (const { name } of agents) {
        if (checked) next.add(name)
        else next.delete(name)
      }
      return next
    })
  }, [])

  async function save(): Promise<void> {
    if (!snapshot || !dirty || saving) return
    setSaving(true)
    setDialog(null)
    setError(null)
    try {
      const agents = Array.from(changes.values(), ({ after }) => after)
      const data = (await host.piDesk.invokeGlobal('settings-save', { agents })) as {
        agents: AgentSetting[]
      }
      if (signal.aborted) return
      setSnapshot({ ...snapshot, agents: data.agents })
      setChanges(new Map())
      host.notify({ level: 'success', title: '子代理设置已保存' })
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      if (!signal.aborted) setSaving(false)
    }
  }

  const models = useMemo(
    () => new Map(snapshot?.models.map((model) => [`${model.provider}/${model.modelId}`, model])),
    [snapshot?.models]
  )
  const agents = snapshot?.agents.map((agent) => changes.get(agent.name)?.after ?? agent) ?? []
  const term = query.trim().toLowerCase()
  const matches = term ? agents.filter((agent) => matchesAgent(agent, models, term)) : agents
  const enabled = matches.filter((agent) => !agent.disabled).length
  const counts = { all: matches.length, enabled, disabled: matches.length - enabled }
  const visible = matches.filter(
    (agent) => filter === 'all' || agent.disabled === (filter === 'disabled')
  )
  const checked = selected ? visible.filter((agent) => selected.has(agent.name)).length : 0
  const batch = dialog === 'batch' ? agents.filter((agent) => selected?.has(agent.name)) : null

  function search(text: string, status: Filter): void {
    setQuery(text)
    setFilter(status)
    list.current?.scrollTo(0, 0)
  }

  return (
    <PluginSurface className="subagent-settings">
      <style>{styles}</style>
      <PluginLoadingState
        className={error ? 'sa-load-error' : 'pi-desk-wait'}
        loading={!snapshot && !error}
        error={!snapshot ? error : null}
        onRetry={() => {
          setError(null)
          load()
        }}
      >
        <div className="sa-tools">
          <div className="sa-filters" role="group" aria-label="筛选状态">
            {(Object.keys(filters) as Filter[]).map((key) => (
              <PluginButton
                key={key}
                variant="ghost"
                size="sm"
                aria-pressed={filter === key}
                onClick={() => search(query, key)}
              >
                {filters[key]}
                <span>{counts[key]}</span>
              </PluginButton>
            ))}
          </div>
          <div className="sa-search">
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <circle cx="10.5" cy="10.5" r="7" />
              <path d="m16 16 5 5" />
            </svg>
            <PluginInput
              type="search"
              placeholder="角色、模型或提供商"
              aria-label="搜索角色、模型或提供商"
              value={query}
              onChange={(event) => search(event.target.value, filter)}
            />
          </div>
          <PluginButton
            disabled={saving}
            variant={selected ? 'primary' : 'secondary'}
            aria-label={selected ? '退出批量' : '批量设置'}
            onClick={() => setSelected(selected ? null : new Set())}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m3 6 2 2 4-4m-6 13 2 2 4-4M13 6h8m-8 11h8" />
            </svg>
            <span>{selected ? '退出批量' : '批量设置'}</span>
          </PluginButton>
        </div>
        <div className="sa-list" ref={list}>
          <div className="sa-head" aria-hidden="true">
            <span>角色{term && `（${visible.length}）`}</span>
            <span>模型</span>
            <span>思考等级</span>
            <span>启用</span>
          </div>
          {visible.map((agent) => (
            <AgentRow
              key={agent.name}
              agent={agent}
              models={models}
              saving={saving}
              selected={selected?.has(agent.name)}
              changed={changes.has(agent.name)}
              onEdit={edit}
              onSelect={select}
            />
          ))}
          {!visible.length && (
            <PluginEmptyState className="sa-empty">
              {agents.length ? '没有符合条件的角色' : '暂无子代理'}
              {!!agents.length && (
                <PluginButton variant="secondary" onClick={() => search('', 'all')}>
                  清除筛选
                </PluginButton>
              )}
            </PluginEmptyState>
          )}
        </div>
        {error && (
          <PluginAlert className="sa-save-error" tone="error" density="compact" role="alert">
            {error}
          </PluginAlert>
        )}
        <div className="sa-footer">
          {selected ? (
            <>
              <label>
                <PluginCheckbox
                  aria-label="全选筛选结果"
                  aria-checked={checked > 0 && checked < visible.length ? 'mixed' : undefined}
                  checked={checked > 0 && checked === visible.length}
                  disabled={!visible.length}
                  onChange={(event) => select(visible, event.target.checked)}
                />
                全选 <small>当前 {visible.length} 个</small>
              </label>
              <PluginButton
                variant="primary"
                disabled={!selected.size}
                onClick={() => setDialog('batch')}
              >
                设置所选 ({selected.size})
              </PluginButton>
            </>
          ) : (
            <>
              {dirty ? (
                <PluginButton variant="ghost" disabled={saving} onClick={() => setDialog('review')}>
                  查看更改 ({changes.size}) →
                </PluginButton>
              ) : (
                <div className="sa-help">
                  <span>全局默认，项目设置优先。下次启动或恢复时生效。</span>
                  <a
                    href="https://pidesk.dev/docs/subagents/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    使用说明 ↗
                  </a>
                </div>
              )}
              <PluginButton
                variant={dirty ? 'primary' : 'secondary'}
                disabled={!dirty || saving}
                aria-busy={saving}
                onClick={() => void save()}
              >
                {saving && <PluginSpinner />}
                {dirty ? '保存全部' : '保存设置'}
              </PluginButton>
            </>
          )}
        </div>
      </PluginLoadingState>
      {batch && (
        <BatchDialog
          agents={batch}
          models={models}
          onClose={() => setDialog(null)}
          onApply={(patch) => {
            edit(batch, patch)
            setSelected(null)
            setDialog(null)
          }}
        />
      )}
      {dialog === 'review' && (
        <ReviewDialog
          changes={[...changes.values()]}
          models={models}
          onSave={save}
          onClose={() => setDialog(null)}
          onUndo={(name) => {
            const next = name ? new Map(changes) : new Map<string, Change>()
            if (name) next.delete(name)
            setChanges(next)
            if (!next.size) setDialog(null)
            setError(null)
          }}
        />
      )}
      <PluginConfirmDialog
        open={confirmLeave}
        title="放弃未保存的设置？"
        description={`${changes.size} 个角色的更改将不会保存。`}
        confirmLabel="放弃修改"
        cancelLabel="继续编辑"
        tone="danger"
        onConfirm={() => resolveLeave(true)}
        onOpenChange={(open) => {
          if (!open) resolveLeave(false)
        }}
      />
    </PluginSurface>
  )
}

let mountId = 0
const implementation: BrowserSettingsPageImplementation = {
  mount({ container, host, target, signal }) {
    const root = createRoot(container, { identifierPrefix: `subagent-settings-${++mountId}-` })
    root.render(
      <PluginHostProvider host={host}>
        <PluginErrorBoundary
          onError={(error) =>
            host.notify({ level: 'error', title: '子代理设置显示失败', description: error.message })
          }
        >
          <Settings host={host} target={target} signal={signal} />
        </PluginErrorBoundary>
      </PluginHostProvider>
    )
    return () => root.unmount()
  }
}
export default implementation
