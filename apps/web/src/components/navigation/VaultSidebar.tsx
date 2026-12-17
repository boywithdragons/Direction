import { ChevronDown, ChevronRight, Folder, CalendarDays, Layers, CheckCircle2, Clock3 } from 'lucide-react';
import { navItems } from '../../routes/routes';
import { useUIStore } from '../../stores/uiStore';
import { sampleJobs } from '../../features/jobs/sampleJobs';
import type { JobRecord } from '../../types';
import { StatusPill } from '../common/StatusPill';

function isoDateLabel(iso?: string) {
  if (!iso) return null;
  return iso.slice(0, 10);
}

function weekOfMonth(date: Date) {
  // Documented rule: week-of-month = ceil(day-of-month / 7), calendar-based, Monday-Sunday independent.
  // Uses UTC day to match ISO date keys (YYYY-MM-DD) and avoid timezone shifts.
  return Math.ceil(date.getUTCDate() / 7);
}

function buildVaultGroups(jobs: JobRecord[]) {
  const byDate = new Map<string, JobRecord[]>();
  for (const job of jobs.filter((j) => j.status === 'submitted' && j.appliedDate)) {
    const key = job.appliedDate!;
    byDate.set(key, [...(byDate.get(key) ?? []), job]);
  }
  const dates = Array.from(byDate.keys()).sort((a, b) => (a < b ? 1 : -1));
  const tree: Record<string, Record<string, Record<string, string[]>>> = {};
  for (const d of dates) {
    const dt = new Date(d + 'T00:00:00Z');
    const year = String(dt.getUTCFullYear());
    const month = dt.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
    const week = `Week ${weekOfMonth(dt)}`;
    tree[year] ??= {};
    tree[year][month] ??= {};
    tree[year][month][week] ??= [];
    tree[year][month][week].push(d);
  }
  return { byDate, tree, dates };
}

