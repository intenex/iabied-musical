/**
 * The songs' share cards: 1200x630 JPGs for link previews (public/og/<song-id>.jpg), each the song's picture-only
 * poster with its number, title and hook set on it in the site's type (Fraunces, Martian Mono) on the night palette,
 * the way the song's page opens. scripts/share-pages.ts points each song page's og:image and twitter:image at its card.
 *
 *   npx tsx scripts/og-cards.ts [--posters <dir>] [--only <id,id>] [--out public/og]
 *
 * --posters: a folder of picture-only posters, <song-id>.jpg at 1280x720 (the trailer build's previews, e.g.
 * out/trailer/site/r6/previews); a song missing there uses the live one on the films site (POSTERS below).
 * Typesetting runs in Playwright's Chrome for Testing (render/browser.ts), never the user's Chrome.
 * Words: the catalog (number, title, act, genre, hook) and copy/song-page.ts (the kicker), so a card always
 * matches its page. Re-run after a title, hook or poster changes, and commit the JPGs (about 100 KB each).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SONGS } from '../src/content/catalog.ts';
import { SONG_PAGE } from '../src/site/copy/song-page.ts';
import { SITE } from '../src/site/copy/site.ts';
import { hookLine } from '../src/site/kit/hook.ts';
import { launch } from '../render/browser.ts';

const ROOT = resolve(import.meta.dirname, '..');
const POSTERS = 'https://iabied-films.pages.dev/trailer/r12/previews';
const W = 1200, H = 630;
/** a poster that needs reframing for the card: how much to enlarge it (1 = cover the card exactly) and how far to
 * move it (CSS translate, after the zoom), so its subject clears the words on the left */
const FRAME: Record<string, { zoom?: number; shift?: string }> = {
  // the snow globe sits in the middle of a wide dark frame (and the r3 poster carries a small film label top left)
  'easy-call': { zoom: 1.18, shift: '13%, -1%' },
  // June, mid-argument, from the middle to the right
  'hopes-and-copes': { zoom: 1.46, shift: '15.6%, 4%' },
  // the title asks, Mr. Soberskeptic's red sign answers NO
  'could-a-superintelligence-do-that': { zoom: 1.06, shift: '-2.8%, 2.5%' },
};

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const posterDir = arg('--posters');
const only = arg('--only')?.split(',');
const outDir = resolve(ROOT, arg('--out') ?? 'public/og');
mkdirSync(outDir, { recursive: true });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** set as type: apostrophes curled (the catalog keeps plain ones) */
const typeset = (s: string) => s.replace(/(\w)'(\w)/g, '$1’$2').replace(/'/g, '’');

async function poster(id: string): Promise<Buffer> {
  const local = posterDir ? resolve(posterDir, `${id}.jpg`) : '';
  if (local && existsSync(local)) return readFileSync(local);
  const r = await fetch(`${POSTERS}/${id}.jpg`);
  if (!r.ok) throw new Error(`${id}: no poster (${r.status})`);
  console.log(`  ${id}: the live poster (none in ${posterDir ?? 'no --posters folder'})`);
  return Buffer.from(await r.arrayBuffer());
}

function card(song: (typeof SONGS)[number]): string {
  const f = FRAME[song.id] ?? {};
  const kicker = SONG_PAGE.kicker(song.n, SONG_PAGE.actShort[song.act], song.genre);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Fraunces; src: url(/fonts/Fraunces-normal.woff2) format('woff2'); font-weight: 100 900; }
