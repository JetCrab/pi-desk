'use client'

import {
  CheckIcon,
  CodeXmlIcon,
  CopyIcon,
  DownloadIcon,
  ExpandIcon,
  WorkflowIcon
} from 'lucide-react'
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { CodeBlock, StreamdownContext, type CustomRendererProps } from 'streamdown'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@client/l4_foundation/ui/shadcn/dropdown-menu'
import { downloadL4Mermaid, renderL4Mermaid, type L4MermaidDiagram } from './l4-mermaid'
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

function MermaidBlock({ code }: { code: string }): React.JSX.Element {
  const { t } = useTranslation('common')
  const toast = useL4AppToast()
  const block = useRef<HTMLDivElement>(null)
  const expand = useRef<HTMLButtonElement>(null)
  const dark = useSyncExternalStore(observeTheme, isDark, () => false)
  const [diagram, setDiagram] = useState<L4MermaidDiagram | null>()
  const [source, setSource] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [copied, setCopied] = useState(false)
  const showSource = source || diagram === null

  useEffect(() => {
    let cancelled = false
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || cancelled) return
        observer.disconnect()
        renderQueue = renderQueue.then(async () => {
          if (cancelled) return
          try {
            const result = await renderL4Mermaid(code, dark)
            if (!cancelled) setDiagram(result)
          } catch (error) {
            if (cancelled) return
            console.warn('[Pi Desk][Markdown] Mermaid 渲染失败', error)
            setDiagram(null)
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
  }, [code, dark])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1500)
    return () => window.clearTimeout(timer)
  }, [copied])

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
      <div className={styles.actions}>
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
            ref={expand}
            size="icon-sm"
            variant="ghost"
            title={t('diagramExpand')}
            aria-label={t('diagramExpand')}
            onClick={() => setFullscreen(true)}
          >
            <ExpandIcon />
          </Button>
        )}
      </div>
      {diagram === null && (
        <p role="alert" className="px-2 text-sm text-muted-foreground">
          {t('diagramError')}
        </p>
      )}
      {showSource ? (
        <CodeBlock language="mermaid" code={code} lineNumbers={false} />
      ) : diagram ? (
        <div className={styles.inline} data-streamdown="mermaid">
          <L4MermaidSvg diagram={diagram} />
        </div>
      ) : (
        <div className={styles.pending} role="status">
          {t('loading')}
        </div>
      )}
      {fullscreen && diagram && (
        <L4MermaidViewer diagram={diagram} trigger={expand} onClose={() => setFullscreen(false)} />
      )}
    </div>
  )
}

export default function L4MermaidBlock({
  code,
  isIncomplete
}: CustomRendererProps): React.JSX.Element {
  const { isAnimating } = useContext(StreamdownContext)
  const { t } = useTranslation('common')
  if (isAnimating || isIncomplete)
    return (
      <div data-streamdown="mermaid-block" className={styles.pending} role="status">
        {t('diagramStreaming')}
      </div>
    )
  return <MermaidBlock key={code} code={code} />
}
