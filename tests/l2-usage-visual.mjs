import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'

import { assertPortReleased, spawnE2eServer, stopE2eServerTree } from './l4-e2e-server-runtime.mjs'

const execFileAsync = promisify(execFile)
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const edgePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const runId = `usage-visual-${process.pid}`
const testRoot = join(projectRoot, 'temp', 'pi', 'pi-desk-usage', runId)
const output = join(projectRoot, 'temp', 'run', 'usage-ui', runId)
const agentDir = join(testRoot, 'agent')
const projectDir = join(testRoot, '用量视觉项目')
const usagePackageDir = join(projectRoot, 'plugins', 'pi-desk-usage')
let sessionsDir = ''
const workSessionStorePath = join(agentDir, 'pi-desk', 'work-sessions.json')
const workId = 'usage-visual-work'
const password = 'Qq.445566'
const desktop = '桌面'
const mobile = '窄屏'

let appPort = 0
let cdpPort = 0
let serverRuntime
let browserProcess
let serverOutput = ''

function delay(milliseconds) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds))
}

async function reservePort() {
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  await new Promise((resolveClose, rejectClose) => {
    server.close((error) => (error ? rejectClose(error) : resolveClose()))
  })
  return address.port
}

function iso(value) {
  return new Date(value).toISOString()
}

function usage(prompt, output, cost, hitRate = 0.86) {
  const cacheRead = Math.round(prompt * hitRate)
  const input = prompt - cacheRead
  return {
    input,
    output,
    cacheRead,
    cacheWrite: 0,
    totalTokens: prompt + output,
    cost: {
      input: cost * 0.18,
      output: cost * 0.22,
      cacheRead: cost * 0.6,
      cacheWrite: 0,
      total: cost
    }
  }
}

function sessionBuilder(sessionId, cwd, timestamp, parentSession) {
  const entries = [
    {
      type: 'session',
      version: 3,
      id: sessionId,
      timestamp: iso(timestamp),
      cwd,
      ...(parentSession ? { parentSession } : {})
    }
  ]
  let parentId = null
  let nextId = 1
  return {
    add(type, timestampValue, value) {
      const id = nextId.toString(16).padStart(8, '0')
      nextId += 1
      entries.push({ type, id, parentId, timestamp: iso(timestampValue), ...value })
      parentId = id
      return id
    },
    text() {
      return `${entries.map((entry) => JSON.stringify(entry)).join('\n')}\n`
    }
  }
}

function addAssistant(
  builder,
  timestamp,
  prompt,
  output,
  cost,
  text,
  model = 'gpt-5.6-sol',
  hitRate = 0.86
) {
  return builder.add('message', timestamp, {
    message: {
      role: 'assistant',
      content: [{ type: 'text', text }],
      api: 'openai-responses',
      provider: 'my',
      model,
      usage: usage(prompt, output, cost, hitRate),
      stopReason: 'stop',
      timestamp
    }
  })
}

