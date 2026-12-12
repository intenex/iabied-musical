import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { PS } from '../songs/stick/palette.ts';
import { V2A } from '../songs/stick/copy.ts';
import { parsePath, strokeOutline, Puppet, armIK, type PartSpec } from './gh-professor.ts';
import { woodcutMaterial, boardsReady, type WoodcutMaterial } from './ps-boards.ts';
import { SegBuilder, LatticeLines } from './ps-lattice.ts';
import { fitWidth } from '../kit/fit.ts';

/**
 * THE FORGE (No. 08 "Point a Stick", v2a; builder C, ps-c). The book's
 * refrigerator sent back a thousand years (Ch. 6), as a woodcut come to life:
 * hand-cut black lines on paper (the codex's cousin), a real 3D diorama lit by
 * its hearth (the same lit-circle language as the beach). A blueprint drawn in
 * LATTICE light (builder B's ps-lattice) falls out of a rip in the dark; the
 * blacksmith builds the machine part by part and never learns what it's for;
 * the cutaway shows the trick (squeeze → hot; water carries the heat away;
 * release → cold); frost blooms across the paper; the one missing rule stands
 * on a card just outside the light.
 *
 * ── World (metres, y up; the camera looks toward −z) ─────────────────────
 *   FORGE.anvil      the anvil's face centre (the blueprint lands here)
 *   FORGE.smith      where the blacksmith stands (profile, facing +x, toward the anvil)
 *   FORGE.bench      the workbench top centre (the machine stands on it)
 *   FORGE.hearth     the fire's heart (back right); FORGE.rip  the tear in the dark (upper right)
 *   FORGE.card       the missing-rule card's foot (front left, just outside the light)
 *   FORGE.sheet      the rule sheet on the back wall (with its torn-out page)
 *
 * ── API (stable; it only grows) ──────────────────────────────────────────
 *   await forgeReady()
 *   const F = new Forge(cin, { hits: number[] })   // hits = the hammer blows' times (sparks)
 *   ctx.group.add(F.group)
 *   F.set(cin, pose: ForgePose)                   // every sub-frame, after cin.shot()
 *   F.anchor(name) → world Vector3: 'anvil' | 'nozzle' | 'cylinder' | 'coil' | 'valve' | 'thermo'
 *       | 'card' | 'sheet' | 'rip' | 'hearth' | 'head' | 'handF' | 'handB' | 'title' | 'question' | 'bench'
 *   F.blueprintGlow(cin, amount)                  // in hud(): the lattice halo into cin.glow
 *   ForgePose (all optional, 0..1 unless noted): see the interface below
 *
 * All visible words come from copy.ts V2A (SETUP: reload to see edits).
 */

// ---------------------------------------------------------------- helpers
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const easeOutBack = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const nz = (x: number, s = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i + s * 57.3), hash(i + 1 + s * 57.3), u) * 2 - 1;
};

/** the key: the hearth's fire, warm (paper reads gold, not orange); where it sits (on the fire bed) */
const KEY_COL = '#FFC78A';
const KEY_POS = V3(2.9, 1.75, 1.7);
const BOUNCE_COL = '#FFC890';
const KEY_POWER = 62;
const BOUNCE_POWER = 1.6;
/** round 3 (`&r3forge=0` shows the before): the hearth is the forge's key. Its soft fill reaches further and higher
 *  (`fill` power, `reach` m, `fillY` m), so the planks and the upper wall glow near the fire and fall off away from
 *  it; the even camera-side bounce is cut to `bounce` of itself, so the smith is lit from the hearth's side */
const FORGE_FALLOFF = { fill: 6.5, reach: 9, fillY: 1.9, bounce: 0.45 };
const R3_FORGE = typeof location === 'undefined' || !/[?&](r3|r3forge)=0(&|$)/.test(location.search);
/** round 4 (`&r4room=0` shows the before): the forge is a lit room, on a phone too.
 *  - The plank wall is a two-block print (a chiaroscuro woodcut): a warm wood tone (`wood`, one board differing from
 *    the next by `vary`) under the black key block, its grain cut in a lighter tone (`grain` × the wood), paper only
 *    on each board's lit edge. It was white cuts on black, so the hearth lit nothing but the cuts.
 *  - `wash`: the hearth's light bounced round the room, a soft warm light with no shadow hanging at `washAt`
 *    (power, reach m), so the wall and floor far from the fire stay a dim warm room, not a void.
 *  - `set`: the diorama on the velvet (v2b L, `room: 'set'`) keeps its wall and floor as a stage set: a flat
 *    (`wall` [x0, x1, top] m, `thick`) on a floor slab (`floor` [x0, x1, z0, z1] m), the same planks in the same
 *    place as v2a's room, so the match cut holds and the pull-back finds the set's cut edges */
const FORGE_ROOM = {
  wood: '#6E5638',
  vary: 0.14,
  /** each board's shade at its right seam (× its tone; 1 = flat, lower = rounder boards; at 0.5 the wall read as a pleated curtain) */
  seam: 0.74,
  grain: 1.45,
  wash: 2.4,
  washReach: 12,
  washAt: V3(-0.6, 2.6, 1.4),
  set: { wall: [-6.2, 3.55, 5] as [number, number, number], thick: 0.05, floor: [-6.4, 3.75, -2.55, 3.1] as [number, number, number, number] },
  /** v2a's room wall, x0 to x1 (m): past the frame's edge in G's wide (it was 10 m: its end stood in the frame) */
  wide: [-9, 6] as [number, number],
};
const R4_ROOM = typeof location === 'undefined' || !/[?&](r4|r4room)=0(&|$)/.test(location.search);
/** round 3: the banner's words fit inside its lit face (the fit now counts the letter spacing, so the first "A" no
 *  longer sits on the forked tail); BANNER_FIT = the words' width as a fraction of the ribbon's (the face is 0.1-0.9).
 *  `&r3banner=0` shows the before */
const BANNER_FIT = 0.7;
const R3_BANNER = typeof location === 'undefined' || !/[?&](r3|r3banner)=0(&|$)/.test(location.search);
/** round 3: the scroll falls straight down out of the rip for the first SCROLL_DROP_STRAIGHT of its fall, then swings
 *  to the anvil, so it passes right of the banner, not through its words. `&r3scroll=0` shows the before */
const SCROLL_DROP_STRAIGHT = 0.4;
const R3_SCROLL = typeof location === 'undefined' || !/[?&](r3|r3scroll)=0(&|$)/.test(location.search);

/** the WATER CARRIES THE HEAT AWAY tag's default place (bench-local) */
const WATER_TAG_AT = V3(0.05, 0.42, -0.05);
/** his frost on the hand that touched the machine (radius from the hand, m): the hand and the forearm */
const HAND_FROST = { hand: 0.15, arm: 0.17 };
/** how much of the skin the frost covers on his hand and forearm (round 3: 1 turned the hand a stark white glove; a
 *  share lets the warm hatched skin and the forge's light show through the lace) */
const HAND_FROST_AMT = 0.3;
/** the forge's layout (world, metres) */
export const FORGE = {
  smith: V3(-0.95, 0, 0.05),
  anvil: V3(-0.22, 0.78, 0.05),
  bench: V3(1.0, 0.74, -0.6),
  hearth: V3(2.3, 0.98, 0.95),
  rip: V3(1.05, 2.55, -1.35),
  card: V3(-2.95, 0, -0.75),
  sheet: V3(-1.75, 1.55, -2.36),
  title: V3(-0.5, 2.1, -0.85),
  /** the blueprint, pinned on the wall behind the anvil while he works */
  pinned: V3(-0.1, 1.62, -2.36),
  wallZ: -2.4,
};

let readyP: Promise<void> | null = null;
export function forgeReady() {
  readyP ??= boardsReady().then(() =>
    Promise.all([document.fonts.load('700 80px Fraunces'), document.fonts.load('italic 600 60px Fraunces'), document.fonts.load('900 80px "Big Shoulders Display"')]).then(() => undefined),
  );
  return readyP;
}

// ---------------------------------------------------------------- woodcut drawing on canvas (cm, y up)
type P2 = [number, number];
const INK = PS.woodcut;

/** a gouge stroke: tapered at both ends (the cut of a woodblock knife) */
function gouge(c: CanvasRenderingContext2D, pts: P2[], w: number, taper = 0.8) {
  if (pts.length < 2) return;
  const L: P2[] = [];
  const R: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const u = i / (pts.length - 1);
    const ww = (w / 2) * (1 - taper + taper * Math.sin(Math.PI * u));
    L.push([pts[i][0] - ty * ww, pts[i][1] + tx * ww]);
    R.push([pts[i][0] + ty * ww, pts[i][1] - tx * ww]);
  }
  c.beginPath();
  L.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
  c.closePath();
  c.fill();
}
/** sample an SVG path (M L C Q, absolute, y-up cm) into points */
function pathPts(d: string, seg = 12): P2[] {
  return parsePath(d, seg).map((v) => [v.x, v.y] as P2);
}
/** hatch inside a clip with lines whose width follows shade(x, y) 0..1 */
function hatch(c: CanvasRenderingContext2D, clip: Path2D, box: [number, number, number, number], angle: number, gap: number, maxW: number, shade: (x: number, y: number) => number, seed = 0) {
  const [x0, y0, x1, y1] = box;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  c.save();
  c.clip(clip);
  const step = 0.35;
  for (let k = -R; k <= R; k += gap) {
    const ox = cx - dy * k;
    const oy = cy + dx * k;
    let L: P2[] = [];
    let Rr: P2[] = [];
    const flush = () => {
      if (L.length > 1) {
        c.beginPath();
        L.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        for (let i = Rr.length - 1; i >= 0; i--) c.lineTo(Rr[i][0], Rr[i][1]);
        c.closePath();
        c.fill();
      }
      L = [];
      Rr = [];
    };
    for (let s = -R; s <= R; s += step) {
      // a little hand wobble along each cut
      const wob = nz(s * 0.25 + k * 3.1, seed) * 0.12 * gap;
      const x = ox + dx * s - dy * wob;
      const y = oy + dy * s + dx * wob;
      const w = maxW * clamp01(shade(x, y)) * (0.85 + 0.3 * hash(Math.floor(s * 0.7) + k * 13.1 + seed));
      if (w < 0.03) {
        flush();
        continue;
      }
      L.push([x - dy * w * 0.5, y + dx * w * 0.5]);
      Rr.push([x + dy * w * 0.5, y - dx * w * 0.5]);
    }
    flush();
  }
  c.restore();
}

interface PartArt {
  fill: string;
  /** hatch weight 0..1 at a point (cm) */
  shade?: (x: number, y: number) => number;
  angle?: number;
  gap?: number;
  lw?: number;
  /** contour width (cm) */
  contour?: number;
  /** ink colour for hatching and details (e.g. cream on dark leather) */
  ink?: string;
  details?: (c: CanvasRenderingContext2D) => void;
  /** px per cm */
  res?: number;
}

/** paper with its fibre, drawn under any woodcut art */
function paperFibre(c: CanvasRenderingContext2D, box: [number, number, number, number], seed: number, k = 1) {
  const [x0, y0, x1, y1] = box;
  const n = Math.floor((x1 - x0) * (y1 - y0) * 0.35 * k);
  for (let i = 0; i < n; i++) {
    const h = hash(i * 1.7 + seed);
    c.fillStyle = h > 0.5 ? 'rgba(90,64,30,0.07)' : 'rgba(255,250,235,0.08)';
    c.fillRect(x0 + hash(i * 3.1 + seed) * (x1 - x0), y0 + hash(i * 5.7 + seed) * (y1 - y0), 0.3 + hash(i) * 1.2, 0.08 + hash(i * 9) * 0.2);
  }
}

/** a canvas texture of a woodcut part, mapped so it lines up with a Puppet part's front face */
function partTexture(outline: THREE.Vector2[], pivot: P2, art: PartArt, seed: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of outline) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  const pad = 2;
  x0 -= pad;
  y0 -= pad;
  x1 += pad;
  y1 += pad;
  const W = x1 - x0;
  const H = y1 - y0;
  let res = art.res ?? 9;
  res = Math.min(res, 2048 / Math.max(W, H));
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * res);
  cv.height = Math.ceil(H * res);
  const c = cv.getContext('2d')!;
  c.setTransform(res, 0, 0, -res, -x0 * res, y1 * res);
  c.fillStyle = art.fill;
  c.fillRect(x0, y0, W, H);
  paperFibre(c, [x0, y0, x1, y1], seed, 1.5);
  const clip = new Path2D();
  outline.forEach((p, i) => (i ? clip.lineTo(p.x, p.y) : clip.moveTo(p.x, p.y)));
  clip.closePath();
  c.fillStyle = art.ink ?? INK;
  c.strokeStyle = art.ink ?? INK;
  if (art.shade) hatch(c, clip, [x0, y0, x1, y1], art.angle ?? 1.1, art.gap ?? 1.1, art.lw ?? 0.6, art.shade, seed);
  c.fillStyle = INK;
  c.strokeStyle = INK;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  art.details?.(c);
  if ((art.contour ?? 0.9) > 0) {
    c.strokeStyle = INK;
    c.lineWidth = art.contour ?? 0.9;
    c.stroke(clip);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const S = 0.01;
  tex.repeat.set(1 / (S * W), 1 / (S * H));
  tex.offset.set((pivot[0] - x0) / W, (pivot[1] - y0) / H);
  return tex;
}

/** [face, edge] materials for a woodcut card part (face: the drawing; edge: the paper's cut) */
function cardMats(tex: THREE.Texture, env: THREE.Texture, edge = '#CDBB97'): [WoodcutMaterial, WoodcutMaterial] {
  const face = woodcutMaterial({ color: 0xffffff, map: tex, line: 0, fibre: 0.12, roughness: 0.88, env, envAmt: 0.015, mode: 'world' });
  const e = woodcutMaterial({ color: edge, line: 0, fibre: 0.2, roughness: 0.9, env, envAmt: 0.015, mode: 'world' });
  return [face, e];
}

// ---------------------------------------------------------------- the blacksmith
/** drawing coordinates: cm, y up, ground at 0, facing +x; the anvil's face is near x 60..95, y 78 */
const SMITH_SPECS: (PartSpec & { art: PartArt })[] = [];
const SKIN = '#E7CFA6';
const LINEN = '#E9DEC6';
const OCHRE = '#B88D52';
const LEATHER = '#3A2A1E';
const CAP = '#9C3B2B';
const back = (k: number, x0: number, x1: number) => (x: number) => clamp01(((x1 - x) / (x1 - x0)) * k - 0.25);

/** his fists (cm, y up), four fingers curled round what they hold, the thumb across them (sweep 8: they were round mitts
 *  with three ticks, and white under the frost a blank glove on "his own two hands") */
const FIST_F = 'M 30.4 116.4 C 32 118 35 118.4 37.2 118 C 39.4 117.6 41.6 116.8 41.6 115.4 C 41.6 114.7 41.2 114.3 40.8 114.1 C 41.9 113.8 42.2 112.9 42 112.2 C 41.9 111.6 41.4 111.2 40.9 111.1 C 41.9 110.8 42.1 110 41.8 109.4 C 41.7 108.9 41.2 108.6 40.7 108.5 C 41.4 108.1 41.4 107.3 40.9 106.9 C 39.6 105.8 35 105.4 32.6 106.2 C 31.2 106.8 30.4 107.6 30.2 108.4 Z';
const FIST_F_THUMB = 'M 31.6 111.2 C 33.6 111.8 36.6 113.4 39.4 115.6 C 40.3 116.3 40 117.5 38.9 117.3 C 36 116.7 33 115.6 31 114 Z';
const FIST_B = 'M 25 108.4 C 26.5 110.8 30 111.6 32.6 111 C 34 110.6 35 110 34.9 109.2 C 34.9 108.7 34.5 108.4 34.1 108.3 C 35.2 108 35.6 107.2 35.4 106.5 C 35.3 106 34.9 105.7 34.4 105.6 C 35.4 105.2 35.6 104.4 35.2 103.8 C 35 103.4 34.6 103.1 34.1 103.1 C 34.8 102.6 34.8 101.8 34.3 101.4 C 32.8 100.1 28.2 99.6 26.4 100.8 C 25.4 101.6 25 102.8 24.8 103.8 Z';
const FIST_B_THUMB = 'M 26 105 C 28 105.2 30.5 106.6 32.6 108.6 C 33.3 109.3 32.8 110.2 31.9 110 C 29.4 109.4 27 108.2 25.4 107 Z';
/** the open hand's fingers, index first: where each leaves the palm (`top`, `bot`), its fingertip's centre, its half width */
const OPEN_FINGERS_R2: { top: P2; bot: P2; tip: P2; r: number }[] = [
  { top: [39.4, 117.4], bot: [39.8, 115.1], tip: [47.6, 117.3], r: 1.05 },
  { top: [39.8, 115.1], bot: [40.0, 112.7], tip: [49.2, 114.2], r: 1.1 },
  { top: [40.0, 112.7], bot: [39.8, 110.6], tip: [48.2, 110.9], r: 1.02 },
  { top: [39.8, 110.6], bot: [38.8, 108.6], tip: [45.4, 107.9], r: 0.9 },
];
/** round 3 (`&r3hand=0` shows the before): relaxed, not splayed: the fingers a little shorter, drooping together and
 *  wide enough to touch, so the open hand reads as a hand at rest, not a spread glove */
