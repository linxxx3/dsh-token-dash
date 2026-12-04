# MiniMax 订阅套餐（Token Plan / M Plan）用量显示

> 状态：已实施（`2.6.0-local.3`）<br>
> 完成时间：2026-12-05<br>
> 关联逻辑根：`dsh-token-dash`（`src/quota-sources.js` / `src/adapters.js` / `src/providers.js` / `src/store.js` / `client.js`）<br>
> 关联资料：[`design.md`](../../design.md)（§Provider 源表）、[`ui-design.md`](../../ui-design.md)（§5.4 / §5.5）、[`feature_provider_region_switch.md`](../active/feature_provider_region_switch.md)（区域扩展）

## 一、最终需求与范围

| ID | 最终处置 | 需求 / 边界 / 风险 | 最终结论或迁移去向 |
|---|---|---|---|
| REQ-01 | 完成（真实 Key 未验证） | 接入 MiniMax，P1/P2/P3 显示 5h + 周 | 本地包 `2.6.0-local.3` 已装 desktop；真实 Key 待用户 |
| REQ-02 | 完成 | 区域零配置：两区探测，命中区决定端点/币种 | L1 覆盖错槽位/换区/pin；任意槽位 Key 出卡 |
| REQ-03 | 完成 | `100-remaining`；status 2→100、3→不出窗/不限量 | L1：42.5%→57.5%、100%、不限量、空窗 |
| REQ-04 | 完成 | 200 + 业务码非 0 失败；1004=auth | L1：失败卡 + auth 日志 |
| REQ-05 | 完成 | 区内备域；仅鉴权失败换区；429/stale | L1：主域故障仍出数；网络不跨区 |
| REQ-06 | 完成 | subscription cost=0、不进预算；9 家契约/归属 | L1：无预算环；其余 8 家零回归 |
| REQ-07 | 完成 | `sk-api-` 查余额；双 Key 徽标切区 | L1 + e2e：api 卡；切换写 prefs |
| REQ-08 | 完成 | 文档同步 | README / design / ui-design / CHANGELOG 已更新 |

## 二、最终实现

### 3.0 最终改动总览

| ID | 类型 | 文件 | 开发改动说明 |
|---|---|---|---|
| CHG-01 | 新增 | `src/quota-sources.js` | 常量 / `parseMiniMaxRemains` / `parseMiniMaxBalance` / minimax 源表行：6 端点、剩余→已用、status 2/3、业务码、按量余额、regions/keyKinds |
| CHG-02 | 新增 | `src/adapters.js` | `resolveCredentialSet` / `regionCandidates` / `fetchRegion` / `readPaygoBalance` / `readDeclarativeSource` / `toSnapshot` / `logAdapterEvents` / `kimiCodingQuota` / `parseKimiQuota`：区域探测、pin、备域、按量、region 透出、Kimi UA + snake/camel |
| CHG-03 | 修改 | `src/providers.js` | 别名 / `PROVIDER_ORDER` / descriptor：9 家、CNY 订阅、无默认模型 |
| CHG-04 | 修改 | `src/store.js` | `DEFAULT_PREFS` / `normalizeRegionMap` / `loadPrefs`：`providerRegion` 白名单 |
| CHG-05 | 修改 | `index.js` | `normalizePrefs` / PUT `/prefs` / import：透传、区域变化清 pin、日志计数 |
| CHG-06 | 修改 | `client.js` | `subscriptionEmptyText` / `RegionChip` / `P2Windows` / `Panel` / `TrendChart`：空态、徽标、P2 12/8 节奏、双币最近柱悬停 |
| CHG-07 | 修改 | `locale/zh.json` / `locale/en.json` | 不限量 / 自动 / 手动 / 国内 / 国际 / 切换区域 |
| CHG-08 | 测试 | `test/unit/*` / `scripts/e2e.mjs` | 解析 / 探测 / pin / 余额 / 徽标 / P2 间距 / 双币真实鼠标悬停 |
| CHG-09 | 修改 | `docs/design.md` / `docs/ui-design.md` / `README*` / `package.json` / `CHANGELOG.md` | 9 家 / region / 按量 / v3.21–v3.23 / local `2.6.0-local.3` |
| CHG-10 | 新增 | `tools/preview/spec.mjs` / `render.mjs` / `templates/page-p2.html` / `drafts/*` | P2 12/8 契约、正式原型、B 方案与现状对照稿 |

### 2.1 最终结构

~~~text
quota-sources.js  端点 + parseMiniMaxRemains / parseMiniMaxBalance + minimax 行
adapters.js       resolveCredentialSet / regionCandidates / fetchRegion / readPaygoBalance
                  readDeclarativeSource 区域探测；toSnapshot 透出 region(s)/manualMiss
