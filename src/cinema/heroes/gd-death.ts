import * as THREE from 'three';
import { seg } from '../kit/anim.ts';
import { minJerk } from '../kit/motion.ts';
import { GD } from '../songs/gold/palette.ts';
import { mkCanvas, gouge, curvePts, traceOutline, hatch } from './gd-b-art.ts';
import type { GdBook, GdPage } from './gd-book.ts';
import { bookPart, type Part } from './gd-b-paper.ts';

/**
 * DEATH (No. 15 "Lead Into Gold", builder B; docs/storyboard-15.md › the choruses). The dance-of-death figure:
 * the period's allegorical skeleton cut as a WOODCUT (bold black gouged lines, cruder than the book's
 * engravings), printed on paper, cut out along the drawing and jointed with knotted thread at the neck,
 * shoulders and hips, so it dances the way a paper figure does (each part turning on its pin). He leads every
 * racer into one grave: whoever runs, Death wins. Never a corpse, never gore.
 *
 *   import { GdDeath } from '../../../heroes/gd-death.ts';
 *   const death = await GdDeath.create({ book, page, x, y, prop: 'hourglass' });   (mounted on the page at its feet)
 *   death.dance(T.no, T.death + 1.2, { step: beat * 2 });    the dance-of-death step between those times
 *   death.pose(t0, { armL: 1.2, head: -0.2 }, 0.4);          ease to a pose from t0 over 0.4 s (beckoning)
 *   update(ctx, sub) → death.update(sub.t)
 *
 *   GdDeath.create(o) → Promise<GdDeath>   o: { book; page?, x?, y? (page cm: the feet); scale?: number (default 1);
 *                          prop?: 'hourglass' (default) | 'none'; facing?: 1 (walks toward +x, default) | -1 }
 *   death.group            page.mount(x, y) (or a free group without a page): origin between the feet on the ground
 *                          line; +y up the page, +z out of the paper; ≈ 7.2 cm tall, lying on the page
 *   death.parts            { head, armL, armR, legL, legR } groups, each turning about z at its pin
 *   death.pose(t0, p, dur = 0.35)   ease the pins to p from t0: { armL, armR, legL, legR, head, lean, bob } (rad;
 *                          arms: 0 hanging, + forward/up; legs: + forward; head: + nods toward the walk;
 *                          lean: the whole figure; bob: cm up)
 *   death.dance(t0, t1, o?)   between t0 and t1 the dance step overrides the pose: o.step (s per step, default
 *                          0.8), o.amp (0..1.5, default 1); arms fling opposite the legs, the skull rocks, he bobs
 *   death.update(t)
 *   death.anchor(name) → THREE.Vector3 (local cm)  'head' | 'mouth' | 'hand' (the leading hand) | 'feet' | 'top'
 *
 * Colours: GD (palette.ts; bone = Death). Paper, ink, light: gd-book. Owner: builder B (gd-b).
 */

const PPU = 170;
const INK = GD.ink;

type Pose = { armL: number; armR: number; legL: number; legR: number; head: number; lean: number; bob: number };
const REST: Pose = { armL: 0.25, armR: -0.2, legL: 0.15, legR: -0.12, head: 0, lean: 0, bob: 0 };

interface CutSpec {
  /** extent of the drawing (cm, part-local): x0, y0, x1, y1 */
  box: [number, number, number, number];
  /** the pin (cm, part-local) */
  pivot: [number, number];
  draw(c: CanvasRenderingContext2D, P: (x: number, y: number) => [number, number], s: number): void;
  /** the fattened silhouette for the cut (drawn in any colour) */
  mask(c: CanvasRenderingContext2D, P: (x: number, y: number) => [number, number], s: number): void;
}

