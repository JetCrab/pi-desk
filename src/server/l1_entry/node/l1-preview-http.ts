import type { IncomingMessage, ServerResponse } from 'node:http'
import { Writable } from 'node:stream'
import { L3ProjectFilePreview } from '@common/l3_modules/project-files/l3-project-files-contract'

type PreviewHandler = (request: Request, resource: string[]) => Promise<Response>
declare global {
  var __piDeskPreviewHandler: PreviewHandler | undefined
}

export function registerL1PreviewHttp(handler: PreviewHandler): void {
  globalThis.__piDeskPreviewHandler = handler
}

const prefix = L3ProjectFilePreview.path + '/'
export function matchL1PreviewHttp(request: IncomingMessage): URL | null {
  if ((request.method !== 'GET' && request.method !== 'HEAD') || !request.url?.startsWith(prefix))
    return null
  const url = new URL(request.url, 'http://localhost')
  return url.pathname.startsWith(prefix) ? url : null
}

export function isL1SandboxAsset(url: URL): boolean {
  return url.pathname.startsWith(`${prefix}site/`)
}

// Next 的 sendResponse 会去掉 Content-Length。PDF.js 和浏览器媒体必须能看到实际长度。
export async function serveL1PreviewHttp(
  request: IncomingMessage,
  response: ServerResponse,
  url: URL
): Promise<void> {
  const handler = globalThis.__piDeskPreviewHandler
  if (!handler) {
    response.writeHead(503).end()
    return
  }
  let parts: string[]
  try {
    parts = url.pathname.slice(prefix.length).split('/').map(decodeURIComponent)
  } catch {
    response.writeHead(400).end()
    return
  }
  const controller = new AbortController()
  response.once('close', () => controller.abort())
  const headers = new Headers()
  if (request.headers.range) headers.set('Range', request.headers.range)
  const result = await handler(
    new Request(url, { method: request.method, headers, signal: controller.signal }),
    parts
  )
  if (response.destroyed) {
    await result.body?.cancel()
    return
  }
  response.writeHead(result.status, Object.fromEntries(result.headers))
  if (!result.body || request.method === 'HEAD') {
    response.end()
    return
  }
  try {
    await result.body.pipeTo(Writable.toWeb(response) as WritableStream<Uint8Array>, {
      signal: controller.signal
    })
  } catch (error) {
    if (!controller.signal.aborted) throw error
  }
}
