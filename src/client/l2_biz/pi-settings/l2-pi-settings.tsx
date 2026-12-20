'use client'

import { FileJsonIcon, FolderIcon, LayersIcon, PlusIcon } from 'lucide-react'
import { useMemo } from 'react'
import type { BrowserBeforeLeaveHandler } from '@jetcrab/pi-desk-sdk/browser'
import { useL4AppSocket } from '@client/l4_foundation/realtime/app-socket/l4-app-socket'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { useL2PiSettings } from './hooks/l2-use-pi-settings'
import { useL2PiSettingsText } from './l2-pi-settings-locale'
import { L2PiSettingsError, L2PiSettingsSelect } from './views/l2-pi-settings-fields'
import { L2McpSettingsList } from './views/l2-mcp-settings-list'
import { L2McpSettingsEditor } from './views/l2-mcp-settings-editor'
import { L2McpSettingsEmpty } from './views/l2-mcp-settings-empty'

export interface L2PiSettingsProps {
  projects: readonly { cwd: string; projectName: string }[]
  focusedCwd: string | null
  onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
}

export function L2PiSettings({
  projects,
  focusedCwd,
  onBeforeLeaveChange
}: L2PiSettingsProps): React.JSX.Element {
  const { clientId } = useL4AppSocket()
  const state = useL2PiSettings(clientId, onBeforeLeaveChange)
  const t = useL2PiSettingsText()
  const scopeOptions = useMemo(() => {
    const unique = new Map<string, { cwd: string; projectName: string }>()
    for (const project of projects) {
      const normalized = project.cwd.replaceAll('\\', '/').replace(/\/+$/, '')
      const key =
        /^[a-zA-Z]:\//.test(normalized) || normalized.startsWith('//')
          ? normalized.toLowerCase()
          : normalized
      if (!unique.has(key)) unique.set(key, project)
    }
    return [...unique.values()].sort(
      (a, b) => Number(b.cwd === focusedCwd) - Number(a.cwd === focusedCwd)
    )
  }, [projects, focusedCwd])
  const { mcp, rows, editor, displayCwd } = state
  const scopeLabel =
    displayCwd === null
      ? t('全局配置')
      : (scopeOptions.find((project) => project.cwd === displayCwd)?.projectName ?? displayCwd)
  const disabled = state.pending || !state.ready
  const addManually = (): void => {
    state.startManual()
  }
  const importJson = (): void => {
    state.updateJson('')
  }

  return (
    <section aria-label="MCP" className="@container/mcp flex h-full min-h-0 min-w-0 flex-col">
      {state.dialog}
      {!editor && (
        <header className="flex shrink-0 flex-wrap items-center gap-2 px-4 pt-4 pb-3 @min-[36rem]/mcp:gap-4 @min-[36rem]/mcp:px-6 @min-[36rem]/mcp:py-5">
          <div className="min-w-20 flex-1 @min-[36rem]/mcp:max-w-64 @min-[36rem]/mcp:flex-none">
            <L2PiSettingsSelect
              label={t('配置范围')}
              icon={
                state.cwd === null ? (
                  <LayersIcon aria-hidden="true" />
                ) : (
                  <FolderIcon aria-hidden="true" />
                )
              }
              value={state.cwd ?? ''}
              disabled={state.pending}
              options={[
                { value: '', label: t('全局配置') },
                ...scopeOptions.map((project) => ({
                  value: project.cwd,
                  label: `${project.projectName}${project.cwd === focusedCwd ? ` · ${t('当前项目')}` : ''}`
                }))
              ]}
              onChange={(value) => void state.setCwd(value || null)}
            />
          </div>
          {state.loading && mcp ? (
            <L4LoadingSpinner
              role="status"
              aria-label={t('正在读取配置…')}
              className="size-4 text-muted-foreground"
            />
          ) : (
            rows.length > 0 && (
              <span className="hidden text-[0.8125rem] text-muted-foreground tabular-nums @min-[40rem]/mcp:inline">
                {t('{count} 个服务 · {enabled} 个已启用')
                  .replace('{count}', String(rows.length))
                  .replace(
                    '{enabled}',
                    String(rows.filter((row) => row.config.enabled !== false).length)
                  )}
              </span>
            )
          )}
          {rows.length > 0 && (
            <div className="ml-auto flex flex-wrap justify-end gap-2 @max-[23rem]/mcp:[&_svg]:hidden">
              <Button variant="outline" disabled={disabled} onClick={importJson}>
                <FileJsonIcon aria-hidden="true" />
                {t('导入 JSON')}
              </Button>
              <Button disabled={disabled} onClick={addManually}>
                <PlusIcon aria-hidden="true" />
                {t('添加服务')}
              </Button>
            </div>
          )}
        </header>
      )}
      {state.notice && (
        <p
          role="status"
          className="shrink-0 px-4 pb-3 text-sm text-muted-foreground @min-[36rem]/mcp:px-6"
        >
          {t(state.notice)}
        </p>
      )}
      {mcp?.projectTrusted === false && (
        <p className="shrink-0 px-4 py-2 text-sm text-muted-foreground @min-[36rem]/mcp:px-6">
          {t('本项目尚未受信任，不能执行检查；仍可编辑和保存配置。')}
        </p>
      )}
      {mcp && mcp.diagnostics.length > 0 && (
        <div className="max-h-32 shrink-0 space-y-2 overflow-y-auto px-4 py-2 @min-[36rem]/mcp:px-6">
          {mcp.diagnostics.map((item, index) => (
            <L2PiSettingsError
              key={index}
              message={`${item.name ? `${item.name}：` : ''}${item.message}`}
            />
          ))}
        </div>
      )}
      {state.loadError && (
        <div className="space-y-3 p-4">
          <L2PiSettingsError message={state.loadError} />
          <Button variant="outline" onClick={state.retry} disabled={state.loading}>
            {t('重试')}
          </Button>
        </div>
      )}
      {state.loading && !mcp && <L4LoadingState>{t('正在读取配置…')}</L4LoadingState>}
      {mcp && (
        <div
          aria-busy={state.loading}
          className={editor ? 'hidden' : 'flex min-h-0 min-w-0 flex-1 flex-col'}
        >
          {!editor && state.error && (
            <div className="px-4 pb-3 @min-[36rem]/mcp:px-6">
              <L2PiSettingsError message={state.error.message} />
            </div>
          )}
          {rows.length > 0 ? (
            <L2McpSettingsList
              key={displayCwd}
              rows={rows}
              checks={state.checks}
              pending={disabled}
              canCheck={mcp.projectTrusted !== false}
              onCheck={(name) => void state.runCheck(name)}
              onEnabled={(row, enabled) => void state.setEnabled(row, enabled)}
              onSelect={state.startManual}
            />
          ) : (
            <L2McpSettingsEmpty pending={disabled} onAdd={addManually} onImport={importJson} />
          )}
        </div>
      )}
      {editor && mcp && (
        <L2McpSettingsEditor
          editor={editor}
          scopeLabel={scopeLabel}
          cwd={displayCwd}
          settings={mcp}
          pending={disabled}
          saving={state.pending}
          error={state.error}
          onDraft={state.updateDraft}
          onJson={state.updateJson}
          onOverwrite={state.setOverwrite}
          onSave={(testConnection) => void state.saveEditor(testConnection)}
          onCancel={() => void state.cancelEdit()}
          onRemove={(name) => void state.remove(name)}
        />
      )}
    </section>
  )
}
