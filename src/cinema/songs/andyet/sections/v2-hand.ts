import * as THREE from 'three';
import { meshSDF, smin, cone, roundBox, ellipsoid, clamp } from './v2-sdf.ts';
import { brassMat, KEY_DIR } from './v2-world.ts';

/**
 * Shot 8 of verse 2: THE NERVE FAN ("find the nerve for your hand / Zillion
 * wrong twitches, you pick the right one. Understand?"). Book, Ch. 1: "The
 * vast majority of possible nerve-firing patterns would result in wild
 * twitches and jerks—it would look like you were having a seizure… your
 * brain… [is] selecting one-in-a-zillion patterns of nerve impulses that
 * contract your muscles in the right way to turn the steering wheel."
 *
 * One sculpted hand (an SDF polygonised at setup, skinned to 16 bones) grips a
 * steering wheel; its nerves light from the wrist to the fingertips. Then
 * hundreds of ghost copies of it, red-ink sketches, twitch wildly (each finger
 * on its own noise); on "right" they all collapse onto the one hand, which
 * turns the wheel smoothly. Bone matrices for every copy go to the GPU in a
 * float texture each sub-frame (pure function of time: noise seeded per copy).
 */

const NB = 16;
type V3 = [number, number, number];
interface Finger { mcp: V3; len: V3; r: [number, number, number, number]; yaw: number; pitch: number }
const FINGERS: Finger[] = [
  { mcp: [0.42, 0.012, -0.112], len: [0.2, 0.12, 0.088], r: [0.044, 0.039, 0.034, 0.028], yaw: 0.07, pitch: 0 },
  { mcp: [0.44, 0.014, -0.037], len: [0.225, 0.138, 0.098], r: [0.046, 0.04, 0.035, 0.029], yaw: 0.0, pitch: 0 },
  { mcp: [0.425, 0.01, 0.04], len: [0.21, 0.128, 0.094], r: [0.044, 0.038, 0.033, 0.027], yaw: -0.05, pitch: 0 },
  { mcp: [0.385, 0.002, 0.112], len: [0.16, 0.1, 0.084], r: [0.038, 0.033, 0.029, 0.024], yaw: -0.13, pitch: 0 },
  // thumb: from the base of the palm, toward the index side and down
  { mcp: [0.07, -0.035, -0.105], len: [0.17, 0.12, 0.095], r: [0.058, 0.046, 0.039, 0.031], yaw: 0.42, pitch: -0.55 },
];

/** rest-pose joint chain for each finger: 4 points along its rest direction */
function restChain(f: Finger) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, f.yaw, f.pitch, 'YZX'));
  const dir = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const pts = [new THREE.Vector3(...f.mcp)];
  for (let k = 0; k < 3; k++) pts.push(pts[k].clone().addScaledVector(dir, f.len[k]));
  return { pts, q };
}
const CHAINS = FINGERS.map(restChain);

/** the hand's SDF (rest pose, palm down, fingers along +x, wrist at the origin) */
function handSDF(x: number, y: number, z: number) {
  let d = roundBox(x, y, z, 0.215, -0.002, 0.0, 0.21, 0.046 - 0.012 * clamp(x / 0.4, 0, 1), 0.152, 0.04);
  d = smin(d, ellipsoid(x, y, z, 0.13, -0.03, -0.095, 0.13, 0.052, 0.075), 0.05);
  d = smin(d, cone(x, y, z, -0.52, 0, 0, -0.02, 0, 0, 0.098, 0.074), 0.07);
  for (let f = 0; f < 5; f++) {
    const { pts } = CHAINS[f];
    const r = FINGERS[f].r;
    let fd = 1e9;
    for (let k = 0; k < 3; k++) fd = smin(fd, cone(x, y, z, pts[k].x, pts[k].y, pts[k].z, pts[k + 1].x, pts[k + 1].y, pts[k + 1].z, r[k], r[k + 1]), 0.012);
    d = smin(d, fd, f === 4 ? 0.05 : 0.028);
  }
  return d;
}

/** distance from p to segment ab, and the parameter along it */
function segParam(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = b.clone().sub(a);
  const t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
  return { d: p.distanceTo(a.clone().addScaledVector(ab, t)), t };
}

