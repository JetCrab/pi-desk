'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { L4Locale } from '@common/l4_foundation/locale/l4-locale'
import { useL4AppSocket } from '@client/l4_foundation/realtime/app-socket/l4-app-socket'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { L4SearchSelect } from '@client/l4_foundation/ui/l4-search-select'
import { useL4ConfirmDialog } from '@client/l4_foundation/ui/l4-confirm-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@client/l4_foundation/ui/shadcn/select'
import {
  changeL3RegionLanguage,
  changeL3RegionTimeZone,
  listL3RegionTimeZones
} from '@client/l3_modules/region/l3-region-biz'
import styles from './views/l2-preferences.module.css'

export function L2RegionSettings({
  canLeave
}: {
  canLeave?: () => boolean | Promise<boolean>
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const region = useL4Region()
  const { appSocket } = useL4AppSocket()
  const { confirm, dialog } = useL4ConfirmDialog()
  const [changingLanguage, setChangingLanguage] = useState(false)
  const languagePending = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [sampleTime, setSampleTime] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setSampleTime(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const offset = new Intl.DateTimeFormat('en', {
    timeZone: region.timeZone,
    timeZoneName: 'longOffset'
  })
    .formatToParts(sampleTime)
    .find((part) => part.type === 'timeZoneName')
    ?.value.replace('GMT', 'UTC')
  const timeZones = useMemo(() => {
    const zones = listL3RegionTimeZones()
    // 浏览器可识别服务器提供的时区别名，但不一定会在 supportedValuesOf 中枚举它。
    if (!zones.includes(region.timeZone)) zones.unshift(region.timeZone)
    const cities = t('timeZoneCities', { returnObjects: true }) as Record<string, string>
    return zones.map((zone) => {
      const city = zone.slice(zone.lastIndexOf('/') + 1).replaceAll('_', ' ')
      let label = cities[city] ?? city
      if (zone === region.timeZone && offset) {
        label = zone.startsWith('Etc/GMT') || label === offset ? offset : `${label} (${offset})`
      }
      return { value: zone, label, description: zone === label ? undefined : zone }
    })
  }, [region.timeZone, offset, t])

  const chooseLanguage = async (value: L4Locale): Promise<void> => {
    if (languagePending.current) return
    languagePending.current = true
    setChangingLanguage(true)
    setError(null)
    try {
      const result = await changeL3RegionLanguage(
        value,
        () =>
          confirm({
            title: t('language'),
            description: t('common:reloadConfirm'),
            confirmLabel: t('common:reload'),
            confirmVariant: 'default'
          }),
        appSocket,
        canLeave
      )
      if (result === 'save-failed') setError(t('common:localeError'))
      if (result === 'blocked') setError(t('common:reloadBlocked'))
    } finally {
      languagePending.current = false
      setChangingLanguage(false)
    }
  }

  const chooseTimeZone = async (value: string): Promise<void> => {
    setError((await changeL3RegionTimeZone(value, appSocket)) ? null : t('common:timeZoneError'))
  }

  return (
    <section className={styles.group} aria-label={t('region')}>
      {dialog}
      <div className={styles.row}>
        <label htmlFor="preference-language">{t('language')}</label>
        <Select
          value={region.localePreference}
          disabled={changingLanguage}
          onValueChange={(value) => {
            if (value === 'zh-CN' || value === 'en') void chooseLanguage(value)
          }}
        >
          <SelectTrigger id="preference-language" aria-label={t('language')}>
            <SelectValue>
              {region.localePreference === 'zh-CN' ? t('common:chinese') : 'English'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent positionerClassName="z-[120]">
            <SelectItem value="zh-CN">{t('common:chinese')}</SelectItem>
            <SelectItem value="en">English</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {region.pendingLocale && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted-foreground">{t('common:languagePending')}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={changingLanguage}
            onClick={() => void chooseLanguage(region.localePreference)}
          >
            {t('reloadLanguage')}
          </Button>
        </div>
      )}
      <div id="preference-zone" className={styles.row}>
        <div className="flex flex-col gap-x-3 gap-y-1 @min-[27rem]:flex-row @min-[27rem]:items-center @max-[19rem]:flex-row @max-[19rem]:items-center @max-[19rem]:justify-between">
          <span>{t('timeZone')}</span>
          <time
            title={t('timeExample')}
            className="text-[0.8125rem] font-normal text-muted-foreground tabular-nums @max-[27rem]:text-xs"
          >
            {new Intl.DateTimeFormat(region.locale === 'en' ? 'en-US' : 'zh-CN', {
              timeZone: region.timeZone,
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23'
            }).format(sampleTime)}
          </time>
        </div>
        <L4SearchSelect
          value={region.timeZonePreference}
          options={timeZones}
          onChange={(value) => void chooseTimeZone(value)}
          ariaLabel={t('timeZone')}
          searchPlaceholder={t('searchTimeZones')}
          emptyText={t('common:unavailable')}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
