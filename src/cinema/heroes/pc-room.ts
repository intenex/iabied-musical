import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted, type FitOptions } from '../kit/fit.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { PC } from '../songs/pc/palette.ts';
import { SHARED, PC_ROOM } from '../songs/pc/copy.ts';

/**
 * THE CONTROL ROOM (No. 14 "Prompt Critical", builder A; docs/storyboard-14.md ›
 * The look). The whole film's set: the control room of a 1980s power reactor
 * built as a real physical set. A long benchboard of grey-green enamelled steel
 * (a vertical instrument face over a sloped desk), black Bakelite caps with
 * engraved white labels, analog needles behind glass, chrome bezels, amber and
 * red lamps, a fascia of engraved section plates with `UNIT 4` in the middle,
 * fluorescent tubes in two rows down the hall (each can strike and flicker on).
 *
 *   import { PcRoom, ROOM, flickerOn, type RoomState } from '../../../heroes/pc-room.ts';
 *   const room = await PcRoom.create(ctx.cin);    // in setup(); ~0.3 s
 *   ctx.group.add(room.group);                    // leave room.group at the origin: anchors are room = world
 *   update(ctx, sub) → room.update(sub.t, state)  // EVERY sub-frame; the pose is a pure function of `state`
 *   const f = room.framing('crt');                // named framings: { pos, target, fov } fitted to the aspect
 *   ctx.cin.shot(f.pos, f.target, { fov: f.fov });
 *   room.anchor('estopCap') → THREE.Vector3       // fixed world points for look-at, hands and macros
 *
 * World: metres, y up, floor y = 0. The benchboard's instrument face is the plane z = 0 (facing +z, toward
 * the operators); the sloped desk runs from (y 1.12, z 0) down to (y 0.86, z 0.55). The board spans
 * x ∈ [−6.3, 6.3] in 0.9 m sections. Left to right: strip-chart (−4.05) · rod board (−2.7) · CRT (−1.35) ·
 * THE GAUGE slot (−0.45) · AI MIND gauge slot (+0.45) · REACTOR curse panel (+1.35) · the AI twin's rest
 * (+2.25, it slides in on a rail from the right) · specimen window (+3.15). On the desk: rod levers under
 * the rod board, the clipboard under the CRT, EMERGENCY STOP centre (x 0), OFF under the curse panel.
 * The hall: ceiling y 3.3, fluorescent fixtures in two rows (z 0.9 and 2.6) at x = −7.2 … 7.2 every 1.6.
 *
 * RoomState (every field optional; omitted = the default; pass it every sub-frame):
 *   lights      0..1   the fluorescent master (default 1)
 *   tubes       per-tube 0..1 (× lights): a number, an array indexed like ROOM.tubes, or (i, tube) => v.
 *                      flickerOn(t, tStart, seed) gives a real fluorescent strike (blinks, then on).
 *   emergency   0..1   bulkhead emergency lamps (dim amber-red) for the dark room after the drop (default 0)
 *   alarm       0..1+  the red alarm beacons and a red wash (you pulse it; > 1 overdrives) (default 0)
 *   needles     per-meter 0..1 of scale for every generic meter on the board (default: each at its own idle
 *                      reading with a tremble); number | array | (i) => v. 0 = every needle on zero.
 *   lamps       per-lamp 0..1+ for every generic indicator lamp (default: an idle pattern); 0 = all dark.
 *   reactor     { lamps: per-lamp (4: SPEED, NARROW MARGINS, FEEDS ITSELF, COMPLICATIONS) 0..1+ (> 1 overdrive),
 *                 extra: 0..1 (the tile SHARED.curses.reactorExtra lit), extraPhrases: 0..3 (its phrases one by one:
 *                 phrase k lit by clamp01(extraPhrases − k)), power: 0..1 (panel pilot, default 1) }
 *   ai          { slide: 0..1 (0 = off the rail to the right, out of the hall; 1 = in place beside REACTOR;
 *                 default 0), lamps: per-lamp 0..1+ (AI blue), worse: per-lamp 0..1 (the WORSE tile beside each
 *                 lamp lit red), extra: 0..1 (the tile SHARED.curses.aiExtra), extraPhrases: 0..3 (as above), power: 0..1 (back-light and pilot
 *                 warming up in AI blue; default 0), stamp: 0..1 (the red WORSE stamp on its name plate) }
 *   rods        { out: per-rod 0..1 (0 = fully IN, 1 = fully OUT; default all IN), counter?: number (the RODS IN
 *                 counter; fractional values roll the wheels; default = rods with out < 0.5), rule?: 0..1
 *                 (the plate SHARED.night.rule shown; default 0), ruleGlow?: 0..1 (the plate lit red) }
 *   levers      per-lever 0..1 (the 8 rod levers on the desk: 0 = rest, 1 = pulled toward the operator)
 *   estop       { guard: 0..1 (the clear guard flipped up), press: 0..1 (the red cap pushed in), lit: 0..1 }
 *   off         0..1   the single OFF switch thrown (0 = up/on, 1 = down/OFF)
 *   crt         { power: 0..1 (default 1), gain: HDR gain (default 1.6) }
 *   chart       { pens: number[] (each pen's x across the paper 0..1; 2 pens), scroll: metres of paper fed
 *                 (moves the printed grid if you draw it with drawChartPaper) , light: 0..1 }
 *   specimen    0..1   the specimen window's steel shutter raised (default 0)
 *   gaugeLight  0..1   the lamp over the gauge slots (default 1)
 *
 * Pieces you draw on (each holds a canvas; draw in prepare(), then call .refresh()):
 *   room.crt.canvas (1024×768)      the phosphor CRT: draw in colour on black (CRT_INK from pc-sparks.ts);
 *                                   the screen adds scanlines, curvature, glass and bloom.
 *   room.clipboard.canvas (1024×1448)  the clipboard's sheet (paper; drawClipboardPaper(c) for a blank log sheet)
 *   room.chart.canvas (768×1024)    the strip-chart paper visible in the recorder window (paper moves DOWN;
 *                                   the pens write on the row at ROOM.chart.penRow of the canvas height);
 *                                   drawChartPaper(c, w, h, scroll) prints the grid first.
 *   piece.draw((c, w, h) => …)      shorthand: clears, calls you, refreshes. piece.setCanvas(cv) swaps in yours.
 *
 * Slots (THREE.Groups you add your own hero to; the room is in METRES, so a centimetre hero goes in with
 * hero.group.scale.setScalar(0.01)):
 *   room.slots.gauge     THE GAUGE (builder B): origin = the instrument's BACK centre on the face plane (z = 0,
 *                        the face), +y up, +z out of the board toward the operators. A clear mounting plate
 *                        ROOM.slot (0.62 w × 0.86 h) at x −0.45, centre height ROOM.faceCY (1.78 m).
 *                          room.slots.gauge.add(g.group); g.group.scale.setScalar(0.01);
 *   room.slots.gaugeAI   the AI MIND twin beside it (x +0.45, same plate); 0.9 m between the two centres
 *   room.slots.specimen  behind the specimen window's glass (0.6 × 0.6, 0.4 deep; origin at the cavity's
 *                        centre): the grown organism (v3). Raise the shutter with state.specimen.
 *   room.slots.timer     builder D's split timer (0.92 × 0.5 m panel): origin on the face plane at the plate's centre
 *                        (x +4.05, y 1.78), a clear plate ROOM.timerSlot (0.96 × 0.56). Anchor and framing 'timer'.
 *   World transforms: room.slots.gauge.getWorldPosition/getWorldQuaternion (identity rotation; room at origin).
 *
 * Anchors (room.anchor(name); room = world): header, unit4, board, chart, chartPen0, chartPen1, rods,
 *   rodsCounter, rodsRule, rod{i}, crt, gauge, gaugeAI, curses (REACTOR centre), cursesAI (the AI twin at rest),
 *   cursesBoth, curseLamp{0..3}, aiLamp{0..3}, aiWorse{0..3}, reactorExtra, aiExtra, aiPlate, reactorPlate,
 *   specimen, timer, desk, estop, estopCap, estopGuardEdge, estopHinge, off, offTip, offAxis, lever{0..7},
 *   leverTip{0..7}, levers, clipboard, clipboardClip, needle{i}, lamp{i}, hallEnd, tube{i}.
 *   Moving parts (ai slide, estop guard, off lever, levers) give their anchors for the state you last passed
 *   to update(); pass the same state first if you need them before the frame.
 * Framings (room.framing(name, aspect = the camera's)): hall (down the hall from the right end), wide (the
 *   whole board), board, header, unit4, chart, rods, rodsCounter, crt, gauge, gaugeAI, gauges, curses,
 *   cursesAI, cursesBoth, curseLamp{0..3}, aiLamp{0..3}, specimen, timer, desk, estop, off, levers, clipboard.
 *   Each returns { pos, target, fov } fitted so the piece fills the frame in 16:9 and 9:16.
 *
 * Words: SHARED.room, SHARED.curses, SHARED.night (director's), PC_ROOM (builder A's block: panel plates,
 * meter legends). Owner: builder A. Stable API; it only grows.
 */

// ---------------------------------------------------------------- light levels (tweak here)
const LIGHT = {
  /** each RectAreaLight at full tubes */
  area: 1.4,
  /** hemisphere fill at full tubes */
  hemi: 0.12,
  /** environment reflection (× each material's own envMapIntensity) at full tubes */
  env: 0.55,
};

// ---------------------------------------------------------------- dimensions (m)
const SEC = 0.9;
export const ROOM = {
  floorY: 0,
  ceilY: 3.3,
  /** the benchboard */
  board: { x0: -6.3, x1: 6.3, faceY0: 1.12, faceY1: 2.42, fasciaY1: 2.8, deskFrontZ: 0.55, deskFrontY: 0.86, depth: 0.5 },
  sec: SEC,
  /** section centres (x) */
  at: { chart: -4.05, rods: -2.7, crt: -1.35, gauge: -0.45, gaugeAI: 0.45, curses: 1.35, cursesAI: 2.25, specimen: 3.15, timer: 4.05 },
  /** builder D's split-timer panel (0.92 × 0.5 m) mounts on this plate */
  timerSlot: { w: 0.96, h: 0.56 },
  /** where the AI twin waits when slide = 0 */
  aiOffX: 7.6,
  /** the face's vertical centre */
  faceCY: 1.78,
  /** the gauge mounting plates (clear area; THE GAUGE is 0.32 × 0.54 × 0.10 m at scale 0.01) */
  slot: { w: 0.62, h: 0.86 },
  specimenSlot: { w: 0.6, h: 0.6, depth: 0.4 },
  crt: { w: 0.62, h: 0.465 },
  chart: { w: 0.42, h: 0.56, penRow: 0.32 },
  rodBoard: { r: 0.5, rings: 7 },
  tubes: (() => {
    const out: { x: number; z: number; row: number; col: number }[] = [];
    for (let row = 0; row < 2; row++) for (let col = 0; col < 10; col++) out.push({ x: -7.2 + col * 1.6, z: row ? 2.6 : 0.9, row, col });
    return out;
  })(),
};

