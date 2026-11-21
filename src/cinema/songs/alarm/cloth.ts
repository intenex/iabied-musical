import { PEOPLE_CLOTH } from '../../heroes/al-people-mat.ts';

/**
 * (sweep 10 round 3, lift 4) THE CLOTH. The people's clothes were one flat tone each, which is most of why they read
 * as dolls. The doorman's coat, the crooner's dinner jacket and shirt front, and the officials' and photographers'
 * suits now have a cloth surface as a silent-film camera catches it: a wool nap and a serge twill in relief, a soft
 * sheen on the satin facings over a matte body, a darker crease in the inner elbow, and rolled edges at the lapel,
 * collar, cuff and hem that catch the key. It is glued to the garment (no time term) and every detail fades out
 * before it is finer than a pixel. No face reads it. The numbers: `heroes/al-people-mat.ts` > `PEOPLE_CLOTH`.
 * `?alcloth=0` on the studio URL (or `--q '&alcloth=0'` on a render) shows the film before.
 */
export const AL_CLOTH = typeof location === 'undefined' || !/[?&]alcloth=0(&|$)/.test(location.search);

/** video.ts calls this once per page, before any section builds its people */
export function alCloth() {
  if (AL_CLOTH) PEOPLE_CLOTH.on = true;
}
