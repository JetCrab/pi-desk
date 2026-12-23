import { getNodePath, parseTree, type Node, type ParseError } from 'jsonc-parser'

export interface JsonField {
  node: Node
  name: string
  depth: number
  expanded?: boolean
}

export function parseJsonDocument(content: string): Node | undefined {
  const errors: ParseError[] = []
  try {
    const root = parseTree(content, errors, { disallowComments: true })
    return errors.length ? undefined : root
  } catch {
    // 深度超出解析器调用栈时，仍可切换到源码。
    return undefined
  }
}

export function jsonPath(node: Node): string {
  return (
    '$' +
    getNodePath(node)
      .map((key) => {
        if (typeof key === 'number') return `[${key}]`
        return /^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`
      })
      .join('')
  )
}

export function jsonValue(content: string, node: Node): string {
  return content.slice(node.offset, node.offset + node.length)
}

function field(entry: Node, index: number, depth: number): JsonField {
  if (entry.type !== 'property') return { node: entry, name: `[${index}]`, depth }
  const [key, node] = entry.children!
  return { node, name: key.value || '""', depth }
}

export function searchJson(root: Node, content: string, query: string): Node[] {
  if (!query) return []
  const matches: Node[] = []
  function visit({ node, name }: JsonField): void {
    if (
      name.toLowerCase().includes(query) ||
      (!node.children && jsonValue(content, node).toLowerCase().includes(query))
    ) {
      matches.push(node)
    }
    node.children?.forEach((entry, index) => visit(field(entry, index, 0)))
  }
  if (root.children?.length) root.children.forEach((entry, index) => visit(field(entry, index, 0)))
  else visit({ node: root, name: '$', depth: 0 })
  return matches
}

export function visibleJsonFields(
  root: Node,
  depth: number,
  overrides: Map<Node, boolean>,
  limit: number,
  target?: Node
): { rows: JsonField[]; more: boolean } {
  const rows: JsonField[] = []
  if (!root.children?.length) return { rows: [{ node: root, name: '$', depth: 0 }], more: false }
  // 搜索命中很靠后的数组项时，仅补出它所在的分支，不挂载之前的所有行。
  const branch = new Map<Node, Node>()
  for (let node = target; node?.parent; node = node.parent) branch.set(node.parent, node)
  let more = false
  function append(parent: Node, level: number): void {
    const entries = parent.children!
    for (let i = 0; i < entries.length; i++) {
      if (rows.length >= limit) {
        more = true
        const child = branch.get(parent)
        if (!child) break
        const index = entries.indexOf(child, i)
        if (index === -1) break
        i = index
      }
      const row = field(entries[i], i, level)
      rows.push(row)
      if (row.node.children?.length) {
        row.expanded = branch.has(row.node) || (overrides.get(row.node) ?? level < depth)
        if (row.expanded) append(row.node, level + 1)
      }
    }
  }
  append(root, 0)
  return { rows, more }
}
