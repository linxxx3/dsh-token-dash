# provider 区域切换（GLM / Kimi / Qwen）

> 状态：待验收<br>
> 创建时间：2026-12-05<br>
> 更新时间：2026-12-05<br>
> 关联逻辑根：`dsh-token-dash`（`src/quota-sources.js` / `src/providers.js` / `src/adapters.js` / `src/store.js` / `client.js` / `index.js`）<br>
> 关联资料：[`feature_minimax_subscription.md`](../archived/feature_minimax_subscription.md)（区域字段先例 / 唯一例外）、[`design.md`](../../design.md)（§Provider 源表 / §三层归属）、[`ui-design.md`](../../ui-design.md)（§5.4）

## 〇、前置事实

### 0.1 代码现状

| 事实 | 证据 |
|---|---|
| 区域字段已存在：`prefs.providerRegion`（只收 cn / global）、`ProviderSnapshot.region(s)`、P3 `RegionChip`（无区域不渲染 / 单区只读 / 双区循环写 prefs） | `src/store.js · normalizeRegionMap`、`src/adapters.js · toSnapshot`、`client.js · RegionChip` |
| 但 `regions` 只有 MiniMax 声明，且它的值来自「探测命中的区域」，不是静态能力声明 | `src/quota-sources.js · PROVIDER_SOURCES`、`src/adapters.js · regionCandidates` |
| GLM / Kimi / Qwen 都是 `LEGACY_READERS`，不经过声明式 `quota.regions` 链路 | `src/adapters.js · readSource / LEGACY_READERS` |
| GLM：固定 `https://bigmodel.cn/api/monitor/usage/quota/limit`、币种写死 CNY、裸 Key（不加 Bearer）；解析只看 `data.limits`，不读 `code` / `success` | `src/adapters.js · GLM_QUOTA / glm / parseGlmQuota` |
| Kimi：`api.kimi.com/coding/v1/usages`（带 `KIMI_UA`）+ 余额 `api.moonshot.cn`、币种写死 CNY、Bearer、snake_case 与 camelCase 双命名 | `src/adapters.js · KIMI_USAGES / KIMI_UA / parseKimiQuota` |
| Qwen：已按凭据名切币种（`DASHSCOPE_INTL_API_KEY` → USD），但不产出 `region` / `regions`，且不发任何请求（余额不支持） | `src/adapters.js · qwen` |
| P3 订阅卡有徽标位；按量卡（`token-dash-budget-table`）头部只有名称 + `[ API 用量 ]`，没有徽标位 | `client.js · QuotaTable / BudgetTable` |
| 币种传导已就绪：计价与展示都按「prefs 声明 > 快照 `currency` > registry」取值，adapters 只要输出区域币种即可 | `index.js · currencyOf`、`src/core.js · usageCurrency / currencySourceOf` |
| 切区已能立即生效：`PUT /prefs` 会 `clearProviderCache()`，区域变化另清 MiniMax 的 pin | `index.js · PUT /prefs` |
| 凭据名现状：GLM 读 `ZHIPU_API_KEY` / `GLM_API_KEY` / `ZAI_API_KEY`，未含宿主 `zai-coding-cn` 槽位的 `ZAI_CODING_CN_API_KEY` | `src/adapters.js · glm`、`README.md` 支持表 |
| 别名把区域折叠：`zai-coding` / `zai-coding-cn` → `zhipu`，`kimi-coding` → `moonshot`，`minimax-cn` → `minimax` | `src/providers.js · ALIASES` |

### 0.2 外部事实

