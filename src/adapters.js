/**
 * External provider adapters. Endpoints and response semantics are copied from
 * the reference plugins; do not invent fields or percentages.
 */
import { normalizeProvider, providerCurrency, providerLabel } from './providers.js'
import {
  GLM_QUOTA_CN,
  KIMI_USAGES_CN,
  MOONSHOT_BALANCE_CN,
  PROVIDER_SOURCES,
  REGION_PROFILES,
} from './quota-sources.js'

const TIMEOUT = 6000
// 宿主服务调用没有内置超时（2026-11-23：deepseekAccount.getBalance 曾挂起 30s）。
// 超时抛 HostTimeoutError，由 errorDetail 归类 host-timeout；不吞宿主真实异常。
const HOST_TIMEOUT = 5000
class HostTimeoutError extends Error {
  constructor(label) {
    super(`host-timeout:${label}`)
    this.name = 'HostTimeout'
  }
}
async function withHostTimeout(promise, label) {
  let timer = null
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new HostTimeoutError(label)), HOST_TIMEOUT)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
// 区域端点在 quota-sources.js 的 REGION_PROFILES 里；这里保留 CN 主域别名给旧导出与测试用
const GLM_QUOTA = GLM_QUOTA_CN
const KIMI_USAGES = KIMI_USAGES_CN
// 社区与官方 CLI 实测：缺该身份头时 usages 可能直接 404（Issue #1）
const KIMI_UA = 'KimiCLI/1.6'
const KIMI_BALANCE = MOONSHOT_BALANCE_CN
const REGION_IDS = ['cn', 'global']
const OPENROUTER_CREDITS = 'https://openrouter.ai/api/v1/credits'

export function clampPercent(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  return Math.max(0, Math.min(100, n))
}

export function parseGlmQuota(body) {
  const data = body?.data ?? body
  const rows = Array.isArray(data?.limits) ? data.limits : []
  const windows = []
  for (const row of rows) {
    if (String(row?.type ?? '').toUpperCase() !== 'TOKENS_LIMIT') continue
    const unit = Number(row.unit)
    const key = unit === 3 ? '5h' : unit === 6 ? 'week' : null
    if (key === null) continue
    const percent = clampPercent(row.percentage)
    if (percent === null) continue
    windows.push({ key, usedPercent: percent, resetAt: Number(row.nextResetTime) || undefined, source: 'official' })
  }
  return windows
}

/** Kimi 单个窗口：官方线上报文是 snake_case，官方 schema 名是 camelCase，两套都接。 */
function kimiWindow(key, raw) {
  if (raw === null || raw === undefined || typeof raw !== 'object') return undefined
  const used = clampPercent(raw.used_ratio ?? raw.usedRatio ?? raw.used_percent ?? raw.usedPercent)
  if (used === null) return undefined
  return { key, usedPercent: used, resetAt: kimiReset(raw), source: 'official' }
}

/** reset_time 可能是毫秒数、数字串或 ISO 字符串（官方 schema 为 string）。 */
function kimiReset(raw) {
  const value = raw?.reset_time ?? raw?.resetTime ?? raw?.reset_at ?? raw?.resetAt
  if (value === undefined || value === null) return undefined
  const numeric = Number(value)
  if (Number.isFinite(numeric) && numeric > 0) return numeric
  const parsed = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isFinite(parsed) ? parsed : undefined
}

export function parseKimiQuota(body) {
  const record = body?.data ?? body
  const usages = record?.usages
  // 线上：usages.limit_5h / limit_7d / limit_month_total / limit_month_code；
  // 官方 schema 名：limit5h / limit7d / monthTotal / monthCode。顺序统一为 5h / week / month。
  const five = kimiWindow('5h', usages?.limit_5h ?? usages?.limit5h)
  const week = kimiWindow('week', usages?.limit_7d ?? usages?.limit7d) ?? kimiWindow('week', record?.usage)
  const month = kimiWindow('month', usages?.limit_month_code ?? usages?.monthCode)
    ?? kimiWindow('month', usages?.limit_month_total ?? usages?.monthTotal)
  const windows = [five, week, month].filter(Boolean)
  if (windows.length > 0) return windows
  // 旧结构兜底：limits[] + usage.limit / used
  const limits = Array.isArray(record?.limits) ? record.limits : []
  const legacyFive = limits
    .map((item) => {
      const detail = item?.detail ?? item
      const limit = Number(detail?.limit)
      const used = detail?.used !== undefined ? Number(detail.used) : (limit - Number(detail?.remaining))
      const percent = limit > 0 && Number.isFinite(used) ? clampPercent((used / limit) * 100) : null
      return percent === null ? null : { key: '5h', usedPercent: percent, resetAt: kimiReset(detail), source: 'official' }
    })
    .filter(Boolean)
    .sort((left, right) => (right.resetAt ?? 0) - (left.resetAt ?? 0))
  if (legacyFive[0]) windows.push(legacyFive[0])
  const usage = record?.usage
  const limit = Number(usage?.limit)
  const used = Number(usage?.used)
  if (limit > 0 && Number.isFinite(used)) windows.push({ key: 'week', usedPercent: clampPercent((used / limit) * 100), resetAt: kimiReset(usage), source: 'official' })
  return windows
}

export function parseOpenRouterCredits(body) {
  const data = body?.data ?? body
  const total = Number(data?.total_credits)
  const usage = Number(data?.total_usage)
  if (!Number.isFinite(total) || !Number.isFinite(usage)) return null
  return { amount: Math.max(0, total - usage), currency: 'USD', status: 'ok', updatedAt: Date.now() }
}

