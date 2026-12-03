import { useCallback, useRef, useState } from 'react'
import type { PluginJsonObject } from '@jetcrab/pi-desk-sdk/browser'
import type { WorkspaceService, WorkspaceSnapshot } from './contract.js'

export function useServiceInspections(
  invoke: (ref: string) => Promise<PluginJsonObject>,
  signal: AbortSignal
): {
  services: Record<string, WorkspaceService>
  inspect: (snapshot: WorkspaceSnapshot, affected?: string | null) => Promise<void>
  clearInspections: () => void
} {
  const [services, setServices] = useState<Record<string, WorkspaceService>>({})
  const latest = useRef(new Map<string, symbol>())
  const clearInspections = useCallback(() => {
    latest.current.clear()
    setServices({})
  }, [])
  const inspect = useCallback(
    async (snapshot: WorkspaceSnapshot, affected?: string | null): Promise<void> => {
      const refs = new Set<string>()
      const query: Array<{ ref: string; ticket: symbol }> = []
      for (const item of snapshot.workspaces) {
        const ref = item.workspaceRef
        if (
          !ref ||
          item.issue ||
          !snapshot.definitions.some((d) => d.id === item.definition && d.inspectable)
        )
          continue
        refs.add(ref)
        if (affected && item.id !== affected && latest.current.has(ref)) continue
        const ticket = Symbol()
        latest.current.set(ref, ticket)
        query.push({ ref, ticket })
      }
      for (const ref of latest.current.keys()) if (!refs.has(ref)) latest.current.delete(ref)
      setServices((previous) =>
        Object.fromEntries(Object.entries(previous).filter(([ref]) => refs.has(ref)))
      )
      for (const { ref, ticket } of query) {
        if (signal.aborted || latest.current.get(ref) !== ticket) continue
        let service: WorkspaceService = { state: 'unknown' }
        try {
          const value = await invoke(ref)
          if (value.state === 'running' || value.state === 'stopped')
            service = {
              state: value.state,
              ...(value.state === 'running' &&
              typeof value.url === 'string' &&
              /^https?:\/\//iu.test(value.url)
                ? { url: value.url }
                : {})
            }
        } catch (error) {
          if (!signal.aborted)
            console.warn('[workspace] 读取服务状态失败', { workspace: ref, error })
        }
        if (!signal.aborted && latest.current.get(ref) === ticket)
          setServices((previous) => ({ ...previous, [ref]: service }))
      }
    },
    [invoke, signal]
  )
  return { services, inspect, clearInspections }
}
