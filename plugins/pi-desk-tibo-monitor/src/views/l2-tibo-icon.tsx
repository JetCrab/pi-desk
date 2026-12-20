const paths = {
  down: 'm6 9 6 6 6-6',
  back: 'M20 12H4m7-7-7 7 7 7',
  external: 'M6 18 18 6M7 6h11v11',
  source: 'M6 6 18 18M7 18h11V7',
  quote: 'M4 4v6a5 5 0 0 0 5 5h11m-5-5 5 5-5 5',
  warning: 'm10.3 4-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0ZM12 9v4m0 4h.01',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3.1 3.1 0 1 1 4.6 2.8c-1 .5-1.6 1-1.6 2.2m0 3h.01',
  clock: 'M3.35 7.1A10 10 0 1 1 3 16M3 2v6h6m3-1v5l3 2',
  settings:
    'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M10 2l-.6 2.6L7 6 4.5 5.2l-2 3.6 2 1.9v2.6l-2 1.9 2 3.6L7 18l2.4 1.4L10 22h4l.6-2.6L17 18l2.5.8 2-3.6-2-1.9v-2.6l2-1.9-2-3.6L17 6l-2.4-1.4L14 2Z'
}

export function TiboIcon({ name }: { name: keyof typeof paths }): React.JSX.Element {
  return (
    <svg
      className={`tibo-icon tibo-icon-${name}`}
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