async function resolveCredential(ctx, credential) {
  if (credential === undefined || credential === null) return undefined
  if (credential.type !== 'bearer' && credential.type !== 'oauth-reuse') return undefined
  return resolveKey(ctx, credential.refs ?? [])
}

async function resolveKey(ctx, names) {
  const credentials = ctx.get?.('credentials')
  if (credentials === undefined || typeof credentials.resolve !== 'function') return undefined
  for (const name of names) {
    try {
      const hit = await withHostTimeout(credentials.resolve(name), 'credentials.resolve')
      const value = hit?.value
      if (typeof value === 'string' && value.trim() !== '') return { value: value.trim(), name }
    } catch {
      // try next name
    }
  }
  return undefined
}

async function requestJson(url, headers, timeoutMs = TIMEOUT) {
  const response = await fetch(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeoutMs) })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(`http-${response.status}`)
    error.status = response.status
    error.body = body
    // 429 带整数秒的 Retry-After，属于源级退避输入，不进任何展示文案
    const retryAfter = Number(response.headers?.get?.('retry-after'))
    if (Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfter = retryAfter
    throw error
  }
  return body
}

/** #47：错误分类（http+状态码 / timeout / network）——挂在条目 `_error`/`_quotaError` 上供日志还原原因。 */
function errorDetail(error) {
  if (error?.status !== undefined) {
    return {
      kind: 'http',
      status: error.status,
      ...(error.status >= 500 ? { upstream: true } : {}),
      ...(error.retryAfter === undefined ? {} : { retryAfter: error.retryAfter }),
    }
  }
  const name = `${error?.name ?? ''} ${error?.message ?? ''}`
  if (error?.name === 'HostTimeout') return { kind: 'host-timeout' }
  if (name.includes('Timeout') || name.includes('abort') || name.includes('Abort')) return { kind: 'timeout' }
  return { kind: 'network' }
}

async function deepseek(ctx) {
  const account = ctx.get?.('deepseekAccount')
  if (account !== undefined && typeof account.getBalance === 'function') {
    try {
      const data = await withHostTimeout(account.getBalance({ version: '1.0.2', locale: 'zh-CN', timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 }), 'deepseekAccount.getBalance')
      if (data?.status === 'ready') {
        const wallets = [...(Array.isArray(data.value) ? data.value : Object.values(data.value ?? {})), ...(data.bonusWallets ?? [])]
        const amount = wallets.filter((wallet) => wallet?.currency === undefined || wallet.currency === 'CNY')
          .reduce((sum, wallet) => sum + (Number(wallet?.balance ?? wallet?.amount) || 0), 0)
        return { id: 'deepseek-official', kind: 'api', currency: 'CNY', balance: { amount, status: 'ok', currency: 'CNY', updatedAt: Date.now() } }
      }
    } catch {
      // fall through to key
    }
  }
  const key = await resolveKey(ctx, ['DEEPSEEK_API_KEY'])
  if (key === undefined) return null
  try {
    const body = await requestJson('https://api.deepseek.com/user/balance', { authorization: `Bearer ${key.value}` })
    const amount = (body?.balance_infos ?? []).reduce((sum, item) => sum + (Number(item?.total_balance) || 0), 0)
    return { id: 'deepseek-official', kind: 'api', currency: 'CNY', balance: { amount, status: 'ok', currency: 'CNY', updatedAt: Date.now() } }
  } catch (error) {
    return { id: 'deepseek-official', kind: 'api', currency: 'CNY', _error: errorDetail(error), balance: { amount: null, status: error.status === 401 ? 'unconfigured' : 'error', currency: 'CNY', updatedAt: Date.now() } }
  }
}

function sourceOf(id) {
  return PROVIDER_SOURCES.find((item) => item.id === id)
}

function regionProfileOf(providerId, region) {
  return REGION_PROFILES[providerId]?.[region]
}

/** 解析 refs 中所有可用 Key（用于按区域挑凭据）。 */
async function resolveKeys(ctx, names) {
  const keys = []
  for (const name of names) {
    const hit = await resolveKey(ctx, [name])
    if (hit !== undefined) keys.push(hit)
  }
  return keys
}

/**
 * 区域只来自三个来源：prefs.providerRegion → 凭据名 hint → 默认 cn。
 * 不看响应判断（GLM 恒 200、Kimi 401 不指向区域、Qwen 无请求），MiniMax 例外。
 */
function resolveRegion(providerId, names, source, prefs) {
  const manual = prefs?.providerRegion?.[providerId]
  if (manual === 'cn' || manual === 'global') return { region: manual, source: 'manual' }
  const hinted = names.map((name) => source?.hint?.[name]).find((region) => region !== undefined)
  if (hinted !== undefined) return { region: hinted, source: 'hint' }
  return { region: 'cn', source: 'default' }
}

/** hint 命中该区的 Key 优先；该区没有对应凭据时退回第一把，切错区由鉴权失败暴露。 */
function pickKey(keys, source, region) {
  return keys.find((key) => source?.hint?.[key.name] === region) ?? keys[0]
}

/** GLM 恒 200：鉴权与业务失败都在 body 里，code 0 / 200 视为成功。 */
function glmBusinessError(body) {
  const code = Number(body?.code)
  if (Number.isFinite(code) && code !== 0 && code !== 200) {
    const kind = code === 401 || code === 403 || code === 1001 ? 'auth' : 'business'
    return { kind, bodyCode: code }
  }
  if (body?.success === false) return { kind: 'business' }
  return null
}

/** 同区主域失败按回退矩阵换备域；不跨区。 */
async function requestFirstOk(urls, headers, timeoutMs) {
  const list = Array.isArray(urls) ? urls : []
  let lastError
  for (const [index, url] of list.entries()) {
    try {
      return await requestJson(url, headers, timeoutMs)
    } catch (error) {
      lastError = error
      if (index === list.length - 1 || isFallbackError(error) !== true) throw error
    }
  }
  throw lastError ?? new Error('no-endpoint')
}

