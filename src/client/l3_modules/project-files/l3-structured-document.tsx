import { useMemo, useState } from 'react'
import { Button } from '@client/l4_foundation/ui/shadcn/button'
import { useTranslation } from 'react-i18next'
import { JsonView } from 'react-json-view-lite'
import 'react-json-view-lite/dist/index.css'
import { parse } from 'yaml'

function xmlValue(element: Element): object {
  const attributes = Object.fromEntries(
    Array.from(element.attributes, (a) => [`@${a.name}`, a.value])
  )
  const nodes = Array.from(element.childNodes)
    .map((node) => (node instanceof Element ? xmlValue(node) : node.textContent?.trim()))
    .filter(Boolean)
  return { [element.tagName]: element.attributes.length ? [attributes, ...nodes] : nodes }
}

function structured(path: string, content: string): unknown {
  if (/\.ya?ml$/i.test(path)) return parse(content, { maxAliasCount: 50 })
  if (/\.jsonl$/i.test(path))
    return content
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((s) => JSON.parse(s))
  if (/\.xml$/i.test(path)) {
    const doc = new DOMParser().parseFromString(content, 'application/xml')
    if (doc.querySelector('parsererror')) return null
    return xmlValue(doc.documentElement)
  }
  return JSON.parse(content)
}

export default function L3StructuredDocument({
  path,
  content
}: {
  path: string
  content: string
}): React.JSX.Element {
  const { t } = useTranslation('projectFiles')
  const [visible, setVisible] = useState(100)
  const data = useMemo(() => {
    try {
      return structured(path, content)
    } catch {
      return null
    }
  }, [path, content])
  return (
    <div className="size-full overflow-auto bg-white p-4 font-mono text-sm leading-relaxed text-neutral-900">
      {data && typeof data === 'object' ? (
        <>
          <JsonView
            data={Array.isArray(data) ? data.slice(0, visible) : data}
            shouldExpandNode={(level) => level < 2}
          />
          {Array.isArray(data) && visible < data.length ? (
            <Button variant="outline" className="mt-3" onClick={() => setVisible(visible + 100)}>
              {t('showMore', { visible, total: data.length })}
            </Button>
          ) : null}
        </>
      ) : (
        <div role="status">{t('previewUnavailable')}</div>
      )}
    </div>
  )
}
