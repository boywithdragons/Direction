import {
  createHash,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import {
  createApplicationSchema,
  jobInputSchema,
  profileInputSchema,
  updateApplicationStatusSchema,
  type ApplicationStatus,
  type JobInput,
} from "@direction/schemas";
import {
  LocalVault,
  VaultError,
  openDatabase,
} from "@direction/database";
import type { z } from "zod";
import { searchConfiguredSources } from "./jobSources";
import { appendJobsToGoogleSheets } from "./sheets";
import { googleConfiguration } from "./googleAuth";

const BODY_LIMIT_BYTES = 1_048_576;
const PAIR_CODE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 5;
const MANUAL_SOURCE_ID = "manual-entry";
const MANUAL_PLUGIN_ID = "manual-entry";
const PRIVATE_PROFILE_CONTEXT = (profileId: string) =>
  `profile:${profileId}:payload`;
const SAFE_APPLICATION_TRANSITIONS: Readonly<
  Partial<Record<ApplicationStatus, readonly ApplicationStatus[]>>
> = {
  DISCOVERED: ["SAVED", "CANCELLED", "REJECTED_BY_USER"],
  SAVED: ["DISCOVERED", "CANCELLED", "REJECTED_BY_USER"],
};

type DatabaseHandle = ReturnType<typeof openDatabase>;
type JsonRecord = Record<string, unknown>;

export interface ApiServerOptions {
  readonly database: DatabaseHandle;
  readonly allowedOrigins?: readonly string[];
  readonly pairingCode?: string;
  readonly now?: () => number;
}

export interface ApiServerHandle {
  readonly server: Server;
  readonly pairingCode: string;
  close(): Promise<void>;
}

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readValidated<T>(
  schema: z.ZodType<T>,
  value: unknown,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(
      400,
      "invalid_request",
      "Request body does not match the endpoint contract",
      parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return parsed.data;
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: JsonRecord,
): void {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.end(JSON.stringify(body));
}

function readJson(request: IncomingMessage): Promise<unknown> {
  const contentType = request.headers["content-type"]
    ?.split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    throw new ApiError(
      415,
      "unsupported_media_type",
      "Content-Type must be application/json",
    );
  }

  const contentLength = Number(request.headers["content-length"] ?? 0);
  if (Number.isFinite(contentLength) && contentLength > BODY_LIMIT_BYTES) {
    request.resume();
    throw new ApiError(413, "body_too_large", "Request body is too large");
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let settled = false;
    request.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > BODY_LIMIT_BYTES) {
        settled = true;
        request.resume();
        reject(
          new ApiError(413, "body_too_large", "Request body is too large"),
        );
        return;
      }
      chunks.push(buffer);
    });
    request.on("end", () => {
      if (settled) return;
      const body = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(JSON.parse(body) as unknown);
      } catch {
        reject(new ApiError(400, "invalid_json", "Request body is not valid JSON"));
      }
    });
    request.on("error", (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    });
  });
}

