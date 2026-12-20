import { describe, expect, it } from 'vitest';
import { csvEscape, isDueOrOverdue, normalizeKey, normalizeUrl, parseDateInput, toCsv } from '../src/features/jobs/utils';
import {
  addResponse, addStatus, canTransition, createJob, JOB_STATUSES, markApplied,
  mergeJobs, nextStatuses, normalizeJobRecords, transitionJob,
} from '../src/features/jobs/store';
import { computeMetrics } from '../src/features/analytics/metrics';
import {
  extractDeterministic, findJobPosting, getCanonicalUrl, getMetaContent, parseJsonLdBlocks,
} from '../src/features/jobs/extraction';
import { suggestMapping, jobToRow, rowToJob, DIRECTION_FIELDS, DEFAULT_HEADERS } from '../src/features/sheets/mapping';
import { nextRetry, dueRetries, detectConflict } from '../src/features/jobs/sync';
import {
  countBackupDuplicates, spreadsheetSnapshotCsv, trackerCsv, TRACKER_COLUMNS, validateBackup,
} from '../src/features/jobs/backup';

const baseJob = () => createJob({ title: 'Engineer', company: 'Acme', location: 'Remote', sourceUrl: 'https://example.com/jobs/1' });

describe('URL validation and normalization', () => {
  it('accepts http(s) and rejects other protocols', () => {
    expect(normalizeUrl('https://Example.com/job/?utm_source=x#top')).toBe('https://example.com/job');
    expect(normalizeUrl('http://example.com/job')).toBe('http://example.com/job');
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('file:///etc/passwd')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });

  it('normalizes keys for duplicate detection', () => {
    expect(normalizeKey('  Acme   Corp ')).toBe('acme corp');
    expect(normalizeKey('Senior Engineer')).toBe('senior engineer');
  });
});

describe('duplicate detection', () => {
  it('merges by normalized URL and by company/title', () => {
    const first = baseJob();
    const urlDup = createJob({ title: 'Different title', company: 'Other', sourceUrl: 'https://example.com/jobs/1?utm_source=mail' });
    expect(mergeJobs([first], urlDup).merged).toBe(true);
    const manual = createJob({ title: 'Engineer', company: 'Acme', entryMethod: 'manual' });
    expect(mergeJobs([first], manual).merged).toBe(true);
    const distinct = createJob({ title: 'Designer', company: 'Beta', entryMethod: 'manual' });
    expect(mergeJobs([first], distinct).merged).toBe(false);
  });

  it('reports duplicate rows in a backup', () => {
    const job = baseJob();
    expect(countBackupDuplicates([job, { ...job, id: 'different-id' }])).toBe(1);
  });
});

describe('JSON-LD and metadata extraction', () => {
  const html = `<html><head>
    <title>Engineer - Acme</title>
    <link rel="canonical" href="https://acme.test/jobs/10">
    <meta property="og:site_name" content="Acme Careers">
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"x"},{"@type":"JobPosting","title":"Senior Engineer","hiringOrganization":{"name":"Acme"},"jobLocation":{"address":{"addressLocality":"Austin","addressRegion":"TX"}},"employmentType":"FULL_TIME","datePosted":"2026-01-02","baseSalary":{"currency":"USD","value":{"minValue":"100000","maxValue":"140000"}},"description":"<p>Build things</p>"}]}</script>
  </head></html>`;

  it('parses JSON-LD graph and selects JobPosting', () => {
    const nodes = parseJsonLdBlocks(html);
    expect(nodes.length).toBe(2);
    expect(findJobPosting(nodes)?.title).toBe('Senior Engineer');
  });

  it('extracts canonical URL and Open Graph metadata', () => {
    expect(getCanonicalUrl(html)).toBe('https://acme.test/jobs/10');
    expect(getMetaContent(html, 'property', 'og:site_name')).toBe('Acme Careers');
  });

  it('extracts explicit fields without inventing values', () => {
    const result = extractDeterministic(html, 'https://acme.test/jobs/10?utm_source=x');
    expect(result.source).toBe('jsonld');
    expect(result.fields).toMatchObject({
      title: 'Senior Engineer',
      company: 'Acme',
      location: 'Austin, TX',
      salary: '100000 - 140000',
      currency: 'USD',
      postedAt: '2026-01-02',
      employmentType: 'FULL_TIME',
      canonicalUrl: 'https://acme.test/jobs/10',
      sourcePlatform: 'acme.test',
    });
    expect(result.fields.description).toContain('Build things');
  });

  it('falls back to metadata only when metadata exists', () => {
    const metaOnly = '<html><head><title>Backend Engineer</title><meta property="og:site_name" content="Beta"></head></html>';
    const result = extractDeterministic(metaOnly, 'https://beta.test/j/1');
    expect(result.source).toBe('metadata');
    expect(result.fields.title).toBe('Backend Engineer');
    expect(result.fields.company).toBe('Beta');
    expect(result.fields.salary).toBeUndefined();
  });

  it('returns explicit warnings for blocked/empty extraction', () => {
    const result = extractDeterministic('<html><head></head></html>', 'https://x.test/j');
    expect(result.source).toBe('none');
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.fields.title).toBeUndefined();
  });
});

