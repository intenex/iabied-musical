import * as THREE from 'three';
import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, setType, stipple, rectPts, bboxOf, washPath, borderRules, fleuron, type P } from '../../../heroes/gd-print.ts';
import { GdDial, GdProtons } from '../../../heroes/gd-crucible.ts';
import { GdFigure } from '../../../heroes/gd-figures.ts';
import { drawDream, paintDreamMini } from './b-dream.ts';
import { GD } from '../palette.ts';
import { CH1, CH2 } from '../copy.ts';

/**
 * THE ROADS TO THE KING'S CITY (builder B; ch2). A hand-coloured engraved map across the spread, the period's own
 * kind (a strapwork title cartouche, a scale of leagues, molehill hills, little tree-forests, a river, towns as
 * clusters of roofs round a church): roads run from every town to the King's walled city. The brother walks his
 * road out of "our Towne" (gd-c's figure on a slit along the road), and on the other roads the other towns'
 * alchemists walk too: a race. A cloud-shaped slip pasted over the map lifts to show his dream in miniature (the
 * emblem again). Where a map would have its compass rose, his HOW GOLD IT LOOKS dial: he steers by it, and it creeps
 * on to SO CLOSE; the PROTONS slip beside it still reads 82.
 *
 *   const r = await buildRoad(book, 'road', { portrait })   r.brother, r.rivals, r.dial, r.protons, r.vision, r.left, r.right
 *   r.update(t, { walk: (i) => 0..1 })                        walkers along their roads (0 at home … 1 as far as they get)
 *   ROAD (spread cm: X −22…22, gutter 0; left page x = X + 11, right page x = X − 11)
 * Words: copy.ts › CH2 (SETUP).
 */

const G = 11;
/** spread X → page side + page x */
export const at = (X: number) => (X < 0 ? { side: -1 as const, x: X + G } : { side: 1 as const, x: X - G });
const shiftS = (S: Scale, dx: number): Scale => ({ ...S, x: (x: number) => S.x(x + dx) });

export const ROAD = {
  plate: { x0: -20.2, x1: 20.2, y0: -12.2, y1: 12.6 },
  capital: [13.6, 5.0] as P,
  home: [-15.4, -6.6] as P,
  /** the dial in the map's corner (spread cm), the PROTONS slip beside it */
  dial: [14.0, -6.2] as P,
  protons: [5.6, -7.6] as P,
  /** the vision slip (spread cm centre, size) */
  vision: { X: -12.8, Y: 5.6, w: 7.4, h: 5.0 },
  /** the reader's note, written in the open sky of the map over the rivals' roads (spread cm box) */
  note: { x0: 0.6, y0: 10.0, x1: 12.0, y1: 12.0 },
};

/**
 * THE KING'S CITY stands up off the map (sweep 7, defect 7: the map read as a pale flat page; the race's goal now
 * stands as a pop-up in the map's own manner, a town drawn in elevation, cut out and stood on its fold). Two cards:
 * the walls with their gate and round towers in front, the towers, spires and the keep with the King's banner behind
 * (spread cm: X the centre; y each card's fold line; w, h). Lying flat they lie head-up the page: the back card's fold
 * sits behind where the flat walls reach, and both clear the rivals' last steps (X 10.1) by 1 cm or more.
 * CITY_FOLD: before the leaf turns they fold flat, the back card `back` s before the turn, the walls `front` s
 * before, each over `dur` s.
 */
export const CITY = { X: 13.9, front: { y: 4.4, w: 5.6, h: 1.8 }, back: { y: 7.1, w: 5.0, h: 6.2 } };
export const CITY_FOLD = { back: 0.62, front: 0.5, dur: 0.42 };

/** the walls (card cm, centred; base at -h/2): curtain wall, merlons, two round towers, the gate */
function cityWallsShape(w: number, h: number): P[][] {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2;
  const tw = 0.62, wallH = 1.15, towH = 1.52, mer = 0.24;
  const out: P[][] = [rectPts(x0 + tw * 0.5, y0, x1 - tw * 0.5, y0 + wallH)];
  for (let x = x0 + tw + 0.08; x + 0.22 < x1 - tw; x += 0.4) out.push(rectPts(x, y0 + wallH - 0.02, x + 0.22, y0 + wallH + mer));
  for (const cx of [x0 + tw / 2, x1 - tw / 2]) {
    out.push(rectPts(cx - tw / 2, y0, cx + tw / 2, y0 + towH));
    for (const k of [-1, 0, 1]) out.push(rectPts(cx + k * 0.22 - 0.08, y0 + towH - 0.02, cx + k * 0.22 + 0.08, y0 + towH + mer));
  }
  return out;
}
function cityWalls(w: number, h: number) {
  const y0 = -h / 2;
  const parts = cityWallsShape(w, h);
  const gate: P[] = [[-0.42, y0], [-0.42, y0 + 0.55], ...smooth([[-0.42, y0 + 0.55], [0, y0 + 0.88], [0.42, y0 + 0.55]], false, 6), [0.42, y0]];
  return {
    draw: (c: CanvasRenderingContext2D, S: Scale) => {
      for (const pt of parts) {
        paper(c, S, pt);
        hatch(c, S, pathCm(S, pt), { box: bboxOf(pt), gap: 0.07, angle: 1.57, tone: (x) => 0.18 + 0.5 * ((x + w / 2) / w), cross: 2, third: 2 });
      }
      for (const pt of parts) outline(c, S, pt, 0.03);
      // the ashlar courses along the curtain wall
      for (let r = 1; r < 4; r++) line(c, S, [[-w / 2 + 0.62, y0 + r * 0.29], [w / 2 - 0.62, y0 + r * 0.29]], 0.016);
      // the gate: deep shadow under its arch, the portcullis's bars
      hatch(c, S, pathCm(S, gate), { box: bboxOf(gate), gap: 0.035, angle: 0.0, tone: () => 0.95, cross: 2, third: 2 });
      outline(c, S, gate, 0.04);
      for (let k = -2; k <= 2; k++) line(c, S, [[k * 0.16, y0 + 0.05], [k * 0.16, y0 + 0.62 + 0.18 * Math.cos(k * 0.6)]], 0.022);
      // arrow slits in the round towers
      for (const sx of [-1, 1]) line(c, S, [[sx * (w / 2 - 0.31), y0 + 0.55], [sx * (w / 2 - 0.31), y0 + 0.95]], 0.05);
    },
    paint: (c: CanvasRenderingContext2D, S: Scale) => {
      for (const pt of parts) washPath(c, S, pt, GD.ochre, { alpha: 0.42, stray: 0.06, seed: 71 });
      washPath(c, S, gate, GD.oak, { alpha: 0.5, stray: 0.03, seed: 72 });
    },
    cut: (c: CanvasRenderingContext2D, S: Scale) => {
      c.fillStyle = '#fff';
      for (const pt of parts) c.fill(pathCm(S, pt));
    },
  };
}
/** the towers behind the walls (card cm, centred; base at -h/2): four towers with spires, the roofs between, and
 *  the King's banner on the keep */
