import * as THREE from 'three';
import { NeonSign, neonFrame, ldSurface, LD_U, LD_GLSL, strike, flicker } from '../../../heroes/ld-neon.ts';
import { NeonFlag, FLAGS, SignMount, EnamelPlate, NixieRow, nightLight, ldPaint } from '../../../heroes/ld-signs.ts';
import { hash } from '../../../kit/anim.ts';
import { wobble } from '../../../kit/motion.ts';

/**
 * THE WORLD LAB's props for the bridge (builder D; internal to sections/bridge.ts):
 *   LabWindow      a bay of the world lab's top floor seen across the street: steel sash, rain on the glass, a dim
 *                  office behind it, neon and enamel signs hung inside the glass (UNDER NEW MANAGEMENT; NOW HIRING with
 *                  the notice and the Nixie counter); its own ceiling light on THE NIGHT's model
 *   FlagSpinner    "whose flag is on the rung": a flag sign on a rotating double-sided mount that spins through every
 *                  flag (each half-turn shows the next), fastest on "flag", settling on the last
 */

// ---------------------------------------------------------------- the lab's window
const GLASS_FRAG = /* glsl */ `
  ${LD_GLSL}
  uniform float uTime;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
    float nv = max(dot(N, V), 0.0);
    // rain on the glass: beads on a grid, jittered, and a few runs streaking down
    vec2 g = vUv * vec2(90.0, 40.0);
    vec2 c = floor(g); vec2 f = fract(g) - 0.5;
    float r = h1(c);
    vec2 o = vec2(h1(c + 3.1), h1(c + 7.7)) - 0.5;
    float bead = smoothstep(0.22, 0.05, length(f - o * 0.5)) * step(0.55, r);
    float runX = fract(vUv.x * 23.0 + h1(vec2(floor(vUv.x * 23.0), 2.0)) * 0.3);
    float run = smoothstep(0.035, 0.0, abs(runX - 0.5)) * step(0.8, h1(vec2(floor(vUv.x * 23.0), 9.0)))
              * smoothstep(0.0, 0.4, fract(vUv.y * 1.3 + uTime * 0.12 + h1(vec2(floor(vUv.x * 23.0), 4.0))));
    float wet = clamp(bead + run * 0.6, 0.0, 1.0);
    // the glass: a reflection of the night (and of every sign, through the specular), plus the beads catching light
    vec3 dif, spec; ldShade(vW, N, V, 0.04, dif, spec);
    float F = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
    vec3 col = (ldEnv(reflect(-V, N)) * 1.6 + spec * 0.6) * F + (spec * 0.25 + dif * 0.02) * wet;
    float a = clamp(F * 0.9 + wet * 0.35 + 0.04, 0.0, 0.85);
    gl_FragColor = vec4(ldAtmos(col, vW), a);
  }`;
