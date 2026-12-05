# Changelog / 更新日志

本文件记录每个版本的**新增**与**修改**，中英双语。格式参考 [Keep a Changelog](https://keepachangelog.com/)。

This file records the **new features** and **changes** of each release in Chinese and English. Format follows [Keep a Changelog](https://keepachangelog.com/).

## [2.6.1] - 2026-12-06

### 中文

#### 新增

- 价目表支持离线使用：成功拉取过的社区价目表与美元价目表会保存在本地，下次启动即使没有网络，也继续用上一次成功的那份估算，不会一夜之间全变成「未定价」。只有全新安装且首次启动就断网时，才退回内置目录。

#### 修改

- 订阅估算不再把人民币价目按美元显示：美元结算的订阅（OpenCode Go，以及 GLM / Kimi 的海外区）在缺少同币种价目时，明细费用列显示「未定价」，四格总费用与趋势的美元柱不再把人民币数值当成美元汇总，订阅卡的「本月估算」也不再出现。配置了美元单价（`priceOverrides`）或命中美元价目时照旧显示美元估算。
- 人民币结算的供应商在社区价目表里查不到某个模型时，可以直接使用美元价目表定价，OpenCode Go / MiniMax 这类以美元结算的订阅因此能正常显示美元估算，而不是一直「未定价」。
- 界面不再出现「人民币金额配 $ 符号」的混合读数：同一张卡、同一行明细的金额与币种保持一致。
- 设置区「价格表」行会标明当前用的是哪一份：正常联网时不显示额外标注，离线时显示「离线缓存」与拉取时间，退回内置目录时显示「内置目录」。

### English

#### Added

- Offline catalogs: the community price table and the USD (router) price table are now cached locally after a successful fetch, so the next start-up keeps estimating with the last good copy even without a network. Only a brand-new install whose very first start is offline falls back to the built-in catalog.

#### Changes

- Subscription estimates no longer show CNY price-table numbers under a dollar sign: dollar-billed subscriptions (OpenCode Go, plus the global region of GLM / Kimi) show "Unpriced" in the detail table when no same-currency price exists, the total-cost cell and the trend's USD bars no longer sum CNY numbers as USD, and the subscription card no longer prints "Est. this month". USD estimates still appear when a USD price (catalog hit or `priceOverrides`) is available.
- When a CNY-billed provider has no entry in the community table, the USD price table is now used directly, so dollar-billed subscriptions such as OpenCode Go and MiniMax show dollar estimates instead of staying "Unpriced".
- No more mixed readings where a CNY amount carries a `$` sign: amounts and currencies now agree within the same card and row.
- The price-table line in Settings now says which copy is in use: nothing extra when online, "Offline cache" plus the fetch time when the network is down, and "Built-in catalog" when it fell back to the bundled data.

## [2.6.0] - 2026-12-05

### 中文

#### 新增

**MiniMax 订阅配额（Token Plan / M Plan）**

- 订阅卡显示 5 小时与周窗口；只需填 Key，插件自动识别国内站 / 国际站并使用对应币种，没有可计窗口的存量套餐显示「不限量」。
- 国内与国际两个 Key 都配置时，卡顶区域控件可切换显示哪个区域；只有一把 Key 时另一区置灰。
- 按量 Key（`sk-api-` 开头）自动查询账户余额；供应商从 8 家增加到 9 家，订阅账号用量按订阅口径记账、不计入 API 费用。

**供应商区域切换（GLM / Kimi / Qwen）**

- 卡片顶部新增「中国 / 海外」区域切换：默认区由 Key 名决定（`ZAI_CODING_CN_API_KEY` → 中国、`ZAI_API_KEY` → 海外、`DASHSCOPE_INTL_API_KEY` → 海外），选择写入本地设置、重启保持、切换后立即重查。
- GLM 支持按宿主 `zai-coding-cn` 槽位保存的 `ZAI_CODING_CN_API_KEY`；此前用该名字保存的 Key 不会被识别。
- Qwen 首次显示区域切换；按量卡与订阅卡共用同一个控件，没有区域能力的卡片不出现。

#### 修改

- 区域决定币种口径：切换后预算、已用、明细与四格合计只统计当前区域币种的行；另一币种的历史行仍在本地账本里，切回即恢复显示。看板卡片右上角也不再重复标注「[ 订阅 ]」「[ API 用量 ]」。
- GLM 国内主域改为 `open.bigmodel.cn`，`bigmodel.cn` 作为同区备域；查询失败不再笼统归为「解析失败」，Key / 区域不匹配与响应结构变化分开记录。
- Kimi Coding 配额请求缺少官方 CLI 身份头会返回 404；现携带身份头并按 snake_case / camelCase 双命名解析，5 小时 / 周 / 月窗口恢复显示，重置时间兼容 ISO 字符串。
- 「费用」趋势同时含人民币与美元时，虚线、圆点与浮层跟随鼠标所指的那根柱（柱间 gap、短柱上方、零高柱列同样按最近柱命中），不再固定停在日期槽中心。
- P2 订阅浮层的窗口行到范围选择、范围选择到表格统一为 8 / 12 的间距节奏，去掉窗口行贴顶与下方历史空白。

### English

#### Added

**MiniMax subscription quota (Token Plan / M Plan)**

- Subscription cards show 5-hour and weekly windows; a key alone is enough, the plugin detects the China or global site and uses the matching currency, and legacy plans with no measurable window show Unlimited.
- When both regional keys are configured, the region control on the card switches which site is shown; with a single key the other segment is greyed out.
- Pay-as-you-go keys (`sk-api-`) query the account balance automatically; supported providers increased from 8 to 9, and subscription usage is billed as subscription instead of API cost.

**Provider region switch (GLM / Kimi / Qwen)**

- Cards now carry a China / global region switch: the default comes from the key name (`ZAI_CODING_CN_API_KEY` → China, `ZAI_API_KEY` → global, `DASHSCOPE_INTL_API_KEY` → global), the choice is stored in local settings, survives restarts and refreshes immediately.
- GLM now reads `ZAI_CODING_CN_API_KEY`, the credential name DSH uses for its `zai-coding-cn` provider.
- Qwen shows the region switch for the first time; API cards and subscription cards share the same control, and cards without region support do not show it.

#### Changes

- The region decides the money basis: after switching, budgets, used amounts, the detail table and the four summary cells count only rows in that currency; history in the other currency stays in the local ledger and comes back when you switch back. Card headers no longer repeat the subscription / API usage labels.
- GLM's China primary host is now `open.bigmodel.cn`, with `bigmodel.cn` kept as a same-region fallback; failures no longer collapse into a parse error, auth / region mismatch is recorded separately from response structure changes.
- Kimi Coding quota requests lacked the official CLI user-agent and could return 404; they now send it and accept both snake_case and camelCase field names, so 5-hour, weekly and monthly windows render again and reset times may be ISO strings.
- When the cost trend contains both CNY and USD, the guide line, dot and tooltip follow the bar under the pointer (including the gap between bars, above a short bar, and zero-height columns) instead of snapping to the category center.
- In the P2 subscription panel, spacing from the window row to the range control and from the range control to the table now follows the same 8 / 12 rhythm, removing the legacy blank below the windows.

## [2.5.1] - 2026-11-30

### 中文

#### 修改

**订阅卡片的「本月估算」恢复显示**

- 订阅供应商卡片重新显示「本月估算」金额；此前该行始终不出现，和模型明细里的估算值对不上。
- 卡片估算与模型明细、趋势统一口径：按当日目录价折算、缺价行不计入，OpenCode Go 卡片的估算合计与明细表逐位一致。

**切换模型后的用量归属更稳**

- 会话内切换模型后，缺少来源信息的用量按「最近一次请求头 → 最近的模型选择」两级信号归属，不再只认请求头。
- 归属走回退时写入诊断记录，启动回填同时汇总回退次数，便于排查不同模型之间是否串行。

### English

#### Changes

**Subscription card estimate restored**

- Subscription cards show the "estimated this month" amount again; the line used to disappear entirely and disagreed with the per-model estimates.
- The card now uses the same basis as the details table and trend: daily catalog prices, unpriced rows excluded, so the OpenCode Go card total matches the details table to the cent.

**More reliable usage attribution after switching models**

- When models are switched inside a session, usage without a source falls back from the latest request header to the latest model selection instead of relying on a single signal.
- Fallback attribution is recorded in diagnostics and startup backfill reports the count, making it easy to check whether usage ever mixes between models.

## [2.5.0] - 2026-11-24

### 中文

#### 新增

**供应商切换即时生效**

- 切换供应商后 P1 / P2 立即按当前选择重绘，不再等下一次消息记账；同为 API 形态的两家之间互切（如 DeepSeek 官方与第三方中转）效果相同。
- 选卡直接采用服务端归一化后的当前供应商，前端不再自行比对名称，宿主上报名与内部标识不一致时也能正确识别。
- 探测失败时保留上一次结果并标记「数据待更新」，余额卡片不再突然消失。

**更稳的加载与刷新**

- 打开面板或切换时间范围先显示已有数据、再静默更新，不再长时间停在「加载中」；P2 用量明细在面板展开期间自动刷新。
- 单次供应商探测最长 5 秒，超时按失败处理并继续；看板收起时刷新间隔收紧，重复的时间范围请求复用已有结果。

**排障信息更完整**

- 诊断日志补充前端上报的供应商与实际选中的供应商，并新增慢探测归因（最慢的供应商）、探测模式与用量缓存命中标记。

#### 修改

**P1 / P2 对齐修正**

- 底栏 Pill 字号统一为 12px：预算百分比、今日花费、余额、周期标签与分隔符不再大出一档，文字落在同一条基线上，高度回到设计值 24px。
- 订阅窗口抽为统一控件：周期标签、圆环与百分比对齐到同一条视觉中线，倒计时不再随标签长短偏移；P1 分隔符改用位置更居中的中点符号，窗口间距收紧成一整体。
- 当前模型浮层主区改为左中右三栏：环与百分比贴左、已用 / 预算居中、真实余额贴右。
- 用量表表头分隔线与数据行分隔线等长对齐，不再右端提前收尾。

**失败态收敛**

- 加载失败时刷新按钮变为红色「重试」，表体清空不留旧数字，也不再额外弹出错误提示；移除「当前模型」浮层右上角无实际作用的提示按钮。

### English

#### Added

**Provider switches take effect immediately**

- After switching providers, P1 / P2 redraw for the current selection right away instead of waiting for the next recorded message; the same holds when switching between two API-form providers (for example the DeepSeek official API and a third-party relay).
- Cards render the provider normalized by the host rather than comparing names on the client, so hosts whose reported name differs from the internal identifier resolve correctly.
- A failed probe keeps the previous result marked as outdated, so balance cards no longer disappear abruptly.

**Steadier loading and refresh**

- Opening the panel or changing the time range shows existing data first and updates silently, instead of sitting on a loading state; P2 usage details refresh automatically while the panel is open.
- A single provider probe is capped at 5 seconds and treated as a failure afterwards; the collapsed dashboard refreshes more often, and repeated time-range requests reuse existing results.

**Better troubleshooting data**

- Diagnostics now record both the reported and the resolved provider, plus slow-probe attribution (slowest provider), probe mode and usage-cache hit markers.

#### Changes

**P1 / P2 alignment**

- The composer pill uses a single 12px size throughout: budget percentage, today's spend, balance, window labels and separator no longer render one step larger, all text shares one baseline, and the height returns to the designed 24px.
- Subscription windows share one unified control: period labels, rings and percentages align on one visual centre and the countdown no longer shifts with label length; P1 separators use a more optically centered middle dot and the windows read as one group.
- The current-model panel main area uses three aligned columns: ring and percentage left, used/budget centred, real balance right.
- The usage table header divider now matches the row dividers instead of stopping short on the right.

**Failure states tightened**

- On failure the refresh button becomes a red Retry button, the table clears instead of showing stale numbers, and no error strip is inserted; the non-functional info button was removed from the current-model panel.

## [2.4.0] - 2026-11-20

### 中文

#### 新增

**订阅用量的估算 API 价格**

- 模型明细里订阅制供应商的行，会在费用列给出「这些 token 若按 API 单价计大约多少钱」，例如 `≈¥12.40`；订阅本身不按 token 计费，所以这是参考值。
- 目录里查不到价格的模型显示「未定价」，历史数据没有估算值时仍显示 `—`。
- 订阅卡底部在有估算时显示「本月估算」，一眼看出这家订阅这个月大约用掉多少。

**成本趋势支持两种币种**

- 「费用」指标在多币种下以前整块不可用，现在两种币种会并排画两根柱：人民币走左轴、美元走右轴，各自按自身最大值缩放，标题行给出色块图例。
- 左右轴使用同一套刻度算法，只是货币符号不同；超过两种币种仍提示不可用（三轴无法阅读）。

#### 修改

**OpenCode Go 配额恢复正常**

- 只要配好 `OPENCODE_API_KEY`（与模型路由同名），订阅卡就能直接显示窗口，不必另存一份 `OPENCODE_GO_API_KEY`；旧名字仍可用。
- 5 小时窗口此前一直缺失（接口字段改名），现在 5h / 周 / 月三窗齐全。

**卡片与费用口径整理**

- 卡片底部不再显示「normal · 26.2%」与「3 窗」这类状态文字；余额周期、限流中、渠道用量与本月估算保留，都没有时整行不出现。
- 订阅卡不再在只有一家时铺满整行；家数变多按行换行，7–8 家也不会横向滚动。
- 明细表费用列统一以 `≈` 标注为本地估算，去掉了「预估」前缀。
- 四格「总费用」并入订阅估算，副行写明「{n} 个币种 · 含估算」；它只是口径提示，金额本身不再加 `≈`。
- 带上周期 / 限流 / 渠道用量的长说明行会换行，不再把卡片内容顶出看板。

**更可用的加载与排障**

- 数据未就绪时显示「数据加载中」，不再是一块空白；请求 10 秒未返回转为可重试的失败态。
- 看板渲染异常时显示「数据渲染失败 + 重试」，并把错误写入本机日志。
- 缺凭据时日志会写明查找过的凭据名，且不再每轮探测刷屏。
- 日志保留收紧为 14 天 / 20MB / 单文件 2MB 两份，启动时清理旧目录；清理动作每次留痕。

**本地构建不再误报更新**

- 与 npm 同版本号的本地包不再提示「可更新」，避免点一下就用正式版覆盖本地的新代码；真正发布新版本时照常提示。

### English

#### Added

**Estimated API price for subscription usage**

- Subscription rows in the model breakdown now show what those tokens would cost at API rates, e.g. `≈¥12.40`; subscriptions are not billed per token, so this is a reference value.
- Models without a catalog price read “not priced”; rows recorded before this feature still show `—`.
- Subscription cards show “Est. this month” when an estimate exists.

**Cost trend handles two currencies**

- The cost metric used to be unavailable with multiple currencies; it now draws two bars per day — CNY on the left axis, USD on the right, each scaled to its own maximum, with a colour legend in the header.
- Both axes share one tick algorithm, differing only in the currency symbol; more than two currencies still reports unavailable, since three axes cannot be read.

#### Changes

**OpenCode Go quota works again**

- A single `OPENCODE_API_KEY` — the same name the model route uses — is enough; no second `OPENCODE_GO_API_KEY` entry is required, and the old name still works.
- The 5-hour window is back after the endpoint renamed its field, so 5h / weekly / monthly all appear.

**Cards and cost reporting tidied up**

- Cards no longer print status lines such as `normal · 26.2%` or a window count; billing cycle, rate limiting, channel usage and the monthly estimate stay, and the line disappears when empty.
- Subscription cards no longer stretch to the full row with a single provider, and wrap onto new rows as providers grow — seven or eight still fit without horizontal scrolling.
- The cost column marks every amount as a local estimate with `≈`; the “Est.” prefix is gone.
- The total-cost tile includes subscription estimates, captioned “{n} currencies · incl. estimates”; the caption carries the meaning, so amounts no longer carry `≈` themselves.
- Long caption lines wrap instead of pushing card content outside the dashboard.

**Better loading and troubleshooting**

- A pending first response shows “Loading data” instead of a blank area; requests that take over 10 seconds become a retryable failure.
- A render failure shows “Render failed” with a retry button and records the error to the local log.
- Missing credentials now name the references that were looked for, and no longer flood the log on every probe.
- Log retention is capped at 14 days / 20 MB / 2 MB per file kept twice, with startup pruning that is always recorded.

**Local builds no longer offer a misleading update**

- A local build with the same base version as npm is no longer prompted for update, which would have replaced newer code with the released build; genuinely newer releases still prompt.

## [2.3.1] - 2026-11-19

### 中文

#### 修改

**趋势图恢复纵坐标，并移到图表外侧**

- 整页看板的「使用趋势」区块重新显示纵坐标（此前因改造误删，柱区左侧长期空出一块留白）。
- 刻度从柱状图内部移到图外侧独立一列：刻度与柱体不再挤在同一区域，读数更清楚。
- 刻度宽度按最长文字自适应，不再固定 34px，`1.6千万` 这类长数字不会被挤断。
- 恢复上 / 中 / 下三条横向网格线，与刻度对齐。

**命中率刻度取值修正**

- 命中率轴顶部固定为 100%，不再显示 99.6% 这类因取数据最高值而来的零碎数字。
- 单个 0% 的日期不再把整条命中率轴拉回 0，中间刻度不会再出现 49.8% 这种没有参考价值的值。

**模型明细表加分区标题**

- 柱状图与明细表之间新增「模型明细」区块标题（含范围说明），两块的边界一眼可辨，不再是只有一条细线。

**市场信息与产品能力对齐**

- 插件描述补全订阅配额范围：GLM / Kimi / OpenCode Go / Command Code 共四家，此前的描述只提到两家。
- 修正趋势图为空时英文界面会显示中文提示的问题。

### English

#### Changes

**Trend chart regains its vertical axis, now outside the plot**

- The dashboard trend chart shows vertical axis labels again; a rework had dropped the rendering and left an empty gutter beside the bars.
- Labels moved out of the bar area into their own column, so ticks and bars no longer compete for the same space.
- Axis width adapts to the longest label instead of a fixed 34px, so values such as `1.6千萬` are never clipped.
- Restored the three horizontal grid lines, aligned with the ticks.

**Hit-rate ticks corrected**

- The hit-rate axis is pinned to 100% at the top instead of showing incidental values like 99.6% taken from the data maximum.
- A single 0% day no longer drags the whole axis back to zero, so the midpoint stops landing on meaningless values such as 49.8%.

**Model breakdown gets its own heading**

- Added a "Model breakdown" section heading (with a range note) between the chart and the table, so the boundary between them is obvious instead of a single hairline.

**Market listing brought in line with the product**

- The plugin description now names all four subscription-quota providers (GLM / Kimi / OpenCode Go / Command Code); it previously mentioned only two.
- Fixed the trend chart's empty state showing a Chinese label in the English UI.
## [2.3.0] - 2026-11-16

### 中文

#### 新增

**自动更新检测**

- 每次启动 DSH 都会检查一次新版本，运行期间每 4 小时再检查一次，不再需要手动点。
- 发现新版本时，更新按钮会整体高亮并直接显示版本号，一眼就能看到要升到哪个版本。
- 点击按钮即开始下载安装，无需二次确认；安装的正是按钮上显示的那个版本。
- 更新结果（已更新、检查失败）会被读屏软件播报，此前更新状态对读屏用户完全不可见。

**后台检查失败提示**

- 后台检查出错时会在按钮旁显示「更新检查失败」，5 秒后自动消失，不影响当前操作。
- 检查失败的原因会写进日志，排查时能看到具体是哪一步出的问题。

**趋势柱悬停指示线**

- 鼠标移到趋势柱上会显示一条垂直虚线，标出当前指向的是哪一天。
- 对应的数值提示跟随鼠标立即出现，取代原先需要等待约一秒的浏览器默认提示。

#### 修改

- 更新失败时会显示具体原因（版本号不合法 / 该版本未发布 / 版本未变化 / 找不到 dsh 命令），不再只显示笼统的未知错误。
- P3 范围摘要的四张卡片顺序调整为「真实 Tokens → 总费用 → 缓存命中率 → 总请求数」，与趋势图右侧的指标切换按钮保持一致。
- 趋势图的指标切换按钮顺序同步调整，与四张卡片的顺序对齐。

### English

#### Added

**Automatic update checks**

- A new version check now runs on every DSH start and again every 4 hours while running, so no manual click is needed.
- When a new version exists, the update button highlights itself and shows the version number, so the target version is visible at a glance.
- Clicking the button starts the download and install right away with no second confirmation, and installs exactly the version shown.
- Update results (updated, check failed) are now announced by screen readers; previously update status was invisible to them.

**Feedback when a background check fails**

- A failed background check now shows "Update check failed" next to the button and clears after five seconds without interrupting your work.
- The failure reason is written to the log, so troubleshooting shows which step went wrong.

**Hover guide line on trend bars**

- Hovering a trend bar now draws a vertical dashed line marking which day is being pointed at.
- The matching value tooltip follows the cursor and appears immediately, replacing the browser's default tooltip that took about a second.

#### Changes

- Failed updates now show a concrete reason (invalid version, not published, version unchanged, dsh command not found) instead of a generic unknown error.
- The four P3 range summary cells now read real tokens, total cost, cache hit rate and total requests, matching the metric switcher on the right of the trend chart.
- The trend chart's metric switcher order was adjusted to line up with the four summary cells.

## [2.2.0] - 2026-11-16

### 中文

#### 新增

- 整页看板新增**用量趋势柱状图**：按天展示所选时间段的用量走势，可在「真实 Tokens / 请求 / 费用 / 缓存命中率」四项之间切换，悬停显示当天精确数值。
- 范围摘要由两格扩展为**四格**：总费用、真实 Tokens、总请求数、缓存命中率四张卡片一屏看全，点击卡片即可切换下方趋势图指标。
- 长跨度自动换粒度：范围内超过 60 天时趋势图按月汇总，柱子不会挤成一条线。

#### 修改

- 「全部」范围的趋势图刻度随语言切换：中文显示「万 / 亿」，英文显示 K / M / B。
- 多币种时「费用」指标会提示不可用并引导切换其他指标，不再显示混合币种的柱子。

### English

#### Added

- Usage trend bars on the full dashboard: daily totals for the selected range, switchable between real tokens, requests, cost and cache hit rate, with exact values on hover.
- The range summary now has four cells: total cost, real tokens, total requests and cache hit rate. Clicking a cell switches the metric below.
- Long ranges switch to monthly buckets automatically once they exceed 60 days, so bars never collapse into a line.

#### Changes

- Trend axis units follow the language: 万 / 亿 in Chinese, K / M / B in English.
- With multiple currencies the cost metric is disabled with a hint instead of drawing a mixed-currency chart.

## [2.1.0] - 2026-11-10

### 中文

#### 新增

- 支持 Ollama：显示套餐剩余 + 购买余额、套餐已用、额度周期与渠道 30 天用量；限流时保留上次数值并提示「限流中」。
- 支持第三方 API：自建、中转、本地模型等任意供应商都能记录并估算费用；没有价目的模型会标「未定价」，不会静默按 0 元计算。

#### 修改

- 币种不再混用：美元结算的供应商遇到人民币价目表时显示「未定价」并说明原因，不再把人民币数字当成美元；OpenRouter 与 Qwen 国际站一起修正，历史金额按新规则重算一次。
- 刷新更快：展开面板立即刷新，面板与整页看板每 10 秒更新，费用与模型明细同步。

### English

#### Added

- Ollama: plan + purchased credits, plan usage, cycle and 30-day channel usage; when rate limited the last values stay with a "Rate limited" note.
- Third-party APIs: self-hosted, relay and local providers are recorded and priced; models without a price are marked "Unpriced" instead of silently counting as zero.

#### Changes

- No more mixed currencies: a USD provider matched only by the CNY table shows "Unpriced" with a reason instead of showing CNY numbers as USD. OpenRouter and Qwen international keys are fixed too, and historical amounts are recalculated once.
- Faster refresh: the panel refreshes when opened, and the panel plus the dashboard poll every 10s so cost and model details update together.

## [2.0.2] - 2026-11-06

### 中文

#### 修改

- P3「时间范围」由固定 300px 改为按内容自适应，英文 `Last 7 days` / `Last 30 days` 不再换行。
- provider 模式标签由「按量 API / Pay-as-you-go」改为「API 用量 / API usage」，P3 区块标题同步。
- 补齐英文界面缺失的 5 个词条；英文 README 使用英文界面截图。

### English

#### Changes

- The P3 time-range control now sizes to its content instead of a fixed 300px, so `Last 7 days` / `Last 30 days` no longer wrap.
- Provider mode labels are now “API 用量 / API usage” instead of “按量 API / Pay-as-you-go”; the P3 section title was updated to match.
- Added five missing English UI strings; README.en now uses English screenshots.

## [2.0.1] - 2026-11-05

### 中文

#### 修改

- P3 设置标题右侧新增语言支持说明：语言跟随 DSH，当前仅中文 / English，其他语言回退英文。
- provider 显示名统一英文：`Zhipu AI`、`Qwen`；provider ID、模型 ID、币种与模型映射不变。
- README / UI 文档补充当前语言覆盖范围与英文回退说明。

### English

#### Changes

- Added a language note beside the P3 settings title: the language follows DSH; only Chinese / English are available, and other languages fall back to English.
- Unified provider display names to English: `Zhipu AI` and `Qwen`. Provider IDs, model IDs, currencies, and model mappings are unchanged.
- README and UI documentation now describe the current language coverage and English fallback.

## [2.0.0] - 2026-11-05

### 中文

#### 新增

- 全量看板升级为 7 家供应商卡片：DeepSeek、GLM、Kimi、OpenRouter、Qwen、OpenCode Go、Command Code；按量与订阅分开展示，订阅窗口支持 5h / 周 / 月。
- 接入 OpenCode Go 与 Command Code：订阅配额、余额 / credits 与窗口倒计时；Command Code 支持 `orgId` 预检。
- 新增「Token 看板」整页：侧栏入口或浮层「全量看板」进入，包含供应商卡片、摘要带、8 列模型明细与设置胶囊。
- 看板页头新增「★ / ⟳」入口；明细模型列追加供应商后缀，模型名过长时省略。
- 日志体系升级：JSONL 每行带 `[TD:<module>]` 前缀，新增供应商失败、路由拒绝与缓存状态事件，日志头动态记录 DSH 版本。

#### 修改

- P2 固定 380：摘要改为单行三组（环 / 已用·预算 / 真实余额），移除「本月已花」；真实余额右对齐到面板右缘，范围条撑满，订阅窗口固定三槽位（两窗占前两槽），模型列上限 150。
- P3 定稿：页头只留两枚 44×26 蓝色按钮；设置胶囊移除「立即刷新」，刷新间隔左对齐、账户余额右对齐；页面自持滚动，滚动条贴窗口右缘。
- P3 明细模型列上限 240，7 个数值列等宽，字号 13；除模型列外全部右对齐，长模型名不再挤压数字。
- P2 / P3 间距统一到 4 / 8 / 12 / 16 / 24 / 32：卡片与底框 padding 16、区块间距 24、卡片间距 12、胶囊底部留白 32。
- P1 的预算与订阅窗口改用内联环；浮层不再承载设置项，设置集中到整页底部胶囊。
- 供应商取数改为按源表迭代：每源成功缓存 60s / 失败 10s + 并发合并；订阅重查覆盖 GLM、Kimi、OpenCode Go、Command Code。
- 7 家 provider registry 与价格链接同步；非回环请求走安全门；错误分类补 `upstream` 标记。
- P1 在输入框底栏内右移（`composer.dock` 的 Pill 根节点 `order:10`），并移除 hero 槽位注入，官方 Agent 模式按钮恢复。
- P2 摘要「真实余额」跨第 3–4 列并右对齐到面板右缘，前三组位置不变。
- P3 设置区新增画框外「设置与数据管理」区块标题（13px / 600），胶囊内三行功能不变。

### English

#### Added

- The full dashboard now shows seven provider cards: DeepSeek, GLM, Kimi, OpenRouter, Qwen, OpenCode Go, and Command Code. API usage and subscription cards are separated; subscription windows support 5h / weekly / monthly.
- Added OpenCode Go and Command Code: subscription quotas, balance / credits, and window countdowns; Command Code supports an `orgId` preflight check.
- Added the full “Token dashboard” page, reachable from the sidebar or the “Full dashboard” action in the panel; it includes provider cards, a summary strip, an eight-column model table, and a settings capsule.
- Added “★ / ⟳” actions to the dashboard header; model rows now include a provider suffix, and long model names are truncated.
- Upgraded logging: every JSONL line includes a `[TD:<module>]` prefix; added provider failure, route rejection, and cache status events; the log header now records the DSH version dynamically.

#### Changes

- P2 remains fixed at 380px: the summary is now one row with three groups (ring / used-budget / real balance), and “Spent this month” was removed. Real balance is right-aligned to the panel edge; the range control fills the row; subscription windows use three fixed slots (two windows use the first two); model names are capped at 150px.
- P3 finalized: the header keeps only two 44×26 blue buttons; the settings capsule no longer has “Refresh now”; the refresh interval is left-aligned and the balance toggle is right-aligned; the page scrolls internally with the scrollbar at the window edge.
- The P3 model column is capped at 240px; the seven numeric columns share equal width at 13px; all columns except the model column are right-aligned, so long model names no longer squeeze the numbers.
- P2 / P3 spacing is unified to 4 / 8 / 12 / 16 / 24 / 32: card and frame padding 16, section gap 24, card gap 12, and 32px bottom space below the capsule.
- P1 budget and subscription windows now use inline rings; the floating panel no longer contains settings, which are centralized in the capsule at the bottom of the full page.
- Provider fetching now iterates over the source table: each source caches successes for 60s and failures for 10s, with concurrent request coalescing; subscription refreshes cover GLM, Kimi, OpenCode Go, and Command Code.
- Synced the registry and pricing links for all seven providers; non-loopback requests go through the security gate; added an `upstream` error classification.
- Moved P1 to the right of the composer footer (`order:10` on the Pill root in `composer.dock`), removed the hero slot injection, and restored the official Agent mode button.
- P2 real balance now spans columns 3–4 and is right-aligned to the panel edge; the positions of the first three groups are unchanged.
- Added an external “Settings and data” section title above the P3 settings capsule (13px / 600); the three capsule rows are unchanged.

## [1.3.0] - 2026-11-05

### 中文

#### 新增

- 全量看板升级为 7 家供应商卡片：DeepSeek、GLM、Kimi、OpenRouter、Qwen、OpenCode Go、Command Code；按量与订阅分开展示，订阅窗口支持 5h / 周 / 月。
- 接入 OpenCode Go 与 Command Code：订阅配额、余额 / credits 与窗口倒计时；Command Code 支持 `orgId` 预检。
- 新增「Token 看板」整页：侧栏入口或浮层「全量看板」进入，包含供应商卡片、摘要带、8 列模型明细与设置胶囊。
- 看板页头新增「★ / ⟳」入口；明细模型列追加供应商后缀，模型名过长时省略。
- 日志体系升级：JSONL 每行带 `[TD:<module>]` 前缀，新增供应商失败、路由拒绝与缓存状态事件，日志头动态记录 DSH 版本。

#### 修改

- P2 固定 380：摘要改单行四组（环 / 已用·预算 / 真实余额 / 本月已花），范围条撑满，订阅窗口固定三槽位（两窗占前两槽），模型列上限 150。
- P3 定稿：页头只留两枚 44×26 蓝色按钮；设置胶囊移除「立即刷新」，刷新间隔左对齐、账户余额右对齐；页面自持滚动，滚动条贴窗口右缘。
- P3 明细模型列上限 240，7 个数值列等宽，字号 13；除模型列外全部右对齐，长模型名不再挤压数字。
- P2 / P3 间距统一到 4 / 8 / 12 / 16 / 24 / 32：卡片与底框 padding 16、区块间距 24、卡片间距 12、胶囊底部留白 32。
- P1 的预算与订阅窗口改用内联环；浮层不再承载设置项，设置集中到整页底部胶囊。
- 供应商取数改为按源表迭代：每源成功缓存 60s / 失败 10s + 并发合并；订阅重查覆盖 GLM、Kimi、OpenCode Go、Command Code。
- 7 家 provider registry 与价格链接同步；非回环请求走安全门；错误分类补 `upstream` 标记。

### English

#### Added

- The full dashboard now shows seven provider cards: DeepSeek, GLM, Kimi, OpenRouter, Qwen, OpenCode Go, and Command Code. API usage and subscription cards are separated; subscription windows support 5h / weekly / monthly.
- Added OpenCode Go and Command Code: subscription quotas, balance / credits, and window countdowns; Command Code supports an `orgId` preflight check.
- Added the full “Token dashboard” page, reachable from the sidebar or the “Full dashboard” action in the panel; it includes provider cards, a summary strip, an eight-column model table, and a settings capsule.
- Added “★ / ⟳” actions to the dashboard header; model rows now include a provider suffix, and long model names are truncated.
- Upgraded logging: every JSONL line includes a `[TD:<module>]` prefix; added provider failure, route rejection, and cache status events; the log header now records the DSH version dynamically.

#### Changes

- P2 remains fixed at 380px: the summary uses one row with four groups (ring / used-budget / real balance / spent this month); the range control fills the row; subscription windows use three fixed slots (two windows use the first two); model names are capped at 150px.
- P3 finalized: the header keeps only two 44×26 blue buttons; the settings capsule no longer has “Refresh now”; the refresh interval is left-aligned and the balance toggle is right-aligned; the page scrolls internally with the scrollbar at the window edge.
- The P3 model column is capped at 240px; the seven numeric columns share equal width at 13px; all columns except the model column are right-aligned, so long model names no longer squeeze the numbers.
- P2 / P3 spacing is unified to 4 / 8 / 12 / 16 / 24 / 32: card and frame padding 16, section gap 24, card gap 12, and 32px bottom space below the capsule.
- P1 budget and subscription windows now use inline rings; the floating panel no longer contains settings, which are centralized in the capsule at the bottom of the full page.
- Provider fetching now iterates over the source table: each source caches successes for 60s and failures for 10s, with concurrent request coalescing; subscription refreshes cover GLM, Kimi, OpenCode Go, and Command Code.
- Synced the registry and pricing links for all seven providers; non-loopback requests go through the security gate; added an `upstream` error classification.

## [1.1.2] - 2026-11-03

### 中文

#### 修改

- 用量/设置浮层宽度 320→360 CSS px，M 级 Tokens、请求、命中可在同一行完整显示；窄视口仍按 `100vw - 16px` 收缩

### English

#### Changes

- Increased the usage/settings panel width from 320 to 360 CSS px so M-level Tokens, requests, and hits fit on one line; narrow viewports still shrink to `100vw - 16px`.

## [1.1.1] - 2026-11-02

### 中文

#### 修改

- 用量页预算行改为「名称行四列（名称 / 百分比 / 已用总额 / 余额）+ 满宽迷你条」，数值列跨 provider 左缘对齐
- 设置页订阅行只保留供应商名与重置时间，去掉「账户套餐」与配额百分比
- 重置时间抽成统一组件，格式为 `x 分钟后 / 小时后 / 天后 · MM-DD HH:mm 重置`
- 用量页订阅窗口的 5h 与周按固定宽度成列，右侧迷你条贴分区右边界
- 两格卡精简：删除「按币种」、金额改用主题蓝，真实 Tokens 副行只保留三个数字
- 去掉四处分区标题里的「（已检测 N）」

### English

#### Changes

- The usage page budget row now has four columns in its name row (name / percentage / used total / balance) plus a full-width mini bar; numeric columns align to the left edge across providers.
- The settings subscription row now keeps only the provider name and reset time; removed “Account plan” and the quota percentage.
- Reset time is now a shared component, formatted as `x min / x h / x d · reset at MM-DD HH:mm`.
- The 5h and weekly subscription windows now use fixed-width columns; the mini bars align to the right edge of each section.
- Simplified the two-cell cards: removed “by currency”, changed amounts to the theme blue, and kept only the three numbers in the real Tokens sub-row.
- Removed “(detected N)” from four section titles.

## [1.1.0] - 2026-11-02

### 中文

#### 新增

- P2 时间范围：当天 / 近7天 / 近30天 / 全部，独立 `/usage` 接口与范围切换
- P2 固定区（本月预算、订阅套餐）、两格统计卡与按 provider/模型的行卡片明细
- P2 两格卡取统一聚合：总费用按币种，真实 Tokens 含缓存读写；订阅模型计入 Tokens、不计费用
- P3「数据与日志」入口：导出设置与当月使用数据为单个 JSON，导入覆盖当月并自动备份
- P3 预算未填写时默认 100，清空记为未设置
- 范围 tooltip、检查更新、订阅配额局部刷新

#### 修改

- 计费形态固化：配额查询失败不再让同一份历史数据在订阅 / 按量口径间跳动
- 明细 Tokens 括号改为 输入 / 缓存（读+写）/ 输出，三数之和等于总数；近似价补 `≈`
- 首屏与范围切换不再闪现 `¥0.00`，旧响应不会覆盖新范围
- 供应商探测为空时立即重试；探测失败与未配置分开提示并提供重试
- 设置页配置收敛为预算 / 计费模式 / 刷新间隔 / 余额开关，非法刷新间隔自动回落
- 设置页收敛为五分区：日志与备份恢复合并为「数据与日志」
- P2 明细单行展示、只保留一个说明图标；P3 刷新间隔胶囊收窄
- 界面跟随 DSH locale，补齐中英词条

### English

#### Added

- Added P2 time ranges: today / last 7 days / last 30 days / all, with a dedicated `/usage` endpoint and range switching.
- Added the P2 fixed section (monthly budget, subscription plan), two statistic cards, and per-provider / per-model row cards.
- The two P2 cards use unified aggregation: total cost by currency, real Tokens include cache reads/writes; subscription models count toward Tokens but not cost.
- Added the P3 “Data & logs” entry: export settings and current-month usage as one JSON file; import replaces the current month and creates a backup automatically.
- The P3 budget defaults to 100 when empty; clearing it records “not set”.
- Added range tooltips, update checks, and partial refresh for subscription quotas.

#### Changes

- Billing mode is now stable: a failed quota query no longer makes the same historical data jump between subscription and usage-based views.
- The Tokens bracket now shows input / cache (read+write) / output, and the three numbers add up to the total; approximate prices are marked with `≈`.
- The first screen and range switching no longer briefly show `¥0.00`; stale responses cannot overwrite a newer range.
- When no providers are detected, the plugin retries immediately; detection failures and missing configuration show separate messages with retry.
- Settings now cover budget / billing mode / refresh interval / balance toggle; invalid refresh intervals fall back automatically.
- Settings now use five sections; logs and backup/restore are merged into “Data & logs”.
- P2 details use a single row with only one info icon; the P3 refresh-interval capsule is narrower.
- The UI follows the DSH locale, with complete Chinese and English strings.

## [1.0.7] - 2026-11-02

### 中文

#### 修改

- 预算进度条恢复可见填充，颜色与主题按钮蓝一致
- provider 展示名 `DeepSeek 官方` 收短为 `DeepSeek`
- 内置更新改为按目标版本安装并校验实际版本，不再出现“提示已更新但版本未变”
- 更新检查按 SemVer 比较版本，本地预发布包可直接升级到同版本正式版

### English

#### Changes

- Restored the visible fill in the budget progress bar, using the same blue as the theme button.
- Shortened the provider display name from `DeepSeek 官方` to `DeepSeek`.
- Built-in updates now install the target version and verify the actual version, avoiding “updated” messages when the version did not change.
- Update checks compare SemVer versions, so a local pre-release can upgrade directly to the same version's stable release.

## [1.0.6] - 2026-11-02

### 中文

#### 修改

- 重构 provider / VM / UI 边界：provider 元数据收口到 registry，UI 价格链接统一由 VM 提供，适配器输出统一 `windows` / `error`；界面与计价结果不变。

### English

#### Changes

- Refactored the provider / VM / UI boundaries: provider metadata is centralized in the registry, pricing links come from the VM, and adapter output is unified as `windows` / `error`; UI and pricing results are unchanged.

## [1.0.5] - 2026-11-02

### 中文

#### 新增

- 月度账本：`$DSH_HOME/dsh-token-dash/months/YYYY-MM.json` 独立记录每月日级消费/用量；`daily.json` 缺失或被重置时自动读回
- 迁移备份自动恢复：启动时并回 `daily.json.pre-v2-*.bak`，再按日级 token 重算旧成本
- 社区价格表 `dailySlots` 映射为峰谷价；周末全天按闲时计价
- 回归测试：社区表解析、历史恢复、月度账本、补行判重、成本对齐；E2E 覆盖恢复/账本/非零费用/行数

#### 修改

- 修复社区价格表二次归一化把单价清空、今日与本月费用恒为 ¥0.00（今日/费用/占比/预算全部恢复）
- 修复已配置供应商存在真实模型行时仍补默认 0 值行，导致两张明细表出现同名重复行
- 修复旧版迁移清空历史、会话 backfill 取不到数据导致统计“消失”：改为备份并回 + 就地重算，不删聚合
- 修正 DeepSeek Flash 内置价（闲 1/0.02/4、峰 2/0.04/8），重算前等待社区价格表（≤5s），`costVersion` 升到 3 重算历史
- E2E 宿主路径改按 `LOCALAPPDATA` 解析，移除用户目录与 Chromium 修订号硬编码

### English

#### Added

- Added a monthly ledger at `$DSH_HOME/dsh-token-dash/months/YYYY-MM.json` for daily spend/usage per month; it is read back automatically if `daily.json` is missing or reset.
- Migration backups are restored automatically: on startup, `daily.json.pre-v2-*.bak` files are merged back and historical costs are recalculated from daily tokens.
- Maps community pricing `dailySlots` to peak/off-peak rates; weekends use off-peak rates all day.
- Added regression tests for community pricing parsing, history restoration, the monthly ledger, duplicate-row prevention, and cost alignment; E2E covers restoration / ledger / non-zero cost / row counts.

#### Changes

- Fixed a second normalization pass on community pricing that cleared unit prices and made today/monthly costs always ¥0.00 (today / cost / share / budget are restored).
- Fixed default zero-value rows being added even when a configured provider had real model rows, which caused duplicate rows in both detail tables.
- Fixed old-version migration clearing history and session backfill returning no data, which made statistics disappear; it now backs up and merges data plus recalculates in place without deleting aggregates.
- Corrected the built-in DeepSeek Flash prices (off-peak 1/0.02/4, peak 2/0.04/8); recalculation waits up to 5s for community pricing; `costVersion` is now 3 and history is recalculated.
- E2E host paths now resolve via `LOCALAPPDATA`; removed hard-coded user paths and Chromium revision numbers.

## [1.0.2] - 2026-11-01

### 中文

#### 新增

- npm 发布切换 Trusted Publishing（OIDC 直发）：推 tag 全自动上线，免 token、含 provenance 溯源

#### 修改

- 文档：`doc/release.md` 发版流程对齐 Trusted Publishing 实录；双语 README 开发节补发版说明

### English

#### Added

- Switched npm publishing to Trusted Publishing (direct OIDC): pushing a tag publishes automatically, without a token and with provenance.

#### Changes

- Docs: aligned `doc/release.md` with the Trusted Publishing process; added release notes to the development section of both READMEs.

## [1.0.1] - 2026-11-01

### 中文

#### 新增

- npm 分发通道：`dsh plugin --profile desktop add dsh-token-dash`（README 安装段三方式）
- `publish.yml`：tag 触发自动发布 npm（provenance 附源信息）
- GitHub Issue 治理体系：标签 11 个、双语 Issue 模板（Bug 强制日志附件）、模板合规检查与超时自动关闭两个 Actions
- 英文版 `README.en.md`（中英互链）

#### 修改

- 根目录整理：`catalog.json` 移入 `src/`（与消费者同目录）
- 新增 `tools/logs.mjs` 日志查看工具（`npm run logs`）、`doc/release.md` 发版 checklist、`doc/design.md` 设计文档

### English

#### Added

- Added npm distribution: `dsh plugin --profile desktop add dsh-token-dash` (three installation methods in README).
- Added `publish.yml`: tags trigger automatic npm publishing with provenance.
- Added GitHub Issue governance: 11 labels, bilingual issue templates (bug reports require logs), and two Actions for template compliance checks and auto-closing stale issues.
- Added `README.en.md` with cross-links between Chinese and English.

#### Changes

- Cleaned up the root: moved `catalog.json` into `src/` alongside its consumers.
- Added `tools/logs.mjs` log viewer (`npm run logs`), `doc/release.md` release checklist, and `doc/design.md` design document.

## [1.0.0] - 2026-11-01

### 中文

首个正式版。

#### 新增

- 底栏 Pill：预算%（状态色）、今日消耗、账户余额；订阅显示 5h/周窗口与重置时间
- 浮层看板：API 卡（独立预算 + 进度条）、订阅卡、按币种分组费用明细（/ 本月）、模型用量明细（/ 本月）
- 设置：月度预算（按供应商 + 币种）、刷新间隔三档、账户余额开关、日志查看 / 导出、检查更新（确认 → 自动执行 → 重启提示）
- 自动侦测五家供应商：DeepSeek（DS 账号 / API Key）、GLM Coding、Kimi Coding、OpenRouter、Qwen——配置即可见
- 三层模型归属：`message.source` → `request/header` → 模型名前缀，老数据也能正确归属
- 错误链路日志（`errorKind` / `httpStatus` 分类）与 `npm run logs` 排查工具
- GitHub Release 产物安装（tarball 离线安装）

#### 修改

- 余额语义修正：显示账户余额而非预算剩余
- P2 费用 / 用量明细严格本月口径；空表保留表格结构（数值 0）
- 模型行跟随供应商配置：无消耗时补默认模型行（OpenRouter 显示 `-` 占位）
- P3 删除计费模式下拉（自动侦测）与“本月 Token”开关
- 浮层锚定 Pill 正上方弹出，支持点击浮层外收起；Pill 精简为 `[API] 预算% · 今日 · 余额`
- 日志模块 `adapter.*` / `slot` 落地；损坏数据文件与写盘失败不再静默

### English

First stable release.

#### Added

- Bottom-bar Pill: budget % (with status color), today's spend, and account balance; subscriptions show 5h/weekly windows and reset times.
- Floating dashboard: API cards (separate budget + progress bar), subscription cards, cost details by currency (/ this month), and model usage details (/ this month).
- Settings: monthly budget (by provider + currency), three refresh intervals, balance toggle, log viewing / export, and update checks (confirm → run → restart prompt).
- Auto-detects five providers: DeepSeek (DS account / API Key), GLM Coding, Kimi Coding, OpenRouter, and Qwen; configure and they appear.
- Three-level model ownership: `message.source` → `request/header` → model-name prefix, so older data is attributed correctly.
- Error-path logs (`errorKind` / `httpStatus` classification) and the `npm run logs` troubleshooting tool.
- GitHub Release artifact installation (offline tarball installation).

#### Changes

- Corrected balance semantics: show account balance instead of remaining budget.
- P2 cost / usage details strictly use the current month; empty tables retain their structure with zero values.
- Model rows follow provider configuration: add a default model row when there is no usage (OpenRouter shows `-`).
- Removed the billing-mode dropdown (auto-detected) and the “this month's Tokens” toggle from P3.
- The panel opens directly above the Pill and closes on outside click; the Pill is simplified to `[API] budget% · today · balance`.
- Added `adapter.*` / `slot` log modules; corrupted data files and write failures are no longer silent.