/** a woodcut part: printed, cut out along its drawing (+ margin), pinned at spec.pivot; the group's origin is the pin */
function cutPart(book: GdBook, spec: CutSpec, thick = 0.022): { group: THREE.Group; part: Part } {
  const [x0, y0, x1, y1] = spec.box;
  const w = x1 - x0, h = y1 - y0;
  const P = (x: number, y: number): [number, number] => [(x - x0) * PPU, (y1 - y) * PPU];
  const [ci, c] = mkCanvas(w * PPU, h * PPU);
  c.fillStyle = INK;
  c.strokeStyle = INK;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  spec.draw(c, P, PPU);
  // the cut: trace the fattened silhouette at a coarser resolution
  const MR = 40;
  const [mc, m] = mkCanvas(w * MR, h * MR);
  const Pm = (x: number, y: number): [number, number] => [(x - x0) * MR, (y1 - y) * MR];
  m.fillStyle = '#000';
  m.strokeStyle = '#000';
  m.lineCap = 'round';
  m.lineJoin = 'round';
  spec.mask(m, Pm, MR);
  const poly = traceOutline(mc, 2);
  const shape = new THREE.Shape();
  poly.forEach(([px, py], i) => {
    const X = px / MR + x0, Y = y1 - py / MR;
    if (i === 0) shape.moveTo(X, Y);
    else shape.lineTo(X, Y);
  });
  shape.closePath();
  const part = bookPart(book, shape, { rect: [x0, y0, w, h], front: { ink: ci }, thick });
  const group = new THREE.Group();
  part.group.position.set(-spec.pivot[0], -spec.pivot[1], 0);
  group.add(part.group);
  return { group, part };
}

