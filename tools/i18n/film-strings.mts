/**
 * EVERY WORD ON SCREEN IN A FILM, for its translators: public/i18n/films/en/<song-id>.json.
 *
 *   npx tsx tools/i18n/film-strings.mts --static [<video id> ...]                     copy.ts only: instant, no browser
 *   nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --base http://127.0.0.1:5442 [<video id> ...] [--step 1] [--aspects landscape,portrait] [--rescan]
 *
 * --static walks each film's copy.ts exports (functions are called with sample numbers; what they return is listed with
 * its digits as {n}). --scan also plays the film at a small size with `?lang=xx-probe`, which records every string the
 * film really draws (src/cinema/kit/i18n.ts), and merges that in: where it first shows, the room it has, and words that
 * aren't in copy.ts (in heroes and sections) or that come from the lyrics. A scan's raw records stay in the main checkout's out/i18n/scan/,
 * so a merge never loses an aspect (rerun with --merge to rebuild from them).
 *
 *   npx tsx tools/i18n/film-strings.mts --missing [--lang ja,zh-Hans] [<video id> ...]     what translators still have to do
 *
 * --missing rebuilds the lists from copy.ts (and the last scans), then compares them with each language's tables, the way
 * the page looks a string up (exact, any case, patterns; _common.json; keep). It prints a count per film and language and
 * writes out/i18n/missing/<lang>/<song>.json: the strings to add, with where they show. Add them to
 * public/i18n/films/<lang>/<song>.json. Words a film added only in code (not in copy.ts) need a scan of that film first:
 *   nice -n 10 npx tsx tools/i18n/film-strings.mts --scan --rescan --base http://127.0.0.1:<port> <video id>
 *
 * The output, per string:
 *   s       the English, the table's key (digit runs as {n}, which the translation should use too)
 *   copy    its path in copy.ts ("not in copy.ts" strings have none)
 *   drawn   seen drawn in a scan: true; false: in copy.ts but never drawn (still translate it unless it's plainly not a word on screen)
 *   where   [{ section, t }]: where it shows (t -1: drawn into a texture at load, so it shows somewhere in that section)
 *   room    how much room it had: `chars` is about how many CJK characters fit where the English fits, at the same size
 *   fit     it goes through fitText: { w, h, maxSize, minSize, maxLines } (it will wrap and shrink inside that box)
 *   lyric   the same words are sung (the words in the read-along lyrics in public/lyrics/<lang>/ are the reference)
 * plus `letters`: runs of single letters drawn one at a time (a layout that breaks a string apart).
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SONGS } from '../../src/content/catalog.ts';
import { NOT_WORDS } from '../../src/cinema/kit/i18n.ts';

const root = join(import.meta.dirname, '..', '..');
/** a scan's raw records: shared by every worktree (no scan needed to rebuild a list after copy.ts changes) */
const scanDir = '/Users/intenex/code/iabied-musical/out/i18n/scan';
const argv = process.argv.slice(2);
const opt = (k: string, d: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : d);
const flag = (k: string) => argv.includes(k);
const base = opt('--base', 'http://127.0.0.1:5422');
const step = Number(opt('--step', '1'));
const aspects = opt('--aspects', 'landscape,portrait').split(',') as ('landscape' | 'portrait')[];
const VALUED = new Set(['--base', '--step', '--aspects', '--lang']);
const only = argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));

const films = SONGS.filter((s) => s.film?.score && (!only.length || only.includes(s.film.score!) || only.includes(s.id))).map((s) => ({
  song: s.id,
  video: s.film!.score!,
  short: s.film!.score!.replace(/-3d$/, ''),
}));

