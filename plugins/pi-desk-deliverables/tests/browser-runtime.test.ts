import assert from 'node:assert/strict'
import test from 'node:test'
import { deliverableLoadError, deliverableNames } from '../src/browser-runtime.js'
import { createThumbnailReader } from '../src/browser-thumbnail.js'

test('缺少缩略图能力时不请求大图；当前视图只保留有限的小图缓存', async () => {
  const source = { workId: 'work', sessionId: 'session', branchId: 'branch' }
  const { signal } = new AbortController()
  const legacy = {
    preview() {},
    async reveal() {},
    async readImage() {
      throw new Error('不应请求大图')
    }
  }
  assert.equal(createThumbnailReader(legacy, source, signal), undefined)
  let reads = 0
  const read = createThumbnailReader(
    {
      ...legacy,
      async readImageThumbnail(_source, path) {
        reads++
        return new Blob([path], { type: 'image/webp' })
      }
    },
    source,
    signal
  )
  assert.ok(read)
  const first = await read('first.png', signal)
  assert.equal(await read('first.png', signal), first)
  assert.equal(reads, 1)
  for (let i = 0; i < 48; i++) await read(`${i}.png`, signal)
  assert.notEqual(await read('first.png', signal), first)
})

test('不同目录下的同名交付物只补齐必要目录，重复记录不增加路径', () => {
  const paths = [
    'design/v2/web/index.html',
    'design/v1/web/index.html',
    'app/index.html',
    'index.html',
    '/index.html',
    'docs/说明',
    'docs/说明'
  ]
  const names = deliverableNames([
    { entryId: 'batch', items: paths.map((path) => ({ path, title: '预览' })) }
  ])
  assert.deepEqual(
    paths.map((path) => names.get(path)),
    [
      'v2/web/index.html',
      'v1/web/index.html',
      'app/index.html',
      'index.html',
      '/index.html',
      '说明',
      '说明'
    ]
  )
})

test('旧会话缺少方法时按错误码显示重载引导，不依赖错误文案', () => {
  for (const message of ['插件方法不存在', 'Plugin method not found']) {
    assert.deepEqual(deliverableLoadError(Object.assign(new Error(message), { code: 404 })), {
      kind: 'session-unavailable',
      message: '当前会话尚未加载会话文件插件'
    })
  }
})

test('断线、来源失效和其他错误保留真实原因，不误导为需要重载', () => {
  for (const [code, message] of [
    [409, '工作会话来源已变化'],
    [500, '插件方法执行失败'],
    [503, '连接已断开']
  ] as const) {
    assert.deepEqual(deliverableLoadError(Object.assign(new Error(message), { code })), {
      kind: 'error',
      message
    })
  }
  assert.deepEqual(deliverableLoadError(new Error('插件方法不存在')), {
    kind: 'error',
    message: '插件方法不存在'
  })
  assert.deepEqual(deliverableLoadError('读取失败'), { kind: 'error', message: '读取失败' })
})
