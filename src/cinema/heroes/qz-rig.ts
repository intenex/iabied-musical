import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { QZ } from '../songs/quiz/palette.ts';

/**
 * STUDIO NINE's light rig and house materials (No. 09 "Could a Superintelligence
 * Do That?", builder A). Internal to heroes/qz-studio.ts, but its material
 * helpers are free for anyone building props for the set:
 *
 *   import { qzEnv, qzLacquer, qzBrass, qzChrome, qzGold, qzSatin, qzGlass, lin } from '../../../heroes/qz-rig.ts';
 *   const env = qzEnv(cin.renderer);               // the studio reflection map (warm spots, bulb rows, turquoise)
 *   new THREE.Mesh(geo, qzLacquer(QZ.turquoise, env));   // glossy 1960s lacquer (clearcoat)
 *   qzBrass(env) · qzGold(env) · qzChrome(env) · qzSatin(colour, env) · qzGlass(env)
 *
 * Every material here sets its envMap explicitly (the r186 env gotcha,
 * docs/07-cinema.md), so envMapIntensity holds. They are MeshStandard/Physical
 * materials, so the studio's real three.js spotlights light them.
 *
 * The rig itself: up to QL lamps (spots) shared by three.js SpotLights (for
 * everyone's standard materials), the studio's own shaders (floor, tinsel,
 * scrim, audience: RIG_GLSL) and volumetric haze cones (QBeam).
 */

export const lin = (hex: string | number) => new THREE.Color(hex as THREE.ColorRepresentation);

// ---------------------------------------------------------------- lamps
export const QL = 10;
const v3s = (n: number) => Array.from({ length: n }, () => new THREE.Vector3());
/** the shared uniforms every studio shader reads (posed once per sub-frame by the studio) */
export const RIG = {
  qLP: { value: v3s(QL) },
  qLD: { value: v3s(QL).map((v) => v.set(0, -1, 0)) },
  qLC: { value: v3s(QL) },
  /** x cos(outer), y cos(inner), z unused */
  qLK: { value: v3s(QL).map((v) => v.set(Math.cos(0.5), Math.cos(0.3), 0)) },
  qAmb: { value: new THREE.Vector3(0.002, 0.0022, 0.0028) },
  qFogC: { value: new THREE.Vector3(0.006, 0.005, 0.004) },
  qFogD: { value: 0.02 },
  qTime: { value: 0 },
  /** the deck's height this frame (the set can rise) */
  qDeckY: { value: 0 },
};

export interface QLamp {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  color: THREE.Color;
  /** HDR intensity (irradiance at the lit point, before cosine) */
  power: number;
  outer: number;
  inner: number;
}

export function setRig(lamps: QLamp[]) {
  for (let i = 0; i < QL; i++) {
    const L = lamps[i];
    if (!L || L.power <= 0) {
      RIG.qLC.value[i].set(0, 0, 0);
      continue;
    }
    RIG.qLP.value[i].copy(L.pos);
    RIG.qLD.value[i].copy(L.target).sub(L.pos).normalize();
    RIG.qLC.value[i].set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.power);
    RIG.qLK.value[i].set(Math.cos(L.outer), Math.cos(L.inner), 0);
  }
}

/** lighting helpers for the studio's own shaders (irradiance from the rig's spots; divide albedo by PI like three.js) */
export const RIG_GLSL = /* glsl */ `
  #define QL ${QL}
  uniform vec3 qLP[QL]; uniform vec3 qLD[QL]; uniform vec3 qLC[QL]; uniform vec3 qLK[QL];
  uniform vec3 qAmb, qFogC; uniform float qFogD, qTime, qDeckY;
  vec3 qLampE(int i, vec3 p, out vec3 L){
    vec3 d = qLP[i] - p; float r = length(d); L = d / max(r, 1e-4);
    float c = dot(-L, qLD[i]);
    return qLC[i] * smoothstep(qLK[i].x, qLK[i].y, c);
  }
  // diffuse irradiance + a sharp spec lobe (bulb glints) and a broad sheen
  void qShade(vec3 p, vec3 n, vec3 v, float shin, out vec3 dif, out vec3 spec){
    dif = qAmb; spec = vec3(0.0);
    for(int i = 0; i < QL; i++){
      if(qLC[i].x + qLC[i].y + qLC[i].z <= 0.0) continue;
      vec3 L; vec3 E = qLampE(i, p, L);
      float nl = max(dot(n, L), 0.0);
      dif += E * nl;
      vec3 h = normalize(L + v);
      spec += E * pow(max(dot(n, h), 0.0), shin) * (shin + 8.0) * 0.0125 * nl;
    }
  }
  vec3 qFog(vec3 col, vec3 w){
    float d = length(cameraPosition - w);
    return mix(col, qFogC, 1.0 - exp(-d * qFogD));
  }
`;

