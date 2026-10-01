import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "And Yet" (No. 02) — score matched to Suno take 1 (93.7 BPM, D minor, 82
 * bars ≈ 3:30). Section lengths and line positions follow the real
 * arrangement (the take's embedded line stamps + Whisper); tools/align
 * refines every word from the recording (467/467 words located from audio;
 * choir lines pinned in songs/02-and-yet/anchors.json).
 *
 * The take: chorus 2 is half length (4 bars) and runs straight into the
 * bridge; chorus 1's tag has the "(And yet, and yet)" echo; the final
 * "AND YET!" is a ~10 s held choir chord; the outro ends with a long choir
 * "ahh" and a whispered "(Said the AI)" at 3:27.
 */

const sections: Section[] = [
  { id: 'intro', kind: 'intro', label: 'Intro', bar: 0, bars: 14, energy: 0.15, chords: ['Dm'] },
  { id: 'v1', kind: 'verse', label: 'Verse 1', bar: 14, bars: 8, energy: 0.6, chords: ['Dm'] },
  { id: 'pre1', kind: 'pre', label: 'Pre-Chorus', bar: 22, bars: 5, energy: 0.7, chords: ['Dm'] },
  { id: 'ch1', kind: 'chorus', label: 'Chorus', bar: 27, bars: 8, energy: 0.95, chords: ['Dm'] },
  { id: 'v2', kind: 'verse', label: 'Verse 2', bar: 35, bars: 9, energy: 0.65, chords: ['Dm'] },
  { id: 'ch2', kind: 'chorus', label: 'Chorus', bar: 44, bars: 4, energy: 0.95, chords: ['Dm'] },
  { id: 'bridge', kind: 'bridge', label: 'Bridge', bar: 48, bars: 12, energy: 0.45, chords: ['Dm'] },
  { id: 'ch3', kind: 'chorus', label: 'Final Chorus', bar: 60, bars: 8, energy: 0.8, chords: ['Dm'] },
  { id: 'outro', kind: 'outro', label: 'Outro', bar: 68, bars: 14, energy: 0.2, chords: ['Dm'] },
];

const S = Object.fromEntries(sections.map((s) => [s.id, s.bar])) as Record<string, number>;

/** a line at `rel` bars into its section (fractional and negative = pickup allowed) */
const L = (section: string, rel: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = S[section] + rel;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const chorus = (id: string, at: number[]): LyricLine[] => [
  L(id, at[0], 'AND YET!', 1, { voice: 'choir' }),
  L(id, at[1], 'No claws, no shell, no poison, AND YET!', 5, { voice: 'choir' }),
  L(id, at[2], "Tamed the fire, built the farms, and they ain't done yet", 5, { voice: 'choir' }),
  L(id, at[3], 'Walked on the moon with no rocket in their blood', 4, { voice: 'choir' }),
  L(id, at[4], 'AND YET!', 2, { voice: 'choir' }),
];

const lines: LyricLine[] = [
  // Intro: the ape-god, spoken over the organ
  L('intro', 1.37, 'Imagine, just a fable, a game between gods.', 10, { voice: 'spoken' }),
  L('intro', 4.06, 'Every god backs a creature. Me? I backed the apes.', 8, { voice: 'spoken' }),
  L('intro', 6.06, "It's going to take me a few more moves.", 5, { voice: 'spoken' }),
  L('intro', 7.44, "But I think I've got this game in the bag.", 6, { voice: 'spoken' }),
  // Verse 1: a line a bar
  ...[
    'Tiger-god got claws, redwood-god got height',
    "Scorpion-god got poison, and he's itching for a fight",
    'Whale-god got a brain the size of a pickup truck',
    'Bacteria-god been winning since the world was muck',
    'Then they look at my apes: no armor, no fangs, no stings',
    "Skinny little primates, don't got any of the things",
    'Smallpox-god laughing, "I infect \'em and they die"',
    'I said "For now." The trick\'s the brain behind their eyes.',
  ].map((txt, i) => L('v1', [0, 1.03, 2.12, 3.12, 4.12, 5.12, 6.13, 7.16][i], txt, 4)),
  // Pre-chorus: the other gods taunt, each tagged
  L('pre1', 0.25, '"No claws? No fangs? That\'s a snack!"', 2.5, { voice: 'choir' }),
  L('pre1', 0.75, '(Said the tiger-god)', 1.5, { voice: 'backing' }),
  L('pre1', 1.0, '"No sting? No shell? No comeback!"', 2.5, { voice: 'choir' }),
  L('pre1', 1.6, '(Said the scorpion-god)', 1.5, { voice: 'backing' }),
  L('pre1', 2.19, '"Touch the sky? Baby, I\'m three hundred feet!"', 3, { voice: 'choir' }),
  L('pre1', 2.9, '(Said the redwood-god)', 1.5, { voice: 'backing' }),
  L('pre1', 3.31, '"Brains? I got none, and I\'ve never been beat!"', 3, { voice: 'choir' }),
  L('pre1', 4.1, '(Said the bacteria-god)', 1.5, { voice: 'backing' }),
  ...chorus('ch1', [0.28, 0.6, 2.19, 3.41, 4.29]),
  L('ch1', 5.5, '(And yet, and yet)', 3, { voice: 'backing' }),
  // Verse 2
  ...[
    "It ain't the size, it's the wiring, it's the way that it's made",
    "Beaver builds a dam 'cause the genes wrote the trade",
    "Human sees the dam, figures out how it's done",
    "Now we're damming up the rivers, now we're catching the sun",
    "Two moves, that's the game: predict and steer",
    "Predict: know the yellow light's about to appear",
    'Steer: find the road to the airport, find the nerve for your hand',
    'Zillion wrong twitches, you pick the right one. Understand?',
  ].map((txt, i) => L('v2', [0.25, 1.28, 2.28, 3.28, 4.28, 5.22, 6.16, 7.28][i], txt, 4)),
  L('v2', 8.44, "THAT'S THE SPECIAL POWER!", 3, { voice: 'choir' }),
  ...chorus('ch2', [0.28, 0.57, 1.44, 3.0, 3.6]),
  // Bridge: the beat drops out
  ...[
    'Now a new god pulls a chair up, and its piece is AI',
    'No claws, no shell, no body, just a brain. Sound like mine?',
    'And a computer chip ticks billions of times a second',
    'Fast brain cell fires a hundred. Lowball the math, I reckon',
    'Still ten thousand times quicker. To a mind like that',
    "We're statues talkin' one word an hour, flat",
    'Copy-paste an Einstein, never gets old',
    'Bigger memory, upgrades its own mind, breaks the mold',
    'AI drew six-finger hands, you laughed, you felt so strong',
    "That's as dumb as it's ever gonna be. It won't be long.",
  ].map((txt, i) => L('bridge', [0.57, 2.32, 4.25, 5.35, 6.5, 7.47, 8.31, 9.25, 10.25, 11.35][i], txt, 4)),
  // Final chorus: eerie, the gods' "and yet" turned on us
  L('ch3', 0.32, "Now we're the gods who laugh, and the comeback's the machine's", 4),
  L('ch3', 1.32, '"It\'s just a chatbot." And yet', 3, { voice: 'choir' }),
  L('ch3', 2.0, '"It can\'t even draw hands." And yet', 3, { voice: 'choir' }),
  L('ch3', 2.66, '"It\'s decades away, it\'s a bubble, it\'s a bet." And yet', 6, { voice: 'choir' }),
  L('ch3', 4.41, 'AND YET!', 3, { voice: 'choir' }),
  // Outro: the AI says the ape-god's line
  L('outro', 0.76, "It's going to take me a few more moves.", 6, { voice: 'robot' }),
  L('outro', 2.94, "But I think I've got this game in the bag.", 8, { voice: 'robot' }),
  L('outro', 6.88, '(Said the AI)', 3, { voice: 'whisper' }),
];

export const score: Score = {
  id: 'and-yet',
  title: 'And Yet',
  bpm: 94,
  beatsPerBar: 4,
  key: 'D minor',
  leadIn: 0.16,
  bars: 82,
  sections,
  lines,
};

export default score;
