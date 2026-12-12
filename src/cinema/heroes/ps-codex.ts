import * as THREE from 'three';
import { NOISE } from '../glsl/common.glsl.ts';
import { PS } from '../songs/stick/palette.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { VoiceTrack, TALK, blinkAt, type VoiceWord } from './ps-talk.ts';
import { CORE_AT, CORE_MARGIN, CORE_SHAPE, CORNER_I, HAMMER, HAMMER_MARGIN, PROP_MARGIN, corePivot, knapAt, solveArm } from './ps-knap.ts';

/**
 * THE CODEX PEOPLE AND GLYPHS (No. 08 "Point a Stick", builder A; shared by
 * every section). The Aztec world drawn the way the Mixtec and Aztec painted
 * books draw it, as a modern graphic artist would: profile figures with thick
 * even black contours, flat mineral colour (cochineal, turquoise, maize, jade,
 * cotton), stylised eyes and hands, feathers and quilting as pattern, on amate
 * (bark paper), each piece a cut-out of real card standing in the 3D world,
 * lit by the fire (MeshStandardMaterial: any light in the scene lights it).
 *
 * How it's made: every piece is painted once with Canvas2D (deterministic, no
 * Math.random) into an atlas: a PAINT layer (flat colour; alpha = the cut,
 * which leaves a thin margin of blank paper round the drawing) and an INK
 * layer (coverage + the order each stroke was drawn in, 16-bit, + an obsidian
 * gloss mask). The shader composites the ink, so the ink can DRAW ITSELF
 * stroke by stroke (`draw`) or UN-DRAW (`unInk`: the stick's effect). The cut
 * outline is traced from the paint alpha and extruded into card (real
 * thickness, cut edges, real shadows).
 *
 * Units: metres in the world; drawings are in centimetres, y up, origin at
 * the piece's foot (a figure's feet). Figures face +x (to the right) unless
 * `face: -1`. A piece's front faces +z; rotate it with `yaw`.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { codexReady, CodexFigure, CodexCard, SpeechScroll, FIGURE_POSES, CODEX,
 *            reedCard, glyphCard, numeralRow, footprintCard, mapStrip, sheetCard, canoeCard,
 *            templeCard, shieldCard } from '../../../heroes/ps-codex.ts';
 *
 *   await codexReady()                         // once in setup(), before building (fonts for card type)
 *
 *   FIGURES ----------------------------------------------------------------
 *   const fig = new CodexFigure(cin, kind, opts?)   kind: 'lookout' | 'skeptic' | 'you' | 'w1'..'w5'
 *     opts.env?: THREE.Texture (default cin.envMap), opts.shadows?: boolean (true)
 *   group.add(fig.root)
 *   fig.pose({                                 // every sub-frame (pure function of its params)
 *     t,                                       // seconds (breathing, scroll, flutter)
 *     pos?: Vector3Like,                       // where the feet stand (world, m)
 *     yaw?: number,                            // turn the card about y (rad; 0 = front faces +z)
 *     face?: 1 | -1,                           // 1 looks to +x (right), -1 mirrors to look left
 *     scale?: number,                          // 1 = life size (~1.75 m to the crown)
 *     lean?: number,                           // + bows forward (rad)
 *     head?: number,                           // + nods down (rad)
 *     arm?: [shoulder, elbow],                 // FRONT (near) arm: 0 = hanging, + = swings forward/up (rad)
 *     backArm?: [shoulder, elbow],             // far arm (the skeptic's sword arm; the lookout's free hand)
 *     stride?: number,                         // legs apart (rad, 0.18 = the codex walking stance)
 *     lift?: number,                           // the body rises (m) (a leap)
 *     leap?: number,                           // 0..1 blend into the LEAP / DODGE preset (tucked legs, arms up)
 *     seat?: number,                           // 0..1 (skeptic) seated on a low stone, the blade laid forward across
 *                                              //   his knees, a whetstone in his near hand (≥ 0.5 swaps to the seated
 *                                              //   legs; pose seated from the start; arms are solved automatically)
 *     sharpen?: number,                        // 0..1 one whetstone stroke along the blade's edge, hilt → tip (seated);
 *                                              //   the glint follows the stone unless glintAt is given
 *     kneel?: number,                          // 0..1 (lookout, skeptic) kneeling: near knee down, far foot planted
 *     hold?: 'none'|'conch'|'brush'|'stick'|'whetstone',  // what the near hand holds (lookout: conch by default;
 *                                              //   the brush to draw with; skeptic: the driftwood stick, the whetstone)
 *     propGrip?: number,                       // the held prop's angle in the hand (rad; default continues the forearm)
 *     propAngle?: number, propTipToWorld?,     // the prop's absolute angle, and its tip put on a world point (the hand follows)
 *     grip?: number,                           // the weapon's angle in the far hand (rad, relative to the forearm: 0 points
 *                                              //   back along the forearm, PI continues past the fist; default PI-0.55
 *                                              //   for the sword, 0.08 for a spear; seated: across the knees)
 *     armTo?: [x, y], backArmTo?: [x, y],      // put a hand on a drawing point (cm, the standing figure's frame: feet
 *     armToWorld?, backArmToWorld?: Vector3Like  //   at 0,0, facing +x) or a world point: two-bone IK, overrides arm /
 *     bend?: 1 | -1,                           //   backArm; bend picks the elbow side
 *     armMix?: number,                         // 0..1 how far the near arm goes from `arm` to its armToWorld reach
 *     shieldPlant?: number,                    // 0..1 (skeptic, warriors) the shield leaves the arm and stands
 *     shieldAt?: Vector3Like,                  //   planted in the sand here (world, m)
 *     unInk?: number,                          // 0..1 THE STICK: 0–.55 the contours un-draw stroke by stroke
 *                                              //   (last drawn first), .3–.75 the colour drains to blank paper,
 *                                              //   .75–1 the blank shape tips over backward into the sand
 *     tipDir?: 1 | -1,                         // which way it tips (1 = away from the front face)
 *     draw?: number,                           // 0..1 the ink draws itself on (1)
 *     glint?: number, glintAt?: number,        // obsidian glint strength (0..1+) and where along the blade (0..1)
 *     lift2?: number,                          // self-light 0..1 (a little emissive so a figure reads in the dark)
 *   })
 *   fig.speak(t0, t1, { kind?: 'say' | 'laugh' | 'whisper', words?: number[], size?: number })
 *       register a codex SPEECH SCROLL (volute) that unfurls from the mouth over [t0, t1] (call in setup;
 *       several calls OK). Colour from the figure: lookout turquoise, skeptic obsidian black + red edge,
 *       warriors maize. 'laugh' = jagged teeth, 'whisper' = thin and dotted. `words` (each word's t0)
 *       make the scroll bob on every word.
 *   fig.world(part, x, y) -> Vector3       a drawing point (cm) carried by a part, in world space
 *   fig.mouthWorld(), headWorld(), handWorld('front'|'back'), bladeWorld(u 0..1), shieldWorld(),
 *   fig.propTipWorld() (the brush's point / the stick's end / the conch's mouth)
 *   fig.kind, fig.parts (THREE.Group per part), CodexFigure.KINDS
 *   FIGURE_POSES: idle, ready (blade raised), point, cheer, scan (hand over eyes), plant, leap, dodge
 *     (Partial<FigurePose>, spread them: fig.pose({ ...FIGURE_POSES.ready, t, pos }))
 *
 *   CARDS (glyphs: paper cut-outs that stand in the scene; same ink, same draw / unInk) ------
 *   const c = reedCard(cin)                    the 1 Reed date glyph (a reed + one dot in a turquoise year frame)
 *   glyphCard(cin, 'dot' | 'flag' | 'feather') an Aztec numeral (1, 20, 400)
 *   numeralRow(cin, { dots?, flags?, feathers? }, opts?)  a strip of numerals (e.g. { flags: 5 } = 100)
 *   footprintCard(cin)                         one codex footprint (the travel glyph; lay them in a trail)
 *   mapStrip(cin)                              the codex map: the lake city, hills, a footprint trail, the Gulf coast
 *   sheetCard(cin, layers?)                    a blank amate sheet; layers 'pointer' (a figure pointing a stick)
 *                                              and 'fallen' (a figure lying down) draw on with c.layer(i).set({draw})
 *   canoeCard(cin, { paddlers? })              a codex war canoe with paddlers (14 m long at scale 1)
 *   templeCard(cin)                            a temple platform with stairs and a shrine (18 m wide, 11 m tall)
 *   shieldCard(cin, design?)                   a round feathered shield on its own
 *   c.root (Group; origin at the card's bottom centre unless the factory says otherwise)
 *   c.set({ pos?, yaw?, tilt? (rad, back), roll?, scale?, draw?, unInk?, lift2?, show? })
 *   c.size -> { w, h } metres at scale 1;  c.world(x, y) a drawing point (cm) in world space
 *
 *   new CodexCard(cin, { w, h, res?, paint(pen), thick?, anchor? })   any custom card: paint with Pen
 *   Pen: fill(pts, colour, inkW?) / ink(pts, w, closed?) / blot(pts) / gloss(pts) / text(str, x, y, size, opts)
 *        shapes: circle, ellipse, capsule, rrect, cr (smooth closed or open curve through points), P (SVG path)
 *
 *   CODEX: the palette (skin tones, paints) and the figure layout (heights, mouth point)
 */

// ---------------------------------------------------------------- small math
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const nz = (x: number, s = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(h1(i + s * 57.3), h1(i + 1 + s * 57.3), u) * 2 - 1;
};

export type P2 = [number, number];

/**
 * THE CARD LOOK (sweep 10): how the cut paper catches the light, for every figure and card in the film.
 * `&card=0` on the studio URL draws the film without it (the before). All of it lives in the card's own
 * shader (`codexMats`): nothing here moves, so nothing can boil; it only answers the scene's lights.
 */
const CARD_FLAG = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('card') : null;
export const CARD_LOOK = {
  /** the whole look on or off */
  on: CARD_FLAG !== '0',
  /** the pressed-down band at the cut, on the card's face: its width in cm at life size ... */
  bevelCm: 0.3,
  /** ... never thinner than this many pixels on screen (so a mid shot still shows the cut) ... */
  bevelMinPx: 2.2,
  /** ... and never wider than this many atlas texels (the atlas's cells are 4 texels apart) */
  bevelMaxTexels: 3.4,
  /** how far the paper turns outward at the cut (the tangent of the angle: 1.3 is about 52 degrees) */
  tilt: 1.3,
  /** 0..1 how dark the cut's far side goes (0 = none) */
  shade: 0.7,
  /** the lit side of the cut, and the warm rim on a card that has the fire behind it (0 = none) */
  rim: 0.55,
  /** firelight coming through unpainted paper when the fire is behind the card (0 = none) */
  thru: 0.05,
  /** the height of the amate fibres under raking light, in metres (close-ups only; 0 = none) */
  fibre: 0.0005,
  /** cm of card per pixel: the fibre relief is full below `fibreNear` and gone above `fibreFar` */
  fibreNear: 0.03,
  fibreFar: 0.09,
};

/**
 * THE BLANKED CARD (sweep 10 round 8; `&r8bare=0` on the studio URL shows the before). What the stick leaves of a
 * figure or a glyph once its print has drained (`unInk` past 0.75) used to be one flat pale tone: beside the printed
 * puppets it read as a hole in the picture. Now it is the bare card the puppet was printed on:
 *   - `tone`, `warm`   unprinted stock: a little darker and warmer than the printed card's cream margin
 *   - `mottle`, `fibre` the sheet's own unevenness at hand size, and its long amate fibres (shares, 0 = flat)
 *   - `ghost`          the drawing's lines stay as a blind emboss: this much darker in the pressed line (0 = none) ...
 *   - `emboss`         ... with a lit lip on one side and a shaded one on the other, `embossTexels` apart in the ink map
 *   - `stain`          the faintest memory of the paint in the fibres (a share of the old colour; 0 = none)
 *   - `edge`           the cut's edge a little darker, so the shape reads as card with thickness
 * Only the drained FRONT of a card changes; printed cards and every card's back are as before.
 * Recipes: ../songs/stick/EDIT.md "Sweep 10 round 8".
 */
const BARE_FLAG = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
export const BARE_LOOK = {
  on: !BARE_FLAG || (BARE_FLAG.get('r8') !== '0' && BARE_FLAG.get('r8bare') !== '0'),
  tone: 0.82,
  warm: [1.0, 0.95, 0.86] as [number, number, number],
  mottle: 0.08,
  fibre: 0.1,
  ghost: 0.24,
  emboss: 0.22,
  embossTexels: 1.6,
  stain: 0.12,
  edge: 0.3,
};

/** the codex palette (sRGB hex); PS holds the song-wide colours */
export const CODEX = {
  ...PS,
  skin: '#B4703E',
  skinDeep: '#93552B',
  skinLight: '#C98A55',
  hair: '#17110B',
  paper: '#EADCB8',
  paperEdge: '#D9C79C',
  red: PS.cochineal,
  redDeep: '#8C2119',
  blue: PS.mayaBlue,
  green: PS.jade,
  greenDeep: '#3B6E45',
  quetzal: '#2F7A55',
  yellow: PS.maize,
  white: PS.cotton,
  wood: '#8A5A2E',
  woodDeep: '#5E3A1C',
  obs: '#14121A',
  /** figure layout (cm, drawing space): ground y 0, the mouth, the crown */
  fig: { crown: 176, mouth: [13.6, 151.2] as P2, eye: [8.2, 160.6] as P2, neck: [0, 143] as P2 },
};

// ---------------------------------------------------------------- shapes (cm, y up)
/** parse an SVG path (M L H V C Q Z, absolute or relative) into a polyline */
export function P(d: string, n = 10): P2[] {
  const tok = d.match(/[MLHVCQZmlhvcqz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const pts: P2[] = [];
  let i = 0;
  let cmd = 'M';
  let cx = 0;
  let cy = 0;
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) {
      cmd = tok[i++];
      if (cmd === 'Z' || cmd === 'z') continue;
    }
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'M' || C === 'L') {
      const x = num() + (rel ? cx : 0);
      const y = num() + (rel ? cy : 0);
      cx = x;
      cy = y;
      pts.push([x, y]);
    } else if (C === 'H') {
      cx = num() + (rel ? cx : 0);
      pts.push([cx, cy]);
    } else if (C === 'V') {
      cy = num() + (rel ? cy : 0);
      pts.push([cx, cy]);
    } else if (C === 'C') {
      const ox = rel ? cx : 0;
      const oy = rel ? cy : 0;
      const b: P2 = [num() + ox, num() + oy];
      const c: P2 = [num() + ox, num() + oy];
      const e: P2 = [num() + ox, num() + oy];
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const v = 1 - u;
        pts.push([v * v * v * cx + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * e[0], v * v * v * cy + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * e[1]]);
      }
      cx = e[0];
      cy = e[1];
    } else if (C === 'Q') {
      const ox = rel ? cx : 0;
      const oy = rel ? cy : 0;
      const b: P2 = [num() + ox, num() + oy];
      const e: P2 = [num() + ox, num() + oy];
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        const v = 1 - u;
        pts.push([v * v * cx + 2 * v * u * b[0] + u * u * e[0], v * v * cy + 2 * v * u * b[1] + u * u * e[1]]);
      }
      cx = e[0];
      cy = e[1];
    } else i++;
  }
  return pts;
}

export function circle(cx: number, cy: number, r: number, n = 40): P2[] {
  const o: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return o;
}
export function ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 40): P2[] {
  const o: P2[] = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    o.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return o;
}
/** a tapered limb between a (radius ra) and b (radius rb) */
export function capsule(a: P2, b: P2, ra: number, rb: number, n = 14): P2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1e-6;
  const ang = Math.atan2(dy, dx);
  const o: P2[] = [];
  const k = Math.asin(Math.max(-0.95, Math.min(0.95, (ra - rb) / L)));
  for (let i = 0; i <= n; i++) {
    const t = ang + Math.PI / 2 + k + (i / n) * (Math.PI - 2 * k);
    o.push([a[0] + Math.cos(t) * ra, a[1] + Math.sin(t) * ra]);
  }
  for (let i = 0; i <= n; i++) {
    const t = ang - Math.PI / 2 + k + (i / n) * (Math.PI + 2 * k) - Math.PI * 0;
    const tt = ang - Math.PI / 2 - k + (i / n) * (Math.PI + 2 * k);
    void t;
    o.push([b[0] + Math.cos(tt) * rb, b[1] + Math.sin(tt) * rb]);
  }
  return o;
}
export function rrect(x0: number, y0: number, x1: number, y1: number, r: number, n = 6): P2[] {
  const o: P2[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  corner(x1 - r, y0 + r, -Math.PI / 2);
  corner(x1 - r, y1 - r, 0);
  corner(x0 + r, y1 - r, Math.PI / 2);
  corner(x0 + r, y0 + r, Math.PI);
  return o;
}
/** a smooth Catmull-Rom curve through points; a point with a third value 1 is a sharp corner */
export function cr(pts: (P2 | [number, number, number])[], closed = true, n = 8): P2[] {
  const m = pts.length;
  const o: P2[] = [];
  const get = (i: number) => (closed ? pts[(i + m) % m] : pts[Math.max(0, Math.min(m - 1, i))]);
  const last = closed ? m : m - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const sharp1 = (p1 as number[])[2] === 1;
    const sharp2 = (p2 as number[])[2] === 1;
    const a = sharp1 ? p1 : p0;
    const d = sharp2 ? p2 : p3;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (q0: number, q1: number, q2: number, q3: number) => 0.5 * (2 * q1 + (-q0 + q2) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t2 + (-q0 + 3 * q1 - 3 * q2 + q3) * t3);
      o.push([f(a[0], p1[0], p2[0], d[0]), f(a[1], p1[1], p2[1], d[1])]);
    }
  }
  if (!closed) o.push([pts[m - 1][0], pts[m - 1][1]]);
  return o;
}
const tr = (pts: P2[], dx: number, dy: number, s = 1, rot = 0, ox = 0, oy = 0): P2[] => {
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  return pts.map(([x, y]) => {
    const X = (x - ox) * s;
    const Y = (y - oy) * s;
    return [X * c - Y * sn + ox + dx, X * sn + Y * c + oy + dy] as P2;
  });
};
const mirrorX = (pts: P2[], x0 = 0): P2[] => pts.map(([x, y]) => [2 * x0 - x, y] as P2).reverse();

const W1 = 1.25; // main contour (cm)
const W2 = 0.7; // detail line
const W3 = 0.45; // fine pattern line

// ---------------------------------------------------------------- the pen (records; the atlas replays)
type Op =
  | { k: 'fill'; pts: P2[]; col: string; clip?: P2[] }
  | { k: 'ink'; pts: P2[]; w: number; closed: boolean; clip?: P2[] }
  | { k: 'blot'; pts: P2[]; clip?: P2[] }
  | { k: 'gloss'; pts: P2[] }
  | { k: 'cut'; pts: P2[] }
  | { k: 'erase'; pts: P2[] }
  | { k: 'text'; str: string; x: number; y: number; size: number; font: string; align: CanvasTextAlign; col?: string };

export class Pen {
  readonly ops: Op[] = [];
  /** the clip applied to the next calls (set with clip(pts), clear with clip()) */
  private cl?: P2[];
  /** fill a shape with flat paint; inkW > 0 also inks its contour */
  fill(pts: P2[], col: string, inkW = 0) {
    this.ops.push({ k: 'fill', pts, col, clip: this.cl });
    if (inkW > 0) this.ink(pts, inkW, true);
    return this;
  }
  /** an ink stroke (one stroke of the drawing order) */
  ink(pts: P2[], w = 1, closed = false) {
    if (pts.length > 1) this.ops.push({ k: 'ink', pts, w, closed, clip: this.cl });
    return this;
  }
  /** a solid ink area (hair, a pupil): one stroke of the order */
  blot(pts: P2[]) {
    this.ops.push({ k: 'blot', pts, clip: this.cl });
    return this;
  }
  /** obsidian: where the card is glassy and glints */
  gloss(pts: P2[]) {
    this.ops.push({ k: 'gloss', pts });
    return this;
  }
  /** wipe the ink inside a shape (so overlapping limbs read as one outline: ink each at 2× width, then erase each) */
  erase(pts: P2[]) {
    this.ops.push({ k: 'erase', pts });
    return this;
  }
  /** limbs, a body: shapes painted and outlined as ONE silhouette (no seams where they overlap) */
  union(shapes: P2[][], col: string, w = W1) {
    for (const sh of shapes) this.fill(sh, col);
    for (const sh of shapes) this.ink(sh, w * 2, true);
    for (const sh of shapes) this.erase(sh);
    return this;
  }
  /** extra paper (widens the cut without paint) */
  cut(pts: P2[]) {
    this.ops.push({ k: 'cut', pts });
    return this;
  }
  /** type inked onto the card (one stroke of the order) */
  text(str: string, x: number, y: number, size: number, o: { font?: string; align?: CanvasTextAlign; col?: string } = {}) {
    this.ops.push({ k: 'text', str, x, y, size, font: o.font ?? '600 {S}px "Fraunces"', align: o.align ?? 'center', col: o.col });
    return this;
  }
  clip(pts?: P2[]) {
    this.cl = pts;
    return this;
  }
}

