/**
 * THE CLIMBERS' SHAPES (builder C; internal to heroes/ld-figures.ts): the 2D
 * line drawings a neon bender would bend for an animated figure sign.
 *
 * A pose is a 2D skeleton in the sign's plane (units of the figure's height H:
 * soles at y = 0, the top of the head at y ≈ 1; x to the viewer's right). Its
 * body parts are signed-distance shapes (tapered capsules, a rounded torso
 * polygon, a head circle). The sign's tubes are drawn the way a bender lays
 * out a figure:
 *   - THE OUTLINE: one tube around the figure's silhouette (the union of every
 *     part but the head), opened at the crotch where its electrodes go back;
 *   - THE HEAD: its own circle (a profile with a nose when it looks aside);
 *   - INNER LINES: where a part crosses in front of another (an arm across the
 *     chest, a jacket's hem over the thighs), its own edge inside the other,
 *     stopping a tube-gap short of every line it meets (tubes never touch);
 *   - DETAILS by role: a tie and lapels (the boss), a sash and a medal (a
 *     leader), a lab coat's opening and round glasses (the scientist), a chest
 *     name plate;
 * all as polylines (H units) that ld-figures.ts sweeps into glass tubes.
 * Pure functions; cached by role, pose and ladder spacing.
 *
 * THE CLIMB (sweep 8; the user: human motion must look natural, hands and feet must meet the rungs). The figures
 * climb the way a person climbs: both hands on a RUNG at eye height (they used to reach out to the rails, 1.4 m
 * apart, in a T-pose), both soles on the rung below. A step is one continuous gait (`gaitSpec`, u 0..1): the lead foot
 * lifts and plants on the next rung, the weight comes over it and the body hauls up, the trailing foot follows, one
 * hand lets go and reaches for the next rung as soon as it is in reach, then the other. The joints are solved in 3D
 * (hips and shoulders stand off the ladder, the knee goes toward it) and projected into the sign's plane, so a raised
 * leg foreshortens the way it does seen from behind instead of frogging out sideways. `drawMotion` draws any frame
 * of that gait; ld-figures.ts bends it into tubes on demand, so a step is a run of in-betweens, one per film frame.
 */

export type V2 = [number, number];
export type Role = 'climber' | 'boss' | 'leader' | 'scientist';
/**
 * Poses (L and R are the VIEWER's left and right):
 *  stand       on a roof, arms at the sides
 *  stop        on a rung, both fists on the rails at chest height: halted
 *  climbL/R    on a rung, the L (R) hand up on the rung above, the other on its rail, the other knee raised
 *  lookL/R     halted, the head turned to the viewer's left (right): a profile with a nose
 *  pointL/R    halted, the L (R) arm out pointing (pointAngle), the head turned with it
 *  shrug       on a roof (or a rung): shoulders up, elbows out, palms up
 *  downL/R     stepping down: the step-up stance a rung lower
 *  offL        the L hand off the rung, down at his side (peerL/R: and the head turned, peering round in the dark)
 */
export type PoseName = 'stand' | 'stop' | 'climbL' | 'climbR' | 'lookL' | 'lookR' | 'pointL' | 'pointR' | 'shrug' | 'downL' | 'downR' | 'offL' | 'peerL' | 'peerR';
export const POSES: PoseName[] = ['stand', 'stop', 'climbL', 'climbR', 'lookL', 'lookR', 'pointL', 'pointR', 'shrug', 'downL', 'downR'];

/** the ladder in figure units (H): rung spacing, rung tube radius, half the rail-to-rail width */
export interface LadderUnits {
  s: number;
  rr: number;
  w: number;
}

export type HandKind = 'grip' | 'rail' | 'rest' | 'open' | 'point';

export interface Skeleton {
  pelvis: V2;
  /** the shoulder line's centre */
  chest: V2;
  head: V2;
  /** -1 looks to the viewer's left, +1 right, 0 faces front */
  turn: number;
  shrug: number;
  shoulder: [V2, V2];
  elbow: [V2, V2];
  wrist: [V2, V2];
  hand: [V2, V2];
  handKind: [HandKind, HandKind];
  hip: [V2, V2];
  knee: [V2, V2];
  ankle: [V2, V2];
  /** how far the worst limb falls short of its target (0 = every hand and foot where it was asked to be) */
  shortest?: number;
}

/** one tube's path (H units) */
export interface Stroke {
  pts: V2[];
  /** which drawing it belongs to (the outline, the head, an inner line, a detail, the plate's text) */
  kind: 'outline' | 'head' | 'inner' | 'detail' | 'plate' | 'text';
}

export interface PoseDrawing {
  name: PoseName;
  skel: Skeleton;
  strokes: Stroke[];
  /** named points (H units) for attachments: hands, chest, head top, the plate's centre */
  slots: Record<string, V2>;
  /** the silhouette's loops (outer boundaries and holes) for the sheet-steel cut-out behind the tubes */
  fill: V2[][];
}

// ---------------------------------------------------------------- body measures (H units)
export const BODY = {
  headR: 0.066,
  /** pelvis to shoulder line */
  spine: 0.285,
  shoulderHalf: 0.1,
  hipHalf: 0.056,
  upperArm: 0.165,
  foreArm: 0.15,
  /** wrist to the fist's centre */
  fist: 0.03,
  thigh: 0.245,
  shin: 0.245,
  ankleY: 0.03,
  /** the gap a bender leaves between two tubes that would meet */
  gap: 0.013,
  /** how far the hips and the shoulders stand off the ladder's plane (for the 3D joints) */
  hipZ: 0.1,
  shoulderZ: 0.07,
  /** a hand on a rung, half its width across the bar */
  fistHalf: 0.038,
  /** the hands' half spacing on a rung */
  gripX: 0.165,
  /** the soles' half spacing on a rung */
  soleX: 0.052,
  /** the pelvis over the soles at rest on a rung (knees a little bent) */
  restPelvis: 0.5,
};

/** the person a figure is: every climber isn't the same man (the user: walks and bodies vary by person) */
export type Hair = 'crop' | 'pony' | 'bun' | 'hat';
export interface Look {
  hair: Hair;
  shoulder: number;
  hip: number;
  girth: number;
  /** we see their back (a climber on the ladder's front): the nape, the collar, the yoke of the jacket */
  back: boolean;
}
const LOOKS: Omit<Look, 'back'>[] = [
  { hair: 'crop', shoulder: 1.04, hip: 1, girth: 1.02 },
  { hair: 'hat', shoulder: 1.08, hip: 1.02, girth: 1.08 },
  { hair: 'pony', shoulder: 0.92, hip: 1.08, girth: 0.93 },
  { hair: 'crop', shoulder: 0.98, hip: 0.98, girth: 0.95 },
  { hair: 'bun', shoulder: 0.9, hip: 1.1, girth: 0.92 },
];
export function lookOf(role: Role, seed: number): Look {
  const l = LOOKS[((Math.round(seed) % LOOKS.length) + LOOKS.length) % LOOKS.length];
  if (role === 'climber') return { ...l, back: true };
  if (role === 'leader') return { ...l, hair: l.hair === 'hat' ? 'crop' : l.hair, back: true };
  // the boss and the scientist face us, and they are the one man each
  return { hair: 'crop', shoulder: 1.04, hip: 1, girth: 1.02, back: false };
}

