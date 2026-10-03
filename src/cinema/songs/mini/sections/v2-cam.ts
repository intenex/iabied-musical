import { clamp01, smooth, easeOutBack, hash, lerp } from '../../../kit/anim.ts';
import { MN } from '../palette.ts';
import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { rrect, rgba, label, statusBar, captionCard, MONO, PT_W, PT_H, noiseTile, type C2 } from './v2-ui.ts';

/**
 * M3 (builder C): "Now there's six robots in his barn, and he never asks what for".
 *
 *   drawCam(c, t, T)         a home security camera app: BARN · CAM 2, live, night vision. The feed is
 *                            rendered as the real medium: a low-resolution infrared picture (monochrome,
 *                            the illuminator's hotspot and falloff, the work light blown out, sensor noise
 *                            that crawls every frame, a wide lens's barrel distortion, the burnt-in on-
 *                            screen display in a mono face with the seconds ticking). In it, the barn from
 *                            a high corner: board walls, posts and beams, the hayloft, bales, a workbench, a
 *                            tractor tyre, and six capable robots standing idle under one hanging work
 *                            light, heads bowed, cables plugged in, status LEDs slowly blinking. Nothing
 *                            moves. The app's detector boxes them one by one on "six … robots"; its summary
 *                            reads 6 robots · idle; on "what" it adds purpose: — . Caption: no plan for them yet.
 *
 * Draws in phone points into the phone's screen canvas. Words: copy.ts V2.cam.
 */

// ---------------------------------------------------------------- tweakables
/** the feed's own resolution (CCTV is low-res; the remap and upscale soften it like the real thing) */
const FEED = { w: 640, h: 480 };
/** the barrel distortion strength */
const BARREL = 0.16;
/** the detector boxes pop this far apart (s), starting on "six" */
const BOX_GAP = 0.09;
/** the barn camera: position, look-at (metres), focal length (px at FEED size) */
const CAM = { pos: [3.6, 3.3, 2.6], at: [-0.9, 0.85, 8.6], f: 470 };

type V3 = [number, number, number];
let feed: HTMLCanvasElement | null = null;
let scene: HTMLCanvasElement | null = null;
let warped: HTMLCanvasElement | null = null;
let sceneDrawn = false;

