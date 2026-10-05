import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Shut It Down" (No. 18) — DRAFT score from the take's line stamps (first
 * aligner pass; section starts and bar counts are refined on the aligned
 * downbeats).
 */

const BPM = 120.2;
const BAR = (60 / BPM) * 4;

/** [id, kind, label, start (s), bars, energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number, number][] = [
  ['intro', 'intro', 'Intro', 0.4, 10, 0.5],
  ['v1', 'verse', 'Verse 1', 20.43, 10, 0.7],
  ['pre1', 'pre', 'Pre-chorus 1', 40.29, 6, 0.75],
  ['chorus1', 'chorus', 'Chorus 1', 52.34, 10, 0.95],
  ['v2', 'verse', 'Verse 2 (WWII)', 72.29, 4, 0.7],
  ['rules', 'verse', 'Verse 2 (the rules)', 80.03, 6, 0.7],
  ['pre2', 'pre', 'Pre-chorus 2', 92.31, 6, 0.75],
  ['chorus2', 'chorus', 'Chorus 2', 104.2, 10, 0.95],
  ['bridge', 'bridge', 'Bridge', 124.79, 8, 0.5],
  ['quarter', 'bridge', 'Bridge (a quarter)', 140.35, 9, 0.7],
  ['final', 'chorus', 'Final chorus', 157.82, 12, 1.0],
  ['outro', 'outro', 'Outro', 182.31, 7, 0.4],
];
const END = 196.0;

let acc = 0;
const sections: Section[] = SECTION_STARTS.map(([id, kind, label, , bars, energy]) => {
  const s: Section = { id, kind, label, bar: acc, bars, energy, chords: ['Am'] };
  acc += bars;
  return s;
});

const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const i = SECTION_STARTS.findIndex((s) => s[0] === section);
  const t0 = SECTION_STARTS[i][3];
  const t1 = i + 1 < SECTION_STARTS.length ? SECTION_STARTS[i + 1][3] : END;
  const local = (t1 - t0) / SECTION_STARTS[i][4];
  const abs = sections[i].bar + (t - t0) / local;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const spoken = { voice: 'spoken' } as const;
const crowd = { voice: 'choir' } as const;

const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Shut it down! (Shut it down!)', 4, crowd),
  At(id, t[1], 'Every AI chip where we can see it', 4),
  At(id, t[2], 'Shut it down! (Shut it down!)', 4, crowd),
  At(id, t[3], 'Every nation, sign it, mean it', 4),
  At(id, t[4], 'Not a pause, not a promise, not a press release', 8),
  At(id, t[5], 'Shut it down! (Shut it down!)', 4, crowd),
  At(id, t[6], 'And let the whole world breathe', 8),
];
const pre = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'If not now, then when?', 4),
  At(id, t[1], 'If not us, then who?', 4),
  At(id, t[2], "It doesn't take a miracle", 4),
  At(id, t[3], 'Just a world that wants to live, and that means you', 8),
];

const lines: LyricLine[] = [
  At('intro', 3.59, 'The race to build an AI smarter than every human being alive?', 12, spoken),
  At('intro', 12.05, 'Shut it down!', 2, crowd),
  At('intro', 14.5, 'Shut it down!', 2, crowd),

  At('v1', 20.426, "It's not one reckless company, it's not one rogue lab", 8),
  At('v1', 24.016, "It's not about whose flag is on it, not good guys versus bad", 8),
  At('v1', 28.005, 'A mind that smart has got no reins for anyone to grab', 8),
  At('v1', 32.074, 'If anyone, anywhere builds it, then everyone, everywhere... DIES!', 8),
  At('v1', 36.064, "It isn't a border problem, you can't wall off the air", 8),

  ...pre('pre1', [40.293, 42.287, 44.521, 46.596]),
  ...chorus('chorus1', [52.34, 54.574, 56.649, 58.564, 60.319, 64.309, 67.101]),

  At('v2', 72.287, 'World War Two: sixty million served, six hundred thousand planes', 8),
  At('v2', 76.197, 'To win that war. And this won\'t cost one percent of the same', 8),
  At('rules', 80.027, 'Put the AI chips where watchers from rival nations count each rack', 8),
  At('rules', 84.016, 'Nine top chips in your garage, unwatched? Illegal, flat', 8),
  At('rules', 88.165, "A new recipe for smarter AI? Don't publish that.", 8),

  ...pre('pre2', [92.314, 94.229, 96.463, 98.457]),
  ...chorus('chorus2', [104.202, 106.516, 108.59, 110.505, 112.261, 116.25, 118.963]),

  At('bridge', 124.787, "You don't have to agree on jobs", 8),
  At('bridge', 128.777, "You don't have to agree on robot war", 8),
  At('bridge', 132.686, "You don't have to agree on anything", 6),
  At('bridge', 135.718, "But that we'd rather live, that's what we're marching for", 8),
  At('quarter', 140.346, 'If everyone believed a quarter of it', 6),
  At('quarter', 143.777, 'And knew that everyone else did too', 8),
  At('quarter', 148.484, 'Moms and dads and cops and soldiers', 6),
  At('quarter', 151.915, 'Would be marching right beside you', 8),

  ...chorus('final', [157.819, 159.973, 162.048, 163.883, 165.638, 169.628, 172.42]),

  At('outro', 182.314, 'Call your representatives.', 4, spoken),
  At('outro', 184.5, 'Vote in the primaries.', 4, spoken),
  At('outro', 186.8, 'March, lawfully and loudly.', 4, spoken),
  At('outro', 189.5, 'Talk about it.', 4, spoken),
  At('outro', 193.404, 'Shut it down.', 2, crowd),
];

export const score: Score = {
  id: 'shut-it-down',
  title: 'Shut It Down',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'A minor',
  leadIn: SECTION_STARTS[0][3],
  bars: acc,
  sections,
  lines,
};

export default score;
