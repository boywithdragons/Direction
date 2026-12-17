# DIRECTION

## Repository Structure and Responsibilities

This tree reflects the repository files in this checkout. Dependency folders and generated build output are excluded; `apps/web/tsconfig.tsbuildinfo` is a tracked TypeScript incremental-build artifact.

```text
.
|-- .env.example
|-- .github/workflows/
|   |-- ci.yml
|   `-- deploy-pages.yml
|-- .gitignore
|-- CHANGELOG.md
|-- CONTRIBUTING.md
|-- LICENSE
|-- README.md
|-- SECURITY.md
|-- apps/
|   |-- api/
|   |   |-- package.json
|   |   |-- src/
|   |   |   |-- index.ts
|   |   |   `-- server.ts
|   |   |-- tests/server.test.ts
|   |   `-- tsconfig.json
|   |-- browser-extension/
|   |   `-- src/
|   |       `-- README.md
|   |-- local-agent/
|   |   |-- package.json
|   |   `-- src/
|   |       `-- main.ts
|   `-- web/
|       |-- index.html
|       |-- package.json
|       |-- postcss.config.js
|       |-- tailwind.config.ts
|       |-- tsconfig.json
|       |-- tsconfig.tsbuildinfo
|       |-- vite.config.ts
|       `-- src/
|           |-- App.tsx
|           |-- accessibility/
|           |   `-- focus.ts
|           |-- api/
|           |   |-- LocalApiProvider.tsx
|           |   `-- client.ts
|           |-- components/
|           |   |-- common/
|           |   |   |-- CommandPalette.tsx
|           |   |   |-- PanelResizeHandle.tsx
|           |   |   `-- StatusPill.tsx
|           |   |-- context/
|           |   |   `-- ContextPanel.tsx
|           |   |-- navigation/
|           |   |   `-- VaultSidebar.tsx
|           |   `-- workspace/
|           |       |-- JobWorkspace.tsx
|           |       |-- NewJobForm.tsx
|           |       `-- WorkspaceHeader.tsx
|           |-- features/
|           |   |-- jobs/
|           |   |   |-- localJobAdapter.ts
|           |   |   `-- sampleJobs.ts
|           |   `-- status/
|           |       `-- implementationStatus.ts
|           |-- hooks/
|           |   `-- usePersistentState.ts
|           |-- layouts/
|           |   `-- WorkspaceLayout.tsx
|           |-- main.tsx
|           |-- pages/
|           |   |-- DashboardPage.tsx
|           |   `-- SettingsPage.tsx
|           |-- routes/
|           |   `-- routes.ts
|           |-- stores/
|           |   `-- uiStore.ts
|           |-- styles/
|           |   `-- index.css
|           |-- types/
|           |   `-- index.ts
|           `-- vite-env.d.ts
|-- docs/
|   |-- adr/
|   |   |-- 0001-phase1-foundation.md
|   |   `-- 0002-local-first-plugin-foundation.md
|   |-- architecture/
|   |   |-- overview.md
|   |   |-- plugin-runtime.md
|   |   `-- sqlite-data-foundation.md
|   |-- deployment/
|   |   `-- github-pages.md
|   |-- limitations/
|   |   `-- phase1-limitations.md
|   `-- setup/
|       |-- configuration-and-secrets.md
|       `-- local-development.md
|-- packages/
|   |-- database/
|   |   |-- package.json
|   |   |-- tsconfig.json
|   |   |-- src/
|   |   |   |-- index.ts
|   |   |   |-- vault.ts
|   |   |   `-- migrations/
|   |   |       |-- 001_core.ts
|   |   |       `-- 002_vault_key_metadata.ts
|   |   `-- tests/
|   |       |-- index.test.ts
|   |       `-- vault.test.ts
|   |-- plugin-runtime/
|   |   |-- package.json
|   |   |-- tsconfig.json
|   |   |-- src/
|   |   |   `-- index.ts
|   |   `-- tests/
|   |       `-- index.test.ts
|   |-- schemas/
|   |   |-- package.json
|   |   |-- tsconfig.json
|   |   `-- src/
|   |       `-- index.ts
|   |-- shared-types/
|   |   |-- package.json
|   |   |-- tsconfig.json
|   |   `-- src/
|   |       `-- index.ts
|   `-- ui/
|       |-- package.json
|       `-- src/
|           `-- index.ts
|-- pnpm-lock.yaml
|-- pnpm-workspace.yaml
|-- package.json
|-- scripts/
|   `-- setup/
|       `-- README.md
\-- tests/
    |-- integration/
    |   `-- .gitkeep
    `-- unit/
        `-- .gitkeep
```

