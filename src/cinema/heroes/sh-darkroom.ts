import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { DARKROOM } from '../songs/sixteen/copy.ts';

/**
 * THE DARKROOM (No. 10 "Sixteen Hours", builder E; SHARED hero: E's bridge, A's outro payoff).
 * Storyboard: docs/storyboard-10.md › Recurring devices 5. The morning's training is the developer: a latent image
 * is a picture already in the paper that nobody can see until the developer brings it out, and in this print the
 * seeds Sable planted come up darkest and first.
 *
 * A real darkroom at human scale (metres), lit by one dim red safelight:
 *   - the safelight (a wall lamp with an orange-red filter) over a long sink
 *   - three trays in the sink, DEVELOPER · STOP · FIX (masking-tape labels on the tiles), their liquid surfaces
 *     rocking and catching the safelight
 *   - tongs, a drying line with wooden pegs, a luminous darkroom timer, an enlarger on the dry bench, brown bottles
 *   - THE DEVELOPING PRINT: a black-and-white print (fibre paper, white border) of the night's long exposure of the
 *     hall: rack aisles, light trails, star arcs through the skylight. Its image comes up as a pure function of
 *     `develop`; the darkest tones first, the seeds (amber, `seeds`) before everything else.
 *
 * API (everything is a pure function of the params you pass each sub-frame):
 *
 *   import { Darkroom } from '../../../heroes/sh-darkroom.ts';
 *   const dr = new Darkroom(ctx.cin.envMap);          // setup(); words default to copy.ts › DARKROOM
 *   dr.group.position.set(40, 0, 0);                  // put the room anywhere (it is closed: walls, ceiling, door)
 *   ctx.group.add(dr.group);
 *
 *   // update(), per sub-frame:
 *   dr.update(sub.t, {
 *     develop: 0.6,     // 0..1 the image coming up in the developer (0 = blank paper, 1 = full print)
 *     seeds: 1,         // 0..1 how strongly the seeds are in the latent image (they come up first and darkest)
 *     seedGlow: 0.7,    // 0..1 the seeds' amber gleam (the film's colour for seeds; 0 = a plain silver print)
 *     slide: 1,         // 0..1 the blank sheet slides off the tongs into the developer (0 = held above the tray)
 *     lift: 0,          // 0..1 the tongs lift the print out of the tray, dripping (hangs from one edge)
 *     clip: 0,          // 0..1 the print travels to the drying line and is pegged up (needs lift = 1 first)
 *     rock: 0.5,        // 0..1 how hard the trays are being rocked (ripples on the liquid)
 *     safelight: 1,     // 0..1 the red safelight
 *     roomLight: 0,     // 0..1 the white room light (only after the fix: the payoff can switch it on)
 *     enlarger: 0,      // 0..1 the enlarger's lamp (exposing the paper)
 *     timer: 45,        // seconds on the luminous timer (default: counts with t)
 *   });
 *
 *   dr.framing('tray', ctx.cin.portrait)  → { pos, target, fov } in WORLD coordinates for cin.shot(...)
 *     names: 'wide' (from the door: sink, safelight, line) · 'tray' (3/4 over the developer) · 'trayMacro' (the
 *     print in the developer, filling the frame) · 'line' (the drying line, the print pegged up) · 'timer' ·
 *     'enlarger' · 'safelight' (low, up at the lamp over the trays)
 *   dr.printCenter(out?)   world centre of the print (for HUD callouts via cin.project)
 *   dr.anchor(name, out?)  world point: 'dev' | 'stop' | 'fix' | 'line' | 'timer' | 'enlarger' | 'safelight' | 'door'
 *   dr.light               { safelight: THREE.PointLight, room: THREE.PointLight } (posed by update)
 *   SEED_PATH              the seed motif as a 2D path in a unit box (for anyone drawing seeds elsewhere)
 *
 * Local layout (metres; +y up, the back wall at z = -0.75, the door in the front wall at z = 2.4): the sink along
 * the back wall x ∈ [-0.15, 1.75] (trays at x = 0.30, 0.82, 1.34, z = -0.40, floor y ≈ 0.82); the dry bench
 * x ∈ [-1.75, -0.35] with the enlarger at x = -1.05; the safelight over the trays at y = 2.05; the drying line across
 * the room at z = 0.35, y = 1.95 (the print pegs up at x = 0.6); the timer on the back wall at (-0.55, 1.35).
 */

// ---------------------------------------------------------------- layout (local metres)
export const DR = {
  room: { x0: -1.8, x1: 1.8, z0: -0.75, z1: 2.4, h: 2.5 },
  sink: { x0: -0.15, x1: 1.75, z0: -0.75, z1: -0.05, rim: 0.92, floor: 0.8 },
  bench: { x0: -1.75, x1: -0.35, top: 0.9 },
  tray: { w: 0.42, d: 0.33, h: 0.07, floor: 0.815, z: -0.4, xs: [0.3, 0.82, 1.34] as const, liquid: 0.035 },
  print: { w: 0.356, h: 0.279, border: 0.014 },
  safelight: new THREE.Vector3(0.82, 2.05, -0.66),
  room_light: new THREE.Vector3(0.0, 2.42, 0.8),
  line: { z: 0.35, y: 1.95, x0: -1.75, x1: 1.75, sag: 0.05, printX: 0.6 },
  timer: new THREE.Vector3(-0.55, 1.35, -0.72),
  enlarger: new THREE.Vector3(-1.05, 0.9, -0.42),
  door: new THREE.Vector3(-0.9, 1.0, 2.4),
  shelf: { y: 1.58, d: 0.2 },
};

/** the seed motif: a teardrop with a seam, in a unit box (0..1), drawn with Path2D or traced as a light path */
export const SEED_PATH = 'M0.5 0.02 C0.78 0.22 0.9 0.5 0.84 0.72 C0.78 0.92 0.62 0.99 0.5 0.99 C0.38 0.99 0.22 0.92 0.16 0.72 C0.1 0.5 0.22 0.22 0.5 0.02 Z';

export type DarkroomShot = 'wide' | 'tray' | 'trayMacro' | 'line' | 'timer' | 'enlarger' | 'safelight';

export interface DarkroomParams {
  develop?: number;
  seeds?: number;
  seedGlow?: number;
  slide?: number;
  lift?: number;
  clip?: number;
  rock?: number;
  safelight?: number;
  roomLight?: number;
  enlarger?: number;
  timer?: number;
}

export interface DarkroomWords {
  trays: { label: string; gloss: string }[];
  bottles: string[];
  sign: string;
  timer: string;
  printBack: string;
}

