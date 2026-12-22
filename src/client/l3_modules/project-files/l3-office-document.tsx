import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpIcon, ArrowDownIcon, MinusIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import FileViewer, { type FileViewerHandle, type ViewerOptions } from '@file-viewer/react'
import { L3ProjectFilePreview } from '@common/l3_modules/project-files/l3-project-files-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L4CodePreview } from '@client/l4_foundation/ui/code/l4-code-preview'
import type { L3PreviewFormat, L3PreviewResource } from './l3-preview-resource'
import { L3FileLoading } from './l3-file-loading'
import { L3CodeSurfaceToolbarButton as Tool } from './l3-code-surface-toolbar-button'

const vendor = `${L3ProjectFilePreview.path}/vendor`
async function optionsFor(
  format: L3PreviewFormat,
  locale: ViewerOptions['locale'],
  workerFailed: string
): Promise<ViewerOptions> {
  const base: ViewerOptions = { theme: 'light', locale, rendererMode: 'replace', toolbar: false }
  switch (format) {
    case 'pdf':
      return {
        ...base,
        renderers: (await import('@file-viewer/renderer-pdf')).pdfRenderer,
        pdf: {
          streaming: true,
          disableAutoFetch: true,
          disableStream: true,
          workerUrl: `${vendor}/pdf/pdf.worker.mjs`,
          cMapUrl: `${vendor}/pdf/cmaps/`,
          wasmUrl: `${vendor}/pdf/wasm/`,
          standardFontDataUrl: `${vendor}/pdf/standard_fonts/`,
          cjkFontFallbackPath: `${vendor}/pdf/fonts/`
        }
      }
    case 'word':
      return {
        ...base,
        renderers: (await import('@file-viewer/renderer-word')).wordRenderer,
        docx: {
          worker: true,
          workerUrl: `${vendor}/docx/docx.worker.js`,
          workerJsZipUrl: `${vendor}/docx/jszip.min.js`,
          externalResourcePolicy: 'block',
          renderAltChunks: false
        }
      }
    case 'presentation':
      return {
        ...base,
        renderers: (await import('@file-viewer/renderer-presentation')).presentationRenderer,
        presentation: {
          workerUrl: `${vendor}/pptx/pptx.worker.js`,
          pptModuleUrl: `${vendor}/ppt/dist/pptjs.mjs`,
          pptWorkerUrl: `${vendor}/ppt/dist/pptjs.worker.js`
        }
      }
    default:
      return {
        ...base,
        fit: 'actual',
        messages: { 'spreadsheet.error.workerFailed': workerFailed },
        renderers: (await import('@file-viewer/renderer-spreadsheet')).spreadsheetRenderer,
        spreadsheet: {
          worker: true,
          workerUrl: `${vendor}/xlsx/sheet.worker.js`,
          resizableColumns: true
        }
      }
  }
}

function decodeDelimited(data: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    return new TextDecoder('gb18030').decode(data)
  }
}

