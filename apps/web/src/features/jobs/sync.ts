/**
 * Deterministic sync helpers: retry queue and conflict detection.
 * No network side effects here; callers own authorization and API calls.
 */
import { normalizeKey, nowIso } from './utils';

export type SyncOperation = 'pull' | 'push';
export interface RetryItem {
  id: string;
  operation: SyncOperation;
  username: string;
  tab: string;
  attempts: number;
  createdAt: string;
  nextAttemptAt: string;
  reason?: string;
}
export interface RetryDecision {
  item: RetryItem | null;
  delayMs: number;
  exhausted: boolean;
}

export function nextRetry(item: RetryItem, now = nowIso()): RetryDecision {
  const attempts = item.attempts + 1;
  const base = Math.min(60_000, 1000 * 2 ** Math.max(0, attempts - 1));
  if (attempts > 5) return { item: null, delayMs: 0, exhausted: true };
  return {
    item: { ...item, attempts, nextAttemptAt: new Date(Date.parse(now) + base).toISOString() },
    delayMs: base,
    exhausted: false,
  };
}

export function dueRetries(items: RetryItem[], now = nowIso()): RetryItem[] {
  const t = Date.parse(now);
  return items.filter((item) => Date.parse(item.nextAttemptAt) <= t).sort((a, b) => a.nextAttemptAt.localeCompare(b.nextAttemptAt));
}

export interface ConflictCandidate {
  id?: string;
  sourceUrl?: string;
  company?: string;
  title?: string;
  lastUpdated?: string;
}
export interface ConflictResult { conflict: boolean; reason?: string }

export function detectConflict(local: ConflictCandidate, incoming: ConflictCandidate, localSyncedAt?: string): ConflictResult {
  const sameIdentity = Boolean(
    (local.id && incoming.id && local.id === incoming.id) ||
    (local.sourceUrl && incoming.sourceUrl && normalizeKey(local.sourceUrl) === normalizeKey(incoming.sourceUrl)) ||
    (local.company && local.title && normalizeKey(local.company) === normalizeKey(incoming.company) && normalizeKey(local.title) === normalizeKey(incoming.title)),
  );
  if (!sameIdentity) return { conflict: false };
  const localUpdated = local.lastUpdated ? Date.parse(local.lastUpdated) : 0;
  const incomingUpdated = incoming.lastUpdated ? Date.parse(incoming.lastUpdated) : 0;
  const synced = localSyncedAt ? Date.parse(localSyncedAt) : 0;
  if (!incomingUpdated || !localUpdated) return { conflict: false };
  if (localUpdated > synced && incomingUpdated > synced && localUpdated !== incomingUpdated) {
    return { conflict: true, reason: 'Both the local record and spreadsheet changed since the last successful sync.' };
  }
  return { conflict: false };
}