const OPEN_FINGERS_R3: { top: P2; bot: P2; tip: P2; r: number }[] = [
  { top: [39.4, 117.4], bot: [39.8, 115.1], tip: [45.9, 115.0], r: 1.3 },
  { top: [39.8, 115.1], bot: [40.0, 112.7], tip: [46.9, 112.4], r: 1.32 },
  { top: [40.0, 112.7], bot: [39.8, 110.6], tip: [46.2, 109.9], r: 1.24 },
  { top: [39.8, 110.6], bot: [38.8, 108.6], tip: [44.2, 107.9], r: 1.08 },
];
const R3_HAND = typeof location === 'undefined' || !/[?&](r3|r3hand)=0(&|$)/.test(location.search);
const OPEN_FINGERS = R3_HAND ? OPEN_FINGERS_R3 : OPEN_FINGERS_R2;
function openHandD() {
  let d = 'M 30.6 116.2 C 31.6 117 32.4 117.6 33.2 118.2 C 33.9 120 35 121.8 36.4 122.9 C 37.3 123.6 38.5 122.9 38.1 121.7 C 37.5 120.2 37.2 118.8 37.7 117.7 C 38.3 117.4 38.9 117.4 39.4 117.4';
  for (const f of OPEN_FINGERS) {
    const m: P2 = [(f.top[0] + f.bot[0]) / 2, (f.top[1] + f.bot[1]) / 2];
    const dx = f.tip[0] - m[0];
    const dy = f.tip[1] - m[1];
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l;
    const uy = dy / l;
    const nx = -uy;
    const ny = ux;
    const a: P2 = [f.tip[0] + nx * f.r, f.tip[1] + ny * f.r];
    const b: P2 = [f.tip[0] - nx * f.r, f.tip[1] - ny * f.r];
    const k = f.r * 1.33;
    d += ` L ${a[0].toFixed(2)} ${a[1].toFixed(2)} C ${(a[0] + ux * k).toFixed(2)} ${(a[1] + uy * k).toFixed(2)} ${(b[0] + ux * k).toFixed(2)} ${(b[1] + uy * k).toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)} L ${f.bot[0]} ${f.bot[1]}`;
  }
  return `${d} C 37 106.8 33.4 105.9 31.2 106.8 C 30.6 107.2 30.3 107.9 30.2 108.6 Z`;
}

function buildSmithSpecs() {
  if (SMITH_SPECS.length) return SMITH_SPECS;
  const S = SMITH_SPECS;
  // ---- back arm (behind the body): holds the tongs on the anvil
  S.push({
    id: 'armBU', mat: 'armBU', z: -1.6, pivot: [4, 143], stroke: ['M 4 143 L 7 117', 11.5],
    art: { fill: LINEN, shade: (x) => 0.55 + 0.4 * back(1, 0, 12)(x), angle: 0.4, gap: 1.0, lw: 0.55, details: (c) => { gouge(c, [[2, 135], [5, 128], [5, 121]], 0.4); } },
  });
  S.push({
    id: 'armBF', mat: 'armBF', z: -1.5, parent: 'armBU', pivot: [7, 117], stroke: ['M 7 117 L 27 106', 8.8],
    art: { fill: SKIN, shade: (x, y) => 0.5 + 0.5 * clamp01((108 - y) / 6), angle: 1.9, gap: 1.0, lw: 0.5, details: (c) => { c.lineWidth = 0.35; c.beginPath(); c.moveTo(9, 119); c.lineTo(11, 113); c.stroke(); } },
  });
  S.push({
    id: 'handB', mat: 'handB', z: -1.45, parent: 'armBF', pivot: [27, 106],
    d: FIST_B,
    art: { fill: SKIN, res: 22, shade: (x, y) => 0.3 + 0.4 * clamp01((106 - y) / 5), angle: 0.5, gap: 0.8, lw: 0.36, details: (c) => {
      c.strokeStyle = INK; c.lineWidth = 0.34;
      for (const [y, x] of [[108.3, 30.4], [105.6, 30.0], [103.1, 30.6]]) gougeLine(c, [[x, y - 0.2], [34.2, y]]);
      // the thumb across the fingers, its own piece of skin
      thumbOn(c, FIST_B_THUMB, [32.3, 109.5], 0.34);
    } },
  });
  S.push({
    id: 'tongs', mat: 'tongs', z: -1.5, parent: 'handB',
    d: 'M 32 101 L 66 84.6 L 67.2 87.2 L 33.6 104.4 Z',
    art: { fill: INK, contour: 0.4, details: (c) => { c.strokeStyle = '#D9C9A6'; c.lineWidth = 0.25; c.beginPath(); c.moveTo(35, 102.4); c.lineTo(64.5, 86.6); c.stroke(); } },
  });
  // ---- legs (fixed)
  S.push({
    id: 'legs', mat: 'legs', z: -0.3, pivot: [4, 96],
    d: 'M -15 100 L -16 78 L -19 52 L -22 30 L -24 9 L -25 0 L 3 0 L 3 3 C 2 6 -1 8 -6 9 L -11 12 L -11 30 L -8 50 L 2 64 L 11 52 L 14 30 L 17 9 L 18 0 L 46 0 L 46 3 C 45 7 38 10 30 11 L 27 14 L 26 40 L 24 62 L 26 78 L 25 100 Z',
    art: {
      fill: OCHRE, shade: (x, y) => (x < 2 ? 0.75 : 0.25 + 0.5 * clamp01((24 - x) / 14)) + (y < 14 ? 1 : 0), angle: 1.25, gap: 1.05, lw: 0.6,
      details: (c) => {
        // boots in ink with a cut highlight
        c.fillStyle = INK;
        c.beginPath(); c.moveTo(-24.5, 13); c.lineTo(-10.8, 13.5); c.lineTo(-11, 12); c.lineTo(-6, 9); c.bezierCurveTo(-1, 8, 2, 6, 3, 3); c.lineTo(3, 0); c.lineTo(-25, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(17.2, 15); c.lineTo(27.6, 15); c.lineTo(27, 14); c.lineTo(30, 11); c.bezierCurveTo(38, 10, 45, 7, 46, 3); c.lineTo(46, 0); c.lineTo(18, 0); c.closePath(); c.fill();
        c.strokeStyle = '#D9C9A6'; c.lineWidth = 0.35;
        gougeLine(c, [[-22, 6], [-6, 6.5], [1, 3.5]]);
        gougeLine(c, [[20, 8], [34, 8], [43, 4]]);
        c.strokeStyle = INK; c.lineWidth = 0.4;
        // trouser folds
        for (const p of [[[18, 40], [21, 34], [20, 26]], [[22, 56], [24, 50]], [[-14, 44], [-17, 36], [-16, 28]], [[-4, 56], [-8, 50]]] as P2[][]) gougeLine(c, p);
      },
    },
  });
  // ---- torso (leans at the hips)
  S.push({
    id: 'torso', mat: 'torso', z: 0, pivot: [4, 96],
    d: 'M -15 94 L -13 112 L -11 130 L -7 144 L 0 151 L 8 154 L 16 152 L 22 146 C 27 140 29 128 28 116 L 27 94 Z',
    art: {
      fill: LINEN, shade: (x, y) => 0.15 + 0.85 * clamp01((6 - x) / 18) + (y > 146 ? 0.3 : 0), angle: 1.05, gap: 1.0, lw: 0.55,
      details: (c) => {
        c.lineWidth = 0.4;
        gougeLine(c, [[14, 151], [17, 146], [21, 145]]);
        gougeLine(c, [[-8, 138], [-4, 132], [-3, 122]]);
        gougeLine(c, [[-10, 118], [-7, 110], [-8, 100]]);
      },
    },
  });
  // ---- the leather apron (on the torso)
  S.push({
    id: 'apron', mat: 'apron', z: 0.35, parent: 'torso',
    d: 'M 12 147 L 23 145 C 27 137 29 127 29.5 116 L 31.5 70 L 30.5 59 L 8 57 L -9 61 L -12 90 L -11 99 C -5 103 6 103 10 101 L 11 122 Z',
    art: {
      fill: LEATHER, ink: '#CDB892', shade: (x, y) => 0.12 + 0.55 * clamp01((x - 6) / 22) * (y < 100 ? 1 : 0.6), angle: 1.55, gap: 1.25, lw: 0.4,
      details: (c) => {
        // stitched border, the strap, a pocket
        c.strokeStyle = '#D8C49C';
        c.lineWidth = 0.3;
        c.setLineDash([1.1, 0.9]);
        c.beginPath(); c.moveTo(13, 145.5); c.lineTo(22, 143.6); c.bezierCurveTo(26, 136, 27.6, 127, 28, 116); c.lineTo(30, 70); c.lineTo(29.2, 60.5); c.lineTo(8, 58.6); c.lineTo(-7.6, 62); c.stroke();
        c.setLineDash([]);
        c.strokeStyle = '#D8C49C'; c.lineWidth = 0.5;
        c.strokeRect(14, 78, 11, 9);
        c.fillStyle = '#D8C49C';
        c.beginPath(); c.arc(16, 145, 0.9, 0, Math.PI * 2); c.fill();
      },
      contour: 0.8,
    },
  });
  // ---- the head (on the torso, pivot at the neck)
  S.push({
    id: 'head', mat: 'head', z: 0.5, parent: 'torso', pivot: [10, 152],
    d: 'M 5 152 L 16 151 C 22 147 28 146 31.5 151 L 34 157 L 32.5 161 L 34.5 163.5 L 37.5 166.5 L 33.5 169.5 L 34.5 172.8 C 33.6 178 31.5 181 27 183.5 C 20 188.5 9 187.5 4 180 C 2 174 3 166 5 160 Z',
    art: {
      fill: SKIN, res: 14,
      shade: (x, y) => (y > 177 ? 0 : 0.1 + 0.8 * clamp01((14 - x) / 10)), angle: 1.2, gap: 0.75, lw: 0.4,
      details: (c) => {
        // the cap (red linen, a rolled brim)
        c.fillStyle = CAP;
        c.beginPath(); c.moveTo(3.6, 176); c.bezierCurveTo(9, 179.5, 22, 181, 32.4, 178.6); c.bezierCurveTo(31.8, 180.6, 30, 182, 27, 183.6); c.bezierCurveTo(20, 188.6, 9, 187.6, 4, 180); c.closePath(); c.fill();
        c.fillStyle = INK;
        hatchStrokes(c, [[6, 179], [26, 185.5]], 1.8, 0.35, 0.9);
        c.strokeStyle = INK; c.lineWidth = 0.55;
        gougeLine(c, [[3.6, 176.2], [12, 178.6], [22, 179.6], [32.4, 178.6]]);
        // the beard: a mass of cut strokes
        c.fillStyle = INK;
        for (let i = 0; i < 26; i++) {
          const u = i / 25;
          const x = lerp(14, 31, u);
          const yTop = 163 - Math.sin(u * Math.PI) * 2 + (u > 0.7 ? 1.5 : 0);
          gouge(c, [[x - 0.4, yTop], [x + 0.6 + hash(i) * 0.8, yTop - 5], [x + 0.2 + hash(i * 3) * 1.4, 150 + hash(i * 7) * 2]], 0.55);
        }
        // the moustache, the ear, the eye, the brow, the nostril
        c.strokeStyle = INK; c.lineWidth = 0.6;
        gougeLine(c, [[30, 162.8], [33.6, 162.2], [35.4, 160.6]]);
        c.lineWidth = 0.45;
        c.beginPath(); c.ellipse(11.5, 168.5, 2.0, 3.0, 0.2, 0, Math.PI * 2); c.stroke();
        gougeLine(c, [[11, 170], [12, 167.5]]);
        c.fillStyle = INK;
        // the eye: an open almond (paper white), a heavy upper lid, the pupil looking ahead
        c.fillStyle = '#F4EBD8';
        c.beginPath(); c.moveTo(28.2, 171.0); c.quadraticCurveTo(30.4, 173.2, 32.6, 171.4); c.quadraticCurveTo(30.4, 169.6, 28.2, 171.0); c.fill();
        c.strokeStyle = INK; c.lineWidth = 0.42; c.stroke();
        c.fillStyle = INK;
        c.beginPath(); c.arc(31.1, 171.3, 0.8, 0, Math.PI * 2); c.fill();
        c.lineWidth = 0.6; gougeLine(c, [[28.0, 171.2], [30.4, 173.0], [32.8, 171.6]]);
        c.lineWidth = 0.7;
        gougeLine(c, [[27.6, 174.2], [30.5, 175], [33.4, 174.2]]);
        c.lineWidth = 0.4;
        gougeLine(c, [[34.6, 165.6], [35.8, 165]]);
        // hair under the cap at the back
        c.fillStyle = INK;
        for (let i = 0; i < 7; i++) gouge(c, [[4.2 + i * 0.7, 176], [3.4 + i * 0.6, 170 - i * 0.4]], 0.45);
      },
    },
  });
  // ---- the front arm (in front of the body): upper, forearm, fist, hammer
  S.push({
    id: 'armFU', mat: 'armFU', z: 1.2, parent: 'torso', pivot: [11, 143], stroke: ['M 11 143 L 14 116', 12.5],
    art: { fill: LINEN, shade: (x) => 0.15 + 0.7 * clamp01((10 - x) / 8), angle: 0.35, gap: 1.0, lw: 0.55, details: (c) => { c.lineWidth = 0.4; gougeLine(c, [[13, 125], [18, 122]]); gougeLine(c, [[8, 120], [12, 118.6], [19, 118.4]]); } },
  });
  S.push({
    id: 'armFF', mat: 'armFF', z: 1.4, parent: 'armFU', pivot: [14, 116], stroke: ['M 14 116 L 33 111.5', 9.6],
    art: { fill: SKIN, res: 14, shade: (x, y) => 0.15 + 0.75 * clamp01((112 - y) / 7), angle: 1.75, gap: 0.8, lw: 0.42, details: (c) => { c.lineWidth = 0.35; gougeLine(c, [[17, 118], [24, 116.4], [30, 115]]); gougeLine(c, [[19, 112], [26, 110.8]]); } },
  });
  S.push({
    id: 'hammer', mat: 'hammer', z: 1.5, parent: 'armFF', pivot: [33, 111.5],
    d: 'M 35.2 98 L 38.6 98 L 38.4 140.5 L 46.5 140.5 L 47 149 L 26.5 149 L 27 140.5 L 35.4 140.5 Z',
    art: { fill: '#8B6A42', shade: (x, y) => (y > 140 ? 0.9 : 0.35), angle: 0.0, gap: 0.7, lw: 0.4, details: (c) => {
      c.fillStyle = INK; c.fillRect(26.5, 140.5, 20.5, 8.5);
      c.strokeStyle = '#D9C9A6'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(28, 147.2); c.lineTo(45.5, 147.2); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 0.3; for (let y = 102; y < 140; y += 3.4) { c.beginPath(); c.moveTo(35.6, y); c.lineTo(38.2, y + 1.2); c.stroke(); }
    } },
  });
  S.push({
    id: 'handF', mat: 'handF', z: 1.6, parent: 'armFF', pivot: [33, 111.5],
    d: FIST_F,
    art: { fill: SKIN, res: 24, shade: (x, y) => 0.15 + 0.55 * clamp01((110 - y) / 5), angle: 0.9, gap: 0.6, lw: 0.3, details: (c) => {
      c.strokeStyle = INK;
      c.lineWidth = 0.36;
      // the four fingers wrapped round the handle: the creases between them, each from its valley back toward the knuckles
      for (const [x, y] of [[40.8, 114.1], [40.9, 111.1], [40.7, 108.5]]) gougeLine(c, [[35.8, y + 0.25], [x, y]]);
      // the knuckles, a short mark on each finger
      for (const y of [115.8, 112.7, 109.9, 107.6]) gougeLine(c, [[35.6, y - 0.5], [35.0, y + 0.3]]);
      thumbOn(c, FIST_F_THUMB, [39.2, 116.5], 0.36);
    } },
  });
  // the same arm's open hand (shown by pose({ openHand: 1 }): he holds it up and looks at it), back of the hand to us
  S.push({
    id: 'handFO', mat: 'handFO', z: 1.6, parent: 'armFF', pivot: [33, 111.5],
    d: openHandD(),
    art: { fill: SKIN, res: 24, shade: (x, y) => 0.12 + 0.5 * clamp01((110.5 - y) / 6), angle: 0.9, gap: 0.6, lw: 0.28, details: (c) => {
      c.strokeStyle = INK;
      c.lineWidth = 0.32;
      for (const f of OPEN_FINGERS) {
        const m: P2 = [(f.top[0] + f.bot[0]) / 2, (f.top[1] + f.bot[1]) / 2];
        const at = (u: number): P2 => [lerp(m[0], f.tip[0], u), lerp(m[1], f.tip[1], u)];
        const dx = f.tip[0] - m[0];
        const dy = f.tip[1] - m[1];
        const l = Math.hypot(dx, dy) || 1;
        const nx = -dy / l;
        const ny = dx / l;
        for (const u of [0.42, 0.72]) {
          const p = at(u);
          gougeLine(c, [[p[0] + nx * f.r * 0.7, p[1] + ny * f.r * 0.7], [p[0] - nx * f.r * 0.7, p[1] - ny * f.r * 0.7]]);
        }
        // the nail
        c.lineWidth = 0.22;
        c.beginPath();
        c.ellipse(f.tip[0] - (dx / l) * 0.12, f.tip[1] - (dy / l) * 0.12, f.r * 0.78, f.r * 0.62, Math.atan2(dy, dx), 0, Math.PI * 2);
        c.fillStyle = '#F4E6CB';
        c.fill();
        c.stroke();
        c.fillStyle = INK;
        c.lineWidth = 0.32;
      }
      // the tendons on the back of the hand, the thumb's joint
      for (const y of [114.6, 112.0, 109.4]) gougeLine(c, [[33.2, 111.8 + (y - 111.8) * 0.5], [39.2, y]]);
      gougeLine(c, [[34.4, 120.2], [36.6, 119.5]]);
    } },
  });
  return S;
}
/** a thumb laid across a fist: its own shape of skin with a contour and a little nail at `nail` */
function thumbOn(c: CanvasRenderingContext2D, d: string, nail: P2, lw: number) {
  const pts = parsePath(d);
  const path = new Path2D();
  pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  path.closePath();
  const f = c.fillStyle;
  c.fillStyle = SKIN;
  c.fill(path);
  c.lineWidth = lw;
  c.stroke(path);
  c.lineWidth = lw * 0.7;
  c.beginPath();
  c.ellipse(nail[0], nail[1], 0.72, 0.5, 0.6, 0, Math.PI * 2);
  c.fillStyle = '#F4E6CB';
  c.fill();
  c.stroke();
  c.fillStyle = f;
}
function gougeLine(c: CanvasRenderingContext2D, pts: P2[]) {
  const w = c.lineWidth;
  const f = c.fillStyle;
  c.fillStyle = c.strokeStyle as string;
  const smooth: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++)
    for (let k = 0; k < 6; k++) {
      const u = k / 6;
      smooth.push([lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]);
    }
  smooth.push(pts[pts.length - 1]);
  gouge(c, smooth, w * 1.4, 0.7);
  c.fillStyle = f;
}
function hatchStrokes(c: CanvasRenderingContext2D, box: [P2, P2], gap: number, w: number, slope: number) {
  const [[x0, y0], [x1, y1]] = box;
  for (let x = x0; x < x1; x += gap) gouge(c, [[x, y0], [x + slope * (y1 - y0) * 0.2, y1]], w);
}

