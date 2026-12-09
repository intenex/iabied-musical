import * as THREE from 'three';
import { Sculpt, meshSculpt, ellipsoid, chain, sphere, xform, vnoise3, type V3 } from '../../../heroes/pieces-sculpt.ts';
import { applyStudioEnv } from '../../../heroes/ic-studio.ts';
import { Dust } from '../../../dust.ts';
import { TigerFace } from './v2-tiger.ts';

/**
 * VERSE 2 shot F's world (builder C): the jungle clearing where the peacock
 * fans its tail, the tall grass, and the tiger: first only its amber eyes and
 * a glimpse of stripes between the blades (a partial reveal, the realism
 * note), then the pounce as a motion-blurred striped silhouette.
 *
 * Units: metres. The peacock stands at the origin facing +z; the grass bank
 * is to its right (+x) and behind it.
 *
 *   const j = new Jungle(env, lens); await j.ready; group.add(j.group)
 *   j.update(t, { wind, part })            grass sway; `part` opens a gap where the tiger watches
 *   j.tigerHead: TigerHead (eyes open 0..1, glow 0..1)
 *   j.tiger: TigerLeap (pose(u) along the pounce path, 0..1)
 *   JUNGLE: where the tiger hides (EYES), the pounce path (LEAP_FROM, LEAP_TO)
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const JUNGLE = {
  /** the tiger's eyes in the grass (centre between the eyes) */
  EYES: V(1.75, 0.5, 0.95),
  /** the pounce: from the grass toward the peacock (the body passes the lens' line) */
  LEAP_FROM: V(2.1, 0.45, 3.5),
  LEAP_TO: V(-1.7, 0.6, 3.0),
};

// ---------------------------------------------------------------- grass
/**
 * THE JUNGLE'S DUSK HAS DEPTH (sweep 10 round 6, second builder; `&jungledusk=0` on the studio URL shows the before).
 * Behind the peacock and the pounce (shots F and F3, inside 58.0-63.25) the backdrop was near-black with forty leaf cards in one
 * dark green: flat cut-outs, and in 9:16 a black top third. Now the sky keeps a deep teal up high and a wider, warmer
 * band of last light low down; the far leaves take the air's haze with distance (the near ones stay dark), and each
 * blade lets a little of that light through beside its midrib. Set and light only; nothing moves that did not.
 *   sky    linear colours: at the horizon (`low`), up high (`high`), the band of last light (`glow`), its height
 *          (`glowAt`, 0 = horizon, 1 = overhead) and width (`glowWide`)
 *   haze   the air on the far leaves: its colour, the distance from the lens where it starts and where it is whole
 *          (m), how much of a leaf it takes at most
 *   back   light through the blades (0 = none)
 * Look-dev: `&jungledusk=haze:0.5,back:0.6,glow:1.3` (glow: x the band).
 */
const DUSK_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('jungledusk');
export const JUNGLE_DUSK = {
  on: DUSK_Q !== '0',
  sky: { low: [0.05, 0.11, 0.05], high: [0.012, 0.04, 0.036], glow: [0.17, 0.18, 0.06], glowAt: 0.13, glowWide: 0.2 },
  haze: { color: [0.12, 0.2, 0.09], from: 9, to: 17, k: 0.6 },
  back: 0.3,
};
if (DUSK_Q && DUSK_Q.includes(':'))
  for (const kv of DUSK_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'haze') JUNGLE_DUSK.haze.k = Number(v);
    else if (k === 'back') JUNGLE_DUSK.back = Number(v);
    else if (k === 'glow') JUNGLE_DUSK.sky.glow = JUNGLE_DUSK.sky.glow.map((x) => x * Number(v));
  }
const gv = (c: number[]) => `vec3(${c.map((x) => x.toFixed(4)).join(', ')})`;
const GRASS_VS = /* glsl */ `
  attribute vec4 aG; // x, z, height, seed
  uniform float uT, uWind, uPart; uniform vec3 uGap;
  varying float vH; varying float vSeed; varying vec3 vWP;
`;

