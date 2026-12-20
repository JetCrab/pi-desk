import { useMemo, useState } from 'react'
import type { BrowserComposerPanelTarget, BrowserPluginHost } from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginAlert,
  PluginButton,
  PluginLoadingState,
  PluginScroll,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import { UsageMetrics, UsageTools } from './browser-controls.js'
import { useUsagePage, useUsageQuery, useUsageRefresh } from './browser-data.js'
import {
  bucketLabel,
  cost,
  displayValue,
  duration,
  labels,
  metricValue,
  periodText,
  sumUsage,
  type Metric,
  type Period,
  type UsagePoint
} from './browser-metrics.js'
import { UsageChart } from './browser-report-chart.js'
import { Agents, Events } from './browser-session-lists.js'
import { SourceFilter, UsageTracks } from './browser-session-timeline.js'
import { useUsageTimeZone } from './browser-settings.js'
import { usageStyles } from './browser-styles.js'
import { promptTokens } from './l4-usage-aggregate.js'
import { formatTokens } from './l4-usage-format.js'
import type {
  UsageActivity,
  UsageSessionAnalysisSnapshot,
  UsageSessionTimelineSnapshot
} from './protocol.js'

type AnalysisTab = '趋势' | '代理' | '事件'
const metrics: Metric[] = ['tokens', 'calls', 'cost', 'rate']

function Selection({
  point,
  active,
  zone,
  zoom,
  events
}: {
  point?: UsagePoint
  active: string
  zone: string
  zoom?: () => void
  events: () => void
}): React.JSX.Element {
  return (
    <div className="usage-between usage-detail" data-usage-selected={!!point}>
      <div>
        {point ? (
          <>
            <strong>{periodText(point, zone)}</strong>
            <div className="usage-inline">
              <small>{formatTokens(promptTokens(point.totals) + point.totals.output)} Token</small>
              <small>{point.calls} 次调用</small>
              <small>{cost(point.totals.cost)}</small>
              <small>命中 {displayValue('rate', metricValue('rate', point))}</small>
            </div>
            <small>
              输入 {formatTokens(promptTokens(point.totals))} · 输出{' '}
              {formatTokens(point.totals.output)}
            </small>
          </>
        ) : (
          <strong>{active}</strong>
        )}
      </div>
      <div className="usage-inline">
        {zoom ? (
          <PluginButton variant="ghost" size="sm" onClick={zoom}>
            放大此段
          </PluginButton>
        ) : null}
        <PluginButton variant="secondary" size="sm" onClick={events}>
          {point ? '查看时段事件' : '查看事件'} →
        </PluginButton>
      </div>
    </div>
  )
}

