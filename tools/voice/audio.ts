/**
 * Small ffmpeg/ffprobe helpers for the voice tool: decode to float PCM, write
 * WAV, measure loudness, find silences, encode the scene's AAC.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const SR = 44100;

function run(cmd: string, args: string[], opts: { binary?: boolean } = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 30, encoding: opts.binary ? 'buffer' : 'utf8' });
  if (r.error) throw r.error;
  if (r.status !== 0) {
    const err = Buffer.isBuffer(r.stderr) ? r.stderr.toString() : r.stderr;
    throw new Error(`${cmd} ${args.join(' ')} failed (${r.status}):\n${String(err).slice(-1500)}`);
  }
  return r;
}

/** decode any audio file to interleaved float32 at 44.1 kHz */
export function decode(path: string, opts: { channels?: 1 | 2; start?: number; duration?: number } = {}): Float32Array {
  const args = ['-v', 'error', '-nostdin'];
  if (opts.start) args.push('-ss', opts.start.toFixed(6));
  args.push('-i', path);
  if (opts.duration) args.push('-t', opts.duration.toFixed(6));
  args.push('-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', String(opts.channels ?? 1), '-ar', String(SR), 'pipe:1');
  const out = run('ffmpeg', args, { binary: true }).stdout as Buffer;
  const copy = new Uint8Array(out.byteLength);
  copy.set(out);
  return new Float32Array(copy.buffer, 0, copy.byteLength >> 2);
}

/** write interleaved float32 samples as a 32-bit float WAV */
export function writeWav(path: string, data: Float32Array, channels: number, rate = SR) {
  mkdirSync(dirname(path), { recursive: true });
  const bytes = data.length * 4;
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + bytes, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); // IEEE float
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * 4, 28);
  h.writeUInt16LE(channels * 4, 32);
  h.writeUInt16LE(32, 34);
  h.write('data', 36);
  h.writeUInt32LE(bytes, 40);
  writeFileSync(path, Buffer.concat([h, Buffer.from(data.buffer, data.byteOffset, bytes)]));
}

/** EBU R128 integrated loudness (LUFS), loudness range and true-ish peak (dBFS) */
export function loudness(path: string): { I: number; LRA: number; peak: number } {
  const r = run('ffmpeg', ['-v', 'info', '-nostdin', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const s = String(r.stderr);
  const sum = s.slice(s.lastIndexOf('Summary:'));
  const num = (re: RegExp) => {
    const m = re.exec(sum);
    return m ? Number(m[1]) : NaN;
  };
  return { I: num(/I:\s+(-?[\d.]+|-inf)\s+LUFS/), LRA: num(/LRA:\s+(-?[\d.]+)\s+LU/), peak: num(/Peak:\s+(-?[\d.]+|-inf)\s+dBFS/) };
}

/** the loudest EBU R128 momentary loudness (400 ms window) in a file, LUFS */
export function momentaryMax(path: string): number {
  const r = run('ffmpeg', ['-v', 'info', '-nostdin', '-i', path, '-af', 'ebur128', '-f', 'null', '-']);
  let max = -Infinity;
  for (const m of String(r.stderr).matchAll(/\bM:\s*(-?[\d.]+)/g)) max = Math.max(max, Number(m[1]));
  return Number.isFinite(max) ? max : -70;
}

/** [start, end] silences longer than `minDur` below `noiseDb` (ffmpeg silencedetect) */
export function silences(path: string, noiseDb = -40, minDur = 0.08): { start: number; end: number }[] {
  const r = run('ffmpeg', ['-v', 'info', '-nostdin', '-i', path, '-af', `silencedetect=n=${noiseDb}dB:d=${minDur}`, '-f', 'null', '-']);
  const out: { start: number; end: number }[] = [];
  let open: number | undefined;
  for (const line of String(r.stderr).split('\n')) {
    const a = /silence_start:\s*(-?[\d.]+)/.exec(line);
    if (a) open = Math.max(0, Number(a[1]));
    const b = /silence_end:\s*(-?[\d.]+)/.exec(line);
    if (b) {
      out.push({ start: open ?? 0, end: Number(b[1]) });
      open = undefined;
    }
  }
  if (open !== undefined) out.push({ start: open, end: Infinity });
  return out;
}

export function probeDuration(path: string): number {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path]);
  return Number(String(r.stdout).trim());
}

/** AAC 192k 44.1 kHz in an .m4a, web-streamable */
export function encodeM4a(wav: string, out: string) {
  mkdirSync(dirname(out), { recursive: true });
  run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '192k', '-ar', String(SR), '-movflags', '+faststart', out]);
}

export function toWav(input: string, out: string) {
  mkdirSync(dirname(out), { recursive: true });
  run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', input, '-ac', '1', '-ar', String(SR), out]);
}

export function say(voice: string, text: string, out: string, rate?: number) {
  mkdirSync(dirname(out), { recursive: true });
  const args = ['-v', voice, '-o', out];
  if (rate) args.push('-r', String(Math.round(rate)));
  args.push('--', text);
  run('say', args);
}

export const db = (x: number) => 20 * Math.log10(Math.max(1e-9, x));
export const undb = (d: number) => Math.pow(10, d / 20);

/** RMS per frame (mono) */
export function frameRms(x: Float32Array, frame = Math.round(SR * 0.01)): Float32Array {
  const n = Math.ceil(x.length / frame);
  const out = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0;
    const a = f * frame;
    const b = Math.min(x.length, a + frame);
    for (let i = a; i < b; i++) s += x[i] * x[i];
    out[f] = Math.sqrt(s / Math.max(1, b - a));
  }
  return out;
}
