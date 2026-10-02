import * as THREE from 'three';
import { colonize, hashN, scatter, type Tree } from './growth.ts';
import { polygonize, sdEllipsoid, sdRoundCone, smin } from './ay-bridge-mc.ts';

/**
 * THE NEW PLAYER (No. 02 "And Yet"): a seated, faceless figure made of light.
 * A brain of glowing threads in the head grows its nerves down through a body
 * it only sketches: grown by space colonization (not built), wrapped in a
 * lattice skin of thin light lines, Cherenkov blue, white-hot where it is
 * busy. No chrome, no robot, no eyes.
 *
 * Owner: builder E (bridge). Also used by builder A (outro) and builder C
 * (final chorus). Pure function of the pose you pass to update().
 *
 * ---------------------------------------------------------------- API
 *   import { LightPlayer, LP } from '../../../heroes/lightplayer.ts';
 *
 *   const lp = new LightPlayer(ctx.cin.lensUniforms);   // setup (~1-2 s, builds once)
 *   ctx.group.add(lp.group);
 *   lp.group.position.copy(seatPoint);                   // the SEAT SURFACE centre of its chair
 *   lp.group.rotation.y = yaw;                           // it faces +z of its group
 *   lp.group.scale.setScalar(k);                         // 1 = adult human (head top 0.87 above the seat)
 *
 *   // per sub-frame (update), every field optional:
 *   lp.update({
 *     t,                         // seconds (signals flow, shimmer)
 *     reveal: 1,                 // 0..1 growth front from the brain outward (0 = absent, 1 = whole)
 *     glow: 1,                   // overall brightness multiplier
 *     pulse: 0,                  // 0..1 extra flash (a hit, a tap)
 *     lean: 0.15, twist: 0,      // torso pitch forward / yaw (radians)
 *     headYaw: 0, headPitch: 0.2,// or look: worldPoint (with lookAmt 0..1)
 *     armR: { target: worldPoint, amt: 1, wrist: 0.7, roll: 0, grip: 0.6 },
 *     armL: { amt: 0 },          // amt 0 = rest: forearm laid on the table edge
 *     open: 0,                   // 0..1 the skull lattice lifts like a lid, baring the core (self-edit)
 *     rewire: 0,                 // 0..1 the core's old wiring burns out, an ordered new section grows in
 *     skin: 1,                   // lattice-skin brightness multiplier
 *   });
 *   lp.grip('R')   -> world position of the right hand's grip point (between thumb and fingers)
 *   lp.handQuat('R') -> world orientation of the hand (+z along the fingers, +y back of the hand)
 *   lp.head()      -> world position of the head centre (the brain)
 *
 *   Arm targets are WORLD points for the grip point; the arm solves two-bone
 *   IK with the elbow out and down. `amt` blends from the rest grip point to
 *   the target along a straight line (animate the target for arcs/lifts).
 *   The arm NEVER stretches by default (`maxStretch` 1): a target beyond reach
 *   leaves the arm short. The AI doesn't reach with hands at all; it acts
 *   through ruled light (heroes/ay-aimove.ts, docs/progress/02-and-yet-r2.md
 *   item 10). A caller can still pass `maxStretch` > 1 explicitly.
 *   lp.stretchOf.R reports the stretch.
 *   `wrist` flexes the hand (+ = fingers toward the palm side, ~0.8 to point
 *   down at the board), `roll` turns the forearm, `grip` 0 open .. 1 fist.
 *
 * Dimensions (unscaled, group space; see LP): seat surface at y = 0, floor at
 * y = -0.46, head top at y = 0.87, rest forearms on a table top at y ≈ 0.30,
 * reach ≈ 0.62 from the shoulder. Player's right hand is at -x.
 *
 * Rendering: opaque emissive threads (write depth) + additive skin lines and
 * spark points (no depth write). Put a dark chair behind it; it lights nothing.
 */

// ---------------------------------------------------------------- dimensions
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const LP = {
  /** seat surface to floor */
  floorY: -0.46,
  /** seat surface to the top of the head */
  headTop: 0.87,
  /** the rest pose's forearms lie on a table top this high above the seat */
  tableY: 0.3,
  /** rest-pose brain centre (group space) */
  brain: V3(0, 0.745, 0.015),
  /** shoulder-to-grip reach when straight */
  reach: 0.62,
};

type Side = 'R' | 'L';
export interface ArmPose {
  /** world-space target for the grip point; null/undefined = rest */
  target?: THREE.Vector3 | null;
  /** 0 = rest, 1 = at target */
  amt?: number;
  /** wrist flex, radians (+ = fingers bend toward the palm) */
  wrist?: number;
  /** forearm roll, radians */
  roll?: number;
  /** 0 open .. 1 fist (default 0.15, relaxed) */
  grip?: number;
  /** a target beyond reach stretches the arm up to this many times its length (default 1: never) */
  maxStretch?: number;
}
export interface LightPose {
  t?: number;
  reveal?: number;
  glow?: number;
  pulse?: number;
  lean?: number;
  twist?: number;
  headYaw?: number;
  headPitch?: number;
  look?: THREE.Vector3 | null;
  lookAmt?: number;
  armR?: ArmPose;
  armL?: ArmPose;
  open?: number;
  rewire?: number;
  skin?: number;
}

// ---------------------------------------------------------------- the rig (rest pose)
const REST = {
  spine: V3(0, 0.17, -0.005),
  neck: V3(0, 0.6, -0.005),
  headC: LP.brain.clone(),
  headR: V3(0.083, 0.112, 0.098),
};
const sideRest = (s: number) => ({
  shoulder: V3(0.185 * s, 0.555, -0.02),
  elbow: V3(0.235 * s, 0.31, 0.105),
  wrist: V3(0.165 * s, 0.345, 0.365),
  hip: V3(0.095 * s, 0.1, 0.03),
  knee: V3(0.112 * s, 0.1, 0.47),
  ankle: V3(0.12 * s, -0.37, 0.5),
  toe: V3(0.13 * s, -0.44, 0.66),
});
const SR = { R: sideRest(-1), L: sideRest(1) };

/** bone indices */
const B = { root: 0, spine: 1, head: 2 } as const;
const ARM = { R: { ua: 3, fa: 4, hd: 5, f0: 6 }, L: { ua: 16, fa: 17, hd: 18, f0: 19 } } as const;
const NB = 29;

