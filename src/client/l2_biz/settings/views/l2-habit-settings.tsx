'use client'

import {
  BellIcon,
  BellRingIcon,
  CircleMinusIcon,
  ImageDownIcon,
  ImageIcon,
  MousePointerClickIcon,
  PanelBottomIcon,
  PinIcon,
  Volume2Icon,
  type LucideIcon
} from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  readL3ImagePreviewMode,
  saveL3ImagePreviewMode,
  subscribeL3ImagePreviewMode
} from '@client/l3_modules/preferences/l3-work-session-file-preferences'
import {
  readL3NewWorkSessionBehavior,
  saveL3NewWorkSessionBehavior,
  subscribeL3NewWorkSessionBehavior
} from '@client/l3_modules/preferences/l3-work-session-create-preferences'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@client/l4_foundation/ui/shadcn/select'
import { Switch } from '@client/l4_foundation/ui/shadcn/switch'
import { useL2CompletionReminderSettings } from '../hooks/l2-use-completion-reminder-settings'
import styles from './l2-preferences.module.css'

const NEW_WORK_SESSION_BEHAVIOR_OPTIONS = [
  { value: 'none', label: 'behaviorNone', icon: CircleMinusIcon },
  { value: 'activate', label: 'behaviorActivate', icon: MousePointerClickIcon },
  { value: 'pin', label: 'behaviorPin', icon: PinIcon }
] as const

const IMAGE_PREVIEW_MODE_OPTIONS = [
  { value: 'compressed', label: 'imageCompressed', icon: ImageDownIcon },
  { value: 'original', label: 'imageOriginal', icon: ImageIcon }
] as const

function HabitSelect<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  note
}: {
  id: string
  label: string
  options: readonly { value: T; label: string; icon: LucideIcon }[]
  value: T
  onChange: (value: T) => void
  note: string
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  return (
    <div className={styles.row}>
      <label htmlFor={id}>{label}</label>
      <Select<T>
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next)
        }}
      >
        <SelectTrigger id={id} aria-label={label}>
          <SelectValue>{t(options.find((option) => option.value === value)!.label)}</SelectValue>
        </SelectTrigger>
        <SelectContent
          positionerClassName="z-[120]"
          align="end"
          alignItemWithTrigger={false}
          className="w-[min(21rem,calc(100vw-2rem))] p-1.5"
        >
          {options.map(({ value, label, icon: Icon }) => (
            <SelectItem
              key={value}
              value={value}
              label={t(label)}
              data-testid={`${id}-${value}`}
              className="py-2 *:min-w-0"
            >
              <Icon className="self-center text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 whitespace-normal">
                <span className="block font-medium">{t(label)}</span>
                <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground">
                  {t(`${label}Description`)}
                </span>
              </span>
            </SelectItem>
          ))}
          <p className="mt-1 border-t px-2 pt-2 pb-1 text-xs text-muted-foreground">
            {t('browserOnly')} {note}
          </p>
        </SelectContent>
      </Select>
    </div>
  )
}

function CompletionReminders(): React.JSX.Element {
  const { t } = useTranslation('settings')
  const reminders = useL2CompletionReminderSettings()
  const desktop = reminders.platform === 'windows' || reminders.platform === 'macos'
  const channels = [
    { key: 'system', label: 'reminderSystem', icon: BellIcon, change: reminders.setSystem },
    { key: 'sound', label: 'reminderSound', icon: Volume2Icon, change: reminders.setSound },
    {
      key: 'attention',
      label: reminders.platform === 'macos' ? 'reminderDock' : 'reminderTaskbar',
      icon: PanelBottomIcon,
      change: reminders.setAttention
    }
  ] as const
  const available = channels.filter(({ key }) => key !== 'attention' || desktop)
  return (
    <section
      id="preference-reminders"
      aria-labelledby="completion-reminder-title"
      className="space-y-4 border-t pt-5"
    >
      <div className="flex items-start justify-between gap-3 @sm:items-center">
        <div>
          <h3 id="completion-reminder-title" className={styles.name}>
            {t('completionReminders')}
          </h3>
          <p className="mt-1 text-[0.8125rem] text-pretty text-muted-foreground @max-sm:text-xs">
            {t('completionRemindersDescription')}
          </p>
        </div>
        <Button
          variant="outline"
          title={t('reminderSystemSettings')}
          className="border-foreground/15 bg-card"
          disabled={reminders.busy || !available.some(({ key }) => reminders.preferences[key])}
          onClick={() => reminders.test(t('reminderTitle'), t('reminderTestBody'))}
        >
          <BellRingIcon aria-hidden="true" className="@max-[19rem]:hidden" />
          {t('reminderTest')}
        </Button>
      </div>
      <div className={styles.channels}>
        {available.map(({ key, label, icon: Icon, change }) => (
          <label key={key}>
            <Icon className="size-4.5 shrink-0 text-foreground/80" aria-hidden="true" />
            {t(label)}
            <Switch
              className="ml-auto"
              checked={reminders.preferences[key]}
              onCheckedChange={change}
              aria-label={t(label)}
              disabled={reminders.busy}
            />
          </label>
        ))}
      </div>
      {reminders.preferences.system && reminders.permission === 'default' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{t('reminderPermissionNeeded')}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={reminders.busy}
            onClick={reminders.authorize}
          >
            {t('reminderAuthorize')}
          </Button>
        </div>
      ) : null}
      {reminders.preferences.system &&
      (reminders.permission === 'denied' || reminders.permission === 'unsupported') ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t(
            reminders.permission === 'denied' ? 'reminderPermissionDenied' : 'reminderUnsupported'
          )}
        </p>
      ) : null}
      {reminders.error ? (
        <p className="text-sm text-destructive" role="alert">
          {t('reminderFailed')}
        </p>
      ) : null}
    </section>
  )
}

export function L2HabitSettings(): React.JSX.Element {
  const { t } = useTranslation('settings')
  const newWorkSessionBehavior = useSyncExternalStore(
    subscribeL3NewWorkSessionBehavior,
    readL3NewWorkSessionBehavior,
    readL3NewWorkSessionBehavior
  )
  const imagePreviewMode = useSyncExternalStore(
    subscribeL3ImagePreviewMode,
    readL3ImagePreviewMode,
    readL3ImagePreviewMode
  )
  return (
    <>
      <section className={styles.group} aria-label={t('habits')}>
        <div className="hidden lg:block">
          <HabitSelect
            id="new-work-session-behavior"
            label={t('newSessionBehavior')}
            options={NEW_WORK_SESSION_BEHAVIOR_OPTIONS}
            value={newWorkSessionBehavior}
            onChange={saveL3NewWorkSessionBehavior}
            note={t('desktopOnlyBehavior')}
          />
        </div>
        <HabitSelect
          id="image-preview-mode"
          label={t('imagePreviewMode')}
          options={IMAGE_PREVIEW_MODE_OPTIONS}
          value={imagePreviewMode}
          onChange={saveL3ImagePreviewMode}
          note={t('imagePreviewApply')}
        />
      </section>
      <CompletionReminders />
    </>
  )
}
