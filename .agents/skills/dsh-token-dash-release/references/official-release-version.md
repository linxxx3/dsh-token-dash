# 正式发布记录

> 唯一版本基准。只在正式发布成功后更新；候选包、本地 tarball、本地安装不写入。

- 最新已发布版本：`2.6.1`
- tag：`v2.6.1`
- 发布确认日期：2026-12-06
- GitHub Release：https://github.com/spartawhy117/dsh-token-dash/releases/tag/v2.6.1
- npm：`dsh-token-dash@2.6.1`（`dist-tags.latest`）
- 发布 workflow：release `47551968601` / publish `47551968897`（均 success）
- 备注：npm `latest` 在 publish 成功后约 60s 可见（本轮轮询第 5 次命中）；两个 workflow 均带 Node.js 20 弃用告警（actions/checkout、setup-node 被强制跑在 Node 24），不影响产物
- 上一版本：`2.6.0`（2026-12-05，release `47424949909` / publish `47424949852`）
