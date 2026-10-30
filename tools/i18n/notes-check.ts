/**
 * The songs' programme notes in other languages (src/site/copy/lang/<lang>/songs/<song-id>.ts; format:
 * src/i18n/notes.ts), checked against the English notes (src/site/copy/songs/<song-id>.ts):
 *   npx tsx tools/i18n/notes-check.ts [<lang>...] [--song <id>]   what's missing, stale or still English, and the
 *                                                                    script's punctuation (exit 1 on an error)
 *   npx tsx tools/i18n/notes-check.ts <lang> --skeleton [--force]   write each missing file with the English in
 *                                                                    place, ready to translate
 *   npx tsx tools/i18n/notes-check.ts <lang> --side [--song <id>]    print English and translation side by side
 * Errors: a footnote key that isn't an English footnote's (a stale or misspelled key moves nothing, it just goes
 * unused), the analogy's row count, a voice the English doesn't name, an after-the-book note without its label.
 * Warnings: a field still English, quotes or commas of the wrong script, a long run of English words (outside
 * quotation marks: English quoted on purpose, as a lyric's own words, is fine).
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { noteKey, type SongNoteTr } from '../../src/i18n/notes.ts';
import type { SongNote } from '../../src/site/copy/songs/types.ts';

const ROOT = join(import.meta.dirname, '../..');
const EN_DIR = join(ROOT, 'src/site/copy/songs');
const argv = process.argv.slice(2);
const flag = (f: string) => argv.includes(f);
const songArg = argv.includes('--song') ? argv[argv.indexOf('--song') + 1] : undefined;
const langs = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--song');
const LANGS = langs.length ? langs : ['ja', 'zh-Hans'];
const ids = readdirSync(EN_DIR)
  .filter((f) => f.endsWith('.ts') && !['index.ts', 'types.ts'].includes(f))
  .map((f) => f.slice(0, -3))
  .filter((id) => !songArg || id === songArg);

/** how a note on something after the book starts, per language (SONG_PAGE.libretto.source reads it) */
const AFTER: Record<string, string> = { ja: '本の刊行後：', 'zh-Hans': '原书出版后：' };
/** Latin words that may stand in a translation (names, model names, units) */
const LATIN_OK = /^(AI|AIs|GPT|GPT-2|Small|Bing|Sydney|Sable|Mink|Sable-mini|Galvanic|ChatGPT|DNA|CATTCA|ID|OK|CPU|GPU|LLM|Claude|Pong|Atari|NO|DELIVERIES|PS|TNT|Suno|vs|Mr|NASA|EMBL|UN|URL|Fahrenheit)$/;

const tr = (lang: string, id: string) => join(ROOT, 'src/site/copy/lang', lang, 'songs', `${id}.ts`);
const load = async <T>(p: string): Promise<T> => (await import(pathToFileURL(p).href)).default as T;
const english = async (id: string) => load<SongNote>(join(EN_DIR, `${id}.ts`));