function grassMaterial(env: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.25 });
  const u = { uT: { value: 0 }, uWind: { value: 1 }, uPart: { value: 0 }, uDim: { value: 1 }, uGap: { value: JUNGLE.EYES.clone() } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GRASS_VS)
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
         float h = position.y; // 0..1 along the blade
         vH = h; vSeed = aG.w;
         // blade: width tapers to a point, length = aG.z, a natural lean and curve
         transformed.x *= (1.0 - h*0.92) * (0.6 + 0.6*aG.w);
         float lean = (aG.w - 0.5) * 0.9;
         float sway = uWind * (0.08*sin(uT*1.3 + aG.x*1.7 + aG.y*0.9) + 0.03*sin(uT*3.1 + aG.w*20.0));
         vec3 p = vec3(aG.x, 0.0, aG.y);
         float L = aG.z;
         // rotate the blade's flat side by its seed
         float ry = aG.w * 6.2831;
         vec3 bx = vec3(cos(ry), 0.0, sin(ry));
         vec3 lp = bx * transformed.x;
         vec3 dir = normalize(vec3(cos(ry+1.57)*lean, 1.0, sin(ry+1.57)*lean));
         vec3 pos = p + lp + dir * (h*L) + vec3(sway*h*h*L, 0.0, sway*0.4*h*h*L);
         // part the grass around the tiger's eyes (a gap the eyes look through)
         vec3 d = pos - uGap; d.y *= 0.7;
         float g = exp(-dot(d.xz, d.xz) / 0.06) * smoothstep(0.2, 0.9, h) * uPart;
         pos.xz += normalize(d.xz + 1e-4) * g * 0.22;
         transformed = pos;
         vWP = pos;`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(sin(aG.w*6.2831+1.57), 0.25, cos(aG.w*6.2831+1.57));');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDim; varying float vH; varying float vSeed; varying vec3 vWP;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 base = mix(vec3(0.02, 0.06, 0.02), vec3(0.10, 0.26, 0.06), smoothstep(0.0, 0.5, vH));
         vec3 tip = mix(vec3(0.32, 0.42, 0.10), vec3(0.20, 0.36, 0.08), vSeed);
         diffuseColor.rgb = mix(base, tip, smoothstep(0.4, 1.0, vH)) * (0.75 + 0.5*vSeed);`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.05, 0.09, 0.01) * smoothstep(0.6, 1.0, vH) * 0.4;')
      // the whole blade's light, scaled (the tiger insert F2 sinks the near grass into shade so no flat bright blade frames the face)
      .replace('#include <opaque_fragment>', 'outgoingLight *= uDim;\n#include <opaque_fragment>');
  };
  return { mat: m, u };
}

function grassField(env: THREE.Texture, n: number, place: (i: number) => [number, number, number]) {
  const g = new THREE.PlaneGeometry(0.03, 1, 1, 6);
  g.translate(0, 0.5, 0);
  const aG = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [x, z, hgt] = place(i);
    aG.set([x, z, hgt, h1(i * 3.7 + 1.3)], i * 4);
  }
  g.setAttribute('aG', new THREE.InstancedBufferAttribute(aG, 4));
  const { mat, u } = grassMaterial(env);
  const mesh = new THREE.InstancedMesh(g, mat, n);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, new THREE.Matrix4());
  return { mesh, u };
}

// ---------------------------------------------------------------- tiger shading (orange fur, black stripes, white muzzle)
const TIGER_GLSL = /* glsl */ `
float tnoise(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
float tvn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(tnoise(i), tnoise(i+vec3(1,0,0)), f.x), mix(tnoise(i+vec3(0,1,0)), tnoise(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(tnoise(i+vec3(0,0,1)), tnoise(i+vec3(1,0,1)), f.x), mix(tnoise(i+vec3(0,1,1)), tnoise(i+vec3(1,1,1)), f.x), f.y), f.z); }
vec3 tigerFur(vec3 p, float stripeAxis, float white){
  // stripes: wavy dark bands across the body (or across the face), broken by noise
  float w = p.x*stripeAxis + p.z*(1.0 - stripeAxis);
  float s = sin(w*44.0 + tvn(p*7.0)*3.5 + p.y*10.0);
  float stripe = smoothstep(0.15, 0.4, s) * smoothstep(0.05, 0.3, tvn(p*4.0 + 3.1));
  vec3 orange = mix(vec3(0.75, 0.26, 0.03), vec3(0.95, 0.5, 0.12), tvn(p*20.0));
  vec3 col = mix(orange, vec3(0.92, 0.88, 0.80), white);
  col = mix(col, vec3(0.02, 0.015, 0.01), stripe * (1.0 - white*0.7));
  // fur: a fine streaky grain
  col *= 0.82 + 0.3*tvn(p*vec3(160.0, 60.0, 160.0));
  return col;
}
`;

