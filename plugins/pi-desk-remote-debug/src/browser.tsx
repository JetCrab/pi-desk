import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import type {
  BrowserApplicationImplementation,
  BrowserApplicationTarget,
  BrowserPluginHost
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginAlert,
  PluginBadge,
  PluginButton,
  PluginEmptyState,
  PluginErrorBoundary,
  PluginHostProvider,
  PluginList,
  PluginListItem,
  PluginScroll,
  PluginSelect,
  PluginSplitView,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import type { RemoteDebugBrowserEvents } from './l4-browser-events.js'
import type { RemoteDebugBrowserTunnels } from './l4-browser-tunnels.js'
import { isActiveRun, readRuns, sendFailureToAi, stopRun } from './l2-browser-biz.js'
import { useCatalog } from './hooks/l2-use-catalog.js'
import { useProfileActions } from './hooks/l2-use-profile-actions.js'
import { useProfileStart } from './hooks/l2-use-profile-start.js'
import { getRemoteDebugRegion, subscribeRemoteDebugRegion } from './browser-time.js'
import { ProfileCard } from './views/l2-profile-card.js'
import { PortConflictDialog } from './views/l2-port-conflict-dialog.js'
import { REMOTE_DEBUG_LAYOUT } from './views/l4-browser-ui.js'

function RemoteDebugApplication({
  target,
  host,
  signal,
  events,
  tunnels
}: {
  target: BrowserApplicationTarget
  host: BrowserPluginHost
  signal: AbortSignal
  events: RemoteDebugBrowserEvents
  tunnels: RemoteDebugBrowserTunnels
}): React.JSX.Element {
  const tunnelSnapshots = useSyncExternalStore(tunnels.subscribe, tunnels.getSnapshot)
  const catalog = useCatalog(host, signal, events)
  const rawState = useSyncExternalStore(
    (listener) => host.globalState.subscribe(listener),
    () => host.globalState.getSnapshot(),
    () => null
  )
  const runs = useMemo(() => readRuns(rawState), [rawState])
  const [selectedCwd, setSelectedCwd] = useState(target.initialContext?.cwd ?? '')
  const { pending, action } = useProfileActions(host, signal)
  const profileStart = useProfileStart(host, signal)
  const [region, setRegion] = useState(() => getRemoteDebugRegion(host))
  useEffect(
    () => subscribeRemoteDebugRegion(host, () => setRegion(getRemoteDebugRegion(host))),
    [host]
  )
  const selectedProject =
    catalog.projects.find((project) => project.cwd === selectedCwd) ??
    catalog.projects.find((project) => project.status === 'ready') ??
    catalog.projects[0] ??
    null
  const selectedRuns = runs
    .filter((run) => run.cwd === selectedProject?.cwd)
    .sort((left, right) => right.startedAt - left.startedAt)
  const navigation = (
    <div className="remote-debug-navigation">
      <PluginList>
        {catalog.projects.map((project) => {
          const activeCount = runs.filter(
            (run) => run.cwd === project.cwd && isActiveRun(run)
          ).length
          return (
            <PluginListItem
              key={project.cwd}
              selected={project.cwd === selectedProject?.cwd}
              onClick={() => setSelectedCwd(project.cwd)}
              data-remote-debug-project={project.cwd}
            >
              <div className="remote-debug-stack">
                <span className="remote-debug-name">{project.label}</span>
                {activeCount ? <PluginBadge tone="info">{activeCount} 运行中</PluginBadge> : null}
              </div>
            </PluginListItem>
          )
        })}
      </PluginList>
    </div>
  )
  return (
    <PluginSurface className="remote-debug-application" data-remote-debug-application="">
      <style>{REMOTE_DEBUG_LAYOUT}</style>
      <PluginSplitView
        className="remote-debug-split"
        navigation={navigation}
        navigationLabel="远程调试项目"
      >
        <div className="remote-debug-heading">
          <h2 className="remote-debug-project-title">{selectedProject?.label ?? '远程调试'}</h2>
          <PluginSelect
            className="remote-debug-mobile-project"
            label="项目"
            size="sm"
            value={selectedProject?.cwd ?? null}
            options={catalog.projects.map((project) => ({
              value: project.cwd,
              label: project.label
            }))}
            onValueChange={(value) => {
              if (value) setSelectedCwd(value)
            }}
          />
          <div className="remote-debug-actions">
            <a
              href="https://pidesk.dev/docs/remote-debug/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: '2rem',
                color: 'var(--muted-foreground)',
                fontSize: '.875rem',
                whiteSpace: 'nowrap',
                textDecoration: 'underline',
                textUnderlineOffset: '.2em'
              }}
            >
              使用说明 ↗
            </a>
            <PluginButton
              size="sm"
              variant="ghost"
              disabled={catalog.loading}
              aria-label="刷新"
              aria-busy={catalog.loading}
              style={{ minWidth: '3rem' }}
              onClick={() => {
                void catalog.refresh()
              }}
            >
              {catalog.loading ? <PluginSpinner /> : '刷新'}
            </PluginButton>
          </div>
        </div>
        {catalog.error ? <PluginAlert tone="error">{catalog.error}</PluginAlert> : null}
        {!catalog.loading && (!selectedProject || selectedProject.status === 'unconfigured') ? (
          <PluginEmptyState>暂无启动项</PluginEmptyState>
        ) : null}
        {selectedProject?.status === 'invalid' ? (
          <PluginAlert tone="error">{selectedProject.error ?? '项目配置无效'}</PluginAlert>
        ) : null}
        {selectedProject?.status === 'ready' ? (
          <PluginScroll
            className="remote-debug-profile-list"
            viewportClassName="remote-debug-profile-viewport"
            aria-label="调试配置"
          >
            {selectedProject.profiles.map((profile) => {
              const profileRuns = selectedRuns.filter((run) => run.profile === profile.name)
              const active = profileRuns.find(isActiveRun) ?? null
              const profileKey = `${selectedProject.cwd}:${profile.name}`
              return (
                <ProfileCard
                  key={profileKey}
                  cwd={selectedProject.cwd}
                  profile={profile}
                  latest={profileRuns[0] ?? null}
                  active={active}
                  pending={pending.get(profileKey) ?? null}
                  host={host}
                  mappingEnabled={host.tunnels !== undefined}
                  tunnel={tunnelSnapshots.get(active?.runId ?? '') ?? null}
                  locale={region.locale}
                  timeZone={region.timeZone}
                  onStart={() => {
                    void action(profileKey, `start:${profileKey}`, () =>
                      profileStart.start(selectedProject.cwd, profile.name)
                    )
                  }}
                  onRestart={(run) => {
                    void action(profileKey, `restart:${profileKey}`, () =>
                      profileStart.restart(run)
                    )
                  }}
                  onStop={(run) => {
                    void action(profileKey, `stop:${run.runId}`, () => stopRun(host, run.runId))
                  }}
                  onSendFailure={(run) => {
                    void action(profileKey, `ai:${run.runId}`, () => sendFailureToAi(host, run))
                  }}
                />
              )
            })}
          </PluginScroll>
        ) : null}
      </PluginSplitView>
      <PortConflictDialog
        confirmation={profileStart.confirmation}
        pending={profileStart.pending}
        error={profileStart.error}
        onConfirm={profileStart.confirm}
        onCancel={profileStart.cancel}
      />
    </PluginSurface>
  )
}

export function createRemoteDebugApplication(
  events: RemoteDebugBrowserEvents,
  getTunnels: () => RemoteDebugBrowserTunnels
): BrowserApplicationImplementation {
  return {
    mount({ container, target, host, signal }): () => void {
      const tunnels = getTunnels()
      const root = createRoot(container)
      root.render(
        <PluginErrorBoundary>
          <PluginHostProvider host={host}>
            <RemoteDebugApplication
              target={target}
              host={host}
              signal={signal}
              events={events}
              tunnels={tunnels}
            />
          </PluginHostProvider>
        </PluginErrorBoundary>
      )
      return (): void => root.unmount()
    }
  }
}
