import * as THREE from 'three';
import { GdBook, INKC, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, bboxOf, washPath, borderRules, stipple, type P } from '../../../heroes/gd-print.ts';
import { E_FINAL } from '../copy.ts';
import { GD } from '../palette.ts';
import { cloud } from './e-art.ts';

/**
 * THE BROTHER'S BACKDROP (builder E; the final's left page, printed in red ink): his town, the road to the King's
 * castle and, in the sky, his VISION OF PLENTY (the period's cloud-bordered vision): the town at a long table of
 * bread, and a physician at a sickbed holding a flask to the light. A cloud bank (IF I GO) covers the vision; it slides up on
 * "feed" and the sick man (a piece on a rivet) sits up on "cure"; on "hope" the clouds close again.
 *
 *   drawLeftBackdrop(c, S)          the backdrop's print (S: the backdrop piece, cm round its centre)
 *   const v = buildVision(book, hinge, B)   the cloud bank and the sick man on the backdrop's hinge frame
 *   v.set(open 0..1, sit 0..1)
 */

const RED = INKC.red;
/** red ink prints lighter than black: its lines are cut heavier */
const W = 1.8;
/**
 * THE VISION IS THE ONE THING IN FULL COLOUR (sweep 8, lens "simplistic"; it was pale red on pale ochre): the backdrop
 * is a monochrome red print, and when the clouds slide away the vision shows in black ink, hand-coloured (VISION_WASH),
 * its glory in gold leaf: what he is going for looks like the most beautiful thing in the book
 */
const VINK = INKC.black;
const VW = 1.2;
const VISION_WASH = {
  glory: { color: '#F2CE7E', alpha: 0.72 },
  coats: [GD.vermilion, GD.azurite, GD.verdigris, '#B9772E', GD.vermilion, GD.azurite],
  coat: 0.72,
  flesh: { color: '#E8B48C', alpha: 0.55 },
  bread: { color: '#C4812F', alpha: 0.8 },
  cloth: { color: '#FBF3DE', alpha: 0.5 },
  blanket: { color: GD.vermilion, alpha: 0.6 },
  curtain: { color: GD.verdigris, alpha: 0.65 },
  gown: { color: GD.azurite, alpha: 0.72 },
};
/** the cloud bank slides up into a slit along the backdrop's top border (hinge-frame cm below the top edge): it is cut
 *  there (clipped), so it never stands in the air over the backdrop (a pink slab floating in the dark, 186.9-190) */
const BANK_SLIT = 0.34;
/** the vision (backdrop cm): centre and radii */
export const VISION = { x: -0.3, y: 2.25, rx: 6.9, ry: 2.65 };
/** how far the cloud bank slides up to show the vision (cm) */
const SLIDE = 6.3;
/** the sickbed (backdrop cm): its left post and its mattress top */
const BED = { x0: 1.55, x1: 4.6, top: 1.25 };

