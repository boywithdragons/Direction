import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import {
  MigrationError,
  migrateDatabase,
  openDatabase,
  type Migration,
} from "../src/index";
import { coreMigration } from "../src/migrations/001_core";
import { vaultKeyMetadataMigration } from "../src/migrations/002_vault_key_metadata";

describe("SQLite database foundation", () => {
  const databases: Database.Database[] = [];

  function createDatabase(): Database.Database {
    const database = openDatabase(":memory:");
    databases.push(database);
    return database;
  }

  afterEach(() => {
    for (const database of databases.splice(0)) {
      if (database.open) database.close();
    }
  });

  it("applies core migrations once and remains idempotent", () => {
    const database = createDatabase();
    migrateDatabase(database);

    const migrations = database
      .prepare("SELECT version, name FROM schema_migrations ORDER BY version")
      .all();
    expect(migrations).toEqual([
      { version: 1, name: "core-domain" },
      { version: 2, name: "vault-key-metadata" },
    ]);
    expect(
      database
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'applications'",
        )
        .get(),
    ).toEqual({ name: "applications" });
  });

  it("enforces foreign keys, unique applications, and canonical statuses", () => {
    const database = createDatabase();
    database
      .prepare("INSERT INTO profiles (id, encrypted_payload) VALUES (?, ?)")
      .run("profile-1", Buffer.from("encrypted"));
    database
      .prepare("INSERT INTO jobs (id, title, company) VALUES (?, ?, ?)")
      .run("job-1", "Engineer", "Example Co");

    const insertApplication = database.prepare(
      "INSERT INTO applications (id, profile_id, job_id, status) VALUES (?, ?, ?, ?)",
    );
    insertApplication.run("application-1", "profile-1", "job-1", "SAVED");

    expect(() =>
      insertApplication.run(
        "application-2",
        "profile-1",
        "missing-job",
        "SAVED",
      ),
    ).toThrow();
    expect(() =>
      insertApplication.run(
        "application-3",
        "profile-1",
        "job-1",
        "NOT_A_STATUS",
      ),
    ).toThrow();
    expect(() =>
      insertApplication.run("application-4", "profile-1", "job-1", "SAVED"),
    ).toThrow();
  });

  it("rejects modified applied migrations", () => {
    const database = createDatabase();
    migrateDatabase(database);
    const modifiedMigration: Migration = {
      ...coreMigration,
      sql: `${coreMigration.sql}\n-- modified`,
    };

    expect(() => migrateDatabase(database, [modifiedMigration])).toThrow(
      MigrationError,
    );
  });

  it("rolls back a migration when its SQL fails", () => {
    const database = createDatabase();
    const brokenMigration: Migration = {
      version: 3,
      name: "broken-test-migration",
      sql: `
        CREATE TABLE should_rollback (id INTEGER PRIMARY KEY);
        INSERT INTO missing_table (id) VALUES (1);
      `,
    };

    expect(() =>
      migrateDatabase(database, [
        coreMigration,
        vaultKeyMetadataMigration,
        brokenMigration,
      ]),
    ).toThrow();
    expect(
      database
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'should_rollback'",
        )
        .get(),
    ).toBeUndefined();
    expect(
      database
        .prepare("SELECT version FROM schema_migrations WHERE version = 3")
        .get(),
    ).toBeUndefined();
  });

  it("rejects invalid busy timeout settings", () => {
    expect(() => openDatabase(":memory:", { busyTimeoutMs: 60_001 })).toThrow(
      RangeError,
    );
  });
});