// ---------------------------------------------------------------- fonts
let readyP: Promise<void> | null = null;
/** wait for the faces the cards' type uses (once, before building cards with text) */
export function codexReady(): Promise<void> {
  readyP ??= (async () => {
    await loadFonts();
    await Promise.all(['600 60px "Fraunces"', 'italic 500 60px "Fraunces"', '700 60px "Inter Tight"', '500 40px "Martian Mono"'].map((f) => document.fonts.load(f)));
  })();
  return readyP;
}

// ---------------------------------------------------------------- atlas: paint, ink, trace
interface PartDef {
  id: string;
  parent?: string;
  /** drawing-space box (cm): x0, y0, x1, y1 (include the margin; the pen may draw anywhere inside) */
  box: [number, number, number, number];
  /** joint (cm) */
  pivot: P2;
  /** layer (cm, + toward the front face) */
  z: number;
  /** pixels per cm in the atlas (default the piece's) */
  res?: number;
  /** card thickness (cm) */
  thick?: number;
  paint(pen: Pen): void;
  /** not parented into the tree (posed by its owner each frame) */
  free?: boolean;
  /** where the part's joint sits in its PARENT's drawing space (default: its own pivot) */
  at?: P2;
  /** paper margin round the drawing (cm; default MARGIN): small props take a thinner one */
  margin?: number;
}

interface Cell {
  def: PartDef;
  x: number;
  y: number;
  w: number;
  h: number;
  res: number;
  pen: Pen;
}

const MARGIN = 1.1; // cm of blank paper round every drawn thing (the cut)
const ORDER_W = 3; // px: the order strokes are drawn this much wider than the ink (no blended edges under ink)

function pathOn(c: CanvasRenderingContext2D, pts: P2[], closed: boolean) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
}
const ordCol = (o: number) => {
  const v = Math.max(0, Math.min(65535, Math.round(o * 65535)));
  return `rgb(0,${v >> 8},${v & 255})`;
};

interface Atlas {
  paint: THREE.CanvasTexture;
  ink: THREE.DataTexture;
  W: number;
  H: number;
  cells: Cell[];
  alpha: Uint8ClampedArray;
  strokes: number;
}

function buildAtlas(defs: PartDef[], baseRes: number, blank: string): Atlas {
  // record
  const cells: Cell[] = defs.map((def) => {
    const pen = new Pen();
    def.paint(pen);
    const res = def.res ?? baseRes;
    const w = Math.ceil((def.box[2] - def.box[0]) * res) + 4;
    const h = Math.ceil((def.box[3] - def.box[1]) * res) + 4;
    return { def, x: 0, y: 0, w, h, res, pen };
  });
  // shelf-pack (tallest first)
  const maxW = Math.min(4096, Math.max(512, ...cells.map((c) => c.w + 4)));
  const sorted = [...cells].sort((a, b) => b.h - a.h);
  let x = 2;
  let y = 2;
  let shelf = 0;
  let W = 0;
  for (const c of sorted) {
    if (x + c.w + 2 > maxW) {
      x = 2;
      y += shelf + 2;
      shelf = 0;
    }
    c.x = x;
    c.y = y;
    x += c.w + 2;
    shelf = Math.max(shelf, c.h);
    W = Math.max(W, x);
  }
  const H = Math.ceil((y + shelf + 2) / 4) * 4;
  W = Math.ceil(W / 4) * 4;
  const mk = (opaque: boolean) => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    if (opaque) {
      c.fillStyle = '#000';
      c.fillRect(0, 0, W, H);
    }
    return [cv, c] as const;
  };
  const [pcv, pc] = mk(false);
  const [, cc] = mk(true);
  const [, oc] = mk(true);
  const [, gc] = mk(true);
  // stroke count (draw order runs over the whole piece in the order the parts were defined)
  let N = 0;
  for (const c of cells) for (const op of c.pen.ops) if (op.k === 'ink' || op.k === 'blot' || op.k === 'text') N++;
  N = Math.max(1, N);
  let idx = 0;
  for (const cell of cells) {
    const { def, res } = cell;
    const T = (c: CanvasRenderingContext2D) => c.setTransform(res, 0, 0, -res, cell.x + 2 - def.box[0] * res, cell.y + 2 + def.box[3] * res);
    for (const c of [pc, cc, oc, gc]) {
      c.save();
      c.beginPath();
      c.rect(cell.x, cell.y, cell.w, cell.h);
      c.clip();
      T(c);
      c.lineJoin = 'round';
      c.lineCap = 'round';
    }
    const ops = cell.pen.ops;
    const withClip = (c: CanvasRenderingContext2D, clip: P2[] | undefined, f: () => void) => {
      if (!clip) return f();
      c.save();
      pathOn(c, clip, true);
      c.clip();
      f();
      c.restore();
    };
    // 1. the cut: blank paper under everything, a margin wider
    pc.fillStyle = blank;
    pc.strokeStyle = blank;
    for (const op of ops) {
      if (op.k === 'text') continue;
      if ((op.k === 'fill' || op.k === 'ink' || op.k === 'blot') && op.clip) continue;
      if (op.k === 'gloss' || op.k === 'erase') continue;
      const closed = op.k !== 'ink' || op.closed;
      pathOn(pc, op.pts, closed);
      if (closed) pc.fill();
      pc.lineWidth = (op.k === 'ink' ? op.w : 0) + (def.margin ?? MARGIN) * 2;
      pc.stroke();
    }
    // 2. paint
    for (const op of ops) {
      if (op.k !== 'fill') continue;
      withClip(pc, op.clip, () => {
        pc.fillStyle = op.col;
        pathOn(pc, op.pts, true);
        pc.fill();
      });
    }
    // painted text (a coloured caption, not ink)
    for (const op of ops) {
      if (op.k !== 'text' || !op.col) continue;
      pc.save();
      pc.scale(1, -1);
      pc.font = op.font.replace('{S}', String(op.size));
      pc.textAlign = op.align;
      pc.fillStyle = op.col;
      pc.fillText(op.str, op.x, -op.y);
      pc.restore();
    }
    // 3. ink: coverage + order
    for (const op of ops) {
      if (op.k === 'ink') {
        const o0 = idx++;
        withClip(cc, op.clip, () => {
          cc.strokeStyle = '#fff';
          cc.lineWidth = op.w;
          pathOn(cc, op.pts, op.closed);
          cc.stroke();
        });
        const pts = op.closed ? [...op.pts, op.pts[0]] : op.pts;
        let L = 0;
        const acc = [0];
        for (let i = 1; i < pts.length; i++) {
          L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          acc.push(L);
        }
        withClip(oc, op.clip, () => {
          oc.lineWidth = op.w + ORDER_W / res;
          for (let i = 1; i < pts.length; i++) {
            oc.strokeStyle = ordCol((o0 + acc[i] / Math.max(L, 1e-6)) / N);
            oc.beginPath();
            oc.moveTo(pts[i - 1][0], pts[i - 1][1]);
            oc.lineTo(pts[i][0], pts[i][1]);
            oc.stroke();
          }
        });
      } else if (op.k === 'blot') {
        const o0 = idx++;
        withClip(cc, op.clip, () => {
          cc.fillStyle = '#fff';
          pathOn(cc, op.pts, true);
          cc.fill();
        });
        withClip(oc, op.clip, () => {
          oc.fillStyle = oc.strokeStyle = ordCol((o0 + 0.5) / N);
          oc.lineWidth = ORDER_W / res;
          pathOn(oc, op.pts, true);
          oc.fill();
          oc.stroke();
        });
      } else if (op.k === 'text') {
        const o0 = idx++;
        if (op.col) continue;
        for (const [c, col] of [
          [cc, '#fff'],
          [oc, ordCol((o0 + 0.5) / N)],
        ] as const) {
          c.save();
          c.scale(1, -1);
          c.font = op.font.replace('{S}', String(op.size));
          c.textAlign = op.align;
          c.fillStyle = col;
          c.fillText(op.str, op.x, -op.y);
          if (c === oc) {
            c.strokeStyle = col;
            c.lineWidth = ORDER_W / res;
            c.strokeText(op.str, op.x, -op.y);
          }
          c.restore();
        }
      } else if (op.k === 'erase') {
        cc.fillStyle = '#000';
        pathOn(cc, op.pts, true);
        cc.fill();
      } else if (op.k === 'gloss') {
        gc.fillStyle = '#fff';
        pathOn(gc, op.pts, true);
        gc.fill();
      }
    }
    for (const c of [pc, cc, oc, gc]) c.restore();
  }
  // merge the ink layers into one RGBA data texture (rows flipped to match the canvas texture's flipY)
  const cov = cc.getImageData(0, 0, W, H).data;
  const ord = oc.getImageData(0, 0, W, H).data;
  const glo = gc.getImageData(0, 0, W, H).data;
  const data = new Uint8Array(W * H * 4);
  for (let yy = 0; yy < H; yy++) {
    const src = yy * W * 4;
    const dst = (H - 1 - yy) * W * 4;
    for (let xx = 0; xx < W * 4; xx += 4) {
      data[dst + xx] = cov[src + xx];
      data[dst + xx + 1] = ord[src + xx + 1];
      data[dst + xx + 2] = ord[src + xx + 2];
      data[dst + xx + 3] = glo[src + xx];
    }
  }
  const ink = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  ink.colorSpace = THREE.NoColorSpace;
  ink.magFilter = THREE.LinearFilter;
  ink.minFilter = THREE.LinearMipmapLinearFilter;
  ink.generateMipmaps = true;
  ink.anisotropy = 8;
  ink.needsUpdate = true;
  const paint = new THREE.CanvasTexture(pcv);
  paint.colorSpace = THREE.SRGBColorSpace;
  paint.anisotropy = 8;
  paint.generateMipmaps = true;
  paint.minFilter = THREE.LinearMipmapLinearFilter;
  paint.needsUpdate = true;
  const alpha = pc.getImageData(0, 0, W, H).data;
  return { paint, ink, W, H, cells, alpha, strokes: N };
}

/** marching squares on a part's cell of the paint alpha -> closed loops in drawing cm */
function traceCell(at: Atlas, cell: Cell, f = 2, thr = 60): P2[][] {
  const gw = Math.ceil(cell.w / f) + 2;
  const gh = Math.ceil(cell.h / f) + 2;
  const A = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) {
    for (let gx = 0; gx < gw; gx++) {
      const px = cell.x + (gx - 1) * f;
      const py = cell.y + (gy - 1) * f;
      let v = 0;
      if (gx > 0 && gy > 0 && gx < gw - 1 && gy < gh - 1 && px >= 0 && py >= 0 && px < at.W && py < at.H) v = at.alpha[(py * at.W + px) * 4 + 3];
      A[gy * gw + gx] = v;
    }
  }
  const key = (x: number, y: number, d: number) => (y * gw + x) * 2 + d; // d 0 = horizontal edge (x..x+1, y), 1 = vertical (x, y..y+1)
  const ptOf = new Map<number, P2>();
  const adj = new Map<number, number[]>();
  const edgePt = (k: number): P2 => {
    let p = ptOf.get(k);
    if (p) return p;
    const d = k % 2;
    const c = (k - d) / 2;
    const x = c % gw;
    const y = (c - x) / gw;
    const a = A[y * gw + x];
    const b = d === 0 ? A[y * gw + x + 1] : A[(y + 1) * gw + x];
    const t = Math.abs(b - a) < 1e-6 ? 0.5 : clamp01((thr - a) / (b - a));
    p = d === 0 ? [x + t, y] : [x, y + t];
    ptOf.set(k, p);
    return p;
  };
  const link = (a: number, b: number) => {
    edgePt(a);
    edgePt(b);
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)!).push(a);
  };
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const tl = A[y * gw + x] > thr ? 1 : 0;
      const trr = A[y * gw + x + 1] > thr ? 1 : 0;
      const br = A[(y + 1) * gw + x + 1] > thr ? 1 : 0;
      const bl = A[(y + 1) * gw + x] > thr ? 1 : 0;
      const cs = tl * 8 + trr * 4 + br * 2 + bl;
      if (cs === 0 || cs === 15) continue;
      const T = key(x, y, 0);
      const B = key(x, y + 1, 0);
      const L = key(x, y, 1);
      const R = key(x + 1, y, 1);
      switch (cs) {
        case 1: case 14: link(L, B); break;
        case 2: case 13: link(B, R); break;
        case 3: case 12: link(L, R); break;
        case 4: case 11: link(T, R); break;
        case 6: case 9: link(T, B); break;
        case 7: case 8: link(L, T); break;
        case 5: link(L, T); link(B, R); break;
        case 10: link(T, R); link(L, B); break;
      }
    }
  }
  const seen = new Set<number>();
  const loops: P2[][] = [];
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop: P2[] = [];
    let prev = -1;
    let cur = start;
    for (let guard = 0; guard < 200000; guard++) {
      seen.add(cur);
      loop.push(ptOf.get(cur)!);
      const nb = adj.get(cur)!;
      const next = nb[0] !== prev ? nb[0] : nb[1];
      if (next === undefined || next === start) break;
      if (seen.has(next)) break;
      prev = cur;
      cur = next;
    }
    if (loop.length >= 8) loops.push(loop);
  }
  // simplify, then to drawing cm
  const toCm = (p: P2): P2 => [cell.def.box[0] + ((p[0] - 1) * f - 2) / cell.res, cell.def.box[3] - ((p[1] - 1) * f - 2) / cell.res];
  return loops.map((l) => rdpClosed(l, 0.6).map(toCm));
}

function rdp(pts: P2[], eps: number): P2[] {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0];
  const [bx, by] = pts[pts.length - 1];
  const dx = bx - ax;
  const dy = by - ay;
  const L = Math.hypot(dx, dy) || 1e-9;
  let dm = 0;
  let im = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L;
    if (d > dm) {
      dm = d;
      im = i;
    }
  }
  if (dm <= eps) return [pts[0], pts[pts.length - 1]];
  const a = rdp(pts.slice(0, im + 1), eps);
  const b = rdp(pts.slice(im), eps);
  return [...a.slice(0, -1), ...b];
}
function rdpClosed(pts: P2[], eps: number): P2[] {
  const n = pts.length;
  const h = Math.floor(n / 2);
  const a = rdp(pts.slice(0, h + 1), eps);
  const b = rdp([...pts.slice(h), pts[0]], eps);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}
const area = (p: P2[]) => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};
function inside(pt: P2, poly: P2[]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** loops (cm) -> extruded card geometry in metres relative to the pivot; uv into the atlas */
function cardGeo(loops: P2[][], cell: Cell, at: Atlas, thickCm: number): THREE.BufferGeometry {
  const big = loops.filter((l) => Math.abs(area(l)) > 2);
  const depth = big.map((l, i) => big.filter((o, j) => j !== i && Math.abs(area(o)) > Math.abs(area(l)) && inside(l[0], o)).length);
  const shapes: THREE.Shape[] = [];
  const outers: { loop: P2[]; shape: THREE.Shape }[] = [];
  const S = 0.01;
  const pv = cell.def.pivot;
  const toV = (p: P2) => new THREE.Vector2((p[0] - pv[0]) * S, (p[1] - pv[1]) * S);
  big.forEach((l, i) => {
    if (depth[i] % 2 === 0) {
      const sh = new THREE.Shape(l.map(toV));
      shapes.push(sh);
      outers.push({ loop: l, shape: sh });
    }
  });
  big.forEach((l, i) => {
    if (depth[i] % 2 === 1) {
      const host = outers.filter((o) => inside(l[0], o.loop)).sort((a, b) => Math.abs(area(a.loop)) - Math.abs(area(b.loop)))[0];
      if (host) host.shape.holes.push(new THREE.Path(l.map(toV)));
    }
  });
  const th = thickCm * S;
  const g = new THREE.ExtrudeGeometry(shapes, { depth: th, bevelEnabled: false, curveSegments: 1, steps: 1 });
  g.translate(0, 0, -th);
  const pos = g.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const xc = pos.getX(i) / S + pv[0];
    const yc = pos.getY(i) / S + pv[1];
    const px = cell.x + 2 + (xc - cell.def.box[0]) * cell.res;
    const py = cell.y + 2 + (cell.def.box[3] - yc) * cell.res;
    uv[i * 2] = px / at.W;
    uv[i * 2 + 1] = 1 - py / at.H;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the codex paper material
export interface InkU {
  uInk: { value: THREE.Texture | null };
  uDraw: { value: number };
  uErase: { value: number };
  uDrain: { value: number };
  uInkAmt: { value: number };
  uInkCol: { value: THREE.Color };
  uBlank: { value: THREE.Color };
  uLift: { value: number };
  uGlint: { value: number };
  uGlintAxis: { value: THREE.Vector3 };
  uGlintPos: { value: number };
  uGlintW: { value: number };
  uSeed: { value: number };
}
export function inkUniforms(ink: THREE.Texture | null, seed = 0): InkU {
  return {
    uInk: { value: ink },
    uDraw: { value: 1 },
    uErase: { value: 0 },
    uDrain: { value: 0 },
    uInkAmt: { value: 1 },
    uInkCol: { value: new THREE.Color('#0B0806') },
    uBlank: { value: new THREE.Color(CODEX.paper) },
    uLift: { value: 0 },
    uGlint: { value: 0 },
    uGlintAxis: { value: new THREE.Vector3(0, 1, 0) },
    uGlintPos: { value: -10 },
    uGlintW: { value: 0.03 },
    uSeed: { value: seed },
  };
}

const INK_GLSL = /* glsl */ `
uniform sampler2D uInk;
uniform float uDraw, uErase, uDrain, uInkAmt, uLift, uGlint, uGlintPos, uGlintW, uSeed;
uniform vec3 uInkCol, uBlank, uGlintAxis;
varying vec3 vPObj;
varying vec3 vNObj;
varying vec3 vTX;
varying vec3 vTY;
${NOISE}
// paper is lit, never glowing: a soft knee on the light it receives (close to the fire it saturates gently);
// white cotton a metre from the flame tops out around 0.6: warmly lit, fully readable, never glowing
vec3 paperKnee(vec3 dd) {
  float m = max(max(dd.r, dd.g), dd.b);
  float knee = 0.3;
  float mm = m > knee ? knee + (m - knee) / (1.0 + (m - knee) / 0.32) : m;
  return dd * (mm / max(m, 1e-5));
}
`;
const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));

