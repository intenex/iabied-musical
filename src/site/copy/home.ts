/** Every word the homepage (src/site/home/Home.tsx) and its trailer player (TrailerDialog.tsx) show, beyond the
 * acts and the six ideas (home/programme.ts) and the songs themselves (the catalog). */
import { registerCopy } from './registry.ts';

/** a line with inline emphasis or a cited title: plain strings, `{ em }` and `{ cite }` */
export type Rich = (string | { em: string } | { cite: string })[];

export const HOME = {
  /** the title, as one line for screen readers, and as the two rows of words the hero sets one by one */
  title: 'If anyone builds it, everyone dies.',
  titleA: ['If', 'anyone', 'builds', 'it,'],
  titleB: ['everyone', 'dies.'],
  musical: 'The Musical',
  lede: 'Nineteen songs about the race to build a mind smarter than ours: how these machines get made, why they could end us, and why we still get a say.',
  trailer: 'Play the trailer',
  watch: 'Watch the musical',
  facts: (minutes: number) => `${minutes} minutes of music. Free to watch. No technical background needed.`,

  premiseTitle: ['Some calls about the future are hard.', 'This one is easy.'],
  premise: [
    ['Nobody can tell you ', { em: 'when' }, '. But companies are racing to build an AI smarter than every human alive, and nobody, including them, knows how to make it want what we want. Build it, and we don’t get a second try.'],
    ['That is the argument of the book ', { cite: 'If Anyone Builds It, Everyone Dies' }, '. The musical takes it one idea per song, with the lyrics on screen, and makes each one something you can hum: dark pop, a spy-thriller heist, a Victorian patter song, a game show, gospel.'],
  ] as Rich[],

  ideasTitle: 'What you’ll understand by dawn',
  ideasLine: 'The whole argument, in order. Each step gets its own song, and each song explains itself.',

  programmeTitle: 'Tonight’s programme',
  programmeLine: 'Every song is its own short film in its own world. Pick any one, or watch the whole night in order.',

  dawnTitle: ['Where there’s life,', 'there’s hope.'],
  dawnLine: 'Nobody has built it yet. Take your seat for the whole night: nineteen songs and the story between them, overture to curtain call.',

  credit: ['Inspired by the book ', { cite: 'If Anyone Builds It, Everyone Dies' }, '. An independent, non-commercial adaptation.'] as Rich,
  footLabel: 'More from the musical',
  footBackstage: 'Backstage',
  footResearch: 'Research and sources',
  footMap: 'The argument, mapped',
};

/** The trailer's player (a dialog over the homepage). */
export const TRAILER = {
  label: 'Trailer',
  /** the subtitle languages it was cut in */
  subtitles: 'Subtitles',
  close: 'Close the trailer',
  failed: 'The trailer couldn’t load. Check your connection, then close and try again.',
  endLine: ['That was two and a half minutes.', 'The whole night is waiting.'],
  watch: 'Watch the musical',
  again: 'Play it again',
};

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/home.ts) */
export const COPY = registerCopy('home', { HOME, TRAILER });
