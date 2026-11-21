import * as THREE from 'three';
import type { Cinema } from '../../cinema.ts';
import { PEOPLE_SHADOWS } from '../../heroes/al-people-parts.ts';
import { GAUGE_SHADOW } from '../../heroes/al-gauge.ts';

/**
 * (sweep 10) REAL SHADOWS for No. 16. Until this file the film never switched the renderer's shadow maps on, so no lamp in
 * it threw a shadow: the men and the props stood on floors and tables without touching them. Now every light that is
 * flagged to cast does: the lab's sun and photoflood (`v1-lab.ts` `LAB_LIGHT`), the parlour's arc (`b-parlour.ts`), the desk
 * lamps (`v1-desk.ts`, `d-desk.ts`), today's key (`d-today.ts`).
 * `video.ts` calls `alShadows` once per page, before any section is built, so every render worker has the same state.
 * `?alshadow=0` on the studio URL (or `--q '&alshadow=0'`) is the film before: no shadow maps, sweep 9's lab light.
 */
export const AL_SHADOWS = typeof location === 'undefined' || !/[?&]alshadow=0(&|$)/.test(location.search);
/**
 * Whether FACES take shadows (the head, mouths, hair, brows, lids of every figure). false: a hat's brim, a raised arm or a
 * neighbour never darkens a face, so every face is lit exactly as before the shadows (the calm rule: no face may read darker
 * or scarier); bodies, hats, hands, walls and floors still take them. true: physically right, but each close shot of a
 * face then needs its own fill (the crooner's brim covers his eyes in the knob shot).
 */
export const FACE_SHADOWS = false;
/**
 * Whether THE GAUGE takes shadows (every gauge in the film: the lab's, the parlour's, the desks'). false: the arm that
 * reaches for the ALARM knob and the man who stands beside it never dim the dial (the clarity rule: the gauge is the
 * idea of every shot it is in; with shadows on it the lab's and the parlour's gauge closes lost a third of the dial
 * to his sleeve's shadow). The gauge still throws its own shadow on the wall or the desk behind it.
 */
export const GAUGE_TAKES_SHADOWS = false;

export function alShadows(cin: Cinema) {
  if (!AL_SHADOWS) return;
  cin.renderer.shadowMap.enabled = true;
  cin.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  PEOPLE_SHADOWS.face = FACE_SHADOWS;
  GAUGE_SHADOW.receive = GAUGE_TAKES_SHADOWS;
}
