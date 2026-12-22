import assert from 'node:assert/strict'
import { scryptSync } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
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

const projectRoot = resolve(import.meta.dirname, '..')
const taskId = `session-search-${process.pid}`
const testRoot = join(projectRoot, 'temp/pi/workbench-session-search-e2e', taskId)
const runRoot = join(projectRoot, 'temp/run/workbench-session-search', taskId)
const buildRoot = join(projectRoot, 'temp/build/workbench-session-search', taskId)
const agentDir = join(testRoot, 'agent')
const cwd = join(testRoot, 'account-project')
const password = 'Search.test-2026'
const clientId = '3ea08959-283e-47c7-88c4-f0c68e887d78'
const sourceId = 'search-current'
const fixedId = 'search-fixed'
const otherId = 'search-other'
const usage = {
  input: 1,
  output: 1,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 2,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }
}
let client
let browser
let runtime
let cdpPort
let appPort
let output = ''
let fixture
let succeeded = false
const checks = []

function assistant(text, timestamp) {
  return {
    role: 'assistant',
    content: [{ type: 'text', text }],
    api: 'openai-responses',
    provider: 'test',
    model: 'fixture',
    usage,
    stopReason: 'stop',
    timestamp
  }
}

async function prepare() {
  await mkdir(join(agentDir, 'sessions'), { recursive: true })
  await mkdir(join(agentDir, 'pi-desk'), { recursive: true })
  await mkdir(cwd, { recursive: true })
  await mkdir(runRoot, { recursive: true })
  await writeFile(join(agentDir, 'settings.json'), JSON.stringify({ packages: [], extensions: [] }))
  await writeFile(
    join(agentDir, 'pi-desk-settings.json'),
    JSON.stringify({ region: { locale: 'zh-CN', timeZone: 'UTC' } })
  )
  await writeFile(join(agentDir, 'pi-desk/auth-session-key'), Buffer.alloc(32, 8).toString('hex'))
  const salt = Buffer.alloc(16, 6)
  const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
  await writeFile(
    join(agentDir, 'pi-desk/auth.json'),
    JSON.stringify({ passwordHash: `scrypt:${salt.toString('hex')}:${hash.toString('hex')}` })
  )
  process.env.PI_CODING_AGENT_DIR = agentDir
  process.env.PI_CODING_AGENT_SESSION_DIR = join(agentDir, 'sessions')
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const now = Date.now()
  const source = SessionManager.create(cwd)
  source.appendThinkingLevelChange('off')
  source.appendMessage({ role: 'user', content: '共同需求', timestamp: now })
  const root = source.appendMessage(assistant('共同检查点', now + 1))
  source.appendMessage({ role: 'user', content: '旧分支柠檬只存在于先前路径', timestamp: now + 2 })
  const oldLeaf = source.appendMessage(assistant('旧分支已回复', now + 3))
  source.branch(root)
  source.appendMessage({
    role: 'user',
    content: '登录校验：增加验证码过期后的提示，避免重复提交。',
    timestamp: now + 4
  })
  const mainLeaf = source.appendMessage(
    assistant('专用助手术语：登录错误统一显示在输入区域附近。', now + 5)
  )
  source.appendSessionInfo('审阅登录校验与错误提示')
  const rows = [{ workId: sourceId, cwd, sessionId: source.getSessionId() }]
  let hiddenSessionId
  for (const [workId, title, text] of [
    [fixedId, '登录回归测试', '登录校验需要覆盖旧账号和验证码过期场景。'],
    [otherId, '文件预览布局', '调整文档预览区域的宽度。'],
    [null, '尚未打开的历史讨论', '未打开历史关键词']
  ]) {
    const manager = SessionManager.create(cwd)
    manager.appendMessage({ role: 'user', content: text, timestamp: now })
    manager.appendMessage(assistant('收到，开始检查。', now + 1))
    manager.appendSessionInfo(title)
    if (workId) rows.push({ workId, cwd, sessionId: manager.getSessionId() })
    else hiddenSessionId = manager.getSessionId()
  }
  await writeFile(
    join(agentDir, 'pi-desk/work-sessions.json'),
    JSON.stringify({ workSessions: [rows[1], rows[0], rows[2]], pinnedCount: 1 })
  )
  return {
    sourceSessionId: source.getSessionId(),
    sourceFile: source.getSessionFile(),
    oldLeaf,
    mainLeaf,
    hiddenSessionId
  }
}

async function api(path, body, options = {}) {
  return evaluate(
    client,
    `fetch(${JSON.stringify(path)}, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', ${options.noClient ? '' : `'X-Pi-Desk-Client-Id': ${JSON.stringify(clientId)}`} },
    body: ${JSON.stringify(options.raw ?? JSON.stringify(body))}
  }).then(async response => ({ status: response.status, body: await response.json() }))`
  )
}

