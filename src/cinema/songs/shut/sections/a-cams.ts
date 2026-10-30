import * as THREE from 'three';
import { AISLES, bowlPoint, type View } from '../../../heroes/sd-stadium.ts';
import { cardsEye } from '../../../heroes/sd-cards.ts';

/**
 * A's camera helpers (intro + v1).
 *
 *   STAND_U.far / .near [portrait]   the u span of the far (east) and near (west) stands that a picture covers, per
 *                                    aspect: 9:16 frames a slice about as wide as the stand is tall (so the stand
 *                                    fills the tall frame), and its pictures are re-flowed into that slice: every word
 *                                    and every picture whole in frame while it's meant to be read
 *   aisleView(u, v, fov)            9:16's money shot: from an aisle of the opposite stand at a crouching camera's
 *                                    height, the rows in front out of focus at the foot of the tall frame
 *   framed(pos, span, aspect, o)    a view from `pos` that holds the whole span of stand [u0, u1] × [v0, v1] in frame
 *                                    (with a margin), the picture sitting under the lyric's band at the top; `push`
 *                                    (0..1) eases from a little wider to the exact fit, so a push never cuts a word
 */

/** where the portrait camera stands: v up the opposite stand, its height above the seat pans */
export const AISLE_EYE = { v: 0.86, band: 2, lift: 0.95, aperture: 0.05 };

/** the stands' spans for pictures with words, per aspect (u ranges) */
export const STAND_U = {
  far: [0.165, 0.335] as [number, number],
  farP: [0.212, 0.288] as [number, number],
  near: [0.665, 0.835] as [number, number],
  /** (v1's S10 only) a third of a section toward the far stand's left of centre (was 0.712-0.788), so the thesis's
   *  block letters part at the aisles as EVERY | ONE and EVERY | WHERE (a-font › seatLine; sweep 2026-10-30 #4) */
  nearP: [0.698, 0.774] as [number, number],
};
export const farSpan = (portrait: boolean) => (portrait ? STAND_U.farP : STAND_U.far);
export const nearSpan = (portrait: boolean) => (portrait ? STAND_U.nearP : STAND_U.near);

/** the framing's margins: the share of the frame's half-width the span may fill, where the span's top may reach
 *  (fraction of the half-height above the centre; the lyric sits above it) and where its foot may reach below the
 *  centre. 9:16: the picture fills from just under the lyric (≈22% down) to ≈75% of the height, a strip of the
 *  pitch and track below it (the director's round-2 note) */
export const FRAME = { side: 0.94, pside: 0.9, top: 0.5, ptop: 0.56, bottom: 0.94, pbottom: 0.5, widen: 1.07 };

export function aisleView(u: number, vAim: number, fov: number): View & { aperture: number } {
  const pos = aislePos(u);
  const target = bowlPoint(u, Math.max(0.05, vAim - 0.22), 0.8);
  return { pos, target, fov, focus: pos.distanceTo(target), near: 0.08, aperture: AISLE_EYE.aperture };
}
/** the portrait camera's position: an aisle of the opposite stand's balcony (high: the far stand's rake reads more
 *  face-on, so it fills more of the tall frame) */
export function aislePos(u: number) {
  const uo = (((u + 0.5) % 1) + 1) % 1;
  let best = AISLES[0];
  let bd = 1e9;
  for (const a of AISLES) {
    if (a.band !== AISLE_EYE.band) continue;
    const d = Math.abs(((a.u - uo + 1.5) % 1) - 0.5);
    if (d < bd) {
      bd = d;
      best = a;
    }
  }
  return bowlPoint(best.u, AISLE_EYE.v, AISLE_EYE.lift);
}

/** the region's boundary at held-card height */
function spanPoints(u0: number, u1: number, v0: number, v1: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const u = u0 + ((u1 - u0) * i) / N;
    out.push(bowlPoint(u, v0, 0.5), bowlPoint(u, v1, 1.1));
  }
  for (let j = 1; j < 6; j++) {
    const v = v0 + ((v1 - v0) * j) / 6;
    out.push(bowlPoint(u0, v, 0.8), bowlPoint(u1, v, 0.8));
  }
  return out;
}

export function framed(
  pos: THREE.Vector3,
  span: [number, number],
  aspect: number,
  o: { v0?: number; v1?: number; push?: number; top?: number; aperture?: number; near?: number } = {},
): View & { aperture: number } {
  const pts = spanPoints(span[0], span[1], o.v0 ?? 0, o.v1 ?? 1);
  const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const f = c.clone().sub(pos).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(r, f);
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  const d = new THREE.Vector3();
  for (const p of pts) {
    d.copy(p).sub(pos);
    const z = d.dot(f);
    x0 = Math.min(x0, d.dot(r) / z);
    x1 = Math.max(x1, d.dot(r) / z);
    y0 = Math.min(y0, d.dot(up) / z);
    y1 = Math.max(y1, d.dot(up) / z);
  }
  const top = o.top ?? (aspect < 1 ? FRAME.ptop : FRAME.top);
  // the half-height (tangent units) that holds the span: its width at the side margin, its height between the
  // bottom margin and the lyric's band
  const tanW = (x1 - x0) / 2 / (aspect < 1 ? FRAME.pside : FRAME.side) / aspect;
  const bottom = aspect < 1 ? FRAME.pbottom : FRAME.bottom;
  const tanH = (y1 - y0) / (top + bottom);
  const tanV = Math.max(tanW, tanH) * (1 + (FRAME.widen - 1) * (1 - (o.push ?? 1)));
  // centre: the span centred across, its top at `top` of the half-height (the lyric's band above it)
  const cx = (x0 + x1) / 2;
  const cy = y1 - top * tanV;
  const dir = f.clone().addScaledVector(r, cx).addScaledVector(up, cy).normalize();
  const dist = c.distanceTo(pos);
  const target = pos.clone().addScaledVector(dir, dist);
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanV));
  return { pos: pos.clone(), target, fov, focus: dist, near: o.near ?? 0.2, aperture: o.aperture ?? 0 };
}

/**
 * Aim a wide from pos toward `look` (its bearing), pitched so the stand's top edge at `top` (world) sits at `frac`
 * of the half-height above the frame's centre: the lyric's band stays clear of the picture in a wide.
 */
export function aimUnder(pos: THREE.Vector3, look: THREE.Vector3, top: THREE.Vector3, fov: number, frac: number): THREE.Vector3 {
  const tanV = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const d = top.clone().sub(pos);
  const eTop = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const e = eTop - Math.atan(frac * tanV);
  const b = look.clone().sub(pos);
  b.y = 0;
  b.normalize();
  const dist = pos.distanceTo(look);
  return pos.clone().add(new THREE.Vector3(b.x * Math.cos(e), Math.sin(e), b.z * Math.cos(e)).multiplyScalar(dist));
}

/** the point a stunt picture is drawn to read straight from: 16:9 the opposite stand's platform (B's cardsEye), 9:16
 *  its own aisle camera */
export const eye = (portrait: boolean, u: number) => (portrait ? aislePos(u) : cardsEye(u));
