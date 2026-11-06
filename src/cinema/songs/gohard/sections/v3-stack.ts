import * as THREE from 'three';
import { CityGraph, rng } from './v3-graph.ts';
import { PAL, floorSheet, rectPts } from './v3-paper.ts';
import { text3d, type Text3D } from '../../../kit/text3d.ts';
import { seg, smooth } from '../../../kit/anim.ts';
import type { V3Times } from './v3-time.ts';

/**
 * SHOT D · "Billions of rounds of 'don't give up,' and now it's geared"
 * (133.6–136.4). Book Ch. 3: "Now drop it in a third city. A fourth. A
 * hundredth." Every round is a NEW city (so memorised routes are useless),
 * each a little paper map with its winning route in gold, and they rain
 * down onto one stack, faster and faster, while the round counter races to
 * BILLIONS. On "now it's geared" the pawn stands on top of the stack with
 * A MAP OF ITS OWN unfolding over its head: the general skill.
 *
 * The maps are real: 16 seeded cities, each with an A* route between two
 * random corners, painted into an atlas; every card picks one, rotated.
 * The fall of every card is computed in the vertex shader from its landing
 * time (one instanced mesh, no CPU per card).
 */

// ---------------------------------------------------------------- tuning
/** how many cards, and how long the rain lasts (from the cut) */
const N = 420;
/** the last card lands this long before "now" (so the pawn stands on the finished stack) */
const RAIN_END_LEAD = 0.12;
/** card size and thickness (world units) */
const CW = 1.4;
const CD = 1.0;
const TH = 0.014;
/** a card falls this far, for this long */
const FALL_H = 1.4;
const FALL_T = 0.2;
/** the counter: starts here and multiplies by 10^DECADES over the rain */
const COUNT_FROM = 413;
const DECADES = 7.2;
/**
 * the counter's framing: fractions of the half-frame (x right, y up) and of the
 * frame width (w), while the cards rain and once it reads BILLIONS; `behind` =
 * how far behind the camera's look point it stands
 */
const NUM = {
  behind: 1.4,
  /** portrait, while racing: in front of the look point (negative = nearer the camera) */
  frontP: -1.6,
  rain: { x: -0.55, y: 0.18, w: 0.3 },
  /** 16:9: BILLIONS lands where the count raced, left of the stack (sweep 8: it grew behind the stack, BILL...NS) */
  end: { x: -0.55, y: 0.18, w: 0.3 },
  rainP: { x: 0.0, y: 0.62, w: 0.7 },
  endP: { x: 0.0, y: 0.42, w: 0.82 },
  /** as its own map unfolds over the pawn (from "now"), BILLIONS lifts into a headline above it, so the two never overlap */
  lift: { x: 0.0, y: 0.74, w: 0.34 },
  liftP: { x: 0.0, y: 0.8, w: 0.62 },
  /** the lift's timing after "now" (s), and how far BILLIONS dims while it passes the rising map */
  liftFrom: 0.0,
  liftTo: 0.4,
  /** 16:9: its slide to the middle, after "now" (s), and how much of the height it takes before the slide */
  slideFrom: 0.42,
  slideTo: 0.78,
  riseL: 0.78,
  liftDim: 0.45,
};

export interface StackSet {
  group: THREE.Group;
  cards: THREE.InstancedMesh;
  mat: THREE.ShaderMaterial;
  number: Text3D;
  top: (t: number) => number;
  landT: Float32Array;
  t0: number;
}

const V = (x: number, y: number) => new THREE.Vector2(x, y);

