import type { JobInput } from '@direction/schemas';

type GreenhouseJob = { id: number; title: string; updated_at?: string; absolute_url: string; location?: { name?: string }; content?: string; metadata?: Array<{ name?: string; value?: string }> };
type LeverJob = { id: string; text: string; hostedUrl: string; createdAt?: number; categories?: { location?: string; commitment?: string }; descriptionPlain?: string };

function stripHtml(value = '') { return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
function matches(job: JobInput, query: string) { return !query || `${job.title} ${job.company} ${job.location ?? ''} ${job.description ?? ''}`.toLowerCase().includes(query.toLowerCase()); }

export async function searchGreenhouse(board: string, query: string): Promise<JobInput[]> {
  const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Greenhouse returned HTTP ${response.status}`);
  const payload = (await response.json()) as { jobs?: GreenhouseJob[] };
  return (payload.jobs ?? []).map((job) => ({ title: job.title, company: board, location: job.location?.name, description: stripHtml(job.content), sourceUrl: job.absolute_url, sourceJobId: String(job.id), postedAt: job.updated_at, workMode: 'unknown' as const })).filter((job) => matches(job, query));
}

export async function searchLever(company: string, query: string): Promise<JobInput[]> {
  const response = await fetch(`https://api.lever.co/v0/postings/${encodeURIComponent(company)}?mode=json`, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Lever returned HTTP ${response.status}`);
  const payload = (await response.json()) as LeverJob[];
  return payload.map((job) => ({ title: job.text, company, location: job.categories?.location, employmentType: job.categories?.commitment, description: job.descriptionPlain, sourceUrl: job.hostedUrl, sourceJobId: job.id, ...(job.createdAt ? { postedAt: new Date(job.createdAt).toISOString() } : {}), workMode: 'unknown' as const })).filter((job) => matches(job, query));
}

export async function searchConfiguredSources(query: string): Promise<{ jobs: JobInput[]; errors: string[] }> {
  const greenhouse = (process.env.DIRECTION_GREENHOUSE_BOARDS ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  const lever = (process.env.DIRECTION_LEVER_COMPANIES ?? '').split(',').map((v) => v.trim()).filter(Boolean);
  const results = await Promise.allSettled([...greenhouse.map((board) => searchGreenhouse(board, query)), ...lever.map((company) => searchLever(company, query))]);
  const jobs = results.flatMap((result) => result.status === 'fulfilled' ? result.value : []);
  const errors = results.flatMap((result) => result.status === 'rejected' ? [result.reason instanceof Error ? result.reason.message : 'Job source failed'] : []);
  return { jobs, errors };
}
