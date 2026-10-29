/** Words the whole site shares: the musical's name, the one credit line, and each page's title and share text.
 * Page titles read "<Page> · If Anyone Builds It: The Musical" in tabs, history and bookmarks. */
import { registerCopy } from './registry.ts';
export const SITE = {
  name: 'If Anyone Builds It, Everyone Dies: The Musical',
  short: 'If Anyone Builds It: The Musical',
  /** the wordmark: the book's title cut to its first half, then the form */
  markTitle: 'If Anyone Builds It',
  markSub: 'The Musical',
  /** the one credit line, used on the homepage, in the menu and on the Show's cards */
  credit: 'Inspired by the book If Anyone Builds It, Everyone Dies. An independent, non-commercial adaptation.',
  book: 'If Anyone Builds It, Everyone Dies',
  /** a quoted line (a song's hook as a pull-quote), in the language's own quotation marks */
  quote: (line: string) => `“${line}”`,
  /** a song tile's play label */
  watch: 'Watch',
  /** a story hour as the language says it ('11:52 PM', or a bare hour, '3 AM', on the night strip) */
  clock: (clock: string) => clock,
  /** what goes between two sentences run together (none in Japanese or Chinese) */
  space: ' ',
};

export type PageKey = 'home' | 'show' | 'songs' | 'argument' | 'now' | 'credits';
export const PAGES: Record<PageKey, { title: string; description: string }> = {
  home: {
    title: SITE.name,
    description: 'Nineteen songs about the race to build AI smarter than us, why it could end us, and why we still get a say. Free to watch.',
  },
  show: {
    title: 'The Show',
    description: 'The whole musical in one sitting: nineteen songs and the story between them, from midnight to dawn. Free to watch.',
  },
  songs: {
    title: 'Songs',
    description: 'Nineteen songs, each its own short film: dark pop, a spy-thriller heist, a patter song, a game show, gospel.',
  },
  argument: {
    title: 'The Argument',
    description: 'Which part don’t you buy? Pick your doubt and watch the song that answers it.',
  },
  now: {
    title: 'What Now',
    description: 'If you believe even a quarter of it, here’s what helps: calm, lawful, specific.',
  },
  credits: {
    title: 'Credits',
    description: 'The book behind the musical, and everyone whose work is in its films: the artists, fonts, code and tools, with their licences.',
  },
};

export const pageTitle = (title: string) => (title === SITE.name ? title : `${title} · ${SITE.short}`);

/** Link previews. A song's preview names the song and says in one line what the musical is, because it's often
 * seen far from the site (a chat, a feed). Used by the app (App.tsx) and by the static heads made at build
 * (scripts/share-pages.ts), so a pasted link and the open tab always agree. */
export const SHARE = {
  /** after a song's one-line idea (its programme note), or its logline while the note is unwritten */
  songTail: (n: number, of: number) => `Song ${n} of ${of} in a free musical about the race to build AI smarter than us.`,
  /** the share card's description for screen readers (og:image:alt) */
  songCardAlt: (title: string) => `${title}: a still from the song’s film, with its title`,
  siteCardAlt: 'If Anyone Builds It, Everyone Dies: The Musical, a still from the trailer',
};

/** a song's tab title and share text */
export function songShare(song: { n: number; title: string; logline: string }, idea: string | undefined, of: number) {
  return { title: pageTitle(song.title), description: `${idea ?? song.logline}${SITE.space}${SHARE.songTail(song.n, of)}` };
}

/** When a page's code can't be fetched (offline, or the site is down; kit/lazy.tsx). A new deploy reloads the
 * page by itself first, so a visitor sees this only when trying again is the right advice. */
export const LOAD_ERROR = {
  title: 'This page didn’t load.',
  line: 'Check your connection, then try again.',
  retry: 'Try again',
  home: 'Go to the homepage',
};

/** When a film can't play (its stream and its MP4 fallback both failed; Player.tsx FilmPlayer). */
export const FILM_ERROR = {
  title: 'This film couldn’t load.',
  line: 'Check your connection, then try again.',
  retry: 'Try again',
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/site.ts) */
export const COPY = registerCopy('site', { SITE, PAGES, SHARE, LOAD_ERROR, FILM_ERROR });
