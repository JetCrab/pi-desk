import type { L4ProjectFileContent } from '@common/l4_foundation/file/l4-project-file-contract'
import {
  L3ProjectFilePreview,
  type L3PreviewFile
} from '@common/l3_modules/project-files/l3-project-files-contract'
import { createL4Base64ImageBlob } from '@client/l4_foundation/media/l4-base64-image'

export type L3PreviewFormat =
  | 'spreadsheet'
  | 'word'
  | 'presentation'
  | 'pdf'
  | 'audio'
  | 'video'
  | 'archive'
  | 'pages'
  | 'binary'
export interface L3PreviewResource extends L3PreviewFile {
  url: string
  clientId: string
  release: () => void
}
export interface L3Transfer {
  loaded: number
  total: number | null
  speed: number | null
}
export type L3Progress = (value: L3Transfer) => void
export type L3PreviewResult = (
  | L4ProjectFileContent
  | { kind: 'image'; blob: Blob; mimeType: string; size: number }
  | { kind: 'resource'; format: L3PreviewFormat; file: L3PreviewResource }
) & { file?: L3PreviewResource }

export function l3ImageBlob(result: Extract<L3PreviewResult, { kind: 'image' }>): Blob {
  return 'blob' in result ? result.blob : createL4Base64ImageBlob(result)
}

export function l3PreviewLease(clientId: string, details: L3PreviewFile): L3PreviewResource {
  const path = L3ProjectFilePreview.path
  return {
    ...details,
    clientId,
    url: `${path}/${details.id}`,
    release() {
      void fetch(`${path}?release=${details.id}`, {
        method: 'POST',
        headers: { 'X-Pi-Desk-Client-Id': clientId },
        keepalive: true
      }).catch(() => {
        // 页面退出或断网时由服务端空闲回收。
      })
    }
  }
}

export function downloadL3Preview(file: L3PreviewResource): void {
  const link = document.createElement('a')
  link.href = `${file.url}?download=1`
  link.download = ''
  link.click()
}

export async function readL3PreviewBytes<T>(
  file: L3PreviewResource,
  signal: AbortSignal | undefined,
  consume: (response: Response) => Promise<T>,
  onProgress?: L3Progress,
  range?: string,
  compressed = false
): Promise<T> {
  const response = await fetch(compressed ? `${file.url}?compressed=1` : file.url, {
    signal,
    headers: { 'X-Pi-Desk-Client-Id': file.clientId, ...(range ? { Range: range } : {}) }
  })
  if (!response.ok || (range && response.status !== 206)) throw new Error(`HTTP ${response.status}`)
  if (!response.body || !onProgress) return consume(response)
  const total =
    Number(response.headers.get('Content-Length')) || (compressed || range ? null : file.size)
  let loaded = 0
  let speed: number | null = null
  const samples = [{ time: performance.now(), loaded }]
  const stream = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        loaded += chunk.byteLength
        controller.enqueue(chunk)
      }
    })
  )
  // 独立于分块到达频率采样，传输停顿时速度也会逐渐降到零。
  let ticks = 0
  const timer = setInterval(() => {
    ticks += 1
    if (ticks % 4 === 0) {
      const time = performance.now()
      const first = samples[0]
      speed = ((loaded - first.loaded) * 1000) / (time - first.time)
      samples.push({ time, loaded })
      if (samples.length > 3) samples.shift()
    }
    onProgress({ loaded, total, speed })
  }, 250)
  try {
    const result = await consume(new Response(stream, { headers: response.headers }))
    if (!signal?.aborted) onProgress({ loaded, total: loaded, speed })
    return result
  } finally {
    clearInterval(timer)
  }
}

export function l3PreviewFormat(
  path: string,
  file: L3PreviewFile
): L3PreviewFormat | 'image' | 'text' {
  if (
    /^image\/(?:jpeg|png|gif|webp|avif|bmp|x-icon|vnd\.microsoft\.icon|svg\+xml)$/.test(file.type)
  )
    return 'image'
  if (/\.(xlsx?|xls[mb]|ods|csv|tsv)$/i.test(path)) return 'spreadsheet'
  if (/\.(docx?|odt)$/i.test(path)) return 'word'
  if (/\.pptx?$/i.test(path)) return 'presentation'
  if (/\.pdf$/i.test(path)) return 'pdf'
  if (/\.zip$/i.test(path)) return 'archive'
  if (/\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i.test(path)) return 'audio'
  if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(path)) return 'video'
  if (file.type === 'application/octet-stream') return 'binary'
  if (file.size > 16 * 1024 * 1024 && !file.sitePath) return 'pages'
  return 'text'
}

export async function loadL3Preview(
  path: string,
  file: L3PreviewResource,
  mode: string,
  signal?: AbortSignal,
  onProgress?: L3Progress
): Promise<L3PreviewResult> {
  try {
    const format = l3PreviewFormat(path, file)
    if (format !== 'image' && format !== 'text') return { kind: 'resource', format, file }
    const compress =
      format === 'image' &&
      mode === 'compressed' &&
      file.size > 512 * 1024 &&
      /^image\/(jpeg|png|webp)$/.test(file.type)
    if (format === 'image') {
      const blob = await readL3PreviewBytes(
        file,
        signal,
        (response) => response.blob(),
        onProgress,
        undefined,
        compress
      )
      return { kind: 'image', mimeType: blob.type, size: blob.size, blob, file }
    }
    const bytes = await readL3PreviewBytes(
      file,
      signal,
      (response) => response.arrayBuffer(),
      onProgress
    )
    try {
      const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (!content.includes('\0')) return { kind: 'text', content, size: file.size, file }
    } catch {
      // 未知二进制文件仍能下载原件。
    }
    return { kind: 'resource', format: 'binary', file }
  } catch (error) {
    file.release()
    throw error
  }
}