async function glm(ctx, prefs) {
  const source = sourceOf('zhipu')
  const keys = await resolveKeys(ctx, ['ZAI_CODING_CN_API_KEY', 'ZHIPU_API_KEY', 'GLM_API_KEY', 'ZAI_API_KEY'])
  if (keys.length === 0) return null
  const resolved = resolveRegion('zhipu', keys.map((key) => key.name), source, prefs)
  const key = pickKey(keys, source, resolved.region)
  const profile = regionProfileOf('zhipu', resolved.region) ?? { currency: 'CNY', quota: [GLM_QUOTA] }
  const currency = profile.currency
  const base = {
    id: 'zhipu',
    currency,
    region: resolved.region,
    regions: source?.regions ?? REGION_IDS,
    regionSource: resolved.source,
  }
  const mode = prefs?.billingModes?.zhipu
  if (mode === 'api') return { ...base, kind: 'api', mode: 'api' }
  // 手动覆盖为订阅时，quota 失败/无窗口仍保留订阅卡（显示“套餐查询失败”），不回落 api。
  const subscription = { ...base, name: 'GLM Coding', kind: 'subscription', mode: 'subscription' }
  const subscriptionFallback = mode === 'subscription' ? { ...subscription, plans: [] } : null
  const unknown = { ...base, kind: 'api', mode: 'unknown' }
  try {
    const body = await requestFirstOk(profile.quota, { authorization: key.value })
    // 鉴权 / 业务失败都是 200 + body.code（GLM 恒 200），必须先分类再看窗口
    const business = glmBusinessError(body)
    if (business !== null) return { ...(subscriptionFallback ?? unknown), _quotaError: business }
    const windows = parseGlmQuota(body)
    if (windows.length > 0) return { ...subscription, plans: windows }
    // 响应可解析但无窗口：解析问题（quota.parse），非网络错误
    return { ...(subscriptionFallback ?? unknown), _quotaError: { kind: 'parse' } }
  } catch (error) {
    return { ...(subscriptionFallback ?? unknown), _quotaError: errorDetail(error) }
  }
}

/**
 * Kimi Coding 配额查询。
 * 返回 { state }：'no-key'（无 Coding Key 或显式 api 模式）、'ok'（含 entry）、'fallback'（自动模式下配额失败，走按量路径）。
 */
async function kimiCodingQuota(ctx, prefs) {
  const source = sourceOf('moonshot')
  const keys = await resolveKeys(ctx, ['KIMI_API_KEY', 'KIMI_CODING_API_KEY'])
  if (keys.length === 0) return { state: 'no-key' }
  const mode = prefs?.billingModes?.moonshot
  if (mode === 'api') return { state: 'no-key' }
  const resolved = resolveRegion('moonshot', keys.map((key) => key.name), source, prefs)
  const key = pickKey(keys, source, resolved.region)
  const profile = regionProfileOf('moonshot', resolved.region) ?? { currency: 'CNY', quota: [KIMI_USAGES] }
  const base = {
    id: 'moonshot',
    name: 'Kimi Coding',
    currency: profile.currency,
    region: resolved.region,
    regions: source?.regions ?? REGION_IDS,
    regionSource: resolved.source,
  }
  let quotaError = null
  try {
    const body = await requestFirstOk(profile.quota, { authorization: `Bearer ${key.value}`, 'user-agent': KIMI_UA })
    const windows = parseKimiQuota(body)
    if (windows.length > 0) return { state: 'ok', entry: { ...base, kind: 'subscription', mode: 'subscription', plans: windows } }
    quotaError = { kind: 'parse' }
  } catch (error) {
    quotaError = errorDetail(error)
  }
  if (mode === 'subscription') return { state: 'ok', entry: { ...base, kind: 'subscription', mode: 'subscription', plans: [], _quotaError: quotaError } }
  return { state: 'fallback', quotaError, region: resolved.region, regionSource: resolved.source, currency: profile.currency }
}

async function kimi(ctx, prefs) {
  const quota = await kimiCodingQuota(ctx, prefs)
  if (quota.state === 'ok') return quota.entry
  const quotaError = quota.quotaError ?? null
  const normal = await resolveKey(ctx, ['MOONSHOT_API_KEY'])
  if (normal === undefined) {
    return quota.state === 'no-key'
      ? null
      : { id: 'moonshot', kind: 'api', mode: 'unknown', currency: quota.currency ?? 'CNY', region: quota.region, regions: sourceOf('moonshot')?.regions ?? REGION_IDS, _quotaError: quotaError }
  }
  const source = sourceOf('moonshot')
  // 余额 host 随区域：Kimi Coding 与 Moonshot 平台同区配对
  const resolved = resolveRegion('moonshot', [normal.name], source, prefs)
  const profile = regionProfileOf('moonshot', resolved.region) ?? { currency: 'CNY', balanceHost: KIMI_BALANCE }
  const currency = profile.currency
  const base = {
    id: 'moonshot', kind: 'api', mode: 'unknown', currency,
    region: resolved.region, regions: source?.regions ?? REGION_IDS, regionSource: resolved.source,
    _quotaError: quotaError,
  }
  try {
    const body = await requestJson(profile.balanceHost, { authorization: `Bearer ${normal.value}` })
    const amount = Number(body?.data?.available_balance)
    const ok = Number.isFinite(amount)
    return {
      ...base,
      balance: { amount: ok ? amount : null, status: ok ? 'ok' : 'error', currency, updatedAt: Date.now(), ...(ok ? {} : { _error: { kind: 'parse' } }) },
    }
  } catch (error) {
    return { ...base, _error: errorDetail(error), balance: { amount: null, status: 'error', currency, updatedAt: Date.now() } }
  }
}

