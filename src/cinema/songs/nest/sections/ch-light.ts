import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GlowPoints } from '../../../heroes/cn-compass.ts';
import { riverStoneGeometries } from '../../../heroes/cn-nest.ts';
import { CN } from '../palette.ts';

/**
 * CHORUS DRAWINGS IN LIGHT (builder C): what a mind draws and builds in the sky.
 *   DrawnNest  the birds' correct nest, drawn in light by an alien mind to show it KNOWS
 *              our answer: builder A's nest form (the woven bowl of ~110 strands and the
 *              eleven river stones in the same sunflower layout and stone shapes as
 *              heroes/cn-nest.ts), pale while drawn, glowing warm from inside on
 *              "correct"; then it breaks apart and the light-stones tumble away.
 *   Habitat    the mind's own structure, its real alternative: a luminous ring-habitat
 *              (spindle and hub, spokes, a panelled torus, lit windows, a guide ring) or
 *              a geodesic lattice, built stage by stage on the words.
 * Both are pure functions of their pose; build in setup, pose per sub-frame.
 */

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the light material
/**
 * Light-drawn surfaces: additive, a fresnel rim and a fainter body, drawn on by a
 * reveal (by angle round the drawing's axis, or by strand), with a hot leading edge.
 * The weave also breaks apart in the vertex shader (each strand tumbles away).
 */
