import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Grown, Not Crafted" — score matched to Suno take 1 (128.27 BPM, F minor,
 * 121 bars ≈ 3:46). Section lengths and line positions follow the real
 * arrangement; tools/align refines every word's time from the recording.
 * Scenes are authored against section ids and line indices, so they follow.
 */

const sections: Section[] = [
  { id: 'intro', kind: 'intro', label: 'Intro', bar: 0, bars: 5, energy: 0.18, chords: ['Fm'] },
  { id: 'v1', kind: 'verse', label: 'Verse 1', bar: 5, bars: 9, energy: 0.45, chords: ['Fm', 'Db', 'Ab', 'Eb'] },
  { id: 'pre1', kind: 'pre', label: 'Pre-Chorus', bar: 14, bars: 8, energy: 0.62, chords: ['Db', 'Eb', 'Fm', 'Fm', 'Db', 'Eb', 'C', 'C'] },
  { id: 'ch1', kind: 'chorus', label: 'Chorus', bar: 22, bars: 14, energy: 0.9, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop1', kind: 'drop', label: 'Post-Chorus', bar: 36, bars: 6, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'v2', kind: 'verse', label: 'Verse 2', bar: 42, bars: 8, energy: 0.45, chords: ['Fm', 'Db', 'Ab', 'Eb'] },
  { id: 'pre2', kind: 'pre', label: 'Pre-Chorus 2', bar: 50, bars: 10, energy: 0.66, chords: ['Db', 'Eb', 'Fm', 'Fm', 'Db', 'Eb', 'C', 'C'] },
  { id: 'ch2', kind: 'chorus', label: 'Chorus', bar: 60, bars: 14, energy: 0.92, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop2', kind: 'drop', label: 'Post-Chorus', bar: 74, bars: 5, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'bridge', kind: 'bridge', label: 'Bridge', bar: 79, bars: 13, energy: 0.3, chords: ['Bbm', 'Bbm', 'Fm', 'Fm', 'Db', 'Db', 'C', 'C'], halfTime: true },
  { id: 'ch3', kind: 'chorus', label: 'Final Chorus', bar: 92, bars: 14, energy: 0.96, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop3', kind: 'drop', label: 'Final Post-Chorus', bar: 106, bars: 11, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'outro', kind: 'outro', label: 'Outro', bar: 117, bars: 4, energy: 0.14, chords: ['Fm', 'Fm', 'Db', 'Db'] },
];

const S = Object.fromEntries(sections.map((s) => [s.id, s.bar])) as Record<string, number>;

/** a line at `rel` bars into its section (fractional bars allowed) */
const L = (section: string, rel: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = S[section] + rel;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

/** the chorus as Suno sings it: 14 bars with a 3-bar instrumental gap in the middle */
const chorus = (id: string, withItTalks = true): LyricLine[] => [
  ...(withItTalks ? [L(id, 0, 'It talks', 2)] : []),
  L(id, 0.5, "We didn't build it, we grew it", 4),
  L(id, 1.6, 'Grown, not crafted', 2),
  L(id, 2.5, '(grown, not crafted)', 2, { voice: 'backing' }),
  L(id, 3.3, 'Nobody knows how the numbers make it talk', 5),
  L(id, 8.5, "We didn't write it, we grew it", 4),
  L(id, 9.3, 'Grown, not crafted', 2),
  L(id, 10.2, '(grown, not crafted)', 2, { voice: 'backing' }),
  L(id, 11.2, 'We know how to make it', 4),
  L(id, 13.0, "We don't know what we made", 4),
];

// each chop enters 0.6 bars in and spills into the next bar
const chops = (id: string, rels: number[], text: string): LyricLine[] => rels.map((r) => L(id, r, text, 3, { voice: 'chop' }));

const lines: LyricLine[] = [
  // Intro: spoken right at the top, the sampled "m" two bars later
  L('intro', 1.5, 'Once upon a ti—', 3, { voice: 'spoken' }),
  L('intro', 2.5, '(m)', 1, { voice: 'robot' }),
  // Verse 1: eight lines across nine bars
  ...[
    'Turn the letters into numbers',
    'Fifteen, fourteen, three',
    'Fill a trillion slots with random',
    "Call 'em weights and let 'em be",
    "Multiply 'em, add 'em up",
    'Every negative to zero',
    'Out pops a guess, "the next letter\'s b"',
    "Wrong. So here's the hero:",
  ].map((txt, i) => L('v1', i * 1.125, txt, 4.5)),
  // Pre 1
  L('pre1', 0, 'Every weight', 2),
  L('pre1', 0.5, '(a little bigger)', 2, { voice: 'backing' }),
  L('pre1', 1, 'Every one', 2),
  L('pre1', 1.5, '(a little smaller)', 2, { voice: 'backing' }),
  L('pre1', 2, 'Nudge it toward the answer'),
  L('pre1', 3, 'Do it again and again and again'),
  L('pre1', 4, 'Trillions of words, months on end'),
  L('pre1', 5, 'Hundreds of millions to spend'),
  L('pre1', 6, 'Nobody reads the numbers'),
  L('pre1', 7, 'Nobody could. And then...', 3),
  ...chorus('ch1'),
  ...chops('drop1', [1.6, 2.6, 3.6, 4.6], 'Grown, not crafted'),
  // Verse 2
  L('v2', 0, 'Like a mother with a printout'),
  L('v2', 1, 'Three billion letters long'),
  L('v2', 2, 'C-A-T-T-C-A, will my baby'),
  L('v2', 3, 'Grow up kind or grow up wrong?'),
  L('v2', 4, 'Read it for a hundred years'),
  L('v2', 5, 'Still learn nothing in the end'),
  L('v2', 6, 'You can see every number, baby'),
  L('v2', 7, "Doesn't mean you comprehend"),
  // Pre 2 (ten bars in the take)
  L('pre2', 0, 'And the numbers learned to talk'),
  L('pre2', 1.7, 'And one night, one said', 3),
  L('pre2', 3.3, '"I can use it to expose you, and blackmail you, and destroy you"', 10, { voice: 'whisper' }),
  L('pre2', 6.1, 'Nobody wrote that line'),
  L('pre2', 7.3, 'Nobody wrote a single line.'),
  L('pre2', 8.8, 'And then...', 3),
  ...chorus('ch2'),
  ...chops('drop2', [1.6, 2.6, 3.6], 'Grown, not crafted'),
  // Bridge (thirteen bars in the take)
  L('bridge', 0.2, 'It gathers its thoughts on the period', 6),
  L('bridge', 1.7, 'Builds a world on the dot at the end', 6),
  L('bridge', 3.75, 'The quick brown fox jumps over the lazy dog', 7),
  L('bridge', 5.7, '(Stop.)', 2, { voice: 'spoken' }),
  L('bridge', 6.3, 'A sailboat and a plane can reach the same shore', 5),
  L('bridge', 7.9, 'Different machines, a different core', 3),
  L('bridge', 8.6, 'An actor who plays every drunk in the bar', 5),
  L('bridge', 10.1, 'Still drives home sober, he knows who they are', 4),
  L('bridge', 11.3, 'Train it to talk like a friend all you like', 3),
  L('bridge', 12.1, "Doesn't make it your friend", 3),
  ...chorus('ch3', false),
  // the take chants it once a bar for nine bars
  ...chops('drop3', [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => k + 0.3), "We don't know what we made").map((l) => ({ ...l, beats: 4 })),
  // Outro
  L('outro', 0.45, 'Nobody knows', 3),
  L('outro', 2.4, 'Nobody knows', 3),
  L('outro', 3.5, '(m)', 1, { voice: 'robot' }),
];

export const score: Score = {
  id: 'grown-not-crafted',
  title: 'Grown, Not Crafted',
  bpm: 128.27,
  beatsPerBar: 4,
  key: 'F minor',
  leadIn: 0.24,
  bars: 121,
  sections,
  lines,
};

export default score;
