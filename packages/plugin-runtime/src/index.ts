import { z } from "zod";
import {
  PLUGIN_API_VERSION,
  pluginManifestSchema,
  type PluginFailure,
  type PluginHealth,
  type PluginManifest,
  type PluginPermission,
} from "@direction/schemas";

const DEFAULT_MAX_TIMEOUT_MS = 30_000;

export interface PluginContext {
  readonly signal: AbortSignal;
  readonly permissions: readonly PluginPermission[];
}

export interface PluginDefinition<TConfig, TInput, TOutput> {
  readonly manifest: PluginManifest;
  readonly configSchema: z.ZodType<TConfig>;
  readonly inputSchema: z.ZodType<TInput>;
  readonly outputSchema: z.ZodType<TOutput>;
  execute(
    input: TInput,
    context: PluginContext,
    config: TConfig,
  ): Promise<TOutput> | TOutput;
}

export interface PluginHostOptions {
  readonly apiVersion?: number;
  readonly grants?: Readonly<Record<string, readonly PluginPermission[]>>;
  readonly maxTimeoutMs?: number;
}

export interface PluginRegistrationOptions {
  readonly timeoutMs?: number;
}

type PluginFailureCode = PluginFailure["code"];

interface RegisteredPlugin {
  readonly manifest: PluginManifest;
  readonly permissions: readonly PluginPermission[];
  readonly timeoutMs: number;
  readonly execute: (
    input: unknown,
    context: PluginContext,
  ) => Promise<unknown>;
  enabled: boolean;
  running: boolean;
  runCount: number;
  successCount: number;
  failureCount: number;
  lastFailure?: PluginFailure;
}

export class PluginHostError extends Error {
  constructor(
    readonly code:
      | PluginFailureCode
      | "plugin-not-found"
      | "plugin-disabled"
      | "plugin-busy"
      | "manifest-invalid"
      | "incompatible-api"
      | "permission-denied"
      | "config-invalid"
      | "duplicate-plugin",
    message: string,
  ) {
    super(message);
    this.name = "PluginHostError";
  }
}

function validationMessage(issues: readonly z.ZodIssue[]): string {
  return `${issues.length} field(s) failed validation`;
}

function asPluginHostError(error: unknown, pluginId: string): PluginHostError {
  if (error instanceof PluginHostError) return error;
  return new PluginHostError(
    "execution-failed",
    `Plugin "${pluginId}" failed during execution`,
  );
}

export class PluginHost {
  private readonly plugins = new Map<string, RegisteredPlugin>();
  private readonly apiVersion: number;
  private readonly grants: Readonly<
    Record<string, readonly PluginPermission[]>
  >;
  private readonly maxTimeoutMs: number;

  constructor(options: PluginHostOptions = {}) {
    this.apiVersion = options.apiVersion ?? PLUGIN_API_VERSION;
    const grants: Record<string, readonly PluginPermission[]> = {};
    for (const [pluginId, permissions] of Object.entries(
      options.grants ?? {},
    )) {
      grants[pluginId] = Object.freeze([...permissions]);
    }
    this.grants = Object.freeze(grants);
    this.maxTimeoutMs = options.maxTimeoutMs ?? DEFAULT_MAX_TIMEOUT_MS;

    if (!Number.isInteger(this.apiVersion) || this.apiVersion < 1) {
      throw new RangeError(
        "Plugin host API version must be a positive integer",
      );
    }
    if (
      !Number.isInteger(this.maxTimeoutMs) ||
      this.maxTimeoutMs < 1 ||
      this.maxTimeoutMs > DEFAULT_MAX_TIMEOUT_MS
    ) {
      throw new RangeError(
        `Plugin host maximum timeout must be between 1 and ${DEFAULT_MAX_TIMEOUT_MS} ms`,
      );
    }
  }

