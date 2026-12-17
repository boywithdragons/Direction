# Changelog

## 0.1.0 - Phase 1 foundation (unreleased)

- Added a versioned in-process plugin host with explicit grants, validated schemas, bounded runs, sanitized health, and focused unit tests.
- Added shared plugin manifest/health contracts and documented the local-first implementation order and sandbox limitations.
- Added a local SQLite connection, checksummed transactional migrations, and passphrase-derived AES-256-GCM encryption for profile payloads.
- Added a loopback-only API with browser pairing, expiring sessions, origin/host checks, unlock throttling, manual job persistence, and limited application status transitions.
- Connected web Settings and job workspace flows to local profiles, jobs, applications, archive/restore, and the encrypted vault.
- Added focused API integration and database/vault tests; job and application metadata remains plaintext and no whole-database encryption is provided.
- CI now runs workspace type-checks and the configured tests in addition to the web build.
- Created monorepo structure for web/api/local-agent/browser-extension/packages/docs.
- Added folder-structure-first README with truthful status matrix.
- Added Phase 1 Vite React TypeScript web shell with Obsidian-inspired 3-panel layout.
- Added local sample data, vault grouping scaffold, and persisted UI state.
- Added initial docs (architecture, ADR, setup, deployment, limitations).
