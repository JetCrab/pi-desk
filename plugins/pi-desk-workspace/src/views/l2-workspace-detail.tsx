import { useId, useMemo } from 'react'
import { PluginButton } from '@jetcrab/pi-desk-sdk/react/base'
import {
  ArrowUpRight,
  Copy,
  ExternalLink,
  Fingerprint,
  Folder,
  MessagesSquare,
  RefreshCw,
  SlidersHorizontal
} from 'lucide-react'
import { workspaceOperations, type WorkspaceDetailTab } from '../l2-workspace-browser-model.js'
import {
  WorkspaceServiceControl,
  serviceLabels,
  type WorkspaceActions
} from './l2-workspace-actions.js'
import { WorkspaceRecords } from './l2-workspace-records.js'

type Props = {
  actions: WorkspaceActions
  formatter: Intl.DateTimeFormat
  tab: WorkspaceDetailTab
  currentSessionId: string
  canPreview: boolean
  onTab: (tab: WorkspaceDetailTab) => void
  onCopy: (target: 'root' | 'url') => void
  onSourceSession: () => void
  onPreview: () => void
}

function ServiceDiagram(): React.JSX.Element {
  const mesh = useId()
  return (
    <svg
      className="workspace-diagram"
      aria-hidden="true"
      viewBox="0 0 254 148"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id={mesh} width="64" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 0l64 36m0-36L0 36" strokeOpacity=".18" strokeWidth=".7" />
        </pattern>
      </defs>
      <rect width="254" height="148" fill={`url(#${mesh})`} stroke="none" />
      <path
        d="M32 126l64-36 32 18 96-54 64 36M64 0l64 36-64 36 32 18m96 18 64 36"
        strokeDasharray="3 3"
        opacity=".55"
      />
      <path d="M60 72h8m-4-4v8m156-22h8m-4-4v8m-4 68h8m-4-4v8" />
      {[92, 72, 52].map((y) => (
        <g key={y} transform={`translate(166 ${y})`} strokeOpacity=".65">
          <path
            className="workspace-layer-edge"
            d="M-54 0v9q0 3 4 5l44 24q6 3 12 0l44-24q4-2 4-5V0Z"
          />
          <path
            className="workspace-layer-face"
            d="M-50-4l44-24q6-3 12 0L50-4q8 4 0 8L6 28q-6 3-12 0L-50 4q-8-4 0-8Z"
          />
          <path d="M0 30v9M-44 11l13 7" />
          <circle cx="39" cy="15" r="1" fill="currentColor" />
          <circle cx="44" cy="12" r="1" fill="currentColor" />
        </g>
      ))}
      <path d="M148 52l18-10 18 10-18 10Z M156 52l10-5.5 10 5.5-10 5.5Z" strokeWidth="1.4" />
    </svg>
  )
}

export function WorkspaceDetail({
  actions,
  formatter,
  tab,
  currentSessionId,
  canPreview,
  onTab,
  onCopy,
  onSourceSession,
  onPreview
}: Props): React.JSX.Element {
  const { workspace: w, commands, service, onRefresh } = actions
  const history = tab === 'records'
  const operations = useMemo(
    () => workspaceOperations(w.occupation?.operations ?? []),
    [w.occupation]
  )
  const source = w.occupation?.sourceSessionId
  const path = w.root
    .split(/(?<=[\\/])/u)
    .map((segment, index) => <span key={index}>{segment}</span>)
  return (
    <div className="workspace-detail">
      {!history ? (
        <>
          {service ? (
            <section className="workspace-service" data-state={service.state} aria-label="服务状态">
              <ServiceDiagram />
              <strong>
                <span className="workspace-dot" />
                {serviceLabels[service.state]}
              </strong>
              {service.url ? (
                <div className="workspace-address">
                  <a href={service.url} target="_blank" rel="noopener noreferrer">
                    {service.url}
                  </a>
                  <PluginButton
                    variant="ghost"
                    className="workspace-icon"
                    aria-label="复制服务地址"
                    title="复制服务地址"
                    onClick={() => onCopy('url')}
                  >
                    <Copy />
                  </PluginButton>
                </div>
              ) : null}
              <div className="workspace-service-actions">
                {service.url ? (
                  <a
                    className="workspace-open"
                    href={service.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink size={14} />
                    打开服务
                  </a>
                ) : null}
                {service.state === 'unknown' && onRefresh ? (
                  <PluginButton
                    variant="primary"
                    disabled={actions.disabled || actions.busy || Boolean(w.issue)}
                    onClick={onRefresh}
                  >
                    <RefreshCw />
                    检查状态
                  </PluginButton>
                ) : null}
                <WorkspaceServiceControl actions={actions} />
              </div>
            </section>
          ) : null}
          <dl className="workspace-facts">
            <dt>
              <Folder />
              工作目录
            </dt>
            <dd className="workspace-root-line">
              {canPreview ? (
                <PluginButton
                  variant="ghost"
                  className="workspace-text-action"
                  title={w.root}
                  aria-label={`查看项目目录：${w.root}`}
                  onClick={onPreview}
                >
                  <code>{path}</code>
                </PluginButton>
              ) : (
                <code title={w.root}>{path}</code>
              )}
              <PluginButton
                variant="ghost"
                className="workspace-icon"
                onClick={() => onCopy('root')}
                aria-label="复制工作目录"
                title="复制工作目录"
              >
                <Copy />
              </PluginButton>
            </dd>
            {source ? (
              <>
                <dt>
                  <MessagesSquare />
                  来源会话
                </dt>
                <dd>
                  {source === currentSessionId ? (
                    '当前会话'
                  ) : (
                    <PluginButton
                      variant="ghost"
                      className="workspace-text-action"
                      onClick={onSourceSession}
                      disabled={actions.disabled}
                      title={source}
                    >
                      打开来源会话
                      <ArrowUpRight />
                    </PluginButton>
                  )}
                </dd>
              </>
            ) : null}
            <dt>
              <SlidersHorizontal />
              配置名称
            </dt>
            <dd>
              <code>{w.definition}</code>
            </dd>
            <dt>
              <Fingerprint />
              工作区标识
            </dt>
            <dd>
              <code>{w.id}</code>
            </dd>
          </dl>
        </>
      ) : null}
      {w.occupation ? (
        <WorkspaceRecords
          operations={operations}
          formatter={formatter}
          commands={commands}
          history={history}
          onHistory={(full) => onTab(full ? 'records' : 'overview')}
        />
      ) : null}
    </div>
  )
}
