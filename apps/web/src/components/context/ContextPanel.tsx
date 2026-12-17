import { Mail, Phone, Building2, Link2, ShieldCheck, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import type { JobRecord } from '../../types';
import { StatusPill } from '../common/StatusPill';

function scoreLabel(score?: number) {
  if (score === undefined) return { label: 'Not analyzed', tone: 'neutral' as const };
  if (score >= 85) return { label: 'Strong match (evidence-based)', tone: 'positive' as const };
  if (score >= 70) return { label: 'Moderate match (evidence-based)', tone: 'warning' as const };
  return { label: 'Low match (evidence-based)', tone: 'danger' as const };
}

export function ContextPanel({ job, isLocalData = false }: { job?: JobRecord; isLocalData?: boolean }) {
  if (!job) {
    return <aside className="flex h-full min-h-0 flex-col border-l border-border bg-sidebar p-4 text-sm text-muted">Select a job to see context intelligence.</aside>;
  }
  const score = scoreLabel(job.matchScore);

  return (
    <aside className="flex h-full min-h-0 flex-col border-l border-border bg-sidebar" aria-label="Job context intelligence panel">
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-text">Context Intelligence</h2>
            <p className="text-[11px] text-muted">{isLocalData ? 'Saved local record. Analysis has not run.' : 'Reflects selected sample job.'}</p>
          </div>
          <StatusPill tone={score.tone}>{job.matchScore === undefined ? 'Not analyzed' : `${job.matchScore}%`}</StatusPill>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3 space-y-3">
        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><Building2 size={13} /> Company & Opportunity</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Company</dt><dd className="text-right text-text">{job.company}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Role</dt><dd className="text-right text-text">{job.title}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Location</dt><dd className="text-right text-text">{job.location}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Work arrangement</dt><dd className="text-right text-text">{job.workMode}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Employment</dt><dd className="text-right text-text">{job.employmentType}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Salary</dt><dd className="text-right text-text">{job.salary ?? 'Not published'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Source confidence</dt><dd className="text-right text-text">{job.confidence}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Official careers site</dt><dd className="text-right">{job.verifiedEmployerUrl ? <a className="text-accent hover:underline break-all" href={job.verifiedEmployerUrl} target="_blank" rel="noreferrer">{job.verifiedEmployerUrl}</a> : <span className="text-muted">Unverified / not provided</span>}</dd></div>
          </dl>
        </section>

        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><Mail size={13} /> Recruiter Communication Detection</h3>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted">Direct communication required?</span>
              <StatusPill tone={job.matchScore === undefined ? 'neutral' : job.communication.required ? 'warning' : 'neutral'}>{job.matchScore === undefined ? 'Not analyzed' : job.communication.required ? 'Yes (published)' : 'Not detected'}</StatusPill>
            </div>
            <div className="flex justify-between gap-3"><span className="text-muted">Channel</span><span className="text-text">{job.communication.channel ?? 'N/A'}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted">Recipient</span><span className="text-text">{job.communication.recipientName ?? 'Not published'}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted">Email</span><span className="text-text break-all">{job.communication.email ?? 'Not published'}</span></div>
            <div className="rounded-md border border-border bg-canvas/40 p-2">
              <div className="text-[11px] font-medium text-muted mb-1">Evidence / instructions</div>
              <p className="text-xs text-muted leading-5">{job.communication.instructions ? `${job.communication.instructions} ` : ''}{job.communication.evidence}</p>
            </div>
            <p className="text-[11px] text-muted">No guessed contacts or message sending. Recruiter outreach is not implemented.</p>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><ShieldCheck size={13} /> Candidate-Job Compatibility</h3>
          {job.matchScore === undefined ? (
            <p className="mt-3 rounded-md border border-border bg-canvas/40 p-3 text-xs leading-5 text-muted">
              No profile-to-job analysis has run. DIRECTION does not infer a
              match score or skills gap from this listing alone.
            </p>
          ) : <div className="mt-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="text-2xl font-semibold text-text">{job.matchScore}<span className="text-sm text-muted">/100</span></div>
                <div className="text-[11px] text-muted">{score.label}</div>
              </div>
              <StatusPill tone="neutral">Confidence: {job.confidence}</StatusPill>
            </div>
            <div className="mt-3 h-2 rounded-full bg-canvas border border-border overflow-hidden"><div className="h-full bg-accent" style={{ width: `${job.matchScore}%` }} /></div>
            <p className="mt-2 text-[11px] text-muted leading-5">Scoring is not implemented. This sample value is illustrative only and is <span className="text-text">not</span> a hiring probability.</p>
          </div>}

          {job.matchScore !== undefined && <div className="mt-3 space-y-2">
            <div className="rounded-md border border-positive/20 bg-positive/5 p-2">
              <div className="mb-1 flex items-center gap-1 text-xs font-medium text-positive"><CheckCircle2 size={12} /> Matched evidence</div>
              <ul className="space-y-1 text-xs text-muted">{job.evidence.matched.map((m) => <li key={m}>• {m}</li>)}</ul>
            </div>
            <div className="rounded-md border border-warning/20 bg-warning/5 p-2">
              <div className="mb-1 flex items-center gap-1 text-xs font-medium text-warning"><AlertTriangle size={12} /> Missing / needs verification</div>
              <ul className="space-y-1 text-xs text-muted">
                {job.evidence.missingMandatory.map((m) => <li key={m}>• Missing mandatory: {m}</li>)}
                {job.evidence.missingPreferred.map((m) => <li key={m}>• Missing preferred: {m}</li>)}
                {job.evidence.missingMandatory.length === 0 && job.evidence.missingPreferred.length === 0 && <li>• No gaps flagged in sample.</li>}
              </ul>
            </div>
            <div className="rounded-md border border-border bg-canvas/40 p-2">
              <div className="mb-1 flex items-center gap-1 text-xs font-medium text-muted"><XCircle size={12} /> Not verified</div>
              <p className="text-xs text-muted">No real resume parsing, no live LLM scoring, no automated eligibility decisions.</p>
            </div>
          </div>}
        </section>

        <section className="rounded-xl border border-border bg-surface/35 p-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><Link2 size={13} /> Actions (safe)</h3>
          <div className="mt-2 text-xs text-muted space-y-1">
            <p>• Apply opens external tabs only (no auto-submit).</p>
            <p>{isLocalData ? '• Save creates a local application record; Archive hides the listing without deleting it.' : '• Save/Hide update local UI state in this phase.'}</p>
            <p>• Email drafting/sending is blocked until configured + approved.</p>
          </div>
        </section>
      </div>
    </aside>
  );
}