export interface SmithPose {
  pos: THREE.Vector3;
  /** bow forward at the hips (rad) */
  lean: number;
  /** head tilt (rad, + = nods down) */
  head: number;
  /** front arm: shoulder, elbow, wrist (radians added to the rest pose) */
  armF: [number, number, number];
  /** back arm: shoulder, elbow, wrist */
  armB: [number, number, number];
  /** the tongs and their hot bar shown (0 = put down) */
  tongs: number;
  /** the hammer shown */
  hammer: number;
  /** the front hand open, fingers apart (he holds it up and looks at it); else the fist */
  openHand?: number;
}

export class Smith {
  readonly group = new THREE.Group();
  readonly puppet: Puppet;
  private rest = new Map<string, number>();
  readonly mats: WoodcutMaterial[] = [];
  readonly partMats: Record<string, WoodcutMaterial[]> = {};
  readonly bar: THREE.Mesh;
  constructor(env: THREE.Texture) {
    const specs = buildSmithSpecs();
    const mats: Record<string, [THREE.Material, THREE.Material]> = {};
    specs.forEach((s, i) => {
      const outline = s.d ? parsePath(s.d) : strokeOutline(s.stroke![0], s.stroke![1]);
      const pivot = s.pivot ?? [0, 0];
      // a part with no pivot of its own hangs on its parent's
      const pv = s.pivot ?? (s.parent ? specs.find((q) => q.id === s.parent)!.pivot! : [0, 0]);
      const tex = partTexture(outline, pv as P2, s.art, i * 17.3);
      const m = cardMats(tex, env);
      mats[s.mat] = m;
      this.mats.push(...m);
      this.partMats[s.id] = m;
      void pivot;
    });
    this.puppet = new Puppet(specs, mats, { scale: 0.01, wobble: 0.05, seed: 3, shadows: true });
    this.group.add(this.puppet.root);
    for (const id of Object.keys(this.puppet.parts)) this.rest.set(id, this.puppet.parts[id].rotation.z);
    // the hot bar the tongs hold on the anvil
    this.bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(PS.fire).multiplyScalar(3.2) }));
    this.group.add(this.bar);
  }
  pose(p: Partial<SmithPose>) {
    const P = this.puppet.parts;
    this.group.position.copy(p.pos ?? FORGE.smith);
    P.torso.rotation.z = -(p.lean ?? 0);
    P.head.rotation.z = -(p.head ?? 0);
    const f = p.armF ?? [0, 0, 0];
    const b = p.armB ?? [0, 0, 0];
    P.armFU.rotation.z = f[0];
    P.armFF.rotation.z = f[1];
    P.handF.rotation.z = f[2];
    P.handFO.rotation.z = f[2];
    const open = (p.openHand ?? 0) > 0.5;
    P.handF.visible = !open;
    P.handFO.visible = open;
    P.hammer.rotation.z = f[2];
    P.armBU.rotation.z = b[0];
    P.armBF.rotation.z = b[1];
    P.handB.rotation.z = b[2];
    P.hammer.visible = (p.hammer ?? 1) > 0.5;
    const tg = (p.tongs ?? 1) > 0.5;
    P.tongs.visible = tg;
    this.bar.visible = tg;
    if (tg) {
      const tip = this.puppet.world('handB', 66, 86);
      this.group.worldToLocal(tip);
      this.bar.position.copy(tip).add(V3(0.06, 0.0, 0.02));
    }
  }
  /** IK: front arm angles that put the hammer's head on a world point (call pose() for the body first) */
  strike(target: THREE.Vector3, wrist: number) {
    return armIK(this.puppet, 'armFU', 'armFF', 'handF', [36.8, 144.8], target, wrist, -1);
  }
  /** IK: front arm angles that put the fist on a world point */
  reachF(target: THREE.Vector3, wrist = 0, bend = -1) {
    return armIK(this.puppet, 'armFU', 'armFF', 'handF', [36, 111.5], target, wrist, bend);
  }
  /** IK: back arm angles that put the back hand on a world point */
  reachB(target: THREE.Vector3, wrist = 0, bend = -1) {
    return armIK(this.puppet, 'armBU', 'armBF', 'handB', [29, 106], target, wrist, bend);
  }
  world(part: string, x: number, y: number) {
    return this.puppet.world(part, x, y);
  }
}

// ---------------------------------------------------------------- canvas cards (flats, props, labels)
function canvasOf(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return { cv, c: cv.getContext('2d')! };
}
function texOf(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** woodcut stones (a wall or a hearth face): black ground, each stone cut round in white, heavier on its lit top-left, with a few cuts across its face */
function drawStones(c: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, rowH: number, seed: number, paper = '#E6D6B4', ground = '#1A130D') {
  c.fillStyle = ground;
  c.fillRect(x0, y0, w, h);
  let y = y0;
  let row = 0;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  while (y < y0 + h) {
    const rh = rowH * (0.85 + 0.3 * hash(row * 7.7 + seed));
    let x = x0 - hash(row * 3.3 + seed) * rowH;
    let k = 0;
    while (x < x0 + w) {
      const sw = rowH * (1.4 + 1.3 * hash(row * 31.1 + k * 7.3 + seed));
      const g = rowH * 0.09;
      const sx = x + g;
      const sy = y + g;
      const ww = sw - 2 * g;
      const hh = rh - 2 * g;
      const r = Math.min(ww, hh) * 0.32;
      const id = row * 31.1 + k * 7.3 + seed;
      const lw = rowH * 0.05;
      // the whole stone outlined in a thin white cut
      c.strokeStyle = paper;
      c.lineWidth = lw * 0.55;
      c.beginPath();
      c.roundRect(sx, sy, ww, hh, r);
      c.stroke();
      // a fat cut along the lit top and left
      c.fillStyle = paper;
      gougePx(c, [[sx + r * 0.7, sy + lw * 0.3], [sx + ww * 0.5, sy + lw * 0.1], [sx + ww - r * 0.8, sy + lw * 0.4]], lw * 1.5);
      gougePx(c, [[sx + lw * 0.3, sy + r * 0.8], [sx + lw * 0.1, sy + hh * 0.5], [sx + lw * 0.4, sy + hh - r * 0.9]], lw * 1.2);
      // cuts across the face, thinning toward the shadowed bottom-right
      const n = 3 + Math.floor(hash(id + 13) * 4);
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) / n;
        const ax = sx + r * 0.6 + (ww - r * 1.4) * u;
        const len = hh * (0.55 - 0.35 * u);
        gougePx(c, [[ax, sy + hh * 0.18], [ax + len * 0.35, sy + hh * 0.18 + len]], lw * (0.75 - 0.5 * u));
      }
      x += sw;
      k++;
    }
    y += rh;
    row++;
  }
}
/** woodcut timber: vertical boards in black, each cut with flowing white grain and a knot or two */
function drawPlanks(c: CanvasRenderingContext2D, W: number, H: number, n: number, seed: number, paper = '#E8D8B6', ground = '#17100A', tone?: { wood: string; vary: number; grain: number; seam: number }) {
  c.fillStyle = ground;
  c.fillRect(0, 0, W, H);
  const bw = W / n;
  c.lineCap = 'round';
  const hex = (k: THREE.Color) => '#' + k.getHexString();
  for (let i = 0; i < n; i++) {
    const x0 = i * bw;
    const id = i * 17.1 + seed;
    // the tone block (round 4): each board its own wood tone, falling into shade toward its right seam
    let cut = paper;
    if (tone) {
      const lit = new THREE.Color(tone.wood).multiplyScalar(1 + tone.vary * (hash(id * 1.9 + 4.4) * 2 - 1));
      const g = c.createLinearGradient(x0, 0, x0 + bw, 0);
      g.addColorStop(0, hex(lit));
      g.addColorStop(0.62, hex(lit));
      g.addColorStop(1, hex(lit.clone().multiplyScalar(tone.seam)));
      c.fillStyle = g;
      c.fillRect(x0 + bw * 0.03, 0, bw * 0.945, H);
      cut = hex(lit.clone().multiplyScalar(tone.grain));
    }
    // the board's lit left edge: a fat cut; the seam on its right: a thin one
    c.fillStyle = paper;
    gougePx(c, [[x0 + bw * 0.06, 0], [x0 + bw * 0.05, H * 0.5], [x0 + bw * 0.07, H]], bw * 0.07);
    gougePx(c, [[x0 + bw * 0.97, 0], [x0 + bw * 0.96, H]], bw * 0.02);
    // knots
    const knots: [number, number, number][] = [];
    const nk = 1 + Math.floor(hash(id) * 2.2);
    for (let k = 0; k < nk; k++) knots.push([x0 + bw * (0.35 + 0.35 * hash(id + k * 3.1)), H * (0.12 + 0.76 * hash(id + k * 5.7)), bw * (0.08 + 0.07 * hash(id + k))]);
    for (const [kx, ky, kr] of knots) {
      c.strokeStyle = tone ? ground : paper;
      c.lineWidth = bw * 0.018;
      for (let r = 1; r <= 3; r++) {
        c.beginPath();
        c.ellipse(kx, ky, kr * r * 0.45, kr * r * 0.9, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
    // grain: long wavering cuts that swerve round the knots, thinner toward the board's shadowed right
    // (on the tone block: every other one a lighter cut of the wood, the rest the key block's black)
    const lines = 6;
    for (let g = 0; g < lines; g++) {
      const u = (g + 0.5) / lines;
      const pts: P2[] = [];
      for (let y = -10; y <= H + 10; y += 18) {
        let x = x0 + bw * (0.12 + 0.8 * u) + Math.sin(y * 0.004 + id + g) * bw * 0.04;
        for (const [kx, ky, kr] of knots) {
          const d = Math.abs(y - ky);
          if (d < kr * 4) x += Math.sign(x - kx || 1) * kr * 1.4 * Math.exp(-((d / (kr * 2)) ** 2));
        }
        pts.push([x, y]);
      }
      // cut it into a few strokes with gaps (a carver lifts the knife)
      let start = 0;
      while (start < pts.length - 2) {
        const len = 6 + Math.floor(hash(id + g * 7 + start) * 22);
        const piece = pts.slice(start, Math.min(pts.length, start + len));
        if (tone) c.fillStyle = g % 2 === 0 ? cut : ground;
        if (piece.length > 1) gouge(c, piece, bw * (0.034 - 0.022 * u) * (tone && g % 2 ? 0.7 : 1), 0.9);
        start += len + 1 + Math.floor(hash(id + g + start * 0.3) * 3);
      }
    }
  }
}
function gougePx(c: CanvasRenderingContext2D, pts: P2[], w: number) {
  const out: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) out.push([lerp(pts[i][0], pts[i + 1][0], k / 5), lerp(pts[i][1], pts[i + 1][1], k / 5)]);
  out.push(pts[pts.length - 1]);
  gouge(c, out, w, 0.85);
}

/** a printed paper card (labels, the rule sheet, the missing rule): a canvas drawn by `draw` */
export class PaperCard {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly mat: WoodcutMaterial;
  /** the matte print's brightness (when o.matte): set per frame for a fade or a dim card in the dark */
  matte?: THREE.MeshBasicMaterial;
  constructor(w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, env: THREE.Texture, o: { thick?: number; torn?: 'top' | 'bottom' | null; edge?: string; matte?: number } = {}) {
    const W = Math.round(w * px);
    const H = Math.round(h * px);
    const { cv, c } = canvasOf(W, H);
    draw(c, W, H);
    const tex = texOf(cv);
    this.mat = woodcutMaterial({ color: 0xffffff, map: tex, line: 0, fibre: 0.1, roughness: 0.88, env, envAmt: 0.015, mode: 'world' });
    if (o.matte !== undefined) this.matte = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(o.matte, o.matte, o.matte * 0.96) });
    const edge = woodcutMaterial({ color: o.edge ?? '#CDBB97', line: 0, env, envAmt: 0.015, mode: 'world' });
    // the outline: a rectangle, with a torn edge if asked
    const s = new THREE.Shape();
    const tornPts = (y: number, dir: number) => {
      const out: [number, number][] = [];
      const n = 26;
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + (w * i) / n;
        out.push([x, y + dir * (0.006 + 0.012 * hash(i * 5.1 + y * 31))]);
      }
      return out;
    };
    s.moveTo(-w / 2, -h / 2);
    if (o.torn === 'bottom') tornPts(-h / 2, 1).forEach(([x, y]) => s.lineTo(x, y));
    else s.lineTo(w / 2, -h / 2);
    s.lineTo(w / 2, h / 2);
    if (o.torn === 'top') tornPts(h / 2, -1).reverse().forEach(([x, y]) => s.lineTo(x, y));
    else s.lineTo(-w / 2, h / 2);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: o.thick ?? 0.004, bevelEnabled: false, curveSegments: 4 });
    // planar UVs from x, y
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    this.mesh = new THREE.Mesh(g, [this.matte ?? this.mat, edge]);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.group.add(this.mesh);
  }
}

