import {
  ChevronDownIcon,
  ChevronUpIcon,
  CircleXIcon,
  ListIcon,
  SearchIcon,
  XIcon
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { formatL3ConversationTimestamp } from '@client/l3_modules/conversation/l3-conversation-display'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import type { L2ChatFindHit } from '../l2-workbench-chat-find'
import styles from '../l2-workbench-chat-find.module.css'

interface ChatFindBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  hits: readonly L2ChatFindHit[]
  index: number
  syncing: boolean
  onChange: (text: string) => void
  onSelect: (index: number) => void
  onClose: () => void
}

const PAGE_SIZE = 40

export function L2WorkbenchChatFindBar({
  inputRef,
  value,
  hits,
  index,
  syncing,
  onChange,
  onSelect,
  onClose
}: ChatFindBarProps): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { locale, timeZone } = useL4Region()
  const container = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState<number | null>(null)
  const count = hits.length
  const first = (page ?? 0) * PAGE_SIZE
  const length = value.trim().length
  const expanded = page !== null && count > 0
  const previous = t('chatFindPrevious')
  const next = t('chatFindNext')
  const close = t('chatFindClose')
  const list = t('chatFindResults')
  const select = (i: number): void => {
    if (count === 0) return
    setPage(null)
    onSelect((i + count) % count)
    inputRef.current?.focus({ preventScroll: true })
  }
  useLayoutEffect(() => {
    const panel = results.current
    if (!panel) return
    const current = panel.querySelector<HTMLElement>('[aria-current="true"]')
    panel.scrollTop = current
      ? current.offsetTop - (panel.clientHeight - current.offsetHeight) / 2
      : 0
  }, [page])
  useEffect(() => {
    if (!expanded) return
    const outside = (event: Event): void => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setPage(null)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
    }
  }, [expanded])

  return (
    <div
      ref={container}
      role="search"
      aria-label={t('chatFind')}
      className="relative"
      data-carousel-swipe-lock=""
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.keyCode === 229) return
        if (event.key === 'Escape' && expanded) {
          event.preventDefault()
          setPage(null)
          inputRef.current?.focus({ preventScroll: true })
        } else if (event.key === 'Enter' && event.target === inputRef.current) {
          event.preventDefault()
          select(index + (event.shiftKey ? -1 : 1))
        } else if (expanded && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
          event.preventDefault()
          const buttons = Array.from(results.current!.querySelectorAll('button'))
          const i = buttons.findIndex((button) => button === event.target)
          const position =
            i < 0
              ? Math.max(
                  0,
                  buttons.findIndex((button) => button.getAttribute('aria-current') === 'true')
                )
              : (i + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
          buttons[position]?.focus()
        }
      }}
    >
      <div
        className={`${styles.controls} flex min-h-10 items-center rounded-lg bg-card p-1 shadow-sm ring-1 ring-inset ring-input focus-within:ring-2 focus-within:ring-ring`}
      >
        <SearchIcon className="mx-2 size-4 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          aria-label={t('chatFind')}
          placeholder={t('chatFind')}
          defaultValue={value}
          autoComplete="off"
          spellCheck={false}
          className="min-h-8 min-w-0 flex-1 bg-transparent text-sm outline-none pointer-coarse:text-base"
          onCompositionEnd={(event) => onChange(event.currentTarget.value)}
          onChange={(event) => {
            if ((event.nativeEvent as InputEvent).isComposing) return
            setPage(null)
            onChange(event.currentTarget.value)
          }}
        />
        {value && (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            className={styles.clear}
            aria-label={t('clearSessionSearch')}
            title={t('clearSessionSearch')}
            onClick={() => {
              setPage(null)
              inputRef.current!.value = ''
              onChange('')
              inputRef.current!.focus()
            }}
          >
            <CircleXIcon className="size-3.5 text-muted-foreground" />
          </Button>
        )}
        {length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="gap-1 px-1 text-xs text-muted-foreground tabular-nums disabled:opacity-100 aria-expanded:bg-accent"
            disabled={!count}
            aria-label={list}
            title={list}
            aria-expanded={expanded}
            onClick={() => setPage(expanded ? null : Math.floor(index / PAGE_SIZE))}
          >
            <span aria-live="polite">
              {count
                ? `${index + 1} / ${count}`
                : t(syncing ? 'searchingSessions' : 'chatFindNone')}
            </span>
            {count > 0 && <ListIcon className="size-3.5" />}
          </Button>
        )}
        <div className="mx-1 h-4 w-px shrink-0 bg-border" />
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={!count}
          aria-label={previous}
          title={`${previous} (Shift+Enter)`}
          onClick={() => select(index - 1)}
        >
          <ChevronUpIcon />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={!count}
          aria-label={next}
          title={`${next} (Enter)`}
          onClick={() => select(index + 1)}
        >
          <ChevronDownIcon />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={close}
          title={`${close} (Esc)`}
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      {expanded && (
        <div
          ref={results}
          className="pi-desk-chat-scrollbar absolute top-full right-0 z-20 mt-1 max-h-[min(46dvh,24rem)] w-full overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
          aria-label={list}
        >
          {page > 0 && (
            <Button className="w-full" variant="ghost" onClick={() => setPage(page - 1)}>
              <ChevronUpIcon />
              {t('chatFindEarlier')}
            </Button>
          )}
          {hits.slice(first, first + PAGE_SIZE).map(({ message, text, start }, i) => {
            const end = start + length
            const from = start > 22 ? start - 16 : 0
            const to = text.length - end > 30 ? end + 24 : text.length
            const time =
              message.timestampMs === null
                ? null
                : formatL3ConversationTimestamp(message.timestampMs, undefined, locale, timeZone)
            return (
              <button
                type="button"
                key={first + i}
                aria-current={index === first + i}
                className="block w-full cursor-pointer rounded-lg px-2.5 py-2 text-left text-sm hover:bg-foreground/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-current:bg-accent"
                onClick={() => select(first + i)}
              >
                <span className="mb-1 flex justify-between text-xs text-muted-foreground tabular-nums">
                  <span>
                    {t(message.summary.type === 'user' ? 'chatFindYou' : 'chatFindAssistant')}
                    {time && ` · ${time.compact}`}
                  </span>
                  {first + i + 1}
                </span>
                <span className="wrap-anywhere">
                  {from > 0 ? '…' : ''}
                  {text.slice(from, start)}
                  <mark className={styles.mark}>{text.slice(start, end)}</mark>
                  {text.slice(end, to)}
                  {to < text.length ? '…' : ''}
                </span>
              </button>
            )
          })}
          {first + PAGE_SIZE < count && (
            <Button className="w-full" variant="ghost" onClick={() => setPage(page + 1)}>
              <ChevronDownIcon />
              {t('chatFindLater')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
