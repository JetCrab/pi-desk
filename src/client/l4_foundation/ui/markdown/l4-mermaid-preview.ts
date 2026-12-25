import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject
} from 'react'
import type { L4MermaidDiagram } from './l4-mermaid'

export const L4MermaidViewport = createContext<RefObject<HTMLElement | null> | null>(null)
export const L4_MERMAID_MIN_SCALE = 0.85

export type L4MermaidResult = { dark: boolean; diagram: L4MermaidDiagram | null }

export const L4MermaidStream = createContext<Map<string, L4MermaidResult> | null>(null)

// Streamdown 切回 static 时会重新挂载代码块。仅在同一条流式消息内交接已完成的图。
export function useL4MermaidStream(streaming?: boolean): Map<string, L4MermaidResult> | null {
  const [diagrams] = useState(() => (streaming ? new Map<string, L4MermaidResult>() : null))
  useEffect(() => {
    if (!streaming) diagrams?.clear()
  }, [diagrams, streaming])
  return diagrams
}

export function useL4MermaidPreview(
  diagram: L4MermaidDiagram | null | undefined,
  actions: RefObject<HTMLDivElement | null>
): { scale: number; collapsedHeight?: number } {
  const viewport = useContext(L4MermaidViewport)
  const [limit, setLimit] = useState<number>()

  useLayoutEffect(() => {
    const scroll = viewport?.current
    const toolbar = actions.current
    if (!scroll || !toolbar || !diagram) return
    const mobile = window.matchMedia('(max-width: 1023px)')
    const measure = (): void => {
      const height = scroll.clientHeight
      if (!height) return
      const budget = mobile.matches ? Math.min(400, height * 0.55) : Math.min(520, height * 0.6)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      // 图表与按钮都按 rem 展示；扣除工具栏及图表上下合计 1rem 的留白。
      setLimit((budget - toolbar.offsetHeight) / rem - 1)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(scroll)
    observer.observe(toolbar)
    mobile.addEventListener('change', measure)
    measure()
    return () => {
      observer.disconnect()
      mobile.removeEventListener('change', measure)
    }
  }, [viewport, actions, diagram])

  if (!diagram || limit === undefined) return { scale: 1 }
  const scale = limit / (diagram.height / 16)
  if (scale >= L4_MERMAID_MIN_SCALE) return { scale: Math.min(1, scale) }
  // 折叠时保留原始阅读尺度，给底部操作留出 2rem。
  return { scale: 1, collapsedHeight: Math.max(3, limit - 2) }
}
