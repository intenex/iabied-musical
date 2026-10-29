/**
 * Render the trailer's title cards (tools/trailer/cards.html) to ProRes 4444 clips with alpha.
 *   npx tsx tools/trailer/cards.ts [--aspect landscape|portrait|both] [--only id,id] [--still id:t,id:t] [--lang ja|zh-Hans]
 * Reads the cards from tools/trailer/edit.json (`cards`), writes out/trailer/cards/<id>-<aspect>.mov,
 * or with --still, PNGs to out/trailer/stills/<id>-<aspect>-<t>.png for a quick look. A caption track's look at given
 * times (trailer seconds): --spec out/trailer/<name>-captions.json --at 121,122 writes
 * out/trailer/stills/captions-<aspect>[-<lang>]-<t>.png (the overlay alone, with alpha).
 * --lang draws a translated trailer's words: a card's `i18n.<lang>` (and `i18n.<lang>.<aspect>`) goes over it and
 * the files get a -<lang> suffix; a caption track (--spec) has each line's English words swapped for its
 * translation from the site's lyric files (public/lyrics/<lang>/<song>.json, line `i`; or the line's `tr.<lang>`),
 * timed over the English words exactly as the site's read-along does (src/i18n/timing.ts).
 * Uses Chrome for Testing via render/browser.ts (never the user's Chrome).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../../render/browser.ts';
import { timeUnits, type LangFile, type LangLine } from '../../src/i18n/timing.ts';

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
const at = arg('--at')?.split(',').map(Number);
const editFile = arg('--edit') ?? 'tools/trailer/edit.json';
const lang = arg('--lang') ?? 'en';
const sfx = lang === 'en' ? '' : `-${lang}`;

const edit = JSON.parse(readFileSync(resolve(ROOT, editFile), 'utf8'));
const cards: any[] = edit.cards.filter((c: any) => !only || only.includes(c.id));
/** a card as one aspect and language draws it */
const cardFor = (c: any, a: Aspect) => { const tr = c.i18n?.[lang] ?? {}; return { ...c, ...(c[a] || {}), ...tr, ...(tr[a] || {}) }; };

/** a caption track's lines in the chosen language (English: as built, minus the lines only translations caption) */
function translate(spec: any) {
  if (lang === 'en') return { ...spec, lines: spec.lines.filter((l: any) => !l.trOnly) };
  const files = new Map<string, LangFile>();
  const file = (song: string) => {
    if (!files.has(song)) files.set(song, JSON.parse(readFileSync(resolve(ROOT, `public/lyrics/${lang}/${song}.json`), 'utf8')));
    return files.get(song)!;
  };
  const lines = spec.lines.map((l: any) => {
    const base: LangLine | undefined = l.src ? file(l.src).lines.find((x) => x.i === l.i) : undefined;
    const text = l.tr?.[lang] ?? base?.text;
    if (!text) throw new Error(`no ${lang} text for caption line ${JSON.stringify(l.words.map((w: any) => w.text).join(' '))}`);
    return { ...l, words: timeUnits({ ...(base ?? { i: l.i ?? -1 }), text, units: undefined, at: undefined, w: undefined }, l.words, lang) };
  });
  return { ...spec, lines };
}

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1920 }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(resolve(ROOT, 'tools/trailer/cards.html')).href);
await page.evaluate(() => (window as any).ready);
if (lang !== 'en') {
  // the faces for every word this run draws (cards and captions), loaded before the first frame
  const texts: string[] = [];
  const walk = (v: any) => { if (typeof v === 'string') texts.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  for (const c of cards) for (const a of aspects) walk(cardFor(c, a));
  if (specFile) walk(translate(JSON.parse(readFileSync(resolve(specFile), 'utf8'))).lines.map((l: any) => l.words.map((w: any) => w.text)));
  await page.evaluate(([l, t]) => (window as any).setLang(l, t), [lang, texts] as const);
}

const frame = async (spec: any, t: number) =>
  Buffer.from((await page.evaluate(([s, tt]) => (window as any).frame(s, tt), [spec, t] as const)).split(',')[1], 'base64');

if (specFile && specOut) {
  const spec0 = translate(JSON.parse(readFileSync(resolve(specFile), 'utf8')));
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
} else if (specFile && at) {
  mkdirSync(resolve(ROOT, 'out/trailer/stills'), { recursive: true });
  const spec0 = translate(JSON.parse(readFileSync(resolve(specFile), 'utf8')));
  for (const a of aspects) for (const t of at) {
    const [w, h] = SIZES[a];
    const out = resolve(ROOT, `out/trailer/stills/captions-${a}${sfx}-${t}.png`);
    writeFileSync(out, await frame({ ...spec0, ...(spec0[a] || {}), w, h }, t));
    console.log(out);
  }
} else if (stills) {
  mkdirSync(resolve(ROOT, 'out/trailer/stills'), { recursive: true });
  for (const { id, t } of stills) for (const a of aspects) {
    const c = edit.cards.find((x: any) => x.id === id);
    const [w, h] = SIZES[a];
    const out = resolve(ROOT, `out/trailer/stills/${id}-${a}${sfx}-${t}.png`);
    writeFileSync(out, await frame({ ...cardFor(c, a), w, h }, t));
    console.log(out);
  }
} else {
  mkdirSync(resolve(ROOT, 'out/trailer/cards'), { recursive: true });
  for (const c of cards) for (const a of aspects) {
    const [w, h] = SIZES[a];
    const spec = { ...cardFor(c, a), w, h };
    const n = Math.round(c.dur * FPS);
    const out = resolve(ROOT, `out/trailer/cards/${c.id}-${a}${sfx}.mov`);
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const png = await frame(spec, i / FPS);
      if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log(`${c.id}-${a}${sfx}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
await browser.close();
