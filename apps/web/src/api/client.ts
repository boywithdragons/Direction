import { z } from "zod";
import {
  applicationStatusSchema,
  workModeSchema,
  type ApplicationStatus,
  type JobInput,
} from "@direction/schemas";

const TOKEN_STORAGE_KEY = "direction-local-api-token-v1";
function resolveApiBaseUrl(): string {
  const configuredUrl =
    import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:4317";
  const url = new URL(configuredUrl);
  if (
    url.protocol !== "http:" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new TypeError(
      "VITE_API_BASE_URL must be an HTTP localhost or 127.0.0.1 origin",
    );
  }
  return url.origin;
}

const API_BASE_URL = resolveApiBaseUrl();

const tokenResponseSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.string().datetime(),
});
const healthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.literal("direction-api"),
  mode: z.literal("local"),
  timestamp: z.string().datetime(),
});
const vaultStatusSchema = z.object({
  configured: z.boolean(),
  unlocked: z.boolean(),
});
const profileSchema = z.object({
  id: z.string().uuid(),
  profile: z.object({
    displayName: z.string(),
    email: z.string().email().optional(),
    location: z.string().optional(),
    preferredTitles: z.array(z.string()),
    preferredLocations: z.array(z.string()),
    workModes: z.array(workModeSchema),
  }),
});
const profileIndexSchema = z.object({
  profiles: z.array(
    z.object({
      id: z.string().uuid(),
      createdAt: z.string(),
      updatedAt: z.string(),
    }),
  ),
});
const jobsResponseSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      company: z.string(),
      location: z.string().nullable(),
      workMode: workModeSchema.nullable(),
      employmentType: z.string().nullable(),
      salaryMin: z.number().nullable(),
      salaryMax: z.number().nullable(),
      salaryCurrency: z.string().nullable(),
      description: z.string().nullable(),
      createdAt: z.string(),
      sourceUrl: z.string().nullable(),
      verifiedEmployerUrl: z.string().nullable(),
      postedAt: z.string().nullable(),
    }),
  ),
});
const applicationsResponseSchema = z.object({
  applications: z.array(
    z.object({
      id: z.string().uuid(),
      profileId: z.string().uuid(),
      jobId: z.string().uuid(),
      status: applicationStatusSchema,
      createdAt: z.string(),
      updatedAt: z.string(),
      title: z.string(),
      company: z.string(),
    }),
  ),
});
const idResponseSchema = z.object({ id: z.string().uuid() });
const applicationCreatedSchema = z.object({
  id: z.string().uuid(),
  status: applicationStatusSchema,
});
const statusResponseSchema = z.object({
  id: z.string().uuid(),
  status: applicationStatusSchema,
});
const okResponseSchema = z.object({
  configured: z.boolean().optional(),
  unlocked: z.boolean().optional(),
});
const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

export type Profile = z.infer<typeof profileSchema>["profile"];
export type ProfileIndex = z.infer<typeof profileIndexSchema>["profiles"][number];
export type LocalJob = z.infer<typeof jobsResponseSchema>["jobs"][number];
export type LocalApplication = z.infer<
  typeof applicationsResponseSchema
>["applications"][number];

export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly details?: readonly { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    throw new ApiClientError(
      "session_storage_unavailable",
      "This browser does not allow session storage for the local API token.",
    );
  }
}

function storeToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    throw new ApiClientError(
      "session_storage_unavailable",
      "Pairing succeeded, but the browser could not store the session token. Allow session storage and pair again.",
    );
  }
}

export function hasLocalApiToken(): boolean {
  return getStoredToken() !== null;
}

