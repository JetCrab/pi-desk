import {
  ArchiveIcon,
  BellIcon,
  BlocksIcon,
  BotIcon,
  BoxesIcon,
  CableIcon,
  ChevronDownIcon,
  Clock3Icon,
  EyeIcon,
  FolderCogIcon,
  HardDriveIcon,
  ImageIcon,
  InfoIcon,
  LanguagesIcon,
  LayersIcon,
  MessageSquarePlusIcon,
  PaletteIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  XIcon,
  type LucideIcon
} from 'lucide-react'
import { useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4PluginIcon } from '@client/l4_foundation/plugin-host/l4-plugin-icon'
import type { L4PluginBrowserContributionDescriptor } from '@client/l4_foundation/plugin-host/l4-plugin-host-runtime'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Input } from '@client/l4_foundation/ui/shadcn/input'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@client/l4_foundation/ui/shadcn/collapsible'
import type { L2SettingsSection } from '../l2-settings-biz'

export const SETTINGS_SECTIONS = [
  { id: 'appearance', label: 'generalPreferences', icon: SlidersHorizontalIcon },
  { id: 'models', label: 'models', icon: BotIcon },
  { id: 'capability-modes', label: 'workModes', icon: LayersIcon },
  { id: 'project-default', label: 'projectDefault', icon: FolderCogIcon },
  { id: 'mcp-settings', label: 'mcpSettings', icon: CableIcon },
  { id: 'skills', label: 'skills', icon: BoxesIcon },
  { id: 'plugins', label: 'plugins', icon: BlocksIcon },
  { id: 'environment', label: 'systemAndData', icon: HardDriveIcon }
] as const

const SYSTEM_SEARCH = [
  { target: 'environment-title', label: 'environmentBackup', icon: ArchiveIcon },
  { target: 'auth-settings-title', label: 'accessProtection', icon: ShieldCheckIcon },
  { target: 'settings-about-title', label: 'about', icon: InfoIcon }
]

const PREFERENCE_SEARCH = [
  {
    target: 'preference-theme',
    label: 'theme',
    icon: PaletteIcon,
    terms: ['appearance', 'themeDark', 'themeLight', 'common:system']
  },
  {
    target: 'preference-size',
    label: 'displaySize',
    icon: EyeIcon,
    terms: ['sizeCompact', 'sizeStandard', 'sizeLarge', 'displayPreview']
  },
  {
    target: 'preference-language',
    label: 'language',
    icon: LanguagesIcon,
    terms: ['region', 'common:chinese']
  },
  {
    target: 'preference-zone',
    label: 'timeZone',
    icon: Clock3Icon,
    terms: ['region', 'timeExample']
  },
  {
    target: 'new-work-session-behavior',
    label: 'newSessionBehavior',
    icon: MessageSquarePlusIcon,
    terms: ['behaviorNone', 'behaviorPin', 'behaviorActivate']
  },
  {
    target: 'image-preview-mode',
    label: 'imagePreviewMode',
    icon: ImageIcon,
    terms: ['imageOriginal', 'imageCompressed']
  },
  {
    target: 'preference-reminders',
    label: 'completionReminders',
    icon: BellIcon,
    terms: [
      'operationReminders',
      'reminderSystem',
      'reminderSound',
      'reminderTaskbar',
      'reminderDock',
      'reminderTest'
    ]
  }
]

type NavigationItem = {
  id: L2SettingsSection
  label: string
  icon: LucideIcon
  target?: string
}

interface NavigationProps {
  current: L2SettingsSection
  plugins: readonly {
    id: L2SettingsSection
    descriptor: Extract<L4PluginBrowserContributionDescriptor, { kind: 'settings-page' }>
  }[]
  pluginAttention: 'error' | 'notice' | null
  searchRef: RefObject<HTMLInputElement | null>
  disabled: boolean
  expanded: boolean
  onDismiss: () => void
  onSelect: (section: L2SettingsSection, target?: string) => void
}

