import { normalizeText, normalizeUrl, parseDateInput, safeDomain } from './utils';
import type { JobRecord } from '../../types';
import { createJob } from './store';

export interface ExtractedJob {
  title?: string;
  company?: string;
  location?: string;
  description?: string;
  employmentType?: string;
  postedAt?: string;
  sourceUrl: string;
  source: string;
  jobIdExternal?: string;
  salary?: string;
  skills: string[];
  warnings: string[];
  rawText?: string;
}

export function extractJobIdFromUrl(url: string): string | undefined {
  const patterns = [
    /\/jobs\/view\/(\d+)/i, // LinkedIn
    /[?&]jk=([a-z0-9]+)/i, // Indeed
    /[?&]jobId=([^&]+)/i,
    /\/job\/([^\/?#]+)/i,
    /\/jobs\/([^\/?#]+)/i,
    /gh_jid=([^&]+)/i,
  ];
  for (const p of patterns) { const m = url.match(p); if (m?.[1]) return decodeURIComponent(m[1]); }
  return undefined;
}

function textFromHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

function getMeta(html: string, attr: 'name'|'property', key: string) {
  const re = new RegExp(`<meta[^>]+${attr}=["']${key}["'][^>]+content=["']([^"']+)["'][^>]*>`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${key}["'][^>]*>`, 'i');
  return normalizeText((html.match(re)?.[1] ?? html.match(re2)?.[1] ?? '').trim()) || undefined;
}

function parseJsonLd(html: string): Record<string, any>[] {
  const out: Record<string, any>[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    try {
      const raw = m[1].trim();
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item && typeof item === 'object') {
          if (Array.isArray(item['@graph'])) out.push(...item['@graph'].filter(Boolean));
          else out.push(item);
        }
      }
    } catch { /* ignore malformed block */ }
  }
  return out;
}

function pickJobPosting(blocks: Record<string, any>[]) {
  return blocks.find((b) => {
    const t = b['@type'];
    return t === 'JobPosting' || (Array.isArray(t) && t.includes('JobPosting'));
  });
}

export function extractFromHtml(html: string, sourceUrl: string): ExtractedJob {
  const warnings: string[] = [];
  const source = safeDomain(sourceUrl) || 'Provided link';
  const blocks = parseJsonLd(html);
  const posting = pickJobPosting(blocks);
  let title: string | undefined = posting?.title ? normalizeText(String(posting.title)) : undefined;
  let company: string | undefined = typeof posting?.hiringOrganization === 'string'
    ? normalizeText(posting.hiringOrganization)
    : normalizeText(posting?.hiringOrganization?.name);
  let location: string | undefined = undefined;
  const loc = posting?.jobLocation;
  const locObj = Array.isArray(loc) ? loc[0] : loc;
  const addr = locObj?.address;
  if (typeof locObj === 'string') location = normalizeText(locObj) || undefined;
  else if (addr) location = [addr.addressLocality, addr.addressRegion, addr.addressCountry].filter(Boolean).map(String).map(normalizeText).filter(Boolean).join(', ') || undefined;
  const description: string | undefined = posting?.description ? textFromHtml(String(posting.description)).slice(0, 5000) : (getMeta(html,'name','description') || getMeta(html,'property','og:description'));
  const employmentType = Array.isArray(posting?.employmentType) ? posting.employmentType.join(', ') : (posting?.employmentType ? String(posting.employmentType) : undefined);
  const postedAt = parseDateInput(posting?.datePosted) || parseDateInput(getMeta(html,'property','article:published_time'));
  const salaryObj = posting?.baseSalary;
  let salary: string | undefined;
  if (salaryObj?.value) {
    const v = salaryObj.value;
    salary = typeof v === 'object' ? [v.minValue, v.maxValue].filter((x)=>x!=null).join(' - ') : String(v);
    const cur = salaryObj.currency || v?.currency;
    if (cur && salary) salary = `${cur} ${salary}`;
  }

  title = title || getMeta(html,'property','og:title') || normalizeText((html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ?? '').replace(/\s*[|–-].*$/, '')) || undefined;
  company = company || getMeta(html,'property','og:site_name') || undefined;
  if (!title) warnings.push('Could not confidently extract a job title.');
  if (!company) warnings.push('Could not confidently extract a company name.');
  if (!description) warnings.push('Could not extract a job description from the page.');

  return {
    title,
    company,
    location,
    description,
    employmentType,
    postedAt,
    sourceUrl,
    source,
    jobIdExternal: extractJobIdFromUrl(sourceUrl),
    salary,
    skills: [],
    warnings,
    rawText: posting ? undefined : textFromHtml(html).slice(0, 8000),
  };
}

export function buildDraft(extracted: ExtractedJob): JobRecord {
  return createJob({
    title: extracted.title || 'Untitled role',
    company: extracted.company || 'Unknown company',
    location: extracted.location,
    description: extracted.description,
    employmentType: extracted.employmentType,
    postedAt: extracted.postedAt,
    sourceUrl: extracted.sourceUrl,
    source: extracted.source,
    jobIdExternal: extracted.jobIdExternal,
    salary: extracted.salary,
    skills: extracted.skills,
    entryMethod: 'link',
    status: 'discovered',
  });
}
