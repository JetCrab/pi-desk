import { mermaid, type MermaidConfig } from '@streamdown/mermaid'
import { createL4BrowserUuid } from '@client/l4_foundation/lib/l4-browser-uuid'

export interface L4MermaidDiagram {
  svg: SVGSVGElement
  width: number
  height: number
}

export type L4MermaidLimitReason = 'source' | 'complexity'

const L4_MERMAID_MAX_SOURCE_CHARS = 16 * 1024
const L4_MERMAID_MAX_LINES = 256
const L4_MERMAID_MAX_RELATIONSHIPS = 64
const L4_MERMAID_CACHE_LIMIT = 32
const mermaidCache = new Map<string, L4MermaidDiagram>()

function mermaidCacheKey(code: string, dark: boolean): string {
  return `${dark ? 'dark' : 'light'}:${code}`
}

export function readL4MermaidCache(code: string, dark: boolean): L4MermaidDiagram | undefined {
  return mermaidCache.get(mermaidCacheKey(code, dark))
}

export function writeL4MermaidCache(code: string, dark: boolean, diagram: L4MermaidDiagram): void {
  const key = mermaidCacheKey(code, dark)
  mermaidCache.delete(key)
  mermaidCache.set(key, diagram)
  while (mermaidCache.size > L4_MERMAID_CACHE_LIMIT) {
    const oldest = mermaidCache.keys().next().value
    if (oldest === undefined) return
    mermaidCache.delete(oldest)
  }
}

export function getL4MermaidLimitReason(code: string): L4MermaidLimitReason | null {
  if (code.length > L4_MERMAID_MAX_SOURCE_CHARS) return 'source'
  if (code.split(/\r?\n/u).length > L4_MERMAID_MAX_LINES) return 'complexity'
  const relationships = code.match(/(?:<\|--|--[>|o]|-\.-?>|={2,}>|-->|->>|->)/gu)?.length ?? 0
  return relationships > L4_MERMAID_MAX_RELATIONSHIPS ? 'complexity' : null
}

function diagramConfig(dark: boolean, code: string): MermaidConfig {
  const bg = dark ? '#181818' : '#ffffff'
  const fg = dark ? '#f2f3f6' : '#242933'
  const surface = dark ? '#292b2f' : '#f4f5f7'
  const border = dark ? '#555b64' : '#cbd1da'
  const line = dark ? '#a1a9b4' : '#798491'
  const label = dark ? '#c5cad3' : '#4b5362'
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    // 保留 Mermaid 默认的受保护项；文档不能用初始化指令注入宿主 CSS 或替换清洗配置。
    secure: [
      'secure',
      'securityLevel',
      'startOnLoad',
      'maxTextSize',
      'suppressErrorRendering',
      'maxEdges',
      'dompurifyConfig',
      'themeCSS',
      'htmlLabels'
    ],
    theme: 'base',
    fontFamily: 'Inter, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif',
    htmlLabels: false,
    themeVariables: {
      darkMode: dark,
      background: bg,
      fontSize: '15px',
      primaryColor: surface,
      secondaryColor: surface,
      tertiaryColor: surface,
      primaryTextColor: fg,
      secondaryTextColor: fg,
      tertiaryTextColor: fg,
      textColor: fg,
      primaryBorderColor: border,
      lineColor: line,
      edgeLabelBackground: bg,
      clusterBkg: dark ? '#20262e' : '#f1f6fc',
      clusterBorder: dark ? '#495d77' : '#b2c9e9',
      actorBkg: dark ? '#233550' : '#e5efff',
      actorBorder: dark ? '#6289bf' : '#88acf0',
      actorTextColor: fg,
      actorLineColor: line,
      signalColor: line,
      signalTextColor: fg,
      labelBoxBkgColor: surface,
      labelBoxBorderColor: border,
      labelTextColor: fg,
      loopTextColor: fg,
      xyChart: {
        backgroundColor: bg,
        titleColor: fg,
        dataLabelColor: fg,
        xAxisLabelColor: label,
        yAxisLabelColor: label,
        xAxisTitleColor: fg,
        yAxisTitleColor: fg,
        xAxisLineColor: line,
        yAxisLineColor: line,
        xAxisTickColor: line,
        yAxisTickColor: line,
        plotColorPalette: dark
          ? '#89b4ff,#71d2a2,#f9bc71,#c5a7fa,#fb91a6'
          : '#3265b7,#168461,#c07914,#8051bf,#c34161'
      }
    },
    themeCSS: `
      .node rect, .cluster rect, rect.actor { rx: 12px; ry: 12px; }
      .nodeLabel, .actor { font-weight: 500; }
      .messageText, .loopText, .edgeLabel text {
        paint-order: stroke fill; stroke: ${bg} !important; stroke-width: 4px; stroke-linejoin: round;
      }`,
    flowchart: {
      nodeSpacing: 40,
      // Mermaid 11 的状态图也读取 flowchart 间距，为双向迁移的两条标签留出空间。
      rankSpacing: /^\s*stateDiagram(?:-v2)?\b/m.test(code) ? 96 : 44,
      padding: 16,
      curve: 'basis',
      subGraphTitleMargin: { top: 6, bottom: 12 }
    },
    sequence: { actorMargin: 32, width: 124, height: 52, messageMargin: 36 },
    xyChart: { width: 660, height: 350 }
  }
}

