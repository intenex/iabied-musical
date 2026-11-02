import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { colonize, scatter, GrowthMesh, GrowthPoints, type Tree } from '../../../heroes/growth.ts';

/**
 * THE GROWN TANGLE (builder C, v2 S8; No. 03's grown organism, here on the
 * page). "AI is grown, not built": a tangle of blue light grows out of the
 * paper over the AFTER side, through and over the four probe reports. It is
 * grown by space colonization (heroes/growth.ts): nobody drew its branches,
 * nobody could list its parts. Page-local cm.
 *
 *   const g = buildTangle(cin);  page.sheet.add(g.group);
 *   g.update(t, grow 0..1, glow)
 */
/**
 * The tangle's look (sweep 7: it read as a pale wire blob, every strand glowing the same washed blue). Now a dark,
 * glassy navy body lit by the lamp (`line` bands, `rim` light), the glow inside it: `emit` (the young growth),
 * `signal` (pulses racing out from the roots at `sigSpeed`), `tips` (the hot growing ends); `points` = the size of
 * the sparks on it, `act` their activity; `light` = its blue light on the cards, from `lightZ` cm over the mound's
 * middle (sweep 7, fourth pass: at 3.6 cm the light made a pale hot spot on the cards under the dense strands, the
 * haze over the tangle's centre in the wides; raised, the same blue lies evenly across the cards).
 */
export const TANGLE_LOOK = {
  base: [0.006, 0.014, 0.045] as [number, number, number],
  line: [0.3, 0.42, 0.75] as [number, number, number],
  rim: [0.1, 0.3, 1.5] as [number, number, number],
  lineAmt: 0.45,
  rings: 2,
  emit: 0.42,
  signal: 2.6,
  sigSpeed: 6,
  tips: 9,
  points: 13,
  act: 0.25,
  light: 45,
  lightZ: 10,
};

export interface Tangle {
  group: THREE.Group;
  light: THREE.PointLight;
  update(t: number, grow: number, glow: number): void;
}

export function buildTangle(cin: Cinema, o: { x0: number; x1: number; y0: number; y1: number; h: number }): Tangle {
  const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
  const rx = (o.x1 - o.x0) / 2, ry = (o.y1 - o.y0) / 2;
  // a low mound of attractors over the right half of the page
  const inside = (x: number, y: number, z: number) => {
    const qx = (x - cx) / rx, qy = (y - cy) / ry;
    const r2 = qx * qx + qy * qy;
    if (r2 > 1) return false;
    const top = o.h * (1 - r2) * (0.75 + 0.25 * Math.sin(x * 0.9 + y * 0.6));
    return z > 0.25 && z < top + 0.4;
  };
  const att = scatter(11000, new THREE.Box3(new THREE.Vector3(o.x0, o.y0, 0), new THREE.Vector3(o.x1, o.y1, o.h + 0.5)), inside, 11);
  const roots: [number, number, number][] = [
    [o.x0 + 1.2, cy - ry * 0.45, 0.05],
    [o.x0 + 0.8, cy + ry * 0.35, 0.05],
    [cx + rx * 0.3, o.y0 + 1.5, 0.05],
  ];
  const tree: Tree = colonize({ attractors: att, roots, influence: 2.4, kill: 0.42, step: 0.16, rTip: 0.02, rMax: 0.3, rExp: 2.2, jitter: 0.3, seed: 13, maxNodes: 40000 });
  const mesh = new GrowthMesh(tree, { rings: 7, rTipMin: 0.35, cher: 0x3d7bff, line: 0xdfe8ff, base: 0x0b1a44 }, 6);
  const L = TANGLE_LOOK;
  const u = mesh.u;
  u.uFogD.value = 0.0;
  u.uSway.value = 0.06;
  u.uTipLen.value = 1.2;
  u.uGrowR.value = 1.5;
  u.uSigSpeed.value = 9;
  u.uKey.value.set(-0.5, 0.3, 0.8).normalize();
  // a dark glassy body (deep navy, key-lit bands, a blue rim) with the light INSIDE it: hot tips and pulses racing out
  // along the branches (HDR blue, so they bloom off the paper)
  u.uCher.value.setRGB(0.07, 0.24, 1.6);
  u.uLine.value.setRGB(...L.line);
  u.uBase.value.setRGB(...L.base);
  u.uRim.value.setRGB(...L.rim);
  u.uLineAmt.value = L.lineAmt;
  u.uRings.value = L.rings;
  u.uSigSpeed.value = L.sigSpeed;
  const pts = new GrowthPoints(tree, cin.lensUniforms, 6);
  pts.u.uScale.value = L.points;
  pts.u.uSway.value = 0.06;
  pts.u.uWaveLen.value = 8;
  pts.u.uWaveSpeed.value = 10;
  const group = new THREE.Group();
  group.add(mesh, pts);
  const light = new THREE.PointLight(0x3d7bff, 0, 0, 1.4);
  light.position.set(cx, cy, L.lightZ);
  group.add(light);
  const maxS = tree.maxS;
  return {
    group,
    light,
    update(t, grow, glow) {
      const F = maxS * grow * 1.05;
      group.visible = grow > 0.001;
      u.uFront.value = F;
      u.uTime.value = t;
      u.uEmit.value = L.emit * glow;
      u.uSignal.value = L.signal * glow;
      u.uTipHeat.value = L.tips * glow;
      pts.u.uFront.value = F;
      pts.u.uTime.value = t;
      pts.u.uTips.value = 5 * glow;
      pts.u.uAct.value = L.act * glow;
      light.intensity = L.light * glow * Math.min(1, grow * 2);
    },
  };
}
