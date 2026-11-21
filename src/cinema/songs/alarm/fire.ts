/**
 * (sweep 10, round 3) THE FINALE'S FIRE, PHOTOGRAPHED. The colour fire is the film's payoff, and it read as a soft streaky
 * texture on a flat plane with the crooner pale and unlit in front of it. Now:
 *   - the live sheets burn as rows of tongues with a hot core and soft edges (`heroes/al-fire.ts` > LIVE_TONGUES), the
 *     floor fire as one tall row rooted on the boards with a lower row in front of it, sparks above
 *     (`sections/e-stage.ts` > FIRE_LOOK);
 *   - the fire lights him and the stage: a warm steady key from the fire's side that throws his shadow along the
 *     boards, a rim from the flames behind him, a glow on the floor, and the follow-spot a stop down so his front is no
 *     longer the palest thing in the frame (`sections/e-stage.ts` > FIRE_KEY).
 * `?alfire=0` on the studio URL (or `--q '&alfire=0'` on a render) is the film before.
 */
export const AL_FIRE = typeof location === 'undefined' || !/[?&]alfire=0(&|$)/.test(location.search);
