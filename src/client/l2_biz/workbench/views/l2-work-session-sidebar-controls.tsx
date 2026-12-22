'use client'

import { EllipsisIcon, SettingsIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4PluginIcon } from '@client/l4_foundation/plugin-host/l4-plugin-icon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@client/l4_foundation/ui/shadcn/dropdown-menu'
import {
  calculateL2SidebarShortcutLayout,
  getL2SidebarVisibleTabs
} from '../l2-work-session-sidebar-layout'
import type { L2SidebarPluginApplication } from '../l2-work-session-sidebar'
import styles from '../l2-work-session-sidebar.module.css'

export interface L2SidebarControl {
  key: string
  label: string
  caption?: string
  icon: ReactNode
  disabled?: boolean
  busy?: boolean
  pressed?: boolean
  testId?: string
  onSelect: () => void
}

// 独立测量完整标签，不用当前已折叠的按钮反推宽度。字体和语言变化也会触发重测。
function useEntryWidths(count: number): {
  measureRef: React.RefObject<HTMLDivElement | null>
  width: number
  widths: number[]
} {
  const measureRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => ({ width: 0, widths: Array<number>(count).fill(0) }))
  useLayoutEffect(() => {
    const ruler = measureRef.current
    const container = ruler?.parentElement
    if (!ruler || !container) return
    const update = (): void => {
      const width = container.clientWidth
      if (!width) return
      const widths = Array.from(ruler.children, (item) => item.getBoundingClientRect().width)
      setSize({ width, widths })
    }
    const observer = new ResizeObserver(update)
    observer.observe(container)
    for (const item of ruler.children) observer.observe(item)
    update()
    return () => observer.disconnect()
  }, [count])
  return { measureRef, ...size }
}

function More({
  label,
  items
}: {
  label: string
  items: readonly L2SidebarControl[]
}): React.JSX.Element | null {
  if (!items.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button type="button" className={styles.iconButton} title={label} aria-label={label} />
        }
      >
        <EllipsisIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-[min(20rem,90vw)]">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.key}
            data-testid={item.testId}
            disabled={item.disabled || item.busy}
            onClick={item.onSelect}
          >
            <span className="shrink-0 [&_svg]:size-4">{item.icon}</span>
            <span className="min-w-0 wrap-anywhere">{item.label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function L2SidebarTabs({
  items
}: {
  items: readonly L2SidebarControl[]
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { measureRef, width, widths } = useEntryWidths(items.length)
  const selected = items.findIndex((item) => item.pressed)
  const visible = getL2SidebarVisibleTabs(width, widths, selected)
  const overflow = items.filter((_, index) => !visible.includes(index))
  return (
    <nav className={styles.tabs} aria-label={t('sidebarContents')}>
      <div className={styles.tabBar}>
        <div ref={measureRef} aria-hidden="true" className={styles.ruler}>
          {items.map((item, i) => (
            <span key={i} className={item.pressed ? 'font-semibold' : 'font-medium'}>
              {item.caption ?? item.label}
            </span>
          ))}
        </div>
        {items.map((item, i) =>
          !visible.includes(i) ? null : (
            <button
              key={item.key}
              className={styles.tab}
              data-testid={item.testId}
              type="button"
              disabled={item.disabled}
              aria-label={t('showSidebarMode', { name: item.label })}
              aria-pressed={item.pressed}
              title={item.label}
              onClick={item.onSelect}
            >
              <span className="truncate">{item.caption ?? item.label}</span>
            </button>
          )
        )}
        <More label={t('moreSidebarTabs')} items={overflow} />
      </div>
    </nav>
  )
}

export function L2SidebarActions({
  items
}: {
  items: readonly L2SidebarControl[]
}): React.JSX.Element | null {
  const { t } = useTranslation('workbench')
  if (!items.length) return null
  const inline = items.length > 4 ? items.slice(0, 3) : items
  return (
    <div role="group" aria-label={t('sidebarActions')} className={styles.actions}>
      {inline.map((item, index) => (
        <button
          key={item.key}
          type="button"
          data-testid={item.testId}
          aria-label={item.label}
          title={item.label}
          className={cn(styles.iconButton, index === 0 && styles.leadingAction)}
          disabled={item.disabled || item.busy}
          aria-busy={item.busy || undefined}
          onClick={item.onSelect}
        >
          {item.icon}
          {index === 0 ? <span className="truncate">{item.label}</span> : null}
        </button>
      ))}
      <More label={t('sidebarActions')} items={items.slice(inline.length)} />
    </div>
  )
}

export function L2SidebarShortcuts({
  applications,
  settingsAttention,
  disabled,
  onSettings,
  onOpen
}: {
  applications: readonly L2SidebarPluginApplication[]
  settingsAttention: 'error' | 'notice' | null
  disabled: boolean
  onSettings: () => void
  onOpen: (application: L2SidebarPluginApplication) => void
}): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const { measureRef, width, widths } = useEntryWidths(applications.length + 1)
  const { iconsOnly, visibleApplicationCount } = calculateL2SidebarShortcutLayout(width, widths)
  const entries = applications.map((app): L2SidebarControl => ({
    key: `${app.pluginName}:${app.contributionName}`,
    label: app.label,
    icon: <L4PluginIcon icon={app.icon} className="size-[17px]" />,
    disabled,
    onSelect: () => onOpen(app)
  }))
  const settings = t('settings')
  return (
    <footer data-testid="sidebar-shortcuts" className={styles.footer} aria-label={t('shortcuts')}>
      <div className={styles.shortcuts} data-icons={iconsOnly}>
        <div ref={measureRef} aria-hidden="true" className={styles.ruler}>
          {[...entries.map((item) => item.label), settings].map((label, i) => (
            <span key={i} className={styles.shortcut}>
              <span className="w-[17px]" />
              {label}
            </span>
          ))}
        </div>
        {entries.slice(0, visibleApplicationCount).map((item) => (
          <button
            key={item.key}
            type="button"
            className={styles.shortcut}
            disabled={disabled}
            title={item.label}
            aria-label={item.label}
            onClick={item.onSelect}
          >
            {item.icon}
            {!iconsOnly && item.label}
          </button>
        ))}
        <More label={t('moreShortcuts')} items={entries.slice(visibleApplicationCount)} />
        <button
          type="button"
          className={styles.shortcut}
          onClick={onSettings}
          title={settings}
          aria-label={settingsAttention === 'error' ? t('settingsWarning') : settings}
        >
          <SettingsIcon className="size-[17px]" />
          {!iconsOnly && settings}
          {settingsAttention ? (
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-1 right-1 size-2 rounded-full ring-2 ring-sidebar',
                settingsAttention === 'error' ? 'bg-destructive' : 'bg-primary'
              )}
            />
          ) : null}
        </button>
      </div>
    </footer>
  )
}