/** ink type on paper (a woodblock-printed label) */
function printLabel(c: CanvasRenderingContext2D, W: number, H: number, lines: { text: string; font: string; size: number; color?: string }[], o: { border?: boolean; fill?: string } = {}) {
  c.fillStyle = o.fill ?? PS.cotton;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H * 0.0025; i++) {
    c.fillStyle = hash(i * 5.3) > 0.5 ? 'rgba(120,90,50,0.07)' : 'rgba(255,255,255,0.07)';
    c.fillRect(hash(i * 1.7) * W, hash(i * 3.1 + 7) * H, 2 + hash(i) * 6, 1 + hash(i * 9) * 2);
  }
  if (o.border !== false) {
    c.strokeStyle = INK;
    c.lineWidth = Math.max(4, W * 0.008);
    c.strokeRect(W * 0.03, H * 0.06, W * 0.94, H * 0.88);
  }
  const total = lines.reduce((a, l) => a + l.size * 1.25, 0);
  let y = H / 2 - total / 2;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const l of lines) {
    y += l.size * 0.625;
    let fs = l.size;
    c.font = `${l.font.replace('{s}', String(fs))}`;
    while (c.measureText(l.text).width > W * 0.88 && fs > 10) {
      fs -= 2;
      c.font = `${l.font.replace('{s}', String(fs))}`;
    }
    c.fillStyle = l.color ?? INK;
    c.fillText(l.text, W / 2, y);
    y += l.size * 0.625;
  }
}

// ---------------------------------------------------------------- flames, sparks
const FLAME_VERT = /* glsl */ `
  uniform float uW, uH; varying vec2 vUv;
  void main(){
    vUv = uv;
    vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 toCam = cameraPosition - c; toCam.y = 0.0;
    vec3 fwd = normalize(toCam + vec3(1e-4));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
    vec3 wp = c + right * position.x * uW + vec3(0.0, position.y * uH, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;
const FLAME_FRAG = /* glsl */ `
  uniform float uTime, uSeed, uI;
  uniform vec3 uHot, uMid, uEdge;
  varying vec2 vUv;
  ${NOISE}
  float fbm2(vec2 p){ float a = 0.5, s = 0.0; for(int i = 0; i < 4; i++){ s += a * vnoise(vec3(p, uSeed)); p = p * 2.07 + 13.1; a *= 0.5; } return s; }
  void main(){
    float y = vUv.y; float x = (vUv.x - 0.5) * 2.0; float t = uTime;
    float n = fbm2(vec2(x * 1.8, y * 2.6 - t * 2.6));
    float m = fbm2(vec2(x * 3.6 + 7.0, y * 5.0 - t * 4.1));
    float w = mix(0.95, 0.12, pow(y, 0.85)) * smoothstep(-0.05, 0.16, y);
    float xd = x + (n - 0.5) * 0.9 * y;
    float d = abs(xd) / max(w, 1e-3);
    float body = 1.0 - smoothstep(0.42, 1.0, d + (m - 0.5) * 0.7 * y + y * y * 0.35);
    body *= smoothstep(1.0, 0.55, y + (n - 0.5) * 0.5);
    if(body <= 0.002) discard;
    float core = (1.0 - smoothstep(0.0, 0.55, d)) * (1.0 - smoothstep(0.0, 0.55, y));
    vec3 col = mix(uEdge, uMid, smoothstep(0.0, 0.5, body));
    col = mix(col, uHot, core);
    gl_FragColor = vec4(col * body * uI, 1.0);
  }`;

/** sparks: bursts from the anvil on each hammer blow (state in the shader: pure function of time) */
class Sparks {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(cin: Cinema, hits: number[], per = 46) {
    const n = Math.max(1, hits.length) * per;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const h = Math.floor(i / per);
      a.set([hits[h] ?? -100, hash(i * 1.31), hash(i * 2.77), hash(i * 4.13)], i * 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(a, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uPx: cin.lensUniforms.uPxH, uScale: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec4 aS; uniform float uTime, uPx, uScale; uniform vec3 uOrigin; varying float vA; varying float vHot;
        void main(){
          float dt = uTime - aS.x;
          float life = 0.35 + 0.55 * aS.w;
          if (dt < 0.0 || dt > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
          float th = aS.y * 6.2832; float sp = 1.4 + 2.6 * aS.z;
          vec3 v = vec3(cos(th) * sp * 0.9, 1.2 + 2.2 * aS.w, sin(th) * sp * 0.7);
          vec3 p = uOrigin + v * dt + vec3(0.0, -4.9, 0.0) * dt * dt;
          p.y = max(p.y, 0.005);
          vA = 1.0 - dt / life; vHot = aS.z;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
          gl_PointSize = clamp(uScale * uPx * 0.0028 * (0.6 + 0.8 * aS.w), 1.5, 9.0);
        }`,
      fragmentShader: /* glsl */ `varying float vA; varying float vHot;
        void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
          float a = smoothstep(0.5, 0.0, d) * vA;
          vec3 c = mix(vec3(3.2, 1.2, 0.3), vec3(4.0, 3.0, 1.6), vHot * vA);
          gl_FragColor = vec4(c * a, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
  }
  set(t: number, origin: THREE.Vector3) {
    this.mat.uniforms.uTime.value = t;
    this.mat.uniforms.uOrigin.value.copy(origin);
  }
}

// ---------------------------------------------------------------- the device (the fridge, blacksmith-built)
/** the machine on the bench, bench-top local (x along the bench, y up, z toward the camera) */
const DEV = {
  cyl: V3(-0.46, 0, 0.02),
  cylR: 0.075,
  cylH: 0.42,
  trough: { x0: -0.24, x1: 0.3, z: 0.14, h: 0.19 },
  coil: { x0: -0.2, x1: 0.26, r: 0.055, y: 0.085, turns: 5 },
  valve: V3(0.38, 0.085, 0.0),
  nozzle: V3(0.46, 0.085, 0.09),
};

class Device {
  readonly group = new THREE.Group();
  /** six parts in build order (1 cylinder, 2 piston, 3 coil + pipe, 4 trough, 5 valve, 6 nozzle) */
  readonly parts: THREE.Group[] = [];
  readonly piston = new THREE.Group();
  readonly cylFront: THREE.Mesh;
  readonly troughFront: THREE.Mesh;
  readonly wheel = new THREE.Group();
  readonly coilMat: WoodcutMaterial;
  readonly mats: WoodcutMaterial[] = [];
  readonly water: THREE.Mesh;
  private waterMat: THREE.ShaderMaterial;
  readonly atoms: THREE.InstancedMesh;
  private atomMat: THREE.ShaderMaterial;
  readonly jet: THREE.InstancedMesh;
  private jetMat: THREE.ShaderMaterial;
  readonly thermo: THREE.Group;
  private thermoCol: THREE.Mesh;
  private thermoMat: THREE.MeshBasicMaterial;
  constructor(env: THREE.Texture) {
    const iron = (o: Partial<Parameters<typeof woodcutMaterial>[0]> = {}) => {
      const m = woodcutMaterial({ color: '#3C342C', invert: true, mode: 'rings', freq: 120, env, envAmt: 0.06, roughness: 0.45, ref: 0.5, ...o });
      this.mats.push(m);
      return m;
    };
    const wood = (o: Partial<Parameters<typeof woodcutMaterial>[0]> = {}) => {
      const m = woodcutMaterial({ color: '#9A7448', mode: 'side', freq: 90, env, ref: 0.8, roughness: 0.8, outline: 0.6, line: 0.55, ...o });
      this.mats.push(m);
      return m;
    };
    const P = () => {
      const g = new THREE.Group();
      this.parts.push(g);
      this.group.add(g);
      return g;
    };
    // 1 the cylinder (a pump barrel): back half, front half (the cutaway opens it), bands, base
    const p1 = P();
    const cylM = iron();
    const cylIn = iron({ color: '#B9A27C', invert: false, side: THREE.BackSide, freq: 140, ref: 0.6 });
    const back = new THREE.Mesh(new THREE.CylinderGeometry(DEV.cylR, DEV.cylR, DEV.cylH, 40, 1, true, Math.PI / 2, Math.PI), cylM);
    const backIn = new THREE.Mesh(new THREE.CylinderGeometry(DEV.cylR * 0.94, DEV.cylR * 0.94, DEV.cylH, 40, 1, true, Math.PI / 2, Math.PI), cylIn);
    this.cylFront = new THREE.Mesh(new THREE.CylinderGeometry(DEV.cylR, DEV.cylR, DEV.cylH, 40, 1, true, -Math.PI / 2, Math.PI), cylM);
    for (const m of [back, backIn, this.cylFront]) {
      m.position.set(DEV.cyl.x, DEV.cylH / 2 + 0.02, DEV.cyl.z);
      m.castShadow = m.receiveShadow = true;
      p1.add(m);
    }
    for (const y of [0.06, DEV.cylH - 0.02]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(DEV.cylR + 0.006, 0.007, 8, 40).rotateX(Math.PI / 2), iron());
      band.position.set(DEV.cyl.x, y + 0.02, DEV.cyl.z);
      band.castShadow = true;
      p1.add(band);
    }
    const base = new THREE.Mesh(new THREE.CylinderGeometry(DEV.cylR * 1.45, DEV.cylR * 1.6, 0.03, 40), iron());
    base.position.set(DEV.cyl.x, 0.015, DEV.cyl.z);
    base.castShadow = base.receiveShadow = true;
    p1.add(base);
    // 2 the piston: the disc inside, the rod, the T-handle
    const p2 = P();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(DEV.cylR * 0.92, DEV.cylR * 0.92, 0.03, 32), iron({ color: '#5A4A3A' }));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 12), iron());
    rod.position.y = 0.18;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 14).rotateZ(Math.PI / 2), wood({ color: '#7A5634' }));
    handle.position.y = 0.36;
    this.piston.add(disc, rod, handle);
    for (const m of [disc, rod, handle]) m.castShadow = true;
    this.piston.position.set(DEV.cyl.x, DEV.cylH - 0.04, DEV.cyl.z);
    p2.add(this.piston);
    // 3 the pipe and the coil (in the trough)
    const p3 = P();
    this.coilMat = iron({ color: '#5B4634', freq: 160 });
    const C = DEV.coil;
    const helix: THREE.Vector3[] = [V3(DEV.cyl.x + DEV.cylR, 0.06, DEV.cyl.z), V3(C.x0 - 0.04, 0.06, 0)];
    const N = 160;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const a = u * C.turns * Math.PI * 2;
      helix.push(V3(lerp(C.x0, C.x1, u), C.y + Math.sin(a) * C.r, Math.cos(a) * C.r));
    }
    helix.push(V3(C.x1 + 0.04, C.y, 0), V3(DEV.valve.x - 0.02, DEV.valve.y, 0));
    const coil = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix, false, 'centripetal', 0.2), 420, 0.0095, 10, false), this.coilMat);
    coil.castShadow = coil.receiveShadow = true;
    p3.add(coil);
    // 4 the trough (planks), its water
    const p4 = P();
    const T = DEV.trough;
    const plank = wood();
    const L = T.x1 - T.x0;
    const mk = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plank);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      p4.add(m);
      return m;
    };
    const cx = (T.x0 + T.x1) / 2;
    mk(L, 0.02, T.z * 2, cx, 0.01, 0);
    mk(L, T.h, 0.018, cx, T.h / 2, -T.z);
    this.troughFront = mk(L, T.h, 0.018, cx, T.h / 2, T.z);
    mk(0.018, T.h, T.z * 2, T.x0, T.h / 2, 0);
    mk(0.018, T.h, T.z * 2, T.x1, T.h / 2, 0);
    this.waterMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFlow: { value: 0 }, uHeat: { value: 0 }, uLight: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uTime, uFlow, uHeat, uLight; varying vec2 vUv;
        ${NOISE}
        void main(){
          vec2 p = vUv * vec2(10.0, 3.0);
          float x = p.x - uTime * 2.2 * uFlow;
          float w = sin(x * 2.6 + vnoise(vec3(p * 1.5, uTime * 0.3)) * 2.5 + p.y * 2.1);
          float line = smoothstep(0.9, 0.97, w);
          vec3 water = vec3(0.012, 0.022, 0.03);
          vec3 c = mix(water, vec3(0.5, 0.56, 0.6), line);
          // the heat leaving downstream: warm streaks riding the current out of the trough
          float streak = smoothstep(0.55, 0.9, vnoise(vec3(x * 1.4, p.y * 2.5, 3.0)));
          c += vec3(1.5, 0.5, 0.1) * uHeat * streak * (0.3 + 0.7 * vUv.x);
          gl_FragColor = vec4(c * uLight, 1.0);
        }`,
    });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.02, T.z * 2 - 0.02).rotateX(-Math.PI / 2), this.waterMat);
    this.water.position.set(cx, T.h - 0.035, 0);
    p4.add(this.water);
    // 5 the valve: a stub and a wheel
    const p5 = P();
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 14).rotateZ(Math.PI / 2), iron());
    stub.position.copy(DEV.valve);
    p5.add(stub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 8, 28), iron({ color: '#7A3A2A', invert: false, ref: 0.6, freq: 200 }));
    this.wheel.add(ring);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.006, 0.006), iron());
      sp.rotation.z = (i * Math.PI) / 4;
      this.wheel.add(sp);
    }
    this.wheel.position.copy(DEV.valve).add(V3(0, 0.05, 0));
    this.wheel.rotation.x = Math.PI / 2;
    p5.add(this.wheel);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), iron());
    stem.position.copy(DEV.valve).add(V3(0, 0.025, 0));
    p5.add(stem);
    // 6 the nozzle: an elbow toward the camera, flaring
    const p6 = P();
    const elbow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V3(DEV.valve.x + 0.04, DEV.valve.y, 0), V3(DEV.nozzle.x, DEV.valve.y, 0), V3(DEV.nozzle.x, DEV.nozzle.y, DEV.nozzle.z - 0.03)), 20, 0.014, 10, false), iron());
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.015, 0.05, 20, 1, true).rotateX(Math.PI / 2), iron());
    cone.position.copy(DEV.nozzle);
    p6.add(elbow, cone);
    for (const g of this.parts) g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
    // the air: atoms inside the cylinder (the cutaway shows them)
    const NA = 34;
    this.atomMat = new THREE.ShaderMaterial({
      uniforms: { uHot: { value: 0 }, uCold: { value: 0 }, uLight: { value: 1 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uHot, uCold, uLight; varying vec3 vN; varying vec3 vV;
        void main(){ float ndv = abs(dot(normalize(vN), normalize(vV)));
          vec3 paper = vec3(0.86, 0.8, 0.68) * uLight;
          vec3 c = mix(paper, vec3(1.6, 0.55, 0.14), uHot);
          c = mix(c, vec3(1.3, 1.9, 2.6), uCold);
          float ol = 1.0 - smoothstep(0.25, 0.45, ndv);
          gl_FragColor = vec4(mix(c, vec3(0.02), ol), 1.0); }`,
    });
    this.atoms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0078, 14, 10), this.atomMat, NA);
    this.atoms.frustumCulled = false;
    this.group.add(this.atoms);
    // the jet: the released air, expanding out of the nozzle
    const NJ = 18;
    this.jetMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uA; varying vec3 vN; varying vec3 vV;
        void main(){ float ndv = abs(dot(normalize(vN), normalize(vV)));
          float a = pow(ndv, 3.0) * uA * 0.045;
          gl_FragColor = vec4(vec3(0.78, 0.86, 0.95), a); }`,
      transparent: true,
      depthWrite: false,
    });
    this.jet = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 16, 10), this.jetMat, NJ);
    this.jet.frustumCulled = false;
    this.group.add(this.jet);
    // the thermometer: a woodcut card with a column of colour
    this.thermo = new THREE.Group();
    const tc = new PaperCard(0.13, 0.42, 1400, (c, W, H) => {
      printLabel(c, W, H, [], { border: false });
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.strokeRect(10, 10, W - 20, H - 20);
      // the tube and bulb
      const x = W * 0.3;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(x - 16, H * 0.08, 32, H * 0.76, 16);
      c.stroke();
      c.beginPath();
      c.arc(x, H * 0.88, 34, 0, Math.PI * 2);
      c.stroke();
      // ticks and words
      c.fillStyle = INK;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const marks: [number, string][] = [
        [0.14, V2A.thermo.hot],
        [0.47, V2A.thermo.room],
        [0.78, V2A.thermo.cold],
      ];
      for (let i = 0; i <= 14; i++) {
        const y = H * lerp(0.12, 0.8, i / 14);
        c.lineWidth = i % 7 === 0 ? 6 : 3;
        c.beginPath();
        c.moveTo(x + 20, y);
        c.lineTo(x + (i % 7 === 0 ? 44 : 36), y);
        c.stroke();
      }
      for (const [v, s] of marks) {
        // the scale words fit the card's width beside the tube (kit/fit.ts); HOT and ROOM used to run off the narrow card
        // (room: from just past the long ticks to 8 px clear of the frame's inner edge, 12 px in from the card's edge)
        fitWidth(c, s, W - 12 - 8 - (x + 50), { id: `ps-forge/thermo/${s}`, family: 'Fraunces', weight: 700, maxSize: 54, minSize: 14 });
        c.fillText(s, x + 50, H * v);
      }
    }, env, { matte: 0.8 });
    this.thermo.add(tc.group);
    this.mats.push(tc.mat);
    this.thermoMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.thermoCol = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1, 0.004), this.thermoMat);
    this.thermo.add(this.thermoCol);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 20), this.thermoMat);
    bulb.position.set(0.13 * (0.3 - 0.5), 0.42 * (0.5 - 0.88), 0.0055);
    this.thermo.add(bulb);
    this.group.add(this.thermo);
  }
  /**
   * parts: 6 values 0..1 (appear); cut: the cutaway opens; press: the piston down 0..1;
   * hot / cold: the air's temperature; flow: water running; heat: heat in the water;
   * open: the valve; jet: the release 0..1; temp: the thermometer −1..1
   */
  set(p: { t: number; parts: number[]; cut: number; press: number; hot: number; cool: number; open: number; jet: number; temp: number; thermo: number; light: number }) {
    this.parts.forEach((g, i) => {
      const s = clamp01(p.parts[i] ?? 1);
      g.visible = s > 0.001;
      const pop = easeOutBack(s, 2.2);
      g.scale.setScalar(Math.max(0.001, pop));
    });
    // the cutaway: the front halves lift away
    const cut = smooth(p.cut);
    this.cylFront.visible = cut < 0.98;
    this.cylFront.position.y = DEV.cylH / 2 + 0.02 + cut * 0.5;
    this.cylFront.position.z = DEV.cyl.z + cut * 0.25;
    this.cylFront.rotation.x = cut * 0.6;
    this.troughFront.visible = cut < 0.98;
    this.troughFront.position.y = DEV.trough.h / 2 + cut * 0.45;
    this.troughFront.position.z = DEV.trough.z + cut * 0.3;
    // the piston: pressed down on "squeeze"
    const press = smooth(p.press);
    const top = DEV.cylH - 0.04;
    const low = 0.13;
    this.piston.position.y = lerp(top, low, press);
    // the atoms: fill the chamber under the piston; jiggle faster when hot; leave on release
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = V3(1, 1, 1);
    const chamberTop = this.piston.position.y - 0.02;
    const NA = this.atoms.count;
    const leave = smooth(seg(p.open, 0.0, 1.0));
    for (let i = 0; i < NA; i++) {
      const a = hash(i * 3.7) * Math.PI * 2;
      const r = Math.sqrt(hash(i * 5.9)) * DEV.cylR * 0.8;
      const hgt = hash(i * 9.1);
      const sp = 3 + 9 * p.hot;
      const j = 0.004 + 0.012 * p.hot;
      const x = DEV.cyl.x + Math.cos(a) * r + nz(p.t * sp + i * 1.3, 1) * j;
      const z = DEV.cyl.z + Math.sin(a) * r + nz(p.t * sp + i * 2.1, 2) * j;
      let y = lerp(0.045, chamberTop, hgt) + nz(p.t * sp + i * 0.7, 3) * j;
      // on release they thin out (half of them leave by the pipe)
      const gone = leave > hash(i * 13.3) * 0.9 + 0.05;
      if (gone) y = -10;
      m.compose(V3(x, y, z), q, one.clone().setScalar(cut > 0.05 ? 1 : 0.0001));
      this.atoms.setMatrixAt(i, m);
    }
    this.atoms.instanceMatrix.needsUpdate = true;
    this.atomMat.uniforms.uHot.value = p.hot * (1 - p.cool);
    this.atomMat.uniforms.uCold.value = 0;
    this.atomMat.uniforms.uLight.value = p.light;
    // the coil glows with the heat, which the water carries away
    this.coilMat.userData.u.uGlow.value = 0.6 * p.hot * (1 - p.cool);
    this.coilMat.userData.u.uGlowC.value.set(PS.fire);
    this.waterMat.uniforms.uTime.value = p.t;
    this.waterMat.uniforms.uFlow.value = Math.max(0.15, p.cool > 0 ? 1 : 0.15);
    this.waterMat.uniforms.uHeat.value = p.hot * Math.sin(Math.PI * clamp01(p.cool)) * 0.9;
    this.waterMat.uniforms.uLight.value = p.light;
    // the valve wheel turns; the jet expands out of the nozzle
    this.wheel.rotation.z = -smooth(p.open) * Math.PI * 1.5;
    const NJ = this.jet.count;
    for (let i = 0; i < NJ; i++) {
      const life = 0.9;
      const ph = (p.jet * 3 + hash(i * 7.3)) % 1;
      const on = p.jet > 0.001 && p.jet * 3 > hash(i * 7.3);
      const k = ph * life;
      const spread = 0.02 + 0.5 * k;
      const a = hash(i * 1.9) * Math.PI * 2;
      const rr = Math.sqrt(hash(i * 4.4)) * spread;
      const pos = V3(DEV.nozzle.x + Math.cos(a) * rr, DEV.nozzle.y + Math.sin(a) * rr * 0.7 + k * 0.05, DEV.nozzle.z + 0.02 + k * 0.9);
      m.compose(pos, q, one.clone().setScalar(on ? 0.5 + k * 3.0 : 0.0001));
      this.jet.setMatrixAt(i, m);
    }
    this.jet.instanceMatrix.needsUpdate = true;
    this.jetMat.uniforms.uA.value = clamp01(p.jet * 4) * (1 - seg(p.jet, 0.85, 1) * 0.5);
    // the thermometer
    this.thermo.visible = p.thermo > 0.001;
    this.thermo.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(p.thermo), 1.8)));
    const temp = THREE.MathUtils.clamp(p.temp, -1, 1);
    const H = 0.42;
    const yRoom = H * (0.5 - 0.47);
    const yTop = H * (0.5 - 0.14);
    const yBot = H * (0.5 - 0.78);
    const yBulb = H * (0.5 - 0.88);
    const yLvl = temp >= 0 ? lerp(yRoom, yTop, temp) : lerp(yRoom, yBot, -temp);
    this.thermoCol.scale.y = Math.max(0.001, yLvl - yBulb);
    this.thermoCol.position.set(0.13 * (0.3 - 0.5), (yLvl + yBulb) / 2, 0.0055);
    const col = temp >= 0 ? new THREE.Color('#C8402C').lerp(new THREE.Color(PS.fire).multiplyScalar(1.8), temp) : new THREE.Color('#C8402C').lerp(new THREE.Color('#9FD0FF').multiplyScalar(1.4), -temp);
    this.thermoMat.color.copy(col);
  }
  anchor(name: 'cylinder' | 'coil' | 'valve' | 'nozzle' | 'thermo' | 'trough'): THREE.Vector3 {
    this.group.updateWorldMatrix(true, true);
    const local =
      name === 'cylinder' ? V3(DEV.cyl.x, 0.24, DEV.cyl.z) : name === 'coil' ? V3((DEV.coil.x0 + DEV.coil.x1) / 2, DEV.coil.y, 0) : name === 'valve' ? DEV.valve.clone() : name === 'nozzle' ? DEV.nozzle.clone() : name === 'trough' ? V3(0.03, 0.1, DEV.trough.z) : this.thermo.position.clone();
    return this.group.localToWorld(local);
  }
}

