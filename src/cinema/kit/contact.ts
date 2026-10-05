import * as THREE from 'three';
import { handRig, type HandPose } from '../heroes/cards-hand.ts';
import type { Frame } from './motion.ts';

/**
 * CONTACT: hands that hold things, let go of them, and never pass through them.
 * Built for No. 02's r2 pass (the user: "the hand goes through the card ...
 * please make sure slip ups like this don't happen"); use it wherever a hand
 * (or any moving thing) touches a prop, in every film.
 *
 * THE RULE: a held thing is never posed on its own path next to the hand. It
 * is parented to a GRIP FRAME between the thumb and the fingers, so the two
 * move as one; at release it leaves the grip with the grip's velocity
 * (releaseFlight). The QA probe proves nothing interpenetrates.
 *
 * ── Grip frames (hand-local; heroes/cards-hand.ts hands) ─────────────────
 *   gripLocal(pose, kind, mirror?) → { pos, quat, gap }
 *       kind 'card'  the thumb pad over the index and middle fingertips (a card's edge between)
 *       kind 'pinch' the thumb tip against the index tip (a small piece between)
 *     origin: midway between the facing surfaces; +Y toward the thumb (a held card's face
 *     normal when the thumb is on top); +Z out of the hand (the held thing extends this way);
 *     gap: the opening between the surfaces (hand units): match it to the thing's thickness.
 *   gripWorld(hand, grip)                 the grip as a world Frame on a placed hand
 *   handForGrip(target, grip, scale)      the hand's world { pos, quat } that puts its grip on
 *                                         `target` (set hand.group.position/quaternion from it)
 *   holdOffset(…) / heldFrame(grip, off) / gripForHeld(obj, off)
 *                                         a held thing's frame from the grip's (and back)
 *
 * ── Release ─────────────────────────────────────────────────────────────
 *   releaseFlight(t, tRel, held, tLand, land, { landVel })
 *       before tRel: held(t). After: a flight that leaves with the grip's exact velocity
 *       (position C1 at tRel) and touches `land` at tLand arriving with landVel; the
 *       rotation leaves at the grip's angular rate and settles onto land's.
 *   frameVel(fn, t)                       a Frame function's linear velocity at t
 *
 * ── The QA probe ────────────────────────────────────────────────────────
 *   boxOf(object3d, size, name)           an oriented box from an object's world matrix
 *   planeBox(y, name)                     everything below the plane y (a table top)
 *   probe(spheres, boxes, { allow, tol }) → { clearance, worst, hits }
 *       the hand's collision spheres (hand.spheres()) against boxes; `allow` lists the parts
 *       that may touch a box (the gripping digits) and by how much (metres)
 *   contactCheck(label, t, spheres, boxes, opts)
 *       a no-op unless the page has ?qacontact=1; then it records every frame's clearance
 *       and any interpenetration in window.__contactLog, which render/qa-contact.ts reads:
 *         npx tsx render/qa-contact.ts --video andyet-3d [--from 13 --to 24] [--w 1080 --h 1920]
 *       Sections call it right after posing a hand and the things it touches.
 *
 * Fresh matrices: boxOf, boundsBox, gripWorld and Hand.spheres() refresh the PARENTS' world
 * matrices too (updateWorldMatrix(true, …)). A section poses things after the last render, so a
 * parent's cached matrix is a sub-frame stale: probing with it reported phantom 2 cm overlaps.
 *
 * Sizes: spheres and boxes are world units; `tol` and allowances are world
 * units too (metres on No. 02's table). A sphere set slightly inside the drawn
 * hand means a reported touch is a real one.
 */

// ---------------------------------------------------------------- grip frames
export type GripKind = 'card' | 'pinch';

