import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { IC } from '../songs/icecream/palette.ts';
import { AISLE } from '../songs/icecream/copy.ts';
import { FLAVOUR_COLOR, initAreaLights, tubAtlas, type Flavour } from './ic-scoop.ts';

/**
 * THE FREEZER AISLE (No. 05 "Ice Cream", builder A). Glass-door freezers in
 * brushed steel down both sides of an endless one-point-perspective aisle:
 * frost and condensation on the glass (a fog amount that can fog a door over
 * completely), LED-lit shelves of pint tubs, doors that swing open with cold
 * fog rolling out (lit from inside), a polished reflective floor, ceiling
 * tube fixtures, a hanging aisle sign. Day (bright ad) and night (one
 * flickering tube, the rest dark, glow from inside the doors).
 *
 * Units: metres. Floor at y = 0; the aisle runs from z = 0 toward -z.
 * Doors stand on the LEFT (x = -W/2, facing +x) and RIGHT (x = +W/2, facing -x)
 * walls; door i's centre is at z = doorZ(i). ALWAYS pass `env: cin.envMap`.
 *
 * ---------------------------------------------------------------- API
 *   await aisleReady()
 *   const A = new Aisle({ env: cin.envMap, size: { w: cin.pxW, h: cin.pxH }, doors?: 40, reflect?: true, fogEmitters?: 4,
 *                         sign?: { num, main, sub }, header?: string, tubLabels?: string[] })
 *   ctx.group.add(A.group)                    // A.lights is inside A.group (ceiling strips, night tube, fill)
 *   A.update({
 *     t,                                      // seconds (fog flow, flicker)
 *     mode?: 0..1,                            // 0 day (bright ad) → 1 night (dark, one flickering tube)
 *     light?: number,                         // master multiplier (1)
 *     nightTube?: number,                     // which ceiling fixture stays on at night (index from the camera end)
 *     flicker?: 0..1,                         // how badly it flickers
 *     reflect?: boolean,                      // floor reflection this frame (turn off in close-ups: faster)
 *     header?: number,                        // the lit header strips' level (1; follows light and night)
 *     doors?: DoorState[],                    // only the doors that differ from the default
 *   })
 *   DoorState = { side: 'L' | 'R', i,
 *                 open?: 0..1,                // swing (1 = ~100°, into the aisle)
 *                 openT?: number,             // when it started opening (s): the cold fog's clock
 *                 fogOut?: 0..1,              // how much fog rolls out (default: follows open)
 *                 fog?: 0..1,                 // condensation fog on the glass (1 = can't see in)
 *                 frost?: 0..1,               // frost crystals growing in from the frame
 *                 glow?: number,              // interior light (1 default; 0 dark)
 *                 glowColor?: ColorRepresentation,  // interior light colour (default cold white)
 *                 tubs?: boolean,             // show the shelves' tubs behind this door (false: put your own content in)
 *                 shelves?: boolean,          // show the shelves + LED lips (false: a bare, lit cabinet for your content)
 *                 shelvesAbove?: number,      // stock only above this height (m, aisle space): bare below (shelves, tubs)
 *                 tint?: ColorRepresentation, // colour the cabinet's inside (a coloured display case; side walls close it off)
 *                 walls?: boolean,            // close the cabinet off with side walls (on with tint; also for bare doors)
 *                 write?: { map: THREE.Texture, reveal: 0..1, wipe?: boolean, strength?: 0..1, drip?: 0..1 } }  // frost writing on the glass (frostWriting());
 *                                             //   drip: how far the beads of melt have run from the wiped strokes (ICE_DRIP)
 *                                             //   dense: the frost thickens and hides what is behind it; halo: a lit thing's soft glow in it
 *                                             //   wipe: the letters are wiped CLEAR through the fog instead (finger on a misted pane)
 *   A.doorZ(i)                                // z of door i's centre
 *   A.doorCenter(side, i)                     // world point at the closed glass centre
 *   A.anchor(side, i)                         // Object3D inside the cabinet (centre, mid-height, +z toward the aisle):
 *                                             //   add content as its child; it does not swing with the door
 *   A.leaf(side, i)                           // the swinging door: local x 0..DOOR_W from the hinge, y 0..DOOR_H, +z out
 *                                             //   (stick decals on it: they swing with the door)
 *   frostWriting(lines, { font?, size? })     // → { map, words: [{ text, line, g0, g1 }] } for DoorState.write
 *                                             //   reveal r shows every letter whose g < r (words reveal left→right)
 *
 * Dimensions are exported (AISLE_W, DOOR_W, DOOR_H, DOOR_Y, CAB_D, CEIL_Y).
 * Default sign/header words come from copy.ts › AISLE.
 */

export const AISLE_W = 2.7;
export const DOOR_W = 0.8;
export const DOOR_H = 1.86;
export const DOOR_Y = 0.2;
export const CAB_D = 0.72;
export const CEIL_Y = 3.4;
/** z where door 0 begins (the camera end) */
const Z0 = 0.3;
const FRAME = 0.05;
const SHELVES = 5;
const SHELF_Y0 = 0.36;
const SHELF_DY = 0.33;
/** how far behind the door's plane each shelf's light strip hangs (m) */
const SHELF_LED_IN = 0.06;
const TUBS_ACROSS = 6;
/** pint tub size (m) */
const TUB_R = 0.047;
const TUB_H = 0.09;
/** the polished floor's base colour (a dark glossy mauve: the glowing freezers reflect in it) */
const FLOOR_COLOR = 0x6a5a6e;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let readyP: Promise<void> | null = null;
export function aisleReady() {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(['900 100px "Big Shoulders Display"', '700 100px "Big Shoulders Display"', '500 40px "Martian Mono"', 'italic 600 60px "Fraunces"'].map((f) => document.fonts.load(f)));
  })();
  return readyP;
}

export type Side = 'L' | 'R';
export interface DoorState {
  side: Side;
  i: number;
  open?: number;
  openT?: number;
  fogOut?: number;
  fog?: number;
  frost?: number;
  glow?: number;
  glowColor?: THREE.ColorRepresentation;
  tubs?: boolean;
  shelves?: boolean;
  shelvesAbove?: number;
  tint?: THREE.ColorRepresentation;
  walls?: boolean;
  write?: { map: THREE.Texture; reveal: number; wipe?: boolean; strength?: number; drip?: number };
  /** 0..1: the frost on a fogged pane thickens until nothing behind the glass shows through it (ICE.dense) */
  dense?: number;
  /** a soft glow in the frost where something lit stands behind it: where on the pane (aisle y, z; m), its radius (m),
   *  how strong, its colour */
  halo?: { y: number; z: number; r: number; amt: number; color?: THREE.ColorRepresentation };
  /** a dark thing behind a fogged pane as a soft shape: where on the pane (aisle y, z; m), its half height and half
   *  width (m), how far the frost thickens over an oval 1.7 times that (0..1, as `dense`), how much darker its middle is, how far the oval stops all light from behind (0..1; the dense frost alone still
   *  lets a little through) */
  shade?: { y: number; z: number; ry: number; rz: number; dense: number; dark: number; opaque?: number };
}
export interface AisleState {
  t: number;
  mode?: number;
  light?: number;
  nightTube?: number;
  flicker?: number;
  reflect?: boolean;
  header?: number;
  doors?: DoorState[];
}

// ---------------------------------------------------------------- frost writing
/** the shelf lights' heights on a door's pane (m above the pane's bottom edge) as an eye at height `eyeY`, `eyeD`
 *  metres in front of the glass, sees them (they hang SHELF_LED_IN behind it); for `frostWriting`'s `avoid` */
export function shelfLights(eyeY: number, eyeD: number) {
  const out: number[] = [];
  for (let k = 0; k < SHELVES; k++) {
    const y = DOOR_Y + SHELF_Y0 - 0.2 + k * SHELF_DY + 0.012 + SHELF_DY - 0.03;
    out.push(eyeY + ((y - eyeY) * eyeD) / (eyeD + SHELF_LED_IN) - (DOOR_Y + FRAME));
  }
  return out;
}
/** frost writing on a door's pane. `lead`: the rows' pitch (1 = the type size). `avoid`: heights on the pane (m above
 *  its bottom edge) of bright lines behind the glass (the shelf lights): the block is moved up or down, the least
 *  it can, until every one of them falls between two rows or outside the block, at least `clear` m from any ink
 *  (found from the drawn rows' own ink, so it holds for any text and language); if the rows are too tall for that
 *  within `maxH` (the ink block's greatest height, m) the type gets smaller. `shift` (m, up) is how far it moved. */
export function frostWriting(lines: string[], o: { size?: number; font?: string; aspect?: number; lead?: number; avoid?: number[]; clear?: number; maxH?: number } = {}) {
  // the canvas has the pane's proportions (so letters aren't stretched on the tall glass)
  const aspect = o.aspect ?? (DOOR_W - 2 * FRAME) / (DOOR_H - 2 * FRAME);
  const W = 1024;
  const H = Math.round(W / aspect);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, W, H);
  const fam = o.font ?? 'Big Shoulders Display';
  // fit every line to the pane's width
  let size = o.size ?? 200;
  const fit = () => {
    c.font = `900 ${size}px "${fam}"`;
    return Math.max(...lines.map((l) => c.measureText(l).width));
  };
  while (fit() > W * 0.88 && size > 30) size -= 4;
  c.textBaseline = 'middle';
  const lead0 = o.lead ?? 1.02;
  let lh = size * lead0;
  let total = lines.length * lh;
  // keep the rows clear of the bright lines behind the glass (o.avoid): the largest type, then the tightest rows,
  // then the smallest move that does it, with the block's ink no taller than o.maxH
  let shiftPx = 0;
  if (o.avoid?.length) {
    const pxm = W / (DOOR_W - 2 * FRAME);
    const clear = (o.clear ?? 0.015) * pxm;
    const bars = o.avoid.map((a) => H - a * pxm);
    const reach = Math.round(0.2 * pxm);
    const size0 = size;
    search: for (; size >= size0 * 0.6; size -= 4) {
      c.font = `900 ${size}px "${fam}"`;
      const ink = lines.map((l) => {
        const m = c.measureText(l);
        return [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
      });
      for (let grow = 0; grow <= 8; grow++) {
        lh = size * (lead0 + 0.02 * grow);
        total = lines.length * lh;
        if (o.maxH && (lines.length - 1) * lh + ink[0][0] + ink[lines.length - 1][1] > o.maxH * pxm) break;
        const ok = (sh: number) =>
          lines.every((_, li) => {
            const y = H / 2 - total / 2 + lh * (li + 0.5) + sh;
            return bars.every((b) => b < y - ink[li][0] - clear || b > y + ink[li][1] + clear);
          });
        for (let k = 0; k <= reach; k++)
          for (const sh of k ? [k, -k] : [0])
            if (ok(sh)) {
              shiftPx = sh;
              break search;
            }
      }
    }
    if (size < size0 * 0.6) {
      // no place at all: the plain centred block
      size = size0;
      lh = size * lead0;
      total = lines.length * lh;
    }
    c.font = `900 ${size}px "${fam}"`;
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('frostlog')) console.warn(`[ic frost] size ${size0} -> ${size}, lead ${(lh / size).toFixed(2)}, shift ${(-shiftPx / pxm).toFixed(3)} m`);
  }
  const words: { text: string; line: number; g0: number; g1: number }[] = [];
  const all = lines.map((l) => l.split(' ').filter(Boolean));
  const nChars = all.reduce((a, ws) => a + ws.reduce((b, w) => b + w.length, 0), 0);
  let done = 0;
  all.forEach((ws, li) => {
    const lw = c.measureText(lines[li]).width;
    let x = W / 2 - lw / 2;
    const y = H / 2 - total / 2 + lh * (li + 0.5) + shiftPx;
    const space = c.measureText(' ').width;
    for (const w of ws) {
      const ww = c.measureText(w).width;
      const g0 = done / nChars;
      const g1 = (done + w.length) / nChars;
      // the reveal order rides in green (0..1 across the whole text), coverage in alpha
      const grad = c.createLinearGradient(x, 0, x + ww, 0);
      grad.addColorStop(0, `rgb(255,${Math.round(g0 * 254)},0)`);
      grad.addColorStop(1, `rgb(255,${Math.round(g1 * 254)},0)`);
      c.fillStyle = grad;
      c.fillText(w, x, y);
      words.push({ text: w, line: li, g0, g1 });
      done += w.length;
      x += ww + space;
    }
  });
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.NoColorSpace;
  map.anisotropy = 8;
  // where a bead of melt can start (ICE_DRIP): under the tallest upright stroke of the last line near each asked
  // column, read from the drawn letters (so it holds for any text and language); [u, v] on the pane
  const drips: [number, number][] = [];
  const y0 = Math.max(0, Math.floor(H / 2 + shiftPx + total / 2 - lh * 1.2));
  const hh = Math.min(H, Math.ceil(H / 2 + shiftPx + total / 2 + lh * 0.3)) - y0;
  const px = c.getImageData(0, y0, W, hh).data;
  const ink = (x: number, y: number) => px[(y * W + x) * 4 + 3] >= 128;
  for (const fx of ICE_DRIP.at) {
    const cols: { x: number; y: number; run: number }[] = [];
    for (let x = Math.max(0, Math.round((fx - 0.08) * W)); x <= Math.min(W - 1, Math.round((fx + 0.08) * W)); x++) {
      let y = hh - 1;
      while (y >= 0 && !ink(x, y)) y--;
      if (y < 0) continue;
      let run = 0;
      while (y - run >= 0 && ink(x, y - run)) run++;
      cols.push({ x, y, run });
    }
    if (!cols.length) continue;
    const low = Math.max(...cols.map((k) => k.y));
    const foot = cols.filter((k) => k.y >= low - 6);
    const tall = Math.max(...foot.map((k) => k.run));
    const stem = foot.filter((k) => k.run >= tall - 4);
    // the middle of the first unbroken run of such columns
    let n = 1;
    while (n < stem.length && stem[n].x === stem[n - 1].x + 1) n++;
    const mid = stem[Math.floor((n - 1) / 2)];
    drips.push([(mid.x + 0.5) / W, 1 - (mid.y + y0 + 1) / H]);
  }
  map.userData.drips = drips;
  // the rows the text covers on the pane (v from, to): the frost is calmer behind the words (ICE.calm)
  map.userData.band = [0.5 - shiftPx / H - total / 2 / H, 0.5 - shiftPx / H + total / 2 / H];
  return { map, words, shift: (-shiftPx / W) * (DOOR_W - 2 * FRAME) };
}

