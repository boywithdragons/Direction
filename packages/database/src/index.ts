import { createHash } from "node:crypto";
import Database from "better-sqlite3";
import { coreMigration } from "./migrations/001_core";
import { vaultKeyMetadataMigration } from "./migrations/002_vault_key_metadata";
export { LocalVault, VaultError, validatePassphrase } from "./vault";
export type { VaultErrorCode } from "./vault";

export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

export interface OpenDatabaseOptions {
  readonly busyTimeoutMs?: number;
}

interface AppliedMigration {
  readonly version: number;
  readonly name: string;
  readonly checksum: string;
}

const migrations: readonly Migration[] = [coreMigration, vaultKeyMetadataMigration];
const DEFAULT_BUSY_TIMEOUT_MS = 5_000;
const MAX_BUSY_TIMEOUT_MS = 60_000;

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MigrationError";
  }
}

function checksum(sql: string): string {
  const normalizedSql = sql.replace(/\r\n/g, "\n").trim();
  return createHash("sha256").update(normalizedSql, "utf8").digest("hex");
}

function validateMigrationOrder(entries: readonly Migration[]): void {
  const sorted = [...entries].sort(
    (left, right) => left.version - right.version,
  );
  sorted.forEach((migration, index) => {
    if (
      !Number.isInteger(migration.version) ||
      migration.version !== index + 1 ||
      migration.name.trim().length === 0 ||
      migration.sql.trim().length === 0
    ) {
      throw new MigrationError(
        "Migrations must have non-empty names and SQL and use contiguous versions starting at 1",
      );
    }
  });
  if (
    new Set(sorted.map((migration) => migration.version)).size !== sorted.length
  ) {
    throw new MigrationError("Migration versions must be unique");
  }
}

export function migrateDatabase(
  database: Database.Database,
  entries: readonly Migration[] = migrations,
): void {
  validateMigrationOrder(entries);
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY CHECK (version > 0),
      name TEXT NOT NULL,
      checksum TEXT NOT NULL CHECK (length(checksum) = 64),
      applied_at TEXT NOT NULL
    )
  `);

  const orderedMigrations = [...entries].sort(
    (left, right) => left.version - right.version,
  );
  const appliedRows = database
    .prepare(
      "SELECT version, name, checksum FROM schema_migrations ORDER BY version",
    )
    .all() as AppliedMigration[];
  appliedRows.forEach((applied, index) => {
    if (applied.version !== index + 1) {
      throw new MigrationError("Applied migration history is not contiguous");
    }
  });
  const migrationsByVersion = new Map(
    orderedMigrations.map((migration) => [migration.version, migration]),
  );

  for (const applied of appliedRows) {
    const migration = migrationsByVersion.get(applied.version);
    if (!migration) {
      throw new MigrationError(
        `Database contains migration ${applied.version} which is not present in this build`,
      );
    }
    if (
      applied.name !== migration.name ||
      applied.checksum !== checksum(migration.sql)
    ) {
      throw new MigrationError(
        `Applied migration ${applied.version} differs from the checked-in migration`,
      );
    }
  }

  const insertMigration = database.prepare(
    "INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)",
  );
  const applyMigration = database.transaction((migration: Migration) => {
    database.exec(migration.sql);
    insertMigration.run(
      migration.version,
      migration.name,
      checksum(migration.sql),
      new Date().toISOString(),
    );
  });

  const appliedVersions = new Set(appliedRows.map((row) => row.version));
  for (const migration of orderedMigrations) {
    if (!appliedVersions.has(migration.version)) applyMigration(migration);
  }
}

export function openDatabase(
  filename: string,
  options: OpenDatabaseOptions = {},
): Database.Database {
  if (filename.trim().length === 0) {
    throw new TypeError("Database filename must not be empty");
  }

  const busyTimeoutMs = options.busyTimeoutMs ?? DEFAULT_BUSY_TIMEOUT_MS;
  if (
    !Number.isInteger(busyTimeoutMs) ||
    busyTimeoutMs < 0 ||
    busyTimeoutMs > MAX_BUSY_TIMEOUT_MS
  ) {
    throw new RangeError(
      `Database busy timeout must be between 0 and ${MAX_BUSY_TIMEOUT_MS} ms`,
    );
  }

  const database = new Database(filename);
  try {
    database.pragma("foreign_keys = ON");
    database.pragma(`busy_timeout = ${busyTimeoutMs}`);
    if (filename !== ":memory:") database.pragma("journal_mode = WAL");
    migrateDatabase(database);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