async function openrouter(ctx) {
  const key = await resolveKey(ctx, ['OPENROUTER_API_KEY'])
  if (key === undefined) return null
  try {
    const body = await requestJson(OPENROUTER_CREDITS, { authorization: `Bearer ${key.value}` })
    const balance = parseOpenRouterCredits(body)
    return { id: 'openrouter', kind: 'api', currency: 'USD', balance: balance ?? { amount: null, status: 'error', currency: 'USD', updatedAt: Date.now(), _error: { kind: 'parse' } } }
  } catch (error) {
    return { id: 'openrouter', kind: 'api', currency: 'USD', _error: errorDetail(error), balance: { amount: null, status: 'error', currency: 'USD', updatedAt: Date.now() } }
  }
}

/** Qwen 仅按量；区域由凭据名决定（国际站 Key → global / USD），无请求。 */
async function qwen(ctx, prefs) {
  const source = sourceOf('qwen')
  const keys = await resolveKeys(ctx, ['DASHSCOPE_INTL_API_KEY', 'DASHSCOPE_API_KEY', 'QWEN_API_KEY'])
  if (keys.length === 0) return null
  const resolved = resolveRegion('qwen', keys.map((key) => key.name), source, prefs)
  const currency = regionProfileOf('qwen', resolved.region)?.currency ?? 'CNY'
  return {
    id: 'qwen', kind: 'api', currency,
    region: resolved.region, regions: source?.regions ?? REGION_IDS, regionSource: resolved.source,
    balance: { amount: null, status: 'unsupported', currency, updatedAt: Date.now() },
  }
}

/** 区内只有「换个域名可能成功」的失败才换备域；鉴权 / 限流 / 业务错误不在此列。 */
function isFallbackError(error) {
  if (error?.status === undefined) return true
  return error.status === 404 || error.status === 405 || error.status >= 500
}

/** 解析 refs 中所有可用的 Key（refs 顺序）；region 提示同时用于探测顺序与「哪个区用哪把 Key」。 */
async function resolveCredentialSet(ctx, source) {
  const hits = []
  for (const ref of source.credential?.refs ?? []) {
    const hit = await resolveKey(ctx, [ref])
    if (hit !== undefined) hits.push({ ...hit, region: source.quota.hint?.[ref] })
  }
  return hits
}

const REGION_PINS = new Map()
export function resetRegionPins() { REGION_PINS.clear() }

/** 区域 → 凭据：手动（该区有 Key 才生效）→ pin → 有 Key 的区域 → 其余。 */
function regionCandidates(source, prefs, hits) {
  const ids = Object.keys(source.quota.regions ?? {})
  if (ids.length === 0) return [{ region: null, hit: hits[0] }]
  const byRegion = new Map()
  for (const hit of hits) {
    if (hit.region !== undefined && !byRegion.has(hit.region)) byRegion.set(hit.region, hit)
  }
  const manual = prefs?.providerRegion?.[source.id]
  if (manual !== undefined && byRegion.has(manual)) return [{ region: manual, hit: byRegion.get(manual) }]
  const pinned = REGION_PINS.get(`${source.id}:${hits[0].name}`)
  const first = [pinned, hits[0].region, ...ids].find((id) => id !== undefined && byRegion.has(id)) ?? ids[0]
  return [first, ...ids.filter((id) => id !== first)].map((region) => ({ region, hit: byRegion.get(region) ?? hits[0] }))
}

function keyKindOf(source, key) {
  for (const [prefix, kind] of source.quota.keyKinds ?? []) {
    if (key.startsWith(prefix)) return kind
  }
  return null
}

/** 一个区域的请求：主域失败按回退矩阵换同区备域，不跨区。 */
async function fetchRegion(urls, query, key, timeoutMs) {
  let lastError
  for (const [index, url] of urls.entries()) {
    try {
      return await requestJson(withQuery(url, query), { authorization: `Bearer ${key}` }, timeoutMs)
    } catch (error) {
      lastError = error
      if (index === urls.length - 1 || isFallbackError(error) !== true) throw error
    }
  }
  throw lastError ?? new Error('no-endpoint')
}

/** sk-api-：查余额而不是套餐；区域探测与订阅一致，命中即 pin。 */
async function readPaygoBalance(ctx, prefs, source, hits) {
  const order = regionCandidates(source, prefs, hits).filter((item) => item.region !== null)
  const regionIds = [...new Set(hits.map((item) => item.region).filter(Boolean))]
  const base = {
    id: source.id, name: providerLabel(source.id), kind: 'api', mode: 'api',
    ...(regionIds.length > 0 ? { regions: regionIds } : {}),
  }
  let lastError = null
  for (const { region, hit } of order) {
    const cfg = source.quota.regions[region]
    try {
      const body = await requestJson(cfg.balanceUrl, { authorization: `Bearer ${hit.value}` })
      const parsed = source.quota.paygo.parse(body)
      if (parsed.balance.status === 'ok') {
        REGION_PINS.set(`${source.id}:${hits[0].name}`, region)
        return { ...base, currency: cfg.currency, region, windows: [], balance: { ...parsed.balance, currency: cfg.currency } }
      }
      lastError = parsed.balance._error ?? { kind: 'parse' }
    } catch (error) {
      lastError = errorDetail(error)
    }
  }
  const currency = order[0] === undefined ? source.currency : source.quota.regions[order[0].region].currency
  return {
    ...base,
    currency,
    windows: [],
    balance: { amount: null, status: 'error', currency, updatedAt: Date.now(), ...(lastError === null ? {} : { _error: lastError }) },
    _quotaError: { kind: 'paygo' },
  }
}

