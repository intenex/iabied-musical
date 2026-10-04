import * as THREE from 'three';
import { GdBook, INKC, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, bboxOf, washPath, borderRules, stipple, type P } from '../../../heroes/gd-print.ts';
import { E_FINAL } from '../copy.ts';
import { GD } from '../palette.ts';
import { cloud } from './e-art.ts';

/**
 * THE BROTHER'S BACKDROP (builder E; the final's left page, printed in red ink): his town, the road to the King's
 * castle and, in the sky, his VISION OF PLENTY (the period's cloud-bordered vision): the town at a long table of
 * bread, and a physician at a sickbed holding a flask to the light. Two cloud doors cover the vision; they part on
 * "feed" and the sick man (a piece on a rivet) sits up on "cure"; on "hope" the clouds close again.
 *
 *   drawLeftBackdrop(c, S)          the backdrop's print (S: the backdrop piece, cm round its centre)
 *   const v = buildVision(book, hinge, B)   the cloud doors and the sick man on the backdrop's hinge frame
 *   v.set(open 0..1, sit 0..1)
 */

const RED = INKC.red;
/** red ink prints lighter than black: its lines are cut heavier */
const W = 1.8;
/** the vision (backdrop cm): centre and radii */
export const VISION = { x: -0.3, y: 2.25, rx: 6.9, ry: 2.65 };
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
  const face = k % 2 ? 1 : -1;
  const sh = base + 0.85 * s;
  const torso: P[] = [[x - 0.42 * s, base], [x + 0.42 * s, base], [x + 0.3 * s, sh], [x + 0.12 * s, sh + 0.08 * s], [x - 0.12 * s, sh + 0.08 * s], [x - 0.3 * s, sh]];
  knock(c, S, torso);
  hatch(c, S, pathCm(S, torso), { box: bboxOf(torso), gap: 0.045 * s, angle: Math.PI / 2 + 0.08 * face, tone: (xx) => 0.25 + 0.55 * Math.max(0, (xx - x) / (0.42 * s) + 0.25), cross: 0.62, ink: RED });
  outline(c, S, torso, 0.028 * s * W, { ink: RED });
  // the head: stippled, lit at its upper left
  const hx = x + 0.03 * face * s, hy = sh + 0.32 * s;
  const head = ellipsePts(hx, hy, 0.2 * s, 0.24 * s, 22);
  knock(c, S, head);
  stipple(c, S, pathCm(S, head), { box: bboxOf(head), gap: 0.035 * s, r: 0.011 * s, tone: (xx, yy) => 0.15 + 0.9 * Math.max(0, (xx - hx) / (0.2 * s) - (yy - hy) / (0.24 * s) + 0.1), seed: k, ink: RED });
  outline(c, S, head, 0.022 * s * W, { ink: RED });
  // features on the side it faces: an eye, the nose's edge, the mouth open (eating, laughing)
  c.save();
  c.fillStyle = RED;
  c.beginPath();
  c.arc(S.x(hx + 0.08 * face * s), S.y(hy + 0.04 * s), S.s(0.022 * s), 0, Math.PI * 2);
  c.fill();
  c.restore();
  burin(c, S, [[hx + 0.17 * face * s, hy + 0.02 * s], [hx + 0.21 * face * s, hy - 0.06 * s], [hx + 0.16 * face * s, hy - 0.07 * s]], 0.016 * s * W, { taper: 0.2, ink: RED });
  burin(c, S, [[hx + 0.08 * face * s, hy - 0.13 * s], [hx + 0.16 * face * s, hy - 0.12 * s]], 0.02 * s * W, { taper: 0.3, ink: RED });
  // a cap, a coif or a hood
  const kind = k % 4;
  if (kind === 0) {
    const coif: P[] = smooth([[hx - 0.24 * s, hy - 0.05 * s], [hx - 0.22 * s, hy + 0.2 * s], [hx, hy + 0.32 * s], [hx + 0.22 * s, hy + 0.2 * s], [hx + 0.24 * s, hy - 0.05 * s]], false, 6);
    burin(c, S, coif, 0.03 * s * W, { taper: 0.1, ink: RED });
  } else if (kind === 1) {
    const cap = ellipsePts(hx, hy + 0.22 * s, 0.28 * s, 0.09 * s, 18);
    knock(c, S, cap);
    hatch(c, S, pathCm(S, cap), { box: bboxOf(cap), gap: 0.03 * s, angle: 0.2, tone: () => 0.75, cross: 0.6, ink: RED });
    outline(c, S, cap, 0.02 * s * W, { ink: RED });
  } else if (kind === 2) {
    const hood: P[] = smooth([[hx - 0.3 * s, hy - 0.3 * s], [hx - 0.27 * s, hy + 0.15 * s], [hx - 0.05 * s, hy + 0.36 * s], [hx + 0.2 * s, hy + 0.3 * s], [hx + 0.1 * s, hy + 0.2 * s], [hx - 0.15 * s, hy + 0.05 * s]], true, 6);
    hatch(c, S, pathCm(S, hood), { box: bboxOf(hood), gap: 0.03 * s, angle: 1.2, tone: () => 0.7, cross: 0.6, ink: RED });
    outline(c, S, hood, 0.02 * s * W, { ink: RED });
  } else for (let j = -2; j <= 2; j++) burin(c, S, [[hx + j * 0.06 * s, hy + 0.2 * s], [hx + j * 0.08 * s, hy + 0.28 * s]], 0.018 * s * W, { taper: 0.4, ink: RED });
  // an arm raised with bread or a cup
  const sx = x + 0.28 * face * s, sy = sh - 0.05 * s;
  const ex = x + 0.5 * face * s, ey = sh + 0.25 * s, hx2 = x + 0.48 * face * s, hy2 = sh + 0.62 * s;
  burin(c, S, [[sx, sy], [ex, ey], [hx2, hy2]], 0.11 * s, { taper: 0.08, ink: RED });
  if (k % 3 === 0) {
    const loaf = ellipsePts(hx2, hy2 + 0.1 * s, 0.17 * s, 0.11 * s, 14, 0.4 * face);
    knock(c, S, loaf);
    hatch(c, S, pathCm(S, loaf), { box: bboxOf(loaf), gap: 0.028 * s, angle: 0.5, tone: (xx) => 0.2 + 0.5 * Math.max(0, (xx - hx2) / (0.17 * s) + 0.3), cross: 2, ink: RED });
    outline(c, S, loaf, 0.018 * s * W, { ink: RED });
  } else {
    const cup: P[] = [[hx2 - 0.09 * s, hy2 + 0.22 * s], [hx2 + 0.09 * s, hy2 + 0.22 * s], [hx2 + 0.06 * s, hy2], [hx2 - 0.06 * s, hy2]];
    knock(c, S, cup);
    hatch(c, S, pathCm(S, cup), { box: bboxOf(cup), gap: 0.025 * s, angle: Math.PI / 2, tone: () => 0.6, cross: 2, ink: RED });
    outline(c, S, cup, 0.018 * s * W, { ink: RED });
  }
}

