export type ID = string;

export type ApplicationStatus =
  | 'DISCOVERED'
  | 'MATCHED'
  | 'SAVED'
  | 'PREPARING'
  | 'NEEDS_INFORMATION'
  | 'READY_FOR_REVIEW'
  | 'USER_APPROVED'
  | 'SUBMITTING'
  | 'SUBMITTED'
  | 'CONFIRMED'
  | 'BLOCKED'
  | 'EXPIRED'
  | 'FAILED_RETRYABLE'
  | 'FAILED_PERMANENT'
  | 'OUTCOME_UNKNOWN'
  | 'CANCELLED'
  | 'REJECTED_BY_USER';

export interface JobSourceRef {
  id: ID;
  source: string;
  url: string;
  verifiedEmployerUrl?: string;
  sourceJobId?: string;
  postedAt?: string;
  collectedAt: string;
}
