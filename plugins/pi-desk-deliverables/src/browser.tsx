import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  PluginErrorBoundary,
  PluginLoadingState,
  PluginScroll,
  PluginSpinner,
  PluginSurface
} from '@jetcrab/pi-desk-sdk/react/base'
import { DeliverablesEmpty } from './browser-empty.js'
import { DeliverableRow, DeliveryGroup } from './browser-list.js'
import {
  deliverableFileKind,
  deliverableLoadError,
  deliverableNames,
  parseDeliverableBatch,
  subscribeDeliverablePush,
  uniqueReferences,
  type DeliverableLoadError
} from './browser-runtime.js'
import { styles } from './browser-styles.js'
import { createThumbnailReader } from './browser-thumbnail.js'
import type { DeliverableBatch, DeliverableItem, DeliverableListResult } from './contract.js'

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
  return { deliveries, hasMore: value.hasMore === true }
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
  const [batches, setDeliveries] = useState<DeliverableBatch[]>([])
  const deliveries = useMemo(() => uniqueReferences(batches), [batches])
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
  const names = useMemo(() => deliverableNames(deliveries), [deliveries])
  const [latest, ...earlier] = deliveries
  // 新批次可能覆盖同一路径的文件；加载历史或折叠分组时保留缓存。
  const readThumbnail = useMemo(
    () => latest && createThumbnailReader(host.workSessionFiles, target.source, signal),
    [host.workSessionFiles, target.source, signal, latest]
  )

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

  const copyAddress = (address: string): void => {
    void copyBrowserText(address).then((copied) => {
      host.notify(
        copied
          ? { level: 'success', title: '已复制地址', description: address }
          : { level: 'error', title: '复制地址失败' }
      )
    })
  }

  const openItem = (item: DeliverableItem): void => {
    const kind = deliverableFileKind(item)
    if (kind === 'directory') {
      try {
        host.projects.preview(absoluteFileAddress(target.cwd, item.path))
      } catch (cause) {
        console.error('[会话文件] 打开文件夹预览失败', { path: item.path, cause })
        host.notify({
          level: 'error',
          title: '打开文件夹预览失败',
          description: cause instanceof Error ? cause.message : String(cause)
        })
      }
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
  }

  const revealFile = (path: string): void => {
    void target.files.reveal(path).catch((cause: unknown) => {
      host.notify({
        level: 'error',
        title: '打开所在文件夹失败',
        description: cause instanceof Error ? cause.message : String(cause)
      })
    })
  }

  const loadMore = (): void => {
    const cursor = batches.at(-1)?.entryId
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

  const renderBatch = ({ entryId, items }: DeliverableBatch): React.JSX.Element => (
    <div className="deliverables-batch" key={entryId}>
      {items.map((item, index) => {
        const address = absoluteFileAddress(target.cwd, item.path)
        return (
          <DeliverableRow
            key={index}
            item={item}
            id={`${entryId}-${index}`}
            address={address}
            name={item.title === names.get(item.path) ? item.path : names.get(item.path)!}
            readThumbnail={readThumbnail}
            onOpen={() => openItem(item)}
            onCopy={() => copyAddress(address)}
            onReveal={() => revealFile(item.path)}
          />
        )
      })}
    </div>
  )

  return (
    <PluginSurface className="deliverables">
      <style>{styles}</style>
      <PluginScroll
        className="deliverables-body"
        viewportClassName="deliverables-body-viewport"
        aria-label="会话文件列表"
      >
        {error ? (
          <PluginAlert
            tone={error.kind === 'session-unavailable' ? 'info' : 'error'}
            className="deliverables-notice"
          >
            <strong className="deliverables-notice-title">
              {error.kind === 'session-unavailable' ? error.message : '读取会话文件失败'}
            </strong>
            {error.kind === 'session-unavailable' ? (
              <>
                <p>
                  {host.pi.reload
                    ? '如果刚安装或更新插件，请在会话空闲后重载 Pi 配置，让当前会话加载插件。'
                    : '如果刚安装或更新插件，请在会话空闲后，打开输入框的「更多 → 重载 Pi 配置」，再回来重新检查。'}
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
        {latest ? (
          <>
            <DeliveryGroup latest count={latest.items.length}>
              {renderBatch(latest)}
            </DeliveryGroup>
            {earlier.length || hasMore ? (
              <DeliveryGroup
                count={earlier.reduce((count, batch) => count + batch.items.length, 0)}
              >
                {earlier.map(renderBatch)}
                {hasMore && !error ? (
                  <PluginButton
                    className="deliverables-more"
                    variant="ghost"
                    disabled={loadingMore}
                    onClick={loadMore}
                  >
                    {loadingMore ? <PluginSpinner /> : null}
                    {loadingMore ? '加载中…' : '加载更早引用'}
                  </PluginButton>
                ) : null}
              </DeliveryGroup>
            ) : null}
          </>
        ) : loading ? (
          <PluginLoadingState className="pi-desk-wait" loading loadingLabel="正在读取会话文件…">
            {null}
          </PluginLoadingState>
        ) : error ? null : (
          <DeliverablesEmpty />
        )}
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
