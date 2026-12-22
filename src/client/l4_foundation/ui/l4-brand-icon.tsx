import { useId } from 'react'
import styles from './l4-brand-icon.module.css'

const topPath = 'M15 38 60 12 105 38 60 64 37.5 51V111L15 98Z'
const sidePath = 'M60 64 105 38V64L60 90Z'

export function L4BrandIcon({
  size = 40,
  variant = 'default',
  className
}: {
  size?: number
  variant?: 'default' | 'imprint' | 'shimmer'
  className?: string
}): React.JSX.Element {
  const id = useId()
  const imprint = variant !== 'default'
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
      <path d={topPath} fill={imprint ? `url(#${id}-top)` : 'currentColor'} />
      <path
        d={sidePath}
        fill={imprint ? `url(#${id}-side)` : undefined}
        className={imprint ? undefined : 'fill-[#858583] dark:fill-[#9a9a98]'}
      />
      {variant === 'shimmer' && (
        <g fill={`url(#${id}-light)`}>
          <defs>
            <linearGradient id={`${id}-light`}>
              <stop stopOpacity="0" />
              <stop offset=".19" stopOpacity=".055" />
              <stop offset=".33" stopOpacity="0" />
              <stop offset=".33" stopColor="white" stopOpacity="0" />
              <stop
                offset=".52"
                stopColor="white"
                className="[stop-opacity:0.82] dark:[stop-opacity:0.15]"
              />
              <stop offset=".78" stopColor="white" stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${id}-top-clip`}>
              <path d={topPath} />
            </clipPath>
            <clipPath id={`${id}-side-clip`}>
              <path d={sidePath} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${id}-top-clip)`}>
            <g className={styles.shimmer}>
              <rect width="86" height="120" transform="skewX(-18)" />
            </g>
          </g>
          <g clipPath={`url(#${id}-side-clip)`}>
            <g className={styles.shimmer}>
              <rect x="-30" width="68" height="120" transform="skewX(12)" />
            </g>
          </g>
        </g>
      )}
    </svg>
  )
}