/** bone index for finger f, segment k (0..2): 1 + f*3 + k; bone 0 is the palm and forearm */
const BI = (f: number, k: number) => 1 + f * 3 + k;

function buildHandGeometry(res = 150) {
  const g = meshSDF(handSDF, { x: -0.56, y: -0.14, z: -0.42 }, { x: 0.96, y: 0.12, z: 0.22 }, res);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const n = pos.count;
  const bone = new Float32Array(n * 2);
  const wt = new Float32Array(n);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i);
    let best = 0, bestD = roundBox(p.x, p.y, p.z, 0.215, -0.002, 0.0, 0.21, 0.046, 0.152, 0.04) + 0.012;
    bestD = Math.min(bestD, cone(p.x, p.y, p.z, -0.52, 0, 0, -0.02, 0, 0, 0.098, 0.074));
    if (p.x < 0.3) bestD = Math.min(bestD, ellipsoid(p.x, p.y, p.z, 0.13, -0.03, -0.095, 0.13, 0.052, 0.075) + 0.01);
    let bestT = 0;
    for (let f = 0; f < 5; f++) {
      const { pts } = CHAINS[f];
      for (let k = 0; k < 3; k++) {
        const sp = segParam(p, pts[k], pts[k + 1]);
        const d = sp.d - FINGERS[f].r[k] * (1 - sp.t) - FINGERS[f].r[k + 1] * sp.t;
        if (d < bestD) {
          bestD = d;
          best = BI(f, k);
          bestT = sp.t;
        }
      }
    }
    let other = best, w = 0;
    if (best > 0) {
      const f = Math.floor((best - 1) / 3), k = (best - 1) % 3;
      if (bestT < 0.3) {
        other = k === 0 ? 0 : best - 1;
        w = 0.5 * (1 - bestT / 0.3);
      } else if (bestT > 0.7 && k < 2) {
        other = best + 1;
        w = 0.5 * ((bestT - 0.7) / 0.3);
      }
      void f;
    } else {
      // palm vertices near a knuckle bend a little with that finger
      for (let f = 0; f < 5; f++) {
        const d = p.distanceTo(CHAINS[f].pts[0]);
        const R = f === 4 ? 0.09 : 0.07;
        if (d < R) {
          const ww = 0.5 * (1 - d / R);
          if (ww > w) {
            w = ww;
            other = BI(f, 0);
          }
        }
      }
    }
    bone[i * 2] = best;
    bone[i * 2 + 1] = other;
    wt[i] = w;
  }
  g.setAttribute('aBone', new THREE.BufferAttribute(bone, 2));
  g.setAttribute('aW', new THREE.BufferAttribute(wt, 1));
  return g;
}

/** a hand pose: per finger [flex0, flex1, flex2] and a spread; plus the root transform */
export interface HandPose {
  flex: number[][];
  spread: number[];
  root: THREE.Matrix4;
}

const _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _r = new THREE.Matrix4();
/** rest⁻¹ for every finger bone (constant): rest_k = T(joint_k) · R(rest yaw/pitch) */
const REST_INV = CHAINS.map(({ pts, q }) => [0, 1, 2].map((k) => new THREE.Matrix4().makeRotationFromQuaternion(q).premultiply(new THREE.Matrix4().makeTranslation(pts[k].x, pts[k].y, pts[k].z)).invert()));
const _q = new THREE.Quaternion();
const AX_Z = new THREE.Vector3(0, 0, 1), AX_Y = new THREE.Vector3(0, 1, 0);
// the thumb flexes across the palm, about a tilted axis
const AX_THUMB = new THREE.Vector3(0.15, 0.25, 0.95).normalize();
/** write the 16 skinning matrices (pose · rest⁻¹) for one hand into out at row `row` */
function writeBones(P: HandPose, out: Float32Array, row: number) {
  const base = row * NB * 16;
  // bone 0: the root (rest frame = identity)
  out.set(P.root.elements, base);
  for (let f = 0; f < 5; f++) {
    const { pts, q } = CHAINS[f];
    // the chain's pose frame: root · T(mcp) · R(rest yaw/pitch) · R(spread)
    _m.copy(P.root).multiply(_t.makeTranslation(pts[0].x, pts[0].y, pts[0].z)).multiply(_r.makeRotationFromQuaternion(q));
    _m.multiply(_r.makeRotationFromQuaternion(_q.setFromAxisAngle(AX_Y, P.spread[f])));
    for (let k = 0; k < 3; k++) {
      const ax = f === 4 ? AX_THUMB : AX_Z;
      _m.multiply(_r.makeRotationFromQuaternion(_q.setFromAxisAngle(ax, -P.flex[f][k])));
      // skin matrix = pose_k · rest_k⁻¹
      const sk = _t.copy(_m).multiply(REST_INV[f][k]);
      out.set(sk.elements, base + BI(f, k) * 16);
      // advance to the next joint along the (posed) segment
      _m.multiply(_r.makeTranslation(FINGERS[f].len[k], 0, 0));
    }
  }
}

