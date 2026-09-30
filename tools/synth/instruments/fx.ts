/** Transitions and sound effects: risers, impacts, data chirps, tones. */
import type { Dest, Engine } from '../core/engine.ts';
import { Biquad, SVF } from '../core/filters.ts';
import { coef, expLerp, fadeHead, fadeTail, fastTanh, midiToHz, normalizePeak, normalizePeakStereo, sin01 } from '../core/math.ts';
import { Saw } from '../core/osc.ts';

export interface RiserOpts {
  vel?: number;
  f0?: number;
  f1?: number;
  q?: number;
  /** amplitude curve exponent */
  power?: number;
  /** optional pitched sweep [fromMidi, toMidi] */
  pitched?: [number, number];
  pitchedMix?: number;
}

/** filtered-noise riser from t0 to t1 (cut at t1) */
export function riser(e: Engine, t0: number, t1: number, o: RiserOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen((t1 - t0) * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const nL = e.noise('riserL');
  const nR = e.noise('riserR');
  const q = o.q ?? 1.6;
  const fL = new SVF(sr, 300, q);
  const fR = new SVF(sr, 300, q);
  const f0 = o.f0 ?? 300;
  const f1 = o.f1 ?? 9000;
  const pw = o.power ?? 2.2;
  const pitched = o.pitched;
  const pm = o.pitchedMix ?? 0.35;
  const saws = pitched ? [new Saw(0.1), new Saw(0.45), new Saw(0.8)] : [];
  const dets = [-12, 0, 12].map((c) => Math.pow(2, c / 1200));
  const pf = new SVF(sr, 1000, 0.9);
  let dt = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    if ((i & 31) === 0) {
      const fc = expLerp(f0, f1, u);
      fL.set(fc, q);
      fR.set(fc * 1.08, q);
      if (pitched) {
        const m = pitched[0] + (pitched[1] - pitched[0]) * Math.pow(u, 1.2);
        dt = midiToHz(m) / sr;
        pf.set(Math.min(16000, midiToHz(m) * 4), 0.9);
      }
    }
    const env = Math.pow(u, pw);
    let l = fL.bpn(nL.next());
    let r = fR.bpn(nR.next());
    if (pitched) {
      let s = 0;
      for (let k = 0; k < 3; k++) s += saws[k].next(dt * dets[k]);
      const p = pf.lp(s) * pm;
      l += p;
      r += p;
    }
    L[i] = l * env;
    R[i] = r * env;
  }
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, Math.round(0.008 * sr));
  fadeTail(R, len, Math.round(0.008 * sr));
  e.addStereo(L, R, len, e.s(t0), d);
}

export interface ImpactOpts {
  vel?: number;
  fStart?: number;
  fEnd?: number;
  decay?: number;
  noise?: number;
  len?: number;
}

/** sub boom + noise burst with falling filter */
export function impact(e: Engine, t: number, o: ImpactOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen((o.len ?? 3.2) * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const nL = e.noise('impL');
  const nR = e.noise('impR');
  const fL = new SVF(sr, 5000, 0.8);
  const fR = new SVF(sr, 5000, 0.8);
  const fEnd = o.fEnd ?? 34;
  let fd = (o.fStart ?? 75) - fEnd;
  const pc = coef(0.14, sr);
  const ac = coef(o.decay ?? 0.85, sr);
  const nc = coef(0.3, sr);
  const fc = coef(0.25, sr);
  const nAmt = o.noise ?? 0.6;
  let ph = 0;
  let a = 1;
  let na = 1;
  let ff = 1;
  for (let i = 0; i < len; i++) {
    const f = fEnd + fd;
    fd *= pc;
    ph += f / sr;
    if (ph >= 1) ph -= 1;
    if ((i & 31) === 0) {
      const cf = 120 + 5000 * ff;
      fL.set(cf, 0.8);
      fR.set(cf * 1.05, 0.8);
    }
    ff *= Math.pow(fc, 1);
    const boom = fastTanh(sin01(ph) * a * 1.8);
    a *= ac;
    const l = fL.lp(nL.next()) * na * nAmt;
    const r = fR.lp(nR.next()) * na * nAmt;
    na *= nc;
    L[i] = boom + l;
    R[i] = boom + r;
  }
  fadeHead(L, len, 48);
  fadeHead(R, len, 48);
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, Math.round(0.08 * sr));
  fadeTail(R, len, Math.round(0.08 * sr));
  e.addStereo(L, R, len, e.s(t), d);
}

export interface ChirpOpts {
  vel?: number;
  f0: number;
  f1: number;
  dur: number;
  wave?: 'sine' | 'square' | 'fm';
  /** sample-and-hold factor (lo-fi) */
  hold?: number;
}

/** short digital sweep ("data chirp") */
export function chirp(e: Engine, t: number, o: ChirpOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(o.dur * sr);
  const buf = e.scratch(0, len);
  const wave = o.wave ?? 'sine';
  const hold = Math.max(1, o.hold ?? 1);
  let ph = 0;
  let mp = 0;
  let held = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const f = expLerp(o.f0, o.f1, u);
    ph += f / sr;
    let y: number;
    if (wave === 'square') y = ph - Math.floor(ph) < 0.5 ? 0.6 : -0.6;
    else if (wave === 'fm') {
      mp += (f * 1.5) / sr;
      y = sin01(ph + 0.35 * sin01(mp));
    } else y = sin01(ph);
    if (i % hold === 0) held = y;
    const env = Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.6;
    buf[i] = held * env;
  }
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, 32);
  e.addMono(buf, len, e.s(t), d);
}

/** a burst of stepped square tones (modem / data transfer) */
export function dataBurst(e: Engine, t: number, o: { vel?: number; steps: number; step?: number; pool: readonly number[] }, d: Dest): void {
  const sr = e.sr;
  const step = o.step ?? 0.011;
  const stepN = Math.round(step * sr);
  const len = e.clampLen(stepN * o.steps + 64);
  const buf = e.scratch(0, len);
  const rng = e.rng('dataBurst');
  const hp = Biquad.hp(sr, 400);
  let ph = 0;
  let f = o.pool[0];
  for (let i = 0; i < len; i++) {
    if (i % stepN === 0) f = rng.pick(o.pool);
    ph += f / sr;
    const y = ph - Math.floor(ph) < 0.5 ? 0.5 : -0.5;
    const j = i % stepN;
    const env = j < 24 ? j / 24 : j > stepN - 24 ? (stepN - j) / 24 : 1;
    buf[i] = hp.process(y) * env;
  }
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, 64);
  e.addMono(buf, len, e.s(t), d);
}

/** plain sine tone with slow fades (tinnitus / tension) */
export function tone(e: Engine, t: number, dur: number, midi: number, o: { vel?: number; fadeIn?: number; fadeOut?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(dur * sr);
  const buf = e.scratch(0, len);
  const dt = midiToHz(midi) / sr;
  const fi = Math.max(1, (o.fadeIn ?? 0.3) * sr);
  const fo = Math.max(1, (o.fadeOut ?? 0.3) * sr);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    ph += dt;
    const a = Math.min(1, i / fi, (len - i) / fo);
    buf[i] = sin01(ph) * a * (o.vel ?? 1);
  }
  e.addMono(buf, len, e.s(t), d);
}
