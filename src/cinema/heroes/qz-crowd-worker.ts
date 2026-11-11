/**
 * THE STUDIO AUDIENCE'S MESHING WORKER (internal to heroes/qz-crowd.ts): builds one sculpted piece of a member of
 * the audience off the main thread and sends its typed arrays back (qz-crowd.ts runs a small pool of these).
 */
import { buildCrowdPiece } from './qz-crowd-sculpt.ts';

self.onmessage = (e: MessageEvent<{ id: number; piece: string }>) => {
  const { id, piece } = e.data;
  try {
    const d = buildCrowdPiece(piece);
    const transfer: Transferable[] = [d.index.buffer as ArrayBuffer, ...Object.values(d.attrs).map((a) => a.array.buffer as ArrayBuffer)];
    (self as unknown as Worker).postMessage({ id, data: d }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.stack ?? err) });
  }
};
