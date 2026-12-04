import test from 'node:test'
import assert from 'node:assert/strict'
import { logAdapterEvents, logAdapterFailures, missSignature, parseGlmQuota, parseKimiQuota, parseOpenRouterCredits, readProviders, readSubscriptions, resetRegionPins, toSnapshot } from '../../src/adapters.js'
import { parseCommandCodeCredits, parseOpenCodeUsage } from '../../src/quota-sources.js'
import { emptyState, stampProviderKinds } from '../../src/core.js'

test('withHostTimeout：永不 resolve 的 promise 超时抛 HostTimeoutError', async () => {
  const { withHostTimeout, errorDetail } = await import('../../src/adapters.js')
  const never = new Promise(() => {})
  await assert.rejects(
    () => withHostTimeout(never, 'test.never'),
    (error) => {
      assert.equal(error.name, 'HostTimeout')
      return true
    },
  )
  // 归类为 host-timeout，与普通 timeout / network 区分
  const hostError = new Error('host-timeout:test')
  hostError.name = 'HostTimeout'
  assert.equal(errorDetail(hostError).kind, 'host-timeout')
})

test('withHostTimeout：正常 resolve 不受影响', async () => {
  const { withHostTimeout } = await import('../../src/adapters.js')
  assert.equal(await withHostTimeout(Promise.resolve('ok'), 'test.fast'), 'ok')
})

test('withHostTimeout：原始异常原样透传，不被吞掉', async () => {
  const { withHostTimeout } = await import('../../src/adapters.js')
  const boom = new Error('upstream-500')
  await assert.rejects(
    () => withHostTimeout(Promise.reject(boom), 'test.fail'),
    (error) => error === boom,
  )
})

test('toSnapshot：_stale 透出为只读 stale', () => {
  const snapshot = toSnapshot({ id: 'deepseek-official', kind: 'api', currency: 'CNY', _stale: true })
  assert.equal(snapshot.stale, true)
  const normal = toSnapshot({ id: 'zhipu', kind: 'api', currency: 'CNY' })
  assert.equal(normal.stale, false)
})

test('GLM parses TOKENS_LIMIT unit 3/6 and ignores TIME_LIMIT', () => {
  const windows = parseGlmQuota({
    success: true,
    data: {
      limits: [
        { type: 'TOKENS_LIMIT', unit: 3, percentage: 42.5, nextResetTime: 100 },
        { type: 'TOKENS_LIMIT', unit: 6, percentage: 18.2, nextResetTime: 200 },
        { type: 'TIME_LIMIT', percentage: 99 },
      ],
    },
  })
  assert.deepEqual(windows.map((item) => [item.key, item.usedPercent]), [['5h', 42.5], ['week', 18.2]])
})

test('GLM empty/malformed returns no windows', () => {
  assert.deepEqual(parseGlmQuota({ data: { limits: [] } }), [])
  assert.deepEqual(parseGlmQuota({ data: { limits: [{ type: 'TOKENS_LIMIT', unit: 3 }] } }), [])
})

test('Kimi current usages and legacy limits', () => {
  const current = parseKimiQuota({ data: { usages: { limit_5h: { used_ratio: 30, reset_time: 1 }, limit_month_code: { used_ratio: 12, reset_time: 2 } }, usage: { used_ratio: 18, reset_time: 3 } } })
  assert.deepEqual(current.map((item) => [item.key, item.usedPercent]), [['5h', 30], ['week', 18], ['month', 12]])
  const legacy = parseKimiQuota({ limits: [{ detail: { limit: 100, remaining: 70, resetTime: 10 } }, { detail: { limit: 100, remaining: 60, resetTime: 20 } }], usage: { limit: 100, used: 18, resetTime: 30 } })
  assert.equal(legacy.find((item) => item.key === '5h').usedPercent, 40)
  assert.equal(legacy.find((item) => item.key === 'week').usedPercent, 18)
})

test('Kimi usages accept snake_case and camelCase, ISO reset, 5h/week/month order', () => {
  const camel = parseKimiQuota({ data: { usages: {
    limit5h: { usedRatio: 30, resetTime: '2026-12-05T12:00:00Z' },
    limit7d: { usedRatio: 18 },
    monthTotal: { usedRatio: 12 },
  } } })
  assert.deepEqual(camel.map((item) => [item.key, item.usedPercent]), [['5h', 30], ['week', 18], ['month', 12]])
  assert.equal(camel[0].resetAt, Date.parse('2026-12-05T12:00:00Z'))

  const snake = parseKimiQuota({ data: { usages: {
    limit_5h: { used_ratio: 5 },
    limit_7d: { used_ratio: 7 },
    limit_month_code: { used_ratio: 9 },
  } } })
  assert.deepEqual(snake.map((item) => [item.key, item.usedPercent]), [['5h', 5], ['week', 7], ['month', 9]])

  const monthCode = parseKimiQuota({ data: { usages: { monthCode: { usedRatio: 11 } } } })
  assert.deepEqual(monthCode.map((item) => [item.key, item.usedPercent]), [['month', 11]])
})

