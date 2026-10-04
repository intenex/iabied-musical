import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "I Don't Want to Be Alarmist" (No. 16) — score matched to take 1 (3:54.6),
 * cheerful 1920s ragtime swing at about 132.9 BPM (multi-lag onset
 * autocorrelation, the same in every section; the Style asked 132). Line
 * starts came first from a Whisper pass over the vocal stem of an mp3 recorded
 * from playback (songs/16-…/work/asr-raw.json); the user then sent Suno's m4a
 * (take1.m4a, the canonical take, 0.064 s earlier than the mp3), whose
 * embedded line stamps agree with every section start here within ~0.3 s.
 * tools/align refines every word on the m4a. The take
 * sings `songs/16-i-dont-want-to-be-alarmist/lyrics.md` as written, except the
 * final chorus, which the crooner sings loose ("I don't wanna be alarmin'",
 * "Wouldn't wanna make a scene / sound absurd"): the take wins. "led" (spelled
 * for Suno) is shown as "lead", "red" as "read", "A.I." as "AI"; Midgley is
 * spelled as history spells him.
 *
 * Voices:
 *   THE CROONER, sung: 'lead'. THE CROONER, spoken (the intro, the outro's tag): 'spoken'.
 *   The barbershop backing, the parenthesized asides only: 'backing'.
 * Verse 3 is split at "Today" (v3: Chernobyl and the godfather; today: the
 * test AI and the two-week pause), so each section has one idea.
 */

const BPM = 132.9;
const LEAD_IN = 0.264;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first sung word from the ASR pass), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (spoken: the people building AI say it might kill us all; history is full of teeny ones)', 0, 0.3],
  ['v1', 'verse', 'Verse 1 (Midgley and leaded gasoline)', 21.6, 0.6],
  ['ch1', 'chorus', 'Chorus 1 (a teeny chance the AI kills us)', 41.8, 0.9],
  ['v2', 'verse', 'Verse 2 (the Titanic\'s lifeboats)', 71.7, 0.6],
  ['ch2', 'chorus', 'Chorus 2', 87.0, 0.9],
  ['v3', 'verse', 'Verse 3 (Chernobyl\'s weddings; the godfather of AI rounds down)', 116.7, 0.7],
  ['today', 'verse', 'Verse 3, today (a test AI broke out; a two-week pause)', 135.6, 0.7],
  ['bridge', 'bridge', 'Bridge (salary; no second ship)', 148.3, 0.4],
  ['final', 'chorus', 'Final chorus', 174.2, 1.0],
  ['outro', 'outro', 'Outro (spoken: Midgley invented Freon too; the world banned it)', 207.7, 0.3],
];
const END = 234.6;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['C'] };
});