const FACE_GLSL = /* glsl */ `
vec3 tigerFace(vec3 p){
  float ax = abs(p.x);
  vec3 q = vec3(ax, p.y, p.z);
  vec3 orange = mix(vec3(0.58, 0.19, 0.03), vec3(0.86, 0.43, 0.1), tvn(p*24.0));
  vec3 col = orange;
  // white: the brows above the eyes, the cheeks and the muzzle
  float brow = 1.0 - smoothstep(0.0, 0.006, length((q - vec3(0.066, 0.066, 0.13))*vec3(1.0, 3.0, 1.0)) - 0.012);
  float muzzle = smoothstep(0.0, -0.04, p.y) * smoothstep(0.06, 0.12, p.z);
  float cheek = smoothstep(0.08, 0.13, ax) * smoothstep(0.035, -0.03, p.y);
  float white = clamp(brow + muzzle + cheek*0.85, 0.0, 1.0);
  col = mix(col, vec3(0.82, 0.78, 0.7), white);
  // bold black stripes (the tiger's signature, glimpsed in the slit of sun): wavy vertical bars over the
  // brow and the bridge, sweeping bars across the cheeks, black rims round the eyes, the tear lines
  float fs = smoothstep(0.1, 0.4, sin(p.x*150.0 + sin(p.y*55.0)*1.8 + 1.2)) * smoothstep(0.035, 0.05, p.y) * (1.0 - smoothstep(0.1, 0.13, ax));
  float bridge = smoothstep(0.2, 0.5, sin(p.y*170.0 + ax*40.0)) * (1.0 - smoothstep(0.02, 0.03, ax)) * smoothstep(-0.01, 0.01, p.y) * (1.0 - smoothstep(0.04, 0.05, p.y));
  float cs = smoothstep(0.1, 0.45, sin(p.y*120.0 - ax*55.0 + tvn(p*14.0)*2.0)) * smoothstep(0.085, 0.1, ax);
  float rim = 1.0 - smoothstep(0.0, 0.007, abs(length(q - vec3(0.058, 0.036, 0.14)) - 0.03));
  float tear = (1.0 - smoothstep(0.0, 0.006, abs(ax - 0.05 + (p.y - 0.01)*0.4))) * smoothstep(0.03, 0.0, p.y) * smoothstep(-0.03, 0.0, p.y) * step(0.12, p.z);
  float stripe = max(max(fs, bridge), max(cs*(1.0 - muzzle), max(rim, tear)));
  col = mix(col, vec3(0.015, 0.01, 0.008), stripe);
  // the nose: a pink-brown pad
  float nose = 1.0 - smoothstep(0.0, 0.006, length((p - vec3(0.0, -0.035, 0.182))*vec3(1.0, 1.5, 1.0)) - 0.017);
  col = mix(col, vec3(0.5, 0.25, 0.22), nose);
  // a slit of sun across the eye band (brow to cheekbone); the rest of the face falls into shade
  float band = smoothstep(-0.005, 0.02, p.y) * (1.0 - smoothstep(0.06, 0.09, p.y));
  return col * (0.7 + 0.5*tvn(p*vec3(420.0, 140.0, 420.0))) * mix(0.04, 0.6, band);
}
`;

function faceMaterial(env: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.75, sheen: 0.9, sheenColor: new THREE.Color(0xffb070), sheenRoughness: 0.6, envMap: env, envMapIntensity: 0.3 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vObj; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAO = ao;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vAO;\n' + TIGER_GLSL + FACE_GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = tigerFace(vObj) * mix(0.35, 1.0, vAO);');
  };
  return m;
}

