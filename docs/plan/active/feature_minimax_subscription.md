# MiniMax 订阅套餐（Token Plan / M Plan）用量显示

> 状态：待验收<br>
> 创建时间：2026-12-04<br>
> 更新时间：2026-12-05<br>
> 进度：CHG-01~15 已落地；L1 213 pass / 1 skipped、e2e 通过；本地包 `2.6.0-local.2` 已装 desktop profile；MiniMax 待真实 Key 验收；反馈区 Issue #1 待用户验证（L1 通过）、Issue #2 / #3 已修复（e2e）<br>
> 关联逻辑根：`dsh-token-dash`（`src/quota-sources.js` / `src/adapters.js` / `src/providers.js` / `src/store.js` / `client.js`）<br>
> 关联资料：[`design.md`](../../design.md)（§Provider 源表）、[`ui-design.md`](../../ui-design.md)（§5.4）

## 〇、前置事实

| 事实 | 结论 |
|---|---|
| 链路 B 源表 | 声明式，9 家；新增一家 = 表行 + `parse` + registry |
| 读取链 | 凭据解析 → 区域候选 → 区内主/备域 → `parse` → 窗口归一（0–3）→ `toSnapshot`；缓存 60s / 10s，429 沿用旧值 |
| 凭据 | 只走 `ctx.credentials.resolve`；不读 env / 文件 / Cookie |
| 订阅渲染 | 只消费 `windows[{key,usedPercent,resetAt}]`；P1 / P2 / P3 四处空态共用文案 |
| kind | `subscription` 行 `cost=0`；由 `billingModes → 快照 mode → 固化 → registry → api` 判定 |
| 社区价目 | 启动整表替换内置表（246 模型）；v154 已含 MiniMax CNY 价，在线估算零改动；`contextTiers` 未解析 |
| 额度接口 | `GET {host}/v1/token_plan/remains`，Bearer；CN `www.minimax.cn` / 国际 `www.minimax.io`，`api.*` 为备域 |
| 判据 | 无鉴权也回 HTTP 200 + `base_resp.status_code=1004`（实测 6 域名）；成功只看业务码 |
| 窗口 | Go/Explore/Build 通用模型 5h + 周；M4/图片/视频只吃周；Scale 仅周 |
| 区域识别 | 官方 CLI 两区探测，成功 = HTTP ok 且业务码 0；官方支持从 Key 自动识别 |
| Key 类型 | `sk-cp-` 订阅；`sk-api-` 按量，余额走 `/account/query_balance` |
| 待验证 | 完整 schema 未公开；Scale 的 5h 表现；`minimax-en` 是否共用 `MINIMAX_API_KEY`；真实 Key 手测 |

## 一、需求

