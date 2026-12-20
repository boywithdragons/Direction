import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { loadConnectionAsync, saveConnectionAsync } from './features/storage/db';
import { pullJobsFromSheet, requestAccessToken, saveSheetJob } from './features/sheets/sheets';
import { recalc, markApplied, addResponse, addStatus, mergeJobs, emptyConnection } from './features/jobs/store';
import { nowIso } from './features/jobs/utils';
import { validateBackup } from './features/jobs/backup';

export function App() {
  const { activeView, selectedJobId, selectJob, setActiveView, search, statusFilter, sourceFilter, dateFilter } = useUIStore();
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [connection, setConnection] = useState(emptyConnection());
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const c = await loadConnectionAsync();
    setConnection(c);
    setLoading(false);
    if (c.connected && c.mappingConfirmed) {
      try {
        const auth = await requestAccessToken('', 'readwrite');
        setJobs((await pullJobsFromSheet(auth.accessToken, c)).jobs);
      } catch { setNotice('Reconnect your spreadsheet to load saved jobs.'); }
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const handler = () => { void refresh(); };
    window.addEventListener('direction:refresh', handler);
    return () => window.removeEventListener('direction:refresh', handler);
  }, [refresh]);

  const persistJobs = useCallback(async (next: JobRecord[] | ((prev: JobRecord[]) => JobRecord[])) => {
    const resolved = typeof next === 'function' ? next(jobs) : next;
    try {
      for (const job of resolved) {
        if (!jobs.includes(job)) await saveSheetJob(connection, job);
      }
      setJobs(resolved);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Google Sheets save failed.');
      throw error;
    }
  }, [connection, jobs]);

  const persistConnection = useCallback(async (patch: Partial<typeof connection>) => {
    setConnection((prev) => { const next = { ...prev, ...patch }; void saveConnectionAsync(next); return next; });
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
    if (!window.confirm('Delete this record from DIRECTION? This does not delete rows from your Google Sheet.')) return;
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

  const dashboard = <DashboardPage jobs={jobs} onOpenJob={(id) => { selectJob(id); setActiveView('all-jobs'); }} onAddJob={addOrMergeJob} onMergeJobs={mergeImportedJobs} notice={notice} connection={connection} onNavigate={setActiveView} onImportBackup={importBackup} focusAddJob={activeView === 'add-job'} />;

  const content = (() => {
    switch (activeView) {
      case 'settings':
        return <SettingsPage jobs={jobs} replaceJobs={persistJobs} mergeImportedJobs={mergeImportedJobs} connection={connection} />;
      case 'spreadsheet':
        return <SpreadsheetPage jobs={jobs} connection={connection} updateConnection={persistConnection} mergeImportedJobs={async incoming => setJobs(incoming)} />;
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
        header={<WorkspaceHeader connection={connection} jobsCount={jobs.length} />}
        center={content}
        right={<ContextPanel job={selectedJob} onChange={patchJob} onDelete={deleteJob} onMarkApplied={(id)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(markApplied(j)); }} onAddResponse={(id, payload)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(addResponse(j, payload)); }} onStatus={(id,status)=>{ const j=jobs.find(x=>x.id===id); if(j) void upsertJob(addStatus(j,status,'Status updated')); }} onArchive={(id,archived)=>{ void archiveJob(id,archived); }} />}
      />
      <CommandPalette />
    </div>
  );
}
