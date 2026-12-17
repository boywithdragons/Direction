# ADR 0002: Local-First Extension Foundation

- Status: Accepted
- Date: 2026-12-17

## Context

The original DIRECTION specification describes local, hosted, and hybrid operation. The additive specification prioritizes a versioned plugin architecture but its requested AI, job, CRM, and analytics features depend on verified profile, job, and application data that do not yet exist in the repository.

The existing web UI uses lowercase `JobStatus` values for display, while `@direction/shared-types` defines uppercase `ApplicationStatus` values for a durable application lifecycle. Treating these as interchangeable would couple presentation state to an auditable domain workflow.

## Decisions

- Implement local-first foundations first. Keep future hosted services behind shared contracts; do not put private credentials in the browser or Pages build.
- Add a plugin host for trusted, statically integrated implementations only. Validate manifests, configuration and payloads; require explicit grants; bound invocation time; and expose sanitized health. This is not a process or security sandbox.
- Do not add a plugin permission that can submit applications or send recruiter communications. Those operations must be separate, explicit approval-gated workflows.
- Preserve `ApplicationStatus` as the persisted lifecycle. Map supported local API statuses explicitly to the web app's presentation `JobStatus`; do not silently map unsupported workflow states.
- Build durable local data and an authenticated local API before adding AI recommendations, CRM analytics, or external synchronization. AI and analytics must consume verified domain records, not fixtures.

## Implementation order

1. Plugin contracts, schema validation, bounded host execution, and unit tests.
2. Local persistence, migrations, domain event model, and a protected loopback API.
3. Supported job-source adapters and durable job/application lifecycle.
4. Evidence-based ghost-job signals and career copilot.
5. Interview practice and skill-gap planning.
6. Recruiter CRM and application/resume analytics.
7. Optional Telegram, Gmail, and Sheets integrations with idempotent sync and approval gates.
8. AI usage/reliability controls, broader testing, accessibility, security, and deployment validation.

This order keeps the prompt's feature priorities while respecting the original prompt's data, privacy, and approval prerequisites.

## Consequences

- The plugin host is usable as a library, but no domain plugins are available yet.
- Hosted and hybrid modes remain unimplemented; this decision establishes boundaries, not deployment support.
- The UI maps persisted application statuses through an explicit adapter; only safe initial/save/cancel/reject transitions are exposed by the current API.
- Product completion still requires each phase's real integrations and acceptance tests; passing foundation tests does not certify the full application.
