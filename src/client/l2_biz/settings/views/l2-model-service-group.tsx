'use client'

import { ChevronDownIcon, PlusIcon, StarIcon } from 'lucide-react'
import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { useTranslation } from 'react-i18next'
import type {
  L2AccountModelSelection,
  L2ModelAccount,
  L2ModelPreset,
  L2ModelProviderConfig
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { formatModelCapacity } from './l2-model-settings-form'
import { L2ModelProviderMark } from './l2-model-provider-mark'
import { L2ModelServiceActions } from './l2-model-service-actions'

export function L2ModelServiceGroup({
  providerId,
  custom,
  account,
  accountModels,
  query,
  modelKeys,
  selectedCustomIndex,
  selectedAccountId,
  presets,
  onSelectCustom,
  onSelectAccount,
  onCustomSettings,
  onAddCustom,
  onAddAccount,
  onLogin,
  onLogout,
  onGroupRef,
  onRowRef
}: {
  providerId: string
  custom: L2ModelProviderConfig | undefined
  account: L2ModelAccount | undefined
  accountModels: L2AccountModelSelection[]
  query: string
  modelKeys: string[]
  selectedCustomIndex: number | null
  selectedAccountId: string | null
  presets: L2ModelPreset[]
  onSelectCustom: (index: number) => void
  onSelectAccount: (modelId: string) => void
  onCustomSettings: () => void
  onAddCustom: () => void
  onAddAccount: () => void
  onLogin: () => void
  onLogout: () => void
  onGroupRef: (node: HTMLElement | null) => void
  onRowRef: (key: string, node: HTMLButtonElement | null) => void
}): React.JSX.Element | null {
  const { t } = useTranslation('settings')
  const [collapsed, setCollapsed] = useState(false)
  const [adding, setAdding] = useState(false)
  const name = (custom ? providerId : account?.name) || providerId || t('providerUnnamed')
  const accountEntries = accountModels.filter(
    (ref) => !custom?.models.some((model) => model.modelId === ref.modelId)
  )
  const models = [
    ...(custom?.models ?? []).map((model, index) => ({
      key: modelKeys[index],
      modelId: model.modelId,
      name: model.name,
      model,
      selected: selectedCustomIndex === index,
      select: () => onSelectCustom(index)
    })),
    ...accountEntries.map((ref) => {
      const model = account?.models.find((model) => model.modelId === ref.modelId)
      return {
        key: `account:${providerId}:${ref.modelId}`,
        modelId: ref.modelId,
        name: model?.name ?? ref.modelId,
        model: model ? { ...model, ...ref.overrides } : undefined,
        selected: selectedAccountId === ref.modelId,
        select: () => onSelectAccount(ref.modelId)
      }
    })
  ]
  const search = query.trim().toLocaleLowerCase()
  const matchesService = `${providerId} ${name} ${account?.name ?? ''}`
    .toLocaleLowerCase()
    .includes(search)
  const matching = matchesService
    ? models
    : models.filter((item) => `${item.name} ${item.modelId}`.toLocaleLowerCase().includes(search))
  if (!matchesService && !matching.length) return null
  const hasAccount = Boolean(account) || accountModels.length > 0
  const expanded = !collapsed || Boolean(search)
  const addButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      aria-label={t('modelAddToService', { name })}
      onClick={hasAccount && custom ? undefined : hasAccount ? onAddAccount : onAddCustom}
    >
      <PlusIcon />
    </Button>
  )
  return (
    <section ref={onGroupRef} className="mb-3 last:mb-0">
      <div className="mb-0.5 flex min-h-8 items-center text-foreground">
        <Button
          type="button"
          variant="ghost"
          aria-expanded={expanded}
          aria-label={name}
          title={name}
          className="min-w-0 flex-1 shrink justify-start gap-1.5 px-1.5 font-semibold aria-expanded:bg-transparent aria-expanded:hover:bg-foreground/8 disabled:opacity-100"
          disabled={Boolean(search)}
          onClick={() => setCollapsed(!collapsed)}
        >
          <ChevronDownIcon
            className={cn(
              'size-3.5 text-muted-foreground transition-transform',
              !expanded && '-rotate-90'
            )}
          />
          <L2ModelProviderMark provider={providerId} />
          <span className="truncate">{name}</span>
          {!expanded ? (
            <span className="text-xs font-normal text-muted-foreground">{models.length}</span>
          ) : null}
        </Button>
        {hasAccount && custom ? (
          <Popover open={adding} onOpenChange={setAdding}>
            <PopoverTrigger render={addButton} />
            <PopoverContent align="end" positionerClassName="z-[120]" className="w-48 gap-1 p-1">
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  setAdding(false)
                  onAddAccount()
                }}
              >
                {t('modelAccount')}
              </Button>
              <Button
                variant="ghost"
                className="justify-start"
                onClick={() => {
                  setAdding(false)
                  onAddCustom()
                }}
              >
                {t('accountCustomModel')}
              </Button>
            </PopoverContent>
          </Popover>
        ) : (
          addButton
        )}
        <L2ModelServiceActions
          name={name}
          hasAccount={hasAccount}
          loggedIn={account?.loggedIn ?? false}
          hasCustom={Boolean(custom)}
          onCustomSettings={onCustomSettings}
          onLogin={onLogin}
          onLogout={onLogout}
        />
      </div>
      <div hidden={!expanded}>
        {matching.map((item) => (
          <button
            key={item.key}
            ref={(node) => onRowRef(item.key, node)}
            type="button"
            aria-current={item.selected ? 'true' : undefined}
            title={[
              item.name,
              item.modelId,
              item.model?.input.includes('image') ? t('imageInput') : null
            ]
              .filter(Boolean)
              .join(' · ')}
            className={cn(
              'relative flex min-h-10 w-full cursor-pointer items-center gap-1.5 rounded-lg py-1.5 pr-2.5 pl-7 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring @[44rem]/models:min-h-9',
              item.selected
                ? 'bg-muted font-semibold before:absolute before:left-2.5 before:h-4 before:w-[3px] before:rounded-full before:bg-foreground @[44rem]/models:bg-background @[44rem]/models:shadow-xs @[44rem]/models:ring-1 @[44rem]/models:ring-foreground/5 dark:bg-accent dark:@[44rem]/models:bg-accent'
                : 'hover:bg-foreground/5'
            )}
            onClick={item.select}
          >
            <span className="truncate">{item.name || item.modelId || t('modelUnnamed')}</span>
            {presets.some(
              (preset) => preset.provider === providerId && preset.modelId === item.modelId
            ) ? (
              <StarIcon
                aria-label={t('modelPresets')}
                className="size-3.5 shrink-0 fill-current text-muted-foreground"
              />
            ) : null}
            <span className="ml-auto shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
              {item.model
                ? formatModelCapacity(item.model.contextWindow)
                : t('accountModelUnavailableShort')}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
