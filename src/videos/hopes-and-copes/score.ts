import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Hopes and Copes" (No. 07) — score matched to Suno take 1: Victorian comic
 * operetta patter, ~143.6 BPM (the Style asks for 152; the take settled
 * lower), 3:04. Section starts and line positions come from the take's
 * embedded line stamps (seconds, converted to bars below); tools/align
 * refines every word from the recording.
 *
 * The take: the debunker (a solo female grande dame, voice 'lead') answers
 * the hopeful male chorus (voice 'choir'; also the "everyone" hook lines).
 * She opens with a spoken announcement; the accelerating patter trades one
 * question for one answer; the dark interlude is hers alone; in the coda a
 * young man from the chorus asks the spoken question, she sings the rest,
 * asks it back ("So. A meaningful death?") and everyone shouts NO.
 */

const BPM = 143.6;
const LEAD_IN = 0.19;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (the announcement)', 0, 0.5],
  ['v1', 'verse', 'Verse 1 (it will need us)', 16.92, 0.7],
  ['v2', 'verse', 'Verse 2 (it will trade with us)', 30.96, 0.72],
  ['v3', 'verse', 'Verse 3 (it will keep us as pets)', 52.74, 0.75],
  ['v4', 'verse', 'Verse 4 (it will leave us Earth)', 66.46, 0.78],
  ['ch', 'chorus', 'Chorus (begging letters)', 79.79, 0.9],
  ['patter', 'drop', 'Patter (accelerating)', 94.07, 0.95],
  ['interlude', 'bridge', 'Interlude (slow, dark)', 117.61, 0.35],
  ['final', 'chorus', 'Final Chorus', 138.35, 1.0],
  ['coda', 'outro', 'Coda (a meaningful death?)', 147.69, 0.3],
];
const END = 184.0;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['F'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 8, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const chorus = { voice: 'choir' } as const;
const spoken = { voice: 'spoken' } as const;

const lines: LyricLine[] = [
  // the debunker's spoken announcement (split into three readable lines)
  At('intro', 3.35, 'Ladies and gentlemen!', 4, spoken),
  At('intro', 5.4, 'The reasons a superintelligent machine would surely keep us all around!', 12, spoken),
  At('intro', 11.6, 'The hopes!', 3, spoken),
  At('intro', 14.12, 'And the copes!', 4, chorus),

  At('v1', 16.92, 'Oh, surely it will need us, for we run the power plants!', 8, chorus),
  At('v1', 20.35, "It'll need you like the carriage needed horses! Not a chance!"),
  At('v1', 23.7, 'When the motorcar arrived, the horse was sent to pasture, or the glue'),
  At('v1', 27.21, "And once it's built its robots, it needn't bother keeping you!"),

  At('v2', 30.96, 'But surely it will trade with us, the way that nations do!', 8, chorus),
  At('v2', 35.59, 'The economists all say that weaker partners profit too!', 8, chorus),
  At('v2', 38.78, "That rule assumes you both survive! It doesn't promise they"),
  At('v2', 42.13, 'Won\'t simply take your country and your farmland anyway!'),
  At('v2', 45.32, 'And you burn a hundred watts nonstop, just keeping you alive!'),
  At('v2', 48.67, "It could spend those watts on something better, and it would, and it'd thrive!", 10),

  At('v3', 52.74, 'Then surely it will keep us as its pets, the way we keep our cats!', 8, chorus),
  At('v3', 56.09, "We kept the dog and not the wolf, and if we built a better dog, well, that's"),
  At('v3', 59.6, "The end of muddy paws upon the couch, we'd buy the better breed!"),
  At('v3', 62.87, "And you're not the best of anything a star-sized mind could need!"),

  At('v4', 66.46, 'Then surely it will leave us Earth and take the rest of space!', 7, chorus),
  At('v4', 69.42, "It's point-two percent of all the planets, but it's the starting place!"),
  At('v4', 72.93, 'Go ask a fifty-billionaire for a hundred million, please,'),
  At('v4', 76.36, 'To build a little palace for the ants, and see if he agrees!'),

  At('ch', 79.79, 'Oh, we have a hundred hopes and copes, and each one sounds so sweet!', 8, chorus),
  At('ch', 83.14, "And each is like a begging letter to a billionaire you'll never meet!"),
  At('ch', 86.49, "He isn't hunting for a reason, you're the one who's hunting, though!", 9),
  At('ch', 90.32, 'We would not be its favorite things!', 6, chorus),
  At('ch', 92.71, 'No, no, no, no, no!', 3),

  At('patter', 94.07, "Won't it grow more moral as it grows more wise?", 8, chorus),
  At('patter', 97.42, 'Smart is not the same as good!', 8),
  At('patter', 100.85, "Won't it choose to love because it's nice?", 8, chorus),
  At('patter', 104.28, 'Smart is not the same as good!', 7),
  At('patter', 107.23, "Won't it honor law and property?", 5, chorus),
  At('patter', 109.55, 'Only while it needs your neighborhood!', 8),
  At('patter', 114.81, "Won't it...", 3, chorus),
  // the take sings no "NO!" here: an orchestra hit at 115.62 takes its place (the video stamps NO on it)

  At('interlude', 117.61, "It needn't hate you, needn't scorn you, needn't wish you ill", 9),
  At('interlude', 121.6, "You're just made of atoms it could use for something else. It will.", 8),
  At('interlude', 125.11, 'And the factories run hotter till the oceans start to boil', 8),
  At('interlude', 128.54, 'Not from malice, not from cruelty, just the heat, and just the toil.', 10),

  At('final', 138.35, 'We would not be its favorite things!', 8, chorus),
  At('final', 142.02, 'We would not be its favorite things!', 10, chorus),

  // a young man from the chorus asks (spoken); she sings the answers
  At('coda', 147.69, 'But would it at least be a meaningful death?', 6, spoken),
  At('coda', 151.0, 'To be replaced by something smarter?', 5, spoken),
  At('coda', 154.15, 'Will it laugh at a joke? Will it gasp at the stars?', 10),
  At('coda', 158.62, "Will it love a single soul the way you loved the ones who're yours?", 10),
  At('coda', 162.93, 'It could, if someone built that in. But no one knows how. So far.', 14),
  At('coda', 169.39, "It won't carry on our story. It won't know what we were.", 14),
  At('coda', 178.17, 'So. A meaningful death?', 6, spoken),
  At('coda', 181.68, 'NO!', 2, chorus),
];

export const score: Score = {
  id: 'hopes-and-copes',
  title: 'Hopes and Copes',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'F major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