function tigerMaterial(env: THREE.Texture, axis: number, whiteFn: string) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.7, sheen: 0.8, sheenColor: new THREE.Color(0xffb070), sheenRoughness: 0.6, envMap: env, envMapIntensity: 0.3 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying vec3 vObj; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAO = ao;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying float vAO;\n' + TIGER_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat white = ${whiteFn};\ndiffuseColor.rgb = tigerFur(vObj, ${axis.toFixed(2)}, white) * mix(0.4, 1.0, vAO);`);
  };
  return m;
}

/** the tiger's head, peering through the grass: only the brow, the eyes and the bridge of the nose catch light */
export class TigerHead {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private irisU = { uOpen: { value: 0 }, uGlow: { value: 0 }, uLook: { value: new THREE.Vector2() } };
  private irises: THREE.Mesh[] = [];
  private corneas: THREE.Mesh[] = [];
  private headMesh?: THREE.Mesh;
  private faceOn = true;
  private eyesOn = true;
  /** show or hide the sculpted head and its eyes separately (the hand-placed grass blades always stay:
   *  they frame a real model's face too; the eyes alone can sit on a real model's face) */
  showFace(head: boolean, eyes = head) {
    this.faceOn = head;
    this.eyesOn = eyes;
    for (const m of this.irises) m.visible = eyes;
    for (const m of this.corneas) m.visible = eyes;
    if (this.headMesh) this.headMesh.visible = head;
  }
  /** move the eyes (spacing from the midline, forward offset) to sit in another face's sockets */
  placeEyes(halfSpacing: number, forward: number, up = 0, size = 1) {
    this.irises.forEach((m, i) => {
      const s = i === 0 ? -1 : 1;
      m.position.set(s * halfSpacing, 0.036 + up, 0.148 + forward);
      m.scale.setScalar(size);
      this.corneas[i].position.copy(m.position).add(V(0, 0, -0.002));
      this.corneas[i].scale.set(1.2 * size, 0.62 * size, 0.3 * size);
    });
  }
  constructor(env: THREE.Texture) {
    // the eyes: almond-shaped openings with a real cat iris (radial amber fibres, a dark limbal ring,
    // a round pupil: tigers' pupils are round), a black eyeline, and eyeshine; the head itself stays
    // in shadow (the realism note: a partial reveal, never a full sculpt in light)
    const irisM = new THREE.ShaderMaterial({
      uniforms: this.irisU,
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uOpen, uGlow; uniform vec2 uLook; varying vec2 vUv;
        float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;           // -1..1 across the almond
          // the almond opening (narrows to points at the corners), opened by uOpen
          float hw = (1.0 - p.x*p.x) * 0.62 * uOpen;
          float tilt = p.x * 0.18;               // a slight upward slant to the outer corner
          float y = p.y - tilt;
          if (abs(y) > hw) discard;
          vec2 q = vec2(p.x, y) - uLook * 0.2;
          float r = length(q * vec2(1.0, 1.0)) / 0.62;
          float a = atan(q.y, q.x);
          // iris: radial fibres in gold and amber, darker toward the pupil, a dark limbal ring
          float fib = 0.6 + 0.4 * sin(a * 38.0 + hh(vec2(floor(a * 12.0), 1.0)) * 6.0) * (0.6 + 0.4 * hh(vec2(floor(r * 9.0), floor(a * 20.0))));
          vec3 iris = mix(vec3(0.7, 0.45, 0.08), vec3(0.48, 0.2, 0.02), smoothstep(0.3, 0.9, r)) * fib;
          iris = mix(iris, vec3(0.25, 0.12, 0.03), smoothstep(0.82, 1.0, r));
          // the round pupil
          float pupil = 1.0 - smoothstep(0.38, 0.42, r);
          vec3 col = mix(iris, vec3(0.01), pupil);
          // the black rim of the lids (the eyeline) at the almond's edge
          float rim = smoothstep(hw - 0.12, hw, abs(y));
          col = mix(col, vec3(0.0), rim);
          // the white sclera never shows in a cat's eye; outside the iris it's dark brown
          col = mix(col, vec3(0.06, 0.03, 0.01), step(1.0, r));
          // eyeshine: the tapetum glows faintly gold-green in the dark
          col += vec3(0.16, 0.12, 0.02) * uGlow * (1.0 - pupil * 0.7) * (1.0 - rim) * step(r, 1.0);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const corneaM = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.0, envMap: env, envMapIntensity: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const s of [-1, 1]) {
      const iris = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), irisM);
      iris.position.set(s * 0.058, 0.036, 0.148);
      iris.rotation.set(-0.08, s * 0.28, s * -0.05);
      const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.02, 24, 12), corneaM);
      cornea.scale.set(1.2, 0.62, 0.3);
      cornea.position.copy(iris.position).add(V(0, 0, -0.002));
      cornea.rotation.copy(iris.rotation);
      this.irises.push(iris);
      this.corneas.push(cornea);
      this.group.add(iris, cornea);
    }
    // a hand-placed screen of grass blades in front of the face (head frame): they frame the eyes
    // in a clear slot, never covering them, and go soft in the lens
    const bladeM = new THREE.MeshStandardMaterial({ color: 0x3f6a1c, roughness: 0.5, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.15, emissive: new THREE.Color(0x24400e), emissiveIntensity: 1 });
    const blade = (x: number, z: number, lean: number, w: number, hgt: number) => {
      const pts: number[] = [];
      const idx: number[] = [];
      const N = 10;
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        const ww = w * (1 - u * 0.9);
        const bx = lean * u * u * hgt;
        pts.push(bx - ww / 2, -0.5 + u * hgt, 0, bx + ww / 2, -0.5 + u * hgt, 0);
        if (k < N) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, bladeM);
      m.position.set(x, 0, z);
      m.rotation.y = (x > 0 ? -1 : 1) * 0.25;
      return m;
    };
    for (const [x, z, lean, w, hgt] of [
      [-0.2, 0.42, 0.12, 0.022, 1.1],
      [-0.135, 0.6, -0.05, 0.016, 1.0],
      [-0.1, 0.3, 0.2, 0.02, 0.95],
      [0.0, 0.5, 0.08, 0.009, 0.62],
      [0.11, 0.55, -0.12, 0.016, 1.05],
      [0.16, 0.36, 0.06, 0.024, 1.15],
      [0.23, 0.62, -0.2, 0.02, 1.0],
      [-0.26, 0.7, 0.1, 0.024, 1.1],
    ] as [number, number, number, number, number][])
      this.group.add(blade(x, z, lean, w, hgt));
    this.ready = (async () => {
      const S = new Sculpt();
      // a broad skull, cheek ruffs, the muzzle and the ears (seen only as a dark shape)
      S.add(ellipsoid([0, 0.05, 0], [0.15, 0.11, 0.12]), 0, 0.03);
      S.add(ellipsoid([0, 0.08, 0.07], [0.12, 0.05, 0.07]), 0, 0.04);
      S.add(ellipsoid([0, -0.03, 0.1], [0.08, 0.06, 0.075]), 0, 0.04);
      S.add(ellipsoid([0, -0.025, 0.145], [0.052, 0.042, 0.042]), 0, 0.03);
      // the bridge of the nose between the eyes
      S.add(ellipsoid([0, 0.03, 0.135], [0.03, 0.03, 0.03]), 0, 0.03);
      for (const s of [-1, 1]) {
        S.add(ellipsoid([s * 0.13, -0.01, 0.02], [0.065, 0.08, 0.07]), 0, 0.04);
        S.add(ellipsoid([s * 0.1, 0.15, -0.02], [0.04, 0.045, 0.018]), 0, 0.02);
        S.sub(ellipsoid([s * 0.058, 0.036, 0.15], [0.026, 0.014, 0.012]), 0.008);
      }
      S.noise((x, y, z) => 0.002 * (vnoise3(x * 60, y * 60, z * 60) - 0.5), 0.002);
      S.bounds([-0.24, -0.12, -0.15], [0.24, 0.22, 0.22]);
      const g = meshSculpt(S, 0.004, 1, { aoScale: 0.01 }).geometry;
      const head = new THREE.Mesh(g, faceMaterial(env));
      this.headMesh = head;
      head.visible = this.faceOn;
      this.group.add(head);
      applyStudioEnv(this.group, env, 0.15);
      (head.material as THREE.MeshPhysicalMaterial).envMapIntensity = 0.02;
      (head.material as THREE.MeshPhysicalMaterial).sheen = 0.3;
    })();
  }
  pose(p: { open: number; glow: number; t: number }) {
    const o = Math.max(0, Math.min(1, p.open));
    this.irisU.uOpen.value = o;
    this.irisU.uGlow.value = p.glow;
    // the eyes shift a hair toward the bird
    this.irisU.uLook.value.set(-0.25 * Math.min(1, o * 2), 0.0);
    for (const c of this.corneas) c.visible = o > 0.05 && this.eyesOn;
  }
}

