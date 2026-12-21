import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesAgent, updateChanges, type AgentSetting } from '../src/browser-settings-data.js'

const dev: AgentSetting = { name: 'dev', model: 'test/fast', thinking: 'high', disabled: false }
const review: AgentSetting = { ...dev, name: 'review', disabled: true }

test('跨筛选编辑按角色累计差异，恢复原值后只保留实际更改', () => {
  const first = updateChanges(new Map(), [dev], { thinking: 'off' })
  const second = updateChanges(first, [review, first.get('dev')!.after], {
    disabled: false,
    model: 'test/fast'
  })
  assert.equal(second.get('dev')?.after.thinking, 'off')
  const changes = updateChanges(second, [second.get('dev')!.after], { thinking: 'high' })
  assert.deepEqual(
    [...changes.values()],
    [{ before: review, after: { ...review, disabled: false } }]
  )
})

test('停用保留原配置，重新启用并恢复默认模型时清空思考等级', () => {
  const disabled = updateChanges(new Map(), [dev], { disabled: true, model: '', thinking: null })
  assert.deepEqual(disabled.get('dev')?.after, { ...dev, disabled: true })
  const changes = updateChanges(disabled, [disabled.get('dev')!.after, review], {
    disabled: false,
    model: ''
  })
  for (const { before, after } of changes.values()) {
    assert.deepEqual(after, { name: before.name, disabled: false, model: '', thinking: null })
  }
  assert.equal(changes.size, 2)
})

test('列表搜索按显示名和提供商匹配，不把模型内部 preview ID 误判为 review 角色', () => {
  const models = new Map([['test/preview', { name: 'Fast', provider: 'test', modelId: 'preview' }]])
  const agent = { ...dev, model: 'test/preview' }
  assert.equal(matchesAgent(agent, models, 'review'), false)
  assert.equal(matchesAgent(agent, models, 'fast'), true)
  assert.equal(matchesAgent(agent, models, 'test'), true)
  assert.equal(matchesAgent(review, models, 'review'), true)
})
