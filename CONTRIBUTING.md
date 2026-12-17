# Contributing to DIRECTION

## Principles
- Privacy-first: never commit secrets, personal resumes, tokens, or private application data.
- User control: no feature may auto-submit applications or send communications without explicit approval.
- Truthful status: do not mark features complete without working implementation and tests.
- Safe degradation: integration failures must not break unrelated local workflows.

## Development (Phase 1)
1. Install dependencies: `pnpm install`
2. Run web app: `pnpm dev:web`
3. Typecheck: `pnpm typecheck`
4. Build: `pnpm build`

## Pull requests
- Keep changes scoped and explain impact across UI/state/data/security.
- Add tests for behavior changes.
- Update docs and the README status matrix when capabilities change.
- Do not include real credentials or personal data in screenshots/fixtures.
