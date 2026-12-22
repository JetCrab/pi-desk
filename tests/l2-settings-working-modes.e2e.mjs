import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID, scryptSync } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, stringify } from 'yaml'
import {
  createCdpPage,
  evaluate,
  navigate,
  reservePort,
  screenshot,
  setViewport,
  spawnEdge,
  stopBrowserTree,
  waitFor,
  waitForBrowserReady,
  waitForHttp
} from './l4-browser-cdp-runtime.mjs'
import { assertPortReleased, spawnE2eServer, stopE2eServerTree } from './l4-e2e-server-runtime.mjs'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const runId = `working-modes-${Date.now()}`
const isolatedRoot = join(projectRoot, 'temp/pi/settings-working-modes', runId)
const agentDir = join(isolatedRoot, 'agent')
const cwd = join(isolatedRoot, 'project')
const output = join(projectRoot, 'temp/run/settings-working-modes', runId)
const buildRoot = join(projectRoot, 'temp/build/settings-working-modes', runId)
const pluginRoot = join(buildRoot, 'tibo-fixture')
const browserHome = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }
const requestClientId = randomUUID()
const workId = 'settings-working-mode'
const password = 'Qq.settings-445566'
let runtime, browser, page, provider, cdpPort, port, providerPort, source
let serverOutput = '',
  success = false
const browserErrors = [],
  requests = [],
  captures = []
const cleanupErrors = []

