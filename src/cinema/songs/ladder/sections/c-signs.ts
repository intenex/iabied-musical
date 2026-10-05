import * as THREE from 'three';
import { NeonSign, neonFrame, ldSurface, type GasName } from '../../../heroes/ld-neon.ts';
import { STROKE_FONT } from '../../../heroes/sh-trails.ts';
import { LD } from '../palette.ts';

/**
 * Builder C's own signs for v2 (on A's neon kit):
 *   - STENCIL NEON: block caps bent in tube with a stencil's bridges, the tube blacked out where a stencilled
 *     letter has its ties (NATIONAL SECURITY), sized to a box; open-face on raceways;
 *   - ARROW SIGNS: a painted arrow-shaped can with an inset neon outline and neon caps fitted inside, pointing
 *     left or right (the two THEY WILL! arrows, mirror images whose words still read forwards).
 * Text overflow is reported to kit/fit.ts's registry (window.__fitOverflows) for render/qa-fit.ts.
 */

type P2 = [number, number];
const ADV = 5.4; // the stroke font's advance per glyph (cap = 6 units)

function report(id: string, text: string, need: string) {
  if (typeof window === 'undefined') return;
  const list = (window.__fitOverflows ??= []);
  if (!list.some((x) => x.id === id && x.text === text)) list.push({ id, text, need });
  console.warn(`[fit] OVERFLOW ${id}: "${text}" needs ${need}`);
}

/** the width of a line in the stroke font, in caps */
const lineW = (s: string) => {
  let x = 0;
  for (const ch of s) x += ch === ' ' ? ADV * 0.75 : ADV;
  return Math.max(0, x - (ADV - 4)) / 6;
};

/**
 * STENCIL NEON lettering: one line per entry of `lines`, fitted to a box (w × h, centred on (cx, cy) in the sign's
 * plane z = 0), each stroke a tube whose longest run is blacked out at its middle (the stencil's tie). One raceway
 * per line. Returns the tube ids per line and the cap used.
 */
export function stencilText(sign: NeonSign, lines: string[], o: { id: string; cx: number; cy: number; w: number; h: number; gas: GasName; lineGap?: number; tie?: number; mount?: number; maxCap?: number }) {
  const gap = o.lineGap ?? 0.45;
  const widest = Math.max(...lines.map(lineW));
  const capByW = o.w / widest;
  const capByH = o.h / (lines.length + (lines.length - 1) * gap);
  const cap = Math.min(capByW, capByH, o.maxCap ?? Infinity);
  if (cap < (o.maxCap ?? capByH) * 0.3) report(o.id, lines.join(' / '), `cap ${cap.toFixed(3)} m in ${o.w.toFixed(2)} × ${o.h.toFixed(2)} m`);
  const unit = cap / 6;
  const tie = o.tie ?? cap * 0.09;
  const mount = o.mount ?? 0.08;
  const frame = neonFrame({ x: 0, y: 0, z: -mount });
  const radius = Math.max(0.007, cap * 0.035);
  const ids: number[][] = [];
  const blockH = lines.length * cap + (lines.length - 1) * cap * gap;
  lines.forEach((line, li) => {
    const lw = lineW(line) * cap;
    const x0 = o.cx - lw / 2;
    const yb = o.cy + blockH / 2 - cap - li * cap * (1 + gap);
    const lineIds: number[] = [];
    let x = 0;
    for (const ch of line.toUpperCase()) {
      if (ch === ' ') {
        x += ADV * 0.75;
        continue;
      }
      const g = STROKE_FONT[ch];
      if (g) {
        for (const stroke of g) {
          const pts: P2[] = stroke.map(([a, b]) => [x0 + (a + x) * unit, yb + b * unit]);
          // the stencil's tie: black out a short piece in the middle of the stroke's longest segment
          let best = 0;
          let bi = -1;
          for (let i = 0; i < pts.length - 1; i++) {
            const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            if (L > best) {
              best = L;
              bi = i;
            }
          }
          let path = pts;
          let paint: number[] = new Array(Math.max(0, pts.length - 1)).fill(0);
          if (bi >= 0 && best > tie * 3.5) {
            const [ax, ay] = pts[bi];
            const [bx, by] = pts[bi + 1];
            const k0 = 0.5 - tie / 2 / best;
            const k1 = 0.5 + tie / 2 / best;
            const m0: P2 = [ax + (bx - ax) * k0, ay + (by - ay) * k0];
            const m1: P2 = [ax + (bx - ax) * k1, ay + (by - ay) * k1];
            path = [...pts.slice(0, bi + 1), m0, m1, ...pts.slice(bi + 1)];
            paint = [...paint.slice(0, bi), 0, 1, 0, ...paint.slice(bi + 1)];
          }
          if (path.length > 1) lineIds.push(sign.tube2(frame, path, { gas: o.gas, radius, mount, paint, standoffs: 0.5, bend: radius * 1.2 }));
        }
      }
      x += ADV;
    }
    // the raceway the letters stand on
    sign.raceway({ frame: neonFrame({ x: o.cx, y: yb + cap * 0.5, z: -mount }), w: lw + cap * 0.6, h: cap * 0.18, depth: 0.12 });
    ids.push(lineIds);
  });
  return { ids, cap };
}

