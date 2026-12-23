import 'server-only'
import { randomUUID } from 'node:crypto'
import { open, realpath, stat, type FileHandle } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { lookup } from 'mime-types'
import sharp from 'sharp'
import { L4_PROJECT_IMAGE_MAX_PIXELS } from '@common/l4_foundation/file/l4-project-file-contract'
import { isL4PathInsideRoot } from './l4-file-path'
import { injectL4PreviewBridge, L4_PREVIEW_BRIDGE_BYTES } from './l4-preview-html'
import { detectL4SupportedImageMime, resolveL4PreviewFile } from './l4-work-session-project-file'

interface PreviewEntry {
  target: string
  site?: string
  clientId: string
  isCurrent?: () => boolean
  expires: number
  size: number
  modified: number
  type: string
}

// Next 将创建和读取路由分别打包。两个入口在当前进程共享租约，不保存文件内容。
const owner = globalThis as typeof globalThis & { piDeskPreviewFiles?: Map<string, PreviewEntry> }
const entries = (owner.piDeskPreviewFiles ??= new Map<string, PreviewEntry>())
const idleTime = 30 * 60 * 1000
const staticTypes = new Set([
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.wasm',
  '.html',
  '.htm',
  '.png',
  '.gif',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.svg',
  '.ico',
  '.bmp',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.mp4',
  '.webm',
  '.mov',
  '.mp3',
  '.ogg',
  '.wav',
  '.m4a',
  '.vtt',
  '.csv',
  '.tsv'
])

export async function openL4PreviewResource(
  input: { cwd: string; workId?: string; path: string },
  clientId: string,
  isCurrent?: () => boolean
): Promise<{ id: string; size: number; modified: number; type: string; sitePath?: string }> {
  const { root, target, targetStat } = await resolveL4PreviewFile(input.cwd, input.path)
  const handle = await open(target, 'r')
  const sample = Buffer.alloc(4096)
  let length: number
  try {
    length = (await handle.read(sample, 0, sample.length, 0)).bytesRead
  } finally {
    await handle.close()
  }
  const bytes = sample.subarray(0, length)
  const detected = detectL4SupportedImageMime(bytes)
  let type =
    detected ||
    lookup(input.path) ||
    (bytes.includes(0) ? 'application/octet-stream' : 'text/plain')
  if (detected || type === 'image/avif') {
    const meta = await sharp(target, { limitInputPixels: false })
      .metadata()
      .catch(() => null)
    if (!meta || meta.width * meta.height > L4_PROJECT_IMAGE_MAX_PIXELS)
      type = 'application/octet-stream'
  }
  const site = type === 'text/html' ? (input.workId ? dirname(target) : root) : undefined
  const id = randomUUID()
  const size = targetStat.size
  const modified = targetStat.mtimeMs
  const now = Date.now()
  for (const [key, item] of entries) {
    if (item.expires <= now || item.isCurrent?.() === false) entries.delete(key)
  }
  if (entries.size >= 1024) entries.delete(entries.keys().next().value!)
  entries.set(id, {
    target,
    site,
    clientId,
    isCurrent,
    expires: now + idleTime,
    size,
    modified,
    type
  })
  return {
    id,
    size,
    modified,
    type,
    ...(site ? { sitePath: relative(site, target).replaceAll('\\', '/') } : {})
  }
}

export function releaseL4PreviewResource(id: string, clientId: string): void {
  if (entries.get(id)?.clientId === clientId) entries.delete(id)
}

function staticPathAllowed(segments: string[]): boolean {
  return (
    segments.length > 0 &&
    segments.every(
      (segment) =>
        !!segment && !segment.startsWith('.') && !/[\\/:\0]/.test(segment) && !/[. ]$/.test(segment)
    )
  )
}

async function siteFile(root: string, segments: string[]): Promise<string | null> {
  if (!staticPathAllowed(segments) || !staticTypes.has(extname(segments.at(-1)!).toLowerCase()))
    return null
  if (
    segments.some((part) =>
      /^(?:node_modules|secrets|credentials|private|config|auth|settings|package(?:-lock)?|tsconfig)(?:\.|$)/i.test(
        part
      )
    )
  )
    return null
  const requested = resolve(root, ...segments)
  const actual = await realpath(requested)
  // 子资源不跟随符号链接（包括指向根内隐藏目录的别名）。
  return isL4PathInsideRoot(root, actual) && relative(requested, actual) === '' ? actual : null
}

// Webpack 无法静态解析运行时包目录，会把直接导入的 createRequire 调用改写为 undefined。
const { createRequire } = process.getBuiltinModule('module')
const loadViewer = createRequire(join(process.cwd(), 'package.json'))

function viewerAsset(segments: string[]): string | null {
  if (!staticPathAllowed(segments) || !['xlsx', 'pdf', 'docx', 'ppt', 'pptx'].includes(segments[0]))
    return null
  const manifest =
    segments[0] === 'ppt'
      ? loadViewer.resolve('@file-viewer/assets-ppt/package.json')
      : loadViewer.resolve('@file-viewer/assets-standard/package.json')
  return join(dirname(manifest), 'viewer', 'vendor', ...segments)
}

