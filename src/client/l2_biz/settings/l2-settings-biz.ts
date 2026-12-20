import { z } from 'zod'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'

const SettingsSectionSchema = z.union([
  z.enum([
    'appearance',
    'region',
    'habits',
    'auth',
    'models',
    'project-default',
    'mcp-settings',
    'capability-modes',
    'skills',
    'plugins',
    'environment',
    'about'
  ]),
  z.templateLiteral(['plugin:', z.string(), ':', z.string()])
])
const ModelSettingsTabSchema = z.enum(['providers', 'presets', 'project-default'])
const SECTION_STORAGE_KEY = 'pi-super:settings:section'
const MODEL_TAB_STORAGE_KEY = 'pi-super:settings:model-tab'

export type L2SettingsSection = z.infer<typeof SettingsSectionSchema>
export type L2ModelSettingsTab = z.infer<typeof ModelSettingsTabSchema>

function readSelection<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const parsed = schema.safeParse(window.localStorage.getItem(key))
    return parsed.success ? parsed.data : fallback
  } catch {
    return fallback
  }
}

function saveSelection(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch (error) {
    console.warn('[Pi Desk][Settings] 保存设置导航位置失败，仅当前窗口生效', error)
  }
}

export function copyL2AppVersion(version: string): Promise<boolean> {
  return copyL4BrowserText(version)
}

export function readL2SettingsSection(): L2SettingsSection {
  const section = readSelection(SECTION_STORAGE_KEY, SettingsSectionSchema, 'appearance')
  const legacyTab = readSelection(MODEL_TAB_STORAGE_KEY, z.string(), '')
  return section === 'models' && legacyTab === 'project-default' ? 'project-default' : section
}

export function saveL2SettingsSection(section: L2SettingsSection): void {
  saveSelection(SECTION_STORAGE_KEY, section)
}

export function readL2ModelSettingsTab(): L2ModelSettingsTab {
  const tab = readSelection(MODEL_TAB_STORAGE_KEY, ModelSettingsTabSchema, 'providers')
  return tab === 'project-default' ? 'providers' : tab
}

export function saveL2ModelSettingsTab(tab: L2ModelSettingsTab): void {
  saveSelection(MODEL_TAB_STORAGE_KEY, tab)
}
