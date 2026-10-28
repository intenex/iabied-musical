/** Every word the Show's own frame shows (#/show): the lobby, the night strip, the transport, the drawer and
 * the house cards. The films and scenes carry their own words; the song titles come from the catalog. */
import { SITE } from './site.ts';

export const LOBBY = {
  regionLabel: 'The lobby',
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
  tap: 'Tap to play',
};

/** the page title while the Show plays an item */
export const showTitle = (item?: string) => (item ? `${item} · The Show` : 'The Show');