const LIGHT_VERT = /* glsl */ `
  attribute float aOrd; attribute vec3 aDir; attribute vec3 aCen;
  uniform float uBreak, uSpin;
  varying vec3 vN; varying vec3 vV; varying float vOrd; varying vec3 vL; varying vec2 vUv;
  mat3 rotAxis(vec3 a, float t){ float c = cos(t), s = sin(t); a = normalize(a);
    return mat3(c + a.x*a.x*(1.-c), a.y*a.x*(1.-c) + a.z*s, a.z*a.x*(1.-c) - a.y*s,
                a.x*a.y*(1.-c) - a.z*s, c + a.y*a.y*(1.-c), a.z*a.y*(1.-c) + a.x*s,
                a.x*a.z*(1.-c) + a.y*s, a.y*a.z*(1.-c) - a.x*s, c + a.z*a.z*(1.-c)); }
  void main(){
    vec3 p = position; vec3 n = normal;
    if (uBreak > 0.0) {
      // each strand flies off along its own direction, tumbling about its centre
      float b = uBreak;
      mat3 R = rotAxis(aDir.yzx + vec3(0.3), b * (2.0 + 3.0 * fract(aOrd * 7.13)));
      p = aCen + R * (p - aCen) + aDir * (b * b * 1.6 + b * 0.6);
      n = R * n;
    }
    vOrd = aOrd; vL = position; vUv = uv;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * n); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const LIGHT_FRAG = /* glsl */ `
  uniform vec3 uPale, uWarm; uniform float uK, uWarmK, uReveal, uMode, uBody, uRim, uBreak, uPanels;
  varying vec3 vN; varying vec3 vV; varying float vOrd; varying vec3 vL; varying vec2 vUv;
  void main(){
    // the reveal: by draw order (strands) or by angle round the axis (rings)
    float ord = uMode < 0.5 ? vOrd : fract(atan(vL.y, vL.x) / 6.28318 + 1.0);
    if (ord > uReveal) discard;
    float edge = exp(-max(uReveal - ord, 0.0) * 40.0) * step(uReveal, 0.999);
    vec3 n = normalize(vN); vec3 v = normalize(vV);
    float fr = pow(max(1.0 - abs(dot(n, v)), 0.0), 2.0);
    float panel = 1.0;
    if (uPanels > 0.5) {
      // engineered panels on a torus: seams round the ring and along the tube
      float a = fract(vUv.x * 64.0); float b = fract(vUv.y * 6.0);
      float seam = max(1.0 - smoothstep(0.0, 0.06, a) * smoothstep(1.0, 0.94, a), 1.0 - smoothstep(0.0, 0.08, b) * smoothstep(1.0, 0.92, b));
      panel = 0.55 + 0.9 * seam;
    }
    vec3 col = mix(uPale, uWarm, uWarmK);
    vec3 c = col * (uBody * panel + uRim * fr) + vec3(1.0, 0.97, 0.92) * edge * 2.5;
    float fade = 1.0 - smoothstep(0.1, 0.65, uBreak);
    gl_FragColor = vec4(c * uK * fade, 1.0);
  }`;

function lightMaterial(o: { pale?: THREE.ColorRepresentation; warm?: THREE.ColorRepresentation; body?: number; rim?: number; mode?: 0 | 1; panels?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: LIGHT_VERT,
    fragmentShader: LIGHT_FRAG,
    uniforms: {
      uPale: { value: new THREE.Color(o.pale ?? CN.moon).multiplyScalar(0.9) },
      uWarm: { value: new THREE.Color(CN.ember).multiplyScalar(1.6) },
      uK: { value: 1 },
      uWarmK: { value: 0 },
      uReveal: { value: 1 },
      uMode: { value: o.mode ?? 0 },
      uBody: { value: o.body ?? 0.25 },
      uRim: { value: o.rim ?? 1.2 },
      uBreak: { value: 0 },
      uSpin: { value: 0 },
      uPanels: { value: o.panels ? 1 : 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- the birds' nest in light
/** builder A's nest form for 11 stones (cn-nest.ts nestLayout / wovenGeometry), in units of the nest radius */
const NEST_N = 11;
/** the weave's brightness (it is the sum of 110 faint strands) */
const WEAVE_K = 0.55;
const STONE_S = 0.028;
function nestSlots() {
  const s = STONE_S;
  const d = s * 2.35;
  const c = d * 0.56;
  const GA = Math.PI * (3 - Math.sqrt(5));
  const slots: { p: THREE.Vector3; q: THREE.Quaternion; s: number }[] = [];
  let maxR = 0;
  for (let i = 0; i < NEST_N; i++) {
    const r = c * Math.sqrt(i + 0.5);
    const a = i * GA;
    maxR = Math.max(maxR, r);
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hash(i * 7.7 + NEST_N) * Math.PI * 2);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (hash(i * 3.1 + NEST_N) - 0.5) * 0.25));
    slots.push({ p: V(Math.cos(a) * r, s * 0.45 + s * 0.15 * (1 - r / (c * Math.sqrt(NEST_N))), Math.sin(a) * r), q, s: s * (0.82 + 0.36 * hash(i * 2.7 + 6)) });
  }
  const R = maxR + s * 1.7;
  for (const sl of slots) {
    sl.p.multiplyScalar(1 / R);
    sl.s /= R;
  }
  return { slots, R };
}

/** the woven bowl (A's weave), radius 1, with per-vertex draw order, strand direction and centre */
function weaveGeometry(seed: number) {
  const parts: THREE.BufferGeometry[] = [];
  const strands = 110;
  for (let i = 0; i < strands; i++) {
    const a0 = hash(seed + i * 3.3) * Math.PI * 2;
    const span = 1.6 + 3.2 * hash(seed + i * 5.1);
    const rr = 0.86 + 0.32 * hash(seed + i * 7.7);
    const lift = 0.003 + 0.3 * Math.pow(hash(seed + i * 2.9), 0.9);
    const wob = 0.6 + 1.4 * hash(seed + i * 4.3);
    const pts: THREE.Vector3[] = [];
    const M = 28;
    for (let k = 0; k <= M; k++) {
      const u = k / M;
      const a = a0 + span * u;
      const r = rr * (1 + 0.06 * Math.sin(u * 9 * wob + i));
      const y = lift * (0.5 + 0.5 * Math.sin(u * Math.PI)) + 0.06 * Math.sin(u * 13 + i * 2.1);
      pts.push(V(Math.cos(a) * r, Math.max(0.01, y), Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const thick = 0.008 + 0.012 * hash(seed + i * 9.9);
    const g = new THREE.TubeGeometry(curve, 36, thick, 4, false).toNonIndexed();
    const n = g.getAttribute('position').count;
    // draw order: the pen circles the bowl; a strand draws as the pen passes its start angle, along its length
    const start = ((a0 / (Math.PI * 2)) % 1 + 1) % 1;
    const ord = new Float32Array(n);
    const uvs = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < n; k++) ord[k] = Math.min(0.999, start * 0.86 + uvs.getX(k) * 0.14);
    const cen = curve.getPoint(0.5);
    // swept from the right: strands fly mostly to the left (local -x), out and tumbling
    const dir = V(-1.6 - 1.4 * hash(i * 1.3) + cen.x * 0.5, (hash(i * 2.1) - 0.3) * 1.2 + cen.y, -0.4 - 0.8 * hash(i * 3.7) + cen.z * 0.3);
    const dirA = new Float32Array(n * 3);
    const cenA = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      dirA.set([dir.x, dir.y, dir.z], k * 3);
      cenA.set([cen.x, cen.y, cen.z], k * 3);
    }
    g.setAttribute('aOrd', new THREE.BufferAttribute(ord, 1));
    g.setAttribute('aDir', new THREE.BufferAttribute(dirA, 3));
    g.setAttribute('aCen', new THREE.BufferAttribute(cenA, 3));
    parts.push(g);
  }
  return mergeGeometries(parts, false)!;
}

const STONE_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying vec3 vL;
  void main(){ vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const STONE_FRAG = /* glsl */ `
  uniform vec3 uPale, uWarm, uHot; uniform float uK, uWarmK, uFill;
  varying vec3 vN; varying vec3 vV; varying vec3 vL;
  void main(){
    vec3 n = normalize(vN); vec3 v = normalize(vV);
    float ndv = abs(dot(n, v));
    float fr = pow(max(1.0 - ndv, 0.0), 2.2);
    // pale: an outline of light; warm: lit from inside like an ember (hot core, glowing skin)
    vec3 pale = uPale * (fr * 1.6 + 0.12 * uFill);
    vec3 warm = uWarm * (fr * 1.4 + 0.5) + uHot * pow(ndv, 3.0) * 0.9;
    gl_FragColor = vec4(mix(pale, warm, uWarmK) * uK, 1.0);
  }`;

export interface DrawnNestPose {
  t: number;
  /** 0..1 the woven bowl drawn (the pen circling it) */
  weave: number;
  /** stones laid (0..11; fractional = the next one landing) */
  stones: number;
  /** 0..1 the nest glows warm (correct) */
  warm: number;
  /** 0..1 a flash on top */
  flash?: number;
  /** 0..1+ it breaks apart: strands and stones tumble away (local -x is the sweep's direction) */
  brk?: number;
  /** overall brightness */
  k?: number;
}

/** the birds' correct nest drawn in light. Radius 1 in its own space; +y is the bowl's up. Turn it to the camera. */
export class DrawnNest {
  readonly group = new THREE.Group();
  readonly weaveMat: THREE.ShaderMaterial;
  readonly stones: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; home: THREE.Vector3; q: THREE.Quaternion; s: number; dir: THREE.Vector3; axis: THREE.Vector3 }[] = [];
  readonly hearth: GlowPoints;
  private bed: THREE.Mesh;
  private bedMat: THREE.ShaderMaterial;
  constructor(lens: Record<string, THREE.IUniform>, seed = 6) {
    // 110 strands overlap additively: each is faint, the weave reads as their sum
    this.weaveMat = lightMaterial({ body: 0.1, rim: 0.42 });
    const weave = new THREE.Mesh(weaveGeometry(seed * 13.1), this.weaveMat);
    weave.renderOrder = 5;
    weave.frustumCulled = false;
    this.group.add(weave);
    const { slots } = nestSlots();
    const geos = riverStoneGeometries();
    slots.forEach((sl, i) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: STONE_VERT,
        fragmentShader: STONE_FRAG,
        uniforms: {
          uPale: { value: new THREE.Color('#EEF2FF').multiplyScalar(1.3) },
          uWarm: { value: new THREE.Color(CN.ember).multiplyScalar(1.5) },
          uHot: { value: new THREE.Color(CN.emberHot).multiplyScalar(1.8) },
          uK: { value: 1 },
          uWarmK: { value: 0 },
          uFill: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geos[i % geos.length], mat);
      mesh.renderOrder = 6;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      const dir = V(-1.8 - 1.2 * hash(i * 9.1), (hash(i * 2.2) - 0.25) * 1.2, -0.3 - 0.8 * hash(i * 4.9));
      const axis = V(hash(i * 5.5) - 0.5, hash(i * 6.6) - 0.5, hash(i * 7.7) - 0.5).normalize();
      this.stones.push({ mesh, mat, home: sl.p.clone(), q: sl.q.clone(), s: sl.s, dir, axis });
    });
    // the bowl's bed: a soft ember disc that glows when the nest is correct
    this.bedMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uC; uniform float uK; varying vec2 vP; void main(){ float r = length(vP); gl_FragColor = vec4(uC * uK * exp(-r * r * 3.5), 1.0); }`,
      uniforms: { uC: { value: new THREE.Color(CN.ember).multiplyScalar(0.4) }, uK: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.bed = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).translate(0, 0.02, 0), this.bedMat);
    this.bed.renderOrder = 4;
    this.group.add(this.bed);
    this.hearth = new GlowPoints(lens, 1, { defocus: 0.2 });
    this.group.add(this.hearth.mesh);
  }

  /** world position of stone i's resting place */
  stoneWorld(i: number, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(out.copy(this.stones[i].home));
  }
  /** world point on the bowl's rim at angle fraction f (the pen circles it) */
  rimWorld(f: number, out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    const a = f * Math.PI * 2;
    return this.group.localToWorld(out.set(Math.cos(a) * 1.02, 0.22, Math.sin(a) * 1.02));
  }
  centreWorld(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(out.set(0, 0.1, 0));
  }

  update(p: DrawnNestPose) {
    const brk = Math.max(0, p.brk ?? 0);
    const k = p.k ?? 1;
    const flash = p.flash ?? 0;
    const W = this.weaveMat.uniforms;
    W.uReveal.value = p.weave >= 1 ? 1.01 : p.weave;
    W.uWarmK.value = p.warm;
    W.uK.value = k * WEAVE_K * (1 - 0.45 * p.warm) * (1 + 0.5 * flash) * (p.weave > 0 ? 1 : 0);
    W.uBreak.value = brk;
    this.group.children[0].visible = p.weave > 0;
    const q = new THREE.Quaternion();
    for (let i = 0; i < this.stones.length; i++) {
      const s = this.stones[i];
      const land = clamp01(p.stones - i);
      // a stone pops into place as the pen lays it (overshoot, then settle)
      const pop = land <= 0 ? 0 : land >= 1 ? 1 : 1 + 0.35 * Math.sin(land * Math.PI) * (1 - land);
      const b = Math.max(0, brk - (1 - (s.home.x + 1) / 2) * 0.25);
      const fly = b * b * 1.8 + b * 0.7;
      s.mesh.position.copy(s.home).addScaledVector(s.dir, fly);
      q.setFromAxisAngle(s.axis, b * (3 + 4 * hash(i)));
      s.mesh.quaternion.copy(s.q).premultiply(q);
      const sc = s.s * (land < 1 ? Math.min(1, land * 1.6) * pop : 1);
      s.mesh.scale.set(sc, sc, sc);
      s.mesh.visible = land > 0;
      s.mat.uniforms.uWarmK.value = p.warm;
      s.mat.uniforms.uK.value = k * (1 + 0.6 * flash + 1.2 * (land > 0 && land < 1 ? 1 - land : 0)) * (1 - smooth((b - 0.35) / 0.75));
    }
    this.bedMat.uniforms.uK.value = p.warm * k * (1 - smooth(brk * 2));
    const hk = p.warm * (1 - smooth(brk * 1.6)) * k;
    if (hk > 0.001) this.hearth.set(0, V(0, 0.15, 0), { size: 90 + 50 * flash, color: new THREE.Color(CN.ember).multiplyScalar(0.28 * hk * (1 + flash)), spikes: 0 });
    else this.hearth.hide(0);
    this.hearth.commit();
  }
}

