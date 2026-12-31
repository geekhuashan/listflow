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

## 搜索排序（2026-12-31）

基线 `98d88165`，规格在 `openspec/changes/archive/2026-12-31-search-content-first/`。

- 网页搜索里，设置和“打开设置”命令排在任务、项目和笔记之后；其他结果只是字母零散对上时，设置仍在前。
- 中文和日文词在文字中间也能搜到，一个字也行。所有选择器共用（`web/src/ui/Combobox/match.ts`）。
- 结果超过 50 条时，“添加为任务”仍在最后。

未验：真机、Safari。命令与任务之间的先后没有改，如搜“今天”仍先列“前往今天”。

## 添加任务和中文日期（2026-12-30）

基线 `ea04c48e`，规格在 `openspec/changes/archive/2026-12-30-visible-add-task/`。

- 电脑上在“即将到来”和项目页按 `q` 或点“添加任务”，改为弹出添加窗口，并显示默认日期或项目。之前一个看不见输入，一个没反应。
- 中文日期改在 `web/src/lib/nlp/zh.ts`：今晚8点、下个月5号、月底、周末、每隔一天、时间段等。可能指两个日子的说法保留原文，如“每隔两天”“今晚12点”。手机 App 用同一份识别代码。

验证：网页全量测试 13563 项通过，`go test ./internal/sync` 通过，1280 和 390 宽实际操作过。未验：真机、Safari。

未做，等本人定：“即将到来”默认不含今天，点空白日期没反应；手机中文日期条折行，重复规则显示英文。

## 文档改名（2026-12-30）

说明文档改用 Listflow 名称，README、ROADMAP 和 CHANGELOG 注明来源是 OpenTodo。新增 [产品需求](PRD.md)，`.agents/skills/ui` 链接到 `.claude/skills/ui`，`govulncheck.sarif` 不再入库。基线 `b5837d55`，文档检查和仓库检查通过。邮件模板的十种语言都改称 Listflow，漏洞报告和行为投诉改为 Listflow 仓库的 GitHub 私密报告，`security.txt` 同步。其他程序没有改动。

没改，等本人定：邮件以外的程序文字里的 OpenTodo（如 API 错误提示）；`OPENTODO_*`、程序名、包名等兼容标识建议保留。

## 当前进度（2026-12-29）

本人同意的四条都已做完，本人已同意推送。重新打包 App 另问。

- 颜色：浅灰字和红色不变。低于无障碍下限的配对记在 `web/src/ui/tokens/contrast.accepted.json`，再变浅会报错。这份清单也收了自选强调色的几对（原来就这样）。帮助网站的红色同样记在 `scripts/e2e-docs.mjs`。
- Today：恢复习惯条，手机恢复 ⋯ 菜单。简报、收尾、计时不恢复。
- 切换工作区：电脑在左下角账号菜单，手机在“浏览”页名字旁的箭头（`web/src/app/WorkspaceMenuItems.tsx`）。收件箱数字与侧边栏一致，只数主任务。
- 删除 `AppCodeRow.tsx`、`WhatsNew.tsx`。左下角新版本小圆点看过“关于”后会消失。
- 服务端过期测试、API 文档、翻译、帮助文档、截图和手机 App 的列表测试都已对齐。

验证：网页 13532 项，剩 3 项失败（`lib/theme/link.test.ts`，只在 Node 26 上失败，CI 用 Node 24）。Android 单元测试全过。iOS 只跑了列表、手表连接和框架四组，全过。帮助网站检查、代码规范、staticcheck 通过。GitHub 检查在 `b6dda2b12` 上全部通过。之前服务端的 6 项失败已修好：5 项日历测试写死了 10 月的日程，订阅只存最近两个月，12 月 20 日后必然失败，现在测试固定时间；接口说明的示例受开发机上 Gemini 密钥的影响，现在测试先去掉这些环境变量（`internal/httpapi/main_test.go`）。只在本机失败：`TestCaldavPush*` 和 `TestChannelWebhookSecretShownOnceAndLimits`（代理解析域名），`TestHabitsRouteAgentToken`（本机午夜后，`TZ=UTC` 下通过）。这些在 GitHub 上都通过。

未验：真机，Android 界面测试（只编译过）。

已知但没改：
- 设置搜索里还有 What's new、Community、Follow on X 三个条目，指向已不存在的卡片。
- 自选强调色在深色下，部分文字对比度可能低于 4.5。
- 手机 App 的 Today 副标题仍可能带计时数字（`useTodayView.ts`）。

## 上次进度（2026-12-28，已推送）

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