function knock(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, pts));
  c.restore();
}
const h = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** one diner behind the table: shoulders, a shaded head, a cap or coif, an arm raised with bread or a cup */
function diner(c: CanvasRenderingContext2D, S: Scale, x: number, base: number, s: number, k: number) {
  const W = VW;
  const face = k % 2 ? 1 : -1;
  const sh = base + 0.85 * s;
  const torso: P[] = smooth([[x - 0.44 * s, base], [x + 0.44 * s, base], [x + 0.36 * s, base + 0.5 * s], [x + 0.28 * s, sh], [x + 0.1 * s, sh + 0.1 * s], [x - 0.1 * s, sh + 0.1 * s], [x - 0.28 * s, sh], [x - 0.36 * s, base + 0.5 * s]], true, 5);
  knock(c, S, torso);
  hatch(c, S, pathCm(S, torso), { box: bboxOf(torso), gap: 0.045 * s, angle: Math.PI / 2 + 0.08 * face, tone: (xx) => 0.25 + 0.55 * Math.max(0, (xx - x) / (0.42 * s) + 0.25), cross: 0.62, ink: VINK });
  outline(c, S, torso, 0.028 * s * W, { ink: VINK });
  // the head: stippled, lit at its upper left
  const hx = x + 0.03 * face * s, hy = sh + 0.32 * s;
  const head = ellipsePts(hx, hy, 0.2 * s, 0.24 * s, 22);
  knock(c, S, head);
  stipple(c, S, pathCm(S, head), { box: bboxOf(head), gap: 0.035 * s, r: 0.011 * s, tone: (xx, yy) => 0.15 + 0.9 * Math.max(0, (xx - hx) / (0.2 * s) - (yy - hy) / (0.24 * s) + 0.1), seed: k, ink: VINK });
  outline(c, S, head, 0.022 * s * W, { ink: VINK });
  // features on the side it faces: an eye, the nose's edge, the mouth open (eating, laughing)
  c.save();
  c.fillStyle = RED;
  c.beginPath();
  c.arc(S.x(hx + 0.08 * face * s), S.y(hy + 0.04 * s), S.s(0.022 * s), 0, Math.PI * 2);
  c.fill();
  c.restore();
  burin(c, S, [[hx + 0.17 * face * s, hy + 0.02 * s], [hx + 0.21 * face * s, hy - 0.06 * s], [hx + 0.16 * face * s, hy - 0.07 * s]], 0.016 * s * W, { taper: 0.2, ink: VINK });
  burin(c, S, [[hx + 0.08 * face * s, hy - 0.13 * s], [hx + 0.16 * face * s, hy - 0.12 * s]], 0.02 * s * W, { taper: 0.3, ink: VINK });
  // a cap, a coif or a hood
  const kind = k % 4;
  if (kind === 0) {
    const coif: P[] = smooth([[hx - 0.24 * s, hy - 0.05 * s], [hx - 0.22 * s, hy + 0.2 * s], [hx, hy + 0.32 * s], [hx + 0.22 * s, hy + 0.2 * s], [hx + 0.24 * s, hy - 0.05 * s]], false, 6);
    burin(c, S, coif, 0.03 * s * W, { taper: 0.1, ink: VINK });
  } else if (kind === 1) {
    const cap = ellipsePts(hx, hy + 0.22 * s, 0.28 * s, 0.09 * s, 18);
    knock(c, S, cap);
    hatch(c, S, pathCm(S, cap), { box: bboxOf(cap), gap: 0.03 * s, angle: 0.2, tone: () => 0.75, cross: 0.6, ink: VINK });
    outline(c, S, cap, 0.02 * s * W, { ink: VINK });
  } else if (kind === 2) {
    const hood: P[] = smooth([[hx - 0.3 * s, hy - 0.3 * s], [hx - 0.27 * s, hy + 0.15 * s], [hx - 0.05 * s, hy + 0.36 * s], [hx + 0.2 * s, hy + 0.3 * s], [hx + 0.1 * s, hy + 0.2 * s], [hx - 0.15 * s, hy + 0.05 * s]], true, 6);
    hatch(c, S, pathCm(S, hood), { box: bboxOf(hood), gap: 0.03 * s, angle: 1.2, tone: () => 0.7, cross: 0.6, ink: VINK });
    outline(c, S, hood, 0.02 * s * W, { ink: VINK });
  } else for (let j = -2; j <= 2; j++) burin(c, S, [[hx + j * 0.06 * s, hy + 0.2 * s], [hx + j * 0.08 * s, hy + 0.28 * s]], 0.018 * s * W, { taper: 0.4, ink: VINK });
  // an arm raised with bread or a cup: a sleeve (upper arm and forearm, hatched along their length) and a hand
  const sx = x + 0.26 * face * s, sy = sh - 0.04 * s;
  const ex = x + 0.5 * face * s, ey = sh + 0.22 * s;
  const hx2 = x + 0.46 * face * s, hy2 = sh + 0.6 * s;
  const limb = (ax: number, ay: number, bx: number, by: number, w0: number, w1: number) => {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const q: P[] = [[ax + nx * w0, ay + ny * w0], [bx + nx * w1, by + ny * w1], [bx - nx * w1, by - ny * w1], [ax - nx * w0, ay - ny * w0]];
    knock(c, S, q);
    hatch(c, S, pathCm(S, q), { box: bboxOf(q), gap: 0.03 * s, angle: Math.atan2(dy, dx), tone: (px, py) => 0.3 + 0.5 * Math.max(0, ((px - ax) * nx + (py - ay) * ny) / w0 * -face * 0.5 + 0.4), cross: 2, ink: VINK });
    outline(c, S, q, 0.016 * s * W, { ink: VINK });
  };
  limb(sx, sy, ex, ey, 0.085 * s, 0.07 * s);
  limb(ex, ey, hx2, hy2, 0.07 * s, 0.05 * s);
  const hand = ellipsePts(hx2, hy2 + 0.03 * s, 0.06 * s, 0.07 * s, 10);
  knock(c, S, hand);
  outline(c, S, hand, 0.014 * s * W, { ink: VINK });
  if (k % 3 === 0) {
    const loaf = ellipsePts(hx2, hy2 + 0.15 * s, 0.17 * s, 0.11 * s, 14, 0.4 * face);
    knock(c, S, loaf);
    hatch(c, S, pathCm(S, loaf), { box: bboxOf(loaf), gap: 0.028 * s, angle: 0.5, tone: (xx) => 0.2 + 0.5 * Math.max(0, (xx - hx2) / (0.17 * s) + 0.3), cross: 2, ink: VINK });
    outline(c, S, loaf, 0.018 * s * W, { ink: VINK });
  } else {
    const cup: P[] = [[hx2 - 0.09 * s, hy2 + 0.3 * s], [hx2 + 0.09 * s, hy2 + 0.3 * s], [hx2 + 0.06 * s, hy2 + 0.08 * s], [hx2 - 0.06 * s, hy2 + 0.08 * s]];
    knock(c, S, cup);
    hatch(c, S, pathCm(S, cup), { box: bboxOf(cup), gap: 0.025 * s, angle: Math.PI / 2, tone: () => 0.6, cross: 2, ink: VINK });
    outline(c, S, cup, 0.018 * s * W, { ink: VINK });
  }
}

