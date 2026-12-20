import { useEffect, useMemo, useState } from 'react'
import type {
  L2ModelCatalogItem,
  L2ModelCatalogSource
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import type { L2ModelSettingsBiz } from '../l2-model-settings-biz'

export interface ModelCatalogCandidate {
  key: string
  item: L2ModelCatalogItem
  source: L2ModelCatalogSource
  equivalentSourceCount: number
}

function priority(source: L2ModelCatalogSource): number {
  return (source.official ? 100 : 0) + (source.defaults.cost ? 10 : 0)
}

function groupCandidates(items: L2ModelCatalogItem[], query: string): ModelCatalogCandidate[] {
  const groups = new Map<string, ModelCatalogCandidate>()
  const exact = items.filter((item) => item.match === 'exact')
  for (const item of exact.length ? exact : items) {
    for (const source of item.sources) {
      const key = JSON.stringify([item.referenceId, source.modelId, source.defaults])
      const group = groups.get(key)
      if (!group) {
        groups.set(key, { key, item, source, equivalentSourceCount: 1 })
        continue
      }
      group.equivalentSourceCount++
      if (
        priority(source) > priority(group.source) ||
        (priority(source) === priority(group.source) &&
          source.providerName.localeCompare(group.source.providerName) < 0)
      )
        group.source = source
    }
  }
  const text = query.toLocaleLowerCase()
  return [...groups.values()].sort(
    (left, right) =>
      Number(right.source.official) - Number(left.source.official) ||
      Number(right.source.modelId.toLocaleLowerCase() === text) -
        Number(left.source.modelId.toLocaleLowerCase() === text) ||
      left.source.providerName.localeCompare(right.source.providerName)
  )
}

interface CatalogPage {
  query: string
  items: L2ModelCatalogItem[]
  hasMore: boolean
  page: number
}

export function useL2ModelCatalog(
  biz: L2ModelSettingsBiz,
  query: string | null
): {
  candidates: ModelCatalogCandidate[]
  loading: boolean
  failed: boolean
  hasMore: boolean
  loadMore: () => void
  retry: () => void
} {
  const [result, setResult] = useState<CatalogPage | null>(null)
  const [request, setRequest] = useState({ query, page: 1 })
  const [failure, setFailure] = useState<typeof request | null>(null)
  if (request.query !== query) {
    setRequest({ query, page: 1 })
    setResult(null)
  }
  useEffect(() => {
    const text = request.query
    if (text === null) return
    let cancelled = false
    const timeout = window.setTimeout(
      () => {
        void biz
          .listCatalog({ query: text, refresh: false, page: { index: request.page, size: 10 } })
          .then(({ models, page }) => {
            if (cancelled) return
            setResult((previous) => ({
              query: text,
              items: request.page === 1 ? models : [...(previous?.items ?? []), ...models],
              page: request.page,
              hasMore:
                page.index * page.size < page.total &&
                !models.some((item) => item.match === 'exact')
            }))
          })
          .catch((error: unknown) => {
            if (cancelled) return
            console.warn('[Pi Desk][ModelSettings] 查询模型目录失败', error)
            setFailure(request)
          })
      },
      request.page === 1 ? 250 : 0
    )
    return () => {
      cancelled = true
      window.clearTimeout(timeout)
    }
  }, [biz, request])
  const candidates = useMemo(
    () => (result ? groupCandidates(result.items, result.query) : []),
    [result]
  )
  return {
    candidates,
    loading: query !== null && request !== failure && result?.page !== request.page,
    failed: request === failure,
    hasMore: result?.hasMore ?? false,
    loadMore: () => setRequest({ query, page: request.page + 1 }),
    retry: () => setRequest({ ...request })
  }
}