// ---------------------------------------------------------------- 2D helpers
const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
const mul = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
const len = (a: V2) => Math.hypot(a[0], a[1]);
const norm = (a: V2): V2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
const dist = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp2 = (a: V2, b: V2, k: number): V2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const rot = (a: V2, ang: number): V2 => [a[0] * Math.cos(ang) - a[1] * Math.sin(ang), a[0] * Math.sin(ang) + a[1] * Math.cos(ang)];

// ---------------------------------------------------------------- signed distances
type SDF = (x: number, y: number) => number;

const sdCircle = (c: V2, r: number): SDF => (x, y) => Math.hypot(x - c[0], y - c[1]) - r;

/** iq's uneven capsule: a segment a→b with radii ra, rb */
function sdCapsule(a: V2, b: V2, ra: number, rb: number): SDF {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const h = bx * bx + by * by;
  if (h < 1e-10) return sdCircle(a, Math.max(ra, rb));
  const db = ra - rb;
  const cx = Math.sqrt(Math.max(1e-10, h - db * db));
  const cy = db;
  return (x, y) => {
    const px = x - a[0];
    const py = y - a[1];
    let qx = (px * by - py * bx) / h;
    const qy = (px * bx + py * by) / h;
    qx = Math.abs(qx);
    const k = cx * qy - cy * qx;
    const m = cx * qx + cy * qy;
    const n = qx * qx + qy * qy;
    if (k < 0) return Math.sqrt(h * n) - ra;
    if (k > cx) return Math.sqrt(h * (n + 1 - 2 * qy)) - rb;
    return m - ra;
  };
}

/** iq's polygon, rounded by r */
function sdPolygon(pts: V2[], r = 0): SDF {
  const n = pts.length;
  return (x, y) => {
    let d = (x - pts[0][0]) ** 2 + (y - pts[0][1]) ** 2;
    let s = 1;
    for (let i = 0, j = n - 1; i < n; j = i, i++) {
      const ex = pts[j][0] - pts[i][0];
      const ey = pts[j][1] - pts[i][1];
      const wx = x - pts[i][0];
      const wy = y - pts[i][1];
      const k = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      const bx = wx - ex * k;
      const by = wy - ey * k;
      d = Math.min(d, bx * bx + by * by);
      const c1 = y >= pts[i][1];
      const c2 = y < pts[j][1];
      const c3 = ex * wy > ey * wx;
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d) - r;
  };
}

function sdRoundRect(c: V2, hw: number, hh: number, r: number): SDF {
  return (x, y) => {
    const qx = Math.abs(x - c[0]) - hw + r;
    const qy = Math.abs(y - c[1]) - hh + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
}

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const unionAll = (fs: SDF[], k: number): SDF => (x, y) => {
  let d = fs[0](x, y);
  for (let i = 1; i < fs.length; i++) d = k > 0 ? smin(d, fs[i](x, y), k) : Math.min(d, fs[i](x, y));
  return d;
};

// ---------------------------------------------------------------- contours (marching squares)
interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** the zero contour of f inside bounds, as polylines (closed loops repeat their first point) */
export function contour(f: SDF, b: Bounds, h = 0.0035): V2[][] {
  const nx = Math.ceil((b.x1 - b.x0) / h) + 1;
  const ny = Math.ceil((b.y1 - b.y0) / h) + 1;
  const v = new Float32Array(nx * ny);
  // a narrow band: sample every 4th grid point, refine only the coarse cells a contour can be in (these are distances,
  // near enough, so a cell whose corners are all further than its diagonal has none); a step's in-betweens are drawn
  // on demand, one per film frame, per figure, and the full grid cost seconds a frame in the forest
  const C = 4;
  const cx = Math.ceil((nx - 1) / C) + 1;
  const cy = Math.ceil((ny - 1) / C) + 1;
  const coarse = new Float32Array(cx * cy);
  for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) coarse[j * cx + i] = f(b.x0 + i * C * h, b.y0 + j * C * h);
  const band = C * h * 2.2;
  for (let cj = 0; cj < cy - 1; cj++)
    for (let ci = 0; ci < cx - 1; ci++) {
      const a0 = coarse[cj * cx + ci];
      const a1 = coarse[cj * cx + ci + 1];
      const a2 = coarse[(cj + 1) * cx + ci];
      const a3 = coarse[(cj + 1) * cx + ci + 1];
      const near = Math.abs(a0) < band || Math.abs(a1) < band || Math.abs(a2) < band || Math.abs(a3) < band || a0 * a1 < 0 || a0 * a2 < 0 || a0 * a3 < 0;
      for (let j = cj * C; j <= Math.min(ny - 1, (cj + 1) * C); j++)
        for (let i = ci * C; i <= Math.min(nx - 1, (ci + 1) * C); i++) v[j * nx + i] = near ? f(b.x0 + i * h, b.y0 + j * h) : a0;
    }
  // edge ids: horizontal edge (i,j)-(i+1,j) = 2*(j*nx+i); vertical (i,j)-(i,j+1) = 2*(j*nx+i)+1
  const pt = new Map<number, V2>();
  const edgePt = (id: number): V2 => {
    let p = pt.get(id);
    if (p) return p;
    const cell = id >> 1;
    const i = cell % nx;
    const j = (cell - i) / nx;
    const a = v[j * nx + i];
    if (id & 1) {
      const c = v[(j + 1) * nx + i];
      const k = a / (a - c);
      p = [b.x0 + i * h, b.y0 + (j + k) * h];
    } else {
      const c = v[j * nx + i + 1];
      const k = a / (a - c);
      p = [b.x0 + (i + k) * h, b.y0 + j * h];
    }
    pt.set(id, p);
    return p;
  };
  const segs: [number, number][] = [];
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i] < 0 ? 1 : 0;
      const bb = v[j * nx + i + 1] < 0 ? 2 : 0;
      const c = v[(j + 1) * nx + i + 1] < 0 ? 4 : 0;
      const d = v[(j + 1) * nx + i] < 0 ? 8 : 0;
      const cs = a | bb | c | d;
      if (cs === 0 || cs === 15) continue;
      const eB = 2 * (j * nx + i);
      const eT = 2 * ((j + 1) * nx + i);
      const eL = 2 * (j * nx + i) + 1;
      const eR = 2 * (j * nx + i + 1) + 1;
      const centre = (v[j * nx + i] + v[j * nx + i + 1] + v[(j + 1) * nx + i + 1] + v[(j + 1) * nx + i]) / 4;
      switch (cs) {
        case 1: case 14: segs.push([eL, eB]); break;
        case 2: case 13: segs.push([eB, eR]); break;
        case 3: case 12: segs.push([eL, eR]); break;
        case 4: case 11: segs.push([eR, eT]); break;
        case 6: case 9: segs.push([eB, eT]); break;
        case 7: case 8: segs.push([eL, eT]); break;
        case 5:
          if (centre < 0) segs.push([eL, eT], [eB, eR]);
          else segs.push([eL, eB], [eR, eT]);
          break;
        case 10:
          if (centre < 0) segs.push([eL, eB], [eR, eT]);
          else segs.push([eL, eT], [eB, eR]);
          break;
      }
    }
  // link segments sharing an edge point
  const byEdge = new Map<number, number[]>();
  segs.forEach(([p, q], k) => {
    (byEdge.get(p) ?? byEdge.set(p, []).get(p)!).push(k);
    (byEdge.get(q) ?? byEdge.set(q, []).get(q)!).push(k);
  });
  const used = new Uint8Array(segs.length);
  const out: V2[][] = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const ids = [segs[s0][0], segs[s0][1]];
    // walk forward from the tail, then backward from the head
    for (const dir of [1, -1]) {
      for (;;) {
        const end = dir > 0 ? ids[ids.length - 1] : ids[0];
        const nxt = (byEdge.get(end) ?? []).find((k) => !used[k]);
        if (nxt === undefined) break;
        used[nxt] = 1;
        const [p, q] = segs[nxt];
        const other = p === end ? q : p;
        if (dir > 0) ids.push(other);
        else ids.unshift(other);
      }
    }
    if (ids.length >= 3) out.push(ids.map(edgePt));
  }
  return out;
}

