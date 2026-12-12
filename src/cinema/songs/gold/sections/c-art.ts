import type { GdBook, GdPage, Scale } from '../../../heroes/gd-book.ts';
import { INKC } from '../../../heroes/gd-book.ts';
import { setType, dropCap, hatch, pathCm, smooth, burin, ruleOrn, fleuron, borderRules, washPath, outline, rectPts, type P } from '../../../heroes/gd-print.ts';
import { GD } from '../palette.ts';
import { GD_V2 } from '../copy.ts';

/** a straight engraved line needs points along it (burin tapers each END to nothing) */
const sub = (a: [number, number], b: [number, number], n = 16): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as [number, number]);


/**
 * V2's printed pages (builder C): the running heads, the chapter text, the plates' engraved grounds, the ledger,
 * the captions. Everything is drawn into gd-book's page canvases in page cm (x right, y up the page; a page is
 * 22 × 32, centred on 0). Every word comes from copy.ts › GD_V2. Layout constants (cm) are named here so a
 * figure, a prop or a caption can be moved in one place.
 */

/** where things stand (page cm) on each spread; the section mounts figures and props here */
/**
 * the caption under the balance, in two lines centred under it (sweep 9, critic #3: in one line across the page, 19.2 cm,
 * the scales shot cut it at the right edge in 16:9, "…the cost of being wr", and at both in 9:16): the box (page cm)
 */
const SCALES_CAP = { x: -6.0, w: 11.0, h: 1.5 };
/** the council plate's caption, two lines centred under the plate (sweep 10 round 8): the box (page cm). `&platecap=0`:
 *  one line across the page, as before */
const PLATE_CAP = { x: -4.5, w: 9.0, h: 1.5 };
const PLATE_CAP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('platecap') === '0';
export const LAYOUT = {
  council: {
    /** the town's alchemists in a row on the left page (x of each; the brother last, nearest the gutter) */
    rowY: -4.2,
    rowX: [-7.6, -4.4, -1.2, 2.0, 6.4],
    /** the elders behind the council table (right page) */
    eldersY: 6.6,
    eldersX: [-6.8, -3.4, 0.0, 3.4, 6.8],
    tableY: 4.3,
    /** the chamber's back wall (a fold behind the elders) */
    wallY: 11.4,
    wallW: 18.4,
    wallH: 9.6,
    tableW: 17,
    tableH: 3.3,
    plate: { x0: -9.6, y0: 1.2, x1: 9.6, y1: 14.2 },
    chest: [5.0, -6.4] as P,
    sister: [-5.6, -8.4] as P,
    pull: { x: -4.4, y: 2.5, w: 1.1, len: 3.6, travel: 3.0 },
    /**
     * the reader's note at the foot of the left page, under the row: two lines under the row's middle (16:9 breaks
     * after "lab,"; 9:16's narrower `noteP`, a hair smaller, sits where the row shot's frame is before and after its
     * push toward the brother on "you included"), so it stays whole (sweep 7: one line across the page's width,
     * "Today:" ran off the frame's left edge, 75.9-77.6, both aspects)
     */
    note: { x: -4.9, y: -8.4, w: 11.0, h: 2.8 },
    noteP: { x: -2.5, y: -8.4, w: 8.8, h: 4.0 },
    /** 9:16's note is written large, in three lines, so it fills the page's foot in the row shot (v2.ts `ROW_P`) */
    noteSetP: { size: 0.82, lines: 3 },
    /** the row's caption under the row, right of its middle (sweep 7: set at the page's left edge, it was cut by the
     *  row shot's frame; centred on the page, 9:16's push toward the brother cut its "The") */
    rowCap: { x: -4.0, w: 10.8 },
  },
  scales: {
    balance: [0.0, -1.0] as P,
    plate: { x0: -9.8, y0: -7.0, x1: 9.8, y1: 14.4 },
    brother: [6.2, -9.8] as P,
    sister: [7.4, -11.2] as P,
  },
  principles: {
    /** all on the right page: the brother left of the card (his pointing hand reaches its edge), the sister right */
    card: [-1.0, -4.6] as P,
    brother: [-8.4, -6.6] as P,
    sister: [6.4, -7.4] as P,
    /** the reader's notes: the recipes note at the brother's feet (after 'fail?'), the burden at the sister's (from 'name') */
    noteRecipes: { x: -10.4, y: -9.0, w: 9.6, h: 3.6 },
    noteBurden: { x: -1.8, y: -9.6, w: 11.6, h: 4.4 },
    /** 9:16: stacked under the card, in the x range every two-shot holds */
    noteRecipesP: { x: -5.4, y: -9.2, w: 8.8, h: 2.7 },
    noteBurdenP: { x: -5.4, y: -12.0, w: 11.0, h: 3.0 },
  },
};

