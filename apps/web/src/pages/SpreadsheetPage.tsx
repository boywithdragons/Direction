import { useState } from 'react';
import type { JobRecord, SpreadsheetConnection } from '../types';
import { hasGoogleConfig, parseSpreadsheetId, requestAccessToken, inspectSpreadsheet, pullJobsFromSheet, pushJobsToSheet } from '../features/sheets/sheets';
import { suggestMapping, DIRECTION_FIELDS } from '../features/sheets/mapping';
import { formatDate } from '../features/jobs/utils';

export function SpreadsheetPage({ jobs, connection, updateConnection, mergeImportedJobs }: { jobs: JobRecord[]; connection: SpreadsheetConnection; updateConnection: (patch: Partial<SpreadsheetConnection>) => Promise<void>; mergeImportedJobs: (jobs: JobRecord[]) => Promise<void>; }) {
  const [input, setInput] = useState(connection.spreadsheetUrl ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string,string>>(connection.mapping ?? {});
  const [error, setError] = useState<string | null>(null);
  const [sheetName, setSheetName] = useState<string>('');
  const [previewCount, setPreviewCount] = useState<number>(0);

  const connect = async () => {
    setError(null);
    const spreadsheetId = parseSpreadsheetId(input);
    if (!spreadsheetId) { setError('Enter a valid Google Sheets URL or spreadsheet ID.'); return; }
    if (!hasGoogleConfig()) { setError('Google sign-in is not configured in this build (missing VITE_GOOGLE_CLIENT_ID). You can still use DIRECTION locally and export CSV/JSON.'); await updateConnection({ connected: false, spreadsheetId, spreadsheetUrl: input, syncStatus: 'requires_auth', message: 'Missing Google client configuration.' }); return; }
    setBusy('Connecting...');
    try {
      const auth = await requestAccessToken('consent');
      await updateConnection({ syncStatus: 'syncing', message: 'Inspecting spreadsheet...' });
      const meta = await inspectSpreadsheet(auth.accessToken, spreadsheetId);
      const suggested = suggestMapping(meta.headers);
      setHeaders(meta.headers); setMapping((m)=>({ ...suggested, ...m })); setSheetName(meta.targetSheet || ''); setPreviewCount(meta.rows.length);
      await updateConnection({ connected: true, spreadsheetId, spreadsheetUrl: input.trim(), title: meta.title, accountEmail: auth.email, lastSyncAt: new Date().toISOString(), syncStatus: 'idle', message: `Connected. Found ${meta.rows.length} row(s) in ${meta.targetSheet || 'sheet'}. Review mapping before import/sync.`, mapping: { ...suggested, ...(connection.mapping ?? {}) } });
    } catch (e: any) {
      setError(e?.message || 'Failed to connect spreadsheet.');
      await updateConnection({ syncStatus: 'failed', message: e?.message || 'Failed to connect spreadsheet.' });
    } finally { setBusy(null); }
  };

  const pull = async () => {
    setError(null); if (!connection.spreadsheetId) return setError('Connect a spreadsheet first.');
    if (!hasGoogleConfig()) return setError('Missing VITE_GOOGLE_CLIENT_ID; cannot call Google APIs from this build.');
    setBusy('Importing from Google Sheets...');
    try {
      const auth = await requestAccessToken('');
      await updateConnection({ syncStatus: 'syncing', message: 'Reading spreadsheet...' });
      const result = await pullJobsFromSheet(auth.accessToken, { ...connection, mapping });
      setHeaders(result.headers); setMapping(result.mapping); setSheetName(result.sheetName); setPreviewCount(result.jobs.length);
      if (result.jobs.length > 0) await mergeImportedJobs(result.jobs);
      await updateConnection({ connected: true, title: result.title, mapping: result.mapping, lastSyncAt: new Date().toISOString(), syncStatus: 'saved', message: `Imported/merged ${result.jobs.length} row(s) from ${result.sheetName}. Existing local records were kept and duplicates merged by URL/job identity.` });
    } catch (e: any) { setError(e?.message || 'Import failed.'); await updateConnection({ syncStatus: 'failed', message: e?.message || 'Import failed.' }); }
    finally { setBusy(null); }
  };

  const push = async () => {
    setError(null); if (!connection.spreadsheetId) return setError('Connect a spreadsheet first.');
    if (!hasGoogleConfig()) return setError('Missing VITE_GOOGLE_CLIENT_ID; cannot call Google APIs from this build.');
    setBusy('Syncing to Google Sheets...');
    try {
      const auth = await requestAccessToken('');
      await updateConnection({ syncStatus: 'syncing', message: 'Writing to spreadsheet...' });
      const result = await pushJobsToSheet(auth.accessToken, { ...connection, mapping }, jobs);
      await updateConnection({ connected: true, title: result.title, mapping: result.mapping, lastSyncAt: new Date().toISOString(), syncStatus: 'saved', message: `Synced ${jobs.length} record(s) to ${result.sheetName}.` });
    } catch (e: any) { setError(e?.message || 'Sync failed.'); await updateConnection({ syncStatus: 'failed', message: e?.message || 'Sync failed.' }); }
    finally { setBusy(null); }
  };

  const disconnect = async () => {
    await updateConnection({ connected: false, syncStatus: 'disconnected', message: 'Disconnected. Local records remain on this device.', spreadsheetId: undefined, spreadsheetUrl: undefined, title: undefined, accountEmail: undefined, lastSyncAt: undefined });
    setHeaders([]); setPreviewCount(0);
  };

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4"><h2 className="text-xl font-semibold text-text">My Spreadsheet</h2><p className="text-sm text-muted">Connect your own Google Spreadsheet as the cloud source of record. DIRECTION never uses a shared spreadsheet for all users.</p></div>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Connect Google Spreadsheet</h3>
        <label className="block text-xs text-muted">Google Sheets URL or spreadsheet ID<input value={input} onChange={e=>setInput(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <div className="flex flex-wrap gap-2">
          <button onClick={()=>void connect()} disabled={!!busy} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black disabled:opacity-60">{busy==='Connecting...' ? busy : 'Connect / Authorize'}</button>
          <button onClick={()=>void pull()} disabled={!!busy || !connection.connected} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60">Import from Sheet</button>
          <button onClick={()=>void push()} disabled={!!busy || !connection.connected} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60">Sync DIRECTION to Sheet</button>
          <button onClick={()=>void disconnect()} disabled={!!busy} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted">Disconnect</button>
        </div>
        {busy && <p className="text-xs text-warning">{busy}</p>}
        {error && <p className="text-xs text-danger">{error}</p>}
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted space-y-1">
          <div><span className="text-text">Status:</span> {connection.syncStatus.replaceAll('_',' ')}</div>
          <div><span className="text-text">Spreadsheet:</span> {connection.title || 'Not connected'}</div>
          <div><span className="text-text">Account:</span> {connection.accountEmail || 'Not signed in'}</div>
          <div><span className="text-text">Last sync:</span> {connection.lastSyncAt ? formatDate(connection.lastSyncAt) : 'Not yet'}</div>
          <div><span className="text-text">Message:</span> {connection.message || '—'}</div>
        </div>
        <div className="rounded-lg border border-warning/20 bg-warning/5 p-3 text-xs text-muted">
          <p className="font-medium text-warning">Setup required for live Google sync</p>
          <p className="mt-1">Add <code className="text-text">VITE_GOOGLE_CLIENT_ID</code> to a local <code className="text-text">.env</code> file (do not commit it). In Google Cloud, create an OAuth client for a Web application, enable Google Sheets API, and allow your local/dev origin.</p>
          <p className="mt-1">If Google sign-in is not configured, DIRECTION still works locally and you can export CSV/JSON backups.</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Column mapping</h3>
        <p className="text-xs text-muted">DIRECTION detects common column names and keeps your existing columns. Confirm mappings before importing.</p>
        {headers.length === 0 ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">Connect and inspect a spreadsheet to preview mapping.</div> : <div className="space-y-2 max-h-[420px] overflow-auto pr-1">{DIRECTION_FIELDS.map(([field,label]) => <label key={field} className="grid grid-cols-[1fr_1fr] items-center gap-2 text-xs"><span className="text-muted">{label}</span><select value={mapping[field] ?? ''} onChange={e=>setMapping(m=>({ ...m, [field]: e.target.value || undefined as any }))} className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text"><option value="">(not mapped)</option>{headers.map(h=><option key={h} value={h}>{h}</option>)}</select></label>)}</div>}
        {headers.length > 0 && <div className="text-xs text-muted">Detected sheet: <span className="text-text">{sheetName || '—'}</span> · Rows found: <span className="text-text">{previewCount}</span></div>}
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted">
          <p className="font-medium text-text">Sync behavior</p>
          <ul className="mt-1 list-disc pl-4 space-y-1">
            <li>Manual Import/Sync buttons are available now.</li>
            <li>Live Google polling requires authorized sign-in and will be enabled when configured.</li>
            <li>Conflicts are not overwritten silently; re-import before pushing if you edited the sheet elsewhere.</li>
          </ul>
        </div>
      </section>
    </div>
  </div>;
}


