import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../../cinema.ts';
import { CnWorld, SKY, groundY, NIGHT_GRADE, type SkyState } from '../../../heroes/cn-world.ts';
import { Bird, type BirdPose } from '../../../heroes/cn-birds.ts';
import { Flare } from '../../../heroes/planet.ts';

/**
 * THE HILL (bridge shots A, E1, F, G; builder E), on builder A's heroes: the
 * night hill and its sky (heroes/cn-world.ts) and the two bird-aliens
 * (heroes/cn-birds.ts: the real bullfinch model `dove`; his breast orange-red, hers grey-buff).
 *
 *   A  the boy-bird stands on the crest and points a wing at the little
 *      yellow star (SKY.sol); she sits beside him looking up
 *   E1 "Oh, love.": she turns her head to him
 *   F  both lie back in the grass, the camera low behind their heads; the sky
 *      above them (the constellation is placed there by the section)
 *   G  "Can't they teach it?": his face, hopeful, looking up
 *
 *   const H = new Hill(cin); await H.ready; group.add(H.group)
 *   H.pose(cin, sub, { shot, t, wing, look, ... })   // birds + world; call AFTER cin.shot()
 *   H.him / H.her                                    // the birds (headWorld(), eyeWorld() for framing)
 *   HILL                                              // where the birds are
 */

/** where the birds are: on the crest, facing -z (toward the big moon and the little yellow star) */
export const HILL = {
  him: new THREE.Vector3(0.1, 0, 0.04),
  her: new THREE.Vector3(-0.22, 0, 0.0),
  /** facing: the beak toward -z (rad) */
  yaw: Math.PI,
};
for (const p of [HILL.him, HILL.her]) p.y = groundY(p.x, p.z);

export type HillShot = 'A' | 'E1' | 'F' | 'G';
/** A: which wing points */
const A_WING_SIDE: 'L' | 'R' = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnaw') === 'R' ? 'R' : 'L';
/** A: added to the wing's aim so the wing (whose chain bends on the way) visibly lines up with the star */
export const A_AIM_FIX = new THREE.Vector3(0, 0, 0);
/** G: extra upward tip of his head when hopeful (radians, after the look) */
export const G_PITCH = 0;

export interface HillPose {
  shot: HillShot;
  t: number;
  /** A: his wing raise 0..1 */
  wing?: number;
  /** E1: her head turn toward him 0..1 */
  turn?: number;
  /** G: his hopeful look up 0..1 */
  hope?: number;
  sky?: SkyState;
  /** the camera's ground point: the grass there is parted so blades don't fill the lens */
  camAt?: THREE.Vector3;
  /** more partings in the grass (e.g. along a medium shot's line of sight); A's world takes 8 in all */
  clears?: { x: number; z: number; r: number; press?: number }[];
  /** the camera-side fill light (candela-ish; 0 = off) */
  fill?: number;
  /** the little yellow star's glint 0..1 (my Flare over A's sky) */
  solGlow?: number;
  /** grass height multiplier (A's world; default 0.75 here: the birds stay above it) */
  grassHeight?: number;
}

