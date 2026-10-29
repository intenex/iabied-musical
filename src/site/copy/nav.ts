/** Every word the header and the phone menu show (src/site/kit/Header.tsx). */
export type Door = 'show' | 'songs' | 'argument' | 'now';

/** The four doors, in the order of a night out: watch it, browse it, argue with it, act on it. */
export const DOORS: { id: Door; href: string; label: string; line: string }[] = [
  { id: 'show', href: '/show', label: 'The Show', line: 'The whole night in order: nineteen songs and the story between them.' },
  { id: 'songs', href: '/songs', label: 'Songs', line: 'Pick any one of the nineteen short films.' },
  { id: 'argument', href: '/argument', label: 'The Argument', line: 'Which part don’t you buy? Find the song that answers it.' },
  { id: 'now', href: '/now', label: 'What Now', line: 'If even a quarter of it rang true, here’s what helps.' },
];

/** The fifth door: Backstage, the hands-on exhibits behind the songs (/explore/). */
export const DEEPER = { href: '/explore/', label: 'Go deeper', line: 'Hands-on exhibits and the research behind the songs.' };

export const NAV = {
  navLabel: 'Main',
  /** the first stop for the keyboard: past the header to the page */
  skip: 'Skip to the page',
  /** the wordmark's name: its visible words first (WCAG 2.5.3, so a voice user can say what they see), then where it goes */
  homeLabel: 'If Anyone Builds It: The Musical, home',
  menu: 'Menu',
  close: 'Close',
  menuLabel: 'Tonight’s programme',
  menuKicker: 'Tonight’s programme',
  resumeKicker: 'Where you left off',
  resume: (what: string) => `Resume ${what}`,
  resumeAt: (clock: string) => `at ${clock} in the story`,
  more: 'More',
  mapLabel: 'The argument, mapped',
  mapLine: 'How the songs’ claims build on each other.',
  /** the credits page (/credits): the menu's last line and the homepage footer's link */
  creditsLabel: 'Credits',
  creditsLine: 'The book, the artists and the licences behind the show.',
};
