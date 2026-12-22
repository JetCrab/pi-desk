import assert from 'node:assert/strict'
import { randomBytes, scryptSync } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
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
import { spawnE2eServer, stopE2eServerTree } from './l4-e2e-server-runtime.mjs'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const runId = `skills-edit-guard-${Date.now()}-${process.pid}`
const testRoot = join(projectRoot, 'temp/pi/skills-settings-e2e', runId)
const evidence = join(projectRoot, 'temp/run/skills-settings-e2e', runId)
const buildRoot = join(projectRoot, 'temp/build/skills-settings-e2e', runId)
const browserHome = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE }
const password = 'Qq.445566'
const agentDir = join(testRoot, 'agent')
const projectA = join(testRoot, 'projects', '订单服务')
const projectB = join(testRoot, 'projects', '移动应用')
const entryA = join(projectA, '.pi/skills/release-guide/SKILL.md')
const referenceA = join(dirname(entryA), 'references/check.md')
const releaseDescription =
  '订单服务的发布说明、检查清单与辅助脚本。发布前核对测试结果和变更范围，发布后记录验证结果。'
const entryGlobal = join(agentDir, 'skills/global-notes/SKILL.md')
const managedRoot = join(agentDir, 'npm/node_modules/@skills-fixture/catalog')
const entryManaged = join(managedRoot, 'skills/managed-notes/SKILL.md')
let success = false
let serverRuntime
let browser
let client
let appPort = 0
let cdpPort = 0
let serverOutput = ''

async function put(path, content) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}
function skill(name, description, body) {
  return `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`
}
async function fixture() {
  process.env.TSX_TSCONFIG_PATH = join(projectRoot, 'tsconfig.json')
  process.env.NODE_PATH = ''
  process.env.PI_CODING_AGENT_DIR = agentDir
  process.env.PI_CODING_AGENT_SESSION_DIR = join(agentDir, 'sessions')
  process.env.HOME = join(agentDir, 'home')
  process.env.USERPROFILE = join(agentDir, 'home')
  process.env.PI_OFFLINE = '1'
  await mkdir(join(agentDir, 'sessions'), { recursive: true })
  await mkdir(join(agentDir, 'home'), { recursive: true })
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
  await put(
    join(agentDir, 'config/pi-desk.yaml'),
    `pi-desk:\n  auth:\n    passwordHash: "scrypt:${salt.toString('hex')}:${hash.toString('hex')}"\n`
  )
  await put(join(agentDir, 'pi-desk/auth-session-key'), randomBytes(32).toString('hex'))
  await mkdir(join(projectA, '.git'), { recursive: true })
  await mkdir(join(projectB, '.git'), { recursive: true })
  await put(
    entryA,
    skill(
      'release-guide',
      releaseDescription,
      '# 发布说明\n\n## 发布前检查\n\n- 检查测试结果\n- 核对变更范围\n- 阅读 references/check.md\n\n## 相关文件\n\n| 文件 | 用途 |\n| --- | --- |\n| `references/check.md` | 发布检查清单 |\n| `scripts/release.mjs` | 发布辅助脚本 |'
    )
  )
  for (const [name, description] of [
    ['review-changes', '检查订单状态变化与接口兼容性。'],
    ['testing', '验证创建订单、取消和退款流程。'],
    ['ui-review', '检查订单详情页在桌面端和移动端的排版与文字可读性。'],
    ['weekly-notes', '整理本周进展。']
  ]) {
    await put(
      join(projectA, '.pi/skills', name, 'SKILL.md'),
      skill(name, description, `# ${name}\n\n${description}`)
    )
  }
  await put(referenceA, '\uFEFF# 发布检查清单\r\n\r\n这里是待维护的项目参考文件。\r\n')
  await put(
    join(dirname(entryA), 'scripts/release.mjs'),
    'export const releaseTarget = "staging"\n'
  )
  await put(join(dirname(entryA), 'assets/config.json'), '{"environment":"staging"}\n')
  await put(join(dirname(entryA), 'assets/unsupported.bin'), Buffer.from([0, 255, 0]))
  await put(
    entryGlobal,
    skill(
      'global-notes',
      '所有项目共用的工作说明',
      '# 全局说明\n\n此内容来自独立的测试 Agent 目录。'
    )
  )
  await put(
    join(projectB, '.agents/skills/mobile-check/SKILL.md'),
    skill('mobile-check', '移动应用的界面检查说明', '# 移动应用\n')
  )
  await put(
    entryManaged,
    skill('managed-notes', '包管理器维护的只读技能', '# 包内资源\n\n此文件应保持只读。')
  )
  await put(
    join(managedRoot, 'package.json'),
    JSON.stringify({
      name: '@skills-fixture/catalog',
      version: '1.0.0',
      pi: { skills: ['skills'] }
    })
  )
  await put(
    join(agentDir, 'npm/package.json'),
    JSON.stringify({ dependencies: { '@skills-fixture/catalog': '1.0.0' } })
  )
  await put(
    join(agentDir, 'settings.json'),
    JSON.stringify({
      packages: ['npm:@skills-fixture/catalog'],
      defaultProjectTrust: 'always',
      enableInstallTelemetry: false
    })
  )
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const records = []
  for (const [index, cwd] of [projectA, projectA, projectB].entries()) {
    const session = SessionManager.create(cwd)
    session.appendMessage({
      role: 'user',
      content: [{ type: 'text', text: `Skills 编辑验收会话 ${index + 1}` }],
      timestamp: Date.now()
    })
    session.appendMessage({
      role: 'assistant',
      content: [{ type: 'text', text: '工作区已准备好，可以打开设置管理 Skills。' }],
      api: 'openai-responses',
      provider: 'test',
      model: 'test-model',
      usage: {
        input: 10,
        output: 10,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 20,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
      },
      stopReason: 'stop',
      timestamp: Date.now()
    })
    records.push({ workId: `skills-work-${index}`, cwd, sessionId: session.getSessionId() })
  }
  await put(
    join(agentDir, 'pi-desk/work-sessions.json'),
    JSON.stringify({ workSessions: records, pinnedCount: 0 })
  )
}

