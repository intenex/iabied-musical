/** Polyphonic synths: detuned-saw chords (supersaw / pad / drone), pluck, FM bell. */
import type { Dest, Engine } from '../core/engine.ts';
import { Biquad, SVF } from '../core/filters.ts';
import { coef, expLerp, fadeHead, fadeTail, midiToHz, sin01 } from '../core/math.ts';
import { Pulse } from '../core/osc.ts';

export interface SawChordOpts {
  vel?: number;
  /** detuned saws per note */
  voices?: number;
  /** total detune spread in cents (outermost voice) */
  detune?: number;
  /** stereo spread of the voices 0..1 */
  width?: number;
  attack?: number;
  /** decay time constant towards sustain (0 = none) */
  decay?: number;
  sustain?: number;
  release?: number;
  /** low-pass cutoff: fixed, exp ramp to cutoffEnd over the gate, or a function of absolute time */
  cutoff?: number | ((tAbs: number) => number);
  cutoffEnd?: number;
  q?: number;
  /** filter envelope: +Hz at the attack decaying with envTau */
  envAmt?: number;
  envTau?: number;
  /** high-pass (Hz), 0 = off */
  hp?: number;
  /** add a sine at each note's fundamental (warmth), 0..1 */
  sine?: number;
  /** slow amplitude LFO */
  lfoRate?: number;
  lfoDepth?: number;
}

export function sawChord(e: Engine, t: number, dur: number, midis: readonly number[], o: SawChordOpts, d: Dest): void {
  if (!midis.length) return;
  const sr = e.sr;
  const rel = o.release ?? 0.25;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 6 * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const V = o.voices ?? 7;
  const det = o.detune ?? 22;
  const width = o.width ?? 0.8;
  const rng = e.rng('sawChord');
  let norm = 0;
  for (let ni = 0; ni < midis.length; ni++) {
    const f0 = midiToHz(midis[ni]);
    for (let v = 0; v < V; v++) {
      const sp = V === 1 ? 0 : (v / (V - 1)) * 2 - 1;
      const amp = V === 1 || Math.abs(sp) < 1e-6 ? 1 : 0.78 - 0.18 * Math.abs(sp);
      const cents = sp * det + rng.bipolar() * det * 0.08;
      const dt = (f0 * Math.pow(2, cents / 1200)) / sr;
      if (dt >= 0.45) continue;
      const pan = sp * width * (ni % 2 === 0 ? 1 : -1);
      const gl = amp * (pan > 0 ? 1 - pan : 1);
      const gr = amp * (pan < 0 ? 1 + pan : 1);
      norm += amp * amp;
      let p = rng.next();
      for (let i = 0; i < len; i++) {
        let y = 2 * p - 1;
        if (p < dt) {
          const x = p / dt;
          y -= x + x - x * x - 1;
        } else if (p > 1 - dt) {
          const x = (p - 1) / dt;
          y -= x * x + x + x + 1;
        }
        p += dt;
        if (p >= 1) p -= 1;
        L[i] += y * gl;
        R[i] += y * gr;
      }
    }
    const sn = o.sine ?? 0;
    if (sn > 0) {
      const dt = f0 / sr;
      let p = 0;
      for (let i = 0; i < len; i++) {
        const y = sin01(p) * sn * 1.4;
        p += dt;
        L[i] += y;
        R[i] += y;
      }
    }
  }
  // filter
  const q = o.q ?? 0.7;
  const fL = new SVF(sr, 1000, q);
  const fR = new SVF(sr, 1000, q);
  const cut = o.cutoff ?? 6000;
  const cutFn = typeof cut === 'function' ? cut : null;
  const c0 = typeof cut === 'number' ? cut : 1000;
  const c1 = o.cutoffEnd ?? c0;
  const envAmt = o.envAmt ?? 0;
  const ec = coef(o.envTau ?? 0.1, sr);
  let fe = 1;
  const hpOn = (o.hp ?? 0) > 0;
  const hL = hpOn ? Biquad.hp(sr, o.hp!, 0.7) : null;
  const hR = hpOn ? Biquad.hp(sr, o.hp!, 0.7) : null;
  // amplitude envelope
  const atkN = Math.max(1, Math.round((o.attack ?? 0.01) * sr));
  const sus = o.sustain ?? 1;
  const dc = (o.decay ?? 0) > 0 ? coef(o.decay!, sr) : 0;
  const rc = coef(rel, sr);
  const lfoR = o.lfoRate ?? 0;
  const lfoD = o.lfoDepth ?? 0;
  const g = (o.vel ?? 1) / Math.sqrt(Math.max(1, norm)) * 1.3;
  let amp = 0;
  let decLevel = 1;
  for (let i = 0; i < len; i++) {
    if ((i & 31) === 0) {
      let fc = cutFn ? cutFn(t + i / sr) : expLerp(c0, c1, Math.min(1, i / Math.max(1, gate)));
      fc += envAmt * fe;
      fL.set(fc, q);
      fR.set(fc, q);
    }
    fe *= ec;
    if (i < gate) {
      if (i < atkN) amp = i / atkN;
      else {
        if (dc > 0) decLevel = sus + (decLevel - sus) * dc;
        amp = dc > 0 ? decLevel : 1;
      }
    } else amp *= rc;
    let a = amp * g;
    if (lfoD > 0) a *= 1 - lfoD * (0.5 + 0.5 * Math.sin(2 * Math.PI * lfoR * (t + i / sr)));
    let l = fL.lp(L[i]);
    let r = fR.lp(R[i]);
    if (hL && hR) {
      l = hL.process(l);
      r = hR.process(r);
    }
    L[i] = l * a;
    R[i] = r * a;
  }
  fadeTail(L, len, 256);
  fadeTail(R, len, 256);
  e.addStereo(L, R, len, e.s(t), d);
}

