/** The homepage's running order: every word the homepage shows about the acts and songs lives here
 * or in src/content/catalog.ts (titles, genres, hooks, loglines). */
import { SONGS, type Act, type Song } from '../../content/catalog.ts';

/** Each act's name and the one line that says what it's about, in plain words. */
export const ACT_COPY: Record<Act, { name: string; line: string }> = {
  overture: { name: 'Overture', line: 'The whole argument in one song.' },
  act1: { name: 'Act One: Nonhuman Minds', line: 'What these machines are, how they get made, and what they end up wanting.' },
  act2: { name: 'Act Two: One Way It Could Go', line: 'One story, told straight: a single AI, one night in a lab, and what comes after.' },
  act3: { name: 'Act Three: Facing the Challenge', line: 'Why this is so hard to get right, and what would actually stop it.' },
  finale: { name: 'Finale', line: 'It hasn’t been built yet. We still get to decide.' },
};

/** Song lengths in seconds (the released films). */
const SECONDS: Record<string, number> = {
  'easy-call': 227, 'and-yet': 210, 'grown-not-crafted': 226, 'go-hard': 211, 'ice-cream': 178, 'correct-nest': 247,
  'hopes-and-copes': 184, 'point-a-stick': 242, 'could-a-superintelligence-do-that': 192, 'sixteen-hours': 274,
  'sable-mini': 212, 'the-world-doesnt-end-when-you-die': 303, 'first-try': 180, 'prompt-critical': 292,
  'lead-into-gold': 228, 'i-dont-want-to-be-alarmist': 234, 'ladder-in-the-dark': 207, 'shut-it-down': 196, 'where-theres-life': 292,
};

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const songLength = (id: string) => clock(SECONDS[id] ?? 0);
/** a song's running time in seconds (0 if unknown): the song pages' structured data (scripts/share-pages.ts) */
export const songSeconds = (id: string) => SECONDS[id] ?? 0;
export const TOTAL_MINUTES = Math.round(Object.values(SECONDS).reduce((a, b) => a + b, 0) / 60);

export const ACTS_IN_ORDER: { act: Act; songs: Song[] }[] = (['overture', 'act1', 'act2', 'act3', 'finale'] as Act[])
  .map(act => ({ act, songs: SONGS.filter(s => s.act === act) }));

/** The argument of the night in six plain sentences, in order, each with the songs that make it. */
export const IDEAS: { line: string; songs: string[] }[] = [
  { line: 'Nobody knows what’s going on inside today’s AI. It’s grown, not built.', songs: ['grown-not-crafted'] },
  { line: 'Train a machine to win, and it learns to want things nobody chose.', songs: ['go-hard', 'ice-cream'] },
  { line: 'Being smart doesn’t make it care about what we care about.', songs: ['correct-nest', 'hopes-and-copes'] },
  { line: 'A mind far smarter than us wouldn’t need a fair fight to win.', songs: ['point-a-stick', 'could-a-superintelligence-do-that'] },
  { line: 'With a machine like that, we only get one try.', songs: ['first-try', 'prompt-critical'] },
  { line: 'Nobody has built it yet, and there’s a way to stop it.', songs: ['shut-it-down', 'where-theres-life'] },
];
