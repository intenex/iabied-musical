/**
 * Render the trailer's title cards (tools/trailer/cards.html) to ProRes 4444 clips with alpha.
 *   npx tsx tools/trailer/cards.ts [--aspect landscape|portrait|both] [--only id,id] [--still id:t,id:t]
 * Reads the cards from tools/trailer/edit.json (`cards`), writes out/trailer/cards/<id>-<aspect>.mov,
 * or with --still, PNGs to out/trailer/stills/<id>-<aspect>-<t>.png for a quick look.
 * Uses Chrome for Testing via render/browser.ts (never the user's Chrome).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../../render/browser.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const FPS = 30;
const SIZES = { landscape: [1920, 1080], portrait: [1080, 1920] } as const;
type Aspect = keyof typeof SIZES;

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const aspects: Aspect[] = (arg('--aspect') ?? 'both') === 'both' ? ['landscape', 'portrait'] : [arg('--aspect') as Aspect];
const only = arg('--only')?.split(',');
const stills = arg('--still')?.split(',').map(s => { const [id, t] = s.split(':'); return { id, t: Number(t) }; });
// --spec file.json --out file.mov: render one card spec (e.g. a whole caption track) as QuickTime RLE with alpha
const specFile = arg('--spec'), specOut = arg('--out');
const editFile = arg('--edit') ?? 'tools/trailer/edit.json';

const edit = JSON.parse(readFileSync(resolve(ROOT, editFile), 'utf8'));
const cards: any[] = edit.cards.filter((c: any) => !only || only.includes(c.id));

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve(ROOT, 'tools/trailer/cards.html')).href);
await page.evaluate(() => (window as any).ready);

const frame = async (spec: any, t: number) =>
  Buffer.from((await page.evaluate(([s, tt]) => (window as any).frame(s, tt), [spec, t] as const)).split(',')[1], 'base64');

if (specFile && specOut) {
  const spec0 = JSON.parse(readFileSync(resolve(specFile), 'utf8'));
  for (const a of aspects) {
    const [w, h] = SIZES[a];
    const spec = { ...spec0, ...(spec0[a] || {}), w, h };
    const n = Math.round(spec.dur * FPS);
    const out = specOut.replace('{aspect}', a);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'qtrle', '-pix_fmt', 'argb', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const png = await frame(spec, i / FPS);
      if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log(`${out}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
} else if (stills) {
  mkdirSync(resolve(ROOT, 'out/trailer/stills'), { recursive: true });
  for (const { id, t } of stills) for (const a of aspects) {
    const c = edit.cards.find((x: any) => x.id === id);
    const [w, h] = SIZES[a];
    const out = resolve(ROOT, `out/trailer/stills/${id}-${a}-${t}.png`);
    writeFileSync(out, await frame({ ...c, ...(c[a] || {}), w, h }, t));
    console.log(out);
  }
} else {
  mkdirSync(resolve(ROOT, 'out/trailer/cards'), { recursive: true });
  for (const c of cards) for (const a of aspects) {
    const [w, h] = SIZES[a];
    const spec = { ...c, ...(c[a] || {}), w, h };
    const n = Math.round(c.dur * FPS);
    const out = resolve(ROOT, `out/trailer/cards/${c.id}-${a}.mov`);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const png = await frame(spec, i / FPS);
      if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log(`${c.id}-${a}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
await browser.close();
