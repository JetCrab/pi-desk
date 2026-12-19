import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  prepareIsolatedPiDirectory,
  spawnE2eServer,
  stopE2eServerTree
} from './l4-e2e-server-runtime.mjs'
import {
  reservePort,
  waitForHttp,
  spawnEdge,
  waitForBrowserReady,
  createCdpPage,
  navigate,
  setViewport,
  waitFor,
  evaluate,
  clickAriaLabel,
  screenshot,
  stopBrowserTree
} from './l4-browser-cdp-runtime.mjs'

const projectRoot = resolve(import.meta.dirname, '..')
const task = `login-history-${process.pid}-${Date.now()}`
const root = join(projectRoot, 'temp/pi/login-activity', task)
const agentDir = join(root, 'agent')
const build = join(projectRoot, 'temp/build/login-activity', task)
const evidence = join(projectRoot, 'temp/run/login-activity', task)
const port = await reservePort()
const origin = `http://127.0.0.1:${port}`
const clientId = randomUUID()
const password = 'Fixture-login-password-74!'
let server,
  browser,
  page,
  browserPort,
  cookie = '',
  log = '',
  passed = false
async function post(path, body, headers = {}, status = 200) {
  const r = await fetch(origin + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Pi-Desk-Client-Id': clientId, ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000)
  })
  const json = await r.json()
  assert.equal(r.status, status, `${path}: ${json.msg}`)
  return { data: json.data, cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
const settings = (auth = cookie) =>
  post('/api/auth-settings/get', { includeActivity: true }, { Cookie: auth })
try {
  await prepareIsolatedPiDirectory(agentDir)
  await mkdir(join(agentDir, 'config'), { recursive: true })
  await mkdir(join(root, 'home'))
  await mkdir(evidence, { recursive: true })
  await writeFile(
    join(agentDir, 'settings.json'),
    JSON.stringify({ packages: [], enableInstallTelemetry: false })
  )
  await writeFile(
    join(agentDir, 'config/pi-desk-settings.json'),
    JSON.stringify({ region: { locale: 'zh-CN', timeZone: 'UTC' } })
  )
  server = spawnE2eServer({
    projectRoot,
    agentDir,
    port,
    development: true,
    nextDirectory: join(build, '.next'),
    environment: {
      HOME: join(root, 'home'),
      USERPROFILE: join(root, 'home'),
      PI_OFFLINE: '1',
      PI_DESK_STANDBY: '',
      PI_DESK_DESKTOP_CONFIG: '',
      PI_DESK_DESKTOP_EXECUTABLE: '',
      PI_DESK_MANAGED_RESTART: ''
    },
    onOutput: (text) => {
      log = (log + text).slice(-80000)
    }
  })
  await waitForHttp(origin + '/api/health', 120000, '隔离服务', () => log)
  assert.equal((await settings()).data.activity, undefined)
  await post('/api/auth-settings/replace', { password })
  await post('/api/auth-settings/get', { includeActivity: true }, {}, 401)
  cookie = (await post('/api/auth/login', { password }, { 'X-Real-IP': '192.0.2.99' })).cookie
  assert.ok(cookie)
  assert.equal((await settings()).data.activity.records[0].ip, '127.0.0.1')
  const policy = { mode: 'selected', peers: ['127.0.0.1'], header: 'x-real-ip' }
  await post(
    '/api/auth-settings/replace',
    { loginSource: policy },
    { Cookie: cookie, Origin: origin }
  )
  await post('/api/auth/login', { password: 'incorrect' }, { 'X-Real-IP': '192.0.2.43' }, 401)
  await post('/api/auth/login', { password }, { 'X-Real-IP': '192.0.2.42' })
  const records = (await settings()).data.activity.records
  assert.deepEqual(
    records.map(({ result, ip }) => [result, ip]),
    [
      ['success', '192.0.2.42'],
      ['wrong-password', '192.0.2.43'],
      ['success', '127.0.0.1']
    ]
  )
  browserPort = await reservePort()
  browser = spawnEdge(
    process.env.PI_DESK_E2E_BROWSER ??
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    browserPort,
    join(root, 'browser')
  )
  await waitForBrowserReady(browser, browserPort)
  page = await createCdpPage(browserPort)
  await page.send('Network.setCookie', {
    name: 'pi-desk-session',
    value: cookie.slice(cookie.indexOf('=') + 1),
    url: origin,
    httpOnly: true
  })
  await setViewport(page, 1280, 900, false)
  await navigate(page, origin)
  await waitFor(
    page,
    `!!document.querySelector('[aria-label="设置"]')`,
    '设置入口',
    () => log,
    60000
  )
  await clickAriaLabel(page, '设置')
  await clickAriaLabel(page, '设置分类：系统与数据')
  await evaluate(
    page,
    `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='访问保护').click()`
  )
  await waitFor(
    page,
    `document.querySelector('#login-activity-title')?.parentElement.parentElement.innerText.includes('192.0.2.43')`,
    '最近登录摘要',
    () => log
  )
  const section = `document.querySelector('#login-activity-title').closest('section')`
  assert.equal(await evaluate(page, `${section}.querySelector('details').open`), false)
  await evaluate(page, `${section}.querySelector('summary').click()`)
  assert.equal(await evaluate(page, `${section}.querySelectorAll('tbody tr').length`), 3)
  await evaluate(
    page,
    `document.documentElement.classList.add('dark');${section}.scrollIntoView({block:'center'})`
  )
  await writeFile(join(evidence, 'desktop.png'), await screenshot(page))
  console.log('桌面历史已验证，检查窄屏布局')
  let timer
  try {
    await Promise.race([
      (async () => {
        await setViewport(page, 390, 844, true)
        await waitFor(
          page,
          `document.documentElement.clientWidth <= 390 && !!document.querySelector('#login-activity-title')`,
          '窄屏登录记录'
        )
        await evaluate(
          page,
          `document.documentElement.classList.remove('dark');${section}.scrollIntoView({block:'center',behavior:'instant'})`
        )
        assert.equal(
          await evaluate(page, 'document.documentElement.scrollWidth <= innerWidth + 1'),
          true
        )
        const { data } = await page.send('Page.captureScreenshot', {
          format: 'png',
          fromSurface: true
        })
        await writeFile(join(evidence, 'mobile.png'), Buffer.from(data, 'base64'))
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('窄屏布局或截图超时')), 35000)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
  console.log('窄屏截图已生成，检查关闭保护后的历史访问')
  await post('/api/auth-settings/replace', { password: null }, { Cookie: cookie, Origin: origin })
  assert.equal((await settings()).data.activity, undefined)
  passed = true
  console.log('真实登录、默认与指定入口、历史查看权限、桌面和窄屏界面均通过：', evidence)
} finally {
  page?.close()
  if (browser) await stopBrowserTree(browser, browserPort)
  if (server) await stopE2eServerTree(server)
  if (passed) {
    await rm(root, { force: true, recursive: true })
    await rm(build, { force: true, recursive: true })
  } else {
    await writeFile(join(evidence, 'server.log'), log)
    console.error('失败现场', evidence)
  }
}
