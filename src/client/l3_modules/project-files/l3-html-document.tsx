'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { L3ProjectFilePreview } from '@common/l3_modules/project-files/l3-project-files-contract'
import type { L3PreviewResource } from './l3-preview-resource'
import { L3CodeSurfaceToolbarButton } from './l3-code-surface-toolbar-button'
import { L3FileLoading } from './l3-file-loading'

export function L3HtmlDocument({
  file,
  title,
  onEscape,
  onSwitchPane
}: {
  file?: L3PreviewResource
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
  const [failure, setFailure] = useState('')
  const [loading, setLoading] = useState(true)
  const url = history.urls[history.index]
  const navigate = (index: number): void => {
    setFailure('')
    setLoading(true)
    setHistory({ ...history, index })
  }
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
        setHistory((old) => {
          const urls = [...old.urls.slice(0, old.index + 1), target.href].slice(-100)
          return { urls, index: urls.length - 1 }
        })
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [root, onEscape, onSwitchPane, url])
  if (!url)
    return (
      <p role="alert" className="p-4 text-sm">
        {t('previewUnavailable')}
      </p>
    )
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
        <iframe
          key={url}
          ref={frame}
          className="block size-full border-0 bg-white"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          src={url}
          title={title}
          onLoad={() => setLoading(false)}
        />
        {loading ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-9 bg-background/90">
            <L3FileLoading />
          </div>
        ) : null}
      </div>
    </div>
  )
}
