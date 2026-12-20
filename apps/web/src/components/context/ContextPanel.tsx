import { useState } from 'react';
import type { JobRecord, ResponseType } from '../../types';
import { formatDate, safeDomain } from '../../features/jobs/utils';
import { nextStatuses } from '../../features/jobs/store';

export function ContextPanel({ job, onChange, onDelete, onMarkApplied, onAddResponse, onStatus, onArchive }: { job: JobRecord | null; onChange: (id: string, patch: Partial<JobRecord>) => Promise<void>; onDelete: (id: string) => Promise<void>; onMarkApplied: (id: string) => void; onAddResponse: (id: string, payload: { type: ResponseType; at: string; source?: string; notes?: string; countsAsResponse: boolean }) => void; onStatus: (id: string, status: any) => void; onArchive: (id: string, archived: boolean) => void; }) {
  if (!job) return <aside className="flex h-full min-h-0 flex-col border-l border-border bg-sidebar p-4 text-sm text-muted">Select a record to see details.</aside>;
  const field = (label: string, value: React.ReactNode) => <div className="flex justify-between gap-3 py-1"><dt className="text-muted">{label}</dt><dd className="text-right text-text break-words">{value || 'Not specified'}</dd></div>;
  const statusOptions = Array.from(new Set([job.status, ...nextStatuses(job.status)]));
  return (
    <aside className="flex h-full min-h-0 flex-col border-l border-border bg-sidebar" aria-label="Job details panel">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-2 border-b border-border bg-sidebar px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-text">{job.title}</h2>
            <p className="truncate text-[11px] text-muted">{job.company} · {job.location}</p>
          </div>
          <div className="flex shrink-0 gap-1">
            <button onClick={() => onArchive(job.id, !job.archived)} className="rounded border border-border px-2 py-1 text-[11px] text-muted hover:bg-hover" data-testid={job.archived ? 'restore-archive' : 'archive-job'}>{job.archived ? 'Restore' : 'Archive'}</button>
            <button onClick={() => void onDelete(job.id)} className="rounded border border-border px-2 py-1 text-[11px] text-muted hover:bg-hover hover:text-danger" data-testid="delete-job">Delete</button>
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3 space-y-3">
        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Job details</h3>
          <dl className="mt-2 text-sm">
            {field('Company', job.company)}
            {field('Job Profile', job.title)}
            {field('Job ID', <span className="font-mono text-[11px]">{job.id}</span>)}
            {field('Application ID', job.applicationId ? <span className="font-mono text-[11px]">{job.applicationId}</span> : 'Not assigned')}
            {field('Source', job.source)}
            {field('Original Link', job.sourceUrl ? <a className="text-accent hover:underline" href={job.sourceUrl} target="_blank" rel="noreferrer">{safeDomain(job.sourceUrl) || job.sourceUrl}</a> : 'Not specified')}
            {field('Location', job.location)}
            {field('Work arrangement', job.workMode)}
            {field('Employment type', job.employmentType)}
            {field('Salary', job.salary || 'Not specified')}
            {field('Date posted', job.postedAt ? formatDate(job.postedAt) : 'Not specified')}
            {field('Date applied', job.dateApplied ? formatDate(job.dateApplied) : 'Not specified')}
            {field('Deadline', job.applicationDeadline ? formatDate(job.applicationDeadline) : 'Not specified')}
            {field('Current status', <span className="capitalize">{job.status.replaceAll('_',' ')}</span>)}
            {field('Follow-up', job.followUpDate ? formatDate(job.followUpDate) : 'Not specified')}
            {field('Recruiter', job.recruiterName || 'Not specified')}
            {field('Recruiter contact', job.recruiterContact || 'Not specified')}
            {field('Last updated', formatDate(job.lastUpdated))}
          </dl>
        </section>

        <section className="sticky bottom-0 z-10 rounded-xl border border-border bg-sidebar/95 p-3 space-y-2 backdrop-blur">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Actions</h3>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => onMarkApplied(job.id)} className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-black" data-testid="mark-applied">Mark applied</button>
            <select defaultValue="" onChange={(e)=>{ const v=e.target.value as any; if(v){ onStatus(job.id, v); e.currentTarget.value=''; } }} className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text">
              <option value="">Change status...</option>
              {statusOptions.map(s=><option key={s} value={s}>{s.replaceAll('_',' ')}</option>)}
            </select>
            {job.sourceUrl && <a href={job.sourceUrl} target="_blank" rel="noreferrer" className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Open original job</a>}
          </div>
          <label className="block text-[11px] text-muted">Follow-up date<input type="date" value={job.followUpDate ?? ''} onChange={(e)=>void onChange(job.id,{ followUpDate: e.target.value || undefined })} className="mt-1 w-full rounded-md border border-border bg-canvas px-2 py-1.5 text-sm text-text" /></label>
          <label className="block text-[11px] text-muted">Next action<input value={job.nextAction ?? ''} onChange={(e)=>void onChange(job.id,{ nextAction: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-canvas px-2 py-1.5 text-sm text-text" /></label>
          <label className="block text-[11px] text-muted">Notes<textarea value={job.notes} onChange={(e)=>void onChange(job.id,{ notes: e.target.value })} rows={4} className="mt-1 w-full rounded-md border border-border bg-canvas px-2 py-1.5 text-sm text-text" /></label>
        </section>

        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Response tracking</h3>
          <p className="mt-1 text-[11px] text-muted">Counts are calculated from response events. Acknowledgments can be marked as non-counting.</p>
          <AddResponseForm onAdd={(payload)=>onAddResponse(job.id, payload)} />
          <div className="mt-3 space-y-2">
            {job.responseEvents.length === 0 ? <p className="text-xs text-muted">No response events recorded.</p> : [...job.responseEvents].sort((a,b)=>b.at.localeCompare(a.at)).map((r) => (
              <div key={r.id} className="rounded-md border border-border bg-canvas/40 p-2 text-xs">
                <div className="flex items-center justify-between gap-2"><span className="font-medium text-text capitalize">{r.eventType.replaceAll('_',' ')}</span><span className="text-muted">{formatDate(r.timestamp)}</span></div>
                <div className="mt-1 text-muted">{r.source || 'No source'} {r.countsAsResponse ? '· counts as response' : '· does not count'}</div>
                {r.notes && <div className="mt-1 text-muted">{r.notes}</div>}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Description</h3>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-muted">{job.description || 'No description saved.'}</p>
          {job.skills.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{job.skills.map((s)=><span key={s} className="rounded border border-border bg-canvas px-1.5 py-0.5 text-[10px] text-muted">{s}</span>)}</div>}
        </section>
      </div>
    </aside>
  );
}

function AddResponseForm({ onAdd }: { onAdd: (payload: { type: ResponseType; at: string; source?: string; notes?: string; countsAsResponse: boolean }) => void }) {
  const [type, setType] = useState<ResponseType>('first_recruiter_response');
  const [at, setAt] = useState(() => new Date().toISOString().slice(0,10));
  const [notes, setNotes] = useState('');
  const [counts, setCounts] = useState(true);
  return (
    <form className="mt-2 grid gap-2" onSubmit={(e)=>{ e.preventDefault(); onAdd({ type, at: new Date(at+'T00:00:00Z').toISOString(), notes: notes.trim() || undefined, countsAsResponse: counts }); setNotes(''); }}>
      <div className="grid grid-cols-2 gap-2">
        <select value={type} onChange={(e)=>{ const v=e.target.value as ResponseType; setType(v); setCounts(v !== 'acknowledgment'); }} className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text">
          {['acknowledgment','first_recruiter_response','second_recruiter_response','additional_recruiter_response','assessment_invitation','interview_invitation','rejection','offer','other'].map((t)=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}
        </select>
        <input type="date" value={at} onChange={(e)=>setAt(e.target.value)} className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text" />
      </div>
      <input value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Notes / reference" className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text" />
      <label className="flex items-center gap-2 text-[11px] text-muted"><input type="checkbox" checked={counts} onChange={(e)=>setCounts(e.target.checked)} />Counts as meaningful response</label>
      <button className="rounded-md border border-border bg-surface px-2 py-1.5 text-xs text-text hover:bg-hover" data-testid="add-response">Add response event</button>
    </form>
  );
}


