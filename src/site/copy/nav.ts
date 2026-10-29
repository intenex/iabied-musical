/** Every word the header and the phone menu show (src/site/kit/Header.tsx). */
import { registerCopy } from './registry.ts';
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

/** The language switch (LangSwitch.tsx): in the header, the phone menu, the Show's controls and a song's stage. One
 * choice for the whole site: the interface, the show's subtitles and the songs' read-along. */
export const LANG_UI = {
  /** the switch's name for screen readers, and its heading in the phone menu */
  label: 'Language',
  /** on a song's stage, where it also sets the read-along's language */
  lyrics: 'Lyrics language',
  /** a language a song's film can't draw yet (its lyric-free cut isn't out) */
  notYet: 'Not yet for this song',
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/nav.ts) */
export const COPY = registerCopy('nav', { NAV, DOORS, DEEPER, LANG_UI });