export interface Grip extends Frame {
  /** the opening between the gripping surfaces (hand units) */
  gap: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** the grip frame of a pose, in hand-local units (see the header) */
export function gripLocal(P: HandPose, kind: GripKind, mirror = false): Grip {
  const J = handRig(P, false).joints;
  const mx = mirror ? -1 : 1;
  const at = (i: number) => V(J[i].x * mx, J[i].y, J[i].z);
  const thumb = at(19);
  const rT = J[19].w;
  // the nearest point on the index finger's bones to the thumb tip (round cones: centre line + radius)
  let fing = at(3);
  let rF = J[3].w;
  let best = Infinity;
  for (let k = kind === 'pinch' ? 2 : 0; k < 3; k++) {
    const a = at(k);
    const b = at(k + 1);
    const ab = b.clone().sub(a);
    const s = Math.min(1, Math.max(0, thumb.clone().sub(a).dot(ab) / ab.lengthSq()));
    const c = a.clone().addScaledVector(ab, s);
    const r = J[k].w + (J[k + 1].w - J[k].w) * s;
    const g = c.distanceTo(thumb) - r;
    if (g < best) {
      best = g;
      fing = c;
      rF = r;
    }
  }
  const y = thumb.clone().sub(fing);
  const d = y.length();
  y.normalize();
  const sT = thumb.clone().addScaledVector(y, -rT);
  const sF = fing.clone().addScaledVector(y, rF);
  const pos = sT.clone().add(sF).multiplyScalar(0.5);
  // out of the hand: a card extends along the fingers; a pinched piece hangs out from the palm's centre
  const z = kind === 'card' ? V(0, 0, 1) : pos.clone().sub(V(0, -0.12, 0.55));
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m), gap: d - rT - rF };
}

/** the grip as a world Frame on a placed hand (hand.group's world matrix: rigid + uniform scale) */
export function gripWorld(hand: { group: THREE.Object3D }, grip: Frame): Frame {
  hand.group.updateWorldMatrix(true, false);
  const M = hand.group.matrixWorld;
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(M));
  return { pos: grip.pos.clone().applyMatrix4(M), quat: q.multiply(grip.quat) };
}

/** the hand's world pos/quat that puts its grip exactly on `target` (scale = the hand group's world scale) */
export function handForGrip(target: Frame, grip: Frame, scale: number): Frame {
  const quat = target.quat.clone().multiply(grip.quat.clone().invert());
  const pos = target.pos.clone().sub(grip.pos.clone().multiplyScalar(scale).applyQuaternion(quat));
  return { pos, quat };
}

/** the hand position that puts its hand-local point `local` (e.g. a fingertip's pad) on `target`, for orientation `quat` */
export function handForPoint(quat: THREE.Quaternion, local: THREE.Vector3, target: THREE.Vector3, scale: number) {
  return target.clone().sub(local.clone().multiplyScalar(scale).applyQuaternion(quat));
}

