'use client'

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { useStickToBottomContext, type StickToBottomState } from 'use-stick-to-bottom'
import {
  L3_CONVERSATION_TOP_GUTTER_PX,
  clearL3ConversationTailSpacer,
  findL3ConversationMessage,
  logL3ConversationScroll,
  positionL3ConversationMessage,
  refreshL3ConversationTailSpacer
} from '@client/l3_modules/conversation/l3-conversation-viewport'
import type { L2WorkbenchChatViewportSnapshot } from '../l2-workbench-chat'

const BOTTOM_THRESHOLD_PX = 2

function subscribePageVisibility(listener: () => void): () => void {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

function pageIsVisible(): boolean {
  return document.visibilityState === 'visible'
}

function serverPageIsVisible(): boolean {
  return true
}

function markProgrammaticScroll(scrollState: StickToBottomState, scrollElement: HTMLElement): void {
  // 库的命令式 setter 同时标记程序滚动，避免把锚点定位误判为手动回底。
  scrollState.scrollTop = scrollElement.scrollTop
}

interface L2WorkbenchChatViewportManagerProps {
  active: boolean
  visible?: boolean
  running: boolean
  ready: boolean
  finding: boolean
  findReturn: L2WorkbenchChatViewportSnapshot | null
  containsTail: boolean
  latestUserAnchor: string | null
  entrySnapshot: L2WorkbenchChatViewportSnapshot | null
  followRequested: boolean
  onFollowHandled: () => void
  onResetToTail: () => void
  onSaveSnapshot: (snapshot: L2WorkbenchChatViewportSnapshot) => void
  onClearSnapshot: () => void
}

function activeTailTurn(scrollElement: HTMLElement): HTMLElement | null {
  return scrollElement.querySelector<HTMLElement>('[data-chat-tail-space]')
}

export function captureL2WorkbenchChatViewport(
  scrollElement: HTMLElement
): L2WorkbenchChatViewportSnapshot | null {
  const containerTop = scrollElement.getBoundingClientRect().top
  let closest: { messageId: string; offset: number; distance: number } | null = null
  for (const message of scrollElement.querySelectorAll<HTMLElement>('[data-chat-scroll-anchor]')) {
    const messageId = message.dataset.chatScrollAnchor
    if (!messageId) continue
    const offset = message.getBoundingClientRect().top - containerTop
    const distance = Math.abs(offset)
    if (!closest || distance < closest.distance) closest = { messageId, offset, distance }
  }
  return closest ? { messageId: closest.messageId, offset: closest.offset } : null
}

export function L2WorkbenchChatViewportManager({
  active,
  visible = true,
  running,
  ready,
  finding,
  findReturn,
  containsTail,
  latestUserAnchor,
  entrySnapshot,
  followRequested,
  onFollowHandled,
  onResetToTail,
  onSaveSnapshot,
  onClearSnapshot
}: L2WorkbenchChatViewportManagerProps): null {
  const { isAtBottom, scrollRef, scrollToBottom, state, stopScroll } = useStickToBottomContext()
  const pageVisible = useSyncExternalStore(
    subscribePageVisibility,
    pageIsVisible,
    serverPageIsVisible
  )
  const previousPageVisibleRef = useRef(pageVisible)
  const positioningRef = useRef(false)
  const restoredFindRef = useRef<L2WorkbenchChatViewportSnapshot | null>(null)
  const initializedRef = useRef(false)
  const positionedUserAnchorRef = useRef<string | null>(null)
  // 首屏定位目标跨布局效果重建保留，开始交互或离开视图时释放。
  const entryPositionRef = useRef<{
    anchor: L2WorkbenchChatViewportSnapshot | null
    follow: boolean
  } | null>(null)
  // 只在首次进入仍在运行的视图时恢复旧锚点；之后的新用户消息使用自己的锚点。
  const entrySnapshotRef = useRef(running ? entrySnapshot : null)
  const suspendedViewportRef = useRef<
    'follow' | { snapshot: L2WorkbenchChatViewportSnapshot | null; scrollTop: number } | null
  >(null)

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current
    if (!scrollElement || !visible || !isAtBottom) return

    // 同高度的内容换位不会触发 ResizeObserver，浏览器锚定产生的上移会被误判为用户上翻。
    const previousOverflowAnchor = scrollElement.style.overflowAnchor
    scrollElement.style.overflowAnchor = 'none'
    logL3ConversationScroll('viewport:anchor-lock', scrollElement)
    return () => {
      scrollElement.style.overflowAnchor = previousOverflowAnchor
    }
  }, [isAtBottom, scrollRef, visible])

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current
    if (!scrollElement) return
    // 本页发送优先于旧阅读目标；隐藏时保留请求，返回真实尾部后才消费。
    if (followRequested) {
      // 重复布局 effect 不能清掉本次已经建立的首屏跟随目标。
      if (entryPositionRef.current?.follow === false) entryPositionRef.current = null
      entrySnapshotRef.current = null
      suspendedViewportRef.current = null
      onClearSnapshot()
      if (!visible) stopScroll()
      return
    }
    // 切到其他会话后仍按进入规则定位；同会话查看文件只暂停阅读。
    if (!active && !running) {
      initializedRef.current = false
      entrySnapshotRef.current = null
      entryPositionRef.current = null
      suspendedViewportRef.current = null
      stopScroll()
      logL3ConversationScroll('viewport:leave-ended', scrollElement)
      return
    }
    if (!visible) {
      entryPositionRef.current = null
      if (initializedRef.current && suspendedViewportRef.current === null) {
        // stopScroll 会清掉库的跟随状态；查看文件仍只暂停阅读，不恢复跟随。
        suspendedViewportRef.current =
          !active && containsTail && state.isAtBottom
            ? 'follow'
            : {
                snapshot: captureL2WorkbenchChatViewport(scrollElement),
                scrollTop: scrollElement.scrollTop
              }
        logL3ConversationScroll('viewport:suspend', scrollElement, {
          follow: suspendedViewportRef.current === 'follow'
        })
      }
      stopScroll()
      return
    }
    const suspended = suspendedViewportRef.current
    if (suspended === null) return
    if (suspended === 'follow') {
      onClearSnapshot()
      // 隐藏期间可能换轮，返回后的懒布局仍需沿用首屏的跟随校正。
      entryPositionRef.current = { anchor: null, follow: true }
      scrollElement.scrollTop = Math.max(0, scrollElement.scrollHeight - scrollElement.clientHeight)
      markProgrammaticScroll(state, scrollElement)
      void scrollToBottom({ animation: 'instant' })
      logL3ConversationScroll('viewport:restore-follow', scrollElement)
    } else {
      stopScroll()
      const { snapshot } = suspended
      const target = snapshot
        ? findL3ConversationMessage(scrollElement, 'data-chat-scroll-anchor', snapshot.messageId)
        : null
      if (snapshot && target)
        positionL3ConversationMessage(scrollElement, target, snapshot.offset, containsTail)
      else scrollElement.scrollTop = suspended.scrollTop
      markProgrammaticScroll(state, scrollElement)
      logL3ConversationScroll('viewport:restore-reading', scrollElement, { running, snapshot })
    }
    // 隐藏期间的新消息或回复结束都不能覆盖离开前的阅读位置。
    initializedRef.current = true
    positionedUserAnchorRef.current = latestUserAnchor
    suspendedViewportRef.current = null
  }, [
    active,
    containsTail,
    followRequested,
    latestUserAnchor,
    onClearSnapshot,
    running,
    scrollRef,
    scrollToBottom,
    state,
    stopScroll,
    visible
  ])

  useLayoutEffect(() => {
    const returnedToPage = pageVisible && !previousPageVisibleRef.current
    previousPageVisibleRef.current = pageVisible
    // 跨窗口返回时离屏轮次会重新排版，沿用首屏锚点校正，避免瞬时触底恢复跟随。
    if (findReturn && findReturn !== restoredFindRef.current && !followRequested) {
      restoredFindRef.current = findReturn
      entryPositionRef.current = { anchor: findReturn, follow: false }
    } else if (finding && !followRequested && initializedRef.current) {
      entryPositionRef.current = null
      stopScroll()
      return
    }
    if (returnedToPage && visible && !running) {
      initializedRef.current = false
      entrySnapshotRef.current = null
      entryPositionRef.current = null
    }
    if (!ready || !visible || !pageVisible) return
    if (!running) onClearSnapshot()

    const initializing = !initializedRef.current
    const hasNewUser =
      latestUserAnchor !== null && latestUserAnchor !== positionedUserAnchorRef.current
    // 重建时消息可能分批到达；新提问换锚点，但不能提前丢掉首屏跟随校正。
    const continuingEntryFollow = hasNewUser && entryPositionRef.current?.follow === true
    const entryPosition = hasNewUser || followRequested ? null : entryPositionRef.current
    if (!initializing && !hasNewUser && !entryPosition && !followRequested) return
    if (!containsTail && (followRequested || (initializing && !running))) {
      onResetToTail()
      return
    }

    const currentScrollElement = scrollRef.current
    if (followRequested && !hasNewUser && currentScrollElement) {
      // 入队不产生新锚点，不重跑提问定位，也不拆除同轮留白。
      refreshL3ConversationTailSpacer(currentScrollElement)
      currentScrollElement.scrollTop = Math.max(0, state.calculatedTargetScrollTop)
      markProgrammaticScroll(state, currentScrollElement)
      void scrollToBottom({ animation: 'instant' })
      initializedRef.current = true
      logL3ConversationScroll('viewport:send-follow', currentScrollElement, { containsTail })
      onFollowHandled()
      return
    }
    if (hasNewUser) {
      entryPositionRef.current = null
      onClearSnapshot()
      if (currentScrollElement) clearL3ConversationTailSpacer(currentScrollElement)
    }

    let positionFrame: number | null = null
    let releaseFrame: number | null = null
    let releaseEntryAnchor: (() => void) | null = null
    positioningRef.current = true

    const position = (): void => {
      const scrollElement = scrollRef.current
      if (!scrollElement) {
        positioningRef.current = false
        return
      }

      logL3ConversationScroll('viewport:initialize:start', scrollElement, {
        initializing,
        running,
        containsTail,
        latestUserAnchor
      })

      let target: HTMLElement | null = null
      let targetOffset = L3_CONVERSATION_TOP_GUTTER_PX
      const snapshot = entryPosition
        ? entryPosition.anchor
        : initializing && running
          ? entrySnapshotRef.current
          : null
      if (snapshot) {
        const savedTarget = findL3ConversationMessage(
          scrollElement,
          'data-chat-scroll-anchor',
          snapshot.messageId
        )
        if (savedTarget) {
          target = savedTarget
          targetOffset = snapshot.offset
        }
      }
      if (!target && latestUserAnchor) {
        target = findL3ConversationMessage(
          scrollElement,
          'data-chat-scroll-anchor',
          latestUserAnchor
        )
      }
      target ??= findL3ConversationMessage(scrollElement, 'data-chat-user-message')

      const followAfterPosition =
        followRequested ||
        (entryPosition?.follow ??
          (target !== null && snapshot === null && (running || !initializing)))
      const enterRunningAtBottom =
        followRequested ||
        continuingEntryFollow ||
        (entryPosition?.follow ?? (initializing && running && snapshot === null))
      const entryTarget = target
      stopScroll()
      if (entryTarget) {
        positionL3ConversationMessage(scrollElement, entryTarget, targetOffset, containsTail)
      } else {
        clearL3ConversationTailSpacer(scrollElement)
      }
      if (enterRunningAtBottom || !entryTarget) {
        scrollElement.scrollTop = Math.max(0, state.calculatedTargetScrollTop)
      }
      markProgrammaticScroll(state, scrollElement)
      // 同步确立跟随，立即切走也不能丢失这个状态。
      if (followAfterPosition || !entryTarget) void scrollToBottom({ animation: 'instant' })

      logL3ConversationScroll('viewport:initialize:positioned', scrollElement, {
        initializing,
        running,
        target: target?.dataset.chatScrollAnchor ?? null,
        followAfterPosition,
        enterRunningAtBottom
      })
      initializedRef.current = true
      positionedUserAnchorRef.current = latestUserAnchor
      entrySnapshotRef.current = null
      if (initializing || entryPosition || continuingEntryFollow) {
        const anchor = target?.dataset.chatScrollAnchor
        entryPositionRef.current = {
          anchor: anchor ? { messageId: anchor, offset: targetOffset } : null,
          follow: followAfterPosition || target === null
        }
        const observer = new ResizeObserver(() => {
          // 懒布局与拖宽只校正既定目标，不再重走提问定位、停止和启动跟随。
          if (followAfterPosition || !entryTarget) {
            refreshL3ConversationTailSpacer(scrollElement)
            scrollElement.scrollTop = Math.max(0, state.calculatedTargetScrollTop)
          } else {
            // 内容收缩时库可能自动恢复跟随；首屏阅读锚点仍优先。
            if (state.isAtBottom) stopScroll()
            positionL3ConversationMessage(scrollElement, entryTarget, targetOffset, containsTail)
          }
          markProgrammaticScroll(state, scrollElement)
        })
        observer.observe(scrollElement)
        if (scrollElement.firstElementChild) observer.observe(scrollElement.firstElementChild)
        const interactionElement = scrollElement.parentElement!
        const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click'] as const
        const release = (event?: Event): void => {
          observer.disconnect()
          for (const event of events) interactionElement.removeEventListener(event, release, true)
          if (event) entryPositionRef.current = null
          releaseEntryAnchor = null
          positioningRef.current = false
        }
        for (const event of events) {
          interactionElement.addEventListener(event, release, { passive: true, capture: true })
        }
        releaseEntryAnchor = release
      }
      releaseFrame = window.requestAnimationFrame(() => {
        positioningRef.current = releaseEntryAnchor !== null
      })
      if (followRequested) {
        logL3ConversationScroll('viewport:send-follow', scrollElement, { containsTail })
        onFollowHandled()
      }
    }

    // 已提交的消息在绘制前定位，避免新消息到达后切走取消待执行的定位。
    if (scrollRef.current) position()
    else positionFrame = window.requestAnimationFrame(position)

    return () => {
      if (positionFrame !== null) window.cancelAnimationFrame(positionFrame)
      if (releaseFrame !== null) window.cancelAnimationFrame(releaseFrame)
      releaseEntryAnchor?.()
      positioningRef.current = false
    }
  }, [
    containsTail,
    finding,
    findReturn,
    followRequested,
    latestUserAnchor,
    onClearSnapshot,
    onFollowHandled,
    onResetToTail,
    pageVisible,
    ready,
    running,
    scrollRef,
    scrollToBottom,
    state,
    stopScroll,
    visible
  ])

  useEffect(() => {
    const scrollElement = scrollRef.current
    if (!scrollElement || !visible || finding) return

    const resumeFollowAtBottom = (): void => {
      logL3ConversationScroll('viewport:scroll', scrollElement, {
        positioning: positioningRef.current,
        isAtBottom: state.isAtBottom,
        escapedFromLock: state.escapedFromLock,
        resizeDifference: state.resizeDifference
      })
      if (positioningRef.current || state.isAtBottom) return
      const turn = activeTailTurn(scrollElement)
      if (!turn || turn.dataset.chatTailAnchor !== latestUserAnchor) return
      const distanceFromBottom =
        scrollElement.scrollHeight - scrollElement.scrollTop - scrollElement.clientHeight
      if (distanceFromBottom <= BOTTOM_THRESHOLD_PX) {
        logL3ConversationScroll('viewport:resume-follow', scrollElement, {
          isAtBottom: state.isAtBottom,
          escapedFromLock: state.escapedFromLock
        })
        // 新视图会在旧视图清理前读取快照，恢复跟随时就释放旧阅读位置。
        onClearSnapshot()
        void scrollToBottom({ animation: 'instant' })
      }
    }

    scrollElement.addEventListener('scroll', resumeFollowAtBottom, { passive: true })
    return () => scrollElement.removeEventListener('scroll', resumeFollowAtBottom)
  }, [finding, latestUserAnchor, onClearSnapshot, scrollRef, scrollToBottom, state, visible])

  useLayoutEffect(() => {
    if (!running || !visible) return
    const scrollElement = scrollRef.current
    if (!scrollElement) return

    const save = (): void => {
      if (positioningRef.current || followRequested) return
      // 留白是消息定位的布局空间，不代表用户退出了跟随。
      if (containsTail && state.isAtBottom) {
        onClearSnapshot()
        return
      }
      const snapshot = captureL2WorkbenchChatViewport(scrollElement)
      if (snapshot) onSaveSnapshot(snapshot)
      else onClearSnapshot()
    }
    scrollElement.addEventListener('scroll', save, { passive: true })
    return () => {
      scrollElement.removeEventListener('scroll', save)
      save()
    }
  }, [
    containsTail,
    followRequested,
    onClearSnapshot,
    onSaveSnapshot,
    running,
    scrollRef,
    state,
    visible
  ])

  return null
}
