'use client'

import Panzoom, { type PanzoomObject } from '@panzoom/panzoom'
import { MaximizeIcon, MinusIcon, PlusIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import {
  L4AppDialogContent,
  L4AppDialogRoot,
  L4AppDialogTitle
} from '@client/l4_foundation/ui/l4-app-dialog'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import type { L4MermaidDiagram } from './l4-mermaid'
import { L4_MERMAID_MIN_SCALE } from './l4-mermaid-preview'
import styles from './l4-mermaid.module.css'

const TEXT_SELECTOR = 'text, tspan, textPath, foreignObject'

export function L4MermaidSvg({
  diagram,
  scale = 1,
  maxHeight
}: {
  diagram: L4MermaidDiagram
  scale?: number
  maxHeight?: number
}): React.JSX.Element {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    // 每份 SVG 独立作用域。全屏复用同一份布局，箭头 ID 和样式不与正文互相覆盖。
    const element = host.current!
    const shadow = element.shadowRoot ?? element.attachShadow({ mode: 'open' })
    const style = document.createElement('style')
    style.textContent = `svg {display:block;width:100%;height:auto}
      ${TEXT_SELECTOR}, foreignObject * {cursor:text;user-select:text !important;-webkit-user-select:text !important;pointer-events:auto}
      ::selection {background:#2156ad;color:white;fill:white;stroke:none}`
    const svg = diagram.svg.cloneNode(true) as SVGSVGElement
    let timer: number | undefined
    let selected = false
    const cancelPress = (): void => {
      if (timer === undefined) return
      window.clearTimeout(timer)
      timer = undefined
    }
    svg.onpointerdown = (event) => {
      cancelPress()
      selected = false
      const target = event.target
      if (!event.isPrimary || event.button !== 0 || !(target instanceof Element)) return
      const label = target.closest('text, foreignObject')
      if (!label) return
      if (event.pointerType === 'mouse') {
        // 指针越过字尾命中节点底图时，浏览器会清掉原生 SVG 选区。
        target.setPointerCapture(event.pointerId)
      } else if (event.pointerType === 'touch') {
        // 有些 WebView 不为 SVG 建立长按选区；已有原生选择时不要覆盖。
        timer = window.setTimeout(() => {
          const selection = window.getSelection()
          if (!selection?.isCollapsed) return
          selection.selectAllChildren(label)
          selected = true
        }, 500)
      }
    }
    svg.onpointermove = cancelPress
    svg.onpointerup = cancelPress
    svg.onpointercancel = cancelPress
    svg.ontouchend = (event) => {
      if (selected && event.cancelable) event.preventDefault()
    }
    shadow.replaceChildren(style, svg)
    return cancelPress
  }, [diagram])
  const width = diagram.width / 16
  return (
    <div
      className={styles.graph}
      ref={host}
      data-collapsed={maxHeight !== undefined || undefined}
      style={{
        width: `${width * scale}rem`,
        minWidth: `${width * L4_MERMAID_MIN_SCALE}rem`,
        maxHeight: maxHeight === undefined ? undefined : `${maxHeight}rem`
      }}
    />
  )
}

function fit(canvas: HTMLElement, panzoom: PanzoomObject): void {
  const graph = canvas.firstElementChild!
  const scale = Math.min(
    (canvas.clientWidth - 24) / graph.clientWidth,
    (canvas.clientHeight - 24) / graph.clientHeight,
    2.5
  )
  panzoom.reset({ startScale: scale, animate: false })
}

