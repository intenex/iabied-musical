import * as THREE from 'three';
import { ShHand } from './sh-hand.ts';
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
 *   const dr = new Darkroom(ctx.cin);                 // setup(); its own red reflection map; words: copy.ts › DARKROOM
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
 *     setDown: 1,       // 0..1 after the slide, the hand lays the tongs on the tray's rim (TONGS_DOWN: the arc)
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
 *   DR, darkroomLineY(x)   the room's local layout, and the drying line's height at local x (to peg your own prints)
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
  /** a second safelight, hung from the ceiling in front of the drying line (lights prints on the line) */
  safelight2: new THREE.Vector3(0.2, 2.25, 1.15),
  room_light: new THREE.Vector3(0.0, 2.42, 0.8),
  line: { z: 0.35, y: 1.95, x0: -1.75, x1: 1.75, sag: 0.05, printX: 0.6 },
  timer: new THREE.Vector3(-0.55, 1.35, -0.72),
  enlarger: new THREE.Vector3(-1.05, 0.9, -0.42),
  door: new THREE.Vector3(-0.9, 1.0, 2.4),
  shelf: { y: 1.58, d: 0.2 },
};

/** the drying line's height at local x (it sags in the middle): for anything you peg on it */
export function darkroomLineY(x: number) {
  const L = DR.line;
  const u = (x - L.x0) / (L.x1 - L.x0);
  return L.y - L.sag * 4 * u * (1 - u);
}

/** the seed motif: a teardrop with a seam, in a unit box (0..1), drawn with Path2D or traced as a light path */
export const SEED_PATH = 'M0.5 0.02 C0.78 0.22 0.9 0.5 0.84 0.72 C0.78 0.92 0.62 0.99 0.5 0.99 C0.38 0.99 0.22 0.92 0.16 0.72 C0.1 0.5 0.22 0.22 0.5 0.02 Z';

export type DarkroomShot = 'wide' | 'tray' | 'trayWide' | 'trayMacro' | 'line' | 'timer' | 'enlarger' | 'safelight';

