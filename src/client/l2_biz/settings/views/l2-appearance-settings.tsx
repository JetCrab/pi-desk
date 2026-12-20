'use client'

import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { CheckIcon, EyeIcon, MonitorIcon, MoonIcon, SunIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { L4_DEFAULT_THEME, type L4Theme } from '@common/l4_foundation/theme/l4-theme'
import { L4ChoiceGroup } from '@client/l4_foundation/ui/l4-choice-group'
import {
  L4AppDialogBody,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle,
  L4AppDialogTrigger
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  readL4Theme,
  saveL4Theme,
  subscribeL4Theme
} from '@client/l4_foundation/theme/l4-theme-provider'
import { L4_DEFAULT_DISPLAY_SIZE, type L4DisplaySize } from '@common/l4_foundation/l4-display-size'
import {
  readL4DisplaySize,
  saveL4DisplaySize,
  subscribeL4DisplaySize
} from '@client/l4_foundation/ui/l4-display-size-provider'
import { L3ConversationMarkdown } from '@client/l3_modules/conversation/l3-conversation-markdown'
import styles from './l2-preferences.module.css'

const THEME_OPTIONS = [
  { value: 'system', label: 'common:system', icon: MonitorIcon },
  { value: 'light', label: 'themeLight', icon: SunIcon },
  { value: 'dark', label: 'themeDark', icon: MoonIcon }
] as const

const DISPLAY_SIZE_OPTIONS = [
  { value: 'compact', label: 'sizeCompact' },
  { value: 'standard', label: 'sizeStandard' },
  { value: 'large', label: 'sizeLarge' }
] as const

function DisplaySize(): React.JSX.Element {
  const { t } = useTranslation('settings')
  const size = useSyncExternalStore(
    subscribeL4DisplaySize,
    readL4DisplaySize,
    () => L4_DEFAULT_DISPLAY_SIZE
  )
  return (
    <div className={styles.row}>
      <span>{t('displaySize')}</span>
      <div className={styles.sizes}>
        <L4ChoiceGroup<L4DisplaySize>
          label={t('displaySize')}
          layout="segmented"
          value={size}
          options={DISPLAY_SIZE_OPTIONS.map(({ value, label }) => ({ value, label: t(label) }))}
          onChange={saveL4DisplaySize}
        />
      </div>
    </div>
  )
}

export function L2AppearanceSettings(): React.JSX.Element {
  const { t } = useTranslation('settings')
  const theme = useSyncExternalStore(subscribeL4Theme, readL4Theme, () => L4_DEFAULT_THEME)

  return (
    <section aria-labelledby="settings-appearance-title" className="pb-4.5">
      <div className="flex items-center justify-between gap-2">
        <h3 id="settings-appearance-title" className={styles.name}>
          {t('theme')}
        </h3>
        <L4AppDialogRoot>
          <L4AppDialogTrigger
            render={<Button variant="ghost" className="px-1 text-foreground/80" />}
          >
            <EyeIcon aria-hidden="true" />
            {t('displayPreview')}
          </L4AppDialogTrigger>
          <L4AppDialogContent className="max-w-[31rem] bg-background text-foreground" finalFocus>
            <L4AppDialogHeader className="px-5 pt-4 pr-12">
              <L4AppDialogTitle>{t('displayPreview')}</L4AppDialogTitle>
            </L4AppDialogHeader>
            <L4AppDialogBody>
              <div className="@container space-y-5 p-5">
                <div className="min-w-0 rounded-xl border bg-sidebar p-4">
                  <L3ConversationMarkdown mode="static" isAnimating={false}>
                    {t('displayPreviewContent')}
                  </L3ConversationMarkdown>
                </div>
                <DisplaySize />
              </div>
            </L4AppDialogBody>
          </L4AppDialogContent>
        </L4AppDialogRoot>
      </div>
      <RadioGroup<L4Theme>
        id="preference-theme"
        aria-labelledby="settings-appearance-title"
        value={theme}
        onValueChange={saveL4Theme}
        className="mt-3 mb-6 grid grid-cols-3 gap-3.5 @lg:gap-5"
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <Radio.Root key={value} value={value} className={styles.theme}>
            <span className={styles.landscape} data-theme={value}>
              <Radio.Indicator className="absolute right-1.5 bottom-1.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm @lg:right-2.5 @lg:bottom-2.5 @lg:size-5">
                <CheckIcon aria-hidden="true" className="size-3 stroke-3 @lg:size-3.5" />
              </Radio.Indicator>
            </span>
            <span className="mt-3.5 flex items-center justify-center gap-2 text-center text-[0.8125rem] @sm:text-sm">
              <Icon aria-hidden="true" className="hidden size-4 @sm:block" />
              {t(label)}
            </span>
          </Radio.Root>
        ))}
      </RadioGroup>
      <div id="preference-size">
        <DisplaySize />
      </div>
    </section>
  )
}