async function createFixture() {
  await Promise.all([
    mkdir(join(agentDir, 'sessions'), { recursive: true }),
    mkdir(dirname(workSessionStorePath), { recursive: true }),
    mkdir(projectDir, { recursive: true })
  ])
  process.env.PI_CODING_AGENT_DIR = agentDir
  process.env.PI_CODING_AGENT_SESSION_DIR = join(agentDir, 'sessions')
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const probe = SessionManager.create(projectDir)
  const probeFile = probe.getSessionFile()
  assert.ok(probeFile)
  sessionsDir = dirname(probeFile)
  await rm(probeFile, { force: true })

  await writeFile(
    join(agentDir, 'settings.json'),
    JSON.stringify({ packages: [usagePackageDir] }, null, 2),
    'utf8'
  )

  const now = Date.now()
  const mainSessionId = 'usage-visual-main'
  const mainFile = join(sessionsDir, `2026-08-26T00-00-00_${mainSessionId}.jsonl`)
  const childRoot = join(sessionsDir, 'subagents', mainSessionId)
  await mkdir(childRoot, { recursive: true })
  const childAFile = join(childRoot, 'usage-child-a.jsonl')
  const childBFile = join(childRoot, 'usage-child-b.jsonl')

  const childA = sessionBuilder('usage-child-a', projectDir, now - 17 * 60 * 60 * 1000, mainFile)
  childA.add('message', now - 17 * 60 * 60 * 1000, {
    message: {
      role: 'user',
      content: [{ type: 'text', text: '实现前端传输层' }],
      timestamp: now - 17 * 60 * 60 * 1000
    }
  })
  addAssistant(
    childA,
    now - 16.8 * 60 * 60 * 1000,
    52_000,
    3_200,
    0.18,
    '开始分析前端传输层。',
    'gpt-5.6-luna',
    0.62
  )
  addAssistant(
    childA,
    now - 15.6 * 60 * 60 * 1000,
    128_000,
    5_400,
    0.42,
    '完成协议梳理。',
    'gpt-5.6-luna',
    0.76
  )
  addAssistant(
    childA,
    now - 13.8 * 60 * 60 * 1000,
    236_000,
    8_100,
    0.77,
    '实现 Runtime。',
    'gpt-5.6-luna',
    0.88
  )
  addAssistant(
    childA,
    now - 11.4 * 60 * 60 * 1000,
    318_000,
    9_200,
    1.03,
    '完成联调和测试。',
    'gpt-5.6-luna',
    0.93
  )
  await writeFile(childAFile, childA.text(), 'utf8')

  const childB = sessionBuilder('usage-child-b', projectDir, now - 16.5 * 60 * 60 * 1000, mainFile)
  childB.add('message', now - 16.5 * 60 * 60 * 1000, {
    message: {
      role: 'user',
      content: [{ type: 'text', text: '实现 Node Runtime' }],
      timestamp: now - 16.5 * 60 * 60 * 1000
    }
  })
  addAssistant(
    childB,
    now - 16.2 * 60 * 60 * 1000,
    76_000,
    4_100,
    0.25,
    '读取 Node 端实现。',
    'gpt-5.6-luna',
    0.58
  )
  addAssistant(
    childB,
    now - 14.7 * 60 * 60 * 1000,
    174_000,
    6_600,
    0.57,
    '完成核心适配。',
    'gpt-5.6-luna',
    0.81
  )
  addAssistant(
    childB,
    now - 12.1 * 60 * 60 * 1000,
    282_000,
    8_400,
    0.91,
    '补充生命周期处理。',
    'gpt-5.6-luna',
    0.9
  )
  addAssistant(
    childB,
    now - 9.2 * 60 * 60 * 1000,
    398_000,
    10_200,
    1.3,
    '完成完整测试。',
    'gpt-5.6-luna',
    0.95
  )
  await writeFile(childBFile, childB.text(), 'utf8')

  const main = sessionBuilder(mainSessionId, projectDir, now - 21 * 60 * 60 * 1000)
  const firstUser = main.add('message', now - 21 * 60 * 60 * 1000, {
    message: {
      role: 'user',
      content: [{ type: 'text', text: '建设复杂 Electron 基础设施。' }],
      timestamp: now - 21 * 60 * 60 * 1000
    }
  })
  main.add('session_info', now - 20.9 * 60 * 60 * 1000, { name: '复杂上下文会话' })
  main.add('custom', now - 20.8 * 60 * 60 * 1000, {
    customType: 'context-ignore-state',
    data: {
      enabled: false,
      mode: 'user-turns',
      keepTurns: 3,
      updatedAt: now - 20.8 * 60 * 60 * 1000
    }
  })
  addAssistant(main, now - 20 * 60 * 60 * 1000, 92_000, 4_800, 0.31, '完成初始架构梳理。')
  addAssistant(main, now - 18.3 * 60 * 60 * 1000, 168_000, 6_200, 0.55, '明确基础设施边界。')
  main.add('message', now - 17.1 * 60 * 60 * 1000, {
    message: {
      role: 'toolResult',
      toolCallId: 'launch-a',
      toolName: 'agent',
      content: [{ type: 'text', text: 'started' }],
      details: {
        version: 1,
        kind: 'launch',
        taskId: 'usage-child-a-task',
        agentType: 'dev',
        title: '实现 Front 传输 Runtime',
        sessionFile: childAFile,
        startedAt: now - 17.1 * 60 * 60 * 1000
      },
      isError: false,
      timestamp: now - 17.1 * 60 * 60 * 1000
    }
  })
  main.add('message', now - 16.6 * 60 * 60 * 1000, {
    message: {
      role: 'toolResult',
      toolCallId: 'launch-b',
      toolName: 'agent',
      content: [{ type: 'text', text: 'started' }],
      details: {
        version: 1,
        kind: 'launch',
        taskId: 'usage-child-b-task',
        agentType: 'dev',
        title: '实现 Node 传输 Runtime',
        sessionFile: childBFile,
        startedAt: now - 16.6 * 60 * 60 * 1000
      },
      isError: false,
      timestamp: now - 16.6 * 60 * 60 * 1000
    }
  })
  addAssistant(main, now - 16.1 * 60 * 60 * 1000, 274_000, 7_400, 0.89, '主代理继续装配协议。')
  main.add('custom', now - 14.9 * 60 * 60 * 1000, {
    customType: 'context-ignore-state',
    data: {
      enabled: true,
      mode: 'user-turns',
      cutoffTimestamp: now - 20 * 60 * 60 * 1000,
      pendingUsageRefreshAfterTimestamp: now - 16.1 * 60 * 60 * 1000,
      estimatedContextTokens: 182_000,
      keepTurns: 3,
      updatedAt: now - 14.9 * 60 * 60 * 1000
    }
  })
  addAssistant(
    main,
    now - 14 * 60 * 60 * 1000,
    214_000,
    6_900,
    0.7,
    '忽略旧过程后继续。',
    'gpt-5.6-sol',
    0.9
  )
  addAssistant(main, now - 12 * 60 * 60 * 1000, 386_000, 8_800, 1.22, '上下文重新增长。')
  addAssistant(main, now - 10.6 * 60 * 60 * 1000, 526_000, 10_400, 1.68, '接近上下文阈值。')
  main.add('custom', now - 10.2 * 60 * 60 * 1000, {
    customType: 'context-ignore-state',
    data: {
      enabled: true,
      mode: 'user-turns',
      cutoffTimestamp: now - 14 * 60 * 60 * 1000,
      pendingUsageRefreshAfterTimestamp: now - 10.6 * 60 * 60 * 1000,
      estimatedContextTokens: 318_000,
      keepTurns: 3,
      updatedAt: now - 10.2 * 60 * 60 * 1000
    }
  })
  main.add('compaction', now - 10 * 60 * 60 * 1000, {
    summary: '压缩后的会话摘要',
    firstKeptEntryId: firstUser,
    tokensBefore: 526_000
  })
  addAssistant(
    main,
    now - 8.4 * 60 * 60 * 1000,
    68_000,
    4_100,
    0.24,
    '压缩后继续主任务。',
    'gpt-5.6-sol',
    0.84
  )
  main.add('message', now - 7.8 * 60 * 60 * 1000, {
    message: {
      role: 'assistant',
      content: [
        {
          type: 'toolCall',
          id: 'long-visual-bash',
          name: 'bash',
          arguments: { reasoning: '运行完整使用量验证' }
        }
      ],
      api: 'openai-responses',
      provider: 'my',
      model: 'gpt-5.6-sol',
      usage: usage(12_000, 1_200, 0.08),
      stopReason: 'toolUse',
      timestamp: now - 7.8 * 60 * 60 * 1000
    }
  })
  main.add('message', now - 7.5 * 60 * 60 * 1000, {
    message: {
      role: 'toolResult',
      toolCallId: 'long-visual-bash',
      toolName: 'bash',
      content: [{ type: 'text', text: '验证完成' }],
      isError: false,
      timestamp: now - 7.5 * 60 * 60 * 1000
    }
  })
  addAssistant(main, now - 5.2 * 60 * 60 * 1000, 126_000, 5_300, 0.43, '完成并行结果整合。')
  addAssistant(main, now - 1.2 * 60 * 60 * 1000, 198_000, 6_700, 0.66, '完成最终验证。')
  main.add('custom_message', now - 11 * 60 * 60 * 1000, {
    customType: 'pi-desk-subagent:completion:v1',
    content: 'Front 子代理已完成。',
    display: true,
    details: {
      version: 1,
      kind: 'terminal',
      taskId: 'usage-child-a-task',
      status: 'completed',
      endedAt: now - 11 * 60 * 60 * 1000,
      sessionFile: childAFile
    }
  })
  main.add('custom_message', now - 8.8 * 60 * 60 * 1000, {
    customType: 'pi-desk-subagent:completion:v1',
    content: 'Node 子代理已完成。',
    display: true,
    details: {
      version: 1,
      kind: 'terminal',
      taskId: 'usage-child-b-task',
      status: 'completed',
      endedAt: now - 8.8 * 60 * 60 * 1000,
      sessionFile: childBFile
    }
  })
  await writeFile(mainFile, main.text(), 'utf8')

  const monthlySessionAt = now - 3 * 24 * 60 * 60 * 1000
  const monthly = sessionBuilder('usage-monthly', projectDir, monthlySessionAt)
  monthly.add('message', monthlySessionAt, {
    message: {
      role: 'user',
      content: [{ type: 'text', text: '整理本月模型用量' }],
      timestamp: monthlySessionAt
    }
  })
  monthly.add('session_info', monthlySessionAt + 60_000, { name: '月度大用量会话' })
  addAssistant(
    monthly,
    monthlySessionAt + 120_000,
    123_456_789,
    1_234_567,
    18.4,
    '完成本月用量汇总。',
    'gpt-5.6-sol',
    0.72
  )
  await writeFile(
    join(sessionsDir, `monthly-${monthlySessionAt}-usage-monthly.jsonl`),
    monthly.text(),
    'utf8'
  )

  await writeFile(
    workSessionStorePath,
    `${JSON.stringify({ workSessions: [{ workId, cwd: projectDir, sessionId: mainSessionId }], pinnedCount: 0 }, null, 2)}\n`,
    'utf8'
  )
}