// ---------------------------------------------------------------- the studio reflection map
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** STUDIO NINE as a reflection map (PMREM): a dark studio, warm spot hot-spots overhead and front, strings of
 *  bulbs, a turquoise glow from the set, a tangerine stripe. Cached per renderer. */
export function qzEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hit = envCache.get(renderer);
  if (hit) return hit;
  const scene = new THREE.Scene();
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec3 vP; void main(){ float h = normalize(vP).y;
          vec3 c = mix(vec3(0.004, 0.0035, 0.003), vec3(0.016, 0.012, 0.009), smoothstep(-0.5, 0.9, h));
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    ),
  );
  const add = (w: number, h: number, col: THREE.Color, k: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  const warm = lin(QZ.bulb);
  // the big spots: hot discs overhead-front
  for (const [x, y, z] of [
    [-9, 14, 12],
    [9, 14, 12],
    [0, 18, 6],
    [-14, 10, -2],
    [14, 10, -2],
  ] as [number, number, number][])
    add(2.2, 2.2, warm, 14, [x, y, z]);
  // bulb strings: rows of tiny bright squares (behind and to the sides: the set's marquee)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: warm.clone().multiplyScalar(30) }));
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 40; i++) {
      const a = -1.2 + (i / 39) * 2.4;
      const b = bulb.clone();
      b.position.set(Math.sin(a) * 22, 2 + row * 3.2, -Math.cos(a) * 22);
      scene.add(b);
    }
  // the set: turquoise lacquer glow behind, a tangerine stripe, a cream bounce from the floor front
  add(30, 7, lin(QZ.turquoise), 0.5, [0, 3, -24]);
  add(26, 1.4, lin(QZ.tangerine), 0.8, [0, 7.5, -23]);
  add(20, 4, lin(QZ.cream), 0.15, [0, -10, 14]);
  add(6, 14, lin(QZ.gold), 0.4, [-24, 2, 4]);
  add(6, 14, lin(QZ.gold), 0.4, [24, 2, 4]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  envCache.set(renderer, tex);
  return tex;
}

// ---------------------------------------------------------------- house materials
export interface QMat {
  roughness?: number;
  env?: number;
  clearcoat?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
}
/** glossy 1960s lacquer (turquoise, tangerine, cream, black): clearcoat over a satin base */
export function qzLacquer(color: THREE.ColorRepresentation, env: THREE.Texture, o: QMat = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.roughness ?? 0.38,
    metalness: 0,
    clearcoat: o.clearcoat ?? 1,
    clearcoatRoughness: 0.06,
    envMap: env,
    envMapIntensity: o.env ?? 0.55,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}
/** polished brass (the plaques' metal; trims) */
export function qzBrass(env: THREE.Texture, o: QMat = {}) {
  return new THREE.MeshStandardMaterial({ color: lin(QZ.brass).multiplyScalar(1.15), metalness: 1, roughness: o.roughness ?? 0.28, envMap: env, envMapIntensity: o.env ?? 1.4, side: o.side ?? THREE.FrontSide });
}
/** showbiz gold leaf (frames, starburst, mouldings): brighter and warmer than brass */
export function qzGold(env: THREE.Texture, o: QMat = {}) {
  return new THREE.MeshStandardMaterial({ color: lin('#F1C35A'), metalness: 1, roughness: o.roughness ?? 0.22, envMap: env, envMapIntensity: o.env ?? 1.6, side: o.side ?? THREE.FrontSide });
}
export function qzChrome(env: THREE.Texture, o: QMat = {}) {
  return new THREE.MeshStandardMaterial({ color: lin('#EEF0F4'), metalness: 1, roughness: o.roughness ?? 0.08, envMap: env, envMapIntensity: o.env ?? 1.4, side: o.side ?? THREE.FrontSide });
}
/** satin paint / card / felt */
export function qzSatin(color: THREE.ColorRepresentation, env: THREE.Texture, o: QMat = {}) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: o.roughness ?? 0.7,
    metalness: 0,
    envMap: env,
    envMapIntensity: o.env ?? 0.25,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

