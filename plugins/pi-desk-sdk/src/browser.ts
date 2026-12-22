import type {
  BrowserApplicationContext,
  PluginDisposer,
  PluginJsonObject,
  PluginNotificationLevel,
  PluginSource,
  PluginWorkSession
} from './shared.js'
import type { PluginPushMessage } from './entry.js'
import type { HostSettings } from './settings.js'
import type { BrowserHostEventMap, HostEvents } from './events.js'
export type { HostRegion, HostSettings, HostSettingsSnapshot } from './settings.js'
export type {
  BrowserHostEventMap,
  ChatSubmitResult,
  HostEventListener,
  HostEvents,
  WorkbenchContext
} from './events.js'

export type {
  BrowserApplicationContext,
  BrowserBuiltinIconName,
  BrowserContributionIcon,
  PluginDisposer,
  PluginJsonObject,
  PluginJsonValue,
  PluginNotificationLevel,
  PluginSource,
  PluginWorkSession
} from './shared.js'
export type { PluginPushMessage, PluginPushTarget } from './entry.js'

export type BrowserContributionKind =
  'application' | 'composer-panel' | 'settings-page' | 'message-view' | 'session-sidebar-tab'

export type BrowserEntryStatus = 'unloaded' | 'loading' | 'ready' | 'failed'
export type BrowserContributionLoadStatus = 'unloaded' | 'loading' | 'ready' | 'failed'

export interface BrowserEntryRuntime {
  readonly pluginName: string
  dispose(): void | Promise<void>
}

export type BrowserEntryState =
  | { status: 'unloaded' }
  | { status: 'loading'; promise: Promise<BrowserEntryRuntime> }
  | { status: 'ready'; runtime: BrowserEntryRuntime }
  | { status: 'failed'; error: Error }

export type BrowserContributionLoadState =
  | { status: 'unloaded' }
  | { status: 'loading'; promise: Promise<BrowserContributionImplementation> }
  | { status: 'ready'; implementation: BrowserContributionImplementation }
  | { status: 'failed'; error: Error }

export interface BrowserConnectionSnapshot {
  status: 'connecting' | 'ready' | 'disconnected'
  error: string | null
}

export interface BrowserConnectionHost {
  getSnapshot(): BrowserConnectionSnapshot
  subscribe(listener: () => void): PluginDisposer
}

export interface BrowserWorkSessionCreateInput {
  cwd: string
}

export type BrowserWorkSessionGoToInput =
  | {
      workId: string
      sessionId?: never
      cwd?: never
    }
  | {
      sessionId: string
      cwd?: string
      workId?: never
    }

export interface BrowserWorkSessionHost {
  getSnapshot(): readonly PluginWorkSession[]
  subscribe(listener: () => void): PluginDisposer
  create(input: BrowserWorkSessionCreateInput): Promise<PluginWorkSession>
  goTo(input: BrowserWorkSessionGoToInput): Promise<PluginWorkSession>
}

export interface BrowserThemeSnapshot {
  readonly mode: 'light' | 'dark'
}

export interface BrowserLocaleHost {
  getSnapshot(): { readonly locale: 'zh-CN' | 'en'; readonly timeZone?: string }
}

export interface BrowserThemeHost {
  getSnapshot(): BrowserThemeSnapshot
  subscribe(listener: () => void): PluginDisposer
}

export interface BrowserPluginLogSnapshot {
  text: string
  truncated: boolean
  loading: boolean
  error: string | null
}

export interface BrowserPluginLogHandle {
  getSnapshot(): BrowserPluginLogSnapshot
  subscribe(listener: () => void): PluginDisposer
  retry(): void
  dispose(): void
}

export interface BrowserPluginLogHost {
  open(path: string): BrowserPluginLogHandle
}

export interface PiDeskBrowserChannel {
  invokeGlobal(method: string, input: PluginJsonObject): Promise<PluginJsonObject>
  invokeSession(
    source: PluginSource,
    method: string,
    input: PluginJsonObject
  ): Promise<PluginJsonObject>
}

export type PiPromptImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif'

export interface PiPromptImage {
  mimeType: PiPromptImageMimeType
  data: string
  width: number
  height: number
}