class CdpClient {
  constructor(socket) {
    this.socket = socket
    this.nextId = 1
    this.pending = new Map()
    this.events = new Map()
    socket.on('message', (data) => {
      const message = JSON.parse(data.toString('utf8'))
      if (message.id) {
        const pending = this.pending.get(message.id)
        if (!pending) return
        this.pending.delete(message.id)
        if (message.error) pending.reject(new Error(message.error.message))
        else pending.resolve(message.result)
        return
      }
      for (const listener of this.events.get(message.method) ?? []) listener(message.params)
    })
  }

  send(method, params = {}) {
    const id = this.nextId++
    return new Promise((resolveSend, rejectSend) => {
      this.pending.set(id, { resolve: resolveSend, reject: rejectSend })
      this.socket.send(JSON.stringify({ id, method, params }))
    })
  }

  once(method) {
    return new Promise((resolveEvent) => {
      const listeners = this.events.get(method) ?? new Set()
      const listener = (params) => {
        listeners.delete(listener)
        resolveEvent(params)
      }
      listeners.add(listener)
      this.events.set(method, listeners)
    })
  }

  close() {
    this.socket.close()
  }
}

async function waitForHttp(url, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // 服务仍在启动。
    }
    await delay(100)
  }
  throw new Error(`${label}启动超时\n${serverOutput}`)
}

