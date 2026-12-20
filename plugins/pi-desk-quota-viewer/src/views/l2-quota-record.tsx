import { useId } from 'react'
import { ChevronRight, RotateCcw } from 'lucide-react'
import { PluginButton, PluginSpinner } from '@jetcrab/pi-desk-sdk/react/base'
import {
  formatCompactCountdown,
  formatTimestamp,
  formatValue,
  metricLabel,
  quotaPrimaryValue,
  quotaTone,
  quotaTypeLabel,
  recordDetails,
  recordIndex,
  recordLabel,
  recordMetrics,
  recordPlan,
  remainingRatio,
  resourceLabel,
  scopeText,
  type QuotaColumn,
  type QuotaRecord,
  type QuotaSupplementaryDetail
} from '../l2-quota-model.js'
import { quotaText, type QuotaRegion } from '../l2-quota-locale.js'
import type { QuotaDisplaySettings, QuotaResource } from '../protocol.js'

function QuotaAvatar({ identity }: { identity: string }): React.JSX.Element {
  // 仅从稳定账号身份生成镜像像素图，改名、排序和刷新不改变图案。
  let seed = 0
  for (const char of identity) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
  const hue = seed % 360
  return (
    <span
      className="quota-avatar"
      aria-hidden="true"
      style={{ color: `light-dark(oklch(.47 .09 ${hue}), oklch(.8 .09 ${hue}))` }}
    >
      <svg viewBox="0 0 5 5" fill="currentColor">
        {Array.from({ length: 25 }, (_, index) => {
          const x = index % 5
          const y = Math.floor(index / 5)
          const pattern = 1 + ((seed >>> (y * 4)) % 6)
          return pattern & (1 << Math.min(x, 4 - x)) ? (
            <rect key={index} x={x} y={y} width="1" height="1" rx=".15" />
          ) : null
        })}
      </svg>
    </span>
  )
}

interface ResourceMetricProps {
  resource: QuotaResource
  now: number
  region: QuotaRegion
  resetTimeFormat: QuotaDisplaySettings['resetTimeFormat']
  quotaType?: string
}

