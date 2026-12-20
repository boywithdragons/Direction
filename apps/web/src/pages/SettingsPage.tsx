import { downloadBlob, nowIso } from '../features/jobs/utils';
import { spreadsheetSnapshotCsv, trackerCsv, validateBackup } from '../features/jobs/backup';
import type { JobRecord, SheetSyncState } from '../types';

export function SettingsPage({ jobs, replaceJobs, mergeImportedJobs, syncState, username, tab, onSync, onLogout }: { jobs: JobRecord[]; replaceJobs: (jobs: JobRecord[]) => Promise<void>; mergeImportedJobs: (jobs: JobRecord[]) => Promise<void>; syncState: SheetSyncState; username: string; tab: string; onSync: () => Promise<void>; onLogout: () => void }) {
  const exportJson = () => {
    downloadBlob(`direction-backup-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify({ schemaVersion: 1, exportedAt: nowIso(), jobs }, null, 2)], { type: 'application/json' }));
  };
  const exportCsv = () => {
    downloadBlob(`direction-tracker-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([trackerCsv(jobs)], { type: 'text/csv;charset=utf-8' }));
  };
  const exportSnapshot = () => {
    downloadBlob(`direction-sheet-snapshot-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([spreadsheetSnapshotCsv(jobs)], { type: 'text/csv;charset=utf-8' }));
  };
  const importJson = (file: File, mode: 'merge' | 'replace') => {
    void file.text().then(async (text) => {
      const result = validateBackup(text);
      if (!result.ok) throw new Error(result.errors.join(' '));
      if (mode === 'replace') {
        if (!window.confirm(`Replace ${jobs.length} local record(s) with ${result.jobs.length} backup record(s)? This cannot be undone.`)) return;
        await replaceJobs(result.jobs);
      } else {
        await mergeImportedJobs(result.jobs);
      }
      alert(`${mode === 'merge' ? 'Merged' : 'Restored'} ${result.jobs.length} record(s).${result.errors.length ? ` ${result.errors.join(' ')}` : ''}`);
    }).catch((e: unknown) => alert(e instanceof Error ? e.message : 'Import failed'));
  };
  const clearAll = async () => {
    if (!window.confirm('Clear all records from your mapped sheet?')) return;
    await replaceJobs([]);
  };

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4"><h2 className="text-xl font-semibold text-text">Settings</h2><p className="text-sm text-muted">Backups and workspace info.</p></div>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Backup & export</h3>
        <p className="text-xs text-muted">CSV uses the required tracker column order. Merge adds records; replace writes the backup to your mapped sheet after confirmation.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportJson} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover" data-testid="export-json">Export JSON backup</button>
          <button onClick={exportCsv} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover" data-testid="export-tracker-csv">Export tracker CSV</button>
          <button onClick={exportSnapshot} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover" data-testid="export-snapshot">Export sheet snapshot</button>
          <label className="cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Restore (merge)<input type="file" accept="application/json,.json" className="sr-only" data-testid="restore-merge" onChange={e=>{ const f=e.currentTarget.files?.[0]; if(f) importJson(f, 'merge'); e.currentTarget.value=''; }} /></label>
          <label className="cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Restore (replace)<input type="file" accept="application/json,.json" className="sr-only" onChange={e=>{ const f=e.currentTarget.files?.[0]; if(f) importJson(f, 'replace'); e.currentTarget.value=''; }} /></label>
        </div>
        <button onClick={()=>void clearAll()} className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">Clear mapped sheet records</button>
      </section>
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Workspace status</h3>
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted space-y-1">
          <div><span className="text-text">User:</span> {username}</div>
          <div><span className="text-text">Mapped tab:</span> {tab}</div>
          <div><span className="text-text">Records:</span> {jobs.length}</div>
          <div><span className="text-text">Last sync:</span> {syncState.lastSyncAt ? new Date(syncState.lastSyncAt).toLocaleString() : '—'}</div>
          <div><span className="text-text">Sync status:</span> {syncState.syncStatus}</div>
        </div>
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted">
          <p className="font-medium text-text">Privacy & safety</p>
          <ul className="mt-1 list-disc pl-4 space-y-1"><li>No automatic job search or scraping.</li><li>Only URLs you provide are opened/parsed.</li></ul>
        </div>
        <div className="flex gap-2"><button onClick={() => void onSync()} className="rounded bg-accent px-3 py-2 text-black">Sync now</button><button onClick={onLogout} className="rounded border border-border px-3 py-2">Logout</button></div>
      </section>
    </div>
  </div>;
}
