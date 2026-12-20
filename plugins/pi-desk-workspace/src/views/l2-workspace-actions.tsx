import { useRef, useState, type ReactNode } from 'react'
import {
  PluginButton,
  PluginContextMenu,
  PluginContextMenuContent,
  PluginContextMenuItem,
  PluginContextMenuTrigger,
  PluginSpinner
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  Activity,
  Box,
  ChevronDown,
  Ellipsis,
  ExternalLink,
  FlaskConical,
  GitBranch,
  Link2,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Terminal,
  Trash2,
  Unlink
} from 'lucide-react'
import type {
  WorkspaceCommandSummary,
  WorkspaceService,
  WorkspaceSnapshotItem
} from '../contract.js'
import { commandName, workspaceDisplayName } from '../l2-workspace-browser-model.js'

export const serviceLabels = { running: '运行中', stopped: '已停止', unknown: '状态未知' }

export type WorkspaceActions = {
  workspace: WorkspaceSnapshotItem
  commands: WorkspaceCommandSummary[]
  service?: WorkspaceService
  managed: boolean
  busy: boolean
  disabled: boolean
  onCommand: (item: WorkspaceSnapshotItem, id: string) => void
  onRefresh?: () => void
  onUse: (item: WorkspaceSnapshotItem) => void
}

const commandIcons = new Map(
  Object.entries({
    start: Play,
    stop: Square,
    status: Activity,
    build: Box,
    test: FlaskConical,
    'prepare-branch': GitBranch
  })
)

function unavailable(actions: WorkspaceActions, command: WorkspaceCommandSummary): boolean {
  const { disabled, busy, service, workspace } = actions
  return (
    disabled ||
    Boolean(workspace.issue) ||
    busy ||
    !command.from.includes(workspace.status) ||
    (command.id === 'start' && service?.state === 'running') ||
    (command.id === 'stop' && service?.state === 'stopped')
  )
}

export function WorkspaceServiceControl({
  actions,
  compact = false
}: {
  actions: WorkspaceActions
  compact?: boolean
}): React.JSX.Element | null {
  const { managed, service, commands, workspace, onCommand, busy } = actions
  if (busy) return <PluginSpinner />
  if (!managed) return null
  if (!service || service.state === 'unknown') {
    return <WorkspaceMenu actions={actions} mode="service" compact={compact} />
  }
  const running = service.state === 'running'
  const command = commands.find((c) => c.id === (running ? 'stop' : 'start'))!
  const name = commandName(command.id)
  const Icon = running ? Square : Play
  return (
    <PluginButton
      variant={compact ? 'ghost' : running ? 'secondary' : 'primary'}
      className={compact ? 'workspace-icon' : undefined}
      disabled={unavailable(actions, command)}
      aria-label={compact ? `${name}：${workspaceDisplayName(workspace)}` : name}
      title={name}
      onClick={() => onCommand(workspace, command.id)}
    >
      <Icon />
      {compact ? null : name}
    </PluginButton>
  )
}

export function WorkspaceMenu({
  actions,
  mode,
  children,
  compact,
  viewing
}: {
  actions: WorkspaceActions
  mode: 'row' | 'commands' | 'service'
  children?: ReactNode
  compact?: boolean
  viewing?: boolean
}): React.JSX.Element {
  const trigger = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const { workspace, service, commands, busy, disabled, onUse, onCommand } = actions
  const name = workspaceDisplayName(workspace)
  const row = mode === 'row'
  const serviceOnly = mode === 'service'
  const label = serviceOnly ? `${name} 启停服务` : row ? `${name} 的命令菜单` : '项目命令'
  const Icon = serviceOnly ? SlidersHorizontal : row ? Ellipsis : Terminal
  const url = service?.url
  function showMenu(origin: HTMLElement): void {
    const rect = origin.getBoundingClientRect()
    // 点击、键盘和右键共用宿主菜单，由宿主负责碰撞检测和焦点管理。
    trigger.current?.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: rect.left,
        clientY: rect.bottom,
        button: 2
      })
    )
  }
  return (
    <PluginContextMenu onOpenChange={setOpen}>
      <PluginContextMenuTrigger
        ref={trigger}
        render={row ? <div /> : <span />}
        className={row ? 'workspace-row' : 'workspace-menu-trigger'}
        data-workspace-id={row ? workspace.id : undefined}
        data-current={row ? workspace.active : undefined}
        data-viewing={viewing}
        onKeyDown={(event) => {
          if (!event.currentTarget.contains(event.target as Node)) return
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            event.stopPropagation()
            showMenu(event.currentTarget)
          }
        }}
      >
        {children}
        <PluginButton
          className={row || compact ? 'workspace-icon' : 'workspace-command-trigger'}
          variant={row || compact ? 'ghost' : 'secondary'}
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          title={label}
          disabled={serviceOnly && (busy || disabled || Boolean(workspace.issue))}
          onClick={(event) => showMenu(event.currentTarget)}
        >
          <Icon />
          {row || compact ? null : (
            <>
              <span>{serviceOnly ? '启停服务' : '命令'}</span>
              <ChevronDown />
            </>
          )}
        </PluginButton>
      </PluginContextMenuTrigger>
      <PluginContextMenuContent className="workspace-context-menu" aria-label={label}>
        <div className="workspace-menu-name">{name}</div>
        {!serviceOnly && url ? (
          <PluginContextMenuItem onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}>
            <ExternalLink />
            打开服务地址
          </PluginContextMenuItem>
        ) : null}
        {!serviceOnly && workspace.workspaceRef ? (
          <PluginContextMenuItem
            disabled={disabled || busy || Boolean(workspace.issue)}
            onClick={() => onUse(workspace)}
          >
            {workspace.active ? <Unlink /> : <Link2 />}
            {workspace.active ? '取消当前使用' : '在当前会话使用'}
          </PluginContextMenuItem>
        ) : null}
        {[false, true].map((management) => (
          <div key={String(management)} className="workspace-menu-group">
            {commands
              .filter(
                (command) =>
                  (!serviceOnly || command.id === 'start' || command.id === 'stop') &&
                  (command.onSuccess !== 'occupied') === management
              )
              .map((command) => {
                const CommandIcon =
                  command.onSuccess === 'removed'
                    ? Trash2
                    : command.onSuccess === 'available'
                      ? RotateCcw
                      : (commandIcons.get(command.id) ?? Terminal)
                const text = commandName(command.id)
                return (
                  <PluginContextMenuItem
                    key={command.id}
                    title={command.description}
                    className={command.onSuccess === 'removed' ? 'workspace-remove' : undefined}
                    disabled={unavailable(actions, command)}
                    onClick={() => onCommand(workspace, command.id)}
                  >
                    <CommandIcon />
                    <span>{text}</span>
                    {text !== command.id ? <code>{command.id}</code> : null}
                  </PluginContextMenuItem>
                )
              })}
          </div>
        ))}
      </PluginContextMenuContent>
    </PluginContextMenu>
  )
}