interface Prim {
  kind: 'cone' | 'ell';
  a: THREE.Vector3;
  b: THREE.Vector3;
  r0: number;
  r1: number;
  bone: number;
  k: number;
  blend: number;
}
interface Finger {
  bones: [number, number];
  pivots: [THREE.Vector3, THREE.Vector3];
  axis: THREE.Vector3;
  sign: number;
  maxCurl: [number, number];
}
interface HandRig {
  frame: THREE.Matrix4; // hand local -> rest space (rotation + wrist origin)
  rot: THREE.Matrix4;
  grip: THREE.Vector3; // rest-space grip point
  fingers: Finger[];
  xH: THREE.Vector3;
  foreDir: THREE.Vector3;
}

function buildRig() {
  const prims: Prim[] = [];
  const cone = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, bone: number, k: number, blend = 0.03) =>
    prims.push({ kind: 'cone', a, b, r0, r1, bone, k, blend });
  const ell = (c: THREE.Vector3, r: THREE.Vector3, bone: number, k: number, blend = 0.03) =>
    prims.push({ kind: 'ell', a: c, b: r, r0: 0, r1: 0, bone, k, blend });
  // core
  ell(V3(0, 0.12, 0.0), V3(0.165, 0.1, 0.12), B.root, 0.05, 0.05);
  ell(V3(0, 0.27, 0.005), V3(0.145, 0.13, 0.105), B.spine, 0.06, 0.05);
  ell(V3(0, 0.445, -0.02), V3(0.185, 0.14, 0.115), B.spine, 0.05);
  cone(SR.R.shoulder, SR.L.shoulder, 0.055, 0.055, B.spine, 0.04);
  cone(V3(0, 0.53, -0.02), V3(0, 0.62, -0.01), 0.054, 0.048, B.spine, 0.03, 0.03);
  cone(V3(0, 0.6, -0.01), V3(0, 0.69, 0.005), 0.047, 0.045, B.head, 0.03, 0.03);
  ell(REST.headC, REST.headR, B.head, 0.03);
  ell(V3(0, 0.69, 0.045), V3(0.058, 0.05, 0.058), B.head, 0.04); // jaw: faceless, but not an egg
  const hands = {} as Record<Side, HandRig>;
  for (const side of ['R', 'L'] as Side[]) {
    const s = side === 'R' ? -1 : 1;
    const r = SR[side];
    const A = ARM[side];
    cone(r.shoulder, r.elbow, 0.052, 0.04, A.ua, 0.03, 0.03);
    cone(r.elbow, r.wrist, 0.04, 0.029, A.fa, 0.02, 0.025);
    cone(r.hip, r.knee, 0.085, 0.056, B.root, 0.04);
    cone(r.knee, r.ankle, 0.053, 0.036, B.root, 0.02);
    cone(r.ankle, r.toe, 0.036, 0.027, B.root, 0.02);
    // the hand frame: z along the forearm, y up (back of the hand), palm down
    const zH = r.wrist.clone().sub(r.elbow).normalize();
    const yH = V3(0, 1, 0).addScaledVector(zH, -zH.y).normalize();
    const xH = new THREE.Vector3().crossVectors(yH, zH);
    const rot = new THREE.Matrix4().makeBasis(xH, yH, zH);
    const frame = rot.clone().setPosition(r.wrist);
    const L = (x: number, y: number, z: number) => V3(x, y, z).applyMatrix4(frame);
    const ts = -s; // thumb toward the body midline
    ell(L(0, -0.004, 0.05), V3(0.043, 0.018, 0.056), A.hd, 0.012, 0.012);
    // (an ellipsoid is axis-aligned; the hand frame is close to axis-aligned at rest)
    const fingers: Finger[] = [];
    const digit = (k: number, base: THREE.Vector3, d1: THREE.Vector3, d2: THREE.Vector3, rr: [number, number, number], axis: THREE.Vector3, sign: number, maxCurl: [number, number]) => {
      const b0 = A.f0 + k * 2;
      const p0 = base;
      const p1 = base.clone().add(d1);
      const p2 = p1.clone().add(d2);
      const P0 = L(p0.x, p0.y, p0.z);
      const P1 = L(p1.x, p1.y, p1.z);
      const P2 = L(p2.x, p2.y, p2.z);
      cone(P0, P1, rr[0], rr[1], b0, 0.004, 0.006);
      cone(P1, P2, rr[1], rr[2], b0 + 1, 0.003, 0.005);
      fingers.push({ bones: [b0, b0 + 1], pivots: [P0, P1], axis: axis.clone().transformDirection(rot), sign, maxCurl });
    };
    const fdir = (splay: number, droop: number, len: number) => V3(Math.sin(splay), -Math.sin(droop), Math.cos(splay) * Math.cos(droop)).normalize().multiplyScalar(len);
    digit(0, V3(0.03 * ts, -0.008, 0.022), V3(0.028 * ts, -0.008, 0.034), V3(0.012 * ts, -0.004, 0.032), [0.012, 0.0098, 0.0085], V3(0, 0.25, 1).normalize(), -ts, [0.7, 0.8]);
    const F = [
      { x: 0.027, y: 0.0, z: 0.098, sp: 0.08, l: [0.042, 0.04] },
      { x: 0.009, y: 0.002, z: 0.104, sp: 0.02, l: [0.047, 0.043] },
      { x: -0.009, y: 0.0, z: 0.099, sp: -0.05, l: [0.044, 0.04] },
      { x: -0.026, y: -0.004, z: 0.088, sp: -0.12, l: [0.034, 0.033] },
    ];
    F.forEach((f, i) =>
      digit(1 + i, V3(f.x * ts, f.y, f.z), fdir(f.sp * ts, 0.15, f.l[0]), fdir(f.sp * ts, 0.4, f.l[1]), [0.0095, 0.0085, 0.0072], V3(1, 0, 0), 1, [1.45, 1.35]),
    );
    hands[side] = { frame, rot, grip: L(0.004 * ts, -0.03, 0.085), fingers, xH, foreDir: zH.clone() };
  }
  return { prims, hands };
}
const RIG = buildRig();

