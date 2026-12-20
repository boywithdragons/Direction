import { useMemo, useState } from 'react';
import type { JobRecord } from '../types';
import { createJob } from '../features/jobs/store';
import { computeMetrics, funnel, groupByMonth, groupByWeek, responseTrend, sourceDistribution, statusDistribution } from '../features/analytics/metrics';
import { formatDate, normalizeUrl, safeDomain } from '../features/jobs/utils';
import { extractFromHtml, extractJobIdFromUrl } from '../features/jobs/import';

export function DashboardPage({ jobs, onOpenJob, onAddJob, notice, connection }: { jobs: JobRecord[]; onOpenJob: (id: string) => void; onAddJob: (job: JobRecord) => Promise<void>; notice: string | null; connection: { connected: boolean; title?: string; lastSyncAt?: string } }) {
  const metrics = useMemo(() => computeMetrics(jobs), [jobs]);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<any | null>(null);
  const [manual, setManual] = useState(false);
  const [draft, setDraft] = useState({ title: '', company: '', location: '', description: '', sourceUrl: '' });

  const load = async () => {
    const normalized = normalizeUrl(url);
    if (!normalized) { setPreview({ error: 'Enter a valid http(s) URL.' }); return; }
    setLoading(true);
    try {
      // same-origin fetch attempt; CORS likely for many job sites.
      const res = await fetch(normalized, { mode: 'cors' });
      const html = await res.text();
      const extracted = extractFromHtml(html, normalized);
      setPreview({ ...extracted, sourceUrl: normalized });
    } catch {
      setPreview({ sourceUrl: normalized, source: safeDomain(normalized) || 'Provided link', warnings: ['This site could not be read directly from the browser (CORS or site protection). The link is shown below; open it and paste details or enter manually.'], skills: [], jobIdExternal: extractJobIdFromUrl(normalized) });
    } finally { setLoading(false); }
  };

  const savePreview = async () => {
    if (!preview?.sourceUrl) return;
    const job = createJob({
      title: preview.title || 'Untitled role',
      company: preview.company || 'Unknown company',
      location: preview.location,
      description: preview.description,
      employmentType: preview.employmentType,
      postedAt: preview.postedAt,
      sourceUrl: preview.sourceUrl,
      source: preview.source || safeDomain(preview.sourceUrl),
      jobIdExternal: preview.jobIdExternal,
      salary: preview.salary,
      skills: preview.skills || [],
      entryMethod: 'link',
      status: 'discovered',
    });
    await onAddJob(job);
    setPreview(null); setUrl(''); setDraft({ title:'', company:'', location:'', description:'', sourceUrl:'' });
  };

  const saveManual = async () => {
    if (!draft.title.trim() || !draft.company.trim()) return;
    const job = createJob({ title: draft.title, company: draft.company, location: draft.location, description: draft.description, sourceUrl: draft.sourceUrl || undefined, entryMethod: draft.sourceUrl ? 'link' : 'manual', status: 'discovered', source: draft.sourceUrl ? safeDomain(draft.sourceUrl) : 'Manual entry' });
    await onAddJob(job);
    setDraft({ title:'', company:'', location:'', description:'', sourceUrl:'' }); setManual(false);
  };

  const cards = [
    { label: 'Discovered Jobs', value: String(metrics.discovered.total), sub: `Links ${metrics.discovered.links} · Manual ${metrics.discovered.manual}`, tip: 'Unique jobs by normalized URL or unique manual company+title+location.' },
    { label: 'Submitted Applications', value: String(metrics.submitted), sub: 'Unique submitted applications', tip: 'Applications marked applied/submitted or with submission-confirming status.' },
    { label: 'First Responses', value: String(metrics.firstResponses), sub: 'At least one meaningful response', tip: 'Excludes acknowledgments unless you mark them as counting.' },
    { label: 'Second Responses', value: String(metrics.secondResponses), sub: 'At least two meaningful responses', tip: 'Counted from response events, not status text.' },
    { label: 'Total Responded', value: String(metrics.totalResponded), sub: 'Any meaningful response', tip: 'Unique applications with one or more meaningful responses.' },
    { label: 'Rejected Applications', value: String(metrics.rejected), sub: `Rate: ${metrics.rates.rejectionRate}`, tip: 'Rejected applications are still included in submitted counts.' },
    { label: 'Awaiting Response', value: String(metrics.awaiting), sub: `Response rate: ${metrics.rates.responseRate}`, tip: 'Submitted, no meaningful response, not rejected/withdrawn/offer.' },
    { label: 'Interviews', value: String(metrics.interviews), sub: `Interview rate: ${metrics.rates.interviewRate}`, tip: 'Unique applications reaching interview stage.' },
    { label: 'Offers Received', value: String(metrics.offers), sub: `Offer rate: ${metrics.rates.offerRate}`, tip: 'Unique applications with an offer event/status.' },
    { label: 'Follow-Ups Due', value: String(metrics.followUpsDue), sub: 'Due today or overdue', tip: 'Active records whose follow-up date is due.' },
  ];

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-xl font-semibold text-text">Dashboard</h2>
        <p className="text-sm text-muted">Track real job applications from links you provide and your connected Google Sheet.</p>
      </div>
      <div className="text-xs text-muted">{connection.connected ? `Spreadsheet: ${connection.title || 'Connected'}` : 'Spreadsheet: not connected'}{connection.lastSyncAt ? ` · Last sync ${formatDate(connection.lastSyncAt)}` : ''}</div>
    </div>

    <section className="rounded-xl border border-accent/20 bg-surface/45 p-4 shadow-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-text">Add a Job or Application</h3>
          <p className="text-xs text-muted">Paste a job posting, company careers page, or applied-job URL. DIRECTION only reads links you provide.</p>
        </div>
        {notice && <span className="text-xs text-positive">{notice}</span>}
      </div>
      <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_auto_auto_auto]">
        <label className="block text-xs text-muted lg:col-span-1">Paste a job posting, company careers or applied-job URL
          <input value={url} onChange={(e)=>setUrl(e.target.value)} placeholder="https://..." className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" />
        </label>
        <button onClick={()=>void load()} disabled={loading} className="self-end rounded-md bg-accent px-4 py-2 text-sm font-medium text-black hover:brightness-110 disabled:opacity-60">{loading ? 'Loading…' : 'Load Job'}</button>
        <button onClick={()=>setManual(v=>!v)} className="self-end rounded-md border border-border bg-surface px-4 py-2 text-sm text-text hover:bg-hover">Add Manually</button>
        <button onClick={()=>{setUrl(''); setPreview(null);}} className="self-end rounded-md border border-border bg-surface px-4 py-2 text-sm text-muted hover:bg-hover">Clear</button>
      </div>

      {manual && <div className="mt-3 grid gap-3 rounded-lg border border-border bg-canvas/30 p-3 md:grid-cols-2">
        <label className="text-xs text-muted">Job title *<input value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Company *<input value={draft.company} onChange={e=>setDraft(d=>({...d,company:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Location<input value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Job URL (optional)<input value={draft.sourceUrl} onChange={e=>setDraft(d=>({...d,sourceUrl:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted md:col-span-2">Description / notes<textarea value={draft.description} onChange={e=>setDraft(d=>({...d,description:e.target.value}))} rows={4} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <div className="md:col-span-2 flex gap-2"><button onClick={()=>void saveManual()} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black">Save job</button><button onClick={()=>setManual(false)} className="rounded-md border border-border px-4 py-2 text-sm text-muted">Cancel</button></div>
      </div>}

      {preview && <div className="mt-3 rounded-lg border border-border bg-canvas/30 p-3">
        {preview.error ? <p className="text-sm text-danger">{preview.error}</p> : <>
          <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="text-sm font-medium text-text">Loaded job preview</div><div className="text-xs text-muted">Review and edit before saving. No fake data is added.</div></div>{preview.sourceUrl && <a href={preview.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-accent hover:underline">Open original job</a>}</div>
          {preview.warnings?.length > 0 && <div className="mt-2 rounded-md border border-warning/20 bg-warning/5 p-2 text-xs text-warning">{preview.warnings.map((w:string)=><div key={w}>{w}</div>)}</div>}
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-xs text-muted">Title<input value={preview.title ?? ''} onChange={e=>setPreview((p:any)=>({...p,title:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Company<input value={preview.company ?? ''} onChange={e=>setPreview((p:any)=>({...p,company:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Location<input value={preview.location ?? ''} onChange={e=>setPreview((p:any)=>({...p,location:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted">Source URL<input value={preview.sourceUrl ?? ''} onChange={e=>setPreview((p:any)=>({...p,sourceUrl:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
            <label className="text-xs text-muted md:col-span-2">Description<textarea value={preview.description ?? ''} onChange={e=>setPreview((p:any)=>({...p,description:e.target.value}))} rows={5} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" placeholder="Paste job description if extraction is blocked." /></label>
          </div>
          {preview.sourceUrl && <div className="mt-3 rounded-lg border border-border overflow-hidden"><div className="flex items-center justify-between bg-surface px-3 py-2 text-xs text-muted"><span>Job page (if embedding is allowed)</span><a className="text-accent hover:underline" href={preview.sourceUrl} target="_blank" rel="noreferrer">Open original job</a></div><iframe title="Job preview" src={preview.sourceUrl} className="h-72 w-full bg-white" sandbox="allow-same-origin allow-scripts allow-popups allow-forms" /></div>}
          <div className="mt-3 flex flex-wrap gap-2"><button onClick={()=>void savePreview()} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black">Save to workspace</button><button onClick={()=>setManual(true)} className="rounded-md border border-border px-4 py-2 text-sm text-muted">Enter details manually</button></div>
        </>}
      </div>}
    </section>

    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map((card) => <div key={card.label} className="rounded-xl border border-border bg-surface/40 p-4" title={card.tip}><div className="text-xs text-muted">{card.label}</div><div className="mt-2 text-2xl font-semibold text-text">{card.value}</div><div className="mt-1 text-[11px] text-muted">{card.sub}</div></div>)}</div>

    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <ChartCard title="Applications submitted over time" subtitle="Actual saved application dates"><MiniBars data={groupByMonth(jobs.filter(j=>j.dateApplied), 'dateApplied')} /></ChartCard>
      <ChartCard title="Responses received over time" subtitle="Meaningful response events by month"><MiniBars data={responseTrend(jobs)} color="positive" /></ChartCard>
      <ChartCard title="Application status distribution" subtitle="Current record statuses"><MiniBars data={statusDistribution(jobs)} color="accent" /></ChartCard>
      <ChartCard title="Application funnel" subtitle="Submitted to offer / rejection"><MiniBars data={funnel(jobs)} color="warning" /></ChartCard>
      <ChartCard title="Job source distribution" subtitle="Where saved records came from"><MiniBars data={sourceDistribution(jobs)} /></ChartCard>
      <ChartCard title="Weekly application activity" subtitle="Last 12 active weeks"><MiniBars data={groupByWeek(jobs, 'dateApplied')} /></ChartCard>
    </div>

    <section className="mt-4 rounded-xl border border-border bg-surface/40 p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-text">Recent records</h3><span className="text-xs text-muted">Click to open details</span></div>
      <div className="mt-3 divide-y divide-border/70">
        {jobs.length === 0 ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center"><p className="text-sm text-text">No jobs saved yet</p><p className="mt-1 text-xs text-muted">Paste a job URL above or add a job manually. Your dashboard will stay at zero until you save real records.</p></div> : jobs.slice(0,8).map((job) => (
          <button key={job.id} onClick={() => onOpenJob(job.id)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-3 text-left hover:bg-hover/40">
            <div className="min-w-0"><div className="truncate text-sm text-text">{job.title}</div><div className="truncate text-xs text-muted">{job.company} · {job.location}</div></div>
            <div className="flex items-center gap-2 text-[11px] text-muted"><span className="capitalize">{job.status.replaceAll('_',' ')}</span><span>{formatDate(job.dateApplied ?? job.dateAdded)}</span></div>
          </button>
        ))}
      </div>
    </section>

    <section className="mt-4 rounded-xl border border-border bg-surface/30 p-4">
      <h3 className="text-sm font-semibold text-text">Notes</h3>
      <ul className="mt-2 grid gap-2 text-sm text-muted md:grid-cols-2 list-disc pl-5">
        <li>No automatic web-wide job search or scraping.</li>
        <li>Only links you provide are loaded.</li>
        <li>Google Sheets sync requires your own account authorization.</li>
        <li>Metrics are calculated from saved records only.</li>
      </ul>
    </section>
  </div>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section className="rounded-xl border border-border bg-surface/40 p-4"><div className="mb-3"><h3 className="text-sm font-semibold text-text">{title}</h3><p className="text-xs text-muted">{subtitle}</p></div>{children}</section>;
}

function MiniBars({ data, color = 'accent' }: { data: { label: string; value: number }[]; color?: 'accent'|'positive'|'warning' }) {
  if (data.length === 0) return <div className="rounded-md border border-dashed border-border px-3 py-8 text-center text-xs text-muted">No data yet.</div>;
  const max = Math.max(1, ...data.map((d)=>d.value));
  const bar = color === 'positive' ? 'bg-positive/70' : color === 'warning' ? 'bg-warning/70' : 'bg-accent/70';
  return <div className="space-y-2">{data.slice(-10).map((d) => <div key={d.label} className="grid grid-cols-[110px_1fr_36px] items-center gap-2 text-xs"><div className="truncate text-muted" title={d.label}>{d.label}</div><div className="h-2 rounded-full bg-canvas border border-border overflow-hidden"><div className={`h-full ${bar}`} style={{ width: `${(d.value / max) * 100}%` }} /></div><div className="text-right text-text">{d.value}</div></div>)}</div>;
}



