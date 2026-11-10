import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { restPose } from '../../../heroes/ay-hand.ts';
import { PcRealHand, pcFrames as boneFrames, PC_ANATOMY as ANATOMY, boneOf, clonePose, operatorCuff, ArmRig, type HandPose } from '../../../heroes/pc-hand.ts';
import type { Sphere } from '../../../kit/contact.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mkCanvas, mkTexture, drawPlate, h2 } from './e-art.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { PC } from '../palette.ts';

/**
 * THE OPERATOR'S HAND (builder E, v3 S7: "don't pull the brake rods out. Shut it down."). The real hand
 * (heroes/hand-real.ts, sweep 8: skinned as one surface, posed per sub-frame from bone frames), a white shirt cuff under a
 * dark work-jacket sleeve that follows the forearm bone (so the wrist can bend), in metres (A's room). It hovers
 * over the brake-rod levers without taking one, then hooks the OFF lever and pulls it.
 *
 *   const hand = await PcHand.create(cin);  ctx.group.add(hand.group)
 *   hand.pose(P, M, arm?)      P = a HandPose (POSES.* or mixPose), M = the wrist's world matrix (hand frame: fingers
 *                              +x, back of the hand +y, thumb −z; a right hand); arm = the forearm's WORLD direction
 *                              from the wrist toward the elbow (default: straight back along −x)
 *   hand.fill(pos, colour, intensity)   the hand's own soft fill light (world position; 0 = off)
 *   hand.hide()
 *   hand.spheres() → Sphere[]  collision spheres (world, a hair inside the skin) for kit/contact's probe
 *   POSES, mixPose(a, b, k); offPlate(text, sub) → the OFF switch's engraved legend plate (desk frame)
 */

/** the skin's albedo (natural, a little cool: the room's only light is the amber emergency lamps) */
const SKIN = 0xc2a291;

export const POSES: Record<'open' | 'hover' | 'hook' | 'relaxed', HandPose> = (() => {
  const open = restPose();
  open.fingers.forEach((f, i) => {
    f.flex = [0.12 + 0.04 * i, 0.18 + 0.04 * i, 0.08];
  });
  // the thumb in beside the index, as a relaxed open hand holds it (sweep 9, the critic: swing 0.2 stood it out at a right
  // angle, a hitchhiker's thumb)
  open.thumb = { flex0: 0.26, swing: -0.32, roll: -0.38, flex: [0.2, 0.15] };
  const hover = clonePose(open);
  hover.fingers.forEach((f, i) => {
    f.flex = [0.45 + 0.05 * i, 0.75 + 0.05 * i, 0.4];
  });
  hover.thumb = { flex0: 0.36, swing: -0.18, roll: -0.42, flex: [0.28, 0.24] };
  const hook = clonePose(open);
  hook.fingers.forEach((f, i) => {
    f.flex = [0.55 + 0.04 * i, 1.35, 0.85];
    f.yaw *= 0.5;
  });
  // the thumb lies in beside the index, clear of the handle's end (sweep 9's wider hand: swing 0.1 put its tip into it)
  hook.thumb = { flex0: 0.42, swing: -0.3, roll: -0.45, flex: [0.3, 0.35] };
  const relaxed = clonePose(open);
  relaxed.fingers.forEach((f, i) => {
    f.flex = [0.3 + 0.06 * i, 0.5 + 0.06 * i, 0.25];
  });
  return { open, hover, hook, relaxed };
})();

export function mixPose(a: HandPose, b: HandPose, k: number): HandPose {
  const P = clonePose(a);
  P.fingers.forEach((f, i) => {
    f.yaw = a.fingers[i].yaw + (b.fingers[i].yaw - a.fingers[i].yaw) * k;
    f.roll = a.fingers[i].roll + (b.fingers[i].roll - a.fingers[i].roll) * k;
    f.flex = f.flex.map((x, j) => x + (b.fingers[i].flex[j] - x) * k) as [number, number, number];
  });
  const ta = a.thumb, tb = b.thumb;
  P.thumb = { flex0: ta.flex0 + (tb.flex0 - ta.flex0) * k, swing: ta.swing + (tb.swing - ta.swing) * k, roll: ta.roll + (tb.roll - ta.roll) * k, flex: [ta.flex[0] + (tb.flex[0] - ta.flex[0]) * k, ta.flex[1] + (tb.flex[1] - ta.flex[1]) * k] };
  return P;
}

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];

