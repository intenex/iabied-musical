import * as THREE from 'three';
import type { GdPage } from '../../../heroes/gd-book.ts';

/**
 * Builder B's camera on the book (ch1, death1, ch2, death2). A macro rig at book scale that reads a page the way
 * a reader leans over it: looking down on a point of the page, tilted toward the reader's side, a long lens so
 * the page doesn't keystone. All in world space from the page's own surface (so a shot follows the page's
 * curve); every shot is a pure function of its parameters.
 *
 *   pageShot(page, x, y, o) → { pos, target, fov, focus }   o: { w: cm of page across the frame's WIDTH;
 *                          tilt (rad from straight down toward the reader, default 0.32); yaw (rad about the page's
 *                          normal, + swings the camera to the page's right); fov (vertical, deg, default 24);
 *                          aspect (frame w / h); lift (cm the target floats above the paper) }
 *   mixShot(a, b, u)       blend two shots (positions and targets lerp, fov lerps)
 */

export interface Shot {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

export function pageShot(page: GdPage, x: number, y: number, o: { w: number; tilt?: number; yaw?: number; fov?: number; aspect: number; lift?: number }): Shot {
  const target = page.point(x, y, o.lift ?? 0);
  const n = page.point(x, y, 1).sub(page.point(x, y, 0)).normalize();
  const down = page.point(x, y - 1, 0).sub(page.point(x, y, 0)).normalize();
  const right = page.point(x + 1, y, 0).sub(page.point(x, y, 0)).normalize();
  const tilt = Math.max(0.08, o.tilt ?? 0.32);
  const yaw = o.yaw ?? 0;
  const dir = n.clone().multiplyScalar(Math.cos(tilt)).add(down.clone().multiplyScalar(Math.sin(tilt) * Math.cos(yaw))).add(right.clone().multiplyScalar(Math.sin(tilt) * Math.sin(yaw))).normalize();
  const fov = o.fov ?? 24;
  const tv = Math.tan(((fov * Math.PI) / 180) / 2);
  const dist = o.w / 2 / (tv * o.aspect);
  return { pos: target.clone().addScaledVector(dir, dist), target, fov, focus: dist };
}

export function mixShot(a: Shot, b: Shot, u: number): Shot {
  return {
    pos: a.pos.clone().lerp(b.pos, u),
    target: a.target.clone().lerp(b.target, u),
    fov: a.fov + (b.fov - a.fov) * u,
    focus: a.focus + (b.focus - a.focus) * u,
  };
}
