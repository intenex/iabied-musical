import * as THREE from 'three';
import { Loft } from './forms.ts';
import { Form } from './form.ts';

/**
 * LUMEN HAND: a palm and five fingers. Each finger (and the thumb) is ONE
 * smoothly bent, tapered tube, rebuilt every pose from its joint chain
 * (knuckle → middle joint → last joint → tip), so a curled finger reads as a
 * finger, not a string of sausages; the palm is a flat rounded Loft, and the
 * occluders union them into one hand. Nails and knuckle creases are drawn on
 * top (decor()).
 *
 * Hand space: origin at the wrist, +Y toward the fingertips, +Z out of the
 * back of the hand (the palm faces -Z), +X toward the thumb for side = +1
 * (mirrored for the other hand).
 *
 * Shape channels (HandShape): curl per finger 0..1 (index, middle, ring,
 * pinky: 0 straight, 1 a fist), thumb 0 (alongside) .. 1 (across the palm,
 * pinching), spread 0..1 (fingers fanned).
 */

export interface HandShape {
  curl: [number, number, number, number];
  thumb: number;
  spread?: number;
}

export const HAND_SHAPES: Record<'rest' | 'hold' | 'point' | 'open' | 'mug' | 'type' | 'phone', HandShape> = {
  rest: { curl: [0.24, 0.3, 0.36, 0.44], thumb: 0.12, spread: 0.12 },
  hold: { curl: [0.12, 0.18, 0.26, 0.34], thumb: 0.85, spread: 0.05 },
  point: { curl: [0, 0.92, 0.95, 0.95], thumb: 0.7, spread: 0 },
  open: { curl: [0.06, 0.06, 0.1, 0.14], thumb: 0.05, spread: 0.6 },
  mug: { curl: [0.62, 0.66, 0.7, 0.74], thumb: 0.55, spread: 0.05 },
  type: { curl: [0.36, 0.4, 0.44, 0.5], thumb: 0.22, spread: 0.14 },
  phone: { curl: [0.52, 0.58, 0.64, 0.7], thumb: 0.45, spread: 0.02 },
};

const RINGS = 11;
const AROUND = 12;
const CAP = 3;

