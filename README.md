<p align="center">
  <img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/icon.png" alt="dsh-token-dash" width="96" height="96" />
</p>

<h1 align="center">dsh-token-dash</h1>

<p align="center">
  简体中文 | <a href="./README.en.md">English</a>
</p>

<p align="center">
  在 DSH 输入框旁看清今天的模型消耗、本月预算余量和 9 家供应商的用量与订阅窗口。<br />
  填 Key 自动识别订阅或 API 用量；费用、Tokens 与缓存命中全部在本地估算，当月数据可导出备份。
</p>

<p align="center">
  <a href="https://github.com/spartawhy117/dsh-token-dash/releases">最新版本</a> ·
  <a href="./CHANGELOG.md">更新日志</a> ·
  <a href="https://github.com/spartawhy117/dsh-token-dash/issues">问题反馈</a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/tag/spartawhy117/dsh-token-dash?label=version&sort=semver" alt="version" />
  <img src="https://img.shields.io/npm/dt/dsh-token-dash?logo=npm&label=npm%20downloads" alt="npm downloads" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.5_tested-4c8bf5" alt="DSH tested" />
  <img src="https://img.shields.io/github/license/spartawhy117/dsh-token-dash?label=license" alt="license" />
  <a href="https://awesome-dsh-plugin.com/zh/p/spartawhy117/dsh-token-dash"><img src="https://img.shields.io/badge/awesome--dsh--plugin-listed-6ea8ff" alt="awesome-dsh-plugin" /></a>
</p>

## 三个入口

- **Pill**：输入框底栏右侧，一行看当前模型的预算环、今日花费与真实余额；订阅模型显示各窗口的用量环。
- **浮层**：点 Pill 展开，API 态看预算、余额与用量表，订阅态看 2–3 个窗口的剩余百分比与倒计时；底部可进全量看板。
- **整页看板**：已配置供应商的卡片、四格摘要（Tokens / 费用 / 缓存命中率 / 请求）、可切指标的趋势图（费用支持双币种双轴）、模型明细与底部设置胶囊。

未配置的供应商不出卡；查询失败时保留上一次结果并标「数据待更新」，没有旧数据则显示「查询失败」；限流时保留数值并标「限流中」。

## 页面预览

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/readme-p1.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/readme-p1.png" alt="P1 输入框 Pill" width="60%" /></a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/readme-p2.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/readme-p2.png" alt="P2 浮层" width="60%" /></a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/settings.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/settings.png" alt="P3 整页看板" width="60%" /></a>
</p>

## 支持的订阅与 API Key

9 家里 5 家能读订阅窗口（GLM / Kimi / OpenCode Go / Command Code / MiniMax），4 家读余额或只统计用量（DeepSeek / OpenRouter / Qwen / Ollama）；GLM / Kimi 的 Key 探测不到订阅窗口时，按 API 用量记账。GLM / Kimi / Qwen / MiniMax 支持国内 / 国际站切换，按月计费口径随之取对应币种。任意其它 provider 仍可记账，但没有余额卡。

| 供应商 | 需要的 Key / 凭据 | 你能看到 |
|---|---|---|
| DeepSeek | DS 账号钱包 / `DEEPSEEK_API_KEY` | API：余额、本月已花、预算 |
| Zhipu GLM Coding | `ZAI_CODING_CN_API_KEY`（国内）/ `ZAI_API_KEY`（国际）/ `ZHIPU_API_KEY` / `GLM_API_KEY` | 订阅：5h + 周窗口；卡顶徽标切国内 / 国际站 |
| Kimi Coding | `KIMI_API_KEY` / `KIMI_CODING_API_KEY`；可选 `MOONSHOT_API_KEY` | 订阅：5h + 周/月窗口；可回落余额；卡顶徽标切国内 / 国际站 |
| OpenRouter | `OPENROUTER_API_KEY` | API：Credits（USD） |
| Qwen | `DASHSCOPE_API_KEY`（CNY）/ `DASHSCOPE_INTL_API_KEY`（USD）/ `QWEN_API_KEY` | API：仅本地用量；余额不支持；卡顶徽标切国内 / 国际站 |
| OpenCode Go | `OPENCODE_API_KEY` / `OPENCODE_GO_API_KEY` | 订阅：5h / 周 / 月窗口（USD） |
| Command Code | `COMMAND_CODE_API_KEY` + `COMMAND_CODE_ORG_ID` | 订阅：5h + 周窗口、Credits（CNY） |
| Ollama Cloud | `OLLAMA_API_KEY` | API：套餐剩余 + 购买余额（USD）、30 天渠道用量 |
| MiniMax | `MINIMAX_CN_API_KEY`（国内）/ `MINIMAX_API_KEY`（国际） | 订阅：5h + 周窗口，自动识别国内/国际站；`sk-api-` 按量 Key 显示余额 |
| 其它任意 provider | 无需凭据 | API：按模型名计价；未定价可补算 |