/** the atlas: 4 x 4 little city maps, each with its winning route in gold */
function atlas(): { color: THREE.CanvasTexture; mask: THREE.CanvasTexture } {
  const T = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = T * 4;
  const c = cv.getContext('2d')!;
  const mv = document.createElement('canvas');
  mv.width = mv.height = T * 4;
  const mc = mv.getContext('2d')!;
  mc.fillStyle = '#000';
  mc.fillRect(0, 0, mv.width, mv.height);
  const cols = [PAL.cream, PAL.cream, PAL.cream, PAL.mustard, PAL.teal, '#2A2622', '#A8231B'];
  for (let k = 0; k < 16; k++) {
    const ox = (k % 4) * T;
    const oy = Math.floor(k / 4) * T;
    const G = new CityGraph({ seed: 100 + k * 7, nx: 6 + (k % 3), nz: 4 + (k % 2), cell: 1, merge: 0.16 });
    const r = rng(500 + k);
    const xs = G.nodes.map((n) => n.x);
    const zs = G.nodes.map((n) => n.z);
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    const z0 = Math.min(...zs);
    const z1 = Math.max(...zs);
    const pad = 18;
    const sc = Math.min((T - 2 * pad) / (x1 - x0), ((T * CD) / CW - 2 * pad) / (z1 - z0));
    const px = (x: number) => ox + T / 2 + (x - (x0 + x1) / 2) * sc;
    const pz = (z: number) => oy + T / 2 + (z - (z0 + z1) / 2) * sc * (CW / CD);
    c.fillStyle = '#17140F';
    c.fillRect(ox, oy, T, T);
    for (let j = 0; j < G.nz; j++)
      for (let i = 0; i < G.nx; i++) {
        const q = [G.id(i, j), G.id(i + 1, j), G.id(i + 1, j + 1), G.id(i, j + 1)].map((n) => G.nodes[n]);
        c.fillStyle = cols[Math.floor(r() * cols.length)];
        c.beginPath();
        q.forEach((n, m) => (m ? c.lineTo(px(n.x), pz(n.z)) : c.moveTo(px(n.x), pz(n.z))));
        c.closePath();
        c.fill();
      }
    c.strokeStyle = '#17140F';
    c.lineWidth = sc * 0.24;
    c.lineCap = 'square';
    for (const e of G.edges) {
      const A = G.nodes[e.a];
      const B = G.nodes[e.b];
      c.beginPath();
      c.moveTo(px(A.x), pz(A.z));
      c.lineTo(px(B.x), pz(B.z));
      c.stroke();
    }
    // a park and a theater at two random corners, and the route between them
    const s = G.id(Math.floor(r() * 2), G.nz - Math.floor(r() * 2));
    const g = G.id(G.nx - Math.floor(r() * 2), Math.floor(r() * 2));
    const path = G.astar(s, g, new Set(), false).path;
    c.fillStyle = '#2F7A4E';
    c.fillRect(px(G.nodes[s].x) - sc * 0.32, pz(G.nodes[s].z) - sc * 0.32, sc * 0.64, sc * 0.64);
    c.fillStyle = '#C92A1E';
    c.fillRect(px(G.nodes[g].x) - sc * 0.32, pz(G.nodes[g].z) - sc * 0.32, sc * 0.64, sc * 0.64);
    // route: the alpha channel carries the "glow" mask (drawn in pure orange)
    c.strokeStyle = '#FF961C';
    c.lineWidth = sc * 0.13;
    c.lineJoin = 'round';
    for (const cc of [c, mc]) {
      cc.strokeStyle = cc === c ? '#FF961C' : '#FFF';
      cc.lineWidth = sc * 0.13;
      cc.lineJoin = 'round';
      cc.lineCap = 'round';
      cc.beginPath();
      path.forEach((n, m) => (m ? cc.lineTo(px(G.nodes[n].x), pz(G.nodes[n].z)) : cc.moveTo(px(G.nodes[n].x), pz(G.nodes[n].z))));
      cc.stroke();
    }
    // a thin cream border (the card's printed edge)
    c.strokeStyle = 'rgba(237,226,200,0.85)';
    c.lineWidth = 3;
    c.strokeRect(ox + 5, oy + 5, T - 10, T - 10);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.CanvasTexture(mv);
  m.anisotropy = 8;
  return { color: t, mask: m };
}

export function buildStack(parent: THREE.Group, T: V3Times, portrait = false): StackSet {
  const group = new THREE.Group();
  parent.add(group);
  const t0 = T.L[3] - 0.08;
  // the table and a contact shadow
  const table = floorSheet(rectPts(16, 12), 0.03, '#141210', { seed: 401, ragAmp: 0, tile: 1.6, castShadow: false });
  group.add(table);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(CW * 2.2, CD * 2.4),
    new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; void main(){ vec2 q = (vUv - 0.5) * 2.0; float d = length(q * vec2(1.0, 1.0)); gl_FragColor = vec4(0.0, 0.0, 0.0, 0.75 * (1.0 - smoothstep(0.35, 1.0, d))); }`,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  group.add(shadow);

  const tex = atlas();
  const geo = new THREE.BoxGeometry(CW, TH, CD);
  const aTile = new Float32Array(N);
  const aRot = new Float32Array(N);
  const aJit = new Float32Array(N * 3);
  const aLand = new Float32Array(N);
  const aY = new Float32Array(N);
  const r = rng(77);
  const RAIN = T.w.now - RAIN_END_LEAD - (t0 + 0.12);
  for (let k = 0; k < N; k++) {
    aTile[k] = k === 0 ? 0 : Math.floor(r() * 16);
    aRot[k] = r() < 0.5 ? 0 : 2;
    aJit[k * 3] = (r() - 0.5) * 0.12;
    aJit[k * 3 + 1] = (r() - 0.5) * 0.1;
    aJit[k * 3 + 2] = (r() - 0.5) * 0.16;
    // rate grows with k: card k lands at sqrt(k / N) of the rain
    aLand[k] = t0 + 0.12 + RAIN * Math.sqrt(k / N);
    aY[k] = k * TH;
  }
  geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(aTile, 1));
  geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(aRot, 1));
  geo.setAttribute('aJit', new THREE.InstancedBufferAttribute(aJit, 3));
  geo.setAttribute('aLand', new THREE.InstancedBufferAttribute(aLand, 1));
  geo.setAttribute('aY', new THREE.InstancedBufferAttribute(aY, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uAtlas: { value: tex.color },
      uMask: { value: tex.mask },
      uTime: { value: 0 },
      uKey: { value: new THREE.Vector3(-0.55, 0.75, 0.35).normalize() },
      uKeyCol: { value: new THREE.Color(1.0, 0.92, 0.8) },
      uFallH: { value: FALL_H },
      uFallT: { value: FALL_T },
      uGlow: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aTile; attribute float aRot; attribute vec3 aJit; attribute float aLand; attribute float aY;
      uniform float uTime, uFallH, uFallT;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vTop; varying float vFlash; varying float vTile; varying float vRot;
      void main(){
        float t = uTime - (aLand - uFallT);
        float vis = step(0.0, t);
        float u = clamp(t / uFallT, 0.0, 1.0);
        float y = aY + uFallH * (1.0 - u * u);
        float yaw = aJit.z + (1.0 - u) * 0.5 * (fract(aTile * 0.37) - 0.5);
        float tilt = (1.0 - u) * 0.25 * (fract(aTile * 0.71) - 0.5);
        vec3 p = position * vis;
        float cy = cos(yaw), sy = sin(yaw);
        p.xz = mat2(cy, -sy, sy, cy) * p.xz;
        float ct = cos(tilt), st = sin(tilt);
        p.yz = mat2(ct, -st, st, ct) * p.yz;
        p += vec3(aJit.x, y + 0.007, aJit.y);
        vec3 n = normal;
        n.xz = mat2(cy, -sy, sy, cy) * n.xz;
        vec4 w = modelMatrix * vec4(p, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
        vUv = uv; vTop = step(0.5, normal.y); vTile = aTile; vRot = aRot;
        vFlash = exp(-max(0.0, uTime - aLand) * 6.0) * step(aLand, uTime);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas, uMask; uniform vec3 uKey, uKeyCol; uniform float uGlow;
      varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vTop; varying float vFlash; varying float vTile; varying float vRot;
      void main(){
        vec3 n = normalize(vN);
        float dif = max(dot(n, uKey), 0.0);
        vec3 col;
        float route = 0.0;
        if (vTop > 0.5) {
          vec2 uv = vRot > 1.0 ? 1.0 - vUv : vUv;
          vec2 tile = vec2(mod(vTile, 4.0), floor(vTile / 4.0));
          vec2 auv = (tile + uv) / 4.0; auv.y = 1.0 - auv.y;
          vec3 a = texture2D(uAtlas, vec2(auv.x, auv.y)).rgb;
          col = a;
          route = texture2D(uMask, auv).r;
        } else {
          col = vec3(0.86, 0.8, 0.68);
        }
        vec3 lit = col * (0.06 + uKeyCol * dif * 1.05);
        lit += vec3(1.0, 0.55, 0.12) * route * (0.9 + 2.5 * vFlash) * uGlow;
        lit += vec3(1.0, 0.8, 0.5) * vFlash * 0.15;
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
  const cards = new THREE.InstancedMesh(geo, mat, N);
  cards.frustumCulled = false;
  const id = new THREE.Matrix4();
  for (let k = 0; k < N; k++) cards.setMatrixAt(k, id);
  group.add(cards);

  // the big counter behind the stack (SDF type in the scene, updated in prepare)
  const number = text3d('413', { font: 'display', size: 1.5, color: PAL.mustard, anchorX: 'center', anchorY: 'middle', letterSpacing: 0.02 });
  number.position.set(0.3, 1, -3.2);
  group.add(number);
  const top = (t: number) => {
    // height of the stack (top surface) at time t
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (aLand[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo * TH;
  };
  return { group, cards, mat, number, top, landT: aLand, t0 };
}

/** the round count shown at time t, or null once it reads BILLIONS */
export function stackCount(S: StackSet, T: V3Times, t: number): number | null {
  if (t >= T.w.up2) return null;
  const u = seg(t, S.t0 + 0.1, T.w.up2);
  return Math.round(COUNT_FROM * Math.pow(10, DECADES * Math.pow(u, 1.5)));
}

export function poseStack(S: StackSet, t: number) {
  S.mat.uniforms.uTime.value = t;
}

/** world height of the top card at time t (where the pawn stands) */
export function stackTop(S: StackSet, t: number) {
  return S.top(t) + 0.007;
}

/**
 * The counter's place and size for this frame, framed in camera space so it
 * composes the same in both aspects: while the cards rain it races beside the
 * stack (landscape: left third; portrait: above it), every digit in view; at
 * "now" BILLIONS settles big behind the pawn. (Scaled, never resized: a
 * fontSize change re-lays-out the text outside flushText.)
 */
export function poseNumber(S: StackSet, T: V3Times, t: number, text: string, portrait: boolean, aspect: number) {
  const cam = cameraStack(S, T, t, portrait);
  const settle = smooth(seg(t, T.w.now - 0.25, T.w.now + 0.2));
  const fwd = cam.look.clone().sub(cam.pos);
  // portrait: while racing it stands in front of the tall stack (the column fills the frame); otherwise behind
  const behind = portrait ? NUM.frontP + (NUM.behind - NUM.frontP) * settle : NUM.behind;
  const D = fwd.length() + behind;
  fwd.normalize();
  const right = fwd.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(fwd).normalize();
  const th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const halfH = D * th;
  const halfW = halfH * aspect;
  const f = portrait ? (settle < 1 ? NUM.rainP : NUM.endP) : NUM.rain;
  const a = portrait ? NUM.rainP : NUM.rain;
  const b = portrait ? NUM.endP : NUM.end;
  const lift = smooth(seg(t, T.w.now + NUM.liftFrom, T.w.now + NUM.liftTo));
  const c = portrait ? NUM.liftP : NUM.lift;
  // 16:9: it rises first, left of the stack and the pawn, waits for the unfolding map to pass down the frame, then
  // slides to the middle and takes its last bit of height (under the slate's height until then)
  const liftX = portrait ? lift : smooth(seg(t, T.w.now + NUM.slideFrom, T.w.now + NUM.slideTo));
  const liftY = portrait ? lift : NUM.riseL * lift + (1 - NUM.riseL) * liftX;
  const fx = a.x + (b.x - a.x) * settle + (c.x - b.x) * liftX;
  const fy = a.y + (b.y - a.y) * settle + (c.y - b.y) * liftY;
  const wf = a.w + (b.w - a.w) * settle + (c.w - b.w) * lift;
  // dim while it passes the rising map (a uniform: no re-layout)
  const dim = portrait ? 1 - NUM.liftDim * Math.sin(Math.PI * lift) : 1;
  (S.number as unknown as { color: THREE.Color }).color = new THREE.Color(PAL.mustard).multiplyScalar(dim);
  void f;
  S.number.position.copy(cam.pos).addScaledVector(fwd, D).addScaledVector(right, fx * halfW).addScaledVector(up, fy * halfH);
  S.number.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate()));
  // Big Shoulders is narrow: about 0.5 em per character
  const k = (wf * 2 * halfW) / (Math.max(3, text.length) * 0.5 * 1.5);
  S.number.scale.setScalar(Math.min(k, (0.9 * 2 * halfH) / 1.5));
  // while it races it stands clear of the stack but behind the table's horizon: draw it over the set;
  // once it settles behind the pawn it is depth-tested again (the pawn and its map stand in front)
  const m = S.number.material as THREE.Material;
  // (16:9: the pawn's map rises under it from the word's middle: depth-tested only once it stands in the headline)
  const tested = portrait ? settle > 0.5 : liftX > 0.98;
  m.depthTest = tested;
  S.number.renderOrder = tested ? 0 : 10;
}

/** camera: rises with the stack, then pushes in on the pawn and its map */
/** (r3, mv-cam-d) the push in on the pawn and its map starts this long before "now" (s). From 0.1 s before, the push
 *  from the rain's high wide down to the pawn ran in about a second at 62 / 91 px a frame (16:9 / 9:16); it now
 *  starts as the rain slows and lands where it did, on the cut */
const STACK_PUSH_LEAD = 0.6;
/** the camera's ride on the stack: averaged over RIDE_WIN s (RIDE_TAPS samples) */
const RIDE_WIN = 1.0;
const RIDE_TAPS = 20;
export function cameraStack(S: StackSet, T: V3Times, t: number, portrait: boolean) {
  const tEnd = T.w.now - RAIN_END_LEAD + 0.01;
  // the camera rides the stack's top averaged over a short window, so it eases to a stop when the rain ends
  // (r1 stopped dead from 54 px a frame in one frame)
  let topS = 0;
  for (let i = 0; i < RIDE_TAPS; i++) topS += S.top(Math.min(t + ((i + 0.5) / RIDE_TAPS - 0.5) * RIDE_WIN, tEnd)) / RIDE_TAPS;
  const rise = smooth(seg(t, S.t0, T.w.now));
  const push = smooth(seg(t, T.w.now - STACK_PUSH_LEAD, T.w.gearedEnd + 0.15));
  const ty = topS * 0.75 + 0.2;
  // landscape: the stack sits right of centre while the counter races on the left
  const look = new THREE.Vector3(portrait ? 0.05 : -1.0 * (1 - push), ty + push * 0.45, 0);
  const far = portrait ? new THREE.Vector3(-2.6, ty + 1.4 + rise * 1.2, 5.4 + rise * 1.6) : new THREE.Vector3(-2.9, ty + 0.9 + rise * 1.1, 3.6 + rise * 1.2);
  // landscape ends looking higher: its own map sits mid-frame, with headroom for the BILLIONS headline above it
  // (r3, mv-cam-d) on the averaged ride (topS), not the raw top: the push now starts while the rain is still
  // stacking, and the raw top stops dead when the rain ends (a 14 px a frame kink); topS reaches it before the push lands
  const near = new THREE.Vector3(-0.9, topS + (portrait ? 0.75 : 0.95), 1.75);
  const pos = far.clone().lerp(near, push);
  look.lerp(new THREE.Vector3(0, topS + (portrait ? 0.4 : 0.6), 0), push);
  return { pos, look, fov: portrait ? 48 : 36 };
}
