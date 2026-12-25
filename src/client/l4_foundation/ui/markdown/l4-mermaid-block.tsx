'use client'

import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CodeXmlIcon,
  CopyIcon,
  DownloadIcon,
  ExpandIcon,
  WorkflowIcon
} from 'lucide-react'
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent
} from 'react'
import { useTranslation } from 'react-i18next'
import { CodeBlock, StreamdownContext } from 'streamdown'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@client/l4_foundation/ui/shadcn/dropdown-menu'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import {
  downloadL4Mermaid,
  getL4MermaidLimitReason,
  readL4MermaidCache,
  renderL4Mermaid,
  writeL4MermaidCache
} from './l4-mermaid'
import {
  L4MermaidStream,
  L4MermaidViewport,
  useL4MermaidPreview,
  type L4MermaidResult
} from './l4-mermaid-preview'
import { L4MermaidSvg, L4MermaidViewer } from './l4-mermaid-viewer'
import styles from './l4-mermaid.module.css'

// Mermaid 的 initialize 会改写全局配置，必须与对应的 render 一起排队。
let renderQueue = Promise.resolve()

function observeTheme(listener: () => void): () => void {
  const observer = new MutationObserver(listener)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

function isDark(): boolean {
  return document.documentElement.classList.contains('dark')
}

export default function L4MermaidBlock({ code }: { code: string }): React.JSX.Element {
  const { t } = useTranslation('common')
  const toast = useL4AppToast()
  const block = useRef<HTMLDivElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const expand = useRef<HTMLButtonElement>(null)
  const chartId = useId()
  const dark = useSyncExternalStore(observeTheme, isDark, () => false)
  const stream = useContext(L4MermaidStream)
  const viewport = useContext(L4MermaidViewport)
  const { isAnimating } = useContext(StreamdownContext)
  const limitReason = viewport ? getL4MermaidLimitReason(code) : null
  const [rendered, setRendered] = useState<L4MermaidResult | undefined>(() => {
    const cached = readL4MermaidCache(code, dark)
    return stream?.get(code) ?? (cached ? { dark, diagram: cached } : undefined)
  })
  const diagram = limitReason ? null : rendered?.diagram
  const [source, setSource] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [copied, setCopied] = useState(false)
  const showSource = source || diagram === null
  const { scale, collapsedHeight } = useL4MermaidPreview(diagram, actions)
  const [expanded, setExpanded] = useState(false)
  const openViewer = (event: MouseEvent<HTMLButtonElement>): void => {
    expand.current = event.currentTarget
    setFullscreen(true)
  }

  useEffect(() => {
    if (rendered?.dark === dark) return
    let cancelled = false
    if (limitReason) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || cancelled) return
        observer.disconnect()
        renderQueue = renderQueue.then(async () => {
          if (cancelled) return
          const cached = readL4MermaidCache(code, dark)
          if (cached) {
            if (cancelled) return
            const result = { dark, diagram: cached }
            if (isAnimating) stream?.set(code, result)
            setRendered(result)
            return
          }
          try {
            const diagram = await renderL4Mermaid(code, dark)
            writeL4MermaidCache(code, dark, diagram)
            const result = { dark, diagram }
            if (cancelled) return
            if (isAnimating) stream?.set(code, result)
            setRendered(result)
          } catch (error) {
            if (cancelled) return
            console.warn('[Pi Desk][Markdown] Mermaid 渲染失败', error)
            setRendered({ dark, diagram: null })
          }
        })
      },
      { rootMargin: '300px' }
    )
    observer.observe(block.current!)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [code, dark, isAnimating, limitReason, rendered?.dark, stream])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [copied])

  if (diagram === undefined) {
    return (
      <div ref={block} className={`${styles.pending} pi-desk-wait`} data-streamdown="mermaid-block">
        <L4LoadingSpinner className="size-4" aria-label={t('loading')} />
      </div>
    )
  }

  const copy = async (): Promise<void> => {
    if (await copyL4BrowserText(code)) setCopied(true)
    else toast.error(t('diagramCopyFailed'))
  }
  const download = (format: 'svg' | 'png' | 'mmd'): void => {
    void downloadL4Mermaid(format, code, diagram ?? undefined).catch((error: unknown) => {
      console.warn('[Pi Desk][Markdown] 导出图表失败', { format, error })
      toast.error(t('diagramDownloadFailed'))
    })
  }
  const copyLabel = t(copied ? 'diagramCopied' : 'diagramCopy')
  const viewLabel = t(showSource ? 'diagram' : 'diagramSource')
  return (
    <div ref={block} className={styles.block} data-streamdown="mermaid-block">
      <div ref={actions} className={styles.actions}>
        {showSource && <span className="mr-auto px-2 text-sm font-medium">Mermaid</span>}
        {diagram && (
          <Button
            size="icon-sm"
            variant="ghost"
            title={viewLabel}
            aria-label={viewLabel}
            onClick={() => setSource(!source)}
          >
            {showSource ? <WorkflowIcon /> : <CodeXmlIcon />}
          </Button>
        )}
        <Button
          size="icon-sm"
          variant="ghost"
          title={copyLabel}
          aria-label={copyLabel}
          onClick={() => void copy()}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                title={t('diagramDownload')}
                aria-label={t('diagramDownload')}
              />
            }
          >
            <DownloadIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" finalFocus>
            {diagram && <DropdownMenuItem onClick={() => download('svg')}>SVG</DropdownMenuItem>}
            {diagram && <DropdownMenuItem onClick={() => download('png')}>PNG</DropdownMenuItem>}
            <DropdownMenuItem onClick={() => download('mmd')}>Mermaid (.mmd)</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {diagram && (
          <Button
            size="icon-sm"
            variant="ghost"
            title={t('diagramExpand')}
            aria-label={t('diagramExpand')}
            onClick={openViewer}
          >
            <ExpandIcon />
          </Button>
        )}
      </div>
      {diagram === null && (
        <p role="alert" className="px-2 text-sm text-muted-foreground">
          {t(limitReason ? 'diagramLimit' : 'diagramError')}
        </p>
      )}
      {showSource ? (
        <CodeBlock language="mermaid" code={code} lineNumbers={false} />
      ) : (
        <>
          <div id={chartId} className={styles.inline} data-streamdown="mermaid">
            <L4MermaidSvg
              diagram={diagram}
              scale={scale}
              maxHeight={expanded ? undefined : collapsedHeight}
            />
          </div>
          {collapsedHeight !== undefined && (
            <div className={styles.more}>
              <Button
                size="sm"
                variant="ghost"
                aria-expanded={expanded}
                aria-controls={chartId}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <ChevronUpIcon /> : <ChevronDownIcon />}
                {t(expanded ? 'diagramCollapse' : 'diagramShowAll')}
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                title={t('diagramExpand')}
                aria-label={t('diagramExpand')}
                onClick={openViewer}
              >
                <ExpandIcon />
              </Button>
            </div>
          )}
        </>
      )}
      {fullscreen && diagram && (
        <L4MermaidViewer diagram={diagram} trigger={expand} onClose={() => setFullscreen(false)} />
      )}
    </div>
  )
}
