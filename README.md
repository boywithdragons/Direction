# DIRECTION

## Repository Structure and Responsibilities

This tree lists the repository's tracked files. Generated dependencies and build output are excluded; `apps/web/tsconfig.tsbuildinfo` is currently tracked and is a TypeScript incremental-build artifact.

```text
.
|-- .env.example
|-- .github/
|   `-- workflows/
|       |-- ci.yml
|       `-- deploy-pages.yml
|-- .gitignore
|-- CHANGELOG.md
|-- CONTRIBUTING.md
|-- LICENSE
|-- README.md
|-- SECURITY.md
|-- apps/
|   |-- api/
|   |   |-- package.json
|   |   `-- src/
|   |       `-- index.ts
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
|           |       `-- WorkspaceHeader.tsx
|           |-- features/
|           |   |-- jobs/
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
|           `-- types/
|               `-- index.ts
|-- docs/
|   |-- adr/
|   |   `-- 0001-phase1-foundation.md
|   |-- architecture/
|   |   `-- overview.md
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
|   |   `-- src/
|   |       `-- index.ts
|   |-- schemas/
|   |   |-- package.json
|   |   `-- src/
|   |       `-- index.ts
|   |-- shared-types/
|   |   |-- package.json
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

| Path                      | Purpose and current contents                                                                                    | Dependencies                                           | Runtime / deployment responsibility                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `apps/web/`               | The implemented user interface: React components, sample job records, UI state, styles, and Vite configuration. | React, TypeScript, Vite, Tailwind CSS, Zustand, Lucide | Runs in a browser; deployable as static files, including through GitHub Pages. |
| `apps/api/`               | A health-response function and package scripts marked as scaffold; it is not an HTTP server or deployed API.    | Node.js; no declared runtime dependencies              | No deployment target is configured.                                            |
| `apps/local-agent/`       | A startup message only; no browser control, automation, or local service.                                       | Node.js; no declared runtime dependencies              | No deployment target is configured; the placeholder is not an agent.           |
| `apps/browser-extension/` | A README describing intended extension responsibilities; there is no extension manifest or executable code.     | None yet                                               | No extension package or browser deployment exists.                             |
| `packages/shared-types/`  | A small set of initial application status and source-reference TypeScript types.                                | TypeScript                                             | Source-only workspace package; consumed types are not a service.               |
| `packages/schemas/`       | Version marker for planned runtime validation schemas.                                                          | None; Zod is not installed here                        | Placeholder only.                                                              |
| `packages/database/`      | Boolean scaffold marker; no database, migrations, or persistence implementation.                                | None; no database driver is installed                  | Placeholder only.                                                              |
| `packages/ui/`            | Boolean scaffold marker; no shared components are implemented here.                                             | None                                                   | Placeholder only.                                                              |
| `docs/`                   | Architecture, setup, deployment, limitation, and decision notes for the foundation phase.                       | Markdown                                               | Repository documentation.                                                      |
| `scripts/setup/`          | Notes that setup scripts do not exist yet.                                                                      | None                                                   | No executable setup automation.                                                |
| `tests/`                  | Empty unit and integration test directories.                                                                    | No test runner is configured                           | No automated test suites currently exist.                                      |
| `.github/workflows/`      | CI and GitHub Pages deployment workflow definitions.                                                            | GitHub Actions, pnpm, Node.js                          | CI runs on GitHub Actions; Pages workflow publishes the web build.             |

