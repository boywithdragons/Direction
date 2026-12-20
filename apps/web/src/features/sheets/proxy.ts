import type { JobRecord } from '../../types';
import type { Session } from '../auth/session';
import { isKnownUser, USER_TABS } from '../auth/session';
import { TRACKER_COLUMNS } from '../jobs/backup';
import { createJob, normalizeJobRecord } from '../jobs/store';
import { jobToRow } from './mapping';

export interface SheetSnapshot { jobs: JobRecord[]; revision: string }
export interface SheetGateway {
  read(session: Session): Promise<SheetSnapshot>;
  write(session: Session, jobs: JobRecord[], revision: string): Promise<string>;
}
const endpoint = () => import.meta.env.VITE_SHEETS_PROXY_URL as string | undefined;
const rawRows = new Map<string, string[]>();
const fieldNames = ['company','title','sourceUrl','employmentType','salary','dateApplied','gotReply','column1','firstResponseDate','status','followedUp','interviewInvited','secondRound','thirdRound','finalInterview'] as const;
const mapping = Object.fromEntries(TRACKER_COLUMNS.map((header, index) => [fieldNames[index], header]));
const marker = /\n\[\[DIRECTION:v1:([A-Za-z0-9+/=]+)\]\]$/;

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const url = endpoint();
  if (!url) throw new Error('Set VITE_SHEETS_PROXY_URL to the deployed Apps Script web app URL.');
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
  if (!response.ok) throw new Error(`Sync service returned HTTP ${response.status}.`);
  const data = await response.json();
  if (!data.ok) throw new Error(data.error || 'Sync service rejected the request.');
  return data as T;
}

function encodeMetadata(job: JobRecord, existing: string): string {
  const plain = existing.replace(marker, '');
  const bytes = new TextEncoder().encode(JSON.stringify(job));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `${plain}\n[[DIRECTION:v1:${btoa(binary)}]]`;
}

function decodeMetadata(value: string): JobRecord | null {
  const match = value.match(marker);
  if (!match) return null;
  try {
    const binary = atob(match[1]);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    return normalizeJobRecord(JSON.parse(new TextDecoder().decode(bytes)));
  } catch { return null; }
}

function rowId(username: string, index: number, row: string[]): string {
  const identity = `${username}:${index}:${row[0]}:${row[1]}:${row[2]}`;
  let hash = 2166136261;
  for (const char of identity) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return `sheet-${(hash >>> 0).toString(16)}`;
}

export async function login(username: string, password: string): Promise<Session> {
  if (!isKnownUser(username)) throw new Error('Invalid username or password.');
  const data = await call<{ ok: true; token: string; tab: string }>({ action: 'login', username, password });
  if (data.tab !== USER_TABS[username] || !data.token) throw new Error('Invalid server account mapping.');
  return { username, tab: data.tab, token: data.token };
}

export async function pullSnapshot(session: Session): Promise<SheetSnapshot> {
  const data = await call<{ ok: true; rows: string[][]; revision: string }>({ action: 'read', username: session.username, tab: session.tab, token: session.token });
  if (!Array.isArray(data.rows) || typeof data.revision !== 'string') throw new Error('Invalid sheet response.');
  for (const key of rawRows.keys()) if (key.startsWith(`${session.username}:`)) rawRows.delete(key);
  const jobs = data.rows.map((row, index) => {
    if (!Array.isArray(row)) throw new Error('Invalid tracker row.');
    const embedded = decodeMetadata(row[7] || '');
    const job = embedded ?? createJob({ id: rowId(session.username, index, row), company: row[0] || 'Unknown company', title: row[1] || 'Untitled role', sourceUrl: row[2] || undefined, employmentType: row[3] || 'Not specified', salary: row[4] || undefined, dateApplied: row[5] || undefined, status: row[9] as JobRecord['status'] });
    rawRows.set(`${session.username}:${job.id}`, row.slice());
    return job;
  });
  return { jobs, revision: data.revision };
}

export async function pushJobs(session: Session, jobs: JobRecord[], revision: string): Promise<string> {
  if (!revision) throw new Error('Sync the sheet before editing.');
  const rows = jobs.map(job => {
    const row = jobToRow(job, [...TRACKER_COLUMNS], mapping);
    const original = rawRows.get(`${session.username}:${job.id}`);
    if (original) for (const column of [6, 8, 10, 11, 12, 13, 14]) if (!row[column] || row[column] === 'No') row[column] = original[column] || row[column];
    row[7] = encodeMetadata(job, original?.[7] || '');
    return original ? [...row, ...original.slice(15)] : row;
  });
  const data = await call<{ ok: true; revision: string }>({ action: 'write', username: session.username, tab: session.tab, token: session.token, revision, headers: TRACKER_COLUMNS, rows });
  if (!data.revision) throw new Error('Sync service did not confirm a revision.');
  jobs.forEach((job, index) => rawRows.set(`${session.username}:${job.id}`, rows[index]));
  return data.revision;
}

export async function logout(session: Session) {
  for (const key of rawRows.keys()) if (key.startsWith(`${session.username}:`)) rawRows.delete(key);
  await call({ action: 'logout', username: session.username, tab: session.tab, token: session.token });
}

/** The active gateway. A published read-only transport can implement SheetGateway separately. */
export const sheetGateway: SheetGateway = { read: pullSnapshot, write: pushJobs };
