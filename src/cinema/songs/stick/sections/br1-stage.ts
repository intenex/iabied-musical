import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { AnatomyFigure, SignalMap } from '../../../heroes/ps-signals.ts';
import { earth, MAP_W, MAP_H } from '../../../heroes/planet.ts';
import { SHORE, type PsShore } from '../../../heroes/ps-shore.ts';
import { SIGNALS } from '../copy.ts';

/**
 * THE LOOKOUT'S DIAGRAMS ON THE BEACH (builder E; br1's skull shots and all of
 * br2). Her answer stands in the film's world: on builder A's night beach
 * (heroes/ps-shore.ts), right of the brazier on the land side, the anatomy
 * figure (heroes/ps-signals.ts AnatomyFigure, a cut-paper diagram of a person)
 * in its own pool of warm light, and beside it the world as a dark codex map
 * unrolled on the sand (draped over the dunes), which the signal chain crosses.
 * The sea and the mind on the horizon are behind them (toward -z).
 *
 * World (metres, y up, A's frame: the brazier at the origin, the sea toward -z).
 * KEY is a warm spot (the pool of light the sections aim per shot); A's fire and
 * moon light the rest.
 */

export const STAGE = {
  /** the anatomy figure's feet (x, z) and the lookout beside it (presenting) */
  figure: { x: 4.4, z: 1.3 },
  lookout: { x: 2.4, z: 1.15 },
  /** the world map on the sand: centre (x, z) and width (height = w / 2) */
  map: { x: 8.15, z: 1.75, w: 6, lift: 0.022 },
};

// ---- A's sand height (ps-shore.ts, the crumpled sheet): replicated so the map drapes over the dunes
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const nz = (x: number, s = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (h1(i + s * 57.3) + (h1(i + 1 + s * 57.3) - h1(i + s * 57.3)) * u) * 2 - 1;
};
const sm = (x: number) => {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  return u * u * (3 - 2 * u);
};
/**
 * the drawn sand's height at (x, z): the shore's sand mesh as the GPU draws it (its vertices every 2 m, flat
 * triangles between), not A's smooth formula, which dips up to 2.6 cm under it in hollows. The map drapes over THIS
 * (sweep 7: on the formula, with its 2.2 cm lift, the sand broke through the map's south edge near 8.9, 3.2 as a
 * crumpled tan lobe, plain in br2 F's wide). Falls back to the formula off the mesh.
 */
export function sandMeshY(W: PsShore, x: number, z: number) {
  const g = W.sand.geometry as THREE.PlaneGeometry;
  const pr = g.parameters;
  const pos = g.getAttribute('position');
  const nx = pr.widthSegments;
  const ny = pr.heightSegments;
  const x0 = pos.getX(0);
  const z0 = pos.getZ(0);
  const dx = pr.width / nx;
  const dz = (pos.getZ((nx + 1) * ny) - z0) / ny;
  const fx = (x - x0) / dx;
  const fz = (z - z0) / dz;
  const ix = Math.floor(fx);
  const iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= nx || iz >= ny) return sandY(W, x, z);
  const u = fx - ix;
  const v = fz - iz;
  const h = (i: number, j: number) => pos.getY(i + (nx + 1) * j);
  // PlaneGeometry's two triangles per cell: (a, b, d) and (b, c, d), split along b-d
  const ha = h(ix, iz), hb = h(ix, iz + 1), hc = h(ix + 1, iz + 1), hd = h(ix + 1, iz);
  return u + v <= 1 ? ha + u * (hd - ha) + v * (hb - ha) : hc + (1 - u) * (hb - hc) + (1 - v) * (hd - hc);
}

/** the sand's height at (x, z) (A's formula; re-check if ps-shore's sand changes) */
export function sandY(W: PsShore | null, x: number, z: number) {
  const r = Math.hypot(x, z);
  let y = (nz(x * 0.35, 1) * nz(z * 0.31, 2) * 0.09 + nz(x * 0.08 + 3, 3) * nz(z * 0.07, 4) * 0.35) * sm((r - 1.6) / 4);
  const wz = W ? W.waterZ(x) : SHORE.waterZ;
  if (z < wz + 1.2) y -= sm((wz + 1.2 - z) / 6) * 0.5;
  y += Math.max(0, z - 14) * 0.012;
  return y;
}

export class DiagramStage {
  readonly group = new THREE.Group();
  readonly fig: AnatomyFigure;
  readonly map: SignalMap;
  readonly key: THREE.SpotLight;
  readonly ground: (x: number, z: number) => number;
  constructor(readonly cin: Cinema, readonly shore: PsShore) {
    cin.renderer.shadowMap.enabled = true;
    this.ground = (x, z) => sandY(shore, x, z);
    this.fig = new AnatomyFigure(cin, { words: { skull: SIGNALS.skull } });
    this.fig.root.position.set(STAGE.figure.x, this.ground(STAGE.figure.x, STAGE.figure.z), STAGE.figure.z);
    this.group.add(this.fig.root);
    const M = STAGE.map;
    this.map = new SignalMap(cin, {
      w: M.w,
      centre: new THREE.Vector3(M.x, 0, M.z),
      earth: earth(),
      mapW: MAP_W,
      mapH: MAP_H,
      px: 4096,
      height: (x, z) => sandMeshY(shore, x, z) + M.lift,
    });
    this.group.add(this.map.mesh);
    this.key = new THREE.SpotLight(0xffb070, 22, 16, 0.36, 0.75, 1.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.camera.near = 0.3;
    this.group.add(this.key, this.key.target);
  }
  /** the figure's feet (world) */
  feet() {
    return this.fig.root.position.clone();
  }
  /** a point above the figure's feet (local x forward, y up, z toward the camera side) */
  at(x: number, y: number, z = 0) {
    return this.feet().add(new THREE.Vector3(x, y, z));
  }
  /** aim the key spot (call per sub-frame) */
  aimKey(pos: THREE.Vector3, tgt: THREE.Vector3, intensity: number, angle = 0.36, penumbra = 0.75) {
    this.key.position.copy(pos);
    this.key.target.position.copy(tgt);
    this.key.intensity = intensity;
    this.key.angle = angle;
    this.key.penumbra = penumbra;
    this.key.target.updateMatrixWorld();
  }
}
