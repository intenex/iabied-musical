import * as THREE from 'three';
import { GLASS, glassState, type GlassState, type Landing } from './ch-fall-glass.ts';

/**
 * THE GLASS SHATTERS (ch3's fall: "…to see the fall"). The third time the tumbler falls, it lands on "fall" and
 * breaks, in the same slow motion it fell in (a high-speed camera's speed ramp: about 1/22 of real time):
 *
 *  - The fracture is made where the rim first touches the floor: small pieces at that point, longer wedges further
 *    off, big curved pieces of the far wall, and the heavy base, cracked in two, each half with a jagged crown of
 *    wall. Each piece is the
 *    tumbler's own raymarched glass cut by flat fracture planes (a power diagram of points on the wall), so it
 *    refracts, reflects and glows at its thick edges exactly as the whole glass did (ch-fall-glass.ts, SHATTER).
 *  - Each piece keeps falling with the glass, the cracks opening a little, until it reaches the floor (the glass
 *    crushes into the floor: rim first, then the wall, then the base, which lands last). Then it skids out along
 *    the floor, bounces a little and tumbles, with the slowed gravity of the ramp.
 *  - A spray of tiny chips flies out from where it struck, tumbling and glinting (thin flat glass: CHIPS).
 *  - The water slams onto the floor and spreads in a thin sheet with a crown at its edge, throwing beads from the
 *    crown's fingers and a low spray from the impact.
 *
 * Everything is a pure function of the time since the glass landed (frames render in parallel, out of order).
 * Units: 1 = 10 cm, as in ch-fall-glass.ts. Edit map: ../EDIT.md (the fall).
 */

// ---------------------------------------------------------------- tuning (screen seconds; 1 unit = 10 cm)
export const SHATTER = {
  /** how fast the pieces skid out along the floor once they reach it, x the glass's landing speed (min, max) */
  spray: [0.18, 0.7] as [number, number],
  /** how fast they're thrown up as they break, x the landing speed (min, max) */
  lift: [0.03, 0.3] as [number, number],
  /** the share of its downward speed a piece keeps, upward, when it reaches the floor */
  bounce: 0.12,
  /** spin once free, rad/s (min, max); small pieces spin fastest */
  spin: [1.2, 6.5] as [number, number],
  /** the cracks opening before a piece reaches the floor: how fast the pieces drift apart (units/s) */
  drift: 0.05,
  /** gravity in this slow motion (units/s²): 9.8 m/s² slowed by the ramp */
  gravity: 0.2,
  /** the heavy base gets this share of the spray, lift and spin */
  baseKick: 0.22,
  /** the base's two halves spread apart (units/s each) and fall open (rad/s) once they're down */
  baseSplit: 0.22,
  baseOpen: 0.7,
};
/** the chips: tiny flat slivers thrown from where it struck (sizes in units, speeds in units/s, spin rad/s) */
export const CHIPS = {
  count: 56,
  size: [0.008, 0.032] as [number, number],
  /** out along the floor and up */
  out: [0.35, 1.9] as [number, number],
  up: [0.1, 0.85] as [number, number],
  spin: [5, 22] as [number, number],
  /** when they leave, after the landing (s): the first at once, the last as the far wall comes down */
  born: [0.0, 0.32] as [number, number],
  /** how far from the strike they start (units) */
  spread: 0.22,
  /** on reaching the floor they keep this share of their speed (one bounce, then they slide to a stop) */
  bounce: 0.3,
  slide: 0.55,
};
export const SPLASH = {
  /** how far the sheet of water spreads (units) and how quickly it gets there (s, exponential) */
  radius: 1.25,
  tau: 0.55,
  /** the radius it starts at (the water's footprint as the glass lands) */
  r0: 0.14,
  /** how much longer it runs the way the mouth faces (0 = round) */
  stretch: 0.35,
  /** the crown at the sheet's edge: its height (units), how long it takes to rise (s), how far it leans out (x its height) */
  crown: 0.26,
  crownRise: 0.45,
  lean: 0.6,
  /** the sheet's thickness (units) as it lands, and once spread */
  film: [0.034, 0.012] as [number, number],
  /** fingers along the crown's lip (and their phase, any number: it only picks the pattern); a bead grows from each tip */
  scallops: 22,
  phase: 1.7,
  /** beads thrown from the crown, and the low spray from the impact */
  beads: 22,
  spray: 16,
  /** the puddle where the spilled water reaches the floor before the glass does: how far it spreads (units, x sqrt of seconds) and its thickness */
  puddle: 0.32,
  puddleFilm: 0.012,
};

