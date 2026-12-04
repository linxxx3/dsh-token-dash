/**
 * Declarative quota/balance sources. Endpoints and credential refs only;
 * request execution lives in adapters.js so this file stays pure data + parsing.
 */

const TIMEOUT = 6000

export const OPENCODE_USAGE = 'https://opencode.ai/zen/go/v1/usage'
export const OPENCODE_USAGE_FALLBACK = 'https://opencode.ai/api/v1/usage'
export const COMMAND_CODE_CREDITS = 'https://api.commandcode.ai/alpha/billing/credits'
export const OLLAMA_BALANCE = 'https://ollama.com/api/balance'
export const OLLAMA_USAGE = 'https://ollama.com/api/usage'
export const MINIMAX_REMAINS_CN = 'https://www.minimax.cn/v1/token_plan/remains'
export const MINIMAX_REMAINS_CN_FALLBACK = 'https://api.minimax.cn/v1/token_plan/remains'
export const MINIMAX_REMAINS_GLOBAL = 'https://www.minimax.io/v1/token_plan/remains'
export const MINIMAX_REMAINS_GLOBAL_FALLBACK = 'https://api.minimax.io/v1/token_plan/remains'
export const MINIMAX_BALANCE_CN = 'https://www.minimax.cn/account/query_balance'
export const MINIMAX_BALANCE_GLOBAL = 'https://www.minimax.io/account/query_balance'
export const GLM_QUOTA_CN = 'https://open.bigmodel.cn/api/monitor/usage/quota/limit'
export const GLM_QUOTA_CN_ALT = 'https://bigmodel.cn/api/monitor/usage/quota/limit'
export const GLM_QUOTA_GLOBAL = 'https://api.z.ai/api/monitor/usage/quota/limit'
export const KIMI_USAGES_CN = 'https://api.kimi.com/coding/v1/usages'
export const KIMI_USAGES_GLOBAL = 'https://api.kimi.ai/coding/v1/usages'
export const MOONSHOT_BALANCE_CN = 'https://api.moonshot.cn/v1/users/me/balance'
export const MOONSHOT_BALANCE_GLOBAL = 'https://api.moonshot.ai/v1/users/me/balance'

/**
 * 区域档案：每家的 cn / global 端点与币种。区域只由 prefs、凭据名 hint 与默认值决定，
 * 不看响应判断（GLM 恒 200、Kimi 401 不指向区域、Qwen 无请求）。
 * MiniMax 不在这张表里：它保留 quota.regions 探测，是唯一例外。
 */
export const REGION_PROFILES = {
  zhipu: {
    cn: { currency: 'CNY', quota: [GLM_QUOTA_CN, GLM_QUOTA_CN_ALT] },
    global: { currency: 'USD', quota: [GLM_QUOTA_GLOBAL] },
  },
  moonshot: {
    cn: { currency: 'CNY', quota: [KIMI_USAGES_CN], balanceHost: MOONSHOT_BALANCE_CN },
    global: { currency: 'USD', quota: [KIMI_USAGES_GLOBAL], balanceHost: MOONSHOT_BALANCE_GLOBAL },
  },
  qwen: {
    cn: { currency: 'CNY' },
    global: { currency: 'USD' },
  },
}

function clampPercent(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  return Math.max(0, Math.min(100, n))
}

