# DIRECTION

## Repository Structure and Responsibilities

This repository is the Phase 1 foundation for DIRECTION: a personal, privacy-conscious job intelligence and application management platform. The tree below reflects the files that exist in this increment. Planned modules not yet created are listed separately in the "Current implementation status" and "Roadmap" sections.

```text
direction/
â”œâ”€â”€ .env.example                         # Safe environment variable template; no secrets
â”œâ”€â”€ .gitignore                           # Prevents secrets, local DBs, build output from being committed
â”œâ”€â”€ package.json                         # Workspace root scripts and shared dev tooling
â”œâ”€â”€ pnpm-workspace.yaml                  # pnpm workspace definition for apps/* and packages/*
â”œâ”€â”€ README.md                            # Project documentation (this file)
â”œâ”€â”€ apps/
â”‚   â”œâ”€â”€ web/                             # React + TypeScript + Vite frontend (primary Phase 1 app)
â”‚   â”‚   â”œâ”€â”€ index.html                   # Vite HTML entry
â”‚   â”‚   â”œâ”€â”€ package.json                 # Web app dependencies and scripts
â”‚   â”‚   â”œâ”€â”€ postcss.config.js            # PostCSS/Tailwind pipeline config
â”‚   â”‚   â”œâ”€â”€ tailwind.config.ts           # Tailwind theme tokens and content paths
â”‚   â”‚   â”œâ”€â”€ tsconfig.json                # TypeScript config for web app
â”‚   â”‚   â”œâ”€â”€ vite.config.ts               # Vite config (local dev + GitHub Pages-friendly build)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â”œâ”€â”€ main.tsx                 # App bootstrap
â”‚   â”‚       â”œâ”€â”€ App.tsx                  # Root app shell and route/view composition
â”‚   â”‚       â”œâ”€â”€ styles/
â”‚   â”‚       â”‚   â””â”€â”€ index.css            # Global styles, CSS variables (pitch-black theme), base resets
â”‚   â”‚       â”œâ”€â”€ layouts/
â”‚   â”‚       â”‚   â””â”€â”€ WorkspaceLayout.tsx  # 3-panel resizable workspace shell (vault/workspace/context)
â”‚   â”‚       â”œâ”€â”€ components/
â”‚   â”‚       â”‚   â”œâ”€â”€ navigation/
â”‚   â”‚       â”‚   â”‚   â””â”€â”€ VaultSidebar.tsx # Left navigation + application vault tree
â”‚   â”‚       â”‚   â”œâ”€â”€ workspace/
â”‚   â”‚       â”‚   â”‚   â”œâ”€â”€ WorkspaceHeader.tsx # Top command/search/header area
â”‚   â”‚       â”‚   â”‚   â””â”€â”€ JobWorkspace.tsx    # Center job list/detail/resume workspace (Phase 1 scaffold)
â”‚   â”‚       â”‚   â”œâ”€â”€ context/
â”‚   â”‚       â”‚   â”‚   â””â”€â”€ ContextPanel.tsx    # Right context intelligence panel (Phase 1 scaffold)
â”‚   â”‚       â”‚   â””â”€â”€ common/
â”‚   â”‚       â”‚       â”œâ”€â”€ StatusPill.tsx      # Accessible status/label pill
â”‚   â”‚       â”‚       â””â”€â”€ PanelResizeHandle.tsx # Keyboard/mouse panel resize handle
â”‚   â”‚       â”œâ”€â”€ features/
â”‚   â”‚       â”‚   â”œâ”€â”€ jobs/
â”‚   â”‚       â”‚   â”‚   â””â”€â”€ sampleJobs.ts       # Local sample job records for functional UI scaffolding
â”‚   â”‚       â”‚   â””â”€â”€ status/
â”‚   â”‚       â”‚       â””â”€â”€ implementationStatus.ts # Truthful feature/status matrix data
â”‚   â”‚       â”œâ”€â”€ stores/
â”‚   â”‚       â”‚   â””â”€â”€ uiStore.ts              # Zustand UI state (panel sizes, selection, filters) with persistence
â”‚   â”‚       â”œâ”€â”€ hooks/
â”‚   â”‚       â”‚   â””â”€â”€ usePersistentState.ts   # Small localStorage persistence helper (UI-only)
â”‚   â”‚       â”œâ”€â”€ pages/
â”‚   â”‚       â”‚   â”œâ”€â”€ DashboardPage.tsx       # Dashboard/status overview
â”‚   â”‚       â”‚   â””â”€â”€ SettingsPage.tsx        # Local settings/profile placeholders (no secrets)
â”‚   â”‚       â”œâ”€â”€ routes/
â”‚   â”‚       â”‚   â””â”€â”€ routes.ts               # Route/view metadata for navigation
â”‚   â”‚       â”œâ”€â”€ accessibility/
â”‚   â”‚       â”‚   â””â”€â”€ focus.ts                # Focus-visible/focus management helpers
â”‚   â”‚       â””â”€â”€ types/
â”‚   â”‚           â””â”€â”€ index.ts                # UI/domain types used by Phase 1 web app
â”‚   â”œâ”€â”€ api/                             # Backend scaffold (Phase 1 placeholder, not yet deployed)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â””â”€â”€ index.ts                 # Placeholder API entry with health response shape
â”‚   â”œâ”€â”€ local-agent/                     # Local automation companion scaffold (planned implementation)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â””â”€â”€ main.ts                  # Placeholder entry
â”‚   â””â”€â”€ browser-extension/               # Manifest V3 extension scaffold (planned implementation)
â”‚       â””â”€â”€ src/
â”‚           â””â”€â”€ README.md                # Placeholder notes for extension structure
â”œâ”€â”€ packages/
â”‚   â”œâ”€â”€ shared-types/                    # Shared TypeScript types/contracts (seeded)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â””â”€â”€ index.ts                 # Core domain type definitions
â”‚   â”œâ”€â”€ schemas/                         # Zod schemas for validation (seeded)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â””â”€â”€ index.ts                 # Initial schema exports/placeholders
â”‚   â”œâ”€â”€ database/                        # Database schema/migration layer (seeded placeholder)
â”‚   â”‚   â””â”€â”€ src/
â”‚   â”‚       â””â”€â”€ index.ts                 # Placeholder for schema/migration utilities
â”‚   â””â”€â”€ ui/                              # Shared UI package placeholder (future extraction)
â”‚       â””â”€â”€ src/
â”‚           â””â”€â”€ index.ts                 # Placeholder export
â”œâ”€â”€ docs/
â”‚   â”œâ”€â”€ adr/
â”‚   â”‚   â””â”€â”€ 0001-phase1-foundation.md    # Architecture decision record for Phase 1 choices
â”‚   â”œâ”€â”€ architecture/
â”‚   â”‚   â””â”€â”€ overview.md                  # High-level architecture and boundaries
â”‚   â”œâ”€â”€ setup/
â”‚   â”‚   â””â”€â”€ local-development.md         # Local setup/run instructions
â”‚   â”œâ”€â”€ deployment/
â”‚   â”‚   â””â”€â”€ github-pages.md              # Frontend deployment plan (Phase 1)
â”‚   â””â”€â”€ limitations/
â”‚       â””â”€â”€ phase1-limitations.md        # Honest limitations and blockers
â”œâ”€â”€ scripts/
â”‚   â””â”€â”€ setup/
â”‚       â””â”€â”€ README.md                    # Setup script notes (scripts added in later phases)
â”œâ”€â”€ tests/
â”‚   â”œâ”€â”€ unit/                            # Unit test location (tests added as features land)
â”‚   â”‚   â””â”€â”€ .gitkeep
â”‚   â””â”€â”€ integration/                     # Integration test location
â”‚       â””â”€â”€ .gitkeep
â””â”€â”€ .github/
    â””â”€â”€ workflows/
        â””â”€â”€ ci.yml                       # CI workflow scaffold (install/typecheck/build)
```