function cityTowersShape(w: number, h: number) {
  const y0 = -h / 2;
  const block: P[] = [[-w / 2 + 0.1, y0], [w / 2 - 0.1, y0], [w / 2 - 0.1, y0 + 1.25], ...[1.6, 0.6, -0.6, -1.6].flatMap((gx) => [[gx + 0.42, y0 + 1.25], [gx, y0 + 1.85], [gx - 0.42, y0 + 1.25]] as P[]), [-w / 2 + 0.1, y0 + 1.25]];
  const towers = ([[-1.75, 2.5], [-0.62, 3.35], [0.55, 4.25], [1.78, 2.85]] as [number, number][]).map(([tx, th]) => ({
    body: rectPts(tx - 0.34, y0, tx + 0.34, y0 + th),
    spire: [[tx - 0.46, y0 + th], [tx, y0 + th + 0.95], [tx + 0.46, y0 + th]] as P[],
    tx,
    th,
  }));
  const keep = towers[2];
  const poleTop = y0 + keep.th + 0.95 + 0.75;
  const pole: P[] = rectPts(keep.tx - 0.035, y0 + keep.th + 0.8, keep.tx + 0.035, poleTop);
  const flag: P[] = smooth([[keep.tx + 0.03, poleTop - 0.02], [keep.tx + 0.75, poleTop - 0.12], [keep.tx + 1.3, poleTop - 0.02], [keep.tx + 0.95, poleTop - 0.3], [keep.tx + 1.25, poleTop - 0.58], [keep.tx + 0.6, poleTop - 0.5], [keep.tx + 0.03, poleTop - 0.5]], true, 3);
  return { block, towers, pole, flag, y0 };
}
function cityTowers(w: number, h: number) {
  const Z = cityTowersShape(w, h);
  const all: P[][] = [Z.block, ...Z.towers.flatMap((t) => [t.body, t.spire]), Z.pole, Z.flag];
  return {
    draw: (c: CanvasRenderingContext2D, S: Scale) => {
      paper(c, S, Z.block);
      hatch(c, S, pathCm(S, Z.block), { box: bboxOf(Z.block), gap: 0.06, angle: 1.57, tone: (x, y) => 0.3 + 0.35 * ((x + w / 2) / w) + 0.15 * (1 - (y - Z.y0) / 1.9), cross: 2, third: 2 });
      outline(c, S, Z.block, 0.03);
      for (const t of Z.towers) {
        paper(c, S, t.body);
        hatch(c, S, pathCm(S, t.body), { box: bboxOf(t.body), gap: 0.06, angle: 1.57, tone: (x) => (x > t.tx ? 0.72 : 0.16), cross: 2, third: 2 });
        outline(c, S, t.body, 0.03);
        paper(c, S, t.spire);
        hatch(c, S, pathCm(S, t.spire), { box: bboxOf(t.spire), gap: 0.05, angle: 0.8, tone: (x) => (x > t.tx ? 0.75 : 0.35), cross: 2, third: 2 });
        outline(c, S, t.spire, 0.03);
        // a window or two, and the courses
        for (let k = 1; k * 0.9 < t.th - 0.3; k++) line(c, S, [[t.tx, Z.y0 + k * 0.9 + 0.1], [t.tx, Z.y0 + k * 0.9 + 0.38]], 0.06);
      }
      outline(c, S, Z.pole, 0.02);
      paper(c, S, Z.flag);
      outline(c, S, Z.flag, 0.025);
      hatch(c, S, pathCm(S, Z.flag), { box: bboxOf(Z.flag), gap: 0.05, angle: 0.3, tone: () => 0.25, cross: 2, third: 2 });
    },
    paint: (c: CanvasRenderingContext2D, S: Scale) => {
      washPath(c, S, Z.block, GD.ochre, { alpha: 0.34, stray: 0.05, seed: 81 });
      for (const t of Z.towers) {
        washPath(c, S, t.body, GD.ochre, { alpha: 0.4, stray: 0.05, seed: 82 + t.tx });
        washPath(c, S, t.spire, GD.vermilion, { alpha: 0.6, stray: 0.05, seed: 90 + t.tx });
      }
      washPath(c, S, Z.flag, GD.vermilion, { alpha: 0.75, stray: 0.04, seed: 99 });
    },
    cut: (c: CanvasRenderingContext2D, S: Scale) => {
      c.fillStyle = '#fff';
      for (const pt of all) c.fill(pathCm(S, pt));
    },
  };
}

