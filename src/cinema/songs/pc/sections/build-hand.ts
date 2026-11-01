import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { NBONES, ANATOMY, boneOf, boneFrames, buildHandGeometry, clonePose, handField, restPose, skinMaterial, type HandPose } from '../../../heroes/ay-hand.ts';
import type { Sphere } from '../../../kit/contact.ts';

const DIGITS = ['index', 'middle', 'ring', 'pinky', 'thumb'];

/**
 * THE OPERATOR'S HAND for the EMERGENCY STOP (builder D; S8 "Press the
 * emergency stop!"). No. 02's anatomical hand (heroes/ay-hand.ts) in a
 * shirt sleeve, meshed once and skinned, posed rigidly per sub-frame from a
 * CONTACT: the caller says which point of the hand touches which world point,
 * and the hand is placed so that point lands exactly there (it touches; it
 * never passes through). Two poses blend: LIFT (the index and middle fingers
 * slightly hooked, to flick a guard up from its front edge) and PRESS (the
 * fingers lifted a little off, so the heel of the palm leads onto a button).
 *
 *   const hand = await OperatorHand.create(cin);  group.add(hand.group);     // setup (meshes ~1 s)
 *   hand.place({ pose: 0..1 (LIFT → PRESS), contact: 'pads' | 'heel', at: world point, fingers: world dir,
 *                back: world dir (the back of the hand, roughly up), visible })  // every sub-frame
 *   hand.point('pads' | 'heel', pose) → hand-frame point (metres)            // for checks
 *   hand.spheres() → Sphere[]   collision spheres (world, a hair inside the skin) for kit/contact's probe
 *
 * The hand's frame (ay-hand): X along the fingers, Y out of the back of the hand, Z = X × Y (the thumb toward
 * −Z: a right hand). The sleeve runs back along −X from the wrist.
 */

const SKIN = 0xc39a80;
/** the wrist's pivot along the hand's X (m; the sleeve's cuff sits 3 cm behind it) */
const WRIST_PIVOT = -0.05;
/** PRESS's thumb (ay-hand: metacarpal flex toward the palm, swing, roll; MCP and IP flex): raised and spread so it
 *  rides beside the cap, never into it (render/qa-contact.ts and build.ts poseHand's dome check prove it) */
/** PRESS's fingers (rad: knuckle base + per finger, middle joint base + per finger, end joint): relaxed and curled,
 *  the pinky most, as a hand striking with its heel holds them (mv-14: they were straight, bent back a little at the
 *  knuckles: a flat board of fingers; r3: still read as a flat hand lying on the cap from above, so curled more) */
const PRESS_FINGERS = { mcp: [0.1, 0.06] as [number, number], pip: [0.46, 0.09] as [number, number], dip: 0.28 };
/** a per-digit extra curl (rad, from apply()'s `curl`) spreads over the three joints in these shares (knuckle, middle, end) */
const CURL_SHARE = [0.45, 0.35, 0.2];
const PRESS_THUMB = { flex0: -0.3, swing: -0.3, roll: -0.25, flex: [0.1, 0.07] as [number, number] };
const POSES = (() => {
  const lift = restPose();
  lift.fingers.forEach((f, i) => {
    f.flex = i < 2 ? [0.32, 0.5, 0.3] : [0.42 + 0.06 * i, 0.7, 0.4];
  });
  lift.thumb = { flex0: 0.2, swing: 0.2, roll: -0.2, flex: [0.25, 0.2] };
  const press = clonePose(lift);
  press.fingers.forEach((f, i) => {
    f.flex = [PRESS_FINGERS.mcp[0] + PRESS_FINGERS.mcp[1] * i, PRESS_FINGERS.pip[0] + PRESS_FINGERS.pip[1] * i, PRESS_FINGERS.dip];
  });
  // the thumb spread out level with the palm, clear of the dome (mv-14: it hung down and sank into the red cap)
  press.thumb = { ...PRESS_THUMB, flex: [...PRESS_THUMB.flex] as [number, number] };
  return { lift, press };
})();

function mix(a: HandPose, b: HandPose, k: number, curl?: number[]): HandPose {
  const P = clonePose(a);
  P.fingers.forEach((f, i) => {
    f.flex = f.flex.map((x, j) => x + (b.fingers[i].flex[j] - x) * k + (curl?.[i] ?? 0) * CURL_SHARE[j]) as [number, number, number];
    f.yaw = a.fingers[i].yaw + (b.fingers[i].yaw - a.fingers[i].yaw) * k;
  });
  const ta = a.thumb, tb = b.thumb;
  P.thumb = { flex0: ta.flex0 + (tb.flex0 - ta.flex0) * k, swing: ta.swing + (tb.swing - ta.swing) * k, roll: ta.roll + (tb.roll - ta.roll) * k, flex: [ta.flex[0] + (tb.flex[0] - ta.flex[0]) * k, ta.flex[1] + (tb.flex[1] - ta.flex[1]) * k] };
  return P;
}

let geoP: Promise<{ geo: THREE.BufferGeometry; heel: THREE.Vector3 }> | null = null;
function handGeo() {
  geoP ??= (async () => {
    const field = handField(POSES.lift);
    const geo = buildHandGeometry(POSES.lift, field, { cell: 0.0011 });
    geo.computeBoundingSphere();
    // the heel of the palm: march down (−Y) from inside the palm to its surface
    const heel = new THREE.Vector3(0.03, 0.0, -0.002);
    for (let k = 0; k < 80 && field.sdf(heel.x, heel.y, heel.z) < 0; k++) heel.y -= 0.0005;
    return { geo, heel };
  })();
  return geoP;
}