/** the operator's costume (one man all film: v1's steer, the e-stop, v3's levers): a white shirt cuff, then the dark work
 *  jacket over it, widening toward the elbow, on the forearm bone (x toward the elbow, y the back of the arm, z across) */
export function operatorSleeve(forearm: THREE.Object3D, env: THREE.Texture | null | undefined) {
  return operatorCuff(forearm, env);
}

export class PcHand {
  readonly real: PcRealHand;
  readonly group = new THREE.Group();
  readonly root: THREE.Group;
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  private frames: THREE.Matrix4[] = boneFrames(POSES.open);

  /** the cuff and jacket sleeve, riding the forearm bone (its +x runs from the wrist toward the elbow) */
  readonly sleeve = new THREE.Group();
  readonly light = new THREE.PointLight(0xffffff, 0, 2.2, 2);
  /** the elbow and upper arm (pc-hand ArmRig): set `arm.shoulder` (world, from the elbow) per shot; null = a straight sleeve */
  readonly arm: ArmRig;

  private constructor(cin: Cinema) {
    // a natural skin albedo (not the warm studio default): under the amber emergency lamps it stays skin, not orange
    this.real = new PcRealHand({ skin: SKIN, veins: 0.55, env: 0.05 }, cin.envMap);
    this.mat = this.real.mat;
    this.mesh = this.real.mesh;
    this.bones = this.real.bones;
    this.root = this.real.group;
    this.group.add(this.root, this.light);
    this.root.matrixAutoUpdate = false;
    this.arm = new ArmRig(operatorSleeve(this.bones[0], cin.envMap), cin.envMap);
    this.group.add(this.arm.group);
    this.group.visible = false;
  }

  static async create(cin: Cinema) {
    return new PcHand(cin);
  }

  hide() {
    this.group.visible = false;
    this.light.intensity = 0;
  }

  /** the hand's own soft fill (world position): the skin reads as skin, not as the amber emergency light's colour */
  fill(pos: THREE.Vector3, colour: THREE.ColorRepresentation, intensity: number) {
    this.light.position.copy(pos);
    this.light.color.set(colour);
    this.light.intensity = intensity;
  }

  pose(P: HandPose, M: THREE.Matrix4, arm?: THREE.Vector3) {
    this.group.visible = true;
    this.root.matrix.copy(M);
    this.root.matrixWorldNeedsUpdate = true;
    if (arm) {
      // the forearm's world direction → the hand frame (the wrist bends; the skin follows the forearm bone)
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(M)).invert();
      const a = arm.clone().normalize().applyQuaternion(q);
      P = { ...P, armDir: [a.x, a.y, a.z] };
    }
    this.frames = boneFrames(P);
    this.real.setPose(P);
    this.root.updateMatrixWorld(true);
    this.arm.update(this.bones[0].matrixWorld);
  }

  /** a point in the hand frame (metres) → world, for the current pose */
  toWorld(p: THREE.Vector3) {
    return p.clone().applyMatrix4(this.root.matrixWorld);
  }

  /** the fingertip pad of digit d (0 index … 4 thumb), hand frame */
  tipLocal(d: number) {
    const D = ANATOMY.digits[d];
    const f = this.frames[boneOf(d, 2)];
    return new THREE.Vector3(D.len[2] - D.r[3], -D.r[3] * 0.4, 0).applyMatrix4(f);
  }

  /** collision spheres along every digit segment and over the palm (world), a hair inside the skin */
  spheres(): Sphere[] {
    const out: Sphere[] = [];
    if (!this.group.visible) return out;
    const M = this.root.matrixWorld;
    for (let d = 0; d < 5; d++) {
      const D = ANATOMY.digits[d];
      for (let k = 0; k < 3; k++) {
        const f = this.frames[boneOf(d, k)];
        for (let j = 0; j < 3; j++) {
          const u = (j + 0.5) / 3;
          const p = new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(f).applyMatrix4(M);
          const r = (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85;
          out.push({ c: p, r, part: `${DIGITS[d]}.${k}` });
        }
      }
    }
    for (const [x, z] of [
      [0.03, -0.02],
      [0.03, 0.015],
      [0.06, -0.02],
      [0.06, 0.015],
    ]) {
      const p = new THREE.Vector3(x, -0.002, z).applyMatrix4(this.frames[1]).applyMatrix4(M);
      out.push({ c: p, r: 0.016, part: 'palm' });
    }
    return out;
  }
}

