'use client'

import {
  memo,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
  type Ref,
  type RefObject
} from 'react'
import { useTranslation } from 'react-i18next'
import { L2ChatSourceSchema, type L2ChatSource } from '@common/l2_biz/chat/l2-chat-contract'
import type { L2WorkSessionListItem } from '@common/l2_biz/work-session/l2-work-session-contract'
import {
  Conversation,
  ConversationContent
} from '@client/l4_foundation/ui/ai-elements/conversation'
import { buildL3ConversationTurns } from '@client/l3_modules/conversation/l3-conversation-display'
import { L3ConversationProgressiveWindow } from '@client/l3_modules/conversation/l3-conversation-progressive-window'
import { L3ConversationTailSpacerObserver } from '@client/l3_modules/conversation/l3-conversation-viewport'
import {
  L3ConversationPresentationProvider,
  L3ConversationTurnView,
  type L3ConversationAcquireImage,
  type L3ConversationLoadDetail
} from '@client/l3_modules/conversation/l3-conversation-messages'
import { L3ConversationImageGallery } from '@client/l3_modules/conversation/l3-conversation-image-gallery'
import { L3ConversationMarkdownFiles } from '@client/l3_modules/conversation/l3-conversation-markdown'
import type { L3ConversationFileTarget } from '@client/l3_modules/conversation/l3-conversation-markdown-files'
import type { L2FileWorkspaceRuntime } from './file-workspace/l2-file-workspace-runtime'
import type { L2WorkbenchChatRuntime, L2WorkbenchChatViewportSnapshot } from './l2-workbench-chat'
import { L2WorkbenchEmptyState } from './l2-workbench-empty-state'
import type { L2WorkbenchChatInputRuntime } from './l2-workbench-chat-input-runtime'
import { L2WorkbenchChatNavigation } from './hooks/l2-workbench-chat-navigation'
import { L2WorkbenchChatFind } from './l2-workbench-chat-find-panel'
import findStyles from './l2-workbench-chat-find.module.css'
import { L2WorkbenchChatViewportManager } from './hooks/l2-workbench-chat-viewport'

export type L2PreviewConversationFile = (
  source: L2ChatSource,
  target: string | L3ConversationFileTarget
) => void

interface L2WorkbenchChatViewProps {
  findHost: HTMLElement | null
  openFindRef: Ref<() => void>
  composerMenuRef: RefObject<HTMLButtonElement | null>
  focused: boolean
  active: boolean
  visible: boolean
  workSession: L2WorkSessionListItem
  chatRuntime: L2WorkbenchChatRuntime
  inputRuntime: L2WorkbenchChatInputRuntime
  fileRuntime: L2FileWorkspaceRuntime
  onPreviewFile: L2PreviewConversationFile
  onResend: (source: L2ChatSource, entryId: string) => void
  resendDisabled: boolean
}

