import {
  BookOpenIcon,
  BoxIcon,
  FileCodeIcon,
  GitBranchIcon,
  PackageIcon,
  PanelsTopLeftIcon,
  TerminalIcon,
  WrenchIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { L2PluginManagementItem } from '@common/l2_biz/plugin/l2-plugin-management-contract'
import { L4PluginIcon } from '@client/l4_foundation/plugin-host/l4-plugin-icon'
import type { L4PluginBrowserDescriptor } from '@client/l4_foundation/plugin-host/l4-plugin-host-runtime'

export function pluginRuntimeStatus(
  plugin: L2PluginManagementItem,
  browserError?: string | null
): L2PluginManagementItem['status'] {
  return plugin.error || browserError ? 'failed' : plugin.status
}

export function pluginSourceLabel(
  plugin: L2PluginManagementItem
): 'sourceExtension' | 'sourceNpm' | 'sourcePackage' | 'sourceLocalPackage' {
  if (plugin.kind === 'extension') return 'sourceExtension'
  if (plugin.source.startsWith('npm:')) return 'sourceNpm'
  return /^(?:git[+:]|https?:|git@)/.test(plugin.source) ? 'sourcePackage' : 'sourceLocalPackage'
}

const icons = {
  sourceExtension: FileCodeIcon,
  sourcePackage: GitBranchIcon,
  sourceLocalPackage: BoxIcon,
  sourceNpm: PackageIcon,
  tools: WrenchIcon,
  resources: BookOpenIcon,
  browser: PanelsTopLeftIcon,
  commands: TerminalIcon
}

function pluginIcon(plugin?: L2PluginManagementItem): keyof typeof icons {
  if (!plugin) return 'sourceNpm'
  const { capabilities } = plugin
  if (capabilities.tools.length) return 'tools'
  if (capabilities.skills.length || capabilities.prompts.length) return 'resources'
  if (capabilities.piDesk.browserEntries.length) return 'browser'
  if (capabilities.extensions.some((entry) => entry.commands.length)) return 'commands'
  return pluginSourceLabel(plugin)
}

export function L2PluginTile({
  plugin,
  descriptor
}: {
  plugin?: L2PluginManagementItem
  descriptor?: L4PluginBrowserDescriptor
}): React.JSX.Element {
  const contribution = descriptor?.contributions.find((item) => 'icon' in item && item.icon)
  const Icon = icons[pluginIcon(plugin)]
  return (
    <span
      aria-hidden="true"
      className="grid size-10 shrink-0 place-items-center rounded-[0.65rem] border border-foreground/10 bg-linear-to-br from-foreground/10 to-foreground/5 text-foreground/85 shadow-xs @max-lg/plugins:size-8 @max-lg/plugins:rounded-lg @max-xs/plugins:hidden"
    >
      {contribution && 'icon' in contribution ? (
        <L4PluginIcon icon={contribution.icon} className="size-5" />
      ) : (
        <Icon className="size-5 stroke-[1.75]" />
      )}
    </span>
  )
}

export function L2PluginStatus({
  status
}: {
  status: L2PluginManagementItem['status']
}): React.JSX.Element {
  const { t } = useTranslation('pluginManagement')
  const active = status === 'ready' || status === 'enabled'
  const signal = active
    ? 'size-1.5 bg-status-success'
    : {
        available: 'size-1.5 border border-current',
        failed: 'size-1.5 bg-destructive',
        disabled: 'h-0.5 w-1.5 bg-current'
      }[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap ${status === 'failed' ? 'text-destructive' : active ? 'text-foreground/85' : 'text-muted-foreground'}`}
    >
      <span aria-hidden="true" className={`shrink-0 rounded-full ${signal}`} />
      {t(`statusFilter_${status}`)}
    </span>
  )
}
