'use client'

import {
  ArrowLeftIcon,
  BotIcon,
  CheckIcon,
  FolderIcon,
  FolderOpenIcon,
  GlobeIcon,
  InfoIcon,
  LayersIcon,
  MessagesSquareIcon,
  SearchIcon
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { L3CapabilityModeNames } from '@common/l3_modules/capability-modes/l3-capability-modes-contract'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4SearchSelect } from '@client/l4_foundation/ui/l4-search-select'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import { L4ChoiceGroup } from '@client/l4_foundation/ui/l4-choice-group'
import type { L2ProjectModelDefaultSettingsState } from '../hooks/l2-use-project-model-default-settings'
import { Field, FixedSelect } from './l2-model-settings-form'
import styles from './l2-project-default.module.css'

const THINKING_LABELS = {
  off: 'thinkingOff',
  minimal: 'thinkingMinimal',
  low: 'thinkingLow',
  medium: 'thinkingMedium',
  high: 'thinkingHigh',
  xhigh: 'thinkingXhigh',
  max: 'thinkingMax'
} as const

function modelKey(provider: string, modelId: string): string {
  return JSON.stringify([provider, modelId])
}

function projectPath(cwd: string): { name: string; parent: string } {
  const path = cwd.replace(/[\\/]+$/, '')
  const split = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  if (split < 0) return { name: cwd, parent: '' }
  const parent = path.slice(0, split)
  return {
    name: path.slice(split + 1),
    parent: !parent || /^[a-z]:$/i.test(parent) ? path.slice(0, split + 1) : parent
  }
}

function RequestError({
  message,
  onRetry,
  disabled = false
}: {
  message: string | null
  onRetry: () => void
  disabled?: boolean
}): React.JSX.Element | null {
  const { t } = useTranslation('common')
  if (!message) return null
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p role="alert" className="min-w-0 flex-1 break-words text-destructive">
        {message}
      </p>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onRetry}>
        {t('retry')}
      </Button>
    </div>
  )
}