### Directory responsibilities

| Path                       | Purpose and current contents                                                                                                    | Dependencies                                                     | Runtime / deployment responsibility                                                                    |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `apps/web/`                | React workspace with sample mode and local API-backed jobs, applications, profile/vault settings, and UI preferences.            | React, TypeScript, Vite, Tailwind CSS, Zustand, Zod, Lucide      | Runs in the browser; static build can be hosted on GitHub Pages, but local API features need local API. |
| `apps/api/`                | Loopback HTTP API for browser pairing, vault operations, encrypted profiles, manual jobs, and limited application tracking.     | Node.js, `better-sqlite3`, Zod, dotenv, workspace packages       | Runs on the user's machine at `127.0.0.1`; no remote deployment is configured.                           |
| `apps/local-agent/`        | Startup message only; no browser control, automation, or local service.                                                          | Node.js                                                          | Placeholder; not active in the runtime.                                                                  |
| `apps/browser-extension/`  | README describing intended extension responsibilities; no manifest or executable extension code.                                 | None                                                             | Placeholder; not installable.                                                                            |
| `packages/shared-types/`   | Shared application lifecycle, job-source, and plugin contract types.                                                            | TypeScript, `@direction/schemas`                                 | Source-only workspace package.                                                                            |
| `packages/schemas/`        | Zod schemas for plugin contracts and profile, job, and application API inputs.                                                   | Zod                                                              | Runtime validation library used by API and web client.                                                    |
| `packages/plugin-runtime/` | Versioned in-process plugin host with grants, schema checks, bounded execution, enable/disable, and health.                       | TypeScript, Zod, `@direction/schemas`                            | Library foundation only; no concrete plugins or sandbox.                                                 |
| `packages/database/`       | SQLite connection, checksummed migrations, and scrypt/AES-GCM vault crypto for profile payloads.                                | `better-sqlite3`, Node.js crypto, `@direction/schemas`           | Used by local API; job and application metadata remains plaintext.                                        |
| `packages/ui/`             | Placeholder package; no shared components are implemented here.                                                                  | None                                                             | Not used in the active runtime.                                                                           |
| `docs/`                    | Architecture, setup, deployment, limitation, and decision notes.                                                                 | Markdown                                                          | Repository documentation.                                                                                |
| `scripts/setup/`           | Notes that setup scripts do not exist yet.                                                                                       | None                                                             | No executable setup automation.                                                                          |
| `tests/`                   | Reserved for cross-package tests; focused API, database, and plugin-runtime tests live beside their packages.                   | Vitest                                                           | Tests run locally and in CI; no deployed responsibility.                                                 |
| `.github/workflows/`       | CI and GitHub Pages deployment workflow definitions.                                                                             | GitHub Actions, pnpm, Node.js                                     | CI checks workspace; Pages workflow publishes only the static web build.                                 |

