import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import {
  clearL4PiPluginCodeCache,
  loadL4PiDeskPluginEntry
} from '../src/server/l4_foundation/pi/l4-pi-plugin-module-loader.ts'

const runRoot = resolve(
  'temp',
  'tests',
  'l4-pi-plugin-module-loader',
  `hot-update-${Date.now()}-${process.pid}`
)
const packageRoot = join(runRoot, 'package')
const entryPath = join(packageRoot, 'entry.mjs')
const helperPath = join(packageRoot, 'helper.cjs')
const tlaEntryPath = join(packageRoot, 'top-level-await.mjs')

async function writeVersion(version) {
  await writeFile(helperPath, `module.exports = { version: '${version}' }\n`, 'utf8')
  await writeFile(
    entryPath,
    `import helper from './helper.cjs'\nexport default {\n  name: 'cache-fixture',\n  async setup(plugin) {\n    await Promise.resolve()\n    plugin.registerMethod('version', async () => ({ entryVersion: '${version}', helperVersion: helper.version }))\n  }\n}\n`,
    'utf8'
  )
}

test.after(async () => {
  clearL4PiPluginCodeCache()
  await rm(runRoot, { recursive: true, force: true })
})

test('复用代码缓存但为每次加载分别创建模块顶层和工厂状态', async () => {
  const root = join(runRoot, 'isolated-modules')
  const entry = join(root, 'entry.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(
    join(root, 'helper.mjs'),
    'let count = 0\nexport function next() { return ++count }\n',
    'utf8'
  )
  await writeFile(
    entry,
    `import { next } from './helper.mjs'
let count = 0
export default function () {
  let factoryCount = 0
  return () => ({ module: ++count, helper: next(), factory: ++factoryCount })
}
`,
    'utf8'
  )
  const [first, second] = await Promise.all([
    loadL4PiDeskPluginEntry(entry, root),
    loadL4PiDeskPluginEntry(entry, root)
  ])
  const readFirst = first.default()
  const readSecond = second.default()
  assert.deepEqual(readFirst(), { module: 1, helper: 1, factory: 1 })
  assert.deepEqual(readFirst(), { module: 2, helper: 2, factory: 2 })
  assert.deepEqual(readSecond(), { module: 1, helper: 1, factory: 1 })
})

test('新加载读取入口及相对依赖的新代码而不替换旧模块', async () => {
  const root = join(runRoot, 'explicit-invalidation')
  const entry = join(root, 'entry.mjs')
  const helper = join(root, 'helper.mjs')
  await mkdir(root, { recursive: true })
  const update = async (version) => {
    await writeFile(helper, `export const version = '${version}'\n`, 'utf8')
    await writeFile(
      entry,
      `import { version } from './helper.mjs'\nexport default () => ({ entry: '${version}', helper: version })\n`,
      'utf8'
    )
  }
  await update('v1')
  const first = await loadL4PiDeskPluginEntry(entry, root)
  assert.deepEqual(first.default(), { entry: 'v1', helper: 'v1' })
  await update('v2')
  const second = await loadL4PiDeskPluginEntry(entry, root)
  assert.deepEqual(second.default(), { entry: 'v2', helper: 'v2' })
  await writeFile(helper, `export const version = 'v3'\n`, 'utf8')
  const dependencyChanged = await loadL4PiDeskPluginEntry(entry, root)
  assert.deepEqual(dependencyChanged.default(), { entry: 'v2', helper: 'v3' })
  clearL4PiPluginCodeCache()
  const refreshed = await loadL4PiDeskPluginEntry(entry, root)
  assert.deepEqual(refreshed.default(), { entry: 'v2', helper: 'v3' })
  assert.deepEqual(first.default(), { entry: 'v1', helper: 'v1' })
  assert.deepEqual(second.default(), { entry: 'v2', helper: 'v2' })
})

