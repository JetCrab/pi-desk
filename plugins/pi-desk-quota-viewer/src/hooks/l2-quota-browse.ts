import { useMemo, useState } from 'react'
import { filterRecords, type QuotaRecord } from '../l2-quota-model.js'
import type { QuotaSourceSnapshot } from '../protocol.js'

export function useQuotaBrowse(
  records: readonly QuotaRecord[],
  sources: readonly QuotaSourceSnapshot[]
): {
  adapter: string
  query: string
  counts: ReadonlyMap<string, number>
  items: QuotaRecord[]
  setAdapter(adapter: string): void
  setQuery(query: string): void
} {
  const [adapter, setAdapter] = useState('')
  const [query, setQuery] = useState('')
  if (adapter && !sources.some((source) => source.adapter === adapter)) setAdapter('')
  const { matches, counts } = useMemo(() => {
    const matches = filterRecords(records, query)
    const counts = new Map<string, number>([['', matches.length]])
    for (const { source } of matches) {
      counts.set(source.adapter, (counts.get(source.adapter) ?? 0) + 1)
    }
    return { matches, counts }
  }, [records, query])
  const items = adapter ? matches.filter((record) => record.source.adapter === adapter) : matches
  return { adapter, query, counts, items, setAdapter, setQuery }
}
