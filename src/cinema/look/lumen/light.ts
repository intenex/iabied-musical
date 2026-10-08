import * as THREE from 'three';
import { FILL_LIGHTS } from './forms.ts';

/**
 * LUMEN LIGHT: lines are lit like engraving. A line point with a surface
 * normal takes the warm pendant key, the laptop's Cherenkov-blue screen and a
 * cool window rim, and gets brighter and a little thicker in the key: the
 * drawing carries the lighting. One rig per scene (set every sub-frame).
 */
export interface Rig {
  key: THREE.Vector3;
  keyCol: [number, number, number];
  /** the pendant's strength (0 = the lamp is off) */
  keyAmt: number;
  /** a second screen (Felix's phone): amt 0 = dark */
  scr2: THREE.Vector3;
  scr2Dir: THREE.Vector3;
  scr2Amt: number;
  scr: THREE.Vector3;
  scrDir: THREE.Vector3;
  scrCol: [number, number, number];
  scrAmt: number;
  rimDir: THREE.Vector3;
  rimCol: [number, number, number];
  amb: number;
}

export const RIG: Rig = {
  key: new THREE.Vector3(0, 1.6, 0),
  keyCol: [1.0, 0.78, 0.56],
  keyAmt: 1,
  scr2: new THREE.Vector3(),
  scr2Dir: new THREE.Vector3(0, 0, 1),
  scr2Amt: 0,
  scr: new THREE.Vector3(-0.2, 0.95, 0),
  scrDir: new THREE.Vector3(-1, 0.25, 0).normalize(),
  scrCol: [0.24, 0.48, 1.0],
  scrAmt: 1,
  rimDir: new THREE.Vector3(0.1, 0.35, -1).normalize(),
  rimCol: [0.55, 0.62, 0.85],
  amb: 0.3,
};

/** push the rig to the fill shaders */
export function syncFills(cam: THREE.Vector3) {
  FILL_LIGHTS.uKeyPos.value.copy(RIG.key);
  FILL_LIGHTS.uScrPos.value.copy(RIG.scr);
  FILL_LIGHTS.uScrDir.value.copy(RIG.scrDir);
  FILL_LIGHTS.uScrCol.value.setRGB(RIG.scrCol[0] * RIG.scrAmt, RIG.scrCol[1] * RIG.scrAmt, RIG.scrCol[2] * RIG.scrAmt);
  FILL_LIGHTS.uRimDir.value.copy(RIG.rimDir);
  FILL_LIGHTS.uCam.value.copy(cam);
}

/**
 * Light a polyline: per point colour multipliers (flat rgb) and width factors
 * from positions and normals (flat). `base` is the line's own colour family
 * (warm white for people); the screen's blue adds on top.
 */
export function shade(p: ArrayLike<number>, n: ArrayLike<number> | null, count: number, outC: number[], outW: number[], o: { keyK?: number; scrK?: number; rimK?: number; widthK?: number; phoneK?: number; ambK?: number } = {}) {
  outC.length = 0;
  outW.length = 0;
  const kk = o.keyK ?? 1, sk = (o.scrK ?? 1) * RIG.scrAmt, rk = o.rimK ?? 1, wk = o.widthK ?? 1, pk = o.phoneK ?? 1, ak = o.ambK ?? 1;
  for (let i = 0; i < count; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    let nx = 0, ny = 1, nz = 0;
    if (n) {
      nx = n[i * 3]; ny = n[i * 3 + 1]; nz = n[i * 3 + 2];
    }
    // key: the pendant
    let lx = RIG.key.x - x, ly = RIG.key.y - y, lz = RIG.key.z - z;
    const dk = Math.hypot(lx, ly, lz) || 1;
    lx /= dk; ly /= dk; lz /= dk;
    const key = n ? Math.max(0, nx * lx + ny * ly + nz * lz) : 0.6;
    const fall = 1 / (1 + dk * dk * 0.35);
    // screen: a soft area light facing scrDir
    let sx = RIG.scr.x - x, sy = RIG.scr.y - y, sz = RIG.scr.z - z;
    const ds = Math.hypot(sx, sy, sz) || 1;
    sx /= ds; sy /= ds; sz /= ds;
    const face = Math.max(0, -(RIG.scrDir.x * sx + RIG.scrDir.y * sy + RIG.scrDir.z * sz));
    const scr = (n ? Math.max(0, nx * sx + ny * sy + nz * sz) : 0.6) * face / (1 + ds * ds * 4);
    // the phone (when it's up): small and close, its light falls off fast; it's blue whoever it lights
    let ph = 0;
    if (RIG.scr2Amt > 0) {
      let qx = RIG.scr2.x - x, qy = RIG.scr2.y - y, qz = RIG.scr2.z - z;
      const dq = Math.hypot(qx, qy, qz) || 1;
      qx /= dq; qy /= dq; qz /= dq;
      const f2 = Math.max(0, -(RIG.scr2Dir.x * qx + RIG.scr2Dir.y * qy + RIG.scr2Dir.z * qz));
      ph = (n ? Math.max(0, nx * qx + ny * qy + nz * qz) * 0.85 + 0.15 : 0.6) * f2 * RIG.scr2Amt * 2.2 * pk / (1 + dq * dq * 14);
    }
    const rim = n ? Math.max(0, nx * RIG.rimDir.x + ny * RIG.rimDir.y + nz * RIG.rimDir.z) : 0;
    // the screens' light competes with the warm: where it's strong the warm recedes
    const blue = scr * sk + ph;
    const s2 = Math.min(1, blue * 2.4);
    const k = (RIG.amb * ak + key * fall * 1.25 * kk * RIG.keyAmt) * (1 - 0.7 * s2);
    outC.push(
      RIG.keyCol[0] * k + RIG.scrCol[0] * blue * 4.2 + RIG.rimCol[0] * rim * 0.35 * rk,
      RIG.keyCol[1] * k + RIG.scrCol[1] * blue * 4.2 + RIG.rimCol[1] * rim * 0.35 * rk,
      RIG.keyCol[2] * k + RIG.scrCol[2] * blue * 4.2 + RIG.rimCol[2] * rim * 0.35 * rk,
    );
    outW.push(1 + ((key * fall * 1.5 * kk * RIG.keyAmt + blue * 1.2) - 0.45 * RIG.keyAmt) * 0.45 * wk);
  }
}
