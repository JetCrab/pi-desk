'use client'

import { ChevronDownIcon, CircleCheckIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { L2ModelConfig } from '@common/l2_biz/model-settings/l2-model-settings-contract'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import {
  L4AppDialogRoot,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogTitle,
  L4AppDialogFooter,
  L4AppDialogBody
} from '@client/l4_foundation/ui/l4-app-dialog'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList
} from '@client/l4_foundation/ui/shadcn/command'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { useL2ModelCatalog, type ModelCatalogCandidate } from '../hooks/l2-use-model-catalog'
import type { L2ModelSettingsBiz } from '../l2-model-settings-biz'
import { emptyL2Model } from '../hooks/l2-use-model-provider-settings'
import { Field, FixedSelect, formatModelCapacity } from './l2-model-settings-form'
import { L2ModelProviderMark } from './l2-model-provider-mark'

type Catalog = ReturnType<typeof useL2ModelCatalog>
interface CatalogTarget {
  provider: string
  existingIds: string[]
}

const grid =
  'grid grid-cols-1 gap-x-2 gap-y-1 px-3 @[34rem]/catalog:grid-cols-[minmax(0,1fr)_repeat(4,4.125rem)] @[34rem]/catalog:items-center'

function CatalogResults({
  catalog,
  target,
  currentId,
  onPick,
  inline = false
}: {
  catalog: Catalog
  target: CatalogTarget
  currentId?: string
  onPick: (candidate: ModelCatalogCandidate) => void
  inline?: boolean
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const { candidates, loading, failed, hasMore, loadMore, retry } = catalog
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? candidates : candidates.slice(0, 6)
  const columns = [
    t('modelCatalogContext'),
    t('modelCatalogOutput'),
    t('modelCatalogInputPrice'),
    t('modelCatalogOutputPrice')
  ]
  return (
    <div className={cn('@container/catalog flex min-h-0 flex-col', !inline && 'flex-1')}>
      {shown.length > 0 ? (
        <div className="shrink-0 px-2">
          <div
            className={cn(grid, 'min-h-8 items-center border-b py-1 text-xs text-muted-foreground')}
          >
            <span>
              {t('modelCatalogSource')}
              <span className={inline ? '' : '@[34rem]/catalog:hidden'}>
                {' '}
                · {t('modelCatalogUnit')}
              </span>
            </span>
            {columns.map((label) => (
              <span key={label} className="hidden text-right @[34rem]/catalog:block">
                {label}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      <CommandList
        aria-label={t('modelCatalogTitle')}
        className={cn('min-h-0 max-h-none px-2 py-1', !inline && 'flex-1')}
      >
        {shown.map((candidate, index) => {
          const { source, item, equivalentSourceCount } = candidate
          const { cost, contextWindow, maxTokens } = source.defaults
          const added = target.existingIds.includes(source.modelId)
          const tag = added
            ? t('accountModelAdded')
            : source.modelId === currentId
              ? t('modelCatalogCurrent')
              : null
          const stats = [
            formatModelCapacity(contextWindow),
            formatModelCapacity(maxTokens),
            cost ? `$${cost.input}` : '—',
            cost ? `$${cost.output}` : '—'
          ]
          return (
            <CommandItem
              key={candidate.key}
              value={String(index)}
              disabled={added}
              onSelect={() => onPick(candidate)}
              className={cn(
                grid,
                'mb-0.5 rounded-lg py-2.5 data-[disabled=true]:opacity-75 [&>svg]:hidden'
              )}
            >
              <span className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 flex">
                  <L2ModelProviderMark provider={source.provider} />
                </span>
                <span className="grid min-w-0 gap-0.5 wrap-anywhere">
                  <span className="flex flex-wrap items-center gap-x-1.5 font-semibold">
                    {item.name}
                    {tag ? (
                      <span className="rounded bg-secondary px-1.5 text-xs font-normal text-muted-foreground">
                        {tag}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-[0.8125rem] leading-normal text-muted-foreground">
                    {source.modelId}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                    {source.providerName}
                    {source.official ? (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <CircleCheckIcon className="size-3.5" />
                        {t('modelCatalogOfficial')}
                      </span>
                    ) : null}
                    {equivalentSourceCount > 1
                      ? t('sameConfiguration', { count: equivalentSourceCount })
                      : null}
                  </span>
                </span>
              </span>
              <span className="flex flex-wrap gap-x-3 gap-y-1 pl-7 text-xs text-muted-foreground tabular-nums @[34rem]/catalog:contents @[34rem]/catalog:text-sm @[34rem]/catalog:text-foreground">
                {stats.map((value, i) => (
                  <span key={columns[i]} className="wrap-anywhere @[34rem]/catalog:text-right">
                    <span className="@[34rem]/catalog:sr-only">{columns[i]} </span>
                    {value}
                  </span>
                ))}
              </span>
            </CommandItem>
          )
        })}
        {loading ? (
          <div
            className={cn(
              'flex items-center justify-center gap-2 text-muted-foreground',
              inline ? 'min-h-7 text-xs' : 'py-6'
            )}
            role="status"
          >
            <L4LoadingSpinner />
            {t('matchingCatalog')}
          </div>
        ) : failed ? (
          <div className="flex flex-wrap items-center justify-center gap-2 py-6" role="alert">
            {t('catalogSearchFailed')}
            <Button type="button" variant="outline" onClick={retry}>
              {t('retry', { ns: 'common' })}
            </Button>
          </div>
        ) : !shown.length ? (
          <div
            role="status"
            className={cn(
              'flex items-center justify-center gap-2 text-muted-foreground',
              inline ? 'min-h-7 text-xs' : 'flex-col py-8'
            )}
          >
            <SearchIcon className={inline ? 'size-3.5' : 'size-6'} />
            {t('noCatalogMatches')}
          </div>
        ) : null}
        {!loading && !failed && (shown.length < candidates.length || hasMore) ? (
          <CommandItem
            value="more"
            className="justify-center text-muted-foreground [&>svg:last-child]:hidden"
            onSelect={() => {
              if (expanded || candidates.length <= 6) loadMore()
              setExpanded(true)
            }}
          >
            <ChevronDownIcon />
            {shown.length < candidates.length
              ? t('moreConfigurations', { count: candidates.length - shown.length })
              : t('modelCatalogMore')}
          </CommandItem>
        ) : null}
      </CommandList>
    </div>
  )
}

function fromCandidate(candidate: ModelCatalogCandidate, model: L2ModelConfig): L2ModelConfig {
  const { item, source } = candidate
  return { ...model, modelId: source.modelId, name: item.name, ...source.defaults }
}

export function L2ModelCatalogDialog({
  biz,
  targets,
  initialProvider,
  initialQuery = '',
  model,
  onApply,
  onClose
}: {
  biz: L2ModelSettingsBiz
  targets: CatalogTarget[]
  initialProvider: string
  initialQuery?: string
  model?: L2ModelConfig
  onApply: (provider: string, model: L2ModelConfig) => void
  onClose: () => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [provider, setProvider] = useState(initialProvider)
  const [query, setQuery] = useState(initialQuery)
  const [manual, setManual] = useState(false)
  const [name, setName] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const target = targets.find((item) => item.provider === provider)!
  const adding = !model
  const catalog = useL2ModelCatalog(biz, manual ? null : query.trim())
  const modelId = query.trim()
  const duplicate = target.existingIds.includes(modelId)
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <L4AppDialogContent
        initialFocus={search}
        backdropClassName="z-[110]"
        finalFocus
        className={cn(
          'max-w-[43rem] [&>[data-slot=app-dialog-close-button]]:top-3',
          !manual &&
            'h-[39rem] max-sm:top-auto max-sm:bottom-0 max-sm:h-[92%] max-sm:w-full max-sm:translate-y-0 max-sm:rounded-b-none',
          manual && 'max-w-md'
        )}
      >
        <L4AppDialogHeader className="min-h-14 flex-row flex-wrap items-center gap-2 py-3 pr-12 pl-5">
          <L4AppDialogTitle>{adding ? t('modelAdd') : t('modelCatalogTitle')}</L4AppDialogTitle>
          <div className="ml-auto flex min-w-0 items-center gap-2 text-muted-foreground">
            {adding && targets.length > 1 ? (
              <>
                <span className="hidden text-xs sm:block">{t('modelCatalogTarget')}</span>
                <FixedSelect
                  className="w-auto max-w-[min(13rem,70vw)] text-foreground [&_[data-slot=select-value]]:truncate"
                  allowEmpty={false}
                  value={provider}
                  ariaLabel={t('modelCatalogTarget')}
                  onChange={setProvider}
                  options={targets.map(({ provider }) => ({ label: provider, value: provider }))}
                />
              </>
            ) : (
              <>
                <L2ModelProviderMark provider={provider} />
                <span
                  className="max-w-[min(14rem,55vw)] truncate text-[0.8125rem]"
                  title={provider}
                >
                  {provider}
                </span>
              </>
            )}
          </div>
        </L4AppDialogHeader>
        {manual ? (
          <>
            <L4AppDialogBody>
              <div className="grid gap-4 px-5 pb-5">
                <Field label={t('modelId')}>
                  <Input
                    autoFocus
                    maxLength={256}
                    value={query}
                    aria-invalid={duplicate}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {duplicate ? (
                    <span role="alert" className="text-xs text-destructive">
                      {t('modelIdDuplicate')}
                    </span>
                  ) : null}
                </Field>
                <Field label={t('modelName')}>
                  <Input
                    maxLength={256}
                    placeholder={modelId}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
              </div>
            </L4AppDialogBody>
            <L4AppDialogFooter>
              <Button variant="ghost" onClick={() => setManual(false)}>
                {t('modelCatalogSearch')}
              </Button>
              <Button
                disabled={!modelId || duplicate}
                onClick={() =>
                  onApply(provider, { ...emptyL2Model(), modelId, name: name.trim() || modelId })
                }
              >
                {t('presetAdd')}
              </Button>
            </L4AppDialogFooter>
          </>
        ) : (
          <>
            <Command
              label={t('modelCatalogPlaceholder')}
              shouldFilter={false}
              loop
              className="h-auto min-h-0 flex-1 gap-3 rounded-none bg-transparent p-0"
            >
              <div className="relative mx-4 shrink-0 sm:mx-5 [&_[data-slot=command-input-wrapper]]:p-0">
                <CommandInput
                  ref={search}
                  maxLength={256}
                  value={query}
                  onValueChange={setQuery}
                  aria-label={t('modelCatalogPlaceholder')}
                  placeholder={t('modelCatalogPlaceholder')}
                  className="min-h-9 pr-9"
                />
                {query ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1/2 right-1 -translate-y-1/2"
                    aria-label={t('modelSearchClear')}
                    onClick={() => {
                      setQuery('')
                      search.current?.focus()
                    }}
                  >
                    <XIcon />
                  </Button>
                ) : null}
              </div>
              <CatalogResults
                key={query}
                catalog={catalog}
                target={target}
                currentId={model?.modelId}
                onPick={(candidate) =>
                  onApply(provider, fromCandidate(candidate, model ?? emptyL2Model()))
                }
              />
            </Command>
            <L4AppDialogFooter className="min-h-11 items-center justify-between py-2">
              <span className="text-xs text-muted-foreground">
                {!catalog.hasMore && !catalog.loading && !catalog.failed
                  ? t('modelCatalogCount', { count: catalog.candidates.length }) + ' · '
                  : null}
                {t('modelCatalogUnit')}
              </span>
              {adding ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="ml-auto text-muted-foreground"
                  onClick={() => setManual(true)}
                >
                  <PlusIcon />
                  {t('modelCatalogManual')}
                </Button>
              ) : null}
            </L4AppDialogFooter>
          </>
        )}
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}

export function L2ModelCatalogField({
  biz,
  model,
  target,
  onChange,
  onApply
}: {
  biz: L2ModelSettingsBiz
  model: L2ModelConfig
  target: CatalogTarget
  onChange: (id: string) => void
  onApply: (model: L2ModelConfig) => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [query, setQuery] = useState<string | null>(null)
  const [dialogQuery, setDialogQuery] = useState<string | null>(null)
  const catalog = useL2ModelCatalog(biz, query?.trim() ?? null)
  const input = useRef<HTMLInputElement>(null)
  const value = query ?? model.modelId
  const duplicate = target.existingIds.includes(value.trim())
  function commitId(): void {
    if (query !== null) onChange(query)
    setQuery(null)
  }
  function apply(next: L2ModelConfig): void {
    setQuery(null)
    setDialogQuery(null)
    onApply(next)
  }
  return (
    <div className="grid gap-1.5 text-sm">
      <span className="font-medium">{t('modelId')}</span>
      <Command
        label={t('modelId')}
        shouldFilter={false}
        loop
        className="h-auto overflow-visible rounded-none bg-transparent p-0 [&_[data-slot=command-input-wrapper]]:p-0 [&_[data-slot=input-group-addon]]:hidden"
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Escape' && query !== null) {
            event.preventDefault()
            event.stopPropagation()
            setQuery(null)
          }
          if (event.key === 'Enter' && !catalog.candidates.length && query !== null) commitId()
        }}
      >
        <div className="relative">
          <CommandInput
            ref={input}
            value={value}
            maxLength={256}
            onValueChange={setQuery}
            placeholder={t('modelIdSearch')}
            aria-label={t('modelId')}
            aria-autocomplete="list"
            className="min-h-9 pl-2.5! pr-12 @[20rem]/model-editor:pr-36"
          />
          <Popover
            open={query !== null}
            onOpenChange={(_, details) => {
              if (details.reason === 'trigger-press') {
                setDialogQuery(query ?? '')
                setQuery(null)
              } else if (details.reason === 'escape-key') setQuery(null)
              else if (details.event.target !== input.current) commitId()
            }}
          >
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="absolute top-1/2 right-1 -translate-y-1/2 gap-1.5 text-[0.8125rem]"
                  aria-label={t('modelCatalogSearch')}
                  title={t('modelCatalogSearch')}
                >
                  <SearchIcon className="size-3.5" />
                  <span className="hidden @[20rem]/model-editor:inline">
                    {t('modelCatalogSearch')}
                  </span>
                </Button>
              }
            />
            <PopoverContent
              initialFocus={false}
              align="end"
              alignOffset={-4}
              sideOffset={9}
              positionerClassName="z-[120]"
              className="max-h-[min(24rem,var(--available-height))] w-[min(35.5rem,calc(100vw-2rem))] overflow-hidden p-0"
            >
              <CatalogResults
                key={query}
                catalog={catalog}
                inline
                target={target}
                currentId={model.modelId}
                onPick={(candidate) => apply(fromCandidate(candidate, model))}
              />
            </PopoverContent>
          </Popover>
        </div>
      </Command>
      {!value.trim() || duplicate ? (
        <span role="alert" className="text-xs text-destructive">
          {t(duplicate ? 'modelIdDuplicate' : 'modelIdRequired')}
        </span>
      ) : null}
      {dialogQuery !== null ? (
        <L2ModelCatalogDialog
          biz={biz}
          targets={[target]}
          initialProvider={target.provider}
          initialQuery={dialogQuery}
          model={model}
          onApply={(_, next) => apply(next)}
          onClose={() => setDialogQuery(null)}
        />
      ) : null}
    </div>
  )
}