/** rest-pose body SDF in group space (negative inside) */
const BOUND = RIG.prims.map((p) =>
  p.kind === 'cone'
    ? { c: p.a.clone().add(p.b).multiplyScalar(0.5), r: p.a.distanceTo(p.b) / 2 + Math.max(p.r0, p.r1) }
    : { c: p.a.clone(), r: Math.max(p.b.x, p.b.y, p.b.z) },
);
export function bodySDF(x: number, y: number, z: number) {
  let d = 1e9;
  const P = RIG.prims;
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    const bb = BOUND[i];
    // far primitives can't change the blend: skip them
    const lb = Math.hypot(x - bb.c.x, y - bb.c.y, z - bb.c.z) - bb.r;
    if (lb > d + p.k) continue;
    const di = p.kind === 'cone' ? sdRoundCone(x, y, z, p.a, p.b, p.r0, p.r1) : sdEllipsoid(x, y, z, p.a, p.b);
    d = smin(d, di, p.k);
  }
  return d;
}
/** rest-pose bounds (group space) */
export const BODY_BOX = new THREE.Box3(V3(-0.32, -0.5, -0.17), V3(0.32, 0.9, 0.74));

/** skin weights: the two nearest bones and the blend between them */
function skinOf(x: number, y: number, z: number): [number, number, number] {
  const best = new Map<number, { d: number; blend: number }>();
  for (const p of RIG.prims) {
    const d = p.kind === 'cone' ? sdRoundCone(x, y, z, p.a, p.b, p.r0, p.r1) : sdEllipsoid(x, y, z, p.a, p.b);
    const cur = best.get(p.bone);
    if (!cur || d < cur.d) best.set(p.bone, { d, blend: p.blend });
  }
  const arr = [...best.entries()].sort((a, b) => a[1].d - b[1].d);
  const [b1, i1] = arr[0];
  const [b2, i2] = arr[1] ?? arr[0];
  const blend = Math.min(i1.blend, i2.blend);
  const w = Math.min(1, Math.max(0.5, 0.5 + (i2.d - i1.d) / (2 * blend)));
  return [b1, b2, w];
}

/** how much a rest point takes part in the skull opening (0..1) */
function openW(x: number, y: number, z: number, outerOnly: boolean) {
  const q = V3((x - REST.headC.x) / REST.headR.x, (y - REST.headC.y) / REST.headR.y, (z - REST.headC.z) / REST.headR.z);
  const rr = q.length();
  if (y < REST.neck.y + 0.02 || rr > 1.6) return 0;
  const top = THREE.MathUtils.smoothstep(y, REST.neck.y + 0.02, REST.neck.y + 0.08);
  return top * (outerOnly ? THREE.MathUtils.smoothstep(rr, 0.5, 0.82) : 1);
}

/** the brain core that gets rewired */
const CORE = { c: LP.brain.clone().add(V3(0, 0.005, -0.005)), r: 0.056 };

// ---------------------------------------------------------------- shaders
const SKIN_GLSL = /* glsl */ `
  uniform mat4 uBones[${NB}];
  uniform float uOpen;
  uniform vec3 uHeadC, uHeadR;
  vec3 openD(vec3 p, float w){
    if(w <= 0.0 || uOpen <= 0.0) return p;
    // the skull's lattice lifts like a lid, hinged at the back of the head, baring the core
    vec3 q = p - uHeadC;
    float lid = w * smoothstep(-0.4 * uHeadR.y, 0.05 * uHeadR.y, q.y);
    vec3 piv = vec3(0.0, 0.3 * uHeadR.y, -0.95 * uHeadR.z);
    float th = -uOpen * 0.95 * lid;
    vec3 r = q - piv;
    float c = cos(th), sn = sin(th);
    r = vec3(r.x, c * r.y - sn * r.z, sn * r.y + c * r.z);
    return uHeadC + piv + r + vec3(0.0, uOpen * 0.03 * lid, 0.0);
  }
  vec3 skinP(vec3 p, vec4 sk){
    vec3 q = openD(p, sk.w);
    vec3 a = (uBones[int(sk.x + 0.5)] * vec4(q, 1.0)).xyz;
    vec3 b = (uBones[int(sk.y + 0.5)] * vec4(q, 1.0)).xyz;
    return mix(b, a, sk.z);
  }
  vec3 skinN(vec3 n, vec4 sk){
    vec3 a = mat3(uBones[int(sk.x + 0.5)]) * n;
    vec3 b = mat3(uBones[int(sk.y + 0.5)]) * n;
    return normalize(mix(b, a, sk.z));
  }
`;

