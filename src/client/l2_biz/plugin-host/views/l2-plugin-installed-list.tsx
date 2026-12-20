'use client'

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CheckIcon,
  CircleCheckIcon,
  ListChecksIcon,
  ListFilterIcon,
  MinusIcon,
  SearchIcon,
  SearchXIcon,
  XIcon
} from 'lucide-react'
import styles from './l2-plugin-installed-list.module.css'
import type {
  L2PluginManagementItem,
  L2PluginManagementSnapshot
} from '@common/l2_biz/plugin/l2-plugin-management-contract'
import type { L4PluginBrowserDescriptor } from '@client/l4_foundation/plugin-host/l4-plugin-host-runtime'
import { selectL4LocalizedText } from '@common/l4_foundation/locale/l4-localized-text'
import { L4PluginManagementStatusSchema } from '@common/l4_foundation/plugin/l4-plugin-package'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Checkbox } from '@client/l4_foundation/ui/shadcn/checkbox'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { TabsContent, TabsList, TabsTrigger } from '@client/l4_foundation/ui/shadcn/tabs'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@client/l4_foundation/ui/shadcn/select'
import {
  L2PluginManagementControls,
  L2PluginManagementFeedback,
  type L2PluginManagementControlAction
} from '../l2-plugin-management-controls'
import { pluginDisplayName, pluginRequestKey } from '../l2-use-plugin-management'
import type { PluginUpdateRow } from '../l2-plugin-updates-biz'
import {
  L2PluginStatus,
  L2PluginTile,
  pluginRuntimeStatus,
  pluginSourceLabel
} from './l2-plugin-identity'

type StatusFilter = 'all' | L2PluginManagementItem['status']
interface InstalledListProps {
  tab: string
  updateRows: ReadonlyMap<string, PluginUpdateRow>
  updateProgress: string | null
  onDismissUpdates: () => void
  snapshot: L2PluginManagementSnapshot | null
  descriptors: ReadonlyMap<string, L4PluginBrowserDescriptor>
  loading: boolean
  batchMode: boolean
  disabled: boolean
  requests: ReadonlySet<string>
  errors: Readonly<Record<string, string>>
  browserErrors: ReadonlyMap<string, string>
  selected: ReadonlySet<string>
  onBatchMode: (value: boolean) => void
  onSelect: (keys: string[], selected: boolean) => void
  onBatch: (action: 'update' | 'apply' | 'del', sources: string[]) => void
  onDetail: (source: string) => void
  onAction: (plugin: L2PluginManagementItem, action: L2PluginManagementControlAction) => void
  onRetry: (plugin: L2PluginManagementItem) => void
}

const initialFilter = { query: '', status: 'all' as StatusFilter }

