'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronRightIcon,
  HardDriveDownloadIcon,
  HardDriveUploadIcon,
  InfoIcon
} from 'lucide-react'
import {
  L4AppDialogBody,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle,
  L4AppDialogTrigger
} from '@client/l4_foundation/ui/l4-app-dialog'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { L4LoadingState } from '@client/l4_foundation/ui/loading/l4-loading-state'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L2EnvironmentTransferDialog } from './views/l2-environment-transfer-dialog'
import { createL2EnvironmentBiz, downloadL2EnvironmentBlob } from './l2-environment-biz'
import {
  activeL2EnvironmentOperation,
  buildL2EnvironmentImport,
  L2EnvironmentRuntime,
  selectedL2EnvironmentItems
} from './l2-environment-runtime'
import { L2EnvironmentNotices, L2EnvironmentPreview } from './views/l2-environment-preview'

const phaseLabels: Record<string, string> = {
  'awaiting-maintenance': 'phaseWaiting',
  'archiving-offline': 'phaseArchive',
  'applying-offline': 'phaseApplying',
  'archive-ready': 'phaseArchiveReady',
  'import-completed': 'phaseImportComplete',
  'desktop-staged-restart-required': 'phaseDesktopPending',
  interrupted: 'phaseInterrupted',
  'maintenance-failed': 'phaseFailed',
  'restart-rejected': 'phaseFailed',
  uploaded: 'phaseUploaded'
}

