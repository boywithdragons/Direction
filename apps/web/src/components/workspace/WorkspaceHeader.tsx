import { Command, PanelLeft, PanelRight, Search, Bell, Shield } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { navItems } from '../../routes/routes';
import { StatusPill } from '../common/StatusPill';
import { useLocalApi } from '../../api/LocalApiProvider';

export function WorkspaceHeader() {
  const { activeView, toggleLeftPanel, toggleRightPanel, search, setSearch, leftPanelOpen, rightPanelOpen, setCommandPaletteOpen } = useUIStore();
  const api = useLocalApi();
  const active = navItems.find((n) => n.id === activeView);
  const connectionLabel = !api.isPaired
    ? 'Sample data'
    : api.phase === 'unlocked'
      ? 'Local vault unlocked'
      : api.phase === 'offline'
        ? 'Local API offline'
        : api.phase === 'locked'
          ? 'Local vault locked'
          : 'Local API connected';

  return (
    <header className="flex items-center gap-2 border-b border-border bg-canvas/95 px-3 py-2 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
      <button className="rounded-md border border-border bg-surface px-2 py-1.5 text-muted hover:bg-hover hover:text-text" onClick={toggleLeftPanel} aria-label={leftPanelOpen ? 'Collapse left panel' : 'Expand left panel'} aria-pressed={leftPanelOpen}>
        <PanelLeft size={16} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-sm font-semibold text-text">{active?.label ?? 'Workspace'}</h1>
          <StatusPill tone={api.phase === 'offline' ? 'warning' : api.isPaired ? 'positive' : 'neutral'}>{connectionLabel}</StatusPill>
        </div>
        <p className="truncate text-[11px] text-muted">{api.isPaired ? 'Local database records · no automated application submission' : 'Premium workspace shell · sample data only · no auto-submission'}</p>
      </div>

      <div className="hidden md:flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 min-w-[280px] max-w-[420px] flex-1">
        <Search size={14} className="text-muted" />
        <input
          aria-label="Search jobs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search jobs, company, skills..."
          className="w-full bg-transparent text-sm text-text placeholder:text-muted outline-none"
        />
        <kbd className="rounded border border-border bg-canvas px-1.5 py-0.5 text-[10px] text-muted">Ctrl+K</kbd>
      </div>

      <button className="hidden sm:inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-muted hover:bg-hover hover:text-text" onClick={() => setCommandPaletteOpen(true)} aria-label="Open command palette">
        <Command size={14} /><span className="hidden lg:inline">Command</span>
      </button>
      <button className="rounded-md border border-border bg-surface p-2 text-muted hover:bg-hover hover:text-text" aria-label="Notifications (local placeholder)">
        <Bell size={16} />
      </button>
      <div className="hidden lg:flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1.5 text-[11px] text-muted" title={api.message ?? 'Application changes require explicit user actions.'}>
        <Shield size={13} className={api.isPaired ? 'text-positive' : 'text-muted'} />
        <span>{api.isPaired ? 'Loopback API' : 'Demo workspace'}</span>
      </div>
      <button className="rounded-md border border-border bg-surface px-2 py-1.5 text-muted hover:bg-hover hover:text-text" onClick={toggleRightPanel} aria-label={rightPanelOpen ? 'Collapse right panel' : 'Expand right panel'} aria-pressed={rightPanelOpen}>
        <PanelRight size={16} />
      </button>
    </header>
  );
}
