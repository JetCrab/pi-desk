import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CircleHelp, FolderGit2, Link2, RefreshCw, X } from 'lucide-react'
import {
  copyBrowserText,
  type BrowserPluginHost,
  type BrowserSessionSidebarTabImplementation,
  type BrowserSessionSidebarTabTarget
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginActionRow,
  PluginAlert,
  PluginButton,
  PluginConfirmDialog,
  PluginDialog,
  PluginErrorBoundary,
  PluginHostProvider,
  PluginLoadingState,
  PluginPanelHeader,
  PluginScroll,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import type { WorkspaceSnapshotItem } from './contract.js'
import { useWorkspaceBrowserBiz } from './l2-workspace-browser-biz.js'
import {
  commandActionLabel,
  commandImpact,
  commandName,
  workspaceDisplayName,
  workspaceProjectName,
  workspaceTimeFormatter
} from './l2-workspace-browser-model.js'
import { WORKSPACE_STYLES } from './l2-workspace-styles.js'
import { WorkspaceMenu, type WorkspaceActions } from './views/l2-workspace-actions.js'
import { WorkspaceCommand } from './views/l2-workspace-command.js'
import { WorkspaceDetail } from './views/l2-workspace-detail.js'
import { WorkspaceEmpty } from './views/l2-workspace-empty.js'
import { WorkspaceList } from './views/l2-workspace-list.js'

function useWideInspector(container: HTMLElement): boolean {
  const [wide, setWide] = useState(false)
  useLayoutEffect(() => {
    function measure(): void {
      setWide(window.innerWidth - container.getBoundingClientRect().right >= 410)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [container])
  return wide
}

function WorkspaceView({
  container,
  target,
  host,
  signal
}: {
  container: HTMLElement
  target: BrowserSessionSidebarTabTarget
  host: BrowserPluginHost
  signal: AbortSignal
}): React.JSX.Element {
  const biz = useWorkspaceBrowserBiz(target, host, signal)
  const { snapshot, workspace, command, dialog } = biz
  const wide = useWideInspector(container)
  const timeFormatter = useMemo(
    () => workspaceTimeFormatter(host.locale?.getSnapshot().locale ?? 'zh-CN'),
    [host]
  )
  const busy = Boolean(biz.pending)
  const commandMode = Boolean(dialog?.command)
  const confirmation = Boolean(dialog?.command?.confirmation)
  const history = dialog?.tab === 'records'
  const error = biz.error ?? (!biz.connectionReady ? '连接已断开，正在等待重新连接。' : null)
  const errorRef = useRef<HTMLDivElement | null>(null)
  const titleRef = useRef<HTMLSpanElement | null>(null)
  const previousCommandMode = useRef(false)
  useEffect(() => {
    if (biz.error) errorRef.current?.focus()
  }, [biz.error])
  useEffect(() => {
    if (workspace && previousCommandMode.current !== commandMode) titleRef.current?.focus()
    previousCommandMode.current = commandMode
  }, [commandMode, workspace])

  function actionsFor(item: WorkspaceSnapshotItem): WorkspaceActions {
    const definition = snapshot?.definitions.find((d) => d.id === item.definition)
    const commands = definition?.commands ?? []
    const managed =
      item.status === 'occupied' &&
      ['start', 'stop'].every((id) => commands.some((c) => c.id === id))
    return {
      workspace: item,
      commands,
      managed,
      service:
        biz.services[item.workspaceRef ?? ''] ??
        (item.occupation && (definition?.inspectable || managed)
          ? { state: 'unknown' }
          : undefined),
      busy: Boolean(
        item.occupation?.operations.some((op) => op.result === null) ||
        biz.submissions.some((s) => s.workspaceId === item.id && !s.error)
      ),
      disabled: busy || !biz.connectionReady,
      onRefresh: definition?.inspectable && !biz.refreshing ? () => void biz.refresh() : undefined,
      onUse: (w) => void biz.switchActive(w),
      onCommand: biz.openCommand
    }
  }
  const project = workspaceProjectName(target.cwd)
  const actions = workspace ? actionsFor(workspace) : null
  const popover = wide && !commandMode
  const title = (
    <span className="workspace-dialog-heading">
      <span
        ref={titleRef}
        tabIndex={-1}
        className="workspace-dialog-title"
        title={workspace?.occupation?.requirement}
      >
        {commandMode
          ? command
            ? commandName(command.id)
            : '执行命令'
          : history
            ? '活动记录'
            : workspace
              ? (workspace.occupation?.requirement ?? workspaceDisplayName(workspace))
              : '工作区详情'}
      </span>
      {!history && !commandMode && actions ? (
        <WorkspaceMenu actions={actions} mode="commands" />
      ) : null}
      {popover ? (
        <PluginButton
          variant="ghost"
          className="workspace-icon"
          aria-label="关闭详情"
          onClick={biz.closeDetail}
        >
          <X />
        </PluginButton>
      ) : null}
    </span>
  )
  const description = workspace ? (
    <span className="workspace-subtitle workspace-caption">
      {history || commandMode ? (
        workspaceDisplayName(workspace)
      ) : workspace.occupation ? (
        <>
          {workspace.active ? (
            <span>
              <Link2 size={14} />
              当前会话使用中
            </span>
          ) : null}
          <time>{timeFormatter.format(workspace.occupation.occupiedAt)} 开始占用</time>
        </>
      ) : (
        '可用工作区'
      )}
    </span>
  ) : undefined
  const footer = commandMode ? (
    <>
      <PluginButton variant="secondary" disabled={busy} onClick={biz.backToDetail}>
        返回工作区
      </PluginButton>
      <PluginButton
        variant="primary"
        disabled={
          busy ||
          biz.commandRunning ||
          biz.commandSubmitting ||
          !biz.connectionReady ||
          Boolean(workspace?.issue) ||
          biz.commandInvalid
        }
        onClick={biz.executeCommand}
      >
        {busy ? <PluginSpinner /> : null}
        {busy ? '提交中…' : command ? commandActionLabel(command) : '执行'}
      </PluginButton>
    </>
  ) : !history && workspace?.workspaceRef && !workspace.active && actions ? (
    <PluginButton
      variant="primary"
      disabled={actions.disabled || actions.busy || Boolean(workspace.issue)}
      onClick={() => actions.onUse(workspace)}
    >
      <Link2 />
      在当前会话使用
    </PluginButton>
  ) : null

  const content =
    workspace && dialog && actions ? (
      <>
        {error ? (
          <div ref={errorRef} tabIndex={-1} className="workspace-error">
            <PluginAlert tone="error" density="compact">
              {error}
              <PluginActionRow>
                <PluginButton
                  size="sm"
                  variant="secondary"
                  disabled={biz.refreshing || !biz.connectionReady}
                  onClick={() => void biz.refresh()}
                >
                  刷新状态
                </PluginButton>
              </PluginActionRow>
            </PluginAlert>
          </div>
        ) : null}
        {workspace.issue ? (
          <div className="workspace-error">
            <PluginAlert tone="error" density="compact">
              {workspace.issue}
            </PluginAlert>
          </div>
        ) : null}
        {biz.commandInvalid && !busy ? (
          <div className="workspace-error">
            <PluginAlert tone="warning" density="compact">
              工作区或命令状态已变化，请返回重新选择命令。
            </PluginAlert>
          </div>
        ) : null}
        {dialog.command ? (
          command ? (
            <WorkspaceCommand
              key={`${dialog.command.workspaceRef}:${command.id}`}
              workspace={workspace}
              command={command}
              values={dialog.command.values}
              disabled={busy || biz.commandSubmitting || biz.commandRunning || biz.commandInvalid}
              hasError={Boolean(biz.error)}
              onValue={biz.setValue}
            />
          ) : null
        ) : (
          <WorkspaceDetail
            key={workspace.workspaceRef ?? workspace.id}
            actions={actions}
            formatter={timeFormatter}
            tab={dialog.tab}
            currentSessionId={target.source.sessionId}
            canPreview={!busy && Boolean(host.projects?.preview)}
            onTab={biz.selectTab}
            onCopy={(value) => void biz.copyWorkspace(value)}
            onSourceSession={() => void biz.goToSourceSession()}
            onPreview={biz.previewProject}
          />
        )}
      </>
    ) : null

  const inspector =
    popover && workspace ? (
      <>
        <header className="workspace-inspector-header">
          {title}
          {description}
        </header>
        <PluginScroll
          className="workspace-inspector-content"
          viewportClassName="workspace-inspector-viewport"
          aria-label="工作区详情"
        >
          {content}
        </PluginScroll>
        {footer ? <div className="workspace-detail-footer">{footer}</div> : null}
      </>
    ) : null

  return (
    <PluginHostProvider host={host}>
      <style>{WORKSPACE_STYLES}</style>
      <PluginSurface className="workspace-panel" data-workspace-panel="">
        <PluginPanelHeader
          title={<span className="workspace-project-title">隔离工作区</span>}
          description={
            <span className="workspace-project" title={target.cwd}>
              <FolderGit2 size={14} />
              <span>{project}</span>
            </span>
          }
          density="compact"
          actions={
            <>
              <PluginButton
                variant="ghost"
                className="workspace-icon"
                disabled={busy || biz.refreshing || !biz.connectionReady}
                aria-label="刷新"
                title="刷新工作区"
                aria-busy={biz.refreshing}
                onClick={() => void biz.refresh()}
              >
                {biz.refreshing ? <PluginSpinner /> : <RefreshCw />}
              </PluginButton>
              <a
                className="workspace-icon"
                aria-label="使用说明"
                title="使用说明"
                href="https://pidesk.dev/docs/workspace/"
                target="_blank"
                rel="noopener noreferrer"
              >
                <CircleHelp size={16} />
              </a>
            </>
          }
        />
        {snapshot && error && !workspace ? (
          <PluginAlert tone="error" density="compact">
            {error}
          </PluginAlert>
        ) : null}
        <PluginLoadingState
          className={!error ? 'pi-desk-wait' : undefined}
          loading={!snapshot && !error}
          error={!snapshot ? error : null}
          loadingLabel="正在读取工作区…"
          retryLabel="重新读取"
          onRetry={biz.connectionReady ? () => void biz.refresh() : undefined}
        >
          {snapshot ? (
            !snapshot.trusted ? (
              <PluginAlert tone="warning" density="compact">
                当前项目尚未信任，无法使用隔离工作区。
              </PluginAlert>
            ) : snapshot.config.status === 'missing' ? (
              <WorkspaceEmpty onCopyInit={copyBrowserText} />
            ) : snapshot.config.status === 'invalid' ? (
              <PluginAlert tone="error" density="compact">
                {snapshot.config.error ?? '工作区配置无效'}
                <PluginActionRow>
                  <PluginButton
                    size="sm"
                    variant="secondary"
                    onClick={() => target.files.preview('.pi/pi-desk.yaml')}
                  >
                    查看配置
                  </PluginButton>
                </PluginActionRow>
              </PluginAlert>
            ) : (
              <WorkspaceList
                workspaces={snapshot.workspaces}
                timeFormatter={timeFormatter}
                actionsFor={actionsFor}
                selectedId={workspace?.id}
                wide={wide}
                inspector={inspector}
                onSelect={biz.openDetail}
                onClose={biz.closeDetail}
              />
            )
          ) : null}
        </PluginLoadingState>
      </PluginSurface>
      <PluginDialog
        open={workspace !== null && !confirmation && !popover}
        size="md"
        title={title}
        description={description}
        footer={footer}
        onOpenChange={(open) => {
          if (!open) biz.closeDetail()
        }}
      >
        {!popover ? content : null}
      </PluginDialog>
      <PluginConfirmDialog
        open={confirmation && workspace !== null && command !== null}
        title={command ? commandActionLabel(command) : '确认操作'}
        description={workspace ? workspaceDisplayName(workspace) : undefined}
        tone="danger"
        confirmLabel={command?.onSuccess === 'available' ? '确认重置' : '确认删除'}
        pending={busy}
        onOpenChange={(open) => {
          if (!open) biz.cancelConfirm()
        }}
        onConfirm={biz.confirmCommand}
      >
        {workspace && command ? (
          <div className="workspace-confirm">
            <PluginAlert tone="warning" density="compact">
              {commandImpact(command)}
            </PluginAlert>
            <p className="workspace-description">确认后在后台执行，可在任务中心查看进度与日志。</p>
            <details className="workspace-command-context">
              <summary>执行命令与目录</summary>
              <p className="workspace-description">
                {command.id} · {command.description}
              </p>
              <code className="workspace-path">{workspace.root}</code>
            </details>
          </div>
        ) : null}
      </PluginConfirmDialog>
    </PluginHostProvider>
  )
}

const implementation: BrowserSessionSidebarTabImplementation = {
  mount({ container, target, host, signal }) {
    const root = createRoot(container)
    root.render(
      <PluginErrorBoundary>
        <WorkspaceView container={container} target={target} host={host} signal={signal} />
      </PluginErrorBoundary>
    )
    return (): void => root.unmount()
  }
}

export default implementation
