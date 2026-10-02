import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Could a Superintelligence Do That?" (No. 09) — score matched to Suno take 1:
 * a 1960s game-show swing number, 3:11. The Style asks for 176 BPM; the take
 * runs at about 176.5 (beat tracking over 20–190 s). Section starts and line
 * positions come from the take's embedded line stamps (seconds, converted to
 * bars below); tools/align refines every word from the recording.
 *
 * Two characters, two genders, so a listener always knows who is speaking:
 *   THE HOSTESS (female): voice 'lead', sung, and in the spoken outro.
 *   MR. SOBERSKEPTIC (male baritone): voice 'duet', sung or shouted.
 *   THE ANNOUNCER (the big spoken intro): voice 'spoken'.
 *   The backing singers: 'choir' for their own lines ("Humans did that too!",
 *   "Nature's just the floor!"), 'backing' for the parenthesized answers in the
 *   chorus and bridge, and for the audience's "Ooooh!".
 *
 * Long lines are split at a sentence break so each read-along line fits the
 * frame ("Question one!" / the question). Verse 3 is split at the "Bonus round"
 * stamp and the bridge at "AlphaFold!", so each builder gets one hero idea.
 */

const BPM = 176.5;
const LEAD_IN = 0.07;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (live from Studio Nine)', 0, 0.4],
  ['ch1', 'chorus', 'Chorus', 21.14, 0.95],
  ['v1', 'verse', 'Verse 1 (question one: the power light)', 32.31, 0.7],
  ['v2', 'verse', 'Verse 2 (question two: the gutted computer)', 55.21, 0.7],
  ['ch2', 'chorus', 'Chorus 2', 75.16, 0.95],
  ['v3', 'verse', 'Verse 3 (question three: the smallest factory)', 86.17, 0.7],
  ['bonus', 'verse', 'Bonus round (where does wood come from?)', 106.44, 0.8],
  ['br1', 'bridge', 'Bridge 1 (2008: never!)', 122.39, 0.4],
  ['br2', 'bridge', 'Bridge 2 (AlphaFold; nature is the floor)', 138.43, 0.6],
  ['final', 'chorus', 'Final Chorus (key change)', 152.15, 1.0],
  ['outro', 'outro', 'Outro (next week: all of humanity)', 171.14, 0.3],
];
const END = 191.0;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['C'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const skeptic = { voice: 'duet' } as const;
const announcer = { voice: 'spoken' } as const;
const choir = { voice: 'choir' } as const;
const backing = { voice: 'backing' } as const;

/** one beat at the take's tempo (s) */
const B = 60 / BPM;

/** the chorus, the same words three times (each from its own stamps) */
const chorus = (id: string, t: number[], last = 8): LyricLine[] => [
  At(id, t[0], 'Could a superintelligence do that?', 6),
  At(id, t[0] + 6 * B, '(Do that!)', 2, backing),
  At(id, t[1], 'Could a superintelligence do that?', 6),
  At(id, t[1] + 6 * B, '(Ding ding!)', 2, backing),
  At(id, t[2], "If the laws of physics let it, and it's smart enough to try", 8),
  At(id, t[3], 'Could it?', 2),
  At(id, t[3] + 2 * B, '(Yes!)', 1.5, backing),
  At(id, t[3] + 4 * B, 'Would it?', 2),
  At(id, t[3] + 6 * B, "(Don't ask why!)", last, backing),
];

const lines: LyricLine[] = [
  // the announcer, one sentence per line
  At('intro', 2.0, 'Live from Studio Nine,', 4, announcer),
  At('intro', 3.6, "it's the quiz show where we ask if a superintelligent AI could really pull off the scary stuff,", 16, announcer),
  At('intro', 8.6, 'and the answer is always YES!', 5, announcer),
  At('intro', 10.6, 'Please welcome your hostess!', 4, announcer),

  ...chorus('ch1', [21.144, 23.856, 26.569, 29.601]),

  At('v1', 32.314, 'Question one!', 3),
  At('v1', 33.5, 'A phone is plugged into a speaker with a tiny power light', 10),
  At('v1', 37.66, "Film that light and nothing else: can you steal the phone's secret code tonight?", 14),
  At('v1', 42.766, "Pfft! Obviously not! A little light can't spill a code!", 10, skeptic),
  At('v1', 46.516, 'Buzz! It flickers with the secret, and some humans read it with a phone!', 12),
  At('v1', 50.984, 'I thought this show stuck to the facts!', 5, skeptic),
  At('v1', 52.819, "That's the fact! It's already known!", 6),

  At('v2', 55.213, 'Question two!', 3),
  At('v2', 56.4, 'Rip out the wifi, mics, the speakers, every drive', 10),
  At('v2', 60.239, 'Can the mind inside still get a message out?', 7),
  At('v2', 62.872, "Not a peep! It's sealed up tight!", 7, skeptic),
  At('v2', 65.665, 'Ding ding! Work the memory chips just right, they hum a radio song!', 12),
  At('v2', 70.133, 'Humans did that too!', 6, choir),
  At('v2', 72.766, 'Ooooh!', 5, backing),

  ...chorus('ch2', [75.16, 77.872, 80.505, 83.457]),

  At('v3', 86.17, 'Question three!', 3),
  At('v3', 87.3, "What's the smallest little factory that builds copies of itself from sunlight, air and soil?", 14),
  At('v3', 91.995, 'Self-copying machines? A fantasy! Ten meters wide at least, and years of toil!', 14, skeptic),
  At('v3', 96.941, 'Look outside! A blade of grass!', 6),
  At('v3', 99.2, 'One algae cell, too small to see, makes a copy in a few hours!', 14),
  At('v3', 104.441, 'Ooooh!', 5, backing),

  At('bonus', 106.436, 'Bonus round!', 3),
  At('bonus', 107.6, "A tree grows from a seed, so where'd the tons of wood come from?", 14),
  At('bonus', 112.819, 'The soil!', 2, skeptic),
  At('bonus', 113.697, 'The sunlight!', 2, skeptic),
  At('bonus', 114.495, "It's the air!", 4),
  At('bonus', 116.4, 'It spins the air to wood, a factory run on sun!', 14),

  // the bridge slows down (half-time feel)
  At('br1', 122.394, 'Back in two thousand eight, the experts swore,', 12),
  At('br1', 126.6, '"Predict the shape a protein folds? Never!', 12),
  At('br1', 131.09, "That's a thousand years of lab work!", 9),
  At('br1', 134.6, 'Far too hard for any computer, however clever!"', 11),

  At('br2', 138.431, 'AlphaFold!', 3),
  At('br2', 139.6, '(A narrow little AI!)', 4, backing),
  At('br2', 141.0, 'Nobel Prize!', 3),
  At('br2', 142.3, '(Twenty twenty-four!)', 4, backing),
  At('br2', 143.936, 'If life can do it, folks, a mind can do it, and do more', 12),
  At('br2', 148.324, "Nature's just the floor!", 10, choir),

  ...chorus('final', [152.154, 154.867, 157.66, 163.484], 16),

  // the hostess signs off (spoken), one sentence per line
  At('outro', 171.144, 'And remember, folks:', 4),
  At('outro', 172.6, 'every trick tonight is one that humans already know.', 10),
  At('outro', 176.2, "Imagine the ones we don't!", 5),
  At('outro', 178.0, 'Join us next week, when our contestant is all of humanity!', 12),
];

export const score: Score = {
  id: 'could-a-superintelligence-do-that',
  title: 'Could a Superintelligence Do That?',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
