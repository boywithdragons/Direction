/**
 * Deterministic backup validation/normalization and spreadsheet-compatible CSV.
 */
import type { JobRecord } from '../../types';
import { DEFAULT_HEADERS, DIRECTION_FIELDS, jobToRow } from '../sheets/mapping';
import { normalizeJobRecords } from './store';
import { normalizeUrl, normalizeKey, toCsv } from './utils';

export const TRACKER_COLUMNS = [
  'Company Name', 'Job Profile', 'Job Link', 'Type', 'Salary Offered', 'Date Applied',
  'Got Reply?', 'Column 1', 'Response Date', 'Status', 'Followed Up?',
  'Interview Invited?', '2nd Round Interview', '3rd Round Interview', 'Final Interview',
] as const;

export interface BackupValidation {
  ok: boolean;
  jobs: JobRecord[];
  errors: string[];
  skipped: number;
}

export function validateBackup(text: string): BackupValidation {
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, jobs: [], errors: ['Backup file is not valid JSON.'], skipped: 0 };
  }
  let raw: unknown = parsed;
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>;
    if (obj.schemaVersion !== undefined && obj.schemaVersion !== 1) errors.push(`Unsupported backup schemaVersion: ${String(obj.schemaVersion)}`);
    raw = obj.jobs;
  }
  if (!Array.isArray(raw)) {
    return { ok: false, jobs: [], errors: [...errors, 'Backup must contain a jobs array.'], skipped: 0 };
  }
  const jobs = normalizeJobRecords(raw);
  const skipped = raw.length - jobs.length;
  if (skipped > 0) errors.push(`Skipped ${skipped} invalid record(s).`);
  const duplicates = countBackupDuplicates(jobs);
  if (duplicates > 0) errors.push(`${duplicates} duplicate record(s) detected by URL or company/title.`);
  if (jobs.length === 0) errors.push('No valid job records were found.');
  return { ok: jobs.length > 0, jobs, errors, skipped };
}

export function countBackupDuplicates(jobs: JobRecord[]): number {
  const seen = new Set<string>();
  let count = 0;
  for (const job of jobs) {
    const urlKey = normalizeUrl(job.sourceUrl);
    const key = urlKey ? `url:${normalizeKey(urlKey)}` : `identity:${normalizeKey(job.company)}|${normalizeKey(job.title)}`;
    if (seen.has(key)) count += 1;
    else seen.add(key);
  }
  return count;
}

export function trackerCsv(jobs: JobRecord[]): string {
  const rows = jobs.map((job) => {
    const meaningful = job.responseEvents.filter((event) => event.countsAsResponse && event.eventType !== 'acknowledgment').sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    return {
      'Company Name': job.company,
      'Job Profile': job.title,
      'Job Link': job.sourceUrl ?? '',
      'Type': job.employmentType,
      'Salary Offered': job.salary ?? '',
      'Date Applied': job.dateApplied ?? '',
      'Got Reply?': meaningful.length > 0 ? 'Yes' : 'No',
      'Column 1': '',
      'Response Date': meaningful[0]?.timestamp.slice(0, 10) ?? '',
      'Status': job.status.replaceAll('_', ' '),
      'Followed Up?': job.followUpDate ? 'Yes' : 'No',
      'Interview Invited?': meaningful.some((e) => e.eventType === 'interview_invitation') ? 'Yes' : 'No',
      '2nd Round Interview': '',
      '3rd Round Interview': '',
      'Final Interview': '',
    };
  });
  return toCsv(rows, [...TRACKER_COLUMNS]);
}

/** Full column snapshot in the same order used for a DIRECTION-managed sheet. */
export function spreadsheetSnapshotCsv(jobs: JobRecord[]): string {
  const headers = [...DEFAULT_HEADERS];
  const mapping = Object.fromEntries(DIRECTION_FIELDS.map(([field, header]) => [field, header]));
  const rows = jobs.map((job) => jobToRow(job, headers, mapping));
  return toCsv(rows.map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i]]))), headers);
}
