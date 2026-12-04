# 正式发布记录

> 唯一版本基准。只在正式发布成功后更新；候选包、本地 tarball、本地安装不写入。

- 最新已发布版本：`2.6.0`
- tag：`v2.6.0`
- 发布确认日期：2026-12-05
- GitHub Release：https://github.com/spartawhy117/dsh-token-dash/releases/tag/v2.6.0
- npm：`dsh-token-dash@2.6.0`（`dist-tags.latest`）
- 发布 workflow：release `47424949909` / publish `47424949852`（均 success）
- 备注：publish 的 `gh run watch` 曾报 HTTP 502（GitHub API 瞬时错误），以 `gh run list` 的 `completed/success` 为准；npm `latest` 在 publish 成功后约 20~40 秒可见，核验需轮询
