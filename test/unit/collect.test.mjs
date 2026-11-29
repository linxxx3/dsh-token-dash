import test from 'node:test'
import assert from 'node:assert/strict'
import { headerFromEvent, ingest, recordFromEvent } from '../../src/collect.js'
import { emptyState } from '../../src/core.js'

test('从 message.source 取 provider 与 model', () => {
  const record = recordFromEvent({
    type: 'assistant/message',
    time: 1_700_000_000_000,
    data: {
      usage: { inputTokens: 10, cacheReadTokens: 2, cacheWriteTokens: 0, outputTokens: 3 },
      message: { source: { kind: 'model', provider: 'zhipu', model: 'glm-5.3' } },
    },
  })
  assert.equal(record.provider, 'zhipu')
  assert.equal(record.model, 'glm-5.3')
  assert.equal(record.input, 10)
  assert.equal(record.cacheRead, 2)
  assert.equal(record.output, 3)
})

test('缺 provider 时归为 unknown', () => {
  const record = recordFromEvent({
    type: 'assistant/message',
    time: 1,
    data: {
      usage: { inputTokens: 1, outputTokens: 1 },
      message: { source: { model: 'glm-5.3' } },
    },
  })
  assert.equal(record.provider, 'unknown')
})

test('#43 request/header 解析 data.header.config', () => {
  assert.deepEqual(
    headerFromEvent({ type: 'request/header', data: { header: { config: { provider: 'deepseek-official', model: 'deepseek-v4.1-flash' } } } }),
    { provider: 'deepseek-official', model: 'deepseek-v4.1-flash', source: 'request-header' },
  )
  assert.equal(headerFromEvent({ type: 'request/header', data: {} }), undefined)
  assert.equal(headerFromEvent({ type: 'assistant/message', data: {} }), undefined)
})

test('#43 model/selection 作为次级归属信号', () => {
  assert.deepEqual(
    headerFromEvent({ type: 'model/selection', data: { provider: 'tencent', model: 'glm-5.3-ioa', reasoningEffort: 'max' } }),
    { provider: 'tencent', model: 'glm-5.3-ioa', source: 'model-selection' },
  )
  assert.equal(headerFromEvent({ type: 'model/selection', data: { reasoningEffort: 'max' } }), undefined)
})

test('#43 usage 无 source 时回退最近 request/header 归属', () => {
  const state = emptyState()
  const usageEvent = { type: 'assistant/message', seq: 2, time: 1, data: { usage: { inputTokens: 5, outputTokens: 1 }, message: { role: 'assistant', content: [] } } }
  // 无 header：保持 unknown
  let record = ingest(state, 's1', usageEvent)
  assert.equal(record.provider, 'unknown')
  // header 后的 usage：回退归属
  ingest(state, 's1', { type: 'request/header', seq: 3, time: 2, data: { header: { config: { provider: 'deepseek-official', model: 'deepseek-v4.1-flash' } } } })
  record = ingest(state, 's1', { ...usageEvent, seq: 4, time: 3 })
  assert.equal(record.provider, 'deepseek-official')
  assert.equal(record.model, 'deepseek-v4.1-flash')
})

test('#43 message.source 优先于 header 回退', () => {
  const state = emptyState()
  ingest(state, 's1', { type: 'request/header', seq: 1, time: 1, data: { header: { config: { provider: 'zhipu', model: 'glm-5.3' } } } })
  const record = ingest(state, 's1', {
    type: 'assistant/message', seq: 2, time: 2,
    data: { usage: { inputTokens: 1, outputTokens: 1 }, message: { source: { provider: 'deepseek-official', model: 'deepseek-flash' } } },
  })
  assert.equal(record.provider, 'deepseek-official')
  assert.equal(record.model, 'deepseek-flash')
  // 自带 source 的记录不标回退，日志不会被误报为串行
  assert.equal(record.attribution, undefined)
})

test('#43 回退命中带 attribution 标记，并落到回退 provider 的桶', () => {
  const state = emptyState()
  ingest(state, 's1', { type: 'model/selection', seq: 1, time: 1, data: { provider: 'tencent', model: 'glm-5.3-ioa' } })
  const record = ingest(state, 's1', {
    type: 'assistant/message', seq: 2, time: 2,
    data: { usage: { inputTokens: 4, outputTokens: 2 }, message: { role: 'assistant' } },
  })
  assert.equal(record.provider, 'tencent')
  assert.equal(record.model, 'glm-5.3-ioa')
  assert.equal(record.attribution, 'fallback')
  assert.equal(record.attributionSource, 'model-selection')
  const [bucket] = Object.values(state.days)
  assert.equal(bucket.providers.tencent.models['glm-5.3-ioa'].input, 4)
})

test('#43 同会话跨模型：缺 source 的用量各归最近信号，不串到后切换的模型', () => {
  const state = emptyState()
  ingest(state, 's1', { type: 'request/header', seq: 1, time: 1, data: { header: { config: { provider: 'opencode-go', model: 'deepseek-v4.1-flash' } } } })
  const first = ingest(state, 's1', {
    type: 'assistant/message', seq: 2, time: 2,
    data: { usage: { inputTokens: 10, outputTokens: 1 }, message: { role: 'assistant' } },
  })
  ingest(state, 's1', { type: 'model/selection', seq: 3, time: 3, data: { provider: 'tencent', model: 'glm-5.3-ioa' } })
  const second = ingest(state, 's1', {
    type: 'assistant/message', seq: 4, time: 4,
    data: { usage: { inputTokens: 20, outputTokens: 2 }, message: { role: 'assistant' } },
  })
  assert.equal(first.provider, 'opencode-go')
  assert.equal(first.model, 'deepseek-v4.1-flash')
  assert.equal(first.attributionSource, 'request-header')
  assert.equal(second.provider, 'tencent')
  assert.equal(second.model, 'glm-5.3-ioa')
  assert.equal(second.attributionSource, 'model-selection')
  const [bucket] = Object.values(state.days)
  assert.equal(bucket.providers['opencode-go'].models['deepseek-v4.1-flash'].input, 10)
  assert.equal(bucket.providers.tencent.models['glm-5.3-ioa'].input, 20)
})
