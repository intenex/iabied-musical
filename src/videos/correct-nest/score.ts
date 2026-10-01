import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Correct Nest" (No. 06) — score matched to Suno take 1: intimate indie
 * folk duet, ~81 BPM, 4:07. Section starts and line positions come from the
 * take's embedded line stamps (seconds, converted to bars below); tools/align
 * refines every word from the recording.
 *
 * The take: a spoken storybook intro (female), the boy-bird (male) and the
 * girl-bird (female) trade verses and join on the choruses; verse 3 is his
 * question then her answer; the bridge points at Earth; a hushed spoken
 * outro (him, then her).
 */

const BPM = 81;
const LEAD_IN = 0.16;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (the storyteller)', 0, 0.2],
  ['v1', 'verse', 'Verse 1 (the boy-bird)', 32.0, 0.4],
  ['v2', 'verse', 'Verse 2 (the girl-bird)', 55.69, 0.45],
  ['ch1', 'chorus', 'Chorus', 79.47, 0.7],
  ['v3', 'verse', 'Verse 3 (him, then her)', 103.25, 0.5],
  ['ch2', 'chorus', 'Chorus', 145.13, 0.8],
  ['bridge', 'bridge', 'Bridge (Earth)', 168.67, 0.55],
  ['ch3', 'chorus', 'Final Chorus', 205.93, 1.0],
  ['outro', 'outro', 'Outro', 230.98, 0.15],
];
const END = 247.2;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['G'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const chorus = (id: string, t: number[], final = false): LyricLine[] => [
  At(id, t[0], 'Smart is how you steer', 3),
  At(id, t[1], "It's not where you steer to", 4),
  At(id, t[2], final ? "It could know the world you'd call correct" : "They could name the nest we'd call correct", 4),
  At(id, t[3], 'And never build it for you', 4),
  At(id, t[4], final ? "It's not aiming where you're aiming" : "They're not aiming where we're aiming", 4),
  At(id, t[5], final ? 'It was never aiming here' : 'They were never aiming here', 3),
  At(id, t[6], final ? "Oh, it's not aiming where you're aiming" : "Oh, they're not aiming where we're aiming", 5),
  At(id, t[7], 'Never here', 4),
];

const lines: LyricLine[] = [
  At('intro', 4.55, 'Once, around a faraway star, there lived a people of birds.', 9, { voice: 'spoken' }),
  At('intro', 11.65, 'And the birds believed a nest was only right if it held a prime number of stones.', 9, { voice: 'spoken' }),
  At('intro', 18.35, 'Two. Three. Five. Seven. Never four. Never six.', 6, { voice: 'spoken' }),
  At('intro', 22.98, "To a bird, that wasn't a rule. It just felt... correct.", 10, { voice: 'spoken' }),
  ...[
    'Lying on the hill with you, counting up the stars',
    "Every one's a world out there with wiser minds than ours",
    "Two and three and five and seven, eleven's right and true",
    'Surely all the wisest minds up there must build them too',
  ].map((txt, i) => At('v1', [32.0, 38.06, 43.4, 49.63][i], txt, 7)),
  ...[
    'Oh, I think the sky is full of minds that never cared',
    'Never counted stones at all, just built their lives up there',
    "Ask them, and they'd know at once that four's the wrong amount",
    "Knowing's not the same as caring. They just don't care to count.",
  ].map((txt, i) => At('v2', [55.69, 61.6, 67.58, 73.48][i], txt, 7)),
  ...chorus('ch1', [79.47, 81.7, 84.73, 87.85, 90.64, 93.99, 95.75, 99.65]),
  ...[
    "But look how far we've come, love, ninety-one once fooled us all",
    'Till someone laid out seven rows of thirteen, wall to wall',
    "Every age we're getting wiser, won't the wise ones end up here?",
    'Two clever birds can read the winds the same, and still they part',
    "One flies off to the river, one flies home. Smart's not the heart.",
    'We agree on nests because we hatched with the same hearts inside',
    "Wisdom sharpens up the answer. It's the heart that picks the side.",
  ].map((txt, i) => At('v3', [103.25, 109.15, 114.81, 120.72, 125.43, 132.85, 138.83][i], txt, 7)),
  ...chorus('ch2', [145.13, 147.37, 150.32, 153.51, 155.51, 159.73, 162.05, 165.32]),
  ...[
    'See that little yellow star? The blue world, number three?',
    "They're growing minds from numbers there, as smart as minds can be",
    "And they're hoping if it's smart enough, it's bound to love them too",
    "Oh, love. That's just like hoping it would count the stones like you.",
    'Their nest is happy people, free and loved and safe at home',
  ].map((txt, i) => At('bridge', [168.67, 174.34, 180.56, 186.14, 193.56][i], txt, 7)),
  At('bridge', 198.43, "Can't they teach it?", 2),
  At('bridge', 200.11, "If they knew how. But they don't. They're on their own.", 7),
  ...chorus('ch3', [205.93, 208.17, 211.2, 214.39, 217.34, 220.69, 222.93, 227.79], true),
  At('outro', 230.98, "Do you think they'll figure it out in time?", 5, { voice: 'spoken' }),
  At('outro', 234.65, '...I hope so.', 3, { voice: 'spoken' }),
];

export const score: Score = {
  id: 'correct-nest',
  title: 'Correct Nest',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'G major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