// ---------------------------------------------------------------- glass
/** wiped letters (ch3 WIPE / END): the wet rim the finger leaves: how far outside the stroke the pushed fog piles
 *  (m on the pane), how much denser than the fog it is, how bright its beads are, how much inside light it scatters */
export const WIPE_EDGE = { reach: 0.006, dense: 1.35, beads: 0.9, rimGlow: 0.35 };
/** wiped letters: the stroke shows the case's dark interior, not the lit cone and pedestal behind it, so every
 *  letter reads in one deep tone (ch3's last line). `veil` 0 = clear glass (the old look, or `&wipeveil=0`), 1 = solid */
export const WIPE_VEIL = { order: 9, veil: 0.985, color: [0.05, 0.075, 0.18] as [number, number, number] };
const VEIL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('wipeveil') !== '0';
const BAND_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lyricband') !== '0';
/** ICE (sweep 10 round 3): the frost on every door's glass as real frost on cold glass, photographed: fern crystals
 *  growing in from the frame and the bottom seal, a bank of rime low on the pane, crystal grain at two sizes, sparkle
 *  points fixed to the glass (no time term), the shop reflected in the pane, and on a wiped pane a lit wet edge
 *  round each stroke and beads of melt running from two of them. `&ice=0` shows the old flat haze. Every line is
 *  faded to its mean before it gets finer than a pixel, so far doors don't shimmer. */
export const ICE = {
  /** fern lines (m on the pane): the stem's and a barb's half width, the barbs' spacing along a stem */
  stem: 0.0011, barbW: 0.0007, barb: 0.0024,
  /** how solid the ferns, the bank of rime low on the pane and the ferns across a fogged pane are (0..1) */
  fern: 0.92, rime: 0.9, inner: 0.9,
  /** the soft haze behind the growing front: at the front, and added deep behind it (the old look: 0.38, 0.3) */
  haze: [0.26, 0.26],
  /** the rime bank's height (m): always there, per metre of frost reach, on a fully fogged pane */
  bank: [0.015, 0.55, 0.11],
  /** frost from the bottom seal reaches this much further than from the other edges */
  seal: 0.35,
  /** a fully fogged pane's mist between its crystals (1 = the old solid white) */
  mist: 0.7,
  /** crystal grain: platelets about 12 mm and grains about 3.5 mm across (each one's brightness swing) */
  grain: [0.26, 0.2],
  /** sparkle points fixed to the glass: the share of the 4 mm cells that hold one, how bright */
  sparkle: { share: 0.008, gain: 1.1 },
  /** how much of the shop's light the crystals (ferns, rime) scatter back: what makes them white on the mist */
  lit: 0.3, litInner: 0.6, litMist: 0.06,
  /** the shop reflected in the pane (the facing doors' lit shelves, the ceiling tubes): at a square-on view, the
   *  most at a glancing one, its gain (0 = off) */
  refl: { base: 0.045, max: 0.3, gain: 1, bars: 0.25, behindWords: 0.3 },
  /** a wiped stroke's wet edge: how bright the lit (upper left) side of the pushed-up frost is */
  wet: 0.5,
  /** crystal letters (choruses 1 and 2): how solid the crystals that fringe out of each stroke are */
  fringe: 0.6,
  /** behind the written words the feathers are this much fainter (wiped letters, crystal letters) and the mist
   *  this much more even, so the words read at least as well as on the old flat haze */
  calm: { wipe: 0.6, crystal: 0.6, mist: 0.1 },
  /** the read-along's rows (fractions of the frame's height: centre, half height, soft edge): on every door the
   *  crystals there keep only this share of their body and scatter no light, and nothing is mirrored, so the
   *  sung line never stands on a brighter or busier ground than the old haze gave it. `softFog`: the soft edge on
   *  a pane fogged right over (fog above 0.7: there `soft` drew a straight seam across the door at four fifths
   *  of the frame; `&lyricband=0` shows it) */
  lyric: { row: 0.875, half: 0.065, soft: 0.035, softFog: BAND_ON ? 0.18 : 0.035, keep: 0.3 },
  /** crystal letters: the case behind them is this much dimmer (the dark cold interior the words stand on) */
  letterCase: 0.65,
  /** the written letters' body (crystal letters, and what a wiped stroke leaves): its mean density, soft clouds
   *  of thicker and thinner frost (their swing, how many to a metre), and the crystal grain's swing at the frost's
   *  own two sizes. `&frostfill=0` = the old fill (square blocks of value noise, about 6 mm) */
  letter: { body: 0.9, cloud: 0.1, cloudFreq: 31, grain: [0.07, 0.1] },
  /** a pane frosted right over (DoorState.dense = 1): the mist between its feathers, how opaque it gets (the plain
   *  fog stops at 0.92 and still shows hard shapes behind it), and its tint (the cold of the case inside) */
  dense: { mist: 0.97, alpha: 0.992, tint: [0.8, 0.88, 1.0] as [number, number, number] },
};
/** the beads of melt that run down from the wiped letters (the last chorus): under which strokes (fractions of the
 *  pane's width; the nearest upright stroke of the text's last line is found in the drawn letters, so it holds in
 *  every language), how far each runs (m), the track's half width and the bead's half size (m) */
export const ICE_DRIP = { at: [0.3, 0.7], len: [0.085, 0.05], halfW: 0.0015, head: [0.0034, 0.005] };
/** ICE3 (sweep 10 round 8): the frost at three scales, so a pane no longer reads as one feather stencilled over and
 *  over. `&ice3=0` shows round 3's frost. Nothing here has a time term.
 *  On a pane fogged over (the grey door of chorus 1, the AI's door of chorus 3) the sprays come in three layers:
 *  `long` (a few long ferns), `mid` (the branching between them) and `fine` (a dense small rime that stays within
 *  `fine.reach` m of the frame). Each layer: its seeds' grid (`cell`, m), the ferns' length as a share of the cell
 *  (`len`), the share of cells that hold a spray (`keep`), and how solid a spray is, from its faintest to its fullest
 *  (`solid`); `fine.amt` scales that layer. `middle`: what is left of the long and mid layers at the pane's middle
 *  (1 = even all over), eased in between `middleFrom` m from the frame.
 *  On every door: `edgeRime`, a dense grainy rime right at the seal (its width in m: always, and per metre of the
 *  frost's reach; how solid), and `edgeFern`, the frame's ferns no longer of one length and one weight (the shortest
 *  and the spread of their length as shares of the reach, the faintest one's solidity). */
