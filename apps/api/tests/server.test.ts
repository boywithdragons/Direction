import type { AddressInfo } from "node:net";
import { request as httpRequest } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "@direction/database";
import { createApiServer } from "../src/server";

const ORIGIN = "http://localhost:5173";
const PAIRING_CODE = "12345678";

interface ApiResponse {
  readonly response: Response;
  readonly body: Record<string, unknown>;
}

describe("DIRECTION local API", () => {
  const handles: Array<ReturnType<typeof createApiServer>> = [];

  async function startApi(
    pairingCode = PAIRING_CODE,
    now: () => number = Date.now,
  ) {
    const database = openDatabase(":memory:");
    const handle = createApiServer({
      database,
      pairingCode,
      now,
    });
    handles.push(handle);
    await new Promise<void>((resolve, reject) => {
      handle.server.once("error", reject);
      handle.server.listen(0, "127.0.0.1", resolve);
    });
    const address = handle.server.address() as AddressInfo;
    return {
      handle,
      database,
      baseUrl: `http://127.0.0.1:${address.port}`,
    };
  }

  async function request(
    baseUrl: string,
    path: string,
    options: {
      readonly method?: string;
      readonly token?: string;
      readonly body?: unknown;
      readonly origin?: string;
    } = {},
  ): Promise<ApiResponse> {
    const headers: Record<string, string> = {
      Origin: options.origin ?? ORIGIN,
    };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? "GET",
      headers,
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
    });
    return {
      response,
      body: (await response.json()) as Record<string, unknown>,
    };
  }

  async function pair(baseUrl: string): Promise<string> {
    const { response, body } = await request(baseUrl, "/v1/pair", {
      method: "POST",
      body: { code: PAIRING_CODE },
    });
    expect(response.status).toBe(200);
    return body.token as string;
  }

  async function requestWithHost(
    baseUrl: string,
    path: string,
    host: string,
  ): Promise<number> {
    return new Promise((resolve, reject) => {
      const request = httpRequest(new URL(path, baseUrl), {
        headers: { Host: host, Origin: ORIGIN },
      });
      request.once("error", reject);
      request.once("response", (response) => {
        response.resume();
        resolve(response.statusCode ?? 0);
      });
      request.end();
    });
  }

  afterEach(async () => {
    for (const handle of handles.splice(0)) {
      await handle.close();
    }
  });

  it("pairs once, limits pairing guesses, and blocks unapproved origins", async () => {
    const { baseUrl } = await startApi();
    const wrong = await request(baseUrl, "/v1/pair", {
      method: "POST",
      body: { code: "87654321" },
    });
    expect(wrong.response.status).toBe(401);

    const token = await pair(baseUrl);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const reused = await request(baseUrl, "/v1/pair", {
      method: "POST",
      body: { code: PAIRING_CODE },
    });
    expect(reused.response.status).toBe(410);

    const hostileOrigin = await request(baseUrl, "/v1/vault/status", {
      token,
      origin: "https://attacker.example",
    });
    expect(hostileOrigin.response.status).toBe(403);
    expect(await requestWithHost(baseUrl, "/health", "attacker.example")).toBe(
      403,
    );

    const revoked = await request(baseUrl, "/v1/session/revoke", {
      method: "POST",
      token,
    });
    expect(revoked.response.status).toBe(200);
    const revokedToken = await request(baseUrl, "/v1/vault/status", { token });
    expect(revokedToken.response.status).toBe(401);

    const throttledApi = await startApi("87654321");
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await request(throttledApi.baseUrl, "/v1/pair", {
        method: "POST",
        body: { code: "00000000" },
      });
      expect(failed.response.status).toBe(401);
    }
    const throttled = await request(throttledApi.baseUrl, "/v1/pair", {
      method: "POST",
      body: { code: "00000000" },
    });
    expect(throttled.response.status).toBe(429);
  });

  it("encrypts profile data and requires the vault to be unlocked", async () => {
    const { baseUrl, database } = await startApi();
    const token = await pair(baseUrl);
    const profileBeforeSetup = await request(baseUrl, "/v1/profiles", {
      token,
    });
    expect(profileBeforeSetup.response.status).toBe(423);

    const configured = await request(baseUrl, "/v1/vault/setup", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    expect(configured.response.status).toBe(201);

    const profileInput = {
      displayName: "Ada Example",
      email: "ada@example.test",
      location: "London",
      preferredTitles: ["Staff Engineer"],
      preferredLocations: ["London", "Remote"],
      workModes: ["remote", "hybrid"],
    };
    const created = await request(baseUrl, "/v1/profiles", {
      method: "POST",
      token,
      body: profileInput,
    });
    expect(created.response.status).toBe(201);
    const profileId = created.body.id as string;
    expect(profileId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    const encryptedProfile = database
      .prepare("SELECT encrypted_payload FROM profiles WHERE id = ?")
      .get(profileId) as { encrypted_payload: Buffer };
    expect(encryptedProfile.encrypted_payload.includes(Buffer.from(profileInput.email))).toBe(
      false,
    );

    const stored = await request(baseUrl, `/v1/profiles/${profileId}`, {
      token,
    });
    expect(stored.response.status).toBe(200);
    expect(stored.body.profile).toEqual(profileInput);

    const locked = await request(baseUrl, "/v1/vault/lock", {
      method: "POST",
      token,
    });
    expect(locked.body.unlocked).toBe(false);
    const inaccessible = await request(
      baseUrl,
      `/v1/profiles/${profileId}`,
      { token },
    );
    expect(inaccessible.response.status).toBe(423);

    const wrongUnlock = await request(baseUrl, "/v1/vault/unlock", {
      method: "POST",
      token,
      body: { passphrase: "incorrect but valid passphrase" },
    });
    expect(wrongUnlock.response.status).toBe(401);
    const unlock = await request(baseUrl, "/v1/vault/unlock", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    expect(unlock.response.status).toBe(200);

    const restored = await request(baseUrl, `/v1/profiles/${profileId}`, {
      token,
    });
    expect(restored.body.profile).toEqual(profileInput);
  });

  it("limits vault unlock attempts and allows retry after the rate window", async () => {
    let timestamp = Date.now();
    const { baseUrl } = await startApi(PAIRING_CODE, () => timestamp);
    const token = await pair(baseUrl);
    await request(baseUrl, "/v1/vault/setup", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    await request(baseUrl, "/v1/vault/lock", {
      method: "POST",
      token,
    });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const failed = await request(baseUrl, "/v1/vault/unlock", {
        method: "POST",
        token,
        body: { passphrase: "incorrect horse battery staple" },
      });
      expect(failed.response.status).toBe(401);
    }
    const throttled = await request(baseUrl, "/v1/vault/unlock", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    expect(throttled.response.status).toBe(429);

    timestamp += 60_001;
    const retry = await request(baseUrl, "/v1/vault/unlock", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    expect(retry.response.status).toBe(200);
  });

  it("saves jobs and applications with explicit user-controlled transitions", async () => {
    const { baseUrl } = await startApi();
    const token = await pair(baseUrl);
    await request(baseUrl, "/v1/vault/setup", {
      method: "POST",
      token,
      body: { passphrase: "correct horse battery staple" },
    });
    const profile = await request(baseUrl, "/v1/profiles", {
      method: "POST",
      token,
      body: {
        displayName: "Grace Example",
        preferredTitles: ["Product Engineer"],
        preferredLocations: [],
        workModes: ["remote"],
      },
    });
    const jobInput = {
      title: "Product Engineer",
      company: "Example Corp",
      workMode: "remote",
      description: "Build useful products.",
      sourceUrl: "https://jobs.example.test/role/42#apply",
      sourceJobId: "role-42",
    };
    const createdJob = await request(baseUrl, "/v1/jobs", {
      method: "POST",
      token,
      body: jobInput,
    });
    expect(createdJob.response.status).toBe(201);

    const jobs = await request(baseUrl, "/v1/jobs?q=product", { token });
    expect(jobs.response.status).toBe(200);
    expect(jobs.body.jobs).toHaveLength(1);

    const duplicate = await request(baseUrl, "/v1/jobs", {
      method: "POST",
      token,
      body: { ...jobInput, sourceUrl: "https://jobs.example.test/role/42#details" },
    });
    expect(duplicate.response.status).toBe(409);

    const application = await request(baseUrl, "/v1/applications", {
      method: "POST",
      token,
      body: { profileId: profile.body.id, jobId: createdJob.body.id },
    });
    expect(application.response.status).toBe(201);

    const saved = await request(
      baseUrl,
      `/v1/applications/${application.body.id}/status`,
      { method: "PATCH", token, body: { status: "SAVED" } },
    );
    expect(saved.response.status).toBe(200);
    expect(saved.body.status).toBe("SAVED");

    const unapprovedSubmission = await request(
      baseUrl,
      `/v1/applications/${application.body.id}/status`,
      { method: "PATCH", token, body: { status: "SUBMITTED" } },
    );
    expect(unapprovedSubmission.response.status).toBe(409);

    const archived = await request(
      baseUrl,
      `/v1/jobs/${createdJob.body.id}/archive`,
      { method: "POST", token },
    );
    expect(archived.response.status).toBe(200);
    expect((await request(baseUrl, "/v1/jobs", { token })).body.jobs).toHaveLength(0);
    expect((await request(baseUrl, "/v1/applications", { token })).body.applications).toHaveLength(1);

    const archivedJobs = await request(baseUrl, "/v1/jobs?archived=true", { token });
    expect(archivedJobs.body.jobs).toHaveLength(1);
    const restored = await request(
      baseUrl,
      `/v1/jobs/${createdJob.body.id}/restore`,
      { method: "POST", token },
    );
    expect(restored.response.status).toBe(200);
    expect((await request(baseUrl, "/v1/jobs", { token })).body.jobs).toHaveLength(1);
  });

  it("rejects malformed, oversized, and unauthenticated requests", async () => {
    const { baseUrl } = await startApi();
    const missingToken = await request(baseUrl, "/v1/vault/status");
    expect(missingToken.response.status).toBe(401);

    const invalidBody = await request(baseUrl, "/v1/pair", {
      method: "POST",
      body: { code: "not-a-code" },
    });
    expect(invalidBody.response.status).toBe(401);

    const oversized = await fetch(`${baseUrl}/v1/pair`, {
      method: "POST",
      headers: {
        Origin: ORIGIN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ code: "x".repeat(1_100_000) }),
    });
    expect(oversized.status).toBe(413);
  });
});
