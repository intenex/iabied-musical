import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import * as G from '../../../heroes/gd-print.ts';
import { GdDial } from '../../../heroes/gd-crucible.ts';
import { GdFigure } from '../../../heroes/gd-figures.ts';
import { minJerk } from '../../../kit/motion.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { GD } from '../palette.ts';
import { D_ALCH } from '../copy.ts';
import { h1 } from './d-art.ts';
import { drawBand } from './alch-lab.ts';
import { burinD, type C2 } from './d-engrave.ts';

/**
 * PLATE XVII · THE KEYNOTE (builder D, alch A3–A7; the right page of the stage spread) and its facing EMBLEM
 * (the left page). The keynote is a pop-up toy theatre standing up off the page, in four paper layers from the
 * reader: a strip of the audience (heads from behind, close to the lens), the proscenium arch inscribed THE
 * KEYNOTE, three of today's AI makers (gd-c's anonymous bosses in azurite gowns at their lecterns) and the
 * backdrop, on which hangs gd-b's HOW SAFE IT LOOKS dial (the AI twin of HOW GOLD IT LOOKS). As each slogan is
 * sung its boss speaks, the dial turns a step toward SO CLOSE, and the slogan, printed on an azurite slip, drops
 * onto its pin on the backdrop. When the leaf turns (to the wishes) the pop-ups fold flat and the loose slips slide
 * off and float down: they fall into the wishing well on the next page (alch-wishes.ts).
 * The EMBLEM (an emblem book's motto, picture and verse) answers the last slogan: THE AI SHALL FIX THE AI — a
 * clockwork automaton drafting the plan of a smaller one, who drafts a smaller one; its drafting arm is a jointed
 * paper part that scribbles on "fix"; the reader's hand writes the verdict beneath.
 *
 *   buildStage(book, right, left) → Stage   stage.update(t)   (times set with stage.schedule(T))
 * Words: copy.ts › D_ALCH.stage, D_ALCH.answer. Layout (page cm; fold-local cm) in STAGE.
 */

export const STAGE = {
  /** the backdrop: where it stands on the page (y), its size; the dial on it (fold-local, from the hinge up) */
  backdrop: { y: 6.4, w: 21.0, h: 18.0 },
  dial: { x: 0, y: 12.0, scale: 0.74 },
  /** the banner over the dial: THE KEYNOTE (fold-local centre height, width) */
  banner: { y: 16.55, w: 9.0, h: 1.25 },
  /** the slips' pins on the backdrop (fold-local, from the hinge up), in the order they're sung; each slip's size and
   *  lines of type */
  slips: [[-7.25, 14.9], [7.25, 14.9], [-7.25, 11.4], [7.25, 11.4]] as C2[],
  slip: { w: 5.6, h: 1.95, lines: 2 },
  /** 9:16: the keynote's frame holds about 15.5 cm of the backdrop across, so the slips are narrower and taller (three
   *  lines) and pinned between the dial's board (r 4.35) and the frame's edges, two each side, whole in the tall frame
   *  (on 16:9's corner pins it cut them: "WILL / T OBEY", ~141; sweep 2026-10-31) */
  slipsP: [[-5.8, 15.35], [5.8, 15.35], [-5.8, 11.55], [5.8, 11.55]] as C2[],
  slipP: { w: 3.0, h: 2.55, lines: 3 },
  /** the proscenium's two side wings (in front: columns and drawn-back curtains; no lintel, so the dial shows) */
  prosc: { y: -6.6, w: 19.4, h: 13.0, openW: 15.6, openH: 13.0 },
  /** the audience strip nearest the lens. Both front folds stop 1.3 cm short of the gutter, where the page curves down
   *  into the spine: glued across that curve (w 21.6) their straight base swung into the left page as the leaf turned
   *  (143.5-143.7, sweep 7) */
  audience: { y: -12.6, w: 19.4, h: 4.3 },
  /** the three bosses (page cm) and their size */
  bosses: [[-5.6, 0.4], [0.0, 1.4], [5.6, 0.4]] as C2[],
  bossH: 8.2,
};

/**
 * THE KEYNOTE'S OWN LIGHT (sweep 8, lens "simplistic": the theatre stood in flat daylight, a card). The house lights go
 * down on "Listen to how they talk" (d-light.ts › HOUSE) and the toy theatre lights itself:
 *   foot   the footlights: one low warm source along the stage's front edge, its point moved along the row each
 *          sub-frame (`spread` cm, as the candle's flame), so the bosses' shadows fall soft and tall on the curtain
 *   pool   a white pool from high in front on whoever is speaking; it crosses to the next speaker over `move` s, from
 *          `lead` s before his line
 *   dial   a narrow lamp on HOW SAFE IT LOOKS, so its reading is always the clearest thing on the stage
 *   flames the footlights' little flames, real light over the printed cups
 * In page cm (x, y up the page, z off the paper). Dimmer or brighter: `intensity`; a harder or softer pool: `penumbra`.
 */
export const STAGE_LIGHT = {
  foot: { at: [0, -5.9, 1.1] as const, aim: [0, 6.4, 6.5] as const, color: 0xffb37a, intensity: 120, angle: 1.3, penumbra: 0.7, decay: 1.7, spread: 3.6 },
  pool: { at: [0, -17, 36] as const, up: 4.2, color: 0xfff0dc, intensity: 1700, angle: 0.15, penumbra: 0.6, decay: 1.7, lead: 0.3, move: 0.6, rest: 0.4 },
  dial: { at: [0, -13, 30] as const, color: 0xfff4e6, intensity: 420, angle: 0.145, penumbra: 0.55, decay: 1.7 },
  flames: { n: 9, x0: -8, step: 2, y: -5.72, w: 0.62, h: 1.05, glow: 5.2 },
};

/**
 * THE BACKDROP'S DRAPERY (sweep 7, pass 11, lens B): a deep azurite stage curtain in folds of uneven width, each lit
 * on its candle side (left) with a spared crest and falling into a deep shadowed flank, so the cream dial and the slips
 * glow out of it. Fourteen even columns of one tone read as corrugated tin at full size (130-140). `folds`: how many;
 * `spread`: how uneven their widths (0 = even); `crest`: where the lit crest sits across a fold (0 left .. 1 right);
 * `lit`/`deep`: the hatch's tone on the crest and in the shadow (0 bare paper .. 1 black); `shadow`: the wash laid on
 * each fold's shadowed flank (colour, alpha) over the azurite ground (`ground` alpha)
 */
export const DRAPE = { folds: 13, spread: 0.55, crest: 0.32, lit: 0.3, deep: 1.0, ground: 0.74, shadow: { color: '#1F3763', alpha: 0.42 } };
/** the drapery's fold edges across the backdrop (cm, left to right), uneven but fixed */
function drapeEdges(w: number): number[] {
  const k = Array.from({ length: DRAPE.folds }, (_, i) => 1 + DRAPE.spread * (h1(i * 3.71 + 0.4) - 0.5) * 2);
  const sum = k.reduce((a, b) => a + b, 0);
  const xs = [-w / 2];
  for (const v of k) xs.push(xs[xs.length - 1] + (v / sum) * w);
  return xs;
}
/** a fold's hatch tone across it (u 0..1): lit to its crest, then turning away into shadow */
function drapeTone(u: number) {
  const c = DRAPE.crest;
  const d = u < c ? (c - u) / c : (u - c) / (1 - c);
  const k = u < c ? 0.55 * Math.pow(d, 1.4) : Math.pow(d, 0.8);
  return DRAPE.lit + (DRAPE.deep - DRAPE.lit) * k;
}

export interface StageTimes {
  /** when the spread lands (pop-ups rise) and when it lifts away (they fold) */
  rise0: number;
  rise1: number;
  fold0: number;
  fold1: number;
  /** each slogan: [start, end] and its key word (the dial turns on it), and the reading after it */
  slogans: { t0: number; t1: number; key: number; to: number; who: number; words: { t0: number; t1: number }[] }[];
  /** the dial's reading before the first slogan */
  start: number;
  fix: number;
  youEnd: number;
  /** when each slip lets go of its pin (the leaf lifting) */
  detach: number;
  /** the theatre's lamps (STAGE_LIGHT): come up over [from, to], off at lampsOff */
  lampsIn: [number, number];
  lampsOff: number;
}

