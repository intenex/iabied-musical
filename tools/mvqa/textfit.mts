// TEXT FIT: does every read-along lyric sit centred on its ground (plate, slip, scroll, ribbon, card, tape, scrim),
// with even margins and no ink across the ground's edge? In every film, both aspects, and in the site's live
// ja / zh-Hans / en lyrics over the clean cuts.
//
//   films (each lyric line drawn at the middle of its sung words, at full size, through the film's own renderer):
//     npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:5380 [--video gold-3d,easy-3d | all] [--aspect landscape,portrait]
//       [--out out/textfit/films.json] [--tol 1] [--clear 2]
//   the site's live lyrics (src/i18n/overlay.ts, the code the song pages run, with the languages' real web fonts), at
//   three screen sizes (a 960x540 frame at 2x = the film's own size, a phone, a 4K screen):
//     npx tsx tools/mvqa/textfit.mts --base http://127.0.0.1:5380 --live ja,zh-Hans,en [--song lead-into-gold,...]
//   contact sheets of the worst lines (full-quality frames, cropped round the ground), from a results file:
//     npx tsx tools/mvqa/textfit.mts --base ... --sheet out/textfit/films.json [--worst 6] [--times-from other.json] --out <dir>
//
// How it measures (no guessing): the page sets window.__lyricFit = [] and the kit records, for every lyric call it
// draws (src/cinema/kit/lyricfit.ts), the ground as drawn (its edge, the edge ink must stay inside, the box the
// text is centred in) and every row as drawn (baseline, glyph ink box, optical band: cap height to baseline, or the
// ideographic face for CJK), in design units (short side 1080). Only settled frames count (every line arrived and
// at rest, the ground at full strength, nothing easing).
//   dy    = the box's centre minus the text's optical band's centre (+ = the text sits high); fail if |dy| > tol
//   clear = the least room between the ink (with descenders and the karaoke underline) and the inner edge; fail if < clear
//   pad   = the box's height minus the band's (the live mode checks it's the same at every screen size)
// Exits 1 if anything fails. Edit map and history: docs/progress/text-align.md.
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openRenderPage } from '../../render/browser.ts';
import type { FitRec, FitBox } from '../../src/cinema/kit/lyricfit.ts';

const argv = process.argv.slice(2);
const opt = (k: string, d = '') => (argv.indexOf(`--${k}`) >= 0 ? argv[argv.indexOf(`--${k}`) + 1] : d);
const root = join(import.meta.dirname, '..', '..');
const base = opt('base', 'http://127.0.0.1:5380');
const TOL = Number(opt('tol', '1'));
const CLEAR = Number(opt('clear', '2'));

export const DIRS: Record<string, string> = {
  'easy-3d': '01-easy-call', 'andyet-3d': '02-and-yet', 'grown-3d': '03-grown-not-crafted', 'gohard-3d': '04-go-hard',
  'icecream-3d': '05-ice-cream', 'nest-3d': '06-correct-nest', 'hopes-3d': '07-hopes-and-copes', 'stick-3d': '08-point-a-stick',
  'quiz-3d': '09-could-a-superintelligence-do-that', 'sixteen-3d': '10-sixteen-hours', 'mini-3d': '11-sable-mini',
  'world-3d': '12-the-world-doesnt-end-when-you-die', 'try-3d': '13-first-try', 'pc-3d': '14-prompt-critical',
  'gold-3d': '15-lead-into-gold', 'alarm-3d': '16-i-dont-want-to-be-alarmist', 'ladder-3d': '17-ladder-in-the-dark',
  'shut-3d': '18-shut-it-down', 'life-3d': '19-where-theres-life',
};
type W = { text: string; t0: number; t1: number };
type L = { index: number; words: W[]; detected?: boolean; voice?: string };
const timingOf = (video: string) => JSON.parse(readFileSync(join(root, 'songs', DIRS[video], 'timing.json'), 'utf8')) as { songId: string; lines: L[] };
const mid = (l: { words: W[] }) => Math.round(((l.words[0].t0 + l.words[l.words.length - 1].t1) / 2) * 30) / 30;
const text = (l: { words: W[] }) => l.words.map((w) => w.text).join(' ');

