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
 *  downL/R     stepping down: crouched, hands on the rails, the L (R) foot reaching below the rung
 */
export type PoseName = 'stand' | 'stop' | 'climbL' | 'climbR' | 'lookL' | 'lookR' | 'pointL' | 'pointR' | 'shrug' | 'downL' | 'downR';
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
};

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
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(b.x0 + i * h, b.y0 + j * h);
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
/** two-bone IK in 2D: the joint between root and target, on the side nearer `pole` */
function ik(root: V2, target: V2, a: number, b: number, pole: V2): { joint: V2; end: V2 } {
  let d = dist(root, target);
  const dir = norm(sub(target, root));
  const maxR = a + b - 1e-4;
  const minR = Math.abs(a - b) + 1e-4;
  const reach = Math.min(maxR, Math.max(minR, d));
  const end = add(root, mul(dir, reach));
  d = reach;
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const ang = Math.acos(cosA);
  const j1 = add(root, mul(rot(dir, ang), a));
  const j2 = add(root, mul(rot(dir, -ang), a));
  return { joint: dist(j1, pole) < dist(j2, pole) ? j1 : j2, end };
}

// ---------------------------------------------------------------- the poses
export const ARM_REACH = BODY.upperArm + BODY.foreArm + BODY.fist;

/** where the hands grip on a ladder of spacing s (H units): the rung above if it is in reach, else a rail */
function rungHandY(L: LadderUnits, pelvisY: number) {
  const shoulderY = pelvisY + BODY.spine;
  // the highest rung (k ≥ 1) whose centre the fists reach with a little bend
  let best = -1;
  for (let k = 1; k <= 6; k++) {
    const y = k * L.s - L.rr;
    if (y - shoulderY <= ARM_REACH * 0.93 && y >= shoulderY - 0.05) best = y;
  }
  return best;
}

interface PoseSpec {
  pelvis: V2;
  turn?: number;
  shrug?: number;
  tilt?: number;
  /** fist centres (screen L, R) and hand kinds */
  hands: [V2, V2];
  kinds: [HandKind, HandKind];
  ankles: [V2, V2];
  /** knee poles (screen L, R) */
  kneePole?: [V2, V2];
  elbowPole?: [V2, V2];
}

