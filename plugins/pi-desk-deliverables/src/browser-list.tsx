import { useRef, useState, type ReactNode } from 'react'
import {
  PluginButton,
  PluginContextMenu,
  PluginContextMenuContent,
  PluginContextMenuItem,
  PluginContextMenuTrigger
} from '@jetcrab/pi-desk-sdk/react/base'
import { deliverableFileKind } from './browser-runtime.js'
import { DeliverableThumbnail, type createThumbnailReader } from './browser-thumbnail.js'
import type { DeliverableItem } from './contract.js'

export function DeliveryGroup({
  latest,
  count,
  children
}: {
  latest?: boolean
  count: number
  children: ReactNode
}): React.JSX.Element {
  const [expanded, setExpanded] = useState(true)
  return (
    <section className="deliverables-group">
      <div className="deliverables-heading">
        <PluginButton
          variant="ghost"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
          {latest ? '最近引用' : '更早引用'}
          <span>{count} 项</span>
        </PluginButton>
        {latest ? (
          <a
            className="deliverables-action"
            href="https://pidesk.dev/docs/deliverables/"
            target="_blank"
            rel="noopener noreferrer"
            title="使用说明"
            aria-label="使用说明"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M9.1 9a3 3 0 1 1 4.8 2.7c-1 .7-1.9 1-1.9 2.3m0 3h.01" />
            </svg>
          </a>
        ) : null}
      </div>
      {expanded ? children : null}
    </section>
  )
}

function FileIcon({ item }: { item: DeliverableItem }): React.JSX.Element {
  if (item.kind === 'directory') {
    return (
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <path
          fill="#e29c31"
          d="M3 11a4 4 0 0 1 4-4h9q2 0 3.5 1.6l2.6 2.7H37a4 4 0 0 1 4 4V33a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"
        />
        <rect x="6" y="14" width="32" height="17" rx="2" fill="#fff6cf" />
        <path
          fill="#ffcc60"
          stroke="#e9ac3f"
          strokeWidth=".8"
          d="M2.5 20a3 3 0 0 1 3-3h33a3 3 0 0 1 3 3l-1 13a4 4 0 0 1-4 4h-29a4 4 0 0 1-4-4Z"
        />
      </svg>
    )
  }
  const ext = /\.([a-z0-9]+)$/i.exec(item.path)?.[1]?.toUpperCase() ?? ''
  const code = /^(HTML?|CSS|JSX?|TSX?|JSON|PY|SH|MJS)$/.test(ext)
  const table = /^(CSV|TSV|XLSX?|XLSM|XLSB|ODS)$/.test(ext)
  let [ink, paper] = ['#275eb2', '#e1eeff']
  if (code || /^PPTX?$/.test(ext)) [ink, paper] = ['#c34921', '#ffe5d6']
  else if (table) [ink, paper] = ['#13765a', '#d7f5e8']
  else if (ext === 'PDF') [ink, paper] = ['#b93337', '#ffe5e5']
  else if (/^(MP4|MOV|WEBM|MP3|WAV|OGG|M4A|FLAC)$/.test(ext)) [ink, paper] = ['#7145b5', '#f0eaff']
  return (
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <path
        d="M11 2h15l10 10v26a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4Z"
        fill={paper}
        stroke={ink}
        strokeOpacity=".22"
      />
      <path d="M26 2v7a3 3 0 0 0 3 3h7" fill={ink} fillOpacity=".32" />
      <g stroke={ink} strokeWidth="1.85" strokeLinecap="round" fill="none">
        {code ? (
          <path d="m17 13-4 4 4 4m9-8 4 4-4 4m-3-9-3 10" />
        ) : table ? (
          <>
            <rect x="14" y="12" width="15" height="10" rx="1" />
            <path d="M14 16h15m-10-4v10" />
          </>
        ) : (
          <path d="M14 13h7m-7 4h14m-14 4h10" />
        )}
      </g>
      <rect x="4" y="25" width="34" height="14" rx="3" fill={ink} />
      <text
        x="21"
        y="35.6"
        fontFamily="Arial,sans-serif"
        fontWeight="bold"
        fontSize="10.8"
        fill="white"
        textAnchor="middle"
      >
        {ext && ext.length <= 4 ? ext : 'FILE'}
      </text>
    </svg>
  )
}

