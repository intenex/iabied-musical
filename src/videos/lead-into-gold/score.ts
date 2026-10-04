import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Lead Into Gold" (No. 15) — score matched to Suno take 1 (3:47.6): a
 * Broadway duet (piano, strings, harpsichord, timpani). The Style asked 116
 * BPM; the take runs at about 148.9 (multi-lag onset autocorrelation, the same
 * in every section). LEAD_IN puts the bar grid on the first chorus's downbeat.
 * Section starts and line positions come from the take's embedded line stamps;
 * tools/align refines every word from the recording. The take sings
 * `songs/15-lead-into-gold/lyrics.md` as written. The metal is spelled "led"
 * in the Suno lyrics so it was sung right; the score shows "lead".
 *
 * Voices (the two singers never share a line until the very last one):
 *   THE BROTHER, a bright young male tenor (the verses, the chorus's "If I
 *     don't go", and in the bridge today's AI bosses and the breezy engineer): 'lead'.
 *   THE SISTER, a fierce female mezzo (her answers, "There is no winner but
 *     Death", and in the bridge the frightened mother; the soft outro): 'duet'.
 *   THE SISTER, spoken (the storyteller intro, the bridge's narration): 'spoken'.
 *   Both together, the last "There is no winner but Death": 'choir'.
 * Each chorus is split at the hand-over to the sister (ch1 → death1, ch2 →
 * death2) and the bridge at the rocket (alch → rocket), so every section has
 * one idea.
 */

const BPM = 148.9;
const LEAD_IN = 0.669;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', "Intro (spoken: the King's promise and his rule)", 0, 0.3],
  ['v1', 'verse', "Verse 1 (the brother: brassy, yellow, 'I'm so close'; the sister: the whole town hangs)", 18.91, 0.6],
  ['ch1', 'chorus', "Chorus 1 (the brother: 'If I don't go, then someone will')", 45.8, 0.9],
  ['death1', 'chorus', 'Chorus 1, the sister ("There is no winner but Death")', 59.12, 0.8],
  ['v2', 'verse', "Verse 2 (the elders; 'name the reason that says I can't')", 71.81, 0.7],
  ['ch2', 'chorus', 'Chorus 2 (the brother)', 97.42, 0.9],
  ['death2', 'chorus', 'Chorus 2, the sister', 110.75, 0.8],
  ['alch', 'bridge', "Bridge (five hundred years later: the AI bosses' wishes)", 123.43, 0.7],
  ['rocket', 'bridge', 'Bridge (the rocket: the mother and the engineer; "the rocket is all of us")', 148.01, 0.8],
  ['final', 'chorus', 'Final chorus (call and response; both on the last line)', 174.26, 1.0],
  ['outro', 'outro', 'Outro (the sister alone: "You were never close")', 197.15, 0.3],
];
const END = 227.6;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['C'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 8, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const sister = { voice: 'duet' } as const;
const spoken = { voice: 'spoken' } as const;
const both = { voice: 'choir' } as const;

const lines: LyricLine[] = [
  // intro
  At('intro', 1.28, 'Long ago, a King made a promise.', 8, spoken),
  At('intro', 4.6, 'Whoever turns lead into gold gets a fortune.', 8, spoken),
  At('intro', 7.98, 'But the King hates frauds.', 6, spoken),
  At('intro', 10.4, 'Whoever tries and fails, he hangs, and their whole hometown with them.', 16, spoken),

  // v1
  At('v1', 18.91, 'Heat the lead with calamine, it\'s turning kind of brassy!', 8),
  At('v1', 22.1, 'Boil it down with sulfur and there\'s yellow in the glassy!', 8),
  At('v1', 25.21, 'The King will give a fortune to the one who makes it gold', 8),
  At('v1', 28.32, 'I\'m close! I\'m so close! I can feel it in my bones!', 9),
  At('v1', 31.92, 'And if you fail?', 3, sister),
  At('v1', 33.19, 'I won\'t fail!', 2),
  At('v1', 34.15, 'If you fail, he\'ll hang you, then he\'ll hang the whole town too!', 12, sister),
  At('v1', 38.86, 'Me, and the washing-woman, and her baby, and you!', 16, sister),

  // ch1
  At('ch1', 45.8, 'If I don\'t go, then someone will!', 9),
  At('ch1', 49.31, 'Somebody worse, with half my skill!', 7),
  At('ch1', 52.1, 'With the gold we\'ll feed the hungry, we\'ll cure every ill', 8),
  At('ch1', 55.45, 'I have to go first! I have to go still!', 9),

  // death1
  At('death1', 59.12, 'There is no winner but Death', 8, sister),
  At('death1', 62.31, 'There is no winner but Death', 8, sister),
  At('death1', 65.59, 'You don\'t know how, you only hope', 8, sister),
  At('death1', 68.78, 'There is no winner but Death', 8, sister),

  // v2
  At('v2', 71.81, 'Go before the elders, tell them lock the potions tight!', 8, sister),
  At('v2', 74.84, 'Stop every alchemist from trying, you included, tonight!', 7, sister),
  At('v2', 77.79, 'The elders never agree on a thing! And think of the cost!', 8),
  At('v2', 80.9, 'And think of the cost if you\'re wrong! Think of all that we\'d have lost!', 10, sister),
  At('v2', 84.73, 'Why are you so sure I\'ll fail? Name the reason that says I can\'t!', 16),
  At('v2', 91.12, 'Why are you so sure you won\'t? You can\'t name the one that says you can!', 16, sister),

  // ch2
  At('ch2', 97.42, 'If I don\'t go, then someone will!', 8),
  At('ch2', 100.77, 'Somebody worse, with half my skill!', 6),
  At('ch2', 103.09, 'With the gold we\'ll feed the hungry, we\'ll cure every ill', 10),
  At('ch2', 107.0, 'I have to go first! I have to go still!', 9),

  // death2
  At('death2', 110.75, 'There is no winner but Death', 8, sister),
  At('death2', 113.94, 'There is no winner but Death', 8, sister),
  At('death2', 117.13, 'You don\'t know how, you only hope', 8, sister),
  At('death2', 120.32, 'There is no winner but Death', 8, sister),

  // alch
  At('alch', 123.43, 'Five hundred years later, the alchemists aren\'t making gold.', 11, spoken),
  At('alch', 127.8, 'They\'re making minds.', 5, spoken),
  At('alch', 129.8, 'Listen to how they talk.', 6, spoken),
  At('alch', 132.13, '"We\'ll make it love the truth, and then it\'s bound to love us too!"', 11),
  At('alch', 136.6, '"We\'ll design its every wish!"', 5),
  At('alch', 138.6, '"It\'ll just obey!"', 4),
  At('alch', 140.2, '"We\'ll get the AI to fix the AI for you!"', 11),
  At('alch', 144.5, 'Those aren\'t blueprints. Those are wishes.', 9, sister),

  // rocket
  At('rocket', 148.01, 'My children are on that rocket! Tell me why it won\'t explode!', 10, sister),
  At('rocket', 152.15, 'Relax! It won\'t! We didn\'t design it to!', 8),
  At('rocket', 155.27, 'Rockets blow up all the time when no one wants them to! Show me how you know!', 10, sister),
  At('rocket', 159.1, 'Can\'t know until we launch it! But the experts say the risk\'s just ten or twenty percent!', 11),
  At('rocket', 163.72, 'Ten or twenty percent?!', 4, sister),
  At('rocket', 165.24, 'Only crazy people say it\'s more!', 6),
  At('rocket', 167.79, 'That\'s how they talk about the AI.', 8, spoken),
  At('rocket', 171.0, 'And the rocket is all of us.', 8, spoken),

  // final
  At('final', 174.26, 'If I don\'t go, then someone will!', 9),
  At('final', 177.85, 'There is no winner but Death!', 8, sister),
  At('final', 180.88, 'Somebody worse, with half my skill!', 9),
  At('final', 184.31, 'There is no winner but Death!', 6, sister),
  At('final', 186.86, 'With the gold we\'ll feed the hungry, we\'ll cure every ill!', 8),
  At('final', 189.97, 'You don\'t know how! You only hope!', 6, sister),
  At('final', 192.37, 'There is no winner but Death', 12, both),

  // outro
  At('outro', 197.15, 'Lead can turn to gold, with atom smashers, at a cost far more than it\'s worth', 16, sister),
  At('outro', 206.65, 'You didn\'t fail from one mistake', 10, sister),
  At('outro', 210.8, 'You were never close', 8, sister),
  At('outro', 213.91, 'You only thought you were', 10, sister),
  At('outro', 217.98, 'And neither are they.', 7, sister),
];

export const score: Score = {
  id: 'lead-into-gold',
  title: 'Lead Into Gold',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
