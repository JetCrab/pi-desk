import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckIcon, ChevronDownIcon, RefreshCwIcon, SearchIcon, XIcon } from 'lucide-react'
import type {
  L2SkillFileGetRequest,
  L2SkillItem,
  L2SkillsListResponse
} from '@common/l2_biz/settings/l2-skills-contract'
import { selectL4LocalizedText } from '@common/l4_foundation/locale/l4-localized-text'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { L4LoadingSpinner } from '@client/l4_foundation/ui/loading/l4-loading-spinner'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput
} from '@client/l4_foundation/ui/shadcn/input-group'
import { Popover, PopoverContent, PopoverTrigger } from '@client/l4_foundation/ui/shadcn/popover'
import {
  l2SkillScopeKey,
  type L2SkillLoad,
  type L2SkillProject
} from '../hooks/l2-use-skills-catalog'

interface CatalogProps {
  projects: readonly L2SkillProject[]
  cwd: string | null
  query: string
  scopes: Record<string, L2SkillLoad<L2SkillsListResponse>>
  selected: L2SkillFileGetRequest | null
  pending: L2SkillFileGetRequest | null
  onSelect: (cwd: string | null, item: L2SkillItem) => void
  onRetry: (cwd: string | null) => void
}

interface ToolbarProps extends Pick<CatalogProps, 'projects' | 'cwd' | 'query'> {
  navigationButton: ReactNode
  projectCwd?: string
  refreshing: boolean
  onScope: (cwd: string | null) => void
  onQuery: (value: string) => void
  onRefresh: () => void
}

export function L2SkillsToolbar(props: ToolbarProps): React.JSX.Element {
  const { t } = useTranslation('skills')
  const { cwd, projects, projectCwd, onScope } = props
  const [open, setOpen] = useState(false)
  const project = projects.find((p) => p.cwd === cwd)
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-3 @min-[42rem]/skills:min-h-16 @min-[42rem]/skills:flex-nowrap @min-[42rem]/skills:pl-5 @min-[42rem]/skills:pr-14">
      <div className="flex min-w-0 flex-1 items-center gap-2 pr-10 @min-[42rem]/skills:pr-0">
        {props.navigationButton}
        <div className="flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5">
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('globalSkills')}
            aria-pressed={cwd === null}
            onClick={() => onScope(null)}
          >
            {t('global')}
            <span className="hidden @min-[36rem]/skills:inline"> Skills</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={t('projectTab')}
            aria-pressed={cwd !== null}
            disabled={!projectCwd}
            title={!projectCwd ? t('workspaceEmpty') : undefined}
            onClick={() => {
              if (projectCwd) onScope(projectCwd)
            }}
          >
            {t('project')}
            <span className="hidden @min-[36rem]/skills:inline"> Skills</span>
          </Button>
        </div>
        {cwd !== null && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  className="min-w-0 shrink gap-1.5"
                  aria-label={t('switchProject')}
                  title={cwd}
                >
                  <span className="truncate">{project?.projectName ?? cwd}</span>
                  <ChevronDownIcon className="size-3.5 text-muted-foreground" />
                </Button>
              }
            />
            <PopoverContent
              align="start"
              positionerClassName="z-[120]"
              className="max-h-[min(24rem,var(--available-height))] w-80 gap-1 overflow-y-auto p-1.5"
            >
              <div className="px-2 py-1.5 text-xs text-muted-foreground">
                {t('workspaceCount', { count: projects.length })}
              </div>
              {projects.map((p) => (
                <Button
                  key={p.cwd}
                  variant="ghost"
                  aria-label={t('projectSkills', { name: p.projectName })}
                  aria-pressed={cwd === p.cwd}
                  title={p.cwd}
                  className="min-h-14 justify-start text-left"
                  onClick={() => {
                    setOpen(false)
                    onScope(p.cwd)
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{p.projectName}</span>
                    <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                      {p.cwd}
                    </span>
                  </span>
                  {cwd === p.cwd && <CheckIcon />}
                </Button>
              ))}
            </PopoverContent>
          </Popover>
        )}
      </div>
      <div className="flex w-full min-w-0 items-center gap-2 @min-[42rem]/skills:w-[40%] @min-[42rem]/skills:max-w-80">
        <InputGroup className="min-w-0 flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            aria-label={t('searchSkills')}
            value={props.query}
            placeholder={t('searchSkillsPlaceholder')}
            onChange={(event) => props.onQuery(event.target.value)}
          />
          {props.query && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('clearSearch')}
              onClick={() => props.onQuery('')}
            >
              <XIcon className="size-3.5" />
            </Button>
          )}
        </InputGroup>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('refreshSkillsFolder')}
          title={t('refreshFolder')}
          aria-busy={props.refreshing}
          disabled={props.refreshing}
          onClick={props.onRefresh}
        >
          {props.refreshing ? (
            <L4LoadingSpinner className="pi-desk-wait size-4" />
          ) : (
            <RefreshCwIcon />
          )}
        </Button>
      </div>
    </header>
  )
}