/** the vision: an oval glory of rays, the feast (left) and the sickroom (right) */
function drawVision(c: CanvasRenderingContext2D, S: Scale) {
  const W = VW;
  const V = VISION;
  const oval = ellipsePts(V.x, V.y, V.rx, V.ry, 72);
  knock(c, S, oval);
  // a glory: fine rays from the centre, a ring of short rays round the rim
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    burin(c, S, [[V.x + Math.cos(a) * V.rx * 0.82, V.y + Math.sin(a) * V.ry * 0.82], [V.x + Math.cos(a) * V.rx * 0.99, V.y + Math.sin(a) * V.ry * 0.99]], 0.03 * W, { taper: 0.4, ink: INKC.gold });
  }
  // the floor of the vision: a plank floor in perspective
  const fl = V.y - 1.65;
  for (let i = 0; i < 4; i++) burin(c, S, [[V.x - V.rx * 0.8, fl - i * 0.12], [V.x + V.rx * 0.8, fl - i * 0.12]], 0.012 * W, { taper: 0.1, ink: VINK });
  // the feast (left): six diners behind a long table with a cloth; loaves, a fish on its dish, a jug
  const tx0 = V.x - 5.6, tx1 = V.x + 1.2, top = V.y - 0.62;
  const s = 0.98;
  [0, 1, 2, 3, 4, 5].forEach((k) => diner(c, S, tx0 + 0.6 + k * ((tx1 - tx0 - 1.2) / 5), top - 0.05, s * (k === 2 || k === 4 ? 0.82 : 1), k));
  const cloth: P[] = [[tx0, top], [tx1, top], [tx1 + 0.12, fl + 0.08], [tx0 - 0.12, fl + 0.08]];
  knock(c, S, cloth);
  // the cloth's folds: vertical lines that swell in the folds' shadows
  for (let x = tx0 + 0.05; x < tx1; x += 0.11) {
    const u = Math.sin(x * 4.2) * 0.5 + 0.5;
    burin(c, S, [[x, top - 0.12], [x - 0.02, fl + 0.12]], 0.012 + 0.03 * u, { taper: 0.15, ink: VINK });
  }
  burin(c, S, [[tx0, top], [tx1, top]], 0.035 * W, { taper: 0, ink: VINK });
  outline(c, S, cloth, 0.025 * W, { ink: VINK });
  // on the table
  for (let i = 0; i < 6; i++) {
    const lx = tx0 + 0.45 + i * 1.12;
    const loaf = ellipsePts(lx, top + 0.18, 0.3, 0.17, 18);
    knock(c, S, loaf);
    hatch(c, S, pathCm(S, loaf), { box: bboxOf(loaf), gap: 0.032, angle: 0.3, tone: (x, y) => 0.15 + 0.6 * Math.max(0, (x - lx) / 0.3 - (y - top - 0.18) / 0.17 + 0.2), cross: 0.75, ink: VINK });
    outline(c, S, loaf, 0.022 * W, { ink: VINK });
    for (const d of [-0.1, 0.06]) burin(c, S, [[lx + d - 0.06, top + 0.27], [lx + d + 0.04, top + 0.12]], 0.016 * W, { taper: 0.3, ink: VINK });
  }
  {
    // a fish on a dish in the middle
    const fx = (tx0 + tx1) / 2 + 0.55, fy = top + 0.16;
    outline(c, S, ellipsePts(fx, fy - 0.05, 0.55, 0.12, 24), 0.02 * W, { ink: VINK });
    const fish: P[] = [[fx - 0.42, fy + 0.02], [fx - 0.1, fy + 0.16], [fx + 0.25, fy + 0.04], [fx + 0.45, fy + 0.16], [fx + 0.45, fy - 0.06], [fx + 0.25, fy], [fx - 0.1, fy - 0.08]];
    knock(c, S, fish);
    hatch(c, S, pathCm(S, fish), { box: bboxOf(fish), gap: 0.03, angle: 0.9, tone: () => 0.45, cross: 0.4, ink: VINK });
    outline(c, S, fish, 0.018 * W, { ink: VINK });
  }
  // the sickroom (right): a canopied bed, a curtain, the physician holding the flask to the light
  const { x0, x1, top: mt } = BED;
  const postTop = mt + 1.75;
  for (const px of [x0, x1]) burin(c, S, [[px, fl + 0.05], [px, postTop]], 0.07 * W * 0.7, { taper: 0, ink: VINK });
  const canopy: P[] = [[x0 - 0.15, postTop], [x1 + 0.15, postTop], [x1 + 0.15, postTop - 0.32], [x0 - 0.15, postTop - 0.32]];
  knock(c, S, canopy);
  hatch(c, S, pathCm(S, canopy), { box: bboxOf(canopy), gap: 0.035, angle: Math.PI / 2, tone: () => 0.55, cross: 0.6, ink: VINK });
  outline(c, S, canopy, 0.022 * W, { ink: VINK });
  for (let x = x0; x < x1; x += 0.3) burin(c, S, [[x, postTop - 0.32], [x + 0.15, postTop - 0.47], [x + 0.3, postTop - 0.32]], 0.02 * W, { taper: 0.05, ink: VINK });
  const curtain: P[] = smooth([[x0 - 0.1, postTop - 0.32], [x0 + 0.6, postTop - 0.32], [x0 + 0.4, mt + 0.4], [x0 + 0.2, fl + 0.3], [x0 - 0.1, fl + 0.3]], true, 6);
  knock(c, S, curtain);
  hatch(c, S, pathCm(S, curtain), { box: bboxOf(curtain), gap: 0.035, kind: 'flow', guide: [[x0, postTop], [x0 + 0.3, mt + 0.4], [x0 + 0.1, fl]], tone: (x) => 0.35 + 0.4 * Math.max(0, (x - x0) / 0.6), cross: 0.65, ink: VINK });
  outline(c, S, curtain, 0.02 * W, { ink: VINK });
  const blanket: P[] = [[x0 + 0.5, mt], [x1, mt], [x1, fl + 0.35], [x0 + 0.5, fl + 0.35]];
  knock(c, S, blanket);
  hatch(c, S, pathCm(S, blanket), { box: bboxOf(blanket), gap: 0.04, angle: 0.75, tone: () => 0.42, cross: 0.6, ink: VINK });
  outline(c, S, blanket, 0.022 * W, { ink: VINK });
  outline(c, S, ellipsePts(x1 - 0.45, mt + 0.12, 0.42, 0.16, 16), 0.02 * W, { ink: VINK });
  // the physician: a long gown, a tall hat, his arm up holding a round flask to the light
  const px = x1 + 0.95, pb = fl + 0.05;
  const gown: P[] = [[px - 0.5, pb], [px + 0.5, pb], [px + 0.28, pb + 1.8], [px - 0.28, pb + 1.8]];
  knock(c, S, gown);
  hatch(c, S, pathCm(S, gown), { box: bboxOf(gown), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.35 + 0.5 * Math.max(0, (x - px) / 0.5 + 0.2), cross: 0.6, ink: VINK });
  outline(c, S, gown, 0.025 * W, { ink: VINK });
  const ph = ellipsePts(px, pb + 2.1, 0.2, 0.25, 18);
  knock(c, S, ph);
  stipple(c, S, pathCm(S, ph), { box: bboxOf(ph), gap: 0.035, r: 0.011, tone: (x) => 0.2 + 0.8 * Math.max(0, (x - px) / 0.2), seed: 3, ink: VINK });
  outline(c, S, ph, 0.02 * W, { ink: VINK });
  const hat: P[] = [[px - 0.24, pb + 2.3], [px + 0.24, pb + 2.3], [px + 0.18, pb + 2.85], [px - 0.18, pb + 2.85]];
  knock(c, S, hat);
  hatch(c, S, pathCm(S, hat), { box: bboxOf(hat), gap: 0.03, angle: Math.PI / 2, tone: () => 0.8, cross: 0.6, ink: VINK });
  outline(c, S, hat, 0.02 * W, { ink: VINK });
  burin(c, S, [[px - 0.22, pb + 1.65], [px - 0.55, pb + 2.0], [px - 0.45, pb + 2.45]], 0.1, { taper: 0.08, ink: VINK });
  const flask = ellipsePts(px - 0.45, pb + 2.62, 0.17, 0.17, 16);
  knock(c, S, flask);
  outline(c, S, flask, 0.022 * W, { ink: VINK });
  burin(c, S, [[px - 0.45, pb + 2.78], [px - 0.45, pb + 2.98]], 0.05, { taper: 0, ink: VINK });
  hatch(c, S, pathCm(S, ellipsePts(px - 0.45, pb + 2.56, 0.14, 0.08, 12)), { box: { x0: px - 0.6, y0: pb + 2.45, x1: px - 0.3, y1: pb + 2.65 }, gap: 0.025, angle: 0, tone: () => 0.6, cross: 2, ink: VINK });
  outline(c, S, oval, 0.05 * W, { ink: VINK });
}

