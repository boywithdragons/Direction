# Local Development (Phase 1)

## Prerequisites
- Node.js 20+
- pnpm 9+

## Install
```bash
pnpm install
```

## Run the web app
```bash
pnpm dev:web
```
Open the Vite URL shown in the terminal.

## Checks
```bash
pnpm typecheck
pnpm build
```

## Notes
- Phase 1 has no required secrets.
- Do not commit `.env` files or personal data.
- `apps/api`, `apps/local-agent`, and `apps/browser-extension` are scaffolds in this phase.