/** a hand orientation from where its fingers point (+Z) and where the back of the hand faces (+Y, squared to Z) */
export function handBasis(fingers: THREE.Vector3, back: THREE.Vector3) {
  const z = fingers.clone().normalize();
  const y = back.clone().addScaledVector(z, -back.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** a held thing's world frame from its grip's (off = the thing in grip coordinates, world units) */
export function heldFrame(grip: Frame, off: Frame): Frame {
  return { pos: grip.pos.clone().add(off.pos.clone().applyQuaternion(grip.quat)), quat: grip.quat.clone().multiply(off.quat) };
}

/** the grip frame that holds a thing at `obj` (inverse of heldFrame) */
export function gripForHeld(obj: Frame, off: Frame): Frame {
  const quat = obj.quat.clone().multiply(off.quat.clone().invert());
  return { pos: obj.pos.clone().sub(off.pos.clone().applyQuaternion(quat)), quat };
}

/**
 * where a flat thing (a card: w × h, face +Y, length along local Z) sits in a
 * 'card' grip when held at the edge point nearest `toHand` (a direction in the
 * thing's own XZ plane, from its centre toward the hand), `inset` in from the
 * edge. scale = world units per card unit. Returns the thing's frame in grip
 * coordinates (world units): its centre lies along grip +Z.
 */
export function holdOffset(w: number, h: number, scale: number, toHand: THREE.Vector2, inset = 0.08): Frame {
  const d = toHand.clone().normalize();
  const sEdge = Math.min(Math.abs(d.x) > 1e-6 ? w / 2 / Math.abs(d.x) : Infinity, Math.abs(d.y) > 1e-6 ? h / 2 / Math.abs(d.y) : Infinity);
  // rotate the thing about +Y so that its inward direction (-d, in its XZ) lines up with grip +Z
  const ang = Math.atan2(-d.x, -d.y);
  const quat = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -ang);
  return { pos: V(0, 0, (sEdge - inset) * scale), quat };
}

// ---------------------------------------------------------------- release
/** linear velocity of a Frame-valued function at t (backward difference: the velocity it ARRIVES with) */
export function frameVel(fn: (t: number) => Frame, t: number, h = 1 / 480) {
  return fn(t).pos.clone().sub(fn(t - h).pos).multiplyScalar(1 / h);
}

/** angular velocity (axis × rad/s) of a Frame-valued function at t */
export function frameSpin(fn: (t: number) => Frame, t: number, h = 1 / 480) {
  const q1 = fn(t).quat;
  const q0 = fn(t - h).quat;
  const dq = q1.clone().multiply(q0.clone().invert());
  if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
  const ang = 2 * Math.acos(Math.min(1, dq.w));
  const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
  if (s < 1e-8) return V(0, 0, 0);
  return V(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(ang / h);
}

export interface ReleaseOpts {
  /** velocity at touchdown (world units/s), default straight down at the release speed */
  landVel?: THREE.Vector3Like;
}

/**
 * a thing that leaves a moving grip at tRel and lands on `land` at tLand:
 * position is a cubic Hermite from the release state (the grip's velocity, so
 * there is no kink when the fingers open) to the landing (arriving with
 * landVel); rotation leaves at the grip's angular rate about the turn's axis
 * and comes to rest on land's. Before tRel it is held(t); after tLand, land.
 */
export function releaseFlight(t: number, tRel: number, held: (t: number) => Frame, tLand: number, land: Frame, o: ReleaseOpts = {}): Frame {
  if (t <= tRel) return held(t);
  if (t >= tLand) return { pos: land.pos.clone(), quat: land.quat.clone() };
  const r = held(tRel);
  const v0 = frameVel(held, tRel);
  const dur = tLand - tRel;
  const v1 = o.landVel ? V(o.landVel.x, o.landVel.y, o.landVel.z) : V(0, -v0.length(), 0);
  const u = (t - tRel) / dur;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  const pos = r.pos
    .clone()
    .multiplyScalar(h00)
    .addScaledVector(v0, h10 * dur)
    .addScaledVector(land.pos, h01)
    .addScaledVector(v1, h11 * dur);
  // rotation: along the shortest turn from release to land, starting at the grip's rate about that axis
  const dq = land.quat.clone().multiply(r.quat.clone().invert());
  if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
  const theta = 2 * Math.acos(Math.min(1, dq.w));
  let m0 = 0;
  if (theta > 1e-4) {
    const s = Math.sqrt(Math.max(0, 1 - dq.w * dq.w));
    const axis = V(dq.x / s, dq.y / s, dq.z / s);
    m0 = Math.max(0, Math.min(3, (frameSpin(held, tRel).dot(axis) * dur) / theta));
  }
  const k = h01 + m0 * h10;
  return { pos, quat: r.quat.clone().slerp(land.quat, Math.min(1, Math.max(0, k))) };
}

// ---------------------------------------------------------------- boxes and the probe
export interface Box {
  name: string;
  center: THREE.Vector3;
  /** unit axes */
  axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  half: THREE.Vector3;
}

export interface Sphere {
  c: THREE.Vector3;
  r: number;
  part: string;
}

/** an oriented box of `size` (local units, centred on `center`) on an object, from its world matrix */
export function boxOf(obj: THREE.Object3D, size: THREE.Vector3Like, name: string, center: THREE.Vector3Like = { x: 0, y: 0, z: 0 }): Box {
  obj.updateWorldMatrix(true, false);
  const M = obj.matrixWorld;
  const ax = V(0, 0, 0);
  const ay = V(0, 0, 0);
  const az = V(0, 0, 0);
  M.extractBasis(ax, ay, az);
  const half = V((size.x / 2) * ax.length(), (size.y / 2) * ay.length(), (size.z / 2) * az.length());
  return { name, center: V(center.x, center.y, center.z).applyMatrix4(M), axes: [ax.normalize(), ay.normalize(), az.normalize()], half };
}

/** the world-aligned bounds of an object (and its visible children) as a box: a coarse proxy for a prop or a piece */
export function boundsBox(obj: THREE.Object3D, name: string, shrink = 0): Box {
  obj.updateWorldMatrix(true, true);
  const b = new THREE.Box3();
  obj.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
  });
  const c = b.getCenter(V(0, 0, 0));
  const half = b.getSize(V(0, 0, 0)).multiplyScalar(0.5 * (1 - shrink));
  return { name, center: c, axes: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], half };
}

