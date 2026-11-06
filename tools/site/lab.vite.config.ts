// The playback lab's build: the site's main page only, production React, nothing copied from public/ (the lab links
// it in). Used by tools/site/lab-serve.sh.
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { SITE_ORIGIN } from '../../src/site/origin.ts';

const root = process.cwd();
export default defineConfig({
  root,
  publicDir: false,
  plugins: [
    react(),
    { name: 'site-origin', config: () => ({ define: { __SITE_ORIGIN__: JSON.stringify(SITE_ORIGIN) } }), transformIndexHtml: (h: string) => h.replaceAll('%SITE_ORIGIN%', SITE_ORIGIN) },
  ],
  build: { emptyOutDir: true, minify: false, sourcemap: false, rollupOptions: { input: { main: resolve(root, 'index.html') } } },
  preview: { host: '127.0.0.1', strictPort: true },
});
