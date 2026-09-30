/** Synthesized drums and mechanical percussion (typewriter). */
import type { Dest, Engine } from '../core/engine.ts';
import { Biquad, SVF } from '../core/filters.ts';
import { coef, expLerp, fadeHead, fadeTail, fastTanh, normalizePeak, normalizePeakStereo, sin01 } from '../core/math.ts';

// ---------------------------------------------------------------------------
// Kick

export interface KickOpts {
  vel?: number;
  /** resting pitch (Hz) */
  fEnd?: number;
  /** start pitch of the sweep (Hz) */
  fStart?: number;
  pitchTau?: number;
  /** amplitude time constant (s) */
  decay?: number;
  len?: number;
  drive?: number;
  click?: number;
}

export function kick(e: Engine, t: number, o: KickOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen((o.len ?? 0.55) * sr);
  const buf = e.scratch(0, len);
  const fEnd = o.fEnd ?? 45;
  let fd = (o.fStart ?? 200) - fEnd;
  const pc = coef(o.pitchTau ?? 0.03, sr);
  const ac = coef(o.decay ?? 0.22, sr);
  const drv = o.drive ?? 1.8;
  const norm = 1 / fastTanh(drv);
  const nz = e.noise('kick-click');
  let ca = o.click ?? 0.3;
  const cc = coef(0.0016, sr);
  const atk = Math.max(1, Math.round(0.0005 * sr));
  let ph = 0;
  let amp = 1;
  let prev = 0;
  // a second, slower amplitude stage keeps some sustain in the body
  let amp2 = 1;
  const ac2 = coef((o.decay ?? 0.22) * 2.2, sr);
  for (let i = 0; i < len; i++) {
    const f = fEnd + fd;
    fd *= pc;
    ph += f / sr;
    if (ph >= 1) ph -= 1;
    const body = sin01(ph) * (0.75 * amp + 0.25 * amp2);
    amp *= ac;
    amp2 *= ac2;
    const n = nz.next();
    const click = (n - prev) * ca;
    prev = n;
    ca *= cc;
    const a = i < atk ? i / atk : 1;
    buf[i] = fastTanh((body + click * 0.5) * drv) * norm * a;
  }
  fadeTail(buf, len, Math.round(0.012 * sr));
  const g = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= g;
  e.addMono(buf, len, e.s(t), d);
}

// ---------------------------------------------------------------------------
// Snare / clap / toms

export interface SnareOpts {
  vel?: number;
  tone?: number;
  tail?: number;
  snap?: number;
  body?: number;
  len?: number;
}

export function snare(e: Engine, t: number, o: SnareOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen((o.len ?? 0.42) * sr);
  const buf = e.scratch(0, len);
  const tone = o.tone ?? 190;
  const hp = Biquad.hp(sr, 1100, 0.7);
  const pk = Biquad.peak(sr, 4800, 1.0, 5);
  const lp = Biquad.lp(sr, 11500, 0.7);
  const nz = e.noise('snare');
  let p1 = 0;
  let p2 = 0;
  let a1 = 1;
  let a2 = 1;
  const c1 = coef(0.06, sr);
  const c2 = coef(0.035, sr);
  let fd = 1;
  const fc = coef(0.012, sr);
  let tl = 0;
  const cn = coef(o.tail ?? 0.13, sr);
  const atkN = Math.round(0.0012 * sr);
  const bodyAmt = o.body ?? 1;
  const snap = o.snap ?? 1;
  for (let i = 0; i < len; i++) {
    const f1 = tone * (1 + 0.55 * fd);
    fd *= fc;
    p1 += f1 / sr;
    if (p1 >= 1) p1 -= 1;
    p2 += (f1 * 1.72) / sr;
    if (p2 >= 1) p2 -= 1;
    const b = (sin01(p1) * a1 * 0.8 + sin01(p2) * a2 * 0.35) * bodyAmt;
    a1 *= c1;
    a2 *= c2;
    if (i < atkN) tl = i / atkN;
    else tl *= cn;
    const n = lp.process(pk.process(hp.process(nz.next()))) * tl * 1.6 * snap;
    buf[i] = fastTanh((b + n) * 1.5);
  }
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, Math.round(0.01 * sr));
  e.addMono(buf, len, e.s(t), d);
}

