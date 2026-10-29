/**
 * Is a repeated frame in a render real (the film holds) or stale (the old frame grab returned the previous frame)?
 * Re-renders each suspect frame k and k-1 on a fixed renderer and reports whether they differ.
 *   npx tsx tools/dev/stale-verify.mts <suspects.json> [--base http://127.0.0.1:5264] [--q '&grain=0.6&lyrics=0']
 * suspects.json: [{ "video": "easy-3d", "w": 1920, "h": 1080, "frames": [2236, ...], "fps": 30 }]
 * Prints one line per frame: "<video> <WxH> <k> differ <mean abs diff>" (differ > 0.5 = the release's copy was stale).
 * --q: the page query the render used; the release's is &grain=0.6 (render/render.ts), a clean cut's adds &lyrics=0
 * (tools/i18n/clean.sh). Uses Chrome for Testing (render/browser.ts).
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'http://127.0.0.1:5264');
const q = arg('--q', '&grain=0.6');
const jobs: { video: string; w: number; h: number; frames: number[]; fps?: number }[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// a frame as 192x108 grey bytes (ffmpeg decodes the JPEG from stdin)
const small = async (jpg: Buffer) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=192:108:flags=area,format=gray', '-f', 'rawvideo', '-'], { input: jpg, maxBuffer: 1 << 24 });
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
      console.log(`${j.video} ${j.w}x${j.h} ${k} differ ${(s / a.length).toFixed(2)}`);
    }
  } catch (e) {
    console.log(`${j.video} ${j.w}x${j.h} ERROR ${(e as Error).message.split('\n')[0]}`);
  } finally {
    await browser.close().catch(() => {});
  }
}
process.exit(0);