export interface PiPromptInput {
  mode: 'auto' | 'follow_up'
  text: string
  images?: readonly PiPromptImage[]
}

export interface PiPromptResult {
  tempId: string
}

export interface PiCommandInfo {
  name: string
  description: string | null
}

export interface PiNativeCommandChannel {
  list(source: PluginSource): Promise<readonly PiCommandInfo[]>
  execute(source: PluginSource, command: string, args?: string): Promise<void>
}

export interface PiToolInfo {
  name: string
  description: string
  parameters: PluginJsonObject
  active: boolean
  exposure?: 'direct' | 'model-only' | 'codemode' | 'deferred' | 'hidden'
  source?: string | null
  blockedByMode?: boolean
}

export interface PiNativeToolMetadataChannel {
  list(source: PluginSource): Promise<readonly PiToolInfo[]>
}

export interface PiBashExecuteInput {
  command: string
  excludeFromContext: boolean
}

export interface PiBashResult {
  output: string
  exitCode: number | null
  cancelled: boolean
  truncated: boolean
  fullOutputPath: string | null
}

export interface PiNativeBashChannel {
  execute(source: PluginSource, input: PiBashExecuteInput): Promise<PiBashResult>
  abort(source: PluginSource): Promise<void>
}

export interface PiNativeBrowserChannel {
  prompt(source: PluginSource, input: PiPromptInput): Promise<PiPromptResult>
  readonly commands: PiNativeCommandChannel
  readonly tools: PiNativeToolMetadataChannel
  readonly bash: PiNativeBashChannel
  interrupt(source: PluginSource): Promise<void>
  // 人工重载该工作窗口当前绑定的 Pi 配置；旧宿主可能缺少此能力。
  reload?(workId: string): Promise<void>
}

export type BrowserNotificationLevel = PluginNotificationLevel

export interface BrowserNotificationInput {
  level: BrowserNotificationLevel
  title: string
  description?: string
}

export interface BrowserPluginGlobalStateHost {
  getSnapshot(): PluginJsonObject | null
  subscribe(listener: () => void): PluginDisposer
}

export interface BrowserTunnelSnapshot {
  readonly status: 'connecting' | 'ready' | 'recovering' | 'failed' | 'closed'
  readonly localPort: number | null
  readonly path: 'direct' | 'relay' | 'unknown' | null
  readonly error: string | null
}

export interface BrowserTunnelHandle {
  getSnapshot(): BrowserTunnelSnapshot
  subscribe(listener: () => void): PluginDisposer
  close(): Promise<void>
}

export interface BrowserTunnelHost {
  open(input: { remotePort: number }): BrowserTunnelHandle
}

export interface BrowserFloatingHandle {
  close(): void
}

export interface BrowserFloatingImplementation {
  mount: BrowserMount<BrowserFloatingHandle>
}

export interface BrowserFloatingOpenInput {
  id: string
  load(): Promise<BrowserFloatingImplementation>
}

export interface BrowserFloatingHost {
  open(input: BrowserFloatingOpenInput): BrowserFloatingHandle
}

export interface BrowserPluginHost {
  readonly floating: BrowserFloatingHost
  readonly events: HostEvents<BrowserHostEventMap>
  readonly settings: HostSettings
  /** 映射当前工作台后端的已发布 TCP 端口；旧宿主或无原生能力时不可用。 */
  readonly tunnels?: BrowserTunnelHost
  notify(input: BrowserNotificationInput): void
  readonly globalState: BrowserPluginGlobalStateHost
  readonly piDesk: PiDeskBrowserChannel
  readonly pi: PiNativeBrowserChannel
  readonly workSessions: BrowserWorkSessionHost
  readonly workSessionFiles: BrowserWorkSessionFileHost
  readonly projects: {
    preview(directory: string): void
  }
  readonly terminals?: {
    open(input: { cwd: string }): Promise<void>
  }
  readonly logs: BrowserPluginLogHost
  readonly theme: BrowserThemeHost
  readonly connection: BrowserConnectionHost
  readonly locale?: BrowserLocaleHost
}

