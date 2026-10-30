/**
 * The interface's translations (src/site/copy/lang/<lang>/<file>.ts; how they apply: src/site/copy/i18n.ts):
 *   npx tsx tools/i18n/ui-skeleton.ts <lang> [--force]   write each table file with every translatable word in English
 *                                                        (existing files are kept unless --force)
 *   npx tsx tools/i18n/ui-skeleton.ts <lang> --check     list the words still in English, per file
 * Translatable: every string and function of every registered table (src/site/copy/registry.ts) except ids, links
 * and lists of ids.
 * The catalog keeps only each song's title, genre, hook, logline and its exits' labels.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { registeredCopy } from '../../src/site/copy/registry.ts';

// every copy module registers its tables when it loads (src/site/copy/registry.ts): load them all
const copyDir = join(import.meta.dirname, '..', '..', 'src/site/copy');
for (const f of readdirSync(copyDir).filter((f) => f.endsWith('.ts') && !['i18n.ts', 'tables.ts', 'registry.ts'].includes(f))) {
  await import(pathToFileURL(join(copyDir, f)).href);
}
/** each translation file's English tables (a file can gather several modules' tables) */
const TABLES: Record<string, Record<string, unknown>> = {};
for (const g of registeredCopy()) TABLES[g.file] = { ...TABLES[g.file], ...g.english };
type TableFile = string;

const root = join(import.meta.dirname, '..', '..');
const argv = process.argv.slice(2);
const lang = argv.find((a) => !a.startsWith('--'));
if (!lang) throw new Error('usage: ui-skeleton.ts <lang> [--force | --check]');
const dir = join(root, 'src/site/copy/lang', lang);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
/** keys that hold ids, links or numbers (when they hold a string or a list of strings) */
const SKIP = new Set(['id', 'href', 'slug', 'song', 'to', 'n', 'score', 'film', 'video', 'minutes', 'act', 'license']);
/** keys that hold a list of ids (skipped only when they do: "songs" can also be a label's name) */
const LISTS = new Set(['songs', 'engines', 'claims', 'dependsOn', 'doubts', 'packages', 'claimIds', 'studyIds']);
/** keys that hold a name or an id only in some tables: a doubt's second song; a credit's makers, holders and font families */
const CREDIT_ROWS = new Set(['SOUND', 'FONTS', 'CODE', 'DATA', 'TOOLS']);
const nameAt = (path: string[], k: string) =>
  (path[0] === 'DOUBTS' && k === 'also') || (CREDIT_ROWS.has(path[0]) && ['who', 'holder', 'family', 'by'].includes(k));
