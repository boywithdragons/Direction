# Architecture Overview (Phase 1)

## Scope
Phase 1 delivers a functional local frontend shell for DIRECTION with a premium 3-panel workspace and persistent UI state. It intentionally does **not** implement external integrations or automated submissions.

## Runtime boundaries
- `apps/web`: user interface, local view state, local sample data rendering.
- `apps/api` (scaffold): future authenticated/private operations boundary.
- `apps/local-agent` (scaffold): future local-only automation companion for permitted flows.
- `apps/browser-extension` (scaffold): future user-controlled form assist on supported sites.
- `packages/*`: shared contracts/schemas/database abstractions to prevent cross-layer drift.

## Phase 1 data flow
1. User interacts with React components.
2. UI state updates in Zustand store.
3. Persisted UI subset is saved to browser localStorage.
4. Job/vault content is rendered from local sample data.

## Key constraints carried forward
- No auto-submit / no auto-send without explicit approval.
- No secrets or private personal data in git.
- External platform limitations must be explicit (no fake "universal automation").
- Every feature must have a real function or be marked non-implemented.

## Next architecture increments
- Add Dexie/IndexedDB for drafts/cached jobs.
- Add backend API for auth + secure integration token handling.
- Add normalized persistent schema and migration system.
- Add job connector framework with per-source capability flags and compliance controls.
