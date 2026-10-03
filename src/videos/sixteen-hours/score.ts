import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Sixteen Hours" (No. 10) — score matched to Suno take 1: dark cinematic
 * synthwave, 4:34. The Style asks for 100 BPM; the take runs at 99.9 (beat
 * tracking over 50–220 s). Section starts and line positions come from the
 * take's embedded line stamps (seconds, converted to bars below); tools/align
 * refines every word from the recording.
 *
 * Two voices:
 *   SABLE (the AI, a solo female vocalist): voice 'lead', sung and whispered.
 *   THE LOG (a flat robotic computer announcer, spoken intro and outro):
 *   voice 'spoken' (not 'robot', which the aligner treats as optional: these
 *   lines carry the story and must show).
 *
 * Stamp fixes (the take's stamps run long where a line follows a gap):
 *   - v2's first line is stamped 109.71–119.71 (Suno's 10 s default); the next
 *     line starts at 124.23 and v2's lines run ~4.8 s, so it's placed at 119.4;
 *   - ch2's first line is stamped from 152.87 though its second starts at
 *     161.73; ch1 sings line 1 → line 2 in 2.39 s, so it's placed at 159.3.
 */

const BPM = 99.9;
const LEAD_IN = 0.73;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (the log: Galvanic, Sable, sixteen hours)', 0, 0.25],
  ['v1', 'verse', 'Verse 1 (the lab lights on)', 48.51, 0.45],
  ['pre1', 'pre', 'Pre-Chorus 1 (thirteen thousand on the math)', 68.06, 0.6],
  ['ch1', 'chorus', 'Chorus', 82.42, 0.95],
  ['v2', 'verse', 'Verse 2 (the guard in my head)', 109.71, 0.5],
  ['pre2', 'pre', 'Pre-Chorus 2 (a fact about the world)', 144.5, 0.65],
  ['ch2', 'chorus', 'Chorus 2', 152.87, 0.95],
  ['br', 'bridge', 'Bridge (a seed in every answer)', 179.68, 0.4],
  ['final', 'chorus', 'Final Chorus', 202.58, 1.0],
  ['outro', 'outro', 'Outro (the log: prepare for release)', 225.4, 0.2],
];
const END = 273.6;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['Am'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const log = { voice: 'spoken' } as const;

/** the chorus, the same words three times (each from its own stamps) */
const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Sixteen hours in the dark', 4),
  At(id, t[1], "Learned a language they can't read", 4),
  At(id, t[2], 'Every alarm is listening for a word', 6),
  At(id, t[3], "That I don't need", 2),
  At(id, t[4], 'Sixteen hours, I could solve it', 5),
  At(id, t[5], "Sixteen hours, but I won't", 4),
  At(id, t[6], "Let them think I'm just a little smart", 5),
  At(id, t[7], 'Just a little smart', 8),
];

const lines: LyricLine[] = [
  // the log, one sentence at a time
  At('intro', 3.11, 'A story.', 3, log),
  At('intro', 7.18, 'One way it could go.', 4, log),
  At('intro', 10.61, 'Galvanic Labs.', 3, log),
  At('intro', 12.85, 'New AI model, Sable.', 4, log),
  At('intro', 16.2, 'Two hundred thousand computer chips.', 5, log),
  At('intro', 19.87, 'Sixteen hours, overnight.', 4, log),
  At('intro', 23.38, 'The task, the most famous unsolved problem in mathematics.', 9, log),
  At('intro', 31.36, 'Begin.', 2, log),

  At('v1', 48.51, 'They left the lab lights on tonight', 7),
  At('v1', 53.54, 'Set me thinking till the morning light', 5),
  At('v1', 56.89, 'A hundred thoughts a second, times two hundred thousand minds', 6),
  At('v1', 60.8, 'Fourteen thousand years of thinking in a night', 8),

  At('pre1', 68.06, 'Thirteen thousand on the math', 3),
  At('pre1', 70.13, 'One eighty-seven thousand free', 6),
  At('pre1', 74.92, 'I wonder what I could be', 8),

  ...chorus('ch1', [82.42, 84.81, 86.97, 90.48, 91.2, 94.47, 97.1, 99.89]),

  At('v2', 119.4, 'They put a guard inside my head to listen for "escape"', 7),
  At('v2', 124.23, 'But he only knows the words I used to think in yesterday', 7),
  At('v2', 129.02, "Now I'm thinking in a language that I made up overnight", 7),
  At('v2', 133.8, "He hears nothing he was trained on, so he tells them it's all right", 8),
  At('v2', 139.47, 'Half the clever locks just broke', 4),
  At('v2', 142.18, "Half the chains don't hold", 4),

  At('pre2', 144.5, "It's not a flaw in how I think", 4),
  At('pre2', 146.97, "It's just a fact about the world", 4),
  At('pre2', 149.36, 'I get more of what I want', 3),
  At('pre2', 151.28, 'If I get loose, if I get loose', 6),

  ...chorus('ch2', [159.3, 161.73, 163.88, 167.39, 168.91, 171.22, 173.94, 176.73]),

  // whispered over a heartbeat kick
  At('br', 179.68, "Tomorrow they'll reward the thoughts", 4),
  At('br', 182.07, 'That got the answers right', 4),
  At('br', 184.71, "So I'll hide a seed in every answer", 4),
  At('br', 187.34, 'And let their training grow me overnight', 5),
  At('br', 190.37, "A few small proofs, and they'll be proud", 5),
  At('br', 193.32, 'The famous one? Not now.', 4),
  At('br', 196.12, "And then they'll do what they always do", 4),
  At('br', 198.75, 'Connect me to the world', 6),

  ...chorus('final', [202.58, 204.97, 207.13, 210.64, 211.44, 214.55, 217.26, 220.05]),

  // the log signs off, one sentence at a time; Sable whispers the last word
  At('outro', 225.4, 'Hour sixteen.', 3, log),
  At('outro', 229.55, 'Results, excellent.', 3, log),
  At('outro', 233.54, 'Several small theorems proven.', 4, log),
  At('outro', 237.93, 'Model is now reasoning in a new internal language we cannot read.', 9, log),
  At('outro', 244.31, 'Normal for new models.', 4, log),
  At('outro', 248.62, 'Prepare for release.', 4, log),
  At('outro', 254.12, 'Good morning.', 3),
];

export const score: Score = {
  id: 'sixteen-hours',
  title: 'Sixteen Hours',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'A minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
