/**
 * Voice stand-ins: formant synthesis for vocal chops and the robot "(m)",
 * a legato guide-melody lead (portamento, vibrato, vowel colour per word),
 * and a filtered-noise breath texture for spoken/whispered lines.
 */
import type { Dest, Engine } from '../core/engine.ts';
import { Biquad, SVF } from '../core/filters.ts';
import { clamp, coef, fadeHead, fadeTail, fastTanh, midiToHz, normalizePeakStereo, smoothstep } from '../core/math.ts';
import { Pulse, Saw } from '../core/osc.ts';
import { Crusher } from '../core/saturation.ts';

export type Vowel = 'a' | 'ae' | 'e' | 'i' | 'ih' | 'o' | 'u' | 'uh' | 'er' | 'm';
type F3 = [number, number, number];

export const FORMANTS: Record<Vowel, F3> = {
  a: [750, 1150, 2700],
  ae: [690, 1660, 2490],
  e: [530, 1840, 2480],
  i: [290, 2250, 3000],
  ih: [400, 1920, 2560],
  o: [520, 880, 2400],
  u: [320, 850, 2250],
  uh: [620, 1200, 2550],
  er: [480, 1350, 1700],
  m: [260, 1050, 2300],
};

export type Onset = 'plosive' | 'sib' | 'fric' | 'nasal' | 'none';
export interface WordSound {
  a: Vowel;
  b: Vowel;
  onset: Onset;
}

/** crude English word -> (vowel, glide-to vowel, onset consonant class) */
export function analyzeWord(word: string): WordSound {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return { a: 'uh', b: 'uh', onset: 'none' };
  const c0 = w[0];
  let onset: Onset = 'none';
  if (/^(ch|sh|s|z|x)/.test(w)) onset = 'sib';
  else if (/^(th|f|v|h)/.test(w)) onset = 'fric';
  else if (/[bdgkptcqj]/.test(c0)) onset = 'plosive';
  else if (/[mn]/.test(c0)) onset = 'nasal';
  let a: Vowel = 'uh';
  let b: Vowel | null = null;
  if (/^(dont|wont|no|so|go|know|grow|own|oh|though)$/.test(w) || /(own$|ow$|oa|old|ome$|ose$|one$|ote$)/.test(w)) {
    a = 'o';
    b = 'u';
  } else if (/(ay|ai|eigh|a[^aeiou]e$|a[^aeiou]es$)/.test(w)) {
    a = 'e';
    b = 'i';
  } else if (/(igh|i[^aeiou]e$|^my$|^by$|^i$|ind$)/.test(w)) {
    a = 'a';
    b = 'i';
  } else if (/(ee|ea|ie)/.test(w) || /^(we|he|she|me|be|the)$/.test(w)) a = 'i';
  else if (/(oo|ou|ew|ue)/.test(w) || /^(who|to|do|you)$/.test(w)) a = 'u';
  else if (/(er|ir|ur|or)/.test(w)) a = 'er';
  else if (/^wha|^wa/.test(w)) a = 'uh';
  else {
    const m = /[aeiouy]/.exec(w.slice(1)) ?? /[aeiouy]/.exec(w);
    const v = m ? m[0] : 'u';
    a = v === 'a' ? 'ae' : v === 'e' ? 'e' : v === 'i' || v === 'y' ? 'ih' : v === 'o' ? 'a' : 'uh';
  }
  return { a, b: b ?? a, onset };
}

class FormantBank {
  private f: SVF[];
  constructor(
    sr: number,
    private gains: F3 = [1, 0.55, 0.3],
    private bws: F3 = [90, 110, 150],
  ) {
    this.f = [new SVF(sr, 500, 5), new SVF(sr, 1500, 10), new SVF(sr, 2500, 15)];
  }
  set(F: F3, shift = 1): void {
    for (let k = 0; k < 3; k++) {
      const fk = F[k] * shift;
      this.f[k].set(fk, Math.max(0.8, fk / this.bws[k]));
    }
  }
  process(x: number): number {
    return this.f[0].bpn(x) * this.gains[0] + this.f[1].bpn(x) * this.gains[1] + this.f[2].bpn(x) * this.gains[2];
  }
}

function lerpF(a: F3, b: F3, t: number): F3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// ---------------------------------------------------------------------------
// Formant voice (vocal chop stab)

