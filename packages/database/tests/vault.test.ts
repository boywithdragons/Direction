import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "../src/index";
import { LocalVault, VaultError } from "../src/vault";

describe("LocalVault", () => {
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

  it("encrypts with authenticated context and can unlock after restart", async () => {
    const database = createDatabase();
    const vault = await LocalVault.configure(
      database,
      "correct horse battery staple",
    );
    const plaintext = Buffer.from("private profile data");
    const encrypted = vault.encrypt(plaintext, "profile:profile-1:payload");

    expect(encrypted.includes(plaintext)).toBe(false);
    expect(vault.decrypt(encrypted, "profile:profile-1:payload")).toEqual(
      plaintext,
    );
    expect(() =>
      vault.decrypt(encrypted, "profile:profile-2:payload"),
    ).toThrow(VaultError);

    vault.lock();
    expect(() =>
      vault.decrypt(encrypted, "profile:profile-1:payload"),
    ).toThrowError(expect.objectContaining({ code: "vault-locked" }));

    const unlocked = await LocalVault.unlock(
      database,
      "correct horse battery staple",
    );
    expect(unlocked.decrypt(encrypted, "profile:profile-1:payload")).toEqual(
      plaintext,
    );
    unlocked.lock();
  });

  it("rejects a wrong passphrase and duplicate vault setup", async () => {
    const database = createDatabase();
    const vault = await LocalVault.configure(database, "correct horse battery staple");
    vault.lock();

    await expect(
      LocalVault.unlock(database, "incorrect but valid passphrase"),
    ).rejects.toMatchObject({ code: "invalid-passphrase" });
    await expect(
      LocalVault.configure(database, "another correct passphrase"),
    ).rejects.toMatchObject({ code: "vault-already-configured" });
  });

  it("requires a sufficiently long passphrase", async () => {
    await expect(
      LocalVault.configure(createDatabase(), "too-short"),
    ).rejects.toThrow(RangeError);
  });
});