async function search(query, searchIn) {
  const response = await api('/api/work-sessions/search', {
    query,
    ...(searchIn ? { searchIn } : {})
  })
  assert.equal(response.status, 200, JSON.stringify(response.body))
  assert.equal(response.body.code, 0)
  return response.body.data.sessions
}

async function click(selector) {
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(selector)}) !== null`,
    `找到操作 ${selector}`,
    () => output
  )
  assert.equal(
    await evaluate(
      client,
      `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!(element instanceof HTMLElement)) return false;
    element.click(); return true;
  })()`
    ),
    true
  )
}

async function input(selector, value) {
  assert.equal(
    await evaluate(
      client,
      `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!(element instanceof HTMLInputElement)) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
    element.dispatchEvent(new Event('input', { bubbles: true })); return true;
  })()`
    ),
    true,
    `未找到输入框 ${selector}`
  )
}

const searchInput = '[data-testid="work-session-search-input"]'
async function expectRows(ids) {
  if (ids.length === 0) {
    await waitFor(
      client,
      `document.querySelector('[data-testid="work-session-search-status"]')?.textContent.includes('没有匹配的工作会话')`,
      '搜索完成且没有匹配'
    )
  }
  await waitFor(
    client,
    `JSON.stringify([...document.querySelectorAll('[data-testid^="work-session-row-"]')].map(row => row.dataset.testid.slice('work-session-row-'.length))) === ${JSON.stringify(JSON.stringify(ids))}`,
    `会话结果 ${ids.join(',')}`,
    () => output
  )
}

async function saveImage(name) {
  if (name !== 'failure.png') {
    await waitFor(
      client,
      `(() => {
      const badge = document.querySelector('nextjs-portal')?.shadowRoot?.querySelector('[data-next-badge]');
      return !badge || badge.getAttribute('data-status') === 'none';
    })()`,
      '开发编译完成',
      () => output
    )
    await evaluate(
      client,
      `document.querySelectorAll('nextjs-portal').forEach(portal => {
      if (portal.shadowRoot?.querySelector('[data-next-mark]')) portal.style.display = 'none';
    })`
    )
  }
  await writeFile(join(runRoot, name), await screenshot(client))
}

async function setTheme(theme) {
  await evaluate(
    client,
    `localStorage.setItem('pi-super-theme', ${JSON.stringify(theme)});
    window.dispatchEvent(new StorageEvent('storage', { key: 'pi-super-theme', newValue: ${JSON.stringify(theme)} })); true`
  )
  await waitFor(
    client,
    `document.documentElement.classList.contains('dark') === ${theme === 'dark'}`,
    `${theme}主题已生效`
  )
}

async function verifyApi() {
  assert.deepEqual(
    (await search('登录')).map((row) => row.workId),
    [fixedId, sourceId]
  )
  assert.deepEqual(await search('未打开历史关键词'), [])
  assert.deepEqual(await search('旧分支柠檬'), [])
  assert.deepEqual(await search('专用助手术语'), [])
  assert.deepEqual(
    (await search('专用助手术语', ['assistant'])).map((row) => row.workId),
    [sourceId]
  )
  assert.deepEqual(
    (await search(fixture.sourceSessionId, ['sessionId'])).map((row) => row.workId),
    [sourceId]
  )
  const before = await readFile(fixture.sourceFile, 'utf8')
  const changed = await api('/api/work-sessions/branch', {
    action: 'tree',
    workId: sourceId,
    sessionId: fixture.sourceSessionId,
    entryId: fixture.oldLeaf
  })
  assert.equal(changed.status, 200, JSON.stringify(changed.body))
  assert.deepEqual(
    (await search('旧分支柠檬')).map((row) => row.workId),
    [sourceId]
  )
  assert.deepEqual(await search('专用助手术语', ['assistant']), [])
  assert.equal(await readFile(fixture.sourceFile, 'utf8'), before, '切分支不持久化也应搜索内存分支')
  const restored = await api('/api/work-sessions/branch', {
    action: 'tree',
    workId: sourceId,
    sessionId: fixture.sourceSessionId,
    entryId: fixture.mainLeaf
  })
  assert.equal(restored.status, 200, JSON.stringify(restored.body))
  for (const invalid of [
    { query: '' },
    { query: 'x', searchIn: [] },
    { query: 'x', searchIn: ['tool'] }
  ]) {
    assert.equal((await api('/api/work-sessions/search', invalid)).status, 400)
  }
  assert.equal((await api('/api/work-sessions/search', {}, { raw: '{broken' })).status, 400)
  assert.equal(
    (await api('/api/work-sessions/search', { query: '登录' }, { noClient: true })).status,
    400
  )
  const history = await api('/api/pi/sessions/list', { cwd, query: '未打开历史关键词' })
  assert.equal(history.status, 200)
  assert.deepEqual(
    history.body.data.sessions.map((row) => row.sessionId),
    [fixture.hiddenSessionId]
  )
  checks.push('真实HTTP：工作会话范围、标题/正文/ID、当前内存分支、参数错误、历史接口兼容')
}

async function centerOf(selector) {
  return evaluate(
    client,
    `(() => {
    const rect = document.querySelector('${selector}').getBoundingClientRect();
    return {x:rect.x + rect.width/2, y:rect.y + rect.height/2};
  })()`
  )
}

async function verifyInlineActions(workId, desktop) {
  const row = `[data-testid="work-session-row-${workId}"]`
  if (!desktop) {
    assert.equal(
      await evaluate(client, `!document.querySelector('${row} button')`),
      true,
      '手机浏览时不显示行内操作'
    )
    return centerOf(row)
  }
  const actions = ['drag', 'pin', 'delete']
  const center = await centerOf(row)
  await client.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...center })
  await waitFor(
    client,
    `${JSON.stringify(actions)}.every(action=>{
    const button=document.querySelector('${row} [data-testid="work-session-'+action+'-${workId}"]');
    if(!button || !button.checkVisibility({opacityProperty:true}))return false;
    if(action !== 'drag' && button.disabled)return false;
    const rect=button.getBoundingClientRect();
    const x=rect.x+rect.width/2;
    if((x < ${center.x}) !== (action === 'drag'))return false;
    return button.contains(document.elementFromPoint(x,rect.y+rect.height/2));
  })`,
    '桌面悬停会话时，左侧为拖拽手柄，右侧固定和删除可点击'
  )
  return center
}

async function tap(selector) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [await centerOf(selector)]
  })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function openMobileMenu(workId) {
  await evaluate(
    client,
    `document.querySelector('[data-testid="work-session-row-${workId}"]').scrollIntoView({block:'nearest'})`
  )
  const center = await verifyInlineActions(workId, false)
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] })
  await waitFor(
    client,
    `!!document.querySelector('[role="menuitem"][data-testid="work-session-delete-${workId}"]')`,
    '长按显示删除入口'
  )
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function toggleMobilePin(workId, pin) {
  await openMobileMenu(workId)
  const item = `[role="menuitem"][data-testid="work-session-pin-${workId}"]`
  const label = pin ? '固定会话' : '取消固定会话'
  await waitFor(
    client,
    `document.querySelector('${item}')?.innerText.trim() === '${label}'`,
    `长按显示${label}`
  )
  await saveImage(pin ? 'mobile-pin.png' : 'mobile-unpin.png')
  await tap(item)
  await waitFor(
    client,
    `!document.querySelector('${item}') &&
      document.querySelector('[data-testid="mobile-work-session-drawer"]').dataset.open === 'true' &&
      !document.querySelector('[data-testid="work-session-delete-${workId}"]') &&
      !!document.querySelector('[data-testid="pinned-session-list"] [data-testid="work-session-row-${workId}"]') === ${pin}`,
    `${label}完成且抽屉保持打开`
  )
}

async function verifyUi() {
  await evaluate(
    client,
    `localStorage.setItem('pi-super:workbench-layout', JSON.stringify({primaryWorkId: ${JSON.stringify(sourceId)}}))`
  )
  await navigate(client, `http://127.0.0.1:${appPort}/`)
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(searchInput)}) !== null`,
    '侧栏搜索可用',
    () => output,
    60_000
  )
  await expectRows([sourceId, otherId, fixedId])
  await click('[aria-label="收起固定会话"]')
  await expectRows([sourceId, otherId])
  await click('[aria-label="查看全部固定会话"]')
  await expectRows([fixedId])
  await click('[aria-label="清除会话筛选"]')
  await expectRows([sourceId, otherId])
  await click('[aria-label="展开固定会话"]')
  await expectRows([sourceId, otherId, fixedId])
  checks.push('固定区：收起、查看全部、返回保持收起、展开')
  await input(searchInput, '登录')
  await expectRows([sourceId, fixedId])
  await waitFor(
    client,
    `document.querySelector('[data-testid="work-session-row-${sourceId}"]').textContent.includes('验证码')`,
    '正文命中摘要'
  )
  assert.equal(
    await evaluate(
      client,
      `document.querySelector('[data-testid="work-session-drag-${sourceId}"]').disabled`
    ),
    true
  )
  const center = await verifyInlineActions(sourceId, true)
  await saveImage('session-actions.png')
  for (const type of ['mousePressed', 'mouseReleased']) {
    await client.send('Input.dispatchMouseEvent', {
      type,
      ...center,
      button: 'right',
      clickCount: 1
    })
  }
  const menu = '[data-slot="context-menu-content"]'
  await waitFor(
    client,
    `document.querySelector('${menu} [data-testid="work-session-rename-${sourceId}"]') !== null`,
    '右键打开会话操作'
  )
  assert.deepEqual(
    await evaluate(
      client,
      `[...document.querySelectorAll('${menu} [role="menuitem"]')].map(item=>item.innerText.trim())`
    ),
    ['修改标题', '替换工作会话', '重新加载聊天数据', '复制项目路径']
  )
  await saveImage('session-context.png')
  checks.push('会话行直接固定和删除，右键菜单仅保留标题、替换、重载和复制路径')
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await waitFor(client, `!document.querySelector('${menu}')`, '关闭会话菜单')
  await client.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
  })
  await setTheme('light')
  await saveImage('desktop-light.png')
  await setTheme('dark')
  await saveImage('desktop-dark.png')
  await click('[data-testid="work-session-search-clear"]')
  await expectRows([sourceId, otherId, fixedId])
  assert.equal(
    await evaluate(
      client,
      `document.querySelector('[data-testid="work-session-drag-${sourceId}"]').disabled`
    ),
    false
  )
  await input(searchInput, '不存在的内容')
  await expectRows([])
  const searchTerms = [
    ['回归测试', fixedId],
    ['旧账号', fixedId],
    ['专用助手术语', sourceId],
    [fixture.sourceSessionId, sourceId]
  ]
  for (const [query, workId] of searchTerms) {
    await input(searchInput, query)
    await waitFor(
      client,
      `document.querySelector('[data-testid="work-session-row-${workId}"] mark')?.textContent === ${JSON.stringify(query)}`,
      `侧栏直接搜索并高亮 ${query}`
    )
    await expectRows([workId])
  }
  await input(searchInput, '登录')
  await expectRows([sourceId, fixedId])

  // 真实响应延后交付，模拟HTTP请求已返回但页面切换时回调尚未执行。
  await evaluate(
    client,
    `(() => {
    window.__searchRequests = []; window.__searchNativeFetch = window.fetch;
    window.fetch = async (url, init) => {
      if (!String(url).includes('/api/work-sessions/search')) return window.__searchNativeFetch(url, init);
      const log = { query: JSON.parse(init.body).query, aborted: false, held: false, released: false };
      window.__searchRequests.push(log);
      init.signal?.addEventListener('abort', () => { log.aborted = true; }, { once: true });
      const response = await window.__searchNativeFetch(url, init);
      if (log.query === '校验') {
        log.held = true;
        await new Promise(resolve => { window.__releaseSearch = () => { log.released = true; resolve(); }; });
      }
      return response;
    }; return true;
  })()`
  )
  await input(searchInput, '校验')
  await waitFor(client, `window.__searchRequests.some(item => item.held)`, '延迟查询取得真实响应')
  await click('[data-testid="sidebar-mode-files"]')
  await waitFor(
    client,
    `!document.querySelector(${JSON.stringify(searchInput)}) || document.querySelector(${JSON.stringify(searchInput)}).getClientRects().length === 0`,
    '文件Tab隐藏搜索'
  )
  await waitFor(
    client,
    `window.__searchRequests.some(item => item.held && item.aborted)`,
    '隐藏时取消查询'
  )
  await evaluate(client, `window.__releaseSearch(); true`)
  await click('[data-testid="sidebar-mode-sessions"]')
  await waitFor(
    client,
    `window.__searchRequests.filter(item => item.query === '校验').length === 2`,
    '切回按需重新查询'
  )
  await waitFor(
    client,
    `window.__searchRequests.filter(item => item.held).length === 2`,
    '重新查询已返回'
  )
  await input(searchInput, '不存在的内容')
  await expectRows([])
  await evaluate(client, `window.__releaseSearch(); true`)
  await evaluate(
    client,
    `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`
  )
  await expectRows([])
  await evaluate(client, `window.fetch = window.__searchNativeFetch; true`)
  checks.push('侧栏：全范围搜索及高亮、摘要、清空、无结果、拖拽边界、Tab隐藏及迟到响应隔离')

  await click('[data-testid="work-session-search-clear"]')
  await expectRows([sourceId, otherId, fixedId])
  await click('[data-testid="sidebar-replace-work-session"]')
  const historyInput = '[data-testid="workbench-history-search-input"]'
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(historyInput)}) !== null`,
    '替换弹窗搜索'
  )
  for (const [query] of searchTerms) {
    await input(historyInput, query)
    await waitFor(
      client,
      `document.querySelector('[role="dialog"] mark')?.textContent === ${JSON.stringify(query)}`,
      `历史会话直接搜索并高亮 ${query}`
    )
  }
  await saveImage('history-dark.png')
  await input(historyInput, '未打开历史关键词')
  const replacement = `[data-testid="workbench-picker-replace-${fixture.hiddenSessionId}"]`
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(replacement)}) !== null`,
    '历史搜索命中未打开会话'
  )
  await click(`[data-testid="workbench-picker-user-messages-${fixture.hiddenSessionId}"]`)
  await waitFor(
    client,
    `document.querySelector('[data-testid="workbench-picker-user-message-panel-${fixture.hiddenSessionId}"]')?.textContent.includes('未打开历史关键词')`,
    '展开完整用户消息'
  )
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await client.send('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key: 'Escape',
    code: 'Escape',
    windowsVirtualKeyCode: 27
  })
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(historyInput)}) === null`,
    '关闭替换弹窗'
  )
  await evaluate(
    client,
    `window.__historyCalls = 0; window.__historyNativeFetch = window.fetch; window.fetch = (url, init) => { if(String(url).includes('/api/pi/sessions/list')) window.__historyCalls++; return window.__historyNativeFetch(url, init); }; true`
  )
  await click('[data-testid="sidebar-replace-work-session"]')
  await waitFor(
    client,
    `window.__historyCalls >= 1 && document.querySelector(${JSON.stringify(replacement)}) !== null`,
    '重开重新请求历史列表'
  )
  assert.equal(
    await evaluate(client, `document.querySelector(${JSON.stringify(historyInput)}).value`),
    ''
  )
  assert.equal(
    await evaluate(
      client,
      `document.querySelector('[data-testid="workbench-picker-user-message-panel-${fixture.hiddenSessionId}"]') === null`
    ),
    true
  )
  await input(historyInput, '未打开历史关键词')
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(replacement)}) !== null`,
    '重新搜索历史'
  )
  await click(replacement)
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(historyInput)}) === null`,
    '替换成功关闭弹窗',
    () => output
  )
  await input(searchInput, '未打开历史关键词')
  await expectRows([sourceId])
  checks.push(
    '替换会话：全范围搜索及高亮、正文展开、关闭清理、重开重新请求、替换成功后工作搜索范围更新'
  )

  await click('[data-testid="work-session-search-clear"]')
  await setViewport(client, 390, 844, true)
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await waitFor(
    client,
    `document.querySelector('[aria-label="显示工作会话菜单"]') !== null`,
    '移动布局'
  )
  await click('[aria-label="显示工作会话菜单"]')
  await verifyInlineActions(fixedId, false)
  await verifyInlineActions(sourceId, false)
  await saveImage('mobile-actions.png')
  await toggleMobilePin(otherId, true)
  await setTheme('light')
  await toggleMobilePin(otherId, false)
  await setTheme('dark')
  await input(searchInput, '登录')
  await expectRows([fixedId])
  await saveImage('mobile-dark.png')
  assert.equal(
    await evaluate(client, `document.documentElement.scrollWidth <= innerWidth`),
    true,
    '手机不应横向溢出'
  )
  await click(`[data-testid="work-session-row-${fixedId}"]`)
  await waitFor(
    client,
    `document.querySelector('[aria-label="关闭工作会话菜单"]')?.getAttribute('aria-hidden') === 'true'`,
    '点击结果关闭移动抽屉'
  )
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  checks.push(
    '手机：浏览时隐藏行内操作，长按固定和取消固定，窄屏搜索、无横向溢出、点击结果切换并关闭抽屉'
  )
}

