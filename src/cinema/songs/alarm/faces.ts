import { PEOPLE_FACES } from '../../heroes/al-people-parts.ts';

/**
 * (sweep 10, lift 3) FACES THAT READ. Two faces in the film were dark masks: the official at his desk (v3, 120.7-124.1: a
 * bronze head lit only on its dome, in a black void) and the millionaire at the rail (v2, 79.7-80.7: black under his top
 * hat). Each now has a soft key on the face from the side its lamp is on and a fill at about a quarter of it from the
 * lens, with no shadows of their own; the official's office has a wall behind him. The numbers live with each set
 * (`sections/d-desk.ts` > FACE_KEY, FACE_FILL, WALL; `sections/v2.ts` > RAIL_FACE). The official's hair is iron grey
 * (`OFFICIAL_HAIR`): the old grey was his skin's own tone on film, so his combed hair read as a bald dome.
 * `?alface=0` on the studio URL (or `--q '&alface=0'` on a render) shows the film before.
 */
export const AL_FACES = typeof location === 'undefined' || !/[?&]alface=0(&|$)/.test(location.search);
/** the official's hair (a WARDROBE name in heroes/al-people-parts.ts) */
export const OFFICIAL_HAIR = 'hairIron' as const;

/** video.ts calls this once per page, before any section builds its people */
export function alFaces() {
  if (AL_FACES) PEOPLE_FACES.officialHair = OFFICIAL_HAIR;
}
