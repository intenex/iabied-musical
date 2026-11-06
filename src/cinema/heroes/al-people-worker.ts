/**
 * THE PEOPLE'S MESHING WORKER (internal to heroes/al-people.ts, builder C, No. 16): meshes one sculpted
 * piece (or the anatomical hand) off the main thread and sends its typed arrays back. al-people-parts.ts
 * runs a small pool of these, so a page meshes its cast in parallel, once.
 */
import { buildPiece, type GeoData, type Role, type Detail } from './al-people-sculpt.ts';
import { buildPiece as buildPiece2 } from './al-people-sculpt2.ts';
import { restPose, handField, buildHandGeometry } from './ay-hand.ts';

function handData(cell: number): GeoData {
  const t0 = performance.now();
  const P = restPose();
  const g = buildHandGeometry(P, handField(P), { cell });
  const attrs: GeoData['attrs'] = {};
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO']) {
    const a = g.getAttribute(k);
    attrs[k === 'aAO' ? 'ao' : k] = { array: a.array as Float32Array, itemSize: a.itemSize };
  }
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms: performance.now() - t0 };
}

self.onmessage = (e: MessageEvent<{ id: number; gen?: 1 | 2; role: Role | 'hand'; variant: number; piece: string; detail: Detail }>) => {
  const { id, gen, role, variant, piece, detail } = e.data;
  try {
    const d = role === 'hand' ? handData(Number(piece)) : (gen === 2 ? buildPiece2 : buildPiece)(role, variant, piece, detail);
    const transfer: Transferable[] = [d.index.buffer as ArrayBuffer, ...Object.values(d.attrs).map((a) => a.array.buffer as ArrayBuffer)];
    (self as unknown as Worker).postMessage({ id, data: d }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.stack ?? err) });
  }
};
