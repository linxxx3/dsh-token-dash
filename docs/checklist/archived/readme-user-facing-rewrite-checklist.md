# README 用户视角重写（页面现状 + 订阅 / API Key 范围）Checklist（归档）

> 依据：参考档案 `docs/reference/spartawhy117-jvedionext.md`；改稿前基线 HEAD `c92600a`（README 177 行 / EN 178 行）。<br>
> 交付：`b1076db`（README.md / README.en.md / P1/P2 2 态图 / 预览模板 / `--width` 渲染参数 / 参考档案）。<br>
> 状态：已归档（2026-11-30）；后续 README 问题另开 checklist。<br>
> 回退：`git revert b1076db`；归档提交只移动本文件并更新 AGENTS 登记。

## 1. 结果总览

| 阶段 | 一句话 | 状态 |
|---|---|---|
| 一 · 现状核对 | 量出 4 项结构 + 9 项事实，共 13 项 | ✅ |
| 二 · 页面图 | P1/P2 2 态图 1440 宽、#151517；P3 沿用 settings.png | ✅ |
| 三 · 改稿 | 中英 README 重写；ZH 141 行 / EN 143 行 | ✅ |
| 四 · 复核 | A1–A11 全过，用户确认归档 | ✅ |

## 2. 交付结果

| 项 | 结果 |
|---|---|
| README | ZH 141 行 / 9 个 H2；EN 143 行 / 9 个 H2；均 ≤150 |
| 首屏 | 定位 2 行 → 三个入口 → 3 张页面图（ZH 同宽 60%） |
| 范围表 | 3 列：供应商 / Key / 能看到；16 个凭据名；不展开端点 |
| 计费口径 | 新增 4 行表 + 价格来源段（Gitee / GitHub / OpenRouter） |
| 页面图 | readme-p1 1440×284、readme-p2 1440×640；P3 settings 1440×2204 |
| 验证 | Key 16/16、禁词 0、H2 9/9、资源 6/6；未跑测试 |

## 3. 决策记录

| # | 定案 |
|---|---|
| D1 | 图墙置于三入口之后；不设全宽主图 |
| D2 | 删除界面实现规格，只留页面行为与状态 |
| D3 | P1/P2 用预览 2 态图；P3 沿用 2.5.0 settings.png；page-p3 v2.0.2 不采用 |
| D4 | 日志/开发压到 9 行；删 `stats` |
| D5 | `listing/` 简介不改，记遗留 |

## 4. 交付文件

- `README.md` / `README.en.md`
- `docs/pic/readme-p1.png` / `readme-p2.png`（新增）；`settings.png` 未改
- `tools/preview/templates/readme-p1.html` / `readme-p2.html`（新增）
- `tools/preview/render.mjs`（新增 `--width`、最小高度 120）；`tools/preview/README.md`
- `docs/reference/spartawhy117-jvedionext.md`（参考档案）

## 5. 验收

| # | 检查 | 证据 |
|---|---|---|
| A1 | 首图位置 | 两份均在第 43 行 |
| A2 | 实现规格 0 | 9 个禁词 0 命中 |
| A3 | Key 覆盖 | 16 / 16 |
| A4 | 表格结构 | 3 列；端点 URL 0 |
| A5 | 重复事实 | profile 1 / Qwen 1 / rc.5 仅徽章 |
| A6 | 图墙 | ZH 3 图同宽 60%；EN 5 图可点开 |
| A7 | 中英对齐 | H2 9 / 9，命令集一致 |
| A8 | 体量 | ZH 141 / EN 143 |
| A9 | 页面状态 | 覆盖未配置 / 查询失败 / 待更新 / 限流 4 类 |
| A10 | 资源 | 6 个引用图存在 |
| A11 | 计费口径 | 4 行表 + 3 个来源链接 |

## 6. 遗留

| # | 内容 | 去向 |
|---|---|---|
| L1 | `listing/` 简介仍只写 GLM / Kimi | 需单独授权 |
| L2 | page-p3 预览稿 v2.0.2 缺「本月估算」/ Ollama | 暂用 settings.png；更新模板另开工具轮 |
| L3 | 测试数未回填 | 只保留 `npm test`，未跑测试 |
| L4 | readme-p1/p2 无英文模板 | EN 沿用 `docs/pic/en/*.png` |

## 7. 踩坑

踩坑 1 · 参考档案的「一条 ≤30 字」不能直接套范围表（2026-11-30 [已规避]）：特性区标准会把 Key / 形态压成口号；范围仍用表，短句只给三个入口；验证 A3 / A4，结论沉淀在 §2 / §5.1。

## 8. 执行日志

| 轮次 | 结果 |
|---|---|
| 1 | 读参考 / 源码 / 截图，产出稿；自检修 6 类 |
| 2–4 | 批准 D1–D5；preview 出图；P1/P2 缩为 2 态 |
| 5–8 | README 改稿；徽章 rc.5；注 6→4 条；范围表 5→3 列 |
| 9 | P1/P2 重出 1440 宽 / #151517；README 三图 60% |
| 10 | 新增计费与统计口径；A1–A11 收口 |
| 归档 | 用户确认，压缩归档至 `archived/` |

## 9. plan 回写

不适用：无关联 feature plan；README 口径不写入 `docs/design.md`。
