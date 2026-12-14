// Compare film frames by a metric that shrugs off encoder noise but catches a real change.
// Two independent encodes of the same picture never match in bytes, so frames are shrunk first (area average, which
// cancels the encoder's zero-mean noise and keeps any change a viewer could see) and compared tile by tile.
//
//   npx tsx tools/mvqa/drift.mts compare --a old.mp4 --b new.mp4 --from <frame> --to <frame>
//       one JSON line: {changed, first, last, maxScore, ...}: the frames in [from, to) that differ beyond noise
//   npx tsx tools/mvqa/drift.mts check --video easy-3d --master old.mp4 --w 1920 --h 1080 --base http://127.0.0.1:5424
//       [--q '&lang=ja'] [--ranges 41.2-46,88-91.5] [--step 4] [--workers 2] [--json out.json]
//       samples the code the server is serving against the old master, every --step s and either side of every shot cut
//       (found in the master), skipping the frames inside --ranges. Reports the ranges that differ beyond noise.
//       Each flagged sample is grown to its nearest clean samples, then narrowed by bisection.
// The thresholds below were tuned on real masters: docs/progress/mv/sweep8/release-tool.md has the numbers.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import type { Browser, Page } from 'playwright-core';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

const SCALE = Number(process.env.DRIFT_SCALE ?? 8);  // 1/8 size: one tile = 8x8 source pixels (a 1080p frame becomes 240x135)
// A frame "differs" if at least MIN_TILES tiles moved TILE_T or more (0-255, in any of R, G, B), or the whole frame's
// brightness shifted BIAS_T or more. Tuned on 2,600+ samples of the release masters against their own commit:
// encoder noise reaches a worst tile of 30 and a brightness shift of 2 (a fast frame squeezed by -maxrate); a lyric
// moved 5 px scores 141 across 347 tiles.
export const TILE_T = Number(process.env.DRIFT_TILE ?? 32);
export const MIN_TILES = Number(process.env.DRIFT_MIN_TILES ?? 2);
export const BIAS_T = Number(process.env.DRIFT_BIAS ?? 3);

const args = new Map<string, string>();
for (let i = 3; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const n = process.argv[i + 1];
    if (n === undefined || n.startsWith('--')) args.set(a.slice(2), 'true');
    else { args.set(a.slice(2), n); i++; }
  }
}
const need = (k: string) => { const v = args.get(k); if (v === undefined) { console.error(`--${k} is required`); process.exit(2); } return v; };

export type Score = { max: number; over: number; mean: number; bias: number; x: number; y: number };

/** Two same-size shrunken RGB frames. max = the worst tile, over = tiles at or past TILE_T, bias = the mean signed shift. */
export function score(a: Buffer, b: Buffer, w: number, _h: number): Score {
  let max = 0, over = 0, sum = 0, signed = 0, at = 0;
  const n = a.length / 3;
  for (let i = 0, p = 0; i < n; i++, p += 3) {
    const dr = a[p] - b[p], dg = a[p + 1] - b[p + 1], db = a[p + 2] - b[p + 2];
    const ar = dr < 0 ? -dr : dr, ag = dg < 0 ? -dg : dg, ab = db < 0 ? -db : db;
    const d = ar > ag ? (ar > ab ? ar : ab) : (ag > ab ? ag : ab);
    if (d > max) { max = d; at = i; }
    if (d >= TILE_T) over++;
    sum += d;
    signed += (dr + dg + db) / 3;
  }
  return { max, over, mean: +(sum / n).toFixed(3), bias: +(signed / n).toFixed(3), x: at % w, y: Math.floor(at / w) };
}
export const differs = (s: Score) => s.over >= MIN_TILES || Math.abs(s.bias) >= BIAS_T;