export class Hill {
  readonly group = new THREE.Group();
  readonly world: CnWorld;
  readonly him: Bird;
  readonly her: Bird;
  readonly ready: Promise<void>;
  /** the little yellow star's own glint (warm core, soft halo, four faint spikes), over the sky */
  readonly sol = new Flare();
  /** a faint cool fill from the camera side (lifts the birds' shadowed sides off the night; only in my shots) */
  readonly fill = new THREE.PointLight(new THREE.Color('#9FB4E0'), 0, 2.5, 2);
  constructor(cin: Cinema) {
    this.world = new CnWorld(cin, { fireflies: 120, stones: 30 });
    this.him = new Bird('him', { env: cin.envMap });
    this.her = new Bird('her', { env: cin.envMap });
    this.group.add(this.world.group, this.sol.mesh);
    this.ready = Promise.all([this.world.ready, this.him.ready, this.her.ready]).then(() => {
      this.group.add(this.him.group, this.her.group);
    });
  }
  /** the little yellow star's world point (far away along SKY.sol from the camera) */
  solPoint(cin: Cinema, dist = 300) {
    return cin.camera.position.clone().addScaledVector(SKY.sol, dist);
  }
  pose(cin: Cinema, sub: SubFrame | undefined, P: HillPose) {
    const t = P.t;
    // the little yellow star: a warm glint that twinkles (strength P.solGlow)
    const tw = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.0);
    // the fill sits just off the camera, toward the birds
    this.fill.position.copy(cin.camera.position).lerp(HILL.him.clone().add(new THREE.Vector3(0, 0.15, 0)), 0.35);
    this.fill.intensity = P.fill ?? 0;
    this.sol.update(cin.camera, cin.lens.fov, this.solPoint(cin, 300), { core: 3.2, halo: 26, spikes: 0.5, i: (P.solGlow ?? 0) * tw, col: '#FFC870', hUnits: cin.H });
    const starAt = HILL.him.clone().addScaledVector(SKY.sol, 200);
    let him: BirdPose;
    let her: BirdPose;
    if (P.shot === 'A') {
      him = { t, pos: HILL.him, yaw: HILL.yaw - 0.1, action: 'point', aim: SKY.sol.clone().add(A_AIM_FIX).normalize(), side: A_WING_SIDE, wing: P.wing ?? 0, look: starAt };
      // (shot A's camera is low on his right: the far, left wing points, behind his head, so his upturned face stays in
      // the picture; the near wing stood between the lens and his whole head)
      her = { t, pos: HILL.her, yaw: HILL.yaw + 0.15, action: 'sit', look: starAt };
    } else if (P.shot === 'E1') {
      him = { t, pos: HILL.him, yaw: HILL.yaw - 0.1, action: 'sit', look: starAt };
      // her head turns from the star to him (a blend of the two looks: it used to snap at turn 0.5)
      const tk = P.turn ?? 0;
      const turnK = tk * tk * (3 - 2 * tk);
      this.him.pose(him);
      her = { t, pos: HILL.her, yaw: HILL.yaw + 0.15, action: 'sit', look: starAt.clone().lerp(this.him.headWorld(), turnK), head: { tilt: 0.15 * tk } };
    } else if (P.shot === 'F') {
      him = { t, pos: HILL.him, yaw: HILL.yaw, action: 'lie', look: starAt };
      her = { t, pos: HILL.her, yaw: HILL.yaw, action: 'lie', look: starAt };
    } else {
      // hopeful: his head tips up toward the sky (the little yellow star is up there), a small hopeful tilt
      const h = P.hope ?? 0;
      const up = HILL.him.clone().add(new THREE.Vector3(0.6 - 0.75 * h, 0.5 + 1.0 * h, -3));
      him = { t, pos: HILL.him, yaw: HILL.yaw - 0.1, action: 'sit', look: up, head: { pitch: G_PITCH * h, tilt: -0.14 * h } };
      her = { t, pos: HILL.her, yaw: HILL.yaw + 0.15, action: 'sit', look: this.him.headWorld() };
    }
    this.him.pose(him);
    this.her.pose(her);
    this.world.update(cin, {
      t,
      sub,
      wind: 0.8,
      grassAt: { x: -0.05, z: 0.2 },
      clear: [
        { x: HILL.him.x, z: HILL.him.z, r: 0.22, press: 0.9 },
        { x: HILL.her.x, z: HILL.her.z, r: 0.22, press: 0.9 },
        ...(P.camAt ? [{ x: P.camAt.x, z: P.camAt.z, r: 0.35, press: 1 }] : []),
        ...(P.clears ?? []),
      ].slice(0, 8),
      shadowAt: { x: -0.05, z: 0.0 },
      shadowSize: 1.5,
      sky: { sol: 1, ...P.sky },
      grassHeight: P.grassHeight ?? 0.5,
    });
  }
}

export { NIGHT_GRADE, SKY };
