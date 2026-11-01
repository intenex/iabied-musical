/**
 * The night clock: the show runs one night, from the overture at 11:52 PM to the curtain call at 7:02 AM.
 * Every scene carries a story time (the `clock:` in show/book/*.md), and every song plays at the hour of the
 * scene that leads into it. This file turns those hours into the site's light: `dawnAt` gives the --dawn
 * value (0 at midnight, 1 at sunrise) that the kit's sky reads, and `nightPos` places an hour on the
 * night strip.
 *
 * SCENES mirrors the scripts' frontmatter (title, clock) and their voiced running time
 * (public/show/timing/<id>.json `duration`, rounded). If a script's title or clock changes, change it here too.
 */
import { SONGS, songById } from '../../content/catalog.ts';
import type { ShowItem } from '../../show/types.ts';
import { TOTAL_MINUTES } from '../home/programme.ts';

export const SCENES: Record<string, { title: string; clock: string; seconds: number }> = {
  'book-00': { title: 'Overture', clock: '11:52 PM', seconds: 11 },
  'book-01': { title: 'Prologue', clock: '11:52 PM', seconds: 109 },
  'book-02': { title: 'So Far', clock: '12:04 AM', seconds: 58 },
  'book-03': { title: 'The Greenhouse', clock: '12:19 AM', seconds: 56 },
  'book-04': { title: 'Going Hard', clock: '12:37 AM', seconds: 51 },
  'book-05': { title: 'The Freezer', clock: '12:58 AM', seconds: 66 },
  'book-06': { title: 'Ninety-One', clock: '1:21 AM', seconds: 41 },
  'book-07': { title: 'The Hopes', clock: '1:44 AM', seconds: 44 },
  'book-08': { title: 'The Beach', clock: '2:06 AM', seconds: 46 },
  'book-09': { title: 'The Game', clock: '2:28 AM', seconds: 34 },
  'book-09b': { title: 'A Knock', clock: '2:51 AM', seconds: 6 },
  'book-10': { title: 'Entr’acte · The Neighbour', clock: '2:51 AM', seconds: 74 },
  'book-11': { title: 'Just a Tool', clock: '3:38 AM', seconds: 53 },
  'book-12': { title: 'The Ending', clock: '4:02 AM', seconds: 52 },
  'book-13': { title: 'The Engineer', clock: '4:31 AM', seconds: 70 },
  'book-14': { title: 'The Kettle', clock: '4:53 AM', seconds: 40 },
  'book-15': { title: 'The Alchemist', clock: '5:14 AM', seconds: 63 },
  'book-16': { title: 'Alarmist', clock: '5:33 AM', seconds: 57 },
  'book-17': { title: 'The Race', clock: '5:51 AM', seconds: 41 },
  'book-18': { title: 'The Plan', clock: '6:09 AM', seconds: 59 },
  'book-19': { title: 'Morning', clock: '6:38 AM', seconds: 63 },
  'book-20': { title: 'Curtain Call', clock: '7:02 AM', seconds: 105 },
};
/** the intermission falls with the knock at the door */
export const INTERMISSION_CLOCK = '2:51 AM';

/** '1:44 AM' → minutes from the evening before (times before noon count as the next day), or NaN */
export function nightMinutes(clock: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*([ap])/i.exec(clock.trim());
  if (!m) return NaN;
  let min = (Number(m[1]) % 12) * 60 + Number(m[2]) + (m[3].toLowerCase() === 'p' ? 720 : 0);
  if (min < 720) min += 1440;
  return min;
}
export const NIGHT_START = nightMinutes(SCENES['book-00'].clock);
export const NIGHT_END = nightMinutes(SCENES['book-20'].clock);

/** where an hour sits on the night, 0 (the overture) .. 1 (the curtain call) */
export const nightPos = (clock: string) => Math.min(1, Math.max(0, (nightMinutes(clock) - NIGHT_START) / (NIGHT_END - NIGHT_START)));
/** the sky's light at an hour: the kit's --dawn */
export const dawnAt = nightPos;

const sceneOf = (n: number) => `book-${String(n).padStart(2, '0')}`;
/** the hour a song plays at: its lead-in scene's */
export const songClock = (id: string) => SCENES[sceneOf(songById(id)?.n ?? 0)]?.clock ?? SCENES['book-00'].clock;

/** an item of the running order: its story time */
export function itemClock(it: ShowItem | undefined): string {
  if (!it) return SCENES['book-00'].clock;
  if (it.kind === 'song') return songClock(it.id);
  if (it.kind === 'break') return INTERMISSION_CLOCK;
  return SCENES[it.id]?.clock ?? SCENES['book-00'].clock;
}

/** the hours to mark on a night strip (12 AM .. 7 AM) */
export const HOUR_MARKS = Array.from({ length: 8 }, (_, h) => {
  const label = `${h === 0 ? 12 : h} AM`;
  return { label, short: h === 0 ? '12' : String(h), pos: nightPos(`${h === 0 ? 12 : h}:00 AM`) };
});

/** the night's colours from midnight to sunrise, for strips and accents */
export const SKY_STOPS: [number, string][] = [
  [0, '#16204a'], [0.35, '#232457'], [0.6, '#3f2a5c'], [0.8, '#8a3d55'], [0.92, '#e07a4c'], [1, '#ffc477'],
];
export const SKY_GRADIENT = `linear-gradient(90deg, ${SKY_STOPS.map(([p, c]) => `${c} ${Math.round(p * 100)}%`).join(', ')})`;

/** the sky colour at a point of the night (0..1), for a single tick or segment */
export function skyAt(p: number): string {
  const i = Math.max(1, SKY_STOPS.findIndex(([q]) => q >= p));
  const [p0, c0] = SKY_STOPS[i - 1], [p1, c1] = SKY_STOPS[i];
  const t = p1 === p0 ? 0 : Math.min(1, Math.max(0, (p - p0) / (p1 - p0)));
  const ch = (c: string, k: number) => parseInt(c.slice(1 + k * 2, 3 + k * 2), 16);
  return `rgb(${[0, 1, 2].map((k) => Math.round(ch(c0, k) + (ch(c1, k) - ch(c0, k)) * t)).join(', ')})`;
}

/** the whole night's running time in minutes: the songs plus the scenes between them */
export const SHOW_MINUTES = Math.round(TOTAL_MINUTES + Object.values(SCENES).reduce((a, s) => a + s.seconds, 0) / 60);

/** the songs in order, each with its hour and place on the night */
export const SONG_HOURS = SONGS.map((s) => ({ song: s, clock: songClock(s.id), pos: nightPos(songClock(s.id)) }));