async function click(label) {
  const result = await evaluate(
    client,
    `(() => {
    const target = [...document.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === ${JSON.stringify(label)} && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0);
    if (!target || target.disabled) return false; target.click(); return true;
  })()`
  )
  assert.equal(result, true, `操作不可用：${label}`)
}
async function clickText(text) {
  const result = await evaluate(
    client,
    `(() => {
    const target = [...document.querySelectorAll('button')].reverse().find(e => e.textContent.trim() === ${JSON.stringify(text)} && e.getBoundingClientRect().width > 0 && !e.disabled);
    if (!target) return false; target.click(); return true;
  })()`
  )
  assert.equal(result, true, `按钮不可用：${text}`)
}
async function wait(expression, label, timeout = 30000) {
  await waitFor(client, expression, label, () => serverOutput.slice(-12000), timeout)
}
async function waitReading(text) {
  await wait(
    `document.querySelector('[aria-label="Skills 管理"] [data-testid="markdown-preview"]')?.textContent.includes(${JSON.stringify(text)}) && !document.querySelector('[aria-label="正在切换文件"]')`,
    `阅读区展示 ${text}`
  )
}
async function checkSummary() {
  assert.equal(
    await evaluate(
      client,
      `(() => {
    const item = document.querySelector('[aria-label="Skill：release-guide"]')
    const summary = [...item.querySelectorAll('span')].find(e => e.textContent === ${JSON.stringify(releaseDescription)})
    if (!summary || !summary.clientWidth) return false
    const style = getComputedStyle(summary)
    return summary.scrollWidth > summary.clientWidth && style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap' && item.title.includes(summary.textContent)
  })()`
    ),
    true,
    '目录的长说明占一行，超出省略，可悬停读全文'
  )
}
async function waitEditor(text) {
  await wait(
    `document.querySelector('[aria-label="Skill 文件编辑器"]') !== null && document.querySelector('[aria-label="正在切换文件"]') === null && document.querySelector('[aria-label="Skills 管理"]')?.textContent.includes(${JSON.stringify(text)})`,
    `Monaco 展示 ${text}`,
    60000
  )
}
async function key(key, code, modifiers = 0, windowsVirtualKeyCode) {
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    modifiers,
    windowsVirtualKeyCode
  })
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code,
    modifiers,
    windowsVirtualKeyCode
  })
}
async function edit(content, composition = false) {
  assert.equal(
    await evaluate(
      client,
      `(() => { const e = document.querySelector('[aria-label="Skill 文件编辑器"]'); if (!e) return false; e.focus(); return true; })()`
    ),
    true
  )
  await key('a', 'KeyA', 2, 65)
  if (composition) {
    const title = '中文技能编辑'
    const [before, after] = content.split(title)
    await client.send('Input.insertText', { text: before })
    await wait(
      `document.querySelector('[data-testid="code-editor"]')?.innerText.includes('移动端中文输入已验证')`,
      '组合前显示输入的元数据',
      5000
    )
    for (const text of ['中文草稿', title]) {
      await client.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length
      })
    }
    await client.send('Input.insertText', { text: title })
    await client.send('Input.insertText', { text: after })
    await wait(
      `document.querySelector('[data-testid="code-editor"]')?.innerText.includes('${title}')`,
      '编辑区展示已提交的中文标题',
      5000
    )
  } else {
    await client.send('Input.insertText', { text: content })
  }
  await wait(
    `document.querySelector('[aria-label="保存 Skill 文件"]')?.disabled === false`,
    '编辑后出现未保存状态'
  )
}
async function save(shortcut = false) {
  if (shortcut) await key('s', 'KeyS', 2, 83)
  else await click('保存 Skill 文件')
  if (shortcut) {
    await wait(
      `document.querySelector('[aria-label="文件已保存"]') !== null && document.querySelector('[aria-label="保存 Skill 文件"]')?.disabled === true && !document.querySelector('[aria-label="Skills 管理"] [role="alert"]')`,
      '快捷键保存成功，继续编辑'
    )
  } else {
    await waitReading('中文技能编辑')
  }
}
async function capture(name, condition) {
  await wait(
    `(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(e => e.getBoundingClientRect().width > 0);
    return dialogs.every(e => Number(getComputedStyle(e).opacity) === 1 && e.getAnimations().every(a => a.playState === 'finished' || a.playState === 'idle'));
  })()`,
    '弹层进入稳定展示状态'
  )
  const bytes = await screenshot(client)
  await put(join(evidence, `${condition}-${name}.png`), bytes)
}
async function api(path, body) {
  return evaluate(
    client,
    `fetch(${JSON.stringify(path)}, {method:'POST',headers:{'Content-Type':'application/json','X-Pi-Desk-Client-Id':'58b39190-466c-449c-bdce-52743d3c420e'},body:JSON.stringify(${JSON.stringify(body)})}).then(async r=>({status:r.status,body:await r.json()}))`
  )
}

