/**
 * Master chain: subsonic high-pass -> gain staging -> glue compressor ->
 * drive -> knee clipper -> true-peak look-ahead limiter, with the drive solved
 * iteratively to hit an integrated-loudness target.
 */
import { integratedLufs } from './analysis.ts';
import { compress, limit, truePeakDb } from './dynamics.ts';
import { Biquad } from './filters.ts';
import { db, toDb } from './math.ts';
import { kneeClip } from './saturation.ts';
import type { MasterOpts } from './song.ts';

export interface MasterResult {
  L: Float32Array;
  R: Float32Array;
  lufs: number;
  driveDb: number;
  glueGrDb: number;
  limiterGrDb: number;
  iterations: number;
  truePeakDb: number;
}

export function master(mixL: Float32Array, mixR: Float32Array, sr: number, o: MasterOpts = {}): MasterResult {
  const n = mixL.length;
  const target = o.targetLufs ?? -9.5;
  const ceiling = o.ceilingDb ?? -1;
  // subsonic / DC
  for (const ch of [mixL, mixR]) {
    Biquad.hp(sr, 25, 0.5412).run(ch);
    Biquad.hp(sr, 25, 1.3066).run(ch);
  }
  // stage to -16 LUFS so the glue compressor sees a known level
  const pre = integratedLufs(mixL, mixR, sr);
  const g0 = db(-16 - pre);
  for (let i = 0; i < n; i++) {
    mixL[i] *= g0;
    mixR[i] *= g0;
  }
  const glue = o.glue ?? { thresholdDb: -17, ratio: 2, kneeDb: 6, attackMs: 15, releaseMs: 160, detector: 'rms' as const, rmsMs: 8 };
  const glueGr = compress(mixL, mixR, sr, glue);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const scratch = { a: new Float32Array(n), b: new Float32Array(n), q: new Int32Array(n) };
  // clipper shaves transients a little above the limiter ceiling; the limiter does the rest
  const clipCeil = db(ceiling + (o.clipOverDb ?? 1.5));
  const clipKnee = clipCeil * 0.7;
  let driveDb = target + 16;
  let lufs = -Infinity;
  let limGr = 0;
  let it = 0;
  for (; it < 6; it++) {
    const g = db(driveDb);
    for (let i = 0; i < n; i++) {
      L[i] = kneeClip(mixL[i] * g, clipKnee, clipCeil);
      R[i] = kneeClip(mixR[i] * g, clipKnee, clipCeil);
    }
    limGr = limit(L, R, sr, ceiling, 4, 70, scratch).minGainDb;
    lufs = integratedLufs(L, R, sr);
    const err = target - lufs;
    if (Math.abs(err) < 0.1) break;
    driveDb += err * (it < 2 ? 1 : 0.8);
  }
  // final fades
  const fi = Math.round(0.004 * sr);
  for (let i = 0; i < fi; i++) {
    L[i] *= i / fi;
    R[i] *= i / fi;
  }
  if (o.fadeOut) {
    const a = Math.round(o.fadeOut[0] * sr);
    const b = Math.min(n, Math.round(o.fadeOut[1] * sr));
    for (let i = a; i < n; i++) {
      const u = i >= b ? 1 : (i - a) / (b - a);
      const gg = 0.5 * (1 + Math.cos(Math.PI * u));
      L[i] *= gg;
      R[i] *= gg;
    }
  }
  return { L, R, lufs, driveDb, glueGrDb: glueGr, limiterGrDb: limGr, iterations: it + 1, truePeakDb: truePeakDb(L, R) };
}

export function peakDb(L: Float32Array, R: Float32Array): number {
  let pk = 0;
  for (let i = 0; i < L.length; i++) {
    const a = Math.abs(L[i]);
    const b = Math.abs(R[i]);
    if (a > pk) pk = a;
    if (b > pk) pk = b;
  }
  return toDb(pk);
}