// ---------------------------------------------------------------- polyline clean-up
function dp(pts: V2[], tol: number): V2[] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ab = sub(pts[b], pts[a]);
    const L = len(ab) || 1e-9;
    let best = -1;
    let bi = -1;
    for (let i = a + 1; i < b; i++) {
      const ap = sub(pts[i], pts[a]);
      const d = Math.abs(ap[0] * ab[1] - ap[1] * ab[0]) / L;
      if (d > best) {
        best = d;
        bi = i;
      }
    }
    if (best > tol && bi > 0) {
      keep[bi] = 1;
      stack.push([a, bi], [bi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

function chaikin(p: V2[], n: number, closed: boolean): V2[] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: V2[] = closed ? [] : [q[0]];
    const m = closed ? q.length : q.length - 1;
    for (let i = 0; i < m; i++) {
      const a = q[i];
      const b = q[(i + 1) % q.length];
      r.push(lerp2(a, b, 0.25), lerp2(a, b, 0.75));
    }
    if (!closed) r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}

function resample(p: V2[], step: number): V2[] {
  if (p.length < 2) return p;
  const out: V2[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1];
    const b = p[i];
    const L = dist(a, b);
    const n = Math.max(1, Math.ceil(L / step));
    for (let k = 1; k <= n; k++) out.push(lerp2(a, b, k / n));
  }
  return out;
}

function polyLen(p: V2[]) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += dist(p[i - 1], p[i]);
  return L;
}

const isClosed = (p: V2[]) => p.length > 3 && dist(p[0], p[p.length - 1]) < 1e-6;

/**
 * split a polyline where `hidden` is true (gaps in the drawing), open closed
 * loops at the vertex nearest `openAt` (a tube always has two ends), drop
 * scraps, then simplify, round the bends and resample.
 */
export function tidy(paths: V2[][], hidden: (p: V2) => boolean, o: { openAt?: V2; minLen?: number; step?: number; openGap?: number } = {}): V2[][] {
  const minLen = o.minLen ?? 0.025;
  const step = o.step ?? 0.014;
  const res: V2[][] = [];
  for (let path of paths) {
    let closed = isClosed(path);
    if (closed) path = path.slice(0, -1);
    const vis = path.map((p) => !hidden(p));
    const pieces: V2[][] = [];
    if (closed && vis.every(Boolean)) {
      // open the loop: start at the vertex nearest openAt (or the lowest), leave a small gap
      let k = 0;
      const ref = o.openAt;
      let best = Infinity;
      path.forEach((p, i) => {
        const d = ref ? dist(p, ref) : p[1];
        if (d < best) {
          best = d;
          k = i;
        }
      });
      const rolled = [...path.slice(k), ...path.slice(0, k), path[k]];
      // trim openGap/2 off both ends
      const g = (o.openGap ?? BODY.gap) / 2;
      pieces.push(trimEnds(rolled, g));
      closed = false;
    } else {
      // rotate a closed loop so it starts at a hidden vertex, then cut runs of visible ones
      let seq = path;
      let sv = vis;
      if (closed) {
        const h = vis.indexOf(false);
        seq = [...path.slice(h), ...path.slice(0, h)];
        sv = [...vis.slice(h), ...vis.slice(0, h)];
      }
      let run: V2[] = [];
      seq.forEach((p, i) => {
        if (sv[i]) run.push(p);
        else {
          if (run.length > 1) pieces.push(run);
          run = [];
        }
      });
      if (run.length > 1) pieces.push(run);
    }
    for (const piece of pieces) {
      if (polyLen(piece) < minLen) continue;
      const s = chaikin(dp(piece, 0.0016), 2, false);
      res.push(resample(s, step));
    }
  }
  return res;
}

function trimEnds(p: V2[], g: number): V2[] {
  const cut = (q: V2[]) => {
    let acc = 0;
    for (let i = 1; i < q.length; i++) {
      const d = dist(q[i - 1], q[i]);
      if (acc + d >= g) {
        const k = (g - acc) / d;
        return [lerp2(q[i - 1], q[i], k), ...q.slice(i)];
      }
      acc += d;
    }
    return q;
  };
  return cut(cut(p).reverse()).reverse();
}

// ---------------------------------------------------------------- inverse kinematics
type V3 = [number, number, number];
/** two-bone IK in 3D: root → joint → end (the joint on the `pole` side), the end clamped to the bones' reach */
function ik3(root: V3, target: V3, a: number, b: number, pole: V3): { joint: V3; end: V3; short: number } {
  const dv: V3 = [target[0] - root[0], target[1] - root[1], target[2] - root[2]];
  const d0 = Math.hypot(dv[0], dv[1], dv[2]) || 1e-6;
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, d0));
  const ax: V3 = [dv[0] / d0, dv[1] / d0, dv[2] / d0];
  const h = (a * a - b * b + d * d) / (2 * d);
  const r = Math.sqrt(Math.max(0, a * a - h * h));
  const pd = pole[0] * ax[0] + pole[1] * ax[1] + pole[2] * ax[2];
  let pp: V3 = [pole[0] - ax[0] * pd, pole[1] - ax[1] * pd, pole[2] - ax[2] * pd];
  const pl = Math.hypot(pp[0], pp[1], pp[2]) || 1;
  pp = [pp[0] / pl, pp[1] / pl, pp[2] / pl];
  return {
    joint: [root[0] + ax[0] * h + pp[0] * r, root[1] + ax[1] * h + pp[1] * r, root[2] + ax[2] * h + pp[2] * r],
    end: [root[0] + ax[0] * d, root[1] + ax[1] * d, root[2] + ax[2] * d],
    short: d0 - d,
  };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** minimum-jerk: no corner at a start or a stop */
const mj = (x: number) => {
  const k = clamp01(x);
  return k * k * k * (10 + k * (-15 + 6 * k));
};
const seg = (u: number, a: number, b: number) => mj((u - a) / (b - a));
/** a smooth hump: 0 outside a..b, 1 at its middle */
const hump = (u: number, a: number, b: number) => {
  const k = clamp01((u - a) / (b - a));
  return Math.sin(Math.PI * k) ** 2;
};

// ---------------------------------------------------------------- the poses
export const ARM_REACH = BODY.upperArm + BODY.foreArm + BODY.fist;

export interface PoseSpec {
  pelvis: V2;
  turn?: number;
  shrug?: number;
  tilt?: number;
  /** fist centres (screen L, R) and hand kinds */
  hands: [V2, V2];
  kinds: [HandKind, HandKind];
  ankles: [V2, V2];
  /** 1 on a ladder: the hips and shoulders stand off its plane (0 = a flat figure on a roof) */
  depth?: number;
  /** one shoulder rises as its arm reaches (screen L, R) */
  lift?: [number, number];
  /** knee poles (screen L, R), directions in the sign's frame (x right, y up, z toward the viewer) */
  kneePole?: [V3, V3];
  elbowPole?: [V3, V3];
}