async function dragAcrossBoundary(workId, expectedCount, touch = false) {
  const handle = `[data-testid="work-session-drag-${workId}"]`
  const { start, end } = await evaluate(
    client,
    `(async()=>{
    const button = document.querySelector('${handle}');
    button.scrollIntoView({block:'nearest'});
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const center = node => {
      const rect = node.getBoundingClientRect();
      return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
    };
    return {start:center(button),end:center(document.querySelector('[data-testid="work-session-pin:boundary"]'))};
  })()`
  )
  const send = (type, point, pressed) =>
    client.send('Input.dispatchMouseEvent', {
      type,
      ...point,
      button: 'left',
      buttons: pressed ? 1 : 0,
      clickCount: 1
    })
  if (touch) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
  } else {
    await send('mouseMoved', start, false)
    await send('mousePressed', start, true)
    await send('mouseMoved', { ...start, x: start.x + 10 }, true)
  }
  await waitFor(
    client,
    `document.querySelector('[data-testid="work-session-row-${workId}"]').dataset.dragging==='true'`,
    '开始拖动会话'
  )
  if (touch)
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
  else await send('mouseMoved', end, true)
  await waitFor(
    client,
    `document.querySelector('[data-testid="work-session-pin:boundary"]').dataset.over==='true'`,
    '命中固定分界'
  )
  if (touch) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else await send('mouseReleased', end, false)
  await waitFor(
    client,
    `document.querySelectorAll('[data-testid="pinned-session-list"] [data-testid^="work-session-row-"]').length===${expectedCount} && document.querySelector('${handle}:enabled')!==null`,
    '服务端确认跨区排序'
  )
  const saved = JSON.parse(await readFile(join(agentDir, 'pi-desk/work-sessions.json'), 'utf8'))
  assert.equal(saved.pinnedCount, expectedCount)
  return saved.workSessions.map((item) => item.workId)
}

