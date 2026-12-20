import type { ApplicationEvent, ApplicationRecord, JobRecord, JobStatus, ResponseEvent, ResponseType, StatusEvent, EntryMethod, SpreadsheetConnection } from '../../types';
import { normalizeKey, normalizeText, normalizeUrl, nowIso, parseDateInput, parseTimestampInput, safeDomain, todayIso, uid } from './utils';

export const JOBS_STORAGE_KEY = 'direction-jobs-v3';
export const SHEET_STORAGE_KEY = 'direction-sheet-v3';

export type JobDraft = Partial<JobRecord> & { title: string; company: string };

export const JOB_STATUSES: JobStatus[] = [
  'not_applied', 'saved', 'preparing', 'applied', 'awaiting_response', 'recruiter_responded',
  'assessment', 'interview_scheduled', 'interview_completed', 'rejected', 'offer_received',
  'offer_accepted', 'withdrawn', 'archived',
];

const LEGACY_STATUS: Record<string, JobStatus> = {
  discovered: 'saved',
  responded: 'recruiter_responded',
};

const RESPONSE_TYPES: ResponseType[] = [
  'acknowledgment', 'first_recruiter_response', 'second_recruiter_response', 'additional_recruiter_response',
  'assessment_invitation', 'interview_invitation', 'rejection', 'offer', 'other',
];

const WORK_MODES = ['Remote', 'Hybrid', 'On-site', 'Not specified'] as const;

const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  not_applied: ['saved', 'preparing', 'applied', 'withdrawn', 'archived'],
  saved: ['not_applied', 'preparing', 'applied', 'withdrawn', 'archived'],
  preparing: ['applied', 'not_applied', 'saved', 'withdrawn', 'archived'],
  applied: ['awaiting_response', 'preparing', 'withdrawn', 'archived'],
  awaiting_response: ['recruiter_responded', 'rejected', 'offer_received', 'withdrawn', 'archived'],
  recruiter_responded: ['assessment', 'interview_scheduled', 'rejected', 'offer_received', 'withdrawn', 'archived'],
  assessment: ['interview_scheduled', 'rejected', 'offer_received', 'withdrawn', 'archived'],
  interview_scheduled: ['interview_completed', 'rejected', 'offer_received', 'withdrawn', 'archived'],
  interview_completed: ['rejected', 'offer_received', 'awaiting_response', 'withdrawn', 'archived'],
  rejected: ['archived'],
  offer_received: ['offer_accepted', 'withdrawn', 'archived'],
  offer_accepted: ['archived'],
  withdrawn: ['archived'],
  archived: ['saved'],
};

export function nextStatuses(status: JobStatus): JobStatus[] {
  return TRANSITIONS[status] ?? [];
}

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return from === to || nextStatuses(from).includes(to);
}

export function coerceStatus(value: unknown, fallback: JobStatus = 'saved'): JobStatus {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '_');
  if (LEGACY_STATUS[normalized]) return LEGACY_STATUS[normalized];
  return JOB_STATUSES.includes(normalized as JobStatus) ? normalized as JobStatus : fallback;
}

export function emptyConnection(): SpreadsheetConnection {
  return {
    connected: false,
    syncStatus: 'disconnected',
    message: 'No Google Spreadsheet connected.',
  };
}

function responseEventFrom(value: unknown, fallbackApplicationId: string): ResponseEvent | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<ResponseEvent> & { eventType?: ApplicationEvent['eventType']; timestamp?: string };
  const type = (raw.type ?? raw.eventType) as ResponseType | undefined;
  if (!RESPONSE_TYPES.includes(type as ResponseType)) return null;
  const rawAt = raw.at ?? raw.timestamp;
  const at = parseTimestampInput(rawAt) ?? nowIso();
  const eventId = normalizeText(raw.eventId) || normalizeText(raw.id) || uid('event');
  return {
    eventId,
    id: eventId,
    applicationId: normalizeText(raw.applicationId) || fallbackApplicationId,
    eventType: type!,
    type: type!,
    timestamp: at,
    at,
    source: normalizeText(raw.source) || undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    reference: normalizeText(raw.reference) || undefined,
    countsAsResponse: raw.countsAsResponse ?? type !== 'acknowledgment',
  };
}

function statusEventFrom(value: unknown, fallbackStatus: JobStatus): StatusEvent | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<StatusEvent> & { eventId?: string; timestamp?: string };
  const status = coerceStatus(raw.status, fallbackStatus);
  const at = typeof (raw.timestamp ?? raw.at) === 'string' ? String(raw.timestamp ?? raw.at) : nowIso();
  const eventId = normalizeText(raw.eventId) || normalizeText(raw.id) || uid('event');
  return {
    eventId,
    id: eventId,
    timestamp: at,
    at,
    status,
    note: typeof raw.note === 'string' ? raw.note : undefined,
  };
}

