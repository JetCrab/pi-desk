'use client'

import { math } from '@streamdown/math'
import { useTranslation } from 'react-i18next'
import { L3_STREAMDOWN_ZH_TRANSLATIONS } from '@common/l3_modules/conversation/l3-conversation-locale-messages'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent
} from 'react'
import { defaultTranslations, extractTableDataFromElement, tableDataToMarkdown } from 'streamdown'
import type { MessageResponseProps } from '@client/l4_foundation/ui/ai-elements/message'
import { MessageResponse } from '@client/l4_foundation/ui/ai-elements/message'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4ImageViewer } from '@client/l4_foundation/ui/l4-image-viewer'
import {
  L4_MARKDOWN_ALLOWED_TAGS,
  L4_MARKDOWN_CLASS_NAME,
  L4_MARKDOWN_COMPONENTS,
  L4_MARKDOWN_PLUGINS,
  L4_MARKDOWN_REMARK_PLUGINS
} from '@client/l4_foundation/ui/markdown/l4-markdown'
import {
  L4MermaidStream,
  useL4MermaidStream
} from '@client/l4_foundation/ui/markdown/l4-mermaid-preview'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { MessageCopyAction } from './l3-conversation-copy-action'
import { L3ConversationOpenImage } from './l3-conversation-image-gallery'
import { L3ConversationFileLink, type L3ConversationFileActions } from './l3-conversation-file-link'
import {
  getL3ConversationFilePath,
  getL3ConversationFileTarget,
  L3_CONVERSATION_FILE_TAGS,
  remarkL3ConversationFiles
} from './l3-conversation-markdown-files'
import styles from './l3-conversation-markdown.module.css'

const CHAT_PLUGINS = { ...L4_MARKDOWN_PLUGINS, math }
const COMPACT_CODE_CONTROLS = {
  code: {
    copy: true,
    download: false
  }
} as const

const FILE_REMARK_PLUGINS = [...L4_MARKDOWN_REMARK_PLUGINS, remarkL3ConversationFiles]

export const L3ConversationMarkdownFiles = createContext<L3ConversationFileActions | null>(null)

type L3ConversationMarkdownProps = Omit<MessageResponseProps, 'controls' | 'lineNumbers'> & {
  fileReferences?: boolean
  detail?: boolean
}
type MarkdownFileProps = { node?: unknown; 'data-pi-file'?: string }
type L3ConversationMarkdownImageProps = ComponentProps<'img'> & MarkdownFileProps
type L3ConversationMarkdownLinkProps = ComponentProps<'a'> &
  MarkdownFileProps & { 'data-pi-code'?: string }

function getCodeCopyText(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null

  const copyButton = target.closest<HTMLButtonElement>('[data-streamdown="code-block-copy-button"]')
  if (!copyButton) return null

  return (
    copyButton
      .closest<HTMLElement>('[data-streamdown="code-block"]')
      ?.querySelector<HTMLElement>('[data-streamdown="code-block-body"]')?.textContent ?? null
  )
}

function L3ConversationMarkdownTable({
  className,
  ...props
}: ComponentProps<'table'> & { node?: unknown }): React.JSX.Element {
  delete props.node
  const tableRef = useRef<HTMLTableElement>(null)
  const { locale } = useL4Region()
  const translations = locale === 'zh-CN' ? L3_STREAMDOWN_ZH_TRANSLATIONS : defaultTranslations

  const getMarkdown = (): string => {
    return tableDataToMarkdown(extractTableDataFromElement(tableRef.current!))
  }

  return (
    <div className={styles.tableWrapper} data-streamdown="table-wrapper">
      <div className="relative w-fit min-w-full">
        <div className={styles.tableCopy}>
          <MessageCopyAction text={getMarkdown} copyLabel={translations.copyTable} />
        </div>
        <table
          {...props}
          ref={tableRef}
          data-streamdown="table"
          className={cn('w-full tabular-nums', className)}
        />
      </div>
    </div>
  )
}