async function createCdpPage(url) {
  const response = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT'
  })
  assert.equal(response.ok, true)
  const target = await response.json()
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await once(socket, 'open')
  const client = new CdpClient(socket)
  await client.send('Page.enable')
  await client.send('Runtime.enable')
  return client
}

async function navigate(client, url) {
  const loaded = client.once('Page.loadEventFired')
  await client.send('Page.navigate', { url })
  await loaded
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  })
  if (result.exceptionDetails)
    throw new Error(result.exceptionDetails.exception?.description ?? '页面脚本执行失败')
  return result.result.value
}

async function waitFor(client, expression, label, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await evaluate(client, expression)) return
    await delay(100)
  }
  const body = await evaluate(client, `document.body.innerText.slice(0, 5000)`)
  throw new Error(
    `等待页面状态超时：${label}\n--- DOM ---\n${body}\n--- Server ---\n${serverOutput}`
  )
}

async function clickText(client, text) {
  const clicked = await evaluate(
    client,
    `(() => { const target = [...document.querySelectorAll('button,[role="button"],[role="menuitem"]')].reverse().find((element) => element.textContent?.trim().includes(${JSON.stringify(text)})); if (!target) return false; target.click(); return true })()`
  )
  assert.equal(clicked, true, `未找到按钮：${text}`)
}

async function clickExactText(client, text) {
  const clicked = await evaluate(
    client,
    `(() => { const target = [...document.querySelectorAll('button,[role="button"],[role="menuitem"]')].reverse().find((element) => element.textContent?.trim() === ${JSON.stringify(text)}); if (!target) return false; target.click(); return true })()`
  )
  assert.equal(clicked, true, `未找到精确按钮：${text}`)
}