function MermaidCanvas({ diagram }: { diagram: L4MermaidDiagram }): React.JSX.Element {
  const { t } = useTranslation('common')
  const plane = useRef<HTMLDivElement>(null)
  const zoom = useRef<PanzoomObject | null>(null)
  const [percent, setPercent] = useState(100)

  useLayoutEffect(() => {
    const canvas = plane.current!
    const stage = canvas.parentElement!
    const panzoom = Panzoom(canvas, {
      canvas: true,
      noBind: true,
      pinchAndPan: true,
      cursor: 'grab',
      minScale: 0.01,
      maxScale: 8,
      step: 0.2
    })
    zoom.current = panzoom
    // Panzoom 默认禁止整层选字。只截获画布手势，不取消文字按下和长按的默认行为。
    stage.style.userSelect = ''
    canvas.style.userSelect = ''
    let forcePan = false
    const start = (event: PointerEvent): void => {
      if (event.button !== 0) return
      const target = event.composedPath()[0]
      if (!forcePan && target instanceof Element && target.closest(TEXT_SELECTOR)) return
      stage.setPointerCapture(event.pointerId)
      panzoom.handleDown(event)
    }
    const move = (event: PointerEvent): void => {
      if (stage.hasPointerCapture(event.pointerId)) panzoom.handleMove(event)
    }
    const updateZoom = (): void => {
      setPercent(Math.round(panzoom.getScale() * 100))
    }
    const reset = (): void => fit(canvas, panzoom)
    const observer = new ResizeObserver(reset)
    observer.observe(canvas)
    const controller = new AbortController()
    const { signal } = controller
    canvas.addEventListener('panzoomchange', updateZoom, { signal })
    stage.addEventListener('pointerdown', start, { signal })
    stage.addEventListener('pointermove', move, { signal })
    stage.addEventListener('pointerup', panzoom.handleUp, { signal })
    stage.addEventListener('pointercancel', panzoom.handleUp, { signal })
    stage.addEventListener('wheel', panzoom.zoomWithWheel, { passive: false, signal })
    const releaseSpace = (): void => {
      forcePan = false
    }
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.code === 'Space') {
          if (event.target instanceof HTMLButtonElement && !stage.matches(':hover')) return
          event.preventDefault()
          forcePan = true
        } else if ((event.ctrlKey || event.metaKey) && event.key === '0') {
          event.preventDefault()
          reset()
        }
      },
      { signal }
    )
    window.addEventListener(
      'keyup',
      (event) => {
        if (event.code === 'Space') releaseSpace()
      },
      { signal }
    )
    window.addEventListener('blur', releaseSpace, { signal })
    reset()
    return () => {
      observer.disconnect()
      controller.abort()
      panzoom.destroy()
      panzoom.resetStyle()
      zoom.current = null
    }
  }, [diagram])

  return (
    <>
      <div className={styles.stage}>
        <div ref={plane} className={styles.plane}>
          <L4MermaidSvg diagram={diagram} />
        </div>
      </div>
      <div className={styles.tools}>
        <Button
          size="icon-sm"
          variant="ghost"
          title={t('diagramZoomOut')}
          aria-label={t('diagramZoomOut')}
          onClick={() => zoom.current?.zoomOut({ animate: false })}
        >
          <MinusIcon />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-16 tabular-nums"
          title={t('diagramActualSize')}
          aria-label={t('diagramActualSize')}
          onClick={() => zoom.current?.reset({ animate: false })}
        >
          {percent}%
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          title={t('diagramZoomIn')}
          aria-label={t('diagramZoomIn')}
          onClick={() => zoom.current?.zoomIn({ animate: false })}
        >
          <PlusIcon />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          title={t('diagramFit')}
          aria-label={t('diagramFit')}
          onClick={() => fit(plane.current!, zoom.current!)}
        >
          <MaximizeIcon />
        </Button>
      </div>
    </>
  )
}

export function L4MermaidViewer({
  diagram,
  trigger,
  onClose
}: {
  diagram: L4MermaidDiagram
  trigger: RefObject<HTMLButtonElement | null>
  onClose: () => void
}): React.JSX.Element {
  const { t } = useTranslation('common')
  const popup = useRef<HTMLDivElement>(null)
  return (
    <L4AppDialogRoot
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <L4AppDialogContent
        ref={popup}
        initialFocus={popup}
        finalFocus={trigger}
        className="h-[var(--pi-desk-content-height)] max-h-none w-full max-w-none rounded-none border-0"
      >
        <L4AppDialogTitle className="flex h-12 shrink-0 items-center px-4 text-sm text-muted-foreground">
          Mermaid · {t('diagram')}
        </L4AppDialogTitle>
        <MermaidCanvas diagram={diagram} />
      </L4AppDialogContent>
    </L4AppDialogRoot>
  )
}
