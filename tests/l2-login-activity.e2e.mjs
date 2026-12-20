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
  clickText,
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
    join(agentDir, 'config/pi-desk.yaml'),
    JSON.stringify({ 'pi-desk': { settings: { region: { locale: 'zh-CN', timeZone: 'UTC' } } } })
  )
  server = spawnE2eServer({
    projectRoot,
    agentDir,
    port,
    development: true,
    managed: true,
    nextDirectory: join(build, '.next'),
    environment: {
      HOME: join(root, 'home'),
      USERPROFILE: join(root, 'home'),
      PI_OFFLINE: '1',
      PI_DESK_STANDBY: '',
      PI_DESK_DESKTOP_CONFIG: '',
      PI_DESK_DESKTOP_EXECUTABLE: ''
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
  const overview = `['环境备份与恢复','访问保护','关于','修改密码','当前版本'].every(text=>document.body.innerText.includes(text)) && document.querySelector('button[aria-label="登录记录"] time')?.dateTime === ${JSON.stringify(new Date(records[0].loggedInAt).toISOString())}`
  const history = `document.querySelector('[role="dialog"] table')`
  const passwordInput = `document.querySelector('input[autocomplete="new-password"]')`
  await waitFor(page, overview, '单页显示三组设置和最近成功登录时间', () => log)
  assert.ok(await evaluate(page, `!${history} && !${passwordInput}`))
  await waitFor(
    page,
    `document.querySelector('[aria-label="导出备份"]')?.disabled === false`,
    '受管备份入口就绪'
  )
  await evaluate(page, `document.documentElement.classList.add('dark')`)
  await writeFile(join(evidence, 'overview.png'), await screenshot(page))
  await evaluate(page, `document.querySelector('input[aria-label="搜索设置"]').focus()`)
  await page.send('Input.insertText', { text: '访问保护' })
  await waitFor(
    page,
    `!!document.querySelector('[aria-label="设置分类：访问保护"]')`,
    '搜索访问保护'
  )
  await clickAriaLabel(page, '设置分类：访问保护')
  await waitFor(
    page,
    `document.activeElement?.textContent.trim() === '访问保护' && ${overview}`,
    '搜索定位后保留其他两组设置'
  )
  await clickAriaLabel(page, '更多保护选项')
  await waitFor(page, `document.body.innerText.includes('关闭保护')`, '更多保护操作')
  await clickText(page, '关闭保护')
  await waitFor(page, `document.body.innerText.includes('关闭登录保护？')`, '关闭保护前确认')
  await clickText(page, '取消')
  await waitFor(
    page,
    `!document.body.innerText.includes('关闭登录保护？') && ${overview}`,
    '取消关闭保护'
  )
  await clickText(page, '修改密码')
  await waitFor(page, `!!${passwordInput}`, '按需显示改密表单')
  await clickText(page, '生成密码')
  await waitFor(page, `${passwordInput}?.value.length === 16`, '生成密码')
  await clickText(page, '取消')
  await waitFor(page, `!${passwordInput}`, '取消改密')
  await clickText(page, '修改密码')
  await waitFor(page, `${passwordInput}?.value === ''`, '再次改密不保留密码')
  await writeFile(join(evidence, 'password.png'), await screenshot(page))
  await clickText(page, '取消')
  await waitFor(page, `!${passwordInput}`, '回到设置页')
  await clickAriaLabel(page, '来源 IP 设置')
  await waitFor(
    page,
    `document.querySelector('[role="dialog"] textarea')?.value === '127.0.0.1'`,
    '显示已保存的来源设置'
  )
  await evaluate(
    page,
    `(() => {
    const select = document.querySelector('[role="dialog"] select')
    select.value = 'all'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`
  )
  await clickText(page, '保存来源设置')
  await waitFor(
    page,
    `document.activeElement?.textContent.trim() === '取消' && document.activeElement.closest('[role="dialog"]')?.innerText.includes('信任所有入口的转发头')`,
    '来源风险确认框获得焦点'
  )
  await clickText(page, '取消')
  await waitFor(
    page,
    `document.querySelector('[role="dialog"] select')?.disabled === false`,
    '取消确认后保留来源设置弹窗'
  )
  await clickText(page, '取消')
  await waitFor(page, `!document.querySelector('[role="dialog"] select')`, '取消来源设置')
  assert.deepEqual((await settings()).data.activity.source, policy)
  await clickAriaLabel(page, '登录记录')
  await waitFor(page, `${history}?.innerText.includes('192.0.2.43')`, '查看失败登录来源', () => log)
  assert.equal(await evaluate(page, `${history}.tBodies[0].rows.length`), 3)
  assert.ok(await evaluate(page, `${history}.innerText.includes('192.0.2.42')`))
  await writeFile(join(evidence, 'desktop.png'), await screenshot(page))
  console.log('桌面历史已验证，检查窄屏布局')
  let timer
  try {
    await Promise.race([
      (async () => {
        await setViewport(page, 390, 844, true)
        await waitFor(
          page,
          `document.documentElement.clientWidth <= 390 && !!${history}`,
          '窄屏登录记录'
        )
        await evaluate(page, `document.documentElement.classList.remove('dark')`)
        assert.equal(
          await evaluate(page, 'document.documentElement.scrollWidth <= innerWidth + 1'),
          true
        )
        assert.ok(await evaluate(page, `${history}.getBoundingClientRect().right <= innerWidth`))
        await writeFile(join(evidence, 'mobile.png'), await screenshot(page))
        await evaluate(
          page,
          `${history}.closest('[role="dialog"]').querySelector('[aria-label="关闭弹窗"]').click()`
        )
        await waitFor(page, `!${history} && ${overview}`, '关闭历史返回单页')
        await writeFile(join(evidence, 'mobile-overview.png'), await screenshot(page))
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('窄屏布局或截图超时')), 35000)
      })
    ])
  } finally {
    clearTimeout(timer)
  }
  await clickText(page, '备份范围')
  await waitFor(page, `document.body.innerText.includes('普通项目源码')`, '备份范围弹窗')
  await evaluate(
    page,
    `[...document.querySelectorAll('[role="dialog"]')].find(dialog => dialog.innerText.includes('普通项目源码')).querySelector('[aria-label="关闭弹窗"]').click()`
  )
  await waitFor(page, `!document.body.innerText.includes('普通项目源码')`, '关闭备份范围')
  await evaluate(
    page,
    `Object.defineProperty(navigator,'clipboard',{value:{writeText: async text => { window.copiedVersion = text }}}); true`
  )
  await clickAriaLabel(page, '复制版本号')
  await waitFor(
    page,
    `window.copiedVersion?.startsWith('v') && document.body.innerText.includes(window.copiedVersion) && document.body.innerText.includes('已复制版本号')`,
    '复制实际显示的版本号'
  )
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