/** the other towns (spread cm) */
const TOWNS: P[] = [[-11.5, 8.0], [-3.2, 9.6], [-5.6, -0.6], [3.0, 7.4], [2.6, -2.2], [-1.4, -8.6], [8.4, 8.4]];
/** a road from a town to the city: a gentle curve (spread cm) */
function roadPts(a: P, b: P, bend: number): P[] {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = Math.hypot(dx, dy) || 1;
  const c: P = [mx - (dy / l) * bend, my + (dx / l) * bend];
  const out: P[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    out.push([(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]]);
  }
  return out;
}
const HOME_ROAD = roadPts(ROAD.home, ROAD.capital, 2.4);
/** the bounds of the shires (spread cm; drawn dotted, coloured along their edges) */
const BOUNDS: P[][] = [
  smooth([[-20, -2.2], [-14, -3.4], [-9, -1.6], [-7.5, 3.6], [-8.6, 9.0], [-7.0, 12.5]], false, 10),
  smooth([[-7.6, 3.4], [-2.0, 5.6], [4.0, 5.0], [7.0, 7.8], [9.0, 12.5]], false, 10),
  // (sweep 8) it ends at the river: on to the map's edge it ran through the dial's ring and its names
  smooth([[-9.0, -1.8], [-4.0, -4.6], [2.0, -4.4], [6.0, -2.4], [8.8, 0.4]], false, 10),
];
const ROADS = TOWNS.map((t, i) => roadPts(t, ROAD.capital, (i % 2 ? 1 : -1) * (1.0 + 0.4 * i)));

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
function dense(pts: P[], n = 16): P[] {
  if (pts.length >= n) return pts;
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const m = Math.ceil(n / (pts.length - 1));
    for (let k = 0; k < m; k++) {
      const u = k / m;
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const line = (c: CanvasRenderingContext2D, S: Scale, pts: P[], w: number) => burin(c, S, dense(pts), w, { taper: 0.2 });
function paper(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, pts));
  c.restore();
}
/** the vision slip's verso (seen as it lifts toward the lens): how strongly the cloud shows through (0..1), the ink of the
 *  rules and fleurons, their inset from the slip's edge (cm), a light ochre wash so it reads as old laid paper, and the fleurons' height (cm) */
const SLIP_BACK = { through: 0.12, ink: 0.7, inset: 0.35, wash: 0.12, ornY: -0.1 };
/**
 * the slip's verso carries the emblem's motto (CH1.dreamMotto, ch1's dream page's own: WHAT THE GOLD WOULD BUY), set in
 * engraved caps near its hinge (`y`, `h`: its box's top and height, cm, reading upright once the slip lies flipped over its top hinge,
 * where it sits just above the miniature; `size`). Sweep 7, critic #3: lifted, the slip read as a blank cream card;
 * now it reads as the emblem's motto over its picture. In 16:9's M3 the frame's top edge cuts the flipped slip above
 * the motto (the motto and the fleurons stay whole); 9:16's M3 holds the whole slip.
 */
const SLIP_MOTTO = { y: -0.55, h: 1.25, size: 0.5 };
/** the miniature's ground under its glazes (a light ochre wash, alpha) */
const MINI = { ground: 0.12 };
/**
 * the river's course (spread cm). (sweep 8) It runs above the dial now, under THE KINGS CITIE's label: it ran through the
 * dial's ring, across its names (CLOSE!, A YELLOW SHEEN; 107-110).
 */
const RIVER_PTS: P[] = [[-20, 3.6], [-15, 2.2], [-9, 3.4], [-4, 1.6], [0.5, 3.0], [5, 1.0], [9, 0.55], [14, 0.4], [20, 0.1]];
/**
 * the map's title cartouche (spread cm). (sweep 9, critic #7) It lies wholly under the vision slip's lifted verso (the slip
 * is hinged at its top, Y 8.1, and lies back over 8.1-13.1, X -16.5 to -9.1): in one line across X -19.4 to -9.6 the
 * lifted slip, WHAT THE GOLD WOULD BUY, covered all but a stump, "THE ROA / with the" (103.6-106.7). Now the title is
 * whole until the slip lifts, then wholly under it. Keep it inside the slip's lifted box; its foot clears the town at
 * (-11.5, 8.0)
 */
const MAP_TITLE = { x0: -16.3, x1: -9.3, y0: 9.0, y1: 12.3 };
/** is (X, Y) clear of the map's big furniture (the dial, the slip, the title, the city, the vision)? */
function clearOf(X: number, Y: number, pad = 0.6) {
  const d = Math.hypot(X - ROAD.dial[0], Y - ROAD.dial[1]);
  if (d < 5.4 + pad) return false;
  if (Math.abs(X - ROAD.protons[0]) < 2.6 + pad && Math.abs(Y - (ROAD.protons[1] - 1.45)) < 3.0 + pad) return false;
  if (X < -9.5 + pad && Y > 9.0 - pad) return false;
  if (Math.hypot(X - ROAD.capital[0], Y - ROAD.capital[1]) < 4.2 + pad) return false;
  const V = ROAD.vision;
  if (Math.abs(X - V.X) < V.w / 2 + pad && Math.abs(Y - V.Y) < V.h / 2 + pad) return false;
  const N = ROAD.note;
  if (X > N.x0 - pad && X < N.x1 + pad && Y > N.y0 - pad && Y < N.y1 + pad) return false;
  return true;
}

