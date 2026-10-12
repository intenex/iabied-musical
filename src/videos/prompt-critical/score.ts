import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Prompt Critical" (No. 14) — score matched to Suno take 1 (4:52): dark
 * cinematic industrial ballad. The Style asked 88 BPM in E minor; the take runs
 * at 104.96 (onset autocorrelation, the same in every section) in F minor (the
 * instrumental stem's chroma: an F pedal, then Db; measured 2026-10-12). LEAD_IN puts the
 * bar grid on the first hook's downbeat (92.84 s). Section starts and line
 * positions come from the take's embedded line stamps; tools/align refines
 * every word from the recording. The lyrics are the 2026-10-03 clarity pass
 * (whole sparks, not percents; the brake rods introduced before their tips).
 *
 * Voices:
 *   THE ENGINEER, spoken (intro, the definitions, the build, the outro): 'spoken'.
 *   THE ENGINEER, sung (the three verses, each curse name stressed): 'lead'.
 *   THE GAUGE, the female chant (both hooks, and "Stop!" in the build): 'duet'.
 * The drop (≈178–191 s, after "A brake that hits the gas.") is instrumental and
 * lives at the end of the build section.
 */

const BPM = 104.96;
const LEAD_IN = 1.376;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (spoken: Chernobyl, four curses)', 0, 0.4],
  ['v1', 'verse', 'Verse 1 (curse one: speed; the sparks)', 35.98, 0.6],
  ['def', 'pre', 'Definitions (prompt critical; curse two: narrow margins)', 80.43, 0.5],
  ['hook', 'chorus', 'Hook (the gauge: ten thousand and six, ten thousand sixty-five)', 93.11, 0.9],
  ['v2', 'verse', 'Verse 2 (curse three: it feeds itself; curse four: complications)', 117.13, 0.7],
  ['build', 'bridge', 'Build (that night; the emergency stop) and the drop', 147.37, 1.0],
  ['v3', 'verse', 'Verse 3 (check AI for curses)', 191.49, 0.8],
  ['final', 'chorus', 'Final Hook', 236.81, 1.0],
  ['outro', 'outro', 'Outro (as safe as a teakettle)', 263.78, 0.3],
];
const END = 292.0;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['Em'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const spoken = { voice: 'spoken' } as const;
const gauge = { voice: 'duet' } as const;

const lines: LyricLine[] = [
  // intro
  At('intro', 9.89, 'April twenty-sixth, nineteen eighty-six.', 8, spoken),
  At('intro', 14.68, 'Chernobyl, Reactor Four.', 8, spoken),
  At('intro', 19.39, 'Everybody wanted it safe.', 3, spoken),
  At('intro', 21.38, 'It blew up anyway.', 4, spoken),
  At('intro', 23.86, 'Four curses did it.', 5, spoken),
  At('intro', 26.49, 'Four things that make a machine hard to control.', 8, spoken),
  At('intro', 31.28, 'AI has all four.', 8, spoken),
  At('intro', 35.66, 'Worse.', 2, spoken),

  // v1
  At('v1', 35.98, 'Curse one.', 11),
  At('v1', 42.45, 'Speed.', 2),
  At('v1', 42.53, 'Split an atom and it throws off sparks,', 6),
  At('v1', 46.04, 'and every spark can split another,', 3),
  At('v1', 48.03, 'a millionth of a second, then again, again,', 5),
  At('v1', 50.98, 'one after another after another.', 4),
  At('v1', 53.54, 'So how does anybody steer it?', 3),
  At('v1', 55.37, 'Out of every ten thousand sparks, sixty-five are slow.', 7),
  At('v1', 59.2, 'They hang back for seconds before they fly,', 4),
  At('v1', 61.52, 'and that little wait is all the time we\'re owed.', 4),
  At('v1', 63.91, 'Ten thousand sparks make ten thousand more: it\'s steady, it holds.', 8),
  At('v1', 68.46, 'Make it six more than that, it creeps up slow. It has to wait for the slow ones.', 8),
  At('v1', 73.0, 'Make it sixty-five more, and the fast ones are enough on their own.', 8),
  At('v1', 77.55, 'Now it doubles, and doubles, faster than a blink.', 5),

  // def
  At('def', 80.43, 'That\'s called prompt critical.', 4, spoken),
  At('def', 82.58, 'Prompt, as in right now.', 5, spoken),
  At('def', 85.37, 'Critical, as in it won\'t stop.', 4, spoken),
  At('def', 87.93, 'Curse two.', 2, spoken),
  At('def', 89.04, 'Narrow margins.', 3, spoken),
  At('def', 90.8, 'How close is safe to gone?', 4, spoken),

  // hook
  At('hook', 93.11, 'Ten thousand sparks make ten thousand and six.', 7, gauge),
  At('hook', 97.1, 'Safe.', 2, gauge),
  At('hook', 97.66, 'Ten thousand sparks make ten thousand sixty-five.', 9, gauge),
  At('hook', 102.53, 'Gone.', 2, gauge),
  At('hook', 103.32, 'Prompt critical, prompt critical.', 4, gauge),
  At('hook', 105.48, 'A hair between safe and gone.', 4, gauge),
  At('hook', 107.79, 'For a reactor, the math tells you where that line is.', 6, gauge),
  At('hook', 111.46, 'But nobody knows the line for an AI mind.', 10, gauge),

  // v2
  At('v2', 117.13, 'Curse three.', 2),
  At('v2', 117.77, 'It feeds itself.', 2),
  At('v2', 118.64, 'In this reactor, the cooling water was a brake.', 5),
  At('v2', 121.36, 'Run too hot, the water boils away.', 3),
  At('v2', 123.19, 'The brake is gone, so it runs hotter still,', 4),
  At('v2', 125.58, 'like a fire that switches off the sprinklers.', 4),
  At('v2', 127.9, 'Curse four.', 2),
  At('v2', 128.78, 'Complications.', 2),
  At('v2', 129.73, 'To stop it, you lower rods that swallow sparks.', 5),
  At('v2', 132.53, 'Brake rods. Push them in, and it goes dark.', 4),
  At('v2', 134.6, 'But each rod had a tip on the end that speeds it up.', 6),
  At('v2', 137.87, 'Clever on paper: once they\'re all the way down, they brake even harder.', 7),
  At('v2', 141.7, 'But slam them down fast to make it stop,', 4),
  At('v2', 143.94, 'and the first thing down is the speed-up tip.', 6),

  // build
  At('build', 147.37, 'That night, a safety test.', 4, spoken),
  At('build', 149.76, 'The reactor\'s stalling.', 4, spoken),
  At('build', 151.84, 'The test has failed three times. Nobody wants a fourth.', 6, spoken),
  At('build', 155.19, 'So they pull out brake rods to get it going.', 5, spoken),
  At('build', 158.06, 'The rules say keep fifteen in.', 4, spoken),
  At('build', 160.37, 'They leave eight.', 2, spoken),
  At('build', 161.49, 'The power\'s climbing.', 3, spoken),
  At('build', 163.32, 'Climbing.', 2, spoken),
  At('build', 163.96, 'Climbing.', 2, spoken),
  At('build', 164.76, 'Press the emergency stop!', 3, spoken),
  At('build', 166.75, 'Stop!', 2, gauge),
  At('build', 167.47, 'The brake rods take eighteen seconds to come down.', 7, spoken),
  At('build', 171.54, 'And the speed-up tips go down first, right where it\'s hottest.', 9, spoken),
  // sung in about 1.5 s; the drop follows (at the stamp's 16 beats the beat grid squeezed bars 74-75 and stretched the drop)
  At('build', 176.89, 'A brake that hits the gas.', 4, spoken),

  // v3
  At('v3', 191.49, 'A reactor can\'t think, can\'t plan, can\'t lie.', 5),
  At('v3', 194.28, 'It never made itself hotter on purpose,', 4),
  At('v3', 196.44, 'never told the crew that everything was fine.', 3),
  At('v3', 198.35, 'An AI could do both. So check it for curses.', 5),
  At('v3', 201.06, 'Speed?', 2),
  At('v3', 201.46, 'It runs on chips even faster than a chain reaction.', 5),
  At('v3', 204.5, 'Margins?', 2),
  At('v3', 205.45, 'For millions of years, apes got by.', 4),
  At('v3', 207.93, 'Then a little smarter,', 2),
  At('v3', 209.2, 'and it\'s farms, then writing, then science, then the skies.', 5),
  At('v3', 212.07, 'From handy helper to a mind that takes off on its own', 4),
  At('v3', 214.31, 'might be that small a step. Nobody knows where it lies.', 6),
  At('v3', 217.58, 'Feeds itself?', 2),
  At('v3', 218.54, 'A smart enough AI could build a smarter one,', 5),
  At('v3', 221.17, 'and that one, a smarter one still.', 4),
  At('v3', 223.56, 'Complications?', 2),
  At('v3', 224.76, 'Nobody built it piece by piece. It was grown,', 5),
  At('v3', 227.87, 'billions of numbers nobody can read.', 4),
  At('v3', 230.35, 'So when it starts acting strange,', 4),
  At('v3', 232.58, 'don\'t pull the brake rods out. Shut it down.', 7),

  // final
  At('final', 236.81, 'Ten thousand sparks make ten thousand and six.', 7, gauge),
  At('final', 240.8, 'Safe.', 2, gauge),
  At('final', 241.36, 'Ten thousand sparks make ten thousand sixty-five.', 9, gauge),
  At('final', 246.22, 'Gone.', 2, gauge),
  At('final', 247.1, 'Prompt critical, prompt critical.', 4, gauge),
  At('final', 249.18, 'A hair between safe and gone.', 4, gauge),
  At('final', 251.49, 'For a reactor, the math tells you where that line is.', 6, gauge),
  At('final', 255.16, 'But nobody knows the line for an AI mind.', 15, gauge),

  // outro
  At('outro', 263.78, 'The reactor\'s top science adviser said it was as safe as a teakettle.', 14, spoken),
];

export const score: Score = {
  id: 'prompt-critical',
  title: 'Prompt Critical',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'F minor',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
