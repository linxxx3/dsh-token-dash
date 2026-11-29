# 第三方 Provider 自适应识别与模型名计价

> 状态：实施中<br>
> 完成时间：2026-11-10（随 `2.1.0` 发布；历史结论保留）<br>
> 重开时间：2026-11-29（Issue #2 归因加固与 Issue #3 订阅卡估算均已实施，随 `2.5.1` 正式发布；Issue #3 待真机验证）<br>
> 关联逻辑根：`dsh-token-dash`（`src/catalog.js` / `src/match.js` / `src/pricing.js` / `src/core.js` / `src/store.js` / `src/collect.js` / `index.js` / `client.js`）<br>
> 关联资料：[`design.md`](../../design.md)（§设计目标 / §两条独立链路 / §第三方接入与扩展边界）、[`ui-design.md`](../../ui-design.md)（§5.5 / §5.7）、[`feature_ollama_subscription.md`](../archived/feature_ollama_subscription.md)（后续 provider 接入）

## 一、最终需求与范围

| ID | 最终处置 | 需求 / 边界 / 风险 | 最终结论或迁移去向 |
|---|---|---|---|
| REQ-01 | 完成 | 计价只依赖模型名，不要求 provider 在白名单内 | 任意 provider（含 registry 未收录）下模型均可出价 |
| REQ-02 | 完成 | 复用表内 `aliases` / `aliasPatterns` | `deepseek-flash`、`deepseek-v41-flash-1017` 命中 |
| REQ-03 | 完成 | 结构化模糊兜底 | `deepseek-v4.1-flash-ioa` → `deepseek-v4.1-flash` |
| REQ-04 | 完成 | 社区表不再按 provider 白名单丢行 | 入表数 = 表内有有效价目行数 |
| REQ-05 | 完成 | 匹配带置信度，UI 可区分 | fuzzy 显示 `≈`，exact 无标记 |
| REQ-06 | 完成 | 零配置，不新增价目编辑 UI | P3 设置区仍三行 |
| REQ-07 | 完成 | 实时 ingest 与 backfill 同一价目基线 | 就绪门有界等待（≤5s），超时降级 |
| REQ-08 | 完成 | 未定价可观测 | `pricing.miss` 日志 + VM `cost.unpriced` |
| REQ-09 | 完成 | 未定价启动自动补算，保留手动路由排障 | `priced=false` 转 `true`，已计价行不变 |
| REQ-10 | 完成 | 零消耗与真实缺价可区分 | `priced='empty'`，UI 显示 `—` |
| REQ-11 | 完成 | 币种来源可见且可声明 | 未声明标「按社区表 CNY」，声明后卡片跟随 |
| REQ-12 | 完成 | 订阅 provider 不计价 | `priced='subscription'`、`cost=0`，不进计价链 |
| REQ-13 | 完成 | 探测不到形态时不默认按量 | 四档判定 + registry 兜底，不引入 `unknown` |
| REQ-14 | 完成 | provider 币种可声明 | USD 中转不再被强制套 CNY 价 |
| REQ-15 | 完成 | 只做到「估算 + 纠偏」为止 | 要么出价（带置信度），要么明确未定价并带 `reason` |
| REQ-16 | 保持 | 未收录 provider 的费用必须能区分「按量账单」与「目录价估算」 | 用户确认内部订阅 Key 按 API 估算可接受；不新增订阅声明入口，只留 `≈` 标注与归因可观测性（Issue #2 方案 A） |
| BND-01 | 保持 | provider 不作为计价准入条件 | registry 只用于币种与形态判定 |
| BND-02 | 保持 | 模糊不跨版本段 | `4.1` ≠ `4` ≠ 无版本 |
| BND-03 | 保持 | 模糊不剥离档位词 | flash / pro / max 等不互配 |
| BND-04 | 保持 | 多候选或无候选判未定价 | 返回 `null`，不取最近似 |
| BND-05 | 保持 | 不改 `quota-sources.js` / `adapters.js` 的 `kind` / `currency` | adapter 零改动，`providers.js` 只被读取 |
| BND-06 | 保持 | 不改 `daily.json` 桶结构 | 存量直接可读 |
| BND-07 | 保持 | 不改预算、订阅窗口、余额链路 | 无回归 |
| BND-08 | 保持 | 不做 provider 插件化 | 单文件源表 |
| BND-09 | 保持 | 不新增价目编辑 UI | 设置胶囊仍三行 |
| BND-10 | 保持 | 不做汇率换算 | 币种只选表 / 声明 |
| BND-11 | 保持 | 不改 VM 顶层 `cost` 字段语义 | 多币种相加现状保留，`client` 未消费 |
| BND-12 | 保持 | 不做厂商识别 | 不读 `baseURL` / 域名指纹 / 本机登录态 |
| BND-13 | 保持 | 不承诺价格等于账单；本 plan 不新增 provider 源表行 | 第三方订阅按独立 feature 接入 |
| RSK-01 | 已验证 | 模糊误配导致费用失真 | 版本段 / 档位 / 多候选三重约束 + `≈` + 反例单测 |
| RSK-02 | 已验证 | 同名模型跨 provider 撞车 | 表内 `modelId` 唯一，冲突按 BND-04 判未定价 |
| RSK-03 | 已缓解 | RMB 价套到美元中转站 | 可声明币种；未声明标来源 |
| RSK-04 | 已验证 | 重算误伤已确认历史成本 | 只重算 `priced=false` 且 `kind='api'` |
| RSK-05 | 已验证 | 等价格表阻塞记账 | 有界等待 ≤5s + 超时降级 |
| RSK-06 | 已验证 | 订阅 provider 被当按量计费 | 按 `kind` 隔离 + registry 兜底，单测覆盖无 Key 场景 |
| RSK-07 | 接受 | registry 声明订阅但实际按量 | 属显式默认，用 `prefs.billingModes[id]='api'` 纠正 |
| RSK-08 | 已验证 | 补算与 flush 并发写盘 | 复用 `flusher.flush()`，不新增定时器 |
| RSK-09 | 已缓解 | 未收录 provider 无法判断形态与币种 | 兜底 `api` + 未定价可观测；接入另立 feature（已由 Ollama 计划落地） |