| ID | 需求 / 边界 / 风险 | 成功信号 |
|---|---|---|
| REQ-01 | MiniMax 订阅接入链路 B：P3 卡 / P1 / P2 显示 5h + 周 | 配 Key 后三处出数值 |
| REQ-02 | 区域零配置：只填 Key，两区探测，命中区决定端点与币种 | 任意槽位填 Key 都能出卡 |
| REQ-03 | `used = 100 - remaining`；status=2 强制 100%；status=3 不出窗 | 42.5% 剩余 → 57.5% |
| REQ-04 | HTTP 200 + 业务码非 0 视为失败，1004 归 auth；不渲染 0% | 错 Key 出失败卡 + auth 日志 |
| REQ-05 | 区内备域回退；鉴权失败才换区 | 主域故障仍出数 |
| REQ-06 | 全窗不限量显示「不限量」 | 两窗 status=3 文案正确 |
| REQ-07 | 默认 subscription → cost 0、不进预算 | 订阅账号无预算环 |
| REQ-08 | 429 / 异常保留旧快照并标 stale | 卡片不消失 |
| REQ-09 | 别名 + 模型前缀归属 | 用量落 MiniMax |
| REQ-10 | `adapter.minimax.*` 日志带 region / statusCode | 可区分没 Key、错区、业务码 |
| REQ-11 | 9 家契约 + 其余 8 家零回归 | 测试通过 |
| REQ-12 | `sk-api-` 自动查余额，按 api 卡展示 | 不出订阅卡 |
| REQ-13 | 双 Key 时 P3 徽标可切区，单 Key 只读 | 切换回写 prefs |
| REQ-14 | 文档同步 | 无「8 家」残留 |
| BND-01 | 不显示档位名 | 无稳定字段 |
| BND-02 | 只取 `general` 桶 | 次数额度不进百分比 |
| BND-03 | 不做 USD 估算、不换算 | USD 未定价 |
| BND-04 | 不改 pricing / match / catalog | diff 只落本计划 |
| BND-05 | 只新增 `providerRegion` 一个 prefs 键 | 设置仍三行 |
| BND-06 | 不读 env / 文件 / Cookie，不存 Key | 只经 credentials |
| BND-07 | 单卡；双 Key 靠徽标切区 | 卡片数不随 Key 增长 |
| BND-08 | 不实现旧 `/coding_plan/remains` | 只用 token_plan |
| BND-09 | 不做离线目录价兜底 | 社区表失败按未定价 |
| RSK-01 | Key 与槽位区域不符 | 自动换区并 pin |
| RSK-02 | 把 200 当成功 | 单测锁业务码 |
| RSK-03 | 计数桶当百分比 | 只取 general |
| RSK-04 | 不限量当 0% / 100% | status=3 跳过 |
| RSK-05 | 按量 Key 当订阅 | 前缀判 api |
| RSK-06 | 回退放大请求 | 区内一次 + 缓存 |
| RSK-07 | 5h 窗被当固定 5 小时 | 取 end_time |
| RSK-08 | 两区不可达当鉴权失败 | network 单独归类 |
| RSK-09 | 社区表未加载首轮未定价 | 5s 门 + 后续刷新 |
| RSK-10 | 手动区无 Key 卡死 | 忽略并记 manual-miss |

## 二、设计

### 2.0 结构

```text
quota-sources.js  端点 + parseMiniMaxRemains / parseMiniMaxBalance + minimax 源表行
adapters.js       resolveCredentialSet / regionCandidates / fetchRegion / readPaygoBalance
                  readDeclarativeSource 区域探测；toSnapshot 透出 region(s)/manualMiss
providers.js      别名 + 顺序 + descriptor
store.js          providerRegion 白名单
index.js          prefs 透传 + 区域变化清 pin
client.js         subscriptionEmptyText + RegionChip
```

### 2.1 现状与目标

**现状**：源表无 minimax → 无订阅卡；用量行按 api 计价（社区表有 MiniMax 价），订阅账号被计费。

```mermaid
flowchart TD
  IN["provider=minimax-cn · model=MiniMax-M4"] --> K{"registry 收录？"}
  K -->|"否"| API["kind=api · CNY → 按社区价计费"]
  API --> MISS["P3 订阅区无卡片"]
```

**目标**：

```mermaid
sequenceDiagram
  autonumber
  participant C as client
  participant H as host
  participant A as adapters
  participant S as MiniMax 接口
  C->>H: GET /summary
  H->>A: readProviders（9 源）
  A->>A: 解析全部 Key → 区域候选（手动 / pin / 有 Key 区）
  loop 最多两区
    A->>S: GET {区}/v1/token_plan/remains（4s 探测 / 6s 常规）
    S-->>A: 200 + base_resp.status_code
    alt 业务码 0
      A->>A: pin 该区并解析
    else 1004 / 401
      A->>A: 换下一区
    end
  end
  A-->>H: snapshot kind=subscription · region · windows
  H-->>C: 订阅卡 + 区域徽标
```

