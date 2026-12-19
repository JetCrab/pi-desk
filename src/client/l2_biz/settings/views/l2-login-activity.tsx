import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRightIcon, RefreshCwIcon } from 'lucide-react'
import {
  L2LoginSourceSchema,
  type L2AuthSettings,
  type L2LoginSource
} from '@common/l2_biz/auth/l2-auth-contract'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Textarea } from '@client/l4_foundation/ui/shadcn/textarea'

const summaryClass =
  'flex min-h-8 w-fit cursor-pointer items-center gap-1 rounded-sm text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring'
const selectClass =
  'min-h-8 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground'

export function L2LoginActivity({
  activity,
  disabled,
  onSave,
  onRefresh
}: {
  activity: NonNullable<L2AuthSettings['activity']>
  disabled: boolean
  onSave: (value: L2LoginSource) => Promise<boolean>
  onRefresh: () => void
}): React.JSX.Element {
  const { t } = useTranslation('auth')
  const { locale, timeZone } = useL4Region()
  const format = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZone
  })
  const { source, records } = activity
  const [mode, setMode] = useState(source.mode)
  const [header, setHeader] = useState<'x-real-ip' | 'x-forwarded-for'>(
    source.mode === 'connection' ? 'x-real-ip' : source.header
  )
  const [peers, setPeers] = useState(source.mode === 'selected' ? source.peers.join('\n') : '')
  const [feedback, setFeedback] = useState('')
  async function save(): Promise<void> {
    const input = L2LoginSourceSchema.safeParse(
      mode === 'connection'
        ? { mode }
        : mode === 'all'
          ? { mode, header }
          : { mode, header, peers: peers.split(/\s+/).filter(Boolean) }
    )
    if (!input.success) {
      setFeedback(t('sourceInvalid'))
      return
    }
    try {
      if (await onSave(input.data)) setFeedback(t('sourceSaved'))
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : t('settingsFailed'))
    }
  }
  return (
    <section className="min-w-0 space-y-3 border-b pb-5" aria-labelledby="login-activity-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="login-activity-title" className="text-sm font-semibold">
          {t('activity')}
        </h3>
        <Button type="button" variant="ghost" size="sm" onClick={onRefresh} disabled={disabled}>
          <RefreshCwIcon aria-hidden="true" />
          {t('refreshActivity')}
        </Button>
      </div>
      <dl className="grid gap-3 @min-[34rem]:grid-cols-2">
        {(['success', 'wrong-password'] as const).map((result) => {
          const latest = records.find((item) => item.result === result)
          return (
            <div key={result} className="min-w-0">
              <dt className="text-sm text-muted-foreground">
                {t(result === 'success' ? 'latestSuccess' : 'latestFailure')}
              </dt>
              <dd className="text-sm tabular-nums">
                {latest ? (
                  <>
                    <time dateTime={new Date(latest.loggedInAt).toISOString()}>
                      {format.format(latest.loggedInAt)}
                    </time>
                    <span className="ml-2 break-all text-muted-foreground">
                      {t('historyIp')}：{latest.ip ?? t('unknownIp')}
                    </span>
                  </>
                ) : (
                  t('noHistory')
                )}
              </dd>
            </div>
          )
        })}
      </dl>
      {records.length ? (
        <details className="group">
          <summary className={summaryClass}>
            <ChevronRightIcon className="size-4 group-open:rotate-90" />
            {t('history')} ({records.length})
          </summary>
          <div className="max-h-72 overflow-auto rounded-lg border">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  {(['historyTime', 'historyResult', 'historyIp'] as const).map((key) => (
                    <th key={key} className="px-2 py-1.5 font-medium">
                      {t(key)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {records.map((record, index) => (
                  <tr key={`${record.loggedInAt}:${index}`} className="border-t">
                    <td className="px-2 py-1.5 tabular-nums">{format.format(record.loggedInAt)}</td>
                    <td className="px-2 py-1.5">
                      {t(record.result === 'success' ? 'success' : 'wrongPassword')}
                    </td>
                    <td className="break-all px-2 py-1.5 font-mono">
                      {record.ip ?? t('unknownIp')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
      <details className="group">
        <summary className={summaryClass}>
          <ChevronRightIcon className="size-4 group-open:rotate-90" />
          {t('sourceSettings')}
        </summary>
        <form
          className="mt-2 max-w-md space-y-3 text-sm"
          onChange={() => setFeedback('')}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <fieldset className="space-y-3" disabled={disabled}>
            <label className="grid gap-1">
              {t('sourceMode')}
              <select
                className={selectClass}
                value={mode}
                onChange={(event) => setMode(event.target.value as L2LoginSource['mode'])}
              >
                <option value="connection">{t('sourcePeer')}</option>
                <option value="selected">{t('sourceSelected')}</option>
                <option value="all">{t('sourceAll')}</option>
              </select>
            </label>
            {mode === 'selected' ? (
              <label className="grid gap-1">
                {t('sourcePeers')}
                <Textarea
                  value={peers}
                  onChange={(event) => setPeers(event.target.value)}
                  spellCheck={false}
                  required
                />
              </label>
            ) : null}
            {mode !== 'connection' ? (
              <label className="grid gap-1">
                {t('sourceHeader')}
                <select
                  className={selectClass}
                  value={header}
                  onChange={(event) => setHeader(event.target.value as typeof header)}
                >
                  <option value="x-real-ip">X-Real-IP</option>
                  <option value="x-forwarded-for">X-Forwarded-For</option>
                </select>
              </label>
            ) : null}
            <p className="text-muted-foreground">
              {t(mode === 'all' ? 'sourceRisk' : 'sourceHint')}
            </p>
            <Button type="submit" variant="outline" disabled={disabled}>
              {t('sourceSave')}
            </Button>
          </fieldset>
          {feedback ? <p role="status">{feedback}</p> : null}
        </form>
      </details>
    </section>
  )
}