/** [face, edge] materials for codex card (lit by the scene's lights) */
export function codexMats(paint: THREE.Texture, U: InkU, env: THREE.Texture | null): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  const face = new THREE.MeshStandardMaterial({ map: paint, alphaTest: 0.5, roughness: 0.9, metalness: 0, envMap: env, envMapIntensity: 0.012 });
  const L = CARD_LOOK;
  const B = BARE_LOOK;
  face.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPObj;\nvarying vec3 vNObj;\nvarying vec3 vTX;\nvarying vec3 vTY;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPObj = position; vNObj = normal; vTX = mat3(modelViewMatrix) * vec3(1.0, 0.0, 0.0); vTY = mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0);',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + INK_GLSL)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `#include <map_fragment>
        float inkCov = 0.0; float gloss = 0.0;
        float cardEdge = 0.0; vec2 cardOut = vec2(0.0); float cardFib = 0.5; float cardPx = 1.0;
        {
          vec3 q = vPObj * 100.0; // cm
          ${
            L.on
              ? /* glsl */ `{
            // THE CUT: how close this point is to the card's cut edge and which way is out, from the paint's alpha
            vec2 gx = vec2(dFdx(q.x), dFdy(q.x)), gy = vec2(dFdx(q.y), dFdy(q.y));
            cardPx = max(length(gx), length(gy)); // cm of card per pixel
            vec2 uvPerCm = vec2(length(vec2(dFdx(vMapUv.x), dFdy(vMapUv.x))) / max(length(gx), 1e-6), length(vec2(dFdx(vMapUv.y), dFdy(vMapUv.y))) / max(length(gy), 1e-6));
            float bw = max(${f(L.bevelCm)}, ${f(L.bevelMinPx)} * cardPx);
            vec2 br = min(bw * uvPerCm, ${f(L.bevelMaxTexels)} / vec2(textureSize(map, 0)));
            float aS = 0.0; vec2 gS = vec2(0.0);
            for (int i = 0; i < 8; i++) {
              float an = float(i) * 0.7853982 + 0.3927;
              vec2 d = vec2(cos(an), sin(an));
              float a1 = texture2D(map, vMapUv + d * br).a + 0.5 * texture2D(map, vMapUv + d * br * 0.5).a;
              aS += a1; gS += d * a1;
            }
            cardEdge = clamp(2.0 * (1.0 - aS / 12.0), 0.0, 1.0);
            cardOut = -gS;
          }`
              : ''
          }
          float back = step(vNObj.z, -0.5);
          vec4 s = texture2D(uInk, vMapUv);
          float ord = (s.g * 255.0 * 256.0 + s.b * 255.0) / 65535.0;
          // the drawing order: draw shows strokes up to uDraw; unInk rewinds from the last stroke
          float vis = step(ord, uDraw + 0.0005) * step(ord, 1.0 - uErase + 0.0005);
          // ink bleeds a little into the fibres
          float bl = vnoise(q * 1.7 + uSeed) * 0.6 + vnoise(q * 5.3) * 0.4;
          float cov = smoothstep(0.32, 0.68, s.r + (bl - 0.5) * 0.34);
          inkCov = cov * vis * uInkAmt * (1.0 - back);
          gloss = s.a * vis * (1.0 - back) * (1.0 - uDrain);
          // pigment: mineral paint mottles; amate fibre shows through everything
          float fib = vnoise(q * vec3(0.9, 6.0, 0.9)) * 0.6 + vnoise(q * vec3(4.0, 0.7, 4.0)) * 0.4;
          float mot = vnoise(q * 0.35 + 3.0) * 0.6 + vnoise(q * 1.2) * 0.4;
          vec3 paintC = diffuseColor.rgb * (0.9 + 0.12 * mot) * (0.94 + 0.1 * fib);
          vec3 blankC = uBlank * (0.9 + 0.1 * fib) * (0.96 + 0.06 * mot);
          ${
            B.on
              ? /* glsl */ `{
            // THE BLANKED CARD (BARE_LOOK): the drained front is bare stock with the drawing left as a blind emboss
            float bare = uDrain * (1.0 - back);
            if (bare > 0.0) {
              vec2 eo = ${f(B.embossTexels)} / vec2(textureSize(uInk, 0));
              float cAll = smoothstep(0.32, 0.68, s.r + (bl - 0.5) * 0.34);
              float cHi = smoothstep(0.32, 0.68, texture2D(uInk, vMapUv + vec2(-eo.x, eo.y)).r);
              float cLo = smoothstep(0.32, 0.68, texture2D(uInk, vMapUv + vec2(eo.x, -eo.y)).r);
              float blot = vnoise(q * 0.13 + 11.0) * 0.6 + mot * 0.4;
              vec3 stock = uBlank * ${f(B.tone)} * vec3(${f(B.warm[0])}, ${f(B.warm[1])}, ${f(B.warm[2])});
              stock *= (1.0 - ${f(B.mottle)} + 2.0 * ${f(B.mottle)} * blot) * (1.0 - ${f(B.fibre)} + 2.0 * ${f(B.fibre)} * fib);
              stock = mix(stock, diffuseColor.rgb * ${f(B.tone)}, ${f(B.stain)});
              stock *= 1.0 - ${f(B.ghost)} * cAll + ${f(B.emboss)} * (cHi - cLo) * (1.0 - cAll);
              stock *= 1.0 - ${f(B.edge)} * cardEdge;
              blankC = mix(blankC, stock, bare);
            }
          }`
              : ''
          }
          paintC = mix(paintC, blankC, max(uDrain, back));
          vec3 inkC = uInkCol * (0.85 + 0.3 * bl);
          diffuseColor.rgb = mix(paintC, inkC, inkCov);
          cardFib = fib;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.62, inkCov * 0.5);
        roughnessFactor = mix(roughnessFactor, 0.18, gloss);`,
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
        {
          float cardShade = 1.0; vec3 cardAdd = vec3(0.0);
          ${
            L.on
              ? /* glsl */ `{
            vec3 P = -vViewPosition;
            vec3 Nf = normal;
            // amate fibre as relief: raking firelight picks the fibres out (up close only: it fades before it could alias)
            vec3 dpx = dFdx(P), dpy = dFdy(P);
            float hx = dFdx(cardFib), hy = dFdy(cardFib);
            vec3 r1 = cross(dpy, Nf), r2 = cross(Nf, dpx);
            float det = dot(dpx, r1);
            float fibK = ${f(L.fibre)} * (1.0 - smoothstep(${f(L.fibreNear)}, ${f(L.fibreFar)}, cardPx)) * (1.0 - inkCov * 0.6);
            vec3 Nr = normalize(abs(det) * Nf - fibK * sign(det) * (hx * r1 + hy * r2) + 1e-12 * Nf);
            // the cut: the paper turns outward in a thin band at its edge, so the edge toward a light catches
            // it and the edge away from it falls into shade (what makes a cut-out read as card with thickness)
            float e = smoothstep(0.0, 1.0, cardEdge);
            vec3 outV = normalize(vTX * cardOut.x + vTY * cardOut.y + 1e-6 * Nf);
            vec3 Nb = normalize(Nr + ${f(L.tilt)} * e * outV);
            vec3 sFlat = vec3(0.0), sBev = vec3(0.0), sThru = vec3(0.0);
            #if NUM_POINT_LIGHTS > 0
            for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
              vec3 lv = pointLights[i].position - P;
              float ld = length(lv);
              vec3 Ld = lv / max(ld, 1e-4);
              vec3 c = pointLights[i].color * getDistanceAttenuation(ld, pointLights[i].distance, pointLights[i].decay);
              sFlat += c * saturate(dot(Nf, Ld)); sBev += c * saturate(dot(Nb, Ld)); sThru += c * saturate(dot(-Nf, Ld));
            }
            #endif
            #if NUM_DIR_LIGHTS > 0
            for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
              vec3 Ld = directionalLights[i].direction;
              vec3 c = directionalLights[i].color;
              sFlat += c * saturate(dot(Nf, Ld)); sBev += c * saturate(dot(Nb, Ld));
            }
            #endif
            float lF = dot(sFlat, vec3(0.3333)), lB = dot(sBev, vec3(0.3333));
            vec3 A = diffuseColor.rgb * RECIPROCAL_PI;
            // how much of the face's light really arrived (another card's shadow takes the lit cut with it)
            float got = clamp(dot(reflectedLight.directDiffuse, vec3(0.3333)) / max(dot(A * sFlat, vec3(0.3333)), 1e-5), 0.0, 1.0);
            float lit = mix(1.0, got, smoothstep(0.0, 0.25, lF / max(lB, 1e-4)));
            cardShade = mix(1.0, clamp(lB / max(lF, 1e-4), 0.0, 1.0), ${f(L.shade)} * step(1e-4, lF));
            cardAdd = A * (max(sBev - sFlat, 0.0) * lit * ${f(L.rim)} + sThru * ${f(L.thru)} * (1.0 - inkCov));
          }`
              : ''
          }
          float m0 = max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b);
          vec3 kd = paperKnee(reflectedLight.directDiffuse);
          float m1 = max(max(kd.r, kd.g), kd.b);
          reflectedLight.directDiffuse = kd * cardShade + paperKnee(cardAdd);
          reflectedLight.directSpecular *= 0.5 * (m1 / max(m0, 1e-5));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          // a sharp specular streak travelling along the blade: a thin diagonal line of light across each
          // obsidian blade it passes (not the whole blade), with a soft sheen around it
          float g = dot(vPObj, uGlintAxis) + vPObj.x * 0.6;
          float d = (g - uGlintPos) / max(uGlintW, 1e-4);
          float streak = exp(-d * d * 60.0);
          float sheen = exp(-d * d * 1.5) * 0.08;
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.66) * gloss * uGlint * (1.6 * streak + sheen);
          totalEmissiveRadiance += diffuseColor.rgb * uLift;
        }`,
      );
  };
  face.customProgramCacheKey = () => 'ps-codex-face' + (L.on ? '-look' : '') + (B.on ? '-bare' : '');
  const edge = new THREE.MeshStandardMaterial({ color: new THREE.Color(CODEX.paperEdge), roughness: 0.95, metalness: 0, envMap: env, envMapIntensity: 0.02 });
  return [face, edge];
}

// ---------------------------------------------------------------- a piece: parts in a tree, one atlas
export class CodexPiece {
  readonly root = new THREE.Group();
  /** tips over about the foot line (x axis through the origin) */
  readonly tipper = new THREE.Group();
  /** the body (lifted for leaps, lowered to sit) */
  readonly body = new THREE.Group();
  readonly parts: Record<string, THREE.Group> = {};
  readonly meshes: Record<string, THREE.Mesh> = {};
  readonly pivots: Record<string, P2> = {};
  readonly U: InkU;
  readonly atlas: Atlas;
  readonly mats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  constructor(defs: PartDef[], o: { res?: number; env?: THREE.Texture | null; shadows?: boolean; seed?: number; blank?: string } = {}) {
    const blank = o.blank ?? CODEX.paper;
    this.atlas = buildAtlas(defs, o.res ?? 6, blank);
    this.U = inkUniforms(this.atlas.ink, o.seed ?? 0);
    this.U.uBlank.value.set(blank);
    this.mats = codexMats(this.atlas.paint, this.U, o.env ?? null);
    this.root.add(this.tipper);
    this.tipper.add(this.body);
    const S = 0.01;
    const absZ: Record<string, number> = {};
    for (const cell of this.atlas.cells) {
      const d = cell.def;
      const parentPivot: P2 = d.parent ? this.pivots[d.parent] : [0, 0];
      this.pivots[d.id] = d.pivot;
      absZ[d.id] = d.z;
      const g = new THREE.Group();
      g.name = d.id;
      const pz = d.parent ? absZ[d.parent] : 0;
      const at = d.at ?? d.pivot;
      if (d.free) g.position.set(at[0] * S, at[1] * S, d.z * S);
      else g.position.set((at[0] - parentPivot[0]) * S, (at[1] - parentPivot[1]) * S, (d.z - pz) * S);
      g.userData.home = g.position.clone();
      (d.parent && !d.free ? this.parts[d.parent] : this.body).add(g);
      this.parts[d.id] = g;
      const loops = traceCell(this.atlas, cell);
      if (!loops.length) continue;
      const geo = cardGeo(loops, cell, this.atlas, d.thick ?? 0.25);
      const mesh = new THREE.Mesh(geo, this.mats);
      mesh.castShadow = o.shadows ?? true;
      mesh.receiveShadow = o.shadows ?? true;
      g.add(mesh);
      this.meshes[d.id] = mesh;
    }
  }
  /** world position of a drawing point (cm) carried by a part */
  world(part: string, x: number, y: number, out = new THREE.Vector3()) {
    const pv = this.pivots[part];
    out.set((x - pv[0]) * 0.01, (y - pv[1]) * 0.01, 0);
    this.root.updateWorldMatrix(true, true);
    return out.applyMatrix4(this.parts[part].matrixWorld);
  }
  /** ink state: draw 0..1 (strokes appear), unInk 0..1 (rewind, drain, tip) */
  ink(draw: number, unInk: number) {
    this.U.uDraw.value = draw;
    this.U.uErase.value = smooth(seg(unInk, 0, 0.58));
    this.U.uDrain.value = smooth(seg(unInk, 0.3, 0.75));
    return unInk;
  }
  /** the tip over (rotation of the tipper about x at the feet), gravity-eased with a small bounce */
  tip(unInk: number, dir = 1) {
    const u = seg(unInk, 0.75, 1);
    // falls with gravity (u^2), a little bounce on landing
    const fall = u < 0.82 ? Math.pow(u / 0.82, 2.2) : 1 - Math.sin(((u - 0.82) / 0.18) * Math.PI) * 0.06;
    this.tipper.rotation.x = -dir * fall * (Math.PI / 2 - 0.035);
  }
}

// ---------------------------------------------------------------- figure drawing kit

/**
 * The head is cut like a cut-out puppet's: the upper face (with the upper lip) is one piece, the jaw (the lower
 * lip, the chin and the jaw line back to below the ear) is a second piece in front of it, hinged in front of
 * the ear (JAW_HINGE) so it drops to open the mouth (CodexFigure.listen() drives it from the sung words). The
 * two share their inner edge (the mouth line, then back and down to the jaw's angle); the upper piece's paper
 * margin shows under the upper lip as the teeth when the mouth opens, and a dark cavity painted on it fills
 * the rest of the opening.
 */
const MOUTH_LINE: P2[] = [
  [13.2, 151.2],
  [10.6, 151.6],
  [5.0, 151.5],
  [1.2, 150.6],
  [-1.0, 147.5],
];
/** the jaw's hinge (cm, the head's drawing space; just in front of the ear spool) */
export const JAW_HINGE: P2 = [0.4, 152.6];
const sharp = (p: P2): [number, number, number] => [p[0], p[1], 1];
/** the outer contour of the upper face, from the jaw's angle round the back of the head to the mouth corner */
const UPPER_OUTER: (P2 | [number, number, number])[] = [
  sharp(MOUTH_LINE[4]),
  [-3.5, 149],
  [-11.5, 152],
  [-14.2, 161],
  [-12.5, 171],
  [-3, 176.2],
  [7.5, 173],
  [11.6, 166],
  [12.2, 162.2, 1],
  [16.8, 156.4, 1],
  [14.1, 154.4, 1],
  [14.6, 152.6],
  sharp(MOUTH_LINE[0]),
];
/** the jaw's outer contour, from the mouth corner round the lower lip and chin to the jaw's angle */
const JAW_OUTER: (P2 | [number, number, number])[] = [sharp(MOUTH_LINE[0]), [14.0, 149.8], [12.6, 146.6], [8.6, 144.6], [2.5, 145.4], sharp(MOUTH_LINE[4])];
const upperFace = () => cr([...UPPER_OUTER, ...MOUTH_LINE.slice(1, 4).map(sharp)]);
const jawShape = () => cr([...JAW_OUTER, ...MOUTH_LINE.slice(1, 4).reverse().map(sharp)]);
/** the eye (almond) and its lid (the eye a little enlarged, so the closed lid covers the eye's contour) */
const EYE: (P2 | [number, number, number])[] = [[5.4, 160.4, 1], [8.2, 162.0], [11.0, 160.9, 1], [8.0, 159.4]];
const EYE_TOP: P2 = [8.2, 162.0];

/** the jaw piece (see the head) */
function drawJaw(pen: Pen, skin: string) {
  const jaw = jawShape();
  // flat skin with no paper on its inner edge (it meets the upper face there); paper and ink round the chin
  pen.clip(jaw).fill(jaw, skin);
  pen.ink([[13.2, 151.2], [10.8, 151.5]], W2);
  pen.clip();
  pen.ink(cr(JAW_OUTER, false), W1);
}

/** the eyelid piece: it slides down over the eye to blink (scaled from the eye's top) */
function drawLid(pen: Pen, col: string) {
  const big = cr(EYE.map(([x, y, k]) => [8.2 + (x - 8.2) * 1.18, 160.7 + (y - 160.7) * 1.35, k ?? 0] as [number, number, number]));
  pen.clip(big).fill(big, col);
  // the closed lid's line, with its lashes' weight at the bottom of the lid
  pen.ink(cr([[5.0, 160.5], [8.2, 159.3], [11.3, 160.6]], false), W2 * 1.3);
  pen.clip();
}

/** a profile head facing +x: face paint, hair, eye, ear spool (returns its outline) */
function drawHead(pen: Pen, o: { skin?: string; hair?: 'knot' | 'women' | 'bob' | 'band'; paint?: string; earCol?: string; band?: string; feathers?: string[] }) {
  const skin = o.skin ?? CODEX.skin;
  const face: P2[] = upperFace();
  pen.fill(face, skin);
  if (o.paint) {
    // a band of face paint through the eye (warriors)
    pen.clip(face).fill(rrect(-1, 157.2, 18, 163.6, 1.5), o.paint).clip();
  }
  // hair
  const hairBack: P2[] = cr([
    [-12.8, 171.4],
    [-3, 176.6],
    [6.5, 173.6],
    [9.2, 169.4, 1],
    [2.5, 168.6],
    [-2.5, 166.2],
    [-5.2, 160.5],
    [-7.6, 154],
    [-11.8, 151.6],
    [-14.6, 160.8],
  ]);
  pen.blot(hairBack);
  pen.ink(cr(UPPER_OUTER, false), W1);
  // under the jaw piece (hidden until it drops): paper cut a little below the mouth line, so the opening never
  // shows through to the night; painted as the cheek behind the corner of the mouth, and in front of it the
  // mouth: the upper teeth under the lip, the dark inside
  const under = cr([[14.2, 151.1, 1], [10.6, 151.5], [5.0, 151.4], [1.2, 150.5], [-0.8, 147.7, 1], [0.4, 146.6], [4.0, 148.2], [8.5, 148.4], [12.6, 147.6], [14.0, 148.6, 1]]);
  pen.cut(under);
  pen.clip(under);
  pen.fill(rrect(-4, 140, 9.4, 153, 0.1), skin);
  pen.fill(cr([[9.0, 152.2], [16, 152.2], [16, 144], [9.0, 144]]), '#3A1612');
  pen.fill(cr([[10.2, 151.6], [15, 151.6], [15, 150.75], [10.4, 150.85]]), '#EFE5CF');
  pen.clip();
  // eye: an almond with the pupil at its top front
  const eye = cr(EYE);
  pen.fill(eye, CODEX.white);
  pen.blot(cr([[8.1, 161.95], [10.4, 161.1, 1], [9.3, 160.1], [8.0, 160.3]]));
  pen.ink(eye, W2, true);
  pen.ink([[5.0, 163.6], [8.5, 164.4], [11.4, 163.6]], W2 * 1.2);
  // nose ornament line, mouth
  pen.ink([[13.3, 151.25], [10.6, 151.6]], W2);
  pen.ink([[14.3, 155.1], [12.6, 155.6]], W3);
  // ear spool
  pen.fill(circle(-2.6, 156.6, 3.6), o.earCol ?? CODEX.jade, W2);
  pen.fill(circle(-2.6, 156.6, 1.5), CODEX.white, W3);
  if (o.hair === 'knot') {
    // the warrior's top-knot, tied with a red cord, a crest of feathers
    const knot = cr([[-6, 174.5], [-9.5, 181], [-6.5, 186.5], [-1.5, 183], [-1.2, 176.4]]);
    pen.blot(knot);
    pen.fill(rrect(-8.4, 177.2, -1.6, 179.6, 1), o.band ?? CODEX.red, W2);
    (o.feathers ?? [CODEX.quetzal, CODEX.red, CODEX.quetzal]).forEach((c, i) => {
      const a = 1.9 - i * 0.32;
      feather(pen, [-5 + i * 0.6, 184], a, 15 - i * 1.5, 3.2, c, CODEX.white);
    });
  } else if (o.hair === 'women') {
    // the two twisted tufts over the brow (how Aztec women wore their hair)
    pen.blot(cr([[-1, 174.6], [1.5, 180.2], [4.8, 181.6], [5.4, 177.4], [3.2, 174.2]]));
    pen.blot(cr([[3.4, 173.8], [7.2, 178.2], [10.2, 178.4], [9.6, 174.2], [7.4, 172.2]]));
  } else if (o.hair === 'band') {
    pen.fill(cr([[-13.6, 168.2], [-3, 173.6], [8.2, 171.2], [8.6, 168.6], [-3, 170.8], [-13.4, 165.4]]), o.band ?? CODEX.red, W2);
  }
  if (o.feathers && o.hair !== 'knot') {
    // a headband with a fan of feathers standing behind
    pen.fill(cr([[-13.4, 167.8], [-3, 173.2], [8.6, 170.6], [8.8, 167.8], [-3, 170.2], [-13.2, 165.0]]), o.band ?? CODEX.red, W2);
    o.feathers.forEach((c, i) => {
      const a = 2.25 - i * 0.24;
      feather(pen, [-8 + i * 1.5, 171], a, 22 - Math.abs(i - (o.feathers!.length - 1) / 2) * 2, 3.6, c, CODEX.white);
    });
  }
  return face;
}

/** one codex feather: a leaf shape from its quill (base) along angle `a`, banded tip */
function feather(pen: Pen, base: P2, a: number, len: number, w: number, col: string, tip: string) {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const nx = -dy;
  const ny = dx;
  const at = (u: number, s: number): P2 => [base[0] + dx * len * u + nx * w * s, base[1] + dy * len * u + ny * w * s];
  const outline = cr([at(0, 0), at(0.25, 0.85), at(0.7, 1), at(1, 0), at(0.7, -1), at(0.25, -0.85)]);
  pen.fill(outline, col);
  pen.clip(outline).fill(cr([at(0.78, 1.4), at(1.2, 0), at(0.78, -1.4), at(0.7, 0)]), tip).clip();
  pen.ink(outline, W2, true);
  pen.ink([at(0.04, 0), at(0.92, 0)], W3);
}

