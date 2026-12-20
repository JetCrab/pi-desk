import { ChevronRight, Layers, SquareTerminal } from 'lucide-react'
import { quotaText, type QuotaRegion } from '../l2-quota-locale.js'
import { channelColumns, recordLabel, type QuotaRecord } from '../l2-quota-model.js'
import type { QuotaDisplaySettings } from '../protocol.js'
import { QuotaRecordRow } from './l2-quota-record.js'

export function QuotaChannel({
  records,
  searching,
  now,
  region,
  resetTimeFormat,
  expanded,
  names,
  onToggle
}: {
  records: QuotaRecord[]
  searching: boolean
  now: number
  region: QuotaRegion
  resetTimeFormat: QuotaDisplaySettings['resetTimeFormat']
  expanded: string | null
  names: ReadonlyMap<string, number>
  onToggle(key: string | null): void
}): React.JSX.Element {
  const { adapter, adapterLabel } = records[0].source
  const title = quotaText(region.locale, adapterLabel)
  const active = records.filter((record) => record.account?.status !== 'disabled')
  const disabled = records.filter((record) => record.account?.status === 'disabled')
  const columns = channelColumns(active, region.locale)
  const trailing = columns.find((column) => column.trailing)
  const main = columns.filter((column) => !column.trailing)
  const Icon = adapter === 'commandcode' ? SquareTerminal : Layers

  function renderRow(record: QuotaRecord): React.JSX.Element {
    const open = expanded === record.key
    return (
      <QuotaRecordRow
        key={record.key}
        record={record}
        columns={record.account?.status === 'disabled' ? [] : columns}
        now={now}
        expanded={open}
        duplicateName={(names.get(JSON.stringify([adapter, recordLabel(record)])) ?? 0) > 1}
        region={region}
        resetTimeFormat={resetTimeFormat}
        onToggle={() => onToggle(open ? null : record.key)}
      />
    )
  }

  return (
    <section className="quota-channel" aria-label={title}>
      <div className="quota-grid quota-channel-heading" data-trailing={Boolean(trailing)}>
        <h2 className="quota-section-title">
          <Icon size={18} aria-hidden="true" />
          {title}
          {adapter === 'commandcode' ? <span className="quota-meta">USD</span> : null}
        </h2>
        <div className="quota-metrics" data-count={main.length}>
          {main.map((column) => (
            <span key={column.slot}>{column.label}</span>
          ))}
        </div>
        {trailing ? <span className="quota-trailing">{trailing.label}</span> : null}
      </div>
      {active.map(renderRow)}
      {disabled.length > 0 && !searching ? (
        <details className="quota-disabled">
          <summary>
            <ChevronRight size={14} aria-hidden="true" />
            {quotaText(region.locale, '已停用账号')} · {disabled.length}
          </summary>
          {disabled.map(renderRow)}
        </details>
      ) : (
        disabled.map(renderRow)
      )}
    </section>
  )
}
