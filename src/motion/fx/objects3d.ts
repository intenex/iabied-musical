import { C, rgba } from '../palette.ts';
import { clamp, hash, TAU } from '../math.ts';
import { Camera, type Vec3 } from '../lattice.ts';
import { fontStr } from '../type.ts';

// LATTICE showpieces: voxel number fields, neural nets, helices, lensing grids
// and accretion-disk text. All draw with Canvas2D using the Camera projector.

/** a 3D field of glyph cells the camera flies through */
export function voxelField(
  c: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  cam: Camera,
  t: number,
  o: { nx: number; ny: number; nz: number; gap: number; zOff: number; fill: number; seed?: number; ink: string; glyphs: (i: number) => string; litRate?: number; fog?: number },
) {
  const pts: { x: number; y: number; s: number; z: number; i: number }[] = [];
  const { nx, ny, nz, gap } = o;
  const depthSpan = nz * gap;
  for (let k = 0; k < nz; k++) {
    // wrap in z so the field is infinite
    const zw = ((k * gap - o.zOff) % depthSpan + depthSpan) % depthSpan;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const idx = (k * ny + j) * nx + i;
        if (hash(o.seed ?? 1, idx) > o.fill) continue;
        const p: Vec3 = [(i - (nx - 1) / 2) * gap, (j - (ny - 1) / 2) * gap * 0.62, zw];
        const q = cam.project(p);
        if (!q.ok || q.s < 0.5) continue;
        pts.push({ x: q.x, y: q.y, s: q.s, z: q.z, i: idx });
      }
  }
  pts.sort((a, b) => b.z - a.z);
  const fog = o.fog ?? depthSpan * 0.9;
  for (const p of pts) {
    const a = clamp(1 - p.z / fog) * clamp((p.z - 1.5) / 3) * 0.75;
    if (a < 0.02) continue;
    const size = p.s * 0.34;
    if (size < 3) {
      c.globalAlpha = a * 0.6;
      c.fillStyle = o.ink;
      c.fillRect(p.x - 1, p.y - 1, 2, 2);
      continue;
    }
    const lit = hash(o.seed ?? 1, p.i, Math.floor(t * (o.litRate ?? 6))) > 0.93;
    c.font = fontStr({ family: 'Martian Mono', size, weight: 400 });
    c.textAlign = 'center';
    const txt = o.glyphs(p.i + Math.floor(t * 4) * (lit ? 1 : 0));
    if (lit) {
      glow.globalAlpha = a;
      glow.font = c.font;
      glow.textAlign = 'center';
      glow.fillStyle = C.cherenkov;
      glow.fillText(txt, p.x, p.y);
    } else {
      c.globalAlpha = a * 0.85;
      c.fillStyle = o.ink;
      c.fillText(txt, p.x, p.y);
    }
    // cell frame for near cells
    if (size > 14) {
      c.globalAlpha = a * 0.25;
      c.strokeStyle = o.ink;
      c.lineWidth = 1;
      c.strokeRect(p.x - size * 2, p.y - size * 0.9, size * 4, size * 1.3);
    }
  }
  c.globalAlpha = 1;
  glow.globalAlpha = 1;
}

