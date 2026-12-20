import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PluginAlert, PluginButton, PluginLoadingState } from '@jetcrab/pi-desk-sdk/react/base'
import type { HostRegion } from '@jetcrab/pi-desk-sdk/settings'
import type { TiboSnapshot, TiboSummary } from '../l4-tibo-protocol.js'
import { regionTime, tiboText } from '../l4-tibo-locale.js'
import { TiboIcon } from './l2-tibo-icon.js'
import type { TiboRowProps } from './l2-tibo-post-view.js'

function formatters(region: HostRegion): {
  day(value: number): string
  clock(value: number): string
  stamp(value: number): string
} {
  const { locale, timeZone } = region
  const date = new Intl.DateTimeFormat(locale, { timeZone, month: 'short', day: 'numeric' })
  const year = new Intl.DateTimeFormat(locale, { timeZone, year: 'numeric' })
  const full = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  })
  function day(value: number): string {
    const now = Date.now()
    if (year.format(value) !== year.format(now)) return full.format(value)
    const label = date.format(value)
    return label === date.format(now) ? `${tiboText(region, '今天', 'Today')} · ${label}` : label
  }
  return {
    day,
    clock: time.format,
    stamp(value) {
      return full.format(value) === full.format(Date.now())
        ? time.format(value)
        : `${day(value)} ${time.format(value)}`
    }
  }
}