function L2WorkbenchChatViewComponent({
  findHost,
  openFindRef,
  composerMenuRef,
  focused,
  active,
  visible,
  workSession,
  chatRuntime,
  inputRuntime,
  fileRuntime,
  onPreviewFile,
  onResend,
  resendDisabled
}: L2WorkbenchChatViewProps): React.JSX.Element {
  const { t } = useTranslation('workbench')
  const source = useMemo(
    () =>
      L2ChatSourceSchema.parse({
        workId: workSession.workId,
        sessionId: workSession.sessionId,
        branchId: workSession.branchId
      }),
    [workSession.branchId, workSession.sessionId, workSession.workId]
  )
  const entrySnapshot = useMemo(
    () => chatRuntime.getViewportSnapshot(source),
    [chatRuntime, source]
  )
  const getSnapshot = useCallback(() => chatRuntime.getSourceState(source), [chatRuntime, source])
  const state = useSyncExternalStore(chatRuntime.subscribe, getSnapshot, getSnapshot)
  const getFollowRequest = useCallback(
    () => inputRuntime.getState(source).followRequested,
    [inputRuntime, source]
  )
  const followRequested = useSyncExternalStore(
    inputRuntime.subscribe,
    getFollowRequest,
    getFollowRequest
  )
  const clearFollowRequest = useCallback((): void => {
    inputRuntime.clearFollowRequest(source)
  }, [inputRuntime, source])
  // 异步任务仍是当前轮次的延续，不能只用 main_running 判断处理过程结束。
  const running =
    workSession.status === 'main_running' || workSession.status === 'background_running'
  const turns = useMemo(
    () =>
      buildL3ConversationTurns(
        { messages: state.messages, temporaryMessages: state.temporaryMessages },
        running
      ),
    [running, state.messages, state.temporaryMessages]
  )
  const hasMessages = state.messages.length > 0 || state.temporaryMessages.length > 0
  // 首条临时消息先于 WorkSession running 推送，视口需在消息出现时立即进入吸底。
  const viewportRunning = running || state.temporaryMessages.length > 0
  const latestUserTurn = turns.findLast((turn) => turn.user !== null) ?? null
  const latestUser = latestUserTurn?.user ?? null
  const latestUserAnchor = latestUser ? `${latestUser.identity}:user` : null
  const [findAt, setFindAt] = useState<string | null>()
  const [findReturn, setFindReturn] = useState<L2WorkbenchChatViewportSnapshot | null>(null)
  const finding = findAt !== undefined
  if (finding && (!focused || !visible || followRequested || latestUserAnchor !== findAt))
    setFindAt(undefined)

  const loadDetail = useCallback<L3ConversationLoadDetail>(
    async (message) => {
      if (!message.durable) return null
      if (message.detail !== undefined) return message.detail
      return chatRuntime.loadMessageDetail(
        source,
        message.durable.location.index,
        message.durable.location.entryId
      )
    },
    [chatRuntime, source]
  )
  const acquireImage = useCallback<L3ConversationAcquireImage>(
    (message, imageIndex) =>
      inputRuntime.acquireMessageImage({
        source,
        tempId: message.tempId,
        entryId: message.durable?.location.entryId ?? null,
        imageIndex
      }),
    [inputRuntime, source]
  )
  const previewFile = useCallback(
    (target: string | L3ConversationFileTarget): void => onPreviewFile(source, target),
    [onPreviewFile, source]
  )
  const readImage = useCallback(
    (path: string, signal: AbortSignal): Promise<Blob | null> =>
      fileRuntime.readChatImage(source, path, signal),
    [fileRuntime, source]
  )
  const markdownFiles = useMemo(
    () => ({
      preview: previewFile,
      readImage,
      inspect: (path: string) => fileRuntime.chatPathKind(source, path)
    }),
    [fileRuntime, source, previewFile, readImage]
  )
  const resend = useCallback(
    (entryId: string): void => onResend(source, entryId),
    [onResend, source]
  )
  const saveViewportSnapshot = useCallback(
    (snapshot: L2WorkbenchChatViewportSnapshot): void => {
      chatRuntime.saveViewportSnapshot(source, snapshot)
    },
    [chatRuntime, source]
  )
  const clearViewportSnapshot = useCallback((): void => {
    chatRuntime.clearViewportSnapshot(source)
  }, [chatRuntime, source])
  const recoverPresentation = useCallback(
    (): Promise<void> => chatRuntime.setPresentation(source, 'basic'),
    [chatRuntime, source]
  )

  return (
    <L3ConversationPresentationProvider
      basic={state.runtime.presentationMode === 'basic'}
      onRecover={recoverPresentation}
    >
      <Conversation
        className={`min-h-0 ${findStyles.conversation}`}
        initial={false}
        resize="instant"
        aria-label={t('chatMessages', {
          name: workSession.sessionTitle ?? workSession.projectName
        })}
      >
        <L3ConversationProgressiveWindow
          key={`window:${source.sessionId}:${source.branchId}`}
          turns={turns}
          active={visible}
          focusTurnIdentity={latestUserTurn?.identity ?? null}
          initialAnchor={viewportRunning ? (entrySnapshot?.messageId ?? null) : null}
        >
          {(turnWindow) => (
            <L3ConversationMarkdownFiles value={markdownFiles}>
              <L2WorkbenchChatFind
                host={findHost}
                openRef={openFindRef}
                menuTriggerRef={composerMenuRef}
                focused={focused && visible}
                open={finding}
                onOpenChange={(open) => setFindAt(open ? latestUserAnchor : undefined)}
                onRestoreReading={setFindReturn}
                turns={turns}
                turnWindow={turnWindow}
                syncing={state.syncStatus !== 'ready'}
                followRequested={followRequested}
              >
                <L3ConversationImageGallery>
                  <ConversationContent
                    scrollClassName="pi-desk-chat-scrollbar pi-desk-chat-conversation-scroll overflow-auto"
                    className="mx-auto min-h-full w-full max-w-3xl gap-0 space-y-6 px-3 py-3 sm:px-5"
                  >
                    {turnWindow.visibleTurns.map((turn, index) => {
                      const turnIndex = turnWindow.startIndex + index
                      return (
                        <L3ConversationTurnView
                          key={turn.identity}
                          turn={turn}
                          cwd={workSession.cwd}
                          logicalTail={turnWindow.containsTail && turnIndex === turns.length - 1}
                          onLoadDetail={loadDetail}
                          onAcquireImage={acquireImage}
                          onPreviewFile={previewFile}
                          onResend={resend}
                          resendDisabled={resendDisabled || state.syncStatus !== 'ready'}
                        />
                      )
                    })}
                  </ConversationContent>
                </L3ConversationImageGallery>
              </L2WorkbenchChatFind>
              {/* 内容先挂载，确保视口管理器的布局 effect 能取得滚动节点。 */}
              <L2WorkbenchChatViewportManager
                key={`viewport:${source.sessionId}:${source.branchId}`}
                active={active}
                visible={visible}
                running={viewportRunning}
                ready={hasMessages}
                finding={finding}
                findReturn={findReturn}
                containsTail={turnWindow.containsTail}
                latestUserAnchor={latestUserAnchor}
                entrySnapshot={entrySnapshot}
                followRequested={followRequested}
                onFollowHandled={clearFollowRequest}
                onResetToTail={turnWindow.resetToTail}
                onSaveSnapshot={saveViewportSnapshot}
                onClearSnapshot={clearViewportSnapshot}
              />
              <L3ConversationTailSpacerObserver active={visible} />
              <L2WorkbenchChatNavigation
                key={`navigation:${source.sessionId}:${source.branchId}`}
                active={visible}
                turns={turns}
                window={turnWindow}
              />
            </L3ConversationMarkdownFiles>
          )}
        </L3ConversationProgressiveWindow>
        {visible && !hasMessages && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <L2WorkbenchEmptyState
              loading={state.syncStatus !== 'ready' && workSession.messageCounts.total > 0}
            />
          </div>
        )}
      </Conversation>
    </L3ConversationPresentationProvider>
  )
}

export const L2WorkbenchChatView = memo(L2WorkbenchChatViewComponent)

L2WorkbenchChatView.displayName = 'L2WorkbenchChatView'