const W = 11, H = 16;

/** running head and folio */
function head(c: CanvasRenderingContext2D, S: Scale, text: string, folio: string, side: -1 | 1, id: string) {
  setType(c, S, text, { x: -7, y: H - 1.4, w: 14, h: 0.7 }, { caps: true, id: `${id}-head`, tracking: 0.22, lines: 1 });
  setType(c, S, folio, { x: side < 0 ? -W + 1.4 : W - 3.0, y: H - 1.4, w: 1.6, h: 0.7 }, { id: `${id}-folio`, align: side < 0 ? 'left' : 'right', lines: 1 });
  burin(c, S, sub([-W + 1.4, H - 2.3], [W - 1.4, H - 2.3]), 0.03, { taper: 0.02 });
}

/** a printed ground the figures stand on: a strip of horizontal hatching that thickens toward the reader */
function ground(c: CanvasRenderingContext2D, S: Scale, x0: number, x1: number, y: number, depth = 1.6, seed = 1) {
  const pts: P[] = [[x0, y + depth * 0.35], [x1, y + depth * 0.35], [x1 + 0.3, y - depth * 0.65], [x0 - 0.3, y - depth * 0.65]];
  const p = pathCm(S, pts);
  hatch(c, S, p, { gap: 0.07, angle: 0.0, tone: (x, yy) => 0.12 + 0.55 * Math.max(0, (y + depth * 0.35 - yy) / depth) * (0.75 + 0.25 * Math.sin(x * 2.1 + seed)), cross: 0.55, box: { x0: x0 - 0.4, y0: y - depth, x1: x1 + 0.4, y1: y + depth } });
  // tufts of grass and pebbles along the front edge
  for (let i = 0; i < 26; i++) {
    const x = x0 + (i / 25) * (x1 - x0) + Math.sin(i * 3.1 + seed) * 0.2;
    const yy = y - depth * 0.62 + Math.cos(i * 1.7) * 0.05;
    for (let k = -1; k <= 1; k++) burin(c, S, sub([x, yy], [x + k * 0.08, yy + 0.22 + 0.06 * Math.sin(i + k)]), 0.02, { taper: 0.4 });
  }
}

// ================================================================ the council spread

