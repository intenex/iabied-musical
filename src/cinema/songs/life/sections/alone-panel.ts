import { WL } from '../palette.ts';
import { SHARED, C_ALONE } from '../copy.ts';
import { banderole, house, place } from '../../../heroes/wl-figures.ts';
import type { AloneTimes } from './c-time.ts';
import { h1, houseHoles, lerp, merge, spline, type P2, type Sched, type Stitch, type StitchPlan } from './c-plan.ts';

/**
 * PANEL 5 · 2023–2026 · NOT ALONE (builder C; the panel's design, imported by any builder's wide shot). It hangs
 * on the CROSSING SCREEN (wl-hall: an oak beam across the hall at x 29, the cloth from z 0.5 to 5.5, its front
 * facing west), so its back can be seen.
 *
 * Read left to right (north to south, from the west):
 *   THE HOUSES: a long row of little stitched houses, one person in each window, and from each window a
 *     banderole IS IT ONLY ME? (worked one after another along the row on "Wouldn't it be silly…"); the caption
 *     HERE EACH THINKS THEY ARE THE ONLY ONE along the top. Over the roofs, on "You're not alone!", a walnut band is
 *     laid and THEY WERE NOT ALONE couched on it in gold (gold on a dark laid ground reads even with the sun behind
 *     THEY WERE NOT ALONE (couched on "alone!").
 *   THE LETTER: a stitched sheet, A PUBLIC LETTER · 28 JULY 2026, its one legible line PLEASE FIND A WAY TO SLOW IT
 *     DOWN, then lines of stitched scribble; and round it THE SIGNATURES, a thousand illegible stitched scribbles
 *     in many wools (never real names), worked faster and faster from "Twenty twenty-six" to "names"; the
 *     caption HERE OVER A THOUSAND WHO BUILD AI SIGN THEIR NAMES along the top.
 *   THE BACK: ONE THREAD. A single madder travelling thread on the back of the cloth runs from every window to the
 *     next, on through the letter and through every signature (`panel5Back()`: back-only polylines for the kit's
 *     backThread). Seen from the back on "alone,"; shown through the linen as a shadow by the backlit sun on
 *     "You're not alone!".
 *
 * Panel-local metres (c-plan.ts): x along the cloth from its north end (reading left to right from the west), y up
 * from the bottom hem; the main register is 0.08–0.42. `panel5()` is the timeless plan (ids 'p5.*'),
 * `panel5Sched(T)` when its parts are worked, `panel5Back()` the travelling thread. P5 has the cameras' points.
 */

/** the gold's couched thread width (m): bold, so THEY WERE NOT ALONE reads across the hall (the polish pass: 0.0055 read as a
 * dotted outline at the payoff; now several couched pairs side by side, solid gold strokes) */
export const GOLD_W = 0.0095;

/** the panel's length (m): the crossing screen's cloth (wl-hall) */
export const P5_LEN = 5.0;

export const P5 = {
  /** the houses: count, first centre x, spacing, ground line, size */
  houses: { n: 10, x0: 0.17, dx: 0.245, ground: 0.094, w: 0.12, h: 0.08 },
  /** the banderoles over the roofs: offset from the house centre, centre y, size */
  scroll: { dx: 0.0, y: 0.263, w: 0.19, h: 0.03 },
  /** the gold band over the roofs (THEY WERE NOT ALONE) */
  gold: { x: 0.42, y: 0.296, w: 1.72, h: 0.064 },
  /** the band laid under the gold: margin round the words (m) and its wool */
  goldGround: { m: 0.014, wool: WL.walnut },
  /** the top caption band */
  capY0: 0.38,
  capY1: 0.417,
  /** the letter (a stitched sheet) */
  letter: { x: 2.66, y: 0.175, w: 0.56, h: 0.192 },
  /** the signature field: [x0, y0, x1, y1] blocks (under the letter, then the long stretch south of it) */
  field: [
    [2.66, 0.092, 3.22, 0.165],
    [3.28, 0.092, 4.92, 0.368],
  ] as [number, number, number, number][],
  /** how many signatures (over a thousand) */
  sigs: 1040,
  /** points of interest (cameras; panel-local m) */
  poi: {
    rowStart: [0.4, 0.24] as P2,
    rowEnd: [2.3, 0.24] as P2,
    rowMid: [1.27, 0.25] as P2,
    gold: [1.28, 0.329] as P2,
    letter: [2.94, 0.27] as P2,
    firstSig: [3.3, 0.33] as P2,
    field: [3.8, 0.23] as P2,
  },
};

