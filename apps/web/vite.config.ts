import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Use VITE_BASE="/Direction/" for GitHub Pages project sites.
// Defaults to "/" for local dev and custom-domain/static hosts.
const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceRoot, '');
  return {
    plugins: [react()],
    envDir: workspaceRoot,
    base: env.VITE_BASE || '/',
    server: {
      host: '127.0.0.1',
      port: 5173,
    },
  };
});