export function SessionAnalysisPanel({
  target,
  host,
  signal
}: {
  target: BrowserComposerPanelTarget
  host: BrowserPluginHost
  signal: AbortSignal
}): React.JSX.Element {
  const zone = useUsageTimeZone(host)
  const [refreshId, refresh] = useUsageRefresh(host)
  const [tab, setTab] = useState<AnalysisTab>('趋势')
  const [kind, setKind] = useState('全部')
  const [metric, setMetric] = useState<Metric>('tokens')
  const [keys, setKeys] = useState<string[]>([])
  const [selectedAt, setSelectedAt] = useState<number | null>(null)
  const [range, setRange] = useState<Period | null>(null)
  const refreshKey = `${zone}:${refreshId}`
  const input = useMemo(() => ({ source: { ...target.source } }), [target.source])
  const summary = useUsageQuery<UsageSessionAnalysisSnapshot>(
    host,
    'session-analysis-get',
    input,
    signal,
    refreshKey
  )
  const full = useUsageQuery<UsageSessionTimelineSnapshot>(
    host,
    'session-timeline-get',
    input,
    signal,
    refreshKey
  )
  const zoomInput = useMemo(() => (range ? { ...input, ...range } : null), [input, range])
  const zoomed = useUsageQuery<UsageSessionTimelineSnapshot>(
    host,
    'session-timeline-get',
    zoomInput,
    signal,
    refreshKey
  )
  const analysis = summary.data
  const timeline = range ? zoomed.data : full.data
  const loading = summary.loading || full.loading || zoomed.loading
  const error = summary.error ?? full.error ?? zoomed.error
  const visibleKeys = useMemo(
    () => keys.filter((k) => full.data?.sources.some((s) => s.key === k)),
    [keys, full.data]
  )
  const points = useMemo(
    () =>
      timeline?.buckets.map((p) =>
        visibleKeys.length
          ? {
              startAt: p.startAt,
              endAt: p.endAt,
              ...sumUsage(p.sources.filter((s) => visibleKeys.includes(s.sourceKey)))
            }
          : p
      ) ?? [],
    [timeline, visibleKeys]
  )
  const selected = points.findIndex((p) => p.startAt === selectedAt)
  const point = points[selected]
  const scope = point ?? timeline
  const eventInput = useMemo(
    () =>
      scope && tab === '事件' ? { ...input, startAt: scope.startAt, endAt: scope.endAt } : null,
    [scope, input, tab]
  )
  const page = useUsagePage<UsageActivity>(host, 'session-activity-get', eventInput, signal, 100)
  const choose = (next: AnalysisTab): void => {
    setTab(next)
    if (next !== '事件') setKind('全部')
  }
  const resetRange = (): void => {
    setRange(null)
    setSelectedAt(null)
  }
  const zoom = (): void => {
    if (!timeline || !point) return
    const margin = timeline.bucketMs * 3
    setRange({
      startAt: Math.max(point.startAt - margin, timeline.startAt),
      endAt: Math.min(point.endAt + margin, timeline.endAt)
    })
    setSelectedAt(null)
  }
  const canZoom = !!point && !!timeline && timeline.bucketMs > 60000 && timeline.buckets.length > 7
  const max = points.reduce<UsagePoint | undefined>((best, p) => {
    const v = metricValue(metric, p)
    return v !== null && (!best || v > (metricValue(metric, best) ?? 0)) ? p : best
  }, undefined)
  const peak =
    max && metricValue(metric, max)
      ? `${periodText(max, zone)} · ${labels[metric]}峰值 ${displayValue(metric, metricValue(metric, max))}`
      : '当前范围暂无峰值'
  const totals = analysis
    ? sumUsage(analysis.sources.map((s) => ({ totals: s.totals, calls: 0 }))).totals
    : null
  return (
    <PluginSurface className="usage-root usage-analysis" data-usage-session-analysis="">
      <style>{usageStyles}</style>
      <div className="usage-between usage-toolbar">
        <div className="usage-tabs" aria-label="会话分析视图">
          {(['趋势', '代理', '事件'] as const).map((t) => (
            <PluginButton
              key={t}
              size="sm"
              variant="ghost"
              aria-pressed={tab === t}
              onClick={() => choose(t)}
            >
              {t}
            </PluginButton>
          ))}
        </div>
        <UsageTools loading={loading} refresh={refresh} />
      </div>
      <PluginScroll
        className="usage-body"
        viewportClassName="usage-content"
        aria-label="会话分析内容"
      >
        {error ? <PluginAlert tone="error">{error}</PluginAlert> : null}
        {zoomed.error ? <PluginButton onClick={resetRange}>返回全会话</PluginButton> : null}
        {loading ? (
          <PluginLoadingState loading loadingLabel="正在读取会话分析…">
            {null}
          </PluginLoadingState>
        ) : null}
        {analysis && totals && full.data && timeline ? (
          <>
            <div className="usage-between usage-session-head">
              <strong title={analysis.session.title}>{analysis.session.title}</strong>
              <small>全会话 · {duration(full.data.endAt - full.data.startAt - 1)}</small>
            </div>
            {analysis.inherited ? (
              <PluginAlert tone="info">
                继承历史：
                {formatTokens(promptTokens(analysis.inherited) + analysis.inherited.output)} Token、
                {cost(analysis.inherited.cost)}；未计入本次会话。
              </PluginAlert>
            ) : null}
            {tab !== '事件' ? (
              <UsageMetrics summary={{ totals, calls: full.data.totalCalls }} />
            ) : null}
            {tab === '代理' ? (
              <Agents
                sources={analysis.sources}
                timeline={full.data}
                showEvents={(key) => {
                  setKeys([key])
                  resetRange()
                  choose('事件')
                }}
              />
            ) : (
              <>
                <div className="usage-between">
                  <div className="usage-inline usage-filter">
                    {point && tab === '事件' ? (
                      <PluginButton
                        size="sm"
                        variant="secondary"
                        aria-label="清除事件时段"
                        onClick={resetRange}
                      >
                        {periodText(point, zone)} ×
                      </PluginButton>
                    ) : (
                      <small>{periodText(timeline, zone)}</small>
                    )}
                    {range ? (
                      <PluginButton variant="secondary" size="sm" onClick={resetRange}>
                        返回全会话
                      </PluginButton>
                    ) : null}
                    {point && tab === '趋势' ? (
                      <PluginButton size="sm" variant="ghost" onClick={() => setSelectedAt(null)}>
                        清除选段
                      </PluginButton>
                    ) : null}
                  </div>
                  <SourceFilter sources={full.data.sources} keys={visibleKeys} onChange={setKeys} />
                </div>
                {tab === '事件' ? (
                  <Events
                    page={page}
                    sources={analysis.sources}
                    zone={zone}
                    keys={visibleKeys}
                    kind={kind}
                    setKind={setKind}
                  />
                ) : (
                  <>
                    <section className="usage-chart-section">
                      <div className="usage-between">
                        <strong>
                          {bucketLabel(timeline.bucketMs)}
                          {labels[metric]}
                        </strong>
                        <div className="usage-switch" aria-label="趋势指标">
                          {metrics.map((k) => (
                            <PluginButton
                              key={k}
                              size="sm"
                              variant="ghost"
                              aria-pressed={metric === k}
                              onClick={() => setMetric(k)}
                            >
                              {k === 'tokens'
                                ? 'Token'
                                : k === 'calls'
                                  ? '调用'
                                  : k === 'rate'
                                    ? '命中率'
                                    : '费用'}
                            </PluginButton>
                          ))}
                        </div>
                      </div>
                      <UsageChart
                        points={points}
                        zone={zone}
                        metric={metric}
                        selected={selected < 0 ? null : selected}
                        daily={timeline.bucketMs >= 86400000}
                        onSelect={(i) => setSelectedAt(i === selected ? null : points[i]!.startAt)}
                      />
                      <UsageTracks
                        timeline={timeline}
                        keys={visibleKeys}
                        selected={point}
                        zone={zone}
                      />
                    </section>
                    <Selection
                      point={point}
                      active={peak}
                      zone={zone}
                      zoom={canZoom ? zoom : undefined}
                      events={() => choose('事件')}
                    />
                  </>
                )}
              </>
            )}
          </>
        ) : null}
      </PluginScroll>
    </PluginSurface>
  )
}
