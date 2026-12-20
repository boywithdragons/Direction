export function nowIso() { return new Date().toISOString(); }
export function todayIso() { return new Date().toISOString().slice(0, 10); }

export function uid(prefix: string) {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function normalizeText(value: string | undefined | null) {
  return (value ?? '').trim().replace(/\s+/g, ' ');
}

export function normalizeKey(value: string | undefined | null) {
  return normalizeText(value).toLowerCase();
}

export function normalizeUrl(input: string | undefined | null): string | null {
  const raw = normalizeText(input);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    url.hash = '';
    // remove common tracking params
    ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','ref','fbclid','gclid'].forEach((p) => url.searchParams.delete(p));
    const host = url.hostname.toLowerCase();
    const path = url.pathname.replace(/\/+$/, '') || '/';
    return `${url.protocol}//${host}${url.port ? ':' + url.port : ''}${path}${url.search}`;
  } catch {
    return null;
  }
}

export function safeDomain(url?: string) {
  if (!url) return '';
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

export function parseDateInput(value: string | undefined | null): string | undefined {
  const v = normalizeText(value);
  if (!v) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const parsed = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === v ? v : undefined;
  }
  const m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    const yy = m[3].length === 2 ? `20${m[3]}` : m[3];
    // Interpret as MM/DD/YYYY when the first component can be a month, otherwise DD/MM/YYYY.
    const mm = first <= 12 && second <= 31 ? first : second;
    const dd = first <= 12 && second <= 31 ? second : first;
    const iso = `${yy}-${String(mm).padStart(2,'0')}-${String(dd).padStart(2,'0')}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === iso ? iso : undefined;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

/** Preserves the full timestamp for application events; date-only input becomes midnight UTC. */
export function parseTimestampInput(value: string | undefined | null): string | undefined {
  const v = normalizeText(value);
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function formatDate(iso?: string) {
  if (!iso) return 'Not specified';
  const d = parseDateInput(iso) ?? iso;
  const dt = new Date(d.length === 10 ? d + 'T00:00:00Z' : d);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: d.length === 10 ? 'UTC' : undefined });
}

export function daysBetween(fromIso?: string, to = new Date()) {
  if (!fromIso) return undefined;
  const d = new Date((parseDateInput(fromIso) ?? fromIso) + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return undefined;
  return Math.floor((Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()) - d.getTime()) / 86400000);
}

export function isDueOrOverdue(dateIso?: string) {
  const d = parseDateInput(dateIso);
  if (!d) return false;
  return d <= todayIso();
}

export function csvEscape(value: unknown) {
  const s = String(value ?? '');
  if (/^[=+\-@]/.test(s)) return `'${s.replace(/"/g, '""')}`; // formula injection guard
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Record<string, unknown>[], columns: string[]) {
  const header = columns.map(csvEscape).join(',');
  const body = rows.map((r) => columns.map((c) => csvEscape(r[c])).join(','));
  return [header, ...body].join('\n');
}