- 在 DSH 凭据设置里按上表名称保存 Key；插件只读宿主 `credentials`，不读环境变量或登录文件，保存后自动探测，订阅类可在看板底部重新检测。
- Ollama 用「自定义 OpenAI 兼容供应商」接入，route id 必须填 `ollama`；OpenCode Go 配好 LLM 路由即可复用 `OPENCODE_API_KEY`。
- 区域（国内 / 国际站）按「卡顶徽标 → 自动 / 国内 / 国际」选择，写在本地设置里、重启保持：GLM / Kimi / Qwen 由 Key 名给出默认区（`ZAI_CODING_CN_API_KEY` → 国内、`ZAI_API_KEY` → 国际、`DASHSCOPE_INTL_API_KEY` → 国际），切错只会币种不对或查询失败，再点一次即可切回；MiniMax 例外，只填 Key 就自动识别，两个 Key 都配置时同样可用徽标切换。
- 订阅模型只计 Tokens、不计费用；计费形态按 Key 固定，余额查询失败不会清零当天记账。
- **不覆盖**：不读 Cookie、控制台、宿主配置或本机登录态。

## 计费与统计口径

| 项 | 规则 |
|---|---|
| Tokens | 只读本地会话 `usage`，输入 / 缓存读 / 缓存写 / 输出分开累计；标题生成不计。 |
| 费用 | 按模型名匹配价目表，四段 Tokens 分别乘单价后按百万 Tokens 折算；全程本地估算，界面用 `≈` 标注，不是供应商账单。 |
| 缓存命中率 | `缓存读 ÷（输入 + 缓存写 + 缓存读）`；没有数据时显示 `—`。 |
| 订阅 | 计入 Tokens，不计费用；卡片「本月估算」与总费用里的订阅估算，都是按 API 价折算的参考值。 |

价格来源：社区价目表（[Gitee 镜像](https://gitee.com/oyw125/model-price-table) 优先，[GitHub](https://github.com/LaoYueHanNi/model-price-table) 兜底），取不到时用插件内置快照；美元供应商再参考 [OpenRouter 公开价](https://openrouter.ai/models)。按模型名匹配，匹配不到显示「未定价」。

## 安装

需要 DSH `0.2.1` 或更新版本（已验证版本见徽章）；DSH 0.2.2 自身要求 Node **24.9+**。

```bash
# 方式一：npm 安装（推荐）
dsh plugin --profile desktop add dsh-token-dash

# 方式二：GitHub 仓库直装（纯 JS 无构建，源码即产物）
dsh plugin --profile desktop add github:spartawhy117/dsh-token-dash

# 方式三：从 Releases 下载 dsh-token-dash-x.y.z.tgz 后本地安装（离线）
dsh plugin --profile desktop add /path/to/dsh-token-dash-x.y.z.tgz
```

更新：`update` 同名命令，或在插件设置页「价格与版本」右侧的更新按钮内完成——每次启动 DSH 与运行中每 4 小时会自动检查，发现新版本时按钮直接显示版本号。卸载：`remove` 同名命令，数据保留在 `$DSH_HOME/dsh-token-dash/`。

> DSH 0.2.2 升级后如果插件从 profile 消失，重装同一个 tarball 即可；账本与设置不随插件包删除。

## 兼容与限制

- 界面语言当前仅中文 / English；选择日语、德语、俄语等其他 DSH 语言时，插件文案显示英文回退。
- 美元结算的供应商如果只命中人民币价目表，该模型会显示「未定价」并给出原因，不会把人民币数值当成美元。
- Ollama 的余额与用量接口共享 10 次/分钟限流；触发限流时卡片保留上次数值并标「限流中」，恢复后自动更新。
- 上游接口有速率限制；余额与配额结果会缓存约 1 分钟，失败后约 10 秒重试，并发请求会合并。

## 数据与隐私

- 数据只在本机处理，不发起任何计费请求。
- 余额只访问官方接口；凭据经宿主解析，不落盘、不写日志。
- 数据默认在 `$DSH_HOME/dsh-token-dash/`：`daily.json`、`months/`、`prefs.json`。
- 导出 / 导入都在本地完成：导出设置 + 当月使用数据，不含配额、余额与日志；导入覆盖前会备份原文件。

## 日志与开发

```bash
npm run logs -- --tail 50   # 日志：$DSH_HOME/logs/dsh-token-dash/，设置页可打开
npm test                    # 单元测试
npm run e2e                 # 端到端
npm run shots               # 重生成实现侧截图
npm run pack                # 生成发布 tarball
```

## 致谢

归属与计费语义参考了以下社区插件：

- [dsh-cost-dashboard](https://github.com/mike-lee0120/dsh-cost-dashboard)
- [dsh-token-usage-lao](https://github.com/LaoYueHanNi/dsh-token-usage)
- [dsh-ui-usage-billing](https://github.com/kenz1117/dsh-ui-usage-billing)
- [dsh-spend](https://github.com/nonewind/dsh-spend)
- [dsh-stats-panel](https://github.com/zhang-jiazhi/dsh-stats-panel)
- [DshCockpit](https://github.com/Lxiayu/DshCockpit)
- [shy3130/dsh-quota](https://github.com/shy3130/dsh-quota)
- [InvisibleSirius/dsh-quota-dashboard](https://github.com/InvisibleSirius/dsh-quota-dashboard)
