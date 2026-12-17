import type { JobInput } from '@direction/schemas';
import { getGoogleAccessToken } from './googleAuth';

const headers = ['Source Job ID', 'Title', 'Company', 'Location', 'Employment Type', 'Source URL', 'Posted At', 'Description', 'Imported At'];
export async function appendJobsToGoogleSheets(jobs: JobInput[]): Promise<void> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
  const accessToken = await getGoogleAccessToken();
  if (!spreadsheetId || !accessToken || jobs.length === 0) return;
  const range = encodeURIComponent('Jobs!A:I');
  const values = jobs.map((job) => [job.sourceJobId ?? '', job.title, job.company, job.location ?? '', job.employmentType ?? '', job.sourceUrl, job.postedAt ?? '', job.description ?? '', new Date().toISOString()]);
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ majorDimension: 'ROWS', values: [headers, ...values] }), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status}`);
}
