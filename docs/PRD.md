---
title: Listflow PRD
summary: "What Listflow is for, who it serves, what it must do and what it will not do."
audience: developer
section: Contributing
specs: []
order: 98
---
# Listflow 产品需求

这一页只写产品方向和边界。具体功能的要求在 `openspec/specs/`，计划在 [ROADMAP.md](../ROADMAP.md)，进度在 `docs/HANDOFF.md`。

## 要解决的问题

常用的待办应用好用，但数据放在别人的服务器上，功能受订阅限制，也不能自己改。Listflow 提供接近 Todoist 的使用方式，数据和代码都由自己掌握。

## 给谁用

- 习惯 Todoist 的操作方式，又想自己保存数据的人。
- 有一台电脑、NAS 或 VPS，愿意自己运行服务的人。
- 想用 API、命令行或 AI 助手读写任务的人。

## 必须做到

1. **记得快。** 一句话写清任务、日期、项目和优先级，支持中文和英文。
2. **看得清。** 收件箱、Today、Upcoming、项目、筛选和标签是主要入口。日历是单独的页面，不取代 Upcoming。
3. **离线可用。** 先改本机，联网后再同步。多台设备同时修改时，按字段合并。
4. **各端一致。** 网页、Android 和 iOS 连接同一个服务器，任务规则相同。
5. **能进能出。** 可以从 Todoist、TickTick 等应用导入，可以完整导出，可以备份和恢复。
6. **能接日历和 AI。** 支持 CalDAV、Google Calendar、REST API、命令行和 MCP。AI 的写入权限由使用者决定。

## 不做

- 不收集使用数据，不设付费版。
- 不做故事点、速度图、权限矩阵这类企业功能。
- 不让 AI 自动替人重排计划。AI 提建议，由人确认，并且可以撤销。
- 不增加必须填写的配置。一个容器、一个数据卷就能运行。

## 怎样算做好

- 断网时新建、修改和完成任务都正常，恢复联网后各设备结果一致。
- 升级后旧数据、旧客户端和 v1 接口继续可用（[兼容承诺](stability.md)）。
- 主要页面在 390 和 1280 像素宽、浅色和深色下都看得清、点得到。
- 速度不低于[性能预算](performance.md)，`make check` 全部通过。

## 名称与来源

产品名是 Listflow，基于 [OpenTodo](https://github.com/OpenTodoApp/OpenTodo) 修改，沿用 AGPL-3.0 许可证。`OPENTODO_*` 环境变量、`opentodo` 程序名、Android 包名和数据卷名保留旧名，已有的部署和数据才能直接升级。
