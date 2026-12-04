<p align="center">
  <img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/icon.png" alt="dsh-token-dash" width="96" height="96" />
</p>

<h1 align="center">dsh-token-dash</h1>

<p align="center">
  <a href="./README.md">简体中文</a> | English
</p>

<p align="center">
  See today's model spend, monthly budget headroom, plus usage and subscription windows for 9 providers right next to the DSH input box.<br />
  Paste a key and the billing mode is detected automatically; cost, Tokens and cache hits are estimated locally, and the current month can be exported.
</p>

<p align="center">
  <a href="https://github.com/spartawhy117/dsh-token-dash/releases">Latest release</a> ·
  <a href="./CHANGELOG.md">Changelog</a> ·
  <a href="https://github.com/spartawhy117/dsh-token-dash/issues">Feedback</a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/v/tag/spartawhy117/dsh-token-dash?label=version&sort=semver" alt="version" />
  <img src="https://img.shields.io/npm/dt/dsh-token-dash?logo=npm&label=npm%20downloads" alt="npm downloads" />
  <img src="https://img.shields.io/badge/DSH-0.2.2--rc.5_tested-4c8bf5" alt="DSH tested" />
  <img src="https://img.shields.io/github/license/spartawhy117/dsh-token-dash?label=license" alt="license" />
  <a href="https://awesome-dsh-plugin.com/p/spartawhy117/dsh-token-dash"><img src="https://img.shields.io/badge/awesome--dsh--plugin-listed-6ea8ff" alt="awesome-dsh-plugin" /></a>
</p>

## Three entry points

- **Pill**: sits at the right of the composer footer; one line shows the current model's budget ring, today's spend and real balance, or one ring per subscription window.
- **Panel**: click the Pill for budget, balance and the usage table, or 2–3 subscription windows with remaining percentage and countdown; the footer opens the full dashboard.
- **Full dashboard**: cards for configured providers, a four-cell summary (Tokens / cost / cache hit rate / requests), a metric-switchable trend chart (dual-currency, dual-axis for cost), the model breakdown and the settings capsule.

Providers without a key get no card. A failed query keeps the last value and marks it "Data may be stale", or shows "Query failed" when there is none; rate-limited cards keep their last values with a "Rate limited" note.

## Preview

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/pill-api.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/pill-api.png" alt="P1 Pill - API usage" width="49%" /></a>
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/pill-sub.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/pill-sub.png" alt="P1 Pill - subscription" width="49%" /></a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/panel-api.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/panel-api.png" alt="P2 panel - API usage" width="49%" /></a>
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/panel-sub-3.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/panel-sub-3.png" alt="P2 panel - subscription" width="49%" /></a>
</p>

<p align="center">
  <a href="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/settings.png"><img src="https://raw.githubusercontent.com/spartawhy117/dsh-token-dash/main/docs/pic/en/settings.png" alt="P3 full dashboard" width="60%" /></a>
</p>

## Supported subscriptions & API keys

Five of the nine providers expose subscription windows (GLM / Kimi / OpenCode Go / Command Code / MiniMax); the other four expose balance or usage only (DeepSeek / OpenRouter / Qwen / Ollama). GLM and Kimi fall back to API usage when their key returns no subscription windows. GLM / Kimi / Qwen / MiniMax support a China / global switch; after switching, card amounts, the detail table and the four summary cells count only rows in that region's currency, and switch back restores the rest. Any other provider is still recorded, but gets no balance card.

| Provider | Key / credential | What you get |
|---|---|---|
| DeepSeek | DS account wallet / `DEEPSEEK_API_KEY` | API: balance, month-to-date spend, budget |
| Zhipu GLM Coding | `ZAI_CODING_CN_API_KEY` (China) / `ZAI_API_KEY` (global) / `ZHIPU_API_KEY` / `GLM_API_KEY` | Subscription: 5h + weekly windows; card pill switches China / global |
| Kimi Coding | `KIMI_API_KEY` / `KIMI_CODING_API_KEY`; optional `MOONSHOT_API_KEY` | Subscription: 5h + weekly/monthly windows; balance fallback; card pill switches China / global |
| OpenRouter | `OPENROUTER_API_KEY` | API: credits (USD) |
| Qwen | `DASHSCOPE_API_KEY` (CNY) / `DASHSCOPE_INTL_API_KEY` (USD) / `QWEN_API_KEY` | API: local usage only; no balance; card pill switches China / global |
| OpenCode Go | `OPENCODE_API_KEY` / `OPENCODE_GO_API_KEY` | Subscription: 5h / weekly / monthly windows (USD) |
| Command Code | `COMMAND_CODE_API_KEY` + `COMMAND_CODE_ORG_ID` | Subscription: 5h + weekly windows, credits (CNY) |
| Ollama Cloud | `OLLAMA_API_KEY` | API: plan + purchased credits (USD), 30-day channel usage |
| MiniMax | `MINIMAX_CN_API_KEY` (China) / `MINIMAX_API_KEY` (global) | Subscription: 5h + weekly windows, region auto-detected; `sk-api-` keys show balance |
| Any other provider | None | API: priced by model name; unpriced rows can be backfilled |

