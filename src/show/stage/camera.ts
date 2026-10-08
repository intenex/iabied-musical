import * as THREE from 'three';
import type { ShotCue } from '../director.ts';

/**
 * THE CAMERA GRAMMAR every look can share: given the Director's shot and where
 * the heads are, where does the camera go? Looks pass their own wide camera
 * (it fixes which side of the eye-line the coverage lives on: the 180° rule)
 * and may adjust the result (lens, height) to taste.
 *
 *   const c = frameShot(shot, heads, { wide, portrait, scale })
 *   cin.shot(c.pos, c.target, { fov: c.fov, focus: c.focus, aperture })
 *
 * Units are the look's world units; `scale` is a head height (m) so the
 * framings work for a miniature or a life-size set alike.
 */

export interface CamPose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

export interface FrameOpts {
  /** the look's master wide (and establishing) camera */
  wide: CamPose;
  /** an optional tighter two-shot; default: derived from the heads */
  two?: CamPose;
  portrait: boolean;
  /** a head's height in world units (≈0.23 m life-size) */
  scale: number;
  /** a slow drift (s) so held shots breathe; default on */
  drift?: boolean;
  t?: number;
}

const V = () => new THREE.Vector3();

/** the camera for a shot (u = 0..1 through it drives the push-in) */
export function frameShot(shot: ShotCue & { u: number }, heads: Record<string, THREE.Vector3>, o: FrameOpts): CamPose {
  const push = shot.push * smooth(shot.u);
  const ids = Object.keys(heads);
  const subj = shot.subject && heads[shot.subject] ? shot.subject : ids[0];
  const other = shot.other && heads[shot.other] ? shot.other : ids.find((i) => i !== subj);
  const H = o.scale;
  let pose: CamPose;
  switch (shot.kind) {
    case 'establish':
    case 'wide': {
      pose = clone(o.wide);
      break;
    }
    case 'two': {
      if (o.two) pose = clone(o.two);
      else {
        const a = heads[subj!];
        const b = other ? heads[other] : a;
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const span = a.distanceTo(b) + H * 2.2;
        const side = sideOfLine(a, b, o.wide.pos);
        const dist = (span / 2 / Math.tan(((o.portrait ? 30 : 22) * Math.PI) / 180)) * 1.1;
        const pos = mid.clone().addScaledVector(side, dist).add(new THREE.Vector3(0, H * 0.35, 0));
        pose = { pos, target: mid.clone().add(new THREE.Vector3(0, -H * 0.15, 0)), fov: o.portrait ? 56 : 38, focus: dist };
      }
      break;
    }
    default: {
      // single / close / ots on the subject, from the wide camera's side of the eye-line
      const a = heads[subj!];
      const b = other ? heads[other] : a.clone().add(new THREE.Vector3(0, 0, 1));
      const side = sideOfLine(a, b, o.wide.pos);
      const toOther = b.clone().sub(a).setY(0).normalize();
      const close = shot.kind === 'close';
      const ots = shot.kind === 'ots';
      // the camera sits near the other's eye-line, swung toward the wide side
      const swing = ots ? 0.32 : close ? 0.55 : 0.75;
      const dir = toOther.clone().multiplyScalar(1 - swing).addScaledVector(side, swing).normalize();
      const dist = H * (close ? 3.2 : ots ? 6.0 : 4.6) * (o.portrait ? 1.25 : 1);
      const pos = a.clone().addScaledVector(dir, dist).add(new THREE.Vector3(0, H * (ots ? 0.25 : 0.12), 0));
      if (ots) pos.addScaledVector(side.clone().negate(), H * 0.6);
      const target = a.clone().add(new THREE.Vector3(0, -H * (close ? 0.1 : 0.35), 0));
      // keep the face off-centre toward the other (lead room) in landscape
      if (!o.portrait) target.addScaledVector(toOther, H * 0.35 * (ots ? -1 : 1));
      pose = { pos, target, fov: close ? 30 : ots ? 34 : 32, focus: dist };
      break;
    }
  }
  // push-in: move toward the target by up to 18% of the distance
  if (push > 0) {
    const d = pose.target.clone().sub(pose.pos);
    pose.pos.addScaledVector(d, 0.18 * push);
    pose.focus = pose.pos.distanceTo(pose.target);
  }
  if (o.drift !== false && o.t !== undefined) {
    const k = H * 0.04;
    pose.pos.x += Math.sin(o.t * 0.31) * k;
    pose.pos.y += Math.sin(o.t * 0.23 + 1.3) * k * 0.6;
  }
  return pose;
}

/** unit vector perpendicular to a→b (horizontal), pointing to the side `ref` is on */
export function sideOfLine(a: THREE.Vector3, b: THREE.Vector3, ref: THREE.Vector3): THREE.Vector3 {
  const ab = b.clone().sub(a).setY(0);
  const n = new THREE.Vector3(-ab.z, 0, ab.x).normalize();
  const mid = a.clone().add(b).multiplyScalar(0.5);
  if (ref.clone().sub(mid).dot(n) < 0) n.negate();
  return n;
}

function clone(p: CamPose): CamPose {
  return { pos: p.pos.clone(), target: p.target.clone(), fov: p.fov, focus: p.focus };
}
function smooth(u: number) {
  return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
}
export { V };
