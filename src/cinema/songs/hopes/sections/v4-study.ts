import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, eachMaterial, fitHeight, type ModelInstance } from '../../../kit/models.ts';
import { clamp01, smooth, hash, seg } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { PAINT } from '../../../heroes/hc-theatre.ts';
import { canvas, texture, laidPaper, inkText, font, hatchRect } from '../../../heroes/hc-art.ts';
import { HC } from '../palette.ts';
import { V4, CHORUS } from '../copy.ts';

/**
 * THE FIFTY-BILLIONAIRE'S STUDY (v4 C/D and chorus B/C, builder C): the set on
 * builder B's toy stage (heroes/hc-theatre.ts, `theatre.stage` space: floor at
 * y = 0, x ∈ ±0.25, z ∈ ±0.11, +z downstage).
 *
 *  - the gentleman (`gentleman`, static, already wearing a top hat) at a little
 *    writing desk, BACKLIT by the painted window behind him and a warm light
 *    between him and the drop, so his face stays in shadow (no real likeness;
 *    brief, Don'ts). His upper body can LAUGH (shoulders shake, head back: a
 *    vertex-shader bob, `laugh` 0..1) and hold a newspaper up (`paper` 0..1);
 *  - a hat stand with a spare top hat (`top-hat`), the ants' palace (procedural,
 *    white card and gilt, a maquette), a column of real ants (`ant`, clip
 *    `Take 001`, each at its own clip offset), a wicker wastebasket that fills
 *    and overflows with letters (`basket` 0..1), the letter in his hand and its
 *    toss over his shoulder (`toss` 0..1).
 *  - paintStudy(c, w, h): the painted backdrop (panelled study, bookcases, a tall
 *    bright window behind his desk, a gilt frame).
 *
 * Words: copy.ts V4.billionaire / V4.palace / CHORUS.newspaper.
 */

/** how high the tossed letter flies above the line from his hand to where it lands (m, stage scale) */
const TOSS_ARC = 0.11;

/** the ant clip's walking stretch (s) and its playback rate; an idle stretch for ants at the gate */
const ANT_WALK = [16, 20];
const ANT_WALK_RATE = 1.4;
const ANT_IDLE = [4.5, 11];

/** how dark the gentleman's cloth and face read (a backlit figure, never a portrait) */
const MAN_TONE = 0.3;

/**
 * THE WINDOW IS THE KEY (round 4; `?winkey=0` shows the library as it was: the flies' key at full, an even wall).
 * A warm spot stands behind the painted window, outside the theatre's box, and shines down through it toward the
 * footlights: its gobo is the window (an arch, a centre bar, three transoms), so a warm trapezoid crossed by the
 * glazing bars' shadows lies on the boards, and the gentleman, his desk, the basket and the hat stand throw long
 * shadows toward the lens. The flies' key drops to `stageKey`, so the bookcases and the wings fall into shade.
 *   from / aim   the lamp and where its axis meets the floor (stage-local m). The lamp must stay at least `near` m
 *                (world) behind the backdrop: nothing nearer than that throws a shadow, so the theatre's back wall,
 *                roof and backdrop don't block it
 *   angle        the cone's half angle (rad): the window fills the gobo, so this sizes the patch of light
 *   power        candela; warm `color`
 *   soft         the gobo's blur (px of 512): how soft the bars' shadows are
 *   stageKey     the theatre's hidden key in the flies under it (1 = as before)
 *   rim          the gain on the narrow rim that the window puts on his hat and shoulders (1 = as before): he stands
 *                against a darker wall now
 * The patch ends short of the footlights on purpose: the read-along sits on the apron there (chorus B, 16:9).
 */
export const WINDOW_KEY = {
  from: new THREE.Vector3(-0.02, 0.52, -0.66),
  aim: new THREE.Vector3(0.07, 0, -0.03),
  angle: 0.135,
  power: 3.0,
  color: new THREE.Color(1, 0.8, 0.52),
  soft: 5,
  near: 0.5,
  stageKey: 0.45,
  rim: 1.5,
};
const WINDOW_KEY_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('winkey') !== '0';
/** what the sections pass as the theatre's `stageKey` in the library shots */
export const studyStageKey = () => (WINDOW_KEY_ON ? WINDOW_KEY.stageKey : 1);

/** the window as a gobo: white glass, black bars and surround (the arch lands downstage) */
function windowGobo(): THREE.CanvasTexture {
  const [cv, c] = canvas(512, 512);
  c.fillStyle = '#000';
  c.fillRect(0, 0, 512, 512);
  const cx = 256;
  const w = 250;
  const y0 = 36;
  const y1 = 476;
  c.filter = `blur(${WINDOW_KEY.soft}px)`;
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(cx - w / 2, y1);
  c.lineTo(cx - w / 2, y0 + w / 2);
  c.arc(cx, y0 + w / 2, w / 2, Math.PI, 0);
  c.lineTo(cx + w / 2, y1);
  c.closePath();
  c.fill();
  c.strokeStyle = '#000';
  c.lineWidth = 15;
  c.beginPath();
  c.moveTo(cx, y0);
  c.lineTo(cx, y1);
  for (let k = 1; k < 4; k++) {
    const y = y0 + w / 2 + (k * (y1 - y0 - w / 2)) / 4;
    c.moveTo(cx - w / 2, y);
    c.lineTo(cx + w / 2, y);
  }
  c.stroke();
  c.filter = 'none';
  const t = texture(cv, true);
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

/** stage-local places (theatre.stage space, metres) */
export const STUDY = {
  /** the gentleman stands behind his desk, a little right of centre */
  man: new THREE.Vector3(0.07, 0, -0.045),
  manH: 0.17,
  /** he faces upstage, his back to us, reading by his bright window (the model faces +x at rest); never a face */
  manYaw: 1.35,
  /** facing the audience (the newspaper shot: the paper hides his face) */
  faceFront: -1.45,
  /** the rain from the flies: letters per second, fall time (s), how many at most */
  rainRate: 20,
  rainFall: 0.55,
  desk: new THREE.Vector3(0.07, 0, 0.0),
  basket: new THREE.Vector3(0.155, 0, 0.02),
  hatStand: new THREE.Vector3(0.215, 0, -0.07),
  /** the ants' palace, stage left (audience's left) */
  palace: new THREE.Vector3(-0.17, 0, -0.02),
  /** the ants' route: from the right wing, across the front of the stage, up the red carpet to the palace door */
  antPath: [new THREE.Vector3(0.32, 0, 0.06), new THREE.Vector3(0.12, 0, 0.07), new THREE.Vector3(-0.04, 0, 0.1), new THREE.Vector3(-0.12, 0, 0.095), new THREE.Vector3(-0.152, 0, 0.03)],
  antLen: 0.021,
  ants: 9,
};

/** the gentleman's belly laugh: thrown back over `throw` s, relaxing by `relax` over `fade` s; the "ha"s at
 *  `rate` a second, dying from full to `floor` with time constant `decay` (s) */
export const LAUGH = { throw: 0.24, relax: 0.4, fade: 1.6, rate: 3.6, floor: 0.35, decay: 0.9 };

export interface StudyParams {
  t: number;
  /** 0..1 the gentleman's backlight (and the window glow) */
  back?: number;
  /** 0..1 laughing (shoulders shake, head back) */
  laugh?: number;
  /** seconds since the laugh broke out (drives its performance: LAUGH) */
  laughT?: number;
  /** 0..1 the letter flies from his hand over his shoulder (0 = in his hand; <0 hides it) */
  toss?: number;
  /** show the letter in his hand at all */
  letter?: number;
  /** stage-local point where the tossed letter lands */
  landAt?: THREE.Vector3;
  /** 0..1 the ants' march along their path (0 = still in the wings, 1 = at the gate) */
  march?: number;
  /** show the ants */
  ants?: number;
  /** 0..1 the palace rises from the stage floor (a pop-up maquette) */
  palace?: number;
  /** 0..1 the wastebasket fills (≥ 0.8 overflowing) */
  basket?: number;
  /** 0..1 the newspaper rises in front of him */
  paper?: number;
  /** stage-local offset for the newspaper's page turn wobble */
  rustle?: number;
  /** his facing (radians; default STUDY.manYaw, his back to us). STUDY.faceFront = facing the audience */
  yaw?: number;
  /** letters raining down from the flies: seconds since the rain began (<0 = none) */
  rain?: number;
  /** where the rain lands: 0 = scattered over the stage, 1 = all into his wastebasket */
  rainToBasket?: number;
}

// ---------------------------------------------------------------- the painted drop
/**
 * THE WALL HAS DEPTH (round 9, the critic's AAA 1: beside the lit boards and the man's shadow, the wall behind the
 * film's longest stage was one flat print; `?walldepth=0` shows it as it was). Painted once onto the cloth at setup, in
 * the cloth's own hand-tinted engraving, the way a scene painter models a flat: nothing moves, nothing shimmers. The
 * light comes from the window (which is not touched) and the pelmet shades the top.
 *   spine    books: the shade at a spine's two edges and the soft light on its window side (alpha), the glint on its
 *            gilt bands (alpha), every `title`-th spine carries a gilt title block
 *   shelf    the shadow each shelf throws down its books (alpha; `drop` of the row's height), the board's lit lip at the
 *            window's end and at the far end (alpha), the dark line under the board (alpha)
 *   box      the bookcase: its shadow on the wall away from the window (`reach` px of the 2048 px cloth, alpha) and
 *            the shade its window-side upright lays on the nearest books (`upright` px, alpha)
 *   panel    the wainscot: each panel raised and fielded (`bevel` px; the bevels toward the window and the ceiling `lit`,
 *            the others in `shade`), and the glint on the gilt line's lit sides (alpha)
 *   rail     the dado rail and the skirting: height (px), the lit top (alpha), the shadow under it (`drop` px, alpha)
 *   spill    the window's warm light on the wall and curtains round it (`radius` in window widths, alpha) and the lit
 *            boards' bounce low on the wainscot (alpha)
 *   pelmet   its soft shadow across the top of the wall (`reach` of the cloth's height, alpha)
 */
export const WALL_DEPTH = {
  spine: { shade: 0.5, light: 0.22, glint: 0.95, title: 3 },
  shelf: { shadow: 0.62, drop: 0.42, lip: [0.95, 0.3], under: 0.6 },
  box: { reach: 70, shadow: 0.5, upright: 46, shade: 0.45 },
  panel: { bevel: 18, lit: 0.2, shade: 0.42, glint: 0.8 },
  rail: { h: 14, lit: 0.55, drop: 40, shadow: 0.5 },
  spill: { radius: 1.8, alpha: 0.15, bounce: 0.14 },
  pelmet: { reach: 0.2, alpha: 0.6 },
};
const WALL_DEPTH_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('walldepth') !== '0';

const shadeOf = (a: number) => `rgba(0,0,0,${a})`;
function fillRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}
function ramp(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, from: string, to: string) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