/** Decode frames [from, to) of a video as shrunken RGB, calling onFrame(frameIndex, buffer) in order. */
function decode(path: string, from: number, count: number | null, sw: number, sh: number, onFrame: (n: number, b: Buffer) => void | Promise<void>): Promise<number> {
  const fargs = ['-nostdin', '-v', 'error'];
  // (just before the frame: a master's seam step puts a frame's time a hair before its nominal time)
  if (from > 0) fargs.push('-ss', ((from - 0.4) / 30).toFixed(6));
  fargs.push('-i', path, '-map', '0:v:0');
  if (count !== null) fargs.push('-frames:v', String(count));
  fargs.push('-vf', `scale=${sw}:${sh}:flags=area,format=rgb24`, '-f', 'rawvideo', '-');
  return new Promise((res, rej) => {
    const ff = spawn('ffmpeg', fargs, { stdio: ['ignore', 'pipe', 'inherit'] });
    const size = sw * sh * 3;
    let pending: Buffer[] = [], have = 0, n = 0;
    let chain: Promise<unknown> = Promise.resolve();
    ff.stdout.on('data', (d: Buffer) => {
      pending.push(d); have += d.length;
      if (have < size) return;
      const all = Buffer.concat(pending);
      let off = 0;
      while (all.length - off >= size) {
        const fr = Buffer.from(all.subarray(off, off + size));
        const k = from + n++;
        chain = chain.then(() => onFrame(k, fr));
        off += size;
      }
      pending = off < all.length ? [all.subarray(off)] : [];
      have = all.length - off;
    });
    ff.on('close', (c) => chain.then(() => (c === 0 ? res(n) : rej(new Error('ffmpeg decode ' + c)))));
  });
}