export interface Stage {
  bosses: GdFigure[];
  dial: GdDial;
  backdrop: { group: THREE.Group; hinge: THREE.Group; set(r: number): void };
  prosc: { set(r: number): void };
  audience: { set(r: number): void };
  slips: { pinned: THREE.Group; mesh: THREE.Mesh; free: THREE.Group; freeMesh: THREE.Mesh }[];
  arm: THREE.Group;
  schedule(T: StageTimes): void;
  update(t: number): void;
  /** world point of a boss's mouth / the dial's centre (fixed: for look-at) */
  times: StageTimes | null;
}

const RED = INKC.black;
/** the audience strip's deep glaze (paint, below) */
const AUDIENCE_GLAZE = { color: '#3A2C22', alpha: 0.86 };
/** how far above its pin a slogan's slip appears before it drops on (cm) */
const SLIP_DROP = 1.3;
/** the bosses turn a little toward the candle (gd-c: square to the reader they read grey) */
const BOSS_TURN = -0.32;

// ---------------------------------------------------------------- the printed stage floor (right page)
function printFloor(page: GdPage) {
  const X0 = -10.2, X1 = 10.2, Y0 = -6.4, Y1 = 6.6;
  const PW = 1.13;
  page.draw((c, S) => {
    // the boards: planks running up the page, each its own tone, grain lines wandering along it, dark joints, nails
    for (let i = 0; X0 + i * PW < X1; i++) {
      const x0 = X0 + i * PW, x1 = Math.min(X1, x0 + PW);
      const tone = 0.22 + 0.3 * h1(i * 3.7);
      const pl: C2[] = G.rectPts(x0 + 0.03, Y0, x1 - 0.03, Y1);
      G.hatch(c, S, G.pathCm(S, pl), { box: G.bboxOf(pl), gap: 0.06, angle: Math.PI / 2, tone: (x, y) => tone + 0.12 * Math.sin(y * 1.3 + i * 2.1) + 0.15 * clamp01((x - x0) / PW - 0.6), cross: 2, third: 2 });
      for (let g = 0; g < 3; g++) {
        const gx = x0 + PW * (0.25 + 0.25 * g);
        burinD(c, S, Array.from({ length: 30 }, (_, k) => [gx + 0.08 * Math.sin(k * 0.6 + g + i), Y0 + (k / 29) * (Y1 - Y0)] as C2), 0.022, { taper: 0.05 });
      }
      burinD(c, S, [[x1, Y0], [x1, Y1]], 0.07, { taper: 0.02 });
      // a butt joint somewhere along it, with its nails
      const jy = Y0 + (Y1 - Y0) * (0.2 + 0.6 * h1(i * 5.3));
      burinD(c, S, [[x0, jy], [x1, jy]], 0.05, { taper: 0.05 });
      for (const ny of [jy - 0.18, jy + 0.18]) for (const nx of [x0 + 0.3, x1 - 0.3]) G.outline(c, S, G.ellipsePts(nx, ny, 0.05, 0.05, 8), 0.025);
    }
    // the stage's front edge: a moulded band with a running scroll
    const band: C2[] = G.rectPts(X0, Y0 - 0.85, X1, Y0);
    G.hatch(c, S, G.pathCm(S, band), { box: G.bboxOf(band), gap: 0.05, angle: 0, tone: () => 0.75, cross: 0.6 });
    for (let k = 0; k < 18; k++) {
      const cx = X0 + 0.6 + k * 1.13;
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      const sp: C2[] = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 23) * Math.PI * 2.2;
        const r = 0.3 * (1 - i / 30);
        return [cx + Math.cos(a) * r, Y0 - 0.42 + Math.sin(a) * r] as C2;
      });
      burinD(c, S, sp, 0.09, { taper: 0.1, ink: '#000' });
      c.restore();
    }
    G.outline(c, S, band, 0.05);
    // the footlights: candle cups along the edge, each with a small flame
    for (let i = 0; i < 9; i++) {
      const x = -8 + i * 2;
      const cup = G.ellipsePts(x, -5.7, 0.36, 0.2, 18);
      G.hatch(c, S, G.pathCm(S, cup), { box: G.bboxOf(cup), gap: 0.04, angle: 0, tone: () => 0.7, cross: 2 });
      G.outline(c, S, cup, 0.035);
      burinD(c, S, [[x, -5.62], [x, -5.15]], 0.09, { taper: 0.05 });
      const flame: C2[] = [[x - 0.12, -5.12], [x, -4.62], [x + 0.12, -5.12], [x, -5.2]];
      G.outline(c, S, flame, 0.03);
    }
  });
  page.text(D_ALCH.stage.plate + ' ' + D_ALCH.stage.caption, { x: -9, y: -13.9, w: 18, h: 0.8 }, { italic: true, size: 0.4, lines: 1, id: 'gold/alch/stage-caption' });
  page.text(D_ALCH.stage.head, { x: -6, y: 15.1, w: 12, h: 0.7 }, { italic: true, size: 0.36, lines: 1, id: 'gold/alch/stage-head' });
  page.paint((c, S) => {
    G.washPath(c, S, G.rectPts(X0, Y0, X1, Y1), '#A8784A', { alpha: 0.66, stray: 0.15, seed: 31 });
    G.washPath(c, S, G.rectPts(X0, Y0 - 0.85, X1, Y0), GD.verdigris, { alpha: 0.66, stray: 0.08, seed: 32 });
    for (let i = 0; i < 9; i++) G.washPath(c, S, G.ellipsePts(-8 + i * 2, -4.9, 0.18, 0.28, 10), GD.ochre, { alpha: 0.7, stray: 0.04, seed: 33 + i });
  });
}

// ---------------------------------------------------------------- the backdrop (a standing fold)
/** the slips' pins and size for the aspect being built (buildStage: 16:9 STAGE.slips/slip, 9:16 slipsP/slipP) */
let slipPins: C2[] = STAGE.slips;
let slipSize: { w: number; h: number; lines: number } = STAGE.slip;

function backdropDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = STAGE.backdrop;
  const top = h / 2, bot = -h / 2;
  // the back wall: a deep, dark drapery (a curtain in heavy folds) so the dial and slips stand out of it
  const wall: C2[] = [[-w / 2, bot], [w / 2, bot], [w / 2, top - 1.6], ...Array.from({ length: 25 }, (_, i) => [w / 2 - (i / 24) * w, top - 1.6 + Math.sin((i / 24) * Math.PI) * 1.4] as C2)];
  const xs = drapeEdges(w);
  for (let f = 0; f < DRAPE.folds; f++) {
    // each fold: a column lit to its crest on the candle's side, then turning away into a deep shadow (DRAPE)
    const x0 = xs[f], x1 = xs[f + 1];
    const col: C2[] = [[x0, bot], [x1, bot], [x1, top], [x0, top]];
    c.save();
    c.clip(G.pathCm(S, wall));
    G.hatch(c, S, G.pathCm(S, col), {
      box: G.bboxOf(col),
      gap: 0.06,
      angle: Math.PI / 2,
      tone: (x) => drapeTone((x - x0) / (x1 - x0)),
      cross: 0.66,
      third: 0.88,
    });
    c.restore();
  }
  // swags of drapery along the top, tasselled
  for (let k = 0; k < 4; k++) {
    const x0 = -w / 2 + (k / 4) * w, x1 = x0 + w / 4;
    const swag: C2[] = [...Array.from({ length: 21 }, (_, i) => {
      const u = i / 20;
      return [x0 + (x1 - x0) * u, top - 0.2 - Math.sin(u * Math.PI) * 2.4] as C2;
    }), ...Array.from({ length: 21 }, (_, i) => {
      const u = 1 - i / 20;
      return [x0 + (x1 - x0) * u, top - 0.2 - Math.sin(u * Math.PI) * 1.2] as C2;
    })];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, swag));
    c.restore();
    G.hatch(c, S, G.pathCm(S, swag), { box: G.bboxOf(swag), gap: 0.06, kind: 'bend', bend: -1.0, angle: 0, tone: (x, y) => 0.35 + 0.4 * ((top - y) / 2.4), cross: 0.65 });
    G.outline(c, S, swag, 0.05);
    // a tassel at each join
    burinD(c, S, [[x1, top - 0.3], [x1, top - 2.2]], 0.08, { taper: 0.1 });
    G.outline(c, S, G.ellipsePts(x1, top - 2.5, 0.22, 0.38, 16), 0.04);
  }
  // the banner over the dial: THE KEYNOTE (today's word in the book's capitals, on a ribbon)
  const BN = STAGE.banner;
  const by = BN.y - h / 2 + BN.h / 2;
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fillRect(S.x(-BN.w / 2 - 0.4), S.y(by + 0.1), S.s(BN.w + 0.8), S.s(BN.h + 0.6));
  c.restore();
  drawBand(c, S, -BN.w / 2, by, BN.w, BN.h);
  G.setType(c, S, D_ALCH.stage.keynote, { x: -BN.w / 2 + 0.7, y: by - 0.1, w: BN.w - 1.4, h: BN.h - 0.2 }, { caps: true, size: 0.62, weight: 720, lines: 1, id: 'gold/alch/stage-keynote' });
  // a framed board behind the dial (spared light so the dial reads), with a small inscription above it
  const D = STAGE.dial;
  const r = 5.2 * D.scale + 0.5;
  const board = G.ellipsePts(D.x, D.y - h / 2, r, r, 72);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, board));
  c.restore();
  G.hatch(c, S, G.pathCm(S, board), { box: G.bboxOf(board), gap: 0.05, kind: 'rings', center: [D.x, D.y - h / 2], tone: () => 0.18, cross: 2, third: 2 });
  G.outline(c, S, board, 0.08);
  G.outline(c, S, G.ellipsePts(D.x, D.y - h / 2, r + 0.25, r + 0.25, 72), 0.03);
  // the slips' pins: brass heads printed? (no: real pins, see below); small spared roundels where they hang
  for (const [x, y] of slipPins) {
    const p = G.ellipsePts(x, y - h / 2 + 0.05, 0.28, 0.28, 16);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, p));
    c.restore();
    G.outline(c, S, p, 0.03);
  }
}

