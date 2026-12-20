import { useEffect, useMemo, useRef, useState } from 'react';
import type { JobRecord } from '../types';
import { createJob } from '../features/jobs/store';
import { computeMetrics, funnel, groupByMonth, groupByWeek, responseTrend, sourceDistribution, statusDistribution } from '../features/analytics/metrics';
import { formatDate, normalizeText, normalizeUrl, safeDomain } from '../features/jobs/utils';
import { extractDeterministic, type ExtractionResult } from '../features/jobs/extraction';

type Preview = ExtractionResult & { sourceUrl: string; error?: string };

export function DashboardPage({ jobs, onOpenJob, onAddJob, onMergeJobs, notice, connection, onNavigate, onImportBackup, focusAddJob }: {
  jobs: JobRecord[];
  onOpenJob: (id: string) => void;
  onAddJob: (job: JobRecord) => Promise<void>;
  onMergeJobs: (jobs: JobRecord[]) => Promise<void>;
  notice: string | null;
  connection: { connected: boolean; title?: string; lastSyncAt?: string };
  onNavigate: (view: 'settings' | 'spreadsheet' | 'add-job') => void;
  onImportBackup: (file: File) => Promise<void>;
  focusAddJob?: boolean;
}) {
  const metrics = useMemo(() => computeMetrics(jobs), [jobs]);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [manual, setManual] = useState(false);
  const [duplicate, setDuplicate] = useState<string | null>(null);
  const [pastedHtml, setPastedHtml] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: '', company: '', location: '', description: '', sourceUrl: '', employmentType: '', salary: '' });
  const fileRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusAddJob) urlRef.current?.focus();
  }, [focusAddJob]);

  useEffect(() => {
    if (!preview?.sourceUrl) { setDuplicate(null); return; }
    const normalized = normalizeUrl(preview.sourceUrl);
    const company = preview.fields.company ?? '';
    const title = preview.fields.title ?? '';
    const hit = jobs.find((j) => (normalized && normalizeUrl(j.sourceUrl) === normalized) || (j.company && company && j.company.toLowerCase() === company.toLowerCase() && j.title.toLowerCase() === title.toLowerCase()));
    setDuplicate(hit ? `Likely duplicate: ${hit.company} — ${hit.title}. You can still save a separate record.` : null);
  }, [preview?.sourceUrl, preview?.fields?.company, preview?.fields?.title, jobs]);

  const makePreview = (sourceUrl: string, result: ExtractionResult) => {
    setPreview({ ...result, sourceUrl });
    setManual(false);
    setError(null);
  };

  const loadFromUrl = async () => {
    const normalized = normalizeUrl(url);
    if (!normalized) { setError('Enter a valid http(s) URL.'); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(normalized, { mode: 'cors' });
      if (!res.ok) throw new Error(`Page returned HTTP ${res.status}`);
      const html = await res.text();
      makePreview(normalized, extractDeterministic(html, normalized));
    } catch {
      makePreview(normalized, {
        fields: { sourcePlatform: safeDomain(normalized) || undefined },
        source: 'none',
        warnings: ['Direct reading was blocked by CORS or site protection. Open the original job, paste its description, or enter details manually. Nothing was inferred.'],
      });
    } finally { setLoading(false); }
  };

  const loadFromPastedHtml = () => {
    const normalized = normalizeUrl(url);
    if (!normalized) { setError('Enter the job URL first.'); return; }
    if (!pastedHtml.trim()) { setError('Paste the page HTML or description_text from the browser before importing.'); return; }
    makePreview(normalized, extractDeterministic(pastedHtml, normalized));
    setPastedHtml('');
  };

  const savePreview = async () => {
    if (!preview?.sourceUrl) return;
    if (!normalizeText(preview.fields.title) || !normalizeText(preview.fields.company)) {
      setError('Title and company are required. Correct the preview before saving.');
      return;
    }
    const job = createJob({
      title: preview.fields.title!,
      company: preview.fields.company!,
      location: preview.fields.location,
      description: preview.fields.description,
      employmentType: preview.fields.employmentType,
      postedAt: preview.fields.postedAt,
      salary: preview.fields.salary,
      salaryCurrency: preview.fields.currency,
      sourceUrl: preview.sourceUrl,
      canonicalUrl: preview.fields.canonicalUrl,
      source: preview.fields.sourcePlatform || safeDomain(preview.sourceUrl),
      skills: [],
      entryMethod: 'link',
      status: 'saved',
    });
    await onAddJob(job);
    setPreview(null); setUrl(''); setError(null);
  };

  const saveManual = async () => {
    if (!draft.title.trim() || !draft.company.trim()) { setError('Title and company are required.'); return; }
    const normalized = normalizeUrl(draft.sourceUrl);
    if (draft.sourceUrl && !normalized) { setError('Enter a valid http(s) job URL or leave it blank.'); return; }
    const job = createJob({
      title: draft.title, company: draft.company, location: draft.location || undefined,
      sourceUrl: normalized ?? undefined, source: normalized ? safeDomain(normalized) : 'Manual entry',
      description: draft.description, employmentType: draft.employmentType || undefined, salary: draft.salary || undefined,
      entryMethod: normalized ? 'link' : 'manual', status: 'saved',
    });
    await onAddJob(job);
    setDraft({ title: '', company: '', location: '', description: '', sourceUrl: '', employmentType: '', salary: '' });
    setManual(false); setError(null);
  };

  const cards = [
    { label: 'Discovered Jobs', value: metrics.discovered.total, sub: `Links ${metrics.discovered.links} · Manual ${metrics.discovered.manual}`, tip: 'Unique saved jobs by normalized URL or company/title/location.' },
    { label: 'Submitted Applications', value: metrics.submitted, sub: 'Unique submitted applications', tip: 'Records explicitly marked applied or with a confirming status.' },
    { label: 'First Responses', value: metrics.firstResponses, sub: 'At least one meaningful response', tip: 'Acknowledgments are excluded unless marked as counting.' },
    { label: 'Second Responses', value: metrics.secondResponses, sub: 'At least two meaningful responses', tip: 'Counted from recorded response events, never from status text.' },
    { label: 'Total Responded', value: metrics.totalResponded, sub: 'Any meaningful response', tip: 'Unique applications with one or more meaningful response events.' },
    { label: 'Rejected Applications', value: metrics.rejected, sub: `Rate: ${metrics.rates.rejectionRate}`, tip: 'Rejections remain in submitted counts.' },
    { label: 'Awaiting Response', value: metrics.awaiting, sub: `Response rate: ${metrics.rates.responseRate}`, tip: 'Submitted with no meaningful response, rejection, or offer.' },
    { label: 'Interviews', value: metrics.interviews, sub: `Interview rate: ${metrics.rates.interviewRate}`, tip: 'Unique applications reaching interview stage.' },
    { label: 'Offers Received', value: metrics.offers, sub: `Offer rate: ${metrics.rates.offerRate}`, tip: 'Unique applications with an offer status or event.' },
    { label: 'Follow-Ups Due', value: metrics.followUpsDue, sub: 'Due today or overdue', tip: 'Active records with a follow-up date due.' },
  ];

  const eventCharts = useMemo(() => {
    const rejectionMonths = new Map<string, number>();
    const interviewMonths = new Map<string, number>();
    const offerMonths = new Map<string, number>();
    const followUpBuckets = new Map<string, number>();
    for (const job of jobs) {
      for (const event of job.responseEvents) {
        const month = event.at.slice(0, 7);
        if (event.type === 'rejection') rejectionMonths.set(month, (rejectionMonths.get(month) ?? 0) + 1);
        if (event.type === 'interview_invitation') interviewMonths.set(month, (interviewMonths.get(month) ?? 0) + 1);
        if (event.type === 'offer') offerMonths.set(month, (offerMonths.get(month) ?? 0) + 1);
      }
      if (job.followUpDate && !job.archived) {
        const bucket = job.followUpDate < new Date().toISOString().slice(0, 10) ? 'Overdue' : 'Upcoming';
        followUpBuckets.set(bucket, (followUpBuckets.get(bucket) ?? 0) + 1);
      }
    }
    const asBars = (map: Map<string, number>) => Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }));
    return { rejections: asBars(rejectionMonths), interviews: asBars(interviewMonths), offers: asBars(offerMonths), followUps: asBars(followUpBuckets) };
  }, [jobs]);

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-text">Dashboard</h2>
        <p className="text-sm text-muted">Track real applications from links you provide. Google Sheets is optional.</p>
      </div>
      <div className="text-xs text-muted" data-testid="connection-status">
        {connection.connected ? `Spreadsheet: ${connection.title || 'Connected'}` : 'Spreadsheet: not connected'}
        {connection.lastSyncAt ? ` · Last sync ${formatDate(connection.lastSyncAt)}` : ''}
      </div>
    </div>

    <section className="rounded-xl border border-accent/20 bg-surface/45 p-4 shadow-panel" aria-label="Add a job">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-text">Add a Job or Application</h3>
          <p className="text-xs text-muted">Paste a job URL. DIRECTION reads only the link you provide and never invents missing values.</p>
        </div>
        {notice && <span className="text-xs text-positive" role="status">{notice}</span>}
      </div>
      <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_auto_auto_auto]">
        <label className="block text-xs text-muted lg:col-span-1">Job URL
          <input ref={urlRef} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." aria-label="Job URL" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" />
        </label>
        <button onClick={() => void loadFromUrl()} disabled={loading} className="self-end rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-60">{loading ? 'Loading…' : 'Load Job'}</button>
        <button onClick={() => { setManual((v) => !v); setPreview(null); }} className="self-end rounded-md border border-border bg-surface px-4 py-2 text-sm text-text hover:bg-hover">Add Manually</button>
        <button onClick={() => { setUrl(''); setPreview(null); setError(null); setPastedHtml(''); }} className="self-end rounded-md border border-border bg-surface px-4 py-2 text-sm text-muted hover:bg-hover">Clear</button>
      </div>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}

      {manual && <div className="mt-3 grid gap-3 rounded-lg border border-border bg-canvas/30 p-3 md:grid-cols-2" data-testid="manual-form">
        <label className="text-xs text-muted">Job title *<input value={draft.title} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} aria-label="Job title" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Company *<input value={draft.company} onChange={(e) => setDraft((d) => ({ ...d, company: e.target.value }))} aria-label="Company" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Job URL (optional)<input value={draft.sourceUrl} onChange={(e) => setDraft((d) => ({ ...d, sourceUrl: e.target.value }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" placeholder="https://..." /></label>
        <label className="text-xs text-muted">Location<input value={draft.location} onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Employment type<input value={draft.employmentType} onChange={(e) => setDraft((d) => ({ ...d, employmentType: e.target.value }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Salary<input value={draft.salary} onChange={(e) => setDraft((d) => ({ ...d, salary: e.target.value }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted md:col-span-2">Description / notes<textarea value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} rows={3} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <div className="md:col-span-2 flex gap-2"><button onClick={() => void saveManual()} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black" data-testid="save-manual">Save job</button><button onClick={() => setManual(false)} className="rounded-md border border-border px-4 py-2 text-sm text-muted" data-testid="cancel-manual">Cancel</button></div>
      </div>}

      {preview && <div className="mt-3 rounded-lg border border-border bg-canvas/30 p-3" data-testid="job-preview">
        {preview.error ? <p className="text-sm text-danger">{preview.error}</p> : <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><div className="text-sm font-medium text-text">Editable preview — review before saving</div><div className="text-xs text-muted">Extraction source: {preview.source}. Missing values are blank; nothing is generated.</div></div>
            <a href={preview.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline" data-testid="open-original">Open Original Job</a>
          </div>
          {preview.warnings.length > 0 && <div className="mt-2 rounded-md border border-warning/20 bg-warning/5 p-2 text-xs text-warning">{preview.warnings.map((w) => <div key={w}>{w}</div>)}</div>}
          {duplicate && <div className="mt-2 rounded-md border border-warning/30 bg-warning/10 p-2 text-xs text-warning" role="status" data-testid="duplicate-warning">{duplicate}</div>}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-xs text-muted">Title<input value={preview.fields.title ?? ''} onChange={(e) => setPreview((p) => p && ({ ...p, fields: { ...p.fields, title: e.target.value } }))} aria-label="Preview title" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Company<input value={preview.fields.company ?? ''} onChange={(e) => setPreview((p) => p && ({ ...p, fields: { ...p.fields, company: e.target.value } }))} aria-label="Preview company" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Location<input value={preview.fields.location ?? ''} onChange={(e) => setPreview((p) => p && ({ ...p, fields: { ...p.fields, location: e.target.value } }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Source URL<input value={preview.sourceUrl} onChange={(e) => setPreview((p) => p && ({ ...p, sourceUrl: e.target.value }))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted md:col-span-2">Description<textarea value={preview.fields.description ?? ''} onChange={(e) => setPreview((p) => p && ({ ...p, fields: { ...p.fields, description: e.target.value } }))} rows={4} aria-label="Preview description" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" placeholder="Paste the job description if extraction was blocked." /></label>
          </div>
          <div className="mt-3 rounded-lg border border-border bg-surface/30 p-3">
            <p className="text-xs font-medium text-text">If extraction was blocked</p>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              <label className="text-xs text-muted md:col-span-2">Paste page HTML or description from your browser<textarea value={pastedHtml} onChange={(e) => setPastedHtml(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text" /></label>
              <button onClick={() => loadFromPastedHtml()} className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover" data-testid="import-browser">Import From Browser</button>
              <button onClick={() => { setPreview(null); setManual(true); }} className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text hover:bg-hover" data-testid="enter-manually">Enter Details Manually</button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => void savePreview()} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black" data-testid="confirm-save">Confirm & Save</button>
            <button onClick={() => { setPreview(null); setError(null); }} className="rounded-md border border-border px-4 py-2 text-sm text-muted" data-testid="cancel-preview">Cancel</button>
          </div>
        </>}
      </div>}
    </section>

    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" data-testid="metric-cards">
      {cards.map((card) => <div key={card.label} className="rounded-xl border border-border bg-surface/40 p-4" title={card.tip}><div className="text-xs text-muted">{card.label}</div><div className="mt-2 text-2xl font-semibold text-text">{card.value}</div><div className="mt-1 text-[11px] text-muted">{card.sub}</div></div>)}
    </div>

    {jobs.length === 0 && <section className="mt-4 rounded-xl border border-dashed border-border bg-surface/30 p-6 text-center" data-testid="empty-dashboard">
      <p className="text-sm text-text">No jobs saved yet</p>
      <p className="mt-1 text-xs text-muted">All metrics stay at zero until you save real records.</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <button onClick={() => document.querySelector<HTMLInputElement>('input[aria-label="Job URL"]')?.focus()} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black">Add Job</button>
        <button onClick={() => setManual(true)} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text">Add Manually</button>
        <button onClick={() => fileRef.current?.click()} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text">Import Backup</button>
        <button onClick={() => onNavigate('spreadsheet')} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text">Connect Spreadsheet</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Import backup file" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) void onImportBackup(f); e.currentTarget.value = ''; }} />
      </div>
    </section>}

    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <ChartCard title="Applications submitted over time" subtitle="Saved application dates"><MiniBars data={groupByMonth(jobs.filter((j) => j.dateApplied), 'dateApplied')} /></ChartCard>
      <ChartCard title="Responses received over time" subtitle="Meaningful response events"><MiniBars data={responseTrend(jobs)} color="positive" /></ChartCard>
      <ChartCard title="Status distribution" subtitle="Current record statuses"><MiniBars data={statusDistribution(jobs)} color="accent" /></ChartCard>
      <ChartCard title="Application funnel" subtitle="Submitted to offer/rejection"><MiniBars data={funnel(jobs)} color="warning" /></ChartCard>
      <ChartCard title="Job source distribution" subtitle="Where saved records came from"><MiniBars data={sourceDistribution(jobs)} /></ChartCard>
      <ChartCard title="Weekly application activity" subtitle="Last 12 active weeks"><MiniBars data={groupByWeek(jobs, 'dateApplied')} /></ChartCard>
      <ChartCard title="Rejections over time" subtitle="Recorded rejection events"><MiniBars data={eventCharts.rejections} color="warning" /></ChartCard>
      <ChartCard title="Interviews over time" subtitle="Recorded interview invitations"><MiniBars data={eventCharts.interviews} color="positive" /></ChartCard>
      <ChartCard title="Offers over time" subtitle="Recorded offer events"><MiniBars data={eventCharts.offers} color="positive" /></ChartCard>
      <ChartCard title="Follow-up workload" subtitle="Overdue vs upcoming"><MiniBars data={eventCharts.followUps} color="accent" /></ChartCard>
    </div>

    <section className="mt-4 rounded-xl border border-border bg-surface/40 p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-text">Recent records</h3><span className="text-xs text-muted">Click to open details</span></div>
      <div className="mt-3 divide-y divide-border/70">
        {jobs.length === 0 ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">Nothing saved yet.</div> : jobs.slice(0, 8).map((job) => (
          <button key={job.id} onClick={() => onOpenJob(job.id)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-3 text-left hover:bg-hover/40">
            <div className="min-w-0"><div className="truncate text-sm text-text">{job.title}</div><div className="truncate text-xs text-muted">{job.company} · {job.location}</div></div>
            <div className="flex items-center gap-2 text-[11px] text-muted"><span className="capitalize">{job.status.replaceAll('_', ' ')}</span><span>{formatDate(job.dateApplied ?? job.dateAdded)}</span></div>
          </button>
        ))}
      </div>
    </section>

    <section className="mt-4 rounded-xl border border-border bg-surface/30 p-4">
      <h3 className="text-sm font-semibold text-text">Scope & privacy</h3>
      <ul className="mt-2 grid gap-2 text-sm text-muted md:grid-cols-2 list-disc pl-5">
        <li>No automatic job search, scraping, AI, or LLM features.</li>
        <li>Only links you provide are read; blocked extraction falls back to manual entry.</li>
        <li>Metrics come from saved records only.</li>
        <li>Google Sheets is optional and uses your own authorization.</li>
      </ul>
    </section>
  </div>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section className="rounded-xl border border-border bg-surface/40 p-4"><div className="mb-3"><h3 className="text-sm font-semibold text-text">{title}</h3><p className="text-xs text-muted">{subtitle}</p></div>{children}</section>;
}

function MiniBars({ data, color = 'accent' }: { data: { label: string; value: number }[]; color?: 'accent' | 'positive' | 'warning' }) {
  if (data.length === 0) return <div className="rounded-md border border-dashed border-border px-3 py-8 text-center text-xs text-muted">No data yet.</div>;
  const max = Math.max(1, ...data.map((d) => d.value));
  const bar = color === 'positive' ? 'bg-positive/70' : color === 'warning' ? 'bg-warning/70' : 'bg-accent/70';
  return <div className="space-y-2">{data.slice(-10).map((d) => <div key={d.label} className="grid grid-cols-[110px_1fr_36px] items-center gap-2 text-xs"><div className="truncate text-muted" title={d.label}>{d.label}</div><div className="h-2 rounded-full bg-canvas border border-border overflow-hidden"><div className={`h-full ${bar}`} style={{ width: `${(d.value / max) * 100}%` }} /></div><div className="text-right text-text">{d.value}</div></div>)}</div>;
}