export type PerIndex = number | readonly number[] | ((i: number) => number);
const per = (v: PerIndex | undefined, i: number, def: number) =>
  v === undefined ? def : typeof v === 'number' ? v : typeof v === 'function' ? v(i) : (v[i] ?? def);

export interface RoomState {
  lights?: number;
  tubes?: number | readonly number[] | ((i: number, tube: (typeof ROOM.tubes)[number]) => number);
  emergency?: number;
  alarm?: number;
  needles?: PerIndex;
  lamps?: PerIndex;
  reactor?: { lamps?: PerIndex; extra?: number; extraPhrases?: number; power?: number };
  ai?: { slide?: number; lamps?: PerIndex; worse?: PerIndex; extra?: number; extraPhrases?: number; power?: number; stamp?: number };
  rods?: { out?: PerIndex; counter?: number; rule?: number; ruleGlow?: number };
  levers?: PerIndex;
  estop?: { guard?: number; press?: number; lit?: number };
  off?: number;
  crt?: { power?: number; gain?: number };
  chart?: { pens?: number[]; scroll?: number; light?: number };
  specimen?: number;
  gaugeLight?: number;
}

export interface Framing {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

// ---------------------------------------------------------------- helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
function h2(a: number, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * A fluorescent tube striking: dark until tStart, then a few uneven blinks (the starter trying), a dim
 * flutter, then full on. Deterministic in t; seed varies the pattern per tube.
 */
export function flickerOn(t: number, tStart: number, seed = 0) {
  const u = t - tStart;
  if (u < 0) return 0;
  if (u > 1.1) return 1;
  const blinks = [0, 0.09, 0.22, 0.31, 0.52, 0.6].map((b, k) => b * (0.8 + 0.4 * h2(seed, k, 5)));
  for (let k = 0; k < blinks.length; k += 2) {
    if (u >= blinks[k] && u < blinks[k] + 0.04 + 0.03 * h2(seed, k, 6)) return 0.85;
  }
  if (u > 0.7) return 0.55 + 0.45 * smooth((u - 0.7) / 0.4) + 0.06 * Math.sin(u * 377);
  return 0.04;
}

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d')!];
}
export function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
export function roomFontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['700 80px "Big Shoulders Display"', '900 80px "Big Shoulders Display"', '600 40px "Inter Tight"', '500 40px "Martian Mono"', '400 40px "Martian Mono"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return fontsP;
}

/** an engraved label plate: white core lettering cut through black phenolic (or red, for warnings) */
function plateCanvas(text: string, wPx: number, hPx: number, o: { id: string; bg?: string; fg?: string; maxLines?: number; screws?: boolean; weight?: number } ) {
  const [cv, c] = mkCanvas(wPx, hPx);
  const bg = o.bg ?? '#141210';
  c.fillStyle = bg;
  c.fillRect(0, 0, wPx, hPx);
  // a bevelled edge and faint machining
  c.strokeStyle = 'rgba(255,255,255,0.10)';
  c.lineWidth = Math.max(2, hPx * 0.04);
  c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, wPx - c.lineWidth, hPx - c.lineWidth);
  for (let k = 0; k < 60; k++) {
    c.fillStyle = `rgba(255,255,255,${0.012 + 0.02 * h2(k, wPx, 3)})`;
    c.fillRect(0, h2(k, hPx, 4) * hPx, wPx, 1);
  }
  const padX = o.screws ? hPx * 0.75 : hPx * 0.18;
  const fo: FitOptions = {
    id: o.id,
    family: 'Big Shoulders Display',
    weight: o.weight ?? 700,
    maxSize: hPx * 0.62,
    minSize: Math.max(10, hPx * 0.14),
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: o.maxLines ?? 2,
    tracking: 0.06,
    lineHeight: 1.0,
  };
  const r = fitText(c, text, { x: padX, y: hPx * 0.08, w: wPx - padX * 2, h: hPx * 0.84 }, fo);
  // the engraving: a dark cut shadow under the white core
  c.fillStyle = 'rgba(0,0,0,0.85)';
  c.save();
  c.translate(0, Math.max(1, r.size * 0.04));
  drawFitted(c, r);
  c.restore();
  c.fillStyle = o.fg ?? PC.label;
  drawFitted(c, r);
  if (o.screws) {
    for (const sx of [hPx * 0.35, wPx - hPx * 0.35]) {
      const g = c.createRadialGradient(sx - 2, hPx / 2 - 2, 1, sx, hPx / 2, hPx * 0.13);
      g.addColorStop(0, '#d8dadc');
      g.addColorStop(1, '#55585a');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, hPx / 2, hPx * 0.13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2a2a2a';
      c.lineWidth = Math.max(1.5, hPx * 0.025);
      c.beginPath();
      const a = h2(sx | 0, 9) * Math.PI;
      c.moveTo(sx - Math.cos(a) * hPx * 0.1, hPx / 2 - Math.sin(a) * hPx * 0.1);
      c.lineTo(sx + Math.cos(a) * hPx * 0.1, hPx / 2 + Math.sin(a) * hPx * 0.1);
      c.stroke();
    }
  }
  return cv;
}

/** an annunciator tile: frosted glass with engraved letters, lit from behind */
function tileCanvas(text: string, wPx: number, hPx: number, id: string) {
  const [cv, c] = mkCanvas(wPx, hPx);
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, wPx, hPx);
  const r = fitText(c, text, { x: wPx * 0.06, y: hPx * 0.1, w: wPx * 0.88, h: hPx * 0.8 }, {
    id,
    family: 'Big Shoulders Display',
    weight: 800,
    maxSize: hPx * 0.6,
    minSize: Math.max(9, hPx * 0.12),
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: 3,
    tracking: 0.05,
    lineHeight: 1.0,
  });
  c.fillStyle = '#1a1a1a';
  drawFitted(c, r);
  return cv;
}