/** the vision: an oval glory of rays, the feast (left) and the sickroom (right) */
function drawVision(c: CanvasRenderingContext2D, S: Scale) {
  const V = VISION;
  const oval = ellipsePts(V.x, V.y, V.rx, V.ry, 72);
  knock(c, S, oval);
  // a glory: fine rays from the centre, a ring of short rays round the rim
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    burin(c, S, [[V.x + Math.cos(a) * V.rx * 0.82, V.y + Math.sin(a) * V.ry * 0.82], [V.x + Math.cos(a) * V.rx * 0.99, V.y + Math.sin(a) * V.ry * 0.99]], 0.022 * W, { taper: 0.4, ink: RED });
  }
  // the floor of the vision: a plank floor in perspective
  const fl = V.y - 1.65;
  for (let i = 0; i < 4; i++) burin(c, S, [[V.x - V.rx * 0.8, fl - i * 0.12], [V.x + V.rx * 0.8, fl - i * 0.12]], 0.012 * W, { taper: 0.1, ink: RED });
  // the feast (left): six diners behind a long table with a cloth; loaves, a fish on its dish, a jug
  const tx0 = V.x - 5.6, tx1 = V.x + 1.2, top = V.y - 0.62;
  const s = 0.98;
  [0, 1, 2, 3, 4, 5].forEach((k) => diner(c, S, tx0 + 0.6 + k * ((tx1 - tx0 - 1.2) / 5), top - 0.05, s * (k === 2 || k === 4 ? 0.82 : 1), k));
  const cloth: P[] = [[tx0, top], [tx1, top], [tx1 + 0.12, fl + 0.08], [tx0 - 0.12, fl + 0.08]];
  knock(c, S, cloth);
  // the cloth's folds: vertical lines that swell in the folds' shadows
  for (let x = tx0 + 0.05; x < tx1; x += 0.11) {
    const u = Math.sin(x * 4.2) * 0.5 + 0.5;
    burin(c, S, [[x, top - 0.12], [x - 0.02, fl + 0.12]], 0.012 + 0.03 * u, { taper: 0.15, ink: RED });
  }
  burin(c, S, [[tx0, top], [tx1, top]], 0.035 * W, { taper: 0, ink: RED });
  outline(c, S, cloth, 0.025 * W, { ink: RED });
  // on the table
  for (let i = 0; i < 6; i++) {
    const lx = tx0 + 0.45 + i * 1.12;
    const loaf = ellipsePts(lx, top + 0.18, 0.3, 0.17, 18);
    knock(c, S, loaf);
    hatch(c, S, pathCm(S, loaf), { box: bboxOf(loaf), gap: 0.032, angle: 0.3, tone: (x, y) => 0.15 + 0.6 * Math.max(0, (x - lx) / 0.3 - (y - top - 0.18) / 0.17 + 0.2), cross: 0.75, ink: RED });
    outline(c, S, loaf, 0.022 * W, { ink: RED });
    for (const d of [-0.1, 0.06]) burin(c, S, [[lx + d - 0.06, top + 0.27], [lx + d + 0.04, top + 0.12]], 0.016 * W, { taper: 0.3, ink: RED });
  }
  {
    // a fish on a dish in the middle
    const fx = (tx0 + tx1) / 2 + 0.55, fy = top + 0.16;
    outline(c, S, ellipsePts(fx, fy - 0.05, 0.55, 0.12, 24), 0.02 * W, { ink: RED });
    const fish: P[] = [[fx - 0.42, fy + 0.02], [fx - 0.1, fy + 0.16], [fx + 0.25, fy + 0.04], [fx + 0.45, fy + 0.16], [fx + 0.45, fy - 0.06], [fx + 0.25, fy], [fx - 0.1, fy - 0.08]];
    knock(c, S, fish);
    hatch(c, S, pathCm(S, fish), { box: bboxOf(fish), gap: 0.03, angle: 0.9, tone: () => 0.45, cross: 0.4, ink: RED });
    outline(c, S, fish, 0.018 * W, { ink: RED });
  }
  setType(c, S, E_FINAL.fed, { x: tx0, y: fl - 0.12, w: tx1 - tx0, h: 0.62 }, { id: 'gold/final/fed', italic: true, size: 0.4, weight: 600, lines: 1, ink: RED });
  // the sickroom (right): a canopied bed, a curtain, the physician holding the flask to the light
  const { x0, x1, top: mt } = BED;
  const postTop = mt + 1.75;
  for (const px of [x0, x1]) burin(c, S, [[px, fl + 0.05], [px, postTop]], 0.07 * W * 0.7, { taper: 0, ink: RED });
  const canopy: P[] = [[x0 - 0.15, postTop], [x1 + 0.15, postTop], [x1 + 0.15, postTop - 0.32], [x0 - 0.15, postTop - 0.32]];
  knock(c, S, canopy);
  hatch(c, S, pathCm(S, canopy), { box: bboxOf(canopy), gap: 0.035, angle: Math.PI / 2, tone: () => 0.55, cross: 0.6, ink: RED });
  outline(c, S, canopy, 0.022 * W, { ink: RED });
  for (let x = x0; x < x1; x += 0.3) burin(c, S, [[x, postTop - 0.32], [x + 0.15, postTop - 0.47], [x + 0.3, postTop - 0.32]], 0.02 * W, { taper: 0.05, ink: RED });
  const curtain: P[] = smooth([[x0 - 0.1, postTop - 0.32], [x0 + 0.6, postTop - 0.32], [x0 + 0.4, mt + 0.4], [x0 + 0.2, fl + 0.3], [x0 - 0.1, fl + 0.3]], true, 6);
  knock(c, S, curtain);
  hatch(c, S, pathCm(S, curtain), { box: bboxOf(curtain), gap: 0.035, kind: 'flow', guide: [[x0, postTop], [x0 + 0.3, mt + 0.4], [x0 + 0.1, fl]], tone: (x) => 0.35 + 0.4 * Math.max(0, (x - x0) / 0.6), cross: 0.65, ink: RED });
  outline(c, S, curtain, 0.02 * W, { ink: RED });
  const blanket: P[] = [[x0 + 0.5, mt], [x1, mt], [x1, fl + 0.35], [x0 + 0.5, fl + 0.35]];
  knock(c, S, blanket);
  hatch(c, S, pathCm(S, blanket), { box: bboxOf(blanket), gap: 0.04, angle: 0.75, tone: () => 0.42, cross: 0.6, ink: RED });
  outline(c, S, blanket, 0.022 * W, { ink: RED });
  outline(c, S, ellipsePts(x1 - 0.45, mt + 0.12, 0.42, 0.16, 16), 0.02 * W, { ink: RED });
  // the physician: a long gown, a tall hat, his arm up holding a round flask to the light
  const px = x1 + 0.95, pb = fl + 0.05;
  const gown: P[] = [[px - 0.5, pb], [px + 0.5, pb], [px + 0.28, pb + 1.8], [px - 0.28, pb + 1.8]];
  knock(c, S, gown);
  hatch(c, S, pathCm(S, gown), { box: bboxOf(gown), gap: 0.04, angle: Math.PI / 2, tone: (x) => 0.35 + 0.5 * Math.max(0, (x - px) / 0.5 + 0.2), cross: 0.6, ink: RED });
  outline(c, S, gown, 0.025 * W, { ink: RED });
  const ph = ellipsePts(px, pb + 2.1, 0.2, 0.25, 18);
  knock(c, S, ph);
  stipple(c, S, pathCm(S, ph), { box: bboxOf(ph), gap: 0.035, r: 0.011, tone: (x) => 0.2 + 0.8 * Math.max(0, (x - px) / 0.2), seed: 3, ink: RED });
  outline(c, S, ph, 0.02 * W, { ink: RED });
  const hat: P[] = [[px - 0.24, pb + 2.3], [px + 0.24, pb + 2.3], [px + 0.18, pb + 2.85], [px - 0.18, pb + 2.85]];
  knock(c, S, hat);
  hatch(c, S, pathCm(S, hat), { box: bboxOf(hat), gap: 0.03, angle: Math.PI / 2, tone: () => 0.8, cross: 0.6, ink: RED });
  outline(c, S, hat, 0.02 * W, { ink: RED });
  burin(c, S, [[px - 0.22, pb + 1.65], [px - 0.55, pb + 2.0], [px - 0.45, pb + 2.45]], 0.1, { taper: 0.08, ink: RED });
  const flask = ellipsePts(px - 0.45, pb + 2.62, 0.17, 0.17, 16);
  knock(c, S, flask);
  outline(c, S, flask, 0.022 * W, { ink: RED });
  burin(c, S, [[px - 0.45, pb + 2.78], [px - 0.45, pb + 2.98]], 0.05, { taper: 0, ink: RED });
  hatch(c, S, pathCm(S, ellipsePts(px - 0.45, pb + 2.56, 0.14, 0.08, 12)), { box: { x0: px - 0.6, y0: pb + 2.45, x1: px - 0.3, y1: pb + 2.65 }, gap: 0.025, angle: 0, tone: () => 0.6, cross: 2, ink: RED });
  setType(c, S, E_FINAL.cured, { x: x0 - 0.3, y: fl - 0.12, w: x1 - x0 + 2.0, h: 0.62 }, { id: 'gold/final/cured', italic: true, size: 0.4, weight: 600, lines: 1, ink: RED });
  outline(c, S, oval, 0.05 * W, { ink: RED });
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
  // over the vision, a little banner: IF I GO
  const by = VISION.y + VISION.ry + 0.62, bw = 3.8, bh = 0.72;
  const band = rectPts(VISION.x - bw / 2, by - bh / 2, VISION.x + bw / 2, by + bh / 2);
  knock(c, S, band);
  outline(c, S, band, 0.03 * W, { ink: RED });
  for (const s of [-1, 1]) {
    const ex = VISION.x + (s * bw) / 2;
    const tail: P[] = [[ex, by + bh / 2], [ex + s * 0.7, by + bh * 0.3], [ex + s * 0.42, by], [ex + s * 0.7, by - bh * 0.45], [ex, by - bh / 2]];
    hatch(c, S, pathCm(S, tail), { box: bboxOf(tail), gap: 0.05, angle: 0.6, tone: () => 0.65, cross: 0.4, ink: RED });
    outline(c, S, tail, 0.025 * W, { ink: RED });
  }
  setType(c, S, E_FINAL.cloud, { x: VISION.x - bw / 2 + 0.15, y: by + bh / 2 - 0.06, w: bw - 0.3, h: bh - 0.12 }, { id: 'gold/final/cloud', caps: true, size: 0.42, weight: 720, tracking: 0.24, lines: 1, ink: RED });
  borderRules(c, S, { x0, y0, x1, y1 }, { w: 0.08, gap: 0.16, ink: RED });
}

