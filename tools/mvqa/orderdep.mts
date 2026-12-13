// orderdep.mts: does a frame's picture depend on which frames the page drew before it? (the purity rule: every frame is a
// pure function of film time; a release patch draws a range after only a short warm-up, so an order-dependent frame is a
// seam at a patch's edge and makes hash proofs unreliable)
//
// usage: npx tsx tools/mvqa/orderdep.mts --video quiz-3d (--at 86.6,106.5 | --n 12) [--w 960 --h 540] [--far 41 | --far-at <t>]
//          [--run <cut>] [--q '&lang=ja'] [--base http://127.0.0.1:5619] [--out <dir>] [--log <file.tsv>] [--keep] [--no-warm]
//        npx tsx tools/mvqa/orderdep.mts --video quiz-3d --seqs '106.25,106.5;86.6,106.5' [--w 1080 --h 1920]
//
// For each time T, on ONE page of one gated browser (render/browser.ts launch()), after one warm-up frame at T (shader
// compiles and the known 1/255 cold-page noise out of the way):
//   A "in order":   T-2/30, T-1/30, T          keep T  (what a release lane draws)
//   B "after far":  F, T                       keep T  (F = T + --far s wrapped into the film; never within 5 s of T)
//   C "repeat":     T straight after B's T     keep T
//   D "straight run" (only with --run <cut>): every 1/30 s frame from <cut> to T, keep T (the history of a run that
//                   drew the whole shot; compare with A: does a patch that starts mid-shot match it?)
// and compares A with B, B with C (and A with D): pixels over 2/255, the max difference, the box of those pixels.
// A row is OVER the line when more than 200 px are over 2/255 or the max is over 4; then A.png, B.png (C.png, D.png)
// and diff.png (the box of the larger difference, amplified 8x, A | B | diff) go to <out>/<video>-<w>x<h>-<T>/.
// W (the warm-up frame, the first draw of T after the probe before it) against C over the line: "FIRST" (state built
// or settled on a first visit: a lazily built object, an async texture). B against C non-zero means the frame is not even stable when drawn twice: flagged "UNSTABLE".
// Load rules: one browser; a launch draws at most --max-frames (60) frames and holds the browser at most 4 min, then
// closes and queues again for the rest; pages and browser are closed on error. Default 960x540 (9:16: --w 540 --h 960).
// Sweep 10, the draw-order sweep (docs/progress/mv/sweep10/orderdep.md).
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

const a = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const k = process.argv[i].replace(/^--/, '');
  if (k === 'keep' || k === 'no-warm') a.set(k, '1');
  else a.set(k, process.argv[++i]);
}
const video = a.get('video');
if (!video || (!a.get('at') && !a.get('n') && !a.get('seqs'))) {
  throw new Error('usage: --video <id> (--at t1,t2 | --n 12) [--w 960 --h 540] [--far 41] [--run <cut>] [--q ...] [--base url] [--out dir] [--log file] [--keep]');
}
const w = Number(a.get('w') ?? 960), h = Number(a.get('h') ?? 540);
const farS = Number(a.get('far') ?? 41);
const farAt = a.has('far-at') ? Number(a.get('far-at')) : null; // B's earlier frame at this exact film time instead
const q = a.get('q') ?? '';
const base = a.get('base') ?? 'http://127.0.0.1:5619';
const out = a.get('out') ?? 'out/review/mv10/order';
const log = a.get('log');
const keepAll = a.has('keep');
const noWarm = a.has('no-warm'); // no warm-up frame at T: A is then the first draw of T on the page (first-visit state shows)
const run = a.has('run') ? Number(a.get('run')) : null;
const maxFrames = Number(a.get('max-frames') ?? 60);
const maxHoldMs = Number(a.get('max-hold') ?? 240) * 1000;
const FPS = 30;
const LINE_PX = 200, LINE_MAX = 4;