/** the spines of one bookcase row, as paintStudy lays them out (x, top, width, height, index) */
function spinesOf(side: number, r: number, bx: number, bw: number, h: number) {
  const out: { x: number; y: number; sw: number; sh: number; k: number }[] = [];
  const y0 = h * 0.14 + r * h * 0.11;
  let x = bx + 10;
  let k = 0;
  while (x < bx + bw - 24) {
    const sw = 12 + hash(r * 31 + k * 7 + side) * 18;
    const sh = h * (0.07 + hash(k * 3.3 + r) * 0.025);
    out.push({ x, y: y0 + h * 0.1 - sh, sw, sh, k });
    x += sw + 2;
    k++;
  }
  return out;
}

/** WALL_DEPTH, the wainscot: raised panels, a dado rail over them, a skirting at the floor (after the floor, before the
 *  bookcases, the window and its curtains, which stand in front of it) */
function depthWainscot(c: CanvasRenderingContext2D, w: number, h: number) {
  const D = WALL_DEPTH;
  const wx = w * 0.56;
  const quad = (p: number[], fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.closePath();
    c.fill();
  };
  const line = (p: number[], stroke: string, width: number) => {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.stroke();
  };
  const lit = `rgba(255,190,120,${D.panel.lit})`;
  const dim = shadeOf(D.panel.shade);
  for (let i = 0; i < 9; i++) {
    const px = 40 + (i * (w - 80)) / 9 + 14;
    const py = h * 0.6;
    const pw = (w - 80) / 9 - 28;
    const ph = h * 0.17;
    const n = D.panel.bevel;
    /** the window is to this panel's right */
    const right = px + pw / 2 < wx;
    quad([px, py, px + pw, py, px + pw - n, py + n, px + n, py + n], lit);
    quad([px, py + ph, px + pw, py + ph, px + pw - n, py + ph - n, px + n, py + ph - n], dim);
    quad([px, py, px + n, py + n, px + n, py + ph - n, px, py + ph], right ? dim : lit);
    quad([px + pw, py, px + pw - n, py + n, px + pw - n, py + ph - n, px + pw, py + ph], right ? lit : dim);
    // the field's arrises: a fine light on its lit sides, ink on the others
    const [fx0, fy0, fx1, fy1] = [px + n, py + n, px + pw - n, py + ph - n];
    line(right ? [fx0, fy0, fx1, fy0, fx1, fy1] : [fx1, fy0, fx0, fy0, fx0, fy1], 'rgba(255,214,150,0.45)', 1.5);
    line(right ? [fx0, fy0, fx0, fy1, fx1, fy1] : [fx1, fy0, fx1, fy1, fx0, fy1], shadeOf(0.6), 1.5);
    // the gilt line glints along its top and its window side
    const gx = right ? px + pw : px;
    line([right ? px : px + pw, py, gx, py, gx, py + ph], `rgba(255,236,176,${D.panel.glint})`, 2);
  }
  // the dado rail: a lit top, a shadow down the wainscot under it
  const ry = h * 0.58 - 5;
  fillRect(c, 0, ry, w, D.rail.h, '#3a1a10');
  fillRect(c, 0, ry, w, 2.5, `rgba(255,214,150,${D.rail.lit})`);
  fillRect(c, 0, ry + D.rail.h - 3, w, 3, shadeOf(0.55));
  fillRect(c, 0, ry + D.rail.h, w, D.rail.drop, ramp(c, 0, ry + D.rail.h, 0, ry + D.rail.h + D.rail.drop, shadeOf(D.rail.shadow), shadeOf(0)));
  // the skirting, and its contact shadow on the painted boards
  const sy = h * 0.8 - 22;
  fillRect(c, 0, sy, w, 22, '#27110a');
  fillRect(c, 0, sy, w, 2.5, `rgba(255,206,140,${D.rail.lit * 0.6})`);
  fillRect(c, 0, h * 0.8, w, 28, ramp(c, 0, h * 0.8, 0, h * 0.8 + 28, shadeOf(D.rail.shadow), shadeOf(0)));
}

/** WALL_DEPTH, one bookcase: rounded spines with gilt that glints toward the window, shelf shadows, lit board edges,
 *  uprights and a cornice, its shadow on the wall (after the flat print of the same case) */
