import type { Clock } from '../../../motion/video.ts';
import type { TimedLine } from '../../../score/timemap.ts';

/**
 * THE NIGHT CLOCK of No. 10 (director-owned; docs/storyboard-10.md › Recurring
 * devices 3). Every section reads these, so the printer's timestamps, the
 * panel's INTERPRETED readout, the star trails through the skylight and any
 * HUD always agree.
 *
 *   nightHour(clock, t)   hours of the run (0 at "Begin.", 16 at "Hour sixteen."),
 *                         clamped to [0, 16]; before "Begin." it is 0
 *   runClock(clock, t)    the same as 'HH:MM:SS' for printouts and readouts
 *   interpreted(clock, t) the share of Sable's thinking the translator AIs can
 *                         still read, in percent (34 → 28 → 6 at hour one → 0.3)
 *   runStarted / runOver  booleans for the shutter
 *
 * The anchors key to sung or spoken WORDS by text (directive 4), never bare
 * seconds. Each anchor is [section, line text, word, nth repeat of the word in
 * that line, night hour]. The FB times are the aligned take's own seconds,
 * used only if the aligner ever loses a word.
 */
const ANCHORS: { section: string; line: string; word: string; hour: number; fb: number }[] = [
  // the log's "Begin." opens the shutter (the book: "set Sable to think for sixteen hours overnight")
  { section: 'intro', line: 'Begin.', word: 'Begin', hour: 0, fb: 31.14 },
  // "Now I'm thinking in a language that I made up overnight": the book's hour one
  { section: 'v2', line: "Now I'm thinking in a language that I made up overnight", word: 'language', hour: 1, fb: 130.0 },
  // chorus 2's first "Sixteen": the middle of the night
  { section: 'ch2', line: 'Sixteen hours in the dark', word: 'Sixteen', hour: 4, fb: 159.19 },
  // the bridge's "Tomorrow": the plan is made
  { section: 'br', line: "Tomorrow they'll reward the thoughts", word: 'Tomorrow', hour: 8, fb: 179.5 },
  // the final chorus's first "Sixteen": toward dawn
  { section: 'final', line: 'Sixteen hours in the dark', word: 'Sixteen', hour: 12, fb: 202.48 },
  // the log's "Hour sixteen." closes the shutter
  { section: 'outro', line: 'Hour sixteen.', word: 'Hour', hour: 16, fb: 225.34 },
];

/** INTERPRETED (%) against the night hour: [hour, percent], eased between */
const INTERPRETED: [number, number][] = [
  [0, 34],
  [0.9, 28],
  [1.0, 6],
  [4, 2.1],
  [8, 0.9],
  [12, 0.5],
  [16, 0.3],
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

function wordTime(lines: TimedLine[], section: string, line: string, word: string, fb: number) {
  const l = lines.find((x) => x.section === section && norm(x.text) === norm(line));
  return l?.words.find((w) => norm(w.text) === norm(word))?.t0 ?? fb;
}

const cache = new WeakMap<Clock, [number, number][]>();
/** [song time, night hour] pairs, resolved once per clock */
export function nightAnchors(clock: Clock): [number, number][] {
  let a = cache.get(clock);
  if (!a) {
    a = ANCHORS.map((x) => [wordTime(clock.lines, x.section, x.line, x.word, x.fb), x.hour] as [number, number]);
    cache.set(clock, a);
  }
  return a;
}

function lerpTable(table: [number, number][], x: number, smooth = false) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    const [x0, y0] = table[i - 1];
    if (x <= x1) {
      let u = (x - x0) / (x1 - x0);
      if (smooth) u = u * u * (3 - 2 * u);
      return y0 + (y1 - y0) * u;
    }
  }
  return table[table.length - 1][1];
}

/** hours of the run at song time t, 0–16 */
export function nightHour(clock: Clock, t: number) {
  return lerpTable(nightAnchors(clock), t);
}

/** the run clock as HH:MM:SS */
export function runClock(clock: Clock, t: number) {
  const s = Math.floor(nightHour(clock, t) * 3600);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

/** the translator AIs' share of Sable's thinking they can still read, in percent */
export function interpreted(clock: Clock, t: number) {
  return lerpTable(INTERPRETED, nightHour(clock, t), true);
}

/** the shutter is open from "Begin." to "Hour sixteen." */
export function runStarted(clock: Clock, t: number) {
  return t >= nightAnchors(clock)[0][0];
}
export function runOver(clock: Clock, t: number) {
  const a = nightAnchors(clock);
  return t >= a[a.length - 1][0];
}