export function L2ProjectModelDefaultSettings({
  state,
  modeNames
}: {
  state: L2ProjectModelDefaultSettingsState
  modeNames: L3CapabilityModeNames
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [query, setQuery] = useState('')
  const [mobileDetail, setMobileDetail] = useState(false)
  const global = state.cwd === null
  const selectedModel = state.models.find(
    (model) =>
      model.provider === state.selection?.provider && model.modelId === state.selection.modelId
  )
  const applicablePresets = state.presets.filter((preset) =>
    state.models.some(
      (model) =>
        model.provider === preset.provider &&
        model.modelId === preset.modelId &&
        model.thinkingLevels.includes(preset.thinkingLevel)
    )
  )
  const search = query.trim().toLocaleLowerCase()
  const visibleDirectories = state.directories.filter((directory) =>
    directory.cwd.toLocaleLowerCase().includes(search)
  )
  const modeLabel = global ? t('projectGlobalDefaultMode') : t('projectDefaultMode')
  const ScopeIcon = global ? GlobeIcon : FolderOpenIcon
  const modelOptions = state.models.map((model) => ({
    value: modelKey(model.provider, model.modelId),
    label: model.name || model.modelId,
    description: model.provider
  }))
  const reading = state.modeLoading || state.projectLoading
  const modelDisabled = !state.modelReady || state.saving
  const modeDisabled = !state.modeReady || state.saving
  const missingMode =
    typeof state.defaultMode === 'string' && !Object.hasOwn(modeNames, state.defaultMode)
  const modeOptions = [
    ...(!global ? [{ value: 'follow', label: t('projectModeFollowGlobal') }] : []),
    { value: 'all', label: t('projectModeAllEnabled') },
    ...Object.entries(modeNames).map(([key, name]) => ({ value: `mode:${key}`, label: name })),
    ...(missingMode
      ? [
          {
            value: `mode:${state.defaultMode}`,
            label: t('projectModeMissing', { key: state.defaultMode })
          }
        ]
      : [])
  ]

  async function selectProject(cwd: string | null): Promise<void> {
    if (await state.selectProject(cwd)) setMobileDetail(true)
  }

  return (
    <section
      aria-label={t('projectDefault')}
      className="@container/project-default h-full min-h-0 overflow-hidden"
    >
      <div className={styles.workspace} data-detail={mobileDetail || undefined}>
        <aside aria-label={t('projectList')} className={styles.list}>
          <div className="relative mb-2 shrink-0 @[33rem]/project-default:mx-3 @[33rem]/project-default:mt-3">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={query}
              aria-label={t('projectSearch')}
              placeholder={t('projectSearch')}
              className="h-9 border-border bg-background pl-8.5"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing || state.saving) return
                const first = visibleDirectories[0]
                if (first) void selectProject(first.cwd)
              }}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            aria-current={global ? 'true' : undefined}
            disabled={state.saving}
            className="min-h-10 justify-start gap-2.5 px-3 text-left whitespace-normal @[33rem]/project-default:mx-2"
            onClick={() => void selectProject(null)}
          >
            <GlobeIcon aria-hidden="true" />
            <span className="min-w-0 flex-1">{t('projectGlobalReference')}</span>
            {global && <CheckIcon aria-hidden="true" />}
          </Button>
          <h3 className="mt-2 mb-1 flex shrink-0 items-center gap-2 border-t px-3 pt-3.5 pb-1 text-xs text-muted-foreground @[33rem]/project-default:mx-3.5 @[33rem]/project-default:px-1.5">
            {t('project')}
            {!state.directoriesLoading && !state.directoriesError && (
              <span className="tabular-nums">{visibleDirectories.length}</span>
            )}
          </h3>
          <div className="pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto pb-2 @[33rem]/project-default:px-2">
            {state.directoriesLoading && state.directories.length === 0 ? (
              <div
                aria-busy="true"
                className="pi-desk-wait space-y-3 px-3 py-2"
                aria-label={t('projectList')}
              >
                <div className="h-4 w-1/2 rounded bg-muted" />
                <div className="h-3 rounded bg-muted" />
              </div>
            ) : state.directoriesError ? (
              <div className="px-3 py-6">
                <RequestError message={state.directoriesError} onRetry={state.retryDirectories} />
              </div>
            ) : visibleDirectories.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {search ? t('projectNoMatches') : t('projectEmpty')}
              </p>
            ) : (
              <div className="space-y-1">
                {visibleDirectories.map(({ cwd, sessionCount }) => {
                  const selected = cwd === state.cwd
                  const Folder = selected ? FolderOpenIcon : FolderIcon
                  const { name, parent } = projectPath(cwd)
                  const sessions = t('projectSessionCount', { count: sessionCount })
                  return (
                    <Button
                      key={cwd}
                      type="button"
                      variant="ghost"
                      title={cwd}
                      aria-label={`${name} · ${cwd} · ${sessions}`}
                      aria-current={selected ? 'true' : undefined}
                      disabled={state.saving}
                      className="flex min-h-14 w-full items-start justify-start gap-2.5 px-3 py-2 text-left focus-visible:-outline-offset-2"
                      onClick={() => void selectProject(cwd)}
                    >
                      <Folder
                        aria-hidden="true"
                        className={cn('mt-0.5', !selected && 'text-muted-foreground')}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 truncate">{name}</span>
                          <span
                            title={sessions}
                            className="flex items-center gap-1 text-xs font-normal text-muted-foreground tabular-nums"
                          >
                            <MessagesSquareIcon aria-hidden="true" className="size-3.5" />
                            {sessionCount}
                          </span>
                        </span>
                        {parent && (
                          <span
                            dir="rtl"
                            className="mt-0.5 block truncate text-left text-xs font-normal text-muted-foreground"
                          >
                            <bdi dir="ltr">{parent}</bdi>
                          </span>
                        )}
                      </span>
                    </Button>
                  )
                })}
              </div>
            )}
          </div>
        </aside>
        <section aria-labelledby="project-default-heading" className={styles.editor}>
          <div className="pi-desk-chat-scrollbar min-h-0 flex-1 overflow-y-auto">
            <header className="flex items-center gap-3.5 pt-2.5 pb-6" aria-busy={reading}>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('backProjectList')}
                className="-ml-2 @[33rem]/project-default:hidden"
                onClick={() => setMobileDetail(false)}
              >
                <ArrowLeftIcon aria-hidden="true" className="size-5" />
              </Button>
              <span className="hidden size-11 shrink-0 place-items-center rounded-lg bg-muted @[33rem]/project-default:grid">
                <ScopeIcon aria-hidden="true" className="size-5.5" />
              </span>
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h3 id="project-default-heading" className="text-lg font-semibold">
                  {state.cwd === null ? t('projectGlobalReference') : projectPath(state.cwd).name}
                </h3>
                <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                  {state.cwd ?? t('projectGlobalDescription')}
                </p>
              </div>
              {reading && (
                <L4LoadingSpinner
                  className="pi-desk-wait size-4 text-muted-foreground"
                  aria-label={t('projectLoading')}
                />
              )}
            </header>
            <section
              className={cn(styles.section, 'space-y-3')}
              aria-label={t('projectDefaultModel')}
            >
              <div className={styles.row}>
                <h4>
                  <BotIcon aria-hidden="true" />
                  {t('projectDefaultModel')}
                </h4>
                {global ? (
                  <span className="text-sm text-muted-foreground">
                    {t('projectModelManagedByPi')}
                  </span>
                ) : (
                  <L4ChoiceGroup
                    label={t('projectDefaultSource')}
                    value={!state.modelKnown ? '' : state.fixed ? 'fixed' : 'global'}
                    layout="segmented"
                    disabled={modelDisabled}
                    options={[
                      { value: 'global', label: t('projectFollowGlobal') },
                      { value: 'fixed', label: t('projectFixed') }
                    ]}
                    onChange={(value) => state.changeFixed(value === 'fixed')}
                  />
                )}
              </div>
              {!global && (
                <>
                  <RequestError
                    message={state.projectError}
                    onRetry={state.retryProject}
                    disabled={state.projectLoading || state.saving}
                  />
                  {state.modelKnown && !state.fixed && (
                    <p className="text-sm text-muted-foreground">
                      {t('projectFollowGlobalDescription')}
                    </p>
                  )}
                  {state.fixed && (
                    <fieldset
                      disabled={modelDisabled}
                      aria-busy={state.projectLoading}
                      className="mt-5 min-w-0 space-y-5"
                    >
                      <div className={styles.fields}>
                        <Field label={t('projectModel')}>
                          <L4SearchSelect
                            value={
                              state.selection
                                ? modelKey(state.selection.provider, state.selection.modelId)
                                : ''
                            }
                            options={modelOptions}
                            ariaLabel={t('projectDefaultModel')}
                            searchPlaceholder={t('modelSearch')}
                            disabled={modelDisabled || state.models.length === 0}
                            onChange={(value) => {
                              const model = state.models.find(
                                (item) => modelKey(item.provider, item.modelId) === value
                              )
                              if (model) state.selectModel(model)
                            }}
                          />
                        </Field>
                        <Field label={t('thinkingLevel')}>
                          <FixedSelect
                            value={state.selection?.thinkingLevel ?? ''}
                            options={(selectedModel?.thinkingLevels ?? []).map((level) => ({
                              value: level,
                              label: t(THINKING_LABELS[level])
                            }))}
                            ariaLabel={t('projectDefaultThinking')}
                            allowEmpty={false}
                            onChange={state.selectThinking}
                          />
                        </Field>
                      </div>
                      {applicablePresets.length > 0 ? (
                        <div>
                          <p className="text-sm font-medium">{t('modelPresets')}</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {applicablePresets.map((preset, index) => {
                              const model = state.models.find(
                                (item) =>
                                  item.provider === preset.provider &&
                                  item.modelId === preset.modelId
                              )
                              const active =
                                model === selectedModel &&
                                state.selection?.thinkingLevel === preset.thinkingLevel
                              return (
                                <Button
                                  key={`${preset.provider}/${preset.modelId}/${preset.thinkingLevel}/${index}`}
                                  type="button"
                                  variant="secondary"
                                  aria-pressed={active}
                                  disabled={modelDisabled}
                                  className="min-h-8 max-w-full gap-1.5 px-2.5 text-left text-[0.8125rem] whitespace-normal aria-pressed:border-ring aria-pressed:bg-card"
                                  onClick={() => state.applyPreset(preset)}
                                >
                                  <span
                                    className="size-2 shrink-0 rounded-full bg-current"
                                    style={preset.color ? { color: preset.color } : undefined}
                                  />
                                  <span className="min-w-0 break-all">
                                    {model?.name || preset.modelId} ·{' '}
                                    {t(THINKING_LABELS[preset.thinkingLevel])}
                                  </span>
                                  {active && <CheckIcon aria-hidden="true" className="size-3.5" />}
                                </Button>
                              )
                            })}
                          </div>
                        </div>
                      ) : null}
                    </fieldset>
                  )}
                  <RequestError
                    message={state.presetsError}
                    onRetry={state.retryPresets}
                    disabled={state.saving}
                  />
                </>
              )}
              {state.saveErrors.model ? (
                <p role="alert" className="break-words text-sm text-destructive">
                  {t('projectOwnerSaveFailed', {
                    owner: t('projectDefaultModel'),
                    message: state.saveErrors.model
                  })}
                </p>
              ) : null}
            </section>
            <section
              className={cn(
                styles.section,
                'space-y-3',
                state.projectLoading && !state.modelKnown && 'invisible'
              )}
              aria-label={modeLabel}
            >
              <div className={styles.row}>
                <h4>
                  <LayersIcon aria-hidden="true" />
                  {modeLabel}
                </h4>
                <L4SearchSelect
                  placeholder="—"
                  value={
                    !state.modeKnown
                      ? ''
                      : state.defaultMode === undefined
                        ? global
                          ? 'all'
                          : 'follow'
                        : state.defaultMode === null
                          ? 'all'
                          : `mode:${state.defaultMode}`
                  }
                  options={modeOptions}
                  ariaLabel={modeLabel}
                  searchPlaceholder={t('projectModeSearch')}
                  disabled={modeDisabled}
                  onChange={(value) =>
                    state.changeDefaultMode(
                      value === 'follow' ? undefined : value === 'all' ? null : value.slice(5)
                    )
                  }
                />
              </div>
              <RequestError
                message={state.modeError}
                onRetry={state.retryMode}
                disabled={state.modeLoading || state.saving}
              />
              {missingMode ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {t('projectModeMissingDescription')}
                </p>
              ) : null}
              {state.saveErrors.mode ? (
                <p role="alert" className="break-words text-sm text-destructive">
                  {t('projectOwnerSaveFailed', {
                    owner: t('projectDefaultMode'),
                    message: state.saveErrors.mode
                  })}
                </p>
              ) : null}
            </section>
            <p className="flex items-start gap-2 pb-5 text-[0.8125rem] leading-relaxed text-muted-foreground">
              <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t('projectDefaultsApplyDescription')}
            </p>
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div role="status" className="min-w-0 text-sm text-muted-foreground">
              {state.savedOwners.length > 0 ? (
                <p>{t('projectOwnersSaved', { owners: state.savedOwners.join(', ') })}</p>
              ) : null}
              {state.saveErrors.model || state.saveErrors.mode ? (
                <p>{t('projectDefaultsRetryFailed')}</p>
              ) : state.dirty ? (
                <p>{t('projectDefaultsUnsaved')}</p>
              ) : null}
            </div>
            <Button
              type="button"
              className="ml-auto min-h-9 px-4"
              onClick={state.save}
              disabled={!state.canSave}
              aria-busy={state.saving}
            >
              {state.saving && <L4LoadingSpinner aria-hidden="true" />}
              {t('saveProjectDefault')}
            </Button>
          </footer>
        </section>
      </div>
      {state.dialog}
    </section>
  )
}
