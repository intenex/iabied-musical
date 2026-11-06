/** Every word the Show's own frame shows (/show): the lobby, the night strip, the transport, the drawer and
 * the house cards. The films and scenes carry their own words; the song titles come from the catalog. */
import { SITE } from './site.ts';
import { registerCopy } from './registry.ts';

export const LOBBY = {
  kicker: 'Tonight',
  title: ['If anyone builds it,', 'everyone dies'],
  form: 'A musical in three acts',
  facts: (songs: number, minutes: number) => `${songs} songs and the story between them, with one intermission. About ${Math.round(minutes / 5) * 5} minutes.`,
  take: 'Take your seat',
  resume: (what: string) => `Resume ${what}`,
  resumeAt: (clock: string) => clock,
  restart: 'Start from the overture',
  fromSong: 'Start from a song',
  modeLegend: 'How would you like to watch?',
  credit: SITE.credit,
};

export const MODES = {
  watch: { label: 'Straight through', line: 'One continuous film, overture to curtain call.' },
  play: { label: 'Pause for questions', line: 'After a scene, ask the characters what you’re wondering. The show waits for you.' },
};

export const STRIP = {
  label: 'The running order, from midnight to dawn',
  acts: { overture: 'Overture', act1: 'Act One', act2: 'Act Two', act3: 'Act Three', finale: 'Finale' } as Record<string, string>,
  actsShort: { overture: '', act1: 'Act I', act2: 'Act II', act3: 'Act III', finale: '' } as Record<string, string>,
  intermission: 'Intermission',
  tick: (n: number, title: string, clock: string, seen: boolean) => `No. ${n}, ${title}, at ${clock}${seen ? ', seen' : ''}`,
  here: 'You left off here',
  seen: 'Lit: songs you’ve seen',
};

export const DRAWER = {
  kicker: 'The running order',
  title: 'Tonight’s programme',
  close: 'Close the programme',
  seen: 'seen',
};

export const CARDS = {
  overtureKicker: 'Tonight',
  credit: SITE.credit,
  intermissionKicker: (clock: string) => `End of Act One · ${clock}`,
  intermission: 'Intermission',
  intermissionNote: 'Stretch. Refill the ice. The story picks up at the kitchen table.',
  intermissionNext: 'Act Two begins with',
  continueAct2: 'Continue to Act Two',
  lobbyProgramme: 'The programme',
  lobbyMap: 'The argument, mapped',
  lobbySongs: 'Replay a song',
  endKicker: (clock: string) => `Curtain · ${clock}`,
  endTitle: ['May we be ', 'wrong.'],
  endLine: 'That’s the authors’ own closing hope. Nobody has built it yet, and if even a quarter of tonight rang true, there’s something calm, lawful and specific you can do.',
  endNow: 'What now',
  endFinale: 'Watch the finale again',
  endAgain: 'Start the night again',
  resumeKicker: 'Welcome back',
  resumeTitle: ['You were ', 'here.'],
  resumeGo: 'Resume',
  resumeRestart: 'Start from the overture',
  /** how far into the item a saved place is: "at 1:05" */
  resumeAt: (t: string) => `at ${t}`,
  tap: 'Tap to play',
  /** the title cards: the overture's, the curtain call's, and a scene's while its voice can't load */
  overtureTitle: ['If anyone builds it,', 'everyone dies'],
  overture: 'Overture',
  finale: 'Finale',
  curtain: 'Curtain Call',
  thanks: 'Thank you for watching.',
  next: 'Next',
  /** play along: the card after a scene, and the chips in its last seconds */
  afterKicker: 'Before the song',
  afterTitle: ['Want to ', 'ask', ' something?'],
  ask: 'Ask',
};

/** The player's own frame: the transport, what's on stage (the kicker over its title), hand-offs and the cards'
 * fixed words. The song titles come from the catalog, the scenes' from their scripts (or SCENE_WORDS). */
export const PLAYER = {
  /** the page title while the Show plays an item */
  page: 'The Show',
  pageItem: (item: string) => `${item} · The Show`,
  prev: 'Previous (shift ←)',
  play: 'Play (space)',
  pause: 'Pause (space)',
  next: 'Next (shift →)',
  subtitles: 'Subtitles (c)',
  chapters: 'Chapters',
  /** the scrub bar's name for screen readers */
  seek: 'Position in this part of the show',
  seekAt: (t: string, d: string) => `${t} of ${d}`,
  fullscreen: 'Full screen (f)',
  /** the strip of the whole evening, one segment per item */
  strip: 'The show',
  /** the kicker over what's on stage */
  songKicker: (n: string, act: string) => `No. ${n} · ${act}`,
  sceneKicker: (n: number, act: string) => `Scene ${n} · ${act}`,
  sideKicker: (scene: string) => `A side question · ${scene}`,
  overtureKicker: 'The Interactive Musical',
  finaleKicker: 'Finale',
  breakKicker: 'End of Act I',
  /** a scene's number, for screen readers in the programme */
  sceneN: (n: number) => `Scene ${n}`,
  songN: (n: string) => `No. ${n}`,
  /** the acts, short: the kicker and the programme's groups */
  actShort: { overture: 'Overture', act1: 'Act I', act2: 'Act II', act3: 'Act III', finale: 'Finale', intermission: 'Intermission' } as Record<string, string>,
  intermission: 'Intermission',
  /** a saved place in the show, as the header's menu and the lobby name it */
  placeSong: (n: string, title: string) => `No. ${n}, ${title}`,
  placeBreak: 'the intermission',
  /** play along: the card after a scene */
  nextCurtain: 'On to the curtain',
  nextSong: (title: string) => `On to the song · ${title}`,
  nextScene: (title: string) => `On to ${title}`,
  failed: (title: string) => `Couldn’t load ${title}. Skipping ahead.`,
  modeLabel: 'Mode',
};

/** The scenes' own words in other languages: who speaks (the subtitles' name), each scene's title and each side
 * question. English comes from the scripts (show/book/*.md) and show/cast.json, so these stay empty here; a
 * translation fills them in, keyed by cast id, scene id and clip id (book-01~why-quit). */
export const SCENE_WORDS = {
  speakers: {} as Record<string, string>,
  titles: {} as Record<string, string>,
  sides: {} as Record<string, string>,
  /** the radio play's slate (a voiced scene with no film): its set, else this */
  radioPlay: 'Radio play',
  set: (set: string) => `The ${set}`,
};

/** the page title while the Show plays an item */
export const showTitle = (item?: string) => (item ? PLAYER.pageItem(item) : PLAYER.page);

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/show.ts) */
export const COPY = registerCopy('show', { LOBBY, MODES, STRIP, DRAWER, CARDS, PLAYER, SCENE_WORDS });
