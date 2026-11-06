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
 * real 3D models (docs/models.md): serve assets/models/ at /models/ on the
 * dev and preview servers only. Nothing is copied into a build, so no model
 * file (some are paid, licensed for use, not redistribution) ever ships to
 * the public site. Release renders use `vite preview`, which serves them.
 */
function modelsDir(): Plugin {
  const dir = resolve(__dirname, 'assets/models');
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
    name: 'models-dir',
    configureServer(server) { server.middlewares.use('/models', serve); },
    configurePreviewServer(server) { server.middlewares.use('/models', serve); },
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
    plugins: [react(), talkApi(), modelsDir(), siteOrigin(), filmCopyI18n()],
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
