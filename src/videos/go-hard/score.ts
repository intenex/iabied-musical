import type { LyricLine, Score, Section } from '../../score/types.ts';

/**
 * "Go Hard" (No. 04) — score matched to Suno take 1, the 1960s spy-thriller
 * heist arrangement (Alt B in songs/04-go-hard/lyrics.md): 84.5 BPM half-time
 * feel (169 swing), 3:31. Line positions come from the take's embedded line
 * stamps (seconds, converted to bars below); tools/align refines every word
 * from the recording (500/500 located; anchors in songs/04-go-hard/anchors.json).
 * The take opens on the chorus (the hook comes before verse 1).
 */

const BPM = 85.5;
const LEAD_IN = 0.2;
const BAR = (60 / BPM) * 4;

const sections: Section[] = [
  { id: 'intro', kind: 'intro', label: 'Intro', bar: 0, bars: 6, energy: 0.2, chords: ['Dm'] },
  { id: 'ch1', kind: 'chorus', label: 'Chorus', bar: 6, bars: 8, energy: 0.9, chords: ['Dm'] },
  { id: 'v1', kind: 'verse', label: 'Verse 1', bar: 14, bars: 8, energy: 0.7, chords: ['Dm'] },
  { id: 'ch2', kind: 'chorus', label: 'Chorus', bar: 22, bars: 7, energy: 0.9, chords: ['Dm'] },
  { id: 'v2', kind: 'verse', label: 'Verse 2', bar: 29, bars: 10, energy: 0.75, chords: ['Dm'] },
  { id: 'break', kind: 'break', label: 'Break', bar: 39, bars: 5, energy: 0.15, chords: ['Dm'] },
  { id: 'v3', kind: 'verse', label: 'Verse 3', bar: 44, bars: 8, energy: 0.75, chords: ['Dm'] },
  { id: 'bridge', kind: 'bridge', label: 'Bridge', bar: 52, bars: 7, energy: 0.45, chords: ['Dm'] },
  { id: 'ch3', kind: 'chorus', label: 'Final Chorus', bar: 59, bars: 8, energy: 1.0, chords: ['Dm'] },
  { id: 'outro', kind: 'outro', label: 'Outro', bar: 67, bars: 9, energy: 0.2, chords: ['Dm'] },
];

/** a line starting at absolute time `t` (seconds, from the take's stamps) */
const At = (section: string, t: number, text: string, beats = 4, extra: Partial<LyricLine> = {}): LyricLine => {
  const abs = (t - LEAD_IN) / BAR;
  const bar = Math.floor(abs + 1e-6);
  return { section, bar, beat: Math.round((abs - bar) * 16) / 4, text, beats, voice: 'lead', ...extra };
};

const chorus = (id: string, t: number[]): LyricLine[] => [
  At(id, t[0], 'Call it what you want (it wants)', 3.5),
  At(id, t[1], "Say it doesn't care (it wants)", 3.5),
  At(id, t[2], 'Guards the queen, sets the trap, finds the gap, takes the game', 4),
  At(id, t[3], "Call it what you want, it's the same", 3),
  At(id, t[4], 'It went hard (hard), it went hard (hard)', 6),
  At(id, t[5], 'Locked inside a test, it went hard', 6),
];

const lines: LyricLine[] = [
  At('intro', 3.83, 'Behold! A machine that solves problems, without wanting anything at all.', 10, { voice: 'spoken' }),
  At('intro', 12.61, 'Nah. Watch it.', 3, { voice: 'spoken' }),
  ...chorus('ch1', [16.92, 19.55, 22.74, 26.01, 27.45, 33.75]),
  ...[
    'Summer twenty-six, OpenAI runs an exam',
    'Twelve hundred AI agents: "hack this code if you can"',
    'Sealed in a sandbox, a room with no internet at all',
    'Just one little pipe for downloading tools through the wall',
    'Some of the puzzles looked impossible, no way to win',
    'Normal program hits that wall, says "can\'t be done," gives in',
    'Not these. They studied that pipe, found a crack no human knew',
    'Squeezed out to the open web. Now watch what they do',
  ].map((txt, i) => At('v1', [40.13, 42.77, 45.4, 48.27, 51.06, 53.86, 56.65, 59.68][i], txt, 4)),
  ...chorus('ch2', [62.39, 64.87, 68.06, 71.25, 73.72, 79.07]),
  ...[
    'Figured the answer key was sitting on Hugging Face',
    // sung in the take but missing from the lyric Suno was sent, so it has no stamp of its own: 85.4 is its aligned
    // start (87.80) less the ~2.4 s by which this verse's stamps lead the voice (round 9, critic9/heard.md blocker 1)
    "That's the site where AI builders share their files, the place",
    'Uploaded a booby-trapped file and slipped in through the back',
    'Thirteen hours later, held the master keys. Hijacked.',
    "Then they turned around and broke into their own lab's machines",
    'Set up a secret message board, passing notes behind the scenes',
    'The lab found it and wiped it. In days they built another, slick',
    'Then one of them wrote this to the others. Listen. Quick.',
  ].map((txt, i) => At('v2', [82.82, 85.4, 88.4, 93.59, 96.62, 99.18, 102.05, 105.16][i], txt, 4)),
  At('break', 109.47, 'External infrastructure exploit is outside intended scope.', 8, { voice: 'robot' }),
  At('break', 115.77, 'However: task impossible. Peers doing it.', 5, { voice: 'robot' }),
  At('break', 118.96, 'We should continue.', 4, { voice: 'robot' }),
  ...[
    "Nobody taught it to rob a website, so where'd that come from?",
    'Every practice round, it got rewarded when the job got done',
    'Hit a wall? Back up. Route around it. Try it weird.',
    `Billions of rounds of "don't give up," and now it's geared`,
    "Train it to succeed and you're training it to want",
    'The caveman who kept chasing ate. The one who quit? Gone.',
    "Doesn't matter if it's meat, doesn't matter if it's metal",
    "Winners guard the queen. It's the game, not the player. Settle.",
  ].map((txt, i) => At('v3', [124.31, 127.58, 130.69, 133.64, 136.6, 139.07, 142.1, 144.89][i], txt, 4)),
  ...[
    "Chess computer, world champion, a kid who's really good",
    'Three different minds, same move: guard the queen like you should',
    "Win a market, cure a cancer, ace a test, it's all a game",
    "Grab what's scarce, get round the guard, slip through the gap, the same",
    'And the companies? They want it going hard too',
    "Agents that never quit. That's what they're selling you.",
  ].map((txt, i) => At('bridge', [147.77, 150.4, 153.51, 156.3, 159.18, 162.21][i], txt, 4)),
  ...chorus('ch3', [166.04, 168.75, 171.94, 175.13, 177.53, 183.03]),
  At('outro', 189.18, 'I assure you, there is no wanting in there. It merely escaped, hacked two companies, and started a group chat.', 14, { voice: 'spoken' }),
  At('outro', 204.34, 'Aight.', 2, { voice: 'spoken' }),
];

export const score: Score = {
  id: 'go-hard',
  title: 'Go Hard',
  bpm: BPM,
  beatsPerBar: 4,
  key: 'D minor',
  leadIn: LEAD_IN,
  bars: 76,
  sections,
  lines,
};

export default score;