export function drawCouncil(book: GdBook, L: GdPage, R: GdPage) {
  const C = GD_V2.council;
  const K = LAYOUT.council;
  // ---- left page: the chapter's text, then the town's alchemists on their printed ground
  L.draw((c, S) => {
    head(c, S, C.headL, C.folioL, -1, 'gold/v2/council-L');
    setType(c, S, C.textHead, { x: -9.6, y: 13.0, w: 19.2, h: 0.9 }, { caps: true, id: 'gold/v2/chap', lines: 1 });
    ruleOrn(c, S, -4, 4, 11.8);
    dropCap(c, S, C.text[0], { x: -9.6, y: 11.2, s: 2.5 }, { id: 'gold/v2/initial' });
    setType(c, S, C.text.slice(1), { x: -6.8, y: 11.2, w: 16.4, h: 2.5 }, { id: 'gold/v2/text-a', align: 'left', valign: 'top', lines: 3, size: 0.52, lineHeight: 1.3 });
    // the rest of the paragraph runs full measure under the initial (the fitter sets both blocks at one size)
    ground(c, S, -9.6, 9.6, K.rowY, 1.8, 2);
    setType(c, S, C.rowCaption, { x: K.rowCap.x, y: K.rowY - 1.6, w: K.rowCap.w, h: 0.85 }, { italic: true, size: 0.5, id: 'gold/v2/row-cap', lines: 1, align: 'center' });
    // a catchword and a signature at the foot
    setType(c, S, 'G 3', { x: -2, y: -14.2, w: 4, h: 0.5 }, { id: 'gold/v2/sig', lines: 1 });
  });
  // ---- right page: the council plate (a chamber with arched windows), the chest's ground, the pull-tab's slot
  R.plate(K.plate);
  R.draw((c, S) => {
    head(c, S, C.headR, C.folioR, 1, 'gold/v2/council-R');
    const P0 = K.plate;
    borderRules(c, S, { x0: P0.x0 + 0.3, y0: P0.y0 + 0.3, x1: P0.x1 - 0.3, y1: P0.y1 - 0.3 }, { w: 0.04 });
    setType(c, S, C.plateNo, { x: P0.x1 - 3.6, y: P0.y1 + 0.9, w: 3.3, h: 0.6 }, { caps: true, id: 'gold/v2/plate-no', align: 'right', lines: 1 });
    // the chamber's floor: square flagstones, every other one hatched (the camera gives the perspective);
    // its back wall stands up behind the elders as a fold (chamberWall)
    const floor = pathCm(S, rectPts(P0.x0 + 0.6, P0.y0 + 0.6, P0.x1 - 0.6, P0.y1 - 0.6));
    hatch(c, S, floor, { gap: 0.1, angle: 0, tone: () => 0.06, cross: 2, box: { x0: P0.x0, y0: P0.y0, x1: P0.x1, y1: P0.y1 } });
    const tile = 1.6;
    for (let ix = 0; ix < 12; ix++) for (let iy = 0; iy < 8; iy++) {
      const x0 = P0.x0 + 0.6 + ix * tile, y0 = P0.y0 + 0.6 + iy * tile;
      if (x0 + tile > P0.x1 - 0.5 || y0 + tile > P0.y1 - 0.5) continue;
      if ((ix + iy) % 2) hatch(c, S, pathCm(S, rectPts(x0, y0, x0 + tile, y0 + tile)), { gap: 0.07, angle: 0.785, tone: () => 0.5, cross: 0.45, box: { x0, y0, x1: x0 + tile, y1: y0 + tile } });
      outline(c, S, rectPts(x0, y0, x0 + tile, y0 + tile), 0.02, { closed: true });
    }
    // caption under the plate
    // (sweep 10 round 8, critic 8 defect 10) two lines centred under the plate, as the scales' caption: in one line
    // across the page (19.2 cm) 9:16's heads shot cut it at the right edge, "The Elders of the Towne in Cou"
    if (PLATE_CAP_OLD) setType(c, S, C.plateCaption, { x: -9.6, y: P0.y0 - 0.3, w: 19.2, h: 0.8 }, { italic: true, id: 'gold/v2/plate-cap', lines: 1 });
    else setType(c, S, C.plateCaption, { x: PLATE_CAP.x, y: P0.y0 - 0.3, w: PLATE_CAP.w, h: PLATE_CAP.h }, { italic: true, id: 'gold/v2/plate-cap', lines: 2, align: 'center' });
    // the chest's printed ground
    ground(c, S, K.chest[0] - 4.0, K.chest[0] + 4.0, K.chest[1] - 0.4, 1.4, 5);
    // the sister's ground
    ground(c, S, K.sister[0] - 3.4, K.sister[0] + 3.0, K.sister[1], 1.4, 7);
  });
  R.paint((c, S) => {
    const P0 = K.plate;
    // the floor's stones a pale ochre
    washPath(c, S, rectPts(P0.x0 + 0.6, P0.y0 + 0.6, P0.x1 - 0.6, P0.y1 - 0.6), GD.ochre, { alpha: 0.3 });
  });
}

/**
 * the council chamber's back wall, standing up behind the elders as a fold: ashlar courses, three arched windows
 * of leaded glass, a coat of arms over the middle one (w × h cm, centred; the fold's foot is its bottom edge)
 */
