import { useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRightIcon, FileTextIcon, FolderIcon, ListIcon } from 'lucide-react'
import type {
  L2SkillFileGetRequest,
  L2SkillFilesListRequest,
  L2SkillFilesListResponse
} from '@common/l2_biz/settings/l2-skills-contract'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { l2SkillDirectoryKey, type L2SkillLoad } from '../hooks/l2-use-skills-catalog'

export interface L2SkillFilesProps {
  directories: Record<string, L2SkillLoad<L2SkillFilesListResponse>>
  onLoadDirectory: (target: L2SkillFilesListRequest) => Promise<void>
  onOpenFile: (target: L2SkillFileGetRequest) => Promise<boolean>
}

interface TreeProps extends L2SkillFilesProps {
  selected: L2SkillFileGetRequest
  skillName: string
  readingRef: RefObject<HTMLDivElement | null>
}

function Directory({
  tree,
  path,
  onSelect
}: {
  tree: TreeProps
  path: string
  onSelect: (target: L2SkillFileGetRequest) => void
}): React.JSX.Element {
  const { t } = useTranslation('skills')
  const { selected, skillName, onLoadDirectory } = tree
  const { cwd, skillPath } = selected
  const state = tree.directories[l2SkillDirectoryKey({ cwd, skillPath, path })]
  useEffect(() => {
    if (!state) void onLoadDirectory({ cwd, skillPath, path })
  }, [cwd, skillPath, path, state, onLoadDirectory])
  if (state?.error)
    return (
      <div className="px-2 py-1 text-sm text-destructive">
        {state.error}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void onLoadDirectory({ cwd, skillPath, path })}
        >
          {t('retryFolder')}
        </Button>
      </div>
    )
  if (!state?.data) return <p className="p-2 text-muted-foreground">{t('loadingFolder')}</p>
  return (
    <div className={path ? 'ml-3 border-l pl-2' : undefined}>
      {state.data.entries.map((entry) => {
        const child = path ? `${path}/${entry.name}` : entry.name
        const label = { path: `${skillName}/${child}` }
        if (entry.type === 'directory')
          return (
            <Folder key={child} name={entry.name} label={t('skillFolder', label)}>
              <Directory tree={tree} path={child} onSelect={onSelect} />
            </Folder>
          )
        return (
          <Button
            variant="ghost"
            key={child}
            title={child}
            aria-label={t('skillFile', label)}
            aria-pressed={selected.path === child}
            className="w-full justify-start font-normal"
            onClick={() => onSelect({ cwd, skillPath, path: child })}
          >
            <FileTextIcon className="text-muted-foreground" />
            <span className="truncate">{entry.name}</span>
          </Button>
        )
      })}
      {!state.data.entries.length && (
        <p className="p-2 text-muted-foreground">{t('emptyFolder')}</p>
      )}
      {state.data.truncated && (
        <p className="px-2 py-1 text-status-warning">{t('folderTruncated')}</p>
      )}
    </div>
  )
}

function Folder({
  name,
  label,
  children
}: {
  name: string
  label: string
  children: React.ReactNode
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="ghost"
        aria-label={label}
        aria-expanded={open}
        title={label}
        className="w-full justify-start font-normal"
        onClick={() => setOpen(!open)}
      >
        <FolderIcon className="text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-left">{name}</span>
        <ChevronRightIcon className={cn('size-3.5', open && 'rotate-90')} />
      </Button>
      {open && children}
    </>
  )
}

export function L2SkillsTree(props: TreeProps): React.JSX.Element {
  const { t } = useTranslation('skills')
  const [open, setOpen] = useState(false)
  const [headings, setHeadings] = useState<HTMLElement[]>([])
  const toggle = (next: boolean): void => {
    setOpen(next)
    // 以实际渲染的标题为准，避免把代码块里的 # 识别成章节。
    setHeadings(
      next
        ? Array.from(
            props.readingRef.current?.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6') ?? []
          )
        : []
    )
  }
  const select = (target: L2SkillFileGetRequest): void => {
    toggle(false)
    if (target.path !== props.selected.path) void props.onOpenFile(target)
  }
  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            aria-label={t('filesAndOutline')}
            title={t('filesAndOutline')}
            className="gap-1.5"
          >
            <ListIcon />
            <span className="hidden @min-[29rem]/reader:inline">{t('filesAndOutline')}</span>
          </Button>
        }
      />
      <PopoverContent
        align="end"
        positionerClassName="z-[120]"
        className="pi-desk-chat-scrollbar block max-h-[min(28rem,var(--available-height))] overflow-y-auto p-1.5"
      >
        <h3 className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{t('files')}</h3>
        <Directory tree={props} path="" onSelect={select} />
        {headings.length > 0 && (
          <>
            <h3 className="mt-1.5 border-t px-2 pt-2.5 pb-1.5 text-xs font-medium text-muted-foreground">
              {t('outline')}
            </h3>
            {headings.map((heading, index) => (
              <Button
                key={index}
                variant="ghost"
                className={cn(
                  'w-full justify-start text-left font-normal whitespace-normal wrap-anywhere',
                  heading.tagName !== 'H1' && heading.tagName !== 'H2' && 'pl-5'
                )}
                onClick={() => {
                  toggle(false)
                  heading.scrollIntoView({ block: 'start' })
                }}
              >
                {heading.textContent}
              </Button>
            ))}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
