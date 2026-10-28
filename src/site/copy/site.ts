/** Words the whole site shares: the musical's name, the one credit line, and each page's title and share text.
 * Page titles read "<Page> · If Anyone Builds It: The Musical" in tabs, history and bookmarks. */
export const SITE = {
  name: 'If Anyone Builds It, Everyone Dies: The Musical',
  short: 'If Anyone Builds It: The Musical',
  /** the wordmark: the book's title cut to its first half, then the form */
  markTitle: 'If Anyone Builds It',
  markSub: 'The Musical',
  /** the one credit line, used on the homepage, in the menu and on the Show's cards */
  credit: 'Inspired by the book If Anyone Builds It, Everyone Dies. An independent, non-commercial adaptation.',
  book: 'If Anyone Builds It, Everyone Dies',
};

export type PageKey = 'home' | 'show' | 'songs' | 'argument' | 'map' | 'now';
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
  map: {
    title: 'The argument, mapped',
    description: 'How the songs’ claims build on each other, from how AI is grown to why we only get one try.',
  },
  now: {
    title: 'What Now',
    description: 'If you believe even a quarter of it, here’s what helps: calm, lawful, specific.',
  },
};

export const pageTitle = (title: string) => (title === SITE.name ? title : `${title} · ${SITE.short}`);