export interface PluckOpts {
  vel?: number;
  decay?: number;
  cutoff?: number;
  envAmt?: number;
  envTau?: number;
  q?: number;
  pw?: number;
  /** FM tine layer 0..1 */
  tine?: number;
}

export function pluck(e: Engine, t: number, midi: number, o: PluckOpts, d: Dest): void {
  const sr = e.sr;
  const decay = o.decay ?? 0.2;
  const len = e.clampLen(Math.min(2.5, decay * 7) * sr);
  const buf = e.scratch(0, len);
  const f = midiToHz(midi);
  const dt = f / sr;
  const osc = new Pulse(0);
  const svf = new SVF(sr, 1000, o.q ?? 1.1);
  const base = o.cutoff ?? 600;
  const env = o.envAmt ?? 3500;
  const ec = coef(o.envTau ?? 0.05, sr);
  const ac = coef(decay, sr);
  const tine = o.tine ?? 0.3;
  const tc = coef(0.08, sr);
  let fe = 1;
  let amp = 1;
  let ta = 1;
  let tp = 0;
  const pw = o.pw ?? 0.5;
  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0) svf.set(base + env * fe, o.q ?? 1.1);
    fe *= ec;
    const sq = osc.next(dt, pw);
    tp += dt * 2;
    const tn = sin01(tp + 0.3 * ta * sin01(tp * 7)) * ta * tine;
    ta *= tc;
    buf[i] = (svf.lp(sq) * 0.8 + tn) * amp;
    amp *= ac;
  }
  fadeHead(buf, len, 48);
  fadeTail(buf, len, 256);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}

export interface BellOpts {
  vel?: number;
  ratio?: number;
  index?: number;
  idxTau?: number;
  decay?: number;
  /** warm ratio-1 FM layer (e-piano body) 0..1 */
  body?: number;
  len?: number;
}

export function fmBell(e: Engine, t: number, midi: number, o: BellOpts, d: Dest): void {
  const sr = e.sr;
  const decay = o.decay ?? 1.6;
  const len = e.clampLen((o.len ?? Math.min(6, decay * 5)) * sr);
  const buf = e.scratch(0, len);
  const f = midiToHz(midi);
  const dt = f / sr;
  const ratio = o.ratio ?? 3.5;
  const inv = 1 / (2 * Math.PI);
  let I = o.index ?? 2.5;
  const ic = coef(o.idxTau ?? 0.35, sr);
  let I2 = 1.6;
  const ic2 = coef(0.25, sr);
  const ac = coef(decay, sr);
  const body = o.body ?? 0.6;
  let amp = 1;
  let pc = 0;
  let pm = 0;
  let pm2 = 0;
  const atk = Math.round(0.002 * sr);
  for (let i = 0; i < len; i++) {
    pc += dt;
    if (pc >= 1) pc -= 1;
    pm += dt * ratio;
    if (pm >= 1) pm -= 1;
    pm2 += dt;
    if (pm2 >= 1) pm2 -= 1;
    const bell = sin01(pc + sin01(pm) * I * inv);
    const warm = sin01(pc + sin01(pm2) * I2 * inv);
    I *= ic;
    I2 *= ic2;
    const a = i < atk ? (amp * i) / atk : amp;
    buf[i] = (bell * (1 - body * 0.5) + warm * body) * a;
    amp *= ac;
  }
  fadeTail(buf, len, 512);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v * 0.7;
  e.addMono(buf, len, e.s(t), d);
}
