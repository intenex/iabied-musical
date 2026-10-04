import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { Intertitle, CardSpec } from '../../../heroes/al-film.ts';
import { D_V3 } from '../copy.ts';

/**
 * Builder D's intertitle helpers (v3, today, bridge).
 *
 * shootCard(cin, card, push): A's intertitle filmed so it fills CARD_FILL of the frame and sits high: the black
 * below it is where the read-along's lantern slide lands, so the slide never covers the card's own words.
 */
export const CARD_FILL = { land: 0.8, port: 0.8 };

export function shootCard(cin: Cinema, c: Intertitle, push: number) {
  c.mesh.visible = true;
  const fill = cin.portrait ? CARD_FILL.port : CARD_FILL.land;
  const fov = 30;
  const tv = Math.tan((fov * Math.PI) / 360);
  const d = (1 / (tv * fill)) * (1 - 0.02 * push);
  const lift = (1 / fill - 1) * 0.8;
  const at = c.at.clone().add(new THREE.Vector3(0, -lift, 0));
  cin.shot(at.clone().add(new THREE.Vector3(0, 0, d)), at, { fov, aperture: 0, focus: d });
}

/** the respect title (v3's aside, held into today's first moment) */
export const RESPECT_CARD: CardSpec = { style: 'fact', kicker: D_V3.respect.kicker, text: D_V3.respect.text, id: 'alarm/v3/respect' };
