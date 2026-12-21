import 'server-only'

import { randomUUID } from 'node:crypto'
import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { SessionHeader, SessionManager } from '@earendil-works/pi-coding-agent'

/** Materialize SDK-generated session state, then let SessionManager reopen it authoritatively. */
export function materializeL4PiSessionFile(sessionManager: SessionManager): string {
  const sessionFile = sessionManager.getSessionFile()
  if (!sessionFile) throw new Error('Persisted Pi session is missing a session file')
  if (existsSync(sessionFile)) return sessionFile

  const header = sessionManager.getHeader()
  if (!header || header.id !== sessionManager.getSessionId()) {
    throw new Error(`Pi session ${sessionManager.getSessionId()} has an invalid header`)
  }

  mkdirSync(dirname(sessionFile), { recursive: true })
  const content = `${[header, ...sessionManager.getEntries()]
    .map((entry) => JSON.stringify(entry))
    .join('\n')}\n`
  const temporaryFile = `${sessionFile}.${randomUUID()}.tmp`

  try {
    writeFileSync(temporaryFile, content, { encoding: 'utf8', flag: 'wx' })
    try {
      linkSync(temporaryFile, sessionFile)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  } finally {
    if (existsSync(temporaryFile)) unlinkSync(temporaryFile)
  }

  if (!existsSync(sessionFile)) {
    throw new Error(`Failed to materialize Pi session: ${sessionManager.getSessionId()}`)
  }
  return sessionFile
}

const SESSION_METADATA_TYPES = new Set([
  'session_info',
  'model_change',
  'thinking_level_change',
  'custom',
  'label',
  'usage'
])

export function removeEmptyL4PiSessionFile(sessionManager: SessionManager): boolean {
  const sessionFile = sessionManager.getSessionFile()
  if (!sessionFile) return false
  // 当前分支可能为空，但同一文件的其他分支仍有消息。
  if (sessionManager.getEntries().some((entry) => !SESSION_METADATA_TYPES.has(entry.type))) {
    return false
  }

  // 只复核疑似空文件，避免删除其他进程替换或追加过消息的 JSONL。
  const [first, ...lines] = readFileSync(sessionFile, 'utf8').trim().split('\n')
  const header: SessionHeader = JSON.parse(first!)
  if (
    header.type !== 'session' ||
    header.id !== sessionManager.getSessionId() ||
    header.cwd !== sessionManager.getCwd() ||
    lines.some((line) => !SESSION_METADATA_TYPES.has(JSON.parse(line).type))
  ) {
    return false
  }
  unlinkSync(sessionFile)
  return true
}
