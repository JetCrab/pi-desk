import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Node } from 'jsonc-parser'
import {
  BracesIcon,
  BracketsIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CopyIcon,
  FoldVerticalIcon,
  SearchIcon,
  UnfoldVerticalIcon,
  XIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { L3CodeSurfaceToolbarButton } from './l3-code-surface-toolbar-button'
import {
  jsonPath,
  jsonValue,
  parseJsonDocument,
  searchJson,
  visibleJsonFields
} from './l3-json-fields'
import styles from './l3-json-document.module.css'

const PAGE_SIZE = 100

function highlight(text: string, query: string): ReactNode {
  if (!query) return text
  const lower = text.toLowerCase()
  const parts: ReactNode[] = []
  let start = 0
  for (let at = lower.indexOf(query); at >= 0; at = lower.indexOf(query, start)) {
    parts.push(text.slice(start, at))
    start = at + query.length
    parts.push(<mark key={at}>{text.slice(at, start)}</mark>)
  }
  return [...parts, text.slice(start)]
}

export default function L3JsonDocument({ content }: { content: string }): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  const root = useMemo(() => parseJsonDocument(content), [content])
  if (!root) {
    return (
      <div role="status" className="p-6 text-center text-sm text-muted-foreground">
        {t('jsonInvalid')}
      </div>
    )
  }
  return <JsonTable key={content} content={content} root={root} />
}

