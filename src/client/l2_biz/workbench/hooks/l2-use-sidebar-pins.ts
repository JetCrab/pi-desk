'use client'

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type UIEventHandler
} from 'react'
import { getL2SidebarPinnedRows } from '../l2-work-session-sidebar-layout'

interface SidebarPins {
  listRef: RefObject<HTMLDivElement | null>
  headerRef: RefObject<HTMLDivElement | null>
  mainRef: RefObject<HTMLDivElement | null>
  pinnedRef: RefObject<HTMLDivElement | null>
  visibleRows: number
  compact: boolean
  toggleFold: () => void
  revealPin: (workId: string) => void
  rememberPosition: UIEventHandler<HTMLDivElement>
}

export function useL2SidebarPins({
  active,
  filtering,
  split,
  pinnedIds
}: {
  active: boolean
  filtering: boolean
  split: boolean
  pinnedIds: ReadonlySet<string>
}): SidebarPins {
  const listRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const pinnedRef = useRef<HTMLDivElement>(null)
  const positions = useRef({ main: 0, pinned: 0 })
  const pendingPin = useRef<string | null>(null)
  const [folded, setFolded] = useState(false)
  const [limit, setLimit] = useState(0)
  const visibleRows = split && !folded ? Math.min(limit, pinnedIds.size) : 0

  useLayoutEffect(() => {
    const list = listRef.current
    const header = headerRef.current
    if (!list || !header || !active || !split) return
    const measure = (): void => {
      setLimit(getL2SidebarPinnedRows(list.clientHeight, header.getBoundingClientRect().height))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    observer.observe(header)
    measure()
    return () => observer.disconnect()
  }, [active, split])

  const rememberPosition: UIEventHandler<HTMLDivElement> = (event) => {
    if (!active || filtering) return
    if (event.currentTarget === mainRef.current)
      positions.current.main = event.currentTarget.scrollTop
    else if (visibleRows) positions.current.pinned = event.currentTarget.scrollTop
  }
  useLayoutEffect(() => {
    if (active && mainRef.current)
      mainRef.current.scrollTop = filtering ? 0 : positions.current.main
  }, [active, filtering])
  useLayoutEffect(() => {
    const viewport = pinnedRef.current
    if (!active || !viewport || !visibleRows) return
    viewport.scrollTop = positions.current.pinned
  }, [active, visibleRows])

  const revealPin = useCallback((workId: string): void => {
    pendingPin.current = workId
    setFolded(false)
  }, [])
  useLayoutEffect(() => {
    // 本机主动固定才定位；其他设备的排序不改变本地浏览位置。
    const workId = pendingPin.current
    if (!workId || !pinnedIds.has(workId) || (split && !visibleRows)) return
    pendingPin.current = null
    pinnedRef.current
      ?.querySelector(`[data-drop-id="${CSS.escape(workId)}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [pinnedIds, split, visibleRows])

  return {
    listRef,
    headerRef,
    mainRef,
    pinnedRef,
    visibleRows,
    compact: limit === 0,
    toggleFold: () => setFolded((value) => !value),
    revealPin,
    rememberPosition
  }
}