/**
 * Showroom glass (bell jars, lenses, cases) WITHOUT a transmission pass: a
 * fresnel reflection of the studio and bright vertical highlight streaks,
 * additively blended over whatever is behind. Cheap, crisp, reads as glass
 * as long as something lit sits behind it.
 */
export function qzGlass(env: THREE.Texture, o: { tint?: THREE.ColorRepresentation; strength?: number } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...RIG, uEnv: { value: env }, uTint: { value: new THREE.Color(o.tint ?? '#FFF6E8') }, uK: { value: o.strength ?? 1 } },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform samplerCube uEnvC; uniform sampler2D uEnv; uniform vec3 uTint; uniform float uK;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${RIG_GLSL}
      void main(){
        vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vW);
        float nv = clamp(dot(N, V), 0.0, 1.0);
        float F = 0.04 + 0.96 * pow(max(1.0 - nv, 0.0), 5.0);
        vec3 dif, spec; qShade(vW, N, V, 900.0, dif, spec);
        // the studio's warm spots in the curve of the glass (a soft env term) + rim
        vec3 R = reflect(-V, N);
        float up = smoothstep(-0.2, 0.9, R.y);
        vec3 envc = vec3(1.0, 0.82, 0.6) * (0.02 + 0.25 * pow(max(R.y, 0.0), 6.0)) + vec3(0.25, 0.7, 0.68) * 0.015 * (1.0 - up);
        vec3 col = (envc * F * 3.0 + spec * 0.6) * uTint * uK;
        col += uTint * pow(max(1.0 - nv, 0.0), 3.0) * 0.012 * uK;
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  return m;
}

// ---------------------------------------------------------------- volumetric haze cones
const BEAM_FRAG = /* glsl */ `
  uniform vec3 uApex, uDir, uCol; uniform float uCos, uLen, uDens, uFloorY, uWallZ;
  varying vec3 vW;
  ${NOISE}
  ${RIG_GLSL}
  void main(){
    vec3 ro = cameraPosition; vec3 rd = normalize(vW - ro);
    vec3 co = ro - uApex; float cc = uCos*uCos;
    float dv = dot(rd, uDir), cv = dot(co, uDir);
    float A = dv*dv - cc, B = 2.0*(dv*cv - dot(rd, co)*cc), Cq = cv*cv - dot(co, co)*cc;
    float disc = B*B - 4.0*A*Cq;
    if(disc <= 0.0) discard;
    float sq = sqrt(disc);
    float ta = (-B - sq)/(2.0*A), tb = (-B + sq)/(2.0*A);
    if(ta > tb){ float tt = ta; ta = tb; tb = tt; }
    bool inA = dot(co + rd*ta, uDir) > 0.0, inB = dot(co + rd*tb, uDir) > 0.0;
    bool inside0 = cv > 0.0 && cv*cv > dot(co, co)*cc;
    float t0 = 0.0, t1 = -1.0;
    if(inside0){ t0 = 0.0; t1 = (inA && ta > 0.0) ? ta : ((inB && tb > 0.0) ? tb : 200.0); }
    else if(inA && inB){ t0 = ta; t1 = tb; }
    else if(inA){ t0 = ta; t1 = 200.0; }
    else if(inB){ t0 = tb; t1 = 200.0; }
    t0 = max(t0, 0.0);
    float tcap = (dv != 0.0) ? (uLen - cv) / dv : 1e4;
    if(dv > 0.0) t1 = min(t1, tcap); else t0 = max(t0, tcap);
    // clip at the floor under the beam and at the back wall
    if(rd.y < 0.0) t1 = min(t1, (uFloorY - ro.y) / rd.y);
    if(rd.z < 0.0) t1 = min(t1, (uWallZ - ro.z) / rd.z);
    // and at the scene's depth (the beam stops at whatever it hits)
    if(t1 <= t0) discard;
    const int NS = 8;
    float dt = (t1 - t0) / float(NS);
    float jit = hash13(vec3(gl_FragCoord.xy, qTime * 61.0));
    float acc = 0.0;
    float tanA = sqrt(1.0 - cc) / uCos;
    for(int i = 0; i < NS; i++){
      float s = t0 + (float(i) + jit) * dt;
      vec3 q = ro + rd*s;
      vec3 rel = q - uApex;
      float h = dot(rel, uDir);
      if(h <= 0.0) continue;
      float r = length(rel - uDir*h) / (h * tanA);
      float fall = (1.0 - smoothstep(0.6, 1.0, r)) * (0.7 + 0.3 * (1.0 - r * r));
      float att = 1.0 / (1.0 + h*h*0.012);
      float n = vnoise(q * vec3(0.5, 0.3, 0.5) + vec3(qTime*0.05, -qTime*0.09, qTime*0.03));
      float dens = 0.3 + 1.2 * smoothstep(0.3, 0.8, n);
      acc += fall * att * dens * dt;
    }
    float cth = dot(-rd, uDir);
    float g = 0.45;
    float hg = (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*cth, 1.5) * 0.3;
    gl_FragColor = vec4(uCol * acc * uDens * hg, 1.0);
  }`;

