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

export type JobStatus =
  | 'discovered'
  | 'saved'
  | 'not_applied'
  | 'applied'
  | 'awaiting_response'
  | 'responded'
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

export interface StatusEvent {
  id: string;
  at: string;
  status: JobStatus;
  note?: string;
}

export interface ResponseEvent {
  id: string;
  applicationId: string;
  type: ResponseType;
  at: string;
  source?: string;
  notes?: string;
  reference?: string;
  countsAsResponse: boolean;
}

export interface JobRecord {
  id: string; // Job ID
  applicationId?: string;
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

export interface SpreadsheetConnection {
  connected: boolean;
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  title?: string;
  accountEmail?: string;
  lastSyncAt?: string;
  syncStatus: 'disconnected' | 'idle' | 'syncing' | 'saved' | 'pending_retry' | 'conflict' | 'failed' | 'requires_auth';
  message?: string;
  mapping?: Record<string, string>;
}
