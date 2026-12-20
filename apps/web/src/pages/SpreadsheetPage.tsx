import { useCallback, useEffect, useRef, useState } from 'react';
import type { JobRecord, SpreadsheetConnection } from '../types';
import { hasGoogleConfig, parseSpreadsheetId, requestAccessToken, inspectSpreadsheet, pullJobsFromSheet, pushJobsToSheet } from '../features/sheets/sheets';
import { suggestMapping, DIRECTION_FIELDS, DEFAULT_HEADERS } from '../features/sheets/mapping';
import { detectConflict, dueRetries, nextRetry, type RetryItem } from '../features/jobs/sync';
import { formatDate } from '../features/jobs/utils';

type Props = {
  jobs: JobRecord[];
  connection: SpreadsheetConnection;
  updateConnection: (patch: Partial<SpreadsheetConnection>) => Promise<void>;
  mergeImportedJobs: (jobs: JobRecord[]) => Promise<void>;
};

export function SpreadsheetPage({ jobs, connection, updateConnection, mergeImportedJobs }: Props) {
  const [input, setInput] = useState(connection.spreadsheetUrl ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>(connection.mapping ?? {});
  const [mappingConfirmed, setMappingConfirmed] = useState(Boolean(connection.mappingConfirmed));
  const [error, setError] = useState<string | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [previewCount, setPreviewCount] = useState(0);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [retries, setRetries] = useState<RetryItem[]>([]);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const retryLock = useRef(false);

  const setStatus = useCallback(async (syncStatus: SpreadsheetConnection['syncStatus'], message: string) => {
    await updateConnection({ syncStatus, message });
  }, [updateConnection]);

  useEffect(() => {
    const onOnline = () => { setOnline(true); void setStatus('idle', 'Back online. Checking for sheet changes...'); if (autoRefresh) void pull(false); };
    const onOffline = () => { setOnline(false); void setStatus('offline', 'Offline. Changes will be queued for retry.'); };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const onFocus = () => { if (autoRefresh && connection.connected && connection.mappingConfirmed && navigator.onLine) void pull(false); };
    window.addEventListener('focus', onFocus);
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); window.removeEventListener('focus', onFocus); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, connection.connected, connection.mappingConfirmed]);

  useEffect(() => {
    if (!autoRefresh || !connection.connected || !connection.mappingConfirmed) return;
    const timer = window.setInterval(() => { if (navigator.onLine) void pull(false); }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, connection.connected, connection.spreadsheetId, mapping]);

  const queueRetry = useCallback((operation: 'pull' | 'push', reason: string) => {
    if (!connection.spreadsheetId) return;
    setRetries((prev) => {
      const item: RetryItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, operation, spreadsheetId: connection.spreadsheetId!, attempts: 0, createdAt: new Date().toISOString(), nextAttemptAt: new Date().toISOString(), reason };
      const decision = nextRetry(item);
      return [...prev, ...(decision.item ? [decision.item] : [])];
    });
    void setStatus('pending_retry', `Queued ${operation} for retry: ${reason}`);
  }, [connection.spreadsheetId, setStatus]);

  const processRetries = useCallback(async () => {
    if (retryLock.current || !connection.connected || !navigator.onLine || !hasGoogleConfig()) return;
    const due = dueRetries(retries);
    if (!due.length) return;
    retryLock.current = true;
    try {
      for (const item of due) {
        try {
          const auth = item.operation === 'pull'
            ? await requestAccessToken('', 'readonly')
            : await requestAccessToken('', 'readwrite');
          if (item.operation === 'pull') await pullJobsFromSheet(auth.accessToken, { ...connection, mapping });
          else await pushJobsToSheet(auth.accessToken, { ...connection, mapping }, jobs);
          setRetries((prev) => prev.filter((r) => r.id !== item.id));
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Retry failed';
          setRetries((prev) => {
            const found = prev.find((r) => r.id === item.id);
            if (!found) return prev;
            const decision = nextRetry(found, new Date().toISOString());
            if (decision.exhausted) { void setStatus('failed', `Retry exhausted: ${message}`); return prev.filter((r) => r.id !== item.id); }
            return prev.map((r) => r.id === item.id ? { ...decision.item! } : r);
          });
        }
      }
    } finally { retryLock.current = false; }
  }, [connection, jobs, mapping, retries, setStatus]);

  useEffect(() => {
    if (retries.length === 0) return;
    const timer = window.setInterval(() => { void processRetries(); }, 15_000);
    return () => window.clearInterval(timer);
  }, [retries, processRetries]);

  const connect = async () => {
    setError(null);
    const spreadsheetId = parseSpreadsheetId(input);
    if (!spreadsheetId) { setError('Enter a valid Google Sheets URL or spreadsheet ID.'); return; }
    if (!hasGoogleConfig()) { setError('Missing VITE_GOOGLE_CLIENT_ID. Add it to local .env. DIRECTION still works locally and can export CSV/JSON.'); await updateConnection({ connected: false, spreadsheetId, spreadsheetUrl: input, syncStatus: 'requires_auth', message: 'Missing Google client configuration.' }); return; }
    setBusy('Connecting...');
    try {
      const auth = await requestAccessToken('consent', 'readonly');
      await setStatus('syncing', 'Inspecting spreadsheet...');
      const meta = await inspectSpreadsheet(auth.accessToken, spreadsheetId);
      const headers = meta.headers.length ? meta.headers : DEFAULT_HEADERS;
      const suggested = suggestMapping(headers);
      setHeaders(headers); setMapping((m) => ({ ...suggested, ...m })); setSheetName(meta.targetSheet || 'Sheet1'); setPreviewCount(meta.rows.length); setMappingConfirmed(false);
      const blankSheetNote = meta.headers.length ? '' : ' Blank sheet prepared with the required tracker columns.';
      await updateConnection({ connected: true, spreadsheetId, spreadsheetUrl: input.trim(), title: meta.title, accountEmail: auth.email, lastSyncAt: new Date().toISOString(), syncStatus: 'idle', permissionsScope: 'readonly', mappingConfirmed: false, message: `Connected. ${meta.rows.length} row(s) found in ${meta.targetSheet || 'sheet'}.${blankSheetNote} Review and confirm mapping before import or export.`, mapping: { ...suggested, ...(connection.mapping ?? {}) } });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Failed to connect spreadsheet.';
      setError(message); await setStatus('failed', message);
    } finally { setBusy(null); }
  };

  const pull = async (manual = true) => {
    setError(null);
    if (!connection.spreadsheetId) { if (manual) setError('Connect a spreadsheet first.'); return; }
    if (!connection.mappingConfirmed) { if (manual) setError('Review and confirm the column mapping first.'); return; }
    if (!hasGoogleConfig()) { if (manual) setError('Missing VITE_GOOGLE_CLIENT_ID.'); return; }
    if (!navigator.onLine) { queueRetry('pull', 'Offline'); return; }
    setBusy('Importing from Google Sheets...');
    try {
      await setStatus('syncing', 'Reading spreadsheet...');
      const auth = await requestAccessToken('', 'readonly');
      const result = await pullJobsFromSheet(auth.accessToken, { ...connection, mapping });
      const found = result.jobs.filter((incoming) => jobs.some((local) => detectConflict(local, incoming, connection.lastSyncAt).conflict));
      setConflicts(found.map((j) => `${j.company} — ${j.title}`));
      setHeaders(result.headers); setMapping(result.mapping); setSheetName(result.sheetName); setPreviewCount(result.jobs.length);
      if (manual && found.length > 0 && !window.confirm(`${found.length} conflict(s) detected. Merge non-conflicting rows and keep local versions of conflicting rows?`)) { await setStatus('conflict', 'Import cancelled due to conflicts.'); return; }
      const safeJobs = found.length ? result.jobs.filter((incoming) => !jobs.some((local) => detectConflict(local, incoming, connection.lastSyncAt).conflict)) : result.jobs;
      if (safeJobs.length > 0) await mergeImportedJobs(safeJobs);
      await updateConnection({ connected: true, title: result.title, mapping: result.mapping, lastSyncAt: new Date().toISOString(), syncStatus: found.length ? 'conflict' : 'saved', message: `Imported ${safeJobs.length} row(s); ${found.length} conflict(s) kept local.` });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Import failed.';
      setError(message); await setStatus('failed', message); queueRetry('pull', message);
    } finally { setBusy(null); }
  };

  const push = async () => {
    setError(null);
    if (!connection.spreadsheetId) { setError('Connect a spreadsheet first.'); return; }
    if (!connection.mappingConfirmed) { setError('Review and confirm the column mapping first.'); return; }
    if (!hasGoogleConfig()) { setError('Missing VITE_GOOGLE_CLIENT_ID.'); return; }
    if (!navigator.onLine) { queueRetry('push', 'Offline'); return; }
    if (!window.confirm(`Write ${jobs.length} local record(s) to the spreadsheet? Existing cells in the target sheet will be replaced.`)) return;
    setBusy('Syncing to Google Sheets...');
    try {
      await setStatus('saving', 'Saving to spreadsheet...');
      const auth = await requestAccessToken('consent', 'readwrite');
      const result = await pushJobsToSheet(auth.accessToken, { ...connection, mapping }, jobs);
      await updateConnection({ connected: true, title: result.title, accountEmail: auth.email ?? connection.accountEmail, mapping: result.mapping, permissionsScope: 'readwrite', lastSyncAt: new Date().toISOString(), syncStatus: 'saved', message: `Confirmed: wrote ${jobs.length} record(s) to ${result.sheetName}.` });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Sync failed.';
      setError(message); await setStatus('failed', message); queueRetry('push', message);
    } finally { setBusy(null); }
  };

  const disconnect = async () => {
    await updateConnection({ connected: false, syncStatus: 'disconnected', message: 'Disconnected. Local records remain on this device.', spreadsheetId: undefined, spreadsheetUrl: undefined, title: undefined, accountEmail: undefined, lastSyncAt: undefined, mappingConfirmed: false, permissionsScope: undefined });
    setHeaders([]); setPreviewCount(0); setConflicts([]); setRetries([]); setMappingConfirmed(false);
  };

  return <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
    <div className="mb-4"><h2 className="text-xl font-semibold text-text">My Spreadsheet</h2><p className="text-sm text-muted">Optional. Connect your own Google Spreadsheet with least-privilege Sheets scope. Local use never requires it.</p></div>
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Connect Google Spreadsheet</h3>
        <label className="block text-xs text-muted">Google Sheets URL or spreadsheet ID<input value={input} onChange={(e) => setInput(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/..." aria-label="Spreadsheet URL" className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" /></label>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void connect()} disabled={!!busy} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black disabled:opacity-60" data-testid="connect-sheet">{busy === 'Connecting...' ? busy : 'Connect / Authorize'}</button>
          <button onClick={() => void pull()} disabled={!!busy || !connection.connected || !connection.mappingConfirmed} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60" data-testid="import-sheet">Import from Sheet</button>
          <button onClick={() => void push()} disabled={!!busy || !connection.connected || !connection.mappingConfirmed} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60" data-testid="sync-sheet">Export to Sheet</button>
          <button onClick={() => void pull()} disabled={!!busy || !connection.connected || !connection.mappingConfirmed} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60">Refresh now</button>
          <button onClick={() => void disconnect()} className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted">Disconnect</button>
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-muted">
          <label className="flex items-center gap-2"><input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />Active polling + focus refresh</label>
          <span data-testid="sync-state">{online ? connection.syncStatus.replaceAll('_', ' ') : 'offline'}</span>
        </div>
        {busy && <p className="text-xs text-warning">{busy}</p>}
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        {conflicts.length > 0 && <div className="rounded-md border border-warning/30 bg-warning/10 p-2 text-xs text-warning" role="status" data-testid="conflict-list">Conflicts (local kept): {conflicts.join(', ')}</div>}
        {retries.length > 0 && <div className="rounded-md border border-border bg-canvas/30 p-2 text-xs text-muted" data-testid="retry-queue">Retry queue: {retries.length} operation(s). <button className="text-accent hover:underline" onClick={() => void processRetries()}>Retry now</button></div>}
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted space-y-1">
          <div><span className="text-text">Status:</span> {connection.syncStatus.replaceAll('_', ' ')}</div>
          <div><span className="text-text">Spreadsheet:</span> {connection.title || 'Not connected'}</div>
          <div><span className="text-text">Account:</span> {connection.accountEmail || 'Not signed in'}</div>
          <div><span className="text-text">Last confirmed sync:</span> {connection.lastSyncAt ? formatDate(connection.lastSyncAt) : 'Not yet'}</div>
          <div><span className="text-text">Message:</span> {connection.message || '—'}</div>
        </div>
        <div className="rounded-lg border border-warning/20 bg-warning/5 p-3 text-xs text-muted">
          <p className="font-medium text-warning">Google configuration required for live sync</p>
          <p className="mt-1">Add <code className="text-text">VITE_GOOGLE_CLIENT_ID</code> to a local <code className="text-text">.env</code> (never committed). Enable the Google Sheets API and allow this origin. Live sync is only claimed after an authorized round trip succeeds.</p>
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-text">Column mapping</h3>
        <p className="text-xs text-muted">Existing headers are preserved. Confirm mapping before import/export. The 15 required tracker columns stay in order when created by DIRECTION.</p>
        {headers.length === 0 ? <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">Connect and inspect a spreadsheet to preview mapping.</div> : <div className="space-y-2 max-h-[420px] overflow-auto pr-1">{DIRECTION_FIELDS.map(([field, label]) => <label key={field} className="grid grid-cols-[1fr_1fr] items-center gap-2 text-xs"><span className="text-muted">{label}</span><select value={mapping[field] ?? ''} onChange={(e) => setMapping((m) => ({ ...m, [field]: e.target.value || undefined as any }))} aria-label={`Map ${label}`} className="rounded-md border border-border bg-canvas px-2 py-1.5 text-xs text-text"><option value="">(not mapped)</option>{headers.map((h) => <option key={h} value={h}>{h}</option>)}</select></label>)}</div>}
        {headers.length > 0 && <div className="text-xs text-muted">Detected sheet: <span className="text-text">{sheetName || '—'}</span> · Rows found: <span className="text-text">{previewCount}</span></div>}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void updateConnection({ mapping, mappingConfirmed: true, syncStatus: 'idle', message: 'Column mapping confirmed. Import/export is enabled.' })}
            disabled={headers.length === 0}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black disabled:opacity-60"
            data-testid="confirm-mapping"
          >Confirm mapping</button>
          <span className="text-xs text-muted" data-testid="mapping-state">{connection.mappingConfirmed ? 'Mapping confirmed' : 'Mapping not confirmed'}</span>
        </div>
        <div className="rounded-lg border border-border bg-canvas/30 p-3 text-xs text-muted">
          <p className="font-medium text-text">Sync behavior</p>
          <ul className="mt-1 list-disc pl-4 space-y-1">
            <li>Import merges rows; it never silently overwrites local records.</li>
            <li>Export requires confirmation and is marked Saved only after Google confirms.</li>
            <li>Conflicts keep the local version and are reported.</li>
            <li>Offline/failed operations are queued for retry with backoff.</li>
            <li>Formula-leading text is escaped before being written.</li>
          </ul>
        </div>
      </section>
    </div>
  </div>;
}