function applicationFrom(value: unknown, jobId: string, status: JobStatus, submittedAt?: string, confirmed = false, now = nowIso()): ApplicationRecord | undefined {
  const raw = value && typeof value === 'object' ? value as Partial<ApplicationRecord> : undefined;
  if (!raw && !confirmed && !submittedAt) return undefined;
  const id = normalizeText(raw?.applicationId) || uid('app');
  return {
    applicationId: id,
    jobId: normalizeText(raw?.jobId) || jobId,
    status: coerceStatus(raw?.status, status),
    createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : now,
    submittedAt: submittedAt ?? (typeof raw?.submittedAt === 'string' ? raw.submittedAt : undefined),
    confirmedSubmission: Boolean(raw?.confirmedSubmission ?? confirmed ?? Boolean(submittedAt)),
    lastUpdated: typeof raw?.lastUpdated === 'string' ? raw.lastUpdated : now,
  };
}

export function normalizeJobRecord(value: unknown): JobRecord | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<JobRecord>;
  const title = normalizeText(raw.title);
  const company = normalizeText(raw.company);
  if (!title || !company) return null;
  const status = coerceStatus(raw.status, raw.dateApplied ? 'applied' : 'saved');
  const workMode = WORK_MODES.includes(raw.workMode as typeof WORK_MODES[number])
    ? raw.workMode as JobRecord['workMode']
    : 'Not specified';
  const id = normalizeText(raw.id) || uid('job');
  const applicationId = normalizeText(raw.applicationId) || normalizeText(raw.application?.applicationId) || undefined;
  const responseEvents = Array.isArray(raw.responseEvents)
    ? raw.responseEvents.map((event) => responseEventFrom(event, applicationId || id)).filter((event): event is ResponseEvent => event !== null)
    : [];
  const statusHistory = Array.isArray(raw.statusHistory)
    ? raw.statusHistory.map((event) => statusEventFrom(event, status)).filter((event): event is StatusEvent => event !== null)
    : [];
  const entryMethod: EntryMethod = raw.entryMethod === 'link' || raw.entryMethod === 'manual' ? raw.entryMethod : (raw.sourceUrl ? 'link' : 'manual');
  return createJob({
    ...raw,
    id,
    applicationId: applicationId || (status === 'saved' || status === 'not_applied' ? undefined : uid('app')),
    entryMethod,
    title,
    company,
    status,
    workMode,
    responseEvents,
    statusHistory: statusHistory.length ? statusHistory : undefined,
    application: raw.application,
    requirements: Array.isArray(raw.requirements) ? raw.requirements : [],
    responsibilities: Array.isArray(raw.responsibilities) ? raw.responsibilities : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    notes: typeof raw.notes === 'string' ? raw.notes : '',
  });
}

export function normalizeJobRecords(value: unknown): JobRecord[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeJobRecord).filter((job): job is JobRecord => job !== null);
}

