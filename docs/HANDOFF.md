---
title: Listflow handoff
summary: "Where the work stands: what changed last, what was checked, and what is next."
audience: developer
section: Contributing
specs: []
order: 99
---
# listflow 接手

从 docs/mcp.md 开始。先查 [协作规则](../AGENTS.md) 和 [运行说明](../README.md)。用当前 main 提交和原任务卡确认进度。

项目验证用 `go test ./internal/sync`。先测同步模块。跨端冲突和离线重连使用隔离测试账号。

交付时更新原任务卡，记录基线提交、输入版本、测试结果、未验项和下一步。私人附件链接与原件 ID 仅写入已授权的私有交接。

## 当前进度（2026-12-28）

- 改动：清理了旧的失败测试和检查。App 深色底统一为网页的 `#202020`，主题文件和原生颜色已重新生成。手机页点不动、Upcoming 空白日期过多、404 链接等真实错误已修，清单见 `changelog.d/Fixed/`。App 重新打包后才能看到颜色变化。
- 网页全量测试（`cd web && npx vitest run`）：13549 项，95 项失败，改之前是 309 项。翻译、文档、更新记录、仓库、界面规则和首屏体积检查都已通过。
- 剩下的 95 项都没有改测试迁就，按原因分为：
  - 47 项：Todoist 原色的对比度低于仓库的无障碍下限。等本人定，保留原色还是略微加深。
  - 36 项：Today 与手机页精简后少了的内容（习惯条、简报、收尾、计时、手机的 ⋯ 菜单、项目成员数）。等本人定，是否有意去掉。`mobile/contract/fixtures/today-*.json` 随这项一起更新。
  - 9 项：切换工作区只剩 ⌘K，界面上没有入口。等本人定位置。
  - 3 项：`lib/theme/link.test.ts` 只在 Node 26 上失败，`deploy-check` 的 theme-kit 一项同因。CI 用 Node 24。
- `make web-lint` 还差两个没有用到的文件：`web/src/app/AppCodeRow.tsx` 和 `web/src/app/WhatsNew.tsx`，等本人确认能否删除。
- 已看画面：无头 Chromium，390 宽触屏与 1280 宽鼠标，浅色和深色，样例数据。
- 未验：真机、推送后的 GitHub 检查、真实录音。
- 已知但没改：把有日期、无项目的任务拖到 Inbox 会清掉日期，而在编辑框里选“No project”会保留。Android 原生 Display 面板的英文没有翻译。