const SONG_KEEP = new Set(['title', 'genre', 'hook', 'logline', 'exits', 'label']);
const isLink = (s: string) => /^(https?:\/\/|\/|#|mailto:)/.test(s);

/** the translatable part of a value, or undefined */
function words(v: unknown, path: string[]): unknown {
  if (typeof v === 'function') return v;
  if (typeof v === 'string') return isLink(v) || !v.trim() ? undefined : v;
  if (Array.isArray(v)) {
    if (v.length && v.every((x) => isObj(x) && typeof x.id === 'string')) {
      const out: Obj = {};
      for (const x of v as Obj[]) {
        const w = words(x, [...path, String(x.id)]);
        if (w !== undefined && Object.keys(w as Obj).length) out[x.id as string] = w;
      }
      return Object.keys(out).length ? out : undefined;
    }
    const out = v.map((x, i) => words(x, [...path, String(i)]));
    return out.some((x) => x !== undefined) ? out.map((x) => (x === undefined ? null : x)) : undefined;
  }
  if (isObj(v)) {
    const inSongs = path[0] === 'SONGS';
    const out: Obj = {};
    for (const [k, x] of Object.entries(v)) {
      const list = Array.isArray(x) && x.every((y) => typeof y === 'string');
      const idLike = typeof x === 'string' || list;
      if (inSongs ? !SONG_KEEP.has(k) : ((SKIP.has(k) || nameAt(path, k)) && idLike) || (LISTS.has(k) && list)) continue;
      const w = words(x, [...path, k]);
      if (w !== undefined) out[k] = w;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return undefined;
}

const ind = (n: number) => '  '.repeat(n);
/** a function's source as Node prints it (esbuild's compact output), made readable again */
const pretty = (src: string) =>
  src
    .replace(/\\x([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/^\(([^)]*)\)=>/, (_, a: string) => `(${a.split(',').join(', ')}) => `)
    .replace(/^([A-Za-z_$][\w$]*)=>/, '($1) => ');
const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
function ts(v: unknown, depth: number): string {
  if (v === null) return 'undefined';
  if (typeof v === 'function') return pretty(v.toString()).replace(/\n/g, '\n' + ind(depth));
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) {
    const inner = v.map((x) => ts(x, depth + 1));
    const flat = `[${inner.join(', ')}]`;
    return flat.length < 100 && !flat.includes('\n') ? flat : `[\n${inner.map((x) => ind(depth + 1) + x).join(',\n')},\n${ind(depth)}]`;
  }
  const entries = Object.entries(v as Obj).map(([k, x]) => `${ind(depth + 1)}${key(k)}: ${ts(x, depth + 1)}`);
  return `{\n${entries.join(',\n')},\n${ind(depth)}}`;
}

if (argv.includes('--check')) {
  // what's still English: every translatable string equal to the English one
  let left = 0;
  for (const file of Object.keys(TABLES) as TableFile[]) {
    const p = join(dir, `${file}.ts`);
    if (!existsSync(p)) {
      console.log(`${file}: no file`);
      continue;
    }
    const tr = (await import(pathToFileURL(p).href)).default as Obj;
    const same: string[] = [];
    const walk = (en: unknown, t: unknown, at: string) => {
      if (typeof en === 'string') {
        if (t === undefined || t === en) same.push(`${at}: ${JSON.stringify(en).slice(0, 70)}`);
        return;
      }
      if (typeof en === 'function') {
        if (t === undefined || (typeof t === 'function' && t.toString() === en.toString())) same.push(`${at}()`);
        return;
      }
      if (isObj(en)) for (const [k, x] of Object.entries(en)) walk(x, isObj(t) ? t[k] : undefined, `${at}.${k}`);
      if (Array.isArray(en)) en.forEach((x, i) => walk(x, Array.isArray(t) ? t[i] : undefined, `${at}[${i}]`));
    };
    const en = words(TABLES[file], []) as Obj;
    for (const [k, x] of Object.entries(en)) walk(x, tr[k], k);
    left += same.length;
    console.log(`${file}: ${same.length} still English${same.length ? '\n  ' + same.slice(0, 40).join('\n  ') : ''}`);
  }
  console.log(`${left} still English`);
  process.exit(0);
}

mkdirSync(dir, { recursive: true });
for (const file of Object.keys(TABLES) as TableFile[]) {
  const p = join(dir, `${file}.ts`);
  if (existsSync(p) && !argv.includes('--force')) {
    console.log(`${lang}/${file}.ts: kept`);
    continue;
  }
  const en = words(TABLES[file], []) as Obj;
  const body = Object.entries(en)
    .map(([k, x]) => `  ${key(k)}: ${ts(x, 1)},`)
    .join('\n');
  // helpers the English functions use from their own modules
  const helpers = [
    /\bnn\(/.test(body) ? `const nn = (n: number) => String(n).padStart(2, '0');` : '',
    /\bNUMBER_WORDS\b/.test(body) ? `const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];` : '',
  ].filter(Boolean);
  writeFileSync(
    p,
    `/** ${lang}: the words of src/site/copy/${file === 'catalog' ? '../../content/catalog.ts' : file + '.ts'} (how a translation applies: src/site/copy/i18n.ts). Anything left out stays English. */\nimport type { Pack } from '../../tables.ts';\n${helpers.length ? '\n' + helpers.join('\n') + '\n' : ''}\nexport default {\n${body}\n} satisfies Pack<'${file}'>;\n`,
  );
  console.log(`${lang}/${file}.ts: written`);
}
