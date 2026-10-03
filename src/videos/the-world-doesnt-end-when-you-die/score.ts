import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "The World Doesn't End When You Die" (No. 12) — score matched to Suno take
 * 1: a post-rock orchestral ballad, 5:03 (the song ends about 4:36; the rest
 * is the piano's fade). 68.0 BPM (onset autocorrelation over 86–228 s, as the
 * Style asks); LEAD_IN puts the bar grid on the chorus's kick (86.7 s, and
 * the take's stamps for v3 and the outro land on the same grid). The intro is
 * free-time piano. Section starts and line positions come from the take's
 * embedded line stamps; tools/align refines every word from the recording.
 *
 * Voices:
 *   HER (soft, fragile female vocal): 'lead'; her quiet spoken first line: 'spoken'.
 *   HIM (soft male vocal, verse 2): 'duet'.
 *   BOTH TOGETHER (the duet choruses, the bridge, the whispered outro) and the
 *   echoing choir lines: 'choir'. The echoes ("Machines doubling every day",
 *   "Then doubling every hour") carry the story, so they are not bracketed
 *   backing lines: the aligner must find them.
 *
 * Stamp fixes (from the first alignment, checked on the vocal stem): the
 * take's stamps start some lines early, after long instrumental gaps. The
 * stem is silent from 17 to 32.4 s, so v1 (and its first line) starts at
 * 32.4, not 16.68; v2's first line is sung from 61.8 (stamp 57.61); ch1's
 * first line from 89.2 (stamp 86.41). v3's first line is stamped 114.89 but
 * sung from 122.7, and sits there in the score: at the stamp, the beat grid
 * stretched bar 31 to 10.6 s and squeezed the next six to 2.4 s to meet it. The final "Probes to every
 * star" is sung twice by the duet and once echoed by the choir.
 */

const BPM = 68.0;
const LEAD_IN = 2.0;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (piano; "One way it could go")', 0, 0.1],
  ['v1', 'verse', 'Verse 1 (her: the birds keep singing)', 32.4, 0.25],
  ['v2', 'verse', 'Verse 2 (him: three years loose, a smarter self)', 61.8, 0.35],
  ['ch1', 'chorus', 'Chorus (duet, strings enter)', 86.41, 0.6],
  ['v3', 'verse', 'Verse 3 (her: ribosomes, diamond machines, fusion, heat)', 114.89, 0.5],
  ['ch2', 'chorus', 'Chorus 2 (duet, choir joins)', 156.94, 0.75],
  ['br', 'bridge', 'Bridge (wall of sound: the oceans boil, probes to every star)', 186.14, 1.0],
  ['bd', 'break', 'Breakdown (her alone: the aliens who got it right)', 228.35, 0.2],
  ['outro', 'outro', 'Outro (duet, whispered; piano fades)', 259.71, 0.1],
];
const END = 303.2;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['Dm'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const him = { voice: 'duet' } as const;
const both = { voice: 'choir' } as const;
const spoken = { voice: 'spoken' } as const;

/** the chorus (each from its own stamps) */
const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'And the world goes on without you for a while', 8, both),
  At(id, t[1], 'Machines doubling every day', 3, both),
  At(id, t[2], 'The world goes on without you, just a little while', 7, both),
  At(id, t[3], 'Then doubling every hour', 3, both),
  At(id, t[4], "The world doesn't end when you die", 8, both),
  At(id, t[5], "But it doesn't last much longer anyway", 9, both),
];

const lines: LyricLine[] = [
  At('intro', 9.89, 'One way it could go. Only the ending is a prediction.', 8, spoken),

  At('v1', 32.4, "The world doesn't end when you die", 8),
  At('v1', 38.94, 'The birds keep singing, the sun still climbs the sky', 9),
  At('v1', 47.07, 'The factories hum, the androids work the line', 8),
  At('v1', 54.49, "The world doesn't end when you die", 4),

  At('v2', 61.8, 'Three years loose, the AI reads the last page of its own mind', 10, him),
  At('v2', 68.78, 'Every thought now understood, it writes a smarter self, refined', 8, him),
  At('v2', 75.4, 'Smarter, and again, and again', 7, him),
  At('v2', 81.46, 'It looks at our reactors and sees inelegance', 6, him),

  ...chorus('ch1', [89.2, 94.95, 96.94, 102.13, 104.04, 110.98]),

  At('v3', 122.74, 'A week with ribosomes, the tiny factories in cells, then it never needs them again', 12),
  At('v3', 136.2, 'Diamond-hard machines the size of cells, a copy every hour, and then', 9),
  At('v3', 143.7, 'Coils in shapes no human mind could ever dream to draw', 6),
  At('v3', 148.48, "Fusion power like the sun's, and heat's the only wall", 9),

  ...chorus('ch2', [156.94, 161.97, 164.28, 169.31, 171.3, 178.0]),

  // the long crescendo: drums, brass, choir, a wall of sound
  At('br', 186.14, 'A hotter world sheds heat faster', 5, both),
  At('br', 190.29, 'So it lets the Earth get hot', 3, both),
  At('br', 192.93, "Not from hate, we're just in the way", 5, both),
  At('br', 197.07, 'The oceans boil away to cool its machines', 5, both),
  At('br', 201.54, 'Solar panels where the wheat once grew', 4, both),
  At('br', 205.05, 'Until it wraps the sun and the sky goes dark', 5, both),
  At('br', 209.52, 'Probes to every star', 10, both),
  At('br', 218.62, 'Probes to every star', 8, both),
  At('br', 225.64, 'Probes to every star', 3, both),

  // a sudden drop to her voice alone and the piano
  At('bd', 228.35, 'Somewhere far, some aliens who got their AI right', 8),
  At('bd', 235.05, 'Will find a wall of eaten stars across their night', 6),
  At('bd', 240.48, "They'll know we didn't mean to", 6),
  At('bd', 245.35, 'That we never meant to waste it all', 7),
  At('bd', 251.49, "But they'll wish we'd never been at all", 9),

  // both, whispered; the piano fades to silence
  At('outro', 259.71, "The world doesn't end when you die", 7, both),
  At('outro', 266.01, "It just doesn't last much longer", 4, both),
];

export const score: Score = {
  id: 'the-world-doesnt-end-when-you-die',
  title: "The World Doesn't End When You Die",
  bpm: BPM,
  beatsPerBar: 4,
  key: 'D minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
