import type { JobRecord } from '../../types';
import { normalizeKey, parseDateInput, todayIso } from '../jobs/utils';

export interface Metrics {
  discovered: { total: number; links: number; manual: number };
  submitted: number;
  firstResponses: number;
  secondResponses: number;
  totalResponded: number;
  rejected: number;
  awaiting: number;
  interviews: number;
  offers: number;
  followUpsDue: number;
  rates: { responseRate: string; rejectionRate: string; interviewRate: string; offerRate: string };
}

export function isSubmitted(job: JobRecord) {
  return job.confirmedSubmission || Boolean(job.dateApplied) || !['discovered', 'saved', 'not_applied', 'archived', 'withdrawn'].includes(job.status);
}
export function isMeaningfulResponse(type: string) { return type !== 'acknowledgment'; }

export function computeMetrics(jobs: JobRecord[]): Metrics {
  const active = jobs.filter((j) => !j.archived);
  const submitted = active.filter(isSubmitted);
  const responded = submitted.filter((j) => j.responseEvents.some((r) => r.countsAsResponse && isMeaningfulResponse(r.type)));
  const firstResponses = responded.filter((j) => j.responseEvents.filter((r) => r.countsAsResponse && isMeaningfulResponse(r.type)).length >= 1);
  const secondResponses = responded.filter((j) => j.responseEvents.filter((r) => r.countsAsResponse && isMeaningfulResponse(r.type)).length >= 2);
  const rejected = submitted.filter((j) => j.status === 'rejected' || j.responseEvents.some((r) => r.type === 'rejection'));
  const interviews = submitted.filter((j) => ['interview_scheduled', 'interview_completed'].includes(j.status) || j.responseEvents.some((r) => r.type === 'interview_invitation'));
  const offers = submitted.filter((j) => ['offer_received', 'offer_accepted'].includes(j.status) || j.responseEvents.some((r) => r.type === 'offer'));
  const awaiting = submitted.filter((j) => !responded.includes(j) && !rejected.includes(j) && !offers.includes(j) && j.status !== 'withdrawn');
  const dueFollowUps = active.filter((j) => j.followUpDate && parseDateInput(j.followUpDate)! <= todayIso() && !['rejected', 'withdrawn', 'offer_accepted'].includes(j.status));
  const linkJobs = active.filter((j) => j.entryMethod === 'link');
  const manualJobs = active.filter((j) => j.entryMethod === 'manual');
  const uniqueLinks = new Set(linkJobs.map((j) => normalizeKey(j.sourceUrl) || j.id)).size;
  const uniqueManual = new Set(manualJobs.map((j) => `${normalizeKey(j.company)}|${normalizeKey(j.title)}|${normalizeKey(j.location || '')}`)).size;
  const subN = new Set(submitted.map((j) => j.applicationId ?? j.id)).size;
  const rate = (n: number) => subN === 0 ? 'N/A' : `${((n / subN) * 100).toFixed(1)}%`;
  const count = (arr: JobRecord[]) => new Set(arr.map((j) => j.applicationId ?? j.id)).size;
  return {
    discovered: { total: uniqueLinks + uniqueManual, links: uniqueLinks, manual: uniqueManual },
    submitted: subN,
    firstResponses: count(firstResponses),
    secondResponses: count(secondResponses),
    totalResponded: count(responded),
    rejected: count(rejected),
    awaiting: count(awaiting),
    interviews: count(interviews),
    offers: count(offers),
    followUpsDue: dueFollowUps.length,
    rates: { responseRate: rate(count(responded)), rejectionRate: rate(count(rejected)), interviewRate: rate(count(interviews)), offerRate: rate(count(offers)) },
  };
}

export function groupByMonth(jobs: JobRecord[], field: 'dateApplied' | 'dateAdded' | 'lastUpdated') {
  const map = new Map<string, number>();
  for (const j of jobs) {
    const d = parseDateInput(j[field]);
    if (!d) continue;
    const key = d.slice(0, 7);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries()).sort(([a],[b]) => a.localeCompare(b)).map(([label, value]) => ({ label, value }));
}

export function groupByWeek(jobs: JobRecord[], field: 'dateApplied' | 'dateAdded') {
  const map = new Map<string, number>();
  for (const j of jobs) {
    const d = parseDateInput(j[field]);
    if (!d) continue;
    const dt = new Date(d + 'T00:00:00Z');
    const day = dt.getUTCDay();
    const diff = (day === 0 ? -6 : 1) - day;
    dt.setUTCDate(dt.getUTCDate() + diff);
    const key = dt.toISOString().slice(0,10);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries()).sort(([a],[b]) => a.localeCompare(b)).slice(-12).map(([label, value]) => ({ label, value }));
}

export function statusDistribution(jobs: JobRecord[]) {
  const map = new Map<string, number>();
  for (const j of jobs) map.set(j.status, (map.get(j.status) ?? 0) + 1);
  return Array.from(map.entries()).map(([label, value]) => ({ label: label.replaceAll('_',' '), value })).sort((a,b)=>b.value-a.value);
}

export function sourceDistribution(jobs: JobRecord[]) {
  const map = new Map<string, number>();
  for (const j of jobs) { const k = j.source || 'Unknown'; map.set(k, (map.get(k) ?? 0) + 1); }
  return Array.from(map.entries()).map(([label, value]) => ({ label, value })).sort((a,b)=>b.value-a.value).slice(0,8);
}

export function funnel(jobs: JobRecord[]) {
  const submitted = jobs.filter(isSubmitted);
  const responded = submitted.filter((j) => j.responseEvents.some((r) => r.countsAsResponse && isMeaningfulResponse(r.type)));
  const interviewed = submitted.filter((j) => ['interview_scheduled','interview_completed'].includes(j.status) || j.responseEvents.some((r)=>r.type==='interview_invitation'));
  const offers = submitted.filter((j) => ['offer_received','offer_accepted'].includes(j.status));
  const rejected = submitted.filter((j) => j.status === 'rejected');
  return [
    { label: 'Submitted', value: submitted.length },
    { label: 'Responded', value: responded.length },
    { label: 'Interview', value: interviewed.length },
    { label: 'Offer', value: offers.length },
    { label: 'Rejected', value: rejected.length },
  ];
}

export function responseTrend(jobs: JobRecord[]) {
  const map = new Map<string, number>();
  for (const j of jobs) for (const r of j.responseEvents) {
    if (!r.countsAsResponse || !isMeaningfulResponse(r.type)) continue;
    const d = parseDateInput(r.at)?.slice(0,7);
    if (!d) continue;
    map.set(d, (map.get(d) ?? 0) + 1);
  }
  return Array.from(map.entries()).sort(([a],[b])=>a.localeCompare(b)).map(([label,value])=>({label,value}));
}