@font-face { font-family: Fraunces; src: url(/fonts/Fraunces-italic.woff2) format('woff2'); font-weight: 100 900; font-style: italic; }
@font-face { font-family: 'Martian Mono'; src: url(/fonts/MartianMono-normal.woff2) format('woff2'); font-weight: 100 800; font-stretch: 75% 112.5%; }
* { box-sizing: border-box; margin: 0; }
html, body { width: ${W}px; height: ${H}px; background: #06080d; }
.card { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; color: #ece6d8; -webkit-font-smoothing: antialiased; }
.poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  transform: scale(${f.zoom ?? 1}) translate(${f.shift ?? '0, 0'}); filter: saturate(0.95); }
/* the song page's shade: the night rises from the foot and the left, where the words sit */
.shade { position: absolute; inset: 0;
  background:
    radial-gradient(34% 26% at 16% 6%, rgba(5, 7, 12, 0.62) 0%, rgba(5, 7, 12, 0) 100%),
    radial-gradient(70% 80% at 18% 88%, rgba(5, 7, 12, 0.82) 0%, rgba(5, 7, 12, 0.45) 55%, rgba(5, 7, 12, 0) 100%),
    linear-gradient(0deg, rgba(5, 7, 12, 0.95) 0%, rgba(5, 7, 12, 0.7) 30%, rgba(5, 7, 12, 0.18) 60%, rgba(5, 7, 12, 0.08) 78%, rgba(5, 7, 12, 0.55) 100%),
    linear-gradient(90deg, rgba(5, 7, 12, 0.55) 0%, rgba(5, 7, 12, 0) 62%); }
.grain { position: absolute; inset: 0; opacity: 0.07; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
/* the wordmark, as in the site's header */
.mark { position: absolute; left: 64px; top: 50px; display: flex; align-items: baseline; white-space: nowrap; }
.mark-t { font: 500 17px/1 Fraunces; letter-spacing: 0.17em; text-transform: uppercase; font-variation-settings: 'opsz' 14; }
.mark-s { font: italic 400 22px/1 Fraunces; color: rgba(236, 230, 216, 0.72); font-variation-settings: 'opsz' 24; }
.mark-s::before { content: ''; display: inline-block; width: 6px; height: 6px; margin: 0 15px 0 16px; border-radius: 50%; vertical-align: 0.22em;
  background: #ffb35c; box-shadow: 0 0 10px 2px rgba(255, 179, 92, 0.7); }
.words { position: absolute; left: 64px; right: 96px; bottom: 56px; }
.kicker { font: 400 17px/1.4 'Martian Mono'; letter-spacing: 0.2em; text-transform: uppercase; color: #ffb35c; text-shadow: 0 1px 12px rgba(0, 0, 0, 0.6); }
.title { margin-top: 18px; max-width: 980px; font: 400 var(--size, 128px)/0.93 Fraunces; letter-spacing: -0.022em; color: #faf8f2;
  font-variation-settings: 'opsz' 144, 'SOFT' 40; text-wrap: balance;
  text-shadow: 0 0 60px rgba(120, 160, 255, 0.18), 0 2px 40px rgba(0, 0, 0, 0.55); }
.hook { margin-top: 22px; max-width: 900px; font: italic 400 30px/1.3 Fraunces; color: #f3d3a6; text-wrap: balance; text-shadow: 0 1px 18px rgba(0, 0, 0, 0.7); }
</style></head><body><div class="card">
<img class="poster" src="/poster/${song.id}.jpg" alt="">
<div class="shade"></div><div class="grain"></div>
<p class="mark"><span class="mark-t">${esc(SITE.markTitle)}</span><span class="mark-s">${esc(SITE.markSub)}</span></p>
<div class="words">
  <p class="kicker">${esc(kicker)}</p>
  <h1 class="title">${esc(typeset(song.title))}</h1>
  <p class="hook">“${esc(typeset(hookLine(song.hook)))}”</p>
</div></div></body></html>`;
}

/** in the page: wait for the type and the poster, then fit the title in at most two lines, as large as fits (a
 * long title steps down), and keep the words clear of the wordmark */
const FIT = `(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
  const t = document.querySelector('.title');
  for (let size = 128; size >= 64; size -= 4) {
    t.style.setProperty('--size', size + 'px');
    const lh = parseFloat(getComputedStyle(t).lineHeight);
    if (t.scrollHeight <= lh * 2 + 4 && t.scrollWidth <= t.clientWidth + 1) break;
  }
  if (document.querySelector('.words').getBoundingClientRect().top < 110) document.querySelector('.hook').style.fontSize = '26px';
})()`;

const browser = await launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
let current = '';
const posters = new Map<string, Buffer>();
await page.route('http://og.local/**', async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/card.html') return route.fulfill({ contentType: 'text/html', body: current });
  if (path.startsWith('/fonts/')) return route.fulfill({ contentType: 'font/woff2', body: readFileSync(join(ROOT, 'public', path)) });
  const m = /^\/poster\/(.+)\.jpg$/.exec(path);
  if (m) return route.fulfill({ contentType: 'image/jpeg', body: posters.get(m[1])! });
  return route.fulfill({ status: 404, body: '' });
});

for (const song of SONGS) {
  if (only && !only.includes(song.id)) continue;
  posters.set(song.id, await poster(song.id));
  current = card(song);
  await page.goto('http://og.local/card.html', { waitUntil: 'load' });
  // (a string, not a function: tsx would wrap the function's inner helpers in a name shim the page doesn't have)
  await page.evaluate(FIT);
  const fontsOk = await page.evaluate(() => ['400 20px Fraunces', 'italic 400 20px Fraunces', '400 20px "Martian Mono"'].every((f) => document.fonts.check(f)));
  if (!fontsOk) throw new Error(`${song.id}: the site's fonts didn't load`);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: W, height: H } });
  writeFileSync(join(outDir, `${song.id}.jpg`), jpg);
  console.log(`${song.id}.jpg  ${Math.round(jpg.length / 1024)} KB`);
}
await browser.close();