// ---------------------------------------------------------------- the proscenium (a standing fold, its middle cut out)
function proscPath(S: Scale) {
  const P = STAGE.prosc;
  const path = new Path2D();
  // two wings, each a column (with its capital) and a drawn-back curtain; the middle is open to the top
  const ow = P.openW / 2, b = -P.h / 2;
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -P.w / 2 : ow - 2.45, x1 = sx < 0 ? -ow + 2.45 : P.w / 2;
    path.addPath(G.pathCm(S, [[x0, b], [x1, b], [x1, b + P.h - 0.2], [x0, b + P.h - 0.2]]));
  }
  const open: C2[] = G.rectPts(-ow, b, ow, b + P.h);
  return { path, open };
}
function proscDraw(c: CanvasRenderingContext2D, S: Scale) {
  const P = STAGE.prosc;
  const b = -P.h / 2, t = P.h / 2 - 0.2;
  const blk = (pts: C2[]) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
  };
  for (const sx of [-1, 1]) {
    // the pier: a dark field (deep cross-hatching), a fluted Ionic column standing in front of it
    const px0 = sx < 0 ? -P.w / 2 : P.openW / 2, px1 = sx < 0 ? -P.openW / 2 : P.w / 2;
    const pier: C2[] = G.rectPts(px0, b, px1, t);
    G.hatch(c, S, G.pathCm(S, pier), { box: G.bboxOf(pier), gap: 0.06, angle: 0.0, tone: (_x, y) => 0.78 + 0.15 * (y - b) / P.h, cross: 0.6, third: 0.85 });
    const cx = (px0 + px1) / 2, cr = 0.95;
    const shaft: C2[] = G.rectPts(cx - cr, b + 0.9, cx + cr, t - 1.6);
    blk(shaft);
    // flutes: each a narrow channel, lit on its left lip, shadowed on its right; the whole shaft darkens round to the right
    const fl = 8;
    for (let k = 0; k < fl; k++) {
      const u0 = k / fl, u1 = (k + 1) / fl;
      const x0 = cx - cr + 2 * cr * u0, x1 = cx - cr + 2 * cr * u1;
      const roundK = 0.5 - 0.5 * Math.cos(((u0 + u1) / 2) * Math.PI);
      const flute: C2[] = G.rectPts(x0 + 0.03, b + 1.0, x1 - 0.03, t - 1.7);
      G.hatch(c, S, G.pathCm(S, flute), { box: G.bboxOf(flute), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.12 + 0.75 * roundK + 0.25 * clamp01((x - x0) / (x1 - x0) - 0.4), cross: 0.75 });
      burinD(c, S, [[x1, b + 1.0], [x1, t - 1.7]], 0.035, { taper: 0.03 });
    }
    G.outline(c, S, shaft, 0.06);
    // the base: a plinth and two tori
    const plinth: C2[] = G.rectPts(cx - cr - 0.35, b, cx + cr + 0.35, b + 0.55);
    blk(plinth);
    G.hatch(c, S, G.pathCm(S, plinth), { box: G.bboxOf(plinth), gap: 0.05, angle: 0, tone: (x) => 0.3 + 0.5 * clamp01((x - cx + cr) / (2 * cr)), cross: 0.7 });
    G.outline(c, S, plinth, 0.05);
    for (const [y, rr] of [[b + 0.7, 0.2], [b + 0.95, 0.12]] as [number, number][]) {
      const torus: C2[] = G.rectPts(cx - cr - 0.18, y - rr, cx + cr + 0.18, y + rr);
      blk(torus);
      G.hatch(c, S, G.pathCm(S, torus), { box: G.bboxOf(torus), gap: 0.045, angle: 0, kind: 'bend', bend: 0.0, tone: (_x, yy) => 0.2 + 0.6 * clamp01((y + rr - yy) / (2 * rr)), cross: 2 });
      G.outline(c, S, torus, 0.04);
    }
    // the Ionic capital: an echinus band and two volutes
    const cap: C2[] = G.rectPts(cx - cr - 0.5, t - 1.6, cx + cr + 0.5, t - 1.05);
    blk(cap);
    G.hatch(c, S, G.pathCm(S, cap), { box: G.bboxOf(cap), gap: 0.045, angle: 0, tone: () => 0.35, cross: 2 });
    G.outline(c, S, cap, 0.05);
    for (const vx of [-1, 1]) {
      const vc: C2 = [cx + vx * (cr + 0.35), t - 1.75];
      const sp: C2[] = Array.from({ length: 40 }, (_, i) => {
        const a = (i / 39) * Math.PI * 3.2 * vx;
        const r = 0.42 * (1 - i / 46);
        return [vc[0] + Math.cos(a) * r, vc[1] + Math.sin(a) * r] as C2;
      });
      blk(G.ellipsePts(vc[0], vc[1], 0.44, 0.44, 20));
      burinD(c, S, sp, 0.06, { taper: 0.1 });
    }
    // an urn on top of the pier
    const urn: C2[] = G.smooth([[cx - 0.55, t - 1.0], [cx + 0.55, t - 1.0], [cx + 0.75, t - 0.45], [cx + 0.35, t], [cx - 0.35, t], [cx - 0.75, t - 0.45]], true, 6) as C2[];
    blk(urn);
    G.hatch(c, S, G.pathCm(S, urn), { box: G.bboxOf(urn), gap: 0.045, kind: 'bend', bend: -0.12, angle: 0, tone: (x) => 0.2 + 0.6 * clamp01((x - cx + 0.6) / 1.2), cross: 0.7 });
    G.outline(c, S, urn, 0.05);
    G.outline(c, S, pier, 0.07);
    // the curtain, drawn back from the opening and tied: heavy folds (crests lit, troughs deep), a cord and tassel
    const ox = sx * (P.openW / 2);
    const tie = b + 4.6;
    const edge = (y: number) => {
      // the curtain's inner edge sweeps out to the opening and back in to the tie
      const u = (y - b) / P.h;
      if (y > tie) return ox - sx * (0.15 + 2.1 * Math.pow((y - tie) / (t - tie), 0.8));
      return ox - sx * (0.15 + 1.2 * Math.pow((tie - y) / (tie - b), 1.4)) + 0 * u;
    };
    const cur: C2[] = [[ox, t], ...Array.from({ length: 41 }, (_, i) => {
      const y = t - (i / 40) * (t - b);
      return [edge(y), y] as C2;
    }), [ox, b]];
    blk(cur);
    const folds = 6;
    for (let f = 0; f < folds; f++) {
      const gx = (y: number) => ox + (edge(y) - ox) * ((f + 0.5) / folds);
      const guide: C2[] = Array.from({ length: 30 }, (_, i) => {
        const y = b + (i / 29) * (t - b);
        return [gx(y), y] as C2;
      });
      c.save();
      const strip = new Path2D();
      const left: C2[] = Array.from({ length: 30 }, (_, i) => {
        const y = b + (i / 29) * (t - b);
        return [ox + (edge(y) - ox) * (f / folds), y] as C2;
      });
      const right: C2[] = Array.from({ length: 30 }, (_, i) => {
        const y = t - (i / 29) * (t - b);
        return [ox + (edge(y) - ox) * ((f + 1) / folds), y] as C2;
      });
      strip.addPath(G.pathCm(S, [...left, ...right]));
      c.clip(strip);
      G.hatch(c, S, G.pathCm(S, cur), { box: G.bboxOf(cur), gap: 0.055, kind: 'flow', guide, tone: (x, y) => {
        const fx = (x - ox) / (edge(y) - ox || 1) * folds - f;
        return 0.18 + 0.78 * Math.pow(Math.sin(clamp01(fx) * Math.PI), 0.5) * (f % 2 ? 0.85 : 1) * 0 + 0.85 * Math.abs(fx - 0.5) * 1.6;
      }, cross: 0.62, third: 0.85 });
      c.restore();
    }
    G.outline(c, S, cur, 0.06);
    // the tie-back cord and its tassel
    const cord: C2[] = [[ox - sx * 0.1, tie + 0.2], [edge(tie) - sx * 0.2, tie - 0.1]];
    burinD(c, S, cord, 0.12, { taper: 0.05 });
    const tass: C2[] = [[edge(tie) - sx * 0.25, tie - 0.15], [edge(tie) - sx * 0.05, tie - 1.2], [edge(tie) - sx * 0.6, tie - 1.2]];
    blk(tass);
    G.hatch(c, S, G.pathCm(S, tass), { box: G.bboxOf(tass), gap: 0.035, angle: Math.PI / 2, tone: () => 0.6, cross: 2 });
    G.outline(c, S, tass, 0.035);
  }
}
/** the wings' hand-colour: vermilion velvet, verdigris piers, a stone column, gilt tassels */
function proscPaint(c: CanvasRenderingContext2D, S: Scale) {
  const P = STAGE.prosc;
  const b = -P.h / 2, t = P.h / 2;
  for (const sx of [-1, 1]) {
    const px0 = sx < 0 ? -P.w / 2 : P.openW / 2, px1 = sx < 0 ? -P.openW / 2 : P.w / 2;
    G.washPath(c, S, G.rectPts(px0, b, px1, t), GD.verdigris, { alpha: 0.7, stray: 0.08, seed: 63 + sx });
    const cx = (px0 + px1) / 2;
    G.washPath(c, S, G.rectPts(cx - 1.0, b + 0.9, cx + 1.0, t - 1.6), GD.ochre, { alpha: 0.6, stray: 0.06, seed: 65 + sx });
    const ox = sx * (P.openW / 2);
    G.washPath(c, S, G.rectPts(Math.min(ox, ox - sx * 2.4), b, Math.max(ox, ox - sx * 2.4), t), GD.vermilion, { alpha: 0.78, stray: 0.1, seed: 67 + sx });
  }
}