export const ICE3 = {
  long: { cell: 0.4, len: 0.8, keep: 0.6, solid: [0.85, 1.0] },
  mid: { cell: 0.17, len: 0.85, keep: 0.8, solid: [0.5, 1.0] },
  fine: { cell: 0.055, len: 0.9, keep: 0.85, solid: [0.35, 0.8], reach: 0.22, amt: 0.75 },
  middle: 0.8,
  middleFrom: [0.06, 0.3],
  edgeRime: { w: [0.012, 0.05], amt: 0.85 },
  edgeFern: { min: 0.3, spread: 0.95, faint: 0.5 },
};
const ICE3_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('ice3') !== '0';
const ICE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('ice') !== '0';
const FILL_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('frostfill') !== '0';
const f4 = (x: number) => x.toFixed(4);
const GLASS_PARS = /* glsl */ `
  uniform float uFog, uFrost, uGlowAmt, uReveal, uWriteOn, uWipe, uTime, uSeed, uShop, uDripT, uDense;
  uniform vec4 uShade;
  uniform vec3 uShadeAmt;
  uniform vec4 uHalo;
  uniform vec3 uHaloCol;
  uniform vec3 uGlowCol;
  uniform vec4 uDrip[2];
  uniform vec2 uBand;
  uniform sampler2D uWrite;
  varying vec2 vGUv;
  varying vec3 vGAisle, vGNrm, vGCam;
  varying vec4 vGClip;
  ${NOISE}
  vec2 gcell(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 9.0; float id = 0.0;
    for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ vec2 o = vec2(float(x), float(y));
      vec2 h = vec2(hash12(i+o), hash12(i+o+7.3)); vec2 r = o + h - f; float dd = dot(r,r);
      if(dd < d){ d = dd; id = hash12(i+o+1.9); } }
    return vec2(sqrt(d), id); }
  // one frost feather: p from its root (m), dir its growth direction, L its length, h its seed, px the pixel's size
  // on the pane (m). A stem, barbs leaving it at about 52 degrees on alternating sides, sub-barbs along each barb.
  float fern(vec2 p, vec2 dir, float L, float h, float px){
    if (L < 0.004) return 0.0;
    float s = dot(p, dir);
    float c = dot(p, vec2(-dir.y, dir.x));
    float x = s / L;
    c += (fract(h * 7.31) - 0.5) * 0.6 * s * x;
    float ac = abs(c);
    if (x < -0.01 || x > 1.0 || ac > 0.27 * L) return 0.0;
    float sd = c > 0.0 ? 1.0 : 0.0;
    float w0 = max(${f4(ICE.stem)}, 0.75 * px);
    float r = smoothstep(w0, w0 * 0.25, ac) * (0.55 + 0.45 * ${f4(ICE.stem)} / w0) * smoothstep(1.0, 0.9, x);
    float P = ${f4(ICE.barb)} * (0.8 + 0.7 * fract(h * 13.7));
    float sb = s - ac * 0.78;
    float kf = sb / P + sd * 0.5;
    float k = floor(kf);
    float hb = hash12(vec2(k, h * 91.0 + sd * 3.0));
    float xb = clamp((k + 0.5 - sd * 0.5) * P / L, 0.0, 1.0);
    float blen = 0.25 * L * 2.6 * sqrt(xb) * (1.0 - xb) * (0.5 + 0.5 * hb) / 0.79;
    float e = (fract(kf) - 0.5) * P * 0.79;
    float tb = ac / 0.79;
    float inb = step(0.0, sb) * smoothstep(blen, blen * 0.8, tb);
    float w1 = max(${f4(ICE.barbW)}, 0.75 * px);
    float barb = smoothstep(w1, w1 * 0.25, abs(e)) * (0.55 + 0.45 * ${f4(ICE.barbW)} / w1);
    float P2 = P * 0.4;
    float ae = abs(e);
    float sb2 = tb - ae * 0.78;
    float g2 = (fract(sb2 / P2 + (e > 0.0 ? 0.5 : 0.0)) - 0.5) * P2 * 0.79;
    float len2 = 0.42 * P * (1.0 - tb / max(blen, 1e-4));
    float w2 = max(${f4(ICE.barbW * 0.75)}, 0.75 * px);
    float sub = smoothstep(w2, w2 * 0.25, abs(g2)) * step(0.0, sb2) * smoothstep(len2, len2 * 0.7, ae / 0.79) * smoothstep(P2 * 0.9, P2 * 0.4, px) * 0.7;
    // further away than its lines can be drawn, a feather is its mean: a soft pale blade
    return max(r, inb * mix(0.55, max(barb, sub), smoothstep(P * 0.8, P * 0.3, px)));
  }
  // the feathers rooted along one edge: uu along it (m), d in from it (m), g the frost's reach (m)
  float edgeFerns(float uu, float d, float g, float seed, float px){
    float r = 0.0;
    float i0 = floor(uu / 0.08);
    for (int j = -3; j <= 3; j++) {
      float i = i0 + float(j);
      float h1 = hash12(vec2(i, seed)), h2 = hash12(vec2(i, seed + 3.7)), h3 = hash12(vec2(i, seed + 8.1));
      float tilt = (h2 - 0.5) * 1.05;
      ${
        ICE3_ON
          ? `float L = min(g * (${f4(ICE3.edgeFern.min)} + ${f4(ICE3.edgeFern.spread)} * h3 * h3), 0.26);
      float wt = mix(${f4(ICE3.edgeFern.faint)}, 1.0, fract(h2 * 7.13 + h3));`
          : `float L = min(g * (0.45 + 0.65 * h3), 0.24);
      float wt = 0.75 + 0.25 * h2;`
      }
      r = max(r, fern(vec2(uu - (i + 0.5 + (h1 - 0.5) * 0.7) * 0.08, d), vec2(sin(tilt), cos(tilt)), L, h1, px) * wt);
    }
    i0 = floor(uu / 0.035);
    for (int j = -1; j <= 1; j++) {
      float i = i0 + float(j);
      float h1 = hash12(vec2(i, seed + 40.0)), h2 = hash12(vec2(i, seed + 43.7)), h3 = hash12(vec2(i, seed + 48.1));
      float tilt = (h2 - 0.5) * 0.6;
      float L = min(g * (0.2 + 0.35 * h3), 0.07);
      r = max(r, fern(vec2(uu - (i + 0.5 + (h1 - 0.5) * 0.7) * 0.035, d), vec2(sin(tilt), cos(tilt)), L, h1 + 0.37, px) * 0.8);
    }
    return r;
  }
  // ICE3: one layer of sprays on a fogged pane. Seeds on a grid of cs metres; keep = the share of cells that hold a
  // spray; each spray has its own size and its own solidity (lo..hi)
  float sprayLayer(vec2 qp, float cs, float lenK, float keep, float lo, float hi, float amt, float seed, float px){
    vec2 b = floor(qp / cs - 0.5);
    float r = 0.0;
    for (int a = 0; a < 2; a++) for (int c = 0; c < 2; c++) {
      vec2 id = b + vec2(float(a), float(c));
      if (hash12(id + seed + 14.2) > keep) continue;
      float h1 = hash12(id + seed), h2 = hash12(id + seed + 5.3), h3 = hash12(id + seed + 9.9);
      float sz = mix(0.55, 1.0, hash12(id + seed + 21.7));
      float sol = mix(lo, hi, hash12(id + seed + 27.1));
      vec2 n = (id + 0.5 + (vec2(h1, h2) - 0.5) * 0.7) * cs;
      for (int k = 0; k < 3; k++) {
        float kk = float(k) - 1.0;
        float an = h3 * 6.2832 + kk * (0.5 + 0.35 * h2) + (hash12(id + float(k) * 1.7 + seed) - 0.5) * 0.3;
        float L = cs * lenK * sz * (kk == 0.0 ? 0.55 + 0.25 * h1 : 0.3 + 0.3 * hash12(id + float(k) * 4.1 + seed + 2.0)) * amt;
        r = max(r, fern(qp - n, vec2(cos(an), sin(an)), L, fract(h1 + float(k) * 0.31), px) * sol);
      }
    }
    return r;
  }
  // ICE3: the three layers; edgeD = how far in from the frame (m)
  float innerFerns3(vec2 qp, float amt, float seed, float px, float edgeD){
    float midK = mix(${f4(ICE3.middle)}, 1.0, smoothstep(${f4(ICE3.middleFrom[1])}, ${f4(ICE3.middleFrom[0])}, edgeD));
    float r = sprayLayer(qp, ${f4(ICE3.long.cell)}, ${f4(ICE3.long.len)}, ${f4(ICE3.long.keep)}, ${f4(ICE3.long.solid[0])}, ${f4(ICE3.long.solid[1])}, amt, seed + 61.0, px) * midK;
    r = max(r, sprayLayer(qp, ${f4(ICE3.mid.cell)}, ${f4(ICE3.mid.len)}, ${f4(ICE3.mid.keep)}, ${f4(ICE3.mid.solid[0])}, ${f4(ICE3.mid.solid[1])}, amt, seed, px) * midK);
    float near = smoothstep(${f4(ICE3.fine.reach)}, ${f4(ICE3.fine.reach * 0.15)}, edgeD);
    if (near > 0.01) r = max(r, sprayLayer(qp, ${f4(ICE3.fine.cell)}, ${f4(ICE3.fine.len)}, ${f4(ICE3.fine.keep)}, ${f4(ICE3.fine.solid[0])}, ${f4(ICE3.fine.solid[1])}, amt, seed + 83.0, px) * near * ${f4(ICE3.fine.amt)});
    return r;
  }
  // a fogged pane: sprays of feathers from seeds all over it (a long middle one, a shorter one fanned to each side)
  float innerFerns(vec2 qp, float amt, float seed, float px){
    const float cs = 0.17;
    vec2 b = floor(qp / cs - 0.5);
    float r = 0.0;
    for (int a = 0; a < 2; a++) for (int c = 0; c < 2; c++) {
      vec2 id = b + vec2(float(a), float(c));
      float h1 = hash12(id + seed), h2 = hash12(id + seed + 5.3), h3 = hash12(id + seed + 9.9);
      vec2 n = (id + 0.5 + (vec2(h1, h2) - 0.5) * 0.7) * cs;
      for (int k = 0; k < 3; k++) {
        float kk = float(k) - 1.0;
        float an = h3 * 6.2832 + kk * (0.5 + 0.35 * h2) + (hash12(id + float(k) * 1.7 + seed) - 0.5) * 0.3;
        float L = cs * (kk == 0.0 ? 0.55 + 0.25 * h1 : 0.3 + 0.3 * hash12(id + float(k) * 4.1 + seed + 2.0)) * amt;
        r = max(r, fern(qp - n, vec2(cos(an), sin(an)), L, fract(h1 + float(k) * 0.31), px));
      }
    }
    return r;
  }
  // what the pane mirrors: the facing wall's lit doors with their shelf lights, the ceiling's two tube rows, the floor
  vec3 shopRefl(vec3 ro, vec3 rd, float sx){
    float tw = rd.x * sx < -1e-3 ? (-sx * ${f4(AISLE_W / 2)} - ro.x) / rd.x : 1e5;
    float tc = rd.y > 1e-3 ? (${f4(CEIL_Y - 0.07)} - ro.y) / rd.y : 1e5;
    float tf = rd.y < -1e-3 ? -ro.y / rd.y : 1e5;
    if (tc < tw && tc < tf) {
      vec3 p = ro + rd * tc;
      return vec3(0.86, 0.94, 1.0) * (0.1 + 2.0 * smoothstep(0.17, 0.1, abs(abs(p.x) - 0.55)));
    }
    if (tw < tf) {
      vec3 p = ro + rd * tw;
      float cz = fract((-p.z - ${f4(Z0)}) / ${f4(DOOR_W)}) * ${f4(DOOR_W)};
      float ez = min(cz, ${f4(DOOR_W)} - cz) - ${f4(FRAME)};
      float ey = min(p.y - ${f4(DOOR_Y + FRAME)}, ${f4(DOOR_Y + DOOR_H - FRAME)} - p.y);
      float pane = smoothstep(0.0, 0.015, ez) * smoothstep(0.0, 0.015, ey);
      float bar = smoothstep(0.1, 0.04, abs(fract((p.y - ${f4(SHELF_Y0)}) / ${f4(SHELF_DY)}) - 0.93));
      return vec3(0.8, 0.92, 1.0) * pane * (0.5 + ${f4(ICE.refl.bars)} * bar) + vec3(0.02);
    }
    return vec3(0.1, 0.09, 0.12);
  }
`;

