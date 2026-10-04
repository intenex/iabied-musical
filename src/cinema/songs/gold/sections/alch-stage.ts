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
import type { C2 } from './d-engrave.ts';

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
  backdrop: { y: 6.4, w: 21.0, h: 16.2 },
  dial: { x: 0, y: 11.4, scale: 0.7 },
  /** the slips' pins on the backdrop (fold-local, from the hinge up), in the order they're sung */
  slips: [[-7.25, 14.6], [7.25, 14.6], [-7.25, 11.2], [7.25, 11.2]] as C2[],
  slip: { w: 5.6, h: 1.95 },
  /** the proscenium arch (in front) and its opening */
  prosc: { y: -6.6, w: 21.6, h: 15.0, openW: 16.4, openH: 11.8 },
  /** the audience strip nearest the lens */
  audience: { y: -12.6, w: 21.6, h: 4.3 },
  /** the three bosses (page cm) and their size */
  bosses: [[-5.6, 0.4], [0.0, 1.4], [5.6, 0.4]] as C2[],
  bossH: 8.2,
};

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

// ---------------------------------------------------------------- the printed stage floor (right page)
function printFloor(page: GdPage) {
  page.draw((c, S) => {
    // the boards: long planks running up the page between the proscenium and the backdrop, a little worn
    const b: C2[] = G.rectPts(-10.2, -6.4, 10.2, 6.6);
    G.hatch(c, S, G.pathCm(S, b), { box: G.bboxOf(b), gap: 0.07, angle: Math.PI / 2, tone: (x, y) => 0.32 + 0.12 * Math.abs(x) / 10 + 0.08 * Math.sin(y * 0.7 + x), cross: 2, third: 2 });
    for (let i = -7; i <= 7; i++) G.burin(c, S, [[i * 1.4, -6.4], [i * 1.4 + 0.02, 6.6]], 0.04, { taper: 0.03 });
    for (let k = 0; k < 40; k++) {
      const x = -9.8 + 19.6 * h1(k * 1.7), y = -6 + 12 * h1(k * 2.9);
      G.burin(c, S, [[x, y], [x + 0.01, y + 0.5 + 0.6 * h1(k)]], 0.025, { taper: 0.3 });
    }
    // the footlights: a row of small candle cups along the stage's front edge
    for (let i = 0; i < 9; i++) {
      const x = -8 + i * 2;
      G.outline(c, S, G.ellipsePts(x, -5.6, 0.32, 0.18, 18), 0.03);
      G.burin(c, S, [[x, -5.55], [x, -5.0]], 0.07, { taper: 0.1 });
    }
    // the page's foot: the plate number and title in letterpress, below the audience strip
  });
  page.text(D_ALCH.stage.plate + ' ' + D_ALCH.stage.caption, { x: -9, y: -13.9, w: 18, h: 0.8 }, { italic: true, size: 0.4, lines: 1, id: 'gold/alch/stage-caption' });
  page.text(D_ALCH.stage.head, { x: -6, y: 15.1, w: 12, h: 0.7 }, { italic: true, size: 0.36, lines: 1, id: 'gold/alch/stage-head' });
  page.paint((c, S) => {
    G.washPath(c, S, G.rectPts(-10.2, -6.4, 10.2, 6.6), '#C9A877', { alpha: 0.32, stray: 0.15, seed: 31 });
  });
}

