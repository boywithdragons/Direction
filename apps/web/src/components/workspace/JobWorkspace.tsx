import { ExternalLink, Save, EyeOff, FileText, Copy, Download, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { JobRecord } from '../../types';
import { useUIStore } from '../../stores/uiStore';
import { StatusPill } from '../common/StatusPill';

function scoreTone(score: number): 'positive' | 'warning' | 'danger' | 'accent' {
  if (score >= 85) return 'positive';
  if (score >= 70) return 'warning';
  return 'danger';
}

function statusTone(status: JobRecord['status']) {
  switch (status) {
    case 'submitted': return 'positive';
    case 'ready_for_review': return 'accent';
    case 'saved': return 'warning';
    case 'rejected': return 'danger';
    default: return 'neutral';
  }
}

export function JobWorkspace({ jobs, selectedJob }: { jobs: JobRecord[]; selectedJob?: JobRecord }) {
  const { selectJob, selectedJobId, search, statusFilter, minMatch, workModeFilter, dateFilter, setStatusFilter, setMinMatch, setWorkModeFilter, setDateFilter, activeView } = useUIStore();
  const [notice, setNotice] = useState<string | null>(null);
  const [localState, setLocalState] = useState<Record<string, Partial<JobRecord>>>({});

  const merged = useMemo(() => jobs.map((j) => ({ ...j, ...(localState[j.id] ?? {}) })), [jobs, localState]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return merged.filter((job) => {
      if (activeView === 'saved' && job.status !== 'saved') return false;
      if (activeView === 'review' && job.status !== 'ready_for_review') return false;
      if (activeView === 'vault' && job.status !== 'submitted') return false;
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (job.matchScore < minMatch) return false;
      if (workModeFilter !== 'all' && job.workMode !== workModeFilter) return false;
      if (dateFilter === 'unknown' && job.postedAt) return false;
      if (dateFilter === '7d' && job.postedAt) {
        const days = (Date.now() - new Date(job.postedAt).getTime()) / 86400000;
        if (days > 7) return false;
      }
      if (dateFilter === '30d' && job.postedAt) {
        const days = (Date.now() - new Date(job.postedAt).getTime()) / 86400000;
        if (days > 30) return false;
      }
      if (!q) return true;
      const hay = `${job.title} ${job.company} ${job.location} ${job.skills.join(' ')} ${job.description}`.toLowerCase();
      return hay.includes(q);
    });
  }, [merged, search, statusFilter, minMatch, workModeFilter, dateFilter, activeView]);

  const selected = merged.find((j) => j.id === selectedJob?.id) ?? filtered[0];

  const patchJob = (id: string, patch: Partial<JobRecord>, message: string) => {
    setLocalState((s) => ({ ...s, [id]: { ...(s[id] ?? {}), ...patch } }));
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2200);
  };

  const copyLink = async (job: JobRecord) => {
    try {
      await navigator.clipboard.writeText(job.sourceUrl);
      setNotice('Job link copied.');
    } catch {
      setNotice('Clipboard unavailable. Copy manually from the source URL.');
    }
    window.setTimeout(() => setNotice(null), 2200);
  };

  const downloadDetails = (job: JobRecord) => {
    const blob = new Blob([JSON.stringify(job, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.id}-details.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Downloaded local job details JSON (sample data).');
    window.setTimeout(() => setNotice(null), 2200);
  };

  const openApply = (job: JobRecord) => {
    // Per spec: if company careers portal exists, open it first and open listing in second tab.
    if (job.verifiedEmployerUrl) {
      window.open(job.verifiedEmployerUrl, '_blank', 'noopener,noreferrer');
    }
    window.open(job.sourceUrl, '_blank', 'noopener,noreferrer');
    setNotice(job.verifiedEmployerUrl ? 'Opened employer site and source listing in new tabs.' : 'Opened source listing in a new tab.');
    window.setTimeout(() => setNotice(null), 2200);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-sm font-medium text-text">Job Intelligence Workspace</div>
          <StatusPill tone="neutral">{filtered.length} shown</StatusPill>
          <StatusPill tone="accent">Sample local data</StatusPill>
          {notice && <span className="text-xs text-positive">{notice}</span>}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          <label className="text-[11px] text-muted">Status
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-text">
              <option value="all">All</option>
              <option value="discovered">Discovered</option>
              <option value="saved">Saved</option>
              <option value="ready_for_review">Ready for review</option>
              <option value="submitted">Submitted</option>
            </select>
          </label>
          <label className="text-[11px] text-muted">Min match ({minMatch}%)
            <input type="range" min={0} max={100} value={minMatch} onChange={(e) => setMinMatch(Number(e.target.value))} className="mt-2 w-full accent-[#A78BFA]" />
          </label>
          <label className="text-[11px] text-muted">Work mode
            <select value={workModeFilter} onChange={(e) => setWorkModeFilter(e.target.value as any)} className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-text">
              <option value="all">All</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </label>
          <label className="text-[11px] text-muted">Date
            <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value as any)} className="mt-1 w-full rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-text">
              <option value="all">All</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="unknown">Date unverified</option>
            </select>
          </label>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section aria-label="Job results" className="min-h-0 border-b border-border xl:border-b-0 xl:border-r overflow-auto">
          {filtered.length === 0 ? (
            <div className="p-6 text-sm text-muted">No jobs match the current filters. Adjust filters or search to see results.</div>
          ) : (
            <ul className="divide-y divide-border/70">
              {filtered.map((job) => (
                <li key={job.id}>
                  <button onClick={() => selectJob(job.id)} className={`w-full px-4 py-3 text-left transition-colors hover:bg-hover ${selected?.id === job.id ? 'bg-surface' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-text">{job.title}</div>
                        <div className="truncate text-xs text-muted">{job.company} Â· {job.location}</div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className={`text-sm font-semibold ${job.matchScore >= 85 ? 'text-positive' : job.matchScore >= 70 ? 'text-warning' : 'text-danger'}`}>{job.matchScore}%</div>
                        <div className="text-[10px] text-muted">match</div>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <StatusPill tone={statusTone(job.status) as any}>{job.status.replaceAll('_', ' ')}</StatusPill>
                      <StatusPill tone="neutral">{job.workMode}</StatusPill>
                      <span className="text-[10px] text-muted">{job.postedLabel}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Job details" className="min-h-0 overflow-auto">
          {!selected ? (
            <div className="p-6 text-sm text-muted">Select a job to view details.</div>
          ) : (
            <div className="p-4 md:p-5">
              <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold tracking-tight text-text">{selected.title}</h2>
                    <StatusPill tone={scoreTone(selected.matchScore)}>{selected.matchScore}% match</StatusPill>
                    <StatusPill tone={statusTone(selected.status) as any}>{selected.status.replaceAll('_', ' ')}</StatusPill>
                  </div>
                  <p className="mt-1 text-sm text-muted">{selected.company} Â· {selected.location} Â· {selected.workMode} Â· {selected.employmentType}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>Salary: <span className="text-text">{selected.salary ?? 'Not published'}</span></span>
                    <span>Posted: <span className="text-text">{selected.postedLabel}</span></span>
                    <span>Source: <span className="text-text">{selected.source}</span></span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => openApply(selected)} className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110">
                    <ExternalLink size={14} /> Apply
                  </button>
                  <button onClick={() => patchJob(selected.id, { status: 'saved' }, 'Saved locally (sample state).')} className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover"><Save size={14} /> Save</button>
                  <button onClick={() => patchJob(selected.id, { status: 'rejected' }, 'Marked as hidden/rejected locally (sample state).')} className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover"><EyeOff size={14} /> Hide</button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setNotice('Compare view is planned (Phase 2+).')} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Compare</button>
                <button onClick={() => setNotice('Analysis panel is showing sample evidence in Phase 1.')} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Analyze</button>
                <button onClick={() => setNotice('Application preparation requires Phase 4 approval-gated workflow (not implemented).')} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Prepare Application</button>
                <button onClick={() => selected.verifiedEmployerUrl ? window.open(selected.verifiedEmployerUrl, '_blank', 'noopener,noreferrer') : setNotice('No verified employer URL in this sample record.')} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Open Employer Site</button>
                <button onClick={() => copyLink(selected)} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text"><Copy size={12} /> Copy Job Link</button>
                <button onClick={() => downloadDetails(selected)} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text"><Download size={12} /> Download Details</button>
                <button onClick={() => setNotice('Reminder scheduling is planned (Phase 5).')} className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted hover:bg-hover hover:text-text">Add Reminder</button>
              </div>

              <div className="mt-4 grid gap-4 2xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-surface/40 p-4">
                    <h3 className="text-sm font-semibold text-text">Job Description</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{selected.description}</p>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Responsibilities</h4>
                        <ul className="mt-2 space-y-1 text-sm text-muted list-disc pl-5">
                          {selected.responsibilities.map((r) => <li key={r}>{r}</li>)}
                        </ul>
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Requirements</h4>
                        <ul className="mt-2 space-y-1 text-sm text-muted list-disc pl-5">
                          {selected.requirements.map((r) => <li key={r}>{r}</li>)}
                        </ul>
                      </div>
                    </div>
                    <div className="mt-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Skills / Stack</h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selected.skills.map((skill) => <span key={skill} className="rounded-md border border-border bg-canvas px-2 py-1 text-xs text-muted">{skill}</span>)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-surface/40 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-text">Resume Workspace (Phase 1 scaffold)</h3>
                      <StatusPill tone="warning">No AI tailoring yet</StatusPill>
                    </div>
                    <p className="mt-2 text-xs text-muted">Side-by-side comparison will be evidence-grounded. No fabricated experience, metrics, or technologies. This phase shows placeholders only.</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-border bg-canvas/40 p-3">
                        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted"><FileText size={13} /> Original Resume</div>
                        <div className="space-y-2 text-xs text-muted">
                          <p className="rounded border border-border/70 bg-surface/40 p-2">Upload/parsing not implemented in Phase 1.</p>
                          <p className="rounded border border-border/70 bg-surface/40 p-2">Verified profile facts will appear here.</p>
                        </div>
                      </div>
                      <div className="rounded-lg border border-accent/20 bg-canvas/40 p-3">
                        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-accent"><Sparkles size={13} /> Proposed Tailored Resume (Preview)</div>
                        <div className="space-y-2 text-xs text-muted">
                          <p className="rounded border border-border/70 bg-surface/40 p-2">Planned: reword/reorder only verified content.</p>
                          <p className="rounded border border-border/70 bg-surface/40 p-2">Planned: diff labels (reworded/reordered/keyword/needs verification).</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-border bg-surface/40 p-4">
                    <h3 className="text-sm font-semibold text-text">Source & Verification</h3>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3"><dt className="text-muted">Source</dt><dd className="text-text text-right">{selected.source}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted">Source URL</dt><dd className="text-right"><a className="text-accent hover:underline break-all" href={selected.sourceUrl} target="_blank" rel="noreferrer">{selected.sourceUrl}</a></dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted">Verified employer link</dt><dd className="text-right">{selected.verifiedEmployerUrl ? <a className="text-accent hover:underline break-all" href={selected.verifiedEmployerUrl} target="_blank" rel="noreferrer">{selected.verifiedEmployerUrl}</a> : <span className="text-muted">Not verified</span>}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-muted">Confidence</dt><dd className="text-text">{selected.confidence}</dd></div>
                    </dl>
                  </div>

                  <div className="rounded-xl border border-border bg-surface/40 p-4">
                    <h3 className="text-sm font-semibold text-text">Compatibility Snapshot (Sample)</h3>
                    <p className="mt-1 text-xs text-muted">Evidence-based score display only. No hiring-outcome prediction.</p>
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center justify-between text-sm"><span className="text-muted">Match score</span><span className="font-semibold text-text">{selected.matchScore}/100</span></div>
                      <div className="h-2 rounded-full bg-canvas border border-border overflow-hidden"><div className="h-full bg-accent" style={{ width: `${selected.matchScore}%` }} /></div>
                    </div>
                    <div className="mt-3 space-y-2 text-xs">
                      <div className="rounded-md border border-positive/20 bg-positive/5 p-2 text-muted"><div className="mb-1 flex items-center gap-1 text-positive"><CheckCircle2 size={12} /> Matched evidence</div>{selected.evidence.matched.join(' Â· ') || 'None in sample'}</div>
                      <div className="rounded-md border border-warning/20 bg-warning/5 p-2 text-muted"><div className="mb-1 flex items-center gap-1 text-warning"><AlertCircle size={12} /> Missing / unverified</div>{[...selected.evidence.missingMandatory, ...selected.evidence.missingPreferred].join(' Â· ') || 'No gaps flagged in sample'}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}