### Folder/File Responsibility Matrix

| Path | Purpose | Dependencies | Deployment target |
|---|---|---|---|
| `apps/web/` | User-facing DIRECTION web app (Phase 1 functional UI shell, local persistence for UI state) | React, Vite, TypeScript, Tailwind, Zustand, Lucide | GitHub Pages / Cloudflare Pages (static) |
| `apps/web/src/layouts/WorkspaceLayout.tsx` | Owns 3-panel desktop layout, resizing, collapse behavior | React, Zustand store | Static frontend bundle |
| `apps/web/src/components/navigation/VaultSidebar.tsx` | Left vault/navigation, date-grouped application history scaffold, filters | React, local sample/status data | Static frontend bundle |
| `apps/web/src/components/workspace/JobWorkspace.tsx` | Central job discovery/detail workspace (functional scaffold with local data) | React, local sample data, UI store | Static frontend bundle |
| `apps/web/src/components/context/ContextPanel.tsx` | Right-side job intelligence/context panel | React, selected job state | Static frontend bundle |
| `apps/web/src/stores/uiStore.ts` | Persisted UI state (selected view/job, panel sizes, filters) | Zustand + localStorage | Browser runtime |
| `apps/api/` | Authenticated backend/API scaffold (health + future private operations) | Node/TS (future Workers/Node runtime) | Cloudflare Workers / local Node service (future) |
| `apps/local-agent/` | Local companion for permitted browser automation and sensitive local tasks | Node/TS, Playwright (future) | User machine (local only) |
| `apps/browser-extension/` | Extension-assisted form mapping/fill on supported sites (user-controlled) | Manifest V3 APIs (future) | User browser |
| `packages/shared-types/` | Shared domain contracts to prevent drift across app layers | TypeScript | Build-time only |
| `packages/schemas/` | Runtime validation schemas (Zod) for inputs/AI outputs/API payloads | Zod (future) | Build/runtime (API/web) |
| `packages/database/` | Schema/migration abstractions for SQLite/local+hosted persistence | DB driver/migrations (future) | Local service / backend |
| `docs/adr/` | Architecture Decision Records (traceable decisions and tradeoffs) | Markdown | GitHub repository |
| `docs/limitations/` | Explicit limitations/blockers by phase (no silent skips) | Markdown | GitHub repository |
| `.github/workflows/ci.yml` | Basic CI checks for reproducibility | GitHub Actions, pnpm | GitHub Actions |

