'use client'

import { useSortable } from '@dnd-kit/sortable'
import {
  CopyIcon,
  EllipsisIcon,
  GripVerticalIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  RefreshCwIcon,
  Repeat2Icon,
  Trash2Icon
} from 'lucide-react'
import { memo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { getL3WorkSessionSurfacePresentation } from '@client/l3_modules/work-session-visual/l3-work-session-visual-view'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger
} from '@client/l4_foundation/ui/shadcn/context-menu'
import type { L2WorkSessionListItem } from '@common/l2_biz/work-session/l2-work-session-contract'
import type { L3PiSessionSearchMatch } from '@common/l3_modules/pi/l3-pi-session-search-contract'
import { formatL2WorkSessionUpdatedAt } from '../l2-work-session-sidebar-display'
import styles from '../l2-work-session-sidebar.module.css'
import { highlightL2WorkbenchSessionSearchText } from './l2-workbench-session-search'

const statusLabels = {
  main_running: 'mainRunning',
  background_running: 'backgroundRunning',
  completed: 'completedUnread',
  idle: 'idle'
} as const

interface Props {
  workSession: L2WorkSessionListItem
  compact: boolean
  selected: boolean
  pinned: boolean
  deleting: boolean
  disabled: boolean
  dragDisabled: boolean
  now: number | null
  onSelect: (workId: string) => void
  onTogglePin: (workId: string) => void
  onDelete: (workId: string) => void
  onReplace: (workId: string) => void
  onRename: (session: L2WorkSessionListItem) => void
  syncing: boolean
  onReloadChat: (session: L2WorkSessionListItem) => void
  searchQuery: string
  searchMatches?: readonly L3PiSessionSearchMatch[]
}

function openMenuAt(target: HTMLElement): void {
  const rect = target.getBoundingClientRect()
  target.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: rect.right - 16,
      clientY: rect.top + rect.height / 2
    })
  )
}