function depthBookcase(c: CanvasRenderingContext2D, w: number, h: number, side: number) {
  const D = WALL_DEPTH;
  const bx = side < 0 ? w * 0.04 : w * 0.72;
  const bw = w * 0.24;
  const top = h * 0.12;
  const bot = h * 0.58;
  /** +1: the window is to this case's right */
  const d = side < 0 ? 1 : -1;
  const nearX = d > 0 ? bx + bw : bx;
  const farX = d > 0 ? bx : bx + bw;
  const band = (x: number, reach: number) => Math.min(x, x - d * reach);
  // the case's shadow on the wall, away from the window
  fillRect(c, band(farX, D.box.reach), top + 14, D.box.reach, bot - top - 14, ramp(c, farX, 0, farX - d * D.box.reach, 0, shadeOf(D.box.shadow), shadeOf(0)));
  const at = d > 0 ? 0.66 : 0.34;
  for (let r = 0; r < 4; r++) {
    const y0 = h * 0.14 + r * h * 0.11;
    const rowH = h * 0.1;
    for (const s of spinesOf(side, r, bx, bw, h)) {
      // rounded: shade at both edges, a soft light on the window's side
      const g = c.createLinearGradient(s.x, 0, s.x + s.sw, 0);
      g.addColorStop(0, shadeOf(D.spine.shade));
      g.addColorStop(at, `rgba(255,210,150,${D.spine.light})`);
      g.addColorStop(1, shadeOf(D.spine.shade));
      fillRect(c, s.x, s.y, s.sw, s.sh, g);
      // the gilt bands glint where the spine turns to the window
      const gw = Math.max(3, (s.sw - 4) * 0.42);
      const gx = Math.min(Math.max(s.x + s.sw * at - gw / 2, s.x + 2), s.x + s.sw - 2 - gw);
      const glint = `rgba(255,240,184,${D.spine.glint})`;
      fillRect(c, gx, s.y + 10, gw, 3, glint);
      fillRect(c, gx, s.y + s.sh - 14, gw, 3, glint);
      if ((s.k + r) % D.spine.title === 0 && s.sw > 18) {
        const ty = s.y + s.sh * 0.32;
        const th = s.sh * 0.2;
        fillRect(c, s.x + 3, ty, s.sw - 6, th, 'rgba(206,166,84,0.8)');
        fillRect(c, s.x + 5, ty + th * 0.3, s.sw - 10, 1.5, 'rgba(46,20,8,0.75)');
        fillRect(c, s.x + 5, ty + th * 0.62, s.sw - 10, 1.5, 'rgba(46,20,8,0.75)');
        fillRect(c, gx, ty, gw, 2.5, glint);
      }
    }
    // the shelf above throws its shadow down the books
    fillRect(c, bx, y0 - 8, bw, rowH * D.shelf.drop + 8, ramp(c, 0, y0 - 8, 0, y0 + rowH * D.shelf.drop, shadeOf(D.shelf.shadow), shadeOf(0)));
    // the window-side upright shades the books next to it
    fillRect(c, band(nearX, D.box.upright), y0 - 8, D.box.upright, rowH + 8, ramp(c, nearX, 0, nearX - d * D.box.upright, 0, shadeOf(D.box.shade), shadeOf(0)));
    // the board: wood, a lit lip brightest at the window's end, a dark line under it
    const by = y0 + rowH;
    fillRect(c, bx, by - 3, bw, 12, '#4a2c16');
    fillRect(c, bx, by - 3, bw, 3, ramp(c, nearX, 0, farX, 0, `rgba(255,226,160,${D.shelf.lip[0]})`, `rgba(214,170,96,${D.shelf.lip[1]})`));
    fillRect(c, bx, by + 9, bw, 4, shadeOf(D.shelf.under));
  }
  // the uprights (each with a lit arris on its window side), the cornice and its shadow, the plinth
  for (const ux of [bx, bx + bw - 13]) {
    fillRect(c, ux, top, 13, bot - top, '#3c2212');
    fillRect(c, d > 0 ? ux + 11 : ux, top, 2, bot - top, 'rgba(255,214,150,0.5)');
    fillRect(c, d > 0 ? ux : ux + 11, top, 2, bot - top, shadeOf(0.5));
  }
  fillRect(c, bx - 10, top - 18, bw + 20, 24, '#3c2212');
  fillRect(c, bx - 10, top - 18, bw + 20, 2.5, 'rgba(255,214,150,0.6)');
  fillRect(c, bx - 10, top + 3, bw + 20, 3, shadeOf(0.6));
  fillRect(c, bx + 13, top + 6, bw - 26, 22, ramp(c, 0, top + 6, 0, top + 28, shadeOf(0.6), shadeOf(0)));
  fillRect(c, bx - 6, bot - 6, bw + 12, 11, '#3c2212');
  fillRect(c, bx - 6, bot - 6, bw + 12, 2, 'rgba(255,214,150,0.4)');
}

/** WALL_DEPTH, the light: the window's spill on everything but its own glass, the lit boards' bounce on the wainscot,
 *  the gilt frame's lit edges and its shadow, the pelmet's shadow across the top (last, under the vignette) */
function depthLight(c: CanvasRenderingContext2D, w: number, h: number, glass: Path2D, frame: { x: number; y: number; w: number; h: number }) {
  const D = WALL_DEPTH;
  const wx = w * 0.56;
  const ww = w * 0.2;
  const wy = h * 0.34;
  const notGlass = new Path2D();
  notGlass.rect(0, 0, w, h);
  notGlass.addPath(glass);
  // the gilt frame: lit along its top and its window side, a soft shadow on the wall down and away from the window
  c.save();
  const notFrame = new Path2D();
  notFrame.rect(0, 0, w, h);
  notFrame.rect(frame.x, frame.y, frame.w, frame.h);
  c.clip(notFrame, 'evenodd');
  c.filter = 'blur(9px)';
  fillRect(c, frame.x - 14, frame.y + 12, frame.w, frame.h + 6, shadeOf(0.55));
  c.restore();
  fillRect(c, frame.x, frame.y, frame.w, 3, 'rgba(255,240,184,0.75)');
  fillRect(c, frame.x + frame.w - 3, frame.y, 3, frame.h, 'rgba(255,240,184,0.75)');
  fillRect(c, frame.x, frame.y + frame.h - 3, frame.w, 3, shadeOf(0.4));
  fillRect(c, frame.x, frame.y, 3, frame.h, shadeOf(0.4));
  c.save();
  c.clip(notGlass, 'evenodd');
  // the pelmet's shadow
  fillRect(c, 0, 0, w, h * D.pelmet.reach, ramp(c, 0, 0, 0, h * D.pelmet.reach, shadeOf(D.pelmet.alpha), shadeOf(0)));
  // the window's spill
  c.globalCompositeOperation = 'lighter';
  const sp = c.createRadialGradient(wx, wy, ww * 0.35, wx, wy, ww * D.spill.radius);
  sp.addColorStop(0, `rgba(255,186,110,${D.spill.alpha})`);
  sp.addColorStop(1, 'rgba(255,186,110,0)');
  fillRect(c, 0, 0, w, h * 0.8, sp);
  // the lit boards' bounce, low on the wainscot under the window
  c.translate(wx + w * 0.025, h * 0.8);
  c.scale(1, 0.42);
  const bg = c.createRadialGradient(0, 0, 0, 0, 0, w * 0.28);
  bg.addColorStop(0, `rgba(255,170,96,${D.spill.bounce})`);
  bg.addColorStop(1, 'rgba(255,170,96,0)');
  fillRect(c, -w * 0.28, -w * 0.28, w * 0.56, w * 0.56, bg);
  c.restore();
}