export function createJob(draft: JobDraft): JobRecord {
  const sourceUrl = draft.sourceUrl ? normalizeUrl(draft.sourceUrl) ?? normalizeText(draft.sourceUrl) : undefined;
  const entryMethod: EntryMethod = draft.entryMethod ?? (sourceUrl ? 'link' : 'manual');
  const dateAdded = draft.dateAdded ?? todayIso();
  const status = coerceStatus(draft.status, draft.dateApplied ? 'applied' : 'saved');
  const id = draft.id ?? uid('job');
  const confirmedSubmission = Boolean(draft.confirmedSubmission ?? draft.dateApplied);
  const applicationId = draft.applicationId ?? draft.application?.applicationId ?? ((status !== 'saved' && status !== 'not_applied') || confirmedSubmission ? uid('app') : undefined);
  const now = draft.lastUpdated ?? nowIso();
  const dateApplied = parseDateInput(draft.dateApplied);
  const responseEvents = (draft.responseEvents ?? []).map((event) => responseEventFrom(event, applicationId || id)).filter((event): event is ResponseEvent => event !== null);
  const statusHistory = draft.statusHistory?.length
    ? draft.statusHistory.map((event) => statusEventFrom(event, status)).filter((event): event is StatusEvent => event !== null)
    : [{ eventId: uid('event'), id: '', timestamp: now, at: now, status, note: 'Record created' }].map((event) => ({ ...event, id: event.eventId }));
  const record: JobRecord = {
    id,
    applicationId,
    application: applicationFrom(draft.application ?? (applicationId ? { applicationId, jobId: id, status, createdAt: now, submittedAt: dateApplied, confirmedSubmission, lastUpdated: now } : undefined), id, status, dateApplied, confirmedSubmission, now),
    entryMethod,
    title: normalizeText(draft.title),
    company: normalizeText(draft.company),
    location: normalizeText(draft.location) || 'Not specified',
    workMode: WORK_MODES.includes(draft.workMode as typeof WORK_MODES[number]) ? draft.workMode as JobRecord['workMode'] : 'Not specified',
    employmentType: normalizeText(draft.employmentType) || 'Not specified',
    salary: normalizeText(draft.salary) || undefined,
    salaryCurrency: normalizeText(draft.salaryCurrency) || undefined,
    postedAt: parseDateInput(draft.postedAt),
    postedLabel: draft.postedLabel || (draft.postedAt ? `Posted ${draft.postedAt}` : 'Posting date unknown'),
    source: normalizeText(draft.source) || (sourceUrl ? safeDomain(sourceUrl) || 'Provided link' : 'Manual entry'),
    sourceUrl,
    canonicalUrl: draft.canonicalUrl ? normalizeUrl(draft.canonicalUrl) ?? normalizeText(draft.canonicalUrl) : undefined,
    verifiedEmployerUrl: draft.verifiedEmployerUrl ? normalizeUrl(draft.verifiedEmployerUrl) ?? normalizeText(draft.verifiedEmployerUrl) : undefined,
    jobIdExternal: normalizeText(draft.jobIdExternal) || undefined,
    status,
    dateAdded,
    dateApplied,
    applicationDeadline: parseDateInput(draft.applicationDeadline),
    confirmedSubmission,
    followUpDate: parseDateInput(draft.followUpDate),
    nextAction: normalizeText(draft.nextAction) || undefined,
    recruiterName: normalizeText(draft.recruiterName) || undefined,
    recruiterContact: normalizeText(draft.recruiterContact) || undefined,
    description: normalizeText(draft.description) || 'No description saved.',
    requirements: (draft.requirements ?? []).map((v) => normalizeText(v)).filter(Boolean),
    responsibilities: (draft.responsibilities ?? []).map((v) => normalizeText(v)).filter(Boolean),
    skills: (draft.skills ?? []).map((v) => normalizeText(v)).filter(Boolean),
    tags: (draft.tags ?? []).map((v) => normalizeText(v)).filter(Boolean),
    notes: draft.notes ?? '',
    archived: Boolean(draft.archived),
    responseEvents,
    statusHistory,
    lastUpdated: now,
  };
  return recalc(record);
}

export function recalc(job: JobRecord): JobRecord {
  const responses = [...job.responseEvents].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const status = coerceStatus(job.status);
  const applicationId = job.applicationId ?? (status !== 'saved' && status !== 'not_applied' ? uid('app') : undefined);
  return {
    ...job,
    responseEvents: responses,
    status,
    applicationId,
    application: applicationFrom(
      job.application ?? (applicationId ? { applicationId, jobId: job.id, status, createdAt: job.dateAdded, submittedAt: job.dateApplied, confirmedSubmission: job.confirmedSubmission, lastUpdated: job.lastUpdated } : undefined),
      job.id,
      status,
      job.dateApplied,
      job.confirmedSubmission,
      job.lastUpdated || nowIso(),
    ),
    lastUpdated: job.lastUpdated || nowIso(),
  };
}

export function addStatus(job: JobRecord, status: JobStatus, note?: string): JobRecord {
  const eventId = uid('event');
  const at = nowIso();
  const event: StatusEvent = { eventId, id: eventId, timestamp: at, at, status, note };
  return recalc({
    ...job,
    status,
    statusHistory: [...job.statusHistory, event],
    application: job.application ? { ...job.application, status, lastUpdated: at } : undefined,
    lastUpdated: at,
  });
}

