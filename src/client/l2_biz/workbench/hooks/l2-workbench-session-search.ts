'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  L3PiSessionSearchScopeSchema,
  type L3PiSessionSearchQuery
} from '@common/l3_modules/pi/l3-pi-session-search-contract'

export interface L2WorkbenchSessionSearchResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refresh: () => void
}

export function useL2WorkbenchSessionSearch<T>({
  active,
  scope,
  query,
  request,
  failureMessage
}: {
  active: boolean
  scope: unknown
  query: string
  request: (input: L3PiSessionSearchQuery, signal: AbortSignal, forceRefresh: boolean) => Promise<T>
  failureMessage: string
}): L2WorkbenchSessionSearchResult<T> {
  const [attempt, setAttempt] = useState(0)
  const forceRefreshRef = useRef(false)
  const normalizedQuery = query.trim()
  const key = useMemo(
    () => ({ active, scope, query: normalizedQuery, request, attempt, failureMessage }),
    [active, scope, normalizedQuery, request, attempt, failureMessage]
  )
  const [state, setState] = useState<{
    key: typeof key
    data: T | null
    loading: boolean
    error: string | null
  } | null>(null)
  if (state?.key !== key) {
    setState({ key, data: null, loading: key.active, error: null })
  }

  useLayoutEffect(() => {
    const forceRefresh = forceRefreshRef.current
    forceRefreshRef.current = false
    if (!key.active) return

    const controller = new AbortController()
    const timer = window.setTimeout(
      () => {
        void request(
          { query: key.query, searchIn: L3PiSessionSearchScopeSchema.options },
          controller.signal,
          forceRefresh
        ).then(
          (data) => {
            if (!controller.signal.aborted) setState({ key, data, loading: false, error: null })
          },
          (cause: unknown) => {
            if (controller.signal.aborted) return
            setState({
              key,
              data: null,
              loading: false,
              error: cause instanceof Error ? cause.message : key.failureMessage
            })
          }
        )
      },
      key.query && !forceRefresh ? 300 : 0
    )

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [key, request])

  const refresh = useCallback((): void => {
    forceRefreshRef.current = true
    setAttempt((current) => current + 1)
  }, [])
  const current = state?.key === key ? state : null
  return {
    data: current?.data ?? null,
    loading: active && (current?.loading ?? true),
    error: current?.error ?? null,
    refresh
  }
}
