import * as THREE from 'three';
import { GdBook, GdPage, INKC, type Scale } from '../../../heroes/gd-book.ts';
import { GdFigure, type Role } from '../../../heroes/gd-figures.ts';
import { burin, hatch, outline, pathCm, rectPts, ellipsePts, washPath, setType, bboxOf, smooth, borderRules, fleuron, type P } from '../../../heroes/gd-print.ts';
import { A_TOWN, A_BOOK, SHARED } from '../copy.ts';
import { facade, facadeWash, facadeCut, birdHouse, townWall, tree, field, river, hills, sky, banner, compass, ground, spreadScale, PIG, type FacadeOpts } from './a-art.ts';

/**
 * THE TOWN (builder A; shared with gd-b's choruses, gd-d's portholes, gd-e). A double-page bird's-eye view of the
 * town in the manner of the period's hand-coloured town books: hills and sky, the walled town with its gate, church,
 * market and lanes of little red-roofed houses, the river and its bridge, fields, a banner (A_TOWN.banner), a compass
 * and a numbered KEY (A_TOWN.key: 1 church · 2 gate · 3 market · 4 the brother's workshop · 5 the washing-woman's
 * yard). Its key buildings stand up off the page as paper folds (pop-ups), each engraved and hand-coloured.
 *
 *   import { TownPlate, TOWN_SPOTS } from './a-town.ts';
 *   const town = TownPlate.build(book, 'town', { flap: true });   // in setup(): draws the spread `town` and its folds
 *   book.schedule([... { t, show: 'town', dur } ...]);
 *   update(ctx, sub) → town.update(sub.t, { raise: 1 })           raise: 0 flat … 1 standing (a number, or (name) => 0..1)
 *   town.spot('square') → { page, x, y }                           page-local spots for figures: page.mount(x, y)
 *   town.folds                                                     [{ name, group, set }] the pop-ups (church, gate,
 *                                                                  workshop, cottage (the washing-woman's), house1..4)
 *   town.flap?.set(open)                                           (flap: true) the foreground flap on the right page
 *                                                                  (v1: it lifts to stand behind the people of the town)
 *   town.point(name, z?) → world point (look-at targets: any spot or fold name)
 *   const folk = townFolk(book, town, { height })                  the town's people at their spots (C's paper figures,
 *                                                                  printed flat until raised): folk.update(t, raise)
 *   drawTownView(c, S, box, o?)                                    a small flat engraved view of the town into any
 *                                                                  canvas (cm box), e.g. a porthole or an emblem
 * SPREAD COORDINATES (X, Y cm): X from −22 (left page's fore-edge) to +22, the gutter at X = 0; left page x = X + 11,
 * right page x = X − 11; Y = page y. TOWN_SPOTS are in spread coordinates.
 */

export const PLATE = { x0: -19.6, x1: 19.6, y0: -11.4, y1: 12.6 };
const GUTTER = 11;

/** places on the plate where figures stand (spread cm): the ground in front of each, clear of the folds */
export const TOWN_SPOTS: Record<string, [number, number]> = {
  church: [-12.4, 0.4],
  gate: [-9, -5.3],
  bridge: [-9, -7.4],
  square: [6.2, 0.6],
  squareL: [4.6, 1.4],
  squareR: [7.9, 1.6],
  well: [6.2, 2.2],
  workshop: [13.4, -2.1],
  yard: [9.4, -3.9],
  lane1: [-4.6, -0.6],
  lane2: [-1.8, 2.6],
  lane3: [2.8, 2.6],
  lane4: [16.2, 1.6],
  lane5: [-15.6, -2.4],
  meadowL: [-14.5, -9.6],
  meadowR: [12, -9.4],
  road: [-6.5, -9.8],
};

/** the pop-ups: name, spread position of the base (X, Y), facade options */
const FOLDS: { name: string; X: number; Y: number; f: FacadeOpts }[] = [
  { name: 'church', X: -12.4, Y: 1.6, f: { kind: 'church', w: 4.6, h: 10.2, seed: 1, number: '1' } },
  { name: 'gate', X: -9, Y: -4.2, f: { kind: 'gate', w: 6.4, h: 5.2, seed: 2, number: '2' } },
  { name: 'workshop', X: 13.4, Y: -0.9, f: { kind: 'workshop', w: 4.2, h: 6.0, seed: 3, smoke: true, timber: true, number: '4' } },
  { name: 'cottage', X: 9.4, Y: -2.7, f: { kind: 'cottage', w: 3.4, h: 3.8, seed: 4, number: '5' } },
  { name: 'house1', X: -4.6, Y: 0.6, f: { kind: 'house', w: 3.4, h: 5.0, seed: 5, timber: true } },
  { name: 'house2', X: -15.8, Y: -1.2, f: { kind: 'house', w: 3.2, h: 4.6, seed: 6, timber: true } },
  { name: 'house3', X: 5.2, Y: 4.6, f: { kind: 'house', w: 3.6, h: 5.2, seed: 7, timber: true } },
  { name: 'house4', X: 16.4, Y: 3.0, f: { kind: 'house', w: 3.2, h: 4.8, seed: 8, timber: false } },
];

/**
 * the flap over the right page's foreground (spread cm): it lifts to stand behind the people of the town. z: its
 * hinge height off the page (cm): it lies over v1's people, pressed flat under it (v1 › PEOPLE.press), so it sits
 * just proud of their stack and nothing pokes through it as it lifts.
 */
/**
 * THE TOWN'S SHADOWS (sweep 10 round 4, critic #4: "soft dark forked bands across the town that don't read as a shadow").
 * The candle stands low and far to the left, so each standing house throws a shadow five or six times its own height:
 * the church's and the left page's houses' lay as black bars across the gutter and over the right page's roofs, and
 * the right page's ran off the book onto the desk (15.7-18.2 at the candle's 0.72; 34.9-45.6 at verse 1's full 1).
 * While the town stands the candle's shadows are `TOWN_SHADE` strong at rest (intro, v1, ch1 through `townShade()`),
 * and the standing folds cast none of their own when `TOWN_CAST` is false: the grounding (gd-book GROUND_LOOK) keeps
 * the short dark at each house's foot. `&bands=0` on the studio URL: as before.
 */