function pickNumber(...values) {
  for (const value of values) {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

/** 容错解析单个窗口：usedPercent / used_ratio / percentage / used+limit。 */
export function parseWindow(raw, key) {
  if (raw === null || raw === undefined || typeof raw !== 'object') return null
  const direct = pickNumber(raw.usedPercent, raw.used_percent, raw.percentage, raw.percent)
  let percent = direct
  if (percent === null && raw.used_ratio !== undefined) percent = Number(raw.used_ratio) * 100
  if (percent === null) {
    const used = pickNumber(raw.used, raw.current, raw.consumed)
    const limit = pickNumber(raw.limit, raw.total, raw.max)
    if (used !== null && limit !== null && limit > 0) percent = (used / limit) * 100
  }
  if (percent === null) return null
  const resetRaw = raw.resetAt ?? raw.reset_at ?? raw.resetTime ?? raw.reset_time
    ?? raw.nextResetTime ?? raw.next_reset_time ?? raw.resetsAt ?? raw.resets_at
  const resetParsed = typeof resetRaw === 'string' ? Date.parse(resetRaw) : Number(resetRaw)
  const resetAt = Number.isFinite(resetParsed) ? resetParsed : null
  const usedPercent = clampPercent(percent)
  return { key, usedPercent: usedPercent === null ? null : Math.round(usedPercent * 100) / 100, resetAt: resetAt ?? undefined, source: 'official' }
}

function collectFromMap(source, map) {
  const windows = []
  for (const [key, names] of Object.entries(map)) {
    for (const name of names) {
      const parsed = parseWindow(source?.[name], key)
      if (parsed !== null) { windows.push(parsed); break }
    }
  }
  return windows
}

/**
 * OpenCode Go：兼容 `usage` / `data` 下的 fiveHour / weekly / monthly，
 * 以及数组形式的 windows / limits。无法识别的窗口不补占位。
 */
export function parseOpenCodeUsage(body) {
  const data = body?.data ?? body
  const usage = data?.usage ?? data
  const windows = collectFromMap(usage, {
    '5h': ['fiveHour', 'five_hour', 'fiveHourWindow', '5h', 'rolling'],
    week: ['weekly', 'week', 'weekWindow'],
    month: ['monthly', 'month', 'monthWindow'],
  })
  const rows = Array.isArray(usage?.windows) ? usage.windows : Array.isArray(usage?.limits) ? usage.limits : []
  for (const row of rows) {
    const name = String(row?.key ?? row?.type ?? row?.name ?? '').toLowerCase()
    const key = name.includes('5') || name.includes('five') ? '5h'
      : name.includes('week') ? 'week'
        : name.includes('month') ? 'month' : null
    if (key === null || windows.some((item) => item.key === key)) continue
    const parsed = parseWindow(row, key)
    if (parsed !== null) windows.push(parsed)
  }
  return windows
}

/** Command Code：credits（数字或对象）+ windowLimits.fiveHour / weekly。 */
export function parseCommandCodeCredits(body) {
  const data = body?.data ?? body
  const rawCredits = data?.credits ?? data?.credit ?? data?.balance
  const amount = pickNumber(
    typeof rawCredits === 'object' && rawCredits !== null ? rawCredits.amount : rawCredits,
    typeof rawCredits === 'object' && rawCredits !== null ? rawCredits.balance : undefined,
    typeof rawCredits === 'object' && rawCredits !== null ? rawCredits.value : undefined,
  )
  const limits = data?.windowLimits ?? data?.window_limits ?? data?.limits ?? data
  const windows = []
  const five = parseWindow(limits?.fiveHour ?? limits?.five_hour, '5h')
  const week = parseWindow(limits?.weekly ?? limits?.week, 'week')
  if (five !== null) windows.push(five)
  if (week !== null) windows.push(week)
  const balance = amount === null
    ? null
    : { amount, status: 'ok', currency: 'CNY', updatedAt: Date.now() }
  return { windows, balance }
}

function round2(value) {
  return Math.round(value * 100) / 100
}

function round6(value) {
  return Math.round(value * 1e6) / 1e6
}

/** 旧套餐窗口：只有剩余百分比与重置时间，没有金额。 */
function legacyWindow(key, raw) {
  if (raw === null || raw === undefined || typeof raw !== 'object') return null
  const remaining = pickNumber(raw.remaining_percent)
  if (remaining === null) return null
  const resetAt = Date.parse(raw.resets_at)
  return {
    key,
    usedPercent: round2(clampPercent(100 - remaining)),
    resetAt: Number.isFinite(resetAt) ? resetAt : undefined,
    source: 'official',
  }
}

/**
 * Ollama Cloud：`included` 是 oneOf 二态——金额态（balance_usd / allowance_usd / period）
 * 与旧套餐态（session / weekly 百分比）。`purchased` 恒有，只含未过期额度。
 * 金额态 `amount` = 套餐剩余 + 购买余额，`used` 只用于套餐进度，不做分母混用。
 */
export function parseOllamaBalance(body) {
  const data = body?.data ?? body
  const included = data?.included
  const purchased = pickNumber(data?.purchased?.balance_usd)
  const updatedAt = Date.now()
  if (included === null || included === undefined || typeof included !== 'object') {
    return { windows: [], balance: { amount: null, status: 'error', currency: 'USD', updatedAt, _error: { kind: 'parse' } } }
  }
  if (included.session !== undefined || included.weekly !== undefined) {
    const windows = []
    const session = legacyWindow('session', included.session)
    const weekly = legacyWindow('week', included.weekly)
    if (session !== null) windows.push(session)
    if (weekly !== null) windows.push(weekly)
    return {
      windows,
      balance: {
        amount: purchased ?? 0,
        ...(purchased === null ? {} : { purchased }),
        legacy: true,
        status: 'ok',
        currency: 'USD',
        updatedAt,
      },
    }
  }
  const left = pickNumber(included.balance_usd)
  const allowance = pickNumber(included.allowance_usd)
  if (left === null || allowance === null) {
    return { windows: [], balance: { amount: null, status: 'error', currency: 'USD', updatedAt, _error: { kind: 'parse' } } }
  }
  const periodEnd = Date.parse(included.period?.until)
  return {
    windows: [],
    balance: {
      amount: round6(left + (purchased ?? 0)),
      packageLeft: left,
      allowance,
      used: round6(Math.max(0, allowance - left)),
      ...(purchased === null ? {} : { purchased }),
      ...(Number.isFinite(periodEnd) ? { periodEnd } : {}),
      status: 'ok',
      currency: 'USD',
      updatedAt,
    },
  }
}

/** `/api/usage` 只读参考：仅取 totals，缺失字段留 null，不参与任何计价。 */
export function parseOllamaUsage(body) {
  const totals = body?.totals
  if (totals === null || totals === undefined || typeof totals !== 'object') return {}
  return {
    channel: {
      range: typeof body?.range === 'string' ? body.range : null,
      usageUsd: pickNumber(totals.usage_usd),
      requests: pickNumber(totals.request_count),
      inputTokens: pickNumber(totals.input_tokens),
      cachedInputTokens: pickNumber(totals.cached_input_tokens),
      outputTokens: pickNumber(totals.output_tokens),
    },
  }
}

function minimaxEpoch(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return undefined
  if (n > 1e12) return n
  return n > 1e9 ? n * 1000 : undefined
}

function minimaxWindow(row, prefix, key) {
  const status = Number(row?.[`current_${prefix}_status`])
  if (status === 3) return null
  const remaining = pickNumber(row[`current_${prefix}_remaining_percent`])
  const total = pickNumber(row[`current_${prefix}_total_count`])
  const counts = pickNumber(row[`current_${prefix}_usage_count`])
  const resetAt = minimaxEpoch(row[prefix === 'interval' ? 'end_time' : 'weekly_end_time'])
  let usedPercent = remaining === null ? null : 100 - remaining
  if (usedPercent === null && total !== null && total > 0 && counts !== null) {
    usedPercent = ((total - Math.max(0, counts)) / total) * 100
  }
  if (usedPercent === null || (resetAt === undefined && total === 0)) return null
  return { key, usedPercent: round2(clampPercent(status === 2 ? 100 : usedPercent)), resetAt, source: 'official' }
}

/** MiniMax Token Plan / M Plan：只读 general 桶的 5h 与周窗口。 */
export function parseMiniMaxRemains(body) {
  const code = Number(body?.base_resp?.status_code ?? 0)
  if (Number.isFinite(code) && code !== 0) {
    return { windows: [], businessError: { kind: code === 1004 ? 'auth' : 'business', statusCode: code } }
  }
  const rows = Array.isArray(body?.model_remains) ? body.model_remains : []
  const general = rows.filter((row) => String(row?.model_name ?? '').toLowerCase() === 'general')
  const windows = []
  let unlimited = false
  for (const row of general) {
    for (const [prefix, key] of [['interval', '5h'], ['weekly', 'week']]) {
      if (Number(row?.[`current_${prefix}_status`]) === 3) { unlimited = true; continue }
      const window = minimaxWindow(row, prefix, key)
      if (window !== null && !windows.some((item) => item.key === key)) windows.push(window)
    }
  }
  return { windows, ...(windows.length === 0 && unlimited ? { unlimited: true } : {}) }
}

/** sk-api- 按量 Key 的账户余额；缺 available_amount 记 error，不写 0。 */
export function parseMiniMaxBalance(body) {
  const code = Number(body?.base_resp?.status_code ?? 0)
  if (Number.isFinite(code) && code !== 0) {
    return { balance: { amount: null, status: 'error', updatedAt: Date.now(), _error: { kind: code === 1004 ? 'auth' : 'business', statusCode: code } } }
  }
  const amount = pickNumber(body?.available_amount, body?.data?.available_amount)
  if (amount === null) {
    return { balance: { amount: null, status: 'error', updatedAt: Date.now(), _error: { kind: 'parse' } } }
  }
  return { balance: { amount, status: 'ok', updatedAt: Date.now() } }
}

export const PROVIDER_SOURCES = [
  { id: 'deepseek-official', kind: 'api', currency: 'CNY', legacy: 'deepseek' },
  // regions / hint 是静态声明：区域只由 prefs 与凭据名决定，不做探测（MiniMax 例外）
  {
    id: 'zhipu',
    kind: 'subscription',
    currency: 'CNY',
    legacy: 'glm',
    regions: ['cn', 'global'],
    hint: { ZAI_CODING_CN_API_KEY: 'cn', ZAI_API_KEY: 'global' },
  },
  {
    id: 'moonshot',
    kind: 'subscription',
    currency: 'CNY',
    legacy: 'kimi',
    regions: ['cn', 'global'],
    hint: {},
  },
  { id: 'openrouter', kind: 'api', currency: 'USD', legacy: 'openrouter' },
  {
    id: 'qwen',
    kind: 'api',
    currency: 'CNY',
    legacy: 'qwen',
    regions: ['cn', 'global'],
    hint: { DASHSCOPE_INTL_API_KEY: 'global' },
  },
  {
    id: 'opencode-go',
    kind: 'subscription',
    currency: 'USD',
    // OPENCODE_API_KEY 为 pi-ai 对 opencode / opencode-go 的共用名；旧名保留兼容既有配置
    credential: { type: 'bearer', refs: ['OPENCODE_API_KEY', 'OPENCODE_GO_API_KEY'] },
    quota: { url: OPENCODE_USAGE, fallbackUrl: OPENCODE_USAGE_FALLBACK, parse: parseOpenCodeUsage },
  },
  {
    id: 'command-code',
    kind: 'subscription',
    currency: 'CNY',
    credential: { type: 'bearer', refs: ['COMMAND_CODE_API_KEY'] },
    preflight: { refs: ['COMMAND_CODE_ORG_ID'], param: 'orgId' },
    quota: { url: COMMAND_CODE_CREDITS, parse: parseCommandCodeCredits },
  },
  {
    id: 'ollama',
    kind: 'api',
    currency: 'USD',
    credential: { type: 'bearer', refs: ['OLLAMA_API_KEY'] },
    quota: { url: OLLAMA_BALANCE, parse: parseOllamaBalance },
    usage: { url: OLLAMA_USAGE, range: '30d', parse: parseOllamaUsage },
  },
  {
    id: 'minimax',
    kind: 'subscription',
    currency: 'CNY',
    // 区域自动探测；凭据名只决定先探哪个区
    credential: { type: 'bearer', refs: ['MINIMAX_CN_API_KEY', 'MINIMAX_API_KEY'] },
    quota: {
      hint: { MINIMAX_CN_API_KEY: 'cn', MINIMAX_API_KEY: 'global' },
      probeTimeoutMs: 4000,
      regions: {
        cn: { currency: 'CNY', urls: [MINIMAX_REMAINS_CN, MINIMAX_REMAINS_CN_FALLBACK], balanceUrl: MINIMAX_BALANCE_CN },
        global: { currency: 'USD', urls: [MINIMAX_REMAINS_GLOBAL, MINIMAX_REMAINS_GLOBAL_FALLBACK], balanceUrl: MINIMAX_BALANCE_GLOBAL },
      },
      // sk-cp- = 订阅 Key；sk-api- = 按量 Key（查套餐没有意义）
      keyKinds: [['sk-cp-', 'subscription'], ['sk-api-', 'paygo']],
      paygo: { parse: parseMiniMaxBalance },
      parse: parseMiniMaxRemains,
    },
  },
]

export { TIMEOUT }
