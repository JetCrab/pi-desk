'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpIcon,
  BlocksIcon,
  ChevronDownIcon,
  GlobeIcon,
  PlusIcon,
  RotateCcwIcon
} from 'lucide-react'
import { useL2PluginUpdates } from './hooks/l2-use-plugin-updates'
import { useTranslation } from 'react-i18next'
import { selectL4LocalizedText } from '@common/l4_foundation/locale/l4-localized-text'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import type { L2PluginCatalogItem } from '@common/l2_biz/plugin/l2-plugin-catalog-contract'
import type {
  L2PluginManagementItem,
  L2PluginManagementSnapshot
} from '@common/l2_biz/plugin/l2-plugin-management-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { Tabs, TabsContent } from '@client/l4_foundation/ui/shadcn/tabs'
import {
  L4AppDialogBody,
  L4AppDialogContent,
  L4AppDialogFooter,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@client/l4_foundation/ui/shadcn/collapsible'
import { CopyTextButton, L2PluginCapabilityDetails } from './l2-plugin-capability-details'
import {
  L2PluginManagementControls,
  L2PluginManagementFeedback
} from './l2-plugin-management-controls'
import type { L2PluginManagementBiz } from './l2-plugin-management-biz'
import {
  pluginDisplayName,
  pluginNpmSpec,
  pluginRequestKey,
  useL2PluginManagement
} from './l2-use-plugin-management'
import { useL2PluginCatalog } from './hooks/l2-use-plugin-catalog'
import { useL2PluginDevAvailability } from './hooks/l2-use-plugin-dev-availability'
import { useL2PluginDownloadSource } from './hooks/l2-use-plugin-download-source'
import { useL2PluginDirectInstall } from './hooks/l2-use-plugin-direct-install'
import { L2PluginDownloadSourceSelector } from './views/l2-plugin-download-source'
import { L2PluginInstalledList } from './views/l2-plugin-installed-list'
import {
  L2PluginStatus,
  L2PluginTile,
  pluginRuntimeStatus,
  pluginSourceLabel
} from './views/l2-plugin-identity'
import { L2PluginCatalogSearch } from './views/l2-plugin-catalog-search'
import { L2PluginCatalogDetailView } from './views/l2-plugin-catalog-detail'
import { L2PluginManagementChannel } from './views/l2-plugin-management-channel'
import { L2PluginDirectInstall } from './views/l2-plugin-direct-install'
import { L2PluginManagementDialog } from './views/l2-plugin-management-dialog'
import { L2PluginReadme } from './views/l2-plugin-readme'

interface L2PluginManagementProps {
  navigationButton: React.ReactNode
  basicMode?: boolean
  snapshot: L2PluginManagementSnapshot | null
  biz: L2PluginManagementBiz
  onSnapshot: (snapshot: L2PluginManagementSnapshot) => void
  onRestartScheduled: () => void
}

export function L2PluginManagement({
  navigationButton,
  basicMode = false,
  snapshot: currentSnapshot,
  biz,
  onSnapshot,
  onRestartScheduled
}: L2PluginManagementProps): React.JSX.Element {
  const { t } = useTranslation('pluginManagement')
  const { locale } = useL4Region()
  const updates = useL2PluginUpdates(biz.updateRun, currentSnapshot, basicMode)
  const { snapshot } = updates
  const [tab, setTab] = useState('installed')
  const [batchMode, setBatchMode] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    if (!snapshot) return
    const valid = new Set(snapshot.plugins.map((plugin) => pluginRequestKey(plugin.source)))
    if (![...selected].some((key) => !valid.has(key))) return
    queueMicrotask(() =>
      setSelected((current) => new Set([...current].filter((key) => valid.has(key))))
    )
  }, [snapshot, selected])
  const [catalogTag, setCatalogTag] = useState('')
  const [catalogVersionExplicit, setCatalogVersionExplicit] = useState(false)
  const management = useL2PluginManagement({
    biz,
    snapshot,
    onSnapshot,
    onRestartScheduled,
    basicMode
  })
  const download = useL2PluginDownloadSource(biz, () => {
    updates.clearHints()
    if (!basicMode) void management.refresh()
  })
  const downloadContext = JSON.stringify(download.settings?.downloadSource ?? null)
  useEffect(() => {
    queueMicrotask(() => {
      setCatalogTag('')
      setCatalogVersionExplicit(false)
    })
  }, [downloadContext])
  const catalog = useL2PluginCatalog(
    biz,
    tab === 'search',
    download.settings?.downloadSource ?? null
  )
  const direct = useL2PluginDirectInstall(
    biz,
    snapshot?.plugins,
    download.settings?.downloadSource ?? null
  )
  const disabled = basicMode || management.requests.has('reload')
  const browserErrors = new Map(
    management.pluginHost.getFailedEntries().map((item) => [item.pluginName, item.error.message])
  )
  const descriptors = new Map(
    management.pluginHost.getRegisteredBrowserDescriptors().map((item) => [item.pluginName, item])
  )
  const descriptorError = management.pluginHost.getEntryListError()
  const selectedPlugin = snapshot?.plugins.find(
    (plugin) =>
      management.detailSource &&
      pluginRequestKey(plugin.source) === pluginRequestKey(management.detailSource)
  )
  const selectedDescriptor = selectedPlugin?.pluginName
    ? descriptors.get(selectedPlugin.pluginName)
    : undefined
  const selectedBrowserError = selectedPlugin?.pluginName
    ? (browserErrors.get(selectedPlugin.pluginName) ?? null)
    : null
  const installedDev = useL2PluginDevAvailability(
    biz,
    selectedPlugin?.source.startsWith('npm:')
      ? (pluginNpmSpec(selectedPlugin.source)?.name ?? null)
      : null,
    undefined,
    JSON.stringify([downloadContext, selectedPlugin?.source])
  )
  const catalogPlugin = catalog.selection
    ? snapshot?.plugins.find(
        (plugin) =>
          plugin.source.startsWith('npm:') &&
          pluginNpmSpec(plugin.source)?.name === catalog.selection?.name
      )
    : undefined
  const catalogKey = catalog.selection ? pluginRequestKey(`npm:${catalog.selection.name}`) : ''
  const directSource = direct.detail
    ? `npm:${direct.detail.name}`
    : direct.spec
      ? `npm:${direct.spec.name}`
      : direct.source.trim()
  const directKey = pluginRequestKey(directSource)
  const directPlugin = snapshot?.plugins.find(
    (plugin) => pluginRequestKey(plugin.source) === directKey
  )
  const busy = (source: string): boolean => {
    const plugin = snapshot?.plugins.find(
      (item) => pluginRequestKey(item.source) === pluginRequestKey(source)
    )
    return (
      management.requests.has(pluginRequestKey(source)) ||
      Boolean(plugin?.operation && plugin.operation.phase !== 'failed')
    )
  }
  const candidates =
    snapshot?.plugins.filter(
      (item) =>
        item.kind === 'package' &&
        item.updateAvailable &&
        !updates.rows.has(item.source) &&
        !busy(item.source)
    ) ?? []
  const failedUpdates =
    snapshot?.plugins.filter(
      (item) => updates.rows.get(item.source)?.phase === 'failed' && !busy(item.source)
    ) ?? []
  const finished = [...updates.rows.values()].filter(
    (item) => item.phase === 'done' || item.phase === 'failed'
  ).length
  const updating = finished < updates.rows.size
  const count = snapshot ? candidates.length : updates.cachedCount
  const retry = failedUpdates.length > 0
  const showUpdates = !basicMode && (updating || retry || count > 0)
  const updateLabel = updating
    ? t('updateProgress', { done: finished, total: updates.rows.size })
    : retry
      ? t('updateRetry', { count: failedUpdates.length })
      : t('updateAll', { count })
  const earlyUpdate = useRef(false)
  const updateAll = (): void => {
    if (!snapshot) {
      earlyUpdate.current = true
      return
    }
    const sources = (retry ? failedUpdates : candidates).map((item) => item.source)
    if (sources.length) void management.executeBatch({ action: 'update', sources })
  }
  useEffect(() => {
    if (!earlyUpdate.current || (!snapshot && !management.errors.list)) return
    earlyUpdate.current = false
    if (snapshot && !disabled && !updating && !retry) updateAll()
  })
  const affectedSources =
    snapshot?.plugins
      .filter(
        (plugin) =>
          plugin.status === 'failed' ||
          plugin.error ||
          plugin.operation?.phase === 'failed' ||
          (plugin.pluginName && browserErrors.has(plugin.pluginName))
      )
      .map((plugin) => plugin.source) ?? []
  const recoverySources = affectedSources.length
    ? affectedSources
    : snapshot?.loadError
      ? snapshot.plugins.map((plugin) => plugin.source)
      : []
  const runtimeErrors = [
    snapshot?.loadError ? selectL4LocalizedText(snapshot.loadError, locale) : null,
    descriptorError,
    management.errors.entries
  ].filter((error, index, all): error is string => Boolean(error) && all.indexOf(error) === index)
  const catalogPending = busy(`npm:${catalog.selection?.name ?? ''}`)
  const directPending = direct.sources.some(busy)
  const directErrors = direct.sources
    .map((source) => {
      const key = pluginRequestKey(source)
      const plugin = snapshot?.plugins.find((item) => pluginRequestKey(item.source) === key)
      const error =
        management.errors[key] ??
        (plugin?.operation?.phase === 'failed' ? plugin.operation.message : null)
      return error ? `${source}: ${error}` : null
    })
    .filter(Boolean)
    .join('\n')
  const detailOpen = Boolean(management.detailSource || catalog.selection)
  const closeDetail = (): void => {
    management.closeDetail()
    catalog.closeDetail()
  }
  const catalogTarget = (item: L2PluginCatalogItem): L2PluginCatalogItem => {
    const installed = snapshot?.plugins.find(
      (plugin) => pluginNpmSpec(plugin.source)?.name === item.name
    )
    return { ...item, version: installed?.updateTag ?? 'latest' }
  }
  const openCatalog = (item: L2PluginCatalogItem): void => {
    management.closeDetail()
    setCatalogTag('')
    setCatalogVersionExplicit(false)
    catalog.openDetail(catalogTarget(item))
  }
  const openInstalled = (source: string): void => {
    catalog.closeDetail()
    management.openDetail(source)
  }
  const installCatalogItem = (item: L2PluginCatalogItem): void => {
    void catalog.prepareInstall(catalogTarget(item), (detail) =>
      management.requestInstall({ source: `npm:${detail.name}`, registry: detail.registry }, detail)
    )
  }
  const selectSources = (keys: string[], checked: boolean): void => {
    setSelected((current) => {
      const next = new Set(current)
      keys.forEach((key) => {
        if (checked) next.add(key)
        else next.delete(key)
      })
      return next
    })
  }
  const operationMessage = (phase?: string): string | null => (phase ? t(`phase_${phase}`) : null)
  const retryPlugin = (plugin: L2PluginManagementItem): void => {
    if (updates.rows.get(plugin.source)?.phase === 'failed') {
      management.handleControlAction(plugin, 'update')
    } else if (plugin.operation?.phase === 'failed') {
      const action = plugin.operation.action
      if (action === 'add') {
        closeDetail()
        direct.setOpen(true)
        direct.changeSource(plugin.source)
        setTab('installed')
      } else if (action === 'apply') management.handleControlAction(plugin, 'reload')
      else if (action === 'del') management.handleControlAction(plugin, 'remove')
      else management.handleControlAction(plugin, action)
    } else if (plugin.updateError && !plugin.error && plugin.status !== 'failed') {
      void management.refresh([plugin.source])
    } else management.handleControlAction(plugin, 'reload')
  }
  const reinstall = (): void => {
    if (!selectedPlugin?.version) return
    const spec = pluginNpmSpec(selectedPlugin.source)
    if (!spec) return
    closeDetail()
    setTab('installed')
    direct.changeSource(`npm:${spec.name}@${selectedPlugin.version}`)
    direct.setOverride('default')
    direct.setRegistry('')
    direct.setOpen(true)
  }
  const enabledCount = snapshot?.plugins.filter((plugin) => plugin.status !== 'disabled').length
  const loadedCount = snapshot?.plugins.filter(
    (plugin) =>
      pluginRuntimeStatus(
        plugin,
        plugin.pluginName ? browserErrors.get(plugin.pluginName) : null
      ) === 'ready'
  ).length
  // 确认框必须属于当前弹窗，否则同级关闭时会重置设置页的嵌套计数。
  const confirmation = (
    <L2PluginManagementDialog
      confirmation={management.confirmation}
      onClose={() => management.setConfirmation(null)}
      onConfirm={(action) => void management.execute(action)}
    />
  )
  const downloadSource = (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            className="-ml-2 min-w-0 gap-1.5 text-[0.8125rem] text-muted-foreground"
          />
        }
      >
        <GlobeIcon />
        <span className="@max-xs/plugins:sr-only">{t('downloadSource')}</span>
        <span aria-busy={download.loading} className="inline-grid text-left">
          <span className="invisible col-start-1 row-start-1" aria-hidden="true">
            {t('download_domestic')}
          </span>
          <span className="invisible col-start-1 row-start-1" aria-hidden="true">
            {t('download_auto')}
          </span>
          <span className="col-start-1 row-start-1">
            {download.settings ? t(`download_${download.settings.downloadSource.mode}`) : '—'}
          </span>
        </span>
        <ChevronDownIcon className="size-4" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        positionerClassName="z-[150]"
        className="w-80 max-w-[calc(100vw-2rem)]"
      >
        <L2PluginDownloadSourceSelector
          id="plugin-default-download"
          mode={download.mode}
          registry={download.registry}
          savedRegistry={
            download.settings?.downloadSource.mode === 'custom'
              ? download.settings.downloadSource.registry
              : undefined
          }
          recommendedRegistry={download.settings?.recommendedRegistry}
          loading={download.loading}
          saving={download.saving}
          error={download.error}
          onMode={(mode) => {
            if (mode !== 'default') download.changeMode(mode)
          }}
          onRegistry={download.setRegistry}
          onSave={() => void download.save()}
          onRetry={() => void download.retry()}
        />
      </PopoverContent>
    </Popover>
  )
  return (
    <div className="@container/plugins flex h-full min-h-0 min-w-0 flex-col overflow-y-auto">
      <header className="shrink-0 space-y-3 p-4 @3xl/plugins:px-6 @3xl/plugins:pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pr-10 @3xl/plugins:pr-9">
          <div className="flex items-center gap-2">
            {navigationButton}
            <h2 className="flex items-center gap-2 text-lg font-semibold @lg/plugins:text-xl">
              <BlocksIcon aria-hidden className="hidden size-[1.375rem] md:block" />
              {t('title')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showUpdates ? (
              <Button
                variant="outline"
                className="tabular-nums aria-busy:opacity-100 @max-lg/plugins:gap-1 @max-lg/plugins:px-1.5"
                disabled={disabled || updating}
                aria-busy={updating}
                aria-label={updateLabel}
                title={updateLabel}
                onClick={updateAll}
              >
                {updating ? (
                  <L4LoadingSpinner aria-hidden="true" />
                ) : retry ? (
                  <RotateCcwIcon />
                ) : (
                  <ArrowUpIcon />
                )}
                {updateLabel}
              </Button>
            ) : null}
            <Button
              disabled={disabled}
              aria-label={t('directInstall')}
              title={t('directInstall')}
              className={
                showUpdates
                  ? '@max-lg/plugins:size-8 @max-lg/plugins:p-0'
                  : '@max-[22rem]/plugins:size-8 @max-[22rem]/plugins:p-0'
              }
              onClick={() => direct.setOpen(true)}
            >
              <PlusIcon aria-hidden />
              <span
                className={showUpdates ? '@max-lg/plugins:hidden' : '@max-[22rem]/plugins:hidden'}
              >
                {t('directInstall')}
              </span>
            </Button>
            {basicMode || snapshot?.restartRequired ? (
              <Button
                size="sm"
                variant="outline"
                disabled={management.requests.has('reload')}
                onClick={() =>
                  management.setConfirmation({
                    kind: 'reload',
                    mode: basicMode ? 'normal' : undefined
                  })
                }
              >
                {t(basicMode ? 'restartNormal' : 'restartApply')}
              </Button>
            ) : null}
          </div>
        </div>
        {basicMode ? (
          <p role="status" className="rounded-lg bg-muted p-3 text-sm">
            {t('basicModeNotice')}
          </p>
        ) : null}
        {snapshot?.restartRequired ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('pendingRestart')}
          </p>
        ) : null}
        {runtimeErrors.length ? (
          <div role="alert" className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-destructive">
                {t(snapshot?.loadError ? 'loadFailedSummary' : 'viewFailed')}
              </p>
              <Button
                size="sm"
                variant="outline"
                disabled={
                  management.requests.has('entries') ||
                  (recoverySources.length > 0 && (disabled || recoverySources.every(busy)))
                }
                onClick={() => {
                  if (recoverySources.length)
                    void management.executeBatch({ action: 'apply', sources: recoverySources })
                  else void management.refreshEntries()
                }}
              >
                {t(recoverySources.length ? 'reloadAffected' : 'reloadOne')}
              </Button>
            </div>
            <Collapsible>
              <CollapsibleTrigger className="group flex min-h-8 items-center gap-2 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t('errorDetails')}
                <ChevronDownIcon className="size-4 transition-transform group-aria-expanded:rotate-180" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="pi-desk-chat-scrollbar max-h-40 overflow-y-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {runtimeErrors.join('\n\n')}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          </div>
        ) : null}
        {management.errors.reload ? (
          <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">
            {management.errors.reload}
          </p>
        ) : null}
        {management.errors.list ? (
          <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">
            {management.errors.list}
          </p>
        ) : null}
      </header>
      <L2PluginDirectInstall
        open={direct.open}
        dev={direct.dev}
        source={direct.source}
        isNpm={Boolean(direct.spec)}
        multiple={direct.sources.length > 1}
        tag={direct.tag}
        selectedVersion={direct.selectedVersion}
        onTag={direct.setTag}
        detail={direct.detail}
        loading={direct.loading}
        pending={directPending}
        disabled={disabled}
        error={direct.error ?? (directErrors || null)}
        operationMessage={
          directPending
            ? (operationMessage(directPlugin?.operation?.phase) ?? t('submitting'))
            : null
        }
        override={direct.override}
        registry={direct.registry}
        onSource={direct.changeSource}
        onMode={direct.setOverride}
        onRegistry={direct.setRegistry}
        onRead={() => void direct.loadDetail()}
        onVersion={(version) => void direct.loadDetail(version)}
        onInstall={() =>
          void direct.install(management.requestInstall, (items) =>
            management.setConfirmation({ kind: 'batch', input: { action: 'add', items } })
          )
        }
        onClose={() => direct.setOpen(false)}
      >
        {direct.open ? confirmation : null}
      </L2PluginDirectInstall>
      <Tabs
        value={tab}
        onValueChange={(value) => setTab(String(value))}
        className="min-h-52 flex-1 gap-0"
      >
        <L2PluginInstalledList
          tab={tab}
          descriptors={descriptors}
          snapshot={snapshot}
          updateRows={updates.rows}
          updateProgress={updating ? updateLabel : null}
          onDismissUpdates={() => biz.updateRun.clear()}
          loading={management.loading}
          batchMode={batchMode}
          selected={selected}
          onBatchMode={(value) => {
            setBatchMode(value)
            if (!value) setSelected(new Set())
          }}
          onSelect={selectSources}
          onBatch={(action, sources) => {
            if (action === 'del')
              management.setConfirmation({ kind: 'batch', input: { action, sources } })
            else void management.executeBatch({ action, sources })
          }}
          disabled={disabled}
          requests={management.requests}
          errors={management.errors}
          browserErrors={browserErrors}
          onDetail={openInstalled}
          onAction={management.handleControlAction}
          onRetry={retryPlugin}
        />
        <TabsContent
          value="search"
          keepMounted
          className="pi-desk-chat-scrollbar min-h-0 overflow-y-auto p-4 data-[hidden]:hidden sm:p-6"
        >
          <L2PluginCatalogSearch
            query={catalog.query}
            kind={catalog.kind}
            searchSource={catalog.searchSource}
            registry={catalog.registry}
            items={catalog.items}
            loading={catalog.loading}
            error={catalog.error}
            searched={catalog.searched}
            hasMore={catalog.hasMore}
            disabled={disabled}
            snapshot={snapshot}
            requests={management.requests}
            preparing={catalog.preparing}
            errors={management.errors}
            installErrors={catalog.installErrors}
            onQuery={catalog.setQuery}
            onCompositionStart={catalog.beginComposition}
            onCompositionEnd={catalog.endComposition}
            onKind={catalog.setKind}
            onSearchSource={(source) => {
              catalog.setSearchSource(source)
              if (
                source === 'custom' &&
                !catalog.registry &&
                download.settings?.downloadSource.mode === 'custom'
              ) {
                catalog.setRegistry(download.settings.downloadSource.registry)
              }
            }}
            onRegistry={catalog.setRegistry}
            onDetail={openCatalog}
            onInstall={installCatalogItem}
            onUpdate={(source) => void management.execute({ kind: 'update', source })}
            onMore={catalog.loadMore}
            onRetry={catalog.retry}
          />
        </TabsContent>
      </Tabs>
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-t px-4 py-1.5 @3xl/plugins:px-6">
        {downloadSource}
        {snapshot ? (
          <div className="flex gap-2 text-xs text-muted-foreground tabular-nums">
            <span>
              {t('switchesOn')} <b className="font-medium text-foreground">{enabledCount}</b>
            </span>
            <span aria-hidden>·</span>
            <span>
              {t('loaded')} <b className="font-medium text-foreground">{loadedCount}</b>
            </span>
          </div>
        ) : null}
      </footer>
      <L4AppDialogRoot
        open={detailOpen}
        onOpenChange={(open) => {
          if (!open) closeDetail()
        }}
      >
        <L4AppDialogContent className="z-[130] max-w-2xl" backdropClassName="z-[120]">
          <L4AppDialogHeader className="p-5 pr-12 pb-3">
            <L4AppDialogTitle>{t('pluginDetails')}</L4AppDialogTitle>
          </L4AppDialogHeader>
          <L4AppDialogBody>
            <div className="min-w-0 px-5 pb-5">
              {selectedPlugin ? (
                <div className="min-w-0 space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <L2PluginTile plugin={selectedPlugin} descriptor={selectedDescriptor} />
                      <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
                        <h3 className="text-base font-semibold">
                          {pluginDisplayName(selectedPlugin)}
                        </h3>
                        {selectedPlugin.description ? (
                          <p className="text-muted-foreground">
                            {selectL4LocalizedText(selectedPlugin.description, locale)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <L2PluginManagementFeedback
                      plugin={selectedPlugin}
                      onRetry={() => retryPlugin(selectedPlugin)}
                      requestError={
                        updates.rows.get(selectedPlugin.source)?.error ??
                        management.errors[pluginRequestKey(selectedPlugin.source)]
                      }
                      browserError={selectedBrowserError}
                    />
                  </div>
                  <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 border-y py-4 text-sm [overflow-wrap:anywhere] [&_dt]:text-muted-foreground">
                    <dt>{t('runtimeStatus')}</dt>
                    <dd>
                      <L2PluginStatus
                        status={pluginRuntimeStatus(selectedPlugin, selectedBrowserError)}
                      />
                    </dd>
                    {selectedPlugin.version || selectedPlugin.updateAvailable ? (
                      <>
                        <dt>{t('installedVersion')}</dt>
                        <dd className="flex flex-wrap gap-x-3 tabular-nums">
                          {selectedPlugin.version ? `v${selectedPlugin.version}` : t('unknown')}
                          {selectedPlugin.updateAvailable ? (
                            <span className="text-blue-700 dark:text-blue-300">
                              {selectedPlugin.availableVersion
                                ? t('newVersion', { version: selectedPlugin.availableVersion })
                                : t('updateAvailable')}
                            </span>
                          ) : null}
                        </dd>
                      </>
                    ) : null}
                    <dt>{t('sourceType')}</dt>
                    <dd>
                      {t(pluginSourceLabel(selectedPlugin))}
                      {selectedPlugin.updateTag ? ` · ${selectedPlugin.updateTag}` : null}
                    </dd>
                    <dt>{t('source')}</dt>
                    <dd className="flex min-w-0 items-center gap-1">
                      <span className="min-w-0 flex-1 font-mono select-all">
                        {selectedPlugin.source}
                      </span>
                      <CopyTextButton
                        key={selectedPlugin.source}
                        text={selectedPlugin.source}
                        label={t('copyNamed', { name: t('source') })}
                      />
                    </dd>
                  </dl>
                  {selectedPlugin.source.startsWith('npm:') ? (
                    <section className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-2">
                          <p className="text-sm font-medium">{t('installChannel')}</p>
                          <L2PluginManagementChannel
                            value={selectedPlugin.updateTag ?? 'latest'}
                            label={t('installChannel')}
                            dev={installedDev}
                            disabled={disabled || busy(selectedPlugin.source)}
                            onChange={(tag) =>
                              void management.executeBatch({
                                action: 'tag',
                                sources: [selectedPlugin.source],
                                tag
                              })
                            }
                          />
                        </div>
                        {selectedPlugin.version ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={disabled || busy(selectedPlugin.source)}
                            onClick={reinstall}
                          >
                            {t('reinstallVersion', { version: selectedPlugin.version })}
                          </Button>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{t('channelHelp')}</p>
                    </section>
                  ) : null}
                  {management.detail?.readme ? (
                    <L2PluginReadme key={selectedPlugin.source} readme={management.detail.readme} />
                  ) : null}
                  <Collapsible className="border-t pt-2">
                    <CollapsibleTrigger className="group flex min-h-9 w-full items-center justify-between text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {t('capabilityDetails')}
                      <ChevronDownIcon className="size-4 transition-transform group-aria-expanded:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent keepMounted className="hidden data-open:block">
                      <L2PluginCapabilityDetails
                        plugin={selectedPlugin}
                        detail={management.detail}
                        detailLoading={management.detailLoading}
                        detailError={management.detailError}
                        browserContributions={selectedDescriptor?.contributions ?? []}
                      />
                    </CollapsibleContent>
                  </Collapsible>
                  {management.detailError ? (
                    <Collapsible className="space-y-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p role="alert" className="text-destructive">
                          {t('detailFailed')}
                        </p>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy(selectedPlugin.source)}
                          onClick={() => void management.loadDetail(selectedPlugin.source)}
                        >
                          {t('retry')}
                        </Button>
                      </div>
                      <CollapsibleTrigger className="group flex min-h-8 items-center gap-2 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {t('errorDetails')}
                        <ChevronDownIcon className="size-4 transition-transform group-aria-expanded:rotate-180" />
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <pre className="max-h-40 overflow-y-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
                          {management.detailError}
                        </pre>
                      </CollapsibleContent>
                    </Collapsible>
                  ) : null}
                </div>
              ) : catalog.selection ? (
                <>
                  <h3 className="mb-4 text-base font-semibold [overflow-wrap:anywhere]">
                    {catalog.selection.name}
                  </h3>
                  {catalog.detailLoading && !catalog.detail ? (
                    <L4LoadingState>{t('loadingPackage')}</L4LoadingState>
                  ) : null}
                  {catalog.detailError ? (
                    <div role="alert" className="mb-3 space-y-2 text-sm">
                      <p className="text-destructive [overflow-wrap:anywhere]">
                        {catalog.detailError}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void catalog.loadDetail(catalog.selection!)}
                      >
                        {t('retry')}
                      </Button>
                    </div>
                  ) : null}
                  {catalog.detail ? (
                    <L2PluginCatalogDetailView
                      dev={catalog.dev}
                      detail={catalog.detail}
                      disabled={disabled || Boolean(catalog.detailError)}
                      pending={catalogPending || catalog.detailLoading}
                      installed={Boolean(
                        catalogPlugin &&
                        !(
                          catalogPlugin.operation?.action === 'add' &&
                          catalogPlugin.operation.phase === 'failed'
                        )
                      )}
                      installedVersion={catalogPlugin?.version ?? null}
                      updateAvailable={Boolean(catalogPlugin?.updateAvailable)}
                      error={
                        catalog.installErrors[catalog.detail.name] ??
                        management.errors[catalogKey] ??
                        (catalogPlugin?.operation?.phase === 'failed'
                          ? catalogPlugin.operation.message
                          : null)
                      }
                      operationMessage={
                        catalog.detailLoading
                          ? t('loadingPackage')
                          : operationMessage(catalogPlugin?.operation?.phase)
                      }
                      channel={catalogTag}
                      onChannel={(tag) => {
                        if (tag === 'dev' && !catalog.dev.version) return
                        setCatalogTag(tag)
                        setCatalogVersionExplicit(false)
                        void catalog.loadDetail(
                          catalog.selection!,
                          tag || catalogPlugin?.updateTag || 'latest'
                        )
                      }}
                      downloadMode={catalog.downloadMode}
                      downloadRegistry={catalog.downloadRegistry}
                      onDownloadMode={(mode) => {
                        setCatalogTag('')
                        catalog.setDownloadMode(mode)
                      }}
                      onDownloadRegistry={(registry) => {
                        setCatalogTag('')
                        catalog.setDownloadRegistry(registry)
                      }}
                      onVersion={(version) => {
                        setCatalogVersionExplicit(true)
                        void catalog.loadDetail(catalog.selection!, version)
                      }}
                      onInstall={() => {
                        if (catalogTag === 'dev' && !catalog.dev.version) return
                        catalog.installDetail((input, detail) =>
                          management.requestInstall(
                            {
                              ...input,
                              source:
                                catalogVersionExplicit ||
                                catalogPlugin?.version === detail.version ||
                                catalog.downloadMode !== 'default'
                                  ? input.source
                                  : `npm:${detail.name}`,
                              ...(catalogTag ? { tag: catalogTag } : {})
                            },
                            detail
                          )
                        )
                      }}
                      onUpdate={() => {
                        if (catalogPlugin)
                          void management.execute({ kind: 'update', source: catalogPlugin.source })
                      }}
                    />
                  ) : null}
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t('pluginRemoved')}</p>
              )}
            </div>
          </L4AppDialogBody>
          {selectedPlugin ? (
            <L4AppDialogFooter>
              <L2PluginManagementControls
                plugin={selectedPlugin}
                displayName={pluginDisplayName(selectedPlugin)}
                disabled={disabled}
                pending={busy(selectedPlugin.source)}
                onAction={(action) => management.handleControlAction(selectedPlugin, action)}
              />
            </L4AppDialogFooter>
          ) : null}
        </L4AppDialogContent>
        {detailOpen ? confirmation : null}
      </L4AppDialogRoot>
      {!direct.open && !detailOpen ? confirmation : null}
    </div>
  )
}