export function L2SettingsNavigation({
  current,
  plugins,
  pluginAttention,
  searchRef,
  disabled,
  expanded,
  onDismiss,
  onSelect
}: NavigationProps): React.JSX.Element {
  const { t } = useTranslation('settings')
  const [pluginsOpen, setPluginsOpen] = useState(true)
  const [query, setQuery] = useState('')
  const search = query.trim().toLocaleLowerCase()
  const matches = (value: string): boolean => value.toLocaleLowerCase().includes(search)
  const sections: NavigationItem[] = SETTINGS_SECTIONS.filter(({ label }) => matches(t(label)))
  if (search) {
    for (const item of PREFERENCE_SEARCH) {
      if (
        item.target === 'new-work-session-behavior' &&
        !window.matchMedia('(min-width: 64rem)').matches
      )
        continue
      if ([item.label, ...item.terms].some((key) => matches(t(key)))) {
        sections.push({ ...item, id: 'appearance' })
      }
    }
    for (const item of SYSTEM_SEARCH) {
      if (matches(t(item.label))) sections.push({ ...item, id: 'environment' })
    }
  }
  const pages = plugins.filter(({ descriptor }) => matches(descriptor.label))
  const first = sections[0] ?? pages[0]
  const showPlugins = Boolean(search) || pluginsOpen || current.startsWith('plugin:')
  const select = (id: L2SettingsSection, target?: string): void => {
    setQuery('')
    onSelect(id, target)
  }
  const itemClass = (selected: boolean): string =>
    cn(
      'min-h-[2.1875rem] min-w-0 justify-start gap-3 px-3 [&_svg]:size-4.5',
      selected
        ? 'bg-accent font-semibold text-accent-foreground hover:bg-accent dark:bg-foreground/15'
        : 'text-foreground/80 [&_svg]:text-muted-foreground'
    )

  return (
    <aside
      className={cn(
        'flex min-h-0 flex-col border-r bg-sidebar px-3.5 text-sidebar-foreground',
        expanded
          ? 'absolute inset-y-0 left-0 z-20 w-[min(17rem,87%)] shadow-lg'
          : 'w-[clamp(12.75rem,20%,14.5rem)] shrink-0 max-md:hidden max-lg:w-[12.5rem] max-lg:px-2.5'
      )}
    >
      <div className="mx-3 mt-6.5 mb-5 flex items-center justify-between">
        <h2 className="text-lg leading-7 font-semibold">{t('title')}</h2>
        {expanded && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common:closeDialog')}
            onClick={onDismiss}
          >
            <XIcon />
          </Button>
        )}
      </div>
      <div className="group relative mx-1 mb-4.5">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Enter' && search && first && !disabled) {
              event.preventDefault()
              select(first.id, sections[0]?.target)
            } else if (event.key === 'Escape' && query) {
              event.preventDefault()
              event.stopPropagation()
              setQuery('')
            }
          }}
          aria-label={t('searchSettings')}
          placeholder={t('searchSettings')}
          className="h-9 border-border bg-background pl-8.5"
        />
        {!query && (
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-foreground/15 px-1 text-xs text-muted-foreground group-focus-within:hidden max-lg:hidden">
            Ctrl K
          </kbd>
        )}
      </div>
      <nav
        aria-label={t('category')}
        className="pi-desk-chat-scrollbar -mx-2 min-h-0 flex-1 overflow-auto px-2 pb-3"
      >
        {!first && (
          <p role="status" className="px-2 py-3 text-sm text-muted-foreground">
            {t('searchSettingsEmpty')}
          </p>
        )}
        <div className="grid grid-cols-1 gap-0.5">
          {sections.map(({ id, label, icon: Icon, target }) => {
            const selected = id === current && !target
            return (
              <Button
                key={target ?? id}
                variant="ghost"
                disabled={disabled}
                aria-current={selected ? 'page' : undefined}
                aria-label={`${t('category')}：${t(label)}`}
                onClick={() => select(id, target)}
                className={itemClass(selected)}
              >
                <span className="relative shrink-0">
                  <Icon aria-hidden="true" />
                  {id === 'plugins' && pluginAttention && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute -top-1 -right-1 size-1.5 rounded-full',
                        pluginAttention === 'error' ? 'bg-destructive' : 'bg-primary'
                      )}
                    />
                  )}
                </span>
                <span className="truncate">{t(label)}</span>
              </Button>
            )
          })}
        </div>
        {pages.length > 0 && (
          <Collapsible open={showPlugins} onOpenChange={setPluginsOpen} className="mt-3">
            <div className="mx-3 border-t pt-2">
              <CollapsibleTrigger
                type="button"
                aria-label={t('pluginSettings')}
                className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md text-[0.8125rem] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1 text-left">{t('pluginSettings')}</span>
                <span className="tabular-nums">{pages.length}</span>
                <ChevronDownIcon
                  className={cn('size-3.5 transition-transform', !showPlugins && '-rotate-90')}
                />
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
              <div className="mt-1 grid grid-cols-1 gap-0.5">
                {pages.map(({ id, descriptor }) => (
                  <Button
                    key={id}
                    variant="ghost"
                    disabled={disabled}
                    aria-current={id === current ? 'page' : undefined}
                    onClick={() => select(id)}
                    className={itemClass(id === current)}
                  >
                    <L4PluginIcon icon={descriptor.icon} className="size-4.5 shrink-0" />
                    <span className="truncate">{descriptor.label}</span>
                  </Button>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </nav>
    </aside>
  )
}