Important root files: `package.json` defines workspace scripts and pins pnpm; `pnpm-workspace.yaml` includes `apps/*` and `packages/*`; `pnpm-lock.yaml` records dependency resolution; `.env.example` documents local API configuration and unused future integration placeholders; `.gitignore` excludes local secrets, databases, and generated data; `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, and `LICENSE` provide project policies and metadata.

<details>
<summary>Table of contents</summary>

- [1. Project Overview and Vision](#1-project-overview-and-vision)
- [2. Problem Statement](#2-problem-statement)
- [3. Core Application Capabilities](#3-core-application-capabilities)
- [4. Current Development Status](#4-current-development-status)
- [5. Implemented vs Planned Features](#5-implemented-vs-planned-features)
- [6. Application Architecture](#6-application-architecture)
- [7. Technology Stack](#7-technology-stack)
- [8. UI/UX Design System](#8-uiux-design-system)
- [9. Job Discovery and Filtering](#9-job-discovery-and-filtering)
- [10. Resume Analysis and AI Matching](#10-resume-analysis-and-ai-matching)
- [11. Application Automation and Approval](#11-application-automation-and-approval)
- [12. AI Career Copilot](#12-ai-career-copilot)
- [13. Ghost Job and Fraud Detection](#13-ghost-job-and-fraud-detection)
- [14. Recruiter CRM](#14-recruiter-crm)
- [15. Application and Resume Analytics](#15-application-and-resume-analytics)
- [16. AI Usage, Cost and Reliability](#16-ai-usage-cost-and-reliability)
- [17. Plugin Architecture](#17-plugin-architecture)
- [18. Telegram and Gmail Integrations](#18-telegram-and-gmail-integrations)
- [19. Google Sheets Synchronization](#19-google-sheets-synchronization)
- [20. Data Storage and Privacy](#20-data-storage-and-privacy)
- [21. Local Installation and Setup](#21-local-installation-and-setup)
- [22. Environment Variables](#22-environment-variables)
- [23. Running the Application](#23-running-the-application)
- [24. GitHub Pages or Alternative Hosting Deployment](#24-github-pages-or-alternative-hosting-deployment)
- [25. Browser Extension and Local Agent](#25-browser-extension-and-local-agent)
- [26. Testing and Validation](#26-testing-and-validation)
- [27. Reliability and Error Recovery](#27-reliability-and-error-recovery)
- [28. Security Architecture](#28-security-architecture)
- [29. Known Limitations](#29-known-limitations)
- [30. Troubleshooting](#30-troubleshooting)
- [31. Product Roadmap](#31-product-roadmap)
- [32. Contributing](#32-contributing)
- [33. License and Attribution](#33-license-and-attribution)

</details>

[![CI](https://github.com/boywithdragons/Direction/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/boywithdragons/Direction/actions/workflows/ci.yml)
[![GitHub Pages deployment](https://github.com/boywithdragons/Direction/actions/workflows/deploy-pages.yml/badge.svg?branch=main)](https://github.com/boywithdragons/Direction/actions/workflows/deploy-pages.yml)

## 1. Project Overview and Vision

DIRECTION is an early-stage, local-first job-search workspace. It combines a responsive React interface with a loopback-only Node API and local SQLite storage. The current working capabilities are manual job entry and lifecycle tracking, local browser pairing, passphrase-protected encrypted profile payloads, and limited application status management. Job-board discovery, AI intelligence, external integrations, and application automation are not implemented.

## 2. Problem Statement

Job-search information can be scattered across listings, personal preferences, and application trackers. DIRECTION is building toward a unified private workspace. Today, users can store manually entered jobs and associate them with a locally encrypted profile, but there are no live source connectors or cross-device synchronization.

## 3. Core Application Capabilities

The current local application provides:

- A dashboard and responsive three-panel job workspace with bundled sample mode when the local API is unavailable.
- Manual job creation, search, archive, and restore against the local SQLite database.
- Browser pairing with a one-time code, a local vault passphrase, and encrypted profile creation.
- Application records associated with profiles and jobs, with safe user-controlled status transitions; submission is blocked.
- A context panel that labels locally stored jobs as unanalyzed rather than inventing match scores.
- Collapsible/resizable desktop panels, a responsive stacked layout, and a keyboard-accessible command palette.
- Local UI preferences persisted in browser `localStorage`.

Several sidebar destinations still lead to placeholder/sample views and are not separate working modules.

## 4. Current Development Status

The repository is a phased foundation, not a complete job-search automation product. A local API and web UI now share local data through SQLite, and the vault encrypts profile payloads with passphrase-derived AES-256-GCM. Database job listings and application relationship/status data are plaintext. The plugin host remains independent of active workflows and has no concrete plugins or process sandbox. AI, job connectors, browser automation, email/Telegram/Sheets, CRM, interviews, skill-roadmap, and analytics modules remain unimplemented.

The original product “Master Prompt” is not present among the repository files, so its historical requirements cannot be independently compared with implementation. The status below is based on the source code and configuration that are present.

## 5. Implemented vs Planned Features

| Area                                    | Status                          | What the repository actually implements                                                                                                                                           |
| --------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web workspace                           | Implemented                     | React/Vite shell, navigation, responsive panels, job list/detail, sample data.                                                                                                    |
| Job lifecycle                           | Implemented foundation          | Manually entered jobs persist locally and support search, archive, and restore; no job-board connector.                                                                            |
| Applications                            | Implemented foundation          | Local records can be linked to a profile and job; only safe discovery/save/cancel/reject transitions are allowed. No application submission.                                       |
| UI preferences                          | Implemented                     | Zustand persists a subset of UI state in `localStorage`.                                                                                                                          |
| Dashboard                               | Partial                         | UI dashboard exists; sample counts are fixtures and locally persisted job/application analytics are not implemented.                                                              |
| API pairing and local vault             | Implemented foundation          | Loopback API, one-time pairing, expiring bearer session, origin/host checks, unlock throttling, and local vault lifecycle.                                                         |
| Local SQLite data foundation            | Implemented foundation          | WAL for file databases, foreign-key enforcement, ordered checksummed migrations, manual job/application CRUD, and encrypted profile payloads. Other metadata is plaintext.         |
| Plugin runtime foundation               | Implemented foundation          | Validated versioned manifests/config/input/output, permission grants, bounded in-process execution, disable-on-timeout, and health snapshots; no concrete plugins or sandbox.     |
| Resume upload, parsing, and AI matching | Planned                         | Sample evidence and match numbers are displayed; no resume input or model computation.                                                                                            |
| Approval-gated application flow         | Partial / planned               | API blocks submitted-state transitions; there is no approval workflow, form fill, or submission feature.                                                                         |
| Telegram, Gmail, and Sheets             | Planned                         | Environment-name placeholders only; no integration code.                                                                                                                          |
| Extension and local agent               | Planned                         | Documentation/startup placeholders only; no executable automation.                                                                                                                |
| AI Career Copilot                       | Planned                         | No chat, model provider, or evidence-grounded recommendation implementation.                                                                                                      |
| Ghost-job and fraud signals             | Not implemented                 | No listing freshness, duplicate, or employer-risk analysis.                                                                                                                       |
| Interview preparation studio            | Planned                         | No question generation, practice sessions, rubrics, or saved practice history.                                                                                                    |
| Career skill-gap roadmap                | Planned                         | No verified-skill comparison, learning recommendations, or progress tracking.                                                                                                     |
| Recruiter CRM                           | Not implemented                 | No recruiter records, linked communication history, or follow-up schedule.                                                                                                        |
| Application and resume analytics        | Not implemented                 | No outcome funnel, resume-version comparison, or historical analytics.                                                                                                           |
| AI usage/cost and provider reliability  | Not implemented                 | No provider calls, cost/latency telemetry, budgets, or fallback controls.                                                                                                         |

## 6. Application Architecture

The web client talks only to the loopback API for private local operations. The
plugin host is currently separate from the active data flow.

```mermaid
flowchart LR
    User --> Web["apps/web<br/>React UI"]
    Web -->|local browser pairing + session token| API["apps/api<br/>127.0.0.1 loopback"]
    API -->|queries and transactions| DB["SQLite database"]
    API -->|encrypted payload| Vault["Profile data<br/>AES-256-GCM"]
    Web -->|UI preferences only| Browser["localStorage"]
    Samples["Bundled sample jobs"] -. fallback/demo mode .-> Web
    Plugin["packages/plugin-runtime<br/>independent foundation"] -. future adapters .-> API