/** the houses' centres and their windows (panel-local), from wl-figures' house anchors */
export function houseSpots() {
  const H = P5.houses;
  return Array.from({ length: H.n }, (_, i) => {
    const x = H.x0 + i * H.dx;
    const hp = house({ w: H.w, h: H.h, seed: 3 + i * 7, id: `p5.house.${i}` });
    return { x, plan: place(hp, { at: [x, H.ground] }), window: [x + hp.anchors.window[0], H.ground + hp.anchors.window[1]] as P2, mouth: [x + hp.anchors.mouth[0], H.ground + hp.anchors.mouth[1]] as P2, roof: [x + hp.anchors.roof[0], H.ground + hp.anchors.roof[1]] as P2 };
  });
}

// ------------------------------------------------------------------ the signatures

/** a signature's shape (× its x-height h): the capital's loop and a tall hump (base + random), the flourish's dip
 *  under the name; and its size in its cell (x-height and width × the cell's, jitter × the cell's). Sweep 7: the
 *  loops of one row reached into the next (a capital 1.8 h over a flourish 0.3 h under, h 0.62 of the row pitch), so
 *  the names touched like a crammed petition; now a name's whole height, stroke and jitter fit inside its row and its
 *  width inside its column, so every one stands apart (a finer stroke, 1.2 mm, was 1.6: the small loops stay open) */
const SIG_SHAPE = { cap: [1.15, 0.25], tall: [1.0, 0.25], under: 0.16 };
const SIG_CELL = { h: 0.5, w: [0.62, 0.16], jx: 0.06, jy: 0.08, stroke: 0.0012 };

/** one illegible signature: a capital loop, a run of humps with the odd ascender, a flourish (slanted cursive) */
function scribble(seed: number, w: number, h: number): P2[] {
  const r = (k: number) => h1(seed * 13.7 + k * 3.1);
  const pts: P2[] = [];
  const S = SIG_SHAPE;
  // the capital: a tall loop
  const capH = h * (S.cap[0] + S.cap[1] * r(1));
  const cx = 0.12 * w;
  pts.push([0.02 * w, 0.2 * h], [cx - 0.06 * w, capH * 0.9], [cx + 0.02 * w, capH], [cx + 0.06 * w, capH * 0.5], [cx - 0.02 * w, 0.05 * h], [cx + 0.1 * w, 0.4 * h]);
  // the humps
  const n = 3 + Math.floor(r(2) * 5);
  let x = cx + 0.1 * w;
  const step = (0.72 * w) / n;
  for (let k = 0; k < n; k++) {
    const tall = r(10 + k) < 0.22;
    const top = tall ? h * (S.tall[0] + S.tall[1] * r(20 + k)) : h * (0.45 + 0.35 * r(30 + k));
    pts.push([x + step * 0.35, top], [x + step * 0.7, 0.02 * h + 0.1 * h * r(40 + k)]);
    x += step;
  }
  // the flourish: a stroke back under the name, or a tail
  if (r(3) < 0.55) pts.push([x + 0.05 * w, 0.25 * h], [x - 0.15 * w, -S.under * h], [0.15 * w, -S.under * 0.8 * h * (0.5 + r(4))]);
  else pts.push([x + 0.08 * w, 0.6 * h], [x + 0.12 * w, 0.1 * h]);
  const sl = 0.28;
  return spline(pts.map(([px, py]) => [px + py * sl, py] as P2), 5);
}

const SIG_WOOLS = [WL.walnut, WL.walnut, WL.walnut, WL.woad, WL.woad, WL.madder, WL.madderDeep, WL.sage, WL.sage, WL.ash];