```mermaid
flowchart TD
  IN["minimax 请求"] --> CRED{"有 Key？"}
  CRED -->|"无"| NONE["misses: minimax:none"]
  CRED -->|"有"| KIND{"sk-api- ？"}
  KIND -->|"是"| BAL["query_balance → api 卡"]
  KIND -->|"否"| REG["区域候选"]
  REG --> GET["GET token_plan / remains"]
  GET --> F{"HTTP"}
  F -->|"401/403"| NEXT{"还有区？"}
  F -->|"网络/5xx/404/405"| ALT["同区备域一次"]
  F -->|"429"| LIMIT["沿用旧快照"]
  F -->|"200"| BIZ{"业务码 0 ？"}
  ALT -->|"成功"| BIZ
  ALT -->|"失败"| FAIL["失败卡"]
  BIZ -->|"否（1004）"| NEXT
  BIZ -->|"是"| WIN["5h / 周映射"]
  NEXT -->|"有"| GET
  NEXT -->|"无"| FAIL
  WIN --> CARD["订阅卡"]
  LIMIT --> CARD
```

### 2.2 契约

| 项 | 定义 |
|---|---|
| 源表行 | `{ id, kind:'subscription', currency:'CNY', credential:{refs}, quota:{ regions, hint, keyKinds, probeTimeoutMs, paygo, parse } }` |
| regions | `{ currency, urls[], balanceUrl }`；首项主域，其后同区备域 |
| hint | 凭据名 → 区域；只决定顺序与 Key 归属 |
| keyKinds | `[['sk-cp-','subscription'],['sk-api-','paygo']]` |
| resolveCredentialSet | 解析所有 refs：`[{ ref, value, region }]` |
| regionCandidates | 手动（有 Key）→ pin → 有 Key 区 → 其余；最多两区 |
| REGION_PINS | 进程内 sourceId:refName → region；成功写、鉴权失败清、区域设置变化清 |
| parseMiniMaxRemains | → `{ windows[], unlimited?, businessError? }`；纯函数 |
| parseMiniMaxBalance | → `{ balance:{amount,status} }`；缺 `available_amount` 记 error |
| 快照 / VM | 增只读 `region` / `regions` / `manualMiss` |
| prefs | `providerRegion: { [id]: 'cn'｜'global' }` |
| UI | `subscriptionEmptyText`（不限量 / 失败）+ `RegionChip` |

### 2.3 数据与算法

- 区域：`cn = www.minimax.cn`（余额 `/account/query_balance`，CNY）；`global = www.minimax.io`（USD）；备域均为对应 `api.*`。
- 映射：`remaining_percent → 100 - x`；`end_time/weekly_end_time → resetAt`（秒级 ×1000）；status 2 → 100、3 → 跳过；计数型仅在百分比缺失时兜底（usage_count 按剩余次数）。
- 回退：网络 / 5xx / 404 / 405 → 区内备域一次；401 / 403 / 1004 → 自动模式换区；其余业务码直接失败；429 沿用旧快照。
- 手动优先级最高，但该区无 Key 时忽略并记 `manual-miss`；pin 只由成功写入。
- 估算：社区表 v154 含 M4 5/20/0.3、M3.1-Flash 1/4/0.1（CNY），币种匹配即出「本月估算」；USD 仍走路由表，未定价。

### 2.4 陷阱

| 项 | 约束 |
|---|---|
| 200 ≠ 成功 | 只看 `base_resp.status_code` |
| 百分比是剩余 | 必须取补数 |
| 跨区边界 | 只有鉴权失败换区；网络 / 5xx / 429 不换 |
| 探测即取数 | 命中响应直接解析 |
| pin 回收 | 鉴权失败即清；429 / 5xx 不清 |
| 业务错误不落 windows | 否则显示 0% 已用 |
| status=3 双义 | 不限量 / 不含该模型；只对 general |
| 5h 长度 | 取 `end_time` |
| 默认模型 | 不设 defaultModel |
| 按量余额 | 缺字段记 error，不写 0 |
| 无区域能力 | 徽标不渲染（GLM / Kimi 等不受影响） |

### 2.5 日志