// ---------------------------------------------------------------- the audience: heads and shoulders from behind
function audienceDraw(c: CanvasRenderingContext2D, S: Scale, cut = false) {
  const A = STAGE.audience;
  const b = -A.h / 2;
  const heads = 13;
  for (let i = 0; i < heads; i++) {
    const x = -A.w / 2 + 0.9 + (i / (heads - 1)) * (A.w - 1.8) + (h1(i * 3.3) - 0.5) * 0.4;
    const hy = b + 2.15 + (h1(i * 5.1) - 0.5) * 0.5;
    const hr = 0.62 + 0.12 * h1(i * 7.7);
    const shoulders: C2[] = G.smooth([[x - 1.35, b], [x - 1.2, hy - 1.1], [x - 0.5, hy - 0.75], [x + 0.5, hy - 0.75], [x + 1.2, hy - 1.1], [x + 1.35, b]], false, 8) as C2[];
    const head = G.ellipsePts(x, hy, hr * 0.85, hr, 32);
    const kind = Math.floor(h1(i * 11.1) * 4);
    // hats: a brimmed hat, a coif, a cap, bare
    const hat: C2[] = kind === 0 ? [...G.ellipsePts(x, hy + hr * 0.55, hr * 1.55, hr * 0.32, 24)] : kind === 1 ? G.ellipsePts(x, hy + 0.1, hr * 1.0, hr * 1.12, 24) : kind === 2 ? G.ellipsePts(x, hy + hr * 0.5, hr * 0.95, hr * 0.6, 24) : [];
    if (cut) {
      c.fill(G.pathCm(S, [...shoulders, [x + 1.35, b - 0.1], [x - 1.35, b - 0.1]]));
      c.fill(G.pathCm(S, head));
      if (hat.length) c.fill(G.pathCm(S, hat));
      if (kind === 0) c.fill(G.pathCm(S, G.ellipsePts(x, hy + hr * 0.9, hr * 0.85, hr * 0.55, 20)));
      continue;
    }
    const body: C2[] = [...shoulders, [x + 1.35, b], [x - 1.35, b]];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, body));
    c.restore();
    G.hatch(c, S, G.pathCm(S, body), { box: G.bboxOf(body), gap: 0.055, angle: 1.1 + 0.3 * h1(i), tone: (xx) => 0.72 + 0.22 * h1(i * 2.3) + 0.1 * clamp01((xx - x) / 1.3), cross: 0.55, third: 0.75 });
    G.outline(c, S, shoulders, 0.05, { closed: false });
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, head));
    c.restore();
    // hair: lines flowing down the back of the head
    G.hatch(c, S, G.pathCm(S, head), { box: G.bboxOf(head), gap: 0.045, kind: 'bend', bend: 0.25, angle: Math.PI / 2, tone: (xx) => 0.62 + 0.33 * clamp01((xx - x + hr * 0.3) / hr), cross: 0.7 });
    G.outline(c, S, head, 0.045);
    if (hat.length) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(G.pathCm(S, hat));
      if (kind === 0) c.fill(G.pathCm(S, G.ellipsePts(x, hy + hr * 0.9, hr * 0.85, hr * 0.55, 20)));
      c.restore();
      G.hatch(c, S, G.pathCm(S, hat), { box: G.bboxOf(hat), gap: 0.045, angle: 0.2, tone: () => (kind === 1 ? 0.3 : 0.88), cross: 0.55 });
      G.outline(c, S, hat, 0.04);
      if (kind === 0) {
        const crown = G.ellipsePts(x, hy + hr * 0.9, hr * 0.85, hr * 0.55, 20);
        G.hatch(c, S, G.pathCm(S, crown), { box: G.bboxOf(crown), gap: 0.05, angle: 1.4, tone: () => 0.85, cross: 0.6 });
        G.outline(c, S, crown, 0.04);
      }
    }
  }
}

// ---------------------------------------------------------------- the slogans' slips
/** a banderole: its ends notched (the notch's depth: 16:9's 2-line slip, 0.42 of the height × 0.7; never deeper than
 *  0.82 × 0.7, so a tall 9:16 slip keeps its width for the type) */
const slipNotch = (h: number) => Math.min(h * 0.42, 0.82) * 0.7;
function slipShape(w: number, h: number): C2[] {
  const n = slipNotch(h);
  return [[-w / 2, h / 2], [w / 2, h / 2], [w / 2 - n, 0], [w / 2, -h / 2], [-w / 2, -h / 2], [-w / 2 + n, 0]];
}
function slipDraw(text: string, k: number, SL: { w: number; h: number; lines: number }) {
  const { w, h } = SL;
  // the type clear of the notches (16:9: 0.75 cm each side)
  const side = slipNotch(h) + 0.18;
  return (c: CanvasRenderingContext2D, S: Scale) => {
    const sh = slipShape(w, h);
    G.outline(c, S, sh, 0.05);
    G.outline(c, S, sh.map(([x, y]) => [x * 0.94, y * 0.82] as C2), 0.015);
    // a pin hole at the top centre
    G.outline(c, S, G.ellipsePts(0, h / 2 - 0.22, 0.07, 0.07, 10), 0.02);
    G.setType(c, S, text, { x: -w / 2 + side, y: h / 2 - 0.35, w: w - 2 * side, h: h - 0.6 }, { caps: true, size: 0.4, weight: 680, lines: SL.lines, lineHeight: 1.12, tracking: 0.06, id: `gold/alch/slip-${k}` });
  };
}