export class QBeam {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly len = 24, readonly angle = 0.3) {
    const r = Math.tan(angle) * len * 1.05;
    const g = new THREE.ConeGeometry(r, len, 40, 1, true);
    g.translate(0, -len / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...RIG,
        uApex: { value: new THREE.Vector3() },
        uDir: { value: new THREE.Vector3(0, -1, 0) },
        uCol: { value: new THREE.Vector3() },
        uCos: { value: Math.cos(angle) },
        uLen: { value: len },
        uDens: { value: 0.02 },
        uFloorY: { value: 0 },
        uWallZ: { value: -7 },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  /** point the cone at L (its cone half-angle stays the constructor's) */
  pose(L: QLamp, dens: number, floorY = 0, wallZ = -7) {
    const u = this.mat.uniforms;
    const d = L.target.clone().sub(L.pos).normalize();
    u.uApex.value.copy(L.pos);
    u.uDir.value.copy(d);
    u.uCol.value.set(L.color.r, L.color.g, L.color.b).multiplyScalar(L.power);
    u.uDens.value = dens;
    u.uFloorY.value = floorY;
    u.uWallZ.value = wallZ;
    this.mesh.position.copy(L.pos);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d);
    this.mesh.visible = L.power * dens > 1e-5;
  }
}

// ---------------------------------------------------------------- marquee bulbs
/** bulb groups (each has a level, a chase amount and a flare) */
export const BULB = {
  portal: 0,
  prosc: 1,
  logoRing: 2,
  word0: 3,
  word1: 4,
  word2: 5,
  word3: 6,
  word4: 7,
  yes: 8,
  board: 9,
  tower: 10,
  burst: 11,
  scrim: 12,
  riser: 13,
  ding: 14,
  yesFrame: 15,
} as const;
export const NBG = 16;

/** a number as a GLSL float literal */
const F = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/**
 * Sweep 10 look: the marquee bulbs as real lamps (a white-hot filament you can see inside a warm glass globe, a rim of
 * glass that catches it, tired bulbs that waver slowly). `&qzbulb=0` on the studio URL shows the old frosted discs.
 * A far bulb covers a few pixels: there the filament widens to a pixel and keeps its energy, so rows never twinkle.
 */