function spec(name: PoseName, L: LadderUnits, pointAngle: number): PoseSpec {
  const A = BODY.ankleY;
  const railX = Math.min(L.w, BODY.shoulderHalf + ARM_REACH * 0.9);
  const mirror = (p: PoseSpec): PoseSpec => ({
    ...p,
    pelvis: [-p.pelvis[0], p.pelvis[1]],
    turn: -(p.turn ?? 0),
    tilt: -(p.tilt ?? 0),
    hands: [[-p.hands[1][0], p.hands[1][1]], [-p.hands[0][0], p.hands[0][1]]],
    kinds: [p.kinds[1], p.kinds[0]],
    ankles: [[-p.ankles[1][0], p.ankles[1][1]], [-p.ankles[0][0], p.ankles[0][1]]],
    kneePole: p.kneePole && [[-p.kneePole[1][0], p.kneePole[1][1]], [-p.kneePole[0][0], p.kneePole[0][1]]],
    elbowPole: p.elbowPole && [[-p.elbowPole[1][0], p.elbowPole[1][1]], [-p.elbowPole[0][0], p.elbowPole[0][1]]],
  });
  const pelvisY = 0.515;
  const hy = rungHandY(L, pelvisY);
  const onRung = hy > 0;
  // halted: both fists on the rails at chest height, elbows down (a person standing still on a ladder)
  const halted = (): PoseSpec => ({
    pelvis: [0, pelvisY],
    hands: [[-railX, 0.73], [railX, 0.73]],
    kinds: ['rail', 'rail'],
    ankles: [[-0.062, A], [0.062, A]],
    elbowPole: [[-0.3, 0.45], [0.3, 0.45]],
  });
  switch (name) {
    case 'stand':
      return { pelvis: [0, pelvisY], hands: [[-0.168, 0.43], [0.168, 0.43]], kinds: ['rest', 'rest'], ankles: [[-0.06, A], [0.06, A]] };
    case 'stop':
      return halted();
    case 'lookL':
      return { ...halted(), turn: -1 };
    case 'lookR':
      return { ...halted(), turn: 1 };
    case 'climbL': {
      // the L hand up on the rung above, the R hand on its rail at chest height, the R knee up
      // (a raised knee seen from behind is foreshortened: lift the foot a little, the knee only a little out)
      const raised = L.s <= 0.48 ? L.s + A : Math.min(0.11, L.s * 0.3) + A;
      return {
        pelvis: [-0.012, pelvisY - 0.008],
        hands: [onRung ? [-0.11, hy] : [-railX, 0.86], [railX, 0.7]],
        kinds: [onRung ? 'grip' : 'rail', 'rail'],
        ankles: [[-0.062, A], [0.075, raised]],
        kneePole: [[-0.2, 0.25], [0.3, 0.3]],
        elbowPole: [[-0.3, 0.95], [0.3, 0.55]],
        tilt: -0.012,
      };
    }
    case 'climbR':
      return mirror(spec('climbL', L, pointAngle));
    case 'pointL': {
      const h = halted();
      const sh: V2 = [-BODY.shoulderHalf, pelvisY + BODY.spine];
      const dir = rot([-1, 0], -pointAngle);
      return { ...h, turn: -1, hands: [add(sh, mul(dir, ARM_REACH * 0.97)), h.hands[1]], kinds: ['point', h.kinds[1]] };
    }
    case 'pointR':
      return mirror(spec('pointL', L, pointAngle));
    case 'shrug':
      return {
        pelvis: [0, pelvisY],
        shrug: 0.03,
        tilt: 0.016,
        hands: [[-0.3, 0.67], [0.3, 0.67]],
        kinds: ['open', 'open'],
        ankles: [[-0.06, A], [0.06, A]],
        elbowPole: [[-0.3, 0.45], [0.3, 0.45]],
      };
    case 'downL': {
      // lowering: crouched on the R foot, hands on both rails, the L foot reaching below the rung
      const py = 0.36;
      return {
        pelvis: [0.01, py],
        hands: [[-railX, py + BODY.spine + 0.04], [railX, py + BODY.spine + 0.04]],
        kinds: ['rail', 'rail'],
        ankles: [[-0.085, -0.13], [0.07, A]],
        kneePole: [[-0.3, 0.1], [0.4, 0.45]],
      };
    }
    case 'downR':
      return mirror(spec('downL', L, pointAngle));
  }
}

/** pose → skeleton (IK for arms and legs) */
function skeleton(sp: PoseSpec): Skeleton {
  const P = sp.pelvis;
  const tilt = sp.tilt ?? 0;
  const C: V2 = [P[0] + tilt, P[1] + BODY.spine];
  const shrug = sp.shrug ?? 0;
  const shoulder: [V2, V2] = [
    [C[0] - BODY.shoulderHalf, C[1] + shrug],
    [C[0] + BODY.shoulderHalf, C[1] + shrug],
  ];
  const head: V2 = [C[0] + tilt * 1.5, C[1] + 0.135 - shrug * 0.4];
  const hip: [V2, V2] = [
    [P[0] - BODY.hipHalf, P[1]],
    [P[0] + BODY.hipHalf, P[1]],
  ];
  const elbow: V2[] = [];
  const wrist: V2[] = [];
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1;
    const fist = sp.hands[s];
    // the wrist sits a fist back from the fist's centre, toward the shoulder
    const back = norm(sub(shoulder[s], fist));
    const wTarget = add(fist, mul(back, BODY.fist));
    const pole = sp.elbowPole?.[s] ?? add(shoulder[s], [side * 0.25, -0.12]);
    const r = ik(shoulder[s], wTarget, BODY.upperArm, BODY.foreArm, pole);
    elbow.push(r.joint);
    wrist.push(r.end);
  }
  const knee: V2[] = [];
  const ankle: V2[] = [];
  for (let s = 0; s < 2; s++) {
    const side = s ? 1 : -1;
    const pole = sp.kneePole?.[s] ?? add(hip[s], [side * 0.12, -0.05]);
    const r = ik(hip[s], sp.ankles[s], BODY.thigh, BODY.shin, pole);
    knee.push(r.joint);
    ankle.push(r.end);
  }
  // the fist sits beyond the wrist along the forearm
  const hand = [0, 1].map((s) => add(wrist[s], mul(norm(sub(wrist[s], elbow[s])), BODY.fist))) as [V2, V2];
  // a grip centres the fist on the rung exactly when it is reachable
  for (let s = 0; s < 2; s++) if (dist(hand[s], sp.hands[s]) < 0.02) hand[s] = sp.hands[s];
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
    case 'rail':
      // a fist closed round the bar: a short fat capsule across it
      return sdCapsule(add(w, mul(dir, 0.012)), add(h, mul(dir, 0.012)), 0.024, 0.026);
    case 'rest':
      return sdCapsule(w, add(h, mul(dir, 0.012)), 0.02, 0.024);
    case 'open': {
      // a palm up: a flat mitten out along the forearm and a thumb up
      const palm = sdCapsule(w, add(w, mul(dir, 0.06)), 0.02, 0.016);
      const thumb = sdCapsule(add(w, mul(dir, 0.015)), add(w, [dir[0] * 0.03, 0.035]), 0.011, 0.009);
      return (x, y) => smin(palm(x, y), thumb(x, y), 0.012);
    }
    case 'point': {
      const fist = sdCapsule(w, add(w, mul(dir, 0.03)), 0.022, 0.023);
      const finger = sdCapsule(add(w, mul(dir, 0.03)), add(w, mul(dir, 0.085)), 0.011, 0.009);
      void side;
      return (x, y) => smin(fist(x, y), finger(x, y), 0.01);
    }
  }
}

