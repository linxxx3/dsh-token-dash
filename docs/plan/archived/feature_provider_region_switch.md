# provider 区域切换（GLM / Kimi / Qwen）

> 状态：已实施<br>
> 完成时间：2026-12-05（`2.6.0-local.5`）<br>
> 归档时间：2026-12-05<br>
> 关联逻辑根：`dsh-token-dash`（`src/quota-sources.js` / `src/adapters.js` / `src/core.js` / `client.js` / `index.js`）<br>
> 关联资料：[`design.md`](../../design.md)（§Provider 源表）、[`ui-design.md`](../../ui-design.md)（v3.24 / v3.25）、[`feature_minimax_subscription.md`](feature_minimax_subscription.md)（区域字段先例 / 唯一例外）、原型 [`p3-region-capsule.html`](../../../tools/preview/templates/p3-region-capsule.html)

## 一、最终需求与范围

| ID | 最终处置 | 需求 / 边界 / 风险 | 最终结论 |
|---|---|---|---|
| REQ-01 | 完成 | 区域元数据通用化：一张 `REGION_PROFILES` + 一个 `resolveRegion`，静态声明 | GLM / Kimi / Qwen 只加数据行，无 per-provider 分支 |
| REQ-02 | 完成 | GLM 双区：CN `open.bigmodel.cn`（备 `bigmodel.cn`）+ CNY，国际 `api.z.ai` + USD | 凭据名决定默认区，可手动切 |
| REQ-03 | 完成 | Kimi 双区：`api.kimi.com` + `api.moonshot.cn` 余额 / `api.kimi.ai` + `api.moonshot.ai` | quota 与余额 host 同步切换 |
| REQ-04 | 完成 | 区域控件通用：订阅卡与按量卡共用，无 `regions` 不渲染 | v3.24 三态徽标 → v3.25 两段胶囊（Issue #1） |
| REQ-05 | 完成 | 区域决定币种与估算口径；不换算、不混币 | 卡片符号 / 预算前缀 / 估算行 / 明细 / 四格跟随币种 |
| REQ-06 | 完成 | 可观测：region / host / source / errorKind | `adapter.{glm,kimi,qwen}.region.pick` / `region.auth-fail` |
| REQ-07 | 完成 | 回归：MiniMax 探测、其余 5 家、P1 / P2 布局 | `npm test` + `npm run e2e` 全绿 |
| REQ-08 | 完成 | 鉴权失败分口径：GLM 读 body 业务码、Kimi 读 HTTP 401/403 | 均归 `auth`，不再落 `parse` |
| REQ-09 | 完成 | Qwen 并入同一机制 | 凭据名 → 区域 → 币种，无请求（Issue #3 同一视图口径） |
| BND-01 | 保持 | 不做区域探测（MiniMax 例外）；不读 baseURL / env / 登录态 | 区域只有 prefs / 凭据名 / 默认三个来源 |
| BND-02 | 保持 | 单卡单 provider，P1 / P2 不加区域控件，不新增 prefs 键，不做汇率换算 | 设置区仍三行 |
| BND-03 | 保持 | 不改 `pricing.js` / `match.js` / Kimi 身份头 | 币种经快照传导，独立计价链不动 |
| RSK-01 | 已缓解 | GLM 同 Key 两 host 通吃，切错区只错币种 | 胶囊常显当前区，日志带 region |
| RSK-02 | 已缓解 | Kimi Key 不编码区域，默认 cn 可能错 | 一键切区纠正；失败有鉴权卡 |
| RSK-03 | 已缓解 | 切到无凭据区得到失败卡 | 显示鉴权失败、可切回；不做可用性推导 |
| RSK-04 | 接受 | USD 套餐无价目 | 显示未定价（GLM 海外不出「本月估算」） |
| RSK-05 | 已解决 | 切区后历史金额混币 | 按币种分视图（Issue #3） |

## 二、最终实现

### 3.0 最终改动总览

