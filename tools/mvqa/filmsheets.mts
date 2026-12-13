// WHOLE-FILM SHEETS for a critic or a director: every second of a film in both aspects at probe size, drawn by the
// film's own renderer from a dev server, so a look at main's current state needs no release master.
//
//   npx tsx tools/mvqa/filmsheets.mts --base http://127.0.0.1:5619 --video life-3d,easy-3d | all
//       [--out out/review/sheets] [--step 1] [--aspect L,P] [--force] [--q '&flag=0']
//       [--ranges 'out/queue/ranges/{NN}-7428b769.txt'] [--slice 30] [--share 40]
//
// --ranges: only the film times inside that film's ranges file (lines `from-to` in seconds, `#` comments; {NN} is the
//   film's number). A film with no such file is drawn whole. Use it when a release on disk already shows the rest.
// --slice N: share the machine with other checks instead of giving way to all of them: draw N frames, close the
//   browser, wait a few seconds, take a new slot. Without it the pass is a long job that every short check passes.
//
// Writes, per film (NN = its number in the show):
//   <out>/NN/L/f_0012.5.jpg   960x540, the frame at film time 12.5 s     <out>/NN/P/f_0012.5.jpg   540x960
//   <out>/NN/L/sheet_0000.jpg 4x4 frames from 0.5 s on, 1600x900         <out>/NN/P/sheet_0000.jpg 8x2 frames, 1600x712
//   every sheet cell is stamped with its film time; <out>/NN/meta.json holds the duration; <out>/NN/DONE when complete.
//
// It is a long job (render/load.ts `bulk`): short checks go ahead of it, and it pauses while the machine is busy.
// It resumes: frames already on disk are kept (--force redraws them). A page that stops answering is reopened on a
// fresh browser at the frame it failed on; three failures in a row on one frame skip that film's aspect.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { SONGS } from '../../src/content/catalog.ts';
import { grab, launch, openRenderPage } from '../../render/browser.ts';
import { bulk } from '../../render/load.ts';

const argv = process.argv.slice(2);
const opt = (k: string, d = '') => (argv.indexOf(`--${k}`) >= 0 ? argv[argv.indexOf(`--${k}`) + 1] : d);
const root = join(import.meta.dirname, '..', '..');
const base = opt('base', 'http://127.0.0.1:5619');
const out = opt('out', join(root, 'out/review/sheets'));
const step = Number(opt('step', '1'));
const force = argv.includes('--force');
const extra = opt('q');
const want = opt('video', 'all');
const aspects = opt('aspect', 'L,P').split(',');
const rangesAt = opt('ranges');
const slice = Number(opt('slice', '0'));
// --share N: stay a long job, but hand the render slot back every N frames, so the other long jobs waiting for it
// (a builder's text gate, an audit) are never kept out for a whole aspect of a whole film
const share = Number(opt('share', '0'));
const every = slice || share;
if (!slice) bulk();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** the film's ranges, or null for the whole film */
function rangesOf(nn: string): [number, number][] | null {
  if (!rangesAt) return null;
  const file = rangesAt.replace('{NN}', nn);
  if (!existsSync(file)) return null;
  const out: [number, number][] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*$/.exec(line);
    if (m) out.push([Number(m[1]), Number(m[2])]);
  }
  return out.length ? out : null;
}

const ASPECT = {
  L: { w: 960, h: 540, cols: 4, rows: 4, cw: 400, ch: 225 },
  P: { w: 540, h: 960, cols: 8, rows: 2, cw: 200, ch: 356 },
} as const;

// the film is the Cinema video, the release's `score:` id; the entry's own `video:` can name an older 2D version (No. 03)
const films = SONGS.filter((s) => s.film?.score ?? s.video).map((s) => ({ nn: String(s.n).padStart(2, '0'), video: (s.film?.score ?? s.video) as string }));
const picked = want === 'all' ? films : want.split(',').map((v) => films.find((f) => f.video === v || f.nn === v) ?? { nn: '', video: v });
const unknown = picked.filter((p) => !p.nn);
if (unknown.length) {
  console.error(`unknown film: ${unknown.map((u) => u.video).join(', ')} (known: ${films.map((f) => `${f.nn} ${f.video}`).join(', ')})`);
  process.exit(2);
}

const name = (t: number) => `f_${t.toFixed(1).padStart(6, '0')}.jpg`;
const stamp = () => new Date().toISOString().slice(11, 19);
let browser = await launch();
const failed: string[] = [];

