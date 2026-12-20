import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRightIcon, HistoryIcon, NetworkIcon, RefreshCwIcon } from 'lucide-react'
import {
  L2LoginSourceSchema,
  type L2AuthSettings,
  type L2LoginSource
} from '@common/l2_biz/auth/l2-auth-contract'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import {
  L4AppDialogBody,
  L4AppDialogClose,
  L4AppDialogContent,
  L4AppDialogFooter,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Textarea } from '@client/l4_foundation/ui/shadcn/textarea'

const sourceLabels = {
  connection: 'sourcePeer',
  selected: 'sourceSelected',
  all: 'sourceAll'
} as const
const selectClass =
  'min-h-8 w-full min-w-0 rounded-lg border border-input bg-card px-2 text-sm text-foreground'

type Activity = NonNullable<L2AuthSettings['activity']>
type SaveSource = (value: L2LoginSource) => Promise<boolean>

export function L2LoginActivity({
  activity,
  disabled,
  error,
  onSave,
  onRefresh
}: {
  activity: Activity
  disabled: boolean
  error: string | null
  onSave: SaveSource
  onRefresh: () => void
}): React.JSX.Element {
  const { t } = useTranslation('auth')
  const { locale, timeZone } = useL4Region()
  const [panel, setPanel] = useState<'history' | 'sourceSettings' | null>(null)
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
  const success = records.find((record) => record.result === 'success')
  const failure = records.find((record) => record.result === 'wrong-password')
  const summary = success ?? failure
  const savingSource = panel === 'sourceSettings' && disabled
  return (
    <>
      {(['history', 'sourceSettings'] as const).map((key) => {
        const Icon = key === 'history' ? HistoryIcon : NetworkIcon
        return (
          <div
            key={key}
            className="before:mx-4 before:block before:h-px before:bg-border @min-[38rem]:before:mx-5"
          >
            <Button
              type="button"
              variant="ghost"
              className="grid min-h-15 w-full grid-cols-[auto_1fr_auto] justify-start gap-x-2 gap-y-1 rounded-none border-0 px-4 py-3.5 text-left whitespace-normal hover:bg-foreground/5 focus-visible:-outline-offset-2 @min-[32rem]:grid-cols-[auto_auto_1fr_auto] @min-[32rem]:gap-x-3 @min-[38rem]:px-5"
              aria-label={t(key)}
              aria-describedby={`login-${key}-summary`}
              aria-haspopup="dialog"
              disabled={disabled}
              onClick={() => setPanel(key)}
            >
              <Icon className="size-4.5 text-foreground/80" />
              <span>{t(key)}</span>
              <span
                id={`login-${key}-summary`}
                className="col-start-2 row-start-2 min-w-0 font-normal text-muted-foreground @min-[32rem]:col-start-3 @min-[32rem]:row-start-1 @min-[32rem]:text-right"
              >
                {key === 'sourceSettings' ? (
                  t(sourceLabels[source.mode])
                ) : summary ? (
                  <>
                    {t(success ? 'latestSuccess' : 'latestFailure')}{' '}
                    <time
                      dateTime={new Date(summary.loggedInAt).toISOString()}
                      className="inline-block tabular-nums @min-[32rem]:ml-1"
                    >
                      {format.format(summary.loggedInAt)}
                    </time>
                  </>
                ) : (
                  t('noHistory')
                )}
              </span>
              <ChevronRightIcon className="col-start-3 row-span-2 row-start-1 text-muted-foreground transition-colors duration-150 ease-out group-hover/button:text-foreground @min-[32rem]:col-start-4 @min-[32rem]:row-span-1" />
            </Button>
          </div>
        )
      })}
      {panel && (
        <L4AppDialogRoot
          open
          onOpenChange={(open) => {
            if (!open && !savingSource) setPanel(null)
          }}
        >
          <L4AppDialogContent
            className={panel === 'history' ? 'z-[120] max-w-2xl' : 'z-[120] max-w-md'}
            backdropClassName="z-[115]"
            showCloseButton={!savingSource}
          >
            <L4AppDialogHeader className="px-4 pt-4 pr-12">
              <L4AppDialogTitle>{t(panel)}</L4AppDialogTitle>
            </L4AppDialogHeader>
            {panel === 'sourceSettings' ? (
              <LoginSourceForm source={source} disabled={disabled} onSave={onSave} />
            ) : (
              <L4AppDialogBody>
                <div className="@container space-y-4 p-4">
                  <dl className="grid gap-3 @min-[34rem]:grid-cols-2">
                    {(
                      [
                        ['latestSuccess', success],
                        ['latestFailure', failure]
                      ] as const
                    ).map(([label, latest]) => (
                      <div key={label} className="min-w-0">
                        <dt className="text-muted-foreground">{t(label)}</dt>
                        <dd className="tabular-nums">
                          {latest ? (
                            <>
                              <time dateTime={new Date(latest.loggedInAt).toISOString()}>
                                {format.format(latest.loggedInAt)}
                              </time>
                              <span className="block break-all text-muted-foreground">
                                {t('historyIp')}：{latest.ip ?? t('unknownIp')}
                              </span>
                            </>
                          ) : (
                            t('noHistory')
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {t('activity')} ({records.length})
                    </h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={onRefresh}
                      disabled={disabled}
                    >
                      <RefreshCwIcon aria-hidden="true" />
                      {t('refreshActivity')}
                    </Button>
                  </div>
                  {error && (
                    <p role="alert" className="text-destructive">
                      {error}
                    </p>
                  )}
                  {records.length > 0 && (
                    <div className="max-h-80 overflow-auto rounded-lg border">
                      <table className="w-full table-fixed text-left text-sm">
                        <thead className="sticky top-0 bg-muted text-xs text-muted-foreground">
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
                              <td className="px-2 py-1.5 wrap-anywhere tabular-nums">
                                {format.format(record.loggedInAt)}
                              </td>
                              <td className="px-2 py-1.5">
                                {t(record.result === 'success' ? 'success' : 'wrongPassword')}
                              </td>
                              <td className="px-2 py-1.5 font-mono break-all">
                                {record.ip ?? t('unknownIp')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </L4AppDialogBody>
            )}
          </L4AppDialogContent>
        </L4AppDialogRoot>
      )}
    </>
  )
}

function LoginSourceForm({
  source,
  disabled,
  onSave
}: {
  source: L2LoginSource
  disabled: boolean
  onSave: SaveSource
}): React.JSX.Element {
  const { t } = useTranslation('auth')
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
    <>
      <L4AppDialogBody>
        <form
          id="login-source-form"
          className="space-y-3 p-4"
          onChange={() => setFeedback('')}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <fieldset className="min-w-0 space-y-3" disabled={disabled}>
            <label className="grid min-w-0 gap-1">
              {t('sourceMode')}
              <select
                className={selectClass}
                value={mode}
                onChange={(event) => setMode(event.target.value as L2LoginSource['mode'])}
              >
                {(['connection', 'selected', 'all'] as const).map((value) => (
                  <option key={value} value={value}>
                    {t(sourceLabels[value])}
                  </option>
                ))}
              </select>
            </label>
            {mode === 'selected' && (
              <label className="grid gap-1">
                {t('sourcePeers')}
                <Textarea
                  value={peers}
                  onChange={(event) => setPeers(event.target.value)}
                  spellCheck={false}
                  required
                />
              </label>
            )}
            {mode !== 'connection' && (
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
            )}
            <p className="text-muted-foreground">
              {t(mode === 'all' ? 'sourceRisk' : 'sourceHint')}
            </p>
          </fieldset>
          {feedback && <p role="status">{feedback}</p>}
        </form>
      </L4AppDialogBody>
      <L4AppDialogFooter>
        <L4AppDialogClose render={<Button variant="ghost" disabled={disabled} />}>
          {t('common:cancel')}
        </L4AppDialogClose>
        <Button type="submit" form="login-source-form" disabled={disabled}>
          {t('sourceSave')}
        </Button>
      </L4AppDialogFooter>
    </>
  )
}