/** the most pieces and fracture planes per piece the shader takes (it is compiled with these); the last row is the whole glass, before it breaks */
export const NSHARD = 48;
export const WHOLE = NSHARD - 1;
export const KPLANES = 32;
/** splash droplets beside the spill's own (ch-fall-glass.ts ND) */
export const NSD = SPLASH.beads + SPLASH.spray;
/**
 * The base: two weighted sites either side of the crack that runs across it from where the rim struck (BASE_TURN
 * radians off that line), BASE_OFF from the axis. The weight sets how far each half's crown of wall reaches up
 * (about 0.25 at its highest, down to the base itself at the crack).
 */
const BASE_WEIGHT = 0.13;
const BASE_OFF = 0.13;
const BASE_TURN = 0.35;

const hash = (n: number) => {
  const x = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return x - Math.floor(x);
};
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------- the fracture pattern

/** one piece of the broken glass, in the glass's own frame (base centre at the origin, y up) */
export interface Shard {
  /** centroid (local) and the radius of a sphere about it that holds the piece */
  c: THREE.Vector3;
  r: number;
  /** fracture planes (local): a point is in the piece when n . p <= w for every plane */
  planes: THREE.Vector4[];
  /** the piece's outermost points (local), for the floor */
  pts: THREE.Vector3[];
  /** its share of the glass */
  vol: number;
  base: boolean;
}

const RAD = (y: number) => GLASS.rb + (GLASS.rt - GLASS.rb) * clamp01(y / GLASS.h);

/** points through the glass's solid (wall and base), each with its volume weight */
function glassSamples() {
  const P: THREE.Vector3[] = [];
  const W: number[] = [];
  const { h: HG, wall, base: BASE } = GLASS;
  const NA = 150;
  const NY = 44;
  for (let iy = 0; iy < NY; iy++) {
    const y = ((iy + 0.5) / NY) * HG;
    const R = RAD(y);
    for (let k = 0; k < 3; k++) {
      const r = R - wall * (k + 0.5) / 3;
      for (let ia = 0; ia < NA; ia++) {
        const a = ((ia + 0.5 * (k % 2)) / NA) * Math.PI * 2;
        P.push(V3(Math.cos(a) * r, y, Math.sin(a) * r));
        W.push(r);
      }
    }
  }
  // the thick base: discs, filled
  for (let iy = 0; iy < 4; iy++) {
    const y = ((iy + 0.5) / 4) * BASE;
    const R = RAD(y) - wall;
    for (let ir = 0; ir < 7; ir++) {
      const r = ((ir + 0.5) / 7) * R;
      const n = Math.max(6, Math.round(NA * (r / R)));
      for (let ia = 0; ia < n; ia++) {
        const a = (ia / n) * Math.PI * 2;
        P.push(V3(Math.cos(a) * r, y, Math.sin(a) * r));
        W.push(r * (NA / n) * 1.2);
      }
    }
  }
  return { P, W };
}

/**
 * The pieces, for a rim landing at `contact` (local): sites on the wall around the contact (rings on the unrolled
 * wall, denser near it), a few on the far wall, and a weighted site for the base. Cells are a power diagram (flat
 * fracture planes); each cell keeps only the planes that bound it within the glass (checked against samples).
 */
