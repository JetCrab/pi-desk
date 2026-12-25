import 'server-only'

import { ImportType, initSync, parse } from 'es-module-lexer'
import type { TransformOptions, TransformResult } from 'jiti'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

type Compiler = {
  transformSync(source: string, options: object): { code: string }
  parseSync(source: string, options: object, filename?: string): unknown
}

type AstNode = { type?: string; [key: string]: unknown }

export type L4PiPluginModuleInspection = {
  hasTopLevelAwait: boolean
  hasDynamicImport: boolean
  hasUnknownDynamicImport: boolean
  staticImports: string[]
  dynamicImports: string[]
}

const FUNCTION_NODE_TYPES = new Set([
  'ArrowFunctionExpression',
  'ClassMethod',
  'Constructor',
  'FunctionDeclaration',
  'FunctionExpression',
  'GetterProperty',
  'MethodProperty',
  'PrivateMethod',
  'SetterProperty'
])

const hostRequire = process
  .getBuiltinModule('module')
  .createRequire(join(process.cwd(), 'package.json'))
let compiler: Compiler | null | undefined

function getCompiler(): Compiler | null {
  if (compiler !== undefined) return compiler
  try {
    // 从运行中的宿主安装根加载可选原生绑定，不把平台二进制打入服务端 bundle。
    const swc: Compiler = hostRequire('@swc/core')
    initSync()
    compiler = swc
  } catch (error) {
    compiler = null
    console.warn('[Pi Desk][PluginResources] SWC 不可用，使用 Jiti 转译', {
      reason: error instanceof Error ? error.message : String(error)
    })
  }
  return compiler
}

function isAstNode(value: unknown): value is AstNode {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function inspectAst(
  value: unknown,
  state: {
    hasTopLevelAwait: boolean
    hasDynamicImport: boolean
    hasUnknownDynamicImport: boolean
    staticImports: Set<string>
    dynamicImports: Set<string>
  },
  inFunction = false
): void {
  if (state.hasTopLevelAwait && state.hasDynamicImport) return
  if (Array.isArray(value)) {
    for (const item of value) inspectAst(item, state, inFunction)
    return
  }
  if (!isAstNode(value)) return

  const type = value.type
  if (type === 'AwaitExpression' && !inFunction) state.hasTopLevelAwait = true
  if (type === 'CallExpression') {
    const callee = value.callee
    if (isAstNode(callee) && callee.type === 'Import') {
      const argument = Array.isArray(value.arguments) ? value.arguments[0] : undefined
      const expression = isAstNode(argument) ? argument.expression : undefined
      if (isAstNode(expression) && expression.type === 'StringLiteral') {
        if (typeof expression.value === 'string') state.dynamicImports.add(expression.value)
      } else {
        state.hasUnknownDynamicImport = true
      }
      if (!inFunction) state.hasDynamicImport = true
    }
  }
  if (
    type === 'ImportDeclaration' ||
    type === 'ExportNamedDeclaration' ||
    type === 'ExportAllDeclaration'
  ) {
    const source = value.source
    if (isAstNode(source) && typeof source.value === 'string') {
      state.staticImports.add(source.value)
    }
  }

  if (type && FUNCTION_NODE_TYPES.has(type)) {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'type' || key === 'span') continue
      inspectAst(child, state, key === 'key' ? inFunction : true)
    }
    return
  }

  for (const [key, child] of Object.entries(value)) {
    if (key === 'type' || key === 'span') continue
    inspectAst(child, state, inFunction)
  }
}

export function inspectL4PiPluginModule(
  filename: string,
  source: string
): L4PiPluginModuleInspection | undefined {
  const swc = getCompiler()
  if (!swc) return
  try {
    const extension = filename.toLowerCase().split('.').pop()
    const isTypeScript = extension === 'ts' || extension === 'tsx' || extension === 'mts'
    const ast = swc.parseSync(
      source,
      {
        syntax: isTypeScript ? 'typescript' : 'ecmascript',
        isModule: 'unknown',
        tsx: extension === 'tsx',
        decorators: true
      },
      filename
    )
    const state = {
      hasTopLevelAwait: false,
      hasDynamicImport: false,
      hasUnknownDynamicImport: false,
      staticImports: new Set<string>(),
      dynamicImports: new Set<string>()
    }
    inspectAst(ast, state)
    return {
      hasTopLevelAwait: state.hasTopLevelAwait,
      hasDynamicImport: state.hasDynamicImport,
      hasUnknownDynamicImport: state.hasUnknownDynamicImport,
      staticImports: [...state.staticImports],
      dynamicImports: [...state.dynamicImports]
    }
  } catch {
    // 预检失败时由调用方保守使用异步模块图，不能误判为同步模块。
    return
  }
}

// 只标记词法分析识别出的静态依赖。SWC 生成的 require 需要异步求值，
// 源码中手写的 require 仍然同步，并使用包的 require 导出条件。
const STATIC_PREFIX = 'pi-desk:static-import:'

export function transformL4PiPluginJs(options: TransformOptions): TransformResult | undefined {
  const { filename, source } = options
  if (!options.async || !filename || !/\.m?js$/.test(filename)) return
  const swc = getCompiler()
  if (!swc || source.includes(STATIC_PREFIX)) return
  try {
    const [imports, exports] = parse(source)
    if (!imports.length && !exports.length) return
    const specifiers: string[] = []
    let cursor = 0
    let input = ''
    for (const item of imports) {
      if (item.a !== -1) return
      if (item.t === ImportType.Static && item.n !== undefined) {
        input += source.slice(cursor, item.s) + STATIC_PREFIX + specifiers.length
        specifiers.push(item.n)
        cursor = item.e
      } else if (item.t === ImportType.Dynamic) {
        input += source.slice(cursor, item.ss) + 'jitiImport.dynamic'
        cursor = item.ss + 'import'.length
      } else if (item.t === ImportType.ImportMeta) {
        input +=
          source.slice(cursor, item.s) +
          `({url:${JSON.stringify(pathToFileURL(filename).href)},resolve:jitiESMResolve,dirname:__dirname,filename:__filename})`
        cursor = item.e
      } else return
    }
    const output = swc.transformSync(input + source.slice(cursor), {
      filename,
      swcrc: false,
      configFile: false,
      jsc: { target: 'es2022' },
      module: { type: 'commonjs', ignoreDynamic: true, preserveImportMeta: true }
    })
    let count = 0
    const code = output.code.replace(
      /\brequire\("pi-desk:static-import:(\d+)"\)/g,
      (_, index: string) => {
        count++
        return `(await jitiImport(${JSON.stringify(specifiers[Number(index)])}))`
      }
    )
    if (count !== specifiers.length || code.includes(STATIC_PREFIX)) return
    return { code }
  } catch {
    // 仅语法识别或编译失败可回退。求值和插件副作用不能重试。
    return undefined
  }
}
