/**
 * (sweep 8) No. 16's SECOND sculpt (al-people-sculpt2.ts): as bake.ts, hard-linking what --reuse keeps, so an edit that
 * touches one piece costs only that piece on disk. `bake.ts` itself stays for gen 1 (No. 18's heads).
 *
 * Bake No. 16's people (heroes/al-people*.ts) into the gitignored mesh cache the page fetches instead of
 * meshing live: public/.cache/al-people/<hash of the sculpt sources>/<role>-<variant>-<piece>-<detail>.bin.
 *
 *   npx tsx tools/people/bake.ts                 every role, both detail levels the films use
 *   npx tsx tools/people/bake.ts crooner barber  some roles
 *
 * Re-run it after editing a sculpt (the hash changes, so stale files are never used). Owner: al-c.
 *
 *   --reuse <old hash> --keep <regex>   copy the pieces whose name matches <regex> (e.g. '^(body|arms|head|hair|brow|lid)$')
 *                                       from an older bake instead of re-meshing them: only when the edit can't have
 *                                       touched them (e.g. a change to the mouth library alone). Hands are copied too.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, linkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, PIECES, specFor, pieceVariant, type Role, type Detail } from '../../src/cinema/heroes/al-people-sculpt2.ts';
import { SCULPT_SOURCES, sourceHash, cacheFile, encodeGeo, CACHE_DIR } from '../../src/cinema/heroes/al-people-cache.ts';
import { restPose, handField, buildHandGeometry } from '../../src/cinema/heroes/ay-hand.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const hash = sourceHash(SCULPT_SOURCES.map((p) => readFileSync(join(ROOT, p.replace('al-people-sculpt.ts', 'al-people-sculpt2.ts')), 'utf8')));
const dir = join(ROOT, 'public', CACHE_DIR, hash);
mkdirSync(dir, { recursive: true });
const VARIANTS: Record<Role, number> = { crooner: 1, barber: 4, midgley: 1, photographer: 3, millionaire: 1, friend: 1, lady: 1, sailor: 3, groom: 1, bride: 1, technician: 1, official: 1 };
const argv = process.argv.slice(2);
const opt = (k: string) => {
  const i = argv.indexOf(k);
  if (i < 0) return null;
  const v = argv[i + 1];
  argv.splice(i, 2);
  return v;
};
const force = new RegExp(opt('--force') ?? '^$');
const usedOnly = argv.includes('--used');
if (usedOnly) argv.splice(argv.indexOf('--used'), 1);
const reuse = opt('--reuse');
const keep = new RegExp(opt('--keep') ?? '^$');
const reuseDir = reuse ? join(ROOT, 'public', CACHE_DIR, reuse) : null;
const args = argv as Role[];
const roles = (args.length ? args : (Object.keys(VARIANTS) as Role[])).filter((r) => r in VARIANTS);
console.log(`[bake] ${dir}`);
for (const role of roles) {
  // hero detail for the roles other films' close-ups use (the crooner; Midgley in v1; the wedding couple, the
  // technician and the official in v3)
  // --used: only what No. 16 builds (keep the old link for the rest)
  const USED: Partial<Record<Role, Detail[]>> = { crooner: ['hero'], midgley: ['hero'], technician: [], official: ['hero', 'crowd'], groom: ['hero', 'crowd'], bride: ['hero', 'crowd'] };
  const details: Detail[] = usedOnly ? (USED[role] ?? ['crowd']) : ['crooner', 'midgley', 'groom', 'bride', 'technician', 'official'].includes(role) ? ['hero', 'crowd'] : ['crowd'];
  for (const detail of details)
    for (let v = 0; v < VARIANTS[role]; v++)
      for (const piece of PIECES(specFor(role, v))) {
        const pv = pieceVariant(role, v, piece);
        const file = join(dir, cacheFile(role, pv, piece, detail));
        if (existsSync(file) && !force.test(piece)) continue;
        const old = reuseDir ? join(reuseDir, cacheFile(role, pv, piece, detail)) : null;
        if (old && keep.test(piece) && existsSync(old) && !existsSync(file)) {
          linkSync(old, file);
          console.log(`[bake] ${role}/${pv} ${piece} ${detail}: reused from ${reuse}`);
          continue;
        }
        const t0 = performance.now();
        const d = buildPiece(role, pv, piece, detail);
        // (atomic: an existing file may be a hard link shared with an older folder)
        writeFileSync(file + '.tmp', new Uint8Array(encodeGeo(d)));
        renameSync(file + '.tmp', file);
        console.log(`[bake] ${role}/${pv} ${piece} ${detail}: ${(performance.now() - t0).toFixed(0)} ms, ${d.attrs.position.array.length / 3} vertices`);
      }
}
if (!args.length || args.includes('hand' as Role)) {
  const file = join(dir, 'hand.bin');
  if (!existsSync(file) && reuseDir && existsSync(join(reuseDir, 'hand.bin'))) linkSync(join(reuseDir, 'hand.bin'), file);
  if (!existsSync(file)) {
    const P = restPose();
    const g = buildHandGeometry(P, handField(P), { cell: 0.0016 });
    const attrs: Record<string, { array: Float32Array; itemSize: number }> = {};
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO']) attrs[k === 'aAO' ? 'ao' : k] = { array: g.getAttribute(k).array as Float32Array, itemSize: g.getAttribute(k).itemSize };
    writeFileSync(file, new Uint8Array(encodeGeo({ attrs, index: g.getIndex()!.array as Uint32Array, ms: 0 })));
    console.log('[bake] hand');
  }
}
