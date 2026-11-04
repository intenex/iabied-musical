import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { mkCanvas, mkTexture, fbm2, rng } from './e-art.ts';

/**
 * THE BURNED SCREEN (builder E; the final). The film caught in the gate on "no second ship" (D's bridge) and the
 * fire got out into the house: the screen it was projected on hangs scorched, with a ragged hole burned through its
 * middle, its edges charred black and glowing with a rim of embers, flames showing through from the stage behind.
 * A plane laid just in front of A's screen (A's own stays dark): cloth colour with brown scorch, the hole cut out
 * (alpha), an emissive rim that breathes.
 *
 *   const s = new BurnedScreen(cin, w, h)   group.add(s.mesh)   s.update(t, glow)
 */
export const BURN = {
  /** the hole's centre (0..1 of the screen, from the top-left) and radius (fraction of the screen's height): placed so
   *  that from the stalls (F0) his head sits inside it, haloed by the fire beyond */
  cx: 0.59,
  cy: 0.77,
  r: 0.2,
  /** how ragged the edge is (0..1) */
  ragged: 0.5,
};

/** (mv7 w11) the soot on the screen: where (0..1 down the screen) the floor fire's soot starts, how black it gets
 *  at the bottom, and the plume from the hole (its strength and how fast it widens as it climbs) */
export const SOOT = {
  below: 0.45,
  amount: 0.85,
  plume: 0.6,
  plumeSpread: 1.2,
  /** (mv7 w12) the smoke layer: the hot smoke pooled under the flies has blackened the screen's top, down to a ragged,
   *  billowing smoke line (`top`, 0..1 down the screen) at its blackest at the top edge (`topAmount`) */
  top: 0.3,
  topAmount: 0.8,
  /** (mv7 w12) tongues of soot climbing the screen from the floor fire: how wide (px of the 1024 texture), how high the
   *  tallest reach (0..1 of the screen from its foot), how black */
  tongueW: 34,
  reach: 0.78,
  tongueAmount: 0.55,
};
/** (mv7 w12) the cloth, so the big screen reads as a sewn, hung cloth in the fire's raking light: `seams` horizontal
 *  panels (a sewn seam between each, a ridge that catches soot), the weave and the heat's puckering round the hole
 *  as a bump (`bump` its strength: 0 a flat plane) */
export const CLOTH = { seams: 4, seamSoot: 0.12, bump: 1.6, pucker: 1.0 };

