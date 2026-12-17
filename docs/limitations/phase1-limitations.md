# Foundation Limitations

This note records the initial foundation scope; see the root README for the
current implementation status.

## Current gaps

- Job listings are entered manually; no source connector or freshness pipeline
  exists.
- Profile payloads are encrypted, but jobs and application metadata are
  plaintext in SQLite.
- Resume upload/parsing, evidence-based matching, AI providers, and all
  requested intelligence modules remain unimplemented.
- No application form automation or submission exists. The API rejects
  submitted-status transitions.
- Gmail, Telegram, Sheets, browser extension, and local agent are placeholders.
- The plugin runtime is in-process, is not a security sandbox, and has no
  shipped production plugins.
- No remote sync, automated backups, browser E2E suite, or visual regression
  suite exists.

## Safety constraints

- No application submission or communication sending is performed.
- Use only user-authorized data for future integrations.
- Never store secrets or private personal data in fixtures, source control, or
  public client-side environment variables.
