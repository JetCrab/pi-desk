import { useMemo } from 'react'
import { PluginButton } from '@jetcrab/pi-desk-sdk/react/base'
import type {
  WorkspaceSnapshotItem,
  WorkspaceCommandSummary,
  WorkspaceService
} from '../contract.js'
import { workspaceOperations, type WorkspaceDetailTab } from '../l2-workspace-browser-model.js'
import { WorkspaceRecords } from './l2-workspace-records.js'

type Props = {
  workspace: WorkspaceSnapshotItem
  formatter: Intl.DateTimeFormat
  commands: WorkspaceCommandSummary[]
  service?: WorkspaceService
  tab: WorkspaceDetailTab
  disabled: boolean
  currentSessionId: string
  canPreview: boolean
  onTab: (tab: WorkspaceDetailTab) => void
  onCopy: () => void
  onSourceSession: () => void
  onPreview: () => void
  onUse: () => void
}
export function WorkspaceDetail({
  workspace: w,
  formatter,
  commands,
  service,
  tab,
  disabled,
  currentSessionId,
  canPreview,
  onTab,
  onCopy,
  onSourceSession,
  onPreview,
  onUse
}: Props): React.JSX.Element {
  const history = tab === 'records',
    occupation = w.occupation
  const operations = useMemo(() => workspaceOperations(occupation?.operations ?? []), [occupation])
  const source = occupation?.sourceSessionId
  return (
    <div className="workspace-detail">
      <dl hidden={history} className="workspace-facts">
        {service ? (
          <>
            <dt>服务状态</dt>
            <dd>
              {service.state === 'running'
                ? '运行中'
                : service.state === 'stopped'
                  ? '已停止'
                  : '状态未知'}
              {service.url ? (
                <a href={service.url} target="_blank" rel="noopener noreferrer">
                  {service.url} ↗
                </a>
              ) : null}
            </dd>
          </>
        ) : null}
        <dt>工作目录</dt>
        <dd className="workspace-root-line">
          {canPreview ? (
            <button
              type="button"
              className="workspace-text-action"
              title={w.root}
              aria-label={`查看项目目录：${w.root}`}
              onClick={onPreview}
            >
              <bdi>{w.root}</bdi>
            </button>
          ) : (
            <code title={w.root}>
              <bdi>{w.root}</bdi>
            </code>
          )}
          <button
            className="workspace-icon"
            type="button"
            onClick={onCopy}
            aria-label="复制工作目录"
            title="复制工作目录"
          >
            ⧉
          </button>
        </dd>
        {source ? (
          <>
            <dt>来源会话</dt>
            <dd>
              {source === currentSessionId ? (
                '当前会话'
              ) : (
                <button
                  className="workspace-text-action"
                  onClick={onSourceSession}
                  disabled={disabled}
                  title={source}
                >
                  打开来源会话 ↗
                </button>
              )}
            </dd>
          </>
        ) : null}
        <dt>配置名称</dt>
        <dd>
          <code>{w.definition}</code>
        </dd>
        <dt>工作区标识</dt>
        <dd>
          <code>{w.id}</code>
        </dd>
      </dl>
      {occupation ? (
        <WorkspaceRecords
          operations={operations}
          formatter={formatter}
          commands={commands}
          history={history}
          onHistory={(full) => onTab(full ? 'records' : 'overview')}
        />
      ) : null}
      {!history && occupation && !w.active ? (
        <div className="workspace-detail-footer">
          <PluginButton
            variant="secondary"
            size="sm"
            disabled={disabled || !!w.issue}
            onClick={onUse}
          >
            在当前会话使用
          </PluginButton>
        </div>
      ) : null}
    </div>
  )
}