test('Kimi coding quota sends CLI user-agent', async () => {
  const seen = []
  const restore = mockFetch(async (url, init) => {
    seen.push({ url: String(url), headers: init?.headers ?? {} })
    return {
      ok: true,
      status: 200,
      json: async () => ({ data: { usages: { limit_5h: { used_ratio: 30, reset_time: 1 } } } }),
    }
  })
  try {
    const providers = await readProviders(ctxWith({ KIMI_API_KEY: 'sk-test' }), { billingModes: { moonshot: 'subscription' } })
    const moonshot = providers.find((item) => item.id === 'moonshot')
    assert.deepEqual(moonshot.windows.map((item) => [item.key, item.usedPercent]), [['5h', 30]])
    const call = seen.find((item) => item.url.includes('/coding/v1/usages'))
    assert.ok(call, 'Kimi coding usage endpoint must be requested')
    assert.equal(call.headers['user-agent'], 'KimiCLI/1.6')
    assert.match(call.headers.authorization, /^Bearer sk-test$/)
  } finally {
    restore()
  }
})

test('OpenRouter credits', () => {
  const parsed = parseOpenRouterCredits({ data: { total_credits: 50, total_usage: 12.5 } })
  assert.equal(parsed.amount, 37.5)
  assert.equal(parsed.currency, 'USD')
  assert.equal(parsed.status, 'ok')
  assert.equal(parseOpenRouterCredits({ data: { total_credits: 50 } }), null)
})

function ctxWith(keys = {}) {
  return {
    get(name) {
      if (name === 'credentials') {
        return { resolve: async (keyName) => (keys[keyName] !== undefined ? { value: keys[keyName] } : undefined) }
      }
      return undefined
    },
  }
}

function mockFetch(handler) {
  const original = globalThis.fetch
  globalThis.fetch = async (url, init) => handler(String(url), init)
  return () => {
    globalThis.fetch = original
  }
}

test('手动订阅模式：GLM quota 401 保留订阅卡（套餐查询失败）', async () => {
  const restore = mockFetch(async () => ({ ok: false, status: 401, json: async () => null }))
  try {
    const providers = await readProviders(ctxWith({ ZHIPU_API_KEY: 'sk-test' }), { billingModes: { zhipu: 'subscription' } })
    const zhipu = providers.find((item) => item.id === 'zhipu')
    assert.equal(zhipu.kind, 'subscription')
    assert.equal(zhipu.name, 'GLM Coding')
    assert.deepEqual(zhipu.windows, [])
  } finally {
    restore()
  }
})

test('手动订阅模式：Kimi coding quota 失败保留订阅卡', async () => {
  const restore = mockFetch(async () => ({ ok: false, status: 500, json: async () => null }))
  try {
    const providers = await readProviders(ctxWith({ KIMI_API_KEY: 'sk-test' }), { billingModes: { moonshot: 'subscription' } })
    const moonshot = providers.find((item) => item.id === 'moonshot')
    assert.equal(moonshot.kind, 'subscription')
    assert.equal(moonshot.name, 'Kimi Coding')
    assert.deepEqual(moonshot.windows, [])
  } finally {
    restore()
  }
})

test('hide 模式过滤；showBalance=false 仍请求余额（#31：开关只控制 P1）', async () => {
  const fetched = []
  const restore = mockFetch(async (url) => {
    fetched.push(url)
    return { ok: false, status: 404, json: async () => null }
  })
  try {
    const providers = await readProviders(ctxWith({ DEEPSEEK_API_KEY: 'sk-test', ZHIPU_API_KEY: 'sk-test' }), {
      showBalance: false,
      billingModes: { zhipu: 'hide' },
    })
    assert.equal(providers.find((item) => item.id === 'zhipu'), undefined)
    const deepseek = providers.find((item) => item.id === 'deepseek-official')
    assert.notEqual(deepseek.balance, undefined)
    assert.equal(fetched.some((url) => url.includes('user/balance')), true)
  } finally {
    restore()
  }
})

test('readProviders 空结果附带 misses，区分未配置与隐藏', async () => {
  const none = await readProviders(ctxWith({}), {})
  assert.equal(none.length, 0)
  assert.deepEqual(none.misses, [
    'deepseek-official:none',
    'zhipu:none',
    'moonshot:none',
    'openrouter:none',
    'qwen:none',
    'opencode-go:none',
    'command-code:none',
    'ollama:none',
    'minimax:none',
  ])
  const hidden = await readProviders(ctxWith({ DASHSCOPE_API_KEY: 'sk-test' }), { billingModes: { qwen: 'hide' } })
  assert.equal(hidden.misses.includes('qwen:hidden'), true)
})