providers.js      别名 + 顺序 + descriptor
store.js          providerRegion 白名单
index.js          prefs 透传 + 区域变化清 pin
client.js         subscriptionEmptyText + RegionChip + P2 节奏 + 趋势悬停
~~~

~~~mermaid
flowchart TD
  IN["minimax 请求"] --> CRED{"有 Key？"}
  CRED -->|"无"| NONE["misses: minimax:none"]
  CRED -->|"有"| KIND{"sk-api- ？"}
  KIND -->|"是"| BAL["query_balance → api 卡"]
  KIND -->|"否"| REG["区域候选：手动 → pin → 有 Key 区 → 其余"]
  REG --> GET["GET token_plan/remains（4s 探测）"]
  GET --> F{"HTTP"}
  F -->|"401/403"| NEXT{"还有区？"}
  F -->|"网络/5xx/404/405"| ALT["同区备域一次"]
  F -->|"429"| LIMIT["沿用旧快照"]
  F -->|"200"| BIZ{"base_resp.status_code = 0 ？"}
  ALT -->|"成功"| BIZ
  ALT -->|"失败"| FAIL["失败卡"]
  BIZ -->|"否（1004）"| NEXT
  BIZ -->|"是"| WIN["5h / 周映射"]
  NEXT -->|"有"| GET
  NEXT -->|"无"| FAIL
  WIN --> CARD["订阅卡"]
  LIMIT --> CARD
~~~

- 源表行：`{ id, kind, currency, credential:{refs}, quota:{regions,hint,keyKinds,probeTimeoutMs,paygo,parse} }`；首项主域，其后同区备域。
- 区域顺序：手动（有 Key）→ pin → 有 Key 区 → 其余；最多两区；成功才 pin，鉴权失败/区域设置变化清 pin。
- 解析：remains → `{windows,unlimited?,businessError?}`；余额缺 `available_amount` 记 error；快照透出 `region/regions/manualMiss`。
- prefs/UI：`providerRegion:{id:'cn'/'global'}`；`subscriptionEmptyText` + `RegionChip`。

### 2.3 关键陷阱

| 项 | 约束 |
|---|---|
| 200 ≠ 成功 | 只看 `base_resp.status_code` |
| 百分比是剩余 | 必须取补数；status 2 强制 100%、3 跳过 |
| 跨区边界 | 只有鉴权失败换区；网络/5xx/429 不换 |
| 业务错误 | 不落 windows；unlimited 走 `_quotaError` |
| 5h 长度 | 取 `end_time`，不写死 5 小时 |
| 按量 Key | `sk-api-` 查余额；缺字段记 error，不写 0 |
| 双币悬停 | 按最近柱命中，不能回退日期槽中心（category/axis 语义） |

## 三、不改动 / 边界

- 不改 `pricing.js` / `match.js` / `catalog.json` / `daily.json`；CNY 估算由社区表提供，USD 不估算。
- 其余 8 家源表行、预算与订阅语义不变；只新增 `providerRegion` 一个 prefs 键；单卡 + 徽标。
- 不读 env / 文件 / Cookie；不做双卡、档位名、离线价、默认模型。

## 四、最终验收

| 项 | 来源 | 环境与方式 | 结果 |
|---|---|---|---|
| 区域 / 窗口 / 业务码 / 回退 / 计费 / 按量 / 徽标 / 9 家 | REQ-01~07 | 本地 `npm test`（2026-12-05） | 通过：213 pass / 1 skipped |
| P2 纵向 12/8 | Issue #3 | 本地 `npm run e2e`（web fixture） | 通过：订阅态 / API 态各 ±1px |
| 双币最近柱悬停 | Issue #2 | e2e 真实鼠标：柱中心 / gap / 短柱上方 / 零高柱 | 通过：虚线 ±1px、圆点 ±2px |
| Kimi 身份头 / 双命名 | Issue #1 | L1 adapters 38 tests | 通过；真实 Key 未验证 |
| 真实 Key（MiniMax / Kimi） | REQ-01 | 无凭据 | 未验证（用户 2026-12-05 确认归档；不伪造通过） |
| 本地包 | 交付 | `npm run pack` + desktop install | `2.6.0-local.3` 已装 |
| plan 校验 | 质量门槛 | `validate_plan.py` | 0 error |

> 真实 Key 未实测，不伪造通过结论；装包后需重启桌面端生效。

## 五、Issue 记录（已压缩）

### Issue #1 [已修复] 2026-12-05 Kimi Coding 配额读取缺身份头 / 字段命名未验证

> 关闭口径：用户要求按已完成收口（无真实 Key）｜本仓 `src/adapters.js`｜验证：L1 adapters 38 tests；真实 Key 未验证｜TAPD：N/A

**根因**：Kimi usages 请求只带 accept/authorization，缺 `User-Agent: KimiCLI/1.6` 时可能 404；解析只读 snake_case 的 `limit_5h` / `limit_month_*` / `record.usage`，没有 `limit_7d` 与 camelCase 分支；reset 只按数字处理。

