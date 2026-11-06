/**
 * THE GATE for a film in another language. Nothing is released until this exits 0.
 *
 *   npx tsx tools/i18n/film-audit.mts --lang ja --video hopes-3d [--step 0.5] [--base http://127.0.0.1:5442]
 *        [--aspects landscape,portrait] [--no-scan] [--no-sheets] [--cheap] [--out out/i18n/audit]
 *
 * It checks:
 *  - the table against the English list (public/i18n/films/en/<song>.json, tools/i18n/film-strings.mts): every string
 *    seen drawn has a translation, {n} and {s} are kept, no empties;
 *  - tofu: every character in the table and the lyrics is in the language's faces (tools/i18n/fonts.py's cmaps);
 *  - the film itself, played in both aspects with `?lang=<lang>&qafit=1`: English left on screen (window.__i18nLeft),
 *    text that overflows (window.__fitOverflows, kit/fit.ts).
 * It writes out/i18n/audit/<lang>/<video>/report.json and contact sheets of the frames where new words appear
 * (at most 1600x900, 960x540 cells at half size), so a reader can judge them.
 * A string in the table's "keep" is never counted as left. Exit 1 if anything fails.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { SONGS } from '../../src/content/catalog.ts';
import { LANGS } from '../../src/i18n/langs.ts';
import { launch, openRenderPage } from '../../render/browser.ts';

const root = join(import.meta.dirname, '..', '..');
const argv = process.argv.slice(2);
const opt = (k: string, d: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : d);
const flag = (k: string) => argv.includes(k);
const langId = opt('--lang', '');
const videoId = opt('--video', '');
const step = Number(opt('--step', '0.5'));
const base = opt('--base', 'http://127.0.0.1:5442');
const aspects = opt('--aspects', 'landscape,portrait').split(',');
const outRoot = opt('--out', join(root, 'out/i18n/audit'));
/** seconds between contact-sheet frames, besides frames with new words */
const SHEET_EVERY = 4;
const noSheets = flag('--no-sheets') || flag('--cheap');

const lang = LANGS.find((l) => l.id === langId);
const song = SONGS.find((s) => s.film?.score === videoId || s.id === videoId);
if (!lang || !song?.film?.score) {
  console.error('usage: film-audit.mts --lang <id> --video <video or song id>');
  process.exit(2);
}
const video = song.film.score;
const out = join(outRoot, langId, video);
mkdirSync(out, { recursive: true });

const fails: string[] = [];
const warns: string[] = [];
const fail = (s: string) => fails.push(s);
const warn = (s: string) => warns.push(s);

// ---------------------------------------------------------------- the table
const readJson = <T,>(p: string): T | null => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null);
type Table = { strings?: Record<string, string>; keep?: string[] };
const table = readJson<Table>(join(root, 'public/i18n/films', langId, `${song.id}.json`));
const common = readJson<Table>(join(root, 'public/i18n/films', langId, '_common.json'));
const strings: Record<string, string> = { ...(common?.strings ?? {}), ...(table?.strings ?? {}) };
const keep = new Set([...(common?.keep ?? []), ...(table?.keep ?? [])]);
const keepWords = new Set([...keep].flatMap((k) => k.match(/[A-Za-zÀ-ɏ]+/g) ?? []).map((w) => w.toLowerCase()));
const en = readJson<{ strings: { s: string; drawn?: boolean; copy?: string; where?: { section: string; t: number }[] }[]; letters?: { run: string; section: string; t: number }[] }>(join(root, 'public/i18n/films/en', `${song.id}.json`));
if (!table) fail(`no table: public/i18n/films/${langId}/${song.id}.json`);
if (!en) fail(`no English list: run tools/i18n/film-strings.mts for ${video}`);

