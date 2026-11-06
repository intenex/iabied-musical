// Render a code music video to MP4.
//   npx tsx render/render.ts --video grown-not-crafted [--w 1920 --h 1080] [--fps 30] [--workers 4]
//        [--from 0 --to 30] [--out out/grown-not-crafted.mp4] [--audio public/audio/x.m4a] [--crf 16]
//        [--warm 2] [--warm-from 1335 --warm-step 30]
//
// Frames are pure functions of time, so N headless pages render contiguous
// chunks in parallel, each piping JPEGs into its own ffmpeg segment; the
// segments are concatenated and muxed with the song.
//
// Each worker has its own browser and a watchdog: a frame that takes longer than --frame-timeout seconds
// (env RENDER_FRAME_TIMEOUT, default 300) is a frozen page, so the worker relaunches its browser and renders the
// frame again (2026-10-29: a release render sat 3 h on one frame at 0% CPU under GPU load).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { grab, launch, openRenderPage } from './browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const n = process.argv[i + 1];
    if (!n || n.startsWith('--')) args.set(a.slice(2), 'true');
    else {
      args.set(a.slice(2), n);
      i++;
    }
  }
}
const video = args.get('video') ?? 'grown-not-crafted';
const w = Number(args.get('w') ?? 1920);
const h = Number(args.get('h') ?? 1080);
const fps = Number(args.get('fps') ?? 30);
const workers = Number(args.get('workers') ?? 4);
const base = args.get('base') ?? 'http://127.0.0.1:5178';
const crf = args.get('crf') ?? '23';
// --q '&spp=2' etc.: extra page params (spp doubles every section's sub-frames for a release)
const extra = `&grain=${args.get('grain') ?? '0.6'}` + (args.get('q') ?? '');
const maxrate = args.get('maxrate');
const frameTimeout = Number(args.get('frame-timeout') ?? process.env.RENDER_FRAME_TIMEOUT ?? 300) * 1000;
const RESTARTS = 4;
// Each worker renders this many frames before its first one and throws them away. A few sections read state their last
// frame left (No. 02's pre-chorus aims its camera at a card's previous pose), so a cold first frame can differ from the
// same frame in a straight run: a seam in a full render, and worse, the first frame of a patch (tools/mvqa/patchfilm.py).
// --warm-from F also visits one frame every --warm-step frames from frame F up to there (1 = a straight run). Some state
// comes from sections long past (No. 05's ch2 opening shot), and some from one exact frame (No. 13's twine caches its
// length on its first frame): a patch replays the history its master's worker had.
const warm = Number(args.get('warm') ?? 2);
const warmFrom = args.has('warm-from') ? Number(args.get('warm-from')) : null;
const warmStep = Number(args.get('warm-step') ?? 30);
const out = resolve(args.get('out') ?? `out/${video}_${w}x${h}.mp4`);
// the real take once there is one, else the scratch track
const audio = resolve(args.get('audio') ?? [`public/audio/${video}.m4a`, `public/audio/${video}.scratch.m4a`].find((p) => existsSync(p))!);
// one folder per run: two renders of the same film at the same size (e.g. two --from/--to chunks) used to share it and corrupt each other's segments
const tmp = resolve(args.get('tmp') ?? `out/.tmp_${video}_${w}x${h}_${process.pid}`);
mkdirSync(dirname(out), { recursive: true });
mkdirSync(tmp, { recursive: true });

function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** A worker's own browser and render page; a frozen one is relaunched and the frame rendered again. */
class Lane {
  private browser?: Browser;
  private page?: Page;
  private last = 0;  // the previous frame's JPEG size: a frame far smaller is a blank one
  constructor(readonly k: number) {}

  private async open() {
    this.browser = await within(launch(), 60_000, 'launch');
    this.page = (await within(openRenderPage(this.browser, base, video, w, h, extra, true), 600_000, 'film load')).page;
  }

  async close() {
    const b = this.browser;
    this.browser = this.page = undefined;
    if (b) await within(b.close(), 20_000, 'close').catch(() => console.log(`\n[worker ${this.k}] a browser would not close`));
  }