export async function renderL4Mermaid(code: string, dark: boolean): Promise<L4MermaidDiagram> {
  const engine = mermaid.getMermaid(diagramConfig(dark, code))
  const result = await engine.render(`diagram-${createL4BrowserUuid()}`, code)
  const svg = new DOMParser().parseFromString(result.svg, 'image/svg+xml').documentElement
  if (!(svg instanceof SVGSVGElement)) throw new Error('Invalid Mermaid SVG')
  const { width, height } = svg.viewBox.baseVal
  if (!width || !height) throw new Error('Missing Mermaid viewBox')
  if (dark) {
    // 文档给分组指定的浅色背景优先级高于主题，保留色调但不让浅色标题消失。
    for (const rect of svg.querySelectorAll<SVGRectElement>('.cluster > rect')) {
      const { fill, stroke } = rect.style
      if (!fill || fill === 'none') continue
      rect.style.setProperty(
        'fill',
        `color-mix(in srgb, ${stroke || fill} 16%, #181818)`,
        'important'
      )
    }
  }
  svg.style.backgroundColor = dark ? '#181818' : '#ffffff'
  svg.style.removeProperty('max-width')
  svg.setAttribute('width', String(width))
  svg.setAttribute('height', String(height))
  return { svg, width, height }
}

async function toPng(svg: Blob, width: number, height: number): Promise<Blob> {
  const image = new Image()
  image.src = URL.createObjectURL(svg)
  try {
    await image.decode()
    const canvas = document.createElement('canvas')
    // 长时序图按像素预算缩放，避免导出时申请过大的画布。
    const scale = Math.min(
      2,
      8192 / Math.max(width, height),
      Math.sqrt(16000000 / (width * height))
    )
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))))
    })
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

export async function downloadL4Mermaid(
  format: 'mmd' | 'png' | 'svg',
  code: string,
  diagram?: L4MermaidDiagram
): Promise<void> {
  let file: Blob
  if (format === 'mmd') {
    file = new Blob([code], { type: 'text/plain;charset=utf-8' })
  } else {
    if (!diagram) return
    const svg = new Blob([new XMLSerializer().serializeToString(diagram.svg)], {
      type: 'image/svg+xml'
    })
    file = format === 'png' ? await toPng(svg, diagram.width, diagram.height) : svg
  }
  const link = document.createElement('a')
  link.download = `diagram.${format}`
  link.href = URL.createObjectURL(file)
  link.click()
  URL.revokeObjectURL(link.href)
}