const DIGITS = /\d+(?:[.,:]\d+)*/g;
const LATIN = /[A-Za-zÀ-ɏ]/;
const norm = (s: string) => s.replace(DIGITS, '{n}').replace(/\s+/g, ' ').trim();
/** a real word in a string (three letters): worth building a pattern around */
const LATIN_WORD3 = /[A-Za-zÀ-ɏ]{3,}/;
/** no run of two letters anywhere: a code or a unit ("{n}A", "C{n}", "'O'"), not a word to translate */
const notAWord = (s: string) => !/[A-Za-zÀ-ɏ]{2,}/.test(s.replace(/\{[ns]\}/g, ' '));
/** holds a Latin letter of its own (the placeholders' letters don't count) */
const hasLatin = (s: string) => LATIN.test(s.replace(/\{[ns]\}/g, ' '));

interface Entry {
  s: string;
  copy?: string;
  drawn?: boolean;
  where?: { section: string; t: number }[];
  room?: { em: number; chars: number };
  fit?: { w: number; h: number; maxSize: number; minSize: number; maxLines?: number };
  lyric?: boolean;
  via?: string;
  /** a pattern's example, as drawn */
  example?: string;
}

/** strings a copy.ts export holds: path -> string */
function walkStatic(v: unknown, path: string, out: Map<string, string>, seen = new WeakSet<object>()) {
  if (typeof v === 'string') {
    if (v.trim()) out.set(path, v);
    return;
  }
  if (typeof v === 'function') {
    // templates: call with sample numbers, then strings; arity 0 too. Anything that throws is listed by its source.
    const f = v as (...a: unknown[]) => unknown;
    for (const args of [[7, 7, 7, 7], ['7', '7', '7', '7']]) {
      try {
        const r = f(...args);
        walkStatic(r, `${path}()`, out, new WeakSet());
        return;
      } catch {
        /* next */
      }
    }
    for (const m of f.toString().matchAll(/`([^`]*)`|'([^']*)'|"([^"]*)"/g)) {
      const t = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, '{s}');
      if (LATIN.test(t)) out.set(`${path}()#${out.size}`, t);
    }
    return;
  }
  if (!v || typeof v !== 'object') return;
  if (seen.has(v)) return;
  seen.add(v);
  if (Array.isArray(v)) return v.forEach((x, i) => walkStatic(x, `${path}[${i}]`, out, seen));
  if (v instanceof Map) return void [...v].forEach(([k, x]) => walkStatic(x, `${path}.${String(k)}`, out, seen));
  if (Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v) !== null) return;
  for (const [k, x] of Object.entries(v)) {
    // these fields are code unless the string plainly isn't (key: 'TRAIN', id: 'CASE 0214'): those are swapped at draw time
    const code = typeof x === 'string' && NOT_WORDS.test(k) && !(/^(id|key|file)$/.test(k) && !/^[a-z0-9_./-]+$/.test(x));
    if (!code) walkStatic(x, `${path}.${k}`, out, seen);
  }
}

const lyricWordsOf = (song: string): string[] => {
  const f = join(root, 'public/lyrics/looks', `${song}.json`);
  if (!existsSync(f)) return [];
  const d = JSON.parse(readFileSync(f, 'utf8')) as { lines: { text: string }[] };
  return d.lines.map((l) => l.text);
};

interface ScanFile {
  aspect: string;
  draws: { s: string; raw: string; via: string; where: Record<string, number>; canvas: [number, number]; em: number; px: number; fit?: Entry['fit'] & { id: string }; n: number }[];
  letters: { run: string; section: string; t: number; canvas: [number, number] }[];
  copy: [string, string][];
}

function loadScans(f: (typeof films)[number]) {
  const scans: ScanFile[] = [];
  for (const a of aspects) {
    const p = join(scanDir, `${f.video}-${a}.json`);
    if (existsSync(p)) scans.push(JSON.parse(readFileSync(p, 'utf8')));
  }
  return scans;
}

async function staticStrings(f: (typeof films)[number]) {
  const file = join(root, 'src/cinema/songs', f.short, 'copy.ts');
  const mod = (await import(file)) as Record<string, unknown>;
  // in the file's order, not the namespace's alphabetical one
  const names = [...readFileSync(file, 'utf8').matchAll(/^export const (\w+)/gm)].map((m) => m[1]);
  const paths = new Map<string, string>();
  for (const k of names) walkStatic(mod[k], k, paths);
  return paths;
}

