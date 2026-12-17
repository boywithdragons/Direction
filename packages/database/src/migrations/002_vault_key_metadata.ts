export const vaultKeyMetadataMigration = {
  version: 2,
  name: "vault-key-metadata",
  sql: `
    CREATE TABLE vault_key_metadata (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      kdf TEXT NOT NULL CHECK (kdf = 'scrypt-32768-8-1'),
      salt BLOB NOT NULL CHECK (length(salt) = 16),
      verifier_envelope BLOB NOT NULL CHECK (length(verifier_envelope) >= 31),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
  `,
} as const;
