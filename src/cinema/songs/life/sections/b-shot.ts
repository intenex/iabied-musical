import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { panelFrame, panelPoint } from '../../../heroes/wl-hall.ts';
import { minJerk } from '../../../kit/motion.ts';

/**
 * Builder B's camera helpers for shots of the hanging (v2, ch1). A shot frames a REGION of a panel (panel-local
 * metres: centre x, y, width, height) square-on, so it fits inside the frame above the lyric tape in either
 * aspect; moves interpolate regions with an ease. Fixed points only (never the live camera).
 */

export interface Region {
  panel: string;
  /** centre (panel-local m) and the size that must fit */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShotOpts {
  /** vertical field of view, landscape / portrait (deg) */
  fov?: number;
  pfov?: number;
  /** how much of the frame's width / height the region may use */
  fillW?: number;
  fillH?: number;
  /** where the region's centre sits, as a fraction of the frame height from the top (the lyric tape is low) */
  top?: number;
  /** look slightly along the cloth: the eye sits this far east (m, + east) of the target, at the same distance */
  side?: number;
  /** the same as a fraction of the camera's distance (an oblique view that scales with the shot; + from the east) */
  sideK?: number;
  /** raise the eye (m) and look down a touch */
  rise?: number;
  aperture?: number;
  /** in 9:16 the region's width is scaled by this (a tall frame shows less cloth; 0.5 keeps the stitches near the
   * landscape size while keeping half the scene; default PORTRAIT_W) */
  portraitW?: number;
}

/** in 9:16 a region keeps this share of its width (the cloth then fills more of the tall frame) */
export const PORTRAIT_W = 0.38;

const tmp = new THREE.Vector3();
/** the camera pose that frames a region (see Region) */
export function regionPose(cin: Cinema, r: Region, o: ShotOpts = {}) {
  const fov = cin.portrait ? o.pfov ?? 46 : o.fov ?? 30;
  const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const fw = o.fillW ?? 0.92, fh = o.fillH ?? 0.72;
  const rw = cin.portrait ? r.w * (o.portraitW ?? PORTRAIT_W) : r.w;
  const d = Math.max(rw / (fw * 2 * t * cin.aspect), r.h / (fh * 2 * t));
  const Hvis = 2 * d * t;
  const top = o.top ?? 0.4;
  const f = panelFrame(r.panel);
  // the region's centre on the cloth, then the aim point below it so the centre sits `top` down the frame
  const c = panelPoint(r.panel, r.x, r.y, new THREE.Vector3());
  const target = c.clone().add(tmp.set(0, -(0.5 - top) * Hvis, 0));
  const pos = target.clone().addScaledVector(f.normal, d).addScaledVector(f.right, (o.side ?? 0) + (o.sideK ?? 0) * d).add(tmp.set(0, o.rise ?? 0, 0));
  return { pos, target, fov, focus: pos.distanceTo(c), aperture: o.aperture ?? 0.0018, subject: c, normal: f.normal.clone() };
}

/** the last shot's subject (the region's centre on the cloth) and its normal: hallGrade's exposure meter */
export const METER = { p: new THREE.Vector3(), n: new THREE.Vector3(0, 0, 1) };

/** ease between two regions over [t0, t1] (min-jerk) */
export function lerpRegion(a: Region, b: Region, t: number, t0: number, t1: number): Region {
  const u = t <= t0 ? 0 : t >= t1 ? 1 : minJerk((t - t0) / (t1 - t0));
  return { panel: a.panel, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w: a.w + (b.w - a.w) * u, h: a.h + (b.h - a.h) * u };
}

/** pose the camera on a region */
export function shootRegion(cin: Cinema, r: Region, o: ShotOpts = {}) {
  const p = regionPose(cin, r, o);
  cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: p.aperture });
  METER.p.copy(p.subject);
  METER.n.copy(p.normal);
  return p;
}

/** the index of the shot playing at frame time t (shots start at their t0, in order) */
export function shotAt(starts: number[], t: number) {
  let k = 0;
  for (let i = 0; i < starts.length; i++) if (t >= starts[i]) k = i;
  return k;
}
