import type { GeoData } from './al-people-sculpt.ts';

/**
 * THE PEOPLE'S BAKED MESHES (internal to heroes/al-people.ts, builder C, No. 16). Meshing the cast costs
 * seconds of CPU per figure, on every page load; `tools/people/bake.ts` writes every piece once to the
 * gitignored `public/.cache/al-people/<hash>/` and the page fetches it instead (falling back to meshing
 * live when a file is missing). The folder is named by a hash of the sculpt sources, so any edit to them
 * invalidates the cache by itself; re-run the baker after editing a sculpt:
 *
 *   npx tsx tools/people/bake.ts            (everything)
 *   npx tsx tools/people/bake.ts crooner    (one role)
 */

/** the source files whose text decides the geometry (paths from the repo root) */
export const SCULPT_SOURCES = ['src/cinema/heroes/al-people-sculpt.ts', 'src/cinema/heroes/qz-puppets-mesh.ts', 'src/cinema/heroes/pieces-sculpt.ts'];

/** FNV-1a over the sources' text (the same in Node and the browser) */
export function sourceHash(texts: string[]) {
  let h = 0x811c9dc5;
  for (const t of texts)
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  return h.toString(16).padStart(8, '0');
}

export const cacheFile = (role: string, variant: number, piece: string, detail: string) => `${role}-${variant}-${piece.replace(':', '_')}-${detail}.bin`;
export const CACHE_DIR = '.cache/al-people';

/** GeoData → one buffer: a 4-byte header length, a JSON header, then the arrays (4-byte aligned) */
export function encodeGeo(d: GeoData): ArrayBuffer {
  const parts: { name: string; arr: Float32Array | Uint16Array | Uint32Array; itemSize: number }[] = [];
  for (const [name, a] of Object.entries(d.attrs)) parts.push({ name, arr: a.array, itemSize: a.itemSize });
  parts.push({ name: '__index', arr: d.index, itemSize: 1 });
  let off = 0;
  const head: { name: string; type: string; itemSize: number; offset: number; length: number }[] = [];
  for (const p of parts) {
    const type = p.arr instanceof Float32Array ? 'f32' : p.arr instanceof Uint16Array ? 'u16' : 'u32';
    head.push({ name: p.name, type, itemSize: p.itemSize, offset: off, length: p.arr.length });
    off += Math.ceil(p.arr.byteLength / 4) * 4;
  }
  const hj = new TextEncoder().encode(JSON.stringify(head));
  const hl = Math.ceil(hj.length / 4) * 4;
  const buf = new ArrayBuffer(4 + hl + off);
  new DataView(buf).setUint32(0, hl, true);
  new Uint8Array(buf, 4, hj.length).set(hj);
  for (let i = 0; i < parts.length; i++) new Uint8Array(buf, 4 + hl + head[i].offset, parts[i].arr.byteLength).set(new Uint8Array(parts[i].arr.buffer, parts[i].arr.byteOffset, parts[i].arr.byteLength));
  return buf;
}

export function decodeGeo(buf: ArrayBuffer): GeoData {
  const hl = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)).replace(/\0+$/, '')) as { name: string; type: string; itemSize: number; offset: number; length: number }[];
  const base = 4 + hl;
  const attrs: GeoData['attrs'] = {};
  let index: Uint32Array | Uint16Array = new Uint32Array(0);
  for (const h of head) {
    const arr = h.type === 'f32' ? new Float32Array(buf, base + h.offset, h.length) : h.type === 'u16' ? new Uint16Array(buf, base + h.offset, h.length) : new Uint32Array(buf, base + h.offset, h.length);
    if (h.name === '__index') index = arr as Uint32Array | Uint16Array;
    else attrs[h.name] = { array: arr as Float32Array | Uint16Array, itemSize: h.itemSize };
  }
  return { attrs, index, ms: 0 };
}
