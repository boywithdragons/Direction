import { useState } from 'react';
import { StatusPill } from '../components/common/StatusPill';

export function SettingsPage() {
  const [name, setName] = useState('');
  const [region, setRegion] = useState('en-IN');
  const [saved, setSaved] = useState(false);

  return (
    <div className="h-full min-h-0 overflow-auto p-4 md:p-6">
      <div className="mb-4 flex items-center gap-2">
        <h2 className="text-xl font-semibold text-text">Settings</h2>
        <StatusPill tone="neutral">Phase 1 local scaffold</StatusPill>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <h3 className="text-sm font-semibold text-text">Profile (local placeholder)</h3>
          <p className="mt-1 text-xs text-muted">No data is sent anywhere in Phase 1. This form demonstrates local state only; secure profile vault comes in Phase 4.</p>
          <div className="mt-4 space-y-3">
            <label className="block text-xs text-muted">Display name
              <input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text" placeholder="Your name (local only)" />
            </label>
            <label className="block text-xs text-muted">Preferred display locale
              <select value={region} onChange={(e) => { setRegion(e.target.value); setSaved(false); }} className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm text-text">
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </label>
            <button onClick={() => setSaved(true)} className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-black hover:brightness-110">Save local settings</button>
            {saved && <p className="text-xs text-positive">Saved in component state (demo). Persistent settings storage will be added with schema validation.</p>}
          </div>
        </section>

        <section className="rounded-xl border border-border bg-surface/40 p-4">
          <h3 className="text-sm font-semibold text-text">Integrations & automation (status)</h3>
          <div className="mt-3 space-y-2 text-sm">
            {[
              ['Google OAuth / Sheets / Gmail', 'REQUIRES CONFIGURATION', 'Not implemented. No tokens stored.'],
              ['Telegram Bot', 'REQUIRES CONFIGURATION', 'Not implemented. No bot token in repo.'],
              ['Local LLM (Ollama)', 'PLANNED', 'Provider adapter not wired in Phase 1.'],
              ['Browser extension', 'PLANNED', 'Scaffold only; no form fill/submit actions.'],
              ['Local automation companion', 'PLANNED', 'Scaffold only; no Playwright automation.']
            ].map(([name, status, note]) => (
              <div key={name} className="rounded-lg border border-border bg-canvas/30 p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-text">{name}</span><StatusPill tone={status === 'PLANNED' ? 'neutral' : 'warning'}>{status}</StatusPill></div>
                <p className="mt-1 text-xs text-muted">{note}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-danger/20 bg-danger/5 p-3 text-xs text-muted">
            <span className="font-medium text-danger">Safety rule:</span> DIRECTION will never auto-submit applications or auto-send messages without explicit, current user approval per action.
          </div>
        </section>
      </div>
    </div>
  );
}
