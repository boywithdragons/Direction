import type { JobRecord } from '../types';
import { implementationStatus } from '../features/status/implementationStatus';
import { StatusPill } from '../components/common/StatusPill';

export function DashboardPage({ jobs, onOpenJob, isLocalData = false }: { jobs: JobRecord[]; onOpenJob: (id: string) => void; isLocalData?: boolean }) {
  const submitted = jobs.filter((j) => j.status === 'submitted').length;
  const saved = jobs.filter((j) => j.status === 'saved').length;
  const review = jobs.filter((j) => j.status === 'ready_for_review').length;
  const highMatch = jobs.filter((j) => j.matchScore !== undefined && j.matchScore >= 85).length;
  const analyzed = jobs.filter((j) => j.matchScore !== undefined).length;

  return (
    <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-text">Dashboard</h2>
        <p className="text-sm text-muted">{isLocalData ? 'Metrics below are computed from records in your local database. No match analysis is available yet.' : 'Metrics below are computed from bundled sample records only.'}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: isLocalData ? 'Local job records' : 'Discovered (sample)', value: jobs.length, tone: 'accent' as const },
          { label: isLocalData ? 'Analyzed jobs' : 'High match (>=85)', value: isLocalData ? analyzed : highMatch, tone: 'positive' as const },
          { label: 'Ready for review', value: review, tone: 'warning' as const },
          { label: 'Submitted (tracked)', value: submitted, tone: 'neutral' as const }
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-border bg-surface/40 p-4">
            <div className="text-xs text-muted">{card.label}</div>
            <div className="mt-2 flex items-end justify-between">
              <div className="text-2xl font-semibold text-text">{card.value}</div>
              <StatusPill tone={card.tone}>Local</StatusPill>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-text">{isLocalData ? 'Recent local job records' : 'Recent jobs (sample)'}</h3>
            <StatusPill tone="neutral">{isLocalData ? 'Manual records only' : 'No live connectors'}</StatusPill>
          </div>
          <div className="mt-3 divide-y divide-border/70">
            {jobs.map((job) => (
              <button key={job.id} onClick={() => onOpenJob(job.id)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-hover/40 px-2 rounded-md">
                <div className="min-w-0">
                  <div className="truncate text-sm text-text">{job.title}</div>
                  <div className="truncate text-xs text-muted">{job.company} · {job.location}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill tone={job.matchScore === undefined ? 'neutral' : job.matchScore >= 85 ? 'positive' : job.matchScore >= 70 ? 'warning' : 'danger'}>{job.matchScore === undefined ? 'Not analyzed' : `${job.matchScore}%`}</StatusPill>
                  <span className="text-[11px] text-muted">{job.status.replaceAll('_',' ')}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <h3 className="text-sm font-semibold text-text">Implementation status (truthful)</h3>
          <p className="mt-1 text-xs text-muted">Current implementation status; sample values are labeled and local records are not analyzed.</p>
          <div className="mt-3 space-y-2">
            {implementationStatus.map((item) => (
              <div key={`${item.area}-${item.capability}`} className="rounded-lg border border-border bg-canvas/30 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm text-text">{item.capability}</div>
                    <div className="text-[11px] text-muted">{item.area}</div>
                  </div>
                  <StatusPill tone={item.status === 'LIVE' ? 'positive' : item.status === 'LOCALLY FUNCTIONAL' ? 'accent' : item.status === 'REQUIRES CONFIGURATION' ? 'warning' : 'neutral'}>{item.status}</StatusPill>
                </div>
                <p className="mt-2 text-xs text-muted leading-5">{item.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-4 rounded-xl border border-border bg-surface/30 p-4">
        <h3 className="text-sm font-semibold text-text">Safety boundaries</h3>
        <ul className="mt-2 grid gap-2 text-sm text-muted md:grid-cols-2 list-disc pl-5">
          <li>No job applications are submitted automatically.</li>
          <li>No emails/messages are sent automatically.</li>
          <li>Current local features require no external credentials.</li>
          <li>Sample records are labeled; no live job connector is enabled.</li>
        </ul>
      </div>
    </div>
  );
}