export interface FormantOpts {
  vel?: number;
  word?: string;
  /** formant scale (1.12 = brighter / "pitched-up chop") */
  shift?: number;
  drive?: number;
  /** bit crush depth (0 = off) */
  bits?: number;
  crushHold?: number;
  attack?: number;
  release?: number;
  /** pitch drop at the end of the note, semitones */
  fall?: number;
  /** breathiness 0..1 */
  breath?: number;
  /** skip the consonant onset (for re-triggers) */
  noOnset?: boolean;
}

export function formantVoice(e: Engine, t: number, dur: number, midi: number, o: FormantOpts, d: Dest): void {
  const sr = e.sr;
  const rel = o.release ?? 0.02;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const buf = e.scratch(0, len);
  const ws = analyzeWord(o.word ?? 'ah');
  const FA = FORMANTS[ws.a];
  const FB = FORMANTS[ws.b];
  const shift = o.shift ?? 1;
  const bank = new FormantBank(sr, [1, 0.6, 0.35], [80, 100, 130]);
  const saw = new Saw(0);
  const pul = new Pulse(0.3);
  const nz = e.noise('formant');
  const onsetN = o.noOnset ? 0 : ws.onset === 'plosive' ? Math.round(0.012 * sr) : ws.onset === 'sib' ? Math.round(0.05 * sr) : ws.onset === 'fric' ? Math.round(0.035 * sr) : 0;
  const nasalN = !o.noOnset && ws.onset === 'nasal' ? Math.round(0.04 * sr) : 0;
  const bpOn = Biquad.bp(sr, ws.onset === 'sib' ? 6500 : 2600, ws.onset === 'sib' ? 1.5 : 1.2);
  const drv = o.drive ?? 1.8;
  const nrm = 1 / fastTanh(drv);
  const crush = (o.bits ?? 0) > 0 ? new Crusher(o.bits!, o.crushHold ?? 2) : null;
  const atkN = Math.max(1, Math.round((o.attack ?? 0.004) * sr));
  const rc = coef(rel, sr);
  const fall = o.fall ?? 0;
  const breath = o.breath ?? 0.05;
  let amp = 0;
  let dt = midiToHz(midi) / sr;
  for (let i = 0; i < len; i++) {
    const u = i / Math.max(1, gate);
    if ((i & 31) === 0) {
      const vt = smoothstep((u - 0.35) / 0.5);
      let F = lerpF(FA, FB, vt);
      if (i < nasalN) F = lerpF(FORMANTS.m, F, i / nasalN);
      bank.set(F, shift);
      const bend = fall !== 0 ? fall * smoothstep((u - 0.7) / 0.3) : 0;
      dt = midiToHz(midi + bend) / sr;
    }
    const src = saw.next(dt) * 0.75 + pul.next(dt, 0.3) * 0.3 + nz.next() * breath;
    // vowel starts slightly after a plosive burst
    const vOn = i < onsetN * 0.6 ? 0 : 1;
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    let y = bank.process(src) * 2.2 * vOn;
    if (onsetN > 0 && i < onsetN) {
      const ou = i / onsetN;
      const oe = ws.onset === 'plosive' ? Math.exp(-ou * 5) : Math.sin(Math.PI * ou);
      y += bpOn.process(nz.next()) * oe * (ws.onset === 'plosive' ? 1.4 : 0.6);
    }
    y = fastTanh(y * drv) * nrm;
    if (crush) y = crush.process(y);
    buf[i] = y * amp;
  }
  fadeTail(buf, len, 64);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}

// ---------------------------------------------------------------------------
// Legato lead phrase (guide melody)

export interface PhraseNote {
  t: number;
  dur: number;
  midi: number;
  word?: string;
}

export interface LeadOpts {
  vel?: number;
  cutoff?: number;
  q?: number;
  /** vibrato depth (cents) and rate (Hz) */
  vibrato?: number;
  vibRate?: number;
  /** portamento time constant (s) */
  glide?: number;
  attack?: number;
  release?: number;
  sustain?: number;
  /** vowel formant colouring 0..1 */
  formant?: number;
  /** pulse share of the oscillator mix 0..1 */
  pulse?: number;
  /** detune of the second saw (cents) */
  detune?: number;
  /** global transposition in cents (for doubles) */
  cents?: number;
  /** breath noise 0..1 */
  breath?: number;
}