/** the ICE look's glass (replaces the old haze's chunk; the same uniforms drive it) */
const ICE_FRAG = /* glsl */ `#include <map_fragment>
        vec2 q = vGUv;
        vec2 asp = vec2(${(DOOR_W - 2 * FRAME).toFixed(3)}, ${(DOOR_H - 2 * FRAME).toFixed(3)});
        vec2 qp = q * asp;           // metres on the pane
        float px = max(length(dFdx(qp)), length(dFdy(qp)));   // one pixel's size on the pane (m)
        float dx = min(qp.x, asp.x - qp.x);
        float dy = min(qp.y, asp.y - qp.y);
        float edgeD = min(dx, dy);
        float n1 = fbm3(vec3(qp * 3.0, uSeed));
        // crystal grain at two sizes, each faded before it gets finer than a pixel
        vec2 gA = gcell(qp * 85.0 + uSeed);
        vec2 gB = gcell(qp * 290.0 + 3.0);
        float grain = 1.0 + smoothstep(0.012, 0.004, px) * (gA.y - 0.5) * ${f4(ICE.grain[0])} + smoothstep(0.0034, 0.0012, px) * (gB.y - 0.5) * ${f4(ICE.grain[1])};
        // condensation mist: thicker low on the pane and near the frame
        float fogF = clamp(uFog * (0.75 + 0.35 * n1) + uFog * 0.25 * smoothstep(0.6, 0.0, qp.y) + uFog * 0.3 * smoothstep(0.12, 0.0, edgeD), 0.0, 1.0);
        vec2 c = gcell(qp * 150.0);
        float bead = smoothstep(0.3, 0.2, c.x) * step(0.55, c.y) * smoothstep(0.05, 0.5, uFog) * 0.25 * smoothstep(0.005, 0.002, px);
        float speck = smoothstep(0.1, 0.0, gcell(qp * 150.0 + vec2(0.06, -0.06)).x) * bead * 2.0;
        // the soft haze behind the frost's front (it grows in from the frame, the corners lead)
        float kc = 0.035;
        float d = -kc * log(exp(-dx / kc) + exp(-dy / kc));
        bool side = dx < dy;
        float eid = side ? (qp.x < asp.x - qp.x ? 0.0 : 1.0) : (qp.y < asp.y - qp.y ? 2.0 : 3.0);
        float u = (side ? qp.y : qp.x) + eid * 5.31;
        float lobes = fbm3(vec3(u * 9.0, d * 4.0, uSeed + 2.0)) - 0.5;
        float fronds = vnoise(vec3(u * 32.0, d * 6.0, uSeed + 5.0)) - 0.5;
        float ig = uFrost * 0.6;      // the frost's reach from the frame (m)
        float front = ig - d + 0.07 * lobes + 0.035 * fronds;
        float cover = smoothstep(-0.004, 0.045, front);
        float haze = cover * (${f4(ICE.haze[0])} + ${f4(ICE.haze[1])} * smoothstep(0.0, 0.18, front)) * grain;
        // the read-along's rows of the frame (0 outside, 1 inside)
        float lyrSoft = mix(${f4(ICE.lyric.soft)}, ${f4(ICE.lyric.softFog)}, smoothstep(0.7, 0.95, uFog));
        float lyr = smoothstep(${f4(ICE.lyric.half)} + lyrSoft, ${f4(ICE.lyric.half)}, abs(0.5 - 0.5 * vGClip.y / vGClip.w - ${f4(ICE.lyric.row)}));
        float lyrK = 1.0 - ${f4(1 - ICE.lyric.keep)} * lyr;
        // behind the written words the frost is calmer
        float calmB = uWriteOn * smoothstep(uBand.x - 0.03, uBand.x + 0.01, q.y) * smoothstep(uBand.y + 0.03, uBand.y - 0.01, q.y);
        float calm = calmB * mix(${f4(ICE.calm.crystal)}, ${f4(ICE.calm.wipe)}, uWipe);
        // fern crystals from the nearest side of the frame and from the top or the bottom seal (the seal's reach further)
        float lowE = qp.y < asp.y - qp.y ? 1.0 : 0.0;
        float igy = ig * (1.0 + ${f4(ICE.seal)} * lowE);
        float iF = 0.0;
        if (dx < min(ig * 1.4, 0.24) + 0.01) iF = edgeFerns(qp.y, dx, ig, uSeed + 11.0 + (qp.x < asp.x - qp.x ? 0.0 : 17.0), px);
        if (dy < min(igy * 1.4, 0.24) + 0.01) iF = max(iF, edgeFerns(qp.x, dy, igy, uSeed + 23.0 + lowE * 9.0, px));
        iF *= (1.0 - calm) * lyrK;
        // rime: a denser bank low on the pane, with a lumpy top
        float bank = ${f4(ICE.bank[0])} + ig * ${f4(ICE.bank[1])} + uFog * ${f4(ICE.bank[2])};
        float rl = fbm3(vec3(qp.x * 13.0, qp.y * 5.0, uSeed + 31.0)) - 0.5;
        float rime = smoothstep(bank, bank * 0.2, qp.y + rl * bank) * lyrK;
        // ICE3: a dense grainy rime right at the seal, its width lumpy along the frame
        float rimeW = (${f4(ICE3.edgeRime.w[0])} + ${f4(ICE3.edgeRime.w[1])} * ig) * (1.0 + 0.9 * lobes) * (1.0 + 0.5 * fronds);
        float rimeE = ${ICE3_ON ? '1.0' : '0.0'} * smoothstep(rimeW, rimeW * 0.25, d) * smoothstep(0.0, 0.03, ig) * (1.0 - calm) * lyrK;
        float frost = clamp(max(max(haze, iF * ${f4(ICE.fern)} * (0.75 + 0.25 * grain)), max(rime * ${f4(ICE.rime)}, rimeE * ${f4(ICE3.edgeRime.amt)}) * grain), 0.0, 0.96);
        // a fogged pane: mist between feathers that cover it
        float heavy = smoothstep(0.3, 0.8, uFog);
        float mist = fogF * mix(1.0, (${f4(ICE.mist)} + ${f4(ICE.calm.mist)} * calmB) * mix(grain, 1.0, 0.5 * calmB), heavy);
        // DoorState.shade: a thing behind the pane seen as a soft dark shape: the frost is thick over a soft oval round it
        // (its hard edges go) and the oval's middle is a little darker
        vec2 shD = (vGAisle.yz - uShade.xy) / max(uShade.zw, vec2(1e-3));
        float shR = length(shD);
        float shIn = smoothstep(1.7, 0.9, shR);
        float uDenseL = max(uDense, uShadeAmt.x * shIn);
        // frosted right over (uDense): the mist closes between the feathers
        mist = mix(mist, max(mist, fogF * ${f4(ICE.dense.mist)} * (0.94 + 0.06 * grain)), uDenseL);
        float innerRaw = uFog > 0.45 ? ${ICE3_ON ? 'innerFerns3(qp, smoothstep(0.45, 0.95, uFog), uSeed, px, edgeD)' : 'innerFerns(qp, smoothstep(0.45, 0.95, uFog), uSeed, px)'} * (1.0 - calm) * lyrK : 0.0;
        float inner = innerRaw * ${f4(ICE.inner)} * fogF;
        float thick = max(max(mist * (1.0 - bead * 0.8), frost), inner);
        float crystal = max(max(max(iF, rime), rimeE), innerRaw * ${f4(ICE.litInner)});
        // sparkle points: fixed to the glass, one in a few cells, each at least a pixel across
        vec2 sg = qp * 240.0;
        vec2 si = floor(sg);
        float shh = hash12(si + uSeed);
        float sr = max(0.1, 0.9 * px * 240.0);
        float glassSpark = step(${f4(1 - ICE.sparkle.share)}, shh) * smoothstep(sr, sr * 0.3, length(fract(sg) - 0.25 - 0.5 * vec2(hash12(si + 3.1), hash12(si + 7.7))))
          * smoothstep(0.0034, 0.0013, px) * (0.4 + 0.6 * fract(shh * 977.0)) * smoothstep(0.2, 0.6, thick) * (0.25 + 0.75 * crystal) * ${f4(ICE.sparkle.gain)};
        // the writing (letters of crystal, or wiped through the frost), revealed in order
        vec4 wt = texture2D(uWrite, q);
        float wm = wt.a * uWriteOn;
        float rev = smoothstep(uReveal + 0.006, uReveal - 0.006, wt.g) * step(0.0005, uReveal);
        ${
          FILL_ON
            ? `// the letters' body: frost at the frost's own grain (soft clouds turned off the pane's axes, platelets,
        // grains; each faded before it is finer than a pixel), never a lattice of squares
        vec2 lq = mat2(0.8, -0.6, 0.6, 0.8) * qp;
        float lcloud = (fbm3(vec3(lq * ${f4(ICE.letter.cloudFreq)}, 2.4)) - 0.47) * smoothstep(0.02, 0.006, px);
        float lgrain = smoothstep(0.012, 0.004, px) * (gA.y - 0.5) * ${f4(ICE.letter.grain[0])} + smoothstep(0.0034, 0.0012, px) * (gB.y - 0.5) * ${f4(ICE.letter.grain[1])};
        float letters = wm * rev * clamp(${f4(ICE.letter.body)} + ${f4(ICE.letter.cloud)} * 2.0 * lcloud + lgrain, 0.0, 1.0);`
            : 'float letters = wm * rev * (0.8 + 0.2 * vnoise(vec3(qp * 160.0, 2.0)));'
        }
        // eight taps round the point: how near a stroke's edge it is, and which way that edge faces
        float lb = 0.0;
        vec2 lg = vec2(0.0);
        if (uWriteOn > 0.001 && uReveal > 0.0005) {
          vec2 rr = vec2(${WIPE_EDGE.reach.toFixed(4)}) / asp;
          for (int k = 0; k < 8; k++) {
            float a = float(k) * 0.7853982;
            vec4 s8 = texture2D(uWrite, q + rr * vec2(cos(a), sin(a)));
            // (a stroke's soft edge pixels carry an unreliable order in green: only its solid part counts,
            // or the words still to come show as ghost outlines)
            float v8 = smoothstep(0.3, 0.7, s8.a) * smoothstep(uReveal + 0.006, uReveal - 0.006, s8.g);
            lb += v8;
            lg += v8 * vec2(cos(a), sin(a));
          }
          lb *= uWriteOn / 8.0;
        }
        // crystal letters: small crystals fringe out of each stroke
        float fringe = (1.0 - uWipe) * smoothstep(0.03, 0.45, lb) * (1.0 - letters) * smoothstep(0.35, 0.6, gB.y + 0.4 * (gA.y - 0.5)) * ${f4(ICE.fringe)};
        float white = max(max(thick, fringe), letters * (1.0 - uWipe));
        // WIPED letters: each stroke is clear glass; the frost it pushed aside piles up in a rim just outside it
        // (denser, beaded, its upper left side catching the light), and a few drops stay inside the stroke
        float wiped = uWipe * letters;
        float rim = uWipe * smoothstep(0.03, 0.4, lb) * (1.0 - smoothstep(0.15, 0.6, letters));
        float glassHl = 0.0;
        // beads of melt run down from two strokes (ICE_DRIP): a clear track, a bead with a highlight at its head
        float drip = 0.0;
        if (uWipe > 0.5) {
          white = max(white, clamp(fogF * ${WIPE_EDGE.dense.toFixed(3)} + 0.08, 0.0, 1.0) * rim);
          vec2 rc = gcell(qp * 230.0 + 1.7);
          speck += smoothstep(0.34, 0.16, rc.x) * step(0.35, rc.y) * rim * ${WIPE_EDGE.beads.toFixed(3)};
          vec2 dc = gcell(qp * 95.0 + 3.1);
          speck += smoothstep(0.22, 0.1, dc.x) * step(0.82, dc.y) * wiped * ${(WIPE_EDGE.beads * 0.6).toFixed(3)};
          glassHl = rim * smoothstep(0.1, 0.9, dot(-lg / max(length(lg), 1e-4), vec2(-0.45, 0.89))) * ${f4(ICE.wet)};
          for (int k = 0; k < 2; k++) {
            vec4 dk = uDrip[k];
            float len = dk.z * uDripT;
            if (len > 0.0005) {
              float yy = (dk.y - q.y) * asp.y;
              float xx = (q.x - dk.x) * asp.x - 0.0016 * sin(yy * 90.0 + dk.w * 6.0) * smoothstep(0.0, 0.02, yy);
              float track = smoothstep(${f4(ICE_DRIP.halfW)}, ${f4(ICE_DRIP.halfW * 0.5)}, abs(xx)) * step(-0.006, yy) * step(yy, len)
                * (0.55 + 0.45 * smoothstep(0.3, 0.6, vnoise(vec3(yy * 260.0, dk.w * 9.0, 1.0))));
              vec2 hp = vec2(xx, yy - len);
              float head = smoothstep(1.0, 0.7, length(hp / vec2(${f4(ICE_DRIP.head[0])}, ${f4(ICE_DRIP.head[1])})));
              drip = max(drip, max(track, head));
              glassHl += smoothstep(0.0012, 0.0004, length(hp - vec2(-0.0011, -0.0019))) * 1.6 * uWriteOn
                + head * smoothstep(0.5, 1.0, length(hp / vec2(${f4(ICE_DRIP.head[0])}, ${f4(ICE_DRIP.head[1])}))) * step(0.0, hp.y) * 0.5 * uWriteOn;
            }
          }
          drip *= uWriteOn;
        }
        // a stroke that mists back over (the END) fills with plain mist: no crystals, no scattered light in it
        float stroke = uWipe * wt.a * rev;
        white = mix(white, min(white, mist * 0.9), stroke);
        white *= 1.0 - max(wiped, drip) * 0.97;
        // thin frost is a cold blue-white, thick crystals are white
        diffuseColor.rgb = mix(vec3(0.85, 0.93, 1.0), mix(vec3(0.9, 0.95, 1.0), vec3(1.0), smoothstep(0.5, 0.95, white)), white);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(${ICE.dense.tint.map(f4).join(', ')}), uDenseL * white);
        diffuseColor.rgb *= 1.0 - uShadeAmt.y * exp(-1.6 * dot(shD, shD));
        // clear glass is barely there; frost is near opaque (and opaque when frosted right over)
        diffuseColor.a = mix(0.06, mix(0.92, ${f4(ICE.dense.alpha)}, uDenseL), white) + speck * 0.4;
        // (shade.opaque: inside the oval nothing behind the pane passes at all)
        diffuseColor.a = mix(diffuseColor.a, 1.0, uShadeAmt.z * shIn);
        // WIPE_VEIL: the wiped stroke (and the melt's track) looks into the dark of the case (one tone per letter);
        // while the words mist back over (uWriteOn < 1) the stroke turns to frost, never to clear glass
        float veil = uWipe * max(smoothstep(0.05, 0.6, wt.a * rev), drip) * ${(VEIL_ON ? WIPE_VEIL.veil : 0).toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${WIPE_VEIL.color.map((x) => x.toFixed(3)).join(', ')}), veil * uWriteOn);
        diffuseColor.a = max(diffuseColor.a, veil);
        // the shop mirrored in the pane's outer face (kept out of the wiped strokes: they stay one deep tone)
        vec3 iV = normalize(vGAisle - vGCam);
        vec3 iN = normalize(vGNrm);
        if (dot(iN, iV) > 0.0) iN = -iN;
        float fres = min(${f4(ICE.refl.base)} + ${f4(1 - ICE.refl.base)} * pow(1.0 - clamp(-dot(iV, iN), 0.0, 1.0), 5.0), ${f4(ICE.refl.max)});
        vec3 glassRefl = shopRefl(vGAisle, reflect(iV, iN), vGAisle.x < 0.0 ? -1.0 : 1.0) * fres * uShop * ${f4(ICE.refl.gain)} * (1.0 - 0.85 * veil * uWriteOn) * (1.0 - ${f4(1 - ICE.refl.behindWords)} * calmB) * (1.0 - lyr);
        float glassIce = crystal * (1.0 - max(stroke, drip)) * (1.0 - letters * (1.0 - uWipe));
        float glassMist = white * heavy * (1.0 - stroke) * (1.0 - lyr);
        glassIce *= 1.0 - lyr;
        glassSpark *= 1.0 - lyr;
        glassHl *= uWriteOn;
        // a lit thing behind the frost: its soft glow, scattered in the frost (never in a wiped stroke)
        vec2 hd = (vGAisle.yz - uHalo.xy) / max(uHalo.z, 1e-3);
        float glassHalo = uHalo.w * exp(-dot(hd, hd)) * white * (1.0 - veil * uWriteOn) * (1.0 - lyr);
        float glassWhite = white; float glassLetters = letters; float glassSpeck = speck; float glassRim = rim;`;

