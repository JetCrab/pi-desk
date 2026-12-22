'use client'

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PencilLineIcon,
  PinIcon,
  PlusIcon,
  Repeat2Icon,
  SearchIcon,
  XIcon
} from 'lucide-react'
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
  type RefObject
} from 'react'
import { useTranslation } from 'react-i18next'
import type {
  BrowserContributionIcon,
  BrowserSessionSidebarHeaderAction
} from '@jetcrab/pi-desk-sdk/browser'
import type { L2WorkSessionListItem } from '@common/l2_biz/work-session/l2-work-session-contract'
import type { L3AppNotification } from '@common/l3_modules/app-runtime/l3-app-runtime-contract'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4PluginIcon } from '@client/l4_foundation/plugin-host/l4-plugin-icon'
import { useL4ConfirmDialog } from '@client/l4_foundation/ui/l4-confirm-dialog'
import { L4ScrollArea } from '@client/l4_foundation/ui/l4-scroll-area'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { buttonVariants } from '@client/l4_foundation/ui/shadcn/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@client/l4_foundation/ui/shadcn/dropdown-menu'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import type { L2WorkSessionSearch } from './hooks/l2-work-session-search'
import { useL2SidebarPins } from './hooks/l2-use-sidebar-pins'
import { useL2SidebarTransition } from './hooks/l2-use-sidebar-transition'
import { L2WorkbenchNotifications } from './l2-workbench-notifications'
import {
  getL2WorkSessionVisualSortableIds,
  L2_WORK_SESSION_PIN_BOUNDARY_ID,
  moveL2WorkSessionVisual,
  type L2WorkSessionArrangement
} from './l2-work-session-sidebar-order'
import { L2WorkSessionRow } from './views/l2-work-session-row'
import {
  L2SidebarActions,
  L2SidebarShortcuts,
  L2SidebarTabs,
  type L2SidebarControl
} from './views/l2-work-session-sidebar-controls'
import styles from './l2-work-session-sidebar.module.css'

export type L2WorkSessionSidebarMode = 'sessions' | 'files' | `plugin:${string}:${string}`

export interface L2SidebarPluginApplication {
  pluginName: string
  contributionName: string
  label: string
  icon?: BrowserContributionIcon
}

export type L2SidebarPluginSessionTab = L2SidebarPluginApplication

export function getL2PluginSessionSidebarMode(
  pluginName: string,
  contributionName: string
): L2WorkSessionSidebarMode {
  return `plugin:${pluginName}:${contributionName}`
}

interface L2WorkSessionSidebarProps {
  mode: L2WorkSessionSidebarMode
  contextKey: string | null
  search: L2WorkSessionSearch
  mobile: boolean
  fileBrowser: ReactNode
  pluginTabContent: ReactNode
  pluginHeaderActions?: readonly BrowserSessionSidebarHeaderAction[]
  pluginSessionTabs: readonly L2SidebarPluginSessionTab[]
  canBrowseFiles: boolean
  workSessions: readonly L2WorkSessionListItem[]
  focusedWorkId: string | null
  pinnedCount: number
  ordering: boolean
  deletingWorkId: string | null
  canReplace: boolean
  disabled: boolean
  pluginApplications: readonly L2SidebarPluginApplication[]
  settingsAttention: 'error' | 'notice' | null
  notifications: readonly L3AppNotification[]
  onConsumeNotification: (notification: L3AppNotification) => Promise<void>
  onDismissNotification: (notificationId: string) => Promise<void>
  onModeChange: (mode: L2WorkSessionSidebarMode) => void
  onCreate: () => void
  onReplace: (workId?: string) => void
  onSettings: () => void
  onOpenPluginApplication: (application: L2SidebarPluginApplication) => void
  onSelect: (workId: string) => void
  onTogglePin: (workId: string) => void
  onDelete: (workId: string) => void
  onRename: (workSession: L2WorkSessionListItem) => void
  syncingWorkIds: readonly string[]
  onReloadChat: (workSession: L2WorkSessionListItem) => void
  onArrangementChange: (arrangement: L2WorkSessionArrangement, movedWorkId: string) => void
}

const filters = ['allSessions', 'runningSessions', 'completedUnread', 'pinnedSessions'] as const
type SessionFilter = (typeof filters)[number]