export function leadPhrase(e: Engine, notes: readonly PhraseNote[], o: LeadOpts, d: Dest): void {
  if (!notes.length) return;
  const sr = e.sr;
  const rel = o.release ?? 0.09;
  const t0 = notes[0].t;
  const last = notes[notes.length - 1];
  const len = e.clampLen((last.t + last.dur - t0 + rel * 7) * sr);
  const buf = e.scratch(0, len);
  const gapN = Math.round(0.018 * sr);
  const ns = notes.map((n) => ({
    s: Math.round((n.t - t0) * sr),
    e: Math.round((n.t + n.dur - t0) * sr),
    midi: n.midi,
    F: FORMANTS[analyzeWord(n.word ?? 'ah').a],
  }));
  for (let k = 0; k + 1 < ns.length; k++) {
    if (ns[k + 1].s - ns[k].e < gapN) ns[k].e = Math.max(ns[k].s + gapN, ns[k + 1].s - gapN);
  }
  const s1 = new Saw(0.21);
  const s2 = new Saw(0.64);
  const pul = new Pulse(0.4);
  const svf = new SVF(sr, 2000, o.q ?? 0.8);
  const bank = new FormantBank(sr, [1, 0.7, 0.4], [110, 140, 180]);
  const nz = e.noise('lead-breath');
  const breathHp = Biquad.hp(sr, 2500, 0.7);
  const glideC = coef(o.glide ?? 0.04, sr);
  const atkInc = 1 / Math.max(1, (o.attack ?? 0.014) * sr);
  const sus = o.sustain ?? 0.82;
  const dC = coef(0.25, sr);
  const rC = coef(rel, sr);
  const vib = o.vibrato ?? 18;
  const vibRate = o.vibRate ?? 5.3;
  const cut = o.cutoff ?? 2100;
  const fm = o.formant ?? 0.45;
  const pm = o.pulse ?? 0.35;
  const det = Math.pow(2, (o.detune ?? 7) / 1200);
  const cents = (o.cents ?? 0) / 100;
  const breath = o.breath ?? 0.03;
  let k = -1;
  let stage = 3; // 0 atk, 1 dec, 2 rel, 3 idle
  let env = 0;
  let semi = ns[0].midi;
  let target = semi;
  let noteN = 0;
  let dt = midiToHz(semi) / sr;
  const F: F3 = [ns[0].F[0], ns[0].F[1], ns[0].F[2]];
  let Ft: F3 = ns[0].F;
  const fC8 = Math.pow(coef(0.03, sr), 8);
  let lastEnd = -1e9;
  for (let i = 0; i < len; i++) {
    if (k + 1 < ns.length && i >= ns[k + 1].s) {
      k++;
      target = ns[k].midi;
      if (i - lastEnd > 0.12 * sr || k === 0) semi = target;
      stage = 0;
      noteN = 0;
      Ft = ns[k].F;
    }
    if (k >= 0 && stage < 2 && i >= ns[k].e) {
      stage = 2;
      lastEnd = i;
    }
    if (stage === 0) {
      env += atkInc;
      if (env >= 1) {
        env = 1;
        stage = 1;
      }
    } else if (stage === 1) env = sus + (env - sus) * dC;
    else if (stage === 2) env *= rC;
    semi = target + (semi - target) * glideC;
    if ((i & 7) === 0) {
      const tn = noteN / sr;
      const vd = vib * clamp((tn - 0.16) / 0.25, 0, 1);
      const v = (vd / 100) * Math.sin(2 * Math.PI * vibRate * (i / sr));
      dt = midiToHz(semi + v + cents) / sr;
      F[0] = Ft[0] + (F[0] - Ft[0]) * fC8;
      F[1] = Ft[1] + (F[1] - Ft[1]) * fC8;
      F[2] = Ft[2] + (F[2] - Ft[2]) * fC8;
      if ((i & 31) === 0) {
        bank.set(F);
        svf.set(cut * (1 + 0.5 * Math.exp(-tn / 0.08)), o.q ?? 0.8);
      }
    }
    const x = s1.next(dt) * (1 - pm) + pul.next(dt, 0.42) * pm + s2.next(dt * det) * 0.45;
    const plain = svf.lp(x);
    const vow = bank.process(x) * 2.4;
    const br = breathHp.process(nz.next()) * breath;
    buf[i] = (plain * (1 - fm) + vow * fm + br) * env;
    noteN++;
  }
  fadeTail(buf, len, 256);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t0), d);
}

// ---------------------------------------------------------------------------
// Breath texture (spoken / whispered words)

export interface BreathOpts {
  vel?: number;
  word?: string;
  whisper?: boolean;
}