function glassMaterial(env: THREE.Texture | undefined, seed: number, blank: THREE.Texture, aisleInv: { value: THREE.Matrix4 }) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#dff2ff',
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    envMapIntensity: 0.2,
    clearcoat: 0.2,
    clearcoatRoughness: 0.03,
    side: THREE.DoubleSide,
  });
  if (env) m.envMap = env;
  const u = {
    uFog: { value: 0.15 },
    uDense: { value: 0 },
    uHalo: { value: new THREE.Vector4(0, 0, 1, 0) },
    uShade: { value: new THREE.Vector4(0, 0, 1, 1) },
    uShadeAmt: { value: new THREE.Vector3(0, 0, 0) },
    uHaloCol: { value: new THREE.Color(1, 1, 1) },
    uFrost: { value: 0.1 },
    uGlowAmt: { value: 1 },
    uGlowCol: { value: new THREE.Color(IC.freezer) },
    uReveal: { value: 0 },
    uWriteOn: { value: 0 },
    uWipe: { value: 0 },
    uWrite: { value: blank },
    uTime: { value: 0 },
    uSeed: { value: seed },
    uShop: { value: 1 },
    uDripT: { value: 0 },
    uDrip: { value: [new THREE.Vector4(0.3, 0.4, 0, 0.2), new THREE.Vector4(0.7, 0.4, 0, 0.7)] },
    uBand: { value: new THREE.Vector2(0.4, 0.6) },
    uAisleInv: aisleInv,
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGUv; varying vec3 vGAisle, vGNrm, vGCam; varying vec4 vGClip; uniform mat4 uAisleInv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvGClip = gl_Position;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGUv = uv; vGAisle = (uAisleInv * modelMatrix * vec4(transformed, 1.0)).xyz; vGNrm = mat3(uAisleInv) * mat3(modelMatrix) * normal; vGCam = (uAisleInv * vec4(cameraPosition, 1.0)).xyz;',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLASS_PARS}`)
      .replace('#include <roughnessmap_fragment>', ICE_ON ? '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, glassWhite);' : '#include <roughnessmap_fragment>')
      .replace('#include <map_fragment>', ICE_ON ? ICE_FRAG : '#include <map_fragment>\n// (the old haze)')
      .replace(
        '#include <map_fragment>\n// (the old haze)',
        /* glsl */ `#include <map_fragment>
        vec2 q = vGUv;
        vec2 asp = vec2(${(DOOR_W - 2 * FRAME).toFixed(3)}, ${(DOOR_H - 2 * FRAME).toFixed(3)});
        vec2 qp = q * asp;           // metres on the pane
        float edgeD = min(min(qp.x, asp.x - qp.x), min(qp.y, asp.y - qp.y));
        float n1 = fbm3(vec3(qp * 3.0, uSeed));
        float n2 = vnoise(vec3(qp * 22.0, uSeed + 4.0));
        // condensation fog: thicker low on the pane and near the frame, breathing slightly
        float fogF = uFog * (0.75 + 0.35 * n1) + uFog * 0.25 * smoothstep(0.6, 0.0, qp.y) + uFog * 0.3 * smoothstep(0.12, 0.0, edgeD);
        fogF = clamp(fogF, 0.0, 1.0);
        // beads of condensation: small bright droplets in the fog (a highlight, never a dark hole)
        vec2 c = gcell(qp * 150.0);
        float bead = smoothstep(0.3, 0.2, c.x) * step(0.55, c.y) * smoothstep(0.05, 0.5, uFog) * 0.25;
        float speck = smoothstep(0.1, 0.0, gcell(qp * 150.0 + vec2(0.06, -0.06)).x) * bead * 2.0;
        // FROST (real freezer frost): a milky, low-contrast haze that grows in from the edges and
        // faster from the corners; its advancing front is feathery (fine fronds, a serrated edge);
        // behind the front, a fine granular crystal texture and tiny sparkles. No long strands.
        float dx = min(qp.x, asp.x - qp.x);
        float dy = min(qp.y, asp.y - qp.y);
        float kc = 0.035;
        float d = -kc * log(exp(-dx / kc) + exp(-dy / kc));          // smooth min: the corners lead
        bool side = dx < dy;
        float eid = side ? (qp.x < asp.x - qp.x ? 0.0 : 1.0) : (qp.y < asp.y - qp.y ? 2.0 : 3.0);
        float u = (side ? qp.y : qp.x) + eid * 5.31;                  // along the nearest edge
        // the front: broad lobes, fronds and a fine serration
        float lobes = fbm3(vec3(u * 9.0, d * 4.0, uSeed + 2.0)) - 0.5;
        float fronds = vnoise(vec3(u * 32.0, d * 6.0, uSeed + 5.0)) - 0.5;
        float serr = vnoise(vec3(u * 110.0, d * 30.0, uSeed + 9.0)) - 0.5;
        float front = uFrost * 0.6 - d + 0.07 * lobes + 0.035 * fronds + 0.01 * serr;
        float cover = smoothstep(-0.004, 0.045, front);
        // crystal grain: small facets, each a touch brighter or dimmer (soft, never lines)
        vec2 gc = gcell(qp * 130.0 + 0.4 * vec2(fbm3(vec3(qp * 9.0, uSeed)), fbm3(vec3(qp * 9.0, uSeed + 4.0))));
        float grain = 0.88 + 0.12 * gc.y + 0.05 * smoothstep(0.35, 0.0, gc.x);
        // feathers: short fronds standing across the edge, only in a band at the growing front
        float band = exp(-pow((front - 0.018) / 0.02, 2.0));
        float feather = smoothstep(0.58, 0.82, vnoise(vec3(u * 160.0, d * 38.0, uSeed + 11.0))) * band;
        // milky haze, denser further behind the front (nearer the frame)
        float haze = cover * (0.38 + 0.3 * smoothstep(0.0, 0.18, front)) * grain + 0.18 * feather * cover;
        float frost = clamp(haze, 0.0, 0.85);
        // sparkles: a few tiny crystals catching the light
        vec2 sg = qp * 520.0;
        float sh = hash12(floor(sg) + uSeed);
        float sp = step(0.9965, sh) * smoothstep(0.42, 0.1, length(fract(sg) - 0.5)) * cover;
        speck += sp * 1.5;
        // frost writing (letters of crystal), revealed in order
        vec4 wt = texture2D(uWrite, q);
        float wm = wt.a * uWriteOn;
        float rev = smoothstep(uReveal + 0.006, uReveal - 0.006, wt.g) * step(0.0005, uReveal);
        float letters = wm * rev * (0.8 + 0.2 * vnoise(vec3(qp * 160.0, 2.0)));
        float white = max(max(fogF * (1.0 - bead * 0.8), frost), letters * (1.0 - uWipe));
        // WIPED letters (a finger through a misted pane): each stroke is clear glass onto the lit case behind; the
        // fog it pushed aside piles up in a wet rim just outside the stroke (denser, beaded, catching the light),
        // and a few drops stay inside the clear stroke (WIPE_EDGE: rim reach, density, beads)
        float wiped = uWipe * letters;
        float rim = 0.0;
        if (uWipe > 0.5) {
          vec2 rr = vec2(${WIPE_EDGE.reach.toFixed(4)}) / asp;
          float lb = 0.0;
          for (int k = 0; k < 8; k++) {
            float a = float(k) * 0.7853982;
            vec4 s8 = texture2D(uWrite, q + rr * vec2(cos(a), sin(a)));
            lb += s8.a * smoothstep(uReveal + 0.006, uReveal - 0.006, s8.g);
          }
          lb *= uWriteOn * step(0.0005, uReveal) / 8.0;
          rim = smoothstep(0.03, 0.4, lb) * (1.0 - smoothstep(0.15, 0.6, letters));
          white = max(white, clamp(fogF * ${WIPE_EDGE.dense.toFixed(3)} + 0.08, 0.0, 1.0) * rim);
          vec2 rc = gcell(qp * 230.0 + 1.7);
          speck += smoothstep(0.34, 0.16, rc.x) * step(0.35, rc.y) * rim * ${WIPE_EDGE.beads.toFixed(3)};
          vec2 dc = gcell(qp * 95.0 + 3.1);
          speck += smoothstep(0.22, 0.1, dc.x) * step(0.82, dc.y) * wiped * ${(WIPE_EDGE.beads * 0.6).toFixed(3)};
        }
        white *= 1.0 - wiped * 0.97;
        diffuseColor.rgb = mix(vec3(0.85, 0.93, 1.0), vec3(0.97, 0.99, 1.0), white);
        // clear glass is barely there; fog and frost are near opaque
        diffuseColor.a = mix(0.06, 0.9, white) + speck * 0.4;
        // WIPE_VEIL: the wiped stroke looks into the dark of the case (one tone per letter)
        // while the words mist back over (uWriteOn < 1) the stroke turns to fog, never to clear glass
        float veil = uWipe * smoothstep(0.05, 0.6, wt.a * rev) * ${(VEIL_ON ? WIPE_VEIL.veil : 0).toFixed(3)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${WIPE_VEIL.color.map((x) => x.toFixed(3)).join(', ')}), veil * uWriteOn);
        diffuseColor.a = max(diffuseColor.a, veil);
        float glassWhite = white; float glassLetters = letters; float glassSpeck = speck; float glassRim = rim;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        // the fog and frost are lit from inside the freezer (light scattering in the haze)
        totalEmissiveRadiance += uGlowCol * uGlowAmt * (glassWhite * 0.25 + glassSpeck * 0.5);
        totalEmissiveRadiance += vec3(1.0) * glassLetters * (0.9 + 0.6 * uGlowAmt) * (1.0 - uWipe);
        totalEmissiveRadiance += uGlowCol * uGlowAmt * glassRim * ${WIPE_EDGE.rimGlow.toFixed(3)};
        ${ICE_ON ? `totalEmissiveRadiance += vec3(0.9, 0.96, 1.0) * (glassSpark + glassHl + (glassIce * ${f4(ICE.lit)} + glassMist * ${f4(ICE.litMist)}) * uShop) + glassRefl + uHaloCol * glassHalo;` : ''}`,
      );
  };
  return m;
}

// ---------------------------------------------------------------- interior light lookup
const DOOR_LOOKUP = (n: number) => /* glsl */ `
  uniform vec4 uDoorL[${n}]; uniform vec4 uDoorR[${n}]; uniform vec4 uTintL[${n}]; uniform vec4 uTintR[${n}]; uniform mat4 uAisleInv;
  vec4 tintAt(vec3 p){
    float fi = floor((-p.z - ${Z0.toFixed(3)}) / ${DOOR_W.toFixed(3)});
    int i = int(clamp(fi, 0.0, ${(n - 1).toFixed(1)}));
    return p.x < 0.0 ? uTintL[i] : uTintR[i];
  }
  // a door's shelf flag at height y: 0 bare, 0.5 shelves without tubs, 1 stocked; 2 + h: stocked above h only
  float shelfA(vec4 dd, float y){ return dd.a >= 1.5 ? step(dd.a - 2.0, y) : dd.a; }
  vec4 doorAt(vec3 p){
    float fi = floor((-p.z - ${Z0.toFixed(3)}) / ${DOOR_W.toFixed(3)});
    int i = int(clamp(fi, 0.0, ${(n - 1).toFixed(1)}));
    return p.x < 0.0 ? uDoorL[i] : uDoorR[i];
  }
`;

