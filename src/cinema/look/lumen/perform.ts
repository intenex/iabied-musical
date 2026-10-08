import * as THREE from 'three';
import type { Expr } from './head.ts';
import { follow, springStep, minJerk } from '../../kit/motion.ts';

/**
 * LUMEN PERFORM: acting from timings. Everything is a pure function of time,
 * so a scene engine can drive it straight from ElevenLabs' word/character
 * timestamps (show/voice → public/show/timing/<id>.json).
 *
 *   visemeKeys(words)            words [{ text, t0, t1 }] → viseme keys [{ t, v, k }]
 *                                (grapheme groups → visemes, vowels held longer)
 *   mouthAt(t, keys, gain?)      blended mouth channels (Expr) with coarticulation:
 *                                each key's influence is a smooth bump reaching to its
 *                                neighbours' centres, so shapes flow into each other
 *   blinkAt(t, times)            a natural blink (70 ms close, 40 ms shut, 140 ms open)
 *   breath(t, period, phase)     -1..1
 *   lag(t, f, o)                 a spring chasing f (hair, held paper): follow-through
 *   mix(a, b, k) / add(a, b)     combine expressions
 */

export type Viseme = 'rest' | 'MBP' | 'FV' | 'A' | 'E' | 'I' | 'O' | 'U' | 'L' | 'K' | 'S' | 'CH' | 'TH';

export const VISEMES: Record<Viseme, Expr> = {
  rest: {},
  MBP: { press: 1 },
  FV: { tuck: 1, jaw: 0.14, teeth: 0.75 },
  A: { jaw: 0.78, wide: 0.12, teeth: 0.25 },
  E: { jaw: 0.34, wide: 0.55, smile: 0.12, teeth: 0.55 },
  I: { jaw: 0.24, wide: 0.45, teeth: 0.5 },
  O: { jaw: 0.52, round: 0.82 },
  U: { jaw: 0.22, round: 1.0 },
  L: { jaw: 0.3, teeth: 0.55 },
  K: { jaw: 0.36, wide: 0.15, teeth: 0.3 },
  S: { jaw: 0.1, wide: 0.35, teeth: 0.85 },
  CH: { jaw: 0.2, round: 0.55, teeth: 0.65 },
  TH: { jaw: 0.2, teeth: 0.8 },
};

const GROUPS: [RegExp, Viseme, number][] = [
  // pattern, viseme, relative duration
  [/^(tion|sion)/, 'CH', 1.4],
  [/^(oo|ou|ew|ue)/, 'U', 1.6],
  [/^(ee|ea|ie|ey)/, 'E', 1.6],
  [/^(ai|ay|ei)/, 'E', 1.6],
  [/^(oa|ow|oe)/, 'O', 1.6],
  [/^(au|aw)/, 'O', 1.6],
  [/^(th)/, 'TH', 1.0],
  [/^(ch|sh|ge|dg|j)/, 'CH', 1.0],
  [/^(ph|f|v)/, 'FV', 1.0],
  [/^(ck|c|k|g|q|x)/, 'K', 0.8],
  [/^(m|b|p)/, 'MBP', 0.9],
  [/^(s|z)/, 'S', 1.0],
  [/^(l|n|t|d)/, 'L', 0.7],
  [/^(r|y|h)/, 'K', 0.6],
  [/^(w)/, 'U', 0.8],
  [/^(a)/, 'A', 1.5],
  [/^(e)/, 'E', 1.2],
  [/^(i)/, 'I', 1.3],
  [/^(o)/, 'O', 1.5],
  [/^(u)/, 'U', 1.3],
];

export interface Word {
  text: string;
  t0: number;
  t1: number;
  /** stressed (bigger mouth, a head beat) */
  stress?: number;
}

export interface VKey {
  t: number;
  v: Viseme;
  /** amplitude */
  k: number;
}

