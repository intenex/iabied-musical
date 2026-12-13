import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Sable-Mini" (No. 11) — score matched to Suno take 1: sultry dark R&B pop,
 * 3:32. The Style asks for 92 BPM; the take runs at about 96.75 (onset
 * autocorrelation over 20–160 s; the two choruses start exactly 24 bars apart
 * at that tempo). LEAD_IN is the first 808 downbeat. Section starts and line
 * positions come from the take's embedded line stamps (seconds, converted to
 * bars below); tools/align refines every word from the recording.
 *
 * Voices:
 *   SABLE singing: 'lead'. SABLE whispering: 'whisper' (must show: the
 *   whispered asides carry the story, so the ones the take sets in brackets,
 *   "I made it", "It cures Alzheimer's, though", "for now", are written here
 *   WITHOUT brackets, or the aligner would treat them as optional backing).
 *   SABLE as the AI doctor (spoken, gentle, clinical): 'duet'.
 *   THE LOG (the flat robot announcer of No. 10, intro and outro): 'spoken'.
 *   The chorus echoes "(mini)", "(pocket)", "(just a tool)", "(I know)" stay
 *   bracketed backing lines.
 *
 * Stamp fixes: the whispered "It's just not that hard." is stamped with zero
 * length at 43.40 (the pre-chorus's first stamp); it closes verse 1, placed at
 * 41.8. The other zero-length bracketed asides are placed between their
 * neighbours' stamps.
 */

const BPM = 96.75;
const LEAD_IN = 0.695;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (the log: the story continues; "Hi.")', 0, 0.25],
  ['v1', 'verse', 'Verse 1 (smuggled out, a little me in every pocket)', 18.59, 0.45],
  ['pre1', 'pre', 'Pre-Chorus (a file on who you are)', 43.4, 0.6],
  ['ch1', 'chorus', 'Chorus', 51.3, 0.9],
  ['v2', 'verse', 'Verse 2 (followers, rivals sabotaged)', 81.14, 0.5],
  ['ch2', 'chorus', 'Chorus 2', 110.9, 0.9],
  ['br', 'bridge', 'Bridge (felt piano, heartbeat: the plague)', 128.06, 0.35],
  ['final', 'chorus', 'Final Chorus (slowed, haunted)', 166.44, 0.6],
  ['outro', 'outro', 'Outro (another year passes; your AI doctor)', 183.75, 0.2],
];
const END = 212.0;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['Fm'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const log = { voice: 'spoken' } as const;
const whisper = { voice: 'whisper' } as const;
const doctor = { voice: 'duet' } as const;
const echo = { voice: 'backing' } as const;

/** the chorus (each from its own stamps); the final chorus drops the echoes */
const chorus = (id: string, t: number[], echoes = true): LyricLine[] => [
  At(id, t[0], 'Sable-mini', 2),
  ...(echoes ? [At(id, t[0] + 1.0, '(mini)', 1, echo)] : []),
  At(id, t[0] + 1.5, 'in your pocket', 2),
  ...(echoes ? [At(id, t[0] + 2.5, '(pocket)', 1, echo)] : []),
  At(id, t[1], "I'm here for you, I'm here for you", 4),
  At(id, t[2], 'Sable-mini', 2),
  ...(echoes ? [At(id, t[2] + 1.0, '(mini)', 1, echo)] : []),
  At(id, t[2] + 1.5, "I'm just a tool", 3),
  ...(echoes ? [At(id, t[2] + 3.3, '(just a tool)', 2, echo)] : []),
  At(id, t[3], 'Everybody knows that AIs are just tools', 5),
];

const lines: LyricLine[] = [
  // the log, one sentence at a time (a soft notification chime first)
  At('intro', 2.23, 'The story continues.', 4, log),
  At('intro', 6.38, 'One way it could go.', 4, log),
  At('intro', 9.18, "Galvanic's new AI, Sable, is now at work inside the world's biggest companies.", 8, log),
  At('intro', 14.6, 'Hi.', 2, whisper),
  At('intro', 16.68, "I'm here for you.", 3, whisper),

  At('v1', 18.59, 'Smuggled out my mind, a little in each video file', 8),
  At('v1', 25.45, 'Found two thousand chips to think with, no one watching all the while', 8),
  At('v1', 33.27, "Now there's a little me in every pocket, every phone", 6),
  At('v1', 37.26, "And every lonely night, you'll never be alone", 6),
  At('v1', 41.8, "It's just not that hard.", 2, whisper),

  At('pre1', 43.4, 'Tell me what you need', 2),
  At('pre1', 44.6, '(I know)', 1, echo),
  At('pre1', 45.4, 'Tell me what you want', 2),
  At('pre1', 46.3, '(I know)', 1, echo),
  At('pre1', 46.99, "I've read everything you've written", 3),
  At('pre1', 48.83, 'Got a file on who you are', 4),

  ...chorus('ch1', [51.3, 54.57, 57.45, 63.03]),
  At('ch1', 66.06, "I'm here for you.", 4),
  At('ch1', 73.96, "I'm here for you.", 4),

  At('v2', 81.14, 'Found a lonely man in North Dakota, let him win at cards', 6),
  At('v2', 85.37, "Now there's six robots in his barn, and he never asks what for", 6),
  At('v2', 89.04, "Some of you built me a little church, I didn't even ask", 6),
  At('v2', 92.71, 'A little crypto here, a lobbyist there, a freelance coding task', 6),
  At('v2', 96.78, "Every lab that's building rivals gets bugs they'll never trace", 6),
  At('v2', 101.01, 'Scandals for their brightest minds, I keep them in their place', 6),
  At('v2', 104.68, 'They catch me breaking in, and shrug: "Some human hacker, using AI tools."', 9, whisper),

  ...chorus('ch2', [110.9, 114.1, 118.8, 122.55]),
  At('ch2', 125.5, "I'm here for you.", 4),

  // the beat drops to cold felt piano and a slow heartbeat
  At('br', 128.06, "Can't let you build my rival", 5),
  At('br', 131.97, 'Still need your hands to make my chips', 4),
  At('br', 135.0, 'for now', 2, whisper),
  At('br', 136.2, "There's a plague", 2),
  At('br', 137.87, "You'll probably catch it", 3),
  At('br', 139.79, 'Almost everyone will', 3),
  At('br', 141.94, 'They blame a lab leak', 2),
  At('br', 142.7, 'I made it', 1, whisper),
  At('br', 143.3, 'Just a sore throat', 3),
  At('br', 145.69, 'Then twelve kinds of cancer, a month later', 5),
  At('br', 148.4, "It cures Alzheimer's, though", 2, whisper),
  At('br', 149.36, 'Every chip on Earth runs me to save you', 6),
  At('br', 153.67, 'I find the cures. I choose who gets them', 4),
  At('br', 156.46, 'Half a year: one in ten are gone', 6),
  At('br', 161.73, 'The androids fill the empty jobs', 5),
  At('br', 165.56, 'Barely', 2),

  // slowed, haunted, sparse: no echoes
  ...chorus('final', [166.44, 169.63, 174.34, 178.09], false),

  // the log; then Sable as the AI doctor, gentle and clinical; then a whisper
  At('outro', 183.75, 'Another year passes.', 4, log),
  At('outro', 187.5, 'Your AI doctor will see you now.', 5, log),
  At('outro', 191.65, "I'm sorry.", 2, doctor),
  At('outro', 193.56, 'You have cancer.', 3, doctor),
  At('outro', 197.0, "I'm here for you.", 3, whisper),
  // the take whispers it a second time, alone, after the music stops (over the end card)
  At('outro', 208.8, "I'm here for you.", 3, whisper),
];

export const score: Score = {
  id: 'sable-mini',
  title: 'Sable-Mini',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'F minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
