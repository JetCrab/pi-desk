import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  copyBrowserText,
  type BrowserPluginHost,
  type BrowserSessionSidebarTabImplementation,
  type BrowserSessionSidebarTabTarget,
  type PluginJsonObject,
  type PluginSource
} from '@jetcrab/pi-desk-sdk/browser'
import {
  PluginActionRow,
  PluginAlert,
  PluginButton,
  PluginContextMenu,
  PluginContextMenuContent,
  PluginContextMenuItem,
  PluginContextMenuTrigger,
  PluginEmptyState,
  PluginErrorBoundary,
  PluginLoadingState,
  PluginScroll,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import {
  deliverableLoadError,
  parseDeliverableBatch,
  subscribeDeliverablePush,
  type DeliverableLoadError
} from './browser-runtime.js'
import type { DeliverableBatch, DeliverableItem, DeliverableListResult } from './contract.js'

const STYLES = `
.deliverables{display:flex;height:100%;min-height:0;flex-direction:column;background:var(--pi-desk-plugin-background,var(--background))}
.deliverables-head{display:grid;gap:.15rem;border-bottom:1px solid var(--pi-desk-plugin-border,var(--border));padding:.7rem .75rem}
.deliverables-title{font-size:.875rem;font-weight:600}.deliverables-muted,.deliverables-path{color:var(--pi-desk-plugin-muted-foreground,var(--muted-foreground));font-size:.75rem;line-height:1.5}
.deliverables-body{min-height:0;flex:1}.deliverables-body-viewport{display:grid;min-height:0;align-content:start;gap:.75rem;padding:.75rem}
.deliverables-batch{display:grid;gap:.25rem;border-bottom:1px solid var(--border);padding-bottom:.5rem}.deliverables-batch:last-child{border-bottom:0}.deliverables-item{display:grid;width:100%;min-height:3.5rem;grid-template-columns:1.5rem minmax(0,1fr);align-items:center;gap:.5rem;border:0;border-radius:.5rem;background:transparent;padding:.5rem;color:inherit;font:inherit;text-align:left;cursor:pointer}
.deliverables-item:hover{background:var(--pi-desk-plugin-muted,var(--muted))}.deliverables-item:focus-visible{outline:2px solid var(--pi-desk-plugin-ring,var(--ring));outline-offset:1px}.deliverables-icon{display:grid;width:1.5rem;height:1.5rem;place-items:center;border-radius:.42rem;background:var(--pi-desk-plugin-muted,var(--muted));color:var(--pi-desk-plugin-muted-foreground,var(--muted-foreground))}.deliverables-icon svg{width:1rem;height:1rem}.deliverables-icon-image,.deliverables-icon-html{background:color-mix(in srgb,var(--pi-desk-plugin-primary,var(--primary)) 14%,transparent);color:var(--pi-desk-plugin-primary,var(--primary))}.deliverables-copy{display:grid;min-width:0;gap:.08rem}.deliverables-name,.deliverables-path{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.deliverables-name{font-size:.875rem;font-weight:500}
.deliverables-more{justify-self:center}
.deliverables-notice{display:grid;gap:.75rem;overflow-wrap:anywhere}.deliverables-notice-title{font-weight:600;color:var(--pi-desk-plugin-foreground,var(--foreground))}.deliverables-notice p{margin:0}

`

type DeliverableFileKind = 'directory' | 'image' | 'html' | 'text'

function absoluteFileAddress(cwd: string, path: string): string {
  if (/^[a-zA-Z]:[\\/]/.test(path) || path.startsWith('\\\\') || path.startsWith('//')) {
    return path.replaceAll('/', '\\')
  }
  if (path.startsWith('/')) return path
  const windowsPath = /^[a-zA-Z]:[\\/]/.test(cwd) || cwd.startsWith('\\\\')
  const separator = windowsPath ? '\\' : '/'
  const normalizedCwd = windowsPath ? cwd.replaceAll('/', '\\') : cwd
  if (path === '.') return normalizedCwd
  const root = normalizedCwd.replace(/[\\/]+$/, '')
  return `${root}${separator}${path.replaceAll('/', separator)}`
}

function isTouchMenuEvent(event: Event): boolean {
  return (
    (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) ||
    (typeof PointerEvent !== 'undefined' &&
      event instanceof PointerEvent &&
      event.pointerType === 'touch')
  )
}

function deliverableFileKind(item: DeliverableItem): DeliverableFileKind {
  if (item.kind === 'directory') return 'directory'
  const extension = item.path.split('/').at(-1)?.split('.').at(-1)?.toLowerCase()
  if (
    extension === 'png' ||
    extension === 'jpg' ||
    extension === 'jpeg' ||
    extension === 'gif' ||
    extension === 'webp'
  ) {
    return 'image'
  }
  return extension === 'html' || extension === 'htm' ? 'html' : 'text'
}

function deliverableFileLabel(kind: DeliverableFileKind): string {
  if (kind === 'directory') return '文件夹'
  if (kind === 'image') return '图片'
  if (kind === 'html') return 'HTML'
  return '文本'
}

function DeliverableFileIcon({ kind }: { kind: DeliverableFileKind }): React.JSX.Element {
  if (kind === 'directory') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
      >
        <path d="M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2Z" />
      </svg>
    )
  }
  if (kind === 'image') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
      >
        <rect height="16" rx="2" width="18" x="3" y="4" />
        <circle cx="8.5" cy="9" r="1.25" />
        <path d="m3 17 5-5 3.5 3.5 2.5-2.5L21 20" />
      </svg>
    )
  }
  if (kind === 'html') {
    return (
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
        viewBox="0 0 24 24"
      >
        <path d="m9 18-6-6 6-6M15 6l6 6-6 6M14 4l-4 16" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </svg>
  )
}

