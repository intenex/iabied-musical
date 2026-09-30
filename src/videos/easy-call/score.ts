import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Easy Call" (No. 01, the overture) — score matched to Suno take 1
 * (120.2 BPM, D minor, 114 bars ≈ 3:47). Section lengths and line positions
 * follow the real arrangement (Whisper + the take's embedded line stamps);
 * tools/align refines every word's time from the recording.
 *
 * The take differs from the first lyric draft: every chorus sings "If anyone
 * builds it, everyone dies" three times as lead (no backing echo), and the
 * first chorus ends with a two-bar instrumental tag before verse 2.
 */

const sections: Section[] = [
  { id: 'intro', kind: 'intro', label: 'Intro', bar: 0, bars: 8, energy: 0.12, chords: ['Dm'] },
  { id: 'v1', kind: 'verse', label: 'Verse 1', bar: 8, bars: 8, energy: 0.42, chords: ['Dm', 'Bb', 'F', 'C'] },
  { id: 'pre1', kind: 'pre', label: 'Pre-Chorus', bar: 16, bars: 5, energy: 0.6, chords: ['Bb', 'C', 'Dm', 'Dm', 'A'] },
  { id: 'ch1', kind: 'chorus', label: 'Chorus', bar: 21, bars: 18, energy: 0.9, chords: ['Dm', 'Bb', 'F', 'C'] },
  { id: 'v2', kind: 'verse', label: 'Verse 2', bar: 39, bars: 9, energy: 0.48, chords: ['Dm', 'Bb', 'F', 'C'] },
  { id: 'pre2', kind: 'pre', label: 'Pre-Chorus 2', bar: 48, bars: 5, energy: 0.64, chords: ['Bb', 'C', 'Dm', 'Dm', 'A'] },
  { id: 'ch2', kind: 'chorus', label: 'Chorus', bar: 53, bars: 16, energy: 0.95, chords: ['Dm', 'Bb', 'F', 'C'] },
  { id: 'bridge', kind: 'bridge', label: 'Bridge', bar: 69, bars: 18, energy: 0.55, chords: ['Bb', 'F', 'C', 'Dm'] },
  { id: 'break', kind: 'break', label: 'Breakdown', bar: 87, bars: 4, energy: 0.2, chords: ['Dm'] },
  { id: 'ch3', kind: 'chorus', label: 'Final Chorus', bar: 91, bars: 18, energy: 1.0, chords: ['Dm', 'Bb', 'F', 'C'] },
  { id: 'outro', kind: 'outro', label: 'Outro', bar: 109, bars: 5, energy: 0.1, chords: ['Dm', 'Dm', 'Bb', 'Bb', 'Dm'] },
];

const S = Object.fromEntries(sections.map((s) => [s.id, s.bar])) as Record<string, number>;

/** a line at `rel` bars into its section (fractional and negative = pickup allowed) */
const L = (section: string, rel: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = S[section] + rel;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const pre = (id: string): LyricLine[] => [
  L(id, -0.12, "I can't see the path", 4.5),
  L(id, 1.28, 'But I know where the paths all go', 3),
  L(id, 2.15, "You don't need a map", 4),
  L(id, 3.23, 'When every road runs downhill, you know', 6),
];

/** the chorus head, as the take sings it (pickup "It's an" a beat before the downbeat) */
const head = (id: string): LyricLine[] => [
  L(id, -0.1, "It's an easy call", 4),
  L(id, 1.03, '(Easy, easy call)', 3, { voice: 'backing' }),
  L(id, 2.02, "Don't have to see it coming to see the fall", 7),
  L(id, 3.98, "It's an easy call", 4),
  L(id, 5.05, '(Easy, easy call)', 3, { voice: 'backing' }),
  L(id, 5.99, "I can't tell you when, but I can tell you all", 8),
];

const chorus = (id: string): LyricLine[] => [
  ...head(id),
  L(id, 8.14, 'If anyone builds it, everyone dies', 4),
  L(id, 9.26, 'If anyone builds it, everyone dies', 4),
  L(id, 10.2, 'If anyone builds it, everyone dies', 4),
  L(id, 11.53, 'Not a metaphor, not a scare, not a someday maybe-so', 9),
  L(id, 13.97, "It's an easy call", 5),
  L(id, 15.47, 'And I thought you should know', 5),
];

const lines: LyricLine[] = [
  // Intro: close-mic spoken voice over the clock
  L('intro', 1.53, "Some things about the future, you can't know.", 8, { voice: 'spoken' }),
  // the take leaves a long breath before "you can."
  L('intro', 4.9, 'Some things...', 3, { voice: 'spoken' }),
  L('intro', 5.88, 'you can.', 2, { voice: 'spoken' }),
  // Verse 1: a line a bar
  ...[
    'Drop an ice cube in the water',
    "Every molecule's a storm",
    "Couldn't tell you where a single one goes",
    'I can tell you it gets warm',
    'Buy a ticket for the lottery',
    'Pick your numbers, make a wish',
    "Couldn't tell you what the balls will say",
    'I can tell you this:',
  ].map((txt, i) => L('v1', [0.05, 1.13, 2.15, 3.06, 4.16, 5.21, 6.19, 7.1][i], txt, 3.5)),
  ...pre('pre1'),
  ...chorus('ch1'),
  // Verse 2
  L('v2', 0.02, 'Nineteen-oh-one, Wilbur Wright', 4),
  L('v2', 1.1, 'Told his brother with a sigh', 3.5),
  L('v2', 2.22, '"Man won\'t fly for a thousand years"', 6),
  L('v2', 4.21, "Nineteen-oh-three, they're in the sky", 3.5),
  L('v2', 5.2, 'Nobody ever calls the when', 3.5),
  L('v2', 6.17, 'The when is fog, it always was', 3.5),
  L('v2', 7.11, "But if physics says it's possible", 3.5),
  L('v2', 8.09, 'Somebody builds it. Somebody does.', 4),
  ...pre('pre2'),
  ...chorus('ch2'),
  // Bridge: the choir's once-upon-a-times, then the spoken line
  L('bridge', 0.19, 'Once upon a time the air turned to poison', 7, { voice: 'choir' }),
  L('bridge', 1.91, 'And the world was never the same', 7, { voice: 'choir' }),
  L('bridge', 4.11, 'Once upon a time the stone turned to forest', 7, { voice: 'choir' }),
  L('bridge', 5.88, 'And the world was never the same', 7, { voice: 'choir' }),
  L('bridge', 8.12, 'Once upon a time we planted the barley', 7, { voice: 'choir' }),
  L('bridge', 9.89, 'And the world was never the same', 7, { voice: 'choir' }),
  L('bridge', 12.09, 'Once upon a time', 6, { voice: 'choir' }),
  L('bridge', 14.03, 'Humanity was on the brink of building a mind smarter than itself.', 10, { voice: 'spoken' }),
  // Breakdown: whispered
  L('break', -0.14, 'Normality always ends', 5, { voice: 'whisper' }),
  L('break', 1.95, 'Normality always ends', 5, { voice: 'whisper' }),
  L('break', 2.84, '(It always ends)', 3, { voice: 'backing' }),
  // Final chorus: the head, twice the thesis, then the turn
  ...head('ch3'),
  L('ch3', 7.97, 'If anyone builds it, everyone dies', 4),
  L('ch3', 9.13, 'If anyone builds it, everyone dies', 4),
  L('ch3', 9.93, "But nobody's built it yet", 2.2),
  L('ch3', 10.49, '(not yet)', 1.8, { voice: 'backing' }),
  L('ch3', 10.99, 'We can still decide', 3),
  L('ch3', 12.05, '(decide)', 2, { voice: 'backing' }),
  L('ch3', 13.9, "It's an easy call", 6),
  L('ch3', 15.91, 'And I thought you should know', 6),
  // Outro
  L('outro', 2.35, "Where there's life... there's hope.", 6, { voice: 'spoken' }),
];

export const score: Score = {
  id: 'easy-call',
  title: 'Easy Call',
  bpm: 120.21,
  beatsPerBar: 4,
  key: 'D minor',
  leadIn: 0.18,
  bars: 114,
  sections,
  lines,
};

export default score;