  async frame(t: number): Promise<Buffer> {
    for (let restarts = 0; ; restarts++) {
      try {
        if (!this.page) {
          await this.open();
          // a freshly loaded page can hand back one blank frame before it's warm: render this one twice
          if (restarts > 0) await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
        }
        let jpg = await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `frame ${t.toFixed(3)}`);
        if (this.last && jpg.length < this.last * 0.05) {
          // a blank frame mid-film almost always means the page's GPU context is gone (a busy GPU dropped it): a re-render
          // on that page then never answers. Reload the browser and render it on a fresh page; whatever a fresh page
          // renders is kept, so a frame that really is dark (a fade to black) costs one reload, not a failed job.
          console.log(`\n[worker ${this.k}] frame ${t.toFixed(3)} came back blank; reloading its browser and rendering it again`);
          await this.close();
          await this.open();
          await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
          jpg = await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `frame ${t.toFixed(3)}`);
        }
        this.last = jpg.length;
        return jpg;
      } catch (e) {
        if (restarts >= RESTARTS) throw e;
        console.log(`\n[worker ${this.k}] ${(e as Error).message.split('\n')[0]}; restarting its browser (${restarts + 1}/${RESTARTS})`);
        await this.close();
      }
    }
  }
}

let duration = 0;
for (let tries = 1; ; tries++) {
  const browser = await launch();
  try {
    duration = (await within(openRenderPage(browser, base, video, w, h, extra, true), 600_000, 'film load')).duration;
    await browser.close();
    break;
  } catch (e) {
    // a dev server under load can reload a page as it starts; a section error stays fatal
    await browser.close().catch(() => {});
    if (tries >= 4 || (e as Error).message.startsWith('sections failed')) throw e;
    console.log(`[probe] ${(e as Error).message.split('\n')[0]}; trying again (${tries})`);
  }
}
const from = Number(args.get('from') ?? 0);
const to = Math.min(duration, Number(args.get('to') ?? duration));
const f0 = Math.round(from * fps);
const f1 = Math.round(to * fps);
const total = f1 - f0;
console.log(`${video} ${w}x${h} @${fps}fps  frames ${f0}..${f1} (${total})  workers ${workers}`);

const t0 = performance.now();
let done = 0;
const chunk = Math.ceil(total / workers);
const segs: string[] = [];

async function worker(k: number) {
  const a = f0 + k * chunk;
  const b = Math.min(f1, a + chunk);
  if (a >= b) return;
  const seg = join(tmp, `seg_${String(k).padStart(2, '0')}.mp4`);
  segs[k] = seg;
  const lane = new Lane(k);
  if (warmFrom !== null) for (let f = warmFrom; f < a - warm; f += warmStep) await lane.frame(f / fps);
  for (let f = Math.max(0, a - warm); f < a; f++) await lane.frame(f / fps);
  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-pix_fmt', 'yuv420p',
    '-x264-params', 'aq-mode=3',
    ...(maxrate ? ['-maxrate', maxrate, '-bufsize', String(parseFloat(maxrate) * 2) + 'M'] : []),
    seg,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise<void>((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error('ffmpeg ' + code)))));
  for (let f = a; f < b; f++) {
    const buf = await lane.frame(f / fps);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    done++;
    if (done % 60 === 0) {
      const el = (performance.now() - t0) / 1000;
      const rate = done / el;
      process.stdout.write(`\r${done}/${total}  ${rate.toFixed(1)} fps  eta ${((total - done) / rate).toFixed(0)}s   `);
    }
  }
  ff.stdin.end();
  await closed;
  await lane.close();
}

await Promise.all(Array.from({ length: workers }, (_, k) => worker(k)));
console.log(`\nrendered ${total} frames in ${((performance.now() - t0) / 1000).toFixed(1)}s`);

const list = join(tmp, 'list.txt');
writeFileSync(list, segs.filter(Boolean).map((s) => `file '${s}'`).join('\n'));
const concatArgs = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list];
if (existsSync(audio)) concatArgs.push('-ss', String(from), '-t', String(to - from), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest');
concatArgs.push('-c:v', 'copy', '-movflags', '+faststart', out);
await new Promise<void>((res, rej) => spawn('ffmpeg', concatArgs, { stdio: 'inherit' }).on('close', (c) => (c === 0 ? res() : rej(new Error('concat ' + c)))));
if (!args.has('keep')) rmSync(tmp, { recursive: true, force: true });
console.log('wrote', out);
