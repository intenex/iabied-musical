import * as THREE from 'three';

/**
 * THE FALL'S PHYSICS (chorus sub-shot "Don't have to see it coming to see the fall"): one real fall, filmed by a
 * high-speed camera. Everything the shot draws (the glass, its water, the spill, the droplets, the pieces, the
 * splash, the HUD's height readout) is a function of one clock: σ, real seconds since the glass reaches the floor
 * (negative before). The film's time t maps to σ through one time warp per chorus (FallMotion.sigma): a constant
 * slow motion (SLOWMO), plus a deliberate speed ramp at the end (ch3: the shatter in deeper slow motion from the
 * instant it lands; ch1/ch2: time all but stops an inch above the floor, on "fall", and we cut).
 *
 * The glass: a rigid tumbler of crystal and water, balanced on the table's edge. It tips (it pivots on the edge
 * under gravity), slips and slides off the edge, then flies: its centre of mass on a parabola, constant spin, no
 * easing. Its start is solved, not eased: the clock is placed so it lands on "fall" (ch1/ch2: so it is an inch
 * above the floor on "fall"), which sets how far it already leans on "Don't" (about 8°: it is going over).
 *
 * The water: ch-fall-water.ts (the level in the glass and the spill, from a fluid simulation of this same motion).
 *
 * Units: 1 = 10 cm (the table top is 75 cm, y = 7.5), seconds of real time. Edit map: ../EDIT.md, "Change the
 * fall's physics".
 */

// ---------------------------------------------------------------- the camera (film seconds per real second)
/** the slow motion from "Don't" to the landing: 6 = 180 fps played at 30 (the real fall from 75 cm takes 0.33 s, the
 * tip and the slide off the edge before it 0.17 s). The start is solved so it lands on "fall": at 6 it is 7° over at
 * the cut and visibly going on "Don't" (8°, 0.55°/frame). Higher: further over on "Don't"; lower: closer to balance,
 * its tip showing later */
export const SLOWMO = 6;
/** ch3: from the instant it lands, the slow motion deepens to this over SHATTER_RAMP film seconds (bullet time on the
 * break; 22 is the pace the break was approved at) */
export const SHATTER_SLOWMO = 22;
export const SHATTER_RAMP = 0.12;
/** ch1/ch2: time all but stops (HOLD_SLOWMO) with its lowest point HOLD_HEIGHT above the floor on "fall"; the ramp
 * starts HOLD_LEAD before "fall" and ends HOLD_TAIL after it (film seconds) */
export const HOLD_SLOWMO = 600;
export const HOLD_HEIGHT = 0.254;
export const HOLD_LEAD = 0.18;
export const HOLD_TAIL = 0.04;

// ---------------------------------------------------------------- the world
/** gravity, units/s² (9.81 m/s²) */
export const GRAVITY = 98.1;
/** the table top (75 cm) and its thickness; its edge is x = 0 (the table toward -x), along z */
export const TABLE_Y = 7.5;
export const TABLE_T = 0.42;
/** the tumbler: base and rim radius (outer), height, wall and base thickness (units) */
export const GLASS = { rb: 0.385, rt: 0.43, h: 0.95, wall: 0.034, base: 0.14 };
/** densities, g/cm³: lead crystal, water; the water's level when it stands on the table (units above the glass's bottom) */
export const RHO_GLASS = 3.0;
export const RHO_WATER = 1.0;
export const FILL = 0.62;
/** the glass's base on the lacquered table edge: friction (it sticks, pivoting, until it slips and slides off) */
export const MU = 0.3;
/** where its base centre sits relative to the edge (units, + = past the edge): 0 = balanced on the edge */
export const BASE_OFFSET = 0;
/** as it slides off, a little twist about its own axis (rad/s) and drift along the edge (units/s), per chorus:
 * the slip is never perfectly square, so it turns its facets to the light and leaves its plane */
export const TWIST = [1.1, -1.4, 0.9];
export const DRIFT_Z = [0.35, -0.45, 0.3];

