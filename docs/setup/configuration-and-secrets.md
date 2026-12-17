# Configuration and Secrets

## Local configuration

Copy `.env.example` to `.env` at the repository root when changing defaults.
The API loads that file with `dotenv`; Vite uses the repository root as its
environment directory. `.env` and local SQLite files are gitignored.

| Variable | Consumer | Default / notes |
| --- | --- | --- |
| `DIRECTION_API_PORT` | Local API | `4317`; must be an integer from 1 to 65535. |
| `DIRECTION_DB_PATH` | Local API cache | User app-data directory; `:memory:` for tests. SQLite remains required by the current vault/application API. |
| `DIRECTION_GREENHOUSE_BOARDS` | Local API | Comma-separated public Greenhouse board slugs. |
| `DIRECTION_LEVER_COMPANIES` | Local API | Comma-separated public Lever company handles. |
| `GOOGLE_SHEETS_ID` | Local API | Spreadsheet ID from the Google Sheets URL. |
| `GOOGLE_ACCESS_TOKEN` | Local API | Short-lived OAuth 2.0 bearer token; backend-only, never a `VITE_*` variable. |
| `DIRECTION_ALLOWED_ORIGINS` | Local API | Exact comma-separated `http://localhost` or `http://127.0.0.1` origins. |
| `VITE_API_BASE_URL` | Web client | `http://127.0.0.1:4317`; non-loopback hosts are rejected. |
| `VITE_BASE` | Vite | Static asset base; GitHub Pages workflow sets `/Direction/`. |

`VITE_APP_NAME` and `VITE_MODE` are template values and are not required by the
active app.

## Local vault

Pair the browser with the one-time code printed by `pnpm dev:api`, then create
a passphrase of at least 12 characters. The passphrase is not stored. A
scrypt-derived key is held in API process memory while unlocked and cleared
when locked or when the API stops. There is no passphrase recovery mechanism.
Back up the local database securely; encrypted profile data cannot be recovered
without the passphrase.

Only profile payloads are currently encrypted. Job listing data and application
metadata remain plaintext in SQLite.

## Google Sheets OAuth setup

The current Sheets adapter uses a short-lived OAuth access token on the API
process. It does not yet refresh tokens automatically, so repeat the final
token step after the token expires.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Enable **Google Sheets API** for that project.
3. Configure the OAuth consent screen. For personal use, choose **External**, add your Google account as a test user, and request only `https://www.googleapis.com/auth/spreadsheets`.
4. Create an OAuth client under **APIs & Services → Credentials**. A Desktop app client is suitable for local development.
5. Create a Google Sheet and copy the ID between `/d/` and `/edit` in its URL.
6. Obtain an OAuth access token for the Sheets scope using Google’s OAuth flow or OAuth 2.0 Playground. Do not paste the client secret or refresh token into the browser or commit either value.
7. Copy `.env.example` to `.env` and set:

   ```env
   GOOGLE_SHEETS_ID=your_spreadsheet_id
   GOOGLE_ACCESS_TOKEN=your_short_lived_access_token
   DIRECTION_GREENHOUSE_BOARDS=company-board-slug
   DIRECTION_LEVER_COMPANIES=company-handle
   ```

8. Start the API. Its startup line reports whether job sources and Sheets are configured. Search from the web app; the backend fetches public ATS feeds and appends normalized results to Sheets.

The access token must stay in the root `.env` file, which is gitignored. Never put it in `VITE_*` variables, frontend code, browser storage, logs, or GitHub Actions output. A durable deployment still needs a server-side refresh-token flow with encrypted token storage; the current local adapter does not claim to provide that.

Never put secrets in `VITE_*` variables: Vite can embed them into public client
assets. Never commit `.env`, access tokens, personal resumes, application
history, or a database file.

## Static deployment

GitHub Pages publishes only the Vite frontend. It cannot run the local API,
SQLite, or a persistent agent. The deployed page therefore does not provide
local database or vault access.
