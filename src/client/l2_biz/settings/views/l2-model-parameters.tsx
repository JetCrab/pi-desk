import { ChevronDownIcon, CoinsIcon, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput
} from '@client/l4_foundation/ui/shadcn/input-group'
import type { L2ModelCost } from '@common/l2_biz/model-settings/l2-model-settings-contract'
import { Field, kToTokens, tokensToK } from './l2-model-settings-form'

export function ModelRow({
  icon: Icon,
  label,
  children
}: {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-h-[3.375rem] flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-sm @[26rem]/model-detail:min-h-[3.625rem] @[26rem]/model-detail:px-4">
      <span className="flex items-center gap-2.5 font-medium">
        <Icon className="hidden size-[1.125rem] text-muted-foreground @[25rem]/model-detail:block" />
        {label}
      </span>
      <span className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-1">
        {children}
      </span>
    </div>
  )
}

export function ModelDisclosure({
  icon,
  label,
  summary,
  children
}: {
  icon: LucideIcon
  label: string
  summary: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <details className="group/section">
      <summary className="cursor-pointer list-none rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <ModelRow icon={icon} label={label}>
          <span className="flex min-w-0 items-center gap-2 text-right text-xs wrap-anywhere text-muted-foreground @[30rem]/model-detail:text-[0.8125rem]">
            {summary}
            <ChevronDownIcon className="size-4 shrink-0 transition-transform group-open/section:rotate-180" />
          </span>
        </ModelRow>
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  )
}

export const priceFields = [
  ['input', 'inputPrice'],
  ['output', 'outputPrice'],
  ['cacheRead', 'cacheReadPrice'],
  ['cacheWrite', 'cacheWritePrice']
] as const
export type PriceDraft = Record<keyof L2ModelCost, string>
export type CapacityDraft = { contextWindow: string; maxTokens: string }

export function invalidPrice(value: string): boolean {
  return value !== '' && (!Number.isFinite(Number(value)) || Number(value) < 0)
}

export function ModelPrice({
  cost,
  draft,
  defaults,
  onChange,
  onClear
}: {
  cost?: Partial<L2ModelCost> | null
  draft: PriceDraft
  defaults?: Partial<L2ModelCost> | null
  onChange: (key: keyof PriceDraft, value: string) => void
  onClear?: () => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const summary =
    cost?.input !== undefined || cost?.output !== undefined
      ? `${t('priceInput', { price: cost.input === undefined ? '—' : `$${cost.input}` })} · ${t('priceOutput', { price: cost.output === undefined ? '—' : `$${cost.output}` })}${t('perMillionTokens')}`
      : cost
        ? t('modelOverrides')
        : t('priceMissing')
  return (
    <ModelDisclosure
      icon={CoinsIcon}
      label={onClear ? t('price') : t('accountReferencePrice')}
      summary={summary}
    >
      <div className="grid gap-3 @[25rem]/model-detail:grid-cols-2">
        {priceFields.map(([key, label]) => (
          <Field key={key} label={t(label)}>
            <Input
              inputMode="decimal"
              value={draft[key]}
              aria-label={t(label)}
              placeholder={String(defaults?.[key] ?? '')}
              aria-invalid={invalidPrice(draft[key])}
              onChange={(e) => onChange(key, e.target.value)}
            />
            {invalidPrice(draft[key]) ? (
              <span role="alert" className="text-xs text-destructive">
                {t('priceInvalid')}
              </span>
            ) : null}
          </Field>
        ))}
      </div>
      {onClear ? (
        <Button className="mt-2" variant="ghost" onClick={onClear}>
          {t('clearPrice')}
        </Button>
      ) : null}
    </ModelDisclosure>
  )
}

export function ModelCapacity({
  draft,
  defaults,
  onChange
}: {
  draft: CapacityDraft
  defaults?: { contextWindow: number; maxTokens: number }
  onChange: (key: keyof CapacityDraft, value: string) => void
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  return (
    <div className="grid gap-3 @[18rem]/model-detail:grid-cols-2 @[25rem]/model-detail:gap-4">
      {(['contextWindow', 'maxTokens'] as const).map((key) => {
        const label = t(key === 'contextWindow' ? 'contextLength' : 'maximumOutput')
        const invalid = (!defaults || draft[key] !== '') && kToTokens(draft[key]) === null
        return (
          <Field key={key} className="min-w-0 gap-1.5" label={label}>
            <InputGroup className="min-h-[2.375rem]">
              <InputGroupInput
                aria-label={label}
                inputMode="decimal"
                value={draft[key]}
                placeholder={defaults ? tokensToK(defaults[key]) : undefined}
                aria-invalid={invalid}
                onChange={(e) => onChange(key, e.target.value)}
              />
              <InputGroupAddon align="inline-end">K</InputGroupAddon>
            </InputGroup>
            {invalid ? (
              <span role="alert" className="text-xs text-destructive">
                {t('capacityInvalid')}
              </span>
            ) : null}
          </Field>
        )
      })}
    </div>
  )
}
