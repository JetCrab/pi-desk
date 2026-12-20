import { addTotals, emptyTotals, promptTokens } from './l4-usage-aggregate.js'
import { dateKeyAt, HOUR_MS, timeText, zonedHourStart } from './l4-usage-calendar.js'
import { formatTokens } from './l4-usage-format.js'
import type { UsageModelSnapshot, UsageSeriesPoint, UsageTotals } from './protocol.js'

export type Period = { startAt: number; endAt: number }
export type UsagePoint = Period & { totals: UsageTotals; calls: number }
export type Metric = 'cost' | 'prompt' | 'output' | 'rate' | 'tokens' | 'calls' | 'cacheRead'
export const labels: Record<Metric, string> = {
  cost: '费用',
  prompt: '输入',
  output: '输出',
  rate: '缓存命中率',
  tokens: '总 Token',
  calls: '模型调用',
  cacheRead: '缓存读取'
}

export function sumUsage(
  rows: readonly { totals: UsageTotals; calls: number }[]
): Pick<UsagePoint, 'totals' | 'calls'> {
  const totals = emptyTotals()
  let calls = 0
  for (const item of rows) {
    addTotals(totals, item.totals)
    calls += item.calls
  }
  return { totals, calls }
}

export function metricValue(
  key: Metric,
  { totals, calls }: Pick<UsagePoint, 'totals' | 'calls'>
): number | null {
  const prompt = promptTokens(totals)
  if (key === 'prompt') return prompt
  if (key === 'tokens') return prompt + totals.output
  if (key === 'rate') return prompt ? totals.cacheRead / prompt : null
  if (key === 'calls') return calls
  return totals[key]
}

export function cost(value: number): string {
  if (value === 0) return '$0'
  return value < 0.0001 ? '<$0.0001' : `$${value.toFixed(value < 0.01 ? 4 : 2)}`
}

export function displayValue(key: Metric, value: number | null): string {
  if (value === null) return '—'
  if (key === 'cost') return cost(value)
  if (key === 'rate') return `${Number((value * 100).toFixed(1))}%`
  if (key === 'calls') return String(value)
  return formatTokens(value)
}

export function dateText(at: number, zone: string): string {
  return dateKeyAt(at, zone).slice(5).replace('-', '/')
}

export { timeText }

export function periodText({ startAt, endAt }: Period, zone: string): string {
  const from = dateText(startAt, zone)
  const to = dateText(endAt, zone)
  return `${from} ${timeText(startAt, zone)} – ${from === to ? '' : to + ' '}${timeText(endAt, zone)}`
}

export function duration(ms: number): string {
  if (ms <= 0) return '0 分钟'
  if (ms < 60000) return ms < 1000 ? '<1 秒' : `${Math.floor(ms / 1000)} 秒`
  const minutes = Math.round(ms / 60000)
  return minutes < 60 ? `${minutes} 分钟` : `${Math.floor(minutes / 60)} 时 ${minutes % 60} 分`
}

// 柱图、表格与选段汇总使用同一批模型分项，不能把整段模型合计放在局部会话旁。
export function modelsFor(
  points: readonly UsageSeriesPoint[],
  model: string,
  period?: Period
): UsageModelSnapshot[] {
  const result = new Map<string, UsageModelSnapshot>()
  for (const point of points) {
    if (period && (point.startAt < period.startAt || point.startAt >= period.endAt)) continue
    for (const row of point.models) {
      if (model && row.key !== model) continue
      let total = result.get(row.key)
      if (!total) {
        total = { ...row, calls: 0, totals: emptyTotals() }
        result.set(row.key, total)
      }
      addTotals(total.totals, row.totals)
      total.calls += row.calls
    }
  }
  return [...result.values()].sort(
    (a, b) => b.totals.cost - a.totals.cost || promptTokens(b.totals) - promptTokens(a.totals)
  )
}

export function reportPoints(
  series: readonly UsageSeriesPoint[],
  model: string,
  daily: boolean,
  zone: string
): UsagePoint[] {
  const points: UsagePoint[] = []
  let previous: string | number | undefined
  for (const part of series) {
    const key = daily ? dateKeyAt(part.startAt, zone) : zonedHourStart(part.startAt, zone)
    if (key !== previous) {
      points.push({ startAt: part.startAt, endAt: part.endAt, totals: emptyTotals(), calls: 0 })
      previous = key
    }
    const point = points[points.length - 1]!
    point.endAt = part.endAt
    for (const row of part.models) {
      if (model && row.key !== model) continue
      addTotals(point.totals, row.totals)
      point.calls += row.calls
    }
  }
  return points
}

export function bucketLabel(ms: number): string {
  if (ms >= 24 * HOUR_MS) return '每天'
  if (ms >= HOUR_MS) return ms === HOUR_MS ? '每小时' : `每 ${ms / HOUR_MS} 小时`
  return ms === 60000 ? '每分钟' : `每 ${ms / 60000} 分钟`
}
