/**
 * The water in No. 01's falling glass: a 2D fluid simulation (position-based fluids) of the water in the glass's
 * own frame, through the tip, the slide off the table's edge and the tumble, driven by the glass's real motion
 * (ch-fall-physics.ts). It writes the table the shot reads, src/cinema/songs/easy/sections/ch-fall-water.data.ts:
 * how much water is still in the glass and which way its surface faces (every 5 ms), and where, when and how fast
 * the water leaves the mouth (every 10 ms). The film draws the water from that table (ch-fall-water.ts).
 *
 *   npx tsx tools/dev/easy-fall-water.ts            # about a minute; rerun after changing the glass, the fill,
 *                                                  # the friction or the start in ch-fall-physics.ts
 *   npx tsx tools/dev/easy-fall-water.ts --plot out/fall/water   # also writes particle snapshots (JSON) to look at
 *
 * The simulation is the central slice of the glass (the plane it tips in), in units of 10 cm and real seconds.
 * In that frame the water feels gravity minus the glass's acceleration, and the frame's centrifugal, Euler and
 * Coriolis forces; the walls and the base are solid, the mouth is open.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { GLASS, GRAVITY, MASS, FILL, WATER_KEY, planar } from '../../src/cinema/songs/easy/sections/ch-fall-physics.ts';

const args = process.argv.slice(2);
const plotDir = args.includes('--plot') ? args[args.indexOf('--plot') + 1] : '';

// ---------------------------------------------------------------- the simulation's settings
/** particle spacing and kernel radius (units), time step and range (σ, real seconds; 0 = it lands) */
const SP = 0.012;
const HK = 2.6 * SP;
const DT = 4e-4;
const S_START = -0.75;
const S_END = 0;
const ITER = 4;
/** XSPH smoothing and the artificial pressure that keeps the free surface together */
const XSPH = 0.02;
const S_CORR = 5e-6;
/** the table's sampling: the state every OUT_DT, the water leaving the mouth binned every BIN */
const OUT_DT = 0.005;
const BIN = 0.01;

const { rb, rt, h, wall, base } = GLASS;
const yc = MASS.yc;
const Ro = (y: number) => rb + (rt - rb) * Math.min(1, Math.max(0, y / h));
const Ri = (y: number) => Ro(y) - wall;

// ---------------------------------------------------------------- the glass's motion: frame forces
function frameAt(s: number) {
  const e = 1e-4;
  const p = planar(s);
  const a = planar(s - e);
  const b = planar(s + e);
  return { a: p.a, w: p.w, wd: (b.w - a.w) / (2 * e), ax: (b.vx - a.vx) / (2 * e), ay: (b.vy - a.vy) / (2 * e), cx: p.cx, cy: p.cy, vx: p.vx, vy: p.vy };
}

// ---------------------------------------------------------------- particles (the glass's frame: base centre at the origin, y up its axis)
const PX: number[] = [];
const PY: number[] = [];
for (let y = base + SP * 0.5; y < FILL; y += SP) {
  const R = Ri(y) - SP * 0.5;
  for (let x = -R; x <= R + 1e-9; x += SP) {
    PX.push(x);
    PY.push(y);
  }
}
const N = PX.length;
const X = Float64Array.from(PX);
const Yp = Float64Array.from(PY);
const VX = new Float64Array(N);
const VY = new Float64Array(N);
const QX = new Float64Array(N);
const QY = new Float64Array(N);
const inside = new Uint8Array(N);
const exited = new Uint8Array(N);
console.log(`particles ${N}`);

const W0 = 4 / (Math.PI * HK ** 8);
const G0 = -30 / (Math.PI * HK ** 5);
const W = (r: number) => {
  const q = HK * HK - r * r;
  return q > 0 ? W0 * q * q * q : 0;
};
// rest density: an interior lattice particle
let RHO0 = 0;
for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) RHO0 += W(Math.hypot(i * SP, j * SP));
const WQ = W(0.2 * HK);