// ------------------------------------------------------------------------------------------------ skeleton
if (flag('--skeleton')) {
  for (const lang of LANGS) {
    mkdirSync(join(ROOT, 'src/site/copy/lang', lang, 'songs'), { recursive: true });
    for (const id of ids) {
      const p = tr(lang, id);
      if (existsSync(p) && !flag('--force')) { console.log(`${lang}/songs/${id}.ts: kept`); continue; }
      const en = await english(id);
      const q = (s: string) => JSON.stringify(s);
      const out: string[] = [];
      out.push('/**');
      out.push(` * ${lang}: the programme note of src/site/copy/songs/${id}.ts (format: src/i18n/notes.ts).`);
      out.push(' * Footnotes are keyed by their English words; analogy rows follow the English order. Anything left out stays English.');
      out.push(' */');
      out.push(`import type { SongNoteTr } from '../../../../../i18n/notes.ts';`);
      out.push('');
      out.push('export default {');
      out.push(`  idea: ${q(en.idea)},`);
      out.push(`  why: ${q(en.why)},`);
      out.push('  analogy: [');
      for (const r of en.analogy) out.push(`    { inSong: ${q(r.inSong)}, inAI: ${q(r.inAI)} },`);
      out.push('  ],');
      out.push('  notes: {');
      en.notes.forEach((n, i) => {
        out.push(`    // "${n.line}"`);
        out.push(`    ${q(noteKey(en.notes, i))}: {`);
        out.push(`      gloss: ${q(n.gloss)},`);
        out.push(`      book: ${q(n.book)},`);
        out.push('    },');
      });
      out.push('  },');
      if (en.open !== undefined) out.push(`  open: ${q(en.open)},`);
      if (en.voices && Object.keys(en.voices).length) {
        out.push(`  voices: { ${Object.entries(en.voices).map(([v, name]) => `${/^[a-z]\w*$/.test(v) ? v : q(v)}: ${q(name ?? '')}`).join(', ')} },`);
      }
      out.push('} satisfies SongNoteTr;');
      writeFileSync(p, out.join('\n') + '\n');
      console.log(`${lang}/songs/${id}.ts: written`);
    }
  }
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ side by side
if (flag('--side')) {
  for (const lang of LANGS) {
    for (const id of ids) {
      if (!existsSync(tr(lang, id))) continue;
      const en = await english(id);
      const t = await load<SongNoteTr>(tr(lang, id));
      console.log(`\n=== ${lang} ${id}`);
      const pair = (k: string, e: string | undefined, x: string | undefined) => console.log(`[${k}]\n  EN ${e ?? ''}\n  ${lang === 'ja' ? 'JA' : 'ZH'} ${x ?? '(none)'}`);
      pair('idea', en.idea, t.idea);
      pair('why', en.why, t.why);
      en.analogy.forEach((r, i) => { pair(`analogy ${i + 1} song`, r.inSong, t.analogy?.[i]?.inSong); pair(`analogy ${i + 1} AI`, r.inAI, t.analogy?.[i]?.inAI); });
      en.notes.forEach((n, i) => {
        const k = noteKey(en.notes, i);
        pair(`note ${i + 1} "${n.words}" in "${n.line}"`, n.gloss, t.notes?.[k]?.gloss);
        pair(`note ${i + 1} book`, n.book, t.notes?.[k]?.book);
      });
      pair('open', en.open, t.open);
      for (const [v, name] of Object.entries(en.voices ?? {})) pair(`voice ${v}`, name, t.voices?.[v]);
    }
  }
  process.exit(0);
}

// ------------------------------------------------------------------------------------------------ check
let errors = 0, warnings = 0;
const err = (at: string, m: string) => { errors++; console.log(`  ERROR ${at}: ${m}`); };
const warn = (at: string, m: string) => { warnings++; console.log(`  warn  ${at}: ${m}`); };

/** the script's own punctuation and quotes; a long run of English words */
function lint(lang: string, at: string, text: string, en: string) {
  if (!text.trim()) return err(at, 'empty');
  if (text === en) return warn(at, 'still English');
  const cjk = '[\\u3040-\\u30ff\\u3400-\\u9fff\\uff00-\\uffef]';
  if (new RegExp(`${cjk}[,.;:!?]|[,;!?]${cjk}`).test(text)) warn(at, 'half-width punctuation beside CJK');
  if (lang === 'ja' && /[“”"]/.test(text)) warn(at, 'Japanese quotes are 「」 (or 『』 inside them)');
  if (lang === 'zh-Hans' && /[「」『』]/.test(text)) warn(at, 'mainland Chinese quotes are “” (or ‘’ inside them)');
  if (lang === 'zh-Hans' && /"/.test(text)) warn(at, 'straight quotes: use “”');
  // (English a translation quotes on purpose, the lyric's own words in quotation marks, is left alone)
  const unquoted = text.replace(/「[^」]*」|『[^』]*』|“[^”]*”|‘[^’]*’/g, '');
  const run = unquoted.match(/[A-Za-z][A-Za-z'’-]*(?:\s+[A-Za-z][A-Za-z'’-]*){3,}/g)?.filter((r) => !r.split(/\s+/).every((w) => LATIN_OK.test(w)));
  if (run?.length) warn(at, `English run: ${run.map((r) => `"${r}"`).join(', ')}`);
}

for (const lang of LANGS) {
  let files = 0;
  console.log(`\n${lang}`);
  for (const id of ids) {
    const p = tr(lang, id);
    if (!existsSync(p)) { warn(id, 'no translation yet'); continue; }
    files++;
    const en = await english(id);
    const t = await load<SongNoteTr>(p);
    lint(lang, `${id} idea`, t.idea ?? '', en.idea);
    lint(lang, `${id} why`, t.why ?? '', en.why);
    if ((t.analogy?.length ?? 0) !== en.analogy.length) err(`${id} analogy`, `${t.analogy?.length ?? 0} rows, the English has ${en.analogy.length}`);
    en.analogy.forEach((r, i) => {
      lint(lang, `${id} analogy ${i + 1} inSong`, t.analogy?.[i]?.inSong ?? '', r.inSong);
      lint(lang, `${id} analogy ${i + 1} inAI`, t.analogy?.[i]?.inAI ?? '', r.inAI);
    });
    const keys = en.notes.map((_, i) => noteKey(en.notes, i));
    for (const k of Object.keys(t.notes ?? {})) if (!keys.includes(k)) err(`${id} notes`, `"${k}" is no English footnote's words (the English: ${keys.map((x) => `"${x}"`).join(', ')})`);
    en.notes.forEach((n, i) => {
      const x = t.notes?.[keys[i]];
      lint(lang, `${id} note "${keys[i]}" gloss`, x?.gloss ?? '', n.gloss);
      lint(lang, `${id} note "${keys[i]}" book`, x?.book ?? '', n.book);
      const after = /^(?:after|outside|not in) the book/i.test(n.book);
      if (x?.book && after !== x.book.startsWith(AFTER[lang] ?? '\u0000')) err(`${id} note "${keys[i]}" book`, after ? `an after-the-book note starts "${AFTER[lang]}"` : `only an after-the-book note starts "${AFTER[lang]}"`);
    });
    if (en.open !== undefined) lint(lang, `${id} open`, t.open ?? '', en.open);
    for (const v of Object.keys(t.voices ?? {})) if (!(v in (en.voices ?? {}))) err(`${id} voices`, `"${v}" isn't a voice the English names`);
    for (const [v, name] of Object.entries(en.voices ?? {})) lint(lang, `${id} voice ${v}`, t.voices?.[v] ?? '', name ?? '');
  }
  console.log(`  ${files} of ${ids.length} songs`);
}
console.log(`\n${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