test('热加载仅重新转译变化的文件，编译异常退回 Jiti，其他入口失败不清空缓存', async (context) => {
  let swc
  try {
    swc = createRequire(import.meta.url)('@swc/core')
  } catch {
    return context.skip('宿主没有安装可选 SWC 绑定')
  }
  const root = join(runRoot, 'content-cache')
  const entry = join(root, 'entry.mjs')
  const helper = join(root, 'value.js')
  const bad = join(root, 'bad.mjs')
  const compiled = []
  const transform = swc.transformSync
  context.mock.method(swc, 'transformSync', (source, options) => {
    compiled.push(options.filename)
    if (source.includes('fallback-value')) throw new Error('fixture compiler failure')
    return transform(source, options)
  })
  await mkdir(root, { recursive: true })
  await writeFile(
    entry,
    `import {value} from './value.js'; export default await Promise.resolve(() => value)`
  )
  await writeFile(helper, `export const value = 'first'`)
  const a = await loadL4PiDeskPluginEntry(entry)
  assert.deepEqual(compiled, [entry, helper])
  await writeFile(bad, `throw new Error('evaluation rejected'); export default 0`)
  await assert.rejects(loadL4PiDeskPluginEntry(bad), /evaluation rejected/)
  compiled.length = 0
  const b = await loadL4PiDeskPluginEntry(entry)
  assert.notEqual(a.default, b.default)
  assert.deepEqual(compiled, [])
  await writeFile(helper, `export const value = 'other'`)
  assert.equal((await loadL4PiDeskPluginEntry(entry)).default(), 'other')
  assert.deepEqual(compiled, [helper])
  await writeFile(helper, `export const value = await Promise.resolve('fallback-value')`)
  assert.equal((await loadL4PiDeskPluginEntry(entry)).default(), 'fallback-value')
  assert.equal(a.default(), 'first')
})

test('仅共享宿主同路径的基础库，插件自己的同名 ESM 仍隔离并可更新', async () => {
  const root = join(runRoot, 'shared-dependencies')
  const entry = join(root, 'entry.js')
  await mkdir(root, { recursive: true })
  await writeFile(
    entry,
    `import { z } from 'zod'; import {parse} from 'yaml'; export default { z, parse }`
  )
  const shared = (await loadL4PiDeskPluginEntry(entry)).default
  assert.equal(shared.z, (await import('zod')).z)
  assert.equal(shared.parse, (await import('yaml')).parse)
  const dep = join(root, 'node_modules/zod')
  await mkdir(dep, { recursive: true })
  await writeFile(
    join(dep, 'package.json'),
    JSON.stringify({ name: 'zod', type: 'module', exports: './index.js' })
  )
  await writeFile(join(dep, 'index.js'), 'let n = 0; export const z = () => ++n')
  const first = (await loadL4PiDeskPluginEntry(entry)).default
  const second = (await loadL4PiDeskPluginEntry(entry)).default
  assert.deepEqual([first.z(), second.z()], [1, 1])
  await writeFile(join(dep, 'index.js'), 'let n = 10; export const z = () => ++n')
  assert.equal((await loadL4PiDeskPluginEntry(entry)).default.z(), 11)
  assert.equal(first.z(), 2)
})

test('嵌套动态导入保持 CommonJS 默认值、原文件 URL 和源码里的普通字符串', async () => {
  const root = join(runRoot, 'dynamic-interop')
  const entry = join(root, 'entry.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'helper.cjs'), `module.exports = { value: 22 }`)
  await writeFile(join(root, 'number.cjs'), 'module.exports = 42')
  await writeFile(
    entry,
    `
    const m = await import(import.meta.resolve('./helper.cjs'))
    const value = (await import('./number.cjs')).default
    export default [import.meta.url, m.default.value, m.value, value, "require('foo') import('bar') import.meta.url"]
  `
  )
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default, [
    pathToFileURL(entry).href,
    22,
    22,
    42,
    "require('foo') import('bar') import.meta.url"
  ])
})

