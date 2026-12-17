# ADR 0001: Phase 1 Foundation Stack and Boundaries

- Status: Accepted
- Date: 2026-03-17

## Context
DIRECTION requires a premium, functional, local-first foundation that can grow into a privacy-conscious job intelligence platform without claiming unsupported automation.

## Decision
- Use a pnpm monorepo with `apps/*` and `packages/*`.
- Build Phase 1 frontend with React + TypeScript + Vite + Tailwind + Zustand.
- Persist only UI state locally (localStorage) in Phase 1; defer IndexedDB/domain DB to next increments.
- Scaffold backend/local-agent/browser-extension packages now to make boundaries explicit.
- Keep README structure-first and status-truthful.

## Consequences
### Positive
- Fast local startup and static deploy path.
- Clear separation of future concerns (web/api/agent/extension/shared packages).
- No false claims about integrations or automation.

### Tradeoffs
- Phase 1 uses local sample data, not real connectors.
- No authenticated backend or durable domain DB yet.
- Some controls are functional at UI-state level but not connected to external systems.

## Follow-up
- Phase 2: connector framework + normalized storage + dedupe.
- Phase 3: evidence-based matching and resume diffing with validation.
