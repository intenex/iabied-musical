/** Bass instruments: distorted 808, driving saw bass, reese, clean sub. */
import type { Dest, Engine } from '../core/engine.ts';
import { Biquad, SVF } from '../core/filters.ts';
import { coef, fadeTail, fastTanh, midiToHz, sin01 } from '../core/math.ts';
import { Saw } from '../core/osc.ts';

export interface Bass808Opts {
  vel?: number;
  /** tanh drive (1 = clean-ish) */
  drive?: number;
  /** amplitude time constant (s) while the gate is open */
  decay?: number;
  /** downward pitch bend at the attack, semitones */
  bend?: number;
  /** portamento from this MIDI note */
  glideFrom?: number;
  glideTau?: number;
  release?: number;
  click?: number;
  /** low-pass on the distorted layer (Hz) */
  tone?: number;
  /** clean sine share 0..1 */
  clean?: number;
}

export function bass808(e: Engine, t: number, dur: number, midi: number, o: Bass808Opts, d: Dest): void {
  const sr = e.sr;
  const rel = o.release ?? 0.03;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const buf = e.scratch(0, len);
  const drv = o.drive ?? 2;
  const nrm = 1 / fastTanh(drv);
  const dc = coef(o.decay ?? 1.2, sr);
  const rc = coef(rel, sr);
  const bend = o.bend ?? 4;
  const bc = coef(0.04, sr);
  const g0 = o.glideFrom !== undefined ? o.glideFrom - midi : 0;
  const gc = coef(o.glideTau ?? 0.05, sr);
  const lp = Biquad.lp(sr, o.tone ?? 2600, 0.7);
  const clean = o.clean ?? 0.55;
  const atk = Math.round(0.0015 * sr);
  let bendAmt = bend;
  let glide = g0;
  let ph = 0;
  let amp = 1;
  let dt = midiToHz(midi) / sr;
  let ca = o.click ?? 0.15;
  const cc = coef(0.003, sr);
  let cph = 0;
  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0) dt = midiToHz(midi + bendAmt + glide) / sr;
    bendAmt *= bc;
    glide *= gc;
    ph += dt;
    if (ph >= 1) ph -= 1;
    if (i < gate) amp *= dc;
    else amp *= rc;
    const a = i < atk ? (amp * i) / atk : amp;
    const s = sin01(ph);
    const dist = lp.process(fastTanh(s * drv * a) * nrm);
    cph += 1100 / sr;
    const click = sin01(cph) * ca;
    ca *= cc;
    buf[i] = s * a * clean + dist * (1 - clean) + click;
  }
  fadeTail(buf, len, Math.round(0.005 * sr));
  const v = o.vel ?? 1;
  if (v !== 1) for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}

export interface SawBassOpts {
  vel?: number;
  cutoff?: number;
  envAmt?: number;
  envTau?: number;
  q?: number;
  drive?: number;
  sub?: number;
  detune?: number;
  release?: number;
  attack?: number;
}

export function sawBass(e: Engine, t: number, dur: number, midi: number, o: SawBassOpts, d: Dest): void {
  const sr = e.sr;
  const rel = o.release ?? 0.03;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const buf = e.scratch(0, len);
  const f = midiToHz(midi);
  const det = Math.pow(2, (o.detune ?? 7) / 1200);
  const s1 = new Saw(0.1);
  const s2 = new Saw(0.6);
  const dt1 = (f / det) / sr;
  const dt2 = (f * det) / sr;
  const dts = f / 2 / sr;
  let sp = 0;
  const svf = new SVF(sr, o.cutoff ?? 200, o.q ?? 0.9);
  const base = o.cutoff ?? 200;
  const env = o.envAmt ?? 1500;
  const ec = coef(o.envTau ?? 0.07, sr);
  const drv = o.drive ?? 1.6;
  const nrm = 1 / fastTanh(drv);
  const sub = o.sub ?? 0.55;
  const atkN = Math.max(1, Math.round((o.attack ?? 0.003) * sr));
  const rc = coef(rel, sr);
  let fe = 1;
  let amp = 0;
  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0) svf.set(base + env * fe, o.q ?? 0.9);
    fe *= ec;
    const x = (s1.next(dt1) + s2.next(dt2)) * 0.5;
    const y = fastTanh(svf.lp(x) * drv) * nrm;
    sp += dts;
    if (sp >= 1) sp -= 1;
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    buf[i] = (y * 0.8 + sin01(sp) * sub) * amp;
  }
  fadeTail(buf, len, 64);
  const v = o.vel ?? 1;
  if (v !== 1) for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}