/** a woodcut long bone from a to b (cm): a black-edged white shaft with knobbed ends, shaded along one side */
function bone(c: CanvasRenderingContext2D, P: (x: number, y: number) => [number, number], s: number, a: [number, number], b: [number, number], w: number, seed = 0) {
  const A = P(...a), B = P(...b);
  const ww = w * s;
  // the black edge: a gouged stroke, then the white core carved out of it
  gouge(c, [A, B], ww * 1.9, { seed, taper: 0.02 });
  for (const E of [A, B]) {
    c.beginPath();
    c.arc(E[0], E[1], ww * 1.05, 0, Math.PI * 2);
    c.fill();
  }
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.lineWidth = ww * 0.95;
  c.beginPath();
  c.moveTo(A[0], A[1]);
  c.lineTo(B[0], B[1]);
  c.stroke();
  for (const E of [A, B]) {
    c.beginPath();
    c.arc(E[0], E[1], ww * 0.62, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  // the shading cut along the shadow side (a woodcutter leaves a black line down the bone's far edge)
  const dx = B[0] - A[0], dy = B[1] - A[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  const side = nx > 0 ? 1 : -1;
  gouge(c, [[A[0] + nx * ww * 0.28 * side + dx * 0.15, A[1] + ny * ww * 0.28 * side + dy * 0.15], [A[0] + nx * ww * 0.28 * side + dx * 0.85, A[1] + ny * ww * 0.28 * side + dy * 0.85]], ww * 0.22, { seed: seed + 1, taper: 0.3 });
}

function boneMask(m: CanvasRenderingContext2D, P: (x: number, y: number) => [number, number], s: number, a: [number, number], b: [number, number], w: number) {
  const A = P(...a), B = P(...b);
  m.lineWidth = (w * 2.2 + 0.28) * s;
  m.beginPath();
  m.moveTo(A[0], A[1]);
  m.lineTo(B[0], B[1]);
  m.stroke();
}

// ---------------------------------------------------------------- the parts (cm; figure-local pins)
const NECK: [number, number] = [0, 5.95];
const SHOULDER_L: [number, number] = [0.6, 5.72];
const SHOULDER_R: [number, number] = [-0.6, 5.72];
const HIP_L: [number, number] = [0.28, 3.42];
const HIP_R: [number, number] = [-0.28, 3.42];

function torsoSpec(): CutSpec {
  return {
    box: [-1.0, 3.0, 1.0, 6.05],
    pivot: [0, 0],
    draw(c, P, s) {
      // the spine: a column of vertebrae
      for (let y = 5.9; y > 3.7; y -= 0.17) {
        const [x0, yy] = P(-0.09, y), [x1] = P(0.09, y);
        gouge(c, [[x0, yy], [x1, yy]], 0.1 * s, { seed: y * 10 });
      }
      // ribs: six pairs, arching out and down, each a white rib with a black edge
      for (let i = 0; i < 6; i++) {
        const y = 5.55 - i * 0.2;
        const out = 0.66 - i * 0.035;
        for (const sx of [-1, 1]) {
          const pts = curvePts((u) => {
            const x = sx * (0.08 + out * Math.sin(u * Math.PI * 0.62));
            const yy = y - 0.05 - u * u * 0.42;
            return P(x, yy);
          }, 20);
          gouge(c, pts, 0.15 * s, { seed: i * 3 + sx, taper: 0.08 });
          c.save();
          c.globalCompositeOperation = 'destination-out';
          c.lineWidth = 0.06 * s;
          c.beginPath();
          pts.forEach((p, k) => (k === 0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1])));
          c.stroke();
          c.restore();
        }
      }
      // the sternum and the collarbones
      bone(c, P, s, [0, 5.65], [0, 4.85], 0.07, 3);
      bone(c, P, s, [0.06, 5.74], [0.58, 5.76], 0.05, 4);
      bone(c, P, s, [-0.06, 5.74], [-0.58, 5.76], 0.05, 5);
      // the pelvis: two wings with their dark hollows
      for (const sx of [-1, 1]) {
        const cx = sx * 0.33;
        const [X, Y] = P(cx, 3.58);
        c.lineWidth = 0.1 * s;
        c.beginPath();
        c.ellipse(X, Y, 0.32 * s, 0.27 * s, sx * 0.4, 0, Math.PI * 2);
        c.stroke();
        const [hx, hy] = P(sx * 0.22, 3.4);
        c.beginPath();
        c.ellipse(hx, hy, 0.1 * s, 0.07 * s, 0, 0, Math.PI * 2);
        c.fill();
        // woodcut shading: short gouges inside the wing on the shadow side
        for (let k = 0; k < 3; k++) gouge(c, [P(cx + sx * 0.05, 3.72 - k * 0.09), P(cx + sx * 0.22, 3.66 - k * 0.09)], 0.04 * s, { seed: k + sx });
      }
    },
    mask(m, P, s) {
      const [x, y] = P(0, 5.05);
      m.beginPath();
      m.ellipse(x, y, 0.88 * s, 0.98 * s, 0, 0, Math.PI * 2);
      m.fill();
      const [px, py] = P(0, 3.55);
      m.beginPath();
      m.ellipse(px, py, 0.86 * s, 0.45 * s, 0, 0, Math.PI * 2);
      m.fill();
      boneMask(m, P, s, [0, 5.9], [0, 3.6], 0.12);
      boneMask(m, P, s, [-0.6, 5.76], [0.6, 5.76], 0.05);
    },
  };
}

function headSpec(): CutSpec {
  return {
    box: [-0.8, 5.8, 0.8, 7.3],
    pivot: NECK,
    draw(c, P, s) {
      const [cx, cy] = P(0, 6.62);
      // the cranium: a heavy gouged outline, the brow, the shading hatched down the far side
      c.lineWidth = 0.1 * s;
      c.beginPath();
      c.ellipse(cx, cy, 0.5 * s, 0.56 * s, 0, Math.PI * 0.92, Math.PI * 2.08);
      c.stroke();
      const sk = new Path2D();
      sk.ellipse(cx, cy, 0.48 * s, 0.54 * s, 0, 0, Math.PI * 2);
      hatch(c, sk, { angle: 1.25, gap: 0.075 * s, w: 0.05 * s, tone: (x) => (x > cx + 0.18 * s ? 0.9 : 0), seed: 2 });
      // the eye sockets and the nose: cut deep black
      for (const sx of [-1, 1]) {
        const [ex, ey] = P(sx * 0.2, 6.55);
        c.beginPath();
        c.ellipse(ex, ey, 0.14 * s, 0.16 * s, sx * 0.25, 0, Math.PI * 2);
        c.fill();
      }
      const n0 = P(0, 6.4), n1 = P(-0.07, 6.24), n2 = P(0.07, 6.24);
      c.beginPath();
      c.moveTo(...n0);
      c.lineTo(...n1);
      c.lineTo(...n2);
      c.closePath();
      c.fill();
      // the cheekbones and the jaw, the teeth as short vertical cuts
      gouge(c, curvePts((u) => P(-0.44 + u * 0.88, 6.18 - Math.sin(u * Math.PI) * 0.02), 16), 0.07 * s, { seed: 5 });
      gouge(c, curvePts((u) => P(-0.36 + u * 0.72, 6.0 - Math.sin(u * Math.PI) * 0.1), 16), 0.09 * s, { seed: 6 });
      for (let i = 0; i < 7; i++) {
        const x = -0.27 + i * 0.09;
        gouge(c, [P(x, 6.16), P(x, 6.04)], 0.035 * s, { seed: i });
      }
      gouge(c, [P(-0.44, 6.18), P(-0.36, 6.0)], 0.08 * s, { seed: 8 });
      gouge(c, [P(0.44, 6.18), P(0.36, 6.0)], 0.08 * s, { seed: 9 });
    },
    mask(m, P, s) {
      const [cx, cy] = P(0, 6.6);
      m.beginPath();
      m.ellipse(cx, cy, 0.66 * s, 0.7 * s, 0, 0, Math.PI * 2);
      m.fill();
      const [jx, jy] = P(0, 6.05);
      m.beginPath();
      m.ellipse(jx, jy, 0.52 * s, 0.24 * s, 0, 0, Math.PI * 2);
      m.fill();
    },
  };
}

/** an arm hanging from its shoulder pin at (0, 0): humerus, the forearm's two bones, a bony hand; side ±1 */
function armSpec(side: 1 | -1, prop: 'hourglass' | 'none'): CutSpec {
  const E: [number, number] = [side * 0.12, -1.18];
  const W: [number, number] = [side * 0.3, -2.22];
  return {
    box: [-1.1, -3.6, 1.1, 0.3],
    pivot: [0, 0],
    draw(c, P, s) {
      bone(c, P, s, [0, 0], E, 0.075, 11 + side);
      bone(c, P, s, [E[0] - 0.05, E[1]], [W[0] - 0.05, W[1]], 0.045, 13 + side);
      bone(c, P, s, [E[0] + 0.05, E[1]], [W[0] + 0.05, W[1]], 0.045, 15 + side);
      // the hand: four finger bones splayed, a thumb
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (i - 1.5) * 0.18 + side * 0.15;
        const b: [number, number] = [W[0] + Math.cos(a) * 0.48, W[1] + Math.sin(a) * 0.48];
        bone(c, P, s, W, b, 0.025, 20 + i);
      }
      bone(c, P, s, W, [W[0] + side * 0.24, W[1] - 0.16], 0.025, 25);
      if (prop === 'hourglass' && side === 1) {
        // an hourglass in the leading hand: two engraved bulbs in a frame, its sand nearly run out
        const hx = W[0] - 0.05, hy = W[1] - 0.72;
        const [a, b] = P(hx - 0.26, hy + 0.36), [cx2, cy2] = P(hx + 0.26, hy - 0.36);
        c.lineWidth = 0.07 * s;
        c.strokeRect(a, b, cx2 - a, cy2 - b);
        const glass = new Path2D();
        const g = (x: number, y: number) => P(hx + x, hy + y);
        glass.moveTo(...g(-0.2, 0.3));
        glass.quadraticCurveTo(...g(-0.2, 0.05), ...g(0, 0));
        glass.quadraticCurveTo(...g(-0.2, -0.05), ...g(-0.2, -0.3));
        glass.lineTo(...g(0.2, -0.3));
        glass.quadraticCurveTo(...g(0.2, -0.05), ...g(0, 0));
        glass.quadraticCurveTo(...g(0.2, 0.05), ...g(0.2, 0.3));
        glass.closePath();
        c.lineWidth = 0.045 * s;
        c.stroke(glass);
        // the sand: almost all of it at the bottom
        const sand = new Path2D();
        sand.moveTo(...g(-0.19, -0.29));
        sand.lineTo(...g(0.19, -0.29));
        sand.quadraticCurveTo(...g(0.12, -0.12), ...g(0, -0.06));
        sand.quadraticCurveTo(...g(-0.12, -0.12), ...g(-0.19, -0.29));
        c.fill(sand);
        gouge(c, [g(0, 0), g(0, -0.08)], 0.02 * s);
      }
    },
    mask(m, P, s) {
      boneMask(m, P, s, [0, 0], E, 0.09);
      boneMask(m, P, s, E, W, 0.09);
      m.beginPath();
      const [hx, hy] = P(W[0], W[1] - 0.25);
      m.arc(hx, hy, 0.48 * s, 0, Math.PI * 2);
      m.fill();
      if (prop === 'hourglass' && side === 1) {
        const [a, b] = P(W[0] - 0.05 - 0.36, W[1] - 0.72 + 0.46);
        m.fillRect(a, b, 0.72 * s, 0.92 * s);
      }
    },
  };
}