async function put(path, content) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}
async function fixture() {
  Object.assign(process.env, {
    PI_CODING_AGENT_DIR: agentDir,
    PI_CODING_AGENT_SESSION_DIR: join(agentDir, 'sessions'),
    HOME: join(agentDir, 'home'),
    USERPROFILE: join(agentDir, 'home'),
    PI_OFFLINE: '1',
    NEXT_TELEMETRY_DISABLED: '1'
  })
  await mkdir(join(agentDir, 'home'), { recursive: true })
  await mkdir(join(agentDir, 'sessions'), { recursive: true })
  await mkdir(join(cwd, '.git'), { recursive: true })
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
  await put(
    join(agentDir, 'config/pi-desk.yaml'),
    stringify({
      'pi-desk': {
        auth: { passwordHash: `scrypt:${salt.toString('hex')}:${hash.toString('hex')}` }
      }
    })
  )
  await put(join(agentDir, 'pi-desk/auth-session-key'), randomBytes(32).toString('hex'))
  providerPort = await reservePort()
  provider = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
      response.writeHead(404).end()
      return
    }
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    requests.push(JSON.parse(Buffer.concat(chunks).toString('utf8')))
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
    for (const [content, finish] of [
      ['验证请求已完成。', null],
      ['', 'stop']
    ]) {
      response.write(
        `data: ${JSON.stringify({ id: 'fixture-response', object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: 'settings-fixture', choices: [{ index: 0, delta: content ? { role: 'assistant', content } : {}, finish_reason: finish }] })}\n\n`
      )
    }
    response.end('data: [DONE]\n\n')
  })
  await new Promise((resolveListen, reject) => {
    provider.once('error', reject)
    provider.listen(providerPort, '127.0.0.1', resolveListen)
  })
  const require = createRequire(join(projectRoot, 'plugins/pi-desk-tibo-monitor/package.json'))
  const { build } = require('esbuild')
  await build({
    entryPoints: [join(projectRoot, 'plugins/pi-desk-tibo-monitor/src/l2-browser-entry.ts')],
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    define: { 'process.env.NODE_ENV': '"production"' },
    external: [
      'react',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom',
      'react-dom/client',
      '@jetcrab/pi-desk-sdk/react/base'
    ],
    outdir: join(pluginRoot, 'browser'),
    entryNames: 'entry',
    chunkNames: 'chunks/[name]-[hash]'
  })
  // 浏览器使用真实插件源码；Node 侧只替代外部动态与翻译响应。
  await put(
    join(pluginRoot, 'package.json'),
    JSON.stringify({
      name: '@settings-fixture/tibo-monitor',
      version: '1.0.0',
      type: 'module',
      piDesk: { entry: './entry.mjs' }
    })
  )
  await put(
    join(pluginRoot, 'entry.mjs'),
    `import { definePiDeskPlugin } from '@jetcrab/pi-desk-sdk/entry'

export default definePiDeskPlugin({
  name: 'tibo-monitor',
  setup(plugin) {
    let settings = { enabled: false, intervalSeconds: 60, retentionCount: 100, model: null }
    const record = {
      id: 'settings-fixture-post',
      title: '浏览器验收内容',
      text: 'This is a controlled settings fixture.',
      link: 'https://x.com/fixture/status/1',
      publishedAt: 1794787200000,
      analysis: {
        translation: '设置验收使用受控动态，未连接外部服务。',
        reset: { level: 'none', reason: '不包含重置信息' },
        times: []
      }
    }
    const snapshot = () => ({
      settings,
      status: { polling: false, translating: false, lastCheckedAt: null, lastSuccessAt: null, sourceUrl: null, error: null },
      records: settings.model ? [{
        id: record.id, title: record.title, link: record.link, publishedAt: record.publishedAt,
        preview: record.analysis.translation, quotePreview: null, resetLevel: 'none', translated: true
      }] : []
    })
    plugin.registerMethod('state-get', async () => snapshot())
    plugin.registerMethod('models-list', async () => ({
      models: [{ provider: 'settings-fixture', modelId: 'settings-fixture', name: 'Settings fixture' }]
    }))
    plugin.registerMethod('settings-save', async (value) => {
      settings = value
      return snapshot()
    })
    plugin.registerMethod('record-get', async () => ({ record }))
    plugin.registerMethod('record-translate', async () => ({ record }))
    plugin.registerBrowserEntry('./browser/entry.js')
  }
})`
  )
  await put(
    join(agentDir, 'settings.json'),
    JSON.stringify({
      packages: [{ source: pluginRoot, extensions: [], skills: [], prompts: [], themes: [] }],
      defaultProjectTrust: 'always',
      enableInstallTelemetry: false
    })
  )
  await put(
    join(agentDir, 'models.json'),
    JSON.stringify({
      providers: {
        'settings-fixture': {
          baseUrl: `http://127.0.0.1:${providerPort}/v1`,
          api: 'openai-completions',
          apiKey: 'offline-fixture-key',
          models: [
            {
              id: 'settings-fixture',
              name: 'Settings fixture',
              reasoning: false,
              input: ['text'],
              contextWindow: 128000,
              maxTokens: 1024,
              cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }
            }
          ]
        }
      }
    })
  )
  await put(
    join(cwd, '.pi/settings.json'),
    JSON.stringify({
      defaultProvider: 'settings-fixture',
      defaultModel: 'settings-fixture',
      defaultThinkingLevel: 'off'
    })
  )
  await put(
    join(agentDir, 'config/system-prompts/global-append.md'),
    '# 全局约定\n\n使用中文交流。\n'
  )
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const session = SessionManager.create(cwd)
  session.appendMessage({
    role: 'user',
    content: [{ type: 'text', text: '设置工作区验收' }],
    timestamp: Date.now()
  })
  session.appendMessage({
    role: 'assistant',
    content: [{ type: 'text', text: '已准备工作区。' }],
    api: 'openai-completions',
    provider: 'settings-fixture',
    model: 'settings-fixture',
    usage: {
      input: 1,
      output: 1,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 2,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
    },
    stopReason: 'stop',
    timestamp: Date.now()
  })
  source = { workId, sessionId: session.getSessionId(), branchId: 'v1:main' }
  await put(
    join(agentDir, 'pi-desk/work-sessions.json'),
    JSON.stringify({ workSessions: [{ workId, cwd, sessionId: source.sessionId }], pinnedCount: 0 })
  )
}
const js = (code) => evaluate(page, `(() => eval(${JSON.stringify(code)}))()`)
const visible = 'e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0'
async function wait(expression, label, timeout = 45000) {
  await waitFor(page, `Boolean(${expression})`, label, () => serverOutput.slice(-8000), timeout)
}
async function click(label, prefix = false) {
  await wait(
    `(() => { const list=[...document.querySelectorAll('button,[role="option"],[role="radio"],summary')];const e=list.reverse().find(e=>${visible} && !e.disabled && (e.getAttribute('aria-label')===${JSON.stringify(label)} || ${prefix ? `e.textContent.replace(/\\s+/g,' ').trim().startsWith(${JSON.stringify(label)})` : `e.textContent.replace(/\\s+/g,' ').trim()===${JSON.stringify(label)}`}));if(!e)return false;e.click();return true })()`,
    '可操作：' + label
  )
}
async function input(label, text) {
  const expression = `(() => {const direct=[...document.querySelectorAll('input,textarea')].find(e=>${visible} && e.getAttribute('aria-label')===${JSON.stringify(label)});if(direct)return direct;const l=[...document.querySelectorAll('label')].find(e=>${visible} && e.textContent.trim()===${JSON.stringify(label)});return l?(l.htmlFor?document.getElementById(l.htmlFor):l.querySelector('input,textarea')):null})()`
  await wait(`!!(${expression})`, '输入字段：' + label)
  await js(`const e=${expression};e.focus();e.select()`)
  await page.send('Input.insertText', { text })
}
async function capture(name) {
  await wait(
    `(() => { const notices=[...document.querySelectorAll('[data-pi-desk-toast]')].filter(e=>${visible});for(const notice of notices) notice.querySelector('button')?.click();return notices.length===0 })()`,
    '临时通知已关闭'
  )
  await wait(
    `([...document.querySelectorAll('[role="dialog"]')].filter(e=>${visible})).every(e=>Number(getComputedStyle(e).opacity)===1&&e.getAnimations().every(a=>a.playState!=='running'))`,
    '展示稳定'
  )
  const file = join(output, name + '.png')
  await put(file, await screenshot(page))
  captures.push(file)
}
async function api(path, body) {
  return js(
    `fetch(${JSON.stringify(path)},{method:'POST',headers:{'Content-Type':'application/json','X-Pi-Desk-Client-Id':${JSON.stringify(requestClientId)}},body:JSON.stringify(${JSON.stringify(body)})}).then(async response=>({status:response.status,body:await response.json()}))`
  )
}
async function scenario() {
  await click('设置')
  await click('设置分类：模式')
  await wait(
    `document.querySelector('textarea[aria-label="全局提示词"]')?.value.includes('使用中文')`,
    '全局正文加载'
  )
  assert.equal(await js('window.__settingsCatalogRequests'), 0, '全局页面不得隐式读取候选目录')
  await capture('global-prompt-dark')
  await js('window.__settingsFailCatalog = true')
  await click('刷新能力选项')
  await wait(
    `document.querySelector('[aria-label="模式"] [role=alert]')?.textContent.includes('候选目录暂不可用')`,
    '候选依赖故障'
  )
  assert.equal(
    await js('document.querySelector(\'textarea[aria-label="全局提示词"]\').disabled'),
    false
  )
  await capture('global-catalog-failure-dark')
  await input('全局提示词', '# 全局约定\n\nGLOBAL_SETTINGS_E2E\n')
  await click('保存全局提示词')
  await wait(
    `document.querySelector('[aria-label="模式"]').textContent.includes('已保存')`,
    '全局保存反馈'
  )
  assert.equal(
    await readFile(join(agentDir, 'config/system-prompts/global-append.md'), 'utf8'),
    '# 全局约定\n\nGLOBAL_SETTINGS_E2E\n'
  )
  await js('window.__settingsFailCatalog = false')
  const initialModes = (await api('/api/capability-modes/get', {})).body.data.modes
  assert.equal(Object.keys(initialModes).length, 0)
  await click('新增模式')
  await input('模式名称', '代码审阅')
  await click('自定义')
  await wait(
    `document.querySelector('textarea[aria-label="模式追加提示词"]') !== null`,
    '专属正文编辑器'
  )
  await input('模式追加提示词', '# 审阅要求\n\nCUSTOM_SETTINGS_E2E\n')
  await click('保存模式')
  await wait(
    `document.querySelector('[aria-label="模式"]').textContent.includes('已保存')`,
    '模式保存反馈'
  )
  const modeData = (await api('/api/capability-modes/get', {})).body.data
  const modeKey = Object.keys(modeData.modes).find((key) => modeData.modes[key].name === '代码审阅')
  assert.ok(modeKey)
  assert.equal(modeData.modes[modeKey].promptSource, 'custom')
  const yaml = await readFile(join(agentDir, 'config/pi-desk.yaml'), 'utf8')
  assert.ok(!yaml.includes('CUSTOM_SETTINGS_E2E'))
  assert.equal(parse(yaml)['pi-desk']['capability-modes'].modes[modeKey].promptSource, 'custom')
  assert.equal(
    await readFile(
      join(
        agentDir,
        'config/system-prompts/modes',
        createHash('sha256').update(modeKey).digest('hex') + '.md'
      ),
      'utf8'
    ),
    '# 审阅要求\n\nCUSTOM_SETTINGS_E2E\n'
  )
  await capture('mode-custom-dark')
  await click('不追加')
  await click('自定义')
  assert.equal(
    await js('document.querySelector(\'textarea[aria-label="模式追加提示词"]\').value'),
    '# 审阅要求\n\nCUSTOM_SETTINGS_E2E\n'
  )
  await click('Pi 原有提示词', true)
  await wait(
    `document.querySelector('[aria-label="模式"] details[open] pre') || document.querySelector('[aria-label="模式"] details[open] [role=alert]')`,
    '原有提示词查询'
  )
  assert.equal(requests.length, 0, '只读预览不得发送模型请求')
  await click('全文预览')
  await wait(
    `[...document.querySelectorAll('[role="dialog"] pre')].some(e=>${visible} && e.textContent.includes('CUSTOM_SETTINGS_E2E'))`,
    '真实基线与草稿全文预览'
  )
  const previewText = await js(
    "[...document.querySelectorAll('[role=dialog] pre')].at(-1).textContent"
  )
  assert.ok(!previewText.includes('GLOBAL_SETTINGS_E2E'))
  await capture('prompt-preview-dark')
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await wait(
    `![...document.querySelectorAll('[role=heading],h2')].some(e=>${visible} && e.textContent==='全文预览')`,
    '预览关闭'
  )
  const unavailable = await api('/api/chat/context/get', {
    source: { ...source, branchId: 'v1:invalid' },
    previewAppendSystemPrompt: ''
  })
  assert.equal(unavailable.status, 409)
  const setGlobal = await api('/api/capability-mode-defaults/replace', {
    cwd: null,
    defaultMode: modeKey
  })
  assert.equal(setGlobal.status, 200)
  assert.deepEqual((await api('/api/capability-mode-defaults/get', { cwd: null })).body.data, {
    defaultMode: modeKey
  })
  assert.equal(
    (await api('/api/capability-mode-defaults/replace', { cwd, defaultMode: null })).status,
    200
  )
  assert.deepEqual((await api('/api/capability-mode-defaults/get', { cwd })).body.data, {
    defaultMode: null
  })
  assert.equal((await api('/api/capability-mode-defaults/replace', { cwd })).status, 200)
  assert.deepEqual((await api('/api/capability-mode-defaults/get', { cwd })).body.data, {})
  await click('设置分类：项目默认')
  await wait(`document.body.textContent.includes('Pi 全局默认')`, '独立项目默认')
  const projectRow = `[...document.querySelectorAll('[aria-label="项目列表"] button')].find(e=>${visible} && e.title===${JSON.stringify(cwd)})`
  await wait(projectRow, '项目列表读取完成')
  await click('project', true)
  const projectMode = `document.querySelector('button[aria-label="工作模式"]:not([disabled])')`
  await wait(projectMode, '项目模式选择就绪')
  assert.equal(
    await js(
      `(${projectRow})?.getBoundingClientRect().right < (${projectMode}).getBoundingClientRect().left`
    ),
    true,
    '桌面项目列表和模式选择应左右并排'
  )
  await click('工作模式')
  await click('代码审阅')
  await click('保存修改')
  await wait(
    `[...document.querySelectorAll('[aria-label="项目默认"] footer [role=status]')].some(e=>e.textContent.includes('已保存：'))`,
    '项目保存结束'
  )
  assert.deepEqual((await api('/api/capability-mode-defaults/get', { cwd })).body.data, {
    defaultMode: modeKey
  })
  await capture('project-defaults-dark')
  await click('设置分类：模型')
  await wait(`document.body.textContent.includes('Settings fixture')`, '原模型目录')
  await capture('models-original-dark')
  await click('常用组合')
  await capture('presets-original-dark')
  await js('window.__settingsMockPluginRows = true')
  await click('设置分类：插件')
  await wait(
    `document.body.innerText.includes('下载源') && document.body.innerText.includes('从来源安装') && !document.body.innerText.includes('正在读取插件')`,
    '插件维护列表'
  )
  const pluginRows = `[...document.querySelectorAll('article[aria-label$="-layout-fixture"]')].filter(e=>${visible})`
  await wait(
    `${pluginRows}.length === 3 && window.__pluginChecks > 0 && document.body.innerText.includes('全部更新（1）')`,
    '自动检查并显示可用更新'
  )
  assert.equal(await js(`document.body.innerText.includes('检查更新')`), false)
  const dialogColors = `Array.from(document.querySelectorAll('[role="dialog"],[data-slot="app-dialog-footer"]')).filter(e=>${visible}).map(e=>getComputedStyle(e).backgroundColor)`
  const background = await js(`getComputedStyle(document.body).backgroundColor`)
  const rows = await js(`${pluginRows}.map(row => ({
    name: row.getAttribute('aria-label'),
    text: row.innerText,
    toggle: row.querySelector('[role="switch"]').getBoundingClientRect().left
  }))`)
  const byName = Object.fromEntries(rows.map((row) => [row.name, row.text]))
  assert.match(byName['update-layout-fixture'], /v1\.0\.0/)
  assert.match(byName['update-layout-fixture'], /v1\.1\.0/)
  assert.match(byName['current-layout-fixture'], /v2\.0\.0/)
  assert.doesNotMatch(byName['native-layout-fixture'], /v\d|\/fixture\/|null/)
  assert.ok(
    rows.every((row) => Math.abs(row.toggle - rows[0].toggle) < 1),
    '不同类型插件的开关应对齐'
  )
  await wait(`!!document.querySelector('footer [aria-busy="false"]')`, '插件下载源就绪')
  await capture('plugins-layout-fixture-dark')
  await click('更新')
  await wait(
    `${pluginRows}.length === 1 && ${pluginRows}[0].innerText.includes('update-layout-fixture')`,
    '只显示可更新插件'
  )
  await click('已安装', true)
  await click('查看插件详情：current-layout-fixture')
  const detailVisible = `document.body.innerText.includes('npm:current-layout-fixture@2.0.0')`
  await wait(detailVisible, '详情显示完整插件来源')
  await click('卸载 current-layout-fixture')
  await wait(`document.body.innerText.includes('确认卸载插件')`, '详情内二次确认')
  const colors = await js(dialogColors)
  assert.ok(
    colors.length >= 3 && colors.every((color) => color === background),
    `嵌套弹窗和底栏使用页面底色：${colors} / ${background}`
  )
  await capture('plugins-confirm-dark')
  await click('取消')
  await wait(
    `!document.body.innerText.includes('确认卸载插件') && ${detailVisible}`,
    '取消卸载保留详情'
  )
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await wait(`!${detailVisible} && ${pluginRows}.length === 3`, '关闭详情后返回插件列表')
  await click('设置分类：通用偏好')
  await js(`window.__pluginPhase = 'cached'`)
  await click('设置分类：插件')
  await wait(
    `!!window.__finishPluginCheck && document.body.innerText.includes('全部更新（1）')`,
    '先显示上次的更新提示，不等待检查'
  )
  assert.equal(
    await js(`${pluginRows}.some(row=>row.querySelector('[role="switch"]').disabled)`),
    false
  )
  await js('window.__finishPluginCheck()')
  await wait(`document.body.innerText.includes('全部更新（2）')`, '后台检查更新按钮数量')
  await click('设置分类：通用偏好')
  await js(`window.__pluginPhase = 'slow'; window.__finishPluginCheck = null`)
  await click('设置分类：插件')
  await wait(
    `!!window.__finishPluginCheck && document.body.innerText.includes('全部更新（2）')`,
    '无服务端标记也能按本地缓存更新'
  )
  const rowHeight = await js(`${pluginRows}[0].getBoundingClientRect().height`)
  await click('全部更新（2）')
  await wait(
    `document.body.innerText.includes('更新中 0/2') && document.body.innerText.includes('准备中')`,
    '维护被接受后显示真实阶段'
  )
  assert.ok(Math.abs((await js(`${pluginRows}[0].getBoundingClientRect().height`)) - rowHeight) < 1)
  assert.equal(await js(`document.body.innerText.includes('正在确认插件版本和下载源')`), false)
  await js('window.__finishPluginCheck()')
  await wait(`window.__slowCheckFinished`, '迟到的检查已返回')
  await capture('plugins-updating-dark')
  assert.ok(await js(`document.body.innerText.includes('更新中 0/2')`))
  await setViewport(page, 390, 844, true)
  await wait(
    `!!document.querySelector('button[aria-label="设置分类"]')?.offsetWidth`,
    '移动端插件管理'
  )
  await capture('plugins-updating-mobile')
  await setViewport(page, 1440, 900, false)
  await click('更新')
  await wait(`${pluginRows}.length === 2`, '更新中保留批次成员')
  for (const [phase, label] of [
    ['partial', '更新中 1/2'],
    ['failed', '重试失败项（1）']
  ]) {
    await click('设置分类：通用偏好')
    await js(`window.__pluginPhase = '${phase}'`)
    await click('设置分类：插件')
    await wait(`document.body.innerText.includes('${label}')`, `重新打开显示${label}`)
  }
  await click('重试失败项（1）')
  await wait(
    `window.__pluginBatches.length===2 && !document.body.innerText.includes('重试失败项') && !document.body.innerText.includes('更新中') && !document.body.innerText.includes('全部更新')`,
    '重试完成后隐藏按钮'
  )
  assert.deepEqual(await js('window.__pluginBatches'), [
    ['npm:update-layout-fixture@1.0.0', 'npm:current-layout-fixture@2.0.0'],
    ['npm:current-layout-fixture@2.0.0']
  ])
  await js('window.__settingsMockPluginRows = false')
  await click('Tibo 动态')
  await wait(
    `document.querySelector('[aria-label="检查间隔（秒）"]') !== null || [...document.querySelectorAll('label')].some(e=>e.textContent==='检查间隔（秒）')`,
    '真实Tibo首次配置'
  )
  assert.ok(await js("document.body.textContent.includes('开始监听')"))
  assert.equal(
    await js("[...document.querySelectorAll('summary')].some(e=>e.textContent==='更多设置')"),
    false
  )
  await capture('tibo-setup-dark')
  await input('检查间隔（秒）', '90')
  await input('保留动态（条）', '20')
  // Base UI 模型选择器保持真实页面行为。
  await click('选择翻译模型', true)
  await click('settings-fixture / Settings fixture', true)
  await click('开始监听')
  await wait(`document.body.textContent.includes('设置验收使用受控动态')`, '真实页面展示受控动态')
  await capture('tibo-reading-dark')
  assert.equal(requests.length, 0)
  await click('设置', false)
  await wait(`document.body.textContent.includes('保留动态（条）')`, 'Tibo独立设置')
  await capture('tibo-settings-dark')
  await input('检查间隔（秒）', '120')
  await click('设置分类：系统与数据')
  await wait(`document.body.innerText.includes('放弃未保存的设置？')`, '插件确认弹窗')
  const pluginColors = await js(dialogColors)
  assert.ok(
    pluginColors.length >= 2 && pluginColors.every((color) => color === background),
    `插件弹窗与宿主底色一致：${pluginColors}`
  )
  await capture('tibo-confirm-dark')
  await click('取消')
  await wait(`!document.body.innerText.includes('放弃未保存的设置？')`, '保留插件草稿')
  await input('检查间隔（秒）', '90')
  await click('取消')
  await click('设置分类：系统与数据')
  await capture('system-dark')
  await click('设置分类：通用偏好')
  await click('浅色')
  await wait(`!document.documentElement.classList.contains('dark')`, '切换浅色主题')
  await click('Tibo 动态')
  await capture('tibo-reading-light')
  await click('设置分类：项目默认')
  await wait(projectRow, '浅色项目列表')
  await click('project', true)
  await wait(projectMode, '浅色项目详情')
  await capture('project-defaults-light')
  await click('设置分类：模式')
  await wait(
    `document.querySelector('input[aria-label="模式名称"]')?.value === '代码审阅' && document.querySelector('textarea[aria-label="模式追加提示词"]')?.value.includes('CUSTOM_SETTINGS_E2E')`,
    '切回保留选中的自定义模式及专属正文'
  )
  await click('全局提示词', true)
  await wait(`!!document.querySelector('textarea[aria-label="全局提示词"]')`, '浅色模式编辑')
  await capture('global-prompt-light')
  await setViewport(page, 1280, 850, false)
  await js("document.documentElement.style.fontSize = '20px'")
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true)
  assert.equal(
    await js(
      'document.querySelector(\'[aria-label="模式"] footer\').getBoundingClientRect().bottom <= innerHeight'
    ),
    true
  )
  await capture('global-prompt-large-text')
  await js("document.documentElement.style.removeProperty('font-size')")
  await setViewport(page, 390, 844, true)
  assert.equal(await js('document.documentElement.scrollWidth <= innerWidth'), true)
  await wait(
    `document.querySelector('textarea[aria-label="全局提示词"]')?.offsetWidth > 0`,
    '切为窄屏后保留当前详情'
  )
  await click('提示词与模式')
  await capture('modes-mobile-list')
  await click('全局提示词', true)
  await wait(
    `document.querySelector('textarea[aria-label="全局提示词"]')?.getBoundingClientRect().width > 0`,
    '手机模式详情'
  )
  await capture('modes-mobile-editor')
  await setViewport(page, 1440, 900, false)
  await click('关闭弹窗')
  await wait(
    `!!document.querySelector('[data-work-id="${workId}"] [aria-label="能力模式：全开"]')`,
    '既有会话不被默认设置切换'
  )
  assert.equal((await api('/api/capability-mode-defaults/replace', { cwd })).status, 200)
  const inherited = await api('/api/work-sessions/add', { cwd })
  assert.equal(inherited.status, 201)
  const inheritedId = inherited.body.data.workSession.workId
  await wait(
    `!!document.querySelector('[data-testid="work-session-row-${inheritedId}"]')`,
    '新增继承会话'
  )
  await js(`document.querySelector('[data-testid="work-session-row-${inheritedId}"]').click()`)
  await wait(
    `!!document.querySelector('[data-work-id="${inheritedId}"] [aria-label="能力模式：代码审阅"]')`,
    '新会话采用全局默认'
  )
  await wait(
    `!!document.querySelector('[data-work-id="${inheritedId}"] textarea:not([disabled])')`,
    '新会话输入就绪'
  )
  await js(`document.querySelector('[data-work-id="${inheritedId}"] textarea').focus()`)
  await page.send('Input.insertText', { text: '确认当前模式可以运行。' })
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13
  })
  await page.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Enter',
    code: 'Enter',
    windowsVirtualKeyCode: 13
  })
  await wait(
    `document.querySelector('[data-work-id="${inheritedId}"]').textContent.includes('验证请求已完成')`,
    '真实 Provider 响应'
  )
  assert.equal(requests.length, 1)
  const requestText = JSON.stringify(requests[0].messages)
  assert.ok(requestText.includes('CUSTOM_SETTINGS_E2E'), '实际请求使用模式专属正文')
  assert.ok(!requestText.includes('GLOBAL_SETTINGS_E2E'), '专属正文不得再叠全局')
  assert.equal(
    (await api('/api/capability-mode-defaults/replace', { cwd, defaultMode: null })).status,
    200
  )
  assert.ok(
    await js(
      `!!document.querySelector('[data-work-id="${inheritedId}"] [aria-label="能力模式：代码审阅"]')`
    )
  )
  const explicitAll = await api('/api/work-sessions/add', { cwd })
  assert.equal(explicitAll.status, 201)
  const allId = explicitAll.body.data.workSession.workId
  await wait(
    `!!document.querySelector('[data-testid="work-session-row-${allId}"]')`,
    '新增明确全开会话'
  )
  await js(`document.querySelector('[data-testid="work-session-row-${allId}"]').click()`)
  await wait(
    `!!document.querySelector('[data-work-id="${allId}"] [aria-label="能力模式：全开"]')`,
    '项目明确全开覆盖全局'
  )
  assert.deepEqual(browserErrors, [])
  console.log(
    '通过：真实设置装配、独立Markdown保存、Source预览、默认层继承、冻结模型入口、真实Tibo浏览器包与受控动态'
  )
}
try {
  await mkdir(output, { recursive: true })
  await fixture()
  port = await reservePort()
  cdpPort = await reservePort()
  runtime = spawnE2eServer({
    projectRoot,
    agentDir,
    port,
    development: true,
    nextDirectory: join(buildRoot, 'next'),
    onOutput: (text) => {
      serverOutput = (serverOutput + text).slice(-300000)
    }
  })
  await waitForHttp(`http://127.0.0.1:${port}/api/health`, 120000, '隔离Pi Desk', () =>
    serverOutput.slice(-8000)
  )
  // Pi 服务已取得隔离环境；Chromium 的 Windows 目录解析需要真实系统环境。
  for (const [key, value] of Object.entries(browserHome)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  browser = spawnEdge(
    process.env.PI_DESK_E2E_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    cdpPort,
    join(isolatedRoot, 'browser')
  )
  await waitForBrowserReady(browser, cdpPort)
  page = await createCdpPage(cdpPort)
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__settingsCatalogRequests = 0
      window.__settingsFailCatalog = false
      window.__settingsMockPluginRows = false
      window.__pluginChecks = 0
      window.__pluginBatches = []
      const originalFetch = window.fetch.bind(window)
      window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input.url
        if (url.endsWith('/api/capability-modes/get')) {
          window.__settingsCatalogRequests += 1
          if (window.__settingsFailCatalog) {
            return Promise.resolve(new Response(JSON.stringify({ code: 500, msg: '候选目录暂不可用（受控测试）', data: null }), { status: 500, headers: { 'Content-Type': 'application/json' } }))
          }
        }
        if (window.__settingsMockPluginRows && url.endsWith('/api/plugins/batch')) {
          const {sources} = JSON.parse(init.body)
          window.__pluginBatches.push(sources)
          window.__pluginPhase = window.__pluginBatches.length === 1 ? 'running' : 'done'
          return window.fetch('/api/plugins/list',{...init,body:'{}'}).then(async res=>{
            const {data:snapshot}=await res.json()
            return Response.json({code:0,msg:'',data:{snapshot,results:sources.map(source=>({source,error:null}))}})
          })
        }
        if (window.__settingsMockPluginRows && url.endsWith('/api/plugins/list')) {
          const checking = JSON.parse(init.body).checkUpdates
          return originalFetch(input, init).then(async response => {
            const envelope = await response.clone().json()
            const base = envelope.data?.plugins?.[0]
            if (!base) return response
            envelope.data.plugins = [
              { ...base, source: 'npm:update-layout-fixture@1.0.0', pluginName: 'update-layout-fixture', version: '1.0.0', availableVersion: '1.1.0', updateAvailable: true, updateTag: 'latest' },
              { ...base, source: 'npm:current-layout-fixture@2.0.0', pluginName: 'current-layout-fixture', version: '2.0.0', availableVersion: null, updateAvailable: false, updateTag: 'latest' },
              { ...base, source: '/fixture/native-layout-fixture.ts', pluginName: 'native-layout-fixture', kind: 'extension', version: null, availableVersion: null, updateAvailable: false, updateTag: null }
            ]
            const slow = window.__pluginPhase === 'slow'
            if (checking) {
              window.__pluginChecks++
              if (slow) {
                await new Promise(resolve=>{window.__finishPluginCheck=resolve})
                window.__slowCheckFinished = true
              }
              if (window.__pluginPhase==='cached') {
                await new Promise(resolve=>{window.__finishPluginCheck=resolve})
                window.__pluginPhase='available'
              }
            }
            const [first,second]=envelope.data.plugins
            const phase=slow ? 'slow' : window.__pluginPhase
            if ((!checking && !phase) || phase==='cached') first.updateAvailable=null
            if (slow) {
              for (const item of [first,second]) Object.assign(item,{availableVersion:null,updateAvailable:checking ? false : null})
            }
            if (phase==='available') Object.assign(second,{updateAvailable:true,availableVersion:'2.1.0'})
            if (['running','partial','failed','done'].includes(phase)) {
              for (const item of [first,second]) Object.assign(item,{availableVersion:null,updateAvailable:null})
              if (phase==='running') first.operation={action:'update',phase:'checking',message:'正在确认插件版本和下载源'}
              else Object.assign(first,{version:'1.1.0',source:'npm:update-layout-fixture@1.1.0'})
              if (phase==='done') Object.assign(second,{version:'2.1.0',source:'npm:current-layout-fixture@2.1.0'})
              else second.operation={action:'update',phase:phase==='failed'?'failed':phase==='partial'?'applying':'queued',message:phase==='failed'?'插件下载失败':null}
            }
            return new Response(JSON.stringify(envelope), { status: response.status, headers: { 'Content-Type': 'application/json' } })
          })
        }
        return originalFetch(input, init)
      }
    `
  })
  page.events.set(
    'Runtime.exceptionThrown',
    new Set([
      (event) =>
        browserErrors.push(
          event.exceptionDetails?.exception?.description || event.exceptionDetails?.text
        )
    ])
  )
  await page.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  })
  await setViewport(page, 1440, 900, false)
  await navigate(page, `http://127.0.0.1:${port}/login`)
  assert.equal((await api('/api/system-prompt/get', {})).status, 401)
  assert.equal((await api('/api/auth/login', { password })).status, 200)
  await navigate(page, `http://127.0.0.1:${port}/`)
  await wait(
    `!!document.querySelector('[data-testid="work-session-row-${workId}"]')`,
    '会话列表加载',
    120000
  )
  await js(`document.querySelector('[data-testid="work-session-row-${workId}"]').click()`)
  await wait(
    `document.querySelector('[data-work-id="${workId}"] textarea') !== null`,
    '工作台就绪',
    120000
  )
  for (const [path, body] of [
    ['/api/system-prompt/get', { modeKey: 'missing-mode' }],
    ['/api/capability-mode-defaults/replace', { cwd: null, defaultMode: 'missing-mode' }],
    ['/api/capability-mode-defaults/get', { cwd: 'not-an-absolute-project' }],
    ['/api/capability-modes/replace', { modes: {}, promptContents: { 'missing-mode': 'no' } }],
    ['/api/system-prompt/replace', { content: 123 }]
  ]) {
    const rejected = await api(path, body)
    await put(
      join(output, 'last-rejection.json'),
      JSON.stringify({ path, body, rejected }, null, 2)
    )
    assert.equal(rejected.status, 400, `${path} 必须拒绝非法输入：${JSON.stringify(rejected.body)}`)
  }
  console.log('通过：新增接口真实 HTTP 非法输入均返回 400')
  if (!process.argv.includes('--contracts-only')) await scenario()
  success = true
} catch (error) {
  if (page) {
    await put(join(output, 'failure.png'), await screenshot(page)).catch(() => {})
    await put(join(output, 'failure-state.txt'), await js('document.body.innerText')).catch(
      () => {}
    )
  }
  await put(join(output, 'failure.txt'), error.stack || String(error))
  throw error
} finally {
  page?.close()
  const clean = async (action) => {
    try {
      await action()
    } catch (error) {
      cleanupErrors.push(String(error))
    }
  }
  if (browser) await clean(() => stopBrowserTree(browser, cdpPort))
  if (runtime) await clean(() => stopE2eServerTree(runtime))
  if (provider)
    await clean(async () => {
      provider.closeAllConnections()
      await new Promise((resolveClose, reject) =>
        provider.close((error) => (error ? reject(error) : resolveClose()))
      )
      await assertPortReleased(providerPort)
    })
  await put(join(output, 'server.log'), serverOutput)
  await put(
    join(output, 'result.json'),
    JSON.stringify(
      { success, browserErrors, providerRequests: requests.length, captures, cleanupErrors },
      null,
      2
    )
  )
  if (success && cleanupErrors.length === 0) {
    await rm(isolatedRoot, { recursive: true, force: true })
    await rm(buildRoot, { recursive: true, force: true })
  }
  console.log('验收目录：' + output)
  assert.deepEqual(cleanupErrors, [], '验证进程或端口清理失败')
}
