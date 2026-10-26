import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import type { FtPage } from '../../../heroes/ft-page.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, noise1 } from '../../../kit/anim.ts';

/** the creeps' ease (`push`): minJerk starts and ends each at rest; `(u) => u` is the old steady creep */
const PUSH_EASE: (u: number) => number = minJerk;

/**
 * Builder C's cameras on the page (v2): frame a page region (page cm) so it
 * fills the picture above the lyric band in either aspect, seen from the
 * reader's side and above; blend views; a handheld drift with kicks.
 */
export interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

export interface FrameOpts {
  /** the lens's angle off straight down, toward the reader (rad) */
  tilt?: number;
  /** turn round the target (rad; + = from the right) */
  yaw?: number;
  /** share of the frame height kept clear for the lyrics at the bottom */
  low?: number;
  /** share kept clear at the top (a caption) */
  high?: number;
  fovL?: number;
  fovP?: number;
  /** target height above the sheet (cm) */
  z?: number;
}

/** frame page region (cx, cy) w × h cm */
export function frame(page: FtPage, cin: Cinema, cx: number, cy: number, w: number, h: number, o: FrameOpts = {}): View {
  const portrait = cin.portrait;
  const fov = portrait ? o.fovP ?? 50 : o.fovL ?? 34;
  const aspect = cin.W / cin.H;
  const low = o.low ?? 0.3;
  const high = o.high ?? 0.04;
  const vf = THREE.MathUtils.degToRad(fov);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const tilt = o.tilt ?? 0.5;
  const hEff = h * Math.cos(tilt) + 0.0001;
  const dW = w / 2 / Math.tan(hf / 2);
  const dH = hEff / 2 / (Math.tan(vf / 2) * (1 - low - high));
  const d = Math.max(dW, dH);
  // aim below the region's centre so it sits in the band between `high` and `low`
  const shift = ((low - high) / 2) * 2 * Math.tan(vf / 2) * d;
  const yaw = o.yaw ?? 0;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.sin(tilt), -Math.cos(yaw) * Math.sin(tilt), Math.cos(tilt));
  const tl = new THREE.Vector3(cx, cy - (shift / Math.max(0.3, Math.cos(tilt))) * 0.9, o.z ?? 0);
  return { pos: page.point(tl.x + dir.x * d, tl.y + dir.y * d, tl.z + dir.z * d), target: page.point(tl.x, tl.y, tl.z), fov };
}

export function blend(a: View, b: View, t: number, t0: number, t1: number, ease: (u: number) => number = minJerk): View {
  const u = ease(seg(t, t0, t1));
  return { pos: a.pos.clone().lerp(b.pos, u), target: a.target.clone().lerp(b.target, u), fov: a.fov + (b.fov - a.fov) * u };
}

/** handheld: a small drift plus a downward jolt (world units) */
export function handheld(v: View, t: number, amp: number, kick = 0, seed = 0): View {
  const s = new THREE.Vector3(noise1(t * 0.9, seed) + 0.4 * noise1(t * 2.3, seed + 1), noise1(t * 0.8, seed + 2) + 0.4 * noise1(t * 2.1, seed + 3), noise1(t * 0.7, seed + 4)).multiplyScalar(amp);
  const j = new THREE.Vector3(0, -kick * 1.5, 0);
  return { pos: v.pos.clone().add(s).add(j), target: v.target.clone().add(s.multiplyScalar(0.4)), fov: v.fov };
}

export function apply(cin: Cinema, v: View, o: { aperture?: number; roll?: number; focus?: number } = {}) {
  cin.shot(v.pos, v.target, { fov: v.fov, aperture: o.aperture ?? 0.1, roll: o.roll, focus: o.focus });
}

/**
 * A slow push in by `amount` of the distance over [t0, t1] (a held framing creeping in), eased in and out (`PUSH_EASE`,
 * minJerk) so it starts and ends at rest: the user's camera direction, every shot holds still or makes one slow eased move
 * that rests (mv-1213, 2026-10-26; the linear creep ran a steady 0.5-6 px a frame into and out of its cuts).
 */
export function push(v: View, t: number, t0: number, t1: number, amount: number): View {
  const u = PUSH_EASE(seg(t, t0, Math.max(t0 + 0.05, t1)));
  return { pos: v.pos.clone().lerp(v.target, amount * u), target: v.target.clone(), fov: v.fov };
}