export type BrowserMount<TTarget> = (context: {
  container: HTMLElement
  target: TTarget
  host: BrowserPluginHost
  signal: AbortSignal
}) => void | PluginDisposer | Promise<void | PluginDisposer>

export interface BrowserApplicationTarget {
  kind: 'application'
  initialContext: BrowserApplicationContext | null
  close(): void
}

export interface BrowserWidgetTarget {
  kind: 'widget'
  source: PluginSource
}

export interface BrowserSessionHeaderItemTarget {
  kind: 'session-header-item'
  source: PluginSource
  presentation: 'inline' | 'overflow'
}

export interface BrowserComposerPanelTarget {
  kind: 'composer-panel'
  source: PluginSource
  close(): void
}

export type BrowserBeforeLeaveHandler = () => boolean | Promise<boolean>

export interface BrowserSettingsPageTarget {
  kind: 'settings-page'
  close(): void
  setBeforeLeave(handler: BrowserBeforeLeaveHandler | null): void
}

export type BrowserFilePreviewMode = 'session' | 'expanded' | 'standalone'

export interface BrowserFilePreviewOptions {
  // 省略时兼容此前行为：在来源会话的文件工作区打开。
  mode?: BrowserFilePreviewMode
  // 仅 standalone 使用；支持会话 cwd 下规范相对路径或服务端绝对路径，须包含初始 path，重复路径只保留首次出现。
  imagePaths?: readonly string[]
}

export interface BrowserWorkSessionFileHost {
  // preview/reveal 支持会话 cwd 下规范相对路径或服务端绝对文件路径（可在项目外）。
  preview(source: PluginSource, path: string, options?: BrowserFilePreviewOptions): void
  reveal(source: PluginSource, path: string): Promise<void>
  // 文件缺失返回 null；调用方持有 Blob，负责取消请求和释放自己创建的 URL。
  readImage(source: PluginSource, path: string, signal?: AbortSignal): Promise<Blob | null>
  // 同 readImage 的项目相对路径和生命周期；静态 WebP，最长边 128px，不回退原图。
  readImageThumbnail?(
    source: PluginSource,
    path: string,
    signal?: AbortSignal
  ): Promise<Blob | null>
}

export interface BrowserSessionFileHost {
  // 路径规则与 BrowserWorkSessionFileHost 的 preview/reveal 一致。
  preview(path: string, options?: BrowserFilePreviewOptions): void
  reveal(path: string): Promise<void>
}

export interface BrowserSessionSidebarHeaderAction {
  label: string
  icon?: import('./shared.js').BrowserContributionIcon
  disabled?: boolean
  busy?: boolean
  onSelect(): void | Promise<void>
}

export interface BrowserSessionSidebarTabTarget {
  kind: 'session-sidebar-tab'
  source: PluginSource
  cwd: string
  files: BrowserSessionFileHost
  // 整体替换当前挂载的顶部操作；旧宿主可能缺少此能力。
  setHeaderActions?(actions: readonly BrowserSessionSidebarHeaderAction[]): void
}

export interface TemporaryMessageLocation {
  tempId: string
}

export interface DurableMessageLocation {
  index: number
  entryId: string
}

export interface PublicMessageUsage {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  costUsd: number
}

export interface PublicMessageFixed {
  timestampMs: number | null
  viewKey: string
  type: string
  status?: 'running' | 'completed' | 'error' | 'aborted'
  hasDetail: boolean
  usage?: PublicMessageUsage | null
}

export type PublicMessageSnapshot = {
  location: TemporaryMessageLocation | DurableMessageLocation
  fixed: PublicMessageFixed
  summary: PluginJsonObject
  detail?: PluginJsonObject | null
}

export type BrowserMessageHandleListener = () => void

export interface BrowserMessageHandle {
  getSnapshot(): PublicMessageSnapshot
  subscribe(listener: BrowserMessageHandleListener): PluginDisposer
  loadDetail(): Promise<PluginJsonObject | null>
}

export interface BrowserMessageViewTarget {
  kind: 'message-view'
  message: BrowserMessageHandle
  reportError(error: unknown): void
}

export interface BrowserApplicationImplementation {
  mount: BrowserMount<BrowserApplicationTarget>
}

