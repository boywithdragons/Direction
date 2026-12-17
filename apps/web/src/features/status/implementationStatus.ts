export type ImplStatus = 'LIVE' | 'LOCALLY FUNCTIONAL' | 'REQUIRES CONFIGURATION' | 'EXPERIMENTAL' | 'BLOCKED' | 'PLANNED';

export const implementationStatus: Array<{ area: string; capability: string; status: ImplStatus; note: string }> = [
  { area: 'Foundation', capability: 'React + Vite + TypeScript app shell', status: 'LIVE', note: 'Runs locally; static build configured.' },
  { area: 'Foundation', capability: '3-panel Obsidian-inspired workspace', status: 'LIVE', note: 'Resizable/collapsible panels with persisted UI state.' },
  { area: 'Foundation', capability: 'Local SQLite API and encrypted profiles', status: 'LOCALLY FUNCTIONAL', note: 'Loopback-only API, one-time browser pairing, passphrase-derived encryption, and in-memory vault locking.' },
  { area: 'Discovery', capability: 'Manual job record storage', status: 'LOCALLY FUNCTIONAL', note: 'User-entered listings persist locally with duplicate source URL checks.' },
  { area: 'Applications', capability: 'Application tracking', status: 'LOCALLY FUNCTIONAL', note: 'Applications can be created and saved; status transitions do not approve or submit an application.' },
  { area: 'Foundation', capability: 'Application vault date grouping', status: 'EXPERIMENTAL', note: 'Grouping is implemented for sample records; real submission timestamps and grouping are not yet available.' },
  { area: 'Discovery', capability: 'Real job connectors (Greenhouse/Lever/etc.)', status: 'PLANNED', note: 'No source adapters are implemented; no scraping/bypass behavior.' },
  { area: 'Intelligence', capability: 'Evidence-based match scoring engine', status: 'PLANNED', note: 'Not implemented; sample scores are fixture data only.' },
  { area: 'Automation', capability: 'Approval-gated application submission', status: 'PLANNED', note: 'No auto-submit. Requires approval snapshots and supported mode.' },
  { area: 'Integrations', capability: 'Telegram / Gmail / Google Sheets', status: 'PLANNED', note: 'No integration clients or credential flows are implemented.' },
  { area: 'AI', capability: 'Career Copilot / provider adapters', status: 'PLANNED', note: 'Will be evidence-grounded and user-controlled.' }
];