export function paintStudy(c: CanvasRenderingContext2D, w: number, h: number) {
  PAINT.ground(c, w, h, 7);
  // panelled walls, deep oxblood with engraved hatching
  const wall = new Path2D();
  wall.rect(0, 0, w, h * 0.8);
  PAINT.wash(c, wall, '#4a1d16', 0.9);
  PAINT.hatch(c, wall, { angle: -0.9, gap: 9, width: 1.2, colour: '#1a0806', alpha: 0.45 });
  // wainscot
  const wain = new Path2D();
  wain.rect(0, h * 0.58, w, h * 0.22);
  PAINT.wash(c, wain, '#2c120c', 0.95);
  for (let i = 0; i < 9; i++) {
    const p = new Path2D();
    p.rect(40 + i * (w - 80) / 9 + 14, h * 0.6, (w - 80) / 9 - 28, h * 0.17);
    PAINT.ink(c, p, 3, '#c9a45c');
  }
  // floor
  const floor = new Path2D();
  floor.rect(0, h * 0.8, w, h * 0.2);
  PAINT.wash(c, floor, '#3a2414', 0.95);
  PAINT.hatch(c, floor, { angle: 0, gap: 16, width: 2, colour: '#140a04', alpha: 0.6 });
  if (WALL_DEPTH_ON) depthWainscot(c, w, h);
  // bookcases either side: gilt spines
  for (const side of [-1, 1]) {
    const bx = side < 0 ? w * 0.04 : w * 0.72;
    const bw = w * 0.24;
    const shelf = new Path2D();
    shelf.rect(bx, h * 0.12, bw, h * 0.46);
    PAINT.wash(c, shelf, '#1e0f08', 0.95);
    for (let r = 0; r < 4; r++) {
      const y0 = h * 0.14 + r * h * 0.11;
      let x = bx + 10;
      let k = 0;
      while (x < bx + bw - 24) {
        const sw = 12 + hash(r * 31 + k * 7 + side) * 18;
        const sh = h * (0.07 + hash(k * 3.3 + r) * 0.025);
        c.fillStyle = ['#5a1a14', '#1f3a2a', '#2a2238', '#6a4a1a'][Math.floor(hash(k * 1.7 + r * 5) * 4)];
        c.fillRect(x, y0 + h * 0.1 - sh, sw, sh);
        c.fillStyle = 'rgba(216,178,90,0.8)';
        c.fillRect(x + 2, y0 + h * 0.1 - sh + 10, sw - 4, 3);
        c.fillRect(x + 2, y0 + h * 0.1 - 14, sw - 4, 3);
        x += sw + 2;
        k++;
      }
      c.fillStyle = '#c9a45c';
      c.fillRect(bx, y0 + h * 0.1, bw, 5);
    }
    PAINT.ink(c, shelf, 4, '#0c0503');
    if (WALL_DEPTH_ON) depthBookcase(c, w, h, side);
  }
  // the tall arched window behind his desk: bright, warm (his backlight)
  const wx = w * 0.56;
  const ww = w * 0.2;
  const wy0 = h * 0.08;
  const wy1 = h * 0.6;
  const win = new Path2D();
  win.moveTo(wx - ww / 2, wy1);
  win.lineTo(wx - ww / 2, wy0 + ww / 2);
  win.arc(wx, wy0 + ww / 2, ww / 2, Math.PI, 0);
  win.lineTo(wx + ww / 2, wy1);
  win.closePath();
  const g = c.createRadialGradient(wx, wy0 + (wy1 - wy0) * 0.55, 10, wx, wy0 + (wy1 - wy0) * 0.5, ww * 0.9);
  g.addColorStop(0, '#fff6dc');
  g.addColorStop(0.6, '#ffd890');
  g.addColorStop(1, '#e8a050');
  c.fillStyle = g;
  c.fill(win);
  // glazing bars
  c.strokeStyle = '#2a140a';
  c.lineWidth = 6;
  c.stroke(win);
  c.beginPath();
  c.moveTo(wx, wy0);
  c.lineTo(wx, wy1);
  for (let k = 1; k < 4; k++) {
    c.moveTo(wx - ww / 2, wy0 + ww / 2 + (k * (wy1 - wy0 - ww / 2)) / 4);
    c.lineTo(wx + ww / 2, wy0 + ww / 2 + (k * (wy1 - wy0 - ww / 2)) / 4);
  }
  c.lineWidth = 4;
  c.stroke();
  // heavy curtains framing it
  for (const s of [-1, 1]) {
    const cur = new Path2D();
    const x0 = wx + s * (ww / 2 + 4);
    cur.moveTo(x0, wy0 - 20);
    cur.bezierCurveTo(x0 + s * 60, h * 0.25, x0 + s * 20, h * 0.45, x0 + s * 70, wy1 + 30);
    cur.lineTo(x0 + s * 120, wy1 + 30);
    cur.bezierCurveTo(x0 + s * 100, h * 0.4, x0 + s * 130, h * 0.2, x0 + s * 110, wy0 - 20);
    cur.closePath();
    PAINT.wash(c, cur, '#6e1414', 0.95);
    PAINT.hatch(c, cur, { angle: 1.45, gap: 7, width: 1.4, colour: '#2a0505', alpha: 0.55 });
  }
  // a gilt-framed painting (a ship), left wall
  const fx = w * 0.33;
  const fy = h * 0.2;
  const fr = new Path2D();
  fr.rect(fx - 90, fy - 60, 180, 130);
  PAINT.wash(c, fr, '#c9a45c', 1);
  const pic = new Path2D();
  pic.rect(fx - 72, fy - 44, 144, 98);
  PAINT.sky(c, w, h, 0);
  c.save();
  c.clip(pic);
  c.fillStyle = '#7c8a8a';
  c.fillRect(fx - 72, fy - 44, 144, 98);
  c.fillStyle = '#2b3a40';
  c.fillRect(fx - 72, fy + 20, 144, 40);
  c.restore();
  PAINT.ink(c, fr, 3, '#3a2408');
  if (WALL_DEPTH_ON) {
    // (round 9: the window is the room's light and the pelmet shades the top; the chandelier's glow there is gone)
    depthLight(c, w, h, win, { x: fx - 90, y: fy - 60, w: 180, h: 130 });
  } else {
    // a chandelier glow at the top
    const cg = c.createRadialGradient(w * 0.5, 0, 0, w * 0.5, 0, h * 0.3);
    cg.addColorStop(0, 'rgba(255,220,150,0.35)');
    cg.addColorStop(1, 'rgba(255,220,150,0)');
    c.fillStyle = cg;
    c.fillRect(0, 0, w, h * 0.4);
  }
  PAINT.vignette(c, w, h, 0.55);
}

// ---------------------------------------------------------------- the palace (procedural maquette)
/** the palace's colours: warm stucco, gilt, copper-green and lapis roofs, a red carpet for the ants */
/** a multiplier on the palace's painted stucco (it sits by the footlights: keep it a lamplit prop, not a glow) */
const PALACE_TONE = '#9a8f80';
const PALACE = { stucco: '#E6CFA8', stuccoShade: '#B89870', trim: '#F4E6C8', gilt: HC.gilt, roofA: '#3E7A6A', roofB: '#3C5A9A', carpet: '#9E1E1E', glass: '#1A2030' };