const TQ = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const TOWN_BANDS_OFF = TQ?.get('bands') === '0';
export const TOWN_SHADE = TQ?.get('townshade') ? Number(TQ.get('townshade')) : 0.45;
export const TOWN_CAST = TOWN_BANDS_OFF || TQ?.get('towncast') === '1';
/** the candle's shadow strength at rest while the town stands, for a section whose own level is `rest` */
export const townShade = (rest: number) => (TOWN_BANDS_OFF ? rest : Math.min(rest, TOWN_SHADE));
export const TOWN_FLAP = { X: 11.2, Y: -9.0, w: 14.4, h: 5.6, z: 0.1 };
/**
 * the reader's note under the town (SHARED.decree.note, right page cm, its box's top-left): written in the intro,
 * standing in v1. It sits clear of the names v1 writes under the people's feet (v1 › PEOPLE.feetIn): move one, check
 * the other.
 */
export const TOWN_NOTE = { x: -9.4, y: -12.45, w: 18.8, h: 1.45 };
/**
 * 9:16: the same note in two lines (SHARED.decree.noteP), centred under v1's people (they stand round x 0.2): in one
 * line it ran past both edges of 9:16's people shot (v1 › cams().people, 41-44 s; its frame is about 15.5 cm wide
 * there). Its top is TOWN_NOTE's; its foot stays above the page's signature and catchword (y -14.6).
 */
export const TOWN_NOTE_P = { x: -4.9, y: -12.45, w: 13.0, h: 2.1 };
/** the town's note for this aspect: its text and its box */
export const townNote = (portrait: boolean) =>
  portrait ? { text: SHARED.decree.noteP, box: TOWN_NOTE_P } : { text: SHARED.decree.note, box: TOWN_NOTE };

// ---------------------------------------------------------------- the flat plate (both pages)
function wallPts(): P[] {
  const pts: P[] = [];
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.04 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 5);
    pts.push([Math.cos(a) * 17.4 * r, 1.9 + Math.sin(a) * 5.7 * r]);
  }
  return pts;
}
const riverY = (x: number) => -6.9 + 0.35 * Math.sin(x * 0.21 + 0.6) + 0.18 * Math.sin(x * 0.53);

/** the whole plate in spread coordinates (ink); `wash` paints the hand-colour (call once per page with its Scales) */
/** the page being drawn (−1 left, 1 right): type is set only on the page its box lies on (each page has its own
 *  canvas; a label set on both would hang off the other page's canvas and trip qa-fit) */
let PAGE_SIDE: -1 | 1 = 1;
const onPage = (x: number, w = 0) => (x + w / 2 < 0 ? -1 : 1) === PAGE_SIDE;
function typeOn(c: CanvasRenderingContext2D, S: Scale, text: string, box: { x: number; y: number; w: number; h: number }, o: Parameters<typeof setType>[4]) {
  if (onPage(box.x, box.w)) setType(c, S, text, box, o);
}

