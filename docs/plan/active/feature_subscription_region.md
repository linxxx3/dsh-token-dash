# 订阅 provider 区域切换（GLM / Kimi）

> 状态：草案<br>
> 创建时间：2026-12-05<br>
> 更新时间：2026-12-05<br>
> 关联逻辑根：`dsh-token-dash`（`src/providers.js` / `src/adapters.js` / `src/store.js` / `client.js`）<br>
> 关联资料：[`feature_minimax_subscription.md`](feature_minimax_subscription.md)（区域能力先例 + Issue #1）、[`design.md`](../../design.md)（§Provider 源表）、[`ui-design.md`](../../ui-design.md)（§5.4）

## 〇、前置事实

### 0.1 代码现状

| 事实 | 证据 |
|---|---|
| MiniMax 已具备完整区域链路：`quota.regions` / `hint` / `providerRegion` / `ProviderSnapshot.region(s)` / P3 `RegionChip` | `src/adapters.js · resolveCredentialSet / regionCandidates`、`client.js · RegionChip` |
| 但 `regions` 只有 MiniMax 声明；其它订阅 provider 没有区域元数据 | `src/quota-sources.js · PROVIDER_SOURCES` |
| GLM 为 legacy 读取器：固定 `https://bigmodel.cn/api/monitor/usage/quota/limit`、币种写死 CNY、裸 Key（不加 Bearer） | `src/adapters.js · glm`、`GLM_QUOTA` |
| Kimi 为 legacy 读取器：固定 `https://api.kimi.com/coding/v1/usages`、余额 `api.moonshot.cn`、币种 CNY、Bearer | `src/adapters.js · kimiCodingQuota / kimi` |
| 别名把区域路由折叠：`zai-coding` / `zai-coding-cn` → `zhipu`，`kimi-coding` → `moonshot` | `src/providers.js · ALIASES` |
| registry 一个 provider 只有一个 `currency` 与一个 `pricingUrl` | `src/providers.js · PROVIDERS` |
| 计价：USD provider 只走路由表，内置/社区表是 CNY；z.ai 的 USD 估算当前没有价目 | `src/pricing.js · selectTable` |
| 依赖项：Kimi 的身份头 / 字段解析缺陷先由本计划 Issue #1 处理 | `feature_minimax_subscription.md · Issue #1` |

### 0.2 外部事实