// neighbour grid
const CELL = HK;
const cellKey = (x: number, y: number) => (Math.floor(x / CELL) + 4096) * 8192 + (Math.floor(y / CELL) + 4096);
let PI_: Int32Array = new Int32Array(0);
let PJ_: Int32Array = new Int32Array(0);
function neighbours() {
  const grid = new Map<number, number[]>();
  for (let i = 0; i < N; i++) {
    const k = cellKey(QX[i], QY[i]);
    const l = grid.get(k);
    if (l) l.push(i);
    else grid.set(k, [i]);
  }
  const I: number[] = [];
  const J: number[] = [];
  for (let i = 0; i < N; i++) {
    const cx = Math.floor(QX[i] / CELL);
    const cy = Math.floor(QY[i] / CELL);
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const l = grid.get((cx + dx + 4096) * 8192 + (cy + dy + 4096));
        if (!l) continue;
        for (const j of l) {
          if (j <= i) continue;
          const rx = QX[i] - QX[j];
          const ry = QY[i] - QY[j];
          if (rx * rx + ry * ry < HK * HK) {
            I.push(i);
            J.push(j);
          }
        }
      }
  }
  PI_ = Int32Array.from(I);
  PJ_ = Int32Array.from(J);
}

/** in the cavity's column (below the rim): such a particle must stay inside the glass */
const inCavity = (x: number, y: number) => y >= base - 0.005 && y <= h && Math.abs(x) <= Ri(Math.min(h, Math.max(0, y))) + 0.005;
function project(i: number) {
  const m = 1e-4;
  let x = QX[i];
  let y = QY[i];
  if (inside[i] && y <= h) {
    const ri = Ri(Math.min(h, Math.max(0, y)));
    x = Math.max(-(ri - m), Math.min(ri - m, x));
    y = Math.max(base + m, y);
  } else if (!inside[i]) {
    const ax = Math.abs(x);
    const ro = Ro(Math.min(h, Math.max(0, y)));
    if (y > 0 && y < h && ax < ro) {
      const dOut = ro - ax;
      const dTop = h - y;
      const dBot = y;
      if (dOut <= dTop && dOut <= dBot) x = (x < 0 ? -1 : 1) * (ro + m);
      else if (dTop <= dBot) y = h + m;
      else y = -m;
    }
  }
  QX[i] = x;
  QY[i] = y;
}

// the cavity's own centroid (its section), for the surface's direction
const cavityCentroidY = (() => {
  let a = 0;
  let m = 0;
  for (let y = base; y < h; y += 0.001) {
    a += 2 * Ri(y);
    m += 2 * Ri(y) * y;
  }
  return m / a;
})();