export class BurnedScreen {
  readonly mesh: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial;
  constructor(cin: Cinema, w: number, h: number) {
    const W = 1024, H = Math.round((1024 * h) / w);
    const [cv, c] = mkCanvas(W, H);
    const [ev, e] = mkCanvas(W, H);
    const [bv, bc] = mkCanvas(W, H);
    const img = c.createImageData(W, H);
    const em = e.createImageData(W, H);
    const bm = bc.createImageData(W, H);
    const R = rng(77);
    void R;
    const cx = BURN.cx * W, cy = BURN.cy * H, r0 = BURN.r * H;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x - cx, dy = y - cy;
        const a = Math.atan2(dy, dx);
        // the burn's edge: a circle made ragged by noise along its angle and a finer crackle
        const edge = r0 * (1 + BURN.ragged * 0.55 * (fbm2(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5, 4) - 0.5) * 2 + 0.08 * (fbm2(x / 14, y / 14, 2) - 0.5));
        const d = Math.hypot(dx, dy) - edge; // < 0 inside the hole
        const i = (y * W + x) * 4;
        // cloth: a grey-silver screen (aluminium-painted cloth), mottled, darker toward its edges
        const mott = 0.82 + 0.18 * fbm2(x / 90, y / 90, 3);
        let r = 118 * mott, g = 116 * mott, b = 112 * mott;
        // scorch: brown → black approaching the hole, with smoke streaks rising from it
        const smoke = Math.max(0, 1 - Math.max(0, d) / (r0 * 0.9)) + 0.35 * Math.max(0, 1 - Math.abs(dx) / (r0 * 1.3)) * Math.max(0, (cy - y) / H) * (0.6 + fbm2(x / 30, y / 60, 3));
        const sc = Math.min(1, smoke);
        const brown = [96, 58, 30];
        r = r * (1 - sc) + brown[0] * sc * (1 - sc * 0.8);
        g = g * (1 - sc) + brown[1] * sc * (1 - sc * 0.8);
        b = b * (1 - sc) + brown[2] * sc * (1 - sc * 0.8);
        // (mv7 w11) SOOT: the screen hangs over a burning stage. The floor fire's smoke has blackened its lower part
        // in tongues that climb (ragged, streaked upward), and a plume of soot widens up from the hole
        const yf = y / H;
        const fs = fbm2(x / 60, y / 140, 4);
        const sootB = Math.min(1, Math.max(0, (yf - SOOT.below) / (1 - SOOT.below) + (fs - 0.5) * 0.9)) ** 1.3;
        const up = Math.max(0, (cy - y) / H);
        const wPl = r0 * (1.0 + up * SOOT.plumeSpread * 3);
        const plume = Math.max(0, 1 - Math.abs(dx + (fbm2(y / 90, 3, 2) - 0.5) * r0) / wPl) * Math.min(1, up * 6) * (1 - up * 0.9) * (0.5 + fbm2(x / 40, y / 90, 3));
        // (mv7 w12) the smoke line at the top: ragged lobes, blackest against the top edge
        const line = SOOT.top * (1 + (fbm2(x / 70, 1.3, 3) - 0.5) * 0.9 + (fbm2(x / 18, y / 30, 2) - 0.5) * 0.25);
        const topS = Math.max(0, Math.min(1, (line - yf) / (line * 0.75))) ** 0.7;
        // (mv7 w12) tongues climbing from the floor fire: soft upright streaks of soot, each with its own height,
        // fading as they climb (straight up: a width that changed with height bent them into wood grain)
        const lr = SOOT.reach * (0.45 + 0.55 * fbm2(x / (SOOT.tongueW * 2.6), 7.7, 2));
        const hgt = Math.max(0, Math.min(1, (yf - (1 - lr)) / (lr * 0.7)));
        const tn = fbm2(x / SOOT.tongueW + (fbm2(y / 160, 2.1, 2) - 0.5) * 0.3, y / 420, 3);
        const tongue = Math.max(0, Math.min(1, (tn - 0.6 + 0.2 * hgt) / 0.28)) * hgt;
        // (mv7 w12) the seams catch soot: a dark thread along each
        const sp = (yf * CLOTH.seams) % 1;
        const seamD = Math.min(sp, 1 - sp) * H / CLOTH.seams; // px to the nearest seam
        const seam = yf > 0.02 && yf < 0.98 ? Math.max(0, 1 - seamD / 2.2) : 0;
        const soot = Math.min(1, sootB * SOOT.amount + plume * SOOT.plume + topS * SOOT.topAmount + tongue * SOOT.tongueAmount + seam * CLOTH.seamSoot);
        r = r * (1 - soot) + 26 * soot;
        g = g * (1 - soot) + 22 * soot;
        b = b * (1 - soot) + 19 * soot;
        const char = Math.max(0, 1 - Math.max(0, d) / 10);
        r *= 1 - char * 0.9;
        g *= 1 - char * 0.9;
        b *= 1 - char * 0.9;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = d < 0 ? 0 : 255;
        // the ember rim: a thin glowing band just outside the hole, broken by noise
        const rim = d >= 0 && d < 9 ? (1 - d / 9) * (0.4 + 0.6 * fbm2(x / 8, y / 8, 3)) : 0;
        em.data[i] = 255 * rim;
        em.data[i + 1] = 120 * rim;
        em.data[i + 2] = 30 * rim;
        em.data[i + 3] = 255;
        // (mv7 w12) the cloth's relief: the weave, a raised seam, and the heat's puckering in folds radiating from the hole
        const weave = 0.5 * ((x & 1) ^ (y & 1)) + 0.5 * fbm2(x / 3, y / 3, 1);
        const seamR = Math.max(0, 1 - seamD / 3.5);
        const near = Math.max(0, 1 - Math.max(0, d) / (r0 * 1.1));
        const pucker = near * near * Math.sin(a * 23 + fbm2(Math.cos(a) * 3, Math.sin(a) * 3, 2) * 3) * CLOTH.pucker;
        const bv0 = 128 + weave * 18 + seamR * 60 + pucker * 50 + (fbm2(x / 120, y / 400, 2) - 0.5) * 16;
        bm.data[i] = bm.data[i + 1] = bm.data[i + 2] = Math.max(0, Math.min(255, bv0));
        bm.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    e.putImageData(em, 0, 0);
    bc.putImageData(bm, 0, 0);
    this.mat = new THREE.MeshStandardMaterial({
      map: mkTexture(cv),
      emissiveMap: mkTexture(ev),
      emissive: new THREE.Color('#ffffff'),
      emissiveIntensity: 2,
      bumpMap: mkTexture(bv, false),
      bumpScale: CLOTH.bump,
      alphaTest: 0.5,
      roughness: 0.85,
      metalness: 0,
      envMap: cin.envMap,
      envMapIntensity: 0.05,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat);
  }
  /** the hole's centre in the plane's local frame (m) */
  holeLocal(w: number, h: number) {
    return new THREE.Vector3((BURN.cx - 0.5) * w, (0.5 - BURN.cy) * h, 0);
  }
  update(t: number, glow = 1) {
    this.mat.emissiveIntensity = glow * (2.2 + 0.8 * Math.sin(t * 7.3) * Math.sin(t * 3.1));
  }
}
