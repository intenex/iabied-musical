import { SONGS } from '../../../content/catalog.ts';
import MODELS from '../../../../assets/models.json';

/**
 * EVERY WORD ON SCREEN in the overture (book-00) and the curtain call (book-20).
 * Change words here; timings live at the top of look.ts. The book's title is
 * named; its authors are not (the user hasn't decided). No living people.
 */

export const OVERTURE = {
  /** white on black, over silence */
  title: ['IF ANYONE BUILDS IT,', 'EVERYONE DIES'],
  /** on the piano sting */
  musical: 'THE MUSICAL',
};

export const CURTAIN = {
  /** the bows: who is in each held frame, left to right as they stand (names only: roles, never actors) */
  bows: {
    window: { names: ['JUNE', 'FELIX'], roles: ['who read the book', 'her brother, who got the offer'] },
    street: { names: ['ADA'], roles: ['who slept through it'] },
    okafor: { names: ['MR. OKAFOR'], roles: ['downstairs'] },
  },
  /** the credits roll, in order */
  creditsHead: 'THE SONGS',
  songs: SONGS.map((s) => ({ n: String(s.n).padStart(2, '0'), title: s.title })),
  basedOn: ['based on the book', 'If Anyone Builds It, Everyone Dies'],
  modelsHead: '3D MODELS',
  /** CC BY attribution as recorded in assets/models.json (docs/models.md) */
  models: Object.values(MODELS as Record<string, { credit: string }>).map((m) => m.credit.replace(/,?\s*https?:\/\/\S+$/, '')),
  /** the final card */
  act: {
    head: 'WHAT YOU CAN DO',
    lines: ['Tell your representatives you’d back a treaty', 'Vote with it in mind', 'Show up, lawfully', 'Talk about it', 'Read the book'],
    url: 'IfAnyoneBuildsIt.com/act',
  },
};