/** a town: a cluster of little gabled roofs round a church spire */
function town(c: CanvasRenderingContext2D, S: Scale, X: number, Y: number, k: number, seed: number) {
  for (let i = 0; i < 7; i++) {
    const a = hash(seed + i) * Math.PI * 2, r = (0.3 + 0.6 * hash(seed * 3 + i)) * k;
    const x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r * 0.6;
    const w = 0.42 * k, h = 0.34 * k;
    const house: P[] = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x, y + h + w * 0.55], [x - w / 2, y + h]];
    paper(c, S, house);
    hatch(c, S, pathCm(S, house), { box: bboxOf(house), gap: 0.05, angle: 1.57, tone: () => 0.35, cross: 2, third: 2 });
    outline(c, S, house, 0.035);
    const roof: P[] = [[x, y + h + w * 0.55], [x + w / 2, y + h], [x + w / 2 + 0.06, y + h - 0.03], [x + 0.03, y + h + w * 0.6]];
    c.fill(pathCm(S, roof));
  }
  const tw: P[] = [[X - 0.12 * k, Y + 0.1], [X + 0.12 * k, Y + 0.1], [X + 0.12 * k, Y + 0.9 * k], [X, Y + 1.35 * k], [X - 0.12 * k, Y + 0.9 * k]];
  paper(c, S, tw);
  hatch(c, S, pathCm(S, tw), { box: bboxOf(tw), gap: 0.045, angle: 1.57, tone: (x) => (x > X ? 0.8 : 0.2), cross: 2, third: 2 });
  outline(c, S, tw, 0.035);
  line(c, S, [[X, Y + 1.35 * k], [X, Y + 1.6 * k]], 0.03);
}
/** the King's city's hill on the print (the city itself stands up off it: CITY, cityCards); the walls' footing is a
 *  ruled band where the front card's fold meets the hill */
function city(c: CanvasRenderingContext2D, S: Scale, X: number, Y: number) {
  const hill: P[] = smooth([[X - 4.0, Y - 2.2], [X - 2.4, Y - 0.6], [X, Y - 0.1], [X + 2.4, Y - 0.6], [X + 4.0, Y - 2.2]], false, 8);
  line(c, S, hill, 0.05);
  hatch(c, S, pathCm(S, [...hill, [X + 4.0, Y - 2.4], [X - 4.0, Y - 2.4]]), { box: { x0: X - 4, y0: Y - 2.4, x1: X + 4, y1: Y }, gap: 0.09, angle: 0.3, tone: (x) => 0.2 + 0.4 * Math.max(0, (x - X) / 4), cross: 2, third: 2 });
  // the ground inside the walls: cobbled lanes, ruled lightly (seen between the cards)
  const yard: P[] = rectPts(CITY.X - CITY.front.w / 2 + 0.2, CITY.front.y + 0.1, CITY.X + CITY.front.w / 2 - 0.2, CITY.back.y - 0.1);
  hatch(c, S, pathCm(S, yard), { box: bboxOf(yard), gap: 0.12, angle: 0.0, tone: () => 0.22, cross: 2, third: 2 });
  void X;
}
function molehill(c: CanvasRenderingContext2D, S: Scale, X: number, Y: number, k: number) {
  const pts: P[] = smooth([[X - 0.9 * k, Y], [X - 0.3 * k, Y + 0.55 * k], [X + 0.2 * k, Y + 0.62 * k], [X + 0.9 * k, Y]], false, 6);
  line(c, S, pts, 0.045);
  // the shaded slope away from the light: close strokes down the right side
  for (let i = 0; i < 8; i++) line(c, S, [[X + (0.02 + i * 0.1) * k, Y + 0.58 * k - i * 0.075 * k], [X + (0.14 + i * 0.1) * k, Y + 0.03]], 0.022);
  // its shadow on the ground
  line(c, S, [[X + 0.3 * k, Y - 0.06], [X + 1.3 * k, Y - 0.06]], 0.02);
}
function tree(c: CanvasRenderingContext2D, S: Scale, X: number, Y: number, k: number) {
  line(c, S, [[X, Y], [X, Y + 0.4 * k]], 0.02);
  const crown = ellipsePts(X, Y + 0.62 * k, 0.26 * k, 0.32 * k, 14);
  paper(c, S, crown);
  hatch(c, S, pathCm(S, crown), { box: bboxOf(crown), gap: 0.05, angle: 0.7, tone: (x) => (x > X ? 0.75 : 0.25), cross: 2, third: 2 });
  outline(c, S, crown, 0.02);
}