function ResourceMetric({
  resource,
  now,
  region,
  resetTimeFormat,
  quotaType
}: ResourceMetricProps): React.JSX.Element {
  const primary =
    resource.kind === 'balance'
      ? { label: '余额', value: resource.available }
      : quotaPrimaryValue(resource)
  const ratio = resource.kind === 'quota' ? remainingRatio(resource) : null
  const fullLabel = resourceLabel(resource, region.locale)
  const label = metricLabel(resource, region.locale)
  const resetAt = resource.kind === 'quota' ? resource.window.resetAt : null
  const resetTime =
    resetTimeFormat === 'countdown'
      ? formatCompactCountdown(resetAt, now, region.locale, quotaType)
      : resetAt === null
        ? null
        : formatTimestamp(resetAt, region)
  const resetLabel =
    resetAt === null
      ? undefined
      : quotaText(
          region.locale,
          `${formatTimestamp(resetAt, region)} 重置`,
          `Resets ${formatTimestamp(resetAt, region)}`
        )
  return (
    <div
      className="quota-metric"
      data-quota-resource={resource.key}
      data-quota-tone={quotaTone(ratio)}
    >
      <span className="quota-metric-label" title={fullLabel}>
        {label}
      </span>
      <div className="quota-metric-reading">
        <strong
          className="quota-metric-value"
          data-zero={primary.value.state === 'known' && primary.value.value === 0}
        >
          {['已用', '总额'].includes(primary.label)
            ? `${quotaText(region.locale, primary.label)} `
            : ''}
          {formatValue(primary.value, resource.unit, region.locale)}
        </strong>
        {resetTime ? (
          <span className="quota-metric-reset" title={resetLabel} aria-label={resetLabel}>
            <RotateCcw size={13} aria-hidden="true" />
            {resetTime}
          </span>
        ) : null}
      </div>
      {ratio !== null ? (
        <div
          className="quota-progress"
          role="progressbar"
          aria-label={quotaText(region.locale, `${fullLabel}剩余额度`, `${fullLabel} remaining`)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
        >
          <span style={{ width: `${ratio * 100}%` }} />
        </div>
      ) : null}
    </div>
  )
}

function MetricDetail({
  resource,
  region,
  resetTimeFormat
}: {
  resource: QuotaResource | null
  region: QuotaRegion
  resetTimeFormat: QuotaDisplaySettings['resetTimeFormat']
}): React.JSX.Element {
  if (resource?.kind !== 'quota') return <span />
  const { limit } = resource.values
  const reset = resource.window.resetAt
  const showLimit =
    quotaPrimaryValue(resource).label !== '总额' &&
    limit.state !== 'unknown' &&
    limit.state !== 'not_applicable'
  return (
    <div className="quota-metric-detail">
      {showLimit ? (
        <span>
          {quotaText(region.locale, '上限')} {formatValue(limit, resource.unit, region.locale)}
        </span>
      ) : null}
      {reset === null ? (
        <span>{quotaText(region.locale, '重置时间未知')}</span>
      ) : resetTimeFormat === 'countdown' ? (
        <span>
          {quotaText(region.locale, '重置')} {formatTimestamp(reset, region)}
        </span>
      ) : null}
    </div>
  )
}

function ResourceSupplement({
  detail,
  region
}: {
  detail: QuotaSupplementaryDetail
  region: QuotaRegion
}): React.JSX.Element {
  const scope = scopeText({ ...detail.resource, scope: detail.scope }, region.locale)
  return (
    <div className="quota-resource-supplement" data-quota-supplement={detail.resource.key}>
      <span>{resourceLabel(detail.resource, region.locale)}</span>
      <div>
        {scope ? <span>{scope}</span> : null}
        {detail.expiresAt !== null ? (
          <span>
            {quotaText(region.locale, '到期', 'Expires')}{' '}
            {formatTimestamp(detail.expiresAt, region)}
          </span>
        ) : null}
      </div>
    </div>
  )
}

function ResourceDetail({
  resource,
  region
}: {
  resource: QuotaResource
  region: QuotaRegion
}): React.JSX.Element {
  const primary =
    resource.kind === 'balance'
      ? { label: '可用', value: resource.available }
      : quotaPrimaryValue(resource)
  const scope = scopeText(
    {
      ...resource,
      scope: Object.fromEntries(
        Object.entries(resource.scope).filter(
          ([key, value]) =>
            ['organization', 'project', 'region', 'key', 'description'].includes(key) &&
            value.trim()
        )
      )
    },
    region.locale
  )
  const time = resource.kind === 'balance' ? resource.expiresAt : resource.window.resetAt
  return (
    <div className="quota-resource-detail" data-quota-detail-resource={resource.key}>
      <span>{resourceLabel(resource, region.locale)}</span>
      <div>
        <strong>
          {resource.kind === 'quota' ? `${quotaText(region.locale, primary.label)} ` : ''}
          {formatValue(primary.value, resource.unit, region.locale)}
        </strong>
        {scope ? <span>{scope}</span> : null}
        {time !== null ? (
          <span>
            {quotaText(
              region.locale,
              resource.kind === 'balance' ? '到期' : '重置',
              resource.kind === 'balance' ? 'Expires' : 'Resets'
            )}{' '}
            {formatTimestamp(time, region)}
          </span>
        ) : null}
      </div>
    </div>
  )
}

export function QuotaRecordRow({
  record,
  columns = [],
  now,
  expanded,
  duplicateName,
  region,
  resetTimeFormat,
  onToggle
}: {
  record: QuotaRecord
  columns?: QuotaColumn[]
  now: number
  expanded: boolean
  duplicateName: boolean
  region: QuotaRegion
  resetTimeFormat: QuotaDisplaySettings['resetTimeFormat']
  onToggle(): void
}): React.JSX.Element {
  const detailId = useId()
  const { source, account } = record
  const t = (text: string, en?: string): string => quotaText(region.locale, text, en)
  const label = recordLabel(record)
  const plan = recordPlan(record)
  const type = account ? t(quotaTypeLabel(account.type)) : null
  const subtitle = [type !== t(source.adapterLabel) ? type : null, plan].filter(Boolean).join(' · ')
  const slots = recordMetrics(record)
  const shared = columns.length > 0
  const metrics = shared ? columns.map(({ slot }) => slots[slot] ?? null) : slots.filter(Boolean)
  const hasTrailing = shared ? columns.at(-1)?.trailing : metrics.at(-1)?.key === 'reset-credits'
  const trailing = hasTrailing ? metrics.pop() : null
  const empty = !slots.some(Boolean)
  const detail = recordDetails(record)
  const stale = source.staleAt !== null && now >= source.staleAt
  const status =
    account?.status === 'disabled'
      ? '已停用'
      : account?.status === 'paused'
        ? '已暂停'
        : account?.status === 'blocked'
          ? '访问受限'
          : account?.error || source.error
            ? '异常'
            : stale
              ? '已过期'
              : source.refreshing
                ? '刷新中'
                : null
  return (
    <section
      className="quota-record"
      data-quota-record={record.key}
      data-expanded={expanded && detail.hasDetails}
    >
      <div
        className="quota-grid quota-record-summary"
        data-trailing={hasTrailing}
        data-shared={shared}
      >
        <div className="quota-record-identity">
          <QuotaAvatar identity={record.key} />
          <div>
            <span
              className="quota-record-name"
              title={
                duplicateName ? `${label} · ${source.name} · ${recordIndex(record) ?? ''}` : label
              }
            >
              {label}
            </span>
            <div className="quota-record-tags quota-meta">
              {subtitle ? <span>{subtitle}</span> : null}
              {status ? (
                <span
                  className={
                    status === '刷新中' || status === '已停用' ? undefined : 'quota-warning'
                  }
                >
                  {t(status)}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <div className="quota-metrics" data-count={metrics.length}>
          {!empty ? (
            metrics.map((resource, index) =>
              resource ? (
                <ResourceMetric
                  key={resource.key}
                  resource={resource}
                  now={now}
                  region={region}
                  resetTimeFormat={resetTimeFormat}
                  quotaType={account?.type}
                />
              ) : (
                <span className="quota-missing" key={index}>
                  —
                </span>
              )
            )
          ) : status === '已停用' ? null : (
            <span
              className="quota-meta quota-metrics-empty"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '.5rem' }}
            >
              {detail.resources.length === 0 && !account?.resources.length && source.refreshing ? (
                <PluginSpinner />
              ) : null}
              {t(
                detail.resources.length > 0
                  ? '更多额度见详情'
                  : account?.resources.length
                    ? '当前额度已全部隐藏'
                    : source.refreshing
                      ? '正在查询…'
                      : account?.error || source.error
                        ? '未取得额度数据'
                        : '暂无额度数据'
              )}
            </span>
          )}
        </div>
        {hasTrailing ? (
          <div className="quota-trailing">
            {trailing ? (
              <ResourceMetric
                resource={trailing}
                now={now}
                region={region}
                resetTimeFormat={resetTimeFormat}
                quotaType={account?.type}
              />
            ) : (
              <span className="quota-missing">—</span>
            )}
          </div>
        ) : null}
        {detail.hasDetails ? (
          <PluginButton
            variant="ghost"
            className="quota-detail-toggle"
            aria-label={t(
              `${expanded ? '收起' : '查看'}${label}详情`,
              `${expanded ? 'Collapse' : 'View'} ${label} details`
            )}
            aria-expanded={expanded}
            aria-controls={expanded ? detailId : undefined}
            onClick={onToggle}
          >
            <ChevronRight aria-hidden="true" />
          </PluginButton>
        ) : null}
      </div>
      {expanded && detail.hasDetails ? (
        <div className="quota-record-detail" id={detailId}>
          <div className="quota-grid" data-trailing={hasTrailing}>
            <dl className="quota-detail-metadata">
              <div>
                <dt>{t('来源', 'Source')}</dt>
                <dd>{detail.source}</dd>
              </div>
              {duplicateName && account ? (
                <div>
                  <dt>{t('账号标识', 'Account key')}</dt>
                  <dd>{account.key}</dd>
                </div>
              ) : null}
              {detail.observedAt !== null ? (
                <div>
                  <dt>{t('额度快照更新于')}</dt>
                  <dd>{formatTimestamp(detail.observedAt, region)}</dd>
                </div>
              ) : null}
            </dl>
            {metrics.some((resource) => resource?.kind === 'quota') ? (
              <div className="quota-metrics" data-count={metrics.length}>
                {metrics.map((resource, index) => (
                  <MetricDetail
                    key={resource?.key ?? index}
                    resource={resource}
                    region={region}
                    resetTimeFormat={resetTimeFormat}
                  />
                ))}
              </div>
            ) : null}
          </div>
          {detail.errors.length > 0 ? (
            <div className="quota-detail-error">
              {t('异常原因')}：{detail.errors.join(' · ')}
            </div>
          ) : null}
          {detail.resources.map((resource) => (
            <ResourceDetail key={resource.key} resource={resource} region={region} />
          ))}
          {detail.supplements.map((supplement) => (
            <ResourceSupplement key={supplement.resource.key} detail={supplement} region={region} />
          ))}
        </div>
      ) : null}
    </section>
  )
}
