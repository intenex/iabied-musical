import * as THREE from 'three';

/**
 * THE PAWNS (No. 04 "Go Hard"): the twelve hundred AI agents of the 2026
 * hacking exam, as twelve hundred glowing chess pawns. Owner: builder C
 * (gh-c). Used by v1 (C), the chorus board (B), the heist (D), training (E).
 *
 * WHAT ONE PAWN IS
 *   A turned Staunton pawn (lathe: plinth, torus, cove, tapering stem,
 *   collar, neck, ball head), 1 world unit tall at scale 1, base on y = 0.
 *   Frosted Cherenkov glass lit from WITHIN: a hot light in the head (the
 *   ray-distance glow makes it read as a bulb inside glass), a softer
 *   filament down the stem, engraved lathe rings that catch the key light,
 *   a glass rim, a glossy bone highlight. The head's light sits a little
 *   forward, so a pawn has a FRONT (it is otherwise round): its optional
 *   flashlight beam and the head's hot side show where it is looking.
 *   Under each pawn a soft pool of its own light lies on the floor.
 *
 * API (stable; additive changes only)
 *
 *   const pawns = new Pawns({ count: 1200, beams: true, pools: true });
 *   ctx.group.add(pawns.group);
 *
 *   // in update(ctx, sub), once per sub-frame: pose every pawn for sub.t
 *   pawns.pose(sub.t, (i, s) => {
 *     // s arrives reset to DEFAULTS (visible, at the origin, facing +z)
 *     const g = gridSlot(i, { cols: 40, spacing: 0.62 });
 *     s.x = g.x; s.z = g.z;
 *     turnTo(s, i, sub.t, { t0: T.not, target: PIPE });   // all turn as one
 *     study(s, i, sub.t, { t0: T.studied, target: PIPE }); // lean in
 *   });
 *   // pose(t, fn, n) poses only the first n pawns (the rest are hidden).
 *   // Return false from fn (or set s.visible = false) to hide pawn i.
 *
 *   pawns.look.*   global look, set any time (defaults in LOOK_DEFAULTS):
 *     brightness   overall inner light (1)
 *     core / body / rim   THREE.Color (HDR) of the head light, the glass, the rim
 *     key          THREE.Vector3 key-light direction (towards the light)
 *     keyColor     THREE.Color of the key's highlight on the glass and rings
 *     rings        engraving strength 0..1 (fades itself when too small to resolve)
 *     beamLength / beamWidth / beamAmt / beamPitch   the flashlight beams
 *     poolAmt / poolSize   the floor light under each pawn
 *     floorY       the floor height the pools sit on (default: each pawn's own y)
 *
 * PawnState fields (all optional to touch; DEFAULTS in parentheses)
 *   x, y, z      base position in the group's space (0, 0, 0)
 *   yaw          facing, radians about +y, 0 = +z (0)
 *   scale        size; 1 = one unit tall (1)
 *   visible      (true)
 *   hop          lift off the floor, world units, for gaits (0)
 *   tilt         forward tip about the base during a hop, radians (0)
 *   lean         0..1 bend toward the facing, head first: "study" (0)
 *   sit          0..1 give-up slump: head sinks, body slouches back (0)
 *   topple       0..1 tipped over onto its side (a resigned chess piece) (0)
 *   toppleYaw    which way it falls, radians relative to its facing (PI = backwards)
 *   glow         inner light 0..~3: 0 = dead grey glass, 1 = alive, 2+ = hot (1)
 *   hot          0..1 colour toward white-hot (0)
 *   stream       0..1 dissolve into a streak of light (rings fade, light up) (0)
 *   stretch      length factor along (sx, sy, sz) for streams, 1 = none (1)
 *   sx, sy, sz   stretch direction, world (0, 0, 1)
 *   thin         width factor across the stretch (1)
 *   beam         0..1 flashlight beam from the head along the facing (0)
 *   beamPitch    beam tilt below horizontal, radians (look.beamPitch)
 *   ux, uy, uz   "up" (surface normal) for pawns standing on curved ground (0, 1, 0)
 *   fx, fy, fz   facing hint used when up is not +y (projected onto the surface)
 *
 * MOTIONS (pure functions of time; each writes into a PawnState; compose them)
 *   gridSlot(i, o)              slot i of a rows-and-columns formation -> {x, z, row, col}
 *   discSlot(i, n, o)           slot i of a tight disc (sunflower packing) -> {x, z}
 *   hopGait(s, i, t, o)         a piece being moved: lift, glide, set down, on a beat
 *   fileIn(s, i, t, o)          enter through a door in rows and march to a slot
 *   gather(s, i, t, o)          converge from one point to another (a cluster), staggered
 *   turnTo(s, i, t, o)          swing to face a target, as one (stagger 0) or as a wave
 *   study(s, i, t, o)           lean toward a target and hold, with a slow attentive bob
 *   squeeze(s, i, t, o)         approach a slit, stretch into light through it, fan out
 *   along(s, curve, u, o)       stand on any curve at u, facing along it (swarms, routes)
 *   swarm(s, i, t, o)           many pawns streaming along a set of routes over a map
 *   giveUp(s, t, o)             bump a wall, recoil, slump, the light gutters out
 *   pawnSeed(i, k)              a stable 0..1 random per pawn
 *
 * Performance: one lathe (~2.6k triangles) x count, posed on the CPU once
 * per sub-frame (matrix + two vec4 attributes per pawn; ~1 ms for 1200).
 * Beams and pools are additive instanced quads/cones, hidden (zero matrix)
 * when off. Everything is a pure function of the time passed to pose().
 */

// ---------------------------------------------------------------- state

export interface PawnState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  visible: boolean;
  hop: number;
  tilt: number;
  lean: number;
  sit: number;
  topple: number;
  toppleYaw: number;
  glow: number;
  hot: number;
  stream: number;
  stretch: number;
  sx: number;
  sy: number;
  sz: number;
  thin: number;
  beam: number;
  beamPitch: number;
  ux: number;
  uy: number;
  uz: number;
  fx: number;
  fy: number;
  fz: number;
}

