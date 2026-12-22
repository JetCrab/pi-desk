import { ArrowDownIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import type { L3Transfer } from './l3-preview-resource'
import { L3FileStack } from './views/l3-file-stack'
import styles from './l3-file-loading.module.css'

export function l3FileSize(bytes: number): string {
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export function L3FileLoading({
  path,
  progress,
  label,
  onCancel
}: {
  path?: string
  progress?: L3Transfer
  label?: string
  onCancel?: () => void
}): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  if (!path) {
    return (
      <div
        className="pi-desk-wait flex size-full items-center justify-center gap-2 text-sm text-muted-foreground"
        role="status"
      >
        <L4LoadingSpinner className="size-4" />
        {label ?? t('loadingFile')}
      </div>
    )
  }
  const name = path.split(/[\\/]/).at(-1) ?? path
  const complete = progress?.total != null && progress.loaded >= progress.total
  const status = label ?? t(complete ? 'preparingPreview' : 'loadingFile')
  const percent = progress?.total && !complete ? (progress.loaded / progress.total) * 100 : null
  return (
    <div className={styles.host}>
      <div className={`${styles.content} ${progress || label ? '' : 'pi-desk-wait'}`}>
        <div className={styles.art} data-busy={percent === null}>
          <L3FileStack name={name} />
        </div>
        <div className={styles.name} title={name}>
          {name}
        </div>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={`${name} · ${status}`}
          aria-valuenow={percent === null ? undefined : Math.floor(percent)}
        >
          <div
            key={percent === null ? 'waiting' : 'transfer'}
            className={styles.bar}
            style={percent === null ? undefined : { width: `${percent}%` }}
          />
        </div>
        {progress && !complete ? (
          <div className={styles.details}>
            <span className="inline-flex items-center gap-1.5">
              {percent !== null ? (
                <strong className={styles.percent}>{Math.floor(percent)}%</strong>
              ) : null}
              {l3FileSize(progress.loaded)}
              {progress.total ? (
                <>
                  <span className="opacity-60">/</span>
                  {l3FileSize(progress.total)}
                </>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1">
              <ArrowDownIcon className="size-3.5" aria-hidden="true" />
              {progress.speed === null ? '— KB/s' : `${l3FileSize(progress.speed)}/s`}
            </span>
          </div>
        ) : (
          <div className={styles.phase} role="status">
            {status}
          </div>
        )}
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            className="pointer-events-auto mt-6 min-h-8 rounded-full bg-foreground/2 px-4 text-[0.8125rem] text-muted-foreground hover:text-foreground"
            onClick={onCancel}
          >
            {t('cancelLoading')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export function L3FileCancelled({ onRetry }: { onRetry: () => void }): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  return (
    <div className="flex size-full flex-col items-center justify-center gap-4 text-sm text-muted-foreground">
      <p role="status">{t('previewCancelled')}</p>
      <Button
        type="button"
        className="pointer-events-auto rounded-full px-4"
        variant="outline"
        onClick={onRetry}
      >
        {t('readAgain')}
      </Button>
    </div>
  )
}