// a tiny pinhole camera (no three.js: this picture is a 2D painting with correct perspective)
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const FWD = nrm(sub(CAM.at as V3, CAM.pos as V3));
const RIGHT = nrm(cross(FWD, [0, 1, 0]));
const UP = cross(RIGHT, FWD);
function P(p: V3): [number, number, number] {
  const d = sub(p, CAM.pos as V3);
  const z = dot(d, FWD);
  const x = dot(d, RIGHT);
  const y = dot(d, UP);
  return [FEED.w / 2 + (x / z) * CAM.f, FEED.h / 2 - (y / z) * CAM.f, z];
}
function poly(g: C2, pts: V3[], fill: string | CanvasGradient) {
  if (pts.some((p) => P(p)[2] < 0.25)) return; // behind the lens
  g.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = P(p);
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}
function line(g: C2, a: V3, b: V3, w: number, col: string) {
  const [x0, y0, z0] = P(a);
  const [x1, y1, z1] = P(b);
  if (z0 < 0.25 || z1 < 0.25) return;
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/** the robots: where they stand (x, z metres), how they're turned, how far the head is bowed */
const ROBOTS = [
  { x: -3.3, z: 7.6, turn: 0.15, bow: 0.25 },
  { x: -1.9, z: 8.2, turn: -0.05, bow: 0.35 },
  { x: -0.5, z: 7.4, turn: 0.1, bow: 0.2 },
  { x: 0.9, z: 8.0, turn: -0.12, bow: 0.3 },
  { x: 2.2, z: 7.3, turn: 0.05, bow: 0.4 },
  { x: -2.6, z: 10.2, turn: 0.2, bow: 0.15 },
];
const LIGHT: V3 = [-0.4, 3.0, 7.7];

/** one robot as the IR camera sees it: a capable general-purpose humanoid, idle (all in greys) */
function robot(g: C2, r: (typeof ROBOTS)[number], i: number) {
  const foot = P([r.x, 0, r.z]);
  const head = P([r.x, 1.78, r.z]);
  const hpx = foot[1] - head[1];
  const u = hpx / 178; // px per cm
  const cx = foot[0];
  const fy = foot[1];
  const tone = (v: number) => `rgb(${v},${v},${v})`;
  g.save();
  g.translate(cx, fy);
  // contact shadow under the work light
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath();
  g.ellipse(0, 0, 34 * u, 9 * u, 0, 0, Math.PI * 2);
  g.fill();
  const sh = r.turn * 10 * u;
  // legs: thighs and shins, slightly apart
  const leg = (s: number) => {
    const lg = g.createLinearGradient(s * 14 * u - 8 * u, 0, s * 14 * u + 8 * u, 0);
    lg.addColorStop(0, tone(70));
    lg.addColorStop(0.45, tone(150));
    lg.addColorStop(1, tone(60));
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(s * 9 * u - 7 * u + sh * 0.2, -92 * u);
    g.lineTo(s * 9 * u + 8 * u + sh * 0.2, -92 * u);
    g.lineTo(s * 11 * u + 6 * u, -48 * u);
    g.lineTo(s * 11 * u + 5 * u, -6 * u);
    g.lineTo(s * 11 * u - 6 * u, -6 * u);
    g.lineTo(s * 11 * u - 6 * u, -48 * u);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.lineWidth = Math.max(0.6, u * 1.3);
    g.stroke();
    // knee joint and foot
    g.fillStyle = tone(110);
    g.beginPath();
    g.arc(s * 11 * u, -48 * u, 6 * u, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = tone(80);
    rrectG(g, s * 11 * u - 8 * u, -7 * u, 17 * u, 7 * u, 2 * u);
    g.fill();
  };
  leg(-1);
  leg(1);
  // pelvis
  g.fillStyle = tone(90);
  rrectG(g, -16 * u + sh * 0.3, -104 * u, 32 * u, 16 * u, 5 * u);
  g.fill();
  // torso: a rounded shell, lit from the camera side (right) and from above
  const tx = sh * 0.6;
  const tg = g.createLinearGradient(tx - 22 * u, 0, tx + 22 * u, 0);
  tg.addColorStop(0, tone(55));
  tg.addColorStop(0.55, tone(175));
  tg.addColorStop(1, tone(95));
  g.fillStyle = tg;
  g.beginPath();
  g.moveTo(tx - 15 * u, -104 * u);
  g.lineTo(tx + 15 * u, -104 * u);
  g.bezierCurveTo(tx + 24 * u, -125 * u, tx + 25 * u, -142 * u, tx + 21 * u, -150 * u);
  g.lineTo(tx - 21 * u, -150 * u);
  g.bezierCurveTo(tx - 25 * u, -142 * u, tx - 24 * u, -125 * u, tx - 15 * u, -104 * u);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.lineWidth = Math.max(0.6, u * 1.4);
  g.stroke();
  // the work light from above: a hot sheen across the shoulders' top
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.ellipse(tx + 4 * u, -146 * u, 14 * u, 3 * u, 0, 0, Math.PI * 2);
  g.fill();
  // chest panel seam and status LED (IR shows LEDs as hot dots; slow blink, each its own phase)
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = Math.max(0.6, 0.8 * u);
  g.beginPath();
  g.moveTo(tx - 10 * u, -140 * u);
  g.quadraticCurveTo(tx, -132 * u, tx + 10 * u, -140 * u);
  g.stroke();
  // shoulders
  for (const s of [-1, 1]) {
    const sx = tx + s * 24 * u;
    const sg = g.createRadialGradient(sx + 3 * u, -148 * u, 1, sx, -146 * u, 9 * u);
    sg.addColorStop(0, tone(200));
    sg.addColorStop(1, tone(70));
    g.fillStyle = sg;
    g.beginPath();
    g.arc(sx, -146 * u, 8.5 * u, 0, Math.PI * 2);
    g.fill();
    // arm hanging: upper arm, elbow, forearm, a three-fingered hand
    g.fillStyle = tone(s > 0 ? 130 : 85);
    g.beginPath();
    g.moveTo(sx - 5 * u, -144 * u);
    g.lineTo(sx + 5 * u, -144 * u);
    g.lineTo(sx + s * 3 * u + 4 * u, -112 * u);
    g.lineTo(sx + s * 3 * u - 4 * u, -112 * u);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(sx + s * 3 * u, -112 * u, 4.5 * u, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(sx + s * 3 * u - 4 * u, -112 * u);
    g.lineTo(sx + s * 3 * u + 4 * u, -112 * u);
    g.lineTo(sx + s * 4 * u + 3.5 * u, -84 * u);
    g.lineTo(sx + s * 4 * u - 3.5 * u, -84 * u);
    g.closePath();
    g.fill();
    g.fillStyle = tone(100);
    rrectG(g, sx + s * 4 * u - 4 * u, -84 * u, 8 * u, 10 * u, 2 * u);
    g.fill();
  }
  // neck and head: bowed (idle), a dark visor that glints in the illuminator
  const hx = tx + r.turn * 4 * u;
  const hy = -150 * u - 4 * u + r.bow * 6 * u;
  g.fillStyle = tone(70);
  g.fillRect(hx - 4 * u, hy - 5 * u, 8 * u, 8 * u);
  const hg = g.createLinearGradient(hx - 11 * u, 0, hx + 11 * u, 0);
  hg.addColorStop(0, tone(80));
  hg.addColorStop(0.6, tone(200));
  hg.addColorStop(1, tone(120));
  g.fillStyle = hg;
  rrectG(g, hx - 11 * u, hy - 26 * u, 22 * u, 24 * u, 8 * u);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)';
  g.lineWidth = Math.max(0.6, u * 1.3);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.beginPath();
  g.ellipse(hx + 2 * u, hy - 24 * u, 6 * u, 2 * u, 0, 0, Math.PI * 2);
  g.fill();
  // the visor band (tilted by the bow)
  g.save();
  g.translate(hx, hy - 14 * u);
  g.rotate(r.turn * 0.4);
  g.fillStyle = tone(18);
  rrectG(g, -9 * u, -4 * u + r.bow * 4 * u, 18 * u, 7 * u, 3 * u);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillRect(-6 * u, -3 * u + r.bow * 4 * u, 5 * u, 1.2 * u);
  g.restore();
  g.restore();
  // charging cable from the back of the pelvis to the floor, trailing toward the wall
  const back = P([r.x + 0.08, 0.95, r.z + 0.12]);
  const flr = P([r.x + 0.4, 0, r.z + 0.9]);
  const wall = P([-6, 0.3, r.z + 1.5 + i * 0.2]);
  g.strokeStyle = 'rgba(10,10,10,0.85)';
  g.lineWidth = Math.max(0.7, u * 1.6);
  g.beginPath();
  g.moveTo(back[0], back[1]);
  g.quadraticCurveTo(back[0] + 6 * u, flr[1] - 4, flr[0], flr[1]);
  g.quadraticCurveTo((flr[0] + wall[0]) / 2, flr[1] + 2, wall[0], wall[1]);
  g.stroke();
}

function rrectG(g: C2, x: number, y: number, w: number, h: number, r: number) {
  rrect(g, x, y, w, h, r);
}

/** the barn (static: drawn once per page) */
function drawBarn(g: C2) {
  const W = FEED.w;
  const H = FEED.h;
  g.fillStyle = '#0B0B0B';
  g.fillRect(0, 0, W, H);
  // back wall boards (z = 14), left wall (x = -6), floor
  const wallTone = (z: number) => Math.round(lerp(70, 34, clamp01((z - 4) / 10)));
  poly(g, [[-6, 0, 14], [6, 0, 14], [6, 4.2, 14], [0, 7, 14], [-6, 4.2, 14]], `rgb(${wallTone(14)},${wallTone(14)},${wallTone(14)})`);
  const lw = g.createLinearGradient(P([-6, 2, 3])[0], 0, P([-6, 2, 14])[0], 0);
  lw.addColorStop(0, '#5A5A5A');
  lw.addColorStop(1, '#262626');
  poly(g, [[-6, 0, 3], [-6, 0, 14], [-6, 4.2, 14], [-6, 4.2, 3]], lw);
  // floor: dirt and straw, lit by the work light's pool
  poly(g, [[-6, 0, 3.2], [6, 0, 3.2], [6, 0, 14], [-6, 0, 14]], '#2E2E2E');
  const L = P([LIGHT[0], 0, LIGHT[2]]);
  const pool = g.createRadialGradient(L[0], L[1], 4, L[0], L[1], 230);
  pool.addColorStop(0, 'rgba(255,255,255,0.42)');
  pool.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  pool.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = pool;
  g.save();
  g.scale(1, 0.55);
  g.beginPath();
  g.arc(L[0], L[1] / 0.55, 260, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // straw: short strokes across the floor
  for (let i = 0; i < 900; i++) {
    const x = -6 + hash(i * 1.3) * 12;
    const z = 3.5 + hash(i * 2.7) * 10.5;
    const a = hash(i * 3.9) * Math.PI;
    const p0 = P([x, 0, z]);
    const p1 = P([x + Math.cos(a) * 0.12, 0, z + Math.sin(a) * 0.12]);
    g.strokeStyle = `rgba(200,200,200,${0.05 + hash(i * 5.1) * 0.12})`;
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(p0[0], p0[1]);
    g.lineTo(p1[0], p1[1]);
    g.stroke();
  }
  // vertical board siding lines on both walls
  for (let k = 0; k <= 48; k++) {
    const x = -6 + k * 0.25;
    const ytop = Math.abs(x) <= 6 ? (Math.abs(x) < 6 ? 4.2 + (6 - Math.abs(x)) * (2.8 / 6) : 4.2) : 4.2;
    line(g, [x, 0, 14], [x, ytop, 14], 0.6, 'rgba(0,0,0,0.35)');
  }
  for (let k = 0; k <= 44; k++) {
    const z = 3 + k * 0.25;
    line(g, [-6, 0, z], [-6, 4.2, z], 0.7, 'rgba(0,0,0,0.3)');
  }
  // the big sliding door on the back wall, closed: a darker panel with its X brace
  poly(g, [[-1.8, 0, 13.98], [1.8, 0, 13.98], [1.8, 3.4, 13.98], [-1.8, 3.4, 13.98]], 'rgba(0,0,0,0.25)');
  line(g, [-1.8, 0, 13.97], [1.8, 3.4, 13.97], 2, 'rgba(110,110,110,0.6)');
  line(g, [1.8, 0, 13.97], [-1.8, 3.4, 13.97], 2, 'rgba(110,110,110,0.6)');
  line(g, [-2, 3.5, 13.97], [2.4, 3.5, 13.97], 2.5, 'rgba(30,30,30,0.9)');
  // hayloft floor over the back third, with its edge beam
  poly(g, [[-6, 3.0, 11], [6, 3.0, 11], [6, 3.0, 14], [-6, 3.0, 14]], '#1E1E1E');
  poly(g, [[-6, 2.75, 11], [6, 2.75, 11], [6, 3.0, 11], [-6, 3.0, 11]], '#6A6A6A');
  // bales in the loft and stacked on the left
  const bale = (x: number, y: number, z: number, i: number) => {
    const v = 78 + Math.round(hash(i * 9.1) * 34);
    poly(g, [[x, y, z], [x + 1.1, y, z], [x + 1.1, y + 0.45, z], [x, y + 0.45, z]], `rgb(${v},${v},${v})`);
    poly(g, [[x + 1.1, y, z], [x + 1.1, y, z + 0.5], [x + 1.1, y + 0.45, z + 0.5], [x + 1.1, y + 0.45, z]], `rgb(${v - 40},${v - 40},${v - 40})`);
    poly(g, [[x, y + 0.45, z], [x + 1.1, y + 0.45, z], [x + 1.1, y + 0.45, z + 0.5], [x, y + 0.45, z + 0.5]], `rgb(${v + 30},${v + 30},${v + 30})`);
    line(g, [x + 0.35, y, z], [x + 0.35, y + 0.45, z], 0.8, 'rgba(0,0,0,0.4)');
    line(g, [x + 0.75, y, z], [x + 0.75, y + 0.45, z], 0.8, 'rgba(0,0,0,0.4)');
    for (let q = 0; q < 9; q++) {
      const yy = y + 0.04 + hash(i * 3.3 + q) * 0.38;
      line(g, [x + 0.03, yy, z], [x + 0.2 + hash(q + i) * 0.85, yy + (hash(q * 2.1) - 0.5) * 0.05, z], 0.6, `rgba(${hash(q) > 0.5 ? '200,200,200' : '20,20,20'},0.25)`);
    }
  };
  let bi = 0;
  for (let row = 0; row < 3; row++) for (let k = 0; k < 4 - row; k++) bale(-5.8 + k * 1.12 + row * 0.5, row * 0.45, 4.5 + (row % 2) * 0.1, bi++);
  for (let k = 0; k < 8; k++) bale(-5.6 + k * 1.15, 3.0, 12.6, bi++);
  for (let k = 0; k < 6; k++) bale(-5.0 + k * 1.15, 3.45, 12.9, bi++);
  // a workbench on the left wall with tools on a pegboard
  poly(g, [[-6, 0.9, 1.0], [-5.3, 0.9, 1.0], [-5.3, 0.9, 3.2], [-6, 0.9, 3.2]], '#7A7A7A');
  poly(g, [[-5.3, 0, 1.0], [-5.3, 0.9, 1.0], [-5.3, 0.9, 3.2], [-5.3, 0, 3.2]], '#3A3A3A');
  for (let k = 0; k < 7; k++) line(g, [-5.98, 1.3 + hash(k) * 0.5, 1.2 + k * 0.28], [-5.98, 1.8 + hash(k + 3) * 0.4, 1.2 + k * 0.28], 1.2, 'rgba(150,150,150,0.7)');
  // a tractor tyre leaning on the left wall
  {
    const c0 = P([-5.7, 0.75, 6.4]);
    const rr = 0.72 * (CAM.f / c0[2]);
    g.strokeStyle = '#151515';
    g.lineWidth = rr * 0.45;
    g.beginPath();
    g.ellipse(c0[0], c0[1], rr * 0.55, rr, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(120,120,120,0.5)';
    g.lineWidth = 1;
    g.stroke();
  }
  // posts (two rows) and the tie beams across
  for (const x of [-3.8, 3.6]) {
    for (let z = 2; z <= 12.5; z += 3.5) {
      poly(g, [[x - 0.12, 0, z], [x + 0.12, 0, z], [x + 0.12, 4.2, z], [x - 0.12, 4.2, z]], x < 0 ? '#555555' : '#8A8A8A');
    }
  }
  for (let z = 2; z <= 12.5; z += 3.5) {
    poly(g, [[-6, 4.0, z], [6, 4.0, z], [6, 4.25, z], [-6, 4.25, z]], '#4C4C4C');
    line(g, [-3.8, 3.2, z], [-2.9, 4.0, z], 2, 'rgba(70,70,70,0.9)');
    line(g, [3.6, 3.2, z], [2.7, 4.0, z], 2, 'rgba(110,110,110,0.9)');
  }
  // the robots, back to front
  [...ROBOTS].sort((a, b) => b.z - a.z).forEach((r) => robot(g, r, ROBOTS.indexOf(r)));
  // the work light: a cord from the beam, a cage lamp, blown out
  {
    const top = P([LIGHT[0], 4.0, LIGHT[2]]);
    const lp = P(LIGHT);
    g.strokeStyle = '#111';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(top[0], top[1]);
    g.lineTo(lp[0], lp[1]);
    g.stroke();
    const bl = g.createRadialGradient(lp[0], lp[1] + 4, 1, lp[0], lp[1] + 4, 90);
    bl.addColorStop(0, 'rgba(255,255,255,1)');
    bl.addColorStop(0.08, 'rgba(255,255,255,0.95)');
    bl.addColorStop(0.3, 'rgba(255,255,255,0.25)');
    bl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = bl;
    g.beginPath();
    g.arc(lp[0], lp[1] + 4, 90, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.ellipse(lp[0], lp[1] + 5, 7, 9, 0, 0, Math.PI * 2);
    g.fill();
  }
  // the illuminator: bright near the camera's axis, falling off to the corners (vignette)
  const vg = g.createRadialGradient(W * 0.52, H * 0.55, 40, W * 0.5, H * 0.5, W * 0.72);
  vg.addColorStop(0, 'rgba(255,255,255,0.10)');
  vg.addColorStop(0.55, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}

/** the robots' screen boxes in the (undistorted) feed, for the detector */
function robotBox(r: (typeof ROBOTS)[number]) {
  const a = P([r.x, 0, r.z]);
  const b = P([r.x, 1.82, r.z]);
  const h = a[1] - b[1];
  return { x: a[0] - h * 0.24, y: b[1] - h * 0.02, w: h * 0.48, h: h * 1.04 };
}

/** the barrel distortion of a wide CCTV lens: a feed point → the warped picture */
function barrel(x: number, y: number) {
  const nx = (x / FEED.w) * 2 - 1;
  const ny = (y / FEED.h) * 2 - 1;
  const r2 = nx * nx * 0.75 + ny * ny * 0.75;
  const k = 1 / (1 + BARREL * r2);
  return [((nx * k + 1) / 2) * FEED.w, ((ny * k + 1) / 2) * FEED.h] as const;
}

function ensure() {
  if (!scene) {
    scene = document.createElement('canvas');
    scene.width = FEED.w;
    scene.height = FEED.h;
    feed = document.createElement('canvas');
    feed.width = FEED.w;
    feed.height = FEED.h;
    warped = document.createElement('canvas');
    warped.width = FEED.w;
    warped.height = FEED.h;
  }
  if (!sceneDrawn) {
    drawBarn(scene.getContext('2d')!);
    // the barrel remap, once (the picture is static; the live parts are drawn on top in feed space)
    const src = scene.getContext('2d')!.getImageData(0, 0, FEED.w, FEED.h);
    const dst = warped!.getContext('2d')!.createImageData(FEED.w, FEED.h);
    for (let y = 0; y < FEED.h; y++) {
      for (let x = 0; x < FEED.w; x++) {
        // inverse map: for each output pixel, where it came from (expand from the centre)
        const nx = (x / FEED.w) * 2 - 1;
        const ny = (y / FEED.h) * 2 - 1;
        const r2 = nx * nx * 0.75 + ny * ny * 0.75;
        const k = 1 + BARREL * r2 * 1.05;
        const sx = Math.round(((nx * k + 1) / 2) * FEED.w);
        const sy = Math.round(((ny * k + 1) / 2) * FEED.h);
        const o = (y * FEED.w + x) * 4;
        if (sx < 0 || sy < 0 || sx >= FEED.w || sy >= FEED.h) {
          dst.data[o + 3] = 255;
          continue;
        }
        const i = (sy * FEED.w + sx) * 4;
        dst.data[o] = src.data[i];
        dst.data[o + 1] = src.data[i + 1];
        dst.data[o + 2] = src.data[i + 2];
        dst.data[o + 3] = 255;
      }
    }
    warped!.getContext('2d')!.putImageData(dst, 0, 0);
    sceneDrawn = true;
  }
}

export function drawCam(c: C2, t: number, T: V2Times) {
  ensure();
  const frame = Math.floor(t * 30);
  // compose the live feed: the warped barn, the LEDs, the sensor noise, the OSD
  const f = feed!.getContext('2d')!;
  f.globalCompositeOperation = 'source-over';
  f.drawImage(warped!, 0, 0);
  // status LEDs (hot dots in IR), each blinking on its own slow phase
  ROBOTS.forEach((r, i) => {
    const on = Math.sin(t * 2.2 + i * 1.7) > 0.2;
    if (!on) return;
    const p = P([r.x + 0.06, 1.38, r.z - 0.12]);
    const [x, y] = barrel(p[0], p[1]);
    const g = f.createRadialGradient(x, y, 0, x, y, 6);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    f.fillStyle = g;
    f.fillRect(x - 6, y - 6, 12, 12);
  });
  // sensor noise, crawling every frame (low light: strong)
  f.save();
  f.globalCompositeOperation = 'overlay';
  f.globalAlpha = 0.42;
  const tile = noiseTile();
  const ox = Math.floor(hash(frame * 1.31) * 256);
  const oy = Math.floor(hash(frame * 2.17 + 4) * 256);
  for (let yy = -oy; yy < FEED.h; yy += 256) for (let xx = -ox; xx < FEED.w; xx += 256) f.drawImage(tile, xx, yy);
  f.restore();
  // the IR monochrome's faint green cast
  f.save();
  f.globalCompositeOperation = 'multiply';
  f.fillStyle = '#D8E6D6';
  f.fillRect(0, 0, FEED.w, FEED.h);
  f.restore();
  // a faint scan roll (an interlace bar drifting down)
  {
    const yb = ((t * 40) % (FEED.h + 80)) - 40;
    const gb = f.createLinearGradient(0, yb - 30, 0, yb + 30);
    gb.addColorStop(0, 'rgba(255,255,255,0)');
    gb.addColorStop(0.5, 'rgba(255,255,255,0.04)');
    gb.addColorStop(1, 'rgba(255,255,255,0)');
    f.fillStyle = gb;
    f.fillRect(0, yb - 30, FEED.w, 60);
  }
  // the detector: a box round each robot, one after another from "six"
  ROBOTS.forEach((r, i) => {
    const k = clamp01((t - (T.six + i * BOX_GAP)) / 0.12);
    if (k <= 0) return;
    const b = robotBox(r);
    const [x0, y0] = barrel(b.x, b.y);
    const [x1, y1] = barrel(b.x + b.w, b.y + b.h);
    const pop = 1 + (1 - easeOutBack(k, 2)) * 0.25;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const w = (x1 - x0) * pop;
    const h = (y1 - y0) * pop;
    f.strokeStyle = `rgba(255,214,10,${0.95 * k})`;
    f.lineWidth = 1.6;
    f.strokeRect(cx - w / 2, cy - h / 2, w, h);
    f.fillStyle = `rgba(255,214,10,${0.95 * k})`;
    f.font = `600 10px "${MONO}"`;
    const s = V2.cam.detect;
    const tw = f.measureText(s).width + 6;
    f.fillRect(cx - w / 2, cy - h / 2 - 13, tw, 13);
    f.fillStyle = '#111';
    f.textBaseline = 'middle';
    f.textAlign = 'left';
    f.fillText(s, cx - w / 2 + 3, cy - h / 2 - 6);
  });
  // the burnt-in OSD: white mono with a dark edge, the seconds ticking
  {
    const secs = 37 + Math.floor(t - T.now);
    const stamp = V2.cam.stamp.replace(/\d\d$/, String(((secs % 60) + 60) % 60).padStart(2, '0'));
    f.font = `500 15px "${MONO}"`;
    f.textBaseline = 'top';
    const osd = (s: string, x: number, y: number, align: CanvasTextAlign) => {
      f.textAlign = align;
      f.lineWidth = 3;
      f.strokeStyle = 'rgba(0,0,0,0.8)';
      f.strokeText(s, x, y);
      f.fillStyle = 'rgba(240,240,240,0.95)';
      f.fillText(s, x, y);
    };
    osd(V2.cam.name, 16, 14, 'left');
    osd(stamp, FEED.w - 16, 14, 'right');
    osd(V2.cam.ir, 16, FEED.h - 30, 'left');
    if (Math.floor(t * 1.5) % 2 === 0) {
      f.fillStyle = '#FF453A';
      f.beginPath();
      f.arc(FEED.w - 24, FEED.h - 22, 6, 0, Math.PI * 2);
      f.fill();
    }
  }

  // ---------------------------------------------------------------- the app around the feed
  c.save();
  const ph = PT_H;
  c.fillStyle = '#0C0C0E';
  c.fillRect(0, 0, PT_W, ph);
  statusBar(c);
  label(c, V2.cam.app, 20, 70, 300, { id: 'mini/v2/cam/app', size: 26, weight: 750, color: MN.uiWhite });
  // the feed: full width, 4:3, a thin live tag
  const fy = 96;
  const fh = (PT_W * FEED.h) / FEED.w;
  c.save();
  rrect(c, 0, fy, PT_W, fh, 0);
  c.clip();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(feed!, 0, fy, PT_W, fh);
  c.restore();
  // LIVE in the header
  rrect(c, PT_W - 66, 58, 50, 22, 6);
  c.fillStyle = MN.alert;
  c.fill();
  label(c, V2.cam.live, PT_W - 41, 69, 40, { id: 'mini/v2/cam/live', size: 12, weight: 800, color: '#FFFFFF', align: 'center' });
  // the caption right under the feed (on "never")
  const kcap = clamp01((t - (T.never1 - 0.1)) / 0.4);
  captionCard(c, V2.cam.caption, { x: 16, y: fy + fh + 10, w: 358, h: 54 }, kcap, { id: 'mini/v2/cam/caption' });
  // the summary (left column; the RESOURCES widget floats on the right): the count lands with the last box, purpose on "what"
  const rowY = fy + fh + 76;
  const kc = clamp01((t - (T.six + ROBOTS.length * BOX_GAP)) / 0.25);
  if (kc > 0) {
    c.save();
    c.globalAlpha = smooth(kc);
    rrect(c, 16, rowY, 200, 42, 12);
    c.fillStyle = 'rgba(255,214,10,0.12)';
    c.fill();
    label(c, V2.cam.count, 30, rowY + 21, 176, { id: 'mini/v2/cam/count', size: 17, weight: 700, color: '#FFD60A' });
    c.restore();
  }
  const kp = clamp01((t - (T.what - 0.05)) / 0.25);
  if (kp > 0) {
    c.save();
    c.globalAlpha = smooth(kp);
    label(c, V2.cam.purpose, 30, rowY + 64, 186, { id: 'mini/v2/cam/purpose', size: 17, weight: 600, color: MN.uiWhite });
    c.restore();
  }
  label(c, V2.cam.motion, 30, rowY + 94, 190, { id: 'mini/v2/cam/motion', size: 13, weight: 450, color: MN.uiGrey });
  // the motion timeline: flat (nothing has moved), the playhead at the right end
  c.fillStyle = 'rgba(255,255,255,0.08)';
  rrect(c, 16, rowY + 120, 358, 26, 8);
  c.fill();
  c.fillStyle = MN.alert;
  c.fillRect(366, rowY + 116, 2, 34);
  c.restore();
}