// ---------------------------------------------------------------- the emblem page (left)
/** the emblem's layout (page cm): the oval picture, the big automaton's seat and size, its shoulder pin, the easel's sheet */
export const EMB = {
  oval: { cx: 0, cy: 3.0, rx: 8.7, ry: 8.7 },
  floor: -3.6,
  big: { x: -4.7, y: -1.0, h: 8.6 },
  sheet: { x0: 0.5, y0: -2.4, x1: 7.6, y1: 7.6 },
  /** the drafting arm: pin (page cm) and its joints in arm-local cm (pin at 0, 0) */
  arm: { elbow: [2.0, -1.05] as C2, hand: [4.0, -0.25] as C2, nib: [4.85, -0.42] as C2 },
};

function blkFill(c: CanvasRenderingContext2D, S: Scale, pts: C2[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, pts));
  c.restore();
}

function drawEmblem(page: GdPage) {
  const A = D_ALCH.answer;
  page.text(A.emblem, { x: -6, y: 15.0, w: 12, h: 0.8 }, { caps: true, size: 0.36, lines: 1, id: 'gold/alch/emblem-head' });
  page.text(A.motto, { x: -9.2, y: 13.9, w: 18.4, h: 1.7 }, { caps: true, size: 0.78, weight: 700, lines: 1, id: 'gold/alch/emblem-motto' });
  const O = EMB.oval;
  page.draw((c, S) => {
    const oval = G.ellipsePts(O.cx, O.cy, O.rx, O.ry, 140);
    const clip = G.pathCm(S, oval);
    c.save();
    c.clip(clip);
    // the workshop wall: close horizontal hatching, crossed toward the oval's rim (a vignette as engravers cut it)
    G.hatch(c, S, clip, { box: G.bboxOf(oval), gap: 0.07, angle: 0, tone: (x, y) => 0.55 + 0.4 * clamp01(Math.hypot((x - O.cx) / O.rx, (y - O.cy) / O.ry) - 0.5) * 2, cross: 0.6, third: 0.82 });
    // a high window throwing its light on the easel
    const win: C2[] = G.rectPts(2.6, 8.2, 5.6, 10.9);
    blkFill(c, S, win);
    G.outline(c, S, win, 0.06);
    burinD(c, S, [[4.1, 8.2], [4.1, 10.9]], 0.05, { taper: 0.02 });
    burinD(c, S, [[2.6, 9.55], [5.6, 9.55]], 0.05, { taper: 0.02 });
    // the floor: boards in perspective toward the eye
    const fl: C2[] = [[-9, EMB.floor], [9, EMB.floor], [9, -9], [-9, -9]];
    blkFill(c, S, fl);
    G.hatch(c, S, G.pathCm(S, fl), { box: G.bboxOf(fl), gap: 0.065, angle: 0, tone: (_x, y) => 0.45 + 0.35 * clamp01((EMB.floor - y) / 4), cross: 0.7, third: 2 });
    for (let i = -9; i <= 9; i++) burinD(c, S, [[i * 0.7, EMB.floor], [i * 1.6, -8.4]], 0.035, { taper: 0.05 });
    // the easel: two legs, a cross-bar, the sheet pinned to it (bright paper: the plan)
    const SH = EMB.sheet;
    for (const lx of [SH.x0 + 0.6, SH.x1 - 0.6]) {
      const leg: C2[] = [[lx - 0.18, EMB.floor - 0.6], [lx + 0.18, EMB.floor - 0.6], [lx + 0.12, SH.y1 + 0.9], [lx - 0.12, SH.y1 + 0.9]];
      blkFill(c, S, leg);
      G.hatch(c, S, G.pathCm(S, leg), { box: G.bboxOf(leg), gap: 0.045, angle: Math.PI / 2, tone: (x) => 0.35 + 0.5 * clamp01((x - lx + 0.18) / 0.36), cross: 2 });
      G.outline(c, S, leg, 0.04);
    }
    const sheet: C2[] = G.rectPts(SH.x0, SH.y0, SH.x1, SH.y1);
    blkFill(c, S, sheet);
    // the sheet's own shadow side (a hair of tone at the right edge) and its curl at the foot
    G.hatch(c, S, G.pathCm(S, G.rectPts(SH.x1 - 0.5, SH.y0, SH.x1, SH.y1)), { box: { x0: SH.x1 - 0.5, y0: SH.y0, x1: SH.x1, y1: SH.y1 }, gap: 0.05, angle: Math.PI / 2, tone: (x) => clamp01((x - SH.x1 + 0.5) / 0.5) * 0.4, cross: 2 });
    G.outline(c, S, sheet, 0.06);
    for (const [tx, ty] of [[SH.x0 + 0.25, SH.y1 - 0.25], [SH.x1 - 0.25, SH.y1 - 0.25]] as C2[]) G.outline(c, S, G.ellipsePts(tx, ty, 0.1, 0.1, 10), 0.04);
    // on the sheet, in a draughtsman's plain line: a smaller automaton at its own easel, drafting a smaller one, who drafts…
    automaton(c, S, 2.15, -0.9, 4.6, 'plan', 1);
    const s2: C2[] = G.rectPts(4.05, -0.6, 7.1, 4.4);
    G.outline(c, S, s2, 0.03);
    automaton(c, S, 4.65, 0.6, 2.0, 'plan', 2);
    const s3: C2[] = G.rectPts(5.55, 0.75, 6.85, 2.8);
    G.outline(c, S, s3, 0.02);
    automaton(c, S, 5.85, 1.35, 0.8, 'plan', 3);
    G.outline(c, S, G.rectPts(6.25, 1.45, 6.75, 2.25), 0.012);
    // the big automaton, seated on its stool (its drafting arm is the movable part)
    automaton(c, S, EMB.big.x, EMB.big.y, EMB.big.h, 'solid', 0);
    c.restore();
    G.outline(c, S, oval, 0.1);
    G.outline(c, S, G.ellipsePts(O.cx, O.cy, O.rx + 0.3, O.ry + 0.3, 140), 0.03);
  });
  page.paint((c, S) => {
    const B = EMB.big;
    const k = B.h / 5.4;
    G.washPath(c, S, G.ellipsePts(B.x, B.y + 1.6 * k, 1.35 * k, 1.5 * k, 30), GD.azurite, { alpha: 0.7, stray: 0.12, seed: 51 });
    G.washPath(c, S, G.ellipsePts(B.x, B.y + 3.85 * k, 0.85 * k, 0.8 * k, 24), GD.azurite, { alpha: 0.66, stray: 0.1, seed: 52 });
    G.washPath(c, S, G.rectPts(EMB.sheet.x0, EMB.sheet.y0, EMB.sheet.x1, EMB.sheet.y1), '#F2E6C4', { alpha: 0.5, stray: 0.1, seed: 53 });
    G.washPath(c, S, G.ellipsePts(EMB.oval.cx, EMB.oval.cy, EMB.oval.rx, EMB.oval.ry, 60), '#C9A46A', { alpha: 0.55, stray: 0.15, seed: 54 });
  });
}

/**
 * A clockwork automaton seated at (x, y) (its seat), h cm tall. 'solid' = engraved in tone (the big one);
 * 'plan' = a draughtsman's plain outline (the ones drawn on the sheets). Its chest plate reads AI.
 */