/** a bent tapered tube on a fixed topology; positions/normals rebuilt per pose in world space */
class Tube {
  readonly geom: THREE.BufferGeometry;
  readonly form: Form;
  private pos: Float32Array;
  private nrm: Float32Array;
  constructor(fill?: { tint: THREE.ColorRepresentation; amt: number }) {
    const nv = 1 + (RINGS + CAP) * AROUND + 1;
    this.pos = new Float32Array(nv * 3);
    this.nrm = new Float32Array(nv * 3);
    const idx: number[] = [];
    const vi = (r: number, a: number) => 1 + r * AROUND + (a % AROUND);
    const R = RINGS + CAP;
    for (let a = 0; a < AROUND; a++) idx.push(0, vi(0, a + 1), vi(0, a));
    for (let r = 0; r < R - 1; r++)
      for (let a = 0; a < AROUND; a++) {
        idx.push(vi(r, a), vi(r, a + 1), vi(r + 1, a));
        idx.push(vi(r, a + 1), vi(r + 1, a + 1), vi(r + 1, a));
      }
    const top = nv - 1;
    for (let a = 0; a < AROUND; a++) idx.push(top, vi(R - 1, a), vi(R - 1, a + 1));
    this.geom = new THREE.BufferGeometry();
    this.geom.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(), 3));
    this.geom.setAttribute('normal', new THREE.BufferAttribute(this.nrm.slice(), 3));
    this.geom.setIndex(idx);
    // a placeholder shape so the contour mesh gets its topology
    this.build([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.03, 0), new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0, 0.09, 0)], 0.008, 0.006, new THREE.Vector3(0, 0, 1));
    (this.geom.getAttribute('position') as THREE.BufferAttribute).array.set(this.pos);
    (this.geom.getAttribute('normal') as THREE.BufferAttribute).array.set(this.nrm);
    this.form = new Form(this.geom, { fill, minLen: 0.012, step: 0.0022, inset: -0.0012 });
    this.form.place(new THREE.Matrix4());
  }

  /** rebuild along a Catmull-Rom spine through `pts` (world), radius r0 → r1, `dorsal` = the back-of-hand direction */
  build(pts: THREE.Vector3[], r0: number, r1: number, dorsal: THREE.Vector3) {
    const P = this.pos, N = this.nrm;
    const m = pts.length;
    const sp = (u: number, out: THREE.Vector3) => {
      const t = u * (m - 1);
      const i = Math.min(m - 2, Math.floor(t));
      const f = t - i;
      const g = (k: number) => pts[Math.max(0, Math.min(m - 1, k))];
      const p0 = i === 0 ? g(0).clone().multiplyScalar(2).sub(g(1)) : g(i - 1);
      const p1 = g(i), p2 = g(i + 1);
      const p3 = i + 2 > m - 1 ? g(m - 1).clone().multiplyScalar(2).sub(g(m - 2)) : g(i + 2);
      const f2 = f * f, f3 = f2 * f;
      return out.set(
        0.5 * (2 * p1.x + (-p0.x + p2.x) * f + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * f2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * f3),
        0.5 * (2 * p1.y + (-p0.y + p2.y) * f + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * f2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * f3),
        0.5 * (2 * p1.z + (-p0.z + p2.z) * f + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * f2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * f3),
      );
    };
    const c = new THREE.Vector3(), c2 = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), L = new THREE.Vector3();
    const ring = (r: number, u: number, rad: number, push: number) => {
      sp(u, c);
      sp(Math.min(1, u + 0.02), c2);
      T.copy(c2).sub(sp(Math.max(0, u - 0.02), new THREE.Vector3())).normalize();
      D.copy(dorsal).addScaledVector(T, -dorsal.dot(T)).normalize();
      L.crossVectors(T, D).normalize();
      const rx = rad, rz = rad * 0.84;
      for (let a = 0; a < AROUND; a++) {
        const th = (a / AROUND) * Math.PI * 2;
        const o = (1 + r * AROUND + a) * 3;
        const cs = Math.cos(th), sn = Math.sin(th);
        P[o] = c.x + L.x * cs * rx + D.x * sn * rz + T.x * push;
        P[o + 1] = c.y + L.y * cs * rx + D.y * sn * rz + T.y * push;
        P[o + 2] = c.z + L.z * cs * rx + D.z * sn * rz + T.z * push;
        const nx = L.x * cs / rx + D.x * sn / rz, ny = L.y * cs / rx + D.y * sn / rz, nz = L.z * cs / rx + D.z * sn / rz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        N[o] = nx / nl; N[o + 1] = ny / nl; N[o + 2] = nz / nl;
      }
    };
    for (let r = 0; r < RINGS; r++) {
      const u = r / (RINGS - 1);
      // a gentle taper, slimmer at the middle joint's waist, a round pad at the tip
      const rad = (r0 + (r1 - r0) * u) * (1 - 0.06 * Math.sin(Math.PI * u * 2) ** 2);
      ring(r, u, rad, 0);
    }
    // the rounded tip
    const tipR = r1;
    for (let k = 1; k <= CAP; k++) {
      const a = (k / (CAP + 1)) * Math.PI * 0.5;
      ring(RINGS - 1 + k, 1, tipR * Math.cos(a), tipR * Math.sin(a) * 0.9);
    }
    // poles: the base (inside the palm), the tip
    sp(0, c);
    sp(0.02, c2);
    T.copy(c2).sub(c).normalize();
    P[0] = c.x - T.x * r0 * 0.6; P[1] = c.y - T.y * r0 * 0.6; P[2] = c.z - T.z * r0 * 0.6;
    N[0] = -T.x; N[1] = -T.y; N[2] = -T.z;
    sp(1, c);
    sp(0.98, c2);
    T.copy(c).sub(c2).normalize();
    const lo = (1 + (RINGS + CAP) * AROUND) * 3;
    P[lo] = c.x + T.x * tipR * 0.92; P[lo + 1] = c.y + T.y * tipR * 0.92; P[lo + 2] = c.z + T.z * tipR * 0.92;
    N[lo] = T.x; N[lo + 1] = T.y; N[lo + 2] = T.z;
    if (this.form) {
      this.form.defPos = P;
      this.form.defNrm = N;
      this.form.pushDeform();
    }
  }
}

interface FingerDef {
  base: THREE.Vector3;
  splay: number;
  len: [number, number, number];
  r0: number;
  r1: number;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();

export class Hand {
  readonly palm: Form;
  readonly forms: Form[] = [];
  private fingers: { def: FingerDef; tube: Tube; pts: THREE.Vector3[] }[] = [];
  private thumb: { tube: Tube; pts: THREE.Vector3[] };
  private wristM = new THREE.Matrix4();
  /** world tip of the thumb and of the index (for grips), after place() */
  readonly thumbTip = new THREE.Vector3();
  readonly indexTip = new THREE.Vector3();

  constructor(readonly side: 1 | -1, readonly scale = 1, fill?: { tint: THREE.ColorRepresentation; amt: number } | undefined) {
    const s = scale;
    const palmLoft = new Loft(0, 0.084 * s, [
      { h: 0, rx: 0.024 * s, rz: 0.0125 * s, p: 2.2 },
      { h: 0.45, rx: 0.034 * s, rz: 0.0118 * s, p: 2.6 },
      { h: 1, rx: 0.0375 * s, rz: 0.0098 * s, p: 2.8 },
    ], 0.01 * s, 0.006 * s);
    this.palm = new Form(palmLoft.geometry(10, 22), { fill, minLen: 0.014, step: 0.0025, inset: -0.0015 });
    this.forms.push(this.palm);
    const defs: FingerDef[] = [
      { base: new THREE.Vector3(0.024, 0.082, 0.002), splay: 0.1, len: [0.042, 0.025, 0.021], r0: 0.0083, r1: 0.0064 },
      { base: new THREE.Vector3(0.0078, 0.086, 0.003), splay: 0.02, len: [0.046, 0.028, 0.022], r0: 0.0086, r1: 0.0066 },
      { base: new THREE.Vector3(-0.0082, 0.083, 0.002), splay: -0.06, len: [0.043, 0.027, 0.021], r0: 0.008, r1: 0.0062 },
      { base: new THREE.Vector3(-0.023, 0.076, 0.0), splay: -0.15, len: [0.034, 0.02, 0.019], r0: 0.0071, r1: 0.0055 },
    ];
    for (const d of defs) {
      d.base.multiplyScalar(s).setX(d.base.x * side);
      d.len = d.len.map((x) => x * s) as [number, number, number];
      d.r0 *= s;
      d.r1 *= s;
      const tube = new Tube(fill);
      this.fingers.push({ def: d, tube, pts: [0, 1, 2, 3].map(() => new THREE.Vector3()) });
      this.forms.push(tube.form);
    }
    this.thumb = { tube: new Tube(fill), pts: [0, 1, 2, 3].map(() => new THREE.Vector3()) };
    this.forms.push(this.thumb.tube.form);
  }