function SessionTools({
  mobile,
  editing,
  onEditingChange,
  search,
  filter,
  onFilter,
  canReplace,
  disabled,
  onReplace,
  onCreate
}: Pick<
  L2WorkSessionSidebarProps,
  'mobile' | 'search' | 'canReplace' | 'disabled' | 'onReplace' | 'onCreate'
> & {
  editing: boolean
  onEditingChange: (editing: boolean) => void
  filter: SessionFilter
  onFilter: (filter: SessionFilter) => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  return (
    <>
      <div className={styles.sessionTools}>
        <div className={styles.search}>
          {search.loading ? (
            <L4LoadingSpinner className="pi-desk-wait" aria-label={t('searchingSessions')} />
          ) : (
            <SearchIcon className="size-4 shrink-0" />
          )}
          <Input
            data-testid="work-session-search-input"
            aria-busy={search.loading}
            value={search.query}
            maxLength={120}
            aria-label={t('searchWorkSessions')}
            placeholder={t('sidebarSearch')}
            onChange={(event) => search.setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.nativeEvent.isComposing) return
              if (search.query) search.setQuery('')
              else if (filter !== 'allSessions') onFilter('allSessions')
              else return
              event.preventDefault()
              event.stopPropagation()
            }}
            className="h-8 min-w-0 flex-1 border-0 bg-transparent px-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
          />
          {search.query && (
            <button
              type="button"
              className={styles.iconButton}
              data-testid="work-session-search-clear"
              aria-label={t('clearSessionSearch')}
              title={t('clearSessionSearch')}
              onClick={() => search.setQuery('')}
            >
              <XIcon />
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={t('filterSessions')}
                  title={t('filterSessions')}
                  className={styles.iconButton}
                  aria-pressed={filter !== 'allSessions'}
                />
              }
            >
              <ListFilterIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {filters.map((item) => (
                <DropdownMenuItem key={item} onClick={() => onFilter(item)}>
                  {t(item)}
                  {item === filter && <CheckIcon className="ml-auto" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {mobile ? (
          <button
            type="button"
            className={cn(styles.iconButton, editing && styles.done)}
            data-testid="sidebar-edit-work-sessions"
            aria-label={t(editing ? 'finishEditing' : 'editSessionList')}
            title={t(editing ? 'finishEditing' : 'editSessionList')}
            disabled={disabled && !editing}
            onClick={() => onEditingChange(!editing)}
          >
            {editing ? t('finishEditing') : <PencilLineIcon />}
          </button>
        ) : (
          <button
            type="button"
            className={styles.iconButton}
            data-testid="sidebar-replace-work-session"
            aria-label={t('sidebarReplaceSession')}
            title={t('sidebarReplaceSession')}
            disabled={disabled || !canReplace}
            onClick={() => onReplace()}
          >
            <Repeat2Icon />
          </button>
        )}
        {!editing && (
          <button
            type="button"
            className={cn(styles.iconButton, styles.create)}
            data-testid="sidebar-create-work-session"
            aria-label={t('createSession')}
            title={t('createSession')}
            disabled={disabled}
            onClick={onCreate}
          >
            <PlusIcon />
          </button>
        )}
      </div>
      {filter !== 'allSessions' && (
        <button
          type="button"
          className={styles.filterChip}
          aria-label={t('clearSessionFilter')}
          onClick={() => onFilter('allSessions')}
        >
          {t(filter)}
          <XIcon className="size-3.5" />
        </button>
      )}
    </>
  )
}

function PinHeader({
  headerRef,
  count,
  visibleRows,
  compact,
  listId,
  onFold,
  onAll
}: {
  headerRef: RefObject<HTMLDivElement | null>
  count: number
  visibleRows: number
  compact: boolean
  listId: string
  onFold: () => void
  onAll: () => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { setNodeRef, isOver } = useSortable({
    id: L2_WORK_SESSION_PIN_BOUNDARY_ID,
    disabled: { draggable: true }
  })
  return (
    <div ref={headerRef} className={styles.pinHeader}>
      <div
        ref={setNodeRef}
        data-testid={L2_WORK_SESSION_PIN_BOUNDARY_ID}
        data-drop-id={L2_WORK_SESSION_PIN_BOUNDARY_ID}
        data-over={isOver || undefined}
      >
        <button
          type="button"
          onClick={compact ? onAll : onFold}
          aria-expanded={compact ? undefined : visibleRows > 0}
          aria-controls={compact ? undefined : listId}
          aria-label={t(
            compact
              ? 'allPinnedSessions'
              : visibleRows
                ? 'collapsePinnedSessions'
                : 'expandPinnedSessions'
          )}
        >
          <PinIcon />
          {t('pinnedSessions')}
          <span className="text-xs tabular-nums">{count}</span>
          {visibleRows ? <ChevronDownIcon /> : <ChevronRightIcon />}
        </button>
        {!compact && count > visibleRows && (
          <button type="button" aria-label={t('allPinnedSessions')} onClick={onAll}>
            {t('sidebarAll')}
            <ChevronRightIcon />
          </button>
        )}
      </div>
    </div>
  )
}

// 两个独立滚动区域的离屏行可能几何重叠，指针只命中当前真正可见的落点。
const sidebarCollision: CollisionDetection = (args) => {
  const point = args.pointerCoordinates
  if (!point) return closestCenter(args)
  const id = document.elementFromPoint(point.x, point.y)?.closest<HTMLElement>('[data-drop-id]')
    ?.dataset.dropId
  return id ? [{ id }] : []
}

const SessionList = memo(function SessionList({
  mode,
  search,
  mobile,
  editing,
  workSessions,
  focusedWorkId,
  pinnedCount,
  ordering,
  deletingWorkId,
  disabled,
  syncingWorkIds,
  onSelect,
  onTogglePin,
  onDelete,
  onRename,
  onReplace,
  onReloadChat,
  onArrangementChange,
  filter,
  onFilter
}: Omit<
  L2WorkSessionSidebarProps,
  'fileBrowser' | 'pluginTabContent' | 'pluginHeaderActions' | 'contextKey'
> & {
  editing: boolean
  filter: SessionFilter
  onFilter: (filter: SessionFilter) => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { confirm, dialog } = useL4ConfirmDialog()
  const [now, setNow] = useState<number | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const listId = useId()
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  useEffect(() => {
    const update = (): void => setNow(Date.now())
    update()
    const interval = window.setInterval(update, 60_000)
    return () => window.clearInterval(interval)
  }, [])
  const searching = !!search.query.trim()
  const filtering = searching || filter !== 'allSessions'
  const dragDisabled = filtering || (mobile && !editing)
  const active = mode === 'sessions'
  const split = !filtering && pinnedCount > 0 && pinnedCount < workSessions.length
  const ids = useMemo(() => workSessions.map((s) => s.workId), [workSessions])
  const pinnedIds = useMemo(() => new Set(ids.slice(0, pinnedCount)), [ids, pinnedCount])
  const {
    listRef,
    headerRef,
    mainRef,
    pinnedRef,
    visibleRows,
    compact: compactHeader,
    toggleFold,
    revealPin,
    rememberPosition
  } = useL2SidebarPins({ active, filtering, split, pinnedIds })
  const togglePin = useCallback(
    (workId: string): void => {
      if (!filtering && !pinnedIds.has(workId)) revealPin(workId)
      onTogglePin(workId)
    },
    [filtering, pinnedIds, revealPin, onTogglePin]
  )
  const matches = useMemo(
    () => new Map(search.data?.sessions.map((s) => [s.workId, s.matches]) ?? []),
    [search.data]
  )
  const sortableIds = useMemo(() => {
    const order = getL2WorkSessionVisualSortableIds(ids, pinnedCount)
    if (split && !visibleRows) return order.slice(0, ids.length - pinnedCount + 1)
    return order
  }, [ids, pinnedCount, split, visibleRows])
  const visible = (s: L2WorkSessionListItem): boolean => {
    if (searching && !matches.has(s.workId)) return false
    switch (filter) {
      case 'runningSessions':
        return s.status === 'main_running' || s.status === 'background_running'
      case 'completedUnread':
        return s.status === 'completed'
      case 'pinnedSessions':
        return pinnedIds.has(s.workId)
      default:
        return true
    }
  }
  const confirmDelete = async (workId: string, name: string): Promise<void> => {
    const confirmed = await confirm({
      title: t('deleteSessionTitle'),
      description: t('deleteSessionPrompt', { name })
    })
    if (confirmed) onDelete(workId)
  }
  const row = (s: L2WorkSessionListItem, compact: boolean): React.JSX.Element => (
    <L2WorkSessionRow
      key={s.workId}
      workSession={s}
      mobile={mobile}
      editing={editing}
      compact={compact}
      pinned={pinnedIds.has(s.workId)}
      selected={s.workId === focusedWorkId}
      deleting={deletingWorkId === s.workId}
      disabled={disabled || ordering}
      dragDisabled={dragDisabled}
      now={now}
      onSelect={onSelect}
      onTogglePin={togglePin}
      onDelete={mobile ? confirmDelete : onDelete}
      onRename={onRename}
      onReplace={onReplace}
      onReloadChat={onReloadChat}
      syncing={syncingWorkIds.includes(s.workId)}
      searchQuery={searching ? search.query : ''}
      searchMatches={matches.get(s.workId)}
    />
  )
  const ordinary = workSessions.slice(pinnedCount).filter(visible)
  const pinned = workSessions.slice(0, pinnedCount).filter(visible)
  const empty = !ordinary.length && !pinned.length
  const handleDragEnd = (event: DragEndEvent): void => {
    setDragging(null)
    if (dragDisabled || ordering || !event.over || event.active.id === event.over.id) return
    const id = String(event.active.id)
    const arrangement = moveL2WorkSessionVisual(ids, pinnedCount, id, String(event.over.id))
    if (!arrangement) return
    if (arrangement.pinnedCount > pinnedCount) revealPin(id)
    onArrangementChange(arrangement, id)
  }
  return (
    <div
      className={cn(styles.sessionList, active ? 'flex' : 'hidden')}
      data-testid="work-session-list"
      ref={listRef}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={sidebarCollision}
        onDragStart={(event) => setDragging(String(event.active.id))}
        onDragCancel={() => setDragging(null)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={sortableIds}>
          <L4ScrollArea
            className="min-h-0 flex-1"
            viewportRef={mainRef}
            onViewportScroll={rememberPosition}
            viewportClassName={styles.sessionViewport}
          >
            {searching && search.loading ? null : (searching && search.error) || empty ? (
              <div
                data-testid="work-session-search-status"
                role="status"
                className="px-2 py-5 text-center text-sm leading-6 text-muted-foreground"
              >
                {searching && search.error ? (
                  <>
                    <p role="alert" className="wrap-anywhere text-destructive">
                      {search.error}
                    </p>
                    <button
                      type="button"
                      className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                      onClick={search.refresh}
                    >
                      {t('retrySessionSearch')}
                    </button>
                  </>
                ) : filtering ? (
                  t('noSessionSearchMatches')
                ) : !disabled ? (
                  t('noSessions')
                ) : null}
              </div>
            ) : (
              <>
                {ordinary.map((s) => row(s, false))}
                {!split && pinned.length > 0 && (
                  <>
                    {filter !== 'pinnedSessions' && (
                      <div className={styles.pinnedLabel}>
                        <PinIcon />
                        {t('pinnedSessions')} {pinned.length}
                      </div>
                    )}
                    {pinned.map((s) => row(s, false))}
                  </>
                )}
              </>
            )}
          </L4ScrollArea>
          {split && (
            <>
              <PinHeader
                headerRef={headerRef}
                count={pinnedCount}
                visibleRows={visibleRows}
                listId={listId}
                compact={compactHeader}
                onFold={toggleFold}
                onAll={() => onFilter('pinnedSessions')}
              />
              <L4ScrollArea
                id={listId}
                data-testid="pinned-session-list"
                viewportRef={pinnedRef}
                onViewportScroll={rememberPosition}
                className="shrink-0"
                viewportClassName={styles.sessionViewport}
                style={{ height: `calc(var(--pin-row) * ${visibleRows})` }}
              >
                {visibleRows > 0 && pinned.map((s) => row(s, true))}
              </L4ScrollArea>
            </>
          )}
        </SortableContext>
        <DragOverlay dropAnimation={null} style={{ pointerEvents: 'none' }}>
          {dragging && (
            <div className="flex h-full items-center rounded-lg border bg-popover px-3 text-sm text-popover-foreground shadow-lg">
              <span className="truncate">
                {workSessions.find((s) => s.workId === dragging)?.sessionTitle ?? t('newSession')}
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {dialog}
    </div>
  )
})

export const L2WorkSessionSidebar = memo(function L2WorkSessionSidebar({
  mobileDrawerOpen,
  contextKey,
  fileBrowser,
  pluginTabContent,
  pluginHeaderActions = [],
  ...props
}: L2WorkSessionSidebarProps & { mobileDrawerOpen: boolean }): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const [filter, setFilter] = useState<SessionFilter>('allSessions')
  const [editing, setEditing] = useState(false)
  if (editing && (!props.mobile || !mobileDrawerOpen || props.mode !== 'sessions'))
    setEditing(false)
  const { mode, canBrowseFiles, disabled, pluginSessionTabs } = props
  const { bodyRef, select } = useL2SidebarTransition(contextKey, mode, props.onModeChange)
  const modes: L2SidebarControl[] = [
    {
      key: 'sessions',
      label: t('sidebarSessions'),
      caption: t('sessionsTab'),
      icon: null,
      pressed: mode === 'sessions',
      testId: 'sidebar-mode-sessions',
      onSelect: () => select('sessions')
    },
    {
      key: 'files',
      label: t('sidebarFiles'),
      caption: t('filesTab'),
      icon: null,
      pressed: mode === 'files',
      testId: 'sidebar-mode-files',
      onSelect: () => select('files')
    },
    ...pluginSessionTabs.map((tab): L2SidebarControl => {
      const tabMode = getL2PluginSessionSidebarMode(tab.pluginName, tab.contributionName)
      return {
        key: tabMode,
        label: tab.label,
        icon: <L4PluginIcon icon={tab.icon} />,
        disabled: !canBrowseFiles,
        pressed: mode === tabMode,
        onSelect: () => select(tabMode)
      }
    })
  ]
  const actions: L2SidebarControl[] = pluginHeaderActions.map((action, index) => ({
    key: String(index),
    label: action.label,
    icon: action.busy ? <L4LoadingSpinner /> : <L4PluginIcon icon={action.icon} />,
    disabled: action.disabled,
    busy: action.busy,
    onSelect: () => {
      void action.onSelect()
    }
  }))
  return (
    <aside className="flex h-full w-full min-w-0 flex-col bg-sidebar text-sidebar-foreground">
      <L2SidebarTabs items={modes} />
      <div
        ref={bodyRef}
        className="flex min-h-0 flex-1 flex-col bg-sidebar [&::view-transition-group(root)]:[animation-duration:120ms] [&::view-transition-group(root)]:[animation-timing-function:ease-out]"
      >
        {mode === 'sessions' ? (
          <SessionTools
            mobile={props.mobile}
            editing={editing}
            onEditingChange={setEditing}
            search={props.search}
            filter={filter}
            onFilter={setFilter}
            disabled={disabled}
            canReplace={props.canReplace}
            onReplace={props.onReplace}
            onCreate={props.onCreate}
          />
        ) : mode !== 'files' ? (
          <L2SidebarActions items={actions} />
        ) : null}
        <SessionList {...props} editing={editing} filter={filter} onFilter={setFilter} />
        <div className={cn('min-h-0 flex-1 overflow-hidden', mode !== 'files' && 'hidden')}>
          {fileBrowser}
        </div>
        {mode.startsWith('plugin:') && (
          <div className="min-h-0 flex-1 overflow-hidden">{pluginTabContent}</div>
        )}
      </div>
      <L2WorkbenchNotifications
        mobile={props.mobile}
        notifications={props.notifications}
        onConsume={props.onConsumeNotification}
        onDismiss={props.onDismissNotification}
      />
      <L2SidebarShortcuts
        applications={props.pluginApplications}
        disabled={disabled}
        settingsAttention={props.settingsAttention}
        onSettings={props.onSettings}
        onOpen={props.onOpenPluginApplication}
      />
    </aside>
  )
})
