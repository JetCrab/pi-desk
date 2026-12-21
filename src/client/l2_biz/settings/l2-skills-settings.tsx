'use client'

import { useCallback, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { L2SkillFileGetRequest, L2SkillItem } from '@common/l2_biz/settings/l2-skills-contract'
import { useL4AppSocket } from '@client/l4_foundation/realtime/app-socket/l4-app-socket'
import { useL4AppToast } from '@client/l4_foundation/ui/l4-app-toast'
import { copyL2SkillContent, copyL2SkillFilePath, createL2SkillsBiz } from './l2-skills-biz'
import {
  l2SkillScopeKey,
  useL2SkillsCatalog,
  type L2SkillProject
} from './hooks/l2-use-skills-catalog'
import { useL2SkillsEditor } from './hooks/l2-use-skills-editor'
import { L2SkillsCatalog, L2SkillsToolbar } from './views/l2-skills-catalog'
import { L2SkillsEditorView } from './views/l2-skills-editor-view'
import { L2SkillsLeaveDialog } from './views/l2-skills-leave-dialog'

interface SkillsProps {
  active: boolean
  sectionHeading: ReactNode
  projects: readonly L2SkillProject[]
  focusedCwd: string | null
  onBeforeLeaveChange: (handler: (() => Promise<boolean>) | null) => void
}

function entryTarget(cwd: string | null, skill: L2SkillItem): L2SkillFileGetRequest {
  return {
    cwd,
    skillPath: skill.skillPath,
    path: skill.skillPath.replaceAll('\\', '/').split('/').at(-1)!
  }
}

export function L2SkillsSettings({
  active,
  sectionHeading,
  projects,
  focusedCwd,
  onBeforeLeaveChange
}: SkillsProps): React.JSX.Element {
  const { t } = useTranslation('skills')
  const { clientId } = useL4AppSocket()
  const toast = useL4AppToast()
  const biz = useMemo(() => createL2SkillsBiz(clientId), [clientId])
  const catalog = useL2SkillsCatalog(biz, projects)
  const { scopes, loadScope, directories } = catalog
  const onSaved = useCallback(
    (cwd: string | null): void => {
      void loadScope(cwd)
    },
    [loadScope]
  )
  const editor = useL2SkillsEditor(biz, onSaved, active)
  const { document: activeDocument, open } = editor
  const [cwd, setCwd] = useState(() => projects.find((p) => p.cwd === focusedCwd)?.cwd ?? null)
  const [lastProject, setLastProject] = useState(cwd)
  const [query, setQuery] = useState('')
  const selected = activeDocument?.target ?? null
  const project = projects.find((p) => p.cwd === cwd)
  const state = scopes[l2SkillScopeKey(cwd)]
  const skill = state?.data?.skills.find((s) => s.skillPath === selected?.skillPath) ?? null
  const searching = query.trim() !== ''

  useEffect(() => {
    onBeforeLeaveChange(editor.beforeLeave)
    return () => onBeforeLeaveChange(null)
  }, [editor.beforeLeave, onBeforeLeaveChange])

  const refreshVisibleScopes = useEffectEvent((): void => {
    const owners = cwd !== null && searching ? projects.map((item) => item.cwd) : [cwd]
    for (const owner of owners) {
      const scope = scopes[l2SkillScopeKey(owner)]
      if (scope && !scope.loading) void loadScope(owner)
    }
  })
  useEffect(() => {
    if (active) refreshVisibleScopes()
  }, [active])

  useEffect(() => {
    if (!active) return
    if (cwd === null || project) {
      if (!state) void loadScope(cwd)
    }
    if (cwd !== null && searching) {
      for (const item of projects) {
        if (item.cwd !== cwd && !scopes[l2SkillScopeKey(item.cwd)]) void loadScope(item.cwd)
      }
    }
  }, [active, cwd, project, projects, state, searching, scopes, loadScope])

  useEffect(() => {
    const first = state?.data?.skills[0]
    if (active && !activeDocument && !state?.loading && first) void open(entryTarget(cwd, first))
  }, [active, activeDocument, cwd, state, open])

  const changeScope = async (next: string | null): Promise<void> => {
    if (next === cwd || !(await open(null))) return
    if (next !== null) setLastProject(next)
    setCwd(next)
    setQuery('')
  }
  const selectSkill = async (owner: string | null, item: L2SkillItem): Promise<void> => {
    const target = entryTarget(owner, item)
    if (
      selected?.cwd === owner &&
      selected.skillPath === target.skillPath &&
      selected.path === target.path &&
      activeDocument?.file
    )
      return
    if (await open(target)) {
      if (owner !== null) setLastProject(owner)
      setCwd(owner)
    }
  }
  const refresh = (): void => {
    for (const key of Object.keys(scopes)) void loadScope(JSON.parse(key) as string | null)
    for (const key of Object.keys(directories)) {
      const [cwd, skillPath, path] = JSON.parse(key) as [string | null, string, string]
      void catalog.loadDirectory({ cwd, skillPath, path })
    }
  }
  const copy = async (kind: 'path' | 'content'): Promise<void> => {
    if (!activeDocument) return
    try {
      if (kind === 'path') await copyL2SkillFilePath(activeDocument.target)
      else await copyL2SkillContent(activeDocument.draft)
      toast.success(t(kind === 'path' ? 'pathCopied' : 'contentCopied'))
    } catch {
      toast.error(t('copyFailed'))
    }
  }
  const refreshing =
    Object.values(scopes).some((s) => s.loading) ||
    Object.values(directories).some((s) => s.loading)
  const projectCwd = projects.find((p) => p.cwd === lastProject)?.cwd ?? projects[0]?.cwd
  const name = skill?.name ?? selected?.skillPath.split('/').at(-2)

  return (
    <section
      aria-label={t('skillsManagement')}
      className="@container/skills flex h-full min-h-0 flex-col bg-background"
    >
      <L2SkillsToolbar
        sectionHeading={sectionHeading}
        projects={projects}
        cwd={cwd}
        projectCwd={projectCwd}
        query={query}
        onQuery={setQuery}
        onScope={changeScope}
        refreshing={refreshing}
        onRefresh={refresh}
      />
      <div className="flex min-h-0 flex-1 flex-col @min-[42rem]/skills:flex-row">
        <L2SkillsCatalog
          projects={projects}
          cwd={cwd}
          scopes={scopes}
          query={query}
          selected={selected}
          pending={editor.openingTarget}
          onSelect={selectSkill}
          onRetry={loadScope}
        />
        <div className="min-h-0 min-w-0 flex-1">
          <L2SkillsEditorView
            key={JSON.stringify(selected)}
            document={activeDocument}
            skill={skill}
            dirty={editor.dirty}
            loading={editor.loading || (!activeDocument && (!state || state.loading))}
            saving={editor.saving}
            opening={editor.openingTarget}
            directories={directories}
            onLoadDirectory={catalog.loadDirectory}
            onOpenFile={open}
            wrapLines={editor.wrapLines}
            onWrapLines={() => editor.setWrapLines(!editor.wrapLines)}
            onChange={editor.change}
            onSave={editor.save}
            onBeforeLeave={editor.beforeLeave}
            onCopy={copy}
          />
        </div>
      </div>
      <L2SkillsLeaveDialog
        open={editor.confirmOpen}
        saving={editor.saving}
        path={
          selected
            ? [project?.projectName ?? cwd ?? t('global'), name, selected.path].join(' / ')
            : null
        }
        error={activeDocument?.error ?? null}
        onDecide={editor.decide}
      />
    </section>
  )
}
