import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  createCdpPage,
  evaluate,
  navigate,
  reservePort,
  spawnEdge,
  stopBrowserTree,
  waitFor,
  waitForBrowserReady,
  waitForHttp
} from './l4-browser-cdp-runtime.mjs'
import {
  isolatedPiEnvironment,
  prepareIsolatedPiDirectory,
  spawnE2eServer,
  stopE2eServerTree
} from './l4-e2e-server-runtime.mjs'

const projectRoot = resolve(import.meta.dirname, '..')
const task = `focus-return-${process.pid}-${Date.now()}`
const run = join(projectRoot, 'temp/run/focus-navigation', task)
const build = join(projectRoot, 'temp/build/focus-navigation', task)
const fixture = join(projectRoot, 'temp/pi/focus-navigation', task)
const agentDir = join(fixture, 'agent')
const cdpPort = await reservePort()
const port = await reservePort()
const origin = `http://127.0.0.1:${port}`
let server
let browser
let page
let output = ''
let passed = false

async function prepareDiagram() {
  await prepareIsolatedPiDirectory(agentDir)
  Object.assign(process.env, isolatedPiEnvironment(agentDir))
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const cwd = join(fixture, 'project')
  await mkdir(cwd)
  const session = SessionManager.create(cwd)
  session.appendMessage({ role: 'user', content: '展示时序图', timestamp: Date.now() })
  session.appendMessage({
    role: 'assistant',
    content: [
      {
        type: 'text',
        text: '```mermaid\nsequenceDiagram\n  Client->>Server: Request\n  Server-->>Client: Response\n```'
      }
    ],
    api: 'openai-completions',
    provider: 'fixture',
    model: 'fixture',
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
  await mkdir(join(agentDir, 'pi-desk'), { recursive: true })
  await writeFile(
    join(agentDir, 'pi-desk/work-sessions.json'),
    JSON.stringify({
      workSessions: [{ workId: 'diagram', cwd, sessionId: session.getSessionId() }],
      pinnedCount: 1
    })
  )
  await writeFile(
    join(agentDir, 'pi-desk-settings.json'),
    JSON.stringify({ region: { locale: 'zh-CN', timeZone: 'UTC' } })
  )
}

async function key(key, windowsVirtualKeyCode, modifiers = 0) {
  const event = { key, code: key, windowsVirtualKeyCode, modifiers }
  await page.send('Input.dispatchKeyEvent', {
    ...event,
    type: 'keyDown',
    ...(key === 'Enter' ? { text: '\r' } : {})
  })
  await page.send('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
}

const expand = `document.querySelector('[aria-label="全屏查看图表"]')`
const download = `document.querySelector('[aria-label="下载图表"]')`
const hasOutline = `getComputedStyle(document.activeElement).outlineStyle !== 'none'`

async function dismissFromPointer(button, role) {
  const point = await evaluate(
    page,
    `(() => {
    const {x,y,width,height} = ${button}.getBoundingClientRect();
    return {x: x + width / 2, y: y + height / 2};
  })()`
  )
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point })
  await waitFor(page, `getComputedStyle(${button}).opacity === '1'`, '悬停显示工具栏')
  for (const type of ['mousePressed', 'mouseReleased']) {
    await page.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
  }
  const popup = `document.querySelector('[role="${role}"]')`
  await waitFor(page, `Boolean(${popup})`, `打开 ${role}`)
  await key('Escape', 27)
  await waitFor(page, `!${popup} && document.activeElement === ${button}`, `${role} 关闭并恢复焦点`)
  assert.equal(await evaluate(page, hasOutline), false, `${role} 关闭后没有焦点框`)
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 })
  await waitFor(page, `getComputedStyle(${button}).opacity === '0'`, '移开鼠标后工具栏隐藏')
}

try {
  await mkdir(run, { recursive: true })
  await prepareDiagram()
  server = spawnE2eServer({
    projectRoot,
    agentDir,
    port,
    development: true,
    nextDirectory: build,
    onOutput: (chunk) => {
      output = (output + chunk).slice(-100000)
    }
  })
  await waitForHttp(`${origin}/api/health`, 90000, 'Pi Desk', () => output)
  browser = spawnEdge(
    process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    cdpPort,
    join(run, 'browser')
  )
  await waitForBrowserReady(browser, cdpPort)
  page = await createCdpPage(cdpPort)
  await navigate(page, `${origin}/`)
  await waitFor(page, `Boolean(${expand})`, '图表渲染', () => output.slice(-3000), 60000)
  await dismissFromPointer(download, 'menu')
  await dismissFromPointer(expand, 'dialog')
  await key('Tab', 9, 8)
  await waitFor(
    page,
    `document.activeElement === ${download} && ${hasOutline}`,
    'Shift+Tab 恢复键盘焦点框'
  )
  await key('Tab', 9)
  await waitFor(page, `document.activeElement === ${expand} && ${hasOutline}`, 'Tab 定位放大按钮')
  await key('Enter', 13)
  await waitFor(page, `Boolean(document.querySelector('[role="dialog"]'))`, '键盘放大')
  await key('Escape', 27)
  await waitFor(
    page,
    `document.activeElement === ${expand} && ${hasOutline}`,
    '键盘关闭后保留焦点框'
  )
  passed = true
  console.info('通过：鼠标打开菜单和弹窗后 Esc 无残留，键盘导航和恢复焦点正常')
} finally {
  page?.close()
  try {
    if (browser) await stopBrowserTree(browser, cdpPort)
  } finally {
    if (server) await stopE2eServerTree(server)
  }
  if (passed) {
    for (const path of [run, build, fixture]) await rm(path, { recursive: true, force: true })
  } else {
    await writeFile(join(run, 'server.log'), output)
    console.error('现场：', run)
  }
}
