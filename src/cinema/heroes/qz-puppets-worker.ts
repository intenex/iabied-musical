/**
 * THE PUPPETS' MESHING WORKER (internal to heroes/qz-puppets.ts, builder B):
 * builds one sculpted piece (or the anatomical hand) off the main thread and
 * sends its typed arrays back. qz-puppets-parts.ts runs a small pool of these
 * so a page meshes both puppets in parallel, once.
 */
import { buildPiece, type GeoData, type Kind } from './qz-puppets-sculpt.ts';
import { restPose, handField, buildHandGeometry } from './ay-hand.ts';

function handData(cell: number): GeoData {
  const t0 = performance.now();
  const P = restPose();
  const g = buildHandGeometry(P, handField(P), { cell });
  const keep = ['position', 'normal', 'skinIndex', 'skinWeight', 'aAO'];
  const attrs: GeoData['attrs'] = {};
  for (const k of keep) {
    const a = g.getAttribute(k);
    attrs[k === 'aAO' ? 'ao' : k] = { array: a.array as Float32Array, itemSize: a.itemSize };
  }
  return { attrs, index: g.getIndex()!.array as Uint32Array, ms: performance.now() - t0 };
}

self.onmessage = (e: MessageEvent<{ id: number; kind: Kind | 'hand'; piece: string }>) => {
  const { id, kind, piece } = e.data;
  try {
    const d = kind === 'hand' ? handData(Number(piece)) : buildPiece(kind, piece);
    const transfer: Transferable[] = [d.index.buffer as ArrayBuffer, ...Object.values(d.attrs).map((a) => a.array.buffer as ArrayBuffer)];
    (self as unknown as Worker).postMessage({ id, data: d }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.stack ?? err) });
  }
};