export interface Hit {
  video: string;
  aspect: string;
  lang?: string;
  size?: string;
  t: number;
  line: string;
  theme: string;
  kind: string;
  place: string | number;
  rows: number;
  dy: number;
  dx: number;
  clear: number;
  pad: number;
  /** design-unit boxes, for crops */
  outer: FitBox;
  band: [number, number];
  ink: FitBox;
  fail: string[];
}

const r1 = (x: number) => Math.round(x * 10) / 10;

/** the metrics of one record (its ground and rows, or each of its cards) */
function measure(rec: FitRec, base: Omit<Hit, 'theme' | 'kind' | 'place' | 'rows' | 'dy' | 'dx' | 'clear' | 'pad' | 'outer' | 'band' | 'ink' | 'fail' | 'line'>): Hit[] {
  const out: Hit[] = [];
  const one = (g: NonNullable<FitRec['ground']>, rows: FitRec['rows'], line: string) => {
    if (!rows.length || rows.some((r) => !r.settled)) return;
    let bt = Infinity;
    let bb = -Infinity;
    let ink: FitBox | null = null;
    for (const r of rows) {
      bt = Math.min(bt, r.band[0]);
      bb = Math.max(bb, r.band[1]);
      for (const b of [r.ink, ...(r.under ? [r.under] : [])]) ink = ink ? [Math.min(ink[0], b[0]), Math.min(ink[1], b[1]), Math.max(ink[2], b[2]), Math.max(ink[3], b[3])] : [...b];
    }
    const box = g.box;
    const dy = (box[1] + box[3]) / 2 - (bt + bb) / 2;
    const dx = (box[0] + box[2]) / 2 - (ink![0] + ink![2]) / 2;
    const inn = g.inner;
    const clear = g.soft ? Infinity : Math.min(ink![1] - inn[1], inn[3] - ink![3], ink![0] - inn[0], inn[2] - ink![2]);
    const fail: string[] = [];
    if (Math.abs(dy) > TOL) fail.push(`off ${r1(dy)}`);
    if (clear < CLEAR) fail.push(`clip ${r1(clear)}`);
    const aligns = [...new Set(rows.map((r) => r.textAlign))].filter((a) => a !== 'left' && a !== 'start');
    if (aligns.length) fail.push(`textAlign ${aligns.join('/')}`);
    out.push({
      ...base,
      line,
      theme: rec.theme,
      kind: g.kind,
      place: rec.place,
      rows: rows.length,
      dy: r1(dy),
      dx: r1(dx),
      clear: r1(clear),
      pad: r1(box[3] - box[1] - (bb - bt)),
      outer: g.outer.map(r1) as FitBox,
      band: [r1(bt), r1(bb)],
      ink: ink!.map(r1) as FitBox,
      fail,
    });
  };
  if (rec.ground && rec.vis >= 0.999 && rec.stable) one(rec.ground, rec.rows, rec.rows.map((r) => r.text).join(' / '));
  for (const c of rec.cards) one(c.ground, [c.row], c.row.text);
  return out;
}

function summary(hits: Hit[], key: (h: Hit) => string) {
  const groups = new Map<string, Hit[]>();
  for (const h of hits) groups.set(key(h), [...(groups.get(key(h)) ?? []), h]);
  let bad = 0;
  const lines: string[] = [];
  for (const [k, hs] of groups) {
    const worst = hs.reduce((a, b) => (Math.abs(b.dy) > Math.abs(a.dy) ? b : a));
    const tight = hs.reduce((a, b) => (b.clear < a.clear ? b : a));
    const fails = hs.filter((h) => h.fail.length);
    bad += fails.length;
    const kinds = [...new Set(hs.map((h) => h.kind))].join(',');
    lines.push(
      `${k.padEnd(34)} n=${String(hs.length).padStart(4)}  worst dy ${String(worst.dy).padStart(6)} (${worst.kind} ${worst.t}s "${worst.line.slice(0, 32)}")  least clear ${String(tight.clear).padStart(6)} (${tight.kind} ${tight.t}s)  fails ${fails.length}  [${kinds}]`,
    );
  }
  return { bad, lines };
}

