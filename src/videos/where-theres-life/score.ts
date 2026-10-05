import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Where There's Life" (No. 19, the finale) — score matched to Suno take 1
 * (4:51.6): a gospel-pop finale. Solo grand piano and the narrator's soft
 * verse (rubato: no steady pulse until ≈30 s), the skeptic's verse over a
 * gentle pulse, organ and strings from the first chorus, drums and a
 * double-time gospel groove in the bridge, an a cappella choir prayer, a
 * spoken line over a held choir chord, the key change into the final chorus,
 * and a whispered "And win." over a single piano chord.
 *
 * Tempo (multi-lag onset autocorrelation on the HPSS percussive part, 30 s
 * windows every 10 s; cross-checked by beat tracking the accompaniment stem
 * and on the aligned onsets): ≈70.95 BPM from ≈30 s to ≈150 s, ≈71.75
 * through chorus 2 and the bridge (≈155–230 s), ≈71.6 in the final chorus;
 * the opening piano (0–≈30 s) and the a cappella prayer (≈218–239 s) have no
 * steady pulse, and the band stops dead four times (119.5–121.7, 149–155.5,
 * 165–173.8, 244–250). The Style asked 74. The aligner's grid is one
 * piecewise-linear fit at ≈70.88 BPM, which is what BPM below is: it matches
 * the first half and runs up to half a bar out of step with the music from
 * chorus 2 on (the faster tempo and the stops), so beat-driven motion keys to
 * the kick/snare onsets there, never to bars. LEAD_IN puts the score's bar
 * lines on the aligned downbeats (16.73 + n × BAR). Section starts are those
 * downbeats: where the beat runs, the downbeat the section's music starts on
 * (chorus 1 on its first full bar, 87.92, "life" on the downbeat, with the
 * pickup "Where there's" pulling the screen in); in the rubato opening (v1)
 * and the a cappella prayer, the grid's downbeat just before the first sung
 * word. Line positions come from the take's embedded line stamps
 * (songs/19-…/work/stamps.srt). tools/align refines every word from the
 * recording; songs/19-where-theres-life/anchors.json fixes the words the
 * models misplaced (the held "humanity" and "And win" of each chorus, the
 * whispered "And win.", a few onsets). The take sings
 * songs/19-where-theres-life/lyrics.md as written. "A.I." is shown as "AI".
 *
 * Voices:
 *   THE NARRATOR (female, soft): 'lead'; her line over the held choir chord
 *     before the final chorus: 'spoken'; her last "And win.": 'whisper'.
 *   THE SKEPTIC (male baritone): 'duet'.
 *   BOTH TOGETHER (the choruses, with the choir from chorus 2) and the CHOIR
 *     alone ("You're not alone!", "Live well!", the a cappella prayer): 'choir'.
 * Verse 2 is split at "Now they race" (v2: 1952, the skeptic; ai: the
 * narrator says how it maps to AI) and verse 3 at "Wouldn't it be silly"
 * (v3: B-59; alone: the hidden consensus and the letter), so every section
 * has one idea.
 */

const BPM = 70.88;
const LEAD_IN = 3.186;
const BAR = (60 / BPM) * 4;
/** the bar a section's downbeat starts (section starts sit on the aligned downbeats) */
const barAt = (t: number) => Math.round((t - LEAD_IN) / BAR);

/** [id, kind, label, start (s: the section's downbeat on the aligned grid), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (solo grand piano)', 0, 0.1],
  ['v1', 'verse', 'Verse 1 (the narrator: 1972, a flight attendant falls six miles; easy call; she lived)', 16.73, 0.2],
  ['v2', 'verse', 'Verse 2 (the skeptic: 1952, the H-bomb; everyone expected nuclear war; wrong about what we would decide)', 43.87, 0.3],
  ['ai', 'verse', "Verse 2, the turn (the narrator: now they race to build AI; nobody's built it yet)", 70.99, 0.35],
  ['ch1', 'chorus', 'Chorus 1 (duet; organ and strings: where there is life, there is hope)', 87.92, 0.6],
  ['v3', 'verse', 'Verse 3 (the narrator: the Cuban Missile Crisis, B-59, two said launch, one said no)', 121.75, 0.45],
  ['alone', 'verse', "Verse 3, the hidden consensus (the skeptic: wouldn't it be silly; the narrator: the 2026 letter; the choir: you're not alone)", 135.28, 0.55],
  ['ch2', 'chorus', 'Chorus 2 (duet with choir)', 162.33, 0.75],
  ['bridge', 'bridge', 'Bridge (the skeptic; drums, double-time gospel: when you have done all you can, live well)', 189.42, 0.85],
  ['prayer', 'break', 'Prayer (the choir a cappella: may we be wrong; the narrator, spoken: we will not put our last hope in doing nothing)', 216.5, 0.3],
  ['final', 'chorus', 'Final chorus (key change, full band, brass, the whole choir)', 240.2, 1.0],
  ['outro', 'outro', 'Outro (the narrator, whispered: "And win."; a single soft piano chord)', 280.84, 0.1],
];
const END = 291.57;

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
const skeptic = { voice: 'duet' } as const;
const both = { voice: 'choir' } as const;
const spoken = { voice: 'spoken' } as const;
const whisper = { voice: 'whisper' } as const;

/** the chorus, as both voices sing it (each from its own stamps) */
const chorus = (id: string, t: number[], bang = false): LyricLine[] => {
  const x = bang ? '!' : '';
  return [
    At(id, t[0], `Where there's life, there's hope${x}`, 4, both),
    At(id, t[1], `Where there's breath, there's a choice${x}`, 4, both),
    At(id, t[2], 'We can un-write a fate already written', 4, both),
    At(id, t[3], `If we lift up our voice${x}`, 3, both),
    At(id, t[4], `Where there's life, there's hope${x}`, 4, both),
    At(id, t[5], `It's not over, it's not done${x}`, 4, both),
    At(id, t[6], 'Rise to the occasion, humanity', 7, both),
    At(id, t[7], `And win${x}`, 4, both),
  ];
};

