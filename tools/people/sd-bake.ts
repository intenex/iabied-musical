/**
 * Bake No. 18's present-day bodies (heroes/sd-people-sculpt.ts, the cast in heroes/sd-people-cast.ts) into the
 * gitignored mesh cache the page fetches instead of meshing live:
 *   public/.cache/sd-people/<hash of the sculpt sources>/<body key>-<piece>-<detail>.bin
 *
 *   npx tsx tools/people/sd-bake.ts            every body the film's cast uses (the named roles, fans 0..63)
 *
 * Re-run after editing the sculpts (the hash changes, so stale files are never used). Owner: sd-d.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { sdBuildPiece, sdBodyKey } from '../../src/cinema/heroes/sd-people-sculpt.ts';
import { bakeList, sdBodyFor } from '../../src/cinema/heroes/sd-people-cast.ts';
import { sourceHash, encodeGeo } from '../../src/cinema/heroes/al-people-cache.ts';

const ROOT = join(import.meta.dirname, '..', '..');
const SOURCES = ['src/cinema/heroes/sd-people-sculpt.ts', 'src/cinema/heroes/qz-puppets-mesh.ts', 'src/cinema/heroes/pieces-sculpt.ts'];
const hash = sourceHash(SOURCES.map((p) => readFileSync(join(ROOT, p), 'utf8')));
const dir = join(ROOT, 'public', '.cache', 'sd-people', hash);
mkdirSync(dir, { recursive: true });
console.log(`[sd-bake] ${dir}`);
const seen = new Set<string>();
for (const [role, v] of bakeList()) {
  const spec = sdBodyFor(role, v);
  const key = sdBodyKey(spec);
  if (seen.has(key)) continue;
  seen.add(key);
  for (const piece of ['body', 'arms'] as const) {
    const file = join(dir, `${key}-${piece}-crowd.bin`);
    if (existsSync(file)) continue;
    const t0 = performance.now();
    const d = sdBuildPiece(spec, piece, 'crowd');
    writeFileSync(file, new Uint8Array(encodeGeo(d)));
    console.log(`[sd-bake] ${role}/${v} ${spec.top} ${piece}: ${(performance.now() - t0).toFixed(0)} ms, ${d.attrs.position.array.length / 3} vertices`);
  }
}
console.log(`[sd-bake] ${seen.size} bodies`);
