import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, hash } from '../../../kit/anim.ts';
import { QZ } from '../palette.ts';
import { physMat, stdMat } from './bonus-kit.ts';

/**
 * THE MOLECULES (builder D; bonus "It spins the air to wood"): 1960s
 * ball-and-stick kit models, glossy painted wooden balls on steel sticks.
 * CO₂ = one black carbon between two red oxygens, each joined by a double
 * bond (two parallel sticks). They drift in the sunbeam into the leaves; at a
 * leaf a molecule comes apart: the two oxygens snap together into O₂ (O=O)
 * and float away, and the carbon runs down the branches into the trunk, where
 * it packs into the cutaway's growth rings, ring by ring (the book: trees
 * "strip carbon atoms from CO2 molecules and arrange those atoms into bark and
 * branch").
 *
 *   const co2 = new Molecules(cin, { count, rings })
 *   co2.group
 *   co2.plan(mols)            once: each molecule's start, its leaf (world), split time, carbon path, ring slot
 *   co2.update(t)             pose every ball and stick for time t (pure)
 *   ATOM                      sizes
 *   splitPose(t, m)           where molecule m's atoms are (for cameras / tags)
 */

export const ATOM = {
  /** ball radii (m: a big exhibit kit, so it reads across the stage) */
  C: 0.068,
  O: 0.061,
  /** C=O bond, centre to centre (m); O=O */
  CO: 0.2,
  OO: 0.17,
  /** stick radius and the gap between a double bond's two sticks */
  stick: 0.007,
  gap: 0.021,
};

export interface MolPlan {
  /** where it starts drifting (world) */
  from: THREE.Vector3;
  /** the leaf it drifts into (world) */
  leaf: THREE.Vector3;
  /** when it arrives at the leaf and splits */
  tSplit: number;
  /** when it starts drifting (it fades in) */
  t0: number;
  /** the carbon's way down the branches into the trunk (world polyline), and how long it takes */
  path: THREE.Vector3[];
  down: number;
  /** how long the carbon sits in its leaf before it runs down (s; the hero lingers so the eye can find it) */
  hold?: number;
  /** its slot in a growth ring (world), and when it lands there */
  slot: THREE.Vector3;
  /** the O₂'s drift direction (world, unit) */
  away: THREE.Vector3;
  seed: number;
}

/** a point along a polyline at fraction u (by length) */
export function along(path: THREE.Vector3[], u: number, out = new THREE.Vector3()) {
  if (path.length < 2) return out.copy(path[0] ?? out);
  let total = 0;
  const L: number[] = [0];
  for (let i = 1; i < path.length; i++) L.push((total += path[i].distanceTo(path[i - 1])));
  const d = clamp01(u) * total;
  let i = 1;
  while (i < L.length - 1 && L[i] < d) i++;
  const f = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
  return out.copy(path[i - 1]).lerp(path[i], f);
}

export interface AtomPose {
  C: THREE.Vector3;
  O1: THREE.Vector3;
  O2: THREE.Vector3;
  /** 0 = CO₂ bonds; 1 = split (the O=O bond formed, the C free) */
  split: number;
  /** 0..1 visible */
  show: number;
  /** the carbon has reached its ring (0..1) */
  landed: number;
  /** the last leg onto its ring slot (0..1) */
  landing: number;
}