```

The API is bound to the local machine and is not deployed with the static
frontend. The browser stores its expiring bearer token in `sessionStorage`.
Profile payloads are encrypted; job, application, and status metadata is not.

## 7. Technology Stack

| Concern                  | Current technology                                   |
| ------------------------ | ---------------------------------------------------- |
| UI                       | React 18, TypeScript, Vite                           |
| Styling                  | Tailwind CSS 3, PostCSS, CSS custom properties       |
| UI state                 | Zustand 5 with its persistence middleware            |
| Icons                    | `lucide-react`                                       |
| Monorepo/package manager | pnpm workspaces; pnpm 9.12.3 is declared             |
| API runtime              | Node.js 20+ HTTP server bound to `127.0.0.1`         |
| Runtime contracts        | Zod 3; shared plugin, profile, job, and app schemas  |
| Local database           | `better-sqlite3` 12; versioned SQLite migrations     |
| Profile encryption       | Node crypto: scrypt key derivation, AES-256-GCM      |
| Tests                    | Vitest 2; API, database/vault, and plugin-runtime tests |
| Build/type-check         | TypeScript 5 and Vite                                |
| CI/deployment            | GitHub Actions; GitHub Pages artifact/deploy actions |

No AI SDK, backend framework, OAuth client, or browser automation library is installed. Gmail, Telegram, and Google Sheets credentials are placeholders only.

## 8. UI/UX Design System

The interface uses a dark, Obsidian-inspired palette defined as CSS variables in `apps/web/src/styles/index.css` and mapped into Tailwind in `apps/web/tailwind.config.ts`. It includes canvas/sidebar/surface colors, muted text, violet accent, positive/warning/danger states, visible keyboard focus, and a reduced-motion media query.

On wider screens the app presents resizable left, center, and right panels. Below 1100 CSS pixels it stacks the panels vertically. The resize handles support pointer input and arrow keys. This is a UI foundation; no visual-regression or accessibility test suite is configured.

## 9. Job Discovery and Filtering

There are five bundled sample records in `apps/web/src/features/jobs/sampleJobs.ts`. When paired, users can manually add job records to SQLite and search by title/company; archiving and restoring are supported. A vault-unlocked profile is required to create an application record. No job-board search, import, refresh, or source verification connector exists. Duplicate manual source URLs/IDs are rejected by database constraints.

Sample “Apply” controls open an external URL; they do not submit applications. Real saved jobs can be associated with an encrypted profile to create a local application record.

## 10. Resume Analysis and AI Matching

Resume upload, parsing, version management, tailoring, and AI inference are not implemented. Sample score/evidence values are fixtures and are not calculated against a user resume or a hiring probability. The database contains future-oriented resume schema, but current API/UI workflows do not create or analyze resume versions.

## 11. Application Automation and Approval

No form automation, approval workflow, or submission is implemented. The local API persists application records and only permits limited safe status transitions; attempts to set a submitted status are rejected. Sample Apply controls only open external tabs. There is no approval snapshot, retry queue, or automatic sending.

## 12. AI Career Copilot

Planned only. There is no chat interface, prompt pipeline, model provider adapter, or AI-backed career advice in the current code.

## 13. Ghost Job and Fraud Detection

Not implemented. Source-confidence labels, verification fields, and example job descriptions are fixture data displayed by the UI; they are not produced by a verification or fraud-detection service.

## 14. Recruiter CRM

Not implemented. A sample record can display contact instructions and recruiter-related fields in the context panel, but there is no contact database, message history, or email workflow.

## 15. Application and Resume Analytics

The dashboard displays counts from sample records or currently loaded local jobs. It does not provide persisted funnel analytics, resume outcomes, conversion rates, or historical reporting.

## 16. AI Usage, Cost and Reliability

No AI requests are made, so there is no token, cost, latency, or model reliability telemetry. `OPENAI_API_KEY` and `OLLAMA_BASE_URL` appear only as unused placeholders in `.env.example`; configuring them does not enable AI.

## 17. Plugin Architecture

`@direction/plugin-runtime` provides an initial versioned plugin host: it validates manifests and plugin-specific configuration/payloads, checks explicit permission grants and API compatibility, bounds invocation time, supports enable/disable, and reports sanitized health counters. Its current tests cover these host behaviors.

This is not a secure sandbox, does not dynamically install plugins, and is not yet integrated with application features. No concrete job-source, AI-provider, notification, or integration plugins are implemented. See [the plugin runtime architecture note](docs/architecture/plugin-runtime.md). The workspace package named `@direction/ui` remains a placeholder and is unrelated to plugins.

## 18. Telegram and Gmail Integrations

Neither integration is implemented. Telegram bot and Google OAuth/Gmail variable names in `.env.example` are future placeholders and are not consumed by the application. No bot, webhook, OAuth flow, email read, or email send capability is available.

## 19. Google Sheets Synchronization

Not implemented. There is no Sheets API client, OAuth flow, synchronization job, or spreadsheet schema. The presence of Google variable names in `.env.example` does not configure synchronization.

## 20. Data Storage and Privacy

- A local SQLite database stores manual jobs, applications, and profile metadata. Profile payloads are encrypted with an AES-256-GCM key derived from the user passphrase via scrypt.
- Job descriptions, source URLs, application links, statuses, and timestamps remain plaintext; this is not whole-database encryption.
- UI preferences are persisted in browser `localStorage`; the local API bearer token is held in `sessionStorage`.
- There is no account service, cloud sync, remote backup, or service-worker offline cache. Sample mode is available in the browser, but local CRUD requires the API.

## 21. Local Installation and Setup

Prerequisites: Node.js 20 (the CI workflow uses Node 20) and Corepack/pnpm 9.12.3. From the repository root:

```bash
corepack enable
corepack prepare pnpm@9.12.3 --activate
pnpm install
```

No third-party credentials are required for current local features. Copy
`.env.example` to `.env` only if you want to override the local defaults; never
commit `.env`.

## 22. Environment Variables

The API and Vite load optional values from the repository-root `.env`.

| Variable(s) | Current status |
| --- | --- |
| `DIRECTION_API_PORT` | Optional local API port; default `4317`. |
| `DIRECTION_DB_PATH` | Optional SQLite path; default is the user's application-data directory. `:memory:` is supported for tests/development. |
| `DIRECTION_ALLOWED_ORIGINS` | Optional comma-separated exact `http(s)` localhost origins; default allows Vite at port `5173` on `localhost` and `127.0.0.1`. |
| `VITE_API_BASE_URL` | Optional loopback API origin; default `http://127.0.0.1:4317`. The web client rejects non-loopback URLs. |
| `VITE_BASE` | Vite asset base path; Pages deployment sets `/Direction/`. |
| `VITE_APP_NAME`, `VITE_MODE` | Template placeholders; not required by the active app. |
| Google, Telegram, Ollama, and OpenAI variables | Future integration placeholders only; no current feature consumes these values. |

