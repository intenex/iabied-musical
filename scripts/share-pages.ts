/**
 * Every page's own head, and what search engines read. Crawlers (chat apps, feeds, search) read a page's HTML head
 * and never run the app, so each real path gets a copy of the built index.html whose share block (between
 * <!-- share: --> and <!-- /share --> in index.html) names that page: its title, description, canonical address and
 * card, plus structured data (JSON-LD) where it helps:
 *   /            (the template's own block) + the site and the musical (WebSite, CreativeWork with its 19 songs)
 *   /song/<id>   the song's title, its idea in one line, its share card (public/og/<id>.jpg, scripts/og-cards.ts),
 *                and the song and its film (MusicComposition, VideoObject) with a breadcrumb (Songs › the song)
 *   /show        the page's title and description (copy/site.ts PAGES), the trailer's card, and the musical
 *   /songs, /argument, /now, /credits   the page's title and description, the trailer's card
 * It writes /robots.txt and /sitemap.xml (every page above, and Backstage at /explore/), and adds the routes that
 * serve those heads (and the app) at every path the app answers, after the filesystem: /song/<id>/…, /show/…,
 * /songs/…, /argument/… (and /doubt, /map), /now/… (and /act), /credits; and for a path nobody serves, the app with a 404
 * status (it opens on the homepage, or the songs index for an unknown song).
 *
 *   npx tsx scripts/share-pages.ts <vercel output dir>      (scripts/build-vercel.sh runs it on .vercel/output)
 *
 * The site's address comes from src/site/origin.ts (SITE_ORIGIN in the environment overrides it for one build).
 * Words: copy/site.ts (SITE, SHARE, PAGES, songShare) and the songs' notes, the same the app shows in the tab.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SONGS, type Song } from '../src/content/catalog.ts';
import { preview } from '../src/site/home/media.ts';
import { songSeconds } from '../src/site/home/programme.ts';
import { PAGES, pageTitle, SHARE, SITE, songShare } from '../src/site/copy/site.ts';
import type { SongNote } from '../src/site/copy/songs/types.ts';
import { FORMER_ORIGINS, SITE_ORIGIN as ORIGIN } from '../src/site/origin.ts';

const ROOT = resolve(import.meta.dirname, '..');
const out = resolve(process.argv[2] ?? '.vercel/output');
const staticDir = join(out, 'static');
/** the built homepage, the template for every page (less any preloads an earlier run of this script added) */
const PRELOADS = /<!-- preloads: scripts\/share-pages\.ts -->[\s\S]*?(?=<\/head>)/;
const index = readFileSync(join(staticDir, 'index.html'), 'utf8').replace(PRELOADS, '');

const BLOCK = /<!-- share:[\s\S]*?<!-- \/share -->/;
if (!BLOCK.test(index)) throw new Error('index.html has no <!-- share: --> … <!-- /share --> block');
/** the homepage's card (the trailer's), for the pages that don't have their own */
const siteImage = /<meta property="og:image" content="([^"]+)"/.exec(index)?.[1];
if (!siteImage) throw new Error('index.html has no og:image');
if (index.includes('%SITE_ORIGIN%')) throw new Error('index.html still says %SITE_ORIGIN% (vite.config.ts writes it at build)');

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
type Head = { title: string; description: string; path: string; image: string; imageAlt: string };

// ---- structured data (schema.org JSON-LD)
type Json = Record<string, unknown>;
/** a <script type="application/ld+json">, safe inside HTML (no "</script>" can close it early) */
const jsonLd = (graph: Json[]) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
const url = (path: string) => ORIGIN + path;
const songPath = (s: Song) => `/song/${s.id}`;
/** the musical itself, as every page refers to it */
const MUSICAL_ID = url('/#musical');
const musicalRef: Json = { '@type': 'CreativeWork', '@id': MUSICAL_ID, name: SITE.name, url: url('/') };
const musical: Json = {
  ...musicalRef,
  alternateName: SITE.short,
  genre: 'Musical',
  description: PAGES.home.description,
  image: siteImage,
  inLanguage: 'en',
  isAccessibleForFree: true,
  isBasedOn: { '@type': 'Book', name: SITE.book },
  hasPart: SONGS.map((s) => ({ '@type': 'MusicComposition', '@id': url(songPath(s)) + '#song', name: s.title, url: url(songPath(s)), position: s.n })),
};
const website: Json = { '@type': 'WebSite', '@id': url('/#website'), name: SITE.short, alternateName: SITE.name, url: url('/'), inLanguage: 'en' };

/** when a song's film first went up (the first commit that gave it a film), for its VideoObject; null without git */
function firstFilmDate(id: string): string | null {
  try {
    const log = execFileSync('git', ['log', '--format=%cs', '-G', `(pages\\.dev/${id}/|/films/${id}-)`, '--', 'src/content/catalog.ts'], { cwd: ROOT, encoding: 'utf8' });
    return log.trim().split('\n').filter(Boolean).at(-1) ?? null;
  } catch {
    return null;
  }
}
const isoDuration = (sec: number) => `PT${Math.floor(sec / 60)}M${sec % 60}S`;