export function VaultSidebar({
  jobs = sampleJobs,
  isLocalData = false,
}: {
  jobs?: JobRecord[];
  isLocalData?: boolean;
}) {
  const { activeView, setActiveView, leftPanelOpen, expandedView, setExpandedView, selectedJobId, selectJob, expandedVaultKeys, toggleVaultKey } = useUIStore();
  const { byDate, tree } = buildVaultGroups(jobs);
  const appliedCount = jobs.filter((j) => j.status === 'submitted').length;
  const notAppliedCount = jobs.filter((j) => j.status !== 'submitted').length;
  const notApplied = jobs.filter((j) => j.status !== 'submitted');

  const isOpen = (key: string) => expandedVaultKeys.includes(key);

  const NotAppliedCard = (
    <div className={`rounded-lg border ${expandedView === 'not_applied' ? 'border-accent/25 bg-accent/5' : 'border-border bg-surface/30'}`}>
      <button className="flex w-full items-center justify-between px-2 py-2 text-left" onClick={() => setExpandedView('not_applied')} aria-expanded={expandedView === 'not_applied'}>
        <span className="flex items-center gap-2 text-sm"><Clock3 size={14} className="text-warning" />Not Applied</span>
        <span className="flex items-center gap-2"><span className="text-xs text-muted">{notAppliedCount}</span>{expandedView === 'not_applied' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
      </button>
      {expandedView === 'not_applied' && (
        <div className="border-t border-border/70 px-2 py-2 space-y-1">
          {notApplied.map((job) => (
            <button key={job.id} onClick={() => { selectJob(job.id); setActiveView('discover'); }} className={`w-full rounded-md px-2 py-1.5 text-left hover:bg-hover ${selectedJobId === job.id ? 'bg-hover ring-1 ring-accent/20' : ''}`}>
              <div className="truncate text-xs text-text">{job.title}</div>
              <div className="truncate text-[11px] text-muted">{job.company} · {job.status}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const AppliedCard = (
    <div className={`rounded-lg border ${expandedView === 'applied' ? 'border-accent/25 bg-accent/5' : 'border-border bg-surface/30'}`}>
      <button className="flex w-full items-center justify-between px-2 py-2 text-left" onClick={() => setExpandedView('applied')} aria-expanded={expandedView === 'applied'}>
        <span className="flex items-center gap-2 text-sm"><CheckCircle2 size={14} className="text-positive" />Applied</span>
        <span className="flex items-center gap-2"><span className="text-xs text-muted">{appliedCount}</span>{expandedView === 'applied' ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
      </button>
      {expandedView === 'applied' && (
        <div className="border-t border-border/70 px-1 py-2">
          {Object.entries(tree).sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([year, months]) => {
            const yearKey = `y-${year}`;
            return (
              <div key={yearKey} className="mb-1">
                <button className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs text-muted hover:bg-hover hover:text-text" onClick={() => toggleVaultKey(yearKey)}>
                  {isOpen(yearKey) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<Folder size={13} />{year}
                </button>
                {isOpen(yearKey) && <div className="ml-3 border-l border-border/60 pl-2">
                  {Object.entries(months).map(([month, weeks]) => {
                    const monthKey = `${yearKey}-${month}`;
                    return (
                      <div key={monthKey}>
                        <button className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs text-muted hover:bg-hover hover:text-text" onClick={() => toggleVaultKey(monthKey)}>
                          {isOpen(monthKey) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<Layers size={13} />{month}
                        </button>
                        {isOpen(monthKey) && <div className="ml-3 border-l border-border/60 pl-2">
                          {Object.entries(weeks).map(([week, dates]) => {
                            const weekKey = `${monthKey}-${week}`;
                            return (
                              <div key={weekKey}>
                                <button className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-xs text-muted hover:bg-hover hover:text-text" onClick={() => toggleVaultKey(weekKey)}>
                                  {isOpen(weekKey) ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{week}
                                </button>
                                {isOpen(weekKey) && <div className="ml-4 space-y-1 py-1">
                                  {dates.map((d) => {
                                    const dayJobs = byDate.get(d) ?? [];
                                    return (
                                      <div key={d} className="rounded-md border border-border/60 bg-canvas/30">
                                        <div className="flex items-center justify-between px-2 py-1 text-[11px] text-muted">
                                          <span className="flex items-center gap-1"><CalendarDays size={12} />{d}</span>
                                          <span>{dayJobs.length} applied</span>
                                        </div>
                                        <div className="space-y-1 px-1 pb-1">
                                          {dayJobs.map((job) => (
                                            <button key={job.id} onClick={() => { selectJob(job.id); setActiveView('vault'); }} className={`w-full rounded px-2 py-1 text-left hover:bg-hover ${selectedJobId === job.id ? 'bg-hover ring-1 ring-accent/20' : ''}`}>
                                              <div className="truncate text-[11px] text-text">{job.title}</div>
                                              <div className="truncate text-[10px] text-muted">{job.company} · {job.status}</div>
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>}
                              </div>
                            );
                          })}
                        </div>}
                      </div>
                    );
                  })}
                </div>}
              </div>
            );
          })}
          {Object.keys(tree).length === 0 && <div className="px-2 py-2 text-xs text-muted">{isLocalData ? 'No submitted applications have been recorded.' : 'No submitted applications in local sample data yet.'}</div>}
        </div>
      )}
    </div>
  );

  // When one group expands, keep the other group's header at the top (sticky) so it is always one click away.
  const orderedGroups = expandedView === 'applied' ? [NotAppliedCard, AppliedCard] : [AppliedCard, NotAppliedCard];

  return (
    <aside className={`min-h-0 border-r border-border bg-sidebar ${leftPanelOpen ? 'flex' : 'hidden'} w-full flex-col`} aria-label="Application vault and navigation">
      <div className="border-b border-border px-3 py-3">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-md border border-accent/30 bg-accent/10 text-accent grid place-items-center font-semibold">D</div>
          <div>
            <div className="text-sm font-semibold tracking-wide">DIRECTION</div>
            <div className="text-[11px] text-muted">Personal job intelligence</div>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        <div className="mb-3">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Workspace</div>
          <nav className="space-y-0.5" aria-label="Primary navigation">
            {navItems.filter((n) => n.group === 'main').map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${activeView === item.id ? 'bg-accent/15 text-text ring-1 ring-accent/25' : 'text-muted hover:bg-hover hover:text-text'}`}
                aria-current={activeView === item.id ? 'page' : undefined}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mb-3">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Workflow</div>
          <nav className="space-y-0.5" aria-label="Workflow navigation">
            {navItems.filter((n) => n.group === 'workflow').map((item) => (
              <button key={item.id} onClick={() => setActiveView(item.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${activeView === item.id ? 'bg-accent/15 text-text ring-1 ring-accent/25' : 'text-muted hover:bg-hover hover:text-text'}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mb-3">
          <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">System</div>
          <nav className="space-y-0.5" aria-label="System navigation">
            {navItems.filter((n) => n.group === 'system').map((item) => (
              <button key={item.id} onClick={() => setActiveView(item.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors ${activeView === item.id ? 'bg-accent/15 text-text ring-1 ring-accent/25' : 'text-muted hover:bg-hover hover:text-text'}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-4 border-t border-border pt-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Application Groups</div>
            <StatusPill tone="accent">{isLocalData ? 'Local' : 'Sample'}</StatusPill>
          </div>

          <div className="space-y-2">
            <div className="sticky top-0 z-10 bg-sidebar/95 pb-1 backdrop-blur">
              {orderedGroups[0]}
            </div>
            {orderedGroups[1]}
            <p className="px-1 pt-1 text-[10px] leading-relaxed text-muted">Both groups remain accessible. When one is expanded, the other header stays at the top (sticky) for one-click switching.</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