// ---------------------------------------------------------------- films
async function films() {
  const list = opt('video', 'all');
  const videos = list === 'all' ? Object.keys(DIRS) : list.split(',');
  const aspects = opt('aspect', 'landscape,portrait').split(',');
  const out = opt('out', join(root, 'out/textfit/films.json'));
  mkdirSync(dirname(out), { recursive: true });
  const prev: Hit[] = existsSync(out) && argv.includes('--resume') ? JSON.parse(readFileSync(out, 'utf8')) : [];
  const done = new Set(prev.map((h) => `${h.video}|${h.aspect}`));
  const hits: Hit[] = [...prev];
  const browser = await launch();
  for (const video of videos) {
    const timing = timingOf(video);
    const lines = timing.lines.filter((l) => l.detected !== false && l.words.length);
    for (const aspect of aspects) {
      if (done.has(`${video}|${aspect}`)) continue;
      const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
      const t0 = performance.now();
      let n = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const { page } = await openRenderPage(browser, base, video, w, h);
          const got: Hit[] = [];
          for (const l of lines) {
            const t = mid(l);
            const recs = (await page.evaluate(async (tt) => {
              const win = window as unknown as { __lyricFit: unknown[]; __render: (t: number) => Promise<void> };
              win.__lyricFit = [];
              await win.__render(tt);
              const r = win.__lyricFit;
              win.__lyricFit = undefined as unknown as unknown[];
              return r;
            }, t)) as FitRec[];
            // the records that carry this line's words (a hand-off frame can hold two lines)
            for (const rec of recs) for (const m of measure(rec, { video, aspect, t })) got.push(m);
          }
          await page.close();
          // one entry per (line text, ground) per time: a frame's records can repeat a line drawn by two calls
          const seen = new Set<string>();
          for (const g of got) {
            const k = `${g.t}|${g.line}|${g.kind}`;
            if (!seen.has(k)) {
              seen.add(k);
              hits.push(g);
              n++;
            }
          }
          break;
        } catch (e) {
          console.error(`${video} ${aspect}: retry after ${String(e).split('\n')[0]}`);
        }
      }
      writeFileSync(out, JSON.stringify(hits));
      console.error(`${video} ${aspect}: ${lines.length} lines, ${n} measured, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    }
  }
  await browser.close();
  const s = summary(hits, (h) => `${h.video} ${h.aspect}`);
  console.log(s.lines.join('\n'));
  console.log(`\n${hits.length} measured, ${s.bad} failing (tol ${TOL} px, clear ${CLEAR} px) -> ${out}`);
  return s.bad;
}

// ---------------------------------------------------------------- the site's live lyrics
async function live() {
  const langs = opt('live').split(',');
  const only = opt('song') ? opt('song').split(',') : null;
  const sizes = opt('sizes', '960x540@2,1920x1080@2,390x693@3,540x960@2,393x852@3').split(',');
  const out = opt('out', join(root, 'out/textfit/live.json'));
  mkdirSync(dirname(out), { recursive: true });
  const songs = Object.keys(DIRS)
    .map((v) => ({ video: v, song: timingOf(v).songId }))
    .filter((s) => !only || only.includes(s.song) || only.includes(s.video));
  const hits: Hit[] = [];
  const browser = await launch();
  for (const sz of sizes) {
    const [, cw, ch, dpr] = /^(\d+)x(\d+)@([\d.]+)$/.exec(sz)!.map(Number);
    const aspect = ch > cw ? 'portrait' : 'landscape';
    const page = await browser.newPage({ viewport: { width: cw, height: ch }, deviceScaleFactor: dpr });
    page.on('pageerror', (e) => console.error('[pageerror]', e.message));
    // tsx names the arrow functions it compiles with an __name helper the page doesn't have
    await page.addInitScript('globalThis.__name = (f) => f');
    await page.goto(`${base}/#/`);
    await page.evaluate(async () => {
      const { loadFonts } = await import('/src/motion/fonts.ts' as string);
      await loadFonts('/fonts/');
    });
    for (const { video, song } of songs) {
      for (const lang of langs) {
        const t0 = performance.now();
        const res = (await page.evaluate(
          async ([song, lang, aspect, cw, ch]) => {
            const { LiveLyrics } = await import('/src/i18n/overlay.ts' as string);
            const host = document.createElement('div');
            host.style.cssText = `position:fixed;left:0;top:0;width:${cw}px;height:${ch}px;z-index:99999;pointer-events:none`;
            document.body.appendChild(host);
            const l = new LiveLyrics(host);
            try {
              await l.load(song, lang, aspect);
            } catch (e) {
              l.dispose();
              host.remove();
              return { err: String(e) };
            }
            await document.fonts.ready;
            l.fit(cw, ch);
            const looks = (l as unknown as { looks: { lines: { words: { t0: number; t1: number }[]; detected?: boolean }[] } }).looks;
            const lines = looks.lines.filter((x) => x.detected !== false && x.words.length);
            const out: { t: number; recs: unknown[] }[] = [];
            const win = window as unknown as { __lyricFit?: unknown[] };
            for (const x of lines) {
              const t = Math.round(((x.words[0].t0 + x.words[x.words.length - 1].t1) / 2) * 30) / 30;
              win.__lyricFit = [];
              l.draw(t);
              out.push({ t, recs: win.__lyricFit });
              win.__lyricFit = undefined;
            }
            l.dispose();
            host.remove();
            return { out };
          },
          [song, lang, aspect, cw, ch] as const,
        )) as { err?: string; out?: { t: number; recs: FitRec[] }[] };
        if (res.err) {
          console.error(`${song} ${lang} ${sz}: ${res.err}`);
          continue;
        }
        const seen = new Set<string>();
        let n = 0;
        for (const { t, recs } of res.out!)
          for (const rec of recs)
            for (const m of measure(rec, { video, aspect, t, lang, size: sz })) {
              const k = `${m.t}|${m.line}|${m.kind}`;
              if (seen.has(k)) continue;
              seen.add(k);
              hits.push(m);
              n++;
            }
        console.error(`${song} ${lang} ${sz}: ${n} measured, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
      }
    }
    await page.close();
  }
  await browser.close();
  // the ground's padding must not depend on the screen: the same line in the same language and aspect, every size
  const pads = new Map<string, number[]>();
  for (const h of hits) {
    const k = `${h.video}|${h.lang}|${h.aspect}|${h.t}|${h.line}|${h.kind}`;
    pads.set(k, [...(pads.get(k) ?? []), h.pad]);
  }
  for (const h of hits) {
    const p = pads.get(`${h.video}|${h.lang}|${h.aspect}|${h.t}|${h.line}|${h.kind}`)!;
    const spread = Math.max(...p) - Math.min(...p);
    if (spread > 1) h.fail.push(`pad varies with the screen by ${r1(spread)}`);
  }
  writeFileSync(out, JSON.stringify(hits));
  const s = summary(hits, (h) => `${h.video} ${h.lang} ${h.size}`);
  console.log(s.lines.join('\n'));
  console.log(`\n${hits.length} measured, ${s.bad} failing (tol ${TOL} px, clear ${CLEAR} px) -> ${out}`);
  return s.bad;
}

// ---------------------------------------------------------------- contact sheets
async function sheet() {
  const src = JSON.parse(readFileSync(opt('sheet'), 'utf8')) as Hit[];
  const worstN = Number(opt('worst', '6'));
  const dir = opt('out', join(root, 'out/textfit/sheet'));
  const only = opt('video') ? opt('video').split(',') : null;
  mkdirSync(dir, { recursive: true });
  // the worst lines per film and aspect (by |dy|, then by the least clearance), or the same lines as another run's pick
  const from = opt('times-from') ? (JSON.parse(readFileSync(opt('times-from'), 'utf8')) as Hit[]) : src;
  const byFilm = new Map<string, Hit[]>();
  for (const h of from) if (!h.lang && (!only || only.includes(h.video))) byFilm.set(h.video, [...(byFilm.get(h.video) ?? []), h]);
  const browser = await launch();
  for (const [video, hs] of byFilm) {
    const tiles: string[] = [];
    for (const aspect of ['landscape', 'portrait']) {
      const worst = hs
        .filter((h) => h.aspect === aspect)
        .sort((a, b) => Math.abs(b.dy) - Math.abs(a.dy) || a.clear - b.clear)
        .filter((h, i, a) => a.findIndex((x) => x.line === h.line) === i)
        .slice(0, worstN);
      if (!worst.length) continue;
      const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
      const { page } = await openRenderPage(browser, base, video, w, h);
      for (const hit of worst) {
        // this run's record of the same line at the same time (its own ground), for the crop and the label
        const mine = src.find((x) => x.video === video && x.aspect === aspect && x.t === hit.t && x.line === hit.line) ?? { ...hit, dy: NaN, clear: NaN };
        const png = join(dir, `${video}-${aspect}-${hit.t.toFixed(2)}.png`);
        rmSync(png, { force: true });
        const b64 = (await page.evaluate(async (tt) => {
          const win = window as unknown as { __render: (t: number) => Promise<void>; __grab: (type: string, q: number) => Promise<string> };
          await win.__render(tt);
          return win.__grab('image/png', 1);
        }, hit.t)) as string;
        writeFileSync(png, Buffer.from(b64, 'base64'));
        // crop round the ground of the pick (the same window in both runs, so before and after line up)
        const [x0, y0, x1, y1] = hit.outer;
        const mx = Math.max(60, (x1 - x0) * 0.1);
        const my = Math.max(60, (y1 - y0) * 0.7);
        const cx0 = Math.max(0, Math.floor(x0 - mx));
        const cy0 = Math.max(0, Math.floor(y0 - my));
        const cw = Math.min(w - cx0, Math.ceil(x1 - x0 + 2 * mx));
        const ch = Math.min(h - cy0, Math.ceil(y1 - y0 + 2 * my));
        const tile = png.replace(/\.png$/, '.tile.png');
        const label = `${aspect} ${hit.t}s  ${mine.kind}  dy ${mine.dy}  clear ${mine.clear}`;
        execFileSync('magick', [png, '-crop', `${cw}x${ch}+${cx0}+${cy0}`, '+repage', '-resize', '1100x300>', '-background', '#111', '-gravity', 'center', '-extent', '1100x330', '-gravity', 'south', '-fill', '#ffcc00', '-undercolor', '#000000b0', '-pointsize', '17', '-annotate', '+0+3', label, tile]);
        rmSync(png, { force: true });
        tiles.push(tile);
      }
      await page.close();
    }
    if (!tiles.length) continue;
    const out = join(dir, `${video}.jpg`);
    execFileSync('magick', ['montage', ...tiles, '-tile', '2x', '-geometry', '+3+3', '-background', '#222', '-quality', '84', out]);
    for (const t of tiles) rmSync(t, { force: true });
    console.log(out);
  }
  await browser.close();
}

const bad = opt('sheet') ? (await sheet(), 0) : opt('live') ? await live() : await films();
process.exit(bad ? 1 : 0);
