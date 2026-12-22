import {
  PluginAlert,
  PluginButton,
  PluginSelect,
  PluginSpinner
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  displayValue,
  labels,
  metricValue,
  type Metric,
  type UsagePoint
} from './browser-metrics.js'

export function UsageTools({
  loading,
  refresh
}: {
  loading: boolean
  refresh: () => void
}): React.JSX.Element {
  return (
    <div className="usage-inline usage-tools">
      <PluginButton
        size="sm"
        aria-label="刷新"
        aria-busy={loading}
        disabled={loading}
        variant="secondary"
        onClick={refresh}
      >
        {loading ? <PluginSpinner /> : '刷新'}
      </PluginButton>
      <a href="https://pidesk.dev/docs/usage/" target="_blank" rel="noopener noreferrer">
        使用说明 ↗
      </a>
    </div>
  )
}

export function UsagePicker({
  label,
  all,
  value,
  items,
  onChange
}: {
  label: string
  all: string
  value: string
  items: { key: string; label: string }[]
  onChange: (key: string) => void
}): React.JSX.Element {
  return (
    <PluginSelect
      className="usage-picker"
      label={<span className="usage-hidden">{label}</span>}
      size="sm"
      value={value}
      placeholder={all}
      onValueChange={(v) => onChange(v ?? '')}
      options={[
        { value: '', label: all },
        ...items.map((item) => ({ value: item.key, label: item.label }))
      ]}
    />
  )
}

export function UsageMetrics({
  summary,
  active,
  onSelect
}: {
  summary: Pick<UsagePoint, 'totals' | 'calls'>
  active?: Metric
  onSelect?: (metric: Metric) => void
}): React.JSX.Element {
  const keys: Metric[] = onSelect
    ? ['cost', 'prompt', 'output', 'rate']
    : ['tokens', 'cost', 'calls', 'rate']
  return (
    <div className="usage-metrics">
      {keys.map((k) => {
        const content = (
          <>
            <span>{labels[k]}</span>
            <strong>{displayValue(k, metricValue(k, summary))}</strong>
          </>
        )
        return onSelect ? (
          <button
            key={k}
            type="button"
            aria-label={`${labels[k]} ${displayValue(k, metricValue(k, summary))}`}
            aria-pressed={active === k}
            onClick={() => onSelect(k)}
          >
            {content}
          </button>
        ) : (
          <div key={k}>{content}</div>
        )
      })}
    </div>
  )
}

export function UsageMore({
  items,
  total,
  loading,
  error,
  loadMore
}: {
  items: unknown[]
  total: number
  loading: boolean
  error?: string
  loadMore: () => void
}): React.JSX.Element | null {
  if (!error && items.length >= total && !loading) return null
  return (
    <div className="usage-more">
      {error ? <PluginAlert tone="error">{error}</PluginAlert> : null}
      <PluginButton disabled={loading} variant="secondary" onClick={loadMore}>
        {loading ? '正在加载…' : error ? '重试' : `加载更多（${items.length}/${total}）`}
      </PluginButton>
    </div>
  )
}
