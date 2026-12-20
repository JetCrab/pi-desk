'use client'

import { useState } from 'react'
import {
  ArrowUpIcon,
  EllipsisIcon,
  PanelsTopLeftIcon,
  RotateCcwIcon,
  Trash2Icon
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { useTranslation } from 'react-i18next'
import type { L2PluginManagementItem } from '@common/l2_biz/plugin/l2-plugin-management-contract'
import { selectL4LocalizedText } from '@common/l4_foundation/locale/l4-localized-text'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Switch } from '@client/l4_foundation/ui/shadcn/switch'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@client/l4_foundation/ui/shadcn/collapsible'

export type L2PluginManagementControlAction = 'reload' | 'update' | 'remove' | 'enable' | 'disable'

interface L2PluginManagementControlsProps {
  plugin: L2PluginManagementItem
  displayName: string
  disabled: boolean
  pending: boolean
  showUpdate?: boolean
  onDetail?: () => void
  onAction: (action: L2PluginManagementControlAction) => void
}

export function L2PluginManagementControls({
  plugin,
  displayName,
  disabled,
  pending,
  showUpdate = true,
  onDetail,
  onAction
}: L2PluginManagementControlsProps): React.JSX.Element {
  const { t } = useTranslation('pluginManagement')
  const [open, setOpen] = useState(false)
  const enabled = plugin.status !== 'disabled'
  const blocked = disabled || pending
  const canUpdate = showUpdate && plugin.kind !== 'extension' && plugin.updateAvailable
  const updateLabel = plugin.availableVersion
    ? `${t('update')} v${plugin.availableVersion}`
    : t('update')
  const run = (action: L2PluginManagementControlAction): void => {
    setOpen(false)
    onAction(action)
  }
  const reload = (
    <Button
      variant={onDetail ? 'ghost' : 'outline'}
      aria-label={t('reloadSource', { name: displayName })}
      disabled={blocked}
      onClick={() => run('reload')}
    >
      <RotateCcwIcon />
      {t('reloadOne')}
    </Button>
  )
  const remove =
    plugin.kind !== 'extension' ? (
      <Button
        variant="ghost"
        className="text-destructive hover:text-destructive"
        aria-label={t('removeNamed', { name: displayName })}
        disabled={blocked}
        onClick={() => run('remove')}
      >
        {onDetail ? <Trash2Icon /> : null}
        {t('remove')}
      </Button>
    ) : null
  if (!onDetail) {
    return (
      <div className="flex w-full flex-wrap items-center justify-end gap-2">
        {remove}
        <span className="flex-1" />
        <Button
          variant="outline"
          disabled={blocked}
          onClick={() => onAction(enabled ? 'disable' : 'enable')}
        >
          {t(enabled ? 'disable' : 'enable')}
        </Button>
        {reload}
        {canUpdate ? (
          <Button disabled={blocked} onClick={() => onAction('update')}>
            {t('update')}
          </Button>
        ) : null}
      </div>
    )
  }
  return (
    <>
      {canUpdate ? (
        <Button
          size="sm"
          variant="ghost"
          className="col-start-2 row-start-1 gap-1 bg-blue-600/10 px-2 text-[0.8125rem] text-blue-700 hover:bg-blue-600/15 hover:text-blue-700 dark:text-blue-300 dark:hover:text-blue-300"
          title={updateLabel}
          aria-label={updateLabel}
          disabled={blocked}
          onClick={() => onAction('update')}
        >
          <ArrowUpIcon className="size-3.5" />
          <span className="@max-lg/plugins:hidden">{t('update')}</span>
          {plugin.availableVersion ? (
            <span className="tabular-nums @max-3xl/plugins:hidden">v{plugin.availableVersion}</span>
          ) : null}
        </Button>
      ) : null}
      <label
        className="col-start-4 row-start-1 flex min-h-8 cursor-pointer items-center"
        title={t(enabled ? 'enabled' : 'disabled')}
      >
        <Switch
          checked={enabled}
          aria-label={t('togglePlugin', { name: displayName })}
          disabled={disabled || pending}
          onCheckedChange={(checked) => onAction(checked ? 'enable' : 'disable')}
        />
      </label>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              size="icon"
              variant="ghost"
              className="col-start-5 row-start-1 text-muted-foreground"
              aria-label={t('moreNamed', { name: displayName })}
              title={t('more')}
            />
          }
        >
          <EllipsisIcon className="size-[1.125rem]" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          positionerClassName="z-[120]"
          className="w-fit min-w-40 gap-0.5 p-1 [&_button]:justify-start"
        >
          <Button
            variant="ghost"
            onClick={() => {
              setOpen(false)
              onDetail()
            }}
          >
            <PanelsTopLeftIcon />
            {t('pluginDetails')}
          </Button>
          {reload}
          {remove ? (
            <>
              <div className="my-1 border-t" />
              {remove}
            </>
          ) : null}
        </PopoverContent>
      </Popover>
    </>
  )
}

export function L2PluginManagementFeedback({
  plugin,
  requestError,
  browserError,
  compactUpdate,
  onRetry
}: {
  plugin: L2PluginManagementItem
  compactUpdate?: boolean
  requestError?: string
  browserError: string | null
  onRetry?: () => void
}): React.JSX.Element | null {
  const { t } = useTranslation('pluginManagement')
  const { locale } = useL4Region()
  const phase = plugin.operation?.phase
  const messages = [
    requestError,
    phase === 'failed' ? plugin.operation?.message : null,
    plugin.error ? selectL4LocalizedText(plugin.error.message, locale) : null,
    browserError,
    plugin.updateError ? t('itemCheckFailed', { error: plugin.updateError }) : null
  ].filter(
    (message, index, all): message is string => Boolean(message) && all.indexOf(message) === index
  )
  if (!messages.length && (!phase || compactUpdate) && plugin.status !== 'failed') return null
  return (
    <div className="space-y-1">
      {messages.length ? (
        <div className="flex flex-wrap items-start gap-2 border-l-2 border-destructive pl-3">
          <div className="min-w-0 flex-1">
            <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">
              {messages[0]!.split('\n')[0]}
            </p>
            <Collapsible className="text-sm">
              <CollapsibleTrigger className="min-h-8 cursor-pointer py-1 text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t('errorDetails')}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="pi-desk-chat-scrollbar max-h-60 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {messages.join('\n\n')}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          </div>
          {onRetry ? (
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(phase && phase !== 'failed')}
              onClick={onRetry}
            >
              {t('retry')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {!messages.length && plugin.status === 'failed' ? (
        <p className="text-sm text-destructive">{t('notLoaded')}</p>
      ) : null}
      {!compactUpdate && phase && phase !== 'failed' ? (
        <p
          role="status"
          className="flex items-start gap-2 text-sm text-muted-foreground [overflow-wrap:anywhere]"
        >
          {phase !== 'waiting' ? <L4LoadingSpinner className="mt-0.5 size-4 shrink-0" /> : null}
          <span>
            {t(`phase_${phase}`)}
            {plugin.operation?.message ? ` · ${plugin.operation.message}` : ''}
          </span>
        </p>
      ) : null}
    </div>
  )
}
