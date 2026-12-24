import { realpath, stat } from 'node:fs/promises'
import { basename, isAbsolute, relative, resolve, sep } from 'node:path'
import { marked } from 'marked'
import type { DeliverableItem } from './contract.js'

function localPath(value: string, inline: boolean): string | null {
  let path = value.trim()
  if (
    inline &&
    ((!/[./\\]/.test(path) && !/^(?:Dockerfile|Makefile|LICENSE|README)$/i.test(path)) ||
      /[\r\n<>|*?`]|^!?\[.*\]\(/.test(path))
  )
    return null
  if (!inline || /^file:\/\/\//i.test(path)) {
    try {
      path = decodeURIComponent(path)
    } catch {
      return null
    }
  }
  path = path
    .replaceAll('\\', '/')
    .replace(/^file:\/\/\//i, '/')
    .replace(/^\/([a-z]:\/)/i, '$1')
  path = path.replace(/(?::\d+(?::\d+|-\d+)?|#L\d+(?:-L?\d+)?)$/i, '')
  if (
    !path ||
    path.length > 4096 ||
    path.includes('\0') ||
    path.startsWith('//') ||
    /^[?#]/.test(path)
  )
    return null
  if (/^[a-z][\w+.-]*:/i.test(path) && !/^[a-z]:\//i.test(path)) return null
  if (!isAbsolute(path) && (path.split('/').includes('..') || /^[a-z]:/i.test(path))) return null
  return path
}

function collect(text: string): Map<string, string> {
  const paths = new Map<string, string>()
  marked.walkTokens(marked.lexer(text), (token) => {
    if (token.type !== 'link' && token.type !== 'image' && token.type !== 'codespan') return
    const inline = token.type === 'codespan'
    const path = localPath('href' in token ? token.href : token.text, inline)
    if (path) {
      const title = inline ? '' : token.text.trim().replace(/^`(.+)`$/, '$1')
      paths.set(path, title || paths.get(path) || '')
    }
    // 链接标题中的行内代码是显示文字，不是第二个文件引用。
    if (token.type === 'link' && token.tokens)
      token.tokens = token.tokens.filter((child) => child.type === 'image')
  })
  return paths
}

export async function referencedFiles(cwd: string, text: string): Promise<DeliverableItem[]> {
  const paths = collect(text)
  if (!paths.size) return []
  const root = await realpath(cwd)
  const items = new Map<string, DeliverableItem>()
  for (const [input, label] of paths) {
    let target: string
    let kind: 'directory' | 'file'
    try {
      target = await realpath(resolve(root, input))
      const info = await stat(target)
      if (!info.isFile() && !info.isDirectory()) continue
      kind = info.isDirectory() ? 'directory' : 'file'
    } catch {
      // 候选可能只是变量、命令或已经删除的文件。
      continue
    }
    const child = relative(root, target)
    const outside = child === '..' || child.startsWith(`..${sep}`) || isAbsolute(child)
    if (outside && !isAbsolute(input)) continue
    const path = (outside ? target : child || '.').split(sep).join('/')
    const title = label || items.get(path)?.title || basename(target) || path
    items.set(path, { path, title: title.slice(0, 40), kind })
  }
  return [...items.values()]
}
