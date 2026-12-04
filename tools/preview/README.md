# tools/preview

组件与布局的「真实比例」预览工具：规格 + 模板 → 单文件 HTML，直接在 IDE 里预览；只有需要静态图时才截 PNG。原型本身是设计依据，会反向约束 `ui-design.md` 与实现。

## 为什么需要

- 手搓临时 HTML 看比例，尺寸/字号会散落在各处，改一次要改三处；本目录把数值收进 `spec.mjs`。
- 预览产物（HTML / PNG）属于临时产物，不该进 `docs/pic/`；但生成的**方法**与原型要可复现、可入库、可 review。

## 四层约定

| 层 | 位置 | 入库 | 谁写 | 说明 |
|---|---|---|---|---|
| 定稿原型 | `templates/` | 是 | 人写 + review | 数值走 `spec.mjs`，可被设计文档引用 |
| 探索稿 | `drafts/` | 是 | 人写，可粗糙 | 允许硬编码；定稿后 promote |
| 生成物 | `.tmp/preview/` | 否 | 仅 `render.mjs` | HTML（默认）；PNG 仅在 `--png` / publish 时生成 |
| 定稿图 | `docs/pic/` | 是 | 仅 `preview:publish` | README / 设计文档引用 |

## 结构与命令

```text
tools/preview/
  spec.mjs              # 尺寸/字号单一来源
  render.mjs            # 模板 + spec → 截图（支持 drafts/<name>）
  templates/
    _base.css           # 公共样式（卡片、Gauge、kv 行）
    _ring.js            # 环的统一绘制与状态判定（所有模板共用）
    ring.html           # 环全量状态：矩阵 / 阈值边界 / 尺寸档位 / 环心标签
    inline-ring.html    # InlineRing：P1/P2 内联组合 4 态 × 2 尺寸
    cards-sub.html      # 订阅卡 6 态（带供应商名）
    cards-api.html      # 按量卡 5 态（预算可编辑）
    page-p1.html        # P1 底栏 Pill 状态页（设计稿）
    page-p2.html        # P2 浮层：按量 / 订阅两种（设计稿）
    page-p3.html        # P3 整页：两表 + 两格卡 + 明细 + 胶囊（设计稿）
    readme-p1.html      # README 图：P1 API / 订阅 2 态
    readme-p2.html      # README 图：P2 API / 订阅 2 态
  drafts/               # 探索稿：允许粗糙，定稿后移入 templates/
```

```bash
npm run preview ring             # → .tmp/preview/ring.html（IDE 直接预览）
npm run preview inline-ring
npm run preview cards-sub
npm run preview cards-api
npm run preview page-p1          # 页面级设计稿：P1 / P2 / P3
npm run preview page-p2
npm run preview page-p3
npm run preview readme-p1         # README 用 2 态图
npm run preview readme-p2
npm run preview:publish readme-p1 -- --width 720   # 1440 宽（2x）
npm run preview drafts/explore   # → .tmp/preview/draft-explore.html
npm run preview ring -- --png    # 需要静态图时再截 → ring.png（2x）
npm run preview ring -- --png --scale 3
npm run preview:publish ring     # → docs/pic/ring.png（仅定稿）
```

- `cards-api` 的预算输入框可直接改值，环、状态与计划余额即时重算，用于验证阈值与超支表现。
- `--width <n>` 指定 CSS 视口宽（默认 1000）；PNG 实际宽 = n × scale（默认 2）。

## 整页设计稿

`templates/page-p1|p2|p3.html` 是整页设计稿（可改样式、可改假数据）：

```bash
npm run preview page-p3            # IDE 打开 .tmp/preview/page-p3.html
```

它们与组件模板同属「设计态」，不代表当前 `client.js` 的实现。`readme-p1|p2.html` 是 README 配图专用 2 态版（API / 订阅）；实现侧截图仍由 `npm run shots` 产出。

设计页页宽为 `100% / max-width 952`，卡片随可用宽度自动换行：1000 宽订阅 4 列、760 宽 3 列、520 宽 2 列；明细表在窄屏走内部横向滚动，整页不出现横向滚动。`readme-p1|p2` 是 README 专用 2 态图，页宽分别用 430 / 800，渲染时加 `--width 720` 输出 1440 宽。

## 模板对照