/** layered neural net in 3D with signal pulses */
export function neuralNet(
  ink: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  cam: Camera,
  t: number,
  o: { layers: number[]; spacing: number; spread: number; inkColor: string; pulse?: number; seed?: number; reveal?: number },
) {
  const L = o.layers;
  const nodes: Vec3[][] = L.map((n, li) =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * TAU + li * 0.5;
      const r = o.spread * (0.4 + 0.6 * hash(o.seed ?? 2, li, k));
      return [(li - (L.length - 1) / 2) * o.spacing, Math.sin(a) * r, Math.cos(a) * r] as Vec3;
    }),
  );
  const P = nodes.map((layer) => layer.map((p) => cam.project(p)));
  const rev = o.reveal ?? 1;
  // edges
  ink.save();
  ink.strokeStyle = o.inkColor;
  ink.lineWidth = 0.6;
  for (let li = 0; li < L.length - 1; li++) {
    const lr = clamp(rev * L.length - li);
    if (lr <= 0) continue;
    ink.globalAlpha = 0.18 * lr;
    ink.beginPath();
    for (const a of P[li])
      for (const b of P[li + 1]) {
        if (!a.ok || !b.ok) continue;
        ink.moveTo(a.x, a.y);
        ink.lineTo(b.x, b.y);
      }
    ink.stroke();
  }
  ink.restore();
  // pulses
  glow.save();
  glow.globalCompositeOperation = 'lighter';
  const speed = 1.6;
  for (let li = 0; li < L.length - 1; li++) {
    const ph = (t * speed - li * 0.35) % 1;
    if (ph < 0 || rev * L.length < li + 1) continue;
    for (let e = 0; e < 26; e++) {
      const a = P[li][Math.floor(hash(li, e, Math.floor(t * speed)) * P[li].length)];
      const b = P[li + 1][Math.floor(hash(li, e, 9 + Math.floor(t * speed)) * P[li + 1].length)];
      if (!a.ok || !b.ok) continue;
      const x = a.x + (b.x - a.x) * ph;
      const y = a.y + (b.y - a.y) * ph;
      glow.strokeStyle = rgba(C.cherenkov, 0.8 * (o.pulse ?? 1));
      glow.lineWidth = 2;
      glow.beginPath();
      glow.moveTo(a.x + (b.x - a.x) * Math.max(0, ph - 0.12), a.y + (b.y - a.y) * Math.max(0, ph - 0.12));
      glow.lineTo(x, y);
      glow.stroke();
    }
  }
  glow.restore();
  // nodes
  for (let li = 0; li < L.length; li++) {
    const lr = clamp(rev * L.length - li);
    if (lr <= 0) continue;
    for (const q of P[li]) {
      if (!q.ok) continue;
      const r = Math.max(2, q.s * 0.06);
      ink.globalAlpha = lr;
      ink.fillStyle = o.inkColor;
      ink.beginPath();
      ink.arc(q.x, q.y, r, 0, TAU);
      ink.fill();
      glow.globalAlpha = lr * 0.6;
      glow.fillStyle = C.cherenkovDeep;
      glow.beginPath();
      glow.arc(q.x, q.y, r * 1.8, 0, TAU);
      glow.fill();
    }
  }
  ink.globalAlpha = 1;
  glow.globalAlpha = 1;
}

/** double helix with base letters on the rungs */
export function helix(
  ink: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  cam: Camera,
  t: number,
  o: { turns: number; length: number; radius: number; spin: number; inkColor: string; letters: string; litFrom?: number; litTo?: number },
) {
  const N = Math.floor(o.turns * 14);
  const pts: { a: ReturnType<Camera['project']>; b: ReturnType<Camera['project']>; k: number; z: number }[] = [];
  for (let k = 0; k < N; k++) {
    const u = k / (N - 1);
    const y = (u - 0.5) * o.length;
    const ang = u * o.turns * TAU + t * o.spin;
    const A: Vec3 = [Math.cos(ang) * o.radius, y, Math.sin(ang) * o.radius];
    const B: Vec3 = [Math.cos(ang + Math.PI) * o.radius, y, Math.sin(ang + Math.PI) * o.radius];
    pts.push({ a: cam.project(A), b: cam.project(B), k, z: (A[2] + B[2]) / 2 });
  }
  // backbones
  for (const side of ['a', 'b'] as const) {
    ink.save();
    ink.strokeStyle = o.inkColor;
    ink.lineWidth = 2.2;
    ink.beginPath();
    pts.forEach((p, i) => {
      const q = p[side];
      if (!q.ok) return;
      if (i === 0) ink.moveTo(q.x, q.y);
      else ink.lineTo(q.x, q.y);
    });
    ink.stroke();
    ink.restore();
  }
  // rungs + letters
  for (const p of pts) {
    if (!p.a.ok || !p.b.ok) continue;
    const lit = o.litFrom !== undefined && p.k >= o.litFrom && p.k < (o.litTo ?? 0);
    const tgt = lit ? glow : ink;
    tgt.save();
    tgt.globalAlpha = 0.7;
    tgt.strokeStyle = lit ? C.cherenkov : o.inkColor;
    tgt.lineWidth = lit ? 3 : 1;
    tgt.beginPath();
    tgt.moveTo(p.a.x, p.a.y);
    tgt.lineTo(p.b.x, p.b.y);
    tgt.stroke();
    const size = Math.max(8, p.a.s * 0.1);
    tgt.font = fontStr({ family: 'Martian Mono', size, weight: 500 });
    tgt.textAlign = 'center';
    tgt.fillStyle = lit ? C.cherenkovHot : o.inkColor;
    tgt.globalAlpha = 1;
    tgt.fillText(o.letters[p.k % o.letters.length], p.a.x, p.a.y - size * 0.5);
    tgt.restore();
  }
}