function openMenu(origin: HTMLElement): void {
  const rect = origin.getBoundingClientRect()
  // 与右键和长按共用宿主的定位、焦点和关闭逻辑。
  origin.dispatchEvent(
    new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      button: 2,
      clientX: rect.left,
      clientY: rect.bottom
    })
  )
}

export function DeliverableRow({
  item,
  id,
  name,
  address,
  readThumbnail,
  onOpen,
  onCopy,
  onReveal
}: {
  item: DeliverableItem
  id: string
  name: string
  address: string
  readThumbnail: ReturnType<typeof createThumbnailReader>
  onOpen: () => void
  onCopy: () => void
  onReveal: () => void
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const suppressClick = useRef(false)
  const kind = deliverableFileKind(item)
  const label = { directory: '文件夹', image: '图片', html: 'HTML', text: '文件' }[kind]
  // 长文件名从中间省略，保留末尾的版本号与扩展名。
  const tail = name.match(/[a-z0-9._-]{8}$/i)?.[0] ?? Array.from(name).slice(-5).join('')
  return (
    <PluginContextMenu
      onOpenChange={(next, { event }) => {
        suppressClick.current =
          next &&
          ((typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) ||
            (event instanceof PointerEvent && event.pointerType === 'touch'))
        setOpen(next)
      }}
    >
      <PluginContextMenuTrigger
        className="deliverables-row"
        onKeyDown={(event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            openMenu(event.currentTarget)
          }
        }}
      >
        <PluginButton
          variant="ghost"
          className="deliverables-item"
          aria-label={`打开${label}：${item.title}`}
          title={`${item.title} · ${item.path}`}
          onClick={() => {
            if (!suppressClick.current) onOpen()
            suppressClick.current = false
          }}
        >
          <span className="deliverables-art">
            {kind === 'image' ? (
              <DeliverableThumbnail path={item.path} read={readThumbnail} />
            ) : (
              <FileIcon item={item} />
            )}
          </span>
          <span className="deliverables-copy">
            <span className="deliverables-name">{item.title}</span>
            {item.title !== name ? (
              <span className="deliverables-filename">
                <span>{name.slice(0, -tail.length)}</span>
                <span>{tail}</span>
              </span>
            ) : null}
          </span>
        </PluginButton>
        <PluginButton
          variant="ghost"
          className="deliverables-action"
          aria-label={`更多操作：${item.title}`}
          title="更多操作"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={(event) => openMenu(event.currentTarget)}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="3.7"
          >
            <path d="M4 12h.01M12 12h.01M20 12h.01" />
          </svg>
        </PluginButton>
      </PluginContextMenuTrigger>
      <PluginContextMenuContent className="deliverables-menu" aria-label={item.title}>
        <div className="deliverables-address">
          <strong>{item.title}</strong>
          <div>
            {address.split(/(?<=[\\/])/).map((part, index) => (
              <span key={index}>
                {part}
                <wbr />
              </span>
            ))}
          </div>
        </div>
        <PluginContextMenuItem data-testid={`deliverable-copy-address-${id}`} onClick={onCopy}>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect width="13" height="13" x="8" y="8" rx="2" />
            <path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
          </svg>
          复制地址
        </PluginContextMenuItem>
        {kind !== 'directory' ? (
          <PluginContextMenuItem data-testid={`deliverable-reveal-${id}`} onClick={onReveal}>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5l2 2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2Z" />
            </svg>
            打开所在文件夹
          </PluginContextMenuItem>
        ) : null}
      </PluginContextMenuContent>
    </PluginContextMenu>
  )
}