test('OpenCode 与 Command Code 解析窗口/credits', () => {
  const opencode = parseOpenCodeUsage({
    data: { usage: { fiveHour: { usedPercent: 12 }, weekly: { used_ratio: 0.34 }, monthly: { used: 58, limit: 100 } } },
  })
  assert.deepEqual(opencode.map((item) => [item.key, item.usedPercent]), [['5h', 12], ['week', 34], ['month', 58]])
  const command = parseCommandCodeCredits({
    data: { credits: 12.5, windowLimits: { fiveHour: { usedPercent: 96 }, weekly: { used: 61, limit: 100 } } },
  })
  assert.deepEqual(command.windows.map((item) => [item.key, item.usedPercent]), [['5h', 96], ['week', 61]])
  assert.equal(command.balance.amount, 12.5)
  assert.equal(command.balance.currency, 'CNY')
})

test('readProviders 接入 OpenCode 与 Command Code，并按源缓存', async () => {
  let calls = 0
  const urls = []
  const restore = mockFetch(async (url) => {
    calls += 1
    urls.push(url)
    if (url.includes('opencode.ai')) {
      return { ok: true, status: 200, json: async () => ({ data: { usage: { fiveHour: { usedPercent: 12 } } } }) }
    }
    return { ok: true, status: 200, json: async () => ({ data: { credits: 12.5, windowLimits: { fiveHour: { usedPercent: 96 } } } }) }
  })
  try {
    const cache = new Map()
    const prefs = {}
    const ctx = ctxWith({ OPENCODE_GO_API_KEY: 'sk-test', COMMAND_CODE_API_KEY: 'sk-test', COMMAND_CODE_ORG_ID: 'org-1' })
    const first = await readProviders(ctx, prefs, cache)
    const second = await readProviders(ctx, prefs, cache)
    assert.equal(calls, 2)
    const opencode = first.find((item) => item.id === 'opencode-go')
    const command = first.find((item) => item.id === 'command-code')
    assert.equal(opencode.currency, 'USD')
    assert.equal(opencode.windows[0].usedPercent, 12)
    assert.equal(command.currency, 'CNY')
    assert.equal(command.windows[0].usedPercent, 96)
    assert.equal(command.balance.amount, 12.5)
    assert.equal(urls.some((url) => url.includes('orgId=org-1')), true)
    assert.deepEqual(second.map((item) => item.id), first.map((item) => item.id))
  } finally {
    restore()
  }
})

test('logAdapterFailures 把源级异常映射到 adapter.<id> detect.fail', () => {
  const events = []
  const log = { info: () => {}, warn: (module, event, meta) => events.push([module, event, meta]) }
  logAdapterFailures(log, [
    { id: 'opencode-go', error: { kind: 'network' } },
    { id: 'command-code', error: { kind: 'http', status: 503, upstream: true } },
  ])
  assert.deepEqual(events, [
    ['adapter.opencode', 'detect.fail', { errorKind: 'network' }],
    ['adapter.commandcode', 'detect.fail', { errorKind: 'http', httpStatus: 503, upstream: true }],
  ])
})

test('Qwen 国际站 Key 按 USD，国内站按 CNY', async () => {
  const intl = await readProviders(ctxWith({ DASHSCOPE_INTL_API_KEY: 'sk-test' }), {})
  assert.equal(intl.find((item) => item.id === 'qwen').currency, 'USD')
  const domestic = await readProviders(ctxWith({ DASHSCOPE_API_KEY: 'sk-test' }), {})
  assert.equal(domestic.find((item) => item.id === 'qwen').currency, 'CNY')
})

test('toSnapshot 统一 windows/error/status，不泄漏旧字段', () => {
  const snap = toSnapshot({
    id: 'zhipu',
    kind: 'subscription',
    currency: 'CNY',
    plans: [{ key: '5h' }],
    _quotaError: { kind: 'parse' },
  })
  assert.deepEqual(snap.windows, [{ key: '5h' }])
  assert.equal(snap.quotaError.kind, 'parse')
  assert.equal(snap.status, 'ok')
  assert.equal('plans' in snap, false)
  assert.equal('_quotaError' in snap, false)
  const failed = toSnapshot({ id: 'deepseek-official', kind: 'api', currency: 'CNY', _error: { kind: 'http', status: 500 }, balance: { status: 'error' } })
  assert.equal(failed.status, 'error')
  assert.deepEqual(failed.error, { kind: 'http', status: 500 })
  assert.equal('_error' in failed, false)
})