function drawPlate(c: CanvasRenderingContext2D, S: Scale, w: CanvasRenderingContext2D, SW: Scale) {
  const P0 = PLATE;
  borderRules(c, S, { x0: P0.x0, y0: P0.y0, x1: P0.x1, y1: P0.y1 }, { w: 0.07, gap: 0.2 });
  const inner = { x0: P0.x0 + 0.3, y0: P0.y0 + 0.3, x1: P0.x1 - 0.3, y1: P0.y1 - 0.3 };
  c.save();
  c.beginPath();
  c.rect(S.x(inner.x0), S.y(inner.y1), S.s(inner.x1 - inner.x0), S.s(inner.y1 - inner.y0));
  c.clip();
  w.save();
  w.beginPath();
  w.rect(SW.x(inner.x0), SW.y(inner.y1), SW.s(inner.x1 - inner.x0), SW.s(inner.y1 - inner.y0));
  w.clip();
  // sky, hills
  sky(c, S, { x0: inner.x0, y0: 8.4, x1: inner.x1, y1: inner.y1 }, 3);
  washPath(w, SW, rectPts(inner.x0, 8.6, inner.x1, inner.y1), PIG.sky, { alpha: 0.5, stray: 0.2 });
  hills(c, S, inner.x0, inner.x1, 7.6, 0.9, 1);
  // fields outside the walls (both flanks, and the far side)
  const fieldsAt: [P[], number][] = [
    [[[-19.3, 4.5], [-15.5, 7.4], [-10, 7.6], [-14, 4.8]], 0.3],
    [[[-10, 7.6], [-3, 7.8], [-4, 7.2], [-9, 7.0]], -0.1],
    [[[3, 7.8], [12, 7.7], [13.5, 6.9], [4, 7.0]], 0.2],
    [[[14, 5.0], [19.3, 4.2], [19.3, 7.2], [13.5, 7.4]], -0.4],
    [[[-19.3, -4.8], [-17.5, -1.5], [-19.3, 1.5]], 0.9],
    [[[19.3, -5.0], [17.6, -1.5], [19.3, 1.2]], -0.9],
  ];
  fieldsAt.forEach(([pts, a], i) => field(c, S, pts, a, 0.14, w, SW, i % 2 ? PIG.greenLight : PIG.ochre));
  // the river and its bridge, the meadow in front
  river(c, S, inner.x0, inner.x1, riverY, 1.5, w, SW);
  {
    const bx = -9, by = riverY(-9);
    const deck = rectPts(bx - 0.9, by - 1.0, bx + 0.9, by + 1.0);
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fill(pathCm(S, deck));
    c.restore();
    hatch(c, S, pathCm(S, deck), { box: bboxOf(deck), gap: 0.07, angle: Math.PI / 2, tone: () => 0.15, cross: 2, third: 2 });
    for (const s of [-1, 1]) burin(c, S, [[bx + s * 0.9, by - 1.0], [bx + s * 0.9, by + 1.0]], 0.06, { taper: 0 });
    // the arches below, in shadow
    for (let k = -1; k <= 1; k++) {
      const arch = smooth([[bx - 0.9, by - 1.0 + k * 0.6], [bx - 1.3, by - 0.7 + k * 0.6], [bx - 0.9, by - 0.4 + k * 0.6]], false, 6);
      burin(c, S, arch, 0.05, { taper: 0.2 });
    }
    washPath(w, SW, deck, PIG.stone, { alpha: 0.4 });
  }
  ground(c, S, rectPts(inner.x0, inner.y0, inner.x1, riverY(0) - 1.0), 0.2, 2);
  // the road from the bridge down through the meadow
  burin(c, S, smooth([[-9.4, -7.9], [-8.6, -9.5], [-6.6, -10.4], [-3.5, -11.3]], false, 8), 0.025, { taper: 0.1 });
  burin(c, S, smooth([[-8.4, -7.9], [-7.6, -9.2], [-5.6, -10.0], [-2.8, -10.9]], false, 8), 0.025, { taper: 0.1 });
  // the foreground's life: reeds along the banks, a windmill on the meadow, sheep, a cart on the road
  for (let x = inner.x0 + 0.4; x < inner.x1 - 0.4; x += 0.55 + 0.35 * Math.abs(Math.sin(x * 3.1))) {
    const by = riverY(x) - 0.82;
    for (let k = 0; k < 3; k++) burin(c, S, [[x + k * 0.07, by], [x + k * 0.07 + 0.05 * (k - 1), by + 0.28 + 0.1 * k]], 0.016, { taper: 0.5 });
  }
  windmill(c, S, -15.6, -9.2, 1.5, w, SW);
  for (const [sx, sy] of [[-12.6, -9.9], [-12.0, -10.3], [-11.3, -9.8], [-12.9, -10.6], [3.6, -10.2], [4.3, -10.6], [4.9, -10.1]] as P[]) sheep(c, S, sx, sy, 0.28);
  cart(c, S, -4.6, -10.8, 0.9, w, SW);
  // trees in the meadow and along the river
  const treesAt: [number, number, number][] = [[-18, -9.2, 0.7], [-16.8, -10.4, 0.55], [-13, -8.6, 0.5], [-4, -8.3, 0.45], [-1.5, -9.6, 0.6], [1.2, -8.4, 0.45], [-18.5, 3.2, 0.5], [18.4, 2.6, 0.5], [-17.5, 6.2, 0.4], [17.2, 6.3, 0.45], [2.5, 7.2, 0.35], [-6, 7.1, 0.35]];
  treesAt.forEach(([x, y, r], i) => tree(c, S, x, y, r, i, w, SW));
  // the town: inside the wall, lanes of little houses (leaving the pop-ups' footprints and the square clear)
  const wp = wallPts();
  const ground2 = smooth(wp, true, 2);
  ground(c, S, ground2, 0.2, 5);
  washPath(w, SW, ground2, PIG.wall, { alpha: 0.3, stray: 0.2 });
  // the main streets: from the gate north to the church, and east-west across to the square
  const street = (pts: P[]) => {
    const sp = smooth(pts, false, 8);
    burin(c, S, sp.map(([x, y]) => [x, y + 0.32] as P), 0.02, { taper: 0.05 });
    burin(c, S, sp.map(([x, y]) => [x, y - 0.32] as P), 0.02, { taper: 0.05 });
  };
  street([[-9, -3.6], [-8.5, -0.5], [-10.5, 1.5], [-12.4, 1.2]]);
  street([[-16, -0.2], [-8.6, -0.6], [0, 0.0], [6.2, 0.3], [16, 0.6]]);
  street([[-1, -3.6], [0, 0], [1.4, 4.0], [0.2, 7.0]]);
  const clear: { x: number; y: number; rx: number; ry: number }[] = [
    ...FOLDS.map((f) => ({ x: f.X, y: f.Y + 0.6, rx: f.f.w / 2 + 0.6, ry: 1.6 })),
    { x: 6.2, y: 1.3, rx: 2.6, ry: 1.7 },
    { x: -9, y: -2, rx: 1.0, ry: 2.4 },
  ];
  // the market square: cobbles and a well
  {
    const sq = ellipsePts(6.2, 1.3, 2.5, 1.5, 40);
    ground(c, S, sq, 0.22, 9);
    outline(c, S, sq, 0.02);
    const well = ellipsePts(6.2, 2.4, 0.38, 0.22, 24);
    hatch(c, S, pathCm(S, well), { box: bboxOf(well), gap: 0.04, angle: 0, tone: () => 0.85, cross: 0.4 });
    outline(c, S, well, 0.03);
    washPath(w, SW, sq, PIG.stone, { alpha: 0.3 });
    typeOn(c, S, '3', { x: 7.9, y: 0.4, w: 0.7, h: 0.6 }, { id: 'gold/town/num-3', weight: 700, size: 0.45 });
  }
  // the washing-woman's yard: a line of linen between two posts (it stands beside her cottage)
  {
    const yx = 11.4, yy = -3.4;
    for (const px of [yx - 1.0, yx + 1.4]) burin(c, S, [[px, yy - 0.6], [px, yy + 0.5]], 0.05, { taper: 0 });
    const line = smooth([[yx - 1.0, yy + 0.45], [yx + 0.2, yy + 0.25], [yx + 1.4, yy + 0.45]], false, 8);
    burin(c, S, line, 0.015, { taper: 0 });
    for (const [sx, sw] of [[yx - 0.75, 0.55], [yx + 0.05, 0.5], [yx + 0.7, 0.45]]) {
      const sheet = rectPts(sx, yy - 0.15, sx + sw, yy + 0.33);
      hatch(c, S, pathCm(S, sheet), { box: bboxOf(sheet), gap: 0.05, angle: Math.PI / 2, tone: (x) => 0.1 + 0.2 * ((x - sx) / sw), cross: 2 });
      outline(c, S, sheet, 0.02);
    }
    const tub = ellipsePts(yx + 1.9, yy - 0.3, 0.35, 0.2, 20);
    hatch(c, S, pathCm(S, tub), { box: bboxOf(tub), gap: 0.04, angle: Math.PI / 2, tone: () => 0.6, cross: 0.5 });
    outline(c, S, tub, 0.025);
    washPath(w, SW, tub, PIG.timber, { alpha: 0.4 });
  }
  // the little houses along the lanes (deterministic scatter, skipping the clearings)
  // rows of houses from the back (north) forward, so nearer roofs overlap farther ones; gardens between some
  let k = 0;
  for (let gy = 7.0; gy > -3.7; gy -= 0.74) {
    let gx = -17.2 + (Math.round(gy * 10) % 3) * 0.3;
    while (gx < 17.2) {
      k++;
      const hw = 1.1 + 0.6 * (Math.sin(k * 3.1) * 0.5 + 0.5), hd = 0.66 + 0.2 * (Math.sin(k * 5.3) * 0.5 + 0.5);
      const x = gx + hw / 2;
      const y = gy + (Math.sin(k * 78.233) * 0.5 + 0.5) * 0.18;
      gx += hw + (Math.sin(k * 9.7) > 0.8 ? 0.55 : 0.02);
      const dx = x / 16.6, dy = (y - 1.9) / 5.2;
      if (dx * dx + dy * dy > 0.86) continue;
      if (Math.abs(x) < 0.55) continue;
      if (clear.some((q) => ((x - q.x) / q.rx) ** 2 + ((y - q.y) / q.ry) ** 2 < 1)) continue;
      // the streets
      if (Math.abs(y - (0.15 + x * 0.015)) < 0.55) continue;
      if (Math.abs(x - (-0.4 + y * 0.3)) < 0.55 && y > -3.6) continue;
      if (Math.abs(x + 9 + (y + 2) * 0.25) < 0.55 && y < 1.2) continue;
      // a garden plot now and then (trees in the yards)
      if (Math.sin(k * 4.7) > 0.93) {
        tree(c, S, x, y, 0.38, k, w, SW);
        continue;
      }
      birdHouse(c, S, x, y, hw, hd, k, w, SW);
    }
  }
  // the wall, with a gap where the gate stands
  townWall(c, S, wp, { thick: 0.42, towers: 9, gap: [29, 30], wash: w, SW });
  c.restore();
  w.restore();
  // the banner in the sky and the compass
  if (onPage(-10)) banner(c, S, -10, 11.1, 8.6, 1.3, A_TOWN.banner, 'gold/town/banner');
  if (onPage(16.4)) compass(c, S, 16.4, 10.6, 1.1);
}