const raw = (png: Buffer) =>
  execFileSync('ffmpeg', ['-threads', '2', '-loglevel', 'error', '-f', 'png_pipe', '-i', '-', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: png, maxBuffer: 1 << 28 });
type Cmp = { n2: number; mx: number; box: [number, number, number, number] | null };
function cmp(A: Buffer, B: Buffer): Cmp {
  let n2 = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let k = 0; k < A.length; k += 3) {
    const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2]));
    if (d > mx) mx = d;
    if (d > 2) { n2++; const p = k / 3, x = p % w, y = (p / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return { n2, mx, box: n2 ? [x0, y0, x1, y1] : null };
}
const over = (c: Cmp) => c.n2 > LINE_PX || c.mx > LINE_MAX;
const fmt = (c: Cmp | null) => (c ? `${c.n2}/${c.mx}` : '-');
const boxS = (c: Cmp | null) => (c?.box ? `${c.box[0]},${c.box[1]}-${c.box[2]},${c.box[3]}` : '');

/** A | B | 8x difference, cropped to the box (with a margin), side by side */
function diffCrop(dir: string, fa: string, fb: string, box: [number, number, number, number], name: string) {
  const m = 24;
  const x = Math.max(0, box[0] - m), y = Math.max(0, box[1] - m);
  const cw = Math.min(w - x, box[2] - box[0] + 1 + 2 * m), ch = Math.min(h - y, box[3] - box[1] + 1 + 2 * m);
  const crop = `crop=${cw - (cw % 2)}:${ch - (ch % 2)}:${x}:${y}`;
  execFileSync('nice', ['-n', '10', 'ffmpeg', '-threads', '2', '-loglevel', 'error', '-y', '-i', join(dir, fa), '-i', join(dir, fb), '-filter_complex',
    `[0]format=rgb24,split[a0][a1];[1]format=rgb24,split[b0][b1];[a0][b0]blend=all_mode=difference,lutrgb=r=val*8:g=val*8:b=val*8,${crop}[d];[a1]${crop}[ca];[b1]${crop}[cb];[ca][cb][d]hstack=3`,
    '-frames:v', '1', join(dir, name)]);
}

let duration = 0;
const results: string[] = [];

/** one T: returns the frames it drew */
async function probe(page: Page, T: number) {
  const dt = 1 / FPS;
  let F = farAt ?? (T + farS) % duration;
  if (farAt === null && Math.abs(F - T) < 5) F = (T + duration / 2) % duration;
  const pW = noWarm ? null : await grab(page, T); // warm-up (kept: the first draw of T after the probe before: FIRST if it differs from C)
  await grab(page, Math.max(0, T - 2 * dt));
  await grab(page, Math.max(0, T - dt));
  const pA = await grab(page, T);
  await grab(page, F);
  const pB = await grab(page, T);
  const pC = await grab(page, T);
  let pD: Buffer | null = null;
  let n = 7;
  if (run !== null && run < T) {
    for (let f = Math.round(run * FPS); f < Math.round(T * FPS); f++, n++) await grab(page, f / FPS);
    pD = await grab(page, T);
    n++;
  }
  const A = raw(pA), B = raw(pB), C = raw(pC);
  const ab = cmp(A, B), bc = cmp(B, C), ad = pD ? cmp(A, raw(pD)) : null, wc = pW ? cmp(raw(pW), C) : null;
  const flags = [over(ab) ? 'ORDER' : '', over(bc) ? 'UNSTABLE' : bc.n2 ? 'jitter' : '', ad && over(ad) ? 'RUN' : '', wc && over(wc) ? 'FIRST' : ''].filter(Boolean);
  const row = `${video}\t${w}x${h}\t${T.toFixed(3)}\t${F.toFixed(2)}\t${fmt(ab)}\t${boxS(ab)}\t${fmt(bc)}\t${fmt(ad)}\t${boxS(ad)}\t${fmt(wc)}\t${flags.join(',') || 'ok'}`;
  console.log(row);
  results.push(row);
  if (log) appendFileSync(log, row + '\n');
  if (flags.length || keepAll) {
    const dir = join(out, `${video}-${w}x${h}-${T.toFixed(3)}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'A.png'), pA);
    writeFileSync(join(dir, 'B.png'), pB);
    writeFileSync(join(dir, 'C.png'), pC);
    if (pD) writeFileSync(join(dir, 'D.png'), pD);
    if (pW) writeFileSync(join(dir, 'W.png'), pW);
    try {
      if (ab.box) diffCrop(dir, 'A.png', 'B.png', ab.box, 'diff-AB.png');
      if (bc.box) diffCrop(dir, 'B.png', 'C.png', bc.box, 'diff-BC.png');
      if (ad?.box) diffCrop(dir, 'A.png', 'D.png', ad.box, 'diff-AD.png');
      if (wc?.box && over(wc)) diffCrop(dir, 'W.png', 'C.png', wc.box, 'diff-WC.png');
    } catch (e) {
      console.log(`[crop failed] ${(e as Error).message.split('\n')[0]}`);
    }
  }
  return n;
}

// --seqs 'a,b,c;d,e,c': each list drawn on its own fresh page of one browser (a cold page, no warm-up), its last frame
// kept and compared with the first list's: reproduces a reported history exactly (e.g. '106.25,106.5;86.6,106.5')
if (a.has('seqs')) {
  const seqs = a.get('seqs')!.split(';').map((x) => x.split(',').map(Number));
  const browser: Browser = await launch();
  const kept: Buffer[] = [];
  try {
    for (const sq of seqs) {
      const { page } = await openRenderPage(browser, base, video, w, h, q);
      try {
        let last: Buffer | undefined;
        for (const t of sq) last = await grab(page, t);
        kept.push(last!);
      } finally {
        await page.close().catch(() => {});
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }
  const dir = join(out, `${video}-${w}x${h}-seqs`);
  mkdirSync(dir, { recursive: true });
  kept.forEach((b, i) => writeFileSync(join(dir, `s${i + 1}.png`), b));
  const r0 = raw(kept[0]);
  for (let i = 1; i < kept.length; i++) {
    const c = cmp(r0, raw(kept[i]));
    console.log(`${video}\t${w}x${h}\tseq ${seqs[i].join(',')} vs ${seqs[0].join(',')}\t${fmt(c)}\t${boxS(c)}\t${over(c) ? 'ORDER' : 'ok'}`);
    if (c.box) diffCrop(dir, 's1.png', `s${i + 1}.png`, c.box, `diff-s1-s${i + 1}.png`);
  }
  process.exit(0);
}

let times: number[] = a.get('at') ? a.get('at')!.split(',').map(Number) : [];
const perT = 7 + (run !== null ? 1 : 0);
console.log(`video\tsize\tT\tF\tA~B px>2/max\tA~B box\tB~C\tA~D\tA~D box\tW~C\tflag`);
while (true) {
  const browser: Browser = await launch();
  const t0 = Date.now();
  let page: Page | undefined;
  try {
    const o = await openRenderPage(browser, base, video, w, h, q);
    page = o.page;
    duration = o.duration;
    if (!times.length) {
      const n = Number(a.get('n'));
      times = Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * duration / n) * 100) / 100);
    }
    let drawn = 0;
    while (times.length) {
      const T = times[0];
      const need = perT + (run !== null ? Math.max(0, Math.round((T - run) * FPS)) : 0);
      if (drawn && (drawn + need > maxFrames || Date.now() - t0 > maxHoldMs)) break;
      drawn += await probe(page, T);
      times.shift();
    }
  } finally {
    await page?.close().catch(() => {});
    await browser.close().catch(() => {});
  }
  console.log(`# browser held ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (!times.length) break;
}
const bad = results.filter((r) => /ORDER|UNSTABLE|RUN|FIRST/.test(r.split('\t').pop()!));
console.log(`# ${video} ${w}x${h}: ${results.length} times, ${bad.length} over the line`);
