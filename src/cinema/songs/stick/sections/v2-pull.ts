import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { v2aTimes } from './v2a-time.ts';
import { v2bTimes } from './v2b-time.ts';

/**
 * The pull-back across the match cut v2a G → v2b L: ONE move on one clock (sweep 7, eleventh pass). It starts in
 * v2a's last shot G (the smith holding up the card he can't explain) L_PULL_AFTER after "how", runs on through the
 * cut into v2b (just before "That's") and lands on the whole forge diorama, its rip glowing on "mind", L_MID_HOLD
 * before the cut on "more", on a smoothstep. v2a draws it at the forge's own scale (its forge sits at the origin);
 * v2b draws the same path around the diorama on the velvet (toW: × FORGE_SCALE + FORGE_AT). pullBack is unchanged
 * by a uniform scale and a shift, so the two sides of the cut are one picture.
 * It used to be G's own 6% push in (from "and" to the end of "told"), a cut back to the un-pushed framing, then a
 * 2.85 s pull-back from the cut: the picture jumped back and the move reversed across the cut (30.1 px/frame 9:16).
 * Edit map: ../EDIT.md (C · V2A + V2B, shots G and L).
 */

// ---------------------------------------------------------------- tweakables
/** round 4 (`&r4frame=0` shows the before), 9:16: the smith and THE MISSING RULE card both whole in the phone frame
 *  from G through the pull-back. The card stands beside and a little in front of him (`G_CARD_P`, its foot,
 *  forge-local; in 16:9 it stays at FORGE.card), G frames the two (`L_START.p`), and the pull-back lands on the whole
 *  set, hearth and card inside the frame (`L_MID.p`). It was: the card alone on a black wall, him out of frame, then
 *  the card cut by the left edge */
export const R4_FRAME = typeof location === 'undefined' || !/[?&](r4|r4frame)=0(&|$)/.test(location.search);
export const G_CARD_P = new THREE.Vector3(-1.82, 0, 0.9);
/** G's framing = the move's start (forge-local; 16:9 `l`, 9:16 `p`). v2a's CAM.G is this object */
export const L_START = {
  l: { pos: new THREE.Vector3(-1.75, 1.05, 2.55), tgt: new THREE.Vector3(-1.95, 0.78, -0.5), fov: 44 },
  p: R4_FRAME ? { pos: new THREE.Vector3(-1.33, 1.25, 4.25), tgt: new THREE.Vector3(-1.33, 0.95, 0), fov: 60 } : { pos: new THREE.Vector3(-2.3, 1.05, 2.6), tgt: new THREE.Vector3(-2.35, 0.8, -0.6), fov: 60 },
};
/** L, through "mind": the whole forge diorama with its rip glowing above it (forge-local) */
export const L_MID = {
  l: { pos: new THREE.Vector3(0.6, 2.2, 6.2), tgt: new THREE.Vector3(0.1, 1.15, -0.6), fov: 42 },
  p: R4_FRAME ? { pos: new THREE.Vector3(0.3, 2.5, 10.0), tgt: new THREE.Vector3(0.27, 1.35, -0.6), fov: 58 } : { pos: new THREE.Vector3(0.2, 2.4, 8.4), tgt: new THREE.Vector3(0.0, 1.35, -0.6), fov: 58 },
};
/** the move starts this long after v2a's "how" (G holds still before it) */
export const L_PULL_AFTER = 0;
/** it lands on L_MID this long before the cut to the wide */
export const L_MID_HOLD = 0.15;
/** the cut to the wide of the whole line of boards, this long before "more" */
export const L_WIDE_LEAD = 0.1;

// ---------------------------------------------------------------- the move
/** a pull-back from (posA looking at tgtA) to (posB looking at tgtB) at u: the distance grows geometrically and the
 *  aim moves in step with it, the direction turns evenly, so the picture shrinks and slides at an even rate */
export function pullBack(posA: THREE.Vector3, tgtA: THREE.Vector3, posB: THREE.Vector3, tgtB: THREE.Vector3, u: number) {
  const oA = posA.clone().sub(tgtA);
  const oB = posB.clone().sub(tgtB);
  const dA = oA.length();
  const dB = oB.length();
  const d = dA * Math.pow(dB / dA, u);
  const g = Math.abs(dB - dA) < 1e-6 ? u : (d - dA) / (dB - dA);
  const tgt = tgtA.clone().lerp(tgtB, g);
  const pos = tgt.clone().addScaledVector(oA.normalize().lerp(oB.normalize(), u).normalize(), d);
  return { pos, tgt };
}

export interface PullClock {
  from: number;
  to: number;
}
/** the move's clock, from both sections' aligned words */
export function pullClock(ctx: SectionCtx): PullClock {
  return { from: v2aTimes(ctx).how + L_PULL_AFTER, to: v2bTimes(ctx).more - L_WIDE_LEAD - L_MID_HOLD };
}
/** the camera at t, forge-local */
export function forgePull(k: 'l' | 'p', c: PullClock, t: number) {
  const u = smooth(seg(t, c.from, c.to));
  const a = L_START[k];
  const b = L_MID[k];
  const { pos, tgt } = pullBack(a.pos, a.tgt, b.pos, b.tgt, u);
  return { pos, tgt, fov: lerp(a.fov, b.fov, u) };
}