export function fracture(contact: THREE.Vector3): Shard[] {
  const HG = GLASS.h;
  const Rm = (y: number) => RAD(y) - GLASS.wall * 0.5;
  const thc = Math.atan2(contact.z, contact.x);
  // the heavy base first (its two halves always get pieces), each with a jagged crown of wall: weighted sites
  const across = thc + Math.PI / 2 + BASE_TURN;
  const bx = Math.cos(across) * BASE_OFF;
  const bz = Math.sin(across) * BASE_OFF;
  const sites: { p: THREE.Vector3; w: number; base: boolean }[] = [
    { p: V3(bx, 0.02, bz), w: BASE_WEIGHT, base: true },
    { p: V3(-bx, 0.02, -bz), w: BASE_WEIGHT, base: true },
  ];
  const add = (s: number, y: number) => {
    const th = thc + s / Rm(y);
    sites.push({ p: V3(Math.cos(th) * Rm(y), y, Math.sin(th) * Rm(y)), w: 0, base: false });
  };
  // rings around the contact on the unrolled wall: [distance, how many]
  const RINGS: [number, number][] = [
    [0.06, 4],
    [0.15, 7],
    [0.3, 9],
    [0.52, 9],
    [0.78, 8],
  ];
  RINGS.forEach(([d, n], k) => {
    for (let j = 0; j < n; j++) {
      // the lower half-plane around the contact: along the rim either way, and down the wall
      const a = Math.PI + ((j + 0.5 + 0.55 * (hash(k * 17 + j) - 0.5)) / n) * Math.PI;
      const dd = d * (0.85 + 0.3 * hash(k * 31 + j + 7));
      const s = Math.cos(a) * dd;
      const y = Math.min(HG + Math.sin(a) * dd, HG - 0.02);
      if (y < 0.28) continue;
      add(s, y);
    }
  });
  // the far side of the wall: big curved pieces
  const half = Math.PI * Rm(HG * 0.5);
  const FAR: [number, number][] = [
    [0.8, 0.8],
    [-0.82, 0.74],
    [0.84, 0.42],
    [-0.88, 0.46],
    [1.0, 0.86],
    [0.99, 0.5],
  ];
  for (const [f, y] of FAR) add(f * half, y);

  const N = sites.length;
  const { P, W } = glassSamples();
  const M = P.length;
  // flat copies for the hot loops
  const PX = new Float64Array(M);
  const PY = new Float64Array(M);
  const PZ = new Float64Array(M);
  P.forEach((p, k) => {
    PX[k] = p.x;
    PY[k] = p.y;
    PZ[k] = p.z;
  });
  const owner = new Int32Array(M);
  for (let k = 0; k < M; k++) {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < N; i++) {
      const sp = sites[i].p;
      const d = (PX[k] - sp.x) ** 2 + (PY[k] - sp.y) ** 2 + (PZ[k] - sp.z) ** 2 - sites[i].w;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    owner[k] = best;
  }
  /** the plane bounding cell i against cell j: inside when n . p <= w */
  const plane = (i: number, j: number) => {
    const a = sites[i].p;
    const b = sites[j].p;
    const ab = b.clone().sub(a);
    const L = ab.length();
    const n = ab.divideScalar(L);
    const w = (b.lengthSq() - a.lengthSq() - sites[j].w + sites[i].w) / (2 * L);
    return new THREE.Vector4(n.x, n.y, n.z, w);
  };
  /** is sample k inside every plane? (planes nearest first: most samples fail the first) */
  const inside = (pl: THREE.Vector4[], k: number) => {
    const x = PX[k];
    const y = PY[k];
    const z = PZ[k];
    for (let j = 0; j < pl.length; j++) {
      const q = pl[j];
      if (q.x * x + q.y * y + q.z * z > q.w + 1e-6) return false;
    }
    return true;
  };
  const shards: Shard[] = [];
  const totalW = W.reduce((a, b) => a + b, 0);
  for (let i = 0; i < N; i++) {
    const mine: number[] = [];
    for (let k = 0; k < M; k++) if (owner[k] === i) mine.push(k);
    if (mine.length < 20) continue;
    // the other pieces' glass, near first (a plane that's needed is usually needed close by)
    const sp = sites[i].p;
    const near: number[] = [];
    const far: number[] = [];
    for (let k = 0; k < M; k++) {
      if (owner[k] === i) continue;
      ((PX[k] - sp.x) ** 2 + (PY[k] - sp.y) ** 2 + (PZ[k] - sp.z) ** 2 < 0.09 ? near : far).push(k);
    }
    const others = near.concat(far);
    // a wall piece's cell runs on through the glass's hollow to the far wall: one plane behind the piece (just past
    // its own glass, facing out from the axis) shuts all that out, so the far wall needs no planes of its own
    const extra: THREE.Vector4[] = [];
    if (!sites[i].base) {
      const rx = sp.x;
      const rz = sp.z;
      const rl = Math.hypot(rx, rz);
      let mn = Infinity;
      for (const k of mine) mn = Math.min(mn, (PX[k] * rx + PZ[k] * rz) / rl);
      extra.push(new THREE.Vector4(-rx / rl, 0, -rz / rl, -(mn - 0.02)));
    }
    // start with the nearest neighbours' planes, then add any plane a sample shows is missing
    const order = [...Array(N).keys()].filter((j) => j !== i).sort((j, k) => plane(i, j).w - plane(i, k).w);
    const used = new Set<number>(order.slice(0, 6));
    for (let pass = 0; pass < 10; pass++) {
      const pl = [...used].map((j) => plane(i, j)).concat(extra).sort((a, b) => a.w - b.w);
      const missing = new Set<number>();
      for (const k of others) if (inside(pl, k)) missing.add(owner[k]);
      if (!missing.size) break;
      for (const j of missing) used.add(j);
    }
    // then drop any plane the piece doesn't need (without it, still no other piece's glass falls inside)
    let planes = [...used].map((j) => plane(i, j)).sort((a, b) => b.w - a.w);
    for (let k = 0; k < planes.length; ) {
      const rest = planes.filter((_, j) => j !== k);
      const test = rest.concat(extra).sort((a, b) => a.w - b.w);
      let ok = true;
      for (let q = 0; q < others.length && ok; q++) if (inside(test, others[q])) ok = false;
      if (ok) planes = rest;
      else k++;
    }
    planes = planes.concat(extra);
    planes.sort((a, b) => a.w - b.w);
    if (planes.length > KPLANES) console.warn(`shatter: piece ${i} needs ${planes.length} planes, keeps ${KPLANES}`);
    planes.length = Math.min(planes.length, KPLANES);
    const c = new THREE.Vector3();
    let wsum = 0;
    for (const k of mine) {
      c.addScaledVector(P[k], W[k]);
      wsum += W[k];
    }
    c.divideScalar(wsum);
    let r = 0;
    for (const k of mine) r = Math.max(r, P[k].distanceTo(c));
    // the outermost points, for the floor: the farthest sample along each of 26 directions
    const pts: THREE.Vector3[] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          if (!dx && !dy && !dz) continue;
          const dir = V3(dx, dy, dz).normalize();
          let bk = mine[0];
          let bv = -Infinity;
          for (const k of mine) {
            const v = P[k].dot(dir);
            if (v > bv) {
              bv = v;
              bk = k;
            }
          }
          if (!pts.some((q) => q.distanceTo(P[bk]) < 1e-4)) pts.push(P[bk].clone());
        }
    shards.push({ c, r: r + GLASS.wall * 0.6 + 0.01, planes, pts, vol: wsum / totalW, base: sites[i].base });
    if (shards.length >= WHOLE) break;
  }
  return shards;
}