export function clearLocalApiToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    throw new ApiClientError(
      "session_storage_unavailable",
      "The local API token could not be cleared from this browser session.",
    );
  }
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: {
    readonly method?: string;
    readonly body?: unknown;
    readonly anonymous?: boolean;
  } = {},
): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (!options.anonymous) {
    const token = getStoredToken();
    if (!token) {
      throw new ApiClientError(
        "pairing_required",
        "Pair this browser with the local DIRECTION API first.",
      );
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      cache: "no-store",
      credentials: "omit",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiClientError(
        "api_unavailable",
        `Cannot reach the local DIRECTION API at ${API_BASE_URL}. Start it and verify its local configuration.`,
      );
    }
    throw error;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError(
      "invalid_response",
      "The local API returned an unreadable response.",
      response.status,
    );
  }

  if (!response.ok) {
    const parsedError = apiErrorSchema.safeParse(payload);
    if (!parsedError.success) {
      throw new ApiClientError(
        "api_error",
        `The local API returned HTTP ${response.status}.`,
        response.status,
      );
    }
    if (parsedError.data.error.code === "unauthorized") {
      clearLocalApiToken();
    }
    throw new ApiClientError(
      parsedError.data.error.code,
      parsedError.data.error.message,
      response.status,
      parsedError.data.error.details,
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiClientError(
      "invalid_response",
      "The local API response did not match the expected contract.",
      response.status,
    );
  }
  return parsed.data;
}

export async function checkLocalApi(): Promise<void> {
  await request("/health", healthResponseSchema, { anonymous: true });
}

export async function getVaultStatus(): Promise<{
  configured: boolean;
  unlocked: boolean;
}> {
  return request("/v1/vault/status", vaultStatusSchema);
}

export async function pairLocalApi(code: string): Promise<void> {
  const result = await request("/v1/pair", tokenResponseSchema, {
    method: "POST",
    body: { code },
    anonymous: true,
  });
  storeToken(result.token);
}

export async function setupVault(passphrase: string): Promise<void> {
  await request("/v1/vault/setup", okResponseSchema, {
    method: "POST",
    body: { passphrase },
  });
}

export async function unlockVault(passphrase: string): Promise<void> {
  await request("/v1/vault/unlock", okResponseSchema, {
    method: "POST",
    body: { passphrase },
  });
}

export async function lockVault(): Promise<void> {
  await request("/v1/vault/lock", okResponseSchema, { method: "POST" });
}

export async function revokeLocalApiSession(): Promise<void> {
  await request("/v1/session/revoke", okResponseSchema, { method: "POST" });
  clearLocalApiToken();
}

export async function listProfiles(): Promise<ProfileIndex[]> {
  return (
    await request("/v1/profiles", profileIndexSchema)
  ).profiles;
}

export async function getProfile(profileId: string): Promise<Profile> {
  return (
    await request(
      `/v1/profiles/${encodeURIComponent(profileId)}`,
      profileSchema,
    )
  ).profile;
}

export async function createProfile(profile: Profile): Promise<string> {
  return (
    await request("/v1/profiles", idResponseSchema, {
      method: "POST",
      body: profile,
    })
  ).id;
}

export async function listJobs(
  search = "",
  archived = false,
): Promise<LocalJob[]> {
  if (search.trim() && !archived) {
    const query = new URLSearchParams({ q: search.trim() });
    return (await request(`/v1/jobs/search?${query.toString()}`, jobsResponseSchema)).jobs;
  }
  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (archived) query.set("archived", "true");
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return (await request(`/v1/jobs${suffix}`, jobsResponseSchema)).jobs;
}

export async function createJob(job: JobInput): Promise<string> {
  return (
    await request("/v1/jobs", idResponseSchema, {
      method: "POST",
      body: job,
    })
  ).id;
}

export async function archiveJob(jobId: string): Promise<void> {
  await request(
    `/v1/jobs/${encodeURIComponent(jobId)}/archive`,
    z.object({ id: z.string().uuid(), archived: z.literal(true) }),
    { method: "POST" },
  );
}

export async function restoreJob(jobId: string): Promise<void> {
  await request(
    `/v1/jobs/${encodeURIComponent(jobId)}/restore`,
    z.object({ id: z.string().uuid(), archived: z.literal(false) }),
    { method: "POST" },
  );
}

export async function listApplications(): Promise<LocalApplication[]> {
  return (
    await request("/v1/applications", applicationsResponseSchema)
  ).applications;
}

export async function createApplication(
  profileId: string,
  jobId: string,
): Promise<string> {
  return (
    await request("/v1/applications", applicationCreatedSchema, {
      method: "POST",
      body: { profileId, jobId },
    })
  ).id;
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationStatus> {
  return (
    await request(
      `/v1/applications/${encodeURIComponent(applicationId)}/status`,
      statusResponseSchema,
      { method: "PATCH", body: { status } },
    )
  ).status;
}