const fold = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
const folded = new Set(Object.keys(strings).map(fold));
const missingDrawn: string[] = [];
const missingOther: string[] = [];
for (const e of en?.strings ?? []) {
  if (folded.has(fold(e.s)) || keep.has(e.s)) continue;
  // a draw-only entry's key is the list's best guess at a pattern: what counts for it is whether it's left on screen, below
  (e.drawn && e.copy ? missingDrawn : missingOther).push(e.s);
}
if (missingDrawn.length) fail(`${missingDrawn.length} drawn strings have no translation: ${missingDrawn.slice(0, 12).map((s) => JSON.stringify(s)).join(', ')}${missingDrawn.length > 12 ? ' ...' : ''}`);
if (missingOther.length) warn(`${missingOther.length} strings not seen drawn, or not in copy.ts, have no table entry: ${missingOther.slice(0, 8).map((s) => JSON.stringify(s)).join(', ')}${missingOther.length > 8 ? ' ...' : ''}`);
for (const [k, v] of Object.entries(strings)) {
  // (one space: drawn as nothing on purpose, for a word with no equivalent)
  if (v !== ' ' && !v?.trim()) fail(`empty translation: ${JSON.stringify(k)}`);
  const holes = (s: string) => (s.match(/\{(n|s|\d+)\}/g) ?? []).length;
  // more holes than the English has can never fill; fewer is a number written out, which is right if it never changes
  if (v && holes(v) > holes(k)) fail(`{n}/{s} added: ${JSON.stringify(k)} -> ${JSON.stringify(v)}`);
  else if (v && holes(v) < holes(k)) warn(`{n}/{s} dropped (fine only if the number never changes): ${JSON.stringify(k)} -> ${JSON.stringify(v)}`);
}

