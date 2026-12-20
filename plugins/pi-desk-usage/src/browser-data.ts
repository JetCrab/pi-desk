import { useCallback, useEffect, useState } from 'react'
import type { BrowserPluginHost, PluginJsonObject } from '@jetcrab/pi-desk-sdk/browser'

export function useUsageRefresh(host: BrowserPluginHost): [number, () => void] {
  const [updatedAt, setUpdatedAt] = useState(0)
  const refresh = useCallback((): void => {
    setUpdatedAt(Date.now())
  }, [])
  useEffect(() => {
    const dispose = host.connection.subscribe(() => {
      if (host.connection.getSnapshot().status === 'ready') refresh()
    })
    return () => {
      void dispose()
    }
  }, [host, refresh])
  return [updatedAt, refresh]
}

interface QueryResult<T> {
  input: PluginJsonObject
  refreshKey: string
  data?: T
  error?: string
}

// 输入由调用方按实际筛选条件 memo；切换条件时不短暂显示上一组数字。
export function useUsageQuery<T>(
  host: BrowserPluginHost,
  method: string,
  input: PluginJsonObject | null,
  signal: AbortSignal,
  refreshKey = ''
): { data?: T; error?: string; loading: boolean } {
  const [result, setResult] = useState<QueryResult<T>>()
  useEffect(() => {
    if (!input) return
    let active = true
    void host.piDesk
      .invokeGlobal(method, input)
      .then((value) => {
        if (active && !signal.aborted) setResult({ input, refreshKey, data: value as T })
      })
      .catch((cause: unknown) => {
        if (active && !signal.aborted)
          setResult({
            input,
            refreshKey,
            error: cause instanceof Error ? cause.message : String(cause)
          })
      })
    return () => {
      active = false
    }
  }, [host, method, input, signal, refreshKey])
  return result?.input === input && result.refreshKey === refreshKey
    ? { data: result.data, error: result.error, loading: false }
    : { loading: input !== null }
}

interface Page<T> {
  items: T[]
  total: number
}
export function useUsagePage<T>(
  host: BrowserPluginHost,
  method: string,
  input: PluginJsonObject | null,
  signal: AbortSignal,
  limit: number
): Page<T> & { loading: boolean; error?: string; loadMore: () => void } {
  const [page, setPage] = useState<
    Page<T> & { input: PluginJsonObject; loading: boolean; error?: string }
  >()
  const load = useCallback(
    async (items: T[]): Promise<void> => {
      if (!input || signal.aborted) return
      setPage((prev) => ({
        input,
        items,
        total: prev?.input === input ? prev.total : 0,
        loading: true
      }))
      try {
        const next = (await host.piDesk.invokeGlobal(method, {
          ...input,
          offset: items.length,
          limit
        })) as unknown as Page<T>
        if (!signal.aborted)
          setPage((prev) =>
            prev?.input === input
              ? { input, items: items.concat(next.items), total: next.total, loading: false }
              : prev
          )
      } catch (cause) {
        if (!signal.aborted)
          setPage((prev) =>
            prev?.input === input
              ? {
                  ...prev,
                  loading: false,
                  error: cause instanceof Error ? cause.message : String(cause)
                }
              : prev
          )
      }
    },
    [host, method, input, signal, limit]
  )
  useEffect(() => {
    if (input) void load([])
  }, [load, input])
  const current = page?.input === input ? page : { items: [], total: 0, loading: !!input }
  return {
    ...current,
    loadMore: () => {
      void load(current.items)
    }
  }
}
