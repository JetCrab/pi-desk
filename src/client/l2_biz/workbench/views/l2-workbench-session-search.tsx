'use client'

import type { ReactNode } from 'react'

export function highlightL2WorkbenchSessionSearchText(
  text: string,
  query: string,
  markClassName = 'bg-accent text-accent-foreground'
): ReactNode {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  if (!normalizedQuery) return text
  const normalizedText = text.toLocaleLowerCase()
  const parts: ReactNode[] = []
  let cursor = 0
  let matchIndex = normalizedText.indexOf(normalizedQuery)
  while (matchIndex >= 0) {
    if (matchIndex > cursor) parts.push(text.slice(cursor, matchIndex))
    const matchEnd = matchIndex + normalizedQuery.length
    parts.push(
      <mark key={`${matchIndex}-${matchEnd}`} className={`rounded-sm px-px ${markClassName}`}>
        {text.slice(matchIndex, matchEnd)}
      </mark>
    )
    cursor = matchEnd
    matchIndex = normalizedText.indexOf(normalizedQuery, cursor)
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts.length ? parts : text
}
