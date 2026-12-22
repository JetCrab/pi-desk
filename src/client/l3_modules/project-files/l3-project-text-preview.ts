export function getL3ProjectTextPreviewKind(
  path: string
): 'markdown' | 'html' | 'structure' | null {
  if (/\.(?:jsonl?|ya?ml|xml)$/i.test(path)) return 'structure'
  if (/\.(md|markdown)$/i.test(path)) return 'markdown'
  if (/\.html?$/i.test(path)) return 'html'
  return null
}
