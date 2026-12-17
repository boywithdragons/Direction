import { applicationStatuses } from "@direction/schemas";

const applicationStatusSql = applicationStatuses
  .map((status) => `'${status}'`)
  .join(", ");

export const coreMigration = {
  version: 1,
  name: "core-domain",
  sql: `
    CREATE TABLE profiles (
      id TEXT PRIMARY KEY,
      encrypted_payload BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE resume_versions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      version INTEGER NOT NULL CHECK (version > 0),
      content_hash TEXT NOT NULL CHECK (length(content_hash) = 64),
      encrypted_content BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (profile_id, version),
      UNIQUE (id, profile_id)
    );

    CREATE TABLE verified_facts (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      fact_type TEXT NOT NULL,
      encrypted_payload BLOB NOT NULL,
      verified_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE job_sources (
      id TEXT PRIMARY KEY,
      plugin_id TEXT NOT NULL,
      display_name TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (plugin_id)
    );

    CREATE TABLE jobs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT,
      work_mode TEXT CHECK (work_mode IN ('remote', 'hybrid', 'on_site', 'unknown')),
      employment_type TEXT,
      salary_min INTEGER CHECK (salary_min IS NULL OR salary_min >= 0),
      salary_max INTEGER CHECK (salary_max IS NULL OR salary_max >= 0),
      salary_currency TEXT CHECK (salary_currency IS NULL OR length(salary_currency) = 3),
      description TEXT,
      archived_at TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_max >= salary_min)
    );

    CREATE TABLE job_source_links (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE RESTRICT,
      source_id TEXT NOT NULL REFERENCES job_sources(id) ON DELETE RESTRICT,
      source_job_id TEXT,
      source_url TEXT NOT NULL,
      canonical_url TEXT NOT NULL,
      verified_employer_url TEXT,
      posted_at TEXT,
      posted_date_confidence TEXT NOT NULL DEFAULT 'unknown'
        CHECK (posted_date_confidence IN ('precise', 'approximate', 'unknown')),
      collected_at TEXT NOT NULL,
      UNIQUE (source_id, canonical_url),
      UNIQUE (source_id, source_job_id)
    );

    CREATE TABLE job_requirements (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE RESTRICT,
      requirement_type TEXT NOT NULL
        CHECK (requirement_type IN ('required', 'preferred', 'eligibility')),
      description TEXT NOT NULL,
      source_evidence TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE applications (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'DISCOVERED'
        CHECK (status IN (${applicationStatusSql})),
      resume_version_id TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      UNIQUE (profile_id, job_id),
      FOREIGN KEY (resume_version_id, profile_id)
        REFERENCES resume_versions(id, profile_id) ON DELETE RESTRICT
    );

    CREATE TABLE saved_answers (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
      source_application_id TEXT REFERENCES applications(id) ON DELETE RESTRICT,
      normalized_question_hash TEXT NOT NULL,
      encrypted_question BLOB NOT NULL,
      encrypted_answer BLOB NOT NULL,
      encrypted_conditions BLOB,
      valid_until TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );

    CREATE TABLE approval_requests (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE RESTRICT,
      payload_hash TEXT NOT NULL CHECK (length(payload_hash) = 64),
      status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'EXPIRED', 'REJECTED', 'REVOKED')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      expires_at TEXT NOT NULL,
      approved_at TEXT,
      UNIQUE (application_id, payload_hash)
    );

    CREATE TABLE application_events (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE RESTRICT,
      event_type TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT,
      actor TEXT NOT NULL CHECK (actor IN ('user', 'system', 'plugin')),
      encrypted_source_evidence BLOB,
      encrypted_notes BLOB,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
      CHECK (previous_status IS NULL OR previous_status IN (${applicationStatusSql})),
      CHECK (new_status IS NULL OR new_status IN (${applicationStatusSql}))
    );

    CREATE INDEX jobs_company_title_idx ON jobs(company, title);
    CREATE INDEX jobs_created_at_idx ON jobs(created_at);
    CREATE INDEX job_source_links_posted_at_idx ON job_source_links(posted_at);
    CREATE INDEX job_requirements_job_id_idx ON job_requirements(job_id);
    CREATE INDEX applications_profile_status_idx ON applications(profile_id, status);
    CREATE INDEX application_events_application_time_idx
      ON application_events(application_id, created_at);
    CREATE INDEX approval_requests_application_status_idx
      ON approval_requests(application_id, status);
    CREATE INDEX saved_answers_profile_question_idx
      ON saved_answers(profile_id, normalized_question_hash);
  `,
} as const;