const THREAD_VERT = /* glsl */ `
  attribute vec3 aA; attribute vec3 aB; attribute vec2 aR; attribute vec2 aS; attribute vec4 aInfo;
  attribute vec4 aSkA; attribute vec4 aSkB;
  uniform float uFront, uTime, uScaleR, uRewire, uCoreS;
  ${SKIN_GLSL}
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vAge; varying float vRand; varying float vThick; varying float vReg; varying float vBurn; varying float vBrain;
  uniform vec3 uBrain;
  void main(){
    float sA = aS.x, sB = aS.y;
    vBrain = exp(-length(aA - uBrain) / 0.05);
    float reg = aInfo.z;
    float front = uFront;
    float burn = 0.0;
    if(reg > 2.5){
      // the new section grows outward from the core centre with the rewire
      front = uRewire * (uCoreS + 0.02) * 1.15 - 0.01;
    } else if(reg > 1.5){
      // the old wiring snaps off strand by strand, flaring as it goes
      float cut = uRewire * 1.2 - 0.15 - aInfo.y * 0.9;
      burn = smoothstep(-0.12, 0.0, cut) * (1.0 - smoothstep(0.0, 0.05, cut));
      if(cut > 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    }
    float f = clamp((front - sA) / max(1e-4, sB - sA), 0.0, 1.0);
    if(f <= 0.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    float y = position.y;
    float sEnd = mix(sA, sB, f);
    float s = mix(sA, sEnd, y);
    vec3 A = skinP(aA, aSkA);
    vec3 Bf = skinP(aB, aSkB);
    vec3 B = mix(A, Bf, f);
    vec3 d = B - A; float len = max(length(d), 1e-6); vec3 t = d / len;
    vec3 up = abs(t.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 bx = normalize(cross(up, t)); vec3 by = cross(t, bx);
    float age = front - s;
    float r = mix(aR.x, aR.y, y) * uScaleR * (0.35 + 0.65 * smoothstep(0.0, 0.25, age));
    vec3 n = bx * position.x - by * position.z;
    vec3 p = mix(A, B, y) + n * r;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
    vS = s; vAge = age; vRand = aInfo.y; vThick = aInfo.x; vReg = reg; vBurn = burn;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const THREAD_FRAG = /* glsl */ `
  uniform float uTime, uGlow, uPulse, uRings;
  uniform vec3 uKey, uLine, uBase, uCher, uHot, uFog;
  uniform float uFogD;
  varying vec3 vW; varying vec3 vN; varying float vS; varying float vAge; varying float vRand; varying float vThick; varying float vReg; varying float vBurn; varying float vBrain;
  float lines(float f, float lit){
    float w = mix(0.05, 0.5, lit*lit);
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    return mix(L, w*0.8, smoothstep(0.35, 0.9, aa));
  }
  void main(){
    vec3 n = normalize(vN);
    if(!gl_FrontFacing) n = -n;
    vec3 v = normalize(cameraPosition - vW);
    float ndl = dot(n, uKey);
    float dif = clamp(ndl, 0.0, 1.0);
    float fres = 1.0 - clamp(dot(n, v), 0.0, 1.0);
    // the thick trunks are engraved bone-on-glass; the fine threads are pure light
    float L = lines(vS * uRings + vRand * 3.0, dif) * smoothstep(0.35, 0.8, vThick);
    vec3 col = mix(uBase, uLine * (0.03 + 1.2*dif*dif), L) * 0.6;
    float thin = 1.0 - smoothstep(0.2, 0.9, vThick);
    vec3 cher = uCher * (0.55 + 0.9*thin) * (0.45 + 0.55*fres);
    col += cher * uGlow * (0.6 + 1.6 * vBrain);
    col += uHot * vBrain * vBrain * uGlow * 0.9;
    // signals racing from the brain out along the nerves (soft glints, not dashes)
    float ph = vS * 5.0 - uTime * 2.4 + vRand * 5.0;
    float sig = pow(0.5 + 0.5*sin(ph), 10.0) * step(0.6, fract(vRand * 9.13 + floor(ph / 6.2831) * 0.37));
    col += mix(uCher, uHot, 0.6) * sig * uGlow * 0.9;
    // the growing tips run white-hot
    float tip = exp(-max(vAge, 0.0) / 0.05);
    col += mix(uCher, uHot, tip) * tip * 5.0;
    // the new section burns hot and ordered; the old one flares as it snaps
    if(vReg > 2.5) col = uBase + (uCher * 0.55 + uHot * (0.12 + 0.1*sin(uTime*9.0 + vRand*20.0))) * uGlow + uHot * tip * 1.5;
    col += uHot * vBurn * 3.0;
    col += uHot * uPulse * 1.5 * (0.5 + thin);
    float dist = length(cameraPosition - vW);
    col = mix(col, uFog, 1.0 - exp(-dist * uFogD));
    gl_FragColor = vec4(col, 1.0);
  }`;

const SHELL_VERT = /* glsl */ `
  attribute vec4 aSk; attribute float aS;
  ${SKIN_GLSL}
  varying vec3 vRest; varying vec3 vW; varying vec3 vN; varying float vS;
  void main(){
    vec3 p = skinP(position, aSk);
    vec3 n = skinN(normal, aSk);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * n); vRest = position; vS = aS;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const SHELL_FRAG = /* glsl */ `
  uniform float uFront, uGlow, uSkin, uTime, uPulse;
  uniform vec3 uCher, uHot;
  varying vec3 vRest; varying vec3 vW; varying vec3 vN; varying float vS;
  float line(float f, float w){
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.1;
    float L = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    // fade to the average when the lines get finer than a pixel (no moire)
    return mix(L, w, smoothstep(0.25, 0.7, aa));
  }
  void main(){
    float vis = smoothstep(vS - 0.01, vS + 0.03, uFront);
    if(vis <= 0.001) discard;
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    float fres = 1.0 - abs(dot(n, v));
    // contour rings (like the bar's engraved child) and a fainter woven cross-grid
    float ring = line(vRest.y * 86.0, 0.09);
    float gx = line(vRest.x * 39.0 + 0.5*sin(vRest.y*9.0), 0.07);
    float gz = line(vRest.z * 39.0, 0.07);
    float net = max(ring, 0.28 * max(gx, gz));
    float edge = exp(-max(uFront - vS, 0.0) / 0.035);
    vec3 col = uCher * net * (0.12 + 1.15 * pow(fres, 1.6)) * uSkin;
    col += uCher * pow(fres, 3.0) * 0.16 * uSkin;
    col += uHot * edge * net * 3.0;
    col += uHot * uPulse * net * 0.6;
    gl_FragColor = vec4(col * uGlow * vis, 1.0);
  }`;

const SPARK_VERT = /* glsl */ `
  attribute float aS; attribute float aSeed; attribute float aKind; attribute vec4 aSk;
  uniform float uTime, uFront, uScale, uFocus, uCoC, uPxH, uAct, uGlow, uPulse;
  uniform mat4 uBaseView, uBaseProj;
  ${SKIN_GLSL}
  varying float vA; varying float vSoft; varying float vHot;
  float h11(float n){ return fract(sin(n*127.1 + 311.7)*43758.5453); }
  void main(){
    vec3 p = skinP(position, aSk);
    vec4 mv = uBaseView * modelMatrix * vec4(p, 1.0);
    gl_Position = uBaseProj * mv;
    float z = max(0.02, -mv.z);
    float bright = 0.0; float hot = 0.0;
    if(aKind < 0.5){
      float d = uFront - aS;
      bright = 7.0 * exp(-abs(d) / 0.03) * step(-0.01, d);
      hot = 1.0;
    } else {
      float alive = step(aS, uFront);
      float w1 = pow(0.5 + 0.5*cos(6.2831*(aS/0.35 - uTime*0.55 + aSeed*0.15)), 12.0);
      float fl = step(0.95, h11(aSeed*91.7 + floor(uTime*10.0 + aSeed*3.0)));
      bright = uAct * alive * (0.15 + 0.9*w1 + 1.8*fl) * (0.4 + 0.6*h11(aSeed*13.1)) * (uGlow + uPulse);
      hot = fl;
    }
    float wscale = length(modelMatrix[0].xyz);
    float core = uScale * (0.6 + 0.8*aSeed) * uPxH * 0.0011 * wscale / z;
    float coc = uCoC * abs(1.0/z - 1.0/uFocus);
    float size = max(core, coc);
    gl_PointSize = clamp(size, 1.0, 120.0);
    vA = bright * clamp((core*core)/(size*size), 0.01, 1.0);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    vHot = hot;
    if(bright < 0.002) { vA = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }
  }`;
