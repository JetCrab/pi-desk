import { GlobeIcon, PencilIcon, TerminalIcon } from 'lucide-react'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Switch } from '@client/l4_foundation/ui/shadcn/switch'
import type { L2McpCheck } from '../hooks/l2-use-pi-settings'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'
import { l2McpConnectionLabel, type L2McpSettingsRow } from '../l2-pi-settings-model'
import { L2McpCheckResult } from './l2-mcp-check-result'

const columns =
  'grid items-center gap-x-2 grid-cols-[minmax(0,1fr)_4.25rem_2.5rem] @min-[36rem]/mcp:grid-cols-[minmax(0,1fr)_8.5rem_4rem_3.5rem] @min-[46rem]/mcp:grid-cols-[minmax(0,1fr)_15%_18%_10%_8%] @min-[36rem]/mcp:px-3'

export function L2McpSettingsList({
  rows,
  checks,
  pending,
  canCheck,
  onSelect,
  onEnabled,
  onCheck
}: {
  rows: readonly L2McpSettingsRow[]
  checks: ReadonlyMap<string, L2McpCheck>
  pending: boolean
  canCheck: boolean
  onSelect: (row: L2McpSettingsRow) => void
  onEnabled: (row: L2McpSettingsRow, enabled: boolean) => void
  onCheck: (name: string) => void
}): React.JSX.Element {
  const t = useL2PiSettingsText()
  return (
    <div className="pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-4 @min-[36rem]/mcp:px-6">
      <div
        aria-hidden="true"
        className={cn(
          columns,
          'sticky top-0 z-10 min-h-8 rounded-lg bg-secondary py-1 text-xs font-medium text-muted-foreground @max-[36rem]/mcp:hidden'
        )}
      >
        <span>{t('服务')}</span>
        <span className="@max-[46rem]/mcp:hidden">{t('连接方式')}</span>
        <span>{t('连接测试')}</span>
        <span className="text-center">{t('启用')}</span>
        <span className="text-center">{t('编辑')}</span>
      </div>
      {pending && !rows.length && <L4LoadingState compact>{t('正在读取配置…')}</L4LoadingState>}
      <ul aria-label={t('服务列表')} className="divide-y">
        {rows.map((row) => {
          const http = typeof row.config.url === 'string'
          const Icon = http ? GlobeIcon : TerminalIcon
          const enabled = row.config.enabled !== false
          const connection = l2McpConnectionLabel(row.config)
          const check = checks.get(row.name)
          return (
            <li
              key={row.name}
              className={cn(columns, 'min-h-20 py-2 @min-[36rem]/mcp:min-h-[4.75rem]')}
            >
              <button
                type="button"
                aria-label={`${t('配置服务')} · ${row.name}`}
                disabled={pending}
                onClick={() => onSelect(row)}
                className={cn(
                  'group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default @min-[36rem]/mcp:gap-3',
                  !enabled && 'text-muted-foreground'
                )}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-secondary @max-[23rem]/mcp:hidden @min-[36rem]/mcp:size-9">
                  <Icon aria-hidden="true" className="size-4 @min-[36rem]/mcp:size-[1.125rem]" />
                </span>
                <span className="min-w-0 space-y-0.5">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold wrap-anywhere underline-offset-4 group-hover:underline @min-[36rem]/mcp:text-[0.9375rem]">
                      {row.name}
                    </span>
                    {row.source !== '全局' && (
                      <span className="text-xs text-muted-foreground">{t(row.source)}</span>
                    )}
                  </span>
                  <span
                    title={connection}
                    className="block truncate font-mono text-xs text-muted-foreground @min-[36rem]/mcp:text-[0.8125rem]"
                  >
                    {connection}
                  </span>
                </span>
              </button>
              <span className="text-sm text-muted-foreground @max-[46rem]/mcp:hidden">
                {http ? 'HTTP' : t('本地程序')}
              </span>
              {enabled ? (
                <L2McpCheckResult
                  key={check?.loading ? 'checking' : 'result'}
                  name={row.name}
                  check={check}
                  disabled={pending || !canCheck}
                  onCheck={() => onCheck(row.name)}
                  onEdit={() => onSelect(row)}
                />
              ) : (
                <span
                  aria-label={t('已停用')}
                  className="text-sm text-muted-foreground @max-[36rem]/mcp:text-center"
                >
                  —
                </span>
              )}
              <Switch
                aria-label={`${t('启用服务')} · ${row.name}`}
                className="cursor-pointer justify-self-center after:-inset-x-1 data-[size=default]:h-[calc(1rem+2px)] data-[size=default]:w-8"
                checked={enabled}
                disabled={pending}
                onCheckedChange={(value) => onEnabled(row, value)}
              />
              <Button
                variant="ghost"
                size="icon"
                className="justify-self-center text-muted-foreground @max-[36rem]/mcp:hidden"
                aria-label={`${t('编辑')} · ${row.name}`}
                title={t('编辑')}
                disabled={pending}
                onClick={() => onSelect(row)}
              >
                <PencilIcon aria-hidden="true" />
              </Button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
