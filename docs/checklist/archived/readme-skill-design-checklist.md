# README 优化 Skill 设计改造清单（已归档）

> 依据：用户口头需求（README 改造 skill 五层面抽象缺内容组织层）。生命周期：施工完成（6.5/7）+ skill-review 两轮检视通过，2026-11-30 经用户指令压缩归档。
> 产出：全局 skill `readme-optimization` v1.2（CE 真源 `D:\ZProjects\Context-Engineer\skills\readme-optimization\`，4 文件 220 行 + `~/.agents/skills/` junction；CE commit a74ae22）。

## 结果总览

| 项 | 结果 |
|---|---|
| Skill 落地 | SKILL.md（六层面 / 三动作 audit-rewrite-create / 红线 R1–R5 / 发布前 sync）+ anatomy.md（章节准入 / 形态二选一 / F1–F7 / 9 实例手法库）+ anti-patterns.md（通用四类 + 仓内三类）+ scorecard.md（Band A1–A7 硬门槛 / B1–B7 回报排序） |
| 两轮检视 | R1 修 8 项 + R2 修 5 项（七条硬检查全过）；关键修复：红线自噬（26%/21% 补 Prana et al. 2019 出处）、dsh 仓政策误写通则改条件表述 |
| CE 路径漂移修复 | AGENTS.md 两处 `D:\Projects\` → `D:\ZProjects\`（本 checklist Q1 同步） |
| 遗留 | 步骤 7（本仓 zh/en README 跑一次 audit 首验）未执行，随下次「审 readme」自然验证 |

## 核心设计定案（Q1–Q4，用户拍板）

| # | 定案 |
|---|---|
| Q1 | 全局 CE 真源 + junction，本仓不留副本 |
| Q2 | SKILL.md + references/（anatomy / anti-patterns / scorecard）拆分 |
| Q3 | audit / rewrite / create 三动作，audit 先行 |
| Q4 | Band 评分卡：A=事实硬门槛 FAIL 阻断，B=组织收益按每小时回报排序 |

## 能力沉淀（skill 素材来源）

- 23 条优化点总表：新增 10（L6 七能力 + 手法库 + 提交节奏 + 发布 sync）/ 强化 5 / 保留 3 / 动作与红线 5。
- F1–F7 通用关注点（两仓提交史实证抽象）：信息密度 / 定位收拢 / 深度外迁 / 前置分级 / 视觉证据（判据=文档承载能力）/ 链接即路由（注解只服务路由型列表）/ 断言传播一致。
- 信源：本仓 README 51 提交（手工微调视角）+ JvedioNext 170 提交（发布批同步视角，v13.0.0 系列章节级详析）+ 社区 4 skill（samber / adewale / awesome-copilot / LaokeQwQ）。

## 踩坑

```text
踩坑 1 · CE 路径文档漂移（2026-11-30 已修复）：
- 现象：AGENTS.md 写 D:\Projects\Context-Engineer\，实际不存在
- 根因：CE 仓库迁移到 D:\ZProjects\ 后仓库内文档未跟改
- 修复：AGENTS.md L16/L57 改 D:\ZProjects\；经 ~/.agents/skills junction 的 ResolveLinkTarget 反查确认
- 验证锚点：grep 'D:\\Projects' 仅剩 0 处 AGENTS.md 命中
- 沉淀：定位全局真源优先反查既有 junction，不信文档路径
```

## 执行日志（压缩）

- 2026-11-30：建稿 → 三路证据调研（本仓 / JvedioNext v13 详析 / 社区 skill）→ Q1–Q4 拍板 → 9 实例抽象为 F1–F7 → 施工（4 文件 + junction）→ skill-review 两轮 13 项修复 → v1.2 提交推送（CE a74ae22 / dsh 3929464）→ AGENTS.md 路径修复 → 压缩归档。