const SPARK_FRAG = /* glsl */ `
  uniform vec3 uCher, uHot;
  varying float vA; varying float vSoft; varying float vHot;
  void main(){
    vec2 c = gl_PointCoord - 0.5; float r = sqrt(dot(c,c))*2.0; if(r > 1.0) discard;
    float fall = mix(exp(-r*r*4.0), 0.85 + 0.15*smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
    gl_FragColor = vec4(mix(uCher*1.3, uHot*1.2, vHot) * vA * fall, 1.0);
  }`;

// ---------------------------------------------------------------- the player
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _inv = new THREE.Matrix4();

/** scale by k along a unit axis (identity across it) */
function axisScale(d: THREE.Vector3, k: number) {
  const m = new THREE.Matrix4();
  if (k === 1) return m;
  const e = k - 1;
  m.set(
    1 + e * d.x * d.x, e * d.x * d.y, e * d.x * d.z, 0,
    e * d.y * d.x, 1 + e * d.y * d.y, e * d.y * d.z, 0,
    e * d.z * d.x, e * d.z * d.y, 1 + e * d.z * d.z, 0,
    0, 0, 0, 1,
  );
  return m;
}

function rotAbout(pivot: THREE.Vector3, axis: THREE.Vector3, ang: number, out = new THREE.Matrix4()) {
  out.makeTranslation(pivot.x, pivot.y, pivot.z);
  _m2.makeRotationAxis(axis, ang);
  out.multiply(_m2);
  _m2.makeTranslation(-pivot.x, -pivot.y, -pivot.z);
  return out.multiply(_m2);
}

export class LightPlayer {
  readonly group = new THREE.Group();
  readonly threads: THREE.Mesh;
  readonly shell: THREE.Mesh;
  readonly sparks: THREE.Points;
  readonly tree: Tree;
  /** the growth front's full length (reveal 1 = this) */
  readonly maxS: number;
  /** bone matrices (rest space -> group space), shared by all three materials */
  readonly bones: THREE.Matrix4[] = Array.from({ length: NB }, () => new THREE.Matrix4());
  private readonly U = {
    uBones: { value: this.bones },
    uOpen: { value: 0 },
    uHeadC: { value: REST.headC.clone() },
    uHeadR: { value: REST.headR.clone() },
    uFront: { value: 1e9 },
    uTime: { value: 0 },
    uGlow: { value: 1 },
    uPulse: { value: 0 },
    uRewire: { value: 0 },
    uSkin: { value: 1 },
    uCher: { value: new THREE.Color(0.24, 0.48, 1.6) },
    uHot: { value: new THREE.Color(0.85, 0.93, 1.25) },
  };
  private gripW = { R: new THREE.Vector3(), L: new THREE.Vector3() };
  private handQ = { R: new THREE.Quaternion(), L: new THREE.Quaternion() };
  private headW = new THREE.Vector3();
  /** how far each arm is stretched (1 = natural length) after the last update */
  readonly stretchOf = { R: 1, L: 1 };