async function build(f: (typeof films)[number]) {
  const entries = new Map<string, Entry>();
  const scans = loadScans(f);
  const paths = await staticStrings(f);
  for (const [p, raw] of paths) {
    const s = norm(raw);
    if (hasLatin(s) && !entries.has(s)) entries.set(s, { s, copy: p, drawn: false });
  }
  // what the page's walk saw: function results for real arguments. Other films' copy.ts (a borrowed hero's) only if drawn
  const elsewhere = new Map<string, string>();
  for (const sc of scans) for (const [p, raw] of sc.copy) {
    const s = norm(raw);
    if (!hasLatin(s)) continue;
    const [folder, ...rest] = p.split('/');
    if (folder !== f.short) elsewhere.set(s, p);
    else if (!entries.has(s)) entries.set(s, { s, copy: rest.join('/'), drawn: false });
  }
  const keys = [...entries.keys()];
  const low = new Map(keys.map((k) => [k.toLowerCase(), k]));
  const haystack = keys.map((k) => ` ${k.toLowerCase()} `);
  const bareKeys = keys.map((k) => k.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));
  /** the whole copy string a piece belongs to: a wrapped line, a word split off, a typewriter's first letters */
  const wholeOf = (d: string) => {
    const q = d.toLowerCase();
    const i = q.length >= 4 ? haystack.findIndex((h) => h.includes(q)) : haystack.findIndex((h) => h.includes(` ${q} `));
    return i >= 0 ? keys[i] : null;
  };
  /** a drawn string that wraps a copy string in hard-coded words ("From: HUMANITY"): its pattern ("From: {s}") */
  const asTemplate = (d: string) => {
    let best = '';
    for (const k of keys) if (k.length > best.length && LATIN_WORD3.test(k) && d.length > k.length && d.toLowerCase().includes(k.toLowerCase())) best = k;
    if (!best) return null;
    const at = d.toLowerCase().indexOf(best.toLowerCase());
    const before = d.slice(0, at);
    const after = d.slice(at + best.length);
    // only on word edges, and only if what's around it holds words of its own
    if (/[A-Za-z]$/.test(before) || /^[A-Za-z]/.test(after) || !LATIN.test(before + after)) return null;
    return `${before}{s}${after}`;
  };
  const letters = new Map<string, { run: string; section: string; t: number }>();
  for (const sc of scans) {
    for (const l of sc.letters) {
      // letters of a string that's in copy.ts are translated whole before they're split: only hard-coded ones matter
      const bare = l.run.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (bareKeys.some((k) => k.includes(bare))) continue;
      if (!letters.has(l.run)) letters.set(l.run, { run: l.run, section: l.section, t: l.t });
    }
    for (const d of sc.draws) {
      if (!hasLatin(d.s)) continue;
      const direct = entries.get(d.s) ?? (low.has(d.s.toLowerCase()) ? entries.get(low.get(d.s.toLowerCase())!) : undefined);
      const whole = direct ? null : wholeOf(d.s);
      const tpl = direct || whole ? null : asTemplate(d.s);
      let e = direct ?? (whole ? entries.get(whole) : undefined);
      if (!e && tpl) {
        e = entries.get(tpl);
        if (!e) entries.set(tpl, (e = { s: tpl, example: d.s }));
      }
      if (!e) {
        e = { s: d.s };
        if (elsewhere.has(d.s)) e.copy = elsewhere.get(d.s);
        entries.set(d.s, e);
      }
      e.drawn = true;
      e.via = e.via === 'fit' || d.via === 'fit' ? 'fit' : d.via;
      const where = (e.where ??= []);
      for (const [section, t] of Object.entries(d.where)) if (!where.some((w) => w.section === section)) where.push({ section, t });
      if (d.fit) e.fit = { w: d.fit.w, h: d.fit.h, maxSize: d.fit.maxSize, minSize: d.fit.minSize, maxLines: d.fit.maxLines };
      if (d.em && e.s === d.s && (!e.room || d.em > e.room.em)) e.room = { em: d.em, chars: Math.max(1, Math.round(d.em)) };
    }
  }
  const lyricText = ` ${lyricWordsOf(f.song).join(' ').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ')} `;
  const out = [...entries.values()].map((e) => {
    const bare = e.s.toLowerCase().replace(/\{[ns]\}/g, ' ').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (bare.length > 2 && lyricText.includes(` ${bare} `)) e.lyric = true;
    return e;
  }).filter((e) => !notAWord(e.s) || (e.copy && !/\(\)/.test(e.copy) && e.s.length > 1 && !/^\{/.test(e.s) && !/^\W*\{n\}/.test(e.s)));
  const first = (e: Entry) => {
    const ts = (e.where ?? []).map((w) => w.t).filter((t) => t >= 0);
    return ts.length ? Math.min(...ts) : e.where?.length ? 1e6 : 2e6;
  };
  const order = new Map(out.map((e, i) => [e, i]));
  out.sort((a, b) => first(a) - first(b) || order.get(a)! - order.get(b)!);
  const doc = {
    song: f.song,
    video: f.video,
    scanned: scans.map((s) => s.aspect),
    howto: 'Fill public/i18n/films/<lang>/<song>.json: { "lang", "song", "strings": { "<s>": "<translation>" }, "keep": [] }. Keep {n} and {s} where s has them. A space in a Japanese or Chinese translation marks a place the line may break and is drawn as nothing. room.chars: about how many CJK characters fit where the English fits, at the same size. fit: it wraps and shrinks inside that box (w x h px, sizes in px). keep: names or strings to leave as they are.',
    strings: out,
    letters: [...letters.values()],
  };
  const dir = join(root, 'public/i18n/films/en');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${f.song}.json`), JSON.stringify(doc, null, 1) + '\n');
  console.log(`${f.song}: ${out.length} strings (${out.filter((e) => e.drawn).length} seen drawn, ${out.filter((e) => e.drawn && !e.copy).length} not in copy.ts), ${letters.size} hard-coded letter runs, scans: ${doc.scanned.join(',') || 'none'}`);
}

async function scan(f: (typeof films)[number]) {
  const { launch, openRenderPage } = await import('../../render/browser.ts');
  const browser = await launch();
  mkdirSync(scanDir, { recursive: true });
  try {
    for (const aspect of aspects) {
      // a film already scanned stays as it is unless --rescan: a scan is expensive and only needed when a film changes much
      if (!flag('--rescan') && existsSync(join(scanDir, `${f.video}-${aspect}.json`))) continue;
      const [w, h] = aspect === 'landscape' ? [640, 360] : [360, 640];
      const t0 = Date.now();
      const { page, duration } = await openRenderPage(browser, base, f.video, w, h, '&lang=xx-probe&samples=1&grain=0');
      const res = await page.evaluate(
        async ([dur, stepS]) => {
          for (let t = 0; t < dur; t += stepS) await window.__render(t);
          return window.__i18nDump!();
        },
        [duration, step] as const,
      );
      await page.close();
      writeFileSync(join(scanDir, `${f.video}-${aspect}.json`), JSON.stringify({ aspect, ...res }));
      console.log(`${f.video} ${aspect}: ${res.draws.length} strings, ${res.letters.length} letter runs in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  } finally {
    await browser.close();
  }
}