const LEGACY_READERS = { deepseek, glm, kimi, openrouter, qwen }
const WINDOW_KEYS = new Set(['5h', 'week', 'month'])

function normalizeWindows(windows) {
  if (!Array.isArray(windows)) return []
  const out = []
  const seen = new Set()
  for (const item of windows) {
    if (item === null || item === undefined || !WINDOW_KEYS.has(item.key) || seen.has(item.key)) continue
    const usedPercent = clampPercent(item.usedPercent)
    if (usedPercent === null) continue
    seen.add(item.key)
    out.push({ ...item, usedPercent })
  }
  return out
}

/** 通用 preflight：凭据存在才拼 query；异常返回空串，不阻断主请求。 */
async function sourceQuery(ctx, source) {
  if (source.preflight === undefined) return ''
  try {
    const hit = await resolveKey(ctx, source.preflight.refs ?? [])
    if (hit === undefined) return ''
    return `${source.preflight.param}=${encodeURIComponent(hit.value)}`
  } catch {
    return ''
  }
}

function withQuery(url, query) {
  if (query === '') return url
  return `${url}${url.includes('?') ? '&' : '?'}${query}`
}

/** 可选 usage 钩子：失败只留错误详情，绝不影响余额结果与账本。 */
async function readSourceUsage(source, hit) {
  if (source.usage === undefined) return { channel: undefined, error: undefined }
  try {
    const query = source.usage.range === undefined ? '' : `range=${encodeURIComponent(source.usage.range)}`
    const body = await requestJson(withQuery(source.usage.url, query), { authorization: `Bearer ${hit.value}` })
    const parsed = source.usage.parse(body)
    return { channel: parsed?.channel ?? undefined, error: undefined }
  } catch (error) {
    return { channel: undefined, error: errorDetail(error) }
  }
}

async function readDeclarativeSource(ctx, prefs, source, previous) {
  const hits = await resolveCredentialSet(ctx, source)
  if (hits.length === 0) return null
  const hit = hits[0]
  const subscription = source.kind === 'subscription'
  const manual = prefs?.providerRegion?.[source.id]
  const manualMiss = manual !== undefined && !hits.some((item) => item.region === manual)
  const regionIds = [...new Set(hits.map((item) => item.region).filter(Boolean))]
  // mode 必须由 kind 派生：声明式订阅源才是订阅；写成常量会把 api 源固化成订阅（cost=0）
  const base = {
    id: source.id,
    name: providerLabel(source.id),
    kind: source.kind,
    mode: subscription ? 'subscription' : 'api',
    currency: source.currency,
    ...(regionIds.length > 0 ? { regions: regionIds } : {}),
    ...(manualMiss ? { manualMiss: true } : {}),
  }
  // 按量 Key：不查套餐，改查余额（regionCandidates 复用）
  if (keyKindOf(source, hit.value) === 'paygo') return readPaygoBalance(ctx, prefs, source, hits)
  const query = await sourceQuery(ctx, source)
  const order = regionCandidates(source, prefs, hits)
  let body
  let parsedBody = null
  let chosen = null
  let auth = null
  let lastError = null
  try {
    for (const { region: regionId, hit: cred } of order) {
      const urls = (regionId === null
        ? [source.quota.url, source.quota.fallbackUrl]
        : source.quota.regions[regionId].urls).filter((url) => typeof url === 'string')
      try {
        const candidate = await fetchRegion(urls, query, cred.value, source.quota.probeTimeoutMs)
        const parsed = source.quota.parse(candidate)
        if (parsed?.businessError !== undefined) {
          auth = { ...parsed.businessError, region: regionId }
          // 鉴权失败是「这把 Key 不属于该区」的唯一可靠信号，继续探下一区
          if (parsed.businessError.kind === 'auth' && regionId !== null) continue
          break
        }
        body = candidate
        parsedBody = parsed
        chosen = regionId
        break
      } catch (error) {
        // 只有多区域源才把 401/403 当作「Key 不属于该区」；单区域源交给失败收尾
        if (regionId !== null && (error.status === 401 || error.status === 403)) {
          auth = { kind: 'auth', status: error.status, region: regionId }
          continue
        }
        // 网络 / 5xx / 429 / 单区域鉴权失败都不是区域证据，停止探测
        lastError = error
        break
      }
    }
    if (body === undefined) {
      if (auth?.kind === 'auth') REGION_PINS.delete(`${source.id}:${hits[0].name}`)
      if (subscription && lastError === null && auth !== null) {
        const cfg = source.quota.regions?.[auth.region]
        const manualHit = prefs?.providerRegion?.[source.id] === auth.region
        return {
          ...base,
          windows: [],
          ...(cfg === undefined ? {} : { currency: cfg.currency }),
          _quotaError: { ...auth, tried: order.length, manual: manualHit },
        }
      }
      throw lastError ?? Object.assign(new Error('auth'), { status: 401 })
    }
    if (chosen !== null) {
      REGION_PINS.set(`${source.id}:${hits[0].name}`, chosen)
      base.currency = source.quota.regions[chosen].currency
      base.region = chosen
    }
  } catch (error) {
    const detail = errorDetail(error)
    // 限流复用上一份快照，避免卡片在 429 时闪成「查询失败」；退避由缓存 until 承担
    if (error.status === 429 && previous !== null && previous !== undefined) {
      return { ...previous, _quotaError: detail, _rateLimited: true, fetchedAt: Date.now() }
    }
    const status = error.status === 401 ? 'unconfigured' : 'error'
    return {
      ...base,
      windows: [],
      ...(subscription ? {} : { balance: { amount: null, status, currency: base.currency, updatedAt: Date.now() } }),
      _quotaError: detail,
    }
  }
  const parsed = parsedBody ?? source.quota.parse(body)
  if (parsed?.businessError !== undefined) return { ...base, windows: [], _quotaError: parsed.businessError }
  if (parsed?.unlimited === true) return { ...base, windows: [], _quotaError: { kind: 'unlimited' } }
  const windows = normalizeWindows(Array.isArray(parsed) ? parsed : parsed?.windows)
  const balance = Array.isArray(parsed) ? undefined : parsed?.balance
  const usage = await readSourceUsage(source, hit)
  const extra = {
    ...(balance === undefined ? {} : { balance }),
    ...(usage.channel === undefined ? {} : { channel: usage.channel }),
    ...(usage.error === undefined ? {} : { _channelError: usage.error }),
  }
  if (windows.length === 0 && balance === undefined) return { ...base, windows: [], _quotaError: { kind: 'parse' }, ...extra }
  return { ...base, windows, ...extra }
}