/** the pounce: a leaping tiger, forelegs reaching, hind legs pushing off, tail streaming */
export class TigerLeap {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture) {
    this.ready = (async () => {
      const S = new Sculpt();
      // body along -x (it leaps toward -x): chest, belly, haunches; a thick neck and a broad head
      S.add(ellipsoid([0, 0.0, 0], [0.55, 0.21, 0.2]), 0, 0.06);
      S.add(ellipsoid([-0.4, 0.04, 0], [0.26, 0.24, 0.21]), 0, 0.08);
      S.add(ellipsoid([0.38, 0.03, 0], [0.26, 0.23, 0.2]), 0, 0.08);
      S.add(ellipsoid([-0.68, 0.1, 0], [0.16, 0.16, 0.16]), 0, 0.08);
      S.add(ellipsoid([-0.86, 0.14, 0], [0.14, 0.13, 0.15]), 0, 0.06);
      S.add(ellipsoid([-0.98, 0.1, 0], [0.08, 0.07, 0.09]), 0, 0.05);
      for (const s of [-1, 1]) {
        S.add(ellipsoid([-0.82, 0.27, s * 0.09], [0.035, 0.045, 0.03]), 0, 0.03);
        // forelegs reaching forward, paws spread
        S.add(chain([[-0.5, -0.06, s * 0.11], [-0.72, -0.16, s * 0.12], [-0.95, -0.2, s * 0.12]], [0.085, 0.065, 0.05], 0.03), 0, 0.05);
        S.add(ellipsoid([-1.0, -0.2, s * 0.12], [0.07, 0.04, 0.055]), 0, 0.03);
        // hind legs pushing off
        S.add(chain([[0.42, -0.06, s * 0.12], [0.66, -0.2, s * 0.13], [0.9, -0.26, s * 0.12]], [0.12, 0.075, 0.05], 0.03), 0, 0.05);
        S.add(ellipsoid([0.96, -0.27, s * 0.12], [0.07, 0.035, 0.05]), 0, 0.03);
      }
      // the tail, curving up behind
      S.add(chain([[0.6, 0.08, 0], [0.95, 0.12, 0], [1.3, 0.24, 0], [1.6, 0.42, 0]], [0.05, 0.04, 0.035, 0.03], 0.02), 0, 0.04);
      S.noise((x, y, z) => 0.004 * (vnoise3(x * 20, y * 20, z * 20) - 0.5), 0.004);
      S.bounds([-1.15, -0.4, -0.3], [1.7, 0.5, 0.3]);
      const g = meshSculpt(S, 0.018, 1, { aoScale: 0.04 }).geometry;
      const mesh = new THREE.Mesh(g, tigerMaterial(env, 1, 'smoothstep(-0.05, -0.16, vObj.y) * 0.85'));
      mesh.castShadow = true;
      this.group.add(mesh);
      applyStudioEnv(this.group, env, 0.3);
    })();
  }
}