/** which rung (above the feet) the hands hold at rest: the one nearest eye height */
const handRung = (L: LadderUnits) => Math.max(1, Math.round(0.9 / L.s));
const onRungs = (L: LadderUnits) => L.s > 0.3 && L.s < 0.7;

/**
 * THE GAIT: one step up one rung, u 0..1, in the frame of the rung it starts on (soles at y = 0 there). lead 0: the
 * R foot steps and the L hand reaches first; lead 1 the mirror. FOOT_PLANT is where the foot lands (a word's onset).
 */
export const GAIT = { plant: 0.3, foot: [0.03, 0.3], rise: [0.24, 0.9], trail: [0.46, 0.88], hand1: [0.2, 0.6], hand2: [0.48, 0.87], dip: 0.008, sway: 0.016 };
/** a raised leg's knee goes UP toward the chest, a little out (sweep 8): a foot a metre up the ladder is at hip height, so the
 *  hip and the ankle nearly meet in the picture and the knee swings wherever its pole says. At the old pole (out to the
 *  side) the leg stood straight out like a dancer's tree pose. The hands now start early too (`hand1`, `hand2`): with the
 *  second hand left on its rung until the body had risen most of a metre, the arms collapsed to the waist mid-step */
const gaitKnee = (sgn: number, w: number): V3 => [sgn * (0.35 - 0.1 * w), 0.2 + 0.8 * w, -1 + 0.6 * w];

export function gaitSpec(L: LadderUnits, lead: 0 | 1, u: number): PoseSpec {
  const G = GAIT;
  const A = BODY.ankleY;
  const s = L.s;
  const K = handRung(L);
  const y0 = K * s - L.rr;
  const y1 = (K + 1) * s - L.rr;
  const side = lead === 0 ? 1 : -1; // the side of the stepping foot
  const rise = seg(u, G.rise[0], G.rise[1]);
  const py = BODY.restPelvis + s * rise - G.dip * hump(u, 0, 0.3);
  // the weight goes over the standing foot before the lift, then over the stepping foot as it takes the load
  const px = side * (-G.sway * hump(u, 0, 0.36) + G.sway * 0.8 * hump(u, 0.26, 1));
  const fx = BODY.soleX;
  // the stepping foot: up and a little out round the rung, down onto the next one
  const kf = seg(u, G.foot[0], G.foot[1]);
  const lead_ankle: V2 = [side * (fx + 0.02 * Math.sin(Math.PI * kf)), A + s * kf];
  // the trailing foot stays on its rung while it can, then follows up under the body, the knee bending as it comes
  const kt = seg(u, G.trail[0], G.trail[1]);
  const legMax = BODY.thigh + BODY.shin - 0.006;
  const hipY = py;
  const tyMin = hipY - Math.sqrt(Math.max(0, legMax * legMax - BODY.hipZ * BODY.hipZ));
  const ty = Math.max(A + s * kt, tyMin) + 0.03 * hump(u, 0.4, 0.92);
  const trail_ankle: V2 = [-side * fx, Math.min(ty, A + s)];
  // the hands: L/R by side. The reaching hand arcs out round the rung it leaves, opens, and closes on the next.
  const hand = (k: number, sgn: number): V2 => [sgn * (BODY.gripX + 0.03 * Math.sin(Math.PI * k)), y0 + (y1 - y0) * k];
  const k1 = seg(u, G.hand1[0], G.hand1[1]);
  const k2 = seg(u, G.hand2[0], G.hand2[1]);
  const first = hand(k1, -side); // the hand opposite the stepping foot goes first
  const second = hand(k2, side);
  const kind = (k: number): HandKind => (k > 0.001 && k < 0.92 ? 'open' : 'grip');
  const liftFirst = 0.014 * hump(u, G.hand1[0] - 0.04, G.hand1[1] + 0.1);
  const liftSecond = 0.014 * hump(u, G.hand2[0] - 0.04, 1);
  const leftIsFirst = -side < 0;
  return {
    pelvis: [px, py],
    tilt: -side * 0.012 * hump(u, 0.28, 0.95),
    depth: 1,
    hands: leftIsFirst ? [first, second] : [second, first],
    kinds: leftIsFirst ? [kind(k1), kind(k2)] : [kind(k2), kind(k1)],
    lift: leftIsFirst ? [liftFirst, liftSecond] : [liftSecond, liftFirst],
    ankles: lead === 0 ? [trail_ankle, lead_ankle] : [lead_ankle, trail_ankle],
    // (at rest, and so at both ends of the step, the pole is the standing pose's: no pop when the move ends)
    kneePole: lead === 0 ? [gaitKnee(-1, hump(u, 0.4, 1)), gaitKnee(1, hump(u, 0, 0.75))] : [gaitKnee(-1, hump(u, 0, 0.75)), gaitKnee(1, hump(u, 0.4, 1))],
  };
}

function shiftY(p: PoseSpec, dy: number): PoseSpec {
  const up = (v: V2): V2 => [v[0], v[1] + dy];
  return { ...p, pelvis: up(p.pelvis), hands: [up(p.hands[0]), up(p.hands[1])], ankles: [up(p.ankles[0]), up(p.ankles[1])] };
}

function spec(name: PoseName, L: LadderUnits, pointAngle: number): PoseSpec {
  const A = BODY.ankleY;
  const mirror = (p: PoseSpec): PoseSpec => ({
    ...p,
    pelvis: [-p.pelvis[0], p.pelvis[1]],
    turn: -(p.turn ?? 0),
    tilt: -(p.tilt ?? 0),
    hands: [[-p.hands[1][0], p.hands[1][1]], [-p.hands[0][0], p.hands[0][1]]],
    kinds: [p.kinds[1], p.kinds[0]],
    ankles: [[-p.ankles[1][0], p.ankles[1][1]], [-p.ankles[0][0], p.ankles[0][1]]],
    lift: p.lift && [p.lift[1], p.lift[0]],
    kneePole: p.kneePole && [[-p.kneePole[1][0], p.kneePole[1][1], p.kneePole[1][2]], [-p.kneePole[0][0], p.kneePole[0][1], p.kneePole[0][2]]],
    elbowPole: p.elbowPole && [[-p.elbowPole[1][0], p.elbowPole[1][1], p.elbowPole[1][2]], [-p.elbowPole[0][0], p.elbowPole[0][1], p.elbowPole[0][2]]],
  });
  // halted on a ladder: both soles on the rung, both hands on the rung at eye height, elbows down
  const halted = (): PoseSpec => (onRungs(L) ? gaitSpec(L, 0, 0) : { pelvis: [0, BODY.restPelvis], hands: [[-0.17, 0.5], [0.17, 0.5]], kinds: ['rest', 'rest'], ankles: [[-0.06, A], [0.06, A]] });
  switch (name) {
    case 'stand':
      return { pelvis: [0, 0.512], depth: 0, hands: [[-0.158, 0.44], [0.158, 0.44]], kinds: ['rest', 'rest'], ankles: [[-0.06, A], [0.06, A]] };
    case 'stop':
      return halted();
    case 'lookL':
      return { ...halted(), turn: -1 };
    case 'lookR':
      return { ...halted(), turn: 1 };
    case 'climbL':
      // mid-step: the R foot planted on the next rung, the knee up, the L hand about to go: a stable stance to hold
      return onRungs(L) ? gaitSpec(L, 0, GAIT.plant) : halted();
    case 'climbR':
      return onRungs(L) ? gaitSpec(L, 1, GAIT.plant) : halted();
    case 'offL':
    case 'peerL':
    case 'peerR': {
      const h = halted();
      const down: V2 = [-0.2, h.pelvis[1] + 0.09];
      return { ...h, turn: name === 'peerL' ? -1 : name === 'peerR' ? 1 : 0, hands: [down, h.hands[1]], kinds: ['rest', h.kinds[1]], elbowPole: [[-0.6, -0.6, 0.1], [0.45, -1, 0.25]] };
    }
    case 'pointL': {
      const h = halted();
      const sh: V2 = [-BODY.shoulderHalf, h.pelvis[1] + BODY.spine];
      const dir = rot([-1, 0], -pointAngle);
      return { ...h, turn: -1, hands: [add(sh, mul(dir, ARM_REACH * 0.97)), h.hands[1]], kinds: ['point', h.kinds[1]] };
    }
    case 'pointR':
      return mirror(spec('pointL', L, pointAngle));
    case 'shrug':
      return {
        pelvis: [0, 0.512],
        depth: 0,
        shrug: 0.03,
        tilt: 0.016,
        hands: [[-0.3, 0.67], [0.3, 0.67]],
        kinds: ['open', 'open'],
        ankles: [[-0.06, A], [0.06, A]],
        elbowPole: [[-0.6, -0.8, 0], [0.6, -0.8, 0]],
      };
    case 'downL':
      // stepping down: the same stance as the step up, a rung lower
      return onRungs(L) ? shiftY(gaitSpec(L, 0, GAIT.plant), -L.s) : halted();
    case 'downR':
      return onRungs(L) ? shiftY(gaitSpec(L, 1, GAIT.plant), -L.s) : halted();
  }
}

