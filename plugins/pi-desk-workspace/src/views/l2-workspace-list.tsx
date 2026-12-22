import { useRef, useState, type ReactNode } from 'react'
import {
  PluginButton,
  PluginEmptyState,
  PluginInput,
  PluginPopover,
  PluginScroll
} from '@jetcrab/pi-desk-sdk/react/base'
import { ArrowUpRight, ChevronDown, ChevronRight, Link2, Search, SearchX } from 'lucide-react'
import type { WorkspaceSnapshotItem } from '../contract.js'
import {
  workspaceDisplayName,
  workspaceGroups,
  workspaceTime
} from '../l2-workspace-browser-model.js'
import {
  WorkspaceMenu,
  WorkspaceServiceControl,
  serviceLabels,
  type WorkspaceActions
} from './l2-workspace-actions.js'
import { WorkspaceEmpty } from './l2-workspace-empty.js'

type Props = {
  workspaces: WorkspaceSnapshotItem[]
  timeFormatter: Intl.DateTimeFormat
  actionsFor: (item: WorkspaceSnapshotItem) => WorkspaceActions
  selectedId?: string
  wide: boolean
  inspector: ReactNode
  onSelect: (id: string) => void
  onClose: () => void
}

export function WorkspaceList({
  workspaces,
  timeFormatter,
  actionsFor,
  selectedId,
  wide,
  inspector,
  onSelect,
  onClose
}: Props): React.JSX.Element {
  const [showAvailable, setShowAvailable] = useState(false)
  const [showOccupied, setShowOccupied] = useState(true)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLLabelElement>(null)
  const needle = query.trim().toLowerCase()
  const filtered = workspaces.filter((w) =>
    `${w.occupation?.requirement ?? ''} ${w.definition} ${w.id}`.toLowerCase().includes(needle)
  )
  const { current, occupied, available } = workspaceGroups(filtered)

  function row(w: WorkspaceSnapshotItem): React.JSX.Element {
    const actions = actionsFor(w)
    const { service, busy } = actions
    const name = workspaceDisplayName(w)
    const viewing = selectedId === w.id
    const trigger = (
      <PluginButton
        variant="ghost"
        className="workspace-row-main"
        aria-current={w.active || undefined}
        title={w.occupation?.requirement ?? w.id}
        aria-label={`${name}，查看详情`}
        onClick={wide ? undefined : () => onSelect(w.id)}
      />
    )
    const status = service ? (
      <>
        <span className="workspace-dot" />
        {serviceLabels[service.state]}
      </>
    ) : null
    return (
      <WorkspaceMenu key={w.workspaceRef ?? w.id} actions={actions} mode="row" viewing={viewing}>
        {wide ? (
          <PluginPopover
            trigger={trigger}
            side="right"
            align="center"
            className="workspace-inspector"
            open={viewing && Boolean(inspector)}
            onOpenChange={(open) => {
              if (open) onSelect(w.id)
              else if (viewing) onClose()
            }}
          >
            {viewing ? inspector : null}
          </PluginPopover>
        ) : (
          trigger
        )}
        <div className="workspace-row-info">
          <span className="workspace-list-name">{name}</span>
          <div className="workspace-list-subtitle">
            {w.occupation ? (
              <>
                {busy ? (
                  <span>执行中</span>
                ) : service?.url ? (
                  <a
                    href={service.url}
                    aria-label={`打开 ${name} 的服务地址`}
                    title={service.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-state={service.state}
                  >
                    {status}
                    <ArrowUpRight size={12} />
                  </a>
                ) : service ? (
                  <span data-state={service.state}>{status}</span>
                ) : (
                  <span>{w.definition}</span>
                )}
                <time title="开始占用时间">
                  {workspaceTime(w.occupation.occupiedAt, timeFormatter)}
                </time>
              </>
            ) : (
              <code>{w.id}</code>
            )}
          </div>
        </div>
        <WorkspaceServiceControl actions={actions} compact />
      </WorkspaceMenu>
    )
  }

  function group(
    title: string,
    items: WorkspaceSnapshotItem[],
    show: boolean,
    toggle: () => void
  ): React.JSX.Element | null {
    if (!items.length) return null
    const expanded = Boolean(needle) || show
    return (
      <section>
        <PluginButton
          variant="ghost"
          className="workspace-group-label"
          aria-expanded={expanded}
          aria-disabled={Boolean(needle)}
          onClick={() => {
            if (!needle) toggle()
          }}
        >
          {title}
          <span>{items.length}</span>
          {expanded ? <ChevronDown /> : <ChevronRight />}
        </PluginButton>
        {expanded ? items.map(row) : null}
      </section>
    )
  }
  if (!workspaces.length) return <WorkspaceEmpty />
  return (
    <div
      className="workspace-list"
      onKeyDown={(event) => {
        if (
          event.key === '/' &&
          !event.nativeEvent.isComposing &&
          !event.ctrlKey &&
          !event.metaKey &&
          !(event.target instanceof HTMLInputElement) &&
          event.currentTarget.contains(event.target as Node)
        ) {
          event.preventDefault()
          search.current?.control?.focus()
        }
      }}
    >
      <label ref={search} className="workspace-search">
        <Search size={16} />
        <PluginInput
          type="search"
          aria-label="搜索工作区"
          placeholder="搜索工作区"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {!query ? <kbd>/</kbd> : null}
      </label>
      <PluginScroll
        className="workspace-body"
        viewportClassName="workspace-body-viewport"
        data-workspace-scroll=""
        aria-label="工作区列表"
      >
        <div className="workspace-list-groups">
          {current ? (
            <section>
              <div className="workspace-group-label">
                <Link2 size={14} />
                当前会话
              </div>
              {row(current)}
            </section>
          ) : null}
          {group(
            workspaces.some((w) => w.active) ? '其他占用' : '占用中',
            occupied,
            showOccupied,
            () => setShowOccupied(!showOccupied)
          )}
          {group('可用', available, showAvailable, () => setShowAvailable(!showAvailable))}
          {!filtered.length ? (
            <PluginEmptyState className="workspace-no-results">
              <SearchX size={24} />
              没有匹配的工作区
              <PluginButton
                size="sm"
                onClick={() => {
                  setQuery('')
                  search.current?.control?.focus()
                }}
              >
                清空搜索
              </PluginButton>
            </PluginEmptyState>
          ) : null}
        </div>
      </PluginScroll>
      <div className="workspace-count">
        {needle ? `${filtered.length} / ` : '共 '}
        {workspaces.length} 个工作区
      </div>
    </div>
  )
}
