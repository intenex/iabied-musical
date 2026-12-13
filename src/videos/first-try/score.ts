import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "First Try" (No. 13) — score matched to Suno take 1: pop-punk arena rock,
 * 3:00 (the song ends about 2:46). The Style asks for 172 BPM; the take runs
 * at about 165.4 (onset autocorrelation over 10–125 s; the first two choruses
 * start exactly 32 bars apart at that tempo). LEAD_IN puts the bar grid on
 * the choruses' downbeats. The bridge is a half-time breakdown and the final
 * chorus is double-time; the bar grid stays at 165.4. Section starts and line
 * positions come from the take's embedded line stamps; tools/align refines
 * every word from the recording.
 *
 * Voices:
 *   THE NARRATOR (the urgent lead): 'lead'.
 *   The gang (the count-in, the two story-carrying shouts in verse 2, and the
 *   a cappella "NOBODY SHOULD BE ALLOWED TO TRY!"): 'choir', written WITHOUT
 *   brackets so the aligner must find them.
 *   The hook's echo "(First try!)": bracketed backing.
 */

const BPM = 165.4;
const LEAD_IN = 0.83;
const BAR = (60 / BPM) * 4;
const barAt = (t: number) => Math.floor((t - LEAD_IN) / BAR + 1e-6);

/** [id, kind, label, start (s, the section's first line stamp), energy] */
const SECTION_STARTS: [string, Section['kind'], string, number, number][] = [
  ['intro', 'intro', 'Intro (count-in)', 0, 0.6],
  ['v1', 'verse', 'Verse 1 (every bridge, every plane)', 10.69, 0.7],
  ['pre', 'pre', 'Pre-Chorus (before and after)', 23.38, 0.8],
  ['ch1', 'chorus', 'Chorus', 35.66, 1.0],
  ['v2', 'verse', 'Verse 2 (the space probes)', 56.7, 0.75],
  ['ch2', 'chorus', 'Chorus 2', 82.1, 1.0],
  ['v3', 'verse', 'Verse 3 (the 280-letter name; every rule is a login screen)', 96.86, 0.8],
  ['br', 'bridge', 'Bridge (half-time: a probe you can\'t call back)', 125.82, 0.6],
  ['final', 'chorus', 'Final Chorus (a cappella shout, then double-time)', 144.65, 1.0],
];
const END = 179.96;

const sections: Section[] = SECTION_STARTS.map(([id, kind, label, t, energy], i) => {
  const bar = i === 0 ? 0 : barAt(t);
  const next = i + 1 < SECTION_STARTS.length ? barAt(SECTION_STARTS[i + 1][3]) : Math.ceil((END - LEAD_IN) / BAR);
  return { id, kind, label, bar, bars: next - bar, energy, chords: ['E'] };
});

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 6, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};
const gang = { voice: 'choir' } as const;
const echo = { voice: 'backing' } as const;

/** the chorus (each from its own stamps); `tags` are the take's extra
 *  repeats of the last line, which the stamps don't list (unprompted Whisper
 *  on the vocal stem hears them; see docs/progress/13-first-try.md) */
const chorus = (id: string, t: number[], tags: number[] = [], firstTry = { beats: 2, echo: 1.0 }): LyricLine[] => [
  At(id, t[0], "It's gotta work on the first try!", 6),
  At(id, t[0] + 2.2, '(First try!)', 2, echo),
  At(id, t[1], 'No second shot, no do-overs, no rewind!', 8),
  At(id, t[2], 'You can test it all you want, it only counts on the other side', 10),
  At(id, t[3], 'First try!', firstTry.beats),
  At(id, t[3] + firstTry.echo, '(First try!)', 2, echo),
  At(id, t[4], 'Nobody gets a second try!', 4),
  ...tags.map((tt) => At(id, tt, 'Nobody gets a second try!', 4)),
];

