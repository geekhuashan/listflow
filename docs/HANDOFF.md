# listflow 接手

从 docs/mcp.md 开始。先查 [协作规则](../AGENTS.md) 和 [运行说明](../README.md)。用当前 main 提交和原任务卡确认进度。

项目验证用 `go test ./internal/sync`。先测同步模块。跨端冲突和离线重连使用隔离测试账号。

交付时更新原任务卡，记录基线提交、输入版本、测试结果、未验项和下一步。私人附件链接与原件 ID 仅写入已授权的私有交接。

## 当前进度（2026-12-28）

- 改动：触屏点按后不再残留悬停样式（`web/src/index.css`），iOS 与 Android 深色启动页改成 App 自己的底色 `#0e1217`。App 重新打包后才能看到启动页变化。
- 已验：`node --test scripts/repo-checks.test.mjs` 134 项，133 过、1 跳过，改前 2 项失败。`go test ./internal/sync` 通过。网页构建和类型检查通过。用无头 Chromium 在 390 与 834 宽触屏、1280 宽鼠标下做了改前改后对比，用的是最小页面，没有打开真实 App。
- 网页全量测试（`cd web && npx vitest run`）：13543 项，306 项失败，另有 `taskPage.test.tsx` 整个文件无法运行。改动前是 307 项失败，没有新增。少的那一项是 `timelineView` 的触屏拖动，没查是不是偶发。
- 已知原因之一：网页深色底色已改为 `#202020`，但 `DARK_BAR`、主题 JSON 和原生 `Tokens` 仍是 `#0e1217`，没有重新生成。其余失败未逐项归类。
- `make web-lint`、`ui-lint`、`docs-check`、`news-check`、`i18n-check`、`deploy-check` 在临时副本里也不通过，未逐项归因，其中部分可能是副本缺少 Git 历史造成。
- 未验：真机、GitHub 上的检查。
- 下一步：先定深色底色以哪个为准，再重新生成主题文件，然后把 306 项失败按“测试过期”和“真问题”分类。