export function L2SkillsCatalog(props: CatalogProps): React.JSX.Element {
  const { t } = useTranslation('skills')
  const { locale } = useL4Region()
  const { projects, cwd, selected, pending, scopes } = props
  const query = props.query.trim().toLowerCase()
  const crossProject = cwd !== null && !!query
  const owners = crossProject ? projects.map((p) => p.cwd) : [cwd]
  const groups = owners.map((owner) => {
    const state = scopes[l2SkillScopeKey(owner)]
    const project = projects.find((p) => p.cwd === owner)
    const matchProject = project && `${project.projectName} ${owner}`.toLowerCase().includes(query)
    const items =
      state?.data?.skills.filter(
        (item) =>
          !query || matchProject || `${item.name} ${item.description}`.toLowerCase().includes(query)
      ) ?? []
    return { owner, project, state, items }
  })
  const count = groups.reduce((total, group) => total + group.items.length, 0)
  const busy = groups.some((group) => !group.state || group.state.loading)
  const error = groups.some((group) => group.state?.error)
  return (
    <aside
      aria-label={t('skillsProjectFolder')}
      className="pi-desk-chat-scrollbar flex max-h-36 min-h-0 shrink-0 gap-1 overflow-auto overscroll-contain border-b bg-sidebar p-2 @min-[42rem]/skills:max-h-none @min-[42rem]/skills:w-[clamp(15rem,29%,17rem)] @min-[42rem]/skills:flex-col @min-[42rem]/skills:border-r @min-[42rem]/skills:border-b-0 @min-[42rem]/skills:px-3 @min-[42rem]/skills:pt-3"
    >
      <div className="hidden min-h-9 shrink-0 items-center gap-2 px-2.5 text-sm text-muted-foreground @min-[42rem]/skills:flex">
        {t('directory')}
        <span className="text-xs tabular-nums">{count}</span>
      </div>
      {groups.map(({ owner, project, state, items }) => {
        if (!items.length && !state?.error && !state?.data?.diagnostics.length) return null
        const sections =
          owner === null
            ? [
                { title: t('local'), rows: items.filter((s) => !s.packageSource) },
                { title: t('package'), rows: items.filter((s) => s.packageSource) }
              ]
            : [{ title: crossProject ? project?.projectName : null, rows: items }]
        return (
          <section
            key={l2SkillScopeKey(owner)}
            className="flex shrink-0 gap-1 @min-[42rem]/skills:flex-col"
          >
            {state?.error && (
              <div className="max-w-64 p-2 text-sm break-words text-destructive" role="alert">
                {state.error}
                <Button variant="ghost" size="sm" onClick={() => props.onRetry(owner)}>
                  {t('retryGroup')}
                </Button>
              </div>
            )}
            {sections.map(
              ({ title, rows }) =>
                rows.length > 0 && (
                  <div key={title ?? owner} className="flex gap-1 @min-[42rem]/skills:flex-col">
                    {title && (
                      <p
                        className="max-w-36 self-center px-2.5 py-1 text-xs break-words text-muted-foreground @min-[42rem]/skills:max-w-full @min-[42rem]/skills:self-start"
                        title={owner ?? undefined}
                      >
                        {title} · {rows.length}
                      </p>
                    )}
                    {rows.map((item) => {
                      const current =
                        selected?.cwd === owner && selected.skillPath === item.skillPath
                      const opening = pending?.cwd === owner && pending.skillPath === item.skillPath
                      return (
                        <Button
                          key={item.skillPath}
                          variant="ghost"
                          aria-label={t('skillName', { name: item.name })}
                          aria-description={item.description || undefined}
                          aria-pressed={current}
                          aria-busy={opening}
                          title={`${item.description}\n${item.skillPath}`}
                          className={cn(
                            'w-48 min-w-0 justify-start px-2.5 py-2 text-left @min-[42rem]/skills:w-full',
                            item.description ? 'min-h-14' : 'min-h-9',
                            opening && 'bg-muted'
                          )}
                          onClick={() => props.onSelect(owner, item)}
                        >
                          <span className="block min-w-0 flex-1">
                            <span
                              className={cn(
                                'block truncate text-sm',
                                current ? 'font-semibold' : 'font-medium'
                              )}
                            >
                              {item.name}
                            </span>
                            {item.description && (
                              <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                                {item.description}
                              </span>
                            )}
                          </span>
                          {opening && (
                            <L4LoadingSpinner className="pi-desk-wait size-3.5 shrink-0" />
                          )}
                        </Button>
                      )
                    })}
                  </div>
                )
            )}
            {state?.data?.diagnostics.length ? (
              <details className="mx-1 max-w-60 rounded-md bg-muted p-2 text-sm">
                <summary className="cursor-pointer text-status-warning">
                  {t('diagnostics', { count: state.data.diagnostics.length })}
                </summary>
                {state.data.diagnostics.map((d, i) => (
                  <div key={`${d.path}:${i}`} className="mt-2 break-words">
                    {selectL4LocalizedText(d.message, locale)}
                    <p className="text-xs break-all text-muted-foreground">{d.path}</p>
                  </div>
                ))}
              </details>
            ) : null}
          </section>
        )
      })}
      {!count && !error && (
        <div className="px-2 py-3 text-sm text-muted-foreground" role="status">
          {busy ? t('loadingFolder') : t(query ? 'noSkillMatches' : 'noSkills')}
        </div>
      )}
    </aside>
  )
}