async function readSource(ctx, prefs, source, previous) {
  if (source.legacy !== undefined) {
    const reader = LEGACY_READERS[source.legacy]
    return reader(ctx, prefs)
  }
  return readDeclarativeSource(ctx, prefs, source, previous)
}

/** 订阅重查专用：Kimi 只查 Coding 配额，不请求 moonshot 余额。 */
async function readKimiSubscription(ctx, prefs) {
  const quota = await kimiCodingQuota(ctx, prefs)
  if (quota.state === 'ok') return quota.entry
  if (quota.state === 'fallback') return { id: 'moonshot', kind: 'api', mode: 'unknown', currency: 'CNY', _quotaError: quota.quotaError ?? null }
  return null
}

const TTL_OK = 60000
const TTL_FAIL = 10000

/** 限流条目按 Retry-After 延后重试，成功 60s / 失败 10s 的基线不变。 */
function cacheExpiry(data, now) {
  const retryAfter = data?._rateLimited === true ? Number(data?._quotaError?.retryAfter) : NaN
  if (Number.isFinite(retryAfter) && retryAfter > 0) return now + Math.max(TTL_FAIL, retryAfter * 1000)
  return now + (data === null || data?._rateLimited === true ? TTL_FAIL : TTL_OK)
}

async function readCachedSource(ctx, prefs, source, cache) {
  const now = Date.now()
  const cached = cache.get(source.id)
  if (cached !== undefined && cached.promise === null && now < (cached.until ?? now)) return cached.data
  if (cached?.promise !== undefined && cached.promise !== null) return cached.promise
  const promise = readSource(ctx, prefs, source, cached?.data ?? null)
    .then((data) => {
      const at = Date.now()
      // null 且有旧值时降级沿用旧快照（保留 _stale 标记），TTL 仍按失败档 10s 重试；
      // 无旧值的确定性 :none 维持 data=null，避免掩盖"Key 真被删除"。
      const stored = data === null && cached?.data != null ? { ...cached.data, _stale: true } : data
      cache.set(source.id, { at, ok: data !== null && data?._rateLimited !== true, data: stored, promise: null, until: cacheExpiry(data, at) })
      return data
    })
    .catch((error) => {
      const at = Date.now()
      const stored = cached?.data != null ? { ...cached.data, _stale: true } : null
      cache.set(source.id, { at, ok: false, data: stored, promise: null, until: at + TTL_FAIL })
      throw error
    })
  cache.set(source.id, { at: cached?.at ?? 0, ok: cached?.ok === true, data: cached?.data ?? null, promise, until: cached?.until ?? null })
  return promise
}

function visibleEntry(entry, prefs) {
  return entry !== null && prefs?.billingModes?.[entry.id] !== 'hide'
}

/** Adapter → VM boundary: normalize ad-hoc adapter rows into ProviderSnapshot. */
export function toSnapshot(entry) {
  const error = entry.error ?? entry._error ?? null
  const quotaError = entry.quotaError ?? entry._quotaError ?? null
  const balance = entry.balance ?? null
  const status = error !== null
    ? 'error'
    : balance?.status === 'unconfigured'
      ? 'unconfigured'
      : balance?.status === 'error'
        ? 'error'
        : 'ok'
  return {
    id: entry.id,
    name: entry.name,
    kind: entry.kind === 'subscription' ? 'subscription' : 'api',
    currency: entry.currency,
    status,
    balance,
    // 渠道侧只读用量与限流标记：仅展示用，不参与计价（REQ-04）
    ...(entry.channel === undefined ? {} : { channel: entry.channel }),
    ...(entry._channelError === undefined ? {} : { channelError: entry._channelError }),
    rateLimited: entry._rateLimited === true,
    stale: entry._stale === true,
    mode: entry.mode === 'subscription' || entry.mode === 'api' ? entry.mode : 'unknown',
    ...(entry.region === undefined ? {} : { region: entry.region }),
    ...(entry.regions === undefined ? {} : { regions: entry.regions }),
    ...(entry.regionSource === undefined ? {} : { regionSource: entry.regionSource }),
    ...(entry.manualMiss === true ? { manualMiss: true } : {}),
    windows: Array.isArray(entry.windows) ? entry.windows : Array.isArray(entry.plans) ? entry.plans : [],
    error,
    quotaError,
    fetchedAt: entry.fetchedAt ?? Date.now(),
  }
}