## 二、最终实现

### 3.0 最终改动总览

| ID | 类型 | 文件 | 开发改动说明 |
|---|---|---|---|
| CHG-01 | 新增 | `src/catalog.js` | 社区 / 内置表统一归一为纯模型维度 `CatalogEntry`（去 `provider`、保留 `aliases`、预编译 `regexps`、按 `modelId` 去重）；路由价仍由 `pricing.loadRouterPricing` 产出 |
| CHG-02 | 新增 | `src/match.js` | 四级解析 exact → alias → pattern → fuzzy；返回 `MatchResult`；不认识 provider 与 override |
| CHG-03 | 修改 | `src/pricing.js` · `resolvePrice` / `selectTable` | 删除 `exactEntry` / `aliasEntry` / `familyEntry` / `inferProvider`；`priceFor` → `resolvePrice`（override 前置、命中即短路选表）；新增按币种选表 |
| CHG-04 | 修改 | `src/core.js` · `addRecord` / `resolveProviderKind` / `buildSummary` / `buildUsage` / `repriceUnpriced` | `addRecord(state, record, kindOf)`；`kind` 四档判定不读 `meta.kind`；`providerEmpty` 走同一判定；`priced` 四态；VM 输出 `unpriced` / `currencySource`；新增补算入口 |
| CHG-05 | 修改 | `src/store.js` · `DEFAULT_PREFS` / `loadPrefs` | 增 `priceOverrides` / `providerCurrency`，白名单收编、键归一、非法丢弃 |
| CHG-06 | 修改 | `index.js` | `session/event` 就绪门（≤5s 降级）；`normalizePrefs` 透传新键；`configurePricing` 注入 override 与币种解析；backfill 后自动补算；新增 `POST /pricing/reprice` |
| CHG-06b | 修改 | `src/collect.js` · `ingest` / `backfill` | 增加可选 `kindOf` 透传，使 prefs 形态声明作用于入账 |
| CHG-07 | 修改 | `client.js` | 明细按 `confidence` 渲染 `≈`；未定价行 `reason` tooltip；未声明币种标「按社区表 CNY」；零消耗 `—`；不新增价目 UI |
| CHG-08 | 修改 | `client.js` 内联词典 + `locale/zh.json` / `locale/en.json` | 新增置信度、未定价原因、按社区表 CNY、零消耗等词条，两处同步 |
| CHG-09 | 测试 | `test/unit/pricing.test.mjs`、`test/unit/catalog.test.mjs`（新增） | 四级优先级、override 前置、全表自匹配 0 失败、版本段隔离、档位保护、多候选拒绝、路由价不撞车、非法正则隔离 |
| CHG-10 | 测试 | `test/unit/core.test.mjs`、`test/unit/store.test.mjs` | `priced` 四态、`kind` 四档顺序（含 `tencent` 与 registry 兜底）、补算范围与 unknown 归因、两个新 prefs 键 |
| CHG-11 | 测试 | `scripts/e2e.mjs` | fixture 补 `approx` / `exact` / `unpriced` / `empty` 行；18 条断言覆盖 `≈`、未定价 tooltip、零消耗、订阅费用位、币种标注、设置行数、`cost.unpriced` / `currencySource`、reprice 幂等与 400、prefs 回读 |
| CHG-12 | 文档 | `docs/design.md` / `docs/ui-design.md` / `CHANGELOG.md` | 回填设计目标与两条独立链路；UI 补标记形态；CHANGELOG 写可见变化 |

> `src/backup.js` 未改：`prefs` 整体导出，两个新键随之进出，导入走 `normalizePrefs` 白名单。

