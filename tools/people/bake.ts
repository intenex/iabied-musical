/**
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
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildPiece, PIECES, specFor, pieceVariant, type Role, type Detail } from '../../src/cinema/heroes/al-people-sculpt.ts';
import { SCULPT_SOURCES, sourceHash, cacheFile, encodeGeo, CACHE_DIR } from '../../src/cinema/heroes/al-people-cache.ts';
import { restPose, handField, buildHandGeometry } from '../../src/cinema/heroes/ay-hand.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const hash = sourceHash(SCULPT_SOURCES.map((p) => readFileSync(join(ROOT, p), 'utf8')));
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
const reuse = opt('--reuse');
const keep = new RegExp(opt('--keep') ?? '^$');
const reuseDir = reuse ? join(ROOT, 'public', CACHE_DIR, reuse) : null;
const args = argv as Role[];
const roles = (args.length ? args : (Object.keys(VARIANTS) as Role[])).filter((r) => r in VARIANTS);
console.log(`[bake] ${dir}`);
for (const role of roles) {
  // hero detail for the roles other films' close-ups use (the crooner; Midgley in v1; the wedding couple, the
  // technician and the official in v3)
  const details: Detail[] = ['crooner', 'midgley', 'groom', 'bride', 'technician', 'official'].includes(role) ? ['hero', 'crowd'] : ['crowd'];
  for (const detail of details)
    for (let v = 0; v < VARIANTS[role]; v++)
      for (const piece of PIECES(specFor(role, v))) {
        const pv = pieceVariant(role, v, piece);
        const file = join(dir, cacheFile(role, pv, piece, detail));
        if (existsSync(file)) continue;
        const old = reuseDir ? join(reuseDir, cacheFile(role, pv, piece, detail)) : null;
        if (old && keep.test(piece) && existsSync(old)) {
          copyFileSync(old, file);
          console.log(`[bake] ${role}/${pv} ${piece} ${detail}: reused from ${reuse}`);
          continue;
        }
        const t0 = performance.now();
        const d = buildPiece(role, pv, piece, detail);
        writeFileSync(file, new Uint8Array(encodeGeo(d)));
        console.log(`[bake] ${role}/${pv} ${piece} ${detail}: ${(performance.now() - t0).toFixed(0)} ms, ${d.attrs.position.array.length / 3} vertices`);
      }
}
if (!args.length || args.includes('hand' as Role)) {
  const file = join(dir, 'hand.bin');
  if (!existsSync(file) && reuseDir && existsSync(join(reuseDir, 'hand.bin'))) copyFileSync(join(reuseDir, 'hand.bin'), file);
  if (!existsSync(file)) {
    const P = restPose();
    const g = buildHandGeometry(P, handField(P), { cell: 0.0016 });
    const attrs: Record<string, { array: Float32Array; itemSize: number }> = {};
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO']) attrs[k === 'aAO' ? 'ao' : k] = { array: g.getAttribute(k).array as Float32Array, itemSize: g.getAttribute(k).itemSize };
    writeFileSync(file, new Uint8Array(encodeGeo({ attrs, index: g.getIndex()!.array as Uint32Array, ms: 0 })));
    console.log('[bake] hand');
  }
}