## Project overview

**DIRECTION** is a personal AI job intelligence, career automation, and application management platform. This repository is being built incrementally with a working-product-first approach. The current increment delivers a Phase 1 foundation: a premium, Obsidian-inspired, pitch-black 3-panel UI shell that runs locally, persists UI state, and presents an honest implementation status matrix.

DIRECTION is designed to be privacy-conscious and user-controlled. It does **not** claim universal job-site automation, guaranteed outcomes, or bug-free operation.

## Problem statement

Job searching is fragmented across portals, spreadsheets, emails, resumes, and reminders. Candidates lose context, duplicate effort, and miss follow-ups. Existing tools often trade privacy/control for convenience or provide shallow tracking without trustworthy automation boundaries.

## Product vision

Build a reliable personal web application that discovers opportunities, analyzes fit with evidence, prepares truthful tailored resumes, assists with applications on supported platforms, tracks hiring progress, manages follow-ups, and keeps the user informed through Telegram - while keeping the user in control of sensitive actions.

## Current implementation status

**Phase 1 (Foundation) - IN PROGRESS / PARTIALLY IMPLEMENTED IN THIS INCREMENT**

| Capability | Status | Notes |
|---|---|---|
| Repository structure (actual, Phase 1 scope) | LIVE | Matches this tree; planned modules are not claimed as implemented |
| Folder-structure-first README | LIVE | This README starts with structure and responsibilities |
| Vite + React + TypeScript web app shell | LIVE (local) | Runs locally; build/test commands documented |
| Obsidian-inspired pitch-black 3-panel layout | LIVE (local) | Resizable/collapsible side panels, responsive fallback |
| Navigation + vault/date grouping scaffold | LIVE (local scaffold) | Uses local sample data; no backend sync yet |
| Local UI state persistence | LIVE (local) | Panel sizes/selection/view persisted in browser storage |
| Status matrix in UI | LIVE | Shows truthful capability states |
| Authenticated private backend | PLANNED | Scaffold only in this increment |
| Job discovery connectors | PLANNED | Phase 2 |
| Resume parsing/matching engine | PLANNED | Phase 3 |
| Application automation/submission | PLANNED | Phase 4+ with explicit approval gates |
| Telegram/Gmail/Sheets integrations | REQUIRES CONFIGURATION / PLANNED | No secrets committed; integration code not implemented yet |
| AI copilot / fraud detection / CRM / analytics / cost dashboard / plugins | PLANNED | Additive enhancements scheduled after foundations |

## Feature matrix

