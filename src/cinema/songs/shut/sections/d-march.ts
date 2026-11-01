import * as THREE from 'three';
import { AISLES, BOWL, GATE, GATES, aislePoint, pathPoint, type Aisle } from '../../../heroes/sd-stadium.ts';
import { SdCrowd, TRACK, trackPoint, trackLap } from '../../../heroes/sd-people.ts';

/**
 * THE MARCH (builder D; the quarter's "Would be marching right beside you"): rivers of people down the band-0
 * aisles of a stand, through the front wall onto the apron, and round the track the athletes' way (anticlockwise
 * from above), loose and unregimented: two abreast on the stairs, mixed pace, every lane of the track, cards up.
 * Every marcher's place is a pure function of time: marcher i walks aisle a's path at its own speed from its own
 * start (a queue per aisle), then the track from where the aisle meets it.
 *
 *   const march = new March({ uFrom: 0.1, uTo: 0.4, n: 1800, t0: 148, env });  ctx.group.add(march.crowd.group);
 *   march.update(t, { visible, hide: { at, r } })      (hide: clear a circle round the walking camera)
 *   march.at(i, t, out) → the marcher's position (out.yaw too), for heroes that walk among them
 */

export interface MarchOpts {
  /** the band-0 aisles whose u falls in [uFrom, uTo] carry the streams */
  uFrom: number;
  uTo: number;
  n: number;
  /** when the first marcher at the head of each queue leaves the top of its aisle */
  t0: number;
  env?: THREE.Texture;
  seed?: number;
}

/** the march's tweakables */
export const MARCH = {
  /** walking speed (m/s) and its spread */
  speed: 1.25,
  speedVar: 0.18,
  /** seconds between marchers in an aisle's queue (two abreast: each file half this) */
  headway: 0.42,
  /** the row (0-based, band 0) each stream starts from: people join the stair from the rows near it */
  fromRow: 21,
  /** the walkway's height behind the front wall (m) and the apron's distance out from the wall (m) */
  walkY: 1.5,
  apronD: -3.6,
  /** the lanes the column spreads over once on the track (0 = inside), and how far it takes to spread (m) */
  laneMin: 0.3,
  laneMax: 7.4,
  spread: 14,
  /** the fraction holding their cards up overhead (the rest carry them at the hip) */
  upFrac: 0.78,
  /** stepping down a stair (m of travel): the feet leave the step above and land on the one below over this much
   *  of the walk past its nosing (sweep 7: the feet used to slide down a straight line through the steps, sunk up to
   *  a half riser into each tread) */
  stepDown: 0.16,
};

interface AislePath {
  aisle: Aisle;
  pts: THREE.Vector3[];
  cum: number[];
  len: number;
  /** where on the track (s along lane MARCH.laneMax) the path ends */
  trackS: number;
  /** the ground under the path, a staircase: level `y` from arc length `at` on (sorted by at) */
  levels: { at: number; y: number }[];
}

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (x: number) => {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  return u * u * (3 - 2 * u);
};