// ---------------------------------------------------------------- A's OFF lever, rebuilt from its documented geometry
/** A's OFF switch (heroes/pc-room.ts buildDesk): on the desk at (x = curses, s = 0.5); the lever pivots 3 cm up its base
 *  about the desk's x axis, (−0.5 + off) × 1.2 rad; the handle is a 6 × 3 × 3 cm block centred 14 cm up the lever */
export const OFF_LEVER = { pivotUp: 0.03, swing: 1.2, handle: { y: 0.14, w: 0.06, h: 0.03, d: 0.03 } };

/** the desk's frame at a desk point: +x right, +y the desk normal, +z down the slope (toward the operator) */
export function deskBasis(n: THREE.Vector3) {
  const x = new THREE.Vector3(1, 0, 0);
  const z = new THREE.Vector3().crossVectors(x, n).normalize();
  return new THREE.Matrix4().makeBasis(x, n.clone().normalize(), z);
}

/** the OFF lever's world matrix for a throw `off` (0 up/on … 1 down/OFF) */
export function leverMatrix(deskPt: THREE.Vector3, n: THREE.Vector3, off: number) {
  const B = deskBasis(n);
  const M = new THREE.Matrix4().makeTranslation(deskPt.x, deskPt.y, deskPt.z).multiply(B);
  M.multiply(new THREE.Matrix4().makeTranslation(0, OFF_LEVER.pivotUp, 0));
  M.multiply(new THREE.Matrix4().makeRotationX((-0.5 + Math.min(1, Math.max(0, off))) * OFF_LEVER.swing));
  return M;
}

/** the hand's orientation in the lever's frame for the hook: fingers toward the panel (−z), back of the hand up the
 *  lever (+y), so the palm sits on the handle's top and the fingers curl down behind it */
export const HOOK_BASIS = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));

/**
 * Where the wrist goes (lever frame) so the hook pose rests on the handle: the middle finger's first bone lies on
 * the handle's top face and its middle bone presses the handle's back face (the side toward the panel), `gap` m
 * off each (0 = touching), the middle finger centred across the handle.
 */