async function verifyPinnedOverflow() {
  await setViewport(client, 1440, 800, false)
  await waitFor(
    client,
    `document.querySelector(${JSON.stringify(searchInput)})?.getBoundingClientRect().width > 0`,
    '恢复桌面侧栏'
  )
  await input(searchInput, '')
  await expectRows([sourceId, otherId, fixedId])
  for (const pinnedCount of [0, 3]) {
    const workIds = [fixedId, sourceId, otherId]
    const result = await api('/api/work-sessions/sort', { workIds, pinnedCount })
    assert.equal(result.body.code, 0, result.body.msg)
    await expectRows(workIds)
    await waitFor(
      client,
      `!document.querySelector('[data-testid="pinned-session-list"]') && document.querySelector('[data-testid="work-session-list"]').innerText.includes('已固定') === ${pinnedCount > 0}`,
      '无固定或全部固定时使用完整列表'
    )
  }
  checks.push('没有固定与全部固定时，列表使用完整可用高度')
  const { SessionManager } = await import('@earendil-works/pi-coding-agent')
  const ids = []
  for (const title of [
    '配置文件校验',
    '支付流程回归',
    '搜索结果排序与多关键词匹配的显示规则',
    '通知中心',
    '工作区文件树',
    '首页加载性能',
    '模型设置页面的分组、筛选和默认模型切换',
    '批量导入进度',
    '账单导出',
    '导入重复记录处理',
    '连接恢复后的数据同步',
    '权限管理与操作记录',
    '报表字段对照'
  ]) {
    const manager = SessionManager.create(cwd)
    const timestamp = Date.now() - (ids.length + 1) * 60000
    manager.appendMessage({ role: 'user', content: title, timestamp })
    manager.appendMessage(assistant('已记录。', timestamp + 1))
    manager.appendSessionInfo(title)
    const added = await api('/api/work-sessions/add', { cwd, sessionId: manager.getSessionId() })
    assert.equal(added.body.code, 0, added.body.msg)
    ids.push(added.body.data.workSession.workId)
  }
  const pinned = [fixedId, ...ids.slice(0, 5)]
  const ordinary = [sourceId, otherId, ...ids.slice(5)]
  const sorted = await api('/api/work-sessions/sort', {
    workIds: [...pinned, ...ordinary],
    pinnedCount: pinned.length
  })
  assert.equal(sorted.body.code, 0, sorted.body.msg)
  await expectRows([...ordinary, ...pinned])
  const main = '[data-testid="work-session-list"] [data-slot="l4-scroll-area-viewport"]'
  const dock = '[data-testid="pinned-session-list"] [data-slot="l4-scroll-area-viewport"]'
  const geometry = `(() => {
    const list = document.querySelector('[data-testid="work-session-list"]');
    const normal = document.querySelector('${main}');
    const fixed = document.querySelector('${dock}');
    if(!normal || !fixed) return null;
    return {height:list.clientHeight, mainHeight:normal.clientHeight, dockHeight:fixed.clientHeight,
      main:normal.scrollTop, dock:fixed.scrollTop,
      row:fixed.querySelector('[data-testid^="work-session-row-"]')?.getBoundingClientRect().height};
  })()`
  await waitFor(client, `${geometry}?.row > 0`, '渲染固定会话')
  const initial = await evaluate(client, geometry)
  assert.ok(initial.mainHeight >= (initial.height * 2) / 3, JSON.stringify(initial))
  assert.equal(initial.dockHeight, initial.row * 4)
  await setTheme('dark')
  await saveImage('pinned-desktop.png')
  await verifyInlineActions(sourceId, true)
  await saveImage('session-drag.png')
  await verifyInlineActions(fixedId, true)
  assert.equal(
    await evaluate(
      client,
      `document.querySelector('[data-testid="work-session-drag-${sourceId}"]').checkVisibility({opacityProperty:true})`
    ),
    false,
    '鼠标移出普通会话后隐藏拖拽手柄'
  )
  await saveImage('pinned-actions.png')
  for (const selector of [main, dock]) {
    const rect = await evaluate(
      client,
      `document.querySelector('${selector}').getBoundingClientRect().toJSON()`
    )
    await client.send('Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      deltaX: 0,
      deltaY: 1000
    })
    await waitFor(
      client,
      `(() => {const v=document.querySelector('${selector}');return v.scrollTop > 0 && v.scrollHeight-v.clientHeight-v.scrollTop < 2})()`,
      '滚到当前列表末尾'
    )
    if (selector === main) assert.equal((await evaluate(client, geometry)).dock, 0)
  }
  const scrolled = await evaluate(client, geometry)
  assert.ok(scrolled.main > 0 && scrolled.dock > 0)
  await click('[aria-label="查看全部固定会话"]')
  await expectRows(pinned)
  await click('[aria-label="清除会话筛选"]')
  await expectRows([...ordinary, ...pinned])
  assert.deepEqual(await evaluate(client, geometry), scrolled)
  await evaluate(client, `document.querySelector('${main}').scrollTop=0`)
  await setViewport(client, 1440, 500, false)
  await waitFor(client, `${geometry}?.dockHeight < ${initial.dockHeight}`, '短窗口收缩固定区')
  const short = await evaluate(client, geometry)
  assert.ok(
    short.mainHeight >= (short.height * 2) / 3 && short.dockHeight >= short.row,
    JSON.stringify(short)
  )
  await saveImage('pinned-short.png')
  await setViewport(client, 1440, 340, false)
  await waitFor(client, `${geometry}?.dockHeight === 0`, '不足一条时只保留固定入口')
  await click('[aria-label="查看全部固定会话"]')
  await expectRows(pinned)
  await click('[aria-label="清除会话筛选"]')
  await expectRows(ordinary)
  checks.push('多条固定：限高、独立滚动、全部和返回位置、短窗口缩减完整行及极短窗口入口')
  await setViewport(client, 1440, 800, false)
  await waitFor(client, `${geometry}?.dockHeight === ${initial.dockHeight}`, '恢复固定区高度')
  await click('[aria-label="收起固定会话"]')
  await expectRows(ordinary)
  await saveImage('pinned-folded.png')
  await click('[aria-label="展开固定会话"]')
  await expectRows([...ordinary, ...pinned])
  assert.equal((await evaluate(client, geometry)).dock, scrolled.dock)
  await click('[aria-label="收起固定会话"]')
  await expectRows(ordinary)
  const moved = ordinary.at(-1)
  assert.deepEqual(await dragAcrossBoundary(moved, pinned.length + 1), [
    moved,
    ...pinned,
    ...ordinary.slice(0, -1)
  ])
  assert.deepEqual(await dragAcrossBoundary(moved, pinned.length), [...pinned, ...ordinary])
  checks.push('普通和固定区域双向拖动，实际写入顺序和固定前缀正确')
}

