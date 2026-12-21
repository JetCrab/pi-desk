import { PluginEmptyState } from '@jetcrab/pi-desk-sdk/react/base'

export function DeliverablesEmpty(): React.JSX.Element {
  return (
    <PluginEmptyState className="deliverables-empty">
      <div className="deliverables-empty-art" aria-hidden="true">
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
          <ellipse cx="80" cy="95" rx="46" ry="4" fill="#0002" stroke="none" filter="blur(3px)" />
          <path fill="var(--edge)" d="M34 73 44 52q1-3 5-3h62q4 0 5 3l10 21v10H34Z" />
          <path fill="var(--shade)" stroke="none" d="M37 75 47 55h66l10 20Z" />
          <g transform="rotate(-12 67 54)">
            <path fill="var(--paper)" d="M50 14h30l11 11v53H46V18q0-4 4-4Z" />
            <path fill="var(--edge)" d="M80 14v8q0 3 3 3h8" />
            <path stroke="var(--muted-foreground)" d="M55 29h13" />
            <path stroke="var(--guide)" d="M55 37h26m-26 6h19m-19 6h22" />
          </g>
          <g transform="rotate(12 96 53)">
            <rect x="74" y="32" width="43" height="43" rx="4" fill="var(--paper)" />
            <rect
              x="79"
              y="37"
              width="33"
              height="26"
              rx="2"
              fill="var(--muted)"
              stroke="var(--guide)"
            />
            <circle cx="87" cy="44" r="2.6" fill="var(--shade)" stroke="none" />
            <path fill="var(--edge)" d="m79 58 8-7 6 5 10-11 9 9v7q0 2-2 2H81q-2 0-2-2Z" />
          </g>
          <path
            fill="var(--face)"
            d="M34 75q0-4 4-4h25q2 0 3 2l2 4q1 2 4 2h16q3 0 4-2l2-4q1-2 3-2h25q4 0 4 4v14q0 6-6 6H40q-6 0-6-6Z"
          />
          <path stroke="var(--guide)" d="M38 74h23m38 0h23" />
          <path stroke="var(--muted-foreground)" strokeWidth="1.5" d="M73 86h14" />
        </svg>
      </div>
      <strong>本次会话暂无交付物</strong>
      <p>
        助手登记的文件和文件夹
        <br />
        会集中显示在这里。
      </p>
    </PluginEmptyState>
  )
}