// --report: what film code still has to do, for the film builders (strings the tables alone can't fix)
if (flag('--report')) {
  for (const f of films) {
    const p = join(root, 'public/i18n/films/en', `${f.song}.json`);
    if (!existsSync(p)) continue;
    const d = JSON.parse(readFileSync(p, 'utf8')) as { strings: Entry[]; letters: { run: string; section: string; t: number }[]; scanned: string[] };
    const notCopy = d.strings.filter((e) => e.drawn && !e.copy);
    const short = (e: Entry) => `"${e.s}" (${(e.where ?? []).slice(0, 2).map((w) => `${w.section} ${w.t}`).join(', ')})`;
    const lyric = notCopy.filter((e) => e.lyric);
    const other = notCopy.filter((e) => !e.lyric);
    console.log(`\n## ${f.song} (${f.video}; scans: ${d.scanned.join(',') || 'none'})`);
    if (lyric.length) console.log(`- from the sung lines, not in copy.ts (use filmLine(line) from kit/i18n.ts where the hero prints them): ${lyric.map(short).join('; ')}`);
    if (other.length) console.log(`- not in copy.ts (the table can translate them whole at draw time): ${other.map(short).join('; ')}`);
    if (d.letters.length) console.log(`- single letters drawn from hard-coded strings: ${d.letters.slice(0, 12).map((l) => `"${l.run.slice(0, 40)}" (${l.section} ${l.t})`).join('; ')}`);
  }
  process.exit(0);
}

