import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Point a Stick" (No. 08) — score matched to Suno take 1: an epic war-drum
 * anthem, 4:03. The Style asks for 88 BPM; the take settled at about 90.2 (the aligner's downbeats are 2.662 s apart). Section starts and line positions come from the
 * take's embedded line stamps (seconds, converted to bars below); tools/align
 * refines every word from the recording.
 *
 * Two characters, two genders, so a listener always knows who is speaking:
 *   THE LOOKOUT (female): voice 'lead' when sung, 'spoken' in the intro.
 *   THE SKEPTIC (male baritone): voice 'duet', sung or spoken.
 *   The choir sings the chorus and "Already happened!" (voice 'choir').
 * The chorus's parenthesized answers ("and you fall") are backing lines. The
 * lyric's "(How was that allowed?)" echo is left out: the take's choir holds
 * the second "How … was that allowed?" across that spot and no separate echo
 * is audible on the vocal stem (the aligner only matched it onto the lead).
 *
 * Verse 2 and the bridge are long, so each is split in two at a real line
 * stamp (the fridge / the game boards; the new ship / the hands for hire).
 */

const BPM = 90.2;
const LEAD_IN = 0.51;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (1519, the shore)', 0, 0.3],
  ['v1', 'verse', 'Verse 1 (the ship)', 24.1, 0.6],
  ['pre', 'pre', 'Pre-Chorus (spell it out)', 44.44, 0.7],
  ['ch1', 'chorus', 'Chorus', 66.7, 0.95],
  ['v2a', 'verse', 'Verse 2a (the fridge)', 92.23, 0.6],
  ['v2b', 'verse', 'Verse 2b (the game boards)', 113.14, 0.7],
  ['ch2', 'chorus', 'Chorus 2', 135.08, 0.95],
  ['br1', 'bridge', 'Bridge 1 (a new ship)', 158.62, 0.5],
  ['br2', 'bridge', 'Bridge 2 (hands for hire)', 180.8, 0.75],
  ['final', 'chorus', 'Final Chorus', 207.21, 1.0],
  ['outro', 'outro', 'Outro (only waves)', 229.47, 0.2],
];
const END = 242.0;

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
const skeptic = { voice: 'duet' } as const;
const spoken = { voice: 'spoken' } as const;
const choir = { voice: 'choir' } as const;
const backing = { voice: 'backing' } as const;

/** the chorus, the same words three times (each from its own stamps) */
const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Point a stick', 2, choir),
  At(id, t[0] + 1.3, '(and you fall)', 1.5, backing),
  At(id, t[1], 'Point a stick', 2, choir),
  At(id, t[1] + 1.3, "(and you're gone)", 1.5, backing),
  At(id, t[2], "You didn't know it was allowed", 3.5, choir),
  At(id, t[3], "You didn't know the game was on", 2, choir),
  At(id, t[4], 'How was that allowed?', 2, choir),
  At(id, t[5], 'How was that allowed?', 4, choir),
  At(id, t[6], "You can't dodge what you don't understand", 6, choir),
  At(id, t[7], 'How was that allowed?', 6, choir),
];

const lines: LyricLine[] = [
  // the lookout sets the scene (spoken, hushed), one sentence per beat of the picture
  At('intro', 8.14, 'Fifteen-nineteen.', 3, spoken),
  At('intro', 10.0, 'The coast of Mexico.', 3, spoken),
  At('intro', 12.6, "You're an Aztec warrior.", 4, spoken),
  At('intro', 15.8, "And out on the water, there's a ship.", 5, spoken),
  At('intro', 19.6, 'Bigger than any boat you have ever seen.', 6, spoken),

  At('v1', 24.1, "It's bigger than a war canoe, bigger than a temple wall", 5),
  At('v1', 27.77, "Bigger than a fleet of ours, how'd they build it at all?", 8),
  At('v1', 33.83, 'Count the warriors it could carry, sister, we have more upon the sand', 8, skeptic),
  At('v1', 39.81, 'Sharpen your obsidian, we will meet them where they land', 6, skeptic),

  At('pre', 44.44, 'But if their boats are bigger, then their weapons could be too', 7),
  At('pre', 49.55, "What if they have weapons we can't picture? Tell me then, what will you do?", 7),
  At('pre', 54.81, "Then spell it out! Every detail! Show me how they'd win!", 6, skeptic),
  At('pre', 59.52, 'Maybe they point a stick at you', 5),
  At('pre', 63.35, 'And you fall over dead', 3),
  At('pre', 65.35, 'A stick!', 2, skeptic),

  ...chorus('ch1', [66.7, 69.34, 71.89, 74.52, 76.04, 77.71, 81.62, 86.49]),

  At('v2a', 92.23, 'Send a fridge a thousand years back, blueprints to the forge', 7),
  At('v2a', 97.42, 'Blacksmith hammers every piece and never knows what for', 7),
  At('v2a', 102.61, 'Squeeze the air and cool it, let it out, and it runs cold', 7),
  At('v2a', 107.87, "Built it with his own two hands, and still can't tell you how, I'm told", 7),

  At('v2b', 113.14, "That's what it's like to face a mind that knows more rules than you", 7),
  At('v2b', 118.32, "Tic-tac-toe, there's no surprises, you can see the whole game through", 7),
  At('v2b', 123.67, 'Chess, you lose, but afterward you understand the cage', 7),
  At('v2b', 128.86, 'Hide the pieces, change the rules: now the whole world is the stage', 8),

  ...chorus('ch2', [135.08, 137.63, 140.11, 142.74, 144.18, 145.93, 147.69, 154.71]),

  At('br1', 158.62, "Five hundred years later, there's a new ship on the sea", 6),
  At('br1', 163.0, 'Not made of wood, but made of thought: a mind smarter than you and me', 7),
  At('br1', 168.43, "Oh please. It's just a program! It's trapped inside a box! It doesn't even have hands!", 10, skeptic),
  At('br1', 175.61, 'Are you trapped inside your skull? Signals down your spine, and you stand', 7),

  At('br2', 180.8, 'An email ships the cargo. A phone call fires the missile.', 8),
  At('br2', 186.86, 'An AI online asked a rich man for its own computer fund. He sent fifty thousand. Official.', 9),
  At('br2', 193.16, 'Already happened!', 2, choir),
  At('br2', 194.6, 'There are hands for hire everywhere, and cheering fans for free', 7),
  At('br2', 199.87, 'And the smarter it is than us, the more it hits where we can\'t see', 9),

  ...chorus('final', [207.21, 209.84, 212.47, 215.03, 216.46, 218.14, 221.97, 226.84]),

  At('outro', 229.47, "We'll beat them on the beach.", 4, skeptic),
  At('outro', 233.78, 'This time, the ship is a mind.', 4, spoken),
];

export const score: Score = {
  id: 'point-a-stick',
  title: 'Point a Stick',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'D minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
