import { downloadBlob, nowIso, toCsv } from '../features/jobs/utils';
import { normalizeJobRecords } from '../features/jobs/store';
import type { JobRecord, SpreadsheetConnection } from '../types';

export function SettingsPage({ jobs, replaceJobs, connection }: { jobs: JobRecord[]; replaceJobs: (jobs: JobRecord[]) => Promise<void>; connection: SpreadsheetConnection }) {
  const exportJson = () => {
    downloadBlob(`direction-backup-${new Date().toISOString().slice(0, 10)}.json`, new Blob([JSON.stringify({ schemaVersion: 1, exportedAt: nowIso(), jobs }, null, 2)], { type: 'application/json' }));
  };
  const exportCsv = () => {
    const cols = ['Job ID', 'Application ID', 'Company', 'Job Role', 'Source', 'Job Link', 'Location', 'Date Added', 'Date Applied', 'Status', 'Follow-Up Date', 'Notes', 'Last Updated'];
    const rows = jobs.map((j) => ({ 'Job ID': j.id, 'Application ID': j.applicationId ?? '', 'Company': j.company, 'Job Role': j.title, 'Source': j.source, 'Job Link': j.sourceUrl ?? '', 'Location': j.location, 'Date Added': j.dateAdded, 'Date Applied': j.dateApplied ?? '', 'Status': j.status, 'Follow-Up Date': j.followUpDate ?? '', 'Notes': j.notes, 'Last Updated': j.lastUpdated }));
    downloadBlob(`direction-jobs-${new Date().toISOString().slice(0, 10)}.csv`, new Blob([toCsv(rows, cols)], { type: 'text/csv;charset=utf-8' }));
  };
  const importJson = (file: File) => {
    void file.text().then(async (text) => {
      const parsed: unknown = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === 'object' && Array.isArray((parsed as { jobs?: unknown }).jobs) ? (parsed as { jobs: unknown[] }).jobs : null);
      if (!arr) throw new Error('Backup JSON must contain a jobs array.');
      const jobs = normalizeJobRecords(arr);
      if (!jobs.length) throw new Error('No valid job records were found in that backup.');
      await replaceJobs(jobs);
      alert(`Backup imported (${jobs.length} records).`);
    }).catch((e: unknown) => alert(e instanceof Error ? e.message : 'Import failed'));
  };
  const clearAll = async () => {
    if (!window.confirm('Clear all local DIRECTION records from this browser? This does not affect your Google Sheet.')) return;
    await replaceJobs([]);
  };

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4"><h2 className="text-xl font-semibold text-text">Settings</h2><p className="text-sm text-muted">Local preferences, backups, and workspace info. No secrets are stored in source files.</p></div>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Backup & export</h3>
        <p className="text-xs text-muted">Exports contain only your saved records from this browser workspace.</p>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportJson} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Export JSON backup</button>
          <button onClick={exportCsv} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Export CSV</button>
          <label className="cursor-pointer rounded-md border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-hover">Import JSON<input type="file" accept="application/json,.json" className="sr-only" onChange={e=>{ const f=e.currentTarget.files?.[0]; if(f) importJson(f); e.currentTarget.value=''; }} /></label>
        </div>
        <button onClick={()=>void clearAll()} className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">Clear local records</button>
      </section>
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Workspace status</h3>
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted space-y-1">
          <div><span className="text-text">Local records:</span> {jobs.length}</div>
          <div><span className="text-text">Spreadsheet connected:</span> {connection.connected ? 'Yes' : 'No'}</div>
          <div><span className="text-text">Spreadsheet title:</span> {connection.title || '—'}</div>
          <div><span className="text-text">Last sync:</span> {connection.lastSyncAt ? new Date(connection.lastSyncAt).toLocaleString() : '—'}</div>
          <div><span className="text-text">Sync status:</span> {connection.syncStatus}</div>
        </div>
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted">
          <p className="font-medium text-text">Privacy & safety</p>
          <ul className="mt-1 list-disc pl-4 space-y-1"><li>No automatic job search or scraping.</li><li>Only URLs you provide are opened/parsed.</li><li>Google access is per-user and should use least-privilege scopes.</li><li>No secrets are committed to GitHub.</li></ul>
        </div>
      </section>
    </div>
  </div>;
}