// ---------------------------------------------------------------- the landing and the pieces' flight

/** the glass at the instant it lands, and how it was moving */
export interface Touchdown {
  t: number;
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  /** velocity of the glass's frame (units/s) and its spin (world axis x rad/s) */
  v: THREE.Vector3;
  w: THREE.Vector3;
  /** where the rim first touched (world, on the floor), the rim's centre over the floor, and the way the mouth faces (xz) */
  contact: THREE.Vector3;
  mouth: THREE.Vector3;
  facing: THREE.Vector2;
  speed: number;
  /** when and where the spilled water first reaches the floor, before the glass lands (null if it doesn't) */
  stream: { t: number; x: number; z: number } | null;
}

/** the glass's frame at time `tau` after landing, as if nothing stopped it (the pieces ride it until they reach the floor) */
function frameAt(L: Touchdown, tau: number) {
  const p = L.pos.clone().addScaledVector(L.v, tau);
  p.y -= 0.5 * SHATTER.gravity * tau * tau;
  const ang = L.w.length() * tau;
  const q = ang > 1e-9 ? new THREE.Quaternion().setFromAxisAngle(L.w.clone().normalize(), ang).multiply(L.q) : L.q.clone();
  return { p, q };
}

export function touchdown(tTip: number, tFall: number, variant: number, land: Landing): Touchdown {
  const dt = 0.004;
  const a = glassState(land.at - dt, tTip, tFall, variant, land);
  const b = glassState(land.at, tTip, tFall, variant, land);
  const v = b.pos.clone().sub(a.pos).divideScalar(dt);
  const dq = b.q.clone().multiply(a.q.clone().invert());
  if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
  const ang = 2 * Math.acos(Math.min(1, dq.w));
  const s = Math.sqrt(Math.max(1e-12, 1 - dq.w * dq.w));
  const w = ang > 1e-9 ? V3(dq.x / s, dq.y / s, dq.z / s).multiplyScalar(ang / dt) : V3(0, 0, 0);
  const contact = b.low.clone();
  contact.y = 0;
  const mouth = V3(0, GLASS.h, 0).applyQuaternion(b.q).add(b.pos);
  mouth.y = 0;
  const baseC = b.pos.clone();
  baseC.y = 0;
  const f = mouth.clone().sub(baseC);
  const facing = new THREE.Vector2(f.x, f.z);
  if (facing.lengthSq() < 1e-8) facing.set(1, 0);
  facing.normalize();
  // the spill reaching the floor first: the lowest point of its tongue
  const tongueLow = (t: number) => {
    const g = glassState(t, tTip, tFall, variant, land);
    let m = Infinity;
    let at = V3(0, 0, 0);
    for (const k of g.tongue) {
      if (k.w <= 0) continue;
      const w = V3(k.x, k.y, k.z).applyQuaternion(g.q).add(g.pos);
      if (w.y - k.w < m) {
        m = w.y - k.w;
        at = w;
      }
    }
    return { m, at };
  };
  let stream: Touchdown['stream'] = null;
  for (let t = tTip; t < land.at; t += 0.01) {
    if (tongueLow(t).m > 0) continue;
    let lo = t - 0.01;
    let hi = t;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      if (tongueLow(mid).m > 0) lo = mid;
      else hi = mid;
    }
    const at = tongueLow(hi).at;
    stream = { t: hi, x: at.x, z: at.z };
    break;
  }
  return { t: land.at, pos: b.pos.clone(), q: b.q.clone(), v, w, contact, mouth, facing, speed: v.length(), stream };
}

