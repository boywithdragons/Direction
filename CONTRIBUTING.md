# Contributing to DIRECTION

## Principles

- Privacy-first: never commit secrets, personal resumes, tokens, or private application data.
- User control: no feature may auto-submit applications or send communications without explicit approval.
- Truthful status: do not mark features complete without working implementation and tests.
- Safe degradation: integration failures must not break unrelated local workflows.

## Development

1. Install dependencies: `pnpm install`
2. Run the local API: `pnpm dev:api`
3. In a second terminal, run the web app: `pnpm dev:web`
4. Run automated tests: `pnpm test`
5. Typecheck: `pnpm typecheck`
6. Build: `pnpm build`

The active automated suites cover the browser-local web workflow and shared
foundations. Google Sheets requires explicit user authorization. Do not use
real personal data for test runs.

## Pull requests

- Keep changes scoped and explain impact across UI/state/data/security.
- Add tests for behavior changes.
- Update docs and the README status matrix when capabilities change.
- Do not include real credentials or personal data in screenshots/fixtures.