| ID | 类型 | 文件 | 开发改动说明 |
|---|---|---|---|
| CHG-01 | 修改 | `src/quota-sources.js` | 新增 `REGION_PROFILES`（按 provider 的 cn / global：`currency`、`quota` 主备域、`balanceHost`）与区域端点常量；zhipu / moonshot / qwen 源行补静态 `regions` 与 `hint` |
| CHG-02 | 修改 | `src/adapters.js` | `sourceOf` / `resolveKeys` / `resolveRegion` / `pickKey` / `requestFirstOk` / `glmBusinessError`；`glm` / `kimi` / `qwen` 按区域取 host 与币种；快照增 `regionSource`；新增 `region.pick` / `region.auth-fail` 日志；MiniMax 探测保留 |
| CHG-03 | 修改 | `src/core.js` | 入账记录 `row.currency`；`buildUsage · add` 与 `buildSummary · accumulate` 只统计与 provider 当前币种一致的行（Issue #3） |
| CHG-04 | 修改 | `client.js` | `RegionChip` 改两段胶囊（`aria-pressed`、单区置灰）；卡头删 `[ 订阅 ]` / `[ API 用量 ]`；新增 `regionCapsule` / `regionSegment*` 样式 |
| CHG-05 | 修改 | `locale/zh.json` / `locale/en.json` | 新增「中国 / 海外 / 切换区域：中国 / 海外」词条 |
| CHG-06 | 测试 | `test/unit/*` / `scripts/e2e.mjs` | 区域 hint / 手动切换 / 业务码归类 / 不发请求 / 日志字段 / 币种分视图；e2e 胶囊 `aria-pressed` 与卡头无重复标签 |
| CHG-07 | 文档 | `docs/design.md` / `docs/ui-design.md`（v3.24 / v3.25）/ `README*` / `CHANGELOG.md` / `package.json` | 区域双形态、支持表、原型登记、本地包 `2.6.0-local.4` → `local.5` |

> **施工结果**：`npm test` 222 用例 / 221 通过 / 1 有意跳过 / 0 失败；`npm run e2e` UI assertions passed；真机 2026-12-05 重启日志 `[TD:boot] start version=2.6.0-local.5`，无 error。真实 Key 手测未执行（用户无 GLM / Kimi / Qwen 凭据）。

### 2.1 最终结构

```text
quota-sources.js  REGION_PROFILES（cn / global：currency、quota 主备域、balanceHost）+ 源行 regions / hint
adapters.js       resolveRegion（prefs → 凭据名 → cn）+ pickKey；glm / kimi / qwen 取该区 host 与币种
                  MiniMax 例外：quota.regions 探测 / pin / paygo 不接入
core.js           入账记 row.currency；读取端按「provider 当前币种」过滤行（预算 / 明细 / 汇总 / 趋势同一口径）
client.js         RegionChip 两段胶囊（订阅卡 + 按量卡）；卡头只留名称 + 胶囊
store / index     复用 providerRegion；PUT /prefs 清缓存，切区立即生效
pricing           不改；USD 缺价即未定价
```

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
  H-->>C: P3 卡 + 区域胶囊
