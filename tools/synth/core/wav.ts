/** 16-bit PCM WAV writer with seeded TPDF dither. */
import { writeFileSync } from 'node:fs';
import { Rng } from './prng.ts';

export function encodeWav16(L: Float32Array, R: Float32Array, sr: number, seed = 'dither'): Buffer {
  const n = L.length;
  const ch = 2;
  const dataBytes = n * ch * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(ch, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * ch * 2, 28);
  buf.writeUInt16LE(ch * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);
  const rng = new Rng(seed);
  const pcm = new Int16Array(buf.buffer, buf.byteOffset + 44, n * ch);
  for (let i = 0; i < n; i++) {
    const dl = rng.next() - rng.next();
    const dr = rng.next() - rng.next();
    let l = Math.round(L[i] * 32767 + dl);
    let r = Math.round(R[i] * 32767 + dr);
    if (l > 32767) l = 32767;
    else if (l < -32768) l = -32768;
    if (r > 32767) r = 32767;
    else if (r < -32768) r = -32768;
    pcm[2 * i] = l;
    pcm[2 * i + 1] = r;
  }
  return buf;
}

export function writeWav16(path: string, L: Float32Array, R: Float32Array, sr: number, seed?: string): void {
  writeFileSync(path, encodeWav16(L, R, sr, seed));
}
