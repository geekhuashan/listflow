<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/png/lockup-on-dark-611x192.png">
    <img src="brand/png/lockup-on-light-611x192.png" width="320" alt="Listflow">
  </picture>
</h1>

<p align="center"><strong>Plan your day without renting your to-do list.</strong></p>

<p align="center">Listflow is a self-hosted, open-source task manager for people who want a Todoist-style workflow, their own data, and a client they can keep extending.</p>

<p align="center">
  <a href="https://github.com/geekhuashan/listflow/releases/latest"><strong>Download</strong></a> ·
  <a href="#install"><strong>Install</strong></a> ·
  <a href="docs/README.md"><strong>Documentation</strong></a> ·
  <a href="https://github.com/geekhuashan/listflow/issues"><strong>Issues</strong></a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-blue.svg"></a>
  <a href="https://github.com/geekhuashan/listflow/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/geekhuashan/listflow/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/geekhuashan/listflow/releases/latest"><strong>Latest release</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/demo.gif" width="800" alt="Listflow task list, project board and offline sync">
</p>

## What Listflow is

Listflow is a customized, self-hosted to-do application with a Todoist-inspired interface and an offline-first data model. You run it on your own machine, NAS or VPS and keep control of the server, database and backups.

The current codebase keeps storage and API compatibility where that is required for existing deployments and clients. The public product name, repository, visual identity and mobile distribution are Listflow.

## Current downloads