interface Flight {
  /** time after landing when the piece reaches the floor and breaks free */
  free: number;
  /** its pose then (centroid, rotation) and its flight after */
  C0: THREE.Vector3;
  Q0: THREE.Quaternion;
  v: THREE.Vector3;
  w: THREE.Vector3;
  /** before it's free: the cracks opening (drift, units/s) and a slight wobble (local axis x rad/s) */
  drift: THREE.Vector3;
  wob: THREE.Vector3;
}

/** the rig for one landing: the pieces (and the texture the shader reads them from) and each piece's flight */
export class ShatterRig {
  readonly shards: Shard[];
  readonly flights: Flight[];
  readonly tex: THREE.DataTexture;
  readonly L: Touchdown;

  constructor(L: Touchdown) {
    this.L = L;
    const local = L.contact.clone().sub(L.pos).applyQuaternion(L.q.clone().invert());
    this.shards = fracture(local);
    // the shader's table: row i = piece i; col 0 = centroid (local), cols 1.. = planes (w > 9: no more)
    const data = new Float32Array(NSHARD * (KPLANES + 1) * 4);
    for (let i = 0; i < NSHARD; i++)
      for (let k = 1; k <= KPLANES; k++) data[(i * (KPLANES + 1) + k) * 4 + 3] = 99;
    this.shards.forEach((s, i) => {
      const o = i * (KPLANES + 1) * 4;
      data.set([s.c.x, s.c.y, s.c.z, s.base ? 1 : 0], o);
      s.planes.forEach((p, k) => data.set([p.x, p.y, p.z, p.w], o + (k + 1) * 4));
    });
    // the last row: the whole glass, uncut (drawn until the instant it lands)
    data.set([0, GLASS.h * 0.5, 0, 0], WHOLE * (KPLANES + 1) * 4);
    this.tex = new THREE.DataTexture(data, KPLANES + 1, NSHARD, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = THREE.NearestFilter;
    this.tex.magFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.needsUpdate = true;
    const vmax = Math.max(...this.shards.map((s) => s.vol));
    const glassC = V3(0, GLASS.h * 0.5, 0).applyQuaternion(L.q).add(L.pos);
    this.flights = this.shards.map((s, i) => {
      const h = (k: number) => hash(i * 13.7 + k * 5.3);
      const small = 1.25 - 0.55 * Math.sqrt(s.vol / vmax);
      const startC = s.c.clone().applyQuaternion(L.q).add(L.pos);
      const drift = startC.clone().sub(glassC).normalize().multiplyScalar(SHATTER.drift * (0.5 + h(1)) * (s.base ? 0.2 : 1));
      const wob = V3(h(2) - 0.5, h(3) - 0.5, h(4) - 0.5).normalize().multiplyScalar((0.3 + 0.6 * h(5)) * (s.base ? 0.2 : 1));
      const att = (tau: number) => {
        const F = frameAt(L, tau);
        const C = s.c.clone().applyQuaternion(F.q).add(F.p).addScaledVector(drift, tau);
        const Q = F.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(wob.clone().normalize(), wob.length() * tau));
        return { C, Q };
      };
      const lowest = (C: THREE.Vector3, Q: THREE.Quaternion) => {
        let m = Infinity;
        for (const p of s.pts) m = Math.min(m, p.clone().sub(s.c).applyQuaternion(Q).add(C).y);
        return m;
      };
      // when it reaches the floor (it rides the falling glass until then)
      let free = 0;
      const a0 = att(0);
      if (lowest(a0.C, a0.Q) > 0) {
        let lo = 0;
        let hi = -1;
        for (let tau = 0.004; tau < 1.5; tau += 0.004) {
          const a = att(tau);
          if (lowest(a.C, a.Q) <= 0) {
            hi = tau;
            break;
          }
          lo = tau;
        }
        if (hi < 0) free = 1.5;
        else {
          for (let k = 0; k < 14; k++) {
            const mid = (lo + hi) / 2;
            const a = att(mid);
            if (lowest(a.C, a.Q) <= 0) hi = mid;
            else lo = mid;
          }
          free = hi;
        }
      }
      const A = att(free);
      const e = 0.002;
      const vAtt = att(free + e).C.sub(att(Math.max(0, free - e)).C).divideScalar(free > e ? 2 * e : e);
      // out along the floor, away from where the rim first touched (pieces that land first fly fastest)
      const out = new THREE.Vector2(A.C.x - L.contact.x, A.C.z - L.contact.z);
      if (out.lengthSq() < 1e-6) out.set(Math.cos(h(6) * 6.283), Math.sin(h(6) * 6.283));
      out.normalize();
      // a little scatter in direction
      const sc = (h(7) - 0.5) * 0.9;
      out.set(out.x * Math.cos(sc) - out.y * Math.sin(sc), out.x * Math.sin(sc) + out.y * Math.cos(sc));
      const early = 1.2 - 0.45 * smooth(free / 0.3);
      const kick = s.base ? SHATTER.baseKick : 1;
      const spray = lerp(SHATTER.spray[0], SHATTER.spray[1], h(8)) * small * early * kick * L.speed;
      const lift = lerp(SHATTER.lift[0], SHATTER.lift[1], h(9) * h(9)) * small * early * kick * L.speed;
      const v = V3(
        vAtt.x * 0.5 + out.x * spray,
        SHATTER.bounce * (s.base ? 0.5 : 1) * Math.max(0, -vAtt.y) + lift,
        vAtt.z * 0.5 + out.y * spray,
      );
      const w = V3(h(10) - 0.5, h(11) - 0.5, h(12) - 0.5)
        .normalize()
        .multiplyScalar(lerp(SHATTER.spin[0], SHATTER.spin[1], h(13)) * small * kick);
      if (s.base) {
        // the cracked base: its halves spread apart along the floor and fall open
        const apart = V3(A.C.x - glassC.x, 0, A.C.z - glassC.z);
        if (apart.lengthSq() > 1e-8) {
          apart.normalize();
          v.addScaledVector(apart, SHATTER.baseSplit);
          w.addScaledVector(V3(0, 1, 0).cross(apart).normalize(), SHATTER.baseOpen);
        }
      }
      return { free, C0: A.C, Q0: A.Q, v, w, drift, wob };
    });
  }

