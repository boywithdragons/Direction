import { Command, PanelLeft, PanelRight, RefreshCw, Search, Plus, Link2 } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { navItems } from '../../routes/routes';
import { StatusPill } from '../common/StatusPill';
import type { SpreadsheetConnection } from '../../types';
import { formatDate } from '../../features/jobs/utils';

export function WorkspaceHeader({ connection, jobsCount }: { connection: SpreadsheetConnection; jobsCount: number }) {
  const { activeView, toggleLeftPanel, toggleRightPanel, search, setSearch, leftPanelOpen, rightPanelOpen, setCommandPaletteOpen, setActiveView } = useUIStore();
  const active = navItems.find((n) => n.id === activeView);
  const syncTone = connection.syncStatus === 'saved' || connection.syncStatus === 'idle' ? 'positive' : connection.syncStatus === 'failed' || connection.syncStatus === 'conflict' ? 'danger' : connection.syncStatus === 'disconnected' || connection.syncStatus === 'requires_auth' || connection.syncStatus === 'offline' ? 'neutral' : 'warning';
  return (
    <header className="flex items-center gap-2 border-b border-border bg-canvas/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
      <button className="rounded-md border border-border bg-surface px-2 py-1.5 text-muted hover:bg-hover hover:text-text" onClick={toggleLeftPanel} aria-label={leftPanelOpen ? 'Collapse left panel' : 'Expand left panel'} aria-pressed={leftPanelOpen}><PanelLeft size={16} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-sm font-semibold text-text">{active?.label ?? 'Workspace'}</h1>
          <StatusPill tone={syncTone}>{connection.connected ? `Sheets: ${connection.syncStatus.replaceAll('_',' ')}` : 'No spreadsheet connected'}</StatusPill>
          <span className="hidden lg:inline text-[11px] text-muted">{connection.connected ? (connection.title || 'Connected spreadsheet') : 'Local workspace'}</span>
        </div>
        <p className="truncate text-[11px] text-muted">{connection.lastSyncAt ? `Last sync: ${formatDate(connection.lastSyncAt)}` : 'Last sync: not yet'} · {jobsCount} records</p>
      </div>
      <div className="hidden md:flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 min-w-[260px] max-w-[420px] flex-1">
        <Search size={14} className="text-muted" />
        <input aria-label="Search application records" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search company, role, ID, status..." className="w-full bg-transparent text-sm text-text placeholder:text-muted outline-none" />
        <kbd className="rounded border border-border bg-canvas px-1.5 py-0.5 text-[10px] text-muted">Ctrl+K</kbd>
      </div>
      <button className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-muted hover:bg-hover hover:text-text" onClick={() => setCommandPaletteOpen(true)} aria-label="Open command palette"><Command size={14} /><span className="hidden lg:inline">Command</span></button>
      <button className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-muted hover:bg-hover hover:text-text" onClick={() => setActiveView('spreadsheet')} aria-label="Open spreadsheet connection"><Link2 size={14} /><span className="hidden lg:inline">Spreadsheet</span></button>
      <button className="inline-flex items-center gap-2 rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-black hover:brightness-110" onClick={() => setActiveView('add-job')} aria-label="Add job"><Plus size={14} />Add Job</button>
      <button className="rounded-md border border-border bg-surface p-2 text-muted hover:bg-hover hover:text-text" onClick={() => window.dispatchEvent(new CustomEvent('direction:refresh'))} aria-label="Refresh data" title="Refresh data"><RefreshCw size={16} /></button>
      <button className="rounded-md border border-border bg-surface px-2 py-1.5 text-muted hover:bg-hover hover:text-text" onClick={toggleRightPanel} aria-label={rightPanelOpen ? 'Collapse right panel' : 'Expand right panel'} aria-pressed={rightPanelOpen}><PanelRight size={16} /></button>
    </header>
  );
}
