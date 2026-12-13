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
//
// A blank frame never reaches the output (sweep 9: No. 02's 16:9 master kept black frames at 77.567 and 160.100, because a
// frame that came back blank was rendered once more on a fresh page and that result kept, blank or not). A frame that comes
// back far smaller than the last, or as small as an all-black picture when the last wasn't, is rendered again on a fresh
// browser. Still blank there: if that page draws the frame before lit (it's healthy) and the frame after dark, the film cuts
// to black here and the frame stays; if it draws the frame before blank too, the page is broken and another fresh one tries;
// a blank between lit frames on a healthy page is never the film. After BLANK_TRIES fresh pages the job stops with an error,
// writing nothing. Whole masters: tools/mvqa/blankscan.py. Test: RENDER_FAKE_BLANK=<t>:<n> hands back a black picture for
// frame t the first n times it's rendered (n large: the job must stop; n = 1-2: the frame must come out lit).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { browserSlot, grab, launch, openRenderPage, PatchMissing, SectionError } from './browser.ts';
import { bulk, explicitPacing, pace, reserve } from './load.ts';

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
// A section that throws while the film renders draws a red error card and freezes until its page reloads (No. 17's released
// en/ja masters showed verse 1 frozen under "section v1: Array buffer allocation failed", 2026-11). The page reports the
// card (render/browser.ts grab); the frame is rendered again on a fresh browser, at most SECTION_TRIES times, then the job
// stops with the film, aspect, time and message, writing nothing. A missing material patch stops it at once.
// ALLOW_SECTION_ERRORS=1 renders through both. Test: RENDER_FAKE_SECTION_ERROR=<t>:<n> makes the first n pages opened
// throw in the section on screen at frame time t (n large: the job must stop; n = 1: the frame must come out clean);
// RENDER_FAKE_SECTION_ERROR=patch:<n> makes them log a missing patch.
const SECTION_TRIES = 3;
const fakeSection = (() => {
  const [ft, fn] = (process.env.RENDER_FAKE_SECTION_ERROR ?? '').split(':');
  return ft ? { t: ft, n: Number(fn ?? 1) } : null;
})();
const pageQ = () => (fakeSection && fakeSection.n-- > 0 ? `${extra}&testfail=${fakeSection.t}` : extra);
// how much smaller than the last frame a frame must be to be a blank suspect, and how many fresh browsers it then gets
const BLANK_RATIO = 0.05;
const BLANK_TRIES = 3;
// (a frame within this of an all-black picture's size, when the last frame was more than BLANK_DARK_LAST times that: the
// ratio alone misses a blank in a dark shot, whose frames are small already)
const BLANK_DARK = 1.15;
const BLANK_DARK_LAST = 3;
const fakeBlank = (() => {
  const [ft, fn] = (process.env.RENDER_FAKE_BLANK ?? '').split(':');
  return ft ? { t: Number(ft), n: Number(fn ?? 1) } : null;
})();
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