  constructor(lens: Record<string, THREE.IUniform>, o: { seed?: number } = {}) {
    const seed = o.seed ?? 3;
    const t0 = performance.now();
    // ---- attractors: the volume, a band under the skin (so the threads draw the silhouette), and a dense brain
    const inside = (x: number, y: number, z: number) => bodySDF(x, y, z) < -0.008;
    const band = (x: number, y: number, z: number) => {
      const d = bodySDF(x, y, z);
      return d < -0.004 && d > -0.022;
    };
    const hb = new THREE.Box3(REST.headC.clone().sub(REST.headR), REST.headC.clone().add(REST.headR));
    const inHead = (x: number, y: number, z: number) => sdEllipsoid(x, y, z, REST.headC, REST.headR) < -0.012;
    const parts = [scatter(5200, BODY_BOX, inside, seed), scatter(5200, BODY_BOX, band, seed + 1), scatter(4200, hb, inHead, seed + 2)];
    const att = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let off = 0;
    for (const p of parts) {
      att.set(p, off);
      off += p.length;
    }
    const tree = colonize({
      attractors: att,
      roots: [[CORE.c.x, CORE.c.y, CORE.c.z]],
      influence: 0.085,
      kill: 0.017,
      step: 0.0105,
      maxNodes: 50000,
      maxIter: 900,
      jitter: 0.25,
      seed,
      rTip: 0.0008,
      rMax: 0.0072,
      rExp: 2.4,
      smooth: 2,
      maxChildren: 3,
    });
    this.tree = tree;
    this.maxS = tree.maxS;
    // ---- segments: the tree, lattice cross-links between neighbouring branches, and the new core section
    type Seg = { a: number[]; b: number[]; ra: number; rb: number; sa: number; sb: number; reg: number; thick: number };
    const segs: Seg[] = [];
    let maxR = 1e-6;
    for (let i = 0; i < tree.n; i++) maxR = Math.max(maxR, tree.r[i]);
    const P = (i: number) => [tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2]];
    const inCore = (p: number[]) => Math.hypot(p[0] - CORE.c.x, p[1] - CORE.c.y, p[2] - CORE.c.z) < CORE.r;
    for (let i = 0; i < tree.n; i++) {
      const p = tree.parent[i];
      if (p < 0) continue;
      const a = P(p);
      const b = P(i);
      segs.push({ a, b, ra: tree.nChild[p] > 1 ? tree.r[i] : tree.r[p], rb: tree.r[i], sa: tree.s[p], sb: tree.s[i], reg: inCore(a) && inCore(b) ? 2 : 0, thick: Math.sqrt(tree.r[i] / maxR) });
    }
    // cross-links: a woven lattice, not just a tree
    const cell = 0.03;
    const grid = new Map<string, number[]>();
    const gk = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    for (let i = 0; i < tree.n; i++) {
      const k = gk(tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2]);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      arr.push(i);
    }
    for (let i = 0; i < tree.n; i += 5) {
      if (hashN(i * 1.91 + seed) > 0.55) continue;
      const [x, y, z] = P(i);
      let best = -1;
      let bd = 1e9;
      const want = 0.012 + 0.016 * hashN(i * 3.3);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const arr = grid.get(`${Math.floor(x / cell) + dx},${Math.floor(y / cell) + dy},${Math.floor(z / cell) + dz}`);
            if (!arr) continue;
            for (const j of arr) {
              if (j === i || tree.parent[j] === i || tree.parent[i] === j) continue;
              if (Math.abs(tree.s[j] - tree.s[i]) < 0.08) continue; // a different branch, not a sibling
              const d = Math.hypot(tree.pos[j * 3] - x, tree.pos[j * 3 + 1] - y, tree.pos[j * 3 + 2] - z);
              const e = Math.abs(d - want);
              if (d > 0.006 && d < 0.034 && e < bd) {
                bd = e;
                best = j;
              }
            }
          }
      if (best < 0) continue;
      const a = P(i);
      const b = P(best);
      const s = Math.max(tree.s[i], tree.s[best]);
      segs.push({ a, b, ra: 0.0006, rb: 0.0006, sa: s, sb: s + 0.01, reg: inCore(a) && inCore(b) ? 2 : 0, thick: 0 });
    }
    // the new section: an ordered lattice (a redesign, not more of the same)
    const g = 0.0125;
    const nodes: number[][] = [];
    const idx = new Map<string, number>();
    const n = Math.ceil(CORE.r / g);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (let k = -n; k <= n; k++) {
          const p = [CORE.c.x + i * g, CORE.c.y + j * g, CORE.c.z + k * g];
          if (Math.hypot(i, j, k) * g > CORE.r * 0.92) continue;
          idx.set(`${i},${j},${k}`, nodes.length);
          nodes.push([...p, Math.hypot(i, j, k) * g, i, j, k]);
        }
    let coreS = 0;
    for (const p of nodes) {
      const [x, y, z, s, i, j, k] = p;
      coreS = Math.max(coreS, s);
      for (const [di, dj, dk] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
        const q = idx.get(`${i + di},${j + dj},${k + dk}`);
        if (q === undefined) continue;
        const o2 = nodes[q];
        const s0 = Math.min(s, o2[3]);
        const s1 = Math.max(s, o2[3]) + 1e-3;
        const near = s <= o2[3];
        segs.push({ a: near ? [x, y, z] : [o2[0], o2[1], o2[2]], b: near ? [o2[0], o2[1], o2[2]] : [x, y, z], ra: 0.0011, rb: 0.0011, sa: s0, sb: s1, reg: 3, thick: 0.3 });
      }
    }
    // ---- instanced thread mesh
    const base = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    base.translate(0, 0.5, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.getAttribute('position'));
    const N = segs.length;
    const aA = new Float32Array(N * 3);
    const aB = new Float32Array(N * 3);
    const aR = new Float32Array(N * 2);
    const aS = new Float32Array(N * 2);
    const aInfo = new Float32Array(N * 4);
    const aSkA = new Float32Array(N * 4);
    const aSkB = new Float32Array(N * 4);
    segs.forEach((s, k) => {
      aA.set(s.a, k * 3);
      aB.set(s.b, k * 3);
      aR.set([s.ra, s.rb], k * 2);
      aS.set([s.sa, s.sb], k * 2);
      aInfo.set([s.thick, hashN(k * 1.37 + 0.5), s.reg, 0], k * 4);
      const ka = skinOf(s.a[0], s.a[1], s.a[2]);
      const kb = skinOf(s.b[0], s.b[1], s.b[2]);
      const outer = s.reg < 2;
      aSkA.set([...ka, openW(s.a[0], s.a[1], s.a[2], outer)], k * 4);
      aSkB.set([...kb, openW(s.b[0], s.b[1], s.b[2], outer)], k * 4);
    });
    geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 3));
    geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 3));
    geo.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 2));
    geo.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 2));
    geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
    geo.setAttribute('aSkA', new THREE.InstancedBufferAttribute(aSkA, 4));
    geo.setAttribute('aSkB', new THREE.InstancedBufferAttribute(aSkB, 4));
    geo.instanceCount = N;
    const U = this.U;
    const tmat = new THREE.ShaderMaterial({
      vertexShader: THREAD_VERT,
      fragmentShader: THREAD_FRAG,
      uniforms: {
        ...U,
        uScaleR: { value: 1 },
        uCoreS: { value: coreS },
        uBrain: { value: CORE.c.clone() },
        uRings: { value: 160 },
        uKey: { value: V3(-0.55, 0.75, 0.4).normalize() },
        uLine: { value: new THREE.Color(0xece6d8) },
        uBase: { value: new THREE.Color(0x010204) },
        uFog: { value: new THREE.Color(0.002, 0.003, 0.006) },
        uFogD: { value: 0.01 },
      },
    });
    this.threads = new THREE.Mesh(geo, tmat);
    this.threads.frustumCulled = false;
    this.group.add(this.threads);

    // ---- the lattice skin: the body surface, meshed once, skinned like the threads
    const sg = polygonize(bodySDF, BODY_BOX, 0.0062);
    const sp = sg.getAttribute('position') as THREE.BufferAttribute;
    const nv = sp.count;
    const sk = new Float32Array(nv * 4);
    const sS = new Float32Array(nv);
    // reveal each skin vertex with the nearest thread node
    const cell2 = 0.025;
    const ng = new Map<string, number[]>();
    for (let i = 0; i < tree.n; i++) {
      const k = `${Math.floor(tree.pos[i * 3] / cell2)},${Math.floor(tree.pos[i * 3 + 1] / cell2)},${Math.floor(tree.pos[i * 3 + 2] / cell2)}`;
      let arr = ng.get(k);
      if (!arr) ng.set(k, (arr = []));
      arr.push(i);
    }
    const memo = new Map<string, number>();
    for (let v = 0; v < nv; v++) {
      const x = sp.getX(v);
      const y = sp.getY(v);
      const z = sp.getZ(v);
      // vertices repeat (non-indexed): reuse the first copy's skin and reveal
      const key = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`;
      const seen = memo.get(key);
      if (seen !== undefined) {
        sk.set(sk.subarray(seen * 4, seen * 4 + 4), v * 4);
        sS[v] = sS[seen];
        continue;
      }
      memo.set(key, v);
      const w = skinOf(x, y, z);
      sk.set([w[0], w[1], w[2], openW(x, y, z, false)], v * 4);
      let bs = tree.maxS;
      let bd = 1e9;
      const cx = Math.floor(x / cell2);
      const cy = Math.floor(y / cell2);
      const cz = Math.floor(z / cell2);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const arr = ng.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!arr) continue;
            for (const i of arr) {
              const d = (tree.pos[i * 3] - x) ** 2 + (tree.pos[i * 3 + 1] - y) ** 2 + (tree.pos[i * 3 + 2] - z) ** 2;
              if (d < bd) {
                bd = d;
                bs = tree.s[i];
              }
            }
          }
      sS[v] = bs + Math.sqrt(bd);
    }
    sg.setAttribute('aSk', new THREE.BufferAttribute(sk, 4));
    sg.setAttribute('aS', new THREE.BufferAttribute(sS, 1));
    const smat = new THREE.ShaderMaterial({
      vertexShader: SHELL_VERT,
      fragmentShader: SHELL_FRAG,
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.shell = new THREE.Mesh(sg, smat);
    this.shell.frustumCulled = false;
    this.shell.renderOrder = 2;
    this.group.add(this.shell);

    // ---- sparks: tip sparks on the growth front + activations firing along the threads
    const tips: number[] = [];
    for (let i = 0; i < tree.n; i++) if (tree.nChild[i] === 0 || i % 3 === 0) tips.push(i);
    const nAct = 9000;
    const NP = tips.length + nAct;
    const pos = new Float32Array(NP * 3);
    const pS = new Float32Array(NP);
    const pSeed = new Float32Array(NP);
    const pKind = new Float32Array(NP);
    const pSk = new Float32Array(NP * 4);
    let k = 0;
    const put = (x: number, y: number, z: number, s: number, kind: number, sd: number) => {
      pos.set([x, y, z], k * 3);
      pS[k] = s;
      pSeed[k] = sd;
      pKind[k] = kind;
      const w = skinOf(x, y, z);
      pSk.set([w[0], w[1], w[2], openW(x, y, z, true)], k * 4);
      k++;
    };
    for (const i of tips) put(tree.pos[i * 3], tree.pos[i * 3 + 1], tree.pos[i * 3 + 2], tree.s[i], 0, hashN(i * 0.71 + 3.3));
    for (let j = 0; j < nAct; j++) {
      let i = 1 + Math.floor(hashN(j * 1.13 + 7.7) * (tree.n - 1));
      if (tree.parent[i] < 0) i = 1;
      const p = Math.max(0, tree.parent[i]);
      const u = hashN(j * 2.31 + 1.1);
      put(
        tree.pos[p * 3] + (tree.pos[i * 3] - tree.pos[p * 3]) * u,
        tree.pos[p * 3 + 1] + (tree.pos[i * 3 + 1] - tree.pos[p * 3 + 1]) * u,
        tree.pos[p * 3 + 2] + (tree.pos[i * 3 + 2] - tree.pos[p * 3 + 2]) * u,
        tree.s[p] + (tree.s[i] - tree.s[p]) * u,
        1,
        hashN(j * 0.37 + 9.9),
      );
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('aS', new THREE.BufferAttribute(pS, 1));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
    pg.setAttribute('aKind', new THREE.BufferAttribute(pKind, 1));
    pg.setAttribute('aSk', new THREE.BufferAttribute(pSk, 4));
    const pmat = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      uniforms: { ...lens, ...U, uScale: { value: 1 }, uAct: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sparks = new THREE.Points(pg, pmat);
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 3;
    this.group.add(this.sparks);
    this.update({});
    console.info(`[lightplayer] ${tree.n} nodes, ${N} threads, ${nv / 3} skin tris, ${NP} sparks, ${(performance.now() - t0).toFixed(0)} ms`);
  }

  /** world position of a hand's grip point (valid after update) */
  grip(side: Side, out = new THREE.Vector3()) {
    return out.copy(this.gripW[side]);
  }
  /** world orientation of a hand (+z along the fingers, +y back of the hand) */
  handQuat(side: Side, out = new THREE.Quaternion()) {
    return out.copy(this.handQ[side]);
  }
  /** world position of the head centre (the brain) */
  head(out = new THREE.Vector3()) {
    return out.copy(this.headW);
  }

  /** pose the figure (call once per sub-frame) */
  update(p: LightPose) {
    const U = this.U;
    U.uTime.value = p.t ?? 0;
    U.uFront.value = (p.reveal ?? 1) >= 1 ? 1e9 : (p.reveal ?? 1) * (this.maxS + 0.04) - 0.02;
    U.uGlow.value = p.glow ?? 1;
    U.uPulse.value = p.pulse ?? 0;
    U.uOpen.value = p.open ?? 0;
    U.uRewire.value = p.rewire ?? 0;
    U.uSkin.value = p.skin ?? 1;
    this.group.updateWorldMatrix(true, false);
    _inv.copy(this.group.matrixWorld).invert();
    const M = this.bones;
    M[B.root].identity();
    // torso
    const sp = M[B.spine];
    sp.makeTranslation(REST.spine.x, REST.spine.y, REST.spine.z);
    _m.makeRotationFromEuler(new THREE.Euler(p.lean ?? 0, p.twist ?? 0, 0, 'YXZ'));
    sp.multiply(_m);
    _m.makeTranslation(-REST.spine.x, -REST.spine.y, -REST.spine.z);
    sp.multiply(_m);
    // head
    let hy = p.headYaw ?? 0;
    let hp = p.headPitch ?? 0;
    if (p.look && (p.lookAmt ?? 1) > 0) {
      const neckW = REST.neck.clone().applyMatrix4(sp);
      const L = p.look.clone().applyMatrix4(_inv).sub(neckW);
      const a = p.lookAmt ?? 1;
      const ly = Math.atan2(L.x, L.z) - (p.twist ?? 0);
      const lp = Math.atan2(-L.y, Math.hypot(L.x, L.z)) - (p.lean ?? 0);
      hy = THREE.MathUtils.lerp(hy, ly, a);
      hp = THREE.MathUtils.lerp(hp, lp, a);
    }
    const hd = M[B.head];
    hd.copy(sp);
    _m.makeTranslation(REST.neck.x, REST.neck.y, REST.neck.z);
    hd.multiply(_m);
    _m.makeRotationFromEuler(new THREE.Euler(THREE.MathUtils.clamp(hp, -0.7, 0.9), THREE.MathUtils.clamp(hy, -1.2, 1.2), 0, 'YXZ'));
    hd.multiply(_m);
    _m.makeTranslation(-REST.neck.x, -REST.neck.y, -REST.neck.z);
    hd.multiply(_m);
    this.headW.copy(REST.headC).applyMatrix4(hd).applyMatrix4(this.group.matrixWorld);
    this.arm('R', p.armR ?? {});
    this.arm('L', p.armL ?? {});
  }

  private arm(side: Side, a: ArmPose) {
    const M = this.bones;
    const A = ARM[side];
    const r = SR[side];
    const H = RIG.hands[side];
    const sp = M[B.spine];
    const S = r.shoulder.clone().applyMatrix4(sp);
    const la = r.elbow.distanceTo(r.shoulder);
    const lb = r.wrist.distanceTo(r.elbow);
    const amt = THREE.MathUtils.clamp(a.amt ?? 0, 0, 1);
    const wrist = (a.wrist ?? 0) * amt;
    const roll = (a.roll ?? 0) * amt;
    // the rest grip point rides with the torso
    const restGrip = H.grip.clone().applyMatrix4(sp);
    const goal = a.target && amt > 0 ? restGrip.clone().lerp(a.target.clone().applyMatrix4(_inv), amt) : restGrip;
    const s = side === 'R' ? -1 : 1;
    const pole = V3(0.35 * s, -1, -0.25).normalize();
    // rest frames
    const dU0 = r.elbow.clone().sub(r.shoulder).normalize();
    const dF0 = r.wrist.clone().sub(r.elbow).normalize();
    const n0 = new THREE.Vector3().crossVectors(dU0, dF0).normalize();
    const F0u = new THREE.Matrix4().makeBasis(dU0, n0, new THREE.Vector3().crossVectors(dU0, n0));
    const F0f = new THREE.Matrix4().makeBasis(dF0, n0, new THREE.Vector3().crossVectors(dF0, n0));
    let W = goal.clone();
    const handLocal = H.grip.clone().sub(r.wrist); // grip offset from the wrist (rest space)
    let E = new THREE.Vector3();
    let Ru = new THREE.Matrix4();
    let Rf = new THREE.Matrix4();
    const Mh = new THREE.Matrix4();
    const maxStretch = a.maxStretch ?? 1;
    let stretch = 1;
    for (let it = 0; it < 3; it++) {
      // place the wrist so the grip lands on the goal (using last iteration's hand rotation)
      if (it > 0) {
        const off = handLocal.clone().applyMatrix4(_m.copy(Mh).setPosition(0, 0, 0));
        W = goal.clone().sub(off);
      }
      const D = W.clone().sub(S);
      // beyond reach, the arm of light stretches (both segments, evenly) instead of falling short
      stretch = THREE.MathUtils.clamp(D.length() / ((la + lb) * 0.97), 1, maxStretch);
      const sa = la * stretch;
      const sb = lb * stretch;
      const d = THREE.MathUtils.clamp(D.length(), Math.abs(sa - sb) + 1e-3, (sa + sb) * 0.97);
      const u = D.normalize();
      const x = (sa * sa - sb * sb + d * d) / (2 * d);
      const h = Math.sqrt(Math.max(0, sa * sa - x * x));
      const v = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
      E = S.clone().addScaledVector(u, x).addScaledVector(v, h);
      const Wc = S.clone().addScaledVector(u, d);
      const dU = E.clone().sub(S).normalize();
      const dF = Wc.clone().sub(E).normalize();
      const n = new THREE.Vector3().crossVectors(dU, dF).normalize();
      const F1u = new THREE.Matrix4().makeBasis(dU, n, new THREE.Vector3().crossVectors(dU, n));
      const F1f = new THREE.Matrix4().makeBasis(dF, n, new THREE.Vector3().crossVectors(dF, n));
      Ru = F1u.multiply(F0u.clone().transpose());
      Rf = F1f.multiply(F0f.clone().transpose());
      // upper arm: T(S) Ru Stretch(dU0) T(-shoulder_rest)
      M[A.ua].makeTranslation(S.x, S.y, S.z).multiply(Ru).multiply(axisScale(dU0, stretch)).multiply(_m.makeTranslation(-r.shoulder.x, -r.shoulder.y, -r.shoulder.z));
      M[A.fa].makeTranslation(E.x, E.y, E.z).multiply(Rf).multiply(axisScale(dF0, stretch)).multiply(_m.makeTranslation(-r.elbow.x, -r.elbow.y, -r.elbow.z));
      // hand (unstretched): at the wrist, turned like the forearm, then roll and wrist flex
      Mh.makeTranslation(Wc.x, Wc.y, Wc.z).multiply(Rf).multiply(_m.makeTranslation(-r.wrist.x, -r.wrist.y, -r.wrist.z));
      Mh.multiply(rotAbout(r.wrist, H.foreDir, roll * (side === 'R' ? 1 : -1))).multiply(rotAbout(r.wrist, H.xH, wrist));
    }
    this.stretchOf[side] = stretch;
    M[A.hd].copy(Mh);
    const grip = THREE.MathUtils.clamp(a.grip ?? 0.15, 0, 1);
    H.fingers.forEach((f, i) => {
      const k0 = grip * f.maxCurl[0] * f.sign;
      const k1 = grip * f.maxCurl[1] * f.sign;
      M[f.bones[0]].copy(Mh).multiply(rotAbout(f.pivots[0], f.axis, k0));
      M[f.bones[1]].copy(M[f.bones[0]]).multiply(rotAbout(f.pivots[1], f.axis, k1 * (i === 0 ? 0.8 : 1)));
    });
    this.gripW[side].copy(H.grip).applyMatrix4(Mh).applyMatrix4(this.group.matrixWorld);
    _m.copy(this.group.matrixWorld).multiply(Mh).multiply(H.rot);
    _m.decompose(_v, _q, new THREE.Vector3());
    this.handQ[side].copy(_q);
  }
}
