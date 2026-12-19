import 'server-only'

import { getL4PiDeskDataDir } from '@server/l4_foundation/pi/l4-pi-desk-data-dir'

import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import {
  L4LoginRecordSchema,
  type L4LoginRecord,
  L4LoginSourceSchema,
  type L4LoginSource
} from '@common/l4_foundation/l4-login-activity'
import { bindConfigStore, readConfigSection } from '@jetcrab/pi-desk-sdk/config'
import { resolveL4LoginIp } from './l4-login-source'

const LOGIN_RECORD_FILE_NAME = 'login-records.json'
const LOGIN_SOURCE_SECTION = 'login-source'
const LOGIN_RECORD_LIMIT = 100

const L4LoginRecordsSchema = z.array(
  L4LoginRecordSchema.extend({
    result: L4LoginRecordSchema.shape.result.default('success'),
    ip: L4LoginRecordSchema.shape.ip.default(null)
  })
)

export function readL4LoginSource(): L4LoginSource {
  const value = readConfigSection('pi-desk', LOGIN_SOURCE_SECTION)
  return Object.keys(value).length ? L4LoginSourceSchema.parse(value) : { mode: 'connection' }
}

export async function writeL4LoginSource(value: L4LoginSource): Promise<void> {
  await bindConfigStore('pi-desk', LOGIN_SOURCE_SECTION).set(value)
}

function storePath(): string {
  return join(getL4PiDeskDataDir(), LOGIN_RECORD_FILE_NAME)
}

function readRecords(path: string): L4LoginRecord[] {
  if (!existsSync(path)) return []

  const content = readFileSync(path, 'utf8')
  try {
    return L4LoginRecordsSchema.parse(JSON.parse(content) as unknown)
  } catch (error) {
    console.warn('[Pi Desk][LoginRecordStore] 登录记录文件无效，将重新创建', {
      errorName: error instanceof Error ? error.name : 'UnknownError'
    })
    return []
  }
}

export function readL4LoginRecords(): L4LoginRecord[] {
  return readRecords(storePath())
    .reverse()
    .sort((a, b) => b.loggedInAt - a.loggedInAt)
}

export async function appendL4LoginRecord(
  result: L4LoginRecord['result'],
  loggedInAt: number
): Promise<void> {
  const path = storePath()
  const record = { loggedInAt, result, ip: resolveL4LoginIp(readL4LoginSource()) }
  for (let attempt = 0; ; attempt++) {
    try {
      appendRecord(path, record)
      return
    } catch (error) {
      const cause = error as NodeJS.ErrnoException
      if (
        process.platform !== 'win32' ||
        attempt >= 4 ||
        cause.syscall !== 'rename' ||
        !['EPERM', 'EACCES', 'EBUSY'].includes(cause.code ?? '')
      )
        throw error
      // Windows 上临时占用会阻止替换；等待期间可有其他登录，必须重新读取最新记录。
      await delay(20 * (attempt + 1))
    }
  }
}

function appendRecord(path: string, record: L4LoginRecord): void {
  const records = [...readRecords(path), record].sort((a, b) => a.loggedInAt - b.loggedInAt)
  if (records.filter((item) => item.result === record.result).length > LOGIN_RECORD_LIMIT) {
    records.splice(
      records.findIndex((item) => item.result === record.result),
      1
    )
  }
  mkdirSync(dirname(path), { recursive: true })

  const temporaryPath = `${path}.${process.pid}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporaryPath, `${JSON.stringify(records)}\n`, { mode: 0o600 })
    renameSync(temporaryPath, path)
  } finally {
    if (existsSync(temporaryPath)) unlinkSync(temporaryPath)
  }
}
