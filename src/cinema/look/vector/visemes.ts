/**
 * MOUTH SHAPES for the vector rig, and a viseme track from timed text.
 *
 * A mouth is 8 numbers (MouthParams). Each viseme is a preset; any blend of
 * presets is a valid mouth (the shader draws every in-between continuously),
 * so lip-sync is just weights over time.
 *
 *   w      half width (m, at the canonical head size)
 *   open   opening height (m)
 *   round  0 lens-shaped (pointed corners) .. 1 oval (rounded lips)
 *   smile  -1 frown .. 1 smile (corner lift)
 *   teethT upper teeth showing 0..1
 *   teethB lower teeth showing 0..1
 *   tongue 0..1
 *   press  lips pressed together (M/B/P), thicker line 0..1
 */
export type MouthParams = [number, number, number, number, number, number, number, number];

export const VISEMES = {
  rest: [0.021, 0.0, 0.25, 0.08, 0, 0, 0, 0],
  A: [0.022, 0.03, 0.5, 0.05, 0.75, 0.0, 0.65, 0],
  E: [0.027, 0.013, 0.12, 0.22, 1.0, 0.55, 0.25, 0],
  I: [0.025, 0.009, 0.15, 0.3, 1.0, 0.6, 0.0, 0],
  O: [0.0135, 0.024, 1.0, 0.0, 0.25, 0.0, 0.35, 0],
  U: [0.0105, 0.012, 1.0, -0.05, 0.0, 0.0, 0.0, 0.2],
  MBP: [0.019, 0.0, 0.2, 0.0, 0, 0, 0, 1],
  FV: [0.021, 0.006, 0.1, 0.05, 1.0, 0.0, 0.0, 0.2],
  L: [0.021, 0.017, 0.4, 0.05, 0.8, 0.2, 1.0, 0],
  smile: [0.027, 0.0, 0.2, 0.75, 0, 0, 0, 0],
  grin: [0.03, 0.012, 0.15, 0.85, 1.0, 0.0, 0.0, 0],
  laugh: [0.032, 0.032, 0.4, 0.95, 1.0, 0.0, 0.75, 0],
  frown: [0.02, 0.0, 0.25, -0.6, 0, 0, 0, 0.2],
} satisfies Record<string, MouthParams>;
export type Viseme = keyof typeof VISEMES;

/** blend viseme weights into mouth params (missing weight goes to rest) */
export function mouthFrom(w: Partial<Record<Viseme, number>>): MouthParams {
  const out: MouthParams = [0, 0, 0, 0, 0, 0, 0, 0];
  let tot = 0;
  for (const k in w) tot += Math.max(0, w[k as Viseme] ?? 0);
  const rest = Math.max(0, 1 - tot);
  const norm = 1 / Math.max(1, tot + rest);
  const add = (v: MouthParams, k: number) => {
    for (let i = 0; i < 8; i++) out[i] += v[i] * k * norm;
  };
  add(VISEMES.rest, rest);
  for (const k in w) add(VISEMES[k as Viseme], Math.max(0, w[k as Viseme] ?? 0));
  return out;
}

/** one key of a viseme track: the shape `v` peaks at time t (seconds) */
export interface VisKey {
  t: number;
  v: Viseme;
  /** peak weight (default 1) */
  k?: number;
}

/**
 * Viseme weights at time t from keys, with coarticulation: every key is a
 * smooth bump (attack ~ `spread` s) and neighbouring shapes overlap, so the
 * mouth flows from shape to shape instead of snapping (a pure function of t).
 */
export function visemeWeights(t: number, keys: VisKey[], spread = 0.075): Partial<Record<Viseme, number>> {
  const w: Partial<Record<Viseme, number>> = {};
  let tot = 0;
  for (const key of keys) {
    const x = (t - key.t) / spread;
    if (Math.abs(x) > 2.2) continue;
    const b = Math.exp(-x * x) * (key.k ?? 1);
    w[key.v] = (w[key.v] ?? 0) + b;
    tot += b;
  }
  // normalise overlapping bumps so a blend never exceeds one full shape
  if (tot > 1) for (const k in w) w[k as Viseme]! /= tot;
  return w;
}

/**
 * A rough letters-to-visemes pass for timed words (for scratch takes and
 * tests; the scene engine uses the voice model's character timing the same
 * way). Each word's letters are spread evenly across its time.
 */
const LETTER: Record<string, Viseme | null> = {
  a: 'A', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I',
  b: 'MBP', m: 'MBP', p: 'MBP', f: 'FV', v: 'FV', w: 'U', r: 'U', l: 'L', t: 'E', d: 'E', n: 'E', s: 'I', z: 'I', c: 'E', k: 'E', g: 'E', j: 'E', h: 'A', q: 'U', x: 'E',
};
export function visemesFromWords(words: { text: string; t0: number; t1: number }[]): VisKey[] {
  const keys: VisKey[] = [];
  for (const w of words) {
    const letters = w.text.toLowerCase().replace(/[^a-z]/g, '');
    const n = letters.length;
    for (let i = 0; i < n; i++) {
      const v = LETTER[letters[i]];
      if (!v) continue;
      keys.push({ t: w.t0 + ((i + 0.5) / n) * (w.t1 - w.t0), v });
    }
  }
  return keys;
}
