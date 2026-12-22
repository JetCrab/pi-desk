import { useState } from 'react'
import { CircleAlertIcon, CircleCheckIcon, PlayIcon, RotateCwIcon, XIcon } from 'lucide-react'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import type { L2McpCheck } from '../hooks/l2-use-pi-settings'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'
import { L2PiSettingsError } from './l2-pi-settings-fields'

export function L2McpCheckResult({
  name,
  check,
  disabled,
  onCheck,
  onEdit
}: {
  name: string
  check?: L2McpCheck
  disabled: boolean
  onCheck: () => void
  onEdit: () => void
}): React.JSX.Element {
  const t = useL2PiSettingsText()
  const [expanded, setExpanded] = useState<boolean | null>(null)
  if (!check || check.loading) {
    return (
      <Button
        type="button"
        variant="ghost"
        className="justify-self-center gap-1 px-1 @min-[36rem]/mcp:-ml-2 @min-[36rem]/mcp:justify-self-start @min-[36rem]/mcp:gap-2 @min-[36rem]/mcp:px-2"
        disabled={disabled || check?.loading}
        aria-label={`${t(check ? '正在测试连接…' : '测试连接')} · ${name}`}
        title={t(check ? '连接请求最多等待 10 秒；凭据命令可能延长检查时间。' : '测试连接')}
        onClick={onCheck}
      >
        {check ? <L4LoadingSpinner aria-hidden="true" /> : <PlayIcon aria-hidden="true" />}
        <span className="@max-[36rem]/mcp:hidden">{t(check ? '测试中' : '测试连接')}</span>
        {!check && <span className="@min-[36rem]/mcp:hidden">{t('测试')}</span>}
      </Button>
    )
  }
  const open = expanded ?? Boolean(check.error)
  const Icon = check.error ? CircleAlertIcon : CircleCheckIcon
  const label = t(check.error ? '测试失败' : '测试通过')
  return (
    <>
      <div
        className="flex items-center justify-center @min-[36rem]/mcp:-ml-2 @min-[36rem]/mcp:justify-start"
        role="status"
      >
        <Button
          type="button"
          variant="ghost"
          className="px-2"
          aria-expanded={open}
          aria-label={`${label} · ${name}`}
          title={label}
          onClick={() => setExpanded(!open)}
        >
          <span
            className={cn(
              'flex items-center gap-2',
              check.error ? 'text-destructive' : 'text-emerald-700 dark:text-emerald-400'
            )}
          >
            <Icon aria-hidden="true" />
            <span className="@max-[36rem]/mcp:hidden">{label}</span>
          </span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          disabled={disabled}
          aria-label={`${t('重新测试')} · ${name}`}
          title={t('重新测试')}
          onClick={onCheck}
        >
          <RotateCwIcon aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
      {open && (
        <section
          aria-label={`${t('连接测试结果')} · ${name}`}
          className="col-span-full row-start-2 my-2 flex min-w-0 flex-wrap items-start gap-2 rounded-lg bg-muted p-3"
        >
          <div className="min-w-0 flex-1 basis-48 space-y-2">
            <L2PiSettingsError message={check.error} />
            {check.output && (
              <details className="text-sm">
                <summary className="w-fit cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {t('查看详细输出')}
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto font-mono text-sm break-all whitespace-pre-wrap">
                  {check.output}
                </pre>
              </details>
            )}
            <p className="text-xs text-muted-foreground">
              {t('检查连接已关闭，当前聊天会话状态未改变。')}
            </p>
          </div>
          {check.error && (
            <Button variant="outline" disabled={disabled} onClick={onEdit}>
              {t('编辑服务')}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('关闭结果')}
            onClick={() => setExpanded(false)}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </section>
      )}
    </>
  )
}
