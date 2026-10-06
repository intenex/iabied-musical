import * as THREE from 'three';
import { SEAT_ANGLE, GT, type GodId } from '../../../heroes/godtable.ts';
import { spotOf, APE_SCALE } from './v1-stage.ts';

/**
 * THE PILE: where the pre-chorus's four objection cards come to rest around
 * the tiny ape piece (world metres on the gods' table; cards rest on the
 * track tiles, y = GT.tileY + 0.003, each later card 4 mm higher), fanned inward of the ape so all four
 * read from the ape-god's side. Exported for chorus 1 (builder C), which opens on this pile
 * at 68.80 and stamps it. Card specs (front/back) are in copy.ts PRE.cards.
 *
 *   PILE_ORDER   the slap order (and the order of PILE)
 *   PILE[i]      { god, pos, yaw, scale }: card i's final rest pose (pass pos and
 *                yaw to ObjectionCard.set, scale to its group/scale field). It is
 *                where the card ends up after its slap's skid, so chorus 1 opens
 *                on exactly the frame the pre-chorus leaves (r2: the old PILE
 *                was the touchdown spot and the slap skidded each card 12 cm on,
 *                a jump at the cut).
 *   APE_SPOT     { pos, yaw, scale }: the ape piece they surround
 *   CARD_SCALE   metres per card unit (a card is 0.6 × 1.0 card units)
 *
 * Every card carries its god's wax seal, fully pressed, by 68.80.
 */

export const PILE_ORDER: GodId[] = ['tiger', 'scorpion', 'redwood', 'bacteria'];
export const CARD_SCALE = 0.3;

const ape = spotOf('ape');
const a = SEAT_ANGLE.ape;
/** toward the table centre and sideways (screen right from the ape-god's seat) */
const inward = new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a));
const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
/**
 * cards rest on the track tiles (GT.tileY), a hair above. Each later card sits
 * STACK_STEP higher, enough to clear an earlier card's pressed wax seal (the
 * seal stands 0.025 card units, about 7.5 mm at CARD_SCALE 0.3, proud of its
 * card). At 4 mm the redwood seal poked up through the bacteria card laid over
 * it (docs/progress/02-and-yet-r2.md, item 4).
 */
export const STACK_STEP = 0.0105;
const at = (r: number, s: number, i: number) => ape.pos.clone().addScaledVector(inward, r).addScaledVector(right, s).setY(GT.tileY + 0.003 + i * STACK_STEP);
/** each card's slap carries it this far on along its flight, away from its god's seat (metres): the layout as the film always showed it */
const SKID = 0.12;
const skid = (g: GodId) => new THREE.Vector3(-Math.sin(SEAT_ANGLE[g]), 0, -Math.cos(SEAT_ANGLE[g])).multiplyScalar(SKID);

/** card art reads from the ape-god's seat (yaw ≈ the seat angle); each lands a little askew */
export const PILE: { god: GodId; pos: THREE.Vector3; yaw: number; scale: number }[] = [
  { god: 'tiger', pos: at(0.2, -0.27, 0).add(skid('tiger')), yaw: a + 0.2, scale: CARD_SCALE },
  { god: 'scorpion', pos: at(0.2, 0.27, 1).add(skid('scorpion')), yaw: a - 0.16, scale: CARD_SCALE },
  { god: 'redwood', pos: at(0.47, -0.15, 2).add(skid('redwood')), yaw: a - 0.07, scale: CARD_SCALE },
  { god: 'bacteria', pos: at(0.47, 0.19, 3).add(skid('bacteria')), yaw: a + 0.1, scale: CARD_SCALE },
];

export const APE_SPOT = { pos: ape.pos.clone(), yaw: ape.yaw, scale: APE_SCALE };
