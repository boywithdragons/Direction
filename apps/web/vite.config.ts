import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use VITE_BASE="/Direction/" for GitHub Pages project sites.
// Defaults to "/" for local dev and custom-domain/static hosts.
const base = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_BASE || '/';
const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  plugins: [react()],
  envDir: workspaceRoot,
  base,
  server: {
    host: '127.0.0.1',
    port: 5173
  }
});