/** a fist holding something (facing +x), centred at c */
function fist(pen: Pen, c: P2, skin: string, rot = 0) {
  // four curled fingers (a knuckle bump each along the front, a crease between each), the thumb its own lobe across them,
  // with its nail (sweep 8: a lump with three hairlines, seen large in pre P7 and on every sword arm)
  const f = tr(cr([[-3.6, -3.6], [1.2, -4.2], [3.6, -3.7], [4.7, -2.7], [4.3, -1.9], [5.0, -0.9], [4.5, 0], [5.0, 0.9], [4.4, 1.9], [4.5, 2.9], [3.4, 3.9], [0.8, 4.1], [-2.8, 3.8], [-4.4, 0]]), c[0], c[1], 1, rot);
  pen.fill(f, skin, W1);
  for (const y of [-1.9, 0, 1.9]) pen.ink(tr([[0.9, y + 0.1], [4.2, y]], c[0], c[1], 1, rot), W2 * 0.8);
  const th = tr(cr([[-3.6, 0.5], [0.0, 1.1], [3.2, 2.5], [3.3, 3.9], [1.8, 4.3], [-0.9, 3.6], [-3.4, 2.9]]), c[0], c[1], 1, rot);
  pen.fill(th, skin, W2);
  pen.fill(tr(cr([[1.9, 2.5], [3.0, 2.9], [3.0, 3.7], [2.0, 3.8]]), c[0], c[1], 1, rot), CODEX.white, W3);
}

/** an open codex hand (palm forward, fingers together, thumb up) at c, pointing along rot */
function openHand(pen: Pen, c: P2, skin: string, rot = 0) {
  const f = tr(
    cr([[-3, -3.2], [6.5, -2.6], [9.2, -1.2, 1], [9.0, 0.8], [3.6, 1.4], [4.6, 4.8, 1], [2.4, 5.0], [-0.8, 2.4], [-3.4, 2.6]]),
    c[0],
    c[1],
    1,
    rot,
  );
  pen.fill(f, skin, W1);
  pen.ink(tr([[3.4, -0.6], [8.2, -0.4]], c[0], c[1], 1, rot), W3);
  pen.ink(tr([[2.8, -1.8], [7.4, -1.7]], c[0], c[1], 1, rot), W3);
  pen.ink(tr([[3.6, 0.5], [8.2, 0.45]], c[0], c[1], 1, rot), W3);
}

/** a profile foot (facing +x) with a sandal: heel at hx, toe forward */
function foot(pen: Pen, hx: number, skin: string, sandal: string = CODEX.white) {
  const f = cr([[hx, 0.2, 1], [hx + 22, 0.2, 1], [hx + 22.5, 2.4], [hx + 15, 5.2], [hx + 9.6, 9.6], [hx + 4.2, 10.5], [hx + 0.4, 6.2]]);
  pen.fill(f, skin);
  pen.fill(rrect(hx - 0.6, -0.4, hx + 22.6, 1.8, 0.8), sandal);
  pen.fill(cr([[hx - 0.8, 1.2, 1], [hx + 5.6, 1.2], [hx + 5.4, 8.6], [hx + 0.4, 9.4], [hx - 1.2, 5]]), sandal);
  pen.ink(f, W1, true);
  pen.ink(rrect(hx - 0.6, -0.4, hx + 22.6, 1.8, 0.8), W2, true);
  pen.ink(cr([[hx - 0.8, 1.2, 1], [hx + 5.6, 1.2], [hx + 5.4, 8.6], [hx + 0.4, 9.4], [hx - 1.2, 5]]), W2, true);
  pen.ink([[hx + 8, 2], [hx + 12.5, 6.8]], W2);
  pen.ink([[hx + 13, 1.6], [hx + 10.2, 6.4]], W3);
}

/** quilted cotton armour pattern (a diamond lattice) inside a clip shape */
function quilt(pen: Pen, clip: P2[], box: [number, number, number, number], step = 6.5, col = 'rgba(0,0,0,0)') {
  void col;
  pen.clip(clip);
  const [x0, y0, x1, y1] = box;
  const span = (x1 - x0) + (y1 - y0);
  for (let s = -span; s < span; s += step) {
    pen.ink([[x0 + s, y0], [x0 + s + (y1 - y0), y1]], W3);
    pen.ink([[x1 - s, y0], [x1 - s - (y1 - y0), y1]], W3);
  }
  pen.clip();
}

/** a round feathered shield (chimalli) centred at c, radius r */
function drawShield(pen: Pen, c: P2, r: number, design: ShieldDesign) {
  // feather fringe hanging from the lower half
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * 0.12 - (i / (n - 1)) * Math.PI * 0.76;
    const bx = c[0] + Math.cos(a) * r * 0.86;
    const by = c[1] + Math.sin(a) * r * 0.86;
    feather(pen, [bx, by], -Math.PI / 2 + (a + Math.PI / 2) * 0.35, r * 0.62, r * 0.13, i % 2 ? design.fringe2 : design.fringe, CODEX.white);
  }
  const disc = circle(c[0], c[1], r, 72);
  pen.fill(disc, design.field);
  pen.fill(circle(c[0], c[1], r * 0.86, 72), design.ring);
  pen.fill(circle(c[0], c[1], r * 0.72, 72), design.field);
  if (design.kind === 'rings') {
    pen.fill(circle(c[0], c[1], r * 0.5, 64), design.mark);
    pen.fill(circle(c[0], c[1], r * 0.28, 48), design.ring);
    pen.ink(circle(c[0], c[1], r * 0.5, 64), W2, true);
    pen.ink(circle(c[0], c[1], r * 0.28, 48), W2, true);
  } else if (design.kind === 'down') {
    // the down-ball pattern: tufts of white down in rows
    for (let yy = -2; yy <= 2; yy++)
      for (let xx = -2; xx <= 2; xx++) {
        const px = c[0] + (xx + (yy % 2 ? 0.5 : 0)) * r * 0.27;
        const py = c[1] + yy * r * 0.25;
        if (Math.hypot(px - c[0], py - c[1]) > r * 0.6) continue;
        pen.fill(circle(px, py, r * 0.075, 20), CODEX.white, W3);
      }
  } else if (design.kind === 'fret') {
    // a stepped fret band (xicalcoliuhqui) across the field
    const band = rrect(c[0] - r * 0.72, c[1] - r * 0.17, c[0] + r * 0.72, c[1] + r * 0.17, 1);
    pen.clip(circle(c[0], c[1], r * 0.72, 64)).fill(band, design.mark).clip();
    const s = r * 0.17;
    for (let k = -2; k <= 2; k++) {
      const x = c[0] + k * s * 2.1;
      const y = c[1];
      pen.ink([[x - s, y - s * 0.6], [x - s, y + s * 0.6], [x + s * 0.4, y + s * 0.6], [x + s * 0.4, y - s * 0.1], [x - s * 0.3, y - s * 0.1]], W2);
    }
    pen.ink(band, W2, true);
  } else {
    // quartered
    pen.clip(circle(c[0], c[1], r * 0.72, 64));
    pen.fill([[c[0], c[1]], [c[0] + r, c[1]], [c[0] + r, c[1] + r], [c[0], c[1] + r]], design.mark);
    pen.fill([[c[0], c[1]], [c[0] - r, c[1]], [c[0] - r, c[1] - r], [c[0], c[1] - r]], design.mark);
    pen.clip();
    pen.ink([[c[0] - r * 0.72, c[1]], [c[0] + r * 0.72, c[1]]], W2);
    pen.ink([[c[0], c[1] - r * 0.72], [c[0], c[1] + r * 0.72]], W2);
  }
  pen.ink(circle(c[0], c[1], r * 0.72, 72), W2, true);
  pen.ink(circle(c[0], c[1], r * 0.86, 72), W2, true);
  pen.ink(disc, W1, true);
  // tassels on the rim
  for (const a of [0.5, 2.64]) {
    const p: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    pen.fill(circle(p[0], p[1], r * 0.07, 16), CODEX.red, W3);
  }
}

export interface ShieldDesign {
  kind: 'rings' | 'down' | 'fret' | 'quarter';
  field: string;
  ring: string;
  mark: string;
  fringe: string;
  fringe2: string;
}
export const SHIELDS: Record<string, ShieldDesign> = {
  skeptic: { kind: 'fret', field: CODEX.yellow, ring: CODEX.red, mark: CODEX.turquoise, fringe: CODEX.red, fringe2: CODEX.quetzal },
  you: { kind: 'rings', field: CODEX.white, ring: CODEX.turquoise, mark: CODEX.red, fringe: CODEX.quetzal, fringe2: CODEX.yellow },
  w1: { kind: 'down', field: CODEX.turquoise, ring: CODEX.yellow, mark: CODEX.white, fringe: CODEX.red, fringe2: CODEX.white },
  w2: { kind: 'quarter', field: CODEX.yellow, ring: CODEX.red, mark: CODEX.red, fringe: CODEX.quetzal, fringe2: CODEX.quetzal },
  w3: { kind: 'rings', field: CODEX.red, ring: CODEX.white, mark: CODEX.yellow, fringe: CODEX.yellow, fringe2: CODEX.red },
  w4: { kind: 'fret', field: CODEX.white, ring: CODEX.quetzal, mark: CODEX.red, fringe: CODEX.white, fringe2: CODEX.quetzal },
  w5: { kind: 'down', field: CODEX.red, ring: CODEX.turquoise, mark: CODEX.white, fringe: CODEX.turquoise, fringe2: CODEX.yellow },
};

/** the macuahuitl: a flat wooden sword edged with obsidian blades, drawn upward from the grip at (0,0) */
function drawMacuahuitl(pen: Pen, len = 84, w = 8.6) {
  const grip = rrect(-1.9, -12, 1.9, 4, 1.6);
  const blade = cr([[-w / 2, 2, 1], [w / 2, 2, 1], [w / 2 + 0.6, len - 8], [w * 0.3, len], [-w * 0.3, len], [-w / 2 - 0.6, len - 8]]);
  // obsidian blades along both edges (small rectangles set into the wood)
  const blades: P2[][] = [];
  const nb = 9;
  for (let i = 0; i < nb; i++) {
    const y = 10 + (i / (nb - 1)) * (len - 20);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.2);
      const pts = cr([[x - s * 1.4, y - 3.1, 1], [x + s * 2.2, y - 2.6], [x + s * 2.6, y + 2.6], [x - s * 1.4, y + 3.1, 1]]);
      blades.push(pts);
    }
  }
  for (const b of blades) {
    pen.fill(b, CODEX.obs);
    pen.gloss(b);
  }
  pen.fill(blade, CODEX.wood);
  pen.clip(blade);
  for (let i = 0; i < 4; i++) pen.ink([[-w / 2 + 1.6 + i * 1.9, 4], [-w / 2 + 1.4 + i * 1.9, len - 4]], W3 * 0.7);
  pen.clip();
  pen.fill(grip, CODEX.woodDeep);
  pen.fill(rrect(-2.4, -2.4, 2.4, 0.2, 0.8), CODEX.red, W2);
  pen.ink(blade, W1, true);
  pen.ink(grip, W2, true);
  for (const b of blades) pen.ink(b, W3, true);
  // the wrist cord
  pen.ink(cr([[1.6, -11], [5, -15], [3.2, -18.5], [-0.4, -15.5]], false), W2);
}

/** a conch shell trumpet, mouth at (0,0) pointing -x, held across the front */
function drawConch(pen: Pen) {
  const shell = cr([[-2, -1, 1], [6, -6.4], [16, -5.2], [22.6, -1.4], [24.2, 1.8, 1], [19, 5.2], [10, 7.2], [2.4, 5.8], [-2.2, 3.2, 1]]);
  pen.fill(shell, CODEX.white);
  pen.clip(shell).fill(cr([[-3, -1], [8, -5], [6, 4], [-3, 3.6]]), '#E7A38C').clip();
  pen.ink(shell, W1, true);
  pen.ink(cr([[8.5, -5.5], [10.6, 0], [9, 6.6]], false), W3);
  pen.ink(cr([[14.4, -5.4], [16, 0.4], [14.8, 6]], false), W3);
  pen.ink(cr([[19.6, -3], [20.6, 1], [19.4, 4.4]], false), W3);
}

// ---------------------------------------------------------------- the figures
export type FigureKind = 'lookout' | 'skeptic' | 'you' | 'w1' | 'w2' | 'w3' | 'w4' | 'w5';

interface FigSpec {
  skin: string;
  /** torso garment */
  armour: 'quilt' | 'tunic' | 'cape';
  armourCol: string;
  trim: string;
  loin: string;
  hair: 'knot' | 'women' | 'band' | 'bob';
  band?: string;
  feathers?: string[];
  facePaint?: string;
  ear?: string;
  shield?: ShieldDesign;
  weapon: 'macuahuitl' | 'spear' | 'conch' | 'none';
  cape?: string;
  skirt?: string;
  seated?: boolean;
  scroll: { fill: string; edge: string; ink: string };
}

