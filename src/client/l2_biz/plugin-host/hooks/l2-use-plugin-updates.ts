import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import type { L2PluginManagementSnapshot } from '@common/l2_biz/plugin/l2-plugin-management-contract'
import { l4PluginSourceIdentity } from '@common/l4_foundation/plugin/l4-plugin-package'
import {
  pluginUpdateHints,
  pluginUpdateRows,
  readPluginUpdates,
  savePluginUpdates,
  withPluginUpdates,
  type L2PluginUpdateRun,
  type PluginUpdateRow
} from '../l2-plugin-updates-biz'

interface UpdateView {
  snapshot: L2PluginManagementSnapshot | null
  rows: ReadonlyMap<string, PluginUpdateRow>
  cachedCount: number
  clearHints: () => void
}

export function useL2PluginUpdates(
  run: L2PluginUpdateRun,
  current: L2PluginManagementSnapshot | null,
  basicMode: boolean
): UpdateView {
  const [hints, setHints] = useState(readPluginUpdates)
  const targets = useSyncExternalStore(run.subscribe, run.snapshot, run.snapshot)
  const snapshot = useMemo(() => {
    if (!current || basicMode) return current
    return withPluginUpdates(
      current,
      hints.filter((hint) => !targets.has(l4PluginSourceIdentity(hint.source)))
    )
  }, [current, hints, basicMode, targets])
  useEffect(() => {
    if (!snapshot || basicMode) return
    const next = pluginUpdateHints(snapshot.plugins)
    if (JSON.stringify(next) === JSON.stringify(hints)) return
    savePluginUpdates(next)
    queueMicrotask(() => setHints(next))
  }, [snapshot, basicMode, hints])
  return {
    snapshot,
    rows: pluginUpdateRows(snapshot?.plugins ?? [], targets),
    cachedCount: basicMode ? 0 : hints.length,
    clearHints: () => {
      savePluginUpdates([])
      setHints([])
    }
  }
}
