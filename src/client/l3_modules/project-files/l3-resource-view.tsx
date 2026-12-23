'use client'
import { Activity, lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeftIcon, ArrowRightIcon, FolderIcon, FileIcon } from 'lucide-react'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L3CodeSurfaceToolbarButton } from './l3-code-surface-toolbar-button'
import { L3FileCancelled, L3FileLoading, l3FileSize } from './l3-file-loading'
import {
  readL3PreviewBytes,
  type L3PreviewFormat,
  type L3PreviewResource,
  type L3Transfer
} from './l3-preview-resource'

const Office = lazy(() => import('./l3-office-document'))
const Structure = lazy(() => import('./l3-structured-document'))
const JsonDocument = lazy(() => import('./l3-json-document'))
const PAGE_BYTES = 256 * 1024

export function L3StructuredView({
  path,
  content,
  hidden
}: {
  path: string
  content: string
  hidden: boolean
}): React.JSX.Element | null {
  const json = /\.json$/i.test(path)
  if (hidden && !json) return null
  return (
    <Activity key={path} mode={hidden ? 'hidden' : 'visible'}>
      <Suspense fallback={<L3FileLoading path={path} />}>
        {json ? <JsonDocument content={content} /> : <Structure path={path} content={content} />}
      </Suspense>
    </Activity>
  )
}

