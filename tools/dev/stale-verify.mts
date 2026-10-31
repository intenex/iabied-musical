/**
 * Is a repeated frame in a render real (the film holds) or stale (the old frame grab returned the previous frame)?
 * Re-renders each suspect frame k and k-1 on a fixed renderer and reports whether they differ.
 *   npx tsx tools/dev/stale-verify.mts <suspects.json> [--base http://127.0.0.1:5264] [--q '&grain=0.6&lyrics=0']
 * suspects.json: [{ "video": "easy-3d", "w": 1920, "h": 1080, "frames": [2236, ...], "fps": 30 }]
 * Prints one line per frame: "<video> <WxH> <k> differ <mean abs diff>" (differ > 0.5 = the release's copy was stale).
 * --q: the page query the render used; the release's is &grain=0.6 (render/render.ts), a clean cut's adds &lyrics=0
 * (tools/i18n/clean.sh). Uses Chrome for Testing (render/browser.ts).
 *
 * A flag can also be the ENCODER's: the film grain changes 12 times a second (cinema.ts post(): uSeed = floor(t * 12)),
 * so three frames in five share their grain with the one before ("grain-shared"), and where the picture moves less than a
 * pixel (a slow push), x264 may code the two as one picture (a B-frame copying its P-frame). Every frame stale-scan flagged in the cadf359a
 * and cd0d1ab2 masters was grain-shared (No. 09 2014 in both aspects: F1's 0.15 m dolly moves the case's edges 0.2 px
 * a frame; a sequential render from the release lane's first frame, 1437, does not repeat it, the release's x264
 * settings on those frames do; sweep 2026-10-31). --encode tells them apart: it renders k-6..k+6 in sequence, codes
 * them with the release's x264 settings (render.ts, releaseall.sh: crf 20, preset slow, aq-mode 3, maxrate 16M) and
 * reports the coded k-1 -> k difference ("encoded"): near 0 while "differ" is > 0.5 = the encoder's copy of a
 * sub-pixel change (invisible; a re-render repeats it), not a stale grab.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'http://127.0.0.1:5264');
const q = arg('--q', '&grain=0.6');
const jobs: { video: string; w: number; h: number; frames: number[]; fps?: number }[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const encode = process.argv.includes('--encode');
/** the grain's rate (cinema.ts post(): uSeed = floor(t * 12)) */
const GRAIN_HZ = 12;
/** frames each side of k coded with it (--encode) */
const CONTEXT = 6;
// a frame as 192x108 grey bytes (ffmpeg decodes the JPEG from stdin)
const small = async (jpg: Buffer) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=192:108:flags=area,format=gray', '-f', 'rawvideo', '-'], { input: jpg, maxBuffer: 1 << 24 });
/** k-CONTEXT..k+CONTEXT rendered in sequence and coded as the release codes them; the coded k-1 -> k difference */
async function coded(page: import('playwright-core').Page, k: number, fps: number) {
  const jpgs: Buffer[] = [];
  for (let f = k - CONTEXT; f <= k + CONTEXT; f++) jpgs.push(await grab(page, f / fps, 'image/jpeg', 0.95));
  const h264 = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-x264-params', 'aq-mode=3', '-maxrate', '16M', '-bufsize', '32M', '-f', 'h264', '-'],
    { input: Buffer.concat(jpgs), maxBuffer: 1 << 28 },
  );
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-f', 'h264', '-i', '-', '-vf', 'scale=192:108:flags=area,format=gray', '-f', 'rawvideo', '-'], { input: h264, maxBuffer: 1 << 26 });
  const n = 192 * 108;
  let s = 0;
  for (let i = 0; i < n; i++) s += Math.abs(raw[CONTEXT * n + i] - raw[(CONTEXT - 1) * n + i]);
  return s / n;
}
for (const j of jobs) {
  const browser = await launch();
  try {
    const { page } = await openRenderPage(browser, base, j.video, j.w, j.h, q, true);
    const fps = j.fps ?? 30;
    for (const k of j.frames) {
      const a = await small(await grab(page, (k - 1) / fps, 'image/jpeg', 0.95));
      const b = await small(await grab(page, k / fps, 'image/jpeg', 0.95));
      let s = 0;
      for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
      const shared = Math.floor(((k - 1) / fps) * GRAIN_HZ) === Math.floor((k / fps) * GRAIN_HZ);
      let line = `${j.video} ${j.w}x${j.h} ${k} differ ${(s / a.length).toFixed(2)}${shared ? ' grain-shared' : ''}`;
      if (encode) {
        const e = await coded(page, k, fps);
        line += ` encoded ${e.toFixed(2)}${e < 0.1 && s / a.length > 0.5 ? ' (the encoder copies k-1: not a stale grab)' : ''}`;
      }
      console.log(line);
    }
  } catch (e) {
    console.log(`${j.video} ${j.w}x${j.h} ERROR ${(e as Error).message.split('\n')[0]}`);
  } finally {
    await browser.close().catch(() => {});
  }
}
process.exit(0);
