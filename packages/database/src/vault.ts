import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import Database from "better-sqlite3";

const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;
const ENVELOPE_PREFIX = Buffer.from([0x44, 0x52, 0x01]);
const VAULT_CHECK = Buffer.from("direction-local-vault-check-v1", "utf8");
const VAULT_CHECK_AAD = Buffer.from("direction:vault-key-check:v1", "utf8");
const SCRYPT_LABEL = "scrypt-32768-8-1";

interface VaultMetadata {
  readonly salt: Buffer;
  readonly verifier_envelope: Buffer;
}

export type VaultErrorCode =
  | "vault-already-configured"
  | "vault-not-configured"
  | "invalid-passphrase"
  | "vault-locked"
  | "invalid-ciphertext";

export class VaultError extends Error {
  constructor(
    readonly code: VaultErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "VaultError";
  }
}

export function validatePassphrase(passphrase: string): void {
  if (
    passphrase.length < 12 ||
    passphrase.length > 1024 ||
    passphrase.trim().length === 0
  ) {
    throw new RangeError(
      "Passphrase must contain 12 to 1024 characters and cannot be blank",
    );
  }
}

function deriveKey(passphrase: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      passphrase,
      salt,
      KEY_LENGTH,
      {
        N: 32_768,
        r: 8,
        p: 1,
        maxmem: SCRYPT_MAX_MEMORY,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(derivedKey);
      },
    );
  });
}

function encryptWithKey(
  key: Buffer,
  plaintext: Buffer,
  additionalData: Buffer,
): Buffer {
  const nonce = randomBytes(NONCE_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(additionalData);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([ENVELOPE_PREFIX, nonce, tag, ciphertext]);
}

function decryptWithKey(
  key: Buffer,
  envelope: Buffer,
  additionalData: Buffer,
): Buffer {
  const minimumLength =
    ENVELOPE_PREFIX.length + NONCE_LENGTH + TAG_LENGTH;
  if (
    envelope.length < minimumLength ||
    !envelope.subarray(0, ENVELOPE_PREFIX.length).equals(ENVELOPE_PREFIX)
  ) {
    throw new VaultError("invalid-ciphertext", "Encrypted data is invalid");
  }

  const nonceStart = ENVELOPE_PREFIX.length;
  const tagStart = nonceStart + NONCE_LENGTH;
  const ciphertextStart = tagStart + TAG_LENGTH;
  const nonce = envelope.subarray(nonceStart, tagStart);
  const tag = envelope.subarray(tagStart, ciphertextStart);
  const ciphertext = envelope.subarray(ciphertextStart);

  try {
    const decipher = createDecipheriv("aes-256-gcm", key, nonce);
    decipher.setAAD(additionalData);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new VaultError("invalid-ciphertext", "Encrypted data is invalid");
  }
}

export class LocalVault {
  private constructor(private key: Buffer) {}

  static async configure(
    database: Database.Database,
    passphrase: string,
  ): Promise<LocalVault> {
    validatePassphrase(passphrase);
    const existing = database
      .prepare("SELECT singleton FROM vault_key_metadata WHERE singleton = 1")
      .get();
    if (existing) {
      throw new VaultError(
        "vault-already-configured",
        "The local vault is already configured",
      );
    }

    const salt = randomBytes(SALT_LENGTH);
    const key = await deriveKey(passphrase, salt);
    const verifierEnvelope = encryptWithKey(key, VAULT_CHECK, VAULT_CHECK_AAD);
    const insertMetadata = database.transaction(() => {
      database
        .prepare(
          "INSERT INTO vault_key_metadata (singleton, kdf, salt, verifier_envelope) VALUES (1, ?, ?, ?)",
        )
        .run(SCRYPT_LABEL, salt, verifierEnvelope);
    });

    try {
      insertMetadata();
      return new LocalVault(key);
    } catch (error) {
      key.fill(0);
      if (
        error instanceof Error &&
        "code" in error &&
        error.code === "SQLITE_CONSTRAINT_PRIMARYKEY"
      ) {
        throw new VaultError(
          "vault-already-configured",
          "The local vault is already configured",
        );
      }
      throw error;
    }
  }

  static async unlock(
    database: Database.Database,
    passphrase: string,
  ): Promise<LocalVault> {
    validatePassphrase(passphrase);
    const metadata = database
      .prepare(
        "SELECT salt, verifier_envelope FROM vault_key_metadata WHERE singleton = 1",
      )
      .get() as VaultMetadata | undefined;
    if (!metadata) {
      throw new VaultError(
        "vault-not-configured",
        "The local vault has not been configured",
      );
    }
    if (metadata.salt.length !== SALT_LENGTH) {
      throw new VaultError("invalid-ciphertext", "Vault metadata is invalid");
    }

    const key = await deriveKey(passphrase, metadata.salt);
    try {
      const check = decryptWithKey(
        key,
        metadata.verifier_envelope,
        VAULT_CHECK_AAD,
      );
      if (
        check.length !== VAULT_CHECK.length ||
        !timingSafeEqual(check, VAULT_CHECK)
      ) {
        throw new VaultError(
          "invalid-passphrase",
          "The passphrase could not unlock the local vault",
        );
      }
      return new LocalVault(key);
    } catch (error) {
      key.fill(0);
      if (error instanceof VaultError) {
        if (error.code === "invalid-ciphertext") {
          throw new VaultError(
            "invalid-passphrase",
            "The passphrase could not unlock the local vault",
          );
        }
        throw error;
      }
      throw error;
    }
  }

  encrypt(plaintext: Buffer, context: string): Buffer {
    return encryptWithKey(this.requireKey(), plaintext, Buffer.from(context));
  }

  decrypt(envelope: Buffer, context: string): Buffer {
    return decryptWithKey(this.requireKey(), envelope, Buffer.from(context));
  }

  lock(): void {
    this.key.fill(0);
    this.key = Buffer.alloc(0);
  }

  private requireKey(): Buffer {
    if (this.key.length !== KEY_LENGTH) {
      throw new VaultError("vault-locked", "The local vault is locked");
    }
    return this.key;
  }
}
