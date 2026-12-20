import { useState } from 'react'
import {
  PluginButton,
  PluginCheckbox,
  PluginPopover,
  PluginScroll
} from '@jetcrab/pi-desk-sdk/react/base'
import { timeText, type Period } from './browser-metrics.js'
import { formatTokens } from './l4-usage-format.js'
import type { UsageSessionTimelineSnapshot, UsageTimelineSourceSnapshot } from './protocol.js'

const colors = [
  'var(--usage-ink)',
  'light-dark(#316baa,#83aed8)',
  'light-dark(#946619,#d7b474)',
  'light-dark(#a54c43,#d5918a)',
  'light-dark(#7557a9,#b4a0d8)'
]
function color(index: number): string {
  return colors[index % colors.length]!
}

export function SourceFilter({
  sources,
  keys,
  onChange
}: {
  sources: UsageTimelineSourceSnapshot[]
  keys: string[]
  onChange: (keys: string[]) => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const active = sources.filter((s) => !keys.length || keys.includes(s.key))
  const toggle = (key: string): void => {
    const next = sources
      .filter((s) => (s.key === key ? !active.includes(s) : active.includes(s)))
      .map((s) => s.key)
    onChange(next.length === sources.length ? [] : next)
  }
  const label =
    keys.length === 0
      ? '全部代理'
      : active.length === 1
        ? active[0]!.title
        : `已选 ${active.length} 个代理`
  return (
    <PluginPopover
      className="usage-source-menu"
      open={open}
      onOpenChange={setOpen}
      align="end"
      trigger={
        <PluginButton variant="secondary" size="sm" aria-label={`代理筛选：${label}`}>
          <span className="usage-source-label">{label}</span> ▾
        </PluginButton>
      }
    >
      <PluginScroll className="usage-source-popover" aria-label="代理筛选">
        <PluginButton variant="ghost" size="sm" onClick={() => onChange([])}>
          全部代理
        </PluginButton>
        {sources.map((s, i) => (
          <label key={s.key}>
            <PluginCheckbox checked={active.includes(s)} onChange={() => toggle(s.key)} />
            <i style={{ background: color(i) }} />
            {s.title}
          </label>
        ))}
      </PluginScroll>
    </PluginPopover>
  )
}

export function UsageTracks({
  timeline,
  keys,
  selected,
  zone
}: {
  timeline: UsageSessionTimelineSnapshot
  keys: string[]
  selected?: Period
  zone: string
}): React.JSX.Element {
  const { startAt, endAt } = timeline
  const sources = timeline.sources.filter((s) => !keys.length || keys.includes(s.key))
  const markers = timeline.markers.filter((m) => !keys.length || keys.includes(m.sourceKey))
  const x = (t: number): number => (100 * (t - startAt)) / (endAt - startAt)
  const paths = sources.flatMap((source) =>
    source.segments.map((segment) => {
      const index = segment.findIndex((point) => point.at >= startAt)
      const visible = index < 0 ? [] : segment.slice(index).filter((point) => point.at < endAt)
      // 放大后保留区间起点前最近一次输入，避免误画为从零增长。
      if (index > 0) visible.unshift({ ...segment[index - 1]!, at: startAt })
      return { source, visible }
    })
  )
  const max = paths.reduce(
    (value, p) => p.visible.reduce((v, point) => Math.max(v, point.prompt), value),
    0
  )
  const y = (v: number): number => 54 - (v / Math.max(1, max)) * 48
  return (
    <div className="usage-tracks">
      <div className="usage-track">
        <small>
          上下文
          <br />
          {formatTokens(max)}
        </small>
        <svg
          role="img"
          aria-label="上下文大小趋势"
          viewBox="0 0 1000 60"
          preserveAspectRatio="none"
        >
          {selected ? (
            <rect
              x={x(selected.startAt) * 10}
              width={x(selected.endAt) * 10 - x(selected.startAt) * 10}
              height="60"
              fill="currentColor"
              opacity=".08"
            />
          ) : null}
          {paths.map(({ source, visible }, i) => {
            if (!visible.length) return null
            const [first, ...rest] = visible
            let path = `M${x(first!.at) * 10} ${y(first!.prompt)}`
            for (const point of rest) path += ` H${x(point.at) * 10} V${y(point.prompt)}`
            if (!rest.length) path += ' h5'
            return (
              <path
                key={i}
                d={path}
                fill="none"
                stroke={color(timeline.sources.indexOf(source))}
                strokeWidth="1.7"
                vectorEffect="non-scaling-stroke"
              >
                <title>{source.title}</title>
              </path>
            )
          })}
          {markers.map((m, i) => (
            <line
              key={i}
              data-usage-marker={m.kind}
              x1={x(m.timestamp) * 10}
              x2={x(m.timestamp) * 10}
              y1="0"
              y2="60"
              stroke="var(--status-warning,currentColor)"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            >
              <title>
                {timeText(m.timestamp, zone)}{' '}
                {m.kind === 'compaction' ? '上下文压缩' : '上下文忽略'}
              </title>
            </line>
          ))}
        </svg>
      </div>
      <div role="img" aria-label="工具和子代理活动轨道">
        {sources.map((source) => {
          const index = timeline.sources.indexOf(source)
          const runs = source.runs.map((run) => ({ ...run, label: source.title }))
          const tools = timeline.activities
            .filter((a) => a.sourceKey === source.key && a.kind === 'tool')
            .map((a) => ({
              startAt: a.timestamp,
              endAt: a.endAt,
              label: `${a.label} · ${a.detail ?? source.title}`
            }))
          return (
            <div className="usage-track" key={source.key}>
              <small title={source.title}>{index === 0 ? '主代理' : `代理 ${index}`}</small>
              <div className="usage-lane" style={{ color: color(index) }}>
                {[...runs, ...tools].map((activity, i) => {
                  const start = Math.max(startAt, activity.startAt),
                    end = Math.min(endAt, activity.endAt ?? endAt)
                  return end < start ? null : (
                    <i
                      key={i}
                      data-tool={i >= runs.length}
                      title={`${timeText(start, zone)} ${activity.label}`}
                      style={{ left: `${x(start)}%`, width: `${x(end) - x(start)}%` }}
                    />
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      {markers.length || timeline.sampled ? (
        <div className="usage-inline usage-marker-notes">
          {markers.slice(0, 4).map((m, i) => (
            <small key={i}>
              {timeText(m.timestamp, zone)} {m.kind === 'compaction' ? '压缩' : '忽略'}
            </small>
          ))}
          {markers.length > 4 ? <small>共 {markers.length} 次上下文调整</small> : null}
          {timeline.sampled ? <small>上下文已采样</small> : null}
        </div>
      ) : null}
    </div>
  )
}