export function L2EnvironmentSettings({ clientId }: { clientId: string }): React.JSX.Element {
  const { t } = useTranslation('settings')
  const runtime = useMemo(
    () => new L2EnvironmentRuntime(createL2EnvironmentBiz(clientId)),
    [clientId]
  )
  const state = useSyncExternalStore(runtime.subscribe, runtime.getSnapshot, runtime.getSnapshot)
  useEffect(() => {
    runtime.start()
    return runtime.dispose
  }, [runtime])
  const [confirming, setConfirming] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const exportButton = useRef<HTMLButtonElement>(null)
  const importButton = useRef<HTMLButtonElement>(null)
  const previewHeading = useRef<HTMLHeadingElement>(null)
  const active = activeL2EnvironmentOperation(state)
  const busy = state.pending !== null || active
  const { exportDraft, preview, operation } = state
  const dialog = exportOpen ? 'export' : state.file && !preview ? 'import' : null
  const importInput = preview
    ? buildL2EnvironmentImport(preview, state.selectedIds, state.targets, state.overwrite)
    : null
  const conflicts = preview
    ? selectedL2EnvironmentItems(preview, state.selectedIds).some(
        (item) => item.conflicts.length > 0
      )
    : false
  const mappingsComplete = Boolean(importInput?.mappings.every((mapping) => mapping.to))
  const importValid = Boolean(
    state.previewFresh &&
    importInput?.selectedIds.length &&
    mappingsComplete &&
    (!conflicts || state.overwrite)
  )
  const canRestart = state.capabilities?.canRestart === true
  const pendingText =
    state.pending === 'export'
      ? 'preparing'
      : state.pending === 'import'
        ? 'importing'
        : state.pending === 'preview'
          ? 'previewing'
          : state.pending === 'cancel'
            ? 'cancelling'
            : state.pending === 'download'
              ? 'downloading'
              : null

  const invalidateConfirmation = (): void => setConfirming(false)

  return (
    <section aria-labelledby="environment-title" className="@container min-w-0 space-y-2">
      <header className="flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h3
          id="environment-title"
          tabIndex={-1}
          className="rounded-sm text-sm font-semibold focus-visible:outline-ring"
        >
          {t('environmentBackup')}
        </h3>
        <L4AppDialogRoot>
          <L4AppDialogTrigger
            render={<Button variant="ghost" className="-mr-2 gap-1.5 text-muted-foreground" />}
          >
            <InfoIcon />
            {t('environment.scopeTitle')}
          </L4AppDialogTrigger>
          <L4AppDialogContent className="z-[120]" backdropClassName="z-[115]">
            <L4AppDialogHeader className="px-4 pt-4 pr-12">
              <L4AppDialogTitle>{t('environment.scopeTitle')}</L4AppDialogTitle>
            </L4AppDialogHeader>
            <L4AppDialogBody>
              <div className="space-y-3 p-4">
                <p>{t('environment.description')}</p>
                <p className="text-muted-foreground">{t('environment.scope')}</p>
              </div>
            </L4AppDialogBody>
          </L4AppDialogContent>
        </L4AppDialogRoot>
      </header>
      {!state.capabilities && state.pending !== 'load' ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t('environment.capabilitiesFailed')}</p>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void runtime.load()}
          >
            {t('common:retry')}
          </Button>
        </div>
      ) : null}
      {state.error && !dialog ? (
        <p
          role="alert"
          className="break-words rounded-lg border border-destructive/40 p-3 text-sm text-destructive [overflow-wrap:anywhere]"
        >
          {state.error}
        </p>
      ) : null}
      {state.notice && !(dialog && state.notice === 'unknown-outcome') ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t(
            state.notice === 'unknown-outcome'
              ? 'environment.unknownOutcome'
              : state.notice === 'poll-stopped'
                ? 'environment.pollStopped'
                : 'environment.operationExpired'
          )}
        </p>
      ) : null}
      {pendingText && !dialog ? (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <L4LoadingSpinner aria-hidden="true" className="size-4" />
          {t(`environment.${pendingText}`)}
        </p>
      ) : null}
      {state.operationId ? (
        <section
          aria-label={t('environment.operationTitle')}
          className="space-y-3 rounded-xl border bg-muted/40 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {t(
                state.operationId.kind === 'export'
                  ? 'environment.exportKind'
                  : state.operationId.kind === 'import'
                    ? 'environment.importKind'
                    : 'environment.operationTitle'
              )}
            </h3>
            {operation ? (
              <p role="status" className="text-sm">
                {t(
                  `environment.${operation.phase === 'desktop-staged-restart-required' ? 'phaseDesktopPending' : operation.status}`
                )}
              </p>
            ) : (
              <L4LoadingState compact className="justify-start py-0">
                {t('environment.querying')}
              </L4LoadingState>
            )}
          </div>
          {operation?.phase ? (
            <p role="status" className="break-words text-sm text-muted-foreground">
              {t('environment.phase', {
                phase: t(`environment.${phaseLabels[operation.phase] ?? operation.status}`)
              })}
            </p>
          ) : null}
          {operation?.error ? (
            <p role="alert" className="break-words text-sm text-destructive">
              {operation.error}
            </p>
          ) : null}
          <L2EnvironmentNotices
            title={t('environment.warnings')}
            values={operation?.warnings ?? []}
          />
          <p className="text-sm text-muted-foreground">{t('environment.operationHint')}</p>
          {active && !state.polling && !state.pending ? (
            <Button type="button" variant="outline" onClick={runtime.resumePolling}>
              {t('environment.resume')}
            </Button>
          ) : null}
          {operation?.kind === 'export' && operation.status === 'ready' ? (
            <Button
              type="button"
              disabled={state.pending !== null}
              onClick={() => {
                void runtime.download().then((blob) => {
                  if (blob) downloadL2EnvironmentBlob(blob)
                })
              }}
            >
              {t('environment.download')}
            </Button>
          ) : null}
          {operation?.kind === 'import' && operation.status === 'completed' ? (
            <p className="text-sm">
              {t(
                operation.phase === 'desktop-staged-restart-required'
                  ? 'environment.desktopPending'
                  : 'environment.importCompleted'
              )}
            </p>
          ) : null}
        </section>
      ) : null}
      {!preview ? (
        <div
          className="grid gap-2 @min-[38rem]:grid-cols-2 @min-[38rem]:gap-4"
          aria-busy={state.pending === 'load'}
        >
          {[
            {
              ref: exportButton,
              title: t('environment.exportTitle'),
              summary: t('environment.exportSummary'),
              Icon: HardDriveDownloadIcon,
              disabled: !canRestart,
              onClick: () => {
                runtime.resetExportDraft()
                setExportOpen(true)
              }
            },
            {
              ref: importButton,
              title: t('environment.importTitle'),
              summary: t('environment.importSummary'),
              Icon: HardDriveUploadIcon,
              disabled: !state.capabilities,
              onClick: () => fileInput.current?.click()
            }
          ].map(({ ref, title, summary, Icon, disabled, onClick }) => (
            <Button
              key={title}
              ref={ref}
              type="button"
              variant="outline"
              aria-label={title}
              disabled={busy || disabled}
              onClick={onClick}
              className="min-w-0 justify-start gap-3 rounded-xl px-4 py-3.5 text-left whitespace-normal @min-[44rem]:gap-4 @min-[44rem]:px-5 @min-[44rem]:py-5.5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent @min-[44rem]:size-11 @min-[44rem]:rounded-xl">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 space-y-1">
                <span className="block font-semibold">{title}</span>
                <span className="block font-normal text-pretty text-muted-foreground">
                  {summary}
                </span>
              </span>
              <ChevronRightIcon className="ml-auto text-muted-foreground" />
            </Button>
          ))}
          <input
            ref={fileInput}
            hidden
            type="file"
            id="environment-package"
            aria-label={t('environment.file')}
            disabled={busy || !state.capabilities}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) runtime.setFile(file)
            }}
          />
        </div>
      ) : null}
      {state.pending === 'load' && !state.capabilities && !state.operationId ? (
        <L4LoadingState compact className="justify-start py-0">
          {t('common:loading')}
        </L4LoadingState>
      ) : null}
      {state.capabilities && !state.capabilities.desktopAvailable ? (
        <p className="text-sm text-muted-foreground">{t('environment.desktopScope')}</p>
      ) : null}
      {state.capabilities && !canRestart ? (
        <p className="rounded-xl border bg-muted p-4 text-sm">{t('environment.unsupported')}</p>
      ) : null}
      {dialog ? (
        <L2EnvironmentTransferDialog
          mode={dialog}
          draft={exportDraft}
          password={state.password}
          file={state.file}
          busy={state.pending !== null}
          error={state.error}
          unknownOutcome={dialog === 'export' && state.notice === 'unknown-outcome'}
          onEditExport={runtime.editExport}
          onEditPassword={runtime.editPassword}
          onClose={() => {
            if (dialog === 'export') {
              runtime.resetExportDraft()
              setExportOpen(false)
            } else runtime.setFile(null)
          }}
          onSubmit={() => {
            if (dialog === 'export')
              void runtime.export().then((accepted) => {
                if (accepted) setExportOpen(false)
              })
            else void runtime.preview()
          }}
          finalFocus={() =>
            dialog === 'export'
              ? exportButton.current
              : (previewHeading.current ?? importButton.current)
          }
        />
      ) : null}
      {preview ? (
        <section
          aria-labelledby="environment-import-title"
          className="min-w-0 space-y-4 border-t pt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              ref={previewHeading}
              id="environment-import-title"
              tabIndex={-1}
              className="break-all text-sm font-semibold"
            >
              {state.file?.name}
            </h3>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                invalidateConfirmation()
                void runtime.cancelPreview()
              }}
            >
              {t('environment.cancelPreview')}
            </Button>
          </div>
          <L2EnvironmentPreview
            preview={preview}
            previewFresh={state.previewFresh}
            selectedIds={state.selectedIds}
            targets={state.targets}
            overwrite={state.overwrite}
            browser={state.browser}
            disabled={busy}
            onSelect={(ids, checked) => {
              invalidateConfirmation()
              runtime.select(ids, checked)
            }}
            onTarget={(from, to) => {
              invalidateConfirmation()
              runtime.setTarget(from, to)
            }}
            onOverwrite={(checked) => {
              invalidateConfirmation()
              runtime.setOverwrite(checked)
            }}
            onBrowse={(from, cwd) => void runtime.browse(from, cwd)}
            onCloseBrowser={runtime.closeBrowser}
          />
          {!state.previewFresh ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t('environment.previewStale')}
            </p>
          ) : !importValid ? (
            <p className="text-sm text-muted-foreground">{t('environment.selectionRequired')}</p>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={busy || !mappingsComplete}
            onClick={() => {
              invalidateConfirmation()
              void runtime.preview()
            }}
          >
            {t('environment.updatePreview')}
          </Button>
          {confirming ? (
            <section
              className="space-y-3 rounded-xl border p-4"
              aria-labelledby="environment-confirm-title"
            >
              <h3 id="environment-confirm-title" className="text-sm font-semibold">
                {t('environment.confirmTitle')}
              </h3>
              <p className="text-sm">
                {t('environment.confirmHint', { count: importInput?.selectedIds.length ?? 0 })}
              </p>
              {state.overwrite ? (
                <p className="text-sm font-medium">{t('environment.overwriteConfirm')}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy || !canRestart || !importValid}
                  onClick={() => {
                    void runtime.apply().then(() => setConfirming(false))
                  }}
                >
                  {t('environment.confirmApply')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                >
                  {t('common:cancel')}
                </Button>
              </div>
            </section>
          ) : (
            <Button
              type="button"
              disabled={busy || !canRestart || !importValid}
              onClick={() => setConfirming(true)}
            >
              {t('environment.prepareApply')}
            </Button>
          )}
        </section>
      ) : null}
    </section>
  )
}