test('相对路径保留 TS 扩展名替换及同一模块的实时绑定', async () => {
  const root = join(runRoot, 'live-imports')
  const entry = join(root, 'entry.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'value.ts'), `export const value: number = 1`)
  await writeFile(
    join(root, 'counter.js'),
    `import { value } from './value.js'; export let n = value; export function next() { n++ }`
  )
  await writeFile(
    entry,
    `
    import {n} from './counter.js'
    import {next} from './counter.js'
    next()
    export default [n, (await import('./counter.js')).n]
  `
  )
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default, [2, 2])
})

test('异步求值报错不回退重跑模块副作用', async () => {
  const entry = join(runRoot, 'once.mjs')
  const key = `__once${process.pid}`
  try {
    await mkdir(runRoot, { recursive: true })
    await writeFile(
      entry,
      `globalThis.${key} = (globalThis.${key} ?? 0) + 1; await Promise.reject(new Error('once')); export default 1`
    )
    await assert.rejects(loadL4PiDeskPluginEntry(entry), /once/)
    assert.equal(globalThis[key], 1)
  } finally {
    delete globalThis[key]
  }
})

test('导入失败不保留坏源码，修复后可以再次加载', async () => {
  const root = join(runRoot, 'failed-import')
  const entry = join(root, 'entry.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(entry, 'export default (\n', 'utf8')
  await assert.rejects(loadL4PiDeskPluginEntry(entry, root))
  await writeFile(entry, 'export default () => 42\n', 'utf8')
  const fixed = await loadL4PiDeskPluginEntry(entry, root)
  assert.equal(fixed.default(), 42)
})

test('同一进程升级依赖后读取新增及改写的 exports，不改变旧实例', async () => {
  const root = join(runRoot, 'sdk-exports-upgrade')
  const dependency = join(root, 'node_modules/test-hot-sdk')
  const entry = join(root, 'entry.mjs')
  await mkdir(dependency, { recursive: true })
  const manifest = (exports) => JSON.stringify({ name: 'test-hot-sdk', type: 'module', exports })
  await writeFile(join(dependency, 'package.json'), manifest({ './entry': './old.mjs' }))
  await writeFile(join(dependency, 'old.mjs'), 'export const version = 1')
  await writeFile(
    entry,
    "import { version } from 'test-hot-sdk/entry'; export default () => version"
  )
  const nativeRequire = createRequire(entry)
  nativeRequire.resolve('test-hot-sdk/entry')
  assert.throws(() => nativeRequire.resolve('test-hot-sdk/config'), {
    code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
  })
  const old = await loadL4PiDeskPluginEntry(entry, root)
  assert.equal(old.default(), 1)
  const probe = join(root, 'probe.mjs')
  await writeFile(probe, "import 'test-hot-sdk/config'; export default {}")
  await assert.rejects(loadL4PiDeskPluginEntry(probe, root), /not exported|not defined/)

  await writeFile(join(dependency, 'new.mjs'), 'export const version = 2')
  await writeFile(join(dependency, 'config.mjs'), "export const config = 'new-config'")
  await writeFile(
    join(dependency, 'package.json'),
    manifest({
      './entry': './new.mjs',
      './config': {
        types: './config.d.ts',
        node: { import: './config.mjs', default: './config.mjs' }
      }
    })
  )
  await writeFile(
    entry,
    "import { version } from 'test-hot-sdk/entry'; import { config } from 'test-hot-sdk/config'; export default () => ({ version, config })"
  )
  const updated = await loadL4PiDeskPluginEntry(entry, root)
  assert.deepEqual(updated.default(), { version: 2, config: 'new-config' })
  assert.equal(old.default(), 1)
})

test('已加载的子入口取消导出后立即拒绝，即使原文件仍存在', async () => {
  const root = join(runRoot, 'exports-revoked')
  const dependency = join(root, 'node_modules/test-hot-sdk')
  const entry = join(root, 'entry.mjs')
  await mkdir(dependency, { recursive: true })
  await writeFile(join(dependency, 'config.mjs'), 'export default 1')
  await writeFile(
    join(dependency, 'package.json'),
    JSON.stringify({
      name: 'test-hot-sdk',
      exports: { './config': './config.mjs' }
    })
  )
  await writeFile(entry, "export { default } from 'test-hot-sdk/config'")
  assert.equal((await loadL4PiDeskPluginEntry(entry, root)).default, 1)
  await writeFile(
    join(dependency, 'package.json'),
    JSON.stringify({
      name: 'test-hot-sdk',
      exports: { './config': null }
    })
  )
  await assert.rejects(loadL4PiDeskPluginEntry(entry, root), /not exported/)
})

test('按每层调用模块查找依赖，嵌套 SDK 与另一个插件版本不混用', async () => {
  const loaded = []
  for (const [name, value] of [
    ['plugin-a', 'A'],
    ['plugin-b', 'B']
  ]) {
    const root = join(runRoot, 'dependency-isolation', name)
    const inner = join(root, 'node_modules/test-consumer')
    for (const [parent, label] of [
      [root, value],
      [inner, `${value}-inner`]
    ]) {
      const dependency = join(parent, 'node_modules/test-hot-sdk')
      await mkdir(dependency, { recursive: true })
      await writeFile(
        join(dependency, 'package.json'),
        JSON.stringify({
          name: 'test-hot-sdk',
          exports: { './features/*': { browser: './absent.mjs', node: ['./*.mjs'] } }
        })
      )
      await writeFile(join(dependency, 'config.mjs'), `export default '${label}'`)
    }
    await writeFile(
      join(inner, 'package.json'),
      JSON.stringify({
        name: 'test-consumer',
        exports: './index.mjs'
      })
    )
    await writeFile(
      join(inner, 'index.mjs'),
      "export { default } from 'test-hot-sdk/features/config'"
    )
    const entry = join(root, 'entry.mjs')
    await writeFile(
      entry,
      "import own from 'test-hot-sdk/features/config'; import inner from 'test-consumer'; export default { own, inner }"
    )
    loaded.push(await loadL4PiDeskPluginEntry(entry, root))
  }
  assert.deepEqual(loaded[0].default, { own: 'A', inner: 'A-inner' })
  assert.deepEqual(loaded[1].default, { own: 'B', inner: 'B-inner' })
})

test('延迟 import 和 require.resolve 使用当前 exports，并保留模块严格模式', async () => {
  const root = join(runRoot, 'deferred-resolution')
  const dependency = join(root, 'node_modules/test-hot-sdk')
  const entry = join(root, 'entry.mjs')
  await mkdir(dependency, { recursive: true })
  const manifest = (file) => JSON.stringify({ name: 'test-hot-sdk', exports: { './config': file } })
  await writeFile(join(dependency, 'package.json'), manifest('./old.mjs'))
  await writeFile(join(dependency, 'old.mjs'), 'export default 1')
  await writeFile(join(dependency, 'new.mjs'), 'export default 2')
  await writeFile(
    entry,
    `#!/usr/bin/env node
/* fixture module header */
export default {
  read: async () => (await import('test-hot-sdk/config')).default,
  locate: () => require.resolve('test-hot-sdk/config'),
  strict: () => (function () { return this })()
}
`
  )
  const loaded = (await loadL4PiDeskPluginEntry(entry, root)).default
  assert.equal(await loaded.read(), 1)
  assert.equal(loaded.strict(), undefined)
  assert.match(loaded.locate(), /old\.mjs$/)
  await writeFile(join(dependency, 'package.json'), manifest('./new.mjs'))
  assert.equal(await loaded.read(), 2)
  assert.match(loaded.locate(), /new\.mjs$/)
})

test('CommonJS入口也采用最新包入口，不影响宿主提供的 Pi 模块', async () => {
  const root = join(runRoot, 'cjs-entry')
  const dependency = join(root, 'node_modules/test-hot-sdk')
  const entry = join(root, 'entry.cjs')
  await mkdir(dependency, { recursive: true })
  await writeFile(
    join(dependency, 'package.json'),
    JSON.stringify({
      name: 'test-hot-sdk',
      exports: { '.': { require: './entry.mjs', import: './absent.mjs' } }
    })
  )
  await writeFile(join(dependency, 'entry.mjs'), 'export const value = 7')
  await writeFile(
    entry,
    `
const { value } = require('test-hot-sdk')
const { getAgentDir } = require('@earendil-works/pi-coding-agent')
module.exports = { value, coreAvailable: typeof getAgentDir === 'function' }
`
  )
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry, root)).default, {
    value: 7,
    coreAvailable: true
  })
})