function FeedHeader({
  snapshot,
  region,
  stamp,
  onSettings
}: {
  snapshot: TiboSnapshot
  region: HostRegion
  stamp(value: number): string
  onSettings(): void
}): React.JSX.Element {
  const [showError, setShowError] = useState(false)
  const { settings, status, records } = snapshot
  const { error, lastSuccessAt } = status
  const settingsLabel = tiboText(region, '设置', 'Settings')
  const guide = tiboText(region, '使用说明', 'Usage guide')
  const updated =
    lastSuccessAt === null ? null : (
      <time className="tibo-updated" title={regionTime(lastSuccessAt, region)}>
        {tiboText(region, '上次更新', 'Updated')} {stamp(lastSuccessAt)}
      </time>
    )
  return (
    <>
      <header className="tibo-bar">
        <div className="tibo-inline tibo-profile">
          <h2 className="tibo-page-title">Tibo</h2>
          <a href="https://x.com/thsottiaux" target="_blank" rel="noopener noreferrer">
            @thsottiaux
            <TiboIcon name="external" />
          </a>
        </div>
        <div className="tibo-inline tibo-actions">
          {error && records.length ? (
            <PluginButton
              variant="ghost"
              className="tibo-sync"
              aria-expanded={showError}
              onClick={() => setShowError(!showError)}
            >
              <span className="tibo-inline tibo-failure">
                <TiboIcon name="warning" />
                {tiboText(region, '更新失败', 'Update failed')}
              </span>
              {updated}
              <TiboIcon name="down" />
            </PluginButton>
          ) : (
            <span className="tibo-note">
              {settings.enabled ? updated : tiboText(region, '监听已暂停', 'Paused')}
            </span>
          )}
          <PluginButton
            variant="ghost"
            className="tibo-config-button"
            aria-label={settingsLabel}
            title={settingsLabel}
            onClick={onSettings}
          >
            <TiboIcon name="settings" />
            <span>{settingsLabel}</span>
          </PluginButton>
          <a
            className="tibo-help"
            title={guide}
            aria-label={guide}
            href="https://pidesk.dev/docs/tibo/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <TiboIcon name="help" />
          </a>
        </div>
      </header>
      {error && (showError || !records.length) ? (
        <div className="tibo-error" role="alert">
          {error}
          {lastSuccessAt !== null ? (
            <p className="tibo-note">
              {tiboText(region, '上次更新', 'Last updated')} {regionTime(lastSuccessAt, region)}
            </p>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

export function TiboFeedView({
  snapshot,
  region,
  error,
  onRetry,
  onSettings,
  renderForecast,
  renderRow
}: {
  snapshot: TiboSnapshot
  region: HostRegion
  error: string | null
  onRetry(): void
  onSettings(): void
  renderForecast(post: TiboSummary, source: string, reveal: () => void): ReactNode
  renderRow(props: TiboRowProps): ReactNode
}): React.JSX.Element {
  const [limit, setLimit] = useState(10)
  const [onlyResets, setOnlyResets] = useState(false)
  const [expanded, setExpanded] = useState<string[]>([])
  const [sourceFocus, setSourceFocus] = useState(0)
  const sourceButton = useRef<HTMLButtonElement>(null)
  const { records, status } = snapshot
  const { day, clock, stamp } = useMemo(() => formatters(region), [region])
  const resets = records.filter(
    ({ resetLevel }) => resetLevel === 'announced' || resetLevel === 'possible'
  )
  const forecast = resets[0]
  const filtered = onlyResets ? resets : records
  const visible = filtered.slice(0, limit)
  const dates = visible.map((post) => day(post.publishedAt))

  useLayoutEffect(() => {
    if (sourceFocus) sourceButton.current?.focus()
  }, [sourceFocus])

  function setOpen(id: string, open: boolean): void {
    setExpanded((previous) => {
      const retained = previous.filter(
        (key) => key !== id && records.some((post) => post.id === key)
      )
      return open ? [...retained, id] : retained
    })
  }

  function revealForecast(): void {
    setLimit(Math.max(limit, filtered.indexOf(forecast) + 1))
    setOpen(forecast.id, true)
    setSourceFocus((value) => value + 1)
  }

  return (
    <div className="tibo-feed">
      <FeedHeader snapshot={snapshot} region={region} stamp={stamp} onSettings={onSettings} />
      {error && error !== status.error ? (
        <PluginAlert tone="error" density="compact">
          {error}
          <PluginButton size="sm" onClick={onRetry}>
            {tiboText(region, '重试', 'Retry')}
          </PluginButton>
        </PluginAlert>
      ) : null}
      {forecast ? renderForecast(forecast, stamp(forecast.publishedAt), revealForecast) : null}
      {records.length ? (
        <section>
          <div className="tibo-bar tibo-feed-head">
            <h3 className="tibo-inline">
              {tiboText(region, '最近动态', 'Recent posts')}
              <span className="tibo-note">
                {filtered.length}
                {tiboText(region, ' 条', '')}
              </span>
            </h3>
            <div
              className="tibo-filters"
              role="group"
              aria-label={tiboText(region, '动态范围', 'Filter posts')}
            >
              <PluginButton
                variant="ghost"
                size="sm"
                aria-pressed={!onlyResets}
                onClick={() => setOnlyResets(false)}
              >
                {tiboText(region, '全部', 'All')}
              </PluginButton>
              <PluginButton
                variant="ghost"
                size="sm"
                aria-pressed={onlyResets}
                onClick={() => setOnlyResets(true)}
              >
                {tiboText(region, '重置相关', 'Resets')}
              </PluginButton>
            </div>
          </div>
          {visible.map((post, index) => {
            const label = dates[index]
            const start = dates[index - 1] !== label
            const end = dates[index + 1] !== label
            const open = expanded.includes(post.id)
            return (
              <div key={post.id} className="tibo-item">
                {start ? <h4 className="tibo-date">{label}</h4> : null}
                <div className={end ? 'tibo-row' : 'tibo-row tibo-connected'}>
                  {renderRow({
                    post,
                    region,
                    time: clock(post.publishedAt),
                    open,
                    onToggle: () => setOpen(post.id, !open),
                    buttonRef: post.id === forecast?.id ? sourceButton : undefined
                  })}
                </div>
              </div>
            )
          })}
          {!filtered.length ? (
            <p className="tibo-empty">
              {tiboText(region, '暂无重置相关动态', 'No reset posts yet')}
            </p>
          ) : null}
          {filtered.length > limit ? (
            <PluginButton
              className="tibo-more"
              variant="ghost"
              onClick={() => setLimit(limit + 10)}
            >
              {tiboText(region, '更多动态', 'More posts')}
              <TiboIcon name="down" />
            </PluginButton>
          ) : null}
        </section>
      ) : status.polling ? (
        <PluginLoadingState
          loading
          loadingLabel={tiboText(region, '正在读取最新动态…', 'Loading recent posts…')}
        >
          {null}
        </PluginLoadingState>
      ) : (
        <p className="tibo-empty">{tiboText(region, '暂无动态', 'No posts yet')}</p>
      )}
    </div>
  )
}