export function addResponse(job: JobRecord, input: Omit<ResponseEvent, 'eventId' | 'id' | 'applicationId' | 'eventType' | 'timestamp' | 'at'> & { id?: string; eventId?: string; at?: string; timestamp?: string; type?: ResponseType; eventType?: ResponseType }): JobRecord {
  const eventId = normalizeText(input.eventId ?? input.id) || uid('event');
  const at = parseTimestampInput(input.timestamp ?? input.at) ?? nowIso();
  const type = (input.eventType ?? input.type ?? 'other') as ResponseType;
  const applicationId = job.applicationId ?? job.application?.applicationId ?? job.id;
  const response: ResponseEvent = {
    eventId,
    id: eventId,
    applicationId,
    eventType: type,
    type,
    timestamp: at,
    at,
    source: input.source,
    notes: input.notes,
    reference: input.reference,
    countsAsResponse: input.countsAsResponse ?? type !== 'acknowledgment',
  };
  let status = job.status;
  if (type === 'rejection') status = 'rejected';
  else if (type === 'offer') status = 'offer_received';
  else if (type === 'interview_invitation') status = 'interview_scheduled';
  else if (type === 'assessment_invitation') status = 'assessment';
  else if (response.countsAsResponse && ['applied', 'awaiting_response', 'preparing', 'saved', 'not_applied'].includes(status)) status = 'recruiter_responded';
  const label = type.replaceAll('_', ' ');
  return addStatus({ ...job, responseEvents: [...job.responseEvents, response] }, status, `Response recorded: ${label}`);
}

export function markApplied(job: JobRecord, dateApplied = todayIso()): JobRecord {
  const appliedDate = parseDateInput(dateApplied) ?? todayIso();
  const applicationId = job.applicationId ?? job.application?.applicationId ?? uid('app');
  const applied: JobRecord = {
    ...job,
    dateApplied: appliedDate,
    confirmedSubmission: true,
    applicationId,
    application: {
      applicationId,
      jobId: job.id,
      status: 'applied',
      createdAt: job.application?.createdAt ?? job.dateAdded,
      submittedAt: appliedDate,
      confirmedSubmission: true,
      lastUpdated: nowIso(),
    },
  };
  return addStatus(applied, 'applied', 'Marked as applied');
}

export function transitionJob(job: JobRecord, status: JobStatus, note?: string): JobRecord {
  if (!canTransition(job.status, status)) return job;
  return addStatus(job, status, note ?? `Status changed to ${status.replaceAll('_', ' ')}`);
}

export function mergeJobs(existing: JobRecord[], incoming: JobRecord): { jobs: JobRecord[]; merged: boolean; reason?: string } {
  const inUrl = normalizeUrl(incoming.sourceUrl);
  const idx = existing.findIndex((j) => {
    const sameUrl = Boolean(inUrl && normalizeUrl(j.sourceUrl) === inUrl);
    const sameIdentity = normalizeKey(j.company) === normalizeKey(incoming.company) && normalizeKey(j.title) === normalizeKey(incoming.title);
    return sameUrl || sameIdentity;
  });
  if (idx === -1) return { jobs: [incoming, ...existing], merged: false };
  const current = existing[idx];
  const merged: JobRecord = recalc({
    ...current,
    ...incoming,
    id: current.id,
    applicationId: current.applicationId ?? incoming.applicationId,
    application: current.application ?? incoming.application,
    dateAdded: current.dateAdded || incoming.dateAdded,
    responseEvents: dedupeResponses([...current.responseEvents, ...incoming.responseEvents]),
    statusHistory: dedupeStatusEvents([...current.statusHistory, ...incoming.statusHistory]),
    tags: Array.from(new Set([...current.tags, ...incoming.tags])),
    skills: Array.from(new Set([...current.skills, ...incoming.skills])),
    notes: [current.notes, incoming.notes].filter(Boolean).join('\n').trim(),
  });
  const next = [...existing];
  next[idx] = merged;
  return { jobs: next, merged: true, reason: inUrl ? 'Matched by normalized URL' : 'Matched by company + title' };
}

function dedupeResponses(events: ResponseEvent[]) {
  const seen = new Set<string>();
  return events.filter((event) => {
    const key = `${event.eventType}|${event.timestamp}|${normalizeKey(event.notes)}|${normalizeKey(event.reference)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function dedupeStatusEvents(events: StatusEvent[]) {
  const seen = new Set<string>();
  return events.slice().sort((a, b) => a.timestamp.localeCompare(b.timestamp)).filter((event) => {
    const key = `${event.status}|${event.timestamp}|${normalizeKey(event.note)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function loadJobs(): JobRecord[] {
  try {
    const raw = localStorage.getItem(JOBS_STORAGE_KEY);
    return raw ? normalizeJobRecords(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function saveJobs(jobs: JobRecord[]) {
  localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs));
}

export function loadConnection(): SpreadsheetConnection {
  try {
    const raw = localStorage.getItem(SHEET_STORAGE_KEY);
    return raw ? { ...emptyConnection(), ...JSON.parse(raw) } : emptyConnection();
  } catch {
    return emptyConnection();
  }
}

export function saveConnection(connection: SpreadsheetConnection) {
  localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify(connection));
}

export function statusLabel(status: JobStatus) {
  return status.replaceAll('_', ' ');
}