### 2.1 最终结构

```text
catalog.js   表归一（纯模型维度）→ CatalogEntry[]（无 provider，预编译正则，modelId 去重）
match.js     exact → alias → pattern → fuzzy → MatchResult{ entry, confidence }
pricing.js   override 前置 + selectTable(币种) + 峰谷 → PriceQuote | null
core.js      kind 分流 + priced 四态 + unpriced + 补算
index.js     就绪门 / kindOf 注入 / override 与币种注入 / reprice 路由
client.js    置信度标记、币种来源、订阅行费用位 —；不新增价目 UI
```

职责切分：`catalog` 只答「表里有什么」，`match` 只答「对应哪一行」，`pricing` 只答「多少钱、什么币种」，`core` 只答「该不该计价」；四层可独立单测。链路 B（查余额）零改动。

```mermaid
flowchart TD
  IN["输入：tencent / deepseek-v4.1-flash-ioa<br/>tokens 四桶"] --> K{"kindOf(provider)<br/>① billingModes ② 快照 mode<br/>③ 固化 providerKinds ④ registry<br/>⑤ 兜底 api"}
  K -->|"= subscription"| SUB["priced = subscription<br/>cost += 0 · 不进计价链"]
  K -->|"= api"| OV{"override<br/>provider:model → model 命中？"}
  OV -->|"命中"| QO["PriceQuote<br/>override 价 + 币种<br/>跳过选表"]
  OV -->|"未命中"| EX{"exact：modelId = model ？"}
  EX -->|"否"| AL{"alias：aliases 含 model ？"}
  AL -->|"否"| PT{"pattern：表内 regexps 命中 ？"}
  PT -->|"否"| FU{"fuzzy：版本段相等 · 族名相等<br/>档位 ⊆ 请求 · 多余词均为噪声<br/>且唯一候选 ？"}
  FU -->|"否"| NUL["null<br/>reason：no-model-price / ambiguous"]
  EX -->|"是"| HIT["命中 entry<br/>confidence = exact / alias / pattern / fuzzy"]
  AL -->|"是"| HIT
  PT -->|"是"| HIT
  FU -->|"是（剥掉 ioa）"| HIT
  HIT --> TB{"selectTable(币种)<br/>prefs → 快照 → registry"}
  TB -->|"USD 且路由表有该模型"| US["router 表 · USD"]
  TB -->|"其余（tencent = CNY）"| CN["社区表 · CNY"]
  US --> PR["峰谷取价"]
  CN --> PR
  PR --> OK["priced = true · cost += Σ(tok × price) / 1e6"]
  QO --> OK
  NUL --> Z["priced = false · cost += 0"]
  OK --> EMPTY{"tokens 全 0 ？"}
  Z --> EMPTY
  SUB --> EMPTY
  EMPTY -->|"是"| E0["priced = 'empty'"]
  EMPTY -->|"否"| KEEP["保留前面判定"]
```

| 层 / 名称 | 契约 |
|---|---|
| `loadCatalog(raw, source)` | → `{ entries, currency, updatedAt, source }`；不按 provider 过滤，按 `modelId` 去重 |
| `resolveMatch(model, entries)` | → `MatchResult \| null`；不认识 provider / override |
| `resolvePrice(model, provider, ts)` | → `PriceQuote \| null`；override 优先且短路选表 |
| `selectTable(entry, providerId, currency)` | 仅 `USD` 且路由表有该模型才用 router，其余走社区表 |
| `resolveProviderKind(state, prefs, id, meta)` | `billingModes → meta.mode → providerKinds → registry → 'api'`；不读 `meta.kind` |
| `priced` | `true` / `false` / `'subscription'` / `'empty'`；读取端只严格比较 `=== false` |
| `repriceUnpriced(state, scope, kindOf)` | 只重算 `priced === false` 且 `kind === 'api'`；`unknown` 按 `providerFromModel` 归因 |
| VM | `cost.unpriced[{ modelId, providerId, tokens, requests, reason }]`、`currencySource` |

结构化模糊骨架：

```text
parseModelId(raw):  version = 首个数字段；rest 分片 → family + tags
  SIGNIFICANT: flash pro max mini air plus turbo lite coder code reasoner chat vision
  NOISE:       ioa exp experimental preview beta alpha rc dev test latest stable prod free ga
  NUMERIC:     非首个数字段且长度 ≥ 3 的纯数字片（1017 / 20241022），不得进入 family
structuredFuzzy(modelId): 候选需 version 相等 + family 相等 + tags ⊆ req.tags +
  (req.tags − c.tags) ⊆ NOISE；唯一候选才返回，否则 null
```

实测（2026-11-09 快照）：`deepseek-v4.1-flash-ioa` → fuzzy 命中 `deepseek-v4.1-flash`；`deepseek-v41-flash-1017` 正则命中；`deepseek-flash` 别名命中；`v4-pro` / `chat` / `glm-5.3-flash` 不误配；全表「用自身名匹配回到自身」0 失败。

