// LATTICE: a tiny 3D line renderer for Canvas2D.
// Wireframes, sheets, contour surfaces and text placed in 3D, with depth cueing.
// No meshes, no z-buffer: light-line drawings where depth is expressed through
// alpha, weight and atmospheric fade, which matches the engraved/instrument look.

export type Vec3 = [number, number, number];

export const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: Vec3) => Math.hypot(a[0], a[1], a[2]),
  norm: (a: Vec3): Vec3 => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  },
  lerp: (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  rotY: (p: Vec3, a: number): Vec3 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  },
  rotX: (p: Vec3, a: number): Vec3 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
  },
  rotZ: (p: Vec3, a: number): Vec3 => {
    const c = Math.cos(a),
      s = Math.sin(a);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
  },
};

export interface Projected {
  x: number;
  y: number;
  /** view-space depth (positive in front) */
  z: number;
  /** pixels per world unit at this depth */
  s: number;
  ok: boolean;
}

/** Perspective camera. World: +y up, camera looks from `eye` toward `target`. */
export class Camera {
  eye: Vec3 = [0, 0, -10];
  target: Vec3 = [0, 0, 0];
  up: Vec3 = [0, 1, 0];
  fov = 50; // degrees, vertical
  near = 0.05;
  /** screen center + height in design units */
  cx = 960;
  cy = 540;
  h = 1080;
  roll = 0;
  private r: Vec3 = [1, 0, 0];
  private u: Vec3 = [0, 1, 0];
  private f: Vec3 = [0, 0, 1];
  private focal = 1;

  set(opts: Partial<Pick<Camera, 'eye' | 'target' | 'up' | 'fov' | 'cx' | 'cy' | 'h' | 'roll'>>) {
    Object.assign(this, opts);
    return this.update();
  }

  update() {
    this.f = v3.norm(v3.sub(this.target, this.eye));
    let r = v3.norm(v3.cross(this.up, this.f));
    let u = v3.cross(this.f, r);
    if (this.roll) {
      const c = Math.cos(this.roll),
        s = Math.sin(this.roll);
      const r2: Vec3 = v3.add(v3.scale(r, c), v3.scale(u, s));
      const u2: Vec3 = v3.add(v3.scale(u, c), v3.scale(r, -s));
      r = r2;
      u = u2;
    }
    this.r = r;
    this.u = u;
    this.focal = this.h / 2 / Math.tan((this.fov * Math.PI) / 360);
    return this;
  }

  project(p: Vec3): Projected {
    const d = v3.sub(p, this.eye);
    const z = v3.dot(d, this.f);
    if (z < this.near) return { x: 0, y: 0, z, s: 0, ok: false };
    const s = this.focal / z;
    return { x: this.cx + v3.dot(d, this.r) * s, y: this.cy - v3.dot(d, this.u) * s, z, s, ok: true };
  }
}

export interface LineStyle {
  color: string;
  width: number;
  /** alpha multiplier */
  alpha?: number;
  /** depth fog: fully faded at this view depth */
  fogFar?: number;
  fogNear?: number;
}

function fogAlpha(z: number, st: LineStyle) {
  if (!st.fogFar) return 1;
  const n = st.fogNear ?? 0;
  return Math.max(0, Math.min(1, 1 - (z - n) / (st.fogFar - n)));
}

/** draw a 3D polyline; splits into chunks so depth fog varies along the line */
export function polyline3(ctx: CanvasRenderingContext2D, cam: Camera, pts: Vec3[], st: LineStyle, closed = false) {
  const P = pts.map((p) => cam.project(p));
  if (closed) P.push(P[0]);
  ctx.strokeStyle = st.color;
  const chunk = st.fogFar ? 6 : 1e9;
  let i = 0;
  while (i < P.length - 1) {
    const end = Math.min(P.length - 1, i + chunk);
    let started = false;
    let zsum = 0;
    let zc = 0;
    ctx.beginPath();
    for (let k = i; k <= end; k++) {
      const q = P[k];
      if (!q.ok) {
        started = false;
        continue;
      }
      zsum += q.z;
      zc++;
      if (!started) {
        ctx.moveTo(q.x, q.y);
        started = true;
      } else ctx.lineTo(q.x, q.y);
    }
    const a = (st.alpha ?? 1) * fogAlpha(zc ? zsum / zc : 0, st);
    if (a > 0.003) {
      ctx.globalAlpha = a;
      ctx.lineWidth = st.width;
      ctx.stroke();
    }
    i = end;
  }
  ctx.globalAlpha = 1;
}

export function segment3(ctx: CanvasRenderingContext2D, cam: Camera, a: Vec3, b: Vec3, st: LineStyle) {
  const p = cam.project(a);
  const q = cam.project(b);
  if (!p.ok || !q.ok) return;
  const al = (st.alpha ?? 1) * fogAlpha((p.z + q.z) / 2, st);
  if (al < 0.003) return;
  ctx.globalAlpha = al;
  ctx.strokeStyle = st.color;
  ctx.lineWidth = st.width;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(q.x, q.y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** ground grid on the y = y0 plane */
export function grid3(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  opts: { y?: number; size: number; step: number; center?: [number, number] } & LineStyle,
) {
  const y = opts.y ?? 0;
  const [cx, cz] = opts.center ?? [0, 0];
  const n = Math.ceil(opts.size / opts.step);
  for (let i = -n; i <= n; i++) {
    const o = i * opts.step;
    const line1: Vec3[] = [];
    const line2: Vec3[] = [];
    for (let k = -n; k <= n; k += 1) {
      line1.push([cx + o, y, cz + k * opts.step]);
      line2.push([cx + k * opts.step, y, cz + o]);
    }
    polyline3(ctx, cam, line1, opts);
    polyline3(ctx, cam, line2, opts);
  }
}

/**
 * Place a flat 2D drawing onto a 3D plane (approximate: affine from the
 * projected origin and axis vectors, good for small or distant planes).
 * `draw` receives a context whose units are world units on the plane.
 */
export function onPlane(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  origin: Vec3,
  ax: Vec3,
  ay: Vec3,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const o = cam.project(origin);
  const px = cam.project(v3.add(origin, ax));
  const py = cam.project(v3.add(origin, ay));
  if (!o.ok || !px.ok || !py.ok) return false;
  ctx.save();
  ctx.transform(px.x - o.x, px.y - o.y, py.x - o.x, py.y - o.y, o.x, o.y);
  draw(ctx);
  ctx.restore();
  return true;
}