// ---------------------------------------------------------------- derived: mass, centre of mass, inertia
const RAD = (y: number) => GLASS.rb + (GLASS.rt - GLASS.rb) * Math.min(1, Math.max(0, y / GLASS.h));
const RIN = (y: number) => RAD(y) - GLASS.wall;
/** mass (any units), centre of mass height above the glass's bottom, k² (radius of gyration², about a transverse axis through it) */
export const MASS = (() => {
  const n = 2400;
  const dy = GLASS.h / n;
  let M = 0;
  let My = 0;
  let Myy = 0;
  let Mr2 = 0;
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * dy;
    const ro = RAD(y);
    const ri = y < GLASS.base ? 0 : RIN(y);
    const add = (rho: number, r0: number, r1: number) => {
      const m = rho * Math.PI * (r1 * r1 - r0 * r0) * dy;
      M += m;
      My += m * y;
      Myy += m * y * y;
      Mr2 += (rho * Math.PI * (r1 ** 4 - r0 ** 4) * dy) / 2;
    };
    add(RHO_GLASS, ri, ro);
    if (y >= GLASS.base && y <= FILL) add(RHO_WATER, 0, ri);
  }
  const yc = My / M;
  const k2 = (Mr2 / 2 + Myy - M * yc * yc) / M;
  return { yc, k2 };
})();

/** the water's volume (units³) when it stands level at FILL */
export const WATER_VOLUME = (() => {
  let v = 0;
  const n = 400;
  const dy = (FILL - GLASS.base) / n;
  for (let i = 0; i < n; i++) v += Math.PI * RIN(GLASS.base + (i + 0.5) * dy) ** 2 * dy;
  return v;
})();

// ---------------------------------------------------------------- the tip and the slide off the edge
/**
 * The glass on the table's edge, in the plane it tips in (x, y): a rigid body (the trapezoid it is in section) with
 * contact against the table's corner and faces (stiff springs, Coulomb friction). It starts balanced, leaning
 * START_TILT on the way over (the time before that is the same motion run backward: e-folding at OMEGA_TIP).
 * Returns the motion until it leaves the table, then its state: the flight is analytic.
 */
const START_TILT = 0.004;
const K_N = 1.0e6; // contact stiffness per unit mass (1/s²): 1000 rad/s
const C_N = 1600; // contact damping per unit mass (1/s): about critical
const V_EPS = 0.001; // friction's regularisation (units/s)
const DT = 1e-5;

interface TipSample {
  s: number; // seconds since the start of the tip-off run
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  a: number; // tilt, clockwise (the top toward +x)
  w: number; // its rate
}

const TIP = (() => {
  const { yc, k2 } = MASS;
  const g = GRAVITY;
  const e = BASE_OFFSET;
  const { rb, rt, h } = GLASS;
  // the outline about the centre of mass (body), counter-clockwise
  const body = [
    [-rb, -yc],
    [rb, -yc],
    [rt, h - yc],
    [-rt, h - yc],
  ];
  const P = [0, TABLE_Y];
  // the pivot is the corner, at body (-e, -yc); the centre of mass from it: R(a) (e, yc)
  const r = Math.hypot(e, yc);
  const Ip = k2 + r * r;
  const omegaTip = Math.sqrt((g * r) / Ip);
  let a = START_TILT;
  let w = Math.sqrt((2 * g * r * (1 - Math.cos(a + Math.atan2(e, yc)))) / Ip);
  const R = (ang: number, x: number, y: number) => [Math.cos(ang) * x + Math.sin(ang) * y, -Math.sin(ang) * x + Math.cos(ang) * y];
  let [cx, cy] = R(a, e, yc);
  cx += P[0];
  cy += P[1] - g / K_N;
  let vx = w * (cy - P[1]);
  let vy = -w * (cx - P[0]);
  const out: TipSample[] = [];
  let s = 0;
  let lastContact = 0;
  let slip = -1;
  const step = 5e-4;
  let next = 0;
  for (let it = 0; it < 400000; it++) {
    let fx = 0;
    let fy = -g;
    let tq = 0; // clockwise torque per unit mass
    let contact = false;
    const world = body.map(([x, y]) => {
      const q = R(a, x, y);
      return [cx + q[0], cy + q[1]];
    });
    const push = (px: number, py: number, nx: number, ny: number, pen: number) => {
      // a contact at world point (px, py) pushing the glass along (nx, ny) by its penetration
      const rx = px - cx;
      const ry = py - cy;
      // the glass's velocity there (clockwise w: v + w (ry, -rx))
      const ux = vx + w * ry;
      const uy = vy - w * rx;
      const vn = ux * nx + uy * ny;
      const N = Math.max(0, K_N * pen - C_N * vn);
      if (N <= 0) return;
      const tx = -ny;
      const ty = nx;
      const vt = ux * tx + uy * ty;
      const F = -MU * N * Math.max(-1, Math.min(1, vt / V_EPS));
      const Fx = nx * N + tx * F;
      const Fy = ny * N + ty * F;
      fx += Fx;
      fy += Fy;
      // clockwise torque = -(r x F)_z
      tq += -(rx * Fy - ry * Fx);
      contact = true;
      if (slip < 0 && Math.abs(F) > 0 && Math.abs(vt) > V_EPS) slip = s;
    };
    // (1) the table's corner inside the glass: out through its nearest face
    let best = -Infinity;
    let bn = [0, 0];
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = world[i];
      const [x1, y1] = world[(i + 1) % 4];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const L = Math.hypot(dx, dy);
      const nx = dy / L;
      const ny = -dx / L; // outward (counter-clockwise outline)
      const d = (P[0] - x0) * nx + (P[1] - y0) * ny;
      if (d > best) {
        best = d;
        bn = [nx, ny];
      }
    }
    if (best < 0) push(P[0], P[1], -bn[0], -bn[1], -best);
    // (2) the glass's corners inside the table (its top and its front face)
    for (const [px, py] of world) {
      if (px < 0 && py < TABLE_Y && py > TABLE_Y - TABLE_T) {
        const dTop = TABLE_Y - py;
        const dSide = -px;
        if (dTop < dSide) push(px, py, 0, 1, dTop);
        else push(px, py, 1, 0, dSide);
      }
    }
    if (s >= next - 1e-12) {
      out.push({ s, cx, cy, vx, vy, a, w });
      next += step;
    }
    if (contact) lastContact = s;
    // clear of the table for 3 ms, and below its top or past its edge: it flies
    if (!contact && s - lastContact > 0.003) break;
    vx += DT * fx;
    vy += DT * fy;
    w += (DT * tq) / k2;
    cx += DT * vx;
    cy += DT * vy;
    a += DT * w;
    s += DT;
  }
  out.push({ s, cx, cy, vx, vy, a, w });
  return { samples: out, omegaTip, slip: Math.max(0, slip), free: lastContact };
})();

