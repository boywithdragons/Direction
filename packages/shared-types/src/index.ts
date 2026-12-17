export type ID = string;

export interface JobSourceRef {
  id: ID;
  source: string;
  url: string;
  verifiedEmployerUrl?: string;
  sourceJobId?: string;
  postedAt?: string;
  collectedAt: string;
}

export type {
  ApplicationStatus,
  PluginFailure,
  PluginHealth,
  PluginKind,
  PluginManifest,
  PluginPermission,
} from "@direction/schemas";

export {
  applicationStatusSchema,
  applicationStatuses,
} from "@direction/schemas";
