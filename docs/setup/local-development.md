# Local Development

Requirements: Node.js 20+ and pnpm 9.12.3.

```bash
pnpm install
```

Copy `.env.example` to `.env` at the repository root and set `VITE_SHEETS_PROXY_URL` to the deployed Apps Script `/exec` URL. Configure the script properties and tabs as described in `configuration-and-secrets.md`.

```bash
pnpm --filter @direction/web dev
```

Open `http://127.0.0.1:5173`. Sign in with one of the three exact usernames. The local API is a separate foundation and is not needed for this web app.

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm --filter @direction/web test:e2e
```

Playwright tests use a mocked proxy. If Playwright's Chromium is unavailable, install it with `pnpm --filter @direction/web exec playwright install chromium`, or set `DIRECTION_PLAYWRIGHT_CHROME` to a local Chrome executable.