// ---------------------------------------------------------------- the flight and the landing
/** lowest point of the glass (world y) with its centre of mass at height cy and axis u (unit, world) */
function lowestY(cy: number, u: THREE.Vector3) {
  const s = Math.sqrt(Math.max(0, 1 - u.y * u.y));
  const { yc } = MASS;
  // the bottom rim (radius rb, at -yc along the axis) and the top rim (rt, at h - yc)
  const b = cy - yc * u.y - GLASS.rb * s;
  const t = cy + (GLASS.h - yc) * u.y - GLASS.rt * s;
  return Math.min(b, t);
}

const FREE = TIP.samples[TIP.samples.length - 1];
/** the tip-off run's time of the landing (the lowest point reaches the floor) */
const LAND_S = (() => {
  const u = new THREE.Vector3();
  const low = (f: number) => {
    const a = FREE.a + FREE.w * f;
    u.set(Math.sin(a), Math.cos(a), 0);
    return lowestY(FREE.cy + FREE.vy * f - 0.5 * GRAVITY * f * f, u);
  };
  let lo = 0;
  let hi = 2;
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2;
    if (low(m) > 0) lo = m;
    else hi = m;
  }
  return FREE.s + hi;
})();

/** σ (real seconds, 0 = the landing) at which the glass leaves the table, and when it began to slip */
export const SIGMA_FREE = FREE.s - LAND_S;
export const SIGMA_SLIP = TIP.slip - LAND_S;
const SIGMA_START = -LAND_S;