/** the signatures' cells, nearest the letter first (the field grows out from it) */
export function signatureSpots() {
  const cells: { x: number; y: number; w: number; h: number; d: number; a: number }[] = [];
  const cw = 0.043, ch = 0.0118;
  for (const [x0, y0, x1, y1] of P5.field) {
    const cols = Math.floor((x1 - x0) / cw), rows = Math.floor((y1 - y0) / ch);
    const ox = x0 + (x1 - x0 - cols * cw) / 2, oy = y0 + (y1 - y0 - rows * ch) / 2;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const jx = (h1(cells.length * 2.3 + 1) - 0.5) * cw * SIG_CELL.jx;
        const jy = (h1(cells.length * 3.9 + 2) - 0.5) * ch * SIG_CELL.jy;
        const x = ox + c * cw + (r % 2 ? cw * 0.5 : 0) * 0.5 + jx;
        if (x + cw > x1 + 0.004) continue;
        const y = oy + r * ch + jy;
        // distance from the letter's foot-right corner (y stretched: the field grows along the cloth)
        const L = P5.letter;
        const dx = x - (L.x + L.w), dy = (y - L.y) * 2.2;
        cells.push({ x, y, w: cw * (SIG_CELL.w[0] + SIG_CELL.w[1] * h1(cells.length * 1.3)), h: ch * SIG_CELL.h, d: Math.hypot(dx, dy), a: Math.atan2(dy, dx) });
      }
  }
  // signing order: rings out from the letter, each swept by angle, alternating direction, so neighbours sign in
  // turn and the back's one thread snakes from each to the next
  const RING = 0.05;
  cells.sort((p, q) => {
    const rp = Math.floor(p.d / RING), rq = Math.floor(q.d / RING);
    if (rp !== rq) return rp - rq;
    return rp % 2 ? q.a - p.a : p.a - q.a;
  });
  return cells.slice(0, P5.sigs);
}

// ------------------------------------------------------------------ the plan