export interface ClapOpts {
  vel?: number;
  tone?: number;
  tail?: number;
}

export function clap(e: Engine, t: number, o: ClapOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(0.5 * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const tone = o.tone ?? 1150;
  const bpL = Biquad.bp(sr, tone, 1.1);
  const bpR = Biquad.bp(sr, tone * 1.06, 1.1);
  const hpL = Biquad.hp(sr, 450);
  const hpR = Biquad.hp(sr, 450);
  const nL = e.noise('clapL');
  const nR = e.noise('clapR');
  const offs = [0, 0.0095, 0.0195, 0.03].map((x) => Math.round(x * sr));
  const amps = [0.8, 0.9, 0.85, 1];
  const bt = 0.0032 * sr;
  const tt = (o.tail ?? 0.13) * sr;
  for (let i = 0; i < len; i++) {
    let env = 0;
    for (let k = 0; k < 4; k++) {
      const dt = i - offs[k];
      if (dt >= 0) {
        const v = amps[k] * Math.exp(-dt / bt);
        if (v > env) env = v;
      }
    }
    const dl = i - offs[3];
    if (dl >= 0) {
      const v = 0.55 * Math.exp(-dl / tt);
      if (v > env) env = v;
    }
    const a = nL.next();
    const b = nR.next();
    L[i] = hpL.process(bpL.process(a * 0.85 + b * 0.15)) * env;
    R[i] = hpR.process(bpR.process(b * 0.85 + a * 0.15)) * env;
  }
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, 200);
  fadeTail(R, len, 200);
  e.addStereo(L, R, len, e.s(t), d);
}

export function tom(e: Engine, t: number, o: { vel?: number; freq: number; decay?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(0.6 * sr);
  const buf = e.scratch(0, len);
  const nz = e.noise('tom');
  const bp = Biquad.bp(sr, 2800, 1.2);
  let ph = 0;
  let fd = 1;
  const fc = coef(0.02, sr);
  let a = 1;
  const ac = coef(o.decay ?? 0.2, sr);
  let na = 1;
  const nc = coef(0.006, sr);
  for (let i = 0; i < len; i++) {
    const f = o.freq * (1 + 0.6 * fd);
    fd *= fc;
    ph += f / sr;
    if (ph >= 1) ph -= 1;
    const x = sin01(ph) * a + bp.process(nz.next()) * na * 0.5;
    a *= ac;
    na *= nc;
    buf[i] = fastTanh(x * 1.6);
  }
  fadeHead(buf, len, 24);
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, Math.round(0.02 * sr));
  e.addMono(buf, len, e.s(t), d);
}

// ---------------------------------------------------------------------------
// Cymbals

const HAT_FREQS = [205.3, 304.4, 369.6, 522.7, 540, 800];

export interface HatOpts {
  vel?: number;
  open?: boolean;
  /** hard length (choke) in seconds */
  len?: number;
  decay?: number;
  tone?: number;
}

export function hat(e: Engine, t: number, o: HatOpts, d: Dest): void {
  const sr = e.sr;
  const open = !!o.open;
  const len = e.clampLen((o.len ?? (open ? 0.7 : 0.14)) * sr);
  const buf = e.scratch(0, len);
  const hp1 = Biquad.hp(sr, 7000, 0.8);
  const hp2 = Biquad.hp(sr, 6200, 0.6);
  const pk = Biquad.peak(sr, 10500, 1.2, 3);
  const nz = e.noise('hat');
  const tone = o.tone ?? 1;
  const ph = new Float64Array(6);
  const inc = HAT_FREQS.map((f) => (f * tone * 1.5) / sr);
  const ac = coef(o.decay ?? (open ? 0.16 : 0.02), sr);
  let amp = 0;
  const atk = Math.max(1, Math.round(0.0003 * sr));
  for (let i = 0; i < len; i++) {
    let m = 0;
    for (let k = 0; k < 6; k++) {
      let p = ph[k] + inc[k];
      if (p >= 1) p -= 1;
      ph[k] = p;
      m += p < 0.5 ? 1 : -1;
    }
    const s = m * (0.55 / 6) + nz.next() * 0.6;
    if (i < atk) amp = i / atk;
    else amp *= ac;
    buf[i] = pk.process(hp2.process(hp1.process(s))) * amp;
  }
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, Math.round(0.006 * sr));
  e.addMono(buf, len, e.s(t), d);
}