export default function L3OfficeDocument({
  file,
  path,
  data,
  format,
  onEscape,
  onCancel
}: {
  file: L3PreviewResource
  path: string
  data?: ArrayBuffer
  format: L3PreviewFormat
  onEscape: () => void
  onCancel: () => void
}): React.JSX.Element {
  const { t, i18n } = useTranslation('projectFiles')
  const ref = useRef<FileViewerHandle>(null)
  const [options, setOptions] = useState<ViewerOptions>()
  const [failed, setFailed] = useState(false)
  const [preparing, setPreparing] = useState(true)
  const [source, setSource] = useState(false)
  const [query, setQuery] = useState('')
  const [match, setMatch] = useState('')
  const [zoom, setZoom] = useState('100%')
  const filename = path.replaceAll('\\', '/').split('/').at(-1)
  const delimited = /\.(?:csv|tsv)$/i.test(path)
  const locale = i18n.language.startsWith('zh') ? 'zh-CN' : 'en-US'
  const text = useMemo(() => (source && data ? decodeDelimited(data) : ''), [source, data])
  useEffect(() => {
    let disposed = false
    let observer: MutationObserver | undefined
    const onRenderStatus: ViewerOptions['onRenderStatus'] = (status) => {
      if (disposed || status.scope !== 'document') return
      observer?.disconnect()
      if (status.state === 'loading') {
        setPreparing(true)
        return
      }
      // Flyfish 3.4 的 ready 早于首屏，表格、错误或密码框出现时才撤掉它的加载层。
      const loading =
        format === 'spreadsheet' && status.state === 'ready'
          ? ref.current
              ?.getController()
              ?.container.shadowRoot?.querySelector(
                '[data-file-viewer-spreadsheet-root] > .loading:not(.hidden)'
              )
          : null
      if (!loading) {
        setPreparing(false)
        return
      }
      observer = new MutationObserver(() => {
        if (!loading.classList.contains('hidden')) return
        observer?.disconnect()
        setPreparing(false)
      })
      observer.observe(loading, { attributeFilter: ['class'] })
    }
    void optionsFor(format, locale, t('spreadsheetWorkerFailed'))
      .then((result) => {
        if (!disposed) setOptions({ ...result, onRenderStatus })
      })
      .catch((error: unknown) => {
        if (disposed) return
        console.warn('[Pi Desk][文件预览] 查看器加载失败', { format, error })
        setFailed(true)
      })
    return () => {
      disposed = true
      observer?.disconnect()
    }
  }, [format, locale, t])
  async function search(direction: number): Promise<void> {
    const viewer = ref.current
    if (!viewer) return
    const state = await (!query
      ? viewer.clearDocumentSearch()
      : query !== viewer.getSearchState()?.query
        ? viewer.searchDocument(query)
        : direction > 0
          ? viewer.nextSearchResult()
          : viewer.previousSearchResult())
    if (!state || viewer !== ref.current) return
    setMatch(state.query ? `${state.currentIndex + 1}/${state.total}` : '')
    // Flyfish 3.4 搜索只请求命中分块，跳到分块首行时前一屏可能全空。
    const anchor = state.current?.anchor as {
      spreadsheet?: { sheetId: number; row: number; col: number }
    } | null
    const cell = anchor?.spreadsheet
    if (!cell || cell.row < 1) return
    for (const row of [cell.row - 1, cell.row]) {
      if (ref.current !== viewer || viewer.getSearchState()?.current?.id !== state.current?.id)
        return
      const range = {
        sheetId: cell.sheetId,
        startRow: row,
        endRow: row,
        startCol: cell.col,
        endCol: cell.col
      }
      const result = await viewer.applyViewState({ spreadsheet: { range } }, { notify: false })
      if (result?.spreadsheet?.status === 'cancelled') return
    }
  }
  async function scale(delta: number): Promise<void> {
    const viewer = ref.current
    if (!viewer) return
    const result = await (delta > 0
      ? viewer.zoomIn()
      : delta < 0
        ? viewer.zoomOut()
        : viewer.resetZoom())
    if (result) setZoom(result.label)
  }
  if (failed)
    return (
      <p className="p-6 text-center text-sm" role="alert">
        {t('previewUnavailable')}
      </p>
    )
  const loading = (
    <L3FileLoading
      path={path}
      label={t(format === 'spreadsheet' ? 'parsingSpreadsheet' : 'preparingPreview')}
      onCancel={onCancel}
    />
  )
  if (!options) return loading
  const waiting = preparing && !source
  return (
    <div className="relative flex size-full min-w-0 flex-col">
      {waiting ? <div className="absolute inset-0 z-10 bg-background">{loading}</div> : null}
      <div
        inert={waiting}
        className="flex shrink-0 flex-wrap items-center justify-end gap-1 border-b px-2 py-1"
      >
        {delimited ? (
          <Button
            className="mr-auto"
            variant="ghost"
            size="sm"
            onClick={() => setSource((value) => !value)}
          >
            {t(source ? 'tableView' : 'sourceMode')}
          </Button>
        ) : null}
        {!source ? (
          <>
            <form
              className="flex min-w-36 max-w-80 flex-1 items-center gap-1 rounded-lg border px-1"
              onSubmit={(e) => {
                e.preventDefault()
                void search(1)
              }}
            >
              <SearchIcon className="ml-1 size-4 shrink-0 text-muted-foreground" />
              <input
                className="h-7 w-0 flex-1 bg-transparent text-sm"
                type="search"
                placeholder={t('findInFile')}
                aria-label={t('findInFile')}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setMatch('')
                  if (!e.target.value) void ref.current?.clearDocumentSearch()
                }}
              />
              {match ? <span className="text-xs tabular-nums">{match}</span> : null}
              <Tool label={t('previousMatch')} onClick={() => void search(-1)}>
                <ArrowUpIcon className="size-4" />
              </Tool>
              <Tool label={t('nextMatch')} onClick={() => void search(1)}>
                <ArrowDownIcon className="size-4" />
              </Tool>
            </form>
            {format !== 'pdf' ? (
              <div className="flex items-center">
                <Tool label={t('zoomOut')} onClick={() => void scale(-1)}>
                  <MinusIcon className="size-4" />
                </Tool>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={t('resetZoom')}
                  onClick={() => void scale(0)}
                >
                  {zoom}
                </Button>
                <Tool label={t('zoomIn')} onClick={() => void scale(1)}>
                  <PlusIcon className="size-4" />
                </Tool>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
      <div inert={waiting} className="min-h-0 flex-1 overflow-hidden">
        {source ? (
          <L4CodePreview
            path={path}
            content={text}
            size={file.size}
            savedState={null}
            onSaveState={() => undefined}
            onEscape={onEscape}
          />
        ) : (
          <FileViewer
            ref={ref}
            filename={filename}
            url={data ? undefined : file.url}
            buffer={data}
            size={file.size}
            options={options}
            style={{ width: '100%', height: '100%' }}
          />
        )}
      </div>
    </div>
  )
}
