'use client'

import {
  AudioLines,
  FileArchive,
  FileText,
  Film,
  FolderClosed,
  Presentation,
  Sheet
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { L4FileIcon } from '@client/l4_foundation/ui/file-icons/l4-file-icon'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import type { L3ConversationFileTarget } from './l3-conversation-markdown-files'
import styles from './l3-conversation-markdown.module.css'

export interface L3ConversationFileActions {
  preview: (target: L3ConversationFileTarget) => void
  inspect: (path: string) => Promise<'file' | 'directory' | null>
  readImage: (path: string, signal: AbortSignal) => Promise<Blob | null>
}

function FileIcon({
  path,
  extension,
  directory
}: {
  path: string
  extension: string
  directory: boolean
}): React.JSX.Element {
  if (directory) return <FolderClosed className="text-amber-600 dark:text-amber-400" />
  if (extension === 'pdf') return <FileText className="text-red-600 dark:text-red-400" />
  if (/^docx?$/.test(extension)) return <FileText className="text-blue-600 dark:text-blue-400" />
  if (/^pptx?$/.test(extension))
    return <Presentation className="text-orange-600 dark:text-orange-400" />
  if (/^(xlsx?|xlsm|xlsb|csv|tsv|ods)$/.test(extension))
    return <Sheet className="text-emerald-700 dark:text-emerald-400" />
  if (/^(mp4|webm|mov|m4v|ogv)$/.test(extension))
    return <Film className="text-violet-600 dark:text-violet-400" />
  if (/^(mp3|wav|ogg|m4a|flac|aac|opus)$/.test(extension))
    return <AudioLines className="text-violet-600 dark:text-violet-400" />
  if (/^(zip|rar|7z|tar|gz)$/.test(extension))
    return <FileArchive className="text-yellow-700 dark:text-yellow-400" />
  return <L4FileIcon path={path} />
}

export function L3ConversationFileLink({
  target,
  inline,
  files,
  title,
  children
}: {
  target: L3ConversationFileTarget
  inline: boolean
  files: L3ConversationFileActions
  title?: string
  children: ReactNode
}): React.JSX.Element {
  const { path } = target
  const extension = /\.([a-z0-9]{1,10})$/i.exec(path)?.[1]?.toLowerCase() ?? ''
  const inspect = files.inspect
  const [kind, setKind] = useState<'file' | 'directory' | null>(null)
  const check = !target.directory && (inline || !extension)
  useEffect(() => {
    if (!check) return
    let active = true
    void inspect(path)
      .then((result) => {
        if (active) setKind(result)
      })
      .catch(() => {
        // 不可读取的候选保留行内代码；显式链接仍可在点击后由预览器提示。
      })
    return () => {
      active = false
    }
  }, [check, inspect, path])
  if (inline && check && !kind)
    return (
      <code
        data-streamdown="inline-code"
        className="rounded bg-muted px-1.5 py-0.5 font-mono text-sm"
      >
        {children}
      </code>
    )
  const directory = target.directory || kind === 'directory'
  const label = children || path.split('/').at(-1) || path
  const suffix =
    !inline &&
    !directory &&
    extension &&
    !(typeof label === 'string' && label.toLowerCase().endsWith(`.${extension}`))
  return (
    <button
      type="button"
      className={cn(styles.fileLink, inline && styles.codePath)}
      title={title || path}
      onClick={() => files.preview({ ...target, directory })}
    >
      <span aria-hidden="true" className={styles.fileIcon}>
        <FileIcon path={path} extension={extension} directory={directory} />
      </span>
      <span className={styles.fileLabel}>{label}</span>
      {suffix ? <span className={styles.fileExtension}>{extension.toUpperCase()}</span> : null}
    </button>
  )
}
