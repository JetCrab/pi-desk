'use client'

import { useSortable } from '@dnd-kit/sortable'
import {
  CopyIcon,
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
  mobile: boolean
  editing: boolean
  compact: boolean
  selected: boolean
  pinned: boolean
  deleting: boolean
  disabled: boolean
  dragDisabled: boolean
  now: number | null
  onSelect: (workId: string) => void
  onTogglePin: (workId: string) => void
  onDelete: (workId: string, title: string) => void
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
  mobile,
  editing,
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
  const pinLabel = t(pinned ? 'unpin' : 'pin')
  const pinIcon = pinned ? <PinOffIcon /> : <PinIcon />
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
  const grip = (!mobile || editing) && (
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
      <GripVerticalIcon />
    </button>
  )
  const row = (
    <div
      ref={setNodeRef}
      role={editing ? undefined : 'button'}
      tabIndex={editing ? undefined : 0}
      aria-pressed={editing ? undefined : selected}
      data-selected={selected || undefined}
      data-mobile={mobile || undefined}
      data-editing={editing || undefined}
      data-testid={`work-session-row-${workId}`}
      data-drop-id={workId}
      data-compact={compact || undefined}
      data-dragging={isDragging || undefined}
      data-insert={isOver && !isDragging ? (index > activeIndex ? 'after' : 'before') : undefined}
      className={cn(surface.className, styles.sessionRow)}
      style={surface.style}
      onClick={editing ? undefined : select}
      onKeyDown={(event) => {
        if (editing || event.target !== event.currentTarget || event.nativeEvent.isComposing) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          select()
        } else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
          event.preventDefault()
          openMenuAt(event.currentTarget)
        }
      }}
    >
      <span
        className={cn(
          styles.rowTitle,
          running && styles.running,
          status === 'completed' && styles.unread
        )}
        title={`${title}\n${projectName} · ${statusLabel}\n${messageInfo}`}
      >
        {highlightL2WorkbenchSessionSearchText(title, searchQuery)}
      </span>
      <span className="sr-only">{statusLabel}</span>
      <div className={styles.project}>
        {editing && <div className={styles.rowActions}>{grip}</div>}
        {!compact && (
          <span className="truncate" title={projectName}>
            {projectName}
          </span>
        )}
      </div>
      <div className={styles.rowEnd}>
        {!editing && (
          <span className={styles.time} data-tone={updatedAt.tone} title={messageInfo}>
            {updatedAt.compact}
          </span>
        )}
        {(!mobile || editing) && (
          <div className={styles.rowActions}>
            {!mobile && grip}
            {!mobile && (
              <button
                type="button"
                data-testid={`work-session-pin-${workId}`}
                disabled={disabled || deleting}
                aria-label={t(pinned ? 'unpinSession' : 'pinSession', { name: title })}
                title={pinLabel}
                onClick={(event) => {
                  event.stopPropagation()
                  onTogglePin(workId)
                }}
              >
                {pinIcon}
              </button>
            )}
            <button
              type="button"
              data-testid={`work-session-delete-${workId}`}
              disabled={disabled || deleting}
              className={styles.deleteAction}
              aria-label={t('deleteSession', { name: title })}
              title={t('deleteSessionTitle')}
              onClick={(event) => {
                event.stopPropagation()
                onDelete(workId, title)
              }}
            >
              <Trash2Icon />
            </button>
          </div>
        )}
      </div>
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
  if (editing) return row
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
      <ContextMenuContent className="min-w-44 [&_[role=menuitem]]:min-h-8">
        <ContextMenuItem
          data-testid={`work-session-rename-${workId}`}
          disabled={disabled || deleting}
          onClick={() => onRename(workSession)}
        >
          <PencilIcon />
          {t('renameSessionTitle')}
        </ContextMenuItem>
        {mobile && (
          <ContextMenuItem
            data-testid={`work-session-pin-${workId}`}
            disabled={disabled || deleting}
            onClick={() => onTogglePin(workId)}
          >
            {pinIcon}
            {pinLabel}
          </ContextMenuItem>
        )}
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
        <ContextMenuSeparator />
        <ContextMenuItem
          data-testid={`work-session-copy-project-path-${workId}`}
          onClick={copyPath}
        >
          <CopyIcon />
          {t('copyProjectPath')}
        </ContextMenuItem>
        {mobile && (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              variant="destructive"
              data-testid={`work-session-delete-${workId}`}
              disabled={disabled || deleting}
              onClick={() => onDelete(workId, title)}
            >
              <Trash2Icon />
              {t('deleteSessionTitle')}
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  )
})