/** spheres across a thin box's mid-plane (its thinnest axis is the normal): probe a card or a plate against other boxes */
export function slabSpheres(b: Box, n = 8, part = b.name): Sphere[] {
  const h = [b.half.x, b.half.y, b.half.z];
  const thin = h.indexOf(Math.min(...h));
  const [i, j] = [0, 1, 2].filter((k) => k !== thin);
  const out: Sphere[] = [];
  const ni = Math.max(2, Math.round((n * h[i]) / Math.max(h[i], h[j])));
  const nj = Math.max(2, Math.round((n * h[j]) / Math.max(h[i], h[j])));
  for (let a = 0; a <= ni; a++)
    for (let c = 0; c <= nj; c++) {
      const p = b.center
        .clone()
        .addScaledVector(b.axes[i], (2 * a / ni - 1) * h[i])
        .addScaledVector(b.axes[j], (2 * c / nj - 1) * h[j]);
      out.push({ c: p, r: h[thin], part });
    }
  return out;
}

/** everything below the plane y = top, over a wide area (a table top) */
export function planeBox(top: number, name = 'table', reach = 50): Box {
  return { name, center: V(0, top - 1, 0), axes: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], half: V(reach, 1, reach) };
}

/** signed distance from p to the box (negative inside) */
export function boxDistance(b: Box, p: THREE.Vector3) {
  const d = p.clone().sub(b.center);
  const qx = Math.abs(d.dot(b.axes[0])) - b.half.x;
  const qy = Math.abs(d.dot(b.axes[1])) - b.half.y;
  const qz = Math.abs(d.dot(b.axes[2])) - b.half.z;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return out + Math.min(Math.max(qx, qy, qz), 0);
}

export interface Allow {
  /** the box this applies to (by name; omit for all) */
  box?: string;
  /** parts that may touch it: exact names, or prefixes ending in '.' (e.g. 'thumb.') */
  parts: string[];
  /** how far they may sink in (world units), e.g. a firm grip */
  depth: number;
}

export interface ProbeHit {
  part: string;
  box: string;
  /** how far the sphere sinks into the box beyond what is allowed (world units, > 0) */
  depth: number;
}

export interface ProbeResult {
  /** the smallest gap between a non-allowed part and any box (world units; negative = inside) */
  clearance: number;
  worst: ProbeHit | null;
  hits: ProbeHit[];
}

const matches = (part: string, list: string[]) => list.some((p) => (p.endsWith('.') ? part.startsWith(p) : part === p));

/** spheres against boxes: interpenetration beyond `tol` (and beyond each allowance) is a hit */
export function probe(spheres: Sphere[], boxes: Box[], o: { allow?: Allow[]; tol?: number } = {}): ProbeResult {
  const tol = o.tol ?? 0.0015;
  let clearance = Infinity;
  const hits = new Map<string, ProbeHit>();
  for (const b of boxes) {
    for (const s of spheres) {
      const gap = boxDistance(b, s.c) - s.r;
      let allowed = 0;
      for (const a of o.allow ?? []) if ((!a.box || a.box === b.name) && matches(s.part, a.parts)) allowed = Math.max(allowed, a.depth);
      if (allowed === 0) clearance = Math.min(clearance, gap);
      const depth = -gap - allowed - tol;
      if (depth > 0) {
        const key = `${s.part}|${b.name}`;
        const h = hits.get(key);
        if (!h || depth > h.depth) hits.set(key, { part: s.part, box: b.name, depth });
      }
    }
  }
  const list = [...hits.values()].sort((a, b) => b.depth - a.depth);
  return { clearance, worst: list[0] ?? null, hits: list };
}

// ---------------------------------------------------------------- the QA hook
/** true when the page runs with ?qacontact=1 (render/qa-contact.ts) */
export const CONTACT_QA = typeof location !== 'undefined' && new URLSearchParams(location.search).has('qacontact');

export interface ContactRecord {
  label: string;
  t: number;
  clearance: number;
  hits: ProbeHit[];
}

declare global {
  interface Window {
    __contactLog?: ContactRecord[];
  }
}

/**
 * record one frame's contact check (only with ?qacontact=1; otherwise free).
 * spheres/boxes may be passed as thunks so nothing is computed outside QA.
 */
export function contactCheck(label: string, t: number, spheres: Sphere[] | (() => Sphere[]), boxes: Box[] | (() => Box[]), o: { allow?: Allow[]; tol?: number } = {}) {
  if (!CONTACT_QA) return;
  const S = typeof spheres === 'function' ? spheres() : spheres;
  const B = typeof boxes === 'function' ? boxes() : boxes;
  const r = probe(S, B, o);
  const log = (window.__contactLog ??= []);
  log.push({ label, t, clearance: r.clearance, hits: r.hits.slice(0, 4) });
  if (log.length > 20000) log.splice(0, log.length - 20000);
}
