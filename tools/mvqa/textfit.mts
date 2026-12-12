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
//   contact sheets of the worst lines (full-quality frames, cropped round the ground), one per film, from a results file:
//     npx tsx tools/mvqa/textfit.mts --base ... --sheet out/textfit/films.json [--worst 6] [--times-from other.json] --out <dir>
//   fitted text (kit/fit.ts: plates, boards, chips): caps centred on their cap band in their box, no ink past it:
//     npx tsx tools/mvqa/textfit.mts --base ... --fitted [--video all] [--step 2]
//   split-flap and tile letters (kit/tileqa.ts): every glyph atlas centred on its slots' split, and nothing in front of
//   a lit 3D flap cell's letters, stepped through the film:
//     npx tsx tools/mvqa/textfit.mts --base ... --flaps [--video easy-3d,quiz-3d,grown-3d] [--step 0.5]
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
import type { Page } from 'playwright-core';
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
/** the times a line is tried at, in order, until one shows it settled: its middle, then either side, then just after
 * its last word, then (a short line handed straight on, its ground still easing) every other frame from just before
 * its first word to just after its last */
const candidates = (l: { words: W[] }) => {
  const a = l.words[0].t0;
  const b = l.words[l.words.length - 1].t1;
  const q = (x: number) => Math.round(x * 30) / 30;
  const scan: number[] = [];
  for (let t = a - 0.4; t <= b + 0.4; t += 2 / 30) scan.push(q(t));
  return [...new Set([mid(l), q(a + 0.3 * (b - a)), q(a + 0.75 * (b - a)), q(b + 0.05), q(a + 0.12), ...scan])];
};
/** letters and digits only, lower case (the screen shows display caps and drops parentheses) */
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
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
    if (!rows.length) return;
    let bt = Infinity;
    let bb = -Infinity;
    let ink: FitBox | null = null;
    for (const r of rows) {
      // each row where it rests (a line arriving or leaving is lifted a little: the ground holds still for it)
      const d = r.rise ?? 0;
      bt = Math.min(bt, r.band[0] + d);
      bb = Math.max(bb, r.band[1] + d);
      for (const b of [r.ink, ...(r.under ? [r.under] : [])]) {
        const q: FitBox = [b[0], b[1] + d, b[2], b[3] + d];
        ink = ink ? [Math.min(ink[0], q[0]), Math.min(ink[1], q[1]), Math.max(ink[2], q[2]), Math.max(ink[3], q[3])] : q;
      }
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
  const missing: { video: string; aspect: string; t: number; line: string }[] = [];
  const unmeasured: typeof missing = [];
  const failedRuns: string[] = [];
  let browser = await launch();
  for (const video of videos) {
    const timing = timingOf(video);
    const lines = timing.lines.filter((l) => l.detected !== false && l.words.length);
    for (const aspect of aspects) {
      if (done.has(`${video}|${aspect}`)) continue;
      const [w, h] = aspect === 'portrait' ? [1080, 1920] : [1920, 1080];
      const t0 = performance.now();
      let n = 0;
      let rendered = false;
      // A page can stop answering (a frame the GPU dropped while another app held it): the load gate closes its browser
      // and the check carries on from that line on a fresh one. Three failures in a row on one line give up.
      const got: Hit[] = [];
      missing.length = 0;
      let next = 0;
      let fails = 0;
      while (next < lines.length && fails < 3) {
        let page: Page | undefined;
        try {
          page = (await openRenderPage(browser, base, video, w, h)).page;
          for (; next < lines.length; next++) {
            const l = lines[next];
            const key = norm(text(l));
            let found = false;
            for (const t of candidates(l)) {
              const recs = (await page.evaluate(async (tt) => {
                const win = window as unknown as { __lyricFit: unknown[]; __render: (t: number) => Promise<void> };
                win.__lyricFit = [];
                await win.__render(tt);
                const r = win.__lyricFit;
                win.__lyricFit = undefined as unknown as unknown[];
                return r;
              }, t)) as FitRec[];
              // the records that carry this line's words (a hand-off frame can hold two lines)
              const ms = recs.flatMap((rec) => measure(rec, { video, aspect, t }));
              got.push(...ms);
              if (ms.some((m) => (m.kind === 'card' ? key.includes(norm(m.line)) : norm(m.line).includes(key)))) {
                found = true;
                break;
              }
            }
            if (!found) missing.push({ video, aspect, t: mid(l), line: text(l) });
            fails = 0;
          }
          await page.close();
        } catch (e) {
          fails++;
          console.error(`${video} ${aspect}: line ${next + 1} of ${lines.length}: retry ${fails} after ${String(e).split('\n')[0]}`);
          await page?.close().catch(() => {});
          if (!browser.isConnected()) browser = await launch();
        }
      }
      if (next >= lines.length) {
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
        unmeasured.push(...missing);
        rendered = true;
      }
      writeFileSync(out, JSON.stringify(hits));
      if (!rendered) {
        // (a film that never rendered fails the check: its lines are all unmeasured)
        failedRuns.push(`${video} ${aspect}`);
        console.error(`${video} ${aspect}: FAILED to render (three failures in a row on one line)`);
        continue;
      }
      console.error(`${video} ${aspect}: ${lines.length} lines, ${lines.length - missing.length} measured (${n} records), ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    }
  }
  await browser.close();
  const s = summary(hits, (h) => `${h.video} ${h.aspect}`);
  console.log(s.lines.join('\n'));
  // a line never seen settled on a ground at full strength (always mid-hand-off, or drawn with no ground)
  if (unmeasured.length) console.log(`\nnot measured (${unmeasured.length}):\n` + unmeasured.map((m) => `  ${m.video} ${m.aspect} ${m.t}s "${m.line}"`).join('\n'));
  writeFileSync(out.replace(/\.json$/, '.unmeasured.json'), JSON.stringify(unmeasured));
  if (failedRuns.length) console.log(`\nFAILED to render: ${failedRuns.join(', ')}`);
  console.log(`\n${hits.length} measured, ${s.bad} failing (tol ${TOL} px, clear ${CLEAR} px) -> ${out}`);
  return s.bad + failedRuns.length;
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
  const unmeasured: { video: string; aspect: string; t: number; line: string }[] = [];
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
            // each line at its middle, then either side and just after it, until a frame shows it settled on its ground
            const clock = (l as unknown as { clock: { lines: { text?: string; words: { text: string; t0: number; t1: number }[]; detected?: boolean }[] } }).clock;
            const lines = clock.lines.filter((x) => x.detected !== false && x.words.length);
            const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
            const q = (x: number) => Math.round(x * 30) / 30;
            const out: { t: number; recs: unknown[] }[] = [];
            const missing: { t: number; line: string }[] = [];
            const win = window as unknown as { __lyricFit?: unknown[] };
            for (const x of lines) {
              const a = x.words[0].t0;
              const b = x.words[x.words.length - 1].t1;
              const key = norm(x.words.map((w) => w.text).join(''));
              let found = false;
              const scan: number[] = [];
              for (let t = a - 0.4; t <= b + 0.4; t += 2 / 30) scan.push(q(t));
              for (const t of [...new Set([q((a + b) / 2), q(a + 0.3 * (b - a)), q(a + 0.75 * (b - a)), q(b + 0.05), q(a + 0.12), ...scan])]) {
                win.__lyricFit = [];
                l.draw(t);
                const recs = win.__lyricFit as { vis: number; stable: boolean; ground: unknown; rows: { text: string }[]; cards: { row: { text: string } }[] }[];
                win.__lyricFit = undefined;
                out.push({ t, recs });
                if (recs.some((r) => (r.ground && r.vis >= 0.999 && r.stable && norm(r.rows.map((w) => w.text).join('')).includes(key)) || r.cards.some((c) => key.includes(norm(c.row.text))))) {
                  found = true;
                  break;
                }
              }
              if (!found) missing.push({ t: q((a + b) / 2), line: x.words.map((w) => w.text).join(' ') });
            }
            l.dispose();
            host.remove();
            return { out, missing };
          },
          [song, lang, aspect, cw, ch] as const,
        )) as { err?: string; out?: { t: number; recs: FitRec[] }[]; missing?: { t: number; line: string }[] };
        if (res.err) {
          console.error(`${song} ${lang} ${sz}: ${res.err}`);
          continue;
        }
        for (const m of res.missing ?? []) unmeasured.push({ video, aspect, t: m.t, line: `${lang} ${sz}: ${m.line}` });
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
  writeFileSync(out.replace(/\.json$/, '.unmeasured.json'), JSON.stringify(unmeasured));
  const s = summary(hits, (h) => `${h.video} ${h.lang} ${h.size}`);
  console.log(s.lines.join('\n'));
  if (unmeasured.length) console.log(`\nnot measured (${unmeasured.length}):\n` + unmeasured.map((m) => `  ${m.video} ${m.t}s ${m.line}`).join('\n'));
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
        // crop round the ground of the pick, or round its words on a soft scrim (a wide halo), the same window in
        // both runs so before and after line up
        const soft = hit.kind === 'scrim';
        const [x0, y0, x1, y1] = soft ? hit.ink : hit.outer;
        const mx = soft ? Math.max(80, (x1 - x0) * 0.25) : Math.max(60, (x1 - x0) * 0.1);
        const my = soft ? Math.max(70, (y1 - y0) * 1.1) : Math.max(60, (y1 - y0) * 0.7);
        const cx0 = Math.max(0, Math.floor(x0 - mx));
        const cy0 = Math.max(0, Math.floor(y0 - my));
        const cw = Math.min(w - cx0, Math.ceil(x1 - x0 + 2 * mx));
        const ch = Math.min(h - cy0, Math.ceil(y1 - y0 + 2 * my));
        const tile = png.replace(/\.png$/, '.tile.png');
        const label = `${opt('label') ? opt('label') + '  ' : ''}${video} ${aspect} ${hit.t}s  ${mine.kind}  dy ${mine.dy}  clear ${mine.clear}`;
        execFileSync('magick', [png, '-crop', `${cw}x${ch}+${cx0}+${cy0}`, '+repage', '-resize', '1100x300>', '-background', '#111', '-gravity', 'center', '-extent', '1100x330', '-gravity', 'south', '-fill', '#ffcc00', '-undercolor', '#000000b0', '-pointsize', '17', '-annotate', '+0+3', label, tile]);
        rmSync(png, { force: true });
        tiles.push(tile);
      }
      await page.close();
    }
    if (!tiles.length) continue;
    // (--tiles: keep the tiles, named <video>-<aspect>-<t>.tile.png, to pair two runs' tiles side by side)
    if (argv.includes('--tiles')) continue;
    const out = join(dir, `${video}.jpg`);
    execFileSync('magick', ['montage', ...tiles, '-tile', '2x', '-geometry', '+3+3', '-background', '#222', '-quality', '84', out]);
    for (const t of tiles) rmSync(t, { force: true });
    console.log(out);
  }
  await browser.close();
}

// ---------------------------------------------------------------- split-flap and tile letters
// Every glyph atlas a film builds (kit/tileqa.ts registry: heroes/flapboard.ts, grown's flap cards, the quiz podium's
// nameplates): each cap glyph centred on its slot's split and clear of its edges. And every 3D split-flap board,
// stepped through the film: nothing opaque in front of a lit cell's letters (straight on, within 1.5 cells of the card).
//   npx tsx tools/mvqa/textfit.mts --base ... --flaps [--video easy-3d,quiz-3d,grown-3d | all] [--step 0.5]
async function flaps() {
  const list = opt('video', 'all');
  const videos = list === 'all' ? Object.keys(DIRS) : list.split(',');
  const step = Number(opt('step', '0.5'));
  const tolPx = Number(opt('tol', '1.5'));
  const browser = await launch();
  let bad = 0;
  for (const video of videos) {
    const { page, duration } = await openRenderPage(browser, base, video, 960, 540);
    const qa = '/src/cinema/kit/tileqa.ts';
    const n = (await page.evaluate(async (m) => {
      const q = (await import(m as string)) as typeof import('../../src/cinema/kit/tileqa.ts');
      return { atlases: q.TILE_ATLASES.length, boards: q.FLAP_BOARDS.length };
    }, qa)) as { atlases: number; boards: number };
    if (!n.atlases && !n.boards) {
      await page.close();
      continue;
    }
    // the atlases (built at setup)
    const fits = (await page.evaluate(async (m) => ((await import(m as string)) as typeof import('../../src/cinema/kit/tileqa.ts')).measureAtlases(), qa)) as import('../../src/cinema/kit/tileqa.ts').AtlasFit[];
    const byAtlas = new Map<string, typeof fits>();
    for (const f of fits) byAtlas.set(f.id, [...(byAtlas.get(f.id) ?? []), f]);
    for (const [id, fs] of byAtlas) {
      const worst = fs.reduce((a, b) => (Math.abs(b.dy) > Math.abs(a.dy) ? b : a));
      const tight = fs.reduce((a, b) => (b.clear < a.clear ? b : a));
      const off = fs.filter((f) => Math.abs(f.dy) > tolPx || f.clear < 2);
      bad += off.length;
      console.log(`${video} atlas ${id}: ${fs.length} glyphs, worst dy ${worst.dy} px ('${worst.glyph}'), least clear ${tight.clear} px ('${tight.glyph}'), off ${off.length}${off.length ? ': ' + off.map((f) => `'${f.glyph}' dy ${f.dy} clear ${f.clear}`).join(', ') : ''}`);
    }
    // the boards, through the film
    if (n.boards) {
      const seen = new Map<string, { t: number; hit: import('../../src/cinema/kit/tileqa.ts').FlapHit }>();
      for (let t = 0.5; t < duration; t += step) {
        const hits = (await page.evaluate(
          async ([m, tt]) => {
            const win = window as unknown as { __render: (t: number) => Promise<void> };
            await win.__render(tt as number);
            return ((await import(m as string)) as typeof import('../../src/cinema/kit/tileqa.ts')).flapOcclusion();
          },
          [qa, Math.round(t * 100) / 100] as const,
        )) as import('../../src/cinema/kit/tileqa.ts').FlapHit[];
        for (const h of hits) {
          const k = `${h.board}|${h.cell}|${h.what}`;
          if (!seen.has(k)) seen.set(k, { t: Math.round(t * 100) / 100, hit: h });
        }
      }
      bad += seen.size;
      const byWhat = new Map<string, { t: number; hit: import('../../src/cinema/kit/tileqa.ts').FlapHit }[]>();
      for (const v of seen.values()) byWhat.set(v.hit.what, [...(byWhat.get(v.hit.what) ?? []), v]);
      console.log(`${video} boards: ${n.boards}, stepped every ${step} s: ${seen.size} lit cells with something in front of their letters`);
      for (const [what, vs] of byWhat) console.log(`  ${what}: ${vs.length} cells (board ${vs[0].hit.board}, first at ${vs[0].t} s, cuts their ${[...new Set(vs.map((v) => v.hit.edge))].join('/')}, covers up to ${Math.max(...vs.map((v) => v.hit.covers))} of a cell)`);
    }
    await page.close();
  }
  await browser.close();
  return bad;
}

// ---------------------------------------------------------------- fitted text (kit/fit.ts): plates, boards, chips
// Every middle-set block laid out with fitText (cards, plates, signs, the scoreboard's word boards, HUD chips), from
// setup and stepped through the film: how far its cap band's centre sits from its box's centre (caps are centred on
// it; mixed case keeps its em block and is listed for information) and any ink past the box.
//   npx tsx tools/mvqa/textfit.mts --base ... --fitted [--video all] [--step 2] [--out out/textfit/fitted.json]
async function fitted() {
  const list = opt('video', 'all');
  const videos = list === 'all' ? Object.keys(DIRS) : list.split(',');
  const step = Number(opt('step', '2'));
  const out = opt('out', join(root, 'out/textfit/fitted.json'));
  mkdirSync(dirname(out), { recursive: true });
  type Q = import('../../src/cinema/kit/fit.ts').FitQA;
  const all: (Q & { video: string; t: number; dy: number; clear: number; rel: number })[] = [];
  let browser = await launch();
  let bad = 0;
  for (const video of videos) {
    const t0 = performance.now();
    const seen = new Set<string>();
    const take = (qs: Q[], t: number) => {
      for (const q of qs) {
        const k = `${q.id}|${q.text}|${q.box.x.toFixed(1)},${q.box.y.toFixed(1)},${q.box.w.toFixed(1)},${q.box.h.toFixed(1)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const dy = q.box.y + q.box.h / 2 - (q.band[0] + q.band[1]) / 2;
        const clear = Math.min(q.ink[0] - q.box.y, q.box.y + q.box.h - q.ink[1]);
        all.push({ ...q, video, t, dy: r1(dy), clear: r1(clear), rel: Math.round((dy / Math.max(1, q.size)) * 1000) / 1000 });
      }
    };
    // A page can stop answering (a frame the GPU dropped while another app held it): the load gate closes its browser
    // and the pass carries on from that time on a fresh one. Three failures in a row at one time give up.
    let duration = 0;
    let t = 0.5;
    let fails = 0;
    for (;;) {
      let page: Page | undefined;
      try {
        const pg = (page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 }));
        pg.on('pageerror', (e) => console.error('[pageerror]', e.message));
        await pg.addInitScript('window.__fitQA = []');
        await pg.goto(`${base}/studio/?mode=render&video=${video}&w=1920&h=1080`);
        ({ duration } = (await pg.evaluate(() => (window as unknown as { __ready: Promise<{ duration: number }> }).__ready)) as { duration: number });
        const drain = () => pg.evaluate(() => {
          const w = window as unknown as { __fitQA: unknown[] };
          const r = w.__fitQA;
          w.__fitQA = [];
          return r;
        }) as Promise<Q[]>;
        take(await drain(), 0);
        for (; t < duration; t += step) {
          const tt = Math.round(t * 100) / 100;
          await pg.evaluate((x) => (window as unknown as { __render: (t: number) => Promise<void> }).__render(x), tt);
          take(await drain(), tt);
          fails = 0;
        }
        await pg.close();
        break;
      } catch (e) {
        fails++;
        console.error(`${video}: fitted text at ${t.toFixed(2)} s: retry ${fails} after ${String(e).split('\n')[0]}`);
        await page?.close().catch(() => {});
        if (!browser.isConnected()) browser = await launch();
        if (fails >= 3) throw e;
      }
    }
    const mine = all.filter((q) => q.video === video);
    const caps = mine.filter((q) => q.upper);
    const mixed = mine.filter((q) => !q.upper);
    // off centre, unless its ink sits against the padding: the block rose (or sank) to keep its descenders in the box
    const pinned = (q: (typeof mine)[number]) => Math.abs(q.ink[1] - (q.box.y + q.box.h - q.pad)) < 0.6 || Math.abs(q.ink[0] - (q.box.y + q.pad)) < 0.6;
    const offOf = (q: (typeof mine)[number]) => Math.abs(q.dy) > Math.max(1, q.size * 0.02) && !pinned(q);
    const offCaps = caps.filter(offOf);
    const offMixed = mixed.filter(offOf);
    const clip = mine.filter((q) => q.clear < 0);
    // caps must sit centred; mixed case may rise off centre only to keep its descenders in the box (listed, not failed)
    bad += offCaps.length + clip.length;
    const worst = (qs: typeof mine) => (qs.length ? qs.reduce((a, b) => (Math.abs(b.rel) > Math.abs(a.rel) ? b : a)) : null);
    const wc = worst(caps);
    const wm = worst(mixed);
    console.log(
      `${video.padEnd(12)} fitted blocks ${String(mine.length).padStart(4)}: caps ${caps.length}, off centre ${offCaps.length}` +
        (wc ? ` (worst ${wc.dy} px = ${wc.rel} of the size, "${wc.text.slice(0, 22)}", ${wc.id})` : '') +
        `; mixed case ${mixed.length}, off centre ${offMixed.length}` +
        (wm ? ` (worst ${wm.dy} px = ${wm.rel} of the size, "${wm.text.slice(0, 22)}", ${wm.id})` : '') +
        `; ink past the box ${clip.length}${clip.length ? ` (worst ${Math.min(...clip.map((q) => q.clear))} px, ${clip.reduce((a, b) => (b.clear < a.clear ? b : a)).id})` : ''}  [${((performance.now() - t0) / 1000).toFixed(0)} s]`,
    );
  }
  await browser.close();
  writeFileSync(out, JSON.stringify(all));
  console.log(`-> ${out}`);
  return bad;
}

const bad = opt('sheet') ? (await sheet(), 0) : argv.includes('--flaps') ? await flaps() : argv.includes('--fitted') ? await fitted() : opt('live') ? await live() : await films();
process.exit(bad ? 1 : 0);
