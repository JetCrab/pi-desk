import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  PluginButton,
  PluginEmptyState,
  PluginInput,
  PluginLogViewer
} from '@jetcrab/pi-desk-sdk/react/base'
import type { WorkspaceCommandSummary, WorkspaceOperation } from '../contract.js'
import {
  operationLabel,
  operationName,
  recordGroups,
  workspaceTime,
  workspaceDuration
} from '../l2-workspace-browser-model.js'

type RowProps = {
  operation: WorkspaceOperation
  time: Intl.DateTimeFormat
  stamp: Intl.DateTimeFormat
  expanded: boolean
  active: boolean
  onToggle: () => void
}
function RecordRow({
  operation: op,
  time,
  stamp,
  expanded,
  active,
  onToggle
}: RowProps): React.JSX.Element {
  const label = operationLabel(op)
  return (
    <div
      className="workspace-operation"
      data-workspace-operation={op.command}
      data-result={op.result ?? 'running'}
    >
      <button
        type="button"
        aria-expanded={expanded}
        className="workspace-record-row"
        onClick={onToggle}
      >
        <time title={workspaceTime(op.startedAt, stamp)}>{time.format(op.startedAt)}</time>
        <span>{operationName(op)}</span>
        <small data-tone={label.tone}>{label.label}</small>
        <span aria-hidden="true">{expanded ? '⌄' : '›'}</span>
      </button>
      {expanded ? (
        <div className="workspace-record-content">
          <span className="workspace-caption">
            {op.command} · {workspaceTime(op.startedAt, stamp)}
            {op.endedAt !== null ? ` · 耗时 ${workspaceDuration(op.endedAt - op.startedAt)}` : ''}
          </span>
          {op.summary ? <p className="workspace-preserve-text">{op.summary}</p> : null}
          {active ? <PluginLogViewer path={op.logPath} /> : null}
        </div>
      ) : null}
    </div>
  )
}
export function WorkspaceRecords({
  operations,
  formatter,
  commands,
  history,
  onHistory
}: {
  operations: WorkspaceOperation[]
  formatter: Intl.DateTimeFormat
  commands: WorkspaceCommandSummary[]
  history: boolean
  onHistory: (value: boolean) => void
}): React.JSX.Element {
  const [query, setQuery] = useState(''),
    [failed, setFailed] = useState(false),
    [opened, setOpened] = useState<string | null>(null)
  const [visited, setVisited] = useState(false)
  const viewport = useRef<HTMLDivElement>(null),
    savedTop = useRef(0),
    enter = useRef<HTMLButtonElement>(null),
    back = useRef<HTMLButtonElement>(null)
  const dates = useMemo(() => {
    const { locale, timeZone } = formatter.resolvedOptions()
    return {
      day: new Intl.DateTimeFormat(locale, {
        timeZone,
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }),
      time: new Intl.DateTimeFormat(locale, {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      })
    }
  }, [formatter])
  const groups = useMemo(
    () => recordGroups(operations, query, failed, dates.day, commands),
    [operations, query, failed, dates, commands]
  )
  const count = Array.from(groups.values()).reduce((n, items) => n + items.length, 0)
  useLayoutEffect(() => {
    if (!visited) return
    if (history) {
      if (viewport.current) viewport.current.scrollTop = savedTop.current
      back.current?.focus({ preventScroll: true })
    } else enter.current?.focus({ preventScroll: true })
  }, [history, visited])
  function row(op: WorkspaceOperation, isHistory: boolean): React.JSX.Element {
    return (
      <RecordRow
        key={op.logPath}
        operation={op}
        stamp={formatter}
        time={dates.time}
        expanded={opened === op.logPath}
        active={history === isHistory}
        onToggle={() => setOpened((v) => (v === op.logPath ? null : op.logPath))}
      />
    )
  }
  function resetPosition(): void {
    if (viewport.current) viewport.current.scrollTop = 0
  }
  return (
    <>
      <section hidden={history} aria-label="近期活动">
        <div className="workspace-records-heading">
          <strong>近期活动</strong>
          {operations.length > 3 ? (
            <button
              ref={enter}
              className="workspace-text-action"
              onClick={() => {
                setVisited(true)
                onHistory(true)
              }}
            >
              查看全部 {operations.length} 条 ›
            </button>
          ) : null}
        </div>
        {operations.slice(0, 3).map((op) => row(op, false))}
        {!operations.length ? (
          <PluginEmptyState density="compact">本次占用暂无活动</PluginEmptyState>
        ) : null}
      </section>
      {visited ? (
        <section hidden={!history} className="workspace-history" aria-label="活动记录">
          <div className="workspace-records-heading">
            <button
              ref={back}
              className="workspace-text-action"
              onClick={() => {
                savedTop.current = viewport.current?.scrollTop ?? 0
                onHistory(false)
              }}
            >
              ‹ 返回详情
            </button>
            <span className="workspace-caption" role="status">
              {count} / {operations.length} 条
            </span>
          </div>
          <div className="workspace-history-tools">
            <PluginInput
              type="search"
              controlSize="sm"
              placeholder="查找命令"
              aria-label="查找命令"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                resetPosition()
              }}
            />
            <PluginButton
              size="sm"
              variant={failed ? 'secondary' : 'ghost'}
              aria-pressed={failed}
              onClick={() => {
                setFailed((v) => !v)
                resetPosition()
              }}
            >
              只看失败
            </PluginButton>
          </div>
          <div
            className="workspace-history-scroll"
            ref={viewport}
            tabIndex={0}
            role="region"
            aria-label="活动记录列表"
          >
            {Array.from(groups, ([day, items]) => (
              <section key={day}>
                <h3>{day}</h3>
                {items.map((op) => row(op, true))}
              </section>
            ))}
            {count === 0 ? (
              <PluginEmptyState density="compact">
                没有匹配的活动记录{' '}
                <PluginButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setQuery('')
                    setFailed(false)
                    resetPosition()
                  }}
                >
                  清除筛选
                </PluginButton>
              </PluginEmptyState>
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  )
}