/**
 * Query configured providers; each failure is isolated. Balance/credits are always requested
 * (P2 shows them regardless of the P1-only toggle, #31). 空档原因挂在返回数组的 `misses` 上：
 * `<id>:none` 未配置、`:error` 请求失败、`:hidden` 被计费模式隐藏。
 * 缓存按源保存在调用方传入的 Map 中：成功 60s、失败 10s，并发复用 promise。
 */
export async function readProviders(ctx, prefs, cache = new Map()) {
  const timings = []
  const results = await Promise.allSettled(PROVIDER_SOURCES.map(async (source) => {
    const startedAt = Date.now()
    try {
      return await readCachedSource(ctx, prefs, source, cache)
    } finally {
      timings.push({ id: source.id, ms: Date.now() - startedAt })
    }
  }))
  const out = []
  const misses = []
  const failures = []
  results.forEach((result, index) => {
    const id = PROVIDER_SOURCES[index].id
    if (result.status !== 'fulfilled') {
      misses.push(`${id}:error`)
      failures.push({ id, error: errorDetail(result.reason) })
      return
    }
    if (result.value === null) {
      // 声明式源返回 null 即凭据未命中；并入 failures 以便 detect.fail 归因（不改变 :none 契约）
      const refs = PROVIDER_SOURCES[index].credential?.refs ?? []
      misses.push(`${id}:none`)
      if (refs.length > 0) failures.push({ id, error: { kind: 'missing-credential', refs } })
      return
    }
    if (visibleEntry(result.value, prefs) !== true) { misses.push(`${id}:hidden`); return }
    const value = result.value
    value.currency = value.currency ?? providerCurrency(normalizeProvider(value.id))
    out.push(toSnapshot(value))
  })
  out.misses = misses
  out.failures = failures
  // 缓存命中的源计时趋近 0，最慢者即真实拖慢探测的源
  out.slowest = timings.length === 0 ? null : timings.reduce((a, b) => (b.ms > a.ms ? b : a))
  return out
}

/**
 * P3「重新检测」专用：只重查订阅 provider 的配额，绕过缓存。
 * 仅返回 subscription 条目；无 Key 的 provider 不返回（由调用方从缓存移除）。
 */
export async function readSubscriptions(ctx, prefs) {
  const sources = PROVIDER_SOURCES.filter((source) => source.kind === 'subscription')
  const results = await Promise.allSettled(sources.map((source) => (
    source.legacy === 'kimi' ? readKimiSubscription(ctx, prefs) : readSource(ctx, prefs, source)
  )))
  const out = []
  const failures = []
  results.forEach((result, index) => {
    if (result.status !== 'fulfilled') {
      failures.push({ id: sources[index].id, error: errorDetail(result.reason) })
      return
    }
    if (result.value === null) return
    // 旧源（GLM / Kimi）配额失败时可能回落 API 条目，保留旧行为；新源只保留订阅条目。
    const legacy = sources[index].legacy !== undefined
    if (result.value.kind !== 'subscription' && legacy !== true) return
    if (visibleEntry(result.value, prefs) !== true) return
    out.push(toSnapshot(result.value))
  })
  out.failures = failures
  return out
}