| Area | Feature | Status | Implementation note |
|---|---|---|---|
| UI Shell | 3-panel workspace (Vault / Workspace / Context) | LIVE (local) | Desktop resizable panels; collapses on small screens |
| UI Shell | Dark semantic token theme | LIVE (local) | Pitch-black palette via CSS variables/Tailwind tokens |
| UI Shell | Command bar / search input (local filtering scaffold) | LOCALLY FUNCTIONAL | Filters local sample jobs only |
| Vault | Year/Month/Week/Date grouping | LOCALLY FUNCTIONAL | Deterministic week-of-month rule documented in code |
| Vault | Applied / Not Applied group controls | LOCALLY FUNCTIONAL | Both remain accessible; sticky alternate header behavior |
| Jobs | Job detail view + actions | LOCALLY FUNCTIONAL (scaffold) | Actions are real UI state actions; no external automation yet |
| Context | Match/communication panels | LOCALLY FUNCTIONAL (scaffold) | Evidence-style placeholders; no AI inference yet |
| Persistence | UI state persistence | LIVE (local) | localStorage via Zustand persist |
| Persistence | IndexedDB/Dexie data layer | PLANNED | Phase 1 follow-up / Phase 2 |
| Security | Secrets handling | LIVE (policy) | `.env.example` only; no secrets in repo |
| Integrations | Google/Telegram/Gmail | REQUIRES CONFIGURATION | Not implemented; placeholders/docs only |
| Automation | Extension/local agent | PLANNED | Scaffolds only |

## Screenshots with truthful implementation labels

_Screenshots will be added after the UI is visually stabilized and captured from the actual running app. No mockups are used._

- [ ] `docs/screenshots/phase1-desktop-workspace.png` (to capture) - **LOCALLY FUNCTIONAL** Phase 1 workspace shell
- [ ] `docs/screenshots/phase1-mobile-layout.png` (to capture) - **LOCALLY FUNCTIONAL** responsive collapsed layout

## Architecture diagram

```mermaid
flowchart LR
  U[User] --> WEB[apps/web\nReact + Vite UI]
  WEB --> LS[Browser Storage\nUI state / drafts cache]
  WEB -. planned .-> API[apps/api\nAuth + private ops]
  API -. planned .-> DB[(SQLite / hosted DB)]
  WEB -. planned .-> EXT[Browser Extension\nSupported form assist]
  WEB -. planned .-> AGENT[Local Agent\nPlaywright companion]
  API -. planned .-> G[Google APIs]
  API -. planned .-> TG[Telegram Bot API]
  API -. planned .-> LLM[Local/Cloud LLM providers]
```

## Technology stack and rationale

- **React + TypeScript + Vite**: fast local dev, static deploy compatibility, strong typing.
- **Tailwind CSS**: token-driven styling and rapid consistent UI iteration.
- **Zustand**: small, explicit UI state management (panel layout/selection) with persistence.
- **Lucide icons**: lightweight icon set.
- **pnpm workspaces**: monorepo-ready dependency management.
- **Planned (next phases)**: TanStack Query, Zod, Dexie, Node/Workers API, Playwright, Vitest/RTL.

## Data flow diagrams

### Phase 1 (current)
```mermaid
flowchart TD
  A[User interaction] --> B[React components]
  B --> C[Zustand UI store]
  C --> D[localStorage persistence]
  B --> E[Local sample job/status data]
  E --> B
```

### Planned (future phases)
```mermaid
flowchart TD
  A[User] --> B[Web UI]
  B --> C[API]
  C --> D[(Private DB)]
  C --> E[Connector/Sync Workers]
  E --> F[Google/Telegram/Gmail/Job Sources]
  B --> G[Local Agent/Extension]
  C --> H[AI Provider Adapter]
```

## Local prerequisites

- Node.js 20+ (LTS recommended)
- pnpm 9+
- Git

## Installation

```bash
pnpm install
```

## Environment variables

Copy `.env.example` to `.env` for future phases. **Phase 1 web shell does not require secrets.**

```bash
# PowerShell
Copy-Item .env.example .env
```

See `.env.example` for placeholders. Never commit `.env` or credentials.

## Running locally

```bash
pnpm dev:web
```

Then open the URL printed by Vite (usually `http://localhost:5173`).

## Optional local LLM setup

Not used in Phase 1. Planned support:
- Install Ollama
- Pull a supported local model
- Configure `OLLAMA_BASE_URL` in local `.env`

## Browser extension setup

Not implemented in Phase 1. A scaffold folder exists at `apps/browser-extension/`.

## GitHub frontend deployment

Phase 1 target: GitHub Pages (static Vite build) via GitHub Actions.
- Workflow: .github/workflows/deploy-pages.yml (deploys on push to main)
- Build command: `pnpm --filter @direction/web build`
- Output: `apps/web/dist`
- Required once in GitHub: **Settings → Pages → Source = GitHub Actions**
- Project-site base path is set in workflow: `VITE_BASE=/Direction/`
- See `docs/deployment/github-pages.md`

## Backend deployment

Not deployed in Phase 1. `apps/api` is a scaffold only.