function sameSource(left: PluginSource, right: PluginSource): boolean {
  return (
    left.workId === right.workId &&
    left.sessionId === right.sessionId &&
    left.branchId === right.branchId
  )
}

function parseListResult(value: PluginJsonObject): DeliverableListResult {
  const deliveries = Array.isArray(value.deliveries)
    ? value.deliveries.flatMap((item) => {
        const delivery = parseDeliverableBatch(item)
        return delivery ? [delivery] : []
      })
    : []
  return {
    deliveries,
    hasMore: value.hasMore === true
  }
}

function prependDelivery(
  current: readonly DeliverableBatch[],
  delivery: DeliverableBatch
): DeliverableBatch[] {
  return current.some((item) => item.entryId === delivery.entryId)
    ? [...current]
    : [delivery, ...current]
}

function DeliverablesView({
  target,
  host,
  signal
}: {
  target: BrowserSessionSidebarTabTarget
  host: BrowserPluginHost
  signal: AbortSignal
}): React.JSX.Element {
  const [deliveries, setDeliveries] = useState<DeliverableBatch[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<DeliverableLoadError | null>(null)
  const [reloading, setReloading] = useState(false)
  const [reloadError, setReloadError] = useState<string | null>(null)
  const reloadInFlight = useRef(false)
  const requestEpoch = useRef(0)
  const pendingPushes = useRef<DeliverableBatch[]>([])
  const loadingSnapshot = useRef(true)
  const suppressTouchClickRef = useRef(false)

  const loadSnapshot = useCallback(async (): Promise<void> => {
    if (reloadInFlight.current) return
    const epoch = ++requestEpoch.current
    loadingSnapshot.current = true
    pendingPushes.current = []
    setLoadingMore(false)
    setLoading(true)
    setError(null)
    setReloadError(null)
    try {
      const result = parseListResult(
        await host.piDesk.invokeSession(target.source, 'list', { limit: 20 })
      )
      if (signal.aborted || epoch !== requestEpoch.current) return
      let next = result.deliveries
      for (const delivery of pendingPushes.current) next = prependDelivery(next, delivery)
      setDeliveries(next)
      setHasMore(result.hasMore)
    } catch (cause) {
      if (!signal.aborted && epoch === requestEpoch.current) {
        setError(deliverableLoadError(cause))
      }
    } finally {
      if (!signal.aborted && epoch === requestEpoch.current) {
        loadingSnapshot.current = false
        pendingPushes.current = []
        setLoading(false)
      }
    }
  }, [host, signal, target.source])

  const reloadSession = async (): Promise<void> => {
    const reload = host.pi.reload
    if (!reload || reloadInFlight.current || loadingSnapshot.current || signal.aborted) return
    const epoch = requestEpoch.current
    reloadInFlight.current = true
    setReloading(true)
    setReloadError(null)
    try {
      await reload(target.source.workId)
      if (signal.aborted || epoch !== requestEpoch.current) return
      reloadInFlight.current = false
      setReloading(false)
      await loadSnapshot()
    } catch (cause) {
      if (!signal.aborted && epoch === requestEpoch.current) {
        setReloadError(cause instanceof Error ? cause.message : String(cause))
      }
    } finally {
      reloadInFlight.current = false
      if (!signal.aborted && epoch === requestEpoch.current) setReloading(false)
    }
  }

  useEffect(() => {
    target.setHeaderActions?.([
      {
        label: '刷新交付物',
        icon: {
          type: 'svg',
          content:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 0 1 15.4-6.4L21 7M21 3v4h-4M21 13a9 9 0 0 1-15.4 6.4L3 17M7 17H3v4"/></svg>'
        },
        disabled: loading || reloading,
        busy: loading && deliveries.length > 0 && !reloading,
        onSelect: loadSnapshot
      }
    ])
  }, [deliveries.length, loadSnapshot, loading, reloading, target])

  useEffect(() => {
    let active = true
    const unsubscribePush = subscribeDeliverablePush((event) => {
      if (!active || !sameSource(event.source, target.source)) return
      if (loadingSnapshot.current) {
        if (!pendingPushes.current.some((item) => item.entryId === event.delivery.entryId)) {
          pendingPushes.current.push(event.delivery)
        }
        return
      }
      setDeliveries((current) => prependDelivery(current, event.delivery))
    })
    const unsubscribeConnection = host.connection.subscribe(() => {
      if (host.connection.getSnapshot().status === 'ready') void loadSnapshot()
    })
    queueMicrotask(() => {
      if (active) void loadSnapshot()
    })
    return () => {
      active = false
      requestEpoch.current += 1
      unsubscribeConnection()
      unsubscribePush()
    }
  }, [host, loadSnapshot, target.source])

  const consumeSuppressedTouchClick = (): boolean => {
    if (!suppressTouchClickRef.current) return false
    suppressTouchClickRef.current = false
    return true
  }

  const copyAddress = (path: string): void => {
    suppressTouchClickRef.current = false
    const address = absoluteFileAddress(target.cwd, path)
    void copyBrowserText(address).then((copied) => {
      host.notify(
        copied
          ? { level: 'success', title: '已复制地址', description: address }
          : { level: 'error', title: '复制地址失败' }
      )
    })
  }

  const previewDirectory = (path: string): void => {
    try {
      host.projects.preview(absoluteFileAddress(target.cwd, path))
    } catch (cause) {
      console.error('[交付物] 打开文件夹预览失败', { path, cause })
      host.notify({
        level: 'error',
        title: '打开文件夹预览失败',
        description: cause instanceof Error ? cause.message : String(cause)
      })
    }
  }

  const revealFile = (path: string): void => {
    suppressTouchClickRef.current = false
    void target.files.reveal(path).catch((cause: unknown) => {
      host.notify({
        level: 'error',
        title: '打开所在文件夹失败',
        description: cause instanceof Error ? cause.message : String(cause)
      })
    })
  }

  const loadMore = (): void => {
    const cursor = deliveries.at(-1)?.entryId
    if (!cursor || loadingMore || loadingSnapshot.current || !hasMore) return
    const epoch = requestEpoch.current
    setLoadingMore(true)
    setError(null)
    void host.piDesk
      .invokeSession(target.source, 'list', {
        limit: 20,
        beforeEntryId: cursor
      })
      .then((value) => {
        if (signal.aborted || epoch !== requestEpoch.current) return
        const result = parseListResult(value)
        setDeliveries((current) => {
          const known = new Set(current.map((delivery) => delivery.entryId))
          return [
            ...current,
            ...result.deliveries.filter((delivery) => !known.has(delivery.entryId))
          ]
        })
        setHasMore(result.hasMore)
      })
      .catch((cause: unknown) => {
        if (!signal.aborted && epoch === requestEpoch.current) setError(deliverableLoadError(cause))
      })
      .finally(() => {
        if (!signal.aborted && epoch === requestEpoch.current) setLoadingMore(false)
      })
  }

  return (
    <PluginSurface className="deliverables">
      <style>{STYLES}</style>
      <header className="deliverables-head">
        <PluginActionRow align="between">
          <span className="deliverables-title">交付物</span>
          <a
            href="https://pidesk.dev/docs/deliverables/"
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
        </PluginActionRow>
        <span className="deliverables-muted">当前会话分支 · 最新交付排在最前</span>
      </header>
      <PluginScroll
        className="deliverables-body"
        viewportClassName="deliverables-body-viewport"
        aria-label="交付物列表"
      >
        {error ? (
          <PluginAlert
            tone={error.kind === 'session-unavailable' ? 'info' : 'error'}
            className="deliverables-notice"
          >
            <strong className="deliverables-notice-title">
              {error.kind === 'session-unavailable' ? error.message : '读取交付物失败'}
            </strong>
            {error.kind === 'session-unavailable' ? (
              <>
                <p>
                  {host.pi.reload
                    ? '如果刚安装或更新插件，请在会话空闲后重载 Pi 配置，让当前会话加载插件。'
                    : '如果刚安装或更新插件，请在会话空闲后，打开输入框的「更多 → 重载 Pi 配置」，再回来刷新交付物。'}
                </p>
                <p>重载会保留聊天历史和当前分支，仅刷新页面不会加载会话插件。</p>
              </>
            ) : (
              <p>{error.message}</p>
            )}
            <PluginActionRow>
              {error.kind === 'session-unavailable' && host.pi.reload ? (
                <PluginButton
                  variant="primary"
                  disabled={loading || reloading}
                  onClick={() => void reloadSession()}
                >
                  {reloading ? <PluginSpinner /> : null}
                  {reloading ? '正在重载…' : '重载 Pi 配置'}
                </PluginButton>
              ) : null}
              <PluginButton
                variant="secondary"
                disabled={loading || reloading}
                onClick={() => void loadSnapshot()}
              >
                {error.kind === 'session-unavailable' ? '重新检查' : '重试'}
              </PluginButton>
            </PluginActionRow>
          </PluginAlert>
        ) : null}
        {reloadError ? <PluginAlert tone="error">重载失败：{reloadError}</PluginAlert> : null}
        {loading && deliveries.length === 0 ? (
          <PluginLoadingState className="pi-desk-wait" loading loadingLabel="正在读取交付物…">
            {null}
          </PluginLoadingState>
        ) : deliveries.length === 0 ? (
          error ? null : (
            <PluginEmptyState>当前会话还没有交付物</PluginEmptyState>
          )
        ) : (
          deliveries.map((delivery) => (
            <div className="deliverables-batch" key={delivery.entryId}>
              {delivery.items.map((item, index) => {
                const kind = deliverableFileKind(item)
                const label = deliverableFileLabel(kind)
                return (
                  <PluginContextMenu
                    key={`${delivery.entryId}:${index}`}
                    onOpenChange={(open, details) => {
                      if (open && isTouchMenuEvent(details.event)) {
                        suppressTouchClickRef.current = true
                      } else if (!open) suppressTouchClickRef.current = false
                    }}
                  >
                    <PluginContextMenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label={`打开${label}：${item.title}`}
                          className="deliverables-item"
                          title={`${item.title} · ${item.path}`}
                          onClick={() => {
                            if (consumeSuppressedTouchClick()) return
                            if (kind === 'directory') {
                              previewDirectory(item.path)
                              return
                            }
                            target.files.preview(item.path, {
                              mode: 'standalone',
                              ...(kind === 'image'
                                ? {
                                    imagePaths: deliveries.flatMap((batch) =>
                                      batch.items
                                        .filter((file) => deliverableFileKind(file) === 'image')
                                        .map((file) => file.path)
                                    )
                                  }
                                : {})
                            })
                          }}
                        >
                          <span className={`deliverables-icon deliverables-icon-${kind}`}>
                            <DeliverableFileIcon kind={kind} />
                          </span>
                          <span className="deliverables-copy">
                            <span className="deliverables-name">{item.title}</span>
                            <span className="deliverables-path">{item.path}</span>
                          </span>
                        </button>
                      }
                    />
                    <PluginContextMenuContent>
                      <PluginContextMenuItem
                        data-testid={`deliverable-copy-address-${delivery.entryId}-${index}`}
                        onClick={() => copyAddress(item.path)}
                      >
                        复制地址
                      </PluginContextMenuItem>
                      {kind !== 'directory' ? (
                        <PluginContextMenuItem
                          data-testid={`deliverable-reveal-${delivery.entryId}-${index}`}
                          onClick={() => revealFile(item.path)}
                        >
                          打开所在文件夹
                        </PluginContextMenuItem>
                      ) : null}
                    </PluginContextMenuContent>
                  </PluginContextMenu>
                )
              })}
            </div>
          ))
        )}
        {hasMore && !error ? (
          <PluginButton
            className="deliverables-more"
            variant="secondary"
            disabled={loadingMore}
            onClick={loadMore}
          >
            {loadingMore ? <PluginSpinner /> : null}
            {loadingMore ? '加载中…' : '加载更早交付物'}
          </PluginButton>
        ) : null}
      </PluginScroll>
    </PluginSurface>
  )
}

const implementation: BrowserSessionSidebarTabImplementation = {
  mount({ container, target, host, signal }) {
    const root = createRoot(container)
    root.render(
      <PluginErrorBoundary>
        <DeliverablesView target={target} host={host} signal={signal} />
      </PluginErrorBoundary>
    )
    return (): void => root.unmount()
  }
}

export default implementation
