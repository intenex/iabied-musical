import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { PHONE, UI, type MnPhone } from '../../../heroes/mn-phone.ts';

/**
 * A CLOSE LENS ON THE PHONE (builder E; final.ts and outro.ts). A's
 * phone.framing('macro') is a true macro (12 mm working distance) for the
 * subpixels; for reading the UI up close we want a normal lens from further
 * back, so the hand round the phone isn't blown up by a wide angle.
 *
 *   phoneShot(cin, phone, { u, v, size, fov, right, align, aperture, t })   (phoneCamera: the same camera, unposed)
 *     u, v      the screen point at the frame's centre (0..1, v down)
 *     size      visible screen height in UI points (844 = the whole screen)
 *     fov       the lens (degrees, vertical)
 *     right     in 16:9, move the phone this fraction of the frame width to the right (room for the read-along)
 *     align     0..1 how much to roll the camera so the screen's up reads vertical (1 = square to the frame)
 */
export interface PhoneShotOpts {
  u?: number;
  v?: number;
  size: number;
  fov?: number;
  right?: number;
  align?: number;
  aperture?: number;
  t?: number;
}

/** the camera phoneShot would pose (nothing is moved): for placing things in a shot's frame */
export function phoneCamera(cin: Cinema, phone: MnPhone, o: PhoneShotOpts) {
  const fov = o.fov ?? 30;
  // framed on the phone's REST pose: the camera holds still while the phone floats and buzzes in the hand
  const target = phone.restPoint(o.u ?? 0.5, o.v ?? 0.5);
  const n = phone.restNormal();
  const visH = (o.size / UI.h) * PHONE.screenH;
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const pos = target.clone().addScaledVector(n, dist);
  // the camera's basis as cin.shot builds it (world up), and the roll that squares the screen's up to the frame
  const fwd = target.clone().sub(pos).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const camUp = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const su = phone.restUp();
  const roll = Math.atan2(-su.dot(right), su.dot(camUp)) * (o.align ?? 1);
  // shift the subject sideways (in the rolled frame)
  if (o.right && !cin.portrait) {
    const visW = visH * (cin.W / cin.H);
    const r2 = right.clone().multiplyScalar(Math.cos(roll)).addScaledVector(camUp, Math.sin(roll));
    const off = r2.multiplyScalar(-o.right * visW);
    pos.add(off);
    target.add(off);
  }
  return { pos, target, dist, fov, roll, aperture: o.aperture ?? dist * 0.006 };
}

export function phoneShot(cin: Cinema, phone: MnPhone, o: PhoneShotOpts) {
  const c = phoneCamera(cin, phone, o);
  cin.shot(c.pos, c.target, { fov: c.fov, focus: c.dist, aperture: c.aperture, roll: c.roll });
  return c;
}
