import { useId } from 'react'

export function L4BrandIcon({
  size = 40,
  imprint = false,
  className
}: {
  size?: number
  imprint?: boolean
  className?: string
}): React.JSX.Element {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden="true">
      {imprint && (
        <defs>
          <linearGradient id={`${id}-top`} x2="45%" y2="100%">
            <stop className="[stop-color:#e3e3e3] dark:[stop-color:#3a3a3a]" />
            <stop offset="1" className="[stop-color:#f0f0f0] dark:[stop-color:#282828]" />
          </linearGradient>
          <linearGradient id={`${id}-side`} x2="45%" y2="100%">
            <stop className="[stop-color:#f6f6f6] dark:[stop-color:#242424]" />
            <stop offset="1" className="[stop-color:#eaeaea] dark:[stop-color:#303030]" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M15 38 60 12 105 38 60 64 37.5 51V111L15 98Z"
        fill={imprint ? `url(#${id}-top)` : 'currentColor'}
      />
      <path
        d="M60 64 105 38V64L60 90Z"
        fill={imprint ? `url(#${id}-side)` : undefined}
        className={imprint ? undefined : 'fill-[#858583] dark:fill-[#9a9a98]'}
      />
    </svg>
  )
}
