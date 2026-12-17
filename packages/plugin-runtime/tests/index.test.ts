import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { PluginManifest } from "@direction/schemas";
import {
  PluginHost,
  PluginHostError,
  type PluginDefinition,
} from "../src/index";

const manifest: PluginManifest = {
  id: "jobs.example",
  name: "Example jobs",
  version: "1.0.0",
  apiVersion: 1,
  kind: "job-source",
  description: "Test source plugin",
  permissions: ["jobs:read"],
};

function definition<TOutput>(
  outputSchema: z.ZodType<TOutput>,
  execute: PluginDefinition<{ endpoint: string }, string, TOutput>["execute"],
): PluginDefinition<{ endpoint: string }, string, TOutput> {
  return {
    manifest,
    configSchema: z.object({ endpoint: z.string().url() }),
    inputSchema: z.string().min(1),
    outputSchema,
    execute,
  };
}

function host() {
  return new PluginHost({
    grants: {
      "jobs.example": ["jobs:read"],
      "jobs.healthy": ["jobs:read"],
    },
    maxTimeoutMs: 1_000,
  });
}

describe("PluginHost", () => {
  it("validates plugin configuration and input/output contracts", async () => {
    const pluginHost = host();
    pluginHost.register(
      definition(
        z.string(),
        async (input, _context, config) => `${config.endpoint}/${input}`,
      ),
      { endpoint: "https://jobs.example" },
    );

    await expect(pluginHost.run("jobs.example", "search")).resolves.toBe(
      "https://jobs.example/search",
    );
    await expect(pluginHost.run("jobs.example", "")).rejects.toMatchObject({
      code: "invalid-input",
    });
    expect(pluginHost.list()[0]).toMatchObject({
      runCount: 2,
      successCount: 1,
      failureCount: 1,
      lastFailure: { code: "invalid-input" },
    });
  });

  it("rejects output that does not match the declared contract", async () => {
    const pluginHost = host();
    pluginHost.register(
      definition(z.string(), async () => JSON.parse("42")),
      { endpoint: "https://jobs.example" },
    );

    await expect(pluginHost.run("jobs.example", "query")).rejects.toMatchObject(
      {
        code: "invalid-output",
      },
    );
    expect(pluginHost.list()[0]).toMatchObject({
      failureCount: 1,
      lastFailure: { code: "invalid-output" },
    });
  });

  it("rejects invalid config without including config values in the error", () => {
    const pluginHost = host();
    let errorMessage = "";
    try {
      pluginHost.register(
        definition(z.string(), async (input) => input),
        { endpoint: "private-value" },
      );
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : "";
    }
    expect(errorMessage).toContain("1 field(s) failed validation");
    expect(errorMessage).not.toContain("private-value");
  });

  it("rejects incompatible APIs and ungranted permissions", () => {
    const pluginHost = new PluginHost({ apiVersion: 2 });
    expect(() =>
      pluginHost.register(
        definition(z.string(), async (input) => input),
        { endpoint: "https://jobs.example" },
      ),
    ).toThrow(PluginHostError);

    const ungrantedHost = new PluginHost();
    expect(() =>
      ungrantedHost.register(
        definition(z.string(), async (input) => input),
        { endpoint: "https://jobs.example" },
      ),
    ).toThrow("have not been granted");
  });

  it("isolates a failed plugin from another registered plugin", async () => {
    const pluginHost = host();
    pluginHost.register(
      definition(z.string(), async () => {
        throw new PluginHostError(
          "execution-failed",
          "sensitive provider detail",
        );
      }),
      { endpoint: "https://jobs.example" },
    );
    pluginHost.register(
      {
        ...definition(z.string(), async (input) => input),
        manifest: { ...manifest, id: "jobs.healthy" },
      },
      { endpoint: "https://jobs.example" },
    );

    await expect(pluginHost.run("jobs.example", "query")).rejects.toThrow(
      "failed during execution",
    );
    await expect(pluginHost.run("jobs.healthy", "query")).resolves.toBe(
      "query",
    );
    expect(pluginHost.list()).toMatchObject([
      { id: "jobs.example", failureCount: 1 },
      { id: "jobs.healthy", successCount: 1 },
    ]);
  });

  it("aborts and disables a timed-out plugin without blocking healthy plugins", async () => {
    const pluginHost = host();
    let receivedAbort = false;
    pluginHost.register(
      definition(
        z.string(),
        (_input, context) =>
          new Promise<string>((resolve) => {
            context.signal.addEventListener(
              "abort",
              () => {
                receivedAbort = true;
                resolve("stopped");
              },
              { once: true },
            );
          }),
      ),
      { endpoint: "https://jobs.example" },
      { timeoutMs: 10 },
    );
    pluginHost.register(
      {
        ...definition(z.string(), async (input) => input),
        manifest: { ...manifest, id: "jobs.healthy" },
      },
      { endpoint: "https://jobs.example" },
    );

    await expect(pluginHost.run("jobs.example", "query")).rejects.toMatchObject(
      {
        code: "timeout",
      },
    );
    expect(receivedAbort).toBe(true);
    expect(pluginHost.list()[0]).toMatchObject({
      enabled: false,
      failureCount: 1,
      lastFailure: { code: "timeout" },
    });
    await expect(pluginHost.run("jobs.healthy", "query")).resolves.toBe(
      "query",
    );
  });

  it("requires explicit enable after disable and preserves registration", async () => {
    const pluginHost = host();
    pluginHost.register(
      definition(z.string(), async (input) => input),
      { endpoint: "https://jobs.example" },
    );

    pluginHost.disable("jobs.example");
    await expect(pluginHost.run("jobs.example", "query")).rejects.toMatchObject(
      {
        code: "plugin-disabled",
      },
    );
    pluginHost.enable("jobs.example");
    await expect(pluginHost.run("jobs.example", "query")).resolves.toBe(
      "query",
    );
  });
});
