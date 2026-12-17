# Architecture Overview

## Current runtime boundaries

- `apps/web`: React interface. The local API client uses a browser-session token
  and validates responses against shared contracts.
- `apps/api`: loopback-only Node HTTP service. It owns pairing, vault lifecycle,
  SQLite access, manual job records, and limited application status transitions.
- `packages/database`: SQLite connection, checksummed transactional migrations,
  and passphrase-derived authenticated encryption for profile payloads.
- `packages/plugin-runtime`: generic in-process plugin host foundation. It is
  not yet connected to the active application workflows and is not a sandbox.
- `packages/schemas` and `packages/shared-types`: shared runtime validation and
  TypeScript contracts.
- `apps/local-agent` and `apps/browser-extension`: placeholders; neither is
  part of the active runtime.

## Local data flow

```mermaid
flowchart LR
    User --> Web["React web app"]
    Web -->|loopback HTTP + paired session| API["Node API on 127.0.0.1"]
    API -->|queries and transactions| SQLite["Local SQLite database"]
    API -->|AES-256-GCM encrypted profile payload| Vault["Encrypted profile row"]
    Web -->|UI preferences only| Browser["Browser localStorage"]
    API -. future adapters .-> Plugins["Plugin runtime"]
```

The API binds only to `127.0.0.1`. Pairing uses a one-time code printed by the
API process; the browser keeps a short-lived bearer token in `sessionStorage`.
The token is not persisted across browser sessions. A passphrase-derived key
remains in API process memory while the vault is unlocked and is cleared on
lock or shutdown.

Profile payloads are currently encrypted. Job listings, source links,
application statuses, and timestamps remain plaintext in SQLite. There is no
account service, cloud sync, production hosting for the API, or automated
application submission.

## Product constraints

- Never send communications or submit applications without explicit user
  approval. The current API rejects transitions to submitted states.
- Keep personal data and credentials out of fixtures and version control.
- Treat job-source content as untrusted; connectors have not been implemented.
- Label unimplemented AI, integration, and automation features as planned.