Never put secrets in `VITE_*` variables: Vite client variables can be embedded in public browser assets. There is no backend secret store in this project.

## 23. Running the Application

Start the local API in a terminal:

```bash
pnpm dev:api
```

The API binds to `127.0.0.1:4317` and prints a one-time pairing code. In a
second terminal run:

```bash
pnpm dev:web
```

Open the Vite URL (normally `http://127.0.0.1:5173`), go to **Settings**, and
pair using that code. On first setup, create a vault passphrase of at least 12
characters. Keep the API process running while using local features. The root
`pnpm dev` script starts only the web app.

To build and serve a local production preview:

```bash
pnpm --filter @direction/web build
pnpm --filter @direction/web preview
```

The API can also be started with `pnpm --filter @direction/api start`.

## 24. GitHub Pages or Alternative Hosting Deployment

The repository includes `.github/workflows/deploy-pages.yml`. It builds only `@direction/web` on pushes to `main` or a manual workflow dispatch, sets `VITE_BASE=/Direction/`, uploads `apps/web/dist`, and deploys that static artifact with GitHub Pages. Enable **Settings → Pages → Build and deployment → Source → GitHub Actions** in the repository to use it. The expected project-site path is `/Direction/`.

GitHub Pages serves static frontend files. It cannot run the API, access the
user's local SQLite database, run persistent workers, or provide a local agent.
The deployed static site does not provide the local CRUD/vault features. No
remote backend or alternative-host deployment configuration is included.
Other static hosts may need a different Vite base path.