/** the brother's backdrop (red): sky, hills, his town, the road to the King's castle, the vision of plenty */
export function drawLeftBackdrop(c: CanvasRenderingContext2D, S: Scale, B: { w: number; h: number }) {
  const x0 = -B.w / 2 + 0.3, x1 = B.w / 2 - 0.3, y0 = -B.h / 2 + 0.3, y1 = B.h / 2 - 0.3;
  // the sky: level lines, closer and heavier toward the top
  for (let y = -0.6; y < y1 - 0.15; y += 0.085) {
    const k = (y + 0.6) / (y1 + 0.45);
    burin(c, S, [[x0 + 0.25, y], [x1 - 0.25, y]], (0.012 + 0.03 * k) * W * 0.8, { taper: 0.02, ink: RED });
  }
  // hills on the horizon, the King's castle on the far right hill
  const ridge: P[] = Array.from({ length: 60 }, (_, i) => {
    const x = x0 + 0.2 + ((x1 - x0 - 0.4) * i) / 59;
    return [x, -1.3 + 0.55 * Math.sin(x * 0.42 + 1) + 0.9 * Math.exp(-(((x - 6.7) / 2.0) ** 2))];
  });
  const land: P[] = [...ridge, [x1 - 0.2, y0 + 0.2], [x0 + 0.2, y0 + 0.2]];
  knock(c, S, land);
  hatch(c, S, pathCm(S, land), { box: bboxOf(land), gap: 0.075, angle: 0.08, tone: (x, y) => 0.38 + 0.15 * Math.sin(x * 0.8) * Math.cos(y * 1.3) + 0.15 * (y < -3 ? 1 : 0), cross: 0.7, ink: RED });
  burin(c, S, ridge, 0.04 * W, { taper: 0.02, ink: RED });
  // the castle
  const cx = 6.7, cy = 0.15;
  const parts = [rectPts(cx - 0.85, cy - 0.2, cx + 0.85, cy + 1.5), rectPts(cx - 1.5, cy - 0.2, cx - 0.85, cy + 2.05), rectPts(cx + 0.85, cy - 0.2, cx + 1.5, cy + 2.05)];
  for (const q of parts) {
    knock(c, S, q);
    hatch(c, S, pathCm(S, q), { box: bboxOf(q), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.35 + 0.5 * Math.max(0, (x - cx) / 1.5), cross: 0.6, ink: RED });
    outline(c, S, q, 0.03 * W, { ink: RED });
    for (let x = q[0][0]; x < q[1][0] - 0.1; x += 0.3) burin(c, S, [[x + 0.07, q[2][1]], [x + 0.07, q[2][1] + 0.18]], 0.12, { taper: 0, ink: RED });
  }
  for (const tx of [cx - 1.175, cx + 1.175]) {
    const cone: P[] = [[tx - 0.42, cy + 2.25], [tx + 0.42, cy + 2.25], [tx, cy + 3.1]];
    knock(c, S, cone);
    hatch(c, S, pathCm(S, cone), { box: bboxOf(cone), gap: 0.045, angle: Math.PI / 2, tone: (x) => 0.4 + 0.5 * Math.max(0, (x - tx) / 0.42), cross: 2, ink: RED });
    outline(c, S, cone, 0.03 * W, { ink: RED });
  }
  burin(c, S, [[cx, cy + 1.5], [cx, cy + 3.3]], 0.04 * W, { taper: 0, ink: RED });
  outline(c, S, [[cx, cy + 3.25], [cx + 1.05, cy + 3.05], [cx + 0.85, cy + 2.78], [cx + 1.1, cy + 2.55], [cx, cy + 2.65]], 0.025 * W, { ink: RED });
  c.fillStyle = INKC.gold;
  c.fill(pathCm(S, ellipsePts(cx + 0.5, cy + 2.93, 0.17, 0.11, 12)));
  // the road from the foreground winding back to the castle gate
  const roadL: P[] = smooth([[-3.2, y0 + 0.25], [0.2, -3.4], [3.2, -2.3], [5.3, -1.2], [cx - 0.1, cy - 0.15]], false, 10);
  const roadR: P[] = smooth([[2.2, y0 + 0.25], [3.4, -3.4], [4.6, -2.3], [5.9, -1.3], [cx + 0.2, cy - 0.15]], false, 10);
  const roadPoly: P[] = [...roadL, ...roadR.slice().reverse()];
  knock(c, S, roadPoly);
  hatch(c, S, pathCm(S, roadPoly), { box: bboxOf(roadPoly), gap: 0.1, angle: 0.0, tone: () => 0.12, cross: 2, ink: RED });
  burin(c, S, roadL, 0.04 * W, { taper: 0.05, ink: RED });
  burin(c, S, roadR, 0.04 * W, { taper: 0.05, ink: RED });
  // the brother's town on the left: houses and the church spire
  for (let i = 0; i < 10; i++) {
    const hx = -8.6 + i * 0.72 + 0.2 * Math.sin(i * 3), hy = -3.6 + 0.45 * Math.sin(i * 1.7);
    const hw = 0.62 + 0.2 * h(i, 1), hh = 0.55 + 0.3 * h(i, 2);
    const house: P[] = [[hx - hw / 2, hy], [hx + hw / 2, hy], [hx + hw / 2, hy + hh], [hx, hy + hh + 0.45], [hx - hw / 2, hy + hh]];
    knock(c, S, house);
    hatch(c, S, pathCm(S, house), { box: bboxOf(house), gap: 0.045, angle: Math.PI / 2, tone: (x) => 0.3 + 0.5 * Math.max(0, (x - hx) / hw + 0.3), cross: 0.65, ink: RED });
    outline(c, S, house, 0.025 * W, { ink: RED });
    burin(c, S, [[hx - 0.05, hy], [hx - 0.05, hy + 0.25]], 0.08, { taper: 0, ink: RED });
  }
  const spire: P[] = [[-5.4, -3.3], [-4.8, -3.3], [-4.8, -1.7], [-5.1, -0.3], [-5.4, -1.7]];
  knock(c, S, spire);
  hatch(c, S, pathCm(S, spire), { box: bboxOf(spire), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.35 + 0.5 * Math.max(0, (x + 5.1) / 0.3), cross: 0.7, ink: RED });
  outline(c, S, spire, 0.025 * W, { ink: RED });
  drawVision(c, S);
  borderRules(c, S, { x0, y0, x1, y1 }, { w: 0.08, gap: 0.16, ink: RED });
}