| 事实 | 来源 |
|---|---|
| GLM 两区：国内 `open.bigmodel.cn` / `bigmodel.cn`，国际 `api.z.ai`；路径同为 `/api/monitor/usage/quota/limit`，`authorization` 直传完整 API Key，不加 Bearer | [ZCode 官方接入文档](https://github.com/zai-org/ZCode/blob/main/docs/bigmodel-coding-plan-usage-quota.md) |
| **同一个 Key 两个 host 都能查**，结构与路径一致，主要差异是 `msg` 文案语言 → 探测拿不到区域信息 | 同上 |
| GLM 无 Key 时两区 host 均返回 HTTP `200` + `{"code":1001,...}`：鉴权与区域不符都是业务码 | 本仓 2026-12-05 实测（`open.bigmodel.cn` / `bigmodel.cn` / `api.z.ai`） |
| 社区插件把区域做成**手动设置**，切换后默认凭据名跟随；并主张「Key 必须与区域匹配」、GLM 鉴权失败是 `200` + `body.code=401` | [dsh-quota-hub](https://github.com/DarkDarkdDarkWine/dsh-quota-hub)（README「配置」/「接口约定」） |
| 成熟供应商管理器把区域做成**独立预设**：`Kimi` / `Kimi Global`、`Kimi For Coding` / `Kimi For Coding Global`，「智谱 GLM（+ 英文站）」「MiniMax（+ 英文站）」「StepFun（+ 英文站）」，并修过「国际站余额错显 CNY」 | cc-switch `docs/guides/codex-kimi-routing-guide-zh.md`、`docs/release-notes/v3.16.x-zh.md`（本地参考副本，未入库） |
| 宿主同源的 provider 槽位即区域：`zai` → `ZAI_API_KEY` + `api.z.ai`；`zai-coding-cn` → `ZAI_CODING_CN_API_KEY` + `open.bigmodel.cn`；`kimi-coding` → `KIMI_API_KEY` + `api.kimi.com`；`moonshotai` / `moonshotai-cn` → `api.moonshot.ai` / `api.moonshot.cn`（同用 `MOONSHOT_API_KEY`）；`minimax` / `minimax-cn` → `api.minimax.io` / `api.minimaxi.com` | [pi providers](https://github.com/earendil-works/pi/tree/main/packages/ai/src/providers) |
| GLM 国内套餐人民币计价，Z.AI 国际站美元计价 | [Z.AI DevPack](https://docs.z.ai/devpack/overview) |
| Kimi Code 两区：国内 `api.kimi.com/coding/v1`，国际 `api.kimi.ai/coding/v1`；区域由 env / 登录 host / OAuth key / marker 文件逐级决定，默认国内 | [kimi-code · region.ts](https://github.com/MoonshotAI/kimi-code/blob/main/packages/oauth/src/region.ts) |
| Kimi usages 鉴权失败是 HTTP `401`（与 GLM 恒 `200` 相反）；两区 host 均可达 | 本仓 2026-12-05 实测 |
| Kimi 开放平台余额：国内 `api.moonshot.cn`，国际 `api.moonshot.ai`；Kimi API、Kimi Code、会员是三套独立产品 | [Kimi 余额文档](https://platform.moonshot.ai/docs/api/balance)、[magpie Kimi 说明](https://usemagpie.ai/docs/zh/kimi) |
| 三家都没有「从 Key 自动识别区域」的官方能力；Kimi 的区域只存在于登录态，宿主插件读不到（BND-07） | 官方文档 / CLI 均未提供；`region.ts` 的决议输入全部是本机状态 |

### 0.3 待验证

- GLM：无效 Key / 跨区 Key 的 body 业务码取值（社区记为 `code:401`，本仓只实测到「缺 Header = 1001」）与 `success` 字段是否恒有——决定失败分类边界。
- GLM：认证头能否接受 `Bearer` 前缀（ZCode 明确「加 Bearer 会失败」，dsh-quota-hub 2026-10 实测写的是 `Bearer <key>`）；本仓现用裸 Key。
- Kimi：`api.kimi.ai` 是否接受 API Key（宿主 pi 只有 `kimi-coding` 国内槽位）；若不可用，切到国际区只会得到鉴权失败卡。
- z.ai / Kimi 国际套餐在 USD 下的估算价目（当前无数据，估算会显示未定价）。

## 一、需求

| ID | 优先级 | 需求 / 边界 / 风险 | 成功信号 |
|---|---|---|---|
| REQ-01 | P0 | 区域能力通用化：一张 `REGION_PROFILES` + 一个 `resolveRegion`；provider 静态声明 `regions` 与 `hint` | 新增 provider 只加数据行，不写区域分支 |
| REQ-02 | P0 | GLM 双区：CN = `open.bigmodel.cn`（备 `bigmodel.cn`）+ CNY，国际 = `api.z.ai` + USD；凭据名 `ZAI_CODING_CN_API_KEY` → cn、`ZAI_API_KEY` → global、`ZHIPU_API_KEY` / `GLM_API_KEY` → cn | 两类账号各自出卡，币种与 host 正确 |
| REQ-03 | P0 | Kimi 双区：CN = `api.kimi.com` + `api.moonshot.cn` 余额，国际 = `api.kimi.ai` + `api.moonshot.ai`；Key 不编码区域，默认 cn | 切区后 quota 与余额 host 同步 |
| REQ-04 | P1 | 徽标通用：订阅卡与按量卡共用同一个 `RegionChip`，三态「自动 / 国内 / 国际」写 `prefs.providerRegion`；无 `regions` 的 provider 不渲染 | GLM / Kimi / Qwen / MiniMax 一套控件 |
| REQ-05 | P1 | 区域决定币种与估算口径；不换算、不混币 | 国内卡 CNY、国际卡 USD（缺价则未定价） |
| REQ-06 | P1 | 可观测：`adapter.{glm,kimi,qwen}.*` 记录 region / host / source / errorKind（GLM 带 bodyCode） | 能区分「没 Key」「区域切错」「字段解析失败」 |
| REQ-07 | P0 | 回归：MiniMax 探测与徽标、其余 5 家、P1/P2 布局不变 | 测试全绿、无额外控件 |
| REQ-08 | P0 | 鉴权失败分类分口径：GLM 读 body 业务码、Kimi 读 HTTP `401` / `403`，均归 `auth` | 失败卡与日志能区分「鉴权」与「结构变了」 |
| REQ-09 | P0 | Qwen 并入同一机制：凭据名决定区域与币种，替换 adapter 内写死的 USD 判断 | Qwen 卡币种与徽标跟区域一致 |
| BND-01 | 边界 | 不碰 Kimi 身份头 / 字段解析 | 已由归档稿 Issue #1 修复，本计划只接区域 |
| BND-02 | 边界 | **不做区域探测**（MiniMax 例外，见 BND-08）；不读 baseURL / 域名指纹 / 宿主配置 / 登录态 | 区域只有三个来源：prefs / 凭据名 / 默认 |
| BND-03 | 边界 | 不做双卡；同一 provider 仍一张卡，靠徽标切区 | 卡片数不随 Key 数增长 |
| BND-04 | 边界 | P1 / P2 不新增区域控件；只消费 VM 结果 | P1 / P2 布局不变 |
| BND-05 | 边界 | 不改 `pricing.js` / `match.js`；USD 缺价就未定价 | 不伪造价格 |
| BND-06 | 边界 | 不新增 prefs 键（复用 `providerRegion`）；不做汇率换算 | 设置区仍三行 |
| BND-07 | 边界 | 不读 env / 文件 / Cookie，不存 Key | 只走 `credentials.resolve` |
| BND-08 | 边界 | MiniMax 保留现有 `quota.regions` 探测 / pin / paygo，不迁入新机制 | 探测只此一家，不扩散 |
| RSK-01 | 风险 | GLM 同 Key 两 host 通吃：切错区不报错，只错币种 | 徽标必须显示当前区域；日志带 region |
| RSK-02 | 风险 | Kimi Key 不编码区域，默认 cn 可能错 | 一键切区即可纠正，失败有鉴权卡兜底 |
| RSK-03 | 风险 | 切到无凭据区得到失败卡 | 卡片显示鉴权失败 + 可切回；不隐藏该区、不做可用性推导 |
| RSK-04 | 风险 | USD 套餐无价目，估算恒未定价 | 明确文案；补价目另立 feature |
| RSK-05 | 风险 | 切区造成同一 provider 双币（历史行不回溯） | 属预期；徽标与日志可解释 |
| RSK-06 | 风险 | Qwen 无窗口无余额，切区只改币种，用户可能看不出来 | 徽标显示区域；P3 卡币种符号随之变化 |

## 二、设计

### 2.0 结构

```text
quota-sources.js  REGION_PROFILES（cn / global：quota hosts、balanceHost、currency）+ 源行 regions / hint
providers.js      保持单值 currency（兜底），不引入区域分支
adapters.js       resolveRegion（prefs → 凭据名 → cn）+ pickKey；glm / kimi / qwen 换 host 与币种
                  MiniMax 为例外：保留 quota.regions 探测 / pin / paygo，不接入 resolveRegion
store.js          providerRegion 已存在（复用）
client.js         RegionChip 复用；新增按量卡头部渲染位
pricing           不改；USD 缺价即未定价
```

### 2.1 现状与目标

**现状**：GLM / Kimi / Qwen 固定 CN host、币种写死；GLM 国际账号能查到数但币种被写成 CNY，Kimi 国际 Key 可能直接 401，Qwen 只靠凭据名换币种且没有区域标识。

```mermaid
flowchart TD
  K["zhipu / moonshot / qwen Key"] --> L["legacy reader：固定 CN host + 写死币种"]
  L --> Q["窗口 / 余额 / 仅用量"]
  Q --> C["P3 卡（无区域标识）"]
```

**目标**：

```mermaid
sequenceDiagram
  autonumber
  participant C as client
  participant H as host
  participant A as adapters
  participant S as 区域 host
  C->>H: PUT /prefs { providerRegion }
  H->>H: clearProviderCache()
  C->>H: GET /summary
  H->>A: readProviders（glm / kimi / qwen）
  A->>A: region = prefs.providerRegion ?? 凭据名 hint ?? cn
  A->>A: 选凭据 = hint 命中该区的 Key，否则第一把已配置凭据
  A->>S: GET 该区 quota / balance（Qwen 无请求）
  S-->>A: 数据 / 错误
  A-->>H: snapshot region / regions / currency
  H-->>C: P3 卡 + 区域徽标
```

### 2.2 契约

| 项 | 定义 |
|---|---|
| `REGION_PROFILES` | `{ [providerId]: { cn: { currency, quota[], balanceHost? }, global: {...} } }`；纯数据，放源表旁边 |
| `regions` | 源行静态声明支持的区域（GLM / Kimi / Qwen 恒 `[cn, global]`）；无该字段 = 不支持区域 |
| `hint` | 凭据名 → region 的静态映射；未命中 = 无 hint |
| 区域来源 | `prefs.providerRegion[id] ?? hint(第一个命中的凭据名) ?? cn`；不做探测、不做 pin |
| 凭据选择 | `hint === region` 的凭据优先；该区没有对应凭据时用第一把已配置凭据（切错区由鉴权失败暴露） |
| 快照 | 复用 `region` / `regions` / `currency`，新增只读 `regionSource`（manual / hint / default）；`regions` 为静态声明，不再是探测结果 |
| UI | 复用 `RegionChip`；订阅卡与按量卡同一组件，`provider.regions` 决定是否渲染 |
| 币种传导 | adapters 输出的 `currency` 经 `index.js · currencyOf` 与 `core.js · usageCurrency` 自动进入计价与展示，不改 `pricing.js` |
| 失败分类 | GLM 先判 `code` / `success`（`1001` / `401` → `auth`），Kimi 用 HTTP `401` / `403`；其它错误照旧归类，不改区域 |
| 日志 | `adapter.{glm,kimi,qwen}.region.pick` / `region.auth-fail`（含 host / source / bodyCode） |

### 2.3 数据

| provider | cn | global | 凭据名 hint | 有无请求 |
|---|---|---|---|---|
| GLM | `open.bigmodel.cn`（备 `bigmodel.cn`），`/api/monitor/usage/quota/limit`，裸 Key，CNY | `api.z.ai`，同 path，裸 Key，USD | `ZAI_CODING_CN_API_KEY` → cn；`ZAI_API_KEY` → global；`ZHIPU_API_KEY` / `GLM_API_KEY` → cn | 有 |
| Kimi | quota `api.kimi.com/coding/v1/usages`（带 `KIMI_UA`），余额 `api.moonshot.cn`，Bearer，CNY | quota `api.kimi.ai/coding/v1/usages`，余额 `api.moonshot.ai`，Bearer，USD | `KIMI_API_KEY` / `KIMI_CODING_API_KEY` → cn；无国际槽位名 | 有 |
| Qwen | 无请求，CNY | 无请求，USD | `DASHSCOPE_INTL_API_KEY` → global；`DASHSCOPE_API_KEY` / `QWEN_API_KEY` → cn | 无 |
| MiniMax（例外） | 探测命中 cn | 探测命中 global | `MINIMAX_CN_API_KEY` / `MINIMAX_API_KEY` | 有 |

- 优先级：`prefs.providerRegion` → 凭据名 hint → cn；三者都不需要发请求就能得出。
- 不探测：GLM 同 Key 两 host 都能查且失败恒 `200`，Kimi 的 `401` 只说明 Key 不对（不说明该去哪），Qwen 根本不发请求——三家都没有可靠的响应信号。
- 币种与估算：区域决定 `currency`；USD 走路由表，z.ai 无价目即未定价，不做换算。
- 历史行不回溯：切区只影响之后入账的行，已落盘的 CNY 行不会变 USD。
- 切区立即生效：`PUT /prefs` 已 `clearProviderCache()`，无需等待 TTL。

### 2.4 陷阱

| 项 | 约束 |
|---|---|
| GLM 恒 200 | 鉴权 / 区域不符都以 `200` + `code` 返回，任何「只看 HTTP 状态」的实现都判不出错，必须读 body |
| GLM 通吃 | 同 Key 两 host 都能查：切错区只错币种、不报错，所以徽标必须显示当前区域 |
| Bearer 争议 | ZCode 明确裸 Key，社区实测写的是 Bearer；保持裸 Key，真实 Key 复核后再定，不两种都试 |
| Kimi 404 | 身份头 / 双命名已由 Issue #1 修复；404 不再默认归因身份头，按普通失败处理，不换区 |
| region 取值 | `normalizeRegionMap` 只收 `cn` / `global`，新增区域 id 会被静默丢弃 |
| 静态 regions | 徽标对 GLM / Kimi / Qwen 恒为三态，不再按「哪些区有 Key」推导；切到无凭据区会失败，属预期 |
| 按量卡布局 | 徽标只在 `provider.regions` 存在时渲染，其余按量 provider（DeepSeek / OpenRouter / OpenCode / Command Code / Ollama）头部不变 |
| Qwen 无请求 | 切区只改币种与估算选表；没有窗口可刷新，不要据此判断「没生效」 |
| 别名 | `zai-coding` / `zai-coding-cn` 折叠成 `zhipu` 后看不出区域；只能靠凭据名区分，别在别名层猜 |
| MiniMax 例外 | 它走探测，`regions` 可能只有单区 → 徽标只读；不要把 GLM / Kimi 的逻辑塞给它 |
| USD 估算 | 缺价即未定价，不拿 CNY 价套 USD |

### 2.5 日志

| 事件 | 级别 | 字段 |
|---|---|---|
| `adapter.{glm,kimi,qwen}.region.pick` | info | region / host / source（manual / hint / default） |
| `adapter.{glm,kimi,qwen}.region.auth-fail` | warn | region / host / errorKind / bodyCode（GLM） |
| `adapter.{glm,kimi}.quota.*` | 沿用 | region / windows / errorKind |
| `adapter.kimi.balance.*` | info / warn | region / amount / statusCode |

### 2.6 代码骨架（施工时按此展开 diff）

```text
quota-sources.js
  REGION_PROFILES = {
    cn:     { currency: cny, quota: [host, fallback?], balanceHost: moonshot-cn },
    global: { currency: usd, quota: [host, fallback?], balanceHost: moonshot-global },
  }
  zhipu    { regions: [cn, global], hint: { ZAI_CODING_CN_API_KEY: cn, ZAI_API_KEY: global } }
  moonshot { regions: [cn, global], hint: {} }
  qwen     { regions: [cn, global], hint: { DASHSCOPE_INTL_API_KEY: global } }

adapters.js
  resolveRegion(source, keys, prefs) -> { region, source }
    region := prefs.providerRegion[source.id] ?? keys.map(k => source.hint[k.name]).find(Boolean) ?? cn
    source := manual | hint | default

  pickKey(keys, source, region) -> key      // hint 命中该区的优先，否则 keys[0]
  regionProfile(region) -> { currency, quota, balanceHost }

  glm(ctx, prefs)              host / currency 随 region；先判 body.code（1001 / 401 -> auth）
  kimiCodingQuota(ctx, prefs)  quota host 随 region；kimi(ctx, prefs) 余额 host 随 region
  qwen(ctx, prefs)             region 决定 currency；无请求

  MiniMax（例外）：保留 regionCandidates / fetchRegion / readPaygoBalance，不动

日志 adapter.{glm,kimi,qwen}.region.pick / .auth-fail：region、host、source、bodyCode
```

## 三、实现计划

### 3.0 开发改动总览（计划）

| ID | 类型 | 文件 | 改动 | 验证 |
|---|---|---|---|---|
| CHG-01 | 修改 | `src/quota-sources.js` | 新增 `REGION_PROFILES`；zhipu / moonshot / qwen 源行补静态 `regions` + `hint`；GLM 凭据 refs 补 `ZAI_CODING_CN_API_KEY` | L1 契约 |
| CHG-02 | 修改 | `src/adapters.js` | 新增 `resolveRegion` / `pickKey` / `regionProfile`；`glm` / `kimi` / `qwen` 按区域取 host 与币种；GLM 业务码归 `auth`；日志带 region / source | L1 |
| CHG-03 | 修改 | `client.js` | 按量卡头部复用 `RegionChip`（仅 `provider.regions` 存在时渲染）；订阅卡行为不变 | L3 e2e |
| CHG-04 | 测试 | `test/unit/*` / `scripts/e2e.mjs` | 四家区域 fixture、币种、手动切换、按量卡徽标、回归 | 全量 |
| CHG-05 | 文档 | `docs/design.md` / `docs/ui-design.md` / `README*` / `CHANGELOG.md` | 区域能力、支持表、变更 | 走查 |
| CHG-06 | 配置 | `package.json` | description 补「GLM / Kimi / Qwen 可在卡顶切换国内 / 国际站」 | 走查 |

> **施工结果（2026-12-05）**：CHG-01 ~ CHG-06 全部落地。`npm test` 221 用例 / 220 通过 / 1 有意跳过 / 0 失败；`npm run e2e` UI assertions passed（新增按量卡徽标三态与「无区域不渲染」断言）。真实 Key 手测未执行，见 §五。 |

### 3.1 待施工落点

- CHG-01：`REGION_PROFILES` 放 `quota-sources.js`（与 `PROVIDER_SOURCES` 同源）；`providers.js` 仍只留单值 `currency` 作兜底，不加区域分支。MiniMax 的 `quota.regions` 不迁入这张表（BND-08）。
- CHG-02 凭据名：`resolveKey` 已返回 `{ value, name }`，直接把 `name` 当 hint，不新增调用链；`readProviders(ctx, prefs, cache)` 拿不到事件的原始 route 名（如 `zai-coding-cn`），本期不做（D-08）。
- CHG-02 凭据顺序：GLM 现有 refs 顺序保持不变，`pickKey` 按「hint 命中该区优先，其余取第一把」选择；Kimi 只有国内槽位名，默认 cn。
- CHG-02 GLM 鉴权：现在业务码失败被记成 `quota.parse`，必须先加业务码判定，否则「区域切错」与「响应结构变了」在同一条日志里分不开。
- CHG-02 余额：Kimi 余额 host 随区域；GLM / Qwen 无余额请求。
- CHG-03：按量卡头部只加一个条件渲染的 `RegionChip`，不新增样式；无 `regions` 的 provider 头部与现状逐像素一致。
- CHG-03 立即生效：区域写入后靠既有 `clearProviderCache()` 生效，不新增清缓存逻辑。
- 施工时本表扩成逐文件 diff（按 plan-workflow §3.1 要求）。
- 测试清单（CHG-04 展开）：L1 —— 凭据名 hint 映射、手动覆盖 hint、无 hint 落 cn、`pickKey` 选到对应区的凭据、GLM `200` + `code:1001` 归 `auth`、Kimi `401` 归 `auth`、区域币种进入 VM、Qwen 凭据名换币种且不发请求、无 `regions` 的 provider 不产出 `region`；e2e —— 订阅卡与按量卡各一条徽标断言（三态循环、重启后保持）、无 `regions` 的卡不出现徽标。
- 回写清单（CHG-05 展开）：`docs/design.md` §Provider 源表补 `regions` / `hint` / `REGION_PROFILES` 与「MiniMax 例外」；`docs/ui-design.md` §5.4 区域徽标适用范围从 MiniMax 扩到 GLM / Kimi / Qwen 并写明按量卡位置；`README.md` / `README.en.md` 支持表补区域列与 `ZAI_CODING_CN_API_KEY`；`CHANGELOG` 写可见变化。

### 3.2 阶段与门禁

1. **阶段 A（机制 + GLM）**：`REGION_PROFILES` / `resolveRegion` / `pickKey`、GLM host 与币种、业务码归类、日志 → L1。
2. **阶段 B（Kimi）**：quota 与余额 host 随区域（身份头已由 Issue #1 修复）→ L1。
3. **阶段 C（Qwen + 按量卡徽标）**：Qwen 凭据名映射；`BudgetTable` 头部接 `RegionChip` → L1 + e2e。
4. **阶段 D（回归）**：MiniMax 探测与徽标零回归、其余 5 家头部不变、P1 / P2 布局不变 → `npm test` + `npm run e2e`。

每阶段：`npm test`；UI 阶段加 `npm run e2e`；真机手测需国内 / 国际各一把 Key（GLM、Kimi 至少各一把）。

## 四、不改动 / 边界

- 不改 MiniMax 的区域探测 / pin / paygo（唯一例外）。
- 不改 Kimi 身份头与字段解析（Issue #1 已修，不在本计划范围）。
- 不改 P1 / P2 布局；P3 只加已有徽标，不新增样式与控件。
- 不改计价链；USD 缺价保持未定价，不做汇率换算。
- 不做双卡、不读 baseURL / 域名 / env / 登录态。
- 不新增 prefs 键；设置区仍三行。

## 五、验收

| 项 | 来源 | 验证方式 | 结果 |
|---|---|---|---|
| 凭据名 hint：`ZAI_CODING_CN_API_KEY` → CN 卡、`ZAI_API_KEY` → 国际卡 | REQ-02 | L1 凭据名 fixture | 通过（L1：默认 cn / hint，手动切 global 换 host 与凭据） |
| GLM 国内 / 国际各自 host、币种、窗口 | REQ-02 | L1 + 真实 Key | 部分：L1 通过（`open.bigmodel.cn` / `api.z.ai`）；真实 Key 待手测 |
| Kimi 国内 / 国际各自 quota 与余额 host | REQ-03 | L1 + 真实 Key | 部分：L1 通过（`api.kimi.ai` / `api.moonshot.ai`）；真实 Key 待手测 |
| Qwen 凭据名 → 区域 → 币种，且不发请求 | REQ-09 | L1 | 通过（L1：0 次请求，USD / CNY 与 region 同步） |
| 徽标三态循环（自动 → 国内 → 国际）、写 prefs、重启保持、切区立即生效 | REQ-04 | L1 prefs + e2e | 通过（e2e：Qwen 三态循环回自动并回写 prefs） |
| 按量卡出现徽标；无 `regions` 的按量卡头部不变 | REQ-04 / BND-04 | e2e | 通过（e2e：`token-dash-region-qwen` 存在、`-deepseek-official` 不渲染） |
| 单区只读仍成立（MiniMax 单 Key 场景） | BND-08 | e2e | 通过（MiniMax 既有断言未改） |
| 区域 → 币种 → 估算选表（USD 走路由表；z.ai 无价目即未定价）；历史行币种不变 | REQ-05 / RSK-05 | L1 buildSummary + 切区后复算 | 部分：币种进 VM 已由 L1 覆盖；切区后估算选表未加专门用例（遗留） |
| 日志能区分 region / host / source / 鉴权失败 | REQ-06 | 日志断言 | 通过（L1：region.pick 的 host / source，auth-fail 的 bodyCode） |
| GLM 业务码、Kimi `401` 均归 `auth`，不落 `parse` | REQ-08 | L1 | 通过（L1：1001 / 401 → auth，1211 → business） |
| MiniMax 探测与徽标零回归；其余 5 家不变；P1 / P2 布局不变 | REQ-07 | `npm test` + `npm run e2e` | 通过（221 用例 / 220 通过；e2e passed） |

## 六、遗留

| 项 | 去向 |
|---|---|
| GLM 鉴权头（裸 Key vs Bearer）与无效 Key 的业务码 | 真实 Key 复核后回写 §0.3 与日志分类，不改变「不探测」结论 |
| Kimi 国际区是否接受 API Key | 若不可用，切过去只是鉴权失败卡 + 日志；文案是否需要提示「该区可能仅支持 OAuth」待定 |
| USD 订阅估算 | 需计价链支持 USD 内置目录，另立 feature |
| 区域化价格页链接 | 需 VM `pricingLinks` 增加区域维度，暂不做 |
| P2 只读区域标识 | 可后续加一行小字，不在本计划 |
| MiniMax 探测是否收敛为统一机制 | 本计划明确保留为例外；若要收敛，单独立项，并先补真实 Key 验证 |
| MiniMax 国内 host：社区与宿主同源用 `api.minimaxi.com`，本仓用 `www.minimax.cn` + `api.minimax.cn`（2026-12-05 实测三处均可达） | 是否补 `api.minimaxi.com` 作同区备域，另开 MiniMax 条目 |

## 七、日志速查

- LogCategory：`adapter.glm` / `adapter.kimi` / `adapter.qwen`
- 前缀：`[TD:adapter.glm]` / `[TD:adapter.kimi]` / `[TD:adapter.qwen]`
- 排障顺序：region → host → source（manual / hint / default）→ errorKind / bodyCode → 窗口或余额
- `source=default` 且区域明显不对：说明凭据名没被识别，检查是否用了宿主槽位名（如 `ZAI_CODING_CN_API_KEY`）

## 八、决策

| ID | 决策 | 理由 |
|---|---|---|
| D-01 | 复用 `providerRegion` / `region(s)` / `RegionChip`，不另造体系 | 字段与控件已在 MiniMax 上跑通 |
| D-02 | **统一路线**：区域 = 开关（prefs）> 凭据名 hint > cn；不探测、不 pin、不跨区重试 | 三家都没有可靠响应信号；显式选择与社区做法一致，维护面最小 |
| D-03 | MiniMax 保留现有探测，作为唯一例外，不扩散也不迁移 | 它的 Key 名历史有歧义（`MINIMAX_API_KEY` 既可能是国内），且已发布，改动收益不抵回归风险 |
| D-04 | 徽标放 P3，订阅卡与按量卡共用同一组件 | 区域是账户级设置；一个控件避免两套交互 |
| D-05 | Qwen 并入同一机制 | 它已经靠凭据名换币种，只是没接进区域元数据；并入后机制同时覆盖订阅与按量 |
| D-06 | 不补 USD 价目 | 计价链改造另立 feature |
| D-07 | 鉴权失败分口径：GLM 读 body 业务码、Kimi 读 HTTP 401 / 403 | 两家线上语义相反，一套 HTTP 判定必然漏一半 |
| D-08 | 区域来源只做凭据名，不引入原始 route 名 | route 名在 adapter 入参不可见，改调用链收益不抵成本 |
| D-09 | 币种不新增传导代码 | `currencyOf` / `usageCurrency` 已是「声明 > 快照 > registry」 |
| D-10 | GLM CN 主域取 `open.bigmodel.cn`（备 `bigmodel.cn`），凭据名扩到 `ZAI_CODING_CN_API_KEY` | 与宿主 pi、社区插件一致；否则配了 `zai-coding-cn` 槽位的用户 GLM 卡直接不出 |
| D-11 | 静态 `regions` 不按 Key 推导可用区 | 避免 Kimi 这种无 hint 的死角；切错区由鉴权卡暴露，可一键切回 |

## 九、自测反馈台

> 暂无 Issue。