// ---------------------------------------------------------------- the blueprint (lattice lines on night paper)
const BP = { w: 0.62, h: 0.44 };
/** the RELEASE → COLD tag's default place on the bench (bench-local) */
const COLD_TAG_AT = V3(0.42, 0.42, 0.05);
const SQUEEZE_TAG_AT = V3(-0.2, 0.6, -0.05);
/** the blueprint's size in the world (a sheet a little wider than the anvil's face) */
const BP_SCALE = 1.2;
/** Round 8 (`&r8fridge=0` shows the before): the title block names the machine. The word (copy.ts V2A.fridge) is
 *  lettered into the block's top row and a small door-and-handles outline stands in its left cell, in the sheet's own
 *  lattice light; the right cell stays empty (the NO INSTRUCTIONS INCLUDED callout rings it: anchor 'titleCell') */
const R8_FRIDGE = (() => {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r8') !== '0' && q.get('r8fridge') !== '0';
})();
/** the title block in sheet coords (u right, v up), the divider between its rows and its small left cell's width */
const BP_TB = { u0: BP.w - 0.2, v0: 0.025, u1: BP.w - 0.025, v1: 0.085, mid: 0.055, cell: 0.06 };
/** the word in the top row: its inset from the row's edges (sheet units), its brightness against the lines (1 = the
 *  lines' own), and when it letters in, left to right, as shares of the sheet's draw */
const BP_WORD = { pad: 0.007, gain: 0.8, from: 0.14, to: 0.36 };
/** Round 8, second run (`&r8crisp=0` shows the before): the word was soft at its size (the lattice's lines are drawn
 *  in screen pixels, the word is a texture seen edge-on, so it took a blurred mip): the GPU's full anisotropic
 *  filtering, and a heavier stroke (Latin weight, and a heavier one for CJK, whose strokes are denser) */
const BP_CRISP = (() => {
  if (typeof location === 'undefined') return true;
  const q = new URLSearchParams(location.search);
  return q.get('r8') !== '0' && q.get('r8crisp') !== '0';
})();
const BP_WORD_WEIGHT = BP_CRISP ? { latin: 600, cjk: 700 } : { latin: 500, cjk: 500 };
/** where the callout's ring sits: the empty cell, toward its right end, clear of the word above (sheet u, v) */
const BP_EMPTY_CELL = { u: BP.w - 0.058, v: 0.04 };
/** a ruled numeral (seven-segment strokes, since nothing in the lattice is hand-drawn) */
function ruledDigit(b: SegBuilder, d: number, x: number, y: number, s: number, kind: number, key: number) {
  // segments: a top, b upper-right, c lower-right, d bottom, e lower-left, f upper-left, g middle
  const SEGS: Record<string, [number, number, number, number]> = { a: [0, 1, 1, 1], b: [1, 1, 1, 0.5], c: [1, 0.5, 1, 0], d: [0, 0, 1, 0], e: [0, 0, 0, 0.5], f: [0, 0.5, 0, 1], g: [0, 0.5, 1, 0.5] };
  const MAP: Record<number, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc' };
  for (const ch of MAP[d] ?? '') {
    const [ax, ay, bx, by] = SEGS[ch];
    b.line(V3(x + ax * s * 0.6, 0, -(y + ay * s)), V3(x + bx * s * 0.6, 0, -(y + by * s)), { kind, key });
  }
}
function buildBlueprint(): SegBuilder {
  const b = new SegBuilder();
  const W = BP.w;
  const H = BP.h;
  // sheet coords: u right 0..W, v up 0..H, mapped to (x = u - W/2, z = -(v - H/2))
  const p = (u: number, v: number) => V3(u - W / 2, 0, -(v - H / 2));
  const L = (u0: number, v0: number, u1: number, v1: number, kind: number, key = 0) => b.line(p(u0, v0), p(u1, v1), { kind, key });
  const rect = (u0: number, v0: number, u1: number, v1: number, kind: number, key = 0) => b.poly([p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)], { kind, closed: true, key });
  // kind 0: the border and the (empty) title block
  rect(0.015, 0.015, W - 0.015, H - 0.015, 0, 0);
  rect(0.025, 0.025, W - 0.025, H - 0.025, 0, 0.01);
  const tb = [W - 0.2, 0.025, W - 0.025, 0.085];
  rect(tb[0], tb[1], tb[2], tb[3], 0, 0.02);
  L(tb[0], 0.055, tb[2], 0.055, 0, 0.03);
  L(tb[0] + 0.06, tb[1], tb[0] + 0.06, 0.055, 0, 0.04);
  if (R8_FRIDGE) {
    // the fridge in the small cell: a tall box, the freezer door's line, two handles (after the block's own lines)
    const fx = tb[0] + 0.03;
    const fw = 0.0078;
    const f0 = 0.0285;
    rect(fx - fw, f0, fx + fw, f0 + 0.023, 0, 0.05);
    L(fx - fw, f0 + 0.0148, fx + fw, f0 + 0.0148, 0, 0.06);
    L(fx - fw + 0.0034, f0 + 0.0168, fx - fw + 0.0034, f0 + 0.0206, 0, 0.07);
    L(fx - fw + 0.0034, f0 + 0.0062, fx - fw + 0.0034, f0 + 0.0126, 0, 0.07);
  }
  // kind 1: the machine in elevation (cylinder + piston, pipe, trough + coil, valve, nozzle)
  const g0 = 0.11; // ground line
  L(0.05, g0, W - 0.05, g0, 1, 0);
  const cx = 0.12;
  rect(cx - 0.035, g0, cx + 0.035, g0 + 0.2, 1, 0.1);
  L(cx - 0.032, g0 + 0.15, cx + 0.032, g0 + 0.15, 1, 0.12); // piston
  L(cx, g0 + 0.15, cx, g0 + 0.27, 1, 0.13); // rod
  L(cx - 0.05, g0 + 0.27, cx + 0.05, g0 + 0.27, 1, 0.14); // handle
  // pipe to the trough
  b.poly([p(cx + 0.035, g0 + 0.02), p(0.2, g0 + 0.02), p(0.2, g0 + 0.05)], { kind: 1, key: 0.2 });
  rect(0.19, g0, 0.42, g0 + 0.1, 1, 0.3); // trough
  L(0.19, g0 + 0.085, 0.42, g0 + 0.085, 1, 0.31); // water line
  // the coil: loops drawn as a zigzag sine
  const coil: THREE.Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    coil.push(p(lerp(0.205, 0.405, u), g0 + 0.045 + Math.sin(u * Math.PI * 10) * 0.025));
  }
  b.poly(coil, { kind: 1, key: 0.35 });
  b.poly([p(0.405, g0 + 0.045), p(0.46, g0 + 0.045)], { kind: 1, key: 0.4 });
  // the valve (a circle with a cross), the nozzle
  const vc = [0.47, g0 + 0.045];
  const circ: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) circ.push(p(vc[0] + Math.cos((i / 24) * Math.PI * 2) * 0.012, vc[1] + Math.sin((i / 24) * Math.PI * 2) * 0.012));
  b.poly(circ, { kind: 1, key: 0.45 });
  L(vc[0] - 0.008, vc[1] - 0.008, vc[0] + 0.008, vc[1] + 0.008, 1, 0.46);
  L(vc[0] - 0.008, vc[1] + 0.008, vc[0] + 0.008, vc[1] - 0.008, 1, 0.46);
  b.poly([p(0.482, g0 + 0.045), p(0.52, g0 + 0.045), p(0.535, g0 + 0.06), p(0.535, g0 + 0.03), p(0.52, g0 + 0.045)], { kind: 1, key: 0.5 });
  // kind 2: dimension lines with ticks
  // the scale under the machine. Round 8: it stops short of the title block (its last two ticks ran through the
  // block's top row, where the word now stands)
  const scaleN = R8_FRIDGE ? 8 : 10;
  for (let i = 0; i <= scaleN; i++) L(0.05 + i * 0.045, 0.06, 0.05 + i * 0.045, i % 5 ? 0.068 : 0.075, 2, i * 0.01);
  L(0.05, 0.065, 0.05 + scaleN * 0.045, 0.065, 2, 0);
  for (let i = 0; i <= 6; i++) L(0.045, g0 + i * 0.045, i % 3 ? 0.052 : 0.058, g0 + i * 0.045, 2, 0.2 + i * 0.01);
  L(0.048, g0, 0.048, g0 + 0.27, 2, 0.2);
  // kind 3: numbered callouts (circles with ruled numerals and leaders)
  const calls: [number, number, number, number, number][] = [
    [1, cx + 0.035, g0 + 0.08, 0.09, H - 0.08],
    [2, cx + 0.05, g0 + 0.27, 0.2, H - 0.06],
    [3, 0.3, g0 + 0.045, 0.3, H - 0.07],
    [4, 0.41, g0 + 0.1, 0.39, H - 0.06],
    [5, vc[0], vc[1] + 0.012, 0.48, H - 0.07],
    [6, 0.535, g0 + 0.05, 0.565, H - 0.1],
  ];
  calls.forEach(([n, tx, ty, lx, ly], i) => {
    const r = 0.019;
    const cc: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) cc.push(p(lx + Math.cos((k / 20) * Math.PI * 2) * r, ly + Math.sin((k / 20) * Math.PI * 2) * r));
    b.poly(cc, { kind: 3, key: i });
    ruledDigit(b, n, lx - 0.0062, ly - 0.0105, 0.021, 3, i + 0.1);
    b.line(p(lx, ly - r), p(tx, ty), { kind: 3, key: i + 0.2 });
  });
  b.window(0, 0.0, 0.25).window(1, 0.15, 0.7).window(2, 0.4, 0.8).window(3, 0.6, 1.0);
  return b;
}

