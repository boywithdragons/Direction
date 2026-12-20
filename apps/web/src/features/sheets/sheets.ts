import type { JobRecord, SpreadsheetConnection } from '../../types';
import { DEFAULT_HEADERS, suggestMapping, jobToRow, rowToJob, DIRECTION_FIELDS } from './mapping';
import { nowIso, parseDateInput, safeDomain, uid } from '../jobs/utils';
import { addResponse, createJob } from '../jobs/store';

const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly openid email';
const WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets openid email';
let session: { accessToken: string; scope: 'readonly' | 'readwrite'; expires: number; email?: string } | undefined;

function getClientId() { return (import.meta as any).env.VITE_GOOGLE_CLIENT_ID as string | undefined; }

export function hasGoogleConfig() { return Boolean(getClientId()); }

export async function loadGis(): Promise<void> {
  if ((window as any).google?.accounts?.oauth2) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-gis]') as HTMLScriptElement | null;
    if (existing) { existing.addEventListener('load', () => resolve(), { once: true }); existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), { once: true }); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true; s.dataset.gis = 'true';
    s.onload = () => resolve(); s.onerror = () => reject(new Error('Failed to load Google Identity Services.'));
    document.head.appendChild(s);
  });
}

export async function requestAccessToken(prompt: '' | 'consent' = '', mode: 'readonly' | 'readwrite' = 'readwrite'): Promise<{ accessToken: string; email?: string; scope: 'readonly' | 'readwrite' }> {
  const clientId = getClientId();
  if (!clientId) throw new Error('Missing VITE_GOOGLE_CLIENT_ID. Add it to a local .env (never commit secrets).');
  if (!prompt && session && session.expires > Date.now() && (mode === 'readonly' || session.scope === mode)) return session;
  await loadGis();
  const token: string = await new Promise((resolve, reject) => {
    const client = (window as any).google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: mode === 'readonly' ? READ_SCOPE : WRITE_SCOPE,
      error_callback: () => reject(new Error('Google sign-in was closed or blocked. Reconnect the spreadsheet and try again.')),
      callback: (resp: any) => {
        if (!resp?.access_token) return reject(new Error(resp?.error_description || 'Google authorization failed.'));
        if (mode === 'readwrite' && !String(resp.scope).split(' ').includes(WRITE_SCOPE.split(' ')[0])) return reject(new Error('Google Sheets write permission is required to save jobs.'));
        session = { accessToken: resp.access_token, scope: mode, expires: Date.now() + (Number(resp.expires_in) - 60) * 1000 };
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt });
  });
  let email: string | undefined;
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) { const j = await r.json(); email = j.email; }
  } catch { /* ignore */ }
  if (session?.accessToken === token) session.email = email;
  return { accessToken: token, email, scope: mode };
}

