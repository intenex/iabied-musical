import { SONGS } from '../../../content/catalog.ts';

/**
 * EVERY WORD ON SCREEN in the overture (book-00) and the curtain call (book-20).
 * Change words here; timings live at the top of look.ts. The book's title is
 * named; its authors are not (the user hasn't decided). No living people.
 */

export const OVERTURE = {
  /**
   * the fine print on the back of Felix's offer letter, read by the camera in the overture (r8). Its last clause is the
   * show's title. Each clause is its lines on the page (keep them short: the 9:16 frame is narrow); numbered from `first`
   */
  terms: {
    head: 'TERMS & CONDITIONS',
    first: 14,
    clauses: [
      ['One (1) fleece vest.', 'Non-transferable.'],
      ['You will help build the', 'smartest AI on Earth.'],
    ],
    /** the last clause: the title of the show */
    title: ['If anyone builds it,', 'everyone dies.'],
    /** the line under it, not yet signed */
    sign: 'Signed',
  },
  /** on the piano sting, under the title clause */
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
  // no asset credits in the films: model credits go on the separate credit screen the user will add
  // (docs/models.md, assets/models.json)
  /** the final card */
  act: {
    head: 'WHAT YOU CAN DO',
    lines: ['Tell your representatives you’d back a treaty', 'Vote with it in mind', 'Show up, lawfully', 'Talk about it', 'Read the book'],
    url: 'IfAnyoneBuildsIt.com',
  },
};
