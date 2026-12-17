# Security Policy

## Reporting
If you discover a security issue, do not post secrets or exploit details publicly. Open a private report channel if available; otherwise create a minimal issue without sensitive data and request a secure contact path.

## Security baseline (Phase 1)
- No secrets in the repository (`.env.example` only)
- No private user data committed
- Local-only UI persistence (browser storage)
- No external integration credentials required for Phase 1

## Planned controls (future phases)
- Authenticated backend sessions and endpoint authorization
- OAuth PKCE and server-side token storage
- Encryption for sensitive stored credentials
- Audit logging and rate limiting
- Prompt-injection defenses for untrusted job/email content
- Explicit approval snapshots for submissions/messages