export const DEFAULTS: Readonly<PawnState> = Object.freeze({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  scale: 1,
  visible: true,
  hop: 0,
  tilt: 0,
  lean: 0,
  sit: 0,
  topple: 0,
  toppleYaw: Math.PI,
  glow: 1,
  hot: 0,
  stream: 0,
  stretch: 1,
  sx: 0,
  sy: 0,
  sz: 1,
  thin: 1,
  beam: 0,
  beamPitch: NaN,
  ux: 0,
  uy: 1,
  uz: 0,
  fx: 0,
  fy: 0,
  fz: 0,
});

export const LOOK_DEFAULTS = () => ({
  brightness: 1,
  core: new THREE.Color(0.2, 0.45, 1.0).multiplyScalar(1.3),
  body: new THREE.Color(0.003, 0.012, 0.06),
  rim: new THREE.Color(0.25, 0.5, 1.0).multiplyScalar(0.9),
  key: new THREE.Vector3(-0.45, 0.85, 0.3).normalize(),
  keyColor: new THREE.Color(1.0, 0.96, 0.88),
  rings: 1,
  beamLength: 4.5,
  beamWidth: 0.7,
  beamAmt: 0.22,
  beamPitch: 0.16,
  poolAmt: 0.12,
  poolSize: 0.95,
  floorY: NaN,
});
export type PawnLook = ReturnType<typeof LOOK_DEFAULTS>;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutBack = (x: number, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** a stable 0..1 random number for pawn i (k picks an independent stream) */
export const pawnSeed = (i: number, k = 0) => hash(i * 7.31 + k * 13.17 + 0.5);
const wrapPi = (a: number) => {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
};

// ---------------------------------------------------------------- geometry

/** the Staunton pawn profile (radius, height), height 1, base at 0 */
const PROFILE: [number, number][] = [
  [0.0, 0.0],
  [0.36, 0.0],
  [0.4, 0.006],
  [0.418, 0.022],
  [0.421, 0.042],
  [0.412, 0.062],
  [0.39, 0.077],
  [0.362, 0.086],
  [0.352, 0.097],
  [0.36, 0.114],
  [0.356, 0.132],
  [0.338, 0.147],
  [0.305, 0.157],
  [0.268, 0.168],
  [0.236, 0.188],
  [0.208, 0.222],
  [0.184, 0.27],
  [0.163, 0.34],
  [0.145, 0.42],
  [0.131, 0.5],
  [0.121, 0.56],
  [0.13, 0.582],
  [0.165, 0.594],
  [0.198, 0.607],
  [0.212, 0.622],
  [0.208, 0.638],
  [0.18, 0.65],
  [0.13, 0.658],
  [0.1, 0.668],
];
const HEAD_C = 0.826;
const HEAD_R = 0.164;

function pawnGeometry(radial = 36) {
  const pts = PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  // the ball head: from where the neck meets the sphere to the pole
  const th0 = Math.asin(0.1 / HEAD_R);
  const N = 16;
  for (let k = 0; k <= N; k++) {
    const th = lerp(th0, Math.PI, k / N);
    pts.push(new THREE.Vector2(Math.max(0, HEAD_R * Math.sin(th)), HEAD_C - HEAD_R * Math.cos(th)));
  }
  const g = new THREE.LatheGeometry(pts, radial);
  g.deleteAttribute('uv');
  return g;
}

function beamGeometry() {
  // a cone from the origin (narrow) along +z to z = 1 (radius 1), open
  const g = new THREE.CylinderGeometry(1, 0.035, 1, 20, 6, true);
  g.translate(0, 0.5, 0);
  g.rotateX(Math.PI / 2);
  g.deleteAttribute('uv');
  return g;
}

function poolGeometry() {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
}

// ---------------------------------------------------------------- shaders

const PAWN_VERT = /* glsl */ `
attribute vec4 aA; // glow, sit, lean, stream
attribute vec4 aB; // hot, seed, ringFade, alive
varying vec3 vWP; varying vec3 vWN; varying vec3 vLP; varying vec3 vLC; varying float vOY;
varying vec4 vA; varying vec4 vB;
void main(){
  vec3 p = position; vec3 nrm = normal;
  vOY = p.y;
  float h = clamp(p.y, 0.0, 1.0);
  // sit (give up): the head sinks into the shoulders, the body slouches back
  float S = aA.y;
  float hs = smoothstep(0.1, 1.0, h);
  p.y -= S * 0.3 * hs * (p.y - 0.1);
  p.xz *= 1.0 + S * 0.1 * sin(3.14159 * hs);
  p.z -= S * 0.13 * hs * hs;
  // lean (study): bend toward the facing, head first
  float L = aA.z;
  p.z += L * 0.3 * h * h;
  p.y -= L * 0.07 * h * h;
  // tip the normal with the bend (d z / d y of the deformation)
  float slope = 0.6 * L * h - 0.26 * S * hs;
  float ca = 1.0 / sqrt(1.0 + slope * slope), sa = slope * ca;
  nrm = vec3(nrm.x, nrm.y * ca - nrm.z * sa, nrm.y * sa + nrm.z * ca);
  mat4 M = modelMatrix * instanceMatrix;
  vec4 w = M * vec4(p, 1.0);
  vWN = normalize(transpose(inverse(mat3(M))) * nrm);
  vWP = w.xyz;
  vLP = p;
  vLC = (inverse(M) * vec4(cameraPosition, 1.0)).xyz;
  vA = aA; vB = aB;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PAWN_FRAG = /* glsl */ `
uniform vec3 uCore, uBody, uRim, uKey, uKeyCol;
uniform float uBright, uRings;
varying vec3 vWP; varying vec3 vWN; varying vec3 vLP; varying vec3 vLC; varying float vOY;
varying vec4 vA; varying vec4 vB;
void main(){
  float glow = vA.x, stream = vA.w, hot = vB.x, ringFade = vB.z;
  vec3 n = normalize(vWN);
  if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vWP);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  // the light inside: a bulb in the head (a touch forward: the pawn's front) and a filament down the stem
  vec3 dir = normalize(vLP - vLC);
  vec3 C = vec3(0.0, ${HEAD_C.toFixed(3)} - 0.3 * vA.y * 0.7, 0.03 + 0.25 * vA.z * 0.5);
  vec3 wv = C - vLP; float tca = max(dot(wv, dir), 0.0);
  float d2 = max(dot(wv, wv) - tca * tca, 0.0);
  float bulb = exp(-d2 / 0.003) * 1.5 + exp(-d2 / 0.015) * 0.35;
  vec2 dd = normalize(dir.xz + vec2(1e-5));
  float cr = abs(vLP.x * dd.y - vLP.z * dd.x);
  float fil = exp(-cr * cr / 0.0035) * smoothstep(0.08, 0.3, vLP.y) * (1.0 - smoothstep(0.55, 0.75, vLP.y));
  // engraved lathe rings (they fade to their average tone when too fine to resolve)
  float f = vOY * 46.0;
  float fw = fwidth(f);
  float x = abs(fract(f) - 0.5);
  float key = clamp(dot(n, uKey), 0.0, 1.0);
  float wdt = mix(0.08, 0.22, key);
  float ring = (1.0 - smoothstep(wdt * 0.5 - fw, wdt * 0.5 + fw, x));
  float resolve = (1.0 - smoothstep(0.35, 0.8, fw)) * uRings * ringFade * (1.0 - stream);
  ring = mix(wdt, ring, resolve);
  // glass body + inner light
  vec3 core = mix(uCore, vec3(dot(uCore, vec3(0.33))) * vec3(1.0, 0.98, 0.95) * 1.3, hot);
  vec3 body = mix(uBody, uBody * 2.2 + vec3(0.2), hot);
  float inner = bulb + 0.45 * fil;
  vec3 col = body * (0.3 + 0.7 * ndv * ndv) * glow + core * inner * glow;
  // grooves hold back a little of the light; the ring edges catch the key
  col *= 1.0 - 0.35 * ring * resolve;
  col += uKeyCol * ring * resolve * (0.01 + 0.15 * key * key) * (0.4 + 0.6 * clamp(glow, 0.0, 1.0));
  // dead glass: dim grey, lit only by the room
  float alive = clamp(glow, 0.0, 1.0);
  col += (1.0 - alive) * vec3(0.05, 0.055, 0.06) * (0.25 + 0.9 * key);
  // glass rim and a glossy highlight
  float fres = pow(max(1.0 - ndv, 0.0), 2.5);
  col += uRim * fres * (0.25 + 0.75 * alive);
  vec3 hv = normalize(uKey + v);
  col += uKeyCol * pow(clamp(dot(n, hv), 0.0, 1.0), 90.0) * 0.7;
  // a streak of light: rings gone, all core
  col = mix(col, core * (0.45 + 0.45 * ndv) * glow, stream);
  gl_FragColor = vec4(col * uBright, 1.0);
}`;

const BEAM_VERT = /* glsl */ `
attribute float aBeam;
varying float vZ; varying float vI; varying vec3 vN; varying vec3 vW;
void main(){
  vZ = position.z; vI = aBeam;
  mat4 M = modelMatrix * instanceMatrix;
  vec4 w = M * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(M) * vec3(position.x, position.y, 0.0));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BEAM_FRAG = /* glsl */ `
uniform vec3 uCol; uniform float uAmt;
varying float vZ; varying float vI; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 v = normalize(cameraPosition - vW);
  float side = abs(dot(normalize(vN), v));
  float a = pow(max(1.0 - vZ, 0.0), 1.6) * smoothstep(0.0, 0.08, vZ) * pow(side, 1.3);
  gl_FragColor = vec4(uCol * a * vI * uAmt, 1.0);
}`;

