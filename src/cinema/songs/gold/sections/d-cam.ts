import * as THREE from 'three';
import type { GdBook } from '../../../heroes/gd-book.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * Builder D's camera (alch + rocket): a reader's macro rig over the book. Shots are poses aimed at page points;
 * a key arrives at time t after a move of `dur` seconds (minJerk), then holds (still, or a slow push) until the next
 * key's move begins; dur 0 (`cut`) is a hard cut. Choose cuts with frameT; moves run on sub.t (docs/07-cinema.md).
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
/** a hard cut to p at t (chosen by the frame's time) */
export function cut(t: number, p: Pose, push = 0): CamKey {
  return key(t, 0, p, push);
}

/**
 * where the camera is at sub-time t of the frame at frameT (keys sorted by t). A key with dur 0 is a CUT, chosen by
 * the frame's time (so a cut frame never averages two shots); moves run on t. The camera holds still between keys
 * (polish pass: no handheld drift).
 */
export function camAt(keys: CamKey[], t: number, frameT = t): Pose {
  let i = 0;
  while (i + 1 < keys.length && (keys[i + 1].dur > 0 ? keys[i + 1].t - keys[i + 1].dur <= t : keys[i + 1].t <= frameT)) i++;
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
  return { pos: pos.clone(), target, fov, ap };
}

function pushed(k: CamKey, t: number): Pose {
  if (!k.push) return k;
  const held = Math.max(0, t - k.t);
  const f = Math.max(0.5, 1 - k.push * held);
  const pos = k.target.clone().add(k.pos.clone().sub(k.target).multiplyScalar(f));
  return { pos, target: k.target, fov: k.fov, ap: k.ap };
}

/**
 * A lyric scroll placed BESIDE a singer, never over the figure (director, round 2): the figure's projected extent
 * (head, hands, chest, feet) is kept clear by `gap` design px plus the scroll's swallowtails (`tails`), on the side
 * with more room (or o.side). The scroll's last row sits at mouth height. When neither side has room for a
 * scroll at least `minW` of the frame wide (9:16 usually), it goes above the head if the head is low enough, else
 * low in the frame under the figure.
 */
export function bandClear(
  cin: { W: number; H: number; portrait: boolean; project(p: THREE.Vector3Like): { x: number; y: number } },
  fig: { world(name: 'mouth' | 'head' | 'top' | 'chest' | 'feet' | 'handN' | 'handF' | 'band', out?: THREE.Vector3): THREE.Vector3 },
  o: { side?: 'left' | 'right'; gap?: number; tails?: number; minW?: number; maxW?: number; low?: number } = {},
): { place: number; x: number; align: 'left' | 'right' | 'center'; width: number } {
  const W = cin.W, H = cin.H;
  const names = ['top', 'head', 'mouth', 'chest', 'handN', 'handF', 'feet'] as const;
  const pts = names.map((n) => cin.project(fig.world(n)));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  // the figure's own width round its spine (the drapery and arms are wider than the anchor points)
  const pad = 0.35 * Math.abs(ys[6] - ys[0]) * 0.35;
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad;
  const top = Math.min(...ys), mouth = pts[2];
  const gap = o.gap ?? 50, tails = o.tails ?? 110, minW = o.minW ?? (cin.portrait ? 0.5 : 0.3), maxW = o.maxW ?? 0.5;
  const roomL = (x0 - gap - tails) / W, roomR = (W - tails - (x1 + gap)) / W;
  const place = Math.min(0.9, Math.max(0.3, (mouth.y + 0.035 * H) / H));
  let side = o.side ?? (roomL > roomR ? 'left' : 'right');
  if ((side === 'left' ? roomL : roomR) < minW) side = side === 'left' ? 'right' : 'left';
  const room = side === 'left' ? roomL : roomR;
  if (room >= minW) {
    if (side === 'left') return { place, x: (x0 - gap) / W, align: 'right', width: Math.min(maxW, room) };
    return { place, x: (x1 + gap) / W, align: 'left', width: Math.min(maxW, room) };
  }
  // above the head, if there is room for two rows there
  if (top > 0.3 * H) return { place: (top - 80) / H, x: 0.5, align: 'center', width: cin.portrait ? 0.84 : 0.6 };
  return { place: o.low ?? (cin.portrait ? 0.88 : 0.88), x: 0.5, align: 'center', width: cin.portrait ? 0.84 : 0.6 };
}