// ---------------------------------------------------------------- the backdrop (a standing fold)
function backdropDraw(c: CanvasRenderingContext2D, S: Scale) {
  const { w, h } = STAGE.backdrop;
  const top = h / 2, bot = -h / 2;
  // the back wall: a deep, dark drapery (a curtain in heavy folds) so the dial and slips stand out of it
  const wall: C2[] = [[-w / 2, bot], [w / 2, bot], [w / 2, top - 1.6], ...Array.from({ length: 25 }, (_, i) => [w / 2 - (i / 24) * w, top - 1.6 + Math.sin((i / 24) * Math.PI) * 1.4] as C2)];
  for (let f = 0; f < 14; f++) {
    // each fold: a column whose tone rises and falls across it (the cloth turning)
    const x0 = -w / 2 + (f / 14) * w, x1 = x0 + w / 14;
    const col: C2[] = [[x0, bot], [x1, bot], [x1, top], [x0, top]];
    c.save();
    c.clip(G.pathCm(S, wall));
    G.hatch(c, S, G.pathCm(S, col), {
      box: G.bboxOf(col),
      gap: 0.065,
      angle: Math.PI / 2,
      tone: (x) => 0.55 + 0.38 * Math.pow(Math.sin(((x - x0) / (x1 - x0)) * Math.PI), 0.7) * -1 + 0.38,
      cross: 0.7,
      third: 0.9,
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
    G.burin(c, S, [[x1, top - 0.3], [x1, top - 2.2]], 0.08, { taper: 0.1 });
    G.outline(c, S, G.ellipsePts(x1, top - 2.5, 0.22, 0.38, 16), 0.04);
  }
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
  for (const [x, y] of STAGE.slips) {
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
  path.rect(S.x(-P.w / 2), S.y(P.h / 2), S.s(P.w), S.s(P.h));
  // the opening: straight sides and a round-headed top
  const ow = P.openW / 2, oh = P.openH, b = -P.h / 2;
  const open: C2[] = [[-ow, b], [ow, b], [ow, b + oh - ow * 0.45], ...Array.from({ length: 31 }, (_, i) => {
    const a = (i / 30) * Math.PI;
    return [Math.cos(a) * ow, b + oh - ow * 0.45 + Math.sin(a) * ow * 0.45] as C2;
  }), [-ow, b + oh - ow * 0.45]];
  const op = G.pathCm(S, open);
  path.addPath(op);
  return { path, open };
}
function proscDraw(c: CanvasRenderingContext2D, S: Scale) {
  const P = STAGE.prosc;
  const { open } = proscPath(S);
  const b = -P.h / 2, t = P.h / 2;
  // the frame: two fluted columns, an entablature, an arch's spandrels hatched dark
  const frame: C2[] = G.rectPts(-P.w / 2, b, P.w / 2, t);
  c.save();
  const clip = new Path2D();
  clip.addPath(G.pathCm(S, frame));
  clip.addPath(G.pathCm(S, open));
  c.clip(clip, 'evenodd');
  G.hatch(c, S, G.pathCm(S, frame), { box: G.bboxOf(frame), gap: 0.065, angle: 0.0, tone: (x, y) => 0.45 + 0.25 * (y - b) / P.h, cross: 0.6 });
  // columns: flutes (vertical lines that follow the round)
  for (const sx of [-1, 1]) {
    const cx = sx * (P.w / 2 - 1.1);
    const col: C2[] = G.rectPts(cx - 0.85, b, cx + 0.85, b + P.openH - 1.2);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, col));
    c.restore();
    for (let k = 0; k < 9; k++) {
      const u = (k + 0.5) / 9;
      const x = cx - 0.85 + 1.7 * u;
      const shadeK = 0.3 + 0.6 * clamp01((u - 0.2) * 1.2);
      G.burin(c, S, [[x, b + 0.3], [x, b + P.openH - 1.5]], 0.05 + 0.06 * shadeK, { taper: 0.02 });
    }
    G.outline(c, S, col, 0.05);
    // capital and base
    G.outline(c, S, G.rectPts(cx - 1.1, b + P.openH - 1.2, cx + 1.1, b + P.openH - 0.7), 0.05);
    G.outline(c, S, G.rectPts(cx - 1.1, b, cx + 1.1, b + 0.45), 0.05);
  }
  c.restore();
  G.outline(c, S, open, 0.09);
  G.outline(c, S, frame, 0.06);
  // the cartouche over the arch: THE KEYNOTE
  const cart = G.ellipsePts(0, t - 1.25, 4.4, 0.95, 60);
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(G.pathCm(S, cart));
  c.restore();
  G.outline(c, S, cart, 0.07);
  G.outline(c, S, G.ellipsePts(0, t - 1.25, 4.15, 0.75, 60), 0.025);
  G.setType(c, S, D_ALCH.stage.keynote, { x: -3.6, y: t - 0.65, w: 7.2, h: 1.2 }, { caps: true, size: 0.62, weight: 700, lines: 1, id: 'gold/alch/stage-keynote' });
  // curtains drawn back at each side of the opening: tied swags
  for (const sx of [-1, 1]) {
    const x0 = sx * (P.openW / 2), x1 = sx * (P.openW / 2 - 2.2);
    const cur: C2[] = [[x0, b + P.openH], [x0, b], [x1 + sx * 1.2, b], ...Array.from({ length: 16 }, (_, i) => {
      const u = i / 15;
      return [x1 + sx * (1.2 - 1.2 * Math.sin(u * Math.PI)) + sx * 0.4 * u, b + u * (P.openH - 1)] as C2;
    })];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, cur));
    c.restore();
    G.hatch(c, S, G.pathCm(S, cur), { box: G.bboxOf(cur), gap: 0.06, kind: 'flow', guide: Array.from({ length: 20 }, (_, i) => [x0 - sx * 0.5 - sx * Math.sin((i / 19) * Math.PI) * 1.0, b + (i / 19) * P.openH] as C2), tone: (x) => 0.35 + 0.45 * Math.abs(Math.sin((x - x0) * 2.2)), cross: 0.7 });
    G.outline(c, S, cur, 0.05);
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
    G.hatch(c, S, G.pathCm(S, body), { box: G.bboxOf(body), gap: 0.055, angle: 1.1 + 0.3 * h1(i), tone: () => 0.62 + 0.25 * h1(i * 2.3), cross: 0.6, third: 0.85 });
    G.outline(c, S, shoulders, 0.05, { closed: false });
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, head));
    c.restore();
    // hair: lines flowing down the back of the head
    G.hatch(c, S, G.pathCm(S, head), { box: G.bboxOf(head), gap: 0.05, kind: 'bend', bend: 0.25, angle: Math.PI / 2, tone: (xx) => 0.5 + 0.35 * clamp01((xx - x + hr * 0.3) / hr), cross: 0.75 });
    G.outline(c, S, head, 0.045);
    if (hat.length) {
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(G.pathCm(S, hat));
      if (kind === 0) c.fill(G.pathCm(S, G.ellipsePts(x, hy + hr * 0.9, hr * 0.85, hr * 0.55, 20)));
      c.restore();
      G.hatch(c, S, G.pathCm(S, hat), { box: G.bboxOf(hat), gap: 0.05, angle: 0.2, tone: () => (kind === 1 ? 0.2 : 0.8), cross: 0.6 });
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
function slipShape(w: number, h: number): C2[] {
  const t = h * 0.42;
  return [[-w / 2, h / 2], [w / 2, h / 2], [w / 2 - t * 0.7, 0], [w / 2, -h / 2], [-w / 2, -h / 2], [-w / 2 + t * 0.7, 0]];
}
function slipDraw(text: string, k: number) {
  const { w, h } = STAGE.slip;
  return (c: CanvasRenderingContext2D, S: Scale) => {
    const sh = slipShape(w, h);
    G.outline(c, S, sh, 0.05);
    G.outline(c, S, sh.map(([x, y]) => [x * 0.94, y * 0.82] as C2), 0.015);
    // a pin hole at the top centre
    G.outline(c, S, G.ellipsePts(0, h / 2 - 0.22, 0.07, 0.07, 10), 0.02);
    G.setType(c, S, text, { x: -w / 2 + 0.75, y: h / 2 - 0.35, w: w - 1.5, h: h - 0.6 }, { caps: true, size: 0.4, weight: 680, lines: 2, lineHeight: 1.12, tracking: 0.06, id: `gold/alch/slip-${k}` });
  };
}

// ---------------------------------------------------------------- the emblem page (left)
function drawEmblem(book: GdBook, page: GdPage) {
  const A = D_ALCH.answer;
  page.text(A.emblem, { x: -6, y: 13.9, w: 12, h: 0.8 }, { caps: true, size: 0.36, lines: 1, id: 'gold/alch/emblem-head' });
  page.text(A.motto, { x: -9, y: 12.7, w: 18, h: 1.5 }, { caps: true, size: 0.7, weight: 680, lines: 1, id: 'gold/alch/emblem-motto' });
  const O = { cx: 0, cy: 2.6, rx: 8.6, ry: 9.2 };
  page.draw((c, S) => {
    const oval = G.ellipsePts(O.cx, O.cy, O.rx, O.ry, 120);
    const clip = G.pathCm(S, oval);
    c.save();
    c.clip(clip);
    // the room: a wall of horizontal hatching, a floor in perspective
    G.hatch(c, S, clip, { box: G.bboxOf(oval), gap: 0.075, angle: 0, tone: (x, y) => 0.32 + 0.1 * (y - O.cy) / O.ry + 0.08 * Math.abs(x) / O.rx, cross: 2, third: 2 });
    const floorY = -2.6;
    const fl: C2[] = [[-9, floorY], [9, floorY], [9, -8], [-9, -8]];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, fl));
    c.restore();
    G.hatch(c, S, G.pathCm(S, fl), { box: G.bboxOf(fl), gap: 0.07, angle: 0, tone: (_x, y) => 0.25 + 0.3 * (floorY - y) / 5, cross: 2, third: 2 });
    for (let i = -8; i <= 8; i++) G.burin(c, S, [[i * 0.9, floorY], [i * 2.2, -7.6]], 0.03, { taper: 0.05 });
    // the drafting table: a sloped board on trestles, a big sheet on it
    const top: C2[] = [[-1.6, -0.6], [5.6, -0.6], [6.6, -2.2], [-0.6, -2.2]];
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, top));
    c.restore();
    G.hatch(c, S, G.pathCm(S, top), { box: G.bboxOf(top), gap: 0.065, angle: 0.05, tone: () => 0.2, cross: 2, third: 2 });
    G.outline(c, S, top, 0.05);
    for (const x of [0.2, 5.2]) {
      const leg: C2[] = G.rectPts(x - 0.18, -6.6, x + 0.18, -2.2);
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#000';
      c.fill(G.pathCm(S, leg));
      c.restore();
      G.hatch(c, S, G.pathCm(S, leg), { box: G.bboxOf(leg), gap: 0.05, angle: Math.PI / 2, tone: () => 0.7, cross: 2 });
      G.outline(c, S, leg, 0.04);
    }
    // the sheet on the table: the plan of a smaller automaton, who is drafting a still smaller one…
    drawAutomaton(c, S, 2.5, -1.95, 1.3, 1, true);
    drawAutomaton(c, S, 3.5, -1.85, 0.45, 2, true);
    drawAutomaton(c, S, 3.85, -1.8, 0.16, 3, true);
    // the big automaton, seated, at the left (its drafting arm is the movable part)
    drawAutomaton(c, S, -3.6, -2.6, 5.4, 0, false);
    c.restore();
    G.outline(c, S, oval, 0.09);
    G.outline(c, S, G.ellipsePts(O.cx, O.cy, O.rx + 0.28, O.ry + 0.28, 120), 0.03);
  });
  page.paint((c, S) => {
    G.washPath(c, S, G.ellipsePts(-3.6, 1.4, 1.6, 2.8, 30), GD.azurite, { alpha: 0.38, stray: 0.12, seed: 51 });
    G.washPath(c, S, G.ellipsePts(-3.6, 4.6, 1.0, 1.0, 24), GD.azurite, { alpha: 0.3, stray: 0.1, seed: 52 });
    G.washPath(c, S, G.rectPts(-1.5, -2.2, 6.5, -0.6), '#E7D6AC', { alpha: 0.35, stray: 0.12, seed: 53 });
  });
  // the reader's verdict under the emblem (written on "fix": see schedule)
  return { oval: O };
}

