import * as THREE from 'three';
import type { GdBook } from '../../../heroes/gd-book.ts';
import { minJerk } from '../../../kit/motion.ts';
import { noise1 } from '../../../kit/anim.ts';

/**
 * Builder D's camera (alch + rocket): a reader's macro rig over the book. Shots are poses aimed at page points;
 * a key arrives at time t after a move of `dur` seconds (minJerk), then holds (with a slow breath of drift) until
 * the next key's move begins. Choose cuts with frameT; moves run on sub.t (docs/07-cinema.md).
 *
 *   aim(book, side, x, y, size, portrait, o?) → Pose    a framing of page-local (x, y) on page `side` (−1 | 1) with
 *       `size` cm of page across the frame's SHORT side; o.elev (deg above the page, default 62), o.az (deg round
 *       the page's normal, + swings the camera to the right), o.fov (vertical deg), o.ap (aperture cm), o.dz (cm
 *       above the paper for the target), o.lift (cm: raise the target, e.g. to frame standing figures)
 *   camAt(keys, t) → Pose
 */

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  ap: number;
}
export interface CamKey extends Pose {
  /** arrival time (song s) */
  t: number;
  /** how long the move into this key takes (s); 0 = a cut at t */
  dur: number;
  /** a slow push during the hold (fraction of the distance per second) */
  push?: number;
}

export function aim(
  book: GdBook,
  side: number,
  x: number,
  y: number,
  size: number,
  portrait: boolean,
  o: { elev?: number; az?: number; fov?: number; ap?: number; dz?: number; lift?: number; aspect?: number } = {},
): Pose {
  const target = book.surfacePoint(side, x, y, o.dz ?? 0);
  if (o.lift) target.y += o.lift;
  const fov = o.fov ?? (portrait ? 40 : 30);
  const aspect = o.aspect ?? (portrait ? 9 / 16 : 16 / 9);
  const tv = Math.tan(((fov * Math.PI) / 180) / 2);
  // the short side: vertical in landscape, horizontal in portrait
  const half = portrait ? tv * aspect : tv;
  const dist = size / 2 / half;
  const el = ((o.elev ?? 62) * Math.PI) / 180;
  const az = ((o.az ?? 0) * Math.PI) / 180;
  // the reader sits at +z; the page's head is −z; up is +y
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const pos = target.clone().addScaledVector(dir, dist);
  return { pos, target, fov, ap: o.ap ?? 0.12 };
}

export function key(t: number, dur: number, p: Pose, push = 0): CamKey {
  return { ...p, pos: p.pos.clone(), target: p.target.clone(), t, dur, push };
}

/** where the camera is at t (keys sorted by t) */
export function camAt(keys: CamKey[], t: number): Pose {
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].t - keys[i + 1].dur <= t) i++;
  const k = keys[i];
  let pos: THREE.Vector3, target: THREE.Vector3, fov: number, ap: number;
  if (i > 0 && t < k.t && k.dur > 0) {
    const a = keys[i - 1];
    const u = minJerk(Math.min(1, Math.max(0, (t - (k.t - k.dur)) / k.dur)));
    // the previous key's pose including its push at the move's start
    const pa = pushed(a, k.t - k.dur);
    pos = pa.pos.clone().lerp(k.pos, u);
    target = pa.target.clone().lerp(k.target, u);
    fov = pa.fov + (k.fov - pa.fov) * u;
    ap = pa.ap + (k.ap - pa.ap) * u;
  } else {
    const p = pushed(k, Math.max(t, k.t));
    pos = p.pos;
    target = p.target;
    fov = p.fov;
    ap = p.ap;
  }
  // a breath of drift (a hand-held rig at rest), a few millimetres
  pos = pos.clone().add(new THREE.Vector3(0.12 * noise1(t * 0.31, 3), 0.08 * noise1(t * 0.27, 4), 0.1 * noise1(t * 0.23, 5)));
  return { pos, target, fov, ap };
}

function pushed(k: CamKey, t: number): Pose {
  if (!k.push) return k;
  const held = Math.max(0, t - k.t);
  const f = Math.max(0.5, 1 - k.push * held);
  const pos = k.target.clone().add(k.pos.clone().sub(k.target).multiplyScalar(f));
  return { pos, target: k.target, fov: k.fov, ap: k.ap };
}