  register<TConfig, TInput, TOutput>(
    definition: PluginDefinition<TConfig, TInput, TOutput>,
    rawConfig: unknown,
    options: PluginRegistrationOptions = {},
  ): void {
    const parsedManifest = pluginManifestSchema.safeParse(definition.manifest);
    if (!parsedManifest.success) {
      throw new PluginHostError(
        "manifest-invalid",
        `Plugin manifest is invalid: ${validationMessage(parsedManifest.error.issues)}`,
      );
    }

    const manifest = parsedManifest.data;
    if (this.plugins.has(manifest.id)) {
      throw new PluginHostError(
        "duplicate-plugin",
        `Plugin "${manifest.id}" is already registered`,
      );
    }
    if (manifest.apiVersion !== this.apiVersion) {
      throw new PluginHostError(
        "incompatible-api",
        `Plugin "${manifest.id}" requires API version ${manifest.apiVersion}; host supports ${this.apiVersion}`,
      );
    }

    const grants = new Set(this.grants[manifest.id] ?? []);
    const missingPermissions = manifest.permissions.filter(
      (permission) => !grants.has(permission),
    );
    if (missingPermissions.length > 0) {
      throw new PluginHostError(
        "permission-denied",
        `Plugin "${manifest.id}" requests permissions that have not been granted: ${missingPermissions.join(", ")}`,
      );
    }

    const timeoutMs = options.timeoutMs ?? Math.min(5_000, this.maxTimeoutMs);
    if (
      !Number.isInteger(timeoutMs) ||
      timeoutMs < 1 ||
      timeoutMs > this.maxTimeoutMs
    ) {
      throw new RangeError(
        `Plugin timeout must be an integer between 1 and ${this.maxTimeoutMs} ms`,
      );
    }

    const parsedConfig = definition.configSchema.safeParse(rawConfig);
    if (!parsedConfig.success) {
      throw new PluginHostError(
        "config-invalid",
        `Configuration for plugin "${manifest.id}" is invalid: ${validationMessage(parsedConfig.error.issues)}`,
      );
    }

    this.plugins.set(manifest.id, {
      manifest,
      permissions: Object.freeze([...manifest.permissions]),
      timeoutMs,
      enabled: true,
      running: false,
      runCount: 0,
      successCount: 0,
      failureCount: 0,
      execute: async (rawInput, context) => {
        const parsedInput = definition.inputSchema.safeParse(rawInput);
        if (!parsedInput.success) {
          throw new PluginHostError(
            "invalid-input",
            `Input for plugin "${manifest.id}" is invalid: ${validationMessage(parsedInput.error.issues)}`,
          );
        }

        let rawOutput: TOutput;
        try {
          rawOutput = await definition.execute(
            parsedInput.data,
            context,
            parsedConfig.data,
          );
        } catch {
          throw new PluginHostError(
            "execution-failed",
            `Plugin "${manifest.id}" failed during execution`,
          );
        }
        const parsedOutput = definition.outputSchema.safeParse(rawOutput);
        if (!parsedOutput.success) {
          throw new PluginHostError(
            "invalid-output",
            `Output from plugin "${manifest.id}" is invalid: ${validationMessage(parsedOutput.error.issues)}`,
          );
        }
        return parsedOutput.data;
      },
    });
  }

  async run(pluginId: string, input: unknown): Promise<unknown> {
    const plugin = this.requirePlugin(pluginId);
    if (!plugin.enabled) {
      throw new PluginHostError(
        "plugin-disabled",
        `Plugin "${pluginId}" is disabled`,
      );
    }
    if (plugin.running) {
      throw new PluginHostError(
        "plugin-busy",
        `Plugin "${pluginId}" already has an active execution`,
      );
    }

    plugin.running = true;
    plugin.runCount += 1;
    const controller = new AbortController();
    const context: PluginContext = {
      signal: controller.signal,
      permissions: plugin.permissions,
    };

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    let rejectTimeout: ((reason: PluginHostError) => void) | undefined;
    const timeout = new Promise<never>((_, reject) => {
      rejectTimeout = reject;
    });
    const execution = Promise.resolve().then(() =>
      plugin.execute(input, context),
    );
    execution.then(
      () => {
        plugin.running = false;
      },
      () => {
        plugin.running = false;
      },
    );
    timeoutHandle = setTimeout(() => {
      rejectTimeout?.(
        new PluginHostError(
          "timeout",
          `Plugin "${pluginId}" exceeded its ${plugin.timeoutMs} ms timeout`,
        ),
      );
      controller.abort();
    }, plugin.timeoutMs);

    try {
      const result = await Promise.race([execution, timeout]);
      plugin.successCount += 1;
      return result;
    } catch (error) {
      const hostError = asPluginHostError(error, pluginId);
      plugin.failureCount += 1;
      plugin.lastFailure = {
        code:
          hostError.code === "invalid-input" ||
          hostError.code === "invalid-output"
            ? hostError.code
            : hostError.code === "timeout"
              ? "timeout"
              : "execution-failed",
        occurredAt: new Date().toISOString(),
      };
      if (hostError.code === "timeout") plugin.enabled = false;
      throw hostError;
    } finally {
      if (timeoutHandle !== undefined) clearTimeout(timeoutHandle);
    }
  }

  disable(pluginId: string): void {
    this.requirePlugin(pluginId).enabled = false;
  }

  enable(pluginId: string): void {
    const plugin = this.requirePlugin(pluginId);
    if (plugin.running) {
      throw new PluginHostError(
        "plugin-busy",
        `Plugin "${pluginId}" cannot be enabled while execution is active`,
      );
    }
    plugin.enabled = true;
  }

  list(): PluginHealth[] {
    return Array.from(this.plugins.values(), (plugin) => ({
      id: plugin.manifest.id,
      name: plugin.manifest.name,
      version: plugin.manifest.version,
      kind: plugin.manifest.kind,
      enabled: plugin.enabled,
      running: plugin.running,
      runCount: plugin.runCount,
      successCount: plugin.successCount,
      failureCount: plugin.failureCount,
      ...(plugin.lastFailure ? { lastFailure: { ...plugin.lastFailure } } : {}),
    }));
  }

  private requirePlugin(pluginId: string): RegisteredPlugin {
    const plugin = this.plugins.get(pluginId);
    if (!plugin)
      throw new PluginHostError(
        "plugin-not-found",
        `Plugin "${pluginId}" is not registered`,
      );
    return plugin;
  }
}