  /**
   * Every piece's pose `tau` s after landing: centroid (world), rotation, and the radius to bound it. Before it lands
   * (tau < 0) only the whole glass is drawn, at its own pose `st`.
   */
  poses(tau: number, st: GlassState): ({ C: THREE.Vector3; Q: THREE.Quaternion; r: number } | undefined)[] {
    const out: ({ C: THREE.Vector3; Q: THREE.Quaternion; r: number } | undefined)[] = new Array(NSHARD).fill(undefined);
    if (tau < 0) {
      out[WHOLE] = { C: V3(0, GLASS.h * 0.5, 0).applyQuaternion(st.q).add(st.pos), Q: st.q.clone(), r: 0.75 };
      return out;
    }
    const L = this.L;
    this.shards.forEach((s, i) => {
      const f = this.flights[i];
      let C: THREE.Vector3;
      let Q: THREE.Quaternion;
      if (tau < f.free) {
        const F = frameAt(L, Math.max(0, tau));
        C = s.c.clone().applyQuaternion(F.q).add(F.p).addScaledVector(f.drift, Math.max(0, tau));
        Q = F.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(f.wob.clone().normalize(), f.wob.length() * Math.max(0, tau)));
      } else {
        const d = tau - f.free;
        C = f.C0.clone().addScaledVector(f.v, d);
        C.y -= 0.5 * SHATTER.gravity * d * d;
        const ang = f.w.length() * d;
        Q = ang > 1e-9 ? new THREE.Quaternion().setFromAxisAngle(f.w.clone().normalize(), ang).multiply(f.Q0) : f.Q0.clone();
        // resting on the floor: never below it
        let m = Infinity;
        for (const p of s.pts) m = Math.min(m, p.clone().sub(s.c).applyQuaternion(Q).add(C).y);
        if (m < 0) C.y -= m;
      }
      out[i] = { C, Q, r: s.r };
    });
    return out;
  }
}