- Save keys under the names above in DSH's credential settings; the plugin reads only host `credentials` (not env vars or login files) and detects them automatically. Subscription providers can be rechecked from the dashboard footer.
- For Ollama, use a custom OpenAI-compatible provider with route id `ollama`; OpenCode Go reuses `OPENCODE_API_KEY` once the LLM route is configured.
- Region (China / global) is a two-segment pill in the card's top-right corner, stored in local settings so it survives restarts. GLM / Kimi / Qwen default from the key name (`ZAI_CODING_CN_API_KEY` → China, `ZAI_API_KEY` → global, `DASHSCOPE_INTL_API_KEY` → global); clicking the other segment switches, and picking the wrong one only changes the currency or fails the query. MiniMax is the exception: a single key is detected automatically, and the other segment is greyed out when only one region is available.
- Subscription models count Tokens but not cost; the billing mode is fixed per key, and a failed balance query never resets today's ledger.
- **Not covered**: no cookies, console scraping, host config or local login state.

## Billing & data sources

| Item | Rule |
|---|---|
| Tokens | Read from the local session `usage`; input / cache read / cache write / output are accumulated separately; title generation is excluded. |
| Cost | Prices are matched by model name; each of the four token buckets is multiplied by its price and divided by one million. Estimates are local and marked `≈`, never provider invoices. |
| Cache hit rate | `cache read ÷ (input + cache write + cache read)`; shows `—` when there is no data. |
| Subscription | Counts toward Tokens, not cost; the card's "estimated this month" and the subscription estimate in total cost are reference values at API prices. |

Prices come from the community model-price-table ([Gitee mirror](https://gitee.com/oyw125/model-price-table) first, [GitHub](https://github.com/LaoYueHanNi/model-price-table) fallback), with a bundled snapshot when neither is reachable; USD providers also use [OpenRouter](https://openrouter.ai/models) public prices. Matching is by model name; unmatched models show "Unpriced".

## Install

Requires DSH `0.2.1` or newer (the tested version is shown in the badge); DSH 0.2.2 itself requires Node **24.9+**.

```bash
# Option 1: install from npm (recommended)
dsh plugin --profile desktop add dsh-token-dash

# Option 2: install straight from the GitHub repo (plain JS, no build step)
dsh plugin --profile desktop add github:spartawhy117/dsh-token-dash

# Option 3: download dsh-token-dash-x.y.z.tgz from Releases and install locally (offline)
dsh plugin --profile desktop add /path/to/dsh-token-dash-x.y.z.tgz
```

Update: run `update` with the same name, or use the update button on the right of "Pricing & version" in settings. The plugin checks once at every DSH start and every 4 hours while running; when a new version exists the button shows the version number directly. Remove: run `remove` with the same name; data stays in `$DSH_HOME/dsh-token-dash/`.

> If the plugin disappears from the profile after a DSH 0.2.2 upgrade, reinstall the same tarball. The ledger and settings are not deleted with the plugin package.

## Compatibility & limitations

- The UI currently ships Chinese / English only. Other DSH languages (Japanese, German, Russian, etc.) fall back to English.
- A USD-billed provider that only matches the CNY price table shows "Unpriced" with a reason instead of rendering CNY numbers as USD.
- Ollama's balance and usage endpoints share a 10 requests/minute limit; when rate limited the card keeps the last values with a "Rate limited" note and recovers automatically.
- Upstream APIs are rate-limited; balance and quota results are cached for about a minute, failures retry after about 10 seconds, and concurrent requests are coalesced.

## Data & privacy

- Everything runs locally; no billing requests are made.
- Balances come from official endpoints only; credentials are resolved by the host and are never written to disk or logs.
- Data lives in `$DSH_HOME/dsh-token-dash/`: `daily.json`, `months/`, `prefs.json`.
- Export/import is local: settings + current-month usage, without quotas, balances or logs; the existing files are backed up before an import overwrites them.

## Logs & development

```bash
npm run logs -- --tail 50   # $DSH_HOME/logs/dsh-token-dash/; the settings page opens the folder
npm test                    # unit tests
npm run e2e                 # end-to-end
npm run shots               # regenerate implementation screenshots
npm run pack                # build the release tarball
```

## Acknowledgements

Attribution and billing semantics learned from these community plugins:

- [dsh-cost-dashboard](https://github.com/mike-lee0120/dsh-cost-dashboard)
- [dsh-token-usage-lao](https://github.com/LaoYueHanNi/dsh-token-usage)
- [dsh-ui-usage-billing](https://github.com/kenz1117/dsh-ui-usage-billing)
- [dsh-spend](https://github.com/nonewind/dsh-spend)
- [dsh-stats-panel](https://github.com/zhang-jiazhi/dsh-stats-panel)
- [DshCockpit](https://github.com/Lxiayu/DshCockpit)
- [shy3130/dsh-quota](https://github.com/shy3130/dsh-quota)
- [InvisibleSirius/dsh-quota-dashboard](https://github.com/InvisibleSirius/dsh-quota-dashboard)
