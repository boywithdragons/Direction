# DIRECTION

DIRECTION is a deterministic, browser-local job application tracker with a dark Obsidian-inspired three-panel workspace. It does not search the web, scrape sites, score matches, summarize resumes, or call any AI/LLM service. You add jobs from URLs you paste, from browser-page metadata you paste, or by manual entry. All metrics and charts are calculated only from records saved in your own workspace.

## Architecture

- `apps/web` — React + TypeScript + Vite single-page app. This is the active product.
- `apps/web/src/features/jobs` — URL normalization, duplicate detection, deterministic metadata extraction, lifecycle/event helpers, sync retry/conflict helpers, and backup/CSV logic.
- `apps/web/src/features/sheets` — Google Identity Services OAuth, Sheets REST calls, and column mapping.
- `apps/web/src/features/storage` — IndexedDB persistence with localStorage fallback.
- `apps/web/src/features/analytics` — deterministic metrics and chart data.
- `apps/web/tests` — Vitest unit tests for pure logic.
- `apps/web/e2e` — Playwright browser tests against the production preview build.
- `apps/api`, `packages/*` — repository/test scaffolding; the browser workflow does not require the local API.

There is no server-held Google token and no shared multi-user database. Records, UI state, and the spreadsheet connection are stored in the browser profile where they were created.

## What works

- Three-panel layout: workspace navigation/vault, center content, and a resizable details drawer.
- Views: Dashboard, All Jobs, Add Job, Applied Jobs, Responses, Interviews, Follow-Ups, Application Vault, My Spreadsheet, and Settings.
- Add Job workflow:
  - validates `http`/`https` URLs and strips common tracking parameters/hash fragments;
  - detects likely duplicates by normalized URL or company/title;
  - extracts only explicit `JobPosting` JSON-LD, canonical URL, Open Graph/page title, site name, description, employment type, posted date, and salary when present;
  - shows an editable preview and saves only after **Confirm & Save**;
  - offers **Import From Browser** (paste page HTML/description) and **Enter Details Manually** when direct reading is blocked;
  - never bypasses authentication, CAPTCHA, anti-bot rules, CSP, X-Frame-Options, or site restrictions.
- Explicit lifecycle: Not Applied, Saved, Preparing, Applied, Awaiting Response, Recruiter Responded, Assessment, Interview Scheduled, Interview Completed, Rejected, Offer Received, Offer Accepted, Withdrawn, and Archived.
- Stable typed job IDs, application IDs, and timestamped application events with `eventId`, `applicationId`, `eventType`, `timestamp`, `source`, `notes`, and `reference`. Opening an external job link never marks an application as submitted.
- Dashboard metric cards and deterministic charts for submitted applications, first/second/total responses, rejections, awaiting response, interviews, offers, follow-ups, source/status distribution, and monthly/weekly activity. Empty workspaces show zero, never sample data.
- Job table filters/sorts, detail editing, status transitions, response-event tracking, follow-up dates, archive/restore with undo notice, and confirmed deletion.
- JSON backup validation, non-destructive merge restore, confirmed replace restore, exact-order tracker CSV export, and full spreadsheet snapshot export.
- Optional Google Sheets connect/import/export with per-user authorization, account association, header detection, editable mapping preview, explicit mapping confirmation, readonly scope for reads and Sheets write scope for exports, conflict detection, offline/failure retry queue, active polling, focus/reconnect refresh, and formula-injection protection.

## Intentionally removed

- No OpenAI, Gemini, Claude, Ollama, embeddings, vector databases, model APIs, AI scoring, AI summaries, resume/interview/career copilots, or paid AI services.
- No web-wide discovery, global job search, crawlers, scheduled scraping, or public job-source connectors.
- No bulk automated applications or unfinished agent workflows.
- No Workflow/System placeholder navigation, fake records, fabricated metrics, or dead integrations.

## Local run

Requirements: Node.js 20+ and pnpm 9+.