test('#46 logAdapterEvents 按 §2.5 事件表映射侦测结果', () => {
  const events = []
  const log = { info: (module, event, meta) => events.push([module, event, meta]) }
  logAdapterEvents(log, [
    { id: 'deepseek-official', kind: 'api', currency: 'CNY', balance: { status: 'ok', amount: 49.86 } },
    { id: 'deepseek-official', kind: 'api', currency: 'CNY', balance: { status: 'unconfigured' } },
    { id: 'zhipu', kind: 'subscription', currency: 'CNY', plans: [{ key: '5h' }, { key: 'week' }] },
    { id: 'zhipu', kind: 'subscription', currency: 'CNY', plans: [] },
    { id: 'moonshot', kind: 'subscription', currency: 'CNY', plans: [{ key: '5h' }] },
    { id: 'moonshot', kind: 'api', currency: 'CNY', balance: { status: 'ok', amount: 8.5 } },
    { id: 'openrouter', kind: 'api', currency: 'USD', balance: { status: 'ok', amount: 7.66 } },
    { id: 'qwen', kind: 'api', currency: 'USD' },
  ].map(toSnapshot))
  assert.deepEqual(events.map(([m, e]) => `${m} ${e}`), [
    'adapter.deepseek balance.ok',
    'adapter.deepseek balance.auth',
    'adapter.glm quota.ok',
    'adapter.glm quota.fail',
    'adapter.kimi quota.ok',
    'adapter.kimi quota.miss',
    'adapter.kimi balance.ok',
    'adapter.openrouter credits.ok',
    'adapter.qwen currency.usd',
  ])
  assert.equal(events[2][2].windows, 2)
})

test('#47 错误链路日志：错误分类与 quota.parse 还原原因', () => {
  const events = []
  const log = { info: (module, event, meta) => events.push([module, event, meta]) }
  logAdapterEvents(log, [
    { id: 'deepseek-official', kind: 'api', currency: 'CNY', _error: { kind: 'http', status: 500 }, balance: { status: 'error' } },
    { id: 'deepseek-official', kind: 'api', currency: 'CNY', _error: { kind: 'timeout' }, balance: { status: 'unconfigured' } },
    { id: 'zhipu', kind: 'subscription', currency: 'CNY', plans: [], _quotaError: { kind: 'parse' } },
    { id: 'zhipu', kind: 'api', currency: 'CNY', _quotaError: { kind: 'http', status: 401 } },
    { id: 'moonshot', kind: 'api', currency: 'CNY', _error: { kind: 'network' }, balance: { status: 'error' } },
  ].map(toSnapshot))
  assert.deepEqual(events.map(([m, e]) => `${m} ${e}`), [
    'adapter.deepseek balance.error',
    'adapter.deepseek balance.auth',
    'adapter.glm quota.parse',
    'adapter.glm quota.fail',
    'adapter.kimi quota.miss',
    'adapter.kimi balance.error',
  ])
  assert.equal(events[0][2].errorKind, 'http')
  assert.equal(events[0][2].httpStatus, 500)
  assert.equal(events[1][2].errorKind, 'timeout')
  assert.equal(events[3][2].errorKind, 'http')
  assert.equal(events[3][2].httpStatus, 401)
  assert.equal(events[5][2].errorKind, 'network')
})

test('readSubscriptions 只重查订阅配额，不请求余额', async () => {
  const fetched = []
  const restore = mockFetch(async (url) => {
    fetched.push(url)
    return { ok: false, status: 500, json: async () => null }
  })
  try {
    const subs = await readSubscriptions(ctxWith({ ZHIPU_API_KEY: 'sk-test', KIMI_API_KEY: 'sk-test', MOONSHOT_API_KEY: 'sk-test' }), {})
    assert.deepEqual(subs.map((item) => item.id), ['zhipu', 'moonshot'])
    // Kimi 自动模式下 quota 失败：回落按量条目，但不查 moonshot 余额
    assert.equal(subs.find((item) => item.id === 'moonshot').kind, 'api')
    assert.equal(fetched.some((url) => url.includes('users/me/balance')), false)
  } finally {
    restore()
  }
})

test('Ollama：金额态快照带 purchased / channel，形态为 api', async () => {
  const restore = mockFetch(async (url) => {
    if (url.includes('/api/usage')) {
      return { ok: true, status: 200, json: async () => ({ range: '30d', totals: { request_count: 3, usage_usd: 0.17, input_tokens: 1200, cached_input_tokens: 200, output_tokens: 300 } }) }
    }
    return { ok: true, status: 200, json: async () => ({ included: { balance_usd: 72.5, allowance_usd: 100 }, purchased: { balance_usd: 25 } }) }
  })
  try {
    const providers = await readProviders(ctxWith({ OLLAMA_API_KEY: 'sk-test' }), {})
    const ollama = providers.find((item) => item.id === 'ollama')
    assert.equal(ollama.kind, 'api')
    assert.equal(ollama.mode, 'api')
    assert.equal(ollama.currency, 'USD')
    assert.equal(ollama.balance.amount, 97.5)
    assert.equal(ollama.balance.allowance, 100)
    assert.equal(ollama.balance.used, 27.5)
    assert.equal(ollama.balance.purchased, 25)
    assert.equal(ollama.channel.usageUsd, 0.17)
    assert.equal(ollama.rateLimited, false)
    // 形态不被固化成订阅：固化的只能是 api
    const state = emptyState()
    assert.equal(stampProviderKinds(state, providers), true)
    assert.equal(state.providerKinds.ollama, 'api')
  } finally {
    restore()
  }
})

