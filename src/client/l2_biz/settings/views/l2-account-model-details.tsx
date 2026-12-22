'use client'

import { BrainIcon, CircleCheckIcon, RotateCcwIcon, ScanTextIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type {
  L2AccountModelOverrides,
  L2ModelAccount,
  L2ModelConfig
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { Field, kToTokens, tokensToK } from './l2-model-settings-form'
import {
  ModelRow,
  ModelPrice,
  ModelCapacity,
  invalidPrice,
  priceFields,
  type PriceDraft,
  type CapacityDraft
} from './l2-model-parameters'

function draftValues(overrides: L2AccountModelOverrides): CapacityDraft & PriceDraft {
  return {
    contextWindow: overrides.contextWindow === undefined ? '' : tokensToK(overrides.contextWindow),
    maxTokens: overrides.maxTokens === undefined ? '' : tokensToK(overrides.maxTokens),
    input: String(overrides.cost?.input ?? ''),
    output: String(overrides.cost?.output ?? ''),
    cacheRead: String(overrides.cost?.cacheRead ?? ''),
    cacheWrite: String(overrides.cost?.cacheWrite ?? '')
  }
}

export function L2AccountModelDetails({
  model,
  account,
  overrides,
  onChange,
  onInputState
}: {
  model: L2ModelConfig | undefined
  account: L2ModelAccount | undefined
  overrides: L2AccountModelOverrides
  onChange: (overrides: L2AccountModelOverrides) => void
  onInputState: (state: { dirty: boolean; invalid: boolean }) => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [draft, setDraft] = useState(() => draftValues(overrides))
  function change(field: keyof typeof draft, value: string): void {
    const next = { ...draft, [field]: value }
    setDraft(next)
    const updated: L2AccountModelOverrides = {}
    const cost: NonNullable<L2AccountModelOverrides['cost']> = {}
    for (const key of ['contextWindow', 'maxTokens'] as const) {
      if (next[key] === '') continue
      const tokens = kToTokens(next[key])
      if (tokens === null) {
        onInputState({ dirty: true, invalid: true })
        return
      }
      updated[key] = tokens
    }
    for (const [key] of priceFields) {
      if (next[key] === '') continue
      if (invalidPrice(next[key])) {
        onInputState({ dirty: true, invalid: true })
        return
      }
      cost[key] = Number(next[key])
    }
    if (Object.keys(cost).length) updated.cost = cost
    onInputState({ dirty: false, invalid: false })
    onChange(updated)
  }
  if (!model)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('accountModelUnavailable')}
      </p>
    )
  const cost = model.cost ? { ...model.cost, ...overrides.cost } : overrides.cost
  return (
    <div className="grid gap-4">
      <Field label={t('modelId')} className="gap-1.5">
        <Input
          readOnly
          value={model.modelId}
          className="min-h-[2.375rem] border-border bg-muted text-muted-foreground"
        />
      </Field>
      <ModelCapacity draft={draft} defaults={model} onChange={change} />
      <div className="mt-2 divide-y rounded-xl border">
        <ModelRow icon={ScanTextIcon} label={t('modelInputs')}>
          <span className="text-muted-foreground">
            {model.input
              .map((type) => t(type === 'image' ? 'modelImage' : 'modelText'))
              .join(' · ')}
          </span>
        </ModelRow>
        <ModelRow icon={BrainIcon} label={t('modelReasoning')}>
          <span className="text-muted-foreground">
            {model.reasoning
              ? t('modelLevelCount', { count: model.thinkingLevels.length })
              : t('thinkingOff')}
          </span>
        </ModelRow>
        <ModelPrice cost={cost} draft={draft} defaults={model.cost} onChange={change} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          {account?.loggedIn ? <CircleCheckIcon className="size-4" /> : null}
          {t(account?.loggedIn ? 'accountLoggedIn' : 'accountLoggedOut')}
        </span>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setDraft(draftValues({}))
            onChange({})
            onInputState({ dirty: false, invalid: false })
          }}
        >
          <RotateCcwIcon />
          {t('accountRestoreDefaults')}
        </Button>
      </div>
    </div>
  )
}