export function chamberWall(w: number, h: number) {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const wins = [-w * 0.3, 0, w * 0.3];
  const winPts = (wx: number): P[] => smooth([[wx - 1.25, y0 + 1.6], [wx - 1.25, y0 + 5.4], [wx, y0 + 7.0], [wx + 1.25, y0 + 5.4], [wx + 1.25, y0 + 1.6]], false, 8);
  return {
    draw: (c: CanvasRenderingContext2D, S: Scale) => {
      const wall = pathCm(S, rectPts(x0, y0, x1, y1));
      hatch(c, S, wall, { gap: 0.085, angle: 0, tone: (x, y) => 0.24 + 0.22 * Math.abs(x) / (w / 2) + 0.12 * (y - y0) / h, cross: 0.55, box: { x0, y0, x1, y1 } });
      // the ashlar courses
      for (let row = 0; row * 0.95 < h; row++) {
        const y = y0 + row * 0.95;
        burin(c, S, sub([x0, y], [x1, y], 30), 0.03, { taper: 0.01 });
        for (let k = 0; k < 9; k++) {
          const x = x0 + ((k + (row % 2) * 0.5) / 9) * w;
          burin(c, S, sub([x, y], [x, y + 0.95], 4), 0.025, { taper: 0.05 });
        }
      }
      for (const wx of wins) {
        const wp = pathCm(S, [...winPts(wx)]);
        c.save();
        c.globalCompositeOperation = 'destination-out';
        c.fill(wp);
        c.restore();
        c.save();
        c.globalCompositeOperation = 'lighter';
        outline(c, S, winPts(wx), 0.07, { closed: true });
        c.save();
        c.clip(wp);
        for (let k = -8; k <= 8; k++) {
          burin(c, S, sub([wx + k * 0.42 - 3.5, y0 + 1.0], [wx + k * 0.42 + 3.5, y0 + 8.0], 20), 0.02, { taper: 0.01 });
          burin(c, S, sub([wx + k * 0.42 + 3.5, y0 + 1.0], [wx + k * 0.42 - 3.5, y0 + 8.0], 20), 0.02, { taper: 0.01 });
        }
        c.restore();
        // the deep reveal round each window
        outline(c, S, winPts(wx).map(([x, y]) => [wx + (x - wx) * 1.18, y0 + 1.6 + (y - y0 - 1.6) * 1.08] as P), 0.04, { closed: true });
        c.restore();
      }
      // a shield of the town's arms over the middle window
      const sh: P[] = smooth([[-0.8, y1 - 0.6], [0.8, y1 - 0.6], [0.8, y1 - 1.7], [0, y1 - 2.4], [-0.8, y1 - 1.7]], true, 6);
      hatch(c, S, pathCm(S, sh), { gap: 0.06, angle: Math.PI / 2, tone: () => 0.4, cross: 2, box: { x0: -1, y0: y1 - 2.5, x1: 1, y1: y1 - 0.5 } });
      outline(c, S, sh, 0.05, { closed: true });
      // the cornice along the top
      burin(c, S, sub([x0, y1 - 0.12], [x1, y1 - 0.12], 30), 0.08, { taper: 0.0 });
    },
    paint: (c: CanvasRenderingContext2D, S: Scale) => {
      washPath(c, S, rectPts(x0, y0, x1, y1), GD.ochre, { alpha: 0.32 });
      for (const wx of wins) washPath(c, S, winPts(wx), GD.azurite, { alpha: 0.42 });
      washPath(c, S, smooth([[-0.8, y1 - 0.6], [0.8, y1 - 0.6], [0.8, y1 - 1.7], [0, y1 - 2.4], [-0.8, y1 - 1.7]], true, 6), GD.vermilion, { alpha: 0.6 });
    },
  };
}

