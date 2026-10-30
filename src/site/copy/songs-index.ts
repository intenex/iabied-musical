import { SECTIONS as LIVE_SECTIONS } from './argument.ts';
import { IDEAS as LIVE_IDEAS } from '../home/programme.ts';
import { englishOf, registerCopy } from './registry.ts';

// the filter is built from The Argument's steps and the homepage's ideas in English (this module can load after a
// language is on); its own translation (lang/<id>/songs-index.ts) gives its words in other languages
const SECTIONS = englishOf(LIVE_SECTIONS);
const IDEAS = englishOf(LIVE_IDEAS);
/** Every word the Songs page (/songs) shows; the acts and songs themselves come from home/programme.ts and the catalog. */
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
  stepLabel: (n?: number) => (n ? `Step ${n} of 6` : 'The claim'),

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
 * The filter: The Argument's claim and six steps, with exactly its songs (SECTIONS in copy/argument.ts, plus each
 * step's songs in IDEAS), so a song sits under the same step on both pages. `slug` names it in the address:
 * /songs/<slug>. `n` is the step's number (none for the claim).
 */
export const IDEA_FILTERS: { slug: string; label: string; n?: number; line: string; songs: string[] }[] = SECTIONS.map((s) => ({
  slug: s.id,
  label: s.short,
  n: s.idea === undefined ? undefined : s.idea + 1,
  line: s.line ?? (s.idea === undefined ? '' : IDEAS[s.idea].line),
  songs: [...new Set([...(s.idea === undefined ? [] : IDEAS[s.idea].songs), ...s.songs])],
}));

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/songs-index.ts) */
export const COPY = registerCopy('songs-index', { SONGS_PAGE, IDEA_FILTERS });