async function sheets(dir: string, a: keyof typeof ASPECT, times: number[]) {
  const A = ASPECT[a];
  const per = A.cols * A.rows;
  const page = await browser.newPage({ viewport: { width: A.cols * A.cw, height: A.rows * A.ch }, deviceScaleFactor: 1 });
  try {
    for (let i = 0; i < times.length; i += per) {
      const file = join(dir, `sheet_${String(Math.floor(times[i])).padStart(4, '0')}.jpg`);
      if (!force && existsSync(file)) continue;
      const cells = times
        .slice(i, i + per)
        .filter((t) => existsSync(join(dir, name(t))))
        .map((t) => `<div class="c"><img src="data:image/jpeg;base64,${readFileSync(join(dir, name(t))).toString('base64')}"><b>${t.toFixed(1)}</b></div>`);
      await page.setContent(
        `<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(${A.cols},${A.cw}px);grid-auto-rows:${A.ch}px}` +
          `.c{position:relative}img{width:${A.cw}px;height:${A.ch}px;display:block}` +
          `b{position:absolute;left:0;top:0;font:600 13px/1 Menlo,monospace;color:#fff;background:rgba(0,0,0,.72);padding:3px 5px}</style>${cells.join('')}`,
      );
      writeFileSync(file, await page.screenshot({ type: 'jpeg', quality: 88 }));
    }
  } finally {
    await page.close().catch(() => {});
  }
}

for (const film of picked) {
  const fdir = join(out, film.nn);
  mkdirSync(fdir, { recursive: true });
  const metaFile = join(fdir, 'meta.json');
  let duration = existsSync(metaFile) ? ((JSON.parse(readFileSync(metaFile, 'utf8')) as { duration?: number }).duration ?? 0) : 0;
  let whole = true;
  const ranges = rangesOf(film.nn);
  if (ranges) writeFileSync(join(fdir, 'RANGES.txt'), `only these film times are drawn here (seconds); the rest equals the release on disk\n${ranges.map((r) => `${r[0]}-${r[1]}`).join('\n')}\n`);
  for (const a of aspects as (keyof typeof ASPECT)[]) {
    const A = ASPECT[a];
    const dir = join(fdir, a);
    mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    let page: Page | undefined;
    let times: number[] = [];
    const list = () => {
      times = [];
      for (let t = step / 2; t < duration; t += step) if (!ranges || ranges.some((r) => t >= r[0] && t <= r[1])) times.push(Number(t.toFixed(3)));
    };
    if (duration) list();
    let i = 0;
    let fails = 0;
    let drawn = 0;
    for (;;) {
      let again = false;
      try {
        // (nothing to draw: don't open a page at all)
        if (duration && !force && times.every((t) => existsSync(join(dir, name(t))))) break;
        if (!page) {
          const opened = await openRenderPage(browser, base, film.video, A.w, A.h, extra);
          page = opened.page;
          if (!duration) {
            duration = opened.duration;
            writeFileSync(metaFile, JSON.stringify({ video: film.video, duration, step }));
          }
          list();
        }
        for (; i < times.length; i++) {
          const f = join(dir, name(times[i]));
          if (!force && existsSync(f)) continue;
          writeFileSync(f, await grab(page, times[i], 'image/jpeg', 0.9));
          drawn++;
          fails = 0;
          if (every && drawn % every === 0 && i + 1 < times.length) {
            i++;
            again = true;
            break;
          }
        }
        if (again) {
          // give the slot to whoever waits, then queue again like any other check
          await page.close().catch(() => {});
          page = undefined;
          await browser.close().catch(() => {});
          await sleep(share ? 12_000 : 6000);
          browser = await launch();
          continue;
        }
        break;
      } catch (e) {
        fails++;
        console.log(`${stamp()} ${film.nn} ${a}: frame ${times[i] ?? '(load)'} s: retry ${fails} after ${String(e).split('\n')[0]}`);
        await page?.close().catch(() => {});
        page = undefined;
        if (!browser.isConnected()) browser = await launch();
        if (fails >= 3) {
          failed.push(`${film.nn} ${a} at ${times[i] ?? 'load'} s`);
          whole = false;
          break;
        }
      }
    }
    await page?.close().catch(() => {});
    if (!browser.isConnected()) browser = await launch();
    if (times.length) await sheets(dir, a, times);
    console.log(`${stamp()} ${film.nn} ${film.video} ${a}: ${times.length} frames (${drawn} drawn) in ${Math.round((Date.now() - t0) / 1000)} s`);
    // give the render slot away between aspects: other long jobs (a builder's text gate, an audit) wait for it and
    // look every few seconds; holding one browser for every film kept them out for hours
    if (drawn) {
      await browser.close().catch(() => {});
      await sleep(12_000);
      browser = await launch();
    }
  }
  if (whole) writeFileSync(join(fdir, 'DONE'), `${new Date().toISOString()} ${film.video} ${duration.toFixed(2)} s, step ${step}\n`);
}
await browser.close();
if (failed.length) {
  console.log(`FAILED: ${failed.join('; ')}`);
  process.exit(1);
}
console.log(`${stamp()} done: ${picked.length} films -> ${out}`);