/** the left backdrop's hand-colour */
export function paintLeftBackdrop(c: CanvasRenderingContext2D, S: Scale, B: { w: number; h: number }) {
  washPath(c, S, rectPts(-B.w / 2 + 0.4, -0.8, B.w / 2 - 0.4, B.h / 2 - 0.4), '#9DB6D8', { alpha: 0.32, stray: 0.2 });
  washPath(c, S, rectPts(-B.w / 2 + 0.4, -B.h / 2 + 0.4, B.w / 2 - 0.4, -0.9), GD.verdigris, { alpha: 0.35, stray: 0.25, seed: 2 });
  washPath(c, S, ellipsePts(VISION.x, VISION.y, VISION.rx, VISION.ry, 40), GD.ochre, { alpha: 0.45, stray: 0.15, seed: 5 });
}

// ---------------------------------------------------------------- the cloud doors and the sick man
/** a cloud door (door-local cm: hinge at x = 0, it spans 0 … w (dir = +1) or −w … 0 (dir = −1)) */
function doorPts(w: number, hh: number, dir: number, seed: number): P[] {
  const pts: P[] = [];
  const n = 90;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const ex = Math.cos(a), ey = Math.sin(a);
    // a rounded box with scalloped edges (billows), squarer at the hinge
    const sq = Math.pow(Math.abs(ex) ** 4 + Math.abs(ey) ** 4, -0.25);
    const bump = 1 + 0.07 * Math.abs(Math.sin(a * 7 + seed)) + 0.04 * Math.sin(a * 13 + seed * 2);
    pts.push([dir * (w / 2 + ex * (w / 2) * sq * bump * 0.98), ey * (hh / 2) * sq * bump * 0.96]);
  }
  return pts;
}