Important root files: `package.json` defines workspace scripts and pins pnpm; `pnpm-workspace.yaml` includes `apps/*` and `packages/*`; `pnpm-lock.yaml` records dependency resolution; `.env.example` contains unused future configuration placeholders; `.gitignore` excludes local secrets and generated data; `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, and `LICENSE` provide project policies and metadata.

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

DIRECTION is an early-stage job-search workspace. The current deliverable is a local React interface for exploring sample job records, viewing a sample application vault, and validating a three-panel product layout. The longer-term vision is a privacy-conscious job search tool, but live discovery, resume intelligence, integrations, and automation are not implemented.

## 2. Problem Statement

Job-search information can be scattered across listings, notes, and application trackers. DIRECTION explores a unified interface for that work. This repository currently demonstrates the interface and state model only; it does not yet solve synchronization or tracking against real job services.

## 3. Core Application Capabilities

The running web shell currently provides:

- A dashboard with counts calculated from the included sample records.
- A job-list/detail workspace with text search, status, match-score, work-mode, and date controls.
- An application-vault sidebar with sample submitted applications grouped by year, month, week-of-month, and date.
- A context panel displaying the selected sample record's fields and example evidence.
- Collapsible/resizable desktop panels, a responsive stacked layout, and a keyboard-accessible command palette.
- Local UI preferences persisted in browser `localStorage`.

The sidebar also shows planned workflow destinations. Apart from Dashboard and Settings, those destinations currently render the same sample job workspace; they are not separate working modules.

## 4. Current Development Status

The repository is a Phase 1 foundation, not a complete job-search automation product. The web application builds and type-checks; there is no test suite. API, extension, local agent, and shared storage/schema/UI packages are scaffolds. The `.env.example` is not evidence that the listed integrations work.

The original product “Master Prompt” is not present among the tracked repository files, so its historical requirements cannot be independently compared with implementation. The status below is based on the source code and configuration that are present.

## 5. Implemented vs Planned Features

| Area                                                                     | Status                          | What the repository actually implements                                                |
| ------------------------------------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------- |
| Web workspace                                                            | Implemented                     | React/Vite shell, navigation, responsive panels, job list/detail, sample data.         |
| Filtering and application vault                                          | Implemented against sample data | UI-only filtering and grouping; no remote or durable job records.                      |
| UI preferences                                                           | Implemented                     | Zustand persists a subset of UI state in `localStorage`.                               |
| Dashboard                                                                | Sample-only                     | Counts and implementation status are derived from local fixture data.                  |
| API, authentication, and database                                        | Scaffold / planned              | A health-shaped object and marker files only; no HTTP API, auth, or database.          |
| Resume upload, parsing, and AI matching                                  | Planned                         | Sample evidence and match numbers are displayed; no resume input or model computation. |
| Approval-gated application flow                                          | Planned                         | Apply opens external pages; no form fill, approval record, or submission.              |
| Telegram, Gmail, and Sheets                                              | Planned                         | Environment-name placeholders only; no integration code.                               |
| Extension and local agent                                                | Planned                         | Documentation/startup placeholders only; no executable automation.                     |
| Fraud detection, recruiter CRM, analytics, plugins, and AI cost tracking | Not implemented                 | No corresponding feature modules or services exist.                                    |

## 6. Application Architecture

Only the browser UI path is implemented. Dashed connectors below represent future possibilities, not active network calls.

```mermaid
flowchart LR
    User --> Web["apps/web<br/>React UI"]
    Web --> Samples["Static sample job records"]
    Web --> Store["Zustand UI state"]
    Store --> BrowserStorage["Browser localStorage<br/>UI preferences only"]
    Web -. planned .-> API["apps/api scaffold"]
    API -. planned .-> DB["Database package scaffold"]
    Web -. planned .-> Extension["Browser extension placeholder"]
    Web -. planned .-> Agent["Local agent placeholder"]
    API -. future .-> Integrations["External services / AI providers"]