/** a clockwork automaton (an engraved figure) seated at (x, y) = its seat, height h cm; tiny ones are drawn simply */
function drawAutomaton(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, h: number, depth: number, flat: boolean) {
  const k = h / 5.4;
  const P = (px: number, py: number): C2 => [x + px * k, y + py * k];
  const blk = (pts: C2[]) => {
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(G.pathCm(S, pts));
    c.restore();
  };
  const lw = Math.max(0.012, 0.05 * k);
  // body: a barrel (riveted), its front plate lettered AI
  const body = G.smooth([P(-1.1, 0.2), P(1.1, 0.2), P(1.25, 1.6), P(1.0, 3.0), P(-1.0, 3.0), P(-1.25, 1.6)], true, 6) as C2[];
  blk(body);
  if (k > 0.2) {
    G.hatch(c, S, G.pathCm(S, body), { box: G.bboxOf(body), gap: Math.max(0.03, 0.065 * Math.min(1, k * 1.5)), kind: 'bend', bend: -0.35 * k, angle: 0, tone: (px) => 0.25 + 0.55 * clamp01((px - x) / (1.2 * k) * 0.5 + 0.5), cross: 0.7 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 7) * Math.PI;
      const rv = P(-0.95 * Math.cos(a), 2.75);
      G.outline(c, S, G.ellipsePts(rv[0], rv[1], 0.06 * k, 0.06 * k, 8), lw * 0.5);
    }
  }
  G.outline(c, S, body, lw);
  // the chest plate with AI
  const plate = G.rectPts(x - 0.55 * k, y + 1.1 * k, x + 0.55 * k, y + 2.0 * k);
  blk(plate);
  G.outline(c, S, plate, lw * 0.7);
  if (k > 0.12) G.setType(c, S, 'AI', { x: x - 0.5 * k, y: y + 1.95 * k, w: 1.0 * k, h: 0.8 * k }, { caps: true, size: 0.55 * k, weight: 760, lines: 1, tracking: 0.04, id: `gold/alch/emblem-ai-${depth}` });
  // head: a round dome with gear eyes and a grille mouth, on a neck
  const head = G.ellipsePts(x, y + 3.85 * k, 0.78 * k, 0.72 * k, 32);
  blk(head);
  if (k > 0.2) G.hatch(c, S, G.pathCm(S, head), { box: G.bboxOf(head), gap: 0.06, kind: 'rings', center: [x - 0.3 * k, y + 4.1 * k], tone: (px, py) => 0.15 + 0.5 * clamp01(Math.hypot(px - x + 0.3 * k, py - y - 4.1 * k) / (1.0 * k)), cross: 0.75 });
  G.outline(c, S, head, lw);
  for (const ex of [-0.3, 0.3]) {
    const eye = G.ellipsePts(x + ex * k, y + 3.95 * k, 0.17 * k, 0.17 * k, 12);
    blk(eye);
    G.outline(c, S, eye, lw * 0.7);
    if (k > 0.3)
      for (let t = 0; t < 8; t++) {
        const a = (t / 8) * Math.PI * 2;
        G.burin(c, S, [[x + ex * k + Math.cos(a) * 0.17 * k, y + 3.95 * k + Math.sin(a) * 0.17 * k], [x + ex * k + Math.cos(a) * 0.24 * k, y + 3.95 * k + Math.sin(a) * 0.24 * k]], lw * 0.6, { taper: 0 });
      }
  }
  if (k > 0.2) for (let g = 0; g < 4; g++) G.burin(c, S, [P(-0.28 + g * 0.18, 3.48), P(-0.28 + g * 0.18, 3.62)], lw * 0.6, { taper: 0 });
  G.burin(c, S, [P(0, 3.0), P(0, 3.15)], lw * 3, { taper: 0 });
  // legs: jointed rods to the floor (seated: thighs forward)
  for (const sx of [-1, 1]) {
    G.burin(c, S, [P(0.5 * sx, 0.25), P(1.6 + 0.3 * sx, 0.1), P(1.7 + 0.3 * sx, -1.9)], lw * 2.2, { taper: 0.02 });
    G.outline(c, S, G.ellipsePts(...P(1.6 + 0.3 * sx, 0.1), 0.14 * k, 0.14 * k, 10), lw * 0.6);
  }
  // the near arm (the far one rests on the table): for the big one it's a movable part, drawn elsewhere
  if (flat) {
    G.burin(c, S, [P(0.9, 2.6), P(1.9, 1.7), P(2.5, 0.9)], lw * 2.2, { taper: 0.02 });
    // the quill
    G.burin(c, S, [P(2.5, 0.9), P(2.9, 1.8)], lw * 1.3, { taper: 0.3 });
  }
  // the stool
  if (!flat) {
    const stool: C2[] = G.rectPts(x - 1.0 * k, y - 0.25 * k, x + 1.3 * k, y + 0.15 * k);
    blk(stool);
    G.outline(c, S, stool, lw);
    for (const sx of [-0.8, 1.1]) G.burin(c, S, [P(sx, -0.25), P(sx + 0.1, -2.5)], lw * 1.6, { taper: 0.02 });
  }
}

