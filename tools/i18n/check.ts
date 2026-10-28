/**
 * Check translated lyric files against the takes' timing:
 *   npx tsx tools/i18n/check.ts [lang ...] [--song <song-id>] [--show]
 * Every timing.json line must have an entry (same index, in order) with non-empty text; units must get
 * enough lit time to read. --show prints every line's units with their times (for a by-ear check).
 * Format: public/lyrics/README.md.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { timeUnits, unitsOf, type LangFile } from '../../src/i18n/timing.ts';

const root = join(import.meta.dirname, '..', '..');
const argv = process.argv.slice(2);
const flag = (k: string) => argv.includes(k);
const opt = (k: string) => (argv.indexOf(k) >= 0 ? argv[argv.indexOf(k) + 1] : undefined);
const onlySong = opt('--song');
const langs = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--song');
const all = langs.length ? langs : readdirSync(join(root, 'public/lyrics')).filter((d) => d !== 'looks' && !d.includes('.'));

const songs = readdirSync(join(root, 'songs')).filter((d) => /^\d\d-/.test(d) && existsSync(join(root, 'songs', d, 'timing.json')));
let bad = 0;
for (const lang of all) {
  let lines = 0;
  let done = 0;
  const short: string[] = [];
  for (const dir of songs) {
    const timing = JSON.parse(readFileSync(join(root, 'songs', dir, 'timing.json'), 'utf8'));
    const id: string = timing.songId;
    if (onlySong && id !== onlySong) continue;
    const p = join(root, 'public/lyrics', lang, `${id}.json`);
    if (!existsSync(p)) {
      console.log(`${lang} ${id}: MISSING`);
      bad++;
      continue;
    }
    let f: LangFile;
    try {
      f = JSON.parse(readFileSync(p, 'utf8'));
    } catch (e) {
      console.log(`${lang} ${id}: BAD JSON ${(e as Error).message}`);
      bad++;
      continue;
    }
    const tl = timing.lines as { index: number; text: string; detected?: boolean; words: { text: string; t0: number; t1: number }[] }[];
    if (f.lines.length !== tl.length) console.log(`${lang} ${id}: ${f.lines.length} lines, timing has ${tl.length}`), bad++;
    if (!f.title) console.log(`${lang} ${id}: no title`);
    tl.forEach((l, k) => {
      const e = f.lines[k];
      lines++;
      if (!e || e.i !== l.index) return console.log(`${lang} ${id} #${l.index}: entry out of order (${e?.i})`), bad++;
      if (!e.text?.trim()) {
        if (l.detected !== false) console.log(`${lang} ${id} #${l.index}: empty  (${l.text})`), bad++;
        return;
      }
      done++;
      if (e.at && e.at.length !== unitsOf(e).length) console.log(`${lang} ${id} #${l.index}: 'at' has ${e.at.length} entries for ${unitsOf(e).length} units`), bad++;
      if (/[。、]/.test(e.text)) console.log(`${lang} ${id} #${l.index}: 。 or 、 in "${e.text}" (use spaces)`);
      const ws = timeUnits(e, l.words, lang);
      const longest = Math.max(...unitsOf(e).map((u) => [...u].length));
      if (longest > 12) console.log(`${lang} ${id} #${l.index}: a ${longest}-character unit (wraps badly): "${e.text}"`);
      for (const w of ws) if (w.t1 - w.t0 < 0.12) short.push(`${id} #${l.index} "${w.text}" ${(w.t1 - w.t0).toFixed(2)}s`);
      if (flag('--show')) console.log(`${id} #${l.index} ${l.text}\n    ` + ws.map((w) => `${w.text}[${w.t0.toFixed(2)}-${w.t1.toFixed(2)}]`).join(' '));
    });
  }
  console.log(`${lang}: ${done}/${lines} lines translated; ${short.length} units under 0.12 s`);
  for (const s of short.slice(0, 12)) console.log('   short:', s);
}
process.exit(bad ? 1 : 0);
