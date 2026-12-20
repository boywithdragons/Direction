/**
 * Deterministic metadata extraction. No AI, no model calls, no scoring.
 * Only values explicitly present in user-provided HTML are returned.
 */
import { normalizeText, normalizeUrl, parseDateInput, safeDomain } from './utils';

export interface JsonLdNode extends Record<string, unknown> {}

export function parseJsonLdBlocks(html: string): JsonLdNode[] {
  const out: JsonLdNode[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        const obj = node as JsonLdNode;
        if (Array.isArray(obj['@graph'])) {
          for (const item of obj['@graph']) if (item && typeof item === 'object') out.push(item as JsonLdNode);
        } else out.push(obj);
      }
    } catch {
      // Malformed JSON-LD is ignored; never invent values.
    }
  }
  return out;
}

export function findJobPosting(nodes: JsonLdNode[]): JsonLdNode | undefined {
  return nodes.find((node) => {
    const type = node['@type'];
    return type === 'JobPosting' || (Array.isArray(type) && type.includes('JobPosting'));
  });
}

export function getMetaContent(html: string, attr: 'name' | 'property', key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+${attr}=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${escaped}["']`, 'i'),
  ];
  for (const re of patterns) {
    const value = normalizeText(html.match(re)?.[1] ?? '');
    if (value) return value;
  }
  return undefined;
}

export function getCanonicalUrl(html: string): string | undefined {
  const re = /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i;
  const re2 = /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i;
  const raw = html.match(re)?.[1] ?? html.match(re2)?.[1];
  return raw ? normalizeUrl(raw) ?? undefined : undefined;
}

export function getPageTitle(html: string): string | undefined {
  return normalizeText(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ?? '') || undefined;
}

export interface ExtractedFields {
  title?: string;
  company?: string;
  location?: string;
  description?: string;
  employmentType?: string;
  postedAt?: string;
  canonicalUrl?: string;
  salary?: string;
  currency?: string;
  sourcePlatform?: string;
}
export type ExtractionSource = 'jsonld' | 'metadata' | 'none';

export interface ExtractionResult {
  fields: ExtractedFields;
  source: ExtractionSource;
  warnings: string[];
}

function textFromHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function readText(value: unknown): string | undefined {
  return normalizeText(typeof value === 'string' || typeof value === 'number' ? String(value) : '') || undefined;
}

function readLocation(value: unknown): string | undefined {
  const node = Array.isArray(value) ? value[0] : value;
  if (typeof node === 'string') return normalizeText(node) || undefined;
  if (!node || typeof node !== 'object') return undefined;
  const address = (node as JsonLdNode)['address'];
  if (typeof address === 'string') return normalizeText(address) || undefined;
  if (!address || typeof address !== 'object') return undefined;
  const a = address as JsonLdNode;
  return [a['addressLocality'], a['addressRegion'], a['addressCountry']]
    .map(readText)
    .filter(Boolean)
    .join(', ') || undefined;
}

export function extractDeterministic(html: string, sourceUrl: string): ExtractionResult {
  const warnings: string[] = [];
  const nodes = parseJsonLdBlocks(html);
  const posting = findJobPosting(nodes);
  const fields: ExtractedFields = {};
  let source: ExtractionSource = 'none';

  fields.canonicalUrl = getCanonicalUrl(html);
  fields.sourcePlatform = safeDomain(fields.canonicalUrl ?? sourceUrl) || undefined;

  if (posting) {
    source = 'jsonld';
    fields.title = readText(posting['title']);
    const org = posting['hiringOrganization'];
    fields.company = typeof org === 'string' ? readText(org) : org && typeof org === 'object' ? readText((org as JsonLdNode)['name']) : undefined;
    fields.location = readLocation(posting['jobLocation']);
    const description = posting['description'];
    fields.description = description ? textFromHtml(String(description)).slice(0, 5000) || undefined : undefined;
    const employment = posting['employmentType'];
    fields.employmentType = Array.isArray(employment) ? employment.map(readText).filter(Boolean).join(', ') || undefined : readText(employment);
    fields.postedAt = parseDateInput(readText(posting['datePosted']));
    const salary = posting['baseSalary'];
    if (salary && typeof salary === 'object') {
      const s = salary as JsonLdNode;
      const value = s['value'];
      const currency = readText(s['currency']) ?? (value && typeof value === 'object' ? readText((value as JsonLdNode)['currency']) : undefined);
      const min = value && typeof value === 'object' ? readText((value as JsonLdNode)['minValue']) : undefined;
      const max = value && typeof value === 'object' ? readText((value as JsonLdNode)['maxValue']) : undefined;
      const single = !min && !max ? (typeof value === 'object' ? undefined : readText(value)) : undefined;
      const amount = [min, max].filter(Boolean).join(' - ') || single;
      if (amount) {
        fields.salary = amount;
        fields.currency = currency;
      }
    }
  } else {
    const ogTitle = getMetaContent(html, 'property', 'og:title');
    const pageTitle = getPageTitle(html);
    fields.title = ogTitle ?? pageTitle;
    fields.company = getMetaContent(html, 'property', 'og:site_name');
    const description = getMetaContent(html, 'name', 'description') ?? getMetaContent(html, 'property', 'og:description');
    fields.description = description ? textFromHtml(description).slice(0, 5000) || undefined : undefined;
    fields.postedAt = parseDateInput(getMetaContent(html, 'property', 'article:published_time'));
    if (fields.title || fields.company || fields.description || fields.postedAt) source = 'metadata';
  }

  if (!fields.title) warnings.push('No explicit job title found in page metadata. Enter it manually.');
  if (!fields.company) warnings.push('No explicit company name found in page metadata. Enter it manually.');
  if (!fields.description) warnings.push('No description found in page metadata. Paste the job description if needed.');
  return { fields, source, warnings };
}