/** the glass's state at σ: its centre of mass, velocity, tilt (clockwise, about z) and spin, in the tip plane */
export function planar(sigma: number) {
  if (sigma >= SIGMA_FREE) {
    const f = sigma - SIGMA_FREE;
    return {
      cx: FREE.cx + FREE.vx * f,
      cy: FREE.cy + FREE.vy * f - 0.5 * GRAVITY * f * f,
      vx: FREE.vx,
      vy: FREE.vy - GRAVITY * f,
      a: FREE.a + FREE.w * f,
      w: FREE.w,
    };
  }
  const S = TIP.samples;
  const s = sigma - SIGMA_START;
  if (s <= 0) {
    // before the run: the same balance, further back (it leaned less and less): rotation about the corner
    const a = START_TILT * Math.exp(TIP.omegaTip * s);
    const w = TIP.omegaTip * a;
    const { yc } = MASS;
    const e = BASE_OFFSET;
    const cx = Math.cos(a) * e + Math.sin(a) * yc;
    const cy = TABLE_Y - Math.sin(a) * e + Math.cos(a) * yc;
    return { cx, cy, vx: w * (cy - TABLE_Y), vy: -w * cx, a, w };
  }
  // Hermite between samples (positions with velocities, tilt with its rate): smooth to the second
  const step = S[1].s - S[0].s;
  const i = Math.min(S.length - 2, Math.floor(s / step));
  const A = S[i];
  const B = S[i + 1];
  const hh = B.s - A.s;
  const u = Math.min(1, Math.max(0, (s - A.s) / hh));
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  const d00 = (6 * u ** 2 - 6 * u) / hh;
  const d10 = 3 * u ** 2 - 4 * u + 1;
  const d01 = (-6 * u ** 2 + 6 * u) / hh;
  const d11 = 3 * u ** 2 - 2 * u;
  const H = (p0: number, m0: number, p1: number, m1: number) => h00 * p0 + h10 * hh * m0 + h01 * p1 + h11 * hh * m1;
  const D = (p0: number, m0: number, p1: number, m1: number) => d00 * p0 + d10 * m0 + d01 * p1 + d11 * m1;
  return {
    cx: H(A.cx, A.vx, B.cx, B.vx),
    cy: H(A.cy, A.vy, B.cy, B.vy),
    vx: D(A.cx, A.vx, B.cx, B.vx),
    vy: D(A.cy, A.vy, B.cy, B.vy),
    a: H(A.a, A.w, B.a, B.w),
    w: D(A.a, A.w, B.a, B.w),
  };
}

/** how much of the twist and drift (0..1 of their rate) has built up by σ: they grow while it slides off the edge */
function slideShare(sigma: number) {
  const a = SIGMA_SLIP;
  const b = SIGMA_FREE;
  if (sigma <= a) return { rate: 0, int: 0 };
  const L = Math.max(1e-6, b - a);
  if (sigma >= b) return { rate: 1, int: L / 2 + (sigma - b) };
  const x = sigma - a;
  return { rate: x / L, int: (x * x) / (2 * L) };
}

export interface GlassPose {
  /** the glass's base centre (its local origin), world */
  pos: THREE.Vector3;
  q: THREE.Quaternion;
  /** centre of mass (world), its velocity, and the angular velocity (world, rad/s) */
  com: THREE.Vector3;
  v: THREE.Vector3;
  w: THREE.Vector3;
  /** tilt (rad, from upright) */
  tilt: number;
  /** on the table's edge still */
  onTable: boolean;
}

const Z = new THREE.Vector3(0, 0, 1);
const Y = new THREE.Vector3(0, 1, 0);

/** the glass at σ, for chorus `variant` (its twist and drift) */
export function poseAt(sigma: number, variant: number): GlassPose {
  const p = planar(sigma);
  const sh = slideShare(sigma);
  const twist = TWIST[variant] * sh.int;
  const z = DRIFT_Z[variant] * sh.int;
  const q = new THREE.Quaternion().setFromAxisAngle(Z, -p.a).multiply(new THREE.Quaternion().setFromAxisAngle(Y, twist));
  const com = new THREE.Vector3(p.cx, p.cy, z);
  const pos = com.clone().sub(new THREE.Vector3(0, MASS.yc, 0).applyQuaternion(q));
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const w = new THREE.Vector3(0, 0, -p.w).addScaledVector(axis, TWIST[variant] * sh.rate);
  return { pos, q, com, v: new THREE.Vector3(p.vx, p.vy, DRIFT_Z[variant] * sh.rate), w, tilt: p.a, onTable: sigma < SIGMA_FREE };
}

/** the lowest point of the glass (world) at a pose */
export function lowestPoint(P: GlassPose) {
  let mn = Infinity;
  const at = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const [r, y] of [
    [GLASS.rb, 0],
    [GLASS.rt, GLASS.h],
  ]) {
    for (let k = 0; k < 48; k++) {
      const an = (k / 48) * Math.PI * 2;
      v.set(Math.cos(an) * r, y, Math.sin(an) * r).applyQuaternion(P.q).add(P.pos);
      if (v.y < mn) {
        mn = v.y;
        at.copy(v);
      }
    }
  }
  // the exact height (the sampled point's x/z are close enough for the HUD's reticle)
  at.y = lowestY(P.com.y, new THREE.Vector3(0, 1, 0).applyQuaternion(P.q));
  return at;
}

