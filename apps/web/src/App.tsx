import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUIStore } from './stores/uiStore';
import { VaultSidebar } from './components/navigation/VaultSidebar';
import { WorkspaceLayout } from './layouts/WorkspaceLayout';
import { WorkspaceHeader } from './components/workspace/WorkspaceHeader';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { AllJobsPage } from './pages/AllJobsPage';
import { SpreadsheetPage } from './pages/SpreadsheetPage';
import { ContextPanel } from './components/context/ContextPanel';
import type { JobRecord } from './types';
import { CommandPalette } from './components/common/CommandPalette';
import { login, logout, sheetGateway } from './features/sheets/proxy';
import type { Session } from './features/auth/session';
import { recalc, markApplied, addResponse, addStatus, mergeJobs, initialSyncState } from './features/jobs/store';
import { nowIso } from './features/jobs/utils';
import { validateBackup } from './features/jobs/backup';

export function App() {
  const { activeView, selectedJobId, selectJob, setActiveView, search, statusFilter, sourceFilter, dateFilter } = useUIStore();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncState, setSyncState] = useState(initialSyncState());
  const [notice, setNotice] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const sessionRef = useRef<Session | null>(null);
  const revisionRef = useRef('');
  const jobsRef = useRef<JobRecord[]>([]);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const refresh = useCallback(async () => {
    setLoading(true);
    if (!session) { setLoading(false); return; }
    try {
      await writeQueueRef.current;
      const snapshot = await sheetGateway.read(session);
      if (sessionRef.current?.token !== session.token) return;
      jobsRef.current = snapshot.jobs;
      revisionRef.current = snapshot.revision;
      setJobs(snapshot.jobs);
      setReady(true);
      setNotice(null);
      setSyncState(prev => ({ ...prev, syncStatus: 'saved', lastSyncAt: new Date().toISOString(), tab: session.tab }));
    } catch (e) {
      if (sessionRef.current?.token === session.token) {
        setReady(false);
        setNotice(e instanceof Error ? e.message : 'Sync failed.');
        setSyncState(prev => ({ ...prev, syncStatus: 'failed' }));
      }
    } finally { if (sessionRef.current?.token === session.token) setLoading(false); }
  }, [session]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const handler = () => { void refresh(); };
    window.addEventListener('direction:refresh', handler);
    return () => window.removeEventListener('direction:refresh', handler);
  }, [refresh]);

  const persistJobs = useCallback(async (next: JobRecord[] | ((prev: JobRecord[]) => JobRecord[])) => {
    const run = async () => {
      if (!session || sessionRef.current?.token !== session.token || !ready) throw new Error('Sync the sheet before editing.');
      const resolved = typeof next === 'function' ? next(jobsRef.current) : next;
      try {
        const revision = await sheetGateway.write(session, resolved, revisionRef.current);
        if (sessionRef.current?.token !== session.token) return;
        revisionRef.current = revision;
        jobsRef.current = resolved;
        setJobs(resolved);
        setSyncState(prev => ({ ...prev, syncStatus: 'saved', lastSyncAt: new Date().toISOString() }));
      } catch (error) {
        if (sessionRef.current?.token === session.token) {
          setSyncState(prev => ({ ...prev, syncStatus: 'failed' }));
          window.alert(error instanceof Error ? error.message : 'Google Sheets save failed.');
        }
        throw error;
      }
    };
    const pending = writeQueueRef.current.then(run, run);
    writeQueueRef.current = pending.then(() => {}, () => {});
    return pending;
  }, [session, ready]);

  const handleLogout = useCallback(() => {
    const current = sessionRef.current;
    sessionRef.current = null;
    revisionRef.current = '';
    jobsRef.current = [];
    setSession(null);
    setReady(false);
    setJobs([]);
    setNotice(null);
    setSyncState(initialSyncState());
    useUIStore.setState({ activeView: 'dashboard', selectedJobId: null, search: '', statusFilter: 'all', sourceFilter: 'all', dateFilter: 'all', expandedVaultKeys: [], commandPaletteOpen: false });
    if (current) void logout(current).catch(() => {});
  }, []);

  const upsertJob = useCallback(async (job: JobRecord) => {
    await persistJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === job.id);
      return idx === -1 ? [job, ...prev] : prev.map((j) => j.id === job.id ? job : j);
    });
  }, [persistJobs]);

  const addOrMergeJob = useCallback(async (job: JobRecord) => {
    let message = 'Job saved.';
    await persistJobs((prev) => {
      const result = mergeJobs(prev, job);
      message = result.merged ? `Possible duplicate merged (${result.reason}).` : 'Job saved.';
      return result.jobs;
    });
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2200);
  }, [persistJobs]);

  const mergeImportedJobs = useCallback(async (imported: JobRecord[]) => {
    await persistJobs((prev) => {
      let next = [...prev];
      for (const job of imported) {
        const result = mergeJobs(next, job);
        next = result.jobs;
      }
      return next;
    });
  }, [persistJobs]);

  const importBackup = useCallback(async (file: File) => {
    const result = validateBackup(await file.text());
    if (!result.ok) throw new Error(result.errors.join(' '));
    await mergeImportedJobs(result.jobs);
    setNotice(`Imported ${result.jobs.length} record(s) without replacing existing data.`);
    window.setTimeout(() => setNotice(null), 3000);
  }, [mergeImportedJobs]);

  const patchJob = useCallback(async (id: string, patch: Partial<JobRecord>) => {
    await persistJobs((prev) => prev.map((j) => j.id === id ? recalc({ ...j, ...patch, lastUpdated: nowIso() }) : j));
  }, [persistJobs]);

  const deleteJob = useCallback(async (id: string) => {
    if (!window.confirm('Delete this record from DIRECTION and your sheet?')) return;
    await persistJobs((prev) => prev.filter((j) => j.id !== id));
    if (selectedJobId === id) selectJob(null);
  }, [persistJobs, selectedJobId, selectJob]);

  const archiveJob = useCallback(async (id: string, archived: boolean) => {
    await patchJob(id, { archived });
    setNotice(archived ? 'Record archived. Use Restore to undo.' : 'Record restored.');
    window.setTimeout(() => setNotice(null), 4000);
  }, [patchJob]);

  const selectedJob = useMemo(() => jobs.find((j) => j.id === selectedJobId) ?? null, [jobs, selectedJobId]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (activeView === 'applied' && !job.dateApplied && !['applied','awaiting_response','recruiter_responded','assessment','interview_scheduled','interview_completed','rejected','offer_received','offer_accepted'].includes(job.status)) return false;
      if (activeView === 'responses' && !job.responseEvents.some((r)=>r.countsAsResponse)) return false;
      if (activeView === 'interviews' && !(job.status.startsWith('interview') || job.responseEvents.some(r=>r.type==='interview_invitation'))) return false;
      if (activeView === 'followups' && !job.followUpDate) return false;
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && (job.source || 'Unknown') !== sourceFilter) return false;
      if (dateFilter !== 'all') {
        const days = dateFilter === '7d' ? 7 : dateFilter === '30d' ? 30 : 90;
        const ref = job.dateApplied ?? job.dateAdded;
        const dt = ref ? new Date(ref + 'T00:00:00Z').getTime() : NaN;
        if (Number.isNaN(dt) || (Date.now() - dt) > days * 86400000) return false;
      }
      if (!q) return true;
      const hay = [job.id, job.applicationId, job.company, job.title, job.source, job.sourceUrl, job.location, job.status, job.recruiterName, job.notes, job.tags.join(' '), job.skills.join(' ')].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [jobs, search, activeView, statusFilter, sourceFilter, dateFilter]);

  if (!session) return <form className="flex h-full items-center justify-center bg-canvas p-4 text-text" onSubmit={async e => { e.preventDefault(); if (loginBusy) return; const form = e.currentTarget; const data = new FormData(form); setLoginBusy(true); setLoginError(''); try { const next = await login(String(data.get('username') || ''), String(data.get('password') ?? '')); sessionRef.current = next; setSession(next); setReady(false); } catch (err) { setLoginError(err instanceof Error ? err.message : 'Login failed.'); } finally { setLoginBusy(false); } }}><div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-6"><h1 className="text-xl font-semibold">DIRECTION</h1><p className="text-sm text-muted">Sign in to your workspace</p><label className="block text-sm">Username<input name="username" autoComplete="username" className="mt-1 w-full rounded border border-border bg-canvas p-2" /></label><label className="block text-sm">Password<input name="password" type="password" autoComplete="current-password" className="mt-1 w-full rounded border border-border bg-canvas p-2" /></label>{loginError && <p role="alert" className="text-danger">{loginError}</p>}<button disabled={loginBusy} className="rounded bg-accent px-4 py-2 text-black">{loginBusy ? 'Signing in...' : 'Sign in'}</button></div></form>;
  if (!ready) return <div className="flex h-full items-center justify-center bg-canvas p-4 text-text"><div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-surface p-6"><h1 className="text-xl font-semibold">{loading ? 'Loading your sheet' : 'Sheet unavailable'}</h1>{notice && <p role="alert" className="text-danger">{notice}</p>}<div className="flex gap-2"><button className="rounded bg-accent px-4 py-2 text-black" onClick={() => void refresh()}>Retry sync</button><button className="rounded border border-border px-4 py-2" onClick={handleLogout}>Logout</button></div></div></div>;
  const dashboard = <DashboardPage jobs={jobs} onOpenJob={(id) => { selectJob(id); setActiveView('all-jobs'); }} onAddJob={addOrMergeJob} onMergeJobs={mergeImportedJobs} notice={notice} syncState={syncState} onNavigate={setActiveView} onImportBackup={importBackup} focusAddJob={activeView === 'add-job'} />;

  const content = (() => {
    switch (activeView) {
      case 'settings':
        return <SettingsPage jobs={jobs} replaceJobs={persistJobs} mergeImportedJobs={mergeImportedJobs} syncState={syncState} username={session!.username} tab={session!.tab} onSync={refresh} onLogout={handleLogout} />;
      case 'spreadsheet':
        return <SpreadsheetPage session={session!} syncState={syncState} sync={refresh} />;
      case 'add-job':
        return dashboard;
      case 'all-jobs':
      case 'applied':
      case 'responses':
      case 'interviews':
      case 'followups':
      case 'vault':
        return <AllJobsPage jobs={filteredJobs} allJobs={jobs} upsertJob={upsertJob} patchJob={patchJob} deleteJob={deleteJob} selectJob={(id)=>{selectJob(id);}} selectedJobId={selectedJobId} mode={activeView} />;
      case 'dashboard':
      default:
        return dashboard;
    }
  })();

  return (
    <div className="h-full bg-canvas text-text">
      <WorkspaceLayout
        left={<VaultSidebar jobs={jobs} loading={loading} />}
        header={<WorkspaceHeader syncState={syncState} jobsCount={jobs.length} username={session.username} onLogout={handleLogout} />}
        center={content}
        right={<ContextPanel job={selectedJob} onChange={patchJob} onDelete={deleteJob} onMarkApplied={(id)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(markApplied(j)); }} onAddResponse={(id, payload)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(addResponse(j, payload)); }} onStatus={(id,status)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(addStatus(j,status,'Status updated')); }} onArchive={(id,archived)=>{ void archiveJob(id,archived); }} />}
      />
      <CommandPalette />
    </div>
  );
}