function automaton(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, h: number, style: 'solid' | 'plan', depth: number) {
  const k = h / 5.4;
  const P = (px: number, py: number): C2 => [x + px * k, y + py * k];
  const solid = style === 'solid';
  const lw = Math.max(0.014, (solid ? 0.075 : 0.042) * Math.min(1, k * 1.2));
  const shape = (pts: C2[], tone: (px: number, py: number) => number, o: Partial<G.HatchOpts> = {}) => {
    blkFill(c, S, pts);
    if (solid) G.hatch(c, S, G.pathCm(S, pts), { box: G.bboxOf(pts), gap: 0.052, angle: 0, tone: (px, py) => Math.min(1, tone(px, py) * 1.15 + 0.08), cross: 0.55, third: 0.8, ...o });
    G.outline(c, S, pts, lw);
  };
  // the stool (solid) or a chair's outline (plan)
  const stool: C2[] = [P(-1.2, -0.25), P(1.4, -0.25), P(1.4, 0.15), P(-1.2, 0.15)];
  shape(stool, (px) => 0.5 + 0.3 * clamp01((px - x) / (1.4 * k)));
  for (const sx of [-1.0, 1.2]) burinD(c, S, [P(sx, -0.25), P(sx + 0.1, -2.6)], lw * 1.6, { taper: 0.02 });
  // legs: jointed rods, knees forward
  for (const sx of [-1, 1]) {
    burinD(c, S, [P(0.45 * sx, 0.25), P(1.7 + 0.28 * sx, 0.12), P(1.8 + 0.28 * sx, -2.0)], lw * 2.6, { taper: 0.02 });
    G.outline(c, S, G.ellipsePts(...P(1.7 + 0.28 * sx, 0.12), 0.16 * k, 0.16 * k, 12), lw * 0.7);
    shape([P(1.5 + 0.28 * sx, -2.0), P(2.3 + 0.28 * sx, -2.0), P(2.3 + 0.28 * sx, -2.25), P(1.5 + 0.28 * sx, -2.25)], () => 0.7);
  }
  // the body: a riveted barrel, lit at the left
  const body = G.smooth([P(-1.15, 0.2), P(1.15, 0.2), P(1.3, 1.6), P(1.05, 3.0), P(-1.05, 3.0), P(-1.3, 1.6)], true, 8) as C2[];
  shape(body, (px) => 0.15 + 0.75 * clamp01((px - x + 1.2 * k) / (2.4 * k)), { kind: 'bend', bend: -0.4 * k, angle: 0 });
  if (k > 0.3) for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI;
    for (const ry of [2.78, 0.45]) G.outline(c, S, G.ellipsePts(...P(-1.0 * Math.cos(a), ry), 0.065 * k, 0.065 * k, 8), lw * 0.5);
  }
  // the chest plate: AI
  const plate: C2[] = [P(-0.62, 1.05), P(0.62, 1.05), P(0.62, 2.1), P(-0.62, 2.1)];
  blkFill(c, S, plate);
  G.outline(c, S, plate, lw * 0.8);
  if (k > 0.3) G.setType(c, S, 'AI', { x: x - 0.55 * k, y: y + 2.03 * k, w: 1.1 * k, h: 0.92 * k }, { caps: true, size: 0.62 * k, weight: 780, lines: 1, tracking: 0.04, id: `gold/alch/emblem-ai-${depth}` });
  // the neck and the head: a dome, gear eyes, a grille mouth, an antenna with a ball
  burinD(c, S, [P(0, 3.0), P(0, 3.2)], lw * 4, { taper: 0 });
  const head = G.ellipsePts(x, y + 3.9 * k, 0.8 * k, 0.74 * k, 36);
  shape(head, (px, py) => 0.12 + 0.6 * clamp01(Math.hypot(px - x + 0.35 * k, py - y - 4.2 * k) / (1.1 * k)), { kind: 'rings', center: [x - 0.35 * k, y + 4.2 * k] });
  for (const ex of [-0.3, 0.3]) {
    const eye = G.ellipsePts(x + ex * k, y + 4.0 * k, 0.18 * k, 0.18 * k, 14);
    blkFill(c, S, eye);
    G.outline(c, S, eye, lw * 0.8);
    if (k > 0.3)
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        burinD(c, S, [[x + ex * k + Math.cos(a) * 0.18 * k, y + 4.0 * k + Math.sin(a) * 0.18 * k], [x + ex * k + Math.cos(a) * 0.26 * k, y + 4.0 * k + Math.sin(a) * 0.26 * k]], lw * 0.7, { taper: 0 });
      }
    c.save();
    c.fillStyle = INKC.black;
    c.beginPath();
    c.arc(S.x(x + ex * k), S.y(y + 4.0 * k), S.s(0.06 * k), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  if (k > 0.25) for (let g = 0; g < 4; g++) burinD(c, S, [P(-0.27 + g * 0.18, 3.5), P(-0.27 + g * 0.18, 3.66)], lw * 0.8, { taper: 0 });
  burinD(c, S, [P(0, 4.62), P(0.1, 5.1)], lw * 1.2, { taper: 0.05 });
  G.outline(c, S, G.ellipsePts(...P(0.1, 5.18), 0.1 * k, 0.1 * k, 10), lw);
  // the far arm resting at its side; the near (drafting) arm: printed for the small ones, a movable part for the big one
  burinD(c, S, [P(-0.95, 2.6), P(-1.35, 1.6), P(-1.0, 0.9)], lw * 2.2, { taper: 0.02 });
  if (!solid) {
    burinD(c, S, [P(0.95, 2.6), P(2.0, 2.0), P(2.9, 2.5)], lw * 2.0, { taper: 0.02 });
    burinD(c, S, [P(2.9, 2.5), P(3.25, 3.4)], lw * 1.1, { taper: 0.3 });
  }
}

/** the big automaton's drafting arm: a separate paper part pinned at its shoulder (arm-local cm, pin at 0, 0) */
const ARM_BOX = { x0: -0.6, y0: -1.7, x1: 5.4, y1: 1.6 };
function armArt(c: CanvasRenderingContext2D, S: Scale, cut: boolean) {
  const k = EMB.big.h / 5.4;
  const B = ARM_BOX;
  const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
  const A = (x: number, y: number): C2 => [x - cx, y - cy];
  const { elbow, hand, nib } = EMB.arm;
  const ink = cut ? '#fff' : INKC.black;
  const w = cut ? 0.55 * k : 0.3 * k;
  if (!cut) {
    // the rods, shaded round, the elbow and shoulder gears
    blkFill(c, S, [A(0, 0.16 * k), A(...elbow), A(...hand)]);
  }
  burinD(c, S, [A(0, 0), A(...elbow)], w, { taper: 0, ink });
  burinD(c, S, [A(...elbow), A(...hand)], w * 0.9, { taper: 0, ink });
  for (const [px, py, r] of [[0, 0, 0.32], [elbow[0], elbow[1], 0.26]] as [number, number, number][]) {
    const g = G.ellipsePts(...A(px, py), r * k * (cut ? 1.25 : 1), r * k * (cut ? 1.25 : 1), 20);
    if (cut) c.fill(G.pathCm(S, g));
    else {
      blkFill(c, S, g);
      G.outline(c, S, g, 0.05);
      for (let t = 0; t < 10; t++) {
        const a = (t / 10) * Math.PI * 2;
        burinD(c, S, [A(px + Math.cos(a) * r * k, py + Math.sin(a) * r * k), A(px + Math.cos(a) * (r + 0.07) * k, py + Math.sin(a) * (r + 0.07) * k)], 0.05, { taper: 0 });
      }
    }
  }
  // the hand (a clamp) and the quill: its nib on the sheet, its feather sweeping back over the hand
  const hd = G.ellipsePts(...A(...hand), 0.28 * k * (cut ? 1.3 : 1), 0.22 * k * (cut ? 1.3 : 1), 16);
  if (cut) c.fill(G.pathCm(S, hd));
  else {
    blkFill(c, S, hd);
    G.outline(c, S, hd, 0.05);
  }
  const quill: C2[] = [A(...nib), A(hand[0] - 0.1, hand[1] + 0.5), A(hand[0] - 0.9, hand[1] + 1.6)];
  burinD(c, S, quill, cut ? 0.5 : 0.05, { taper: 0.1, ink });
  if (!cut)
    for (let i = 0; i < 11; i++) {
      const u = 0.3 + i * 0.065;
      const q: C2 = [nib[0] + (hand[0] - 0.9 - nib[0]) * u, nib[1] + (hand[1] + 1.6 - nib[1]) * u];
      burinD(c, S, [A(...q), A(q[0] - 0.32, q[1] - 0.06)], 0.025, { taper: 0.4 });
      burinD(c, S, [A(...q), A(q[0] + 0.12, q[1] + 0.28)], 0.025, { taper: 0.4 });
    }
}

