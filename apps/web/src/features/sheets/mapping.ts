import type { JobRecord, SpreadsheetConnection } from '../../types';
import { normalizeText } from '../jobs/utils';

export type SheetMapping = Record<string, string>; // direction field -> sheet header

export const DIRECTION_FIELDS = [
  ['company','Company Name'],['title','Job Profile'],['sourceUrl','Job Link'],['employmentType','Type'],['salary','Salary Offered'],
  ['dateApplied','Date Applied'],['gotReply','Got Reply?'],['column1','Column 1'],['firstResponseDate','Response Date'],['status','Status'],
  ['followedUp','Followed Up?'],['interviewInvited','Interview Invited?'],['secondRound','2nd Round Interview'],['thirdRound','3rd Round Interview'],['finalInterview','Final Interview'],
  ['id','Job ID'],['applicationId','Application ID'],['entryMethod','Entry Method (Link / Manual)'],['source','Job Source'],['location','Location'],['workMode','Work Arrangement'],
  ['dateAdded','Date Added'],['postedAt','Date Posted'],['salaryCurrency','Salary Currency'],['applicationDeadline','Application Deadline'],['confirmedSubmission','Confirmed Submission'],
  ['secondResponseDate','Second Response Date'],['responseCount','Response Count'],['rejectionDate','Rejection Date'],['rejectionReason','Rejection Reason'],['followUpDate','Follow-Up Date'],['nextAction','Next Action'],['interviewDate','Interview Date'],['interviewStage','Interview Stage'],
  ['recruiterName','Recruiter Name'],['recruiterContact','Recruiter Contact'],['resumeVersion','Resume Version'],['description','Job Description'],['skills','Skills'],['notes','Notes'],['tags','Tags'],['archived','Archived'],['lastUpdated','Last Updated'],['revision','Revision']
] as const;

export const DEFAULT_HEADERS = DIRECTION_FIELDS.map(([,h]) => h);

