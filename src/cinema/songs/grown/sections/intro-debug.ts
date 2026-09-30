import type { Cinema } from '../../../cinema.ts';

/** look-dev only: ?dbgcam=x,y,z,tx,ty,tz[,fov[,aperture]] overrides the camera */
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const cam = q.get('dbgcam')?.split(',').map(Number);
export function debugCam(cin: Cinema) {
  if (!cam || cam.length < 6) return false;
  cin.shot({ x: cam[0], y: cam[1], z: cam[2] }, { x: cam[3], y: cam[4], z: cam[5] }, { fov: cam[6] ?? 35, aperture: cam[7] ?? 0 });
  return true;
}
export const dbg = (k: string) => q.get(k);