/** the panel's stitch plan (timeless; ids 'p5.*') */
export function panel5(): StitchPlan {
  const items: Stitch[] = [];
  const add = (p: StitchPlan) => items.push(...p.items);
  const H = P5.houses;

  // ---- the ground line under the houses: a stem line with tufts of grass
  items.push({ kind: 'stem', color: WL.sage, id: 'p5.ground', path: spline([[0.04, H.ground], [1.2, H.ground + 0.002], [2.5, H.ground - 0.001]], 6) });
  for (let i = 0; i < 40; i++) {
    const x = 0.06 + i * 0.062 + h1(i) * 0.02;
    items.push({ kind: 'stem', color: WL.sage, id: 'p5.ground.tuft', path: [[x, H.ground], [x + 0.004, H.ground + 0.012]] });
  }

  // ---- THE HOUSES, each with a person in the window, and each person's banderole IS IT ONLY ME?
  const spots = houseSpots();
  spots.forEach((s, i) => {
    add(s.plan);
    const S = P5.scroll;
    const at: P2 = [s.x + S.dx, S.y + (i % 2 ? 0.003 : -0.002)];
    add(banderole({ text: SHARED.panels.alone.thought, from: s.mouth, at, w: S.w, h: S.h, id: `p5.thought.${i}`, curl: 0.6, tilt: ((i % 3) - 1) * 0.03 }));
  });
  items.push({ kind: 'text', color: WL.walnut, id: 'p5.cap1', text: SHARED.panels.alone.caption, box: { x: 0.12, y: P5.capY0, w: 2.3, h: P5.capY1 - P5.capY0 }, style: 'stem', align: 'left' });
  // the gold over the roofs, couched on "alone!", on a walnut band laid just before it (a long banderole with
  // swallowtail ends)
  const G = P5.gold;
  const m = P5.goldGround.m;
  const gx0 = G.x - m, gx1 = G.x + G.w + m, gy0 = G.y - m * 0.6, gy1 = G.y + G.h + m * 0.6, gh = gy1 - gy0;
  const band: P2[] = [[gx0, gy0], [gx1, gy0], [gx1 + gh * 0.5, gy0 + gh * 0.02], [gx1 + gh * 0.22, gy0 + gh * 0.5], [gx1 + gh * 0.5, gy1 - gh * 0.02], [gx1, gy1], [gx0, gy1], [gx0 - gh * 0.5, gy1 - gh * 0.02], [gx0 - gh * 0.22, gy0 + gh * 0.5], [gx0 - gh * 0.5, gy0 + gh * 0.02]];
  items.push({ kind: 'laid', color: P5.goldGround.wool, id: 'p5.reveal.ground.fill', poly: band, angle: Math.PI / 2, couch: WL.walnut, spacing: 0.008 });
  items.push({ kind: 'stem', color: WL.gold, id: 'p5.reveal.ground.edge', path: band, closed: true });
  items.push({ kind: 'text', color: WL.gold, id: 'p5.reveal.gold', text: SHARED.panels.alone.reveal, box: { x: G.x, y: G.y, w: G.w, h: G.h }, style: 'gilt', align: 'center', width: GOLD_W });

  // ---- THE LETTER: a sheet in laid buff, its head and its one legible line, then scribbled lines
  const L = P5.letter;
  const sheet: P2[] = [[L.x, L.y], [L.x + L.w, L.y + 0.004], [L.x + L.w - 0.004, L.y + L.h], [L.x + 0.003, L.y + L.h - 0.003]];
  // the sheet is bare linen inside a stem outline (a fill under the words would bury them), a fold line across it
  items.push({ kind: 'stem', color: WL.walnut, id: 'p5.letter.sheet', path: sheet, closed: true });
  items.push({ kind: 'split', color: WL.buff, id: 'p5.letter.sheet.fold', path: [[L.x + 0.01, L.y + L.h * 0.52], [L.x + L.w - 0.01, L.y + L.h * 0.53]] });
  items.push({ kind: 'text', color: WL.walnut, id: 'p5.letter.head', text: C_ALONE.letterHead, box: { x: L.x + 0.03, y: L.y + L.h - 0.04, w: L.w - 0.06, h: 0.026 }, style: 'stem', align: 'center' });
  items.push({ kind: 'text', color: WL.madderDeep, id: 'p5.letter.ask', text: C_ALONE.letterAsk, box: { x: L.x + 0.03, y: L.y + L.h - 0.072, w: L.w - 0.06, h: 0.024 }, style: 'stem', align: 'center' });
  for (let k = 0; k < 6; k++) {
    const y = L.y + L.h - 0.096 - k * 0.016;
    const x1 = L.x + L.w - 0.04 - (k === 5 ? 0.22 : h1(k) * 0.05);
    const pts: P2[] = [];
    for (let x = L.x + 0.04; x < x1; x += 0.004) pts.push([x, y + Math.sin(x * 900 + k) * 0.0022 + (h1(Math.floor(x * 250) + k * 31) - 0.5) * 0.002]);
    items.push({ kind: 'split', color: WL.ash, id: 'p5.letter.lines', path: pts });
  }

  // ---- THE SIGNATURES: a thousand scribbles (ids p5.sig.<n>, n in signing order)
  signatureSpots().forEach((c, n) => {
    const pts = scribble(n + 1, c.w, c.h).map(([x, y]) => [c.x + x, c.y + y] as P2);
    items.push({ kind: 'stem', color: SIG_WOOLS[Math.floor(h1(n * 5.3 + 7) * SIG_WOOLS.length)], id: `p5.sig.${n}.line`, path: pts, width: SIG_CELL.stroke });
  });
  items.push({ kind: 'text', color: WL.walnut, id: 'p5.cap2', text: SHARED.panels.alone.signed, box: { x: 2.66, y: P5.capY0, w: 2.26, h: P5.capY1 - P5.capY0 }, style: 'stem', align: 'left' });
  // no fill under another: each house's wall round its window and door, the window round the person in it
  let plan = merge({ items });
  for (let i = 0; i < P5.houses.n; i++) plan = houseHoles(plan, `p5.house.${i}`);
  return plan;
}

/** the signing curve: signature n of N is signed at tA + (tB − tA)·(n/N)^(1/SIGN_POW): faster and faster */
export const SIGN_POW = 2.6;

/**
 * THEY WERE NOT ALONE's walnut ground (sweep 10 round 4, critic 4 #6): it went on in the reveal's first three frames
 * (161.03-161.13), a dark rectangle slapping on as the shot began. Now it is laid before the cut to the reveal (the
 * shot before is the card on its lectern, so nobody sees it go on): from `from` to `to` s around "You're" (the cut is
 * alone.ts CUT_LEAD before the word). `on: false` (or `&wlbands=0`) = as before.
 */