/** a leg from its hip pin at (0, 0): femur, shin, a foot pointing toward +x */
function legSpec(seed: number): CutSpec {
  const K: [number, number] = [0.06, -1.62];
  const A: [number, number] = [-0.04, -3.2];
  return {
    box: [-0.7, -3.65, 1.0, 0.3],
    pivot: [0, 0],
    draw(c, P, s) {
      bone(c, P, s, [0, 0], K, 0.085, seed);
      bone(c, P, s, [K[0] - 0.04, K[1]], [A[0] - 0.04, A[1]], 0.06, seed + 2);
      bone(c, P, s, [K[0] + 0.07, K[1] - 0.05], [A[0] + 0.07, A[1]], 0.035, seed + 4);
      // the kneecap
      const [kx, ky] = P(K[0] + 0.1, K[1]);
      c.lineWidth = 0.05 * s;
      c.beginPath();
      c.arc(kx, ky, 0.09 * s, 0, Math.PI * 2);
      c.stroke();
      // the foot: heel, the long bones and the toes
      bone(c, P, s, [A[0] - 0.08, A[1] - 0.12], [A[0] + 0.55, A[1] - 0.24], 0.05, seed + 6);
      bone(c, P, s, [A[0] + 0.1, A[1] - 0.1], [A[0] + 0.62, A[1] - 0.16], 0.03, seed + 8);
    },
    mask(m, P, s) {
      boneMask(m, P, s, [0, 0], K, 0.1);
      boneMask(m, P, s, K, A, 0.09);
      boneMask(m, P, s, [A[0] - 0.12, A[1] - 0.12], [A[0] + 0.62, A[1] - 0.22], 0.08);
    },
  };
}

