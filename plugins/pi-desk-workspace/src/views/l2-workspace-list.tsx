import { useRef, useState } from 'react'
import {
  PluginButton,
  PluginContextMenu,
  PluginContextMenuContent,
  PluginContextMenuItem,
  PluginContextMenuTrigger,
  PluginEmptyState,
  PluginInput,
  PluginSpinner
} from '@jetcrab/pi-desk-sdk/react/base'
import type {
  WorkspaceDefinitionSummary,
  WorkspaceSnapshotItem,
  WorkspaceService
} from '../contract.js'
import {
  commandName,
  workspaceDisplayName,
  workspaceGroups,
  workspaceTime
} from '../l2-workspace-browser-model.js'

type Props = {
  workspaces: WorkspaceSnapshotItem[]
  definitions: WorkspaceDefinitionSummary[]
  services: Record<string, WorkspaceService>
  timeFormatter: Intl.DateTimeFormat
  disabled: boolean
  submissions: readonly { workspaceId: string; error: string | null }[]
  onSelect: (id: string) => void
  onCommand: (w: WorkspaceSnapshotItem, id: string) => void
  onUse: (w: WorkspaceSnapshotItem) => void
}
function WorkspaceRow({
  w,
  definition,
  service,
  formatter,
  busy,
  blocked,
  onSelect,
  onCommand,
  onUse
}: {
  w: WorkspaceSnapshotItem
  definition?: WorkspaceDefinitionSummary
  service?: WorkspaceService
  formatter: Intl.DateTimeFormat
  busy: boolean
  blocked: boolean
} & Pick<Props, 'onSelect' | 'onCommand' | 'onUse'>): React.JSX.Element {
  const trigger = useRef<HTMLDivElement>(null)
  const [serviceOnly, setServiceOnly] = useState(false)
  const name = workspaceDisplayName(w),
    commands = definition?.commands ?? []
  const managed =
    w.status === 'occupied' && ['start', 'stop'].every((id) => commands.some((c) => c.id === id))
  const run = service?.state === 'running' ? 'stop' : service?.state === 'stopped' ? 'start' : null
  const unavailable = (id: string): boolean =>
    blocked ||
    busy ||
    !commands.find((c) => c.id === id)?.from.includes(w.status) ||
    (id === 'start' && service?.state === 'running') ||
    (id === 'stop' && service?.state === 'stopped')
  function menu(origin?: HTMLElement): void {
    const node = origin ?? trigger.current
    if (!node) return
    const rect = node.getBoundingClientRect()
    node.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: rect.right - 32,
        clientY: rect.bottom - 5,
        button: 2
      })
    )
  }
  const url = service?.url
  return (
    <PluginContextMenu>
      <PluginContextMenuTrigger
        ref={trigger}
        className="workspace-row"
        data-workspace-id={w.id}
        data-current={w.active}
        onContextMenu={(e) =>
          setServiceOnly(
            e.target instanceof Element &&
              Boolean(e.target.closest('[data-workspace-service-menu]'))
          )
        }
        onKeyDown={(e) => {
          if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
            e.preventDefault()
            menu()
          }
        }}
      >
        <button
          className="workspace-row-main"
          onClick={() => onSelect(w.id)}
          aria-current={w.active || undefined}
          title={w.occupation?.requirement ?? w.id}
          aria-label={`${name}，查看详情`}
        >
          <span className="workspace-list-name">{name}</span>
          <span className="workspace-list-subtitle">
            {w.occupation ? `${workspaceTime(w.occupation.occupiedAt, formatter)} 占用` : w.id}
          </span>
        </button>
        {busy ? (
          <PluginSpinner />
        ) : (
          <>
            {url ? (
              <a
                className="workspace-icon"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`打开 ${name} 的服务地址`}
                title={url}
              >
                ↗
              </a>
            ) : null}
            {managed ? (
              run ? (
                <button
                  className="workspace-icon"
                  data-service-state={service?.state}
                  title={`${run === 'stop' ? '运行中' : '已停止'} · ${commandName(run)}`}
                  aria-label={`${commandName(run)}：${name}`}
                  disabled={unavailable(run)}
                  onClick={() => onCommand(w, run)}
                >
                  {run === 'start' ? '▷' : '□'}
                </button>
              ) : (
                <button
                  className="workspace-icon"
                  title="状态未知，选择启动或停止"
                  data-workspace-service-menu=""
                  aria-label={`${name} 启停服务`}
                  disabled={blocked}
                  onClick={(e) => menu(e.currentTarget)}
                >
                  启停
                </button>
              )
            ) : null}
          </>
        )}
        <button
          className="workspace-icon workspace-row-menu"
          aria-label={`${name} 的命令菜单`}
          title="工作区命令"
          onClick={() => menu()}
        >
          ⋯
        </button>
      </PluginContextMenuTrigger>
      <PluginContextMenuContent
        className="workspace-context-menu"
        aria-label={`${name} 的命令菜单`}
      >
        {!serviceOnly && url ? (
          <PluginContextMenuItem onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>
            打开服务地址 ↗
          </PluginContextMenuItem>
        ) : null}
        {!serviceOnly && w.workspaceRef ? (
          <PluginContextMenuItem disabled={busy || blocked} onClick={() => onUse(w)}>
            {w.active ? '取消当前使用' : '在当前会话使用'}
          </PluginContextMenuItem>
        ) : null}
        {(['occupied', 'management'] as const).map((group) => (
          <div key={group} className="workspace-menu-group">
            {commands
              .filter(
                (c) =>
                  (!serviceOnly || c.id === 'start' || c.id === 'stop') &&
                  (c.onSuccess === 'occupied') === (group === 'occupied')
              )
              .map((c) => (
                <PluginContextMenuItem
                  key={c.id}
                  disabled={unavailable(c.id)}
                  title={c.description}
                  onClick={() => onCommand(w, c.id)}
                >
                  <span>{commandName(c.id)}</span>
                  {commandName(c.id) !== c.id ? <small>{c.id}</small> : null}
                </PluginContextMenuItem>
              ))}
          </div>
        ))}
      </PluginContextMenuContent>
    </PluginContextMenu>
  )
}
export function WorkspaceList(props: Props): React.JSX.Element {
  const [showAvailable, setShowAvailable] = useState(false)
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const { occupied, available } = workspaceGroups(
    props.workspaces.filter((w) =>
      `${w.occupation?.requirement ?? ''} ${w.definition} ${w.id}`.toLowerCase().includes(needle)
    )
  )
  function rows(items: WorkspaceSnapshotItem[]): React.JSX.Element[] {
    return items.map((w) => (
      <WorkspaceRow
        key={w.workspaceRef ?? w.id}
        w={w}
        definition={props.definitions.find((d) => d.id === w.definition)}
        service={props.services[w.workspaceRef ?? '']}
        formatter={props.timeFormatter}
        busy={Boolean(
          w.occupation?.operations.some((op) => op.result === null) ||
          props.submissions.some((s) => s.workspaceId === w.id && !s.error)
        )}
        blocked={props.disabled || !!w.issue}
        onCommand={props.onCommand}
        onUse={props.onUse}
        onSelect={props.onSelect}
      />
    ))
  }
  if (!props.workspaces.length)
    return <PluginEmptyState density="compact">暂无工作区</PluginEmptyState>
  return (
    <div className="workspace-list-groups">
      <PluginInput
        type="search"
        controlSize="sm"
        aria-label="搜索工作区"
        placeholder="搜索工作区"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="workspace-group-label">占用中 {occupied.length}</div>
      {needle && !occupied.length && !available.length ? (
        <PluginEmptyState density="compact">没有匹配的工作区</PluginEmptyState>
      ) : null}
      {rows(occupied)}
      {available.length > 0 ? (
        <>
          <PluginButton
            size="sm"
            variant="ghost"
            className="workspace-available-toggle"
            disabled={!!needle}
            aria-expanded={showAvailable || !!needle}
            onClick={() => setShowAvailable((v) => !v)}
          >
            可用 {available.length} 个 <span>{showAvailable || needle ? '⌄' : '›'}</span>
          </PluginButton>
          {showAvailable || needle ? rows(available) : null}
        </>
      ) : null}
    </div>
  )
}
