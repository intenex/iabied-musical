import * as THREE from 'three';
import { Loft } from './forms.ts';
import { Form } from './form.ts';

/**
 * LUMEN HAND: a palm, four two-segment fingers and a two-segment thumb, each
 * a small rigid Loft whose outlines union into one hand (the occluders hide
 * the joints). Hand space: origin at the wrist, +Y toward the fingertips,
 * +Z out of the back of the hand (the palm faces -Z), +X toward the thumb
 * for side = +1 (mirrored for the other hand).
 *
 * Shape channels (HandShape): curl per finger 0..1 (index, middle, ring,
 * pinky), thumb 0 (alongside) .. 1 (across the palm, pinching), spread 0..1.
 */

export interface HandShape {
  curl: [number, number, number, number];
  thumb: number;
  spread?: number;
}

export const HAND_SHAPES: Record<'rest' | 'hold' | 'point' | 'open' | 'mug' | 'type', HandShape> = {
  rest: { curl: [0.32, 0.38, 0.44, 0.5], thumb: 0.15, spread: 0.1 },
  hold: { curl: [0.12, 0.18, 0.26, 0.34], thumb: 0.85, spread: 0.05 },
  point: { curl: [0, 0.92, 0.95, 0.95], thumb: 0.7, spread: 0 },
  open: { curl: [0.05, 0.05, 0.08, 0.1], thumb: 0.05, spread: 0.6 },
  mug: { curl: [0.62, 0.66, 0.7, 0.74], thumb: 0.55, spread: 0.05 },
  type: { curl: [0.42, 0.45, 0.5, 0.55], thumb: 0.25, spread: 0.12 },
};

interface Finger {
  base: THREE.Vector3;
  splay: number;
  len: [number, number];
  prox: Form;
  dist: Form;
}

const tube = (len: number, r0: number, r1: number, flat = 0.82) =>
  new Loft(0, len, [
    { h: 0, rx: r0, rz: r0 * flat },
    { h: 0.5, rx: (r0 + r1) * 0.5 * 1.02, rz: (r0 + r1) * 0.5 * flat },
    { h: 1, rx: r1, rz: r1 * flat },
  ], r0 * 0.6, r1 * 0.9);

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

export class Hand {
  readonly palm: Form;
  readonly fingers: Finger[] = [];
  readonly thumb: { prox: Form; dist: Form; len: [number, number] };
  readonly forms: Form[] = [];
  /** world tip of the thumb and of the index (for grips), after place() */
  readonly thumbTip = new THREE.Vector3();
  readonly indexTip = new THREE.Vector3();

  constructor(readonly side: 1 | -1, scale = 1, fill?: { tint: THREE.ColorRepresentation; amt: number } | undefined) {
    const s = scale;
    const palmLoft = new Loft(0, 0.088 * s, [
      { h: 0, rx: 0.026 * s, rz: 0.014 * s, p: 2.2 },
      { h: 0.45, rx: 0.036 * s, rz: 0.0135 * s, p: 2.6 },
      { h: 1, rx: 0.04 * s, rz: 0.011 * s, p: 2.8 },
    ], 0.01 * s, 0.008 * s);
    const opts = { fill, minLen: 0.004, step: 0.0025, inset: -0.0015 };
    this.palm = new Form(palmLoft.geometry(10, 20), opts);
    const fx = [0.026, 0.0085, -0.009, -0.025];
    const ly = [0.088, 0.09, 0.087, 0.08];
    const lens: [number, number][] = [
      [0.044, 0.045],
      [0.048, 0.05],
      [0.045, 0.047],
      [0.035, 0.037],
    ];
    const rad = [0.0088, 0.009, 0.0085, 0.0075];
    for (let i = 0; i < 4; i++) {
      const L = lens[i].map((x) => x * s) as [number, number];
      const r = rad[i] * s;
      const prox = new Form(tube(L[0], r, r * 0.92).geometry(6, 14), opts);
      const dist = new Form(tube(L[1], r * 0.92, r * 0.74).geometry(6, 14), opts);
      this.fingers.push({ base: new THREE.Vector3(fx[i] * side * s, ly[i] * s, 0), splay: (0.09 - i * 0.06) * side, len: L, prox, dist });
      this.forms.push(prox, dist);
    }
    const tl: [number, number] = [0.046 * s, 0.036 * s];
    this.thumb = {
      prox: new Form(tube(tl[0], 0.0125 * s, 0.0105 * s).geometry(6, 14), opts),
      dist: new Form(tube(tl[1], 0.0102 * s, 0.0082 * s).geometry(6, 14), opts),
      len: tl,
    };
    this.forms.push(this.palm, this.thumb.prox, this.thumb.dist);
  }

  addTo(g: THREE.Object3D) {
    for (const f of this.forms) f.addTo(g);
    return this;
  }

  /** pose every piece from the wrist frame (world) and the shape */
  place(wrist: THREE.Matrix4, sh: HandShape) {
    this.palm.place(wrist);
    const spread = sh.spread ?? 0;
    for (let i = 0; i < 4; i++) {
      const f = this.fingers[i];
      const c = sh.curl[i];
      // proximal: at the knuckle, splayed, flexed toward the palm (-Z) about local X
      _m.copy(wrist).multiply(_m2.makeTranslation(f.base.x, f.base.y, f.base.z));
      _q.setFromAxisAngle(Z, -f.splay * (1 + spread * 1.5));
      _m.multiply(_m2.makeRotationFromQuaternion(_q));
      _q.setFromAxisAngle(X, -c * 1.35);
      _m.multiply(_m2.makeRotationFromQuaternion(_q));
      f.prox.place(_m);
      _m.multiply(_m2.makeTranslation(0, f.len[0], 0));
      _q.setFromAxisAngle(X, -c * 1.6);
      _m.multiply(_m2.makeRotationFromQuaternion(_q));
      f.dist.place(_m);
      if (i === 0) this.indexTip.set(0, f.len[1], 0).applyMatrix4(_m);
    }
    // thumb: from the base of the palm, out to the side, rotating across the palm with `thumb`
    const t = sh.thumb;
    _m.copy(wrist).multiply(_m2.makeTranslation(this.side * 0.024, 0.02, -0.006));
    const yawOut = this.side * (-0.95 + 0.55 * t);
    _q.setFromAxisAngle(Z, yawOut);
    _m.multiply(_m2.makeRotationFromQuaternion(_q));
    _q.setFromAxisAngle(X, -0.35 - 0.75 * t);
    _m.multiply(_m2.makeRotationFromQuaternion(_q));
    _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.side * (0.6 + 0.6 * t));
    _m.multiply(_m2.makeRotationFromQuaternion(_q));
    this.thumb.prox.place(_m);
    _m.multiply(_m2.makeTranslation(0, this.thumb.len[0], 0));
    _q.setFromAxisAngle(X, -0.25 - 0.35 * t);
    _m.multiply(_m2.makeRotationFromQuaternion(_q));
    this.thumb.dist.place(_m);
    this.thumbTip.set(0, this.thumb.len[1], 0).applyMatrix4(_m);
    void _v;
  }
}