function songGraph(s: Song, meta: { title: string; description: string }, image: string): Json[] {
  const page = url(songPath(s));
  const graph: Json[] = [
    {
      '@type': 'MusicComposition', '@id': page + '#song', name: s.title, url: page, description: meta.description,
      genre: s.genre, inLanguage: 'en', position: s.n, isPartOf: musicalRef, image,
      ...(s.film ? { video: { '@id': page + '#film' } } : {}),
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: PAGES.songs.title, item: url('/songs') },
        { '@type': 'ListItem', position: 2, name: s.title, item: page },
      ],
    },
  ];
  const uploaded = s.film ? firstFilmDate(s.id) : null;
  if (s.film && uploaded) {
    const sec = songSeconds(s.id);
    graph.push({
      '@type': 'VideoObject', '@id': page + '#film', name: meta.title, description: meta.description, thumbnailUrl: [image],
      uploadDate: uploaded, ...(sec ? { duration: isoDuration(sec) } : {}), contentUrl: new URL(s.film.landscape, url('/')).href, inLanguage: 'en',
      isPartOf: musicalRef, url: page,
    });
  }
  return graph;
}

// ---- each page's first needs, fetched from its head: the app finds them only after its code has run, so without
// these a page waits for main.js, then its own chunk, then its picture, one after another
type Chunk = { file: string; imports?: string[]; css?: string[] };
// Vite's chunk map (vite.config.ts build.manifest) is for this script only: it moves out of the deploy altogether,
// next to the output folder (.vercel/vite-manifest.json), where a second run on the same output finds it
const manifestPath = join(staticDir, '.vite/manifest.json');
const keptManifest = join(out, '..', 'vite-manifest.json');
if (existsSync(manifestPath)) {
  writeFileSync(keptManifest, readFileSync(manifestPath));
  rmSync(join(staticDir, '.vite'), { recursive: true, force: true });
}
if (!existsSync(keptManifest)) throw new Error('the build has no .vite/manifest.json (vite.config.ts build.manifest)');
const manifest = JSON.parse(readFileSync(keptManifest, 'utf8')) as Record<string, Chunk>;
/** a lazy page's own code (App.tsx loads it when the page opens): its chunk and everything it imports, and its CSS
 * (fetched, not applied: Vite's loader applies it with the page), less what index.html already loads */
