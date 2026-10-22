import type { SectionCtx } from '../../../song.ts';
import { screenSpan } from '../video.ts';

/**
 * Word times for builder C's v3 (the plate, then "Fusion power"), found by each
 * LINE's text and then the WORD's text in the aligned timing
 * (public/timing/the-world-doesnt-end-when-you-die.json). The aligned seconds
 * below are fallbacks only, shifted by the first line if the take is re-timed.
 * The span on screen comes from video.ts screenSpan (115.73–156.76).
 * Also: the beat grid's downbeats (v3 cuts on them), from the clock.
 */
export interface V3Times {
  start: number;
  end: number;
  // L1 "A week with ribosomes, the tiny factories in cells, then it never needs them again"
  a1: number;
  week: number;
  ribosomes: number;
  tiny: number;
  factories: number;
  cells1: number;
  cells1End: number;
  then1: number;
  never: number;
  needs: number;
  again: number;
  l1End: number;
  // L2 "Diamond-hard machines the size of cells, a copy every hour, and then"
  diamond: number;
  machines: number;
  size: number;
  cells2: number;
  copy: number;
  every: number;
  hour: number;
  then2: number;
  l2End: number;
  // L3 "Coils in shapes no human mind could ever dream to draw"
  coils: number;
  shapes: number;
  human: number;
  mind: number;
  dream: number;
  draw: number;
  l3End: number;
  // L4 "Fusion power like the sun's, and heat's the only wall"
  fusion: number;
  power: number;
  like: number;
  suns: number;
  heats: number;
  only: number;
  wall: number;
  l4End: number;
}

const FB: V3Times = {
  start: 115.73, end: 156.76,
  a1: 122.74, week: 122.88, ribosomes: 123.76, tiny: 125.06, factories: 125.56, cells1: 126.98, cells1End: 127.86,
  then1: 130.06, never: 130.8, needs: 131.26, again: 132.24, l1End: 133.11,
  diamond: 136.06, machines: 137.42, size: 138.56, cells2: 139.44, copy: 140.46, every: 141.26, hour: 141.7, then2: 142.3, l2End: 142.96,
  coils: 143.58, shapes: 144.44, human: 145.3, mind: 145.82, dream: 147.22, draw: 148.22, l3End: 148.88,
  fusion: 150.2, power: 151.04, like: 151.98, suns: 152.8, heats: 153.7, only: 154.74, wall: 155.48, l4End: 156.14,
};

interface Word { text: string; t0: number; t1: number }
interface Line { text: string; t0: number; t1: number; words: Word[] }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();

export const LINES_V3 = [
  'A week with ribosomes, the tiny factories in cells, then it never needs them again',
  'Diamond-hard machines the size of cells, a copy every hour, and then',
  'Coils in shapes no human mind could ever dream to draw',
  "Fusion power like the sun's, and heat's the only wall",
] as const;

const cache = new WeakMap<object, V3Times>();

export function v3Times(ctx: SectionCtx): V3Times {
  const hitC = cache.get(ctx.clock);
  if (hitC) return hitC;
  const lines = ctx.clock.linesIn('v3') as unknown as Line[];
  const find = (text: string) => lines.find((l) => norm(l.text) === norm(text));
  const [L1, L2, L3, L4] = LINES_V3.map(find);
  const shift = L1 ? L1.t0 - FB.a1 : 0;
  const F = (k: keyof V3Times) => FB[k] + shift;
  const w = (l: Line | undefined, word: string, k: keyof V3Times, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t0 ?? F(k);
  const we = (l: Line | undefined, word: string, k: keyof V3Times, nth = 0) => l?.words.filter((x) => norm(x.text) === norm(word))[nth]?.t1 ?? F(k);
  const e = (l: Line | undefined, k: keyof V3Times) => l?.t1 ?? F(k);
  let start = FB.start;
  let end = FB.end;
  try {
    [start, end] = screenSpan(ctx.clock, 'v3');
  } catch {
    /* fallbacks */
  }
  const T: V3Times = {
    start, end,
    a1: w(L1, 'a', 'a1'), week: w(L1, 'week', 'week'), ribosomes: w(L1, 'ribosomes', 'ribosomes'), tiny: w(L1, 'tiny', 'tiny'), factories: w(L1, 'factories', 'factories'),
    cells1: w(L1, 'cells', 'cells1'), cells1End: we(L1, 'cells', 'cells1End'),
    then1: w(L1, 'then', 'then1'), never: w(L1, 'never', 'never'), needs: w(L1, 'needs', 'needs'), again: w(L1, 'again', 'again'), l1End: e(L1, 'l1End'),
    diamond: w(L2, 'diamondhard', 'diamond'), machines: w(L2, 'machines', 'machines'), size: w(L2, 'size', 'size'), cells2: w(L2, 'cells', 'cells2'),
    copy: w(L2, 'copy', 'copy'), every: w(L2, 'every', 'every'), hour: w(L2, 'hour', 'hour'), then2: w(L2, 'then', 'then2'), l2End: e(L2, 'l2End'),
    coils: w(L3, 'coils', 'coils'), shapes: w(L3, 'shapes', 'shapes'), human: w(L3, 'human', 'human'), mind: w(L3, 'mind', 'mind'), dream: w(L3, 'dream', 'dream'), draw: w(L3, 'draw', 'draw'), l3End: e(L3, 'l3End'),
    fusion: w(L4, 'fusion', 'fusion'), power: w(L4, 'power', 'power'), like: w(L4, 'like', 'like'), suns: w(L4, "sun's", 'suns'), heats: w(L4, "heat's", 'heats'),
    only: w(L4, 'only', 'only'), wall: w(L4, 'wall', 'wall'), l4End: e(L4, 'l4End'),
  };
  cache.set(ctx.clock, T);
  return T;
}

/** the downbeat (bar line) nearest to t, from the clock's beat grid (v3's cuts land on them) */
export function downbeatNear(ctx: SectionCtx, t: number): number {
  const c = ctx.clock as unknown as { bar?: number; T: (bar: number, beat?: number) => number; barAt?: (t: number) => number };
  // the score's bar grid: search bars around t
  let best = t;
  let bd = Infinity;
  for (let b = 0; b < 200; b++) {
    const tb = c.T(b);
    const d = Math.abs(tb - t);
    if (d < bd) {
      bd = d;
      best = tb;
    }
    if (tb > t + 5) break;
  }
  return best;
}

/** the beat (the score's grid) nearest t, if one lies within `snap` seconds of it; else t itself */
export function beatNear(ctx: SectionCtx, t: number, snap: number): number {
  const c = ctx.clock as unknown as { T: (bar: number, beat?: number) => number; score: { beatsPerBar?: number } };
  const per = c.score?.beatsPerBar ?? 4;
  let best = t;
  let bd = snap;
  for (let b = 0; b < 400; b++) {
    if (c.T(b) > t + 5) break;
    for (let k = 0; k < per; k++) {
      const tb = c.T(b, k);
      const d = Math.abs(tb - t);
      if (d < bd) {
        bd = d;
        best = tb;
      }
    }
  }
  return best;
}
