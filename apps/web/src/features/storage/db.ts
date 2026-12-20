import type { JobRecord, SpreadsheetConnection } from '../../types';
import { emptyConnection, loadConnection, loadJobs, normalizeJobRecords, saveConnection, saveJobs } from '../jobs/store';

const DB_NAME = 'direction-v3';
const DB_VERSION = 1;
const STORE = 'kv';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}
async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback handled by localStorage in store.ts
  }
}

export async function loadJobsAsync(): Promise<JobRecord[]> {
  const fromIdb = await idbGet<unknown>('jobs');
  if (Array.isArray(fromIdb)) return normalizeJobRecords(fromIdb);
  return loadJobs();
}
export async function saveJobsAsync(jobs: JobRecord[]): Promise<void> {
  await idbSet('jobs', jobs);
  try { saveJobs(jobs); } catch { /* ignore quota */ }
}
export async function loadConnectionAsync(): Promise<SpreadsheetConnection> {
  const fromIdb = await idbGet<SpreadsheetConnection>('connection');
  if (fromIdb && typeof fromIdb === 'object') return { ...emptyConnection(), ...fromIdb };
  return loadConnection();
}
export async function saveConnectionAsync(connection: SpreadsheetConnection): Promise<void> {
  await idbSet('connection', connection);
  try { saveConnection(connection); } catch { /* ignore */ }
}

export interface PendingWrite {
  id: string;
  at: string;
  kind: 'upsert_job' | 'delete_job';
  jobId: string;
  payload?: JobRecord;
}
const PENDING_KEY = 'pending_writes';
export async function loadPendingWrites(): Promise<PendingWrite[]> {
  return (await idbGet<PendingWrite[]>(PENDING_KEY)) ?? [];
}
export async function savePendingWrites(writes: PendingWrite[]): Promise<void> {
  await idbSet(PENDING_KEY, writes);
}
