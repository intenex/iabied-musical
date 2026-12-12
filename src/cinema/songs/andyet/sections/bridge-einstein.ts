import * as THREE from 'three';
import { polygonize, sdEllipsoid, sdRoundCone, smin } from '../../../heroes/ay-bridge-mc.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { hashN } from '../../../heroes/growth.ts';

/**
 * BRIDGE S7 (builder E) · "Copy-paste an Einstein, never gets old"
 *
 * Ch. 1: "Albert Einstein's genius died with him. Artificial intelligences
 * will eventually inhabit a different world, one where genius could be
 * replicated on demand." A bust of Einstein made of light (sculpted as an
 * SDF, meshed once: the wild hair, the moustache, the heavy brow) is pasted
 * again and again down the bright second spiral, into the dark: one, then
 * two, four, eight ... each copy lands with a flash of light.
 *
 * Words: copy.ts BRIDGE.einstein.
 */

// ---------------------------------------------------------------- the sculpt (bust-local metres, head ≈ 0.2 tall)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h3 = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function vn(x: number, y: number, z: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(h3(ix, iy, iz), h3(ix + 1, iy, iz), ux), l(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), ux), uy),
    l(l(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), ux), l(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), ux), uy),
    uz,
  );
}
const fbm = (x: number, y: number, z: number) => vn(x, y, z) * 0.55 + vn(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.3 + vn(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.15;
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

const E = {
  head: [V(0, 0, 0), V(0.072, 0.092, 0.085)],
  crown: [V(0, 0.028, -0.012), V(0.078, 0.08, 0.088)],
  brow: [V(0, 0.028, 0.07), V(0.068, 0.02, 0.026)],
  cheekL: [V(0.042, -0.024, 0.058), V(0.03, 0.03, 0.03)],
  cheekR: [V(-0.042, -0.024, 0.058), V(0.03, 0.03, 0.03)],
  jaw: [V(0, -0.072, 0.045), V(0.042, 0.03, 0.036)],
  earL: [V(0.077, -0.002, 0.0), V(0.012, 0.027, 0.02)],
  earR: [V(-0.077, -0.002, 0.0), V(0.012, 0.027, 0.02)],
  must: [V(0, -0.04, 0.095), V(0.064, 0.022, 0.03)],
  mustL: [V(0.05, -0.058, 0.08), V(0.022, 0.028, 0.02)],
  mustR: [V(-0.05, -0.058, 0.08), V(0.022, 0.028, 0.02)],
  forehead: [V(0, 0.048, 0.052), V(0.072, 0.042, 0.036)],
  hair: [V(0, 0.045, -0.03), V(0.1, 0.097, 0.106)],
  puffL: [V(0.094, 0.012, -0.035), V(0.058, 0.07, 0.075)],
  puffR: [V(-0.094, 0.012, -0.035), V(0.058, 0.07, 0.075)],
  chest: [V(0, -0.2, -0.01), V(0.17, 0.065, 0.085)],
} as const;
/**
 * the busts' eyes (sweep 10 round 8, second builder, critic8 defect 7): the sockets read as black pits under the hair and moustache, skulls
 * in wigs. Closed lids fill them: an ellipsoid per eye at height `y`, depth `z` (bust metres, the face ~0.1 forward), radii `rx/ry/rz`,
 * blended by `blend`, with a fine lash crease (`crease` m deep). The busts' key comes from above, so the eyes under the brows got no light
 * at all: `front` adds a soft fill from the lens to the scan lines (0 = none). `?bustlids=0` shows the before.
 */
const BUST_LIDS_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('bustlids') !== '0';
const BUST_LIDS = { y: 0.002, z: 0.084, rx: 0.0155, ry: 0.0088, rz: 0.0105, blend: 0.004, crease: 0.0009, front: 0.5 };
const ell = (x: number, y: number, z: number, k: keyof typeof E) => sdEllipsoid(x, y, z, E[k][0], E[k][1]);

export function bustSDF(x: number, y: number, z: number) {
  let d = ell(x, y, z, 'head');
  d = smin(d, ell(x, y, z, 'crown'), 0.03);
  d = smin(d, ell(x, y, z, 'brow'), 0.02);
  d = smin(d, ell(x, y, z, 'cheekL'), 0.02);
  d = smin(d, ell(x, y, z, 'cheekR'), 0.02);
  d = smin(d, ell(x, y, z, 'jaw'), 0.03);
  d = smin(d, ell(x, y, z, 'earL'), 0.01);
  d = smin(d, ell(x, y, z, 'earR'), 0.01);
  // a broad forehead
  d = smin(d, ell(x, y, z, 'forehead'), 0.03);
  // heavy brows: a bony ridge with bushy brow hair over each eye
  d = smin(d, sdEllipsoid(x, y, z, V(0, 0.024, 0.08), V(0.064, 0.012, 0.016)), 0.012);
  const bn = 0.0025 * (vn(x * 260, y * 70, z * 260) - 0.5);
  d = smin(d, sdEllipsoid(x, y, z, V(0.03, 0.022, 0.088), V(0.024, 0.0075, 0.009)) + bn, 0.004);
  d = smin(d, sdEllipsoid(x, y, z, V(-0.03, 0.022, 0.088), V(0.024, 0.0075, 0.009)) + bn, 0.004);
  // deep-set eyes: sockets cut in under the brow, the eyes sunk at the back of them
  d = smax(d, -(sdEllipsoid(x, y, z, V(0.028, 0.003, 0.09), V(0.015, 0.009, 0.012))), 0.005);
  d = smax(d, -(sdEllipsoid(x, y, z, V(-0.028, 0.003, 0.09), V(0.015, 0.009, 0.012))), 0.005);
  d = smin(d, Math.hypot(x - 0.028, y - 0.002, z - 0.076) - 0.0085, 0.002);
  d = smin(d, Math.hypot(x + 0.028, y - 0.002, z - 0.076) - 0.0085, 0.002);
  // closed lids, as a sculptor's bust has them (BUST_LIDS): a full upper lid swells out of each socket under the brow, so no pit is left
  if (BUST_LIDS_ON) {
    const L = BUST_LIDS;
    for (const sx of [1, -1]) {
      const lid = sdEllipsoid(x, y, z, V(sx * 0.028, L.y, L.z), V(L.rx, L.ry, L.rz));
      // the lash line: a fine crease along the lid's lower edge
      const crease = L.crease * Math.exp(-(((y - (L.y - L.ry * 0.55)) / 0.0016) ** 2)) * Math.max(0, 1 - Math.abs(x - sx * 0.028) / L.rx);
      d = smin(d, lid + crease, L.blend);
    }
  }
  // the bags under them
  d = smin(d, sdEllipsoid(x, y, z, V(0.03, -0.013, 0.082), V(0.016, 0.006, 0.01)), 0.006);
  d = smin(d, sdEllipsoid(x, y, z, V(-0.03, -0.013, 0.082), V(0.016, 0.006, 0.01)), 0.006);
  // three deep horizontal creases across the forehead
  if (z > 0.04 && Math.abs(x) < 0.06) {
    const fade = Math.min(1, (z - 0.04) * 50) * (1 - Math.abs(x) / 0.06);
    for (const yc of [0.045, 0.057, 0.069]) d += 0.0034 * Math.exp(-(((y - yc) / 0.0032) ** 2)) * fade;
  }
  // a round, fleshy nose with wings
  d = smin(d, sdRoundCone(x, y, z, V(0, 0.014, 0.088), V(0, -0.016, 0.1), 0.009, 0.012), 0.008);
  d = smin(d, Math.hypot(x, y + 0.019, z - 0.106) - 0.019, 0.008);
  d = smin(d, sdEllipsoid(x, y, z, V(0.013, -0.024, 0.097), V(0.009, 0.007, 0.008)), 0.005);
  d = smin(d, sdEllipsoid(x, y, z, V(-0.013, -0.024, 0.097), V(0.009, 0.007, 0.008)), 0.005);
  // the moustache, the strongest feature: broad, bushy, drooping past the corners of the mouth,
  // combed in vertical strands, hiding the upper lip
  const mn = 0.0065 * (vn(x * 230, y * 40, z * 230) - 0.5) + 0.0025 * (vn(x * 520, y * 90, z * 520) - 0.5);
  d = smin(d, ell(x, y, z, 'must') + mn, 0.01);
  d = smin(d, ell(x, y, z, 'mustL') + mn, 0.01);
  d = smin(d, ell(x, y, z, 'mustR') + mn, 0.01);
  // the hair: a wild cloud swept back off a high forehead, puffed out at the sides, in radial
  // strands (noise on the direction from the crown, not on position, so it bristles outward)
  const hx = x;
  const hy = y - 0.01;
  const hz = z + 0.02;
  const r = Math.hypot(hx, hy, hz) || 1;
  const th = Math.atan2(hx, hz);
  const ph = Math.acos(Math.max(-1, Math.min(1, hy / r)));
  const strands = 0.034 * (vn(th * 9 + 3, ph * 9, 1.7) - 0.45) + 0.016 * (vn(th * 26, ph * 26 + 5, 4.1) - 0.5) + 0.006 * (vn(th * 60, ph * 60, 9.3) - 0.5);
  let hair = Math.min(ell(x, y, z, 'hair'), ell(x, y, z, 'puffL'), ell(x, y, z, 'puffR')) + strands;
  // the hairline recedes: none over the forehead or the face
  const temple = Math.max(0, Math.abs(x) - 0.055) * 0.9;
  const faceCut = z - (-0.005 + Math.max(0, y - 0.03) * 1.6 + temple);
  hair = smax(hair, faceCut, 0.015);
  hair = smax(hair, -(y + 0.035), 0.02);
  d = smin(d, hair, 0.01);
  void fbm;
  // the neck and the cut bust
  d = smin(d, sdRoundCone(x, y, z, V(0, -0.06, -0.012), V(0, -0.16, -0.01), 0.038, 0.045), 0.03);
  let chest = ell(x, y, z, 'chest');
  chest = smax(chest, -(y + 0.235), 0.01);
  d = smin(d, chest, 0.04);
  return d;
}
const BUST_BOX = new THREE.Box3(V(-0.2, -0.24, -0.15), V(0.2, 0.16, 0.14));

// ---------------------------------------------------------------- the light material (instanced copies)
const VERT = /* glsl */ `
  attribute vec2 aInfo; // x: paste time, y: seed
  uniform float uTime;
  varying vec3 vO; varying vec3 vN; varying vec3 vW; varying float vAge; varying float vSeed;
  void main(){
    float age = uTime - aInfo.x;
    vAge = age; vSeed = aInfo.y;
    float pop = age < 0.0 ? 0.0 : 1.0 + 0.12 * exp(-age / 0.08);
    vec3 p = position * pop;
    vO = position;
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    gl_Position = age < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
  }`;
const FRAG = /* glsl */ `
  uniform float uTime, uGlow, uFront;
  uniform vec3 uCher, uHot, uKey;
  varying vec3 vO; varying vec3 vN; varying vec3 vW; varying float vAge; varying float vSeed;
  float line(float f, float w){ float x = abs(fract(f) - 0.5); float aa = fwidth(f) * 1.1; float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x); return mix(L, w, smoothstep(0.25, 0.7, aa)); }
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float fres = max(1.0 - abs(dot(n, v)), 0.0);   // (rounding can put |n.v| a hair over 1: pow() of a negative is NaN)
    float dif = clamp(dot(n, normalize(uKey)), 0.0, 1.0);
    float ring = line(vO.y * 210.0, 0.16);
    float mer = line(atan(vO.x, vO.z) * 18.0, 0.08) * 0.4;
    float net = max(ring, mer);
    vec3 col = vec3(0.004, 0.007, 0.016);
    col += uCher * net * (0.12 + 1.1 * pow(fres, 1.4) + 1.6 * dif * dif) * uGlow;
    col += uCher * 0.12 * dif * uGlow;
    col += uCher * pow(fres, 3.0) * 0.5 * uGlow;
    // a soft fill from the lens (BUST_LIDS.front): the scan lines also shade the faces turned to us, so the closed eyes under the brows read as forms, not pits
    col += uCher * net * uFront * pow(max(dot(n, v), 0.0), 2.0) * uGlow;
    // the paste: a white flash that settles into blue
    float fl = exp(-max(vAge, 0.0) / 0.07);
    col += uHot * (0.25 + 1.4 * net) * fl;
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Einsteins {
  readonly group = new THREE.Group();
  readonly busts: THREE.InstancedMesh;
  readonly plinths: THREE.InstancedMesh;
  readonly info: THREE.InstancedBufferAttribute;
  readonly U = {
    uTime: { value: 0 },
    uGlow: { value: 1 },
    uFront: { value: BUST_LIDS_ON ? BUST_LIDS.front : 0 },
    uCher: { value: new THREE.Color(0.25, 0.5, 1.5) },
    uHot: { value: new THREE.Color(0.85, 0.93, 1.25) },
    uKey: { value: new THREE.Vector3(-0.4, 0.8, 0.5) },
  };
  readonly label: Text3D;
  /** where each copy stands (set by the section) */
  readonly spots: { pos: THREE.Vector3; yaw: number; t0: number; m: THREE.Matrix4 }[] = [];
  private zero = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(readonly N = 48) {
    const geo = polygonize(bustSDF, BUST_BOX, 0.0034);
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.U });
    this.busts = new THREE.InstancedMesh(geo, mat, N);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    geo.setAttribute('aInfo', this.info);
    this.busts.frustumCulled = false;
    this.group.add(this.busts);
    // plinths: black glass blocks with a light edge
    const pg = new THREE.BoxGeometry(0.2, 0.09, 0.16);
    pg.translate(0, -0.235 - 0.045, -0.01);
    this.plinths = new THREE.InstancedMesh(pg, new THREE.MeshPhysicalMaterial({ color: 0x04060a, roughness: 0.15, clearcoat: 1, emissive: new THREE.Color(0.01, 0.02, 0.05) }), N);
    this.plinths.frustumCulled = false;
    this.group.add(this.plinths);
    this.label = text3d('', { font: 'monoMed', size: 0.022, color: new THREE.Color(0.7, 0.82, 1.2), intensity: 1.2, letterSpacing: 0.15 });
    this.group.add(this.label);
    for (let i = 0; i < N; i++) this.info.setXY(i, 1e9, hashN(i * 3.1));
  }

  /** stand copy i at pos (its plinth's base on the surface), facing yaw, pasted at t0 */
  place(i: number, pos: THREE.Vector3, yaw: number, t0: number, scale = 1) {
    const m = new THREE.Matrix4().compose(pos.clone().add(V(0, 0.325 * scale, 0)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(scale, scale, scale));
    this.busts.setMatrixAt(i, m);
    this.plinths.setMatrixAt(i, m);
    this.info.setXY(i, t0, hashN(i * 3.1));
    this.spots[i] = { pos: pos.clone(), yaw, t0, m };
  }
  commit() {
    this.busts.instanceMatrix.needsUpdate = true;
    this.plinths.instanceMatrix.needsUpdate = true;
    this.info.needsUpdate = true;
  }
  update(t: number, glow = 1) {
    this.U.uTime.value = t;
    this.U.uGlow.value = glow;
    // plinths appear with their busts
    let shown = 0;
    this.spots.forEach((s, i) => {
      const on = s && t >= s.t0;
      if (on) shown++;
      this.plinths.setMatrixAt(i, on ? s.m : this.zero);
    });
    this.plinths.instanceMatrix.needsUpdate = true;
    return shown;
  }
}
