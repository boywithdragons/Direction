import type { Session } from '../features/auth/session';
import type { SheetSyncState } from '../types';
export function SpreadsheetPage({ session, syncState, sync }: { session: Session; syncState: SheetSyncState; sync: () => Promise<void> }) {
  return <div className="p-6 space-y-3"><h2 className="text-xl font-semibold">My Spreadsheet</h2><p>Signed in as {session.username}. Tab: {session.tab}</p><p>Last sync: {syncState.lastSyncAt || 'Not yet'}</p><p>Status: {syncState.syncStatus}</p><button className="rounded bg-accent px-3 py-2 text-black" onClick={() => void sync()}>Sync now</button></div>;
}