export function hookRoot(P: HandPose, gap = 0.0008) {
  const F = boneFrames(P);
  const D = ANATOMY.digits[1];
  const R = HOOK_BASIS;
  const toLever = (b: number, x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(F[b]).applyMatrix4(R);
  // the palm-side surface points (hand frame → lever frame orientation, before translation)
  const prox = toLever(boneOf(1, 0), D.len[0] * 0.55, -D.r[1] * 0.95);
  const mid = toLever(boneOf(1, 1), D.len[1] * 0.5, -D.r[2] * 0.95);
  const H = OFF_LEVER.handle;
  const top = H.y + H.h / 2, back = -H.d / 2;
  // translation t: prox.y + t.y = top + gap; mid.z + t.z = back − gap; middle finger's lateral (x) at 0
  const lat = toLever(boneOf(1, 0), D.len[0] * 0.5, 0).x;
  return new THREE.Vector3(-lat, top + gap - prox.y, back - gap - mid.z);
}

// ---------------------------------------------------------------- seating every gripping finger on the OFF handle
const _rot = (axis: THREE.Vector3, a: number) => new THREE.Matrix4().makeRotationAxis(axis, a);
const AXX = new THREE.Vector3(1, 0, 0), AXY = new THREE.Vector3(0, 1, 0), AXZ = new THREE.Vector3(0, 0, 1);

/** digit d's three bone frames for a yaw/roll and three flexes (as ay-hand's boneFrames does, for one finger) */
function fingerFrames(d: number, yaw: number, roll: number, flex: [number, number, number]) {
  const D = ANATOMY.digits[d];
  const out: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4().makeTranslation(...D.base).multiply(_rot(AXY, yaw)).multiply(_rot(AXX, roll));
  for (let k = 0; k < 3; k++) {
    if (k > 0) m.multiply(new THREE.Matrix4().makeTranslation(D.len[k - 1], 0, 0));
    m.multiply(_rot(AXZ, -flex[k]));
    out.push(m.clone());
  }
  return out;
}

/** the collision spheres of digit d (hand frame), as PcHand.spheres() makes them */
function fingerSpheres(d: number, F: THREE.Matrix4[]) {
  const D = ANATOMY.digits[d];
  const out: { c: THREE.Vector3; r: number }[] = [];
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 3; j++) {
      const u = (j + 0.5) / 3;
      out.push({ c: new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(F[k]), r: (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85 });
    }
  return out;
}

/** signed distance to the OFF handle in the lever frame (negative inside) */
function sdHandle(p: THREE.Vector3) {
  const H = OFF_LEVER.handle;
  const qx = Math.abs(p.x) - H.w / 2, qy = Math.abs(p.y - H.y) - H.h / 2, qz = Math.abs(p.z) - H.d / 2;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

/** the thumb's three bone frames alone (pc-hand pcFrames' thumb chain, hand frame): a thumb search without the fingers */
function thumbFrames(T: HandPose['thumb']) {
  const D = ANATOMY.digits[4];
  const x = new THREE.Vector3(...ANATOMY.thumbDir).normalize();
  const y = new THREE.Vector3(...ANATOMY.thumbUp);
  y.addScaledVector(x, -y.dot(x)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  const out: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4().makeTranslation(...D.base).multiply(new THREE.Matrix4().makeBasis(x, y, z));
  m.multiply(_rot(AXY, T.swing)).multiply(_rot(AXX, T.roll)).multiply(_rot(AXZ, -T.flex0));
  out.push(m.clone());
  m.multiply(new THREE.Matrix4().makeTranslation(D.len[0], 0, 0));
  if (T.twist) m.multiply(_rot(AXX, T.twist));
  m.multiply(_rot(AXZ, -T.flex[0]));
  out.push(m.clone());
  m.multiply(new THREE.Matrix4().makeTranslation(D.len[1], 0, 0)).multiply(_rot(AXZ, -T.flex[1]));
  out.push(m.clone());
  return out;
}

/** the OFF hook's thumb (S7b): `rest` = it wraps the handle's near face from below, resting this far off it (m, its
 *  collision spheres' clearance; they sit a hair inside the skin), as close to the base pose as that allows; `reach` =
 *  on the way in it is held open at least this far clear of where the handle passes (solveReach); `close` = as the grip
 *  closes from the reach to the rest, the thumb stays at least this far off the handle all the way */
export const HOOK_THUMB = { rest: [0.0008, 0.0012] as [number, number], reach: 0.004, close: 0.0008 };

/**
 * The hook, solved so every gripping finger sits on the handle (contact QA, 2026-10-04: hookRoot alone seats only
 * the middle finger; the index and ring fingers ended up inside the handle). The wrist offset comes from hookRoot;
 * then the index, middle and ring fingers each get the curl (knuckle and middle-joint flex, the end joint following)
 * closest to the base pose that touches the handle without passing in (≤ PEN); if one can't, the wrist rises 1 mm and
 * they try again. The little finger touches if it can; past the handle's end (sweep 9's 8.2 cm hand on the 6 cm
 * handle: it hangs 1 cm beyond the end, as a real man's does on a short grip) it takes the curl closest to the base
 * that clears it. The palm must stay clear. Then the thumb, once: the swing, roll and flexes closest to the base that
 * bring it to rest against the handle's near face without passing in (HOOK_THUMB.rest; sweep 9: the old solver never seated
 * the wider hand's little finger, lifted the wrist 24 mm and kept the base thumb, 21 mm into the handle). Pure; run once
 * at setup (about 1 s).
 */
export function solveHook(base: HandPose, gap = 0.0008) {
  const PEN = 0.0004;
  const root = hookRoot(base, gap);
  const P = clonePose(base);
  const toLever = (c: THREE.Vector3) => c.clone().applyMatrix4(HOOK_BASIS).add(root);
  for (let lift = 0; lift < 24; lift++) {
    let ok = true;
    for (let d = 0; d < 4 && ok; d++) {
      const f0 = base.fingers[d];
      let best: [number, number, number] | null = null;
      let bestScore = Infinity;
      let free: [number, number, number] | null = null;
      let freeScore = Infinity;
      for (let m = 0; m <= 1.4; m += 0.035)
        for (let p = 0.1; p <= 1.9; p += 0.035) {
          const flex: [number, number, number] = [m, p, Math.min(1.35, p * 0.63)];
          const S = fingerSpheres(d, fingerFrames(d, f0.yaw, f0.roll, flex));
          let pen = 0, near = Infinity;
          for (const s of S) {
            const g = sdHandle(toLever(s.c)) - s.r;
            pen = Math.max(pen, -g);
            near = Math.min(near, g);
          }
          if (pen > PEN) continue;
          // touching (a hair off), close to the base curl, and wrapped (the middle bone down the back)
          const dev = 0.002 * (Math.abs(m - f0.flex[0]) + Math.abs(p - f0.flex[1]));
          const score = Math.abs(near - 0.0002) + dev;
          if (score < bestScore) {
            bestScore = score;
            best = flex;
          }
          if (near >= 0.0015 && dev < freeScore) {
            freeScore = dev;
            free = flex;
          }
        }
      if (best && bestScore <= 0.004) P.fingers[d].flex = best;
      else if (d === 3 && free) P.fingers[d].flex = free;
      else ok = false;
    }
    // the palm must not touch
    if (ok) {
      const F = boneFrames(P);
      for (const [x, z] of [
        [0.03, -0.02],
        [0.03, 0.015],
        [0.06, -0.02],
        [0.06, 0.015],
      ]) {
        const c = new THREE.Vector3(x, -0.002, z).applyMatrix4(F[1]);
        if (sdHandle(toLever(c)) - 0.016 < 0.0005) ok = false;
      }
    }
    if (ok) break;
    root.y += 0.001;
  }
  P.thumb = searchThumb(base.thumb, (c) => sdHandle(toLever(c)), HOOK_THUMB.rest[0], HOOK_THUMB.rest[1]);
  return { pose: P, root };
}

/**
 * A thumb search (hand frame; `sd` = the signed distance to the obstacle of a hand-frame point): the flex, swing and roll
 * closest to `t0` whose collision spheres stay at least `lo` off the obstacle, preferring at most `hi` off (resting
 * against it; Infinity = anywhere clear). With `path`, the straight joint blend from the answer to `path.to` must also
 * stay `path.clear` off `path.sd` (the thumb's close onto the handle must not cut its corner). A coarse grid, then a fine
 * one round the best.
 */
const THUMB_PATH_STEPS = 8;
function searchThumb(t0: HandPose['thumb'], sd: (c: THREE.Vector3) => number, lo: number, hi: number, path?: { to: HandPose['thumb']; sd: (c: THREE.Vector3) => number; clear: number }) {
  const D = ANATOMY.digits[4];
  let best = t0, bestScore = Infinity;
  const nearOf = (T: HandPose['thumb'], f: (c: THREE.Vector3) => number) => {
    const G = thumbFrames(T);
    let near = Infinity;
    for (let k = 0; k < 3; k++)
      for (let j = 0; j < 3; j++) {
        const u = (j + 0.5) / 3;
        const c = new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(G[k]);
        near = Math.min(near, f(c) - (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85);
      }
    return near;
  };
  const tryThumb = (f0: number, sw: number, ro: number, fl: number) => {
    const T = { flex0: f0, swing: sw, roll: ro, flex: [fl, fl * 0.8] as [number, number] };
    const near = nearOf(T, sd);
    if (near < lo) return;
    const score = Math.max(0, near - hi) + 0.002 * (Math.abs(f0 - t0.flex0) + Math.abs(sw - t0.swing) + Math.abs(ro - t0.roll) + Math.abs(fl - t0.flex[0]));
    if (score >= bestScore) return;
    // the way from here to `path.to` (the joints eased straight across, as mixPose does) must stay clear too
    if (path)
      for (let s = 1; s < THUMB_PATH_STEPS; s++) {
        const k = s / THUMB_PATH_STEPS, B = path.to;
        const M = { flex0: f0 + (B.flex0 - f0) * k, swing: sw + (B.swing - sw) * k, roll: ro + (B.roll - ro) * k, flex: [fl + (B.flex[0] - fl) * k, fl * 0.8 + (B.flex[1] - fl * 0.8) * k] as [number, number] };
        if (nearOf(M, path.sd) < path.clear) return;
      }
    bestScore = score;
    best = T;
  };
  for (let f0 = 0; f0 <= 1.2; f0 += 0.1)
    for (let sw = -0.6; sw <= 0.9; sw += 0.1)
      for (let ro = -1.0; ro <= 0.4; ro += 0.2) for (let fl = 0; fl <= 1.2; fl += 0.1) tryThumb(f0, sw, ro, fl);
  const c = best;
  for (let f0 = c.flex0 - 0.1; f0 <= c.flex0 + 0.1001; f0 += 0.025)
    for (let sw = c.swing - 0.1; sw <= c.swing + 0.1001; sw += 0.025)
      for (let ro = c.roll - 0.2; ro <= c.roll + 0.2001; ro += 0.05)
        for (let fl = Math.max(0, c.flex[0] - 0.1); fl <= c.flex[0] + 0.1001; fl += 0.025) tryThumb(f0, sw, ro, fl);
  return best;
}

/**
 * The OFF hand's reach (S7b): the open pose with its thumb opened clear of everything the handle sweeps past it on
 * the way in (lever frame, the wrist at the seat `root`): the hand slides in from the operator's side (+z) between
 * the seat's height and `above` m over it, then comes down `above` onto it, so the thumb must stay in front of the
 * handle's near face or under its swept bottom, HOOK_THUMB.reach m clear. Then the grip closes it onto the handle
 * (`hook`'s thumb): the reach is chosen so that close never cuts the handle's corner (HOOK_THUMB.close).
 */
export function solveReach(open: HandPose, root: THREE.Vector3, above: number, hook: HandPose) {
  const H = OFF_LEVER.handle;
  const y0 = H.y - H.h / 2 - above, y1 = H.y + H.h / 2, z0 = -H.d / 2 - 0.6, z1 = H.d / 2;
  const cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  const sdSwept = (p: THREE.Vector3) => {
    const qx = Math.abs(p.x) - H.w / 2, qy = Math.abs(p.y - cy) - (y1 - y0) / 2, qz = Math.abs(p.z - cz) - (z1 - z0) / 2;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
  };
  const P = clonePose(open);
  const toLever = (c: THREE.Vector3) => c.clone().applyMatrix4(HOOK_BASIS).add(root);
  P.thumb = searchThumb(open.thumb, (c) => sdSwept(toLever(c)), HOOK_THUMB.reach, Infinity, { to: hook.thumb, sd: (c) => sdHandle(toLever(c)), clear: HOOK_THUMB.close });
  return P;
}

// ---------------------------------------------------------------- the brake-rod lever's knob grip (S7a)
/** A's brake-rod lever (heroes/pc-room.ts buildDesk): in its pivot's frame (+y up the lever, +z toward the operator)
 *  a 1.6 cm bakelite ball centred 11.5 cm up, on a chrome stem 5-6 mm thick */
export const ROD_KNOB = { r: 0.016, y: 0.115, stem: 0.006 };

/** the hand's orientation in the lever's frame for the knob grip: as the hook (fingers toward the panel, back of the
 *  hand up the lever), turned `yaw` about the lever (+ = fingers toward the left: the operator reaches in from the right) */
export function knobBasis(yaw: number) {
  return new THREE.Matrix4().makeRotationY(yaw).multiply(HOOK_BASIS);
}

/** signed distance to the knob and its stem in the lever frame (negative inside) */
function sdKnob(p: THREE.Vector3) {
  const K = ROD_KNOB;
  const ball = Math.hypot(p.x, p.y - K.y, p.z) - K.r;
  const sy = Math.min(K.y, Math.max(0, p.y));
  const stem = Math.hypot(p.x, p.y - sy, p.z) - K.stem;
  return Math.min(ball, stem);
}

/**
 * The knob grip (sweep 7: the hand lay over the knob gripping nothing): the hook over a ball. The middle finger's
 * first bone lies over the ball's top and its middle bone down the ball's far side (the panel's), `gap` m off; then
 * the index and middle fingers each get the curl closest to the base pose that touches the ball without passing in
 * (≤ PEN), the ring and little fingers the curl closest to it that clears the ball and the stem (they fold under,
 * past its side), and the thumb tucks in as close under the ball by the stem as it reaches without touching (solved
 * at setup: index on the ball's left, middle and ring behind it, 0.2 mm; the thumb 5 mm off). If the index or middle
 * can't touch, the wrist rises 1 mm and tries again; the palm must stay clear. Pure; run once at setup. Returns the
 * pose and the wrist's offset in the lever frame (with `knobBasis(yaw)`).
 */
export function solveKnob(base: HandPose, yaw: number, gap = 0.0008) {
  const PEN = 0.0004;
  const K = ROD_KNOB;
  const B = knobBasis(yaw);
  const F0 = boneFrames(base);
  const D1 = ANATOMY.digits[1];
  const at = (b: number, x: number, y: number) => new THREE.Vector3(x, y, 0).applyMatrix4(F0[b]).applyMatrix4(B);
  const prox = at(boneOf(1, 0), D1.len[0] * 0.75, -D1.r[1] * 0.95);
  const mid = at(boneOf(1, 1), D1.len[1] * 0.5, -D1.r[2] * 0.95);
  const lat = at(boneOf(1, 0), D1.len[0] * 0.5, 0);
  // the middle finger centred over the ball, its first bone on the top, its middle bone on the far side
  const root = new THREE.Vector3(-lat.x, K.y + K.r + gap - prox.y, -K.r * 0.55 - gap - mid.z);
  const P = clonePose(base);
  const toLever = (c: THREE.Vector3) => c.clone().applyMatrix4(B).add(root);
  const sphereSd = (S: { c: THREE.Vector3; r: number }[]) => {
    let pen = 0, near = Infinity;
    for (const sp of S) {
      const g = sdKnob(toLever(sp.c)) - sp.r;
      pen = Math.max(pen, -g);
      near = Math.min(near, g);
    }
    return { pen, near };
  };
  for (let lift = 0; lift < 30; lift++) {
    let ok = true;
    for (let d = 0; d < 4 && ok; d++) {
      const f0 = base.fingers[d];
      const touch = d < 2;
      let best: [number, number, number] | null = null;
      let bestScore = Infinity;
      for (let m = 0; m <= 1.4; m += 0.035)
        for (let q = 0.1; q <= 1.9; q += 0.035) {
          const flex: [number, number, number] = [m, q, Math.min(1.35, q * 0.63)];
          const { pen, near } = sphereSd(fingerSpheres(d, fingerFrames(d, f0.yaw, f0.roll, flex)));
          if (pen > PEN || (!touch && near < 0.0015)) continue;
          const score = (touch ? Math.abs(near - 0.0002) : 0) + 0.002 * (Math.abs(m - f0.flex[0]) + Math.abs(q - f0.flex[1]));
          if (score < bestScore) {
            bestScore = score;
            best = flex;
          }
        }
      if (!best || (touch && bestScore > 0.004)) ok = false;
      else P.fingers[d].flex = best;
    }
    if (ok) {
      // the palm clear of the ball
      const F = boneFrames(P);
      for (const [x, z] of [
        [0.03, -0.02],
        [0.03, 0.015],
        [0.06, -0.02],
        [0.06, 0.015],
      ]) {
        const c = new THREE.Vector3(x, -0.002, z).applyMatrix4(F[1]);
        if (sdKnob(toLever(c)) - 0.016 < 0.0005) ok = false;
      }
    }
    if (ok) break;
    root.y += 0.001;
  }
  // the thumb: the flex, swing and roll closest to the base that bring it nearest the ball and stem without passing in
  {
    const t0 = base.thumb;
    let best = t0, bestScore = Infinity;
    for (let f0 = 0; f0 <= 1.2; f0 += 0.05)
      for (let sw = -0.4; sw <= 0.9; sw += 0.05)
        for (let ro = -1.0; ro <= 0.4; ro += 0.2)
          for (let fl = 0; fl <= 1.2; fl += 0.1) {
          const T = { flex0: f0, swing: sw, roll: ro, flex: [fl, fl * 0.8] as [number, number] };
          const Q = clonePose(P);
          Q.thumb = T;
          const F = boneFrames(Q);
          const D = ANATOMY.digits[4];
          let pen = 0, near = Infinity;
          for (let k = 0; k < 3; k++)
            for (let j = 0; j < 3; j++) {
              const u = (j + 0.5) / 3;
              const c = new THREE.Vector3(D.len[k] * u, 0, 0).applyMatrix4(F[boneOf(4, k)]);
              const g = sdKnob(toLever(c)) - (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85;
              pen = Math.max(pen, -g);
              near = Math.min(near, g);
            }
          if (pen > PEN) continue;
          const score = Math.max(0, near - 0.0008) + 0.002 * (Math.abs(f0 - t0.flex0) + Math.abs(sw - t0.swing) + Math.abs(ro - t0.roll) + Math.abs(fl - t0.flex[0]));
          if (score < bestScore) {
            bestScore = score;
            best = T;
          }
        }
    P.thumb = best;
  }
  return { pose: P, root };
}

// ---------------------------------------------------------------- the OFF switch's legend plate (S7b)
/** the escutcheon in front of the OFF lever (m): it lies on the desk over A's small OFF plate, big enough to read in
 *  the hand shot; s = where its centre sits down the desk's slope (0 at the face, 1 at the front edge) */
export const OFF_PLATE = { w: 0.24, h: 0.11, s: 0.83, lift: 0.0048 };

/**
 * An engraved Bakelite escutcheon: a small engraved line naming what the switch powers (`sub`), the big `word`
 * (SHARED.room.off), and a chevron showing the throw (toward the operator). Lies in the DESK frame (deskBasis): put it
 * at room.deskPoint(x, OFF_PLATE.s, OFF_PLATE.lift) with the desk's basis; its text reads up the slope.
 */
export function offPlate(word: string, sub: string) {
  const ppm = 5000;
  const W = Math.round(OFF_PLATE.w * ppm), H = Math.round(OFF_PLATE.h * ppm);
  const [cv, c] = mkCanvas(W, H);
  // the plate itself: lamination, bevel and screws (drawPlate with no words), then the engraved words
  drawPlate(c, ' ', 0, 0, W, H, { id: 'pc/v3/off-plate-bg', screws: false });
  const screw = (x: number, y: number) => {
    const r = H * 0.045;
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#d8d8d2');
    g.addColorStop(1, '#55534e');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a2926';
    c.lineWidth = r * 0.28;
    const a = h2(x, y) * Math.PI;
    c.beginPath();
    c.moveTo(x - Math.cos(a) * r * 0.8, y - Math.sin(a) * r * 0.8);
    c.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    c.stroke();
  };
  for (const [x, y] of [[H * 0.1, H * 0.1], [W - H * 0.1, H * 0.1], [H * 0.1, H * 0.9], [W - H * 0.1, H * 0.9]]) screw(x, y);
  // engraved: the cut's shadow up-left inside the groove, then the white core
  const engrave = (text: string, box: { x: number; y: number; w: number; h: number }, id: string, maxSize: number, tracking: number) => {
    const fr = fitText(c, text, box, { id, family: 'Big Shoulders Display', weight: 800, maxSize, minSize: 8, upper: true, tracking, align: 'center', valign: 'middle', maxLines: 1, padding: box.h * 0.08 });
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.85)';
    c.translate(-fr.size * 0.02, -fr.size * 0.02);
    drawFitted(c, fr);
    c.restore();
    c.fillStyle = PC.label;
    drawFitted(c, fr);
  };
  engrave(sub, { x: W * 0.12, y: H * 0.06, w: W * 0.76, h: H * 0.27 }, 'pc/v3/off-plate-sub', H * 0.19, 0.14);
  c.fillStyle = 'rgba(236,232,220,0.5)';
  c.fillRect(W * 0.12, H * 0.345, W * 0.76, Math.max(2, H * 0.008));
  engrave(word, { x: W * 0.16, y: H * 0.37, w: W * 0.5, h: H * 0.58 }, 'pc/v3/off-plate-word', H * 0.48, 0.1);
  // the chevron: pull toward you (the plate's bottom edge faces the operator)
  const cx = W * 0.79, cy = H * 0.66, a = H * 0.13;
  c.fillStyle = 'rgba(0,0,0,0.85)';
  const chev = (dx: number, dy: number) => {
    c.beginPath();
    c.moveTo(cx - a + dx, cy - a * 0.55 + dy);
    c.lineTo(cx + dx, cy + a * 0.55 + dy);
    c.lineTo(cx + a + dx, cy - a * 0.55 + dy);
    c.lineTo(cx + a * 0.72 + dx, cy - a * 0.8 + dy);
    c.lineTo(cx + dx, cy + a * 0.05 + dy);
    c.lineTo(cx - a * 0.72 + dx, cy - a * 0.8 + dy);
    c.closePath();
    c.fill();
  };
  chev(-H * 0.006, -H * 0.006);
  c.fillStyle = PC.label;
  chev(0, 0);
  const tex = mkTexture(cv);
  const face = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.5 });
  const edge = new THREE.MeshPhysicalMaterial({ color: 0x15120f, roughness: 0.4, clearcoat: 0.4 });
  const m = new THREE.Mesh(new RoundedBoxGeometry(OFF_PLATE.w, OFF_PLATE.h, 0.004, 2, 0.0015), [edge, edge, edge, edge, face, edge]);
  // the box's +z face (the canvas) up along the desk normal, its +y (the text's up) up the slope
  m.rotation.x = -Math.PI / 2;
  const g = new THREE.Group();
  g.add(m);
  return g;
}