// ---------------------------------------------------------------- the mind's own structure
export type HabitatKind = 'ring' | 'lattice';
export interface HabitatPose {
  t: number;
  /** build stages, 0..4: 1 spindle and hub, 2 spokes, 3 the ring, 4 lights and the guide ring (lattice: 0..3 struts, 4 nodes and core) */
  built: number;
  /** turning about its axis (rad) */
  spin?: number;
  k?: number;
}

/**
 * A luminous ring-habitat (or a geodesic lattice), radius 1, its axis along local z
 * (face it to the camera with lookAt, then tilt it so the ring reads as an ellipse).
 */
export class Habitat {
  readonly group = new THREE.Group();
  private spinner = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = [];
  private parts: { obj: THREE.Object3D; stage: number; grow?: 'len' | 'all'; mat?: THREE.ShaderMaterial; reveal?: boolean }[] = [];
  private lights: GlowPoints;
  private lightPos: THREE.Vector3[] = [];
  private nodes: THREE.Vector3[] = [];
  constructor(lens: Record<string, THREE.IUniform>, readonly kind: HabitatKind = 'ring', color: THREE.ColorRepresentation = '#CFE6F2') {
    this.group.add(this.spinner);
    const mk = (o: Parameters<typeof lightMaterial>[0]) => {
      const m = lightMaterial({ pale: color, ...o });
      this.mats.push(m);
      return m;
    };
    if (kind === 'ring') {
      // spindle and hub
      const spindleM = mk({ body: 0.5, rim: 1.4 });
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 16).rotateX(Math.PI / 2), spindleM);
      this.add(spindle, 1, 'len', spindleM);
      const hubM = mk({ body: 0.45, rim: 1.5 });
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 16), hubM);
      this.add(hub, 1, 'all', hubM);
      const collarM = mk({ body: 0.4, rim: 1.3, mode: 1 });
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.025, 10, 64), collarM);
      this.add(collar, 1, 'all', collarM);
      // spokes
      const spokeM = mk({ body: 0.45, rim: 1.2 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const g = new THREE.CylinderGeometry(0.018, 0.018, 1, 8).translate(0, 0.5, 0);
        const sp = new THREE.Mesh(g, spokeM);
        sp.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0);
        sp.rotation.z = a - Math.PI / 2;
        sp.userData.len = 0.76;
        this.add(sp, 2, 'len', spokeM);
      }
      // the habitat ring: panelled, revealed round the circle
      const ringM = mk({ body: 0.3, rim: 1.3, mode: 1, panels: true });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.085, 20, 200), ringM);
      this.add(ring, 3, undefined, ringM, true);
      // a thin guide ring, slightly tilted, and lit windows round the habitat's rim
      const guideM = mk({ body: 0.6, rim: 1.0, mode: 1 });
      const guide = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.008, 6, 200), guideM);
      guide.rotation.x = 0.12;
      this.add(guide, 4, undefined, guideM, true);
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        this.lightPos.push(V(Math.cos(a) * 1.09, Math.sin(a) * 1.09, (i % 2 ? 1 : -1) * 0.03));
      }
    } else {
      // a geodesic lattice: struts revealed bottom-up, nodes and a core that light last
      const ico = new THREE.IcosahedronGeometry(1, 1);
      const pos = ico.getAttribute('position') as THREE.BufferAttribute;
      const keyOf = (v: THREE.Vector3) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      const verts = new Map<string, THREE.Vector3>();
      const edges = new Map<string, [THREE.Vector3, THREE.Vector3]>();
      for (let i = 0; i < pos.count; i += 3) {
        const tri = [0, 1, 2].map((k) => V(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)));
        for (const v of tri) verts.set(keyOf(v), v);
        for (let k = 0; k < 3; k++) {
          const a = tri[k];
          const b = tri[(k + 1) % 3];
          const kk = [keyOf(a), keyOf(b)].sort().join('|');
          edges.set(kk, [a, b]);
        }
      }
      const strutM = mk({ body: 0.5, rim: 1.2 });
      const sorted = [...edges.values()].sort((e1, e2) => e1[0].y + e1[1].y - (e2[0].y + e2[1].y));
      sorted.forEach(([a, b], i) => {
        const len = a.distanceTo(b);
        const g = new THREE.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0);
        const m = new THREE.Mesh(g, strutM);
        m.position.copy(a);
        m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
        m.userData.len = len;
        // stages 0..3 spread over the struts, bottom to top
        this.add(m, (i / sorted.length) * 3, 'len', strutM);
      });
      this.nodes = [...verts.values()];
      const coreM = mk({ body: 0.7, rim: 1.6 });
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), coreM);
      this.add(core, 3.2, 'all', coreM);
    }
    this.lights = new GlowPoints(lens, Math.max(this.lightPos.length, this.nodes.length), { defocus: 0.25 });
    this.spinner.add(this.lights.mesh);
  }
  private add(obj: THREE.Mesh, stage: number, grow?: 'len' | 'all', mat?: THREE.ShaderMaterial, reveal = false) {
    obj.renderOrder = 5;
    obj.frustumCulled = false;
    obj.userData.base = obj.scale.clone();
    this.spinner.add(obj);
    this.parts.push({ obj, stage, grow, mat, reveal });
  }
  centreWorld(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    return this.group.localToWorld(out.set(0, 0, 0));
  }
  update(p: HabitatPose) {
    const k = p.k ?? 1;
    this.spinner.rotation.z = p.spin ?? 0;
    for (const part of this.parts) {
      const local = this.kind === 'ring' ? clamp01(p.built - (part.stage - 1)) : clamp01((p.built - part.stage) * 6);
      const o = part.obj;
      o.visible = local > 0.001;
      const e = smooth(local);
      if (part.grow === 'len') o.scale.set(1, (o.userData.len ?? 1) * e, 1);
      else if (part.grow === 'all') o.scale.setScalar(Math.max(0.001, e));
      if (part.mat) {
        if (part.reveal) part.mat.uniforms.uReveal.value = local >= 1 ? 1.01 : local;
        // each piece flares as it completes, then settles to a steady glow; everything brightens when lit (stage 4)
        part.mat.uniforms.uK.value = k * (0.9 + 0.5 * clamp01(p.built - 3)) * (1 + 0.8 * Math.sin(Math.PI * local) * (local < 1 ? 1 : 0));
      }
    }
    const lit = clamp01(p.built - 3);
    const col = new THREE.Color('#E6F2FF');
    if (this.kind === 'ring') {
      this.lightPos.forEach((v, i) => {
        const on = clamp01(lit * 1.4 - hash(i * 3.3) * 0.4);
        if (on > 0.01) this.lights.set(i, v, { size: 5 + 3 * hash(i), color: col.clone().multiplyScalar(1.6 * on * k), spikes: 0 });
        else this.lights.hide(i);
      });
    } else {
      this.nodes.forEach((v, i) => {
        const on = clamp01((p.built - 3) * 2 - hash(i * 3.3) * 0.5);
        if (on > 0.01) this.lights.set(i, v, { size: 9, color: col.clone().multiplyScalar(1.8 * on * k), spikes: 0.3 });
        else this.lights.hide(i);
      });
    }
    this.lights.commit();
  }
}