const SPECS: Record<FigureKind, FigSpec> = {
  lookout: {
    skin: CODEX.skinLight,
    armour: 'tunic',
    armourCol: CODEX.white,
    trim: CODEX.red,
    loin: CODEX.white,
    hair: 'women',
    feathers: [CODEX.quetzal, CODEX.turquoise, CODEX.quetzal, CODEX.yellow, CODEX.quetzal],
    band: CODEX.turquoise,
    ear: CODEX.turquoise,
    weapon: 'conch',
    cape: CODEX.turquoise,
    skirt: CODEX.white,
    scroll: { fill: CODEX.turquoise, edge: CODEX.turquoise, ink: CODEX.ink },
  },
  skeptic: {
    skin: CODEX.skin,
    armour: 'quilt',
    armourCol: CODEX.white,
    trim: CODEX.red,
    loin: CODEX.red,
    hair: 'knot',
    band: CODEX.red,
    feathers: [CODEX.red, CODEX.yellow, CODEX.red],
    facePaint: CODEX.red,
    ear: CODEX.jade,
    shield: SHIELDS.skeptic,
    weapon: 'macuahuitl',
    seated: true,
    scroll: { fill: CODEX.obs, edge: CODEX.red, ink: CODEX.ink },
  },
  you: { skin: CODEX.skin, armour: 'quilt', armourCol: CODEX.white, trim: CODEX.turquoise, loin: CODEX.white, hair: 'band', band: CODEX.turquoise, ear: CODEX.jade, shield: SHIELDS.you, weapon: 'spear', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
  w1: { skin: CODEX.skinDeep, armour: 'quilt', armourCol: '#E9D9A6', trim: CODEX.red, loin: CODEX.red, hair: 'knot', band: CODEX.yellow, feathers: [CODEX.white, CODEX.red], ear: CODEX.yellow, shield: SHIELDS.w1, weapon: 'macuahuitl', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
  w2: { skin: CODEX.skin, armour: 'quilt', armourCol: CODEX.white, trim: CODEX.quetzal, loin: CODEX.white, hair: 'band', band: CODEX.red, facePaint: CODEX.ink, ear: CODEX.jade, shield: SHIELDS.w2, weapon: 'spear', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
  w3: { skin: CODEX.skinLight, armour: 'tunic', armourCol: CODEX.red, trim: CODEX.yellow, loin: CODEX.white, hair: 'knot', band: CODEX.turquoise, feathers: [CODEX.quetzal, CODEX.quetzal], ear: CODEX.turquoise, shield: SHIELDS.w3, weapon: 'macuahuitl', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
  w4: { skin: CODEX.skinDeep, armour: 'quilt', armourCol: CODEX.yellow, trim: CODEX.red, loin: CODEX.red, hair: 'band', band: CODEX.white, ear: CODEX.jade, shield: SHIELDS.w4, weapon: 'spear', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
  w5: { skin: CODEX.skin, armour: 'tunic', armourCol: CODEX.turquoise, trim: CODEX.white, loin: CODEX.white, hair: 'knot', band: CODEX.red, feathers: [CODEX.yellow, CODEX.red, CODEX.yellow], facePaint: CODEX.yellow, ear: CODEX.red, shield: SHIELDS.w5, weapon: 'macuahuitl', scroll: { fill: CODEX.yellow, edge: CODEX.yellow, ink: CODEX.ink } },
};

/** joints (cm, drawing space) */
const J = {
  hipF: [3, 90] as P2,
  hipB: [-5, 90] as P2,
  shF: [3, 134] as P2,
  shB: [-6, 134] as P2,
  elbowF: [3, 108] as P2,
  elbowB: [-6, 108] as P2,
  neck: [0, 143] as P2,
};

/** where each hand grips (drawing space, arms hanging) */
const HAND_F: P2 = [J.elbowF[0] + 0.5, J.elbowF[1] - 26.5];
const HAND_B: P2 = [J.elbowB[0] + 0.5, J.elbowB[1] - 26.5];

/**
 * the knapper's kit (the skeptic, seated: `pose({ seat: 1, knap: [strike times] })`, heroes/ps-knap.ts):
 * the hammerstone in the near hand, the obsidian core on a leather pad on the near thigh, the flakes it
 * sheds, and his macuahuitl laid by, leaning on the stone behind him.
 */
const FLAKES = 10;
const KNAP_PARTS = ['hammer', 'core', 'pad', 'bladeRest', ...Array.from({ length: FLAKES }, (_, i) => 'flake' + i)];
function knapParts(): PartDef[] {
  const out: PartDef[] = [];
  // the hammerstone: a river cobble held in the far fist, its centre HAMMER.ahead along the hand
  out.push({
    id: 'hammer',
    parent: 'armBF',
    box: [-HAMMER.r - 2, HAMMER.ahead - HAMMER.r - 2, HAMMER.r + 2, HAMMER.ahead + HAMMER.r + 2],
    pivot: [0, 0],
    at: HAND_B,
    res: 18,
    // in front of the body, just behind the core (its far fist is behind the body: the stone is in it)
    z: 2.9,
    margin: HAMMER_MARGIN,
    paint(pen) {
      const c: P2 = [0, HAMMER.ahead];
      const r = HAMMER.r;
      const st = cr([
        [c[0] - r * 0.98, c[1] - r * 0.1],
        [c[0] - r * 0.6, c[1] - r * 0.86],
        [c[0] + r * 0.35, c[1] - r * 1.0],
        [c[0] + r * 0.95, c[1] - r * 0.35],
        [c[0] + r * 0.9, c[1] + r * 0.55],
        [c[0] + r * 0.2, c[1] + r * 1.0],
        [c[0] - r * 0.7, c[1] + r * 0.78],
      ]);
      pen.fill(st, '#8E887D', W1);
      pen.clip(st);
      // a lighter band of quartz and the battered striking face (pecked white)
      pen.fill(cr([[c[0] - r, c[1] + 0.6], [c[0] + r, c[1] - 0.4], [c[0] + r, c[1] + 0.5], [c[0] - r, c[1] + 1.5]]), '#B4AC9C');
      for (let i = 0; i < 9; i++) {
        const a = -0.9 + i * 0.22;
        pen.fill(circle(c[0] + Math.cos(a) * r * 0.86, c[1] + Math.sin(a) * r * 0.86, 0.28, 8), '#D8D1C2');
      }
      pen.clip();
    },
  });
  // the core: a nodule of obsidian on the pad, its platform flat on top, flake scars on its faces
  const coreShape = CORE_SHAPE.map(([x, y]) => [x + CORE_AT[0], y + CORE_AT[1]] as P2);
  out.push({
    id: 'core',
    box: [CORE_AT[0] - 10, CORE_AT[1] - 2, CORE_AT[0] + 10, CORE_AT[1] + 11],
    pivot: CORE_AT,
    res: 18,
    z: 3.0,
    free: true,
    margin: CORE_MARGIN,
    paint(pen) {
      const sh = coreShape.map((p, i) => (i === CORNER_I ? ([p[0], p[1], 1] as [number, number, number]) : ([p[0], p[1]] as P2)));
      const body = cr(sh as P2[], true, 4);
      pen.fill(body, CODEX.obs);
      pen.clip(body);
      // the faceted, glassy faces: older flake scars in two tones of black glass
      const [cx, cy] = CORE_AT;
      pen.fill(cr([[cx - 2, cy + 9], [cx + 7.5, cy + 9], [cx + 7.6, cy + 3.6], [cx + 3.2, cy + 5.2]]), '#262331');
      pen.fill(cr([[cx - 8, cy + 3], [cx - 3.6, cy + 6.2], [cx + 0.6, cy + 2.4], [cx - 2.8, cy - 0.5]]), '#1E1C27');
      for (const [a, b, r] of [[cx + 4.2, cy + 7.6, 2.4], [cx + 5.0, cy + 7.2, 3.6], [cx - 3.4, cy + 2.6, 2.2]] as const)
        pen.ink(cr([[a - r, b - r * 0.3], [a - r * 0.3, b - r * 0.75], [a + r * 0.4, b - r * 0.8]], false), W3 * 0.7);
      // the glassy sheen a codex painter gives obsidian: two pale crescents along the facets
      pen.fill(cr([[cx - 3.5, cy + 9.4], [cx + 3.0, cy + 9.9], [cx + 6.2, cy + 9.5], [cx + 2.6, cy + 9.2], [cx - 2.6, cy + 8.9]]), '#8E93AA');
      pen.fill(cr([[cx + 8.4, cy + 9.0], [cx + 9.2, cy + 5.6], [cx + 8.8, cy + 2.2], [cx + 8.3, cy + 5.4]]), '#6D7189');
      pen.clip();
      pen.gloss(body);
      pen.ink(body, W1, true);
    },
  });
  // the pad: folded leather on the near thigh, over the knee (the seated legs' ground coordinates)
  out.push({
    id: 'pad',
    parent: 'legsSeat',
    box: [6, 44, 36, 62],
    pivot: [0, 44],
    z: 1.7,
    margin: PROP_MARGIN,
    paint(pen) {
      const pad = cr([[9, 53.6, 1], [9.6, 56.9], [18, 57.2], [26.5, 57.0], [30.6, 55.4], [32.6, 51.2], [32.0, 48.4, 1], [29.6, 49.0], [28.6, 52.6], [24, 54.6], [12, 54.2]]);
      pen.fill(pad, '#7A4A2B', W1);
      pen.ink(cr([[11, 55.6], [20, 56.0], [27.5, 55.6], [30.5, 52.5]], false), W3);
      // a thong tying it round the knee
      pen.ink([[29.4, 56.2], [30.9, 49.4]], W2);
    },
  });
  // his macuahuitl laid by, leaning against the stone at his side (in front of the stone, behind his arms)
  out.push({
    id: 'bladeRest',
    box: [-10, -22, 10, 88],
    pivot: [0, -12],
    res: 16,
    z: 2.4,
    free: true,
    paint(pen) {
      drawMacuahuitl(pen);
    },
  });
  // flakes: even slots a flake, odd slots a small chip; glassy black, no paper of their own
  for (let i = 0; i < FLAKES; i++) {
    const big = i % 2 === 0;
    const s = big ? 1.45 : 0.8;
    out.push({
      id: 'flake' + i,
      box: [-3.4, -2.4, 3.4, 2.4],
      pivot: [0, 0],
      res: 30,
      z: 3.1,
      free: true,
      margin: 0.12,
      paint(pen) {
        const j = (k: number) => 0.18 * Math.sin(i * 3.1 + k * 1.7);
        const f = cr([[-1.7 * s, -0.5 * s + j(1)], [-0.4 * s, -0.95 * s], [1.6 * s, -0.4 * s + j(2), 1], [0.9 * s, 0.7 * s], [-1.2 * s, 0.75 * s + j(3)]]);
        pen.fill(f, CODEX.obs);
        pen.gloss(f);
        pen.clip(f).fill(cr([[-0.6 * s, 0.1 * s], [1.2 * s, -0.2 * s], [0.4 * s, 0.6 * s]]), '#2C2938');
        // a thin glassy edge catching the fire, so a flake reads against the dark sand
        pen.fill(cr([[-1.4 * s, 0.55 * s], [0.9 * s, 0.62 * s], [1.5 * s, -0.3 * s], [0.8 * s, 0.35 * s], [-1.2 * s, 0.35 * s]]), '#A7AAC0').clip();
      },
    });
  }
  return out;
}

function figureParts(kind: FigureKind): PartDef[] {
  const s = SPECS[kind];
  const skin = s.skin;
  const torsoShape: P2[] = cr([
    [-6, 147],
    [6.5, 147],
    [8, 140],
    [14.5, 133],
    [14.8, 118],
    [11, 101],
    [12.5, 88],
    [-14, 87],
    [-12.5, 102],
    [-15.5, 120],
    [-14.5, 136],
  ]);
  const parts: PartDef[] = [];
  const armed = s.weapon === 'macuahuitl' || s.weapon === 'spear';
  const armPart = (id: string, sh: P2, el: P2, z: number, back: boolean): PartDef[] => {
    const col = back ? CODEX.skinDeep : skin;
    const wr: P2 = [el[0], el[1] - 24];
    const out: PartDef[] = [
      {
        id: id + 'U',
        parent: 'torso',
        box: [sh[0] - 9, el[1] - 8, sh[0] + 9, sh[1] + 9],
        pivot: sh,
        z,
        paint(pen) {
          const up = capsule(sh, el, 6.6, 5.6);
          pen.union([up], col);
          if (s.armour === 'quilt') {
            // a short quilted sleeve
            const sl = capsule(sh, [sh[0] + (el[0] - sh[0]) * 0.45, sh[1] + (el[1] - sh[1]) * 0.45], 7.2, 6.6);
            pen.fill(sl, s.armourCol, W1);
            quilt(pen, sl, [sh[0] - 9, sh[1] - 18, sh[0] + 9, sh[1] + 9], 5.2);
          }
          // a cuff band
          pen.fill(rrect(el[0] - 5.4, el[1] + 2, el[0] + 5.4, el[1] + 5, 1), s.trim, W2);
        },
      },
      {
        id: id + 'F',
        parent: id + 'U',
        box: [el[0] - 9, wr[1] - 6, el[0] + 9, el[1] + 8],
        pivot: el,
        z: z + 0.3,
        paint(pen) {
          pen.union([capsule(el, wr, 5.6, 4.4)], col);
          pen.fill(rrect(wr[0] - 4.6, wr[1] + 2.5, wr[0] + 4.6, wr[1] + 5.2, 1), s.trim, W2);
        },
      },
    ];
    // hands: the near hand has an open and a closed version (shown by `hold`); the far hand grips the weapon
    const fistDef = (hid: string): PartDef => ({
      id: hid,
      parent: id + 'F',
      box: [wr[0] - 8, wr[1] - 10, wr[0] + 8, wr[1] + 4],
      pivot: wr,
      z: z + 0.45,
      paint(pen) {
        fist(pen, [wr[0] + 0.5, wr[1] - 2.5], col, -Math.PI / 2);
      },
    });
    const openDef = (hid: string): PartDef => ({
      id: hid,
      parent: id + 'F',
      box: [wr[0] - 8, wr[1] - 14, wr[0] + 8, wr[1] + 4],
      pivot: wr,
      z: z + 0.45,
      paint(pen) {
        openHand(pen, [wr[0], wr[1] - 2], col, -Math.PI / 2);
      },
    });
    if (back) out.push(armed ? fistDef(id + 'Hf') : openDef(id + 'Ho'));
    else out.push(openDef(id + 'Ho'), fistDef(id + 'Hf'));
    return out;
  };
  // torso (with hips/loincloth, neck)
  parts.push({
    id: 'torso',
    box: [-24, 58, 22, 152],
    pivot: [0, 90],
    z: 0,
    paint(pen) {
      // neck
      pen.fill(cr([[-5.6, 140], [6.4, 140], [6.4, 149], [-5.8, 150]]), skin, W1);
      if (s.armour === 'quilt') {
        pen.fill(torsoShape, s.armourCol);
        quilt(pen, torsoShape, [-24, 84, 22, 150], 6.4);
        pen.ink(torsoShape, W1, true);
        // a border at the hem
        pen.clip(torsoShape).fill(rrect(-20, 84, 20, 92.5, 0.5), s.trim).clip();
        pen.ink([[-14.2, 92.6], [12.4, 92.6]], W2);
      } else {
        pen.fill(torsoShape, s.armourCol);
        pen.clip(torsoShape).fill(rrect(-20, 84, 20, 93, 0.5), s.trim).clip();
        pen.ink([[-14.2, 93], [12.4, 93]], W2);
        // neckline
        pen.fill(cr([[-5.5, 146.5], [6.6, 146.6], [9.4, 138.6], [0, 135.4], [-8, 139]]), s.trim, W2);
        pen.ink(torsoShape, W1, true);
        // folds
        pen.ink(cr([[4, 130], [6, 116], [5, 100]], false), W3);
        pen.ink(cr([[-6, 130], [-8, 114], [-7, 98]], false), W3);
      }
      // loincloth / skirt
      if (s.skirt) {
        const sk = cr([[-15, 92], [13, 92], [16, 64, 1], [-17, 64, 1]]);
        pen.fill(sk, s.skirt, W1);
        pen.clip(sk).fill(rrect(-20, 64, 20, 69.5, 0.5), s.trim).clip();
        pen.ink([[-16.6, 69.5], [15.6, 69.5]], W2);
        for (let i = 0; i < 6; i++) pen.fill(circle(-12 + i * 5, 66.8, 0.9, 12), CODEX.white);
      } else {
        const lc = cr([[8, 92], [14.5, 91.5], [16.2, 70, 1], [11.6, 70, 1], [9.4, 86]]);
        pen.fill(lc, s.loin, W1);
        pen.ink([[11.8, 74], [16, 74]], W3);
        pen.fill(cr([[-14, 92], [12.6, 92], [12, 85.5], [-13, 85]]), s.loin, W1);
      }
    },
  });
  // far arm, far leg (behind the torso)
  parts.push(...armPart('armB', J.shB, J.elbowB, -4, true));
  parts.push({
    id: 'legB',
    box: [-30, -2, 12, 98],
    pivot: J.hipB,
    z: -2.5,
    paint(pen) {
      pen.union([capsule(J.hipB, [-6, 50], 9.4, 6.8), capsule([-6, 50], [-8, 10], 6.8, 4.6)], CODEX.skinDeep);
      foot(pen, -15, CODEX.skinDeep, CODEX.paperEdge);
      pen.ink(cr([[-11.5, 52], [-6, 55], [-0.5, 51.5]], false), W2);
    },
  });
  // the cape behind the body (lookout)
  if (s.cape) {
    parts.push({
      id: 'cape',
      parent: 'torso',
      box: [-34, 76, 8, 150],
      pivot: J.neck,
      z: -3.2,
      paint(pen) {
        const cape = cr([[-4, 146], [4, 145], [2, 132], [-14, 92, 1], [-31, 84, 1], [-26, 112], [-16, 136]]);
        pen.fill(cape, s.cape!, W1);
        pen.clip(cape);
        for (let i = 0; i < 5; i++) pen.ink(cr([[-6 - i * 2, 142 - i], [-12 - i * 3.4, 118], [-18 - i * 3, 88]], false), W3);
        pen.fill(cr([[-14, 92], [-31, 84], [-30.4, 90], [-15, 98]]), CODEX.red);
        pen.clip();
        // a knot at the shoulder
        pen.fill(circle(5, 140.5, 2.8), CODEX.red, W2);
      },
    });
  }
  // seated legs (skeptic): sitting on a low stone, knees up, feet flat (drawn in ground coordinates:
  // feet at y = 0; the body drops SEAT_DROP while they show)
  if (s.seated) {
    parts.push({
      id: 'legsSeat',
      box: [-26, -2, 48, 64],
      pivot: [0, 44],
      z: 1.5,
      paint(pen) {
        // the stone
        const stone = cr([[-24, 0, 1], [16, 0, 1], [17, 18], [10, 40], [-20, 41], [-25, 20]]);
        pen.fill(stone, '#6E6A63', W1);
        pen.clip(stone);
        pen.ink(cr([[-20, 30], [-6, 34], [10, 30]], false), W3);
        pen.ink(cr([[-18, 12], [-2, 16], [12, 10]], false), W3);
        pen.clip();
        // far leg, then near leg: thigh forward, shin down
        pen.union([capsule([-4, 44], [26, 50], 9.2, 6.8), capsule([26, 50], [31, 10], 6.8, 4.6)], CODEX.skinDeep);
        foot(pen, 25, CODEX.skinDeep, CODEX.paperEdge);
        pen.union([capsule([0, 44], [22, 47], 9.6, 7), capsule([22, 47], [24, 9], 7, 4.8)], skin);
        foot(pen, 18, skin);
        pen.fill(cr([[-6, 52], [14, 52], [16, 40], [-6, 38]]), s.loin, W1);
      },
    });
  }
  // kneeling legs (lookout, skeptic): the near knee down on the sand, the far foot planted forward
  if (kind === 'lookout' || kind === 'skeptic') {
    parts.push({
      id: 'legsKneel',
      box: [-34, -2, 44, 60],
      pivot: [0, 52],
      z: 1.5,
      paint(pen) {
        // far leg: thigh forward, shin down to a planted foot
        pen.union([capsule([-4, 52], [24, 46], 9.2, 6.8), capsule([24, 46], [22, 9], 6.8, 4.6)], CODEX.skinDeep);
        foot(pen, 16, CODEX.skinDeep, CODEX.paperEdge);
        // near leg: thigh down to the knee on the sand, shin lying back, toes tucked
        pen.union([capsule([2, 52], [10, 8], 9.8, 7), capsule([10, 8], [-22, 6], 7, 4.6)], skin);
        pen.fill(cr([[-24, 0.4, 1], [-20, 0.4, 1], [-19, 9], [-24, 10.5], [-30, 6.5]]), skin, W1);
        if (s.skirt) {
          const sk = cr([[-15, 56], [14, 56], [22, 30, 1], [-10, 22, 1]]);
          pen.fill(sk, s.skirt, W1);
          pen.clip(sk).fill(rrect(-20, 20, 30, 28, 0.5), s.trim).clip();
        } else pen.fill(cr([[-8, 60], [12, 60], [14, 48], [-8, 46]]), s.loin, W1);
      },
    });
  }
  // near leg
  parts.push({
    id: 'legF',
    box: [-12, -2, 34, 98],
    pivot: J.hipF,
    z: 1.5,
    paint(pen) {
      pen.union([capsule(J.hipF, [8, 50], 9.8, 7), capsule([8, 50], [8, 10], 7, 4.8)], skin);
      foot(pen, 1, skin);
      // knee band with bells (codex warriors' garters)
      pen.fill(rrect(1.6, 42, 14.6, 45.6, 1), s.trim, W2);
      pen.ink(cr([[2.5, 53], [8, 56.5], [13.5, 52.5]], false), W2);
    },
  });
  // head
  parts.push({
    id: 'head',
    parent: 'torso',
    box: [-24, 140, 24, 206],
    pivot: J.neck,
    z: 2,
    paint(pen) {
      drawHead(pen, { skin, hair: s.hair, paint: s.facePaint, earCol: s.ear, band: s.band, feathers: s.hair === 'band' ? undefined : s.feathers });
    },
  });
  // the jaw (it drops to open the mouth) and the eyelid (it blinks), pieces in front of the head
  parts.push({
    id: 'jaw',
    parent: 'head',
    box: [-6, 141, 18, 155],
    pivot: JAW_HINGE,
    z: 2.05,
    paint(pen) {
      drawJaw(pen, skin);
    },
  });
  parts.push({
    id: 'lid',
    parent: 'head',
    box: [3, 157, 14, 164],
    pivot: EYE_TOP,
    z: 2.06,
    paint(pen) {
      // face paint through the eye covers the lids too
      drawLid(pen, s.facePaint ?? skin);
    },
  });
  // near arm (over the body)
  parts.push(...armPart('armF', J.shF, J.elbowF, 3.5, false));
  // props
  if (s.weapon === 'macuahuitl') {
    parts.push({
      id: 'weapon',
      parent: 'armBF',
      box: [-10, -22, 10, 88],
      pivot: [0, 0],
      at: HAND_B,
      res: 16,
      z: -0.6,
      paint(pen) {
        drawMacuahuitl(pen);
      },
    });
  } else if (s.weapon === 'spear') {
    parts.push({
      id: 'weapon',
      parent: 'armBF',
      box: [-6, -70, 6, 130],
      pivot: [0, 0],
      at: HAND_B,
      res: 8,
      z: -0.6,
      paint(pen) {
        const shaft = rrect(-1.2, -66, 1.2, 104, 1);
        pen.fill(shaft, CODEX.wood, W2);
        // the obsidian-edged spearhead
        const head = cr([[-1.6, 102, 1], [1.6, 102, 1], [3.6, 112], [0, 127, 1], [-3.6, 112]]);
        pen.fill(head, CODEX.obs, W2);
        pen.gloss(head);
        pen.fill(rrect(-2, 98, 2, 103, 0.8), CODEX.red, W3);
        feather(pen, [0, 99], -Math.PI / 2 - 0.25, 9, 1.8, CODEX.quetzal, CODEX.white);
      },
    });
  }
  // things the near hand can hold (shown by `hold`), drawn pointing +y from the grip
  const prop = (id: string, box: [number, number, number, number], res: number, paint: (pen: Pen) => void): PartDef => ({ id, parent: 'armFF', box, pivot: [0, 0], at: HAND_F, res, z: 0.9, paint });
  if (kind === 'lookout') {
    parts.push(prop('conch', [-6, -14, 30, 12], 10, (pen) => drawConch(pen)));
    // a codex painter's brush: a reed handle, a pointed tuft of hair
    parts.push(
      prop('brush', [-3, -8, 3, 34], 14, (pen) => {
        pen.fill(rrect(-0.8, -6, 0.8, 24, 0.6), CODEX.yellow, W3);
        const tuft = cr([[-1.4, 23, 1], [1.4, 23, 1], [1.5, 27], [0, 32, 1], [-1.5, 27]]);
        pen.blot(tuft);
        pen.fill(rrect(-1.2, 21.5, 1.2, 23.5, 0.4), CODEX.red, W3);
      }),
    );
  }
  if (kind === 'skeptic') {
    // a driftwood stick (he holds it up to mock "a stick!")
    parts.push(
      prop('stick', [-6, -10, 6, 112], 6, (pen) => {
        const st = cr([[-1.6, -6], [1.4, -6], [2.0, 30], [1.2, 64], [2.2, 92], [0.8, 108], [-1.2, 108], [-1.0, 90], [-2.0, 62], [-1.0, 30]]);
        pen.fill(st, '#B9A07A', W2);
        pen.fill(cr([[1.6, 70], [5.4, 78], [4.8, 80], [1.2, 74]]), '#B9A07A', W3);
        pen.ink(cr([[-0.4, 4], [0.2, 30], [-0.6, 56]], false), W3);
        pen.ink(cr([[0.6, 66], [0, 90]], false), W3);
      }),
    );
    // the whetstone (a flat river stone)
    parts.push(
      prop('whetstone', [-7, -5, 7, 5], 14, (pen) => {
        const st = cr([[-5.8, -1.2], [-3, -3.2], [3.6, -3], [6, -0.6], [4, 2.6], [-3.4, 2.8]]);
        pen.fill(st, '#7C7A74', W2);
        pen.ink(cr([[-3.6, 0.2], [0, 1], [3.4, 0.4]], false), W3);
      }),
    );
    parts.push(...knapParts());
  }
  if (s.shield) {
    const sd = s.shield;
    parts.push({
      id: 'shield',
      box: [-34, -46, 34, 34],
      pivot: [0, 0],
      res: 7,
      z: 5,
      free: true,
      paint(pen) {
        drawShield(pen, [0, 0], 27, sd);
      },
    });
  }
  return parts;
}

const PART_CACHE = new Map<FigureKind, PartDef[]>();

export interface FigurePose {
  t: number;
  pos?: THREE.Vector3Like;
  yaw?: number;
  face?: 1 | -1;
  scale?: number;
  lean?: number;
  head?: number;
  arm?: [number, number];
  backArm?: [number, number];
  stride?: number;
  lift?: number;
  leap?: number;
  seat?: number;
  sharpen?: number;
  shieldPlant?: number;
  shieldAt?: THREE.Vector3Like;
  unInk?: number;
  tipDir?: 1 | -1;
  draw?: number;
  glint?: number;
  glintAt?: number;
  lift2?: number;
  /** the weapon's angle in the hand (rad, relative to the forearm; 0 points the blade back along the forearm,
   *  PI continues it past the fist). Default: sword angled forward (PI - 0.55), spear upright (0.08); seated: laid
   *  forward across the knees automatically */
  grip?: number;
  /** what the near hand holds: 'none' (open hand), 'conch' (lookout's default), 'brush' (lookout), 'stick'
   *  (skeptic's driftwood), 'whetstone' (skeptic; the seated default) */
  hold?: 'none' | 'conch' | 'brush' | 'stick' | 'whetstone' | 'fist';
  /** the held prop's angle in the hand (rad, like grip; default continues the forearm) */
  propGrip?: number;
  /** the held prop's absolute angle in the drawing (rad; 0 points it straight up, PI straight down): overrides
   *  propGrip, so the prop keeps its angle in the world whatever the arm does (a brush held to the paper) */
  propAngle?: number;
  /** put the held prop's TIP on a world point (with propAngle, or straight down): the hand is solved from it,
   *  so the brush's point, not the fist, touches (overrides armTo / armToWorld) */
  propTipToWorld?: THREE.Vector3Like;
  /** 0..1 (lookout, skeptic) kneeling: the near knee down, the far foot planted (≥ 0.5 swaps the legs) */
  kneel?: number;
  /** put a hand on a point instead of giving arm angles: drawing space (cm, the standing figure's frame: feet at
   *  (0,0), facing +x) or world space (…World). Overrides arm / backArm. bend ±1 picks the elbow side (1) */
  armTo?: P2;
  backArmTo?: P2;
  armToWorld?: THREE.Vector3Like;
  backArmToWorld?: THREE.Vector3Like;
  /** how far the near arm goes from its `arm` angles to the armToWorld reach (0..1, default 1): a hand easing onto a
   *  point and off it again, instead of switching in one frame */
  armMix?: number;
  bend?: 1 | -1;
  /** extra breathing amount (1) */
  breathe?: number;
  show?: number;
  /** the talking (heroes/ps-talk.ts, from listen()): 1 = the mouth, the head and the breath follow the voice;
   *  0 stills them (the mouth too). `mouth` scales the jaw alone (a whisper is small) */
  talk?: number;
  mouth?: number;
  /** extra blinks (times, s): a flinch on an impact, a look */
  blinks?: number[];
  /** seated (skeptic): knapping obsidian instead of the whetstone: the strike times (s, sorted). The billet,
   *  the core on its pad, the flakes and the laid-by macuahuitl are posed by heroes/ps-knap.ts */
  knap?: number[];
}

/** two-bone arm IK in a drawing frame: angles [shoulder, elbow] that put the hand (L1 + L2 from S) on T */
function ik2(S: P2, L1: number, L2: number, T: P2, bend: number): [number, number] {
  const dx = T[0] - S[0];
  const dy = T[1] - S[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1e-3), L1 + L2 - 1e-3);
  const phi = Math.atan2(dx, -dy);
  const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const b = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
  return [phi - bend * a, bend * (Math.PI - b)];
}
const ARM_L1 = 26;
const ARM_L2 = 26.5;
/** a held prop's tip, cm from the grip along it (propTipToWorld) */
const PROP_TIP: Record<string, number> = { brush: 32, stick: 108, conch: 0, whetstone: 0, none: 0, fist: 0 };
/** how far the body drops to sit on the stone / to kneel (m) */
const SEAT_DROP = 0.44;
const KNEEL_DROP = 0.38;
/** seated: where the blade lies (body drawing space, cm: the hilt hand, the blade's rise) and the whetstone's run */
const SEAT_HILT: P2 = [6, 102];
const SEAT_BLADE_RISE = 0.21;
const SEAT_RUN: [number, number] = [14, 44];
/** knapping: the macuahuitl laid by, its grip end in the sand at the foot of his stone (body cm, x from the hip;
 *  y above the sand), leaning back against the stone at his side */
const BLADE_REST = { at: [-4, 1] as P2, rot: 0.42 };

/** pose presets (spread into pose()) */
export const FIGURE_POSES: Record<string, Partial<FigurePose>> = {
  idle: { arm: [0.12, 0.5], backArm: [-0.1, 0.35], stride: 0.16, lean: 0, head: 0 },
  /** the blade (or spear) raised behind the head, shield forward */
  ready: { arm: [0.75, 0.55], backArm: [2.4, 0.9], stride: 0.24, lean: 0.04 },
  /** the near arm points forward (the lookout at the sea) */
  point: { arm: [1.45, 0.05], backArm: [-0.15, 0.4], stride: 0.18, head: -0.06 },
  /** both arms up in a cheer */
  cheer: { arm: [2.5, 0.3], backArm: [2.8, 0.4], stride: 0.22, head: -0.12 },
  /** a hand over the eyes, scanning the horizon */
  scan: { arm: [2.05, 2.15], backArm: [-0.1, 0.4], stride: 0.14, head: -0.1 },
  /** setting the shield down in the sand */
  plant: { arm: [0.6, 0.3], backArm: [0.3, 0.6], stride: 0.3, lean: 0.22, head: 0.12 },
  /** the leap / dodge: off the ground, legs tucked, arms flung */
  leap: { leap: 1, lift: 0.55, arm: [2.2, 0.4], backArm: [2.6, 0.6], lean: -0.1 },
  dodge: { leap: 1, lift: 0.4, arm: [1.6, 1.2], backArm: [2.0, 0.9], lean: 0.35, head: 0.2 },
};

export class CodexFigure {
  static KINDS: FigureKind[] = ['lookout', 'skeptic', 'you', 'w1', 'w2', 'w3', 'w4', 'w5'];
  readonly root = new THREE.Group();
  readonly piece: CodexPiece;
  readonly parts: Record<string, THREE.Group>;
  readonly spec: FigSpec;
  /** two scrolls, so a new phrase's volute can unfurl while the last one drifts off */
  readonly scrolls: [SpeechScroll, SpeechScroll];
  get scroll() {
    return this.scrolls[0];
  }
  private speeches: { t0: number; t1: number; kind: 'say' | 'laugh' | 'whisper'; words?: number[]; size: number }[] = [];
  /** the figure's own voice (listen()): the mouth, the head and the breath follow it */
  private voice?: VoiceTrack;
  private shadow: THREE.Mesh;
  constructor(cin: { envMap: THREE.Texture }, readonly kind: FigureKind, o: { env?: THREE.Texture; shadows?: boolean } = {}) {
    let defs = PART_CACHE.get(kind);
    if (!defs) {
      defs = figureParts(kind);
      PART_CACHE.set(kind, defs);
    }
    this.spec = SPECS[kind];
    this.piece = new CodexPiece(defs, { res: 6, env: o.env ?? cin.envMap, shadows: o.shadows ?? true, seed: CodexFigure.KINDS.indexOf(kind) * 3.7 });
    this.parts = this.piece.parts;
    this.root.add(this.piece.root);
    // the codex speech scrolls live on the head, just in front of the lips (a volute leaves the mouth; it is
    // not stuck to it)
    this.scrolls = [new SpeechScroll(cin, this.spec.scroll), new SpeechScroll(cin, this.spec.scroll)];
    for (const sc of this.scrolls) this.parts.head.add(sc.group);
    // a soft contact shadow under the feet
    this.shadow = contactShadow();
    this.root.add(this.shadow);
    for (const id of ['legsSeat', 'legsKneel', 'brush', 'stick', 'whetstone', ...KNAP_PARTS]) if (this.parts[id]) this.parts[id].visible = false;
  }

  speak(t0: number, t1: number, o: { kind?: 'say' | 'laugh' | 'whisper'; words?: number[]; size?: number } = {}) {
    this.speeches.push({ t0, t1, kind: o.kind ?? 'say', words: o.words, size: o.size ?? 1 });
    this.speeches.sort((a, b) => a.t0 - b.t0);
    return this;
  }
  /** the figure's own sung or spoken words (aligned: text, t0, t1), all of them; while it is on screen its
   *  mouth, head and breath follow them (heroes/ps-talk.ts). Call once in setup. */
  listen(words: VoiceWord[]) {
    this.voice = new VoiceTrack(words, CodexFigure.KINDS.indexOf(this.kind) * 5.3);
    return this;
  }
  clearSpeech() {
    this.speeches.length = 0;
  }

  pose(p: FigurePose) {
    const t = p.t;
    const P = this.piece;
    const r = this.root;
    if (p.pos) r.position.set(p.pos.x, p.pos.y, p.pos.z);
    r.rotation.set(0, p.yaw ?? 0, 0);
    const sc = p.scale ?? 1;
    const face = p.face ?? 1;
    r.scale.set(sc * face, sc, sc);
    r.visible = (p.show ?? 1) > 0.001;
    const un = p.unInk ?? 0;
    P.ink(p.draw ?? 1, un);
    P.tip(un, p.tipDir ?? 1);
    P.U.uLift.value = p.lift2 ?? 0;
    // breathing and a slight sway (pure functions of t)
    const br = (p.breathe ?? 1) * (1 - smooth(seg(un, 0.2, 0.6)));
    const seed = CodexFigure.KINDS.indexOf(this.kind) * 1.7;
    const breath = Math.sin(t * 1.6 + seed) * 0.006 * br;
    const sway = nz(t * 0.35, seed) * 0.012 * br;
    const leap = smooth(p.leap ?? 0);
    const seated = (p.seat ?? 0) >= 0.5 && !!this.parts.legsSeat;
    const kneeling = !seated && (p.kneel ?? 0) >= 0.5 && !!this.parts.legsKneel;
    const drop = seated ? SEAT_DROP : kneeling ? KNEEL_DROP : 0;
    const Pt = this.parts;
    // the body
    P.body.position.set(0, (p.lift ?? 0) - drop, 0);
    const knapLean = seated && p.knap && Pt.core ? knapAt(t, p.knap, drop * 100, 0).lean : 0;
    const torsoRot = -(p.lean ?? (seated ? 0.12 : 0)) - knapLean - sway;
    Pt.torso.rotation.z = torsoRot;
    // the talking (ps-talk.ts): a nod settling on each word, the chin lifting through a phrase, an inhale before
    const talkK = (p.talk ?? 1) * (1 - smooth(seg(un, 0.05, 0.3)));
    const v = this.voice;
    const talkNod = v ? v.head(t) * talkK : 0;
    const talkBreath = v ? v.breath(t) * talkK : 0;
    Pt.torso.scale.y = 1 + breath + talkBreath;
    Pt.head.rotation.z = -(p.head ?? (knapLean !== 0 || (seated && p.knap) ? 0.26 : seated ? 0.16 : 0)) - talkNod + sway * 0.6;
    if (Pt.jaw) {
      let open = v ? v.mouth(t) : 0;
      // laughing after the words: ha, ha, ha
      const laugh = this.speeches.find((sp) => sp.kind === 'laugh' && t > sp.t0 && t < sp.t1);
      if (laugh) {
        // the ha-ha starts as the laughed words end (four or five breaths a second), and dies away
        const said = v ? v.words.filter((w) => w.t0 >= laugh.t0 - 0.05 && w.t0 < laugh.t1).map((w) => w.t1) : [];
        const x = t - Math.max(laugh.t0, ...said);
        if (x > 0) {
          const ha = (0.42 + 0.48 * Math.pow(Math.abs(Math.sin(x * Math.PI * 4.4)), 1.2)) * (1 - Math.exp(-x / 0.06)) * Math.exp(-x / 1.8);
          open = Math.max(open, ha * (1 - smooth(seg(t, laugh.t1 - 0.3, laugh.t1))));
        }
      }
      const whisper = this.speeches.some((sp) => sp.kind === 'whisper' && t > sp.t0 - 0.2 && t < sp.t1 + 0.2);
      Pt.jaw.rotation.z = -TALK.jawOpen * open * (whisper ? 0.55 : 1) * (p.mouth ?? 1) * talkK;
    }
    if (Pt.lid) {
      const lid = un > 0.02 ? 0 : blinkAt(t, CodexFigure.KINDS.indexOf(this.kind) * 2.9 + 0.7, p.blinks ?? []);
      Pt.lid.visible = lid > 0.04;
      Pt.lid.scale.y = Math.max(0.04, lid);
    }
    const stride = p.stride ?? 0.16;
    for (const [id, show] of [['legsSeat', seated], ['legsKneel', kneeling]] as const) {
      const g = Pt[id];
      if (!g) continue;
      g.visible = show;
      // these legs are drawn standing on the ground: undo the body's drop
      g.position.y = (g.userData.home as THREE.Vector3).y + drop;
    }
    if (Pt.legF) {
      Pt.legF.visible = !seated && !kneeling;
      Pt.legF.rotation.z = lerp(stride * 0.5, 1.3, leap);
    }
    if (Pt.legB) {
      Pt.legB.visible = !seated && !kneeling;
      Pt.legB.rotation.z = lerp(-stride * 0.5, 0.6, leap);
    }
    if (Pt.cape) Pt.cape.rotation.z = (p.lean ?? 0) * 0.4 + nz(t * 0.8, seed + 3) * 0.04 * br + leap * 0.3;
    // arms: 0 hangs, + swings toward the face direction (rotation +z turns the hanging arm toward +x)
    let arm = p.arm ?? [0.12, 0.5];
    let back = p.backArm ?? [-0.1, 0.35];
    // a drawing-space point (the standing frame, body-relative) -> the torso's frame
    const hip = P.pivots.torso;
    const toTorso = (q: P2): P2 => {
      const x = q[0] - hip[0];
      const y = q[1] - hip[1];
      const c = Math.cos(-torsoRot);
      const sn = Math.sin(-torsoRot);
      return [x * c - y * sn + hip[0], x * sn + y * c + hip[1]];
    };
    const bend = p.bend ?? 1;
    let gripAuto: number | undefined;
    let glintAuto: number | undefined;
    let holdAuto: FigurePose['hold'];
    const knapping = seated && !!p.knap && !!Pt.core;
    let knap: ReturnType<typeof knapAt> | undefined;
    if (knapping) {
      // knapping (heroes/ps-knap.ts): the near hand holds the core on the pad over the knee, the far hand swings
      // the hammerstone
      knap = knapAt(t, p.knap!, drop * 100, FLAKES);
      arm = ik2(J.shF, ARM_L1, ARM_L2, toTorso(knap.hold), 1);
      back = solveArm(knap.K, knap.wrist, torsoRot, 'far').arm;
      holdAuto = 'none';
    } else if (seated) {
      // the blade lies forward across his knees, gripped at the hilt; the whetstone runs along its edge
      const rise = SEAT_BLADE_RISE;
      const dir: P2 = [Math.cos(rise), Math.sin(rise)];
      const nrm: P2 = [-dir[1], dir[0]];
      const hilt: P2 = [SEAT_HILT[0], SEAT_HILT[1]];
      back = ik2(J.shB, ARM_L1, ARM_L2, toTorso(hilt), -1);
      // the weapon's world angle: its drawn +y along dir (rotation from +y)
      const rho = Math.atan2(-dir[0], dir[1]);
      gripAuto = rho - (back[0] + back[1]) - torsoRot;
      const run = lerp(SEAT_RUN[0], SEAT_RUN[1], smooth(p.sharpen ?? 0));
      const at: P2 = [hilt[0] + dir[0] * run + nrm[0] * 7.4, hilt[1] + dir[1] * run + nrm[1] * 7.4];
      arm = ik2(J.shF, ARM_L1, ARM_L2, toTorso(at), 1);
      glintAuto = run / 84;
      holdAuto = 'whetstone';
    }
    const worldToDrawing = (w: THREE.Vector3Like): P2 => {
      this.root.updateWorldMatrix(true, false);
      P.body.updateWorldMatrix(true, false);
      const v = new THREE.Vector3(w.x, w.y, w.z);
      P.body.worldToLocal(v);
      return [v.x * 100, v.y * 100];
    };
    if (p.propTipToWorld) {
      // the tip on the point: the grip sits PROP_TIP back along the prop's absolute angle
      const th = p.propAngle ?? Math.PI;
      const L = PROP_TIP[p.hold ?? 'none'] ?? 0;
      const tip = worldToDrawing(p.propTipToWorld);
      arm = ik2(J.shF, ARM_L1, ARM_L2, toTorso([tip[0] + Math.sin(th) * L, tip[1] - Math.cos(th) * L]), bend);
    } else if (p.armToWorld) {
      const reach = ik2(J.shF, ARM_L1, ARM_L2, toTorso(worldToDrawing(p.armToWorld)), bend);
      const m = Math.min(1, Math.max(0, p.armMix ?? 1));
      arm = m >= 1 ? reach : [arm[0] + (reach[0] - arm[0]) * m, arm[1] + (reach[1] - arm[1]) * m];
    }
    else if (p.armTo) arm = ik2(J.shF, ARM_L1, ARM_L2, toTorso(p.armTo), bend);
    if (p.backArmToWorld) back = ik2(J.shB, ARM_L1, ARM_L2, toTorso(worldToDrawing(p.backArmToWorld)), bend);
    else if (p.backArmTo) back = ik2(J.shB, ARM_L1, ARM_L2, toTorso(p.backArmTo), bend);
    // how much the near arm is held to a point (a partial armMix lets the sway and the beat fade with it)
    const ikK = seated || p.armTo || p.propTipToWorld ? 1 : p.armToWorld ? Math.min(1, Math.max(0, p.armMix ?? 1)) : 0;
    // a speaker's near hand beats on the stressed words (not when it holds a point in the world)
    const beat = ikK < 1 && v ? v.gesture(t) * talkK * (1 - ikK) : 0;
    Pt.armFU.rotation.z = arm[0] + sway * 0.4 * (1 - ikK) + beat * TALK.beatArm[0];
    Pt.armFF.rotation.z = arm[1] + beat * TALK.beatArm[1];
    Pt.armBU.rotation.z = back[0] - (seated || p.backArmTo || p.backArmToWorld ? 0 : sway * 0.3);
    Pt.armBF.rotation.z = back[1];
    // the near hand: what it holds
    const hold = p.hold ?? holdAuto ?? (this.kind === 'lookout' ? 'conch' : 'none');
    for (const id of ['conch', 'brush', 'stick', 'whetstone']) if (Pt[id]) Pt[id].visible = hold === id;
    // ('fist': the closed hand with no prop, gripping something posed outside the figure, e.g. pre's blank sheet)
    if (Pt.armFHo) Pt.armFHo.visible = !knap && hold !== 'fist' && (hold === 'none' || !Pt[hold]);
    if (Pt.armFHf) Pt.armFHf.visible = !!knap || hold === 'fist' || (hold !== 'none' && !!Pt[hold]);
    const propDef = hold === 'conch' ? -Math.PI / 2 : hold === 'stick' ? Math.PI - 0.35 : Math.PI;
    if (Pt[hold]) Pt[hold].rotation.z = p.propAngle !== undefined ? p.propAngle - torsoRot - Pt.armFU.rotation.z - Pt.armFF.rotation.z : p.propGrip ?? propDef;
    if (knap && Pt.hammer) {
      // the stone leaves the fist along the forearm's line turned by the wrist's flex (drawn along +y: the
      // forearm hangs along -y, so +y continues it past the fist only after a half turn)
      Pt.hammer.rotation.z = Math.PI + knap.wrist;
    }
    // the knapping kit: the core on its pad (posed about its heel), the flakes, the macuahuitl laid by
    for (const id of KNAP_PARTS) if (Pt[id]) Pt[id].visible = !!knap;
    if (knap) {
      const S = 0.01;
      const cp = corePivot(knap.core);
      const zc = Pt.core.userData.home.z as number;
      Pt.core.position.set(cp.at[0] * S, cp.at[1] * S, zc);
      Pt.core.rotation.set(0, 0, cp.rot);
      // the sword leans on the stone behind him (its grip end in the sand)
      Pt.bladeRest.position.set(BLADE_REST.at[0] * S, (BLADE_REST.at[1] + drop * 100) * S, Pt.bladeRest.userData.home.z);
      Pt.bladeRest.rotation.set(0, 0, BLADE_REST.rot);
      knap.flakes.forEach((f, i) => {
        const g = Pt['flake' + i];
        if (!g) return;
        g.visible = f.show;
        g.position.set(f.x * S, f.y * S, (g.userData.home as THREE.Vector3).z + f.dz * S);
        g.rotation.set(-f.lie * (Math.PI / 2 - 0.08), 0, f.spin, 'XYZ');
      });
    }
    // weapons are drawn pointing +y from the grip; 0 = along the forearm back toward the elbow
    if (Pt.weapon) Pt.weapon.visible = !knap;
    if (Pt.weapon) {
      const def = gripAuto ?? (this.spec.weapon === 'macuahuitl' ? Math.PI - 0.55 : 0.08);
      Pt.weapon.rotation.z = p.grip ?? def;
    }
    // glint along the blade
    if (Pt.weapon) {
      const g = p.glint ?? 0;
      P.U.uGlint.value = g;
      const len = this.spec.weapon === 'spear' ? 1.27 : 0.84;
      P.U.uGlintAxis.value.set(0, 1, 0);
      P.U.uGlintPos.value = lerp(0.04, len, p.glintAt ?? glintAuto ?? 0.5);
      P.U.uGlintW.value = 0.032;
      if (knap) {
        // the core's glassy faces flash as he tips it to the fire (its local frame: a few cm about the pivot)
        P.U.uGlint.value = (p.glint ?? 0) + knap.glint;
        P.U.uGlintPos.value = lerp(-0.05, 0.13, knap.glintAt);
        P.U.uGlintW.value = 0.02;
      }
    }
    // shield: on the near forearm, or planted in the sand
    if (Pt.shield) {
      r.updateWorldMatrix(true, true);
      const onArm = new THREE.Matrix4();
      const fore = Pt.armFF;
      fore.updateWorldMatrix(true, false);
      const pv = P.pivots.armFF;
      const local = new THREE.Vector3((J.elbowF[0] + 3 - pv[0]) * 0.01, (J.elbowF[1] - 14 - pv[1]) * 0.01, 0.03);
      onArm.compose(local, new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)).premultiply(fore.matrixWorld);
      const plant = smooth(p.shieldPlant ?? 0);
      const bodyInv = new THREE.Matrix4().copy(P.body.matrixWorld).invert();
      const armPos = new THREE.Vector3().setFromMatrixPosition(onArm).applyMatrix4(bodyInv);
      let pos = armPos;
      if (plant > 0 && p.shieldAt) {
        const at = new THREE.Vector3(p.shieldAt.x, p.shieldAt.y + 0.27 * sc + 0.06 * sc, p.shieldAt.z).applyMatrix4(bodyInv);
        // the shield swings down in an arc into the sand
        pos = armPos.clone().lerp(at, plant);
        pos.y += Math.sin(plant * Math.PI) * 0.12;
      }
      Pt.shield.position.copy(pos);
      Pt.shield.position.z = 0.05;
      Pt.shield.rotation.z = (1 - plant) * (arm[0] * 0.15) + plant * 0.04;
      if (seated && p.shieldPlant === undefined) {
        // seated: the shield leans against the stone behind him, out of the way of the blade
        Pt.shield.position.set(-0.3, 0.3 + drop, -0.05);
        Pt.shield.rotation.z = 0.12;
      }
    }
    // contact shadow follows the feet (fades as the figure tips or leaps)
    const sh = this.shadow.material as THREE.MeshBasicMaterial;
    sh.opacity = 0.85 * (1 - leap * 0.6) * (1 - smooth(seg(un, 0.75, 0.9)) * 0.5);
    this.shadow.scale.set(seated || kneeling ? 1.5 : 1, 1, 1);
    // speech
    this.updateScroll(t);
  }

  private updateScroll(t: number) {
    // each speech's volute unfurls from just in front of the lips over its first word, breathes a little with
    // the voice, and when the line ends it lets go: its tail leaves the mouth and it drifts off and is gone.
    // Speeches alternate between the two scrolls, so the next can start while the last drifts.
    const m = CODEX.fig.mouth;
    for (let k = 0; k < 2; k++) {
      let sp: (typeof this.speeches)[number] | undefined;
      this.speeches.forEach((x, i) => {
        if (i % 2 === k && t > x.t0 - 0.15 && t < x.t1 + SCROLL.leave + 0.05) sp = x;
      });
      const sc = this.scrolls[k];
      if (!sp) {
        sc.set({ reveal: 0, t });
        continue;
      }
      const unfurl = smooth(seg(t, sp.t0 - 0.08, sp.t0 + SCROLL.unfurl));
      const leave = smooth(seg(t, sp.t1 + 0.05, sp.t1 + SCROLL.leave));
      const voice = this.voice ? this.voice.mouth(t) : 0;
      sc.group.position.set(
        (m[0] + SCROLL.gap[0] - J.neck[0] + SCROLL.drift[0] * leave) * 0.01,
        (m[1] + SCROLL.gap[1] - J.neck[1] + SCROLL.drift[1] * leave) * 0.01,
        0.045 + k * 0.002,
      );
      sc.set({ reveal: unfurl, start: leave, kind: sp.kind, t, size: sp.size * (1 + SCROLL.breathe * voice) * (1 - 0.12 * leave) });
    }
  }

  world(part: string, x: number, y: number, out = new THREE.Vector3()) {
    return this.piece.world(part, x, y, out);
  }
  mouthWorld() {
    return this.world('head', CODEX.fig.mouth[0], CODEX.fig.mouth[1]);
  }
  headWorld() {
    return this.world('head', 0, 162);
  }
  handWorld(which: 'front' | 'back' = 'front') {
    const h = which === 'front' ? HAND_F : HAND_B;
    return this.world(which === 'front' ? 'armFF' : 'armBF', h[0], h[1]);
  }
  /** the tip of what the near hand holds (the brush's point, the stick's end, the conch's mouth) */
  propTipWorld() {
    const P = this.parts;
    if (P.brush?.visible) return this.world('brush', 0, 32);
    if (P.stick?.visible) return this.world('stick', 0, 108);
    if (P.conch?.visible) return this.world('conch', 0, 0);
    return this.handWorld('front');
  }
  /** a point along the blade (u 0 = grip .. 1 = tip) */
  bladeWorld(u = 1) {
    if (!this.parts.weapon) return this.handWorld('back');
    const len = this.spec.weapon === 'spear' ? 127 : 84;
    return this.world('weapon', 0, u * len);
  }
  shieldWorld() {
    if (!this.parts.shield) return this.world('torso', 0, 110);
    return this.world('shield', 0, 0);
  }
}

/** a soft dark ellipse on the sand under a piece */
function contactShadow(): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.75)');
  g.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.16), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8, color: 0x000000 }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0.02, 0.003, 0);
  m.renderOrder = 1;
  return m;
}

