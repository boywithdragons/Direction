import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';

const source = readFileSync(fileURLToPath(new URL('../../../apps-script/Code.gs', import.meta.url)), 'utf8');
const headers = ['Company Name','Job Profile','Job Link','Type','Salary Offered','Date Applied','Got Reply?','Column 1','Response Date','Status','Followed Up?','Interview Invited?','2nd Round Interview','3rd Round Interview','Final Interview'];

function server(initialTabs = ['Sheet1', 'Sheet2', 'Sheet3']) {
  const cache = new Map<string, string>();
  const grids: Record<string, string[][]> = Object.fromEntries(initialTabs.map(tab => [tab, [headers.slice()]]));
  let serial = 0;
  const sheetFor = (tab: string) => ({
    getLastRow: () => grids[tab].length,
    getLastColumn: () => Math.max(...grids[tab].map(row => row.length)),
    getRange: (row: number, column: number, height: number, width: number) => ({
      getDisplayValues: () => Array.from({ length: height }, (_, offset) => Array.from({ length: width }, (_, index) => grids[tab][row - 1 + offset]?.[column - 1 + index] ?? '')),
      clearContent: () => { for (let r = row - 1; r < row - 1 + height; r++) for (let c = column - 1; c < column - 1 + width; c++) grids[tab][r][c] = ''; },
      setValues: (values: string[][]) => { values.forEach((cells, offset) => { grids[tab][row - 1 + offset] ??= Array(15).fill(''); cells.forEach((value, index) => { grids[tab][row - 1 + offset][column - 1 + index] = value; }); }); },
    }),
  });
  const context: Record<string, unknown> = {
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text: string) => ({ text, setMimeType() { return this; } }) },
    CacheService: { getScriptCache: () => ({ put: (key: string, value: string) => cache.set(key, value), get: (key: string) => cache.get(key), remove: (key: string) => cache.delete(key) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key: string) => ({ PASSWORD_BOYWITHDRAGONS: 'TestPass1!', PASSWORD_MISSDRAGON: 'TestPass2!' })[key as 'PASSWORD_BOYWITHDRAGONS' | 'PASSWORD_MISSDRAGON'] ?? null }) },
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: (_: string, input: string) => [...createHash('sha256').update(input).digest()], getUuid: () => `token-${++serial}` },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: (tab: string) => grids[tab] ? sheetFor(tab) : null, insertSheet: (tab: string) => { grids[tab] = [Array(15).fill('')]; return sheetFor(tab); } }), flush() {} },
  };
  runInNewContext(source, context);
  const post = (body: Record<string, unknown>) => JSON.parse((context.doPost as (event: unknown) => { text: string })({ postData: { contents: JSON.stringify(body) } }).text);
  return { post, grids };
}

describe('Apps Script authentication and sheet isolation', () => {
  it('creates the three dedicated tabs on first successful login', () => {
    const { post, grids } = server(['Sheet1']);
    expect(post({ action: 'login', username: 'NuLl', password: '' }).ok).toBe(true);
    expect(Object.keys(grids)).toEqual(['Sheet1', 'Sheet2', 'Sheet3']);
    expect(grids.Sheet2[0]).toEqual(headers);
    expect(grids.Sheet1).toHaveLength(1);
  });

  it('preserves existing boywithdragons data in Sheet1 when creating other tabs', () => {
    const { post, grids } = server(['Sheet1']);
    const original = ['Acme', 'Engineer', '', '', '', '', '', '', '', 'saved', '', '', '', '', ''];
    grids.Sheet1.push(original.slice());
    expect(post({ action: 'login', username: 'boywithdragons', password: 'TestPass1!' }).ok).toBe(true);
    expect(grids.Sheet1[1]).toEqual(original);
    expect(grids.Sheet2[0]).toEqual(headers);
    expect(grids.Sheet3[0]).toEqual(headers);
  });

  it('keeps columns beyond the 15-column tracker untouched', () => {
    const { post, grids } = server();
    grids.Sheet1[0].push('Job ID');
    grids.Sheet1.push(['Acme', 'Engineer', '', '', '', '', '', '', '', 'saved', '', '', '', '', '', 'existing-id']);
    const session = post({ action: 'login', username: 'boywithdragons', password: 'TestPass1!' });
    const read = post({ action: 'read', username: 'boywithdragons', tab: 'Sheet1', token: session.token });
    expect(read.headers[15]).toBe('Job ID');
    const newJob = ['New Co', 'New Role', '', '', '', '', '', '', '', 'saved', '', '', '', '', ''];
    expect(post({ action: 'write', username: 'boywithdragons', tab: 'Sheet1', token: session.token, revision: read.revision, headers, rows: [newJob, read.rows[0]] }).ok).toBe(true);
    expect(grids.Sheet1[1][15]).toBe('');
    expect(grids.Sheet1[2][15]).toBe('existing-id');
  });
  it('accepts only exact credentials, including NuLl with an empty password', () => {
    const { post } = server();
    expect(post({ action: 'login', username: 'NuLl', password: '' }).ok).toBe(true);
    expect(post({ action: 'login', username: 'null', password: '' }).ok).toBe(false);
    expect(post({ action: 'login', username: 'NULL', password: '' }).ok).toBe(false);
    expect(post({ action: 'login', username: 'NuLl', password: ' ' }).ok).toBe(false);
    expect(post({ action: 'login', username: 'boywithdragons', password: 'testpass1!' }).ok).toBe(false);
    expect(post({ action: 'login', username: 'boywithdragons', password: 'TestPass1!' }).ok).toBe(true);
    expect(post({ action: 'login', username: 'missdragon', password: 'TestPass2!' }).ok).toBe(true);
  });

  it('rejects cross-user tokens, tab swaps, and stale writes', () => {
    const { post, grids } = server();
    const first = post({ action: 'login', username: 'boywithdragons', password: 'TestPass1!' });
    const second = post({ action: 'login', username: 'missdragon', password: 'TestPass2!' });
    expect(post({ action: 'read', username: 'missdragon', tab: 'Sheet2', token: first.token }).ok).toBe(false);
    expect(post({ action: 'read', username: 'boywithdragons', tab: 'Sheet2', token: first.token }).ok).toBe(false);
    const read = post({ action: 'read', username: 'boywithdragons', tab: 'Sheet1', token: first.token });
    const row = ['A', 'Engineer', '', '', '', '', '', '', '', 'saved', '', '', '', '', ''];
    const written = post({ action: 'write', username: 'boywithdragons', tab: 'Sheet1', token: first.token, revision: read.revision, headers, rows: [row] });
    expect(written.ok).toBe(true);
    expect(grids.Sheet1[1][0]).toBe('A');
    expect(grids.Sheet2).toHaveLength(1);
    expect(post({ action: 'write', username: 'boywithdragons', tab: 'Sheet1', token: first.token, revision: read.revision, headers, rows: [] }).ok).toBe(false);
    expect(post({ action: 'read', username: 'missdragon', tab: 'Sheet2', token: second.token }).ok).toBe(true);
  });
});
