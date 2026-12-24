import 'server-only'

import {
  createJiti,
  type Jiti,
  type ModuleCache,
  type TransformOptions,
  type TransformResult
} from 'jiti'
import { lstatSync, readFileSync } from 'node:fs'
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformL4PiPluginJs } from './l4-pi-plugin-js-transform'
import {
  createL4PiPluginModuleResolver,
  L4_PI_PLUGIN_RESOLVER
} from './l4-pi-plugin-module-resolver'

type L4PiDeskPluginModule = {
  default?: unknown
}

type L4PiNativeModule = Record<string, unknown>
type PluginModuleResolver = ReturnType<typeof createL4PiPluginModuleResolver>
type PluginImport = (request: string, options?: Parameters<Jiti['import']>[1]) => Promise<unknown>

// 托管入口将 cwd 固定为当前安装根；import.meta.url 经打包会指向构建机源码。
const moduleBase = join(process.cwd(), 'package.json')
const { createRequire } = process.getBuiltinModule('module')
// 由Jiti自身的原生import入口解析import-only核心包，不能在VM中用Function拼接import。
const nativeImports = createJiti(
  join(process.env.PI_DESK_PI_PACKAGE_DIR ?? process.cwd(), 'package.json')
)
const importNativePiModule = (specifier: string): Promise<L4PiNativeModule> =>
  nativeImports.import<L4PiNativeModule>(specifier)

let hostModulesPromise: ReturnType<typeof loadHostModules> | undefined

interface CachedPluginCode {
  source: string
  transforms: Map<boolean, TransformResult>
  bytes: number
}

const MAX_CODE_CACHE_BYTES = 32 * 1024 * 1024
const MAX_CODE_CACHE_FILES = 512
const codeCache = new Map<string, CachedPluginCode>()
let codeCacheBytes = 0

function cachedCode(filename: string): CachedPluginCode | undefined {
  const cached = codeCache.get(filename)
  if (cached) {
    codeCache.delete(filename)
    codeCache.set(filename, cached)
  }
  return cached
}

function storeCode(filename: string, code: CachedPluginCode): void {
  const previous = codeCache.get(filename)
  if (previous) {
    codeCache.delete(filename)
    codeCacheBytes -= previous.bytes
  }
  if (code.bytes > MAX_CODE_CACHE_BYTES) return
  while (
    codeCache.size >= MAX_CODE_CACHE_FILES ||
    codeCacheBytes + code.bytes > MAX_CODE_CACHE_BYTES
  ) {
    const oldest = codeCache.entries().next().value!
    codeCache.delete(oldest[0])
    codeCacheBytes -= oldest[1].bytes
  }
  codeCache.set(filename, code)
  codeCacheBytes += code.bytes
}