const SKIN_VERT = /* glsl */ `
  uniform highp sampler2D uBones;
  attribute vec2 aBone; attribute float aW; attribute float aInst;
  mat4 boneM(int b, int row){
    return mat4(texelFetch(uBones, ivec2(b*4, row), 0), texelFetch(uBones, ivec2(b*4+1, row), 0), texelFetch(uBones, ivec2(b*4+2, row), 0), texelFetch(uBones, ivec2(b*4+3, row), 0));
  }
`;
const SKIN_MAIN = /* glsl */ `
  int row = int(aInst + 0.5);
  mat4 M0 = boneM(int(aBone.x + 0.5), row), M1 = boneM(int(aBone.y + 0.5), row);
  vec4 sp = mix(M0 * vec4(position, 1.0), M1 * vec4(position, 1.0), aW);
  vec3 sn = normalize(mix(mat3(M0) * normal, mat3(M1) * normal, aW));
`;

export interface HandSet {
  root: THREE.Group;
  /** the wheel turn (radians) and every hand's pose, for time t */
  pose(p: HandSetPose): void;
  /** a point on the hand (world) for the HUD: 'wrist' | 'tips' */
  at: { wrist: THREE.Vector3; knuckles: THREE.Vector3; wheel: THREE.Vector3 };
}
export interface HandSetPose {
  t: number;
  /** the wheel's turn (rad) */
  turn: number;
  /** nerves: light travels from the wrist to the fingertips 0..1, overall glow 0..1 */
  nerveFront: number;
  nerve: number;
  /** ghosts: how many are out (0..1), how wild (0..1), how collapsed onto the hand (0 wild … 1 merged) */
  ghosts: number;
  wild: number;
  merge: number;
}

const HS = 0.34; // hand units → world
const WHEEL_R = 0.56; // in hand units
const TUBE = 0.068; // rim tube radius, hand units
const NG = 16;