export interface BrowserComposerPanelImplementation {
  mount: BrowserMount<BrowserComposerPanelTarget>
}

export interface BrowserSettingsPageImplementation {
  mount: BrowserMount<BrowserSettingsPageTarget>
}

export interface BrowserMessageViewImplementation {
  mount: BrowserMount<BrowserMessageViewTarget>
}

export interface BrowserSessionSidebarTabImplementation {
  mount: BrowserMount<BrowserSessionSidebarTabTarget>
}

export interface BrowserWidgetImplementation {
  mount: BrowserMount<BrowserWidgetTarget>
}

export interface BrowserSessionHeaderItemImplementation {
  mount: BrowserMount<BrowserSessionHeaderItemTarget>
}

export type BrowserContributionImplementation =
  | BrowserWidgetImplementation
  | BrowserSessionHeaderItemImplementation
  | BrowserApplicationImplementation
  | BrowserComposerPanelImplementation
  | BrowserSettingsPageImplementation
  | BrowserMessageViewImplementation
  | BrowserSessionSidebarTabImplementation

export interface BrowserApplicationResolveContext {
  readonly workSessions: readonly PluginWorkSession[]
  readonly host: BrowserPluginHost
  readonly signal: AbortSignal
}

export interface BrowserApplicationContributionDefinition {
  label: string
  title?: string
  icon?: import('./shared.js').BrowserContributionIcon
  chrome?: 'host' | 'none'
  resolve?(context: BrowserApplicationResolveContext): boolean | Promise<boolean>
  load(): Promise<BrowserApplicationImplementation>
}

export interface BrowserComposerPanelContributionDefinition {
  label: string
  icon?: import('./shared.js').BrowserContributionIcon
  load(): Promise<BrowserComposerPanelImplementation>
}

export interface BrowserSettingsPageContributionDefinition {
  label: string
  icon?: import('./shared.js').BrowserContributionIcon
  load(): Promise<BrowserSettingsPageImplementation>
}

export interface BrowserMessageViewContributionDefinition {
  viewKey: string
  priority: number
  load(): Promise<BrowserMessageViewImplementation>
}

export interface BrowserSessionSidebarTabContributionDefinition {
  label: string
  icon?: import('./shared.js').BrowserContributionIcon
  load(): Promise<BrowserSessionSidebarTabImplementation>
}

export interface BrowserWidgetDefinition {
  placement?: 'aboveEditor' | 'belowEditor'
  load(): Promise<BrowserWidgetImplementation>
}

export interface BrowserSessionHeaderActionContext {
  source: PluginSource
  host: BrowserPluginHost
  signal: AbortSignal
}

export interface BrowserSessionHeaderAction {
  type: 'action'
  icon: import('./shared.js').BrowserContributionIcon
  label: string
  onSelect(context: BrowserSessionHeaderActionContext): void | Promise<void>
  load?: never
  minWidthRem?: never
}

export interface BrowserSessionHeaderCustom {
  type: 'custom'
  load(): Promise<BrowserSessionHeaderItemImplementation>
  icon?: never
  label?: never
  onSelect?: never
}

export interface BrowserSessionHeaderItemDefinition {
  inline: BrowserSessionHeaderAction | (BrowserSessionHeaderCustom & { minWidthRem: number })
  overflow: BrowserSessionHeaderAction | (BrowserSessionHeaderCustom & { minWidthRem?: never })
}

export interface BrowserContributionDefinitionMap {
  application: BrowserApplicationContributionDefinition
  'composer-panel': BrowserComposerPanelContributionDefinition
  'settings-page': BrowserSettingsPageContributionDefinition
  'message-view': BrowserMessageViewContributionDefinition
  'session-sidebar-tab': BrowserSessionSidebarTabContributionDefinition
}

export interface BrowserContributionImplementationMap {
  application: BrowserApplicationImplementation
  'composer-panel': BrowserComposerPanelImplementation
  'settings-page': BrowserSettingsPageImplementation
  'message-view': BrowserMessageViewImplementation
  'session-sidebar-tab': BrowserSessionSidebarTabImplementation
}