/** pose → skeleton (the joints solved in 3D, projected into the sign's plane) */
function skeleton(sp: PoseSpec, look: Look): Skeleton {
  const P = sp.pelvis;
  const tilt = sp.tilt ?? 0;
  const C: V2 = [P[0] + tilt, P[1] + BODY.spine];
  const shrug = sp.shrug ?? 0;
  const lift = sp.lift ?? [0, 0];
  const depth = sp.depth ?? 0;
  const SH = BODY.shoulderHalf * look.shoulder;
  const HP = BODY.hipHalf * look.hip;
  const shoulder: [V2, V2] = [
    [C[0] - SH, C[1] + shrug + lift[0]],
    [C[0] + SH, C[1] + shrug + lift[1]],
  ];
  const head: V2 = [C[0] + tilt * 1.5, C[1] + 0.135 - shrug * 0.4];
  const hip: [V2, V2] = [
    [P[0] - HP, P[1]],
    [P[0] + HP, P[1]],
  ];
  const elbow: V2[] = [];
  const wrist: V2[] = [];
  let shortest = 0;
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1;
    const fist = sp.hands[s];
    // the wrist sits a fist back from the fist's centre, toward the shoulder
    const back = norm(sub(shoulder[s], fist));
    const wTarget = add(fist, mul(back, BODY.fist));
    const pole = sp.elbowPole?.[s] ?? ([side * 0.5, -0.45, 0.75] as V3);
    const r = ik3([shoulder[s][0], shoulder[s][1], BODY.shoulderZ * depth], [wTarget[0], wTarget[1], 0], BODY.upperArm, BODY.foreArm, pole);
    elbow.push([r.joint[0], r.joint[1]]);
    wrist.push([r.end[0], r.end[1]]);
    shortest = Math.max(shortest, r.short);
  }
  const knee: V2[] = [];
  const ankle: V2[] = [];
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1;
    // on a ladder the knee goes toward the rungs (and a little out); on a roof, a little out and forward
    const pole = sp.kneePole?.[s] ?? (depth > 0 ? ([side * 0.35, 0.2, -1] as V3) : ([side * 0.12, -0.05, 0.4] as V3));
    const r = ik3([hip[s][0], hip[s][1], BODY.hipZ * depth], [sp.ankles[s][0], sp.ankles[s][1], 0], BODY.thigh, BODY.shin, pole);
    knee.push([r.joint[0], r.joint[1]]);
    ankle.push([r.end[0], r.end[1]]);
    shortest = Math.max(shortest, r.short);
  }
  // the fist sits beyond the wrist along the forearm
  const hand = [0, 1].map((s) => add(wrist[s], mul(norm(sub(wrist[s], elbow[s])), BODY.fist))) as [V2, V2];
  // a hand on a rung centres on the rung, always: that's the contact
  for (let s = 0; s < 2; s++) if (sp.kinds[s] === 'grip' || dist(hand[s], sp.hands[s]) < 0.02) hand[s] = sp.hands[s];
  return {
    pelvis: P,
    chest: C,
    head,
    turn: sp.turn ?? 0,
    shrug,
    shoulder,
    elbow: elbow as [V2, V2],
    wrist: wrist as [V2, V2],
    hand,
    handKind: sp.kinds,
    hip,
    knee: knee as [V2, V2],
    ankle: ankle as [V2, V2],
    shortest,
  };
}

// ---------------------------------------------------------------- parts
interface Parts {
  body: SDF;
  head: SDF;
  arm: [SDF, SDF];
  leg: [SDF, SDF];
  /** the torso alone (for the hem line) */
  torso: SDF;
}

function handSDF(k: Skeleton, s: number): SDF {
  const w = k.wrist[s];
  const h = k.hand[s];
  const dir = norm(sub(h, w));
  const side = s ? 1 : -1;
  switch (k.handKind[s]) {
    case 'grip':
    case 'rail': {
      // a fist closed round the bar: the back of the hand, four knuckles along its top, the thumb under it on the inside
      const hw = BODY.fistHalf;
      const palm = sdRoundRect([h[0], h[1] - 0.004], hw, 0.024, 0.015);
      const kn: SDF[] = [0, 1, 2, 3].map((i) => sdCircle([h[0] + hw * (-0.72 + i * 0.48), h[1] + 0.017], 0.0115));
      const thumb = sdCapsule([h[0] - side * hw * 0.7, h[1] - 0.012], [h[0] - side * (hw + 0.008), h[1] + 0.006], 0.0105, 0.009);
      const heel = sdCapsule(w, [h[0], h[1] - 0.012], 0.019, 0.022);
      return (x, y) => {
        let d = Math.min(palm(x, y), thumb(x, y));
        for (const f of kn) d = Math.min(d, f(x, y));
        return smin(d, heel(x, y), 0.01);
      };
    }
    case 'rest': {
      // a relaxed hand: the palm and the fingers together, curling in a little, the thumb along them
      const tip = add(h, mul(dir, 0.03));
      const palm = sdCapsule(w, add(w, mul(dir, 0.036)), 0.018, 0.021);
      const fing = sdCapsule(add(w, mul(dir, 0.034)), add(tip, [-side * 0.006, 0]), 0.018, 0.012);
      const thumb = sdCapsule(add(w, mul(dir, 0.012)), add(w, add(mul(dir, 0.05), [-side * 0.02, 0])), 0.0085, 0.0075);
      return (x, y) => smin(Math.min(palm(x, y), fing(x, y)), thumb(x, y), 0.006);
    }
    case 'open': {
      // an open hand: a palm and four fingers spread a little along the forearm, the thumb out (reaching, or palms up)
      const n: V2 = [-dir[1], dir[0]];
      const base = add(w, mul(dir, 0.038));
      const palm = sdCapsule(w, base, 0.019, 0.024);
      const fs: SDF[] = [-1.5, -0.5, 0.5, 1.5].map((i) => {
        const r0 = add(base, mul(n, i * 0.0135));
        const L = 0.046 - Math.abs(i) * 0.005;
        const tip = add(add(r0, mul(dir, L)), mul(n, i * 0.007));
        return sdCapsule(r0, tip, 0.0085, 0.0065);
      });
      const tsgn = side * (dir[1] >= 0 ? -1 : 1);
      const thumb = sdCapsule(add(add(w, mul(dir, 0.014)), mul(n, tsgn * 0.016)), add(add(w, mul(dir, 0.04)), mul(n, tsgn * 0.046)), 0.0095, 0.0075);
      return (x, y) => {
        let d = Math.min(palm(x, y), thumb(x, y));
        for (const f of fs) d = Math.min(d, f(x, y));
        return d;
      };
    }
    case 'point': {
      const fist = sdCapsule(w, add(w, mul(dir, 0.034)), 0.021, 0.024);
      const finger = sdCapsule(add(w, mul(dir, 0.034)), add(w, mul(dir, 0.098)), 0.0095, 0.0075);
      const thumb = sdCapsule(add(w, mul(dir, 0.01)), add(w, add(mul(dir, 0.044), [0, 0.022])), 0.0085, 0.0075);
      return (x, y) => smin(Math.min(fist(x, y), finger(x, y)), thumb(x, y), 0.006);
    }
  }
}