/** the key and the plate's furniture in the bottom margin (left page: the key; right: signature, catchword) */
function drawMargins(c: CanvasRenderingContext2D, S: Scale) {
  // the key, left page (spread X −19.6 … −2.4)
  typeOn(c, S, A_TOWN.keyHead, { x: -19.4, y: -12.0, w: 4, h: 0.6 }, { id: 'gold/town/key-head', caps: true, weight: 640, size: 0.38, align: 'left' });
  A_TOWN.key.forEach(([n, name], i) => {
    const col = i < 3 ? 0 : 1;
    const row = i < 3 ? i : i - 3;
    typeOn(c, S, `${n}  ${name}`, { x: -19.4 + col * 8.6, y: -12.8 - row * 0.72, w: 8.2, h: 0.62 }, { id: `gold/town/key-${n}`, italic: true, size: 0.4, align: 'left' });
  });
  typeOn(c, S, A_TOWN.plate, { x: -6, y: -12.0, w: 3.6, h: 0.6 }, { id: 'gold/town/plate', caps: true, weight: 600, size: 0.34, align: 'right' });
  fleuron(c, S, -12.6, -12.3, 0.45);
  // right page: the running head's twin is above; at the foot, a signature and a catchword
  typeOn(c, S, 'C2', { x: 2, y: -14.6, w: 3, h: 0.6 }, { id: 'gold/town/sig', size: 0.34, align: 'left' });
  typeOn(c, S, 'The', { x: 15.5, y: -14.6, w: 3, h: 0.6 }, { id: 'gold/town/catch', size: 0.34, align: 'right' });
}

/** the running heads over both pages */
function drawHeads(c: CanvasRenderingContext2D, S: Scale) {
  typeOn(c, S, A_BOOK.runningHead[0], { x: -19.6, y: 14.6, w: 12, h: 0.7 }, { id: 'gold/town/rh-l', caps: true, weight: 560, size: 0.34, align: 'left', tracking: 0.2 });
  typeOn(c, S, A_BOOK.runningHead[1], { x: 7.6, y: 14.6, w: 12, h: 0.7 }, { id: 'gold/town/rh-r', caps: true, weight: 560, size: 0.34, align: 'right', tracking: 0.2 });
  typeOn(c, S, '34', { x: -21, y: 14.6, w: 1.2, h: 0.7 }, { id: 'gold/town/folio-l', size: 0.34, align: 'left' });
  typeOn(c, S, '35', { x: 19.8, y: 14.6, w: 1.2, h: 0.7 }, { id: 'gold/town/folio-r', size: 0.34, align: 'right' });
}

