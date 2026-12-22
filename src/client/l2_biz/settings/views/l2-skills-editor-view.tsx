import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  BookOpenIcon,
  CodeXmlIcon,
  CopyIcon,
  EllipsisIcon,
  FileCodeIcon,
  LockKeyholeIcon,
  PencilLineIcon,
  WrapTextIcon
} from 'lucide-react'
import { selectL4LocalizedText } from '@common/l4_foundation/locale/l4-localized-text'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import type {
  L2SkillFileGetRequest,
  L2SkillFileGetResponse,
  L2SkillItem
} from '@common/l2_biz/settings/l2-skills-contract'
import { L3MarkdownPreview } from '@client/l3_modules/project-files/l3-markdown-preview'
import { L4CodeEditor } from '@client/l4_foundation/ui/code/l4-code-editor'
import { L4ImageViewer } from '@client/l4_foundation/ui/l4-image-viewer'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import type { L2SkillDocument } from '../hooks/l2-use-skills-editor'
import { L2SkillsTree, type L2SkillFilesProps } from './l2-skills-tree'

interface EditorViewProps extends L2SkillFilesProps {
  document: L2SkillDocument | null
  skill: L2SkillItem | null
  dirty: boolean
  loading: boolean
  saving: boolean
  opening: L2SkillFileGetRequest | null
  wrapLines: boolean
  onWrapLines: () => void
  onChange: (content: string) => void
  onSave: () => Promise<boolean>
  onBeforeLeave: () => Promise<boolean>
  onCopy: (kind: 'path' | 'content') => void
}

function SkillImage({
  file,
  path
}: {
  file: Extract<L2SkillFileGetResponse, { kind: 'image' }>
  path: string
}): React.JSX.Element {
  const { t } = useTranslation('skills')
  const slides = useMemo(
    () => [{ src: `data:${file.mimeType};base64,${file.data}`, alt: path }],
    [file, path]
  )
  return (
    <L4ImageViewer
      mode="inline"
      slides={slides}
      className="h-full w-full"
      ariaLabel={t('imagePreview')}
    />
  )
}

