import { useState } from 'react'
import { PluginButton, PluginEmptyState } from '@jetcrab/pi-desk-sdk/react/base'
import type { BrowserPluginHost } from '@jetcrab/pi-desk-sdk/browser'
import { useUsagePage } from './browser-data.js'
import { UsageMore } from './browser-controls.js'
import { cost, displayValue, dateText, timeText, metricValue } from './browser-metrics.js'
import { promptTokens } from './l4-usage-aggregate.js'
import { formatTokens } from './l4-usage-format.js'
import type { UsageSessionSnapshot, UsageModelSnapshot, UsageTotals } from './protocol.js'

function Columns({
  name,
  totals,
  expand,
  agents
}: {
  name: string
  totals: UsageTotals
  expand?: boolean
  agents?: number
}): React.JSX.Element {
  const input = formatTokens(promptTokens(totals))
  const rate = displayValue('rate', metricValue('rate', { totals, calls: 0 }))
  return (
    <>
      <span className="usage-name">
        {expand !== undefined ? <span aria-hidden="true">{expand ? '▾' : '▸'}</span> : null}
        <span>
          {name}
          {agents ? <small> · {agents} 个子代理</small> : null}
          <small className="usage-compact">
            输入 {input} · 命中 {rate}
          </small>
        </span>
      </span>
      <span>{input}</span>
      <span>{formatTokens(totals.output)}</span>
      <span>{rate}</span>
      <strong>{cost(totals.cost)}</strong>
    </>
  )
}

export function UsageRanking({
  host,
  signal,
  input,
  zone,
  models,
  filterModel
}: {
  host: BrowserPluginHost
  signal: AbortSignal
  input: { startAt: number; endAt: number; model?: string }
  zone: string
  models: UsageModelSnapshot[]
  filterModel: (key: string) => void
}): React.JSX.Element {
  const [byModel, setByModel] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const sessions = useUsagePage<UsageSessionSnapshot>(host, 'session-list', input, signal, 30)
  const items = byModel ? models : sessions.items
  const total = byModel ? models.length : sessions.total
  return (
    <section aria-label="用量明细">
      <div className="usage-between">
        <div className="usage-tabs">
          {['按会话', '按模型'].map((label, i) => (
            <PluginButton
              variant="ghost"
              size="sm"
              key={label}
              aria-pressed={byModel === (i === 1)}
              onClick={() => setByModel(i === 1)}
            >
              {label}
            </PluginButton>
          ))}
        </div>
        <small>
          {total} {byModel ? '个模型' : '个会话'} · 费用从高到低
        </small>
      </div>
      <div className="usage-row usage-columns">
        <span>{byModel ? '模型' : '会话'}</span>
        <span>输入</span>
        <span>输出</span>
        <span>命中率</span>
        <span>费用 ↓</span>
      </div>
      {!items.length && (byModel || (!sessions.loading && !sessions.error)) ? (
        <PluginEmptyState>当前范围没有{byModel ? '模型用量' : '会话'}</PluginEmptyState>
      ) : null}
      {items.map((row) => {
        const session = 'sessionId' in row
        const id = session ? row.sessionId : row.key
        const open = expanded === id
        const calls = session ? row.models.reduce((n, m) => n + m.calls, 0) : row.calls
        return (
          <div key={id} data-usage-session={session ? id : undefined}>
            <button
              type="button"
              aria-expanded={open}
              className="usage-row"
              onClick={() => setExpanded(open ? null : id)}
            >
              <Columns
                name={session ? row.title : row.label}
                totals={row.totals}
                expand={open}
                agents={session ? row.subagents.length : undefined}
              />
            </button>
            {open ? (
              <div className="usage-expand">
                <div className="usage-inline">
                  {session ? (
                    <>
                      <span>{row.cwd}</span>
                      <span>
                        {dateText(row.updatedAt, zone)} {timeText(row.updatedAt, zone)}
                      </span>
                    </>
                  ) : null}
                  <span>{calls} 次调用</span>
                  <span>输出 {formatTokens(row.totals.output)}</span>
                  <span>缓存读取 {formatTokens(row.totals.cacheRead)}</span>
                  {!session ? (
                    <PluginButton
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        filterModel(row.key)
                        setExpanded(null)
                        setByModel(false)
                      }}
                    >
                      查看会话 →
                    </PluginButton>
                  ) : null}
                </div>
                {session && row.subagents.length > 0 ? (
                  <>
                    <div className="usage-row">
                      <Columns name="主代理" totals={row.mainTotals} />
                    </div>
                    {row.subagents.map((child) => (
                      <div className="usage-row" key={child.taskId}>
                        <Columns name={child.title} totals={child.totals} />
                      </div>
                    ))}
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })}
      {!byModel ? <UsageMore {...sessions} /> : null}
    </section>
  )
}
