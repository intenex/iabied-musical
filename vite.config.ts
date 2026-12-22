import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, normalize, extname, join, relative, isAbsolute } from 'node:path';
import { createReadStream, statSync } from 'node:fs';
import { SITE_ORIGIN } from './src/site/origin.ts';
import { filmCopyI18n } from './tools/i18n/vite-film-copy.ts';

/** dev-server mount for the conversational guide (POST /api/talk) */
function talkApi(): Plugin {
  return {
    name: 'talk-api',
    configureServer(server) {
      server.middlewares.use('/api/observatory', async (req, res) => {
        const { handleObservatory } = await server.ssrLoadModule('/server/observatory/handler.ts');
        await handleObservatory(req, res);
      });
      server.middlewares.use('/api/talk', async (req, res) => {
        const { handleTalk } = await server.ssrLoadModule('/server/talk.ts');
        await handleTalk(req, res);
      });
    },
  };
}


/**
 * files the films read at render time, served by the dev and preview servers only and never copied into a build:
 *   /models/  assets/models/   real 3D models (docs/models.md): some are licensed for use, not redistribution
 *   /plates/  out/plates/      the frames of songs staged with June and Felix (src/cinema/kit/plates.ts); PLATES_DIR
 *                              points a release worktree at another checkout's
 * Release renders use `vite preview`, which serves them.
 */
function renderFiles(mount: string, dir: string): Plugin {
  const types: Record<string, string> = {
    '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2',
  };
  const serve = (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => {
    let rel: string;
    try { rel = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^([/\\])+/, ''); } catch { return next(); }
    const file = join(dir, rel);
    // contained in dir (a sibling such as assets/models-x must not pass a prefix check)
    const inside = relative(dir, file);
    if (!inside || inside.startsWith('..') || isAbsolute(inside)) return next();
    let st;
    try { st = statSync(file); } catch { res.statusCode = 404; return res.end(); }
    if (!st.isFile()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[extname(file).toLowerCase()] ?? 'application/octet-stream');
    res.setHeader('Content-Length', String(st.size));
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).pipe(res);
  };
  return {
    name: `render-files${mount}`,
    configureServer(server) { server.middlewares.use(mount, serve); },
    configurePreviewServer(server) { server.middlewares.use(mount, serve); },
  };
}

/**
 * The site's own address (src/site/origin.ts; SITE_ORIGIN in the environment overrides it for one build): written
 * into the pages' heads where they say %SITE_ORIGIN% (canonical, og:url), and handed to the app as __SITE_ORIGIN__.
 */
function siteOrigin(): Plugin {
  return {
    name: 'site-origin',
    config: () => ({ define: { __SITE_ORIGIN__: JSON.stringify(SITE_ORIGIN) } }),
    transformIndexHtml: (html) => html.replaceAll('%SITE_ORIGIN%', SITE_ORIGIN),
  };
}

export default defineConfig(({ mode }) => {
  // expose .env (LLM_PROVIDER, LLM_MODEL, API keys) to the server middleware only
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return {
    plugins: [react(), talkApi(), renderFiles('/models', resolve(__dirname, 'assets/models')), renderFiles('/plates', process.env.PLATES_DIR ?? resolve(__dirname, 'out/plates')), siteOrigin(), filmCopyI18n()],
    server: { port: 5178, strictPort: true, host: '127.0.0.1' },
    preview: { port: 5179, strictPort: true, host: '127.0.0.1' },
    build: {
      // the chunk map scripts/share-pages.ts reads to preload each page's own code from its head
      manifest: true,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          explore: resolve(__dirname, 'explore/index.html'),
          studio: resolve(__dirname, 'studio/index.html'),
        },
      },
    },
  };
});