function JsonTable({ root, content }: { root: Node; content: string }): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  const toast = useL4AppToast()
  const input = useRef<HTMLInputElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const matchRow = useRef<HTMLButtonElement>(null)
  const previousTop = useRef<number | null>(null)
  const [copied, setCopied] = useState<'path' | 'value'>()
  const [depth, setDepth] = useState(2)
  const [overrides, setOverrides] = useState(new Map<Node, boolean>())
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [selection, setSelection] = useState<Node>()
  const [find, setFind] = useState<{ text: string; index: number; picked?: Node }>({
    text: '',
    index: 0
  })
  const query = find.text.trim().toLowerCase()
  const matches = useMemo(() => searchJson(root, content, query), [root, content, query])
  const target = matches[find.index]
  const selected = query ? (find.picked ?? target) : selection
  const path = selected ? jsonPath(selected) : '$'
  const { rows, more } = visibleJsonFields(root, depth, overrides, limit, selected)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(undefined), 1400)
    return () => clearTimeout(timer)
  }, [copied])

  useLayoutEffect(() => {
    if (target) matchRow.current?.scrollIntoView({ block: 'nearest' })
    else if (!query && previousTop.current !== null) {
      viewport.current!.scrollTop = previousTop.current
      previousTop.current = null
    }
  }, [target, query])

  function search(text: string): void {
    if (!query && text.trim()) previousTop.current = viewport.current!.scrollTop
    setFind({ text, index: 0 })
  }

  function move(step: number): void {
    if (!matches.length) return
    setFind({ text: find.text, index: (find.index + step + matches.length) % matches.length })
  }

  function expandAll(expand: boolean): void {
    setDepth(expand ? Infinity : 0)
    setOverrides(new Map())
    if (!expand) {
      setSelection(undefined)
      setFind({ text: '', index: 0 })
      previousTop.current = null
      viewport.current!.scrollTop = 0
    }
  }

  async function copy(kind: 'path' | 'value'): Promise<void> {
    let text = content
    if (kind === 'path') text = path
    else if (selected)
      text = selected.type === 'string' ? selected.value : jsonValue(content, selected)
    if (await copyL4BrowserText(text)) setCopied(kind)
    else toast.error(t('copyFailed'))
  }

  return (
    <section
      className={`@container flex size-full flex-col bg-background text-sm text-foreground ${styles.table}`}
      aria-label={t('structure')}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
          event.preventDefault()
          input.current?.select()
        }
        if (event.key === 'Escape' && find.text) {
          event.preventDefault()
          event.stopPropagation()
          search('')
          input.current?.focus()
        }
      }}
    >
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <SearchIcon className="size-4 shrink-0" />
          <input
            ref={input}
            value={find.text}
            onChange={(event) => search(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing)
                move(event.shiftKey ? -1 : 1)
            }}
            aria-label={t('jsonSearch')}
            placeholder={t('jsonSearch')}
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground @lg:text-sm"
          />
          {find.text && (
            <div className={styles.results}>
              <span
                role="status"
                className="mr-1 text-xs tabular-nums"
                aria-label={query && !matches.length ? t('noMatches') : undefined}
              >
                {matches.length ? `${find.index + 1}/${matches.length}` : '0/0'}
              </span>
              {matches.length > 1 && (
                <>
                  <L3CodeSurfaceToolbarButton label={t('previousMatch')} onClick={() => move(-1)}>
                    <ChevronUpIcon />
                  </L3CodeSurfaceToolbarButton>
                  <L3CodeSurfaceToolbarButton label={t('nextMatch')} onClick={() => move(1)}>
                    <ChevronDownIcon />
                  </L3CodeSurfaceToolbarButton>
                </>
              )}
              <L3CodeSurfaceToolbarButton
                label={t('closeSearch')}
                onClick={() => {
                  search('')
                  input.current?.focus()
                }}
              >
                <XIcon />
              </L3CodeSurfaceToolbarButton>
            </div>
          )}
        </div>
        <div className={styles.actions}>
          <Button variant="ghost" aria-label={t('jsonExpandAll')} onClick={() => expandAll(true)}>
            <UnfoldVerticalIcon />
            <span className="hidden @xl:inline">{t('jsonExpandAll')}</span>
          </Button>
          <Button
            variant="ghost"
            aria-label={t('jsonCollapseAll')}
            onClick={() => expandAll(false)}
          >
            <FoldVerticalIcon />
            <span className="hidden @xl:inline">{t('jsonCollapseAll')}</span>
          </Button>
        </div>
      </div>
      <div ref={viewport} className="min-h-0 flex-1 overflow-auto scroll-pt-10">
        <div className={styles.header}>
          <span>{t('jsonField')}</span>
          <span>{t('jsonValue')}</span>
          <span>{t('jsonType')}</span>
        </div>
        {rows.map(({ node, name, depth: level, expanded }) => {
          const group = node.type === 'array' || node.type === 'object'
          const count = node.children?.length ?? 0
          return (
            <button
              key={node.offset}
              ref={node === target ? matchRow : undefined}
              type="button"
              className={styles.row}
              style={{ '--level': Math.min(level, 6) } as React.CSSProperties}
              aria-expanded={expanded}
              aria-pressed={selected === node}
              data-top={level === 0}
              data-match={target === node}
              data-type={node.type}
              onClick={() => {
                if (!window.getSelection()?.isCollapsed) return
                if (query) setFind({ ...find, picked: node })
                else setSelection(node)
                if (expanded !== undefined) setOverrides(new Map(overrides).set(node, !expanded))
              }}
            >
              <span className={styles.name}>
                {expanded !== undefined && (
                  <ChevronRightIcon className="size-4 text-muted-foreground" />
                )}
                {highlight(name, query)}
              </span>
              {group ? (
                <span className={styles.group}>
                  {node.type === 'array' ? <BracketsIcon /> : <BracesIcon />}
                  {t(node.type === 'array' ? 'jsonItems' : 'jsonFields', { count })}
                  {expanded === false && (
                    <span className={styles.preview}>
                      {content
                        .slice(node.offset, node.offset + Math.min(node.length, 160))
                        .replace(/\s+/g, ' ')}
                      {node.length > 160 ? '…' : ''}
                    </span>
                  )}
                </span>
              ) : (
                <span className={styles.value}>{highlight(jsonValue(content, node), query)}</span>
              )}
              <span className={styles.kind}>{node.type}</span>
            </button>
          )
        })}
        {more && (
          <Button
            variant="ghost"
            className="my-2 w-full"
            onClick={() => setLimit(limit + PAGE_SIZE)}
          >
            {t('jsonShowMore')}
          </Button>
        )}
      </div>
      <footer className={styles.footer}>
        <div
          className="min-w-0 overflow-x-auto font-mono whitespace-nowrap [scrollbar-width:none]"
          dir="rtl"
          title={path}
        >
          <bdi dir="ltr">{path}</bdi>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-muted-foreground"
          onClick={() => void copy('path')}
          aria-live="polite"
        >
          {t(copied === 'path' ? 'copied' : 'jsonCopyPath')}
        </Button>
        <span className="h-4 w-px shrink-0 bg-border" />
        <Button variant="ghost" size="sm" onClick={() => void copy('value')} aria-live="polite">
          <CopyIcon className="hidden @sm:block" />
          {t(copied === 'value' ? 'copied' : selected ? 'jsonCopyValue' : 'jsonCopyAll')}
        </Button>
      </footer>
    </section>
  )
}
