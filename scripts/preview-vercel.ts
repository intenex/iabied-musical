/**
 * Serve a built Vercel output (.vercel/output from scripts/build-vercel.sh) the way Vercel routes it, to check a
 * build before it's deployed: the routes in config.json in order (headers that continue, the filesystem with
 * directory index.html, then rewrites with $1, then the error phase for a miss), static files only (/api/* answers 501).
 *
 *   npx tsx scripts/preview-vercel.ts [--dir .vercel/output] [--port 5276]
 *   curl -s http://127.0.0.1:5276/song/ice-cream | grep og:     (that song's own share tags)
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { createGzip } from 'node:zlib';

const arg = (name: string, d: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : d; };
const dir = resolve(arg('--dir', '.vercel/output'));
const port = Number(arg('--port', '5276'));
const staticDir = join(dir, 'static');
type Has = { type: string; key?: string; value?: string };
type R = { src?: string; dest?: string; headers?: Record<string, string>; continue?: boolean; handle?: string; status?: number; has?: Has[] };
/** a route's conditions, as Vercel reads them: the host, or a query parameter (its value a regex for the whole value) */
const holds = (c: Has, host: string, query: URLSearchParams) => {
  const whole = (v: string | null | undefined) => c.value == null ? v != null : v != null && new RegExp(`^(?:${c.value})$`).test(v);
  if (c.type === 'host') return c.value === host;
  if (c.type === 'query') return whole(query.get(c.key ?? ''));
  return false;
};
const routes = (JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')) as { routes: R[] }).routes;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/vnd.microsoft.icon', '.woff2': 'font/woff2',
  '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8', '.vtt': 'text/vtt',
  '.xml': 'application/xml',
};
/** text compresses on the way out, as Vercel's edge does (so Lighthouse runs against this preview see real sizes) */
const COMPRESS = /^(text\/|application\/(json|xml)|image\/svg)/;

/** a static file for a path: the file itself, or a directory's index.html */
function file(path: string): string | null {
  let p: string;
  try { p = normalize(decodeURIComponent(path)); } catch { return null; }
  const f = join(staticDir, p);
  if (!f.startsWith(staticDir)) return null;
  if (existsSync(f) && statSync(f).isFile()) return f;
  const idx = join(f, 'index.html');
  return existsSync(idx) ? idx : null;
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://local');
  let path = url.pathname;
  const headers: Record<string, string> = {};
  let phase: 'before' | 'after' = 'before';
  let found: string | null = null;
  let status = 200;
  const errorAt = routes.findIndex((r) => r.handle === 'error');
  const main = errorAt < 0 ? routes : routes.slice(0, errorAt);
  for (const r of main) {
    if (r.handle === 'filesystem') {
      if (path.startsWith('/api/')) { res.writeHead(501).end('functions are not served by this preview'); return; }
      found = file(path);
      if (found) break;
      phase = 'after';
      continue;
    }
    if (!r.src) continue;
    // a route with conditions: one host (the old domain's redirect: try it with curl -H 'Host: <that host>'), or a
    // query parameter (a page in another language: ?lang=ja)
    if (r.has && !r.has.every((c) => holds(c, String(req.headers.host ?? ''), url.searchParams))) continue;
    const m = new RegExp(r.src).exec(path);
    if (!m) continue;
    if (r.status && r.status >= 300 && r.status < 400 && r.headers?.Location) {
      const to = r.headers.Location.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? '');
      res.writeHead(r.status, { location: to }).end();
      console.log(r.status, url.pathname, '->', to);
      return;
    }
    if (r.headers) Object.assign(headers, r.headers);
    if (r.dest) path = r.dest.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? '');
    // after the filesystem, a matching route ends the routing: its file, or a miss
    if (phase === 'after' && !r.continue) { found = file(path); break; }
  }
  // a miss: the error phase (a 404 page)
  if (!found && errorAt >= 0) {
    const r = routes.slice(errorAt + 1).find((x) => x.src && new RegExp(x.src).test(url.pathname));
    if (r?.dest) { found = file(r.dest); status = r.status ?? 404; }
  }
  if (!found) { res.writeHead(404, { 'content-type': 'text/plain' }).end('404'); console.log(404, url.pathname); return; }
  const type = TYPES[extname(found)] ?? 'application/octet-stream';
  const gzip = COMPRESS.test(type) && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''));
  res.writeHead(status, { 'content-type': type, ...(gzip ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}), ...headers });
  if (gzip) createReadStream(found).pipe(createGzip()).pipe(res);
  else createReadStream(found).pipe(res);
  console.log(status, url.pathname, '->', found.slice(staticDir.length));
}).listen(port, '127.0.0.1', () => console.log(`serving ${dir} as Vercel would, at http://127.0.0.1:${port}`));
