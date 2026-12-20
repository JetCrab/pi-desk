'use client'

import { ArrowDownIcon, SearchIcon, Undo2Icon } from 'lucide-react'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useStickToBottomContext } from 'use-stick-to-bottom'
import type { L3ConversationTurn } from '@client/l3_modules/conversation/l3-conversation-display'
import { L3ConversationFindTarget } from '@client/l3_modules/conversation/l3-conversation-messages'
import {
  findL3ConversationTurnIndexByMessageAnchor,
  type L3ConversationProgressiveWindowState
} from '@client/l3_modules/conversation/l3-conversation-progressive-window'
import { clearL3ConversationTailSpacer } from '@client/l3_modules/conversation/l3-conversation-viewport'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import type { L2WorkbenchChatViewportSnapshot } from './l2-workbench-chat'
import { captureL2WorkbenchChatViewport } from './hooks/l2-workbench-chat-viewport'
import { useL2ChatFindHighlight } from './hooks/l2-workbench-chat-find-highlight'
import { createL2ChatFinder } from './l2-workbench-chat-find'
import { L2WorkbenchChatFindBar } from './views/l2-workbench-chat-find-bar'
import styles from './l2-workbench-chat-find.module.css'

interface FindOrigin {
  turnIndex: number
  snapshot: L2WorkbenchChatViewportSnapshot | null
  follow: boolean
}

interface ChatFindProps {
  host: HTMLElement | null
  focused: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onRestoreReading: (point: L2WorkbenchChatViewportSnapshot | null) => void
  turns: readonly L3ConversationTurn[]
  turnWindow: L3ConversationProgressiveWindowState
  syncing: boolean
  followRequested: boolean
  children: ReactNode
}

