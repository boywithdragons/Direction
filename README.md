# DIRECTION

DIRECTION is a React/TypeScript job tracker in `apps/web`. It uses a fixed spreadsheet, `1M3pYhe5A0YppsVXLDNj-SJDatSnniTXz5VUlEOjtStk`. The case-sensitive accounts map to `boywithdragons → Sheet1`, `missdragon → Sheet2`, and `NuLl → Sheet3`. The workspace is gated by a server validated login. Google OAuth and manual spreadsheet linking have been removed.

## Setup

1. Give the Apps Script deployer edit access to the fixed spreadsheet. The existing `Sheet1` is used for `boywithdragons`. On the first successful login, the script creates `Sheet2` and `Sheet3` if missing, with the 15 tracker headers. Existing tabs and data are left untouched.
2. Copy `apps-script/Code.gs` into a Google Apps Script project. In Project Settings > Script properties, set `PASSWORD_BOYWITHDRAGONS` and `PASSWORD_MISSDRAGON` to the supplied passwords. `NuLl` has an empty password. To require a password for that account later, set `requirePassword: true`, add `property: 'PASSWORD_NULL'`, and set that property.
3. Deploy as a Web App, executing as the owner, accessible to Anyone. The endpoint validates credentials and the user-to-tab mapping on every action. It issues a six-hour in-memory session token and limits failed login attempts per username. Because `NuLl` has an empty password by request, anyone who knows that username and endpoint can access its tab.
4. Copy `.env.example` to the repository root as `.env` and set `VITE_SHEETS_PROXY_URL` to the deployed `/exec` URL. Vite loads environment variables from the repository root. The URL is public configuration, not a secret.
5. Run `pnpm install` and `pnpm --filter @direction/web dev`. Build with `pnpm build`.

The SPA holds the session token only in memory, so a reload requires login. Sheet writes go through the Apps Script endpoint. The first 15 tracker columns stay in their original order; additional existing columns travel with their row when records are inserted or reordered. DIRECTION stores rich job details in a tagged payload inside `Column 1` while preserving any existing text there. Writes include the last read revision and fail if the sheet changed in the meantime. JSON and CSV backup/export, deterministic extraction, charts, and the three-panel workspace remain available.

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @direction/web test:e2e
```

Playwright tests use a mocked proxy. On a machine without Playwright Chromium, set `DIRECTION_PLAYWRIGHT_CHROME` to a local Chrome executable before running them. Test the deployed endpoint with a real login and read/write round trip before relying on it; automated tests cannot validate Google deployment permissions or cross-origin behavior for your deployment.