/**
 * AN ARROW SIGN: a painted can shaped like an arrow pointing `dir` (+1 right, −1 left), an inset neon outline
 * and fitted neon caps. Origin at the can's centre (its face at z = 0, the can behind). Returns the sign (add
 * sign.group), the outline's and the words' tube ids.
 */
export function arrowSign(o: { id: string; text: string; w: number; h: number; dir: 1 | -1; gas: GasName; paint?: string; seed?: number }) {
  const sign = new NeonSign({ minPx: 1.2 });
  const { w, h, dir } = o;
  const head = h * 0.62;
  const L = -w / 2;
  const R = w / 2;
  // the outline (pointing right), then mirrored for a left arrow
  const right: P2[] = [
    [L, -h * 0.32],
    [R - head, -h * 0.32],
    [R - head, -h / 2],
    [R, 0],
    [R - head, h / 2],
    [R - head, h * 0.32],
    [L, h * 0.32],
  ];
  const outline = right.map(([x, y]) => [x * dir, y] as P2);
  const ordered = dir > 0 ? outline : [...outline].reverse();
  const depth = 0.16;
  const shape = new THREE.Shape(ordered.map(([x, y]) => new THREE.Vector2(x, y)));
  const can = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }),
    ldSurface({ color: o.paint ?? '#1b1d24', rough: 0.45, wet: 0.55, f0: 0.045, grit: 6 }),
  );
  can.position.z = -depth;
  sign.group.add(can);
  // the inset outline tube
  const inset = h * 0.09;
  const n = outline.length;
  const ccw = dir > 0 ? 1 : -1;
  const bpts: P2[] = outline.map((p, i) => {
    const a = outline[(i + n - 1) % n];
    const b = outline[(i + 1) % n];
    const e1 = new THREE.Vector2(p[0] - a[0], p[1] - a[1]).normalize();
    const e2 = new THREE.Vector2(b[0] - p[0], b[1] - p[1]).normalize();
    const n1 = new THREE.Vector2(-e1.y, e1.x).multiplyScalar(ccw);
    const n2 = new THREE.Vector2(-e2.y, e2.x).multiplyScalar(ccw);
    const bis = n1.add(n2).normalize();
    const k = inset / Math.max(0.35, bis.dot(new THREE.Vector2(-e2.y, e2.x).multiplyScalar(ccw)));
    return [p[0] + bis.x * k, p[1] + bis.y * k];
  });
  const mount = 0.05;
  const fr = neonFrame({ x: 0, y: 0, z: 0 });
  const ring = [sign.tube2(fr, bpts, { gas: o.gas, closed: true, mount, radius: Math.max(0.007, h * 0.016), seed: (o.seed ?? 0) * 31 + 1 })];
  // the words in the shaft (the head is the arrow's)
  const shaftW = w - head - inset * 2.2;
  const cxText = (dir > 0 ? L + inset * 1.1 + shaftW / 2 : -(L + inset * 1.1 + shaftW / 2));
  const T = sign.text(o.text, { id: o.id, frame: neonFrame({ x: cxText, y: 0, z: 0 }), box: { w: shaftW, h: h * 0.64 - inset * 2 }, gas: o.gas, mount, maxLines: 1, padding: h * 0.03, seed: (o.seed ?? 0) * 31 + 7 });
  sign.light([...ring, ...T.tubes], { p0: { x: L * 0.8, y: 0, z: 0.15 }, p1: { x: R * 0.8, y: 0, z: 0.15 }, power: 1.6 });
  sign.build();
  return { sign, ring, words: T.tubes, overflow: T.overflow };
}

export { LD };