// --missing: the lists, then the delta per language
if (flag('--missing')) {
  for (const f of films) await build(f);
  const langs = opt('--lang', 'ja,zh-Hans').split(',');
  const read = <T,>(p: string) => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null);
  const fold = (x: string) => x.replace(/\s+/g, ' ').trim().toLowerCase();
  let total = 0;
  for (const lang of langs) {
    type Table = { strings?: Record<string, string>; keep?: string[] };
    const common = read<Table>(join(root, 'public/i18n/films', lang, '_common.json'));
    const dir = join(root, 'out/i18n/missing', lang);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let sum = 0;
    for (const f of films) {
      const table = read<Table>(join(root, 'public/i18n/films', lang, `${f.song}.json`));
      const en = read<{ strings: Entry[] }>(join(root, 'public/i18n/films/en', `${f.song}.json`));
      const strings = { ...(common?.strings ?? {}), ...(table?.strings ?? {}) };
      const keep = new Set([...(common?.keep ?? []), ...(table?.keep ?? [])]);
      const known = new Set(Object.keys(strings).map(fold));
      const res = Object.keys(strings)
        .filter((k) => /\{(n|s)\}/.test(k))
        .map((k) => new RegExp(`^${k.replace(/\s+/g, ' ').trim().split(/(\{n\}|\{s\})/).map((x) => (x === '{n}' ? '(\\d+(?:[.,:]\\d+)*|\\{n\\})' : x === '{s}' ? '(.+?)' : x.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&'))).join('')}$`, 'i'));
      // (never seen drawn and one lowercase word: a code id, not a word)
      const miss = (en?.strings ?? []).filter((e) => !known.has(fold(e.s)) && !keep.has(e.s) && !res.some((r) => r.test(e.s)) && !(!e.drawn && /^[a-z0-9_-]+(\{n\})?$/.test(e.s)));
      if (!miss.length) continue;
      const must = miss.filter((e) => e.copy && e.drawn).length;
      sum += miss.length;
      console.log(`${lang} ${f.song}: ${miss.length} missing (${must} drawn from copy.ts; the rest not seen drawn, or draw-only, where the audit decides)`);
      writeFileSync(join(dir, `${f.song}.json`), JSON.stringify({ lang, song: f.song, add_to: `public/i18n/films/${lang}/${f.song}.json`, strings: Object.fromEntries(miss.map((e) => [e.s, ''])), context: miss }, null, 1) + '\n');
    }
    console.log(`${lang}: ${sum} missing in all${sum ? ` (lists in out/i18n/missing/${lang}/)` : ''}`);
    total += sum;
  }
  process.exit(total ? 1 : 0);
}

for (const f of films) {
  if (flag('--scan')) {
    try {
      await scan(f);
    } catch (e) {
      console.log(`FAILED scan of ${f.video}: ${String(e).split('\n')[0]}`);
    }
  }
  await build(f);
}
