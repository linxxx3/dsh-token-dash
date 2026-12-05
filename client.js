/**
 * dsh-token-dash — client half. P1 pill, P2 current-model popover, P3 full-page board.
 * The visual contract lives in docs/ui-design.md v3.1.
 */
window.__ModuleLoader__.load({
  id: 'dsh-token-dash',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useLayoutEffect, useRef, useState } = React

    const API = '/token-dash/api'
    const PKG = 'dsh-token-dash'

    // 客户端事件上报：走宿主 /log 落到本机日志。三层限流防止「增强本身变成故障源」。
    const CLIENT_LOG_PER_EVENT = 20
    const CLIENT_LOG_PER_HOUR = 100
    const clientLogState = { seen: new Set(), perEvent: new Map(), windowStart: 0, total: 0 }

    function reportClientLog(module, event, meta) {
      try {
        const now = Date.now()
        const state = clientLogState
        if (now - state.windowStart > 3600_000) {
          state.windowStart = now
          state.perEvent.clear()
          state.seen.clear()
          state.total = 0
        }
        const key = `${event}|${meta?.message ?? ''}|${meta?.path ?? ''}`
        if (state.seen.has(key)) return
        if ((state.perEvent.get(event) ?? 0) >= CLIENT_LOG_PER_EVENT) return
        if (state.total >= CLIENT_LOG_PER_HOUR) return
        state.seen.add(key)
        state.perEvent.set(event, (state.perEvent.get(event) ?? 0) + 1)
        state.total += 1
        void fetch(`${API}/log`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ module, event, meta }),
        }).catch(() => {})
      } catch { /* 日志失败绝不影响渲染 */ }
    }
    const PAGE_ID = 'token-dash'
    const REPO_URL = 'https://github.com/spartawhy117/dsh-token-dash'
    const SUB_CRITICAL = 90
    const API_CRITICAL = 100
    const STALE_MS = 5000

    const RANGES = [
      ['today', '当天'],
      ['7d', '近7天'],
      ['30d', '近30天'],
      ['all', '全部'],
    ]
    const REFRESH_OPTIONS = [[30000, '30秒'], [60000, '1分钟'], [300000, '5分钟']]
    const PRICE_LABELS = { zhipu: 'GLM', qwen: 'Qwen' }
    const SPIN_CSS = '@keyframes td-spin{to{transform:rotate(360deg)}}'
    const TD_CSS = [
      SPIN_CSS,
      '@media (max-width:520px){[data-td-label]{display:none}}',
      '[data-td-pill]:hover{background:color-mix(in srgb,currentColor 8%,transparent)}',
      '[data-td-btn]:hover{background:color-mix(in srgb,var(--td-accent) 24%,transparent);border-color:color-mix(in srgb,var(--td-accent) 48%,transparent)}',
      '[data-td-btn]:active{background:color-mix(in srgb,var(--td-accent) 28%,transparent)}',
      '@media (max-width:560px){[data-td-cards]{grid-template-columns:repeat(2,minmax(0,1fr))}[data-td-cards]>*:nth-child(n+3){border-top:1px solid color-mix(in srgb,currentColor 18%,transparent)}[data-td-cards]>*:nth-child(3){border-left:0}}',
      '[data-td-scroll]{overflow-x:auto}',
      '[data-td-scroll] > *{min-width:560px}',
      '[data-testid=token-dash-board-scroll]::-webkit-scrollbar{width:8px}',
      '[data-testid=token-dash-board-scroll]::-webkit-scrollbar-thumb{background:color-mix(in srgb,currentColor 28%,transparent);border-radius:4px}',
      '[data-testid=token-dash-board-scroll]::-webkit-scrollbar-track{background:transparent}',
    ].join('')
    const EN = {
      '当天': 'Today', '近7天': 'Last 7 days', '近30天': 'Last 30 days', '全部': 'All',
      '30秒': '30s', '1分钟': '1m', '5分钟': '5m',
      '社区': 'Community', '内置兜底': 'Built-in fallback', '离线缓存': 'Offline cache', '内置目录': 'Built-in catalog',
      '查询失败': 'Query failed', '套餐查询失败': 'Quota query failed',
      '不限量': 'Unlimited', '自动': 'Auto', '手动': 'Manual', '国内': 'China', '国际': 'Global',
      '中国': 'China', '海外': 'Global', '切换区域：中国 / 海外': 'Switch region: China / global',
      '切换区域：自动 / 国内 / 国际': 'Switch region: auto / China / global',
      '数据加载中': 'Loading data',
  '含估算': 'incl. estimates',
  'API 与订阅金额均为本地按目录价估算，非供应商账单；缓存读按缓存价计，命中率高的行每 token 成本显著更低，不同行不可直接按 token 数比较；不同币种需自行换算': 'Both API and subscription amounts are estimated locally from catalog prices, not provider invoices; cached reads use the cache price, so rows with a higher hit rate cost much less per token and rows are not directly comparable by token count; currencies are not converted.',
  '本月估算': 'Est. this month',
      '订阅不计价，估算值仅作参考': 'Subscription is not billed; the estimate is for reference only',
      '周': 'Week', '月': 'Month', '重置': 'Reset',
      'API 用量': 'API usage', '订阅': 'Subscription', '账户套餐': 'Account plan',
      '预算': 'Budget', '未设置': 'Not set', '今日 {value}': 'Today {value}',
      '余额': 'Balance', '余额 {value}': 'Balance {value}', '预算已用 {value}': 'Budget used {value}',
      '预算未设置': 'Budget not set', '收起': 'Collapse', '展开': 'Expand',
      'Token 看板': 'Token dashboard', '点击查看 Token 看板': 'Click to view Token dashboard',
      'Token 看板：{text}': 'Token dashboard: {text}',
      '当前模型': 'Current model', '全量看板': 'Full dashboard', '查看仓库': 'View repository',
      '查看支持的 API Key 范围': 'View supported API Key scope',
      '目前支持 DeepSeek / Kimi / GLM / OpenRouter / Qwen API Key': 'Supports DeepSeek / Kimi / GLM / OpenRouter / Qwen API Keys',
      '刷新': 'Refresh', '关闭': 'Close',
      '未定价': 'Unpriced', '请求': 'Req', '命中': 'Hit',
      'API 用量（按供应商）': 'API usage (by provider)',
      '订阅套餐（按供应商）': 'Subscription plans (by provider)',
      '名称': 'Name', '已用': 'Used', '已用 / 预算': 'Used / budget', '计划余额': 'Planned left', '真实余额': 'Real balance',
      '本月已花': 'Spent this month',
      '今日': 'Today', '总费用': 'Total cost', '重试': 'Retry',
      '模型用量明细': 'Model usage details', '模型': 'Model', '共 {n} 个模型': 'Total {n} models', '窗': 'windows', '数据待更新': 'Data may be stale', '探测失败，暂用上次数据': 'Probe failed; showing last data', '数据来源': 'Data source', '数据来自本机会话记录，费用与 Tokens 均在本地估算': 'Estimated locally from local session records', '范围与明细': 'Range & details', '输入': 'In', '缓存': 'Cache', '输出': 'Out', '费用': 'Cost',
      '费用（API 计价估算）': 'Cost (API estimate)',
      '重新检测订阅配额': 'Recheck subscription quota',
      '未检测到已配置供应商': 'No configured provider detected',
      '供应商探测失败': 'Provider probe failed',
      '时间范围': 'Time range',
      '刷新失败，保留上次数据': 'Refresh failed; keeping previous data',
      '范围数据加载失败': 'Range data failed to load',
      '范围数据加载中…': 'Loading range data…', '范围内暂无消耗': 'No usage in this range',
      'Tokens 括号说明': 'Tokens bracket legend',
      'Tokens 括号顺序：输入 / 缓存（读+写）/ 输出': 'Tokens bracket order: input / cache (read+write) / output',
      '真实 Tokens': 'Real Tokens',
      'Token 数据不可用': 'Token data unavailable', 'Token 数据加载中…': 'Loading Token data…',
      '设置加载失败': 'Failed to load settings', '已保存': 'Saved',
      '保存失败：{reason}': 'Save failed: {reason}', '请输入 0 或正数': 'Enter 0 or a positive number',
      '月度预算': 'Monthly budget', '账户余额': 'Account balance',
      '刷新间隔': 'Refresh interval', '立即刷新': 'Refresh now', '日志': 'Logs',
      '查看日志': 'View logs', '打开日志文件夹': 'Open log folder', '导出日志': 'Export logs',
      '价格与版本': 'Prices and version', '价格表': 'Price table',
      '已重新检测': 'Rechecked', '已打开日志文件夹': 'Log folder opened',
      '无法打开，已复制路径': 'Could not open; path copied', '打开日志失败': 'Failed to open logs',
      '日志已导出': 'Logs exported', '日志导出失败': 'Log export failed',
      '数据': 'Data', '备份与恢复': 'Backup and restore',
      '{n} 分钟后': 'in {n} min', '{n} 小时后': 'in {n} h', '{n} 天后': 'in {n} d',
      '导出数据': 'Export data', '导入数据': 'Import data', '版本': 'Version',
      '导入中…': 'Importing…', '数据已导出': 'Data exported', '数据导出失败': 'Data export failed',
      '已导入 {month} 数据': 'Imported {month} data', '导入失败：{reason}': 'Import failed: {reason}',
      '检查失败': 'Check failed', '未发布': 'Not published', '已是最新': 'Up to date',
      '发现 {version}': 'Found {version}', '更新': 'Update',
      '重试': 'Retry', '更新中': 'Updating',
      '更新检查失败': 'Update check failed',
      '版本号不合法': 'Invalid version', '该版本未发布': 'Version not published',
      '版本未变化': 'Version unchanged', '未找到 dsh 命令': 'dsh command not found',
      '复制命令': 'Copy command', '命令已复制': 'Command copied', '复制失败': 'Copy failed',
      '设置加载中…': 'Loading settings…', '检查更新': 'Check for updates',
      '更新失败（{reason}）': 'Update failed ({reason})',
      '已更新到 {version}，重启 DSH 后生效': 'Updated to {version}; restart DSH to apply',
      '已更新，重启 DSH 后生效': 'Updated; restart DSH to apply',
      '发现 {version}，点击更新': 'Found {version}; click to update',
      '版本 {version}': 'Version {version}',
      '{name} · {action} Token 看板': '{name} · {action} Token dashboard',
      '{name} 月度预算': '{name} monthly budget',
      '{name}，API 用量，{budget}，今日 {today}{balance}': '{name}, API usage, {budget}, today {today}{balance}',
      '{name}，订阅，账户套餐，{value}': '{name}, subscription, account plan, {value}',
      '更新于 {time}': 'Updated {time}', '数据来自本机会话记录': 'From local session records',
      '未配置凭据': 'No credentials', '刷新中': 'Refreshing',
      '编辑预算': 'Edit budget', '退出编辑': 'Exit editing',
      '设置与数据管理': 'Settings and data',
      '语言跟随DSH设置；当前仅中文/English，其他语言回退英文': 'Language follows DSH settings; Chinese/English only; other languages fall back to English',
      '账户真实余额，不受预算影响': 'Account balance; not affected by budget',
      '本月累计消耗，等于已用/预算 的分子': 'Month-to-date spend; numerator of used/budget',
      '提示': 'Note',
      '按社区表 CNY': 'Community table (CNY)',
      '价格取社区价目表（人民币），与渠道账单可能有差异': 'Priced from the community table (CNY); may differ from your provider bill',
      '无匹配价目': 'No matching price', '候选模型不唯一': 'Ambiguous model match',
      '模型名无效': 'Invalid model name', '订阅不计价': 'Subscription, not billed',
      '套餐已用': 'Plan used', '购买余额': 'Purchased credits',
      '周期至 {time}': 'Cycle ends {time}', '限流中': 'Rate limited',
      '渠道用量 {value}': 'Channel usage {value}',
      '价目表为 CNY，该 provider 按 USD 结算；可用 priceOverrides 补 USD 单价': 'Price table is CNY while this provider bills in USD; add a USD priceOverrides entry',
      '总请求数': 'Total requests', '缓存命中率': 'Cache hit rate',
      '{n} 个币种': '{n} currencies', '范围内全部模型': 'All models in range',
      '创建 {a} · 命中 {b}': 'Created {a} · hit {b}',
      '趋势指标': 'Trend metric', '使用趋势 · {metric}': 'Trend · {metric}',
      '模型明细': 'Model breakdown', '范围按当前时间范围统计': 'Scoped to the selected range',
      '按天': 'Daily', '按月': 'Monthly',
      '与上方卡片同口径': 'Same scope as cards above',
      '命中率': 'Hit rate', '无数据': 'No data',
      '多币种下成本柱不可用，请切换其他指标': 'Cost bars unavailable with multiple currencies; switch metric',
      // 刻度单位：中文用「万 / 亿」，英文用 K / M / B；'万' 同时是语言探针（见 isChinese）
      '万': 'K',
    }
    const ZH = Object.fromEntries(Object.keys(EN).map((key) => [key, key]))
    /** 未定价原因 → 可读文案；未知 reason 回退「未定价」。 */
    const REASON_TEXT = {
      'no-model-price': '无匹配价目',
      ambiguous: '候选模型不唯一',
      'invalid-model': '模型名无效',
      'kind-skip': '订阅不计价',
      'currency-mismatch': '价目表为 CNY，该 provider 按 USD 结算；可用 priceOverrides 补 USD 单价',
    }
    const MESSAGES = { zh: ZH, en: EN }
    let localeService = null
    let ctxRef = null
    let layoutRef = null
    let activeTranslate = (key, params) => {
      const template = ZH[key] ?? key
      if (!params) return template
      return template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
    }
    const tr = (key, params) => activeTranslate(key, params)

    const T = {
      text: 'var(--dsw-alias-label-primary, var(--dsh-text, #eee))',
      muted: 'var(--dsw-alias-label-secondary, rgba(235,235,235,.65))',
      weak: 'var(--dsw-alias-label-tertiary, rgba(235,235,235,.45))',
      accent: 'var(--dsw-alias-state-business-primary, #6ea8ff)',
      // 第二条数据序列（双轴图的次币种柱）：独立色相，不借用绿/黄/红等状态语义色
      series2: 'var(--td-series-2, #c9a5ff)',
      warn: 'var(--dsw-alias-state-warn-primary, #f0a020)',
      over: 'var(--dsw-alias-state-error-primary, #e05a5a)',
      ok: 'var(--td-state-ok, var(--dsw-alias-state-success-primary, #4ed17e))',
      border: 'var(--dsw-alias-border-l2, rgba(128,128,128,.25))',
      section: 'color-mix(in srgb, var(--dsw-alias-label-primary, #eee) 3%, transparent)',
      tile: 'color-mix(in srgb, var(--dsw-alias-label-primary, #eee) 4%, transparent)',
      input: 'color-mix(in srgb, var(--dsw-alias-label-primary, #eee) 5%, transparent)',
      segment: 'var(--dsw-alias-bg-module-platform, rgba(127,127,127,.10))',
      segmentOn: 'var(--dsw-alias-button-elevated-fill, #fff)',
      tooltip: 'var(--dsw-alias-tooltip-bg, #333)',
      tooltipText: 'var(--dsw-alias-toast-label, #fff)',
      focus: 'var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #6ea8ff))',
    }

    const fmtMoney = (value, currency = 'CNY') => `${currency === 'USD' ? '$' : '¥'}${(Number(value ?? 0) || 0).toFixed(2)}`
    const fmtTokens = (value) => {
      const n = Math.max(0, Number(value) || 0)
      const trim = (text) => text.replace(/\.0$/, '')
      if (n < 1000) return String(Math.round(n))
      if (n < 1e6) return `${trim((n / 1e3).toFixed(1))}k`
      if (n < 1e9) return `${trim((n / 1e6).toFixed(1))}M`
      return `${trim((n / 1e9).toFixed(1))}B`
    }
    const fmtRatio = (value) => `${trimZeros((Math.max(0, Number(value) || 0) * 100).toFixed(1))}%`
    const fmtPercent = (value) => `${trimZeros((Number(value) || 0).toFixed(1))}%`
    const trimZeros = (text) => text.replace(/\.0$/, '')
    const fmtTime = (ts) => {
      if (!Number.isFinite(ts) || ts <= 0) return null
      const date = new Date(ts)
      const now = new Date()
      const pad = (value) => String(value).padStart(2, '0')
      const hm = `${pad(date.getHours())}:${pad(date.getMinutes())}`
      return date.toDateString() === now.toDateString() ? hm : `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${hm}`
    }
    /** 重置时间拆两段：相对量 <1h 分钟（最小 1）、<24h 小时、其余天；绝对时间 `MM-DD HH:mm`。 */
    function resetParts(ts, now = Date.now()) {
      if (!Number.isFinite(ts) || ts <= 0) return { relative: null, absolute: null }
      const date = new Date(ts)
      const pad = (value) => String(value).padStart(2, '0')
      const absolute = `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
      const minutes = Math.max(1, Math.round((Number(ts) - now) / 60000))
      const relative = minutes < 60
        ? tr('{n} 分钟后', { n: minutes })
        : minutes < 1440
          ? tr('{n} 小时后', { n: Math.round(minutes / 60) })
          : tr('{n} 天后', { n: Math.round(minutes / 1440) })
      return { relative, absolute }
    }
    const fmtReset = (ts) => {
      const { relative, absolute } = resetParts(ts)
      return relative === null ? null : `${relative} · ${absolute}`
    }
    const fmtClock = (ts) => {
      if (!Number.isFinite(ts) || ts <= 0) return null
      const date = new Date(ts)
      const pad = (value) => String(value).padStart(2, '0')
      return `${pad(date.getHours())}:${pad(date.getMinutes())}`
    }
    const budgetColor = (state) => (state === 'over' ? T.over : state === 'warn' ? T.warn : T.accent)
    /** 环状态：null 空环；≥critical 红；≥warn 黄；其余正常绿。 */
    const stateOf = (percent, critical = 100) => (percent === null || percent === undefined ? 'empty' : percent >= critical ? 'critical' : percent >= 80 ? 'warn' : 'normal')
    const ringState = stateOf
    const stateColor = (state) => (state === 'critical' ? T.over : state === 'warn' ? T.warn : state === 'empty' ? T.weak : T.ok)
    /** 数字色：与环同色，只表达告警。 */
    const percentColor = (value, critical = 100) => stateColor(stateOf(value, critical))
    const percentText = (value) => (value === null || value === undefined ? '—' : fmtPercent(value))
    const sourceLabel = (source) => String(source ?? '').includes('community') ? tr('社区') : tr('内置兜底')
    const linkLabel = (link) => PRICE_LABELS[link.id] ?? link.label
    const formatCatalogTime = (value) => {
      if (value === null || value === undefined || String(value).trim() === '') return '—'
      const text = String(value).trim()
      const pad = (number) => String(number).padStart(2, '0')
      if (/^\d{10}$/.test(text) || /^\d{13}$/.test(text)) {
        const stamp = Number(text) * (text.length === 10 ? 1000 : 1)
        const date = new Date(stamp)
        if (!Number.isFinite(date.getTime())) return '—'
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
      const date = new Date(text)
      if (!Number.isFinite(date.getTime())) return text
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    async function getJson(path) {
      // 10 秒超时：把「一直等」转成可重试的失败态，避免长时间无反馈（REQ-07）
      const res = await fetch(`${API}${path}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000) })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || body?.ok !== true) throw new Error(body?.reason ?? `http-${res.status}`)
      return body.data
    }

    async function putPrefs(prefs) {
      const res = await fetch(`${API}/prefs`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(prefs),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || body?.ok !== true) throw new Error(body?.reason ?? `http-${res.status}`)
      return body.data
    }

    async function postJson(path, payload) {
      const res = await fetch(`${API}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || body?.ok !== true) throw new Error(body?.reason ?? `http-${res.status}`)
      return body.data
    }

    const updateListeners = new Set()
    let updateSnapshot = { phase: 'idle', text: null, latest: null, command: null }
    let updateRequest = null
    let updateResetTimer = null
    let autoUpdateChecked = false
    /** 更新检测节奏：UI 稳定 30s 后启动检测（无条件），运行中每 4h 一次。 */
    const UPDATE_STARTUP_DELAY = 30_000
    const UPDATE_INTERVAL_MS = 4 * 60 * 60 * 1000
    /**
     * 启动延迟可被 localStorage 覆盖，仅供 e2e 缩短等待。它只改变「何时开始检测」，
     * 不改变检测内容与判定结果——检测本身仍走真实 registry，因此不构成测试造假。
     */
    const updateStartupDelay = () => {
      try {
        const override = Number(globalThis.localStorage?.getItem(UPDATE_DELAY_KEY))
        if (Number.isFinite(override) && override >= 0) return override
      } catch { /* 隐私模式忽略 */ }
      return UPDATE_STARTUP_DELAY
    }
    /**
     * 更新检测的时间戳存在 localStorage：apply 时看板组件可能还没挂载，
     * 拿不到 /prefs 的结果，用 localStorage 才能保证启动补检不依赖组件渲染顺序。
     */
    const UPDATE_TS_KEY = 'td:updateCheckedAt'
    const UPDATE_DELAY_KEY = 'td:updateStartupDelay'
    const readStoredTs = () => {
      try { return Number(globalThis.localStorage?.getItem(UPDATE_TS_KEY)) || 0 } catch { return 0 }
    }
    const writeStoredTs = (at) => {
      try { globalThis.localStorage?.setItem(UPDATE_TS_KEY, String(at)) } catch { /* 隐私模式忽略 */ }
    }

    function emitUpdate(patch) {
      updateSnapshot = { ...updateSnapshot, ...patch }
      for (const listener of updateListeners) listener()
    }

    function resetUpdateLater(delayMs = 1600) {
      if (updateResetTimer !== null) clearTimeout(updateResetTimer)
      updateResetTimer = setTimeout(() => {
        updateResetTimer = null
        if (updateSnapshot.phase === 'done') emitUpdate({ phase: 'idle', text: null, latest: null, command: null, errorKind: null })
        else if (updateSnapshot.phase === 'autoError') emitUpdate({ phase: 'idle', text: null, errorKind: null })
      }, delayMs)
    }

    function useUpdateSnapshot() {
      const [snapshot, setSnapshot] = useState(updateSnapshot)
      useEffect(() => {
        const listener = () => setSnapshot(updateSnapshot)
        updateListeners.add(listener)
        return () => updateListeners.delete(listener)
      }, [])
      return snapshot
    }

    async function checkForUpdate({ manual = true } = {}) {
      if (updateSnapshot.phase === 'checking' || updateSnapshot.phase === 'installing') return
      if (updateRequest !== null) return updateRequest
      if (updateResetTimer !== null) { clearTimeout(updateResetTimer); updateResetTimer = null }
      emitUpdate({ phase: 'checking', text: null, command: null })
      updateRequest = (async () => {
        try {
          // 启动检测与手动点击都强刷：命中宿主 5min 缓存就等于没检查
          const data = await getJson('/update?refresh=1')
          if (data.published === false) {
            if (manual) { emitUpdate({ phase: 'done', text: tr('未发布') }); resetUpdateLater() }
            else emitUpdate({ phase: 'idle', text: null })
          } else if (data.hasUpdate) {
            emitUpdate({ phase: 'available', latest: data.latest, text: null })
            // 手动检测命中更新：直接开始安装，不再弹二次确认
            if (manual) void installUpdateRequest()
          } else if (manual) {
            emitUpdate({ phase: 'done', text: tr('已是最新') })
            resetUpdateLater()
          } else {
            emitUpdate({ phase: 'idle', text: null })
          }
        } catch (error) {
          // 失败分级：手动要强提示（按钮转「重试」），自动只给低强度文字且 5s 自动消失。
          // 自动路径不能让按钮变红——用户没做任何操作，页面不该忽然报警。
          const reason = String(error?.message ?? error)
          const auto = !manual
          emitUpdate({
            phase: auto ? 'autoError' : 'error',
            text: auto ? tr('更新检查失败') : tr('检查失败'),
            command: null,
            errorKind: reason,
          })
          // 自动检测失败提示留 5s：够看清，又不长期占位
          if (auto) resetUpdateLater(5000)
        } finally {
          updateRequest = null
          markUpdateCheckedAt()
        }
      })()
      return updateRequest
    }

    /** 检测完成（无论成功失败）都记时间戳：失败也计一次，避免失败后立刻又发请求。 */
    function markUpdateCheckedAt() {
      writeStoredTs(Date.now())
    }

    /** 调度日志：区分「按周期跳过」与「根本没跑」，否则线上无法判断更新为何不提示。 */
    function logUpdateSchedule(event, meta) {
      try {
        void fetch(`${API}/log`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ module: 'update', event, meta }),
        })
      } catch { /* 日志失败不影响调度 */ }
    }

    /** 安装失败原因 → 用户可读文案；未知原因保留原文而不是吞成 unknown。 */
    const INSTALL_REASON_TEXT = {
      'invalid-version': '版本号不合法',
      unpublished: '该版本未发布',
      'version-unchanged': '版本未变化',
      'cli-not-found': '未找到 dsh 命令',
    }
    const installReasonText = (reason) => INSTALL_REASON_TEXT[reason] ?? (String(reason ?? '').trim() || 'unknown')

    async function installUpdateRequest() {
      if (updateSnapshot.phase === 'installing') return
      const target = updateSnapshot.latest
      emitUpdate({ phase: 'installing', text: null })
      try {
        // 把用户看到的版本原样交给宿主，避免宿主重新查 registry 导致装到别的版本
        const res = await fetch(`${API}/update/install`, {
          method: 'POST',
          headers: { accept: 'application/json', 'content-type': 'application/json' },
          body: JSON.stringify(target === null ? {} : { version: target }),
        })
        const body = await res.json().catch(() => ({}))
        const data = body?.data
        if (res.ok && body?.ok === true) {
          emitUpdate({ phase: 'done', text: data?.to ? tr('已更新到 {version}，重启 DSH 后生效', { version: data.to }) : tr('已更新，重启 DSH 后生效'), latest: null })
          resetUpdateLater()
          return
        }
        emitUpdate({
          phase: 'error',
          text: tr('更新失败（{reason}）', { reason: installReasonText(body?.reason ?? data?.reason) }),
          command: data?.command ?? null,
        })
      } catch (error) {
        emitUpdate({ phase: 'error', text: tr('更新失败（{reason}）', { reason: installReasonText(error?.message) }), command: null })
      }
    }

    const styles = {
      pill: {
        // 字数与行高必须显式声明：pill 挂在宿主底栏，不声明会继承宿主的 16px，
        // 导致前缀/数值/分隔符比标签大出一档，并让同一行出现多条文字基线（P1 排版对齐）。
        // 12px / 16px 行高与 ui-design.md §2.6 的 --td-fs-pill、§3「P1 字号 12px」一致。
        display: 'inline-flex', alignItems: 'center', gap: 6, height: 24, padding: '0 8px',
        boxSizing: 'border-box', fontSize: 12, lineHeight: '16px',
        borderRadius: 999, cursor: 'pointer', maxWidth: '100%', fontVariantNumeric: 'tabular-nums',
        border: `1px solid ${T.border}`, color: T.text,
      },
      pillWrap: { position: 'relative', display: 'inline-flex', alignItems: 'center', order: 10, marginLeft: 8 },
      pillHover: { background: 'color-mix(in srgb, currentColor 8%, transparent)' },
      hint: {
        position: 'absolute', right: 12, bottom: 30, padding: '5px 8px', borderRadius: 6,
        background: T.tooltip, color: T.tooltipText, border: `1px solid ${T.border}`,
        fontSize: 11, whiteSpace: 'nowrap', boxShadow: '0 4px 16px rgba(0,0,0,.25)',
      },
      chevron: { marginLeft: 2, display: 'inline-flex', alignItems: 'center', color: T.muted },
      num: { fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      panel: {
        position: 'absolute', bottom: 'calc(100% + 8px)', left: 0,
        width: 'min(380px, calc(100vw - 16px))', maxWidth: 'calc(100vw - 16px)',
        boxSizing: 'border-box', maxHeight: '70vh', transition: 'width 120ms ease-out',
        overflow: 'auto', zIndex: 9999, padding: 16, borderRadius: 12,
        background: 'var(--dsw-alias-bg-layer-2, var(--dsh-bg-elevated, #1f1f1f))', color: T.text,
        border: `1px solid ${T.border}`, boxShadow: '0 12px 40px rgba(0,0,0,.35)', fontSize: 13, outline: 'none',
        // P2 纵向节奏（v3.22，Issue #3）：组间 12 / 组内 8，全部走 gap，不再用零散 margin
        display: 'flex', flexDirection: 'column', gap: 12,
      },
      header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 28 },
      headerTabs: { flex: 1, minWidth: 0 },
      headerActions: { display: 'flex', alignItems: 'center', gap: 4, flex: '0 0 auto' },
      // 失败态「重试」：实红描边而非淡色，与蓝色关闭按钮区分（Issue #4）
      retryChip: {
        display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, minHeight: 22, padding: '0 7px',
        boxSizing: 'border-box', borderRadius: 6, font: 'inherit', fontSize: 11, fontWeight: 600,
        cursor: 'pointer', color: T.over,
        border: `1px solid ${T.over}`,
        background: `color-mix(in srgb, ${T.over} 14%, transparent)`,
      },
      row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
      rowStart: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
      muted: { color: T.muted, fontSize: 11 },
      weak: { color: T.weak, fontSize: 10.5 },
      title: { fontSize: 13, fontWeight: 600 },
      button: {
        boxSizing: 'border-box', border: '1px solid color-mix(in srgb, var(--td-accent) 32%, transparent)',
        background: 'color-mix(in srgb, var(--td-accent) 16%, transparent)',
        color: 'var(--td-accent)', borderRadius: 6, height: 22, minHeight: 22, padding: '0 7px',
        fontSize: 11, lineHeight: '20px', cursor: 'pointer', font: 'inherit',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      },
      iconButton: {
        width: 22, height: 22, minHeight: 22, boxSizing: 'border-box', padding: 0,
        borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
      },
      inlineInfoButton: {
        width: 20, height: 20, minHeight: 20, boxSizing: 'border-box', padding: 0, border: 'none',
        background: 'transparent', color: T.weak, borderRadius: 4, display: 'inline-flex',
        alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
      },
      section: { background: T.section, borderRadius: 10, padding: 10, marginTop: 10, display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', alignContent: 'start', gap: 6, minWidth: 0 },
      sectionHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minHeight: 20 },
      budgetRow: { display: 'grid', gap: 4, padding: '3px 0', fontSize: 10.5 },
      budgetHead: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 34px minmax(0,1fr) 72px', alignItems: 'center', columnGap: 6 },
      budgetName: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      quotaRow: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minHeight: 22, fontSize: 11 },
      quotaName: { fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 88 },
      rangeCard: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 },
      tile: { background: T.tile, borderRadius: 8, padding: '8px 9px', minWidth: 0 },
      tileLabel: { color: T.muted, fontSize: 11 },
      tileValue: { fontSize: 17, fontWeight: 600, marginTop: 2, fontVariantNumeric: 'tabular-nums' },
      tileDetail: { color: T.muted, fontSize: 10.5, marginTop: 1, fontVariantNumeric: 'tabular-nums' },
      group: { marginTop: 9, display: 'grid', gap: 3 },
      groupName: { fontSize: 13, fontWeight: 600 },
      modelRow: { display: 'flex', alignItems: 'baseline', gap: 8, minHeight: 18 },
      modelName: { minWidth: 0, flex: 1, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      modelCost: { fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
      usageLine: { display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0, whiteSpace: 'nowrap' },
      usagePrimary: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      usageMeta: { flex: '0 0 auto', whiteSpace: 'nowrap' },
      usageLabel: { color: T.muted, fontSize: 9.5, marginRight: 3 },
      usageValue: { fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      errorStrip: { display: 'flex', alignItems: 'center', gap: 6, color: T.over, fontSize: 11, marginTop: 6 },
      empty: { color: T.muted, fontSize: 11, padding: '10px 0' },
      input: {
        width: 72, height: 22, boxSizing: 'border-box', textAlign: 'right',
        background: T.input, color: T.text, border: `1px solid ${T.border}`,
        borderRadius: 6, padding: '0 5px', font: 'inherit', fontVariantNumeric: 'tabular-nums',
      },
      card: { background: T.section, borderRadius: 10, padding: 10, marginTop: 10, display: 'grid', gap: 8 },
      link: { color: T.text, textDecoration: 'underline', cursor: 'pointer' },
      status: { minHeight: 15, fontSize: 10.5, color: T.muted, textAlign: 'right' },
      // 三栏制（Issue #2）：左（环）贴左 / 中（已用·预算）居中 / 右（真实余额）贴右。
      // 中栏内容最长（¥91.90 / ¥100.00），给 1.5fr 避免换行；左右两栏内容短，1fr 仍可贴边。
      summaryRow: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr)', alignItems: 'center', columnGap: 12, minHeight: 24, fontSize: 12 },
      summaryCell: { display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, whiteSpace: 'nowrap' },
      // P1 专用标签：summaryLabel 的 11px 被 P2 共用（ui-design.md §4.3 要求 P2 标签 11px），
      // P1 需要 12px，故单独一份，避免改一处把 P2 也带过去。
      pillLabel: { color: T.muted, fontSize: 12, lineHeight: '16px' },
      summaryLabel: { color: T.muted, fontSize: 11 },
      summaryValue: { fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
      providerLine: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0, minHeight: 24 },
      providerChip: { color: T.muted, fontSize: 12, whiteSpace: 'nowrap' },
      // P2 订阅块 / 范围组（v3.22，Issue #3）：组内 8；窗口三列间距 12
      p2SubBlock: { display: 'grid', gap: 8, minWidth: 0 },
      p2RangeGroup: { display: 'grid', gap: 8, minWidth: 0 },
      p2Windows: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, minWidth: 0 },
    staleBadge: { color: T.weak, fontSize: 11, whiteSpace: 'nowrap', border: `1px solid ${T.border}`, borderRadius: 4, padding: '0 4px' },
      windowRow: { display: 'grid', gridTemplateColumns: 'auto 1fr 1fr 1fr', columnGap: 8, alignItems: 'center', minHeight: 24, fontSize: 13 },
      windowKey: { display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' },
      table: { display: 'grid', minWidth: 0 },
      tableHead: { display: 'grid', columnGap: 8, alignItems: 'center', color: T.weak, fontSize: 12, paddingBottom: 8, borderBottom: `1px solid ${T.border}` },
      tableRow: { display: 'grid', columnGap: 8, alignItems: 'baseline', minHeight: 28, padding: '4px 0', fontSize: 13, borderBottom: '1px solid color-mix(in srgb, currentColor 6%, transparent)' },
      cellNum: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
      cellName: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 22 },
      boardScroll: {
        width: '100%', height: '100%', overflowY: 'auto', overflowX: 'hidden',
        boxSizing: 'border-box', overscrollBehavior: 'contain',
        scrollbarWidth: 'thin',
        scrollbarColor: 'color-mix(in srgb, currentColor 28%, transparent) transparent',
      },
      board: {
        padding: 24, display: 'grid', gap: 24,
        color: T.text, fontSize: 13, minWidth: 0, width: '100%', maxWidth: 1000, margin: '0 auto', boxSizing: 'border-box',
      },
      boardHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' },
      boardTitleRow: { display: 'flex', alignItems: 'baseline', gap: 16, flex: '1 1 auto', minWidth: 0 },
      boardTitle: { fontSize: 18, fontWeight: 600, whiteSpace: 'nowrap' },
      boardMeta: { color: T.muted, fontSize: 12, whiteSpace: 'nowrap' },
      boardAction: {
        boxSizing: 'border-box', width: 44, height: 26, padding: 0, borderRadius: 6,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        color: T.accent, fontSize: 13, textDecoration: 'none', cursor: 'pointer',
        border: `1px solid color-mix(in srgb, ${T.accent} 32%, transparent)`,
        background: `color-mix(in srgb, ${T.accent} 16%, transparent)`,
      },
      boardSection: { display: 'grid', gap: 12, minWidth: 0 },
      boardSectionHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 },
      sectionTitle: { fontSize: 13, fontWeight: 600 },
      settingsHead: { display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, minWidth: 0 },
      settingsHint: { color: T.muted, fontSize: 11, lineHeight: '16px', minWidth: 0, overflowWrap: 'anywhere' },
      cardBox: {
        border: `1px solid ${T.border}`, borderRadius: 8, padding: 12, background: T.section,
        display: 'grid', gap: 4, minWidth: 0,
      },
      cards: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 16 },
      capsule: {
        padding: '4px 16px', marginBottom: 32, borderRadius: 10, display: 'grid', gap: 0,
        background: 'var(--dsw-alias-bg-layer-2, var(--dsh-bg-elevated, #1f1f1f))',
        border: `1px solid ${T.border}`,
      },
      settingsRow: {
        display: 'grid', gridTemplateColumns: '40px minmax(0,1fr)', alignItems: 'center', gap: 12,
        padding: '8px 0', minHeight: 24, borderTop: '1px solid color-mix(in srgb, currentColor 6%, transparent)',
      },
      settingsRowRefresh: { gridTemplateColumns: 'minmax(0,1fr) auto' },
      settingsGroup: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 },
      settingsGroupLeft: { justifySelf: 'start' },
      settingsGroupRight: { justifySelf: 'end' },
      settingsLabel: { color: T.weak, fontSize: 11 },
      repoChip: {
        display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 8px', borderRadius: 999,
        border: `1px solid ${T.border}`, color: T.text, textDecoration: 'none', fontSize: 12, whiteSpace: 'nowrap',
      },
      // P1 订阅段容器：窗口组之间单侧视觉留白 = gap 4 + 分隔符盒宽/2 − 墨迹宽/2 = 7px（Issue #1）
      pillGroup: { display: 'inline-flex', alignItems: 'center', gap: 4 },
      inlineWrap: { display: 'inline-flex', alignItems: 'center', gap: 4 },
      gaugeMeta: { color: T.muted, fontSize: 11, lineHeight: '15px', whiteSpace: 'nowrap' },
      apiCards: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
      apiCard: {
        flex: '1 1 220px', maxWidth: 260, minWidth: 220, boxSizing: 'border-box',
        border: `1px solid ${T.border}`, borderRadius: 8, background: T.section, padding: 16,
        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 8, alignContent: 'start',
      },
      apiCardHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 },
      apiCardName: { fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
      // 区域胶囊（v3.25 / Issue #1）：两段单选，选中段实心 accent；单区另一段置灰
      regionCapsule: {
        display: 'inline-flex', alignItems: 'center', gap: 4, height: 22, padding: 2,
        boxSizing: 'border-box', borderRadius: 999, flex: '0 0 auto',
        border: `1px solid color-mix(in srgb, ${T.accent} 32%, transparent)`,
        background: `color-mix(in srgb, ${T.accent} 10%, transparent)`,
      },
      regionSegment: {
        height: 18, padding: '0 10px', boxSizing: 'border-box', borderRadius: 999, border: 0,
        background: 'transparent', color: T.muted, font: 'inherit', fontSize: 11, fontWeight: 600,
        lineHeight: '18px', cursor: 'pointer', whiteSpace: 'nowrap',
      },
      regionSegmentActive: {
        height: 18, padding: '0 10px', boxSizing: 'border-box', borderRadius: 999, border: 0,
        background: T.accent, color: '#0f1115', font: 'inherit', fontSize: 11, fontWeight: 600,
        lineHeight: '18px', cursor: 'default', whiteSpace: 'nowrap',
      },
      regionSegmentDisabled: {
        height: 18, padding: '0 10px', boxSizing: 'border-box', borderRadius: 999, border: 0,
        background: 'transparent', color: T.weak, font: 'inherit', fontSize: 11, fontWeight: 600,
        lineHeight: '18px', cursor: 'default', whiteSpace: 'nowrap',
      },
      apiGaugeWrap: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 },
      budgetLabel: { color: T.muted, fontSize: 11 },
      budgetInputWrap: {
        display: 'inline-flex', alignItems: 'center', gap: 4, border: `1px solid ${T.border}`,
        borderRadius: 6, padding: '4px 8px', background: T.input,
      },
      budgetInput: {
        width: 72, border: 0, background: 'transparent', color: T.text, font: 'inherit',
        fontSize: 13, textAlign: 'right', outline: 'none', fontVariantNumeric: 'tabular-nums',
      },
      kvRow: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, fontSize: 12, minWidth: 0 },
      kvLabel: { color: T.muted, whiteSpace: 'nowrap' },
      kvValue: { color: T.text, fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
      summaryBand: {
        display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', border: `1px solid ${T.border}`,
        borderRadius: 8, overflow: 'hidden',
      },
      summaryHalf: {
        padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        gap: 4, minWidth: 0, border: 0, background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer',
        transition: 'background .15s',
      },
      summaryHalfOn: { background: `color-mix(in srgb, ${T.accent} 10%, transparent)` },
      summaryK: { color: T.muted, fontSize: 12 },
      summaryV: { display: 'flex', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap', gap: 8, fontSize: 22, fontWeight: 600, lineHeight: '26px', fontVariantNumeric: 'tabular-nums' },
      summarySub: { color: T.weak, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' },
      rangeBox: {
        border: `1px solid ${T.border}`, borderRadius: 10, background: T.section,
        padding: 16, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0,
      },
      rangeHead: { display: 'flex', alignItems: 'center', justifyContent: 'flex-start', flexWrap: 'wrap', gap: 16 },
      rangeMeta: { color: T.weak, fontSize: 11 },
      detailHead: { display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 16, paddingTop: 14, borderTop: `1px solid ${T.border}`, minWidth: 0 },
      detailHint: { color: T.weak, fontSize: 11 },
      detailWrap: { overflowX: 'auto', paddingTop: 8 },
      trendBox: { display: 'flex', flexDirection: 'column', gap: 8, borderTop: `1px solid ${T.border}`, paddingTop: 12, minWidth: 0 },
      trendHead: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 },
      trendTitle: { fontSize: 13, fontWeight: 600 },
      trendHint: { color: T.weak, fontSize: 11 },
      trendSpacer: { flex: '1 1 auto' },
      // 轴与绘图区两列：轴在绘图区之外（与 CC Switch 的 <YAxis> 同构），绘图区自己承担网格与柱
      trendPlot: { display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', height: 132, minWidth: 0 },
      trendPlotDual: { gridTemplateColumns: 'auto minmax(0, 1fr) auto' },
      trendAxisColRight: { paddingRight: 0, paddingLeft: 6 },
      trendAxisRight: {
        position: 'absolute', left: 0, fontSize: 11, color: T.weak, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
      },
      trendLegend: { display: 'flex', alignItems: 'center', gap: 6, marginRight: 8, fontSize: 11, color: T.muted, whiteSpace: 'nowrap' },
      trendLegendDot: { width: 8, height: 8, borderRadius: 999, display: 'inline-block', marginRight: 3 },
      trendAxisCol: { position: 'relative', minWidth: 0, paddingRight: 6 },
      trendAxis: {
        position: 'absolute', right: 6, color: T.weak, fontSize: 11, lineHeight: '14px',
        fontVariantNumeric: 'tabular-nums', textAlign: 'right', whiteSpace: 'nowrap', pointerEvents: 'none',
      },
      trendPlotArea: { position: 'relative', minWidth: 0 },
      trendGrid: { position: 'absolute', left: 0, right: 0, height: 1, background: T.border, pointerEvents: 'none' },
      trendBars: { position: 'absolute', inset: '0 0 18px 0', display: 'flex', alignItems: 'flex-end', gap: 2, zIndex: 1 },
      // 每根柱独占一个等分槽并在槽内居中：只对柱体设 maxWidth 会让所有柱挤到一侧
      trendSlot: { flex: '1 1 0', minWidth: 1, height: '100%', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' },
      trendBar: { width: '100%', maxWidth: 36, borderRadius: '3px 3px 0 0', background: T.accent },
      trendTicks: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 18, display: 'flex', alignItems: 'center', gap: 2, color: T.weak, fontSize: 11 },
      // 虚线要压在柱体之上：柱容器 zIndex 1，指示线 zIndex 4，浮层 5
      trendHoverLine: {
        position: 'absolute', top: 0, bottom: 18, width: 1, marginLeft: -0.5, pointerEvents: 'none',
        borderLeft: `1px dashed ${T.accent}`, opacity: 0.9, zIndex: 4,
      },
      trendHoverDot: {
        position: 'absolute', width: 5, height: 5, marginLeft: -2.5, marginBottom: -2.5, borderRadius: 999,
        background: T.accent, pointerEvents: 'none', zIndex: 5,
      },
      trendTip: {
        position: 'absolute', bottom: 'calc(100% - 12px)', transform: 'translateX(-50%)',
        padding: '3px 8px', borderRadius: 6, whiteSpace: 'nowrap', pointerEvents: 'none', zIndex: 6,
        fontSize: 11, lineHeight: '16px',
        background: T.tooltip, color: T.tooltipText, border: `1px solid ${T.border}`,
        boxShadow: 'var(--dsw-shadow-lv2, 0 4px 12px rgba(0,0,0,.24))',
      },
      trendTick: { flex: '1 1 0', minWidth: 0, textAlign: 'center', whiteSpace: 'nowrap' },
      // UpdateButton：8 态矩阵见 docs/ui-design.md §5.7.1；尺寸与既有 ghost 按钮一致，不改变「版本」行排版
      updateBox: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 },
      updateButton: {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
        height: 22, minWidth: 22, padding: '0 6px', boxSizing: 'border-box',
        borderRadius: 6, border: `1px solid ${T.border}`, background: 'transparent',
        color: T.text, fontSize: 11, font: 'inherit', cursor: 'pointer',
        transition: 'background .15s, border-color .15s, color .15s',
      },
      updateButtonOn: {
        borderColor: `color-mix(in srgb, ${T.accent} 42%, transparent)`,
        background: `color-mix(in srgb, ${T.accent} 16%, transparent)`,
        color: T.accent, fontWeight: 500,
      },
      updateButtonError: {
        borderColor: `color-mix(in srgb, ${T.over} 42%, transparent)`,
        background: 'transparent', color: T.over,
      },
      updateHint: { fontSize: 11, color: T.accent, fontWeight: 500, whiteSpace: 'nowrap' },
      updateHintError: { fontSize: 11, color: T.over, whiteSpace: 'nowrap' },
      updateDismiss: {
        height: 22, padding: '0 8px', boxSizing: 'border-box', borderRadius: 6, font: 'inherit', fontSize: 11,
        cursor: 'pointer', border: '1px solid transparent', background: 'transparent', color: T.muted,
      },
      // 空态文案：绘图区内居中（轴已在左列，无需再让出留白）
      trendMsg: { position: 'absolute', inset: '0 0 18px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: T.muted, fontSize: 11 },
      // 订阅卡与按量卡同一套宽度规则：flex 等分 + 上限 260，单家时不再铺满
      quotaCards: { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'start', gap: 12 },
      quotaCard: {
        border: `1px solid ${T.border}`, borderRadius: 8, background: T.section, padding: 16,
        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, alignContent: 'start', minWidth: 0,
        flex: '1 1 220px', maxWidth: 260, boxSizing: 'border-box',
      },
      quotaWindows: { display: 'grid', gap: 12, minWidth: 0 },
      // 说明行可能很长（周期 / 限流 / 渠道用量叠加），必须允许换行，否则会把卡片撑宽（Issue #4）
      cardCaption: { color: T.weak, fontSize: 11, textAlign: 'center', marginTop: 4, whiteSpace: 'normal', overflowWrap: 'anywhere' },
      rangeCapsule: { width: '100%', minWidth: 0 },
    }
    styles.button['--td-accent'] = T.accent
    styles.iconButton = { ...styles.button, ...styles.iconButton, minHeight: 22, boxSizing: 'border-box' }
    styles.primary = {
      ...styles.button, color: T.accent,
      borderColor: 'color-mix(in srgb, var(--td-accent) 32%, transparent)',
      background: 'color-mix(in srgb, var(--td-accent) 16%, transparent)',
    }
    styles.ghost = { ...styles.button, color: T.accent, borderColor: 'transparent', background: 'transparent' }
    styles.outline = { ...styles.button, color: T.text, borderColor: T.border, background: 'transparent' }

    /** 看板渲染兜底：异常时给可读文案 + 重试，而不是整块空白；并把 componentStack 上报落盘。 */
    class BoardBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { failed: false }
      }

      static getDerivedStateFromError() { return { failed: true } }

      componentDidCatch(error, info) {
        reportClientLog('board', 'render.error', {
          message: String(error?.message ?? error).slice(0, 200),
          stack: String(info?.componentStack ?? '').slice(0, 400),
        })
      }

      render() {
        if (this.state.failed) {
          return h('div', { 'data-testid': 'token-dash-board-error', style: styles.cardBox },
            h('div', { style: styles.empty }, tr('数据渲染失败')),
            h('button', {
              type: 'button', style: styles.button,
              onClick: () => this.setState({ failed: false }),
            }, tr('重试')))
        }
        return this.props.children
      }
    }

    function Icon({ name, size = 14, style }) {
      const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, style }
      if (name === 'info') return h('svg', props, h('circle', { cx: 12, cy: 12, r: 9 }), h('path', { d: 'M12 11v5' }), h('path', { d: 'M12 8h.01' }))
      if (name === 'close') return h('svg', props, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
      if (name === 'check') return h('svg', props, h('path', { d: 'M20 6L9 17l-5-5' }))
      if (name === 'chevron') return h('svg', props, h('path', { d: 'M6 9l6 6 6-6' }))
      if (name === 'download') return h('svg', props, h('path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }), h('path', { d: 'M7 10l5 5 5-5' }), h('path', { d: 'M12 15V3' }))
      if (name === 'loader') return h('svg', { ...props, style: { ...style, animation: 'td-spin 1s linear infinite' } }, h('path', { d: 'M21 12a9 9 0 1 1-6.2-8.56' }))
      return h('svg', props, h('path', { d: 'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8' }), h('path', { d: 'M3 3v5h5' }), h('path', { d: 'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16' }), h('path', { d: 'M16 16h5v5' }))
    }

    function IconButton({ label, children, onClick, disabled = false, testid, dot = false, dotColor = T.warn }) {
      return h('button', {
        type: 'button', 'aria-label': label, title: label, disabled, onClick,
        'data-testid': testid,
        style: { ...styles.iconButton, position: 'relative', opacity: disabled ? 0.5 : 1, cursor: disabled ? 'not-allowed' : 'pointer' },
      }, children, dot ? h('span', {
        'aria-hidden': true,
        style: { position: 'absolute', top: 2, right: 2, width: 4, height: 4, borderRadius: 999, background: dotColor },
      }) : null)
    }

    function Tooltip({ open, anchorRef, text, onClose }) {
      const tipRef = useRef(null)
      const [pos, setPos] = useState(null)

      const updatePosition = useCallback(() => {
        const anchor = anchorRef.current
        const tip = tipRef.current
        if (anchor === null || tip === null) return
        const rect = anchor.getBoundingClientRect()
        const tipRect = tip.getBoundingClientRect()
        const width = Math.max(1, tipRect.width)
        const height = Math.max(1, tipRect.height)
        const gap = 6
        const above = rect.top - gap - height
        const below = rect.bottom + gap
        const top = above >= 8
          ? above
          : Math.min(below, window.innerHeight - height - 8)
        const left = Math.min(
          Math.max(8, rect.left + rect.width / 2 - width / 2),
          window.innerWidth - width - 8,
        )
        setPos({ top, left })
      }, [anchorRef])

      useLayoutEffect(() => {
        if (!open) {
          setPos(null)
          return undefined
        }
        updatePosition()
        const raf = requestAnimationFrame(updatePosition)
        const close = () => onClose?.()
        const onDown = (event) => {
          if (anchorRef.current?.contains(event.target)) return
          if (tipRef.current?.contains(event.target)) return
          close()
        }
        window.addEventListener('resize', close)
        window.addEventListener('scroll', close, true)
        document.addEventListener('mousedown', onDown)
        return () => {
          cancelAnimationFrame(raf)
          window.removeEventListener('resize', close)
          window.removeEventListener('scroll', close, true)
          document.removeEventListener('mousedown', onDown)
        }
      }, [open, updatePosition, onClose, anchorRef])

      if (!open) return null
      return h('span', {
        ref: tipRef, role: 'tooltip',
        style: {
          position: 'fixed', top: pos?.top ?? 0, left: pos?.left ?? 0,
          width: 'max-content', maxWidth: 'min(220px, calc(100vw - 16px))',
          opacity: pos === null ? 0 : 1, zIndex: 10050,
          padding: '6px 7px', borderRadius: 6, background: T.tooltip, color: T.tooltipText,
          fontSize: 10.5, lineHeight: 1.35, boxShadow: '0 6px 20px rgba(0,0,0,.3)', whiteSpace: 'normal',
          pointerEvents: 'none',
        },
      }, text)
    }

    function InfoTip({ label, text, children, style, variant = 'header' }) {
      const [open, setOpen] = useState(false)
      const [hover, setHover] = useState(false)
      const triggerRef = useRef(null)
      const close = useCallback(() => setOpen(false), [])

      const inline = variant === 'inline'
      const triggerStyle = inline
        ? { ...styles.inlineInfoButton, ...(hover ? { background: 'color-mix(in srgb, currentColor 8%, transparent)' } : {}) }
        : styles.iconButton
      return h('span', {
        style: { position: 'relative', display: 'inline-flex', verticalAlign: 'middle', ...style },
        onMouseEnter: () => { setHover(true); setOpen(true) },
        onMouseLeave: () => { setHover(false); close() },
      }, h('button', {
        ref: triggerRef, type: 'button', 'aria-label': label, 'aria-expanded': open,
        onClick: () => setOpen((value) => !value),
        onFocus: () => setOpen(true), onBlur: close,
        onKeyDown: (event) => { if (event.key === 'Escape') close() },
        style: triggerStyle,
      }, children ?? h(Icon, { name: 'info', size: inline ? 11 : 12 })),
      h(Tooltip, { open, anchorRef: triggerRef, text, onClose: close }))
    }

    function Toggle({ checked, onChange, label }) {
      return h('button', {
        type: 'button', role: 'switch', 'aria-checked': checked, 'aria-label': label,
        onClick: () => onChange(!checked),
        style: {
          width: 28, height: 16, borderRadius: 999, border: 'none', padding: 2,
          display: 'flex', alignItems: 'center', cursor: 'pointer',
          background: checked ? T.accent : 'color-mix(in srgb, currentColor 25%, transparent)',
        },
      }, h('span', { style: {
        width: 12, height: 12, borderRadius: 999, background: '#fff',
        transform: `translateX(${checked ? 12 : 0}px)`, transition: 'transform .15s',
      } }))
    }

    function Segmented({ value, options, onChange, label, kind = 'tablist', fit = false }) {
      const itemRole = kind === 'radiogroup' ? 'radio' : 'tab'
      return h('div', {
        role: kind, 'aria-label': label,
        style: {
          display: 'flex', width: fit ? 'max-content' : '100%', height: 28, padding: 2,
          boxSizing: 'border-box', gap: 2, borderRadius: 8, background: T.segment,
        },
      }, options.map((option, index) => {
        const selected = option.value === value
        return h('button', {
          key: option.value, type: 'button', role: itemRole,
          'aria-selected': itemRole === 'tab' ? selected : undefined,
          'aria-checked': itemRole === 'radio' ? selected : undefined,
          tabIndex: selected ? 0 : -1,
          onClick: () => onChange(option.value),
          onKeyDown: (event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const direction = event.key === 'ArrowRight' ? 1 : -1
            onChange(options[(index + direction + options.length) % options.length].value)
          },
          style: {
            flex: fit ? '0 0 auto' : 1, minWidth: 0, height: 24, padding: '0 4px', borderRadius: 6, border: 'none',
            fontSize: 11, fontWeight: 500, cursor: 'pointer', font: 'inherit', whiteSpace: 'nowrap',
            background: selected ? T.segmentOn : 'transparent',
            color: selected ? T.text : T.muted,
            boxShadow: selected ? 'var(--dsw-shadow-lv1, 0 1px 2px rgba(0,0,0,.08))' : 'none',
            transition: 'background .15s, color .15s',
          },
        }, option.label)
      }))
    }

    /** 统一轮询：页面不可见暂停，恢复可见立即刷新并重排计时器。 */
    function usePolling(task, { refreshMs, enabled = true }) {
      const taskRef = useRef(task)
      taskRef.current = task
      useEffect(() => {
        if (!enabled || !Number.isFinite(refreshMs) || refreshMs <= 0) return undefined
        let timer = null
        const stop = () => { if (timer !== null) { clearInterval(timer); timer = null } }
        const start = () => {
          stop()
          timer = setInterval(() => { if (!document.hidden) taskRef.current?.() }, refreshMs)
        }
        const onVisibility = () => {
          if (document.hidden) { stop(); return }
          taskRef.current?.()
          start()
        }
        start()
        document.addEventListener('visibilitychange', onVisibility)
        return () => { stop(); document.removeEventListener('visibilitychange', onVisibility) }
      }, [refreshMs, enabled])
    }

    /** 进度环：空环 / 正常 / 临界三态，弧色只取宿主 token。 */
    function ProgressRing({ percent, state = 'normal', size = 14, stroke = 2 }) {
      const r = (size - stroke) / 2
      const c = 2 * Math.PI * r
      const ratio = Math.max(0, Math.min(100, Number(percent) || 0))
      const arc = stateColor(state)
      return h('svg', {
        viewBox: `0 0 ${size} ${size}`, width: size, height: size, 'aria-hidden': true,
        style: { flex: '0 0 auto', display: 'inline-block', verticalAlign: '-2px' },
      },
        h('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', stroke: T.border, strokeWidth: stroke }),
        state === 'empty' ? null : h('circle', {
          cx: size / 2, cy: size / 2, r, fill: 'none', stroke: arc, strokeWidth: stroke, strokeLinecap: 'round',
          transform: `rotate(-90 ${size / 2} ${size / 2})`,
          strokeDasharray: `${(c * ratio) / 100} ${c}`,
        }))
    }

    /**
     * 百分比文本：只负责格式化与状态色，不管排版。
     *
     * 垂直对齐（Issue #6）：字形盒在行盒里并非垂直居中——上半部分是 ascender 空间，
     * 数字实际贴着基线落在偏上位置。只压 line-height 无改善（实测仍差 1.50px），
     * 因此在底部补 2px：把字形整体顶回环心，实测残差 0.50px（三档尺寸一致）。
     * 这是字形度量的补偿，不是视觉微调；改字号时该值需按 font-size 等比复核。
     */
    /**
     * `lineHeight` 只接受带单位的字符串：React 把 lineHeight 视作无单位属性，
     * 传数字 16 会被当作「16 倍」而算出 16 × fontSize（实测 192px），故入口统一归一化。
     */
    function PercentValue({ percent, state = stateOf(percent), size = 12, lineHeight, testid }) {
      const lineHeightCss = lineHeight === undefined
        ? undefined
        : (typeof lineHeight === 'number' ? `${lineHeight}px` : lineHeight)
      // P1 传 lineHeight 与 pill 的 16px 行盒统一，且此时不再补 paddingBottom：
      // 全行同字号时补偿会把该文本整体上移 1px，反而与相邻标签错开（实测基线 17→16）。
      return h('b', {
        'data-testid': testid,
        style: {
          fontSize: size, fontWeight: 600, color: stateColor(state),
          fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
          ...(lineHeightCss === undefined ? { lineHeight: 1, paddingBottom: 2 } : { lineHeight: lineHeightCss }),
        },
      }, percentText(percent))
    }

    /**
     * 内联组合：环 + 右侧数字，P1 14/2、P2 20/2.5。
     *
     * `fontSize` 是 P1 排版对齐的入参：P1 需要环内数字与 pill 其余文字同为 12px，
     * 且**不带** PercentValue 那 2px 字形补偿——补偿会把该文本框整体上移 1px，
     * 在「全行同字号」时反而制造基线差。不传该参数时保持原有行为，P2 / P3 不受影响。
     */
    function InlineRing({ percent, state = stateOf(percent), size = 14, stroke = 2, text, fontSize, percentLineHeight, ringShift, testid, percentTestid }) {
      return h('span', {
        'data-testid': testid,
        style: { display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 },
      },
        h('span', {
          // P1 传 ringShift：环下移 0.75px，让环墨迹中心对齐同一行文字的墨迹中心（Issue #1）。
          // 移的是 SVG 图形，不涉及字体度量，换字体后依然成立。
          style: ringShift === undefined ? undefined : { display: 'inline-flex', position: 'relative', top: ringShift, flex: 'none' },
        }, h(ProgressRing, { percent, state, size, stroke })),
        text !== undefined
          ? h('b', {
            'data-testid': percentTestid,
            style: {
              fontWeight: 600, color: stateColor(state), lineHeight: 1,
              ...(fontSize === undefined ? { paddingBottom: 2 } : { fontSize }),
            },
          }, text)
          : h(PercentValue, { percent, state, size: 12, lineHeight: percentLineHeight, testid: percentTestid }))
    }

    /** P3 组合：环心标签 + 环下百分比 + 两行辅助（倒计时 / 绝对时间）。 */
    function QuotaGauge({ label, percent, state = stateOf(percent), relative, absolute, size = 40, stroke = 4, testid, labelTestid, percentTestid, relativeTestid, absoluteTestid }) {
      const aria = [label, percentText(percent), relative].filter((part) => part !== undefined && part !== null && part !== '').join('，')
      return h('div', {
        'data-testid': testid, role: 'group', 'aria-label': aria,
        style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 },
      },
        h('div', { style: { position: 'relative', width: size, height: size, flex: '0 0 auto' } },
          h(ProgressRing, { percent, state, size, stroke }),
          label === undefined || label === null || label === ''
            ? null
            : h('span', {
              'data-testid': labelTestid,
              style: {
                position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 600, color: T.muted, letterSpacing: '.2px',
                // 与 PercentValue 同源的字形补偿：字形在行盒内偏上，补 2px 才光学居中（Issue #6）
                lineHeight: 1, paddingBottom: 2,
              },
            }, label)),
        h('span', {
          'data-testid': percentTestid,
          style: { fontSize: 16, fontWeight: 600, lineHeight: '20px', color: stateColor(state), fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
        }, percentText(percent)),
        relative === undefined ? null : h('span', { 'data-testid': relativeTestid, style: styles.gaugeMeta }, relative),
        absolute === undefined ? null : h('span', { 'data-testid': absoluteTestid, style: styles.gaugeMeta }, absolute))
    }

    const TOKEN_COLS = 'minmax(0,1fr) auto auto auto'

    /** P2 用量表：四列全自适应，Tokens 按「单位 / `[` 交界」两段对齐。 */
    const TABLE_BORDER = '1px solid color-mix(in srgb, currentColor 6%, transparent)'

    function TokenTable({ rows, maxRows = 5, empty = tr('范围内暂无消耗') }) {
      if (rows.length === 0) return h('div', { style: styles.empty }, empty)
      // 分隔线不能画在每个 cell 上：grid 的 columnGap 处没有元素，
      // 逐 cell 画边框会把一条线切成 4 段并各留断口，数据行断口位置又不同，
      // 表头线与数据线因此不等长（Issue #3）。改由跨列行承载。
      const headCell = (text, align = 'right') => h('span', {
        role: 'columnheader',
        style: { color: T.weak, fontSize: 12, textAlign: align, paddingBottom: 6 },
      }, text)
      const cell = { padding: '5px 0', fontSize: 12, minWidth: 0, borderBottom: TABLE_BORDER }
      return h('div', {
        'data-testid': 'token-dash-usage-table',
        role: 'table',
        style: { ...styles.table, gridTemplateColumns: TOKEN_COLS, columnGap: 8, maxHeight: maxRows * 32, overflowY: 'auto' },
      },
        h('div', { style: { display: 'contents' } },
          headCell(tr('模型'), 'left'), headCell('Tokens'), headCell(tr('请求')), headCell(tr('命中'))),
        // 表头分隔线：跨满全部列，不受 columnGap 影响
        h('span', {
          'aria-hidden': true,
          style: { gridColumn: '1 / -1', display: 'block', height: 1, background: T.border, marginBottom: 4 },
        }),
        ...rows.map((row) => h('div', {
          key: `${row.providerId}:${row.modelId}`,
          role: 'row',
          'data-testid': `token-dash-usage-row-${row.providerId}-${row.modelId}`,
          style: { display: 'contents' },
        },
          h('span', {
            role: 'cell',
            style: { ...styles.cellName, ...cell, maxWidth: 150 },
            title: row.displayName ?? row.modelId,
          }, row.displayName ?? row.modelId),
          h('span', {
            role: 'cell',
            'data-testid': 'token-dash-usage-line',
            style: {
              ...cell, display: 'inline-flex', alignItems: 'baseline', gap: 4,
              fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', justifySelf: 'end', textAlign: 'right',
            },
          },
            h('span', { style: { minWidth: '5ch', textAlign: 'right', fontWeight: 600 } }, fmtTokens(row.tokens?.total ?? 0)),
            h('span', { style: { color: T.muted, fontSize: 11 } }, `[${fmtTokens(row.tokens?.input ?? 0)}/${fmtTokens(row.tokens?.cache ?? 0)}/${fmtTokens(row.tokens?.output ?? 0)}]`)),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } }, row.requests),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } },
            row.hitRate === null || row.hitRate === undefined ? '—' : fmtRatio(row.hitRate)))))
    }

    const DETAIL_COLS = 'minmax(0, 240px) repeat(7, minmax(56px, 1fr))'

    /** P3 明细表：八列，费用只对 API 计价行展示。 */
    function DetailTable({ rows, providerNames = {} }) {
      if (rows.length === 0) return h('div', { style: styles.empty }, tr('范围内暂无消耗'))
      const headCell = (text, align = 'right', title) => h('span', {
        role: 'columnheader',
        ...(title === undefined ? {} : { title }),
        style: { color: T.weak, fontSize: 11, textAlign: align, paddingBottom: 8, borderBottom: `1px solid ${T.border}` },
      }, text)
      const cell = { padding: '4px 0', borderBottom: TABLE_BORDER, fontSize: 13, minWidth: 0 }
      return h('div', { role: 'table', 'aria-label': tr('模型用量明细') },
        h('div', { 'data-testid': 'token-dash-detail-table', style: { ...styles.table, gridTemplateColumns: DETAIL_COLS, columnGap: 8, minWidth: 720 } },
        h('div', { style: { display: 'contents' } },
          headCell(tr('模型'), 'left'),
          headCell('Tokens'), headCell(tr('输入')), headCell(tr('缓存')), headCell(tr('输出')),
          headCell(tr('请求')), headCell(tr('命中')),
          headCell(h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
            tr('费用'), h(Icon, { name: 'info', size: 11 })), 'right', tr('API 与订阅金额均为本地按目录价估算，非供应商账单；缓存读按缓存价计，命中率高的行每 token 成本显著更低，不同行不可直接按 token 数比较；不同币种需自行换算'))),
        ...rows.map((row) => h('div', {
          key: `${row.providerId}:${row.modelId}`,
          role: 'row',
          'data-testid': `token-dash-detail-row-${row.providerId}-${row.modelId}`,
          style: { display: 'contents' },
        },
          h('span', {
            role: 'cell',
            style: { ...styles.cellName, ...cell },
            title: [row.displayName ?? row.modelId, providerNames[row.providerId]].filter(Boolean).join(' · '),
          }, [row.displayName ?? row.modelId, providerNames[row.providerId]].filter(Boolean).join(' · ')),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right', fontWeight: 600 } }, fmtTokens(row.tokens?.total ?? 0)),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } }, fmtTokens(row.tokens?.input ?? 0)),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } }, fmtTokens(row.tokens?.cache ?? 0)),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } }, fmtTokens(row.tokens?.output ?? 0)),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } }, row.requests),
          h('span', { role: 'cell', style: { ...styles.cellNum, ...cell, textAlign: 'right' } },
            row.hitRate === null || row.hitRate === undefined ? '—' : fmtRatio(row.hitRate)),
          h('span', {
            role: 'cell',
            'data-testid': 'token-dash-detail-cost',
            title: row.kind !== 'api'
              ? tr('订阅不计价')
              : row.priced === false
                ? tr(REASON_TEXT[row.reason] ?? '未定价')
                : undefined,
            style: { ...styles.cellNum, ...cell, textAlign: 'right' },
          },
            row.kind !== 'api'
              ? (row.estimatedPriced === undefined
                ? '—'
                : row.estimatedPriced === true
                  ? `≈${fmtMoney(row.estimatedCost, row.currency)}`
                  : tr('未定价'))
              : row.priced === 'empty'
                ? '—'
                : row.priced === false
                  ? tr('未定价')
                  : `≈${fmtMoney(row.cost, row.currency)}`)))))
    }

    /** P3 趋势指标：唯一顺序源——四格摘要带与右侧胶囊都从这里派生，禁止各自维护顺序。 */
    const TREND_METRICS = [['tokens', 'Tokens'], ['cost', '费用'], ['hitRate', '命中率'], ['requests', '请求']]
    const METRIC_LABELS = { tokens: 'Tokens', requests: '请求', cost: '费用', hitRate: '命中率' }
    /** 词典里 '万' 的英文值是 K：据此判断当前是否中文，不依赖 localeService 暴露语言码。 */
    const isChinese = () => tr('万') === '万'

    /** 趋势轴刻度：中文「万 / 亿」，英文沿用 fmtTokens 的 K / M / B。 */
    function fmtTrendTokens(value) {
      const n = Math.max(0, Number(value) || 0)
      if (!isChinese()) return fmtTokens(n)
      if (n >= 1e8) return `${trimZeros((n / 1e8).toFixed(1))}亿`
      if (n >= 1e4) return `${trimZeros((n / 1e4).toFixed(1))}万`
      return fmtTokens(n)
    }

    /** 命中率轴的中间档：留一位小数，避免 96.5% 被压成 96%。 */
    const fmtHitTick = (value) => `${trimZeros(((Number(value) || 0) * 100).toFixed(1))}%`

    /** 单点取值：命中率缺数据返回 null（不画柱），其余字段缺失按 0。 */
    function trendValue(point, metric) {
      if (point === null || point === undefined) return null
      if (metric === 'hitRate') return point.hitRate === undefined ? null : point.hitRate
      if (metric === 'cost') return costTotalOf(point)
      return Number(point[metric]) || 0
    }

    /** 成本点的标量：多币种时调用方已禁用成本指标，这里只处理单币种；空对象按 0。 */
    function costTotalOf(point) {
      const entries = Object.entries(point.cost ?? {})
      if (entries.length === 0) return 0
      return Number(entries[0][1]?.cost) || 0
    }

    function fmtMetric(value, metric, currency = 'CNY') {
      if (value === null || value === undefined) return tr('无数据')
      if (metric === 'hitRate') return fmtRatio(value)
      if (metric === 'cost') return fmtMoney(value, currency)
      if (metric === 'requests') return String(Math.round(value))
      return fmtTokens(value)
    }

    function fmtAxisMetric(value, metric, currency = 'CNY') {
      if (metric === 'hitRate') return fmtHitTick(value)
      if (metric === 'cost') return fmtMoney(value, currency)
      return fmtTrendTokens(value)
    }

    /**
     * 趋势图 Y 轴刻度：上 / 中 / 下三档。
     * 底部档只在坐标下限不为 0（命中率轴）时出现——否则底部档与「0」重复，白白多一行字。
     * 中部档取下限与上限的中点，与中间那条网格线一一对应。
     */
    function trendAxisTicks({ floor, max, metric, currency = 'CNY' }) {
      const low = Number(floor) || 0
      // 命中率轴上限恒为 100%：数据最高点往往差一点点（99.6%），按数据取值会让顶档变成
      // 「99.6%」这种既不好看也不对称的刻度；其余指标上限仍取数据最大值。
      const high = metric === 'hitRate' ? Math.max(1, low) : Math.max(Number(max) || 0, low)
      const mid = low + (high - low) / 2
      const ticks = [
        { key: 'top', top: 0, text: fmtAxisMetric(high, metric, currency) },
        { key: 'mid', top: '50%', text: fmtAxisMetric(mid, metric, currency) },
      ]
      // 下限为 0 时底部档恒为「0」，与中部档区分度低且挤占高度，省略
      if (low > 0) ticks.push({ key: 'bottom', top: null, text: fmtAxisMetric(low, metric, currency) })
      return ticks
    }

    /** 命中率轴下限：命中率普遍在 90% 以上，从 0 起画柱子几乎等高；最低值往下留余量并取整到 5%。 */
    function hitRateFloor(values) {
      const known = values.filter((value) => value !== null)
      if (known.length === 0) return 0
      // 单个 0% 日（当次请求全未命中）会把整条轴拽回 0，导致中档落在 49.8% 这种无意义刻度。
      // 命中率轴的目的是看「差别有多大」，因此按去掉离群低点后的最低值定下限；
      // 离群点低于下限时柱高归零，与「下限非 0 时柱高按 (v-floor)/span 归一」的既有算法一致。
      const sorted = [...known].sort((a, b) => a - b)
      const outliers = sorted.filter((value) => value <= 0)
      const usable = sorted.filter((value) => value > 0)
      const min = usable.length > 0 ? usable[0] : (outliers.length > 0 ? 0 : 0)
      const padded = min - Math.max((1 - min) / 2, 0.02)
      const floor = Math.floor(padded * 20 + 1e-9) / 20
      // 有真实数据时下限不低于 50%：低于此值时柱高差异已无意义，直接回落为 0
      if (usable.length === 0) return 0
      return floor < 0.5 ? 0 : floor
    }

    /** 英文月份短名：用 Intl 而不是手写表，大小写与语言差异交给平台。 */
    function monthNameOf(dayKey) {
      const [year, month] = String(dayKey).split('-').map(Number)
      if (!Number.isFinite(year) || !Number.isFinite(month)) return dayKey
      try {
        return new Intl.DateTimeFormat('en', { month: 'short' }).format(new Date(year, month - 1, 1))
      } catch {
        return dayKey
      }
    }

    /** P3 四格卡：兼作趋势指标选择器；每格 button[role=radio]，选中态由 metric 决定。
     *  渲染顺序固定取自 TREND_METRICS（与右侧指标胶囊同源），禁止在此手写格子顺序。 */
    function RangeCards({ usage, metric = 'tokens', onMetricChange }) {
      const pending = usage === null
      const costEntries = Object.entries(usage?.totals ?? {})
      const total = usage?.total ?? null
      const dash = '—'
      // 总费用含订阅估算：金额不加前缀，口径说明只由副行「含估算」承担（REQ-10，修正 D-04 的一半）
      const costNodes = costEntries.map(([currency, value]) => h('span', { key: currency }, fmtMoney(value.cost, currency)))
      const tokensLabel = h('span', null,
        tr('真实 Tokens'),
        h(InfoTip, {
          label: tr('Tokens 括号说明'),
          text: tr('Tokens 括号顺序：输入 / 缓存（读+写）/ 输出'),
          variant: 'inline',
        }, h(Icon, { name: 'info', size: 11 })))
      /** 一格一渲染器：长标签 / 主值节点 / 副值文案；主值节点沿用历史 testid。 */
      const CARDS = {
        tokens: {
          label: tokensLabel,
          main: () => h('div', { 'data-testid': 'token-dash-cost-values', style: styles.summaryV },
            pending ? dash : fmtTokens(total?.tokens ?? 0)),
          sub: () => (pending ? dash : `${fmtTokens(total?.input ?? 0)} · ${fmtTokens(total?.cache ?? 0)} · ${fmtTokens(total?.output ?? 0)}`),
        },
        cost: {
          label: tr('总费用'),
          main: () => h('div', { style: styles.summaryV },
            pending ? dash : (costNodes.length === 0 ? dash : costNodes)),
          sub: () => (pending ? dash : `${tr('{n} 个币种', { n: costEntries.length })} · ${tr('含估算')}`),
        },
        hitRate: {
          label: tr('缓存命中率'),
          main: () => h('div', { style: styles.summaryV },
            pending ? dash : (total?.hitRate === null || total?.hitRate === undefined ? dash : fmtRatio(total.hitRate))),
          sub: () => (pending ? dash : tr('创建 {a} · 命中 {b}', { a: fmtTokens(total?.cacheWrite ?? 0), b: fmtTokens(total?.cacheRead ?? 0) })),
        },
        requests: {
          label: tr('总请求数'),
          main: () => h('div', { style: styles.summaryV }, pending ? dash : String(total?.requests ?? 0)),
          sub: () => tr('范围内全部模型'),
        },
      }
      return h('div', {
        'data-testid': 'token-dash-range-cards', 'data-td-cards': true, role: 'radiogroup',
        'aria-label': tr('趋势指标'), style: styles.summaryBand,
      },
        ...TREND_METRICS.map(([key]) => {
          const card = CARDS[key]
          return h('button', {
            key, type: 'button', role: 'radio', 'aria-pressed': metric === key,
            'data-testid': `token-dash-card-${key}`,
            onClick: () => onMetricChange?.(key),
            style: { ...styles.summaryHalf, ...(metric === key ? styles.summaryHalfOn : null) },
          },
            h('span', { style: { ...styles.summaryK, ...(metric === key ? { color: T.accent } : null) } }, card.label),
            card.main(),
            h('div', { style: styles.summarySub }, card.sub()))
        }))
    }

    /**
     * UpdateButton：设置区「版本」行右端的更新控件，8 态矩阵见 docs/ui-design.md §5.7.1。
     * 有更新时按钮整体转 accent 并常显版本号——不用小圆点，避免「看到点但不知道是什么」。
     * 失败分级：手动失败按钮转 over 色可重试；自动失败只给低强度文字，不动按钮外观。
     */
    function UpdateButton({ update, onCheck, onInstall, onCopyCommand }) {
      const phase = update?.phase ?? 'idle'
      const latest = update?.latest ?? null
      const busy = phase === 'checking' || phase === 'installing'
      const available = phase === 'available'
      const manualError = phase === 'error'
      const autoError = phase === 'autoError'
      const done = phase === 'done'
      const iconName = busy ? 'loader' : (manualError ? 'refresh' : (done ? 'check' : 'download'))
      const label = available
        ? tr('发现 {version}，点击更新', { version: latest })
        : (manualError ? tr('重试') : tr('检查更新'))
      const buttonStyle = {
        ...styles.updateButton,
        ...(available ? styles.updateButtonOn : null),
        ...(manualError ? styles.updateButtonError : null),
        ...(busy ? { opacity: 0.55, cursor: 'default' } : null),
      }
      const hintText = done ? (update?.text ?? tr('已是最新')) : (autoError ? tr('更新检查失败') : null)
      const buttonText = phase === 'installing' ? tr('更新中') : (available ? tr('更新') : null)
      return h('span', { style: styles.updateBox, 'data-testid': 'token-dash-update-box' },
        manualError && update?.command ? h('button', { type: 'button', style: styles.updateDismiss, onClick: () => onCopyCommand?.() }, tr('复制命令')) : null,
        h('button', {
          type: 'button',
          'data-testid': 'token-dash-update',
          'data-state': available ? 'available' : (manualError ? 'error' : 'idle'),
          'aria-label': label,
          title: label,
          disabled: busy,
          style: buttonStyle,
          onClick: () => { if (available || manualError) onInstall?.(); else onCheck?.() },
        },
          h(Icon, { name: iconName, size: 13 }),
          buttonText !== null ? h('span', null, buttonText) : null),
        available && latest !== null
          ? h('span', { style: styles.updateHint, 'data-testid': 'token-dash-update-latest' }, latest)
          : null,
        hintText !== null
          // 成功/中性提示用 status 播报；失败用 alert，语义不同不复用同一节点
          ? h('span', {
            role: autoError ? 'alert' : 'status',
            'aria-live': autoError ? 'assertive' : 'polite',
            style: autoError ? styles.updateHintError : { fontSize: 11, color: T.muted },
            'data-testid': 'token-dash-update-hint',
          }, hintText)
          : null)
    }



    /** P3 趋势柱：连续日/月序列 → flex 柱 + 绝对定位网格线；悬停按槽 / 柱命中。 */
    function TrendChart({ series, metric, grain = 'day', onMetricChange }) {
      // 悬停态：{ center: 柱位百分比, ratio: 柱高百分比, text: 浮层文案 }；null 表示未悬停
      // 双币时 center / ratio 来自鼠标所指的那根柱，而不是日期槽（Issue #2）
      const [hover, setHover] = useState(null)
      const points = Array.isArray(series) ? series : []
      // 成本指标：两个币种走双轴双柱；>2 仍给出口文案（三轴不可读，明确不做）
      const currencies = new Set()
      for (const point of points) for (const currency of Object.keys(point.cost ?? {})) currencies.add(currency)
      const currencyList = [...currencies]
      const dual = metric === 'cost' && currencyList.length === 2
      const primary = currencyList.includes('CNY') ? 'CNY' : (currencyList[0] ?? 'CNY')
      const secondary = dual ? currencyList.find((code) => code !== primary) : null
      const costBlocked = metric === 'cost' && currencyList.length > 2
      const costCurrency = currencyList.length === 1 ? currencyList[0] : primary
      const costAt = (point, code) => Number(point?.cost?.[code]?.cost) || 0
      const primaryValues = dual ? points.map((point) => costAt(point, primary)) : null
      const secondaryValues = dual ? points.map((point) => costAt(point, secondary)) : null
      const values = dual ? primaryValues : points.map((point) => trendValue(point, metric))
      const known = values.filter((value) => value !== null && value > 0)
      const max = known.length > 0 ? Math.max(...known) : 0
      const secondaryKnown = dual ? secondaryValues.filter((value) => value > 0) : []
      const secondaryMax = secondaryKnown.length > 0 ? Math.max(...secondaryKnown) : 0
      const floor = metric === 'hitRate' ? hitRateFloor(values) : 0
      const span = Math.max(max - floor, 1e-9)
      // 换指标 / 换范围后旧的柱位与文案都已失效，直接清空悬停态
      useEffect(() => { setHover(null) }, [metric, series])
      const tickOf = (dayKey) => {
        if (grain !== 'month') return String(dayKey).slice(5)
        return isChinese() ? `${String(dayKey).slice(5)}月` : monthNameOf(dayKey)
      }
      // 日期刻度按可用宽度抽稀，末点必显
      const step = Math.max(1, Math.ceil(points.length / 6))
      const hasData = dual ? (known.length > 0 || secondaryKnown.length > 0) : known.length > 0
      const emptyMessage = costBlocked
        ? tr('多币种下成本柱不可用，请切换其他指标')
        : (points.length === 0 || !hasData ? tr('范围内暂无消耗') : null)
      // 双币按「最近柱」命中（Issue #2）：槽级 mousemove，指针 x 到哪根柱中心更近就选哪根。
      // 整列（gap / 短柱上方 / 零高柱 / 底部）都可命中，不再回落槽中心 + 主序列。
      const hoverAtDualSlot = (event, index, ratios, text) => {
        const slot = event.currentTarget
        const nodes = [...slot.querySelectorAll('[data-td-series]')]
        if (nodes.length === 0) return
        const plotRect = slot.closest('[data-testid="token-dash-trend-plot-area"]')?.getBoundingClientRect()
        let chosen = nodes[0]
        let best = Infinity
        for (const node of nodes) {
          const rect = node.getBoundingClientRect()
          const distance = Math.abs(event.clientX - (rect.left + rect.width / 2))
          if (distance < best) {
            best = distance
            chosen = node
          }
        }
        const series = chosen.dataset.tdSeries
        const rect = chosen.getBoundingClientRect()
        const center = plotRect === undefined || plotRect.width <= 0
          ? ((index + 0.5) / points.length) * 100
          : Math.max(0, Math.min(100, ((rect.left + rect.width / 2 - plotRect.left) / plotRect.width) * 100))
        const ratio = series === secondary ? ratios.secondary : ratios.primary
        // 同一根柱内移动不重复 setState；换柱才更新
        setHover((current) => current !== null && current.index === index && current.series === series
          ? current
          : { center, ratio, text, series, index })
      }
      const axisTicks = emptyMessage === null ? trendAxisTicks({ floor, max, metric, currency: costCurrency }) : []
      const rightTicks = emptyMessage === null && dual
        ? trendAxisTicks({ floor: 0, max: secondaryMax, metric, currency: secondary })
        : []
      // 轴宽随最长刻度自适应：字号 11px 下中文≈11px、其余≈6.2px，再留 6px 与柱体的间距
      // 轴列宽度由内容自适应（grid auto 列），这里只保证空态时左侧不塌陷
      const axisWidth = axisTicks.reduce((widest, tick) => {
        let px = 0
        for (const char of tick.text) px += /[\u4e00-\u9fff]/.test(char) ? 11 : 6.2
        return Math.max(widest, px)
      }, 0)
      const axisPad = axisTicks.length === 0 ? 34 : Math.max(28, Math.ceil(axisWidth) + 6)
      const rightWidth = rightTicks.reduce((widest, tick) => {
        let px = 0
        for (const char of tick.text) px += /[\u4e00-\u9fff]/.test(char) ? 11 : 6.2
        return Math.max(widest, px)
      }, 0)
      const rightPad = rightTicks.length === 0 ? 0 : Math.max(28, Math.ceil(rightWidth) + 6)
      return h('div', { 'data-testid': 'token-dash-trend', 'data-td-trend': metric, style: styles.trendBox },
        h('div', { style: styles.trendHead },
          h('b', { 'data-testid': 'token-dash-trend-title', style: styles.trendTitle },
            tr('使用趋势 · {metric}', { metric: tr(METRIC_LABELS[metric]) })),
          h('span', { style: styles.trendHint }, tr(grain === 'month' ? '按月' : '按天')),
          h('span', { style: styles.trendSpacer }),
          dual
            ? h('span', { 'data-testid': 'token-dash-trend-legend', style: styles.trendLegend },
              h('i', { style: { ...styles.trendLegendDot, background: T.accent } }), fmtMoney(0, primary).slice(0, 1) + primary,
              h('i', { style: { ...styles.trendLegendDot, background: T.series2, marginLeft: 8 } }), fmtMoney(0, secondary).slice(0, 1) + secondary)
            : null,
          h(Segmented, {
            value: metric, onChange: onMetricChange, label: tr('趋势指标'), kind: 'radiogroup', fit: true,
            options: TREND_METRICS.map(([value, label]) => ({ value, label: tr(label) })),
          })),
        h('div', { style: dual ? { ...styles.trendPlot, ...styles.trendPlotDual } : styles.trendPlot },
          // 左列：Y 轴（在绘图区之外，与 CC Switch 的 <YAxis> 同构）
          h('div', { 'data-testid': 'token-dash-trend-axis-col', style: { ...styles.trendAxisCol, minWidth: axisPad } },
            ...axisTicks.map((tick) => h('span', {
              key: tick.key,
              'data-testid': `token-dash-trend-axis-${tick.key}`,
              'aria-hidden': true,
              style: tick.top === null
                ? { ...styles.trendAxis, bottom: 18 }
                : { ...styles.trendAxis, top: tick.top, transform: tick.top === '50%' ? 'translateY(-50%)' : undefined },
            }, tick.text))),
          // 右列：绘图区（网格 / 柱 / 悬停层都只在这里活动）
          h('div', { 'data-testid': 'token-dash-trend-plot-area', style: styles.trendPlotArea },
            emptyMessage === null ? h('span', { 'aria-hidden': true, style: { ...styles.trendGrid, top: 0 } }) : null,
            emptyMessage === null ? h('span', { 'aria-hidden': true, style: { ...styles.trendGrid, top: '50%' } }) : null,
            emptyMessage === null ? h('span', { 'aria-hidden': true, style: { ...styles.trendGrid, bottom: 18 } }) : null,
            emptyMessage === null ? h('div', {
              style: styles.trendBars,
              onMouseLeave: () => setHover(null),
            },
              ...points.map((point, index) => {
                const value = values[index]
                const ratio = value === null || value <= floor ? 0 : Math.max(0, Math.min(100, ((value - floor) / span) * 100))
                const secondaryRatio = dual && secondaryMax > 0
                  ? Math.max(0, Math.min(100, (secondaryValues[index] / secondaryMax) * 100))
                  : 0
                const hoverText = dual
                  ? `${point.dayKey} · ${fmtMoney(value, primary)} · ${fmtMoney(secondaryValues[index], secondary)}`
                  : `${point.dayKey} · ${fmtMetric(value, metric, costCurrency)}`
                // 悬停即渲染虚线与浮层：不挂原生 title，避免系统 tooltip 的 ~1s 延迟
                return h('span', {
                  key: point.dayKey,
                  'data-testid': `token-dash-trend-slot-${point.dayKey}`,
                  style: dual ? { ...styles.trendSlot, display: 'flex', alignItems: 'flex-end', gap: 1 } : styles.trendSlot,
                  onMouseEnter: dual
                    ? (event) => hoverAtDualSlot(event, index, { primary: ratio, secondary: secondaryRatio }, hoverText)
                    : () => setHover({
                      center: ((index + 0.5) / points.length) * 100,
                      ratio,
                      text: hoverText,
                    }),
                  onMouseMove: dual
                    ? (event) => hoverAtDualSlot(event, index, { primary: ratio, secondary: secondaryRatio }, hoverText)
                    : undefined,
                },
                  dual
                    ? [
                      h('span', {
                        key: primary,
                        'data-testid': `token-dash-trend-bar-${point.dayKey}-${primary}`,
                        'data-td-series': primary,
                        style: { ...styles.trendBar, flex: '1 1 0', height: `${ratio}%`, background: ratio === 0 ? 'transparent' : T.accent },
                      }),
                      h('span', {
                        key: secondary,
                        'data-testid': `token-dash-trend-bar-${point.dayKey}-${secondary}`,
                        'data-td-series': secondary,
                        style: { ...styles.trendBar, flex: '1 1 0', height: `${secondaryRatio}%`, background: secondaryRatio === 0 ? 'transparent' : T.series2 },
                      }),
                    ]
                    : h('span', {
                      'data-testid': `token-dash-trend-bar-${point.dayKey}`,
                      style: { ...styles.trendBar, height: `${ratio}%`, background: ratio === 0 ? 'transparent' : T.accent },
                    }))
              })) : h('div', { 'data-testid': 'token-dash-trend-empty', style: styles.trendMsg }, emptyMessage),
            emptyMessage === null && hover !== null ? h('span', {
              'data-testid': 'token-dash-trend-hover-line',
              'aria-hidden': true,
              style: { ...styles.trendHoverLine, left: `${hover.center}%` },
            }) : null,
            emptyMessage === null && hover !== null ? h('span', {
              'data-testid': 'token-dash-trend-hover-dot',
              'aria-hidden': true,
              style: {
                ...styles.trendHoverDot,
                left: `${hover.center}%`,
                bottom: `calc(18px + (132px - 18px) * ${hover.ratio / 100})`,
              },
            }) : null,
            emptyMessage === null ? h('div', { style: styles.trendTicks },
              ...points.map((point, index) => h('span', { key: point.dayKey, style: styles.trendTick },
                index % step === 0 || index === points.length - 1 ? tickOf(point.dayKey) : ''))) : null,
            emptyMessage === null && hover !== null ? h('div', {
              'data-testid': 'token-dash-trend-hover-tip',
              style: { ...styles.trendTip, left: `${hover.center}%` },
            }, hover.text) : null),
          dual
            ? h('div', { 'data-testid': 'token-dash-trend-axis-col-right', style: { ...styles.trendAxisCol, ...styles.trendAxisColRight, minWidth: rightPad } },
              ...rightTicks.map((tick) => h('span', {
                key: tick.key,
                'data-testid': `token-dash-trend-axis-right-${tick.key}`,
                'aria-hidden': true,
                style: tick.top === null
                  ? { ...styles.trendAxisRight, bottom: 18 }
                  : { ...styles.trendAxisRight, top: tick.top, transform: tick.top === '50%' ? 'translateY(-50%)' : undefined },
              }, tick.text)))
            : null))
    }

    function MiniBar({ ratio = 0, neutral = false, stretch = false }) {
      return h('span', {
        style: { display: 'block', width: stretch ? '100%' : 48, height: 4, borderRadius: 999, overflow: 'hidden', background: 'color-mix(in srgb, var(--dsw-alias-label-primary, #eee) 10%, transparent)' },
      }, h('span', { style: {
        display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, (Number(ratio) || 0) * 100))}%`,
        borderRadius: 999, background: neutral ? 'color-mix(in srgb, currentColor 30%, transparent)' : T.accent,
      } }))
    }

    function balanceText(provider, show = true) {
      if (show === false) return null
      const balance = provider.balance
      if (balance === undefined || balance === null) return '—'
      if (balance.status === 'ok') return Number.isFinite(balance.amount) ? fmtMoney(balance.amount, provider.currency) : tr('查询失败')
      if (balance.status === 'unconfigured' || balance.status === 'unsupported') return '—'
      return tr('查询失败')
    }

    /** P3 API 卡底部说明：状态 · 比例，再补余额周期 / 限流 / 渠道用量（渠道值只读）。 */
    function apiCardCaption(provider, { hasBudget, percent, budget }) {
      // 状态与比例已由环和百分比表达，说明行只留环上放不下的信息（D-07）
      const parts = []
      const periodEnd = Number(provider.balance?.periodEnd)
      const period = Number.isFinite(periodEnd) && periodEnd > 0 ? resetParts(periodEnd).absolute : null
      if (period !== null) parts.push(tr('周期至 {time}', { time: period }))
      if (provider.rateLimited === true) parts.push(tr('限流中'))
      const usageUsd = Number(provider.channel?.usageUsd)
      if (Number.isFinite(usageUsd)) parts.push(tr('渠道用量 {value}', { value: fmtMoney(usageUsd, provider.currency) }))
      return parts.join(' · ')
    }

    function windowLabel(key) { return { '5h': '5h', week: tr('周'), month: tr('月') }[key] ?? key }

    function subscriptionEmptyText(provider) {
      return provider.quotaError?.kind === 'unlimited' ? tr('不限量') : tr('套餐查询失败')
    }

    function subscriptionText(provider) {
      const windows = Array.isArray(provider.windows) ? provider.windows : []
      if (windows.length === 0) return subscriptionEmptyText(provider)
      return windows.slice(0, 3).map((plan) => `${windowLabel(plan.key)} ${fmtPercent(plan.usedPercent)}`).join(' · ')
    }

    /** P1 订阅窗口：复用 P0 的 SubWindow（横排、不显示时间），最多三窗。 */
    function subscriptionNodes(provider) {
      const windows = Array.isArray(provider.windows) ? provider.windows : []
      if (windows.length === 0) return [h('span', { key: 'fail', style: styles.muted }, subscriptionEmptyText(provider))]
      const nodes = []
      for (const [index, plan] of windows.slice(0, 3).entries()) {
        // 分隔符用 U+30FB（片假名中点）且**不带两侧空格**（Issue #1）：
        // 旧写法 ' ・ ' 每侧多出一个半角空格（约 3px 盒宽），会把单侧视觉留白从 7px 撑到 12px，
        // 三个窗口因此散成三块，看不出同属一条套餐。
        if (index > 0) nodes.push(h('span', { key: `sep-${plan.key}`, style: { color: T.weak } }, '・'))
        nodes.push(h('span', { key: plan.key, style: styles.inlineWrap },
          h(SubWindow, { plan, showTime: false, ringSize: 14, ringStroke: 2, labelFontSize: 12, ringTestId: `token-dash-pill-ring-${plan.key}` })))
      }
      // 包进 gap:4 的容器：窗口组之间的间距由它决定，pill 的 gap:6 只发生一次
      // （否则每个窗口与分隔符都各吃一份 6px，API 段又会跟着被改成 4）。
      return [h('span', { key: 'subgroup', style: styles.pillGroup }, nodes)]
    }

    function LocaleRoot(props) {
      const [, setTick] = useState(0)
      useEffect(() => {
        if (localeService?.subscribe === undefined) return undefined
        return localeService.subscribe(() => setTick((value) => value + 1))
      }, [])
      return h(Pill, props)
    }

    const summaryPath = (active) => (typeof active === 'string' && active !== ''
      ? `/summary?active=${encodeURIComponent(active)}`
      : '/summary')

    /**
     * 从投影取「用户当前选中」的 provider。
     * 宿主 modelSelection 投影对客户端输出的是 { lastUsed, next }，其中 next = pending ?? lastUsed
     * （pending 是「已切换、尚未发出请求」的最新选择），所以必须读 next。
     * 必须作为 hook 在组件顶层无条件调用：放进 try/条件会破坏 React hook 顺序，更新会被丢弃。
     */
    function useActiveProvider(props) {
      const projection = typeof props?.useProjection === 'function' ? props.useProjection('modelSelection') : null
      const picked = projection?.next ?? projection?.lastUsed
      const raw = typeof picked === 'string' ? picked : (picked?.provider ?? picked?.providerId ?? null)
      if (typeof raw === 'string' && raw !== '') return raw
      // 兜底：宿主默认模型（全局配置，非会话选择，仅保证有值可渲染）
      try {
        const service = typeof ctxRef?.get === 'function' ? ctxRef.get('agentDefaultModel') : null
        const fallback = service?.currentSelection?.()
        const value = typeof fallback === 'string' ? fallback : (fallback?.provider ?? fallback?.providerId ?? null)
        if (typeof value === 'string' && value !== '') return value
      } catch { /* ignore */ }
      return null
    }

    function Pill(props) {
      const updateState = useUpdateSnapshot()
      const hasUpdate = updateState.phase === 'available' || updateState.phase === 'confirm'
      const active = useActiveProvider(props)
      const [summary, setSummary] = useState(null)
      const [open, setOpen] = useState(false)
      const [error, setError] = useState(false)
      const [refreshMs, setRefreshMs] = useState(60000)
      const [refreshing, setRefreshing] = useState(false)
      const [hover, setHover] = useState(false)
      const [hint, setHint] = useState(false)
      const [panelMaxHeight, setPanelMaxHeight] = useState('70vh')
      const [panelShift, setPanelShift] = useState(0)
      const pillRef = useRef(null)
      const panelRef = useRef(null)
      const lastLoadAt = useRef(0)

      useEffect(() => {
        try { if (window.localStorage.getItem('token-dash-hint-seen') !== '1') setHint(true) } catch { /* ignore */ }
      }, [])

      // active 放进 ref：轮询定时器只建立一次，回调里读 ref 才能始终拿到最新选中项。
      // 若把 active 放进 load 的依赖，load 会随切换重建、usePolling 却只依赖 refreshMs 不会重排，
      // 结果是定时器一直跑旧闭包 —— 这正是此前「切换后不发请求」的成因。
      const activeRef = useRef(active)
      activeRef.current = active
      const refreshMsRef = useRef(refreshMs)
      refreshMsRef.current = refreshMs

      const load = useCallback(async () => {
        lastLoadAt.current = Date.now()
        setRefreshing(true)
        try {
          const data = await getJson(summaryPath(activeRef.current))
          setSummary(data)
          setError(false)
          if (Number.isFinite(data?.refreshMs) && data.refreshMs !== refreshMsRef.current) setRefreshMs(data.refreshMs)
        } catch {
          setError(true)
        } finally {
          setRefreshing(false)
        }
      }, [])

      useEffect(() => {
        getJson('/prefs').then((prefs) => setRefreshMs(prefs.refreshMs ?? 60000)).catch(() => {})
      }, [])

      useEffect(() => { load() }, [load])
      // active 变化时立刻取数（不依赖轮询或投影推送的时序）。
      // load 本身不再随 active 重建，这里显式监听 active：切换供应商后立即发一次请求。
      useEffect(() => {
        if (active === null || active === undefined) return
        if (Date.now() - lastLoadAt.current < 1500) return
        void load()
      }, [active, load])
      // 展开即刷新：距上次拉取超过 2s 才发，避免开合抖动与 refreshMs 变化引起的重跑
      useEffect(() => {
        if (!open) return
        if (Date.now() - lastLoadAt.current < 2000) return
        void load()
      }, [open, load])
      // 定时轮询兜底：不依赖投影变化，只要可见就按周期取数（与 dsh-quota 同构）。
      usePolling(load, { refreshMs: Math.min(open ? 10_000 : 30_000, refreshMs) })

      const refreshSubs = useCallback(async () => {
        try { await fetch(`${API}/providers/refresh`, { method: 'POST', headers: { accept: 'application/json' } }) } catch { /* fall through */ }
        await load()
      }, [load])

      const dismissHint = () => {
        setHint(false)
        try { window.localStorage.setItem('token-dash-hint-seen', '1') } catch { /* ignore */ }
      }
      const closePanel = useCallback(() => {
        setOpen(false)
        setTimeout(() => pillRef.current?.focus(), 0)
      }, [])
      const measurePanel = useCallback(() => {
        const rect = pillRef.current?.getBoundingClientRect()
        if (rect === undefined) return
        const measured = panelRef.current?.getBoundingClientRect().width
        const width = Math.round(Number.isFinite(measured) && measured > 0
          ? measured
          : Math.min(480, window.innerWidth - 16))
        setPanelShift(Math.min(0, window.innerWidth - 8 - rect.left - width))
        const available = Math.round(rect.top) - 16
        setPanelMaxHeight(`${Math.max(200, Math.min(window.innerHeight * 0.7, available))}px`)
      }, [])
      useEffect(() => {
        if (!open) return undefined
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => measurePanel()) : null
        if (pillRef.current !== null) observer?.observe(pillRef.current)
        if (panelRef.current !== null) observer?.observe(panelRef.current)
        window.addEventListener('resize', measurePanel)
        const raf = requestAnimationFrame(measurePanel)
        const timer = setTimeout(measurePanel, 120)
        return () => {
          observer?.disconnect()
          window.removeEventListener('resize', measurePanel)
          cancelAnimationFrame(raf)
          clearTimeout(timer)
        }
      }, [open, summary, measurePanel])
      const toggle = () => {
        dismissHint()
        if (!open) {
          const updatedAt = Number(summary?.updatedAt)
          if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > STALE_MS) void load()
          requestAnimationFrame(measurePanel)
        }
        setOpen((value) => !value)
      }

      const providers = summary?.providers ?? []
      // 选卡三级：服务端归一化的 activeProviderId → 本地 active 直比 → 记账口径 → 首卡。
      // 宿主的 active 是路由名（deepseek-account），与 providers[].id（deepseek-official）不同字，
      // 因此优先用服务端回显的归一化值；本地直比只作兜底，不让 UI 承担别名知识。
      const current = providers.find((provider) => provider.id === summary?.activeProviderId)
        ?? providers.find((provider) => provider.id === active)
        ?? providers.find((provider) => provider.id === summary?.currentProviderId)
        ?? providers[0]
      let prefix = '[API]'
      let bodyNodes = [h('span', { key: 'unknown' }, '--')]
      let ariaText = tr('API 用量')
      if (current?.kind === 'subscription') {
        prefix = `[${tr('订阅')}]`
        bodyNodes = subscriptionNodes(current)
        ariaText = tr('{name}，订阅，账户套餐，{value}', { name: current.name, value: subscriptionText(current) })
      } else if (current !== undefined) {
        const budget = current.budget
        const hasBudget = budget !== undefined && budget.state !== 'unset' && budget.amount > 0
        const percent = hasBudget ? Number(budget.percent) * 100 : null
        const balance = balanceText(current, summary?.showBalance)
        bodyNodes = [
          h('span', { key: 'budget', style: styles.inlineWrap },
            h('span', { 'data-td-label': true, style: styles.pillLabel }, tr('预算')),
            h(InlineRing, {
              percent: hasBudget ? percent : null,
              state: hasBudget ? stateOf(percent, API_CRITICAL) : 'empty',
              size: 14, stroke: 2, fontSize: 12, ringShift: 0.75,
              text: hasBudget ? fmtRatio(budget.percent) : tr('未设置'),
              testid: 'token-dash-pill-ring-budget',
            })),
          h('span', { key: 'today', style: styles.inlineWrap },
            h('span', { 'data-td-label': true, style: styles.pillLabel }, tr('今日')),
            h('span', { style: styles.num }, fmtMoney(current.usage?.todayCost, current.currency))),
          balance === null ? null : h('span', { key: 'balance', style: styles.inlineWrap },
            h('span', { 'data-td-label': true, style: styles.pillLabel }, tr('余额')),
            h('span', { style: styles.num }, balance)),
        ].filter(Boolean)
        ariaText = tr('{name}，API 用量，{budget}，今日 {today}{balance}', { name: current.name, budget: hasBudget ? tr('预算已用 {value}', { value: fmtRatio(budget.percent) }) : tr('预算未设置'), today: fmtMoney(current.usage?.todayCost, current.currency), balance: balance === null ? '' : `，${tr('余额 {value}', { value: balance })}` })
      }
      const hoverTitle = tr('{name} · {action} Token 看板', { name: current?.name ?? '', action: open ? tr('收起') : tr('展开') })

      return h('div', { style: styles.pillWrap },
        h('style', null, TD_CSS),
        hint && !open ? h('span', { style: styles.hint, role: 'status' }, tr('点击查看 Token 看板')) : null,
        h('span', {
          ref: pillRef, 'data-testid': 'token-dash-pill', 'data-td-pill': true,
          style: { ...styles.pill, ...(hover || open ? styles.pillHover : {}) },
          onClick: toggle, onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false),
          onFocus: () => setHover(true), onBlur: () => setHover(false),
          onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle() } },
          role: 'button', tabIndex: 0, 'aria-expanded': open, 'aria-haspopup': 'dialog',
          'aria-label': tr('Token 看板：{text}', { text: ariaText }), title: hoverTitle,
        }, h('span', { key: 'prefix', style: styles.num }, prefix), ...bodyNodes,
          h('span', { key: 'chevron', style: styles.chevron },
            h(Icon, { name: 'chevron', size: 12, style: { transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 120ms' } }))),
        open ? h(Panel, {
          summary, error, refreshing, maxHeight: panelMaxHeight, left: panelShift, active,
          panelRef, onRefresh: load, onRefreshSubs: refreshSubs, onClose: closePanel,
        }) : null)
    }

    /**
     * P2 标题栏：仅刷新与关闭。
     * 原有一个 ⓘ 提示「支持哪些 API Key」，文案停留在 5 家 provider 的旧表述，
     * 且对已配置完成的用户无操作价值，故移除（Issue #3）。
     * headerActions 不再需要 marginInlineEnd 负偏移——那是为抵消 ⓘ 的视觉留白。
     */
    function PanelHeader({ onRefresh, refreshing, onClose, stale = false, failed = false }) {
      return h('div', { 'data-testid': 'token-dash-panel-header', style: styles.header },
        h('b', { style: styles.title }, tr('当前模型')),
        h('div', { style: styles.headerActions },
          // 任一接口失败时，刷新位换成带文字的「重试」：全屏只保留这一个入口，
          // 表体内不再插入错误条按钮（Issue #4）
          failed
            ? h('button', {
              type: 'button', 'data-testid': 'token-dash-retry',
              style: styles.retryChip, disabled: refreshing, onClick: onRefresh,
            }, h(Icon, { name: refreshing ? 'loader' : 'refresh', size: 12 }), tr('重试'))
            : h(IconButton, {
              label: tr('刷新'), testid: 'token-dash-refresh', disabled: refreshing, onClick: onRefresh, dot: stale,
            }, h(Icon, { name: refreshing ? 'loader' : 'refresh', size: 13 })),
          h(IconButton, { label: tr('关闭'), testid: 'token-dash-close', onClick: onClose }, h(Icon, { name: 'close', size: 13 }))))
    }

    function Panel({ summary, error, refreshing, maxHeight, left = 0, active, panelRef, onRefresh, onClose }) {
      const [range, setRange] = useState('today')
      const [usage, setUsage] = useState(null)
      const [usageLoading, setUsageLoading] = useState(false)
      const [usageError, setUsageError] = useState(false)
      const [panelError, setPanelError] = useState(false)

      const usageSeq = useRef(0)
      const loadUsage = useCallback(async () => {
        const seq = ++usageSeq.current
        setUsageLoading(true)
        setUsageError(false)
        try {
          const data = await getJson(`/usage?range=${encodeURIComponent(range)}`)
          if (seq !== usageSeq.current) return
          setUsage(data)
        } catch {
          if (seq !== usageSeq.current) return
          setUsageError(true)
          // 失败即清空：保留旧数据会让用户把陈旧数字当成当前值（Issue #4）
          setUsage(null)
        } finally {
          if (seq === usageSeq.current) setUsageLoading(false)
        }
      }, [range])

      useEffect(() => { loadUsage() }, [loadUsage])
      // P2 展开期 usage 随轮询自动更新（对齐 P3 看板口径），聊天中不再依赖手动点击
      usePolling(loadUsage, { refreshMs: Math.min(10_000, Number(summary?.refreshMs) || 60_000) })
      useEffect(() => { setPanelError(error === true) }, [error])

      useEffect(() => {
        const onDown = (event) => {
          const node = panelRef?.current
          if (node === null || node === undefined || node.contains(event.target)) return
          const wrap = node.parentElement
          if (wrap !== null && wrap.contains(event.target)) return
          onClose()
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
      }, [onClose, panelRef])

      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [onClose])

      const refreshAll = useCallback(async () => {
        await onRefresh?.()
        await loadUsage()
      }, [onRefresh, loadUsage])

      const providers = summary?.providers ?? []
      // 与 Pill 同口径：归一化 active 优先，本地直比与记账口径兜底
      const current = providers.find((provider) => provider.id === summary?.activeProviderId)
        ?? providers.find((provider) => provider.id === active)
        ?? providers.find((provider) => provider.id === summary?.currentProviderId)
        ?? providers[0]
      const models = Array.isArray(usage?.models) ? usage.models : []
      const scoped = models.filter((model) => model.providerId === current?.id)
      const rows = scoped.length > 0 ? scoped : models
      const updated = fmtClock(summary?.updatedAt)
      const stale = Number.isFinite(summary?.updatedAt)
        && Date.now() - summary.updatedAt > (Number(summary?.refreshMs) || 60000) * 2
      // 布局服务可用就显示入口；注册时序可能导致 hasMainPanel 暂时为 false，点击时再判。
      const canOpen = layoutRef !== null

      let body
      if (summary === null) {
        body = h('div', { style: styles.empty }, panelError ? tr('Token 数据不可用') : tr('Token 数据加载中…'))
      } else if (current === undefined) {
        const degraded = summary?.providersDegraded === true
        body = h('div', { style: styles.empty },
          degraded ? tr('供应商探测失败') : tr('未检测到已配置供应商'),
          degraded ? h('button', { type: 'button', style: styles.button, onClick: refreshAll }, tr('重试')) : null)
      } else {
        body = h(React.Fragment, null,
          current.kind === 'subscription'
            ? h(P2Windows, { provider: current })
            : h(P2Summary, { provider: current, summary }),
          // 范围组（v3.22）：胶囊 + 表格组内 8，外层由 panel 的 gap 12 分段
          h('div', { 'data-testid': 'token-dash-p2-range-group', style: styles.p2RangeGroup },
            h('div', { style: styles.rangeCapsule }, h(Segmented, {
              value: range, onChange: setRange, label: tr('时间范围'),
              options: RANGES.map(([value, label]) => ({ value, label: tr(label) })),
            })),
            usage === null && usageLoading
              ? h('div', { style: styles.empty }, tr('范围数据加载中…'))
              : h(TokenTable, { rows })),
          h('div', { 'data-testid': 'token-dash-p2-footer', style: styles.footer },
            h('span', { 'data-testid': 'token-dash-updated', style: { color: T.weak, fontSize: 12 } },
              updated === null ? '' : tr('更新于 {time}', { time: updated })),
            canOpen
              ? h('button', {
                type: 'button', 'data-td-btn': true, 'data-testid': 'token-dash-open-board',
                style: styles.button, onClick: openBoardPage,
              }, tr('全量看板'))
              : null))
      }

      return h('div', {
        ref: panelRef, tabIndex: -1, role: 'dialog', 'aria-label': tr('Token 看板'),
        'data-testid': 'token-dash-panel',
        style: { ...styles.panel, maxHeight, left },
      },
        h(PanelHeader, {
          onRefresh: refreshAll, refreshing: refreshing || usageLoading, onClose, stale,
          failed: error || usageError,
        }),
        body)
    }

    /** 重置时间标准块：P2 带「重置」，P3 传 suffix='' 只用两段。 */
    function ResetLabel({ ts, suffix = tr('重置'), style }) {
      const text = fmtReset(ts)
      if (text === null) return null
      return h('span', {
        'data-testid': 'token-dash-reset',
        style: style ?? { marginLeft: 'auto', color: T.weak, fontSize: 12 },
      }, suffix === '' ? text : `${text} ${suffix}`)
    }

    /** 降级角标：探测失败但仍有旧快照时提示「数据待更新」。 */
    function StaleBadge({ provider }) {
      if (provider?.stale !== true) return null
      return h('span', {
        'data-testid': 'token-dash-stale-badge',
        style: styles.staleBadge,
        title: tr('探测失败，暂用上次数据'),
      }, tr('数据待更新'))
    }

    /** P2 API 主区：环+% / 已用·预算 / 真实余额；第四格留空。 */
    function P2Summary({ provider, summary }) {
      const budget = provider.budget
      const hasBudget = budget !== undefined && budget.state !== 'unset' && budget.amount > 0
      const percent = hasBudget ? Number(budget.percent) * 100 : null
      const balance = balanceText(provider, summary?.showBalance)
      return h(React.Fragment, null,
        h('div', { 'data-testid': 'token-dash-p2-provider', style: styles.providerLine },
          h('span', { style: styles.title, title: provider.name }, provider.name),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } },
            h(StaleBadge, { provider }),
            h('span', { style: styles.providerChip }, `[ ${tr('API 用量')} ]`))),
        h('div', { 'data-testid': 'token-dash-summary-row', style: styles.summaryRow },
          h('span', { style: { ...styles.summaryCell, alignItems: 'flex-start' } },
            h(InlineRing, {
              percent: hasBudget ? percent : null,
              state: hasBudget ? stateOf(percent, API_CRITICAL) : 'empty',
              size: 20, stroke: 2.5,
              testid: 'token-dash-summary-ring',
            })),
          h('span', { 'data-testid': 'token-dash-summary-used', style: { ...styles.summaryCell, alignItems: 'center' } },
            h('span', { style: styles.summaryLabel }, tr('已用 / 预算')),
            h('span', { style: styles.summaryValue },
              hasBudget ? `${fmtMoney(budget.used, provider.currency)} / ${fmtMoney(budget.amount, provider.currency)}` : '—')),
          h('span', {
            'data-testid': 'token-dash-summary-balance',
            style: {
              ...styles.summaryCell,
              // 两行共用同一条右缘，与标题行 [ API 用量 ] 对齐（Issue #2）
              alignItems: 'flex-end',
              textAlign: 'right',
            },
            title: tr('账户真实余额，不受预算影响'),
          },
            h('span', { style: styles.summaryLabel }, tr('真实余额')),
            h('span', { style: styles.summaryValue }, balance ?? '—'))))
    }

    /**
     * P0 公共控件：单个订阅窗口。
     *
     * 结构：第一行「标签 + 环 + 数字」作为一个整体横向居中；第二行时间可选，与第一行同心。
     * 为什么封装：P1 与 P2 曾各写一套，P2 用 position:absolute 把时间钉在圆环中心，
     * 偏移量随标签字数漂移（标签越长越偏）。这里改用正常流 + align-items:center，
     * 时间天然与「环 + 数字」这段整体居中对齐，与标签宽度、百分比宽度均无关。
     *
     * @param {object} props.plan      订阅窗口（key / usedPercent / resetAt）
     * @param {boolean} props.showTime 是否显示倒计时（P1 横排不显示，P2 显示）
     * @param {'start'|'center'|'end'} props.place 控件在所在列内的摆放位置
     * @param {string} props.testKey   测试 id 后缀
     * @param {number} props.labelFontSize 周期标签字号；P1 传 12 让标签与 pill 其余文字同字号，
     *   此时不再使用「锁高 + 上移 0.5px」那套补偿（它只在 P2 的多字号场景下有意义）。不传则沿用旧行为。
     */
    function SubWindow({ plan, showTime = true, place = 'center', testKey, ringTestId, ringSize = 20, ringStroke = 2.5, labelFontSize }) {
      const percent = plan === undefined || plan === null ? null : Number(plan.usedPercent)
      const hasValue = Number.isFinite(percent)
      const parts = hasValue ? resetParts(plan.resetAt) : { relative: null, absolute: null }
      return h('span', {
        'data-testid': testKey === undefined ? undefined : `token-dash-sub-window-${testKey}`,
        title: showTime ? (parts.absolute ?? undefined) : undefined,
        style: {
          display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 3,
          minWidth: 0, whiteSpace: 'nowrap',
          justifySelf: place === 'end' ? 'end' : place === 'start' ? 'start' : 'center',
        },
      },
        // 第一行：标签 + 环 + 数字，作为整体居中
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
          // 标签对齐（Issue #8，方案 B + D）：
          // B — 行盒高度锁成圆环直径（按 ringSize 取值，P1 14 / P2 20），
          //     避免行高把标签盒子撑得比环高，align-items 才对得准；
          // D — 再整体上移 0.5px，补偿汉字字形（周 / 月）相对拉丁（5h）的视觉重心。
          // 两者不冲突：B 定盒子、D 定位置。不可写死 20px，否则 P1 pill 行高会被撑大。
          //
          // P1 例外：传入 labelFontSize 时标签与百分比同为 12px、共用 16px 行高，
          // 全行单一字号已能自然共基线，再叠加 height/top 补偿反而会造成 1px 偏差，故一并关闭。
          h('span', {
            style: labelFontSize === undefined
              ? {
                ...styles.summaryLabel,
                display: 'inline-flex', alignItems: 'center', lineHeight: 1,
                height: ringSize, position: 'relative', top: -0.5,
              }
              : { color: T.muted, fontSize: labelFontSize, lineHeight: '16px' },
          }, plan?.key ? windowLabel(plan.key) : '—'),
          h(InlineRing, {
            percent, state: hasValue ? stateOf(percent, SUB_CRITICAL) : 'empty', size: ringSize, stroke: ringStroke,
            // P1：百分比与标签同为 12px / 16px 行盒，且不带 2px 补偿，三者共基线
            fontSize: labelFontSize === undefined ? undefined : 12,
            percentLineHeight: labelFontSize === undefined ? undefined : 16,
            ringShift: labelFontSize === undefined ? undefined : 0.75,
            testid: ringTestId ?? (testKey === undefined ? undefined : `token-dash-sub-ring-${testKey}`),
          })),
        // 第二行：时间，与第一行同心（父级 align-items:center 保证）
        showTime
          ? h('span', {
            'data-testid': testKey === undefined ? undefined : `token-dash-sub-rel-${testKey}`,
            style: { fontSize: 11, color: T.muted, lineHeight: '13px' },
          }, parts.relative ?? '—')
          : null)
    }

    /** P2 订阅窗口行：复用 P0 的 SubWindow，按 align 决定列内摆放。 */
    function WindowRow({ providerId, plan, align = 'left' }) {
      const testKey = `${providerId}-${plan?.key ?? 'none'}`
      const place = align === 'right' ? 'end' : align === 'center' ? 'center' : 'start'
      // 传 labelFontSize 走单字号分支（Issue #6）：标签与百分比同 12px / 16px 行盒，
      // 去掉 height:环径 + top:-0.5 的旧补偿，环下移 0.75px 贴合文字墨迹。
      return h(SubWindow, { plan, showTime: true, place, testKey, labelFontSize: 12 })
    }
    function P2Windows({ provider }) {
      const windows = Array.isArray(provider.windows) ? provider.windows : []
      // 订阅块（v3.22）：供应商行 + 窗口行组内 8；窗口三列间距 12。
      // 倒计时已是正常流，不再需要旧的 paddingBottom 补偿（Issue #3）
      return h('div', { 'data-testid': 'token-dash-p2-sub-block', style: styles.p2SubBlock },
        h('div', { 'data-testid': 'token-dash-p2-provider', style: styles.providerLine },
          h('span', { style: styles.title, title: provider.name }, provider.name),
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 } },
            h(StaleBadge, { provider }),
            h('span', { style: styles.providerChip }, `[ ${tr('订阅')} ]`))),
        windows.length === 0
          ? h('div', { style: styles.empty }, subscriptionEmptyText(provider))
          : h('div', { 'data-testid': 'token-dash-p2-windows', style: styles.p2Windows }, windows.map((plan, index) => h(WindowRow, {
            key: plan.key,
            providerId: provider.id,
            plan,
            align: ['left', 'center', 'right'][index] ?? 'left',
          }))))
    }

    /** P3 底部胶囊：三行设置；prefs 由 BoardPage 持有。 */
    function SettingsRows({ summary, prefs, onSave, onRefresh, onRefreshSubs }) {
      const [status, setStatus] = useState(null)
      const [subRefreshing, setSubRefreshing] = useState(false)
      const update = useUpdateSnapshot()
      const [logMeta, setLogMeta] = useState(null)
      const [importing, setImporting] = useState(false)
      const fileRef = useRef(null)

      function flash(text, error = false) {
        setStatus({ text, error })
        if (error !== true) setTimeout(() => setStatus((current) => (current?.text === text ? null : current)), 1600)
      }

      async function savePrefs(patch) {
        const result = await onSave?.(patch)
        if (result?.ok !== true) {
          setStatus({ text: tr('保存失败：{reason}', { reason: result?.reason ?? 'unknown' }), error: true })
          return null
        }
        flash(tr('已保存'))
        return result.prefs
      }

      const retryPrefs = () => { void onRefresh?.() }

      async function refreshSubscriptions() {
        setSubRefreshing(true)
        try {
          await onRefreshSubs?.()
          flash(tr('已重新检测'))
        } finally {
          setSubRefreshing(false)
        }
      }

      async function openLogs() {
        try {
          const meta = logMeta ?? await getJson('/logs/meta')
          setLogMeta(meta)
          const app = /Mac|iPhone|iPad/.test(navigator.platform) ? 'finder' : /Linux/.test(navigator.platform) ? 'filemanager' : 'explorer'
          const response = await fetch('/open-in-app/open', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ app, path: meta.dir }),
          })
          if (!response.ok) throw new Error('open-failed')
          flash(tr('已打开日志文件夹'))
        } catch {
          try {
            const meta = logMeta ?? await getJson('/logs/meta')
            await navigator.clipboard.writeText(meta.dir)
            flash(tr('无法打开，已复制路径'))
          } catch {
            setStatus({ text: tr('打开日志失败'), error: true })
          }
        }
      }

      async function exportLogs() {
        try {
          const data = await getJson('/logs/export')
          const blob = new Blob([data.content], { type: 'text/plain;charset=utf-8' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = 'dsh-token-dash.log'
          link.click()
          URL.revokeObjectURL(url)
          flash(tr('日志已导出'))
        } catch {
          setStatus({ text: tr('日志导出失败'), error: true })
        }
      }

      async function exportData() {
        try {
          const data = await getJson('/export')
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const link = document.createElement('a')
          link.href = url
          link.download = `dsh-token-dash-${data.month}.json`
          link.click()
          URL.revokeObjectURL(url)
          flash(tr('数据已导出'))
        } catch {
          setStatus({ text: tr('数据导出失败'), error: true })
        }
      }

      async function importData(file) {
        if (file === null || file === undefined) return
        setImporting(true)
        try {
          const bundle = JSON.parse(await file.text())
          const result = await postJson('/import', bundle)
          await onRefresh?.()
          flash(tr('已导入 {month} 数据', { month: result.month }))
        } catch (error) {
          setStatus({ text: tr('导入失败：{reason}', { reason: error.message }), error: true })
        } finally {
          setImporting(false)
          if (fileRef.current !== null) fileRef.current.value = ''
        }
      }

      const checkUpdate = () => { void checkForUpdate({ manual: true }) }
      const installUpdate = () => { void installUpdateRequest() }

      async function copyCommand() {
        try { await navigator.clipboard.writeText(update.command ?? ''); flash(tr('命令已复制')) } catch { setStatus({ text: tr('复制失败'), error: true }) }
      }

      if (prefs === null) {
        return h('div', { 'data-testid': 'token-dash-settings', style: { display: 'grid', gap: 10 } },
          h('div', { style: styles.empty }, status?.text ?? tr('设置加载中…')),
          status?.error === true ? h('button', { type: 'button', style: styles.button, onClick: retryPrefs }, tr('重试')) : null)
      }

      const version = summary?.version ?? ''
      const catalog = summary?.catalog

      const updateControl = h(UpdateButton, {
        update,
        onCheck: checkUpdate,
        onInstall: installUpdate,
        onCopyCommand: copyCommand,
      })


      const statusText = update.text ?? status?.text ?? ''
      return h('div', { 'data-testid': 'token-dash-settings', style: { display: 'grid', minWidth: 0 } },
        h('div', {
          'data-testid': 'token-dash-settings-row-1',
          style: { ...styles.settingsRow, ...styles.settingsRowRefresh },
        },
          h('div', {
            'data-testid': 'token-dash-settings-refresh-left',
            style: { ...styles.settingsGroup, ...styles.settingsGroupLeft },
          },
            h('span', { style: styles.settingsLabel }, tr('刷新间隔')),
            h('div', {
              'data-testid': 'token-dash-refresh-segment',
              style: { width: 168, flex: '0 1 168px', minWidth: 0 },
            }, h(Segmented, {
              value: prefs.refreshMs, onChange: (ms) => savePrefs({ refreshMs: ms }), label: tr('刷新间隔'),
              kind: 'radiogroup', options: REFRESH_OPTIONS.map(([value, label]) => ({ value, label: tr(label) })),
            }))),
          h('div', {
            'data-testid': 'token-dash-settings-refresh-right',
            style: { ...styles.settingsGroup, ...styles.settingsGroupRight },
          },
            h('span', { style: styles.settingsLabel }, tr('账户余额')),
            h(Toggle, { checked: prefs.showBalance, label: tr('账户余额'), onChange: (next) => savePrefs({ showBalance: next }) }))),
        h('div', { 'data-testid': 'token-dash-settings-row-2', style: styles.settingsRow },
          h('span', { style: styles.settingsLabel }, tr('日志')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 } },
            h('button', { type: 'button', 'data-testid': 'token-dash-log-open', style: styles.ghost, onClick: openLogs }, tr('打开日志文件夹')),
            h('button', { type: 'button', 'data-testid': 'token-dash-log-export', style: styles.ghost, onClick: exportLogs }, tr('导出日志')),
            h('button', { type: 'button', 'data-testid': 'token-dash-data-export', style: styles.ghost, onClick: () => { void exportData() } }, tr('导出数据')),
            h('button', { type: 'button', 'data-testid': 'token-dash-data-import', disabled: importing, style: styles.ghost, onClick: () => fileRef.current?.click() }, importing ? tr('导入中…') : tr('导入数据')),
            h('input', { ref: fileRef, type: 'file', accept: 'application/json', style: { display: 'none' }, onChange: (event) => { void importData(event.target.files?.[0]) } }))),
        h('div', { 'data-testid': 'token-dash-settings-row-3', style: styles.settingsRow },
          h('span', { style: styles.settingsLabel }, tr('版本')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 } },
            h('span', { style: { ...styles.muted, fontSize: 11 } },
              `v${version} · ${tr('价格表')} ${formatCatalogTime(catalog?.updatedAt)}`,
              catalog?.url
                ? h('a', { href: catalog.url, target: '_blank', rel: 'noopener', style: { ...styles.link, color: T.muted, marginLeft: 4 } }, tr('社区'))
                : h('span', { style: { marginLeft: 4 } }, sourceLabel(catalog?.source)),
              // 离线 / 内置时把来源说清楚：此刻的估算用哪份目录算的，用户一眼能分辨
              catalog?.degraded === true
                ? h('span', {
                  'data-testid': 'token-dash-catalog-degraded',
                  title: catalog?.reason === 'offline-cache'
                    ? tr('离线启动，使用上一次成功拉取的价目表')
                    : tr('未能联网，使用内置目录，部分模型会显示未定价'),
                  style: { marginLeft: 4, color: T.weak },
                }, catalog?.reason === 'offline-cache'
                  ? `· ${tr('离线缓存')}${catalog?.fetchedAt ? ` ${formatCatalogTime(catalog.fetchedAt)}` : ''}`
                  : `· ${tr('内置目录')}`)
                : null),
            h('span', { style: { flex: 1 } }),
            h('span', {
              'data-testid': 'token-dash-settings-status', role: 'status', 'aria-live': 'polite',
              style: { ...styles.status, color: status?.error ? T.over : T.muted }, title: statusText,
            }, statusText),
            updateControl)))
    }

    /** P3 API 用量卡：每 provider 一张，竖排 Gauge + 常显预算输入 + 三行字段。 */
    function BudgetTable({ providers, prefs, onSave }) {
      const [errors, setErrors] = useState({})
      const [saving, setSaving] = useState(null)

      const commit = async (provider, raw, input) => {
        const text = String(raw ?? '').trim()
        if (text !== '' && (!/^\d+(?:\.\d{1,2})?$/.test(text) || Number(text) > 9999999.99)) {
          setErrors((prev) => ({ ...prev, [provider.id]: tr('请输入 0 或正数') }))
          return
        }
        const amount = text === '' ? 0 : Number(text)
        if (input !== undefined && input !== null) input.value = amount > 0 ? amount.toFixed(2) : ''
        const budgets = { ...(prefs?.budgets ?? {}) }
        budgets[provider.id] = { amount, currency: provider.currency }
        setSaving(provider.id)
        const result = await onSave?.({ budgets })
        setSaving(null)
        if (result?.ok !== true) {
          setErrors((prev) => ({ ...prev, [provider.id]: tr('保存失败：{reason}', { reason: result?.reason ?? 'unknown' }) }))
          return
        }
        setErrors((prev) => {
          const next = { ...prev }
          delete next[provider.id]
          return next
        })
        if (input !== undefined && input !== null) input.value = amount > 0 ? amount.toFixed(2) : ''
      }

      return h('div', { 'data-testid': 'token-dash-budget-table', style: styles.apiCards },
        ...providers.map((provider) => {
          const budget = provider.budget
          const hasBudget = budget !== undefined && budget.state !== 'unset' && budget.amount > 0
          const percent = hasBudget ? Number(budget.percent) * 100 : null
          const used = Number(budget?.used ?? 0)
          const plan = hasBudget ? Number(budget.amount) - used : null
          const balance = balanceText(provider, true)
          // Ollama 这类「额度 + 购买余额」的 provider：进度只用 allowance / used，单值位不重复
          const allowance = Number(provider.balance?.allowance)
          const purchased = Number(provider.balance?.purchased)
          const entry = prefs?.budgets?.[provider.id]
          const initial = entry === undefined ? '' : (entry.amount > 0 ? entry.amount.toFixed(2) : '')
          const error = errors[provider.id]
          return h('div', {
            key: provider.id,
            'data-testid': `token-dash-budget-row-${provider.id}`,
            style: styles.apiCard,
          },
            h('div', { style: styles.apiCardHead },
              h('span', { style: styles.apiCardName, title: provider.name }, provider.name),
              h(RegionChip, { provider, prefs, onSave })),
            h('div', { style: styles.apiGaugeWrap },
              h(QuotaGauge, {
                label: tr('已用'), percent,
                state: hasBudget ? stateOf(percent, API_CRITICAL) : 'empty',
                size: 40, stroke: 4,
                labelTestid: `token-dash-budget-gauge-label-${provider.id}`,
                percentTestid: `token-dash-budget-used-${provider.id}`,
              }),
              h('span', { style: styles.budgetLabel }, tr('月度预算')),
              h('div', { style: styles.budgetInputWrap },
                h('span', { style: { fontSize: 12, color: T.weak } }, provider.currency === 'USD' ? '$' : '¥'),
                h('input', {
                  type: 'text', inputMode: 'decimal', disabled: saving === provider.id,
                  'data-testid': `token-dash-budget-input-${provider.id}`,
                  'aria-label': tr('{name} 月度预算', { name: provider.name }),
                  'aria-invalid': error !== undefined,
                  defaultValue: initial,
                  placeholder: tr('未设置'),
                  onBlur: (event) => { void commit(provider, event.currentTarget.value, event.currentTarget) },
                  onKeyDown: (event) => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      event.currentTarget.value = initial
                      event.currentTarget.blur()
                      return
                    }
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void commit(provider, event.currentTarget.value, event.currentTarget)
                      event.currentTarget.blur()
                    }
                  },
                  style: { ...styles.budgetInput, borderBottom: `1px solid ${error === undefined ? 'transparent' : T.over}` },
                })),
              error === undefined ? null : h('span', { style: { color: T.over, fontSize: 11 }, role: 'alert' }, error)),
            h('div', { style: styles.kvRow },
              h('span', { style: styles.kvLabel }, tr('计划余额')),
              h('span', {
                'data-testid': `token-dash-budget-plan-${provider.id}`,
                style: { ...styles.kvValue, color: plan !== null && plan < 0 ? T.over : T.text },
              }, plan === null ? '—' : `${plan < 0 ? '-' : ''}${fmtMoney(Math.abs(plan), provider.currency)}`)),
            h('div', { style: styles.kvRow },
              h('span', { style: styles.kvLabel }, tr('真实余额')),
              h('span', { 'data-testid': `token-dash-budget-balance-${provider.id}`, style: styles.kvValue }, balance ?? '—')),
            Number.isFinite(allowance) && allowance > 0
              ? h('div', { style: styles.kvRow },
                h('span', { style: styles.kvLabel }, tr('套餐已用')),
                h('span', {
                  'data-testid': `token-dash-budget-allowance-${provider.id}`,
                  style: styles.kvValue,
                }, `${fmtMoney(provider.balance?.used, provider.currency)} / ${fmtMoney(allowance, provider.currency)}`))
              : null,
            Number.isFinite(purchased) && purchased > 0
              ? h('div', { style: styles.kvRow },
                h('span', { style: styles.kvLabel }, tr('购买余额')),
                h('span', {
                  'data-testid': `token-dash-budget-purchased-${provider.id}`,
                  style: styles.kvValue,
                }, fmtMoney(purchased, provider.currency)))
              : null,
            h('div', { style: styles.kvRow },
              h('span', { style: styles.kvLabel }, tr('本月已花')),
              h('span', {
                'data-testid': `token-dash-budget-month-${provider.id}`,
                style: { ...styles.kvValue, display: 'inline-flex', alignItems: 'baseline', gap: 4 },
              },
                fmtMoney(provider.usage?.monthCost, provider.currency),
                provider.currencySource === 'community' && provider.currency === 'CNY'
                  ? h('span', {
                    'data-testid': `token-dash-currency-source-${provider.id}`,
                    title: tr('价格取社区价目表（人民币），与渠道账单可能有差异'),
                    style: { fontSize: 10, color: T.weak },
                  }, tr('按社区表 CNY'))
                  : null)),
            apiCardCaption(provider, { hasBudget, percent, budget }) === ''
              ? null
              : h('div', { style: styles.cardCaption }, apiCardCaption(provider, { hasBudget, percent, budget })))
        }))
    }

    function QuotaCell({ providerId, plan, windowKey }) {
      const percent = plan === undefined ? null : Number(plan.usedPercent)
      const hasValue = Number.isFinite(percent)
      const parts = hasValue ? resetParts(plan.resetAt) : { relative: null, absolute: null }
      const testKey = `${providerId}-${windowKey}`
      // 不传 remaining：「剩余 x%」与环上已用百分比互为补数，可自行推算（与 P2 同口径）
      return h(QuotaGauge, {
        testid: `token-dash-quota-cell-${testKey}`,
        label: windowLabel(windowKey),
        percent,
        state: hasValue ? stateOf(percent, SUB_CRITICAL) : 'empty',
        relative: parts.relative ?? '—',
        absolute: parts.absolute ?? '—',
        relativeTestid: `token-dash-quota-rel-${testKey}`,
        absoluteTestid: `token-dash-quota-abs-${testKey}`,
      })
    }

    const REGION_TEXT = { cn: '中国', global: '海外' }
    const REGION_KEYS = ['cn', 'global']
    /** P3 卡头区域胶囊（v3.25 / Issue #1）：两段单选；无区域能力不渲染，单区另一段置灰。 */
    function RegionChip({ provider, prefs, onSave }) {
      const regions = Array.isArray(provider.regions) ? provider.regions : []
      if (regions.length === 0) return null
      const current = prefs?.providerRegion?.[provider.id] ?? provider.region ?? regions[0]
      const pick = (key) => {
        if (key === current || !regions.includes(key)) return
        void onSave({ providerRegion: { ...(prefs?.providerRegion ?? {}), [provider.id]: key } })
      }
      return h('span', {
        'data-testid': `token-dash-region-${provider.id}`,
        title: tr('切换区域：中国 / 海外'),
        style: styles.regionCapsule,
      }, ...REGION_KEYS.map((key) => {
        const active = key === current
        const disabled = !regions.includes(key)
        return h('button', {
          key,
          type: 'button',
          'data-testid': `token-dash-region-${provider.id}-${key}`,
          'aria-pressed': active ? 'true' : 'false',
          disabled,
          style: active ? styles.regionSegmentActive : disabled ? styles.regionSegmentDisabled : styles.regionSegment,
          onClick: () => pick(key),
        }, tr(REGION_TEXT[key]))
      }))
    }

    /** P3 订阅卡：每 provider 一张，窗口按实际数量一排等分。 */
    function QuotaTable({ providers, prefs, onSave }) {
      return h('div', { 'data-testid': 'token-dash-quota-table', style: styles.quotaCards },
        ...providers.map((provider) => {
          const windows = Array.isArray(provider.windows) ? provider.windows : []
          return h('div', {
            key: provider.id, 'data-testid': `token-dash-quota-row-${provider.id}`, style: styles.quotaCard,
          },
            h('div', { style: styles.apiCardHead },
              h('span', { style: styles.apiCardName, title: provider.name }, provider.name),
              h(RegionChip, { provider, prefs, onSave })),
            windows.length === 0
              ? h('div', { style: styles.empty }, subscriptionEmptyText(provider))
              : h('div', {
                style: { ...styles.quotaWindows, gridTemplateColumns: `repeat(${windows.length}, minmax(0,1fr))` },
              }, windows.map((plan) => h(QuotaCell, {
                key: plan.key, providerId: provider.id, plan, windowKey: plan.key,
              }))),
            Number(provider.usage?.monthEstimate) > 0
              ? h('div', { style: styles.cardCaption },
                `${tr('本月估算')} ${fmtMoney(provider.usage.monthEstimate, provider.currency)}`)
              : null)
        }))
    }

    /** 预算保存后就地重算 budget，避免等下一轮轮询。 */
    function mergeBudgets(summary, prefs) {
      const providers = (summary?.providers ?? []).map((provider) => {
        const entry = prefs?.budgets?.[provider.id]
        if (entry === undefined) return provider
        const amount = Number(entry.amount) || 0
        const used = Number(provider.budget?.used ?? provider.usage?.monthCost ?? 0)
        const percent = amount > 0 ? Math.min(9.99, used / amount) : 0
        const state = amount <= 0 ? 'unset' : percent >= 1 ? 'over' : percent >= 0.8 ? 'warn' : 'ok'
        return {
          ...provider,
          budget: { ...(provider.budget ?? {}), amount, used, remaining: Math.max(0, amount - used), percent, state, currency: provider.currency },
        }
      })
      return { ...summary, providers }
    }

    const openBoardPage = () => {
      try {
        const layout = layoutRef ?? (typeof ctxRef?.get === 'function' ? ctxRef.get('layout') : null)
        if (layout === null || layout === undefined) return
        if (typeof layout.hasMainPanel === 'function' && layout.hasMainPanel(PAGE_ID) !== true) return
        layout.selectPanel?.(PAGE_ID)
      } catch { /* 宿主未注册时保持当前页 */ }
    }

    function BoardEntry() {
      return h('span', {
        'data-testid': 'token-dash-sidebar-entry', 'aria-hidden': true,
        style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16 },
      }, h('svg', {
        width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
        h('path', { d: 'M4 19V9' }), h('path', { d: 'M10 19V5' }), h('path', { d: 'M16 19v-6' }), h('path', { d: 'M2 19h20' })))
    }

    /** P3 整页：自取数 + 两表 + 两格卡与明细 + 底部设置胶囊。 */
    function BoardPage(props) {
      const active = useActiveProvider(props)
      const [summary, setSummary] = useState(null)
      const [usage, setUsage] = useState(null)
      const [prefs, setPrefs] = useState(null)
      const [range, setRange] = useState('all')
      const [metric, setMetric] = useState('tokens')
      const [refreshing, setRefreshing] = useState(false)
      const [error, setError] = useState(false)
      const [usageError, setUsageError] = useState(false)
      const prefsRef = useRef(null)
      prefsRef.current = prefs

      const loadSummary = useCallback(async () => {
        try {
          const data = await getJson(summaryPath(active))
          setSummary(data)
          setError(false)
        } catch {
          setError(true)
          reportClientLog('board', 'fetch.error', { path: 'summary' })
        }
      }, [active])

      const loadPrefs = useCallback(async () => {
        try { const loaded = await getJson('/prefs'); updatePrefsCache = loaded; setPrefs(loaded) } catch { /* keep previous */ }
      }, [])

      const loadUsage = useCallback(async () => {
        try {
          const data = await getJson(`/usage?range=${encodeURIComponent(range)}`)
          setUsage(data)
          setUsageError(false)
        } catch {
          setUsageError(true)
          reportClientLog('board', 'fetch.error', { path: 'usage' })
        }
      }, [range])

      const refresh = useCallback(async () => {
        setRefreshing(true)
        try {
          await Promise.all([loadSummary(), loadPrefs(), loadUsage()])
        } finally {
          setRefreshing(false)
        }
      }, [loadSummary, loadPrefs, loadUsage])

      useEffect(() => { void refresh() }, [refresh])
      // 看板常驻，轮询周期取 min(10s, refreshMs)；费用与明细来自 /usage，必须一起刷
      usePolling(() => { void loadSummary(); void loadUsage() }, { refreshMs: Math.min(10_000, Number(summary?.refreshMs) || 60000) })

      const savePrefs = useCallback(async (patch) => {
        if (prefsRef.current === null) return { ok: false, reason: 'not-ready' }
        try {
          const saved = await putPrefs({ ...prefsRef.current, ...patch })
          prefsRef.current = saved
          updatePrefsCache = saved
          setPrefs(saved)
          setSummary((current) => (current === null ? current : mergeBudgets(current, saved)))
          return { ok: true, prefs: saved }
        } catch (error) {
          return { ok: false, reason: error.message }
        }
      }, [])

      const refreshSubs = useCallback(async () => {
        try { await fetch(`${API}/providers/refresh`, { method: 'POST', headers: { accept: 'application/json' } }) } catch { /* ignore */ }
        await refresh()
      }, [refresh])

      const providers = summary?.providers ?? []
      const api = providers.filter((provider) => provider.kind === 'api')
      const subscriptions = providers.filter((provider) => provider.kind === 'subscription')
      const models = Array.isArray(usage?.models) ? usage.models : []
      const updated = fmtClock(summary?.updatedAt)
      const degraded = summary?.providersDegraded === true
      // 无数据时只给一行加载提示，避免重挂载后长时间空白（REQ-07）
      if (summary === null) {
        return h('div', { 'data-testid': 'token-dash-board-loading', style: styles.empty }, tr('数据加载中'))
      }
      const emptyAll = summary !== null && api.length === 0 && subscriptions.length === 0
      // 空态快照：确认「空白」到底是走了空态分支还是渲染异常
      if (api.length + subscriptions.length === 0) {
        reportClientLog('board', 'render.empty', {
          api: api.length, subscriptions: subscriptions.length,
          degraded, emptyAll, hasSummary: summary !== null,
        })
      }

      return h(BoardBoundary, null, h('div', { 'data-testid': 'token-dash-board-scroll', style: styles.boardScroll },
        h('div', { 'data-testid': 'token-dash-board', style: styles.board },
        h('style', null, TD_CSS),
        h('div', { style: styles.boardHead },
          h('div', { style: styles.boardTitleRow },
            h('div', { style: styles.boardTitle }, tr('Token 看板')),
            h('div', { style: styles.boardMeta },
              `${tr('数据来自本机会话记录')}${updated === null ? '' : ` · ${tr('更新于 {time}', { time: updated })}`}`)),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('a', {
              href: REPO_URL, target: '_blank', rel: 'noopener',
              'data-testid': 'token-dash-repo', title: tr('查看仓库'), style: styles.boardAction,
            }, '★'),
            h('button', {
              type: 'button', 'data-testid': 'token-dash-board-head-refresh',
              'aria-label': tr('刷新'), title: tr('刷新'), disabled: refreshing,
              style: { ...styles.boardAction, cursor: refreshing ? 'default' : 'pointer', opacity: refreshing ? 0.6 : 1 },
              onClick: () => { void refresh() },
            }, h(Icon, { name: refreshing ? 'loader' : 'refresh', size: 13 })))),
        error ? h('div', { style: styles.errorStrip, role: 'alert' },
          h('span', null, tr('刷新失败，保留上次数据')),
          h('button', { type: 'button', style: styles.button, onClick: () => { void refresh() } }, tr('重试'))) : null,
        api.length > 0 ? h('section', { style: styles.boardSection },
          h('div', { style: styles.boardSectionHead }, h('b', { style: styles.sectionTitle }, tr('API 用量（按供应商）'))),
          h(BudgetTable, { providers: api, prefs, onSave: savePrefs })) : null,
        subscriptions.length > 0 ? h('section', { style: styles.boardSection },
          h('div', { style: styles.boardSectionHead },
            h('b', { style: styles.sectionTitle }, tr('订阅套餐（按供应商）')),
            h(IconButton, {
              label: tr('重新检测订阅配额'), testid: 'token-dash-board-rescan',
              disabled: refreshing, onClick: () => { void refreshSubs() },
            }, h(Icon, { name: refreshing ? 'loader' : 'refresh', size: 13 }))),
          h(QuotaTable, { providers: subscriptions, prefs, onSave: savePrefs })) : null,
        emptyAll ? h('div', { 'data-testid': 'token-dash-board-empty', style: styles.cardBox },
          h('div', { style: styles.empty }, degraded ? tr('供应商探测失败') : tr('未检测到已配置供应商')),
          degraded ? h('button', { type: 'button', style: styles.button, onClick: () => { void refresh() } }, tr('重试')) : null) : null,
        h('section', { style: styles.boardSection },
          h('div', { style: styles.boardSectionHead }, h('b', { style: styles.sectionTitle }, tr('范围与明细'))),
          h('div', { style: styles.rangeBox },
            h('div', { style: styles.rangeHead },
              h('div', { style: { width: 'max-content', maxWidth: '100%', flex: '0 0 auto', minWidth: 0 } }, h(Segmented, {
                value: range, onChange: setRange, label: tr('时间范围'), fit: true,
                options: RANGES.map(([value, label]) => ({ value, label: tr(label) })),
              })),
              h('span', { style: styles.rangeMeta },
                `${tr('共 {n} 个模型', { n: models.length })}${updated === null ? '' : ` · ${tr('更新于 {time}', { time: updated })}`}`)),
            usageError ? h('div', { style: styles.errorStrip, role: 'alert' },
              h('span', null, tr('范围数据加载失败')),
              h('button', { type: 'button', style: styles.button, onClick: () => { void loadUsage() } }, tr('重试'))) : null,
            h(RangeCards, { usage, metric, onMetricChange: setMetric }),
            h(TrendChart, { series: usage?.series, metric, grain: usage?.grain, onMetricChange: setMetric }),
            // 明细表独立分区标题：柱状图与表格之间需要视觉断点，否则只有一条 1px 线难以区分
            h('div', { style: styles.detailHead },
              h('b', { 'data-testid': 'token-dash-detail-title', style: styles.sectionTitle }, tr('模型明细')),
              h('span', { style: styles.detailHint }, tr('范围按当前时间范围统计'))),
            h('div', { style: styles.detailWrap }, h(DetailTable, {
              rows: models,
              providerNames: Object.fromEntries(providers.map((provider) => [provider.id, provider.name])),
            })))),
        h('section', { style: styles.boardSection },
          h('div', { style: styles.boardSectionHead },
            h('div', { style: styles.settingsHead },
              h('b', {
                'data-testid': 'token-dash-settings-title',
                style: styles.sectionTitle,
              }, tr('设置与数据管理')),
              h('span', {
                'data-testid': 'token-dash-settings-locale-hint',
                style: styles.settingsHint,
              }, tr('语言跟随DSH设置；当前仅中文/English，其他语言回退英文')))),
          h('div', { 'data-testid': 'token-dash-settings-capsule', style: styles.capsule },
            h(SettingsRows, { summary, prefs, onSave: savePrefs, onRefresh: refresh, onRefreshSubs: refreshSubs }))))))
    }

    return {
      name: PKG,
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        if (ctx.locale !== undefined) {
          localeService = ctx.locale
          try {
            ctx.effect?.(() => ctx.locale.register('token-dash', MESSAGES), 'locale:dictionaries')
            activeTranslate = ctx.locale.bind('token-dash')
          } catch { /* keep built-in zh fallback */ }
        }
        if (!autoUpdateChecked) {
          autoUpdateChecked = true
          ctx.effect?.(() => {
            // 启动补检：UI 稳定 30s 后检测；距上次检测不足 1h 则跳过，
            // 避免一天重启多次就反复请求 registry。
            let timer = null
            let interval = null
            let cancelled = false
            const lastAt = readStoredTs
            // 周期检测与「恢复可见补检」共用同一个到期判定，避免两处各判一次导致连发
            const isDue = () => Date.now() - lastAt() >= UPDATE_INTERVAL_MS
            const runAuto = (source) => {
              if (cancelled) return
              logUpdateSchedule(source, { elapsed: Date.now() - lastAt() })
              void checkForUpdate({ manual: false })
            }
            logUpdateSchedule('armed', {
              delay: updateStartupDelay(), lastAt: lastAt(), interval: UPDATE_INTERVAL_MS,
              hasLocalStorage: typeof globalThis.localStorage !== 'undefined',
            })
            timer = setTimeout(() => {
              timer = null
              // 启动检测无条件执行：用户要求「每次启动都检查」，不看缓存也不看上次检测时间
              runAuto('startup.run')
              interval = setInterval(() => {
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
                if (!isDue()) return
                runAuto('interval.run')
              }, UPDATE_INTERVAL_MS)
            }, updateStartupDelay())

            const onVisible = () => {
              if (typeof document === 'undefined' || document.visibilityState !== 'visible') return
              if (!isDue()) return
              runAuto('visible.run')
            }
            if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', onVisible)
            return () => {
              cancelled = true
              if (timer !== null) clearTimeout(timer)
              if (interval !== null) clearInterval(interval)
              if (typeof document !== 'undefined') document.removeEventListener?.('visibilitychange', onVisible)
            }
          }, 'update:startup')
        }
        ctxRef = typeof ctx === 'object' ? ctx : null
        try {
          layoutRef = typeof ctx.get === 'function' ? ctx.get('layout') ?? null : ctx.layout ?? null
        } catch {
          layoutRef = null
        }
        const slots = typeof ctx.get === 'function' ? ctx.get('slots') : ctx.slots
        if (slots === undefined || typeof slots.inject !== 'function') return
        const reportMount = (slot) => {
          try {
            void fetch(`${API}/log`, {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ module: 'slot', event: 'mount.ok', meta: { slot } }),
            }).catch(() => {})
          } catch { /* ignore */ }
        }
        slots.inject('conversation.composer.dock', () => {
          reportMount('conversation.composer.dock')
          return slots.register({ name: 'conversation.composer.dock', id: 'token-dash-input', order: 10 }, LocaleRoot)
        })
        slots.inject('main', () => {
          reportMount('main')
          return slots.register({ name: 'main', key: PAGE_ID, label: tr('Token 看板') }, BoardPage)
        })
        slots.inject('sidebar.panellist', () => {
          reportMount('sidebar.panellist')
          return slots.register({ name: 'sidebar.panellist', id: PAGE_ID, order: 6, label: tr('Token 看板') }, BoardEntry)
        })
      },
    }
  },
})