/** the council table's front (a fold standing in front of the elders): a cloth with a fringe, papers, an inkwell */
export function tableFront(w: number, h: number) {
  return {
    draw: (c: CanvasRenderingContext2D, S: Scale) => {
      const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
      // the table top's edge (a moulded board) and the cloth falling in folds
      const cloth = pathCm(S, [[x0 + 0.1, y1 - 0.5], [x1 - 0.1, y1 - 0.5], [x1 - 0.1, y0 + 0.5], [x0 + 0.1, y0 + 0.5]]);
      hatch(c, S, cloth, { gap: 0.08, angle: Math.PI / 2, tone: (x) => 0.2 + 0.32 * (0.5 + 0.5 * Math.sin(x * 2.6)), cross: 0.45, box: { x0, y0, x1, y1 } });
      for (let k = 0; k < 14; k++) {
        const x = x0 + 0.6 + (k / 13) * (w - 1.2);
        burin(c, S, sub([x, y1 - 0.55], [x + 0.08 * Math.sin(k), y0 + 0.6]), 0.03, { taper: 0.2 });
      }
      outline(c, S, rectPts(x0 + 0.1, y0 + 0.5, x1 - 0.1, y1 - 0.5), 0.05, { closed: true });
      const top = pathCm(S, rectPts(x0, y1 - 0.5, x1, y1));
      hatch(c, S, top, { gap: 0.06, angle: 0, tone: () => 0.45, cross: 2, box: { x0, y0: y1 - 0.5, x1, y1 } });
      outline(c, S, rectPts(x0, y1 - 0.5, x1, y1), 0.04, { closed: true });
      // the fringe
      for (let k = 0; k < 60; k++) {
        const x = x0 + 0.2 + (k / 59) * (w - 0.4);
        burin(c, S, sub([x, y0 + 0.52], [x + 0.03, y0 + 0.12]), 0.025, { taper: 0.3 });
      }
      // a tassel at each corner
      for (const sx of [x0 + 0.3, x1 - 0.3]) fleuron(c, S, sx, y0 + 0.3, 0.35, Math.PI);
    },
    paint: (c: CanvasRenderingContext2D, S: Scale) => {
      washPath(c, S, rectPts(-w / 2 + 0.1, -h / 2 + 0.5, w / 2 - 0.1, h / 2 - 0.5), GD.verdigris, { alpha: 0.9 });
      washPath(c, S, rectPts(-w / 2, h / 2 - 0.5, w / 2, h / 2), GD.oak, { alpha: 0.5 });
    },
  };
}

/** the pull-tab's face */
export function pullFace(len: number, w: number) {
  return {
    draw: (c: CanvasRenderingContext2D, S: Scale) => {
      setType(c, S, GD_V2.council.pull, { x: len / 2 - 2.0, y: w / 2 - 0.15, w: 1.8, h: w - 0.3 }, { caps: true, id: 'gold/v2/pull', lines: 1, weight: 700 });
      // a little pointing hand toward the pull
      burin(c, S, sub([-len / 2 + 0.3, 0], [len / 2 - 2.3, 0]), 0.03, { taper: 0.05 });
      outline(c, S, rectPts(-len / 2 + 0.08, -w / 2 + 0.08, len / 2 - 0.08, w / 2 - 0.08), 0.03, { closed: true });
    },
    paint: (c: CanvasRenderingContext2D, S: Scale) => washPath(c, S, rectPts(-len / 2, -w / 2, len / 2, w / 2), GD.vermilion, { alpha: 0.35 }),
  };
}

// ================================================================ the scales spread

