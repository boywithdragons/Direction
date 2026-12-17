import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use VITE_BASE="/Direction/" for GitHub Pages project sites.
// Defaults to "/" for local dev and custom-domain/static hosts.
const base = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_BASE || '/';

export default defineConfig({
  plugins: [react()],
  base,
  server: {
    port: 5173
  }
});