/** molecule m's atoms at time t (pure) */
export function splitPose(t: number, m: MolPlan): AtomPose {
  const s = m.seed;
  const show = smooth((t - m.t0) / 0.5);
  // the drift: a lazy curve from `from` to the leaf, tumbling
  const u = clamp01((t - m.t0) / Math.max(0.1, m.tSplit - m.t0));
  const e = 1 - Math.pow(1 - u, 2);
  const mid = m.from.clone().lerp(m.leaf, 0.5).add(new THREE.Vector3(Math.sin(s * 9) * 0.4, 0.35, Math.cos(s * 7) * 0.4));
  const a = m.from.clone().lerp(mid, e);
  const b = mid.clone().lerp(m.leaf, e);
  const centre = a.lerp(b, e);
  // the axis tumbles as it drifts, and settles across the leaf as it arrives
  const ang = t * (0.7 + hash(s) * 0.8) + s * 6.0;
  const axis = new THREE.Vector3(Math.cos(ang), Math.sin(ang * 0.7 + s) * 0.6, Math.sin(ang)).normalize();
  const sp = clamp01((t - m.tSplit) / 0.35);
  const split = smooth(sp);
  // before the split: O–C–O in a line
  const C = centre.clone();
  const O1 = centre.clone().addScaledVector(axis, -ATOM.CO);
  const O2 = centre.clone().addScaledVector(axis, ATOM.CO);
  if (t > m.tSplit) {
    // the oxygens swing together into O=O and float away, turning
    const awayT = Math.max(0, t - m.tSplit);
    const oc = centre.clone().addScaledVector(m.away, 0.12 * split + awayT * 0.55 + awayT * awayT * 0.15);
    const spin = awayT * 2.2 + s;
    const oa = new THREE.Vector3(Math.cos(spin), 0.3 * Math.sin(spin * 0.7), Math.sin(spin)).normalize();
    O1.lerp(oc.clone().addScaledVector(oa, -ATOM.OO / 2), split);
    O2.lerp(oc.clone().addScaledVector(oa, ATOM.OO / 2), split);
    // the carbon dips into the leaf, then runs down the branches to its ring slot
    const hold = m.hold ?? 0;
    const du = clamp01((t - m.tSplit - 0.2 - hold) / m.down);
    const pathPt = along(m.path, smooth(du));
    C.lerp(pathPt, smooth(clamp01((t - m.tSplit) / 0.25)));
    const land = clamp01((t - m.tSplit - 0.2 - hold - m.down) / 0.25);
    if (land > 0) C.copy(m.path[m.path.length - 1]).lerp(m.slot, smooth(land));
  }
  const landed = clamp01((t - m.tSplit - 0.2 - (m.hold ?? 0) - m.down - 0.25) / 0.1);
  const landing = clamp01((t - m.tSplit - 0.2 - (m.hold ?? 0) - m.down) / 0.25);
  // the O₂ fades as it leaves the light
  const oShow = show * (1 - smooth((t - m.tSplit - 1.6) / 0.6));
  return { C, O1, O2, split, show: Math.min(show, oShow > 0 ? 1 : 1), landed, landing };
}