export function crash(e: Engine, t: number, o: { vel?: number; len?: number; decay?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen((o.len ?? 2.8) * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const nL = e.noise('crashL');
  const nR = e.noise('crashR');
  const hL = [Biquad.hp(sr, 3200, 0.7), Biquad.hp(sr, 3200, 0.7), Biquad.lp(sr, 13000, 0.7)];
  const hR = [Biquad.hp(sr, 3400, 0.7), Biquad.hp(sr, 3400, 0.7), Biquad.lp(sr, 12500, 0.7)];
  const ph = new Float64Array(6);
  const inc = HAT_FREQS.map((f) => (f * 2.37) / sr);
  const c1 = coef(o.decay ?? 0.75, sr);
  const c2 = coef(0.035, sr);
  let a1 = 1;
  let a2 = 1;
  for (let i = 0; i < len; i++) {
    let m = 0;
    for (let k = 0; k < 6; k++) {
      let p = ph[k] + inc[k];
      if (p >= 1) p -= 1;
      ph[k] = p;
      m += p < 0.5 ? 1 : -1;
    }
    const env = a1 * 0.7 + a2 * 0.6;
    a1 *= c1;
    a2 *= c2;
    const mm = m * 0.06;
    L[i] = hL[2].process(hL[1].process(hL[0].process(nL.next() * 0.7 + mm))) * env;
    R[i] = hR[2].process(hR[1].process(hR[0].process(nR.next() * 0.7 + mm))) * env;
  }
  fadeHead(L, len, 20);
  fadeHead(R, len, 20);
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, Math.round(0.05 * sr));
  fadeTail(R, len, Math.round(0.05 * sr));
  e.addStereo(L, R, len, e.s(t), d);
}

/** reversed-cymbal swell that ends (hard cut) exactly at t1 */
export function reverseCymbal(e: Engine, t1: number, dur: number, o: { vel?: number; steep?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(dur * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const nL = e.noise('revL');
  const nR = e.noise('revR');
  const fL = new SVF(sr, 2000, 0.8);
  const fR = new SVF(sr, 2000, 0.8);
  const hpL = Biquad.hp(sr, 600);
  const hpR = Biquad.hp(sr, 600);
  const k = o.steep ?? 5;
  const ek = Math.exp(k) - 1;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    if ((i & 31) === 0) {
      const fc = expLerp(1800, 15000, u);
      fL.set(fc, 0.8);
      fR.set(fc * 0.94, 0.8);
    }
    const env = (Math.exp(k * u) - 1) / ek;
    L[i] = hpL.process(fL.lp(nL.next())) * env;
    R[i] = hpR.process(fR.lp(nR.next())) * env;
  }
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, Math.round(0.003 * sr));
  fadeTail(R, len, Math.round(0.003 * sr));
  e.addStereo(L, R, len, e.s(t1) - len, d);
}

// ---------------------------------------------------------------------------
// Typewriter

export interface TypeOpts {
  vel?: number;
  /** strike resonance (Hz), ~2-4.5 kHz */
  tone?: number;
  thunk?: number;
}

export function typeClick(e: Engine, t: number, o: TypeOpts, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(0.06 * sr);
  const buf = e.scratch(0, len);
  const tone = o.tone ?? 3200;
  const nz = e.noise('type');
  const bp = Biquad.bp(sr, tone, 2.6);
  const bp2 = Biquad.bp(sr, tone * 0.5, 3);
  const hp = Biquad.hp(sr, 140);
  const sc = coef(0.0009, sr);
  const tc = coef(0.005, sr);
  const off = Math.round(0.014 * sr);
  const kc = coef(0.0012, sr);
  let sa = 1;
  let ta = o.thunk ?? 0.3;
  let ka = 0.5;
  let ph = 0;
  const tf = 150 + tone * 0.02;
  for (let i = 0; i < len; i++) {
    const strike = bp.process(nz.next() * sa) * 3;
    sa *= sc;
    ph += tf / sr;
    const th = sin01(ph) * ta;
    ta *= tc;
    let cl = 0;
    if (i >= off) {
      cl = bp2.process(nz.next() * ka) * 2;
      ka *= kc;
    } else bp2.process(0);
    buf[i] = hp.process(strike + th + cl);
  }
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, 64);
  e.addMono(buf, len, e.s(t), d);
}

