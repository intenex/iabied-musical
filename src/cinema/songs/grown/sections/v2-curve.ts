import * as THREE from 'three';

/**
 * A space curve baked into a float texture (position, tangent, normal per
 * arc-length sample) so vertex shaders can sweep geometry along it. Also
 * evaluable in JS (same interpolation) for cameras and HUD tracking.
 */
export class BakedCurve {
  readonly n: number;
  readonly length: number;
  readonly P: Float32Array;
  readonly T: Float32Array;
  readonly N: Float32Array;
  constructor(points: THREE.Vector3[], n = 2048, opts: { closed?: boolean; up?: THREE.Vector3; hint?: (p: THREE.Vector3, u: number) => THREE.Vector3 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points, !!opts.closed, 'centripetal');
    this.n = n;
    this.length = curve.getLength();
    this.P = new Float32Array(n * 3);
    this.T = new Float32Array(n * 3);
    this.N = new Float32Array(n * 3);
    const up = (opts.up ?? new THREE.Vector3(0, 1, 0)).clone();
    // parallel-transport frames, seeded so the first normal is as close to `up` as possible
    let prevT = curve.getTangentAt(0).normalize();
    let nrm = up.clone().sub(prevT.clone().multiplyScalar(up.dot(prevT))).normalize();
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const axis = new THREE.Vector3().crossVectors(prevT, t);
      const sin = axis.length();
      if (sin > 1e-6) {
        axis.divideScalar(sin);
        const ang = Math.acos(THREE.MathUtils.clamp(prevT.dot(t), -1, 1));
        nrm.applyAxisAngle(axis, ang);
      }
      if (opts.hint) nrm.copy(opts.hint(p, u));
      nrm.sub(t.clone().multiplyScalar(nrm.dot(t))).normalize();
      prevT = t;
      this.P.set([p.x, p.y, p.z], i * 3);
      this.T.set([t.x, t.y, t.z], i * 3);
      this.N.set([nrm.x, nrm.y, nrm.z], i * 3);
    }
  }

  /** frame at arc length s (clamped): position, tangent, normal, binormal */
  at(s: number) {
    const x = THREE.MathUtils.clamp(s / this.length, 0, 1) * (this.n - 1);
    const i0 = Math.floor(x);
    const i1 = Math.min(this.n - 1, i0 + 1);
    const f = x - i0;
    const g = (a: Float32Array) =>
      new THREE.Vector3(
        a[i0 * 3] + (a[i1 * 3] - a[i0 * 3]) * f,
        a[i0 * 3 + 1] + (a[i1 * 3 + 1] - a[i0 * 3 + 1]) * f,
        a[i0 * 3 + 2] + (a[i1 * 3 + 2] - a[i0 * 3 + 2]) * f,
      );
    const P = g(this.P);
    const T = g(this.T).normalize();
    const N = g(this.N).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    return { P, T, N, B };
  }
}

/** pack curves into one RGBA float texture: 3 rows per curve (P, T, N) */
export function curveTexture(curves: BakedCurve[]) {
  const n = curves[0].n;
  const rows = curves.length * 3;
  const data = new Float32Array(n * rows * 4);
  curves.forEach((c, k) => {
    [c.P, c.T, c.N].forEach((arr, r) => {
      const row = k * 3 + r;
      for (let i = 0; i < n; i++) {
        const o = (row * n + i) * 4;
        data[o] = arr[i * 3];
        data[o + 1] = arr[i * 3 + 1];
        data[o + 2] = arr[i * 3 + 2];
        data[o + 3] = 1;
      }
    });
  });
  const tex = new THREE.DataTexture(data, n, rows, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** GLSL: frame of curve k at arc length s (manual linear interpolation) */
export const CURVE_GLSL = /* glsl */ `
uniform sampler2D uCurve; uniform float uCurveN; uniform float uCurveRows;
vec3 curveRow(float row, float x){
  float i0 = floor(x); float f = x - i0; float i1 = min(i0 + 1.0, uCurveN - 1.0);
  vec3 a = texelFetch(uCurve, ivec2(int(i0), int(row)), 0).xyz;
  vec3 b = texelFetch(uCurve, ivec2(int(i1), int(row)), 0).xyz;
  return mix(a, b, f);
}
void curveAt(float k, float len, float s, out vec3 P, out vec3 T, out vec3 N){
  float x = clamp(s / len, 0.0, 1.0) * (uCurveN - 1.0);
  P = curveRow(k*3.0, x);
  T = normalize(curveRow(k*3.0 + 1.0, x));
  N = curveRow(k*3.0 + 2.0, x);
  N = normalize(N - T*dot(N, T));
}
`;
