import * as THREE from 'three';
import { bowlPoint } from '../../../heroes/sd-stadium.ts';

/** small camera helpers for B's chorus shots (eased moves; pure functions) */
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** ease in-out (smootherstep) on 0..1 */
export const ease = (x: number) => {
  const u = clamp01(x);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);

/**
 * The money shot with headroom: A's VIEWS.opposite (a long lens from the opposite stand's camera platform), its target
 * raised by `headroom` of the frame's height so the far stand sits lower and the dark sky above the rim is free for
 * the lyrics (never over the stunt's picture).
 */
export function withHeadroom(v: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }, headroom: number) {
  const d = v.pos.distanceTo(v.target);
  const H = 2 * d * Math.tan(THREE.MathUtils.degToRad(v.fov) / 2);
  return { pos: v.pos, target: v.target.clone().add(new THREE.Vector3(0, headroom * H, 0)), fov: v.fov };
}
/** rotate a point about the bowl's vertical axis (degrees) */
export function aboutAxis(p: THREE.Vector3, deg: number) {
  return p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(deg));
}

/**
 * THE MONEY SHOT for B's choruses: A's VIEWS.opposite at the far stand, with headroom for the lyrics. In 9:16 the
 * camera climbs to the opposite stand's upper rows and widens, so the far stand's picture (laid out over the middle
 * 80% of the straight) still fits across the narrow frame: the stand a band across the middle, the sky above it.
 */
export function moneyShot(VIEWS: { opposite: (o: { u?: number; v?: number; portrait?: boolean; fov?: number; from?: { u?: number; v?: number; lift?: number } }) => { pos: THREE.Vector3; target: THREE.Vector3; fov: number } }, o: { u: number; portrait: boolean; fov?: number; fovP?: number; from?: { u?: number; v?: number; lift?: number }; headroom?: number }) {
  if (!o.portrait) return withHeadroom(VIEWS.opposite({ u: o.u, portrait: false, fov: o.fov, from: o.from }), o.headroom ?? 0.085);
  // 9:16: from high in the opposite stand, wide enough that the far stand's pictures (the middle of the straight,
  // b-pics CONTENT) fit across the narrow frame; the stand a band across the middle, the lines in the sky over it
  const v = VIEWS.opposite({ u: o.u, portrait: true, fov: o.fovP ?? 50, from: { u: o.from?.u, v: 0.84, lift: 3 } });
  const a = bowlPoint(FAR_STAND[0], 0.46, 0.8),
    b = bowlPoint(FAR_STAND[1], 0.46, 0.8);
  const d = v.pos.distanceTo(a.clone().lerp(b, 0.5));
  const hfov = 2 * Math.atan(a.distanceTo(b) / 2 / d) * 1.08;
  const vfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hfov / 2) * (16 / 9)));
  return withHeadroom({ ...v, fov: Math.max(o.fovP ?? 50, vfov) }, -0.03);
}
/** the far stand's pictures span this u range (FAR_U shrunk to b-pics CONTENT): what a 9:16 money shot must fit */
const FAR_STAND: [number, number] = [0.16 + 0.18 * 0.1, 0.34 - 0.18 * 0.1];

/**
 * The chant's kick on the camera: a short angular jolt (radians, decaying over `tau` s) on each of the given hits (the
 * chant's "down!"s), handheld-shaped. Call after cin.shot(); keep it small on long lenses.
 */
export function chantKick(cam: THREE.Camera, t: number, hits: number[], amp = 0.0028, tau = 0.16) {
  let k = 0;
  for (const h of hits) if (t >= h) k = Math.max(k, Math.exp(-(t - h) / tau));
  if (k < 1e-3) return;
  const n = (x: number, s: number) => Math.sin(x * 37.1 + s) * 0.6 + Math.sin(x * 61.7 + s * 2.3) * 0.4;
  cam.rotateX(n(t, 1.3) * amp * k);
  cam.rotateY(n(t, 4.1) * amp * k);
}
