import { createRoot } from 'react-dom/client'
import type {
  BrowserPluginHost,
  BrowserSettingsPageImplementation,
  BrowserSettingsPageTarget
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginButton,
  PluginConfirmDialog,
  PluginErrorBoundary,
  PluginLoadingState,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import { tiboText } from './l4-tibo-locale.js'
import { useTiboRegion, useTiboPage, useTiboPost } from './l2-browser-hooks.js'
import { TiboFeedView } from './views/l2-tibo-feed-view.js'
import { TiboSettingsView } from './views/l2-tibo-settings-view.js'
import { TiboForecast, TiboPostRow, type TiboRowProps } from './views/l2-tibo-post-view.js'
import { TiboIcon } from './views/l2-tibo-icon.js'
import { TIBO_STYLES } from './l2-tibo-styles.js'
import type { HostRegion } from '@jetcrab/pi-desk-sdk/settings'
import type { TiboSummary } from './l4-tibo-protocol.js'

let mountId = 0

type ReaderContext = { host: BrowserPluginHost; signal: AbortSignal }

function PostRow({ host, signal, ...row }: ReaderContext & TiboRowProps): React.JSX.Element {
  const detail = useTiboPost(host, row.open ? row.post.id : null, signal, row.region)
  return <TiboPostRow {...row} detail={detail} />
}

function Forecast({
  host,
  signal,
  ...props
}: ReaderContext & {
  post: TiboSummary
  region: HostRegion
  source: string
  onReveal(): void
}): React.JSX.Element {
  const detail = useTiboPost(host, props.post.id, signal, props.region, false)
  return <TiboForecast {...props} detail={detail} />
}

function Settings({
  host,
  target,
  signal
}: {
  host: BrowserPluginHost
  target: BrowserSettingsPageTarget
  signal: AbortSignal
}): React.JSX.Element {
  const state = useTiboPage(host, target, signal)
  const region = useTiboRegion(host)
  const back = tiboText(region, '返回动态', 'Back to posts')
  return (
    <PluginSurface className="tibo-page">
      <style>{TIBO_STYLES}</style>
      <PluginLoadingState
        loading={state.loading && !state.snapshot}
        error={!state.snapshot ? state.error : null}
        onRetry={state.reload}
        loadingLabel={tiboText(region, '正在加载…', 'Loading…')}
        retryLabel={tiboText(region, '重新加载', 'Reload')}
      >
        {state.view === 'settings' || state.view === 'setup' ? (
          <div className="tibo-config">
            <header className="tibo-bar">
              <div className="tibo-inline">
                {state.view === 'settings' ? (
                  <PluginButton
                    variant="ghost"
                    aria-label={back}
                    title={back}
                    disabled={state.saving}
                    onClick={() => void state.showPosts()}
                  >
                    <TiboIcon name="back" />
                  </PluginButton>
                ) : null}
                <h2 className="tibo-page-title">
                  {tiboText(region, '监听设置', 'Monitor settings')}
                </h2>
              </div>
              <a
                className="tibo-note"
                href="https://pidesk.dev/docs/tibo/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {tiboText(region, '使用说明 ↗', 'Usage guide ↗')}
              </a>
            </header>
            <TiboSettingsView state={state} region={region} />
          </div>
        ) : null}
        {state.snapshot && state.view !== 'setup' ? (
          <div hidden={state.view !== 'posts'}>
            <TiboFeedView
              snapshot={state.snapshot}
              region={region}
              error={state.error}
              onRetry={state.reload}
              onSettings={state.showSettings}
              renderForecast={(post, source, onReveal) => (
                <Forecast
                  key={post.id}
                  host={host}
                  signal={signal}
                  post={post}
                  region={region}
                  source={source}
                  onReveal={onReveal}
                />
              )}
              renderRow={(row) => <PostRow host={host} signal={signal} {...row} />}
            />
          </div>
        ) : null}
      </PluginLoadingState>
      <PluginConfirmDialog
        open={state.confirmingLeave}
        title={tiboText(region, '放弃未保存的设置？', 'Discard unsaved settings?')}
        description={tiboText(
          region,
          '离开后将丢弃本次修改。',
          'Your changes will be discarded when you leave.'
        )}
        confirmLabel={tiboText(region, '放弃修改', 'Discard changes')}
        cancelLabel={tiboText(region, '取消', 'Cancel')}
        onConfirm={() => state.confirmLeave(true)}
        onOpenChange={(open) => {
          if (!open) state.confirmLeave(false)
        }}
      />
    </PluginSurface>
  )
}

const implementation: BrowserSettingsPageImplementation = {
  mount({ container, host, target, signal }) {
    const root = createRoot(container, {
      identifierPrefix: `tibo-settings-${++mountId}-`
    })
    root.render(
      <PluginErrorBoundary
        fallback={(error, retry) => (
          <PluginLoadingState
            loading={false}
            error={error}
            onRetry={retry}
            retryLabel={tiboText(host.settings.getSnapshot().region, '重新加载', 'Reload')}
          >
            {null}
          </PluginLoadingState>
        )}
        onError={(error) =>
          host.notify({
            level: 'error',
            title: tiboText(
              host.settings.getSnapshot().region,
              'Tibo 设置渲染失败',
              'Failed to render Tibo settings'
            ),
            description: error.message
          })
        }
      >
        <Settings host={host} target={target} signal={signal} />
      </PluginErrorBoundary>
    )
    return () => root.unmount()
  }
}

export default implementation