async function verifyMobileEditing() {
  const edit = '[data-testid="sidebar-edit-work-sessions"]'
  const drawerOpen = `document.querySelector('[data-testid="mobile-work-session-drawer"]').dataset.open === 'true'`
  const open = async () => {
    await click('[aria-label="显示工作会话菜单"]')
    await waitFor(
      client,
      `${drawerOpen} && document.querySelector('${edit}')?.ariaLabel === '编辑会话列表'`,
      '打开抽屉进入浏览模式'
    )
  }
  const row = (id) => `[data-testid="work-session-row-${id}"]`
  const editing = `document.querySelector('${edit}')?.innerText.trim() === '完成'`
  const confirm = async (label) => {
    const button = `[...document.querySelectorAll('[data-slot="app-dialog-footer"] button')].find(b=>b.innerText.trim() === '${label}')`
    await waitFor(client, `!!${button}`, `删除弹窗可${label}`)
    await evaluate(client, `${button}.click()`)
    await waitFor(client, `!document.querySelector('[role="dialog"]')`, '关闭确认弹窗')
  }
  await setViewport(client, 390, 844, true)
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await waitFor(client, `!!document.querySelector('${edit}')`, '手机编辑图标挂载')
  await open()
  await click(row(sourceId))
  await waitFor(
    client,
    `!(${drawerOpen}) && document.querySelector('${row(sourceId)}').ariaPressed === 'true'`,
    '主动选择主会话关闭抽屉'
  )
  await open()
  await waitFor(client, `!!document.querySelector('${row(fixedId)}')`, '展开固定区')
  await saveImage('mobile-browse.png')
  await tap(edit)
  await waitFor(client, editing, '点击编辑图标')
  for (const id of [sourceId, fixedId]) {
    const grip = await centerOf(`[data-testid="work-session-drag-${id}"]`)
    const remove = await centerOf(`[data-testid="work-session-delete-${id}"]`)
    const center = await centerOf(row(id))
    assert.ok(grip.x < center.x && remove.x > center.x && Math.abs(grip.y - remove.y) < 1)
  }
  await tap(row(sourceId))
  await saveImage('mobile-edit.png')
  await input(searchInput, '登录')
  await expectRows([fixedId])
  assert.ok(
    await evaluate(
      client,
      `document.querySelector('[data-testid="work-session-drag-${fixedId}"]').disabled`
    )
  )
  await input(searchInput, '')
  await waitFor(
    client,
    `!!document.querySelector('[data-testid="work-session-drag-${sourceId}"]:enabled')`,
    '清空搜索恢复拖动'
  )
  await dragAcrossBoundary(otherId, 7, true)
  await dragAcrossBoundary(otherId, 6, true)
  await tap(edit)
  await waitFor(client, `!(${editing}) && ${drawerOpen}`, '完成编辑后留在列表')
  await openMobileMenu(sourceId)
  await tap(`[role="menuitem"][data-testid="work-session-delete-${sourceId}"]`)
  await confirm('取消')
  await verifyInlineActions(sourceId, false)
  await setTheme('light')
  await tap(edit)
  await waitFor(client, editing, '再次进入编辑')
  await saveImage('mobile-edit-light.png')
  for (const id of [sourceId, fixedId]) {
    await tap(`[data-testid="work-session-delete-${id}"]`)
    await confirm('删除')
    await waitFor(
      client,
      `!document.querySelector('${row(id)}') && document.querySelector('[data-testid="pinned-session-list"] [data-selected]') && ${drawerOpen} && ${editing}`,
      '连续删除后焦点转向固定会话并保持编辑'
    )
  }
  await click('[aria-label="关闭工作会话菜单"]')
  await open()
  await verifyInlineActions(otherId, false)
  checks.push(
    '手机编辑：左侧触摸拖拽跨区、筛选禁拖、右侧删除、长按取消删除、连续删除当前主会话及固定项、关闭后退出编辑'
  )
}