export interface DarkroomParams {
  develop?: number;
  seeds?: number;
  seedGlow?: number;
  slide?: number;
  lift?: number;
  clip?: number;
  /** 0..1 after the slide: the hand opens the tongs off the sheet and lays them on the tray's rim (undefined: they
   *  are at rest the moment the slide ends; they used to jump there in one frame, sweep 7) */
  setDown?: number;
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
/** the tongs laid down after the slide (setDown 0 → 1): they open over the first `open` of it, rise `arc` m at the
 *  middle of the carry to the rim, and the hand fades over the last `fade` (sweep 7) */
const TONGS_DOWN = { open: 0.2, arc: 0.07, fade: 0.42 };
/** the hand on the tongs (tongs-local): where its pads pinch them (m from the tips), the forearm's way (dark-room space:
 *  out to the person standing at the trays' right, a little up and toward the lens; sweep 9: it pointed back at the
 *  lens, so the sleeve read end-on as a tube with a pink disc), how far it withdraws along it as it lets go (m) */
const TONGS_GRIP = { at: 0.172, arm: new THREE.Vector3(0.85, 0.4, 0.34).normalize(), leave: 0.75 };
/** the slide into the developer (br S4) starts with the sheet's top edge this high over the tray's floor (m), low enough
 *  that the tongs and the hand holding it are in the shot from its first frame (sweep 9: from 0.36 the hand was above
 *  the frame and the sheet came down into the tray by itself, a pale slab) */
const TONGS_SLIDE = { from: 0.25 };
/** carrying the print to the line (clip): the forearm comes in from the frame's right, under the line, not across the print
 *  (`armLine`); the hand and tongs let go and withdraw along it over the last `leaveFrom`..1 of the clip */
const TONGS_LINE = { armLine: new THREE.Vector3(0.93, 0.02, 0.36).normalize(), leaveFrom: 0.74, away: 0.95 };
const HAND_SLEEVE = 0x9a9a98;
/** where the working tongs rest in the developer: the tips `dy` m from the liquid's surface (−0.024: down on the
 *  tray's ribs, 1 mm clear), `dx`/`dz` from the tray's right-front corner, tilted `tilt` rad (x) and turned `turn`
 *  (y) so the slat lies on the rim's inner edge 0.8 mm clear (sweep 7: they rested at the surface at −0.2 rad and
 *  the slat sank 7-8 mm through the right wall's rim, br S4-S5 188.5-193; re-probe with tools/mvqa/collide.mts 186-194) */
const TONGS_REST = { dx: -0.05, dy: -0.024, dz: -0.06, tilt: -0.43, turn: 0.25 };
/** the spare tongs in the stop and fix trays (closed): the tips on the ribs, the slat on the front rim ~1 mm clear
 *  (they rested at the surface at −0.22 rad, 13-17 mm through the front rim) */
const TONGS_SPARE = { dx: -0.06, dy: -0.023, dz: 0.06, tilt: -0.555, turn: -0.5 };
const sm = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lin = (hex: string) => new THREE.Color(hex);

/** safelight colour (linear) and the white room light */
const SAFE_COL = lin(SH.safelight);
const ROOM_COL = new THREE.Color(1.0, 0.93, 0.84);
/** HDR power of the safelight (candela-ish, three's physical point light) */
const SAFE_POWER = 2.4;
/**
 * The safelight's filter glass, as the eye sees it (sweep 7: the face was a flat plate at 9x the colour, so the filmic
 * curve and the bloom blew it to a white-hot block in O6's drying line and br S5). Now a lit filter: the bulb's hotspot
 * behind the glass (`hot`: centre and radius in the face's 0..1, y down) at `peak` x the colour, falling to `edge` of
 * that at the rim, the frosted glass's mottle (`frost`), and a dark gasket inside the bezel (`gasket`, a share of the
 * face's height). It's only what the camera sees: the room's light is `SAFE_POWER`'s.
 */
const SAFE_GLASS = { peak: 1.4, edge: 0.3, hot: { x: 0.5, y: 0.42, r: 0.7 }, frost: 0.05, gasket: 0.07 };
/** the filter's own colour (linear): a deeper red than the light it passes, so the glass reads red, not salmon */
const SAFE_GLASS_COL = new THREE.Color().setRGB(1, 0.035, 0.006);
const ROOM_POWER = 6;
/** the ceiling safelight's share of the main one's power */
const SAFE2_K = 0.55;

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
  // the camera: eye height 1.5 m in the middle of the main aisle, looking down it (one-point perspective)
  const f = W * 0.62;
  const vp = { x: W * 0.5, y: H * 0.5 };
  const EYE = 1.5;
  const P = (X: number, Y: number, Z: number) => ({ x: vp.x + (X * f) / Z, y: vp.y - ((Y - EYE) * f) / Z });
  const AISLE = 1.6; // half-width of the aisle (m)
  const RACK_H = 2.4;
  const CEIL = 4.2;
  // ---- the skylight: a long glazed strip down the ceiling, the sky in it drawn by sixteen hours of star arcs
  const sky = [P(-1.2, CEIL, 1.4), P(1.2, CEIL, 1.4), P(1.2, CEIL, 80), P(-1.2, CEIL, 80)];
  c.save();
  c.beginPath();
  sky.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  const sg = c.createLinearGradient(0, 0, 0, vp.y);
  sg.addColorStop(0, '#2a2c30');
  sg.addColorStop(1, '#0c0d0f');
  c.fillStyle = sg;
  c.fill();
  c.clip();
  const pole = { x: W * 0.56, y: -H * 0.35 };
  for (let i = 0; i < 340; i++) {
    const r = H * (0.38 + 0.6 * h1(i * 3.1));
    const a0 = h1(i * 7.7) * Math.PI * 2;
    const len = (240 / 180) * Math.PI;
    const b = 0.2 + 0.8 * Math.pow(h1(i * 1.3), 4);
    c.strokeStyle = `rgba(255,255,255,${0.3 + 0.7 * b})`;
    c.lineWidth = 0.7 + 2.2 * b;
    c.beginPath();
    c.arc(pole.x, pole.y, r, a0, a0 + len);
    c.stroke();
  }
  c.restore();
  // the skylight's glazing bars (cross bars every 3 m)
  c.strokeStyle = '#030303';
  for (let z = 1.5; z < 80; z += 3) {
    const a = P(-1.2, CEIL, z);
    const b = P(1.2, CEIL, z);
    c.lineWidth = Math.max(1, 60 / z);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  // ---- the racks on both sides: dark faces lit faintly by their own LEDs, rails of LED dots, cable trays above
  for (const side of [-1, 1]) {
    for (let k = 0; k < 40; k++) {
      const z0 = 1.2 + k * 1.25;
      const z1 = z0 + 1.15;
      const q = [P(side * AISLE, 0, z0), P(side * AISLE, RACK_H, z0), P(side * AISLE, RACK_H, z1), P(side * AISLE, 0, z1)];
      c.beginPath();
      q.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.closePath();
      const v = 14 + Math.floor(h1(k * 3 + side) * 8);
      c.fillStyle = `rgb(${v},${v},${v + 1})`;
      c.fill();
      // perforated door: a faint grid
      if (z0 < 10) {
        c.strokeStyle = 'rgba(255,255,255,0.035)';
        c.lineWidth = 1;
        for (let y = 0.1; y < RACK_H; y += 0.08) {
          const a = P(side * AISLE, y, z0);
          const b = P(side * AISLE, y, z1);
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
      }
      // LED rails: 8 rows of status lights per rack; the blinking ones are short streaks in sixteen hours
      for (let row = 0; row < 8; row++) {
        const y = 0.3 + row * 0.26;
        for (let j = 0; j < 6; j++) {
          const z = z0 + 0.1 + j * 0.17;
          const p = P(side * (AISLE - 0.01), y, z);
          const s = Math.max(0.7, 9 / z);
          const b = h1(k * 131 + row * 17 + j * 3 + (side > 0 ? 7 : 0));
          c.fillStyle = `rgba(255,255,255,${0.25 + 0.75 * b})`;
          c.beginPath();
          c.arc(p.x, p.y, s * (b > 0.85 ? 0.9 : 0.55), 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    // the cable tray along the top of each rack row
    const a = P(side * AISLE, RACK_H + 0.35, 1.2);
    const b = P(side * AISLE, RACK_H + 0.35, 90);
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  // ---- the floor: cold-aisle tiles with vents, half-mirror
  c.strokeStyle = 'rgba(255,255,255,0.05)';
  c.lineWidth = 1;
  for (let z = 1.2; z < 60; z += 0.6) {
    const a = P(-AISLE, 0, z);
    const b = P(AISLE, 0, z);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.stroke();
  }
  // ---- THE TRAILS: Sable's thinking, sixteen hours of it. Streams flow down the aisle at many heights (like a night
  // highway in a long exposure), braid, and some rise toward the skylight (the spare thinking). Each stream is a
  // world-space curve projected through the camera.
  type Stream = { pts: { x: number; y: number }[]; refl: { x: number; y: number }[]; w: number; b: number; seeds: boolean };
  const streams: Stream[] = [];
  const N = 30;
  for (let i = 0; i < N; i++) {
    const lane = (h1(i * 5.3) - 0.5) * 2 * (AISLE - 0.25);
    const y0 = 0.25 + 3.2 * Math.pow(h1(i * 9.1), 1.3);
    const weave = 0.08 + 0.25 * h1(i * 2.7);
    const wl = 2.5 + 6 * h1(i * 6.1);
    const ph = h1(i * 4.4) * 6.28;
    const rises = h1(i * 3.3) > 0.72;
    const pts: { x: number; y: number }[] = [];
    const refl: { x: number; y: number }[] = [];
    for (let k = 0; k <= 160; k++) {
      const z = 1.0 * Math.pow(70, k / 160);
      let X = lane + Math.sin(z / wl + ph) * weave;
      let Y = y0 + Math.cos(z / (wl * 0.7) + ph) * weave * 0.6;
      if (rises && z > 4) {
        const u = Math.min(1, (z - 4) / 10);
        Y += u * u * (CEIL - 0.2 - y0);
        X *= 1 - 0.6 * u;
      }
      pts.push(P(X, Math.min(Y, CEIL - 0.1), z));
      refl.push(P(X, -Math.min(Y, CEIL - 0.1), z));
    }
    streams.push({ pts, refl, w: 1.2 + 4.5 * h1(i * 1.9), b: 0.45 + 0.55 * h1(i * 2.2), seeds: h1(i * 8.3) < 0.62 });
  }
  const strokeStream = (s: Stream, scaleW = 1, alphaK = 1) => {
    for (const [lw, al] of [
      [s.w * 5, 0.05],
      [s.w * 2.2, 0.14],
      [s.w, 0.5 * s.b + 0.3],
      [Math.max(0.8, s.w * 0.35), 0.95],
    ] as const) {
      c.strokeStyle = `rgba(255,255,255,${al * alphaK})`;
      c.lineWidth = lw * scaleW;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      s.pts.forEach((p, k) => (k ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.stroke();
    }
  };
  c.globalCompositeOperation = 'lighter';
  // the floor's half-mirror: each stream reflected (mirrored about its floor point), faint
  c.save();
  c.beginPath();
  c.rect(0, vp.y, W, H - vp.y);
  c.clip();
  for (const s of streams) strokeStream({ ...s, pts: s.refl }, 1.4, 0.13);
  c.restore();
  for (const s of streams) strokeStream(s);
  // two ghosts far down the aisle (the engineers leaving at the start of the night): faint, translucent
  for (const [X, Z, a] of [
    [-0.5, 14, 0.16],
    [0.35, 17, 0.12],
  ] as const) {
    const foot = P(X, 0, Z);
    const head = P(X, 1.75, Z);
    const hgt = foot.y - head.y;
    c.fillStyle = `rgba(255,255,255,${a})`;
    c.beginPath();
    c.ellipse(foot.x, head.y + hgt * 0.07, hgt * 0.06, hgt * 0.07, 0, 0, Math.PI * 2);
    c.fill();
    c.fillRect(foot.x - hgt * 0.1, head.y + hgt * 0.16, hgt * 0.2, hgt * 0.42);
    c.fillRect(foot.x - hgt * 0.08, head.y + hgt * 0.58, hgt * 0.07, hgt * 0.42);
    c.fillRect(foot.x + hgt * 0.01, head.y + hgt * 0.58, hgt * 0.07, hgt * 0.42);
  }
  c.globalCompositeOperation = 'source-over';
  // ---- THE SEEDS: small teardrops pressed into the streams at a regular step, repeated like watermarks
  const path = new Path2D(SEED_PATH);
  for (let i = 0; i < streams.length; i++) {
    const s = streams[i];
    if (!s.seeds) continue;
    for (let k = 10 + (i % 7) * 3; k < s.pts.length - 4; k += 16) {
      const p = s.pts[k];
      const q = s.pts[k + 2];
      const size = Math.max(9, Math.hypot(q.x - p.x, q.y - p.y) * 0.9) * 1.25;
      if (size > 46) continue;
      seed.save();
      seed.translate(p.x, p.y);
      seed.rotate(Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2);
      seed.scale(size, size * 1.35);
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
  uniform vec3 uSafePos, uSafe2Pos, uSafeCol, uRoomPos, uRoomCol, uSeedCol;
  uniform float uSafe, uSafe2K, uRoom;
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
    float D = pow(max(1.0 - L, 0.0), 0.85);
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
    vec3 L2 = uSafe2Pos - vW; float d2 = length(L2); L2 /= d2;
    vec3 E2 = uSafeCol * uSafe * uSafe2K * max(dot(N, L2), 0.0) / (d2 * d2);
    col += alb * (Es + Er + E2) / PI;
    col += alb * vec3(0.0022, 0.0009, 0.0006); // the room's red bounce
    // wet sheen: the safelight's highlight on the wet emulsion
    vec3 H = normalize(Ls + V);
    float sp = pow(max(dot(N, H), 0.0), 90.0) * uWet;
    col += uSafeCol * uSafe * sp * 0.6 / (ds * ds);
    vec3 Hr = normalize(Lr + V);
    col += uRoomCol * uRoom * pow(max(dot(N, Hr), 0.0), 90.0) * uWet * 0.4 / (dr * dr);
    vec3 H2 = normalize(L2 + V);
    col += uSafeCol * uSafe * uSafe2K * pow(max(dot(N, H2), 0.0), 90.0) * uWet * 0.6 / (d2 * d2);
    // the seeds' amber gleam (the film's colour for seeds)
    col += uSeedCol * uSeedCol * dS * inImg * front * uSeedGlow * 0.5;
    gl_FragColor = vec4(col, 1.0);
  }`;


// ---------------------------------------------------------------- liquid surface (developer, stop, fix)
const LIQ_VERT = /* glsl */ `
  varying vec3 vW; varying vec2 vUv;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LIQ_FRAG = /* glsl */ `
  uniform float uTime, uRock, uSafe, uRoom, uSeed, uStir;
  uniform vec3 uSafePos, uSafeCol, uRoomPos, uRoomCol, uTint;
  uniform vec2 uHalf; // tray half-size (m)
  varying vec3 vW; varying vec2 vUv;
  void main(){
    // rocking: a slow standing slosh across the tray, a travelling wave, and fine ripples; uStir = a disturbance
    vec2 q = vUv * 2.0 - 1.0;
    float ph = uTime * 2.2 + uSeed * 6.0;
    vec2 g = vec2(-sin(q.x * 1.5708) * cos(ph) * 0.05, -sin(q.y * 1.5708) * cos(ph * 0.83 + 1.0) * 0.025) * uRock;
    float tw = sin((q.x * uHalf.x + q.y * uHalf.y * 0.4) * 38.0 - uTime * 5.0 + uSeed);
    g += vec2(cos((q.x * uHalf.x) * 38.0 - uTime * 5.0 + uSeed), 0.4) * 0.018 * uRock * (0.5 + 0.5 * tw);
    // (sweep 8: warped, so the safelight's glints don't fall in a lattice of bright squares on the wet print)
    vec2 qr = q + 0.2 * vec2(sin(q.y * 7.0 + uSeed * 2.0 + uTime * 0.4), cos(q.x * 9.0 + uSeed));
    g += vec2(sin(qr.x * 61.0 + uTime * 3.1 + uSeed * 3.0) + sin(qr.y * 47.0 + qr.x * 13.0 - uTime * 2.3), sin(qr.y * 53.0 - uTime * 2.7) + cos(qr.x * 29.0 + uTime * 1.9)) * 0.006 * (0.25 + uRock + uStir * 3.0);
    vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 V = normalize(cameraPosition - vW);
    float F = 0.02 + 0.98 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
    vec3 R = reflect(-V, N);
    vec3 Ls = normalize(uSafePos - vW);
    vec3 Lr = normalize(uRoomPos - vW);
    float ds = length(uSafePos - vW), dr = length(uRoomPos - vW);
    // the lamps seen in the surface (the safelight's filter is a soft-edged rectangle, so a broad and a sharp lobe)
    float hs = pow(max(dot(R, Ls), 0.0), 420.0) * 9.0 + pow(max(dot(R, Ls), 0.0), 40.0) * 0.9;
    float hr = pow(max(dot(R, Lr), 0.0), 900.0) * 40.0 + pow(max(dot(R, Lr), 0.0), 50.0) * 0.6;
    vec3 col = uSafeCol * uSafe * hs / (ds * ds) + uRoomCol * uRoom * hr / (dr * dr);
    // the dark red room reflected: brighter where the reflection looks up toward the lamp's wall
    float up = clamp(R.y, 0.0, 1.0);
    col += (uSafeCol * uSafe * (0.004 + 0.012 * up * up) + uRoomCol * uRoom * 0.002 * up) * F * 3.0;
    // the meniscus: a thin bright line where the liquid climbs the tray wall
    vec2 e = (1.0 - abs(q)) * uHalf;
    float men = exp(-min(e.x, e.y) / 0.0025);
    col += (uSafeCol * uSafe / (ds * ds) + uRoomCol * uRoom / (dr * dr)) * men * 0.05;
    float a = clamp(0.12 + F * 0.8 + men * 0.5, 0.0, 1.0);
    col += uTint * (uSafeCol * uSafe / (ds * ds) + uRoomCol * uRoom / (dr * dr)) * 0.02;
    gl_FragColor = vec4(col, a);
  }`;

// ---------------------------------------------------------------- the room's reflection map
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** what glossy things in the darkroom reflect: black, the safelight's glowing filter up on the back wall, a faint red room */
export function darkroomEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hit = envCache.get(renderer);
  if (hit) return hit;
  const scene = new THREE.Scene();
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `varying vec3 vP; void main(){ vec3 d = normalize(vP);
          vec3 c = vec3(0.05, 0.008, 0.003) * smoothstep(-0.3, 0.9, d.y) + vec3(0.002, 0.0005, 0.0003);
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    ),
  );
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(SH.safelight).multiplyScalar(6), side: THREE.DoubleSide }));
  lamp.position.set(0, 9, -12);
  lamp.lookAt(0, 0, 0);
  scene.add(lamp);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  envCache.set(renderer, tex);
  return tex;
}

// ---------------------------------------------------------------- geometry helpers
/** a rounded rectangle (half sizes hx, hz, corner radius r) as n points, CCW seen from above */
function roundRect(hx: number, hz: number, r: number, n = 40): [number, number][] {
  const pts: [number, number][] = [];
  const per = Math.max(2, Math.floor(n / 4));
  const cs: [number, number, number][] = [
    [hx - r, hz - r, 0],
    [-(hx - r), hz - r, Math.PI / 2],
    [-(hx - r), -(hz - r), Math.PI],
    [hx - r, -(hz - r), (3 * Math.PI) / 2],
  ];
  for (const [cx, cz, a0] of cs)
    for (let i = 0; i <= per; i++) {
      const a = a0 + (i / per) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  return pts;
}

/** a darkroom tray: a lofted shell (floor, flared walls, a rolled rim), open at the top */
function trayGeometry(w: number, d: number, h: number) {
  const rings: { hx: number; hz: number; y: number; r: number }[] = [
    { hx: 0.0005, hz: 0.0005, y: 0, r: 0.0002 },
    { hx: w / 2 - 0.03, hz: d / 2 - 0.03, y: 0, r: 0.02 },
    { hx: w / 2 - 0.022, hz: d / 2 - 0.022, y: 0.003, r: 0.022 },
    { hx: w / 2 - 0.008, hz: d / 2 - 0.008, y: h * 0.9, r: 0.03 },
    { hx: w / 2, hz: d / 2, y: h, r: 0.034 },
    { hx: w / 2 + 0.008, hz: d / 2 + 0.008, y: h + 0.002, r: 0.04 },
    { hx: w / 2 + 0.012, hz: d / 2 + 0.012, y: h - 0.006, r: 0.042 },
  ];
  const n = 48;
  const ringPts = rings.map((r) => roundRect(r.hx, r.hz, r.r, n).map(([x, z]) => new THREE.Vector3(x, r.y, z)));
  const m = ringPts[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  ringPts.forEach((ring) => ring.forEach((p) => pos.push(p.x, p.y, p.z)));
  for (let k = 0; k < ringPts.length - 1; k++)
    for (let i = 0; i < m; i++) {
      const a = k * m + i;
      const b = k * m + ((i + 1) % m);
      const c = (k + 1) * m + i;
      const dd = (k + 1) * m + ((i + 1) % m);
      idx.push(a, c, b, b, c, dd);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a flat rounded rectangle (for liquid surfaces), uv 0..1 across it */
function roundRectGeometry(hx: number, hz: number, r: number) {
  const shape = new THREE.Shape();
  roundRect(hx, hz, r, 48).forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  const g = new THREE.ShapeGeometry(shape, 8);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + hx) / (2 * hx), (p.getZ(i) + hz) / (2 * hz));
  return g;
}

/** one bamboo tong slat: tapered, slightly bowed, extruded */
function slatGeometry(len: number, w0: number, w1: number, t: number, bow: number) {
  const shape = new THREE.Shape();
  const n = 16;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const w = w0 + (w1 - w0) * u;
    pts.push([u * len, Math.sin(u * Math.PI) * bow + w / 2]);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    const w = w0 + (w1 - w0) * u;
    pts.push([u * len, Math.sin(u * Math.PI) * bow - w / 2]);
  }
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: t * 0.25, bevelSize: t * 0.25, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -t / 2);
  // length along +z, width along x, thickness along y
  g.rotateY(-Math.PI / 2);
  g.rotateZ(Math.PI / 2);
  return g;
}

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

/** the safelight's filter glass as a linear gain map (1 at the bulb's hotspot): a rectangle with its gasket, or a disc */
function safeGlassTex(rect: boolean) {
  const G = SAFE_GLASS;
  const W = rect ? 256 : 128;
  const H = rect ? 184 : 128;
  return canvasTex(W, H, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    const g = c.createRadialGradient(G.hot.x * W, (rect ? G.hot.y : 0.5) * H, 0, G.hot.x * W, (rect ? G.hot.y : 0.5) * H, G.hot.r * Math.max(W, H) * (rect ? 1 : 0.72));
    const v = (k: number) => {
      const x = Math.round(255 * k);
      return `rgb(${x},${x},${x})`;
    };
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      g.addColorStop(u, v(1 - (1 - G.edge) * Math.pow(u, 0.8)));
    }
    c.fillStyle = g;
    if (rect) {
      const b = G.gasket * H;
      c.beginPath();
      c.roundRect(b, b, W - 2 * b, H - 2 * b, b * 0.8);
      c.fill();
    } else {
      c.beginPath();
      c.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
      c.fill();
    }
    // the frosted glass's mottle (a fixed seed, so every frame is the same)
    const img = c.getImageData(0, 0, W, H);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < img.data.length; i += 4) {
      const k = 1 + (rnd() - 0.5) * 2 * G.frost;
      for (let ch = 0; ch < 3; ch++) img.data[i + ch] = Math.min(255, img.data[i + ch] * k);
    }
    c.putImageData(img, 0, 0);
  }, false);
}

/** the masking tape over each tray (m): a plain label, and the taller one with the gloss (sweep 9: the developer's
 *  gloss, = TOMORROW'S TRAINING, is the bridge's one picture of what the darkroom stands for; at 0.22 x 0.069 m its
 *  line was a few px high in br S4, and in dark red it vanished under the red safelight: now black grease pencil, as
 *  large as the label) */
const TAPE = { w: 0.22, h: 0.069, glossW: 0.33, glossH: 0.125 };
/** a strip of masking tape with marker writing (and an optional grease-pencil gloss) */
function tapeLabel(label: string, gloss: string, id: string) {
  const H = gloss ? 288 : 160;
  return canvasTex(512, H, (c) => {
    c.fillStyle = '#d9cfae';
    c.beginPath();
    // torn ends
    const n = Math.round((H - 20) / 17);
    c.moveTo(6, 10);
    for (let i = 0; i <= n; i++) c.lineTo(500 + (i % 2) * 8, 10 + (i * (H - 20)) / n);
    for (let i = n; i >= 0; i--) c.lineTo(4 + (i % 2) * 9, 10 + (i * (H - 20)) / n);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(120,100,60,0.12)';
    for (let i = 0; i < 40; i++) c.fillRect(h1(i) * 500, 10, 2, H - 20);
    c.fillStyle = '#16140f';
    const r = fitText(c, label, { x: 22, y: 14, w: 470, h: gloss ? 120 : 132 }, { id: `${id}-label`, family: 'Martian Mono', weight: 600, maxSize: 70, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 1 });
    drawFitted(c, r);
    if (gloss) {
      c.fillStyle = '#1c1310';
      const g = fitText(c, gloss, { x: 22, y: 136, w: 470, h: 130 }, { id: `${id}-gloss`, family: 'Fraunces', weight: 700, italic: true, maxSize: 64, minSize: 14, align: 'center', valign: 'middle', maxLines: 2 });
      drawFitted(c, g);
    }
  });
}

// ---------------------------------------------------------------- the darkroom
export class Darkroom {
  readonly group = new THREE.Group();
  readonly light: { safelight: THREE.PointLight; safelight2: THREE.PointLight; room: THREE.PointLight };
  /** the print and its tongs (and the ghost hand on them) */
  private printMesh: THREE.Mesh;
  private printMat: THREE.ShaderMaterial;
  private liquids: THREE.ShaderMaterial[] = [];
  private tongs: THREE.Group;
  private tongArms: THREE.Object3D[] = [];
  /** the hand that works the tongs (heroes/sh-hand.ts); await `ready` in setup */
  private hand: ShHand | null = null;
  readonly ready: Promise<void>;
  private pegs: THREE.Group[] = [];
  private safeFace: THREE.MeshBasicMaterial;
  private safeFace2: THREE.MeshBasicMaterial;
  private roomFace: THREE.MeshBasicMaterial;
  private enlargerGlow: THREE.MeshBasicMaterial;
  private timerHand: THREE.Object3D;
  private timerSweep: THREE.Object3D;
  private fill: THREE.HemisphereLight;
  private envMats: THREE.MeshStandardMaterial[] = [];
  private words: DarkroomWords;

  /**
   * @param src the Cinema (preferred: the room builds its own red reflection map) or any env texture
   * @param words override copy.ts › DARKROOM
   */
  constructor(src: THREE.Texture | { renderer: THREE.WebGLRenderer }, words: Partial<DarkroomWords> = {}) {
    this.words = { ...DARKROOM, ...words };
    const env = 'renderer' in src ? darkroomEnv(src.renderer) : src;
    const ownEnv = 'renderer' in src;
    const g = this.group;
    g.name = 'darkroom';
    const std = (color: string | THREE.Color, rough = 0.8, metal = 0, envI = 1) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      m.envMap = env;
      m.envMapIntensity = ownEnv ? envI : envI * 0.01;
      m.userData.envI = m.envMapIntensity;
      this.envMats.push(m);
      return m;
    };
    const R = DR.room;
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    // ---- the room: matte black walls (a faint roller texture), a dark lino floor, a ceiling
    const wallTex = canvasTex(512, 512, (c) => {
      c.fillStyle = '#4a4a4a';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 4000; i++) {
        const v = 60 + Math.floor(h1(i * 1.7) * 30);
        c.fillStyle = `rgba(${v},${v},${v},0.25)`;
        c.fillRect(h1(i * 3.3) * 512, h1(i * 5.1) * 512, 2 + h1(i) * 3, 1 + h1(i * 2.2) * 2);
      }
    });
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(3, 2);
    const wallMat = std('#2a2826', 0.92, 0, 0.4);
    wallMat.map = wallTex;
    const floorMat = std('#1c1a18', 0.55, 0, 0.6);
    const W = R.x1 - R.x0;
    const D = R.z1 - R.z0;
    box(W, 0.02, D, floorMat, 0, -0.01, (R.z0 + R.z1) / 2);
    box(W, 0.02, D, wallMat, 0, R.h + 0.01, (R.z0 + R.z1) / 2);
    box(W, R.h, 0.02, wallMat, 0, R.h / 2, R.z0 - 0.01);
    box(W, R.h, 0.02, wallMat, 0, R.h / 2, R.z1 + 0.01);
    box(0.02, R.h, D, wallMat, R.x0 - 0.01, R.h / 2, (R.z0 + R.z1) / 2);
    box(0.02, R.h, D, wallMat, R.x1 + 0.01, R.h / 2, (R.z0 + R.z1) / 2);
    // ---- white glazed tiles behind the sink (grout lines in a canvas texture)
    const tileTex = canvasTex(512, 256, (c) => {
      c.fillStyle = '#6d6d69';
      c.fillRect(0, 0, 512, 256);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 8; x++) {
          const v = 222 + Math.floor(h1(x * 13 + y * 7) * 18);
          c.fillStyle = `rgb(${v},${v},${v - 6})`;
          c.fillRect(x * 64 + 2.5, y * 64 + 2.5, 59, 59);
          // a stain or two from years of splashes
          if (h1(x * 7 + y * 31) > 0.8) {
            c.fillStyle = 'rgba(120,90,40,0.12)';
            c.beginPath();
            c.ellipse(x * 64 + 20 + h1(x) * 20, y * 64 + 40, 14, 8, 0, 0, Math.PI * 2);
            c.fill();
          }
        }
    });
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    const S = DR.sink;
    const tileW = S.x1 - S.x0;
    tileTex.repeat.set(tileW / (0.15 * 8), 0.62 / (0.15 * 4));
    const tileMat = std('#ffffff', 0.18, 0, 1.2);
    tileMat.map = tileTex;
    box(tileW, 0.62, 0.01, tileMat, (S.x0 + S.x1) / 2, S.rim + 0.31, R.z0 + 0.006);
    // ---- the sink: a long grey fibreglass trough on a black cabinet
    const sinkMat = std('#3b3d3e', 0.35, 0, 1.0);
    const sw = S.x1 - S.x0;
    const sd = S.z1 - S.z0;
    const sc = (S.x0 + S.x1) / 2;
    const szc = (S.z0 + S.z1) / 2;
    box(sw, 0.03, sd, sinkMat, sc, S.floor - 0.015, szc);
    box(sw, S.rim - S.floor, 0.03, sinkMat, sc, (S.rim + S.floor) / 2, S.z1 - 0.015);
    box(0.03, S.rim - S.floor, sd, sinkMat, S.x0 + 0.015, (S.rim + S.floor) / 2, szc);
    box(0.03, S.rim - S.floor, sd, sinkMat, S.x1 - 0.015, (S.rim + S.floor) / 2, szc);
    box(sw + 0.04, 0.025, 0.06, sinkMat, sc, S.rim + 0.012, S.z1 - 0.02);
    box(sw, S.floor - 0.02, sd - 0.04, std('#121212', 0.8, 0, 0.3), sc, (S.floor - 0.02) / 2, szc - 0.02);
    // a gooseneck tap at the far end, a drip of water standing on its lip
    const tapMat = std('#b0b0b0', 0.25, 1, 1.5);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1.62, S.rim, -0.7), V(1.62, 1.22, -0.7), V(1.62, 1.3, -0.62), V(1.62, 1.2, -0.5)]), 32, 0.011, 10), tapMat));
    // ---- the trays (developer, stop, fix): plastic shells with ribbed floors and liquid
    const T = DR.tray;
    const trayCols = ['#2e3236', '#c23b2c', '#8d9196'];
    const tints = [V(0.95, 0.85, 0.6), V(1.0, 0.9, 0.3), V(0.9, 0.9, 0.9)];
    const trayGeo = trayGeometry(T.w, T.d, T.h);
    T.xs.forEach((x, i) => {
      const m = std(trayCols[i], 0.35, 0, 0.9);
      m.side = THREE.DoubleSide;
      const tg = new THREE.Group();
      tg.position.set(x, T.floor, T.z);
      tg.add(new THREE.Mesh(trayGeo, m));
      // ribs on the floor (they keep the print off the bottom)
      for (let r = -3; r <= 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(T.w * 0.78, 0.003, 0.005), m);
        rib.position.set(0, 0.0015, r * 0.04);
        tg.add(rib);
      }
      // the liquid
      const lm = new THREE.ShaderMaterial({
        vertexShader: LIQ_VERT,
        fragmentShader: LIQ_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uRock: { value: 0.5 },
          uStir: { value: 0 },
          uSafe: { value: 1 },
          uRoom: { value: 0 },
          uSeed: { value: i * 1.7 },
          uHalf: { value: new THREE.Vector2(T.w / 2 - 0.006, T.d / 2 - 0.006) },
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
      const liq = new THREE.Mesh(roundRectGeometry(T.w / 2 - 0.006, T.d / 2 - 0.006, 0.028), lm);
      liq.position.y = T.liquid;
      liq.renderOrder = 2;
      tg.add(liq);
      g.add(tg);
      // the masking-tape label on the tiles above
      const lab = this.words.trays[i];
      const tw = lab.gloss ? TAPE.glossW : TAPE.w, th = lab.gloss ? TAPE.glossH : TAPE.h;
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), std('#ffffff', 0.85, 0, 0.3));
      (tape.material as THREE.MeshStandardMaterial).map = tapeLabel(lab.label, lab.gloss, `sixteen/darkroom/tray-${i}`);
      tape.position.set(x, S.rim + 0.17 + (th - TAPE.h) / 2, R.z0 + 0.013);
      tape.rotation.z = (h1(i * 4.1) - 0.5) * 0.06;
      g.add(tape);
    });
    // a thermometer clipped in the developer
    const thermo = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.16, 10), std('#d8d8d8', 0.1, 0, 2));
    const bulbT = new THREE.Mesh(new THREE.SphereGeometry(0.005, 10, 8), std('#c0392b', 0.2, 0, 1));
    bulbT.position.y = -0.08;
    const clipT = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.012), std('#9a9a9a', 0.3, 1, 1));
    clipT.position.y = 0.035;
    thermo.add(stem, bulbT, clipT);
    thermo.position.set(T.xs[0] - T.w / 2 + 0.025, T.floor + 0.06, T.z - T.d / 2 + 0.02);
    thermo.rotation.set(-0.2, 0, 0.12);
    g.add(thermo);
    // ---- the safelight: a wall lamp with an orange-red filter, angled down at the trays, on its cord
    const sl = new THREE.Group();
    sl.position.copy(DR.safelight);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.21, 0.12, 3, 0.015), std('#2a2a2a', 0.45, 0.6, 1.0));
    sl.add(housing);
    this.safeFace = new THREE.MeshBasicMaterial({ color: SAFE_GLASS_COL.clone().multiplyScalar(SAFE_GLASS.peak), map: safeGlassTex(true) });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.155), this.safeFace);
    face.position.z = 0.061;
    sl.add(face);
    // the bezel: a metal frame round the glass's edge, over its gasket (sweep 7: a square torus scaled down, it ran
    // across the glass as a smaller ring, unseen while the face blew out)
    const bezelMat = std('#151515', 0.4, 0.6, 1);
    const BZ = { w: 0.235, h: 0.175, bar: 0.014, d: 0.008 };
    for (const [w, h, x, y] of [
      [BZ.w, BZ.bar, 0, (BZ.h - BZ.bar) / 2],
      [BZ.w, BZ.bar, 0, -(BZ.h - BZ.bar) / 2],
      [BZ.bar, BZ.h - 2 * BZ.bar, (BZ.w - BZ.bar) / 2, 0],
      [BZ.bar, BZ.h - 2 * BZ.bar, -(BZ.w - BZ.bar) / 2, 0],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, BZ.d), bezelMat);
      bar.position.set(x, y, 0.061 + BZ.d / 2);
      sl.add(bar);
    }
    sl.rotation.x = -0.45;
    g.add(sl);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([DR.safelight.clone().add(V(0.13, 0, -0.03)), V(1.05, 1.7, -0.73), V(1.08, 1.3, -0.735), V(1.12, 1.25, -0.735)]), 24, 0.004, 6), std('#0e0e0e', 0.6, 0, 0.5)));
    const safe = new THREE.PointLight(SAFE_COL, SAFE_POWER, 0, 2);
    safe.position.copy(DR.safelight).add(V(0, -0.06, 0.12));
    g.add(safe);
    // the second safelight: a ceiling pendant in front of the line (prints hanging there face it)
    const s2 = new THREE.Group();
    s2.position.copy(DR.safelight2);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.12, 24, 1, true), std('#202020', 0.5, 0.5, 1.0));
    shade.material.side = THREE.DoubleSide;
    this.safeFace2 = new THREE.MeshBasicMaterial({ color: SAFE_GLASS_COL.clone().multiplyScalar(SAFE_GLASS.peak), map: safeGlassTex(false) });
    const s2Face = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), this.safeFace2);
    s2Face.rotation.x = Math.PI / 2;
    s2Face.position.y = -0.055;
    s2.add(shade, s2Face);
    g.add(s2);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, DR.room.h - DR.safelight2.y, 6), std('#101010', 0.6, 0, 0.3)).translateX(DR.safelight2.x).translateY((DR.room.h + DR.safelight2.y) / 2).translateZ(DR.safelight2.z));
    const safe2 = new THREE.PointLight(SAFE_COL, SAFE_POWER * SAFE2_K, 0, 2);
    safe2.position.copy(DR.safelight2).add(V(0, -0.1, 0));
    g.add(safe2);
    // a dim red fill: the room's own bounce, so the dark still has shape
    this.fill = new THREE.HemisphereLight(new THREE.Color(SH.safelight), new THREE.Color(0x000000), 0.05);
    g.add(this.fill);
    // ---- the room light (white; off until the payoff wants it)
    this.roomFace = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), this.roomFace);
    bulb.position.copy(DR.room_light);
    g.add(bulb);
    const room = new THREE.PointLight(ROOM_COL, 0, 0, 2);
    room.position.copy(DR.room_light).add(V(0, -0.08, 0));
    g.add(room);
    this.light = { safelight: safe, safelight2: safe2, room };
    // ---- the shelf with brown bottles
    const shelfMat = std('#2b2622', 0.8, 0, 0.4);
    box(sw, 0.025, DR.shelf.d, shelfMat, sc, DR.shelf.y, R.z0 + DR.shelf.d / 2);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#4a2408', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
    glass.envMap = env;
    glass.envMapIntensity = ownEnv ? 2.0 : 0.05;
    this.words.bottles.forEach((name, i) => {
      const bx = S.x0 + 0.25 + i * 0.42;
      const bt = new THREE.Group();
      bt.position.set(bx, DR.shelf.y + 0.0125, R.z0 + 0.1);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 28), glass);
      body.position.y = 0.1;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.05, 28), glass);
      neck.position.y = 0.225;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 16), std('#101010', 0.5, 0, 0.6));
      cap.position.y = 0.262;
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.0505, 0.0505, 0.09, 28, 1, true, -0.9, 1.8), std('#ffffff', 0.9, 0, 0.3));
      (label.material as THREE.MeshStandardMaterial).map = canvasTex(256, 128, (c) => {
        c.fillStyle = '#e8e2d0';
        c.fillRect(0, 0, 256, 128);
        c.strokeStyle = '#1a1a1a';
        c.lineWidth = 3;
        c.strokeRect(6, 6, 244, 116);
        c.fillStyle = '#1a1a1a';
        const r = fitText(c, name, { x: 14, y: 12, w: 228, h: 104 }, { id: `sixteen/darkroom/bottle-${i}`, family: 'Martian Mono', weight: 600, maxSize: 34, minSize: 12, upper: true, align: 'center', valign: 'middle', maxLines: 2 });
        drawFitted(c, r);
      });
      label.position.y = 0.1;
      label.rotation.y = 0;
      bt.add(body, neck, cap, label);
      g.add(bt);
    });
    // ---- the dry bench and the enlarger
    const B = DR.bench;
    box(B.x1 - B.x0, 0.04, 0.7, std('#25211d', 0.6, 0, 0.6), (B.x0 + B.x1) / 2, B.top - 0.02, -0.4);
    box(B.x1 - B.x0, B.top - 0.04, 0.66, std('#121212', 0.8, 0, 0.3), (B.x0 + B.x1) / 2, (B.top - 0.04) / 2, -0.42);
    const en = new THREE.Group();
    en.position.copy(DR.enlarger);
    const enMetal = std('#3a3a3a', 0.4, 0.7, 1.2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.55), std('#1d1d1d', 0.5, 0, 0.6));
    base.position.y = 0.0125;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 16), enMetal);
    col.position.set(0, 0.5, -0.22);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.16), enMetal);
    arm.position.set(0, 0.8, -0.15);
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.24, 3, 0.02), std('#2c2c2c', 0.45, 0.3, 1.0));
    head.position.set(0, 0.82, -0.04);
    const bellows = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 4, 6, false, Math.PI / 4), std('#0c0c0c', 0.9, 0, 0.2));
    bellows.position.set(0, 0.69, -0.04);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 20), enMetal);
    lens.position.set(0, 0.615, -0.04);
    this.enlargerGlow = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const lensGlass = new THREE.Mesh(new THREE.CircleGeometry(0.022, 20), this.enlargerGlow);
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(0, 0.589, -0.04);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.28), std('#d8d8d0', 0.7, 0, 0.5));
    easel.position.set(0, 0.031, 0.02);
    const blades = std('#e8e6df', 0.4, 0.3, 0.8);
    for (const [bw, bd, bx, bz] of [
      [0.34, 0.02, 0, -0.11],
      [0.02, 0.24, -0.16, 0.02],
    ] as const) {
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.006, bd), blades);
      b2.position.set(bx, 0.04, bz);
      en.add(b2);
    }
    en.add(base, col, arm, head, bellows, lens, lensGlass, easel);
    g.add(en);
    // a box of paper on the bench
    box(0.32, 0.05, 0.38, std('#1a1a1a', 0.6, 0, 0.4), -0.62, B.top + 0.025, -0.3);
    // ---- the luminous timer (a round dial on the wall): face, minute hand, sweep second hand
    const tm = new THREE.Group();
    tm.position.copy(DR.timer);
    const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.06, 40), std('#1b1b1b', 0.4, 0.2, 1.0));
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
    const glassFace = new THREE.Mesh(new THREE.CircleGeometry(0.104, 48), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.05, transparent: true, opacity: 0.25, envMap: env, envMapIntensity: ownEnv ? 2 : 0.05 }));
    glassFace.position.z = 0.036;
    tm.add(caseM, faceM, this.timerHand, this.timerSweep, glassFace);
    g.add(tm);
    // ---- the drying line (a sagging cord) with wooden pegs
    const Ln = DR.line;
    const lineY = (x: number) => {
      const u = (x - Ln.x0) / (Ln.x1 - Ln.x0);
      return Ln.y - Ln.sag * 4 * u * (1 - u);
    };
    const cordPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 32; k++) cordPts.push(V(Ln.x0 + ((Ln.x1 - Ln.x0) * k) / 32, lineY(Ln.x0 + ((Ln.x1 - Ln.x0) * k) / 32), Ln.z));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 64, 0.0022, 6), std('#bdb6a8', 0.9, 0, 0.3)));
    const pegMat = std('#b08c5c', 0.7, 0, 0.5);
    const springMat = std('#9a9a9a', 0.3, 1, 1.2);
    const mkPeg = () => {
      const pg = new THREE.Group();
      for (const s of [-1, 1]) {
        const half = new THREE.Mesh(new RoundedBoxGeometry(0.011, 0.075, 0.0065, 2, 0.003), pegMat);
        half.position.set(0, -0.026, s * 0.0042);
        pg.add(half);
      }
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0012, 6, 16), springMat);
      spring.rotation.y = Math.PI / 2;
      spring.position.y = -0.02;
      pg.add(spring);
      return pg;
    };
    for (let i = 0; i < 9; i++) {
      const x = Ln.x0 + 0.25 + i * 0.38;
      if (Math.abs(x - Ln.printX) < 0.3) continue;
      const pg = mkPeg();
      pg.position.set(x, lineY(x), Ln.z);
      pg.rotation.z = (h1(i * 9.1) - 0.5) * 0.2;
      g.add(pg);
    }
    for (let i = 0; i < 2; i++) {
      const pg = mkPeg();
      this.pegs.push(pg);
      g.add(pg);
    }
    // yesterday's test strips, still hanging (stepped exposures: bands from pale to black)
    [-1.15, -0.85].forEach((x, i) => {
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.07, 0.22),
        std('#ffffff', 0.5, 0, 0.6),
      );
      (strip.material as THREE.MeshStandardMaterial).map = canvasTex(64, 256, (c) => {
        for (let k = 0; k < 6; k++) {
          const v = Math.round(235 - k * 42 - i * 6);
          c.fillStyle = `rgb(${v},${v},${v - 3})`;
          c.fillRect(0, k * 42, 64, 43);
        }
        c.fillStyle = '#eee';
        c.fillRect(0, 0, 64, 6);
      });
      strip.material.side = THREE.DoubleSide;
      strip.position.set(x, lineY(x) - 0.13, Ln.z);
      strip.rotation.y = (h1(i * 2.3) - 0.5) * 0.3;
      g.add(strip);
      const pg = mkPeg();
      pg.position.set(x, lineY(x), Ln.z);
      g.add(pg);
    });
    // ---- tongs (bamboo with rubber tips): one pair works the print, two rest on the other trays
    const bamboo = std('#c2a26a', 0.55, 0, 0.6);
    const mkTongs = (tip: THREE.Material, arms?: THREE.Object3D[]) => {
      // origin = the pinch point at the tips; the tongs run back along +z (toward the hand), local y = the hinge axis
      const tg = new THREE.Group();
      const L = 0.23;
      for (const s of [-1, 1]) {
        const armG = new THREE.Group();
        const slat = new THREE.Mesh(slatGeometry(L, 0.016, 0.012, 0.0035, 0.004 * s), bamboo);
        slat.position.set(0, s * 0.0028, 0);
        const tipM = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.006, 0.035, 2, 0.0025), tip);
        tipM.position.set(0, s * 0.003, 0.016);
        armG.add(slat, tipM);
        armG.userData.s = s;
        tg.add(armG);
        arms?.push(armG);
      }
      // the rivet at the hinge end
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.016, 8), springMat);
      rivet.position.set(0, 0, L - 0.012);
      tg.add(rivet);
      return tg;
    };
    this.tongs = mkTongs(std('#e8e6e0', 0.6, 0, 0.4), this.tongArms);
    g.add(this.tongs);
    [1, 2].forEach((i) => {
      const t2 = mkTongs(std(i === 1 ? '#c23b2c' : '#7e8790', 0.6, 0, 0.4));
      // resting across the tray's front rim: the tips down on its ribs, the hinge end out over the sink (TONGS_SPARE)
      const S2 = TONGS_SPARE;
      t2.position.set(T.xs[i] + S2.dx, T.floor + T.liquid + S2.dy, T.z + S2.dz);
      t2.rotation.set(S2.tilt, S2.turn, 0);
      g.add(t2);
    });
    // ---- the hand that works the tongs: a real hand in a shirt sleeve, lit by the safelight (sweep 8: it was a
    //      see-through additive mitten over a smeared arm)
    this.ready = ShHand.create({ env, envAmount: ownEnv ? 0.5 : 0.02, sleeve: HAND_SLEEVE }).then((h) => {
      this.hand = h;
      h.group.visible = false;
      this.tongs.add(h.group);
    });
    // ---- the print
    const PW = 1600;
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
        uSafe2Pos: { value: new THREE.Vector3() },
        uSafe2K: { value: SAFE2_K },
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
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.12), std('#ffffff', 0.8, 0, 0.3));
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
    // the door itself (inside face), light-tight with a black curtain
    box(0.9, 2.05, 0.04, std('#1e1e1e', 0.7, 0, 0.4), DR.door.x, 1.025, R.z1 - 0.02);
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
      wide: { p: V(-0.7, 1.55, 2.2), t: V(0.55, 1.2, -0.45), fov: 50, pP: V(-0.5, 1.5, 2.3), fovP: 76 },
      tray: { p: V(dx - 0.05, 1.3, 0.3), t: V(dx + 0.05, T.floor + 0.03, T.z - 0.02), fov: 40, pP: V(dx - 0.02, 1.42, 0.28), fovP: 58 },
      // (sweep 9) br S4's opening: further back and higher than 'tray', so the hand bringing the sheet in is in the shot
      // and the DEVELOPER = TOMORROW'S TRAINING tape on the tiles reads whole under the caption band
      trayWide: { p: V(dx - 0.05, 1.32, 0.45), t: V(dx + 0.03, 0.975, -0.6), fov: 44, pP: V(dx - 0.02, 1.4, 0.5), fovP: 58 },
      trayMacro: { p: V(dx, 1.34, -0.2), t: V(dx, T.floor, T.z - 0.03), fov: 30, pP: V(dx, 1.42, -0.24), fovP: 46 },
      line: { p: V(DR.line.printX - 0.3, 1.66, 1.25), t: V(DR.line.printX, 1.76, DR.line.z), fov: 34, fovP: 52 },
      timer: { p: V(DR.timer.x + 0.12, DR.timer.y - 0.05, DR.timer.z + 0.55), t: DR.timer.clone(), fov: 30, fovP: 44 },
      enlarger: { p: V(DR.enlarger.x + 0.55, 1.45, 0.7), t: V(DR.enlarger.x, 1.1, DR.enlarger.z), fov: 40, fovP: 58 },
      safelight: { p: V(0.45, 0.98, 0.35), t: V(DR.safelight.x, DR.safelight.y - 0.25, DR.safelight.z), fov: 46, fovP: 64 },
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
    const safeW = this.light.safelight.getWorldPosition(new THREE.Vector3());
    const roomW = this.light.room.getWorldPosition(new THREE.Vector3());
    // lights
    this.light.safelight.intensity = SAFE_POWER * safe;
    this.light.safelight2.intensity = SAFE_POWER * SAFE2_K * safe;
    this.light.room.intensity = ROOM_POWER * roomL;
    this.fill.intensity = 0.05 * safe + 0.4 * roomL;
    this.fill.color.copy(SAFE_COL).lerp(ROOM_COL, roomL);
    this.safeFace.color.copy(SAFE_GLASS_COL).multiplyScalar(SAFE_GLASS.peak * (0.04 + 0.96 * safe));
    this.safeFace2.color.copy(this.safeFace.color);
    this.roomFace.color.copy(ROOM_COL).multiplyScalar(30 * roomL);
    this.enlargerGlow.color.setRGB(6 * enl, 5.4 * enl, 4.4 * enl);
    for (const m of this.envMats) m.envMapIntensity = m.userData.envI * (0.05 + 0.95 * safe) + m.userData.envI * roomL * 0.6;
    // ---- the print's pose: held above the dev tray → slides in flat → lifted, hanging from the tongs → pegged up
    const T = DR.tray;
    const pm = this.printMesh;
    const q = new THREE.Quaternion();
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    // the pivot is the sheet's top edge: when flat in the tray it lies along the tray's back
    const inTray = V(T.xs[0], T.floor + 0.006, T.z - DR.print.h / 2);
    const aboveTray = V(T.xs[0], T.floor + 0.36, T.z - 0.03);
    const held = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, 0, 0));
    const hang = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, 0, 0));
    const lineY = (x: number) => {
      const u = (x - DR.line.x0) / (DR.line.x1 - DR.line.x0);
      return DR.line.y - DR.line.sag * 4 * u * (1 - u);
    };
    const onLine = V(DR.line.printX, lineY(DR.line.printX) - 0.032, DR.line.z);
    let pos = new THREE.Vector3();
    let sub = 0;
    let curl = 0.3;
    let hangAmt = 0;
    let stir = 0;
    let inUse = true;
    if (clip > 0) {
      // from above the tray to the line along an arc (ease in and out)
      const u = sm(clip);
      const mid = aboveTray.clone().lerp(onLine, 0.5).add(V(0, 0.22, 0.45));
      const a = aboveTray.clone().lerp(mid, u);
      const b = mid.clone().lerp(onLine, u);
      pos = a.lerp(b, u);
      q.copy(hang);
      hangAmt = 1 - u * 0.8;
      curl = 0.6;
      inUse = clip < 1;
    } else if (lift > 0) {
      const u = sm(lift);
      // the tongs pinch the back edge and draw it up; the sheet peels off the tray floor and swings to hanging
      pos = inTray.clone().lerp(aboveTray, u);
      pos.z += Math.sin(u * Math.PI) * 0.06;
      q.copy(flat).slerp(hang, sm(u * 1.3));
      sub = 1 - sm(u * 2.5);
      hangAmt = u;
      curl = 0.3 + 0.3 * u;
      stir = 1 - u;
    } else {
      // the slide: held above the tray at an angle, then laid in and pushed under
      const u = sm(slide);
      const start = V(T.xs[0], T.floor + TONGS_SLIDE.from, T.z - 0.03);
      pos = start.lerp(inTray, u);
      q.copy(held).slerp(flat, sm(u * 1.1));
      sub = sm((u - 0.7) / 0.3);
      curl = 0.5 * (1 - u) + 0.12;
      stir = Math.sin(clamp01(slide) * Math.PI) * 1.0 + sm((slide - 0.85) / 0.15) * 0.4;
      inUse = slide < 1;
    }
    pm.position.copy(pos);
    pm.quaternion.copy(q);
    for (const lm of this.liquids) {
      const u = lm.uniforms;
      u.uTime.value = t;
      u.uRock.value = rock;
      u.uSafe.value = safe;
      u.uRoom.value = roomL;
      u.uSafePos.value.copy(safeW);
      u.uRoomPos.value.copy(roomW);
      u.uStir.value = 0;
    }
    this.liquids[0].uniforms.uStir.value = stir;
    const pu = this.printMat.uniforms;
    pu.uDev.value = develop;
    pu.uSeeds.value = seeds;
    pu.uSeedGlow.value = seedGlow;
    pu.uWet.value = 1;
    pu.uSub.value = sub;
    pu.uTime.value = t;
    pu.uCurl.value = curl;
    pu.uHang.value = hangAmt;
    pu.uSafe.value = safe;
    pu.uRoom.value = roomL;
    pu.uSafePos.value.copy(safeW);
    this.light.safelight2.getWorldPosition(pu.uSafe2Pos.value);
    pu.uRoomPos.value.copy(roomW);
    // the timer: minute hand and sweep second hand
    const secs = p.timer ?? t;
    this.timerSweep.rotation.z = -((secs % 60) / 60) * Math.PI * 2;
    this.timerHand.rotation.z = -((secs / 3600) % 1) * Math.PI * 2;
    // ---- the tongs: pinching the print's top edge (centre) while it is worked; else resting on the dev tray. After the
    //      slide (setDown 0 → 1) the hand opens them off the sheet and lays them on the rim along a short arc, then
    //      lets go (they used to jump from the pinch to the rim in one frame as the hand vanished, br S4 ~187.9)
    const tg = this.tongs;
    const down = slide >= 1 && lift <= 0 && clip <= 0 && p.setDown !== undefined ? clamp01(p.setDown) : inUse ? 0 : 1;
    const working = inUse || down < 1;
    const open = inUse ? 0.0 : working ? 0.14 * sm(down / TONGS_DOWN.open) : 0.14;
    this.tongArms.forEach((a) => (a.rotation.x = a.userData.s * open * 0.5));
    // the pinch pose: the top edge's centre, the tongs coming from the front and above (toward the person)
    const along = new THREE.Vector3(0, 0.75, 1).normalize(); // tips → hinge direction (local +z), world
    const pinchQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), along.clone().negate(), new THREE.Vector3(1, 0, 0)));
    pinchQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    const R0 = TONGS_REST;
    const restP = V(T.xs[0] + T.w / 2 + R0.dx, T.floor + T.liquid + R0.dy, T.z + R0.dz);
    const restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(R0.tilt, R0.turn, 0));
    if (inUse) {
      tg.position.copy(pos);
      tg.quaternion.copy(pinchQ);
      if (clip > 0) {
        const lu = clamp01((clip - TONGS_LINE.leaveFrom) / (1 - TONGS_LINE.leaveFrom));
        tg.position.addScaledVector(TONGS_LINE.armLine, TONGS_LINE.away * lu * lu * lu * (10 - 15 * lu + 6 * lu * lu));
      }
    } else if (working) {
      // lift off the sheet, carry to the rim (a min-jerk arc), settle; the hand fades as it lets go
      const u = clamp01((down - TONGS_DOWN.open * 0.5) / (1 - TONGS_DOWN.open * 0.5 - TONGS_DOWN.fade));
      const e = u * u * u * (10 - 15 * u + 6 * u * u);
      tg.position.copy(pos).lerp(restP, e);
      tg.position.y += TONGS_DOWN.arc * Math.sin(Math.PI * e);
      tg.quaternion.copy(pinchQ).slerp(restQ, e);
    } else {
      tg.position.copy(restP);
      tg.quaternion.copy(restQ);
    }
    // the hand on them: it pinches them near the hinge; as it lets go (the last TONGS_DOWN.fade of the set-down) it opens
    // and withdraws along its own forearm (min-jerk), the fingers opening just after the wrist starts
    if (this.hand) {
      const h = this.hand;
      const leaveU = !inUse && working ? clamp01((down - (1 - TONGS_DOWN.fade)) / TONGS_DOWN.fade) : 0;
      const leave = leaveU * leaveU * leaveU * (10 - 15 * leaveU + 6 * leaveU * leaveU);
      h.group.visible = (inUse || working) && leave < 0.999;
      if (h.group.visible) {
        const q = tg.quaternion.clone().invert();
        const arm = (lift > 0 || clip > 0 ? TONGS_LINE.armLine : TONGS_GRIP.arm).clone().applyQuaternion(q); // (the macro cuts to the line as the lift starts)
        h.place(new THREE.Vector3(0, 0, TONGS_GRIP.at), new THREE.Vector3(0, 1, 0), arm, { away: TONGS_GRIP.leave * leave });
        h.pose(sm((leaveU - 0.04) / 0.4));
      }
    }
    // ---- the pegs: on the line at the print's top corners once clipped, else waiting on the line nearby
    const pc = sm((clip - 0.85) / 0.15);
    this.pegs.forEach((pg, i) => {
      const s = i ? 1 : -1;
      const x = DR.line.printX + s * (DR.print.w / 2 - 0.03);
      const waitX = DR.line.printX + s * 0.24;
      const px = waitX + (x - waitX) * pc;
      pg.position.set(px, lineY(px), DR.line.z);
    });
  }
}
