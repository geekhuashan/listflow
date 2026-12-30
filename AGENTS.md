# Working on Listflow

Self-hosted, local-first task manager: Go server + SQLite, React PWA embedded in the binary, field-level op-log sync. AGPL-3.0. Each rule in full, every package and the conventions: `docs/contributing/packages.md`. The human guide: `CONTRIBUTING.md` and `docs/contributing/`.

## The bar

Make it as good as Linear's website or Apple Notes: simple purpose, simple architecture, simple design, simple implementation. Cut taglines, helper text and secondary labels; if a screen needs them to make sense, fix the layout instead. Every decision should improve the user experience (UX), the developer experience (DX) and the agent experience (AX) at once, without breaking anything.

## Non-negotiables
1. **Specs before behavior.** A behavior change starts as an OpenSpec change (`/opsx:propose`, `/opsx:apply`, `/opsx:archive`; `docs/contributing/openspec.md`). After ticking tasks, archiving a change or editing `ROADMAP.md`, run `make docs`.
2. **All data writes go through ops.** Server: `internal/sync` (REST writes `ApplyStrict`, then `NotifyApplied`). Client: `web/src/lib/ops.ts` → `mutate()`. Membership is never an op.
3. **Op schema is additive.** Declare a field once in `internal/sync/ops.go` `Schema`, then `UPDATE_OP_SCHEMA=1 go test ./internal/sync -run TestGeneratedOpSchema`. Never rename or remove a field without a design doc.
4. **Auth required by default.** Every route goes through `routes.handle(pattern, policy, handler)` in `internal/httpapi/policy.go`; `public("reason")` only when a spec says so. A route abusable on a public demo gets `.demoDenied()` and an entry in `internal/httpapi/demo.go`.
5. **No telemetry, no third-party calls by default except maps, no new mandatory env vars.** Outbound requests go to configured targets through `internal/outbound`, maps only through `internal/maps`.
6. **Keep it small.** A dependency needs an AGPL-3.0-compatible licence and no network calls of its own, and stays within the first-load budget (`make bundle-budget`). The pull request names it and its size impact.

## On every change
- `make check` is what CI runs. Build the web app (`make web`) before `go build` or tests that import `internal/web`.
- Changelog: one fragment `changelog.d/<Section>/<name>.md`, never `CHANGELOG.md` (`changelog.d/README.md`).
- `web/src/generated/help.json` is generated and ignored: never commit it. After editing docs, run `make docs` and `make docs-check`.
- Time in Go request logic is `s.now()` (`internal/httpapi`) or `s.clock()` (`internal/auth`), never `time.Now()`.
- Go, TypeScript, design, dates and data conventions: `docs/contributing/packages.md#conventions`.
- Work in `mobile/`: read "Architecture: one engine, native surfaces" in `mobile/README.md` first; no task semantics in Swift or Kotlin.
- A new screen or pattern, or a screen's new layout, starts as a proposal in the workbench (`web/src/proposals/`, `make proposal-shots`), chosen by the maintainer before it is built: `docs/design-system.md#proposing-a-design`. Read `docs/design-patterns.md` and `docs/design-decisions.md` first; record a new decision there.
- A change a person sees: follow `docs/interface-guide.md` and the budget in `web/src/app/budget.json`, look at it with `make preview` and `make shots` at 1280 and 390 px in light and dark, and attach the before/after shots to the pull request.

## 项目附件与交付

1. 接手先读 README、适用的目录规则和原交接。核对当前版本、主线、工作区与验收目标。从 `docs/mcp.md` 开始。有随仓技能时按任务读 `.agents/skills/<名称>/SKILL.md`，使用相对路径和项目锁文件准备环境。
2. 本人项目在获准的 Google Drive「项目中心 → 01 项目导航 → 仓库对照」按 GitHub 仓库定位，B 列打开专属附件夹。开工即试读任务输入、关联原件并核对结果目录写权限。外部贡献仅用公开样例。
3. 复用已有实现，只改相关文件，保留并行工作。代码、方法和可入库的小素材入 Git。凭据、私图、原始附件和运行数据留在授权环境。
4. 按改动自动运行适用检查，基线为 `go test ./internal/sync`。先测同步模块。跨端冲突和离线重连使用隔离测试账号。
5. 从实际入口复验，并覆盖一个相关的异常场景。新失败修复后复测。自动测试用合成数据，隔离外部写入。分别记录自动检查、真实使用及仍需设备或人工核验的部分。
6. 受托交付时主动将非代码成果存回对应附件夹。研究结果回原专题，跨项目链接同一原件。更新前比对版本，遇到并发改动先合并。同版同内容复用，异版分开。
7. 回读目标文件，逐项核对数量、大小、SHA-256 和实际可用性。在线文档按原 ID 回读关键内容。临时链接仅供预览，缺权限时保留成果并标明待写回的目标、文件和原因。
8. 更新原交接或任务卡，注明输入版本、提交、成果链接、验收和下一步。付款、权限变更、删除、发布与外发按已有授权处理。

开工先看 [docs/HANDOFF.md](docs/HANDOFF.md)。使用 Python 3.10+ 运行 `python3 -B tools/check.py` 核对接手入口。再执行上述项目自测，提交后按本次提交 ID 核对 CI。