/** carriage return: accelerating ratchet sweeping right -> left, then a thunk */
export function carriageReturn(e: Engine, t: number, o: { vel?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(0.5 * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const nz = e.noise('cr');
  const clicks: number[] = [];
  let tt = 0;
  let gap = 0.042;
  while (tt < 0.32) {
    clicks.push(Math.round(tt * sr));
    tt += gap;
    gap = Math.max(0.016, gap * 0.88);
  }
  const bp = Biquad.bp(sr, 3600, 3);
  const slide = Biquad.bp(sr, 900, 0.8);
  const thunkAt = Math.round(0.36 * sr);
  const c = coef(0.0007, sr);
  let ca = 0;
  let ci = 0;
  let ph = 0;
  for (let i = 0; i < len; i++) {
    if (ci < clicks.length && i === clicks[ci]) {
      ca = 1;
      ci++;
    }
    const n = nz.next();
    let x = bp.process(n * ca) * 3;
    ca *= c;
    const u = i / thunkAt;
    if (u < 1) x += slide.process(n) * 0.18 * Math.sin(Math.PI * u);
    if (i >= thunkAt) {
      const dt = (i - thunkAt) / sr;
      ph += 120 / sr;
      x += (sin01(ph) * 0.6 + n * 0.25) * Math.exp(-dt / 0.02);
    }
    const pan = Math.min(1, i / thunkAt) * 1.2 - 0.6; // right -> left
    L[i] = x * (pan > 0 ? 1 - pan : 1);
    R[i] = x * (pan < 0 ? 1 + pan : 1);
  }
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeTail(L, len, 200);
  fadeTail(R, len, 200);
  e.addStereo(L, R, len, e.s(t), d);
}

/** typewriter bell */
export function ding(e: Engine, t: number, o: { vel?: number; freq?: number }, d: Dest): void {
  const sr = e.sr;
  const len = e.clampLen(2.4 * sr);
  const buf = e.scratch(0, len);
  const f0 = o.freq ?? 2093;
  const parts = [
    [1, 1, 1.3],
    [2.76, 0.45, 0.5],
    [5.4, 0.22, 0.25],
    [8.93, 0.1, 0.12],
  ];
  const ph = new Float64Array(parts.length);
  const amp = parts.map((p) => p[1]);
  const cs = parts.map((p) => coef(p[2], sr));
  const nz = e.noise('ding');
  for (let i = 0; i < len; i++) {
    let x = 0;
    for (let k = 0; k < parts.length; k++) {
      ph[k] += (f0 * parts[k][0]) / sr;
      x += sin01(ph[k]) * amp[k];
      amp[k] *= cs[k];
    }
    if (i < 200) x += nz.next() * 0.3 * (1 - i / 200);
    buf[i] = x;
  }
  fadeHead(buf, len, 24);
  normalizePeak(buf, len, o.vel ?? 1);
  fadeTail(buf, len, Math.round(0.05 * sr));
  e.addMono(buf, len, e.s(t), d);
}