### 2.2 关键决策与陷阱

| 项 | 最终结论 |
|---|---|
| 匹配维度（决策） | 纯模型名，provider 只用于选表与形态判定 |
| 规则来源（决策） | 复用表内 `aliases` + `aliasPatterns` + 结构化模糊兜底，不自建词表 |
| 币种（决策） | 默认 CNY 标来源；`prefs.providerCurrency` 可声明；不做汇率换算、不猜 `baseURL` |
| 路由价（决策） | 按币种选表隔离，不与社区表合并（避免约 7 倍撞车） |
| 订阅隔离（决策） | 按 `kind` 在进入计价链前短路，不靠币种判断 |
| 逃生阀（决策） | 保留 `priceOverrides`（仅认文件、无 UI），命中即短路选表，价格与币种同源 |
| 补算（决策） | 启动自动一次 + `POST /pricing/reprice` 排障；`priced` 运行时态落盘，读取端只认 `=== false` |
| 模糊边界 | 版本段必须相等；档位词不可剥离；多候选不猜 |
| `aliasPatterns` | 正则字面量，逐条 try/catch 预编译；表内含 `^auto$` / `^default$` 宽泛项，命中必须留 `pricing.fuzzy` 日志 |
| 无版本模型 | `hy3` 等 version 为 `null`，只与同样无版本条目比较；`qwen3.8-max` 按「首个数字段」提取 |
| 纯数字噪声 | `1017` 若进入 family 会导致 fuzzy 失效，必须归入 NUMERIC |
| `familyEntry` | 必须移除：`family` 是宽泛族名，`startsWith` 几乎必然误配 |
| `meta.kind` | 是 adapter 回声值，不可信；只认 `meta.mode` 与 registry |
| 兜底形态 | 不得兜底 `unknown`，否则自填 provider 永不计价（违背 REQ-01） |
| 已知限制 | `contextTiers` 未识别（按基础价计）；VM 顶层 `cost` 多币种相加未改（BND-11） |

### 2.3 反馈收口与遗留

| 项 | 结论 / 去向 |
|---|---|
| Issue #1 进入面板 / 看板不主动刷新 | 已修复：展开时 `load()`（2s 去重）、可见期轮询 10s、看板同时刷 `/summary` + `/usage`；L1 + L2 验证，随 `2.1.0` 发布 |
| 首屏 `/summary` 被 `refreshProviderCache()` 阻塞 | 未建新 plan；实测 `probeMs ≈ 4.9s`，再出现时按 `probeMs` / `durationMs` 定位，方向为「先返回旧快照 + 后台探测」 |
| 宿主主动推送（SSE / 轻量 `rev`） | 未做，仍靠轮询；收益中等、成本高，暂不立项 |
| 第三方订阅 provider 接入 | 已由 [`feature_ollama_subscription.md`](../archived/feature_ollama_subscription.md) 落地（Ollama）；其余按 D-17 逐个独立 feature |

## 三、不改动 / 边界

- 链路 B（`quota-sources.js` → `adapters.js` → 官方接口）零改动；不读 `baseURL`、不做厂商识别、不读宿主配置或本机登录态。
- 不新增价目编辑 UI、不改 P3 设置区结构、不改 `daily.json` 桶结构。
- 已否决：按 `baseURL` / 域名猜 provider；汇率换算；`familyEntry` 的 `startsWith` 匹配；给 `unknown` 兜底形态。
- `costVersion` 不再作全局重算开关（该机制在后续 provider 接入时才重新启用）。

## 四、最终验收

| 项 | 来源 | 环境与方式 | 结果 |
|---|---|---|---|
| 本机真实行 `tencent :: deepseek-v4.1-flash-ioa` 由 `priced=false` 转 `true` | REQ-01 / REQ-03 | 装插件后读 `daily.json` 与明细 | 通过（¥2.96 / 11-09，¥2.12 / 11-10） |
| registry 未收录 provider 也可出价 | REQ-01 / BND-01 | L1 单测（`kindOf` 默认 + `tencent`） | 通过 |
| `aliases` / `aliasPatterns` / 结构化模糊命中 | REQ-02 / REQ-03 | L1 单测 | 通过 |
| 全表自匹配 0 失败 | REQ-04 | L1 遍历全表 | 通过 |
| `≈` / 精确 / 未定价 tooltip / 零消耗 `—` / 订阅费用位 `—` | REQ-05 / REQ-08 / REQ-10 / REQ-12 | L3 e2e 断言 | 通过 |
| 未新增价目 UI，设置胶囊仍三行 | REQ-06 / BND-09 | L3 e2e | 通过 |
| 就绪门超时降级不阻塞记账 | REQ-07 / RSK-05 | L1 + 日志 `pricing.ready` | 通过 |
| 启动补算：`priced=false` 转 `true`，已计价行不变；reprice 幂等 | REQ-09 / RSK-04 / RSK-08 | L1 混合行 + L2 路由 | 通过 |
| 币种来源可见、声明后切换；路由价与社区表不撞车；override 不选表 | REQ-11 / REQ-14 / BND-10 | L1 + L3 | 通过 |
| 形态四档：无 Key 订阅不计价、自填 provider 仍计价、`meta.kind` 不作证据 | REQ-12 / REQ-13 / RSK-06 / RSK-07 | L1 单测 | 通过 |
| adapter 声明零改动 | BND-05 | `git diff` 为空 | 通过 |
| 全量测试 | 质量门槛 | `npm test` + `npm run e2e` | 通过（L1 99 pass / 1 skipped；L2/L3 通过；L4 真实调用 opt-in 未执行） |