test('Ollama：401 记未配置，403 / 503 记错误', async () => {
  for (const [status, expected] of [[401, 'unconfigured'], [403, 'error'], [503, 'error']]) {
    const restore = mockFetch(async () => ({ ok: false, status, json: async () => ({ error: 'x' }) }))
    try {
      const providers = await readProviders(ctxWith({ OLLAMA_API_KEY: 'sk-test' }), {})
      const ollama = providers.find((item) => item.id === 'ollama')
      assert.equal(ollama.balance.status, expected)
      assert.equal(ollama.balance.amount, null)
      assert.deepEqual(ollama.windows, [])
    } finally {
      restore()
    }
  }
})

test('Ollama：429 复用旧快照并按 Retry-After 退避', async () => {
  let calls = 0
  const restore = mockFetch(async (url) => {
    if (url.includes('/api/usage')) {
      return { ok: true, status: 200, json: async () => ({ range: '30d', totals: { usage_usd: 0.17 } }) }
    }
    calls += 1
    if (calls === 1) {
      return { ok: true, status: 200, json: async () => ({ included: { balance_usd: 72.5, allowance_usd: 100 }, purchased: { balance_usd: 25 } }) }
    }
    return {
      ok: false,
      status: 429,
      headers: { get: (name) => (String(name).toLowerCase() === 'retry-after' ? '30' : null) },
      json: async () => ({ error: 'too many requests' }),
    }
  })
  try {
    const cache = new Map()
    const ctx = ctxWith({ OLLAMA_API_KEY: 'sk-test' })
    const first = await readProviders(ctx, {}, cache)
    assert.equal(first.find((item) => item.id === 'ollama').balance.amount, 97.5)
    cache.set('ollama', { ...cache.get('ollama'), until: Date.now() - 1 })
    const second = await readProviders(ctx, {}, cache)
    const stale = second.find((item) => item.id === 'ollama')
    assert.equal(stale.rateLimited, true)
    assert.equal(stale.balance.amount, 97.5)
    assert.equal(stale.quotaError.status, 429)
    assert.equal(stale.quotaError.retryAfter, 30)
    assert.ok(cache.get('ollama').until - Date.now() > 20_000)
  } finally {
    restore()
  }
})

test('missSignature：清单不变则签名不变，用于缓存态日志去重', () => {
  const full = { misses: ['deepseek-official:none', 'ollama:none'] }
  assert.equal(missSignature(full), 'deepseek-official:none,ollama:none')
  assert.equal(missSignature(full), missSignature({ misses: [...full.misses] }))
  assert.notEqual(missSignature(full), missSignature({ misses: ['deepseek-official:none'] }))
  assert.equal(missSignature({ misses: [] }), '')
  assert.equal(missSignature({}), '')
  assert.equal(missSignature(null), '')
})

test('OpenCode 真机 schema：rolling 映射 5h，resetsAt 转时间戳', () => {
  const windows = parseOpenCodeUsage({
    usage: {
      rolling: { status: 'ok', percent: 0, resetsAt: '2026-11-20T12:55:43.000Z' },
      weekly: { status: 'ok', percent: 12.5, resetsAt: '2026-11-23T00:00:00.000Z' },
      monthly: { status: 'ok', percent: 85, resetsAt: '2026-11-28T11:50:14.000Z' },
    },
  })
  assert.deepEqual(windows.map((item) => [item.key, item.usedPercent]), [['5h', 0], ['week', 12.5], ['month', 85]])
  assert.equal(windows[0].resetAt, Date.parse('2026-11-20T12:55:43.000Z'))
  assert.equal(windows[2].resetAt, Date.parse('2026-11-28T11:50:14.000Z'))
})

test('OpenCode 旧 schema 兼容：fiveHour 仍可按 5h 解析', () => {
  const windows = parseOpenCodeUsage({ data: { usage: { fiveHour: { usedPercent: 12 } } } })
  assert.deepEqual(windows.map((item) => [item.key, item.usedPercent]), [['5h', 12]])
})

test('OpenCode 凭据双名：OPENCODE_API_KEY 命中，旧名兜底', async () => {
  const restore = mockFetch(async () => ({
    ok: true, status: 200, json: async () => ({ usage: { rolling: { percent: 0 }, monthly: { percent: 85 } } }),
  }))
  try {
    const primary = await readProviders(ctxWith({ OPENCODE_API_KEY: 'sk-main' }), {})
    assert.equal(primary.find((item) => item.id === 'opencode-go')?.windows.length, 2)
    const legacy = await readProviders(ctxWith({ OPENCODE_GO_API_KEY: 'sk-old' }), {})
    assert.equal(legacy.find((item) => item.id === 'opencode-go')?.windows.length, 2)
    const none = await readProviders(ctxWith({}), {})
    assert.equal(none.find((item) => item.id === 'opencode-go'), undefined)
  } finally {
    restore()
  }
})

