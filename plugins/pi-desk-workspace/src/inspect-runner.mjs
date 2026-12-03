import { pathToFileURL } from 'node:url'

const [handler, input] = process.argv.slice(2)
// stdout 只交付结构化结果；项目的诊断输出走 stderr。
console.log = console.info = console.warn = console.error
const { default: inspect } = await import(pathToFileURL(handler).href)
const result = await inspect(JSON.parse(input))
process.stdout.write(JSON.stringify(result))
