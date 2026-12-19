import { useTranslation } from 'react-i18next'
import {
  L4AppDialogRoot,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogTitle,
  L4AppDialogDescription,
  L4AppDialogBody,
  L4AppDialogFooter
} from '@client/l4_foundation/ui/l4-app-dialog'
import { L4PasswordInput } from '@client/l4_foundation/ui/l4-password-input'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Checkbox } from '@client/l4_foundation/ui/shadcn/checkbox'
import type { L2EnvironmentState } from '../l2-environment-runtime'

type ExportDraft = L2EnvironmentState['exportDraft']

export function L2EnvironmentTransferDialog({
  mode,
  draft,
  file,
  password,
  busy,
  error,
  unknownOutcome,
  onClose,
  onSubmit,
  onEditExport,
  onEditPassword,
  finalFocus
}: {
  mode: 'export' | 'import'
  draft: ExportDraft
  file: File | null
  password: string
  busy: boolean
  error: string | null
  unknownOutcome: boolean
  onClose: () => void
  onSubmit: () => void
  onEditExport: (patch: Partial<ExportDraft>) => void
  onEditPassword: (password: string) => void
  finalFocus: () => HTMLElement | null
}): React.JSX.Element {
  const { t } = useTranslation('settings')
  const exporting = mode === 'export'
  const mismatch = Boolean(draft.confirmation && draft.password !== draft.confirmation)
  const valid = exporting
    ? Boolean(draft.password && draft.confirmation && !mismatch)
    : Boolean(file && password)
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open, details) => {
        if (!open && busy) details.cancel()
        else if (!open) onClose()
      }}
    >
      <L4AppDialogContent
        className="z-[150]"
        backdropClassName="z-[140]"
        showCloseButton={!busy}
        finalFocus={finalFocus}
      >
        <L4AppDialogHeader className="px-4 pt-4 pr-12">
          <L4AppDialogTitle>
            {t(exporting ? 'environment.exportTitle' : 'environment.importTitle')}
          </L4AppDialogTitle>
          <L4AppDialogDescription>
            {t(exporting ? 'environment.exportHint' : 'environment.importHint')}
          </L4AppDialogDescription>
        </L4AppDialogHeader>
        <L4AppDialogBody>
          <form
            id="environment-transfer-form"
            className="space-y-4 p-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (valid && !busy) onSubmit()
            }}
          >
            {exporting ? (
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                <label className="flex min-h-8 items-center gap-2">
                  <Checkbox
                    checked={draft.includeSessions}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      onEditExport({ includeSessions: checked === true })
                    }
                  />
                  {t('environment.includeSessions')}
                </label>
                <label className="flex min-h-8 items-center gap-2">
                  <Checkbox
                    checked={draft.includePluginData}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      onEditExport({ includePluginData: checked === true })
                    }
                  />
                  {t('environment.includePluginData')}
                </label>
              </div>
            ) : (
              <p className="break-all rounded-lg bg-muted px-3 py-2">{file?.name}</p>
            )}
            <div className="space-y-1">
              <label className="text-sm font-medium" htmlFor={`environment-${mode}-password`}>
                {t('environment.password')}
              </label>
              <L4PasswordInput
                id={`environment-${mode}-password`}
                autoComplete={exporting ? 'new-password' : 'off'}
                required
                maxLength={4096}
                disabled={busy}
                value={exporting ? draft.password : password}
                onChange={(event) =>
                  exporting
                    ? onEditExport({ password: event.target.value })
                    : onEditPassword(event.target.value)
                }
              />
            </div>
            {exporting ? (
              <div className="space-y-1">
                <label className="text-sm font-medium" htmlFor="environment-export-confirmation">
                  {t('environment.confirmation')}
                </label>
                <L4PasswordInput
                  id="environment-export-confirmation"
                  autoComplete="new-password"
                  required
                  maxLength={4096}
                  disabled={busy}
                  value={draft.confirmation}
                  aria-invalid={mismatch}
                  onChange={(event) => onEditExport({ confirmation: event.target.value })}
                />
                {mismatch ? (
                  <p className="text-sm text-destructive">{t('environment.mismatch')}</p>
                ) : null}
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="break-words text-sm text-destructive">
                {error}
              </p>
            ) : null}
            {unknownOutcome ? (
              <p role="status" className="text-sm text-muted-foreground">
                {t('environment.unknownOutcome')}
              </p>
            ) : null}
          </form>
        </L4AppDialogBody>
        <L4AppDialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button type="submit" form="environment-transfer-form" disabled={busy || !valid}>
            {busy ? <L4LoadingSpinner aria-hidden="true" /> : null}
            {t(exporting ? 'environment.startExport' : 'environment.preview')}
          </Button>
        </L4AppDialogFooter>
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}
