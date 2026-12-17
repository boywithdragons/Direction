# Phase 1 Limitations (Truthful)

## Implemented
- Local Vite web app shell with 3-panel responsive layout.
- Local sample jobs and application-vault grouping scaffold.
- UI state persistence (panel sizes, selected view/job, filters) in browser localStorage.
- Truthful implementation status matrix in UI/docs.

## Not implemented yet (blocked/planned)
- Real job-source connectors (Greenhouse/Lever/etc.) and dedupe pipeline.
- Authenticated backend, durable DB, migrations.
- Resume parsing, evidence-based matching engine, AI providers.
- Application preparation/submission workflows and approval snapshots.
- Telegram/Gmail/Google Sheets integrations.
- Browser extension form assist and local Playwright automation companion.
- IndexedDB offline domain cache/sync queue.

## External constraints
- Many job platforms restrict scraping/automation; adapters must follow ToS and permissions.
- Some features require user-provided credentials/OAuth setup and cannot work without configuration.

## Safety notes
- No auto-submission or auto-send is implemented.
- No secrets or private personal data are stored in this repository.
