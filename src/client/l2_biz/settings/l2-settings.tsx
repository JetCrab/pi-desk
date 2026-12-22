'use client'

import { CopyIcon, PanelLeftIcon } from 'lucide-react'
import { Activity, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { BrowserBeforeLeaveHandler } from '@jetcrab/pi-desk-sdk/browser'
import type { L3CapabilityModeNames } from '@common/l3_modules/capability-modes/l3-capability-modes-contract'
import type { L2WorkSessionListItem } from '@common/l2_biz/work-session/l2-work-session-contract'
import type { L4PluginBrowserContributionDescriptor } from '@client/l4_foundation/plugin-host/l4-plugin-host-runtime'
import { L4_APP_VERSION, L4_APP_VERSION_UPDATED_AT } from '@client/l4_foundation/l4-app-info'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { useL4PluginRegistry } from '@client/l4_foundation/plugin-host/l4-plugin-host-context'
import { L4PluginIcon } from '@client/l4_foundation/plugin-host/l4-plugin-icon'
import {
  L4AppDialogBody,
  L4AppDialogContent,
  L4AppDialogHeader,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { L4BrandIcon } from '@client/l4_foundation/ui/l4-brand-icon'
import { L2ProjectDefaultSettings } from './l2-project-default-settings'
import { L2SkillsSettings } from './l2-skills-settings'
import { L2AuthSettings } from './l2-auth-settings'
import { L2RegionSettings } from './l2-region-settings'
import { L2AppearanceSettings } from './views/l2-appearance-settings'
import { L2HabitSettings } from './views/l2-habit-settings'
import { L2ModelSettingsView } from './views/l2-model-settings-view'
import { L2SettingsNavigation, SETTINGS_SECTIONS } from './views/l2-settings-navigation'
import styles from './views/l2-preferences.module.css'
import {
  copyL2AppVersion,
  readL2SettingsSection,
  saveL2SettingsSection,
  type L2SettingsSection as SettingsSection
} from './l2-settings-biz'

export type L2SettingsPluginAttention = 'error' | 'notice' | null

interface L2SettingsProps {
  open: boolean
  connectionReady?: boolean
  initialModelTab?: 'presets'
  workSessions: readonly Pick<L2WorkSessionListItem, 'cwd' | 'projectName'>[]
  focusedCwd: string | null
  modeNames: L3CapabilityModeNames
  pluginAttention: L2SettingsPluginAttention
  renderPluginManagement: (sectionHeading: ReactNode) => ReactNode
  renderEnvironmentSettings: () => ReactNode
  renderMcpSettings: (input: {
    onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
  }) => ReactNode
  renderCapabilityModesSettings: (input: {
    sectionHeading: ReactNode
    onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
  }) => ReactNode
  renderPluginSettingsPage: (input: {
    pluginName: string
    descriptor: Extract<L4PluginBrowserContributionDescriptor, { kind: 'settings-page' }>
    onClose: () => void
    onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
  }) => ReactNode
  onOpenChange: (open: boolean) => void
  onBeforeReload: () => Promise<boolean>
}

function ExternalSettingsSection<Input>({
  render,
  input
}: {
  render: (input: Input) => ReactNode
  input: Input
}): ReactNode {
  return render(input)
}

// 插件有独立 React 根，Skills 持有编辑器。隐藏时保留挂载，但只有当前页能关闭窗口或阻止离开。
function MountedSettingsPage({
  active,
  onClose,
  onBeforeLeaveChange,
  children
}: {
  active: boolean
  onClose: () => void
  onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null) => void
  children: (
    controls: Pick<
      Parameters<L2SettingsProps['renderPluginSettingsPage']>[0],
      'onClose' | 'onBeforeLeaveChange'
    >
  ) => ReactNode
}): React.JSX.Element {
  const guard = useRef<BrowserBeforeLeaveHandler | null>(null)
  const close = useRef<(() => void) | null>(null)
  const controls = useMemo(
    () => ({
      onClose: (): void => {
        close.current?.()
      },
      onBeforeLeaveChange: (handler: BrowserBeforeLeaveHandler | null): void => {
        guard.current = handler
      }
    }),
    []
  )
  useEffect(() => {
    if (!active) return
    close.current = onClose
    onBeforeLeaveChange(() => guard.current?.() ?? true)
    return () => {
      close.current = null
      onBeforeLeaveChange(null)
    }
  }, [active, onBeforeLeaveChange, onClose])
  return (
    <div hidden={!active} className="min-h-0 min-w-0 flex-1 overflow-hidden">
      <ExternalSettingsSection render={children} input={controls} />
    </div>
  )
}

function formatVersionUpdatedAt(
  value: string | null,
  locale: string,
  timeZone: string,
  unavailable: string
): string {
  if (!value) return unavailable
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? unavailable
    : new Intl.DateTimeFormat(locale, {
        timeZone,
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).format(date)
}

function AboutSettings(): React.JSX.Element {
  const { t } = useTranslation('settings')
  const region = useL4Region()
  const toast = useL4AppToast()
  const version = `v${L4_APP_VERSION}`
  const copy = async (): Promise<void> => {
    if (await copyL2AppVersion(version)) toast.success(t('versionCopied'))
    else toast.error(t('versionCopyFailed'))
  }
  const field =
    'flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 @min-[39rem]:block @min-[39rem]:space-y-1 @min-[39rem]:border-l @min-[39rem]:pl-5 @min-[46rem]:pl-9'
  return (
    <section
      aria-labelledby="settings-about-title"
      className="min-w-0 space-y-2 peer-aria-busy/access:invisible"
    >
      <h3
        id="settings-about-title"
        tabIndex={-1}
        className="flex min-h-8 items-center rounded-sm text-sm font-semibold focus-visible:outline-ring"
      >
        {t('about')}
      </h3>
      <div className="grid items-center gap-3 rounded-xl border bg-card p-4 text-sm @min-[39rem]:grid-cols-[1.1fr_2fr] @min-[39rem]:gap-5 @min-[39rem]:p-5">
        <div className="flex items-center gap-3 border-b pb-3 @min-[39rem]:border-0 @min-[39rem]:pb-0">
          <L4BrandIcon size={46} className="shrink-0" />
          <div>
            <p className="text-base font-semibold">Pi Desk</p>
            <p className="text-muted-foreground">{t('webDescription')}</p>
          </div>
        </div>
        <dl className="grid gap-3 @min-[39rem]:grid-cols-[1fr_1.15fr] @min-[39rem]:gap-5">
          <div className={field}>
            <dt className="text-muted-foreground">{t('version')}</dt>
            <dd className="flex min-w-0 items-center gap-1 font-mono">
              <span className="break-all">{version}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="-my-1 text-muted-foreground"
                aria-label={t('copyVersion')}
                title={t('copyVersion')}
                onClick={() => void copy()}
              >
                <CopyIcon className="size-3.5" />
              </Button>
            </dd>
          </div>
          <div className={field}>
            <dt className="text-muted-foreground">{t('versionUpdated')}</dt>
            <dd className="tabular-nums">
              {formatVersionUpdatedAt(
                L4_APP_VERSION_UPDATED_AT,
                region.locale === 'en' ? 'en-US' : 'zh-CN',
                region.timeZone,
                t('common:unavailable')
              )}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

function focusSetting(target: string): void {
  const row = document.getElementById(target)
  const field = row?.matches('button, h3[tabindex]')
    ? row
    : row?.querySelector<HTMLElement>(
        '[aria-checked="true"][role="radio"], button[role="combobox"], [role="switch"]'
      )
  field?.focus()
  if (field?.getAttribute('role') === 'combobox') field.click()
}

export function L2Settings({
  open,
  connectionReady = false,
  initialModelTab,
  workSessions,
  focusedCwd,
  modeNames,
  pluginAttention,
  renderPluginManagement,
  renderEnvironmentSettings,
  renderMcpSettings,
  renderCapabilityModesSettings,
  renderPluginSettingsPage,
  onOpenChange,
  onBeforeReload
}: L2SettingsProps): React.JSX.Element {
  const { t } = useTranslation('settings')
  const pluginDescriptors = useL4PluginRegistry()
  const skillProjects = useMemo(() => {
    const unique = new Map<string, { cwd: string; projectName: string }>()
    for (const { cwd, projectName } of workSessions) {
      const normalized = cwd.replaceAll('\\', '/').replace(/\/+$/, '')
      const key =
        /^[a-zA-Z]:\//.test(normalized) || normalized.startsWith('//')
          ? normalized.toLowerCase()
          : normalized
      if (!unique.has(key)) unique.set(key, { cwd, projectName })
    }
    return [...unique.values()]
  }, [workSessions])
  const pluginPages = useMemo(
    () =>
      pluginDescriptors.flatMap(({ pluginName, contributions }) =>
        contributions.flatMap((descriptor) =>
          descriptor.kind === 'settings-page'
            ? [
                {
                  id: `plugin:${pluginName}:${descriptor.contributionName}` as const,
                  pluginName,
                  descriptor
                }
              ]
            : []
        )
      ),
    [pluginDescriptors]
  )
  const [activeSection, setActiveSection] = useState<SettingsSection>(() =>
    initialModelTab ? 'models' : readL2SettingsSection()
  )
  useEffect(() => {
    // 不保存临时回退项，插件目录加载后仍能恢复原来的页面。
    if (open) saveL2SettingsSection(activeSection)
  }, [activeSection, open])
  const [navigationOpen, setNavigationOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const navigationRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.altKey) return
      const modifier = event.ctrlKey || event.metaKey
      // 子浮层关闭后焦点可能落到 body，让原生 Tab 导航从设置窗口内开始。
      if (event.target === document.body && event.key === 'Tab' && !modifier) {
        dialogRef.current?.focus({ preventScroll: true })
        return
      }
      if (!modifier || event.key.toLowerCase() !== 'k') return
      if (
        event.target !== document.body &&
        !(event.target instanceof Node && dialogRef.current?.contains(event.target))
      )
        return
      event.preventDefault()
      if (!searchRef.current?.offsetWidth) setNavigationOpen(true)
      requestAnimationFrame(() => searchRef.current?.select())
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])
  const [guardPending, setGuardPending] = useState(false)
  const beforeLeaveRef = useRef<BrowserBeforeLeaveHandler | null>(null)
  const guardPendingRef = useRef(false)
  const activePluginPage = pluginPages.find((page) => page.id === activeSection)
  const effectiveSection =
    activeSection === 'region' ||
    activeSection === 'habits' ||
    (activeSection.startsWith('plugin:') && !activePluginPage)
      ? 'appearance'
      : activeSection
  const [retained, setRetained] = useState<SettingsSection[]>([])
  const system =
    effectiveSection === 'environment' ||
    effectiveSection === 'auth' ||
    effectiveSection === 'about'
  const navigationSection = system ? 'environment' : effectiveSection
  const category = SETTINGS_SECTIONS.find((section) => section.id === navigationSection)
  const pages: SettingsSection[] = retained.includes(navigationSection)
    ? retained
    : [...retained, navigationSection]

  const runAfterGuard = useCallback(async (action: (confirmed: boolean) => void): Promise<void> => {
    if (guardPendingRef.current) return
    guardPendingRef.current = true
    setGuardPending(true)
    try {
      const result = beforeLeaveRef.current?.() ?? true
      if (result !== true && !(await result)) return
      action(result !== true)
    } finally {
      guardPendingRef.current = false
      setGuardPending(false)
    }
  }, [])

  const requestClose = useCallback((): void => {
    void runAfterGuard(() => onOpenChange(false))
  }, [onOpenChange, runAfterGuard])
  const updateBeforeLeave = useCallback((handler: BrowserBeforeLeaveHandler | null): void => {
    beforeLeaveRef.current = handler
  }, [])

  const dismissNavigation = (): void => {
    if (!navigationOpen) return
    setNavigationOpen(false)
    requestAnimationFrame(() => navigationRef.current?.focus())
  }
  const selectSection = (section: SettingsSection, target?: string): void => {
    dismissNavigation()
    const select = (confirmed: boolean): void => {
      // 这些页面通过卸载丢弃已确认放弃的草稿。插件异步确认后同样按原生命周期释放。
      const release =
        confirmed &&
        (activePluginPage ||
          navigationSection === 'models' ||
          navigationSection === 'project-default')
      setRetained(
        pages.filter(
          (id) =>
            !(release && id === navigationSection) &&
            (!id.startsWith('plugin:') || pluginPages.some((page) => page.id === id))
        )
      )
      setActiveSection(section)
      if (target) requestAnimationFrame(() => focusSetting(target))
    }
    if (section === effectiveSection) select(false)
    else void runAfterGuard(select)
  }
  const SectionIcon = category?.icon
  const sectionLabel = activePluginPage?.descriptor.label ?? (category && t(category.label))
  const iconClass = 'hidden size-[1.375rem] shrink-0 md:block'
  const sectionHeading = (
    <div className="flex min-h-8 min-w-0 items-center gap-2">
      <Button
        ref={navigationRef}
        variant="ghost"
        size="icon"
        className="-ml-2 md:hidden"
        aria-label={t('category')}
        aria-expanded={navigationOpen}
        onClick={() => setNavigationOpen(true)}
      >
        <PanelLeftIcon className="size-5" />
      </Button>
      <h2 className="flex min-w-0 items-center gap-2 text-lg font-semibold @lg:text-xl">
        {activePluginPage ? (
          <L4PluginIcon icon={activePluginPage.descriptor.icon} className={iconClass} />
        ) : SectionIcon ? (
          <SectionIcon aria-hidden className={iconClass} />
        ) : null}
        <span className="truncate" title={sectionLabel}>
          {sectionLabel}
        </span>
      </h2>
    </div>
  )

  return (
    <L4AppDialogRoot
      open={open}
      onOpenChange={(nextOpen, eventDetails) => {
        if (nextOpen) {
          onOpenChange(true)
          return
        }
        if (eventDetails.reason === 'focus-out') return
        if (navigationOpen) {
          eventDetails.cancel()
          dismissNavigation()
          return
        }
        requestClose()
      }}
    >
      <L4AppDialogContent
        backdropClassName="max-lg:animate-none!"
        className="h-[min(48rem,calc(100dvh-2rem))] max-w-6xl flex-row max-lg:animate-none! max-sm:h-[var(--pi-desk-content-height)] max-sm:max-h-[var(--pi-desk-content-height)] max-sm:w-dvw max-sm:max-w-none max-sm:rounded-none max-sm:border-0 [&>[data-slot=app-dialog-close-button]]:top-4 [&>[data-slot=app-dialog-close-button]]:right-3 [&>[data-slot=app-dialog-close-button]>svg]:size-5"
        finalFocus={false}
        ref={dialogRef}
        initialFocus={dialogRef}
        showCloseButton={!guardPending && !navigationOpen}
      >
        <L4AppDialogTitle className="sr-only">{t('title')}</L4AppDialogTitle>
        {navigationOpen && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 z-10 bg-black/40"
            onClick={dismissNavigation}
          />
        )}
        <L2SettingsNavigation
          current={navigationSection}
          plugins={pluginPages}
          pluginAttention={pluginAttention}
          searchRef={searchRef}
          disabled={guardPending}
          expanded={navigationOpen}
          onDismiss={dismissNavigation}
          onSelect={selectSection}
        />
        <div inert={navigationOpen} className="@container flex min-h-0 min-w-0 flex-1 flex-col">
          {effectiveSection !== 'plugins' &&
          effectiveSection !== 'models' &&
          effectiveSection !== 'capability-modes' &&
          effectiveSection !== 'skills' ? (
            <L4AppDialogHeader className="p-4 pr-14 @3xl:pl-6">{sectionHeading}</L4AppDialogHeader>
          ) : null}
          {open &&
            pages.map((id) => {
              const active = id === navigationSection
              const heading = active ? sectionHeading : null
              const plugin = pluginPages.find((page) => page.id === id)
              if (plugin || id === 'skills') {
                return (
                  <MountedSettingsPage
                    key={id}
                    active={active}
                    onClose={requestClose}
                    onBeforeLeaveChange={updateBeforeLeave}
                  >
                    {(controls) =>
                      plugin ? (
                        renderPluginSettingsPage({
                          pluginName: plugin.pluginName,
                          descriptor: plugin.descriptor,
                          ...controls
                        })
                      ) : (
                        <L2SkillsSettings
                          active={active}
                          sectionHeading={heading}
                          projects={skillProjects}
                          focusedCwd={focusedCwd}
                          onBeforeLeaveChange={controls.onBeforeLeaveChange}
                        />
                      )
                    }
                  </MountedSettingsPage>
                )
              }
              if (id.startsWith('plugin:')) return null
              return (
                <Activity key={id} mode={active ? 'visible' : 'hidden'}>
                  {id === 'environment' ? (
                    <L4AppDialogBody className="min-w-0 max-h-none">
                      <div
                        className={cn(styles.column, '@container space-y-5 pt-1 pb-7 md:space-y-6')}
                      >
                        {renderEnvironmentSettings()}
                        <L2AuthSettings />
                        <AboutSettings />
                      </div>
                    </L4AppDialogBody>
                  ) : id === 'appearance' ? (
                    <L4AppDialogBody className="min-w-0 max-h-none">
                      <div className={cn(styles.column, '@container pt-1 pb-7')}>
                        <L2AppearanceSettings />
                        <L2RegionSettings canLeave={onBeforeReload} />
                        <L2HabitSettings />
                      </div>
                    </L4AppDialogBody>
                  ) : (
                    <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
                      {id === 'mcp-settings' ? (
                        <ExternalSettingsSection
                          render={renderMcpSettings}
                          input={{ onBeforeLeaveChange: updateBeforeLeave }}
                        />
                      ) : id === 'capability-modes' ? (
                        <ExternalSettingsSection
                          render={renderCapabilityModesSettings}
                          input={{
                            sectionHeading: heading,
                            onBeforeLeaveChange: updateBeforeLeave
                          }}
                        />
                      ) : id === 'project-default' ? (
                        <L2ProjectDefaultSettings
                          modeNames={modeNames}
                          onBeforeLeaveChange={updateBeforeLeave}
                        />
                      ) : id === 'models' ? (
                        <L2ModelSettingsView
                          sectionHeading={heading}
                          connectionReady={connectionReady}
                          initialTab={initialModelTab}
                          onBeforeLeaveChange={updateBeforeLeave}
                        />
                      ) : id === 'plugins' ? (
                        renderPluginManagement(heading)
                      ) : null}
                    </div>
                  )}
                </Activity>
              )
            })}
        </div>
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}
