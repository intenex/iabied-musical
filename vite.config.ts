import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/** dev-server mount for the conversational guide (POST /api/talk) */
function talkApi(): Plugin {
  return {
    name: 'talk-api',
    configureServer(server) {
      server.middlewares.use('/api/talk', async (req, res) => {
        const { handleTalk } = await server.ssrLoadModule('/server/talk.ts');
        await handleTalk(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // expose .env (LLM_PROVIDER, LLM_MODEL, API keys) to the server middleware only
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), talkApi()],
    server: { port: 5178, strictPort: true, host: '127.0.0.1' },
    preview: { port: 5179, strictPort: true, host: '127.0.0.1' },
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          studio: resolve(__dirname, 'studio/index.html'),
        },
      },
    },
  };
});
