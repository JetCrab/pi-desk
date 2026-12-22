import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import type { L2WorkSessionSidebarMode } from '../l2-work-session-sidebar'

// 当前 DOM 类型只声明了 Document 版本；不能用整页快照替代局部过渡。
type SidebarBody = HTMLDivElement & {
  startViewTransition?: (update: () => void | Promise<void>) => ViewTransition
}

export function useL2SidebarTransition(
  contextKey: string | null,
  mode: L2WorkSessionSidebarMode,
  onChange: (mode: L2WorkSessionSidebarMode) => void
): {
  bodyRef: RefObject<SidebarBody | null>
  select: (next: L2WorkSessionSidebarMode) => void
} {
  const bodyRef = useRef<SidebarBody>(null)
  const cancelRef = useRef<(() => void) | null>(null)
  const cancel = useCallback((): void => {
    cancelRef.current?.()
    cancelRef.current = null
  }, [])
  useLayoutEffect(() => cancel, [cancel, contextKey])

  function select(next: L2WorkSessionSidebarMode): void {
    cancel()
    if (next === mode) return
    const body = bodyRef.current
    if (
      !next.startsWith('plugin:') ||
      !body?.startViewTransition ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      onChange(next)
      return
    }

    body.inert = true
    const { promise, resolve } = Promise.withResolvers<void>()
    const timer = window.setTimeout(resolve, 150)
    const observer = new MutationObserver(() => resolve())
    const transition = body.startViewTransition(() => {
      // skipTransition 不会取消浏览器已排队的 update 回调。
      if (cancelRef.current !== stop) return
      flushSync(() => onChange(next))
      const slot = body.querySelector('[data-pi-desk-kind="session-sidebar-tab"][aria-busy="true"]')
      if (!slot) return
      observer.observe(slot, { attributeFilter: ['aria-busy'] })
      return promise
    })
    const finish = (): void => {
      window.clearTimeout(timer)
      observer.disconnect()
      resolve()
      if (cancelRef.current !== stop) return
      cancelRef.current = null
      body.inert = false
    }
    const stop = (): void => {
      transition.skipTransition()
      finish()
    }
    cancelRef.current = stop
    void transition.finished.then(finish, finish)
  }

  return { bodyRef, select }
}
