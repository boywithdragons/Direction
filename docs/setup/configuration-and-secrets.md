# Configuration and Secrets

## Local configuration

Copy `.env.example` to `.env` at the repository root when changing defaults.
The API loads that file with `dotenv`; Vite uses the repository root as its
environment directory. `.env` and local SQLite files are gitignored.

| Variable | Consumer | Default / notes |
| --- | --- | --- |
| `DIRECTION_API_PORT` | Local API | `4317`; must be an integer from 1 to 65535. |
| `DIRECTION_DB_PATH` | Local API | User app-data directory; `:memory:` for tests. Custom paths are user-managed. |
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

## Future integrations

Google OAuth/Gmail/Sheets, Telegram, Ollama, and hosted AI variables are
placeholders. No current code reads those credentials or performs those
integrations. Do not generate or configure credentials until an implementation
is available and documents its scopes, storage, and consent behavior.

Never put secrets in `VITE_*` variables: Vite can embed them into public client
assets. Never commit `.env`, access tokens, personal resumes, application
history, or a database file.

## Static deployment

GitHub Pages publishes only the Vite frontend. It cannot run the local API,
SQLite, or a persistent agent. The deployed page therefore does not provide
local database or vault access.
