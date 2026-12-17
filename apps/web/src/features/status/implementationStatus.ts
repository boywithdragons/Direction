export type ImplStatus = 'LIVE' | 'LOCALLY FUNCTIONAL' | 'REQUIRES CONFIGURATION' | 'EXPERIMENTAL' | 'BLOCKED' | 'PLANNED';

export const implementationStatus: Array<{ area: string; capability: string; status: ImplStatus; note: string }> = [
  { area: 'Foundation', capability: 'React + Vite + TypeScript app shell', status: 'LIVE', note: 'Runs locally; static build configured.' },
  { area: 'Foundation', capability: '3-panel Obsidian-inspired workspace', status: 'LIVE', note: 'Resizable/collapsible panels with persisted UI state.' },
  { area: 'Foundation', capability: 'Application vault date grouping', status: 'LOCALLY FUNCTIONAL', note: 'Uses local sample data and documented week-of-month rule.' },
  { area: 'Discovery', capability: 'Real job connectors (Greenhouse/Lever/etc.)', status: 'PLANNED', note: 'Phase 2. No scraping/bypass behavior.' },
  { area: 'Intelligence', capability: 'Evidence-based match scoring engine', status: 'PLANNED', note: 'Phase 3. Current score is sample data only.' },
  { area: 'Automation', capability: 'Approval-gated application submission', status: 'PLANNED', note: 'No auto-submit. Requires approval snapshots and supported mode.' },
  { area: 'Integrations', capability: 'Telegram / Gmail / Google Sheets', status: 'REQUIRES CONFIGURATION', note: 'Not implemented in Phase 1; secrets never stored in repo.' },
  { area: 'AI', capability: 'Career Copilot / provider adapters', status: 'PLANNED', note: 'Will be evidence-grounded and user-controlled.' }
];