| 事件 | 级别 | 关键字段 |
|---|---|---|
| `adapter.minimax.quota.ok` | info | region / windows |
| `quota.auth` | warn | tried / statusCode / manual |
| `quota.manual-miss` | info | manual |
| `quota.paygo` | info | prefix |
| `quota.unlimited` / `quota.parse` / `quota.fail` | info / warn | region / errorKind |
| `balance.ok` / `balance.fail` | info / warn | amount / currency / statusCode |
| `detect.fail` | warn | refs / errorKind |

## 三、实现结果

### 3.0 最终改动总览

| ID | 文件 · 落点 | 行为 |
|---|---|---|
| CHG-01 | `src/quota-sources.js` · 常量 / `parseMiniMaxRemains` / `parseMiniMaxBalance` / 源表行 | 6 端点 + 两解析 + minimax 行（regions/hint/keyKinds/paygo/4s 探测） |
| CHG-02 | `src/adapters.js` · `requestJson` / `resolveCredentialSet` / `regionCandidates` / `fetchRegion` / `readDeclarativeSource` / `toSnapshot` / `logAdapterEvents` | 区域探测、鉴权换区、备域回退、region 透出、日志、FAILURE_MODULES |
| CHG-03 | `src/providers.js` · 别名 / `PROVIDER_ORDER` / descriptor | 9 家；`minimax-cn/en/global/minimaxi` 归一；CNY 订阅；无默认模型 |
| CHG-04 | `client.js` · `subscriptionEmptyText` + 四处调用 | 不限量 / 失败空态统一 |
| CHG-05 | `locale/zh.json` / `locale/en.json` / `client.js · EN` | 不限量 / 自动 / 手动 / 国内 / 国际 / 切换区域 |
| CHG-06 | `src/store.js` · `DEFAULT_PREFS` / `normalizeRegionMap` / `loadPrefs` | providerRegion 白名单 |
| CHG-07 | `index.js` · `normalizePrefs` / PUT `/prefs` / import | 透传 providerRegion；仅区域变化清 pin；日志计数 |
| CHG-08 | `client.js` · `RegionChip` / `QuotaTable` / BoardPage | 双 Key 切区、单 Key 只读、无区域不渲染 |
| CHG-09 | `src/quota-sources.js` / `src/adapters.js` · `readPaygoBalance` | `sk-api-` 查余额、按 api 卡展示 |
| CHG-10 | `test/unit/*` / `scripts/e2e.mjs` | 解析 / 探测 / pin / 手动 / 余额 / 契约 / 徽标 |
| CHG-11 | `docs/design.md` / `docs/ui-design.md` / `README*` / `CHANGELOG.md` | 9 家 / region / 按量余额 / v3.21 徽标 |
| CHG-12 | `package.json` | description 8→9、keywords 加 minimax |
| CHG-13 | `src/adapters.js` / `test/unit/adapters.test.mjs` | Issue #1：Kimi `User-Agent: KimiCLI/1.6` + snake/camel 双命名 + ISO reset |
| CHG-14 | `client.js` / `scripts/e2e.mjs` | Issue #2：双币按柱命中，指示线 / 圆点跟随所指柱 |
| CHG-15 | `client.js` / `tools/preview/spec.mjs` / `render.mjs` / `templates/page-p2.html` / `scripts/e2e.mjs` | Issue #3：P2 纵向 12 / 8 节奏 + e2e 间距断言 |

### 3.1 落地顺序（已执行）

1. CHG-01 + 03 → 主链可跑
2. CHG-02 → 区域探测与日志
3. CHG-09 → 按量余额
4. CHG-04 + 05 → 空态与词条
5. CHG-06 + 07 + 08 → prefs 与徽标
6. CHG-10 → 单测 + e2e
7. CHG-11 + 12 → 文档与包描述

每步门禁：`npm test`；UI / 路由步骤加 `npm run e2e`。

## 四、不改动 / 边界

- 不改 `pricing.js` / `match.js` / `catalog.json`；CNY 估算由社区表提供。
- 其余 8 家源表行、`daily.json` 结构、预算与订阅语义不变。
- 只新增 `providerRegion` 一个 prefs 键；设置区仍三行。
- 不读 env / 文件 / Cookie；不做双卡、档位名、USD 估算、离线目录价。