function transformPluginCode(
  options: TransformOptions,
  transform: NonNullable<Jiti['options']['transform']>
): TransformResult {
  if (!options.filename) return transform(options)
  const filename = resolve(options.filename)
  const previous = cachedCode(filename)
  // 相对依赖由 Jiti 读取；入口与依赖都只能复用相同源码的转译结果。
  const cached = previous?.source === options.source ? previous : undefined
  const async = options.async === true
  const result = cached?.transforms.get(async)
  if (result) return result
  const source = options.source
  const transformed = transformL4PiPluginJs(options) ?? transform(options)
  if (!transformed.error && !transformed.code.includes('__JITI_ERROR__')) {
    // Jiti 的公开 transform 入口只缓存转译代码；依赖解析留到每次执行，避免固化旧 exports。
    const resolverId = JSON.stringify(L4_PI_PLUGIN_RESOLVER)
    const prelude = `
jitiImport = require(${resolverId}).bindImport(require, __filename);
require = require(${resolverId}).wrapRequire(require, __filename);
jitiESMResolve = ((original) => (request, options) =>
  original(require(${resolverId}).resolve(request, __filename, 'import'), options))(jitiESMResolve);
`
    transformed.code = transformed.code
      .replace(/^#!/, '//')
      .replace(/^((?:\s|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)*(?:["']use strict["'];)?)/, `$1${prelude}`)
    storeCode(filename, {
      source,
      transforms: new Map(cached?.transforms).set(async, transformed),
      bytes: (cached?.bytes ?? Buffer.byteLength(source)) + Buffer.byteLength(transformed.code)
    })
  }
  return transformed
}

/** 只释放代码结果；已运行会话的模块对象和工厂闭包不受影响。 */
export function clearL4PiPluginCodeCache(): void {
  if (codeCache.size > 0) {
    console.info('[Pi Desk][PluginResources] 已清除插件代码缓存', {
      fileCount: codeCache.size,
      bytes: codeCacheBytes
    })
  }
  codeCache.clear()
  codeCacheBytes = 0
}

async function loadHostModules(): Promise<{
  virtualModules: Record<string, unknown>
  resolver: PluginModuleResolver
  sharedEntries: Map<string, string>
}> {
  const [
    piCodingAgent,
    piAgentCore,
    piTui,
    piAiCompat,
    piAiOauth,
    piAiProviders,
    typebox,
    typeboxCompile,
    typeboxValue
  ] = await Promise.all([
    importNativePiModule('@earendil-works/pi-coding-agent'),
    importNativePiModule('@earendil-works/pi-agent-core'),
    importNativePiModule('@earendil-works/pi-tui'),
    importNativePiModule('@earendil-works/pi-ai/compat'),
    importNativePiModule('@earendil-works/pi-ai/oauth'),
    importNativePiModule('@earendil-works/pi-ai/providers/all'),
    importNativePiModule('typebox'),
    importNativePiModule('typebox/compile'),
    importNativePiModule('typebox/value')
  ])

  const virtualModules: Record<string, unknown> = {
    '@earendil-works/pi-coding-agent': piCodingAgent,
    '@earendil-works/pi-agent-core': piAgentCore,
    '@earendil-works/pi-tui': piTui,
    '@earendil-works/pi-ai/providers/all': piAiProviders,
    '@earendil-works/pi-ai/compat': piAiCompat,
    '@earendil-works/pi-ai/oauth': piAiOauth,
    '@earendil-works/pi-ai': piAiCompat,
    '@mariozechner/pi-coding-agent': piCodingAgent,
    '@mariozechner/pi-agent-core': piAgentCore,
    '@mariozechner/pi-tui': piTui,
    '@mariozechner/pi-ai/providers/all': piAiProviders,
    '@mariozechner/pi-ai/compat': piAiCompat,
    '@mariozechner/pi-ai/oauth': piAiOauth,
    '@mariozechner/pi-ai': piAiCompat,
    typebox,
    'typebox/compile': typeboxCompile,
    'typebox/value': typeboxValue,
    '@sinclair/typebox': typebox,
    '@sinclair/typebox/compile': typeboxCompile,
    '@sinclair/typebox/value': typeboxValue
  }
  const resolver = createL4PiPluginModuleResolver(virtualModules)
  const sharedEntries = new Map<string, string>()
  for (const name of ['zod', 'yaml']) {
    try {
      sharedEntries.set(name, resolver.resolve(name, moduleBase, 'import'))
    } catch {
      // 嵌入环境可能不提供这个库，插件仍按自身安装目录解析。
    }
  }
  return { virtualModules, resolver, sharedEntries }
}

function isPluginFile(root: string, filename: string): boolean {
  const path = relative(root, filename)
  return (
    !path.startsWith('..') && !isAbsolute(path) && !path.split(/[\\/]/).includes('node_modules')
  )
}

// Jiti 的 forceTranspile 只作用于本次 evalModule。异步依赖也要受控执行，
// 否则 .mjs 和 type:module 的 .js 会落入 Node 进程级 ESM 缓存。
function createModuleGraph(
  root: string,
  { virtualModules, resolver, sharedEntries }: Awaited<ReturnType<typeof loadHostModules>>
): (filename: string) => Promise<unknown> {
  const cache: ModuleCache = Object.create(null)
  const values = new Map<string, unknown>()
  const loads = new Map<string, Promise<unknown>>()
  const waiting = new Map<string, Set<string>>()

  function file(local: Jiti, id: string, importer: string): string | undefined {
    if (!id.startsWith('.') && !isAbsolute(id) && !id.startsWith('file:')) return
    if (id.startsWith('.') && /\.[cm]?[jt]s$/.test(id)) {
      const path = resolve(dirname(importer), id)
      // 缺失、目录和链接仍走 Jiti，保留 .js 指向 .ts 等解析行为。
      if (
        values.has(path) ||
        loads.has(path) ||
        lstatSync(path, { throwIfNoEntry: false })?.isFile()
      )
        return path
    }
    const filename = resolve(local.resolve(id.startsWith('file:') ? fileURLToPath(id) : id))
    if (/^\.[cm]?[jt]sx?$/.test(extname(filename))) return filename
  }

  function loadSync(local: Jiti, filename: string): unknown {
    if (values.has(filename)) return values.get(filename)
    if (loads.has(filename)) throw new Error(`模块正在异步初始化，不能同步 require：${filename}`)
    if (cache[filename]) return cache[filename].exports
    // 第三方 CommonJS 依赖可能注册进程级监听，不能按会话反复初始化。
    if (!isPluginFile(root, filename)) return local(filename)
    try {
      const result = local.evalModule(readFileSync(filename, 'utf8'), {
        filename,
        cache,
        async: false,
        forceTranspile: true
      })
      values.set(filename, result)
      return result
    } catch (error) {
      delete cache[filename]
      throw error
    }
  }

  function wrapRequire(local: Jiti, importer: string): Jiti {
    return resolver.wrapRequire(local, importer, (id) => {
      const filename = file(local, id, importer)
      return filename ? loadSync(local, filename) : local(id)
    })
  }

  function waitsFor(from: string, target: string, seen = new Set<string>()): boolean {
    if (from === target) return true
    if (seen.has(from)) return false
    seen.add(from)
    for (const child of waiting.get(from) ?? []) {
      if (waitsFor(child, target, seen)) return true
    }
    return false
  }

  async function evaluate(local: Jiti, filename: string): Promise<unknown> {
    if (/^\.c[jt]s$/.test(extname(filename))) return loadSync(local, filename)
    const existing = loads.get(filename)
    if (existing) return existing
    const loading = Promise.resolve().then(() =>
      local.evalModule(readFileSync(filename, 'utf8'), {
        filename,
        cache,
        async: true,
        forceTranspile: true
      })
    )
    loads.set(filename, loading)
    try {
      const result = await loading
      values.set(filename, result)
      return result
    } catch (error) {
      delete cache[filename]
      throw error
    } finally {
      loads.delete(filename)
    }
  }

  function bindImport(local: Jiti, importer: string): PluginImport & { dynamic: PluginImport } {
    const load: PluginImport = async (request, options) => {
      const id = resolver.resolve(String(request), importer, 'import')
      // 每次先按调用方解析；同名的项目或嵌套依赖不能借用宿主实例。
      if (sharedEntries.get(request) === id) return nativeImports.import(id)
      const filename = file(local, id, importer)
      if (!filename) return local.import(id, options)
      if (values.has(filename)) return values.get(filename)
      // 仅真正的环读取正在初始化的导出；并发导入同一模块仍等待同一份结果。
      if (waitsFor(filename, importer)) return cache[filename]?.exports
      const links = waiting.get(importer) ?? new Set<string>()
      waiting.set(importer, links)
      links.add(filename)
      try {
        return await evaluate(local, filename)
      } finally {
        links.delete(filename)
        if (!links.size) waiting.delete(importer)
      }
    }
    const dynamic: PluginImport = async (request, options) => {
      const value = await load(request, options)
      // Jiti 已代理对象与函数；CommonJS 导出的原始值还需包成动态导入的命名空间。
      return value !== null && (typeof value === 'object' || typeof value === 'function')
        ? value
        : { default: value }
    }
    return Object.assign(load, { dynamic })
  }

  const loader = createJiti(moduleBase, {
    moduleCache: false,
    fsCache: false,
    tryNative: false,
    virtualModules: {
      ...virtualModules,
      [L4_PI_PLUGIN_RESOLVER]: { resolve: resolver.resolve, wrapRequire, bindImport }
    }
  })
  const transform = loader.options.transform!
  loader.options.transform = (options) => transformPluginCode(options, transform)
  return (filename) => evaluate(loader, filename)
}

export async function loadL4PiDeskPluginEntry(
  entryPath: string,
  packageRoot = dirname(entryPath)
): Promise<L4PiDeskPluginModule> {
  hostModulesPromise ??= loadHostModules()
  const root = resolve(packageRoot)
  const load = createModuleGraph(root, await hostModulesPromise)
  // 只失效插件自有的原生 require 缓存，不冲刷共享依赖。
  const cache = createRequire(moduleBase).cache
  for (const path of Object.keys(cache)) {
    if (isPluginFile(root, path)) delete cache[path]
  }
  const loaded = (await load(resolve(entryPath))) as L4PiDeskPluginModule | undefined
  return { default: loaded?.default ?? loaded }
}