export class Molecules {
  readonly group = new THREE.Group();
  readonly balls: THREE.InstancedMesh;
  readonly sticks: THREE.InstancedMesh;
  plans: MolPlan[] = [];
  private nMax: number;
  constructor(cin: Cinema, o: { count: number }) {
    this.nMax = o.count;
    // glossy painted wood (a lacquer clearcoat over colour) and polished steel
    const ballG = new THREE.SphereGeometry(1, 28, 20);
    const ballM = physMat(cin, { color: '#ffffff', roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.15, env: 0.45 });
    this.balls = new THREE.InstancedMesh(ballG, ballM, o.count * 3);
    this.balls.frustumCulled = false;
    const stickG = new THREE.CylinderGeometry(1, 1, 1, 10);
    stickG.translate(0, 0.5, 0);
    const steel = stdMat(cin, { color: '#D7DADC', metalness: 1, roughness: 0.18, env: 1.0 });
    this.sticks = new THREE.InstancedMesh(stickG, steel, o.count * 4);
    this.sticks.frustumCulled = false;
    const cC = new THREE.Color(QZ.carbon);
    const cO = new THREE.Color(QZ.oxygen);
    for (let i = 0; i < o.count; i++) {
      this.balls.setColorAt(i * 3, cC);
      this.balls.setColorAt(i * 3 + 1, cO);
      this.balls.setColorAt(i * 3 + 2, cO);
    }
    this.balls.castShadow = this.sticks.castShadow = true;
    this.group.add(this.balls, this.sticks);
  }
  /** pose for time t; `clear` hides every molecule but `keep` within `near` m of the camera (calm foreground) */
  /** ride: where the slice is now relative to its fully-out pose (world): a carbon on its ring moves with it, so when
   *  the slice slides home at the end of the round its inlays go with it (they hung in the air where it had been) */
  update(t: number, clear?: { cam: THREE.Vector3; near: number; keep?: number }, ride?: THREE.Vector3) {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const Y = new THREE.Vector3(0, 1, 0);
    const setBall = (i: number, p: THREE.Vector3, r: number, squash = 1) => {
      m4.compose(p, q.identity(), new THREE.Vector3(r, r * squash, r));
      this.balls.setMatrixAt(i, m4);
    };
    const setStick = (i: number, a: THREE.Vector3, b: THREE.Vector3, off: THREE.Vector3) => {
      const d = b.clone().sub(a);
      const L = d.length();
      if (L < 1e-4) {
        this.sticks.setMatrixAt(i, zero);
        return;
      }
      q.setFromUnitVectors(Y, d.clone().divideScalar(L));
      m4.compose(a.clone().add(off), q, new THREE.Vector3(ATOM.stick, L, ATOM.stick));
      this.sticks.setMatrixAt(i, m4);
    };
    for (let k = 0; k < this.nMax; k++) {
      const m = this.plans[k];
      if (!m || t < m.t0) {
        for (let j = 0; j < 3; j++) this.balls.setMatrixAt(k * 3 + j, zero);
        for (let j = 0; j < 4; j++) this.sticks.setMatrixAt(k * 4 + j, zero);
        continue;
      }
      const P = splitPose(t, m);
      if (ride && P.landing > 0) P.C.addScaledVector(ride, smooth(P.landing));
      let sc = P.show;
      if (clear && k !== clear.keep) {
        const d = Math.min(P.C.distanceTo(clear.cam), P.O1.distanceTo(clear.cam), P.O2.distanceTo(clear.cam));
        sc *= smooth((d - clear.near) / (clear.near * 0.6));
      }
      const oGone = clamp01((t - m.tSplit - 1.5) / 0.6);
      const oScale = sc * (1 - smooth(oGone));
      // on its ring the carbon becomes a small black inlay set into the wood
      setBall(k * 3, P.C, ATOM.C * sc * (1 - 0.6 * smooth(P.landing)), 1 - 0.6 * P.landed);
      setBall(k * 3 + 1, P.O1, ATOM.O * oScale);
      setBall(k * 3 + 2, P.O2, ATOM.O * oScale);
      // the double bonds: before the split C=O and C=O; after, one O=O (two sticks) and the C bare
      const perpOf = (a: THREE.Vector3, b: THREE.Vector3) => {
        const d = b.clone().sub(a).normalize();
        const up = Math.abs(d.y) < 0.9 ? Y : new THREE.Vector3(1, 0, 0);
        return up.clone().cross(d).normalize().multiplyScalar(ATOM.gap / 2);
      };
      if (P.split < 0.5) {
        const k1 = 1 - smooth(P.split * 2);
        const p1 = perpOf(P.C, P.O1);
        const p2 = perpOf(P.C, P.O2);
        const e1 = P.C.clone().lerp(P.O1, k1);
        const e2 = P.C.clone().lerp(P.O2, k1);
        setStick(k * 4, P.C, e1, p1);
        setStick(k * 4 + 1, P.C, e1, p1.clone().negate());
        setStick(k * 4 + 2, P.C, e2, p2);
        setStick(k * 4 + 3, P.C, e2, p2.clone().negate());
      } else {
        const k2 = smooth((P.split - 0.5) * 2) * (1 - smooth(oGone));
        const p = perpOf(P.O1, P.O2);
        const mid = P.O1.clone().lerp(P.O2, 0.5);
        setStick(k * 4, mid.clone().lerp(P.O1, k2), mid.clone().lerp(P.O2, k2), p);
        setStick(k * 4 + 1, mid.clone().lerp(P.O1, k2), mid.clone().lerp(P.O2, k2), p.clone().negate());
        this.sticks.setMatrixAt(k * 4 + 2, zero);
        this.sticks.setMatrixAt(k * 4 + 3, zero);
      }
    }
    this.balls.instanceMatrix.needsUpdate = true;
    this.sticks.instanceMatrix.needsUpdate = true;
  }
}

/** ring slots on the cut's floor: ring k at radius r0 + k·dr, balls along the wedge's arc (world) */
export function ringSlots(centre: THREE.Vector3, floorY: number, r0: number, dr: number, rings: number, wedge = 1.6, spacing = ATOM.C * 2.15) {
  const out: THREE.Vector3[][] = [];
  for (let k = 0; k < rings; k++) {
    const r = r0 + k * dr;
    const n = Math.max(2, Math.floor((r * wedge) / spacing));
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < n; j++) {
      const a = -wedge / 2 + (wedge * (j + 0.5)) / n;
      ring.push(new THREE.Vector3(centre.x + Math.sin(a) * r, floorY + ATOM.C * 0.08, centre.z + Math.cos(a) * r));
    }
    out.push(ring);
  }
  return out;
}
