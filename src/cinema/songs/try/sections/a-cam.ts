import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { FtPage } from '../../../heroes/ft-page.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, noise1 } from '../../../kit/anim.ts';

/** the creeps' ease (`push`): minJerk starts and ends each at rest; `(u) => u` is the old steady creep */
const PUSH_EASE: (u: number) => number = minJerk;

/**
 * Builder A's camera helpers for shots on the page: frame a page region (page
 * cm) so it fills the picture above the lyric band in either aspect, from the
 * front and above (tilt = the lens's angle off straight down, toward the
 * reader), and blend between two framings.
 */

export interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

/**
 * Frame region (cx, cy, w × h page cm). `tilt` rad from straight down (0.55 ≈ 31°),
 * `yaw` rad turns the camera round the target, `low` = fraction of the frame
 * height kept for the lyrics at the bottom (the region sits above it), `fov`
 * per aspect, `z` = target height above the sheet.
 */
export function region(page: FtPage, cin: Cinema, cx: number, cy: number, w: number, h: number, o: { tilt?: number; yaw?: number; low?: number; fovL?: number; fovP?: number; z?: number; roll?: number } = {}): View {
  const portrait = cin.portrait;
  const fov = portrait ? o.fovP ?? 50 : o.fovL ?? 34;
  const aspect = cin.W / cin.H;
  const low = o.low ?? 0.36;
  const vf = THREE.MathUtils.degToRad(fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  // distance to fit the region (the vertical extent foreshortens with tilt)
  const tilt = o.tilt ?? 0.55;
  const hEff = h * Math.cos(tilt) + 0.0001;
  const dW = w / 2 / Math.tan(hf / 2);
  const dH = hEff / 2 / (Math.tan(vf / 2) * (1 - low));
  const d = Math.max(dW, dH);
  // shift the aim down so the region sits above the lyric band
  const shift = (low / 2) * 2 * Math.tan(vf / 2) * d;
  const yaw = o.yaw ?? 0;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.sin(tilt), -Math.cos(yaw) * Math.sin(tilt), Math.cos(tilt));
  const tgtLocal = new THREE.Vector3(cx, cy - shift / Math.max(0.3, Math.cos(tilt)) * 0.9, o.z ?? 0);
  const target = page.point(tgtLocal.x, tgtLocal.y, tgtLocal.z);
  const pos = page.point(tgtLocal.x + dir.x * d, tgtLocal.y + dir.y * d, tgtLocal.z + dir.z * d);
  return { pos, target, fov };
}

/** blend two views (minJerk over [t0, t1]) */
export function blend(a: View, b: View, t: number, t0: number, t1: number): View {
  const u = minJerk(seg(t, t0, t1));
  return { pos: a.pos.clone().lerp(b.pos, u), target: a.target.clone().lerp(b.target, u), fov: a.fov + (b.fov - a.fov) * u };
}

/**
 * A slow push in by `amount` of the distance over [t0, t1] (a held framing creeping in), eased in and out (`PUSH_EASE`,
 * minJerk) so it starts and ends at rest: the user's camera direction, every shot holds still or makes one slow eased move
 * that rests (mv-1213, 2026-10-26; the linear creep ran a steady 0.5-6 px a frame into and out of its cuts).
 */
export function push(v: View, t: number, t0: number, t1: number, amount: number): View {
  const u = PUSH_EASE(seg(t, t0, t1));
  return { pos: v.pos.clone().lerp(v.target, amount * u), target: v.target.clone(), fov: v.fov };
}

/** handheld: a small noise drift plus a kick-driven jolt (world cm) */
export function handheld(v: View, t: number, amp: number, kick = 0, seed = 0): View {
  const s = new THREE.Vector3(noise1(t * 0.9, seed) + 0.4 * noise1(t * 2.3, seed + 1), noise1(t * 0.8, seed + 2) + 0.4 * noise1(t * 2.1, seed + 3), noise1(t * 0.7, seed + 4)).multiplyScalar(amp);
  const j = new THREE.Vector3(0, -kick * amp * 1.5, 0);
  return { pos: v.pos.clone().add(s).add(j), target: v.target.clone().add(s.multiplyScalar(0.4)), fov: v.fov };
}

export function apply(cin: Cinema, v: View, o: { aperture?: number; roll?: number; focus?: number } = {}) {
  cin.shot(v.pos, v.target, { fov: v.fov, aperture: o.aperture ?? 0.12, roll: o.roll, focus: o.focus });
}

/**
 * A crash zoom on the beat: the lens punches toward the target by `amount` of the distance (and narrows
 * the fov a touch) as `k` (0..1, e.g. the kick's pulse or a stamp's impact) fires, then springs back.
 */
export function punch(v: View, k: number, amount = 0.06): View {
  if (k <= 0) return v;
  return { pos: v.pos.clone().lerp(v.target, amount * k), target: v.target.clone(), fov: v.fov * (1 - 0.35 * amount * k) };
}

/** cut-on-the-beat camera: the view at index i of `views` keyed by start times `at` (ascending), each
 *  arriving with a fast whip (`whip` s, minJerk) from the one before */
export function whips(views: (() => View)[], at: number[], t: number, whip = 0.14): View {
  let i = 0;
  while (i + 1 < at.length && t >= at[i + 1]) i++;
  const cur = views[i]();
  if (i === 0) return cur;
  return blend(views[i - 1](), cur, t, at[i], at[i] + whip);
}

/**
 * Hard cuts between held framings (the polish pass: no whips). `views[i]` is on screen from `at[i]` to `at[i + 1]`
 * (ascending; `at` has one more entry than `views`, the last being the end), chosen by the FRAME's time `ft` so a cut
 * never straddles a frame; inside its window each framing creeps in by `creep` of its distance on the sub-frame time
 * `t` (a slow, steady push).
 */
export function cuts(views: (() => View)[], at: number[], ft: number, t: number, creep = 0.05): View {
  let i = 0;
  while (i + 1 < views.length && ft >= at[i + 1]) i++;
  return push(views[i](), t, at[i], Math.max(at[i] + 0.05, at[i + 1] ?? at[i] + 1), creep);
}

