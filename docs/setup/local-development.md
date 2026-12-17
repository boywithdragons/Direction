# Local Development

## Prerequisites
- Node.js 20+
- Corepack with pnpm 9.12.3

## Install
```bash
corepack enable
corepack prepare pnpm@9.12.3 --activate
pnpm install
```

Copy `.env.example` to `.env` at the repository root. The defaults start the
local API without external credentials; live Greenhouse/Lever search and Sheets
sync require the settings documented in `configuration-and-secrets.md`. Keep
`.env` local; do not put real secrets in `VITE_*` variables.

## Run the applications

Start the API in one terminal:
```bash
pnpm dev:api
```

The API binds to `127.0.0.1:4317`, opens its required local SQLite cache, and prints
a one-time browser pairing code. In another terminal, start the web app:

```bash
pnpm dev:web
```

Open the Vite URL (normally `http://127.0.0.1:5173`), go to **Settings**, and
enter the pairing code. On first connection, create the local vault with a
passphrase of at least 12 characters. There is no passphrase recovery path.

The API can also be started with `pnpm --filter @direction/api start`. The
SQLite cache defaults to the current user's application-data directory; see
`.env.example` for API, job-source, and Sheets settings.

## Checks

```bash
pnpm typecheck
pnpm test
pnpm build
```

Focused package checks are available:

```bash
pnpm --filter @direction/api typecheck
pnpm --filter @direction/api test
pnpm --filter @direction/database typecheck
pnpm --filter @direction/database test
pnpm --filter @direction/web typecheck
```

## Notes
- No third-party service credentials are required for current local features.
- Private profile payloads are encrypted; job listing and application metadata
 remain plaintext in SQLite.
- Do not commit `.env` files, database files, or personal data.
- The browser extension and local agent are still scaffolds.