/** the map's ink, in spread cm (draw it through shiftS onto each page) */
export function drawMap(c: CanvasRenderingContext2D, S: Scale, side: -1 | 1 = 1) {
  // text is set only on its own page (each page's canvas draws the whole map, clipped; type must not overrun it)
  const mine = (X: number) => (X < 0 ? -1 : 1) === side;
  const R = ROAD.plate;
  c.lineCap = c.lineJoin = 'round';
  // the graduated border: a heavy rule, a band of alternating black and white degrees, a hairline
  c.save();
  c.strokeStyle = c.fillStyle;
  c.lineWidth = S.s(0.08);
  c.strokeRect(S.x(R.x0), S.y(R.y1), S.s(R.x1 - R.x0), S.s(R.y1 - R.y0));
  c.lineWidth = S.s(0.025);
  c.strokeRect(S.x(R.x0 + 0.35), S.y(R.y1 - 0.35), S.s(R.x1 - R.x0 - 0.7), S.s(R.y1 - R.y0 - 0.7));
  c.restore();
  for (let x = R.x0 + 0.35, i = 0; x < R.x1 - 0.35; x += 1.0, i++) if (i % 2 === 0) {
    c.fillRect(S.x(x), S.y(R.y1 - 0.05), S.s(Math.min(1.0, R.x1 - 0.35 - x)), S.s(0.3));
    c.fillRect(S.x(x), S.y(R.y0 + 0.35), S.s(Math.min(1.0, R.x1 - 0.35 - x)), S.s(0.3));
  }
  // the river: from the top left, down across the map
  const river = smooth(RIVER_PTS, false, 10);
  for (const off of [-0.22, 0.22]) line(c, S, river.map(([x, y]) => [x, y + off] as P), 0.05);
  for (let k = 0; k < 4; k++) line(c, S, river.map(([x, y]) => [x, y - 0.13 + k * 0.085] as P), 0.012);
  // roads (double lines), every town's to the city
  for (const r of [HOME_ROAD, ...ROADS]) {
    for (const off of [-0.09, 0.09]) {
      const pts = r.map(([x, y], i) => {
        const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [x - (dy / l) * off, y + (dx / l) * off] as P;
      });
      // a road on a map: a dotted double line
      for (let i = 0; i + 2 < pts.length; i += 2) line(c, S, [pts[i], pts[i + 1]], 0.032);
    }
  }
  // hills and woods, scattered where the map is open
  for (const m of scatter()) {
    if (m.wood) for (let k = 0; k < 6; k++) tree(c, S, m.X + (k % 3) * 0.5 - 0.5, m.Y + Math.floor(k / 3) * 0.42 + (k % 2) * 0.12, 0.95);
    else molehill(c, S, m.X, m.Y, m.k);
  }
  // the bounds of the shires: dotted lines (each hand-coloured along its edge in the paint)
  for (const b of BOUNDS) for (let i = 0; i + 1 < b.length; i += 2) line(c, S, [b[i], b[i + 1]], 0.035);
  // strip fields by the towns: little patches ruled in different directions
  for (const [X, Y] of [...TOWNS, ROAD.home]) {
    for (let f = 0; f < 4; f++) {
      const fx = X + (f % 2 ? 1.3 : -1.5) + (hash(X + f) - 0.5) * 0.6, fy = Y - 1.1 - Math.floor(f / 2) * 0.9;
      if (!clearOf(fx, fy, 0.4)) continue;
      const fp: P[] = [[fx - 0.6, fy - 0.35], [fx + 0.6, fy - 0.3], [fx + 0.55, fy + 0.35], [fx - 0.62, fy + 0.3]];
      outline(c, S, fp, 0.018);
      hatch(c, S, pathCm(S, fp), { box: bboxOf(fp), gap: 0.09, angle: f % 2 ? 1.4 : 0.2, tone: () => 0.35, cross: 2, third: 2 });
    }
  }
  // the towns, home, and the city
  TOWNS.forEach(([X, Y], i) => town(c, S, X, Y, 1.4, 10 + i * 7));
  town(c, S, ROAD.home[0], ROAD.home[1], 1.9, 3);
  city(c, S, ROAD.capital[0], ROAD.capital[1]);
  if (mine(ROAD.capital[0])) setType(c, S, CH2.capital, { x: ROAD.capital[0] - 3.4, y: ROAD.capital[1] - 2.5, w: 6.8, h: 0.7 }, { id: 'gold/road/capital', caps: true, size: 0.4, weight: 640, tracking: 0.16 });
  // (sweep 8) a little pasted tag under the home town's name: it was printed over the strip fields and a hill's line (98-100);
  // its width from the words, so another script still fits
  if (mine(ROAD.home[0])) {
    c.save();
    c.font = `italic 500 ${S.s(0.46 / 0.7)}px Fraunces`;
    const tw = c.measureText(CH2.home).width / S.s(1);
    c.restore();
    const hx = ROAD.home[0], hy = ROAD.home[1] - 0.6;
    const tag = rectPts(hx - tw / 2 - 0.3, hy - 0.82, hx + tw / 2 + 0.3, hy + 0.04);
    paper(c, S, tag);
    outline(c, S, tag, 0.025);
    setType(c, S, CH2.home, { x: hx - 2.6, y: hy, w: 5.2, h: 0.75 }, { id: 'gold/road/home', italic: true, size: 0.46 });
  }
  // the title cartouche (MAP_TITLE): a ruled frame, wholly under the vision slip once it is lifted
  const MT = MAP_TITLE;
  const T: P[] = rectPts(MT.x0, MT.y0, MT.x1, MT.y1);
  paper(c, S, T);
  outline(c, S, T, 0.05);
  outline(c, S, rectPts(MT.x0 + 0.2, MT.y0 + 0.2, MT.x1 - 0.2, MT.y1 - 0.2), 0.015);
  if (mine(MT.x0)) {
    const tw = MT.x1 - MT.x0 - 0.7;
    setType(c, S, CH2.mapTitle, { x: MT.x0 + 0.35, y: MT.y1 - 0.45, w: tw, h: 1.5 }, { id: 'gold/road/title', caps: true, weight: 700, size: 0.5, lines: 2, tracking: 0.08, align: 'center' });
    setType(c, S, CH2.mapSub, { x: MT.x0 + 0.35, y: MT.y1 - 2.15, w: tw, h: 0.65 }, { id: 'gold/road/sub', italic: true, size: 0.34, lines: 1, align: 'center' });
  }
  // the scale of leagues
  const sx0 = -19.0, sy = -11.0;
  for (let i = 0; i < 6; i++) if (i % 2 === 0) c.fillRect(S.x(sx0 + i * 0.8), S.y(sy + 0.12), S.s(0.8), S.s(0.12));
  outline(c, S, rectPts(sx0, sy, sx0 + 4.8, sy + 0.12), 0.015);
  if (mine(sx0)) setType(c, S, CH2.scale, { x: sx0, y: sy + 0.8, w: 4.8, h: 0.6 }, { id: 'gold/road/scale', italic: true, size: 0.3, lines: 1 });
}

/** the map's hand-colour: green country, the river blue, the city's roofs red, home warm */
/** the map's hills and woods (map cm): where the map is open, clear of roads, the river and the towns */
function scatter() {
  const R = ROAD.plate;
  const out: { X: number; Y: number; wood: boolean; k: number }[] = [];
  for (let i = 0; i < 150; i++) {
    const X = R.x0 + 1 + hash(i * 1.3) * (R.x1 - R.x0 - 2), Y = R.y0 + 1 + hash(i * 2.9) * (R.y1 - R.y0 - 2);
    if (!clearOf(X, Y, 1.0)) continue;
    if (Math.abs(Y - 2.2) < 1.5 && Math.abs(X) < 20) continue;
    // (sweep 8) nothing stands in the river where it runs above the dial, or across the label of the home town
    if (X > 4 && Y > -0.8 && Y < 1.8) continue;
    if (Math.abs(X - ROAD.home[0]) < 4.0 && Y < ROAD.home[1] + 0.2 && Y > ROAD.home[1] - 2.0) continue;
    if (TOWNS.some(([tx, ty]) => Math.hypot(X - tx, Y - ty) < 1.8) || Math.hypot(X - ROAD.home[0], Y - ROAD.home[1]) < 2.4) continue;
    out.push({ X, Y, wood: i % 3 === 0, k: 1.0 + 0.5 * hash(i) });
  }
  return out;
}