try {
  fixture = await prepare()
  appPort = await reservePort()
  cdpPort = await reservePort()
  runtime = spawnE2eServer({
    projectRoot,
    agentDir,
    port: appPort,
    development: true,
    nextDirectory: buildRoot,
    onOutput: (text) => {
      output += text
    }
  })
  await waitForHttp(`http://127.0.0.1:${appPort}/api/health`, 60_000, 'Pi Desk', () => output)
  browser = spawnEdge(
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    cdpPort,
    join(runRoot, 'browser-profile'),
    '1440,900'
  )
  await waitForBrowserReady(browser, cdpPort)
  client = await createCdpPage(cdpPort)
  await setViewport(client, 1440, 900, false)
  await navigate(client, `http://127.0.0.1:${appPort}/login`)
  const login = await api('/api/auth/login', { password })
  assert.equal(login.status, 200, JSON.stringify(login.body))
  await verifyApi()
  await verifyUi()
  await verifyPinnedOverflow()
  await verifyMobileEditing()
  succeeded = true
} catch (error) {
  await mkdir(runRoot, { recursive: true })
  if (client)
    await Promise.race([
      saveImage('failure.png').catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 5_000))
    ])
  console.error(error)
  process.exitCode = 1
} finally {
  if (client) {
    await Promise.race([
      client.send('Browser.close').catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 1000))
    ])
    client.close()
  }
  try {
    if (browser) await stopBrowserTree(browser, cdpPort)
  } finally {
    if (runtime) await stopE2eServerTree(runtime)
  }
  await mkdir(runRoot, { recursive: true })
  await writeFile(join(runRoot, 'server.log'), output)
  await writeFile(
    join(runRoot, 'result.json'),
    JSON.stringify({ succeeded, checks, portsReleased: true, appPort, cdpPort }, null, 2)
  )
  console.log(JSON.stringify({ succeeded, checks, runRoot, portsReleased: true }, null, 2))
  if (succeeded) {
    await rm(testRoot, { recursive: true, force: true })
    await rm(buildRoot, { recursive: true, force: true })
    await rm(join(runRoot, 'browser-profile'), { recursive: true, force: true })
  }
}
