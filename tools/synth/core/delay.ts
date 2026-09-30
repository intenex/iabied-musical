/**
 * Ping-pong delay: mono in, echoes alternate L -> R -> L ... with a band-limited
 * feedback path. Optionally feeds part of its output into a reverb send.
 */
import { OnePole } from './filters.ts';

export interface PingPongOpts {
  /** echo spacing in seconds */
  time: number;
  feedback: number;
  lp?: number;
  hp?: number;
  wet: number;
  /** fraction of the echoes sent on to `toVerb` */
  toVerb?: number;
}

export function pingPong(
  input: Float32Array,
  outL: Float32Array,
  outR: Float32Array,
  sr: number,
  o: PingPongOpts,
  toVerb?: Float32Array,
): void {
  const D = Math.max(1, Math.round(o.time * sr));
  const dl = new Float32Array(D);
  const dr = new Float32Array(D);
  const lp = new OnePole(sr, o.lp ?? 5000);
  const hp = new OnePole(sr, o.hp ?? 300);
  const fb = o.feedback;
  const wet = o.wet;
  const tv = toVerb ? (o.toVerb ?? 0) : 0;
  let idx = 0;
  const n = input.length;
  for (let i = 0; i < n; i++) {
    const yl = dl[idx];
    const yr = dr[idx];
    outL[i] += yl * wet;
    outR[i] += yr * wet;
    if (tv > 0) toVerb![i] += (yl + yr) * 0.5 * tv;
    const f = hp.hp(lp.lp(yr)) * fb;
    dl[idx] = input[i] + f;
    dr[idx] = yl;
    if (++idx >= D) idx = 0;
  }
}
