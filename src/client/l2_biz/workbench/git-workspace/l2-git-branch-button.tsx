'use client'

import { GitBranchIcon } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { useL4Region } from '@client/l4_foundation/locale/l4-region-provider'
import type { L2WorkSessionListItem } from '@common/l2_biz/work-session/l2-work-session-contract'
import { cn } from '@client/l4_foundation/lib/l4-utils'
import { DropdownMenuItem } from '@client/l4_foundation/ui/shadcn/dropdown-menu'
import type { L2GitWorkspaceRuntime } from './l2-git-workspace-runtime'
import { getL2GitBranchSummary, type L2GitBranchPickerTarget } from './l2-git-workspace-model'

export function useL2GitBranchRefresh(
  runtime: L2GitWorkspaceRuntime,
  cwd: string,
  enabled: boolean
): void {
  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const cancel = (): void => {
      window.clearTimeout(timer)
      timer = undefined
    }
    const refresh = (): void => {
      cancel()
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      // 先让聊天同步结果完成展示，分支摘要不参与会话首屏加载。
      timer = window.setTimeout(() => {
        timer = undefined
        if (document.visibilityState === 'visible' && document.hasFocus()) {
          void runtime.refreshHeads(cwd)
        }
      }, 1_000)
    }
    const visibilityChange = (): void => {
      if (document.visibilityState !== 'visible') cancel()
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', visibilityChange)
    return () => {
      cancel()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', visibilityChange)
    }
  }, [enabled, runtime, cwd])
}

interface L2GitBranchMenuItemProps {
  workSession: L2WorkSessionListItem
  runtime: L2GitWorkspaceRuntime
  onOpen: (target: L2GitBranchPickerTarget) => void
}

export function L2GitBranchMenuItem({
  workSession,
  runtime,
  onOpen
}: L2GitBranchMenuItemProps): React.JSX.Element | null {
  const { t } = useTranslation('workbench')
  const { locale } = useL4Region()
  useSyncExternalStore(runtime.subscribe, runtime.getRevision, runtime.getRevision)
  const heads = runtime.getWorkspace(workSession.cwd)?.heads
  const repositories = heads?.repositories ?? []
  const summary = getL2GitBranchSummary(workSession.projectName, repositories, locale)
  const failed = heads?.status === 'error' && !summary
  if (!summary && !failed) return null

  return (
    <DropdownMenuItem
      data-testid="composer-git-branch"
      title={failed ? (heads.error ?? t('gitStatusReadFailed')) : summary?.title}
      onClick={() =>
        onOpen({
          workId: workSession.workId,
          cwd: workSession.cwd,
          projectName: workSession.projectName,
          repositoryRoot: null
        })
      }
    >
      <GitBranchIcon
        className={cn(
          'size-4',
          failed || summary?.diverged
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-emerald-600 dark:text-emerald-400'
        )}
      />
      <span className="shrink-0">{t('gitBranches')}</span>
      {summary ? (
        <span className="ml-auto truncate text-xs text-muted-foreground">
          {repositories.length === 1 ? summary.compact : summary.full}
        </span>
      ) : null}
    </DropdownMenuItem>
  )
}
