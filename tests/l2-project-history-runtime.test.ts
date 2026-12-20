import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate as waitImmediate } from 'node:timers/promises'
import type {
  L4GitChanges,
  L4GitCommit,
  L4GitLog,
  L4GitReadBranches
} from '../src/common/l4_foundation/git/l4-git-history-contract'
import type { L3ProjectReader } from '../src/client/l3_modules/project-files/l3-project-reader'
import { L3ProjectFileRuntime } from '../src/client/l3_modules/project-files/l3-project-file-runtime'
import { L2ProjectHistoryRuntime } from '../src/client/l2_biz/project-preview/runtime/l2-project-history-runtime'

function commit(oid: string, subject = oid): L4GitCommit {
  return {
    oid,
    parents: [],
    subject,
    author: 'test',
    timestampMs: 1,
    refs: []
  }
}

function log(oid: string): L4GitLog {
  return { tip: oid, exclude: null, items: [commit(oid)], hasMore: false, truncated: false }
}

function changes(target: string, selectedCommit: L4GitCommit | null = null): L4GitChanges {
  return {
    comparison: { base: null, target, original: null },
    commit: selectedCommit
      ? { ...selectedCommit, message: selectedCommit.subject, selectedParent: null }
      : null,
    items: [{ path: 'src/app.ts', oldPath: null, status: 'modified' }],
    hasMore: false,
    truncated: false
  }
}

function branches(): L4GitReadBranches {
  return {
    head: { type: 'branch', name: 'main' },
    recent: ['main'],
    local: ['main'],
    remote: [],
    upstream: null
  }
}

function filesRuntime(reader: L3ProjectReader): L3ProjectFileRuntime {
  return new L3ProjectFileRuntime('C:/project', reader, { imagePreviewMode: () => 'original' })
}