/** a stucco facade: rusticated courses, a row of arched windows with gilt frames, an arched door */
function facadeTex(w: number, h: number, o: { cols: number; door?: boolean; rows?: number; seed?: number }) {
  const [cv, c] = canvas(w, h);
  c.fillStyle = PALACE.stucco;
  c.fillRect(0, 0, w, h);
  // rustication: horizontal courses on the lower third, fine joints above
  for (let y = 0; y < h; y += h / 14) {
    c.fillStyle = y > h * 0.62 ? 'rgba(120,90,55,0.35)' : 'rgba(120,90,55,0.14)';
    c.fillRect(0, y, w, y > h * 0.62 ? 3 : 1.5);
  }
  // a cornice band at the top, a string course
  c.fillStyle = PALACE.trim;
  c.fillRect(0, 0, w, h * 0.07);
  c.fillRect(0, h * 0.58, w, h * 0.035);
  c.fillStyle = 'rgba(90,60,30,0.45)';
  c.fillRect(0, h * 0.07, w, 2);
  c.fillRect(0, h * 0.615, w, 2);
  const rows = o.rows ?? 2;
  const arch = (cx: number, top: number, ww: number, hh: number, fill: string) => {
    c.beginPath();
    c.moveTo(cx - ww / 2, top + hh);
    c.lineTo(cx - ww / 2, top + ww / 2);
    c.arc(cx, top + ww / 2, ww / 2, Math.PI, 0);
    c.lineTo(cx + ww / 2, top + hh);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  for (let r = 0; r < rows; r++) {
    const top = r === 0 ? h * 0.16 : h * 0.68;
    const hh = r === 0 ? h * 0.36 : h * 0.24;
    for (let k = 0; k < o.cols; k++) {
      const cx = ((k + 0.5) / o.cols) * w;
      if (o.door && r === 1 && k === Math.floor(o.cols / 2)) continue;
      const ww = (w / o.cols) * 0.46;
      arch(cx, top - 4, ww + 10, hh + 8, PALACE.gilt);
      arch(cx, top, ww, hh, PALACE.glass);
      // glazing bars and a warm lamp glow low in the pane
      c.fillStyle = 'rgba(255,190,110,0.35)';
      c.fillRect(cx - ww / 2, top + hh * 0.55, ww, hh * 0.45);
      c.fillStyle = PALACE.gilt;
      c.fillRect(cx - 1.5, top + ww / 2, 3, hh - ww / 2);
      c.fillRect(cx - ww / 2, top + hh * 0.6, ww, 3);
      // a little balustrade under the upper windows
      if (r === 0) {
        c.fillStyle = PALACE.trim;
        c.fillRect(cx - ww / 2 - 6, top + hh + 4, ww + 12, 7);
      }
    }
  }
  if (o.door) {
    const cx = w / 2;
    const ww = (w / o.cols) * 0.62;
    const top = h * 0.66;
    arch(cx, top - 6, ww + 14, h - top + 6, PALACE.gilt);
    arch(cx, top, ww, h - top, '#3A1A10');
    c.fillStyle = PALACE.gilt;
    c.fillRect(cx - 1.5, top + ww / 2, 3, h - top - ww / 2);
  }
  // pilasters between the bays
  c.fillStyle = 'rgba(255,245,220,0.55)';
  for (let k = 0; k <= o.cols; k++) c.fillRect((k / o.cols) * w - 3, h * 0.07, 6, h * 0.51);
  return texture(cv, true);
}

function buildPalace(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const M = (col: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, envMap: env, envMapIntensity: 0.15, ...o });
  const stucco = M(PALACE.stuccoShade, { roughness: 0.75 });
  const trim = M('#c9b89a', { roughness: 0.7 });
  const gilt = M(PALACE.gilt, { metalness: 1, roughness: 0.28, envMapIntensity: 0.9 });
  const roofA = M(PALACE.roofA, { roughness: 0.45, metalness: 0.3 });
  const roofB = M(PALACE.roofB, { roughness: 0.4, metalness: 0.3 });
  const carpet = M(PALACE.carpet, { roughness: 0.95 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.castShadow = true;
    me.receiveShadow = true;
    g.add(me);
    return me;
  };
  // a box whose front face (+z) carries a facade texture, the other faces plain stucco
  const facadeBox = (w: number, h: number, d: number, tex: THREE.Texture, x: number, y: number, z: number, sideTex?: THREE.Texture) => {
    const f = M(PALACE_TONE, { map: tex, roughness: 0.75 });
    const sd = sideTex ? M(PALACE_TONE, { map: sideTex, roughness: 0.75 }) : stucco;
    return add(new THREE.BoxGeometry(w, h, d), [sd, sd, trim, stucco, f, stucco], x, y, z);
  };
  const B = 0.006; // the plinth's height
  // the podium, its steps and a red carpet running out to the ants' path
  add(new THREE.BoxGeometry(0.084, B, 0.058), trim, 0, B / 2, 0);
  add(new THREE.BoxGeometry(0.086, 0.0012, 0.06), gilt, 0, B + 0.0006, 0);
  for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.022, 0.0015, 0.004), trim, 0, 0.00075 + k * 0.0015, 0.031 + 0.004 * (3 - k));
  const rug = add(new THREE.BoxGeometry(0.012, 0.0006, 0.07), carpet, 0, 0.0003, 0.068);
  rug.receiveShadow = true;
  // the main block: two storeys of arched windows and a gilt-framed door
  const mainTex = facadeTex(512, 300, { cols: 5, door: true, seed: 1 });
  const sideTex = facadeTex(320, 300, { cols: 3, seed: 2 });
  facadeBox(0.06, 0.032, 0.036, mainTex, 0, B + 0.016, -0.004, sideTex);
  // cornice, balustrade with urns
  add(new THREE.BoxGeometry(0.064, 0.0025, 0.04), trim, 0, B + 0.0335, -0.004);
  add(new THREE.BoxGeometry(0.062, 0.0012, 0.038), gilt, 0, B + 0.0352, -0.004);
  for (let k = 0; k < 7; k++) {
    const urn = add(new THREE.SphereGeometry(0.0014, 10, 8), gilt, -0.027 + k * 0.009, B + 0.0375, 0.0135);
    urn.scale.y = 1.3;
  }
  // a portico with columns and a pediment over the door
  for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.0011, 0.0011, 0.03, 10), trim, -0.0105 + k * 0.007, B + 0.015, 0.0165);
  add(new THREE.BoxGeometry(0.028, 0.0022, 0.006), trim, 0, B + 0.031, 0.0165);
  const ped = new THREE.Shape();
  ped.moveTo(-0.015, 0);
  ped.lineTo(0.015, 0);
  ped.lineTo(0, 0.008);
  ped.closePath();
  add(new THREE.ExtrudeGeometry(ped, { depth: 0.005, bevelEnabled: false }), trim, 0, B + 0.032, 0.0138);
  add(new THREE.SphereGeometry(0.0013, 10, 8), gilt, 0, B + 0.0412, 0.0165);
  // drum and the great dome, ribbed in gilt, a lantern and finial
  add(new THREE.CylinderGeometry(0.0125, 0.0125, 0.009, 32), trim, 0, B + 0.04, -0.006);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.0008, 0.0008, 0.009, 6), gilt, Math.cos(a) * 0.0128, B + 0.04, -0.006 + Math.sin(a) * 0.0128);
  }
  const dome = add(new THREE.SphereGeometry(0.0135, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), roofB, 0, B + 0.0445, -0.006);
  dome.scale.y = 1.3;
  for (let k = 0; k < 8; k++) {
    const rib = add(new THREE.TorusGeometry(0.0135, 0.0004, 4, 24, Math.PI / 2), gilt, 0, B + 0.0445, -0.006);
    rib.rotation.set(0, (k / 8) * Math.PI * 2, Math.PI / 2);
    rib.scale.set(1.3, 1, 1);
  }
  add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 12), gilt, 0, B + 0.0628, -0.006);
  add(new THREE.ConeGeometry(0.0012, 0.012, 8), gilt, 0, B + 0.0705, -0.006);
  // four corner towers: stucco shafts with window slits, gilt galleries, onion domes in copper-green, spires
  const towerTex = facadeTex(128, 400, { cols: 1, rows: 2, seed: 3 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = sx * 0.033;
      const z = -0.004 + sz * 0.02;
      const shaft = add(new THREE.CylinderGeometry(0.0058, 0.0064, 0.044, 20), M(PALACE_TONE, { map: towerTex, roughness: 0.75 }), x, B + 0.022, z);
      shaft.rotation.y = Math.atan2(x, z + 0.3);
      add(new THREE.CylinderGeometry(0.0074, 0.0074, 0.0016, 20), gilt, x, B + 0.0446, z);
      const onion = add(new THREE.SphereGeometry(0.0064, 24, 16), roofA, x, B + 0.0505, z);
      onion.scale.set(1, 1.35, 1);
      add(new THREE.ConeGeometry(0.0022, 0.006, 16), roofA, x, B + 0.0575, z);
      add(new THREE.ConeGeometry(0.0008, 0.011, 8), gilt, x, B + 0.064, z);
      add(new THREE.SphereGeometry(0.0009, 8, 6), gilt, x, B + 0.0598, z);
    }
  // pennants: one on the dome, two on the front towers
  const flagMat = M(HC.curtain, { side: THREE.DoubleSide, roughness: 0.6 });
  const pole = (x: number, y: number, z: number, name: string) => {
    add(new THREE.CylinderGeometry(0.0003, 0.0003, 0.012, 4), gilt, x, y + 0.006, z);
    const fg = new THREE.PlaneGeometry(0.009, 0.005);
    fg.translate(0.0045, 0, 0);
    const f = add(fg, flagMat, x, y + 0.0095, z);
    f.name = name;
  };
  pole(0, B + 0.0755, -0.006, 'flag');
  pole(-0.033, B + 0.069, 0.016, 'flag2');
  pole(0.033, B + 0.069, 0.016, 'flag3');
  return g;
}

// ---------------------------------------------------------------- the wicker basket
/** the basket's wall (radius, height), bottom to rim: its lathe profile; the letters in it keep BASKET_FIT.margin inside
 *  the wall and BASKET_FIT.floor over the boards (m) */