function torsoPoly(k: Skeleton, role: Role, look: Look): { poly: V2[]; r: number } {
  const P = k.pelvis;
  const C = k.chest;
  const u = norm(sub(C, P));
  const v: V2 = [u[1], -u[0]];
  const r = 0.024;
  const at = (base: V2, du: number, dv: number): V2 => add(add(base, mul(u, du)), mul(v, dv));
  const sh = k.shrug;
  const coat = role === 'scientist';
  const G = look.girth;
  const S = look.shoulder;
  const H = look.hip;
  const hem = coat ? -0.25 : -0.03;
  const hemHalf = (coat ? 0.118 : 0.097) * H;
  // the outline a person has: the neck into the slope of the trapezius, the shoulder, the lat, a waist, the hip
  const R: V2[] = [
    at(C, 0.03 - r + sh * 0.4, 0.034),
    at(C, 0.022 - r + sh * 0.8, 0.074 * S),
    at(C, 0.012 - r + sh, 0.116 * S - r),
    at(C, -0.1, 0.106 * S * G - r),
    at(P, 0.125, 0.08 * G - r),
    at(P, 0.04, 0.09 * H * G - r),
    at(P, hem + r, hemHalf - r),
  ];
  const Lft = R.map(([x, y]) => {
    // mirror across the spine line through P along u
    const d = sub([x, y], P);
    const a = d[0] * u[0] + d[1] * u[1];
    const b = d[0] * v[0] + d[1] * v[1];
    return add(add(P, mul(u, a)), mul(v, -b));
  });
  return { poly: [...R, ...Lft.reverse()], r };
}

function parts(k: Skeleton, role: Role, look: Look): Parts {
  const tp = torsoPoly(k, role, look);
  const torso = sdPolygon(tp.poly, tp.r);
  const neckBase = add(k.chest, [0, 0.02]);
  const neckTop = add(k.head, [0, -BODY.headR * 0.6]);
  const neck = sdCapsule(neckBase, neckTop, 0.03, 0.026);
  const body: SDF = (x, y) => smin(torso(x, y), neck(x, y), 0.022);
  // the head: a cranium over a narrower jaw, not a ball
  const cranium = sdCircle(add(k.head, [0, 0.008]), BODY.headR * 0.96);
  const jaw = sdCircle(add(k.head, [0, -0.024]), BODY.headR * 0.72);
  let head: SDF = (x, y) => smin(cranium(x, y), jaw(x, y), 0.03);
  if (k.turn) {
    const d = k.turn;
    const nose = sdCapsule(add(k.head, [d * 0.05, 0.004]), add(k.head, [d * 0.079, -0.016]), 0.012, 0.01);
    const chin = sdCapsule(add(k.head, [d * 0.03, -0.045]), add(k.head, [d * 0.05, -0.052]), 0.012, 0.012);
    const h0 = head;
    head = (x, y) => smin(smin(h0(x, y), nose(x, y), 0.022), chin(x, y), 0.02);
  } else {
    // ears
    const e0 = sdCircle(add(k.head, [-BODY.headR * 0.96, -0.004]), 0.0125);
    const e1 = sdCircle(add(k.head, [BODY.headR * 0.96, -0.004]), 0.0125);
    const h0 = head;
    head = (x, y) => Math.min(h0(x, y), e0(x, y), e1(x, y));
  }
  if (look.hair === 'bun') {
    const bun = sdCircle(add(k.head, [0, BODY.headR + 0.016]), 0.03);
    const h0 = head;
    head = (x, y) => smin(h0(x, y), bun(x, y), 0.008);
  } else if (look.hair === 'hat') {
    // a hard hat: a dome and a brim
    const dome = sdCircle(add(k.head, [0, 0.016]), BODY.headR * 1.1);
    const brim = sdCapsule(add(k.head, [-BODY.headR * 1.38, 0.002]), add(k.head, [BODY.headR * 1.38, 0.002]), 0.0085, 0.0085);
    const cutTop: SDF = (x, y) => Math.max(dome(x, y), k.head[1] + 0.002 - y);
    const h0 = head;
    head = (x, y) => Math.min(h0(x, y), cutTop(x, y), brim(x, y));
  }
  const arm = [0, 1].map((s) => {
    const up = sdCapsule(k.shoulder[s], k.elbow[s], 0.034 * look.girth, 0.026 * look.girth);
    const fo = sdCapsule(k.elbow[s], k.wrist[s], 0.026 * look.girth, 0.018);
    const hd = handSDF(k, s);
    return (x: number, y: number) => smin(smin(up(x, y), fo(x, y), 0.012), hd(x, y), 0.006);
  }) as [SDF, SDF];
  const leg = [0, 1].map((s) => {
    const side = s ? 1 : -1;
    const th = sdCapsule(k.hip[s], k.knee[s], 0.05 * look.girth, 0.034 * look.girth);
    // the shin: a calf a third of the way down, tapering to the boot's top
    const calfAt = lerp2(k.knee[s], k.ankle[s], 0.34);
    const c1 = sdCapsule(k.knee[s], calfAt, 0.033 * look.girth, 0.035 * look.girth);
    const c2 = sdCapsule(calfAt, k.ankle[s], 0.035 * look.girth, 0.023);
    // a work boot: a flat sole, a heel, the toe turned out a little
    const a = k.ankle[s];
    const sole = sdRoundRect([a[0] + side * 0.012, a[1] - BODY.ankleY + 0.023], 0.04, 0.023, 0.012);
    return (x: number, y: number) => smin(smin(smin(th(x, y), c1(x, y), 0.012), c2(x, y), 0.01), sole(x, y), 0.012);
  }) as [SDF, SDF];
  return { body, head, arm, leg, torso };
}

function boundsOf(k: Skeleton, pad = 0.09): Bounds {
  const pts: V2[] = [add(k.head, [0, 0.05]), k.pelvis, ...k.hand, ...k.elbow, ...k.knee, ...k.ankle, ...k.shoulder];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad };
}

