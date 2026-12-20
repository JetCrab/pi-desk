import { PluginButton, PluginEmptyState } from '@jetcrab/pi-desk-sdk/react/base'
import { UsageMore } from './browser-controls.js'
import { cost, dateText, duration, periodText, timeText } from './browser-metrics.js'
import { promptTokens } from './l4-usage-aggregate.js'
import { formatTokens } from './l4-usage-format.js'
import type {
  UsageActivity,
  UsageAnalysisSource,
  UsageSessionTimelineSnapshot
} from './protocol.js'

const statuses = {
  running: '运行中',
  completed: '已完成',
  failed: '失败',
  stopped: '已停止',
  interrupted: '已中断'
}
export function Agents({
  sources,
  timeline,
  showEvents
}: {
  sources: UsageAnalysisSource[]
  timeline: UsageSessionTimelineSnapshot
  showEvents: (key: string) => void
}): React.JSX.Element {
  const all = sources.reduce((sum, s) => sum + s.totals.cost, 0)
  const main = sources.find((s) => s.kind === 'main')!
  const byKey = new Map(timeline.sources.map((s) => [s.key, s]))
  return (
    <section aria-label="代理使用量">
      <div className="usage-between">
        <strong>代理费用占比</strong>
        <small>全会话 · {sources.length} 个代理</small>
      </div>
      <div className="usage-agent usage-columns">
        <span>代理</span>
        <span>Token</span>
        <span>调用</span>
        <span>运行时长</span>
        <span>费用 ↓</span>
      </div>
      {[...sources]
        .sort((a, b) => b.totals.cost - a.totals.cost)
        .map((s) => {
          const track = byKey.get(s.key)
          const ms =
            track?.runs.reduce((total, r) => total + (r.endAt ?? timeline.endAt) - r.startAt, 0) ??
            0
          const tokens = formatTokens(promptTokens(s.totals) + s.totals.output)
          const percent = all ? (100 * s.totals.cost) / all : 0
          const meta =
            s.kind === 'main'
              ? '当前会话'
              : `${s.agentType} · ${s.runCount} 次运行 · ${statuses[s.status]}`
          return (
            <button
              key={s.key}
              className="usage-agent"
              type="button"
              onClick={() => showEvents(s.key)}
            >
              <span>
                {s.kind === 'main' ? '主代理' : s.title}
                <small>{s.error ?? meta}</small>
                <small className="usage-compact">
                  {tokens} Token · {track?.calls ?? 0} 次 · {duration(ms)}
                </small>
              </span>
              <span>{tokens}</span>
              <span>{track?.calls ?? 0}</span>
              <span>{duration(ms)}</span>
              <span>
                <strong>{s.error ? '—' : cost(s.totals.cost)}</strong>
                {all && !s.error ? (
                  <>
                    <span className="usage-share">
                      <i style={{ width: `${percent}%` }} />
                    </span>
                    <small>{percent.toFixed(1)}%</small>
                  </>
                ) : null}
              </span>
            </button>
          )
        })}
      <small className="usage-split">
        主代理 {cost(main.totals.cost)} · 子代理合计 {cost(all - main.totals.cost)}
      </small>
    </section>
  )
}

const kinds = {
  model: '模型',
  tool: '工具',
  'subagent-run': '子代理',
  'context-ignore': '上下文',
  compaction: '上下文'
}

export function Events({
  page,
  zone,
  keys,
  sources,
  kind,
  setKind
}: {
  page: {
    items: UsageActivity[]
    total: number
    loading: boolean
    error?: string
    loadMore: () => void
  }
  zone: string
  keys: string[]
  sources: UsageAnalysisSource[]
  kind: string
  setKind: (kind: string) => void
}): React.JSX.Element {
  const names = new Map(sources.map((s) => [s.key, s.kind === 'main' ? '主代理' : s.title]))
  const items = page.items.filter(
    (a) =>
      (!keys.length || keys.includes(a.sourceKey)) && (kind === '全部' || kinds[a.kind] === kind)
  )
  const more = page.total > page.items.length
  return (
    <section aria-label="会话活动列表">
      <div className="usage-between">
        <div className="usage-switch" aria-label="事件类型">
          {['全部', '模型', '工具', '子代理', '上下文'].map((name) => (
            <PluginButton
              key={name}
              size="sm"
              variant="ghost"
              aria-pressed={kind === name}
              onClick={() => setKind(name)}
            >
              {name}
            </PluginButton>
          ))}
        </div>
        <small>
          {more ? `已加载 ${page.items.length}/${page.total} · ` : ''}
          {items.length} 条事件
        </small>
      </div>
      {!items.length && !page.loading && !page.error ? (
        <PluginEmptyState>
          {more ? '已加载的事件中没有匹配项' : '当前范围没有匹配事件'}
        </PluginEmptyState>
      ) : null}
      {items.map((a, i) => {
        const day = dateText(a.timestamp, zone)
        const model = a.kind === 'model'
        const detail = model ? a.label : a.kind === 'tool' ? a.detail : null
        const length = a.endAt === null ? null : duration(a.endAt - a.timestamp)
        return (
          <div key={a.id}>
            {i === 0 || dateText(items[i - 1]!.timestamp, zone) !== day ? (
              <small className="usage-event-day">{day}</small>
            ) : null}
            <div className="usage-event">
              <time>{timeText(a.timestamp, zone)}</time>
              <span data-context={kinds[a.kind] === '上下文'}>
                {model ? (a.detail ?? '模型调用') : a.label}
                {detail ? <small>{detail}</small> : null}
              </span>
              <span>
                {names.get(a.sourceKey)}
                {a.endAt !== null ? (
                  <small>{periodText({ startAt: a.timestamp, endAt: a.endAt }, zone)}</small>
                ) : null}
              </span>
              <span>
                {a.totals ? cost(a.totals.cost) : length}
                {a.totals ? (
                  <small>{formatTokens(promptTokens(a.totals) + a.totals.output)} Token</small>
                ) : null}
                {a.status ? (
                  <small>{a.status === 'running' ? '未记录结束' : statuses[a.status]}</small>
                ) : null}
              </span>
            </div>
          </div>
        )
      })}
      <UsageMore {...page} />
    </section>
  )
}