/** grapheme groups → viseme keys spread over each word's time (a final silent e is dropped) */
export function visemeKeys(words: Word[], overrides: Record<string, Viseme[]> = {}): VKey[] {
  const keys: VKey[] = [];
  for (const w of words) {
    const txt = w.text.toLowerCase().replace(/[^a-z]/g, '').replace(/e$/, (m, i) => (i > 1 ? '' : m));
    let seq: [Viseme, number][] = [];
    if (overrides[w.text.toLowerCase()]) seq = overrides[w.text.toLowerCase()].map((v) => [v, 'AEIOU'.includes(v) ? 1.5 : 0.9]);
    else {
      let s = txt;
      while (s.length) {
        const g = GROUPS.find(([re]) => re.test(s));
        if (!g) {
          s = s.slice(1);
          continue;
        }
        const m = s.match(g[0])![0];
        // merge doubled consonants
        if (!(seq.length && seq[seq.length - 1][0] === g[1] && !'AEIOU'.includes(g[1]))) seq.push([g[1], g[2]]);
        s = s.slice(m.length);
      }
    }
    const tot = seq.reduce((a, [, d]) => a + d, 0) || 1;
    let acc = 0;
    for (const [v, d] of seq) {
      const c = w.t0 + ((acc + d * 0.5) / tot) * (w.t1 - w.t0);
      keys.push({ t: c, v, k: 0.85 + 0.3 * (w.stress ?? 0) });
      acc += d;
    }
  }
  return keys;
}

const CH: (keyof Expr)[] = ['jaw', 'wide', 'smile', 'press', 'teeth', 'tuck', 'round'];

/** blended mouth at t: smooth kernels between neighbouring keys (coarticulation) */
export function mouthAt(t: number, keys: VKey[], gain = 1): Expr {
  const out: Record<string, number> = {};
  for (const c of CH) out[c] = 0;
  if (!keys.length) return out as Expr;
  let wsum = 0;
  const acc: Record<string, number> = {};
  for (const c of CH) acc[c] = 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const prev = i > 0 ? keys[i - 1].t : k.t - 0.16;
    const next = i < keys.length - 1 ? keys[i + 1].t : k.t + 0.16;
    const a = Math.min(0.16, Math.max(0.05, k.t - prev)) * 1.15;
    const b = Math.min(0.16, Math.max(0.05, next - k.t)) * 1.15;
    const d = t - k.t;
    const u = d < 0 ? -d / a : d / b;
    if (u >= 1) continue;
    const w = 0.5 + 0.5 * Math.cos(Math.PI * u);
    wsum += w;
    const vx = VISEMES[k.v];
    for (const c of CH) acc[c] += w * ((vx[c] as number) ?? 0) * k.k;
  }
  // silence before the first and after the last key relaxes to rest
  const edge = Math.max(0, 1 - wsum);
  const norm = wsum + edge;
  for (const c of CH) out[c] = (acc[c] / norm) * gain;
  return out as Expr;
}

/** a blink peaking at each time in `times` */
export function blinkAt(t: number, times: number[]) {
  let b = 0;
  for (const t0 of times) {
    const d = t - t0;
    if (d < -0.07 || d > 0.18) continue;
    // close over 70 ms (accelerating), hold 40 ms, open over 140 ms (decelerating)
    let v: number;
    if (d < 0) v = Math.pow(1 + d / 0.07, 2);
    else if (d < 0.04) v = 1;
    else v = 1 - minJerk((d - 0.04) / 0.14);
    b = Math.max(b, v);
  }
  return b;
}

export const breath = (t: number, period = 4.2, phase = 0) => Math.sin(((t + phase) / period) * Math.PI * 2);

/** a spring chasing f(t) */
export const lag = (t: number, f: (t: number) => number, freq = 2.2, zeta = 0.35) => follow(t, f, { freq, zeta, hz: 240 });

export function add(...es: Expr[]): Expr {
  const o: Record<string, number | [number, number]> = {};
  for (const e of es)
    for (const [k, v] of Object.entries(e)) {
      if (k === 'gaze') o[k] = v as [number, number];
      else o[k] = ((o[k] as number) ?? 0) + (v as number);
    }
  return o as Expr;
}

export function scale(e: Expr, k: number): Expr {
  const o: Record<string, unknown> = {};
  for (const [kk, v] of Object.entries(e)) o[kk] = kk === 'gaze' ? v : (v as number) * k;
  return o as Expr;
}

/** a step to a held value with a springy overshoot (gestures settling) */
export const settle = (t: number, t0: number, freq = 2.6, zeta = 0.55) => springStep(t, t0, freq, zeta);

export const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
