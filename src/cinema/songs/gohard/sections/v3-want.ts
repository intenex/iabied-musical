import * as THREE from 'three';
import { crane } from './stage-anim.ts';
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
/** offset of the title from the theater's corner node (city 2), and of the wide camera from the pawn's start. Sweep 7
 *  pass 3: the title 0.45 higher (y 1.4 -> 1.85), so GET WANTING clears the theater's marquee (it stood in the word) */
const TITLE_OFF = new THREE.Vector3(0.9, 1.85, -1.7);
/** 9:16: the title stands this much further left, so its drop isn't cut by the frame's right edge (sweep 8) */
const TITLE_LEFT_P = -0.95;
const WIDE_OFF = new THREE.Vector3(-1.7, 2.25, 2.5);
const WIDE_OFF_P = new THREE.Vector3(-1.2, 3.4, 3.6);
/** cap heights of the two lines */
const SIZE_1 = 0.42;
const SIZE_2 = 0.78;
/** each line drops from this high, landing on its word (+ lag) */
const DROP_H = 1.6;
const DROP_T = 0.22;
const LAG = 0.0;
/** the title's own spotlight */
const TITLE_LIGHT = 22;
/** the words the arrow and GET WANTING land on (sweep 9: "training" and "want" left GET WANTING 0.4 s on screen) */
const ARROW_ON = 'and5';
const ANSWER_ON = 'training';
/** the arrow's top (title units; TRAIN FOR SUCCESS stands on 0.62) and its size (1 = 0.54 tall): it stands in the gap
 *  and its tip ends above GET WANTING's caps (top at 0.16). Sweep 9: it was 0.48 and full size, its tip in the A */
const ARROW_Y = 0.575;
const ARROW_K = 0.62;

export interface WantSet {
  group: THREE.Group;
  line1: THREE.Group;
  line2: THREE.Group;
  arrow: THREE.Group;
  spot: THREE.SpotLight;
}

export function buildWant(font: BlockFont, parent: THREE.Group, R: Rounds, portrait = false): WantSet {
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
  arrow.add(cutSheet(pts.map((q) => q.multiplyScalar(ARROW_K)), 0.04, PAL.mustard, { seed: 605, ragAmp: 0.004 }));
  group.add(line1, line2, arrow);
  const G = R.city2.G;
  const T2 = G.nodes[R.T2];
  group.position.set(T2.x + TITLE_OFF.x + (portrait ? TITLE_LEFT_P : 0), TITLE_OFF.y, T2.z + TITLE_OFF.z);
  const spot = new THREE.SpotLight(0xfff0d8, TITLE_LIGHT, 0, 0.5, 0.55, 1.2);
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

/** drop + overshoot: 0 before t0 - DROP_T, lands at t0 (from = +1 drops from above, -1 rises from below) */
function drop(t: number, t0: number, from = 1) {
  const u = seg(t, t0 - DROP_T, t0);
  const y = (t < t0 ? DROP_H * (1 - u * u) : -0.08 * Math.exp(-(t - t0) * 9) * Math.sin((t - t0) * 30)) * from;
  return { y, vis: t > t0 - DROP_T, sq: t < t0 ? 1 : 1 - 0.08 * hit(t, t0, 0.1) };
}

export function poseWant(S: WantSet, T: V3Times, t: number, portrait: boolean, camWide: THREE.Vector3) {
  const w = T.w;
  const k = portrait ? 0.7 : 1;
  S.group.scale.setScalar(k);
  // the card faces the wide camera
  S.group.rotation.y = Math.atan2(camWide.x - S.group.position.x, camWide.z - S.group.position.z);
  const d1 = drop(t, w.succeed + LAG);
  S.line1.visible = d1.vis;
  S.line1.position.set(0, 0.62 + d1.y, 0);
  S.line1.scale.set(1, d1.sq, 1);
  // sweep 9: the arrow on "and", GET WANTING on "training" (it rose on "want", 0.14 s before the cut, and was on screen
  // 0.4 s: the chapter's key sentence must be read); "want" itself lands as a lift of the title's light
  const da = drop(t, w[ARROW_ON]);
  S.arrow.visible = da.vis;
  S.arrow.position.set(0, ARROW_Y + da.y, 0.02);
  // the answer rises from below (dropping, it would pass through the first line)
  const d2 = drop(t, w[ANSWER_ON] + LAG, -0.6);
  S.line2.visible = d2.vis;
  S.line2.position.set(0, -0.62 + d2.y, 0);
  S.line2.scale.set(1, d2.sq, 1);
  S.spot.intensity = TITLE_LIGHT * (0.9 + 0.25 * hit(t, w.want, 0.3));
  void smooth;
}

/** the wide camera of shot E: behind the pawn's start, looking down its route to the title */
export function wideCam(R: Rounds, portrait: boolean) {
  const G = R.city2.G;
  const S = G.nodes[R.S2];
  const T2 = G.nodes[R.T2];
  const pos = new THREE.Vector3(S.x, 0, S.z).add(portrait ? WIDE_OFF_P : WIDE_OFF);
  const look = new THREE.Vector3(T2.x * 0.75 + S.x * 0.25, portrait ? 1.0 : 1.05, T2.z * 0.8 + S.z * 0.2 - 0.6);
  return { pos, look };
}

/** the crane out ends this long after "succeed". (r3, mv-cam-d) 1.3 (was 0.9: the crane peaked at 42 / 68 px a
 *  frame, 16:9 / 9:16) */
const WANT_CRANE_END = 1.3;
/** (r3, mv-cam-d) the push in after the crane settles (fraction of the way to the aim), eased in and out. r2's 6 %
 *  was linear: it started on a corner as the crane stopped and ran into the cut (never at rest) */
const WANT_SETTLE_PUSH = 0.03;
/** camera: from behind the pawn (its map lit) up to the whole route and the title */
export function cameraWant(R: Rounds, T: V3Times, t: number, portrait: boolean) {
  const G = R.city2.G;
  const S = G.nodes[R.S2];
  const T2 = G.nodes[R.T2];
  // the crane out moves evenly on screen (geometric distance; r1 lerped it in a second: 80–140 px a frame)
  const u = smooth(seg(t, T.L[4] - 0.08, T.w.succeed + WANT_CRANE_END));
  const close = { pos: new THREE.Vector3(S.x - 0.8, 1.05, S.z + 1.85), look: new THREE.Vector3(S.x + 0.05, 0.4, S.z - 0.1) };
  const wide = wideCam(R, portrait);
  void T2;
  const { pos, look } = crane(close.pos, close.look, wide.pos, wide.look, u);
  // a slow push after it settles
  const p = smooth(seg(t, T.w.succeed + WANT_CRANE_END, T.L[5]));
  pos.lerp(look, WANT_SETTLE_PUSH * p);
  return { pos, look, fov: portrait ? 54 : 40 };
}