// ---------------------------------------------------------------- the speech scroll (volute)
const SCROLL_N = 96;
/** the scroll's motion (cm, s): it starts this far in front of and above the mouth point, unfurls over
 *  `unfurl` s, swells this much with the voice, and on leaving drifts this far over `leave` s */
const SCROLL = { gap: [6.4, -0.3] as P2, unfurl: 0.4, breathe: 0.035, drift: [5.5, 4.0] as P2, leave: 0.75 };

/**
 * A codex speech scroll: a band that leaves the mouth, runs forward and curls
 * up into a volute, unfurling as the figure speaks. Posed in its parent's
 * plane (x forward, y up), in centimetres scaled to metres.
 */
export class SpeechScroll {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly U = {
    uReveal: { value: 0 },
    uStart: { value: 0 },
    uLen: { value: 5.5 },
    uR0: { value: 6.4 },
    uTurn: { value: 4.3 },
    uW0: { value: 4.0 },
    uW1: { value: 2.7 },
    uJag: { value: 0 },
    uWhisper: { value: 0 },
    uBob: { value: 0 },
    uTime: { value: 0 },
    uFill: { value: new THREE.Color() },
    uEdge: { value: new THREE.Color() },
    uInkC: { value: new THREE.Color() },
    uLiftS: { value: 0.22 },
  };
  constructor(cin: { envMap: THREE.Texture }, col: { fill: string; edge: string; ink: string }) {
    this.U.uFill.value.set(col.fill);
    this.U.uEdge.value.set(col.edge);
    this.U.uInkC.value.set(col.ink);
    const g = new THREE.PlaneGeometry(1, 2, SCROLL_N, 6);
    g.translate(0.5, 0, 0);
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.02, transparent: false, alphaTest: 0.5 });
    const U = this.U;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `#include <common>
          uniform float uReveal, uStart, uLen, uR0, uTurn, uW0, uW1, uJag, uBob, uTime, uWhisper;
          varying vec2 vSV;
          vec2 curveAt(float s, float rev, out vec2 tang){
            // s in 0..1 of the revealed length; a straight run, then a tightening curl upward
            float curl = uTurn * (0.55 + 0.45 * rev);
            float Ls = uLen; float Lc = uR0 * curl * 0.62;
            float total = Ls + Lc;
            float d = s * rev * total;
            float a0 = 0.3 + uBob * 0.12;
            vec2 dir0 = vec2(cos(a0), sin(a0));
            if(d <= Ls){ tang = dir0; return dir0 * d; }
            vec2 p = dir0 * Ls; float ang = a0;
            float u = (d - Ls) / max(Lc, 1e-3);
            const int STEPS = 20;
            float du = u / float(STEPS);
            for(int i = 0; i < STEPS; i++){
              float uu = (float(i) + 0.5) * du;
              float r = uR0 * (1.0 - 0.72 * uu);
              ang = a0 + uu * curl;
              p += vec2(cos(ang), sin(ang)) * r * curl * du * 0.62 / max(1e-3, (1.0 - 0.36));
            }
            tang = vec2(cos(ang), sin(ang));
            return p;
          }`,
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          float s0 = position.x; float side = position.y * 0.5; // -1..1 across
          // leaving: the band lets go of the mouth end first (it keeps only [uStart, 1] of its length)
          float s = mix(uStart, 1.0, s0);
          vec2 tg; vec2 c = curveAt(s, uReveal, tg);
          vec2 nrm = vec2(-tg.y, tg.x);
          float w = mix(uW0, uW1, s) * (1.0 - uWhisper * 0.45);
          // round the tip, pinch at the mouth
          w *= sqrt(max(0.0, 1.0 - pow(max(0.0, s - 0.86) / 0.14, 2.0))) * smoothstep(0.0, 0.1, s0 + 0.02);
          // laugh: jagged teeth on the outer edge
          float saw = abs(fract(s * 11.0) - 0.5) * 2.0;
          w *= 1.0 + uJag * (side > 0.0 ? 0.9 * saw : 0.25 * saw);
          w *= 0.5;
          vec3 transformed = vec3(c + nrm * side * 2.0 * w, 0.0) * 0.01;
          transformed.xy += nrm * 0.0;
          vSV = vec2(s, side * 2.0);
          `,
        )
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 0.0, 1.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec3 uFill, uEdge, uInkC; uniform float uReveal, uWhisper, uJag, uLiftS;
          varying vec2 vSV;`,
        )
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          {
            if(uReveal < 0.01) discard;
            float a = abs(vSV.y);
            // a margin of blank paper outside the contour (a cut-out; it reads on the dark), contour ink (dotted
            // when whispered), an inner edge band (the skeptic's red), the fill
            float paperW = 0.16;
            float inkW = 0.2;
            float edgeB = 0.24;
            float dots = mix(1.0, step(0.45, fract(vSV.x * 26.0)), uWhisper);
            float paper = step(1.0 - paperW, a);
            float ink = step(1.0 - paperW - inkW, a) * (1.0 - paper) * dots;
            float band = step(1.0 - paperW - inkW - edgeB, a) * (1.0 - step(1.0 - paperW - inkW, a));
            vec3 col = mix(uFill, uEdge, band);
            col = mix(col, vec3(0.93, 0.88, 0.76), uWhisper * 0.55);
            col = mix(col, uInkC, ink);
            col = mix(col, vec3(0.9, 0.84, 0.7), paper);
            if(uWhisper > 0.5 && a > 1.0 - paperW - inkW && dots < 0.5) discard;
            diffuseColor.rgb = col;
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * uLiftS;`,
        );
    };
    m.customProgramCacheKey = () => 'ps-codex-scroll';
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.renderOrder = 2;
    this.group.add(this.mesh);
  }
  set(o: { reveal: number; start?: number; kind?: 'say' | 'laugh' | 'whisper'; bob?: number; t: number; size?: number; lift?: number }) {
    const U = this.U;
    U.uReveal.value = o.reveal;
    U.uStart.value = Math.min(0.97, o.start ?? 0);
    U.uJag.value = o.kind === 'laugh' ? 1 : 0;
    U.uWhisper.value = o.kind === 'whisper' ? 1 : 0;
    U.uBob.value = o.bob ?? 0;
    U.uTime.value = o.t;
    if (o.lift !== undefined) U.uLiftS.value = o.lift;
    this.mesh.visible = o.reveal > 0.01 && (o.start ?? 0) < 0.96;
    const s = (o.size ?? 1) * (1 + (o.bob ?? 0) * 0.04);
    this.group.scale.setScalar(s);
  }
}

// ---------------------------------------------------------------- cards
export interface CardOpts {
  /** drawing box (cm) */
  box: [number, number, number, number];
  /** the card's origin (cm, drawing space): it stands on this point */
  anchor?: P2;
  res?: number;
  thick?: number;
  paint(pen: Pen): void;
  /** extra ink layers that draw on independently (each its own card in front) */
  layers?: ((pen: Pen) => void)[];
  blank?: string;
  env?: THREE.Texture | null;
  shadows?: boolean;
  seed?: number;
}
export interface CardSet {
  pos?: THREE.Vector3Like;
  yaw?: number;
  /** lean back (rad; -PI/2 lies flat face up) */
  tilt?: number;
  roll?: number;
  scale?: number;
  draw?: number;
  unInk?: number;
  lift2?: number;
  show?: number;
}

export class CodexCard {
  readonly root = new THREE.Group();
  readonly piece: CodexPiece;
  readonly layers: CodexCard[] = [];
  readonly size: { w: number; h: number };
  readonly anchor: P2;
  constructor(cin: { envMap: THREE.Texture }, o: CardOpts) {
    const anchor = o.anchor ?? [(o.box[0] + o.box[2]) / 2, o.box[1]];
    this.anchor = anchor;
    this.piece = new CodexPiece([{ id: 'card', box: o.box, pivot: anchor, z: 0, thick: o.thick ?? 0.3, paint: o.paint }], {
      res: o.res ?? 4,
      env: o.env === undefined ? cin.envMap : o.env,
      shadows: o.shadows ?? true,
      seed: o.seed ?? 0,
      blank: o.blank,
    });
    this.root.add(this.piece.root);
    // the anchor sits at the card's origin (the part's geometry is relative to it)
    this.piece.parts.card.position.set(0, 0, 0);
    this.piece.parts.card.userData.home = new THREE.Vector3();
    this.size = { w: (o.box[2] - o.box[0]) * 0.01, h: (o.box[3] - o.box[1]) * 0.01 };
    (o.layers ?? []).forEach((paint, i) => {
      // an ink-only overlay spans the whole card (its own cut would only cover the ink's islands)
      const full = rrect(o.box[0] + 1.5, o.box[1] + 1.5, o.box[2] - 1.5, o.box[3] - 1.5, 1);
      const L = new CodexCard(cin, { box: o.box, anchor, res: o.res, thick: 0.02, paint: (pen) => (pen.cut(full), paint(pen)), env: o.env, shadows: false, seed: (o.seed ?? 0) + i + 1 });
      // ink-only overlay: no paper of its own
      L.piece.mats[0].alphaTest = 0.5;
      L.root.position.z = 0.0012 * (i + 1);
      L.piece.U.uDraw.value = 0;
      L.inkOnly();
      this.layers.push(L);
      this.piece.parts.card.add(L.root);
    });
  }
  /** make this card show only its ink (an overlay drawn on another card) */
  private inkOnly() {
    const m = this.piece.mats[0];
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if(inkCov < 0.5) discard;');
    };
    m.customProgramCacheKey = () => 'ps-codex-inkonly';
    for (const mesh of Object.values(this.piece.meshes)) mesh.material = [m, m];
  }
  layer(i: number) {
    return this.layers[i];
  }
  set(s: CardSet) {
    const r = this.root;
    if (s.pos) r.position.set(s.pos.x, s.pos.y, s.pos.z);
    r.rotation.set(s.tilt ?? 0, s.yaw ?? 0, s.roll ?? 0, 'YXZ');
    r.scale.setScalar(s.scale ?? 1);
    r.visible = (s.show ?? 1) > 0.001;
    const un = s.unInk ?? 0;
    this.piece.ink(s.draw ?? 1, un);
    this.piece.tip(un);
    this.piece.U.uLift.value = s.lift2 ?? 0;
    return this;
  }
  world(x: number, y: number, out = new THREE.Vector3()) {
    return this.piece.world('card', x, y, out);
  }
}

// ---------------------------------------------------------------- glyphs
/** the reed (acatl) glyph: a reed stalk with leaves and a feathered top, at (cx, y0) */
function drawReed(pen: Pen, cx: number, y0: number, h: number) {
  const w = h * 0.12;
  const stalk = rrect(cx - w / 2, y0, cx + w / 2, y0 + h * 0.62, w * 0.3);
  pen.fill(stalk, CODEX.yellow);
  // the feathered head (darts of the reed fletching)
  const head = cr([[cx - w * 0.5, y0 + h * 0.6, 1], [cx + w * 0.5, y0 + h * 0.6, 1], [cx + w * 1.9, y0 + h * 0.94], [cx, y0 + h * 0.8], [cx - w * 1.9, y0 + h * 0.94]]);
  pen.fill(head, CODEX.quetzal, W1);
  pen.fill(cr([[cx - w * 0.3, y0 + h * 0.72], [cx + w * 0.3, y0 + h * 0.72], [cx, y0 + h]]), CODEX.red, W2);
  pen.ink(stalk, W1, true);
  // joints of the reed
  for (let i = 1; i < 4; i++) pen.ink([[cx - w / 2, y0 + (i * h * 0.62) / 4], [cx + w / 2, y0 + (i * h * 0.62) / 4]], W2);
  // two leaves
  pen.fill(cr([[cx + w / 2, y0 + h * 0.3], [cx + w * 2.6, y0 + h * 0.45], [cx + w * 3.1, y0 + h * 0.56], [cx + w * 0.5, y0 + h * 0.38]]), CODEX.green, W2);
  pen.fill(cr([[cx - w / 2, y0 + h * 0.18], [cx - w * 2.6, y0 + h * 0.3], [cx - w * 3.1, y0 + h * 0.42], [cx - w * 0.5, y0 + h * 0.26]]), CODEX.green, W2);
}

/** the 1 Reed year card: the reed and ONE dot inside a turquoise year frame (stands on its bottom edge) */
export function reedCard(cin: { envMap: THREE.Texture }) {
  return new CodexCard(cin, {
    box: [-30, 0, 30, 66],
    res: 9,
    seed: 11,
    paint(pen) {
      const frame = rrect(-26, 4, 26, 62, 3);
      pen.fill(frame, CODEX.turquoise);
      pen.fill(rrect(-21, 9, 21, 57, 2), CODEX.white);
      pen.ink(frame, W1 * 1.2, true);
      pen.ink(rrect(-21, 9, 21, 57, 2), W2, true);
      // the frame's corner knots
      for (const [x, y] of [[-26, 62], [26, 62], [-26, 4], [26, 4]] as P2[]) pen.fill(circle(x, y, 2.4), CODEX.red, W2);
      drawReed(pen, 4, 12, 42);
      // ONE dot (= 1)
      pen.fill(circle(-12.5, 47, 4.4), CODEX.red, W1);
    },
  });
}

/** an Aztec numeral glyph: dot = 1, flag = 20, feather = 400 (stands on its bottom edge, ~20–30 cm) */
export function glyphCard(cin: { envMap: THREE.Texture }, kind: 'dot' | 'flag' | 'feather', seed = 0) {
  if (kind === 'dot')
    return new CodexCard(cin, {
      box: [-6, 0, 6, 12],
      res: 14,
      seed,
      paint(pen) {
        pen.fill(circle(0, 6, 4.6), CODEX.red, W1);
      },
    });
  if (kind === 'flag')
    return new CodexCard(cin, {
      box: [-4, 0, 18, 32],
      anchor: [0, 0],
      res: 10,
      seed,
      paint(pen) {
        pen.fill(rrect(-1.1, 0, 1.5, 32, 0.6), CODEX.wood, W2);
        // the banner (pantli): a broad cloth, half white, half red, with a fringe
        const flag = cr([[1.5, 31, 1], [16.5, 30.2, 1], [17, 15.4, 1], [1.5, 15, 1]]);
        pen.fill(flag, CODEX.white);
        pen.clip(flag).fill([[1, 14], [18, 14], [18, 23], [1, 23]], CODEX.red).clip();
        pen.ink(flag, W1, true);
        pen.ink([[1.6, 23], [16.8, 23]], W2);
        for (let i = 0; i < 5; i++) pen.ink([[3.4 + i * 3.1, 15.2], [3.2 + i * 3.1, 12.6]], W3);
      },
    });
  return new CodexCard(cin, {
    box: [-8, 0, 8, 34],
    res: 10,
    seed,
    paint(pen) {
      feather(pen, [0, 1], Math.PI / 2, 31, 5.6, CODEX.quetzal, CODEX.white);
      // the feather numeral reads as a plume: a second fringe of barbs
      pen.ink([[0, 7], [-3.4, 11]], W3);
      pen.ink([[0, 12], [3.4, 16]], W3);
      pen.ink([[0, 17], [-3.4, 21]], W3);
    },
  });
}

/** a strip of numerals standing in a row, as one card (e.g. { flags: 5 } = 100) */
export function numeralRow(cin: { envMap: THREE.Texture }, n: { dots?: number; flags?: number; feathers?: number }, o: { gap?: number; seed?: number } = {}) {
  const gap = o.gap ?? 3;
  const items: ('dot' | 'flag' | 'feather')[] = [...Array(n.feathers ?? 0).fill('feather'), ...Array(n.flags ?? 0).fill('flag'), ...Array(n.dots ?? 0).fill('dot')];
  const wOf = (k: string) => (k === 'feather' ? 14 : k === 'flag' ? 18 : 11);
  const total = items.reduce((s, k) => s + wOf(k) + gap, -gap);
  return new CodexCard(cin, {
    box: [-total / 2 - 2, 0, total / 2 + 2, 36],
    res: 9,
    seed: o.seed ?? 5,
    paint(pen) {
      let x = -total / 2;
      for (const k of items) {
        const w = wOf(k);
        if (k === 'dot') pen.fill(circle(x + w / 2, 6, 4.6), CODEX.red, W1);
        else if (k === 'flag') {
          pen.fill(rrect(x + 1, 0, x + 3.4, 31, 0.6), CODEX.wood, W2);
          const flag = cr([[x + 3.4, 30, 1], [x + 17, 28.5], [x + 17.5, 19.5], [x + 3.4, 18.2, 1]]);
          pen.fill(flag, CODEX.white);
          pen.clip(flag).fill(rrect(x + 3, 18, x + 18, 24, 0), CODEX.red).clip();
          pen.ink(flag, W1, true);
        } else feather(pen, [x + w / 2, 1], Math.PI / 2, 33, 5.6, CODEX.quetzal, CODEX.white);
        x += w + gap;
      }
    },
  });
}

/** one codex footprint (sole print with toes), for travel trails; lies flat when tilt = -PI/2 */
export function footprintCard(cin: { envMap: THREE.Texture }, seed = 0) {
  return new CodexCard(cin, {
    box: [-6, -1, 6, 18],
    res: 12,
    seed,
    blank: CODEX.paper,
    paint(pen) {
      pen.blot(cr([[-3, 0.5], [3, 0.5], [3.8, 6], [3.2, 11], [-3, 11.4], [-3.8, 6]]));
      for (let i = 0; i < 5; i++) pen.blot(circle(-3 + i * 1.5, 13 + Math.sin((i / 4) * Math.PI) * 1.6, 0.9 - i * 0.06, 12));
    },
  });
}

/** codex water: a band of blue with curling crests and shell/jade-bead ends */
function waterBand(pen: Pen, x0: number, x1: number, y0: number, y1: number) {
  const top: P2[] = [];
  const n = Math.max(4, Math.round((x1 - x0) / 9));
  for (let i = 0; i <= n * 6; i++) {
    const u = i / (n * 6);
    const x = x0 + (x1 - x0) * u;
    top.push([x, y1 + Math.sin(u * n * Math.PI * 2) * 1.4]);
  }
  const band = [...top, [x1, y0], [x0, y0]] as P2[];
  pen.fill(band, CODEX.blue);
  pen.clip(band);
  // inside the water: rows of codex wave curls with shells at their tips, between wavy current lines
  const rows = Math.max(2, Math.round((y1 - y0) / 11));
  for (let r = 0; r < rows; r++) {
    const yy = y0 + ((y1 - y0) * (r + 0.5)) / rows;
    const l: P2[] = [];
    for (let i = 0; i <= n * 6; i++) {
      const u = i / (n * 6);
      l.push([x0 + (x1 - x0) * u, yy - 4 + Math.sin(u * n * Math.PI * 2 + r) * 0.9]);
    }
    pen.ink(l, W3);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + (r % 2 ? 0.25 : 0.75)) / n) * (x1 - x0);
      const sp: P2[] = [];
      for (let k = 0; k < 16; k++) {
        const a = (k / 15) * Math.PI * 1.6;
        const rr = 2.8 * (1 - k / 20);
        sp.push([x + Math.cos(a + Math.PI) * rr, yy + Math.sin(a + Math.PI) * rr]);
      }
      pen.ink(sp, W2);
      pen.fill(circle(x + 2.6, yy + 1.4, 0.9, 12), CODEX.white, W3);
    }
  }
  pen.clip();
  pen.ink(top, W2);
}

/** a hill glyph (tepetl): a bell-shaped green hill with a ruffled base */
function hill(pen: Pen, cx: number, y0: number, w: number, h: number) {
  const s = cr([[cx - w / 2, y0, 1], [cx + w / 2, y0, 1], [cx + w * 0.4, y0 + h * 0.5], [cx + w * 0.22, y0 + h * 0.95], [cx, y0 + h], [cx - w * 0.22, y0 + h * 0.95], [cx - w * 0.4, y0 + h * 0.5]]);
  pen.fill(s, CODEX.green, W1);
  pen.fill(rrect(cx - w / 2, y0, cx + w / 2, y0 + h * 0.16, 1), CODEX.yellow, W2);
  for (let i = 0; i < 5; i++) pen.fill(circle(cx - w * 0.4 + i * w * 0.2, y0 + h * 0.08, h * 0.05, 12), CODEX.red, W3);
}

/** a codex footprint at (x, y) pointing along angle a (a sole and five toes), scale s (cm) */
function footprint(pen: Pen, x: number, y: number, a: number, s = 1) {
  const sole = tr(cr([[-3.4, -1.7], [1.2, -2.0], [3.4, -1.5], [3.9, 0], [3.2, 1.6], [0.8, 1.9], [-3.4, 1.5], [-4.2, 0]]), 0, 0, s);
  pen.blot(tr(sole, x, y, 1, a));
  for (let i = 0; i < 5; i++) {
    const ty = (-1.6 + i * 0.8) * s;
    const tx = (5.2 - Math.abs(i - 1.5) * 0.35) * s;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    pen.blot(circle(x + tx * c - ty * sn, y + tx * sn + ty * c, (0.62 - i * 0.05) * s, 12));
  }
}

/** the codex map strip: the lake city (a temple on its island), hills, a footprint trail east to the Gulf coast */
export function mapStrip(cin: { envMap: THREE.Texture }) {
  return new CodexCard(cin, {
    box: [-110, 0, 110, 52],
    res: 8,
    seed: 21,
    paint(pen) {
      const sheet = rrect(-108, 1, 108, 51, 1.5);
      pen.fill(sheet, CODEX.amateLight);
      pen.ink(sheet, W2, true);
      // the lake city on the left: a lake with reeds, an island, a temple platform and its shrine
      const lake = ellipse(-84, 26, 18, 15);
      pen.fill(lake, CODEX.blue, W1);
      pen.clip(lake);
      for (let k = 0; k < 4; k++) pen.ink(cr([[-104, 16 + k * 6], [-84, 18 + k * 6], [-64, 16 + k * 6]], false), W3);
      pen.clip();
      pen.fill(ellipse(-84, 25, 9, 6.5), CODEX.green, W2);
      const step = cr([[-91, 25, 1], [-77, 25, 1], [-79, 31, 1], [-89, 31, 1]]);
      pen.fill(step, CODEX.white, W2);
      pen.fill(rrect(-87, 31, -81, 37, 0.5), CODEX.white, W2);
      pen.fill(cr([[-88.4, 37, 1], [-79.6, 37, 1], [-81, 41, 1], [-87, 41, 1]]), CODEX.red, W2);
      for (const x of [-100, -97, -71, -68]) pen.ink([[x, 12], [x + 0.6, 19]], W2);
      // hills along the way
      hill(pen, -46, 25, 16, 20);
      hill(pen, -24, 27, 12, 15);
      hill(pen, 6, 25, 15, 21);
      // the footprint trail: from the lake to the shore, a pair of feet per stride
      for (let i = 0; i < 11; i++) {
        const x = -62 + i * 8.6;
        const y = 12.5 + (i % 2 ? 3.4 : -0.4) + Math.sin(i * 0.7) * 1.2;
        footprint(pen, x, y, -0.06 + Math.sin(i * 0.9) * 0.08, 1.45);
      }
      // the Gulf coast: a wavy shoreline, then the sea to the right edge
      waterBand(pen, 36, 106, 3, 47);
      pen.fill(cr([[30, 3, 1], [38, 3, 1], [35, 16], [39, 28], [35, 40], [38, 49, 1], [30, 49, 1]]), CODEX.yellow);
      pen.ink(cr([[38, 3], [35, 16], [39, 28], [35, 40], [38, 49]], false), W1);
    },
  });
}

/**
 * A codex person in INK ONLY (for the drawing sheet's layers: no paint, so pattern stands in for colour):
 * profile, headband and feathers, quilted tunic, loincloth, sandals. `place` maps the figure's drawing space
 * (cm, feet at 0,0, facing +x, ~176 tall) onto the sheet. 'point' holds the near arm out level with a long,
 * perfectly straight stick (the one ruled line on the page); 'fallen' lies with its eye closed, arms limp.
 */
function inkPerson(pen: Pen, place: (pts: P2[]) => P2[], pose: 'point' | 'fallen', w: number) {
  const L = (pts: P2[], ww = w, closed = false) => pen.ink(place(pts), ww, closed);
  const U = (shapes: P2[][], ww = w) => {
    for (const sh of shapes) pen.ink(place(sh), ww * 2, true);
    for (const sh of shapes) pen.erase(place(sh));
  };
  // far leg and far arm first (behind)
  U([capsule([-5, 90], [-6, 50], 9.4, 6.8), capsule([-6, 50], [-8, 10], 6.8, 4.6)]);
  L(cr([[-15, 0.2, 1], [7, 0.2, 1], [7.5, 2.4], [0, 5.2], [-5.4, 9.6], [-10.8, 10.5], [-14.6, 6.2]]), w, true);
  if (pose === 'fallen') U([capsule([-6, 134], [-8, 108], 6.4, 5.4), capsule([-8, 108], [-9, 84], 5.4, 4.2)]);
  else U([capsule([-6, 134], [-10, 108], 6.4, 5.4), capsule([-10, 108], [-4, 86], 5.4, 4.2)]);
  // torso: quilted tunic, the hem band, a loincloth
  const torso = cr([[-6, 147], [6.5, 147], [8, 140], [14.5, 133], [14.8, 118], [11, 101], [12.5, 88], [-14, 87], [-12.5, 102], [-15.5, 120], [-14.5, 136]]);
  pen.erase(place(torso));
  L(torso, w, true);
  pen.clip(place(torso));
  for (let k = -150; k < 150; k += 9) {
    L([[-24 + k, 84], [-24 + k + 66, 150]], w * 0.45);
    L([[22 - k, 84], [22 - k - 66, 150]], w * 0.45);
  }
  pen.clip();
  L([[-14, 93], [12.6, 93]], w * 0.8);
  L(cr([[8, 92], [14.5, 91.5], [16.2, 70, 1], [11.6, 70, 1], [9.4, 86]]), w, true);
  // near leg + sandal
  U([capsule([3, 90], [8, 50], 9.8, 7), capsule([8, 50], [8, 10], 7, 4.8)]);
  L(cr([[1, 0.2, 1], [23, 0.2, 1], [23.5, 2.4], [16, 5.2], [10.6, 9.6], [5.2, 10.5], [1.4, 6.2]]), w, true);
  L([[1, 1.6], [23, 1.6]], w * 0.6);
  // the head: profile, hair, ear spool, headband with feathers
  const face = cr([[-12.5, 171], [-3, 176.2], [7.5, 173], [11.6, 166], [12.2, 162.2, 1], [16.8, 156.4, 1], [14.1, 154.4, 1], [14.6, 152.6], [13.2, 151.2, 1], [14.0, 149.8], [12.6, 146.6], [8.6, 144.6], [2.5, 145.4], [-3.5, 149], [-11.5, 152], [-14.2, 161]]);
  pen.erase(place(face));
  L(face, w, true);
  pen.blot(place(cr([[-12.8, 171.4], [-3, 176.6], [6.5, 173.6], [9.2, 169.4, 1], [2.5, 168.6], [-2.5, 166.2], [-5.2, 160.5], [-7.6, 154], [-11.8, 151.6], [-14.6, 160.8]])));
  if (pose === 'fallen') L([[5.6, 160.6], [10.8, 160.4]], w * 0.9);
  else {
    L(cr([[5.4, 160.4, 1], [8.2, 162.0], [11.0, 160.9, 1], [8.0, 159.4]]), w * 0.7, true);
    pen.blot(place(circle(9.2, 161, 0.9, 12)));
  }
  L(circle(-2.6, 156.6, 3.6, 24), w * 0.8, true);
  L(cr([[-13.4, 167.8], [-3, 173.2], [8.6, 170.6], [8.8, 167.8], [-3, 170.2], [-13.2, 165.0]]), w * 0.8, true);
  for (let i = 0; i < 3; i++) {
    const a = 2.0 - i * 0.3;
    const bx = -8 + i * 2;
    const by = 171;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const at = (u: number, sd: number): P2 => [bx + dx * 20 * u - dy * 3.4 * sd, by + dy * 20 * u + dx * 3.4 * sd];
    L(cr([at(0, 0), at(0.3, 0.9), at(0.75, 1), at(1, 0), at(0.75, -1), at(0.3, -0.9)]), w * 0.7, true);
    L([at(0.05, 0), at(0.9, 0)], w * 0.4);
  }
  // near arm
  if (pose === 'point') {
    U([capsule([3, 134], [27, 129], 6.4, 5.4), capsule([27, 129], [50, 128], 5.4, 4.2)]);
    L(cr([[49, 124.4], [56, 124], [57.4, 127.6], [56.4, 131.4], [50, 131.6], [48.6, 128]]), w, true);
  } else {
    U([capsule([3, 134], [6, 108], 6.4, 5.4), capsule([6, 108], [8, 84], 5.4, 4.2)]);
  }
}

/** the drawing of a figure pointing a stick (codex ink, on the blank sheet) */
function drawPointer(pen: Pen) {
  const s = 0.19;
  const place = (pts: P2[]) => pts.map(([x, y]) => [-25 + x * s, -18 + y * s] as P2);
  inkPerson(pen, place, 'point', 0.5);
  // the stick: perfectly straight and level, a ruled line running off toward the sheet's right edge
  const hand = place([[54, 128]])[0];
  pen.ink([hand, [28.5, hand[1]]], 0.32);
}
/** the drawing of a figure lying down (on its back, face up, eye closed) */
function drawFallen(pen: Pen) {
  const s = 0.16;
  const place = (pts: P2[]) => pts.map(([x, y]) => [26 - y * s, -16 + x * s + 2.2] as P2);
  inkPerson(pen, place, 'fallen', 0.46);
}

/** a blank amate sheet (60 × 40 cm) to draw on; layers 'pointer' / 'fallen' draw themselves (layer(i).set({draw})) */
export function sheetCard(cin: { envMap: THREE.Texture }, layers: ('pointer' | 'fallen')[] = ['pointer', 'fallen']) {
  return new CodexCard(cin, {
    box: [-32, -22, 32, 22],
    anchor: [0, 0],
    res: 10,
    seed: 31,
    blank: CODEX.amateLight,
    paint(pen) {
      const sheet = cr([[-30, -20], [-10, -20.6], [10, -19.8], [30, -20.2], [30.4, 0], [29.8, 20], [10, 20.4], [-10, 19.6], [-30.2, 20.2], [-29.8, 0]]);
      pen.fill(sheet, CODEX.amateLight);
    },
    layers: layers.map((l) => (l === 'pointer' ? (pen: Pen) => drawPointer(pen) : (pen: Pen) => drawFallen(pen))),
  });
}
/** a pen that offsets everything it draws (for placing sub-drawings) */
function tPen(pen: Pen, dx: number, dy: number): Pen {
  const p = new Pen();
  const orig = pen;
  const fix = (pts: P2[]) => pts.map(([x, y]) => [x + dx, y + dy] as P2);
  p.fill = (pts, col, inkW = 0) => (orig.fill(fix(pts), col, inkW), p);
  p.ink = (pts, w = 1, closed = false) => (orig.ink(fix(pts), w, closed), p);
  p.blot = (pts) => (orig.blot(fix(pts)), p);
  p.gloss = (pts) => (orig.gloss(fix(pts)), p);
  p.cut = (pts) => (orig.cut(fix(pts)), p);
  return p;
}

/** a small codex paddler (kneeling, paddle in the water) at x on the gunwale y */
function paddler(pen: Pen, x: number, y: number, s: number, col: string) {
  const sc = (pts: P2[]) => tr(pts, x, y, s);
  pen.fill(sc(circle(0, 22, 4.6, 24)), CODEX.skin, W1 * 0.8);
  pen.blot(sc(cr([[-4.6, 22], [-2, 26.6], [3.4, 25.8], [1, 23.8], [-1.6, 20]])));
  pen.fill(sc(cr([[-4, 18], [4, 18], [4.6, 4], [-4.6, 4]])), col, W1 * 0.8);
  pen.fill(sc(capsule([2, 15], [9, 8], 1.6, 1.4)), CODEX.skin, W2);
  pen.ink(sc([[12, 20], [4, -9]]), W2);
  pen.fill(sc(ellipse(3.6, -10, 1.8, 4.2, 0.4)), CODEX.wood, W2);
}

/** a codex canoe with paddlers (a 14 m war canoe by default; `length` in metres for an everyday canoe; the
 *  paddlers stay life-size; origin = waterline centre) */
export function canoeCard(cin: { envMap: THREE.Texture }, o: { paddlers?: number; length?: number } = {}) {
  const len = o.length ?? 14;
  const H = len * 50; // half-length, cm
  const k = H / 700;
  const n = o.paddlers ?? Math.max(1, Math.round(len * 0.65));
  const lw = Math.max(1, Math.min(4, H / 180));
  return new CodexCard(cin, {
    box: [-H - 20, -40, H + 20, 190],
    anchor: [0, 0],
    res: len > 8 ? 1.6 : 3,
    seed: 41 + Math.round(len),
    paint(pen) {
      const hull = cr([[-H, 60], [-H + 60 * k, 40], [-H + 200 * k, 0], [H - 200 * k, 0], [H - 60 * k, 40], [H, 60, 1], [H - 40 * k, 72], [-H + 40 * k, 72]]);
      const span = Math.max(0, H - Math.max(120, 180 * k));
      for (let i = 0; i < n; i++) paddler(pen, n === 1 ? 0 : -span + (i * 2 * span) / (n - 1), 58, 4.2, i % 3 === 0 ? CODEX.red : i % 3 === 1 ? CODEX.white : CODEX.yellow);
      pen.fill(hull, CODEX.wood);
      pen.clip(hull).fill(rrect(-H - 20, 50, H + 20, 62, 0), CODEX.red).clip();
      pen.ink(hull, W1 * lw, true);
      pen.ink([[-H + 60 * k, 50], [H - 60 * k, 50]], W2 * lw);
      const ribs = Math.max(3, Math.round(len * 0.85));
      for (let i = 0; i < ribs; i++) {
        const x = -H + 220 * k + (i * (2 * H - 440 * k)) / Math.max(1, ribs - 1);
        pen.ink([[x, 8], [x + 10 * k, 44]], W3 * lw);
      }
    },
  });
}

/** a temple platform: stepped, with a stair and a shrine house on top (18 m wide, 11 m tall; origin = foot centre) */
export function templeCard(cin: { envMap: THREE.Texture }) {
  return new CodexCard(cin, {
    box: [-920, -6, 920, 1120],
    anchor: [0, 0],
    res: 1.1,
    seed: 51,
    paint(pen) {
      const L = 6;
      for (let i = 0; i < 4; i++) {
        const w = 900 - i * 120;
        const y0 = i * 170;
        const step = cr([[-w, y0, 1], [w, y0, 1], [w - 50, y0 + 170, 1], [-w + 50, y0 + 170, 1]]);
        pen.fill(step, i % 2 ? CODEX.white : CODEX.paperEdge);
        pen.ink(step, W1 * L, true);
        pen.ink([[-w + 25, y0 + 85], [w - 25, y0 + 85]], W3 * L);
      }
      // the stair, with its balustrades
      const stair = cr([[-160, 0, 1], [160, 0, 1], [120, 680, 1], [-120, 680, 1]]);
      pen.fill(stair, CODEX.red);
      for (let i = 1; i < 16; i++) pen.ink([[-160 + i * 2.5, i * 42.5], [160 - i * 2.5, i * 42.5]], W3 * L);
      pen.ink(stair, W1 * L, true);
      // the shrine house on top: walls, a door, a thatched/stepped roof with merlons
      const house = rrect(-260, 680, 260, 900, 6);
      pen.fill(house, CODEX.white, W1 * L);
      pen.blot(rrect(-80, 680, 80, 840, 30));
      const roof = cr([[-300, 900, 1], [300, 900, 1], [240, 1060, 1], [-240, 1060, 1]]);
      pen.fill(roof, CODEX.yellow, W1 * L);
      for (let i = 0; i < 5; i++) pen.fill(rrect(-220 + i * 110, 1060, -170 + i * 110, 1110, 4), CODEX.red, W2 * L);
      for (let i = 0; i < 6; i++) pen.ink([[-260 + i * 104, 905], [-250 + i * 104, 1055]], W3 * L);
    },
  });
}

/** a round feathered shield on its own (origin = its centre) */
export function shieldCard(cin: { envMap: THREE.Texture }, design: ShieldDesign = SHIELDS.skeptic) {
  return new CodexCard(cin, {
    box: [-34, -46, 34, 34],
    anchor: [0, 0],
    res: 8,
    seed: 61,
    paint(pen) {
      drawShield(pen, [0, 0], 27, design);
    },
  });
}

export { mirrorX };