export function drawScales(L: GdPage, R: GdPage) {
  const C = GD_V2.scales;
  const K = LAYOUT.scales;
  L.draw((c, S) => {
    head(c, S, C.headL, C.folioL, -1, 'gold/v2/scales-L');
    // the brother's ledger, set as an account: a heading, rows with dotted leaders, a rule and the sum
    setType(c, S, C.ledgerHead, { x: -9.4, y: 12.8, w: 18.8, h: 1.1 }, { caps: true, weight: 700, id: 'gold/v2/ledger-head', lines: 1 });
    ruleOrn(c, S, -5, 5, 11.4);
    C.ledger.forEach((r, i) => {
      const y = 10.4 - i * 1.55;
      setType(c, S, r.what, { x: -9.4, y, w: 11.8, h: 0.85 }, { italic: true, id: `gold/v2/ledger-${i}`, align: 'left', lines: 1 });
      setType(c, S, r.n, { x: 3.2, y, w: 6.2, h: 0.85 }, { id: `gold/v2/ledger-n${i}`, align: 'right', lines: 1 });
      for (let k = 0; k < 9; k++) burin(c, S, sub([1.0 + k * 0.28, y - 0.62], [1.06 + k * 0.28, y - 0.62]), 0.05, { taper: 0.3 });
    });
    const ys = 10.4 - C.ledger.length * 1.55;
    burin(c, S, sub([-1.0, ys + 0.25], [9.4, ys + 0.25]), 0.035, { taper: 0.02 });
    setType(c, S, C.ledgerSum, { x: -9.4, y: ys - 0.1, w: 18.8, h: 0.95 }, { caps: true, weight: 640, id: 'gold/v2/ledger-sum', align: 'right', lines: 1 });
    ground(c, S, K.brother[0] - 3.4, K.brother[0] + 3.4, K.brother[1], 1.4, 3);
  });
  L.paint((c, S) => washPath(c, S, rectPts(-9.8, 13.0, 9.8, 11.6), GD.vermilion, { alpha: 0.12 }));
  R.plate(K.plate);
  R.draw((c, S) => {
    head(c, S, C.headR, C.folioR, 1, 'gold/v2/scales-R');
    const P0 = K.plate;
    borderRules(c, S, { x0: P0.x0 + 0.3, y0: P0.y0 + 0.3, x1: P0.x1 - 0.3, y1: P0.y1 - 0.3 }, { w: 0.04 });
    // a plain engraved ground for the balance: a tiled floor and a curtain swag at the top
    const floor = pathCm(S, rectPts(P0.x0 + 0.6, P0.y0 + 0.6, P0.x1 - 0.6, P0.y0 + 4.0));
    hatch(c, S, floor, { gap: 0.08, angle: 0, tone: (x, y) => 0.1 + 0.25 * (P0.y0 + 4 - y) / 3.4, cross: 2, box: { x0: P0.x0, y0: P0.y0, x1: P0.x1, y1: P0.y0 + 4 } });
    for (let k = -9; k <= 9; k++) burin(c, S, sub([k * 1.0, P0.y0 + 4.0], [k * 1.6, P0.y0 + 0.6]), 0.02, { taper: 0.02 });
    const swag: P[] = smooth([[P0.x0 + 0.6, P0.y1 - 0.6], [-4, P0.y1 - 2.4], [0, P0.y1 - 1.2], [4, P0.y1 - 2.4], [P0.x1 - 0.6, P0.y1 - 0.6]], false, 10);
    const swagP = pathCm(S, [...swag, [P0.x1 - 0.6, P0.y1 - 0.6]]);
    hatch(c, S, swagP, { gap: 0.07, angle: Math.PI / 2, tone: (x) => 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(x * 2.2)), cross: 0.5, box: { x0: P0.x0, y0: P0.y1 - 3, x1: P0.x1, y1: P0.y1 } });
    setType(c, S, C.caption, { x: SCALES_CAP.x, y: P0.y0 - 0.25, w: SCALES_CAP.w, h: SCALES_CAP.h }, { italic: true, id: 'gold/v2/scales-cap', lines: 2, align: 'center' });
    ground(c, S, K.sister[0] - 3.0, K.sister[0] + 3.0, K.sister[1], 1.3, 9);
  });
  R.paint((c, S) => {
    const P0 = K.plate;
    washPath(c, S, rectPts(P0.x0 + 0.6, P0.y0 + 0.6, P0.x1 - 0.6, P0.y0 + 4.0), GD.verdigris, { alpha: 0.2 });
    washPath(c, S, smooth([[P0.x0 + 0.6, P0.y1 - 0.6], [-4, P0.y1 - 2.4], [0, P0.y1 - 1.2], [4, P0.y1 - 2.4], [P0.x1 - 0.6, P0.y1 - 0.6]], true, 8), GD.vermilion, { alpha: 0.4 });
  });
}

// ================================================================ the principles spread

export function drawPrinciples(L: GdPage, R: GdPage) {
  const C = GD_V2.principles;
  const K = LAYOUT.principles;
  L.draw((c, S) => {
    head(c, S, C.headL, C.folioL, -1, 'gold/v2/prin-L');
    // the page is empty but for a fleuron: there is nothing to set down
    fleuron(c, S, 0, 10.5, 1.0);
  });
  R.draw((c, S) => {
    head(c, S, C.headR, C.folioR, 1, 'gold/v2/prin-R');
    ground(c, S, K.card[0] - 5.4, K.card[0] + 5.4, K.card[1], 1.2, 6);
    ground(c, S, K.brother[0] - 2.2, K.brother[0] + 2.4, K.brother[1], 1.2, 4);
    ground(c, S, K.sister[0] - 2.4, K.sister[0] + 2.4, K.sister[1], 1.2, 8);
  });
  void INKC;
}