test('CommonJS 可以回引正在初始化的入口，require 不会返回异步模块的 Promise', async () => {
  const root = join(runRoot, 'commonjs-cycle')
  const entry = join(root, 'entry.cjs')
  await mkdir(root, { recursive: true })
  await writeFile(entry, `exports.start = 1; exports.next = require('./helper.cjs').value`)
  await writeFile(join(root, 'helper.cjs'), `exports.value = require('./entry.cjs').start + 1`)
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default, { start: 1, next: 2 })
  await writeFile(join(root, 'async.mjs'), 'export const value = await Promise.resolve(1)')
  await writeFile(entry, `module.exports = require('./async.mjs')`)
  await assert.rejects(loadL4PiDeskPluginEntry(entry), /await|async/i)
})

test('Node Entry 同路径重载刷新 CJS helper 并保留 async setup 边界', async () => {
  await mkdir(dirname(entryPath), { recursive: true })
  await writeVersion('v1')
  const readVersion = async () => {
    const loaded = await loadL4PiDeskPluginEntry(entryPath, packageRoot)
    let execute
    await loaded.default.setup({
      registerMethod(_name, handler) {
        execute = handler
      }
    })
    assert.ok(execute)
    return execute({}, {})
  }

  assert.deepEqual(await readVersion(), { entryVersion: 'v1', helperVersion: 'v1' })
  await writeVersion('v2')
  clearL4PiPluginCodeCache()
  assert.deepEqual(await readVersion(), { entryVersion: 'v2', helperVersion: 'v2' })

  await writeFile(tlaEntryPath, `await Promise.resolve()\nexport default {}\n`, 'utf8')
  assert.deepEqual((await loadL4PiDeskPluginEntry(tlaEntryPath, packageRoot)).default, {})
})