// ---------------------------------------------------------------- build
/** the theatre's own lamps (STAGE_LIGHT): `update(t, k)` k 0 (house lights up: they are off) .. 1 */
function stageLamps(book: GdBook, right: GdPage) {
  const SL = STAGE_LIGHT;
  const spot = (o: { color: number; intensity: number; angle: number; penumbra: number; decay: number }, shadow: boolean) => {
    const l = new THREE.SpotLight(o.color, 0, 0, o.angle, o.penumbra, o.decay);
    l.castShadow = shadow;
    if (shadow) {
      l.shadow.mapSize.set(1536, 1536);
      l.shadow.camera.near = 0.5;
      l.shadow.camera.far = 90;
      l.shadow.bias = -0.0004;
      l.shadow.normalBias = 0.03;
      l.shadow.radius = 4;
      (l.shadow as THREE.LightShadow & { intensity: number }).intensity = 0.82;
    }
    book.group.add(l, l.target);
    return l;
  };
  const foot = spot(SL.foot, true);
  const pool = spot(SL.pool, true);
  const lamp = spot(SL.dial, false);
  // the little flames: a soft teardrop, additive, in the row of the printed cups
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 92, 2, 32, 82, 56);
  g.addColorStop(0, 'rgba(255,240,210,1)');
  g.addColorStop(0.28, 'rgba(255,190,110,0.85)');
  g.addColorStop(0.6, 'rgba(255,120,40,0.22)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(32, 2);
  c.bezierCurveTo(44, 44, 62, 72, 62, 94);
  c.bezierCurveTo(62, 116, 46, 126, 32, 126);
  c.bezierCurveTo(18, 126, 2, 116, 2, 94);
  c.bezierCurveTo(2, 72, 20, 44, 32, 2);
  c.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const F = SL.flames;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(F.w, F.h);
  geo.translate(0, F.h / 2, 0);
  const flames = Array.from({ length: F.n }, (_, i) => {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(F.x0 + i * F.step, F.y, 0.06);
    m.frustumCulled = false;
    m.visible = false;
    right.mount(0, 0).add(m);
    return m;
  });
  const at = (p: readonly [number, number, number], v: THREE.Vector3) => {
    v.copy(right.point(p[0], p[1], p[2]));
    return v;
  };
  const a = new THREE.Vector3();
  return {
    /** k: the lamps' level; poolX, poolK: the speaker's x (page cm), and the pool's level */
    update(t: number, k: number, poolP: THREE.Vector3 | null, poolK: number, dialK: number) {
      // the row's point this sub-frame (a broad source, as gd-book's flame)
      const cin = book.cin;
      const ph = (((t * cin.fps + 0.5) % 1) + 1) % 1 - 0.5;
      const u = (((ph / Math.max(0.05, cin.shutter) + 0.5) % 1) + 1) % 1;
      const fl = 1 + 0.05 * Math.sin(t * 9.1) + 0.03 * Math.sin(t * 23.3 + 1.2);
      foot.intensity = SL.foot.intensity * k * fl;
      at([SL.foot.at[0] + (u * 2 - 1) * SL.foot.spread, SL.foot.at[1], SL.foot.at[2]], foot.position);
      at(SL.foot.aim, foot.target.position);
      pool.intensity = SL.pool.intensity * k * poolK;
      at(SL.pool.at, pool.position);
      if (poolP) pool.target.position.copy(poolP);
      lamp.intensity = SL.dial.intensity * k * dialK;
      at(SL.dial.at, lamp.position);
      lamp.target.position.copy(at([STAGE.dial.x, STAGE.backdrop.y + 0.1, STAGE.dial.y], a));
      for (const l of [foot, pool, lamp]) l.target.updateMatrixWorld();
      flames.forEach((m, i) => {
        m.visible = k > 0.01;
        const b = 1 + 0.12 * Math.sin(t * 13 + i * 2.3) + 0.08 * Math.sin(t * 29 + i * 5.1);
        m.scale.set(1, b, 1);
      });
      mat.color.setScalar(F.glow * k);
    },
  };
}

