export type ViewId =
  | 'dashboard'
  | 'discover'
  | 'saved'
  | 'vault'
  | 'review'
  | 'queue'
  | 'interviews'
  | 'followups'
  | 'resume'
  | 'answers'
  | 'activity'
  | 'integrations'
  | 'settings'
  | 'health';

export type JobStatus =
  | 'discovered'
  | 'saved'
  | 'prepared'
  | 'ready_for_review'
  | 'submitted'
  | 'interview'
  | 'rejected'
  | 'needs_info';

export interface JobRecord {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: 'Remote' | 'Hybrid' | 'On-site' | 'Not specified';
  employmentType: string;
  salary?: string;
  postedAt?: string; // ISO
  postedLabel: string;
  source: string;
  sourceUrl?: string;
  verifiedEmployerUrl?: string;
  matchScore?: number;
  status: JobStatus;
  appliedDate?: string; // ISO date YYYY-MM-DD (actual submission date when submitted)
  description: string;
  requirements: string[];
  responsibilities: string[];
  skills: string[];
  communication: {
    required: boolean;
    channel?: string;
    recipientName?: string;
    email?: string;
    instructions?: string;
    evidence: string;
  };
  evidence: {
    matched: string[];
    missingMandatory: string[];
    missingPreferred: string[];
  };
  confidence: 'High' | 'Medium' | 'Low';
}