// ---------------------------------------------------------------- helpers
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lin = (hex: string) => new THREE.Color(hex);

/** safelight colour (linear) and the white room light */
const SAFE_COL = lin(SH.safelight);
const ROOM_COL = new THREE.Color(1.0, 0.93, 0.84);
/** HDR power of the safelight (candela-ish, three's physical point light) and of the lamp face */
const SAFE_POWER = 1.6;
const SAFE_FACE = 9;
const ROOM_POWER = 14;

// ---------------------------------------------------------------- THE PRINT IMAGE (the night's long exposure)
/**
 * Draws the hall's sixteen-hour exposure as a positive (light = paper white) into `img`, and the seed marks into
 * `seed` (white = a seed). Deterministic. Landscape, aspect DR.print (inside the border).
 */
export function drawNightExposure(img: CanvasRenderingContext2D, seed: CanvasRenderingContext2D, W: number, H: number) {
  const c = img;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  seed.fillStyle = '#000';
  seed.fillRect(0, 0, W, H);
  const vp = { x: W * 0.5, y: H * 0.47 };
  // the skylight: a long trapezoid of slightly lighter sky, star arcs round a pole above the frame
  c.save();
  c.beginPath();
  c.moveTo(W * 0.18, 0);
  c.lineTo(W * 0.82, 0);
  c.lineTo(W * 0.56, H * 0.3);
  c.lineTo(W * 0.44, H * 0.3);
  c.closePath();
  c.fillStyle = '#16181c';
  c.fill();
  c.clip();
  const pole = { x: W * 0.6, y: -H * 0.22 };
  for (let i = 0; i < 260; i++) {
    const r = H * (0.12 + 0.75 * Math.sqrt(h1(i * 3.1)));
    const a0 = h1(i * 7.7) * Math.PI * 2;
    const len = (240 / 180) * Math.PI;
    const b = 0.25 + 0.75 * Math.pow(h1(i * 1.3), 3);
    c.strokeStyle = `rgba(255,255,255,${0.35 + 0.65 * b})`;
    c.lineWidth = 0.6 + 1.6 * b;
    c.beginPath();
    c.arc(pole.x, pole.y, r, a0, a0 + len);
    c.stroke();
  }
  c.restore();
  // the skylight's frame bars
  c.strokeStyle = '#050505';
  c.lineWidth = 5;
  for (let k = 1; k < 6; k++) {
    const u = k / 6;
    c.beginPath();
    c.moveTo(W * (0.18 + 0.64 * u), 0);
    c.lineTo(W * (0.44 + 0.12 * u), H * 0.3);
    c.stroke();
  }
  // racks: two banks of dark slabs receding to the vanishing point, LED rails as bright dots
  const rackSide = (side: -1 | 1) => {
    for (let r = 0; r < 14; r++) {
      const z0 = 1 + r * 0.9;
      const z1 = z0 + 0.7;
      const xEdge = (z: number) => vp.x + (side * W * 0.62) / z;
      const yTop = (z: number) => vp.y - (H * 0.5) / z;
      const yBot = (z: number) => vp.y + (H * 0.55) / z;
      c.beginPath();
      c.moveTo(xEdge(z0), yTop(z0));
      c.lineTo(xEdge(z1), yTop(z1));
      c.lineTo(xEdge(z1), yBot(z1));
      c.lineTo(xEdge(z0), yBot(z0));
      c.closePath();
      c.fillStyle = r % 2 ? '#0b0c0d' : '#101113';
      c.fill();
      // LED rails: rows of points; long exposure makes the blinking ones short dashes
      for (let row = 0; row < 9; row++) {
        const v = 0.1 + row * 0.1;
        for (let k = 0; k < 10; k++) {
          const z = z0 + (k / 10) * 0.7;
          const x = xEdge(z);
          const y = yTop(z) + (yBot(z) - yTop(z)) * v;
          const s = Math.max(0.6, 3.2 / z);
          const b = h1(r * 131 + row * 17 + k * 3 + (side > 0 ? 7 : 0));
          c.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * b})`;
          c.fillRect(x - s * 0.5, y - s * 0.5, s * (b > 0.7 ? 2.6 : 1), s);
        }
      }
    }
  };
  rackSide(-1);
  rackSide(1);
  // the floor's half-mirror: a faint sheen toward the vanishing point
  const fg = c.createLinearGradient(0, vp.y, 0, H);
  fg.addColorStop(0, 'rgba(60,60,60,0.5)');
  fg.addColorStop(1, 'rgba(10,10,10,0.0)');
  c.fillStyle = fg;
  c.beginPath();
  c.moveTo(vp.x - W * 0.04, vp.y + H * 0.02);
  c.lineTo(vp.x + W * 0.04, vp.y + H * 0.02);
  c.lineTo(W * 0.92, H);
  c.lineTo(W * 0.08, H);
  c.closePath();
  c.fill();
  // the trails: ribbons of light streaming down the aisle and rising toward the skylight; each feeds an "answer"
  // at the vanishing point. Seeds sit along them at intervals.
  c.globalCompositeOperation = 'lighter';
  const trails: { pts: [number, number][]; w: number; b: number }[] = [];
  for (let i = 0; i < 46; i++) {
    const side = h1(i * 5.3) - 0.5;
    const x0 = W * (0.5 + side * 1.6);
    const y0 = H * (0.62 + 0.4 * h1(i * 9.1));
    const rise = h1(i * 2.9);
    const x3 = vp.x + (h1(i * 4.4) - 0.5) * W * 0.08;
    const y3 = vp.y - rise * H * 0.42;
    const x1 = x0 + (vp.x - x0) * 0.3 + (h1(i * 6.6) - 0.5) * W * 0.25;
    const y1 = y0 - H * (0.05 + 0.25 * h1(i * 8.8));
    const x2 = x3 + (h1(i * 3.7) - 0.5) * W * 0.3;
    const y2 = y3 + H * 0.12;
    const pts: [number, number][] = [];
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      const a = (1 - u) ** 3, bq = 3 * (1 - u) ** 2 * u, cq = 3 * (1 - u) * u * u, d = u ** 3;
      pts.push([a * x0 + bq * x1 + cq * x2 + d * x3, a * y0 + bq * y1 + cq * y2 + d * y3]);
    }
    trails.push({ pts, w: 1.5 + 5 * h1(i * 1.9), b: 0.4 + 0.6 * h1(i * 2.2) });
  }
  for (const tr of trails) {
    for (const [lw, al] of [
      [tr.w * 4, 0.06],
      [tr.w * 2, 0.15],
      [tr.w, 0.55 * tr.b + 0.3],
      [Math.max(0.8, tr.w * 0.35), 0.9],
    ] as const) {
      c.strokeStyle = `rgba(255,255,255,${al})`;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      tr.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
  }
  // the floor reflections of the trails (mirrored about the floor line, faint)
  c.save();
  c.globalAlpha = 0.18;
  c.translate(0, vp.y * 2 + H * 0.12);
  c.scale(1, -1);
  for (const tr of trails.slice(0, 20)) {
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.lineWidth = tr.w;
    c.beginPath();
    tr.pts.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  c.restore();
  c.globalCompositeOperation = 'source-over';
  // the seeds: small teardrops pressed into the trails at regular steps (repeated, like watermarks)
  const path = new Path2D(SEED_PATH);
  for (let i = 0; i < trails.length; i++) {
    const tr = trails[i];
    for (let k = 6 + (i % 5); k < tr.pts.length - 2; k += 7) {
      const [x, y] = tr.pts[k];
      const [x2, y2] = tr.pts[k + 1];
      const s = Math.max(7, tr.w * 3.2) * (0.8 + 0.4 * (1 - k / tr.pts.length));
      seed.save();
      seed.translate(x, y);
      seed.rotate(Math.atan2(y2 - y, x2 - x) + Math.PI / 2);
      seed.scale(s, s * 1.3);
      seed.translate(-0.5, -0.5);
      seed.fillStyle = '#fff';
      seed.fill(path);
      seed.restore();
    }
  }
}

// ---------------------------------------------------------------- THE PRINT (material)
const PRINT_VERT = /* glsl */ `
  uniform float uCurl, uHang, uTime, uSub;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  void main(){
    vUv = uv;
    vec3 p = position;
    // a fibre print curls a little when wet, and hangs (sags at the free end) when held by one edge
    float yy = (uv.y - 1.0); // 0 at the held (top) edge, -1 at the free edge
    p.z += uCurl * (uv.x - 0.5) * (uv.x - 0.5) * 0.06;
    p.z += uHang * yy * yy * 0.035 * sin(uTime * 1.7 + uv.x * 2.0);
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PRINT_FRAG_BODY = /* glsl */ `
  uniform sampler2D tImg, tSeed;
  uniform float uDev, uSeeds, uSeedGlow, uWet, uSub, uTime, uBorder;
  uniform vec2 uSize; // print w, h (m)
  uniform vec3 uSafePos, uSafeCol, uRoomPos, uRoomCol, uSeedCol;
  uniform float uSafe, uRoom;
  varying vec2 vUv; varying vec3 vW; varying vec3 vN;
  ${NOISE}
  const float PI = 3.14159265;
  // the liquid's ripples bend the view of a submerged print
  vec2 ripple(vec2 q){
    return vec2(sin(q.x * 31.0 + uTime * 2.3) + sin(q.y * 23.0 - uTime * 1.7), cos(q.y * 29.0 + uTime * 2.1) + sin(q.x * 19.0 + uTime * 1.3)) * 0.0016;
  }
  void main(){
    vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
    vec2 mm = vUv * uSize;                       // metres on the sheet
    mm += ripple(vW.xz * 1.0) * uSub;
    vec2 inner = (mm - vec2(uBorder)) / (uSize - 2.0 * uBorder);
    float inImg = step(0.0, inner.x) * step(inner.x, 1.0) * step(0.0, inner.y) * step(inner.y, 1.0);
    // the back of the sheet shows no image
    float front = gl_FrontFacing ? 1.0 : 0.0;
    vec2 iuv = clamp(inner, 0.0, 1.0);
    float L = texture2D(tImg, iuv).r;
    float S = texture2D(tSeed, iuv).r * uSeeds;
    // final density of each tone (0 paper white .. 1 max black), and when it starts to come up: the darkest first
    float D = pow(1.0 - L, 0.85);
    float tOn = 0.06 + 0.55 * (1.0 - D);
    float d = D * smoothstep(tOn, tOn + 0.36, uDev);
    // the seeds: darkest and first (a hair of developer brings them out)
    float dS = S * smoothstep(-0.02, 0.2, uDev);
    d = max(d, dS * 0.97);
    d *= inImg * front;
    // fibre paper: warm white stock, fibre, a faint uneven development at the edges
    float fib = fbm3(vec3(mm * 260.0, 1.0)) - 0.5;
    float stock = 0.86 + 0.05 * fib;
    float refl = stock * (1.0 - 0.965 * d);
    vec3 alb = vec3(refl) * vec3(1.0, 0.985, 0.95);
    // light: the safelight and the room light (three's physical point lights: I cos / (pi d^2))
    vec3 col = vec3(0.0);
    vec3 V = normalize(cameraPosition - vW);
    vec3 Ls = uSafePos - vW; float ds = length(Ls); Ls /= ds;
    vec3 Lr = uRoomPos - vW; float dr = length(Lr); Lr /= dr;
    vec3 Es = uSafeCol * uSafe * max(dot(N, Ls), 0.0) / (ds * ds);
    vec3 Er = uRoomCol * uRoom * max(dot(N, Lr), 0.0) / (dr * dr);
    col += alb * (Es + Er) / PI;
    col += alb * vec3(0.0022, 0.0009, 0.0006); // the room's red bounce
    // wet sheen: the safelight's highlight on the wet emulsion
    vec3 H = normalize(Ls + V);
    float sp = pow(max(dot(N, H), 0.0), 90.0) * uWet;
    col += uSafeCol * uSafe * sp * 0.6 / (ds * ds);
    vec3 Hr = normalize(Lr + V);
    col += uRoomCol * uRoom * pow(max(dot(N, Hr), 0.0), 90.0) * uWet * 0.4 / (dr * dr);
    // the seeds' amber gleam (the film's colour for seeds)
    col += uSeedCol * dS * inImg * front * uSeedGlow * 0.05;
    gl_FragColor = vec4(col, 1.0);
  }`;

// ---------------------------------------------------------------- liquid surface (developer, stop, fix)
const LIQ_VERT = /* glsl */ `
  varying vec3 vW; varying vec2 vUv;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LIQ_FRAG = /* glsl */ `
  uniform float uTime, uRock, uSafe, uRoom, uSeed;
  uniform vec3 uSafePos, uSafeCol, uRoomPos, uRoomCol, uTint;
  varying vec3 vW; varying vec2 vUv;
  void main(){
    // rocking: a slow standing slosh across the tray plus small ripples
    vec2 q = vUv;
    float ph = uTime * 2.1 + uSeed * 6.0;
    vec2 g = vec2(cos(q.x * 3.14159 * 1.0) * sin(ph) * 0.06, cos(q.y * 3.14159) * sin(ph * 0.83 + 1.0) * 0.03) * uRock;
    g += vec2(sin(q.x * 40.0 + uTime * 3.1 + uSeed) , sin(q.y * 34.0 - uTime * 2.7)) * 0.012 * (0.3 + uRock);
    vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 V = normalize(cameraPosition - vW);
    float F = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    vec3 R = reflect(-V, N);
    vec3 Ls = normalize(uSafePos - vW);
    vec3 Lr = normalize(uRoomPos - vW);
    float ds = length(uSafePos - vW), dr = length(uRoomPos - vW);
    // the lamp seen in the surface: a sharp highlight smeared by the ripples
    float hs = pow(max(dot(R, Ls), 0.0), 900.0) * 40.0 + pow(max(dot(R, Ls), 0.0), 60.0) * 0.6;
    float hr = pow(max(dot(R, Lr), 0.0), 900.0) * 40.0 + pow(max(dot(R, Lr), 0.0), 60.0) * 0.6;
    vec3 col = uSafeCol * uSafe * hs * 1.6 / (ds * ds) + uRoomCol * uRoom * hr / (dr * dr);
    // the dark room reflected, and the liquid's own tint (a thin layer: mostly transparent)
    col += vec3(0.0015, 0.0006, 0.0005) * F;
    float a = clamp(0.18 + F * 0.7, 0.0, 1.0);
    col += uTint * (uSafeCol * uSafe / (ds * ds) + uRoomCol * uRoom / (dr * dr)) * 0.03;
    gl_FragColor = vec4(col, a);
  }`;

// ---------------------------------------------------------------- canvas helpers
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** a strip of masking tape with marker writing (and an optional grease-pencil gloss) */
function tapeLabel(label: string, gloss: string, id: string) {
  return canvasTex(512, 160, (c) => {
    c.fillStyle = '#d9cfae';
    c.beginPath();
    // torn ends
    c.moveTo(6, 10);
    for (let i = 0; i <= 8; i++) c.lineTo(500 + (i % 2) * 8, 10 + i * 17);
    for (let i = 8; i >= 0; i--) c.lineTo(4 + (i % 2) * 9, 10 + i * 17);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(120,100,60,0.12)';
    for (let i = 0; i < 40; i++) c.fillRect(h1(i) * 500, 10, 2, 140);
    c.fillStyle = '#16140f';
    const r = fitText(c, label, { x: 22, y: 14, w: 470, h: gloss ? 82 : 132 }, { id: `${id}-label`, family: 'Martian Mono', weight: 600, maxSize: 70, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
    drawFitted(c, r);
    if (gloss) {
      c.fillStyle = '#5a1c14';
      const g = fitText(c, gloss, { x: 22, y: 92, w: 470, h: 58 }, { id: `${id}-gloss`, family: 'Fraunces', weight: 600, italic: true, maxSize: 40, minSize: 14, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, g);
    }
  });
}

// ---------------------------------------------------------------- the darkroom
export class Darkroom {
  readonly group = new THREE.Group();
  readonly light: { safelight: THREE.PointLight; room: THREE.PointLight };
  private printMesh: THREE.Mesh;
  private printMat: THREE.ShaderMaterial;
  private liquids: THREE.ShaderMaterial[] = [];
  private tongs: THREE.Group;
  private pegs: THREE.Group[] = [];
  private safeFace: THREE.MeshBasicMaterial;
  private roomFace: THREE.MeshBasicMaterial;
  private enlargerGlow: THREE.MeshBasicMaterial;
  private timerHand: THREE.Object3D;
  private timerSweep: THREE.Object3D;
  private words: DarkroomWords;

  constructor(env: THREE.Texture, words: Partial<DarkroomWords> = {}) {
    this.words = { ...DARKROOM, ...words };
    const g = this.group;
    g.name = 'darkroom';
    const std = (color: string | THREE.Color, rough = 0.8, metal = 0, envI = 0.015) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      m.envMap = env;
      m.envMapIntensity = envI;
      return m;
    };
    const R = DR.room;
    // ---- the room: matte black walls, a dark lino floor, a ceiling
    const wallMat = std('#1a1918', 0.95);
    const floorMat = std('#141312', 0.7);
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    const W = R.x1 - R.x0;
    const D = R.z1 - R.z0;
    box(W, 0.02, D, floorMat, 0, -0.01, (R.z0 + R.z1) / 2);
    box(W, 0.02, D, wallMat, 0, R.h + 0.01, (R.z0 + R.z1) / 2);
    box(W, R.h, 0.02, wallMat, 0, R.h / 2, R.z0 - 0.01);
    box(W, R.h, 0.02, wallMat, 0, R.h / 2, R.z1 + 0.01);
    box(0.02, R.h, D, wallMat, R.x0 - 0.01, R.h / 2, (R.z0 + R.z1) / 2);
    box(0.02, R.h, D, wallMat, R.x1 + 0.01, R.h / 2, (R.z0 + R.z1) / 2);
    // ---- white tiles behind the sink (grout lines in a canvas texture)
    const tileTex = canvasTex(512, 256, (c) => {
      c.fillStyle = '#8a8a86';
      c.fillRect(0, 0, 512, 256);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 8; x++) {
          const v = 228 + Math.floor(h1(x * 13 + y * 7) * 14);
          c.fillStyle = `rgb(${v},${v},${v - 4})`;
          c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        }
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    const tileW = DR.sink.x1 - DR.sink.x0;
    tileTex.repeat.set(tileW / (0.15 * 8), 0.62 / (0.15 * 4));
    const tileMat = std('#ffffff', 0.25, 0, 0.03);
    tileMat.map = tileTex;
    box(tileW, 0.62, 0.01, tileMat, (DR.sink.x0 + DR.sink.x1) / 2, DR.sink.rim + 0.31, R.z0 + 0.006);
    // ---- the sink: a long grey fibreglass trough
    const S = DR.sink;
    const sinkMat = std('#3b3d3e', 0.45, 0, 0.03);
    const sw = S.x1 - S.x0;
    const sd = S.z1 - S.z0;
    const sc = (S.x0 + S.x1) / 2;
    const szc = (S.z0 + S.z1) / 2;
    box(sw, 0.03, sd, sinkMat, sc, S.floor - 0.015, szc);
    box(sw, S.rim - S.floor, 0.03, sinkMat, sc, (S.rim + S.floor) / 2, S.z1 - 0.015);
    box(0.03, S.rim - S.floor, sd, sinkMat, S.x0 + 0.015, (S.rim + S.floor) / 2, szc);
    box(0.03, S.rim - S.floor, sd, sinkMat, S.x1 - 0.015, (S.rim + S.floor) / 2, szc);
    // the cabinet under it
    box(sw, S.floor - 0.02, sd - 0.04, std('#121212', 0.8), sc, (S.floor - 0.02) / 2, szc - 0.02);
    // a tap (gooseneck) at the far end
    const tapMat = std('#9a9a9a', 0.3, 1, 0.08);
    const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1.62, S.rim, -0.68), V(1.62, 1.22, -0.68), V(1.62, 1.28, -0.6), V(1.62, 1.18, -0.5)]), 24, 0.012, 8), tapMat);
    g.add(tap);
    // ---- the trays (developer, stop, fix): plastic shells with ribbed floors and liquid
    const T = DR.tray;
    const trayCols = ['#d8d6cf', '#b23a2e', '#8d9196'];
    const tints = [V(0.9, 0.8, 0.5), V(1.0, 0.85, 0.2), V(0.9, 0.9, 0.9)];
    T.xs.forEach((x, i) => {
      const m = std(trayCols[i], 0.4, 0, 0.03);
      const tg = new THREE.Group();
      tg.position.set(x, T.floor, T.z);
      const wall = (w: number, h: number, d: number, px: number, py: number, pz: number) => {
        const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.45), m);
        mesh.position.set(px, py, pz);
        tg.add(mesh);
      };
      wall(T.w, 0.006, T.d, 0, -0.003, 0);
      wall(T.w, T.h, 0.008, 0, T.h / 2, T.d / 2);
      wall(T.w, T.h, 0.008, 0, T.h / 2, -T.d / 2);
      wall(0.008, T.h, T.d, T.w / 2, T.h / 2, 0);
      wall(0.008, T.h, T.d, -T.w / 2, T.h / 2, 0);
      // the pouring spout corner and ribs on the floor
      for (let r = -3; r <= 3; r++) wall(T.w * 0.85, 0.004, 0.006, 0, 0.002, r * 0.04);
      // the liquid
      const lm = new THREE.ShaderMaterial({
        vertexShader: LIQ_VERT,
        fragmentShader: LIQ_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uRock: { value: 0.5 },
          uSafe: { value: 1 },
          uRoom: { value: 0 },
          uSeed: { value: i * 1.7 },
          uSafePos: { value: new THREE.Vector3() },
          uRoomPos: { value: new THREE.Vector3() },
          uSafeCol: { value: SAFE_COL.clone().multiplyScalar(SAFE_POWER) },
          uRoomCol: { value: ROOM_COL.clone().multiplyScalar(ROOM_POWER) },
          uTint: { value: tints[i] },
        },
        transparent: true,
        depthWrite: false,
      });
      this.liquids.push(lm);
      const liq = new THREE.Mesh(new THREE.PlaneGeometry(T.w - 0.012, T.d - 0.012, 1, 1), lm);
      liq.rotation.x = -Math.PI / 2;
      liq.position.y = T.liquid;
      liq.renderOrder = 2;
      tg.add(liq);
      g.add(tg);
      // the masking-tape label on the tiles above
      const lab = this.words.trays[i];
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.0625), std('#ffffff', 0.85));
      (tape.material as THREE.MeshStandardMaterial).map = tapeLabel(lab.label, lab.gloss, `sixteen/darkroom/tray-${i}`);
      tape.position.set(x, S.rim + 0.2, R.z0 + 0.013);
      tape.rotation.z = (h1(i * 4.1) - 0.5) * 0.06;
      g.add(tape);
    });
    // ---- the safelight: a wall lamp with an orange-red filter, angled down at the trays
    const sl = new THREE.Group();
    sl.position.copy(DR.safelight);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.2, 0.12, 3, 0.015), std('#2a2a2a', 0.5, 0.6, 0.05));
    sl.add(housing);
    this.safeFace = new THREE.MeshBasicMaterial({ color: SAFE_COL.clone().multiplyScalar(SAFE_FACE) });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.15), this.safeFace);
    face.position.z = 0.061;
    sl.add(face);
    sl.rotation.x = -0.45;
    g.add(sl);
    const safe = new THREE.PointLight(SAFE_COL, SAFE_POWER, 0, 2);
    safe.position.copy(DR.safelight).add(V(0, -0.06, 0.12));
    g.add(safe);
    // ---- the room light (white; off until the payoff wants it)
    this.roomFace = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), this.roomFace);
    bulb.position.copy(DR.room_light);
    g.add(bulb);
    const room = new THREE.PointLight(ROOM_COL, 0, 0, 2);
    room.position.copy(DR.room_light).add(V(0, -0.08, 0));
    g.add(room);
    this.light = { safelight: safe, room };
    // ---- the shelf with brown bottles
    const shelfMat = std('#2b2622', 0.8);
    box(sw, 0.025, DR.shelf.d, shelfMat, sc, DR.shelf.y, R.z0 + DR.shelf.d / 2);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#3a1d08', roughness: 0.15, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
    glass.envMap = env;
    glass.envMapIntensity = 0.05;
    this.words.bottles.forEach((name, i) => {
      const bx = S.x0 + 0.25 + i * 0.42;
      const bt = new THREE.Group();
      bt.position.set(bx, DR.shelf.y + 0.0125, R.z0 + 0.1);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 24), glass);
      body.position.y = 0.1;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.05, 24), glass);
      neck.position.y = 0.225;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 16), std('#101010', 0.5));
      cap.position.y = 0.262;
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0505, 0.0505, 0.09, 24, 1, true, -0.9, 1.8),
        std('#ffffff', 0.9),
      );
      (label.material as THREE.MeshStandardMaterial).map = canvasTex(256, 128, (c) => {
        c.fillStyle = '#e8e2d0';
        c.fillRect(0, 0, 256, 128);
        c.fillStyle = '#1a1a1a';
        const r = fitText(c, name, { x: 12, y: 10, w: 232, h: 108 }, { id: `sixteen/darkroom/bottle-${i}`, family: 'Martian Mono', weight: 600, maxSize: 34, minSize: 12, upper: true, align: 'center', valign: 'middle', maxLines: 2 });
        drawFitted(c, r);
      });
      label.position.y = 0.1;
      label.rotation.y = Math.PI / 2 - 0.9 + 0.9;
      bt.add(body, neck, cap, label);
      g.add(bt);
    });
    // ---- the dry bench and the enlarger
    const B = DR.bench;
    box(B.x1 - B.x0, 0.04, 0.7, std('#25211d', 0.7), (B.x0 + B.x1) / 2, B.top - 0.02, -0.4);
    box(B.x1 - B.x0, B.top - 0.04, 0.66, std('#121212', 0.8), (B.x0 + B.x1) / 2, (B.top - 0.04) / 2, -0.42);
    const en = new THREE.Group();
    en.position.copy(DR.enlarger);
    const enMetal = std('#3a3a3a', 0.45, 0.7, 0.05);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.55), std('#1d1d1d', 0.6));
    base.position.y = 0.0125;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 16), enMetal);
    col.position.set(0, 0.5, -0.22);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.24, 3, 0.02), std('#2c2c2c', 0.5, 0.3, 0.05));
    head.position.set(0, 0.78, -0.08);
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), std('#0c0c0c', 0.9));
    bellows.position.set(0, 0.65, -0.06);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 20), enMetal);
    lens.position.set(0, 0.58, -0.06);
    this.enlargerGlow = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), this.enlargerGlow);
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(0, 0.554, -0.06);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.28), std('#d8d8d0', 0.7));
    easel.position.set(0, 0.031, 0.02);
    en.add(base, col, head, bellows, lens, lensGlass, easel);
    g.add(en);
    // ---- the luminous timer (a round dial on the wall): face, minute hand, sweep second hand
    const tm = new THREE.Group();
    tm.position.copy(DR.timer);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.06, 40), std('#1b1b1b', 0.45, 0.2, 0.05));
    caseM.rotation.x = Math.PI / 2;
    const faceTex = canvasTex(512, 512, (c) => {
      c.fillStyle = '#0a0a0a';
      c.fillRect(0, 0, 512, 512);
      c.translate(256, 256);
      c.strokeStyle = '#9dffb0';
      c.fillStyle = '#9dffb0';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const L = i % 5 === 0 ? 34 : 14;
        c.lineWidth = i % 5 === 0 ? 7 : 3;
        c.beginPath();
        c.moveTo(Math.sin(a) * (232 - L), -Math.cos(a) * (232 - L));
        c.lineTo(Math.sin(a) * 232, -Math.cos(a) * 232);
        c.stroke();
      }
      c.font = '700 44px "Martian Mono"';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        c.fillText(String(i * 5), Math.sin(a) * 160, -Math.cos(a) * 160);
      }
      const r = fitText(c, this.words.timer, { x: -90, y: 50, w: 180, h: 40 }, { id: 'sixteen/darkroom/timer', family: 'Martian Mono', weight: 500, maxSize: 26, minSize: 10, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      drawFitted(c, r);
    });
    const faceM = new THREE.Mesh(new THREE.CircleGeometry(0.1, 48), new THREE.MeshBasicMaterial({ map: faceTex, color: new THREE.Color(0.35, 0.35, 0.35) }));
    faceM.position.z = 0.031;
    const handMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.2, 0.6) });
    const sweepMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.25, 0.12) });
    this.timerHand = new THREE.Group();
    const hm = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 0.07), handMat);
    hm.position.y = 0.032;
    this.timerHand.add(hm);
    this.timerHand.position.z = 0.033;
    this.timerSweep = new THREE.Group();
    const sm2 = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.09), sweepMat);
    sm2.position.y = 0.04;
    this.timerSweep.add(sm2);
    this.timerSweep.position.z = 0.034;
    tm.add(caseM, faceM, this.timerHand, this.timerSweep);
    g.add(tm);
    // ---- the drying line (a sagging cord) with wooden pegs
    const Ln = DR.line;
    const cordPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 32; k++) {
      const u = k / 32;
      cordPts.push(V(Ln.x0 + (Ln.x1 - Ln.x0) * u, Ln.y - Ln.sag * 4 * u * (1 - u), Ln.z));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 64, 0.0025, 6), std('#bdb6a8', 0.9)));
    const pegMat = std('#a8865a', 0.75);
    const springMat = std('#8a8a8a', 0.3, 1, 0.08);
    const mkPeg = () => {
      const pg = new THREE.Group();
      for (const s of [-1, 1]) {
        const half = new THREE.Mesh(new RoundedBoxGeometry(0.011, 0.075, 0.007, 2, 0.003), pegMat);
        half.position.set(0, -0.025, s * 0.0045);
        pg.add(half);
      }
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0012, 6, 16), springMat);
      spring.rotation.y = Math.PI / 2;
      spring.position.y = -0.02;
      pg.add(spring);
      return pg;
    };
    const lineY = (x: number) => {
      const u = (x - Ln.x0) / (Ln.x1 - Ln.x0);
      return Ln.y - Ln.sag * 4 * u * (1 - u);
    };
    for (let i = 0; i < 9; i++) {
      const x = Ln.x0 + 0.25 + i * 0.38;
      if (Math.abs(x - Ln.printX) < 0.25) continue;
      const pg = mkPeg();
      pg.position.set(x, lineY(x), Ln.z);
      g.add(pg);
    }
    for (let i = 0; i < 2; i++) {
      const pg = mkPeg();
      this.pegs.push(pg);
      g.add(pg);
    }
    // a test strip already hanging (yesterday's)
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.2), std('#3a3936', 0.6));
    strip.position.set(-1.0, lineY(-1.0) - 0.12, Ln.z);
    g.add(strip);
    // ---- tongs (bamboo with rubber tips): one pair works the print, two rest on the other trays
    const bamboo = std('#b89a64', 0.6);
    const rubber = std('#d8d8d0', 0.6);
    const mkTongs = (tip: THREE.Material) => {
      const tg = new THREE.Group();
      for (const s of [-1, 1]) {
        const slat = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.004, 0.22, 2, 0.0018), bamboo);
        slat.position.set(s * 0.006, 0, -0.11);
        slat.rotation.y = s * 0.04;
        const tipM = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.008, 0.035, 2, 0.003), tip);
        tipM.position.set(s * 0.0045, 0, -0.215);
        tg.add(slat, tipM);
      }
      return tg;
    };
    this.tongs = mkTongs(rubber);
    g.add(this.tongs);
    [1, 2].forEach((i) => {
      const t2 = mkTongs(std(i === 1 ? '#b23a2e' : '#7e8790', 0.6));
      t2.position.set(T.xs[i] + 0.12, T.floor + T.h + 0.004, T.z + T.d / 2 + 0.06);
      t2.rotation.y = 0.35;
      g.add(t2);
    });
    // ---- the print
    const PW = 1280;
    const PH = Math.round((PW * (DR.print.h - 2 * DR.print.border)) / (DR.print.w - 2 * DR.print.border));
    const cvI = document.createElement('canvas');
    cvI.width = PW;
    cvI.height = PH;
    const cvS = document.createElement('canvas');
    cvS.width = PW;
    cvS.height = PH;
    drawNightExposure(cvI.getContext('2d')!, cvS.getContext('2d')!, PW, PH);
    const texI = new THREE.CanvasTexture(cvI);
    texI.colorSpace = THREE.NoColorSpace;
    texI.anisotropy = 8;
    texI.flipY = true;
    const texS = new THREE.CanvasTexture(cvS);
    texS.colorSpace = THREE.NoColorSpace;
    texS.anisotropy = 8;
    this.printMat = new THREE.ShaderMaterial({
      vertexShader: PRINT_VERT,
      fragmentShader: PRINT_FRAG_BODY,
      side: THREE.DoubleSide,
      uniforms: {
        tImg: { value: texI },
        tSeed: { value: texS },
        uDev: { value: 0 },
        uSeeds: { value: 1 },
        uSeedGlow: { value: 0.7 },
        uWet: { value: 1 },
        uSub: { value: 0 },
        uTime: { value: 0 },
        uCurl: { value: 0 },
        uHang: { value: 0 },
        uBorder: { value: DR.print.border },
        uSize: { value: new THREE.Vector2(DR.print.w, DR.print.h) },
        uSafePos: { value: new THREE.Vector3() },
        uRoomPos: { value: new THREE.Vector3() },
        uSafeCol: { value: SAFE_COL.clone().multiplyScalar(SAFE_POWER) },
        uRoomCol: { value: ROOM_COL.clone().multiplyScalar(ROOM_POWER) },
        uSafe: { value: 1 },
        uRoom: { value: 0 },
        uSeedCol: { value: lin(SH.seed) },
      },
    });
    const pg = new THREE.PlaneGeometry(DR.print.w, DR.print.h, 24, 20);
    // pivot at the top edge's centre (the edge the tongs and pegs hold)
    pg.translate(0, -DR.print.h / 2, 0);
    this.printMesh = new THREE.Mesh(pg, this.printMat);
    this.printMesh.renderOrder = 1;
    g.add(this.printMesh);
    // the sign over the door (inside)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), std('#ffffff', 0.8));
    (sign.material as THREE.MeshStandardMaterial).map = canvasTex(1024, 246, (c) => {
      c.fillStyle = '#1b1b1b';
      c.fillRect(0, 0, 1024, 246);
      c.fillStyle = '#d8d0c0';
      const r = fitText(c, this.words.sign, { x: 30, y: 20, w: 964, h: 206 }, { id: 'sixteen/darkroom/sign', family: 'Martian Mono', weight: 600, maxSize: 80, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    sign.position.set(DR.door.x, 2.25, R.z1 - 0.005);
    sign.rotation.y = Math.PI;
    g.add(sign);
  }

  /** world point of a named anchor */
  anchor(name: 'dev' | 'stop' | 'fix' | 'line' | 'timer' | 'enlarger' | 'safelight' | 'door', out = new THREE.Vector3()) {
    const T = DR.tray;
    const local: Record<string, THREE.Vector3> = {
      dev: V(T.xs[0], T.floor + T.liquid, T.z),
      stop: V(T.xs[1], T.floor + T.liquid, T.z),
      fix: V(T.xs[2], T.floor + T.liquid, T.z),
      line: V(DR.line.printX, DR.line.y - DR.line.sag, DR.line.z),
      timer: DR.timer.clone(),
      enlarger: DR.enlarger.clone().add(V(0, 0.4, 0)),
      safelight: DR.safelight.clone(),
      door: DR.door.clone(),
    };
    this.group.updateMatrixWorld(true);
    return out.copy(local[name]).applyMatrix4(this.group.matrixWorld);
  }

  /** world centre of the print */
  printCenter(out = new THREE.Vector3()) {
    this.printMesh.updateMatrixWorld(true);
    return out.set(0, -DR.print.h / 2, 0).applyMatrix4(this.printMesh.matrixWorld);
  }

  /** a named camera framing in world coordinates (portrait variants are wider and step back) */
  framing(name: DarkroomShot, portrait = false): { pos: THREE.Vector3; target: THREE.Vector3; fov: number } {
    const T = DR.tray;
    const dx = T.xs[0];
    const F: Record<DarkroomShot, { p: THREE.Vector3; t: THREE.Vector3; fov: number; pP?: THREE.Vector3; fovP?: number }> = {
      wide: { p: V(-0.55, 1.6, 2.15), t: V(0.55, 1.15, -0.4), fov: 52, pP: V(-0.4, 1.55, 2.3), fovP: 72 },
      tray: { p: V(dx - 0.22, 1.42, 0.38), t: V(dx, T.floor + 0.03, T.z), fov: 36, pP: V(dx - 0.18, 1.5, 0.45), fovP: 52 },
      trayMacro: { p: V(dx - 0.04, 1.2, 0.02), t: V(dx, T.floor, T.z - 0.01), fov: 34, pP: V(dx - 0.02, 1.28, 0.04), fovP: 46 },
      line: { p: V(DR.line.printX - 0.35, 1.62, 1.35), t: V(DR.line.printX, 1.76, DR.line.z), fov: 34, fovP: 50 },
      timer: { p: V(DR.timer.x + 0.12, DR.timer.y - 0.05, DR.timer.z + 0.55), t: DR.timer.clone(), fov: 30, fovP: 44 },
      enlarger: { p: V(DR.enlarger.x + 0.55, 1.45, 0.7), t: V(DR.enlarger.x, 1.1, DR.enlarger.z), fov: 40, fovP: 58 },
      safelight: { p: V(0.55, 0.98, 0.25), t: V(DR.safelight.x, DR.safelight.y - 0.2, DR.safelight.z), fov: 44, fovP: 62 },
    };
    const f = F[name];
    this.group.updateMatrixWorld(true);
    const M = this.group.matrixWorld;
    return {
      pos: (portrait && f.pP ? f.pP : f.p).clone().applyMatrix4(M),
      target: f.t.clone().applyMatrix4(M),
      fov: portrait ? (f.fovP ?? f.fov * 1.4) : f.fov,
    };
  }

  /** pose everything for time t */
  update(t: number, p: DarkroomParams = {}) {
    const develop = clamp01(p.develop ?? 0);
    const seeds = clamp01(p.seeds ?? 1);
    const seedGlow = clamp01(p.seedGlow ?? 0.7);
    const slide = clamp01(p.slide ?? 1);
    const lift = clamp01(p.lift ?? 0);
    const clip = clamp01(p.clip ?? 0);
    const rock = clamp01(p.rock ?? 0.5);
    const safe = clamp01(p.safelight ?? 1);
    const roomL = clamp01(p.roomLight ?? 0);
    const enl = clamp01(p.enlarger ?? 0);
    this.group.updateMatrixWorld(true);
    const M = this.group.matrixWorld;
    const safeW = this.light.safelight.getWorldPosition(new THREE.Vector3());
    const roomW = this.light.room.getWorldPosition(new THREE.Vector3());
    // lights
    this.light.safelight.intensity = SAFE_POWER * safe;
    this.light.room.intensity = ROOM_POWER * roomL;
    this.safeFace.color.copy(SAFE_COL).multiplyScalar(SAFE_FACE * (0.04 + 0.96 * safe));
    this.roomFace.color.copy(ROOM_COL).multiplyScalar(30 * roomL);
    this.enlargerGlow.color.setRGB(6 * enl, 5.4 * enl, 4.4 * enl);
    for (const lm of this.liquids) {
      const u = lm.uniforms;
      u.uTime.value = t;
      u.uRock.value = rock;
      u.uSafe.value = safe;
      u.uRoom.value = roomL;
      u.uSafePos.value.copy(safeW);
      u.uRoomPos.value.copy(roomW);
    }
    // the timer: minute hand and sweep second hand
    const secs = p.timer ?? t;
    this.timerSweep.rotation.z = -((secs % 60) / 60) * Math.PI * 2;
    this.timerHand.rotation.z = -((secs / 3600) % 1) * Math.PI * 2 - (secs / 60 / 60) * Math.PI * 2 * 0;
    // ---- the print's pose: held above the dev tray → slides in flat → lifted, hanging from the tongs → pegged up
    const T = DR.tray;
    const dev = V(T.xs[0], T.floor, T.z);
    const pm = this.printMesh;
    const q = new THREE.Quaternion();
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    // top edge (pivot) positions; the sheet's top edge faces the back wall when flat
    const inTray = dev.clone().add(V(0, 0.004, -DR.print.h / 2 + 0.0));
    inTray.z = T.z - DR.print.h / 2;
    const aboveTray = V(dev.x, T.floor + 0.2, T.z - 0.02);
    const held = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0));
    const hang = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, 0, 0));
    const lineY = (x: number) => {
      const u = (x - DR.line.x0) / (DR.line.x1 - DR.line.x0);
      return DR.line.y - DR.line.sag * 4 * u * (1 - u);
    };
    const onLine = V(DR.line.printX, lineY(DR.line.printX) - 0.03, DR.line.z);
    let pos = new THREE.Vector3();
    let sub = 0;
    let curl = 0.3;
    let hangAmt = 0;
    let wet = 1;
    if (clip > 0) {
      // from above the tray to the line along an arc
      const u = sm(clip);
      const mid = aboveTray.clone().lerp(onLine, 0.5).add(V(0, 0.35, 0.35));
      const a = aboveTray.clone().lerp(mid, u);
      const b = mid.clone().lerp(onLine, u);
      pos = a.lerp(b, u);
      q.copy(hang);
      hangAmt = 1 - u * 0.7;
      curl = 0.6;
      wet = 1;
    } else if (lift > 0) {
      const u = sm(lift);
      // the tongs pinch the top edge and draw it up and out; the sheet swings from flat to hanging
      pos = inTray.clone().lerp(aboveTray, u);
      pos.y += Math.sin(u * Math.PI) * 0.05;
      q.copy(flat).slerp(hang, sm(u * 1.4));
      sub = 1 - sm(u * 3);
      hangAmt = u;
      curl = 0.3 + 0.3 * u;
    } else {
      // the slide: held above the tray at an angle, then laid in and pushed under
      const u = sm(slide);
      const start = aboveTray.clone().add(V(0, 0.02, 0.05));
      pos = start.lerp(inTray, u);
      q.copy(held).slerp(flat, sm(u * 1.15));
      sub = sm((u - 0.6) / 0.4);
      curl = 0.5 * (1 - u) + 0.15;
    }
    pm.position.copy(pos);
    pm.quaternion.copy(q);
    const pu = this.printMat.uniforms;
    pu.uDev.value = develop;
    pu.uSeeds.value = seeds;
    pu.uSeedGlow.value = seedGlow;
    pu.uWet.value = wet;
    pu.uSub.value = sub;
    pu.uTime.value = t;
    pu.uCurl.value = curl;
    pu.uHang.value = hangAmt;
    pu.uSafe.value = safe;
    pu.uRoom.value = roomL;
    pu.uSafePos.value.copy(safeW);
    pu.uRoomPos.value.copy(roomW);
    // the tongs: holding the print's top edge while it is held, lifted or carried; else resting across the tray
    const tg = this.tongs;
    if (slide < 1 || lift > 0 || clip > 0) {
      const edge = pos.clone();
      tg.position.copy(edge).add(V(0, 0.01, 0.0));
      // the tongs come from the camera side, angled down onto the edge
      tg.rotation.set(-0.7, 0.15, 0);
      if (clip >= 1) {
        tg.position.copy(V(T.xs[0] + 0.1, T.floor + T.h + 0.004, T.z + T.d / 2 + 0.06));
        tg.rotation.set(0, -0.3, 0);
      }
    } else {
      tg.position.copy(V(T.xs[0] + 0.12, T.floor + T.h + 0.004, T.z + T.d / 2 + 0.06));
      tg.rotation.set(0, -0.35, 0);
    }
    // the pegs: on the line at the print's top corners once clipped, else waiting on the line nearby
    const pc = sm((clip - 0.85) / 0.15);
    this.pegs.forEach((pg, i) => {
      const s = i ? 1 : -1;
      const x = DR.line.printX + s * (DR.print.w / 2 - 0.03);
      const waitX = DR.line.printX + s * 0.22;
      const px = waitX + (x - waitX) * pc;
      pg.position.set(px, lineY(px), DR.line.z);
    });
    void M;
  }
}