const GLASS_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * w; }`;

export interface LabWindowOpts {
  /** the window's clear opening (m) */
  w: number;
  h: number;
  /** the room's depth behind the glass (m, drawn by interior mapping) */
  depth?: number;
  /** how far the surround stands proud of the facade (m): the signs hang inside it */
  proud?: number;
}

/**
 * The room behind the glass, by INTERIOR MAPPING: a plane at the facade whose shader traces each view ray into a
 * virtual box room (walls, floor, ceiling, a back wall with a framed notice and a filing cabinet) and lights the hit
 * point with THE NIGHT's lights (so the neon hung in the window tints the room) and its own ceiling bulb.
 */
const ROOM_FRAG = /* glsl */ `
  ${LD_GLSL}
  uniform vec3 uHalf;      // room half-size x, y and its depth (z)
  uniform vec3 uBulb;      // bulb position (local)
  uniform float uBulbK;
  uniform mat4 uInv;       // world → local
  uniform mat4 uModel;     // local → world (the fragment stage has no modelMatrix)
  varying vec3 vW; varying vec3 vL;
  void main(){
    vec3 camL = (uInv * vec4(cameraPosition, 1.0)).xyz;
    vec3 d = normalize(vL - camL);
    vec3 p = vL;
    // exits of the box x∈[-hx,hx], y∈[-hy,hy], z∈[-D,0]
    float tx = ((d.x > 0.0 ? uHalf.x : -uHalf.x) - p.x) / d.x;
    float ty = ((d.y > 0.0 ? uHalf.y : -uHalf.y) - p.y) / d.y;
    float tz = (-uHalf.z - p.z) / min(d.z, -1e-4);
    float t = min(tx, min(ty, tz));
    vec3 h = p + d * t;
    vec3 n; vec3 alb;
    if(t == tz){
      n = vec3(0.0, 0.0, 1.0);
      alb = vec3(0.13, 0.15, 0.12);
      // a framed notice and a filing cabinet against the back wall
      vec2 q = h.xy;
      if(abs(q.x + uHalf.x * 0.45) < 0.32 && abs(q.y - 0.35) < 0.22) alb = abs(q.x + uHalf.x * 0.45) < 0.28 && abs(q.y - 0.35) < 0.18 ? vec3(0.62, 0.6, 0.52) : vec3(0.08);
      if(abs(q.x - uHalf.x * 0.55) < 0.28 && q.y < -uHalf.y + 1.35) alb = vec3(0.1, 0.11, 0.1) + 0.05 * step(0.5, fract((q.y + uHalf.y) * 2.3));
    } else if(t == ty){
      n = vec3(0.0, d.y > 0.0 ? -1.0 : 1.0, 0.0);
      alb = d.y > 0.0 ? vec3(0.2, 0.2, 0.18) : vec3(0.07, 0.06, 0.05);
    } else {
      n = vec3(d.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
      alb = vec3(0.13, 0.15, 0.12) * 0.85;
    }
    vec3 hw = (uModel * vec4(h, 1.0)).xyz;
    vec3 nw = normalize(mat3(uModel) * n);
    vec3 V = normalize(cameraPosition - hw);
    vec3 dif, spec; ldShade(hw, nw, V, 0.8, dif, spec);
    vec3 L = uBulb - h; float r2 = dot(L, L) + 0.05;
    dif += vec3(1.0, 0.82, 0.62) * uBulbK * max(dot(n, L * inversesqrt(r2)), 0.0) / r2;
    // the room's corners and its depth fall into shadow (a cheap ambient occlusion)
    vec3 e = abs(h) / vec3(uHalf.xy, 1.0);
    float ao = (1.0 - 0.55 * pow(max(e.x, 0.0), 6.0)) * (1.0 - 0.55 * pow(max(e.y, 0.0), 6.0)) * mix(1.0, 0.6, clamp(-h.z / uHalf.z, 0.0, 1.0));
    vec3 col = alb * dif * 0.318 * ao;
    gl_FragColor = vec4(ldAtmos(col, vW), 1.0);
  }`;
const ROOM_VERT = /* glsl */ `
  varying vec3 vW; varying vec3 vL;
  void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

/**
 * One bay of the world lab's top floor, seen from across the street: origin at the centre of the opening ON THE
 * FACADE, face +z (the street). A steel shopfront surround stands `proud` m off the facade with the glass at its
 * front; inside it hang whatever signs the caller adds to `inside` (local: the glass at z = proud, the facade at 0);
 * behind them, the interior-mapped room and its ceiling bulb (a NIGHT light).
 */
export class LabWindow {
  readonly group = new THREE.Group();
  /** hang signs here (local: the facade at z = 0, the glass at z = proud) */
  readonly inside = new THREE.Group();
  readonly proud: number;
  private glass: THREE.ShaderMaterial;
  private room: THREE.ShaderMaterial;
  private bulb = 0;
  constructor(o: LabWindowOpts) {
    const { w, h } = o;
    const D = o.depth ?? 3.4;
    const P = (this.proud = o.proud ?? 0.42);
    this.room = new THREE.ShaderMaterial({
      uniforms: { ...LD_U, uHalf: { value: new THREE.Vector3(w / 2 + 0.9, h / 2 + 0.5, D) }, uBulb: { value: new THREE.Vector3(0, h / 2 + 0.2, -D * 0.5) }, uBulbK: { value: 0.6 }, uInv: { value: new THREE.Matrix4() }, uModel: { value: new THREE.Matrix4() } },
      vertexShader: ROOM_VERT,
      fragmentShader: ROOM_FRAG,
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.room);
    back.onBeforeRender = () => {
      back.updateWorldMatrix(true, false);
      this.room.uniforms.uModel.value.copy(back.matrixWorld);
      this.room.uniforms.uInv.value.copy(back.matrixWorld).invert();
    };
    // the surround: a steel box frame proud of the facade, with mullions and a transom at its front
    const steel = ldSurface({ color: '#1a1c1f', rough: 0.35, metal: 0.4, wet: 0.7 });
    const reveal = ldSurface({ color: '#23252a', rough: 0.5, metal: 0.3 });
    const sash = new THREE.Group();
    const fw = 0.1;
    for (const [x, y, sw, sh] of [
      [0, h / 2 + fw / 2, w + fw * 2, fw],
      [0, -h / 2 - fw / 2, w + fw * 2, fw],
      [-w / 2 - fw / 2, 0, fw, h + fw * 2],
      [w / 2 + fw / 2, 0, fw, h + fw * 2],
    ] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, P), steel);
      m.position.set(x, y, P / 2);
      sash.add(m);
    }
    for (const [x, y, sw, sh] of [[0, h / 2 - 0.22, w, 0.04]] as const) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.05), steel);
      m.position.set(x, y, P - 0.03);
      sash.add(m);
    }
    // the reveals inside the surround (so the window reads as set deep)
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(P, h), reveal);
      r.rotation.y = -sx * Math.PI / 2;
      r.position.set(sx * w / 2, 0, P / 2);
      sash.add(r);
    }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.1, P + 0.2), ldSurface({ color: '#4a4640', rough: 0.8, wet: 0.6, grit: 9 }));
    sill.position.set(0, -h / 2 - fw - 0.05, (P + 0.2) / 2);
    sash.add(sill);
    this.glass = new THREE.ShaderMaterial({ uniforms: { ...LD_U, uTime: { value: 0 } }, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, transparent: true, depthWrite: false });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.glass);
    pane.position.z = P - 0.01;
    pane.renderOrder = 20;
    back.position.z = 0.005;
    this.group.add(back, this.inside, sash, pane);
    // the ceiling bulb, also a NIGHT light (so the signs and the sash catch it)
    const at = new THREE.Vector3(0, h / 2 - 0.1, P * 0.5);
    const c = new THREE.Color('#ffd7a8');
    const pw = new THREE.Vector3();
    nightLight(this.group, (out) => {
      if (this.bulb <= 0.001) return;
      this.group.updateWorldMatrix(true, false);
      pw.copy(at).applyMatrix4(this.group.matrixWorld);
      out.push({ p0: pw.clone(), p1: pw.clone(), c: c.clone().multiplyScalar(0.25 * this.bulb) });
    });
  }
  update(t: number, u: { bulb?: number } = {}) {
    this.bulb = u.bulb ?? 1;
    this.room.uniforms.uBulbK.value = 0.9 * this.bulb;
    this.glass.uniforms.uTime.value = t;
  }
}