/** the s along lane `lane` nearest a plan point */
function nearestS(x: number, z: number, lane: number) {
  const lap = trackLap(lane);
  let best = 0;
  let bd = 1e9;
  const p = new THREE.Vector3();
  for (let k = 0; k < 1600; k++) {
    const s = (k / 1600) * lap;
    trackPoint(s, lane, TRACK, p);
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/**
 * The ground under an aisle's path as a staircase of levels along its arc length: the aisle's half-steps (each point
 * of the path sits at the foot of the riser above it, so a segment's ground is its first point's height and it drops
 * at the segment's end), row 0's tread down to the walkway at the band's front edge, the walkway, and the gate's
 * flight down the front wall's face (heroes/sd-stadium-parts.ts › buildGates) to the apron.
 */
function groundLevels(pts: THREE.Vector3[], cum: number[], gate: boolean) {
  const B = BOWL.bands[0];
  const L: { at: number; y: number }[] = [];
  const nA = pts.length - (gate ? 5 : 3);
  for (let i = 1; i < nA; i++) L.push({ at: cum[i - 1], y: pts[i - 1].y });
  if (!gate) {
    L.push({ at: cum[nA - 1], y: pts[nA - 1].y }, { at: cum[nA], y: pts[nA].y }, { at: cum[nA + 1], y: 0 });
    return L;
  }
  // row 0 → the gate's top: row 0's tread (dF + tread/2 out) down to the walkway at the band's front edge dF
  const r0 = B.dF + BOWL.tread * 0.5;
  const segA = cum[nA] - cum[nA - 1];
  L.push({ at: cum[nA - 1], y: pts[nA - 1].y }, { at: cum[nA - 1] + segA * ((r0 - B.dF) / (r0 - GATE.walkD)), y: BOWL.frontWall.y });
  // the gate's top → the wall's edge: the walkway; the edge → the gate's foot: the flight's steps, then the apron
  const e0 = cum[nA + 1];
  const segE = cum[nA + 2] - e0;
  const dEdge = 0.02;
  const dFoot = -GATE.steps * GATE.run - 0.25;
  const h = BOWL.frontWall.y / GATE.steps;
  for (let k = 0; k < GATE.steps; k++) L.push({ at: e0 + segE * ((dEdge + k * GATE.run) / (dEdge - dFoot)), y: BOWL.frontWall.y - (k + 1) * h });
  return L;
}

export class March {
  readonly crowd: SdCrowd;
  readonly paths: AislePath[];
  readonly n: number;
  private o: MarchOpts;
  private v = new THREE.Vector3();
  private tmp = new THREE.Vector3() as THREE.Vector3 & { yaw?: number };
  constructor(o: MarchOpts) {
    this.o = o;
    this.n = o.n;
    const inU = (u: number) => (o.uFrom <= o.uTo ? u >= o.uFrom && u <= o.uTo : u >= o.uFrom || u <= o.uTo);
    const aisles = AISLES.filter((a) => a.band === 0 && inU(a.u));
    this.paths = aisles.map((a) => {
      const pts: THREE.Vector3[] = [];
      for (let r = MARCH.fromRow; r >= 0; r -= 0.5) pts.push(aislePoint(0, a.k, r));
      // the walkway to A's gate at the aisle's foot, down its steps on the front wall's face, onto the apron
      const G = GATES.find((g) => g.k === a.k);
      const edge = pathPoint(a.u, 0.02);
      const ap = pathPoint(a.u, MARCH.apronD);
      if (G) pts.push(G.top.clone(), new THREE.Vector3(edge.x, BOWL.frontWall.y, edge.z), G.foot.clone(), new THREE.Vector3(ap.x, 0, ap.z));
      else pts.push(new THREE.Vector3(edge.x, MARCH.walkY, edge.z), new THREE.Vector3(ap.x, 0, ap.z));
      const s = nearestS(ap.x, ap.z, MARCH.laneMax);
      pts.push(trackPoint(s + 2.5, MARCH.laneMax, TRACK, new THREE.Vector3()).clone());
      const cum = [0];
      for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      return { aisle: a, pts, cum, len: cum[cum.length - 1], trackS: s + 2.5, levels: groundLevels(pts, cum, !!G) };
    });
    this.crowd = new SdCrowd({ n: o.n, seed: o.seed ?? 18, env: o.env });
  }

  /** marcher i's aisle, queue rank, start, speed and file offset */
  private who(i: number) {
    const A = this.paths.length;
    const a = i % A;
    const j = Math.floor(i / A);
    const sd = hash(i * 1.37 + (this.o.seed ?? 18));
    const speed = MARCH.speed + (sd - 0.5) * 2 * MARCH.speedVar;
    const start = this.o.t0 + j * MARCH.headway + hash(a * 3.1) * 0.6 - (hash(i * 0.71) - 0.5) * 0.25;
    const file = (j % 2 ? 1 : -1) * 0.22 + (hash(i * 2.3) - 0.5) * 0.12;
    const lane = MARCH.laneMin + hash(i * 5.9) * (MARCH.laneMax - MARCH.laneMin);
    return { a, j, speed, start, file, lane, sd };
  }

  /** where marcher i is at t (null before they set off); out.yaw is their heading */
  at(i: number, t: number, out = new THREE.Vector3() as THREE.Vector3 & { yaw?: number; walk?: number; ground?: number }) {
    const w = this.who(i);
    if (t < w.start) return null;
    const P = this.paths[w.a];
    const D = (t - w.start) * w.speed;
    let x: number;
    let y: number;
    let z: number;
    let yaw: number;
    let ground = 0;
    if (D < P.len) {
      let k = 1;
      while (k < P.cum.length - 1 && P.cum[k] < D) k++;
      const a = P.pts[k - 1];
      const b = P.pts[k];
      const f = (D - P.cum[k - 1]) / Math.max(1e-6, P.cum[k] - P.cum[k - 1]);
      x = a.x + (b.x - a.x) * f;
      z = a.z + (b.z - a.z) * f;
      // the feet on the steps: the level under them, stepping down from the one above just past each nosing
      const L = P.levels;
      let j = 0;
      while (j < L.length - 1 && L[j + 1].at <= D) j++;
      ground = L[j].y;
      const above = j > 0 ? L[j - 1].y : ground;
      y = above > ground ? ground + (above - ground) * (1 - smooth((D - L[j].at) / MARCH.stepDown)) : ground;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      yaw = Math.atan2(dx, dz);
      // two abreast: step aside from the path's centre line
      const l = Math.hypot(dx, dz) || 1;
      x += (dz / l) * w.file;
      z += (-dx / l) * w.file;
    } else {
      const d = D - P.len;
      const lane = MARCH.laneMax + (w.lane - MARCH.laneMax) * smooth(d / MARCH.spread);
      trackPoint(P.trackS + d, lane, TRACK, this.tmp);
      x = this.tmp.x;
      y = 0;
      z = this.tmp.z;
      yaw = this.tmp.yaw ?? 0;
    }
    out.set(x, y, z);
    out.yaw = yaw + (hash(i * 4.4) - 0.5) * 0.25;
    out.walk = D / 0.72;
    out.ground = ground;
    return out;
  }

  update(t: number, o: { visible: boolean; hide?: { at: THREE.Vector3Like; r: number } }) {
    const v = this.v as THREE.Vector3 & { yaw?: number; walk?: number; ground?: number };
    const hide = o.hide;
    this.crowd.group.visible = o.visible;
    if (!o.visible) return;
    this.crowd.update(t, (i, m) => {
      const p = this.at(i, t, v);
      if (!p) {
        m.visible = false;
        return;
      }
      if (hide && (p.x - hide.at.x) ** 2 + (p.z - hide.at.z) ** 2 < hide.r * hide.r) {
        m.visible = false;
        return;
      }
      m.x = p.x;
      m.y = p.y;
      m.z = p.z;
      m.ground = p.ground ?? p.y;
      m.yaw = p.yaw ?? 0;
      m.walk = p.walk ?? 0;
      m.walkAmt = 1;
      m.up = hash(i * 7.7) < MARCH.upFrac ? 0.92 + hash(i * 1.9) * 0.08 : 0.05;
      m.color = [0.68, 0.025, 0.03];
      m.back = [0.86, 0.84, 0.79];
    });
  }
}

/** the rows of band 0 (for callers that want the march's top) */
export const BAND0_ROWS = BOWL.rows;