function pageCode(entry: string): string[] {
  if (!manifest[entry]) throw new Error(`${entry} is not in the build's manifest (did App.tsx stop loading it lazily?)`);
  const js: string[] = [], css: string[] = [], seen = new Set<string>();
  const walk = (key: string) => {
    if (seen.has(key) || !manifest[key]) return;
    seen.add(key);
    js.push(manifest[key].file);
    css.push(...(manifest[key].css ?? []));
    (manifest[key].imports ?? []).forEach(walk);
  };
  walk(entry);
  for (const f of [...js, ...css]) if (!existsSync(join(staticDir, f))) throw new Error(`${f} (from the manifest) is not in the build`);
  const fresh = (f: string) => !index.includes(`/${f}"`);
  return [
    ...[...new Set(js)].filter(fresh).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`),
    ...[...new Set(css)].filter(fresh).map((f) => `<link rel="preload" as="style" crossorigin href="/${f}" />`),
  ];
}
/** a song page's largest picture, its poster on the stage (the page's LCP), fetched alongside its code. (The hero
 * film's still on / and /show is not preloaded: it fills the screen, which Chrome counts as a background, so the
 * page's largest paint is its type, and a 250 KB still fetched from the head slowed that by 1.4 s on a slow phone
 * (Lighthouse, 2026-10-30). It's the first picture the page asks for once it renders: the tiles wait until they
 * come near, and the stream until the page has settled.) */
const songStill = (id: string) => [`<link rel="preload" as="image" fetchpriority="high" href="${preview(id, true).poster}" />`];
/** the page's head with its preloads, just before </head> */
const withPreloads = (html: string, links: string[]) =>
  links.length ? html.replace('</head>', `<!-- preloads: scripts/share-pages.ts -->\n${links.join('\n')}\n</head>`) : html;

function block(h: Head, ld?: Json[]): string {
  const u = url(h.path);
  return [
    `<!-- share: written by scripts/share-pages.ts for ${h.path} -->`,
    `<title>${attr(h.title)}</title>`,
    `<meta name="description" content="${attr(h.description)}" />`,
    `<link rel="canonical" href="${u}" />`,
    `<meta property="og:site_name" content="${attr(SITE.short)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${attr(h.title)}" />`,
    `<meta property="og:description" content="${attr(h.description)}" />`,
    `<meta property="og:url" content="${u}" />`,
    `<meta property="og:image" content="${h.image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${attr(h.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${attr(h.title)}" />`,
    `<meta name="twitter:description" content="${attr(h.description)}" />`,
    `<meta name="twitter:image" content="${h.image}" />`,
    `<meta name="twitter:image:alt" content="${attr(h.imageAlt)}" />`,
    ...(ld ? [jsonLd(ld)] : []),
    `<!-- /share -->`,
  ].join('\n');
}

function write(dir: string, html: string) {
  mkdirSync(join(staticDir, dir), { recursive: true });
  writeFileSync(join(staticDir, dir, 'index.html'), html);
}

// the four doors and the credits (the Show also describes the musical)
const MAIN = { show: PAGES.show, songs: PAGES.songs, argument: PAGES.argument, now: PAGES.now, credits: PAGES.credits } as const;
const CODE: Record<keyof typeof MAIN, string> = {
  show: 'src/site/Show.tsx', songs: 'src/site/songs/SongsPage.tsx', argument: 'src/site/argument/ArgumentPage.tsx', now: 'src/site/now/NowPage.tsx',
  credits: 'src/site/credits/CreditsPage.tsx',
};
for (const [dir, p] of Object.entries(MAIN) as [keyof typeof MAIN, (typeof MAIN)[keyof typeof MAIN]][]) {
  const h: Head = { title: pageTitle(p.title), description: p.description, path: `/${dir}`, image: siteImage, imageAlt: SHARE.siteCardAlt };
  const links = pageCode(CODE[dir]);
  write(dir, withPreloads(index.replace(BLOCK, block(h, dir === 'show' ? [musical] : undefined)), links));
}

// every song
const ids: string[] = [];
let videos = 0;
for (const song of SONGS) {
  if (!existsSync(join(ROOT, 'public/og', `${song.id}.jpg`))) throw new Error(`${song.id}: no share card in public/og (run scripts/og-cards.ts)`);
  const notePath = join(ROOT, 'src/site/copy/songs', `${song.id}.ts`);
  const note = existsSync(notePath) ? ((await import(notePath)) as { default: SongNote }).default : null;
  const meta = songShare(song, note?.idea, SONGS.length);
  const image = url(`/og/${song.id}.jpg`);
  const ld = songGraph(song, meta, image);
  if (ld.some((n) => n['@type'] === 'VideoObject')) videos++;
  const html = index.replace(BLOCK, block({ ...meta, path: songPath(song), image, imageAlt: SHARE.songCardAlt(song.title) }, ld));
  write(`song/${song.id}`, withPreloads(html, [...songStill(song.id), ...pageCode('src/site/song/SongPage.tsx')]));
  ids.push(song.id);
}

// the homepage keeps the template's own words and card (index.html), and gains the site's structured data
// (a JSON-LD already there from an earlier run is replaced, so running this twice on one output is harmless)
const LD = /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g;
const home = index.replace(BLOCK, (b) => b.replace(LD, '').replace('<!-- /share -->', `${jsonLd([website, musical])}\n<!-- /share -->`));
writeFileSync(join(staticDir, 'index.html'), home);

// what search engines may read, and every page they should list (canonical addresses only: a page's parts, such as
// /argument/unplug or /show/<scene>, share their page's address)
const listed = ['/', '/show', '/songs', ...SONGS.map(songPath), '/argument', '/now', '/explore/', '/credits'];
writeFileSync(join(staticDir, 'sitemap.xml'), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...listed.map((p) => `  <url><loc>${url(p)}</loc></url>`),
  '</urlset>',
  '',
].join('\n'));
writeFileSync(join(staticDir, 'robots.txt'), [
  `# ${SITE.name}`,
  'User-agent: *',
  'Disallow: /api/',
  // the films' renderer (a tool, not a page)
  'Disallow: /studio/',
  '',
  `Sitemap: ${url('/sitemap.xml')}`,
  '',
].join('\n'));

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
// the site's former addresses (src/site/origin.ts FORMER_ORIGINS), once it has moved: every path, before anything
// else, to the same path on the new origin (a permanent redirect, so search engines move their listings too)
const host = new URL(ORIGIN).host;
const moved = FORMER_ORIGINS.map((o) => new URL(o).host).filter((h) => h !== host)
  .map((h) => ({ src: '^/(.*)$', has: [{ type: 'host', value: h }], status: 308, headers: { Location: `${ORIGIN}/$1` } }));
const mine = (r: Record<string, unknown>) =>
  routes.some((x) => x.src === r.src) || r.handle === 'error' || missing.some((x) => x.src && x.src === r.src) || Array.isArray(r.has);
const before = config.routes.slice(0, at + 1).filter((r) => !mine(r));
const after = config.routes.slice(at + 1).filter((r) => !mine(r));
config.routes = [...moved, ...before, ...routes, ...after, ...missing];
if (moved.length) console.log(`redirects to ${ORIGIN}: ${moved.map((m) => m.has[0].value).join(', ')}`);
writeFileSync(configPath, JSON.stringify(config, null, 1) + '\n');

console.log(`share heads: ${Object.keys(MAIN).length} pages and ${ids.length} songs (${videos} with a VideoObject), sitemap of ${listed.length} pages, at ${ORIGIN}`);
