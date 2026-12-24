import { L4ProjectFilePreviewPathSchema } from '@common/l4_foundation/file/l4-project-file-contract'
import type { L4CodeLineNavigation } from '@client/l4_foundation/ui/code/l4-code-preview'
import { L4_MARKDOWN_ALLOWED_TAGS } from '@client/l4_foundation/ui/markdown/l4-markdown-remark'

export const L3_CONVERSATION_FILE_TAGS = {
  ...L4_MARKDOWN_ALLOWED_TAGS,
  a: ['href', 'title', 'dataPiFile', 'dataPiCode'],
  img: ['src', 'alt', 'title', 'dataPiFile']
}

interface MarkdownNode {
  type: string
  url?: string
  value?: string
  identifier?: string
  children?: MarkdownNode[]
  data?: { hProperties?: Record<string, string> }
}

export interface L3ConversationFileTarget {
  path: string
  directory: boolean
  navigation?: L4CodeLineNavigation
}

function isFileReference(url: string): boolean {
  if (/^(?:[a-z]:[\\/]|file:\/\/\/)/i.test(url)) return true
  if (/^[^:/\\]+\.[a-z0-9]+:\d+(?::\d+|-\d+)?$/i.test(url)) return true
  return !/^(?:[#?]|[a-z][\w+.-]*:)/i.test(url)
}

function isPathCandidate(code: string): boolean {
  if (/[\r\n<>|*?`]|^!?\[.*\]\(|^\S+\s+[-.\/]/.test(code)) return false
  return /[\\/]|\.[a-z][\w-]*(?:$|[:#])|^(?:Dockerfile|Makefile|README|LICENSE)$/i.test(code)
}

// Streamdown 会把 ./a 和 /a 归一成同一地址，且会过滤盘符和 file URI。
// 在 Markdown 节点上保留引用，不能在整段文本上匹配路径，否则会命中代码块和链接标题。
export function remarkL3ConversationFiles(): (tree: MarkdownNode) => void {
  return (tree): void => {
    const definitions = new Map<string, string>()
    for (const item of tree.children ?? []) {
      if (item.type === 'definition' && item.identifier && item.url)
        definitions.set(item.identifier, item.url)
    }
    function visit(node: MarkdownNode): void {
      const inline = node.type === 'inlineCode'
      const image = node.type === 'image' || node.type === 'imageReference'
      if (!image && !inline && node.type !== 'link' && node.type !== 'linkReference') {
        node.children?.forEach(visit)
        return
      }
      const url = inline ? node.value : (node.url ?? definitions.get(node.identifier ?? ''))
      if (!url || !isFileReference(url) || (inline && !isPathCandidate(url))) return
      node.type = image ? 'image' : 'link'
      if (inline) node.children = [{ type: 'text', value: url }]
      node.data ??= {}
      node.data.hProperties = {
        ...node.data.hProperties,
        dataPiFile: url,
        ...(inline ? { dataPiCode: 'true' } : {})
      }
      node.url = './'
    }
    visit(tree)
  }
}

export function getL3ConversationFilePath(url: string, inline = false): string | null {
  let path: string
  try {
    path = inline && !/^file:\/\/\//i.test(url) ? url : decodeURIComponent(url)
  } catch {
    return null
  }
  path = path.replaceAll('\\', '/')
  if (/^file:\/\/\//i.test(path)) {
    path = path.slice('file://'.length).replace(/^\/([a-z]:\/)/i, '$1')
  }
  if (path === '.' || path === './') return '.'
  path = path.replace(/^\.\//, '')
  if (path.startsWith('//') || !isFileReference(path)) return null
  return L4ProjectFilePreviewPathSchema.safeParse(path).success ? path : null
}

export function getL3ConversationFileTarget(
  url: string,
  inline: boolean
): L3ConversationFileTarget | null {
  const match = /(?::(\d+)(?::(\d+)|-(\d+))?|#L(\d+)(?:-L?(\d+))?)$/i.exec(url)
  const raw = match ? url.slice(0, match.index) : url
  const directory = /[\\/]$/.test(raw) || raw === '.'
  const path = getL3ConversationFilePath(
    directory && !/^(?:\.|[a-z]:)?[\\/]$/i.test(raw) ? raw.slice(0, -1) : raw,
    inline
  )
  if (!path) return null
  if (!match) return { path, directory }
  const line = Number(match[1] ?? match[4])
  const endLine = Number(match[3] ?? match[5])
  const column = Number(match[2])
  if (!Number.isSafeInteger(line) || line < 1) return null
  return {
    path,
    directory,
    navigation: { line, ...(column > 0 ? { column } : {}), ...(endLine >= line ? { endLine } : {}) }
  }
}
