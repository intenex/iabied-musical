// Render a code music video to MP4.
//   npx tsx render/render.ts --video grown-not-crafted [--w 1920 --h 1080] [--fps 30] [--workers 4]
//        [--from 0 --to 30] [--out out/grown-not-crafted.mp4] [--audio public/audio/x.m4a] [--crf 16]
//
// Frames are pure functions of time, so N headless pages render contiguous
// chunks in parallel, each piping JPEGs into its own ffmpeg segment; the
// segments are concatenated and muxed with the song.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { launch, openRenderPage } from './browser.ts';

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
const out = resolve(args.get('out') ?? `out/${video}_${w}x${h}.mp4`);
// the real take once there is one, else the scratch track
const audio = resolve(args.get('audio') ?? [`public/audio/${video}.m4a`, `public/audio/${video}.scratch.m4a`].find((p) => existsSync(p))!);
// one folder per run: two renders of the same film at the same size (e.g. two --from/--to chunks) used to share it and corrupt each other's segments
const tmp = resolve(`out/.tmp_${video}_${w}x${h}_${process.pid}`);
mkdirSync(dirname(out), { recursive: true });
mkdirSync(tmp, { recursive: true });

const browser = await launch();
const probe = await openRenderPage(browser, base, video, w, h, extra, true);
const duration = probe.duration;
await probe.page.close();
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
  const { page } = await openRenderPage(browser, base, video, w, h, extra, true);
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
    const t = f / fps;
    const b64 = await page.evaluate(async (tt) => {
      await window.__render(tt);
      return window.__grab('image/jpeg', 0.95);
    }, t);
    const buf = Buffer.from(b64, 'base64');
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
  await page.close();
}

await Promise.all(Array.from({ length: workers }, (_, k) => worker(k)));
await browser.close();
console.log(`\nrendered ${total} frames in ${((performance.now() - t0) / 1000).toFixed(1)}s`);

const list = join(tmp, 'list.txt');
writeFileSync(list, segs.filter(Boolean).map((s) => `file '${s}'`).join('\n'));
const concatArgs = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list];
if (existsSync(audio)) concatArgs.push('-ss', String(from), '-t', String(to - from), '-i', audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest');
concatArgs.push('-c:v', 'copy', '-movflags', '+faststart', out);
await new Promise<void>((res, rej) => spawn('ffmpeg', concatArgs, { stdio: 'inherit' }).on('close', (c) => (c === 0 ? res() : rej(new Error('concat ' + c)))));
if (!args.has('keep')) rmSync(tmp, { recursive: true, force: true });
console.log('wrote', out);