/**
 * the map's hand-colouring (sweep 7: it read washed out, 97-106): the ground a fuller verdigris, every wood a deeper
 * green, every hill an umber-ochre and every town's roofs a dab of vermilion, as a colourist of
 * the period laid them. MAP_COLOUR scales the washes (alpha) for a quick lighter / richer pass.
 */
const MAP_COLOUR = { ground: 0.3, wood: 0.5, hill: 0.36, roofs: 0.55 };
export function paintMap(c: CanvasRenderingContext2D, S: Scale) {
  const R = ROAD.plate;
  washPath(c, S, rectPts(R.x0 + 0.5, R.y0 + 0.5, R.x1 - 0.5, R.y1 - 0.5), GD.verdigris, { alpha: MAP_COLOUR.ground, stray: 0.3, seed: 1 });
  scatter().forEach((m, i) => {
    if (m.wood) washPath(c, S, ellipsePts(m.X, m.Y + 0.3, 1.05, 0.62, 16), '#3F6B45', { alpha: MAP_COLOUR.wood, stray: 0.18, seed: 300 + i });
    else washPath(c, S, ellipsePts(m.X, m.Y + 0.12 * m.k, 0.62 * m.k, 0.34 * m.k, 14), '#A87C44', { alpha: MAP_COLOUR.hill, stray: 0.2, seed: 300 + i });
  });
  for (const [X, Y] of TOWNS) washPath(c, S, ellipsePts(X, Y + 0.25, 0.85, 0.5, 14), GD.vermilion, { alpha: MAP_COLOUR.roofs, stray: 0.15, seed: 400 + X * 7 });
  // the shires' bounds coloured in bands along their edges (the period's way of colouring a map)
  const bandCols = [GD.vermilion, GD.ochre, GD.azurite];
  BOUNDS.forEach((b, i) => {
    const band: P[] = [...b.map(([x, y]) => [x, y + 0.35] as P), ...b.slice().reverse().map(([x, y]) => [x, y - 0.35] as P)];
    washPath(c, S, band, bandCols[i % 3], { alpha: 0.45, stray: 0.12, seed: 20 + i });
  });
  const river = smooth(RIVER_PTS, false, 10);
  const band: P[] = [...river.map(([x, y]) => [x, y + 0.32] as P), ...river.slice().reverse().map(([x, y]) => [x, y - 0.32] as P)];
  washPath(c, S, band, GD.azurite, { alpha: 0.55, stray: 0.08, seed: 2 });
  washPath(c, S, ellipsePts(ROAD.capital[0], ROAD.capital[1] + 1.4, 3.2, 2.6, 24), GD.vermilion, { alpha: 0.3, stray: 0.2, seed: 3 });
  washPath(c, S, ellipsePts(ROAD.home[0], ROAD.home[1] + 0.6, 1.6, 1.1, 18), GD.ochre, { alpha: 0.5, stray: 0.15, seed: 4 });
  washPath(c, S, rectPts(MAP_TITLE.x0, MAP_TITLE.y0, MAP_TITLE.x1, MAP_TITLE.y1), GD.ochre, { alpha: 0.3, stray: 0.1, seed: 5 });
}

/** a walker's step on the map: its length (cm of road), how high he lifts while he moves (cm), how far he rocks (rad) */
const WALK_STEP = { len: 1.5, hop: 0.13, lean: 0.075 };
const minJerkLocal = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
/** a walker's progress along its stretch from linear time: it sets off and stops gently (a trapezoid of speed) */
export function walkEase(u: number, a = 0.12) {
  const x = Math.max(0, Math.min(1, u));
  const v = 1 / (1 - a);
  if (x < a) return (v * x * x) / (2 * a);
  if (x > 1 - a) return 1 - (v * (1 - x) * (1 - x)) / (2 * a);
  return v * (x - a / 2);
}

/** a walker on a road (a gd-c figure gliding along a slit cut on the road), in page cm on its page */
export interface Traveller {
  fig: GdFigure;
  group: THREE.Group;
  /** the stretch, relative to its start (page cm), and that start on the page */
  path: P[];
  origin: P;
  page: GdPage;
}

export interface Road {
  left: GdPage;
  right: GdPage;
  brother: Traveller;
  rivals: Traveller[];
  dial: GdDial;
  protons: GdProtons;
  vision: { group: THREE.Group; set(open: number): void };
  /** the King's city's cards (CITY): they stand from the start and fold flat before the leaf turns at `turn` */
  city: { foldAt(turn: number): void };
  /** walk: per walker (0 brother, 1… rivals), 0 at the start of its stretch … 1 at its end */
  update(t: number, o: { walk: (i: number) => number; vision: number }): void;
}

/** a stretch of road (spread cm, u0..u1 of the road) as page-local points on one page */
function stretch(road: P[], u0: number, u1: number): { side: -1 | 1; pts: P[] } {
  const i0 = Math.round(u0 * (road.length - 1)), i1 = Math.round(u1 * (road.length - 1));
  const pts = road.slice(i0, i1 + 1);
  const side = at(pts[0][0]).side;
  return { side, pts: pts.filter(([X]) => at(X).side === side && Math.abs(X) > 0.8).map(([X, Y]) => [at(X).x, Y] as P) };
}