/** the left backdrop's hand-colour */
export function paintLeftBackdrop(c: CanvasRenderingContext2D, S: Scale, B: { w: number; h: number }) {
  washPath(c, S, rectPts(-B.w / 2 + 0.4, -0.8, B.w / 2 - 0.4, B.h / 2 - 0.4), '#9DB6D8', { alpha: 0.32, stray: 0.2 });
  washPath(c, S, rectPts(-B.w / 2 + 0.4, -B.h / 2 + 0.4, B.w / 2 - 0.4, -0.9), GD.verdigris, { alpha: 0.35, stray: 0.25, seed: 2 });
  const V = VISION, VW_ = VISION_WASH;
  washPath(c, S, ellipsePts(V.x, V.y, V.rx, V.ry, 48), VW_.glory.color, { alpha: VW_.glory.alpha, stray: 0.1, seed: 5 });
  // the feast: every coat its own pigment, faces, loaves (positions as drawVision's)
  const tx0 = V.x - 5.6, tx1 = V.x + 1.2, top = V.y - 0.62, sz = 0.98;
  VW_.coats.forEach((col, k) => {
    const s = sz * (k === 2 || k === 4 ? 0.82 : 1);
    const x = tx0 + 0.6 + k * ((tx1 - tx0 - 1.2) / 5), base = top - 0.05, sh = base + 0.85 * s;
    washPath(c, S, [[x - 0.44 * s, base], [x + 0.44 * s, base], [x + 0.36 * s, base + 0.5 * s], [x + 0.28 * s, sh], [x - 0.28 * s, sh], [x - 0.36 * s, base + 0.5 * s]], col, { alpha: VW_.coat, stray: 0.04, seed: 40 + k });
    const face = k % 2 ? 1 : -1;
    washPath(c, S, ellipsePts(x + 0.03 * face * s, sh + 0.32 * s, 0.2 * s, 0.24 * s, 16), VW_.flesh.color, { alpha: VW_.flesh.alpha, stray: 0.02, seed: 50 + k });
  });
  washPath(c, S, rectPts(tx0, top - (V.y - 1.65 - top) * -1, tx1, top), VW_.cloth.color, { alpha: VW_.cloth.alpha, stray: 0.03, seed: 60 });
  for (let i = 0; i < 6; i++) washPath(c, S, ellipsePts(tx0 + 0.45 + i * 1.12, top + 0.18, 0.3, 0.17, 12), VW_.bread.color, { alpha: VW_.bread.alpha, stray: 0.02, seed: 61 + i });
  // the sickroom
  const { x0, x1, top: mt } = BED;
  const fl = V.y - 1.65;
  washPath(c, S, [[x0 + 0.5, mt], [x1, mt], [x1, fl + 0.35], [x0 + 0.5, fl + 0.35]], VW_.blanket.color, { alpha: VW_.blanket.alpha, stray: 0.03, seed: 70 });
  washPath(c, S, [[x0 - 0.1, mt + 1.43], [x0 + 0.6, mt + 1.43], [x0 + 0.4, mt + 0.4], [x0 + 0.2, fl + 0.3], [x0 - 0.1, fl + 0.3]], VW_.curtain.color, { alpha: VW_.curtain.alpha, stray: 0.03, seed: 71 });
  const px = x1 + 0.95, pb = fl + 0.05;
  washPath(c, S, [[px - 0.5, pb], [px + 0.5, pb], [px + 0.28, pb + 1.8], [px - 0.28, pb + 1.8]], VW_.gown.color, { alpha: VW_.gown.alpha, stray: 0.03, seed: 72 });
  washPath(c, S, ellipsePts(px, pb + 2.1, 0.2, 0.25, 14), VW_.flesh.color, { alpha: VW_.flesh.alpha, stray: 0.02, seed: 73 });
}