/** a small flat engraved view of the town into any drawing (box in that drawing's cm): rooftops, church, wall */
export function drawTownView(c: CanvasRenderingContext2D, S: Scale, box: { x0: number; y0: number; x1: number; y1: number }, o: { wash?: CanvasRenderingContext2D; SW?: Scale } = {}) {
  const sx = (box.x1 - box.x0) / 39.2, sy = (box.y1 - box.y0) / 24;
  const T: Scale = {
    ...S,
    x: (X: number) => S.x(box.x0 + (X - PLATE.x0) * sx),
    y: (Y: number) => S.y(box.y0 + (Y - PLATE.y0) * sy),
    s: (d: number) => S.s(d * Math.min(sx, sy)),
  };
  const TW: Scale | undefined = o.SW ? { ...o.SW, x: (X: number) => o.SW!.x(box.x0 + (X - PLATE.x0) * sx), y: (Y: number) => o.SW!.y(box.y0 + (Y - PLATE.y0) * sy), s: (d: number) => o.SW!.s(d * Math.min(sx, sy)) } : undefined;
  let k = 0;
  for (let gy = 6.6; gy > -3.2; gy -= 1.4) for (let gx = -16.6; gx < 16.8; gx += 1.4) {
    k++;
    const dx = gx / 16.4, dy = (gy - 1.9) / 5.0;
    if (dx * dx + dy * dy > 0.9) continue;
    birdHouse(c, T, gx, gy, 1.0, 0.8, k, o.wash, TW);
  }
  townWall(c, T, wallPts(), { thick: 0.5, towers: 7, wash: o.wash, SW: TW });
}

// ---------------------------------------------------------------- the TownPlate
export interface TownFold {
  name: string;
  side: -1 | 1;
  x: number;
  y: number;
  w: number;
  h: number;
  group: THREE.Group;
  set: (raise: number) => void;
}

/**
 * the flap's own meadow (sweep 10 round 3, critic #11): what is printed on its face beside the river, the two trees
 * and the first flock. pathX: the footpath's x from the flap's centre (cm); hedgeY: the hedge's height above the flap's
 * foot, hedgeStep: a bush every this many cm; flock: more sheep (from the flap's centre); tufts: how many grass tufts.
 * `?flap=0` on the studio URL: the flap's face as before
 */
const FLAP_MEADOW = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('flap') === '0'),
  pathX: 0.9,
  hedgeY: 1.05,
  hedgeStep: 0.62,
  flock: [[-6.2, -1.2], [-5.6, -0.7], [2.0, -0.6], [2.7, -1.0]],
  tufts: 46,
};

export class TownPlate {
  readonly folds: TownFold[] = [];
  flap: { group: THREE.Group; set: (open: number) => void; glow: (front: number, back: number) => void } | null = null;
  readonly left: GdPage;
  readonly right: GdPage;

  private constructor(readonly book: GdBook, readonly name: string) {
    const s = book.spread(name);
    this.left = s.left;
    this.right = s.right;
  }

  /** page and page-local x for a spread X */
  static at(X: number): { side: -1 | 1; x: number } {
    return X < 0 ? { side: -1, x: X + GUTTER } : { side: 1, x: X - GUTTER };
  }

