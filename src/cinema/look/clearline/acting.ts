import { VISEMES, mouthFrom, type MouthParams, type Viseme } from './face.ts';
import { minJerk, springStep, curve, type Key } from '../../kit/motion.ts';

/**
 * CLEAR LINE acting: turn word timings into a performance. Pure functions of
 * time (frames render out of order), so a scene engine can evaluate any frame.
 *
 *   visemeKeys(words)       word timings (ElevenLabs/tools/voice: {text,t0,t1}) → mouth keys
 *   mouthAt(t, keys)        the mouth at t: co-articulated blends, leads the audio a touch
 *   blinkAt(t, times)       a blink curve (quick close, short hold, slower open)
 *   autoBlinks(seed, a, b)  natural blink times (every 2–5 s, sometimes a double)
 *   nod(t, t0, amt)         a nod on a word: dip, rebound, settle (radians of head pitch)
 *   glance(t, t0, t1)       0 → 1 → 0 eye shift with saccade timing (fast out, hold, fast back)
 *   breath(t, rate, seed)   0..1 breathing phase
 *   sway(t, seed)           tiny idle drift (radians), never still
 */

export interface Word {
  text: string;
  t0: number;
  t1: number;
}

export interface MouthKey {
  t: number;
  v: Viseme;
  /** how far this shape opens (0..1; unstressed vowels open less) */
  k: number;
}

// a consonant that isn't M/B/P, F/V or L: the jaw barely open, teeth showing
const CONS: Viseme = 'E';

