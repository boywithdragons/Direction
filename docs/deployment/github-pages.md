# GitHub Pages Deployment

## Scope

The workflow deploys only the static React/Vite frontend from `apps/web`.
GitHub Pages does not run the DIRECTION API, SQLite database, persistent
workers, browser extension, or local agent. The deployed frontend can show
bundled sample records but does not provide the local vault or database
workflows.

## Repository setup

1. In GitHub, open **Settings → Pages → Build and deployment**.
2. Set **Source** to **GitHub Actions**.
3. Push to `main` or run `.github/workflows/deploy-pages.yml` manually.

## Local build

```bash
pnpm install
pnpm --filter @direction/web build
```

The output is `apps/web/dist`. The workflow sets `VITE_BASE=/Direction/` for
the project site at `https://boywithdragons.github.io/Direction/`. Local
development and root-path hosting use `/`.

Never put credentials in frontend environment variables; Vite may embed them
in public assets. A remote API deployment is not configured.