## 五、验收

| 项 | 来源 | 结果 |
|---|---|---|
| 区域自动识别 / 错槽位纠正 | REQ-02 | 通过（L1） |
| pin 后 1 次请求；手动只 1 次；单 Key 忽略手动 | REQ-13 / RSK-06 | 通过（L1） |
| 57.5% / 100% / 不限量 / 空窗 | REQ-03 / REQ-06 | 通过（L1） |
| 1004 失败卡 + auth 日志 | REQ-04 | 通过（L1） |
| 区内备域；网络不跨区；429 保旧值 | REQ-05 / REQ-08 | 通过（L1） |
| 订阅行 cost=0、不进预算 | REQ-07 | 通过（L1） |
| 按量余额卡、不出订阅卡 | REQ-12 | 通过（L1 + e2e） |
| 双 Key 徽标 / 单 Key 只读 / manual-miss | REQ-13 | 通过（L1 + e2e） |
| 在线估算（社区表）/ USD 未定价 | §六 | 待用户验证（真机） |
| pricingLinks 9 条、8 家零回归 | REQ-11 | 通过（L1） |
| 真实 Key 手测 | REQ-01 / REQ-02 | 待用户验证（需凭据） |
| Kimi 身份头 / 双命名 / ISO reset | Issue #1 | 通过（L1；真实 Key 待用户验证） |
| 双币柱级悬停 | Issue #2 | 通过（L1 + e2e） |
| P2 纵向节奏 12 / 8 | Issue #3 | 通过（e2e） |
| 全量门槛 | 质量门槛 | 通过（213 pass / 1 skipped；e2e） |

## 六、遗留

| 项 | 去向 |
|---|---|
| USD 估算 | 需 `selectTable` 支持币种匹配内置目录，另立计价 feature |
| 离线目录价 | 社区表失败按未定价；不硬编码 |
| 档位名 | 无稳定字段；`current_subscribe_title` 实证后再议 |
| 社区表 contextTiers | M3 长上下文估算偏低 |
| 视频 / 图片桶 | 只读 general |
| 双卡 | 单 provider id 单卡；用徽标切区 |

## 七、日志速查

- LogCategory `adapter.minimax`；前缀 `[TD:adapter.minimax]`
- 文件 `$DSH_HOME/logs/dsh-token-dash/`
- 排障：region → statusCode → manual / manualMiss → windows

## 八、决策

| ID | 决策 |
|---|---|
| D-01 | 声明式源表接入，不写 per-provider 分支 |
| D-02 | 区域自动探测优先，手动可选 |
| D-03 | 回退扩到网络 / 5xx / 404 / 405 |
| D-04 | 业务错误与 unlimited 走 `_quotaError` |
| D-05 | 只取 general 桶 |
| D-06 | 不设 defaultModel |
| D-07 | 手动仅在该区有 Key 时生效 |
| D-08 | 探测即取数、成功即 pin |
| D-09 | 按量 Key 自动查余额 |
| D-10 | 不做离线目录价兜底 |
| D-11 | 不改计价链；USD 估算留后 |

## 九、自测反馈台

### Issue #1 [待用户验证] 2026-12-05 Kimi Coding 配额读取缺身份头 / 字段命名未验证，可能整段 404 或解析失败

> 归属说明：本 Issue 与 MiniMax 无关，是订阅配额读取的通用缺陷；按用户要求挂在本计划反馈区管理，修复不阻塞 MiniMax 验收。

#### 9.1 复现

- 触发：在 DSH 凭据中配置 `KIMI_API_KEY` / `KIMI_CODING_API_KEY`（`sk-kimi-` 开头），打开 P3 订阅区或等 10s 轮询。
- 当前：可能显示「套餐查询失败」；自动模式下会回落 `MOONSHOT_API_KEY` 余额（没有则失败卡）；日志出现 `adapter.kimi quota.fail errorKind=http httpStatus=404` 或 `quota.parse`。
- 期望：Kimi Code 配额卡稳定显示 5h / 周（/ 月）窗口。
- 影响：`src/adapters.js · kimiCodingQuota` 的所有 Kimi 用户；国际站还会叠加「区域/主机」问题（见 `feature_subscription_region.md`），但本 Issue 只修与区域无关的部分。

