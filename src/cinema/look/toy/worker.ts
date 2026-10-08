/**
 * DESIGNER TOY · THE MESHING WORKER: bakes one sculpted piece (sculpt.ts) off
 * the main thread and sends its typed arrays back. bake.ts runs a pool of these.
 */
import { buildPiece } from './sculpt.ts';
import type { CharId } from './rig.ts';

self.onmessage = (e: MessageEvent<{ id: number; char: CharId; piece: string }>) => {
  const { id, char, piece } = e.data;
  try {
    const d = buildPiece(char, piece);
    const transfer: Transferable[] = [d.index.buffer as ArrayBuffer, ...Object.values(d.attrs).map((a) => a.array.buffer as ArrayBuffer)];
    (self as unknown as Worker).postMessage({ id, data: d }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: String((err as Error)?.stack ?? err) });
  }
};
