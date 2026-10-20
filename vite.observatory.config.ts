import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

function companion(): Plugin {
  return {
    name: 'observatory-preview',
    configureServer(server) {
      server.middlewares.use('/api/observatory', async (req, res) => {
        const { handleObservatory } = await server.ssrLoadModule('/server/observatory/handler.ts');
        await handleObservatory(req, res);
      });
    },
    generateBundle() {
      for (const name of ['Fraunces-normal', 'Fraunces-italic', 'InterTight-normal', 'MartianMono-normal']) {
        this.emitFile({ type: 'asset', fileName: `fonts/${name}.woff2`, source: readFileSync(resolve(import.meta.dirname, `public/fonts/${name}.woff2`)) });
      }
    },
  };
}

// Independent preview/build while the musical is being worked on in another session.
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
  plugins: [react(), companion()],
  server: { host: '127.0.0.1', port: 5186, strictPort: true },
  preview: { host: '127.0.0.1', port: 5187, strictPort: true },
  build: {
    outDir: 'out/observatory',
    copyPublicDir: false,
    rollupOptions: { input: { explore: resolve(import.meta.dirname, 'explore/index.html') } },
  },
};
});
