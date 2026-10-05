import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Shut It Down" (No. 18) — score matched to Suno take 1 (3:16.0): a massive
 * stadium protest anthem (stomp-stomp-clap, floor toms, fuzz bass, marching
 * snare, brass; one female lead and a thousands-strong crowd). The Style asked
 * 118 BPM; the take runs at about 120.2 overall and pushes a little as it goes:
 * multi-lag onset autocorrelation on the HPSS percussive part (lags 1–8 beats)
 * peaks at 120.18 over the whole take and at 118.5 → 121.6 in 30 s windows from
 * the intro to the last chorus, the half (60.1) and two-thirds (80.1) just
 * below. The aligner's grid (forced prior 120.2, then a piecewise fit) comes out
 * at 120.43 with a median |tracker − grid| of 17 ms; its downbeats give bars of
 * 2.018 s in the intro and 1.98 s in the bridge and the last chorus.
 *
 * Section starts are those aligned downbeats (SECTION_STARTS, with each
 * section's real bar count). Line positions come from the take's embedded line
 * stamps (songs/18-…/work/stamps.srt), refined to the aligned first words, and
 * are mapped onto score bars piecewise, section by section, so the take's
 * tempo push never moves a line off its bar. tools/align refines every word
 * from the recording; songs/18-shut-it-down/anchors.json pins the crowd's
 * chants, which neither model hears (CTC p ≈ 0.0–0.4).
 *
 * The take sings `songs/18-shut-it-down/lyrics.md` as written, except that the
 * third chant of every chorus is sung three times, "Shut it down! (Shut it
 * down!) (Shut it down!)", and the crowd shouts verse 1's "DIES!" (a line of
 * its own here): the take wins. "A.I." is shown as "AI".
 *
 * Voices:
 *   THE NARRATOR, one defiant female voice, sung (the verses, the
 *     pre-choruses, the chorus's own lines, the bridge): 'lead'.
 *   The same voice spoken (the intro's question; the outro's four asks, one
 *     sentence per line): 'spoken'.
 *   THE CROWD, every "Shut it down!" (the intro's two, each chorus's three
 *     chant lines with their echoes inside the line, and the outro's quiet
 *     last one) and verse 1's "DIES!": 'choir'. In the choruses the
 *     narrator leads the first "Shut it down!" and the crowd answers; the
 *     line is the crowd's.
 * Verse 2 is split at "Put the AI chips" (v2: World War II and the 1 percent;
 * rules: the chips, the garage, the recipe) and the bridge at "If everyone
 * believed a quarter of it" (bridge: agree on nothing but living; quarter:
 * believe a quarter and know everyone else does), so every section has one idea.
 */

const BPM = 120.2;

/** [id, kind, label, start (s, the section's downbeat on the aligned grid; a pickup line may start just before it), bars, energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number, number][] = [
  ['intro', 'intro', 'Intro (spoken: the race to build an AI smarter than every human alive? The crowd: shut it down!)', 0.48, 10, 0.5],
  ['v1', 'verse', "Verse 1 (not one lab, not good guys versus bad, no reins; if anyone anywhere builds it, everyone everywhere dies; you can't wall off the air)", 20.66, 10, 0.7],
  ['pre1', 'pre', "Pre-chorus 1 (if not now, then when? It doesn't take a miracle, and that means you)", 40.8, 6, 0.75],
  ['chorus1', 'chorus', 'Chorus 1 (every AI chip where we can see it; every nation, sign it, mean it; let the whole world breathe)', 52.85, 10, 0.95],
  ['v2', 'verse', 'Verse 2 (World War II: sixty million, six hundred thousand planes; this costs less than one percent)', 72.86, 4, 0.7],
  ['rules', 'verse', "Verse 2, the rules (watchers from rival nations count each rack; nine chips in your garage; don't publish that)", 80.85, 6, 0.7],
  ['pre2', 'pre', 'Pre-chorus 2', 92.83, 6, 0.75],
  ['chorus2', 'chorus', 'Chorus 2', 104.78, 10, 0.95],
  ['bridge', 'bridge', "Bridge (stomp and voice: you don't have to agree on anything but that we'd rather live)", 124.67, 8, 0.5],
  ['quarter', 'bridge', 'Bridge, the quarter (if everyone believed a quarter of it and knew everyone else did too; moms and dads and cops and soldiers)', 140.54, 9, 0.75],
  ['chorus3', 'chorus', 'Final chorus (everything, the crowd at full roar)', 158.36, 12, 1.0],
  ['outro', 'outro', 'Outro (spoken over stomps: call, vote, march, talk; the crowd: shut it down.)', 182.07, 7, 0.4],
];
const END = 195.97;

let acc = 0;
const sections: Section[] = SECTION_STARTS.map(([id, kind, label, , bars, energy]) => {
  const s: Section = { id, kind, label, bar: acc, bars, energy, chords: ['Am'] };
  acc += bars;
  return s;
});

/**
 * A line starting at absolute time `t` (seconds), placed on score bars through
 * its own section's real bar length (start to next start, over its bar count),
 * so the take's tempo push never moves a line off its bar. A pickup sung just
 * before its section's downbeat gets a small negative offset into the bar before.
 */