/** letters → mouth units (graphemes; good enough for cartoon lip-sync) */
export function unitsOf(word: string): { v: Viseme; w: number; k: number }[] {
  const s = word.toLowerCase().replace(/[^a-z']/g, '');
  const out: { v: Viseme; w: number; k: number }[] = [];
  let i = 0;
  const push = (v: Viseme, w: number, k = 1) => out.push({ v, w, k });
  while (i < s.length) {
    const two = s.slice(i, i + 2);
    const c = s[i];
    const last = i === s.length - 1;
    if (two === 'th') { push('L', 1, 0.6); i += 2; continue; }
    if (two === 'sh' || two === 'ch') { push('U', 1, 0.7); i += 2; continue; }
    if (two === 'ph') { push('FV', 1); i += 2; continue; }
    if (two === 'oo' || two === 'ou' || two === 'ew') { push('U', 1.6); i += 2; continue; }
    if (two === 'ee' || two === 'ea' || two === 'ie') { push('E', 1.6); i += 2; continue; }
    if (two === 'ow' || two === 'oa') { push('O', 1.6); i += 2; continue; }
    if (two === 'ai' || two === 'ay') { push('A', 1.0); push('E', 0.7, 0.7); i += 2; continue; }
    if (two === 'oy' || two === 'oi') { push('O', 1.0); push('E', 0.7, 0.7); i += 2; continue; }
    if (c === 'e' && last && out.length > 0) { i++; continue; } // silent e
    if ('mbp'.includes(c)) push('MBP', 0.9);
    else if ('fv'.includes(c)) push('FV', 1);
    else if (c === 'l') push('L', 0.9, 0.8);
    else if ('wq'.includes(c)) push('U', 0.9, 0.8);
    else if (c === 'a') push('A', 1.5);
    else if (c === 'o') push('O', 1.5);
    else if (c === 'u') push(i > 0 && s[i - 1] === 'f' ? 'U' : 'O', 1.4, 0.8);
    else if (c === 'i') push('E', 1.2, 0.85);
    else if (c === 'e') push('E', 1.3, 0.9);
    else if (c === 'y') push(last ? 'E' : CONS, 1.1, 0.8);
    else if ("'".includes(c)) { i++; continue; }
    else push(CONS, 0.8, 0.45);
    i++;
  }
  return out;
}

/** distribute every word's mouth units across its timing */
export function visemeKeys(words: Word[]): MouthKey[] {
  const keys: MouthKey[] = [];
  for (const w of words) {
    const u = unitsOf(w.text);
    if (!u.length) continue;
    const tot = u.reduce((a, b) => a + b.w, 0);
    let t = w.t0;
    for (const x of u) {
      keys.push({ t, v: x.v, k: x.k });
      t += ((w.t1 - w.t0) * x.w) / tot;
    }
    keys.push({ t: w.t1, v: 'rest', k: 1 });
  }
  // a rest key between words closer than 60 ms is dropped (the mouth flows on)
  return keys.filter((k, i) => !(k.v === 'rest' && keys[i + 1] && keys[i + 1].t - k.t < 0.06));
}

/**
 * the mouth at time t. Each key's shape is held from its time until the next
 * key, with a crossfade of `blend` seconds centred on each boundary, and the
 * whole track leads the audio by `lead` seconds (lips move before the sound).
 */
export function mouthAt(t: number, keys: MouthKey[], o: { blend?: number; lead?: number; amount?: number } = {}): MouthParams {
  const blend = o.blend ?? 0.07;
  const lead = o.lead ?? 0.035;
  const amt = o.amount ?? 1;
  const tt = t + lead;
  if (!keys.length) return { ...VISEMES.rest };
  const ws: [Viseme | MouthParams, number][] = [];
  const shapeOf = (k: MouthKey): MouthParams => {
    const p = VISEMES[k.v];
    const r = VISEMES.rest;
    const s = k.k * amt;
    const m = { ...p };
    (Object.keys(m) as (keyof MouthParams)[]).forEach((key) => (m[key] = r[key] + (p[key] - r[key]) * s));
    return m;
  };
  // weight of key i at tt: a soft box [t_i, t_{i+1}]
  for (let i = 0; i < keys.length; i++) {
    const a = keys[i].t;
    const b = i + 1 < keys.length ? keys[i + 1].t : a + 0.25;
    const rise = minJerk((tt - (a - blend / 2)) / blend);
    const fall = 1 - minJerk((tt - (b - blend / 2)) / blend);
    const w = Math.min(rise, fall);
    if (w > 1e-3) ws.push([shapeOf(keys[i]), w]);
  }
  // before the first key and after the last: rest
  const first = keys[0].t;
  const last = keys[keys.length - 1].t;
  const pre = 1 - minJerk((tt - (first - blend / 2)) / blend);
  const post = minJerk((tt - (last + 0.25 - blend / 2)) / blend);
  if (pre > 1e-3) ws.push(['rest', pre]);
  if (post > 1e-3) ws.push(['rest', post]);
  return mouthFrom(ws);
}

/** one blink at t0: 0 → 1 in 55 ms, hold 25 ms, back to 0 in 120 ms */
export function blinkAt(t: number, times: number[]): number {
  let b = 0;
  for (const t0 of times) {
    const x = t - t0;
    if (x < -0.06 || x > 0.2) continue;
    let v: number;
    if (x < 0) v = minJerk((x + 0.055) / 0.055);
    else if (x < 0.025) v = 1;
    else v = 1 - minJerk((x - 0.025) / 0.12);
    b = Math.max(b, v);
  }
  return b;
}

const hashN = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** natural blink times between a and b (every 2–5 s, now and then a double) */
export function autoBlinks(seed: number, a: number, b: number): number[] {
  const out: number[] = [];
  let t = a + hashN(seed) * 2;
  let i = 0;
  while (t < b) {
    out.push(t);
    if (hashN(seed + i * 7.3) > 0.82) out.push(t + 0.32);
    t += 2 + hashN(seed + i * 3.1) * 3;
    i++;
  }
  return out;
}

/** a nod on a word at t0: anticipation up, dip, rebound, settle (radians; + = chin down) */
export function nod(t: number, t0: number, amt = 0.12): number {
  const antic = -0.25 * Math.exp(-Math.pow((t - (t0 - 0.08)) / 0.06, 2));
  const dip = springStep(t, t0 - 0.02, 2.6, 0.42) - springStep(t, t0 + 0.16, 2.2, 0.55);
  return amt * (antic + dip);
}

/** a glance: 0 → 1 (fast, 70 ms) at t0, hold, back (fast) at t1 */
export function glance(t: number, t0: number, t1: number): number {
  return minJerk((t - t0) / 0.07) * (1 - minJerk((t - t1) / 0.08));
}

export function breath(t: number, rate = 0.24, seed = 0): number {
  const ph = t * rate * Math.PI * 2 + seed;
  // a breath: quicker in, slower out
  const s = Math.sin(ph);
  return 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), 0.8);
}

export function sway(t: number, seed = 0): number {
  return 0.6 * Math.sin(t * 0.53 + seed) + 0.3 * Math.sin(t * 1.37 + seed * 2.1) + 0.1 * Math.sin(t * 2.9 + seed * 3.7);
}

export { curve, type Key };
