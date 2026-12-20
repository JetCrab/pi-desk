import { ServerIcon } from 'lucide-react'
import { cn } from '@client/l4_foundation/lib/l4-utils'

export function L2ModelProviderMark({
  provider,
  large = false
}: {
  provider: string
  large?: boolean
}): React.JSX.Element {
  const id = provider.toLowerCase()
  let mark: React.ReactNode = <ServerIcon className="size-full text-muted-foreground" />
  let surface = 'bg-muted'
  if (id === 'anthropic' || id === 'claude') {
    surface = 'bg-orange-500/10'
    mark = (
      <svg
        viewBox="0 0 40 40"
        fill="currentColor"
        className="size-full text-[#cf704d] dark:text-[#e78967]"
      >
        {Array.from({ length: 14 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${(i * 360) / 14 + 8} 20 20)`}
            d={`M18.2 21L${i % 3 === 0 ? 16.2 : 17.4} ${i % 4 === 0 ? 3 : 1.3}l${i % 2 === 0 ? 4.2 : 3.3} -.5L21.6 21Z`}
          />
        ))}
      </svg>
    )
  } else if (id === 'openai' || id === 'openai-codex') {
    mark = (
      <svg
        viewBox="0 0 40 40"
        className="size-full"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            transform={`rotate(${60 * i} 20 20)`}
            d="M14.25 23.3V11.9a8.6 8.6 0 0 1 16.3-3.8M14.25 16.7l9.9-5.7"
          />
        ))}
      </svg>
    )
  } else if (['google', 'google-vertex', 'google-gemini-cli', 'gemini'].includes(id)) {
    surface = 'bg-blue-500/10'
    mark = (
      <span className="block size-full bg-linear-to-tr from-blue-500 via-indigo-500 to-pink-400 [clip-path:polygon(50%_0,60%_27%,73%_40%,100%_50%,73%_60%,60%_73%,50%_100%,40%_73%,27%_60%,0_50%,27%_40%,40%_27%)]" />
    )
  } else if (id === 'mistral' || id === 'mistral ai') {
    surface = 'bg-orange-500/10'
    mark = (
      <svg viewBox="0 0 35 30" className="size-full">
        {['0100010', '0110110', '0101010', '0100010', '1100011'].map((row, y) => (
          <g key={y} fill={['#f9c642', '#f8a134', '#f07a27', '#eb5221', '#da3425'][y]}>
            {Array.from(row, (bit, x) =>
              bit === '1' ? <rect key={x} x={x * 5} y={y * 5 + 2} width={5} height={5} /> : null
            )}
          </g>
        ))}
      </svg>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center text-foreground',
        large
          ? ['size-10 rounded-xl p-2 @[30rem]/model-detail:size-12', surface]
          : 'size-[1.1875rem]'
      )}
    >
      {mark}
    </span>
  )
}