function shrinkJpeg(jpg: Buffer, sw: number, sh: number): Promise<Buffer> {
  return new Promise((res, rej) => {
    const ff = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-frames:v', '1',
      '-vf', `scale=${sw}:${sh}:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { stdio: ['pipe', 'pipe', 'inherit'] });
    const out: Buffer[] = [];
    ff.stdout.on('data', (d: Buffer) => out.push(d));
    ff.on('close', (c) => (c === 0 ? res(Buffer.concat(out)) : rej(new Error('ffmpeg shrink ' + c))));
    ff.stdin.end(jpg);
  });
}

function sizeOf(path: string): Promise<[number, number]> {
  return new Promise((res) => {
    const ff = spawn('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    ff.stdout.on('data', (d) => (s += d));
    ff.on('close', () => { const [w, h] = s.trim().split(',').map(Number); res([w, h]); });
  });
}

function countFrames(path: string): Promise<number> {
  return new Promise((res) => {
    const ff = spawn('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', path], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    ff.stdout.on('data', (d) => (s += d));
    ff.on('close', () => res(parseInt(s, 10)));
  });
}

/** compare: the frames in a range that differ beyond noise */
async function compare() {
  const a = need('a'), b = need('b');
  const from = Number(need('from')), to = Number(need('to'));
  const bStart = Number(args.get('b-start') ?? 0);  // --b is a piece whose first frame is this frame of the film
  const [W, H] = await sizeOf(a);
  const sw = Math.round(W / SCALE), sh = Math.round(H / SCALE);
  const fa: Buffer[] = [], scores: Score[] = [];
  let ib = 0;
  // two pipes in lockstep (a range is at most a few thousand tiny frames, so buffer one side)
  await Promise.all([
    decode(a, from, to - from, sw, sh, (_n, f) => { fa.push(f); }),
    decode(b, from - bStart, to - from, sw, sh, async (_n, f) => {
      while (fa.length === 0) await new Promise((r) => setTimeout(r, 5));
      scores[ib++] = score(fa.shift()!, f, sw, sh);
    }),
  ]);
  const hit = scores.map((s, i) => (differs(s) ? from + i : -1)).filter((x) => x >= 0);
  const out = {
    changed: hit.length,
    first: hit.length ? hit[0] : null,
    last: hit.length ? hit[hit.length - 1] : null,
    hits: hit,
    maxScore: scores.reduce((m, s) => Math.max(m, s.max), 0),
    meanScore: +(scores.reduce((m, s) => m + s.mean, 0) / Math.max(1, scores.length)).toFixed(3),
    maxBias: +scores.reduce((m, s) => Math.max(m, Math.abs(s.bias)), 0).toFixed(3),
    maxOver: scores.reduce((m, s) => Math.max(m, s.over), 0),
    n: scores.length,
  };
  if (args.has('verbose')) console.log(scores.map((s, i) => `${from + i} ${s.max} ${s.over} ${s.mean} ${s.bias}`).join('\n'));
  console.log(JSON.stringify(out));
}

type Sample = { f: number; t: number; why: string; old: Buffer; s?: Score; flagged?: boolean };

/** check: sample the served code against the old master */
async function check() {
  const video = need('video'), master = need('master'), base = need('base');
  const W = Number(need('w')), H = Number(need('h'));
  const step = Number(args.get('step') ?? 4);
  const workers = Number(args.get('workers') ?? 2);
  const extra = `&grain=${args.get('grain') ?? '0.6'}` + (args.get('q') ?? '');
  const sw = Math.round(W / SCALE), sh = Math.round(H / SCALE);
  const ranges = (args.get('ranges') ?? '').split(',').filter(Boolean).map((r) => r.split('-').map(Number) as [number, number]);
  const declared = (f: number) => ranges.some(([a, b]) => f >= Math.floor(a * 30) && f < Math.ceil(b * 30));
  const t0 = performance.now();

  // the old master, shrunk: the samples on the grid, and either side of every shot cut (a jump far past its neighbours)
  const grid = Math.max(1, Math.round(step * 30));
  const samples = new Map<number, Sample>();
  const keep = (f: number, b: Buffer, why: string) => { if (!samples.has(f) && !declared(f)) samples.set(f, { f, t: f / 30, why, old: b }); };
  const ring: Buffer[] = [];
  const diffs: number[] = [];
  let frames = 0;
  const cuts: number[] = [];
  const only = args.get('frames')?.split(',').map(Number);
  if (only) frames = await countFrames(master);
  else frames = await decode(master, 0, null, sw, sh, (n, b) => {
    if (n % grid === 0) keep(n, b, 'grid');
    if (ring.length) {
      const prev = ring[ring.length - 1];
      let sum = 0;
      for (let i = 0; i < b.length; i += 3) { const d = b[i + 1] - prev[i + 1]; sum += d < 0 ? -d : d; }
      diffs[n] = sum / (b.length / 3);
    } else diffs[n] = 0;
    // n-1 is a cut if the step INTO it towers over the steps either side (seen once n's step is known)
    const a = diffs[n - 2] ?? 0, c = diffs[n - 1] ?? 0, d = diffs[n];
    if (n >= 3 && c > 8 && c > 3 * Math.max(a, d)) {
      cuts.push(n - 1);
      // the last steady frame before the cut, and the first after
      if (ring.length >= 3) keep(n - 3, ring[ring.length - 3 + 0], 'cut-');
      keep(n, b, 'cut+');
    }
    ring.push(b);
    if (ring.length > 4) ring.shift();
  });
  // --frames 100,101,102: only these (--jump: visit a far frame before each, to expose any dependence on the previous frame)
  if (only) {
    samples.clear();
    const want = new Set(only);
    await decode(master, Math.min(...only), Math.max(...only) - Math.min(...only) + 1, sw, sh, (n, b) => { if (want.has(n)) samples.set(n, { f: n, t: n / 30, why: 'asked', old: b }); });
  }
  const list = [...samples.values()].sort((a, b) => a.f - b.f);
  console.log(`${video} ${W}x${H}: ${frames} frames, ${cuts.length} shot cuts, ${list.length} samples (decoded the master in ${((performance.now() - t0) / 1000).toFixed(0)} s)`);

  // the same frames from the code
  type Lane = { browser: Browser; page: Page };
  const open = async (): Promise<Lane> => {
    for (let tries = 1; ; tries++) {
      const browser = await launch();
      try {
        const { page } = await openRenderPage(browser, base, video, W, H, extra, true);
        return { browser, page };
      } catch (e) {
        // a dev server under load can reload a page as it starts
        await browser.close().catch(() => {});
        if (tries >= 4) throw e;
        console.log(`open failed (${(e as Error).message.split('\n')[0]}); trying again`);
      }
    }
  };
  // The lanes start as their browsers open and share the chunks: when the load gate (render/load.ts) allows this check
  // fewer browsers than it asked for (one, while another app holds most of the GPU), the open ones do all the work.
  // Nothing here holds a browser while it waits for another: with a cap of one that wait never ends, and the slot it
  // holds keeps everything else out too (No. 11's English job of 2026-12-14: three 90-minute passes, nothing sampled).
  const t1 = performance.now();
  const render = async (lane: Lane, f: number) => shrinkJpeg(await grab(lane.page, f / 30, 'image/jpeg', 0.95), sw, sh);
  const chunk = Math.ceil(list.length / workers);
  const chunks = Array.from({ length: workers }, (_, k) => list.slice(k * chunk, (k + 1) * chunk));
  const taken = new Set<number>();
  const lanes: Lane[] = [];
  let sampled = false; // every chunk is done: a browser that opens after this is closed again
  let working = 0;
  const sample = async (lane: Lane, mine: Sample[]) => {
    // a fresh page's first frame can come back blank: warm it on the chunk's first sample
    if (mine.length) await grab(lane.page, mine[0].t, 'image/jpeg', 0.95);
    for (const s of mine) {
      if (args.has('jump')) await grab(lane.page, ((s.f + frames / 2) % frames) / 30, 'image/jpeg', 0.95);
      const now = await render(lane, s.f);
      s.s = score(s.old, now, sw, sh);
      s.flagged = differs(s.s);
      if (args.has('verbose')) console.log(`${s.f} ${s.t.toFixed(3)} ${s.why} max ${s.s.max} over ${s.s.over} mean ${s.s.mean} bias ${s.s.bias}${s.flagged ? ' FLAG' : ''}`);
    }
  };
  await new Promise<void>((done, fail) => {
    const run = async (k: number) => {
      const lane = await open();
      if (sampled) return void (await lane.browser.close().catch(() => {}));
      lanes.push(lane);
      working++;
      // its own chunk (with every lane open that is the split it always was), then any chunk whose lane hasn't opened
      for (;;) {
        const c = taken.has(k) ? chunks.findIndex((_, i) => !taken.has(i)) : k;
        if (c < 0) break;
        taken.add(c);
        await sample(lane, chunks[c]);
      }
      working--;
      if (taken.size === workers && working === 0) { sampled = true; done(); }
    };
    for (let k = 0; k < workers; k++) run(k).catch(fail);
  });
  console.log(`sampled ${list.length} frames in ${((performance.now() - t1) / 1000).toFixed(0)} s`);

  // A flagged sample was reached by jumps. Some frames read state left by the frame before, by sections long past, or by one
  // exact frame, which a straight render always has. So try it again with the history its master's worker had (4 workers,
  // render.ts's split): a fresh page, one frame a second from where that worker started, then its two previous frames; and
  // for what's still flagged, if that's a handful, a straight run. What clears was never a change; it marks a film whose
  // frames depend on what came before.
  // (A fresh page is asked for only with no browser of this check open, for the same reason as above.)
  await Promise.all(lanes.map((l) => l.browser.close().catch(() => {})));
  const coldOnly: { f: number; t: number; max: number; over: number; bias: number; needed: string }[] = [];
  const laneLen = Math.ceil(frames / 4);
  const warmUp = async (lane: Lane, f: number) => { for (let g = Math.max(0, f - 2); g < f; g++) await grab(lane.page, g / 30, 'image/jpeg', 0.95); };
  for (const [step, needed] of [[30, 'a sparse replay'], [1, 'a straight run']] as const) {
    const still = list.filter((x) => x.flagged);
    if (!still.length || (step === 1 && still.length > 20)) break;
    for (let k = 0; k < 4; k++) {
      const mine = still.filter((x) => Math.floor(x.f / laneLen) === k);
      if (!mine.length) continue;
      const lane = await open();
      let cursor = k * laneLen;
      for (const s of mine) {
        const before = s.s!;
        for (; cursor < s.f - 2; cursor += step) await grab(lane.page, cursor / 30, 'image/jpeg', 0.95);
        await warmUp(lane, s.f);
        s.s = score(s.old, await render(lane, s.f), sw, sh);
        s.flagged = differs(s.s);
        if (!s.flagged) coldOnly.push({ f: s.f, t: +s.t.toFixed(3), max: before.max, over: before.over, bias: before.bias, needed });
      }
      await lane.browser.close().catch(() => {});
    }
  }
  if (coldOnly.length) console.log(`${coldOnly.length} samples differ only without their history (the frame reads state from before it): ${coldOnly.map((c) => `${c.t} (${c.needed})`).join(', ')}`);

  // grow each flagged run to its nearest clean samples, then narrow by bisection on one lane (a fresh page; every probe
  // gets its two frames of warm-up, as a release render's chunk does)
  const out: [number, number][] = [];
  let bisected = 0;
  const refine = !args.has('no-refine');
  const lane = refine && list.some((x) => x.flagged) ? await open() : null;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].flagged) continue;
    let j = i;
    while (j + 1 < list.length && list[j + 1].flagged) j++;
    let lo = i > 0 ? list[i - 1].f : 0;            // clean (or the film's start)
    let hi = j + 1 < list.length ? list[j + 1].f : frames;  // clean (or the film's end)
    let fl = list[i].f, fh = list[j].f;           // flagged
    if (refine) {
      const need_old = new Map<number, Buffer>();
      await decode(master, lo, hi - lo, sw, sh, (n, b) => { need_old.set(n, b); });
      const dirty = async (f: number) => { bisected++; await warmUp(lane!, f); const s = score(need_old.get(f)!, await render(lane!, f), sw, sh); return differs(s); };
      while (fl - lo > 3) { const m = (lo + fl) >> 1; if (await dirty(m)) fl = m; else lo = m; }
      while (hi - fh > 3 && hi < frames) { const m = (fh + hi) >> 1; if (await dirty(m)) fh = m; else hi = m; }
    }
    out.push([lo, hi]);
    i = j;
  }
  await lane?.browser.close().catch(() => {});

  const scores = list.map((s) => s.s!);
  const sorted = (xs: number[]) => xs.slice().sort((a, b) => a - b);
  const pct = (xs: number[], p: number) => { const v = sorted(xs); return v[Math.min(v.length - 1, Math.floor(p * v.length))] ?? 0; };
  const noise = {
    max_p50: pct(scores.map((s) => s.max), 0.5), max_p95: pct(scores.map((s) => s.max), 0.95), max_max: pct(scores.map((s) => s.max), 1),
    over_p95: pct(scores.map((s) => s.over), 0.95), over_max: pct(scores.map((s) => s.over), 1),
    mean_p50: pct(scores.map((s) => s.mean), 0.5), mean_p95: pct(scores.map((s) => s.mean), 0.95),
    bias_max: pct(scores.map((s) => Math.abs(s.bias)), 1),
  };
  const res = {
    video, size: [W, H], frames, cuts: cuts.length, step, q: args.get('q') ?? '',
    thresholds: { tile: TILE_T, minTiles: MIN_TILES, bias: BIAS_T },
    noise,
    flagged: list.filter((s) => s.flagged).map((s) => ({ f: s.f, t: +s.t.toFixed(3), why: s.why, ...s.s })),
    coldOnly,
    samples: list.map((s) => ({ f: s.f, why: s.why, max: s.s!.max, over: s.s!.over, mean: s.s!.mean, bias: s.s!.bias })),
    ranges: out.map(([a, b]) => [+(a / 30).toFixed(3), +(b / 30).toFixed(3)]),
    bisectFrames: bisected,
    seconds: Math.round((performance.now() - t0) / 1000),
  };
  if (args.has('json')) writeFileSync(args.get('json')!, JSON.stringify(res, null, 1));
  console.log(`noise: ${JSON.stringify(noise)}`);
  for (const f of res.flagged) console.log(`FLAG ${f.t} s (${f.why}) worst tile ${f.max} at ${f.x! * SCALE},${f.y! * SCALE}, ${f.over} tiles over ${TILE_T}, bias ${f.bias}`);
  console.log(res.ranges.length ? `ranges beyond noise: ${res.ranges.map((r) => r.join('-')).join(',')}` : 'nothing differs beyond noise');
}

const cmd = process.argv[2];
if (cmd === 'compare') await compare();
else if (cmd === 'check') {
  await check();
  // a browser this check asked for and no longer needs may still stand in the load gate's line: leave once the report is
  // written out, so it gives its place up instead of opening a page for nothing
  await new Promise<void>((r) => process.stdout.write('', () => r()));
  process.exit(0);
}
else { console.error('usage: drift.mts compare|check ...'); process.exit(2); }
