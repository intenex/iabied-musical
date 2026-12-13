// Grab stills at specific times (seconds or bar:beat) for review.
//   npx tsx render/frames.ts --video grown-not-crafted --at 11,b24,b33.5 --out /tmp/frames [--w 1920 --h 1080] [--sheet]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launch, openRenderPage, grab } from './browser.ts';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) {
    const next = process.argv[i + 1];
    if (!next || next.startsWith('--')) args.set(a.slice(2), 'true');
    else {
      args.set(a.slice(2), next);
      i++;
    }
  }
}
const video = args.get('video') ?? 'grown-not-crafted';
const w = Number(args.get('w') ?? 1920);
const h = Number(args.get('h') ?? 1080);
const out = args.get('out') ?? './out/frames';
const base = args.get('base') ?? 'http://127.0.0.1:5178';
const bpm = Number(args.get('bpm') ?? 128);
const at = (args.get('at') ?? '0').split(',').map((s) => {
  if (s.startsWith('b')) return (Number(s.slice(1)) * 4 * 60) / bpm;
  return Number(s);
});
mkdirSync(out, { recursive: true });
const fileAt = (t: number) => join(out, `${video}_${t.toFixed(3).padStart(8, '0')}.png`);
// a stale PNG from an earlier run must never pass for this run's frame
for (const t of at) rmSync(fileAt(t), { force: true });

let browser = await launch();
const files: string[] = [];
let ok = false;
// dev-server hot reloads can destroy the page mid-run; reopen and retry
for (let attempt = 0; attempt < 6; attempt++) {
  try {
    await new Promise((r) => setTimeout(r, Math.min(attempt, 3) * 2000));
    // --lab <name> renders a look-dev lab instead of a video; --q adds raw query params
    // (an empty `--q ""` parses as the bare flag 'true': that is no query)
    const q = args.get('q');
    const extra = (args.get('lab') ? `&lab=${args.get('lab')}` : '') + (q && q !== 'true' ? q : '');
    const { page } = await openRenderPage(browser, base, video, w, h, extra);
    files.length = 0;
    for (const t of at) {
      const t0 = performance.now();
      const png = await grab(page, t);
      const f = fileAt(t);
      writeFileSync(f, png);
      files.push(f);
      console.log(f, `${(performance.now() - t0).toFixed(0)}ms`);
    }
    ok = true;
    break;
  } catch (e) {
    console.log('retrying after:', String(e).split('\n')[0]);
    // the load gate closes a browser whose page stopped answering: the next attempt needs a new one
    if (!browser.isConnected()) browser = await launch();
  }
}
await browser.close();
if (!ok) {
  console.error('FAILED: frames not rendered after 6 attempts');
  process.exit(1);
}
if (args.has('sheet') && files.length > 1) {
  const cols = Math.min(4, files.length);
  const sheet = join(out, `${video}_sheet.jpg`);
  const inputs = files.flatMap((f) => ['-i', f]);
  const rows = Math.ceil(files.length / cols);
  const n = files.length;
  const layout = files.map((_, i) => `${(i % cols) === 0 ? '0' : Array.from({ length: i % cols }, (_, k) => `w${k}`).join('+')}_${Math.floor(i / cols) === 0 ? '0' : Array.from({ length: Math.floor(i / cols) }, (_, k) => `h${k}`).join('+')}`).join('|');
  const scaled = files.map((_, i) => `[${i}:v]scale=960:-1[v${i}]`).join(';');
  const stack = files.map((_, i) => `[v${i}]`).join('');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', `${scaled};${stack}xstack=inputs=${n}:layout=${layout}:fill=black`, '-q:v', '3', sheet]);
  console.log('sheet', sheet, rows);
}