const BASKET_PROFILE: [number, number][] = [
  [0.012, 0],
  [0.0125, 0.001],
  [0.016, 0.03],
  [0.0168, 0.032],
];
const BASKET_FIT = { margin: 0.0008, floor: 0.0008, letter: [0.007, 0.005] as [number, number] };
function basketR(h: number) {
  const P = BASKET_PROFILE;
  if (h >= P[P.length - 1][1]) return Infinity;
  for (let k = 1; k < P.length; k++) if (h <= P[k][1]) return P[k - 1][0] + ((P[k][0] - P[k - 1][0]) * (h - P[k - 1][1])) / (P[k][1] - P[k - 1][1]);
  return P[0][0];
}
/** a letter's centre (basket-local) moved in from the wall, and up where it can't fit, so all four corners are inside */
function fitInBasket(x: number, y: number, z: number, q: THREE.Quaternion) {
  const [hw, hh] = BASKET_FIT.letter;
  const corners = [[hw, hh], [-hw, hh], [hw, -hh], [-hw, -hh]].map(([a, b]) => new THREE.Vector3(a, b, 0)).map((v) => v.applyQuaternion(q));
  const c = new THREE.Vector3(x, y, z);
  for (let it = 0; it < 24; it++) {
    const low = Math.min(...corners.map((o) => c.y + o.y));
    if (low < BASKET_FIT.floor) c.y += BASKET_FIT.floor - low;
    let excess = 0;
    let dx = 0;
    let dz = 0;
    for (const o of corners) {
      const px = c.x + o.x;
      const pz = c.z + o.z;
      const r = Math.hypot(px, pz);
      const over = r - (basketR(c.y + o.y) - BASKET_FIT.margin);
      if (over > 0) {
        excess = Math.max(excess, over);
        dx += (px / r) * over;
        dz += (pz / r) * over;
      }
    }
    if (excess <= 0) break;
    const dl = Math.hypot(dx, dz);
    // corners out on opposite sides: no room at this height, so it rests higher, where the basket is wider
    if (dl < excess * 0.5) c.y += 0.0015;
    else {
      c.x -= (dx / dl) * excess;
      c.z -= (dz / dl) * excess;
    }
  }
  return c;
}
function buildBasket(env: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const [cv, c] = canvas(512, 256);
  c.fillStyle = '#8a6a3a';
  c.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 16)
    for (let x = 0; x < 512; x += 24) {
      const o = (y / 16) % 2 ? 12 : 0;
      c.fillStyle = `rgba(${hash(x + y) > 0.5 ? '200,160,90' : '90,60,25'},0.6)`;
      c.beginPath();
      c.ellipse(x + o, y + 8, 11, 6, 0, 0, Math.PI * 2);
      c.fill();
    }
  const map = texture(cv, true, true);
  map.repeat.set(3, 1);
  const prof = BASKET_PROFILE.map(([r, h]) => new THREE.Vector2(r, h));
  const basket = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.1 }));
  basket.castShadow = basket.receiveShadow = true;
  g.add(basket);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0166, 0.0012, 6, 32), new THREE.MeshStandardMaterial({ color: 0x6a4a22, roughness: 0.8 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.032;
  g.add(rim);
  return g;
}

// ---------------------------------------------------------------- tiny paper (letters at stage scale; the newspaper)
function letterTex(seed: number) {
  const [cv, c] = canvas(256, 180);
  laidPaper(c, 256, 180, { seed, laid: false });
  c.fillStyle = 'rgba(22,18,14,0.75)';
  for (let k = 0; k < 7; k++) c.fillRect(30, 40 + k * 18, 140 + hash(seed + k) * 60, 5);
  c.fillStyle = HC.stamp;
  c.fillRect(200, 14, 34, 40);
  return texture(cv, true);
}

function newspaperTex() {
  const W = 1024;
  const H = 720;
  const [cv, c] = canvas(W, H);
  laidPaper(c, W, H, { seed: 4, base: '#e6dcc4', laid: false });
  inkText(c, CHORUS.newspaper.masthead, W / 2, 96, { font: font('serif', 600, 82), color: HC.ink, align: 'center', track: 2 });
  c.fillStyle = HC.ink;
  c.fillRect(40, 122, W - 80, 4);
  c.fillRect(40, 132, W - 80, 1.5);
  inkText(c, CHORUS.newspaper.headline, W / 2, 210, { font: font('display', 900, 70), color: HC.ink, align: 'center', track: 3 });
  for (let col = 0; col < 4; col++) {
    const x = 50 + col * ((W - 100) / 4);
    for (let r = 0; r < 22; r++) {
      c.fillStyle = 'rgba(22,18,14,0.55)';
      c.fillRect(x, 260 + r * 19, (W - 100) / 4 - 24 - (r % 5 === 4 ? 60 : 0), 6);
    }
    if (col === 1) hatchRect(c, x, 270, (W - 100) / 4 - 24, 150, -0.6, 5, 0.5);
  }
  return texture(cv, true);
}

// ---------------------------------------------------------------- the study
export class Study {
  readonly group = new THREE.Group();
  man: THREE.Object3D | null = null;
  private manU = { uLaugh: { value: 0 }, uT: { value: 0 }, uHeave: { value: 0 }, uBack: { value: 0 }, uSway: { value: 0 } };
  private ants: ModelInstance[] = [];
  private antRoots: THREE.Object3D[] = [];
  private antRootMotion: (THREE.Object3D | null)[] = [];
  private antCurve: THREE.CatmullRomCurve3;
  private palace: THREE.Group;
  private basket: THREE.Group;
  private basketLetters: THREE.InstancedMesh;
  private rainLetters: THREE.InstancedMesh;
  private letter: THREE.Mesh;
  private paper: THREE.Group;
  private backLight: THREE.PointLight;
  private rimLight: THREE.SpotLight;
  private windowKey: THREE.SpotLight;
  private hatStand = new THREE.Group();

  static async create(cin: Cinema): Promise<Study> {
    const s = new Study(cin);
    await s.load(cin);
    return s;
  }

  private constructor(readonly cin: Cinema) {
    const env = cin.envMap;
    // the desk: a little writing desk with a green leather top and turned legs
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a1a0e, roughness: 0.45, envMap: env, envMapIntensity: 0.25 });
    const leather = new THREE.MeshStandardMaterial({ color: HC.leather, roughness: 0.7, envMap: env, envMapIntensity: 0.1 });
    const desk = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.004, 0.036), wood);
    top.position.y = 0.05;
    const lt = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.0008, 0.028), leather);
    lt.position.y = 0.0524;
    desk.add(top, lt);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0014, 0.048, 8), wood);
        leg.position.set(sx * 0.033, 0.024, sz * 0.014);
        desk.add(leg);
      }
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.002), wood);
    front.position.set(0, 0.042, 0.017);
    desk.add(front);
    desk.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    desk.position.copy(STUDY.desk);
    this.group.add(desk);
    // hat stand
    const brass = new THREE.MeshStandardMaterial({ color: HC.brass, metalness: 1, roughness: 0.35, envMap: env, envMapIntensity: 0.6 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.15, 8), wood);
    pole.position.y = 0.075;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.003, 16), wood);
    foot.position.y = 0.0015;
    this.hatStand.add(pole, foot);
    for (let k = 0; k < 4; k++) {
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.014, 6), brass);
      hook.position.set(Math.cos(k * 1.57) * 0.005, 0.14, Math.sin(k * 1.57) * 0.005);
      hook.rotation.set(Math.sin(k * 1.57) * 0.9, 0, -Math.cos(k * 1.57) * 0.9);
      this.hatStand.add(hook);
    }
    this.hatStand.position.copy(STUDY.hatStand);
    this.group.add(this.hatStand);
    // palace
    this.palace = buildPalace(env);
    this.palace.position.copy(STUDY.palace);
    this.palace.rotation.y = 0.35;
    this.group.add(this.palace);
    // basket + its letters
    this.basket = buildBasket(env);
    this.basket.position.copy(STUDY.basket);
    this.group.add(this.basket);
    const lgeo = new THREE.PlaneGeometry(0.014, 0.01);
    const lmat = new THREE.MeshStandardMaterial({ map: letterTex(3), roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
    this.basketLetters = new THREE.InstancedMesh(lgeo, lmat, 60);
    this.basketLetters.castShadow = true;
    this.basketLetters.frustumCulled = false;
    this.group.add(this.basketLetters);
    this.rainLetters = new THREE.InstancedMesh(lgeo, lmat, 72);
    this.rainLetters.castShadow = true;
    this.rainLetters.frustumCulled = false;
    this.group.add(this.rainLetters);
    // the letter in his hand
    this.letter = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.018), new THREE.MeshStandardMaterial({ map: letterTex(9), roughness: 0.8, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 }));
    this.letter.castShadow = true;
    this.group.add(this.letter);
    // newspaper: two leaves in a shallow V
    this.paper = new THREE.Group();
    const nt = newspaperTex();
    const leafGeo = new THREE.PlaneGeometry(0.04, 0.056);
    for (const s of [-1, 1]) {
      const m = new THREE.MeshStandardMaterial({ map: nt, roughness: 0.85, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.05 });
      const leaf = new THREE.Mesh(leafGeo.clone(), m);
      // each leaf shows its half of the page
      const uv = leaf.geometry.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
      leaf.position.x = s * 0.02;
      leaf.rotation.y = -s * 0.25;
      leaf.castShadow = true;
      this.paper.add(leaf);
    }
    this.group.add(this.paper);
    // the backlight: warm, between him and the painted window
    this.backLight = new THREE.PointLight(new THREE.Color(1, 0.82, 0.55), 0, 0.5, 2);
    this.backLight.position.set(STUDY.man.x + 0.01, 0.15, STUDY.man.z - 0.08);
    this.group.add(this.backLight);
    // the window's light rimming his head and shoulders (a narrow cone, so it doesn't pool on the boards)
    this.rimLight = new THREE.SpotLight(new THREE.Color(1, 0.86, 0.62), 0, 0.6, 0.22, 0.5, 2);
    this.rimLight.position.set(STUDY.man.x + 0.02, 0.24, STUDY.man.z - 0.2);
    this.rimLight.target.position.set(STUDY.man.x, 0.15, STUDY.man.z);
    this.rimLight.castShadow = true;
    this.rimLight.shadow.mapSize.set(1024, 1024);
    this.rimLight.shadow.bias = -0.0005;
    this.group.add(this.rimLight, this.rimLight.target);
    // the window as the key (WINDOW_KEY): a gobo'd spot from behind the painted window
    this.windowKey = new THREE.SpotLight(WINDOW_KEY.color, 0, 0, WINDOW_KEY.angle, 0.15, 2);
    this.windowKey.position.copy(WINDOW_KEY.from);
    this.windowKey.target.position.copy(WINDOW_KEY.aim);
    this.windowKey.castShadow = true;
    this.windowKey.map = windowGobo();
    this.windowKey.shadow.mapSize.set(2048, 2048);
    this.windowKey.shadow.camera.near = WINDOW_KEY.near;
    this.windowKey.shadow.camera.far = 4;
    this.windowKey.shadow.bias = -0.0004;
    this.windowKey.shadow.normalBias = 0.002;
    this.windowKey.shadow.radius = 3;
    this.windowKey.visible = WINDOW_KEY_ON;
    this.group.add(this.windowKey, this.windowKey.target);
    this.antCurve = new THREE.CatmullRomCurve3(STUDY.antPath, false, 'centripetal');
  }

  private async load(cin: Cinema) {
    const [gent, hat, ant] = await Promise.all([tryModel('gentleman'), tryModel('top-hat'), tryModel('ant')]);
    if (gent) {
      const inst = gent.instance();
      const root = inst.root;
      fitHeight(root, STUDY.manH);
      const holder = new THREE.Group();
      holder.add(root);
      holder.position.copy(STUDY.man);
      holder.rotation.y = STUDY.manYaw;
      eachMaterial(root, (m) => {
        const mm = (m as THREE.MeshStandardMaterial).clone();
        mm.envMap = cin.envMap;
        mm.envMapIntensity = 0.04;
        mm.roughness = Math.max(mm.roughness ?? 0.9, 0.85);
        // darken: he reads as a figure against the light, never a face
        mm.color = new THREE.Color(MAN_TONE, MAN_TONE * 0.96, MAN_TONE * 0.92);
        const u = this.manU;
        mm.onBeforeCompile = (sh) => {
          sh.uniforms.uLaugh = u.uLaugh;
          sh.uniforms.uT = u.uT;
          sh.uniforms.uHeave = u.uHeave;
          sh.uniforms.uBack = u.uBack;
          sh.uniforms.uSway = u.uSway;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLaugh, uT, uHeave, uBack, uSway;').replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            {
              // model units: feet at y = 0, crown at y = 1 (fitHeight scales the whole node)
              float up = smoothstep(0.52, 0.82, transformed.y);
              float head = smoothstep(0.8, 0.9, transformed.y);
              // a belly laugh, performed in JS (Study.update, LAUGH): the head and chest thrown back
              // (uBack), the shoulders heaving on each "ha" (uHeave, smooth decaying pulses) and a
              // slow rock (uSway); all 0 when he isn't laughing
              transformed.y += up * 0.12 * uHeave;
              transformed.x -= up * (0.12 * uBack + 0.1 * uHeave) * (transformed.y - 0.52) * 3.0 + head * 0.09 * uBack;
              transformed.z += up * 0.03 * uSway * (transformed.y - 0.52) * 3.0;
            }`,
          );
        };
        mm.needsUpdate = true;
        return mm;
      });
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      });
      this.man = holder;
      this.group.add(holder);
    }
    if (hat) {
      const h = hat.instance().root;
      eachMaterial(h, (m) => {
        const mm = (m as THREE.MeshStandardMaterial).clone();
        mm.envMap = cin.envMap;
        mm.envMapIntensity = 0.1;
        return mm;
      });
      fitHeight(h, 0.02);
      const hh = new THREE.Group();
      hh.add(h);
      hh.position.set(0.005, 0.135, 0);
      hh.rotation.z = 0.25;
      this.hatStand.add(hh);
    }
    if (ant) {
      for (let i = 0; i < STUDY.ants; i++) {
        const inst = ant.instance();
        const r = inst.root;
        eachMaterial(r, (m) => {
          const mm = (m as THREE.MeshStandardMaterial).clone();
          mm.envMap = cin.envMap;
          mm.envMapIntensity = 0.25;
          mm.emissiveIntensity = 0;
          mm.color = new THREE.Color(0.35, 0.22, 0.16);
          mm.roughness = 0.4;
          return mm;
        });
        r.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = true;
        });
        // scale by length (the model is ~1518 units nose to tail along z)
        const holder = new THREE.Group();
        const wrap = new THREE.Group();
        wrap.add(r);
        const b = new THREE.Box3().setFromObject(r, true);
        const len = b.max.z - b.min.z || 1;
        const s = STUDY.antLen / len;
        wrap.scale.setScalar(s);
        wrap.position.y = -b.min.y * s;
        holder.add(wrap);
        this.group.add(holder);
        this.ants.push(inst);
        this.antRoots.push(holder);
        let rmNode: THREE.Object3D | null = null;
        r.traverse((o) => {
          if (!rmNode && o.name === 'ant' && o.children.length && (o as THREE.Bone).isBone !== true) rmNode = o;
        });
        this.antRootMotion.push(rmNode);
      }
    }
  }

  update(p: StudyParams) {
    const t = p.t;
    const back = p.back ?? 1;
    this.backLight.intensity = 0.03 * back;
    this.rimLight.intensity = 0.9 * back * (WINDOW_KEY_ON ? WINDOW_KEY.rim : 1);
    this.windowKey.intensity = WINDOW_KEY.power * back;
    this.manU.uLaugh.value = clamp01(p.laugh ?? 0);
    {
      // the laugh: thrown back as it breaks out, the "ha"s heave his shoulders (smooth pulses, a little
      // irregular, dying away), a slow rock; he relaxes forward a little as it subsides
      const L = clamp01(p.laugh ?? 0);
      const lt = Math.max(0, p.laughT ?? 0);
      const A = LAUGH;
      const back = minJerk(seg(lt, 0, A.throw)) * (1 - A.relax * minJerk(seg(lt, A.throw + 0.3, A.throw + 0.3 + A.fade)));
      const ph = lt * A.rate + 0.18 * Math.sin(lt * 2.3);
      const pulse = 0.5 - 0.5 * Math.cos(2 * Math.PI * ph);
      const amp = minJerk(seg(lt, 0.08, 0.3)) * (A.floor + (1 - A.floor) * Math.exp(-lt / A.decay));
      this.manU.uBack.value = L * back;
      this.manU.uHeave.value = L * pulse * amp;
      this.manU.uSway.value = L * Math.sin(lt * 2.2) * minJerk(seg(lt, 0, 0.5));
    }
    if (this.man) this.man.rotation.y = p.yaw ?? STUDY.manYaw;
    this.manU.uT.value = t;
    // the letter: in his hand (at chest height, in front), then tossed back over his shoulder
    const lv = p.letter ?? 1;
    const toss = p.toss ?? 0;
    const hand = new THREE.Vector3(STUDY.man.x + 0.022, 0.135, STUDY.man.z + 0.01);
    if (lv <= 0.001) this.letter.visible = false;
    else {
      this.letter.visible = true;
      const u = clamp01(toss);
      const end = p.landAt ?? new THREE.Vector3(STUDY.man.x, 0, STUDY.man.z + 0.1);
      const pos = hand.clone().lerp(new THREE.Vector3(end.x, 0.0006, end.z), u);
      // up over his shoulder (toward us: his back is to the audience), high past his hat, then fluttering down
      pos.y += Math.sin(u * Math.PI) * TOSS_ARC;
      pos.x += Math.sin(u * Math.PI) * 0.03;
      pos.z += Math.sin(u * Math.PI) * 0.03;
      this.letter.position.copy(pos);
      this.letter.rotation.set(-0.2 + Math.sin(u * 9) * 0.5 - u * 1.2, Math.sin(u * 6) * 0.6, u * 4.5);
      if (u >= 1) this.letter.rotation.set(-Math.PI / 2, 0, 0.5);
    }
    // ants: a column marching along the path, legs from the clip at their own offsets
    const showAnts = p.ants ?? 1;
    const march = p.march ?? 0;
    const L = this.antCurve.getLength();
    this.antRoots.forEach((r, i) => {
      const inst = this.ants[i];
      const s = march * (L + 0.02 * STUDY.ants) - i * 0.02;
      const u = s / L;
      r.visible = showAnts > 0.001 && u > -0.02;
      if (!r.visible) return;
      const uu = Math.min(Math.max(u, 0), 1);
      const pt = this.antCurve.getPointAt(uu);
      const tan = this.antCurve.getTangentAt(uu);
      r.position.set(pt.x + Math.sin(i * 2.1) * 0.003, 0, pt.z + Math.cos(i * 1.7) * 0.004);
      r.rotation.y = Math.atan2(tan.x, tan.z);
      // arrived ants mill at the gate (slower legs)
      const arrived = u >= 1;
      // the clip is a 76 s reel of actions; ANT_WALK is its walking stretch, looped (arrived ants idle)
      const cl = arrived ? ANT_IDLE[0] + ((t * 0.5 + i * 0.7) % (ANT_IDLE[1] - ANT_IDLE[0])) : ANT_WALK[0] + ((t * ANT_WALK_RATE + i * 0.37) % (ANT_WALK[1] - ANT_WALK[0]));
      inst.pose('Take 001', cl, { loop: false });
      // no root motion: the march is ours
      const rm = this.antRootMotion[i];
      if (rm) rm.position.set(0, 0, 0);
    });
    // palace: a pop-up maquette (rises from the floor, a little overshoot)
    const pal = p.palace ?? 1;
    this.palace.visible = pal > 0.001;
    const ps = pal >= 1 ? 1 : smooth(pal) * (1 + 0.08 * Math.sin(pal * Math.PI));
    this.palace.scale.set(1, Math.max(ps, 0.001), 1);
    for (const [k, nm] of ['flag', 'flag2', 'flag3'].entries()) {
      const f = this.palace.getObjectByName(nm);
      if (f) f.rotation.y = Math.sin(t * 3 + k * 1.7) * 0.4;
    }
    // basket letters: fill from the bottom; overflow spills a few round the basket
    const fill = p.basket ?? 0;
    const n = this.basketLetters.count;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const on = fill > k * 1.1;
      if (!on) {
        m.makeScale(0, 0, 0);
        this.basketLetters.setMatrixAt(i, m);
        continue;
      }
      const inside = i < n * 0.6;
      let x: number;
      let y: number;
      let z: number;
      if (inside) {
        const a = hash(i * 3.1) * Math.PI * 2;
        const r = 0.011 * Math.sqrt(hash(i * 5.3));
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        y = 0.004 + (i / (n * 0.6)) * 0.036;
      } else {
        const a = hash(i * 7.7) * Math.PI * 2;
        const r = 0.02 + hash(i * 1.9) * 0.025;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r * 0.8 + 0.006;
        y = 0.0006 + hash(i) * 0.002;
      }
      e.set(inside ? (hash(i * 2.2) - 0.5) * 2.4 : -Math.PI / 2 + (hash(i * 2.2) - 0.5) * 0.3, hash(i * 4.4) * 6.28, (hash(i * 6.6) - 0.5) * 1.2);
      q.setFromEuler(e);
      if (inside) {
        // keep every corner inside the wicker (sweep 7: corners poked 5 mm out through the wall, 72.9)
        const c = fitInBasket(x, y, z, q);
        x = c.x;
        y = c.y;
        z = c.z;
      }
      m.compose(new THREE.Vector3(STUDY.basket.x + x, y, STUDY.basket.z + z), q, new THREE.Vector3(1, 1, 1));
      this.basketLetters.setMatrixAt(i, m);
    }
    this.basketLetters.instanceMatrix.needsUpdate = true;
    // rain from the flies: letter i drops at rain = i / rainRate, flutters down in rainFall s, lands
    {
      const rt = p.rain ?? -1;
      const toB = clamp01(p.rainToBasket ?? 0);
      const n2 = this.rainLetters.count;
      for (let i = 0; i < n2; i++) {
        const t0 = i / STUDY.rainRate;
        const a = rt - t0;
        if (rt < 0 || a < 0) {
          m.makeScale(0, 0, 0);
          this.rainLetters.setMatrixAt(i, m);
          continue;
        }
        const u = Math.min(1, a / STUDY.rainFall);
        const into = hash(i * 9.7) < toB;
        const land = into
          ? new THREE.Vector3(STUDY.basket.x + (hash(i * 2.1) - 0.5) * 0.018, 0.012 + Math.min(i, 30) * 0.0009, STUDY.basket.z + (hash(i * 3.1) - 0.5) * 0.018)
          : new THREE.Vector3((hash(i * 4.3) - 0.5) * 0.42, 0.0007 + (i % 5) * 0.0002, (hash(i * 6.1) - 0.3) * 0.16);
        const from = new THREE.Vector3(land.x + (hash(i * 5.5) - 0.5) * 0.06, 0.42, land.z - 0.02);
        const pos = from.clone().lerp(land, u * u * (3 - 2 * u) * 0.25 + u * 0.75);
        pos.x += Math.sin(a * 9 + i) * 0.012 * (1 - u);
        e.set(u < 1 ? Math.sin(a * 7 + i) * 1.2 : -Math.PI / 2, hash(i * 7.1) * 6.28 + a * 3 * (1 - u), u < 1 ? Math.cos(a * 6 + i) * 0.9 : 0);
        q.setFromEuler(e);
        m.compose(pos, q, new THREE.Vector3(1, 1, 1));
        this.rainLetters.setMatrixAt(i, m);
      }
      this.rainLetters.instanceMatrix.needsUpdate = true;
    }
    // newspaper: rises from the desk to in front of his face
    const pp = smooth(p.paper ?? 0);
    this.paper.visible = pp > 0.001;
    this.paper.position.set(STUDY.man.x - 0.004, 0.06 + pp * 0.08, STUDY.man.z + 0.034);
    this.paper.rotation.set(-0.15 + (1 - pp) * 1.2, 0, Math.sin(t * 1.3) * 0.02 + (p.rustle ?? 0));
  }

  /** stage-local → the gentleman's head (eye height) */
  headLocal() {
    return new THREE.Vector3(STUDY.man.x, STUDY.manH * 0.9, STUDY.man.z);
  }
  /** the first ant's stage-local position */
  leadAnt() {
    const r = this.antRoots[0];
    return r ? r.position.clone() : STUDY.antPath[0].clone();
  }

  /** where the lead ant stands (stage-local) at a given march (0..1), without posing anything: for cameras
   *  that trail it smoothly (the same path and offsets as update()) */
  leadAntAt(march: number) {
    const L = this.antCurve.getLength();
    const u = Math.min(Math.max((march * (L + 0.02 * STUDY.ants)) / L, 0), 1);
    const pt = this.antCurve.getPointAt(u);
    return new THREE.Vector3(pt.x, 0, pt.z + 0.004);
  }
}