export async function buildRoad(book: GdBook, name = 'road', o: { portrait?: boolean; note?: [number, number] } = {}): Promise<Road> {
  const s = book.spread(name);
  // the reader's note in the map's sky over the rivals' roads (written between o.note's times)
  {
    const N = ROAD.note;
    const na = at((N.x0 + N.x1) / 2);
    (na.side < 0 ? s.left : s.right).note(CH2.noteRoads, { x: at(N.x0).x, y: N.y1, w: N.x1 - N.x0, h: N.y1 - N.y0 }, { t0: o.note?.[0] ?? -1e9, t1: o.note?.[1] ?? -1e9 + 1, size: 0.66, lines: 2 });
  }
  for (const page of [s.left, s.right]) {
    const dx = page.side < 0 ? -G : G;
    page.draw((c, S) => drawMap(c, shiftS(S, -dx), page.side));
    page.paint((c, S) => paintMap(c, shiftS(S, -dx)));
  }
  s.left.plate({ x0: ROAD.plate.x0 + G - 0.3, y0: ROAD.plate.y0 - 0.3, x1: 11.6, y1: ROAD.plate.y1 + 0.3 });
  s.right.plate({ x0: -11.6, y0: ROAD.plate.y0 - 0.3, x1: ROAD.plate.x1 - G + 0.3, y1: ROAD.plate.y1 + 0.3 });
  // the vision: a cloud-shaped slip pasted over the map; under it, the dream emblem in miniature
  const V = ROAD.vision;
  const va = at(V.X);
  const vpage = va.side < 0 ? s.left : s.right;
  const k = 0.27;
  vpage.draw((c, S) => {
    const SS: Scale = { ...S, x: (x: number) => S.x(va.x + x * k), y: (y: number) => S.y(V.Y - 0.2 + (y - 2.0) * k), s: (d: number) => S.s(d * k) };
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(S.x(va.x - V.w / 2), S.y(V.Y + V.h / 2), S.s(V.w), S.s(V.h));
    c.restore();
    c.fillStyle = '#ff0000';
    drawDream(c, SS);
  });
  vpage.paint((c, S) => {
    // under the slip the page carries the miniature, not the map's engraving: a town's roof dab whose houses the slip's
    // box wipes (the town at its top edge) showed as a pink smudge without its engraving between the miniature and the
    // lifted slip; lift it there and lay the map's ground back
    c.save();
    c.beginPath();
    c.rect(S.x(va.x - V.w / 2), S.y(V.Y + V.h / 2), S.s(V.w), S.s(V.h));
    c.clip();
    for (const [X, Y] of TOWNS) {
      const ta = at(X);
      if (ta.side !== va.side || Math.abs(ta.x - va.x) > V.w / 2 + 1.2 || Math.abs(Y + 0.25 - V.Y) > V.h / 2 + 0.9) continue;
      const roof = pathCm(S, ellipsePts(ta.x, Y + 0.25, 1.2, 0.85, 20));
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#fff';
      c.fill(roof);
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = MAP_COLOUR.ground;
      c.fillStyle = GD.verdigris;
      c.fill(roof);
      c.globalAlpha = 1;
    }
    c.restore();
    // the miniature hand-coloured as ch1's emblem is (paintDreamMini: the sky's blue, the fields' green, the bread,
    // fruit, physic and horn) over a light warm ground (MINI.ground; it was one ochre wash over the whole roundel)
    washPath(c, S, ellipsePts(va.x, V.Y - 0.2, 2.2, 2.2, 32), GD.ochre, { alpha: MINI.ground, stray: 0.1, seed: 9 });
    paintDreamMini(c, { ...S, x: (x: number) => S.x(va.x + x * k), y: (y: number) => S.y(V.Y - 0.2 + (y - 2.0) * k), s: (d: number) => S.s(d * k) });
  });
  const vision = book.flap(vpage, {
    x: va.x,
    y: V.Y,
    w: V.w,
    h: V.h,
    hinge: 'top',
    draw: (c, S) => {
      // a cloud with a ribbon: "his Dreame"
      const cloud: P[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const r = 1 + 0.14 * Math.abs(Math.sin(a * 5));
        cloud.push([Math.cos(a) * 3.1 * r, Math.sin(a) * 1.9 * r]);
      }
      hatch(c, S, pathCm(S, cloud), { box: bboxOf(cloud), gap: 0.07, angle: 0.1, tone: (x, y) => Math.max(0, 0.12 + 0.55 * (-y / 2)), cross: 0.7, seed: 21 });
      outline(c, S, cloud, 0.045, { seed: 22 });
      for (let i = 0; i < 18; i++) {
        const a = -Math.PI * 0.05 - (i / 17) * Math.PI * 0.9;
        line(c, S, [[Math.cos(a) * 3.8, Math.sin(a) * 2.4 + 0.2], [Math.cos(a) * 3.5, Math.sin(a) * 2.2 + 0.2]], 0.02);
      }
      setType(c, S, CH2.vision, { x: -2.6, y: 0.55, w: 5.2, h: 1.1 }, { id: 'gold/road/vision', italic: true, size: 0.6, lines: 1 });
    },
    back: (c, S) => {
      // the slip's verso (lifted toward the lens it read as a blank bright card, 103.4-106.8): the cloud showing through
      // the thin paper, mirrored; a double rule and a pair of printer's fleurons, as a tipped-in slip's
      // back was dressed
      const B = SLIP_BACK;
      c.save();
      c.globalAlpha = B.through;
      const cloud: P[] = [];
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const r = 1 + 0.14 * Math.abs(Math.sin(a * 5));
        cloud.push([-Math.cos(a) * 3.1 * r, Math.sin(a) * 1.9 * r]);
      }
      outline(c, S, cloud, 0.045, { seed: 23 });
      c.globalAlpha = B.ink;
      borderRules(c, S, { x0: -V.w / 2 + B.inset, y0: -V.h / 2 + B.inset, x1: V.w / 2 - B.inset, y1: V.h / 2 - B.inset }, { w: 0.04, gap: 0.12 });
      // flipped over its top hinge the verso shows turned half round: print the motto and fleurons turned to match, so
      // they read upright with the motto by the hinge (just above the miniature)
      c.translate(S.x(0), S.y(0));
      c.rotate(Math.PI);
      c.translate(-S.x(0), -S.y(0));
      c.globalAlpha = 1;
      setType(c, S, CH1.dreamMotto, { x: -V.w / 2 + 0.7, y: SLIP_MOTTO.y, w: V.w - 1.4, h: SLIP_MOTTO.h }, { id: 'gold/road/vision-motto', caps: true, weight: 700, size: SLIP_MOTTO.size, lines: 2 });
      c.globalAlpha = B.ink;
      fleuron(c, S, 0.55, B.ornY, 0.5);
      fleuron(c, S, -0.55, B.ornY, 0.5, Math.PI);
      c.restore();
    },
    backPaint: (c, S) => {
      washPath(c, S, rectPts(-V.w / 2 + 0.1, -V.h / 2 + 0.1, V.w / 2 - 0.1, V.h / 2 - 0.1), GD.ochre, { alpha: SLIP_BACK.wash, stray: 0.15, seed: 24 });
    },
  });
  // the dial in the map's corner, and the PROTONS slip beside it
  const da = at(ROAD.dial[0]);
  const dial = await GdDial.create({ book, page: da.side < 0 ? s.left : s.right, x: da.x, y: ROAD.dial[1] });
  const pa = at(ROAD.protons[0]);
  const protons = await GdProtons.create({ book, page: pa.side < 0 ? s.left : s.right, x: pa.x, y: ROAD.protons[1], size: 0.9 });
  // the walkers: gd-c's figures on slits along their roads
  const mkWalker = (role: 'brother' | 'alchemist', variant: number, road: P[], u0: number, u1: number, h: number): Traveller => {
    const st = stretch(road, u0, u1);
    const page = st.side < 0 ? s.left : s.right;
    // the slit: a fine dark cut along the road's middle
    page.draw((c, S) => burin(c, S, dense(st.pts), 0.035, { taper: 0.05 }));
    const fig = new GdFigure({ role, variant, height: h, facing: st.pts[st.pts.length - 1][0] > st.pts[0][0] ? 1 : -1 });
    const mount = page.mount(st.pts[0][0], st.pts[0][1]);
    const group = new THREE.Group();
    mount.add(group);
    group.add(fig.group);
    fig.group.rotation.z = -0.4;
    book.adopt(fig.group);
    return { fig, group, page, origin: st.pts[0], path: st.pts.map(([x, y]) => [x - st.pts[0][0], y - st.pts[0][1]] as P) };
  };
  const brother = mkWalker('brother', 1, HOME_ROAD, 0.04, 0.34, 3.8);
  const rivals = [
    mkWalker('alchemist', 0, ROADS[4], 0.18, 0.6, 3.5),
    mkWalker('alchemist', 2, ROADS[3], 0.2, 0.66, 3.5),
    mkWalker('alchemist', 3, ROADS[6], 0.05, 0.5, 3.5),
    mkWalker('alchemist', 1, ROADS[0], 0.12, 0.42, 3.5),
  ];
  void o;
  // the King's city: two cards standing on the right page (spread X -> page x)
  const cityPage = at(CITY.X).side < 0 ? s.left : s.right;
  const cw = cityWalls(CITY.front.w, CITY.front.h), ct = cityTowers(CITY.back.w, CITY.back.h);
  const cityBack = book.fold(cityPage, { x: at(CITY.X).x, y: CITY.back.y, w: CITY.back.w, h: CITY.back.h, px: 120, draw: ct.draw, paint: ct.paint, cut: ct.cut });
  const cityFront = book.fold(cityPage, { x: at(CITY.X).x, y: CITY.front.y, w: CITY.front.w, h: CITY.front.h, px: 120, draw: cw.draw, paint: cw.paint, cut: cw.cut });
  // glued straight along their fold lines: no blank paper tabs over the map's print
  for (const f of [cityBack, cityFront]) for (const ch of f.group.children) if (ch !== f.hinge) ch.visible = false;
  let cityTurn = Infinity;
  return {
    left: s.left,
    right: s.right,
    brother,
    rivals,
    dial,
    protons,
    vision,
    city: {
      foldAt(turn: number) {
        cityTurn = turn;
      },
    },
    update(t, u) {
      const down = (lead: number) => {
        const a = cityTurn - lead;
        const k = Math.max(0, Math.min(1, (t - a) / CITY_FOLD.dur));
        return 1 - k * k * k * (k * (k * 6 - 15) + 10);
      };
      cityBack.set(down(CITY_FOLD.back));
      cityFront.set(down(CITY_FOLD.front));
      [brother, ...rivals].forEach((w, i) => {
        const f = Math.max(0, Math.min(1, u.walk(i)));
        const n = w.path.length - 1;
        // (sweep 8) a paper doll's step, no sliding: he stands still on one foot, then rocks onto the other as he steps a
        // WALK_STEP.len forward, lifted a hair off the map only while he moves (he slid along with a yaw wobble before)
        let plen = 0;
        for (let k = 0; k < n; k++) plen += Math.hypot(w.path[k + 1][0] - w.path[k][0], w.path[k + 1][1] - w.path[k][1]);
        const steps = Math.max(2, Math.round(plen / WALK_STEP.len));
        const sv = f * steps, si = Math.min(steps - 1, Math.floor(sv)), sf = sv - si;
        const fs = (si + minJerkLocal(sf)) / steps;
        const x = fs * n, j = Math.min(n - 1, Math.floor(x)), r = x - j;
        const a = w.path[j], b = w.path[Math.min(n, j + 1)];
        const moving = f > 0 && f < 1 ? Math.sin(Math.PI * sf) : 0;
        w.group.position.set(a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r, WALK_STEP.hop * moving);
        w.group.rotation.y = WALK_STEP.lean * (si % 2 ? 1 : -1) * moving;
        w.group.rotation.z = 0;
        w.fig.update(t);
      });
      vision.set(u.vision);
      dial.update(t);
      protons.update(t);
    },
  };
}
