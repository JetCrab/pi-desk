import { marked, type Token } from 'marked'
import type {
  L3ConversationDisplayMessage,
  L3ConversationTurn
} from '@client/l3_modules/conversation/l3-conversation-display'

export interface L2ChatFindHit {
  turnIndex: number
  message: L3ConversationDisplayMessage
  text: string
  start: number
  ordinal: number
}

function markdownText(tokens: Token[], separator = ''): string {
  return tokens
    .map((token): string => {
      switch (token.type) {
        case 'image':
        case 'html':
        case 'def':
          return ''
        case 'br':
          return '\n'
        case 'list':
          return markdownText(token.items, '\n')
        case 'table':
          return [token.header, ...token.rows]
            .flat()
            .map((cell) => markdownText(cell.tokens))
            .join('\n')
        default:
          if ('tokens' in token && token.tokens) return markdownText(token.tokens)
          return 'text' in token ? token.text : ''
      }
    })
    .join(separator)
}

export function chatFindPattern(query: string): RegExp {
  return new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu')
}

// Markdown 只在查找时解析，正文快照被替换或释放时缓存随之失效。
const renderedText = new WeakMap<L3ConversationDisplayMessage['summary'], string>()

function bodyText({ summary }: L3ConversationDisplayMessage): string {
  if (summary.type === 'user') return summary.text
  if (summary.type !== 'assistant') return ''
  const cached = renderedText.get(summary)
  if (cached !== undefined) return cached
  const text = markdownText(marked.lexer(summary.text), '\n')
  renderedText.set(summary, text)
  return text
}

export function createL2ChatFinder(
  query: string
): (turns: readonly L3ConversationTurn[]) => L2ChatFindHit[] {
  const pattern = chatFindPattern(query)
  // 流式更新只需重新匹配变化的轮次；切换关键词时释放上一次结果。
  const matches = new WeakMap<L3ConversationTurn, L2ChatFindHit[]>()
  return (turns) => {
    if (!query) return []
    return turns.flatMap((turn, turnIndex) => {
      const cached = matches.get(turn)
      if (cached) return cached
      const hits: L2ChatFindHit[] = []
      const append = (message: L3ConversationDisplayMessage): void => {
        const text = bodyText(message)
        let ordinal = 0
        for (const match of text.matchAll(pattern)) {
          hits.push({ turnIndex, message, text, start: match.index, ordinal: ordinal++ })
        }
      }
      if (turn.user) append(turn.user)
      for (const item of turn.processItems) {
        if (!item.hideAssistantText && item.message.summary.type === 'assistant')
          append(item.message)
      }
      if (turn.finalAssistant) append(turn.finalAssistant)
      matches.set(turn, hits)
      return hits
    })
  }
}
