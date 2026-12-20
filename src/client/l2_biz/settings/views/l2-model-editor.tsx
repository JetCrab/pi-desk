'use client'

import { BrainIcon, ChevronRightIcon, ScanTextIcon, SlidersHorizontalIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  L2ModelConfig,
  L2ModelProviderConfig
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import {
  L4AppDialogRoot,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogTitle,
  L4AppDialogBody,
  L4AppDialogFooter
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Checkbox } from '@client/l4_foundation/ui/shadcn/checkbox'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { Switch } from '@client/l4_foundation/ui/shadcn/switch'
import type { L2ModelSettingsBiz } from '../l2-model-settings-biz'
import { L2ModelCatalogField } from './l2-model-catalog'
import {
  Field,
  FixedSelect,
  HeaderTextarea,
  MODEL_APIS,
  THINKING_FORMATS,
  TriStateSelect,
  kToTokens,
  tokensToK
} from './l2-model-settings-form'
import {
  ModelRow,
  ModelDisclosure,
  ModelPrice,
  ModelCapacity,
  invalidPrice,
  type CapacityDraft,
  type PriceDraft
} from './l2-model-parameters'

const THINKING_LEVELS = [
  ['off', 'thinkingOff'],
  ['minimal', 'thinkingMinimal'],
  ['low', 'thinkingLow'],
  ['medium', 'thinkingMedium'],
  ['high', 'thinkingHigh'],
  ['xhigh', 'thinkingXhigh'],
  ['max', 'thinkingMax']
] as const

type Levels = L2ModelConfig['thinkingLevels']

function ThinkingDialog({
  levels,
  onApply,
  onClose
}: {
  levels: Levels
  onApply: (levels: Levels) => void
  onClose: () => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [draft, setDraft] = useState(levels)
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <L4AppDialogContent finalFocus>
        <L4AppDialogHeader className="border-b p-4 pr-12">
          <L4AppDialogTitle>{t('thinkingMapping')}</L4AppDialogTitle>
        </L4AppDialogHeader>
        <L4AppDialogBody>
          <div className="space-y-3 p-4">
            {THINKING_LEVELS.map(([level, label]) => {
              const selected = draft.find((item) => item.level === level)
              return (
                <div
                  key={level}
                  className="grid grid-cols-[minmax(6rem,1fr)_minmax(0,2fr)] items-center gap-3"
                >
                  <label className="flex min-h-8 cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={!!selected}
                      disabled={!!selected && draft.length === 1}
                      onCheckedChange={(checked) =>
                        setDraft(
                          checked
                            ? [...draft, { level, providerValue: level === 'off' ? null : level }]
                            : draft.filter((item) => item.level !== level)
                        )
                      }
                    />
                    {t(label)}
                  </label>
                  <Input
                    aria-label={t('providerMapping', { level: t(label) })}
                    disabled={!selected || level === 'off'}
                    value={level === 'off' ? t('noMapping') : (selected?.providerValue ?? '')}
                    placeholder={level}
                    onChange={(event) =>
                      setDraft(
                        draft.map((item) =>
                          item.level === level
                            ? { ...item, providerValue: event.target.value || null }
                            : item
                        )
                      )
                    }
                  />
                </div>
              )
            })}
          </div>
        </L4AppDialogBody>
        <L4AppDialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('cancel', { ns: 'common' })}
          </Button>
          <Button onClick={() => onApply(draft)}>{t('applyServiceDraft')}</Button>
        </L4AppDialogFooter>
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}

function priceDraft(model: L2ModelConfig): PriceDraft {
  return {
    input: String(model.cost?.input ?? ''),
    output: String(model.cost?.output ?? ''),
    cacheRead: String(model.cost?.cacheRead ?? ''),
    cacheWrite: String(model.cost?.cacheWrite ?? '')
  }
}

function invalidInputs(capacity: CapacityDraft, prices: PriceDraft): boolean {
  return (
    Object.values(capacity).some((value) => kToTokens(value) === null) ||
    Object.values(prices).some(invalidPrice)
  )
}

export function L2ModelEditor({
  biz,
  provider,
  model,
  existingIds,
  onChange,
  onInputState
}: {
  biz: L2ModelSettingsBiz
  provider: L2ModelProviderConfig
  model: L2ModelConfig
  existingIds: string[]
  onChange: (model: L2ModelConfig) => void
  onInputState: (state: { dirty: boolean; invalid: boolean }) => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [capacity, setCapacity] = useState<CapacityDraft>({
    contextWindow: tokensToK(model.contextWindow),
    maxTokens: tokensToK(model.maxTokens)
  })
  const [prices, setPrices] = useState<PriceDraft>(() => priceDraft(model))
  const [thinkingOpen, setThinkingOpen] = useState(false)
  const [lastLevels, setLastLevels] = useState<Levels>([{ level: 'high', providerValue: null }])
  const inheritedApi = MODEL_APIS.find((api) => api.value === provider.api)?.label ?? provider.api
  const overridden =
    model.api ||
    model.baseUrl ||
    Object.keys(model.headers).length ||
    Object.values(model.compat ?? {}).some((val) => val !== null)
  function patch(changes: Partial<L2ModelConfig>): void {
    onChange({ ...model, ...changes })
  }
  function patchCompat(changes: Partial<NonNullable<L2ModelConfig['compat']>>): void {
    patch({
      compat: {
        supportsDeveloperRole: null,
        thinkingFormat: null,
        requiresReasoningContentOnAssistantMessages: null,
        ...model.compat,
        ...changes
      }
    })
  }
  function changeCapacity(field: keyof CapacityDraft, value: string): void {
    const next = { ...capacity, [field]: value }
    setCapacity(next)
    const invalid = invalidInputs(next, prices)
    onInputState({ dirty: invalid, invalid })
    const tokens = kToTokens(value)
    if (tokens !== null) patch({ [field]: tokens })
  }
  function changePrice(field: keyof PriceDraft, value: string): void {
    const next = { ...prices, [field]: value }
    setPrices(next)
    const invalid = invalidInputs(capacity, next)
    onInputState({ dirty: invalid, invalid })
    if (Object.values(next).every((price) => price === '')) {
      patch({ cost: null })
      return
    }
    if (!invalidPrice(value))
      patch({
        cost: {
          input: 0,
          output: 0,
          cacheRead: 0,
          cacheWrite: 0,
          ...model.cost,
          [field]: Number(value)
        }
      })
  }
  function applySource(next: L2ModelConfig): void {
    onChange(next)
    setCapacity({
      contextWindow: tokensToK(next.contextWindow),
      maxTokens: tokensToK(next.maxTokens)
    })
    setPrices(priceDraft(next))
    setLastLevels([{ level: 'high', providerValue: null }])
    onInputState({ dirty: false, invalid: false })
  }
  return (
    <div className="@container/model-editor grid gap-4">
      <L2ModelCatalogField
        biz={biz}
        model={model}
        target={{ provider: provider.provider, existingIds }}
        onChange={(modelId) => patch({ modelId })}
        onApply={applySource}
      />
      <Field label={t('modelName')} className="gap-1.5">
        <Input
          className="min-h-[2.375rem]"
          aria-label={t('modelName')}
          maxLength={256}
          value={model.name}
          onChange={(event) => patch({ name: event.target.value })}
        />
        {!model.name.trim() ? (
          <span className="text-xs text-destructive">{t('modelNameRequired')}</span>
        ) : null}
      </Field>
      <ModelCapacity draft={capacity} onChange={changeCapacity} />
      <div className="mt-2 min-w-0 divide-y rounded-xl border">
        <ModelRow icon={ScanTextIcon} label={t('modelInputs')}>
          {(['text', 'image'] as const).map((type) => {
            const checked = model.input.includes(type)
            return (
              <label key={type} className="flex min-h-8 cursor-pointer items-center gap-2">
                <Checkbox
                  checked={checked}
                  onCheckedChange={(next) => {
                    if (!next && model.input.length === 1) return
                    patch({
                      input: next
                        ? [...model.input, type]
                        : model.input.filter((item) => item !== type)
                    })
                  }}
                />
                {t(type === 'text' ? 'modelText' : 'modelImage')}
              </label>
            )
          })}
        </ModelRow>
        <ModelRow icon={BrainIcon} label={t('modelReasoning')}>
          {model.reasoning ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1 text-muted-foreground"
              title={t('thinkingMapping')}
              onClick={() => setThinkingOpen(true)}
            >
              {t('modelLevelCount', { count: model.thinkingLevels.length })}
              <ChevronRightIcon className="size-3.5" />
            </Button>
          ) : null}
          <Switch
            aria-label={t('modelReasoning')}
            checked={model.reasoning}
            onCheckedChange={(reasoning) => {
              if (!reasoning) setLastLevels(model.thinkingLevels)
              patch({
                reasoning,
                thinkingLevels: reasoning ? lastLevels : [{ level: 'off', providerValue: null }]
              })
            }}
          />
        </ModelRow>
        <ModelPrice
          cost={model.cost}
          draft={prices}
          onChange={changePrice}
          onClear={() => {
            const next = { input: '', output: '', cacheRead: '', cacheWrite: '' }
            setPrices(next)
            const invalid = invalidInputs(capacity, next)
            onInputState({ dirty: invalid, invalid })
            patch({ cost: null })
          }}
        />
        <ModelDisclosure
          icon={SlidersHorizontalIcon}
          label={t('advancedCompatibility')}
          summary={t(overridden ? 'modelOverrides' : 'inheritService')}
        >
          <div className="grid gap-3 @[29rem]/model-editor:grid-cols-2">
            <Field label={t('apiOverride')} className="col-span-full">
              <FixedSelect
                value={model.api ?? ''}
                ariaLabel={t('apiOverride')}
                options={MODEL_APIS}
                placeholder={
                  inheritedApi
                    ? t('inheritServiceValue', { value: inheritedApi })
                    : t('inheritService')
                }
                onChange={(value) => patch({ api: value || null })}
              />
            </Field>
            <Field label={t('baseUrlOverride')} className="col-span-full">
              <Input
                value={model.baseUrl ?? ''}
                aria-label={t('baseUrlOverride')}
                placeholder={
                  provider.baseUrl
                    ? t('inheritServiceValue', { value: provider.baseUrl })
                    : t('inheritService')
                }
                onChange={(event) => patch({ baseUrl: event.target.value || null })}
              />
            </Field>
            <Field label={t('modelHeaders')} className="col-span-full">
              <HeaderTextarea
                headers={model.headers}
                onChange={(headers) => patch({ headers })}
                placeholder={t('headerPlaceholder')}
              />
            </Field>
            <Field label={t('developerRole')}>
              <TriStateSelect
                value={model.compat?.supportsDeveloperRole ?? null}
                ariaLabel={t('developerRole')}
                onChange={(value) => patchCompat({ supportsDeveloperRole: value })}
              />
            </Field>
            <Field label="Thinking Format">
              <FixedSelect
                value={model.compat?.thinkingFormat ?? ''}
                ariaLabel="Thinking Format"
                options={THINKING_FORMATS.map((format) => ({ value: format, label: format }))}
                onChange={(value) => patchCompat({ thinkingFormat: value || null })}
              />
            </Field>
            <Field label={t('replayReasoning')}>
              <TriStateSelect
                value={model.compat?.requiresReasoningContentOnAssistantMessages ?? null}
                ariaLabel={t('replayReasoning')}
                onChange={(value) =>
                  patchCompat({ requiresReasoningContentOnAssistantMessages: value })
                }
              />
            </Field>
          </div>
        </ModelDisclosure>
      </div>
      {thinkingOpen ? (
        <ThinkingDialog
          levels={model.thinkingLevels}
          onApply={(thinkingLevels) => {
            patch({ thinkingLevels })
            setThinkingOpen(false)
          }}
          onClose={() => setThinkingOpen(false)}
        />
      ) : null}
    </div>
  )
}