// ---------------------------------------------------------------- run
const rho = new Float64Array(N);
const lam = new Float64Array(N);
const DX = new Float64Array(N);
const DY = new Float64Array(N);
const GX = new Float64Array(N);
const GY = new Float64Array(N);
const S2 = new Float64Array(N);
const insideRows: [number, number][] = [];
const exits: { s: number; x: number; vx: number; vy: number }[] = [];
const snaps: { s: number; a: number; x: number[]; y: number[] }[] = [];
let s = S_START;
let nextOut = S_START;
const t0 = performance.now();
for (let it = 0; s < S_END - 1e-9; it++) {
  const F = frameAt(s);
  // the frame's forces, origin at the centre of mass (0, yc): gravity less the glass's acceleration (into the
  // glass's frame), centrifugal, Euler and Coriolis. Counter-clockwise rates (the tilt is clockwise).
  const wz = -F.w;
  const az = -F.wd;
  const gwx = -F.ax;
  const gwy = -GRAVITY - F.ay;
  const ca = Math.cos(F.a);
  const sa = Math.sin(F.a);
  const glx = ca * gwx - sa * gwy;
  const gly = sa * gwx + ca * gwy;
  for (let i = 0; i < N; i++) {
    const rx = X[i];
    const ry = Yp[i] - yc;
    const ax = glx + wz * wz * rx + az * ry + 2 * wz * VY[i];
    const ay = gly + wz * wz * ry - az * rx - 2 * wz * VX[i];
    VX[i] += DT * ax;
    VY[i] += DT * ay;
    QX[i] = X[i] + DT * VX[i];
    QY[i] = Yp[i] + DT * VY[i];
    inside[i] = inCavity(X[i], Yp[i]) ? 1 : 0;
  }
  neighbours();
  const P = PI_.length;
  for (let k = 0; k < ITER; k++) {
    rho.fill(W(0));
    for (let p = 0; p < P; p++) {
      const i = PI_[p];
      const j = PJ_[p];
      const w = W(Math.hypot(QX[i] - QX[j], QY[i] - QY[j]));
      rho[i] += w;
      rho[j] += w;
    }
    GX.fill(0);
    GY.fill(0);
    S2.fill(0);
    for (let p = 0; p < P; p++) {
      const i = PI_[p];
      const j = PJ_[p];
      const rx = QX[i] - QX[j];
      const ry = QY[i] - QY[j];
      const r = Math.hypot(rx, ry);
      if (r < 1e-12) continue;
      const q = HK - r;
      const c = (G0 * q * q) / r / RHO0;
      const gx = c * rx;
      const gy = c * ry;
      GX[i] += gx;
      GY[i] += gy;
      GX[j] -= gx;
      GY[j] -= gy;
      const g2 = gx * gx + gy * gy;
      S2[i] += g2;
      S2[j] += g2;
    }
    for (let i = 0; i < N; i++) {
      const C = Math.max(rho[i] / RHO0 - 1, 0);
      lam[i] = -C / (GX[i] * GX[i] + GY[i] * GY[i] + S2[i] + 1e-4);
    }
    DX.fill(0);
    DY.fill(0);
    for (let p = 0; p < P; p++) {
      const i = PI_[p];
      const j = PJ_[p];
      const rx = QX[i] - QX[j];
      const ry = QY[i] - QY[j];
      const r = Math.hypot(rx, ry);
      if (r < 1e-12) continue;
      const q = HK - r;
      const c = (G0 * q * q) / r / RHO0;
      const corr = -S_CORR * (W(r) / WQ) ** 4;
      const f = lam[i] + lam[j] + corr;
      DX[i] += f * c * rx;
      DY[i] += f * c * ry;
      DX[j] -= f * c * rx;
      DY[j] -= f * c * ry;
    }
    for (let i = 0; i < N; i++) {
      QX[i] += DX[i];
      QY[i] += DY[i];
      project(i);
    }
  }
  // velocities, XSPH
  for (let i = 0; i < N; i++) {
    DX[i] = (QX[i] - X[i]) / DT;
    DY[i] = (QY[i] - Yp[i]) / DT;
  }
  GX.fill(0);
  GY.fill(0);
  for (let p = 0; p < P; p++) {
    const i = PI_[p];
    const j = PJ_[p];
    const w = W(Math.hypot(QX[i] - QX[j], QY[i] - QY[j])) / RHO0;
    const dvx = DX[j] - DX[i];
    const dvy = DY[j] - DY[i];
    GX[i] += XSPH * dvx * w;
    GY[i] += XSPH * dvy * w;
    GX[j] -= XSPH * dvx * w;
    GY[j] -= XSPH * dvy * w;
  }
  const sNext = s + DT;
  const Fn = frameAt(sNext);
  for (let i = 0; i < N; i++) {
    VX[i] = DX[i] + GX[i];
    VY[i] = DY[i] + GY[i];
    // leaving through the mouth: where, and how fast in the falling frame (non-rotating, about the centre of mass)
    if (!exited[i] && inside[i] && QY[i] > h) {
      exited[i] = 1;
      const ca2 = Math.cos(Fn.a);
      const sa2 = Math.sin(Fn.a);
      const rx = QX[i];
      const ry = QY[i] - yc;
      // its velocity in the glass's frame, turned to the world, plus the frame's own turning (clockwise w)
      const vlx = VX[i];
      const vly = VY[i];
      const wx = ca2 * vlx + sa2 * vly;
      const wy = -sa2 * vlx + ca2 * vly;
      const px = ca2 * rx + sa2 * ry;
      const py = -sa2 * rx + ca2 * ry;
      exits.push({ s: sNext, x: QX[i], vx: wx + Fn.w * py, vy: wy - Fn.w * px });
    }
    X[i] = QX[i];
    Yp[i] = QY[i];
  }
  s = sNext;
  if (s >= nextOut - 1e-9) {
    nextOut += OUT_DT;
    // the water still in the glass and the way its surface faces (its centroid's shift from the cavity's)
    let n = 0;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < N; i++)
      if (inCavity(X[i], Yp[i])) {
        n++;
        mx += X[i];
        my += Yp[i];
      }
    mx /= Math.max(1, n);
    my /= Math.max(1, n);
    const cavY = cavityCentroidY;
    const nx = -(mx - 0);
    const ny = -(my - cavY);
    const psi = Math.atan2(nx, ny);
    insideRows.push([n / N, psi]);
    if (plotDir && insideRows.length % 4 === 1) snaps.push({ s, a: Fn.a, x: Array.from(X, (v) => +v.toFixed(4)), y: Array.from(Yp, (v) => +v.toFixed(4)) });
  }
  if (it % 250 === 0) console.log(`σ ${s.toFixed(3)}  in ${(insideRows.at(-1)?.[0] ?? 1).toFixed(3)}  ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

// ---------------------------------------------------------------- bins of the water leaving the mouth
const bins: number[][] = [];
if (exits.length) {
  const first = Math.floor(exits[0].s / BIN) * BIN;
  for (let b0 = first; b0 < S_END; b0 += BIN) {
    const e = exits.filter((x) => x.s >= b0 && x.s < b0 + BIN);
    if (!e.length) continue;
    const m = (f: (x: (typeof e)[0]) => number) => e.reduce((a, x) => a + f(x), 0) / e.length;
    bins.push([+m((x) => x.s).toFixed(5), +m((x) => x.x).toFixed(4), +m((x) => x.vx).toFixed(3), +m((x) => x.vy).toFixed(3), +(e.length / N).toFixed(5)]);
  }
}
const out = `// GENERATED by tools/dev/easy-fall-water.ts from ch-fall-physics.ts: do not edit by hand. Rerun it after changing
// the glass, the fill, the friction or the start (the shot warns in the console when this table is stale).
// A 2D fluid simulation of the water in the glass's own frame (${N} particles), through the tip, the slide and the tumble.
export const WATER_SIM = {
  /** the physics this was simulated with (ch-fall-physics.ts WATER_KEY) */
  key: '${WATER_KEY}',
  /** the first row's σ and the rows' spacing (real seconds; 0 = it lands) */
  s0: ${S_START},
  dt: ${OUT_DT},
  /** per row: the share of the water still in the glass, the angle of its surface's normal from the glass's axis
   * (radians, + toward the glass's +x, the way it tips) */
  inside: ${JSON.stringify(insideRows.map(([f, p]) => [+f.toFixed(4), +p.toFixed(4)]))} as [number, number][],
  /** the water leaving the mouth, every ${BIN * 1000} ms: [σ, where across the mouth (the glass's x, units), velocity in
   * the falling frame (world x, y; units/s, about the centre of mass), its share of the water] */
  exits: ${JSON.stringify(bins)} as [number, number, number, number, number][],
};
`;
writeFileSync('src/cinema/songs/easy/sections/ch-fall-water.data.ts', out);
console.log(`wrote ch-fall-water.data.ts: ${insideRows.length} rows, ${bins.length} exit bins, ${(exits.length / N * 100).toFixed(1)}% left the glass; ${((performance.now() - t0) / 1000).toFixed(1)} s`);
if (plotDir) {
  mkdirSync(plotDir, { recursive: true });
  writeFileSync(`${plotDir}/snaps.json`, JSON.stringify({ yc, glass: GLASS, snaps }));
  console.log('snapshots', `${plotDir}/snaps.json`);
}