~~~text
【第 1 步】配置 KIMI_API_KEY（sk-kimi-...）
【第 2 步：★候选 1】kimiCodingQuota → requestJson(KIMI_USAGES, Bearer)
  只带 accept + authorization；社区要求 User-Agent: KimiCLI/1.6，缺失可能 404
【第 3 步：★候选 2】响应成功但字段为 camelCase（limit5h / limit7d）
  parseKimiQuota 只读 limit_5h / limit_month_* / record.usage / limits → windows=[] → quota.parse
【第 4 步】自动模式回落余额；无余额 Key 时 _quotaError，卡片显示「套餐查询失败」
【对比】官方 kimi-code 带身份头 + Bearer + Accept；内部 schema 用 camelCase
【修复】补身份头 + 兼容 snake/camel；区域与主机不在本 Issue
~~~

**处理**：`kimiCodingQuota` 加 `KIMI_UA`；`parseKimiQuota` 兼容 `limit_5h|limit5h`、`limit_7d|limit7d`、`limit_month_code|monthCode`、`limit_month_total|monthTotal`；reset 支持数字/数字串/ISO；窗口顺序 5h/week/month；保留 usage/limits 兜底。单测覆盖 UA、双命名、ISO。
CL：N/A（git 仓，commit ffe4fcb）

**遗留**：真实 Kimi Key 手测未执行；若仍 404，按 host/region 归 `feature_provider_region_switch.md`。

### Issue #2 [已修复] 2026-12-05 双币种「费用」趋势悬停仍可能落在日期槽中心（P3）

> 关闭口径：用户截图反馈｜本仓 `client.js` + `scripts/e2e.mjs`｜验证：2026-12-05 本地 e2e（真实鼠标；柱中心 / gap / 短柱上方 / 零高柱各 ±1px）｜TAPD：N/A

**根因**：首次修复只给「有高度的视觉柱」挂 `onMouseEnter`；槽内 gap、短柱上方、零高柱、底部空隙没有柱级目标，回退槽级 fallback 的「槽中心 + 主序列」，正是 category/axis/shared 语义；e2e 用 `dispatchEvent` 直打柱上，漏掉真实指针路径。

~~~text
【第 1 步】双币一槽两柱：每根柱 onMouseEnter 写 center/ratio
【第 2 步：★根因】柱体之外的槽内区域（gap / 短柱上方 / 零高柱 / 底部）命中槽
  槽 fallback 固定 center=槽中心、ratio=主序列 → 虚线落在两柱之间
【第 3 步】截图鼠标在两柱之间/底部，与 fallback 坐标一致
【对比】单币一槽一柱，槽中心=柱中心，正常
【修复】槽级 mousemove：按指针 x 到两柱中心距离选最近柱；center 用该柱中心；删除双币 fallback
~~~

**处理**：`TrendChart` 删除柱级 `onMouseEnter` / `centerOfBar`；槽级 `onMouseEnter` / `onMouseMove` 统一走 `hoverAtDualSlot`，按指针 x 选最近柱，`center` 取该柱 rect、`ratio` 取该序列；`hover` 增 `series/index`，同柱内移动不重复 setState；单币路径不变。`scripts/e2e.mjs` 改真实鼠标覆盖柱中心 / gap / 短柱上方 / 零高柱列，断言虚线中心为柱中心 ±1px 且不等于槽中心。`docs/ui-design.md` §5.5 同步。
CL：未提交（P4 for edit）

**遗留**：无

### Issue #3 [已修复] 2026-12-05 P2 订阅窗口行贴顶、与下方范围/表格间距过大（订阅态）

> 关闭口径：用户截图反馈｜本仓 `client.js` + `tools/preview`｜验证：2026-12-05 本地 e2e（订阅态 / API 态 12 / 8 节奏，各 ±1px）｜TAPD：N/A

**根因**：P2 面板纵向没有统一间距体系：窗口网格残留 `paddingBottom: 15`（倒计时绝对定位时代的补偿，`SubWindow` 已在 Issue #6 改为正常流），范围胶囊又加 `marginTop: 12`；标题→供应商→窗口均为 0 margin，空白单侧堆叠。

**处理**：`styles.panel` 改 flex column + gap 12；新增 `p2SubBlock` / `p2RangeGroup`（gap 8）与 `p2Windows`（gap 12）；删除窗口 `paddingBottom: 15`、胶囊与 footer 的 `marginTop: 12`；API 态共用骨架。`tools/preview` 同步 12/8 契约；e2e 增加 header / provider / windows / capsule / table / footer 间距断言。
CL：N/A（git 仓，commit ffe4fcb）

**遗留**：README 配图模板 `readme-p2.html` 与 `docs/pic/readme-p2.png` 未重出，待下次 publish 统一。
