/** Every word the Songs page (#/songs) shows; the acts and songs themselves come from home/programme.ts and the catalog. */
export const SONGS_PAGE = {
  kicker: 'Tonight’s programme',
  title: 'Nineteen songs, one night.',
  deck: 'Each song is its own short film in its own world, and each one explains itself: no technical background needed. Watch any one, or the whole night in order.',
  watchAll: 'Watch the whole night',
  length: (min: number) => `About ${Math.round(min / 5) * 5} minutes, songs and story`,

  /** the seen marks: songs this visitor has watched (on this device) */
  seen: 'Seen',
  seenCount: (n: number, total: number) => (n === total ? `You’ve seen all ${total}. ` : `You’ve seen ${n} of ${total}. `),
  seenNote: 'They’re marked in amber.',

  /** the cover's list of every song with its hour, as a printed programme has */
  runningOrder: 'The running order',

  /** the filter */
  filterLegend: 'Browse by idea',
  filterHint: 'The night makes one argument, a step at a time. Pick a step to see the songs that make it.',
  all: 'All nineteen',
  allLine: 'The whole night, in order, from the overture to the finale.',
  count: (n: number) => `${NUMBER_WORDS[n] ?? n} ${n === 1 ? 'song makes' : 'songs make'} this step.`,
  stepLabel: (n: number) => `Step ${n} of 6`,

  intermission: 'Intermission',

  /** the end of the page, at dawn */
  curtainKicker: (clock: string) => `Curtain · ${clock}`,
  curtainTitle: 'That’s the night.',
  curtainLine: 'Nineteen songs and the story between them, from midnight to sunrise. Watch it straight through, or find out what helps.',
  curtainShow: 'Watch the whole night',
  curtainNow: 'What now',
};

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];

/**
 * The filter's six steps, in the order of IDEAS (home/programme.ts), whose sentences they label. Every song sits
 * under the one step it argues (by the chapter it adapts; docs/book/NN-slug.md), so each step lists all its songs,
 * not just the homepage's strongest two. `slug` names the step in the address: #/songs/<slug>.
 */
export const IDEA_FILTERS: { slug: string; label: string; songs: string[] }[] = [
  { slug: 'grown', label: 'Grown, not built', songs: ['grown-not-crafted'] },
  { slug: 'wanting', label: 'It learns to want', songs: ['go-hard', 'ice-cream', 'sixteen-hours'] },
  { slug: 'not-kind', label: 'Smart isn’t kind', songs: ['correct-nest', 'hopes-and-copes'] },
  { slug: 'no-fair-fight', label: 'No fair fight', songs: ['and-yet', 'point-a-stick', 'could-a-superintelligence-do-that', 'sable-mini', 'the-world-doesnt-end-when-you-die'] },
  { slug: 'one-try', label: 'Only one try', songs: ['first-try', 'prompt-critical', 'lead-into-gold', 'i-dont-want-to-be-alarmist', 'ladder-in-the-dark'] },
  { slug: 'stop-it', label: 'A way to stop it', songs: ['easy-call', 'shut-it-down', 'where-theres-life'] },
];