  static build(book: GdBook, name: string, o: { flap?: boolean; folds?: string[] } = {}) {
    const t = new TownPlate(book, name);
    for (const page of [t.left, t.right]) {
      const side = page.side;
      page.draw((c, S) => {
        PAGE_SIDE = side;
        const SS = spreadScale(S, side);
        page.paint((w, SW) => drawPlate(c, SS, w, spreadScale(SW, side)));
        drawMargins(c, SS);
        drawHeads(c, SS);
      });
      page.plate(side < 0 ? { x0: PLATE.x0 + GUTTER - 0.25, y0: PLATE.y0 - 0.25, x1: 11.6, y1: PLATE.y1 + 0.25 } : { x0: -11.6, y0: PLATE.y0 - 0.25, x1: PLATE.x1 - GUTTER + 0.25, y1: PLATE.y1 + 0.25 });
    }
    // the pop-ups
    for (const f of FOLDS) {
      if (o.folds && !o.folds.includes(f.name)) continue;
      const { side, x } = TownPlate.at(f.X);
      const page = side < 0 ? t.left : t.right;
      const fold = book.fold(page, {
        x,
        y: f.Y,
        w: f.f.w,
        h: f.f.h,
        px: 110,
        draw: (c, S) => facade(c, { ...S, y: (y: number) => S.y(y) }, f.f),
        paint: (c, S) => facadeWash(c, S, f.f),
        cut: (c, S) => facadeCut(c, S, f.f),
        back: (c, S) => {
          // the back of a fold: plain paper with the printer's set-off (a faint ghost) and a paste mark
          c.globalAlpha = 0.12;
          facade(c, S, f.f);
        },
      });
      // the fold piece is drawn centred; the fold geometry stands from its base: shift so the base is the hinge
      if (!TOWN_CAST) fold.group.traverse((m) => {
        m.castShadow = false;
      });
      t.folds.push({ name: f.name, side, x, y: f.Y, w: f.f.w, h: f.f.h, group: fold.group, set: fold.set });
    }
    if (o.flap) {
      const F = TOWN_FLAP;
      const { side, x } = TownPlate.at(F.X);
      const page = side < 0 ? t.left : t.right;
      // under the flap: the meadow where the people stand
      page.draw((c, S) => {
        const SS = spreadScale(S, side);
        const r = rectPts(F.X - F.w / 2, F.Y - F.h / 2, F.X + F.w / 2, F.Y + F.h / 2);
        c.save();
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#000';
        c.fill(pathCm(SS, r));
        c.restore();
        ground(c, SS, r, 0.07, 11);
        burin(c, SS, [[F.X - F.w / 2 + 0.3, F.Y - F.h / 2 + 0.9], [F.X + F.w / 2 - 0.3, F.Y - F.h / 2 + 0.9]], 0.03, { taper: 0.1 });
      });
      t.flap = book.flap(page, {
        x,
        y: F.Y,
        w: F.w,
        h: F.h,
        hinge: 'top',
        px: 90,
        z: F.z,
        draw: (c, S) => {
          // its face continues the plate: the river's lower bank and the meadow, so it hides in plain sight
          const FS: Scale = { ...S, x: (X: number) => S.x(X - F.X), y: (Y: number) => S.y(Y - F.Y) };
          c.save();
          c.beginPath();
          c.rect(0, 0, S.s(F.w), S.s(F.h));
          c.clip();
          river(c, FS, F.X - F.w / 2 - 1, F.X + F.w / 2 + 1, riverY, 1.5);
          ground(c, FS, rectPts(F.X - F.w / 2, F.Y - F.h / 2, F.X + F.w / 2, riverY(F.X) - 1.0), 0.1, 2);
          tree(c, FS, F.X + 3.2, F.Y - 1.4, 0.55, 31);
          tree(c, FS, F.X - 4.6, F.Y - 2.0, 0.5, 32);
          for (let x = F.X - F.w / 2 + 0.3; x < F.X + F.w / 2 - 0.3; x += 0.55 + 0.35 * Math.abs(Math.sin(x * 3.1))) {
            const by = riverY(x) - 0.82;
            for (let k = 0; k < 3; k++) burin(c, FS, [[x + k * 0.07, by], [x + k * 0.07 + 0.05 * (k - 1), by + 0.28 + 0.1 * k]], 0.016, { taper: 0.5 });
          }
          for (const [sx, sy] of [[F.X - 1.6, F.Y - 1.1], [F.X - 0.9, F.Y - 1.5], [F.X - 0.2, F.Y - 1.0], [F.X + 5.4, F.Y - 2.2], [F.X + 6.0, F.Y - 1.8]] as P[]) sheep(c, FS, sx, sy, 0.28);
          // (sweep 10 round 3, critic #11) the meadow is printed like the plate round it, so the flap lying flat is
          // a piece of the picture, not a blank patch: a footpath down from the bank to the flap's foot, a hedge of
          // bushes along its lower third, a second flock, the grass's tufts (FLAP_MEADOW)
          if (FLAP_MEADOW.on) {
            const M = FLAP_MEADOW;
            const x0 = F.X - F.w / 2, x1 = F.X + F.w / 2, yb = F.Y - F.h / 2;
            // the path: two fine wavering lines, dashed where the grass has grown over it
            for (const side of [-1, 1]) {
              for (let k = 0; k < 14; k++) {
                if (k % 4 === 3) continue;
                const u0 = k / 14, u1 = (k + 0.8) / 14;
                const at = (u: number): P => [F.X + M.pathX + 1.1 * Math.sin(u * 4.2 + 0.6) + side * 0.11, riverY(F.X + M.pathX) - 1.0 + (yb + 0.25 - (riverY(F.X + M.pathX) - 1.0)) * u];
                burin(c, FS, [at(u0), at(u1)], 0.03, { taper: 0.3 });
              }
            }
            // the hedge: small bushes along a gently bowed line, a gap where the path goes through
            for (let x = x0 + 0.7; x < x1 - 0.5; x += M.hedgeStep) {
              const u = (x - x0) / F.w;
              if (Math.abs(x - (F.X + M.pathX + 0.5)) < 0.75) continue;
              tree(c, FS, x, yb + M.hedgeY + 0.25 * Math.sin(u * 5.1), 0.2 + 0.05 * Math.sin(x * 7.3), 60 + Math.round(x * 3));
            }
            for (const [sx, sy] of M.flock as P[]) sheep(c, FS, F.X + sx, F.Y + sy, 0.26);
            // tufts: short strokes in threes, scattered by a fixed rule
            for (let i = 0; i < M.tufts; i++) {
              const tx = x0 + 0.4 + (F.w - 0.8) * ((i * 0.618034) % 1), ty = yb + 0.35 + (riverY(F.X) - 1.3 - yb - 0.35) * ((i * 0.381966 + 0.13) % 1);
              for (let k = -1; k <= 1; k++) burin(c, FS, [[tx + k * 0.06, ty], [tx + k * 0.11, ty + 0.2]], 0.022, { taper: 0.6 });
            }
          }
          c.restore();
          // the flap's cut edge
          c.strokeStyle = INKC.black;
          c.lineWidth = S.s(0.02);
          c.strokeRect(S.s(0.01), S.s(0.01), S.s(F.w - 0.02), S.s(F.h - 0.02));
        },
        paint: (c, S) => {
          const FS: Scale = { ...S, x: (X: number) => S.x(X - F.X), y: (Y: number) => S.y(Y - F.Y) };
          const band: P[] = [];
          for (let X = F.X - F.w / 2 - 1; X <= F.X + F.w / 2 + 1; X += 0.5) band.push([X, riverY(X) + 0.75]);
          for (let X = F.X + F.w / 2 + 1; X >= F.X - F.w / 2 - 1; X -= 0.5) band.push([X, riverY(X) - 0.75]);
          washPath(c, FS, band, PIG.water, { alpha: 0.55, stray: 0.1, seed: 77 });
          washPath(c, FS, rectPts(F.X - F.w / 2, F.Y - F.h / 2, F.X + F.w / 2, riverY(F.X) - 0.8), PIG.greenLight, { alpha: 0.25 });
          if (FLAP_MEADOW.on) {
            const M = FLAP_MEADOW;
            const x0 = F.X - F.w / 2, x1 = F.X + F.w / 2, yb = F.Y - F.h / 2;
            for (let x = x0 + 0.7; x < x1 - 0.5; x += M.hedgeStep) {
              if (Math.abs(x - (F.X + M.pathX + 0.5)) < 0.75) continue;
              const u = (x - x0) / F.w, hy = yb + M.hedgeY + 0.25 * Math.sin(u * 5.1);
              washPath(c, FS, ellipsePts(x, hy, 0.2, 0.17, 12), PIG.green, { alpha: 0.7, seed: 60 + Math.round(x * 3) });
            }
          }
          for (const [tx, ty, tr, sd] of [[F.X + 3.2, F.Y - 1.4, 0.55, 31], [F.X - 4.6, F.Y - 2.0, 0.5, 32]]) {
            for (const [dx, dy, rr] of [[0, 0.1, 0.62], [-0.45, -0.2, 0.48], [0.45, -0.18, 0.5], [-0.2, 0.5, 0.45], [0.28, 0.45, 0.42], [0.0, -0.45, 0.42]]) washPath(c, FS, ellipsePts(tx + dx * tr, ty + dy * tr, rr * tr, rr * tr * 0.9, 16), PIG.green, { alpha: 0.75, seed: sd });
          }
        },
        back: (c, S) => {
          // its back (seen when it stands): the people's own street, a row of house fronts, drawn upright for the
          // flap standing on its top edge (the piece's y runs the other way)
          const U: Scale = { ...S, y: (y: number) => S.y(-y) };
          const bx = { x0: -F.w / 2, y0: -F.h / 2, x1: F.w / 2, y1: F.h / 2 };
          sky(c, U, { x0: bx.x0, y0: bx.y0 + F.h * 0.55, x1: bx.x1, y1: bx.y1 }, 5);
          const fronts: FacadeOpts[] = [
            { kind: 'house', w: 2.7, h: 4.3, seed: 11, timber: true },
            { kind: 'cottage', w: 2.4, h: 3.2, seed: 12 },
            { kind: 'house', w: 2.8, h: 4.7, seed: 13, timber: true },
            { kind: 'house', w: 2.5, h: 4.0, seed: 14, timber: false },
            { kind: 'cottage', w: 2.3, h: 3.4, seed: 15 },
            { kind: 'house', w: 2.6, h: 4.5, seed: 16, timber: true },
          ];
          let x = bx.x0 + 0.1;
          for (const f of fronts) {
            const ox = x + f.w / 2, oy = bx.y0 + f.h / 2 + 0.05;
            facade(c, { ...U, x: (xx: number) => U.x(xx + ox), y: (yy: number) => U.y(yy + oy) }, f);
            x += f.w - 0.05;
          }
          borderRules(c, U, bx, { w: 0.05, gap: 0.15 });
        },
      });
    }
    return t;
  }