  addTo(g: THREE.Object3D) {
    for (const f of this.forms) f.addTo(g);
    return this;
  }

  /** pose every piece from the wrist frame (world) and the shape */
  place(wrist: THREE.Matrix4, sh: HandShape) {
    this.wristM.copy(wrist);
    this.palm.place(wrist);
    const spread = sh.spread ?? 0;
    const s = this.scale;
    const dorsal = Z.clone().transformDirection(wrist);
    for (let i = 0; i < 4; i++) {
      const f = this.fingers[i];
      const d = f.def;
      const c = sh.curl[i];
      // joint chain in hand space: knuckle, middle joint, last joint, tip; flexion bends toward the palm (-Z)
      const q = new THREE.Quaternion().setFromAxisAngle(Z, -d.splay * this.side * (1 + spread * 1.6));
      let p = d.base.clone();
      const pts = [p.clone()];
      const flex = [c * 1.2, c * 1.55, c * 1.05];
      for (let k = 0; k < 3; k++) {
        q.multiply(_q.setFromAxisAngle(X, -flex[k]));
        p = p.clone().add(_v.copy(Y).applyQuaternion(q).multiplyScalar(d.len[k]));
        pts.push(p.clone());
      }
      for (let k = 0; k < 4; k++) f.pts[k].copy(pts[k]).applyMatrix4(wrist);
      f.tube.build(f.pts, d.r0, d.r1, dorsal);
      if (i === 0) this.indexTip.copy(f.pts[3]);
    }
    // thumb: from the heel of the palm, out to the side; `thumb` swings it across the palm
    {
      const t = sh.thumb;
      const base = new THREE.Vector3(this.side * 0.02 * s, 0.014 * s, -0.007 * s);
      // out from the index side (~35°), forward of the palm, swinging across it as `thumb` rises
      const q = new THREE.Quaternion().setFromAxisAngle(Z, this.side * (-0.62 + 0.38 * t));
      q.multiply(_q.setFromAxisAngle(X, -0.45 - 0.7 * t));
      q.multiply(_q.setFromAxisAngle(Y, this.side * (0.6 + 0.6 * t)));
      const lens = [0.04 * s, 0.032 * s, 0.026 * s];
      const bend = [0, 0.25 + 0.35 * t, 0.3 + 0.3 * t];
      let p = base.clone();
      const pts = [p.clone()];
      for (let k = 0; k < 3; k++) {
        q.multiply(_q.setFromAxisAngle(X, -bend[k]));
        p = p.clone().add(_v.copy(Y).applyQuaternion(q).multiplyScalar(lens[k]));
        pts.push(p.clone());
      }
      for (let k = 0; k < 4; k++) this.thumb.pts[k].copy(pts[k]).applyMatrix4(wrist);
      this.thumb.tube.build(this.thumb.pts, 0.011 * s, 0.0078 * s, dorsal);
      this.thumbTip.copy(this.thumb.pts[3]);
    }
  }

  /** world polylines for the nails and the knuckle creases (drawn faint, on the back of the hand) */
  decor(): { p: THREE.Vector3[]; k: number }[] {
    const out: { p: THREE.Vector3[]; k: number }[] = [];
    const dorsal = Z.clone().transformDirection(this.wristM);
    const all = [...this.fingers.map((f) => ({ pts: f.pts, r: f.def.r1 })), { pts: this.thumb.pts, r: 0.0078 * this.scale }];
    for (const f of all) {
      const tip = f.pts[3], dj = f.pts[2];
      const T = tip.clone().sub(dj).normalize();
      const D = dorsal.clone().addScaledVector(T, -dorsal.dot(T)).normalize();
      const L = new THREE.Vector3().crossVectors(T, D).normalize();
      // a nail: a small U on the back of the last segment, open toward the tip
      const len = tip.distanceTo(dj);
      const p: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (i / 10);
        const along = len * (0.82 - 0.38 * Math.sin(a));
        p.push(dj.clone().addScaledVector(T, along).addScaledVector(L, Math.cos(a) * f.r * 0.62).addScaledVector(D, f.r * 0.88));
      }
      out.push({ p, k: 0.38 });
    }
    return out;
  }
}