test('异步入口的静态和并发动态导入共享一次执行，跨加载隔离且重载读取新依赖', async () => {
  const root = join(runRoot, 'async-graph')
  const entry = join(root, 'index.js')
  const helper = join(root, 'counter.js')
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'package.json'), '{"type":"module"}')
  const version = (n) =>
    writeFile(helper, `let count = await Promise.resolve(${n}); export const next = () => ++count`)
  await version(0)
  await writeFile(
    join(root, 'other.ts'),
    `import { next } from './counter.js'; export const read = next`
  )
  await writeFile(
    entry,
    `
    const [first, second, third] = await Promise.all([import('./counter.js'), import('./other.ts'), import('./counter.js')])
    export default () => [first.next(), second.read(), third.next()]
  `
  )
  const [a, b] = await Promise.all([loadL4PiDeskPluginEntry(entry), loadL4PiDeskPluginEntry(entry)])
  assert.deepEqual(a.default(), [1, 2, 3])
  assert.deepEqual(b.default(), [1, 2, 3])
  await version(10)
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default(), [11, 12, 13])
  assert.deepEqual(a.default(), [4, 5, 6])
})

test('顶层等待拒绝保留真实错误，修复后可在原实例重新导入', async () => {
  const root = join(runRoot, 'async-retry')
  const entry = join(root, 'entry.ts')
  const helper = join(root, 'helper.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(entry, `export default async () => (await import('./helper.mjs')).value`)
  await writeFile(
    helper,
    `export const value = await Promise.reject(new Error('fixture rejection'))`
  )
  const loaded = await loadL4PiDeskPluginEntry(entry)
  await assert.rejects(loaded.default(), /fixture rejection/)
  await writeFile(helper, `export const value = await Promise.resolve(5)`)
  assert.equal(await loaded.default(), 5)
})

test('异步模块能回引入口，并发导入的两个依赖互相引用不会互等', { timeout: 5000 }, async () => {
  const root = join(runRoot, 'async-cycle')
  const entry = join(root, 'entry.mjs')
  await mkdir(root, { recursive: true })
  await writeFile(
    entry,
    `
    const [left, right] = await Promise.all([import('./left.mjs'), import('./right.mjs')])
    export const n = await Promise.resolve(7)
    export default () => [left.readRight(), right.readLeft()]
  `
  )
  await writeFile(
    join(root, 'left.mjs'),
    `import {right} from './right.mjs'; export const left=1; export const readRight=()=>right()`
  )
  await writeFile(
    join(root, 'right.mjs'),
    `import {left} from './left.mjs'; import {n} from './entry.mjs'; export const right=()=>n; export const readLeft=()=>left`
  )
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default(), [7, 1])
})

