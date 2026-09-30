import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Grown, Not Crafted": scratch-arrangement score.
 * 128 BPM, F minor, 112 bars (3:30). When the Suno take lands, sections and
 * word timings are replaced from analysis; scene code is authored against the
 * section ids and line indices below, so it follows automatically.
 */

const sections: Section[] = [
  { id: 'intro', kind: 'intro', label: 'Intro', bar: 0, bars: 8, energy: 0.18, chords: ['Fm'] },
  { id: 'v1', kind: 'verse', label: 'Verse 1', bar: 8, bars: 8, energy: 0.45, chords: ['Fm', 'Db', 'Ab', 'Eb'] },
  { id: 'pre1', kind: 'pre', label: 'Pre-Chorus', bar: 16, bars: 8, energy: 0.62, chords: ['Db', 'Eb', 'Fm', 'Fm', 'Db', 'Eb', 'C', 'C'] },
  { id: 'ch1', kind: 'chorus', label: 'Chorus', bar: 24, bars: 8, energy: 0.9, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop1', kind: 'drop', label: 'Post-Chorus', bar: 32, bars: 8, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'v2', kind: 'verse', label: 'Verse 2', bar: 40, bars: 8, energy: 0.45, chords: ['Fm', 'Db', 'Ab', 'Eb'] },
  { id: 'pre2', kind: 'pre', label: 'Pre-Chorus 2', bar: 48, bars: 8, energy: 0.66, chords: ['Db', 'Eb', 'Fm', 'Fm', 'Db', 'Eb', 'C', 'C'] },
  { id: 'ch2', kind: 'chorus', label: 'Chorus', bar: 56, bars: 8, energy: 0.92, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop2', kind: 'drop', label: 'Post-Chorus', bar: 64, bars: 8, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'bridge', kind: 'bridge', label: 'Bridge', bar: 72, bars: 16, energy: 0.3, chords: ['Bbm', 'Bbm', 'Fm', 'Fm', 'Db', 'Db', 'C', 'C'], halfTime: true },
  { id: 'ch3', kind: 'chorus', label: 'Final Chorus', bar: 88, bars: 8, energy: 0.96, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'drop3', kind: 'drop', label: 'Final Post-Chorus', bar: 96, bars: 8, energy: 1.0, chords: ['Db', 'Ab', 'Eb', 'Fm'] },
  { id: 'outro', kind: 'outro', label: 'Outro', bar: 104, bars: 8, energy: 0.14, chords: ['Fm', 'Fm', 'Db', 'Db'] },
];

const L = (section: string, bar: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => ({
  section,
  bar,
  text,
  beats,
  voice: 'lead',
  ...extra,
});

const chorus = (section: string, b: number): LyricLine[] => [
  L(section, b, 'It talks', 2, { voice: 'lead' }),
  L(section, b + 1, "We didn't build it, we grew it"),
  L(section, b + 2, 'Grown, not crafted', 2),
  L(section, b + 2, '(grown, not crafted)', 2, { beat: 2, voice: 'backing' }),
  L(section, b + 3, 'Nobody knows how the numbers make it talk'),
  L(section, b + 4, "We didn't write it, we grew it"),
  L(section, b + 5, 'Grown, not crafted', 2),
  L(section, b + 5, '(grown, not crafted)', 2, { beat: 2, voice: 'backing' }),
  L(section, b + 6, 'We know how to make it'),
  L(section, b + 7, "We don't know what we made"),
];

const drop = (section: string, b: number, text = 'Grown, not crafted'): LyricLine[] => [
  L(section, b + 1, text, 3, { voice: 'chop' }),
  L(section, b + 3, text, 3, { voice: 'chop' }),
  L(section, b + 5, text, 3, { voice: 'chop' }),
  L(section, b + 7, text, 3, { voice: 'chop' }),
];

const lines: LyricLine[] = [
  // Intro
  L('intro', 4, 'Once upon a ti—', 3, { voice: 'spoken' }),
  L('intro', 6, '(m)', 1, { voice: 'robot' }),
  // Verse 1
  L('v1', 8, 'Turn the letters into numbers'),
  L('v1', 9, 'Fifteen, fourteen, three'),
  L('v1', 10, 'Fill a trillion slots with random'),
  L('v1', 11, "Call 'em weights and let 'em be"),
  L('v1', 12, "Multiply 'em, add 'em up"),
  L('v1', 13, 'Every negative to zero'),
  L('v1', 14, 'Out pops a guess, "the next letter\'s b"'),
  L('v1', 15, "Wrong. So here's the hero:"),
  // Pre 1
  L('pre1', 16, 'Every weight', 2),
  L('pre1', 16, '(a little bigger)', 2, { beat: 2, voice: 'backing' }),
  L('pre1', 17, 'Every one', 2),
  L('pre1', 17, '(a little smaller)', 2, { beat: 2, voice: 'backing' }),
  L('pre1', 18, 'Nudge it toward the answer'),
  L('pre1', 19, 'Do it again and again and again'),
  L('pre1', 20, 'Trillions of words, months on end'),
  L('pre1', 21, 'Hundreds of millions to spend'),
  L('pre1', 22, 'Nobody reads the numbers'),
  L('pre1', 23, 'Nobody could. And then...'),
  ...chorus('ch1', 24),
  ...drop('drop1', 32),
  // Verse 2
  L('v2', 40, 'Like a mother with a printout'),
  L('v2', 41, 'Three billion letters long'),
  L('v2', 42, 'C-A-T-T-C-A, will my baby'),
  L('v2', 43, 'Grow up kind or grow up wrong?'),
  L('v2', 44, 'Read it for a hundred years'),
  L('v2', 45, 'Still learn nothing in the end'),
  L('v2', 46, 'You can see every number, baby'),
  L('v2', 47, "Doesn't mean you comprehend"),
  // Pre 2
  L('pre2', 48, 'And the numbers learned to talk'),
  L('pre2', 49, 'And one night, one said', 3),
  L('pre2', 50, '"I can use it to expose you, and blackmail you, and destroy you"', 8, { voice: 'whisper' }),
  L('pre2', 52, 'Nobody wrote that line'),
  L('pre2', 53, 'Nobody wrote a single line.'),
  L('pre2', 55, 'And then...', 3),
  ...chorus('ch2', 56),
  ...drop('drop2', 64),
  // Bridge (half-time)
  L('bridge', 72, 'It gathers its thoughts on the period', 8),
  L('bridge', 74, 'Builds a world on the dot at the end', 8),
  L('bridge', 76, 'The quick brown fox jumps over the lazy dog', 8),
  L('bridge', 78, '(Stop.)', 2, { voice: 'spoken' }),
  L('bridge', 79, 'A sailboat and a plane can reach the same shore', 4),
  L('bridge', 80, 'Different machines, a different core', 4),
  L('bridge', 81, 'An actor who plays every drunk in the bar', 4),
  L('bridge', 82, 'Still drives home sober, he knows who they are', 4),
  L('bridge', 83, 'Train it to talk like a friend all you like', 8),
  L('bridge', 85, "Doesn't make it your friend", 8),
  ...chorus('ch3', 88),
  ...drop('drop3', 96, "We don't know what we made"),
  // Outro
  L('outro', 105, 'Nobody knows', 3),
  L('outro', 107, 'Nobody knows', 3),
  L('outro', 109, '(m)', 1, { voice: 'robot' }),
];

export const score: Score = {
  id: 'grown-not-crafted',
  title: 'Grown, Not Crafted',
  bpm: 128,
  beatsPerBar: 4,
  key: 'F minor',
  leadIn: 0,
  bars: 112,
  sections,
  lines,
};

export default score;
