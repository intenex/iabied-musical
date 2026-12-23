/**
 * Render many short lyric-free "plates" fast: each film is loaded once per lane, and every window
 * it needs is rendered from those pages (render/render.ts reloads a film for every call, which dominates
 * the cost of 2–5 s plates).
 *   npx tsx tools/trailer/plates.ts jobs.json [--base http://127.0.0.1:5240] [--pages 3] [--frame-timeout 120]
 * jobs.json: [{ video, w, h, from, frames, step?, q?, out }]   frame k is the film at from + k * (step ?? 1/30)
 * (step < 1/30 is true slow motion); q adds to the studio URL (e.g. '&hud=0' for a picture-only plate).
 * Writes each `out` as H.264 (CRF 12, 30 fps). Uses Chrome for Testing.
 * Each page gets its own browser, so a hung GPU takes down only its own lane: a frame with no answer in
 * --frame-timeout seconds restarts that lane's browser, which reloads the film and carries on from the same
 * frame (up to 4 restarts a frame).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

type Job = { video: string; w: number; h: number; from: number; frames: number; step?: number; q?: string; lyrics?: boolean; out: string };
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const jobs: Job[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const base = arg('--base', 'http://127.0.0.1:5240');
const pages = Number(arg('--pages', '3'));
const frameTimeout = Number(arg('--frame-timeout', process.env.PLATE_FRAME_TIMEOUT ?? '120')) * 1000;  // or PLATE_FRAME_TIMEOUT
const extra = '&grain=0.6&spp=3';  // + '&lyrics=0' unless a job keeps the film's read-along lyrics
const RESTARTS = 4;

function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${what}: no answer in ${ms / 1000} s`)), ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

/** One browser and one render page for a film at one size. */
class Lane {
  private browser?: Browser;
  private page?: Page;
  constructor(readonly video: string, readonly w: number, readonly h: number, readonly q = '', readonly lyrics = false) {}

  private async open() {
    this.browser = await within(launch(), 60_000, 'launch');
    this.page = (await within(openRenderPage(this.browser, base, this.video, this.w, this.h, extra + (this.lyrics ? '' : '&lyrics=0') + this.q, true), 600_000, 'film load')).page;
  }

  async close() {
    const b = this.browser;
    this.browser = this.page = undefined;
    if (b) await within(b.close(), 20_000, 'close').catch(() => console.log(`  ${this.video}: a browser would not close`));
  }

  private last = 0;  // the previous frame's JPEG size: a frame far smaller is a blank one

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
          console.log(`  ${this.video} ${this.w}x${this.h}: frame ${t.toFixed(3)} came back blank; reloading its browser and rendering it again`);
          await this.close();
          await this.open();
          await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `warm-up ${t.toFixed(3)}`);
          jpg = await within(grab(this.page!, t, 'image/jpeg', 0.95), frameTimeout, `frame ${t.toFixed(3)}`);
        }
        this.last = jpg.length;
        return jpg;
      } catch (e) {
        if (restarts >= RESTARTS) throw e;
        console.log(`  ${this.video} ${this.w}x${this.h}: ${(e as Error).message.split('\n')[0]}; restarting its browser (${restarts + 1}/${RESTARTS})`);
        await this.close();
      }
    }
  }
}

// The lanes share one queue: a lane keeps rendering windows of the film it has loaded, and when that film has none
// left it takes the film with the most frames still to do (loading a film is the expensive part).
const groups = new Map<string, Job[]>();
for (const j of jobs) {
  const k = `${j.video}|${j.w}x${j.h}|${j.q ?? ''}|${j.lyrics ? 'lyrics' : ''}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k)!.push(j);
}
for (const list of groups.values()) list.sort((a, b) => b.frames - a.frames);
const left = (k: string) => groups.get(k)!.reduce((n, j) => n + j.frames, 0);
const busy = new Map<string, number>();  // lanes on each film
function next(current?: string): [string, Job] | undefined {
  if (current && groups.get(current)!.length) return [current, groups.get(current)!.shift()!];
  const open = [...groups.keys()].filter((k) => groups.get(k)!.length);
  if (!open.length) return undefined;
  // a film nobody has loaded yet first, the biggest first; else help the film with the most left
  open.sort((a, b) => ((busy.get(a) ?? 0) - (busy.get(b) ?? 0)) || (left(b) - left(a)));
  return [open[0], groups.get(open[0])!.shift()!];
}

let done = 0;
const t0 = Date.now();
await Promise.all(Array.from({ length: Math.min(pages, jobs.length) }, async () => {
  let lane: Lane | undefined;
  let key: string | undefined;
  try {
    for (let pick = next(); pick; pick = next(key)) {
      const [k, j] = pick;
      if (k !== key) {
        await lane?.close();
        if (key) busy.set(key, (busy.get(key) ?? 1) - 1);
        lane = new Lane(j.video, j.w, j.h, j.q, j.lyrics);
        key = k;
        busy.set(k, (busy.get(k) ?? 0) + 1);
      }
      mkdirSync(dirname(j.out), { recursive: true });
      const tmp = j.out.replace(/\.mp4$/, '.part.mp4');
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-x264-params', 'aq-mode=3', tmp],
        { stdio: ['pipe', 'inherit', 'inherit'] });
      const step = j.step ?? 1 / 30;
      for (let f = 0; f < j.frames; f++) {
        const jpg = await lane!.frame(j.from + f * step);
        if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
      }
      ff.stdin.end();
      await new Promise((r) => ff.on('close', r));
      renameSync(tmp, j.out);
      done++;
      console.log(`[${done}/${jobs.length}] ${j.video} ${j.w}x${j.h} ${j.from.toFixed(2)}+${j.frames}f  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
  } finally {
    await lane?.close();
  }
}));
// a browser that would not close must not keep this script, and the GPU's lane with it, alive (it goes when the script does)
process.exit(0);