export function breath(e: Engine, t: number, dur: number, o: BreathOpts, d: Dest): void {
  const sr = e.sr;
  const rel = 0.07;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const L = e.scratch(0, len);
  const R = e.scratch(1, len);
  const ws = analyzeWord(o.word ?? 'ah');
  const bL = new FormantBank(sr, [0.45, 1, 0.8], [220, 260, 380]);
  const bR = new FormantBank(sr, [0.45, 1, 0.8], [220, 260, 380]);
  const shift = o.whisper ? 1.15 : 1;
  const nL = e.noise('breathL');
  const nR = e.noise('breathR');
  const hpL = Biquad.hp(sr, 380, 0.7);
  const hpR = Biquad.hp(sr, 380, 0.7);
  const sib = Biquad.hp(sr, 5200, 0.7);
  const w = (o.word ?? '').toLowerCase().replace(/[^a-z]/g, '');
  const sibStart = /^(s|sh|ch|c[ei])/.test(w);
  const sibEnd = /(s|sh|ce|x|z)$/.test(w);
  const plos = ws.onset === 'plosive';
  const atkN = Math.round(0.025 * sr);
  const rc = coef(rel, sr);
  const FA = FORMANTS[ws.a];
  const FB = FORMANTS[ws.b];
  let amp = 0;
  let flutter = 1;
  const rng = e.rng('breath');
  for (let i = 0; i < len; i++) {
    const u = i / Math.max(1, gate);
    if ((i & 63) === 0) {
      const F = lerpF(FA, FB, smoothstep((u - 0.3) / 0.6));
      bL.set(F, shift);
      bR.set(F, shift * 1.03);
      flutter = 0.85 + 0.15 * rng.next();
    }
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    const a = nL.next();
    const b = nR.next();
    let l = hpL.process(bL.process(a)) * 2.5;
    let r = hpR.process(bR.process(b)) * 2.5;
    let s = 0;
    if (sibStart && u < 0.25) s += Math.sin(Math.PI * (u / 0.25));
    if (sibEnd && u > 0.75 && u < 1.1) s += Math.sin(Math.PI * ((u - 0.75) / 0.35));
    if (plos && i < 0.01 * sr) s += 1.5 * (1 - i / (0.01 * sr));
    if (s > 0) {
      const z = sib.process(a + b) * s * 0.6;
      l += z;
      r += z;
    } else sib.process(0);
    const g = amp * flutter;
    L[i] = l * g;
    R[i] = r * g;
  }
  normalizePeakStereo(L, R, len, o.vel ?? 1);
  fadeHead(L, len, 64);
  fadeHead(R, len, 64);
  fadeTail(L, len, 256);
  fadeTail(R, len, 256);
  e.addStereo(L, R, len, e.s(t), d);
}

// ---------------------------------------------------------------------------
// Robot buzz ("(m)")

export function robotBuzz(e: Engine, t: number, dur: number, midi: number, o: { vel?: number; bits?: number; hold?: number }, d: Dest): void {
  const sr = e.sr;
  const rel = 0.12;
  const gate = Math.round(dur * sr);
  const len = e.clampLen(gate + rel * 7 * sr);
  const buf = e.scratch(0, len);
  const f = midiToHz(midi);
  const a = new Saw(0);
  const b = new Saw(0.3);
  const c = new Pulse(0.6);
  const bank = new FormantBank(sr, [1, 0.28, 0.22], [70, 120, 160]);
  const crush = new Crusher(o.bits ?? 6, o.hold ?? 5);
  const lp = Biquad.lp(sr, 5200, 0.7);
  const hum = Biquad.lp(sr, 420, 0.9);
  const atkN = Math.round(0.01 * sr);
  const rc = coef(rel, sr);
  let amp = 0;
  const dA = f / sr;
  const dB = (2 * f * Math.pow(2, 4 / 1200)) / sr;
  const dC = (f * Math.pow(2, -5 / 1200)) / sr;
  for (let i = 0; i < len; i++) {
    const u = i / Math.max(1, gate);
    if ((i & 31) === 0) bank.set(lerpF(FORMANTS.m, FORMANTS.u, smoothstep(u)), 1);
    if (i < atkN) amp = i / atkN;
    else if (i >= gate) amp *= rc;
    else amp = 1;
    const src = a.next(dA) * 0.6 + b.next(dB) * 0.35 + c.next(dC, 0.2) * 0.3;
    // 16 Hz "vocoder" flutter
    const trem = 0.8 + 0.2 * Math.sin(2 * Math.PI * 16 * (i / sr));
    let y = bank.process(src) * 2.5 + hum.process(src) * 0.8;
    y = crush.process(fastTanh(y * 2.2) * trem);
    buf[i] = lp.process(y) * amp;
  }
  fadeTail(buf, len, 128);
  const v = o.vel ?? 1;
  for (let i = 0; i < len; i++) buf[i] *= v;
  e.addMono(buf, len, e.s(t), d);
}