/** σ at which the lowest point is `height` above the floor (on the way down) */
export function sigmaAtHeight(height: number) {
  let lo = SIGMA_FREE;
  let hi = 0;
  const low = (s: number) => {
    const p = planar(s);
    return lowestY(p.cy, new THREE.Vector3(Math.sin(p.a), Math.cos(p.a), 0));
  };
  for (let k = 0; k < 60; k++) {
    const m = (lo + hi) / 2;
    if (low(m) > height) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------- the time warp (film seconds -> σ)
const smoothInt = (u: number) => u * u * u - (u * u * u * u) / 2; // ∫ smoothstep

/** a constant rate (1/k0), ramping smoothly to 1/k1 over [ta, tb], anchored so σ(tAnchor) = sAnchor */
class Warp {
  private s0 = 0;
  constructor(
    readonly k0: number,
    readonly k1: number,
    readonly ta: number,
    readonly tb: number,
    tAnchor: number,
    sAnchor: number,
  ) {
    this.s0 = sAnchor - this.raw(tAnchor);
  }
  /** ∫ rate from ta (negative before it) */
  private raw(t: number) {
    const r0 = 1 / this.k0;
    const r1 = 1 / this.k1;
    if (t <= this.ta) return (t - this.ta) * r0;
    const L = this.tb - this.ta;
    if (t >= this.tb) return L * (r0 + (r1 - r0) * 0.5) + (t - this.tb) * r1;
    const u = (t - this.ta) / L;
    return L * (r0 * u + (r1 - r0) * smoothInt(u));
  }
  sigma(t: number) {
    return this.s0 + this.raw(t);
  }
  rate(t: number) {
    const r0 = 1 / this.k0;
    const r1 = 1 / this.k1;
    const u = Math.min(1, Math.max(0, (t - this.ta) / (this.tb - this.ta)));
    return r0 + (r1 - r0) * u * u * (3 - 2 * u);
  }
}

/**
 * One chorus's fall: the warp from the film's clock to σ, keyed to the sung words. tTip is "Don't", tFall "fall".
 * `breaks`: it lands at tLand (ch3) and the clock slows into the shatter; otherwise time all but stops with it an
 * inch above the floor on "fall".
 */
export class FallMotion {
  readonly warp: Warp;
  /** film time of the landing (breaks) or of the hold (σ frozen at HOLD_HEIGHT) */
  readonly tLand: number;
  constructor(
    readonly tTip: number,
    readonly tFall: number,
    readonly variant: number,
    readonly breaks: boolean,
    impactAfterFall: number,
  ) {
    if (breaks) {
      this.tLand = tFall + impactAfterFall;
      this.warp = new Warp(SLOWMO, SHATTER_SLOWMO, this.tLand, this.tLand + SHATTER_RAMP, this.tLand, 0);
    } else {
      this.tLand = tFall;
      this.warp = new Warp(SLOWMO, HOLD_SLOWMO, tFall - HOLD_LEAD, tFall + HOLD_TAIL, tFall, sigmaAtHeight(HOLD_HEIGHT));
    }
  }
  sigma(t: number) {
    return this.warp.sigma(t);
  }
  /** dσ/dt: real seconds per film second */
  rate(t: number) {
    return this.warp.rate(t);
  }
  pose(t: number) {
    return poseAt(this.sigma(t), this.variant);
  }
}

/** the physics a water table was simulated with (ch-fall-water.data.ts records it; a mismatch means it is stale) */
export const WATER_KEY = [MU, FILL, BASE_OFFSET, START_TILT, GLASS.rb, GLASS.rt, GLASS.h, GLASS.wall, GLASS.base, RHO_GLASS, RHO_WATER, GRAVITY, TABLE_Y]
  .map((v) => v.toPrecision(6))
  .join(',');

/** for probes and the edit map: the motion's key numbers */
export const FALL_FACTS = {
  get omegaTip() {
    return TIP.omegaTip;
  },
  get tiltFree() {
    return FREE.a;
  },
  get spin() {
    return FREE.w;
  },
  get flight() {
    return -SIGMA_FREE;
  },
  get tipOff() {
    return SIGMA_FREE - SIGMA_START;
  },
  get landTilt() {
    return FREE.a + FREE.w * -SIGMA_FREE;
  },
};