export interface Vision {
  set(open: number, sit: number): void;
}

/** the two cloud doors and the sick man, on the backdrop's hinge frame (its y runs 0 … B.h from the base) */
export function buildVision(book: GdBook, hinge: THREE.Group, B: { w: number; h: number }): Vision {
  const V = VISION;
  const dw = V.rx + 0.45, dh = V.ry * 2 + 0.9;
  const doors: THREE.Group[] = [];
  for (const dir of [1, -1]) {
    const pts = doorPts(dw, dh, dir, dir > 0 ? 1 : 4);
    const pc = book.piece(dw, dh, {
      px: 90,
      seed: dir > 0 ? 61 : 62,
      draw: (c, S) => {
        const T = { ...S, x: (x: number) => S.x(x - (dir * dw) / 2) };
        cloud(c, T, pts, { ink: RED, tone: 0.95, seed: dir });
        // billows inside: a few inner scallops
        for (let k = 0; k < 5; k++) {
          const cx = dir * (dw * (0.2 + 0.15 * k)), cy = -dh * 0.15 + (k % 2) * dh * 0.25;
          const arc: P[] = Array.from({ length: 14 }, (_, i) => [cx + Math.cos(Math.PI * (0.1 + 0.8 * (i / 13))) * 0.9, cy + Math.sin(Math.PI * (0.1 + 0.8 * (i / 13))) * 0.5] as P);
          burin(c, T, arc, 0.04 * W, { taper: 0.3, ink: RED });
        }
      },
      paint: (c, S) => washPath(c, { ...S, x: (x: number) => S.x(x - (dir * dw) / 2) }, pts, '#C9D3E2', { alpha: 0.45, stray: 0.08 }),
      // the door's back is engraved too (seen once it swings open): the same clouds, mirrored
      back: (c, S) => {
        const T = { ...S, x: (x: number) => S.x(-(x - (dir * dw) / 2)) };
        cloud(c, T, pts, { ink: RED, tone: 0.8, seed: dir + 5 });
      },
      cut: (c, S) => {
        c.fillStyle = '#fff';
        c.fill(pathCm({ ...S, x: (x: number) => S.x(x - (dir * dw) / 2) }, pts));
      },
    });
    const door = new THREE.Group();
    // hinged at the vision's outer ends; they meet a little past the middle (overlapping)
    door.position.set(V.x - dir * (V.rx + 0.3) + dir * 0.15, V.y + B.h / 2, dir > 0 ? 0.05 : 0.07);
    const geo = new THREE.PlaneGeometry(dw, dh);
    geo.translate((dir * dw) / 2, 0, 0);
    for (const m of [new THREE.Mesh(geo, pc.front), new THREE.Mesh(geo, pc.back)]) {
      m.castShadow = m.receiveShadow = true;
      if (pc.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: pc.cutT, alphaTest: 0.5 });
      door.add(m);
    }
    hinge.add(door);
    doors.push(door);
  }
  // the sick man on his rivet: lying along +x from his hip, he sits up (rotates about the rivet)
  const sick = book.piece(2.4, 1.1, {
    px: 130,
    draw: (c, S) => {
      const T = { ...S, x: (x: number) => S.x(x - 1.1) };
      const torso: P[] = [[0, -0.22], [1.2, -0.24], [1.25, 0.24], [0, 0.26]];
      knock(c, T, torso);
      hatch(c, T, pathCm(T, torso), { box: bboxOf(torso), gap: 0.035, angle: 0, tone: (_x, y) => 0.3 + 0.5 * Math.max(0, -y / 0.24 + 0.2), cross: 2, ink: RED });
      outline(c, T, torso, 0.04, { ink: RED });
      const hd = ellipsePts(1.52, 0.02, 0.24, 0.22, 18);
      knock(c, T, hd);
      stipple(c, T, pathCm(T, hd), { box: bboxOf(hd), gap: 0.03, r: 0.012, tone: (x, y) => 0.2 + 0.7 * Math.max(0, (x - 1.52) / 0.24 - (y - 0.02) / 0.22), seed: 5, ink: RED });
      outline(c, T, hd, 0.035, { ink: RED });
      // a nightcap, an arm thrown up in joy
      const cap: P[] = [[1.4, 0.17], [1.66, 0.22], [2.05, 0.5], [1.95, 0.32], [1.62, 0.05]];
      knock(c, T, cap);
      hatch(c, T, pathCm(T, cap), { box: bboxOf(cap), gap: 0.03, angle: 0.6, tone: () => 0.5, cross: 2, ink: RED });
      outline(c, T, cap, 0.03, { ink: RED });
      burin(c, T, [[0.95, 0.2], [1.25, 0.5], [1.35, 0.85]], 0.11, { taper: 0.1, ink: RED });
    },
    paint: (c, S) => washPath(c, { ...S, x: (x: number) => S.x(x - 1.1) }, [[0, -0.22], [1.2, -0.24], [1.25, 0.24], [0, 0.26]], '#E8E2D2', { alpha: 0.6 }),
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
      const a = 1.55 * open;
      doors[0].rotation.y = -a;
      doors[1].rotation.y = a;
      // the sick man lies a little sunk in his bed until he sits up
      pivot.rotation.z = 1.1 * sit;
    },
  };
}