#### 9.2 关键时序（问题定位）

```text
【第 1 步】配置期：宿主写入 KIMI_API_KEY（sk-kimi-...）
【第 2 步：★候选 1】kimiCodingQuota → requestJson(KIMI_USAGES, Bearer)
  requestJson 只带 accept + authorization；社区排查要求 User-Agent: KimiCLI/1.6，缺失可能 404
【第 3 步：★候选 2】响应成功但字段为 camelCase（limit5h / limit7d）
  parseKimiQuota 只读 limit_5h / limit_month_* / record.usage / limits → windows=[] → quota.parse
【第 4 步】自动模式回落余额；无余额 Key 时 _quotaError，卡片显示「套餐查询失败」
【对比】官方 kimi-code 的 managed-fetch 会带身份头 + Bearer + Accept；内部 schema 用 camelCase
【修复】补身份头 + 解析兼容 snake_case / camelCase；区域与主机不在本 Issue
```

#### 9.3 结论（已核实的代码 + 社区事实）

- **代码事实**：`requestJson` 只写 `accept` 与传入的 `authorization`；`KIMI_USAGES = https://api.kimi.com/coding/v1/usages`；`parseKimiQuota` 读取 `usages.limit_5h` / `limit_month_code` / `limit_month_total` / `record.usage` / `limits[]`，没有 `limit5h` / `limit7d` 分支。
- **社区证据**：[kimi-usage](https://github.com/shuai-source/kimi-usage) README 明确该接口「不带 `User-Agent: KimiCLI/1.6` 会返回 404」，并给出 `sk-kimi-` 与 `sk-` 两套 Key 的区分。
- **官方实现**：[MoonshotAI/kimi-code · managed-fetch.ts](https://github.com/MoonshotAI/kimi-code/blob/main/packages/oauth/src/managed-fetch.ts) 请求带 `parseKimiCodeCustomHeaders()`、`Authorization: Bearer`、`Accept: application/json`；[managed-usage.ts](https://github.com/MoonshotAI/kimi-code/blob/main/packages/oauth/src/managed-usage.ts) 的 schema 字段是 `limit5h` / `limit7d` / `monthTotal` / `monthCode`。
- **冲突点**：同一仓库的 issue #3951 正文里出现原始报文 `usages.limit_7d.used_ratio`（snake_case）。因此「字段命名」不能只按社区 schema 推断，必须用真实 Key 的响应体确认；UA 与解析两条都要修，不能只改一处。
- **不能声称**：目前没有真实 Kimi 响应的 404 / 字段样本，无法判定 404 与解析失败哪个是主因，也不能标记 `[已修复]`。

#### 9.4 修复实施（已实施 · 2026-12-05）

- `kimiCodingQuota` 请求补 `User-Agent: KimiCLI/1.6`（常量 `KIMI_UA`），仍走 `requestJson` 的 header 合并。
- `parseKimiQuota` 同时兼容 snake_case / camelCase：`limit_5h|limit5h`、`limit_7d|limit7d`、`limit_month_code|monthCode`、`limit_month_total|monthTotal`；reset 支持数字 / 数字串 / ISO 字符串；窗口顺序统一 5h / week / month。
- 保留 `usage` 与 `limits[]` 旧结构兜底。
- 单测：请求头含 UA；camel / snake 两套 fixture；ISO reset；既有 CN fixture 零回归（仅顺序按 5h/week/month 归一）。

#### 9.5 不改的位置与理由

- 主机 / 币种 / 区域：归 `feature_subscription_region.md`；本 Issue 不切换 host、不改 currency。
- 余额逻辑：保留现有回落顺序，只在配额成功时不再走余额。
- 日志语义：沿用 `adapter.kimi quota.ok / quota.fail / quota.parse`，不新增模块前缀。

#### 9.6 验收

- 真实 Key：`/summary` 出窗口、日志 `quota.ok`、无 404。
- L1：请求头含 `User-Agent`；camelCase 与 snake_case 两套 fixture 都出窗口；既有 CN fixture 零回归。
- 结果：L1 通过（adapters 38 tests 全绿）；真实 Key 待用户验证。

### Issue #2 [已修复] 2026-12-05 双币种「费用」趋势悬停指示线 / 圆点不对齐鼠标所指柱子（P3）

> 关闭口径：用户截图反馈｜本仓 client.js + scripts/e2e.mjs｜验证：2026-12-05 本地 e2e（USD / CNY 各 ±2px）｜TAPD：N/A

**根因**：悬停状态绑在日期槽上，`center` 固定为槽中心、`ratio` 只取 `values[index]`（双币时是 CNY）；槽内两根柱没有独立命中目标。引入点：双币费用趋势（REQ-11，2026-11-20）。

```text
【第 1 步】TrendChart：dual = metric=cost 且恰好 2 个币种；primary=CNY，values = primaryValues（CNY）
【第 2 步：★根因 1】悬停目标绑在「天槽」span 上：onMouseEnter 只记录
  center = ((index + 0.5) / points.length) * 100，ratio = CNY 柱的归一化高度
【第 3 步：★根因 2】双币时一个槽里两根柱并排（flex，gap 1，maxWidth 36），
  槽中心落在两根柱之间；柱自身没有独立悬停目标
【第 4 步】虚线 / 浮层用 hover.center；圆点 bottom 用 hover.ratio → 永远按 CNY 柱高
【第 5 步】鼠标指 USD 柱时：浮层是该日双币，圆点却在 CNY 高度，水平上也停在两柱之间
【对比】单币时一槽一柱，槽中心 = 柱中心、ratio = 该柱，表现正常
【修复】双币按「柱」而不是「槽」命中：每根柱记录自己的 center 与 ratio
```

**处理**：`client.js` · `TrendChart`：双币柱加 `onMouseEnter` 与 `data-td-series`，`center` 用柱 rect 相对绘图区、`ratio` 用该序列；槽级仅空白 / 零高柱回落「槽中心 + 主序列」；单币与其它指标不变。`scripts/e2e.mjs`：双币 fixture 用不同权重拉开柱高，新增 USD / CNY 两根柱的 ±2px 断言。

CL：未提交（P4 for edit）

**遗留**：无

### Issue #3 [已修复] 2026-12-05 P2 订阅窗口行贴顶、与下方范围/表格间距过大（订阅态）

> 关闭口径：用户截图反馈｜本仓 client.js + tools/preview + scripts/e2e.mjs｜验证：2026-12-05 本地 e2e（订阅态 / API 态 12 / 8 节奏，各 ±1px）｜TAPD：N/A

**根因**：P2 面板纵向没有统一间距体系：窗口网格残留 `paddingBottom: 15`（倒计时绝对定位时代的补偿，`SubWindow` 已在 Issue #6 改为正常流），范围胶囊又加 `marginTop: 12`；标题→供应商→窗口均为 0 margin，空白单侧堆叠。

**处理**：`client.js` · `styles.panel` / `P2Windows` / `P2Summary` / P2 body：panel 改 flex column + `gap: 12`；新增 `p2SubBlock` / `p2RangeGroup`（gap 8）与 `p2Windows`（gap 12）；删除窗口 `paddingBottom: 15`、胶囊与 footer 的 `marginTop: 12`；API 态共用骨架。`tools/preview/spec.mjs` / `page-p2.html` 同步 12 / 8 契约；e2e 增加 header / provider / windows / capsule / table / footer 的 boundingBox 断言。

CL：未提交（P4 for edit）

**遗留**：README 配图模板 `readme-p2.html` 与 `docs/pic/readme-p2.png` 未重出，待下次 publish 统一。