The latest Android test build is available from [GitHub Releases](https://github.com/geekhuashan/listflow/releases/latest).

- **Android APK** · [Download the latest Listflow APK](https://github.com/geekhuashan/listflow/releases/latest)
- **iPhone and iPad** · The iOS source is included in [mobile/ios](mobile/ios). A signed IPA and App Store distribution will be added after the native build and signing setup are ready.
- **Web app** · Open your Listflow server in a browser and install it as a PWA.

The Android package keeps its existing compatibility identifier so upgrades and server compatibility continue to work. The visible application name is Listflow.

## Features

- Quick add with natural-language dates, times, projects and priorities
- Inbox, Today, Upcoming, projects, sections, labels and filters
- List, board, timeline and calendar views
- Recurring tasks, reminders, time estimates, focus timers, notes, habits and goals
- Sharing with viewer, editor and administrator roles
- Offline-first editing with background synchronization across devices
- Import from Todoist, TickTick, Things, Microsoft To Do, Apple Reminders and other supported sources
- CalDAV, calendar feeds and Google Calendar connection support
- REST API, OpenAPI description, CLI and MCP access for agents and automations
- Optional end-to-end encryption, backups, audit log and webhooks
- No paid tier and no telemetry in the self-hosted application

## Install

### Docker Compose from this repository

Clone the Listflow repository and build the image locally. This keeps the running software aligned with the source you checked out.

~~~bash
git clone https://github.com/geekhuashan/listflow.git
cd listflow
cp .env.example .env  # optional
docker compose up -d --build
~~~

Open <http://localhost:8080>. The first visit creates the owner account. For a public server, set <code>OPENTODO_BASE_URL</code> to the exact HTTPS address users will open and protect first-time setup with <code>OPENTODO_SETUP_CODE=required</code> or <code>OPENTODO_SETUP_TOKEN</code>.

The default Docker data volume keeps its legacy compatibility name so existing Listflow deployments can be upgraded without moving their data.

### Plain Docker

~~~bash
docker build -t listflow:local .
docker run -d --name listflow \
  -p 8080:8080 \
  -v listflow-data:/data \
  -e OPENTODO_BASE_URL=https://todo.example.com \
  listflow:local
~~~

### From source

With Go 1.27+, Node 22+ and GNU make:

~~~bash
git clone https://github.com/geekhuashan/listflow.git
cd listflow
make run
~~~

For web development, run <code>(cd web && npm ci) && make dev</code>. The API starts on port 8080 and the web app uses <http://localhost:5173> with hot reload.

## Configuration

Listflow can run with its defaults. Common deployment settings include:

~~~env
OPENTODO_BASE_URL=https://todo.example.com
OPENTODO_SETUP_CODE=required
OPENTODO_TRUSTED_PROXIES=cloudflare
OPENTODO_MCP=true
OPENTODO_CALDAV=true
~~~

The <code>OPENTODO_*</code> names are retained for compatibility with the existing server, Docker deployments and agent integrations. They are not the public product name. See the [configuration reference](docs/self-hosting/configuration.md) and [Docker guide](docs/self-hosting/docker.md).

## Google Calendar and calendar apps

Open **Settings → Integrations → Calendars** in Listflow to configure calendar connections. The project supports CalDAV connections, calendar feeds and the Google Calendar connection flow in the server and web application. Tasks and events can be synchronized according to the provider and connection settings.

Google OAuth requires a Google Cloud OAuth client whose redirect address matches the Listflow server address. Keep the client secret in the server configuration or the encrypted application settings. Do not commit credentials to this repository.

## API and agents

Every Listflow server exposes its OpenAPI description at <code>/api/v1/openapi.json</code>. Create an API token in **Settings → Integrations → API tokens** and use it with the REST API, the CLI, MCP or your own agent.

~~~bash
curl -s https://todo.example.com/api/v1/openapi.json -o openapi.json
~~~

The MCP endpoint is <code>/mcp</code>. It is disabled by default and can be enabled in **Settings → AI → AI apps** or with <code>OPENTODO_MCP=true</code> on first setup. Write access still requires the corresponding owner and account permissions.

See [REST API](docs/api.md), [AI and agents](docs/ai-and-agents.md), [MCP](docs/mcp.md) and [CLI](docs/cli.md).

## Mobile clients

The Android and iOS shells connect to the same Listflow server as the web app. They support sign-in, offline changes, reminders, sharing, quick add and device capabilities exposed by the current client.

The Android APK in the latest Release is a locally built test package. It is not a Google Play package. Install it only when you trust the release and server you are connecting to.

### Widgets

The Android app includes **Today**, **Upcoming**, **Inbox**, **Project**, **Calendar**, **Completed** and **Quick add** widgets. List widgets can open the corresponding Listflow view, complete a task and refresh from the app's latest published data. Project and calendar widgets keep their own selection or month, and each widget can follow the system, light or dark appearance.

Listflow gives a brief check when you complete a task. The app and Android list widgets share a daily celebration when you reach five completed tasks on this device.

The iPhone and iPad app includes a **Today** widget with task completion, Today counts and lock-screen accessory sizes, a **Completed** widget with the seven-day completion view, and a **Focus** Live Activity. The widgets read the shared Listflow publication and send task changes back through the app's existing sync bridge.

Widgets do not store a separate task database. Open Listflow once after signing in so the app can publish the current task snapshot, then add the widgets from the device's widget picker.

## Architecture

~~~text
device                              server
React PWA / iOS / Android           Go binary + SQLite
        │                                   │
        ├─ local IndexedDB and outbox ──────┤ sync
        │                                   │
        └─ REST, CalDAV, MCP and imports ───┘
~~~

Devices apply changes locally first and synchronize when a connection is available. The REST API, calendar integrations, imports, CLI and assistants write through the same synchronization model.

## Privacy and backups

The self-hosted application stores task data on your server. You choose the server, domain, reverse proxy, backup destination and connected providers. The built-in backup system supports local storage, S3-compatible storage and WebDAV. See [backups](docs/backups.md) and [privacy and backups](#privacy-and-backups).

## Documentation

- [Documentation index](docs/README.md)
- [Stability and compatibility](docs/stability.md)
- [Self-hosting handbook](docs/self-hosting/README.md)
- [Docker deployment](docs/self-hosting/docker.md)
- [Calendar sync](docs/calendar-sync.md)
- [REST API](docs/api.md)
- [AI and agents](docs/ai-and-agents.md)
- [MCP](docs/mcp.md)
- [Mobile Android guide](docs/android-app.md)
- [Mobile iOS guide](docs/ios-app.md)
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## Contributing

Issues and pull requests are welcome in the [Listflow repository](https://github.com/geekhuashan/listflow). When changing server behavior, update the relevant documentation and compatibility notes. Do not commit API keys, OAuth secrets, signing keys, personal databases or private deployment files.

## Credits

Listflow is a modified version of [OpenTodo](https://github.com/OpenTodoApp/OpenTodo), developed separately since December 2026. Copyright in the original code stays with its authors.

## License

[AGPL-3.0-only](LICENSE). You can run, study, modify and share Listflow. If you offer a modified version as a network service, you must offer its source under the same license.