export function L2WorkbenchChatFind({
  host,
  focused,
  open,
  onOpenChange,
  onRestoreReading,
  turns,
  turnWindow,
  syncing,
  followRequested,
  children
}: ChatFindProps): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { scrollRef, scrollToBottom, state } = useStickToBottomContext()
  const inputRef = useRef<HTMLInputElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [value, setValue] = useState('')
  const [choice, setChoice] = useState<number | null>(null)
  const [origin, setOrigin] = useState<FindOrigin | null>(null)
  const [moved, setMoved] = useState(false)
  const pending = useRef<FindOrigin | null>(null)
  if (origin && followRequested) setOrigin(null)
  const query = open ? value.trim() : ''
  const find = useMemo(() => createL2ChatFinder(query), [query])
  const hits = useMemo(() => find(turns), [find, turns])
  const start = origin?.turnIndex ?? 0
  const index = useMemo(() => {
    if (choice !== null) return Math.min(choice, hits.length - 1)
    const next = hits.findIndex((hit) => hit.turnIndex >= start)
    return next < 0 ? hits.length - 1 : next
  }, [choice, hits, start])
  const hit = hits[index]
  if (hit && !moved) setMoved(true)
  const identity = hit?.message.identity
  const ordinal = hit?.ordinal
  const target = useMemo(
    () => (identity !== undefined && ordinal !== undefined ? { identity, ordinal } : null),
    [identity, ordinal]
  )
  const targetTurn = hit?.turnIndex
  const { jumpToTurn, containsTail, resetToTail } = turnWindow
  const ticks = useMemo(() => {
    const positions = new Set<number>()
    for (const match of hits)
      positions.add(Math.round(((match.turnIndex + 0.5) / turns.length) * 300))
    return [...positions]
  }, [hits, turns.length])

  const begin = (): void => {
    const root = scrollRef.current
    if (!root) return
    const selection = window.getSelection()
    if (
      selection &&
      !selection.isCollapsed &&
      root.contains(selection.anchorNode) &&
      root.contains(selection.focusNode)
    ) {
      const text = selection.toString().trim()
      if (text && !text.includes('\n')) {
        if (inputRef.current) inputRef.current.value = text
        setValue(text)
        setChoice(null)
      }
    }
    if (!open) {
      returnFocus.current =
        document.activeElement instanceof HTMLElement &&
        host?.closest('[data-pane="chat"]')?.contains(document.activeElement)
          ? document.activeElement
          : null
      const snapshot = captureL2WorkbenchChatViewport(root)
      const turnIndex = snapshot
        ? findL3ConversationTurnIndexByMessageAnchor(turns, snapshot.messageId)
        : turnWindow.startIndex
      setMoved(false)
      setOrigin({ turnIndex, snapshot, follow: containsTail && state.isAtBottom })
      onOpenChange(true)
    } else {
      inputRef.current?.focus({ preventScroll: true })
      inputRef.current?.select()
    }
  }

  const close = (): void => {
    if (!moved && origin?.follow) pending.current = origin
    onOpenChange(false)
    const previous = returnFocus.current
    requestAnimationFrame(() => {
      if (!host?.isConnected || document.activeElement !== document.body || host.closest('[inert]'))
        return
      const element = previous?.isConnected ? previous : trigger.current
      element?.focus({ preventScroll: true })
    })
  }

  const handleShortcut = useEffectEvent((event: KeyboardEvent): void => {
    if (!host) return
    const pane = host.closest('[data-pane="chat"]')
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.shiftKey ||
      event.keyCode === 229
    )
      return
    if (host.closest('[inert]') || !(event.target instanceof Element)) return
    if (event.target !== document.body && !pane?.contains(event.target)) return
    if (event.target.closest('[role="dialog"], [role="menu"]')) return
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault()
      begin()
    } else if (open && event.key === 'Escape' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      close()
    }
  })
  useEffect(() => {
    if (!host || !focused) return
    const onKey = (event: KeyboardEvent): void => {
      handleShortcut(event)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [focused, host])

  useLayoutEffect(() => {
    if (open) {
      inputRef.current?.focus({ preventScroll: true })
      inputRef.current?.select()
    }
  }, [open])

  useLayoutEffect(() => {
    if (targetTurn === undefined) return
    onRestoreReading(null)
    jumpToTurn(targetTurn)
  }, [jumpToTurn, onRestoreReading, targetTurn])
  useL2ChatFindHighlight(query, target)

  useLayoutEffect(() => {
    if (followRequested) pending.current = null
    const restore = pending.current
    if (!restore) return
    const root = scrollRef.current
    if (!root) return
    if (restore.follow) {
      if (!containsTail) {
        resetToTail()
        return
      }
      clearL3ConversationTailSpacer(root)
      void scrollToBottom({ animation: 'instant' })
    } else if (restore.snapshot) {
      if (restore.turnIndex < turnWindow.startIndex || restore.turnIndex >= turnWindow.endIndex) {
        jumpToTurn(restore.turnIndex)
        return
      }
      onRestoreReading({ ...restore.snapshot })
    }
    pending.current = null
  })

  const goBack = (point: FindOrigin): void => {
    pending.current = point
    setOrigin(null)
    if (open) close()
  }
  const search = (text: string): void => {
    setChoice(null)
    setValue(text)
    if (!text.trim() && origin) {
      setMoved(false)
      pending.current = origin
    }
  }
  const label = t('chatFind')
  return (
    <>
      {host &&
        createPortal(
          open ? (
            <L2WorkbenchChatFindBar
              inputRef={inputRef}
              value={value}
              hits={hits}
              index={index}
              syncing={syncing}
              onChange={search}
              onSelect={setChoice}
              onClose={close}
            />
          ) : (
            <Button
              ref={trigger}
              type="button"
              variant="ghost"
              size="icon"
              aria-label={label}
              title={`${label} (Ctrl+F)`}
              aria-keyshortcuts="Control+f Meta+f"
              className="text-muted-foreground"
              onClick={begin}
            >
              <SearchIcon />
            </Button>
          ),
          host
        )}
      <L3ConversationFindTarget.Provider value={target}>
        {children}
      </L3ConversationFindTarget.Provider>
      {hit && (
        <div className={styles.rail} aria-hidden="true">
          {ticks.map((tick) => (
            <i key={tick} style={{ top: `${tick / 3}%` }} />
          ))}
          <b style={{ top: `${((hit.turnIndex + 0.5) / turns.length) * 100}%` }} />
        </div>
      )}
      {origin && moved && !followRequested && (
        <div
          data-chat-find-return=""
          className="absolute inset-x-0 bottom-1 flex justify-center gap-2"
        >
          <Button
            type="button"
            variant="outline"
            className="rounded-full shadow-sm"
            aria-label={t('chatFindReturn')}
            onClick={() => goBack(origin)}
          >
            <Undo2Icon />
            {t('chatFindReturn')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full shadow-sm"
            title={t('chatFindLatest')}
            aria-label={t('chatFindLatest')}
            onClick={() => goBack({ turnIndex: turns.length - 1, snapshot: null, follow: true })}
          >
            <ArrowDownIcon />
          </Button>
        </div>
      )}
    </>
  )
}