/**
 * Gravitational-lensing grid: a flat grid pulled into a well at the center.
 * Drawn in perspective on the xz plane.
 */
export function wellGrid(c: CanvasRenderingContext2D, cam: Camera, o: { size: number; step: number; depth: number; color: string; alpha?: number; t: number }) {
  const n = Math.round(o.size / o.step);
  const Y = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    return -o.depth / (1 + (r * r) / 2) + Math.sin(r * 2 - o.t * 2) * 0.03;
  };
  c.save();
  c.strokeStyle = o.color;
  c.lineWidth = 1;
  for (let axis = 0; axis < 2; axis++) {
    for (let i = -n; i <= n; i++) {
      c.beginPath();
      let started = false;
      let zs = 0;
      for (let k = -n * 3; k <= n * 3; k++) {
        const a = (i * o.step);
        const b = (k * o.step) / 3;
        const x = axis ? a : b;
        const z = axis ? b : a;
        const q = cam.project([x, Y(x, z), z]);
        if (!q.ok) {
          started = false;
          continue;
        }
        zs += q.z;
        if (!started) {
          c.moveTo(q.x, q.y);
          started = true;
        } else c.lineTo(q.x, q.y);
      }
      c.globalAlpha = (o.alpha ?? 0.5) * clamp(1.4 - Math.abs(i) / n);
      c.stroke();
    }
  }
  c.restore();
}

/**
 * Words orbiting a center on tilted ellipses, spiraling in with `inflow`.
 * Letters face the camera, sized by depth.
 */
export function accretion(
  c: CanvasRenderingContext2D,
  glow: CanvasRenderingContext2D,
  cam: Camera,
  t: number,
  words: string[],
  o: { r0: number; r1: number; inflow: number; speed: number; color: string; size: number; tilt?: number; lit?: (i: number) => number },
) {
  const items: { x: number; y: number; z: number; s: number; w: string; i: number; ang: number }[] = [];
  words.forEach((w, i) => {
    const base = o.r0 + (o.r1 - o.r0) * (i / Math.max(1, words.length - 1));
    const r = base * (1 - 0.85 * o.inflow * (0.6 + 0.4 * hash(i, 3)));
    const ang = (i / words.length) * TAU + t * o.speed * (1.6 / Math.max(0.3, r));
    const p: Vec3 = [Math.cos(ang) * r, Math.sin(ang) * r * 0.12, Math.sin(ang) * r];
    const q = cam.project(p);
    if (q.ok) items.push({ x: q.x, y: q.y, z: q.z, s: q.s, w, i, ang });
  });
  items.sort((a, b) => b.z - a.z);
  for (const it of items) {
    const size = o.size * it.s * 0.01;
    const lit = o.lit?.(it.i) ?? 0;
    const tgt = lit > 0 ? glow : c;
    tgt.save();
    tgt.font = fontStr({ family: 'Fraunces', size, weight: 300 + lit * 400, italic: true });
    tgt.textAlign = 'center';
    tgt.globalAlpha = clamp(0.35 + 0.65 * (1 - it.z / 40)) * (lit > 0 ? 1 : 0.9);
    tgt.fillStyle = lit > 0 ? C.cherenkovHot : o.color;
    tgt.translate(it.x, it.y);
    tgt.rotate(-Math.cos(it.ang) * 0.12);
    tgt.fillText(it.w, 0, 0);
    tgt.restore();
  }
}