test('同一插件内混用 require 和 import 只求值一次，宿主及外部 CommonJS 不随会话重建', async () => {
  const root = join(runRoot, 'mixed-modules')
  const dep = join(root, 'node_modules/shared-cjs')
  const entry = join(root, 'entry.mjs')
  await mkdir(dep, { recursive: true })
  await writeFile(join(dep, 'package.json'), JSON.stringify({ main: 'index.cjs' }))
  await writeFile(join(dep, 'index.cjs'), 'module.exports = { token: {} }')
  await writeFile(join(root, 'counter.cjs'), 'let count = 0; exports.next = () => ++count')
  await writeFile(join(root, 'counter.mjs'), 'let count = 0; export const next = () => ++count')
  await writeFile(
    entry,
    `
    import { getAgentDir } from '@earendil-works/pi-coding-agent'
    import { next } from './counter.mjs'
    const first = require('./counter.cjs')
    const second = await import('./counter.cjs')
    const { token } = require('shared-cjs')
    export default { getAgentDir, token, read: () => [first.next(), second.next(), next(), require('./counter.mjs').next()] }
  `
  )
  const [a, b] = await Promise.all([loadL4PiDeskPluginEntry(entry), loadL4PiDeskPluginEntry(entry)])
  assert.deepEqual(a.default.read(), [1, 2, 1, 2])
  assert.deepEqual(b.default.read(), [1, 2, 1, 2])
  assert.equal(a.default.token, b.default.token)
  assert.equal(a.default.getAgentDir, (await import('@earendil-works/pi-coding-agent')).getAgentDir)
  assert.equal(b.default.getAgentDir, a.default.getAgentDir)
})

test('双入口包分别使用 import 和 require 条件，保留同步 require 语义', async () => {
  const root = join(runRoot, 'dual-package')
  const dep = join(root, 'node_modules/dual')
  const entry = join(root, 'entry.mjs')
  await mkdir(dep, { recursive: true })
  await writeFile(
    join(dep, 'package.json'),
    JSON.stringify({ exports: { import: './async.mjs', require: './sync.cjs' } })
  )
  await writeFile(join(dep, 'async.mjs'), `export default await Promise.resolve('esm')`)
  await writeFile(join(dep, 'sync.cjs'), `module.exports = 'cjs'`)
  await writeFile(entry, `import esm from 'dual'; export default [esm, require('dual')]`)
  assert.deepEqual((await loadL4PiDeskPluginEntry(entry)).default, ['esm', 'cjs'])
})