export const BULB_LOOK = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzbulb') !== '0',
  /** the filament, in bulb radii: half-length, thickness, how far forward of the globe's centre; `heat` = x white at its core;
   *  `coil` = how deep the winding shows along it in a close-up (0 = a plain wire); `arch` = how high the wire bows (0 = straight) */
  filament: { half: 0.36, thick: 0.055, z: 0.12, heat: 14, coil: 0.3, arch: 0.26 },
  /** the glass: the frosted body's glow, its hot middle (the old look was 1.4 and 6), and the bright limb of the glass */
  glass: { body: 1.3, core: 4.6, rim: 0.5 },
  /** a tired bulb (about 1 in 30) wavers between `lo` and `hi` of its level, once every 1 / `hz` seconds (it used to blink
   *  between 0 and 0.45 eleven times a second) */
  tired: { lo: 0.2, hi: 0.5, hz: 0.3 },
  /** the skirt: the pool of warm light each bulb throws on the surface it is mounted on (found once at build by a ray
   *  from the bulb back along its normal). `reach` = the pool's radius in bulb radii; `gain` = its light at the middle;
   *  `seek` = how far behind the bulb (in radii) a surface still counts as its mount; `lift` = the least height of the
   *  lamp over the surface, in radii (higher = a wider, softer pool); `paint` = how much of the surface's own colour the
   *  pool takes (0 = plain warm light, 1 = the paint's full colour); `lo`..`hi` = the range of surface brightness the pool
   *  answers with (black lacquer still takes a sheen, cream doesn't blow out); `gain: 0` = no skirts */
  skirt: { reach: 4.5, gain: 1.6, seek: 4, lift: 1.5, paint: 0.15, lo: 0.08, hi: 0.2 },
};

/** each bulb's level from its group's uniforms and its index along its string (shared by the globe and its skirt) */
const BULB_LEVEL_GLSL = /* glsl */ `
        uniform float uLev[${NBG}]; uniform float uChs[${NBG}]; uniform float uSpd[${NBG}]; uniform float uFlr[${NBG}];
        uniform float uPhase, uKick, uTimeB;
        float bulbLevel(vec4 aB){
          int g = int(aB.x + 0.5);
          float lev = uLev[g];
          float ph = fract((aB.y - uPhase * uSpd[g]) / 3.0);
          float pat = smoothstep(0.0, 0.1, ph) * (1.0 - smoothstep(0.28, 0.4, ph));
          float b = lev * mix(1.0, 0.04 + 0.96 * pat, uChs[g]);
          // wear: every bulb burns a touch differently; a few are tired and waver; one in ~90 is dead
          float sd = fract(aB.z * 7.31);
          b *= 0.86 + 0.14 * fract(aB.z * 3.17);
          float tired = step(0.965, sd);
          ${
            BULB_LOOK.on
              ? `b *= mix(1.0, mix(${F(BULB_LOOK.tired.lo)}, ${F(BULB_LOOK.tired.hi)}, 0.5 + 0.5 * sin(uTimeB * ${F(6.2831853 * BULB_LOOK.tired.hz)} + aB.z * 91.0)), tired);`
              : `b *= 1.0 - tired * (0.55 + 0.45 * step(0.5, fract(sin(floor(uTimeB * 11.0) + aB.z * 91.0) * 43758.5)));`
          }
          b *= 1.0 - step(0.989, fract(aB.z * 13.7));
          b *= 0.96 + 0.04 * sin(fract(aB.z) * 60.0 + uTimeB * 9.0);
          return b;
        }
        float bulbFlare(vec4 aB){ return uFlr[int(aB.x + 0.5)] * (0.7 + 0.3 * fract(aB.z * 5.1)); }`;

interface BulbPt {
  p: THREE.Vector3;
  n: THREE.Vector3;
  g: number;
  i: number;
  r: number;
}

/**
 * Every marquee bulb on the set in ONE instanced mesh: a frosted glass globe
 * with a hot filament core, on a chrome socket. Brightness is computed in the
 * vertex shader from per-group uniforms (level, chase amount, chase speed,
 * flare) and each bulb's index along its string, so a chase is a pure
 * function of uPhase. Off bulbs read as clear glass with a dark filament.
 */
