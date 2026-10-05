/**
 * THE PEOPLE'S MESHING WORKER, No. 18 (internal to heroes/sd-people.ts, builder D): meshes one present-day body
 * piece (heroes/sd-people-sculpt.ts › sdBuildPiece) off the main thread. sd-people-mesh.ts runs a small pool.
 */
import { sdBuildPiece, type SdBodySpec, type Detail } from './sd-people-sculpt.ts';

self.onmessage = (e: MessageEvent<{ id: number; spec: SdBodySpec; piece: 'body' | 'arms'; detail: Detail }>) => {
  const { id, spec, piece, detail } = e.data;
  try {
    const d = sdBuildPiece(spec, piece, detail);
    const transfer: Transferable[] = [d.index.buffer as ArrayBuffer, ...Object.values(d.attrs).map((a) => a.array.buffer as ArrayBuffer)];
    (self as unknown as Worker).postMessage({ id, data: d }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.stack ?? err) });
  }
};