export interface ReeseOpts {
  vel?: number;
  detune?: number;
  cutoff?: number;
  /** filter LFO rate (Hz), phase locked to absolute time */
  lfoRate?: number;
  /** LFO depth in octaves */
  lfoDepth?: number;
  q?: number;
  drive?: number;
  hp?: number;
  release?: number;
  glideFrom?: number;
}

/** detuned-saw reese, stereo, high-passed so the 808 owns the sub */
export function reese(e: Engine, t: number, dur: number, midi: number, o: ReeseOpts, d: Dest): void {
  const sr = e.sr;
  const rel = o.release ?? 0.05;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const det = o.detune ?? 16;
  const a = new Saw(0.13);
  const b = new Saw(0.52);
  const c = new Saw(0.87);
  const fL = new SVF(sr, 600, o.q ?? 1.3);
  const fR = new SVF(sr, 600, o.q ?? 1.3);
  const hpL = Biquad.hp(sr, o.hp ?? 130, 0.7);
  const hpR = Biquad.hp(sr, o.hp ?? 130, 0.7);
  const drv = o.drive ?? 3;
  const nrm = 1 / fastTanh(drv);
  const cut = o.cutoff ?? 650;
  const rate = o.lfoRate ?? 0.5;
  const depth = o.lfoDepth ?? 1.4;
  const rc = coef(rel, sr);
  const atkN = Math.round(0.004 * sr);
  let glide = o.glideFrom !== undefined ? o.glideFrom - midi : 0;
  const gc = coef(0.05, sr);
  let dA = 0;
  let dB = 0;
  let dC = 0;
  let amp = 0;
  for (let i = 0; i < len; i++) {
    if ((i & 15) === 0) {
      const f = midiToHz(midi + glide);
      dA = (f * Math.pow(2, -det / 1200)) / sr;
      dB = (f * Math.pow(2, det / 1200)) / sr;
      dC = (f * 2 * Math.pow(2, 3 / 1200)) / sr;
      const tAbs = t + i / sr;
      const lfo = 0.5 + 0.5 * Math.sin(2 * Math.PI * rate * tAbs);
      const fc = cut * Math.pow(2, depth * lfo);
      fL.set(fc, o.q ?? 1.3);
      fR.set(fc * 1.07, o.q ?? 1.3);
    }
    glide *= gc;
    const sa = a.next(dA);
    const sb = b.next(dB);
    const sc = c.next(dC) * 0.35;
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    const l = fastTanh(fL.lp(sa + sc) * drv) * nrm;
    const r = fastTanh(fR.lp(sb + sc) * drv) * nrm;
    L[i] = hpL.process(l) * amp;
    R[i] = hpR.process(r) * amp;
  }
  fadeTail(L, len, 64);
  fadeTail(R, len, 64);
  const v = o.vel ?? 1;
  if (v !== 1)
    for (let i = 0; i < len; i++) {
      L[i] *= v;
      R[i] *= v;
    }
  e.addStereo(L, R, len, e.s(t), d);
}

/** clean sine sub with soft attack/release */
export function sub(e: Engine, t: number, dur: number, midi: number, o: { vel?: number; attack?: number; release?: number }, d: Dest): void {
  const sr = e.sr;
  const rel = o.release ?? 0.2;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 6 * sr);
  const buf = e.scratch(0, len);
  const dt = midiToHz(midi) / sr;
  const atkN = Math.max(1, Math.round((o.attack ?? 0.02) * sr));
  const rc = coef(rel, sr);
  let ph = 0;
  let amp = 0;
  for (let i = 0; i < len; i++) {
    ph += dt;
    if (ph >= 1) ph -= 1;
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    buf[i] = sin01(ph) * amp;
  }
  fadeTail(buf, len, 256);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}