// ---------------------------------------------------------------- the cloud bank and the sick man
/** a cloud bank's outline (cm round its centre): billows all round */
function bankPts(w: number, hh: number, seed: number): P[] {
  const pts: P[] = [];
  const n = 120;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ex = Math.cos(a), ey = Math.sin(a);
    const sq = Math.pow(Math.abs(ex) ** 3 + Math.abs(ey) ** 3, -1 / 3);
    const bump = 1 + 0.11 * Math.abs(Math.sin(a * 6 + seed)) + 0.05 * Math.sin(a * 11 + seed * 2);
    pts.push([ex * (w / 2) * sq * bump * 0.9, ey * (hh / 2) * sq * bump * 0.86]);
  }
  return pts;
}

export interface Vision {
  set(open: number, sit: number): void;
}

/** the cloud bank and the sick man, on the backdrop's hinge frame (its y runs 0 … B.h from the base) */
export function buildVision(book: GdBook, hinge: THREE.Group, B: { w: number; h: number }): Vision {
  const V = VISION;
  // the cloud bank: one paper panel lying over the vision; it slides up in its slits (a period sliding movable) to
  // reveal the vision, and back down on "hope". It stays in the backdrop's plane (no face turned to the candle)
  const cw = V.rx * 2 + 1.0, chh = V.ry * 2 + 1.1;
  const pts = bankPts(cw, chh, 3);
  const pc = book.piece(cw, chh, {
    px: 90,
    seed: 61,
    draw: (c, S) => {
      cloud(c, S, pts, { ink: RED, tone: 0.92, seed: 2 });
      // billows inside: rows of scallops, each hatched under
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 6 - r; k++) {
          const cx = -cw / 2 + 1.3 + (k + r * 0.5) * ((cw - 2.6) / (5 - r * 0.5)), cy = -chh * 0.28 + r * chh * 0.22;
          const arc: P[] = Array.from({ length: 16 }, (_, i) => [cx + Math.cos(Math.PI * (0.05 + 0.9 * (i / 15))) * 0.95, cy + Math.sin(Math.PI * (0.05 + 0.9 * (i / 15))) * 0.55] as P);
          burin(c, S, arc, 0.045 * W, { taper: 0.3, ink: RED });
          for (let j = 1; j <= 4; j++) burin(c, S, [[cx - 0.85 + j * 0.05, cy - j * 0.07], [cx + 0.85 - j * 0.05, cy - j * 0.07]], 0.02 * W, { taper: 0.4, ink: RED });
        }
      // a banderole across the cloud: IF I GO (what lies behind it is his reason)
      const bw = 5.0, bh = 1.0, by = 0.25;
      const band = rectPts(-bw / 2, by - bh / 2, bw / 2, by + bh / 2);
      knock(c, S, band);
      outline(c, S, band, 0.03 * W, { ink: RED });
      for (const sg of [-1, 1]) {
        const ex = (sg * bw) / 2;
        const tail: P[] = [[ex, by + bh / 2], [ex + sg * 0.8, by + bh * 0.3], [ex + sg * 0.48, by], [ex + sg * 0.8, by - bh * 0.45], [ex, by - bh / 2]];
        knock(c, S, tail);
        hatch(c, S, pathCm(S, tail), { box: bboxOf(tail), gap: 0.05, angle: 0.6, tone: () => 0.65, cross: 0.4, ink: RED });
        outline(c, S, tail, 0.025 * W, { ink: RED });
      }
      setType(c, S, E_FINAL.cloud, { x: -bw / 2 + 0.15, y: by + bh / 2 - 0.08, w: bw - 0.3, h: bh - 0.16 }, { id: 'gold/final/cloud', caps: true, size: 0.46, min: 0.12, weight: 720, tracking: 0.2, lines: 1, ink: RED });
    },
    paint: (c, S) => washPath(c, S, pts, '#C9D3E2', { alpha: 0.45, stray: 0.08 }),
    cut: (c, S) => {
      c.fillStyle = '#fff';
      c.fill(pathCm(S, pts));
    },
  });
  const bank = new THREE.Group();
  {
    const geo = new THREE.PlaneGeometry(cw, chh);
    for (const m of [new THREE.Mesh(geo, pc.front), new THREE.Mesh(geo, pc.back)]) {
      m.castShadow = m.receiveShadow = true;
      if (pc.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: pc.cutT, alphaTest: 0.5 });
      bank.add(m);
    }
  }
  const bankY = V.y + B.h / 2;
  bank.position.set(V.x, bankY, 0.06);
  hinge.add(bank);
  // the slit along the top border (BANK_SLIT): the bank's cut there, in the hinge's frame as the backdrop stands up
  book.cin.renderer.localClippingEnabled = true;
  const slit = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  bank.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    (m.material as THREE.Material).clippingPlanes = [slit];
    (m.material as THREE.Material).clipShadows = true;
    if (m.customDepthMaterial) m.customDepthMaterial.clippingPlanes = [slit];
  });
  const slitP = new THREE.Vector3(), slitN = new THREE.Vector3();
  // the sick man on his rivet: lying along +x from his hip, he sits up (rotates about the rivet)
  const sick = book.piece(2.4, 1.1, {
    px: 130,
    draw: (c, S) => {
      const T = { ...S, x: (x: number) => S.x(x - 1.1) };
      const torso: P[] = [[0, -0.22], [1.2, -0.24], [1.25, 0.24], [0, 0.26]];
      knock(c, T, torso);
      hatch(c, T, pathCm(T, torso), { box: bboxOf(torso), gap: 0.035, angle: 0, tone: (_x, y) => 0.3 + 0.5 * Math.max(0, -y / 0.24 + 0.2), cross: 2, ink: VINK });
      outline(c, T, torso, 0.04, { ink: VINK });
      const hd = ellipsePts(1.52, 0.02, 0.24, 0.22, 18);
      knock(c, T, hd);
      stipple(c, T, pathCm(T, hd), { box: bboxOf(hd), gap: 0.03, r: 0.012, tone: (x, y) => 0.2 + 0.7 * Math.max(0, (x - 1.52) / 0.24 - (y - 0.02) / 0.22), seed: 5, ink: VINK });
      outline(c, T, hd, 0.035, { ink: VINK });
      // a nightcap, an arm thrown up in joy
      const cap: P[] = [[1.4, 0.17], [1.66, 0.22], [2.05, 0.5], [1.95, 0.32], [1.62, 0.05]];
      knock(c, T, cap);
      hatch(c, T, pathCm(T, cap), { box: bboxOf(cap), gap: 0.03, angle: 0.6, tone: () => 0.5, cross: 2, ink: VINK });
      outline(c, T, cap, 0.03, { ink: VINK });
      burin(c, T, [[0.95, 0.2], [1.25, 0.5], [1.35, 0.85]], 0.11, { taper: 0.1, ink: VINK });
    },
    paint: (c, S) => {
      const T = { ...S, x: (x: number) => S.x(x - 1.1) };
      washPath(c, T, [[0, -0.22], [1.2, -0.24], [1.25, 0.24], [0, 0.26]], '#E8E2D2', { alpha: 0.6 });
      washPath(c, T, ellipsePts(1.52, 0.02, 0.24, 0.22, 14), VISION_WASH.flesh.color, { alpha: VISION_WASH.flesh.alpha });
      washPath(c, T, [[1.4, 0.17], [1.66, 0.22], [2.05, 0.5], [1.95, 0.32], [1.62, 0.05]], GD.vermilion, { alpha: 0.7 });
    },
    cut: (c, S) => {
      const T = { ...S, x: (x: number) => S.x(x - 1.1) };
      c.fillStyle = '#fff';
      c.fill(pathCm(T, [[-0.05, -0.3], [1.3, -0.32], [1.8, -0.25], [2.1, 0.55], [1.45, 0.95], [1.2, 0.35], [-0.05, 0.32]]));
    },
  });
  const pivot = new THREE.Group();
  pivot.position.set(BED.x0 + 0.55, BED.top + 0.12 + B.h / 2, 0.045);
  {
    const geo = new THREE.PlaneGeometry(2.4, 1.1);
    geo.translate(1.1, 0, 0);
    for (const m of [new THREE.Mesh(geo, sick.front), new THREE.Mesh(geo, sick.back)]) {
      m.castShadow = true;
      if (sick.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: sick.cutT, alphaTest: 0.5 });
      pivot.add(m);
    }
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0xb08a40, metalness: 0.8, roughness: 0.35 }));
    rivet.rotation.x = Math.PI / 2;
    rivet.position.z = 0.02;
    pivot.add(rivet);
  }
  hinge.add(pivot);
  book.adopt(pivot);
  return {
    set(open: number, sit: number) {
      // up out of the way, with a little sway as paper does in its slits
      bank.position.y = bankY + SLIDE * open;
      bank.rotation.z = 0.025 * Math.sin(Math.PI * open);
      hinge.updateWorldMatrix(true, false);
      slitP.set(0, B.h - BANK_SLIT, 0).applyMatrix4(hinge.matrixWorld);
      slitN.set(0, -1, 0).transformDirection(hinge.matrixWorld);
      slit.setFromNormalAndCoplanarPoint(slitN, slitP);
      // the sick man lies a little sunk in his bed until he sits up
      pivot.rotation.z = 1.1 * sit;
    },
  };
}
