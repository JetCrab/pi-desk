import { useTranslation } from 'react-i18next'
import { L4BrandIcon } from '@client/l4_foundation/ui/l4-brand-icon'
import { Button } from '@client/l4_foundation/ui/shadcn/button'

export function L2WorkbenchEmptyState({
  loading = false,
  onOpenSidebar
}: {
  loading?: boolean
  onOpenSidebar?: () => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const logo = <L4BrandIcon size={128} variant={loading ? 'shimmer' : 'imprint'} />
  if (loading) {
    return (
      <div
        role="status"
        aria-label={t('loading')}
        className="animate-in fade-in-0 fill-mode-both delay-500 duration-150 motion-reduce:duration-0"
      >
        {logo}
      </div>
    )
  }
  return (
    <div className="relative" data-testid="workbench-empty-session">
      {logo}
      {onOpenSidebar && (
        <Button
          variant="ghost"
          aria-label={t('showSessionMenu')}
          onClick={onOpenSidebar}
          className="absolute inset-0 size-full p-0"
        />
      )}
    </div>
  )
}