/** the unrolling sheet: the roll's radius and where the unrolled edge is (x along the sheet) */
class Blueprint {
  readonly group = new THREE.Group();
  readonly sheet: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  readonly lines: LatticeLines;
  private word?: THREE.Mesh;
  private wordMat?: THREE.MeshBasicMaterial;
  constructor(cin: Cinema) {
    const g = new THREE.PlaneGeometry(BP.w, BP.h, 96, 1).rotateX(-Math.PI / 2);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uUnroll: { value: 0 }, uR: { value: 0.03 }, uW: { value: BP.w }, uLight: { value: 1 }, uGlow: { value: 0 }, uRollGlow: { value: 0 } },
      vertexShader: /* glsl */ `uniform float uUnroll, uR, uW; varying vec2 vUv; varying float vRolled;
        void main(){
          vUv = uv;
          vec3 p = position;
          float front = mix(-uW * 0.5, uW * 0.5, uUnroll);
          float s = p.x - front;
          vRolled = 0.0;
          if (s > 0.0) {
            float th = s / uR;
            float r = uR * (1.0 - 0.03 * th / 6.2832);
            p.x = front + r * sin(th);
            p.y = r * (1.0 - cos(th));
            vRolled = 1.0;
          }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform float uLight, uGlow, uRollGlow; varying vec2 vUv; varying float vRolled;
        ${NOISE}
        void main(){
          vec3 night = vec3(0.025, 0.04, 0.09);
          float fib = vnoise(vec3(vUv * vec2(160.0, 110.0), 1.0)) * 0.5 + vnoise(vec3(vUv * 600.0, 2.0)) * 0.5;
          vec3 c = night * 0.5 * (0.85 + 0.3 * fib) * (0.4 + 0.6 * uLight);
          // a faint printed grid, and the roll's lit edge
          vec2 g = abs(fract(vUv * vec2(31.0, 22.0)) - 0.5);
          float grid = 1.0 - smoothstep(0.0, 0.03, min(g.x, g.y));
          c += vec3(0.1, 0.2, 0.45) * grid * 0.05;
          c += vec3(0.2, 0.4, 1.0) * uGlow * 0.015;
          if (!gl_FrontFacing) c = vec3(0.12, 0.13, 0.17) * (0.5 + 0.5 * uLight);
          // the roll carries the rip's light (it came from outside): its paper glows lattice blue
          c += vec3(0.3, 0.55, 1.2) * uRollGlow * vRolled * (0.6 + 0.4 * fib);
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.sheet = new THREE.Mesh(g, this.mat);
    this.sheet.castShadow = true;
    this.sheet.receiveShadow = false;
    this.group.add(this.sheet);
    this.lines = new LatticeLines(cin, buildBlueprint(), { width: 1.5, intensity: 2.2, halo: 0.25 });
    this.lines.mesh.position.y = 0.0015;
    this.group.add(this.lines.mesh);
    if (R8_FRIDGE) {
      // the machine's name in the title block's top row (canvas type: the lattice has no letters, and the word is translated)
      const rowW = BP_TB.u1 - BP_TB.u0 - 2 * BP_WORD.pad;
      const rowH = BP_TB.v1 - BP_TB.mid - BP_WORD.pad;
      const CW = 1024;
      const CH = Math.round((CW * rowH) / rowW);
      const cv = document.createElement('canvas');
      cv.width = CW;
      cv.height = CH;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#fff';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(CH * 0.14)}px`;
      fitWidth(c, V2A.fridge, CW * 0.94, { id: 'ps-forge/blueprint/fridge', family: 'Martian Mono', weight: /[⺀-鿿＀-￯]/.test(V2A.fridge) ? BP_WORD_WEIGHT.cjk : BP_WORD_WEIGHT.latin, maxSize: Math.round(CH * 0.74), minSize: 20 });
      c.fillText(V2A.fridge, CW * 0.02, CH * 0.54);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = BP_CRISP ? cin.renderer.capabilities.getMaxAnisotropy() : 8;
      this.wordMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(PS.lattice).multiplyScalar(2.2 * BP_WORD.gain), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      // its origin is its left edge, so the lettering can wipe in from the left (set())
      const wg = new THREE.PlaneGeometry(rowW, rowH).rotateX(-Math.PI / 2).translate(rowW / 2, 0, 0);
      this.word = new THREE.Mesh(wg, this.wordMat);
      this.word.position.set(BP_TB.u0 + BP_WORD.pad - BP.w / 2, 0.0016, -((BP_TB.mid + BP_TB.v1) / 2 - BP.h / 2));
      this.word.visible = false;
      this.group.add(this.word);
    }
  }
  set(p: { unroll: number; draw: number; light: number; glow: number; rollGlow?: number }) {
    this.mat.uniforms.uUnroll.value = clamp01(p.unroll);
    this.mat.uniforms.uRollGlow.value = p.rollGlow ?? 0;
    this.mat.uniforms.uLight.value = p.light;
    this.mat.uniforms.uGlow.value = p.glow;
    this.lines.set({ draw: p.unroll > 0.97 ? p.draw : 0, glow: p.glow });
    if (this.word && this.wordMat?.map) {
      // the word letters in from the left with the sheet's draw: the quad and its share of the texture grow together
      const k = p.unroll > 0.97 ? smooth(seg(p.draw, BP_WORD.from, BP_WORD.to)) : 0;
      this.word.visible = k > 0.002;
      this.word.scale.x = Math.max(k, 1e-3);
      this.wordMat.map.repeat.x = Math.max(k, 1e-3);
      this.wordMat.opacity = Math.min(1, p.glow);
    }
  }
}

// ---------------------------------------------------------------- the rip in the dark (a tear of lattice light)
class Rip {
  readonly group = new THREE.Group();
  readonly lines: LatticeLines;
  private glow: THREE.Mesh;
  private glowMat: THREE.ShaderMaterial;
  constructor(cin: Cinema) {
    const b = new SegBuilder();
    const H = 0.9;
    const edgeL: THREE.Vector3[] = [];
    const edgeR: THREE.Vector3[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      const y = (v - 0.5) * H;
      const w = 0.16 * Math.sin(Math.PI * v) * (0.7 + 0.6 * hash(i * 3.3));
      const jag = (hash(i * 7.7) - 0.5) * 0.05;
      edgeL.push(V3(-w + jag, y, 0));
      edgeR.push(V3(w + jag * 0.6, y, 0));
    }
    b.poly(edgeL, { kind: 0, key: 0 });
    b.poly(edgeR, { kind: 0, key: 0.01 });
    // construction ticks around the tear: the lattice measuring the hole it made
    for (let i = 0; i < 9; i++) {
      const y = (i / 8 - 0.5) * H * 1.1;
      b.line(V3(-0.32, y, 0), V3(-0.27, y, 0), { kind: 1, key: i * 0.1, bright: 0.6 });
      b.line(V3(0.27, y, 0), V3(0.32, y, 0), { kind: 1, key: i * 0.1, bright: 0.6 });
    }
    b.line(V3(-0.3, -H * 0.55, 0), V3(-0.3, H * 0.55, 0), { kind: 1, key: 0, bright: 0.5 });
    b.line(V3(0.3, -H * 0.55, 0), V3(0.3, H * 0.55, 0), { kind: 1, key: 0, bright: 0.5 });
    b.window(0, 0, 0.6).window(1, 0.3, 1);
    this.lines = new LatticeLines(cin, b, { width: 2.0, intensity: 2.6, halo: 0.35 });
    this.group.add(this.lines.mesh);
    this.glowMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform float uA, uTime; varying vec2 vUv;
        ${NOISE}
        void main(){ vec2 q = vUv - 0.5; float w = 0.16 * sin(3.14159 * vUv.y) / 0.6;
          float d = abs(q.x) / max(w, 1e-3);
          float inside = 1.0 - smoothstep(0.6, 1.1, d + (vnoise(vec3(vUv * 8.0, uTime * 0.5)) - 0.5) * 0.4);
          vec3 c = vec3(0.24, 0.48, 1.0) * inside * (0.6 + 0.4 * vnoise(vec3(vUv * 20.0, uTime))) * 1.6;
          c += vec3(0.4, 0.6, 1.0) * exp(-d * 2.5) * 0.25;
          gl_FragColor = vec4(c * uA, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, H), this.glowMat);
    this.glow.position.z = -0.01;
    this.group.add(this.glow);
  }
  set(t: number, open: number) {
    this.group.visible = open > 0.001;
    this.lines.set({ draw: open, glow: 1 });
    this.glowMat.uniforms.uA.value = smooth(seg(open, 0.3, 1));
    this.glowMat.uniforms.uTime.value = t;
    this.group.scale.set(lerp(0.2, 1, smooth(seg(open, 0.2, 0.9))), 1, 1);
  }
}

// ---------------------------------------------------------------- the forge
export interface ForgePose {
  t: number;
  sub?: { k: number; n: number };
  /** the hearth's fire 0..1 (and its light) */
  hearth?: number;
  /** cold light on the missing-rule card (0 = dark) */
  cardLight?: number;
  /** the title banderole 0..1 (unfurls) */
  title?: number;
  /** the rip opens 0..1 */
  rip?: number;
  /** the scroll: 0 = in the rip, 1 = landed on the anvil */
  drop?: number;
  unroll?: number;
  draw?: number;
  /** the blueprint's lattice glow */
  bpGlow?: number;
  /** 1 = the unrolled blueprint hangs on the wall behind the anvil (he works from it) */
  pinned?: number;
  /** the scroll's fall leaves the rip at this point along a path (pos override) */
  smith?: Partial<SmithPose>;
  /** the bench and machine shown */
  bench?: number;
  parts?: number[];
  question?: number;
  cut?: number;
  press?: number;
  hot?: number;
  cool?: number;
  open?: number;
  jet?: number;
  temp?: number;
  thermo?: number;
  /** frost radius (m) from the nozzle, and amount */
  frost?: number;
  frostAmt?: number;
  /** paper tags 0..1 (scale: their size, 1 = for close-ups; coldAt: move the cold tag, bench-local) */
  tags?: { squeeze?: number; water?: number; cold?: number; scale?: number; coldAt?: THREE.Vector3; coldYaw?: number; squeezeAt?: THREE.Vector3; waterAt?: THREE.Vector3; waterScale?: number };
  /** frost on his front hand and forearm (0..1): it stays with him when he walks away from the machine */
  handFrost?: number;
  /** the missing-rule card 0..1 */
  card?: number;
  /** the tongs' hot bar glow 0..1 */
  barGlow?: number;
  /** the soft front bounce light 0..1 (off for a diorama in the dark) */
  bounce?: number;
  /** round 4: the missing-rule card's foot (forge-local m; default FORGE.card), so a 9:16 shot can stand it beside him */
  cardAt?: THREE.Vector3;
  /** round 4: the room's wash × this (v2b's diorama runs a lower hearth: it keeps the wall as bright as v2a left it) */
  wash?: number;
}