function readingContent(draft: string, skill: L2SkillItem | null): string {
  if (!skill) return draft
  const body = draft.replace(/^\uFEFF?---[ \t]*\n[\s\S]*?\n---[ \t]*(?:\n|$)/, '').trimStart()
  const heading = body.match(/^# [^\n]+/u)?.[0]
  // 目录里的说明是纯文本，不把其中的链接、图片等当作 Markdown 指令。
  const description = skill.description
    .replace(/([\\`*_\[\]<>|~#!])/g, '\\$1')
    .replace(/\s*\n\s*/g, ' ')
  return [
    heading ?? `# ${skill.name}`,
    description,
    description ? '---' : '',
    heading ? body.slice(heading.length).trimStart() : body
  ]
    .filter(Boolean)
    .join('\n\n')
}

export function L2SkillsEditorView(props: EditorViewProps): React.JSX.Element {
  const { document, skill, dirty, loading, saving, opening } = props
  const { t } = useTranslation('skills')
  const { locale } = useL4Region()
  const [mode, setMode] = useState<'read' | 'source' | 'edit' | 'preview'>('read')
  const [more, setMore] = useState(false)
  const readingRef = useRef<HTMLDivElement>(null)
  const position = useRef(0)
  const [savedTop, setSavedTop] = useState(0)
  if (!document && loading)
    return (
      <div className="grid h-full place-items-center" aria-busy="true">
        <L4LoadingSpinner className="pi-desk-wait size-5" />
      </div>
    )
  if (!document)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
        <FileCodeIcon className="size-6" />
        <p className="text-sm">{t('chooseFile')}</p>
      </div>
    )

  const { file, target, draft } = document
  const entry = target.skillPath.split('/').at(-1) === target.path
  const name = skill?.name ?? target.skillPath.split('/').at(-2) ?? target.path
  const text = file?.kind === 'text'
  const markdown = text && (/\.(md|markdown|mdx)$/i.test(target.path) || entry)
  const readOnly = text ? file.readOnlyReason : null
  const editing = mode === 'edit' || mode === 'preview'
  const preview = markdown && (mode === 'read' || mode === 'preview')
  const busy = Boolean(opening) || saving
  const switchMode = (next: typeof mode): void => {
    if (preview) setSavedTop(position.current)
    setMode(next)
  }
  const finish = async (save: boolean): Promise<void> => {
    const allowed = save ? await props.onSave() : await props.onBeforeLeave()
    if (allowed) switchMode('read')
  }
  const copy = (kind: 'path' | 'content'): void => {
    setMore(false)
    props.onCopy(kind)
  }
  return (
    <div className="@container/reader flex h-full min-w-0 flex-col" aria-busy={busy}>
      <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-1.5 border-b px-3 py-2 @min-[32rem]/reader:px-5">
        <div className="min-w-0 flex-1" title={`${name} / ${target.path}`}>
          <h3 className="truncate text-sm font-semibold">{name}</h3>
          {(!entry || editing || mode === 'source') && (
            <p className="truncate font-mono text-xs text-muted-foreground">{target.path}</p>
          )}
        </div>
        {busy && (
          <span role="status" aria-label={t(saving ? 'saving' : 'switchingFile')}>
            <L4LoadingSpinner className="size-4" />
          </span>
        )}
        {dirty && (
          <span
            role="status"
            aria-label={t('unsavedChanges')}
            className="size-1.5 rounded-full bg-status-warning"
          />
        )}
        <L2SkillsTree
          selected={target}
          skillName={name}
          directories={props.directories}
          onLoadDirectory={props.onLoadDirectory}
          onOpenFile={props.onOpenFile}
          readingRef={readingRef}
        />
        {editing ? (
          <>
            {markdown && (
              <Button
                variant="ghost"
                aria-label={t(preview ? 'continueEdit' : 'preview')}
                title={t(preview ? 'continueEdit' : 'preview')}
                disabled={busy}
                onClick={() => switchMode(preview ? 'edit' : 'preview')}
              >
                {preview ? <CodeXmlIcon /> : <BookOpenIcon />}
                <span className="hidden @min-[34rem]/reader:inline">
                  {t(preview ? 'continueEdit' : 'preview')}
                </span>
              </Button>
            )}
            <Button variant="ghost" disabled={busy} onClick={() => void finish(false)}>
              {t('cancel')}
            </Button>
            <Button
              disabled={!dirty || busy}
              aria-label={t('saveSkill')}
              onClick={() => void finish(true)}
            >
              {t('save')}
            </Button>
          </>
        ) : (
          <>
            {mode === 'source' && (
              <Button variant="ghost" onClick={() => switchMode('read')}>
                {t('read')}
              </Button>
            )}
            {text &&
              (readOnly ? (
                <span
                  className="flex items-center gap-1 text-xs text-muted-foreground"
                  aria-label={t('readOnlyFile')}
                >
                  <LockKeyholeIcon className="size-3.5" />
                  {t('readOnly')}
                </span>
              ) : (
                <Button
                  variant="secondary"
                  aria-label={t('edit')}
                  title={t('edit')}
                  disabled={busy}
                  onClick={() => switchMode('edit')}
                >
                  <PencilLineIcon />
                  <span className="hidden @min-[24rem]/reader:inline">{t('edit')}</span>
                </Button>
              ))}
            <Popover open={more} onOpenChange={setMore}>
              <PopoverTrigger
                render={
                  <Button variant="ghost" size="icon" aria-label={t('more')} title={t('more')}>
                    <EllipsisIcon />
                  </Button>
                }
              />
              <PopoverContent
                align="end"
                positionerClassName="z-[120]"
                className="max-h-[min(24rem,var(--available-height))] w-72 gap-0.5 overflow-y-auto p-1.5"
              >
                <p className="border-b px-2 py-2 text-xs break-all text-muted-foreground">
                  {target.skillPath.slice(0, target.skillPath.lastIndexOf('/') + 1) + target.path}
                </p>
                <Button
                  variant="ghost"
                  className="justify-start"
                  aria-label={t('copySkillPath')}
                  onClick={() => copy('path')}
                >
                  <CopyIcon />
                  {t('copyPath')}
                </Button>
                {text && (
                  <Button variant="ghost" className="justify-start" onClick={() => copy('content')}>
                    <CopyIcon />
                    {t('copyContent')}
                  </Button>
                )}
                {preview && (
                  <Button
                    variant="ghost"
                    className="justify-start"
                    onClick={() => {
                      setMore(false)
                      switchMode('source')
                    }}
                  >
                    <CodeXmlIcon />
                    {t('viewSource')}
                  </Button>
                )}
              </PopoverContent>
            </Popover>
          </>
        )}
      </header>
      {readOnly && (
        <p
          role="note"
          className="shrink-0 border-b bg-muted px-4 py-2 text-sm text-muted-foreground"
        >
          {selectL4LocalizedText(readOnly, locale)}
        </p>
      )}
      {document.error && (
        <div role="alert" className="shrink-0 border-b bg-muted px-4 py-2 text-sm text-destructive">
          {document.error}
          {!file && (
            <Button variant="ghost" size="sm" onClick={() => void props.onOpenFile(target)}>
              {t('reload')}
            </Button>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        {preview ? (
          <div
            ref={readingRef}
            className="h-full [&_h1+p]:text-muted-foreground [&_h1]:text-[1.625rem] [&_h2]:text-xl"
          >
            <L3MarkdownPreview
              content={readingContent(draft, entry ? skill : null)}
              label={t('reading', { name: target.path })}
              savedScrollTop={savedTop}
              onScroll={(top) => {
                position.current = top
              }}
            />
          </div>
        ) : text ? (
          <L4CodeEditor
            path={target.skillPath.slice(0, target.skillPath.lastIndexOf('/') + 1) + target.path}
            content={draft}
            size={file.size}
            readOnly={!editing || Boolean(readOnly) || busy}
            onChange={props.onChange}
            onSave={() => void props.onSave()}
          />
        ) : file?.kind === 'image' ? (
          <SkillImage file={file} path={target.path} />
        ) : file?.kind === 'unsupported' ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-muted-foreground">
            <FileCodeIcon className="mb-2 size-8" />
            <p>{file.reason}</p>
            <p>
              {t('fileSize', {
                size: file.size.toLocaleString(locale === 'en' ? 'en-US' : 'zh-CN')
              })}
            </p>
          </div>
        ) : null}
      </div>
      {text && !preview && (
        <footer className="flex min-h-9 shrink-0 items-center justify-between gap-2 border-t px-3 py-1 text-xs text-muted-foreground">
          <span
            role="status"
            aria-label={editing && !dirty ? t('fileSaved') : undefined}
            className="truncate"
          >
            {editing ? (dirty ? t('unsaved') : t('saved')) : t('readOnly')}
            <span className="hidden @min-[25rem]/reader:inline">
              {' '}
              · {editing ? t('saveShortcut') : 'UTF-8'}
            </span>
          </span>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={props.wrapLines}
            onClick={props.onWrapLines}
          >
            <WrapTextIcon />
            {t('wrapLines')}
          </Button>
        </footer>
      )}
    </div>
  )
}
