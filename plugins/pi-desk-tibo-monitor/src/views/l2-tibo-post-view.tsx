import { useState, type Ref } from 'react'
import {
  PluginAlert,
  PluginBadge,
  PluginButton,
  PluginLoadingState
} from '@jetcrab/pi-desk-sdk/react/base'
import type { HostRegion } from '@jetcrab/pi-desk-sdk/settings'
import type { TiboAnalysis, TiboRecord, TiboSummary } from '../l4-tibo-protocol.js'
import type { TiboPostState } from '../l2-browser-hooks.js'
import { regionTime, tiboText } from '../l4-tibo-locale.js'
import { TiboIcon } from './l2-tibo-icon.js'

function ResetBadge({
  level,
  region
}: {
  level: TiboSummary['resetLevel']
  region: HostRegion
}): React.JSX.Element | null {
  if (!level || level === 'none') return null
  return (
    <PluginBadge className={`tibo-tag tibo-${level}`} tone="warning">
      {level === 'announced'
        ? tiboText(region, '重置消息', 'Reset')
        : tiboText(region, '可能重置', 'Possible reset')}
    </PluginBadge>
  )
}

function disclaimer(region: HostRegion): string {
  return tiboText(region, '模型判断，非官方确认', 'Model assessment, not official confirmation')
}

function ZoneLabel({
  text,
  region
}: {
  text: string
  region: HostRegion
}): React.JSX.Element | null {
  const { timeZone } = region
  if (text.includes(timeZone)) return null
  // Etc/GMT 的数字正负号与 UTC 偏移相反；具备夏令时的地区保留原始时区名。
  const label = timeZone.startsWith('Etc/GMT')
    ? new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'shortOffset' })
        .formatToParts(0)
        .find((part) => part.type === 'timeZoneName')
        ?.value.replace('GMT', 'UTC')
    : timeZone
  return label && !text.includes(label) ? (
    <span className="tibo-note" title={timeZone}>
      {label}
    </span>
  ) : null
}

function TimeReferences({
  analysis,
  region,
  omitHeadline = false
}: {
  analysis: TiboAnalysis
  region: HostRegion
  omitHeadline?: boolean
}): React.JSX.Element {
  return (
    <>
      {analysis.times.map((time, index) => (
        <div className="tibo-time" key={index}>
          {!omitHeadline ? (
            <p>
              {time.localTime} <ZoneLabel text={time.localTime} region={region} />
            </p>
          ) : null}
          <p className="tibo-reference">
            {tiboText(region, '原文：', 'Original: ')}
            <span lang="en">{time.source}</span>
          </p>
          {time.assumption ? <p className="tibo-reference">{time.assumption}</p> : null}
        </div>
      ))}
    </>
  )
}

function PostStatus({
  detail,
  link,
  region
}: {
  detail: TiboPostState
  link: string
  region: HostRegion
}): React.JSX.Element | null {
  const { loading, record, error, retry } = detail
  if (error)
    return (
      <PluginAlert tone="error" density="compact">
        <span>{error}</span>
        <PluginButton size="sm" disabled={loading} onClick={retry}>
          {tiboText(region, '重试', 'Retry')}
        </PluginButton>
      </PluginAlert>
    )
  if (loading)
    return (
      <PluginLoadingState
        loading
        loadingLabel={
          record
            ? tiboText(region, '正在翻译…', 'Translating…')
            : tiboText(region, '正在读取动态…', 'Loading post…')
        }
      >
        {null}
      </PluginLoadingState>
    )
  if (record) return null
  return (
    <PluginAlert density="compact">
      <p>
        {tiboText(
          region,
          '这条帖子已超过保留条数，不再保存在本地。',
          'This post is outside the retention limit and is no longer stored locally.'
        )}
      </p>
      <a href={link} target="_blank" rel="noopener noreferrer">
        {tiboText(region, '查看原帖 ↗', 'View original post ↗')}
      </a>
    </PluginAlert>
  )
}