  /** a spot's page and page-local coords (TOWN_SPOTS, or any fold's base) */
  spot(name: string): { page: GdPage; x: number; y: number } {
    const s = TOWN_SPOTS[name];
    if (s) {
      const { side, x } = TownPlate.at(s[0]);
      return { page: side < 0 ? this.left : this.right, x, y: s[1] };
    }
    const f = this.folds.find((q) => q.name === name);
    if (f) return { page: f.side < 0 ? this.left : this.right, x: f.x, y: f.y };
    return { page: this.right, x: 0, y: 0 };
  }

  /** a world point at a spot or fold (z cm above the paper; for a fold, its middle height when standing) */
  point(name: string, z = 0, out = new THREE.Vector3()) {
    const f = this.folds.find((q) => q.name === name);
    const s = this.spot(name);
    return s.page.point(s.x, s.y, f ? f.h / 2 + z : z, out);
  }

  /** raise: 0 flat … 1 standing, for all folds or per fold name */
  /** flapGlow: the flap's back (the street) lit warm by the bounce off the page in front of it (0 = off) */
  update(_t: number, o: { raise?: number | ((name: string) => number); flap?: number; flapGlow?: number } = {}) {
    for (const f of this.folds) {
      const r = typeof o.raise === 'function' ? o.raise(f.name) : o.raise ?? 1;
      f.set(r);
    }
    if (this.flap) {
      this.flap.set(o.flap ?? 0);
      this.flap.glow(0, o.flapGlow ?? 0);
    }
  }
}

// ---------------------------------------------------------------- the town's people
/**
 * who stands where in the town (spot, role, variant, which way they face, a turn toward the candle). fold: the fold
 * standing 1.1-1.4 cm behind them. Lying flat (head up the page) such a figure's upper body lies across that fold's
 * hinge, under its card, so it must rise WITH that fold, on the same curve (the two stay parallel, the card always
 * behind the figure): risen after it, its head swung up from under the standing card and through it (the intro's
 * town, 14.5-15.3; the user's buried-heads class). Figures with no fold behind them rise on their own.
 */
export const TOWN_FOLK: { spot: string; role: Role; variant: number; facing: 1 | -1; turn: number; fold?: string }[] = [
  { spot: 'square', role: 'townswoman', variant: 1, facing: 1, turn: -0.4 },
  { spot: 'squareL', role: 'townsman', variant: 0, facing: 1, turn: -0.3 },
  { spot: 'squareR', role: 'child', variant: 1, facing: -1, turn: 0.2 },
  { spot: 'yard', role: 'washer', variant: 0, facing: 1, turn: -0.5, fold: 'cottage' },
  { spot: 'gate', role: 'townsman', variant: 1, facing: 1, turn: -0.35, fold: 'gate' },
  { spot: 'lane1', role: 'townswoman', variant: 0, facing: -1, turn: 0.3, fold: 'house1' },
  { spot: 'lane2', role: 'child', variant: 0, facing: 1, turn: -0.3 },
  { spot: 'lane4', role: 'townsman', variant: 2, facing: -1, turn: 0.3, fold: 'house4' },
  { spot: 'church', role: 'townswoman', variant: 2, facing: 1, turn: -0.4, fold: 'church' },
  { spot: 'lane5', role: 'townsman', variant: 3, facing: 1, turn: -0.4, fold: 'house2' },
];

/**
 * The town's people standing in the town plate's streets (C's paper figures, `height` cm for a grown man; printed
 * flat on the page until raised). folk.update(t, raise) with raise a number or (index) => 0..1; folk.figs[i].
 */
