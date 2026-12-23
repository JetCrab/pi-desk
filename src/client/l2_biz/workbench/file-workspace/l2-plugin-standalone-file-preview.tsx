'use client'

import { DownloadIcon, RefreshCwIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { L3FileCancelled, L3FileLoading } from '@client/l3_modules/project-files/l3-file-loading'
import { L3HtmlDocument } from '@client/l3_modules/project-files/l3-html-document'
import { L3CodeSurfaceToolbarButton } from '@client/l3_modules/project-files/l3-code-surface-toolbar-button'
import { L3ResourceView, L3StructuredView } from '@client/l3_modules/project-files/l3-resource-view'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { useTranslation } from 'react-i18next'
import type { PluginSource } from '@jetcrab/pi-desk-sdk/browser'
import {
  l3ImageBlob,
  downloadL3Preview,
  type L3PreviewResource,
  type L3PreviewFormat,
  type L3Transfer
} from '@client/l3_modules/project-files/l3-preview-resource'
import { readL3ImagePreviewMode } from '@client/l3_modules/preferences/l3-work-session-file-preferences'
import {
  L4CodePreview,
  type L4CodePreviewState
} from '@client/l4_foundation/ui/code/l4-code-preview'
import { L3MarkdownPreview } from '@client/l3_modules/project-files/l3-markdown-preview'
import { getL3ProjectTextPreviewKind } from '@client/l3_modules/project-files/l3-project-text-preview'
import {
  L4AppDialogContent,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { L4ImageViewer } from '@client/l4_foundation/ui/l4-image-viewer'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L2StandaloneImageGallery } from './l2-standalone-image-gallery'
import type { L2WorkSessionFilesBiz } from './l2-work-session-files-biz'
import type { L2StandaloneImageCache } from './l2-standalone-image-cache'

export interface L2PluginStandaloneFilePreviewTarget {
  source: PluginSource
  cwd: string
  projectName: string
  path: string
  imagePaths?: readonly string[]
}

type StandaloneFileDocument =
  | { status: 'loading'; progress?: L3Transfer }
  | { status: 'resource'; file: L3PreviewResource; format: L3PreviewFormat }
  | { status: 'text'; content: string; size: number; file?: L3PreviewResource }
  | { status: 'image'; objectUrl: string }
  | { status: 'error'; message: string }

function fileName(path: string): string {
  return path.replaceAll('\\', '/').split('/').at(-1) ?? path
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback
}

export function L2PluginStandaloneFilePreview({
  target,
  biz,
  images,
  mobile,
  onClose
}: {
  target: L2PluginStandaloneFilePreviewTarget | null
  biz: L2WorkSessionFilesBiz
  images: L2StandaloneImageCache
  mobile: boolean
  onClose: () => void
}): React.JSX.Element | null {
  const { t } = useTranslation('workbench')
  const { t: filesT } = useTranslation('projectFiles')
  const toast = useL4AppToast()
  const [view, setView] = useState<{ mode: 'preview' | 'source'; scrollTop: number }>({
    mode: 'preview',
    scrollTop: 0
  })
  const previewScrollTop = useRef(0)
  const [editorState, setEditorState] = useState<L4CodePreviewState | null>(null)
  const [retry, setRetry] = useState(0)
  const [cancelled, setCancelled] = useState(false)
  const [document, setDocument] = useState<StandaloneFileDocument>(() => {
    const url =
      target && !target.imagePaths
        ? images.peek(target, target.path, readL3ImagePreviewMode())
        : null
    return url ? { status: 'image', objectUrl: url } : { status: 'loading' }
  })
  const [imageIndex, setImageIndex] = useState(() =>
    target?.imagePaths ? target.imagePaths.indexOf(target.path) : 0
  )

  useLayoutEffect(() => {
    if (!target || target.imagePaths || cancelled) return
    const controller = new AbortController()
    let active = true
    let release: (() => void) | undefined
    const mode = readL3ImagePreviewMode()
    const cached = images.get(target, target.path, mode)
    if (cached) return cached.release
    void biz
      .get(
        {
          workId: target.source.workId,
          cwd: target.cwd,
          path: target.path,
          imagePreviewMode: mode
        },
        controller.signal,
        (progress) => {
          if (active) setDocument({ status: 'loading', progress })
        }
      )
      .then((result) => {
        if (!active) {
          result.file?.release()
          return
        }
        release = result.file?.release
        if (result.kind === 'resource') {
          setDocument({ status: 'resource', file: result.file, format: result.format })
          return
        }
        if (result.kind === 'text') {
          setDocument({
            status: 'text',
            content: result.content,
            size: result.size,
            file: result.file
          })
          return
        }
        result.file?.release()
        const image = images.store(target, target.path, mode, l3ImageBlob(result))
        release = image.release
        setDocument({ status: 'image', objectUrl: image.url })
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return
        console.warn('[Pi Desk][PluginStandaloneFilePreview] 读取文件失败', {
          workId: target.source.workId,
          path: target.path,
          error: errorMessage(cause, t('standaloneReadFailed'))
        })
        setDocument({ status: 'error', message: errorMessage(cause, t('standaloneReadFailed')) })
      })
    return () => {
      active = false
      controller.abort()
      release?.()
    }
  }, [biz, images, retry, target, t, cancelled])

  if (!target) return null
  const path = target.imagePaths?.[imageIndex] ?? target.path
  const previewKind = getL3ProjectTextPreviewKind(path)
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <L4AppDialogContent
        className={
          mobile
            ? 'inset-x-0 top-[var(--pi-desk-window-inset)] bottom-0 h-[var(--pi-desk-content-height)] max-h-none w-dvw max-w-none translate-x-0 translate-y-0 rounded-none border-0 ring-0'
            : 'h-[min(94dvh,1080px)] w-[min(96dvw,1600px)] max-w-none'
        }
      >
        <L4AppDialogTitle className="sr-only">{fileName(path)}</L4AppDialogTitle>
        <section
          data-testid="plugin-standalone-file-preview"
          className="flex size-full min-h-0 min-w-0 flex-col overflow-hidden bg-background"
          aria-label={t('standaloneViewer', { name: target.projectName })}
        >
          <header className="flex min-h-14 shrink-0 items-center gap-3 border-b pl-3 pr-14 pt-[env(safe-area-inset-top)]">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" title={fileName(path)}>
                {fileName(path)}
              </p>
              <p
                className="truncate text-xs text-muted-foreground"
                title={`${target.projectName} · ${path}`}
              >
                {target.projectName} · {path}
              </p>
            </div>
            {previewKind && document.status === 'text' ? (
              <div
                className="flex shrink-0"
                role="group"
                aria-label={filesT(
                  previewKind === 'structure'
                    ? 'structure'
                    : previewKind === 'markdown'
                      ? 'markdownMode'
                      : 'htmlMode'
                )}
              >
                {(['preview', 'source'] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={view.mode === mode ? 'secondary' : 'ghost'}
                    aria-pressed={view.mode === mode}
                    onClick={() => {
                      if (view.mode !== mode) setView({ mode, scrollTop: previewScrollTop.current })
                    }}
                  >
                    {filesT(
                      mode === 'preview'
                        ? previewKind === 'structure'
                          ? 'structure'
                          : 'previewMode'
                        : 'sourceMode'
                    )}
                  </Button>
                ))}
              </div>
            ) : null}
            {document.status === 'text' || document.status === 'resource' ? (
              <L3CodeSurfaceToolbarButton
                label={filesT('reloadCurrentFile')}
                onClick={() => {
                  setDocument({ status: 'loading' })
                  setRetry((v) => v + 1)
                }}
              >
                <RefreshCwIcon className="size-4" />
              </L3CodeSurfaceToolbarButton>
            ) : null}
            <L3CodeSurfaceToolbarButton
              label={filesT('downloadOriginal')}
              onClick={() => {
                if ((document.status === 'resource' || document.status === 'text') && document.file)
                  downloadL3Preview(document.file)
                else
                  void biz
                    .download({
                      workId: target.source.workId,
                      cwd: target.cwd,
                      path,
                      imagePreviewMode: 'original'
                    })
                    .catch((e: unknown) => toast.error(errorMessage(e, t('standaloneReadFailed'))))
              }}
            >
              <DownloadIcon className="size-4" />
            </L3CodeSurfaceToolbarButton>
          </header>
          <div className="min-h-0 flex-1 overflow-hidden pb-[env(safe-area-inset-bottom)]">
            {target.imagePaths ? (
              <L2StandaloneImageGallery
                target={target}
                paths={target.imagePaths}
                index={imageIndex}
                onIndexChange={setImageIndex}
                biz={biz}
                images={images}
              />
            ) : cancelled ? (
              <L3FileCancelled onRetry={() => setCancelled(false)} />
            ) : document.status === 'loading' ? (
              <L3FileLoading
                path={path}
                progress={document.progress}
                onCancel={() => {
                  setDocument({ status: 'loading' })
                  setCancelled(true)
                }}
              />
            ) : document.status === 'resource' ? (
              <L3ResourceView
                key={document.file.id}
                path={path}
                file={document.file}
                format={document.format}
                onEscape={onClose}
              />
            ) : document.status === 'error' ? (
              <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  {document.message}
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    images.invalidate(target, target.path, readL3ImagePreviewMode())
                    setDocument({ status: 'loading' })
                    setRetry((value) => value + 1)
                  }}
                >
                  {t('reloadFile')}
                </Button>
              </div>
            ) : document.status === 'image' ? (
              <L4ImageViewer
                mode="inline"
                slides={[{ src: document.objectUrl, alt: target.path }]}
                ariaLabel={t('standaloneImage', { name: fileName(target.path) })}
              />
            ) : previewKind === 'markdown' && view.mode === 'preview' ? (
              <L3MarkdownPreview
                content={document.content}
                label={filesT('markdownPreview', { name: path })}
                savedScrollTop={view.scrollTop}
                onScroll={(scrollTop) => {
                  previewScrollTop.current = scrollTop
                }}
              />
            ) : previewKind === 'html' && view.mode === 'preview' ? (
              <L3HtmlDocument
                key={document.file?.id}
                file={document.file}
                title={t('standaloneHtml', { name: path })}
                onEscape={onClose}
              />
            ) : (
              <>
                {previewKind === 'structure' && (
                  <L3StructuredView
                    path={path}
                    content={document.content}
                    hidden={view.mode === 'source'}
                  />
                )}
                {(!previewKind || view.mode === 'source') && (
                  <L4CodePreview
                    path={target.path}
                    content={document.content}
                    size={document.size}
                    savedState={editorState}
                    onSaveState={(_path, state) => setEditorState(state)}
                    onEscape={onClose}
                  />
                )}
              </>
            )}
          </div>
        </section>
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}
