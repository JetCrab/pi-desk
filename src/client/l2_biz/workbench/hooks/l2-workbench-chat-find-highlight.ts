import { useLayoutEffect } from 'react'
import { useStickToBottomContext } from 'use-stick-to-bottom'
import { chatFindPattern } from '../l2-workbench-chat-find'

const RESULTS = 'pi-desk-chat-matches'
const CURRENT = 'pi-desk-chat-current'

export interface L2ChatFindTarget {
  identity: string
  ordinal: number
}

// 在实际正文上重新匹配，Markdown 标记、链接地址和代码高亮节点均不占用原文偏移。
function rangesInBody(body: HTMLElement, pattern: RegExp): Range[] {
  const nodes: Text[] = []
  let text = ''
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (
      node.parentElement?.closest(
        'button, [aria-hidden="true"], [data-streamdown="code-block-header"]'
      )
    )
      continue
    nodes.push(node)
    text += node.data
  }
  let nodeIndex = 0
  let offset = 0
  const locate = (at: number): [Text, number] => {
    while (nodeIndex + 1 < nodes.length && offset + nodes[nodeIndex]!.length <= at) {
      offset += nodes[nodeIndex++]!.length
    }
    return [nodes[nodeIndex]!, at - offset]
  }
  const ranges: Range[] = []
  for (const match of text.matchAll(pattern)) {
    const range = new Range()
    range.setStart(...locate(match.index))
    const [end, index] = locate(match.index + match[0].length - 1)
    range.setEnd(end, index + 1)
    ranges.push(range)
  }
  return ranges
}

export function useL2ChatFindHighlight(query: string, target: L2ChatFindTarget | null): void {
  const { scrollRef, state, stopScroll } = useStickToBottomContext()
  useLayoutEffect(() => {
    const root = scrollRef.current
    if (!root || !query || !target) return
    const pattern = chatFindPattern(query)
    let current: Range | undefined
    let positioning = true
    const release = (): void => {
      positioning = false
    }
    const position = (): void => {
      if (!current || !positioning) return
      const rect = current.getBoundingClientRect()
      if (!rect.height) return
      const top = root.getBoundingClientRect().top
      const delta = rect.top - top - root.clientHeight * 0.35
      if (Math.abs(delta) > 1) {
        stopScroll()
        state.scrollTop += delta
      }
      const overflow = current.startContainer.parentElement?.closest<HTMLElement>(
        'pre, [data-streamdown="code-block-body"]'
      )
      if (overflow && overflow.scrollWidth > overflow.clientWidth) {
        const left = rect.left - overflow.getBoundingClientRect().left
        if (left < 0 || left + rect.width > overflow.clientWidth) overflow.scrollLeft += left - 12
      }
    }
    const highlight = (): void => {
      const others: Range[] = []
      current = undefined
      for (const body of root.querySelectorAll<HTMLElement>('[data-chat-find-body]')) {
        const ranges = rangesInBody(body, pattern)
        if (body.dataset.chatFindBody === target.identity)
          current = ranges.splice(target.ordinal, 1)[0]
        for (const range of ranges) others.push(range)
      }
      if (CSS.highlights) {
        const matches = new Highlight()
        for (const range of others) matches.add(range)
        CSS.highlights.set(RESULTS, matches)
        CSS.highlights.set(CURRENT, current ? new Highlight(current) : new Highlight())
      }
      position()
    }
    // 过程组、流式 Markdown 和着色代码可能在本次提交后才挂载或替换文本节点。
    const mutations = new MutationObserver(highlight)
    mutations.observe(root, { subtree: true, childList: true, characterData: true })
    const resize = new ResizeObserver(position)
    resize.observe(root)
    if (root.firstElementChild) resize.observe(root.firstElementChild)
    const events = ['wheel', 'pointerdown', 'touchstart', 'keydown'] as const
    for (const type of events) root.addEventListener(type, release, { passive: true })
    highlight()
    return () => {
      mutations.disconnect()
      resize.disconnect()
      for (const type of events) root.removeEventListener(type, release)
      CSS.highlights?.delete(RESULTS)
      CSS.highlights?.delete(CURRENT)
    }
  }, [query, scrollRef, state, stopScroll, target])
}