function assertLoopbackHost(request: IncomingMessage): void {
  const host = request.headers.host?.toLowerCase();
  if (!host || !/^(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(host)) {
    throw new ApiError(403, "host_not_allowed", "Request host is not allowed");
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function isSqliteConstraint(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    error.code.startsWith("SQLITE_CONSTRAINT")
  );
}

function normalizeJob(input: JobInput): {
  readonly canonicalUrl: string;
  readonly collectedAt: string;
} {
  const sourceUrl = new URL(input.sourceUrl);
  sourceUrl.hash = "";
  return {
    canonicalUrl: sourceUrl.toString(),
    collectedAt: new Date().toISOString(),
  };
}

export function createApiServer(options: ApiServerOptions): ApiServerHandle {
  const now = options.now ?? Date.now;
  const allowedOrigins = new Set(
    options.allowedOrigins ?? [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ],
  );
  for (const origin of allowedOrigins) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new TypeError(`Invalid API origin: ${origin}`);
    }
    if (
      parsedOrigin.origin !== origin ||
      !["http:", "https:"].includes(parsedOrigin.protocol) ||
      !["localhost", "127.0.0.1"].includes(parsedOrigin.hostname)
    ) {
      throw new TypeError(
        "Allowed API origins must be exact localhost or 127.0.0.1 origins",
      );
    }
  }

  const pairingCode = options.pairingCode ?? randomInt(10_000_000, 100_000_000).toString();
  if (!/^\d{8}$/.test(pairingCode)) {
    throw new TypeError("Pairing code must contain exactly 8 digits");
  }
  const pairCodeExpiresAt = now() + PAIR_CODE_TTL_MS;
  const sessions = new Map<string, number>();
  const attempts: number[] = [];
  const vaultUnlockAttempts: number[] = [];
  let pairCodeUsed = false;
  let vault: LocalVault | undefined;

  const requireOrigin = (request: IncomingMessage): string => {
    const origin = request.headers.origin;
    if (!origin || !allowedOrigins.has(origin)) {
      throw new ApiError(403, "origin_not_allowed", "Request origin is not allowed");
    }
    return origin;
  };

  const authenticate = (request: IncomingMessage): string => {
    const authorization = request.headers.authorization;
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
    if (!token) {
      throw new ApiError(401, "unauthorized", "A valid bearer token is required");
    }
    const tokenHash = hashToken(token);
    const expiresAt = sessions.get(tokenHash);
    if (!expiresAt || expiresAt <= now()) {
      sessions.delete(tokenHash);
      throw new ApiError(401, "unauthorized", "A valid bearer token is required");
    }
    return tokenHash;
  };

  const requireVault = (): LocalVault => {
    if (!vault) {
      throw new ApiError(423, "vault_locked", "Unlock the local vault first");
    }
    return vault;
  };

  const handlePair = async (
    request: IncomingMessage,
    response: ServerResponse,
  ) => {
    const timestamp = now();
    while (attempts.length > 0 && attempts[0] <= timestamp - RATE_WINDOW_MS) {
      attempts.shift();
    }
    if (attempts.length >= RATE_LIMIT) {
      throw new ApiError(
        429,
        "pairing_rate_limited",
        "Too many pairing attempts; try again later",
      );
    }
    attempts.push(timestamp);

    if (pairCodeUsed || timestamp > pairCodeExpiresAt) {
      throw new ApiError(410, "pairing_expired", "The pairing code is no longer valid");
    }
    const body = await readJson(request);
    if (!isRecord(body) || typeof body.code !== "string") {
      throw new ApiError(400, "invalid_request", "A pairing code is required");
    }
    const provided = Buffer.from(body.code, "utf8");
    const expected = Buffer.from(pairingCode, "utf8");
    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      throw new ApiError(401, "invalid_pairing_code", "Pairing code is invalid");
    }

    pairCodeUsed = true;
    const token = randomBytes(32).toString("base64url");
    const expiresAt = now() + SESSION_TTL_MS;
    sessions.set(hashToken(token), expiresAt);
    sendJson(response, 200, { token, expiresAt: new Date(expiresAt).toISOString() });
  };

  const handleRequest = async (
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> => {
    try {
      assertLoopbackHost(request);
      const originHeader = request.headers.origin;
      if (originHeader) {
        const origin = requireOrigin(request);
        response.setHeader("Access-Control-Allow-Origin", origin);
        response.setHeader("Vary", "Origin");
      }

      if (request.method === "OPTIONS") {
        const origin = requireOrigin(request);
        const requestedMethod = request.headers["access-control-request-method"];
        if (
          requestedMethod &&
          !["GET", "POST", "PATCH"].includes(requestedMethod)
        ) {
          throw new ApiError(405, "method_not_allowed", "Request method is not allowed");
        }
        response.setHeader("Access-Control-Allow-Origin", origin);
        response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
        response.setHeader(
          "Access-Control-Allow-Headers",
          "Authorization, Content-Type",
        );
        response.setHeader("Access-Control-Max-Age", "300");
        response.setHeader("Vary", "Origin");
        response.statusCode = 204;
        response.end();
        return;
      }

      const requestUrl = new URL(request.url ?? "/", "http://127.0.0.1");
      const path = requestUrl.pathname;
      const method = request.method ?? "GET";

      if (method === "GET" && path === "/health") {
        sendJson(response, 200, {
          ok: true,
          service: "direction-api",
          mode: "local",
          timestamp: new Date(now()).toISOString(),
        });
        return;
      }
      if (method === "GET" && path === "/health/integrations") {
        sendJson(response, 200, {
          ok: true,
          jobSources: {
            greenhouse: Boolean(process.env.DIRECTION_GREENHOUSE_BOARDS),
            lever: Boolean(process.env.DIRECTION_LEVER_COMPANIES),
          },
          googleSheets: googleConfiguration(),
          telegram: { configured: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_ALLOWED_CHAT_ID) },
          openai: { configured: Boolean(process.env.OPENAI_API_KEY) },
        });
        return;
      }
      if (!originHeader) {
        throw new ApiError(403, "origin_required", "An approved browser origin is required");
      }
      if (method === "POST" && path === "/v1/pair") {
        await handlePair(request, response);
        return;
      }

      const sessionTokenHash = authenticate(request);
      if (method === "POST" && path === "/v1/session/revoke") {
        sessions.delete(sessionTokenHash);
        sendJson(response, 200, { revoked: true });
        return;
      }

      if (method === "GET" && path === "/v1/vault/status") {
        const configured = Boolean(
          options.database
            .prepare("SELECT singleton FROM vault_key_metadata WHERE singleton = 1")
            .get(),
        );
        sendJson(response, 200, { configured, unlocked: Boolean(vault) });
        return;
      }

      if (method === "POST" && path === "/v1/vault/setup") {
        const body = await readJson(request);
        const passphrase =
          isRecord(body) && typeof body.passphrase === "string"
            ? body.passphrase
            : undefined;
        if (passphrase === undefined) {
          throw new ApiError(400, "invalid_request", "A passphrase is required");
        }
        try {
          vault = await LocalVault.configure(options.database, passphrase);
        } catch (error) {
          if (error instanceof RangeError) {
            throw new ApiError(400, "invalid_passphrase", error.message);
          }
          if (error instanceof VaultError) {
            throw new ApiError(409, error.code, error.message);
          }
          throw error;
        }
        sendJson(response, 201, { configured: true, unlocked: true });
        return;
      }

      if (method === "POST" && path === "/v1/vault/unlock") {
        const body = await readJson(request);
        const passphrase =
          isRecord(body) && typeof body.passphrase === "string"
            ? body.passphrase
            : undefined;
        if (passphrase === undefined) {
          throw new ApiError(400, "invalid_request", "A passphrase is required");
        }
        const timestamp = now();
        while (
          vaultUnlockAttempts.length > 0 &&
          vaultUnlockAttempts[0] <= timestamp - RATE_WINDOW_MS
        ) {
          vaultUnlockAttempts.shift();
        }
        if (vaultUnlockAttempts.length >= RATE_LIMIT) {
          throw new ApiError(
            429,
            "vault_unlock_rate_limited",
            "Too many vault unlock attempts; try again later",
          );
        }
        vaultUnlockAttempts.push(timestamp);
        try {
          const unlockedVault = await LocalVault.unlock(
            options.database,
            passphrase,
          );
          vault?.lock();
          vault = unlockedVault;
          vaultUnlockAttempts.length = 0;
        } catch (error) {
          if (error instanceof RangeError) {
            throw new ApiError(400, "invalid_passphrase", error.message);
          }
          if (error instanceof VaultError) {
            throw new ApiError(
              error.code === "invalid-passphrase" ? 401 : 409,
              error.code,
              error.message,
            );
          }
          throw error;
        }
        sendJson(response, 200, { configured: true, unlocked: true });
        return;
      }

      if (method === "POST" && path === "/v1/vault/lock") {
        vault?.lock();
        vault = undefined;
        sendJson(response, 200, { configured: true, unlocked: false });
        return;
      }

      if (method === "GET" && path === "/v1/profiles") {
        requireVault();
        const rows = options.database
          .prepare(
            "SELECT id, created_at AS createdAt, updated_at AS updatedAt FROM profiles ORDER BY created_at",
          )
          .all();
        sendJson(response, 200, { profiles: rows });
        return;
      }

      if (method === "POST" && path === "/v1/profiles") {
        const activeVault = requireVault();
        const input = readValidated(profileInputSchema, await readJson(request));
        const id = randomUUID();
        const encryptedPayload = activeVault.encrypt(
          Buffer.from(JSON.stringify(input), "utf8"),
          PRIVATE_PROFILE_CONTEXT(id),
        );
        options.database
          .prepare(
            "INSERT INTO profiles (id, encrypted_payload) VALUES (?, ?)",
          )
          .run(id, encryptedPayload);
        sendJson(response, 201, { id });
        return;
      }

      const profileMatch = path.match(
        /^\/v1\/profiles\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i,
      );
      if (method === "GET" && profileMatch) {
        const activeVault = requireVault();
        const profileId = profileMatch[1];
        const row = options.database
          .prepare("SELECT encrypted_payload FROM profiles WHERE id = ?")
          .get(profileId) as { encrypted_payload: Buffer } | undefined;
        if (!row) {
          throw new ApiError(404, "profile_not_found", "Profile was not found");
        }
        let payload: unknown;
        try {
          payload = JSON.parse(
            activeVault
              .decrypt(row.encrypted_payload, PRIVATE_PROFILE_CONTEXT(profileId))
              .toString("utf8"),
          ) as unknown;
        } catch (error) {
          if (error instanceof VaultError) {
            throw new ApiError(500, "profile_data_invalid", "Stored profile data could not be decrypted");
          }
          throw new ApiError(500, "profile_data_invalid", "Stored profile data is invalid");
        }
        const profile = readValidated(profileInputSchema, payload);
        sendJson(response, 200, { id: profileId, profile });
        return;
      }

      if (method === "GET" && path === "/v1/jobs") {
        const query = requestUrl.searchParams.get("q")?.trim() ?? "";
        if (query.length > 200) {
          throw new ApiError(400, "invalid_query", "Search query is too long");
        }
        const archivedValue = requestUrl.searchParams.get("archived") ?? "false";
        if (!["true", "false"].includes(archivedValue)) {
          throw new ApiError(
            400,
            "invalid_query",
            "Archived must be true or false",
          );
        }
        const archived = archivedValue === "true";
        const limitValue = Number(requestUrl.searchParams.get("limit") ?? 50);
        const limit =
          Number.isInteger(limitValue) && limitValue >= 1 && limitValue <= 100
            ? limitValue
            : undefined;
        if (limit === undefined) {
          throw new ApiError(400, "invalid_query", "Limit must be between 1 and 100");
        }
        const rows = options.database
          .prepare(
            `SELECT
              j.id,
              j.title,
              j.company,
              j.location,
              j.work_mode AS workMode,
              j.employment_type AS employmentType,
              j.salary_min AS salaryMin,
              j.salary_max AS salaryMax,
              j.salary_currency AS salaryCurrency,
              j.description,
              j.created_at AS createdAt,
              (SELECT source_url FROM job_source_links l WHERE l.job_id = j.id ORDER BY l.collected_at LIMIT 1) AS sourceUrl,
              (SELECT verified_employer_url FROM job_source_links l WHERE l.job_id = j.id ORDER BY l.collected_at LIMIT 1) AS verifiedEmployerUrl,
              (SELECT posted_at FROM job_source_links l WHERE l.job_id = j.id ORDER BY l.collected_at LIMIT 1) AS postedAt
            FROM jobs j
            WHERE ((? = 1 AND j.archived_at IS NOT NULL) OR (? = 0 AND j.archived_at IS NULL))
              AND (? = '' OR instr(lower(j.title), lower(?)) > 0 OR instr(lower(j.company), lower(?)) > 0)
            ORDER BY j.created_at DESC
            LIMIT ?`,
          )
          .all(Number(archived), Number(archived), query, query, query, limit);
        sendJson(response, 200, { jobs: rows });
        return;
      }

      if (method === "GET" && path === "/v1/jobs/search") {
        const query = requestUrl.searchParams.get("q")?.trim() ?? "";
        if (!query) throw new ApiError(400, "query_required", "Provide a job title, keyword, or skill to search");
        const result = await searchConfiguredSources(query);
        if (result.jobs.length > 0) {
          try { await appendJobsToGoogleSheets(result.jobs); } catch (error) { throw new ApiError(502, "sheets_unavailable", error instanceof Error ? error.message : "Google Sheets could not be updated"); }
          for (const job of result.jobs) {
            try {
              const normalized = normalizeJob(job);
              const sourceId = `live-${new URL(job.sourceUrl).hostname}`;
              options.database.prepare("INSERT INTO job_sources (id, plugin_id, display_name) VALUES (?, ?, ?) ON CONFLICT(plugin_id) DO NOTHING").run(sourceId, sourceId, new URL(job.sourceUrl).hostname);
              const existing = options.database.prepare("SELECT j.id FROM jobs j JOIN job_source_links l ON l.job_id=j.id WHERE l.source_id=? AND (l.source_job_id=? OR l.canonical_url=?)").get(sourceId, job.sourceJobId ?? null, normalized.canonicalUrl) as { id: string } | undefined;
              const id = existing?.id ?? randomUUID();
              options.database.prepare("INSERT OR IGNORE INTO jobs (id, title, company, location, work_mode, employment_type, salary_min, salary_max, salary_currency, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(id, job.title, job.company, job.location ?? null, job.workMode ?? null, job.employmentType ?? null, job.salaryMin ?? null, job.salaryMax ?? null, job.salaryCurrency ?? null, job.description ?? null);
              options.database.prepare("INSERT OR IGNORE INTO job_source_links (id, job_id, source_id, source_job_id, source_url, canonical_url, verified_employer_url, posted_at, collected_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(randomUUID(), id, sourceId, job.sourceJobId ?? null, job.sourceUrl, normalized.canonicalUrl, job.verifiedEmployerUrl ?? null, job.postedAt ?? null, normalized.collectedAt);
            } catch { /* duplicate or schema mismatch is reported through the source response */ }
          }
        }
        const rows = options.database.prepare(`SELECT j.id, j.title, j.company, j.location, j.work_mode AS workMode, j.employment_type AS employmentType, j.salary_min AS salaryMin, j.salary_max AS salaryMax, j.salary_currency AS salaryCurrency, j.description, j.created_at AS createdAt, (SELECT source_url FROM job_source_links l WHERE l.job_id=j.id ORDER BY l.collected_at DESC LIMIT 1) AS sourceUrl, (SELECT verified_employer_url FROM job_source_links l WHERE l.job_id=j.id ORDER BY l.collected_at DESC LIMIT 1) AS verifiedEmployerUrl, (SELECT posted_at FROM job_source_links l WHERE l.job_id=j.id ORDER BY l.collected_at DESC LIMIT 1) AS postedAt FROM jobs j WHERE j.archived_at IS NULL AND (instr(lower(j.title), lower(?)) > 0 OR instr(lower(j.company), lower(?)) > 0 OR instr(lower(COALESCE(j.description,'')), lower(?)) > 0) ORDER BY j.created_at DESC LIMIT 100`).all(query, query, query);
        sendJson(response, 200, { jobs: rows, errors: result.errors, persistedToSheets: Boolean(process.env.GOOGLE_SHEETS_ID && process.env.GOOGLE_ACCESS_TOKEN) });
        return;
      }

      if (method === "POST" && path === "/v1/jobs") {
        const input = readValidated(jobInputSchema, await readJson(request));
        const id = randomUUID();
        const { canonicalUrl, collectedAt } = normalizeJob(input);
        const saveJob = options.database.transaction(() => {
          options.database
            .prepare(
              "INSERT INTO job_sources (id, plugin_id, display_name) VALUES (?, ?, ?) ON CONFLICT(plugin_id) DO NOTHING",
            )
            .run(MANUAL_SOURCE_ID, MANUAL_PLUGIN_ID, "Manual entry");
          const source = options.database
            .prepare("SELECT id FROM job_sources WHERE plugin_id = ?")
            .get(MANUAL_PLUGIN_ID) as { id: string } | undefined;
          if (!source) {
            throw new Error("Manual job source could not be initialized");
          }
          options.database
            .prepare(
              `INSERT INTO jobs (
                id, title, company, location, work_mode, employment_type,
                salary_min, salary_max, salary_currency, description
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              id,
              input.title,
              input.company,
              input.location ?? null,
              input.workMode ?? "unknown",
              input.employmentType ?? null,
              input.salaryMin ?? null,
              input.salaryMax ?? null,
              input.salaryCurrency ?? null,
              input.description ?? null,
            );
          options.database
            .prepare(
              `INSERT INTO job_source_links (
                id, job_id, source_id, source_job_id, source_url, canonical_url,
                verified_employer_url, posted_at, posted_date_confidence, collected_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            )
            .run(
              randomBytes(16).toString("hex"),
              id,
              source.id,
              input.sourceJobId ?? null,
              input.sourceUrl,
              canonicalUrl,
              input.verifiedEmployerUrl ?? null,
              input.postedAt ?? null,
              input.postedAt ? "precise" : "unknown",
              collectedAt,
            );
        });
        try {
          saveJob();
        } catch (error) {
          if (isSqliteConstraint(error)) {
            throw new ApiError(
              409,
              "duplicate_job_source",
              "A job with this source URL or source ID is already saved",
            );
          }
          throw error;
        }
        sendJson(response, 201, { id });
        return;
      }

      const archiveMatch = path.match(
        /^\/v1\/jobs\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/archive$/i,
      );
      if (method === "POST" && archiveMatch) {
        const jobId = archiveMatch[1];
        const archiveJob = options.database.transaction(() => {
          const job = options.database
            .prepare("SELECT id FROM jobs WHERE id = ?")
            .get(jobId);
          if (!job) {
            throw new ApiError(404, "job_not_found", "Job was not found");
          }
          options.database
            .prepare(
              "UPDATE jobs SET archived_at = COALESCE(archived_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
            )
            .run(jobId);
        });
        archiveJob();
        sendJson(response, 200, { id: jobId, archived: true });
        return;
      }

      const restoreMatch = path.match(
        /^\/v1\/jobs\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/restore$/i,
      );
      if (method === "POST" && restoreMatch) {
        const jobId = restoreMatch[1];
        const restoreJob = options.database.transaction(() => {
          const result = options.database
            .prepare("UPDATE jobs SET archived_at = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?")
            .run(jobId);
          if (result.changes === 0) {
            throw new ApiError(404, "job_not_found", "Job was not found");
          }
        });
        restoreJob();
        sendJson(response, 200, { id: jobId, archived: false });
        return;
      }

      if (method === "GET" && path === "/v1/applications") {
        requireVault();
        const rows = options.database
          .prepare(
            `SELECT
              a.id,
              a.profile_id AS profileId,
              a.job_id AS jobId,
              a.status,
              a.created_at AS createdAt,
              a.updated_at AS updatedAt,
              j.title,
              j.company
            FROM applications a
            JOIN jobs j ON j.id = a.job_id
            ORDER BY a.updated_at DESC`,
          )
          .all();
        sendJson(response, 200, { applications: rows });
        return;
      }

      if (method === "POST" && path === "/v1/applications") {
        requireVault();
        const input = readValidated(
          createApplicationSchema,
          await readJson(request),
        );
        const id = randomUUID();
        const createApplication = options.database.transaction(() => {
          const job = options.database
            .prepare("SELECT id FROM jobs WHERE id = ? AND archived_at IS NULL")
            .get(input.jobId);
          if (!job) {
            throw new ApiError(
              404,
              "job_not_found",
              "The job is missing or archived",
            );
          }
          options.database
            .prepare(
              "INSERT INTO applications (id, profile_id, job_id, status) VALUES (?, ?, ?, 'DISCOVERED')",
            )
            .run(id, input.profileId, input.jobId);
          options.database
            .prepare(
              `INSERT INTO application_events (
                id, application_id, event_type, previous_status, new_status, actor
              ) VALUES (?, ?, 'application-created', NULL, 'DISCOVERED', 'user')`,
            )
            .run(randomUUID(), id);
        });
        try {
          createApplication();
        } catch (error) {
          if (isSqliteConstraint(error)) {
            throw new ApiError(
              409,
              "application_conflict",
              "The profile or job is missing, or an application already exists",
            );
          }
          throw error;
        }
        sendJson(response, 201, { id, status: "DISCOVERED" });
        return;
      }

      const statusMatch = path.match(
        /^\/v1\/applications\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/status$/i,
      );
      if (method === "PATCH" && statusMatch) {
        requireVault();
        const { status } = readValidated(
          updateApplicationStatusSchema,
          await readJson(request),
        );
        const applicationId = statusMatch[1];
        const updateStatus = options.database.transaction(() => {
          const application = options.database
            .prepare("SELECT status FROM applications WHERE id = ?")
            .get(applicationId) as { status: ApplicationStatus } | undefined;
          if (!application) {
            throw new ApiError(
              404,
              "application_not_found",
              "Application was not found",
            );
          }
          const allowed = SAFE_APPLICATION_TRANSITIONS[application.status] ?? [];
          if (!allowed.includes(status)) {
            throw new ApiError(
              409,
              "invalid_status_transition",
              `Cannot change application status from ${application.status} to ${status}`,
            );
          }
          options.database
            .prepare(
              "UPDATE applications SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?",
            )
            .run(status, applicationId);
          options.database
            .prepare(
              `INSERT INTO application_events (
                id, application_id, event_type, previous_status, new_status, actor
              ) VALUES (?, ?, 'status-changed', ?, ?, 'user')`,
            )
            .run(
              randomUUID(),
              applicationId,
              application.status,
              status,
            );
        });
        updateStatus();
        sendJson(response, 200, { id: applicationId, status });
        return;
      }

      throw new ApiError(404, "not_found", "Endpoint was not found");
    } catch (error) {
      if (response.headersSent || response.writableEnded) return;
      if (error instanceof ApiError) {
        sendJson(response, error.status, {
          error: {
            code: error.code,
            message: error.message,
            ...(error.details ? { details: error.details } : {}),
          },
        });
        return;
      }
      if (error instanceof VaultError) {
        sendJson(response, 423, {
          error: { code: error.code, message: error.message },
        });
        return;
      }
      console.error("DIRECTION API request failed", {
        method: request.method,
        path: request.url?.split("?")[0],
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      sendJson(response, 500, {
        error: {
          code: "internal_error",
          message: "The request could not be completed",
        },
      });
    }
  };

  const server = createServer((request, response) => {
    void handleRequest(request, response);
  });

  return {
    server,
    pairingCode,
    async close() {
      vault?.lock();
      vault = undefined;
      if (server.listening) {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
        });
      }
      if (options.database.open) options.database.close();
    },
  };
}
