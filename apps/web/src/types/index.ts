export type ViewId =
  | 'dashboard'
  | 'all-jobs'
  | 'add-job'
  | 'applied'
  | 'responses'
  | 'interviews'
  | 'followups'
  | 'vault'
  | 'spreadsheet'
  | 'settings';

/** Explicit lifecycle states. Legacy values are normalized on load. */
export type JobStatus =
  | 'not_applied'
  | 'saved'
  | 'preparing'
  | 'applied'
  | 'awaiting_response'
  | 'recruiter_responded'
  | 'assessment'
  | 'interview_scheduled'
  | 'interview_completed'
  | 'rejected'
  | 'offer_received'
  | 'offer_accepted'
  | 'withdrawn'
  | 'archived';

export type EntryMethod = 'link' | 'manual';

export type ResponseType =
  | 'acknowledgment'
  | 'first_recruiter_response'
  | 'second_recruiter_response'
  | 'additional_recruiter_response'
  | 'assessment_invitation'
  | 'interview_invitation'
  | 'rejection'
  | 'offer'
  | 'other';

export type ApplicationEventType = ResponseType | 'application_created' | 'status_changed' | 'follow_up_set' | 'note_added';

/**
 * Timestamped record of a meaningful change. `id/type/at` are retained as
 * compatibility aliases for records created by earlier local builds.
 */
export interface ApplicationEvent {
  eventId: string;
  id: string;
  applicationId: string;
  eventType: ApplicationEventType;
  type: ResponseType;
  timestamp: string;
  at: string;
  source?: string;
  notes?: string;
  reference?: string;
  countsAsResponse: boolean;
  status?: JobStatus;
}

export type ResponseEvent = ApplicationEvent;

export interface StatusEvent {
  eventId: string;
  id: string;
  at: string;
  timestamp: string;
  status: JobStatus;
  note?: string;
}

/** Stable application identity, kept separate from the job posting. */
export interface ApplicationRecord {
  applicationId: string;
  jobId: string;
  status: JobStatus;
  createdAt: string;
  submittedAt?: string;
  confirmedSubmission: boolean;
  lastUpdated: string;
}

export interface JobRecord {
  id: string; // Job ID
  applicationId?: string;
  application?: ApplicationRecord;
  entryMethod: EntryMethod;
  title: string;
  company: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site' | 'Not specified';
  employmentType: string;
  salary?: string;
  salaryCurrency?: string;
  postedAt?: string;
  postedLabel: string;
  source: string;
  sourceUrl?: string;
  canonicalUrl?: string;
  verifiedEmployerUrl?: string;
  jobIdExternal?: string;
  status: JobStatus;
  dateAdded: string;
  dateApplied?: string;
  applicationDeadline?: string;
  confirmedSubmission: boolean;
  followUpDate?: string;
  nextAction?: string;
  recruiterName?: string;
  recruiterContact?: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  skills: string[];
  tags: string[];
  notes: string;
  archived: boolean;
  responseEvents: ResponseEvent[];
  statusHistory: StatusEvent[];
  lastUpdated: string;
}

export type SyncStatus =
  | 'disconnected'
  | 'idle'
  | 'syncing'
  | 'saving'
  | 'saved'
  | 'pending_retry'
  | 'conflict'
  | 'failed'
  | 'offline'
  | 'requires_auth';

export interface SpreadsheetConnection {
  connected: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  title?: string;
  accountEmail?: string;
  lastSyncAt?: string;
  syncStatus: SyncStatus;
  message?: string;
  mapping?: Record<string, string>;
  mappingConfirmed?: boolean;
  permissionsScope?: 'readonly' | 'readwrite';
}