// ---------------------------------------------------------------- role details
function details(k: Skeleton, role: Role, plate: boolean, look: Look): { closed: SDF[]; open: V2[][]; hands: V2[][]; slots: Record<string, V2> } {
  const P = k.pelvis;
  const C = k.chest;
  const u = norm(sub(C, P));
  const v: V2 = [u[1], -u[0]];
  // torso-local (x across, y up from the shoulder line) → sign plane
  const T = (x: number, y: number): V2 => add(add(C, mul(v, x)), mul(u, y));
  const closed: SDF[] = [];
  const open: V2[][] = [];
  const hands: V2[][] = [];
  const slots: Record<string, V2> = {};
  // a hand on a bar: the three lines between the four fingers (a fist, not a stump)
  for (let s = 0; s < 2; s++) {
    const kind = k.handKind[s];
    if (kind !== 'grip' && kind !== 'rail') continue;
    const h = k.hand[s];
    for (const i of [0, 1, 2]) {
      const x = h[0] + BODY.fistHalf * (-0.48 + i * 0.48);
      hands.push([[x, h[1] + 0.012], [x, h[1] - 0.012]]);
    }
  }
  // the clothes a body wears: the boots' tops. (No hairline or collar arcs on the back view: under the head they read as a smile)
  for (let s = 0; s < 2; s++) {
    const a = k.ankle[s];
    const dir = norm(sub(k.knee[s], a));
    const n: V2 = [dir[1], -dir[0]];
    const c = add(a, mul(dir, 0.034));
    open.push([add(c, mul(n, 0.025)), add(c, mul(n, -0.025))]);
  }
  if (look.back) {
    const h = k.head;
    if (look.hair === 'pony') closed.push(sdCapsule(add(h, [0.004, -0.03]), add(h, [0.012, -0.135]), 0.019, 0.011));
    if (look.hair === 'hat') open.push([add(h, [0, BODY.headR * 1.0]), add(h, [0, 0.012])]);
  }
  if (role === 'boss' || role === 'scientist') {
    // lapels: from the collar out to the notch, then down to the V
    const deep = role === 'scientist' ? -0.2 : -0.16;
    for (const s of [-1, 1]) open.push([T(s * 0.036, 0.016), T(s * 0.084, -0.06), T(s * 0.06, -0.072), T(s * 0.014, deep)]);
  }
  if (role === 'boss') {
    // the tie: a knot and a blade
    closed.push(sdPolygon([T(-0.016, 0.0), T(0.016, 0.0), T(0.011, -0.024), T(-0.011, -0.024)], 0.003));
    closed.push(sdPolygon([T(-0.011, -0.03), T(0.011, -0.03), T(0.027, -0.125), T(0, -0.152), T(-0.027, -0.125)], 0.003));
  }
  if (role === 'scientist') {
    // the coat's opening below the V, down to the hem
    const hemY = -(BODY.spine + 0.25) + 0.012;
    open.push([T(0.008, -0.215), T(0.008, hemY)]);
    // a breast pocket with pens
    closed.push(sdRoundRect(T(0.06, -0.12), 0.026, 0.02, 0.004));
    open.push([T(0.048, -0.1), T(0.048, -0.072)], [T(0.062, -0.1), T(0.062, -0.078)]);
  }
  if (role === 'leader') {
    // the sash: two parallel edges from the R shoulder to the L hip
    const a = T(0.095, -0.005);
    const b = add(P, mul(v, -0.09));
    const d = norm(sub(b, a));
    const n: V2 = [d[1], -d[0]];
    for (const s of [-1, 1]) open.push([add(a, mul(n, s * 0.022)), add(b, mul(n, s * 0.022))]);
    // the medal on the L chest: a disc on a ribbon
    const m = T(-0.05, -0.11);
    closed.push(sdCircle(m, 0.022));
    open.push([T(-0.068, -0.03), add(m, [-0.008, 0.026])], [T(-0.032, -0.03), add(m, [0.008, 0.026])]);
    slots.medal = m;
  }
  // the chest name plate (the boss wears his low, under the tie)
  if (plate && role !== 'leader') {
    const c = role === 'boss' ? add(P, mul(u, 0.07)) : role === 'scientist' ? T(0, -0.11) : T(0, -0.12);
    const hw = role === 'scientist' ? 0.0 : 0.094;
    const hh = role === 'boss' ? 0.036 : 0.042;
    if (hw > 0) {
      closed.push(sdRoundRect(c, hw, hh, 0.008));
      slots.plate = c;
      slots.plateSize = [hw * 2, hh * 2];
    }
  }
  if (role === 'scientist') {
    // round glasses on the head (one lens in profile)
    if (k.turn) {
      closed.push(sdCircle(add(k.head, [k.turn * 0.04, 0.008]), 0.016));
    } else {
      closed.push(sdCircle(add(k.head, [-0.026, 0.008]), 0.016), sdCircle(add(k.head, [0.026, 0.008]), 0.016));
      open.push([add(k.head, [-0.007, 0.013]), add(k.head, [0.007, 0.013])]);
    }
  }
  slots.chest = T(0, -0.1);
  slots.headTop = add(k.head, [0, BODY.headR]);
  slots.head = k.head;
  slots.handL = k.hand[0];
  slots.handR = k.hand[1];
  slots.shoulderL = k.shoulder[0];
  slots.shoulderR = k.shoulder[1];
  slots.pelvis = P;
  return { closed, open, hands, slots };
}

// ---------------------------------------------------------------- drawing a pose
const cache = new Map<string, PoseDrawing>();