export const L2WorkSessionRow = memo(function L2WorkSessionRow({
  workSession,
  compact,
  selected,
  pinned,
  deleting,
  disabled,
  dragDisabled,
  now,
  onSelect,
  onTogglePin,
  onDelete,
  onReplace,
  onRename,
  syncing,
  onReloadChat,
  searchQuery,
  searchMatches
}: Props): React.JSX.Element {
  const { workId, status, projectName, messageCounts } = workSession
  const { t } = useTranslation('workbench')
  const { t: searchT } = useTranslation('workbenchPicker')
  const { locale, timeZone } = useL4Region()
  const toast = useL4AppToast()
  const suppressTouchClick = useRef(false)
  const lastPointer = useRef('')
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    isDragging,
    isOver,
    index,
    activeIndex
  } = useSortable({
    id: workId,
    disabled: disabled || dragDisabled
  })
  const title = workSession.sessionTitle ?? t('newSession')
  const statusLabel = t(statusLabels[status])
  const updatedAt = formatL2WorkSessionUpdatedAt(
    workSession.lastMessageUpdatedAt,
    now,
    locale,
    timeZone
  )
  const messageInfo = t('sessionMessages', {
    count: `${messageCounts.user}/${messageCounts.total}`,
    time: updatedAt.title
  })
  const surface = getL3WorkSessionSurfacePresentation(workSession.cwd)
  const running = status === 'main_running' || status === 'background_running'
  const select = (): void => onSelect(workId)
  const copyPath = (): void => {
    void copyL4BrowserText(workSession.cwd).then((copied) => {
      if (copied) toast.success(t('copiedProjectPath'))
      else toast.error(t('copyProjectPathFailed'))
    })
  }
  const row = (
    <div
      ref={setNodeRef}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-testid={`work-session-row-${workId}`}
      data-drop-id={workId}
      data-compact={compact || undefined}
      data-dragging={isDragging || undefined}
      data-insert={isOver && !isDragging ? (index > activeIndex ? 'after' : 'before') : undefined}
      className={cn(surface.className, styles.sessionRow)}
      style={surface.style}
      onClick={select}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || event.nativeEvent.isComposing) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          select()
        } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
          event.preventDefault()
          openMenuAt(event.currentTarget)
        }
      }}
    >
      <span className={styles.rowTitle} title={compact ? `${title} · ${projectName}` : title}>
        {highlightL2WorkbenchSessionSearchText(title, searchQuery)}
      </span>
      <div className={styles.project}>
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          data-testid={`work-session-drag-${workId}`}
          disabled={disabled || dragDisabled}
          className={styles.grip}
          aria-label={t('dragSession', { name: title })}
          title={`${projectName} · ${t('dragOrder')}`}
          onTouchStart={(event) => {
            listeners?.onTouchStart?.(event)
            event.stopPropagation()
          }}
          onClick={(event) => event.stopPropagation()}
          onContextMenu={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
        >
          <GripVerticalIcon className="size-4" />
        </button>
        {!compact && (
          <span className="truncate" title={projectName}>
            {projectName}
          </span>
        )}
      </div>
      <button
        data-testid={`work-session-more-${workId}`}
        className={styles.rowMore}
        type="button"
        aria-haspopup="menu"
        aria-label={t('sessionActions', { name: title })}
        title={`${statusLabel} · ${messageInfo}`}
        onClick={(event) => {
          event.stopPropagation()
          openMenuAt(event.currentTarget)
        }}
      >
        <span className="sr-only">{statusLabel}</span>
        {running ? (
          <span aria-hidden className={styles.running}>
            <i />
            <i />
            <i />
          </span>
        ) : status === 'completed' ? (
          <span aria-hidden className={styles.unread} />
        ) : null}
        {(!compact || status === 'idle') && (
          <span className={styles.time}>{updatedAt.compact}</span>
        )}
        <EllipsisIcon className={styles.rowDots} />
      </button>
      {searchMatches
        ?.filter((match) => match.scope !== 'title')
        .slice(0, 2)
        .map((match) => (
          <p
            key={match.scope}
            data-testid={`work-session-search-match-${workId}-${match.scope}`}
            className="col-span-2 truncate text-xs leading-5 text-muted-foreground"
            title={match.preview}
          >
            <span className="font-medium">
              {match.scope === 'sessionId'
                ? 'Session ID'
                : searchT(match.scope === 'user' ? 'scopeUser' : 'scopeAssistant')}
              {': '}
            </span>
            {highlightL2WorkbenchSessionSearchText(match.preview, searchQuery)}
          </p>
        ))}
    </div>
  )
  return (
    <ContextMenu
      onOpenChange={(open, details) => {
        if (open && (lastPointer.current === 'touch' || details.event.type.startsWith('touch')))
          suppressTouchClick.current = true
      }}
    >
      <ContextMenuTrigger
        render={row}
        onPointerDown={(event) => {
          lastPointer.current = event.pointerType
          suppressTouchClick.current = false
        }}
        onTouchEndCapture={(event) => {
          // 长按打开菜单后，松手不能派生为选择会话的点击。
          if (suppressTouchClick.current && event.cancelable) event.preventDefault()
        }}
        onClickCapture={(event) => {
          if (!suppressTouchClick.current) return
          event.preventDefault()
          event.stopPropagation()
          suppressTouchClick.current = false
        }}
      />
      <ContextMenuContent className="w-64 max-w-[calc(100vw-1rem)]">
        <div className="px-2 py-1.5 text-xs text-muted-foreground">
          <p className="mb-1 max-h-24 overflow-auto text-sm font-medium wrap-anywhere text-foreground">
            {title}
          </p>
          <p className="wrap-anywhere">
            {projectName} · {statusLabel}
          </p>
          <p>{messageInfo}</p>
        </div>
        <ContextMenuSeparator />
        <ContextMenuItem
          data-testid={`work-session-rename-${workId}`}
          disabled={disabled || deleting}
          onClick={() => onRename(workSession)}
        >
          <PencilIcon />
          {t('renameSessionTitle')}
        </ContextMenuItem>
        <ContextMenuItem
          data-testid={`work-session-pin-${workId}`}
          disabled={disabled}
          aria-label={t(pinned ? 'unpinSession' : 'pinSession', { name: title })}
          onClick={() => onTogglePin(workId)}
        >
          {pinned ? <PinOffIcon /> : <PinIcon />}
          {t(pinned ? 'unpin' : 'pin')}
        </ContextMenuItem>
        <ContextMenuItem disabled={disabled || deleting} onClick={() => onReplace(workId)}>
          <Repeat2Icon />
          {t('sidebarReplaceSession')}
        </ContextMenuItem>
        <ContextMenuItem
          data-testid={`work-session-reload-chat-${workId}`}
          disabled={disabled || deleting || syncing}
          onClick={() => onReloadChat(workSession)}
        >
          {syncing ? <L4LoadingSpinner /> : <RefreshCwIcon />}
          {t('reloadChatData')}
        </ContextMenuItem>
        <ContextMenuItem
          data-testid={`work-session-copy-project-path-${workId}`}
          onClick={copyPath}
        >
          <CopyIcon />
          {t('copyProjectPath')}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          data-testid={`work-session-delete-${workId}`}
          disabled={disabled || deleting}
          variant="destructive"
          aria-label={t('deleteSession', { name: title })}
          onClick={() => onDelete(workId)}
        >
          <Trash2Icon />
          {t('deleteSessionTitle')}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
})
