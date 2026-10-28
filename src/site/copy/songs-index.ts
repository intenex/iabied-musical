/** Every word the Songs page (#/songs) shows; the acts and songs themselves come from home/programme.ts and the catalog. */
export const SONGS_PAGE = {
  kicker: 'Tonight’s programme',
  title: 'Nineteen songs, one night.',
  deck: 'Each song is its own short film in its own world, and each one explains itself: no technical background needed. Watch any one, or the whole night in order.',
  watchAll: 'Watch the whole night',
  length: (min: number) => `About ${Math.round(min / 5) * 5} minutes, songs and story`,
};
