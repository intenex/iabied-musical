import { buildEarth, llDir, dirLL, SDF_RANGE } from '../../../heroes/planet.ts';
import * as THREE from 'three';

/**
 * THE WHOLE WORLD, FROM ABOVE (builder E; chorus 3's payoff, "And let the whole world breathe").
 * The whole bowl, stands and field together, becomes the Earth seen from directly above: an orthographic globe whose
 * limb is the bowl's outer rim, north toward the scoreboard end. Every card (a seat in the stands, a marcher on the
 * field) shows the colour of the point of the globe under it: sea, land or polar ice. The globe turns by flip frames
 * (a card stunt's classic animation: one step per beat), so the continents drift round under the floodlights.
 *
 * The coastlines are No. 01's hand-traced map (heroes/planet.ts), rasterised small (EARTH_W × EARTH_H) once.
 * Pure functions of position and time; no state between frames.
 *
 *   const g = globeAbove(GLOBE, lon0)           // the globe's frame for this flip frame
 *   const k = earthKeyAt(x, z, g)               // 'sea' | 'land' | 'ice' | null (outside the disc)
 */

/** the equirect raster size (a card is ~0.5 m; the disc ~250 m across: ~500 cards over 180°, so 0.5° is plenty) */
const EARTH_W = 720;
const EARTH_H = 360;

let LAND: Uint8Array | null = null;
/** 1 where the map is land (row 0 = north, lon −180 … 180) */
function landMask() {
  if (LAND) return LAND;
  const e = buildEarth(EARTH_W, EARTH_H);
  const m = new Uint8Array(EARTH_W * EARTH_H);
  // R channel = 0.5 + coast distance / (2 · SDF_RANGE): land where it's over the middle
  const mid = 127.5 - 0.08 / (2 * SDF_RANGE) * 255; // a hair of coast fattening so thin isthmuses survive at card size
  for (let i = 0; i < m.length; i++) m[i] = e.data[i * 4] > mid ? 1 : 0;
  LAND = m;
  return m;
}

export interface GlobeSpec {
  /** the disc's centre on the ground (world x, z) */
  cx: number;
  cz: number;
  /** the disc's semi-axes (m): across (east–west) and along (north–south) */
  ax: number;
  az: number;
  /** the latitude at the disc's centre (deg): tilted so the north pole shows */
  lat0: number;
  /** which way the globe's north points on the ground (a unit vector [x, z]; [0, −1] = toward the scoreboard end).
   *  East is then on the right of north as seen from above. Set it per aspect so north is up in the frame. */
  north: [number, number];
  /** polar ice from this latitude (deg) */
  ice: number;
}

export interface GlobeFrame {
  spec: GlobeSpec;
  C: THREE.Vector3;
  E: THREE.Vector3;
  N: THREE.Vector3;
}

/** the globe's view frame for a centre longitude lon0 (deg) */
export function globeAbove(spec: GlobeSpec, lon0: number): GlobeFrame {
  const C = llDir(lon0, spec.lat0);
  // east: d/dlon, north: d/dlat at the centre
  const E = llDir(lon0 + 90, 0);
  const N = new THREE.Vector3().crossVectors(C, E).normalize().negate();
  if (N.y < 0) N.negate();
  return { spec, C, E, N };
}

const v = new THREE.Vector3();
/** the globe's colour under ground point (x, z): 'sea' | 'land' | 'ice', or null outside the disc */
export function earthKeyAt(x: number, z: number, g: GlobeFrame): 'sea' | 'land' | 'ice' | null {
  const s = g.spec;
  const dx = x - s.cx, dz = z - s.cz;
  const [nx, nz] = s.north;
  // east = north turned a quarter to the right, seen from above
  const px = (dx * -nz + dz * nx) / s.ax;
  const py = (dx * nx + dz * nz) / s.az;
  const r2 = px * px + py * py;
  if (r2 > 1) return null;
  const pz = Math.sqrt(1 - r2);
  v.set(0, 0, 0).addScaledVector(g.E, px).addScaledVector(g.N, py).addScaledVector(g.C, pz);
  const ll = dirLL(v);
  if (Math.abs(ll.lat) >= s.ice) return 'ice';
  const m = landMask();
  const ix = Math.min(EARTH_W - 1, Math.max(0, Math.floor(((ll.lon + 180) / 360) * EARTH_W)));
  const iy = Math.min(EARTH_H - 1, Math.max(0, Math.floor(((90 - ll.lat) / 180) * EARTH_H)));
  return m[iy * EARTH_W + ix] ? 'land' : 'sea';
}

/**
 * the globe's centre longitude at time t: it turns one flip frame per beat (STEP deg each), starting at lon0 when
 * the picture forms. `beats` is the take's beat list; the frame index is the number of beats since t0.
 */
export function globeLon(t: number, t0: number, lon0: number, step: number, beats: number[]) {
  let n = 0;
  for (const b of beats) if (b > t0 + 1e-3 && b <= t + 1e-3) n++;
  return lon0 - n * step;
}
