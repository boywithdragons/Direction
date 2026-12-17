import { z } from "zod";

export const PLUGIN_API_VERSION = 1 as const;

export const applicationStatuses = [
  "DISCOVERED",
  "MATCHED",
  "SAVED",
  "PREPARING",
  "NEEDS_INFORMATION",
  "READY_FOR_REVIEW",
  "USER_APPROVED",
  "SUBMITTING",
  "SUBMITTED",
  "CONFIRMED",
  "BLOCKED",
  "EXPIRED",
  "FAILED_RETRYABLE",
  "FAILED_PERMANENT",
  "OUTCOME_UNKNOWN",
  "CANCELLED",
  "REJECTED_BY_USER",
] as const;

export const pluginKinds = [
  "job-source",
  "ai-provider",
  "notification",
  "integration",
  "analytics",
] as const;

export const pluginPermissions = [
  "jobs:read",
  "jobs:write",
  "profile:read",
  "applications:read",
  "contacts:read",
  "notifications:send",
  "ai:inference",
  "integration:read",
  "integration:write",
] as const;

export const applicationStatusSchema = z.enum(applicationStatuses);
export const pluginKindSchema = z.enum(pluginKinds);
export const pluginPermissionSchema = z.enum(pluginPermissions);
export const workModeSchema = z.enum(["remote", "hybrid", "on_site", "unknown"]);

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value));

export const profileInputSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120),
    email: z.string().email().max(254).optional(),
    location: z.string().trim().max(160).optional(),
    preferredTitles: z.array(z.string().trim().min(1).max(120)).max(30),
    preferredLocations: z.array(z.string().trim().min(1).max(160)).max(30),
    workModes: z.array(workModeSchema).max(4),
  })
  .strict();

export const jobInputSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    company: z.string().trim().min(1).max(200),
    location: z.string().trim().max(200).optional(),
    workMode: workModeSchema.optional(),
    employmentType: z.string().trim().max(80).optional(),
    salaryMin: z.number().int().nonnegative().safe().optional(),
    salaryMax: z.number().int().nonnegative().safe().optional(),
    salaryCurrency: z.string().regex(/^[A-Z]{3}$/).optional(),
    description: z.string().max(50_000).optional(),
    sourceUrl: httpUrlSchema,
    sourceJobId: z.string().trim().min(1).max(255).optional(),
    verifiedEmployerUrl: httpUrlSchema.optional(),
    postedAt: z.string().datetime().optional(),
  })
  .strict()
  .superRefine((job, context) => {
    if (
      job.salaryMin !== undefined &&
      job.salaryMax !== undefined &&
      job.salaryMax < job.salaryMin
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["salaryMax"],
        message: "Maximum salary must be greater than or equal to minimum salary",
      });
    }
  });

export const createApplicationSchema = z
  .object({
    profileId: z.string().uuid(),
    jobId: z.string().uuid(),
  })
  .strict();

export const updateApplicationStatusSchema = z
  .object({ status: applicationStatusSchema })
  .strict();

export const pluginManifestSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
    name: z.string().trim().min(1).max(80),
    version: z
      .string()
      .regex(
        /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/,
      ),
    apiVersion: z.number().int().positive(),
    kind: pluginKindSchema,
    description: z.string().trim().min(1).max(500),
    permissions: z.array(pluginPermissionSchema).max(pluginPermissions.length),
  })
  .strict()
  .superRefine((manifest, context) => {
    if (new Set(manifest.permissions).size !== manifest.permissions.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["permissions"],
        message: "Permissions must be unique",
      });
    }
  });

export const pluginFailureSchema = z.object({
  code: z.enum([
    "invalid-input",
    "invalid-output",
    "execution-failed",
    "timeout",
  ]),
  occurredAt: z.string().datetime(),
});

export const pluginHealthSchema = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  kind: pluginKindSchema,
  enabled: z.boolean(),
  running: z.boolean(),
  runCount: z.number().int().nonnegative(),
  successCount: z.number().int().nonnegative(),
  failureCount: z.number().int().nonnegative(),
  lastFailure: pluginFailureSchema.optional(),
});

export type PluginKind = z.infer<typeof pluginKindSchema>;
export type PluginPermission = z.infer<typeof pluginPermissionSchema>;
export type PluginManifest = z.infer<typeof pluginManifestSchema>;
export type PluginHealth = z.infer<typeof pluginHealthSchema>;
export type PluginFailure = z.infer<typeof pluginFailureSchema>;
export type ApplicationStatus = z.infer<typeof applicationStatusSchema>;
export type ProfileInput = z.infer<typeof profileInputSchema>;
export type JobInput = z.infer<typeof jobInputSchema>;