describe('metrics and response counting', () => {
  it('is zero for an empty workspace', () => {
    const metrics = computeMetrics([]);
    expect(metrics).toMatchObject({
      submitted: 0, firstResponses: 0, secondResponses: 0, totalResponded: 0,
      rejected: 0, awaiting: 0, interviews: 0, offers: 0, followUpsDue: 0,
    });
    expect(metrics.discovered.total).toBe(0);
  });

  it('counts meaningful responses and excludes acknowledgments', () => {
    let job = markApplied(baseJob(), '2026-01-01');
    job = addResponse(job, { type: 'acknowledgment', at: '2026-01-02T00:00:00.000Z', countsAsResponse: false });
    expect(computeMetrics([job]).totalResponded).toBe(0);
    job = addResponse(job, { type: 'first_recruiter_response', at: '2026-01-03T00:00:00.000Z', countsAsResponse: true });
    expect(computeMetrics([job]).firstResponses).toBe(1);
    job = addResponse(job, { type: 'second_recruiter_response', at: '2026-01-04T00:00:00.000Z', countsAsResponse: true });
    expect(computeMetrics([job]).secondResponses).toBe(1);
  });

  it('counts interviews, offers, and rejections from events', () => {
    let job = markApplied(baseJob(), '2026-01-01');
    job = addResponse(job, { type: 'interview_invitation', at: '2026-01-05T00:00:00.000Z', countsAsResponse: true });
    job = addResponse(job, { type: 'offer', at: '2026-01-06T00:00:00.000Z', countsAsResponse: true });
    const metrics = computeMetrics([job]);
    expect(metrics.interviews).toBe(1);
    expect(metrics.offers).toBe(1);
    expect(metrics.rejected).toBe(0);
  });

  it('counts unique applications even when duplicate events exist', () => {
    const first = markApplied(baseJob(), '2026-01-01');
    const second = { ...first, id: 'job_2', applicationId: 'app_2' };
    expect(computeMetrics([first, second]).submitted).toBe(2);
  });
});