/** the enamel's surface: subtle mottling + orange peel (map) */
let enamelTexP: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function enamelTex() {
  if (enamelTexP) return enamelTexP;
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const [rv, r] = mkCanvas(N, N);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, N, N);
  r.fillStyle = '#7a7a7a';
  r.fillRect(0, 0, N, N);
  for (let k = 0; k < 2600; k++) {
    const x = h2(k, 1) * N, y = h2(k, 2) * N, s = 2 + 18 * h2(k, 3) ** 3;
    const v = h2(k, 4);
    c.fillStyle = `rgba(${v > 0.5 ? '255,255,250' : '40,48,44'},${0.02 + 0.03 * h2(k, 5)})`;
    c.beginPath();
    c.arc(x, y, s, 0, Math.PI * 2);
    c.fill();
    r.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + 0.05 * h2(k, 6)})`;
    r.beginPath();
    r.arc(x, y, s * 0.6, 0, Math.PI * 2);
    r.fill();
  }
  enamelTexP = { map: mkTexture(cv, true, true), rough: mkTexture(rv, false, true) };
  return enamelTexP;
}

// ---------------------------------------------------------------- paper helpers (exported for callers)
/** the strip-chart's printed grid on its paper, scrolled by `scroll` metres of paper fed (paper moves down) */
export function drawChartPaper(c: CanvasRenderingContext2D, w: number, h: number, scroll = 0) {
  c.fillStyle = '#EEE9D8';
  c.fillRect(0, 0, w, h);
  const pxPerM = h / ROOM.chart.h;
  const off = ((scroll * pxPerM) % (h / 10) + h / 10) % (h / 10);
  c.strokeStyle = 'rgba(200,70,60,0.35)';
  c.lineWidth = 1;
  for (let k = -1; k <= 50; k++) {
    const y = k * (h / 50) + (off % (h / 50));
    c.globalAlpha = k % 5 === 0 ? 0.9 : 0.4;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let k = 0; k <= 20; k++) {
    const x = (k / 20) * w;
    c.globalAlpha = k % 5 === 0 ? 0.9 : 0.4;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** a blank operator's log sheet for the clipboard (ruled, a printed header band) */
export function drawClipboardPaper(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#EDE6D2';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(70,90,120,0.28)';
  c.lineWidth = 2;
  for (let y = h * 0.16; y < h * 0.95; y += h * 0.034) {
    c.beginPath();
    c.moveTo(w * 0.06, y);
    c.lineTo(w * 0.94, y);
    c.stroke();
  }
  c.strokeStyle = 'rgba(180,50,40,0.35)';
  c.beginPath();
  c.moveTo(w * 0.15, h * 0.12);
  c.lineTo(w * 0.15, h * 0.96);
  c.stroke();
}

// ---------------------------------------------------------------- canvas pieces
export class CanvasPiece {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  constructor(w: number, h: number, srgb = true) {
    [this.canvas, this.ctx] = mkCanvas(w, h);
    this.texture = mkTexture(this.canvas, srgb);
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
  }
  refresh() {
    this.texture.needsUpdate = true;
  }
  draw(fn: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    const c = this.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    fn(c, this.canvas.width, this.canvas.height);
    c.restore();
    this.refresh();
  }
  setCanvas(cv: HTMLCanvasElement) {
    this.canvas = cv;
    this.ctx = cv.getContext('2d')!;
    this.texture.image = cv;
    this.texture.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the CRT shader
const CRT_FRAG = /* glsl */ `
  uniform sampler2D tMap; uniform float uPower, uGain, uTime;
  varying vec2 vUv;
  void main(){
    // barrel curvature of the tube face
    vec2 q = vUv * 2.0 - 1.0;
    q *= 1.0 + 0.045 * dot(q, q);
    vec2 uv = q * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 c = texture2D(tMap, uv).rgb;
    // phosphor bleed: a soft halo from neighbours
    vec2 px = vec2(1.0 / 1024.0, 1.0 / 768.0);
    vec3 halo = (texture2D(tMap, uv + px * vec2(3.0, 0.0)).rgb + texture2D(tMap, uv - px * vec2(3.0, 0.0)).rgb
               + texture2D(tMap, uv + px * vec2(0.0, 3.0)).rgb + texture2D(tMap, uv - px * vec2(0.0, 3.0)).rgb) * 0.25;
    c = max(c, halo * 0.55);
    c = pow(c, vec3(2.2));
    // scanlines (the raster) and a faint aperture grille
    float scan = 0.72 + 0.28 * pow(abs(sin(uv.y * 768.0 * 3.14159 * 0.5)), 1.4);
    float grille = 0.9 + 0.1 * sin(uv.x * 1024.0 * 3.14159);
    // the tube's own faint glow (an unlit phosphor is not black) and edge falloff
    float vig = smoothstep(1.25, 0.55, length(q));
    vec3 base = vec3(0.004, 0.012, 0.008);
    vec3 col = (base + c * scan * grille * uGain) * vig * uPower;
    gl_FragColor = vec4(col, 1.0);
  }`;
const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---------------------------------------------------------------- the room
interface Meter {
  needle: THREE.Object3D;
  idle: number;
  seed: number;
  pos: THREE.Vector3;
}
interface Lamp {
  mat: THREE.MeshStandardMaterial;
  color: THREE.Color;
  idle: number;
  pos: THREE.Vector3;
}
interface CursePanel {
  root: THREE.Group;
  lamps: Lamp[];
  worse: THREE.MeshStandardMaterial[];
  extra: THREE.MeshStandardMaterial[];
  pilot: THREE.MeshStandardMaterial;
  back: THREE.MeshStandardMaterial;
  stamp?: THREE.Mesh;
  lampLocal: THREE.Vector3[];
  worseLocal: THREE.Vector3[];
  extraLocal: THREE.Vector3;
  plateLocal: THREE.Vector3;
}

export class PcRoom {
  readonly group = new THREE.Group();
  readonly slots = { gauge: new THREE.Group(), gaugeAI: new THREE.Group(), specimen: new THREE.Group(), timer: new THREE.Group() };
  readonly crt = new CanvasPiece(1024, 768, true);
  readonly clipboard = new CanvasPiece(1024, 1448, true);
  readonly chart = new CanvasPiece(768, 1024, true);

  private mats!: Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
  private meters: Meter[] = [];
  private lamps: Lamp[] = [];
  private reactorPanel!: CursePanel;
  private aiPanel!: CursePanel;
  private tubeMats: THREE.MeshStandardMaterial[] = [];
  private areaLights: THREE.RectAreaLight[] = [];
  private hemi!: THREE.HemisphereLight;
  private alarmLights: THREE.PointLight[] = [];
  private alarmMats: THREE.MeshStandardMaterial[] = [];
  private emergencyLights: THREE.PointLight[] = [];
  private emergencyMats: THREE.MeshStandardMaterial[] = [];
  private gaugeLamp!: THREE.SpotLight;
  private crtMat!: THREE.ShaderMaterial;
  private rodNeedles!: THREE.InstancedMesh;
  private rodLamps!: THREE.InstancedMesh;
  private rodPos: THREE.Vector2[] = [];
  private counter = new CanvasPiece(256, 128, true);
  private counterShown = NaN;
  private rulePlate!: THREE.Mesh;
  private ruleMat!: THREE.MeshStandardMaterial;
  private levers: { pivot: THREE.Group; tip: THREE.Vector3 }[] = [];
  private estopGuard!: THREE.Group;
  private estopCap!: THREE.Group;
  private estopMat!: THREE.MeshStandardMaterial;
  private offLever!: THREE.Group;
  private pens: THREE.Group[] = [];
  private chartLamp!: THREE.MeshStandardMaterial;
  private shutter!: THREE.Mesh;
  private anchors = new Map<string, THREE.Vector3>();
  private last: RoomState = {};

  static async create(cin: Cinema) {
    await roomFontsReady();
    RectAreaLightUniformsLib.init();
    const r = new PcRoom();
    r.build(cin);
    r.takeEnv(cin);
    r.update(0, {});
    return r;
  }

  /** take control of the environment light (docs/07-cinema.md): every room material gets cin.envMap explicitly,
   *  and its reflection scales with the hall's light in update(), so a dark room is truly dark */
  private envMats: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  private takeEnv(cin: Cinema) {
    const seen = new Set<THREE.Material>();
    this.group.traverse((o) => {
      const mm = (o as THREE.Mesh).material;
      if (!mm) return;
      for (const m of Array.isArray(mm) ? mm : [mm]) {
        if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial)) continue;
        seen.add(m);
        m.envMap = cin.envMap;
        this.envMats.push({ m, base: m.envMapIntensity === 1 ? 0.4 : m.envMapIntensity });
      }
    });
  }

  // ------------------------------------------------------------ materials
  private buildMats() {
    const en = enamelTex();
    const enamel = new THREE.MeshPhysicalMaterial({
      color: PC.enamel,
      map: en.map,
      roughness: 0.42,
      roughnessMap: en.rough,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.6,
    });
    const enamelDark = enamel.clone();
    enamelDark.color = new THREE.Color(PC.enamelShadow);
    const bakelite = new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.7 });
    const chrome = new THREE.MeshStandardMaterial({ color: PC.chrome, roughness: 0.16, metalness: 1, envMapIntensity: 1.1 });
    const brass = new THREE.MeshStandardMaterial({ color: PC.brass, roughness: 0.3, metalness: 1, envMapIntensity: 1 });
    const black = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.6, envMapIntensity: 0.3 });
    const wall = new THREE.MeshStandardMaterial({ color: '#B9C2BB', roughness: 0.85, envMapIntensity: 0.3 });
    const ceiling = new THREE.MeshStandardMaterial({ color: '#D6D8D2', roughness: 0.9, envMapIntensity: 0.2 });
    const floor = new THREE.MeshPhysicalMaterial({ color: '#6E6A5E', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.5 });
    const face = new THREE.MeshStandardMaterial({ color: '#F1EEE4', roughness: 0.55, envMapIntensity: 0.4 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.04,
      metalness: 0,
      transmission: 0,
      transparent: true,
      opacity: 0.05,
      envMapIntensity: 1.2,
      depthWrite: false,
    });
    const needle = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 });
    const red = new THREE.MeshPhysicalMaterial({ color: PC.red, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    this.mats = { enamel, enamelDark, bakelite, chrome, brass, black, wall, ceiling, floor, face, glass, needle, red };
  }

  private addMesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  private plateMesh(text: string, w: number, h: number, id: string, o: { bg?: string; fg?: string; screws?: boolean; maxLines?: number } = {}) {
    const ppm = 900;
    const cv = plateCanvas(text, w * ppm, h * ppm, { id, ...o });
    const mat = new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.6 });
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.004, 2, 0.0015), [mat, mat, mat, mat, mat, mat].map((x, k) => (k === 4 ? mat : this.mats.bakelite)));
    return m;
  }

  // ------------------------------------------------------------ build
  private build(cin: Cinema) {
    this.buildMats();
    const G = this.group;
    const M = this.mats;
    const B = ROOM.board;

    // ---- the hall: floor, back wall, ceiling, end walls
    const hallW = 17, hallD = 9;
    const floor = this.addMesh(new THREE.PlaneGeometry(hallW, hallD), M.floor, G, 0, 0, hallD / 2 - 1.2);
    floor.rotation.x = -Math.PI / 2;
    const back = this.addMesh(new THREE.PlaneGeometry(hallW, ROOM.ceilY), M.wall, G, 0, ROOM.ceilY / 2, -B.depth - 0.1);
    void back;
    const ceil = this.addMesh(new THREE.PlaneGeometry(hallW, hallD), M.ceiling, G, 0, ROOM.ceilY, hallD / 2 - 1.2);
    ceil.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) {
      const end = this.addMesh(new THREE.PlaneGeometry(hallD, ROOM.ceilY), M.wall, G, sx * hallW / 2, ROOM.ceilY / 2, hallD / 2 - 1.2);
      end.rotation.y = -sx * Math.PI / 2;
    }

    // ---- the benchboard: vertical face, sloped desk, kick plate, fascia
    const len = B.x1 - B.x0;
    const faceH = B.faceY1 - B.faceY0;
    const faceBox = this.addMesh(new THREE.BoxGeometry(len, faceH, B.depth), M.enamel, G, 0, B.faceY0 + faceH / 2, -B.depth / 2);
    void faceBox;
    const deskDz = B.deskFrontZ, deskDy = B.faceY0 - B.deskFrontY;
    const deskLen = Math.hypot(deskDz, deskDy);
    const desk = this.addMesh(new THREE.BoxGeometry(len, 0.03, deskLen + 0.02), M.enamel, G, 0, (B.faceY0 + B.deskFrontY) / 2 - 0.015, deskDz / 2);
    desk.rotation.x = Math.atan2(deskDy, deskDz);
    const kick = this.addMesh(new THREE.BoxGeometry(len, B.deskFrontY, B.depth + deskDz), M.enamelDark, G, 0, B.deskFrontY / 2 - 0.01, (deskDz - B.depth) / 2 - 0.03);
    void kick;
    // a chrome trim along the desk's front edge and the face/desk joint
    for (const [y, z] of [[B.deskFrontY, deskDz], [B.faceY0, 0.005]] as const) {
      const trim = this.addMesh(new THREE.CylinderGeometry(0.008, 0.008, len, 10), M.chrome, G, 0, y, z);
      trim.rotation.z = Math.PI / 2;
    }
    // section seams (dark gaps between the 0.9 m cabinets)
    for (let x = B.x0; x <= B.x1 + 1e-6; x += SEC) {
      this.addMesh(new THREE.BoxGeometry(0.006, faceH, 0.004), M.black, G, x, B.faceY0 + faceH / 2, 0.001);
    }
    // the fascia above the face, slightly proud
    const fasH = B.fasciaY1 - B.faceY1;
    this.addMesh(new THREE.BoxGeometry(len + 0.04, fasH, B.depth + 0.06), M.enamelDark, G, 0, B.faceY1 + fasH / 2, -B.depth / 2 + 0.03);
    // section plates on the fascia
    const secs = PC_ROOM.sections;
    for (let k = 0; k < secs.length; k++) {
      const x = B.x0 + SEC * (k + 0.5);
      if (Math.abs(x) < SEC) continue; // UNIT 4 lives in the middle
      const p = this.plateMesh(secs[k], 0.62, 0.075, `pc/room/section-${k}`, { screws: true });
      p.position.set(x, B.faceY1 + fasH * 0.5, 0.062);
      G.add(p);
    }
    const unit = this.plateMesh(SHARED.room.unit, 0.86, 0.24, 'pc/room/unit4', { screws: true });
    unit.position.set(0, B.faceY1 + fasH * 0.5, 0.064);
    G.add(unit);
    this.anchors.set('unit4', new THREE.Vector3(0, B.faceY1 + fasH * 0.5, 0.07));
    this.anchors.set('header', new THREE.Vector3(0, B.faceY1 + fasH * 0.5, 0.07));

    // ---- the fluorescent fixtures (emissive tubes) and their light
    const fixGeo = new THREE.BoxGeometry(1.3, 0.06, 0.24);
    const tubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.22, 12);
    for (let i = 0; i < ROOM.tubes.length; i++) {
      const tb = ROOM.tubes[i];
      this.addMesh(fixGeo, M.ceiling, G, tb.x, ROOM.ceilY - 0.03, tb.z);
      const mat = new THREE.MeshStandardMaterial({ color: '#202020', emissive: '#F2F7FF', emissiveIntensity: 0, roughness: 0.4 });
      this.tubeMats.push(mat);
      for (const dz of [-0.055, 0.055]) {
        const tube = this.addMesh(tubeGeo, mat, G, tb.x, ROOM.ceilY - 0.085, tb.z + dz);
        tube.rotation.z = Math.PI / 2;
      }
      this.anchors.set(`tube${i}`, new THREE.Vector3(tb.x, ROOM.ceilY - 0.09, tb.z));
    }
    // area lights: one per pair of columns (both rows), aimed down
    for (let k = 0; k < 5; k++) {
      const x = -7.2 + (k * 2 + 0.5) * 1.6;
      const L = new THREE.RectAreaLight('#EEF4FF', 0, 3.0, 2.6);
      L.position.set(x, ROOM.ceilY - 0.1, 1.75);
      L.lookAt(x, 0, 1.75);
      G.add(L);
      this.areaLights.push(L);
    }
    this.hemi = new THREE.HemisphereLight('#DDE6EE', '#2a2a26', 0.3);
    G.add(this.hemi);
    // alarm beacons on the fascia ends and emergency bulkheads
    for (const x of [-5.4, 5.4]) {
      const bm = new THREE.MeshStandardMaterial({ color: '#400', emissive: PC.red, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.9 });
      this.alarmMats.push(bm);
      this.addMesh(new THREE.SphereGeometry(0.07, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), bm, G, x, B.fasciaY1 + 0.0, 0.0);
      const L = new THREE.PointLight(PC.red, 0, 9, 1.6);
      L.position.set(x, B.fasciaY1 + 0.1, 0.4);
      G.add(L);
      this.alarmLights.push(L);
    }
    for (const x of [-7.5, 0, 7.5]) {
      const em = new THREE.MeshStandardMaterial({ color: '#332', emissive: '#FF9A50', emissiveIntensity: 0, roughness: 0.4 });
      this.emergencyMats.push(em);
      this.addMesh(new THREE.BoxGeometry(0.3, 0.12, 0.08), em, G, x, ROOM.ceilY - 0.3, x === 0 ? -B.depth - 0.06 : 2.0);
      const L = new THREE.PointLight('#FF9A50', 0, 8, 1.5);
      L.position.set(x, ROOM.ceilY - 0.45, x === 0 ? 0.6 : 2.0);
      G.add(L);
      this.emergencyLights.push(L);
    }

    // ---- generic meters and lamps on the filler sections
    this.buildFiller();

    // ---- the strip-chart recorder
    this.buildChart();
    // ---- the rod board
    this.buildRods();
    // ---- the CRT
    this.buildCrt();
    // ---- the gauge slots
    this.buildGaugeSlots();
    // ---- the curse panels and the rail
    this.buildCurses();
    // ---- the specimen window
    this.buildSpecimen();
    // ---- the desk: levers, clipboard, emergency stop, OFF
    this.buildDesk();

    this.anchors.set('board', new THREE.Vector3(0, ROOM.faceCY, 0));
    this.anchors.set('desk', this.deskPoint(0, 0.5, 0));
    this.anchors.set('hallEnd', new THREE.Vector3(7.6, 1.7, 2.6));
    void cin;
  }

  /** a point on the sloped desk: s = 0 at the top edge (joint with the face), 1 at the front edge */
  deskPoint(x: number, s: number, lift = 0) {
    const B = ROOM.board;
    const y = B.faceY0 + (B.deskFrontY - B.faceY0) * s;
    const z = B.deskFrontZ * s;
    const n = this.deskNormal();
    return new THREE.Vector3(x, y, z).addScaledVector(n, lift);
  }
  deskNormal() {
    const B = ROOM.board;
    return new THREE.Vector3(0, B.deskFrontZ, B.faceY0 - B.deskFrontY).normalize();
  }
  /** an Object3D placed on the desk at (x, s), its +y the desk's normal, +z toward the operator (down the slope) */
  private onDesk(x: number, s: number, lift = 0) {
    const g = new THREE.Group();
    g.position.copy(this.deskPoint(x, s, lift));
    const B = ROOM.board;
    g.rotation.x = Math.atan2(B.faceY0 - B.deskFrontY, B.deskFrontZ);
    this.group.add(g);
    return g;
  }

  private meter(parent: THREE.Object3D, x: number, y: number, w: number, legend: string, id: string, idle: number) {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    parent.add(g);
    // chrome bezel, a cream scale behind glass, a black needle with a counterweight
    this.addMesh(new RoundedBoxGeometry(w, w * 0.86, 0.03, 3, 0.006), M.bakelite, g, 0, 0, 0.012);
    const ppm = 1400;
    const [cv, c] = mkCanvas(w * ppm, w * 0.72 * ppm);
    const W = cv.width, H = cv.height;
    c.fillStyle = '#F1EEE4';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = W * 0.008;
    c.beginPath();
    c.arc(W / 2, H * 0.92, H * 0.7, Math.PI * 1.2, Math.PI * 1.8);
    c.stroke();
    for (let k = 0; k <= 20; k++) {
      const a = Math.PI * (1.2 + 0.6 * (k / 20));
      const r0 = H * 0.7, r1 = H * (k % 5 === 0 ? 0.6 : 0.65);
      c.lineWidth = W * (k % 5 === 0 ? 0.008 : 0.004);
      c.beginPath();
      c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.92 + Math.sin(a) * r0);
      c.lineTo(W / 2 + Math.cos(a) * r1, H * 0.92 + Math.sin(a) * r1);
      c.stroke();
    }
    // the red zone at the top of the scale
    c.strokeStyle = PC.red;
    c.lineWidth = W * 0.02;
    c.beginPath();
    c.arc(W / 2, H * 0.92, H * 0.73, Math.PI * 1.68, Math.PI * 1.8);
    c.stroke();
    c.fillStyle = '#1a1a1a';
    const r = fitText(c, legend, { x: W * 0.2, y: H * 0.5, w: W * 0.6, h: H * 0.22 }, { id, family: 'Big Shoulders Display', weight: 700, maxSize: H * 0.2, minSize: 8, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.06 });
    drawFitted(c, r);
    const faceMat = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.6, envMapIntensity: 0.3 });
    this.addMesh(new THREE.PlaneGeometry(w * 0.86, w * 0.62), faceMat, g, 0, 0.0, 0.0275);
    const needle = new THREE.Group();
    needle.position.set(0, -w * 0.26, 0.031);
    g.add(needle);
    this.addMesh(new THREE.BoxGeometry(0.0016, w * 0.44, 0.001), M.needle, needle, 0, w * 0.22, 0);
    this.addMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), M.needle, needle, 0, 0, 0).rotation.x = Math.PI / 2;
    this.addMesh(new THREE.PlaneGeometry(w * 0.86, w * 0.7), M.glass, g, 0, 0, 0.034);
    const wp = new THREE.Vector3();
    g.updateMatrixWorld(true);
    g.getWorldPosition(wp);
    this.meters.push({ needle, idle, seed: this.meters.length, pos: wp });
    this.anchors.set(`needle${this.meters.length - 1}`, wp.clone().add(new THREE.Vector3(0, 0, 0.03)));
  }

  private lamp(parent: THREE.Object3D, x: number, y: number, z: number, r: number, color: string, idle: number, list: Lamp[] = this.lamps) {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const bez = this.addMesh(new THREE.CylinderGeometry(r * 1.35, r * 1.45, r * 0.6, 24), M.chrome, g, 0, 0, r * 0.3);
    bez.rotation.x = Math.PI / 2;
    const col = new THREE.Color(color);
    const mat = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.25), emissive: col, emissiveIntensity: 0, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
    const lens = this.addMesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, g, 0, 0, r * 0.55);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(1, 0.55, 1);
    const wp = new THREE.Vector3();
    g.updateMatrixWorld(true);
    g.getWorldPosition(wp);
    const L: Lamp = { mat, color: col, idle, pos: wp.add(new THREE.Vector3(0, 0, r)) };
    list.push(L);
    return L;
  }

  private buildFiller() {
    const B = ROOM.board;
    const used = new Set([ROOM.at.chart, ROOM.at.rods - SEC / 2, ROOM.at.rods + SEC / 2, ROOM.at.crt, ROOM.at.gauge, ROOM.at.gaugeAI, ROOM.at.curses, ROOM.at.cursesAI, ROOM.at.specimen, ROOM.at.timer].map((v) => Math.round(v * 100)));
    const legends = PC_ROOM.meters;
    let li = 0;
    for (let x = B.x0 + SEC / 2; x < B.x1; x += SEC) {
      if (used.has(Math.round(x * 100))) {
        // under the special instruments, a row of small lamps along the face's foot
        for (let k = 0; k < 6; k++) this.lamp(this.group, x - 0.3 + k * 0.12, B.faceY0 + 0.07, 0, 0.012, k % 3 === 2 ? PC.red : PC.amber, h2(k, x * 100) > 0.7 ? 1 : 0);
        continue;
      }
      // a 3 × 2 grid of meters, a row of lamps above them, switches below
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const mx = x - 0.27 + col * 0.27;
          const my = B.faceY1 - 0.32 - row * 0.3;
          this.meter(this.group, mx, my, 0.2, legends[li++ % legends.length], `pc/room/meter-${li}`, 0.25 + 0.5 * h2(li, 31));
        }
      }
      for (let k = 0; k < 7; k++) this.lamp(this.group, x - 0.36 + k * 0.12, B.faceY1 - 0.1, 0, 0.014, k % 4 === 3 ? PC.red : PC.amber, h2(k, x * 100, 2) > 0.6 ? 1 : 0);
      // Bakelite switch caps on the desk below this section
      for (let k = 0; k < 5; k++) {
        const g = this.onDesk(x - 0.3 + k * 0.15, 0.45, 0);
        this.addMesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 16), this.mats.bakelite, g, 0, 0.015, 0);
        this.addMesh(new THREE.BoxGeometry(0.008, 0.012, 0.03), this.mats.bakelite, g, 0, 0.034, 0).rotation.y = h2(k, x * 10) * 1.5;
      }
    }
  }

  private buildChart() {
    const B = ROOM.board;
    const M = this.mats;
    const x = ROOM.at.chart, y = ROOM.faceCY, C = ROOM.chart;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    this.group.add(g);
    // the recorder's housing: a black bezel round a recessed window
    this.addMesh(new RoundedBoxGeometry(C.w + 0.12, C.h + 0.16, 0.06, 3, 0.01), M.bakelite, g, 0, 0, 0.0);
    const paperMat = new THREE.MeshStandardMaterial({ map: this.chart.texture, roughness: 0.85, envMapIntensity: 0.2, emissive: '#ffffff', emissiveMap: this.chart.texture, emissiveIntensity: 0 });
    this.chartLamp = paperMat;
    this.addMesh(new THREE.PlaneGeometry(C.w, C.h), paperMat, g, 0, 0, 0.012);
    // the pen rail and pens
    const railY = C.h / 2 - C.h * C.penRow;
    const rail = this.addMesh(new THREE.CylinderGeometry(0.004, 0.004, C.w, 10), M.chrome, g, 0, railY + 0.012, 0.03);
    rail.rotation.z = Math.PI / 2;
    for (let k = 0; k < 2; k++) {
      const pen = new THREE.Group();
      pen.position.set(0, railY, 0.02);
      g.add(pen);
      this.addMesh(new THREE.BoxGeometry(0.018, 0.03, 0.016), M.bakelite, pen, 0, 0.012, 0.008);
      this.addMesh(new THREE.ConeGeometry(0.004, 0.014, 10), k ? M.red : M.black, pen, 0, -0.004, 0.0).rotation.x = Math.PI;
      this.pens.push(pen);
    }
    this.addMesh(new THREE.PlaneGeometry(C.w + 0.02, C.h + 0.02), M.glass, g, 0, 0, 0.036);
    const plate = this.plateMesh(PC_ROOM.chartPlate, 0.3, 0.045, 'pc/room/chart-plate');
    plate.position.set(0, -C.h / 2 - 0.05, 0.033);
    g.add(plate);
    this.anchors.set('chart', new THREE.Vector3(x, y, 0.03));
    this.anchors.set('chartPen0', new THREE.Vector3(x, y + railY, 0.03));
    this.anchors.set('chartPen1', new THREE.Vector3(x, y + railY, 0.03));
    void B;
  }

  private buildRods() {
    const M = this.mats;
    const R = ROOM.rodBoard;
    const cx = ROOM.at.rods - 0.12, cy = ROOM.faceCY + 0.02;
    const g = new THREE.Group();
    g.position.set(cx, cy, 0);
    this.group.add(g);
    // the brass rim and a dark round field
    const rim = this.addMesh(new THREE.TorusGeometry(R.r + 0.03, 0.014, 12, 96), M.brass, g, 0, 0, 0.012);
    void rim;
    this.addMesh(new THREE.CircleGeometry(R.r + 0.02, 96), M.enamelDark, g, 0, 0, 0.004);
    // dial positions: a square grid clipped to the circle
    const step = (R.r * 2) / (R.rings * 2 + 1.2);
    for (let iy = -R.rings; iy <= R.rings; iy++) {
      for (let ix = -R.rings; ix <= R.rings; ix++) {
        const px = ix * step, py = iy * step;
        if (Math.hypot(px, py) > R.r - step * 0.45) continue;
        this.rodPos.push(new THREE.Vector2(px, py));
      }
    }
    const n = this.rodPos.length;
    const dialR = step * 0.4;
    const faceGeo = new THREE.CircleGeometry(dialR, 24);
    const faces = new THREE.InstancedMesh(faceGeo, M.face, n);
    const bezGeo = new THREE.TorusGeometry(dialR, dialR * 0.14, 8, 24);
    const bezels = new THREE.InstancedMesh(bezGeo, M.chrome, n);
    const needleGeo = new THREE.BoxGeometry(dialR * 0.16, dialR * 0.9, 0.001).translate(0, dialR * 0.4, 0);
    this.rodNeedles = new THREE.InstancedMesh(needleGeo, M.needle, n);
    const lampGeo = new THREE.CircleGeometry(dialR * 0.22, 12);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.rodLamps = new THREE.InstancedMesh(lampGeo, lampMat, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p = this.rodPos[i];
      m.makeTranslation(p.x, p.y, 0.014);
      faces.setMatrixAt(i, m);
      m.makeTranslation(p.x, p.y, 0.016);
      bezels.setMatrixAt(i, m);
      m.makeTranslation(p.x, p.y, 0.017);
      this.rodNeedles.setMatrixAt(i, m);
      m.makeTranslation(p.x + dialR * 0.55, p.y - dialR * 0.55, 0.0145);
      this.rodLamps.setMatrixAt(i, m);
      this.rodLamps.setColorAt(i, new THREE.Color(0, 0, 0));
      this.anchors.set(`rod${i}`, new THREE.Vector3(cx + p.x, cy + p.y, 0.02));
    }
    g.add(faces, bezels, this.rodNeedles, this.rodLamps);
    this.addMesh(new THREE.CircleGeometry(R.r + 0.02, 96), M.glass, g, 0, 0, 0.03);
    // the RODS IN counter and the rule plate to the right of the circle
    const kx = R.r + 0.17;
    const label = this.plateMesh(SHARED.night.rodsIn, 0.2, 0.045, 'pc/room/rods-in');
    label.position.set(kx, 0.16, 0.012);
    g.add(label);
    this.addMesh(new RoundedBoxGeometry(0.22, 0.13, 0.04, 3, 0.008), M.bakelite, g, kx, 0.06, 0.0);
    const cMat = new THREE.MeshStandardMaterial({ map: this.counter.texture, emissive: '#ffffff', emissiveMap: this.counter.texture, emissiveIntensity: 0.25, roughness: 0.5 });
    this.addMesh(new THREE.PlaneGeometry(0.18, 0.09), cMat, g, kx, 0.06, 0.021);
    this.addMesh(new THREE.PlaneGeometry(0.19, 0.1), M.glass, g, kx, 0.06, 0.024);
    const rc = plateCanvas(SHARED.night.rule, 0.22 * 900, 0.1 * 900, { id: 'pc/room/rule', bg: '#5a120e', maxLines: 2 });
    this.ruleMat = new THREE.MeshStandardMaterial({ map: mkTexture(rc), emissive: '#ffffff', emissiveMap: mkTexture(rc), emissiveIntensity: 0, roughness: 0.4 });
    this.rulePlate = this.addMesh(new THREE.PlaneGeometry(0.22, 0.1), this.ruleMat, g, kx, -0.08, 0.012);
    this.rulePlate.visible = false;
    const plate = this.plateMesh(PC_ROOM.rodsPlate, 0.42, 0.05, 'pc/room/rods-plate');
    plate.position.set(0, -R.r - 0.065, 0.012);
    g.add(plate);
    this.anchors.set('rods', new THREE.Vector3(cx, cy, 0.03));
    this.anchors.set('rodsCounter', new THREE.Vector3(cx + kx, cy + 0.06, 0.03));
    this.anchors.set('rodsRule', new THREE.Vector3(cx + kx, cy - 0.08, 0.02));
  }

  private drawCounter(v: number) {
    if (v === this.counterShown) return;
    this.counterShown = v;
    this.counter.draw((c, w, h) => {
      c.fillStyle = '#0c0c0d';
      c.fillRect(0, 0, w, h);
      const digits = 3;
      const dw = w / digits;
      for (let d = 0; d < digits; d++) {
        const place = Math.pow(10, digits - 1 - d);
        // fractional rolling: the wheel's value at this place
        const wheel = (v / place) % 10;
        const lower = v % place;
        const frac = place === 1 ? wheel - Math.floor(wheel) : lower > place - 1 ? lower - (place - 1) : 0;
        const base = Math.floor(wheel);
        c.save();
        c.beginPath();
        c.rect(d * dw + 4, 6, dw - 8, h - 12);
        c.clip();
        c.fillStyle = '#18181a';
        c.fillRect(d * dw + 4, 6, dw - 8, h - 12);
        c.fillStyle = '#F4F1E8';
        c.font = `700 ${Math.round(h * 0.78)}px "Big Shoulders Display"`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        for (let k = -1; k <= 1; k++) {
          const num = (((base + k) % 10) + 10) % 10;
          const hide = v < place && d < digits - 1 && num === 0 && k === 0 && frac === 0;
          if (hide) continue;
          c.fillText(String(num), d * dw + dw / 2, h / 2 + (frac - k) * h * 0.8 * -1 * -1 - frac * h * 0.8 * 0 );
        }
        c.restore();
      }
    });
  }

  private buildCrt() {
    const M = this.mats;
    const x = ROOM.at.crt, y = ROOM.faceCY + 0.08, C = ROOM.crt;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    this.group.add(g);
    this.addMesh(new RoundedBoxGeometry(C.w + 0.12, C.h + 0.12, 0.08, 4, 0.03), M.bakelite, g, 0, 0, 0.0);
    this.crtMat = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: this.crt.texture }, uPower: { value: 1 }, uGain: { value: 1.6 }, uTime: { value: 0 } },
      vertexShader: QUAD_VERT,
      fragmentShader: CRT_FRAG,
    });
    // a slightly domed tube face
    const geo = new THREE.PlaneGeometry(C.w, C.h, 24, 18);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / (C.w / 2), v = pos.getY(i) / (C.h / 2);
      pos.setZ(i, 0.018 * (1 - 0.5 * (u * u + v * v)));
    }
    geo.computeVertexNormals();
    this.addMesh(geo, this.crtMat, g, 0, 0, 0.03);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.025, envMapIntensity: 0.5, depthWrite: false });
    const gg = geo.clone();
    this.addMesh(gg, glass, g, 0, 0, 0.034);
    const plate = this.plateMesh(PC_ROOM.crtPlate, 0.34, 0.045, 'pc/room/crt-plate');
    plate.position.set(0, -C.h / 2 - 0.1, 0.012);
    g.add(plate);
    this.anchors.set('crt', new THREE.Vector3(x, y, 0.05));
  }

  private buildGaugeSlots() {
    const M = this.mats;
    const S = ROOM.slot;
    for (const [key, x] of [['gauge', ROOM.at.gauge], ['gaugeAI', ROOM.at.gaugeAI]] as const) {
      const y = ROOM.faceCY;
      // a mounting plate flush with the face (darker enamel, four studs): the instrument bolts on here
      this.addMesh(new RoundedBoxGeometry(S.w, S.h, 0.006, 2, 0.004), M.enamelDark, this.group, x, y, 0.0);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const st = this.addMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 12), M.chrome, this.group, x + sx * (S.w / 2 - 0.03), y + sy * (S.h / 2 - 0.03), 0.006);
        st.rotation.x = Math.PI / 2;
      }
      const slot = this.slots[key];
      slot.position.set(x, y, 0.003);
      this.group.add(slot);
      this.anchors.set(key, new THREE.Vector3(x, y, 0.05));
    }
    // builder D's timer plate
    {
      const T = ROOM.timerSlot, x = ROOM.at.timer, y = ROOM.faceCY;
      this.addMesh(new RoundedBoxGeometry(T.w, T.h, 0.006, 2, 0.004), M.enamelDark, this.group, x, y, 0.0);
      this.slots.timer.position.set(x, y, 0.003);
      this.group.add(this.slots.timer);
      this.anchors.set('timer', new THREE.Vector3(x, y, 0.04));
    }
    // a hooded lamp over the pair
    this.gaugeLamp = new THREE.SpotLight('#FFF4E0', 0, 3, 0.9, 0.6, 2);
    this.gaugeLamp.position.set(0, ROOM.board.faceY1 + 0.25, 0.5);
    this.gaugeLamp.target.position.set(0, ROOM.faceCY, 0);
    this.group.add(this.gaugeLamp, this.gaugeLamp.target);
  }

  private buildCursePanel(name: string, ai: boolean): CursePanel {
    const M = this.mats;
    const root = new THREE.Group();
    const W = 0.84, H = 1.0, D = 0.12;
    const color = ai ? PC.ai : PC.amber;
    const body = new THREE.MeshPhysicalMaterial({ color: ai ? '#5E6C70' : PC.enamel, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, map: enamelTex().map, envMapIntensity: 0.6 });
    this.addMesh(new RoundedBoxGeometry(W, H, D, 3, 0.012), body, root, 0, -H / 2, D / 2);
    // the back-light panel: a faint glow behind the face's slots (ai power)
    const back = new THREE.MeshStandardMaterial({ color: '#0a0c10', emissive: color, emissiveIntensity: 0, roughness: 0.6 });
    this.addMesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), back, root, 0, -H / 2, D + 0.0008).visible = false;
    // name plate
    const plate = this.plateMesh(name, 0.46, 0.09, `pc/room/curse-plate-${ai ? 'ai' : 'reactor'}`, { screws: true });
    const plateLocal = new THREE.Vector3(-0.08, -0.08, D + 0.003);
    plate.position.copy(plateLocal);
    root.add(plate);
    // pilot lamp
    const pilot = new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: 0, roughness: 0.2 });
    this.addMesh(new THREE.SphereGeometry(0.014, 16, 10), pilot, root, W / 2 - 0.12, -0.08, D + 0.004);
    // four rows: lamp · engraved label · WORSE tile
    const lamps: Lamp[] = [];
    const worse: THREE.MeshStandardMaterial[] = [];
    const lampLocal: THREE.Vector3[] = [];
    const worseLocal: THREE.Vector3[] = [];
    for (let k = 0; k < 4; k++) {
      const y = -0.22 - k * 0.165;
      this.lamp(root, -W / 2 + 0.1, y, D, 0.045, color, 0, lamps);
      lampLocal.push(new THREE.Vector3(-W / 2 + 0.1, y, D + 0.05));
      const lp = this.plateMesh(SHARED.curses.lamps[k], 0.42, 0.075, `pc/room/curse-${ai ? 'ai' : 'r'}-${k}`);
      lp.position.set(-W / 2 + 0.38, y, D + 0.003);
      root.add(lp);
      const tc = tileCanvas(SHARED.curses.worse, 220, 90, `pc/room/worse-${k}`);
      const tm = new THREE.MeshStandardMaterial({ color: '#2a0d0b', emissive: PC.red, emissiveMap: mkTexture(tc), emissiveIntensity: 0, roughness: 0.3, map: mkTexture(tc) });
      tm.color = new THREE.Color('#3a1512');
      const tile = this.addMesh(new THREE.BoxGeometry(0.15, 0.062, 0.012), [M.black, M.black, M.black, M.black, tm, M.black] as any, root, W / 2 - 0.1, y, D + 0.006);
      tile.visible = ai;
      worse.push(tm);
      worseLocal.push(new THREE.Vector3(W / 2 - 0.1, y, D + 0.013));
    }
    // the extra tile at the foot: one annunciator window per phrase (split on " · ")
    const phrases = (ai ? SHARED.curses.aiExtra : SHARED.curses.reactorExtra).split(' · ');
    const extra: THREE.MeshStandardMaterial[] = [];
    const ew = (W - 0.1) / phrases.length;
    for (let k = 0; k < phrases.length; k++) {
      const ec = tileCanvas(phrases[k], 300, 90, `pc/room/extra-${ai ? 'ai' : 'r'}-${k}`);
      const em = new THREE.MeshStandardMaterial({ color: '#2a2622', emissive: ai ? PC.ai : PC.label, emissiveMap: mkTexture(ec), emissiveIntensity: 0, roughness: 0.3, map: mkTexture(ec) });
      extra.push(em);
      this.addMesh(new THREE.BoxGeometry(ew - 0.008, 0.075, 0.012), [M.black, M.black, M.black, M.black, em, M.black] as any, root, -(W - 0.1) / 2 + ew * (k + 0.5), -H + 0.07, D + 0.006);
    }
    const extraLocal = new THREE.Vector3(0, -H + 0.07, D + 0.013);
    // the trolley on the rail (two wheels on top)
    for (const sx of [-0.3, 0.3]) {
      this.addMesh(new THREE.BoxGeometry(0.03, 0.07, 0.03), M.chrome, root, sx, 0.035, 0.06);
      const wh = this.addMesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 20), M.chrome, root, sx, 0.08, 0.09);
      wh.rotation.x = Math.PI / 2;
    }
    let stamp: THREE.Mesh | undefined;
    if (ai) {
      const [sc, c] = mkCanvas(420, 160);
      c.strokeStyle = PC.red;
      c.fillStyle = PC.red;
      c.lineWidth = 12;
      c.strokeRect(10, 10, 400, 140);
      const r = fitText(c, SHARED.curses.worse, { x: 24, y: 20, w: 372, h: 120 }, { id: 'pc/room/ai-stamp', family: 'Big Shoulders Display', weight: 900, maxSize: 110, minSize: 30, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.1 });
      drawFitted(c, r);
      // ink texture: knock out speckles so it reads as a rubber stamp
      c.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 900; k++) {
        c.globalAlpha = 0.3 + 0.7 * h2(k, 41);
        c.fillRect(h2(k, 42) * 420, h2(k, 43) * 160, 1 + 4 * h2(k, 44), 1 + 3 * h2(k, 45));
      }
      const sm = new THREE.MeshStandardMaterial({ map: mkTexture(sc), transparent: true, opacity: 0, roughness: 0.7, depthWrite: false, emissive: PC.red, emissiveMap: mkTexture(sc), emissiveIntensity: 0.15 });
      stamp = this.addMesh(new THREE.PlaneGeometry(0.3, 0.115), sm, root, -0.02, -0.08, D + 0.008);
      stamp.rotation.z = 0.12;
    }
    return { root, lamps, worse, extra, pilot, back, stamp, lampLocal, worseLocal, extraLocal, plateLocal };
  }

  private buildCurses() {
    const M = this.mats;
    const B = ROOM.board;
    const railY = B.faceY1 + 0.02;
    // the rail: a chrome bar on brackets from the REACTOR panel off to the right end of the hall
    const x0 = ROOM.at.curses - 0.5, x1 = 8.4;
    const rail = this.addMesh(new THREE.CylinderGeometry(0.012, 0.012, x1 - x0, 12), M.chrome, this.group, (x0 + x1) / 2, railY + 0.1, 0.09);
    rail.rotation.z = Math.PI / 2;
    for (let x = x0 + 0.1; x < x1; x += 0.9) this.addMesh(new THREE.BoxGeometry(0.02, 0.05, 0.1), M.chrome, this.group, x, railY + 0.1, 0.05);
    this.reactorPanel = this.buildCursePanel(SHARED.curses.reactorPanel, false);
    this.reactorPanel.root.position.set(ROOM.at.curses, railY, 0.0);
    this.group.add(this.reactorPanel.root);
    this.aiPanel = this.buildCursePanel(SHARED.curses.aiPanel, true);
    this.aiPanel.root.position.set(ROOM.aiOffX, railY, 0.0);
    this.group.add(this.aiPanel.root);
    const cap = this.plateMesh(SHARED.curses.caption, 1.7, 0.06, 'pc/room/curses-caption');
    cap.position.set((ROOM.at.curses + ROOM.at.cursesAI) / 2, railY + 0.2, 0.065);
    cap.visible = false; // the caption is the section's (A's intro draws it); the plate stays for later use
    this.group.add(cap);
  }

  private buildSpecimen() {
    const M = this.mats;
    const S = ROOM.specimenSlot;
    const x = ROOM.at.specimen, y = ROOM.faceCY;
    this.addMesh(new THREE.BoxGeometry(S.w, S.h, 0.01), M.black, this.group, x, y, -S.depth);
    for (const sx of [-1, 1]) this.addMesh(new THREE.BoxGeometry(0.01, S.h, S.depth), M.enamelDark, this.group, x + sx * S.w / 2, y, -S.depth / 2);
    for (const sy of [-1, 1]) this.addMesh(new THREE.BoxGeometry(S.w, 0.01, S.depth), M.enamelDark, this.group, x, y + sy * S.h / 2, -S.depth / 2);
    this.addMesh(new THREE.TorusGeometry(S.w * 0.5, 0.012, 8, 4, Math.PI * 2), M.chrome, this.group, x, y, 0.006).rotation.z = Math.PI / 4;
    this.slots.specimen.position.set(x, y, -S.depth / 2);
    this.group.add(this.slots.specimen);
    this.shutter = this.addMesh(new THREE.BoxGeometry(S.w, S.h, 0.008), M.enamelDark, this.group, x, y, -0.005);
    this.addMesh(new THREE.PlaneGeometry(S.w, S.h), M.glass, this.group, x, y, 0.004);
    const plate = this.plateMesh(PC_ROOM.specimenPlate, 0.4, 0.05, 'pc/room/specimen-plate');
    plate.position.set(x, y - S.h / 2 - 0.07, 0.006);
    this.group.add(plate);
    this.anchors.set('specimen', new THREE.Vector3(x, y, 0));
  }

  private buildDesk() {
    const M = this.mats;
    // rod levers: 8 under the rod board
    for (let k = 0; k < 8; k++) {
      const x = ROOM.at.rods - 0.56 + k * 0.16;
      const base = this.onDesk(x, 0.5, 0);
      this.addMesh(new RoundedBoxGeometry(0.07, 0.02, 0.12, 2, 0.006), M.bakelite, base, 0, 0.01, 0);
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.02, 0);
      base.add(pivot);
      this.addMesh(new THREE.CylinderGeometry(0.005, 0.006, 0.11, 10), M.chrome, pivot, 0, 0.055, 0);
      this.addMesh(new THREE.SphereGeometry(0.016, 16, 12), M.bakelite, pivot, 0, 0.115, 0);
      this.levers.push({ pivot, tip: new THREE.Vector3(0, 0.115, 0) });
    }
    const lp = this.plateMesh(PC_ROOM.leversPlate, 0.5, 0.04, 'pc/room/levers-plate');
    const lpG = this.onDesk(ROOM.at.rods, 0.86, 0.0005);
    lp.rotation.x = -Math.PI / 2;
    lpG.add(lp);

    // the clipboard: hardboard and a steel clip, lying on the desk under the CRT
    const cb = this.onDesk(ROOM.at.crt, 0.5, 0.003);
    cb.rotation.z = 0;
    const board = new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.7 });
    this.addMesh(new RoundedBoxGeometry(0.24, 0.006, 0.33, 2, 0.003), board, cb, 0, 0, 0);
    const sheetMat = new THREE.MeshStandardMaterial({ map: this.clipboard.texture, roughness: 0.9, envMapIntensity: 0.2 });
    const sheet = this.addMesh(new THREE.PlaneGeometry(0.21, 0.297), sheetMat, cb, 0, 0.0035, 0.012);
    sheet.rotation.x = -Math.PI / 2;
    this.addMesh(new RoundedBoxGeometry(0.1, 0.014, 0.035, 2, 0.004), M.chrome, cb, 0, 0.008, -0.145);
    cb.updateMatrixWorld(true);
    this.anchors.set('clipboard', cb.localToWorld(new THREE.Vector3(0, 0.004, 0.012)));
    this.anchors.set('clipboardClip', cb.localToWorld(new THREE.Vector3(0, 0.015, -0.145)));
    drawClipboardPaper(this.clipboard.ctx, 1024, 1448);
    this.clipboard.refresh();

    // EMERGENCY STOP: a red mushroom cap in a yellow-rimmed collar under a hinged clear guard
    const es = this.onDesk(0, 0.5, 0);
    this.addMesh(new THREE.CylinderGeometry(0.07, 0.075, 0.02, 32), M.bakelite, es, 0, 0.01, 0);
    this.estopMat = new THREE.MeshPhysicalMaterial({ color: PC.red, emissive: PC.red, emissiveIntensity: 0, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
    this.estopCap = new THREE.Group();
    this.estopCap.position.set(0, 0.02, 0);
    es.add(this.estopCap);
    this.addMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16), M.chrome, this.estopCap, 0, 0.015, 0);
    const capMesh = this.addMesh(new THREE.SphereGeometry(0.045, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), this.estopMat, this.estopCap, 0, 0.03, 0);
    capMesh.scale.set(1, 0.55, 1);
    this.estopGuard = new THREE.Group();
    this.estopGuard.position.set(0, 0.02, -0.075);
    es.add(this.estopGuard);
    const guardMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false });
    const gTop = this.addMesh(new THREE.BoxGeometry(0.16, 0.004, 0.15), guardMat, this.estopGuard, 0, 0.07, 0.075);
    void gTop;
    for (const sx of [-1, 1]) this.addMesh(new THREE.BoxGeometry(0.004, 0.07, 0.15), guardMat, this.estopGuard, sx * 0.08, 0.035, 0.075);
    this.addMesh(new THREE.BoxGeometry(0.16, 0.07, 0.004), guardMat, this.estopGuard, 0, 0.035, 0.15);
    const hinge = this.addMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 10), M.chrome, this.estopGuard, 0, 0.0, 0.0);
    hinge.rotation.z = Math.PI / 2;
    const ep = this.plateMesh(SHARED.room.emergencyStop, 0.2, 0.04, 'pc/room/estop-plate', { bg: '#5a120e' });
    const epG = this.onDesk(0, 0.86, 0.0005);
    ep.rotation.x = -Math.PI / 2;
    epG.add(ep);
    this.anchors.set('estop', this.deskPoint(0, 0.5, 0.05));

    // OFF: one big black lever switch under the curse panel
    const off = this.onDesk(ROOM.at.curses, 0.5, 0);
    this.addMesh(new RoundedBoxGeometry(0.12, 0.03, 0.16, 2, 0.008), M.bakelite, off, 0, 0.015, 0);
    this.offLever = new THREE.Group();
    this.offLever.position.set(0, 0.03, 0);
    off.add(this.offLever);
    this.addMesh(new THREE.CylinderGeometry(0.009, 0.011, 0.13, 12), M.chrome, this.offLever, 0, 0.065, 0);
    this.addMesh(new RoundedBoxGeometry(0.06, 0.03, 0.03, 2, 0.01), M.bakelite, this.offLever, 0, 0.14, 0);
    const op = this.plateMesh(SHARED.room.off, 0.1, 0.04, 'pc/room/off-plate');
    const opG = this.onDesk(ROOM.at.curses, 0.86, 0.0005);
    op.rotation.x = -Math.PI / 2;
    opG.add(op);
    this.anchors.set('off', this.deskPoint(ROOM.at.curses, 0.5, 0.05));
  }

  // ------------------------------------------------------------ anchors & framings
  anchor(name: string): THREE.Vector3 {
    const s = this.last;
    const a = this.anchors.get(name);
    if (a && !/^(cursesAI|aiLamp|aiWorse|aiExtra|aiPlate|estopCap|estopGuardEdge|estopHinge|offTip|offAxis|leverTip|lever\d|levers|curseLamp|reactor|curses$|cursesBoth|lamp\d)/.test(name)) return a.clone();
    const B = ROOM.board;
    const railY = B.faceY1 + 0.02;
    const aiX = ROOM.aiOffX + (ROOM.at.cursesAI - ROOM.aiOffX) * smooth(s.ai?.slide ?? 0);
    const m = name.match(/^([a-zA-Z]+)(\d*)$/);
    const base = m ? m[1] : name;
    const i = m && m[2] ? Number(m[2]) : 0;
    const panelPt = (p: CursePanel, x: number, local: THREE.Vector3) => new THREE.Vector3(x + local.x, railY + local.y, local.z);
    switch (base) {
      case 'curses':
        return new THREE.Vector3(ROOM.at.curses, railY - 0.5, 0.12);
      case 'cursesAI':
        return new THREE.Vector3(aiX, railY - 0.5, 0.12);
      case 'cursesBoth':
        return new THREE.Vector3((ROOM.at.curses + ROOM.at.cursesAI) / 2, railY - 0.5, 0.12);
      case 'curseLamp':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.lampLocal[i]);
      case 'aiLamp':
        return panelPt(this.aiPanel, aiX, this.aiPanel.lampLocal[i]);
      case 'aiWorse':
        return panelPt(this.aiPanel, aiX, this.aiPanel.worseLocal[i]);
      case 'reactorExtra':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.extraLocal);
      case 'aiExtra':
        return panelPt(this.aiPanel, aiX, this.aiPanel.extraLocal);
      case 'reactorPlate':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.plateLocal);
      case 'aiPlate':
        return panelPt(this.aiPanel, aiX, this.aiPanel.plateLocal);
      case 'lamp':
        return this.lamps[i]?.pos.clone() ?? new THREE.Vector3();
      case 'levers':
        return this.deskPoint(ROOM.at.rods, 0.5, 0.06);
      case 'lever':
      case 'leverTip': {
        const L = this.levers[i];
        if (!L) return new THREE.Vector3();
        L.pivot.updateMatrixWorld(true);
        return L.pivot.localToWorld(base === 'lever' ? new THREE.Vector3(0, 0, 0) : L.tip.clone());
      }
      case 'estopCap':
        this.estopCap.updateMatrixWorld(true);
        return this.estopCap.localToWorld(new THREE.Vector3(0, 0.055, 0));
      case 'estopGuardEdge':
        this.estopGuard.updateMatrixWorld(true);
        return this.estopGuard.localToWorld(new THREE.Vector3(0, 0.05, 0.152));
      case 'estopHinge':
        this.estopGuard.updateMatrixWorld(true);
        return this.estopGuard.localToWorld(new THREE.Vector3(0, 0, 0));
      case 'offTip':
        this.offLever.updateMatrixWorld(true);
        return this.offLever.localToWorld(new THREE.Vector3(0, 0.155, 0));
      case 'offAxis':
        this.offLever.updateMatrixWorld(true);
        return this.offLever.localToWorld(new THREE.Vector3(0, 0, 0));
    }
    return a ? a.clone() : new THREE.Vector3(0, ROOM.faceCY, 0);
  }

  /** a framing that fits a w × h subject at `target`, the camera along `dir` from it */
  private fitFraming(target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, fov: number, aspect: number): Framing {
    const tv = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(h / 2 / tv, w / 2 / (tv * aspect)) * 1.08;
    return { pos: target.clone().addScaledVector(dir.clone().normalize(), d), target: target.clone(), fov };
  }

  framing(name: string, aspect = 16 / 9): Framing {
    const front = new THREE.Vector3(0, 0.08, 1);
    const desk = new THREE.Vector3(0, 0.9, 0.75);
    const m = name.match(/^([a-zA-Z]+)(\d*)$/);
    const base = m ? m[1] : name;
    const i = m && m[2] ? Number(m[2]) : 0;
    switch (base) {
      case 'hall': {
        const pos = new THREE.Vector3(7.4, 1.65, 3.4);
        return { pos, target: new THREE.Vector3(-2, 1.9, 0.4), fov: aspect < 1 ? 62 : 44 };
      }
      case 'wide':
        return this.fitFraming(new THREE.Vector3(0, 1.75, 0.2), new THREE.Vector3(0, 0.1, 1), 9.5, 2.6, 40, aspect);
      case 'board':
        return this.fitFraming(new THREE.Vector3(-0.9, 1.75, 0.1), front, 4.6, 1.6, 36, aspect);
      case 'header':
      case 'unit4':
        return this.fitFraming(this.anchor('unit4'), new THREE.Vector3(0, -0.15, 1), 1.4, 0.6, 30, aspect);
      case 'chart':
        return this.fitFraming(this.anchor('chart'), front, 0.62, 0.8, 32, aspect);
      case 'rods':
        return this.fitFraming(this.anchor('rods').add(new THREE.Vector3(0.12, 0, 0)), front, 1.5, 1.2, 32, aspect);
      case 'rodsCounter':
        return this.fitFraming(this.anchor('rodsCounter').add(new THREE.Vector3(0, -0.05, 0)), front, 0.4, 0.4, 30, aspect);
      case 'crt':
        return this.fitFraming(this.anchor('crt'), front, 0.72, 0.56, 32, aspect);
      case 'gauge':
        return this.fitFraming(this.anchor('gauge'), front, 0.9, 1.2, 32, aspect);
      case 'gaugeAI':
        return this.fitFraming(this.anchor('gaugeAI'), front, 0.9, 1.2, 32, aspect);
      case 'gauges':
        return this.fitFraming(new THREE.Vector3(0, ROOM.faceCY, 0), front, 1.9, 1.25, 32, aspect);
      case 'curses':
        return this.fitFraming(this.anchor('curses'), front, 1.0, 1.15, 32, aspect);
      case 'cursesAI':
        return this.fitFraming(this.anchor('cursesAI'), front, 1.0, 1.15, 32, aspect);
      case 'cursesBoth':
        return this.fitFraming(this.anchor('cursesBoth'), front, 2.0, 1.2, 32, aspect);
      case 'curseLamp':
        return this.fitFraming(this.anchor(`curseLamp${i}`).add(new THREE.Vector3(0.26, 0, 0)), front, 0.7, 0.24, 30, aspect);
      case 'aiLamp':
        return this.fitFraming(this.anchor(`aiLamp${i}`).add(new THREE.Vector3(0.3, 0, 0)), front, 0.78, 0.24, 30, aspect);
      case 'specimen':
        return this.fitFraming(this.anchor('specimen'), front, 0.8, 0.8, 32, aspect);
      case 'timer':
        return this.fitFraming(this.anchor('timer'), front, 1.05, 0.62, 32, aspect);
      case 'desk':
        return this.fitFraming(this.deskPoint(0, 0.5, 0), desk, 3.0, 0.8, 34, aspect);
      case 'estop':
        return this.fitFraming(this.deskPoint(0, 0.55, 0.04), desk, 0.36, 0.36, 30, aspect);
      case 'off':
        return this.fitFraming(this.deskPoint(ROOM.at.curses, 0.55, 0.05), desk, 0.36, 0.36, 30, aspect);
      case 'levers':
        return this.fitFraming(this.deskPoint(ROOM.at.rods, 0.55, 0.05), desk, 1.4, 0.5, 30, aspect);
      case 'clipboard':
        return this.fitFraming(this.anchor('clipboard'), this.deskNormal().add(new THREE.Vector3(0, 0, 0.3)), 0.28, 0.36, 30, aspect);
    }
    return this.fitFraming(new THREE.Vector3(0, 1.75, 0.2), front, 4, 2, 36, aspect);
  }

  // ------------------------------------------------------------ update (pure in state)
  update(t: number, s: RoomState = {}) {
    this.last = s;
    const B = ROOM.board;
    // ---- lights
    const master = s.lights ?? 1;
    let sum = 0;
    const colLevels: number[] = new Array(10).fill(0);
    for (let i = 0; i < ROOM.tubes.length; i++) {
      const tb = ROOM.tubes[i];
      const v = s.tubes === undefined ? 1 : typeof s.tubes === 'number' ? s.tubes : typeof s.tubes === 'function' ? s.tubes(i, tb) : (s.tubes[i] ?? 1);
      const lv = clamp01(v) * master;
      this.tubeMats[i].emissiveIntensity = lv * 2.2;
      colLevels[tb.col] += lv / 2;
      sum += lv;
    }
    for (let k = 0; k < this.areaLights.length; k++) this.areaLights[k].intensity = ((colLevels[k * 2] + colLevels[k * 2 + 1]) / 2) * LIGHT.area;
    const avg = sum / ROOM.tubes.length;
    this.hemi.intensity = 0.02 + LIGHT.hemi * avg;
    const envK = LIGHT.env * avg + 0.04 * clamp01(s.emergency ?? 0);
    for (const e of this.envMats) e.m.envMapIntensity = e.base * envK;
    const alarm = Math.max(0, s.alarm ?? 0);
    for (const L of this.alarmLights) L.intensity = alarm * 6;
    for (const m of this.alarmMats) m.emissiveIntensity = alarm * 6;
    const em = clamp01(s.emergency ?? 0);
    for (const L of this.emergencyLights) L.intensity = em * 3;
    for (const m of this.emergencyMats) m.emissiveIntensity = em * 3;
    this.gaugeLamp.intensity = (s.gaugeLight ?? 1) * 1.6 * Math.max(avg, 0.15);

    // ---- generic meters and lamps
    for (let i = 0; i < this.meters.length; i++) {
      const me = this.meters[i];
      const idle = me.idle + 0.012 * Math.sin(t * (2.1 + (me.seed % 5) * 0.37) + me.seed);
      const v = clamp01(per(s.needles, i, idle));
      me.needle.rotation.z = (0.5 - v) * Math.PI * 0.55;
    }
    for (let i = 0; i < this.lamps.length; i++) {
      const L = this.lamps[i];
      const v = Math.max(0, per(s.lamps, i, L.idle));
      L.mat.emissiveIntensity = v * 3.2;
    }

    // ---- curse panels
    const rp = this.reactorPanel, ap = this.aiPanel;
    const rPow = s.reactor?.power ?? 1;
    rp.pilot.emissiveIntensity = rPow * 2;
    for (let k = 0; k < 4; k++) rp.lamps[k].mat.emissiveIntensity = Math.max(0, per(s.reactor?.lamps, k, 0)) * 4.5;
    rp.extra.forEach((m, k) => (m.emissiveIntensity = Math.max(clamp01(s.reactor?.extra ?? 0), clamp01((s.reactor?.extraPhrases ?? 0) - k)) * 1.6));
    const slide = smooth(s.ai?.slide ?? 0);
    ap.root.position.x = ROOM.aiOffX + (ROOM.at.cursesAI - ROOM.aiOffX) * slide;
    // a little swing on the rail as it brakes into place
    const vel = (s.ai?.slide ?? 0) > 0 && (s.ai?.slide ?? 0) < 1 ? 1 : 0;
    ap.root.rotation.z = vel * 0.0;
    const aPow = clamp01(s.ai?.power ?? 0);
    ap.pilot.emissiveIntensity = aPow * 2.5;
    for (let k = 0; k < 4; k++) {
      ap.lamps[k].mat.emissiveIntensity = Math.max(0, per(s.ai?.lamps, k, 0)) * 4.5;
      ap.worse[k].emissiveIntensity = clamp01(per(s.ai?.worse, k, 0)) * 2.4;
    }
    ap.extra.forEach((m, k) => (m.emissiveIntensity = Math.max(clamp01(s.ai?.extra ?? 0), clamp01((s.ai?.extraPhrases ?? 0) - k)) * 1.6));
    if (ap.stamp) {
      const st = clamp01(s.ai?.stamp ?? 0);
      (ap.stamp.material as THREE.MeshStandardMaterial).opacity = st > 0 ? Math.min(1, st * 3) : 0;
      const sc = 1 + 0.6 * (1 - smooth(st * 2.5));
      ap.stamp.scale.set(sc, sc, 1);
    }

    // ---- rods
    let nIn = 0;
    const n = this.rodPos.length;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const one = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const out = clamp01(per(s.rods?.out, i, 0));
      if (out < 0.5) nIn++;
      const p = this.rodPos[i];
      // needle: IN points down (6 o'clock), OUT points up (12 o'clock), sweeping through 9 o'clock
      q.setFromAxisAngle(zAxis, Math.PI + out * -Math.PI);
      m4.compose(new THREE.Vector3(p.x, p.y, 0.017), q, one);
      this.rodNeedles.setMatrixAt(i, m4);
      // the dial's pilot: green when IN, dark when OUT
      col.setRGB(0.08 * (1 - out), 0.55 * (1 - out), 0.14 * (1 - out));
      this.rodLamps.setColorAt(i, col);
    }
    this.rodNeedles.instanceMatrix.needsUpdate = true;
    if (this.rodLamps.instanceColor) this.rodLamps.instanceColor.needsUpdate = true;
    const counter = s.rods?.counter ?? nIn;
    this.drawCounter(Math.round(counter * 100) / 100);
    const rule = clamp01(s.rods?.rule ?? 0);
    this.rulePlate.visible = rule > 0;
    this.rulePlate.scale.setScalar(Math.max(0.001, smooth(rule * 1.2)));
    this.ruleMat.emissiveIntensity = clamp01(s.rods?.ruleGlow ?? 0) * 1.4 + 0.05;

    // ---- levers
    for (let k = 0; k < this.levers.length; k++) this.levers[k].pivot.rotation.x = clamp01(per(s.levers, k, 0)) * 0.7;

    // ---- emergency stop
    this.estopGuard.rotation.x = -clamp01(s.estop?.guard ?? 0) * 1.9;
    this.estopCap.position.y = 0.02 - clamp01(s.estop?.press ?? 0) * 0.016;
    this.estopMat.emissiveIntensity = clamp01(s.estop?.lit ?? 0) * 2.5 + 0.05;

    // ---- OFF
    this.offLever.rotation.x = (-0.5 + clamp01(s.off ?? 0)) * 1.2;

    // ---- CRT
    this.crtMat.uniforms.uPower.value = clamp01(s.crt?.power ?? 1);
    this.crtMat.uniforms.uGain.value = s.crt?.gain ?? 1.6;
    this.crtMat.uniforms.uTime.value = t;

    // ---- chart
    const pens = s.chart?.pens ?? [0.5, 0.5];
    for (let k = 0; k < this.pens.length; k++) {
      const u = clamp01(pens[k] ?? 0.5);
      this.pens[k].position.x = (u - 0.5) * ROOM.chart.w;
      this.pens[k].visible = k < pens.length;
    }
    this.chartLamp.emissiveIntensity = clamp01(s.chart?.light ?? 0.15) * 0.6;

    // ---- specimen shutter
    const sh = clamp01(s.specimen ?? 0);
    this.shutter.position.y = ROOM.faceCY + sh * ROOM.specimenSlot.h;
    this.shutter.visible = sh < 0.999;
    void B;
  }
}