/** #46/#47：按 §2.5 adapter.* 事件表记侦测结果与错误原因——只记状态/计数/错误分类，不记 Key/响应体（脱敏约束）。 */
export function logAdapterEvents(log, providers) {
  const info = (module, event, meta) => log.info(module, event, meta)
  // 错误详情合并进 meta：kind=http 时带 status，便于报障还原原因
  const errorMeta = (detail) => (detail === null || detail === undefined
    ? {}
    : detail.kind === 'http'
      ? { errorKind: detail.kind, httpStatus: detail.status, ...(detail.retryAfter === undefined ? {} : { retryAfter: detail.retryAfter }) }
      : { errorKind: detail.kind, ...(detail.bodyCode === undefined ? {} : { bodyCode: detail.bodyCode }) })
  for (const item of providers) {
    if (item.id === 'deepseek-official') {
      if (item.balance?.status === 'ok') info('adapter.deepseek', 'balance.ok', { amount: item.balance.amount })
      else if (item.balance?.status === 'unconfigured') info('adapter.deepseek', 'balance.auth', errorMeta(item.error))
      else if (item.balance !== undefined) info('adapter.deepseek', 'balance.error', { status: item.balance.status, ...errorMeta(item.error ?? item.balance._error) })
      continue
    }
    if (item.id === 'zhipu' || item.id === 'moonshot') {
      const module = item.id === 'zhipu' ? 'adapter.glm' : 'adapter.kimi'
      const regionInfo = regionLogMeta(item)
      if (item.region !== undefined) info(module, 'region.pick', { region: item.region, source: item.regionSource ?? 'default', ...(regionInfo.host === undefined ? {} : { host: regionInfo.host }) })
      if (item.kind === 'subscription') {
        const windows = (item.windows ?? []).length
        if (windows > 0) info(module, 'quota.ok', { windows, ...regionInfo })
        else if (item.quotaError?.kind === 'auth') info(module, 'region.auth-fail', { ...regionInfo, ...errorMeta(item.quotaError) })
        else if (item.quotaError?.kind === 'parse') info(module, 'quota.parse', regionInfo)
        else info(module, 'quota.fail', { windows: 0, ...regionInfo, ...errorMeta(item.quotaError) })
      } else if (item.quotaError !== undefined && item.quotaError !== null) {
        if (item.quotaError.kind === 'auth') info(module, 'region.auth-fail', { ...regionInfo, ...errorMeta(item.quotaError) })
        else info(module, 'quota.fail', { ...regionInfo, ...errorMeta(item.quotaError) })
      } else {
        info(module, 'quota.miss', regionInfo)
      }
      if (item.id === 'moonshot' && item.balance?.status === 'ok') info('adapter.kimi', 'balance.ok', { ...regionInfo, amount: item.balance.amount })
      if (item.id === 'moonshot' && item.balance?.status === 'error') info('adapter.kimi', 'balance.error', { status: 'error', ...regionInfo, ...errorMeta(item.error ?? item.balance._error) })
      continue
    }
    if (item.id === 'openrouter') {
      if (item.balance?.status === 'ok') info('adapter.openrouter', 'credits.ok', { amount: item.balance.amount })
      else if (item.balance !== undefined) info('adapter.openrouter', 'credits.error', { status: item.balance.status, ...errorMeta(item.error ?? item.balance._error) })
      continue
    }
    if (item.id === 'qwen') {
      const regionInfo = regionLogMeta(item)
      if (item.region !== undefined) info('adapter.qwen', 'region.pick', { region: item.region, source: item.regionSource ?? 'default' })
      info('adapter.qwen', item.currency === 'USD' ? 'currency.usd' : 'detected', regionInfo)
      continue
    }
    if (item.id === 'opencode-go' || item.id === 'command-code') {
      const module = item.id === 'opencode-go' ? 'adapter.opencode' : 'adapter.commandcode'
      const windows = (item.windows ?? []).length
      if (windows > 0) info(module, 'quota.ok', { windows })
      else if (item.quotaError?.kind === 'parse') info(module, 'quota.parse', {})
      else info(module, 'quota.fail', { windows: 0, ...errorMeta(item.quotaError) })
      if (item.balance?.status === 'ok') info(module, 'credits.ok', { amount: item.balance.amount })
      continue
    }
    if (item.id === 'ollama') {
      const balance = item.balance
      if (balance?.status === 'ok') info('adapter.ollama', 'quota.ok', { amount: balance.amount, purchased: balance.purchased ?? 0, legacy: balance.legacy === true })
      else if (balance?.status === 'unconfigured') info('adapter.ollama', 'quota.auth', {})
      else info('adapter.ollama', 'quota.fail', { status: balance?.status ?? 'error', ...errorMeta(item.quotaError ?? item.error) })
      if (item.channel !== undefined) info('adapter.ollama', 'usage', { range: item.channel.range, usageUsd: item.channel.usageUsd })
      else if (item.channelError !== undefined) info('adapter.ollama', 'usage.fail', errorMeta(item.channelError))
    }
    if (item.id === 'minimax') {
      const windows = (item.windows ?? []).length
      const meta = { ...(item.region === undefined ? {} : { region: item.region }) }
      if (item.manualMiss === true) info('adapter.minimax', 'quota.manual-miss', { manual: true })
      if (item.quotaError?.kind === 'paygo') info('adapter.minimax', 'quota.paygo', { prefix: 'sk-api-' })
      else if (windows > 0) info('adapter.minimax', 'quota.ok', { ...meta, windows })
      else if (item.quotaError?.kind === 'unlimited') info('adapter.minimax', 'quota.unlimited', meta)
      else if (item.quotaError?.kind === 'auth') info('adapter.minimax', 'quota.auth', { ...meta, tried: item.quotaError.tried ?? 1, statusCode: item.quotaError.statusCode, manual: item.quotaError.manual === true })
      else if (item.quotaError?.kind === 'parse') info('adapter.minimax', 'quota.parse', meta)
      else info('adapter.minimax', 'quota.fail', { ...meta, ...errorMeta(item.quotaError) })
      const balance = item.balance
      if (balance?.status === 'ok') info('adapter.minimax', 'balance.ok', { ...meta, amount: balance.amount, currency: balance.currency })
      else if (item.quotaError?.kind === 'paygo') info('adapter.minimax', 'balance.fail', { ...meta, ...errorMeta(item.error ?? balance?._error) })
    }
  }
}

/** 日志用：区域 + 该区首个 quota host（从 REGION_PROFILES 反查，不额外透传）。 */
function regionLogMeta(item) {
  const host = REGION_PROFILES[item.id]?.[item.region]?.quota?.[0]
  return {
    ...(item.region === undefined ? {} : { region: item.region }),
    ...(host === undefined ? {} : { host }),
  }
}

const FAILURE_MODULES = {
  'deepseek-official': 'adapter.deepseek',
  zhipu: 'adapter.glm',
  moonshot: 'adapter.kimi',
  openrouter: 'adapter.openrouter',
  qwen: 'adapter.qwen',
  'opencode-go': 'adapter.opencode',
  'command-code': 'adapter.commandcode',
  minimax: 'adapter.minimax',
}

/**
 * 探测结果签名：miss 清单不变时无需重复记日志，避免每轮刷新刷屏。
 * 返回 `id:none,id:hidden,...` 的稳定字符串；无 miss 时为空串。
 */
export function missSignature(providers) {
  return (providers?.misses ?? []).join(',')
}

/** Promise.allSettled 的拒绝项没有 entry，单独补 adapter.<id> 失败日志。 */
export function logAdapterFailures(log, failures = []) {
  for (const item of failures) {
    const module = FAILURE_MODULES[item.id] ?? `adapter.${item.id}`
    const error = item.error ?? { kind: 'network' }
    log.warn(module, 'detect.fail', {
      errorKind: error.kind,
      ...(Array.isArray(error.refs) ? { refs: error.refs } : {}),
      ...(error.status === undefined ? {} : { httpStatus: error.status }),
      ...(error.upstream === true ? { upstream: true } : {}),
    })
  }
}

export { KIMI_USAGES, GLM_QUOTA, KIMI_BALANCE, OPENROUTER_CREDITS }
// 内部工具导出：仅用于单元测试验证超时与降级行为
export { HostTimeoutError, withHostTimeout, errorDetail }
