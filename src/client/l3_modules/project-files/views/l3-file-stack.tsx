import { memo, useId } from 'react'
import styles from './l3-file-stack.module.css'

export const L3FileStack = memo(function L3FileStack({
  name
}: {
  name: string
}): React.JSX.Element {
  const id = useId()
  const extension = /\.([a-z0-9]{1,6})$/i.exec(name)?.[1].toUpperCase()
  const table = /^(XLS[XBM]?|CSV|TSV|ODS)$/.test(extension ?? '')
  const width = Math.max(44, (extension?.length ?? 0) * 9 + 13)
  return (
    <svg className={styles.paper} viewBox="0 0 142 126" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-face`} x1=".2" y1="0" x2=".65" y2="1">
          <stop stopColor="var(--paper-light)" />
          <stop offset=".6" stopColor="var(--paper-mid)" />
          <stop offset="1" stopColor="var(--paper-bottom)" />
        </linearGradient>
        <linearGradient id={`${id}-rear`} x2=".15" y2="1">
          <stop stopColor="#949494" />
          <stop offset="1" stopColor="#444" />
        </linearGradient>
        <linearGradient id={`${id}-mid`} x2=".05" y2="1">
          <stop stopColor="#b7b7b7" />
          <stop offset="1" stopColor="#707070" />
        </linearGradient>
        <linearGradient id={`${id}-fold`} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#aaa" />
          <stop offset=".44" stopColor="#d9d9d9" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <linearGradient id={`${id}-tag`} x2="0" y2="1">
          <stop stopColor="#474747" />
          <stop offset="1" stopColor="#2e2e2e" />
        </linearGradient>
      </defs>
      <g className={styles.shadow} stroke="white" strokeOpacity=".32">
        <rect
          x="36"
          y="27"
          width="65"
          height="82"
          rx="8"
          transform="rotate(-16 68 92)"
          fill={`url(#${id}-rear)`}
        />
        <rect
          x="43"
          y="25"
          width="65"
          height="84"
          rx="8"
          transform="rotate(15 74 92)"
          fill={`url(#${id}-mid)`}
        />
      </g>
      <path
        className={styles.shadow}
        d="M46 16.5h36q3 0 5 2l16 16q2 2 2 5V98a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8V25a8.5 8.5 0 0 1 8-8.5Z"
        fill={`url(#${id}-face)`}
        stroke="var(--paper-edge)"
        strokeOpacity=".85"
      />
      <path
        className={styles.detail}
        d="M84 17.3v13c0 4.6 2.5 7.6 7.6 7.6H104Z"
        fill={`url(#${id}-fold)`}
      />
      <path d="M50 32h18m-18 5h11" stroke="#a8a8a8" strokeWidth="2.3" strokeLinecap="round" />
      {table ? (
        <g>
          <rect x="49" y="47" width="45" height="37" rx="2" stroke="#a2a2a2" strokeWidth="1.3" />
          <path d="M49 49q0-2 2-2h41q2 0 2 2v5H49Z" fill="#a8a8a8" />
          <path
            d="M49 61h45M49 69h45M49 76h45M63 54v30M80 54v30"
            stroke="#aaa"
            strokeWidth="1.25"
          />
        </g>
      ) : (
        <path
          d="M50 49h43M50 56h35M50 63h43M50 70h26"
          stroke="#aaa"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}
      {extension ? (
        <g className={styles.detail}>
          <rect
            x="28"
            y="76"
            width={width}
            height="23"
            rx="5.5"
            fill={`url(#${id}-tag)`}
            stroke="#787878"
            strokeWidth=".85"
          />
          <text
            x={28 + width / 2}
            y="91.9"
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="650"
            letterSpacing=".65"
            fill="white"
          >
            {extension}
          </text>
        </g>
      ) : null}
    </svg>
  )
})