/** a neon sign hung inside a window on two chains: block caps fitted to `box` */
export function windowNeon(text: string, o: { id: string; box: { w: number; h: number }; gas: 'white' | 'violet' | 'green' | 'gold' | 'nixie'; maxLines?: number; power?: number; seed?: number }) {
  const s = new NeonSign({});
  const f = neonFrame({ x: 0, y: 0, z: 0 });
  const T = s.text(text, { id: o.id, frame: f, box: o.box, style: 'block', gas: o.gas, maxLines: o.maxLines ?? 2, mount: 0.03, radius: 0.009, standoffs: 0.5, seed: o.seed ?? 0, tracking: 0.1 });
  // a clear acrylic hanging plate behind the tubes, and its chains
  const chainMat = ldSurface({ color: '#3a3836', rough: 0.4, metal: 0.8 });
  for (const sx of [-1, 1]) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 4), chainMat);
    ch.position.set(sx * o.box.w * 0.4, o.box.h / 2 + 0.35, -0.02);
    s.group.add(ch);
  }
  s.light(T.tubes, { p0: { x: -o.box.w * 0.4, y: 0, z: 0.3 }, p1: { x: o.box.w * 0.4, y: 0, z: 0.3 }, power: o.power ?? 0.9 });
  s.build();
  return { sign: s, text: T };
}

// ---------------------------------------------------------------- the flag spinner
export interface FlagSpinnerOpts {
  /** flag width (m) */
  width?: number;
  /** the designs shown in order: the first is up before the spin; each half-turn shows the next */
  designs: number[];
  env?: THREE.Texture;
}
/**
 * A flag sign on D's rotating double-sided mount, spinning through `designs` (one per half-turn): the spin's rate
 * (half-turns per second) rises from 0 at t0 to its peak at tPeak and falls back to 0 at t1, scaled so exactly
 * designs.length − 1 half-turns happen; then it settles with a little wobble on the last design. Pure: the angle
 * is the rate's integral from t0.
 */
