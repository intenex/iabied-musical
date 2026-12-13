// coldpage.mts: does the first page of a film in a browser draw the same as that browser's later pages?
//
// usage: npx tsx tools/mvqa/coldpage.mts --video life-3d --at 20,186 [--pages 3] [--w 960 --h 540] [--q '&lang=ja']
//          [--first grown-3d@30] [--base http://127.0.0.1:5519] --out <dir>
//
// One gated browser (render/browser.ts launch()); optionally a page of another film first (--first video@t); then
// --pages fresh pages of the film, each drawing every --at time in order, closed before the next opens. Saves
// <out>/p<k>_<t>.png and prints, per time, page k against page 1: pixels over 0 and 2 levels, the max, the box.
// At most 8 frames a launch (the load rule: pages x times, plus --first). Sweep 10 round 11, the cold-page check
// (docs/progress/mv/sweep10/coldpage.md): No. 19's first page drew the linen and the floor with freshly compiled shader
// programs and its later pages with the browser's cached ones.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { grab, launch, openRenderPage } from '../../render/browser.ts';

const a = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) a.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
const video = a.get('video');
const out = a.get('out');
if (!video || !out || !a.get('at')) throw new Error('usage: --video <id> --at t1,t2 --out <dir> [--pages 3] [--w 960 --h 540] [--q ...] [--first video@t] [--base url]');
const times = a.get('at')!.split(',').map(Number);
const pages = Number(a.get('pages') ?? 3);
const w = Number(a.get('w') ?? 960), h = Number(a.get('h') ?? 540);
const q = a.get('q') ?? '';
const base = a.get('base') ?? 'http://127.0.0.1:5173';
const first = a.get('first');
const frames = pages * times.length + (first ? 1 : 0);
if (frames > 8) throw new Error(`${frames} frames: at most 8 a launch (the load rule)`);
mkdirSync(out, { recursive: true });

const raw = (f: string) => execFileSync('ffmpeg', ['-threads', '2', '-loglevel', 'error', '-i', f, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 28 });
function cmp(fa: string, fb: string) {
  const A = raw(fa), B = raw(fb);
  let n0 = 0, n2 = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let k = 0; k < A.length; k += 3) {
    const d = Math.max(Math.abs(A[k] - B[k]), Math.abs(A[k + 1] - B[k + 1]), Math.abs(A[k + 2] - B[k + 2]));
    if (d) n0++;
    if (d > mx) mx = d;
    if (d > 2) { n2++; const p = k / 3, x = p % w, y = (p / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return `>0 ${n0} >2 ${n2} max ${mx}${n2 ? ` box ${x0},${y0}-${x1},${y1}` : ''}`;
}

const browser = await launch();
const t0 = Date.now();
try {
  if (first) {
    const [fv, ft] = first.split('@');
    const { page } = await openRenderPage(browser, base, fv, w, h, q);
    await grab(page, Number(ft ?? 10));
    await page.close();
  }
  for (let k = 1; k <= pages; k++) {
    const { page } = await openRenderPage(browser, base, video, w, h, q);
    for (const t of times) writeFileSync(join(out, `p${k}_${t.toFixed(3)}.png`), await grab(page, t));
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`browser held ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const t of times) for (let k = 2; k <= pages; k++) {
  console.log(`${video} ${w}x${h} t=${t.toFixed(3)} page ${k} vs page 1: ${cmp(join(out, `p1_${t.toFixed(3)}.png`), join(out, `p${k}_${t.toFixed(3)}.png`))}`);
}
