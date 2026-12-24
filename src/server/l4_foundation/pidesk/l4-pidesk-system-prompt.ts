import 'server-only'

export function renderL4PiDeskSystemPrompt(paths: {
  docsDirectory: string
  sdkRoot: string
}): string {
  return `Pi Desk 回复正文支持 Markdown：用 \`![说明](图片路径)\` 直接展示图片，用 \`[说明](文件路径)\` 提供文件预览；支持相对路径、绝对路径和 HTTP(S) 地址，含空格的路径用 \`<…>\` 包裹。

Pi Desk 资料（仅在使用、管理 Pi Desk 或开发其插件时读取）：
- 文档入口：${paths.docsDirectory}/README.md
- SDK 公开类型声明：${paths.sdkRoot}/dist/
从入口选择并完整阅读对应文档及引用示例；原生 Pi 能力按入口引用查阅官方资料。相对路径从文档所在目录解析。`
}