export class Bulbs {
  readonly pts: BulbPt[] = [];
  mesh!: THREE.InstancedMesh;
  sockets!: THREE.InstancedMesh;
  /** the pools of light on the mounting surfaces (made by `skirts()`, after everything the bulbs sit on is built) */
  skirt: THREE.InstancedMesh | null = null;
  readonly uniforms = {
    uLev: { value: new Array(NBG).fill(1) as number[] },
    uChs: { value: new Array(NBG).fill(0) as number[] },
    uSpd: { value: new Array(NBG).fill(1) as number[] },
    uFlr: { value: new Array(NBG).fill(0) as number[] },
    uPhase: { value: 0 },
    uKick: { value: 0 },
    uGain: { value: 1 },
    uTimeB: { value: 0 },
  };
  /** add a bulb at p (facing n), in group g, index i along its string, radius r (m) */
  add(p: THREE.Vector3, n: THREE.Vector3, g: number, i: number, r = 0.035) {
    this.pts.push({ p: p.clone(), n: n.clone().normalize(), g, i, r });
  }
  /** bulbs along a polyline (closed or not), spaced `gap` m apart */
  line(points: THREE.Vector3[], n: THREE.Vector3, g: number, gap: number, r = 0.035, closed = false, i0 = 0) {
    const pts = closed ? [...points, points[0]] : points;
    let acc = 0;
    let k = i0;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const L = a.distanceTo(b);
      let d = s === 0 ? 0 : gap - acc;
      while (d <= L + 1e-6) {
        this.add(a.clone().lerp(b, d / L), n, g, k++, r);
        d += gap;
      }
      acc = L - (d - gap);
    }
    return k;
  }
  build(env: THREE.Texture) {
    const n = this.pts.length;
    const geo = new THREE.SphereGeometry(1, 14, 10);
    const aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.pts.forEach((b, k) => aB.setXYZW(k, b.g, b.i, Math.sin(k * 12.9898) * 43758.5453 % 1, b.r));
    geo.setAttribute('aB', aB);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 aB;
        ${BULB_LEVEL_GLSL}
        varying float vB; varying float vFl; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vTemp; varying vec3 vRo;
        void main(){
          vB = bulbLevel(aB);
          vFl = bulbFlare(aB);
          vTemp = fract(aB.z * 2.39);
          mat4 M = modelMatrix * instanceMatrix;
          vec4 w = M * vec4(position, 1.0);
          vW = w.xyz; vL = position;
          vN = normalize(mat3(M) * normal);
          // the camera in the bulb's own space (a rotation and one scale), for the filament inside the glass
          mat3 R = mat3(M);
          vRo = (transpose(R) * (cameraPosition - M[3].xyz)) / dot(R[0], R[0]);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain;
        varying float vB; varying float vFl; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vTemp; varying vec3 vRo;
        void main(){
          vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          float nv = max(dot(N, V), 0.0);
          // tungsten: deep amber when dim, warm white when hot; each bulb's colour temperature a little different
          float b = vB + vFl;
          vec3 hot = mix(vec3(1.0, 0.80, 0.52), vec3(1.0, 0.9, 0.72), vTemp);
          vec3 warm = mix(vec3(1.0, 0.38, 0.1), hot, smoothstep(0.1, 0.9, b));
          warm = mix(warm, vec3(1.0, 0.97, 0.92), smoothstep(0.0, 1.0, vFl));
          // a filament core inside frosted glass: hottest at the centre of the disc
          float core = pow(nv, 4.0);
          ${
            BULB_LOOK.on
              ? `// the filament: a short wound wire across the globe, found by the view ray's closest pass to it
          vec3 rd = normalize(vL - vRo);
          vec3 fa = vec3(-${F(BULB_LOOK.filament.half)}, 0.0, ${F(BULB_LOOK.filament.z)});
          vec3 fu = vec3(${F(2 * BULB_LOOK.filament.half)}, 0.0, 0.0);
          vec3 w0 = fa - vRo;
          float qa = dot(fu, fu), qb = dot(fu, rd), qd = dot(fu, w0), qe = dot(rd, w0);
          float fs = clamp((qb * qe - qd) / max(qa - qb * qb, 1e-5), 0.0, 1.0);
          vec3 fp = fa + fu * fs;
          fp.y += ${F(BULB_LOOK.filament.arch)} * (1.0 - (2.0 * fs - 1.0) * (2.0 * fs - 1.0)) - ${F(0.5 * BULB_LOOK.filament.arch)};
          float fd = length(fp - (vRo + rd * dot(fp - vRo, rd)));
          // never thinner than a pixel, and the same light when it is (far rows stay steady)
          float px = length(fwidth(vL));
          float fw = max(${F(BULB_LOOK.filament.thick)}, 0.8 * px);
          float fil = exp(-fd * fd / (fw * fw)) * (${F(BULB_LOOK.filament.thick)} / fw);
          fil *= 1.0 - ${F(BULB_LOOK.filament.coil)} * (0.5 + 0.5 * cos(fs * 56.5)) * (1.0 - smoothstep(0.012, 0.05, px));
          vec3 filc = mix(warm, vec3(1.0, 0.96, 0.88), 0.75);
          float limb = pow(1.0 - nv, 3.0);
          vec3 lit = (warm * b * (${F(BULB_LOOK.glass.body)} + ${F(BULB_LOOK.glass.core)} * core + ${F(BULB_LOOK.glass.rim)} * limb) + filc * b * ${F(BULB_LOOK.filament.heat)} * fil) * uGain;`
              : `vec3 lit = warm * b * (1.4 + 6.0 * core) * uGain;`
          }
          // off: clear glass with a dark filament and a highlight
          vec3 off = vec3(0.01, 0.009, 0.008) + vec3(0.5, 0.45, 0.38) * pow(nv, 40.0) * 0.06 + vec3(0.05, 0.04, 0.035) * pow(max(1.0 - nv, 0.0), 3.0);
          gl_FragColor = vec4(off * (1.0 - smoothstep(0.0, 0.3, b)) + lit, 1.0);
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    const sgeo = new THREE.CylinderGeometry(0.85, 1.0, 0.9, 12, 1, false);
    sgeo.rotateX(Math.PI / 2);
    sgeo.translate(0, 0, -0.95);
    this.sockets = new THREE.InstancedMesh(sgeo, qzChrome(env, { roughness: 0.2, env: 1 }), n);
    this.sockets.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const z = new THREE.Vector3(0, 0, 1);
    this.pts.forEach((b, k) => {
      q.setFromUnitVectors(z, b.n);
      m4.compose(b.p, q, new THREE.Vector3(b.r, b.r, b.r));
      this.mesh.setMatrixAt(k, m4);
      this.sockets.setMatrixAt(k, m4);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.sockets.instanceMatrix.needsUpdate = true;
    return this;
  }

  /**
   * The skirts: one flat disc of additive warm light per bulb, laid on the surface that bulb is mounted on. `root` is the
   * group the bulbs live in (their points are in its space) with every mount already built: a ray from each bulb's front,
   * back along its normal, finds the surface, its tilt and its colour. A bulb with nothing behind it gets no skirt.
   * Each skirt follows its bulb's level through the same uniforms, so a chase carries its pools with it.
   */
  skirts(root: THREE.Object3D): THREE.InstancedMesh | null {
    const K = BULB_LOOK.skirt;
    if (!BULB_LOOK.on || K.gain <= 0 || !this.pts.length) return null;
    root.updateMatrixWorld(true);
    const targets: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mat = m.material as THREE.Material;
      if (Array.isArray(m.material) ? false : mat.transparent || !mat.depthWrite || mat.blending !== THREE.NormalBlending) return;
      targets.push(m);
    });
    const W = root.matrixWorld;
    const Wi = W.clone().invert();
    const scale = new THREE.Vector3().setFromMatrixColumn(W, 0).length();
    const n = this.pts.length;
    const aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const geo = new THREE.PlaneGeometry(2, 2);
    const ray = new THREE.Raycaster();
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const z = new THREE.Vector3(0, 0, 1);
    const o = new THREE.Vector3();
    const d = new THREE.Vector3();
    const hn = new THREE.Vector3();
    const hp = new THREE.Vector3();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const col = new THREE.Color();
    let made = 0;
    this.pts.forEach((b, k) => {
      aB.setXYZW(k, b.g, b.i, Math.sin(k * 12.9898) * 43758.5453 % 1, b.r);
      const rw = b.r * scale;
      d.copy(b.n).transformDirection(W);
      o.copy(b.p).applyMatrix4(W).addScaledVector(d, rw);
      ray.set(o, d.clone().negate());
      ray.near = 0;
      ray.far = rw * (1 + K.seek);
      const hit = ray.intersectObjects(targets, false)[0];
      if (!hit || !hit.face) return void this.skirtSet(k, zero, aS, 0, 0, 0, 0);
      hn.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (hn.dot(d) < 0.3) return void this.skirtSet(k, zero, aS, 0, 0, 0, 0);
      // the surface's own colour answers the light (metal answers less: its light is in its reflections)
      const ho = hit.object as THREE.Mesh;
      const hm = (Array.isArray(ho.material) ? ho.material[hit.face.materialIndex] : ho.material) as THREE.MeshStandardMaterial;
      col.setRGB(0.25, 0.25, 0.25);
      if (hm && hm.color) col.copy(hm.color);
      const metal = hm && typeof hm.metalness === 'number' ? hm.metalness : 0;
      const kd = 1 - 0.75 * metal;
      const luma = Math.max(1e-4, (0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b) * kd);
      const L = Math.min(K.hi, Math.max(K.lo, luma));
      const cr = L + K.paint * ((col.r * kd * L) / luma - L);
      const cg = L + K.paint * ((col.g * kd * L) / luma - L);
      const cb = L + K.paint * ((col.b * kd * L) / luma - L);
      // the lamp's height over the surface, in units of the skirt's radius
      const h = Math.min(3, Math.max(K.lift, hit.distance / rw - 1)) / K.reach;
      hp.copy(hit.point).addScaledVector(hn, 0.004 * scale).applyMatrix4(Wi);
      hn.transformDirection(Wi);
      q.setFromUnitVectors(z, hn);
      m4.compose(hp, q, new THREE.Vector3(b.r * K.reach, b.r * K.reach, b.r * K.reach));
      this.skirtSet(k, m4, aS, cr, cg, cb, h);
      made++;
    });
    if (!made) return null;
    geo.setAttribute('aB', aB);
    geo.setAttribute('aS', aS);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: /* glsl */ `
        attribute vec4 aB; attribute vec4 aS;
        ${BULB_LEVEL_GLSL}
        varying float vB; varying vec3 vTint; varying float vH; varying vec2 vP;
        void main(){
          vB = bulbLevel(aB) + bulbFlare(aB);
          vTint = aS.rgb; vH = aS.a; vP = position.xy;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uGain;
        varying float vB; varying vec3 vTint; varying float vH; varying vec2 vP;
        void main(){
          // a small lamp at height vH over the surface: light falls as cos / distance^2, and fades out at the disc's edge
          float rho = length(vP);
          float q = vH * vH / (rho * rho + vH * vH);
          float fall = q * sqrt(q) * (1.0 - smoothstep(0.5, 1.0, rho));
          vec3 warm = mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.84, 0.6), smoothstep(0.1, 0.9, vB));
          gl_FragColor = vec4(warm * vTint * (vB * uGain * ${F(K.gain)} * fall), 1.0);
        }`,
    });
    this.skirt = new THREE.InstancedMesh(geo, mat, n);
    this.skirt.instanceMatrix.copyArray(this.skirtM!);
    this.skirt.instanceMatrix.needsUpdate = true;
    this.skirt.frustumCulled = false;
    this.skirt.renderOrder = 1;
    this.skirtM = null;
    return this.skirt;
  }
  private skirtM: Float32Array | null = null;
  private skirtSet(k: number, m: THREE.Matrix4, aS: THREE.InstancedBufferAttribute, r: number, g: number, b: number, h: number) {
    if (!this.skirtM) this.skirtM = new Float32Array(this.pts.length * 16);
    m.toArray(this.skirtM, k * 16);
    aS.setXYZW(k, r, g, b, h);
  }
}