function torsoPoly(k: Skeleton, role: Role): { poly: V2[]; r: number } {
  const P = k.pelvis;
  const C = k.chest;
  const u = norm(sub(C, P));
  const v: V2 = [u[1], -u[0]];
  const r = 0.024;
  const at = (base: V2, du: number, dv: number): V2 => add(add(base, mul(u, du)), mul(v, dv));
  const sh = k.shrug;
  const coat = role === 'scientist';
  const hem = coat ? -0.25 : -0.02;
  const hemHalf = coat ? 0.118 : 0.094;
  const R: V2[] = [
    at(C, 0.03 - r + sh * 0.4, 0.035),
    at(C, 0.018 - r + sh, 0.112 - r),
    at(C, -0.1, 0.104 - r),
    at(P, 0.11, 0.08 - r),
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

function parts(k: Skeleton, role: Role): Parts {
  const tp = torsoPoly(k, role);
  const torso = sdPolygon(tp.poly, tp.r);
  const neckBase = add(k.chest, [0, 0.02]);
  const neckTop = add(k.head, [0, -BODY.headR * 0.6]);
  const neck = sdCapsule(neckBase, neckTop, 0.027, 0.024);
  const body: SDF = (x, y) => smin(torso(x, y), neck(x, y), 0.02);
  let head: SDF = sdCircle(k.head, BODY.headR);
  if (k.turn) {
    const d = k.turn;
    const nose = sdCapsule(add(k.head, [d * 0.05, 0.004]), add(k.head, [d * 0.079, -0.016]), 0.012, 0.01);
    const chin = sdCapsule(add(k.head, [d * 0.03, -0.045]), add(k.head, [d * 0.05, -0.052]), 0.012, 0.012);
    const h0 = head;
    head = (x, y) => smin(smin(h0(x, y), nose(x, y), 0.022), chin(x, y), 0.02);
  }
  const arm = [0, 1].map((s) => {
    const up = sdCapsule(k.shoulder[s], k.elbow[s], 0.031, 0.026);
    const fo = sdCapsule(k.elbow[s], k.wrist[s], 0.025, 0.02);
    const hd = handSDF(k, s);
    return (x: number, y: number) => smin(smin(up(x, y), fo(x, y), 0.012), hd(x, y), 0.01);
  }) as [SDF, SDF];
  const leg = [0, 1].map((s) => {
    const side = s ? 1 : -1;
    const th = sdCapsule(k.hip[s], k.knee[s], 0.044, 0.034);
    const sh = sdCapsule(k.knee[s], k.ankle[s], 0.033, 0.023);
    const footA: V2 = add(k.ankle[s], [0, -BODY.ankleY + 0.021]);
    const ft = sdCapsule(footA, add(footA, [side * 0.042, -0.002]), 0.021, 0.02);
    return (x: number, y: number) => smin(smin(th(x, y), sh(x, y), 0.012), ft(x, y), 0.014);
  }) as [SDF, SDF];
  return { body, head, arm, leg, torso };
}

function boundsOf(k: Skeleton, pad = 0.09): Bounds {
  const pts: V2[] = [k.head, k.pelvis, ...k.hand, ...k.elbow, ...k.knee, ...k.ankle, ...k.shoulder];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - pad, y0: Math.min(...ys) - pad, x1: Math.max(...xs) + pad, y1: Math.max(...ys) + pad };
}

// ---------------------------------------------------------------- role details
function details(k: Skeleton, role: Role, plate: boolean): { closed: SDF[]; open: V2[][]; slots: Record<string, V2> } {
  const P = k.pelvis;
  const C = k.chest;
  const u = norm(sub(C, P));
  const v: V2 = [u[1], -u[0]];
  // torso-local (x across, y up from the shoulder line) → sign plane
  const T = (x: number, y: number): V2 => add(add(C, mul(v, x)), mul(u, y));
  const closed: SDF[] = [];
  const open: V2[][] = [];
  const slots: Record<string, V2> = {};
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
  return { closed, open, slots };
}

// ---------------------------------------------------------------- drawing a pose
const cache = new Map<string, PoseDrawing>();

export function drawPose(name: PoseName, role: Role, L: LadderUnits, o: { pointAngle?: number; plate?: boolean } = {}): PoseDrawing {
  const pointAngle = o.pointAngle ?? 0.2;
  const plate = o.plate ?? true;
  const key = `${name}|${role}|${L.s.toFixed(4)}|${L.rr.toFixed(4)}|${L.w.toFixed(4)}|${pointAngle.toFixed(3)}|${plate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sk = skeleton(spec(name, L, pointAngle));
  const pr = parts(sk, role);
  const B = boundsOf(sk);
  const g = BODY.gap;
  // 1. THE OUTLINE: the silhouette of everything but the head
  const all: SDF[] = [pr.body, pr.arm[0], pr.arm[1], pr.leg[0], pr.leg[1]];
  const sil = unionAll(all, 0.012);
  const strokes: Stroke[] = [];
  const crotch = add(sk.pelvis, [0, -0.06]);
  for (const p of tidy(contour(sil, B), (q) => pr.head(q[0], q[1]) < g, { openAt: crotch })) strokes.push({ pts: p, kind: 'outline' });
  // 2. THE HEAD: its circle, open where the neck goes in
  const hb: Bounds = { x0: sk.head[0] - 0.12, y0: sk.head[1] - 0.12, x1: sk.head[0] + 0.12, y1: sk.head[1] + 0.12 };
  const neckOnly: SDF = (x, y) => (y < sk.head[1] - BODY.headR * 0.3 ? pr.body(x, y) : 1);
  for (const p of tidy(contour(pr.head, hb), (q) => neckOnly(q[0], q[1]) < 0.002, { openAt: add(sk.head, [0, -BODY.headR]) })) strokes.push({ pts: p, kind: 'head' });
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
    // a plain climber wears no jacket: no hem line across the thighs
    if (i === 2 && role === 'climber') continue;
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
    for (const p of tidy(contour(me.f, B), hidden, { minLen: 0.03 })) strokes.push({ pts: p, kind: 'inner' });
  }
  // 4. DETAILS by role (hidden under an arm in front of them)
  const det = details(sk, role, plate);
  const underArm = (q: V2) => pr.arm[0](q[0], q[1]) < g || pr.arm[1](q[0], q[1]) < g;
  for (const f of det.closed) {
    for (const p of tidy(contour(f, B, 0.0025), underArm, { minLen: 0.02, step: 0.006 })) strokes.push({ pts: p, kind: 'detail' });
  }
  for (const line of det.open) {
    const dense = resample(line, 0.004);
    for (const p of tidy([dense], underArm, { minLen: 0.02, step: 0.006 })) strokes.push({ pts: p, kind: 'detail' });
  }
  const d: PoseDrawing = { name, skel: sk, strokes, slots: det.slots };
  cache.set(key, d);
  return d;
}
