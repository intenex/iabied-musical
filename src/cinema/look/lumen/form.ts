import * as THREE from 'three';
import { ContourMesh, fillMaterial, occluderMaterial, ORDER, resample, type Chain } from './forms.ts';

/**
 * A Form: one rigid closed shape on a bone (a head, a sleeve, a mug). It owns
 * the depth occluder, an optional faint fill, and the contour extractor.
 * Call place(world) each sub-frame, then outline(eye) for its contour chains
 * in world space (resampled smooth polylines with normals).
 */
export interface FormOpts {
  fill?: { tint: THREE.ColorRepresentation; amt: number };
  inset?: number;
  /** occluder render order (ORDER.occ for things above the table top, ORDER.table for things under it) */
  order?: number;
  /** drop contour chains shorter than this (metres) */
  minLen?: number;
  /** resample spacing (metres) */
  step?: number;
  /** no contour (occluder/fill only) */
  silent?: boolean;
  /** contour only where this is true of the (rest) local vertex position */
  mask?: (x: number, y: number, z: number) => boolean;
}

const _eye = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _m3 = new THREE.Matrix3();

export class Form {
  readonly cm: ContourMesh;
  readonly occ: THREE.Mesh;
  readonly fill: THREE.Mesh | null;
  readonly world = new THREE.Matrix4();
  private inv = new THREE.Matrix4();
  visible = true;
  /** deformed positions/normals for this sub-frame (null = rest) */
  defPos: Float32Array | null = null;
  defNrm: Float32Array | null = null;

  constructor(readonly geom: THREE.BufferGeometry, public o: FormOpts = {}) {
    this.cm = new ContourMesh(geom);
    if (o.mask) {
      const P = this.cm.pos;
      const m = new Uint8Array(P.length / 3);
      for (let i = 0; i < m.length; i++) m[i] = o.mask(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) ? 1 : 0;
      this.cm.mask = m;
    }
    this.occ = new THREE.Mesh(geom, occluderMaterial(o.inset ?? -0.003));
    this.occ.matrixAutoUpdate = false;
    this.occ.frustumCulled = false;
    this.occ.renderOrder = o.order ?? ORDER.occ;
    if (o.fill) {
      this.fill = new THREE.Mesh(geom, fillMaterial(o.fill.tint, o.fill.amt, o.inset ?? -0.003));
      this.fill.matrixAutoUpdate = false;
      this.fill.frustumCulled = false;
      this.fill.renderOrder = ORDER.fill;
    } else this.fill = null;
  }

  addTo(g: THREE.Object3D) {
    g.add(this.occ);
    if (this.fill) g.add(this.fill);
    return this;
  }

  place(m: THREE.Matrix4) {
    this.world.copy(m);
    this.inv.copy(m).invert();
    for (const o of [this.occ, this.fill]) {
      if (!o) continue;
      o.matrix.copy(m);
      o.matrixWorldNeedsUpdate = true;
      o.visible = this.visible;
    }
  }

  /** write the deformed mesh back to the GPU geometry (after setting defPos/defNrm) */
  pushDeform() {
    if (!this.defPos || !this.defNrm) return;
    const pa = this.geom.getAttribute('position') as THREE.BufferAttribute;
    const na = this.geom.getAttribute('normal') as THREE.BufferAttribute;
    (pa.array as Float32Array).set(this.defPos);
    (na.array as Float32Array).set(this.defNrm);
    pa.needsUpdate = true;
    na.needsUpdate = true;
  }

  /** contour chains in world space, resampled; each with world normals */
  outline(eyeWorld: THREE.Vector3): Chain[] {
    if (!this.visible || this.o.silent) return [];
    _eye.copy(eyeWorld).applyMatrix4(this.inv);
    const raw = this.cm.extract(_eye, this.o.minLen ?? 0.006, this.defPos ?? this.cm.pos, this.defNrm ?? this.cm.nrm);
    const out: Chain[] = [];
    _m3.getNormalMatrix(this.world);
    const step = this.o.step ?? 0.004;
    for (const c of raw) {
      const P: number[] = [];
      const N: number[] = [];
      for (let i = 0; i < c.p.length; i += 3) {
        _v.set(c.p[i], c.p[i + 1], c.p[i + 2]).applyMatrix4(this.world);
        _n.set(c.n[i], c.n[i + 1], c.n[i + 2]).applyMatrix3(_m3).normalize();
        P.push(_v.x, _v.y, _v.z);
        N.push(_n.x, _n.y, _n.z);
      }
      const r = resample(P, N, c.closed, step, 2);
      out.push({ p: r.p, n: r.n, closed: c.closed });
    }
    return out;
  }
}

/** a rigid frame from a position and a quaternion */
export const frameM = (p: THREE.Vector3Like, q: THREE.Quaternion, out = new THREE.Matrix4()) => out.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(1, 1, 1));
