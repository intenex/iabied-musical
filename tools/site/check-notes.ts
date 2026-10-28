/**
 * Check the songs' programme notes (src/site/copy/songs/<song-id>.ts) against their lyrics: every footnote's
 * `line` must be a sung line in songs/NN-slug/timing.json (with enough repeats for `nth`), and its `words` must
 * appear in that line. Also flags empty fields and footnotes on lines that don't exist.
 *   npx tsx tools/site/check-notes.ts [<song-id> ...]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { SongNote } from '../../src/site/copy/songs/types.ts';

const ROOT = join(import.meta.dirname, '../..');
const DIR = join(ROOT, 'src/site/copy/songs');
const want = process.argv.slice(2);
const ids = readdirSync(DIR).filter((f) => f.endsWith('.ts') && !['index.ts', 'types.ts'].includes(f)).map((f) => f.slice(0, -3))
  .filter((id) => !want.length || want.includes(id));
const songDirs = readdirSync(join(ROOT, 'songs'));
let bad = 0;
const fail = (id: string, msg: string) => { bad++; console.log(`${id}: ${msg}`); };
const norm = (s: string) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').trim();

for (const id of ids) {
  const note: SongNote = (await import(join(DIR, `${id}.ts`))).default;
  const dir = songDirs.find((d) => new RegExp(`^\\d\\d-${id}$`).test(d));
  if (!dir) { fail(id, 'no songs/NN-<id> folder'); continue; }
  const lines: { text: string }[] = JSON.parse(readFileSync(join(ROOT, 'songs', dir, 'timing.json'), 'utf8')).lines;
  if (!note.idea?.trim()) fail(id, 'idea is empty');
  if (!note.why?.trim()) fail(id, 'why is empty');
  if (!note.analogy?.length) fail(id, 'no analogy rows');
  for (const n of note.notes ?? []) {
    const hits = lines.filter((l) => norm(l.text) === norm(n.line));
    if (hits.length < (n.nth ?? 1)) { fail(id, `no sung line "${n.line}"${n.nth ? ` (occurrence ${n.nth})` : ''}`); continue; }
    if (!norm(n.line).toLowerCase().includes(norm(n.words).toLowerCase())) fail(id, `"${n.words}" isn't in "${n.line}"`);
    if (!n.gloss?.trim() || !n.book?.trim()) fail(id, `footnote on "${n.words}" lacks a gloss or a book reference`);
  }
  console.log(`${id}: ${note.analogy?.length ?? 0} analogy rows, ${note.notes?.length ?? 0} footnotes`);
}
console.log(bad ? `${bad} problem(s)` : `ok (${ids.length} songs)`);
process.exit(bad ? 1 : 0);