test('缺凭据的声明式源进入 failures，并带尝试过的 ref 名', async () => {
  const none = await readProviders(ctxWith({}), {})
  const missing = none.failures.filter((item) => item.error?.kind === 'missing-credential')
  assert.deepEqual(missing.map((item) => item.id), ['opencode-go', 'command-code', 'ollama', 'minimax'])
  const opencode = missing.find((item) => item.id === 'opencode-go')
  assert.deepEqual(opencode.error.refs, ['OPENCODE_API_KEY', 'OPENCODE_GO_API_KEY'])
  // misses 契约不变
  assert.equal(none.misses.includes('opencode-go:none'), true)
})

test('logAdapterFailures 输出缺凭据的 ref 名', () => {
  const events = []
  const log = { info: () => {}, warn: (module, event, meta) => events.push([module, event, meta]) }
  logAdapterFailures(log, [
    { id: 'opencode-go', error: { kind: 'missing-credential', refs: ['OPENCODE_API_KEY', 'OPENCODE_GO_API_KEY'] } },
  ])
  assert.deepEqual(events, [
    ['adapter.opencode', 'detect.fail', { errorKind: 'missing-credential', refs: ['OPENCODE_API_KEY', 'OPENCODE_GO_API_KEY'] }],
  ])
})

function minimaxQuotaBody(remaining = 42.5) {
  return {
    base_resp: { status_code: 0 },
    model_remains: [{
      model_name: 'general',
      end_time: 1796400000000,
      weekly_end_time: 1796800000000,
      current_interval_status: 1,
      current_interval_remaining_percent: remaining,
      current_weekly_status: 1,
      current_weekly_remaining_percent: 82,
    }],
  }
}
const isCnUrl = (url) => url.includes('minimax.cn')
const isGlobalUrl = (url) => url.includes('minimax.io')

