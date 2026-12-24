import { useEffect, useRef } from 'react'
import type { BrowserWorkSessionFileHost, PluginSource } from '@jetcrab/pi-desk-sdk/browser'

type ThumbnailReader = (path: string, signal: AbortSignal) => Promise<Blob | null>

export function createThumbnailReader(
  files: BrowserWorkSessionFileHost,
  source: PluginSource,
  signal: AbortSignal
): ThumbnailReader | undefined {
  const read = files.readImageThumbnail
  if (!read) return undefined
  // 缓存只属于当前侧栏。存 Blob 而不是 URL，以便离屏就能撤销 URL。
  const cache = new Map<string, Blob>()
  return async (path, requestSignal) => {
    const cached = cache.get(path)
    if (cached) return cached
    const combined = AbortSignal.any([signal, requestSignal])
    const blob = await read(source, path, combined)
    if (!blob || combined.aborted) return null
    if (cache.size >= 48) cache.delete(cache.keys().next().value!)
    cache.set(path, blob)
    return blob
  }
}

export function DeliverableThumbnail({
  path,
  read
}: {
  path: string
  read: ThumbnailReader | undefined
}): React.JSX.Element {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const image = ref.current
    if (!image || !read || /^(?:[a-z]:|[\\/])/i.test(path)) return
    let signalAborted = false
    let request: AbortController | undefined
    let url: string | undefined
    const release = (): void => {
      request?.abort()
      request = undefined
      if (url) URL.revokeObjectURL(url)
      url = undefined
      image.hidden = true
      image.removeAttribute('src')
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting) {
        release()
        return
      }
      if (request || signalAborted) return
      const controller = new AbortController()
      request = controller
      void read(path, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted || !blob) return
          url = URL.createObjectURL(blob)
          image.src = url
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) console.warn('[会话文件] 缩略图读取失败', { path, error })
        })
    })
    observer.observe(image.parentElement!)
    return () => {
      signalAborted = true
      observer.disconnect()
      release()
    }
  }, [path, read])

  return (
    <span className="deliverables-thumb" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9" r="1.25" />
        <path d="m3 17 5-5 3.5 3.5 2.5-2.5L21 20" />
      </svg>
      {/* 宿主已生成缩略图，插件直接显示本地 Blob URL。 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        alt=""
        hidden
        onLoad={(event) => {
          event.currentTarget.hidden = false
        }}
        onError={(event) => {
          event.currentTarget.hidden = true
        }}
      />
    </span>
  )
}