## 五、计划—实际重大偏差

```text
计划 L4 走「宿主事件 → 记账 → 出价」全链 → 实际为「真实 chat/completions + 本仓 resolvePrice」（原因：e2e 用临时 DSH_HOME，无真实会话可驱动）
计划 src/collect.js 零改动 → 实际 ingest / backfill 增加可选 kindOf 透传（原因：prefs.billingModes 必须作用于入账，不能只在 VM 生效）
计划 e2e 断言 11 条 → 实际 18 条（原因：补 override / 币种切换 / reprice 幂等 / 冷启动降级 / unknown 归因 / 轮询刷新）
```

## 六、诊断锚点

- LogCategory：`pricing` / `vm`；前缀 `[TD:pricing]`、`[TD:vm]`
- `pricing.catalog`（入表条目与来源）、`pricing.ready`（等待时长，`timeout-degraded` 表示降级）、`pricing.kind` / `pricing.currency`（判定来源）
- `pricing.miss`（`reason`：`no-model-price` / `ambiguous` / `invalid-model` / `kind-skip`）、`pricing.fuzzy`（命中层级与置信度）、`pricing.reprice`（行数 / 跳过原因）、`pricing.override`（两个 prefs 键加载结果）
- 缺口（Issue #2）：当前没有逐条「命中哪一行目录」的日志，`daily.json` 只留成本；回答「匹配是否出错」只能靠目录复算。

## 七、自测反馈台

### Issue #2 [进行中] 2026-11-29 腾讯内部订阅 Key 的 GLM 估算偏高：归因已核实无串行，主因是长上下文缓存读

#### 7.1 复现

- 触发：宿主自建 provider `tencent`（`baseURL=https://copilot.tencent.com/v2`，模型 `glm-5.3-ioa`），2026-11-28 / 11-29 两晚连续使用。
- 当前：P1 供应商卡显示 Tencent「已用 ¥23.85 / ¥65.67（预算 ¥200）」，模型明细 `glm-5.3-ioa ≈ ¥65.67`；用户对照官方计费页判断「没有这么贵」，先后怀疑匹配到了更贵的模型、以及把会话里其他模型的 token 算到了 GLM 上。
- 期望：费用能解释到「哪次请求、哪个模型」；同一会话切换模型后，旧模型的 token 不得归到新模型。该 Key 是公司内部订阅 Key，订阅侧消耗百分比拿不到，按 API 单价估算即可（用户 2026-11-29 澄清）。
- 影响：`tencent` 这类未收录 provider 的 P1 预算、P2 总费用、模型明细与趋势费用柱全部沿用该估算；`daily.json` 的 `cost` 无口径字段，补算与重算继续沿用同一口径。

#### 7.2 关键时序（问题定位）

```text
【第 1 步】配置期：宿主把 tencent 配成 openai-completions 自建 provider；插件只从事件拿到 provider=tencent、model=glm-5.3-ioa（不读宿主配置，BND-12）
【第 2 步：★问题根源】形态判定 `src/providers.js · resolveProviderKind`：billingModes → 快照 mode → 固化 providerKinds → registry → 兜底 api。registry 无 tencent、prefs.billingModes 为空 → kind=api
【第 3 步】计价 `src/pricing.js · resolvePrice`：只按模型名匹配，glm-5.3-ioa 唯一模糊命中目录行 glm-5.3（币种 CNY 与 provider 兜底币种一致 → mismatch=false），带 approximate=true 放行
【第 4 步】入账 `src/core.js · addRecord`：kind=api 分支累加 cost 并写 daily.json；buildSummary / buildUsage 再把 cost 汇总进 P1 预算与 P2 总费用
【对比】订阅 provider（如 opencode-go）在第 2 步即得 kind=subscription → addRecord 短路 priced=subscription、cost=0，不会出现该金额
【修复】待决策：形态层支持「未收录 provider 声明订阅 / 隐藏」，或展示层把该金额统一标为目录价估算并退出预算进度
```

#### 7.3 结论（已核实的代码 + 日志事实）

