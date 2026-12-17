# SQLite Data Foundation

`@direction/database` provides local SQLite access, two checksummed migrations,
and profile-payload encryption. `apps/api` opens and uses the database for
profiles, manually entered jobs, and application records.

## What exists

- `openDatabase(filename)` enables foreign-key enforcement, a bounded busy
  timeout, and WAL for file-backed databases.
- `migrateDatabase(database)` validates contiguous versions, stores migration
  names and SHA-256 checksums, rejects changed or unknown history, and applies
  each migration transactionally.
- `001_core.ts` defines profiles, resume-version and verified-fact storage
  foundations, jobs/sources/requirements, applications, saved answers,
  approvals, and application events.
- `002_vault_key_metadata.ts` stores a salt and encrypted verifier for vault
  passphrase validation.
- `LocalVault` derives an AES-256 key with scrypt and encrypts/decrypts payloads
  with AES-256-GCM and context-bound additional authenticated data.
- The API currently encrypts profile payloads. Manual job and application
  workflows use the same schema but their job and relationship/status metadata
  is stored in plaintext.

The other encrypted BLOB columns in the initial schema are reserved for future
encrypted content. They are not currently written by active features. The
database is **not encrypted as a whole**. File permissions and OS account
security remain important; Windows uses inherited filesystem ACLs.

## Development

From the repository root:

```bash
pnpm --filter @direction/database typecheck
pnpm --filter @direction/database test
```

Tests use in-memory SQLite databases. The API default file location is the
current user's application-data directory, overridable with
`DIRECTION_DB_PATH`.

## Migration rules

1. Assign migrations positive, contiguous integer versions starting at 1.
2. Never edit a migration after it has been applied; add a forward migration.
3. Keep migration idempotency in the runner, not individual migration SQL.
4. Treat an unknown version, changed checksum/name, or non-contiguous history as
   an explicit startup error. Resolve the history deliberately rather than
   deleting the ledger or editing existing data.

Backups, retention, whole-database encryption, passphrase recovery, and
automated schema rollback are not implemented.