describe('data model and lifecycle', () => {
  it('uses the exact required lifecycle values', () => {
    expect(JOB_STATUSES).toEqual([
      'not_applied', 'saved', 'preparing', 'applied', 'awaiting_response', 'recruiter_responded',
      'assessment', 'interview_scheduled', 'interview_completed', 'rejected', 'offer_received',
      'offer_accepted', 'withdrawn', 'archived',
    ]);
  });

  it('persists status changes as timestamped events with stable IDs', () => {
    const job = addStatus(baseJob(), 'preparing', 'Started application');
    const event = job.statusHistory.at(-1)!;
    expect(event.status).toBe('preparing');
    expect(event.note).toBe('Started application');
    expect(event.eventId).toBe(event.id);
    expect(event.timestamp).toBe(event.at);
    expect(Number.isNaN(Date.parse(event.timestamp))).toBe(false);
  });

  it('creates typed application and event identifiers when applied', () => {
    const saved = baseJob();
    expect(saved.dateApplied).toBeUndefined();
    expect(saved.applicationId).toBeUndefined();
    const applied = markApplied(saved, '2026-02-01');
    expect(applied.dateApplied).toBe('2026-02-01');
    expect(applied.confirmedSubmission).toBe(true);
    expect(applied.applicationId).toMatch(/^app_/);
    expect(applied.application).toMatchObject({
      applicationId: applied.applicationId,
      jobId: applied.id,
      status: 'applied',
      confirmedSubmission: true,
    });
    const response = addResponse(applied, { type: 'first_recruiter_response', at: '2026-02-03T00:00:00.000Z', countsAsResponse: true, notes: 'Phone screen' });
    const event = response.responseEvents.at(-1)!;
    expect(event.eventId).toBe(event.id);
    expect(event.eventType).toBe(event.type);
    expect(event.timestamp).toBe(event.at);
    expect(event.applicationId).toBe(applied.applicationId);
    expect(event.reference).toBeUndefined();
  });

  it('allows only deterministic forward transitions', () => {
    const saved = baseJob();
    expect(canTransition(saved.status, 'preparing')).toBe(true);
    expect(nextStatuses('saved')).toContain('applied');
    expect(transitionJob(saved, 'preparing').status).toBe('preparing');
    expect(transitionJob(saved, 'offer_accepted')).toBe(saved);
  });

  it('never marks applied when opening a URL alone', () => {
    const job = baseJob();
    expect(job.confirmedSubmission).toBe(false);
    expect(job.dateApplied).toBeUndefined();
    expect(job.applicationId).toBeUndefined();
  });
});

describe('follow-up calculation', () => {
  it('parses dates and detects due follow-ups', () => {
    expect(parseDateInput('01/15/2026')).toBe('2026-01-15');
    expect(parseDateInput('2026-02-30')).toBeUndefined();
    expect(isDueOrOverdue('2000-01-01')).toBe(true);
    expect(isDueOrOverdue('2999-01-01')).toBe(false);
  });
});