export class FlagSpinner {
  readonly group = new THREE.Group();
  readonly mount: SignMount;
  private flags: NeonFlag[] = [];
  private designs: number[];
  constructor(o: FlagSpinnerOpts) {
    const w = o.width ?? 0.9;
    this.designs = o.designs;
    this.mount = new SignMount({ height: w * 0.75 });
    this.group.add(this.mount.group);
    const holder = new THREE.Group();
    holder.position.y = w * 0.375;
    for (const d of o.designs) {
      const f = new NeonFlag({ design: d, width: w, seed: 200 + d, pole: false, light: 0.7 });
      f.group.visible = false;
      holder.add(f.group);
      this.flags.push(f);
    }
    this.mount.setFaces(holder);
    holder.rotation.y = 0;
  }
  /** half-turns done by t (the rate's integral) */
  turns(t: number, t0: number, tPeak: number, t1: number) {
    const K = this.designs.length - 1;
    if (t <= t0) return 0;
    if (t >= t1) return K;
    const P = (2 * K) / (t1 - t0);
    const rate = (x: number) => (x < tPeak ? P * smoothstep((x - t0) / (tPeak - t0)) : P * (1 - smoothstep((x - tPeak) / (t1 - tPeak))));
    const n = 120;
    const dt = (t - t0) / n;
    let N = 0;
    for (let i = 0; i < n; i++) N += rate(t0 + (i + 0.5) * dt) * dt;
    // the numerical integral of the full bump is K up to ~1e-4; clamp so the last face lands exactly
    return Math.min(K, N);
  }
  update(t: number, u: { t0: number; tPeak: number; t1: number; ft?: number; level?: number; cin?: { pxH: number } }) {
    const N = this.turns(t, u.t0, u.tPeak, u.t1);
    const m = Math.min(this.designs.length - 2, Math.floor(N));
    const settle = wobble(t, u.t1, 2.6, 0.22) * 0.18;
    this.mount.rotor.rotation.y = N * Math.PI + settle;
    // the face turning away shows design m; the one turning toward shows m + 1 (front on even m, back on odd)
    const away = m, toward = m + 1;
    const frontD = m % 2 === 0 ? away : toward;
    const backD = m % 2 === 0 ? toward : away;
    const ft = u.ft ?? t;
    this.flags.forEach((f, i) => {
      const isFront = i === frontD;
      const isBack = i === backD;
      f.group.visible = isFront || isBack;
      f.group.rotation.y = isBack ? Math.PI : 0;
      if (f.group.visible) f.update(ft, { level: u.level ?? 1, cin: u.cin });
    });
  }
}
function smoothstep(x: number) {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
}

/** a quick flicker through flag designs (the window's manager sign before "charge"): which design shows at t */
export function flagFlicker(t: number, t0: number, t1: number, rate = 9) {
  if (t < t0 || t >= t1) return -1;
  return Math.floor(hash(Math.floor((t - t0) * rate) * 7.3 + 1.1) * FLAGS.length);
}

export { EnamelPlate, NixieRow, strike, flicker };

/**
 * The lab's top floor as wet brick, around its two bays (a patch over ld-night's block face): stretcher bond with
 * mortar joints, each brick its own colour, darker where the rain runs down from the sills and the coping, soot
 * under the parapet. Origin at the patch's centre on the facade, face +z. Lit by THE NIGHT (ldPaint).
 */
export function brickFacade(w: number, h: number, seed = 3) {
  const PX = 64; // px per metre
  const W = Math.round(w * PX), H = Math.round(h * PX);
  const face = document.createElement('canvas');
  face.width = W;
  face.height = H;
  const c = face.getContext('2d')!;
  const data = document.createElement('canvas');
  data.width = W;
  data.height = H;
  const d = data.getContext('2d')!;
  // mortar (and its data: low and rough)
  c.fillStyle = '#6a625a';
  c.fillRect(0, 0, W, H);
  d.fillStyle = 'rgb(60,235,0)';
  d.fillRect(0, 0, W, H);
  const bw = 0.215 * PX, bh = 0.065 * PX, j = 0.01 * PX;
  let row = 0;
  for (let y = 0; y < H; y += bh + j, row++) {
    const off = row % 2 ? (bw + j) / 2 : 0;
    for (let x = -off; x < W; x += bw + j) {
      const r = hash(row * 131.7 + Math.floor(x) * 0.731 + seed);
      const g = hash(row * 17.3 + Math.floor(x) * 1.913 + seed * 3);
      const base = [96 + 40 * r, 46 + 18 * r + 10 * g, 34 + 12 * g];
      c.fillStyle = `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`;
      c.fillRect(x + j / 2, y + j / 2, bw, bh);
      d.fillStyle = `rgb(${200 + 30 * g | 0},${120 + 60 * r | 0},0)`;
      d.fillRect(x + j / 2, y + j / 2, bw, bh);
    }
  }
  // the wet: darker runs down from the top (the coping) and soot under it
  const gr = c.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(10,8,8,0.55)');
  gr.addColorStop(0.18, 'rgba(10,8,8,0.15)');
  gr.addColorStop(1, 'rgba(10,8,8,0.05)');
  c.fillStyle = gr;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) {
    const x = hash(i * 7.7 + seed) * W;
    const len = H * (0.2 + 0.7 * hash(i * 3.3 + seed));
    const g2 = c.createLinearGradient(x, 0, x, len);
    g2.addColorStop(0, 'rgba(8,6,6,0.35)');
    g2.addColorStop(1, 'rgba(8,6,6,0)');
    c.fillStyle = g2;
    c.fillRect(x, 0, 6 + 14 * hash(i * 5.1), len);
  }
  const map = new THREE.CanvasTexture(face);
  const dat = new THREE.CanvasTexture(data);
  for (const t of [map, dat]) {
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ldPaint({ map, data: dat, bump: 0.15, wet: 0.45, env: 0.6 }));
  return m;
}
