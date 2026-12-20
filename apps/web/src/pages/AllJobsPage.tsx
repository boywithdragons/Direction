import { useMemo, useState } from 'react';
import type { JobRecord } from '../types';
import { createJob, markApplied, addStatus } from '../features/jobs/store';
import { formatDate, downloadBlob, toCsv, normalizeUrl, safeDomain } from '../features/jobs/utils';
import { extractFromHtml, extractJobIdFromUrl } from '../features/jobs/import';

export function AllJobsPage({ jobs, allJobs, upsertJob, patchJob, deleteJob, selectJob, selectedJobId, mode }: { jobs: JobRecord[]; allJobs: JobRecord[]; upsertJob: (job: JobRecord) => Promise<void>; patchJob: (id: string, patch: Partial<JobRecord>) => Promise<void>; deleteJob: (id: string) => Promise<void>; selectJob: (id: string) => void; selectedJobId: string | null; mode: string }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'updated'|'applied'|'company'>('updated');
  const [draft, setDraft] = useState({ title:'', company:'', location:'', sourceUrl:'', description:'', dateApplied:'', status:'discovered' });
  const [showAdd, setShowAdd] = useState(mode === 'add-job');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = jobs.filter((j) => !q || [j.id,j.applicationId,j.company,j.title,j.source,j.location,j.status,j.notes,...j.tags,...j.skills].join(' ').toLowerCase().includes(q));
    list = [...list].sort((a,b)=> sort==='company' ? a.company.localeCompare(b.company) || a.title.localeCompare(b.title) : sort==='applied' ? (b.dateApplied||'').localeCompare(a.dateApplied||'') : (b.lastUpdated||'').localeCompare(a.lastUpdated||''));
    return list;
  }, [jobs, query, sort]);

  const saveManual = async () => {
    if (!draft.title.trim() || !draft.company.trim()) return;
    const normalized = draft.sourceUrl ? normalizeUrl(draft.sourceUrl) ?? draft.sourceUrl : undefined;
    const job = createJob({ title: draft.title, company: draft.company, location: draft.location || undefined, sourceUrl: normalized || undefined, source: normalized ? safeDomain(normalized) : 'Manual entry', description: draft.description, dateApplied: draft.dateApplied || undefined, status: (draft.status as any) || (draft.dateApplied ? 'applied' : 'discovered'), entryMethod: normalized ? 'link' : 'manual', confirmedSubmission: Boolean(draft.dateApplied) });
    await upsertJob(job);
    setDraft({ title:'', company:'', location:'', sourceUrl:'', description:'', dateApplied:'', status:'discovered' });
    setShowAdd(false);
  };

  const exportCsv = () => {
    const cols = ['Job ID','Application ID','Company','Job Role','Source','Location','Posted Date','Applied Date','Status','Follow-Up Date','Last Updated','Job Link','Notes'];
    const rows = visible.map((j) => ({'Job ID':j.id,'Application ID':j.applicationId??'','Company':j.company,'Job Role':j.title,'Source':j.source,'Location':j.location,'Posted Date':j.postedAt??'','Applied Date':j.dateApplied??'','Status':j.status,'Follow-Up Date':j.followUpDate??'','Last Updated':j.lastUpdated,'Job Link':j.sourceUrl??'','Notes':j.notes}));
    downloadBlob(`direction-jobs-${new Date().toISOString().slice(0,10)}.csv`, new Blob([toCsv(rows, cols)], { type: 'text/csv;charset=utf-8' }));
  };

  const title = mode === 'applied' ? 'Applied Jobs' : mode === 'responses' ? 'Responses' : mode === 'interviews' ? 'Interviews' : mode === 'followups' ? 'Follow-Ups' : mode === 'vault' ? 'Application Vault' : mode === 'add-job' ? 'Add Job' : 'All Jobs';

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-semibold text-text">{title}</h2><p className="text-sm text-muted">{visible.length} shown Â· {allJobs.length} total records. Select a row to view/edit details.</p></div>
      <div className="flex gap-2"><button onClick={()=>setShowAdd(v=>!v)} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black">{showAdd ? 'Close form' : 'Add Job'}</button><button onClick={exportCsv} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Export CSV</button></div>
    </div>

    {(showAdd || mode === 'add-job') && <div className="mb-4 rounded-xl border border-accent/20 bg-surface/45 p-4">
      <h3 className="text-sm font-semibold text-text">Add job / application</h3>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="text-xs text-muted">Job title *<input value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Company *<input value={draft.company} onChange={e=>setDraft(d=>({...d,company:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Job URL (optional)<input value={draft.sourceUrl} onChange={e=>setDraft(d=>({...d,sourceUrl:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" placeholder="https://..." /></label>
        <label className="text-xs text-muted">Location<input value={draft.location} onChange={e=>setDraft(d=>({...d,location:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Date applied<input type="date" value={draft.dateApplied} onChange={e=>setDraft(d=>({...d,dateApplied:e.target.value, status: e.target.value ? 'applied' : d.status}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <label className="text-xs text-muted">Status<select value={draft.status} onChange={e=>setDraft(d=>({...d,status:e.target.value}))} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text">{['discovered','saved','not_applied','applied','awaiting_response','responded','interview_scheduled','rejected','offer_received','withdrawn'].map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}</select></label>
        <label className="text-xs text-muted md:col-span-2">Description / notes<textarea value={draft.description} onChange={e=>setDraft(d=>({...d,description:e.target.value}))} rows={4} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
      </div>
      <div className="mt-3 flex gap-2"><button onClick={()=>void saveManual()} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-black">Save record</button></div>
    </div>}

    <div className="mb-3 flex flex-wrap gap-2">
      <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Filter by company, title, ID, status..." className="min-w-[220px] flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm text-text" />
      <select value={sort} onChange={e=>setSort(e.target.value as any)} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"><option value="updated">Sort: Last updated</option><option value="applied">Sort: Date applied</option><option value="company">Sort: Company</option></select>
    </div>

    <div className="overflow-auto rounded-xl border border-border bg-surface/30">
      <table className="min-w-full text-left text-sm">
        <thead className="sticky top-0 bg-sidebar text-xs uppercase tracking-wide text-muted"><tr>{['Job ID','Company','Role','Source','Applied','Status','Follow-up','Last updated'].map(h=><th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-border/70">
          {visible.length === 0 ? <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">No records match this view.</td></tr> : visible.map((job) => (
            <tr key={job.id} className={`cursor-pointer hover:bg-hover/40 ${selectedJobId===job.id?'bg-accent/5':''}`} onClick={()=>selectJob(job.id)}>
              <td className="px-3 py-2 font-mono text-[11px] text-muted">{job.id.slice(0,12)}</td>
              <td className="px-3 py-2 text-text">{job.company}</td>
              <td className="px-3 py-2"><div className="text-text">{job.title}</div><div className="text-[11px] text-muted">{job.location}</div></td>
              <td className="px-3 py-2 text-muted">{job.source}</td>
              <td className="px-3 py-2 text-muted">{job.dateApplied ? formatDate(job.dateApplied) : '-'}</td>
              <td className="px-3 py-2"><span className="capitalize text-text">{job.status.replaceAll('_',' ')}</span></td>
              <td className="px-3 py-2 text-muted">{job.followUpDate ? formatDate(job.followUpDate) : '-'}</td>
              <td className="px-3 py-2 text-muted">{formatDate(job.lastUpdated)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>;
}