describe('CSV export and formula-injection protection', () => {
  it('escapes formula-leading cells', () => {
    expect(csvEscape('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvEscape('@evil')).toBe("'@evil");
    expect(csvEscape('+1+1')).toBe("'+1+1");
    expect(toCsv([{ a: '=1+1', b: 'plain' }], ['a', 'b'])).toBe("a,b\n'=1+1,plain");
  });

  it('exports tracker columns in exact order', () => {
    const csv = trackerCsv([baseJob()]);
    expect(csv.split('\n')[0]).toBe(TRACKER_COLUMNS.join(','));
    expect(TRACKER_COLUMNS).toHaveLength(15);
    expect(TRACKER_COLUMNS[0]).toBe('Company Name');
    expect(TRACKER_COLUMNS[14]).toBe('Final Interview');
  });

  it('exports a full spreadsheet snapshot using managed headers', () => {
    const csv = spreadsheetSnapshotCsv([baseJob()]);
    expect(csv.split('\n')[0]).toBe(DEFAULT_HEADERS.join(','));
    expect(DEFAULT_HEADERS.slice(0, 15)).toEqual([...TRACKER_COLUMNS]);
  });
});

describe('backup validation and non-destructive restore', () => {
  it('accepts valid backup and reports skipped records', () => {
    const good = baseJob();
    const backup = JSON.stringify({ schemaVersion: 1, jobs: [good, { title: '', company: '' }] });
    const result = validateBackup(backup);
    expect(result.ok).toBe(true);
    expect(result.jobs.length).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.errors.join(' ')).toContain('Skipped 1');
  });

  it('reports duplicates without dropping records', () => {
    const job = baseJob();
    const result = validateBackup(JSON.stringify({ schemaVersion: 1, jobs: [job, { ...job, id: 'job_copy' }] }));
    expect(result.ok).toBe(true);
    expect(result.jobs).toHaveLength(2);
    expect(result.errors.join(' ')).toContain('duplicate');
  });

  it('rejects invalid JSON and wrong schema', () => {
    expect(validateBackup('{').ok).toBe(false);
    expect(validateBackup(JSON.stringify({ schemaVersion: 9, jobs: [] })).ok).toBe(false);
  });

  it('normalizes legacy statuses and event aliases', () => {
    const restored = normalizeJobRecords([{
      title: 'Role', company: 'Co', status: 'discovered',
      responseEvents: [{ id: 'old_event', applicationId: 'app_1', type: 'first_recruiter_response', at: '2026-01-02T00:00:00.000Z', countsAsResponse: true }],
    }]);
    expect(restored[0]?.status).toBe('saved');
    expect(restored[0]?.responseEvents[0]).toMatchObject({
      eventId: 'old_event', eventType: 'first_recruiter_response', timestamp: '2026-01-02T00:00:00.000Z',
    });
  });
});

describe('spreadsheet mapping', () => {
  it('preserves the required tracker header order', () => {
    const required = DIRECTION_FIELDS.slice(0, 15).map(([, header]) => header);
    expect(required).toEqual([...TRACKER_COLUMNS]);
  });

  it('suggests mapping from headers and round-trips a row', () => {
    const headers = [...TRACKER_COLUMNS];
    const mapping = suggestMapping(headers);
    expect(mapping.company).toBe('Company Name');
    expect(mapping.status).toBe('Status');
    const row = jobToRow(baseJob(), headers, mapping);
    expect(row[0]).toBe('Acme');
    expect(row[1]).toBe('Engineer');
    expect(rowToJob(headers, row, mapping).company).toBe('Acme');
  });

  it('does not emit raw formula values to sheets', () => {
    const headers = [...TRACKER_COLUMNS];
    const job = createJob({ title: '=HYPERLINK("x")', company: 'Acme' });
    const row = jobToRow(job, headers, suggestMapping(headers));
    expect(row[1].startsWith("'")).toBe(true);
  });
});

describe('retry behavior', () => {
  const item = {
    id: 'r1', operation: 'pull' as const, username: 'NuLl', tab: 'NuLl', attempts: 0,
    createdAt: '2026-01-01T00:00:00.000Z', nextAttemptAt: '2026-01-01T00:00:00.000Z',
  };

  it('backs off deterministically and stops after 5 attempts', () => {
    const first = nextRetry(item, '2026-01-01T00:00:00.000Z');
    expect(first.delayMs).toBe(1000);
    expect(first.item?.attempts).toBe(1);
    let current = item;
    for (let i = 0; i < 5; i++) current = nextRetry(current).item ?? current;
    expect(nextRetry(current).exhausted).toBe(true);
  });

  it('returns only due retries in time order', () => {
    const now = '2026-01-01T00:10:00.000Z';
    const items = [
      { ...item, id: 'late', nextAttemptAt: '2026-01-01T00:20:00.000Z' },
      { ...item, id: 'due2', nextAttemptAt: '2026-01-01T00:05:00.000Z' },
      { ...item, id: 'due1', nextAttemptAt: '2026-01-01T00:02:00.000Z' },
    ];
    expect(dueRetries(items, now).map((r) => r.id)).toEqual(['due1', 'due2']);
  });
});

describe('conflict detection', () => {
  it('detects divergence after last sync', () => {
    const local = { id: 'j1', lastUpdated: '2026-02-02T00:00:00.000Z' };
    const incoming = { id: 'j1', lastUpdated: '2026-02-03T00:00:00.000Z' };
    expect(detectConflict(local, incoming, '2026-02-01T00:00:00.000Z').conflict).toBe(true);
  });

  it('allows clean one-sided changes', () => {
    const local = { sourceUrl: 'https://x.test/j/1', lastUpdated: '2026-02-01T00:00:00.000Z' };
    const incoming = { sourceUrl: 'https://x.test/j/1', lastUpdated: '2026-02-03T00:00:00.000Z' };
    expect(detectConflict(local, incoming, '2026-02-02T00:00:00.000Z').conflict).toBe(false);
  });
});