The CI workflow at `.github/workflows/ci.yml` checks workspace typechecking, tests, and the web build. Both workflows use Node 20 and pnpm 9.12.3. Their badges above identify the checked-in workflow files; live status depends on GitHub Actions and repository Pages settings.

## 25. Browser Extension and Local Agent

Both are placeholders. `apps/browser-extension/src/README.md` describes intended user-controlled form assistance, but there is no manifest or extension code. `apps/local-agent/src/main.ts` prints a scaffold status and performs no automation. Neither can be installed or used as an automation feature.

## 26. Testing and Validation

Focused tests cover plugin-runtime contracts, SQLite migrations/vault
encryption, and API pairing, origin/host checks, vault operations, jobs,
applications, and request validation. The root `tests/unit` and
`tests/integration` directories remain placeholders. There are no browser
end-to-end, visual-regression, accessibility, or performance suites.

Run the plugin tests and full workspace type-check with:

```bash
pnpm test
pnpm typecheck
```

The web production build remains:

```bash
pnpm --filter @direction/web build
```

CI now runs the workspace type-check, tests, and web build. There is still no configured lint task in the workspace packages.

## 27. Reliability and Error Recovery

The API exposes a local health endpoint and explicit errors; pairing and vault
unlock attempts are rate-limited. SQLite transactions protect multi-record
writes. There are no background jobs, remote sync, automatic retry queues,
backups, or crash-recovery guarantees. Database file recovery and backup are
the user's responsibility.