export type BrowserContributionDescriptor =
  | {
      kind: 'widget'
      contributionName: string
      placement: 'aboveEditor' | 'belowEditor'
    }
  | {
      kind: 'session-header-item'
      contributionName: string
      inline:
        | Pick<BrowserSessionHeaderAction, 'type' | 'icon' | 'label'>
        | { type: 'custom'; minWidthRem: number }
      overflow: Pick<BrowserSessionHeaderAction, 'type' | 'icon' | 'label'> | { type: 'custom' }
    }
  | {
      kind: 'application'
      contributionName: string
      label: string
      title: string
      icon?: import('./shared.js').BrowserContributionIcon
      chrome: 'host' | 'none'
    }
  | {
      kind: 'composer-panel'
      contributionName: string
      label: string
      icon?: import('./shared.js').BrowserContributionIcon
    }
  | {
      kind: 'settings-page'
      contributionName: string
      label: string
      icon?: import('./shared.js').BrowserContributionIcon
    }
  | {
      kind: 'message-view'
      contributionName: string
      viewKey: string
      priority: number
    }
  | {
      kind: 'session-sidebar-tab'
      contributionName: string
      label: string
      icon?: import('./shared.js').BrowserContributionIcon
    }

export interface BrowserPluginNotificationEvent {
  notificationId: string
  data: PluginJsonObject
}

export type BrowserPluginNotificationEventListener = (
  event: BrowserPluginNotificationEvent
) => void | Promise<void>

export interface BrowserPluginNotifications {
  onEvent(name: string, listener: BrowserPluginNotificationEventListener): PluginDisposer
}

export interface BrowserPluginFacade {
  readonly name: string
  readonly host: BrowserPluginHost
  readonly notifications: BrowserPluginNotifications
  notify(input: BrowserNotificationInput): void
  registerContribution<K extends BrowserContributionKind>(
    kind: K,
    contributionName: string,
    definition: BrowserContributionDefinitionMap[K]
  ): void
  registerWidget(contributionName: string, definition: BrowserWidgetDefinition): void
  registerSessionHeaderItem(
    contributionName: string,
    definition: BrowserSessionHeaderItemDefinition
  ): void
  onPush(listener: (message: PluginPushMessage) => void): PluginDisposer
}

function copyWithLegacyCommand(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false

  const activeElement =
    document.activeElement instanceof HTMLElement ? document.activeElement : null
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.setAttribute('aria-hidden', 'true')
  textarea.style.position = 'fixed'
  textarea.style.top = '-9999px'
  textarea.style.left = '-9999px'
  textarea.style.width = '1px'
  textarea.style.height = '1px'
  textarea.style.opacity = '0'

  try {
    document.body.append(textarea)
    textarea.select()
    textarea.setSelectionRange(0, textarea.value.length)
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    textarea.remove()
    try {
      activeElement?.focus()
    } catch {
      // 焦点恢复失败不影响已完成的复制。
    }
  }
}

/**
 * 在用户操作中复制文本，优先使用 Clipboard API，并兼容不安全上下文和旧 WebView。
 */
export async function copyBrowserText(text: string): Promise<boolean> {
  const clipboard = typeof navigator === 'undefined' ? undefined : navigator.clipboard
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text)
      return true
    } catch {
      // Clipboard API 被权限或运行环境拒绝时，继续尝试旧版浏览器能力。
    }
  }

  return copyWithLegacyCommand(text)
}

export type BrowserEntryFactory = (plugin: BrowserPluginFacade) => void | PluginDisposer

export function defineBrowserEntry(factory: BrowserEntryFactory): BrowserEntryFactory {
  if (typeof factory !== 'function') throw new Error('Browser Entry factory must be a function')
  return factory
}

export class BrowserPluginError extends Error {
  readonly pluginName: string
  readonly contributionName: string | null
  readonly phase: string

  constructor(input: {
    pluginName: string
    contributionName?: string | null
    phase: string
    message: string
    cause?: unknown
  }) {
    super(input.message, { cause: input.cause })
    this.name = 'PiDeskBrowserPluginError'
    this.pluginName = input.pluginName
    this.contributionName = input.contributionName ?? null
    this.phase = input.phase
  }
}