test('作者筛选携带组合查询、分页并只用已加载提交生成建议，切仓库后重置', async () => {
  const requests: Array<{ root: string; query: Parameters<L3ProjectReader['log']>[1] }> = []
  const reader: L3ProjectReader = {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async () => ({ kind: 'text', path: 'x', content: '', size: 0 }),
    diff: async () => ({
      kind: 'text',
      original: { path: 'x', content: '' },
      modified: { path: 'x', content: '' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: async (root, query) => {
      requests.push({ root, query })
      const item = commit(query.page.index === 1 ? 'a'.repeat(40) : 'b'.repeat(40))
      return {
        ...log(item.oid),
        items: [
          {
            ...item,
            subject: `page ${query.page.index}`,
            author: `Loaded Author ${query.page.index}`
          },
          ...(query.page.index === 1
            ? [{ ...item, oid: 'c'.repeat(40), author: 'Loaded Author 1' }]
            : [])
        ],
        hasMore: query.page.index === 1
      }
    },
    changes: async () => changes('d'.repeat(40))
  }
  const runtime = new L2ProjectHistoryRuntime(reader, filesRuntime(reader))
  runtime.setRepository('first')
  runtime.setAuthor('Known')
  runtime.setQuery('needle')
  await new Promise((resolve) => setTimeout(resolve, 260))
  assert.equal(requests.at(-1)?.query.author, 'Known')
  assert.equal(requests.at(-1)?.query.query, 'needle')
  assert.equal(requests.at(-1)?.query.page.index, 1)
  assert.deepEqual(runtime.state.authorSuggestions, ['Loaded Author 1'])

  const beforePage = requests.length
  runtime.loadMoreLog()
  runtime.loadMoreLog()
  assert.equal(requests.length, beforePage + 1)
  await waitImmediate()
  assert.equal(requests.at(-1)?.query.page.index, 2)
  runtime.loadMoreLog()
  assert.equal(requests.length, beforePage + 1)
  assert.deepEqual(runtime.state.authorSuggestions, ['Loaded Author 1', 'Loaded Author 2'])

  runtime.setRepository('second')
  assert.equal(runtime.state.author, '')
  assert.deepEqual(runtime.state.authorSuggestions, [])
  await waitImmediate()
  runtime.dispose()
})

test('快速切仓库时迟到成功与错误均不能污染当前历史', async () => {
  const pending: Array<{
    root: string
    resolve: (value: L4GitLog) => void
    reject: (error: Error) => void
  }> = []
  const reader: L3ProjectReader = {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async () => ({ kind: 'text', path: 'src/app.ts', content: '', size: 0 }),
    diff: async () => ({
      kind: 'text',
      original: { path: 'src/app.ts', content: '' },
      modified: { path: 'src/app.ts', content: '' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: (_root, _query, signal) =>
      new Promise<L4GitLog>((resolve, reject) => {
        const item = { root: _root, resolve, reject }
        pending.push(item)
        signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
      }),
    changes: async () => changes('b'.repeat(40))
  }
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  runtime.setRepository('A')
  runtime.setRepository('B')
  const first = pending.find((item) => item.root === 'A')
  const second = pending.find((item) => item.root === 'B')
  assert.ok(first)
  assert.ok(second)
  first.reject(new Error('旧错误'))
  second.resolve(log('b'.repeat(40)))
  await waitImmediate()
  await waitImmediate()
  assert.equal(runtime.state.repositoryRoot, 'B')
  assert.equal(runtime.state.log.error, null)
  assert.equal(runtime.state.log.data?.tip, 'b'.repeat(40))
  runtime.dispose()
})

test('累计比较、提交单次比较、返回累计保持固定范围并可打开Diff', async () => {
  const calls: string[] = []
  const selected = commit('c'.repeat(40), '单次提交')
  const reader: L3ProjectReader = {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async () => ({ kind: 'text', path: 'src/app.ts', content: '', size: 0 }),
    diff: async () => ({
      kind: 'text',
      original: { path: 'src/app.ts', content: 'old' },
      modified: { path: 'src/app.ts', content: 'new' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: async (_root, query) => {
      calls.push(`log:${query.tip}`)
      return log('t'.repeat(40))
    },
    changes: async (_root, query) => {
      calls.push('commit' in query.selection ? 'commit' : query.selection.strategy)
      return 'commit' in query.selection ? changes(selected.oid, selected) : changes('t'.repeat(40))
    }
  }
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  runtime.setRepository('')
  runtime.setMode('compare')
  runtime.setRevision('base', 'refs/heads/main')
  await waitImmediate()
  await waitImmediate()
  assert.equal(runtime.state.changes.status, 'ready')
  runtime.selectCommit(selected)
  await waitImmediate()
  await waitImmediate()
  assert.equal(runtime.state.selectedCommit, selected.oid)
  assert.equal(runtime.state.changes.data?.commit?.oid, selected.oid)
  runtime.showAggregate()
  await waitImmediate()
  await waitImmediate()
  assert.equal(runtime.state.selectedCommit, null)
  assert.equal(runtime.state.changes.data?.commit, null)
  runtime.openChange('src/app.ts')
  assert.equal(files.state.activeDiff?.status, 'loading')
  await waitImmediate()
  const opened = files.state.activeDiff
  runtime.selectCommit(selected)
  await waitImmediate()
  assert.equal(files.state.activeDiff, opened)
  runtime.setRevision('target', 'refs/heads/another')
  await waitImmediate()
  assert.equal(files.state.activeDiff, opened)
  runtime.setRepository('another-repository')
  await waitImmediate()
  assert.equal(files.state.activeDiff, opened)
  assert.ok(calls.includes('merge-base'))
  assert.ok(calls.includes('commit'))
  runtime.dispose()
  files.dispose()
})

test('恢复已选提交时保留先恢复的历史 Diff', async () => {
  const selected = commit('c'.repeat(40))
  const reader: L3ProjectReader = {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async () => ({ kind: 'text', path: 'src/app.ts', content: '', size: 0 }),
    diff: async () => ({
      kind: 'text',
      original: { path: 'src/app.ts', content: 'old' },
      modified: { path: 'src/app.ts', content: 'new' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: async () => log(selected.oid),
    changes: async () => changes(selected.oid, selected)
  }
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  files.openDiff('', 'src/app.ts', { baseCommit: null, targetCommit: selected.oid })
  runtime.restoreBrowsing({
    repositoryRoot: '',
    mode: 'history',
    tip: 'HEAD',
    base: '',
    target: 'HEAD',
    strategy: 'merge-base',
    query: '',
    author: '',
    selectedCommit: selected.oid,
    selectedChangePath: 'src/app.ts',
    logScroll: 0,
    changesScroll: 0
  })
  await waitImmediate()
  await waitImmediate()
  assert.equal(runtime.state.selectedCommit, selected.oid)
  assert.equal(runtime.state.selectedChangePath, 'src/app.ts')
  assert.equal(files.state.activeDiff?.comparison?.targetCommit, selected.oid)
  runtime.dispose()
  files.dispose()
})

test('搜索与分页触发独立请求，dispose后迟到结果不再发布', async () => {
  let logCalls = 0
  let aborted = false
  const reader: L3ProjectReader = {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async () => ({ kind: 'text', path: 'x', content: '', size: 0 }),
    diff: async () => ({
      kind: 'text',
      original: { path: 'x', content: '' },
      modified: { path: 'x', content: '' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: async (_root, query, signal) => {
      logCalls += 1
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 260)
        signal?.addEventListener(
          'abort',
          () => {
            aborted = true
            clearTimeout(timer)
            resolve()
          },
          { once: true }
        )
      })
      return { ...log('d'.repeat(40)), items: [commit('d'.repeat(40), query.query)] }
    },
    changes: async () => changes('d'.repeat(40))
  }
  const runtime = new L2ProjectHistoryRuntime(reader, filesRuntime(reader))
  runtime.setRepository('')
  runtime.setQuery('needle')
  await new Promise((resolve) => setTimeout(resolve, 300))
  runtime.dispose()
  await new Promise((resolve) => setTimeout(resolve, 300))
  assert.ok(logCalls >= 1)
  assert.equal(aborted, true)
})

function historyReader(overrides: Partial<L3ProjectReader>): L3ProjectReader {
  return {
    list: async () => ({ entries: [], truncated: false }),
    search: async () => ({ fileMatches: [], contentMatches: [], truncated: false }),
    get: async (path) => ({ kind: 'text', path, content: '', size: 0 }),
    diff: async (_root, path) => ({
      kind: 'text',
      original: { path, content: 'old' },
      modified: { path, content: 'new' }
    }),
    snapshot: async () => ({ repositories: [] }),
    branches: async () => branches(),
    log: async () => log('a'.repeat(40)),
    changes: async () => changes('a'.repeat(40)),
    ...overrides
  }
}

test('刷新保留当前提交和选中文件，结果不再包含该提交时改选有效项', async (context) => {
  const first = commit('a'.repeat(40))
  const second = commit('b'.repeat(40))
  let items = [first, second]
  const reader = historyReader({
    log: async () => ({ ...log(first.oid), items }),
    changes: async (_root, { selection }) => {
      assert.ok('commit' in selection)
      return changes(selection.commit, commit(selection.commit))
    }
  })
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  context.after(() => {
    runtime.dispose()
    files.dispose()
  })
  runtime.setRepository('')
  await waitImmediate()
  runtime.selectCommit(second)
  await waitImmediate()
  runtime.selectChange('src/app.ts')
  const refresh = runtime.refresh()
  assert.equal(runtime.state.log.data?.items.length, 2)
  assert.equal(runtime.state.changes.data?.commit?.oid, second.oid)
  await refresh
  assert.equal(runtime.state.log.data?.items.length, 2)
  assert.equal(runtime.state.selectedCommit, second.oid)
  assert.equal(runtime.state.selectedChangePath, 'src/app.ts')
  items = [first]
  await runtime.refresh()
  await waitImmediate()
  assert.equal(runtime.state.selectedCommit, first.oid)
  assert.equal(runtime.state.selectedChangePath, null)
  assert.equal(runtime.state.changes.data?.commit?.oid, first.oid)
  runtime.setQuery('different')
  assert.equal(runtime.state.log.data, null)
  assert.equal(runtime.state.changes.data, null)
})

test('分支比较刷新期间和完成后均保留当前单次提交，返回累计变更使用最新范围', async (context) => {
  const selected = commit('c'.repeat(40))
  let target = 'd'.repeat(40)
  const reader = historyReader({
    log: async () => log(selected.oid),
    changes: async (_root, { selection }) => {
      if ('commit' in selection) return changes(selected.oid, selected)
      const oid = selection.target === 'HEAD' ? target : selection.target
      const result = changes(oid)
      result.comparison.base = 'a'.repeat(40)
      return result
    }
  })
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  context.after(() => {
    runtime.dispose()
    files.dispose()
  })
  runtime.setRepository('')
  runtime.setMode('compare')
  runtime.setRevision('base', 'main')
  await waitImmediate()
  runtime.selectCommit(selected)
  await waitImmediate()
  target = 'e'.repeat(40)
  const refresh = runtime.refresh()
  assert.equal(runtime.state.changes.data?.commit?.oid, selected.oid)
  await refresh
  assert.equal(runtime.state.changes.data?.commit?.oid, selected.oid)
  runtime.showAggregate()
  await waitImmediate()
  assert.equal(runtime.state.changes.data?.comparison.target, target)
})

test('追加失败保留已有提交和位置，手动重试仍请求失败页；达到上限停止', async (context) => {
  let fail = true
  const requested: number[] = []
  const reader = historyReader({
    log: async (_root, query) => {
      requested.push(query.page.index)
      if (query.page.index === 2 && fail) throw new Error('分页失败')
      return {
        ...log('a'.repeat(40)),
        items: [commit(String(query.page.index).repeat(40))],
        hasMore: true
      }
    }
  })
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  context.after(() => {
    runtime.dispose()
    files.dispose()
  })
  runtime.setRepository('')
  await waitImmediate()
  runtime.setScroll('log', 320)
  runtime.loadMoreLog()
  await waitImmediate()
  assert.equal(runtime.state.log.status, 'error')
  assert.equal(runtime.state.log.data?.items.length, 1)
  assert.equal(runtime.scroll.log, 320)
  fail = false
  runtime.loadMoreLog()
  await waitImmediate()
  assert.deepEqual(requested, [1, 2, 2])
  assert.equal(runtime.state.log.status, 'ready')
  assert.equal(runtime.state.log.data?.items.length, 2)
  assert.equal(runtime.scroll.log, 320)
  runtime.state.log.data!.items = Array.from({ length: 2000 }, (_, index) =>
    commit(index.toString(16).padStart(40, '0'))
  )
  runtime.loadMoreLog()
  assert.deepEqual(requested, [1, 2, 2])
})

test('24px变更树折叠时保持可见锚点，触控行高切换保持同一行', async (context) => {
  const reader = historyReader({
    changes: async () => ({
      ...changes('a'.repeat(40)),
      items: ['a/one.ts', 'a/two.ts', 'b/three.ts', 'b/four.ts'].map((path) => ({
        path,
        oldPath: null,
        status: 'modified'
      }))
    })
  })
  const files = filesRuntime(reader)
  const runtime = new L2ProjectHistoryRuntime(reader, files)
  context.after(() => {
    runtime.dispose()
    files.dispose()
  })
  runtime.setChangeRowHeight(24)
  runtime.setRepository('')
  await waitImmediate()
  const before = runtime.getChangeRows().findIndex((row) => row.path === 'b/three.ts')
  runtime.setScroll('changes', before * 24 + 6)
  runtime.toggleChangeDirectory('a')
  const after = runtime.getChangeRows().findIndex((row) => row.path === 'b/three.ts')
  assert.equal(runtime.scroll.changes, after * 24 + 6)
  runtime.setChangeRowHeight(36)
  assert.equal(runtime.scroll.changes, after * 36 + 9)
})