```

### 2.2 选型依据（外部事实）

| 事实 | 来源 |
|---|---|
| GLM 国内 `open.bigmodel.cn` / `bigmodel.cn`、国际 `api.z.ai`，同路径裸 Key；**同一个 Key 两个 host 都能查**，失败恒 `200` + 业务码 | [ZCode 文档](https://github.com/zai-org/ZCode/blob/main/docs/bigmodel-coding-plan-usage-quota.md)、本仓实测 |
| 社区把区域做成手动设置或独立预设，没有一家靠响应猜区 | [dsh-quota-hub](https://github.com/DarkDarkdDarkWine/dsh-quota-hub)、cc-switch 指南（本地参考副本） |
| 宿主同源槽位即区域：`zai` / `zai-coding-cn`、`kimi-coding`、`moonshotai(-cn)` | [pi providers](https://github.com/earendil-works/pi/tree/main/packages/ai/src/providers) |
| Kimi 区域只来自登录态（env / OAuth host / marker），鉴权失败是 HTTP `401` | [kimi-code · region.ts](https://github.com/MoonshotAI/kimi-code/blob/main/packages/oauth/src/region.ts) |

### 2.3 关键陷阱

| 项 | 约束 |
|---|---|
| GLM 恒 200 | 鉴权 / 区域不符都以 `200` + `code` 返回，必须读 body；`1001` / `401` 归 `auth` |
| GLM 通吃 | 切错区不报错，只错币种 → 胶囊必须常显当前区 |
| Bearer 争议 | ZCode 说裸 Key、社区实测写 Bearer；保持裸 Key，待真实 Key 复核 |
| Kimi 404 | 身份头已修，404 按普通失败处理，不换区 |
| region 取值 | `normalizeRegionMap` 只收 `cn` / `global` |
| 单区 | `regions` 只有一项时另一段置灰；MiniMax 探测可能只命中单区 |
| 按量卡布局 | 胶囊只在 `provider.regions` 存在时渲染 |
| 区域只改金额与视图 | 窗口百分比来自服务端账号，不随区域变；Tokens 按当前视图统计 |

## 三、不改动 / 边界

- MiniMax 的区域探测 / pin / paygo 原样保留（唯一例外，不扩散）。
- 不改 Kimi 身份头与字段解析；不改计价链与汇率策略。
- P1 / P2 不加区域控件；不新增 prefs 键；不做双卡。

## 四、最终验收

| 项 | 来源 | 方式 | 结果 |
|---|---|---|---|
| 凭据名 hint → 区域 / host / 币种；手动覆盖生效 | REQ-02 | L1 | 通过 |
| GLM 两区 host（`open.bigmodel.cn` / `api.z.ai`） | REQ-02 | L1 | 通过；真实 Key 未手测 |
| Kimi 两区 quota 与余额 host | REQ-03 | L1 | 通过；真实 Key 未手测 |
| Qwen 凭据名 → 区域 → 币种，且 0 请求 | REQ-09 | L1 | 通过 |
| 胶囊两段选中态、写 prefs、立即生效、单区置灰 | REQ-04 | L1 + e2e | 通过（`aria-pressed` 断言） |
| 卡头无 `[ 订阅 ]` / `[ API 用量 ]` | Issue #2 | e2e | 通过 |
| 切区后预算 / 明细 / 四格只统计当前币种 | Issue #3 | L1 | 通过（双币用例） |
| GLM 业务码、Kimi `401` 归 `auth` | REQ-08 | L1 | 通过 |
| 日志带 region / host / source / bodyCode | REQ-06 | L1 | 通过 |
| MiniMax 与其余 5 家零回归；P1 / P2 不变 | REQ-07 | test + e2e | 通过（222 / 221） |
| 真机启动加载新版本 | 质量门槛 | 桌面重启日志 | 通过（`2.6.0-local.5`，0 error） |

> 真实 Key 手测未执行（用户 2026-12-05 无 GLM / Kimi / Qwen 凭据）；本轮按「未验证关闭」归档，结果不伪造。

## 五、计划—实际重大偏差

- 计划「三态 自动 / 国内 / 国际 徽标」→ 实际「两段胶囊 中国 / 海外」（原因：用户 2026-12-05 决策，三态难理解；见 Issue #1）。
- 计划「明细按行币种双币并列」→ 实际「按 provider 当前币种分视图」（原因：`monthCost` / `buildUsage` 无行级币种，双币并列需重建聚合；改为入账记币种 + 读取端过滤，见 Issue #3）。
- 计划「Kimi 401 试另一区 / legacyRegions 兜底」→ 实际不做（原因：与统一路线冲突，静态 `regions` + 手动切换已足够）。

## 六、诊断锚点

- LogCategory：`adapter.glm` / `adapter.kimi` / `adapter.qwen`，前缀 `[TD:adapter.*]`
- 排障顺序：region → host → source（manual / hint / default）→ errorKind / bodyCode → 窗口或余额
- `region.pick` 的 `source=default` 且区域不对：凭据名没被识别，检查是否用了宿主槽位名（如 `ZAI_CODING_CN_API_KEY`）

## 七、Issue 记录（已压缩）

### Issue #1 [已修复] 2026-12-05 区域控件改两段胶囊「中国 / 海外」并移到卡顶右上角

> 关闭口径：用户 2026-12-05 决策并验收（**未验证关闭**：真实 Key 未手测）｜修复方 本仓 `client.js` / `locale`｜验证：`npm test` 222 / 221 + `npm run e2e` passed + 真机 `2.6.0-local.5` 启动日志 0 error｜TAPD：N/A

**根因**：v3.24 的三态「自动 · 国内 / 手动 · 国际」是弱色描边文字，看不出可点，也表达不明“当前在哪一区”；同时与卡头 `[ 订阅 ]` 标签并排，位置拥挤。用户要求两态、胶囊、右上角。

```text
旧：name + [自动·国内] 弱色文字 + [ 订阅 ]      → 点一次变「手动·国内」，再点「手动·国际」再点回自动
新：name ············· 右上角 [ 中国 | 海外 ] 胶囊 → 选中段实心 accent，点另一段即切换并写 prefs
```

**处理**：`client.js · RegionChip` 重写为两段 `button`（`aria-pressed` 表达选中、`disabled` 表达单区不可用）；`REGION_TEXT` 改 `中国 / 海外`；新增 `styles.regionCapsule` / `regionSegment` / `regionSegmentActive` / `regionSegmentDisabled`；`apiCardHead` 右上角对齐；`locale/zh.json` / `locale/en.json` 增 3 个键；`ui-design.md` v3.25；原型 `tools/preview/templates/p3-region-capsule.html`。

CL：未提交（本地构建 `2.6.0-local.5`）

**遗留**：① 取消「自动」档后没有回退入口，恢复按 Key 名推断需清 `prefs.json` 里该 provider 的 `providerRegion`；② 实心 accent 段在浅色主题下的对比度未复核。

### Issue #2 [已修复] 2026-12-05 P3 卡头移除重复的「[ 订阅 ] / [ API 用量 ]」

> 关闭口径：用户 2026-12-05 决策并验收（未验证关闭：真实 Key 未手测）｜修复方 本仓 `client.js`｜验证：e2e 断言「卡头不含这两个标签」passed｜TAPD：N/A

**根因**：分区标题已写明「订阅套餐（按供应商）」/「API 用量（按供应商）」，卡头再标一次属冗余，还挤占区域胶囊的右上角位置。

**处理**：`QuotaTable`（订阅卡）/ `BudgetTable`（按量卡）卡头只留供应商名 + 区域胶囊；删除 `styles.apiChip`（全仓 0 引用）；`scripts/e2e.mjs` 增断言。

CL：未提交（本地构建 `2.6.0-local.5`）

**遗留**：无。

### Issue #3 [已修复] 2026-12-05 切区后预算 / 明细混币相加，改为按币种分视图

> 关闭口径：用户 2026-12-05 选定方案 B（**未验证关闭**：真实双币历史未手测）｜修复方 本仓 `src/core.js`｜验证：L1「切区后按币种分视图」用例 + 222 / 221 + e2e passed｜TAPD：N/A

**根因**：`addRecord` 只存 `cost` 不存币种；`buildUsage` 与 `buildSummary` 都按 provider **当前**币种归桶。区域一换，历史 CNY 行的金额被当成 USD 相加（预算 / 已用）或换个符号显示（明细 / 四格），预算与明细互相矛盾。

```text
【旧】addRecord 只存 cost
      buildUsage / buildSummary 按 provider 当前币种归桶
      → 切 USD 后：CNY 行金额按 $ 相加 / 显示（同一 provider 取其当前币种）