export function suggestMapping(headers: string[]): SheetMapping {
  const norm = (s: string) => normalizeText(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const byNorm = new Map(headers.map((h) => [norm(h), h]));
  const find = (...candidates: string[]) => candidates.map(norm).map((c) => byNorm.get(c)).find(Boolean);
  const mapping: SheetMapping = {};
  for (const [field, label] of DIRECTION_FIELDS) {
    const aliases: Record<string,string[]> = {
      company:['company name','company','employer'], title:['job profile','job title','title','role','position'],
      sourceUrl:['job link','url','job url','link','posting url'], employmentType:['type','employment type','job type'],
      salary:['salary offered','salary','compensation'], dateApplied:['date applied','applied date','application date'],
      gotReply:['got reply?','got reply','reply'], column1:['column 1'], firstResponseDate:['response date','first response date'],
      status:['status','application status'], followedUp:['followed up?','followed up','follow up done'],
      interviewInvited:['interview invited?','interview invited'], secondRound:['2nd round interview','second round interview'],
      thirdRound:['3rd round interview','third round interview'], finalInterview:['final interview'], id:['job id'],
      applicationId:['application id'], entryMethod:['entry method (link / manual)','entry method'], source:['job source','source'],
      location:['location'], workMode:['work arrangement','work mode','remote/hybrid/on-site'], dateAdded:['date added'],
      postedAt:['date posted','posted date'], salaryCurrency:['salary currency'], applicationDeadline:['application deadline','deadline'],
      confirmedSubmission:['confirmed submission'], secondResponseDate:['second response date'], responseCount:['response count'],
      rejectionDate:['rejection date'], rejectionReason:['rejection reason'], followUpDate:['follow-up date','follow up date'],
      nextAction:['next action'], interviewDate:['interview date'], interviewStage:['interview stage'], recruiterName:['recruiter name'],
      recruiterContact:['recruiter contact'], resumeVersion:['resume version'], description:['job description','description'], skills:['skills'],
      notes:['notes'], tags:['tags'], archived:['archived'], lastUpdated:['last updated'], revision:['revision']
    };
    const hit = find(label, ...(aliases[field] ?? []));
    if (hit) mapping[field] = hit;
  }
  return mapping;
}

function boolStr(v: boolean | undefined) { return v ? 'Yes' : v === false ? 'No' : ''; }
function parseBool(v: string) { const n = normalizeText(v).toLowerCase(); return n === 'yes' || n === 'true' || n === '1'; }

export function jobToRow(job: JobRecord, headers: string[], mapping: SheetMapping): string[] {
  const meaningful = job.responseEvents.filter((r) => r.countsAsResponse && r.type !== 'acknowledgment');
  const first = meaningful[0];
  const second = meaningful[1];
  const rejected = job.responseEvents.find((r)=>r.type==='rejection');
  const interview = job.responseEvents.find((r)=>r.type==='interview_invitation');
  const values: Record<string,string> = {
    company: job.company, title: job.title, sourceUrl: job.sourceUrl ?? '', employmentType: job.employmentType, salary: job.salary ?? '',
    dateApplied: job.dateApplied ?? '', gotReply: boolStr(meaningful.length > 0), column1: '', firstResponseDate: first?.at?.slice(0,10) ?? '',
    status: job.status.replaceAll('_',' '), followedUp: '', interviewInvited: boolStr(Boolean(interview)), secondRound: '', thirdRound: '', finalInterview: '',
    id: job.id, applicationId: job.applicationId ?? '', entryMethod: job.entryMethod, source: job.source, location: job.location, workMode: job.workMode,
    dateAdded: job.dateAdded, postedAt: job.postedAt ?? '', salaryCurrency: job.salaryCurrency ?? '', applicationDeadline: job.applicationDeadline ?? '',
    confirmedSubmission: boolStr(job.confirmedSubmission), secondResponseDate: second?.at?.slice(0,10) ?? '', responseCount: String(meaningful.length),
    rejectionDate: rejected?.at?.slice(0,10) ?? '', rejectionReason: rejected?.notes ?? '', followUpDate: job.followUpDate ?? '', nextAction: job.nextAction ?? '',
    interviewDate: interview?.at?.slice(0,10) ?? '', interviewStage: interview ? job.status.replaceAll('_',' ') : '', recruiterName: job.recruiterName ?? '',
    recruiterContact: job.recruiterContact ?? '', resumeVersion: '', description: job.description ?? '', skills: job.skills.join(', '), notes: job.notes ?? '', tags: job.tags.join(', '),
    archived: boolStr(job.archived), lastUpdated: job.lastUpdated, revision: job.lastUpdated,
  };
  const byHeader = new Map<string,string>();
  for (const [field, header] of Object.entries(mapping)) byHeader.set(header, values[field] ?? '');
  // also ensure known default header names fill if mapping absent but headers match
  for (const [field, label] of DIRECTION_FIELDS) { if (headers.includes(label) && !byHeader.has(label)) byHeader.set(label, values[field] ?? ''); }
  // Formula-injection protection: Sheets evaluates leading =, +, -, @ as formulas.
  return headers.map((h) => {
    const value = String(byHeader.get(h) ?? '');
    return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  });
}

export function rowToJob(headers: string[], row: string[], mapping: SheetMapping): Partial<JobRecord> {
  const get = (field: string) => {
    const header = mapping[field];
    const idx = header ? headers.indexOf(header) : headers.findIndex((h)=>h.toLowerCase() === (DIRECTION_FIELDS.find(f=>f[0]===field)?.[1].toLowerCase() ?? ''));
    return idx >= 0 ? (row[idx] ?? '') : '';
  };
  const statusRaw = normalizeText(get('status')).toLowerCase().replace(/\s+/g,'_');
  const status = (['not_applied','saved','preparing','applied','awaiting_response','recruiter_responded','assessment','interview_scheduled','interview_completed','rejected','offer_received','offer_accepted','withdrawn','archived'].includes(statusRaw) ? statusRaw : undefined) as any;
  return {
    id: normalizeText(get('id')) || undefined,
    applicationId: normalizeText(get('applicationId')) || undefined,
    company: normalizeText(get('company')),
    title: normalizeText(get('title')),
    sourceUrl: normalizeText(get('sourceUrl')) || undefined,
    employmentType: normalizeText(get('employmentType')) || undefined,
    salary: normalizeText(get('salary')) || undefined,
    dateApplied: normalizeText(get('dateApplied')) || undefined,
    status,
    location: normalizeText(get('location')) || undefined,
    workMode: (normalizeText(get('workMode')) as any) || undefined,
    source: normalizeText(get('source')) || undefined,
    dateAdded: normalizeText(get('dateAdded')) || undefined,
    postedAt: normalizeText(get('postedAt')) || undefined,
    followUpDate: normalizeText(get('followUpDate')) || undefined,
    nextAction: normalizeText(get('nextAction')) || undefined,
    recruiterName: normalizeText(get('recruiterName')) || undefined,
    recruiterContact: normalizeText(get('recruiterContact')) || undefined,
    description: normalizeText(get('description')) || undefined,
    skills: normalizeText(get('skills')).split(/[,;|]/).map(s=>s.trim()).filter(Boolean),
    tags: normalizeText(get('tags')).split(/[,;|]/).map(s=>s.trim()).filter(Boolean),
    notes: get('notes') || '',
    archived: parseBool(get('archived')),
    confirmedSubmission: parseBool(get('confirmedSubmission')),
    lastUpdated: normalizeText(get('lastUpdated')) || undefined,
  };
}
