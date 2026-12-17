import type { JobRecord } from '../types';
import { StatusPill } from '../components/common/StatusPill';

export function DashboardPage({ jobs, onOpenJob, isLocalData = false }: { jobs: JobRecord[]; onOpenJob: (id: string) => void; isLocalData?: boolean }) {
  const cards = [
    ['Discovered jobs', jobs.length, 'accent'],
    ['Analyzed jobs', jobs.filter((j) => j.matchScore !== undefined).length, 'positive'],
    ['Saved jobs', jobs.filter((j) => j.status === 'saved').length, 'warning'],
    ['Submitted applications', jobs.filter((j) => j.status === 'submitted').length, 'neutral'],
  ] as const;
  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4"><h2 className="text-xl font-semibold text-text">Dashboard</h2><p className="text-sm text-muted">{isLocalData ? 'Metrics are computed from your connected records.' : 'Connect the local API to load your jobs and application history.'}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, tone]) => <div key={label} className="rounded-xl border border-border bg-surface/40 p-4"><div className="text-xs text-muted">{label}</div><div className="mt-2 flex items-end justify-between"><div className="text-2xl font-semibold text-text">{value}</div><StatusPill tone={tone}>{isLocalData ? 'Observed' : 'Unavailable'}</StatusPill></div></div>)}</div>
    <section className="mt-4 rounded-xl border border-border bg-surface/40 p-4"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-text">Recent jobs</h3><StatusPill tone="neutral">{isLocalData ? 'Connected records' : 'Awaiting connection'}</StatusPill></div><div className="mt-3 divide-y divide-border/70">{jobs.length === 0 ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center"><p className="text-sm text-text">No jobs found</p><p className="mt-1 text-xs text-muted">Connect the API, then use Discover to import a permitted job URL or add a verified listing.</p></div> : jobs.map((job) => <button key={job.id} onClick={() => onOpenJob(job.id)} className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-3 text-left hover:bg-hover/40"><div className="min-w-0"><div className="truncate text-sm text-text">{job.title}</div><div className="truncate text-xs text-muted">{job.company} · {job.location}</div></div><div className="flex items-center gap-2"><StatusPill tone={job.matchScore === undefined ? 'neutral' : job.matchScore >= 85 ? 'positive' : 'warning'}>{job.matchScore === undefined ? 'Not analyzed' : `${job.matchScore}%`}</StatusPill><span className="text-[11px] text-muted">{job.status.replaceAll('_', ' ')}</span></div></button>)}</div></section>
    <section className="mt-4 rounded-xl border border-border bg-surface/30 p-4"><h3 className="text-sm font-semibold text-text">Safety boundaries</h3><ul className="mt-2 grid gap-2 text-sm text-muted md:grid-cols-2 list-disc pl-5"><li>No job applications are submitted automatically.</li><li>No emails or messages are sent automatically.</li><li>External integrations require explicit configuration.</li><li>Only observed records appear in metrics.</li></ul></section>
  </div>;
}