function L3ConversationMarkdownLink({
  href,
  children,
  'data-pi-file': file,
  'data-pi-code': code,
  ...linkProps
}: L3ConversationMarkdownLinkProps): React.JSX.Element {
  const files = useContext(L3ConversationMarkdownFiles)
  delete linkProps.node
  if (file !== undefined) {
    const inline = code === 'true'
    const target = getL3ConversationFileTarget(file, inline)
    if (!target || !files) return inline ? <code>{children}</code> : <span>{children}</span>
    return (
      <L3ConversationFileLink
        key={file}
        target={target}
        inline={inline}
        files={files}
        title={linkProps.title}
      >
        {children}
      </L3ConversationFileLink>
    )
  }

  return (
    <a {...linkProps} href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}

function L3ConversationMarkdownImage(props: L3ConversationMarkdownImageProps): React.JSX.Element {
  const [retry, setRetry] = useState(0)
  return (
    <MarkdownImageContent
      key={`${props['data-pi-file'] ?? props.src}:${retry}`}
      {...props}
      onRetry={() => setRetry((value) => value + 1)}
    />
  )
}

function MarkdownImageContent({
  src,
  alt,
  className,
  onError,
  onRetry,
  'data-pi-file': file,
  ...imageProps
}: L3ConversationMarkdownImageProps & { onRetry: () => void }): React.JSX.Element | null {
  const { t } = useTranslation('conversation')
  const readImage = useContext(L3ConversationMarkdownFiles)?.readImage
  const openGallery = useContext(L3ConversationOpenImage)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [localUrl, setLocalUrl] = useState<string>()
  const path = file === undefined ? null : getL3ConversationFilePath(file)
  const canRead =
    path !== null &&
    readImage !== undefined &&
    /\.(?:png|jpe?g|webp|gif|avif|bmp|ico|svg)$/i.test(path)
  const imageAlt = alt || t('image')
  const imageSrc = file === undefined ? src : localUrl
  const slides = useMemo(
    () => (typeof imageSrc === 'string' && imageSrc ? [{ src: imageSrc, alt: imageAlt }] : []),
    [imageAlt, imageSrc]
  )
  delete imageProps.node

  useEffect(() => {
    if (!canRead) return
    const controller = new AbortController()
    let url: string | undefined
    void readImage(path, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return
        if (!blob) {
          setFailed(true)
          return
        }
        url = URL.createObjectURL(blob)
        setLocalUrl(url)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.warn('[Pi Desk][Conversation] 读取正文图片失败', { path, error })
        setFailed(true)
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [canRead, path, readImage])

  if (file !== undefined && !canRead) {
    return (
      <span className={styles.imageFallback}>
        {imageAlt} · {t('imageUnavailable')}
      </span>
    )
  }
  if (failed) {
    return (
      <button
        type="button"
        className={cn(styles.imageFallback, 'cursor-pointer gap-2')}
        onClick={onRetry}
      >
        {imageAlt} · {t('imageUnavailable')}
        <span className="text-foreground underline">{t('retry', { ns: 'common' })}</span>
      </button>
    )
  }
  if (file !== undefined && !localUrl) {
    return (
      <span className={styles.imageFallback} role="status">
        {t('imageLoading')}
      </span>
    )
  }
  if (slides.length === 0) return null

  return (
    <>
      <button
        type="button"
        className={styles.imageTrigger}
        aria-label={t('previewImage', { name: imageAlt })}
        onClick={(event) => {
          if (openGallery) openGallery(event.currentTarget)
          else setOpen(true)
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          {...imageProps}
          src={slides[0]!.src}
          alt={imageAlt}
          data-chat-image={openGallery ? '' : undefined}
          data-streamdown="image"
          className={cn(styles.image, className)}
          onError={(event) => {
            setFailed(true)
            onError?.(event)
          }}
        />
      </button>
      {open ? (
        <L4ImageViewer
          mode="modal"
          open
          slides={slides}
          ariaLabel={t('imagePreview')}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

export function L3ConversationMarkdown({
  className,
  isAnimating,
  components,
  fileReferences,
  detail,
  ...props
}: L3ConversationMarkdownProps): React.JSX.Element {
  const files = useContext(L3ConversationMarkdownFiles)
  const enableFiles = fileReferences && files !== null
  const diagrams = useL4MermaidStream(isAnimating)
  const toast = useL4AppToast()
  const { t } = useTranslation('conversation')
  const { locale } = useL4Region()

  const handleCodeCopyFallback = (event: MouseEvent<HTMLDivElement>): void => {
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function')
      return

    const text = getCodeCopyText(event.target)
    if (text === null) return

    event.preventDefault()
    event.stopPropagation()
    void copyL4BrowserText(text).then((copied) => {
      if (!copied) toast.error(t('codeCopyFailed'))
    })
  }

  const content = (
    <div className="contents" onClickCapture={handleCodeCopyFallback}>
      <MessageResponse
        className={cn(
          'space-y-0',
          styles.markdown,
          !detail && styles.reply,
          L4_MARKDOWN_CLASS_NAME,
          className
        )}
        plugins={CHAT_PLUGINS}
        controls={COMPACT_CODE_CONTROLS}
        isAnimating={isAnimating}
        lineNumbers={false}
        allowedTags={enableFiles ? L3_CONVERSATION_FILE_TAGS : L4_MARKDOWN_ALLOWED_TAGS}
        remarkPlugins={enableFiles ? FILE_REMARK_PLUGINS : L4_MARKDOWN_REMARK_PLUGINS}
        components={{
          ...L4_MARKDOWN_COMPONENTS,
          ...components,
          a: L3ConversationMarkdownLink,
          img: L3ConversationMarkdownImage,
          table: L3ConversationMarkdownTable
        }}
        {...props}
        translations={locale === 'zh-CN' ? L3_STREAMDOWN_ZH_TRANSLATIONS : undefined}
      />
    </div>
  )
  return diagrams ? <L4MermaidStream value={diagrams}>{content}</L4MermaidStream> : content
}