export function buildHand(): HandSet {
  const root = new THREE.Group();
  root.name = 'v2-hand';
  const geo = buildHandGeometry(150);
  // bone texture: row 0 the real hand, rows 1..NG the ghosts
  const rows = NG + 1;
  const boneData = new Float32Array(rows * NB * 16);
  const boneTex = new THREE.DataTexture(boneData, NB * 4, rows, THREE.RGBAFormat, THREE.FloatType);
  boneTex.minFilter = boneTex.magFilter = THREE.NearestFilter;
  boneTex.needsUpdate = true;

  // the real hand: engraved obsidian; rings along the hand; nerves glow along each finger's back
  const handMat = new THREE.ShaderMaterial({
    uniforms: { uBones: { value: boneTex }, uKey: { value: KEY_DIR.clone() }, uFront: { value: 0 }, uNerve: { value: 0 }, uT: { value: 0 } },
    vertexShader: /* glsl */ `${SKIN_VERT}
      varying vec3 vN; varying vec3 vW; varying vec3 vR; varying vec3 vRN;
      void main(){ ${SKIN_MAIN} vR = position; vRN = normal; vN = normalize(mat3(modelMatrix) * sn); vec4 w = modelMatrix * sp; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uKey; uniform float uFront, uNerve, uT; varying vec3 vN; varying vec3 vW; varying vec3 vR; varying vec3 vRN;
      float band(float d, float w){ float aa = fwidth(d) * 1.2; return 1.0 - smoothstep(w - aa, w + aa, abs(d)); }
      void main(){
        vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
        float dif = clamp(dot(n, uKey), 0.0, 1.0);
        // engraved rings across the hand (rest-pose x), thicker in the light
        float f = vR.x * 55.0 + vR.y * 14.0;
        float w = mix(0.04, 0.42, dif * dif);
        float L = 1.0 - smoothstep(w * 0.5 - fwidth(f), w * 0.5 + fwidth(f), abs(fract(f) - 0.5));
        vec3 col = mix(vec3(0.012, 0.012, 0.016), vec3(0.95, 0.9, 0.82) * (0.05 + 1.3 * dif), L * 0.85);
        col += vec3(0.95, 0.9, 0.8) * pow(clamp(dot(n, normalize(uKey + v)), 0.0, 1.0), 40.0) * 0.5;
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
        col += vec3(0.3, 0.5, 1.0) * rim * 0.25;
        // nerves: five lines on the back of the hand that merge toward the wrist
        float top = smoothstep(0.0, 0.5, vRN.y);
        float zs[5]; zs[0] = -0.112; zs[1] = -0.037; zs[2] = 0.04; zs[3] = 0.112; zs[4] = -0.17;
        float nv = 0.0;
        for (int i = 0; i < 4; i++){
          float zc = mix(zs[i], 0.0, smoothstep(0.42, -0.25, vR.x));
          nv = max(nv, band(vR.z - zc, 0.006));
        }
        // the thumb's nerve runs along its own length
        float tz = mix(-0.03, -0.24, clamp((vR.x - 0.06) / 0.34, 0.0, 1.0));
        nv = max(nv, band(vR.z - tz, 0.007) * step(0.02, vR.x) * step(vR.x, 0.42) * step(vR.z, -0.08));
        nv *= top;
        float xn = (vR.x + 0.52) / 1.4;
        float lit = smoothstep(uFront - 0.06, uFront, xn) ;
        lit = 1.0 - lit;
        float pulse = exp(-pow((fract(xn * 2.0 - uT * 1.6) - 0.5) * 7.0, 2.0));
        col += vec3(0.25, 0.5, 1.2) * nv * lit * uNerve * (1.6 + 2.5 * pulse);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const inst0 = new Float32Array([0]);
  const hg = geo.clone();
  hg.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst0, 1));
  const hand = new THREE.InstancedMesh(hg, handMat, 1);
  hand.frustumCulled = false;
  hand.setMatrixAt(0, new THREE.Matrix4());
  root.add(hand);
  // ghosts: red-ink sketches of the same hand (outline from the silhouette), many at once
  const ghostMat = new THREE.ShaderMaterial({
    uniforms: { uBones: { value: boneTex }, uA: { value: 0 }, uKey: { value: KEY_DIR.clone() } },
    vertexShader: /* glsl */ `${SKIN_VERT}
      varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vArm; varying vec3 vR;
      void main(){ ${SKIN_MAIN} vSeed = fract(aInst * 0.6180339); vR = position; vArm = smoothstep(-0.3, -0.04, position.x);
        vN = normalize(mat3(modelMatrix) * sn); vec4 w = modelMatrix * sp; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    // each wrong pattern is the same engraved hand, in red ink on pale paper: readable as a hand, clearly not the right one
    fragmentShader: /* glsl */ `uniform float uA; uniform vec3 uKey; varying vec3 vN; varying vec3 vW; varying float vSeed; varying float vArm; varying vec3 vR;
      void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec3 v = normalize(cameraPosition - vW);
        float dif = clamp(dot(n, uKey), 0.0, 1.0);
        float f = vR.x * 55.0 + vR.y * 14.0;
        float w = mix(0.08, 0.5, dif);
        float L = 1.0 - smoothstep(w * 0.5 - fwidth(f), w * 0.5 + fwidth(f), abs(fract(f) - 0.5));
        float e = smoothstep(0.7, 0.97, 1.0 - abs(dot(n, v)));
        vec3 paper = vec3(0.95, 0.86, 0.82) * (0.75 + 0.25 * dif);
        vec3 ink = mix(vec3(0.62, 0.09, 0.06), vec3(0.4, 0.05, 0.04), vSeed);
        vec3 col = mix(paper, ink, max(L * 0.85, e));
        gl_FragColor = vec4(pow(col, vec3(2.2)), uA * vArm * (0.45 + 0.5 * max(L, e))); }`,
    transparent: true,
    depthWrite: false,
  });
  const gg = geo.clone();
  const instG = new Float32Array(NG).map((_, i) => i + 1);
  gg.setAttribute('aInst', new THREE.InstancedBufferAttribute(instG, 1));
  const ghosts = new THREE.InstancedMesh(gg, ghostMat, NG);
  ghosts.frustumCulled = false;
  for (let i = 0; i < NG; i++) ghosts.setMatrixAt(i, new THREE.Matrix4());
  ghosts.renderOrder = 4;
  root.add(ghosts);

  // the steering wheel on a brass stand, tilted back toward the camera side (+z)
  const wheelG = new THREE.Group();
  const WHEEL_AT = new THREE.Vector3(0, 0.36, 0);
  wheelG.position.copy(WHEEL_AT);
  wheelG.rotation.x = -0.42;
  root.add(wheelG);
  const spin = new THREE.Group();
  wheelG.add(spin);
  const leather = new THREE.MeshStandardMaterial({ color: 0x1d1612, roughness: 0.55 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R * HS, TUBE * HS, 24, 160), leather);
  rim.castShadow = true;
  spin.add(rim);
  const brass = brassMat(0.28);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * (Math.PI * 0.62);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(WHEEL_R * HS * 0.95, 0.028 * HS, 0.06 * HS).translate((WHEEL_R * HS * 0.95) / 2, 0, 0), brass);
    sp.rotation.z = a + (i === 1 ? 0 : 0);
    sp.castShadow = true;
    spin.add(sp);
  }
  const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * HS, 0.15 * HS, 0.08 * HS, 40).rotateX(Math.PI / 2), brass);
  spin.add(hubM);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.42, 16).translate(0, -0.21, 0), brassMat(0.35));
  column.position.set(0, 0, -0.03);
  column.rotation.x = 0.42;
  wheelG.add(column);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.025, 40), brassMat(0.35));
  foot.position.set(0, 0.012, -0.18);
  root.add(foot);

  // where the hand grips: on the rim at "two o'clock", wrapping it
  const GRIP_ANGLE = 0.42;
  const gripRest: HandPose = {
    flex: [[0.95, 1.55, 0.95], [0.95, 1.6, 1.0], [1.0, 1.6, 1.0], [1.05, 1.55, 0.95], [0.35, 0.45, 0.35]],
    spread: [0.04, 0, -0.04, -0.1, 0.0],
    root: new THREE.Matrix4(),
  };
  /**
   * The hand's root on the rim at angle a (spinning wheel's frame: rim in XY, +Z toward the driver).
   * Palm against the rim's outer side (back of the hand outward), fingers reaching across to the
   * far side and curling round it, pinky side clockwise, the forearm coming from the driver's side.
   */
  const rootFor = (a: number, out: THREE.Matrix4) => {
    const rh = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const zh = new THREE.Vector3(0, 0, 1);
    const th = new THREE.Vector3().crossVectors(zh, rh);
    const R = rh.clone().multiplyScalar(WHEEL_R);
    // the forearm comes from the driver's side, from outside the rim and from below
    const yh = new THREE.Vector3(0, 1, 0);
    const fore = zh.clone().multiplyScalar(0.75).addScaledVector(rh, 0.35).addScaledVector(yh, -0.55).normalize();
    const hx = fore.clone().multiplyScalar(-1);
    const hy = rh.clone().addScaledVector(zh, 0.1);
    hy.addScaledVector(hx, -hy.dot(hx)).normalize();
    const hz = new THREE.Vector3().crossVectors(hx, hy).normalize();
    hy.crossVectors(hz, hx).normalize();
    void th;
    const knuckle = R.clone().addScaledVector(rh, TUBE + 0.05).addScaledVector(zh, -0.035);
    const origin = knuckle.clone().addScaledVector(hx, -0.43).addScaledVector(hy, -0.03);
    out.makeBasis(hx, hy, hz);
    out.setPosition(origin);
    return out;
  };
  const handBase = new THREE.Matrix4();
  const ghostBase = new THREE.Matrix4();
  const wheelM = new THREE.Matrix4();
  const tmpM = new THREE.Matrix4();
  const hashN = (n: number) => {
    const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const noise = (x: number, s: number) => {
    const i = Math.floor(x), f = x - i;
    const h = (n: number) => {
      const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const u = f * f * (3 - 2 * f);
    return (h(i) * (1 - u) + h(i + 1) * u) * 2 - 1;
  };
  const gp: HandPose = { flex: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], spread: [0, 0, 0, 0, 0], root: new THREE.Matrix4() };
  const at = { wrist: new THREE.Vector3(), knuckles: new THREE.Vector3(), wheel: new THREE.Vector3() };
  const pose = (p: HandSetPose) => {
    spin.rotation.z = p.turn;
    root.updateMatrixWorld(true);
    // hand space → the spinning wheel's frame → world (hand units scaled by HS)
    rootFor(GRIP_ANGLE, handBase);
    wheelM.copy(spin.matrixWorld).multiply(tmpM.makeScale(HS, HS, HS));
    const realRoot = new THREE.Matrix4().copy(wheelM).multiply(handBase);
    // the root matrix is in world space already; the mesh sits at the origin of root (whose own transform we undo)
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    gripRest.root.copy(inv).multiply(realRoot);
    writeBones(gripRest, boneData, 0);
    // ghosts: the same grip with each joint thrown by its own fast noise; merged → identical to the real hand
    const amp = (1 - p.merge) * p.wild;
    const nOut = Math.round(NG * p.ghosts);
    for (let g = 0; g < NG; g++) {
      if (g >= nOut) {
        // parked inside the real hand (invisible behind alpha 0 anyway)
        boneData.copyWithin((g + 1) * NB * 16, 0, NB * 16);
        continue;
      }
      const s = g * 1.731 + 0.5;
      const rate = 6 + (g % 5) * 1.3;
      // a twitch: hold a random wrong pose, then snap to the next (seizure-like jerks, crisp poses)
      const tw = (k: number) => {
        const x = p.t * rate + hashN(s + k * 3.7) * 7;
        const i = Math.floor(x), f = x - i;
        const e = f < 0.7 ? 0 : (f - 0.7) / 0.3;
        const ee = e * e * (3 - 2 * e);
        return (hashN(i * 1.37 + s + k * 11.1) * (1 - ee) + hashN((i + 1) * 1.37 + s + k * 11.1) * ee) * 2 - 1;
      };
      for (let f = 0; f < 5; f++) {
        for (let kk = 0; kk < 3; kk++) gp.flex[f][kk] = gripRest.flex[f][kk] + amp * (f === 4 ? 0.9 : 1.35) * tw(f * 3 + kk) - amp * 0.35;
        gp.spread[f] = gripRest.spread[f] + amp * 0.5 * tw(20 + f);
      }
      // the whole hand jerks too: a rotation and a shove off the rim (each ghost its own wrong place)
      const rq = new THREE.Quaternion().setFromEuler(new THREE.Euler(amp * 0.55 * tw(30), amp * 0.7 * tw(31), amp * 0.5 * tw(32)));
      const shove = new THREE.Vector3(tw(33), tw(34), tw(35)).multiplyScalar(amp * 0.06);
      tmpM.compose(shove, rq, new THREE.Vector3(1, 1, 1));
      // each ghost grabs the rim somewhere else ("around the wheel"); on "right" they all slide round to the one grip
      const off = -0.3 + ((g + 0.5) / NG - 0.5) * 3.6 + (hashN(s + 77) - 0.5) * 0.08;
      rootFor(GRIP_ANGLE + off * (1 - p.merge), ghostBase);
      gp.root.copy(inv).multiply(wheelM).multiply(ghostBase).multiply(tmpM);
      writeBones(gp, boneData, g + 1);
    }
    boneTex.needsUpdate = true;
    ghostMat.uniforms.uA.value = p.ghosts > 0 ? 0.7 * (1 - p.merge * 0.7) : 0;
    ghosts.visible = p.ghosts > 0.001 && p.merge < 0.999;
    handMat.uniforms.uFront.value = p.nerveFront;
    handMat.uniforms.uNerve.value = p.nerve;
    handMat.uniforms.uT.value = p.t;
    // anchors
    const wr = new THREE.Vector3(0, 0, 0).applyMatrix4(realRoot);
    const kn = new THREE.Vector3(0.44, 0.06, -0.02).applyMatrix4(realRoot);
    at.wrist.copy(root.worldToLocal(wr));
    at.knuckles.copy(root.worldToLocal(kn));
    at.wheel.copy(WHEEL_AT);
  };
  return { root, pose, at };
}
