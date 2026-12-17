import { useEffect, useMemo, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { navItems } from '../../routes/routes';

export function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, setActiveView } = useUIStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useUIStore((s) => s.search);
  const setQuery = useUIStore((s) => s.setSearch);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return navItems;
    return navItems.filter((n) => n.label.toLowerCase().includes(needle));
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!useUIStore.getState().commandPaletteOpen);
      }
      if (e.key === 'Escape') setCommandPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandPaletteOpen]);

  useEffect(() => {
    if (commandPaletteOpen) setTimeout(() => inputRef.current?.focus(), 0);
  }, [commandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Command palette" onMouseDown={(e) => { if (e.target === e.currentTarget) setCommandPaletteOpen(false); }}>
      <div className="mx-auto mt-[10vh] w-full max-w-xl rounded-xl border border-border bg-sidebar shadow-panel">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Search size={15} className="text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a view name or search term..."
            className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-muted"
            aria-label="Command palette input"
          />
          <button className="rounded p-1 text-muted hover:bg-hover hover:text-text" onClick={() => setCommandPaletteOpen(false)} aria-label="Close command palette">
            <X size={14} />
          </button>
        </div>
        <div className="max-h-[50vh] overflow-auto p-2">
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Go to</div>
          {filtered.map((item) => (
            <button
              key={item.id}
              onClick={() => { setActiveView(item.id); setCommandPaletteOpen(false); }}
              className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-muted hover:bg-hover hover:text-text"
            >
              <span>{item.label}</span>
              <span className="text-[10px] text-muted">{item.group}</span>
            </button>
          ))}
          {filtered.length === 0 && <div className="px-3 py-4 text-sm text-muted">No matching command. Try a view name like "Dashboard" or "Settings".</div>}
          <div className="mt-2 border-t border-border px-2 pt-2 text-[11px] text-muted">
            Tip: Ctrl/Cmd+K toggles this palette. Search text also filters jobs in the workspace.
          </div>
        </div>
      </div>
    </div>
  );
}