const lines: LyricLine[] = [
  // v1 (the narrator, soft, over solo piano)
  At('v1', 17.314, 'Nineteen seventy-two, a bomb tore a plane apart in the sky', 8),
  At('v1', 24.574, 'A flight attendant fell six miles. We\'d have called it: "she\'ll die"', 8),
  At('v1', 31.835, 'Easy call. But she lived. Walked with a limp all her days', 8),
  At('v1', 38.617, 'All who are among the living have hope, the old book says', 8),

  // v2 (the skeptic)
  At('v2', 45.559, 'Nineteen fifty-two, the H-bomb lit a second sun on an island shore', 8, skeptic),
  At('v2', 53.059, 'Anyone could see it coming: a nuclear world war', 6, skeptic),
  At('v2', 58.644, 'They were right about the fire, right about the fallout, right about the dead', 8, skeptic),
  At('v2', 65.346, "They were only wrong about one thing: what we'd decide instead", 7, skeptic),

  // ai (the narrator)
  At('ai', 71.809, 'Now they race to build AI smarter than us. Build it, and we die', 8),
  At('ai', 79.069, "But nobody's built it yet, and we still get to decide", 9),

  ...chorus('ch1', [87.207, 90.638, 94.229, 97.58, 100.372, 103.803, 107.952, 114.176]),

  // v3 (the narrator)
  At('v3', 121.676, 'Cuban Missile Crisis, a sub with a nuke: three officers had to agree', 8),
  At('v3', 128.457, 'Two said "launch." One said "no." One voice, and here we still can be', 8),

  // alone (the skeptic, the narrator, the choir)
  At('alone', 135.16, "Wouldn't it be silly if nobody wanted to die", 7, skeptic),
  At('alone', 141.303, 'But everybody thought they were alone, so nobody would try?', 8, skeptic),
  At('alone', 148.723, 'Twenty twenty-six: over a thousand building AI signed their names', 8),
  At('alone', 155.505, "Asking for a way to slow it down. They're worried just the same", 6),
  At('alone', 161.09, "You're not alone!", 2, both),

  ...chorus('ch2', [163.165, 166.676, 170.186, 173.617, 176.41, 179.681, 183.83, 189.814]),

  // bridge (the skeptic; the choir answers)
  At('bridge', 190.931, "And when you've spoken up and done all you can do", 4, skeptic),
  At('bridge', 194.84, 'Live well!', 2, both),
  At('bridge', 196.516, 'Bathe the children, read the books, play some tennis, teach, and sing', 8, skeptic),
  At('bridge', 203.298, 'Laugh with friends across the table, over a pint and a game of darts', 8, skeptic),
  At('bridge', 209.92, 'Let what comes find us doing human things', 5, skeptic),
  At('bridge', 213.91, 'Not huddled, frightened, in the dark', 5, skeptic),

  // prayer (the choir, a cappella), then the narrator, spoken, over a held choir chord
  At('prayer', 218.298, 'May we be wrong, all of us who warned', 4, both),
  At('prayer', 221.888, 'And shamed for how wrong we were', 5, both),
  At('prayer', 226.117, 'Fade away, forgotten', 4, both),
  At('prayer', 229.468, 'And may humanity live happily ever after', 8, both),
  At('prayer', 236.33, 'But we will not put our last hope in doing nothing.', 6, spoken),

  ...chorus('final', [241.915, 244.947, 249.016, 252.447, 255.239, 258.511, 262.739, 272.314], true),

  // outro (the narrator, whispered, over one soft piano chord)
  At('outro', 280.851, 'And win.', 2, whisper),
];

export const score: Score = {
  id: 'where-theres-life',
  title: "Where There's Life",
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
