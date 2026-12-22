'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { L3ProjectFilePreview } from '@common/l3_modules/project-files/l3-project-files-contract'
import { buildL3FilePreviewHtml } from './l3-file-preview-html'
import type { L3PreviewResource } from './l3-preview-resource'
import { L3CodeSurfaceToolbarButton } from './l3-code-surface-toolbar-button'
import { L3FileLoading } from './l3-file-loading'

export function L3HtmlDocument({
  file,
  content,
  title,
  onEscape,
  onSwitchPane
}: {
  file?: L3PreviewResource
  content: string
  title: string
  onEscape: () => void
  onSwitchPane?: () => void
}): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  const frame = useRef<HTMLIFrameElement>(null)
  const root = `${window.location.origin}${L3ProjectFilePreview.path}/site/${file?.id}/`
  const home = file?.sitePath
    ? root + file.sitePath.split('/').map(encodeURIComponent).join('/')
    : ''
  const [history, setHistory] = useState({ urls: [home], index: 0 })
  const [page, setPage] = useState<{ url: string; html: string }>()
  const [failure, setFailure] = useState('')
  const [loading, setLoading] = useState(true)
  const url = history.urls[history.index]
  const html = url === home ? content : page?.url === url ? page.html : undefined
  const source = useMemo(
    () => (html === undefined ? undefined : buildL3FilePreviewHtml(html, url || undefined)),
    [html, url]
  )
  const navigate = (index: number): void => {
    setFailure('')
    setLoading(true)
    setPage(undefined)
    setHistory({ ...history, index })
  }
  useEffect(() => {
    if (url === home) return
    const controller = new AbortController()
    void fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      headers: { 'X-Pi-Desk-Client-Id': file!.clientId }
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status))
        const html = await response.text()
        if (!controller.signal.aborted) setPage({ url, html })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setFailure(url.slice(root.length))
        setLoading(false)
      })
    return () => controller.abort()
  }, [url, home, root, file])
  useEffect(() => {
    function receive(event: MessageEvent): void {
      if (!frame.current || event.source !== frame.current.contentWindow) return
      if (event.data === 'pi-desk:file-escape') onEscape()
      if (event.data === 'pi-desk:file-switch-pane') onSwitchPane?.()
      const link = event.data?.url
      if (typeof link !== 'string' || !URL.canParse(link)) return
      const target = new URL(link)
      if (event.data.kind === 'pi-desk:asset-error') {
        setFailure(
          target.href.startsWith(root)
            ? target.pathname.slice(new URL(root).pathname.length)
            : target.pathname
        )
      } else if (
        event.data.kind === 'pi-desk:page' &&
        target.href.startsWith(root) &&
        /\.html?$/i.test(target.pathname)
      ) {
        if (url === target.href) return
        setFailure('')
        setLoading(true)
        setPage(undefined)
        setHistory((old) => {
          const urls = [...old.urls.slice(0, old.index + 1), target.href].slice(-100)
          return { urls, index: urls.length - 1 }
        })
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [root, onEscape, onSwitchPane, url])
  return (
    <div className="flex size-full min-h-0 flex-col">
      {history.urls.length > 1 || failure ? (
        <div className="flex shrink-0 items-center gap-1 border-b px-2 py-1">
          {history.index > 0 ? (
            <L3CodeSurfaceToolbarButton
              label={t('back')}
              onClick={() => navigate(history.index - 1)}
            >
              <ArrowLeftIcon className="size-4" />
            </L3CodeSurfaceToolbarButton>
          ) : null}
          {history.index < history.urls.length - 1 ? (
            <L3CodeSurfaceToolbarButton
              label={t('forward')}
              onClick={() => navigate(history.index + 1)}
            >
              <ArrowRightIcon className="size-4" />
            </L3CodeSurfaceToolbarButton>
          ) : null}
          <span className="truncate text-sm" role="status" title={failure}>
            {failure ? t('failedAsset', { path: failure }) : url.slice(root.length)}
          </span>
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        {source !== undefined ? (
          <iframe
            key={url}
            ref={frame}
            className="block size-full border-0 bg-white"
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            srcDoc={source}
            title={title}
            onLoad={() => setLoading(false)}
          />
        ) : null}
        {loading ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-9 bg-background/90">
            <L3FileLoading />
          </div>
        ) : null}
      </div>
    </div>
  )
}