async function clickShortcut(client, text) {
  const result = await evaluate(
    client,
    `(() => {
      const buttons = [...document.querySelectorAll('button')];
      const target = buttons.find((element) => element.title === ${JSON.stringify(text)});
      if (target) target.click();
      return {
        clicked: Boolean(target),
        buttons: buttons.map((element) => ({
          text: element.textContent?.trim() ?? '',
          title: element.title,
          ariaLabel: element.getAttribute('aria-label')
        }))
      };
    })()`
  )
  assert.equal(
    result.clicked,
    true,
    `未找到快捷入口：${text}\n${JSON.stringify(result.buttons, null, 2)}`
  )
}

async function clickAriaLabel(client, label) {
  const clicked = await evaluate(
    client,
    `(() => { const target = document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)}); if (!target) return false; target.click(); return true })()`
  )
  assert.equal(clicked, true, `未找到操作：${label}`)
}

async function screenshot(client) {
  const result = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true })
  return Buffer.from(result.data, 'base64')
}

async function setViewport(client, width, height, mobile) {
  await client.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile
  })
}

async function stopBrowser() {
  if (browserProcess && browserProcess.exitCode === null && browserProcess.signalCode === null) {
    const exited = once(browserProcess, 'exit').catch(() => undefined)
    try {
      await execFileAsync('taskkill.exe', ['/PID', String(browserProcess.pid), '/T', '/F'], {
        windowsHide: true
      })
    } catch {
      // 浏览器可能已经退出。
    }
    await Promise.race([exited, delay(10_000)])
  }
  if (cdpPort > 0) await assertPortReleased(cdpPort)
}

async function publishScreenshots(values) {
  for (const [filePath, content] of values) {
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, content)
  }
}