// ---------------------------------------------------------------- the chips

/**
 * The chips `tau` s after landing: NCHIP flat triangles (three world points each; all zero = not drawn). Each is born
 * near the strike, flies out and up, tumbling, and on reaching the floor bounces once and slides to a stop.
 */
export function chipsAt(L: Touchdown, tau: number) {
  const C = CHIPS;
  const out: THREE.Vector3[] = [];
  const g = SHATTER.gravity;
  const zero = () => out.push(V3(0, 0, 0), V3(0, 0, 0), V3(0, 0, 0));
  const glass = V3(L.pos.x, 0, L.pos.z);
  for (let i = 0; i < C.count; i++) {
    const h = (k: number) => hash(i * 17.17 + k * 3.31 + 500);
    const born = lerp(C.born[0], C.born[1], h(1) * h(1));
    const d = tau - born;
    if (d <= 0) {
      zero();
      continue;
    }
    // (it grows out of the crack over its first 30 ms rather than popping on)
    const size = lerp(C.size[0], C.size[1], h(2) * h(2)) * smooth(d / 0.03);
    // where it starts: near the strike, low, a little toward the glass
    const a0 = h(3) * Math.PI * 2;
    const r0 = C.spread * Math.sqrt(h(4));
    const start = V3(L.contact.x + Math.cos(a0) * r0, 0.015 + 0.12 * h(5), L.contact.z + Math.sin(a0) * r0);
    // which way: away from the glass, fanned wide; the smallest fly fastest
    let dir = new THREE.Vector2(start.x - glass.x, start.z - glass.z);
    if (dir.lengthSq() < 1e-6) dir.set(1, 0);
    dir.normalize();
    const fan = (h(6) - 0.5) * 2.6;
    dir = new THREE.Vector2(dir.x * Math.cos(fan) - dir.y * Math.sin(fan), dir.x * Math.sin(fan) + dir.y * Math.cos(fan));
    const fast = 1.25 - 0.5 * h(2) * h(2);
    const vo = lerp(C.out[0], C.out[1], h(7)) * fast;
    const vu = lerp(C.up[0], C.up[1], h(8)) * fast;
    // ballistic until it reaches the floor (its centre one size up), then one bounce, then it slides to a stop
    const y0 = start.y;
    const t1 = (vu + Math.sqrt(vu * vu + 2 * g * Math.max(0, y0 - size))) / g;
    let x: number;
    let y: number;
    if (d < t1) {
      x = vo * d;
      y = y0 + vu * d - 0.5 * g * d * d;
    } else {
      const vb = C.bounce * (g * t1 - vu);
      const t2 = (2 * vb) / g;
      const e = d - t1;
      if (e < t2) {
        x = vo * t1 + vo * C.bounce * e;
        y = size + vb * e - 0.5 * g * e * e;
      } else {
        // sliding: its speed falls off over C.slide s
        const s = e - t2;
        x = vo * t1 + vo * C.bounce * t2 + vo * C.bounce * C.slide * (1 - Math.exp(-s / C.slide));
        y = size;
      }
    }
    const centre = V3(start.x + dir.x * x, Math.max(y, size * 0.4), start.z + dir.y * x);
    // its shape and tumble (slower once it's down)
    const axis = V3(h(9) - 0.5, h(10) - 0.5, h(11) - 0.5).normalize();
    const spinT = d < t1 ? d : t1 + 0.3 * (1 - Math.exp(-(d - t1) / 0.3));
    const q = new THREE.Quaternion().setFromAxisAngle(axis, lerp(C.spin[0], C.spin[1], h(12)) * spinT + h(13) * 6.283);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + (h(14 + k) - 0.5) * 1.4;
      const rr = size * (0.6 + 0.6 * h(17 + k));
      out.push(V3(Math.cos(a) * rr, 0, Math.sin(a) * rr * (0.5 + 0.5 * h(20))).applyQuaternion(q).add(centre));
    }
  }
  return out;
}