const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const i = SECTION_STARTS.findIndex((s) => s[0] === section);
  const t0 = SECTION_STARTS[i][3];
  const t1 = i + 1 < SECTION_STARTS.length ? SECTION_STARTS[i + 1][3] : END;
  const barLen = (t1 - t0) / SECTION_STARTS[i][4];
  const abs = sections[i].bar + (t - t0) / barLen;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const spoken = { voice: 'spoken' } as const;
const crowd = { voice: 'choir' } as const;

/** the chorus as the take sings it (the third chant three times) */
const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Shut it down! (Shut it down!)', 4, crowd),
  At(id, t[1], 'Every AI chip where we can see it', 5),
  At(id, t[2], 'Shut it down! (Shut it down!)', 3, crowd),
  At(id, t[3], 'Every nation, sign it, mean it', 4),
  At(id, t[4], 'Not a pause, not a promise, not a press release', 6),
  At(id, t[5], 'Shut it down! (Shut it down!) (Shut it down!)', 6, crowd),
  At(id, t[6], 'And let the whole world breathe', 4),
];
const pre = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'If not now, then when?', 4),
  At(id, t[1], 'If not us, then who?', 4),
  At(id, t[2], "It doesn't take a miracle", 3),
  At(id, t[3], 'Just a world that wants to live, and that means you', 6),
];

const lines: LyricLine[] = [
  // intro: the narrator's question (spoken), then the crowd's first two chants
  At('intro', 3.58, 'The race to build an AI smarter than every human being alive?', 10, spoken),
  At('intro', 11.82, 'Shut it down!', 2, crowd),
  At('intro', 15.88, 'Shut it down!', 2, crowd),

  // v1
  At('v1', 20.38, "It's not one reckless company, it's not one rogue lab", 8),
  At('v1', 24.04, "It's not about whose flag is on it, not good guys versus bad", 8),
  At('v1', 28.12, 'A mind that smart has got no reins for anyone to grab', 8),
  At('v1', 32.16, 'If anyone, anywhere builds it, then everyone, everywhere...', 6),
  At('v1', 35.28, 'DIES!', 1, crowd),
  At('v1', 36.2, "It isn't a border problem, you can't wall off the air", 8),

  ...pre('pre1', [40.36, 42.38, 44.58, 46.46]),
  ...chorus('chorus1', [52.18, 54.64, 56.84, 58.62, 60.34, 64.24, 67.14]),

  // v2: the war; rules: the chips
  At('v2', 72.32, 'World War Two: sixty million served, six hundred thousand planes', 8),
  At('v2', 76.2, "To win that war. And this won't cost one percent of the same", 8),
  At('rules', 80.06, 'Put the AI chips where watchers from rival nations count each rack', 8),
  At('rules', 84.04, 'Nine top chips in your garage, unwatched? Illegal, flat', 8),
  At('rules', 88.2, "A new recipe for smarter AI? Don't publish that.", 8),

  ...pre('pre2', [92.34, 94.32, 96.5, 98.5]),
  ...chorus('chorus2', [104.09, 106.54, 108.74, 110.5, 112.24, 116.08, 118.96]),

  // bridge: stomp and voice
  At('bridge', 124.88, "You don't have to agree on jobs", 3),
  At('bridge', 128.88, "You don't have to agree on robot war", 4),
  At('bridge', 132.84, "You don't have to agree on anything", 3),
  At('bridge', 135.82, "But that we'd rather live, that's what we're marching for", 8),
  At('quarter', 140.42, 'If everyone believed a quarter of it', 6),
  At('quarter', 143.86, 'And knew that everyone else did too', 6),
  At('quarter', 148.44, 'Moms and dads and cops and soldiers', 6),
  At('quarter', 151.92, 'Would be marching right beside you', 10),

  ...chorus('chorus3', [157.71, 160.1, 162.3, 164.02, 165.72, 169.54, 172.46]),

  // outro (spoken over stomps, one sentence per line), then the crowd, quietly
  At('outro', 182.36, 'Call your representatives.', 2, spoken),
  At('outro', 184.4, 'Vote in the primaries.', 2, spoken),
  At('outro', 185.62, 'March, lawfully and loudly.', 6, spoken),
  At('outro', 189.54, 'Talk about it.', 2, spoken),
  At('outro', 193.42, 'Shut it down.', 2, crowd),
];

export const score: Score = {
  id: 'shut-it-down',
  title: 'Shut It Down',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'A minor',
  leadIn: SECTION_STARTS[0][3],
  bars: acc,
  sections,
  lines,
};

export default score;