【新】addRecord 记录 row.currency（入账当时的币种）
      读取端：rowCurrency = row.currency ?? provider.currency
      rowCurrency !== provider.currency → 整行跳过（预算 / 明细 / 汇总 / 趋势同一口径）
      → 切区 = 看该币种的账；另一币种历史留在 daily.json，切回即恢复
```

**处理**：`src/core.js · addRecord`（可计费行写 `row.currency = price.currency`）、`buildUsage · add` 与 `buildSummary · accumulate`（行级币种过滤）；`test/unit/core.test.mjs` 增「切区后按币种分视图」用例（CNY 行 + USD 行，切 USD 后 `monthCost=0.3`、`budget.used=0.3`、`remaining=4.7`、明细只剩 USD 行）。

CL：未提交（本地构建 `2.6.0-local.5`）

**遗留**：① 切区后 Tokens / 请求也按当前视图统计，只有存在另一币种历史行时才随切换变化；② 旧数据无 `currency` 字段，读取时按 provider 当前币种处理，无法回溯区分；③ 服务端返回的窗口百分比不受区域影响。

## 八、迁移与遗留

| 项 | 去向 |
|---|---|
| 真实 Key 手测（GLM / Kimi / Qwen 双区） | 用户自测；失败按 §六 锚点定位（region → host → errorKind） |
| USD 订阅估算价目 | 另立 feature：计价链支持 USD 内置目录 |
| 区域化价格页链接 / P2 只读区域标识 | 不在本计划范围 |
| MiniMax 探测是否收敛为统一机制 / `api.minimaxi.com` 备域 | 另开条目，先补真实 Key 验证 |
| 「回到自动」入口 | 暂无；需要时清 `prefs.json` 或另开入口 |