// ---------------------------------------------------------------- the cold fog
const FOG_N = 110;
class FogOut {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.ShaderMaterial;
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpenT: { value: 0 },
        uAmt: { value: 0 },
        uOrigin: { value: new THREE.Vector3() },
        uOut: { value: new THREE.Vector3(1, 0, 0) },
        uAlong: { value: new THREE.Vector3(0, 0, -1) },
        uCol: { value: new THREE.Color(IC.freezer) },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uOpenT, uAmt; uniform vec3 uOrigin, uOut, uAlong;
        varying vec2 vUv; varying float vA; varying float vSeed; varying float vLit;
        float h(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }
        void main(){
          vUv = uv; vSeed = aSeed;
          float life = 3.2;
          float since = uTime - uOpenT;
          // a puff every few hundredths of a second, each living 'life' seconds (continuous while open)
          float birth = aSeed * life;
          float age = since - birth;
          float k = floor(age / life);
          age = age - k * life;
          float valid = step(0.0, since - birth);
          float u = age / life;
          // cold air spills from the lower part of the opening, falls and rolls out along the floor
          float sy = mix(0.15, 1.5, h(aSeed*3.1 + k*7.7));
          float sz = (h(aSeed*5.3 + k*1.3) - 0.5) * ${(DOOR_W * 0.9).toFixed(3)};
          vec3 p = uOrigin + uAlong * sz;
          p.y = sy;
          float outD = 0.35 * age + 0.5 * (1.0 - exp(-age * 1.6)) * (0.6 + 0.8*h(aSeed*9.1));
          p += uOut * outD;
          p.y = max(0.05 + 0.12*h(aSeed*2.2), sy - 0.55 * age * age);
          p += uAlong * (h(aSeed*4.4 + k) - 0.5) * age * 0.9;
          float size = 0.25 + 0.85 * u + 0.25 * h(aSeed*8.8);
          vA = valid * uAmt * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.55, 1.0, u)) * (0.35 + 0.65*h(aSeed*6.6));
          vLit = exp(-outD * 1.2);
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          float ang = h(aSeed*11.1) * 6.283 + age * (h(aSeed*12.2) - 0.5);
          vec2 cr = vec2(cos(ang), sin(ang));
          vec2 off = position.xy * size;
          mv.xy += vec2(off.x*cr.x - off.y*cr.y, off.x*cr.y + off.y*cr.x);
          // never fog the lens
          vA *= smoothstep(0.3, 1.2, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCol; uniform float uTime; varying vec2 vUv; varying float vA; varying float vSeed; varying float vLit;
        ${NOISE}
        void main(){
          vec2 d = vUv - 0.5;
          float r = length(d) * 2.0;
          float n = fbm3(vec3(vUv * 3.0 + vSeed * 17.0, uTime * 0.25 + vSeed * 3.0));
          float a = smoothstep(1.0, 0.1, r) * smoothstep(0.25, 0.75, n) * vA;
          if (a < 0.002) discard;
          gl_FragColor = vec4(uCol * (0.55 + 0.9 * vLit), a * 0.32);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(g, this.mat, FOG_N);
    const seeds = new Float32Array(FOG_N);
    for (let i = 0; i < FOG_N; i++) seeds[i] = (i + hash(i * 3.7) * 0.5) / FOG_N;
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
}

// ---------------------------------------------------------------- canvas signs
function signTexture(o: { num: string; main: string; sub: string }) {
  const W = 2048;
  const H = 640;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#FFC4DE');
  g.addColorStop(1, '#BFF3E0');
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(0, 0, W, H, 70);
  c.fill();
  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 18;
  c.beginPath();
  c.roundRect(24, 24, W - 48, H - 48, 54);
  c.stroke();
  // the aisle number in a disc
  c.fillStyle = IC.pinkDeep;
  c.beginPath();
  c.arc(330, H / 2, 220, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.font = '900 330px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(o.num, 330, H / 2 + 14);
  c.fillStyle = IC.ink;
  c.textAlign = 'left';
  c.font = '900 270px "Big Shoulders Display"';
  c.fillText(o.main, 620, H / 2 - 60);
  c.font = '500 70px "Martian Mono"';
  c.fillText(o.sub, 630, H / 2 + 150);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function headerTexture(text: string) {
  const W = 1024;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#FFF7FB';
  c.fillRect(0, 0, W, H);
  c.fillStyle = IC.pink;
  c.fillRect(0, H - 14, W, 14);
  c.fillStyle = IC.mint;
  c.fillRect(0, 0, W, 10);
  c.fillStyle = IC.pinkDeep;
  c.font = '900 84px "Big Shoulders Display"';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '10px';
  c.fillText(text, W / 2, H / 2 + 4);
  // little stars between the words
  c.fillStyle = IC.mintDeep;
  for (const x of [60, W - 60]) {
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
      const r = k % 2 ? 9 : 22;
      c.lineTo(x + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    }
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- floor
const FLOOR_SHADER = {
  name: 'IcFloor',
  uniforms: {
    color: { value: null as THREE.Color | null },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: null as THREE.Matrix4 | null },
    uLight: { value: 1 },
    uRefl: { value: 1 },
    uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color; uniform sampler2D tDiffuse; uniform float uLight, uRefl; uniform vec2 uTexel;
    varying vec4 vUv; varying vec3 vW;
    ${NOISE}
    void main(){
      // polished vinyl tiles: cream with a soft speckle, thin grout, a hair of tile-to-tile variation
      vec2 tile = vW.xz / 0.6;
      vec2 f = abs(fract(tile) - 0.5);
      float grout = smoothstep(0.492, 0.498, max(f.x, f.y));
      float tv = hash12(floor(tile)) * 0.06;
      float speck = step(0.8, vnoise(vec3(vW.xz * 60.0, 1.0))) * 0.08;
      vec3 base = color * (0.94 + tv - speck) * (1.0 - 0.35 * grout);
      // lit by the ceiling strips: brightest under the middle of the aisle
      float lit = 0.35 + 0.65 * exp(-vW.x * vW.x * 0.9);
      vec3 diff = base * lit * uLight * 0.4;
      // the reflection, softened a little (polish, not a mirror)
      vec4 pu = vUv;
      vec3 r = vec3(0.0);
      float wsum = 0.0;
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
        vec2 o = vec2(float(i), float(j)) * uTexel * pu.w * 2.2;
        float w = exp(-float(i*i + j*j) * 0.35);
        r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * w;
        wsum += w;
      }
      r /= wsum;
      vec3 V = normalize(cameraPosition - vW);
      float fres = 0.3 + 0.55 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
      vec3 col = diff * (1.0 - fres * 0.5) + r * fres * uRefl * (1.0 - 0.6 * grout);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ---------------------------------------------------------------- the aisle
export interface AisleOpts {
  env?: THREE.Texture;
  /** render size in pixels (the reflection renders at half of it) */
  size?: { w: number; h: number };
  doors?: number;
  reflect?: boolean;
  /** how many doors can roll cold fog out at once (default 4) */
  fogEmitters?: number;
  sign?: { num: string; main: string; sub: string };
  header?: string;
  tubLabels?: string[];
}

interface Door {
  side: Side;
  i: number;
  leaf: THREE.Group;
  glass: THREE.Mesh;
  gmat: THREE.MeshPhysicalMaterial;
  anchor: THREE.Group;
  hinge: THREE.Vector3;
}

export class Aisle {
  readonly group = new THREE.Group();
  readonly lights = new THREE.Group();
  readonly n: number;
  readonly length: number;
  private doorsL: Door[] = [];
  private doorsR: Door[] = [];
  private uDoorL: THREE.Vector4[] = [];
  private uTintL: THREE.Vector4[] = [];
  private uTintR: THREE.Vector4[] = [];
  private dividers!: THREE.InstancedMesh;
  private uDoorR: THREE.Vector4[] = [];
  private fog: FogOut[] = [];
  private floorR?: Reflector;
  private floorPlain: THREE.Mesh;
  private fixtures: THREE.InstancedMesh;
  private fixtureGlow: THREE.InstancedBufferAttribute;
  private strips: THREE.RectAreaLight[] = [];
  private nightLight: THREE.RectAreaLight;
  private fill: THREE.HemisphereLight;
  private interiorMats: THREE.Material[] = [];
  private blank: THREE.DataTexture;
  private nFix: number;
  private fixZ: number[] = [];
  private farWall: THREE.Mesh;
  private aisleInv = new THREE.Matrix4();
  private headers: THREE.MeshStandardMaterial[] = [];
  private envBase = new Map<THREE.MeshStandardMaterial, number>();

  constructor(o: AisleOpts = {}) {
    initAreaLights();
    const env = o.env;
    const n = (this.n = o.doors ?? 40);
    this.length = Z0 + n * DOOR_W;
    const L = this.length;
    this.blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    this.blank.needsUpdate = true;
    for (let i = 0; i < n; i++) {
      this.uDoorL.push(new THREE.Vector4(1, 1, 1, 1));
      this.uTintL.push(new THREE.Vector4(1, 1, 1, 1));
      this.uTintR.push(new THREE.Vector4(1, 1, 1, 1));
      this.uDoorR.push(new THREE.Vector4(1, 1, 1, 1));
    }
    const doorU = { uDoorL: { value: this.uDoorL }, uDoorR: { value: this.uDoorR }, uTintL: { value: this.uTintL }, uTintR: { value: this.uTintR }, uAisleInv: { value: this.aisleInv } };

    // --- materials
    const steel = new THREE.MeshPhysicalMaterial({ color: '#D9DEE5', metalness: 1, roughness: 0.3, anisotropy: 0.7, envMapIntensity: 0.75 });
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#F2F5F8', metalness: 1, roughness: 0.07, envMapIntensity: 1.2 });
    const panel = new THREE.MeshStandardMaterial({ color: '#3A2E3F', roughness: 0.5, envMapIntensity: 0.35 });
    const kick = new THREE.MeshPhysicalMaterial({ color: '#8E8796', metalness: 0.9, roughness: 0.3, envMapIntensity: 0.6 });
    const ceilM = new THREE.MeshStandardMaterial({ color: '#2A2430', roughness: 0.85, envMapIntensity: 0.15 });
    for (const m of [steel, chrome, panel, kick, ceilM]) if (env) m.envMap = env;

    // --- the cabinet interiors (continuous per side): a glowing back panel, shelves with LED lips, tubs
    const interiorEmissive = (base: string, glow: number, bare = false, grad = false) => {
      const m = new THREE.MeshStandardMaterial({ color: base, roughness: 0.5, envMapIntensity: 0.2 });
      if (env) m.envMap = env;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, doorU, { uGlowK: { value: glow } });
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vAisle; uniform mat4 uAisleInv;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vAisle = (uAisleInv * modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n vAisle = (uAisleInv * modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying vec3 vAisle; uniform float uGlowK;\n${DOOR_LOOKUP(n)}`)
          .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= tintAt(vAisle).rgb;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); ${bare ? 'if (shelfA(dd, vAisle.y) < 0.25) discard;' : ''} totalEmissiveRadiance += dd.rgb * uGlowK * diffuseColor.rgb${grad ? ' * (0.45 + 0.75 * smoothstep(0.3, 2.0, vAisle.y))' : ''}; }`);
      };
      // the closure's source is the same for every variant: key the program by variant (or three shares one)
      m.customProgramCacheKey = () => `icInterior-${bare ? 1 : 0}-${grad ? 1 : 0}`;
      this.interiorMats.push(m);
      return m;
    };
    const backM = interiorEmissive('#F4FAFF', 0.17, false, true);
    const capM = interiorEmissive('#DDE3EA', 0.11);
    capM.side = THREE.DoubleSide;
    const shelfM = interiorEmissive('#DDE3EA', 0.14, true);
    const ledM = interiorEmissive('#FFFFFF', 3.0, true);
    for (const side of [-1, 1]) {
      const xw = side * (AISLE_W / 2);
      const xb = side * (AISLE_W / 2 + CAB_D);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(L, DOOR_H), backM);
      back.position.set(xb, DOOR_Y + DOOR_H / 2, -L / 2);
      back.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(back);
      // the cabinet's ceiling and floor (so you never see past them)
      for (const yy of [DOOR_Y, DOOR_Y + DOOR_H]) {
        const cap = new THREE.Mesh(new THREE.PlaneGeometry(CAB_D, L), capM);
        cap.rotation.x = yy === DOOR_Y ? -Math.PI / 2 : Math.PI / 2;
        cap.position.set((xw + xb) / 2, yy, -L / 2);
        this.group.add(cap);
      }
      for (let k = 0; k < SHELVES; k++) {
        const y = DOOR_Y + SHELF_Y0 - 0.2 + k * SHELF_DY;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(CAB_D * 0.92, 0.012, L), shelfM);
        shelf.position.set(xw + side * CAB_D * 0.5, y, -L / 2);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, L), ledM);
        led.position.set(xw + side * SHELF_LED_IN, y + 0.012 + SHELF_DY - 0.03, -L / 2);
        this.group.add(shelf, led);
      }
    }
    // side walls that close off a tinted cabinet (one pair per door, shown only when tinted)
    {
      const dg = new THREE.PlaneGeometry(CAB_D, DOOR_H);
      this.dividers = new THREE.InstancedMesh(dg, capM, n * 4);
      this.dividers.frustumCulled = false;
      const Z = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let k = 0; k < n * 4; k++) this.dividers.setMatrixAt(k, Z);
      this.group.add(this.dividers);
    }
    // tubs: rows of pints on every shelf (one flavour per shelf, like a real freezer)
    const perDoor = SHELVES * TUBS_ACROSS * 2;
    const nT = perDoor * n * 2;
    const tg = new THREE.CylinderGeometry(TUB_R, TUB_R * 0.86, TUB_H, 28, 1, false);
    tg.translate(0, TUB_H / 2, 0);
    const flavAttr = new Float32Array(nT);
    const tm = new THREE.MeshStandardMaterial({ map: tubAtlas(o.tubLabels), roughness: 0.45, envMapIntensity: 0.35 });
    if (env) tm.envMap = env;
    tm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, doorU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aFlav; varying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(vMapUv.x, (vMapUv.y + (3.0 - aFlav)) / 4.0);\n#endif')
        // hidden doors' tubs collapse away (a section put its own content in)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 tp = (uAisleInv * modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; vAisle = tp; if (shelfA(doorAt(tp), tp.y) < 0.75) transformed *= 0.0;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); totalEmissiveRadiance += dd.rgb * 0.24 * diffuseColor.rgb; }');
    };
    this.interiorMats.push(tm);
    const tubs = new THREE.InstancedMesh(tg, tm, nT);
    const lidG = new THREE.CylinderGeometry(TUB_R * 1.04, TUB_R * 1.04, 0.012, 28);
    lidG.translate(0, TUB_H + 0.006, 0);
    const lm = new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.5 });
    if (env) lm.envMap = env;
    lm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, doorU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 tp = (uAisleInv * modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz; vAisle = tp; if (shelfA(doorAt(tp), tp.y) < 0.75) transformed *= 0.0;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAisle;\n${DOOR_LOOKUP(n)}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec4 dd = doorAt(vAisle); totalEmissiveRadiance += dd.rgb * 0.42 * diffuseColor.rgb; }');
    };
    this.interiorMats.push(lm);
    const lids = new THREE.InstancedMesh(lidG, lm, nT);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const S = new THREE.Vector3(1, 1, 1);
    const P = new THREE.Vector3();
    const flv: Flavour[] = ['strawberry', 'mint', 'vanilla', 'chocolate'];
    let ti = 0;
    for (const side of [-1, 1])
      for (let d = 0; d < n; d++)
        for (let k = 0; k < SHELVES; k++) {
          const f = Math.floor(hash(d * 7.1 + k * 3.3 + side) * 4 + (k + d) % 4) % 4;
          for (let row = 0; row < 2; row++)
            for (let a = 0; a < TUBS_ACROSS; a++) {
              const z = -(Z0 + d * DOOR_W) - (a + 0.5) * (DOOR_W / TUBS_ACROSS);
              const y = DOOR_Y + SHELF_Y0 - 0.2 + k * SHELF_DY + 0.006 + row * (TUB_H + 0.014);
              const x = side * (AISLE_W / 2 + 0.11 + row * 0.0 + hash(ti * 1.3) * 0.01);
              P.set(x, y, z + (hash(ti * 2.1) - 0.5) * 0.01);
              Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? Math.PI / 2 + (hash(ti) - 0.5) * 0.4 : -Math.PI / 2 + (hash(ti) - 0.5) * 0.4);
              M.compose(P, Q, S);
              tubs.setMatrixAt(ti, M);
              lids.setMatrixAt(ti, M);
              flavAttr[ti] = f;
              lids.setColorAt(ti, new THREE.Color(FLAVOUR_COLOR[flv[f]]));
              ti++;
            }
        }
    tg.setAttribute('aFlav', new THREE.InstancedBufferAttribute(flavAttr, 1));
    tubs.instanceMatrix.needsUpdate = true;
    lids.instanceMatrix.needsUpdate = true;
    tubs.frustumCulled = false;
    lids.frustumCulled = false;
    this.group.add(tubs, lids);

    // --- door leaves (frame, glass, handle) and the posts between them
    const frameShape = new THREE.Shape();
    const rr = 0.02;
    frameShape.moveTo(rr, 0);
    frameShape.lineTo(DOOR_W - rr, 0);
    frameShape.quadraticCurveTo(DOOR_W, 0, DOOR_W, rr);
    frameShape.lineTo(DOOR_W, DOOR_H - rr);
    frameShape.quadraticCurveTo(DOOR_W, DOOR_H, DOOR_W - rr, DOOR_H);
    frameShape.lineTo(rr, DOOR_H);
    frameShape.quadraticCurveTo(0, DOOR_H, 0, DOOR_H - rr);
    frameShape.lineTo(0, rr);
    frameShape.quadraticCurveTo(0, 0, rr, 0);
    const hole = new THREE.Path();
    hole.moveTo(FRAME, FRAME);
    hole.lineTo(DOOR_W - FRAME, FRAME);
    hole.lineTo(DOOR_W - FRAME, DOOR_H - FRAME);
    hole.lineTo(FRAME, DOOR_H - FRAME);
    hole.lineTo(FRAME, FRAME);
    frameShape.holes.push(hole);
    const frameG = new THREE.ExtrudeGeometry(frameShape, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 4 });
    const glassG = new THREE.PlaneGeometry(DOOR_W - 2 * FRAME, DOOR_H - 2 * FRAME);
    glassG.translate(DOOR_W / 2, DOOR_H / 2, 0.016);
    const handleG = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 16);
    const postG = new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8);
    const gasketM = new THREE.MeshStandardMaterial({ color: '#1A1C22', roughness: 0.7 });
    const gasketG = new THREE.BoxGeometry(DOOR_W - 2 * FRAME + 0.01, 0.008, 0.01);
    for (const side of ['L', 'R'] as Side[]) {
      for (let i = 0; i < n; i++) {
        const zc = this.doorZ(i);
        const leaf = new THREE.Group();
        const sx = side === 'L' ? -1 : 1;
        const hinge = new THREE.Vector3(sx * AISLE_W / 2, DOOR_Y, side === 'L' ? zc + DOOR_W / 2 : zc - DOOR_W / 2);
        leaf.position.copy(hinge);
        const frame = new THREE.Mesh(frameG, steel);
        const gmat = glassMaterial(env, i * 1.37 + (side === 'L' ? 0 : 50), this.blank, { value: this.aisleInv });
        const glass = new THREE.Mesh(glassG, gmat);
        glass.renderOrder = 2;
        const handle = new THREE.Mesh(handleG, chrome);
        handle.position.set(DOOR_W - 0.075, DOOR_H * 0.55, 0.085);
        for (const dy of [-0.42, 0.42]) {
          const post = new THREE.Mesh(postG, chrome);
          post.rotation.x = Math.PI / 2;
          post.position.set(DOOR_W - 0.075, DOOR_H * 0.55 + dy, 0.058);
          leaf.add(post);
        }
        const gk = new THREE.Mesh(gasketG, gasketM);
        gk.position.set(DOOR_W / 2, FRAME - 0.004, 0.02);
        leaf.add(frame, glass, handle, gk);
        this.group.add(leaf);
        // the content anchor, inside the cabinet behind this door
        const anchor = new THREE.Group();
        anchor.position.set(sx * (AISLE_W / 2 + CAB_D * 0.45), DOOR_Y + DOOR_H * 0.5, zc);
        anchor.rotation.y = side === 'L' ? Math.PI / 2 : -Math.PI / 2;
        this.group.add(anchor);
        const door: Door = { side, i, leaf, glass, gmat, anchor, hinge };
        (side === 'L' ? this.doorsL : this.doorsR).push(door);
        this.poseLeaf(door, 0);
      }
      // posts between doors, kick plate, header light box
      const sx = side === 'L' ? -1 : 1;
      for (let i = 0; i <= n; i++) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, DOOR_H + 0.04, 0.05), steel);
        post.position.set(sx * (AISLE_W / 2 + 0.01), DOOR_Y + DOOR_H / 2, -(Z0 + i * DOOR_W));
        this.group.add(post);
      }
      const kickP = new THREE.Mesh(new THREE.BoxGeometry(0.06, DOOR_Y, L), kick);
      kickP.position.set(sx * (AISLE_W / 2 + 0.02), DOOR_Y / 2, -L / 2);
      const hdrTex = headerTexture(o.header ?? AISLE.header);
      hdrTex.repeat.set(L / 2.4, 1);
      const hdrM = new THREE.MeshStandardMaterial({ map: hdrTex, emissiveMap: hdrTex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.8, roughness: 0.4 });
      if (env) hdrM.envMap = env;
      const hdr = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.34), hdrM);
      hdr.position.set(sx * (AISLE_W / 2 + 0.035), DOOR_Y + DOOR_H + 0.26, -L / 2);
      hdr.rotation.y = side === 'L' ? Math.PI / 2 : -Math.PI / 2;
      this.interiorMats.push(hdrM);
      this.headers.push(hdrM);
      const above = new THREE.Mesh(new THREE.BoxGeometry(0.1, CEIL_Y - DOOR_Y - DOOR_H, L), panel);
      above.position.set(sx * (AISLE_W / 2 + 0.08), (CEIL_Y + DOOR_Y + DOOR_H) / 2, -L / 2);
      this.group.add(kickP, hdr, above);
    }

    // --- ceiling, fixtures
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(AISLE_W + 0.4, L + 2), ceilM);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEIL_Y, -L / 2);
    this.group.add(ceil);
    const fixL = 1.2;
    const fixGap = 0.35;
    this.nFix = Math.floor(L / (fixL + fixGap));
    const fg = new THREE.BoxGeometry(0.22, 0.06, fixL);
    const glowAttr = new Float32Array(this.nFix * 2).fill(1);
    this.fixtureGlow = new THREE.InstancedBufferAttribute(glowAttr, 1);
    fg.setAttribute('aGlow', this.fixtureGlow);
    const fm = new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: new THREE.Color(IC.freezer), emissiveIntensity: 2.8, roughness: 0.4 });
    fm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vGlow; diffuseColor.rgb *= 0.3 + 0.7 * min(vGlow, 1.0);');
    };
    this.fixtures = new THREE.InstancedMesh(fg, fm, this.nFix * 2);
    let fi = 0;
    for (let k = 0; k < this.nFix; k++) {
      const z = -(0.6 + k * (fixL + fixGap) + fixL / 2);
      this.fixZ.push(z);
      for (const x of [-0.55, 0.55]) {
        M.compose(new THREE.Vector3(x, CEIL_Y - 0.04, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
        this.fixtures.setMatrixAt(fi++, M);
      }
    }
    this.fixtures.instanceMatrix.needsUpdate = true;
    this.fixtures.frustumCulled = false;
    this.group.add(this.fixtures);

    // --- the hanging aisle sign
    const signM = new THREE.MeshStandardMaterial({ map: signTexture(o.sign ?? AISLE.sign), roughness: 0.4, emissive: new THREE.Color(0.25, 0.25, 0.25), envMapIntensity: 0.5 });
    signM.emissiveMap = signM.map;
    if (env) signM.envMap = env;
    const sign = new THREE.Group();
    const sw = 1.5;
    const sh = sw * (640 / 2048);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), signM);
    face.position.z = 0.012;
    const face2 = face.clone();
    face2.rotation.y = Math.PI;
    face2.position.z = -0.012;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.02), panel);
    sign.add(slab, face, face2);
    for (const x of [-0.6, 0.6]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 8), chrome);
      rod.position.set(x, sh / 2 + 0.25, 0);
      sign.add(rod);
    }
    sign.position.set(0, CEIL_Y - 0.5 - sh / 2, -7.5);
    this.group.add(sign);
    this.interiorMats.push(signM);

    // --- the far end: the bright store beyond the aisle (the vanishing point glows)
    this.farWall = new THREE.Mesh(
      new THREE.PlaneGeometry(AISLE_W + 2, CEIL_Y + 1),
      new THREE.ShaderMaterial({
        uniforms: { uL: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: /* glsl */ `uniform float uL; varying vec2 vUv;
          void main(){ float g = exp(-pow((vUv.y - 0.45) * 2.2, 2.0)) * exp(-pow((vUv.x - 0.5) * 1.6, 2.0));
            vec3 c = mix(vec3(1.0, 0.72, 0.86), vec3(0.75, 1.0, 0.9), vUv.x) * (0.25 + 1.6 * g);
            gl_FragColor = vec4(c * uL, 1.0); }`,
      }),
    );
    this.farWall.position.set(0, CEIL_Y / 2, -L - 0.4);
    this.group.add(this.farWall);

    // --- floor (polished, reflective)
    const fw = AISLE_W + 0.2;
    const flG = new THREE.PlaneGeometry(fw, L + 2);
    if (o.reflect ?? true) {
      const w = Math.round((o.size?.w ?? 1920) * 0.5);
      const h = Math.round((o.size?.h ?? 1080) * 0.5);
      this.floorR = new Reflector(flG, { textureWidth: w, textureHeight: h, color: FLOOR_COLOR, shader: FLOOR_SHADER, multisample: 0 });
      (this.floorR.material as THREE.ShaderMaterial).uniforms.uTexel.value.set(1 / w, 1 / h);
      this.floorR.rotation.x = -Math.PI / 2;
      this.floorR.position.set(0, 0, -L / 2 + 1);
      this.group.add(this.floorR);
    }
    const plainM = new THREE.ShaderMaterial({ ...FLOOR_SHADER, uniforms: THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms) });
    plainM.uniforms.color.value = new THREE.Color(FLOOR_COLOR);
    plainM.uniforms.tDiffuse.value = this.blank;
    plainM.uniforms.textureMatrix.value = new THREE.Matrix4();
    plainM.uniforms.uRefl.value = 0;
    this.floorPlain = new THREE.Mesh(flG, plainM);
    this.floorPlain.rotation.x = -Math.PI / 2;
    this.floorPlain.position.set(0, 0, -L / 2 + 1);
    this.group.add(this.floorPlain);

    // --- the cold fog emitters (assigned to opening doors each frame)
    for (let k = 0; k < (o.fogEmitters ?? 4); k++) {
      const f = new FogOut();
      this.fog.push(f);
      this.group.add(f.mesh);
    }

    // --- lights: two long tube strips down the ceiling, the night tube, a soft fill
    for (const x of [-0.55, 0.55]) {
      const r = new THREE.RectAreaLight(IC.freezer, 1.8, 0.22, 24);
      r.position.set(x, CEIL_Y - 0.08, -12.5);
      // face straight down (local -z → -y), long side along the aisle
      r.rotation.set(-Math.PI / 2, 0, 0);
      this.strips.push(r);
      this.lights.add(r);
    }
    this.nightLight = new THREE.RectAreaLight('#E8F2DA', 0, 0.22, 1.2);
    this.lights.add(this.nightLight);
    this.fill = new THREE.HemisphereLight('#FFE6F2', '#3A3040', 0.15);
    this.lights.add(this.fill);
    this.group.add(this.lights);
  }

  doorZ(i: number) {
    return -(Z0 + i * DOOR_W + DOOR_W / 2);
  }
  private door(side: Side, i: number) {
    return (side === 'L' ? this.doorsL : this.doorsR)[Math.max(0, Math.min(this.n - 1, i))];
  }
  doorCenter(side: Side, i: number) {
    return new THREE.Vector3((side === 'L' ? -1 : 1) * (AISLE_W / 2 + 0.02), DOOR_Y + DOOR_H / 2, this.doorZ(i)).applyMatrix4(this.group.matrixWorld);
  }
  anchor(side: Side, i: number) {
    return this.door(side, i).anchor;
  }
  leaf(side: Side, i: number) {
    return this.door(side, i).leaf;
  }
  private poseLeaf(d: Door, open: number) {
    const th = open * 1.75;
    d.leaf.rotation.set(0, d.side === 'L' ? Math.PI / 2 - th : -Math.PI / 2 - th, 0);
  }

  update(s: AisleState) {
    const t = s.t;
    this.group.updateMatrixWorld(true);
    this.aisleInv.copy(this.group.matrixWorld).invert();
    const night = clamp01(s.mode ?? 0);
    const light = s.light ?? 1;
    // interior defaults: cold white, tubs on
    const dayGlow = new THREE.Color(IC.freezer);
    const defG = 1 - 0.75 * night;
    for (let i = 0; i < this.n; i++) {
      this.uDoorL[i].set(dayGlow.r * defG * light, dayGlow.g * defG * light, dayGlow.b * defG * light, 1);
      this.uDoorR[i].set(dayGlow.r * defG * light, dayGlow.g * defG * light, dayGlow.b * defG * light, 1);
    }
    for (let i = 0; i < this.n; i++) {
      this.uTintL[i].set(1, 1, 1, 1);
      this.uTintR[i].set(1, 1, 1, 1);
    }
    const Zm = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let k = 0; k < this.n * 4; k++) this.dividers.setMatrixAt(k, Zm);
    for (const d of [...this.doorsL, ...this.doorsR]) {
      this.poseLeaf(d, 0);
      d.glass.renderOrder = 2;
      const u = d.gmat.userData.u;
      u.uFog.value = 0.06 + 0.12 * night;
      u.uFrost.value = 0.12;
      u.uGlowAmt.value = defG * light;
      u.uGlowCol.value.copy(dayGlow);
      u.uWriteOn.value = 0;
      u.uWipe.value = 0;
      u.uWrite.value = this.blank;
      u.uReveal.value = 0;
      u.uTime.value = t;
      u.uShop.value = defG * light;
      u.uDripT.value = 0;
      u.uDense.value = 0;
      u.uHalo.value.set(0, 0, 1, 0);
      u.uShadeAmt.value.set(0, 0, 0);
    }
    for (const f of this.fog) f.mat.uniforms.uAmt.value = 0;
    let fogK = 0;
    for (const ds of s.doors ?? []) {
      const d = this.door(ds.side, ds.i);
      const open = clamp01(ds.open ?? 0);
      this.poseLeaf(d, open);
      const u = d.gmat.userData.u;
      if (ds.fog !== undefined) u.uFog.value = ds.fog;
      if (ds.frost !== undefined) u.uFrost.value = ds.frost;
      if (ds.dense !== undefined) u.uDense.value = clamp01(ds.dense);
      if (ds.shade) {
        u.uShade.value.set(ds.shade.y, ds.shade.z, ds.shade.ry, ds.shade.rz);
        u.uShadeAmt.value.set(clamp01(ds.shade.dense), clamp01(ds.shade.dark), clamp01(ds.shade.opaque ?? 0));
      }
      if (ds.halo) {
        u.uHalo.value.set(ds.halo.y, ds.halo.z, ds.halo.r, ds.halo.amt);
        u.uHaloCol.value.set(ds.halo.color ?? '#ffffff');
      }
      const col = ds.glowColor !== undefined ? new THREE.Color(ds.glowColor) : dayGlow;
      const g = (ds.glow ?? defG) * light;
      // crystal letters stand on a dimmer case (the glass's own glow, which lights the letters, stays)
      const gCase = g * (ICE_ON && ds.write && !ds.write.wipe ? ICE.letterCase : 1);
      u.uGlowAmt.value = g;
      u.uGlowCol.value.copy(col);
      if (ds.write) {
        u.uWriteOn.value = ds.write.strength ?? 1;
        u.uWrite.value = ds.write.map;
        u.uReveal.value = ds.write.reveal;
        u.uWipe.value = ds.write.wipe ? 1 : 0;
        // the beads of melt (ICE_DRIP): where they start comes with the drawn text
        u.uDripT.value = ds.write.wipe ? clamp01(ds.write.drip ?? 0) : 0;
        const dr = ds.write.map.userData.drips as [number, number][] | undefined;
        const band = ds.write.map.userData.band as [number, number] | undefined;
        if (band) u.uBand.value.set(band[0], band[1]);
        if (dr) dr.forEach((p, k) => k < 2 && u.uDrip.value[k].set(p[0], p[1], ICE_DRIP.len[k], 0.2 + 0.5 * k));
        // a wiped pane draws after the lit exhibit behind it (its vitrine's plaque, beams and scoop are late
        // transparent passes), so WIPE_VEIL's dark strokes cover them
        if (ds.write.wipe && VEIL_ON) d.glass.renderOrder = WIPE_VEIL.order;
      }
      if (ds.tint !== undefined) {
        const tc = new THREE.Color(ds.tint);
        (ds.side === 'L' ? this.uTintL : this.uTintR)[d.i].set(tc.r, tc.g, tc.b, 1);
      }
      if (ds.tint !== undefined || ds.walls) {
        // close the cabinet off with side walls at its door's edges
        const sx = ds.side === 'L' ? -1 : 1;
        const base = (ds.side === 'L' ? 0 : 2 * this.n) + d.i * 2;
        for (const [k, dz] of [[0, DOOR_W / 2 - 0.01], [1, -DOOR_W / 2 + 0.01]] as const) {
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(sx * (AISLE_W / 2 + CAB_D / 2), DOOR_Y + DOOR_H / 2, this.doorZ(d.i) + dz),
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0),
            new THREE.Vector3(1, 1, 1),
          );
          this.dividers.setMatrixAt(base + k, m);
        }
      }
      const arr = ds.side === 'L' ? this.uDoorL : this.uDoorR;
      arr[d.i].set(col.r * gCase, col.g * gCase, col.b * gCase, ds.shelves === false ? 0 : ds.tubs === false ? 0.5 : ds.shelvesAbove !== undefined ? 2 + Math.max(0, ds.shelvesAbove) : 1);
      const fo = ds.fogOut ?? open;
      if (fo > 0.001 && fogK < this.fog.length) {
        const f = this.fog[fogK++];
        const sx = ds.side === 'L' ? -1 : 1;
        f.mat.uniforms.uAmt.value = fo;
        f.mat.uniforms.uTime.value = t;
        f.mat.uniforms.uOpenT.value = ds.openT ?? t - 1;
        f.mat.uniforms.uOrigin.value.set(sx * (AISLE_W / 2 + 0.05), 0, this.doorZ(d.i));
        f.mat.uniforms.uOut.value.set(-sx, 0, 0);
        f.mat.uniforms.uCol.value.copy(col).multiplyScalar(Math.max(0.35, g));
      }
    }
    // ceiling: day = every fixture on; night = one flickering tube, the rest dark
    const tube = s.nightTube ?? 2;
    const fl = s.flicker ?? 0.6;
    const flick = (() => {
      // a dying tube: mostly on, with stutters and dropouts (pure function of time)
      const a = Math.floor(t * 9);
      const b = Math.floor(t * 23);
      let v = 0.85 + 0.15 * Math.sin(t * 120);
      if (hash(a * 1.7) < 0.22 * fl) v *= 0.15 + 0.3 * hash(b);
      if (hash(Math.floor(t * 2.3) * 3.1) < 0.12 * fl) v *= hash(b * 2.2) < 0.5 ? 0.05 : 1;
      return v;
    })();
    for (let k = 0; k < this.nFix; k++) {
      const on = (1 - night) + night * (k === tube ? flick : 0);
      this.fixtureGlow.setX(k * 2, on * light);
      this.fixtureGlow.setX(k * 2 + 1, on * light * (k === tube ? 0.15 : 1));
    }
    this.fixtureGlow.needsUpdate = true;
    this.dividers.instanceMatrix.needsUpdate = true;
    for (const r of this.strips) r.intensity = 1.8 * (1 - night) * light;
    this.nightLight.intensity = 14 * night * flick * light;
    const tz = this.fixZ[Math.max(0, Math.min(this.fixZ.length - 1, tube))] ?? -2;
    this.nightLight.position.set(-0.55, CEIL_Y - 0.1, tz);
    this.nightLight.rotation.set(-Math.PI / 2, 0, 0);
    this.fill.intensity = (0.15 * (1 - night) + 0.02 * night) * light;
    (this.farWall.material as THREE.ShaderMaterial).uniforms.uL.value = (1 - 0.92 * night) * light;
    // at night the grey-room reflections would make steel and walls read light grey: scale them down
    if (this.envBase.size === 0) this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !this.envBase.has(m)) this.envBase.set(m, m.envMapIntensity);
    });
    for (const [m, k] of this.envBase) m.envMapIntensity = k * (1 - 0.9 * night);
    for (const h of this.headers) h.emissiveIntensity = 0.8 * light * (1 - 0.85 * night) * (s.header ?? 1);
    // floor
    const reflect = (s.reflect ?? true) && !!this.floorR;
    if (this.floorR) {
      this.floorR.visible = reflect;
      (this.floorR.material as THREE.ShaderMaterial).uniforms.uLight.value = (1 - 0.85 * night) * light;
    }
    this.floorPlain.visible = !reflect;
    (this.floorPlain.material as THREE.ShaderMaterial).uniforms.uLight.value = (1 - 0.85 * night) * light;
  }
}