test('MiniMax：Key 与国际站槽位不符时自动探测到另一区', async () => {
  resetRegionPins()
  let cnCalls = 0
  let globalCalls = 0
  const restore = mockFetch(async (url) => {
    if (isCnUrl(url)) {
      cnCalls += 1
      return { ok: true, status: 200, json: async () => ({ base_resp: { status_code: 1004 } }) }
    }
    if (isGlobalUrl(url)) {
      globalCalls += 1
      return { ok: true, status: 200, json: async () => minimaxQuotaBody() }
    }
    return { ok: false, status: 404, json: async () => null }
  })
  try {
    const providers = await readProviders(ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-test' }), {})
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(cnCalls, 1)
    assert.equal(globalCalls, 1)
    assert.equal(minimax.region, 'global')
    assert.equal(minimax.currency, 'USD')
    assert.equal(minimax.kind, 'subscription')
    assert.deepEqual(minimax.windows.map((item) => [item.key, item.usedPercent]), [['5h', 57.5], ['week', 18]])
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：命中后 pin，第二轮只打一次请求', async () => {
  resetRegionPins()
  let calls = 0
  const restore = mockFetch(async () => {
    calls += 1
    return { ok: true, status: 200, json: async () => minimaxQuotaBody() }
  })
  try {
    const ctx = ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-test' })
    await readProviders(ctx, {}, new Map())
    assert.equal(calls, 1)
    const providers = await readProviders(ctx, {}, new Map())
    assert.equal(calls, 2)
    assert.equal(providers.find((item) => item.id === 'minimax').region, 'cn')
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：手动区域无对应 Key 时忽略并记 manualMiss', async () => {
  resetRegionPins()
  const restore = mockFetch(async () => ({ ok: true, status: 200, json: async () => minimaxQuotaBody() }))
  try {
    const providers = await readProviders(ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-test' }), { providerRegion: { minimax: 'global' } })
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(minimax.region, 'cn')
    assert.equal(minimax.manualMiss, true)
    assert.deepEqual(minimax.regions, ['cn'])
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：双 Key 手动切区时只查对应区域并用自己的 Key', async () => {
  resetRegionPins()
  const seen = []
  const restore = mockFetch(async (url, init) => {
    seen.push({ url: String(url), auth: init?.headers?.authorization })
    return { ok: true, status: 200, json: async () => minimaxQuotaBody() }
  })
  try {
    const ctx = ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-cn', MINIMAX_API_KEY: 'sk-cp-global' })
    const providers = await readProviders(ctx, { providerRegion: { minimax: 'global' } })
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(minimax.region, 'global')
    assert.deepEqual(minimax.regions, ['cn', 'global'])
    assert.equal(seen.length, 1)
    assert.equal(isGlobalUrl(seen[0].url), true)
    assert.equal(seen[0].auth, 'Bearer sk-cp-global')
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：sk-api- 按量 Key 只查余额，不出订阅卡', async () => {
  resetRegionPins()
  const urls = []
  const restore = mockFetch(async (url) => {
    urls.push(String(url))
    if (String(url).includes('query_balance')) {
      return { ok: true, status: 200, json: async () => ({ available_amount: 12.3 }) }
    }
    throw new Error('should not query token plan')
  })
  try {
    const ctx = ctxWith({ MINIMAX_CN_API_KEY: 'sk-api-test' })
    const providers = await readProviders(ctx, {})
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(minimax.kind, 'api')
    assert.equal(minimax.balance.amount, 12.3)
    assert.equal(minimax.balance.currency, 'CNY')
    assert.deepEqual(minimax.windows, [])
    assert.equal(urls.every((url) => url.includes('query_balance')), true)
    const subs = await readSubscriptions(ctx, {})
    assert.equal(subs.find((item) => item.id === 'minimax'), undefined)
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：网络失败不跨区（不把断网伪装成 Key 无效）', async () => {
  resetRegionPins()
  let cnCalls = 0
  let globalCalls = 0
  const restore = mockFetch(async (url) => {
    if (isCnUrl(url)) { cnCalls += 1; throw new Error('network down') }
    if (isGlobalUrl(url)) { globalCalls += 1; return { ok: true, status: 200, json: async () => minimaxQuotaBody() } }
    return { ok: false, status: 404, json: async () => null }
  })
  try {
    const providers = await readProviders(ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-test' }), {})
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(cnCalls, 2) // 主域 + 同区备域
    assert.equal(globalCalls, 0)
    assert.deepEqual(minimax.windows, [])
    assert.equal(minimax.quotaError.kind, 'network')
  } finally {
    restore()
    resetRegionPins()
  }
})

test('MiniMax：两区都 1004 → auth，tried=2', async () => {
  resetRegionPins()
  let calls = 0
  const restore = mockFetch(async () => {
    calls += 1
    return { ok: true, status: 200, json: async () => ({ base_resp: { status_code: 1004 } }) }
  })
  try {
    const providers = await readProviders(ctxWith({ MINIMAX_CN_API_KEY: 'sk-cp-test' }), {})
    const minimax = providers.find((item) => item.id === 'minimax')
    assert.equal(calls, 2)
    assert.equal(minimax.quotaError.kind, 'auth')
    assert.equal(minimax.quotaError.tried, 2)
    assert.equal(minimax.region, undefined)
  } finally {
    restore()
    resetRegionPins()
  }
})

const GLM_OK_BODY = { code: 200, success: true, data: { limits: [{ type: 'TOKENS_LIMIT', unit: 3, percentage: 42.5 }] } }

test('GLM 区域：凭据名 hint 定端点与币种，手动优先（统一路线，不探测）', async () => {
  const seen = []
  const restore = mockFetch(async (url, init) => {
    seen.push({ url: String(url), auth: init?.headers?.authorization })
    return { ok: true, status: 200, json: async () => GLM_OK_BODY }
  })
  try {
    const both = { ZAI_CODING_CN_API_KEY: 'cn-key', ZAI_API_KEY: 'global-key' }
    const auto = (await readProviders(ctxWith(both), {})).find((item) => item.id === 'zhipu')
    assert.equal(auto.region, 'cn')
    assert.equal(auto.currency, 'CNY')
    assert.equal(auto.regionSource, 'hint')
    assert.deepEqual(auto.regions, ['cn', 'global'])
    assert.equal(seen.at(-1).url, 'https://open.bigmodel.cn/api/monitor/usage/quota/limit')
    assert.equal(seen.at(-1).auth, 'cn-key')

    const manual = (await readProviders(ctxWith(both), { providerRegion: { zhipu: 'global' } })).find((item) => item.id === 'zhipu')
    assert.equal(manual.region, 'global')
    assert.equal(manual.currency, 'USD')
    assert.equal(manual.regionSource, 'manual')
    assert.equal(seen.at(-1).url, 'https://api.z.ai/api/monitor/usage/quota/limit')
    assert.equal(seen.at(-1).auth, 'global-key')

    const legacy = (await readProviders(ctxWith({ ZHIPU_API_KEY: 'legacy' }), {})).find((item) => item.id === 'zhipu')
    assert.equal(legacy.region, 'cn')
    assert.equal(legacy.regionSource, 'default')
  } finally { restore() }
})

test('GLM 恒 200：body.code 1001/401 归 auth，其它非 0 归 business，不落 parse', async () => {
  for (const [code, kind] of [[1001, 'auth'], [401, 'auth'], [1211, 'business']]) {
    const restore = mockFetch(async () => ({ ok: true, status: 200, json: async () => ({ code, msg: 'x', success: false }) }))
    try {
      const zhipu = (await readProviders(ctxWith({ ZHIPU_API_KEY: 'k' }), { billingModes: { zhipu: 'subscription' } })).find((item) => item.id === 'zhipu')
      assert.equal(zhipu.quotaError.kind, kind)
      assert.equal(zhipu.quotaError.bodyCode, code)
    } finally { restore() }
  }
})

test('Kimi 区域：手动 global 时 quota 走国际站并按 USD', async () => {
  const urls = []
  const restore = mockFetch(async (url) => {
    urls.push(String(url))
    return { ok: true, status: 200, json: async () => ({ data: { usages: { limit_5h: { used_ratio: 30 } } } }) }
  })
  try {
    const moonshot = (await readProviders(ctxWith({ KIMI_API_KEY: 'k' }), { providerRegion: { moonshot: 'global' } })).find((item) => item.id === 'moonshot')
    assert.equal(moonshot.region, 'global')
    assert.equal(moonshot.currency, 'USD')
    assert.deepEqual(moonshot.regions, ['cn', 'global'])
    assert.deepEqual(moonshot.windows.map((item) => item.key), ['5h'])
    assert.equal(urls.includes('https://api.kimi.ai/coding/v1/usages'), true)
  } finally { restore() }
})

test('Kimi 区域：回落余额时余额 host 随区域', async () => {
  const urls = []
  const restore = mockFetch(async (url) => {
    urls.push(String(url))
    if (String(url).includes('/coding/v1/usages')) return { ok: true, status: 200, json: async () => ({ data: {} }) }
    return { ok: true, status: 200, json: async () => ({ data: { available_balance: 9.5 } }) }
  })
  try {
    const moonshot = (await readProviders(ctxWith({ KIMI_CODING_API_KEY: 'k', MOONSHOT_API_KEY: 'm' }), { providerRegion: { moonshot: 'global' } })).find((item) => item.id === 'moonshot')
    assert.equal(moonshot.kind, 'api')
    assert.equal(moonshot.region, 'global')
    assert.equal(moonshot.balance.amount, 9.5)
    assert.equal(moonshot.balance.currency, 'USD')
    assert.equal(urls.includes('https://api.moonshot.ai/v1/users/me/balance'), true)
  } finally { restore() }
})

test('Qwen 区域：凭据名产出 region/regions/currency，且不发请求', async () => {
  const urls = []
  const restore = mockFetch(async (url) => {
    urls.push(String(url))
    return { ok: false, status: 404, json: async () => null }
  })
  try {
    const intl = (await readProviders(ctxWith({ DASHSCOPE_INTL_API_KEY: 'sk' }), {})).find((item) => item.id === 'qwen')
    assert.equal(intl.region, 'global')
    assert.equal(intl.regionSource, 'hint')
    assert.deepEqual(intl.regions, ['cn', 'global'])
    assert.equal(intl.currency, 'USD')
    const domestic = (await readProviders(ctxWith({ QWEN_API_KEY: 'sk2' }), {})).find((item) => item.id === 'qwen')
    assert.equal(domestic.region, 'cn')
    assert.equal(domestic.currency, 'CNY')
    assert.equal(urls.length, 0)
  } finally { restore() }
})
test('region.pick / region.auth-fail 日志带 region / host / source / bodyCode', () => {
  const events = []
  const log = { info: (module, event, meta) => events.push([module, event, meta]), warn: () => {} }
  logAdapterEvents(log, [
    { id: 'zhipu', kind: 'subscription', currency: 'USD', region: 'global', regionSource: 'manual', plans: [{ key: '5h' }] },
    { id: 'zhipu', kind: 'subscription', currency: 'CNY', region: 'cn', regionSource: 'hint', plans: [], _quotaError: { kind: 'auth', bodyCode: 1001 } },
    { id: 'qwen', kind: 'api', currency: 'USD', region: 'global', regionSource: 'hint' },
  ].map(toSnapshot))
  const pick = events.find(([module, event]) => module === 'adapter.glm' && event === 'region.pick')
  assert.deepEqual(pick[2], { region: 'global', source: 'manual', host: 'https://api.z.ai/api/monitor/usage/quota/limit' })
  const fail = events.find(([, event]) => event === 'region.auth-fail')
  assert.equal(fail[2].region, 'cn')
  assert.equal(fail[2].host, 'https://open.bigmodel.cn/api/monitor/usage/quota/limit')
  assert.equal(fail[2].errorKind, 'auth')
  assert.equal(fail[2].bodyCode, 1001)
  const qwenPick = events.find(([module, event]) => module === 'adapter.qwen' && event === 'region.pick')
  assert.equal(qwenPick[2].region, 'global')
})

test('未声明 regions 的 provider 不产出 region / regions / regionSource', async () => {
  const restore = mockFetch(async () => ({ ok: true, status: 200, json: async () => ({ balance_infos: [] }) }))
  try {
    const deepseek = (await readProviders(ctxWith({ DEEPSEEK_API_KEY: 'k' }), {})).find((item) => item.id === 'deepseek-official')
    assert.equal('region' in deepseek, false)
    assert.equal('regions' in deepseek, false)
    assert.equal('regionSource' in deepseek, false)
  } finally { restore() }
})