// ---------------------------------------------------------------- the clearing
export class Jungle {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  /** the face in the grass (v2-tiger.ts; the old placeholder TigerHead stays below for reference) */
  readonly tigerHead: TigerFace;
  readonly tiger: TigerLeap;
  readonly dust: Dust;
  readonly motes: Dust;
  private dome: THREE.Mesh | null = null;
  private grass: { mesh: THREE.InstancedMesh; u: { uT: { value: number }; uWind: { value: number }; uPart: { value: number }; uDim: { value: number } } }[] = [];
  private leaves: THREE.InstancedMesh;
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>) {
    // the ground: dark soil with dry leaf litter (a procedural shader)
    const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, envMap: env, envMapIntensity: 0.1 });
    gm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vW;\n' + TIGER_GLSL)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float n = tvn(vec3(vW.xz*3.0, 0.0)) * 0.6 + tvn(vec3(vW.xz*11.0, 1.0)) * 0.4;
           vec3 soil = mix(vec3(0.05, 0.035, 0.02), vec3(0.12, 0.08, 0.04), n);
           // leaf litter: blotches of dry brown and a few green
           float lf = smoothstep(0.6, 0.75, tvn(vec3(vW.xz*13.0, 4.0))) * smoothstep(0.3, 0.7, tvn(vec3(vW.xz*2.5, 7.0)));
           soil = mix(soil, mix(vec3(0.14, 0.08, 0.03), vec3(0.05, 0.1, 0.03), step(0.7, tvn(vec3(vW.xz*2.0, 9.0)))), lf*0.6);
           soil *= 0.8;
           diffuseColor.rgb = soil;`,
        );
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), gm);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.group.add(ground);
    // the backdrop: a deep green gradient dome (far), lit by nothing (the canopy's shade)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(18, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {},
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: JUNGLE_DUSK.on
          ? /* glsl */ `varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = d.y; vec3 c = mix(${gv(JUNGLE_DUSK.sky.low)}, ${gv(JUNGLE_DUSK.sky.high)}, smoothstep(0.0, 0.7, h)); c += ${gv(JUNGLE_DUSK.sky.glow)} * exp(-pow((h - ${JUNGLE_DUSK.sky.glowAt.toFixed(3)})/${JUNGLE_DUSK.sky.glowWide.toFixed(3)}, 2.0)) * smoothstep(-0.3, 0.6, -d.z); gl_FragColor = vec4(c, 1.0); }`
          : /* glsl */ `varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = d.y; vec3 c = mix(vec3(0.03, 0.07, 0.03), vec3(0.006, 0.016, 0.01), smoothstep(0.0, 0.6, h)); c += vec3(0.16, 0.2, 0.06) * exp(-pow((h - 0.15)/0.14, 2.0)) * 0.5 * smoothstep(-0.2, 0.6, -d.z); gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    this.dome = dome;
    this.group.add(dome);
    // the tall grass: a bank to the right (where the tiger hides) and a band behind
    const right = grassField(env, 7000, (i) => {
      const a = h1(i * 1.1);
      const b = h1(i * 2.3);
      let x = 1.25 + a * 2.6;
      const z = -1.8 + b * 3.4;
      // keep a thin screen of blades in front of the tiger's face (it peers through a gap)
      const dx = x - JUNGLE.EYES.x;
      const dz = z - JUNGLE.EYES.z;
      if (dx > -0.62 && dx < 0.12 && Math.abs(dz) < 0.42) x += 0.75;
      return [x, z, 0.75 + 0.55 * h1(i * 4.1) * Math.min(1, (x - 1.0) / 0.8)];
    });
    const back = grassField(env, 6000, (i) => {
      const a = h1(i * 5.9 + 3);
      const b = h1(i * 7.1 + 1);
      return [-4 + a * 8, -3.6 + b * 1.6, 0.7 + 0.6 * h1(i * 9.3)];
    });
    const front = grassField(env, 900, (i) => {
      const a = h1(i * 3.9 + 7);
      const b = h1(i * 6.1 + 2);
      return [-3 + a * 6, 1.6 + b * 1.2, 0.18 + 0.25 * h1(i * 2.7)];
    });
    this.grass.push(right, back, front);
    this.group.add(right.mesh, back.mesh, front.mesh);
    // big tropical leaves far behind (soft silhouettes in the bokeh)
    const leafG = new THREE.PlaneGeometry(1, 1.6, 1, 4);
    leafG.translate(0, 0.8, 0);
    const leafM = new THREE.MeshStandardMaterial({ color: 0x24582a, roughness: 0.55, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.3, emissive: new THREE.Color(0x0c2a10), emissiveIntensity: 1 });
    leafM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLU = uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vLU;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat lx = (vLU.x - 0.5) * 2.0; float ly = vLU.y; float w = sin(ly*3.1416) * (0.9 - 0.3*ly); if (abs(lx) > w) discard;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.7 + 0.5*smoothstep(0.0, 0.05, abs(lx)) ;');
      if (JUNGLE_DUSK.on) {
        const D = JUNGLE_DUSK;
        sh.fragmentShader = sh.fragmentShader
          // light through the blade beside its midrib
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.07, 0.16, 0.035) * ${D.back.toFixed(3)} * smoothstep(0.0, 0.1, abs(lx)) * (0.5 + 0.5 * ly);`)
          // the air's haze on the far leaves
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, ${gv(D.haze.color)}, ${D.haze.k.toFixed(3)} * smoothstep(${D.haze.from.toFixed(2)}, ${D.haze.to.toFixed(2)}, length(vViewPosition)));`);
      }
    };
    const nl = 40;
    this.leaves = new THREE.InstancedMesh(leafG, leafM, nl);
    const m = new THREE.Matrix4();
    for (let i = 0; i < nl; i++) {
      const x = -8 + h1(i * 1.7) * 16;
      const z = -7 - h1(i * 2.9) * 4;
      const s = 0.8 + h1(i * 3.3) * 1.4;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4 + h1(i * 4.1) * 0.8, h1(i * 5.3) * 6.28, (h1(i * 6.7) - 0.5) * 1.6));
      m.compose(V(x, h1(i * 7.9) * 1.6, z), q, V(s, s, s));
      this.leaves.setMatrixAt(i, m);
    }
    this.group.add(this.leaves);
    // warm floating motes in the sun shaft, green-gold bokeh behind
    this.dust = new Dust(lens, 220, V(10, 4, 4), new THREE.Color(0.55, 0.85, 0.35));
    this.dust.points.position.set(0, 2.2, -3.5);
    this.dust.mat.uniforms.uScale.value = 1.8;
    this.dust.mat.uniforms.uAmt.value = 0.55;
    this.motes = new Dust(lens, 160, V(3, 2.5, 2), new THREE.Color(1.0, 0.85, 0.55));
    this.motes.points.position.set(-0.3, 1.3, 0.2);
    this.motes.mat.uniforms.uScale.value = 0.7;
    this.motes.mat.uniforms.uAmt.value = 0.45;
    this.group.add(this.dust.points, this.motes.points);
    this.tigerHead = new TigerFace(env);
    // place the head so the point between its eyes (local 0, 0.035, 0.13) sits on EYES
    this.tigerHead.group.rotation.y = -1.3;
    this.tigerHead.group.position.copy(JUNGLE.EYES).sub(V(0, 0.035, 0.13).applyAxisAngle(V(0, 1, 0), -1.3));
    this.group.add(this.tigerHead.group);
    this.tiger = new TigerLeap(env);
    this.group.add(this.tiger.group);
    this.ready = Promise.all([this.tigerHead.ready, this.tiger.ready]).then(() => applyStudioEnv(this.group, env, 0.5));
  }
  update(t: number, o: { wind?: number; part?: number; dim?: number; dome?: boolean } = {}) {
    // the deep green dome behind everything (off for the tiger's close-up: v2.ts lays its own soft backdrop, F2_BACKDROP)
    if (this.dome) this.dome.visible = o.dome !== false;
    for (const g of this.grass) {
      g.u.uT.value = t;
      g.u.uDim.value = o.dim ?? 1;
      g.u.uWind.value = o.wind ?? 1;
      g.u.uPart.value = o.part ?? 0;
    }
    this.dust.update(t);
    this.motes.update(t);
  }
  /** pose the leaping tiger at u (0 = in the grass, 1 = past the lens) */
  leap(u: number) {
    const g = this.tiger.group;
    g.visible = u > 0 && u < 1;
    const a = JUNGLE.LEAP_FROM;
    const b = JUNGLE.LEAP_TO;
    const p = a.clone().lerp(b, u);
    p.y += Math.sin(u * Math.PI) * 0.25;
    g.position.copy(p);
    const d = b.clone().sub(a);
    g.rotation.set(0, Math.atan2(d.z, -d.x), -0.25 + 0.5 * u);
    g.scale.setScalar(0.9);
  }
}

export type { V3 };
export { xform };