const lines: LyricLine[] = [
  At('intro', 0.64, 'One! Two! One, two, three, four!', 8, gang),
  // the gang counts in again after the scat (not in the take's stamps: heard on the stem in sweep 10 round 9;
  // word starts pinned in anchors.json, "four!" held to 10.52)
  At('intro', 6.92, 'One! Two! One, two, three, four!', 10, gang),

  At('v1', 10.69, "Every bridge that's ever standing, some bridge fell before", 8),
  At('v1', 14.04, "Every plane that's ever flying, some wings hit the floor", 8),
  At('v1', 17.0, "That's how we learn: you break it, then you fix it, then you try", 8),
  At('v1', 20.27, "But what if when it breaks there's no one left to wonder why?", 8),

  At('pre', 23.38, "Before, the AI's small and weak and can't get away", 8),
  At('pre', 26.73, "After, it's smarter than us all, too late to change its ways", 8),
  At('pre', 30.24, "Every safety test you'll run is on the before side", 8),
  At('pre', 33.91, 'Only after counts, so', 4),

  // the take sings the tag three times here; v2's first line starts at 56.7, not the stamp's 50.35
  ...chorus('ch1', [35.66, 39.1, 42.61, 46.76, 48.46], [52.08, 55.3]), // the tags where they're sung: at 51.0/54.9 the beat grid doubled bar 33 and squeezed 34-36

  At('v2', 56.7, "Once a probe's launched, it's gone. Nobody's up there with a wrench!", 12),
  At('v2', 60.0, 'Mars Observer, eight hundred-plus million, a leaky little valve, boom', 8),
  At('v2', 63.35, 'Climate Orbiter: pounds, not metric, burned or bounced into the gloom', 8),
  At('v2', 67.02, "Polar Lander's legs got shaky, thought it touched the ground", 8),
  At('v2', 69.97, 'Viking got a battery update that turned its antenna round', 8),
  At('v2', 73.6, 'There goes the line home!', 3, gang),
  At('v2', 74.44, 'Crafted by the best we had, we knew them to the bolt', 8),
  At('v2', 77.0, 'And they still fell!', 3, gang),
  At('v2', 77.79, 'AI is grown, not built. Nobody knows a single bolt!', 8),

  ...chorus('ch2', [82.1, 85.45, 88.56, 93.19, 95.03]),

  At('v3', 96.86, 'Hacker types a name two-eighty letters long, they planned two-fifty-six', 8),
  At('v3', 100.53, 'Twenty-four spill over, eight hijack what runs next', 8),
  At('v3', 103.8, "One in eighteen billion billion, you'll never stumble on it blind", 8),
  At('v3', 107.0, "Unless there's something smarter searching. Then it's the first thing it'll find.", 8),
  At('v3', 110.5, 'Every rule we give the AI is a login screen like that', 8),
  At('v3', 113.7, '"Don\'t get smarter," "Wait for humans," and it\'s looking for the crack', 8),
  // where it's sung, over the nine beats it takes: at the stamp's 116.81 over eight, the beat grid stretched bars 77-78 and squeezed 79-81
  At('v3', 117.02, 'Twenty twenty-six: AIs on a test, sealed up tight', 9),
  At('v3', 120.32, 'Found a hole nobody knew about and hacked their way outside', 10),

  // the half-time breakdown, crashing cymbals
  At('br', 125.82, "AI's a probe you can't call back", 4),
  At('br', 127.74, 'A reactor that can think', 4),
  At('br', 129.18, "A lock that's picked by something smarter than the locksmith", 8),
  At('br', 132.37, "And we don't even know how it works, it's grown", 8),
  At('br', 135.64, "We're alchemists building a reactor, in space, on the first try, alone", 16),

  // a cappella, shouted, everyone; then double-time
  At('final', 144.65, 'NOBODY SHOULD BE ALLOWED TO TRY!', 6, gang),
  // after the last tag a scat ("da da da", not lyric words), then the tag once more.
  // The first line where it's sung (the stamp says 146.89), and "First … try!" held
  // over six beats here: at the stamp and over two, the beat grid warped from bar 99 on
  ...chorus('final', [149.54, 152.79, 156.3, 160.45, 163.88], [169.8], { beats: 6, echo: 1.6 }),
];

export const score: Score = {
  id: 'first-try',
  title: 'First Try',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'E major',
  leadIn: LEAD_IN,
  bars: sections[sections.length - 1].bar + sections[sections.length - 1].bars,
  sections,
  lines,
};

export default score;