```

The active data flow is user interaction → React components → local sample records and Zustand state → browser storage for selected UI preferences. The app does not currently call the API scaffold.

## 7. Technology Stack

| Concern                  | Current technology                                   |
| ------------------------ | ---------------------------------------------------- |
| UI                       | React 18, TypeScript, Vite                           |
| Styling                  | Tailwind CSS 3, PostCSS, CSS custom properties       |
| UI state                 | Zustand 5 with its persistence middleware            |
| Icons                    | `lucide-react`                                       |
| Monorepo/package manager | pnpm workspaces; pnpm 9.12.3 is declared             |
| Build/type-check         | TypeScript 5 and Vite                                |
| CI/deployment            | GitHub Actions; GitHub Pages artifact/deploy actions |

No AI SDK, backend framework, database driver, OAuth client, browser automation library, or test framework is installed in the current workspace.

## 8. UI/UX Design System

The interface uses a dark, Obsidian-inspired palette defined as CSS variables in `apps/web/src/styles/index.css` and mapped into Tailwind in `apps/web/tailwind.config.ts`. It includes canvas/sidebar/surface colors, muted text, violet accent, positive/warning/danger states, visible keyboard focus, and a reduced-motion media query.

On wider screens the app presents resizable left, center, and right panels. Below 1100 CSS pixels it stacks the panels vertically. The resize handles support pointer input and arrow keys. This is a UI foundation; no visual-regression or accessibility test suite is configured.

## 9. Job Discovery and Filtering

There are five hard-coded sample records in `apps/web/src/features/jobs/sampleJobs.ts`. Search and filters run in the browser over those records only: status, minimum displayed match score, work mode, and posted-date selection. Sample URLs use `example.com`; they are not live listings.

The “Apply” control opens the sample employer and/or listing URL in new tabs. It does not submit an application. No job-board connector, scraping, listing import, deduplication, or refresh process exists.

## 10. Resume Analysis and AI Matching

Resume parsing, upload, tailoring, and AI inference are not implemented. The workspace shows fixture-based score and evidence fields to exercise the UI; these values are not calculated against a user resume and are not a hiring probability. The sample resume workspace explicitly indicates that upload/parsing and AI tailoring are unavailable.

## 11. Application Automation and Approval

No application form automation or submission is implemented. Save and Hide alter component-local state for the current page session; they do not persist application records. Apply only opens external tabs. There is no approval snapshot, approval expiration, retry queue, or automatic submission mechanism.

## 12. AI Career Copilot

Planned only. There is no chat interface, prompt pipeline, model provider adapter, or AI-backed career advice in the current code.

## 13. Ghost Job and Fraud Detection

Not implemented. Source-confidence labels, verification fields, and example job descriptions are fixture data displayed by the UI; they are not produced by a verification or fraud-detection service.

## 14. Recruiter CRM

Not implemented. A sample record can display contact instructions and recruiter-related fields in the context panel, but there is no contact database, message history, or email workflow.

## 15. Application and Resume Analytics

The dashboard displays simple counts derived from the five sample job records. It does not track real applications or provide funnel analytics, resume outcomes, conversion rates, or historical reporting.

## 16. AI Usage, Cost and Reliability

No AI requests are made, so there is no token, cost, latency, or model reliability telemetry. `OPENAI_API_KEY` and `OLLAMA_BASE_URL` appear only as unused placeholders in `.env.example`; configuring them does not enable AI.

## 17. Plugin Architecture

There is no plugin API, extension registry, or plugin runtime in this repository. The workspace package named `@direction/ui` is a placeholder, not a plugin system.

## 18. Telegram and Gmail Integrations

Neither integration is implemented. Telegram bot and Google OAuth/Gmail variable names in `.env.example` are future placeholders and are not consumed by the application. No bot, webhook, OAuth flow, email read, or email send capability is available.

## 19. Google Sheets Synchronization

Not implemented. There is no Sheets API client, OAuth flow, synchronization job, or spreadsheet schema. The presence of Google variable names in `.env.example` does not configure synchronization.

## 20. Data Storage and Privacy

- Job records and status examples are bundled static sample data.
- Zustand persists selected view/job, panel visibility and widths, vault grouping, and expanded vault keys under the browser storage key `direction-ui-state-v1`.
- Search and filter values are not included in that persisted subset. Save/Hide overrides and the Settings form are in-memory demo state.
- No application backend, account, domain database, resume storage, or cloud sync exists.
- There is no service worker or offline cache. The browser UI can use its bundled sample data once its static assets are available, but offline installation/support is not provided.

## 21. Local Installation and Setup

Prerequisites: Node.js 20 (the CI workflow uses Node 20) and Corepack/pnpm 9.12.3. From the repository root:

```bash
corepack enable
corepack prepare pnpm@9.12.3 --activate
pnpm install
```

No `.env` file, credentials, or external service is required to run the current web UI. The repository has no install-time database or service setup.

## 22. Environment Variables

The web app needs no environment variables for local use. `.env.example` lists future values, but source inspection found no consumers for these variables. Do not treat them as implemented configuration.

| Variable(s) in `.env.example`                                               | Current status                                                                                                                                     |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_APP_NAME`, `VITE_API_BASE_URL`, `VITE_MODE`                           | Not read by the current UI.                                                                                                                        |
| `DIRECTION_MODE`, `DIRECTION_SESSION_SECRET`, `DIRECTION_DB_PATH`           | Not read; API and database are scaffolds.                                                                                                          |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`           | Not read; OAuth, Gmail, and Sheets are not implemented.                                                                                            |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_CHAT_ID`, `TELEGRAM_WEBHOOK_SECRET` | Not read; Telegram integration is not implemented.                                                                                                 |
| `OLLAMA_BASE_URL`, `OPENAI_API_KEY`                                         | Not read; no AI provider is wired in.                                                                                                              |
| `VITE_BASE`                                                                 | Used by `apps/web/vite.config.ts` to set the Vite asset base path. The Pages workflow sets it to `/Direction/`; local development defaults to `/`. |