export function drawPose(name: PoseName, role: Role, L: LadderUnits, o: { pointAngle?: number; plate?: boolean; look?: Look } = {}): PoseDrawing {
  const pointAngle = o.pointAngle ?? 0.2;
  const plate = o.plate ?? true;
  const look = o.look ?? lookOf(role, 0);
  const key = `${name}|${role}|${JSON.stringify(look)}|${L.s.toFixed(4)}|${L.rr.toFixed(4)}|${L.w.toFixed(4)}|${pointAngle.toFixed(3)}|${plate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const d = drawSpec(name, spec(name, L, pointAngle), role, look, plate);
  cache.set(key, d);
  return d;
}

/**
 * ONE FRAME OF A MOVE. rise +1: the gait up one rung (u 0..1, in the frame of `base`; `from` blends in over the
 * first part so a figure can step off a roof pose); rise −1: the same gait backwards, one rung down; rise 0: `from` →
 * `to` in place (the arms and the head turn with a little overlap).
 */
export interface MotionSpec {
  rise: -1 | 0 | 1;
  from: PoseName;
  to: PoseName;
  lead: 0 | 1;
  u: number;
}

function lerpSpec(a: PoseSpec, b: PoseSpec, ku: number, kh: number): PoseSpec {
  const lp = (x: V2, y: V2, k: number) => lerp2(x, y, k);
  const liftA = a.lift ?? [0, 0];
  const liftB = b.lift ?? [0, 0];
  return {
    pelvis: lp(a.pelvis, b.pelvis, ku),
    tilt: (a.tilt ?? 0) + ((b.tilt ?? 0) - (a.tilt ?? 0)) * ku,
    shrug: (a.shrug ?? 0) + ((b.shrug ?? 0) - (a.shrug ?? 0)) * kh,
    turn: kh < 0.5 ? a.turn : b.turn,
    depth: (a.depth ?? 0) + ((b.depth ?? 0) - (a.depth ?? 0)) * ku,
    hands: [lp(a.hands[0], b.hands[0], kh), lp(a.hands[1], b.hands[1], kh)],
    kinds: [kh < 0.08 ? a.kinds[0] : kh > 0.92 ? b.kinds[0] : a.kinds[0] === b.kinds[0] ? a.kinds[0] : 'open', kh < 0.08 ? a.kinds[1] : kh > 0.92 ? b.kinds[1] : a.kinds[1] === b.kinds[1] ? a.kinds[1] : 'open'],
    lift: [liftA[0] + (liftB[0] - liftA[0]) * ku, liftA[1] + (liftB[1] - liftA[1]) * ku],
    ankles: [lp(a.ankles[0], b.ankles[0], ku), lp(a.ankles[1], b.ankles[1], ku)],
    elbowPole: b.elbowPole ?? a.elbowPole,
    kneePole: b.kneePole ?? a.kneePole,
  };
}

export function motionSpec(m: MotionSpec, L: LadderUnits, pointAngle = 0.2): PoseSpec {
  if (m.rise === 0) {
    const a = spec(m.from, L, pointAngle);
    const b = spec(m.to, L, pointAngle);
    return lerpSpec(a, b, seg(m.u, 0, 1), seg(m.u, 0.08, 1));
  }
  if (m.rise > 0) {
    const g = gaitSpec(L, m.lead, m.u);
    if (m.from === 'stop') return g;
    // stepping off another pose (the roof's stand): it blends into the gait before the foot lands
    const a = spec(m.from, L, pointAngle);
    return lerpSpec(a, g, seg(m.u, 0, 0.3), seg(m.u, 0, 0.3));
  }
  // down: the gait run backwards, in the frame of the rung below (base − 1 is the caller's)
  return gaitSpec(L, m.lead, 1 - m.u);
}

const motionCache = new Map<string, PoseDrawing>();
const MOTION_CACHE_MAX = 600;
export function drawMotion(m: MotionSpec, role: Role, L: LadderUnits, o: { pointAngle?: number; plate?: boolean; look?: Look } = {}): PoseDrawing {
  const plate = o.plate ?? true;
  const look = o.look ?? lookOf(role, 0);
  const key = `${m.rise}|${m.from}|${m.to}|${m.lead}|${m.u.toFixed(3)}|${role}|${JSON.stringify(look)}|${L.s.toFixed(4)}|${plate}|${(o.pointAngle ?? 0.2).toFixed(3)}`;
  const hit = motionCache.get(key);
  if (hit) return hit;
  const d = drawSpec(m.to, motionSpec(m, L, o.pointAngle ?? 0.2), role, look, plate, 0.0042);
  if (motionCache.size >= MOTION_CACHE_MAX) motionCache.delete(motionCache.keys().next().value as string);
  motionCache.set(key, d);
  return d;
}

/** the silhouette's loops as outer boundaries with their holes (a sheet-steel cut-out's shape) */
export function nestLoops(loops: V2[][]): { outer: V2[]; holes: V2[][] }[] {
  const area = (p: V2[]) => {
    let a = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
    return Math.abs(a) / 2;
  };
  const inside = (q: V2, p: V2[]) => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if (p[i][1] > q[1] !== p[j][1] > q[1] && q[0] < ((p[j][0] - p[i][0]) * (q[1] - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
    }
    return c;
  };
  const sorted = [...loops].sort((a, b) => area(b) - area(a));
  const out: { outer: V2[]; holes: V2[][] }[] = [];
  for (const l of sorted) {
    if (area(l) < 1e-5) continue;
    const host = out.find((o) => inside(l[0], o.outer));
    if (host) host.holes.push(l);
    else out.push({ outer: l, holes: [] });
  }
  return out;
}

function drawSpec(name: PoseName, sp: PoseSpec, role: Role, look: Look, plate: boolean, h = 0.0035): PoseDrawing {
  const sk = skeleton(sp, look);
  const pr = parts(sk, role, look);
  const B = boundsOf(sk);
  const g = BODY.gap;
  // 1. THE OUTLINE: the silhouette of everything but the head
  const all: SDF[] = [pr.body, pr.arm[0], pr.arm[1], pr.leg[0], pr.leg[1]];
  const sil = unionAll(all, 0.012);
  const strokes: Stroke[] = [];
  const crotch = add(sk.pelvis, [0, -0.06]);
  for (const p of tidy(contour(sil, B, h), (q) => pr.head(q[0], q[1]) < g, { openAt: crotch })) strokes.push({ pts: p, kind: 'outline' });
  // 2. THE HEAD: its circle, open where the neck goes in
  const hb: Bounds = { x0: sk.head[0] - 0.13, y0: sk.head[1] - 0.12, x1: sk.head[0] + 0.13, y1: sk.head[1] + 0.14 };
  const neckOnly: SDF = (x, y) => (y < sk.head[1] - BODY.headR * 0.3 ? pr.body(x, y) : 1);
  for (const p of tidy(contour(pr.head, hb, Math.min(h, 0.0035)), (q) => neckOnly(q[0], q[1]) < 0.002, { openAt: add(sk.head, [0, -BODY.headR]) })) strokes.push({ pts: p, kind: 'head' });
  // 3. INNER LINES where a part crosses in front of another. Layers (back → front):
  //    legs, body, arms. A part's edge is drawn inside another part only if it is in front of it,
  //    away from its own root joint (an arm merges into its shoulder, a leg into its hip).
  const layered: { f: SDF; z: number; root?: V2; rootR?: number }[] = [
    { f: pr.leg[0], z: 0, root: sk.hip[0], rootR: 0.12 },
    { f: pr.leg[1], z: 0, root: sk.hip[1], rootR: 0.12 },
    { f: pr.torso, z: 1 },
    { f: pr.arm[0], z: 2, root: sk.shoulder[0], rootR: 0.075 },
    { f: pr.arm[1], z: 2, root: sk.shoulder[1], rootR: 0.075 },
  ];
  for (let i = 0; i < layered.length; i++) {
    const me = layered[i];
    const others = layered.filter((_, j) => j !== i);
    const hidden = (q: V2) => {
      if (me.root && dist(q, me.root) < (me.rootR ?? 0)) return true;
      // must lie inside something behind me, and not under anything in front of me
      let inside = false;
      for (const o of others) {
        const d = o.f(q[0], q[1]);
        if (o.z > me.z && d < g) return true;
        if (o.z < me.z && d < -g) inside = true;
      }
      if (pr.head(q[0], q[1]) < g) return true;
      return !inside;
    };
    for (const p of tidy(contour(me.f, B, h), hidden, { minLen: 0.03 })) strokes.push({ pts: p, kind: 'inner' });
  }
  // 4. DETAILS by role (hidden under an arm in front of them)
  const det = details(sk, role, plate, look);
  const underArm = (q: V2) => pr.arm[0](q[0], q[1]) < g || pr.arm[1](q[0], q[1]) < g;
  for (const f of det.closed) {
    for (const p of tidy(contour(f, B, 0.0025), underArm, { minLen: 0.02, step: 0.006 })) strokes.push({ pts: p, kind: 'detail' });
  }
  for (const line of det.open) {
    const dense = resample(line, 0.004);
    for (const p of tidy([dense], underArm, { minLen: 0.02, step: 0.006 })) strokes.push({ pts: p, kind: 'detail' });
  }
  for (const line of det.hands) strokes.push({ pts: resample(line, 0.006), kind: 'detail' });
  // 5. THE CUT-OUT behind the tubes: the whole silhouette, the head with it
  const whole: SDF = (x, y) => Math.min(sil(x, y), pr.head(x, y));
  const fill = contour(whole, B, Math.max(h, 0.005)).filter(isClosed).map((p) => p.slice(0, -1));
  return { name, skel: sk, strokes, slots: det.slots, fill };
}