/** the big automaton's drafting arm: a separate jointed paper part pinned at its shoulder (part-local cm, pin at 0,0) */
function armDraw(k: number) {
  return (c: CanvasRenderingContext2D, S: Scale) => {
    const P = (px: number, py: number): C2 => [px * k, py * k];
    const lw = 0.05 * k;
    // upper arm and forearm as riveted rods with an elbow gear, the hand holding a quill
    G.burin(c, S, [P(0, 0), P(1.3, -0.95), P(2.7, -1.25)], 0.24 * k, { taper: 0.02 });
    G.outline(c, S, G.ellipsePts(1.3 * k, -0.95 * k, 0.24 * k, 0.24 * k, 14), lw);
    G.outline(c, S, G.ellipsePts(0, 0, 0.3 * k, 0.3 * k, 14), lw);
    // the hand and the quill
    G.outline(c, S, G.ellipsePts(2.8 * k, -1.25 * k, 0.24 * k, 0.18 * k, 12), lw);
    const quill: C2[] = [P(2.85, -1.45), P(3.3, -0.5), P(3.7, 0.6)];
    G.burin(c, S, quill, 0.05 * k, { taper: 0.2 });
    for (let i = 0; i < 9; i++) {
      const u = 0.35 + i * 0.07;
      const q: C2 = [2.85 * k + (3.7 - 2.85) * k * u, -1.45 * k + (0.6 + 1.45) * k * u];
      G.burin(c, S, [q, [q[0] - 0.28 * k, q[1] + 0.05 * k]], 0.025 * k, { taper: 0.4 });
      G.burin(c, S, [q, [q[0] + 0.24 * k, q[1] - 0.08 * k]], 0.025 * k, { taper: 0.4 });
    }
  };
}

