# DIRECTION

DIRECTION is a dark, three-panel job-application tracker. It keeps the premium Obsidian-style workspace while removing automated job discovery, web-wide search, scraping, and AI/LLM features. You add jobs yourself by pasting a job URL or entering details manually, and you can connect your own Google Spreadsheet as the cloud source of record.

The built app is browser-local by default: records and your spreadsheet connection are cached in IndexedDB/localStorage in your own browser. Google Sheets access uses your own Google account via Google Identity Services; DIRECTION does not ship or store a shared spreadsheet token.

## What works now

- Dashboard with real metrics only: discovered jobs (unique links/manual), submitted applications, first/second/total responses, rejections, awaiting response, interviews, offers, follow-ups due, and rate summaries.
- Charts and recent activity built only from saved records; no bundled sample data.
- Add jobs by URL (best-effort metadata extraction) or manual entry.
- All Jobs / Applied / Responses / Interviews / Follow-Ups / Application Vault filtered views.
- Context panel to edit notes, next action, follow-up date, status, and response events (including acknowledgments that do not count as responses).
- Export/import JSON backup and CSV export.
- My Spreadsheet: connect a spreadsheet URL/ID with your Google sign-in, review headers, map columns, import rows by merge, and push current records to your sheet.
- Google sign-in is per-user and uses the Sheets API scope only.

## What is intentionally removed

- No AI/LLM/token-based features.
- No automatic job discovery, public job-source connectors, web-wide search, or scraping.
- No shared multi-user spreadsheet or server-held Google tokens.
- No obsolete AI/system workflow modules in the active web UI.

## Local run

Requirements: Node.js 20+ and pnpm.

```bash
pnpm install
pnpm --filter @direction/web dev
```

Open <http://127.0.0.1:5173>.

To enable Google Sheets connect/sync:

1. In Google Cloud, enable the Google Sheets API and create an OAuth client of type **Web application**.
2. Add `http://127.0.0.1:5173` as an authorized JavaScript origin.
3. Copy `.env.example` to `.env` and set `VITE_GOOGLE_CLIENT_ID` to the public client ID.
4. Restart the dev server, open **My Spreadsheet**, paste your spreadsheet URL/ID, authorize, review mapping, then import or sync.

Do not commit `.env`, tokens, client secrets, or credentials. Only the public OAuth client ID belongs in `VITE_GOOGLE_CLIENT_ID`.

## Validation

```bash
pnpm --filter @direction/web typecheck
pnpm --filter @direction/web build
pnpm test
```

The local loopback API and SQLite/vault packages remain available for repository tests and future work, but the current web workflow is browser-local and does not require the API for adding, tracking, exporting, or spreadsheet sync.

## Sync behavior

- Import merges spreadsheet rows into local records; it does not wipe existing local records. Duplicate matching uses normalized URL or company/title/job identity.
- Push writes the current DIRECTION records to the selected sheet after your explicit action.
- The UI does not silently overwrite external sheet edits; re-import before pushing if the sheet was edited elsewhere.
- Local cache is fallback storage only; your Google Spreadsheet remains the cloud source of record when connected.
