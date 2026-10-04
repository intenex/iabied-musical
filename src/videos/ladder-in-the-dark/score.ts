import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Ladder in the Dark" (No. 17) — score matched to Suno take 1 (3:27.2): a
 * menacing minimal hip-hop stomp (distorted kick and stomps, metal clanks,
 * a choir drone, cash-register rings). The Style asked 78 BPM; the take runs
 * at about 77.0 (multi-lag onset autocorrelation on the percussive split, the
 * same in every section; the double, 154, scores just below it), and the
 * aligned downbeats fit 76.96. LEAD_IN puts the bar grid on the hooks'
 * downbeats (Suno's stamps put every hook line on one). Section starts are
 * those downbeats; line positions come from the take's embedded line stamps
 * (songs/17-…/work/stamps.srt), except "Every rung, more money.", which
 * shares a stamp with the line before it and is placed where the aligner
 * hears it. tools/align refines every word from the recording. The take sings
 * `songs/17-ladder-in-the-dark/lyrics.md` as written, except that the second
 * hook sings "In the dark, in the dark" twice and verse 2 sings "One more
 * rung. One more rung." twice: the take wins. "A.I." is shown as "AI".
 *
 * Voices:
 *   THE NARRATOR, one cold, commanding male voice, spoken (the intro, the
 *     outro's easy call, hard call and "Climb down."): 'spoken'.
 *   The same voice rapping (the verses, the bridge): 'lead'.
 *   THE GANG CHANT, the hook (it climbs in pitch each time): 'choir'. Its
 *     echoes "(climb)" and "(boom)" stay inside the line, as sung.
 * Verse 1 is split at "Boss says" (v1: every lab climbing blind; boss: the
 * 80% executive) and verse 2 at "Maybe the next rung's fine" (v2: world
 * leaders and the rung nobody can calculate; loop: one more rung), so every
 * section has one idea. The spoken intro has one sentence per line.
 */

const BPM = 76.96;
const LEAD_IN = 0.543;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's downbeat on the aligned grid; a pickup line may start just before it), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (spoken: every AI company on a ladder in the dark; the first rung pays ten billion dollars)', 0, 0.3],
  ['hook1', 'chorus', 'Hook 1 (the gang chant: climb, five times more each rung; nobody knows which one is the top)', 31.755, 0.9],
  ['v1', 'verse', 'Verse 1 (every AI lab climbing blind; one step is the last step)', 56.7, 0.6],
  ['boss', 'verse', 'Verse 1, the boss ("eighty percent sure I can tame the blast"; flip it: one in five)', 69.16, 0.7],
  ['hook2', 'chorus', 'Hook 2 (higher)', 87.926, 0.9],
  ['v2', 'verse', 'Verse 2 (world leaders climbing; nobody can name the fatal rung)', 112.85, 0.6],
  ['loop', 'verse', 'Verse 2, the loop (maybe the next rung pays; then we are right back here; one more rung)', 125.3, 0.7],
  ['bridge', 'bridge', "Bridge (one world lab is still a ladder; it doesn't matter who's in charge)", 137.78, 0.6],
  ['hook3', 'chorus', 'Hook 3 (highest)', 153.38, 1.0],
  ['outro', 'outro', 'Outro (spoken: easy to call, hard to call when; "Climb down.")', 178.32, 0.3],
];
const END = 207.2;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['Cm'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const spoken = { voice: 'spoken' } as const;
const chant = { voice: 'choir' } as const;

/** the hook, as the gang chants it (hook 2 sings "In the dark, in the dark" twice) */
const hook = (id: string, t: number[], darkTwice = false): LyricLine[] => {
  const out: LyricLine[] = [
    At(id, t[0], 'Climb (climb), fifty billion', 4, chant),
    At(id, t[1], 'Climb (climb), two-fifty billion', 4, chant),
    At(id, t[2], 'Climb (climb), a trillion and a quarter', 4, chant),
    At(id, t[3], 'Climb (climb), nobody knows where the ladder ends', 5, chant),
    At(id, t[4], 'In the dark, in the dark', darkTwice ? 2 : 4, chant),
  ];
  let k = 5;
  if (darkTwice) out.push(At(id, t[k++], 'In the dark, in the dark', 2, chant));
  out.push(
    At(id, t[k++], 'Every rung pays five times more', 3, chant),
    At(id, t[k++], 'And the top one (boom)', 5, chant),
    At(id, t[k++], "Nobody knows which one's the top one", 3, chant),
  );
  return out;
};

const lines: LyricLine[] = [
  // intro (spoken, one sentence per line)
  At('intro', 8.856, 'Picture every AI company on a ladder in the dark.', 6, spoken),
  At('intro', 13.723, 'Every rung up, a smarter AI.', 4, spoken),
  At('intro', 17.9, 'Every rung, more money.', 4, spoken),
  At('intro', 21.064, 'And the top rung blows up the ladder, and everybody on Earth.', 7, spoken),
  At('intro', 26.569, 'First rung: ten billion dollars.', 6, spoken),

  // hook1
  ...hook('hook1', [31.755, 34.867, 37.979, 41.09, 44.681, 47.793, 50.106, 54.495]),

  // v1
  At('v1', 56.41, "Every AI lab is climbing, can't see a thing", 4),
  At('v1', 59.84, 'Hands on the rungs, hear the money ring', 3),
  At('v1', 62.394, 'Each step up, a smarter machine, five times the pay', 4),
  At('v1', 65.585, "One step's the last step. Which one? Can't say.", 4),

  // boss
  At('boss', 68.856, 'Boss says, "If I stop, somebody else climbs higher', 4),
  At('boss', 71.888, 'Better me up top than a worse one, a liar', 4),
  At('boss', 75.16, "I'm eighty percent sure I can tame the blast", 4),
  At('boss', 77.952, 'So it\'s my duty to get there first, fast"', 5),
  At('boss', 81.941, "Flip his eighty: one in five, we're all through", 3),
  At('boss', 84.176, "And real AI bosses say that number out loud. It's true.", 5),

  // hook2
  ...hook('hook2', [87.926, 91.037, 94.149, 97.261, 100.771, 102.287, 103.883, 106.197, 110.665], true),

  // v2
  At('v2', 112.819, 'World leaders climbing, "national security"', 4),
  At('v2', 115.691, '"If we don\'t, they will, can\'t let them get ahead of me"', 4),
  At('v2', 118.883, 'No scientist alive can name the fatal rung', 3),
  At('v2', 121.356, 'Is it two-fifty-seven thousand AI chips? Nobody can do that sum', 4),

  // loop
  At('loop', 124.867, "Maybe the next rung's fine and somebody gets rich", 4),
  At('loop', 127.979, "Then we're right back here, same dark, same pitch", 4),
  At('loop', 131.09, 'One more rung. One more rung.', 4),
  At('loop', 134.202, 'One more rung. One more rung.', 4),

  // bridge
  At('bridge', 137.234, 'Build one world lab, put every nation on the ladder', 4),
  At('bridge', 140.505, 'Still a ladder. Still the dark. Doesn\'t matter.', 3),
  At('bridge', 142.979, "It doesn't matter who's in charge", 3),
  At('bridge', 144.894, 'Nobody alive knows how to tame the blast', 3),
  At('bridge', 146.968, "It doesn't matter whose flag is on the rung", 3),
  At('bridge', 149.681, "If anyone gets to the top, everybody's done", 5),

  // hook3
  ...hook('hook3', [153.351, 156.463, 159.574, 163.085, 166.197, 169.309, 171.622, 176.09]),

  // outro (spoken)
  At('outro', 179.601, "Easy to call: if we keep climbing, we don't make it.", 9, spoken),
  At('outro', 186.941, 'Hard to call: when.', 5, spoken),
  At('outro', 190.771, 'Climb down.', 2, spoken),
];

export const score: Score = {
  id: 'ladder-in-the-dark',
  title: 'Ladder in the Dark',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