async function main() {
  try {
    await fixture()
    appPort = await reservePort()
    cdpPort = await reservePort()
    serverRuntime = spawnE2eServer({
      projectRoot,
      agentDir,
      port: appPort,
      development: true,
      nextDirectory: join(buildRoot, 'next'),
      onOutput: (text) => {
        serverOutput = (serverOutput + text).slice(-150000)
      }
    })
    await waitForHttp(
      `http://127.0.0.1:${appPort}/api/health`,
      60000,
      'Pi Desk',
      () => serverOutput
    )
    for (const [key, value] of Object.entries(browserHome)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    browser = spawnEdge(
      process.env.PI_DESK_E2E_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      cdpPort,
      join(testRoot, 'edge-profile')
    )
    await waitForBrowserReady(browser, cdpPort)
    client = await createCdpPage(cdpPort)
    await client.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        window.__skillsErrors = []
        window.__skillsHoldFileGet = false
        window.__skillsReleaseFileGet = null
        const __skillsOriginalFetch = window.fetch.bind(window)
        window.fetch = (input, init) => {
          const url = typeof input === 'string' ? input : input.url
          if (window.__skillsHoldFileGet && url.includes('/api/skill-files/get')) {
            return new Promise((resolve, reject) => {
              window.__skillsReleaseFileGet = () => {
                window.__skillsHoldFileGet = false
                window.__skillsReleaseFileGet = null
                __skillsOriginalFetch(input, init).then(resolve, reject)
              }
            })
          }
          return __skillsOriginalFetch(input, init)
        }
        window.addEventListener('error', (event) => window.__skillsErrors.push(event.message))
        window.addEventListener('unhandledrejection', (event) => window.__skillsErrors.push(String(event.reason)))
      `
    })
    await client.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
    })
    await setViewport(client, 1440, 900, false)
    await navigate(client, `http://127.0.0.1:${appPort}/login`)
    const unauthenticated = await api('/api/skills/list', { cwd: null })
    assert.equal(unauthenticated.status, 401)
    const login = await api('/api/auth/login', { password })
    assert.equal(login.status, 200)
    await navigate(client, `http://127.0.0.1:${appPort}/`)
    await wait(
      `document.querySelector('[data-testid="work-session-row-skills-work-0"]') !== null`,
      '会话列表初始化',
      60000
    )
    await evaluate(
      client,
      `document.querySelector('[data-testid="work-session-row-skills-work-0"]').click()`
    )
    await wait(
      `document.querySelector('[data-work-id="skills-work-0"] textarea') !== null`,
      '工作区初始化',
      60000
    )
    await click('设置')
    await click('设置分类：Skills')
    await waitReading(releaseDescription)
    await checkSummary()
    await click('Skill：testing')
    await waitReading('验证创建订单')
    await click('设置分类：MCP')
    await wait(`!!document.querySelector('[aria-label="MCP"]')?.offsetHeight`, '切换到 MCP')
    const testingFile = join(projectA, '.pi/skills/testing/SKILL.md')
    const originalTesting = await readFile(testingFile, 'utf8')
    await put(testingFile, `${originalTesting}\n外部更新的测试内容\n`)
    await evaluate(client, `window.__skillsHoldFileGet = true`)
    await click('设置分类：Skills')
    await wait(`!!window.__skillsReleaseFileGet`, '切回后后台核对文件')
    assert.equal(
      await evaluate(
        client,
        `document.querySelector('[aria-label="Skill：testing"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('[data-testid="markdown-preview"]')?.innerText.includes('验证创建订单') && !document.body.innerText.includes('正在读取目录')`
      ),
      true,
      '等待刷新时保留非首项及正文'
    )
    await evaluate(client, `window.__skillsReleaseFileGet(); true`)
    await waitReading('外部更新的测试内容')
    await put(testingFile, originalTesting)
    await click('Skill：release-guide')
    await waitReading(releaseDescription)
    assert.equal(
      await evaluate(
        client,
        `!document.querySelector('[aria-label="Skill 文件编辑器"]') && !document.querySelector('[aria-label="Skill：global-notes"]')`
      ),
      true
    )
    await capture('分栏阅读', '桌面')
    const dark = await evaluate(client, `document.documentElement.classList.contains('dark')`)
    await evaluate(client, `document.documentElement.classList.toggle('dark', !${dark})`)
    await capture('分栏阅读', dark ? '亮色' : '暗色')
    await evaluate(
      client,
      `document.documentElement.classList.toggle('dark', ${dark}); document.documentElement.style.fontSize='125%'`
    )
    await checkSummary()
    await capture('文字放大', '桌面')
    await evaluate(client, `document.documentElement.style.removeProperty('font-size')`)
    await click('切换项目')
    await wait(`document.body.innerText.includes('2 个项目')`, '同 cwd 多会话只显示一个项目')
    assert.equal(
      await evaluate(
        client,
        `[...document.querySelectorAll('[aria-label="项目 Skills：订单服务"]')].filter(e=>e.getBoundingClientRect().width>0).length`
      ),
      1
    )

    await click('项目 Skills：移动应用')
    await waitReading('移动应用的界面检查说明')
    await click('切换项目')
    await wait(
      `document.querySelector('[aria-label="项目 Skills：订单服务"]') !== null`,
      '支持切回项目'
    )
    await click('项目 Skills：订单服务')
    await waitReading('发布前检查')
    await evaluate(client, `document.querySelector('[aria-label="搜索项目或 Skill"]').focus()`)
    await client.send('Input.insertText', { text: 'mobile-check' })
    await wait(
      `document.querySelector('[aria-label="Skill：mobile-check"]')?.getBoundingClientRect().width > 0`,
      '搜索加载其他项目 Skills 并保留分组'
    )
    await key('a', 'KeyA', 2, 65)
    await key('Backspace', 'Backspace', 0, 8)
    await wait(
      `document.querySelector('[aria-label="Skill：release-guide"]')?.getBoundingClientRect().width > 0`,
      '清空搜索恢复项目目录'
    )

    const global = await api('/api/skills/list', { cwd: null })
    assert.equal(global.body.code, 0)
    assert.equal(
      global.body.data.skills.some((item) => item.name === 'release-guide'),
      false
    )
    const project = await api('/api/skills/list', { cwd: projectA })
    assert.deepEqual(project.body.data.skills.map((item) => item.name).sort(), [
      'release-guide',
      'review-changes',
      'testing',
      'ui-review',
      'weekly-notes'
    ])
    assert.equal((await api('/api/skills/list', { cwd: testRoot })).status, 409)
    assert.equal(
      (await api('/api/skill-files/get', { cwd: projectA, skillPath: entryA, path: '../secret' }))
        .status,
      400
    )
    const replaced = await api('/api/skill-files/replace', {
      cwd: null,
      skillPath: entryManaged,
      path: 'SKILL.md',
      content: 'not allowed'
    })
    assert.equal(replaced.status, 403)
    const read = await api('/api/skill-files/get', {
      cwd: projectA,
      skillPath: entryA,
      path: 'references/check.md'
    })
    assert.equal(read.body.data.readOnlyReason, null)
    const binary = await api('/api/skill-files/get', {
      cwd: projectA,
      skillPath: entryA,
      path: 'assets/unsupported.bin'
    })
    assert.equal(binary.body.data.kind, 'unsupported')

    await click('文件和大纲')
    await wait(
      `document.querySelector('[aria-label="Skill 目录：release-guide/references"]') !== null && document.body.innerText.includes('本文大纲')`,
      '文件和正文标题一并显示'
    )
    await capture('文件大纲', '桌面')
    await click('Skill 目录：release-guide/references')
    await wait(
      `document.querySelector('[aria-label="Skill 文件：release-guide/references/check.md"]') !== null`,
      '参考文件目录加载'
    )
    await click('Skill 文件：release-guide/references/check.md')
    await waitReading('发布检查清单')
    await click('编辑')
    await waitEditor('发布检查清单')
    await edit('# 中文未保存草稿\n\n目录刷新不能覆盖这段内容。\n')
    await wait(
      `!document.querySelector('[aria-label="刷新 Skills 目录"]').disabled`,
      '目录查询完成'
    )
    await click('刷新 Skills 目录')
    await wait(
      `!document.querySelector('[aria-label="刷新 Skills 目录"]').disabled`,
      '目录刷新完成'
    )
    assert.equal(
      await evaluate(
        client,
        `document.querySelector('[aria-label="Skills 管理"]').textContent.includes('中文未保存草稿')`
      ),
      true
    )
    await click('设置分类：系统与数据')
    await wait(`document.body.innerText.includes('保存文件修改？')`, '切换分类触发未保存确认')
    await clickText('取消')
    await wait(`!document.body.innerText.includes('保存文件修改？')`, '取消后继续编辑')
    assert.equal(
      await evaluate(client, `document.querySelector('[aria-label="保存 Skill 文件"]').disabled`),
      false
    )

    await rename(referenceA, `${referenceA}.removed`)
    await click('保存 Skill 文件')
    await wait(
      `document.querySelector('[aria-label="Skills 管理"] [role="alert"]')?.textContent.includes('不存在')`,
      '保存失败保留草稿'
    )
    assert.equal(
      await evaluate(client, `document.querySelector('[aria-label="保存 Skill 文件"]').disabled`),
      false
    )
    await rename(`${referenceA}.removed`, referenceA)
    await click('文件和大纲')
    await wait(
      `document.querySelector('[aria-label="Skill 文件：release-guide/SKILL.md"]') !== null`,
      '编辑时可切换文件'
    )
    await click('Skill 文件：release-guide/SKILL.md')
    await wait(`document.body.innerText.includes('保存文件修改？')`, '切换文件触发未保存确认')
    await clickText('保存并继续')
    await waitReading('发布前检查')
    assert.equal(
      await readFile(referenceA, 'utf8'),
      '\uFEFF# 中文未保存草稿\r\n\r\n目录刷新不能覆盖这段内容。\r\n'
    )

    const originalEntry = await readFile(entryA, 'utf8')
    await click('编辑')
    await waitEditor('发布前检查')
    await edit('这是一段要放弃的修改')
    await click('预览')
    await waitReading('这是一段要放弃的修改')
    await click('继续编辑')
    await waitEditor('这是一段要放弃的修改')
    await click('Skill：testing')
    await wait(`document.body.innerText.includes('保存文件修改？')`, '切换 Skill 触发未保存确认')
    await clickText('取消')
    await wait(`!document.body.innerText.includes('保存文件修改？')`, '取消后保留当前 Skill')
    await click('全局 Skills')
    await wait(`document.body.innerText.includes('保存文件修改？')`, '切换作用域触发未保存确认')
    await clickText('放弃修改')
    await waitReading('全局说明')
    assert.equal(await readFile(entryA, 'utf8'), originalEntry)
    await click('Skill：managed-notes')
    await waitReading('包内资源')
    await wait(
      `document.querySelector('[aria-label="Skills 管理"] [role="note"]')?.textContent.includes('包管理器')`,
      '包内资源只读说明'
    )
    assert.equal(
      await evaluate(
        client,
        `!document.querySelector('[aria-label="保存 Skill 文件"]') && !document.querySelector('[aria-label="编辑"]')`
      ),
      true
    )
    await capture('包内只读', '桌面')
    await evaluate(
      client,
      `document.querySelector('[aria-label="Skills 管理"] [aria-label="更多操作"]').click()`
    )
    await wait(`document.body.innerText.includes('查看源码')`, '只读文件源码入口')
    await clickText('查看源码')
    await waitEditor('包内资源')
    await evaluate(client, `window.__skillsHoldFileGet = true`)
    await click('Skill：global-notes')
    await wait(`document.querySelector('[aria-label="正在切换文件"]') !== null`, '切换文件状态')
    assert.deepEqual(
      await evaluate(
        client,
        `(() => ({
          editor: document.querySelector('[aria-label="Skill 文件编辑器"]') !== null,
          oldContent: document.body.innerText.includes('包内资源'),
          loadingMask: document.body.innerText.includes('正在读取文件…')
        }))()`
      ),
      { editor: true, oldContent: true, loadingMask: false }
    )
    const visibleSkillButtons = await evaluate(
      client,
      `(() => [...document.querySelectorAll('button[aria-label^="Skill："], button[aria-label^="Skill 文件："]')]
        .filter((button) => {
          const rect = button.getBoundingClientRect()
          return rect.width > 0 && rect.height > 0
        })
        .map((button) => ({
          label: button.getAttribute('aria-label'),
          disabled: button.disabled,
          opacity: getComputedStyle(button).opacity
        })))()`
    )
    assert.ok(visibleSkillButtons.length > 0, '挂起期间应有可见的 Skill 或文件按钮')
    assert.equal(
      visibleSkillButtons.some((button) => button.disabled),
      false,
      `挂起期间目录按钮不应 disabled：${JSON.stringify(visibleSkillButtons)}`
    )
    assert.equal(
      visibleSkillButtons.some((button) => button.opacity === '0.5'),
      false,
      `挂起期间目录按钮不应降为 disabled opacity：${JSON.stringify(visibleSkillButtons)}`
    )
    assert.equal(
      await evaluate(
        client,
        `(() => {
          const button = [...document.querySelectorAll('button[aria-label="Skill：global-notes"]')]
            .find((item) => {
              const rect = item.getBoundingClientRect()
              return rect.width > 0 && rect.height > 0
            })
          if (!button) return false
          button.click()
          return true
        })()`
      ),
      true,
      '挂起期间应允许重复点击 Skill 按钮'
    )
    await evaluate(client, `window.__skillsReleaseFileGet?.(); true`)
    await waitReading('全局说明')
    await click('项目 Skills')
    await waitReading('发布前检查')
    await click('编辑')
    await waitEditor('发布前检查')
    await edit(originalEntry.replace('发布前检查', '发布前检查（已更新）'))
    await save(true)
    assert.ok((await readFile(entryA, 'utf8')).includes('发布前检查（已更新）'))
    await capture('源码编辑', '桌面')

    await setViewport(client, 390, 844, true)
    await clickText('取消')
    await waitReading('发布前检查（已更新）')
    await checkSummary()
    await capture('项目目录', '移动端')
    await click('Skill：testing')
    await waitReading('验证创建订单')
    await click('Skill：release-guide')
    await waitReading('发布前检查（已更新）')
    await click('编辑')
    await waitEditor('发布前检查（已更新）')
    const mobileContent = skill(
      'release-guide',
      '移动端中文输入已验证',
      '# 中文技能编辑\n\n可在手机宽度下修改并保存。'
    )
    await edit(mobileContent, true)
    await save()
    assert.equal(await readFile(entryA, 'utf8'), mobileContent)
    await click('编辑')
    await waitEditor('中文技能编辑')
    await capture('源码编辑', '移动端')
    await setViewport(client, 390, 480, true)
    await wait(
      `(() => { const b=document.querySelector('[aria-label="保存 Skill 文件"]'); const r=b.getBoundingClientRect(); return r.top>=0 && r.bottom<=window.innerHeight && document.documentElement.scrollWidth<=window.innerWidth; })()`,
      '缩短视口后保存操作仍可见且无横向溢出'
    )
    await setViewport(client, 390, 844, true)
    await edit('关闭设置前的未保存内容')
    assert.equal(
      await evaluate(
        client,
        `(() => { const dialog=document.querySelector('[aria-label="Skills 管理"]').closest('[role="dialog"]'); const button=dialog.querySelector('[aria-label="关闭弹窗"]'); button.click(); return true; })()`
      ),
      true
    )
    await wait(`document.body.innerText.includes('保存文件修改？')`, '关闭设置受到保护')
    await clickText('取消')
    await wait(`!document.body.innerText.includes('保存文件修改？')`, '取消关闭后保持编辑')
    assert.equal(
      await evaluate(client, `document.querySelector('[aria-label="保存 Skill 文件"]').disabled`),
      false
    )
    const leaving = client.once('Page.javascriptDialogOpening')
    const navigation = client.send('Page.navigate', { url: 'about:blank' })
    let leaveTimeout
    const leaveDialog = await Promise.race([
      leaving,
      new Promise((_, reject) => {
        leaveTimeout = setTimeout(() => reject(new Error('浏览器未显示未保存离开提醒')), 10000)
      })
    ]).finally(() => clearTimeout(leaveTimeout))
    assert.equal(leaveDialog.type, 'beforeunload')
    await client.send('Page.handleJavaScriptDialog', { accept: false })
    await navigation
    await wait(
      `document.querySelector('[aria-label="Skills 管理"]') !== null`,
      '取消浏览器离开后保留编辑页'
    )
    const errors = await evaluate(client, 'window.__skillsErrors')
    assert.deepEqual(errors, [], `浏览器异常：${JSON.stringify(errors)}`)
    console.log(
      'PASS: Skills HTTP、项目去重、多文件、中文编辑、保存/失败/离开保护、只读及桌面/移动布局'
    )
    success = true
  } catch (error) {
    // 失败诊断覆盖同一位置，浏览器 profile 和隔离会话在 finally 中释放。
    const failureRoot = evidence
    try {
      if (client) await put(join(failureRoot, 'failure.png'), await screenshot(client))
      await put(join(failureRoot, 'server.log'), serverOutput)
    } catch {}
    throw error
  } finally {
    client?.close()
    try {
      await stopBrowserTree(browser, cdpPort)
    } finally {
      if (serverRuntime) await stopE2eServerTree(serverRuntime)
    }
    await put(join(evidence, 'server.log'), serverOutput)
    if (success) {
      await rm(testRoot, { recursive: true, force: true })
      await rm(buildRoot, { recursive: true, force: true })
    }
    console.log(`证据目录：${evidence}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