function sheetsApi(token: string) {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  return {
    async get(path: string) {
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, { headers });
      if (!r.ok) throw new Error(await friendlySheetsError(r));
      return r.json();
    },
    async post(path: string, body: any) {
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(await friendlySheetsError(r));
      return r.json();
    },
    async valuesGet(spreadsheetId: string, range: string) {
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`, { headers });
      if (!r.ok) throw new Error(await friendlySheetsError(r));
      return r.json();
    },
    async valuesUpdate(spreadsheetId: string, range: string, values: string[][]) {
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`, { method: 'PUT', headers, body: JSON.stringify({ values }) });
      if (!r.ok) throw new Error(await friendlySheetsError(r));
      return r.json();
    },
    async clear(spreadsheetId: string, range: string) {
      const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`, { method: 'POST', headers, body: '{}' });
      if (!r.ok) throw new Error(await friendlySheetsError(r));
      return r.json();
    },
  };
}

async function friendlySheetsError(r: Response) {
  let detail = '';
  try { const j = await r.json(); detail = j?.error?.message || JSON.stringify(j); } catch { detail = await r.text().catch(()=>''); }
  if (r.status === 401 || r.status === 403) return `Google Sheets access was denied (${r.status}). Check account access and permissions. ${detail}`;
  if (r.status === 404) return `Spreadsheet not found. Check the URL/ID and that the signed-in account has access. ${detail}`;
  return `Google Sheets request failed (${r.status}). ${detail}`;
}

export function parseSpreadsheetId(input: string): string | null {
  const v = input.trim();
  const m = v.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(v)) return v;
  return null;
}

export async function inspectSpreadsheet(token: string, spreadsheetId: string) {
  const api = sheetsApi(token);
  const meta = await api.get(`${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties`);
  const sheets = (meta.sheets ?? []).map((s: any) => s.properties?.title).filter(Boolean) as string[];
  const target = sheets.includes('Applications') ? 'Applications' : sheets.includes('Jobs') ? 'Jobs' : sheets[0];
  let headers: string[] = [];
  let rows: string[][] = [];
  if (target) {
    const values = await api.valuesGet(spreadsheetId, `${target}!A1:ZZ5000`);
    const grid = (values.values ?? []) as string[][];
    headers = (grid[0] ?? []).map((h) => String(h ?? ''));
    rows = grid.slice(1);
  }
  return { title: meta.properties?.title as string | undefined, sheets, targetSheet: target, headers, rows };
}

export async function ensureHeaders(token: string, spreadsheetId: string, sheetName: string, existingHeaders: string[]) {
  const api = sheetsApi(token);
  const missing = DEFAULT_HEADERS.filter((h) => !existingHeaders.includes(h));
  if (missing.length === 0) return { headers: existingHeaders, added: [] as string[] };
  const merged = [...existingHeaders, ...missing];
  await api.valuesUpdate(spreadsheetId, `${sheetName}!A1:${colLetter(merged.length)}1`, [merged]);
  return { headers: merged, added: missing };
}

function colLetter(n: number) { let s=''; while(n>0){ const m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=Math.floor((n-1)/26);} return s; }

export function rowsToJobs(headers: string[], rows: string[][], mapping: Record<string,string>) {
  return rows.map((row) => {
    const partial = rowToJob(headers, row, mapping);
    const base = createJob({
      id: partial.id || uid('job'),
      applicationId: partial.applicationId,
      company: partial.company || 'Unknown company',
      title: partial.title || 'Untitled role',
      sourceUrl: partial.sourceUrl,
      employmentType: partial.employmentType,
      salary: partial.salary,
      dateApplied: partial.dateApplied,
      status: (partial.status as any) || (partial.dateApplied ? 'applied' : 'saved'),
      location: partial.location,
      workMode: partial.workMode as any,
      source: partial.source || (partial.sourceUrl ? safeDomain(partial.sourceUrl) : 'Spreadsheet import'),
      dateAdded: partial.dateAdded,
      postedAt: partial.postedAt,
      followUpDate: partial.followUpDate,
      nextAction: partial.nextAction,
      recruiterName: partial.recruiterName,
      recruiterContact: partial.recruiterContact,
      description: partial.description,
      skills: partial.skills,
      tags: partial.tags,
      notes: partial.notes,
      archived: partial.archived,
      confirmedSubmission: partial.confirmedSubmission,
      lastUpdated: partial.lastUpdated || nowIso(),
      entryMethod: partial.sourceUrl ? 'link' : 'manual',
    });
    const first = (mapping.firstResponseDate ? row[headers.indexOf(mapping.firstResponseDate)] : '') || '';
    const second = (mapping.secondResponseDate ? row[headers.indexOf(mapping.secondResponseDate)] : '') || '';
    const rej = (mapping.rejectionDate ? row[headers.indexOf(mapping.rejectionDate)] : '') || '';
    let imported = base;
    const firstAt = parseDateInput(first) ?? (first ? new Date(first + 'T00:00:00Z').toISOString() : '');
    const secondAt = parseDateInput(second) ?? (second ? new Date(second + 'T00:00:00Z').toISOString() : '');
    const rejAt = parseDateInput(rej) ?? (rej ? new Date(rej + 'T00:00:00Z').toISOString() : '');
    if (firstAt && !Number.isNaN(new Date(firstAt).getTime())) imported = addResponse(imported, { type: 'first_recruiter_response', timestamp: firstAt, eventType: 'first_recruiter_response', at: firstAt, countsAsResponse: true });
    if (secondAt && !Number.isNaN(new Date(secondAt).getTime())) imported = addResponse(imported, { type: 'second_recruiter_response', timestamp: secondAt, eventType: 'second_recruiter_response', at: secondAt, countsAsResponse: true });
    if (rejAt && !Number.isNaN(new Date(rejAt).getTime())) imported = addResponse(imported, { type: 'rejection', timestamp: rejAt, eventType: 'rejection', at: rejAt, countsAsResponse: true, notes: (mapping.rejectionReason ? row[headers.indexOf(mapping.rejectionReason)] : '') || undefined });
    return imported;
  });
}

export async function pushJobsToSheet(token: string, connection: SpreadsheetConnection, jobs: JobRecord[]) {
  if (!connection.spreadsheetId) throw new Error('No spreadsheet connected.');
  const api = sheetsApi(token);
  const meta = await inspectSpreadsheet(token, connection.spreadsheetId);
  const sheetName = meta.targetSheet || 'Applications';
  let headers = meta.headers.length ? meta.headers : DEFAULT_HEADERS;
  const mapping = { ...suggestMapping(headers), ...(connection.mapping ?? {}) };
  const ensured = await ensureHeaders(token, connection.spreadsheetId, sheetName, headers);
  headers = ensured.headers;
  const values = [headers, ...jobs.map((j) => jobToRow(j, headers, mapping))];
  await api.clear(connection.spreadsheetId, `${sheetName}!A:ZZ`);
  await api.valuesUpdate(connection.spreadsheetId, `${sheetName}!A1:${colLetter(headers.length)}${Math.max(1, values.length)}`, values);
  return { headers, mapping, sheetName, title: meta.title };
}

export async function pullJobsFromSheet(token: string, connection: SpreadsheetConnection) {
  if (!connection.spreadsheetId) throw new Error('No spreadsheet connected.');
  const meta = await inspectSpreadsheet(token, connection.spreadsheetId);
  const sheetName = meta.targetSheet || 'Applications';
  const headers = meta.headers.length ? meta.headers : DEFAULT_HEADERS;
  const mapping = { ...suggestMapping(headers), ...(connection.mapping ?? {}) };
  const jobs = rowsToJobs(headers, meta.rows, mapping);
  return { jobs, headers, mapping, sheetName, title: meta.title, sheets: meta.sheets };
}

export { suggestMapping };

export async function saveSheetJob(connection: SpreadsheetConnection, job: JobRecord) {
  const id = connection.spreadsheetId;
  if (!id || !connection.connected || !connection.mappingConfirmed) throw new Error('Connect your tracker and confirm its columns before saving.');
  const { accessToken } = await requestAccessToken('', 'readwrite');
  const api = sheetsApi(accessToken);
  const meta = await inspectSpreadsheet(accessToken, id);
  const sheet = "'" + meta.targetSheet!.replace(/'/g, "''") + "'";
  const { headers } = await ensureHeaders(accessToken, id, sheet, meta.headers);
  const mapping = { ...suggestMapping(headers), ...connection.mapping };
  const key = headers.indexOf(mapping.id);
  if (key < 0) throw new Error('Map Job ID before saving.');
  const index = meta.rows.findIndex(row => row[key] === job.id);
  const row = jobToRow(job, headers, mapping);
  if (index < 0) {
    await api.post(encodeURIComponent(id) + '/values/' + encodeURIComponent(sheet + '!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { values: [row] });
  } else {
    const data = headers.flatMap((header, i) => Object.values(mapping).includes(header) ? [{ range: sheet + '!' + colLetter(i + 1) + (index + 2), values: [[row[i]]] }] : []);
    await api.post(encodeURIComponent(id) + '/values:batchUpdate', { valueInputOption: 'RAW', data });
  }
}

