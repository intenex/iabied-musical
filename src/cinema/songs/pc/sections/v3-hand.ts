import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { NBONES, boneFrames, boneOf, buildHandGeometry, clonePose, handField, restPose, skinMaterial, ANATOMY, type HandPose } from '../../../heroes/ay-hand.ts';
import type { Sphere } from '../../../kit/contact.ts';

/**
 * THE OPERATOR'S HAND (builder E, v3 S7: "don't pull the brake rods out. Shut it down."). No. 02's anatomical
 * hand (heroes/ay-hand.ts: meshed once, skinned, posed per sub-frame from bone frames) in a white shirt cuff, in
 * metres (A's room). It hovers over the brake-rod levers without taking one, then hooks the OFF lever and pulls it.
 *
 *   const hand = await PcHand.create(cin);  ctx.group.add(hand.group)
 *   hand.pose(P, M)            P = a HandPose (POSES.* or mixPose), M = the wrist's world matrix (hand frame: fingers
 *                              +x, back of the hand +y, thumb −z; a right hand)
 *   hand.hide()
 *   hand.spheres() → Sphere[]  collision spheres (world, a hair inside the skin) for kit/contact's probe
 *   POSES, mixPose(a, b, k)
 */

export const POSES: Record<'open' | 'hover' | 'hook' | 'relaxed', HandPose> = (() => {
  const open = restPose();
  open.fingers.forEach((f, i) => {
    f.flex = [0.12 + 0.04 * i, 0.18 + 0.04 * i, 0.08];
  });
  open.thumb = { flex0: 0.08, swing: 0.2, roll: 0, flex: [0.12, 0.1] };
  const hover = clonePose(open);
  hover.fingers.forEach((f, i) => {
    f.flex = [0.45 + 0.05 * i, 0.75 + 0.05 * i, 0.4];
  });
  hover.thumb = { flex0: 0.3, swing: 0.35, roll: -0.2, flex: [0.3, 0.3] };
  const hook = clonePose(open);
  hook.fingers.forEach((f, i) => {
    f.flex = [0.55 + 0.04 * i, 1.35, 0.85];
    f.yaw *= 0.5;
  });
  hook.thumb = { flex0: 0.55, swing: 0.1, roll: -0.5, flex: [0.35, 0.45] };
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

let geoP: Promise<THREE.BufferGeometry> | null = null;
function handGeometry() {
  geoP ??= (async () => {
    const field = handField(POSES.open);
    const geo = buildHandGeometry(POSES.open, field, { cell: 0.001 });
    geo.computeBoundingSphere();
    return geo;
  })();
  return geoP;
}

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];

export class PcHand {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[];
  readonly mesh: THREE.SkinnedMesh;
  readonly mat: THREE.MeshPhysicalMaterial;
  private frames: THREE.Matrix4[] = boneFrames(POSES.open);

  private constructor(cin: Cinema, geo: THREE.BufferGeometry) {
    this.mat = skinMaterial({ color: 0xc89a7e });
    this.mat.envMap = cin.envMap;
    this.mat.envMapIntensity = 0.04;
    this.group.add(this.root);
    this.root.matrixAutoUpdate = false;
    this.bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      this.root.add(b);
      return b;
    });
    const bind = boneFrames(POSES.open);
    this.bones.forEach((b, i) => b.matrix.copy(bind[i]));
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones), this.mesh.matrixWorld);
    // the operator's shirt sleeve and cuff over the forearm (hand frame, metres)
    const cotton = new THREE.MeshStandardMaterial({ color: 0x8f9ba3, roughness: 0.95 });
    cotton.envMap = cin.envMap;
    cotton.envMapIntensity = 0.03;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.052, 0.7, 32, 1, true), cotton);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = -0.08 - 0.35;
    sleeve.scale.set(1, 1, 0.82);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 12, 40), cotton);
    cuff.rotation.y = Math.PI / 2;
    cuff.position.x = -0.08;
    cuff.scale.set(1, 0.82, 1);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.045, 32, 1, true), cotton);
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.1;
    band.scale.set(1, 1, 0.84);
    this.root.add(sleeve, cuff, band);
    this.group.visible = false;
  }

  static async create(cin: Cinema) {
    return new PcHand(cin, await handGeometry());
  }

  hide() {
    this.group.visible = false;
  }

  pose(P: HandPose, M: THREE.Matrix4) {
    this.group.visible = true;
    this.root.matrix.copy(M);
    this.root.matrixWorldNeedsUpdate = true;
    this.frames = boneFrames(P);
    this.bones.forEach((b, i) => {
      b.matrix.copy(this.frames[i]);
      b.matrixWorldNeedsUpdate = true;
    });
    this.root.updateMatrixWorld(true);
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