export function townFolk(book: GdBook, town: TownPlate, o: { height?: number; who?: typeof TOWN_FOLK } = {}) {
  const who = o.who ?? TOWN_FOLK;
  const figs = who.map((w) => {
    const f = new GdFigure({ role: w.role, variant: w.variant, height: o.height ?? 2.7, facing: w.facing, raised: 0 });
    const sp = town.spot(w.spot);
    const m = sp.page.mount(sp.x, sp.y);
    f.group.rotation.z = w.turn;
    m.add(f.group);
    book.adopt(f.group);
    return f;
  });
  return {
    figs,
    /** raise: a number, or (index, the fold behind them or undefined) => 0..1 */
    update(t: number, raise: number | ((i: number, fold?: string) => number)) {
      figs.forEach((f, i) => {
        f.setRaised(typeof raise === 'function' ? raise(i, who[i].fold) : raise);
        f.update(t);
      });
    },
  };
}

// ---------------------------------------------------------------- foreground life
function windmill(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, h: number, w?: CanvasRenderingContext2D, SW?: Scale) {
  const body: P[] = [[x - h * 0.28, y], [x + h * 0.28, y], [x + h * 0.2, y + h * 0.75], [x - h * 0.2, y + h * 0.75]];
  hatch(c, S, pathCm(S, body), { box: bboxOf(body), gap: 0.045, angle: Math.PI / 2, tone: (xx) => 0.25 + 0.6 * Math.max(0, (xx - x) / (h * 0.28) + 0.2), cross: 0.6 });
  outline(c, S, body, 0.035);
  const cap: P[] = [[x - h * 0.24, y + h * 0.75], [x + h * 0.24, y + h * 0.75], [x, y + h * 0.98]];
  hatch(c, S, pathCm(S, cap), { box: bboxOf(cap), gap: 0.04, angle: 0, tone: () => 0.6, cross: 2 });
  outline(c, S, cap, 0.03);
  // four lattice sails
  const hx = x, hy = y + h * 0.82;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.5;
    const tip: P = [hx + Math.cos(a) * h * 0.85, hy + Math.sin(a) * h * 0.85];
    burin(c, S, [[hx, hy], tip], 0.035, { taper: 0.1 });
    const n: P = [-Math.sin(a), Math.cos(a)];
    const sail: P[] = [[hx + Math.cos(a) * h * 0.2, hy + Math.sin(a) * h * 0.2], tip, [tip[0] + n[0] * h * 0.16, tip[1] + n[1] * h * 0.16], [hx + Math.cos(a) * h * 0.2 + n[0] * h * 0.16, hy + Math.sin(a) * h * 0.2 + n[1] * h * 0.16]];
    hatch(c, S, pathCm(S, sail), { box: bboxOf(sail), gap: 0.05, angle: a, tone: () => 0.3, cross: 0.2 });
    outline(c, S, sail, 0.02);
  }
  if (w && SW) washPath(w, SW, body, PIG.wall, { alpha: 0.5 });
}
function sheep(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, r: number) {
  const b = ellipsePts(x, y, r, r * 0.6, 16);
  outline(c, S, b, 0.018, { min: 0.6 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    burin(c, S, [[x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.3], [x + Math.cos(a + 0.6) * r * 0.55, y + Math.sin(a + 0.6) * r * 0.33]], 0.012, { taper: 0.4 });
  }
  c.beginPath();
  c.arc(S.x(x + r * 1.05), S.y(y + r * 0.15), S.s(r * 0.28), 0, Math.PI * 2);
  c.fill();
  for (const lx of [-0.5, -0.2, 0.3, 0.6]) burin(c, S, [[x + lx * r, y - r * 0.5], [x + lx * r, y - r * 0.95]], 0.02, { taper: 0 });
  // its little shadow, east
  burin(c, S, [[x + r * 0.2, y - r * 0.95], [x + r * 1.3, y - r * 0.85]], 0.04, { taper: 0.5 });
}
function cart(c: CanvasRenderingContext2D, S: Scale, x: number, y: number, s: number, w?: CanvasRenderingContext2D, SW?: Scale) {
  const box: P[] = [[x - s * 0.6, y + s * 0.3], [x + s * 0.6, y + s * 0.3], [x + s * 0.55, y + s * 0.7], [x - s * 0.55, y + s * 0.7]];
  hatch(c, S, pathCm(S, box), { box: bboxOf(box), gap: 0.04, angle: 0, tone: (xx) => 0.35 + 0.4 * Math.max(0, (xx - x) / (s * 0.6)), cross: 0.6 });
  outline(c, S, box, 0.03);
  const wheel = ellipsePts(x - s * 0.2, y + s * 0.25, s * 0.28, s * 0.28, 20);
  outline(c, S, wheel, 0.035, { min: 0.8 });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI;
    burin(c, S, [[x - s * 0.2 - Math.cos(a) * s * 0.26, y + s * 0.25 - Math.sin(a) * s * 0.26], [x - s * 0.2 + Math.cos(a) * s * 0.26, y + s * 0.25 + Math.sin(a) * s * 0.26]], 0.015, { taper: 0 });
  }
  burin(c, S, [[x + s * 0.6, y + s * 0.4], [x + s * 1.5, y + s * 0.35]], 0.03, { taper: 0.1 });
  // the horse: a plain silhouette in hatching
  const horse = smooth([[x + s * 1.5, y + s * 0.1], [x + s * 2.3, y + s * 0.1], [x + s * 2.4, y + s * 0.55], [x + s * 2.7, y + s * 0.8], [x + s * 2.55, y + s * 0.95], [x + s * 2.2, y + s * 0.6], [x + s * 1.55, y + s * 0.6]], true, 4);
  hatch(c, S, pathCm(S, horse), { box: bboxOf(horse), gap: 0.035, angle: 0.4, tone: () => 0.7, cross: 0.5 });
  outline(c, S, horse, 0.025);
  for (const lx of [1.6, 1.8, 2.15, 2.3]) burin(c, S, [[x + lx * s, y + s * 0.15], [x + lx * s, y - s * 0.25]], 0.03, { taper: 0 });
  if (w && SW) washPath(w, SW, box, PIG.timber, { alpha: 0.5 });
}
