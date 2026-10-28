/**
 * Render many short lyric-free "plates" fast: each film is loaded once into a few pages, and every window
 * it needs is rendered from those pages (render/render.ts reloads a film for every call, which dominates
 * the cost of 2–5 s plates).
 *   npx tsx tools/trailer/plates.ts jobs.json [--base http://127.0.0.1:5240] [--pages 3]
 * jobs.json: [{ video, w, h, from, frames, step?, out }]   frame k is the film at from + k * (step ?? 1/30)
 * (step < 1/30 is true slow motion). Writes each `out` as H.264 (CRF 12, 30 fps). Uses Chrome for Testing.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

type Job = { video: string; w: number; h: number; from: number; frames: number; step?: number; out: string };
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const jobs: Job[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const base = arg('--base', 'http://127.0.0.1:5240');
const pages = Number(arg('--pages', '3'));
const extra = '&grain=0.6&lyrics=0&spp=3';

const browser = await launch();
const groups = new Map<string, Job[]>();
for (const j of jobs) {
  const k = `${j.video}|${j.w}x${j.h}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k)!.push(j);
}
let done = 0;
const t0 = Date.now();
for (const [k, list] of groups) {
  const [video] = k.split('|');
  const { w, h } = list[0];
  const n = Math.min(pages, list.length);
  // longest first, dealt round-robin, so the pages finish together
  list.sort((a, b) => b.frames - a.frames);
  const queues: Job[][] = Array.from({ length: n }, () => []);
  list.forEach((j, i) => queues[i % n].push(j));
  await Promise.all(queues.map(async (q) => {
    const { page } = await openRenderPage(browser, base, video, w, h, extra, true);
    for (const j of q) {
      mkdirSync(dirname(j.out), { recursive: true });
      const tmp = j.out.replace(/\.mp4$/, '.part.mp4');
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '12', '-pix_fmt', 'yuv420p', '-x264-params', 'aq-mode=3', tmp],
        { stdio: ['pipe', 'inherit', 'inherit'] });
      const step = j.step ?? 1 / 30;
      for (let f = 0; f < j.frames; f++) {
        const jpg = await grab(page, j.from + f * step, 'image/jpeg', 0.95);
        if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
      }
      ff.stdin.end();
      await new Promise((r) => ff.on('close', r));
      renameSync(tmp, j.out);
      done++;
      console.log(`[${done}/${jobs.length}] ${video} ${w}x${h} ${j.from.toFixed(2)}+${j.frames}f  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
    await page.close();
  }));
}
await browser.close();