// ---------------------------------------------------------------- tofu
const lyricFile = readJson<{ lines: { text: string; units?: string[] }[] }>(join(root, 'public/lyrics', langId, `${song.id}.json`));
if (!lyricFile) warn(`no read-along lines: public/lyrics/${langId}/${song.id}.json`);
const text = new Set<string>([...Object.values(strings).join(''), ...(lyricFile?.lines ?? []).map((l) => l.text + (l.units ?? []).join('')).join('')]);
for (const ch of [...text]) if (!ch.trim()) text.delete(ch);
const fontDir = join(root, 'public/.cache/i18n-fonts');
const faces = [...new Set(Object.values(lang.film?.font3d ?? {}).map((u) => /([A-Za-z0-9]+)-\d+\.ttf$/.exec(u)?.[1] ?? ''))].filter(Boolean);
const cmaps = faces.map((f) => ({ f, cps: new Set(readJson<number[]>(join(fontDir, `${f}.cmap.json`)) ?? []) }));
const braces = /[{}]/;
for (const { f, cps } of cmaps) {
  if (!cps.size) {
    fail(`no cmap for ${f}: run tools/i18n/fonts.py`);
    continue;
  }
  const miss = [...text].filter((ch) => !cps.has(ch.codePointAt(0)!) && !braces.test(ch));
  // a missing character of the script would come from a system face (or a 3D text's network fallback): never. A symbol
  // (₂, ⅓, ✓) usually comes from the film's own face, which is tried first: check it on the sheets
  const script = miss.filter((ch) => /[\u2E80-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/.test(ch));
  if (script.length) fail(`${f} has no glyph for: ${script.join(' ')}`);
  const symbols = miss.filter((ch) => !script.includes(ch));
  if (symbols.length) warn(`${f} has no glyph for these symbols: ${symbols.join(' ')}`);
}

// ---------------------------------------------------------------- the film
interface Left { s: string; raw: string; section: string; t: number; via: string; canvas: string }
const report: Record<string, unknown> = { lang: langId, video, song: song.id, step };
const lefts = new Map<string, Left & { aspect: string }>();
const overflows = new Map<string, { id: string; text: string; need: string; aspect: string }>();
const errors: string[] = [];

if (!flag('--no-scan')) {
  const browser = await launch();
  for (const aspect of aspects) {
    // --cheap: words and overflows are the same at any size, and a quarter of the pixels costs far less on a busy machine
    const [w, h] = flag('--cheap') ? (aspect === 'landscape' ? [480, 270] : [270, 480]) : aspect === 'landscape' ? [960, 540] : [540, 960];
    const { page, duration } = await openRenderPage(browser, base, video, w, h, `&lang=${langId}&samples=1&grain=0&qafit=1`);
    page.on('pageerror', (e) => errors.push(e.message));
    const seen: { t: number; jpg: Buffer }[] = [];
    let known = 0;
    let lastGrab = -1e9;
    await page.evaluate('globalThis.__name = (f) => f');
    for (let t = 0; t < duration; t += step) {
      const n = await page.evaluate(async (tt) => {
        await window.__render(tt);
        return (window.__i18nLeft?.length ?? 0) + (window.__i18nDrawn?.() ?? 0);
      }, t);
      // a frame where new words appear, and every few seconds (most words are printed on textures at load)
      if (!noSheets && (n > known || t - lastGrab >= SHEET_EVERY)) {
        known = n;
        lastGrab = t;
        const b64 = await page.evaluate(async () => window.__grab('image/jpeg', 0.85));
        seen.push({ t, jpg: Buffer.from(b64, 'base64') });
      }
    }
    const res = await page.evaluate(() => ({ left: window.__i18nLeft ?? [], over: window.__fitOverflows ?? [], errors: [] as string[] }));
    await page.close();
    for (const l of res.left) if (!lefts.has(l.s)) lefts.set(l.s, { ...l, aspect });
    for (const o of res.over) {
      const key = `${o.id}|${o.text}`;
      if (!overflows.has(key)) overflows.set(key, { ...o, aspect });
    }
    if (!noSheets && seen.length) {
      const dir = join(out, `frames-${aspect}`);
      mkdirSync(dir, { recursive: true });
      // sheets of 12 (landscape: 4x3 of 400x225; portrait: 8x2 of 200x356... each sheet at most 1600x900)
      const cols = aspect === 'landscape' ? 4 : 8;
      const rows = aspect === 'landscape' ? 4 : 2;
      const cw = aspect === 'landscape' ? 400 : 200;
      const per = cols * rows;
      for (let i = 0; i < seen.length; i += per) {
        const page_ = seen.slice(i, i + per);
        const inputs: string[] = [];
        page_.forEach((f, k) => {
          const p = join(dir, `f${String(i + k).padStart(4, '0')}_${f.t.toFixed(1)}.jpg`);
          writeFileSync(p, f.jpg);
          inputs.push('-i', p);
        });
        const scale = page_.map((_, k) => `[${k}:v]scale=${cw}:-2[v${k}]`).join(';');
        const layout = page_.map((_, k) => `${(k % cols) * cw}_${Math.floor(k / cols) * (aspect === 'landscape' ? 225 : 356)}`).join('|');
        const stack = page_.map((_, k) => `[v${k}]`).join('');
        const sheet = join(out, `sheet-${aspect}-${String(i / per).padStart(2, '0')}.jpg`);
        const fc = page_.length > 1 ? `${scale};${stack}xstack=inputs=${page_.length}:layout=${layout}:fill=black` : `[0:v]scale=${cw}:-2`;
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', fc, '-q:v', '4', sheet]);
      }
      writeFileSync(join(dir, 'times.txt'), seen.map((f) => f.t.toFixed(1)).join('\n') + '\n');
    }
    console.log(`${video} ${aspect}: ${res.left.length} left, ${res.over.length} overflows, ${seen.length} word frames`);
  }
  await browser.close();
}

const notKept = [...lefts.values()].filter((l) => !keep.has(l.s) && !keep.has(l.raw.trim()) && !(l.raw.match(/[A-Za-zÀ-ɏ]+/g) ?? []).every((w) => keepWords.has(w.toLowerCase())));
// a single letter is an atlas's alphabet or a hard-coded label (the sheets show which); a string left in English isn't
const single = notKept.filter((l) => [...l.raw.trim()].length <= 1);
const leftList = notKept.filter((l) => [...l.raw.trim()].length > 1);
if (single.length) warn(`${single.length} single letters drawn: ${single.slice(0, 40).map((l) => l.raw.trim()).join(' ')}`);
if (leftList.length) fail(`${leftList.length} strings still in English on screen: ${leftList.slice(0, 25).map((l) => `${JSON.stringify(l.raw)} (${l.section} ${l.t})`).join(', ')}${leftList.length > 25 ? ' ...' : ''}`);
// (a few px across a drawn border on a texture is a symbol's side bearing, not a word out of its box)
const hair = (o: { need: string }) => {
  const m = /crosses the drawn border by (\d+)px/.exec(o.need);
  return !!m && Number(m[1]) <= 4;
};
const hairs = [...overflows.values()].filter(hair);
if (hairs.length) warn(`${hairs.length} texts cross a border by a few px: ${hairs.slice(0, 6).map((o) => JSON.stringify(o.text)).join(', ')}`);
const overList = [...overflows.values()].filter((o) => !hair(o));
if (overList.length) fail(`${overList.length} texts overflow: ${overList.slice(0, 15).map((o) => `${o.id}: ${JSON.stringify(o.text)} ${o.need}`).join(' | ')}${overList.length > 15 ? ' ...' : ''}`);
if (errors.length) fail(`page errors: ${errors.slice(0, 5).join(' | ')}`);

Object.assign(report, { fails, warns, left: leftList, overflow: overList, missing: missingDrawn });
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 1));
for (const w of warns) console.log(`warn: ${w}`);
for (const f of fails) console.log(`FAIL: ${f}`);
console.log(fails.length ? `FAIL ${langId} ${video}: ${fails.length} (report ${join(out, 'report.json')})` : `ok ${langId} ${video} (report ${join(out, 'report.json')})`);
process.exit(fails.length ? 1 : 0);
