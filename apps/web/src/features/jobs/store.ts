import type { JobRecord, JobStatus, ResponseEvent, ResponseType, StatusEvent, EntryMethod, SpreadsheetConnection } from '../../types';
import { normalizeKey, normalizeText, normalizeUrl, nowIso, parseDateInput, safeDomain, todayIso, uid } from './utils';

export const JOBS_STORAGE_KEY = 'direction-jobs-v3';
export const SHEET_STORAGE_KEY = 'direction-sheet-v3';

export type JobDraft = Partial<JobRecord> & { title: string; company: string };

const STATUSES: JobStatus[] = [
  'discovered','saved','not_applied','applied','awaiting_response','responded','assessment',
  'interview_scheduled','interview_completed','rejected','offer_received','offer_accepted','withdrawn','archived',
];
const RESPONSE_TYPES: ResponseType[] = [
  'acknowledgment','first_recruiter_response','second_recruiter_response','additional_recruiter_response',
  'assessment_invitation','interview_invitation','rejection','offer','other',
];
const WORK_MODES = ['Remote','Hybrid','On-site','Not specified'] as const;

export function emptyConnection(): SpreadsheetConnection {
  return { connected: false, syncStatus: 'disconnected', message: 'No Google Spreadsheet connected.' };
}

function normalizeResponseEvent(value: unknown, fallbackApplicationId: string): ResponseEvent | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<ResponseEvent>;
  if (!RESPONSE_TYPES.includes(raw.type as ResponseType)) return null;
  const at = parseDateInput(raw.at) ?? (typeof raw.at === 'string' ? raw.at : nowIso());
  return normalizeResponse({
    id: normalizeText(raw.id) || uid('resp'),
    applicationId: normalizeText(raw.applicationId) || fallbackApplicationId,
    type: raw.type as ResponseType,
    at,
    source: normalizeText(raw.source) || undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    reference: normalizeText(raw.reference) || undefined,
    countsAsResponse: raw.countsAsResponse ?? raw.type !== 'acknowledgment',
  });
}

function normalizeStatusEvent(value: unknown, fallbackStatus: JobStatus): StatusEvent | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<StatusEvent>;
  const status = STATUSES.includes(raw.status as JobStatus) ? raw.status as JobStatus : fallbackStatus;
  return {
    id: normalizeText(raw.id) || uid('evt'),
    at: typeof raw.at === 'string' ? raw.at : nowIso(),
    status,
    note: typeof raw.note === 'string' ? raw.note : undefined,
  };
}

