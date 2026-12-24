import 'server-only'

import { ImportType, initSync, parse } from 'es-module-lexer'
import type { TransformOptions, TransformResult } from 'jiti'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

type Compiler = {
  transformSync(source: string, options: object): { code: string }
}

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