| 模板 | 对应设计章节 | 状态 | 覆盖 |
|---|---|---|---|
| `ring.html` | `ui-design.md` §2.5.1 ProgressRing | final | 6 态 + 3 组边界 + 3 档尺寸 + 3 种环心 |
| `inline-ring.html` | §3 P1 / §4.4 订阅行 | final | 4 态 × 2 尺寸 + 组合示例 |
| `cards-sub.html` | §5.4 订阅套餐 | final | 6 态 |
| `cards-api.html` | §5.3 按量计价 | final | 5 态 |
| `page-p1.html` | §3 P1 Pill | final | 8 种形态（normal/warn/over/未设置/无余额/2窗/3窗/临界） |
| `page-p2.html` | §4 P2 浮层 | final | 按量（四列主区）/ 订阅（窗口行 + 剩余·倒计时）两种形态 |
| `page-p3.html` | §5 P3 整页 | final | 两表 + 两格卡 + 8 列明细 + 设置胶囊 |
| `p3-region-capsule.html` | §5.3 / §5.4 卡头与区域胶囊（v3.25） | final | 现状对照 + 中国 / 海外两态（订阅、按量、单区置灰）+ 汇总与明细口径 |
| `readme-p1.html` | §3 P1 Pill | final | README 用 2 态（API / 订阅三窗） |
| `readme-p2.html` | §4 P2 浮层 | final | README 用 2 态（API / 订阅三窗） |

新增模板时补一行；状态用 `draft` / `final`，不写具体日期。

`readme-p1|p2.html` 只保留 API / 订阅两态，用于 README 配图；`page-p1|p2.html` 继续保留全量状态页。

## 改动联动

> 顺序固定：**先改 `spec.mjs` / 模板 → 看预览 → 再回写设计文档与 checklist**，不允许文档先行。

| 改动类型 | 需要同步的位置 | 验证 |
|---|---|---|
| 环径、字号、间距、颜色 | `spec.mjs` → 重跑预览 → `ui-design.md` 对应章节 → checklist §九 → 后续 E2E 尺寸断言 | `npm run preview <name>` 目检 |
| 新增 / 调整卡片状态 | `tools/mock/fixtures.mjs` 数据 + 对应模板 → IDE 预览 `cards-*.html` → `tools/mock/AGENTS.md` §2 状态表 | 逐态对照，缺一态即不合格 |
| 新增 provider | fixtures 六处（provider / windows / usage / todayModels / monthModels / pricingLinks）→ 预览 → 状态覆盖表 | `npm run shots` + 预览 |
| 改交互（预算输入、展开、编辑） | 模板 JS + `ui-design.md` 交互章节（§5.6 等）+ checklist 对应 D 条目 | 预览里实际改值 / 点击一遍 |
| 新增或删除模板 | `templates/` + 本文件「模板对照」表；若进 README 另走 publish | `npm run preview <name>` |
| 定稿图换图 | `preview:publish` → `docs/pic/` → README / README.en 图片链接 | 目检 `docs/pic` 与 README |
| 只改文档规格 | 先回到原型确认，再改 `ui-design.md`；数字不复制到两处 | 原型与文档逐条对照 |

## 新增与晋升

**探索**：在 `drafts/` 写 `<name>.html`，`npm run preview drafts/<name>` 直接看效果，不必先接 `spec.mjs`。

**定稿**（晋升为 `templates/`）：

1. 把硬编码数值搬进 `spec.mjs`，模板改用 `var(--…)` 与 `window.__SPEC__`。
2. 移入 `templates/<name>.html`，删掉 `drafts/` 旧稿。
3. 跑 `npm run preview <name>` 确认与草稿一致。
4. 在「模板对照」表登记，并回写 checklist / `ui-design.md` 的对应章节。
5. 需要进 README 的图才 `npm run preview:publish <name>`。

## 纪律

- **手写 HTML 永不落 `.tmp/`**：探索进 `drafts/`，定稿进 `templates/`；`.tmp/preview/` 只接受渲染器输出。
- 文档引用稳定路径（`templates/…`）或命令，不引用 `.tmp/`。
- `docs/pic/` 只接受 publish 写入；分析跑留在 `.tmp/preview/`。
- 默认不截图：IDE 预览 HTML 即可；PNG 只在 `--png` / publish 时生成。
- 尺寸变更只改 `spec.mjs`；预览与后续 E2E 断言都从它取值。