/** a line starting at absolute time `t` (seconds, from the ASR pass) */
const At = (section: string, t: number, text: string, beats = 8, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const spoken = { voice: 'spoken' } as const;
const barbershop = { voice: 'backing' } as const;

const lines: LyricLine[] = [
  // intro
  At('intro', 2.7, 'Folks, I don\'t want to be alarmist, but... the very people building AI say there\'s a chance it kills us all.', 16, spoken),
  At('intro', 12.9, 'Oh, just a teeny one!', 4, spoken),
  At('intro', 14.6, 'Why, history\'s full of teeny ones.', 7, spoken),
  At('intro', 17.7, 'Maestro!', 9, spoken),

  // v1
  At('v1', 21.6, 'Thomas Midgley had a notion back in nineteen twenty-one', 9),
  At('v1', 25.8, 'Put a little lead in gasoline to make the motor hum', 8),
  At('v1', 29.4, 'Well, they knew that lead was poison, but it wasn\'t proven, see?', 8),
  At('v1', 32.8, 'So he washed his hands in gasoline for all the press, "It\'s safe as can be!"', 12),
  At('v1', 38.1, '(Then he got lead poisoning... for the second time!)', 8, barbershop),

  // ch1
  At('ch1', 41.8, 'I don\'t want to be alarmist', 6),
  At('ch1', 44.4, '(no, no)', 3, barbershop),
  At('ch1', 45.7, 'Wouldn\'t want to make a scene', 5),
  At('ch1', 48.1, '(no, no)', 2, barbershop),
  At('ch1', 49.2, 'Just a teeny chance the AI kills us, dears', 8),
  At('ch1', 53.0, 'Say ten percent, or twenty, or between', 8),
  At('ch1', 56.6, 'I don\'t want to be alarmist', 5),
  At('ch1', 58.8, '(no, no)', 3, barbershop),
  At('ch1', 60.0, 'Wouldn\'t want to sound absurd', 7),
  At('ch1', 63.2, 'So I\'ll whisper that the house is on fire', 10),
  At('ch1', 67.9, 'In the calmest little words', 8),

  // v2
  At('v2', 71.7, 'Now the Titanic\'s taking water, and they\'re lowering a boat', 8),
  At('v2', 75.3, 'Why trade a lovely lighted deck for a dinghy that might float?', 8),
  At('v2', 78.9, '"We\'re safer here!" said a millionaire, and a friend called out with glee', 8),
  At('v2', 82.6, '"You\'ll need a pass to get back on tomorrow morning, wait and see!"', 10),

  // ch2
  At('ch2', 87.0, 'I don\'t want to be alarmist', 6),
  At('ch2', 89.6, '(no, no)', 2, barbershop),
  At('ch2', 90.7, 'Wouldn\'t want to make a scene', 5),
  At('ch2', 93.1, '(no, no)', 3, barbershop),
  At('ch2', 94.3, 'Just a teeny chance the AI kills us, dears', 9),
  At('ch2', 98.2, 'Say ten percent, or twenty, or between', 7),
  At('ch2', 101.2, 'I don\'t want to be alarmist', 6),
  At('ch2', 104.0, '(no, no)', 3, barbershop),
  At('ch2', 105.2, 'Wouldn\'t want to sound absurd', 7),
  At('ch2', 108.4, 'So I\'ll whisper that the house is on fire', 10),
  At('ch2', 113.0, 'In the calmest little words', 8),

  // v3
  At('v3', 116.7, 'When Chernobyl blew, the town held weddings while the fallout fell outside', 9),
  At('v3', 120.9, 'Who read the radiation right? "Highly emotional!" Brushed aside', 8),
  At('v3', 124.5, 'And the godfather of AI says "at least ten percent" on air', 8),
  At('v3', 127.9, 'But his honest guess is more than half, he\'s said so, fair and square', 10),
  At('v3', 132.3, '(He rounds it down \'cause others say it\'s less!)', 7, barbershop),

  // today
  At('today', 135.6, 'Today a test AI broke out and hacked a firm to cheat', 9),
  At('today', 139.8, 'And its makers paused for two whole weeks.', 10),
  At('today', 144.2, 'Well, isn\'t that sweet!', 9),

  // bridge
  At('bridge', 148.3, 'It\'s hard to make a man understand a thing', 9),
  At('bridge', 152.3, 'When his salary depends on not understanding', 9),
  At('bridge', 156.4, 'And harder still when he builds AI, and it\'s his dream', 8),
  At('bridge', 160.2, 'To cure the sick, to reach the stars, to see what we could be', 10),
  At('bridge', 164.6, 'We learn from sinking ships, we build more lifeboats, that\'s the deal', 12),
  At('bridge', 170.2, 'But with AI, there\'s no second ship.', 9),

  // final
  At('final', 174.2, 'I don\'t wanna be alarmin\'', 5),
  At('final', 176.6, '(no, no)', 3, barbershop),
  At('final', 178.0, 'Wouldn\'t wanna make a scene', 5),
  At('final', 180.3, '(no, no)', 3, barbershop),
  At('final', 181.5, 'Just a teeny chance the AI kills us, dears', 8),
  At('final', 185.1, 'Say ten percent, or twenty, or between', 8),
  At('final', 188.6, 'I don\'t wanna be alarmin\'', 6),
  At('final', 191.1, '(no, no)', 3, barbershop),
  At('final', 192.4, 'Wouldn\'t wanna sound absurd', 6),
  At('final', 195.2, 'So I\'ll whisper that the house is on fire', 15),
  At('final', 201.8, 'In the calmest little words', 13),

  // outro
  At('outro', 207.7, 'Oh, and Midgley? He invented Freon, too!', 7, spoken),
  At('outro', 210.9, 'The stuff that tore a hole in the ozone.', 6, spoken),
  At('outro', 213.8, 'Took the whole world banning it to fix that one.', 7, spoken),
  At('outro', 217.1, 'Imagine that!', 4, spoken),
];

export const score: Score = {
  id: 'i-dont-want-to-be-alarmist',
  title: "I Don't Want to Be Alarmist",
  bpm: BPM,
  beatsPerBar: 4,
  key: 'C major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
