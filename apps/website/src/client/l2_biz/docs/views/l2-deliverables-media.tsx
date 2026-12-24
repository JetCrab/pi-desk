'use client'

import dynamic from 'next/dynamic'

const DeliverablesAnimation = dynamic(
  () => import('./l2-deliverables-demo').then((module) => module.DeliverablesAnimation),
  { ssr: false }
)

export function DeliverablesUsage(): React.JSX.Element {
  return <DeliverablesAnimation />
}