/** a frame blank on every fresh page, between lit frames: it stops the job (a restart wouldn't change anything) */
class BlankFrame extends Error {}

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
  private black = 0;  // the JPEG size of an all-black picture this size
  constructor(readonly k: number) {}

  private async open() {
    // the load gate's slot first, with no time limit (the machine may be busy); the launch itself is quick
    await reserve();
    this.browser = await within(launch(), 60_000, 'launch');
    this.page = (await within(openRenderPage(this.browser, base, video, w, h, pageQ(), true), 600_000, 'film load')).page;
    this.black ||= await within(
      this.page.evaluate(
        ([ww, hh]) => {
          const cv = document.createElement('canvas');
          cv.width = ww;
          cv.height = hh;
          const x = cv.getContext('2d')!;
          x.fillStyle = '#000';
          x.fillRect(0, 0, ww, hh);
          return Math.floor(((cv.toDataURL('image/jpeg', 0.95).length - 'data:image/jpeg;base64,'.length) * 3) / 4);
        },
        [w, h] as const,
      ),
      60_000,
      'black size',
    );
  }

  async close() {
    const b = this.browser;
    this.browser = this.page = undefined;
    if (b) await within(b.close(), 20_000, 'close').catch(() => console.log(`\n[worker ${this.k}] a browser would not close`));
  }

  private blackJpg?: Buffer;
  /** grab, with the test hook (RENDER_FAKE_BLANK) */
  private async shot(t: number, what: string) {
    const jpg = await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `${what} ${t.toFixed(3)}`);
    if (fakeBlank && Math.abs(t - fakeBlank.t) < 0.5 / fps && fakeBlank.n > 0) {
      fakeBlank.n--;
      this.blackJpg ??= Buffer.from(
        (await this.page!.evaluate(([ww, hh]) => {
          const cv = document.createElement('canvas');
          cv.width = ww;
          cv.height = hh;
          const x = cv.getContext('2d')!;
          x.fillStyle = '#000';
          x.fillRect(0, 0, ww, hh);
          return cv.toDataURL('image/jpeg', 0.95).split(',')[1];
        }, [w, h] as const)),
        'base64',
      );
      return this.blackJpg;
    }
    return jpg;
  }

  private blank(jpg: Buffer, last: number) {
    return last > 0 && (jpg.length < last * BLANK_RATIO || (jpg.length <= this.black * BLANK_DARK && last > this.black * BLANK_DARK_LAST));
  }

  async frame(t: number): Promise<Buffer> {
    let sectionFails = 0;
    for (let restarts = 0; ; restarts++) {
      try {
        // the load gate, outside the frame's time limit: wait here while this lane is over the machine's cap
        if (this.browser) await pace(browserSlot(this.browser));
        if (!this.page) {
          await this.open();
          // a freshly loaded page can hand back one blank frame before it's warm: render this one twice (after the frames
          // just before it, for sections that read state their last frame left)
          if (restarts > 0) {
            for (let k = Math.min(warm, Math.round(t * fps)); k > 0; k--) await within(grab(this.page!, t - k / fps, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
            await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
          }
        }
        let jpg = await this.shot(t, 'frame');
        for (let tries = 0; this.blank(jpg, this.last); ) {
          if (tries >= BLANK_TRIES) throw new BlankFrame(`frame ${t.toFixed(3)} is blank on ${BLANK_TRIES} fresh pages between lit frames (${jpg.length} bytes, the last was ${this.last}): stopping, nothing written`);
          tries++;
          // a blank frame mid-film almost always means the page's GPU context is gone (a busy GPU dropped it): a re-render
          // on that page then never answers. Reload the browser and render it on a fresh page.
          console.log(`\n[worker ${this.k}] frame ${t.toFixed(3)} came back blank (${jpg.length} bytes, the last was ${this.last}); reloading its browser and rendering it again (${tries}/${BLANK_TRIES})`);
          await this.close();
          await this.open();
          await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
          jpg = await this.shot(t, 'frame');
          if (!this.blank(jpg, this.last)) break;
          // still blank on a fresh page. Is the page healthy (it draws the frame before lit, as it was)? And does the film
          // stay dark on the frame after (a real cut to black)?
          if (this.blank(await this.shot(t - 1 / fps, 'frame before'), this.last)) continue;
          if (this.blank(await this.shot(t + 1 / fps, 'frame after'), this.last)) {
            console.log(`\n[worker ${this.k}] frame ${t.toFixed(3)}: dark on a healthy page and dark on the next frame: a real cut to black, kept`);
            break;
          }
        }
        this.last = jpg.length;
        return jpg;
      } catch (e) {
        if (e instanceof PatchMissing) throw new Error(`FAIL ${e.message}`);
        if (e instanceof SectionError) {
          sectionFails++;
          if (sectionFails > SECTION_TRIES)
            throw new Error(`FAIL section error in ${video} ${w}x${h} at t=${t.toFixed(3)} s (frame ${Math.round(t * fps)}), on ${sectionFails} pages in a row: ${e.message.replace(/^.* s: /, '')}; nothing written (ALLOW_SECTION_ERRORS=1 renders through it)`);
          console.log(`\n[worker ${this.k}] ${e.message}: rendering it again on a fresh browser (${sectionFails}/${SECTION_TRIES})`);
          await this.close();
          restarts--;  // a section error has its own count
          continue;
        }
        if (e instanceof BlankFrame || restarts >= RESTARTS) throw e;
        console.log(`\n[worker ${this.k}] ${(e as Error).message.split('\n')[0]}; restarting its browser (${restarts + 1}/${RESTARTS})`);
        await this.close();
      }
    }
  }
}

// frames are timed here, so the lanes ask the load gate themselves (Lane.frame), not inside the time limit
explicitPacing();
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
    if (tries >= 4 || (e as Error).message.startsWith('sections failed') || e instanceof PatchMissing) throw e;
    console.log(`[probe] ${(e as Error).message.split('\n')[0]}; trying again (${tries})`);
  }
}
const from = Number(args.get('from') ?? 0);
const to = Math.min(duration, Number(args.get('to') ?? duration));
const f0 = Math.round(from * fps);
const f1 = Math.round(to * fps);
const total = f1 - f0;
// a render of more than 20 seconds of film is a long job: its browsers give way to short checks (render/load.ts)
if (total > 20 * fps) bulk();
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
