/**
 * Every page's own link preview. Crawlers (chat apps, feeds, search) read a page's HTML head and never run the
 * app, so each real path gets a copy of the built index.html whose share block (between <!-- share: --> and
 * <!-- /share --> in index.html) names that page: its title, description, canonical address and card.
 *   /song/<id>   the song's title, its idea in one line, and its share card (public/og/<id>.jpg, scripts/og-cards.ts)
 *   /show, /songs, /argument, /now, /credits   the page's title and description (copy/site.ts PAGES), the trailer's card
 * It also adds the routes that serve those heads (and the app) at every path the app answers, after the
 * filesystem: /song/<id>/…, /show/…, /songs/…, /argument/… (and /doubt, /map), /now/… (and /act), /credits; and for a path
 * nobody serves, the app with a 404 status (it opens on the homepage, or the songs index for an unknown song).
 *
 *   npx tsx scripts/share-pages.ts <vercel output dir>      (scripts/build-vercel.sh runs it on .vercel/output)
 *
 * SITE_ORIGIN (default https://iabied-musical.vercel.app) makes the absolute addresses previews need.
 * Words: copy/site.ts (SHARE, PAGES, songShare) and the songs' notes, the same the app shows in the tab.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SONGS } from '../src/content/catalog.ts';
import { PAGES, pageTitle, SHARE, SITE, songShare } from '../src/site/copy/site.ts';
import type { SongNote } from '../src/site/copy/songs/types.ts';

const ROOT = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? '.vercel/output');
const ORIGIN = (process.env.SITE_ORIGIN ?? 'https://iabied-musical.vercel.app').replace(/\/$/, '');
const staticDir = join(out, 'static');
const index = readFileSync(join(staticDir, 'index.html'), 'utf8');

const BLOCK = /<!-- share:[\s\S]*?<!-- \/share -->/;
if (!BLOCK.test(index)) throw new Error('index.html has no <!-- share: --> … <!-- /share --> block');
/** the homepage's card (the trailer's), for the pages that don't have their own */
const siteImage = /<meta property="og:image" content="([^"]+)"/.exec(index)?.[1];
if (!siteImage) throw new Error('index.html has no og:image');

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
type Head = { title: string; description: string; path: string; image: string; imageAlt: string };

function block(h: Head): string {
  const url = ORIGIN + h.path;
  return [
    `<!-- share: written by scripts/share-pages.ts for ${h.path} -->`,
    `<title>${attr(h.title)}</title>`,
    `<meta name="description" content="${attr(h.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:site_name" content="${attr(SITE.short)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${attr(h.title)}" />`,
    `<meta property="og:description" content="${attr(h.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${h.image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${attr(h.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${attr(h.title)}" />`,
    `<meta name="twitter:description" content="${attr(h.description)}" />`,
    `<meta name="twitter:image" content="${h.image}" />`,
    `<meta name="twitter:image:alt" content="${attr(h.imageAlt)}" />`,
    `<!-- /share -->`,
  ].join('\n');
}

function write(dir: string, h: Head) {
  mkdirSync(join(staticDir, dir), { recursive: true });
  writeFileSync(join(staticDir, dir, 'index.html'), index.replace(BLOCK, block(h)));
}

// the four doors
const MAIN = { show: PAGES.show, songs: PAGES.songs, argument: PAGES.argument, now: PAGES.now, credits: PAGES.credits } as const;
for (const [dir, p] of Object.entries(MAIN)) {
  write(dir, { title: pageTitle(p.title), description: p.description, path: `/${dir}`, image: siteImage, imageAlt: SHARE.siteCardAlt });
}

// every song
const ids: string[] = [];
for (const song of SONGS) {
  if (!existsSync(join(ROOT, 'public/og', `${song.id}.jpg`))) throw new Error(`${song.id}: no share card in public/og (run scripts/og-cards.ts)`);
  const notePath = join(ROOT, 'src/site/copy/songs', `${song.id}.ts`);
  const note = existsSync(notePath) ? ((await import(notePath)) as { default: SongNote }).default : null;
  const meta = songShare(song, note?.idea, SONGS.length);
  write(`song/${song.id}`, { ...meta, path: `/song/${song.id}`, image: `${ORIGIN}/og/${song.id}.jpg`, imageAlt: SHARE.songCardAlt(song.title) });
  ids.push(song.id);
}

// the routes: after the filesystem (real files and these heads win), every path the app answers gets its page's head
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const routes = [
  { src: `^/song/(${ids.map(esc).join('|')})(?:/.*)?$`, dest: '/song/$1/index.html' },
  { src: '^/show(?:/.*)?$', dest: '/show/index.html' },
  { src: '^/songs(?:/.*)?$', dest: '/songs/index.html' },
  { src: '^/(?:argument|doubt|map)(?:/.*)?$', dest: '/argument/index.html' },
  { src: '^/(?:now|act)(?:/.*)?$', dest: '/now/index.html' },
  { src: '^/credits(?:/.*)?$', dest: '/credits/index.html' },
];
// a path nobody serves (an unknown song too): still a 404 for crawlers, but the visitor gets the musical, which
// opens its homepage (or, for /song/<unknown>, the songs index)
const missing = [{ handle: 'error' }, { status: 404, src: '^(?!/api/).*$', dest: '/index.html' }];
const configPath = join(out, 'config.json');
const config = JSON.parse(readFileSync(configPath, 'utf8')) as { routes: Record<string, unknown>[] };
const at = config.routes.findIndex((r) => r.handle === 'filesystem');
if (at < 0) throw new Error('config.json has no { handle: filesystem } route');
const mine = (r: Record<string, unknown>) => routes.some((x) => x.src === r.src) || r.handle === 'error' || missing.some((x) => x.src && x.src === r.src);
config.routes = [...config.routes.slice(0, at + 1), ...routes, ...config.routes.slice(at + 1).filter((r) => !mine(r)), ...missing];
writeFileSync(configPath, JSON.stringify(config, null, 1) + '\n');

console.log(`share heads: ${Object.keys(MAIN).length} pages and ${ids.length} songs, at ${ORIGIN}`);
