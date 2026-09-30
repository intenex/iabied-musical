/** Chord symbols -> pitch classes, voicings and voice-leading. */

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export interface Chord {
  symbol: string;
  /** root pitch class 0..11 */
  root: number;
  /** chord-tone pitch classes, root first */
  pcs: number[];
  /** intervals above the root */
  intervals: number[];
  minor: boolean;
  /** bass pitch class (slash chords), defaults to root */
  bass: number;
}

function pcOf(letter: string, acc: string): number {
  return (LETTER_PC[letter] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0) + 12) % 12;
}

const cache = new Map<string, Chord>();

export function parseChord(symbol: string): Chord {
  const hit = cache.get(symbol);
  if (hit) return hit;
  const m = /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(symbol.trim());
  if (!m) throw new Error(`Unparseable chord symbol: ${symbol}`);
  const root = pcOf(m[1], m[2]);
  const q = m[3];
  let intervals: number[];
  if (/^(maj7|M7|Δ)/.test(q)) intervals = [0, 4, 7, 11];
  else if (/^(m7b5|ø)/.test(q)) intervals = [0, 3, 6, 10];
  else if (/^(m7|min7|-7)/.test(q)) intervals = [0, 3, 7, 10];
  else if (/^(mMaj7)/.test(q)) intervals = [0, 3, 7, 11];
  else if (/^(dim7)/.test(q)) intervals = [0, 3, 6, 9];
  else if (/^(dim|°)/.test(q)) intervals = [0, 3, 6];
  else if (/^(aug|\+)/.test(q)) intervals = [0, 4, 8];
  else if (/^(sus2)/.test(q)) intervals = [0, 2, 7];
  else if (/^(sus4|sus)/.test(q)) intervals = [0, 5, 7];
  else if (/^(m|min|-)/.test(q)) intervals = /(9|add9)/.test(q) ? [0, 3, 7, 14] : [0, 3, 7];
  else if (/^7/.test(q)) intervals = [0, 4, 7, 10];
  else if (/^5/.test(q)) intervals = [0, 7];
  else intervals = /(add9|^9)/.test(q) ? [0, 4, 7, 14] : [0, 4, 7];
  const chord: Chord = {
    symbol,
    root,
    intervals,
    pcs: intervals.map((i) => (root + i) % 12),
    minor: intervals[1] === 3,
    bass: m[4] ? pcOf(m[4], m[5] ?? '') : root,
  };
  cache.set(symbol, chord);
  return chord;
}

/** lowest MIDI note >= lo with pitch class pc */
export function pcAtOrAbove(pc: number, lo: number): number {
  const d = (((pc - lo) % 12) + 12) % 12;
  return lo + d;
}

/** MIDI notes in [lo, hi] whose pitch class is in pcs, ascending */
export function tonesInRange(pcs: readonly number[], lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let m = lo; m <= hi; m++) if (pcs.includes(((m % 12) + 12) % 12)) out.push(m);
  return out;
}

/** nearest MIDI note with the given pitch class to `ref` (ties go down) */
export function nearestPc(pc: number, ref: number): number {
  const up = pcAtOrAbove(pc, ref);
  const down = up - 12;
  return up - ref < ref - down ? up : down;
}

/**
 * Close-position voicing of `pcs` voice-led from `prev` (minimal total motion),
 * or centred on `center` when there is no previous voicing.
 */
export function voiceLead(pcs: readonly number[], prev: readonly number[] | null, center: number): number[] {
  const k = pcs.length;
  let best: number[] = [];
  let bestCost = Infinity;
  for (let rot = 0; rot < k; rot++) {
    for (let oct = -1; oct <= 1; oct++) {
      const v: number[] = [];
      let cur = pcAtOrAbove(pcs[rot], center - 7 + oct * 12);
      v.push(cur);
      for (let j = 1; j < k; j++) {
        cur = pcAtOrAbove(pcs[(rot + j) % k], cur + 1);
        v.push(cur);
      }
      const mean = v.reduce((a, b) => a + b, 0) / k;
      let cost = Math.abs(mean - center) * 0.6;
      if (prev && prev.length === k) {
        const p = [...prev].sort((a, b) => a - b);
        for (let j = 0; j < k; j++) cost += Math.abs(v[j] - p[j]);
      }
      if (Math.abs(mean - center) > 7) cost += 50;
      if (cost < bestCost) {
        bestCost = cost;
        best = v;
      }
    }
  }
  return best;
}