export class GdDeath {
  /** on the page at the figure's feet (page.mount), or a free group */
  readonly group: THREE.Group;
  /** facing and scale */
  private flip = new THREE.Group();
  /** the whole figure (lean and bob apply here) */
  private body = new THREE.Group();
  readonly parts: { head: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group };
  private poses: { t0: number; p: Partial<Pose>; dur: number }[] = [];
  private dances: { t0: number; t1: number; step: number; amp: number }[] = [];

  private constructor(book: GdBook, page: GdPage | undefined, x: number, y: number, prop: 'hourglass' | 'none') {
    this.group = page ? page.mount(x, y, 0.01) : new THREE.Group();
    this.group.add(this.flip);
    const torso = cutPart(book, torsoSpec());
    const head = cutPart(book, headSpec());
    const armL = cutPart(book, armSpec(1, prop));
    const armR = cutPart(book, armSpec(-1, prop));
    const legL = cutPart(book, legSpec(30));
    const legR = cutPart(book, legSpec(40));
    const thread = new THREE.MeshStandardMaterial({ color: 0xcfc1a0, roughness: 0.85 });
    const pin = (g: THREE.Group, at: [number, number], z: number) => {
      g.position.set(at[0], at[1], z);
      this.body.add(g);
      // the thread knot that joins it
      const k = new THREE.Mesh(new THREE.TorusKnotGeometry(0.06, 0.026, 32, 6, 2, 3), thread);
      k.position.set(at[0], at[1], z + 0.05);
      k.castShadow = true;
      this.body.add(k);
    };
    // legs behind the torso, the head and arms in front
    pin(legR.group, HIP_R, 0.0);
    pin(legL.group, HIP_L, 0.025);
    torso.group.position.z = 0.05;
    this.body.add(torso.group);
    pin(head.group, NECK, 0.075);
    pin(armR.group, SHOULDER_R, 0.1);
    pin(armL.group, SHOULDER_L, 0.125);
    this.parts = { head: head.group, armL: armL.group, armR: armR.group, legL: legL.group, legR: legR.group };
    this.flip.add(this.body);
    book.adopt(this.group, 0.02);
  }

