import { ExternalLinkIcon, PanelRightOpenIcon, RefreshCwIcon, TerminalIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'

interface Props {
  canBrowseFiles: boolean
  disabled: boolean
  refreshing: boolean
  onPreview: () => void
  onPreviewWindow: () => void
  onOpenTerminal: () => void
  onRefresh: () => void
}

export function L2FileSidebarActions({
  canBrowseFiles,
  disabled,
  refreshing,
  onPreview,
  onPreviewWindow,
  onOpenTerminal,
  onRefresh
}: Props): React.JSX.Element {
  const { t } = useTranslation('workbench')
  return (
    <div
      role="group"
      aria-label={t('sidebarActions')}
      className="flex shrink-0 items-center gap-0.5 text-muted-foreground @max-[17rem]:w-full @min-[18.5rem]:gap-1"
    >
      <div className="flex items-center rounded-md bg-muted @max-[17rem]:mr-auto">
        <Button
          data-testid="project-preview-open"
          type="button"
          variant="ghost"
          size="sm"
          className="gap-1 px-1.5 text-foreground @min-[18.5rem]:px-2"
          title={t('projectPreview')}
          aria-label={t('projectPreview')}
          disabled={!canBrowseFiles}
          onClick={onPreview}
        >
          <PanelRightOpenIcon className="@min-[17rem]:@max-[21rem]:hidden" />
          {t('previewMode', { ns: 'projectFiles' })}
        </Button>
        <span className="h-4 w-px bg-foreground/15" />
        <Button
          data-testid="project-preview-window-open"
          type="button"
          variant="ghost"
          size="icon-sm"
          title={t('projectPreviewWindow')}
          aria-label={t('projectPreviewWindow')}
          disabled={!canBrowseFiles}
          onClick={onPreviewWindow}
        >
          <ExternalLinkIcon className="size-3.5" />
        </Button>
      </div>
      <Button
        data-testid="project-files-terminal-open"
        type="button"
        variant="ghost"
        size="icon-sm"
        title={t('newTerminal')}
        aria-label={t('newTerminal')}
        disabled={disabled}
        onClick={onOpenTerminal}
      >
        <TerminalIcon />
      </Button>
      <Button
        data-testid="project-files-refresh"
        type="button"
        variant="ghost"
        size="icon-sm"
        title={t('refreshFiles')}
        aria-label={t('refreshFiles')}
        disabled={!canBrowseFiles || refreshing}
        aria-busy={refreshing || undefined}
        onClick={onRefresh}
      >
        {refreshing ? <L4LoadingSpinner /> : <RefreshCwIcon />}
      </Button>
    </div>
  )
}
