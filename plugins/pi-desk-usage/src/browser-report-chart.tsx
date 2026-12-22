import { useState } from 'react'
import { DAY_MS } from './l4-usage-calendar.js'
import {
  dateText,
  displayValue,
  labels,
  metricValue,
  periodText,
  timeText,
  type Metric,
  type UsagePoint
} from './browser-metrics.js'

export function UsageChart({
  points,
  metric,
  zone,
  daily = false,
  week = false,
  selected,
  onSelect
}: {
  points: UsagePoint[]
  metric: Metric
  zone: string
  daily?: boolean
  week?: boolean
  selected: number | null
  onSelect: (index: number) => void
}): React.JSX.Element {
  const [hover, setHover] = useState<number | null>(null)
  const rates = metric === 'rate'
  const values = points.map((p) => metricValue(metric, p))
  const max = values.reduce<number>((m, v) => Math.max(m, v ?? 0), 0)
  const top = rates ? 1 : max
  const start = points[0]?.startAt ?? 0
  const end = points.at(-1)?.endAt ?? start
  const text = (p: UsagePoint): string => (daily ? dateText(p.startAt, zone) : periodText(p, zone))
  const active = hover === null ? null : points[hover]
  const ticks = points.length < 4 ? [0, 1] : [0, 1 / 3, 2 / 3, 1]
  return (
    <div className="usage-chart" data-week={week} role="group" aria-label={`${labels[metric]}趋势`}>
      <div className="usage-scale">
        <span>{displayValue(metric, top)}</span>
        <span>{displayValue(metric, 0)}</span>
      </div>
      <div
        className="usage-plot"
        data-filtered={selected !== null}
        onPointerLeave={() => setHover(null)}
      >
        {points.map((p, index) => {
          const value = values[index]!
          const display = displayValue(metric, value)
          const height = top && value !== null ? (100 * value) / top : 0
          return (
            <button
              key={p.startAt}
              type="button"
              aria-label={`${text(p)}，${labels[metric]} ${display}`}
              aria-pressed={selected === index}
              style={{
                flexGrow: daily ? 1 : ((p.endAt - p.startAt) / (end - start)) * points.length
              }}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setHover(index)
              }}
              onFocus={(event) => {
                if (event.currentTarget.matches(':focus-visible')) setHover(index)
              }}
              onBlur={() => setHover(null)}
              onClick={() => {
                setHover(null)
                onSelect(index)
              }}
            >
              {week ? (
                <>
                  <span className="usage-week-value">{display}</span>
                  <span className="usage-week-date">
                    <span>{dateText(p.startAt, zone).slice(0, 3)}</span>
                    {dateText(p.startAt, zone).slice(-2)}
                  </span>
                </>
              ) : null}
              {rates ? (
                value !== null ? (
                  <i className="usage-dot" style={{ bottom: `${height}%` }} />
                ) : null
              ) : value ? (
                <i className="usage-bar" style={{ height: `${height}%` }} />
              ) : null}
            </button>
          )
        })}
        {active && hover !== null ? (
          <div
            className="usage-tooltip"
            style={{ left: `clamp(6rem,${(100 * (hover + 0.5)) / points.length}%,100% - 6rem)` }}
          >
            {text(active)}
            <br />
            <strong>
              {labels[metric]} {displayValue(metric, values[hover]!)}
            </strong>
          </div>
        ) : null}
        {!top || (rates && values.every((v) => v === null)) ? (
          <span className="usage-plot-empty">
            {rates ? '暂无输入' : `该范围${labels[metric]}为 0`}
          </span>
        ) : null}
      </div>
      {!week ? (
        <div className="usage-axis">
          {ticks.map((t) => {
            const at = start + t * (end - start)
            return (
              <span key={t}>
                {daily || end - start > DAY_MS
                  ? dateText(t === 1 ? end - 1 : at, zone)
                  : timeText(at, zone)}
              </span>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
