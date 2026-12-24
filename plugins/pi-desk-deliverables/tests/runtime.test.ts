import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import type { ExtensionAPI, ExtensionContext, SessionEntry } from '@earendil-works/pi-coding-agent'
import {
  SESSION_PLUGIN_METHOD_EVENT,
  SESSION_PLUGIN_PUSH_EVENT,
  type SessionPluginMethodEvent,
  type SessionPluginPushEvent,
  type PluginJsonObject
} from '@jetcrab/pi-desk-sdk/session'
import extension from '../src/index.js'
import {
  parseDeliverableBatch,
  publishDeliverablePush,
  subscribeDeliverablePush,
  uniqueReferences
} from '../src/browser-runtime.js'
import type { DeliverableListResult } from '../src/contract.js'

function message(id: string, role: string, text: string): SessionEntry {
  return {
    type: 'message',
    id,
    message: {
      role,
      content: [
        { type: 'text', text },
        { type: 'thinking', thinking: '[忽略](secret.md)' }
      ]
    }
  } as unknown as SessionEntry
}

function legacy(id: string): SessionEntry {
  return {
    type: 'message',
    id,
    message: {
      role: 'toolResult',
      toolName: 'deliverable',
      isError: false,
      details: { items: [{ path: 'old.png', title: '旧图片' }] }
    }
  } as unknown as SessionEntry
}

test('当前分支从回复自动提取文件和目录；分页、实时追加、切换分支保留历史兼容性', async (t) => {
  const root = resolve('temp/tests/deliverables', `session-files-${process.pid}`)
  const cwd = join(root, 'project')
  const external = join(root, '外部 图.png')
  await mkdir(join(cwd, 'src'), { recursive: true })
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const path of [
    external,
    join(cwd, 'src', 'entry.ts'),
    join(cwd, 'secret.md'),
    join(cwd, 'guide.md')
  ])
    await writeFile(path, 'fixture')
  const branch = [
    legacy('old'),
    message('user', 'user', '[不收集](secret.md)'),
    message(
      'a',
      'assistant',
      [
        '![截图](<' + external.split(sep).join('/') + '>)',
        '[说明文档][doc]\n\n[doc]: ./guide.md',
        '`src/entry.ts:12:3` 和 [源代码](./src/entry.ts#L14-L16)',
        '[`secret.md`](https://example.com) 和 `npm run dev` 和 `missing.ts`',
        '```md\n[忽略](secret.md)\n```'
      ].join('\n\n')
    )
  ]
  const context = {
    cwd,
    sessionManager: {
      getBranch: () => branch,
      getEntry: (id: string) => branch.find((e) => e.id === id)
    }
  } as unknown as ExtensionContext
  const handlers = new Map<string, (event: unknown, ctx: ExtensionContext) => unknown>()
  const pushes: SessionPluginPushEvent[] = []
  const methods: SessionPluginMethodEvent[] = []
  extension({
    registerTool() {
      assert.fail('不注册工具')
    },
    on(name: string, handler: (event: unknown, ctx: ExtensionContext) => unknown) {
      handlers.set(name, handler)
    },
    events: {
      emit(channel: string, payload: unknown) {
        if (channel === SESSION_PLUGIN_METHOD_EVENT)
          methods.push(payload as SessionPluginMethodEvent)
        if (channel === SESSION_PLUGIN_PUSH_EVENT) pushes.push(payload as SessionPluginPushEvent)
      }
    }
  } as unknown as ExtensionAPI)
  await handlers.get('session_start')!({}, context)
  const method = methods.find((e) => e.type === 'register')?.registration
  assert.ok(method)
  const list = async (input: PluginJsonObject = {}): Promise<DeliverableListResult> =>
    (await method.execute(input, {
      source: { workId: 'work', sessionId: 'session', branchId: 'branch' },
      extensionContext: context
    })) as unknown as DeliverableListResult
  const first = await list({ limit: 1 })
  assert.deepEqual(first, {
    deliveries: [
      {
        entryId: 'a',
        items: [
          { path: external.split(sep).join('/'), title: '截图', kind: 'file' },
          { path: 'guide.md', title: '说明文档', kind: 'file' },
          { path: 'src/entry.ts', title: '源代码', kind: 'file' }
        ]
      }
    ],
    hasMore: true
  })
  assert.deepEqual(await list({ beforeEntryId: 'a' }), {
    deliveries: [{ entryId: 'old', items: [{ path: 'old.png', title: '旧图片' }] }],
    hasMore: false
  })
  assert.equal(pushes.length, 0)
  branch.push(
    message(
      'b',
      'assistant',
      '[源码目录](./src/) 和 `' + pathToFileURL(join(cwd, 'src', 'entry.ts')).href + '#L33`'
    )
  )
  await handlers.get('turn_end')!({ messageEntryId: 'b' }, context)
  await handlers.get('turn_end')!({ messageEntryId: 'b' }, context)
  const recent = await list()
  assert.equal(pushes.length, 1)
  assert.deepEqual(pushes[0], {
    pluginName: 'deliverables',
    event: 'added',
    data: recent.deliveries[0]
  })
  assert.deepEqual(
    recent.deliveries[0]?.items.map((i) => [i.path, i.kind]),
    [
      ['src', 'directory'],
      ['src/entry.ts', 'file']
    ]
  )
  assert.equal(recent.deliveries[1]?.items.length, 2)
  assert.equal((await list({ beforeEntryId: 'b' })).deliveries[0]?.items.length, 2)
  assert.deepEqual(
    uniqueReferences([recent.deliveries[0]!, ...first.deliveries]),
    recent.deliveries.slice(0, 2)
  )
  branch.splice(0, branch.length, legacy('other'))
  await handlers.get('session_tree')!({}, context)
  assert.deepEqual(
    (await list()).deliveries.map((d) => d.entryId),
    ['other']
  )
  await assert.rejects(list({ beforeEntryId: 'b' }), /不属于当前会话分支/)
  await assert.rejects(list({ limit: 0 }), /limit/)
  assert.equal(pushes.length, 1)
  await handlers.get('session_shutdown')!({}, context)
  assert.deepEqual(await list(), { deliveries: [], hasMore: false })
})

test('浏览器列表与推送保留目录类型并兼容旧文件记录', () => {
  const batch: PluginJsonObject = {
    entryId: 'delivery-browser',
    items: [
      { path: 'legacy.png', title: '旧图片' },
      { path: 'report.png', title: '目录', kind: 'directory' },
      { path: 'report.html', title: '页面', kind: 'file' }
    ]
  }
  assert.deepEqual(parseDeliverableBatch(batch), batch)
  assert.equal(
    parseDeliverableBatch({ ...batch, items: [{ path: '.', title: '错误类型', kind: 'unknown' }] }),
    null
  )
  const source = { workId: 'work-1', sessionId: 'session-1', branchId: 'v1:main' }
  const received: unknown[] = []
  const unsubscribe = subscribeDeliverablePush((event) => received.push(event))
  try {
    assert.deepEqual(
      publishDeliverablePush({
        pluginName: 'deliverables',
        target: { scope: 'session', source },
        event: 'added',
        data: batch
      }),
      batch
    )
    assert.deepEqual(received, [{ source, delivery: batch }])
  } finally {
    unsubscribe()
  }
})