export function L2PluginInstalledList(props: InstalledListProps): React.JSX.Element {
  const { t } = useTranslation('pluginManagement')
  const { locale } = useL4Region()
  const [filters, setFilters] = useState({ installed: initialFilter, updates: initialFilter })
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const dialog = search.current?.closest<HTMLElement>('[role="dialog"]')
    if (!dialog) return
    const focusSearch = (event: KeyboardEvent): void => {
      if (
        event.key !== '/' ||
        event.isComposing ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select'))
      )
        return
      event.preventDefault()
      search.current?.focus()
    }
    dialog.addEventListener('keydown', focusSearch)
    return () => dialog.removeEventListener('keydown', focusSearch)
  }, [props.tab])
  const current = props.tab === 'updates' ? 'updates' : 'installed'
  const filter = filters[current]
  const setFilter = (value: typeof filter): void => {
    setFilters({ ...filters, [current]: value })
  }
  const placeholder = t(current === 'updates' ? 'filterUpdates' : 'filterInstalled')
  const all = props.snapshot?.plugins ?? []
  const updates = all.filter(
    (plugin) =>
      plugin.kind !== 'extension' && (plugin.updateAvailable || props.updateRows.has(plugin.source))
  )
  const failures = [...props.updateRows.values()].filter((row) => row.phase === 'failed').length
  const browserError = (plugin: L2PluginManagementItem): string | null =>
    plugin.pluginName ? (props.browserErrors.get(plugin.pluginName) ?? null) : null
  const busy = (plugin: L2PluginManagementItem): boolean =>
    props.requests.has(pluginRequestKey(plugin.source)) ||
    Boolean(plugin.operation && plugin.operation.phase !== 'failed')
  const matches = (plugin: L2PluginManagementItem, status: StatusFilter): boolean => {
    if (status === 'all') return true
    if (
      status === 'failed' &&
      (props.updateRows.get(plugin.source)?.phase === 'failed' ||
        plugin.operation?.phase === 'failed' ||
        plugin.updateError ||
        props.errors[pluginRequestKey(plugin.source)])
    )
      return true
    return pluginRuntimeStatus(plugin, browserError(plugin)) === status
  }
  const options = (['all', ...L4PluginManagementStatusSchema.options] as const).map((value) => ({
    value,
    label: t(`statusFilter_${value}`)
  }))
  const selected = all.filter((plugin) => props.selected.has(pluginRequestKey(plugin.source)))
  const ready = selected.filter((plugin) => !busy(plugin))
  const removable = ready.filter((plugin) => plugin.kind !== 'extension')
  const selectedUpdates = removable.filter((plugin) => plugin.updateAvailable)
  const batch = (action: 'update' | 'apply' | 'del', plugins: L2PluginManagementItem[]): void => {
    props.onBatch(
      action,
      plugins.map((plugin) => plugin.source)
    )
  }
  const renderList = (view: keyof typeof filters): React.JSX.Element => {
    const { query, status } = filters[view]
    const text = query.trim().toLocaleLowerCase()
    const filtered = Boolean(text || status !== 'all')
    const plugins = (view === 'updates' ? updates : all).filter((plugin) => {
      if (!matches(plugin, status)) return false
      if (!text) return true
      const description = plugin.description
        ? selectL4LocalizedText(plugin.description, locale)
        : ''
      return `${pluginDisplayName(plugin)} ${plugin.source} ${description}`
        .toLocaleLowerCase()
        .includes(text)
    })
    const available = plugins.filter(
      (plugin) => plugin.updateAvailable && !props.updateRows.has(plugin.source) && !busy(plugin)
    )
    const keys = plugins.map((plugin) => pluginRequestKey(plugin.source))
    const checked = keys.filter((key) => props.selected.has(key)).length
    const checkedAll = checked > 0 && checked === keys.length
    return (
      <TabsContent
        key={view}
        value={view}
        keepMounted
        className="flex min-h-0 flex-col data-[hidden]:hidden"
      >
        {props.batchMode ? (
          <div className="mx-4 mt-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-foreground/5 px-3 py-1.5 text-sm @3xl/plugins:mx-6">
            <label className="flex min-h-8 cursor-pointer items-center gap-2">
              <span className="relative flex size-4 shrink-0 items-center justify-center">
                <Checkbox
                  checked={checkedAll}
                  indeterminate={checked > 0 && !checkedAll}
                  className="data-indeterminate:[&_svg]:hidden"
                  disabled={!keys.length}
                  onCheckedChange={(value) => props.onSelect(keys, value)}
                />
                {checked > 0 && !checkedAll ? (
                  <MinusIcon aria-hidden className="pointer-events-none absolute size-3.5" />
                ) : null}
              </span>
              {t(filtered || view === 'updates' ? 'selectFiltered' : 'selectAll')}
            </label>
            <span className="mr-auto text-muted-foreground">
              {t('selectedCount', { count: selected.length })}
            </span>
            {selected.length ? (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={props.disabled || !ready.length}
                  onClick={() => batch('apply', ready)}
                >
                  {t('reloadSelected')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={props.disabled || !selectedUpdates.length}
                  onClick={() => batch('update', selectedUpdates)}
                >
                  {t('updateSelected')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  disabled={props.disabled || !removable.length}
                  onClick={() => batch('del', removable)}
                >
                  {t('removeSelected')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => props.onSelect([...props.selected], false)}
                >
                  {t('clearSelection')}
                </Button>
              </>
            ) : null}
          </div>
        ) : view === 'updates' &&
          (props.updateRows.size > 0 || (filtered && available.length > 0)) ? (
          <div className="mx-4 mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-foreground/5 px-3 py-1.5 @3xl/plugins:mx-6">
            {props.updateRows.size ? (
              <span role="status" className="mr-auto text-muted-foreground tabular-nums">
                {props.updateProgress ??
                  t('updateResult', { done: props.updateRows.size - failures, failed: failures })}
              </span>
            ) : null}
            {!props.updateProgress && !failures && props.updateRows.size ? (
              <Button size="sm" variant="ghost" onClick={props.onDismissUpdates}>
                {t('finishSelection')}
              </Button>
            ) : null}
            {filtered && available.length ? (
              <Button
                className="ml-auto"
                size="sm"
                disabled={props.disabled}
                onClick={() => batch('update', available)}
              >
                {t('updateFiltered', { count: available.length })}
              </Button>
            ) : null}
          </div>
        ) : null}
        <div className="pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 @3xl/plugins:px-6">
          {props.loading && (!props.snapshot || (view === 'updates' && !updates.length)) ? (
            <L4LoadingState>{t('loading')}</L4LoadingState>
          ) : plugins.length ? (
            <div className="divide-y divide-foreground/[0.08]">
              {plugins.map((plugin) => {
                const name = pluginDisplayName(plugin)
                const key = pluginRequestKey(plugin.source)
                const error = browserError(plugin)
                const update = props.updateRows.get(plugin.source)
                const phase = update?.phase
                const version =
                  view === 'updates' && update?.version ? update.version : plugin.version
                const target =
                  phase === 'done' ? plugin.version : (update?.target ?? plugin.availableVersion)
                const state =
                  phase && (view === 'updates' || phase !== 'done') ? (
                    <span
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${phase === 'failed' ? 'text-destructive' : phase === 'done' ? 'text-status-success' : 'text-blue-700 dark:text-blue-300'}`}
                    >
                      {phase === 'done' ? <CheckIcon className="size-3.5" /> : null}
                      {t(`update_${phase}`)}
                    </span>
                  ) : (
                    <L2PluginStatus status={pluginRuntimeStatus(plugin, error)} />
                  )
                const description =
                  plugin.description && selectL4LocalizedText(plugin.description, locale)
                const picked = props.batchMode && props.selected.has(key)
                return (
                  <article
                    key={key}
                    aria-label={name}
                    className={styles.item}
                    data-selected={picked || undefined}
                  >
                    <div className={styles.row}>
                      <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 @max-lg/plugins:gap-2">
                        {props.batchMode ? (
                          <Checkbox
                            className="shrink-0"
                            checked={picked}
                            aria-label={t('selectPlugin', { name })}
                            onCheckedChange={(value) => props.onSelect([key], value)}
                          />
                        ) : null}
                        <Button
                          variant="link"
                          className={`${styles.identity} h-auto shrink justify-start border-0 p-0 font-normal whitespace-normal no-underline hover:no-underline`}
                          aria-label={t('viewDetails', { name })}
                          onClick={() => props.onDetail(plugin.source)}
                        >
                          <L2PluginTile
                            plugin={plugin}
                            descriptor={
                              plugin.pluginName
                                ? props.descriptors.get(plugin.pluginName)
                                : undefined
                            }
                          />
                          <span className={styles.info}>
                            <span className={styles.name}>{name}</span>
                            {version ? (
                              <span className={styles.version} aria-label={t('version')}>
                                v{version}
                                {view === 'updates' && target && target !== version
                                  ? ` → v${target}`
                                  : null}
                              </span>
                            ) : null}
                            <span className={styles.meta}>
                              <span className="shrink-0">{t(pluginSourceLabel(plugin))}</span>
                              {description ? (
                                <span className={styles.description}>{description}</span>
                              ) : null}
                            </span>
                            <span className={styles.compactStatus}>{state}</span>
                          </span>
                        </Button>
                      </div>
                      <span className={styles.status}>{state}</span>
                      {!props.batchMode ? (
                        <L2PluginManagementControls
                          plugin={plugin}
                          displayName={name}
                          disabled={props.disabled}
                          pending={busy(plugin)}
                          showUpdate={!update}
                          onDetail={() => props.onDetail(plugin.source)}
                          onAction={(action) => props.onAction(plugin, action)}
                        />
                      ) : null}
                    </div>
                    <L2PluginManagementFeedback
                      plugin={plugin}
                      browserError={error}
                      compactUpdate={Boolean(update)}
                      requestError={update?.error ?? props.errors[key]}
                      onRetry={() => props.onRetry(plugin)}
                    />
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              {filtered ? (
                <SearchXIcon className="size-6" />
              ) : view === 'updates' ? (
                <CircleCheckIcon className="size-6" />
              ) : null}
              <p>{t(filtered ? 'noMatches' : view === 'updates' ? 'noUpdates' : 'empty')}</p>
              {filtered ? (
                <Button variant="outline" onClick={() => setFilter(initialFilter)}>
                  {t('clearFilters')}
                </Button>
              ) : null}
            </div>
          )}
        </div>
      </TabsContent>
    )
  }
  return (
    <>
      <div className={styles.toolbar}>
        <TabsList variant="line" aria-label={t('title')} className={styles.tabs}>
          <TabsTrigger value="installed">
            {t('installedTab')}
            {props.snapshot ? <span className={styles.count}>{all.length}</span> : null}
          </TabsTrigger>
          <TabsTrigger value="updates" aria-label={t('updatesTab')}>
            {t('updatesTab')}
            {props.snapshot ? (
              <span
                className={`${styles.count} ${updates.length ? 'bg-blue-600/10 text-blue-700 dark:text-blue-300' : ''}`}
              >
                {updates.length}
              </span>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="search">{t('searchPlugins')}</TabsTrigger>
        </TabsList>
        {props.tab !== 'search' ? (
          <div className={styles.filters}>
            <div className="relative min-w-0 flex-1">
              <SearchIcon
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                ref={search}
                value={filter.query}
                onChange={(event) => setFilter({ ...filter, query: event.target.value })}
                placeholder={placeholder}
                aria-label={placeholder}
                className="border-foreground/20 bg-card pr-8 pl-8"
              />
              {filter.query ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground"
                  aria-label={t('clearSearch')}
                  onClick={() => {
                    setFilter({ ...filter, query: '' })
                    search.current?.focus()
                  }}
                >
                  <XIcon />
                </Button>
              ) : (
                <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border px-1 font-sans text-xs text-muted-foreground @max-3xl/plugins:hidden">
                  /
                </kbd>
              )}
            </div>
            <Select
              value={filter.status}
              items={options}
              onValueChange={(value) => {
                if (value) setFilter({ ...filter, status: value })
              }}
            >
              <SelectTrigger
                aria-label={t('filterStatus')}
                className={styles.select}
                data-filtered={filter.status !== 'all' || undefined}
              >
                <ListFilterIcon />
                <SelectValue />
              </SelectTrigger>
              <SelectContent positionerClassName="z-[160]" className="min-w-36" align="end">
                {options.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                    <span className="ml-auto pl-3 text-xs text-muted-foreground tabular-nums">
                      {
                        (current === 'updates' ? updates : all).filter((plugin) =>
                          matches(plugin, value)
                        ).length
                      }
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {all.length ? (
              <>
                <span aria-hidden className="h-4 border-l @max-lg/plugins:hidden" />
                <Button
                  variant="ghost"
                  aria-pressed={props.batchMode}
                  className="px-2"
                  aria-label={t(props.batchMode ? 'finishSelection' : 'batchManage')}
                  title={t(props.batchMode ? 'finishSelection' : 'batchManage')}
                  onClick={() => props.onBatchMode(!props.batchMode)}
                >
                  {props.batchMode ? <CheckIcon /> : <ListChecksIcon />}
                  <span className="@max-lg/plugins:hidden">
                    {t(props.batchMode ? 'finishSelection' : 'batchManage')}
                  </span>
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      {renderList('installed')}
      {renderList('updates')}
    </>
  )
}
