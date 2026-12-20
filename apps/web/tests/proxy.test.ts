import { afterEach, describe, expect, it, vi } from 'vitest';
import { pullSnapshot, pushJobs } from '../src/features/sheets/proxy';
import type { Session } from '../src/features/auth/session';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('15-column proxy round trip', () => {
  it('preserves existing cells and rich job details in Column 1', async () => {
    vi.stubEnv('VITE_SHEETS_PROXY_URL', 'https://proxy.example/exec');
    const session: Session = { username: 'NuLl', tab: 'Sheet3', token: 'test-token' };
    let rows = [['Acme', 'Engineer', '', 'Full-time', '', '', 'Yes', 'Existing note', '2026-01-02', 'saved', 'Yes', 'No', '', '', '', 'existing-id']];
    let revision = 'first';
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      const request = JSON.parse(String(init.body));
      if (request.action === 'read') return { ok: true, json: async () => ({ ok: true, rows, revision }) };
      expect(request.revision).toBe(revision);
      expect(request.rows[0]).toHaveLength(16);
      rows = request.rows;
      revision = 'second';
      return { ok: true, json: async () => ({ ok: true, revision }) };
    }));
    const initial = await pullSnapshot(session);
    expect(initial.jobs[0].company).toBe('Acme');
    const changed = { ...initial.jobs[0], notes: 'Résumé 📄', title: 'Senior Engineer' };
    expect(await pushJobs(session, [changed], initial.revision)).toBe('second');
    expect(rows[0][6]).toBe('Yes');
    expect(rows[0][7]).toContain('Existing note');
    expect(rows[0][8]).toBe('2026-01-02');
    expect(rows[0][10]).toBe('Yes');
    expect(rows[0][15]).toBe('existing-id');
    const restored = await pullSnapshot(session);
    expect(restored.jobs[0].notes).toBe('Résumé 📄');
    expect(restored.jobs[0].title).toBe('Senior Engineer');
  });
});
