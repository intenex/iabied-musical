import * as THREE from 'three';
import type { BlockFont } from '../../../heroes/blocktype.ts';
import { PAL, cutSheet, paperType } from './v3-paper.ts';
import { V3 } from '../copy.ts';
import { seg, smooth, spring, hit } from '../../../kit/anim.ts';
import type { V3Times } from './v3-time.ts';
import type { Rounds } from './v3-route.ts';

/**
 * SHOT E · "Train it to succeed and you're training it to want" (136.4–139.0).
 * The chapter's key sentence, as a 1960s title card standing over a city
 * the pawn has never seen: the map in its head lights, the route projects,
 * and it goes straight to the theater. TRAIN FOR SUCCESS slams down on
 * "succeed"; the arrow and GET WANTING on "want". The letters are cut
 * paper, lit by their own spot, and drop their shadows on the city.
 * Words: copy.ts V3.want.
 */

// ---------------------------------------------------------------- tuning
/** where the title stands (world, city 2 frame) */
const TITLE_POS = new THREE.Vector3(-0.3, 1.95, -3.3);
/** cap heights of the two lines */
const SIZE_1 = 0.42;
const SIZE_2 = 0.78;
/** each line drops from this high, landing on its word (+ lag) */
const DROP_H = 1.6;
const DROP_T = 0.22;
const LAG = 0.0;

export interface WantSet {
  group: THREE.Group;
  line1: THREE.Group;
  line2: THREE.Group;
  arrow: THREE.Group;
  spot: THREE.SpotLight;
}

export function buildWant(font: BlockFont, parent: THREE.Group): WantSet {
  const group = new THREE.Group();
  parent.add(group);
  const mk = (str: string, size: number, color: string, seed: number) => {
    const g = new THREE.Group();
    const tp = paperType(font, str, color, { size, depth: 0.05, seed, tracking: 0.05 });
    g.add(tp.mesh);
    // a black paper backing, offset (the layered cut-paper look)
    const back = paperType(font, str, PAL.ink, { size, depth: 0.03, seed: seed + 1, tracking: 0.05 });
    back.mesh.position.set(size * 0.05, -size * 0.05, -0.06);
    g.add(back.mesh);
    return { g, width: tp.width };
  };
  const l1 = mk(V3.want.title[0], SIZE_1, PAL.cream, 601);
  const l2 = mk(V3.want.title[1], SIZE_2, PAL.red, 603);
  const line1 = new THREE.Group();
  line1.add(l1.g);
  const line2 = new THREE.Group();
  line2.add(l2.g);
  // the arrow: a cut-paper arrow pointing down from line 1 to line 2
  const arrow = new THREE.Group();
  const aw = 0.09;
  const ah = 0.3;
  const pts = [
    new THREE.Vector2(-aw, 0),
    new THREE.Vector2(aw, 0),
    new THREE.Vector2(aw, -ah),
    new THREE.Vector2(aw * 2.4, -ah),
    new THREE.Vector2(0, -ah - 0.24),
    new THREE.Vector2(-aw * 2.4, -ah),
    new THREE.Vector2(-aw, -ah),
  ];
  arrow.add(cutSheet(pts, 0.04, PAL.mustard, { seed: 605, ragAmp: 0.004 }));
  group.add(line1, line2, arrow);
  group.position.copy(TITLE_POS);
  const spot = new THREE.SpotLight(0xfff0d8, 9, 0, 0.42, 0.55, 1.2);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.radius = 4;
  spot.shadow.bias = -0.0005;
  spot.shadow.camera.near = 1;
  spot.shadow.camera.far = 20;
  group.add(spot, spot.target);
  spot.position.set(1.2, 2.6, 4.2);
  spot.target.position.set(0, -0.5, 0);
  return { group, line1, line2, arrow, spot };
}

/** drop + overshoot: 0 before t0 - DROP_T, lands at t0 */
function drop(t: number, t0: number) {
  const u = seg(t, t0 - DROP_T, t0);
  const y = t < t0 ? DROP_H * (1 - u * u) : -0.08 * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 30);
  return { y, vis: t > t0 - DROP_T, sq: t < t0 ? 1 : 1 - 0.08 * hit(t, t0, 0.1) };
}

export function poseWant(S: WantSet, T: V3Times, t: number, portrait: boolean) {
  const w = T.w;
  const k = portrait ? 0.62 : 1;
  S.group.scale.setScalar(k);
  const d1 = drop(t, w.succeed + LAG);
  S.line1.visible = d1.vis;
  S.line1.position.set(0, 0.62 + d1.y, 0);
  S.line1.scale.set(1, d1.sq, 1);
  const da = drop(t, w.training);
  S.arrow.visible = da.vis;
  S.arrow.position.set(0, 0.48 + da.y, 0.02);
  const d2 = drop(t, w.want + LAG);
  S.line2.visible = d2.vis;
  S.line2.position.set(0, -0.62 + d2.y, 0);
  S.line2.scale.set(1, d2.sq, 1);
  S.spot.intensity = 9 * (0.85 + 0.3 * spring(t, w.want) * 0.3);
  void smooth;
}

/** camera: from behind the pawn (its map lit) up to the whole route and the title */
export function cameraWant(R: Rounds, T: V3Times, t: number, portrait: boolean) {
  const G = R.city2.G;
  const S = G.nodes[R.S2];
  const u = smooth(seg(t, T.L[4] - 0.08, T.w.succeed + 0.2));
  const close = { pos: new THREE.Vector3(S.x - 0.9, 0.62, S.z + 1.25), look: new THREE.Vector3(S.x + 0.4, 0.45, S.z - 0.4) };
  const wide = portrait
    ? { pos: new THREE.Vector3(-0.6, 6.4, 6.6), look: new THREE.Vector3(-0.2, 0.9, -1.2) }
    : { pos: new THREE.Vector3(-1.1, 3.9, 5.4), look: new THREE.Vector3(-0.1, 0.75, -1.1) };
  const pos = close.pos.clone().lerp(wide.pos, u);
  const look = close.look.clone().lerp(wide.look, u);
  // a slow push after it settles
  const p = seg(t, T.w.succeed + 0.2, T.L[5]);
  pos.lerp(look, 0.06 * p);
  return { pos, look, fov: portrait ? 50 : 38 };
}
