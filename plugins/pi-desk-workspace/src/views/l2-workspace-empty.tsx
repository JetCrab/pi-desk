import { useEffect, useRef, useState } from 'react'
import { PluginButton, PluginEmptyState } from '@jetcrab/pi-desk-sdk/react/base'
import { Check, Copy } from 'lucide-react'

const initCommand = '/init-workspace'

type CopyCommand = (command: string) => Promise<boolean>

function InitCommand({ onCopy }: { onCopy: CopyCommand }): React.JSX.Element {
  const code = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState<boolean | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2200)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy(): Promise<void> {
    const success = await onCopy(initCommand)
    if (!code.current) return
    if (!success) window.getSelection()?.selectAllChildren(code.current)
    setCopied(success)
  }

  return (
    <div className="workspace-init">
      <PluginButton
        aria-label={`复制命令 ${initCommand}`}
        title="复制命令"
        onClick={() => void copy()}
      >
        <code ref={code}>{initCommand}</code>
        {copied ? <Check /> : <Copy />}
      </PluginButton>
      <span role="status">
        {copied === null ? null : copied ? '已复制' : '复制失败，请手动复制命令'}
      </span>
    </div>
  )
}

function WorkspaceIllustration({ missing }: { missing: boolean }): React.JSX.Element {
  return (
    <div className="workspace-empty-art" aria-hidden="true">
      <svg
        viewBox="0 0 160 112"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g stroke="var(--guide)" strokeWidth="1">
          <path d="M22 45h8m-4-4v8m101-23h6m-3-3v6m5 39h8m-4-4v8M40 18h4m-2-2v4" />
          <circle cx="23" cy="70" r="1.3" />
          <circle cx="117" cy="11" r="1.1" />
        </g>
        <path fill="#0002" stroke="none" filter="blur(3px)" d="m34 80 46-22 46 22-46 25Z" />
        <path fill="var(--edge)" d="M34 68v8q0 2.5 3 4l39 20q4 2 8 0l39-20q3-1.5 3-4v-8Z" />
        <path fill="var(--shade)" stroke="none" d="m80 93 45-23v6q0 2-3 3.5L83 99l-3 1Z" />
        <path d="M80 93v8" />
        <path
          fill="var(--face)"
          d="M37 64.5 76 45q4-2 8 0l39 19.5q6 3.5 0 7L84 92q-4 2-8 0L37 71.5q-6-3.5 0-7Z"
        />
        <path stroke="var(--guide)" fill="var(--muted)" d="m48 68 32-16 32 16-32 17Z" />
        <path stroke="var(--muted-foreground)" d="m42 78 4 2m4 2 .1.1" />
        <path stroke="var(--guide)" strokeDasharray="2 4" d="M57 53v15m46-15v15M80 64v13" />
        {missing ? (
          <>
            <g strokeDasharray="3 4">
              <path fill="var(--muted)" d="M57 27v24l23 12 23-12V27L80 15Z" />
              <path d="m57 27 23 12 23-12M80 39v24" />
            </g>
            <circle cx="103" cy="52" r="11.5" fill="var(--paper)" />
            <path stroke="var(--muted-foreground)" strokeWidth="1.5" d="M98.5 52h9M103 47.5v9" />
          </>
        ) : (
          <>
            <path fill="#0002" stroke="none" filter="blur(3px)" d="M59 66 80 55 101 66 80 77Z" />
            <path fill="var(--paper)" d="M57 27 80 15 103 27 80 39Z" />
            <path fill="var(--face)" d="M57 27v24l23 12V39Z" />
            <path fill="var(--shade)" d="M80 39v24l23-12V27Z" />
            <g
              stroke="var(--muted-foreground)"
              strokeWidth="1.5"
              transform="matrix(1 .52 0 1 68 44)"
            >
              <path d="M-4-5V5m0-2q8 0 8-6" />
              <circle cx="-4" cy="-6" r="1.6" fill="var(--paper)" />
              <circle cx="-4" cy="6" r="1.6" fill="var(--paper)" />
              <circle cx="4" cy="-4" r="1.6" fill="var(--paper)" />
            </g>
          </>
        )}
      </svg>
    </div>
  )
}

export function WorkspaceEmpty({ onCopyInit }: { onCopyInit?: CopyCommand }): React.JSX.Element {
  return (
    <PluginEmptyState className="workspace-empty">
      <WorkspaceIllustration missing={Boolean(onCopyInit)} />
      {onCopyInit ? (
        <>
          <strong>尚未配置工作区</strong>
          <p>
            在对话中发送这条命令，
            <br />
            让助手配置当前项目。
          </p>
          <InitCommand onCopy={onCopyInit} />
        </>
      ) : (
        <>
          <strong>还没有工作区</strong>
          <p>
            首次进行隔离开发时，
            <br />
            助手会自动创建工作区。
          </p>
        </>
      )}
    </PluginEmptyState>
  )
}
