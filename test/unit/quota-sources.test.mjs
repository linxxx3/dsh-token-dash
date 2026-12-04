import test from 'node:test'
import assert from 'node:assert/strict'
import { parseMiniMaxBalance, parseMiniMaxRemains, parseOllamaBalance, parseOllamaUsage, PROVIDER_SOURCES } from '../../src/quota-sources.js'

test('Ollama 金额态：amount 为合计，used 只算套餐进度', () => {
  const parsed = parseOllamaBalance({
    included: {
      balance_usd: 72.5,
      allowance_usd: 100,
      period: { from: '2026-09-15T09:30:00Z', until: '2026-10-15T09:30:00Z' },
    },
    purchased: { balance_usd: 25 },
  })
  assert.deepEqual(parsed.windows, [])
  assert.equal(parsed.balance.amount, 97.5)
  assert.equal(parsed.balance.packageLeft, 72.5)
  assert.equal(parsed.balance.allowance, 100)
  assert.equal(parsed.balance.used, 27.5)
  assert.equal(parsed.balance.purchased, 25)
  assert.equal(parsed.balance.periodEnd, Date.parse('2026-10-15T09:30:00Z'))
  assert.equal(parsed.balance.status, 'ok')
  assert.equal(parsed.balance.currency, 'USD')
})

test('Ollama 旧套餐态：session/weekly 转百分比，amount 取 purchased', () => {
  const parsed = parseOllamaBalance({
    included: {
      session: { remaining_percent: 75, resets_at: '2026-10-01T07:00:00Z' },
      weekly: { remaining_percent: 40, resets_at: '2026-10-05T00:00:00Z' },
    },
    purchased: { balance_usd: 25 },
  })
  assert.deepEqual(parsed.windows.map((item) => [item.key, item.usedPercent]), [['session', 25], ['week', 60]])
  assert.equal(parsed.windows[0].resetAt, Date.parse('2026-10-01T07:00:00Z'))
  assert.equal(parsed.balance.legacy, true)
  assert.equal(parsed.balance.amount, 25)
  assert.equal(parsed.balance.allowance, undefined)
})

test('Ollama 两态都缺：返回 error，不伪造 0', () => {
  for (const body of [{}, { included: {} }, { included: { balance_usd: 1 } }, null]) {
    const parsed = parseOllamaBalance(body)
    assert.equal(parsed.balance.status, 'error')
    assert.equal(parsed.balance.amount, null)
    assert.equal(parsed.balance._error.kind, 'parse')
  }
})

test('Ollama usage：只取 totals，缺失返回空对象', () => {
  const parsed = parseOllamaUsage({
    range: '30d',
    totals: {
      request_count: 3,
      usage_usd: 0.01718,
      input_tokens: 1200,
      cached_input_tokens: 200,
      output_tokens: 300,
    },
  })
  assert.equal(parsed.channel.range, '30d')
  assert.equal(parsed.channel.usageUsd, 0.01718)
  assert.equal(parsed.channel.requests, 3)
  assert.equal(parsed.channel.inputTokens, 1200)
  assert.equal(parsed.channel.cachedInputTokens, 200)
  assert.equal(parsed.channel.outputTokens, 300)
  assert.deepEqual(parseOllamaUsage({}), {})
  assert.deepEqual(parseOllamaUsage(null), {})
})

test('MiniMax：剩余百分比取补数，秒级时间戳归一为毫秒', () => {
  const parsed = parseMiniMaxRemains({
    base_resp: { status_code: 0 },
    model_remains: [{
      model_name: 'general',
      end_time: 1796400000,
      weekly_end_time: 1796800000,
      current_interval_status: 1,
      current_interval_remaining_percent: 42.5,
      current_interval_total_count: 0,
      current_weekly_status: 1,
      current_weekly_remaining_percent: 82,
    }],
  })
  assert.deepEqual(parsed.windows.map((item) => [item.key, item.usedPercent]), [['5h', 57.5], ['week', 18]])
  assert.equal(parsed.windows[0].resetAt, 1796400000000)
  assert.equal(parsed.windows[0].source, 'official')
})

test('MiniMax：status=2 强制 100%，status=3 不出窗，双窗无限返回 unlimited', () => {
  const exhausted = parseMiniMaxRemains({
    model_remains: [{ model_name: 'general', current_interval_status: 2, current_interval_remaining_percent: 12, current_weekly_status: 2, current_weekly_remaining_percent: 30 }],
  })
  assert.deepEqual(exhausted.windows.map((item) => item.usedPercent), [100, 100])
  const unlimited = parseMiniMaxRemains({
    model_remains: [{ model_name: 'general', current_interval_status: 3, current_weekly_status: 3 }],
  })
  assert.deepEqual(unlimited.windows, [])
  assert.equal(unlimited.unlimited, true)
})

test('MiniMax：1004 归 auth，其它业务码归 business，无 general 桶不出窗', () => {
  assert.equal(parseMiniMaxRemains({ base_resp: { status_code: 1004 } }).businessError.kind, 'auth')
  assert.equal(parseMiniMaxRemains({ base_resp: { status_code: 1002 } }).businessError.kind, 'business')
  assert.deepEqual(parseMiniMaxRemains({ model_remains: [{ model_name: 'video' }] }).windows, [])
  assert.deepEqual(parseMiniMaxRemains(null).windows, [])
})

test('MiniMax：按量余额取 available_amount，缺字段记 error 不写 0', () => {
  assert.equal(parseMiniMaxBalance({ available_amount: 12.3 }).balance.amount, 12.3)
  assert.equal(parseMiniMaxBalance({ available_amount: 12.3 }).balance.status, 'ok')
  const missing = parseMiniMaxBalance({})
  assert.equal(missing.balance.status, 'error')
  assert.equal(missing.balance.amount, null)
  assert.equal(missing.balance._error.kind, 'parse')
  assert.equal(parseMiniMaxBalance({ base_resp: { status_code: 1004 } }).balance._error.kind, 'auth')
})

test('源表：minimax 订阅、双区域、hint/keyKinds/余额端点齐全', () => {
  const minimax = PROVIDER_SOURCES.find((source) => source.id === 'minimax')
  assert.equal(minimax.kind, 'subscription')
  assert.equal(minimax.currency, 'CNY')
  assert.deepEqual(minimax.credential.refs, ['MINIMAX_CN_API_KEY', 'MINIMAX_API_KEY'])
  assert.deepEqual(Object.keys(minimax.quota.regions), ['cn', 'global'])
  assert.equal(minimax.quota.regions.cn.currency, 'CNY')
  assert.equal(minimax.quota.regions.global.currency, 'USD')
  assert.match(minimax.quota.regions.cn.urls[0], /www\.minimax\.cn\/v1\/token_plan\/remains/)
  assert.match(minimax.quota.regions.cn.balanceUrl, /query_balance/)
  assert.equal(minimax.quota.probeTimeoutMs, 4000)
  assert.deepEqual(minimax.quota.keyKinds, [['sk-cp-', 'subscription'], ['sk-api-', 'paygo']])
})

test('源表：ollama 声明 api / USD / bearer，且带 usage 钩子', () => {
  const ollama = PROVIDER_SOURCES.find((source) => source.id === 'ollama')
  assert.equal(ollama.kind, 'api')
  assert.equal(ollama.currency, 'USD')
  assert.deepEqual(ollama.credential, { type: 'bearer', refs: ['OLLAMA_API_KEY'] })
  assert.equal(ollama.quota.url, 'https://ollama.com/api/balance')
  assert.equal(ollama.usage.range, '30d')
  assert.equal(ollama.usage.url, 'https://ollama.com/api/usage')
})