export function normalizeJobRecord(value: unknown): JobRecord | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<JobRecord>;
  const title = normalizeText(raw.title);
  const company = normalizeText(raw.company);
  if (!title || !company) return null;
  const status: JobStatus = STATUSES.includes(raw.status as JobStatus)
    ? raw.status as JobStatus
    : (raw.dateApplied ? 'applied' : 'discovered');
  const workMode = WORK_MODES.includes(raw.workMode as typeof WORK_MODES[number])
    ? raw.workMode as JobRecord['workMode']
    : 'Not specified';
  const id = normalizeText(raw.id) || uid('job');
  const applicationId = normalizeText(raw.applicationId) || undefined;
  const responseEvents = Array.isArray(raw.responseEvents)
    ? raw.responseEvents.map((event) => normalizeResponseEvent(event, applicationId || id)).filter((event): event is ResponseEvent => event !== null)
    : [];
  const statusHistory = Array.isArray(raw.statusHistory)
    ? raw.statusHistory.map((event) => normalizeStatusEvent(event, status)).filter((event): event is StatusEvent => event !== null)
    : [];
  const entryMethod: EntryMethod = raw.entryMethod === 'link' || raw.entryMethod === 'manual' ? raw.entryMethod : (raw.sourceUrl ? 'link' : 'manual');
  return createJob({
    ...raw,
    id,
    applicationId,
    entryMethod,
    title,
    company,
    status,
    workMode,
    responseEvents,
    statusHistory: statusHistory.length ? statusHistory : undefined,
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
  const status: JobStatus = STATUSES.includes(draft.status as JobStatus)
    ? draft.status as JobStatus
    : (draft.dateApplied ? 'applied' : 'discovered');
  const id = draft.id ?? uid('job');
  const applicationId = draft.applicationId ?? (status !== 'discovered' && status !== 'saved' && status !== 'not_applied' ? uid('app') : undefined);
  const record: JobRecord = {
    id,
    applicationId,
    entryMethod,
    title: normalizeText(draft.title),
    company: normalizeText(draft.company),
    location: normalizeText(draft.location) || 'Not specified',
    workMode: WORK_MODES.includes(draft.workMode as typeof WORK_MODES[number])
      ? draft.workMode as JobRecord['workMode']
      : 'Not specified',
    employmentType: normalizeText(draft.employmentType) || 'Not specified',
    salary: normalizeText(draft.salary) || undefined,
    salaryCurrency: normalizeText(draft.salaryCurrency) || undefined,
    postedAt: parseDateInput(draft.postedAt),
    postedLabel: draft.postedLabel || (draft.postedAt ? `Posted ${draft.postedAt}` : 'Posting date unknown'),
    source: normalizeText(draft.source) || (sourceUrl ? safeDomain(sourceUrl) || 'Provided link' : 'Manual entry'),
    sourceUrl,
    verifiedEmployerUrl: draft.verifiedEmployerUrl ? normalizeUrl(draft.verifiedEmployerUrl) ?? draft.verifiedEmployerUrl : undefined,
    jobIdExternal: normalizeText(draft.jobIdExternal) || undefined,
    status,
    dateAdded,
    dateApplied: parseDateInput(draft.dateApplied),
    applicationDeadline: parseDateInput(draft.applicationDeadline),
    confirmedSubmission: Boolean(draft.confirmedSubmission ?? draft.dateApplied),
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
    responseEvents: (draft.responseEvents ?? []).map(normalizeResponse),
    statusHistory: draft.statusHistory?.length ? draft.statusHistory : [{ id: uid('evt'), at: nowIso(), status, note: 'Record created' }],
    lastUpdated: draft.lastUpdated ?? nowIso(),
  };
  return recalc(record);
}

function normalizeResponse(event: ResponseEvent): ResponseEvent {
  return {
    ...event,
    id: event.id || uid('resp'),
    at: event.at || nowIso(),
    countsAsResponse: event.countsAsResponse ?? !['acknowledgment'].includes(event.type),
  };
}

export function recalc(job: JobRecord): JobRecord {
  const responses = [...job.responseEvents].sort((a,b)=>a.at.localeCompare(b.at)).map(normalizeResponse);
  const hasMeaningful = responses.some((r) => r.countsAsResponse);
  const rejected = responses.some((r) => r.type === 'rejection') || job.status === 'rejected';
  const interview = responses.some((r) => r.type === 'interview_invitation') || job.status === 'interview_scheduled' || job.status === 'interview_completed';
  const offer = responses.some((r) => r.type === 'offer') || job.status === 'offer_received' || job.status === 'offer_accepted';
  let status = job.status;
  if (rejected) status = 'rejected';
  else if (offer) status = job.status === 'offer_accepted' ? 'offer_accepted' : 'offer_received';
  else if (interview) status = job.status === 'interview_completed' ? 'interview_completed' : 'interview_scheduled';
  else if (hasMeaningful && ['applied','awaiting_response','responded'].includes(status)) status = 'responded';
  else if (job.dateApplied && status === 'discovered') status = 'applied';
  return { ...job, responseEvents: responses, status, lastUpdated: nowIso() };
}

export function addStatus(job: JobRecord, status: JobStatus, note?: string): JobRecord {
  const event: StatusEvent = { id: uid('evt'), at: nowIso(), status, note };
  return recalc({ ...job, status, statusHistory: [...job.statusHistory, event], lastUpdated: nowIso() });
}

export function addResponse(job: JobRecord, input: Omit<ResponseEvent, 'id'|'applicationId'> & { id?: string }): JobRecord {
  const response: ResponseEvent = normalizeResponse({ ...input, id: input.id ?? uid('resp'), applicationId: job.applicationId ?? job.id });
  const next = { ...job, responseEvents: [...job.responseEvents, response] };
  let status = next.status;
  if (response.type === 'rejection') status = 'rejected';
  else if (response.type === 'offer') status = 'offer_received';
  else if (response.type === 'interview_invitation') status = 'interview_scheduled';
  else if (response.type === 'assessment_invitation') status = 'assessment';
  else if (response.countsAsResponse && ['applied','awaiting_response','discovered','saved','not_applied'].includes(status)) status = 'responded';
  const label = response.type.replaceAll('_', ' ');
  return addStatus({ ...next, status }, status, `Response recorded: ${label}`);
}

export function markApplied(job: JobRecord, dateApplied = todayIso()): JobRecord {
  const applied = { ...job, dateApplied: parseDateInput(dateApplied) ?? dateApplied, confirmedSubmission: true, applicationId: job.applicationId ?? uid('app') };
  return addStatus(applied, 'applied', 'Marked as applied');
}

export function mergeJobs(existing: JobRecord[], incoming: JobRecord): { jobs: JobRecord[]; merged: boolean; reason?: string } {
  const inUrl = normalizeUrl(incoming.sourceUrl);
  const idx = existing.findIndex((j) => (inUrl && normalizeUrl(j.sourceUrl) === inUrl) || (normalizeKey(j.company) === normalizeKey(incoming.company) && normalizeKey(j.title) === normalizeKey(incoming.title) && (!!j.sourceUrl === !!incoming.sourceUrl)));
  if (idx === -1) return { jobs: [incoming, ...existing], merged: false };
  const current = existing[idx];
  const merged: JobRecord = recalc({
    ...current,
    ...incoming,
    id: current.id,
    applicationId: current.applicationId ?? incoming.applicationId,
    dateAdded: current.dateAdded || incoming.dateAdded,
    responseEvents: dedupeResponses([...current.responseEvents, ...incoming.responseEvents]),
    statusHistory: [...current.statusHistory, ...incoming.statusHistory].sort((a,b)=>a.at.localeCompare(b.at)),
    tags: Array.from(new Set([...current.tags, ...incoming.tags])),
    skills: Array.from(new Set([...current.skills, ...incoming.skills])),
    notes: [current.notes, incoming.notes].filter(Boolean).join('\n').trim(),
  });
  const next = [...existing]; next[idx] = merged;
  return { jobs: next, merged: true, reason: inUrl ? 'Matched by normalized URL' : 'Matched by company + title' };
}

function dedupeResponses(events: ResponseEvent[]) {
  const seen = new Set<string>();
  return events.filter((e) => {
    const k = `${e.type}|${e.at}|${normalizeKey(e.notes)}|${normalizeKey(e.reference)}`;
    if (seen.has(k)) return false; seen.add(k); return true;
  });
}

export function loadJobs(): JobRecord[] {
  try {
    const raw = localStorage.getItem(JOBS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeJobRecords(JSON.parse(raw));
  } catch { return []; }
}

export function saveJobs(jobs: JobRecord[]) { localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs)); }
export function loadConnection(): SpreadsheetConnection {
  try { const raw = localStorage.getItem(SHEET_STORAGE_KEY); return raw ? { ...emptyConnection(), ...JSON.parse(raw) } : emptyConnection(); } catch { return emptyConnection(); }
}
export function saveConnection(c: SpreadsheetConnection) { localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify(c)); }

export function statusLabel(status: JobStatus) { return status.replaceAll('_', ' '); }