export function L3ResourceView({
  path,
  file,
  format,
  onEscape
}: {
  path: string
  file: L3PreviewResource
  format: L3PreviewFormat
  onEscape: () => void
}): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  const [failed, setFailed] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const [mediaReady, setMediaReady] = useState(false)
  const [data, setData] = useState<ArrayBuffer>()
  const [page, setPage] = useState(0)
  const [progress, setProgress] = useState<L3Transfer>()
  const [entries, setEntries] =
    useState<{ filename: string; directory: boolean; uncompressedSize: number }[]>()
  const [visible, setVisible] = useState(200)
  const media = format === 'video' || format === 'audio'
  const raw = format === 'pdf' || media || format === 'binary'
  const start = page * PAGE_BYTES
  useEffect(() => {
    if (raw || cancelled) return
    const controller = new AbortController()
    const { signal } = controller
    async function load(): Promise<void> {
      if (format === 'archive') {
        const { ZipReader, HttpReader } = await import('@zip.js/zip.js')
        if (signal.aborted) return
        const reader = new ZipReader(
          new HttpReader(file.url, {
            forceRangeRequests: true,
            combineSizeEocd: true,
            headers: [['X-Pi-Desk-Client-Id', file.clientId]],
            fetch: (input, init) => fetch(input, { ...init, signal })
          })
        )
        try {
          const items = await reader.getEntries({ signal })
          if (!signal.aborted)
            setEntries(
              items.map(({ filename, directory, uncompressedSize }) => ({
                filename,
                directory,
                uncompressedSize
              }))
            )
        } finally {
          await reader.close()
        }
        return
      }
      // 多读三个字节以包含跨页 UTF-8 字符；下一页跳过同一字符的后续字节。
      const range = format === 'pages' ? `bytes=${start}-${start + PAGE_BYTES + 2}` : undefined
      const bytes = await readL3PreviewBytes(
        file,
        signal,
        (response) => response.arrayBuffer(),
        setProgress,
        range
      )
      if (!signal.aborted) setData(bytes)
    }
    void load().catch((error: unknown) => {
      if (signal.aborted) return
      console.warn('[Pi Desk][文件预览] 文件加载失败', { path, error })
      setFailed(true)
    })
    return () => controller.abort()
  }, [cancelled, file, format, path, raw, start])
  function cancel(): void {
    setData(undefined)
    setProgress(undefined)
    setCancelled(true)
  }
  if (cancelled) return <L3FileCancelled onRetry={() => setCancelled(false)} />
  if (failed || format === 'binary')
    return (
      <div
        className="flex size-full flex-col items-center justify-center gap-3 p-4 text-sm"
        role="status"
      >
        <span className="text-muted-foreground">
          {l3FileSize(file.size)} · {file.type}
        </span>
        {t('previewUnavailable')}
      </div>
    )
  if (media) {
    const props = {
      src: file.url,
      controls: true,
      preload: 'metadata',
      onLoadedMetadata: () => setMediaReady(true),
      onError: () => setFailed(true)
    }
    return (
      <div className="relative flex size-full items-center justify-center">
        {format === 'video' ? (
          <video className="size-full bg-black" playsInline {...props} />
        ) : (
          <audio className="w-full max-w-2xl" {...props} />
        )}
        {!mediaReady ? (
          <div className="absolute inset-0 bg-background">
            <L3FileLoading path={path} onCancel={cancel} />
          </div>
        ) : null}
      </div>
    )
  }
  if (format === 'archive' && entries)
    return (
      <div className="size-full overflow-auto p-3 text-sm">
        <p className="mb-2 text-muted-foreground">{t('archiveItems', { count: entries.length })}</p>
        {entries.slice(0, visible).map((entry, index) => (
          <div key={index} className="flex min-h-9 items-center gap-2 border-b py-1">
            {entry.directory ? (
              <FolderIcon className="size-4 shrink-0" />
            ) : (
              <FileIcon className="size-4 shrink-0" />
            )}
            <span className="min-w-0 flex-1 break-all">{entry.filename}</span>
            {entry.directory ? null : (
              <span className="text-xs tabular-nums text-muted-foreground">
                {l3FileSize(entry.uncompressedSize)}
              </span>
            )}
          </div>
        ))}
        {visible < entries.length ? (
          <Button variant="outline" onClick={() => setVisible(visible + 200)}>
            {t('showMore', { visible, total: entries.length })}
          </Button>
        ) : null}
      </div>
    )
  if (!raw && !data) return <L3FileLoading path={path} progress={progress} onCancel={cancel} />
  if (format === 'pages' && data) {
    const count = Math.ceil(file.size / PAGE_BYTES)
    const go = (next: number): void => {
      setData(undefined)
      setProgress(undefined)
      setPage(next)
    }
    return (
      <div className="flex size-full flex-col">
        <div className="flex items-center justify-center gap-2 border-b py-1 text-sm tabular-nums">
          {page > 0 ? (
            <L3CodeSurfaceToolbarButton label={t('previousPage')} onClick={() => go(page - 1)}>
              <ArrowLeftIcon className="size-4" />
            </L3CodeSurfaceToolbarButton>
          ) : null}
          {page + 1} / {count} · {l3FileSize(file.size)}
          {page + 1 < count ? (
            <L3CodeSurfaceToolbarButton label={t('nextPage')} onClick={() => go(page + 1)}>
              <ArrowRightIcon className="size-4" />
            </L3CodeSurfaceToolbarButton>
          ) : null}
        </div>
        <pre
          key={page}
          className="min-h-0 flex-1 overflow-auto p-4 font-mono text-sm leading-relaxed"
        >
          {decodeL3TextPage(data, start, PAGE_BYTES)}
        </pre>
      </div>
    )
  }
  return (
    <Suspense
      fallback={
        <L3FileLoading
          path={path}
          label={t(format === 'spreadsheet' ? 'parsingSpreadsheet' : 'preparingPreview')}
          onCancel={cancel}
        />
      }
    >
      <Office
        path={path}
        file={file}
        format={format}
        data={data}
        onEscape={onEscape}
        onCancel={cancel}
      />
    </Suspense>
  )
}

function decodeL3TextPage(data: ArrayBuffer, start: number, limit: number): string {
  const bytes = new Uint8Array(data)
  let first = 0
  if (start) while (first < bytes.length && (bytes[first] & 192) === 128) first++
  let last = Math.min(limit, bytes.length)
  while (last < bytes.length && (bytes[last] & 192) === 128) last++
  return new TextDecoder('utf-8', { ignoreBOM: start !== 0 }).decode(bytes.subarray(first, last))
}
