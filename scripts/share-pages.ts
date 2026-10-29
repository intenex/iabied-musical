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
 * Every page also gets the same head in each of the site's other languages (src/i18n/langs.ts: Japanese, Simplified
 * Chinese), in that language's words (src/site/copy/lang/<id>/), served for ?lang=<id> (which the app reads too):
 * <html lang>, title, description, card text, og:locale, its own canonical, and its language's words preloaded.
 * Every head names all its languages (hreflang), the plain address being English and the default (x-default: it
 * adapts to a visitor's own language). Structured data stays on the English heads.
 * It writes /robots.txt and /sitemap.xml (every page above with its languages, and Backstage at /explore/), and adds
 * the routes that serve those heads (and the app) at every path the app answers, after the filesystem: /song/<id>/…,
 * /show/…, /songs/…, /argument/… (and /doubt, /map), /now/… (and /act), /credits (and before it, the ?lang= ones);
 * and for a path nobody serves, the app with a 404 status (it opens on the homepage, or the songs index for an
 * unknown song).
 *
 *   npx tsx scripts/share-pages.ts <vercel output dir>      (scripts/build-vercel.sh runs it on .vercel/output)
 *
 * The site's address comes from src/site/origin.ts (SITE_ORIGIN in the environment overrides it for one build).
 * Words: copy/site.ts (SITE, SHARE, PAGES, songShare) and the songs' notes, the same the app shows in the tab.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SONGS, type Song } from '../src/content/catalog.ts';
import { LANGS } from '../src/i18n/langs.ts';
import { applyCopy } from '../src/site/copy/registry.ts';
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
/** a lazy page's own code (App.tsx loads it when the page opens), or a language's words (copy/i18n.ts): each chunk
 * and everything it imports, and its CSS (fetched, not applied: Vite's loader applies it with the page), less what
 * index.html already loads */
function pageCode(...entries: string[]): string[] {
  for (const entry of entries) if (!manifest[entry]) throw new Error(`${entry} is not in the build's manifest (did it stop loading on demand?)`);
  const js: string[] = [], css: string[] = [], seen = new Set<string>();
  const walk = (key: string) => {
    if (seen.has(key) || !manifest[key]) return;
    seen.add(key);
    js.push(manifest[key].file);
    css.push(...(manifest[key].css ?? []));
    (manifest[key].imports ?? []).forEach(walk);
  };
  entries.forEach(walk);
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

// ---- the site's languages: English at the plain address, each other one at ?lang=<id>
const LANG_IDS = LANGS.map((l) => l.id);
const OTHER_LANGS = LANG_IDS.filter((l) => l !== 'en');
const OG_LOCALE: Record<string, string> = { en: 'en_US', ja: 'ja_JP', 'zh-Hans': 'zh_CN' };
const langUrl = (path: string, lang: string) => url(path) + (lang === 'en' ? '' : `?lang=${lang}`);
/** a page's every language, for its head (hreflang); the plain address is also the default (it adapts) */
const alternates = (path: string) => [
  ...LANG_IDS.map((l) => `<link rel="alternate" hreflang="${l}" href="${langUrl(path, l)}" />`),
  `<link rel="alternate" hreflang="x-default" href="${url(path)}" />`,
];
/** the card's locale, and the others it comes in */
const locales = (lang: string) => [
  `<meta property="og:locale" content="${OG_LOCALE[lang] ?? lang}" />`,
  ...LANG_IDS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l] ?? l}" />`),
];
/** a language's translation files (src/site/copy/lang/<id>/*.ts), as copy/i18n.ts loads them in the app */
async function packOf(lang: string): Promise<Record<string, Record<string, unknown>>> {
  const dir = join(ROOT, 'src/site/copy/lang', lang);
  const files: Record<string, Record<string, unknown>> = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    files[f.slice(0, -3)] = ((await import(join(dir, f))) as { default: Record<string, unknown> }).default;
  }
  return files;
}
/** a language's words as chunks (the app waits for them before its first paint): fetched from its heads */
const langCode = (lang: string) => pageCode(...Object.keys(manifest).filter((k) => k.startsWith(`src/site/copy/lang/${lang}/`)));
/** the template in a language: <html lang> */
const inLang = (html: string, lang: string) => (lang === 'en' ? html : html.replace(/<html lang="[^"]*">/, `<html lang="${lang}">`));

function block(h: Head, lang = 'en', ld?: Json[]): string {
  const u = langUrl(h.path, lang);
  return [
    `<!-- share: written by scripts/share-pages.ts for ${h.path}${lang === 'en' ? '' : ` (${lang})`} -->`,
    `<title>${attr(h.title)}</title>`,
    `<meta name="description" content="${attr(h.description)}" />`,
    `<link rel="canonical" href="${u}" />`,
    ...alternates(h.path),
    `<meta property="og:site_name" content="${attr(SITE.short)}" />`,
    `<meta property="og:type" content="website" />`,
    ...locales(lang),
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

/** a page's head: <dir>/index.html, or index.<lang>.html for another language */
function write(dir: string, html: string, lang = 'en') {
  mkdirSync(join(staticDir, dir), { recursive: true });
  writeFileSync(join(staticDir, dir, lang === 'en' ? 'index.html' : `index.${lang}.html`), html);
}

// the four doors and the credits (the Show also describes the musical)
const MAIN = { show: PAGES.show, songs: PAGES.songs, argument: PAGES.argument, now: PAGES.now, credits: PAGES.credits } as const;
const CODE: Record<keyof typeof MAIN, string> = {
  show: 'src/site/Show.tsx', songs: 'src/site/songs/SongsPage.tsx', argument: 'src/site/argument/ArgumentPage.tsx', now: 'src/site/now/NowPage.tsx',
  credits: 'src/site/credits/CreditsPage.tsx',
};
const notes = new Map<string, SongNote | null>();
for (const song of SONGS) {
  if (!existsSync(join(ROOT, 'public/og', `${song.id}.jpg`))) throw new Error(`${song.id}: no share card in public/og (run scripts/og-cards.ts)`);
  const notePath = join(ROOT, 'src/site/copy/songs', `${song.id}.ts`);
  notes.set(song.id, existsSync(notePath) ? ((await import(notePath)) as { default: SongNote }).default : null);
}
const ids = SONGS.map((s) => s.id);
let videos = 0;
const LD = /<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g;

/** every page's head in one language (the copy tables already in it: applyCopy) */
function writeHeads(lang: string) {
  const extra = lang === 'en' ? [] : langCode(lang);
  const page = inLang(index, lang);
  for (const [dir, p] of Object.entries(MAIN) as [keyof typeof MAIN, (typeof MAIN)[keyof typeof MAIN]][]) {
    const h: Head = { title: pageTitle(p.title), description: p.description, path: `/${dir}`, image: siteImage!, imageAlt: SHARE.siteCardAlt };
    write(dir, withPreloads(page.replace(BLOCK, block(h, lang, dir === 'show' && lang === 'en' ? [musical] : undefined)), [...extra, ...pageCode(CODE[dir])]), lang);
  }
  for (const song of SONGS) {
    // the programme notes are English: another language leads with the song's logline, in its words
    const meta = songShare(song, lang === 'en' ? notes.get(song.id)?.idea : undefined, SONGS.length);
    const image = url(`/og/${song.id}.jpg`);
    const ld = lang === 'en' ? songGraph(song, meta, image) : undefined;
    if (ld?.some((n) => n['@type'] === 'VideoObject')) videos++;
    const html = page.replace(BLOCK, block({ ...meta, path: songPath(song), image, imageAlt: SHARE.songCardAlt(song.title) }, lang, ld));
    write(`song/${song.id}`, withPreloads(html, [...songStill(song.id), ...extra, ...pageCode('src/site/song/SongPage.tsx')]), lang);
  }
  // the homepage: in English it keeps the template's own words and card (index.html), and gains its languages and
  // the site's structured data (anything an earlier run of this script added is replaced, so a second run is harmless)
  if (lang === 'en') {
    const ALT = /<link rel="alternate" hreflang[^>]*>\n?|<meta property="og:locale[^>]*>\n?/g;
    const home = index.replace(BLOCK, (b) => b.replace(LD, '').replace(ALT, '')
      .replace(/(<link rel="canonical"[^>]*>)/, `$1\n${alternates('/').join('\n')}`)
      .replace(/(<meta property="og:type"[^>]*>)/, `$1\n${locales('en').join('\n')}`)
      .replace('<!-- /share -->', `${jsonLd([website, musical])}\n<!-- /share -->`));
    writeFileSync(join(staticDir, 'index.html'), home);
  } else {
    const h: Head = { title: PAGES.home.title, description: PAGES.home.description, path: '/', image: siteImage!, imageAlt: SHARE.siteCardAlt };
    write('', withPreloads(page.replace(BLOCK, block(h, lang)), extra), lang);
  }
}
writeHeads('en');
for (const lang of OTHER_LANGS) {
  applyCopy(lang, await packOf(lang));
  writeHeads(lang);
}
applyCopy('en', {});

// what search engines may read, and every page they should list (canonical addresses only: a page's parts, such as
// /argument/unplug or /show/<scene>, share their page's address)
// (each page in each of its languages, each naming all of them; Backstage is English only)
const pages = ['/', '/show', '/songs', ...SONGS.map(songPath), '/argument', '/now', '/credits'];
const xhtml = (p: string) => [...LANG_IDS.map((l) => [l, langUrl(p, l)]), ['x-default', url(p)]]
  .map(([l, u]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${u}" />`);
const listed = [...pages.flatMap((p) => LANG_IDS.map((l) => ({ loc: langUrl(p, l), alt: xhtml(p) }))), { loc: url('/explore/'), alt: [] as string[] }];
writeFileSync(join(staticDir, 'sitemap.xml'), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...listed.map(({ loc, alt }) => (alt.length ? [`  <url><loc>${attr(loc)}</loc>`, ...alt, '  </url>'].join('\n') : `  <url><loc>${attr(loc)}</loc></url>`)),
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
// each page in another language, for ?lang=<id> (ja, ja-JP; zh, zh-Hans, zh-TW: the app reads them the same way,
// src/i18n/langs.ts matchLang), before the filesystem, which would answer the plain page first
const DIRS: [string, string][] = [
  ['^/$', ''], [`^/song/(${ids.map(esc).join('|')})(?:/.*)?$`, 'song/$1'], ['^/show(?:/.*)?$', 'show'], ['^/songs(?:/.*)?$', 'songs'],
  ['^/(?:argument|doubt|map)(?:/.*)?$', 'argument'], ['^/(?:now|act)(?:/.*)?$', 'now'], ['^/credits(?:/.*)?$', 'credits'],
];
const langRoutes = OTHER_LANGS.flatMap((lang) => DIRS.map(([src, dir]) => ({
  src, has: [{ type: 'query', key: 'lang', value: `${lang.split('-')[0]}(?:[-_].*)?` }], dest: `/${dir ? dir + '/' : ''}index.${lang}.html`,
})));
const mine = (r: Record<string, unknown>) =>
  routes.some((x) => x.src === r.src) || r.handle === 'error' || missing.some((x) => x.src && x.src === r.src) || Array.isArray(r.has);
const before = config.routes.slice(0, at).filter((r) => !mine(r));
const after = config.routes.slice(at + 1).filter((r) => !mine(r));
config.routes = [...moved, ...before, ...langRoutes, config.routes[at], ...routes, ...after, ...missing];
if (moved.length) console.log(`redirects to ${ORIGIN}: ${moved.map((m) => m.has[0].value).join(', ')}`);
writeFileSync(configPath, JSON.stringify(config, null, 1) + '\n');

console.log(`share heads: home, ${Object.keys(MAIN).length} pages and ${ids.length} songs in ${LANG_IDS.join(', ')} (${videos} with a VideoObject), sitemap of ${listed.length} addresses, at ${ORIGIN}`);