export interface HandPlace {
  pose: number;
  contact: 'pads' | 'heel';
  at: THREE.Vector3;
  fingers: THREE.Vector3;
  back: THREE.Vector3;
  visible?: boolean;
}

export class OperatorHand {
  readonly group = new THREE.Group();
  readonly root = new THREE.Group();
  /** the sleeve's group: pivots about the wrist (WRIST_PIVOT) by −`wrist` so the forearm keeps its line */
  private readonly forearm = new THREE.Group();
  private bones: THREE.Bone[];
  private heel: THREE.Vector3;
  private frames: THREE.Matrix4[] = boneFrames(POSES.lift);

  private constructor(cin: Cinema, geo: THREE.BufferGeometry, heel: THREE.Vector3) {
    this.heel = heel;
    const mat = skinMaterial({ color: SKIN });
    mat.envMap = cin.envMap;
    mat.envMapIntensity = 0.08;
    this.group.add(this.root);
    this.bones = Array.from({ length: NBONES }, () => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      this.root.add(b);
      return b;
    });
    const bind = boneFrames(POSES.lift);
    this.bones.forEach((b, i) => b.matrix.copy(bind[i]));
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(this.bones), mesh.matrixWorld);
    // the engineer's shirt sleeve (pale blue-grey cotton) over the forearm, back along −X
    const cotton = new THREE.MeshStandardMaterial({ color: 0xc9d0d4, roughness: 0.9, envMap: cin.envMap, envMapIntensity: 0.06 });
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.052, 0.6, 32, 1, true), cotton);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = -0.08 - 0.3 - WRIST_PIVOT;
    sleeve.scale.set(1, 1, 0.82);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.006, 12, 40), cotton);
    cuff.rotation.y = Math.PI / 2;
    cuff.position.x = -0.08 - WRIST_PIVOT;
    cuff.scale.set(1, 0.82, 1);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.045, 32, 1, true), cotton);
    band.rotation.z = Math.PI / 2;
    band.position.x = -0.1 - WRIST_PIVOT;
    band.scale.set(1, 1, 0.84);
    // the sleeve hangs on the forearm, which pivots at the wrist: when the hand bends back (apply's `wrist`), the
    // forearm stays put (mv7-14: the sleeve was rigid on the hand, so cocking the hand 0.4 rad swung the elbow end
    // down through the desk, 165.53-165.87)
    this.forearm.position.x = WRIST_PIVOT;
    this.forearm.add(sleeve, cuff, band);
    this.root.add(this.forearm);
    this.group.visible = false;
  }

  static async create(cin: Cinema) {
    const { geo, heel } = await handGeo();
    return new OperatorHand(cin, geo, heel);
  }

  /** the contact point in the hand's frame for a pose: the index/middle finger pads, or the heel of the palm */
  point(contact: 'pads' | 'heel', pose: number) {
    if (contact === 'heel') return this.heel.clone();
    const F = boneFrames(mix(POSES.lift, POSES.press, pose));
    const out = new THREE.Vector3();
    for (const d of [0, 1]) {
      const D = ANATOMY.digits[d];
      // the pad: most of the way along the end segment, on its palm side (−Y of the segment)
      const p = new THREE.Vector3(D.len[2] * 0.62, -D.r[3] * 0.92, 0).applyMatrix4(F[boneOf(d, 2)]);
      out.add(p.multiplyScalar(0.5));
    }
    return out;
  }

  /** where the hand's root goes for a contact (nothing applied) */
  solve(o: HandPlace) {
    const X = o.fingers.clone().normalize();
    const Z = new THREE.Vector3().crossVectors(X, o.back).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const c = this.point(o.contact, o.pose).applyQuaternion(quat);
    return { pos: o.at.clone().sub(c), quat };
  }

  /** pose the hand (pose 0..1 LIFT → PRESS) with its root at pos/quat; `curl` adds a curl per digit (rad, [index,
   *  middle, ring, pinky, thumb]; the thumb's is ignored): fingers opening in flight, trailing an impact; `wrist` (rad)
   *  is how far the hand is bent back (+, fingers up) or forward (−) from the forearm, which keeps its line */
  apply(pos: THREE.Vector3, quat: THREE.Quaternion, pose: number, visible = true, curl?: number[], wrist = 0) {
    this.group.visible = visible;
    if (!visible) return;
    this.forearm.rotation.z = -wrist;
    const F = boneFrames(mix(POSES.lift, POSES.press, pose, curl));
    this.frames = F;
    this.bones.forEach((b, i) => {
      b.matrix.copy(F[i]);
      b.matrixWorldNeedsUpdate = true;
    });
    this.root.quaternion.copy(quat);
    this.root.position.copy(pos);
    this.root.updateMatrixWorld(true);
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
          out.push({ c: p, r: (D.r[k] + (D.r[k + 1] - D.r[k]) * u) * 0.85, part: `${DIGITS[d]}.${k}` });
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

  /** place the hand so its contact point lands exactly on o.at */
  place(o: HandPlace) {
    const r = this.solve(o);
    this.apply(r.pos, r.quat, o.pose, o.visible ?? true);
  }
}