- **不是模型匹配错误。** `glm-5.3-ioa` 的模糊候选唯一为 `glm-5.3`（版本段 `5.3` 相等、族名 `glm` 相等、`ioa` 属 NOISE）；`glm-5.3-flash` 因档位词 `flash` 不剥离而被排除，符合 BND-02 / BND-03。结果为 `confidence=fuzzy`、`approximate=true`，UI 已按 `≈` 展示。
- **单价与官方一致。** 智谱开放文档「API 定价」页：GLM-5.3 = 输入 8 / 输出 28 / 缓存命中 2（元/百万 Tokens），缓存存储限时免费；腾讯云 TokenHub「模型价格」页 GLM-5.3 同为 8 / 28 / 2。社区价目表（gitee 源，version 148）与内置 `catalog.json` 在该模型上同值。
- **两日金额可逐位复算。** 按该目录价与 `daily.json` 的 token 桶：11-28 = 0.301503×8 + 10.238976×2 + 0.034374×28 = ¥23.852448；11-29 = 0.801435×8 + 29.104256×2 + 0.037607×28 = ¥65.672988，与记录一致。
- **费用集中在缓存命中。** 11-29 的 ¥65.672988 中缓存命中 ¥58.208512（29.10M × ¥2，占 88.6%），输入 ¥6.41148，输出 ¥1.052996。若换 Flash 档（0.8 / 2.8 / 0.23），同量约 ¥7 量级；换 deepseek-flash 缓存价（¥0.02/M）约 ¥0.6。差异来自模型单价，不是匹配错了。
- **也不是跨模型归因错位。** 该会话 387 条 usage 事件全部自带 `message.source`，82 条 GLM 事件独立成段，token 合计与 `daily.json` 逐位一致；详见 7.7。
- **口径按用户澄清收口。** Key 是公司内部订阅 Key，订阅消耗百分比拿不到，按 API 单价估算可接受；因此**不把「识别订阅形态」作为修复目标**，`≈` 与「按目录价估算」的既有标注保持不变。
- **取证缺口。** 本轮日志只有 `[TD:vm] build`（`active=tencent`、`currentProviderId=tencent`）与 token 汇总，没有命中行日志；`[TD:pricing]` 只在启动时落 `catalog.loaded` / `config`。上述结论由会话事件 + `daily.json` + 目录复算得出，不是日志直读。

#### 7.4 修复实施（2026-11-29 已实施——方案 A 归因加固）

| 落点 | 内容 |
|---|---|
| `src/collect.js · headerFromEvent` | 回退信号扩成两级：`request/header`（`source=request-header`）优先，`model/selection`（`source=model-selection`）次之；仍只取 `provider` / `model` |
| `src/collect.js · ingest` | 回退命中时在返回记录上挂 `attribution='fallback'` / `attributionSource`（仅内存字段，`addRecord` 不落盘） |
| `src/collect.js · backfill` | 返回值新增 `fallbacks` 计数，随 `collect.backfill.done` 一起落日志 |
| `index.js` · `session/event` | 命中回退时落 `[TD:collect] usage.attr-fallback`（`sessionId` / `provider` / `model` / `from`） |
| `test/unit/collect.test.mjs` | 新增 3 例：`model/selection` 解析、回退标记与入桶、同会话跨模型各归最近信号；原 `request/header` 用例补 `source` 断言 |

不变边界：`message.source` 仍最优先；`state.headers` 只多一个 `source` 键；`daily.json` 桶结构与 `costVersion` 未动；方案 B（展示标注）不做。

#### 7.5 不改的位置与理由

- `src/match.js` 四级匹配：符合 BND-02 / BND-03 与既有反例单测，匹配行为不动。
- `catalog.json` / 社区价目表：单价与智谱、TokenHub 官方页面一致，不调价。
- `docs/design.md`「计价只比模型名」：REQ-01 的既定设计；本 Issue 不改匹配维度，加固只落 `src/collect.js · ingest` 与单测。

#### 7.6 验收

- 已核实（只读）：匹配唯一且置信度 fuzzy、单价与官方页面一致、两日金额与 `daily.json` 逐位一致、跨模型归因无误（见 7.7）。
- L1：`npm test` 197 通过（含新增「同会话跨模型：缺 source 的用量各归最近信号」用例）。
- L2/L3：`npm run e2e` 通过（`UI assertions passed`）。
- 待真机：本轮数据的回退触发次数为 0，`usage.attr-fallback` 尚无实样本；下次出现串行嫌疑时直接看该日志的 `from` 与 `model`。
- 发布：随 `2.5.1`（2026-11-30）正式发布；本地包 `2.5.1-local.1` 已由正式版取代。

#### 7.7 归因核实：没有把其他模型的 token 算到 GLM 上（2026-11-29 追加）