| 事实 | 来源 |
|---|---|
| GLM 两区：国内 `open.bigmodel.cn` / `bigmodel.cn`，国际 `api.z.ai`；路径同为 `/api/monitor/usage/quota/limit`，认证头是裸 API Key | [ZCode 官方接入文档](https://github.com/zai-org/ZCode/blob/main/docs/bigmodel-coding-plan-usage-quota.md) |
| GLM 国内套餐以人民币计价，Z.AI 国际站套餐以美元计价 | [Z.AI DevPack](https://docs.z.ai/devpack/overview) |
| 「同一个 Key 两个 host 都能查」（ZCode）与「CN/国际账号不通用，Key 只能查本区」（社区插件）存在冲突 | ZCode 文档 vs [dsh-glm-quota](https://github.com/Mikajin1206/dsh-glm-quota)（`region: cn/global` 手动配置，默认 cn） |
| Kimi Code 两区：国内 `https://api.kimi.com/coding/v1`，国际 `https://api.kimi.ai/coding/v1`；区域由登录态 / env / marker 决定，默认国内 | [kimi-code · region.ts](https://github.com/MoonshotAI/kimi-code/blob/main/packages/oauth/src/region.ts) |
| Kimi 开放平台余额：国内 `api.moonshot.cn`，国际 `api.moonshot.ai`；Kimi API、Kimi Code、会员是三套独立产品 | [Kimi 余额文档](https://platform.moonshot.ai/docs/api/balance)、[magpie Kimi 说明](https://usemagpie.ai/docs/zh/kimi) |
| Key 只能用于发放它的套餐和地区接口；Kimi Code 与国内/国际 API 各自对应不同 host | magpie 供应商预设表 |
| 两家都没有「从 Key 自动识别区域」的官方能力 | 官方文档 / CLI 均未提供（对比 MiniMax CLI） |

### 0.3 待验证

- GLM：同一个 CN Key 请求 `api.z.ai`、同一个 Z.AI Key 请求 `bigmodel.cn` 各自返回什么（数据 / 401 / 空窗）——决定「是否需要探测」还是「只按 hint + 手动」。
- Kimi：`sk-kimi-` Key 是否携带区域信息；国际 Key 请求国内 host 的返回码。
- z.ai / Kimi 国际套餐在 USD 下的估算价目（当前无数据，估算会显示未定价）。

## 一、需求

| ID | 优先级 | 需求 / 边界 / 风险 | 成功信号 |
|---|---|---|---|
| REQ-01 | P0 | 区域元数据通用化：订阅 provider 可声明多区域（host / 币种 / 余额 host / 价格页），复用 MiniMax 已有 VM 与 prefs | 不再为单个 provider 写区域分支 |
| REQ-02 | P0 | GLM 双区域：CN = bigmodel.cn + CNY，国际 = api.z.ai + USD；按凭据名 hint（`ZAI_API_KEY` → global） | 两类账号各自出卡，币种正确 |
| REQ-03 | P0 | Kimi 双区域：CN = api.kimi.com + api.moonshot.cn 余额，国际 = api.kimi.ai + api.moonshot.ai；依赖 Issue #1 | 国内/国际 Kimi 卡数据与币种正确 |
| REQ-04 | P1 | P3 订阅卡区域徽标通用化：仅 P3；≥2 区域可切，单区域只读；写 `prefs.providerRegion` | GLM/Kimi/MiniMax 使用同一个控件 |
| REQ-05 | P1 | 区域决定币种与估算口径；不换算、不混币 | 国内卡 CNY、国际卡 USD（缺价则未定价） |
| REQ-06 | P1 | 可观测：`adapter.glm.*` / `adapter.kimi.*` 记录 region / host / statusCode | 能区分「没 Key」「区域错」「字段解析失败」 |
| REQ-07 | P0 | 回归：MiniMax 区域链路、其余 7 家、P1/P2 布局不变 | 测试全绿、UI 无额外控件 |
| BND-01 | 边界 | 本计划不修 Kimi 身份头 / 字段解析 | 由 Issue #1 承担 |
| BND-02 | 边界 | 不做 GLM 自动探测以外的猜测；无证据时以 hint + 手动为准 | 不读 baseURL / 域名指纹 / 宿主配置 |
| BND-03 | 边界 | 不做双卡；同一 provider 仍一张卡，靠徽标切区 | 卡片数不随 Key 数增长 |
| BND-04 | 边界 | P2 / P1 不新增区域控件；只消费 VM 结果 | P2 布局不变 |
| BND-05 | 边界 | 不改 `pricing.js` / `match.js`；USD 估算缺价就未定价 | 不伪造价格 |
| BND-06 | 边界 | 不新增 prefs 键（复用 `providerRegion`） | 设置区仍三行 |
| BND-07 | 边界 | 不读 env / 文件 / Cookie，不存 Key | 只走 `credentials.resolve` |
| RSK-01 | 风险 | GLM「同 Key 两 host」证据冲突 | 先以 hint 为主；错误区鉴权失败才试另一区；真实 Key 验证后定稿 |
| RSK-02 | 风险 | Kimi Key 无法从前缀判断区域 | 自动 = 先默认区再试另一区；失败可手动切 |
| RSK-03 | 风险 | 切到无 Key / 无权限区域造成失败卡 | 徽标仅在有可用 Key 的区域可选；失败可切回自动 |
| RSK-04 | 风险 | USD 套餐无价目，估算恒未定价 | 明确文案；补价目另立 feature |
| RSK-05 | 风险 | 区域切换影响 P2/P3 数字被误认为 bug | 徽标显示当前区域；日志带 region |
| RSK-06 | 风险 | 别名折叠丢失区域提示 | 保留原始 route 名作为 hint 输入 |

## 二、设计

### 2.0 结构

```text
providers.js     REGION_PROFILES（cn/global：hosts / balanceHost / currency / pricingUrl）+ descriptor.regions + hint
adapters.js      通用 resolveRegion（手动 → hint → 默认）供 legacy glm/kimi 复用；余额 host 随区域
store.js         providerRegion 已存在（复用）
client.js        RegionChip 已存在；能力来自 provider.regions，仅 P3
pricing          不改；USD 缺价即未定价
```

### 2.1 现状与目标

**现状**：GLM / Kimi 固定 CN host、固定 CNY、无区域；国际 Key 可能失败或显示错误币种。

```mermaid
flowchart TD
  K["zhipu / moonshot Key"] --> L["legacy reader：固定 CN host + CNY"]
  L --> Q["窗口 / 余额"]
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
  C->>H: GET /summary
  H->>A: readProviders（glm / kimi）
  A->>A: region = 手动 ?? hint ?? 默认区
  A->>S: GET 该区 quota / balance
  alt 鉴权失败且未手动
    A->>S: 试另一区一次
  end
  S-->>A: 数据 / 错误
  A-->>H: snapshot region / currency / windows
  H-->>C: P3 卡 + 区域徽标
```

### 2.2 契约

| 项 | 定义 |
|---|---|
| `REGION_PROFILES` | `{ cn: {hosts, balanceHost?, currency, pricingUrl?}, global: {...} }` |
| `descriptor.regions` | provider 支持的 region id 列表；无该字段 = 不支持区域 |
| hint | 凭据名 / 原始 route → region；GLM：`ZAI_API_KEY` → global；Kimi 无可靠 hint |
| 手动 | `prefs.providerRegion[id]`；优先于 hint/默认 |
| 自动 | 手动缺省时按 hint/默认；仅鉴权类失败切另一区一次 |
| 快照 | 复用 `region` / `regions` / `currency`；不新增字段 |
| UI | 复用 `RegionChip`；`provider.regions` 决定是否渲染/可切 |
| 日志 | `adapter.glm.region.*`、`adapter.kimi.region.*`（含 host / statusCode） |

### 2.3 数据

| provider | cn | global |
|---|---|---|
| GLM | host `open.bigmodel.cn`（备 `bigmodel.cn`），path `/api/monitor/usage/quota/limit`，裸 Key，CNY | host `api.z.ai`，同 path，裸 Key，USD |
| Kimi | quota `api.kimi.com/coding/v1/usages`，余额 `api.moonshot.cn/v1/users/me/balance`，Bearer，CNY | quota `api.kimi.ai/coding/v1/usages`，余额 `api.moonshot.ai/v1/users/me/balance`，Bearer，USD |

- 优先级：手动 → hint → 默认（GLM 由 Key 名决定；Kimi 默认 cn）。
- 自动换区条件：HTTP 401/403（必要时 404，仅 Kimi 验证后启用）；网络 / 5xx / 429 不换区。
- GLM 单 Key 可能两区通用：若 hint 区成功则 pin hint；手动切换只换 host/币种，不换 Key。
- Kimi 单 Key 区域未知：自动先 cn 再 global；成功后 pin；手动可强制另一区（失败可切回）。
- 币种与估算：区域决定 `currency`；USD 无价目 → 未定价（不换算）。

### 2.4 陷阱

| 项 | 约束 |
|---|---|
| GLM 证据冲突 | 不把「探测」作为唯一依据；hint + 手动兜底，真实 Key 验证后再定是否自动 |
| Kimi Key 区域 | 前缀不编码区域；不能把 Key 类型当区域 |
| Kimi 404 | 可能是身份头（Issue #1）而非区域错；先修 Issue #1 再做区域判定 |
| 余额 host | 必须随区域切换，不能 CN 卡配国际余额 |
| 手动硬失败 | 切到无 Key 区应可切回自动；徽标只列可用区域 |
| P2 | 不新增控件；只反映 VM 的 region / currency |
| 别名 | `zai-coding` 等折叠后仍要保留原始名做 hint |
| USD 估算 | 缺价即未定价，不拿 CNY 价套 USD |

### 2.5 日志

| 事件 | 级别 | 字段 |
|---|---|---|
| `adapter.glm.region.pick` / `adapter.kimi.region.pick` | info | region / host / source（manual / hint / default / fallback） |
| `adapter.glm.region.switch` / `adapter.kimi.region.switch` | warn | from / to / statusCode |
| `adapter.glm.quota.*` / `adapter.kimi.quota.*` | 沿用 | region / windows / errorKind |
| `adapter.kimi.balance.*` | info / warn | region / amount / statusCode |

## 三、实现计划

### 3.0 开发改动总览（计划）

| ID | 类型 | 文件 | 改动 | 验证 |
|---|---|---|---|---|
| CHG-01 | 修改 | `src/providers.js` | 新增 `REGION_PROFILES`；zhipu / moonshot descriptor 增 `regions` + hint；保留 alias | L1 契约 |
| CHG-02 | 修改 | `src/adapters.js` | 通用 region 解析；`glm` 换 host/currency；`kimi` 换 quota/余额 host；日志 | L1 |
| CHG-03 | 修改 | `client.js` | `RegionChip` 能力改由 provider.regions 驱动；仅 P3；单区只读 | L3 e2e |
| CHG-04 | 测试 | `test/unit/*` / `scripts/e2e.mjs` | GLM/Kimi 区域 fixture、币种、手动切换、回归 | 全量 |
| CHG-05 | 文档 | `docs/design.md` / `docs/ui-design.md` / `README*` / `CHANGELOG.md` | 区域能力、支持表、变更 | 走查 |
| CHG-06 | 配置 | `package.json` | description 补「区域切换」能力 | 走查 |

### 3.1 待施工落点

- CHG-01：`REGION_PROFILES` 放 registry 还是独立模块，施工时二选一；MiniMax 的 regions 是否迁移到同一张表，需先评估回归。
- CHG-02：`glm` / `kimi` 目前是 legacy 函数，不强行迁到声明式源表；抽共享 `resolveSubscriptionRegion` 供两处调用，避免复制 MiniMax 的循环。
- CHG-02 余额：Kimi 余额 host 随区域；GLM 无余额。
- CHG-03：徽标位置沿用卡片头部右侧；P2/P1 不加。
- 施工时本表扩成逐文件 diff（按 plan-workflow §3.1 要求）。

### 3.2 阶段与门禁

1. **阶段 A（GLM）**：区域元数据 + host/currency + 日志 → L1。
2. **阶段 B（Kimi）**：依赖 Issue #1 完成身份头/解析修复；再接区域与余额 host。
3. **阶段 C（UI / 回归）**：P3 徽标通用化、e2e、MiniMax 回归。

每阶段：`npm test`；UI 阶段加 `npm run e2e`；真实 Key 手测需国内/国际各一把。

## 四、不改动 / 边界

- 不改 Kimi 身份头 / 字段解析（Issue #1）。
- 不改 P1/P2 布局；P3 只加已有区域徽标。
- 不改计价链；USD 缺价保持未定价。
- 不做双卡、不读 baseURL / 域名 / 登录态。
- 不新增 prefs 键；设置区仍三行。
- MiniMax 现有区域链路与徽标零回归。

## 五、验收

| 项 | 来源 | 验证方式 | 结果 |
|---|---|---|---|
| GLM 国内 / 国际各自 host、币种、窗口 | REQ-02 | L1 + 真实 Key | 待验证 |
| Kimi 国内 / 国际各自 quota 与余额 host | REQ-03 | L1 + 真实 Key（依赖 Issue #1） | 待验证 |
| 手动切换写 prefs、重启保持、失败可切回自动 | REQ-04 / RSK-03 | L1 prefs + e2e | 待验证 |
| 单区域只读、无区域不渲染 | REQ-04 | e2e | 待验证 |
| USD 缺价未定价、不混币 | REQ-05 / BND-05 | L1 buildSummary | 待验证 |
| 日志能区分 region / host / 解析失败 | REQ-06 | 日志断言 | 待验证 |
| MiniMax 与其余 7 家零回归 | REQ-07 | npm test + e2e | 待验证 |

## 六、遗留

| 项 | 去向 |
|---|---|
| GLM 「同 Key 两 host」真实行为 | 真实 Key 验证后回写设计；决定是否保留自动换区 |
| Kimi Key 区域推断 | 无官方能力；保持 hint/默认/手动 |
| USD 订阅估算 | 需计价链支持 USD 内置目录，另立 feature |
| 区域化价格页链接 | 需要 VM pricingLinks 区域维度，暂不做 |
| P2 只读区域标识 | 可后续加一行小字，不在本计划 |

## 七、日志速查

- LogCategory：`adapter.glm` / `adapter.kimi`
- 前缀：`[TD:adapter.glm]` / `[TD:adapter.kimi]`
- 排障：region → host → statusCode → windows / balance

## 八、决策

| ID | 决策 | 理由 |
|---|---|---|
| D-01 | 复用 `providerRegion` / `region(s)` / `RegionChip`，不另造体系 | MiniMax 已验证，通用字段足够 |
| D-02 | GLM 以 hint + 手动为主，自动换区只在鉴权失败时试一次 | 官方与社区证据冲突，不能盲探 |
| D-03 | Kimi 区域依赖 Issue #1 | 身份头/解析未修前，404/parse 会污染区域判断 |
| D-04 | 控件只放 P3，P1/P2 不加 | 区域是账户级设置，P2 空间有限 |
| D-05 | 不补 USD 价目 | 计价链改造另立 feature |

## 九、自测反馈台

> 暂无 Issue。