// ---------------------------------------------------------------- build
export async function buildStage(book: GdBook, right: GdPage, left: GdPage): Promise<Stage> {
  printFloor(right);
  drawEmblem(book, left);
  // the movable arm on the emblem: pinned at the big automaton's shoulder
  const armK = 5.4 / 5.4;
  const armPiece = book.piece(4.4 * armK, 2.6 * armK, { px: 110, draw: (c, S) => {
    c.save();
    c.translate(S.s(-1.9 * armK) * 0, 0);
    c.restore();
    // the part's local frame: its pin at (−1.9, 0.75) of the piece's centre
    c.save();
    c.translate(S.x(-1.9 * armK) - S.x(0), S.y(0.75 * armK) - S.y(0));
    armDraw(armK)(c, S);
    c.restore();
  }, cut: (c, S) => {
    c.save();
    c.translate(S.x(-1.9 * armK) - S.x(0), S.y(0.75 * armK) - S.y(0));
    const k = armK;
    G.burin(c, S, [[0, 0], [1.3 * k, -0.95 * k], [2.7 * k, -1.25 * k]], 0.5 * k, { taper: 0, ink: '#fff' });
    c.beginPath();
    c.arc(S.x(0), S.y(0), S.s(0.42 * k), 0, Math.PI * 2);
    c.arc(S.x(2.8 * k), S.y(-1.25 * k), S.s(0.32 * k), 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    G.burin(c, S, [[2.85 * k, -1.45 * k], [3.3 * k, -0.5 * k], [3.7 * k, 0.6 * k]], 0.55 * k, { taper: 0.1, ink: '#fff' });
    c.restore();
  } });
  const armRoot = left.mount(-3.6 + 0.9, -2.6 + 2.6, 0.04);
  const arm = new THREE.Group();
  armRoot.add(arm);
  const armGeo = new THREE.PlaneGeometry(4.4 * armK, 2.6 * armK);
  armGeo.translate(1.9 * armK, -0.75 * armK, 0);
  for (const [mat] of [[armPiece.front], [armPiece.back]] as const) {
    const m = new THREE.Mesh(armGeo, mat);
    m.castShadow = m.receiveShadow = true;
    arm.add(m);
  }
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8913a, roughness: 0.35, metalness: 0.9 }));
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
      G.washPath(c, S, G.rectPts(-B.w / 2, -B.h / 2, B.w / 2, B.h / 2 - 1.6), GD.vermilion, { alpha: 0.32, stray: 0.1, seed: 61 });
      const r = 5.2 * STAGE.dial.scale + 0.5;
      G.washPath(c, S, G.ellipsePts(STAGE.dial.x, STAGE.dial.y - B.h / 2, r, r, 48), '#E9DFC6', { alpha: 0.3, stray: 0.08, seed: 62 });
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
    paint: (c, S) => {
      G.washPath(c, S, G.rectPts(-P.w / 2, -P.h / 2, P.w / 2, P.h / 2), GD.verdigris, { alpha: 0.28, stray: 0.1, seed: 63 });
      for (const sx of [-1, 1]) G.washPath(c, S, G.rectPts(sx * P.openW / 2 - (sx > 0 ? 2.4 : 0), -P.h / 2, sx * P.openW / 2 + (sx > 0 ? 0 : 2.4), -P.h / 2 + P.openH), GD.vermilion, { alpha: 0.5, stray: 0.1, seed: 64 + sx });
    },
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
        G.washPath(c, S, G.rectPts(x - 1.2, -AU.h / 2, x + 1.2, -AU.h / 2 + 1.0), col, { alpha: 0.35, stray: 0.1, seed: 70 + i });
      }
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
    book.adopt(f.group);
    return f;
  });

  // the four slips: printed, azurite-washed paper banderoles hanging on brass pins
  const SL = STAGE.slip;
  const slips = D_ALCH.stage.slips.map((text, k) => {
    const pc = book.piece(SL.w, SL.h, {
      px: 120,
      draw: slipDraw(text, k),
      paint: (c, S) => G.washPath(c, S, slipShape(SL.w, SL.h), GD.azurite, { alpha: 0.42, stray: 0.08, seed: 80 + k }),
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
    pinned.position.set(STAGE.slips[k][0], STAGE.slips[k][1], 0.05);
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
      for (const s of T.slogans) dial.turn(s.key - 0.15, s.key + 0.55, s.to);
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
      left.note(D_ALCH.answer.notes[3], { x: -8.2, y: -7.5, w: 16.4, h: 2.4 }, { t0: T.fix - 0.1, t1: T.youEnd + 0.1, size: 0.56, lines: 2, align: 'center', id: 'gold/alch/emblem-note' });
    },
    update(t: number) {
      const T = this.times!;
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
          S.pinned.children[0].position.y = drop * 2.6;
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
