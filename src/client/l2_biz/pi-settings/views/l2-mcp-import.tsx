import { useId } from 'react'
import { GlobeIcon, LinkIcon, TerminalIcon } from 'lucide-react'
import type { L2McpSettings } from '@common/l2_biz/pi-settings/l2-pi-settings-contract'
import { Textarea } from '@client/l4_foundation/ui/shadcn/textarea'
import type { L2McpEditor } from '../hooks/l2-use-pi-settings'
import { isL2McpShorthand } from '../l2-pi-settings-model'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'
import { L2PiSettingsError } from './l2-pi-settings-fields'

export function L2McpImport({
  editor,
  settings,
  collisions,
  disabled,
  error,
  onJson,
  onOverwrite
}: {
  editor: Extract<L2McpEditor, { kind: 'json' }>
  settings: L2McpSettings
  collisions: number
  disabled: boolean
  error: string | null
  onJson: (text: string) => void
  onOverwrite: (value: boolean) => void
}): React.JSX.Element {
  const t = useL2PiSettingsText()
  const id = useId()
  return (
    <div className="pi-desk-chat-scrollbar grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-4 @min-[42rem]/mcp:grid-cols-[1.15fr_1fr] @min-[42rem]/mcp:grid-rows-[minmax(0,1fr)] @min-[42rem]/mcp:gap-6 @min-[42rem]/mcp:p-6">
      <div className="flex min-w-0 flex-col gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {t('配置 JSON')}
        </label>
        <Textarea
          id={id}
          value={editor.text}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          spellCheck={false}
          className="min-h-52 field-sizing-fixed resize-none font-mono @min-[42rem]/mcp:min-h-24 @min-[42rem]/mcp:flex-1"
          placeholder={'{ "mcpServers": { "docs": { "url": "https://example.com/mcp" } } }'}
          onChange={(event) => onJson(event.target.value)}
        />
        <L2PiSettingsError id={`${id}-error`} message={error} />
      </div>
      <section aria-label={t('待保存服务')} className="flex min-h-0 min-w-0 flex-col gap-3 text-sm">
        <h4 className="font-medium">{t('导入预览')}</h4>
        {editor.preview ? (
          <>
            <ul className="pi-desk-chat-scrollbar divide-y border-b @min-[42rem]/mcp:overflow-y-auto">
              {Object.entries(editor.preview).map(([name, config]) => {
                const replace = Object.hasOwn(settings.local, name)
                const inherit = isL2McpShorthand(config)
                const Icon = inherit ? LinkIcon : config.url ? GlobeIcon : TerminalIcon
                const action = replace
                  ? '替换已有配置'
                  : Object.hasOwn(settings.inherited, name)
                    ? '覆盖全局（仅本项目）'
                    : '新增'
                return (
                  <li key={name} className="flex flex-wrap items-center gap-2 py-3">
                    <Icon
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-label={t(
                        inherit ? '继承全局连接' : config.url ? 'HTTP 地址' : '本地程序'
                      )}
                    />
                    <span className="min-w-0 font-medium wrap-anywhere">{name}</span>
                    {config.enabled === false && (
                      <span className="text-xs text-muted-foreground">{t('已停用')}</span>
                    )}
                    <span
                      className={
                        replace ? 'ml-auto text-destructive' : 'ml-auto text-muted-foreground'
                      }
                    >
                      {t(action)}
                    </span>
                  </li>
                )
              })}
            </ul>
            {collisions > 0 && (
              <label className="flex min-h-8 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={editor.overwrite}
                  disabled={disabled}
                  className="size-4 shrink-0 accent-primary"
                  onChange={(event) => onOverwrite(event.target.checked)}
                />
                {t('允许替换 {count} 个同名服务').replace('{count}', String(collisions))}
              </label>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">{t('仅接受包含 mcpServers 的标准 JSON。')}</p>
        )}
      </section>
    </div>
  )
}