## Google OAuth setup

Not configured in Phase 1. Future phases will use OAuth consent with minimum scopes and server-side token handling.

## Telegram bot setup

Not configured in Phase 1. Future implementation will use secure server-side bot token storage and verified chat bindings.

## Gmail integration setup

Not configured in Phase 1. Planned as optional, consent-based, minimum-scope integration.

## Google Sheets integration setup

Not configured in Phase 1. Planned private spreadsheet sync with idempotent writes and conflict handling.

## Provider-specific job source configuration

No live connectors in Phase 1. Phase 2 will document per-source permissions, rate limits, and supported modes.

## Supported and unsupported job sites

**Phase 1:** No live external job-site automation/connectors are implemented.
- Supported now: local sample job data for UI/workflow validation
- Unsupported/Planned: Greenhouse/Lever/Ashby adapters, user-provided URL import, platform-specific automation (subject to ToS/permissions)

## Application approval architecture

Not implemented in Phase 1. Design requirement (future): immutable review snapshot + explicit per-application approval + expiry + re-approval on any payload change. No auto-submission.

## Privacy and security

- No secrets committed (`.env.example` only)
- No private resume/application data included
- Local-only UI state persistence in browser storage for Phase 1
- Future phases will add auth, encrypted sensitive storage, audit logs, and strict approval gates

## Local-first and offline behavior

Phase 1 local-first behavior:
- App runs locally via Vite
- UI state persists in browser storage
- Sample job/vault data is available without network

Phase 1 limitation:
- No IndexedDB sync queue, no background sync, no external integrations yet

## Failure handling and recovery

Phase 1:
- Basic UI empty/selection states
- No background workers yet (failure domains will be isolated in later phases)

Planned:
- retries with backoff+jitter, circuit breakers, dead-letter queue, health dashboard, incident alerts

## Testing and quality gates

Phase 1 implemented checks:
- TypeScript typecheck (workspace)
- Production build (web)

Planned test layers (per master spec): unit, integration, e2e, accessibility, performance, security, visual regression, failure injection.

## Troubleshooting

- If `pnpm` is missing: install via `corepack enable` then `corepack prepare pnpm@9.12.3 --activate`
- If port 5173 is busy: Vite will choose another port; use the printed URL
- If styles look broken: ensure dependencies installed and restart `pnpm dev:web`

## API documentation

No live API in Phase 1. `apps/api/src/index.ts` contains a placeholder health response shape only.

## Database schemas

No production database migrations in Phase 1. Domain types are seeded in `packages/shared-types/src/index.ts`; durable schema implementation is planned for Phase 2+.

## Performance benchmarks with methodology

No performance benchmark claims in this increment. Future benchmarks will include hardware, browser, dataset size, and test scripts.

## Known limitations

- No real job-source connectors yet
- No backend/auth/database persistence yet
- No resume parsing/matching AI yet
- No Telegram/Gmail/Sheets integrations yet
- No extension/automation companion functionality yet
- Sample data is static/local for UI validation

See `docs/limitations/phase1-limitations.md`.

## Free-tier limitations and cost considerations

- Phase 1 frontend can be hosted on free static hosting (GitHub Pages/Cloudflare Pages)
- Future integrations may incur API quotas/costs (LLM providers, hosting, storage, email/automation infrastructure)
- Local-first mode is intended to minimize recurring costs; paid services remain optional

## Roadmap and milestones

- **Phase 1 (current):** foundation/UI shell/state/docs/CI scaffold
- **Phase 2:** job discovery connectors, normalization, dedupe, persisted job store
- **Phase 3:** resume parsing/match evidence engine
- **Phase 4:** profile vault, answer library, review queue, extension-assisted prep
- **Phase 5:** Telegram/Sheets/timeline/follow-ups
- **Phase 6:** Gmail intelligence (optional)
- **Phase 7:** bulk orchestration + safe automation controls
- **Phase 8:** hardening, security/perf/a11y testing, deployment verification

## Contribution guide

See `CONTRIBUTING.md` (Phase 1 baseline). Contributions should preserve privacy-first and user-approval constraints.

## License

MIT (see `LICENSE`).

## Acknowledgments and sources

Product inspiration (workflow/UX patterns only, no code/assets copied):
- Arya by Mentoria
- FastApply
- JobCopilot
- AIApply

Technical ecosystem references (planned/used): React, Vite, Tailwind, Zustand, Radix/shadcn patterns, TanStack, Dexie, Playwright, GitHub Actions.