Never put secrets in `VITE_*` variables: Vite client variables can be embedded in public browser assets. There is no backend secret store in this project.

## 23. Running the Application

Start the web development server at the repository root:

```bash
pnpm dev:web
```

The root `pnpm dev` script is an alias for the web app. Open the Vite URL printed in the terminal (configured port: `5173`; Vite may choose another if it is occupied). To build and serve a local production preview:

```bash
pnpm --filter @direction/web build
pnpm --filter @direction/web preview
```

The API and local-agent `dev` scripts are scaffolds, not production services. The API source exports a health-shaped object; it does not listen for HTTP requests.

## 24. GitHub Pages or Alternative Hosting Deployment

The repository includes `.github/workflows/deploy-pages.yml`. It builds only `@direction/web` on pushes to `main` or a manual workflow dispatch, sets `VITE_BASE=/Direction/`, uploads `apps/web/dist`, and deploys that static artifact with GitHub Pages. Enable **Settings → Pages → Build and deployment → Source → GitHub Actions** in the repository to use it. The expected project-site path is `/Direction/`.

GitHub Pages serves static frontend files. It cannot run the API, a database, persistent workers, a local agent, or integration credentials. No backend or alternative-host deployment configuration is included. Other static hosts may need a different Vite base path; no alternative deployment workflow is verified here.

The CI workflow at `.github/workflows/ci.yml` checks the web app's typecheck and build. Both workflows use Node 20 and pnpm 9.12.3. Their badges above identify the checked-in workflow files; live status depends on GitHub Actions and repository Pages settings.

## 25. Browser Extension and Local Agent

Both are placeholders. `apps/browser-extension/src/README.md` describes intended user-controlled form assistance, but there is no manifest or extension code. `apps/local-agent/src/main.ts` prints a scaffold status and performs no automation. Neither can be installed or used as an automation feature.

## 26. Testing and Validation

There are no unit or integration test cases, and no test runner is configured. The `tests/unit` and `tests/integration` directories contain only `.gitkeep`. The web package's `test` script prints “No web tests yet”; other workspace test scripts are also placeholder messages. A successful `pnpm test` is therefore not evidence of behavioral test coverage.

The CI workflow currently runs:

```bash
pnpm --filter @direction/web typecheck
pnpm --filter @direction/web build
```

Run those same checks locally to validate the implemented web app. There is no configured lint task in the workspace packages.

## 27. Reliability and Error Recovery

No background jobs, queues, network integrations, or retry policies exist. Browser `localStorage` is the only persistent state mechanism and is limited to UI preferences; clearing or disabling browser storage resets those preferences. Job edits are transient. There are no health monitoring, backups, sync conflict resolution, or recovery guarantees.

## 28. Security Architecture

The current security boundary is intentionally small: a static browser app with sample data, no account system, no secrets requirement, and no server-side operations. Browser storage is not encrypted or suitable for secrets. Avoid adding personal resumes, application records, or real credentials to fixtures or commits.

Future security controls described in `SECURITY.md` are plans, not active protections. Before adding integrations, the project needs a real backend boundary, credential handling, authorization, privacy review, and explicit review/approval controls. Follow the [security policy](SECURITY.md) for reporting issues.

## 29. Known Limitations

- All job data and displayed compatibility evidence are static sample values.
- Most navigation entries are placeholders that lead to the sample workspace.
- Settings, Save, and Hide do not persist user or job data.
- There is no real API, authentication, database, integration, AI feature, automation, or extension.
- Test directories are empty; automated tests, linting, and visual checks are not configured.
- The `.env.example` contains future placeholders that are not consumed by current code.
- The TypeScript incremental build artifact `apps/web/tsconfig.tsbuildinfo` is tracked.
- No original product Master Prompt is checked in, so it cannot be compared against implementation from this checkout.

See [Phase 1 limitations](docs/limitations/phase1-limitations.md) for the recorded foundation scope.

## 30. Troubleshooting

| Symptom                                      | Check                                                                                                                |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm` command is unavailable                | Enable Corepack and activate the declared version: `corepack enable` then `corepack prepare pnpm@9.12.3 --activate`. |
| Dependency installation fails                | Confirm Node.js 20 and pnpm 9.12.3, then retry `pnpm install` from the repository root.                              |
| Port `5173` is occupied                      | Use the alternate URL printed by Vite, or stop the other process using the port.                                     |
| GitHub Pages assets return 404               | Confirm Pages uses GitHub Actions and the build uses `VITE_BASE=/Direction/` for the project site.                   |
| An integration or AI provider does not start | It is not implemented; setting its placeholder environment variables does not enable it.                             |
| UI settings appear to reset                  | Only a subset of UI preferences persists in browser storage; Settings form values and job edits are transient.       |

## 31. Product Roadmap

These are roadmap directions recorded in the architecture notes, not commitments or completed work. Each item requires implementation and validation before it can be described as available.

| Phase direction             | Intended scope                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------- |
| 1 — Foundation              | Web shell, sample data, local UI state, docs, and basic CI; current repository phase. |
| 2 — Discovery foundation    | Job source connectors, normalized records, deduplication, and durable storage.        |
| 3 — Resume intelligence     | Resume parsing and evidence-based matching with validation.                           |
| 4 — Application preparation | Profile/answer data and review-oriented application preparation.                      |
| 5 — Workflow integrations   | Follow-up workflow and optional Telegram/Sheets integrations.                         |
| 6 — Gmail                   | Optional, consent-based email integration.                                            |
| 7 — Safe orchestration      | User-controlled automation and approval boundaries.                                   |
| 8 — Hardening               | Security, performance, accessibility, and deployment validation.                      |

## 32. Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for project principles and the current development workflow. Keep changes scoped, add tests when a test harness exists, update documentation when implementation changes, and never add private data or credentials.

## 33. License and Attribution

This repository is licensed under the [MIT License](LICENSE). Third-party runtime and build dependencies are declared in the root and app-level `package.json` files; consult those package metadata and their upstream licenses for dependency attribution. No screenshots or external product assets are included in this repository.
