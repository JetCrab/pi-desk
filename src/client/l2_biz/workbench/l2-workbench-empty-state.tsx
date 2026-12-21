import { useTranslation } from 'react-i18next'
import { L4BrandIcon } from '@client/l4_foundation/ui/l4-brand-icon'
import { Button } from '@client/l4_foundation/ui/shadcn/button'

export function L2WorkbenchEmptyState({
  onOpenSidebar
}: {
  onOpenSidebar?: () => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  return (
    <div className="relative" data-testid="workbench-empty-session">
      <L4BrandIcon size={128} imprint />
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