## 28. Security Architecture

The API listens only on `127.0.0.1`, requires an approved local browser origin,
checks the Host header, uses one-time pairing, and issues expiring bearer
sessions. The web client permits only HTTP localhost API origins and keeps the
token in browser `sessionStorage`. Vault profile payloads use AES-256-GCM with
a scrypt-derived key; the passphrase is not stored, and the in-memory key is
cleared on lock/shutdown. **Jobs, job descriptions/source URLs, and application
metadata are plaintext in SQLite.** This is not whole-database encryption.
There is no passphrase recovery mechanism. OS file permissions and user-account
security remain important. Never commit `.env`, personal data, or database
files. See [SECURITY.md](SECURITY.md) for reporting issues.

## 29. Known Limitations

- Sample mode remains fixture-based; user-entered local records are not AI-analyzed.
- Most navigation entries are placeholders that lead to the sample workspace.
- Only profile payloads are encrypted; job/application metadata is plaintext.
- No source connectors, resume parsing, AI features, integrations, CRM, interview preparation, skill roadmap, analytics, or application submission are available.
- The extension and local-agent remain placeholders.
- The plugin host is in-process and has no hard isolation; no concrete plugins are included.
- Browser E2E, visual, accessibility, load, and backup/recovery tests are not configured.
- The `.env.example` contains both active local configuration and unused integration placeholders.
- The TypeScript incremental build artifact `apps/web/tsconfig.tsbuildinfo` is tracked.
- No original product Master Prompt is checked in, so it cannot be compared against implementation from this checkout.

See [Phase 1 limitations](docs/limitations/phase1-limitations.md) for the recorded foundation scope.

## 30. Troubleshooting

| Symptom                                      | Check                                                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm` command is unavailable                | Enable Corepack and activate the declared version: `corepack enable` then `corepack prepare pnpm@9.12.3 --activate`. |
| Dependency installation fails                | Confirm Node.js 20 and pnpm 9.12.3, then retry `pnpm install` from the repository root.                              |
| Port `5173` or `4317` is occupied            | Stop the conflicting process or change `DIRECTION_API_PORT`; Vite binds to the configured local host.               |
| GitHub Pages assets return 404               | Confirm Pages uses GitHub Actions and the build uses `VITE_BASE=/Direction/` for the project site.                   |
| Settings says the local API is unavailable   | Start `pnpm dev:api`, verify port `4317`, then use **Retry connection**.                                              |
| Pairing code is rejected or expired          | Restart the API to print a new one-time code; it expires after 10 minutes and is rate-limited.                        |
| Vault passphrase is forgotten                | There is no recovery path for encrypted profile data.                                                                |
| AI/integrations are unavailable              | They are not implemented; placeholder environment variables do not enable them.                                      |
| Local API features do not work on Pages      | GitHub Pages hosts only static assets; run the API locally for local data features.                                   |

## 31. Product Roadmap

These are roadmap directions recorded in the architecture notes, not commitments or completed work. Each item requires implementation and validation before it can be described as available.

| Workstream | Intended scope |
| --- | --- |
| Foundation | Local contracts, plugin-host foundation, SQLite migrations, encrypted profile payloads, loopback API, and local UI flows. |
| Job intelligence | Source adapters, freshness/deduplication, evidence-based risk signals, and career recommendations. |
| Resume and preparation | Resume ingestion, verified facts, transparent matching, interview practice, and skill-gap planning. |
| Workflow management | Recruiter CRM, follow-ups, approval-gated communications, and outcome analytics. |
| Integrations and reliability | Optional Telegram/Gmail/Sheets, AI provider cost/reliability controls, and recovery/security hardening. |

## 32. Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for project principles and the current development workflow. Keep changes scoped, add tests when a test harness exists, update documentation when implementation changes, and never add private data or credentials.

## 33. License and Attribution

This repository is licensed under the [MIT License](LICENSE). Third-party runtime and build dependencies are declared in the root and app-level `package.json` files; consult those package metadata and their upstream licenses for dependency attribution. No screenshots or external product assets are included in this repository.