const POOL_VERT = /* glsl */ `
attribute float aPool;
varying vec2 vUv; varying float vI;
void main(){
  vUv = position.xz * 2.0; vI = aPool;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const POOL_FRAG = /* glsl */ `
uniform vec3 uCol; uniform float uAmt;
varying vec2 vUv; varying float vI;
void main(){
  float r2 = dot(vUv, vUv);
  float a = exp(-r2 * 5.0) * (1.0 - smoothstep(0.6, 1.0, r2));
  gl_FragColor = vec4(uCol * a * vI * uAmt, 1.0);
}`;

// ---------------------------------------------------------------- the hero

export interface PawnsOpts {
  /** how many pawns (1200: the agents of the exam) */
  count?: number;
  /** flashlight beams (one cone per pawn, hidden while s.beam = 0) */
  beams?: boolean;
  /** floor light pools under each pawn */
  pools?: boolean;
  /** lathe segments around (36); fewer for far-only uses */
  radial?: number;
}

const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _up = new THREE.Vector3();
const _fw = new THREE.Vector3();
const _rt = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();
const _t1 = new THREE.Matrix4();
const _t2 = new THREE.Matrix4();
const _t3 = new THREE.Matrix4();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Pawns {
  readonly group = new THREE.Group();
  readonly count: number;
  readonly mesh: THREE.InstancedMesh;
  readonly beams?: THREE.InstancedMesh;
  readonly pools?: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  readonly look: PawnLook = LOOK_DEFAULTS();
  /** the last posed state of every pawn (read it to attach HUD or effects) */
  readonly states: PawnState[];
  private aA: THREE.InstancedBufferAttribute;
  private aB: THREE.InstancedBufferAttribute;
  private aBeam?: THREE.InstancedBufferAttribute;
  private aPool?: THREE.InstancedBufferAttribute;
  private beamMat?: THREE.ShaderMaterial;
  private poolMat?: THREE.ShaderMaterial;
  private scratch: PawnState = { ...DEFAULTS };

  constructor(o: PawnsOpts = {}) {
    const n = (this.count = o.count ?? 1200);
    this.states = Array.from({ length: n }, () => ({ ...DEFAULTS, visible: false }));
    const geo = pawnGeometry(o.radial ?? 36);
    this.aA = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.aA.setUsage(THREE.DynamicDrawUsage);
    this.aB.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aA', this.aA);
    geo.setAttribute('aB', this.aB);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uCore: { value: this.look.core },
        uBody: { value: this.look.body },
        uRim: { value: this.look.rim },
        uKey: { value: this.look.key },
        uKeyCol: { value: this.look.keyColor },
        uBright: { value: 1 },
        uRings: { value: 1 },
      },
      vertexShader: PAWN_VERT,
      fragmentShader: PAWN_FRAG,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    if (o.beams !== false) {
      const bg = beamGeometry();
      this.aBeam = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      this.aBeam.setUsage(THREE.DynamicDrawUsage);
      bg.setAttribute('aBeam', this.aBeam);
      this.beamMat = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(0.35, 0.6, 1.0) }, uAmt: { value: this.look.beamAmt } },
        vertexShader: BEAM_VERT,
        fragmentShader: BEAM_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.beams = new THREE.InstancedMesh(bg, this.beamMat, n);
      this.beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.beams.frustumCulled = false;
      this.beams.renderOrder = 5;
      this.group.add(this.beams);
    }
    if (o.pools !== false) {
      const pg = poolGeometry();
      this.aPool = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      this.aPool.setUsage(THREE.DynamicDrawUsage);
      pg.setAttribute('aPool', this.aPool);
      this.poolMat = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(0.3, 0.55, 1.0) }, uAmt: { value: this.look.poolAmt } },
        vertexShader: POOL_VERT,
        fragmentShader: POOL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.pools = new THREE.InstancedMesh(pg, this.poolMat, n);
      this.pools.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.pools.frustumCulled = false;
      this.pools.renderOrder = 4;
      this.group.add(this.pools);
    }
  }

  /**
   * Pose the first n pawns for time t (call once per sub-frame). fn receives
   * pawn i and a state reset to DEFAULTS; fill it in. Returning false hides it.
   */
  pose(t: number, fn: (i: number, s: PawnState) => boolean | void, n = this.count) {
    const L = this.look;
    const U = this.mat.uniforms;
    U.uBright.value = L.brightness;
    U.uRings.value = L.rings;
    U.uCore.value = L.core;
    U.uBody.value = L.body;
    U.uRim.value = L.rim;
    U.uKey.value = L.key;
    U.uKeyCol.value = L.keyColor;
    if (this.beamMat) this.beamMat.uniforms.uAmt.value = L.beamAmt;
    if (this.poolMat) this.poolMat.uniforms.uAmt.value = L.poolAmt;
    const s = this.scratch;
    const A = this.aA.array as Float32Array;
    const B = this.aB.array as Float32Array;
    for (let i = 0; i < this.count; i++) {
      let show = i < n;
      if (show) {
        Object.assign(s, DEFAULTS);
        const r = fn(i, s);
        if (r === false || !s.visible || s.scale <= 0) show = false;
      }
      const st = this.states[i];
      if (!show) {
        st.visible = false;
        this.mesh.setMatrixAt(i, ZERO);
        this.beams?.setMatrixAt(i, ZERO);
        this.pools?.setMatrixAt(i, ZERO);
        continue;
      }
      Object.assign(st, s);
      this.matrixFor(s, _m);
      this.mesh.setMatrixAt(i, _m);
      A[i * 4] = s.glow;
      A[i * 4 + 1] = s.sit;
      A[i * 4 + 2] = s.lean;
      A[i * 4 + 3] = s.stream;
      // ring fade: rings blur away when the pawn streaks or tumbles
      B[i * 4] = s.hot;
      B[i * 4 + 1] = pawnSeed(i);
      B[i * 4 + 2] = 1 - clamp01((s.stretch - 1) * 0.8);
      B[i * 4 + 3] = 1;
      if (this.beams) {
        if (s.beam > 0.002 && s.topple < 0.5) {
          this.beamMatrix(s, _m2);
          this.beams.setMatrixAt(i, _m2);
          (this.aBeam!.array as Float32Array)[i] = s.beam * clamp01(s.glow);
        } else this.beams.setMatrixAt(i, ZERO);
      }
      if (this.pools) {
        const k = clamp01(s.glow) * (1 - s.stream) * Math.exp(-s.hop * 2.5) * (1 - 0.6 * s.topple);
        if (k > 0.003 && s.uy > 0.99) {
          const sz = L.poolSize * s.scale * (1 + s.hop * 0.8);
          const fy = Number.isNaN(L.floorY) ? s.y : L.floorY;
          _m2.makeScale(sz, 1, sz).setPosition(s.x, fy + 0.002, s.z);
          this.pools.setMatrixAt(i, _m2);
          (this.aPool!.array as Float32Array)[i] = k;
        } else this.pools.setMatrixAt(i, ZERO);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.aA.needsUpdate = true;
    this.aB.needsUpdate = true;
    if (this.beams) {
      this.beams.instanceMatrix.needsUpdate = true;
      this.aBeam!.needsUpdate = true;
    }
    if (this.pools) {
      this.pools.instanceMatrix.needsUpdate = true;
      this.aPool!.needsUpdate = true;
    }
  }

  /** the world (group-space) frame of a state: up, forward, right */
  frame(s: PawnState, up: THREE.Vector3, fw: THREE.Vector3, rt: THREE.Vector3) {
    up.set(s.ux, s.uy, s.uz).normalize();
    if (up.y > 0.999) {
      up.set(0, 1, 0);
      fw.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    } else {
      fw.set(s.fx, s.fy, s.fz);
      fw.addScaledVector(up, -fw.dot(up));
      if (fw.lengthSq() < 1e-8) fw.set(1, 0, 0).addScaledVector(up, -up.x);
      fw.normalize();
      // yaw spins about the local up
      if (s.yaw) fw.applyAxisAngle(up, s.yaw);
    }
    rt.crossVectors(up, fw).normalize();
  }

  /** the instance matrix for a state (exposed for attachments: head = matrix * (0, 0.83, 0)) */
  matrixFor(s: PawnState, out: THREE.Matrix4) {
    this.frame(s, _up, _fw, _rt);
    // basis: x = right, y = up, z = forward
    out.makeBasis(_rt, _up, _fw);
    // topple: fall about the base edge in direction toppleYaw (relative to facing)
    if (s.topple > 0) {
      const a = easeInOutTopple(s.topple) * (Math.PI / 2 - 0.12);
      const dir = s.toppleYaw;
      // edge point on the base ring in the fall direction, local
      const ex = Math.sin(dir) * 0.4;
      const ez = Math.cos(dir) * 0.4;
      // axis perpendicular to the fall direction, in the floor plane
      _v.set(Math.cos(dir), 0, -Math.sin(dir));
      _q.setFromAxisAngle(_v, a);
      _t1.makeTranslation(ex, 0, ez).multiply(_t2.makeRotationFromQuaternion(_q)).multiply(_t3.makeTranslation(-ex, 0, -ez));
      out.multiply(_t1);
    }
    if (s.tilt) out.multiply(_t1.makeRotationX(s.tilt));
    out.multiply(_t1.makeScale(s.scale, s.scale, s.scale));
    const lift = s.hop;
    out.setPosition(s.x + _up.x * lift, s.y + _up.y * lift, s.z + _up.z * lift);
    if (s.stretch !== 1 || s.thin !== 1) {
      // stretch about the pawn's centre along (sx, sy, sz), thin across it
      _d.set(s.sx, s.sy, s.sz).normalize();
      _c.set(0, 0.5, 0).applyMatrix4(out);
      const k = s.stretch;
      const w = s.thin;
      // A = w I + (k - w) d d^T
      const e = [
        w + (k - w) * _d.x * _d.x, (k - w) * _d.x * _d.y, (k - w) * _d.x * _d.z,
        (k - w) * _d.y * _d.x, w + (k - w) * _d.y * _d.y, (k - w) * _d.y * _d.z,
        (k - w) * _d.z * _d.x, (k - w) * _d.z * _d.y, w + (k - w) * _d.z * _d.z,
      ];
      _t1.set(e[0], e[1], e[2], 0, e[3], e[4], e[5], 0, e[6], e[7], e[8], 0, 0, 0, 0, 1);
      // p' = c + A (p - c)
      out.premultiply(_t2.makeTranslation(-_c.x, -_c.y, -_c.z)).premultiply(_t1).premultiply(_t3.makeTranslation(_c.x, _c.y, _c.z));
    }
    return out;
  }

  /** the beam cone: from the head, along the facing, pitched down */
  private beamMatrix(s: PawnState, out: THREE.Matrix4) {
    const L = this.look;
    this.frame(s, _up, _fw, _rt);
    const pitch = Number.isNaN(s.beamPitch) ? L.beamPitch : s.beamPitch;
    const head = s.scale * (HEAD_C - 0.25 * s.sit) ;
    const fwd = s.scale * (0.1 + 0.2 * s.lean);
    // forward tipped down by pitch (and further when leaning)
    const p = pitch + 0.35 * s.lean;
    _fw.multiplyScalar(Math.cos(p)).addScaledVector(_up, -Math.sin(p)).normalize();
    const up2 = _v.crossVectors(_fw, _rt).normalize();
    const len = L.beamLength * s.scale;
    const wid = L.beamWidth * s.scale;
    out.makeBasis(_rt.clone().multiplyScalar(wid), up2.multiplyScalar(wid), _fw.clone().multiplyScalar(len));
    out.setPosition(
      s.x + _up.x * (head + s.hop) + _fw.x * fwd,
      s.y + _up.y * (head + s.hop) + _fw.y * fwd,
      s.z + _up.z * (head + s.hop) + _fw.z * fwd,
    );
  }

  /** world position of pawn i's head (after the last pose) */
  headOf(i: number, out = new THREE.Vector3()) {
    const s = this.states[i];
    this.matrixFor(s, _m2);
    return out.set(0, HEAD_C - 0.25 * s.sit, 0.3 * s.lean * 0.6).applyMatrix4(_m2).applyMatrix4(this.group.matrixWorld);
  }
}

const easeInOutTopple = (x: number) => {
  // a piece tipping: slow to start, falls fast, a small bounce at the end
  x = clamp01(x);
  if (x < 0.85) return Math.pow(x / 0.85, 2.2);
  const b = (x - 0.85) / 0.15;
  return 1 - 0.06 * Math.sin(b * Math.PI);
};

// ---------------------------------------------------------------- formations

export interface GridOpts {
  /** pawns per row (40: 40 x 30 = 1200) */
  cols?: number;
  /** distance between slots (0.62) */
  spacing?: number;
  /** centre of the formation */
  cx?: number;
  cz?: number;
  /** total pawns, to centre the rows (count) */
  n?: number;
  /** rotate the formation (radians about y) */
  yaw?: number;
}
/** slot i of a rows-and-columns formation, centred on (cx, cz); row 0 is the back row (-z) */
export function gridSlot(i: number, o: GridOpts = {}) {
  const cols = o.cols ?? 40;
  const sp = o.spacing ?? 0.62;
  const n = o.n ?? 1200;
  const rows = Math.ceil(n / cols);
  const row = Math.floor(i / cols);
  const col = i % cols;
  let x = (col - (cols - 1) / 2) * sp;
  let z = (row - (rows - 1) / 2) * sp;
  if (o.yaw) {
    const c = Math.cos(o.yaw);
    const s = Math.sin(o.yaw);
    [x, z] = [x * c + z * s, -x * s + z * c];
  }
  return { x: x + (o.cx ?? 0), z: z + (o.cz ?? 0), row, col, rows, cols };
}

/** slot i of n in a tight disc (sunflower packing), radius grows with sqrt(n) */
export function discSlot(i: number, n: number, o: { cx?: number; cz?: number; spacing?: number } = {}) {
  const sp = o.spacing ?? 0.55;
  const r = sp * Math.sqrt(i + 0.5) * 0.56;
  const th = i * 2.399963;
  void n;
  return { x: (o.cx ?? 0) + r * Math.cos(th), z: (o.cz ?? 0) + r * Math.sin(th) };
}

// ---------------------------------------------------------------- motions

export interface GaitOpts {
  /** seconds per hop (one beat of the take: 60 / 84.5) */
  beat?: number;
  /** hop height, world units at scale 1 (0.12) */
  height?: number;
  /** phase offset 0..1 (stagger columns) */
  phase?: number;
  /** 0..1 how much gait to apply (fade it in and out) */
  amount?: number;
}
/** a chess piece being moved: lift, glide, set down; repeated on a beat */
export function hopGait(s: PawnState, i: number, t: number, o: GaitOpts = {}) {
  const beat = o.beat ?? 60 / 84.5;
  const ph = (t / beat + (o.phase ?? pawnSeed(i, 3) * 0.15)) % 1;
  const a = o.amount ?? 1;
  const h = Math.sin(Math.PI * clamp01(ph / 0.72));
  s.hop += a * (o.height ?? 0.12) * s.scale * h;
  s.tilt += a * 0.1 * Math.sin(Math.PI * 2 * clamp01(ph / 0.72));
}

export interface FileInOpts {
  /** when the first pawn steps through the door */
  t0: number;
  /** the door (pawns enter here, already in the door's line) */
  door: { x: number; z: number };
  /** the pawn's final slot */
  slot: { x: number; z: number };
  /** entry order of this pawn (0 = first); default i */
  order?: number;
  /** pawns through the door per second (400) */
  rate?: number;
  /** walking speed, units per second (6) */
  speed?: number;
  /** how many abreast through the door (12) */
  abreast?: number;
  /** door width (2.4) */
  doorWidth?: number;
  /** direction the column travels when it comes through the door (radians, default +z) */
  inYaw?: number;
  /** apply the hop gait while walking (true) */
  gait?: boolean;
}
/**
 * File in: pawns come through a door `abreast` at a time, march straight in a
 * column, then peel off to their slot. Before their turn they wait unseen
 * behind the door (returns false = hidden), so a door frame hides the queue.
 */
export function fileIn(s: PawnState, i: number, t: number, o: FileInOpts): boolean {
  const order = o.order ?? i;
  const rate = o.rate ?? 400;
  const speed = o.speed ?? 6;
  const ab = o.abreast ?? 12;
  const dw = o.doorWidth ?? 2.4;
  const yaw0 = o.inYaw ?? 0;
  const enter = o.t0 + Math.floor(order / ab) * (ab / rate);
  // lane across the door
  const lane = ((order % ab) + 0.5) / ab - 0.5;
  const fx = Math.sin(yaw0);
  const fz = Math.cos(yaw0);
  const rx = fz;
  const rz = -fx;
  const start = { x: o.door.x + rx * lane * dw, z: o.door.z + rz * lane * dw };
  if (t < enter) {
    s.x = start.x - fx * 0.6;
    s.z = start.z - fz * 0.6;
    s.yaw = yaw0;
    return false;
  }
  // path: start -> a point 2 units in -> the slot (eased, constant-ish speed)
  const mid = { x: start.x + fx * 2.0, z: start.z + fz * 2.0 };
  const d1 = 2.0;
  const d2 = Math.hypot(o.slot.x - mid.x, o.slot.z - mid.z);
  const total = d1 + d2;
  const dur = total / speed;
  const u = clamp01((t - enter) / dur);
  const e = 1 - Math.pow(1 - u, 1.8); // decelerate into the slot
  const dist = e * total;
  let x: number;
  let z: number;
  let yaw: number;
  if (dist < d1) {
    x = start.x + fx * dist;
    z = start.z + fz * dist;
    yaw = yaw0;
  } else {
    const k = (dist - d1) / Math.max(d2, 1e-4);
    x = lerp(mid.x, o.slot.x, k);
    z = lerp(mid.z, o.slot.z, k);
    yaw = Math.atan2(o.slot.x - mid.x, o.slot.z - mid.z);
    // settle back to the column's facing as it arrives
    yaw = yaw0 + wrapPi(yaw - yaw0) * (1 - smooth(seg(k, 0.75, 1)));
  }
  s.x = x;
  s.z = z;
  s.yaw = yaw;
  if (o.gait !== false && u < 1) hopGait(s, i, t, { amount: 1 - seg(u, 0.85, 1) });
  return true;
}

export interface GatherOpts {
  t0: number;
  /** seconds for the move (1.2) */
  dur?: number;
  from: { x: number; z: number };
  to: { x: number; z: number };
  /** extra delay per pawn, seconds (0.0006 x i) */
  stagger?: number;
  gait?: boolean;
}
/** move from `from` to `to` (e.g. grid slot -> disc slot), eased, staggered, facing the way it goes */
export function gather(s: PawnState, i: number, t: number, o: GatherOpts) {
  const dur = o.dur ?? 1.2;
  const st = (o.stagger ?? 0.0006) * i;
  const u = seg(t, o.t0 + st, o.t0 + st + dur);
  const e = easeInOut(u);
  s.x = lerp(o.from.x, o.to.x, e);
  s.z = lerp(o.from.z, o.to.z, e);
  if (u > 0 && u < 1) {
    s.yaw = Math.atan2(o.to.x - o.from.x, o.to.z - o.from.z);
    if (o.gait !== false) hopGait(s, i, t, { amount: Math.sin(Math.PI * u) });
  }
}

export interface TurnOpts {
  /** when the turn starts (the word) */
  t0: number;
  /** the point to face (group space) */
  target: { x: number; z: number };
  /** facing before the turn (s.yaw as already set) */
  fromYaw?: number;
  /** seconds for the swing (0.32): short = a snap */
  dur?: number;
  /** per-pawn delay, seconds; 0 = all as one (0) */
  stagger?: number;
  /** a delay order for the wave (default i) */
  order?: number;
  /** overshoot (1.4): easeOutBack strength */
  overshoot?: number;
  /** light the beam as it turns (beam level after the turn; 0 = leave s.beam) */
  beam?: number;
  /** a hop on the turn, world units at scale 1 (0.06); bigger reads as a jump of surprise */
  hop?: number;
}
/** swing to face a target: the whole room turns at once (stagger 0) with a snap and overshoot */
export function turnTo(s: PawnState, i: number, t: number, o: TurnOpts) {
  const from = o.fromYaw ?? s.yaw;
  const want = Math.atan2(o.target.x - s.x, o.target.z - s.z);
  const st = (o.stagger ?? 0) * (o.order ?? i);
  const dur = o.dur ?? 0.32;
  const u = seg(t, o.t0 + st, o.t0 + st + dur);
  const k = u <= 0 ? 0 : easeOutBack(u, o.overshoot ?? 1.4);
  s.yaw = from + wrapPi(want - from) * k;
  if (o.beam) s.beam = Math.max(s.beam, o.beam * smooth(clamp01(u * 1.5)));
  // a little hop of surprise on the turn
  if (u > 0 && u < 1) s.hop += (o.hop ?? 0.06) * s.scale * Math.sin(Math.PI * u);
}

export interface StudyOpts {
  t0: number;
  target: { x: number; z: number };
  /** lean amount 0..1 (0.55) */
  amount?: number;
  /** seconds to lean in (0.5) */
  dur?: number;
  /** when to straighten up again (never) */
  t1?: number;
}
/** lean toward a target and hold, with a slow attentive bob (sets yaw to face it) */
export function study(s: PawnState, i: number, t: number, o: StudyOpts) {
  const u = smooth(seg(t, o.t0 + pawnSeed(i, 5) * 0.12, o.t0 + (o.dur ?? 0.5) + pawnSeed(i, 5) * 0.12));
  const out = o.t1 !== undefined ? 1 - smooth(seg(t, o.t1, o.t1 + 0.4)) : 1;
  const k = u * out;
  if (k <= 0) return;
  const want = Math.atan2(o.target.x - s.x, o.target.z - s.z);
  s.yaw = s.yaw + wrapPi(want - s.yaw) * k;
  const bob = 0.08 * Math.sin((t - o.t0) * 3.1 + pawnSeed(i, 6) * 6.28);
  s.lean = Math.max(s.lean, (o.amount ?? 0.55) * k + bob * k);
}

export interface SqueezeOpts {
  /** this pawn's departure time (the section orders them: nearest first) */
  depart: number;
  /** where it starts (its slot) */
  start: THREE.Vector3Like;
  /** the slit's mouth (inside) and its far side (outside) */
  entry: THREE.Vector3Like;
  exit: THREE.Vector3Like;
  /** where it ends up after fanning out */
  dest: THREE.Vector3Like;
  /** seconds from start to the slit (0.7), through it (0.12), out to dest (1.1) */
  approach?: number;
  through?: number;
  out?: number;
  /** how long the streak gets in the slit (6) */
  stretch?: number;
  /** re-form into a pawn at the destination (true) or stay a streak */
  reform?: boolean;
}
/**
 * Squeeze through a slit as a stream of light: rush to the mouth, stretch
 * into a white-hot streak along the slit, shoot out, fan out to `dest`, and
 * (optionally) re-form. Returns the phase: 0 waiting, 1 approach, 2 through,
 * 3 out, 4 arrived.
 */
export function squeeze(s: PawnState, i: number, t: number, o: SqueezeOpts): number {
  const a = o.approach ?? 0.7;
  const th = o.through ?? 0.12;
  const ot = o.out ?? 1.1;
  const t1 = o.depart;
  const t2 = t1 + a;
  const t3 = t2 + th;
  const t4 = t3 + ot;
  const setDir = (dx: number, dy: number, dz: number) => {
    const l = Math.hypot(dx, dy, dz) || 1;
    s.sx = dx / l;
    s.sy = dy / l;
    s.sz = dz / l;
    if (Math.abs(dy / l) < 0.95) s.yaw = Math.atan2(dx, dz);
  };
  if (t < t1) {
    s.x = o.start.x;
    s.y = o.start.y;
    s.z = o.start.z;
    return 0;
  }
  if (t < t2) {
    const u = (t - t1) / a;
    const e = u * u; // accelerating into the mouth
    s.x = lerp(o.start.x, o.entry.x, e);
    s.y = lerp(o.start.y, o.entry.y, e);
    s.z = lerp(o.start.z, o.entry.z, e);
    setDir(o.entry.x - o.start.x, o.entry.y - o.start.y, o.entry.z - o.start.z);
    s.stream = smooth(seg(u, 0.35, 1));
    s.stretch = 1 + ((o.stretch ?? 6) - 1) * 0.5 * smooth(seg(u, 0.5, 1));
    s.thin = 1 - 0.65 * smooth(seg(u, 0.5, 1));
    s.glow = 1 + 1.5 * s.stream;
    s.hot = 0.6 * s.stream;
    return 1;
  }
  if (t < t3) {
    const u = (t - t2) / th;
    s.x = lerp(o.entry.x, o.exit.x, u);
    s.y = lerp(o.entry.y, o.exit.y, u);
    s.z = lerp(o.entry.z, o.exit.z, u);
    setDir(o.exit.x - o.entry.x, o.exit.y - o.entry.y, o.exit.z - o.entry.z);
    s.stream = 1;
    s.stretch = o.stretch ?? 6;
    s.thin = 0.25;
    s.glow = 3;
    s.hot = 1;
    s.scale *= 0.8;
    return 2;
  }
  if (t < t4 || o.reform === false) {
    const u = clamp01((t - t3) / ot);
    const e = 1 - Math.pow(1 - u, 2.2);
    // an arc out of the slit and down onto the destination
    const lift = Math.sin(Math.PI * e) * 0.25 * Math.hypot(o.dest.x - o.exit.x, o.dest.z - o.exit.z);
    s.x = lerp(o.exit.x, o.dest.x, e);
    s.y = lerp(o.exit.y, o.dest.y, e) + lift;
    s.z = lerp(o.exit.z, o.dest.z, e);
    setDir(o.dest.x - o.exit.x, o.dest.y - o.exit.y + Math.cos(Math.PI * e) * lift, o.dest.z - o.exit.z);
    const r = o.reform === false ? 0 : smooth(seg(u, 0.55, 1));
    s.stream = 1 - r;
    s.stretch = lerp(o.stretch ?? 6, 1, Math.max(r, smooth(seg(u, 0, 0.7)) * 0.6));
    s.thin = lerp(0.35, 1, r);
    s.glow = lerp(2.4, 1.2, r);
    s.hot = lerp(0.8, 0, r);
    return 3;
  }
  s.x = o.dest.x;
  s.y = o.dest.y;
  s.z = o.dest.z;
  s.glow = 1.2;
  return 4;
}

export interface AlongOpts {
  /** sideways offset from the curve, world units (0) */
  side?: number;
  /** surface normal at a point (default +y): pawns stand on curved ground */
  up?: (p: THREE.Vector3) => THREE.Vector3;
}
const _p = new THREE.Vector3();
const _tan = new THREE.Vector3();
/** stand on a curve at parameter u (0..1), facing along it, offset sideways */
export function along(s: PawnState, curve: THREE.Curve<THREE.Vector3>, u: number, o: AlongOpts = {}) {
  curve.getPointAt(clamp01(u), _p);
  curve.getTangentAt(clamp01(u), _tan);
  const up = o.up ? o.up(_p) : _v.set(0, 1, 0);
  const side = o.side ?? 0;
  if (side) {
    _rt.crossVectors(up, _tan).normalize();
    _p.addScaledVector(_rt, side);
  }
  s.x = _p.x;
  s.y = _p.y;
  s.z = _p.z;
  if (up.y > 0.999) s.yaw = Math.atan2(_tan.x, _tan.z);
  else {
    s.ux = up.x;
    s.uy = up.y;
    s.uz = up.z;
    s.fx = _tan.x;
    s.fy = _tan.y;
    s.fz = _tan.z;
  }
}

export interface SwarmOpts {
  /** the routes (curves) the swarm streams along */
  routes: THREE.Curve<THREE.Vector3>[];
  /** when the swarm sets off */
  t0: number;
  /** curve lengths per second (0.25) */
  speed?: number;
  /** how far apart pawns spread across the route (0.8) */
  spread?: number;
  /** how far along the route the column stretches at t0 (0.5): front starts at 0 */
  length?: number;
  /** surface normal (globes, hills) */
  up?: (p: THREE.Vector3) => THREE.Vector3;
  /** apply the hop gait (true) */
  gait?: boolean;
}
/**
 * A swarm: pawn i takes route i % routes.length, sits somewhere in a column
 * that streams along it, weaving a little across the route. Hidden before it
 * enters (u < 0) and after it arrives (u > 1) unless the caller clamps.
 */
export function swarm(s: PawnState, i: number, t: number, o: SwarmOpts): boolean {
  const R = o.routes;
  const r = R[i % R.length];
  const len = o.length ?? 0.5;
  const sp = o.speed ?? 0.25;
  const u = (t - o.t0) * sp - pawnSeed(i, 7) * len;
  if (u < 0 || u > 1) return false;
  const weave = Math.sin(t * 2.3 + pawnSeed(i, 8) * 6.28) * 0.25;
  along(s, r, u, { side: ((pawnSeed(i, 9) - 0.5) * 2 + weave) * (o.spread ?? 0.8), up: o.up });
  if (o.gait !== false) hopGait(s, i, t, { height: 0.1 });
  return true;
}

export interface GiveUpOpts {
  /** the bump (hits the wall) */
  tBump: number;
  /** starts to slump ("gives in") */
  tSit: number;
  /** the wall is this way (radians, world): it recoils the other way */
  wallYaw?: number;
  /** seconds for the slump (0.9) */
  dur?: number;
  /** recoil distance (0.18) */
  recoil?: number;
}
/** bump the wall, recoil, then slump down, the inner light guttering out to dead glass */
export function giveUp(s: PawnState, t: number, o: GiveUpOpts) {
  const wy = o.wallYaw ?? s.yaw;
  // the bump: a jolt back from the wall, a wobble
  const b = t - o.tBump;
  if (b > 0) {
    const rec = (o.recoil ?? 0.18) * s.scale * Math.exp(-b * 4) * Math.sin(Math.min(b * 14, Math.PI));
    s.x -= Math.sin(wy) * rec;
    s.z -= Math.cos(wy) * rec;
    s.tilt -= 0.25 * Math.exp(-b * 5) * Math.sin(b * 22);
    s.glow *= 1 + 0.8 * Math.exp(-b * 8); // a flash of effort on impact
  }
  const u = seg(t, o.tSit, o.tSit + (o.dur ?? 0.9));
  if (u > 0) {
    s.sit = Math.max(s.sit, smooth(u));
    // the light gutters: a few flickers, then out
    const fl = 0.55 + 0.45 * Math.sin(t * 47) * Math.sin(t * 23.3);
    s.glow = lerp(s.glow, 0.06, smooth(u)) * (u < 1 ? lerp(1, fl, Math.sin(Math.PI * u)) : 1);
  }
}
