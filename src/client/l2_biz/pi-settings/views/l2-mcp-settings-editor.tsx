import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  FolderIcon,
  GlobeIcon,
  LayersIcon,
  TerminalIcon,
  Trash2Icon,
  Undo2Icon
} from 'lucide-react'
import type { L2McpSettings } from '@common/l2_biz/pi-settings/l2-pi-settings-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { Switch } from '@client/l4_foundation/ui/shadcn/switch'
import { Textarea } from '@client/l4_foundation/ui/shadcn/textarea'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@client/l4_foundation/ui/shadcn/collapsible'
import type { L2McpEditor, L2PiSettingsController } from '../hooks/l2-use-pi-settings'
import { l2McpConnectionLabel, type L2McpDraft } from '../l2-pi-settings-model'
import { useL2PiSettingsText } from '../l2-pi-settings-locale'
import { L2PiSettingsError, L2PiSettingsSelect } from './l2-pi-settings-fields'
import { L2McpKeyValues } from './l2-mcp-key-values'
import { L2McpImport } from './l2-mcp-import'

export function L2McpSettingsEditor({
  editor,
  scopeLabel,
  cwd,
  settings,
  pending,
  saving,
  error,
  onDraft,
  onJson,
  onOverwrite,
  onSave,
  onCancel,
  onRemove
}: {
  editor: L2McpEditor
  scopeLabel: string
  cwd: string | null
  settings: L2McpSettings
  pending: boolean
  saving: boolean
  error: L2PiSettingsController['error']
  onDraft: (patch: Partial<L2McpDraft>) => void
  onJson: (text: string) => void
  onOverwrite: (value: boolean) => void
  onSave: (testConnection?: boolean) => void
  onCancel: () => void
  onRemove: (name: string) => void
}): React.JSX.Element {
  const t = useL2PiSettingsText()
  const id = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  useEffect(() => {
    if (error && error.field !== 'json')
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [error])
  const draft = editor.kind === 'manual' ? editor.draft : null
  const names = editor.kind === 'json' && editor.preview ? Object.keys(editor.preview) : []
  const collisions = names.filter((name) => Object.hasOwn(settings.local, name)).length
  const title = t(
    editor.kind === 'json' ? '导入 JSON' : draft?.originalName ? '服务配置' : '添加服务'
  )
  const savedName = draft?.originalName
  const restore = Boolean(cwd && savedName && Object.hasOwn(settings.inherited, savedName))
  const removeLabel = t(restore ? '恢复全局配置' : '删除服务')
  const fieldId = (name: string): string => `${id}-${name}`
  const field = (
    key: string,
    label: string,
    control: ReactNode,
    note?: string
  ): React.JSX.Element => (
    <div className="grid min-w-0 gap-1.5 @min-[36rem]/mcp:grid-cols-[8.25rem_minmax(0,1fr)] @min-[36rem]/mcp:gap-3">
      <label htmlFor={fieldId(key)} className="text-sm font-medium @min-[36rem]/mcp:pt-1.5">
        {t(label)}
        {note && (
          <span className="ml-2 text-xs font-normal text-muted-foreground @min-[36rem]/mcp:mt-0.5 @min-[36rem]/mcp:ml-0 @min-[36rem]/mcp:block">
            {t(note)}
          </span>
        )}
      </label>
      <div className="min-w-0 space-y-1">
        {control}
        <L2PiSettingsError
          id={fieldId(`${key}-error`)}
          message={error?.field === key ? error.message : null}
        />
      </div>
    </div>
  )
  const textInput = (
    key: 'name' | 'command' | 'url' | 'description',
    label: string
  ): React.JSX.Element =>
    field(
      key,
      label,
      <Input
        id={fieldId(key)}
        className={key === 'command' || key === 'url' ? 'font-mono' : undefined}
        value={draft?.[key] ?? ''}
        disabled={pending}
        aria-invalid={error?.field === key}
        aria-describedby={error?.field === key ? fieldId(`${key}-error`) : undefined}
        onChange={(event) => onDraft({ [key]: event.target.value })}
      />
    )
  return (
    <form
      ref={formRef}
      aria-label={title}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
    >
      <header className="flex shrink-0 items-center gap-2 border-b px-4 py-3 @min-[36rem]/mcp:gap-3 @min-[36rem]/mcp:px-6 @min-[36rem]/mcp:py-5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-ml-1.5 text-muted-foreground"
          aria-label={t('返回服务列表')}
          disabled={pending}
          onClick={onCancel}
        >
          <ArrowLeftIcon aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1 @min-[36rem]/mcp:flex @min-[36rem]/mcp:flex-wrap @min-[36rem]/mcp:items-center @min-[36rem]/mcp:gap-x-3">
          <h3 className="text-base font-semibold wrap-anywhere @min-[36rem]/mcp:text-lg">
            {savedName ?? title}
          </h3>
          <span
            className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground @min-[36rem]/mcp:text-[0.8125rem]"
            title={cwd ?? scopeLabel}
          >
            {cwd ? (
              <FolderIcon className="size-4 shrink-0" />
            ) : (
              <LayersIcon className="size-4 shrink-0" />
            )}
            <span className="truncate">{scopeLabel}</span>
          </span>
        </div>
        {draft && (
          <label className="flex min-h-8 shrink-0 cursor-pointer items-center gap-2 text-sm">
            <span className="@max-[23rem]/mcp:sr-only">{t('启用服务')}</span>
            <Switch
              aria-label={t('启用服务')}
              className="cursor-pointer after:-inset-x-1 data-[size=default]:h-[calc(1rem+2px)] data-[size=default]:w-8"
              checked={draft.enabled}
              disabled={pending}
              onCheckedChange={(enabled) => onDraft({ enabled })}
            />
          </label>
        )}
      </header>
      {editor.kind === 'json' ? (
        <L2McpImport
          editor={editor}
          settings={settings}
          collisions={collisions}
          disabled={pending}
          error={error?.field === 'json' ? error.message : null}
          onJson={onJson}
          onOverwrite={onOverwrite}
        />
      ) : (
        draft && (
          <div className="pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[47.5rem] space-y-4 p-4 @min-[36rem]/mcp:space-y-5 @min-[36rem]/mcp:px-6 @min-[36rem]/mcp:py-7">
              {!savedName && textInput('name', '服务名称')}
              {draft.transport === 'inherit' ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t('继承全局连接')}</p>
                  {savedName && settings.inherited[savedName] && (
                    <p className="font-mono text-sm break-all text-muted-foreground">
                      {l2McpConnectionLabel(settings.inherited[savedName])}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {t('连接参数沿用全局，仅保存本项目的启用和工具设置。')}
                  </p>
                </div>
              ) : (
                <>
                  {field(
                    'transport',
                    '连接方式',
                    <div
                      role="group"
                      aria-label={t('连接方式')}
                      className="flex min-w-0 gap-0.5 rounded-lg bg-secondary p-0.5 @min-[36rem]/mcp:w-fit"
                    >
                      {(['stdio', 'http'] as const).map((transport) => {
                        const Icon = transport === 'stdio' ? TerminalIcon : GlobeIcon
                        return (
                          <Button
                            key={transport}
                            id={draft.transport === transport ? fieldId('transport') : undefined}
                            type="button"
                            variant="ghost"
                            className="min-w-0 flex-1 rounded-md px-3 whitespace-normal text-muted-foreground aria-pressed:bg-background aria-pressed:shadow-sm @min-[36rem]/mcp:flex-none"
                            aria-pressed={draft.transport === transport}
                            disabled={pending}
                            onClick={() => onDraft({ transport })}
                          >
                            <Icon aria-hidden="true" />
                            {transport === 'stdio' ? t('本地程序') : 'HTTP'}
                          </Button>
                        )
                      })}
                    </div>
                  )}
                  {draft.transport === 'stdio' ? (
                    <>
                      {textInput('command', '启动程序')}
                      {field(
                        'args',
                        '启动参数',
                        <Textarea
                          id={fieldId('args')}
                          className="min-h-26 font-mono"
                          spellCheck={false}
                          value={draft.args}
                          disabled={pending}
                          onChange={(event) => onDraft({ args: event.target.value })}
                        />,
                        '每行一个'
                      )}
                    </>
                  ) : (
                    textInput('url', 'HTTP 地址')
                  )}
                  {(['env', 'headers'] as const).map((key) => {
                    if (
                      key !== (draft.transport === 'stdio' ? 'env' : 'headers') &&
                      error?.field !== key
                    )
                      return null
                    return (
                      <L2McpKeyValues
                        key={key}
                        id={fieldId(key)}
                        label={t(key === 'env' ? '环境变量' : '请求头')}
                        rows={draft[key]}
                        disabled={pending}
                        error={error?.field === key ? error.message : null}
                        onChange={(rows) => onDraft({ [key]: rows })}
                      />
                    )
                  })}
                  {cwd && Object.hasOwn(settings.inherited, draft.name.trim()) && (
                    <p className="text-sm text-muted-foreground">
                      {t('本项目的完整定义会整体替换同名全局配置。')}
                    </p>
                  )}
                </>
              )}
              <Collapsible
                className="border-t pt-3"
                open={advancedOpen || error?.field === 'advanced'}
                onOpenChange={setAdvancedOpen}
              >
                <CollapsibleTrigger
                  type="button"
                  className="group flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-sm font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ChevronRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 transition-transform group-data-panel-open:rotate-90"
                  />
                  {t('高级设置')}
                  <span className="ml-auto text-right text-xs font-normal text-muted-foreground group-data-panel-open:hidden @max-[22rem]/mcp:hidden">
                    {t('工具使用方式、其他配置')}
                  </span>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 pt-4">
                  {draft.transport !== 'inherit' && textInput('description', '服务说明（可选）')}
                  {field(
                    'exposure',
                    '工具使用方式',
                    <L2PiSettingsSelect
                      id={fieldId('exposure')}
                      label={t('工具使用方式')}
                      value={draft.exposure}
                      disabled={pending}
                      options={[
                        { value: '', label: t('沿用默认') },
                        { value: 'codemode', label: t('通过脚本调用') },
                        { value: 'deferred', label: t('按需发现') },
                        { value: 'direct', label: t('直接使用') },
                        { value: 'hidden', label: t('隐藏') },
                        ...(!['', 'codemode', 'deferred', 'direct', 'hidden'].includes(
                          draft.exposure
                        )
                          ? [{ value: draft.exposure, label: draft.exposure }]
                          : [])
                      ]}
                      onChange={(exposure) => onDraft({ exposure })}
                    />
                  )}
                  {field(
                    'advanced',
                    '其他配置（JSON）',
                    <Textarea
                      id={fieldId('advanced')}
                      onFocus={() => setAdvancedOpen(true)}
                      value={draft.advanced}
                      disabled={pending}
                      className="min-h-40 font-mono"
                      spellCheck={false}
                      aria-invalid={error?.field === 'advanced'}
                      aria-describedby={
                        error?.field === 'advanced' ? fieldId('advanced-error') : undefined
                      }
                      onChange={(event) => onDraft({ advanced: event.target.value })}
                    />
                  )}
                </CollapsibleContent>
              </Collapsible>
            </div>
          </div>
        )
      )}
      {error?.field === 'save' && (
        <div className="max-h-24 overflow-y-auto px-4 pb-2">
          <L2PiSettingsError message={error.message} />
        </div>
      )}
      <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-4 py-3 @min-[36rem]/mcp:px-6 @min-[36rem]/mcp:py-4">
        {savedName && Object.hasOwn(settings.local, savedName) && (
          <Button
            type="button"
            variant="ghost"
            className={
              restore
                ? 'mr-auto text-muted-foreground'
                : 'mr-auto text-destructive hover:text-destructive'
            }
            aria-label={removeLabel}
            title={removeLabel}
            disabled={pending}
            onClick={() => onRemove(savedName)}
          >
            {restore ? <Undo2Icon aria-hidden="true" /> : <Trash2Icon aria-hidden="true" />}
            <span className="@max-[36rem]/mcp:hidden">{removeLabel}</span>
          </Button>
        )}
        <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
          {t('取消')}
        </Button>
        {draft && (
          <Button
            type="button"
            variant="outline"
            disabled={pending || !draft.enabled || settings.projectTrusted === false}
            onClick={() => onSave(true)}
          >
            {t('保存并测试')}
          </Button>
        )}
        <Button
          type="submit"
          disabled={
            pending ||
            (editor.kind === 'json' && (!editor.preview || (collisions > 0 && !editor.overwrite)))
          }
        >
          {saving && <L4LoadingSpinner aria-hidden="true" />}
          {saving
            ? t('保存中…')
            : editor.kind === 'json'
              ? names.length
                ? t('导入 {count} 个服务').replace('{count}', String(names.length))
                : t('导入')
              : t('保存')}
        </Button>
      </footer>
    </form>
  )
}
