import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type {
  BrowserApplicationImplementation,
  BrowserPluginHost
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginAlert,
  PluginButton,
  PluginErrorBoundary,
  PluginHostProvider,
  PluginLoadingState,
  PluginScroll,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import { UsageMetrics, UsagePicker, UsageTools } from './browser-controls.js'
import { useUsageQuery, useUsageRefresh } from './browser-data.js'
import {
  dateText,
  displayValue,
  labels,
  metricValue,
  modelsFor,
  periodText,
  reportPoints,
  sumUsage,
  type Metric,
  type Period,
  type UsagePoint
} from './browser-metrics.js'
import { UsageChart } from './browser-report-chart.js'
import { UsageRanking } from './browser-ranking.js'
import { useUsageTimeZone } from './browser-settings.js'
import { usageStyles } from './browser-styles.js'
import {
  addDays,
  addMonths,
  buildUsageCalendar,
  dateKeyAt,
  dateStart,
  DAY_MS,
  formatMonth,
  monthKeyAt,
  monthRange,
  monthWeekdayOffset,
  zonedHourStart
} from './l4-usage-calendar.js'
import { formatTokens } from './l4-usage-format.js'
import type { UsageReportSnapshot } from './protocol.js'

const ranges = { '24h': '24 小时', today: '今天', '7d': '7 天', '30d': '30 天', month: '本月' }
type RangeMode = keyof typeof ranges

function rangeFor(mode: RangeMode, month: string, zone: string, now: number): Period {
  if (mode === '24h') {
    const endAt = zonedHourStart(now, zone)
    return { startAt: endAt - DAY_MS, endAt }
  }
  if (mode === 'month') {
    const range = monthRange(month, zone)
    return { startAt: range.startAt, endAt: Math.min(now, range.endAt) }
  }
  const start = addDays(dateKeyAt(now, zone), mode === 'today' ? 0 : mode === '7d' ? -6 : -29)
  return { startAt: dateStart(start, zone), endAt: now }
}

interface DayViewProps {
  points: UsagePoint[]
  metric: Metric
  zone: string
  selected: number | null
  onSelect: (index: number) => void
}
function Days({
  points,
  metric,
  zone,
  selected,
  onSelect,
  month,
  endAt
}: { month?: string; endAt?: number } & DayViewProps): React.JSX.Element {
  const values = points.map((p) => metricValue(metric, p))
  const max = values.reduce<number>((a, b) => Math.max(a, b ?? 0), 0)
  return (
    <div
      className={month ? 'usage-month' : 'usage-days'}
      data-usage-calendar={month ? 'month' : 'range'}
    >
      {month ? Array.from('一二三四五六日').map((d) => <small key={d}>{d}</small>) : null}
      {points.map((p, index) => {
        const date = dateText(p.startAt, zone)
        const v = values[index]!
        const text = displayValue(metric, v)
        const future = endAt !== undefined && p.startAt >= endAt
        return (
          <button
            type="button"
            key={p.startAt}
            aria-pressed={selected === index}
            disabled={future}
            data-usage-date={dateKeyAt(p.startAt, zone)}
            aria-label={`${date} ${future ? '未到' : labels[metric] + ' ' + text}`}
            onClick={() => onSelect(index)}
            style={
              month
                ? {
                    gridColumnStart: index === 0 ? monthWeekdayOffset(month) + 1 : undefined,
                    background:
                      v && max
                        ? `color-mix(in srgb,var(--usage-ink) ${8 + 36 * Math.sqrt(v / max)}%,transparent)`
                        : undefined
                  }
                : undefined
            }
          >
            <span>{month ? Number(date.slice(-2)) : date}</span>
            {future ? null : (
              <>
                <strong>{text}</strong>
                {month && v ? <i /> : null}
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Dashboard({
  host,
  signal,
  zone
}: {
  host: BrowserPluginHost
  signal: AbortSignal
  zone: string
}): React.JSX.Element {
  const [refreshedAt, refresh] = useUsageRefresh(host)
  const [openedAt, setOpenedAt] = useState(Date.now)
  const [mode, setMode] = useState<RangeMode>('24h')
  const [pastMonth, setPastMonth] = useState<string | null>(null)
  const [model, setModel] = useState('')
  const [metric, setMetric] = useState<Metric>('cost')
  const [selectedAt, setSelectedAt] = useState<number | null>(null)
  const [list, setList] = useState(false)
  const query = useMemo(() => {
    const now = Math.max(openedAt, refreshedAt)
    const current = monthKeyAt(now, zone)
    const month = pastMonth ?? current
    return {
      current,
      month,
      input: { ...rangeFor(mode, month, zone, now), force: refreshedAt >= openedAt }
    }
  }, [zone, mode, pastMonth, refreshedAt, openedAt])
  const {
    data: report,
    loading,
    error
  } = useUsageQuery<UsageReportSnapshot>(host, 'report-get', query.input, signal)
  const daily = mode !== 'today' && mode !== '24h'
  const points = useMemo(
    () => (report ? reportPoints(report.series, model, daily, zone) : []),
    [report, model, daily, zone]
  )
  const monthDays = useMemo(() => {
    if (mode !== 'month' || !report) return []
    return buildUsageCalendar(query.month, report.series, model, report.endAt, zone).map(
      (d, index) => points[index] ?? { ...d, calls: 0 }
    )
  }, [mode, report, model, zone, query.month, points])
  const selected = points.findIndex((p) => p.startAt === selectedAt)
  const current = points[selected]
  const models = useMemo(
    () => (report ? modelsFor(report.series, model, current) : []),
    [report, model, current]
  )
  const sessionInput = useMemo(
    () => ({
      startAt: current?.startAt ?? query.input.startAt,
      endAt: current?.endAt ?? query.input.endAt,
      ...(model ? { model } : {})
    }),
    [query, current, model]
  )
  const summary = sumUsage(models)
  const choose = (next: RangeMode, month: string | null = null): void => {
    if (next === mode && month === pastMonth) return
    setOpenedAt(Date.now)
    setMode(next)
    setPastMonth(month)
    setSelectedAt(null)
    setList(false)
  }
  const view = {
    points,
    metric,
    zone,
    selected: selected < 0 ? null : selected,
    onSelect: (index: number): void => {
      setSelectedAt(index === selected ? null : points[index]!.startAt)
    }
  }
  const selectedLabel = current
    ? daily
      ? dateText(current.startAt, zone)
      : periodText(current, zone)
    : ''
  const selection = report?.models.find((m) => m.key === model)
  const caption = daily
    ? `${dateText(query.input.startAt, zone)} – ${dateText(query.input.endAt - 1, zone)}`
    : periodText(query.input, zone)
  return (
    <PluginSurface className="usage-root usage-app" data-usage-application="">
      <style>{usageStyles}</style>
      <div className="usage-between usage-toolbar">
        <div className="usage-switch" aria-label="时间范围">
          {(Object.keys(ranges) as RangeMode[]).map((id) => (
            <PluginButton
              key={id}
              size="sm"
              variant="ghost"
              aria-pressed={id === mode}
              onClick={() => choose(id)}
            >
              {ranges[id]}
            </PluginButton>
          ))}
        </div>
        <UsageTools loading={loading} refresh={refresh} />
      </div>
      <PluginScroll
        className="usage-body"
        viewportClassName="usage-content"
        aria-label="模型用量内容"
      >
        <div className="usage-between">
          {mode === 'month' ? (
            <div className="usage-inline">
              <PluginButton
                size="sm"
                variant="ghost"
                aria-label="上个月"
                onClick={() => choose('month', addMonths(query.month, -1))}
              >
                ‹
              </PluginButton>
              <strong>{formatMonth(query.month, zone)}</strong>
              <PluginButton
                size="sm"
                variant="ghost"
                aria-label="下个月"
                disabled={!pastMonth}
                onClick={() => {
                  const next = addMonths(query.month, 1)
                  choose('month', next === query.current ? null : next)
                }}
              >
                ›
              </PluginButton>
            </div>
          ) : (
            <small>{caption}</small>
          )}
          {report ? (
            <UsagePicker
              label="筛选模型"
              all="全部模型"
              value={model}
              items={
                selection || !model
                  ? report.models
                  : [...report.models, { key: model, label: model }]
              }
              onChange={setModel}
            />
          ) : null}
        </div>
        {error ? <PluginAlert tone="error">{error}</PluginAlert> : null}
        {loading ? (
          <PluginLoadingState loading loadingLabel="正在统计用量…">
            {null}
          </PluginLoadingState>
        ) : null}
        {report ? (
          <>
            {report.skippedFiles ? (
              <PluginAlert tone="warning">
                {report.skippedFiles} 个会话文件有内容无法读取，统计已忽略对应部分。
              </PluginAlert>
            ) : null}
            {current || model ? (
              <div className="usage-inline usage-filter">
                <small>当前范围</small>
                {current ? (
                  <PluginButton
                    size="sm"
                    variant="secondary"
                    aria-label="清除时间筛选"
                    onClick={() => setSelectedAt(null)}
                  >
                    {selectedLabel} ×
                  </PluginButton>
                ) : null}
                {model ? (
                  <PluginButton
                    size="sm"
                    variant="secondary"
                    aria-label="清除模型筛选"
                    onClick={() => setModel('')}
                  >
                    {selection?.label ?? model} ×
                  </PluginButton>
                ) : null}
              </div>
            ) : null}
            <UsageMetrics active={metric} summary={summary} onSelect={setMetric} />
            <section className="usage-chart-section">
              <div className="usage-between">
                <div className="usage-inline">
                  <strong>
                    {daily ? '每日' : '每小时'}
                    {labels[metric]}
                  </strong>
                  {daily ? (
                    <PluginButton
                      size="sm"
                      variant="secondary"
                      aria-pressed={list}
                      onClick={() => setList(!list)}
                    >
                      {list ? (mode === 'month' ? '返回月历' : '返回趋势') : '逐日读数'}
                    </PluginButton>
                  ) : null}
                </div>
                <div className="usage-inline">
                  <PluginButton
                    size="sm"
                    variant="ghost"
                    aria-pressed={metric === 'cacheRead'}
                    onClick={() => setMetric('cacheRead')}
                  >
                    缓存读取 {formatTokens(summary.totals.cacheRead)}
                  </PluginButton>
                  <small>{summary.calls} 次调用</small>
                </div>
              </div>
              {list ? (
                <Days {...view} />
              ) : mode === 'month' ? (
                <Days {...view} points={monthDays} month={query.month} endAt={report.endAt} />
              ) : (
                <UsageChart {...view} daily={daily} week={mode === '7d'} />
              )}
            </section>
            <UsageRanking
              host={host}
              signal={signal}
              input={sessionInput}
              zone={zone}
              models={models}
              filterModel={setModel}
            />
          </>
        ) : null}
      </PluginScroll>
    </PluginSurface>
  )
}
function UsageApplication({
  host,
  signal
}: {
  host: BrowserPluginHost
  signal: AbortSignal
}): React.JSX.Element {
  const zone = useUsageTimeZone(host)
  return <Dashboard key={zone} host={host} signal={signal} zone={zone} />
}
const implementation: BrowserApplicationImplementation = {
  mount({ container, host, signal }) {
    const root = createRoot(container)
    root.render(
      <PluginHostProvider host={host}>
        <PluginErrorBoundary>
          <UsageApplication host={host} signal={signal} />
        </PluginErrorBoundary>
      </PluginHostProvider>
    )
    return (): void => {
      root.unmount()
    }
  }
}
export default implementation