export class Forge {
  readonly group = new THREE.Group();
  readonly smith: Smith;
  readonly device: Device;
  readonly blueprint: Blueprint;
  readonly rip: Rip;
  private sparks: Sparks;
  private embers: THREE.Points;
  private emberMat: THREE.ShaderMaterial;
  private flames: THREE.Mesh[] = [];
  private coalsMat: THREE.MeshStandardMaterial;
  private hearthSpot: THREE.SpotLight;
  private hearthFill: THREE.PointLight;
  private bounce!: THREE.PointLight;
  private wash!: THREE.PointLight;
  private floorM!: WoodcutMaterial;
  private titleSpot!: THREE.SpotLight;
  private ripLight: THREE.PointLight;
  private cardSpot: THREE.SpotLight;
  private moon: THREE.HemisphereLight;
  private allMats: WoodcutMaterial[] = [];
  readonly title: PaperCard;
  readonly question: THREE.Group;
  readonly ruleSheet: PaperCard;
  readonly card: PaperCard;
  readonly tags: { squeeze: PaperCard; water: PaperCard; cold: PaperCard };
  readonly benchGroup = new THREE.Group();
  private anvilGroup = new THREE.Group();
  /**
   * o.hits: the hammer blows' times (sparks). o.room = false leaves out the floor, the back wall,
   * the tools and the rule sheet: the forge as a diorama standing on whatever floor you give it
   * (v2b stands it on the boards' black velvet).
   */
  constructor(cin: Cinema, o: { hits: number[]; room?: boolean | 'set' }) {
    const env = cin.envMap;
    const r = cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    const room = o.room !== false && o.room !== 'set';
    // round 4: the diorama keeps its wall and floor as a stage set (FORGE_ROOM.set)
    const roomSet = o.room === 'set' && R4_ROOM;
    // ---- the floor: packed earth printed in diagonal cuts
    const floorM = woodcutMaterial({ color: '#5E4630', mode: 'world', freq: 12, env, envAmt: 0.005, ref: 0.6, roughness: 0.95, fibre: 0.3, line: 0.55 });
    this.floorM = floorM;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 9).rotateX(-Math.PI / 2), floorM);
    floor.position.set(0, 0, -0.3);
    floor.receiveShadow = true;
    if (room) this.group.add(floor);
    const setEdge = woodcutMaterial({ color: '#B9A47E', line: 0, env, envAmt: 0.01, mode: 'world' });
    if (roomSet) {
      // the set's floor: a slab of the same packed earth, its top just over the velvet
      const [x0, x1, z0, z1] = FORGE_ROOM.set.floor;
      // (its own print, outside allMats: the frost stays on the machine, it doesn't pool white on the set's floor)
      const slabM = woodcutMaterial({ color: '#5E4630', mode: 'world', freq: 12, env, envAmt: 0.005, ref: 0.6, roughness: 0.95, fibre: 0.3, line: 0.55 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.03, z1 - z0), [setEdge, setEdge, slabM, setEdge, setEdge, setEdge]);
      slab.position.set((x0 + x1) / 2, 0.005, (z0 + z1) / 2);
      slab.receiveShadow = true;
      this.group.add(slab);
    }
    // ---- the back wall: woodcut timber
    if (room || roomSet) {
      const { cv, c } = canvasOf(2400, 1200);
      if (R4_ROOM) drawPlanks(c, 2400, 1200, 26, 5, '#E8D8B6', '#17100A', FORGE_ROOM);
      else drawPlanks(c, 2400, 1200, 26, 5);
      const m = woodcutMaterial({ color: 0xffffff, map: texOf(cv), line: 0, env, envAmt: 0.01, mode: 'world', fibre: 0.1 });
      let wall: THREE.Mesh;
      if (roomSet) {
        // a flat with a cut edge: the room wall's own planks, cropped (its place on the 10 × 5 m wall kept)
        const [x0, x1, top] = FORGE_ROOM.set.wall;
        const g = new THREE.BoxGeometry(x1 - x0, top, FORGE_ROOM.set.thick);
        const uv = g.getAttribute('uv');
        for (let i = 16; i < 20; i++) uv.setXY(i, (lerp(x0, x1, uv.getX(i)) + 5) / 10, (uv.getY(i) * top) / 5);
        m.map!.wrapS = THREE.RepeatWrapping;
        wall = new THREE.Mesh(g, [setEdge, setEdge, setEdge, setEdge, m, setEdge]);
        wall.position.set((x0 + x1) / 2, top / 2, FORGE.wallZ - FORGE_ROOM.set.thick / 2);
        wall.castShadow = true;
      } else {
        const [x0, x1] = R4_ROOM ? FORGE_ROOM.wide : [-5, 5];
        const g = new THREE.PlaneGeometry(x1 - x0, 5);
        const uv = g.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setX(i, (lerp(x0, x1, uv.getX(i)) + 5) / 10);
        m.map!.wrapS = THREE.RepeatWrapping;
        wall = new THREE.Mesh(g, m);
        wall.position.set((x0 + x1) / 2, 2.5, FORGE.wallZ);
      }
      wall.receiveShadow = true;
      this.group.add(wall);
      this.allMats.push(m);
    }
    // ---- the hearth: a stone base, a fire bed, a hood and its chimney
    {
      const hx = FORGE.hearth.x;
      const hz = FORGE.hearth.z;
      const { cv, c } = canvasOf(1024, 1024);
      drawStones(c, 0, 0, 1024, 1024, 96, 11, '#E2CFA8');
      const stoneT = texOf(cv);
      const stone = woodcutMaterial({ color: 0xffffff, map: stoneT, line: 0, env, envAmt: 0.01, mode: 'world' });
      this.allMats.push(stone);
      const baseG = new THREE.BoxGeometry(1.25, 0.82, 0.85);
      const base = new THREE.Mesh(baseG, stone);
      base.position.set(hx, 0.41, hz);
      base.castShadow = base.receiveShadow = true;
      this.group.add(base);
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.78, 0.7, 4, 1, false, Math.PI / 4).scale(1, 1, 0.75), stone);
      hood.position.set(hx, 2.05, hz - 0.05);
      hood.castShadow = hood.receiveShadow = true;
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.2, 0.36), stone);
      chim.position.set(hx, 3.5, hz - 0.12);
      this.group.add(hood, chim);
      this.coalsMat = new THREE.MeshStandardMaterial({ color: '#1A0E08', roughness: 1, emissive: new THREE.Color(PS.ember), emissiveIntensity: 2.4, envMapIntensity: 0 });
      this.coalsMat.envMap = env;
      this.coalsMat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCP = position;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vCP;\n${NOISE}`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float cn = vnoise(vCP * 40.0) * 0.6 + vnoise(vCP * 110.0) * 0.4; totalEmissiveRadiance *= smoothstep(0.35, 0.75, cn) * 1.6;');
      };
      const coalsG = new THREE.SphereGeometry(0.5, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.18, 0.62);
      const coals = new THREE.Mesh(coalsG, this.coalsMat);
      coals.position.set(hx, 0.82, hz + 0.05);
      this.group.add(coals);
      const fp = new THREE.PlaneGeometry(1, 1, 1, 1);
      fp.translate(0, 0.5, 0);
      const defs = [
        { x: 0, z: 0.05, w: 0.5, h: 0.75, s: 1.3 },
        { x: 0.18, z: 0.1, w: 0.32, h: 0.55, s: 4.1 },
        { x: -0.2, z: 0.0, w: 0.34, h: 0.5, s: 7.7 },
        { x: 0.05, z: -0.1, w: 0.26, h: 0.68, s: 11.9 },
      ];
      for (const f of defs) {
        const m = new THREE.ShaderMaterial({
          uniforms: { uW: { value: f.w }, uH: { value: f.h }, uTime: { value: 0 }, uSeed: { value: f.s }, uI: { value: 1 }, uHot: { value: new THREE.Color(1.0, 0.9, 0.62).multiplyScalar(5) }, uMid: { value: new THREE.Color(PS.fire).multiplyScalar(2.6) }, uEdge: { value: new THREE.Color(PS.ember).multiplyScalar(1.2) } },
          vertexShader: FLAME_VERT,
          fragmentShader: FLAME_FRAG,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(fp, m);
        mesh.position.set(hx + f.x, 0.84, hz + f.z);
        mesh.frustumCulled = false;
        mesh.renderOrder = 6;
        this.flames.push(mesh);
        this.group.add(mesh);
      }
      // embers rising
      const NE = 60;
      const eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NE * 3), 3));
      const es = new Float32Array(NE);
      for (let i = 0; i < NE; i++) es[i] = i + 0.31;
      eg.setAttribute('seed', new THREE.BufferAttribute(es, 1));
      this.emberMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uO: { value: V3(hx, 1.0, hz) }, uPx: cin.lensUniforms.uPxH, uA: { value: 1 } },
        vertexShader: /* glsl */ `attribute float seed; uniform float uTime, uPx, uA; uniform vec3 uO; varying float vA;
          float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
          void main(){ float life = 2.2 + 1.5 * h(seed * 3.1); float ph = mod(uTime / life + h(seed), 1.0);
            vec3 p = uO + vec3((h(seed * 5.3) - 0.5) * 0.6 + sin(uTime * 1.3 + seed) * 0.08 * ph, ph * 2.6, (h(seed * 7.7) - 0.5) * 0.4);
            vA = sin(3.14159 * ph) * uA * (0.4 + 0.6 * h(seed * 9.1));
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
            gl_PointSize = clamp(uPx * 0.0022, 1.5, 5.0); }`,
        fragmentShader: /* glsl */ `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(vec3(3.0, 1.2, 0.35) * smoothstep(0.5, 0.0, d) * vA, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.embers = new THREE.Points(eg, this.emberMat);
      this.embers.frustumCulled = false;
      this.group.add(this.embers);
      // the hearth's light: a spot from the fire bed (casts the shadows), a soft fill
      this.hearthSpot = new THREE.SpotLight(KEY_COL, 0, 0, 1.0, 0.8, 2);
      this.hearthSpot.castShadow = true;
      this.hearthSpot.shadow.mapSize.set(2048, 2048);
      this.hearthSpot.shadow.bias = -0.0003;
      this.hearthSpot.shadow.normalBias = 0.02;
      this.hearthSpot.shadow.camera.near = 0.3;
      this.hearthSpot.shadow.camera.far = 14;
      this.hearthSpot.position.copy(KEY_POS);
      this.hearthSpot.target.position.set(-0.9, 0.75, -0.6);
      this.hearthFill = new THREE.PointLight(PS.fire, 0, 5, 2);
      this.hearthFill.position.set(hx, 1.25, hz);
      // a faint warm bounce from the camera's side, so the paper faces read
      this.bounce = new THREE.PointLight(BOUNCE_COL, 0, 6.5, 2);
      this.bounce.position.set(0.0, 1.8, 2.8);
      this.group.add(this.hearthSpot, this.hearthSpot.target, this.hearthFill, this.bounce);
      // round 4: the hearth's light bounced round the room (no shadow)
      this.wash = new THREE.PointLight(KEY_COL, 0, FORGE_ROOM.washReach, 1.4);
      this.wash.position.copy(FORGE_ROOM.washAt);
      if (R4_ROOM && (room || roomSet)) this.group.add(this.wash);
      // bellows beside the hearth (a woodcut cut-out)
      const bel = new PaperCard(0.75, 0.5, 900, (c, W, H) => {
        c.clearRect(0, 0, W, H);
        c.fillStyle = '#5B3E28';
        c.beginPath();
        c.moveTo(W * 0.05, H * 0.5);
        c.quadraticCurveTo(W * 0.35, H * 0.02, W * 0.85, H * 0.42);
        c.lineTo(W * 0.98, H * 0.5);
        c.lineTo(W * 0.85, H * 0.58);
        c.quadraticCurveTo(W * 0.35, H * 0.98, W * 0.05, H * 0.5);
        c.fill();
        c.strokeStyle = '#D8C49C';
        c.lineWidth = 5;
        for (let i = 1; i < 6; i++) {
          c.beginPath();
          c.moveTo(W * (0.1 + i * 0.12), H * (0.5 - 0.3 * Math.sin((i / 6) * Math.PI)));
          c.lineTo(W * (0.1 + i * 0.12), H * (0.5 + 0.3 * Math.sin((i / 6) * Math.PI)));
          c.stroke();
        }
        c.strokeStyle = INK;
        c.lineWidth = 9;
        c.stroke();
      }, env);
      bel.group.position.set(hx - 0.05, 0.5, hz - 0.62);
      bel.group.rotation.set(0, 0.1, 0.12);
      this.group.add(bel.group);
      this.allMats.push(bel.mat);
    }
    // ---- tools on the wall (tongs, hammers, a horseshoe), cut card
    {
      const tools = new PaperCard(1.1, 0.7, 700, (c, W, H) => {
        c.fillStyle = '#6B4A2E';
        c.fillRect(0, H * 0.04, W, H * 0.07);
        c.fillStyle = INK;
        const hang = (x: number, len: number, kind: number) => {
          c.save();
          c.translate(x, H * 0.1);
          if (kind === 0) {
            // tongs
            c.fillRect(-6, 0, 10, len);
            c.save(); c.rotate(0.06); c.fillRect(2, 0, 10, len); c.restore();
            c.beginPath(); c.arc(4, len, 16, 0, Math.PI); c.lineWidth = 9; c.strokeStyle = INK; c.stroke();
          } else if (kind === 1) {
            c.fillStyle = '#8B6A42'; c.fillRect(-7, 0, 14, len); c.fillStyle = INK; c.fillRect(-32, len - 10, 64, 34);
          } else {
            c.lineWidth = 16; c.strokeStyle = INK; c.beginPath(); c.arc(0, len * 0.5, len * 0.32, Math.PI * 0.15, Math.PI * 0.85, true); c.stroke();
          }
          c.restore();
        };
        hang(W * 0.12, H * 0.62, 0);
        hang(W * 0.26, H * 0.5, 1);
        hang(W * 0.38, H * 0.56, 1);
        hang(W * 0.52, H * 0.7, 0);
        hang(W * 0.7, H * 0.5, 2);
        hang(W * 0.86, H * 0.6, 1);
      }, env);
      tools.group.position.set(0.35, 1.75, FORGE.wallZ + 0.03);
      if (room || roomSet) this.group.add(tools.group);
      this.allMats.push(tools.mat);
    }
    // ---- the anvil on its stump
    {
      const iron = woodcutMaterial({ color: '#4A423A', invert: true, mode: 'side', freq: 110, env, envAmt: 0.12, roughness: 0.32, ref: 0.45 });
      const s = new THREE.Shape();
      // anvil profile (side elevation): horn to the right (+x), heel to the left
      s.moveTo(-0.26, 0.0);
      s.lineTo(0.16, 0.0);
      s.lineTo(0.12, 0.08);
      s.quadraticCurveTo(0.06, 0.12, 0.08, 0.2);
      s.lineTo(0.18, 0.21);
      s.quadraticCurveTo(0.34, 0.215, 0.42, 0.27);
      s.quadraticCurveTo(0.3, 0.28, 0.16, 0.3);
      s.lineTo(-0.3, 0.3);
      s.lineTo(-0.32, 0.25);
      s.lineTo(-0.2, 0.22);
      s.quadraticCurveTo(-0.13, 0.15, -0.18, 0.08);
      s.closePath();
      const ag = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 });
      ag.translate(0, 0, -0.075);
      const anvil = new THREE.Mesh(ag, iron);
      anvil.castShadow = anvil.receiveShadow = true;
      anvil.position.set(0.0, -0.3, 0);
      const stumpM = woodcutMaterial({ color: '#6E4E32', mode: 'world', freq: 70, env, ref: 0.6, roughness: 0.9, outline: 0.6 });
      const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, FORGE.anvil.y - 0.3, 24), stumpM);
      stump.position.set(-0.04, -0.3 - (FORGE.anvil.y - 0.3) / 2, 0);
      stump.castShadow = stump.receiveShadow = true;
      this.anvilGroup.add(anvil, stump);
      this.anvilGroup.position.copy(FORGE.anvil);
      this.group.add(this.anvilGroup);
      this.allMats.push(iron, stumpM);
    }
    // ---- the workbench (the machine stands on it)
    {
      const wood = woodcutMaterial({ color: '#7E5E3C', mode: 'side', freq: 60, env, ref: 0.7, roughness: 0.85, outline: 0.5, line: 0.4 });
      this.allMats.push(wood);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.66), wood);
      top.position.y = -0.03;
      top.castShadow = top.receiveShadow = true;
      this.benchGroup.add(top);
      for (const [x, z] of [[-0.66, -0.27], [0.66, -0.27], [-0.66, 0.27], [0.66, 0.27]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, FORGE.bench.y - 0.06, 0.07), wood);
        leg.position.set(x, -0.06 - (FORGE.bench.y - 0.06) / 2, z);
        leg.castShadow = leg.receiveShadow = true;
        this.benchGroup.add(leg);
      }
      this.benchGroup.position.copy(FORGE.bench);
      this.group.add(this.benchGroup);
    }
    this.device = new Device(env);
    this.benchGroup.add(this.device.group);
    this.device.thermo.position.set(-0.68, 0.24, 0.2);
    this.device.thermo.rotation.y = 0.35;
    // ---- the blacksmith
    this.smith = new Smith(env);
    this.group.add(this.smith.group);
    // ---- the blueprint and the rip
    this.blueprint = new Blueprint(cin);
    this.group.add(this.blueprint.group);
    this.rip = new Rip(cin);
    this.rip.group.position.copy(FORGE.rip);
    this.group.add(this.rip.group);
    this.ripLight = new THREE.PointLight(PS.latticeCore, 0, 4, 2);
    this.ripLight.position.copy(FORGE.rip).add(V3(0, 0, 0.3));
    this.group.add(this.ripLight);
    // ---- sparks
    this.sparks = new Sparks(cin, o.hits);
    this.group.add(this.sparks.points);
    // ---- the title banderole
    this.title = new PaperCard(2.5, 0.44, 800, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      // a ribbon with forked, curled ends
      c.fillStyle = PS.cotton;
      c.beginPath();
      c.moveTo(W * 0.0, H * 0.15);
      c.lineTo(W * 0.1, H * 0.22);
      c.lineTo(W * 0.9, H * 0.22);
      c.lineTo(W * 1.0, H * 0.15);
      c.lineTo(W * 0.955, H * 0.5);
      c.lineTo(W * 1.0, H * 0.85);
      c.lineTo(W * 0.9, H * 0.78);
      c.lineTo(W * 0.1, H * 0.78);
      c.lineTo(W * 0.0, H * 0.85);
      c.lineTo(W * 0.045, H * 0.5);
      c.closePath();
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 7;
      c.stroke();
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(W * 0.1, H * 0.22);
      c.lineTo(W * 0.1, H * 0.78);
      c.moveTo(W * 0.9, H * 0.22);
      c.lineTo(W * 0.9, H * 0.78);
      c.stroke();
      // cut shading in the ribbon's ends
      c.fillStyle = INK;
      for (let i = 0; i < 9; i++) {
        c.fillRect(W * 0.02 + i * W * 0.0085, H * 0.32, 3, H * 0.36);
        c.fillRect(W * 0.91 + i * W * 0.0085, H * 0.32, 3, H * 0.36);
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let fs = Math.round(H * 0.4);
      c.font = `700 ${fs}px Fraunces`;
      const cs = c as CanvasRenderingContext2D & { letterSpacing?: string };
      if (R3_BANNER) cs.letterSpacing = `${Math.round(fs * 0.12)}px`;
      while (c.measureText(V2A.title).width > W * (R3_BANNER ? BANNER_FIT : 0.74) && fs > 20) {
        fs -= 2;
        c.font = `700 ${fs}px Fraunces`;
        if (R3_BANNER) cs.letterSpacing = `${Math.round(fs * 0.12)}px`;
      }
      cs.letterSpacing = `${Math.round(fs * 0.12)}px`;
      c.fillText(V2A.title, W / 2, H * 0.52);
    }, env, { thick: 0.003 });
    this.title.mat.transparent = true;
    this.title.mat.alphaTest = 0.5;
    this.title.group.position.copy(FORGE.title);
    this.group.add(this.title.group);
    this.titleSpot = new THREE.SpotLight(KEY_COL, 0, 0, 0.32, 0.7, 2);
    this.titleSpot.position.copy(FORGE.title).add(V3(0.6, 1.2, 2.6));
    this.titleSpot.target.position.copy(FORGE.title);
    this.group.add(this.titleSpot, this.titleSpot.target);
    // ---- the question mark (a cut-paper ?)
    {
      this.question = new THREE.Group();
      const hook = strokeOutline('M -6 10 C -6 18 6 19 6 11 C 6 5 0 4 0 -2 L 0 -5', 4.2);
      const s1 = new THREE.Shape(hook.map((v) => new THREE.Vector2(v.x * 0.01, v.y * 0.01)));
      const s2 = new THREE.Shape();
      s2.absarc(0, -0.1, 0.026, 0, Math.PI * 2, false);
      const qm = woodcutMaterial({ color: PS.cotton, mode: 'diag', freq: 80, outline: 0.9, env, ref: 1.0 });
      this.allMats.push(qm);
      for (const sh of [s1, s2]) {
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 16 });
        const m = new THREE.Mesh(g, qm);
        m.castShadow = true;
        this.question.add(m);
      }
      this.group.add(this.question);
    }
    // ---- the rule sheet on the wall (its fifth line torn off) and the missing rule card
    this.ruleSheet = new PaperCard(0.5, 0.62, 1000, (c, W, H) => {
      printLabel(c, W, H, [], { border: false });
      c.fillStyle = INK;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      // title and rules fit the sheet's width (kit/fit.ts); the title used to run off the sheet
      fitWidth(c, V2A.rulesTitle, W * 0.8, { id: 'ps-forge/rules/title', family: 'Fraunces', weight: 700, maxSize: Math.round(H * 0.08), minSize: 18 });
      c.fillText(V2A.rulesTitle, W * 0.1, H * 0.11);
      c.fillRect(W * 0.1, H * 0.16, W * 0.8, 5);
      V2A.rules.forEach((s, i) => {
        fitWidth(c, `${i + 1}.  ${s}`, W * 0.8, { id: `ps-forge/rules/${i}`, family: 'Fraunces', weight: 700, maxSize: Math.round(H * 0.075), minSize: 18 });
        c.fillText(`${i + 1}.  ${s}`, W * 0.1, H * (0.27 + i * 0.13));
      });
      c.font = `700 ${Math.round(H * 0.075)}px Fraunces`;
      c.fillText('5.', W * 0.1, H * 0.86);
    }, env, { torn: 'bottom' });
    this.ruleSheet.group.position.copy(FORGE.sheet);
    this.ruleSheet.group.rotation.z = 0.04;
    if (room || roomSet) this.group.add(this.ruleSheet.group);
    this.card = new PaperCard(0.86, 0.66, 1200, (c, W, H) => {
      printLabel(c, W, H, [], { border: false });
      c.fillStyle = INK;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 ${Math.round(H * 0.1)}px Fraunces`;
      c.fillText(V2A.missing.title, W / 2, H * 0.17);
      c.fillRect(W * 0.12, H * 0.25, W * 0.76, 5);
      const fit = (s: string, size: number, y: number, style = 'italic 600') => {
        let fs = Math.round(H * size);
        c.font = `${style} ${fs}px Fraunces`;
        while (c.measureText(s).width > W * 0.86 && fs > 12) {
          fs -= 2;
          c.font = `${style} ${fs}px Fraunces`;
        }
        c.fillText(s, W / 2, H * y);
      };
      fit(V2A.missing.line1, 0.1, 0.42);
      fit(V2A.missing.line2, 0.1, 0.6);
    }, env, { torn: 'top', matte: 0.5 });
    this.card.group.position.copy(FORGE.card).add(V3(0, 0.34, 0));
    this.card.group.rotation.set(-0.12, 0.42, 0.03);
    this.group.add(this.card.group);
    this.cardSpot = new THREE.SpotLight(PS.moon, 0, 0, 0.28, 0.6, 2);
    this.cardSpot.position.copy(FORGE.card).add(V3(0.9, 2.6, 2.0));
    this.cardSpot.target.position.copy(FORGE.card).add(V3(0, 0.26, 0));
    this.group.add(this.cardSpot, this.cardSpot.target);
    // ---- paper tags for the cutaway
    const tag = (s: string, w: number) =>
      new PaperCard(w, 0.13, 2000, (c, W, H) => printLabel(c, W, H, [{ text: s, font: '700 {s}px Fraunces', size: Math.round(H * 0.52) }]), env, { matte: 0.82 });
    this.tags = { squeeze: tag(V2A.tags.squeeze, 0.56), water: tag(V2A.tags.water, 0.86), cold: tag(V2A.tags.cold, 0.56) };
    for (const t of Object.values(this.tags)) {
      this.benchGroup.add(t.group);
      this.allMats.push(t.mat);
    }
    this.tags.squeeze.group.position.copy(SQUEEZE_TAG_AT);
    this.tags.water.group.position.copy(WATER_TAG_AT);
    this.tags.cold.group.position.copy(COLD_TAG_AT);
    this.moon = new THREE.HemisphereLight(PS.moon, 0x050302, 0.02);
    this.group.add(this.moon);
    // collect every woodcut material (frost, light)
    // (the blacksmith keeps his own frost: only the hand that touched the machine, see handFrost)
    this.allMats.push(...this.device.mats, floorM, this.ruleSheet.mat, this.card.mat, this.title.mat);
  }

  set(cin: Cinema, p: ForgePose) {
    const t = p.t;
    const hearth = clamp01(p.hearth ?? 1);
    // ---- fire and light: a living flicker
    const fl = 1 + 0.12 * nz(t * 7.3, 1) + 0.07 * nz(t * 17.1, 2);
    const ws = this.group.getWorldScale(new THREE.Vector3()).x;
    const ls = ws * ws;
    for (const f of this.flames) {
      const u = (f.material as THREE.ShaderMaterial).uniforms;
      u.uTime.value = t;
      u.uI.value = hearth;
      f.visible = hearth > 0.01;
    }
    this.coalsMat.emissiveIntensity = 2.4 * (0.35 + 0.65 * hearth) * fl;
    this.hearthSpot.intensity = KEY_POWER * hearth * fl * ls;
    const fk = R3_FORGE ? FORGE_FALLOFF : { fill: 2.0, reach: 5, fillY: 1.25, bounce: 1 };
    this.hearthFill.intensity = fk.fill * hearth * fl * ls;
    this.hearthFill.distance = fk.reach;
    this.hearthFill.position.y = fk.fillY;
    this.bounce.intensity = BOUNCE_POWER * fk.bounce * hearth * ls * (p.bounce ?? 1);
    this.wash.intensity = FORGE_ROOM.wash * hearth * (0.94 + 0.06 * fl) * ls * (p.wash ?? 1);
    this.wash.distance = FORGE_ROOM.washReach * ws;
    this.titleSpot.intensity = 11 * clamp01(p.title ?? 0) * hearth * ls;
    this.emberMat.uniforms.uTime.value = t;
    this.emberMat.uniforms.uA.value = hearth;
    if (p.sub && p.sub.n > 1) {
      // soft shadows: the fire's light wobbles over the flame's breadth
      const k = p.sub.k;
      const rr = Math.sqrt((k + 0.5) / p.sub.n) * 0.18;
      const th = k * 2.39996;
      this.hearthSpot.position.set(KEY_POS.x + Math.cos(th) * rr, KEY_POS.y + Math.sin(th) * rr * 0.6, KEY_POS.z);
    }
    this.moon.intensity = 0.03;
    // ---- the rip, the scroll, the blueprint
    const rip = clamp01(p.rip ?? 0);
    this.rip.set(t, rip);
    this.ripLight.intensity = 1.2 * smooth(seg(rip, 0.3, 1)) * ls;
    const drop = clamp01(p.drop ?? 0);
    const unroll = clamp01(p.unroll ?? 0);
    const bpg = this.blueprint.group;
    bpg.visible = rip > 0.4 || drop > 0;
    if (drop < 1) {
      // out of the tear, tumbling, into the light, onto the anvil
      const a = FORGE.rip.clone().add(V3(0, -0.2, 0.05));
      const b = FORGE.anvil.clone().add(V3(-0.02, 0.025, 0.02));
      const e = drop * drop;
      bpg.position.lerpVectors(a, b, e);
      if (R3_SCROLL) {
        // straight down first, then across to the anvil
        const ex = smooth(clamp01((e - SCROLL_DROP_STRAIGHT) / (1 - SCROLL_DROP_STRAIGHT)));
        bpg.position.x = lerp(a.x, b.x, ex);
        bpg.position.z = lerp(a.z, b.z, ex);
      }
      bpg.position.y += Math.sin(Math.PI * drop) * 0.15 * (1 - drop);
      // end over end as it falls (about its short axis), settling flat on the anvil
      bpg.rotation.set((1 - drop) * 4.2, 0.2 * (1 - drop), (1 - drop) * 0.6);
      // emerging: before the drop starts it slides out of the slit
      const emerge = clamp01((p.drop ?? 0) * 8);
      bpg.scale.setScalar(lerp(0.5, 1, emerge) * BP_SCALE);
    } else if ((p.pinned ?? 0) > 0.5) {
      bpg.position.copy(FORGE.pinned);
      bpg.rotation.set(Math.PI / 2, 0, 0.035);
      bpg.scale.setScalar(BP_SCALE * 1.3);
    } else {
      bpg.position.copy(FORGE.anvil).add(V3(-0.02, 0.025, 0.02));
      bpg.rotation.set(0, 0.08, 0);
      bpg.scale.setScalar(BP_SCALE);
    }
    this.blueprint.set({ unroll, draw: p.draw ?? 0, light: hearth, glow: p.bpGlow ?? 1, rollGlow: 1 - smooth(seg(unroll, 0.2, 1)) });
    // ---- the blacksmith
    const sp = p.smith ?? {};
    this.smith.pose(sp);
    this.smith.bar.visible = this.smith.bar.visible && (p.barGlow ?? 1) > 0.02;
    (this.smith.bar.material as THREE.MeshBasicMaterial).color.set(PS.fire).multiplyScalar(3.2 * (p.barGlow ?? 1));
    // ---- sparks off the anvil
    this.sparks.set(t, FORGE.anvil.clone().add(V3(0.0, 0.03, 0.02)));
    // ---- the bench and the machine
    this.benchGroup.visible = (p.bench ?? 1) > 0.001;
    this.device.set({
      t,
      parts: p.parts ?? [1, 1, 1, 1, 1, 1],
      cut: p.cut ?? 0,
      press: p.press ?? 0,
      hot: p.hot ?? 0,
      cool: p.cool ?? 0,
      open: p.open ?? 0,
      jet: p.jet ?? 0,
      temp: p.temp ?? 0,
      thermo: p.thermo ?? 0,
      light: 0.6 + 0.4 * hearth,
    });
    // ---- the question mark curls in above his head
    const q = clamp01(p.question ?? 0);
    this.question.visible = q > 0.001;
    if (q > 0.001) {
      const head = this.smith.world('head', 22, 186);
      this.question.position.copy(head).add(V3(-0.02, 0.2 + 0.03 * Math.sin(t * 2.4), 0.05));
      this.question.rotation.set(0, (1 - smooth(q)) * 1.6, 0.15 * Math.sin(t * 1.7) * smooth(q));
      this.question.scale.setScalar(Math.max(0.001, easeOutBack(q, 2.0)) * 1.7);
    }
    // ---- the title
    const ti = clamp01(p.title ?? 0);
    this.title.group.visible = ti > 0.001;
    this.title.group.scale.set(Math.max(0.001, smooth(ti)), Math.max(0.001, lerp(0.6, 1, smooth(ti))), 1);
    this.title.group.rotation.set(0, 0, 0.02 * Math.sin(t * 0.9));
    this.title.group.position.copy(FORGE.title).add(V3(0, 0.02 * Math.sin(t * 1.3), 0));
    // ---- frost (from the nozzle)
    const fo = this.device.anchor('nozzle');
    const fr = p.frost ?? 0;
    const fa = p.frostAmt ?? (fr > 0 ? 1 : 0);
    for (const m of this.allMats) {
      const u = m.userData.u;
      u.uFrostO.value.copy(fo);
      u.uFrostR.value = fr * ws;
      u.uFrostAmt.value = fa;
    }
    // (round 4: the frost stays on the machine: on the lit floor it pooled white under the bench, and popped at the cut to v2b)
    if (R4_ROOM) this.floorM.userData.u.uFrostAmt.value = 0;
    // his own frost: the hand that touched the machine keeps it
    const hf = clamp01(p.handFrost ?? 0);
    const hand = this.smith.world('handF', 37, 112);
    for (const m of this.smith.mats) m.userData.u.uFrostAmt.value = 0;
    if (hf > 0) {
      for (const id of ['handF', 'handFO', 'armFF']) for (const m of this.smith.partMats[id] ?? []) {
        const u = m.userData.u;
        u.uFrostO.value.copy(hand);
        // a lace of frost, cold on the skin, so the fingers still show through (at 0.3 the coat turned it a white mitt)
        u.uFrostR.value = (id === 'armFF' ? HAND_FROST.arm : HAND_FROST.hand) * hf * ws;
        u.uFrostAmt.value = R3_HAND ? HAND_FROST_AMT : 1;
      }
    }
    // ---- the cards and tags
    const card = clamp01(p.card ?? 1);
    this.cardSpot.intensity = 9 * (p.cardLight ?? 0) * ls;
    if (this.card.matte) this.card.matte.color.setRGB(0.03 + 0.59 * (p.cardLight ?? 0), 0.035 + 0.625 * (p.cardLight ?? 0), 0.045 + 0.685 * (p.cardLight ?? 0));
    this.card.group.visible = card > 0.001;
    const cardFoot = p.cardAt ?? FORGE.card;
    this.card.group.position.copy(cardFoot).add(V3(0, 0.34, 0));
    this.cardSpot.position.copy(cardFoot).add(V3(0.9, 2.6, 2.0));
    this.cardSpot.target.position.copy(cardFoot).add(V3(0, 0.26, 0));
    const tg = p.tags ?? {};
    const showTag = (pc: PaperCard, v: number | undefined) => {
      const s = clamp01(v ?? 0);
      pc.group.visible = s > 0.001;
      pc.group.scale.setScalar(Math.max(0.001, easeOutBack(s, 2)) * (tg.scale ?? 1));
      pc.group.rotation.set(0, 0, 0.015 * Math.sin(t * 2 + pc.group.position.x * 9));
    };
    this.tags.cold.group.position.copy(tg.coldAt ?? COLD_TAG_AT);
    this.tags.squeeze.group.position.copy(tg.squeezeAt ?? SQUEEZE_TAG_AT);
    showTag(this.tags.squeeze, tg.squeeze);
    this.tags.water.group.position.copy(tg.waterAt ?? WATER_TAG_AT);
    showTag(this.tags.water, tg.water);
    if (tg.waterScale !== undefined) this.tags.water.group.scale.multiplyScalar(tg.waterScale / (tg.scale ?? 1));
    showTag(this.tags.cold, tg.cold);
    if (tg.coldYaw !== undefined) this.tags.cold.group.rotation.y = tg.coldYaw;
    void cin;
  }

  anchor(name: 'anvil' | 'nozzle' | 'cylinder' | 'coil' | 'valve' | 'thermo' | 'card' | 'sheet' | 'rip' | 'hearth' | 'head' | 'handF' | 'handB' | 'title' | 'question' | 'bench' | 'trough' | 'titleBlock' | 'titleCell'): THREE.Vector3 {
    // fixed places are in the forge's own frame: hand back world points (the forge may be a scaled diorama)
    const W = (v: THREE.Vector3) => {
      this.group.updateWorldMatrix(true, false);
      return this.group.localToWorld(v);
    };
    switch (name) {
      case 'titleBlock': {
        // the blueprint's empty title block (sheet coords u ≈ W − 0.11, v ≈ 0.055)
        this.blueprint.group.updateWorldMatrix(true, false);
        return this.blueprint.group.localToWorld(V3(BP.w - 0.11 - BP.w / 2, 0.002, -(0.055 - BP.h / 2)));
      }
      case 'titleCell': {
        // the title block's empty cell (round 8: the row above it says FRIDGE)
        this.blueprint.group.updateWorldMatrix(true, false);
        return this.blueprint.group.localToWorld(V3(BP_EMPTY_CELL.u - BP.w / 2, 0.002, -(BP_EMPTY_CELL.v - BP.h / 2)));
      }
      case 'anvil':
        return W(FORGE.anvil.clone());
      case 'nozzle':
      case 'cylinder':
      case 'coil':
      case 'valve':
      case 'thermo':
      case 'trough':
        return this.device.anchor(name);
      case 'card':
        return this.card.group.getWorldPosition(new THREE.Vector3());
      case 'sheet':
        return W(FORGE.sheet.clone());
      case 'rip':
        return W(FORGE.rip.clone());
      case 'hearth':
        return W(FORGE.hearth.clone());
      case 'head':
        return this.smith.world('head', 22, 168);
      case 'handF':
        return this.smith.world('handF', 36, 111.5);
      case 'handB':
        return this.smith.world('handB', 29, 106);
      case 'title':
        return W(FORGE.title.clone());
      case 'question':
        return this.question.getWorldPosition(new THREE.Vector3());
      case 'bench':
        return W(FORGE.bench.clone());
    }
  }
  /** the lattice halo of the blueprint and the rip (call from hud) */
  glow(cin: Cinema, amount = 1) {
    if (this.rip.group.visible) this.rip.lines.drawGlow(cin, amount);
    if (this.blueprint.group.visible) this.blueprint.lines.drawGlow(cin, amount * 0.6);
  }
}