export const GROUND_LAID = { on: true, from: -0.7, to: -0.2 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlbands') === '0') GROUND_LAID.on = false;

/** when Panel 5's parts are worked (song seconds, keyed to the sung words): [id prefix, t0, t1] */
export function panel5Sched(T: AloneTimes): Sched {
  const s: Sched = [];
  const H = P5.houses;
  // the banderoles worked one after another along the row from "Wouldn't" to "die"
  for (let i = 0; i < H.n; i++) {
    const a = lerp(T.wouldnt, T.die, i / H.n);
    s.push([`p5.thought.${i}`, a, a + 0.45]);
  }
  // the gold on "alone!" (the choir's): couched in a sweep from "not" to the end of "alone!"
  s.push(['p5.reveal.gold', T.alone2 - 0.1, T.alone2 + 0.55]);
  // its walnut ground and gold edge (GROUND_LAID: in place before the cut to the reveal; `on: false` = laid on "You're
  // not", as before)
  if (GROUND_LAID.on) s.push(['p5.reveal.ground', T.youre + GROUND_LAID.from, T.youre + GROUND_LAID.to]);
  else s.push(['p5.reveal.ground', T.youre - 0.05, T.alone2 - 0.15]);
  // the letter is worked on "Twenty twenty-six" (its head first), then the signatures, faster and faster
  s.push(['p5.letter', T.twenty - 0.1, T.twenty + 0.55]);
  const tA = T.twenty + 0.45, tB = T.names;
  for (let n = 0; n < P5.sigs; n++) {
    const a = tA + (tB - tA) * Math.pow(n / P5.sigs, 1 / SIGN_POW);
    const dur = Math.max(0.034, 0.42 * (1 - n / 30));
    s.push([`p5.sig.${n}.`, a, a + dur]);
  }
  // the caption over them on "thousand"
  s.push(['p5.cap2', T.thousand - 0.05, T.signed]);
  return s;
}

/**
 * THE BACK: ONE THREAD, as back-only polylines (panel-local, seen from the FRONT's coordinates; the kit mirrors
 * the back): from window to window along the row, into the letter, then up and down through the signature field
 * in signing order, so it touches every name. `segments` split it at the signatures so the part through them can
 * be worked with them (ids 'p5.back.houses', 'p5.back.sig.<k>.run').
 */
export function panel5Back() {
  const spots = houseSpots();
  const pts: P2[] = [];
  spots.forEach((s, i) => {
    // the thread comes up into each window and out again, with a slight sag between houses
    const w = s.window;
    if (i > 0) {
      const p = spots[i - 1].window;
      pts.push([lerp(p[0], w[0], 0.5), Math.min(p[1], w[1]) - 0.018 - 0.006 * h1(i)]);
    }
    pts.push([w[0] - 0.008, w[1] - 0.004], [w[0] + 0.008, w[1] + 0.004]);
  });
  const L = P5.letter;
  const last = spots[spots.length - 1].window;
  pts.push([lerp(last[0], L.x, 0.5), last[1] - 0.03], [L.x + 0.04, L.y + L.h * 0.5], [L.x + L.w * 0.5, L.y + L.h * 0.6], [L.x + L.w - 0.04, L.y + L.h * 0.3]);
  const houses = spline(pts, 4);
  // through the signatures in signing order, in runs of 40 (each run worked with its signatures)
  const cells = signatureSpots();
  const runs: P2[][] = [];
  let prev: P2 = houses[houses.length - 1];
  for (let k = 0; k < cells.length; k += 40) {
    const run: P2[] = [prev];
    for (let n = k; n < Math.min(cells.length, k + 40); n++) run.push([cells[n].x + cells[n].w * 0.5, cells[n].y + cells[n].h * 0.4]);
    runs.push(run);
    prev = run[run.length - 1];
  }
  const back: Stitch[] = [
    { kind: 'stem', color: WL.madder, id: 'p5.back.houses', path: houses, width: 0.003 },
    ...runs.map((r, k): Stitch => ({ kind: 'stem', color: WL.madder, id: `p5.back.sig.${k}.run`, path: r, width: 0.0018 })),
  ];
  return { items: back } as StitchPlan;
}

/** when the back thread through the signatures is worked (with the signatures it joins) */
export function panel5BackSched(T: AloneTimes): Sched {
  const tA = T.twenty + 0.45, tB = T.names;
  const s: Sched = [];
  for (let k = 0; k * 40 < P5.sigs; k++) {
    const a = tA + (tB - tA) * Math.pow((k * 40) / P5.sigs, 1 / SIGN_POW);
    const b = tA + (tB - tA) * Math.pow(Math.min(1, ((k + 1) * 40) / P5.sigs), 1 / SIGN_POW);
    s.push([`p5.back.sig.${k}.`, a, b]);
  }
  return s;
}