export async function buildStage(book: GdBook, right: GdPage, left: GdPage): Promise<Stage> {
  slipPins = book.cin.portrait ? STAGE.slipsP : STAGE.slips;
  slipSize = book.cin.portrait ? STAGE.slipP : STAGE.slip;
  printFloor(right);
  drawEmblem(left);
  // the movable arm on the emblem: pinned at the big automaton's shoulder
  const AB = ARM_BOX;
  const aw = AB.x1 - AB.x0, ah = AB.y1 - AB.y0;
  const armPiece = book.piece(aw, ah, {
    px: 120,
    draw: (c, S) => armArt(c, S, false),
    paint: (c, S) => {
      const cx = (AB.x0 + AB.x1) / 2, cy = (AB.y0 + AB.y1) / 2;
      G.washPath(c, S, [[0 - cx, 0 - cy], [EMB.arm.elbow[0] - cx, EMB.arm.elbow[1] - cy], [EMB.arm.hand[0] - cx, EMB.arm.hand[1] - cy], [EMB.arm.hand[0] - cx, EMB.arm.hand[1] + 0.3 - cy], [-cx, 0.4 - cy]], GD.azurite, { alpha: 0.55, stray: 0.05, seed: 55 });
    },
    cut: (c, S) => {
      c.fillStyle = '#fff';
      armArt(c, S, true);
    },
  });
  const BK = EMB.big;
  const kk = BK.h / 5.4;
  const armRoot = left.mount(BK.x + 0.95 * kk, BK.y + 2.6 * kk, 0.04);
  const arm = new THREE.Group();
  armRoot.add(arm);
  const armGeo = new THREE.PlaneGeometry(aw, ah);
  armGeo.translate((AB.x0 + AB.x1) / 2, (AB.y0 + AB.y1) / 2, 0);
  for (const mat of [armPiece.front, armPiece.back]) {
    const m = new THREE.Mesh(armGeo, mat);
    m.castShadow = m.receiveShadow = true;
    if (armPiece.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: armPiece.cutT, alphaTest: 0.5 });
    arm.add(m);
  }
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8913a, roughness: 0.35, metalness: 0.9 }));
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.02;
  armRoot.add(pin);
  book.adopt(pin);

  // the pop-up theatre on the right page, front to back
  const B = STAGE.backdrop;
  const backdrop = book.fold(right, {
    x: 0,
    y: B.y,
    w: B.w,
    h: B.h,
    px: 95,
    draw: backdropDraw,
    paint: (c, S) => {
      G.washPath(c, S, G.rectPts(-B.w / 2, -B.h / 2, B.w / 2, B.h / 2 - 1.6), GD.azurite, { alpha: DRAPE.ground, stray: 0.1, seed: 61 });
      // each fold's shadowed flank, a second, deeper wash (the colourist modelling the cloth)
      const xs = drapeEdges(B.w);
      for (let f = 0; f < DRAPE.folds; f++) {
        const xa = xs[f] + (xs[f + 1] - xs[f]) * (DRAPE.crest + 0.25), xb = xs[f + 1];
        G.washPath(c, S, G.rectPts(xa, -B.h / 2, xb, B.h / 2 - 1.6), DRAPE.shadow.color, { alpha: DRAPE.shadow.alpha, stray: 0.06, seed: 70 + f });
      }
      const r = 5.2 * STAGE.dial.scale + 0.5;
      G.washPath(c, S, G.ellipsePts(STAGE.dial.x, STAGE.dial.y - B.h / 2, r, r, 48), '#E9DFC6', { alpha: 0.3, stray: 0.08, seed: 62 });
      // the swags along the top in ochre, the banner's ribbon in vermilion
      G.washPath(c, S, G.rectPts(-B.w / 2, B.h / 2 - 2.6, B.w / 2, B.h / 2), GD.ochre, { alpha: 0.61, stray: 0.1, seed: 64 });
      const BN = STAGE.banner;
      G.washPath(c, S, G.rectPts(-BN.w / 2, BN.y - B.h / 2 - BN.h / 2, BN.w / 2, BN.y - B.h / 2 + BN.h / 2), GD.vermilion, { alpha: 0.55, stray: 0.06, seed: 66 });
    },
    cut: (c, S) => {
      const top = B.h / 2;
      const pts: C2[] = [[-B.w / 2, -B.h / 2], [B.w / 2, -B.h / 2], [B.w / 2, top - 1.6], ...Array.from({ length: 25 }, (_, i) => [B.w / 2 - (i / 24) * B.w, top - 1.6 + Math.sin((i / 24) * Math.PI) * 1.4] as C2)];
      c.fill(G.pathCm(S, pts));
    },
  });
  const P = STAGE.prosc;
  const prosc = book.fold(right, {
    x: 0,
    y: P.y,
    w: P.w,
    h: P.h,
    px: 90,
    draw: proscDraw,
    paint: proscPaint,
    cut: (c, S) => {
      const { path } = proscPath(S);
      c.fill(path, 'evenodd');
    },
  });
  const AU = STAGE.audience;
  const audience = book.fold(right, {
    x: 0,
    y: AU.y,
    w: AU.w,
    h: AU.h,
    px: 90,
    draw: (c, S) => audienceDraw(c, S),
    paint: (c, S) => {
      for (let i = 0; i < 13; i++) {
        const x = -AU.w / 2 + 0.9 + (i / 12) * (AU.w - 1.8);
        const col = [GD.verdigris, GD.vermilion, GD.ochre, '#7A6A55'][i % 4];
        G.washPath(c, S, G.rectPts(x - 1.2, -AU.h / 2, x + 1.2, -AU.h / 2 + 1.0), col, { alpha: 0.57, stray: 0.1, seed: 70 + i });
      }
      // (sweep 8) the audience in the dark of the house: a deep glaze over the whole strip, so with the house lights down
      // they read as a row of silhouettes against the lit stage (bare heads were pale grey discs)
      G.washPath(c, S, G.rectPts(-AU.w / 2, -AU.h / 2, AU.w / 2, AU.h / 2), AUDIENCE_GLAZE.color, { alpha: AUDIENCE_GLAZE.alpha, stray: 0, seed: 69 });
    },
    cut: (c, S) => audienceDraw(c, S, true),
  });

  // the dial on the backdrop (gd-b's AI twin, a pasted slip and its disc), scaled to the board
  const dial = await GdDial.create({ book, kind: 'safe' });
  dial.group.scale.setScalar(STAGE.dial.scale);
  dial.group.position.set(STAGE.dial.x, STAGE.dial.y, 0.04);
  backdrop.hinge.add(dial.group);
  book.adopt(dial.group);

  // the bosses at their lecterns (gd-c's figures; anonymous, no one real)
  const bosses = STAGE.bosses.map(([x, y], i) => {
    const f = new GdFigure({ role: 'boss', variant: i, height: STAGE.bossH, raised: 0, facing: x < -0.1 ? 1 : x > 0.1 ? -1 : 1 });
    right.mount(x, y).add(f.group);
    f.group.rotation.z = BOSS_TURN;
    book.adopt(f.group);
    return f;
  });

  // the four slips: printed, azurite-washed paper banderoles hanging on brass pins (9:16 its own pins and size)
  const SL = slipSize;
  const slips = D_ALCH.stage.slips.map((text, k) => {
    const pc = book.piece(SL.w, SL.h, {
      px: 120,
      draw: slipDraw(text, k, SL),
      paint: (c, S) => G.washPath(c, S, slipShape(SL.w, SL.h), GD.azurite, { alpha: 0.57, stray: 0.08, seed: 80 + k }),
      cut: (c, S) => c.fill(G.pathCm(S, slipShape(SL.w, SL.h))),
      seed: k,
    });
    const geo = new THREE.PlaneGeometry(SL.w, SL.h, 16, 2);
    // hang from the pin: the pin is the origin, the slip below it, with a little curl
    geo.translate(0, -SL.h / 2 + 0.22, 0);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, 0.12 * Math.pow(pos.getX(i) / (SL.w / 2), 2));
    geo.computeVertexNormals();
    const mk = () => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(geo, pc.front);
      const mb = new THREE.Mesh(geo, pc.back);
      for (const x of [m, mb]) {
        x.castShadow = x.receiveShadow = true;
        x.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: pc.cutT ?? undefined, alphaTest: 0.5 });
        g.add(x);
      }
      return { g, m };
    };
    const a = mk();
    const pinned = new THREE.Group();
    pinned.position.set(slipPins[k][0], slipPins[k][1], 0.05);
    pinned.add(a.g);
    const brass = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 8), new THREE.MeshStandardMaterial({ color: 0xc09a40, roughness: 0.3, metalness: 0.9 }));
    brass.position.z = 0.08;
    pinned.add(brass);
    book.adopt(brass);
    backdrop.hinge.add(pinned);
    const b = mk();
    const free = new THREE.Group();
    free.add(b.g);
    free.visible = false;
    book.group.add(free);
    return { pinned, mesh: a.m, free, freeMesh: b.m };
  });

  const lamps = stageLamps(book, right);
  const stage: Stage = {
    bosses,
    dial,
    backdrop,
    prosc,
    audience,
    slips,
    arm,
    times: null,
    schedule(T: StageTimes) {
      this.times = T;
      dial.set(-1e9, T.start);
      for (const s of T.slogans) dial.turn(s.key - 0.35, s.key + 0.2, s.to); // lands on its word (sweep 8: it arrived 0.55 s after)
      bosses.forEach((f, i) => {
        f.raise(T.rise0 + i * 0.08, T.rise1 - T.rise0);
        f.lower(T.fold0, T.fold1 - T.fold0);
        f.pose(-1e9, 'lectern', 0);
        for (const s of T.slogans.filter((x) => x.who === i)) {
          f.pose(s.t0 - 0.15, i === 1 ? 'boast' : 'present', 0.35, 'spring');
          f.sing(s.t0, s.t1);
          f.say(s.words);
          f.pose(s.t1 + 0.1, 'lectern', 0.5);
        }
      });
      // (sweep 8) 9:16 inside the frame: its pointing hand and first letter were cut by the left edge (140.7-143)
      left.note(D_ALCH.answer.notes[3], book.cin.portrait ? { x: -7.5, y: -5.95, w: 15.6, h: 2.5 } : { x: -8.6, y: -5.95, w: 17.2, h: 2.5 }, { t0: T.fix - 0.1, t1: T.youEnd + 0.1, size: 0.56, lines: 2, align: 'left', id: 'gold/alch/emblem-note' });
    },
    update(t: number) {
      const T = this.times!;
      // the theatre's lamps: up with the house lights going down; off on the cut to the wide before the leaf lifts
      const lampK = t >= T.lampsOff ? 0 : minJerk(seg(t, T.lampsIn[0], T.lampsIn[1]));
      const SP = STAGE_LIGHT.pool;
      let who = T.slogans[0].who, poolK = SP.rest;
      let px = STAGE.bosses[who][0], py = STAGE.bosses[who][1];
      for (const s of T.slogans) {
        if (t < s.t0 - SP.lead) break;
        const e = minJerk(seg(t, s.t0 - SP.lead, s.t0 - SP.lead + SP.move));
        px += (STAGE.bosses[s.who][0] - px) * e;
        py += (STAGE.bosses[s.who][1] - py) * e;
        who = s.who;
        poolK = SP.rest + (1 - SP.rest) * e;
      }
      lamps.update(t, lampK, right.point(px, py, SP.up), poolK, 1);
      const up = minJerk(seg(t, T.rise0, T.rise1)) * (1 - minJerk(seg(t, T.fold0, T.fold1)));
      // the theatre's folds rise with the spread (a hair behind one another) and fold flat as the leaf lifts
      backdrop.set(clamp01(up * 1.05 - 0.05));
      prosc.set(up);
      audience.set(clamp01(up * 1.1 - 0.02));
      dial.update(t);
      for (const f of bosses) f.update(t);
      // the slips: each drops onto its pin as its slogan ends and swings to rest
      T.slogans.forEach((s, k) => {
        const S = slips[k];
        const tp = s.t1 - 0.05;
        const a = t - tp;
        const shown = a > -0.35 && t < T.detach;
        S.pinned.visible = shown;
        if (shown) {
          const drop = 1 - minJerk(clamp01((a + 0.35) / 0.35));
          const swing = a < 0 ? 0.5 : 0.5 * Math.exp(-a / 0.35) * Math.cos(a * 11);
          S.pinned.children[0].position.y = drop * SLIP_DROP;
          S.pinned.position.z = 0.05 + k * 0.02;
          S.pinned.children[0].rotation.z = swing * (k % 2 ? -1 : 1);
        }
      });
      // the drafting arm scribbles on "fix" (pivoting on its pin)
      const sc = seg(t, T.fix - 0.1, T.youEnd + 0.4);
      const scrib = sc > 0 && sc < 1 ? 0.07 * Math.sin(t * 26) * Math.sin(sc * Math.PI) + 0.04 * Math.sin(t * 9) * Math.sin(sc * Math.PI) : 0;
      arm.rotation.z = -0.05 + scrib;
    },
  };
  return stage;
}