```bash
pnpm install
pnpm --filter @direction/web dev
```

Open <http://127.0.0.1:5173/>.

The app works fully in local mode with no Google account. `VITE_GOOGLE_CLIENT_ID` is optional and only needed for live Sheets connect/import/export.

## Google Sheets configuration

1. In Google Cloud, enable the Google Sheets API.
2. Create an OAuth client of type **Web application**.
3. Add `http://127.0.0.1:5173` (and `http://127.0.0.1:4173` for preview builds) as authorized JavaScript origins.
4. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` to the public client ID.
5. Restart the dev server, open **My Spreadsheet**, paste a spreadsheet URL or ID, authorize, inspect headers, confirm the mapping, then import or export.

DIRECTION requests `spreadsheets.readonly` for inspection/import and the Sheets write scope only when you confirm an export. It stores the authorized account email locally for association, not the access token. Never commit `.env`, client secrets, or tokens. The OAuth client ID is public by design.

Live synchronization is not claimed as tested: automated tests run without Google authorization. A real authorized round trip must be checked manually in your own Google account before relying on it.

## Spreadsheet behavior

- Existing headers are detected and preserved; DIRECTION-created sheets use the required 15 tracker columns in order.
- Import merges rows into local records and never silently wipes local data.
- Conflicts compare local and incoming update times against the last confirmed sync; conflicting rows keep the local version and are reported.
- Export asks for confirmation, writes with `valueInputOption=RAW`, prefixes formula-leading text with an apostrophe, and sets **Saved** only after Google confirms the request.
- Offline or failed operations are queued with bounded exponential backoff. Polling and focus/reconnect refresh run only after mapping is confirmed.

## Backup and export

- **Export JSON backup** writes `{ schemaVersion: 1, exportedAt, jobs }`.
- **Restore (merge)** validates records and merges them without replacing existing data; invalid records are skipped and reported.
- **Restore (replace)** requires an explicit confirmation.
- **Export tracker CSV** uses exactly: `Company Name`, `Job Profile`, `Job Link`, `Type`, `Salary Offered`, `Date Applied`, `Got Reply?`, `Column 1`, `Response Date`, `Status`, `Followed Up?`, `Interview Invited?`, `2nd Round Interview`, `3rd Round Interview`, `Final Interview`.
- **Export sheet snapshot** uses the full managed column set in sheet order.

## Validation

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @direction/web test:e2e
```

The Playwright configuration builds against `vite preview` at <http://127.0.0.1:4173>. Browser checks cover empty state, navigation, Add Job extraction, duplicate warnings, blocked-extraction fallbacks, lifecycle events, archive/restore, delete, Google configuration states, backup/export/restore, keyboard commands, labelled controls, responsive layout, and console/page errors.

To run the app in production mode locally:

```bash
pnpm --filter @direction/web build
pnpm --filter @direction/web preview -- --host 127.0.0.1 --port 4173
```

## Security and privacy

- Only URLs you provide are read; extraction is deterministic and based on the fetched/pasted page content.
- No credentials, access tokens, or private keys are stored in source control or browser local records.
- Formula-leading values are escaped before CSV export or sheet writes.
- Remote images/scripts are not injected into the app; Google Identity Services is loaded only when an authorized action is requested.
- Clearing browser site data removes local records and the saved connection; Google Spreadsheet content is unaffected unless you explicitly export to it.

## Known limitations

- Many job sites block cross-origin reads or hide structured data. DIRECTION reports the block and asks for pasted page data or manual entry rather than guessing values.
- Salary parsing covers explicit JSON-LD `baseSalary` min/max/currency values; complex free-text compensation stays as saved text.
- Google Sheets live sync requires your own OAuth client configuration and authorized account; automated tests do not perform that round trip.
- Polling is page-active only, as browser tabs can be suspended by the operating system.
- The local API and schema packages remain for repository tests and future work; they are not part of the active browser-only workflow.
