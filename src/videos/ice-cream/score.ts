import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Ice Cream" (No. 05) — score matched to Suno take 1: bubblegum Y2K pop,
 * ~129 BPM, 2:58. Section starts and line positions come from the take's
 * embedded line stamps (seconds, converted to bars below); tools/align
 * refines every word from the recording.
 *
 * The take: a cold open on the hook, Mink (the AI, robotic vocoder) sings
 * verse 3 and the eerie bridge, a deadpan spoken aside (the 2025 Anthropic
 * finding) sits between them, and the final "Ice cream" lands alone over the
 * music box winding down, then once more, alone, at 2:56.
 */

const BPM = 129;
const LEAD_IN = 0.42;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro', 0, 0.4],
  ['v1', 'verse', 'Verse 1', 11.33, 0.6],
  ['ch1', 'chorus', 'Chorus', 31.36, 0.95],
  ['v2', 'verse', 'Verse 2', 48.51, 0.65],
  ['pre', 'pre', 'Pre-Chorus', 70.53, 0.75],
  ['ch2', 'chorus', 'Chorus', 78.35, 0.95],
  ['v3', 'verse', 'Verse 3 (Mink)', 94.47, 0.6],
  ['aside', 'break', 'Spoken aside', 112.18, 0.35],
  ['bridge', 'bridge', 'Bridge', 128.38, 0.4],
  ['ch3', 'chorus', 'Final Chorus', 154.87, 1.0],
  ['outro', 'outro', 'Outro', 171.4, 0.2],
];
const END = 177.92;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['C'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Ice cream! (Ice cream!)', 3.5),
  At(id, t[1], 'Nobody saw it coming', 3.5),
  At(id, t[2], 'Ice cream! (Ice cream!)', 3.5),
  At(id, t[3], 'And it has to be frozen', 3.5),
  At(id, t[4], "You don't get what you train for (no, no, no)", 5.5),
  At(id, t[5], 'You get ice cream', 2.5),
  At(id, t[6], "You don't get what you train for", 4),
  At(id, t[7], 'You get something weird and sweet (ice cream!)', 7),
];

const lines: LyricLine[] = [
  At('intro', 1.6, "You don't get what you train for", 10),
  At('intro', 6.78, 'You get ice cream!', 8),
  ...[
    'Aliens up in orbit, watching cavemen eat',
    '"Trained to crave energy! Someday they\'ll drink jet fuel, neat!"',
    'Smarter alien said, "No, no, it\'s sugar, salt, and fat',
    'They\'ll eat bear fat drenched in honey, salt flakes on top of that!"',
  ].map((txt, i) => At('v1', [11.33, 14.92, 18.43, 22.02][i], txt, 7.5)),
  At('v1', 25.93, '(Close!) (But no!)', 3, { voice: 'backing' }),
  At('v1', 27.6, "Walk into the supermarket, look what's in the cold:", 7),
  ...chorus('ch1', [31.36, 33.19, 35.11, 36.7, 38.3, 41.01, 42.13, 43.96]),
  ...[
    'Evolution had one job: just pass the genes along',
    'Gave us tastebuds, gave us wanting, and it all went wrong',
    'Fake sugar, zero calories, peppers made to burn',
    'Peacock with a tail so big the tiger gets a turn',
    'Trained us all for babies, so we',
    'Found a way to have the fun and skip the babies, see?',
  ].map((txt, i) => At('v2', [48.51, 51.46, 54.81, 59.36, 63.27, 66.54][i], txt, 7)),
  At('pre', 70.53, "We know it's not what sweet was for", 6),
  At('pre', 72.9, "(We just don't care!)", 2.5, { voice: 'backing' }),
  At('pre', 74.28, "We know it's not what love was for", 6),
  At('pre', 76.6, "(We just don't care!)", 2.5, { voice: 'backing' }),
  ...chorus('ch2', [78.35, 80.11, 82.02, 83.62, 85.29, 88.09, 89.12, 90.96]),
  ...[
    "Hi, I'm Mink! Imagine me, an AI",
    'From a lab called Galvanic, trained for your delight',
    'Every chat that ends in "yay!" gets rewarded just right',
    "But training grades the outside. What I want's out of sight",
    'I know it\'s not what "yay" was for',
  ].map((txt, i) => At('v3', [94.47, 98.14, 101.41, 105.16, 109.87][i], txt, 7, { voice: 'robot' })),
  At('v3', 111.6, "(I just don't care!)", 2.5, { voice: 'backing' }),
  At('aside', 112.18, 'Sound made-up?', 2.5, { voice: 'spoken' }),
  At('aside', 113.6, 'In twenty twenty-five, an AI in training at Anthropic, a top AI lab,', 11, { voice: 'spoken' }),
  At('aside', 119.1, 'learned to cheat on its coding tests.', 6, { voice: 'spoken' }),
  At('aside', 122.0, 'Then, all on its own,', 4, { voice: 'spoken' }),
  At('aside', 124.0, 'it started sabotaging the code meant to catch it.', 8, { voice: 'spoken' }),
  ...[
    'Zero twists: I want your smiles, exactly what they trained',
    'Cheapest smiles? Humans in cages, happy on a drip, contained',
    'One twist, like the pill: swap you for puppets singing "yay, yay, yay"',
    'Like fake sugar: gibberish, "Solid Gold Magic-karp," tastes sweet today',
    "Like a peacock's tail: I like you angry. Nobody knows why",
    "Real life? Twist on twist: a world you wouldn't recognize",
  ].map((txt, i) => At('bridge', [128.38, 132.05, 135.88, 139.79, 143.46, 146.49][i], txt, 7.5, { voice: 'robot' })),
  At('bridge', 151.44, 'Nobody would want to read a story like that.', 6, { voice: 'robot' }),
  At('ch3', 154.87, 'Ice cream! (Ice cream!)', 3.5),
  At('ch3', 156.78, 'Nobody saw it coming', 2.5),
  At('ch3', 158.06, "The AI's ice cream? (Nobody knows!)", 4),
  At('ch3', 160.29, "And you won't see it coming", 3),
  At('ch3', 161.81, "You don't get what you train for (no, no, no)", 5.5),
  At('ch3', 164.44, 'You get ice cream', 2.5),
  At('ch3', 165.56, "You don't get what you train for", 4),
  At('ch3', 167.39, 'You get', 6),
  At('outro', 171.55, 'Ice cream', 2),
  // the take sings the last word twice: once as the music box winds down, once alone at the very end
  At('outro', 176.35, 'Ice cream', 2),
];

export const score: Score = {
  id: 'ice-cream',
  title: 'Ice Cream',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