- 取证对象：2026-11-29 的 Jvedio 会话 `session-47543f8c…`，1,443 个 zstd 帧解压出 3,407 条事件、387 条 usage。
- 387 条 usage **全部自带 `message.source`**（缺失 0 条），逐条声明 provider/model：`opencode-go | deepseek-v4.1-flash` 305 条，`tencent | glm-5.3-ioa` 82 条。
- 时序：`model/selection`（tencent / glm-5.3-ioa）→ `request/header`（tencent）→ 82 条 GLM usage（11:59:29Z ~ 12:14:37Z）→ `model/selection` 切回 deepseek-flash。GLM 段合计 输入 801,435 / 缓存读 29,104,256 / 输出 37,607 / 82 次，与 `daily.json` 的 11-29 行逐位一致，未掺入前 305 条 deepseek 的用量。
- 结论：**当前统计没有「切模型后把旧模型 token 归到新模型」的问题**；归属按每条事件自带的 `message.source`，不依赖会话级状态。
- 潜伏风险：`src/collect.js · ingest` 在 usage 缺 `message.source` 时回退到该会话最近一次 `request/header`（#43）。多模型会话里该回退可能串到相邻模型；本会话只有 7 条 `request/header`，一旦触发几乎必错。今晚触发 0 次，风险只在潜伏层。
- 为什么仍「起飞」：82 次 GLM 请求里只有 2 次冷请求 —— 首请求输入 306,258 / 缓存读 512，12:00:01 那次输入 312,814 且无 `cacheReadTokens`（缓存未命中）；两次占全部输入 token 的 77.2%（约 ¥4.95）。其余 80 次每次缓存读 306k → 397k（¥2/M ≈ ¥0.7/次），合计 ¥58.21。同量走 deepseek-flash 缓存价约 ¥0.6，差 100 倍来自模型缓存单价 × 长上下文，不是重复计数。
- 外部吻合：腾讯 Copilot 通道有「GLM-5.3 缓存间歇性不命中」的公开排查记录（[腾讯云开发者社区，2026-08-26](https://cloud.tencent.com/developer/article/2732642)），与 12:00:01 那次冷请求一致；如需追溯，可对照该次请求的 `request/header` 与供应商侧日志。
#### 7.8 逐请求复核：计价规则与去重都成立（2026-11-29 追加）

- 去重：82 条 GLM usage 对应 **82 个唯一 `message.id`** 与 **82 个唯一 `turn:step`**；同窗口 84 个 `step/start`，仅 `9:4` / `10:47` 两步无 usage —— 不多算、也不少算。
- 桶不重叠：DSH 的 `totalTokens = inputTokens + cacheReadTokens + outputTokens`（首请求 306,258 + 512 + 290 = 307,060；冷请求 312,814 + 186 = 313,000），即 `inputTokens` 已是「未命中缓存」部分，计价公式 `in×8 + cr×2 + out×28` 不会把缓存段按全价再收一次。
- 逐请求费用（GLM-5.3 目录价）：中位 ¥0.7638，最低 ¥0.6418，最高 ¥2.5077（缓存未命中那次）；82 次合计 ¥65.672988，与 `daily.json` 一致。
- 单次费用 = 上下文大小 × 缓存价：平均上下文 354,930 tokens，即每步约 0.35M × ¥2/M ≈ ¥0.71，与中位数吻合；同量换 GLM-5.3-Flash（0.8 / 0.23 / 2.8）为 ¥7.44，换 deepseek-flash 谷时（1 / 0.02 / 4）为 ¥1.53。
- 因此「一次性太贵」不是计价错，而是 **82 步 × 35 万上下文 × ¥2/M 缓存读** 的必然结果；能压缩的只有步数（会话长度 / 任务粒度）与模型档位。
#### 7.9 订阅估算一致性核查：明细与趋势逐位一致，订阅卡「本月估算」缺失（2026-11-29 追加）

- 核查方式：同一时刻（间隔 ≤0.6s）抓取 `/summary`、`/usage?range=all` 与 `daily.json` 三份快照对账；`opencode-go` 为 USD provider，估算价走 OpenRouter 路由表（设计口径：只有 USD provider 用路由价）。当次价：`deepseek-v4.1-flash` 0.051 / 0.018 / 0.567，`glm-5.3` 0.0699 / 0.0689 / 1.4（$/M，输入/缓存读/输出）。
- **用量统计一致**：`/summary` 明细、`/usage` 明细与 `daily.json` 聚合的 input / cacheRead / output / requests 三方一致（仅剩本会话进行中产生的 ±3 条请求活体漂移）。
- **明细估算一致**：账本复算 `deepseek-v4.1-flash` = $62.9791 vs `/usage` estimatedCost $62.98；趋势序列逐日 USD 桶与按日复算全部吻合（差 < 0.005，仅 11-29 因快照间隔差 $0.02）。
- **不一致点**：`/summary` 的 `opencode-go.usage.monthEstimate = 0`，而同数据在 `/usage` 合计 $89.89 —— P2 订阅卡「本月估算」行因此被前端 guard（`monthEstimate > 0` 才渲染）整个隐藏。详见 Issue #3。

### Issue #3 [待用户验证] 2026-11-29 订阅卡「本月估算」恒为 0，与明细估算口径分叉

#### 7.1 复现

- 当前：P2 订阅卡（OpenCode Go）不显示「本月估算」行；同数据的 P2 模型明细显示 `≈$62.98`（deepseek-v4.1-flash）与 `≈$26.91`（glm-5.3），P3 总费用 USD 估算桶 $89.89。
- 期望：订阅卡「本月估算」= 该 provider 各订阅行估算合计（D-02 已于 2026-11-20 拍板采纳：「显示才能判断套餐值不值」）。
- 影响：所有 2.1.0 之后记录的订阅行（`cost` 恒 0）都不出该行；用户只能去明细行逐个看估算。

#### 7.2 关键时序（问题定位）

```text
【第 1 步】正常口径：addRecord 对 kind=subscription 的行 cost=0、priced=subscription（REQ-12，2.1.0 起）
【第 2 步：★问题根源】buildSummary · accumulate：if (!billable) monthEstimate += num(row.cost) —— 读的是存量 cost
【第 3 步】触发链：2.1.0 之后订阅行 cost 恒 0 → monthEstimate 恒 0 → 前端 guard（monthEstimate > 0 才渲染）把整行隐藏
【对比】buildUsage · add 对非 api 行用 resolvePrice + costOf 现算 estimatedCost（2.4.0）→ 两端口径分叉
【修复】buildSummary 改为与 buildUsage 同口径现算（resolvePrice + costOf），monthEstimate 不再依赖存量 cost
```

#### 7.3 结论

- 根因：2.4.0 的 D-02 落地时 `monthEstimate` 取了存量 `row.cost`，而 REQ-12（更早的 2.1.0）已保证订阅行存量 cost 恒 0；两条需求各自正确、组合后字段失效。引入点：`src/core.js · buildSummary` accumulate 段。
- 已核实（live API，2026-11-29 23:4x）：`monthEstimate=0`、`monthCost=0`；账本复算合计 $89.8680 与 `/usage` totals.USD.estimated $89.89 一致（差值为快照间隔内本会话新增 glm-5.3 用量）。
- 当时验收未暴露的原因：e2e 断言的是「本月估算」渲染逻辑本身，真机复核当天（11-20）本机尚无 opencode-go 订阅行（首条 11-21 才出现），`monthEstimate=0` 时该行不渲染，断言与真机都看不到差异。

#### 7.4 修复实施（2026-11-29 已实施，随 `2.5.1-local.2`）

| 落点 | 内容 |
|---|---|
| `src/core.js · buildSummary · accumulate` | 对 `!billable` 行改为 `resolvePrice + costOf` 按当日 ts 现算并入 `monthEstimate`（与 `buildUsage · add` 完全同口径）；缺价行跳过不计 |
| `src/core.js · buildSummary` 两处调用点 | `accumulate` 追加 `dayTs = Date.parse(dayKey)`，峰谷模型按当日 00:00 闲时价，与 `/usage` 逐日口径一致 |
| `src/core.js` providers 映射 | `monthEstimate` 与 `monthCost` 同步 `round2`，与 `/usage` 明细逐位可对账 |
| `test/unit/core.test.mjs` | 新增用例：闲时价现算（误用 now 峰价会得 6.08 的反证）+ `/usage` parity 断言 |
| `scripts/e2e.mjs` | zhipu mock 带 `monthEstimate: 3.42`；断言订阅卡渲染「本月估算 ¥3.42」、无估算的卡不得出现该行 |

不变边界：`todayCost` / `monthCost` 语义未动（REQ-12）；`buildUsage` 估算链未动；前端 `monthEstimate > 0` guard 保留。

#### 7.5 不改的位置与理由

- `buildUsage · add` 估算链：已与账本逐位一致，不动。
- 前端 `monthEstimate > 0` guard：修复后自然出线，保留可隐藏零值行的行为。
- REQ-12 主口径：订阅行不计入 cost / 预算，`monthEstimate` 仍为只读参考值。

#### 7.6 验收

- L1：`npm test` 198 用例——197 通过 + 1 有意跳过（Release notes 不适用本地版），0 失败。
- L2/L3：`npm run e2e` 通过，含新增订阅卡「本月估算」断言。
- 真机数据预核验（重启前，用本仓代码直跑真实 `daily.json`）：`monthEstimate = 90.15` == `/usage` USD estimated `90.15`（deepseek-v4.1-flash $62.98 + glm-5.3 $27.17），`monthCost` 保持 0。
- 发布：随 `2.5.1`（2026-11-30）正式发布；本地包 `2.5.1-local.2` 已由正式版取代。
- 待用户验证：重启宿主后 P2 订阅卡（OpenCode Go）应显示「本月估算 $90.2x」（数值随用量与 OpenRouter 价目波动）。
- 剩余风险：估算随 OpenRouter 价目波动，验收只对「两端口径一致」负责，不对绝对金额负责。

