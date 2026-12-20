# Architecture Overview

## Current runtime boundaries

- `apps/web`: the active React interface. It stores records in IndexedDB with a
  localStorage fallback and performs deterministic URL/metadata processing in
  the browser.
- `apps/api`, `packages/database`, `packages/plugin-runtime`, `packages/schemas`,
  and `packages/shared-types`: retained repository foundations; they are not
  required for the browser-local tracker workflow.

## Local data flow

```mermaid
flowchart LR
    User --> Web["React web app"]
    Web -->|records and UI state| Browser["IndexedDB / localStorage"]
    Web -->|optional explicit OAuth calls| Sheets["Google Sheets"]
```

The active product has no required server or account service. Google access is
optional and is only used after the user explicitly connects a spreadsheet.
There is no automated application submission.

## Product constraints

- Never send communications or submit applications without explicit user
  approval. The current API rejects transitions to submitted states.
- Keep personal data and credentials out of fixtures and version control.
- Treat job-source content as untrusted; connectors have not been implemented.
- Do not add AI, web-wide discovery, scraping, or automated submission features.