function byteRange(range: string | null, size: number): { start: number; end: number } | null {
  if (!range) return { start: 0, end: size - 1 }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return start <= end ? { start, end } : null
}

// 直接按 Web Stream 的背压读取，避免断开时 Node 流和响应流重复传播 AbortError。
function previewBody(
  handle: FileHandle,
  start: number,
  end: number,
  signal: AbortSignal,
  html: boolean
): ReadableStream<Uint8Array> {
  let offset = start
  let closed = false
  function close(): void {
    if (closed) return
    closed = true
    signal.removeEventListener('abort', close)
    void handle.close().catch((error) => console.warn('[Pi Desk][文件预览] 关闭文件失败', error))
  }
  signal.addEventListener('abort', close, { once: true })
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (signal.aborted) {
        close()
        controller.close()
        return
      }
      try {
        const bytes = new Uint8Array(Math.min(128 * 1024, end - offset + 1))
        const { bytesRead } = await handle.read(bytes, 0, bytes.length, offset)
        if (closed) return
        if (!bytesRead) throw new Error('文件在预览期间被截断')
        const chunk = bytes.subarray(0, bytesRead)
        controller.enqueue(html && offset === 0 ? injectL4PreviewBridge(chunk) : chunk)
        offset += bytesRead
        if (offset > end) {
          controller.close()
          close()
        }
      } catch (error) {
        close()
        if (!signal.aborted) controller.error(error)
      }
    },
    cancel: close
  })
}

export async function readL4PreviewResource(
  request: Request,
  parts: string[]
): Promise<Response | null> {
  const vendor = parts[0] === 'vendor'
  const site = parts[0] === 'site'
  const id = site ? parts[1] : parts[0]
  const item = entries.get(id)
  if (!vendor) {
    if (!item || item.expires <= Date.now() || item.isCurrent?.() === false) {
      entries.delete(id)
      return null
    }
    item.expires = Date.now() + idleTime
  }
  const file = vendor
    ? viewerAsset(parts.slice(1))
    : site && item?.site
      ? await siteFile(item.site, parts.slice(2))
      : parts.length === 1
        ? item?.target
        : null
  if (!file || ((await realpath(file)) !== file && !vendor)) return null
  if (!(await stat(file)).isFile()) return null
  const params = new URL(request.url).searchParams
  const download = !site && !vendor && params.has('download')
  const html = site && /\.html?$/i.test(file)
  const headers = new Headers({
    'Content-Type': vendor || site ? lookup(file) || 'application/octet-stream' : item!.type,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': vendor ? 'private, max-age=86400' : 'private, no-store, no-transform',
    'Referrer-Policy': 'no-referrer'
  })
  if (!vendor) {
    // 子页也可能嵌在不透明来源的预览页里，不能要求祖先同源。响应本身仍强制沙箱。
    headers.set(
      'Content-Security-Policy',
      html ? 'sandbox allow-scripts' : "sandbox; default-src 'none'; frame-ancestors 'none'"
    )
    if (site) headers.set('Access-Control-Allow-Origin', 'null')
    if (/\.html?$/i.test(file))
      headers.set('Content-Type', html ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8')
    if (download)
      headers.set(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(basename(file)).replaceAll("'", '%27')}`
      )
  }
  let handle: FileHandle | undefined = await open(file, 'r')
  try {
    const info = await handle.stat()
    if (!info.isFile() || item?.isCurrent?.() === false) return null
    if (!site && item && (info.size !== item.size || info.mtimeMs !== item.modified))
      return new Response(null, { status: 409 })
    if (
      !site &&
      !download &&
      item &&
      params.has('compressed') &&
      /^image\/(png|jpeg|webp)$/.test(item.type) &&
      info.size > 512 * 1024
    ) {
      const converted = await sharp(file, { limitInputPixels: L4_PROJECT_IMAGE_MAX_PIXELS })
        .rotate()
        .resize({ width: 2560, withoutEnlargement: true })
        .webp({ quality: 85, alphaQuality: 90, effort: 3, smartSubsample: true })
        .toBuffer()
        .catch(() => null)
      if (converted && converted.length <= info.size * 0.85) {
        headers.set('Content-Type', 'image/webp')
        headers.set('Content-Length', String(converted.length))
        return new Response(new Uint8Array(converted), { headers })
      }
    }
    // 桥接脚本只存在于预览表示中，字节范围仍只对未改写的文件生效。
    const range = html ? null : request.headers.get('range')
    const slice = byteRange(range, info.size)
    headers.set('Accept-Ranges', html ? 'none' : 'bytes')
    if (!slice) {
      headers.set('Content-Range', `bytes */${info.size}`)
      return new Response(null, { status: 416, headers })
    }
    const { start, end } = slice
    headers.set(
      'Content-Length',
      String(end - start + 1 + (html && info.size ? L4_PREVIEW_BRIDGE_BYTES : 0))
    )
    if (range) headers.set('Content-Range', `bytes ${start}-${end}/${info.size}`)
    const status = range ? 206 : 200
    if (!info.size || request.method === 'HEAD') return new Response(null, { headers, status })
    const body = previewBody(handle, start, end, request.signal, html)
    handle = undefined
    return new Response(body, { headers, status })
  } finally {
    await handle?.close()
  }
}
