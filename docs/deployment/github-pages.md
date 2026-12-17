# GitHub Pages Deployment (Phase 1)

## Target
Deploy `apps/web` as a static site from GitHub Actions.

## Repo settings (required once)
1. Push the repository to GitHub.
2. In GitHub: **Settings → Pages → Build and deployment → Source = GitHub Actions**.
3. The workflow `.github/workflows/deploy-pages.yml` will build and deploy on pushes to `main`.

## Build (local)
```bash
pnpm install
pnpm --filter @direction/web build
```

## Output
- `apps/web/dist`

## Important base path
- For GitHub Pages project site (`https://<user>.github.io/Direction/`), build with `VITE_BASE=/Direction/`.
- The included deploy workflow already sets `VITE_BASE: /Direction/`.
- For local dev or a custom domain root site, default base `/` is fine.

## Notes
- Phase 1 uses local sample data and browser-local UI state only.
- Do not store secrets in frontend environment variables. Public frontend config must be non-sensitive.
- Backend/integration deployment is out of scope for Phase 1 (API/local-agent/extension are scaffolds).