// ---------------------------------------------------------------- the water

/**
 * The water on the floor `tau` s after landing: the puddle where the spill reached the floor first (from L.stream.t),
 * the splash's sheet and crown (for the shader), and the splash's droplets (world spheres).
 */
export function splashAt(L: Touchdown, tau: number) {
  const S = SPLASH;
  const t = L.t + tau;
  const pud = L.stream && t > L.stream.t ? { x: L.stream.x, z: L.stream.z, R: 0.03 + S.puddle * Math.sqrt(t - L.stream.t), film: S.puddleFilm } : null;
  if (tau < 0) return { on: false, centre: new THREE.Vector2(), R: 0, H: 0, lean: 0, film: 0, drops: [] as THREE.Vector4[], pud };
  const centre = new THREE.Vector2(lerp(L.contact.x, L.mouth.x, 0.6), lerp(L.contact.z, L.mouth.z, 0.6));
  const R = S.r0 + (S.radius - S.r0) * (1 - Math.exp(-tau / S.tau));
  const H = S.crown * smooth(tau / S.crownRise) * (1 - 0.25 * smooth((tau - 0.6) / 0.6));
  const lean = S.lean * (0.5 + 0.5 * smooth(tau / 0.5));
  const film = lerp(S.film[0], S.film[1], smooth(tau / 0.4));
  const drops: THREE.Vector4[] = [];
  const g = SHATTER.gravity;
  // beads thrown off the crown's scallop tips
  for (let k = 0; k < S.beads; k++) {
    const h = (j: number) => hash(k * 7.31 + j * 3.7 + 100);
    const born = 0.1 + 0.55 * h(1);
    const d = tau - born;
    if (d <= 0) {
      drops.push(new THREE.Vector4(0, 0, 0, 0));
      continue;
    }
    // at a finger's tip (where the shader's lip peaks: sin(scallops * ang + phase) = 1)
    const ang = (Math.PI / 2 - S.phase + 2 * Math.PI * (k % S.scallops)) / S.scallops + (h(2) - 0.5) * 0.05;
    const dir = new THREE.Vector2(Math.cos(ang), Math.sin(ang));
    const st = 1 + S.stretch * Math.max(0, dir.dot(L.facing));
    const Rb = (S.r0 + (S.radius - S.r0) * (1 - Math.exp(-born / S.tau))) * st;
    const Hb = S.crown * smooth(born / S.crownRise);
    const vo = 0.25 + 0.55 * h(3);
    const vu = 0.15 + 0.45 * h(4);
    const rr = Rb + lean * Hb + vo * d;
    const y = Hb + vu * d - 0.5 * g * d * d;
    const r = (0.01 + 0.018 * h(5)) * smooth(d / 0.06);
    drops.push(new THREE.Vector4(centre.x + dir.x * rr, Math.max(y, r), centre.y + dir.y * rr, y < 0 ? r * smooth(1 + y / 0.05) : r));
  }
  // a low, fast spray from the impact itself, mostly the way the mouth faces
  for (let k = 0; k < S.spray; k++) {
    const h = (j: number) => hash(k * 11.17 + j * 2.9 + 300);
    const born = 0.01 + 0.05 * h(1);
    const d = tau - born;
    if (d <= 0) {
      drops.push(new THREE.Vector4(0, 0, 0, 0));
      continue;
    }
    const base = Math.atan2(L.facing.y, L.facing.x);
    const ang = base + (h(2) - 0.5) * (h(3) < 0.7 ? 2.2 : 6.283);
    const el = 0.08 + 0.4 * h(4);
    const sp = 0.8 + 1.6 * h(5);
    const dir = new THREE.Vector2(Math.cos(ang), Math.sin(ang));
    const rr = S.r0 * 0.6 + sp * Math.cos(el) * d;
    const y = 0.02 + sp * Math.sin(el) * d - 0.5 * g * d * d;
    const r = (0.005 + 0.011 * h(6)) * smooth(d / 0.04);
    drops.push(new THREE.Vector4(centre.x + dir.x * rr, Math.max(y, r), centre.y + dir.y * rr, r));
  }
  return { on: true, centre, R, H, lean, film, drops, pud };
}

export type { GlassState };