async function main() {
  let client
  let failure
  const screenshots = new Map()
  try {
    await createFixture()
    appPort = await reservePort()
    cdpPort = await reservePort()
    process.env.PI_DESK_MANAGED_RESTART = '1'
    serverRuntime = spawnE2eServer({
      projectRoot,
      agentDir,
      port: appPort,
      development: true,
      onOutput: (output) => {
        serverOutput += output
      }
    })
    await waitForHttp(`http://127.0.0.1:${appPort}/api/health`, 40_000, 'Pi Desk')

    browserProcess = spawn(
      edgePath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${join(testRoot, 'edge-profile')}`,
        '--window-size=1440,900',
        'about:blank'
      ],
      { stdio: 'ignore', windowsHide: true }
    )
    await waitForHttp(`http://127.0.0.1:${cdpPort}/json/version`, 20_000, 'Edge CDP')
    client = await createCdpPage('about:blank')
    await navigate(client, `http://127.0.0.1:${appPort}/login`)
    const login = await evaluate(
      client,
      `fetch('/api/auth/login',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-Pi-Desk-Client-Id':'8f43b82e-3da5-40ba-8bbd-3541d1d779de'},body:JSON.stringify({password:${JSON.stringify(password)}})}).then(async response=>({ok:response.ok,body:await response.json()}))`
    )
    assert.equal(login.ok, true, login.body?.msg)

    await navigate(client, `http://127.0.0.1:${appPort}/`)
    await setViewport(client, 1440, 900, false)
    await waitFor(client, `document.querySelector('button[title="用量"]') !== null`, '用量应用入口')
    await clickText(client, '用量视觉项目')
    await evaluate(
      client,
      `document.querySelectorAll('nextjs-portal').forEach((element)=>{element.style.display='none'})`
    )
    await clickShortcut(client, '用量')
    const press = (text) => clickExactText(client, text)
    const capture = async (device, name) => {
      await evaluate(
        client,
        `(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await Promise.allSettled(document.getAnimations().filter(a=>a.effect.getComputedTiming().endTime<600).map(a=>a.finished));await new Promise(requestAnimationFrame)})()`
      )
      assert.ok(
        await evaluate(
          client,
          `document.documentElement.scrollWidth <= innerWidth+1 && [...document.querySelectorAll('[aria-label="模型用量内容"],[aria-label="会话分析内容"]')].every(e=>e.scrollWidth<=e.clientWidth+1)`
        ),
        name + ' 横向溢出'
      )
      screenshots.set(join(output, device, name + '.png'), await screenshot(client))
    }
    const dashboard = `document.querySelector('[data-usage-application]')`
    const ready = `${dashboard}?.querySelector('[aria-label="费用趋势"]') && document.querySelector('[data-usage-session="usage-visual-main"]') !== null`
    await waitFor(client, ready, '用量总览加载')
    await press('24 小时')
    assert.ok(await evaluate(client, `${dashboard}.innerText.includes('全部模型')`))
    await capture(desktop, '模型用量__24小时')
    assert.ok(await evaluate(client, ready), '重复选择时间范围不能清空图表')
    await clickText(client, '复杂上下文会话')
    await waitFor(
      client,
      `${dashboard}.innerText.includes('实现 Front 传输 Runtime') && ${dashboard}.innerText.includes('实现 Node 传输 Runtime')`,
      '子代理折叠展开'
    )
    await capture(desktop, '模型用量__展开代理')
    await press('按模型')
    await waitFor(client, `${dashboard}.innerText.includes('gpt-5.6-luna')`, '按模型展示')
    await capture(desktop, '模型用量__按模型')
    await press('按会话')
    await press('今天')
    await waitFor(
      client,
      `${dashboard}?.querySelector('[aria-label="费用趋势"]') != null && !${dashboard}.innerText.includes('正在加载')`,
      '今天'
    )
    await capture(desktop, '模型用量__今天')

    for (const device of [desktop, mobile]) {
      if (device === mobile) {
        await setViewport(client, 390, 844, true)
        await waitFor(
          client,
          `${dashboard}?.getBoundingClientRect().width<=390 && ${dashboard}.querySelector('[aria-label="刷新"][aria-busy="false"]')!==null`,
          '窄屏'
        )
        await press('24 小时')
        await waitFor(client, ready, '恢复 24 小时')
        await capture(device, '模型用量__24小时')
      }
      await press('7 天')
      await waitFor(
        client,
        `${dashboard}.querySelectorAll('[aria-label="费用趋势"] button').length===7 && ${dashboard}.innerText.includes('月度大用量会话')`,
        '七天数据'
      )
      await capture(device, '模型用量__7天')
      await press('逐日读数')
      await waitFor(client, `document.querySelectorAll('[data-usage-date]').length===7`, '逐日数据')
      await evaluate(
        client,
        `[...document.querySelectorAll('[data-usage-date]')].find(b=>b.innerText.includes('$18.40')).click()`
      )
      await waitFor(
        client,
        `${dashboard}.innerText.includes('月度大用量会话') && !${dashboard}.innerText.includes('复杂上下文会话')`,
        '选日筛选会话'
      )
      await press('按模型')
      await waitFor(
        client,
        `${dashboard}.innerText.includes('gpt-5.6-sol') && !${dashboard}.innerText.includes('gpt-5.6-luna')`,
        '模型与会话共用选段'
      )
      assert.ok(
        await evaluate(
          client,
          `document.querySelector('[aria-label="用量明细"]').innerText.includes('$18.40')`
        )
      )
      await press('30 天')
      await waitFor(
        client,
        `${dashboard}.querySelectorAll('[aria-label="费用趋势"] button').length===30 && ${dashboard}.innerText.includes('月度大用量会话')`,
        '30 天趋势'
      )
      await capture(device, '模型用量__30天')
      await press('本月')
      await waitFor(
        client,
        `document.querySelectorAll('[data-usage-calendar="month"] [data-usage-date]').length>=28 && !${dashboard}.innerText.includes('正在加载')`,
        '本月月历'
      )
      await capture(device, '模型用量__本月')
    }

    await press('24 小时')
    await waitFor(client, ready, '恢复 24 小时视图')

    await setViewport(client, 1440, 900, false)
    await clickAriaLabel(client, '关闭 模型用量')
    await clickAriaLabel(client, '更多操作')
    await waitFor(client, `document.body.innerText.includes('会话分析')`, '会话分析菜单')
    await clickText(client, '会话分析')
    const trend = `document.querySelector('[aria-label="总 Token趋势"]')!==null && document.querySelectorAll('[data-usage-marker]').length===3`
    const checkAnalysis = async (device) => {
      await waitFor(client, trend, '上下文和活动标记')
      await capture(device, '会话分析__趋势')
      await press('命中率')
      await waitFor(
        client,
        `document.querySelector('[aria-label="缓存命中率趋势"] button i')!==null`,
        '孤立命中率点'
      )
      await capture(device, '会话分析__命中率')
      await press('Token')
      await waitFor(client, trend, '返回 Token 趋势')
      await evaluate(
        client,
        `document.querySelector('[aria-label="总 Token趋势"] button[aria-label*="536K"]').click()`
      )
      await waitFor(
        client,
        `document.querySelector('[data-usage-selected="true"]')?.innerText.includes('$1.68')`,
        '选中时间段'
      )
      await clickText(client, '查看时段事件')
      await waitFor(
        client,
        `document.querySelector('[aria-label="会话活动列表"]')?.innerText.includes('$1.68')`,
        '仅查看选段事件'
      )
      await clickAriaLabel(client, '清除事件时段')
      await waitFor(
        client,
        `document.querySelector('[aria-label="会话活动列表"]')?.innerText.includes('运行完整使用量验证')`,
        '完整事件'
      )
      await capture(device, '会话分析__事件')
      await evaluate(
        client,
        `[...document.querySelectorAll('[aria-label="会话分析视图"] button')].find(b=>b.textContent==='代理').click()`
      )
      await waitFor(
        client,
        `document.querySelector('[aria-label="代理使用量"]')?.innerText.includes('实现 Node 传输 Runtime')`,
        '代理列表'
      )
      await capture(device, '会话分析__代理')
      await press('趋势')
      await waitFor(client, trend, '恢复全会话')
      const fullDuration = await evaluate(
        client,
        `document.querySelector('[data-usage-session-analysis]').innerText.split('全会话 · ')[1].split('\\n')[0]`
      )
      await evaluate(
        client,
        `document.querySelector('[aria-label="总 Token趋势"] button[aria-label*="536K"]').click()`
      )
      await press('放大此段')
      await waitFor(client, `document.body.innerText.includes('返回全会话')`, '放大时段')
      assert.ok(
        await evaluate(
          client,
          `document.body.innerText.includes(${JSON.stringify('全会话 · ' + fullDuration)})`
        )
      )
      await press('返回全会话')
      await waitFor(client, trend, '退出放大')
      await clickAriaLabel(client, '代理筛选：全部代理')
      await waitFor(
        client,
        `(() => {
        const box = document.querySelector('[aria-label="代理筛选"] input')
        if (!box) return false
        const rect = box.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        return rect.width > 0 && rect.right <= innerWidth && hit?.closest('label')?.contains(box) === true
      })()`,
        '代理筛选弹层完整展开并可点击'
      )
      await evaluate(client, `document.querySelector('[aria-label="代理筛选"] input').click()`)
      await waitFor(client, `document.body.innerText.includes('已选 2 个代理')`, '多选子代理')
      await press('全部代理')
      await clickAriaLabel(client, '代理筛选：全部代理')
    }
    await checkAnalysis(desktop)

    await setViewport(client, 390, 844, true)
    if (
      !(await evaluate(client, `document.querySelector('[data-usage-session-analysis]') !== null`))
    ) {
      await clickAriaLabel(client, '更多操作')
      await waitFor(client, `document.body.innerText.includes('会话分析')`, '移动端会话分析菜单')
      await clickText(client, '会话分析')
    }
    await checkAnalysis(mobile)
    await publishScreenshots(screenshots)
    console.log('用量与会话分析截图：', output)
  } catch (error) {
    failure = error
    if (client) {
      await mkdir(output, { recursive: true })
      await publishScreenshots(screenshots).catch(console.error)
      await Promise.race([
        screenshot(client).then((image) => writeFile(join(output, 'failure.png'), image)),
        delay(3000)
      ]).catch(console.error)
      console.error('截图现场：', output)
    }
  } finally {
    const cleanupErrors = []
    try {
      client?.close()
    } catch (error) {
      cleanupErrors.push(error)
    }
    try {
      await stopBrowser()
    } catch (error) {
      cleanupErrors.push(error)
    }
    try {
      if (serverRuntime) await stopE2eServerTree(serverRuntime)
    } catch (error) {
      cleanupErrors.push(error)
    }
    try {
      if (appPort > 0) await assertPortReleased(appPort)
    } catch (error) {
      cleanupErrors.push(error)
    }
    try {
      await rm(testRoot, { recursive: true, force: true })
    } catch (error) {
      cleanupErrors.push(error)
    }
    const errors = [...(failure ? [failure] : []), ...cleanupErrors]
    if (errors.length > 0) throw new AggregateError(errors, '用量视觉验收失败')
  }
}

await main()