export function TiboForecast({
  detail,
  post,
  source,
  region,
  onReveal
}: {
  detail: TiboPostState
  post: TiboSummary
  source: string
  region: HostRegion
  onReveal(): void
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(false)
  const analysis = detail.record?.analysis
  const toggleLabel = expanded
    ? tiboText(region, '收起依据', 'Hide reasoning')
    : tiboText(region, '查看依据', 'Show reasoning')
  // 时间是自由文本，可能有多个事件，不从中猜测哪一个是重置时间。
  const singleTime = analysis?.times.length === 1 ? analysis.times[0] : null
  return (
    <section className="tibo-forecast">
      <div className="tibo-bar">
        <h3 className="tibo-inline">
          <TiboIcon name="clock" />
          {tiboText(region, '最新预测', 'Latest forecast')}
          <span className="tibo-note">
            ·{' '}
            {post.resetLevel === 'possible'
              ? tiboText(region, 'Codex 额度可能重置', 'Possible Codex quota reset')
              : tiboText(region, 'Codex 额度重置', 'Codex quota reset')}
          </span>
        </h3>
        {analysis && analysis.times.length ? (
          <PluginButton
            variant="ghost"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <span>{toggleLabel}</span>
            <TiboIcon name="down" />
          </PluginButton>
        ) : null}
      </div>
      {analysis ? (
        <div className="tibo-statement">
          <strong>{singleTime?.localTime ?? analysis.reset.reason}</strong>
          {singleTime ? <ZoneLabel text={singleTime.localTime} region={region} /> : null}
        </div>
      ) : (
        <PostStatus detail={detail} link={post.link} region={region} />
      )}
      <div className="tibo-inline tibo-note tibo-source">
        <button type="button" onClick={onReveal}>
          {tiboText(region, `${source} 的动态`, `Post from ${source}`)}
          <TiboIcon name="source" />
        </button>
        <span>{disclaimer(region)}</span>
      </div>
      {expanded && analysis ? (
        <div className="tibo-basis">
          {singleTime ? <p>{analysis.reset.reason}</p> : null}
          <TimeReferences region={region} analysis={analysis} omitHeadline={Boolean(singleTime)} />
        </div>
      ) : null}
    </section>
  )
}

export interface TiboRowProps {
  post: TiboSummary
  region: HostRegion
  time: string
  open: boolean
  onToggle(): void
  buttonRef?: Ref<HTMLButtonElement>
}

export function TiboPostRow({
  post,
  region,
  time,
  open,
  onToggle,
  buttonRef,
  detail
}: TiboRowProps & { detail: TiboPostState }): React.JSX.Element {
  const record = open ? detail.record : null
  const analysis = record?.analysis
  const level = analysis?.reset.level ?? post.resetLevel
  const quote = record?.quote
  const quoteText = quote
    ? `${quote.author} · ${analysis?.quoteTranslation ?? quote.text}`
    : post.quotePreview
  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className="tibo-summary"
        aria-expanded={open}
        onClick={onToggle}
      >
        <time
          dateTime={new Date(post.publishedAt).toISOString()}
          title={`${regionTime(post.publishedAt, region)} · ${region.timeZone}`}
        >
          {time}
        </time>
        <span className="tibo-text">
          <span className="tibo-message">
            <ResetBadge level={level} region={region} />
            <span lang={analysis || post.translated ? region.locale : 'en'}>
              {analysis?.translation ?? record?.text ?? post.preview}
            </span>
          </span>
          {quoteText ? (
            <span className="tibo-inline tibo-quote-preview">
              <TiboIcon name="quote" />
              <span>{quoteText}</span>
            </span>
          ) : null}
        </span>
        <TiboIcon name="down" />
      </button>
      {open ? (
        <div className="tibo-detail">
          {record ? <PostInfo record={record} region={region} /> : null}
          <PostStatus detail={detail} region={region} link={post.link} />
        </div>
      ) : null}
    </>
  )
}

function PostInfo({
  record,
  region
}: {
  record: TiboRecord
  region: HostRegion
}): React.JSX.Element {
  const { quote, analysis } = record
  const showOriginal = analysis && record.text !== analysis.translation
  return (
    <div className="tibo-info">
      <div className="tibo-bar tibo-note">
        <span>
          {showOriginal
            ? tiboText(region, '英文原文', 'Original text')
            : regionTime(record.publishedAt, region)}
        </span>
        <a href={record.link} target="_blank" rel="noopener noreferrer">
          {tiboText(region, '原帖 ↗', 'Original post ↗')}
        </a>
      </div>
      {showOriginal ? <p lang="en">{record.text}</p> : null}
      {quote ? (
        <blockquote>
          <a href={quote.link} target="_blank" rel="noopener noreferrer">
            {tiboText(region, '引用', 'Quote from')} {quote.author} ↗
          </a>
          {analysis?.quoteTranslation && quote.text !== analysis.quoteTranslation ? (
            <p lang="en">{quote.text}</p>
          ) : null}
          {/(?:…|\.\.\.)\s*$/.test(quote.text) ? (
            <span className="tibo-note">
              {tiboText(region, '引用原文未完', 'Quoted original is truncated')}
            </span>
          ) : null}
        </blockquote>
      ) : null}
      {analysis && analysis.reset.level !== 'none' ? (
        <div className="tibo-reason">
          <span className="tibo-note">{disclaimer(region)}</span>
          <p>{analysis.reset.reason}</p>
        </div>
      ) : null}
      {analysis ? <TimeReferences analysis={analysis} region={region} /> : null}
    </div>
  )
}

export function TiboPostView({
  record,
  region,
  link,
  loading,
  error,
  onRetry
}: {
  record: TiboRecord | null
  region: HostRegion
  link: string
  loading: boolean
  error: string | null
  onRetry(): void
}): React.JSX.Element {
  const analysis = record?.analysis
  return (
    <div className="tibo-post">
      {record ? (
        <>
          <div className="tibo-bar tibo-note">
            <span>Tibo · @thsottiaux</span>
            <time dateTime={new Date(record.publishedAt).toISOString()}>
              {regionTime(record.publishedAt, region)} · {region.timeZone}
            </time>
          </div>
          <p className="tibo-copy" lang={analysis ? region.locale : 'en'}>
            <ResetBadge level={analysis?.reset.level ?? null} region={region} />
            {analysis?.translation ?? record.text}
          </p>
          {record.quote ? (
            <blockquote>
              {record.quote.author} · {analysis?.quoteTranslation ?? record.quote.text}
            </blockquote>
          ) : null}
          <PostInfo record={record} region={region} />
        </>
      ) : null}
      <PostStatus detail={{ record, loading, error, retry: onRetry }} region={region} link={link} />
    </div>
  )
}