  static async create(o: { book: GdBook; page?: GdPage; x?: number; y?: number; scale?: number; prop?: 'hourglass' | 'none'; facing?: 1 | -1 }) {
    const d = new GdDeath(o.book, o.page, o.x ?? 0, o.y ?? 0, o.prop ?? 'hourglass');
    d.flip.scale.set((o.scale ?? 1) * (o.facing ?? 1), o.scale ?? 1, o.scale ?? 1);
    d.update(0);
    return d;
  }

  pose(t0: number, p: Partial<Pose>, dur = 0.35) {
    this.poses.push({ t0, p, dur });
    this.poses.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  dance(t0: number, t1: number, o: { step?: number; amp?: number } = {}) {
    this.dances.push({ t0, t1, step: o.step ?? 0.8, amp: o.amp ?? 1 });
    return this;
  }

  private poseAt(t: number): Pose {
    const cur: Pose = { ...REST };
    for (const k of this.poses) {
      if (t < k.t0) break;
      const u = minJerk(seg(t, k.t0, k.t0 + k.dur));
      for (const key of Object.keys(k.p) as (keyof Pose)[]) cur[key] = cur[key] + ((k.p[key] as number) - cur[key]) * u;
    }
    for (const d of this.dances) {
      if (t < d.t0 - 0.3 || t > d.t1 + 0.3) continue;
      const w = Math.min(seg(t, d.t0 - 0.3, d.t0), 1 - seg(t, d.t1, d.t1 + 0.3)) * d.amp;
      const ph = ((t - d.t0) / d.step) * Math.PI;
      const sw = Math.sin(ph);
      cur.legL += w * 0.42 * sw;
      cur.legR -= w * 0.42 * sw;
      cur.armL += w * (0.5 - 0.7 * sw);
      cur.armR += w * (-0.4 - 0.8 * sw) * -1;
      cur.head += w * 0.16 * Math.sin(ph * 2 + 0.6);
      cur.bob += w * 0.12 * Math.abs(Math.cos(ph));
      cur.lean += w * (0.08 + 0.05 * sw);
    }
    return cur;
  }

  update(t: number) {
    const p = this.poseAt(t);
    this.parts.armL.rotation.z = p.armL;
    this.parts.armR.rotation.z = -p.armR;
    this.parts.legL.rotation.z = p.legL;
    this.parts.legR.rotation.z = p.legR;
    this.parts.head.rotation.z = -p.head;
    this.body.position.y = p.bob;
    this.body.rotation.z = -p.lean;
  }

  anchor(name: string) {
    if (name === 'head') return new THREE.Vector3(0, 6.6, 0.1);
    if (name === 'mouth') return new THREE.Vector3(0, 6.1, 0.1);
    if (name === 'hand') {
      this.flip.updateMatrixWorld(true);
      const w = this.parts.armL.localToWorld(new THREE.Vector3(0.35, -2.5, 0));
      return this.flip.worldToLocal(w).multiply(this.flip.scale);
    }
    if (name === 'top') return new THREE.Vector3(0, 7.25, 0.1);
    return new THREE.Vector3(0, 0, 0);
  }
}
