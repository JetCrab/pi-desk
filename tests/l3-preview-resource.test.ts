import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import test from 'node:test'
import {
  readL3PreviewBytes,
  type L3Transfer
} from '../src/client/l3_modules/project-files/l3-preview-resource'

const file = {
  id: 'preview',
  clientId: 'page',
  url: '/preview',
  type: 'text/csv',
  size: 12000,
  modified: 0,
  release(): void {}
}

test('文件进度每 250ms 刷新，速度按秒取最近三秒增量，停传归零，结束停止采样', async (context) => {
  let now = 0
  context.mock.timers.enable({ apis: ['setInterval'] })
  context.mock.method(performance, 'now', () => now)
  let stream!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream = controller
    }
  })
  context.mock.method(globalThis, 'fetch', async () => new Response(body))
  const samples: L3Transfer[] = []
  const reading = readL3PreviewBytes(
    file,
    undefined,
    (response) => response.arrayBuffer(),
    (sample) => samples.push(sample)
  )
  for (const amount of [1000, 2000, 3000, 6000, 0, 0, 0]) {
    if (amount) stream.enqueue(new Uint8Array(amount))
    await setImmediate()
    for (let i = 0; i < 4; i++) {
      now += 250
      context.mock.timers.tick(250)
    }
  }
  assert.deepEqual(
    samples.slice(0, 4).map((s) => s.speed),
    [null, null, null, 1000]
  )
  assert.deepEqual(
    samples.filter((_, i) => i % 4 === 3).map((s) => s.speed),
    [1000, 1500, 2000, 11000 / 3, 3000, 2000, 0]
  )
  assert.equal(samples[6].speed, 1000)
  assert.equal(samples[6].loaded, 3000)
  stream.close()
  assert.equal((await reading).byteLength, 12000)
  const count = samples.length
  context.mock.timers.tick(5000)
  assert.equal(samples.length, count)
})

test('读取出错时释放进度计时器，不再更新视图', async (context) => {
  context.mock.timers.enable({ apis: ['setInterval'] })
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.error(new Error('传输中断'))
    }
  })
  context.mock.method(globalThis, 'fetch', async () => new Response(body))
  const progress = context.mock.fn()
  await assert.rejects(
    readL3PreviewBytes(file, undefined, (response) => response.blob(), progress),
    /传输中断/
  )
  context.mock.timers.tick(5000)
  assert.equal(progress.mock.callCount(), 0)
})
