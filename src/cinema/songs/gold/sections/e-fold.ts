import * as THREE from 'three';
import { GdBook, INKC, contactShadow, tightShadow, mkCanvas, scaleFor, h2, vnoise2, type GdPage, type Scale } from '../../../heroes/gd-book.ts';
import { burin, hatch, outline, pathCm, smooth, ellipsePts, rectPts, setType, bboxOf, washPath, borderRules, dropCap, ruleOrn, type P, type TypeOpts } from '../../../heroes/gd-print.ts';
import { GdProtons } from '../../../heroes/gd-crucible.ts';
import { engraveRender, type EngraveItem } from '../../../heroes/gd-b-paper.ts';
import { seg, smooth as ease01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { SHARED, E_OUTRO, A_BOOK } from '../copy.ts';
import { GD } from '../palette.ts';
import { paragraph } from './intro-art.ts';
import { drawTownView } from './a-town.ts';
import { furniture, nucleus, nucleusWash, offScale, cloud, cloudPts } from './e-art.ts';
import type { ETimes } from './e-time.ts';

/**
 * THE FOLD-OUT (builder E; the outro's payoff, "Lead can turn to gold, with atom smashers, at a cost far more than it's
 * worth"). A plate three pages wide, folded into the book: P1 is the right page itself; P2 is hinged to its fore-edge
 * and folded back over it, with P3 hinged to P2's far edge and folded in between (a roll fold). On "Lead" P2 swings
 * open over the desk (carrying P3), then P3 swings out: THE GREAT RING, a 27-km tunnel under the fields, engraved as a
 * bird's-eye country with a whole town inside it for scale and the tunnel cut open (an offscreen 3D engraving of its
 * magnets). On P1: the title, the diagram (lead 82 → three protons knocked out → gold 79), the PROTONS slip that only
 * now clicks 82 → 79, the reader's note (SHARED.protons.fact) and THE BILL, whose total the reader writes in red on
 * "worth" (SHARED.closing.smasherCost). Before the riffle the plate folds back into the book.
 *
 *   const F = await buildFold(book, T, landed)   (setup; draws the spread 'e-fold')
 *   F.update(t) per sub-frame; F.prepare(t) per frame; F.at(name) → world point
 *   look-at names: 'page' (P1's centre) | 'plate' (the whole plate's centre, open) | 'ring' | 'slip' | 'bill' | 'cutaway' | 'diagram'
 * Plate coordinates U (cm): x from −11 (the gutter) to 55 (P3's far edge), y = page y; P1 x −11…11, P2 11…33, P3 33…55.
 * Words: copy.ts › E_OUTRO, SHARED.protons, SHARED.closing. Times: e-time.ts.
 */

// ---------------------------------------------------------------- tweakables
/** panel timing (s): P2 opens from "Lead" (lead before it, duration), P3 right after; folding back after "worth" */
export const UNFOLD = { lead: 0.05, p2: 1.15, gap: 0.05, p3: 1.0 };
/** the open plate's far edge rests this far above the desk (cm). `?droop=0` on the studio URL: the old droop (the
 *  plate's last 5 cm under the desk) */
const PLATE_REST = 0.15;
const DROOP_OLD = typeof location !== 'undefined' && new URLSearchParams(location.search).get('droop') === '0';
export const REFOLD = { after: 0.35, p3: 0.34, gap: 0.0, p2: 0.4 };
/**
 * the slip's clicks: the first this long after "smashers" starts, one click every `step` s. (sweep 9, critic #11: from
 * 0.32 the camera cut to the slip 0.47 s after the tunnel's cutaway, whose caption nobody could read; at 0.75 the cutaway,
 * cut to on "with" (e-cam `CUT_CUTAWAY`), holds 1.2 s and the three clicks still land inside the held "smashers")
 */
export const CLICK = { after: 0.75, step: 0.32 };
/**
 * the reader's notes: the fact by the slip writes over `NOTE_DUR` s from `FACT_IN` s after the camera's cut to the slip
 * (sweep 9: it began after the last click and the cut to the bill came as it finished, so in 16:9 it never stood whole,
 * "79. No fir…"); the bill's cut (`noteEnd`) comes on "far", so the fact reads whole a second; the red total from "far"
 * to past "worth"
 */
const NOTE_DUR = 0.8;
export const FACT_IN = 0.1;
/** the camera's cut to the slip comes this long before the first click (e-cam `CUT.click`) */
export const CLICK_CUT = 0.25;
void drawTownView;
/** the red total starts this long after "far" and is written by this long before "worth" (so it reads whole, held still,
 *  before the plate folds) */
const TOTAL_AFTER = 0.15;
const TOTAL_DONE = 0.3;
/** the red total's pen (font weight): heavier than the other notes' 560, so the film's point reads dark red, not pale orange */
const TOTAL_WEIGHT = 760;
/** the ring (U cm): centre and radii (a circle seen in a bird's-eye perspective) */
export const RING = { x: 33, y: 0.2, rx: 17.4, ry: 8.4 };
/** 9:16 (set by buildFold): the cutaway's caption is the short one (`E_OUTRO.cutawayP`), centred on the block in `w` cm
 *  (inside the O2 frame's 15 cm), at `size` */
const CUTAWAY_P = { on: false, x: 33, w: 12.6, size: 0.5 };
/** the cutaway inset (U cm) */
export const CUT = { x0: 21.5, x1: 44.5, y0: -14.5, y1: -8.9 };
/** P1's layout (U = page cm) */
export const P1 = {
  title: { y: 14.0 },
  diagram: { y: 6.6, r: 1.55 },
  slip: { x: -5.6, y: 0.0, size: 1.0 },
  note: { x: -1.6, y: 1.9, w: 11.6, h: 3.6 },
  bill: { y: -4.75 },
  total: { x: -9.4, y: -12.7, w: 18.8, h: 1.9 },
};
/**
 * THE BILL is a leaf from an account book tipped in on P1 (it was type on the page): buff laid paper with a ledger's red
 * double rules and pale blue feint, pasted along its head with two red wafers. Pressed flat under the folded plate, its
 * foot springs up a little as the plate's weight lifts off (`lift` cm at the foot's corners, eased in with P2's swing
 * between `free`), so the candle rakes across it and it throws a soft shadow onto the page; it lies flat again before
 * the plate folds back. It sits clear of the PROTONS slip's foot (y −4.3) and above the SUMMA line, where the reader
 * writes the red total on the page. (x, y = its centre in page cm; pitch = the items' line spacing)
 */
export const BILL = { x: 0, y: -8.25, w: 18.6, h: 7.5, pitch: 0.95, lift: 0.26, free: [0.12, 0.45] as [number, number], tint: { color: '#E9D6A8', alpha: 0.5 }, wafer: { r: 0.3, inX: 0.9, inY: 0.42 } };
/**
 * the plain's patchwork (sweep 8; the wide at 199 was busy, the ring and the town lost in it): what share of the fields are
 * meadow (quiet), ploughed up to `plough`, the rest orchards (the busiest); how many field edges carry a hedge. Busier:
 * 0.42, 0.8, 0.55, 0.45
 */
const FIELD_MIX = { meadow: 0.62, plough: 0.94, hedgeSide: 0.2, hedgeTop: 0.15 };
/** the panels' canvas resolution (px per cm) */
const PANEL_PX = 84;
/** how much of the plate's print shows through the back of its folded panels (thin laid paper) */
// (sweep 10 round 9, critic 9 AAA 3) 0.3, was 0.1: as the plate unfolds on "Lead can turn to gold" (197.2-199.0) its
// back read as a blank cream sheet; now the ring map's ink shows through it, mirrored and faint, as the lab's flap does
// (alch-lab `FLAP_SHOW_THROUGH` 0.38): paper with a print on its other side. `&foldthru=0`: 0.1, as before
const FOLD_THRU_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('foldthru') !== '0';
const BACK_SHOW_THROUGH = FOLD_THRU_ON ? 0.3 : 0.1;
/** the panels' backs are tinted warm laid paper (a multiply wash of this colour and alpha), with the plate's colours
 * showing through faintly (BACK_WASH_THROUGH of its wash, mirrored): they read as the book's paper, never a cool grey
 * card in the window's fill (197.5-198.8; before, 0.18 of the dense engraving's ink alone greyed them) */
const BACK_TINT = { color: '#E8D2A6', alpha: 0.42 };
const BACK_WASH_THROUGH = 0.3;
/**
 * the candle through a swinging panel (thin paper is translucent): while a panel stands up off the page its shaded
 * side glows warm instead of going blue-grey in the cool fill (peak at upright; the book's turning leaf does the same
 * with its LEAF_GLOW 0.32)
 */
const PANEL_GLOW = 0.26;
/** ...held near its peak through the swing (min(1, PANEL_GLOW_HOLD * sin(pi * p))), so the upright panel never dips cool */
const PANEL_GLOW_HOLD = 1.6;

export interface Fold {
  update(t: number): void;
  prepare(t: number): void;
  at(name: string): THREE.Vector3;
  /** the open state 0..1 of P2 and P3 at t */
  open(t: number): { p2: number; p3: number };
  times: { open0: number; open1: number; click0: number; noteEnd: number; refold0: number; refold1: number };
}

const BLK = INKC.black;
const RED = INKC.red;

// ---------------------------------------------------------------- drawing in plate coordinates
type Box = { x0: number; x1: number; y0: number; y1: number };
const hits = (b: Box, dx: number) => b.x1 > dx - 11.5 && b.x0 < dx + 11.5;

/** knock out (clear the ink under) a shape */
function knock(c: CanvasRenderingContext2D, S: Scale, pts: P[]) {
  c.save();
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = '#000';
  c.fill(pathCm(S, pts));
  c.restore();
}

/** the sky, the far hills and the clouds over the plain (P2–P3 and a little of P1's right edge) */
function drawCountry(c: CanvasRenderingContext2D, S: Scale, dx: number) {
  const X0 = 11.3, X1 = 54.2, HZ = 9.6, TOP = 14.0;
  if (!hits({ x0: X0, x1: X1, y0: -15, y1: 15 }, dx)) return;
  // sky lines
  for (let y = HZ + 0.2; y < TOP; y += 0.09) {
    const k = (y - HZ) / (TOP - HZ);
    const pts: P[] = [];
    for (let x = Math.max(X0, dx - 11.6); x <= Math.min(X1, dx + 11.6); x += 0.2) pts.push([x, y]);
    burin(c, S, pts, 0, { taper: 0.01, widthAt: (x) => {
      const cl = vnoise2(x * 0.18, y * 0.8, 3) * 0.7 + vnoise2(x * 0.5, y * 2, 5) * 0.3;
      return cl > 0.6 ? 0 : 0.008 + 0.024 * k;
    } });
  }
  // a cloud bank or two, left as paper with a hatched underside
  for (const [cx, cy, w] of [[19, 12.2, 6], [41, 12.6, 7.5]] as [number, number, number][]) cloud(c, S, cloudPts(cx - w / 2, cx + w / 2, cy - 0.6, 1.4, cx), { tone: 0.45, seed: cx });
  // the far mountains and hills along the horizon
  for (let r = 0; r < 3; r++) {
    const ridge: P[] = [];
    for (let x = X0; x <= X1; x += 0.25) ridge.push([x, HZ - 0.2 + r * -0.5 + (1.6 - r * 0.45) * (0.5 + 0.5 * Math.sin(x * 0.21 + r * 1.7)) * (0.6 + 0.4 * vnoise2(x * 0.3, r, 2))]);
    const area: P[] = [...ridge, [X1, HZ - 1.6 - r * 0.5], [X0, HZ - 1.6 - r * 0.5]];
    knock(c, S, area);
    hatch(c, S, pathCm(S, area), { box: bboxOf(area), gap: 0.06 + r * 0.01, angle: 0.25 - r * 0.2, tone: (x) => 0.32 + 0.25 * Math.sin(x * 0.4 + r) * 0.5 - r * 0.06, cross: 0.6, third: 2 });
    burin(c, S, ridge, 0.03 - r * 0.005, { taper: 0.02 });
  }
}

/** the plain: a perspective patchwork in the manner of the period's bird's-eye maps: meadows (stippled), ploughed strips
 *  (furrows), orchards (rows of little trees), hedgerows along some edges; a river; roads; villages; the odd tree */
function drawPlain(c: CanvasRenderingContext2D, S: Scale, dx: number, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const X0 = 11.3, X1 = 54.2, HZ = 8.2, BOT = -7.6;
  if (!hits({ x0: X0, x1: X1, y0: BOT, y1: HZ }, dx)) return;
  const near = (y: number) => 1 - (y - BOT) / (HZ - BOT);
  // rows of fields, shallower toward the horizon
  const rows: number[] = [];
  for (let y = BOT, hh = 3.2; y < HZ - 0.3; y += hh, hh = Math.max(0.6, hh * 0.8)) rows.push(y);
  rows.push(HZ);
  for (let r = 0; r < rows.length - 1; r++) {
    const ya = rows[r], yb = rows[r + 1];
    const nr = near(ya);
    const wN = 2.2 + 5.5 * nr;
    let x = X0 - h2(r, 3) * wN;
    let k = 0;
    while (x < X1) {
      const w = wN * (0.6 + 0.9 * h2(r, k));
      const xa = Math.max(X0, x), xb = Math.min(X1, x + w);
      x += w;
      k++;
      if (xb - xa < 0.4 || xb < dx - 11.6 || xa > dx + 11.6) continue;
      // the field's edges lean toward a vanishing point over the ring's centre (a bird's-eye perspective)
      const lean = (xx: number) => (xx - 33) * 0.06 * (yb - ya) / 3;
      const f: P[] = [[xa, ya], [xb, ya], [xb - lean(xb), yb], [xa - lean(xa), yb]];
      const kind = h2(r, k, 5);
      const g = 0.06 + 0.07 * nr;
      if (kind < FIELD_MIX.meadow) {
        // a meadow: a light stipple, denser toward its lower edge
        stippleIn(c, S, f, 0.18 + 0.12 * nr, r * 17 + k);
        if (wash && SW) washPath(wash, SW, f, '#9DBB8A', { alpha: 0.38 + 0.15 * h2(r, k, 9), stray: 0.06, seed: r * 31 + k });
      } else if (kind < FIELD_MIX.plough) {
        // a ploughed strip: furrows, along the row or toward the vanishing point
        const along = h2(r, k, 7) < 0.5;
        hatch(c, S, pathCm(S, f), { box: bboxOf(f), gap: g * 1.2, angle: along ? 0.02 : Math.PI / 2 - ((xa + xb) / 2 - 33) * 0.02, tone: () => 0.32 + 0.22 * nr, cross: 2, third: 2, jitter: 0.01 });
        if (wash && SW) washPath(wash, SW, f, h2(r, k, 9) < 0.5 ? GD.ochre : '#B9A36A', { alpha: 0.4 + 0.2 * h2(r, k, 11), stray: 0.06, seed: r * 31 + k });
      } else {
        // an orchard: rows of little round trees
        const tr = 0.09 + 0.12 * nr;
        for (let ty = ya + tr * 1.6; ty < yb - tr; ty += tr * 2.6)
          for (let tx = xa + tr * 1.6; tx < xb - tr; tx += tr * 2.6) {
            const cr = ellipsePts(tx, ty, tr, tr * 0.9, 10);
            knock(c, S, cr);
            hatch(c, S, pathCm(S, cr), { box: bboxOf(cr), gap: Math.max(0.025, tr * 0.3), angle: -0.7, tone: (px, py) => 0.35 + 0.7 * Math.max(0, (px - tx - (py - ty)) / (2 * tr) + 0.1), cross: 0.7 });
            outline(c, S, cr, 0.012 + 0.012 * nr);
          }
        if (wash && SW) washPath(wash, SW, f, GD.verdigris, { alpha: 0.42, stray: 0.06, seed: r * 31 + k });
      }
      // hedgerows along some edges: a wobbly line of bushes
      if (h2(r, k, 13) < FIELD_MIX.hedgeSide) hedge(c, S, [xb, ya], [xb - lean(xb), yb], 0.05 + 0.08 * nr, r * 7 + k);
      if (h2(r, k, 15) < FIELD_MIX.hedgeTop) hedge(c, S, [xa, ya], [xb, ya], 0.05 + 0.08 * nr, r * 11 + k);
    }
  }
  // the river winding across the plain
  const river: P[] = smooth([[X0, 2.4], [17, 0.6], [24, -3.6], [30, -5.6], [38, -4.6], [46, -6.4], [X1, -5.6]], false, 14);
  const rw = (y: number) => 0.25 + 0.45 * near(y);
  const bank: P[] = [...river.map(([x, y]) => [x, y + rw(y)] as P), ...river.slice().reverse().map(([x, y]) => [x, y - rw(y)] as P)];
  knock(c, S, bank);
  for (let k = 0; k <= 7; k++) {
    const off = (k / 7 - 0.5) * 2;
    burin(c, S, river.map(([x, y]) => [x, y + off * rw(y) * 0.9 + 0.03 * Math.sin(x * 2 + k)] as P), 0.012 + 0.03 * Math.abs(off) ** 2, { taper: 0.05 });
  }
  if (wash && SW) washPath(wash, SW, bank, GD.azurite, { alpha: 0.6, stray: 0.1, seed: 13 });
  // villages: clusters of roofs
  for (const [vx, vy, n] of [[15.5, 4.8, 7], [47.5, 5.6, 6], [51, -3.4, 8], [24.5, 6.6, 5], [13.6, -4.2, 6], [41, 7.2, 4]] as [number, number, number][]) {
    if (vx < dx - 12.5 || vx > dx + 12.5) continue;
    for (let i = 0; i < n; i++) {
      const hx = vx + (h2(i, vx) - 0.5) * 2.6, hy = vy + (h2(i, vy) - 0.5) * 1.1;
      const sz = 0.3 + 0.28 * near(hy);
      const roofL: P[] = [[hx - sz, hy], [hx, hy + sz * 0.75], [hx, hy - sz * 0.1]];
      const roofR: P[] = [[hx, hy + sz * 0.75], [hx + sz, hy], [hx, hy - sz * 0.1]];
      const wall = rectPts(hx - sz, hy - sz * 0.55, hx + sz, hy);
      for (const q of [wall, roofL, roofR]) knock(c, S, q);
      hatch(c, S, pathCm(S, roofR), { box: bboxOf(roofR), gap: 0.035, angle: 0.4, tone: () => 0.85, cross: 0.5 });
      hatch(c, S, pathCm(S, wall), { box: bboxOf(wall), gap: 0.035, angle: Math.PI / 2, tone: () => 0.35, cross: 2 });
      for (const q of [wall, roofL, roofR]) outline(c, S, q, 0.02);
      if (wash && SW) washPath(wash, SW, [...roofL, ...roofR], GD.vermilion, { alpha: 0.75, stray: 0.03, seed: i });
    }
  }
}

/** a little walled town seen from above (for scale): an oval wall with round towers, a church, roofs */
function miniTown(c: CanvasRenderingContext2D, S: Scale, b: { x0: number; x1: number; y0: number; y1: number }, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, rx = (b.x1 - b.x0) / 2, ry = (b.y1 - b.y0) / 2;
  const wall = ellipsePts(cx, cy, rx, ry, 48);
  knock(c, S, ellipsePts(cx, cy, rx + 0.25, ry + 0.25, 48));
  stippleIn(c, S, wall, 0.22, 77);
  // roofs inside the wall
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / 26) * 0.8;
    const hx = cx + Math.cos(a) * rx * rr, hy = cy + Math.sin(a) * ry * rr;
    const s2 = 0.22;
    const roof: P[] = [[hx - s2, hy - s2 * 0.6], [hx + s2, hy - s2 * 0.6], [hx + s2, hy + s2 * 0.6], [hx - s2, hy + s2 * 0.6]];
    knock(c, S, roof);
    hatch(c, S, pathCm(S, roof), { box: bboxOf(roof), gap: 0.035, angle: 0, tone: (_x, y) => (y < hy ? 0.85 : 0.3), cross: 2 });
    outline(c, S, roof, 0.016);
    if (wash && SW) washPath(wash, SW, roof, GD.vermilion, { alpha: 0.8, stray: 0.02, seed: i });
  }
  // the church in the middle: a long roof and a tower
  const ch: P[] = [[cx - 0.7, cy - 0.2], [cx + 0.5, cy - 0.2], [cx + 0.5, cy + 0.2], [cx - 0.7, cy + 0.2]];
  knock(c, S, ch);
  hatch(c, S, pathCm(S, ch), { box: bboxOf(ch), gap: 0.03, angle: 0, tone: (_x, y) => (y < cy ? 0.85 : 0.3), cross: 2 });
  outline(c, S, ch, 0.02);
  const tw: P[] = [[cx + 0.5, cy - 0.25], [cx + 0.85, cy - 0.25], [cx + 0.85, cy + 0.6], [cx + 0.675, cy + 0.95], [cx + 0.5, cy + 0.6]];
  knock(c, S, tw);
  hatch(c, S, pathCm(S, tw), { box: bboxOf(tw), gap: 0.03, angle: Math.PI / 2, tone: (x) => 0.3 + 0.5 * Math.max(0, (x - cx - 0.5) / 0.35), cross: 2 });
  outline(c, S, tw, 0.018);
  // the wall and its towers
  burin(c, S, [...wall, wall[0]], 0.08, { taper: 0 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const tx = cx + Math.cos(a) * rx, ty = cy + Math.sin(a) * ry;
    const t = ellipsePts(tx, ty, 0.2, 0.17, 12);
    knock(c, S, t);
    hatch(c, S, pathCm(S, t), { box: bboxOf(t), gap: 0.03, angle: 0.6, tone: () => 0.6, cross: 2 });
    outline(c, S, t, 0.02);
  }
}

/** a label that may run across a panel's fold: set once (fitted) into its own canvas, then printed into each panel it
 *  touches (so the fit is measured once, in its own box, and not against a panel's edge) */
const labelCache = new Map<string, HTMLCanvasElement>();
function crossLabel(c: CanvasRenderingContext2D, S: Scale, text: string, box: { x: number; y: number; w: number; h: number }, o: Omit<TypeOpts, 'ink'> & { id: string }) {
  const px = PANEL_PX;
  let cv = labelCache.get(o.id);
  if (!cv) {
    const [lc, l] = mkCanvas(box.w * px, box.h * px);
    l.fillStyle = BLK;
    setType(l, scaleFor(box.w, box.h, px), text, { x: -box.w / 2, y: box.h / 2, w: box.w, h: box.h }, { ...o, ink: BLK });
    cv = lc;
    labelCache.set(o.id, cv);
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.drawImage(cv, S.x(box.x), S.y(box.y), S.s(box.w), S.s(box.h));
  c.restore();
}

/** stipple inside a polygon */
function stippleIn(c: CanvasRenderingContext2D, S: Scale, pts: P[], tone: number, seed: number) {
  const bb = bboxOf(pts);
  c.save();
  c.clip(pathCm(S, pts));
  for (let i = 0, n = Math.round(((bb.x1 - bb.x0) * (bb.y1 - bb.y0)) / 0.05); i < n; i++) {
    const x = bb.x0 + (bb.x1 - bb.x0) * h2(i, seed, 1), y = bb.y0 + (bb.y1 - bb.y0) * h2(i, seed, 2);
    if (h2(i, seed, 3) > tone * (0.6 + 0.8 * (1 - (y - bb.y0) / (bb.y1 - bb.y0 + 1e-6)))) continue;
    c.beginPath();
    c.arc(S.x(x), S.y(y), Math.max(0.6, S.s(0.018)), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** a hedgerow from a to b: a line of little bushes */
function hedge(c: CanvasRenderingContext2D, S: Scale, a: P, b: P, r: number, seed: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(2, Math.floor(L / (r * 1.7)));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
    const rr = r * (0.75 + 0.5 * h2(i, seed));
    const bush = ellipsePts(x, y + rr * 0.5, rr, rr * 0.8, 10);
    knock(c, S, bush);
    hatch(c, S, pathCm(S, bush), { box: bboxOf(bush), gap: Math.max(0.022, rr * 0.35), angle: -0.7, tone: () => 0.65, cross: 0.6 });
    outline(c, S, bush, Math.max(0.01, rr * 0.12));
  }
}

/** the ring: a tunnel under the fields (dashed, as a map shows works underground), its magnets, its four halls, the lead's
 *  course in red, the town inside for scale; its label */
function drawRing(c: CanvasRenderingContext2D, S: Scale, dx: number, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const R = RING;
  if (!hits({ x0: R.x - R.rx - 1, x1: R.x + R.rx + 1, y0: -15, y1: 15 }, dx)) return;
  const ring = (k: number, n = 360): P[] => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [R.x + Math.cos(a) * (R.rx + k), R.y + Math.sin(a) * (R.ry + k * (R.ry / R.rx))] as P;
  });
  // the ground disturbed over the tunnel: a pale band knocked out of the fields, edged
  const band: P[] = [...ring(0.62), ...ring(-0.62).reverse()];
  knock(c, S, band);
  if (wash && SW) washPath(wash, SW, band, '#E8DDC0', { alpha: 0.5, stray: 0.04, seed: 41 });
  // the tunnel's two walls, dashed (underground)
  for (const k of [-0.42, 0.42]) {
    const pts = ring(k, 720);
    for (let i = 0; i < 720; i += 5) burin(c, S, pts.slice(i, i + 4), 0.075, { taper: 0.05 });
  }
  // the magnets: blocks end to end all the way round
  for (let i = 0; i < 160; i++) {
    const a = ((i + 0.5) / 160) * Math.PI * 2;
    const x = R.x + Math.cos(a) * R.rx, y = R.y + Math.sin(a) * R.ry;
    const tx = -Math.sin(a) * R.rx, ty = Math.cos(a) * R.ry;
    const tl = Math.hypot(tx, ty);
    const ux = tx / tl, uy = ty / tl;
    const m: P[] = [[x - ux * 0.22 - uy * 0.14, y - uy * 0.22 + ux * 0.14], [x + ux * 0.22 - uy * 0.14, y + uy * 0.22 + ux * 0.14], [x + ux * 0.22 + uy * 0.14, y + uy * 0.22 - ux * 0.14], [x - ux * 0.22 + uy * 0.14, y - uy * 0.22 - ux * 0.14]];
    hatch(c, S, pathCm(S, m), { box: bboxOf(m), gap: 0.03, angle: Math.atan2(uy, ux) + Math.PI / 2, tone: () => 0.75, cross: 2 });
    outline(c, S, m, 0.016);
    if (wash && SW) washPath(wash, SW, m, GD.azurite, { alpha: 0.85, stray: 0.02, seed: i });
  }
  // the lead's course: a red line inside, with arrows (anticlockwise)
  const course = ring(-0.02, 720);
  burin(c, S, course, 0.04, { taper: 0, ink: RED });
  for (let k = 0; k < 10; k++) {
    const i = Math.round((k / 10) * 720 + 40);
    const [bx, by] = course[(i + 6) % 720], [ax, ay] = course[i % 720];
    const ang = Math.atan2(by - ay, bx - ax);
    for (const sg of [-1, 1]) burin(c, S, [[bx, by], [bx - Math.cos(ang + sg * 0.55) * 0.45, by - Math.sin(ang + sg * 0.55) * 0.45]], 0.045, { taper: 0.2, ink: RED });
  }
  // the four halls where the beams meet: sheds over their shafts
  [Math.PI * 1.0, Math.PI * 1.5, 0, Math.PI * 0.5].forEach((a, k) => {
    const x = R.x + Math.cos(a) * R.rx, y = R.y + Math.sin(a) * R.ry + 0.55;
    const s = 0.85 - 0.25 * (y - R.y) / R.ry;
    const hall: P[] = [[x - s, y], [x + s, y], [x + s, y + s * 0.8], [x, y + s * 1.4], [x - s, y + s * 0.8]];
    const side: P[] = [[x + s, y], [x + s * 1.5, y + s * 0.25], [x + s * 1.5, y + s * 1.05], [x + s, y + s * 0.8]];
    for (const q of [hall, side]) knock(c, S, q);
    hatch(c, S, pathCm(S, side), { box: bboxOf(side), gap: 0.035, angle: Math.PI / 2, tone: () => 0.75, cross: 0.6 });
    hatch(c, S, pathCm(S, hall), { box: bboxOf(hall), gap: 0.04, angle: Math.PI / 2, tone: () => 0.25, cross: 2 });
    outline(c, S, hall, 0.03);
    outline(c, S, side, 0.03);
    burin(c, S, [[x - s * 0.2, y], [x - s * 0.2, y + s * 0.45]], 0.1, { taper: 0 });
    if (wash && SW) washPath(wash, SW, [...hall, ...side], k === 0 ? GD.vermilion : '#B8AE9A', { alpha: 0.65, seed: k });
  });
  // the whole town, for scale, inside the ring
  const tb = { x0: R.x - 2.7, x1: R.x + 2.7, y0: R.y - 2.4, y1: R.y + 0.9 };
  if (hits(tb, dx)) {
    miniTown(c, S, tb, wash, SW);
  }
  // (sweep 8) a little pasted tag under the words: they were printed over the fields' hatching; its width from the words,
  // so another script still fits
  c.save();
  c.font = `italic 560 ${S.s(0.55 / 0.7)}px Fraunces`;
  const tw = c.measureText(E_OUTRO.town).width / S.s(1);
  c.restore();
  const tag = rectPts(R.x - tw / 2 - 0.3, tb.y0 - 1.13, R.x + tw / 2 + 0.3, tb.y0 - 0.2);
  knock(c, S, tag);
  outline(c, S, tag, 0.03);
  crossLabel(c, S, E_OUTRO.town, { x: R.x - 4.5, y: tb.y0 - 0.25, w: 9, h: 0.9 }, { id: 'gold/outro/town', italic: true, size: 0.55, weight: 560, lines: 1 });
  // the ring's label, on a ribbon above it
  const lx0 = R.x - 10.4, lx1 = R.x + 10.4, ly = R.y + R.ry + 1.15;
  const rib: P[] = [];
  for (let i = 0; i <= 30; i++) rib.push([lx0 + ((lx1 - lx0) * i) / 30, ly + 0.62 + 0.18 * Math.sin((i / 30) * Math.PI * 2)]);
  for (let i = 30; i >= 0; i--) rib.push([lx0 + ((lx1 - lx0) * i) / 30, ly - 0.62 + 0.18 * Math.sin((i / 30) * Math.PI * 2)]);
  knock(c, S, rib);
  outline(c, S, rib, 0.04);
  for (const sg of [-1, 1]) {
    const ex = sg < 0 ? lx0 : lx1;
    const tail: P[] = [[ex, ly + 0.62], [ex + sg * 1.1, ly + 0.45], [ex + sg * 0.65, ly], [ex + sg * 1.1, ly - 0.55], [ex, ly - 0.62]];
    knock(c, S, tail);
    hatch(c, S, pathCm(S, tail), { box: bboxOf(tail), gap: 0.05, angle: 0.6, tone: () => 0.6, cross: 0.4 });
    outline(c, S, tail, 0.035);
  }
  crossLabel(c, S, E_OUTRO.ring, { x: lx0 + 0.3, y: ly + 0.55, w: lx1 - lx0 - 0.6, h: 1.1 }, { id: 'gold/outro/ring', italic: true, size: 0.62, weight: 560, lines: 1 });
}

/** the cutaway's ground: a block of earth (strata, stones), grass on top, the tunnel's engraving printed into it */
function drawCutaway(c: CanvasRenderingContext2D, S: Scale, dx: number, eng: { ink: HTMLCanvasElement; mask: HTMLCanvasElement } | null, wash?: CanvasRenderingContext2D, SW?: Scale) {
  const B = CUT;
  if (!hits(B, dx)) return;
  const block = rectPts(B.x0, B.y0, B.x1, B.y1);
  knock(c, S, block);
  // strata: wavy level lines, closer and darker lower down; stones
  for (let y = B.y0 + 0.12, k = 0; y < B.y1 - 0.5; y += 0.11, k++) {
    const pts: P[] = [];
    for (let x = Math.max(B.x0, dx - 11.6); x <= Math.min(B.x1, dx + 11.6); x += 0.25) pts.push([x, y + 0.05 * Math.sin(x * 0.9 + k * 0.7)]);
    burin(c, S, pts, 0.012 + 0.022 * (1 - (y - B.y0) / (B.y1 - B.y0)), { taper: 0.02, jitter: 0.01, seed: k });
  }
  for (let i = 0; i < 40; i++) {
    const x = B.x0 + 0.4 + (B.x1 - B.x0 - 0.8) * h2(i, 51), y = B.y0 + 0.3 + (B.y1 - B.y0 - 1.2) * h2(i, 53);
    const st = ellipsePts(x, y, 0.14 + 0.1 * h2(i, 55), 0.09, 10);
    knock(c, S, st);
    hatch(c, S, pathCm(S, st), { box: bboxOf(st), gap: 0.03, angle: 0.7, tone: () => 0.5, cross: 2 });
    outline(c, S, st, 0.016);
  }
  // the grass along the top
  burin(c, S, [[B.x0, B.y1 - 0.45], [B.x1, B.y1 - 0.45]], 0.05, { taper: 0 });
  for (let x = B.x0 + 0.1; x < B.x1; x += 0.14) burin(c, S, [[x, B.y1 - 0.45], [x + 0.05, B.y1 - 0.2 - 0.15 * h2(x, 3)]], 0.02, { taper: 0.4 });
  // the tunnel itself: the offscreen engraving, its silhouette knocked out of the earth first
  if (eng) {
    const tx0 = B.x0 + 0.3, ty1 = B.y1 - 0.75, tw = B.x1 - B.x0 - 0.6, th = B.y1 - B.y0 - 1.9;
    const dxp = S.x(tx0), dyp = S.y(ty1), dw = S.s(tw), dh = S.s(th);
    const tint = (src: HTMLCanvasElement, col: string) => {
      const [tv, t] = mkCanvas(src.width, src.height);
      t.fillStyle = col;
      t.fillRect(0, 0, tv.width, tv.height);
      t.globalCompositeOperation = 'destination-in';
      t.drawImage(src, 0, 0);
      return tv;
    };
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.drawImage(tint(eng.mask, '#000'), dxp, dyp, dw, dh);
    c.restore();
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.imageSmoothingQuality = 'high';
    c.drawImage(tint(eng.ink, BLK), dxp, dyp, dw, dh);
    c.restore();
  }
  outline(c, S, block, 0.05, { closed: true });
  knock(c, S, rectPts(B.x0 + 0.08, B.y0 + 0.08, B.x1 - 0.08, B.y0 + 1.0));
  burin(c, S, [[B.x0, B.y0 + 1.0], [B.x1, B.y0 + 1.0]], 0.035, { taper: 0 });
  // (sweep 9) 9:16's cutaway shot holds only the block's middle (e-cam O2): there the short caption, whole, a size up
  if (CUTAWAY_P.on) crossLabel(c, S, E_OUTRO.cutawayP, { x: CUTAWAY_P.x - CUTAWAY_P.w / 2, y: B.y0 + 0.95, w: CUTAWAY_P.w, h: 0.85 }, { id: 'gold/outro/cutawayP', italic: true, size: CUTAWAY_P.size, weight: 560, lines: 1 });
  else crossLabel(c, S, E_OUTRO.cutaway, { x: B.x0 + 0.3, y: B.y0 + 0.95, w: B.x1 - B.x0 - 0.6, h: 0.85 }, { id: 'gold/outro/cutaway', italic: true, size: 0.46, weight: 560, lines: 1 });
  // a dotted leader up to the ring's front
  for (let y = B.y1 + 0.15; y < RING.y - RING.ry - 0.5; y += 0.3) burin(c, S, [[RING.x, y], [RING.x, y + 0.12]], 0.035, { taper: 0 });
  if (wash && SW) {
    washPath(wash, SW, block, '#A08060', { alpha: 0.32, stray: 0.1, seed: 21 });
    washPath(wash, SW, rectPts(B.x0, B.y1 - 0.5, B.x1, B.y1), GD.verdigris, { alpha: 0.55, stray: 0.06, seed: 22 });
  }
}

/** the magnets' blue (the real ring's magnets are blue; the colourist's azurite), laid over the cutaway's mask */
function paintCutawayMagnets(wash: CanvasRenderingContext2D, SW: Scale, eng: { magnets: HTMLCanvasElement } | null) {
  if (!eng) return;
  const B = CUT;
  const tx0 = B.x0 + 0.3, ty1 = B.y1 - 0.75, tw = B.x1 - B.x0 - 0.6, th = B.y1 - B.y0 - 1.9;
  const [tv, t] = mkCanvas(eng.magnets.width, eng.magnets.height);
  t.fillStyle = GD.azurite;
  t.fillRect(0, 0, tv.width, tv.height);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(eng.magnets, 0, 0);
  wash.save();
  wash.globalAlpha = 0.75;
  wash.drawImage(tv, SW.x(tx0), SW.y(ty1), SW.s(tw), SW.s(th));
  wash.restore();
}

/** the plate's frame: a heavy rule and a hairline running round all three panels */
function drawFrame(c: CanvasRenderingContext2D, S: Scale) {
  borderRules(c, S, { x0: -10.2, y0: -14.9, x1: 54.4, y1: 14.75 }, { w: 0.075, gap: 0.2 });
}

/** P1's own matter: the title, the diagram, the slip's place, the bill */
function drawP1(c: CanvasRenderingContext2D, S: Scale) {
  const T = P1;
  setType(c, S, E_OUTRO.plateNo, { x: -9, y: 14.35, w: 18, h: 0.6 }, { id: 'gold/outro/plateNo', caps: true, size: 0.32, tracking: 0.2, lines: 1 });
  setType(c, S, E_OUTRO.title, { x: -9.2, y: 13.75, w: 18.4, h: 1.7 }, { id: 'gold/outro/title', caps: true, size: 1.05, weight: 680, tracking: 0.16, lines: 1 });
  setType(c, S, E_OUTRO.titleSub, { x: -9, y: 11.95, w: 18, h: 0.9 }, { id: 'gold/outro/titleSub', italic: true, size: 0.5, lines: 1 });
  ruleOrn(c, S, -6, 6, 10.7, 0.03);
  // the diagram: lead (82) → two pass close, three knocked out → gold (79)
  const dy = T.diagram.y, r = T.diagram.r;
  nucleus(c, S, -6.6, dy, r, 82, { seed: 1 });
  // the near miss: two nuclei passing (one above, one below, their paths drawn), three small balls flying off
  nucleus(c, S, 0, dy + 0.75, r * 0.62, 30, { seed: 2 });
  nucleus(c, S, 0.5, dy - 1.0, r * 0.62, 30, { seed: 3 });
  for (const [ax, ay, bx, by] of [[-2.2, dy + 0.75, -1.1, dy + 0.75], [2.7, dy - 1.0, 1.6, dy - 1.0]]) {
    for (let x = Math.min(ax, bx); x < Math.max(ax, bx); x += 0.22) burin(c, S, [[x, ay], [x + 0.12, by]], 0.025, { taper: 0 });
  }
  for (const [px, py] of [[1.6, dy + 1.6], [2.0, dy + 0.9], [1.3, dy + 2.15]] as P[]) {
    nucleus(c, S, px, py, 0.16, 1, { seed: px });
    burin(c, S, [[0.8, dy + 0.9], [px - 0.1, py - 0.05]], 0.018, { taper: 0.6 });
  }
  nucleus(c, S, 6.6, dy, r * 0.985, 79, { seed: 4 });
  for (const ax of [-3.95, 3.25]) {
    burin(c, S, [[ax, dy], [ax + 0.8, dy]], 0.06, { taper: 0.05 });
    burin(c, S, [[ax + 0.55, dy + 0.25], [ax + 0.85, dy], [ax + 0.55, dy - 0.25]], 0.05, { taper: 0.1 });
  }
  E_OUTRO.steps.forEach((s, i) => setType(c, S, s, { x: -9.4 + i * 6.3, y: dy - 1.9, w: 6.2, h: 1.3 }, { id: `gold/outro/step${i}`, italic: true, size: 0.4, lines: 2 }));
  // the SUMMA line under THE BILL's slip, left for the reader's red hand
  const sy = P1.total.y + 0.25;
  burin(c, S, [[-8.6, sy], [8.6, sy]], 0.04, { taper: 0 });
  burin(c, S, [[-8.6, sy - 0.12], [8.6, sy - 0.12]], 0.02, { taper: 0 });
}

/** THE BILL, in page cm (drawn on its tipped-in slip through offScale): the head, the items, the gold it made */
function drawBill(c: CanvasRenderingContext2D, S: Scale) {
  const by = P1.bill.y, pitch = BILL.pitch;
  setType(c, S, E_OUTRO.billHead, { x: -9, y: by, w: 18, h: 1.0 }, { id: 'gold/outro/billHead', caps: true, size: 0.62, weight: 680, tracking: 0.22, lines: 1 });
  burin(c, S, [[-8.6, by - 1.05], [8.6, by - 1.05]], 0.035, { taper: 0 });
  E_OUTRO.bill.forEach((row, i) => {
    const y = by - 1.25 - i * pitch;
    setType(c, S, row.what, { x: -8.3, y, w: 10.3, h: 0.9 }, { id: `gold/outro/bill${i}`, size: 0.42, align: 'left', lines: 1 });
    if (row.n) setType(c, S, row.n, { x: 2.2, y, w: 6.4, h: 0.9 }, { id: `gold/outro/billN${i}`, size: 0.42, align: 'right', lines: 1, weight: 560 });
    else for (let x = 2.4; x < 8.4; x += 0.28) burin(c, S, [[x, y - 0.62], [x + 0.06, y - 0.62]], 0.04, { taper: 0 });
  });
  const gy = by - 1.25 - E_OUTRO.bill.length * pitch - 0.1;
  burin(c, S, [[-8.6, gy + 0.05], [8.6, gy + 0.05]], 0.02, { taper: 0 });
  setType(c, S, E_OUTRO.goldHead, { x: -8.3, y: gy - 0.1, w: 16.9, h: 0.8 }, { id: 'gold/outro/goldHead', caps: true, size: 0.38, tracking: 0.12, weight: 620, align: 'left', lines: 1 });
  setType(c, S, E_OUTRO.gold, { x: -8.3, y: gy - 0.85, w: 16.9, h: 1.2 }, { id: 'gold/outro/gold', italic: true, size: 0.44, align: 'left', lines: 2 });
  // an account-book leaf: the red double rules of its margin and its money column, ruled by hand
  c.save();
  c.fillStyle = c.strokeStyle = RED;
  const top = BILL.y + BILL.h / 2 - 0.25, foot = BILL.y - BILL.h / 2 + 0.25;
  for (const x of [-8.75, -8.62]) burin(c, S, [[x, top], [x + 0.01, foot]], 0.022, { taper: 0 });
  // the money column's rules run only down the items (from the head's rule to the gold's)
  for (const x of [1.95, 2.08]) burin(c, S, [[x, by - 1.05], [x + 0.01, gy + 0.05]], 0.022, { taper: 0 });
  c.restore();
}

/** the ledger leaf's feint: pale blue rules under each line, a buff tint, the paper a shade darker at its foot (it has
 *  been handled) */
function paintBill(c: CanvasRenderingContext2D, S: Scale) {
  c.save();
  c.globalAlpha = BILL.tint.alpha;
  c.fillStyle = BILL.tint.color;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.globalAlpha = 0.28;
  c.strokeStyle = GD.azurite;
  c.lineWidth = Math.max(1, S.s(0.018));
  const by = P1.bill.y;
  for (let i = 0; i <= E_OUTRO.bill.length + 2; i++) {
    const y = by - 1.25 - 0.78 - i * BILL.pitch;
    c.beginPath();
    c.moveTo(S.x(-9.1), S.y(y));
    c.lineTo(S.x(9.1), S.y(y));
    c.stroke();
  }
  const g = c.createLinearGradient(0, S.y(BILL.y), 0, S.y(BILL.y - BILL.h / 2));
  g.addColorStop(0, 'rgba(176,140,88,0)');
  g.addColorStop(1, 'rgba(176,140,88,0.22)');
  c.globalAlpha = 1;
  c.fillStyle = g;
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}

/** the closing text (the fold-out spread's left page) */
function drawTextPage(page: GdPage) {
  furniture(page, A_BOOK.runningHead[0], '214', 'gold/outro/L');
  page.draw((c, S) => {
    setType(c, S, E_OUTRO.textHead, { x: -8.5, y: 12.4, w: 17, h: 1.2 }, { id: 'gold/outro/textHead', caps: true, size: 0.62, weight: 640, tracking: 0.18, lines: 1 });
    dropCap(c, S, E_OUTRO.textCap, { x: -8.5, y: 10.4, s: 3.0 }, { id: 'gold/outro/cap' });
    paragraph(c, S, E_OUTRO.textBody, { x: -8.5, y: 10.4, w: 17, h: 13.5 }, { size: 0.52, indent: { lines: 4, w: 3.35 }, id: 'gold/outro/textBody' });
    ruleOrn(c, S, -4, 4, -5.6, 0.03);
    // a tailpiece: the alchemist's sign for gold (a sun) in a little wreath
    const cx = 0, cy = -9.2;
    outline(c, S, ellipsePts(cx, cy, 1.0, 1.0, 40), 0.05);
    c.beginPath();
    c.arc(S.x(cx), S.y(cy), S.s(0.16), 0, Math.PI * 2);
    c.fill();
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      burin(c, S, [[cx + Math.cos(a) * 1.15, cy + Math.sin(a) * 1.15], [cx + Math.cos(a) * (k % 2 ? 1.5 : 1.75), cy + Math.sin(a) * (k % 2 ? 1.5 : 1.75)]], 0.05, { taper: 0.5 });
    }
    setType(c, S, 'The', { x: 5.2, y: -14.3, w: 4.2, h: 0.6 }, { id: 'gold/outro/catch', size: 0.34, align: 'right', lines: 1 });
  });
}

// ---------------------------------------------------------------- the tunnel, modelled and engraved offscreen
function engraveTunnel(book: GdBook) {
  const B = CUT;
  const tw = B.x1 - B.x0 - 0.6, th = B.y1 - B.y0 - 1.9;
  const items: EngraveItem[] = [];
  const root = new THREE.Group();
  // the tunnel's back half: a half cylinder along x (radius R), uv.y along x (rings), uv.x round
  const R = 2.1, L = 30;
  {
    const nu = 80, nv = 24;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        const x = -L / 2 + (L * i) / nu;
        const a = Math.PI * 0.92 + (Math.PI * 1.12 * j) / nv;
        pos.push(x, R * Math.cos(a), R * Math.sin(a));
        uv.push(j / nv, i / nu);
      }
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j, b = a + nv + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g);
    root.add(m);
    items.push({ mesh: m, o: { freq: [70, 20], darken: 0.05, keyline: 0.03 } });
  }
  // the floor (a walkway along the tunnel)
  {
    const g = new THREE.BoxGeometry(L, 0.12, 1.6);
    const m = new THREE.Mesh(g);
    m.position.set(0, -1.55, 0.55);
    root.add(m);
    items.push({ mesh: m, o: { freq: [40, 90], keyline: 0.025 } });
  }
  // the magnets: blue cylinders end to end on little stands
  const magnets: THREE.Mesh[] = [];
  for (let k = -5; k <= 5; k++) {
    const g = new THREE.CylinderGeometry(0.72, 0.72, 2.55, 40, 1, false);
    g.rotateZ(Math.PI / 2);
    const m = new THREE.Mesh(g);
    m.position.set(k * 2.75, -0.45, -0.55);
    root.add(m);
    magnets.push(m);
    items.push({ mesh: m, o: { freq: [34, 50], spec: 0.5, keyline: 0.03 } });
    for (const s of [-1, 1]) {
      const fg = new THREE.CylinderGeometry(0.8, 0.8, 0.12, 40);
      fg.rotateZ(Math.PI / 2);
      const f = new THREE.Mesh(fg);
      f.position.set(k * 2.75 + s * 1.25, -0.45, -0.55);
      root.add(f);
      items.push({ mesh: f, o: { freq: [8, 60], darken: 0.25, keyline: 0.02 } });
    }
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.6));
    st.position.set(k * 2.75, -1.25, -0.55);
    root.add(st);
    items.push({ mesh: st, o: { freq: [30, 30], darken: 0.3, keyline: 0.02 } });
  }
  // a lamp bracket every so often on the wall
  const view = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.38, -0.62, 0, 'XYZ'));
  root.updateMatrixWorld(true);
  const rect: [number, number, number, number] = [-tw / 2, -th / 2 - 0.25, tw, th];
  const eng = engraveRender(book.cin.renderer, items, { rect, px: PANEL_PX, ss: 2, view, key: new THREE.Vector3(-0.5, 0.7, 0.5) });
  // a magnets-only silhouette for the colourist's blue
  const mag = engraveRender(book.cin.renderer, magnets.map((m) => ({ mesh: m, o: { keyline: 0 } })), { rect, px: PANEL_PX / 2, ss: 1, view });
  // occlusion: magnets in front of the wall's engraving only (the mask of the magnets is fine for a wash)
  return { ink: eng.ink, mask: eng.mask, magnets: mag.mask };
}

// ---------------------------------------------------------------- build
export async function buildFold(book: GdBook, T: ETimes, landed: number): Promise<Fold> {
  CUTAWAY_P.on = book.cin.portrait;
  const sp = book.spread('e-fold', { px: PANEL_PX });
  drawTextPage(sp.left);
  const R = sp.right;
  let eng: ReturnType<typeof engraveTunnel> | null = null;
  try {
    eng = engraveTunnel(book);
  } catch (e) {
    console.warn('gd-e: the tunnel engraving failed', e);
  }
  // P1 = the right page: the plate's left third and its own matter (ink and the colourist's washes drawn together,
  // the washes into a scratch canvas laid into the page's hand-colour after)
  const washFor = (w: number, h: number) => {
    const px = 24;
    const [cv, c] = mkCanvas(w * px, h * px);
    c.globalCompositeOperation = 'multiply';
    return { cv, c, S: scaleFor(w, h, px) };
  };
  const W1 = washFor(22, 32);
  R.draw((c, S) => {
    drawFrame(c, S);
    drawP1(c, S);
  });
  nucleusWash(W1.c, W1.S, -6.6, P1.diagram.y, P1.diagram.r);
  nucleusWash(W1.c, W1.S, 6.6, P1.diagram.y, P1.diagram.r * 0.985, GD.ochre, 0.55);
  R.paint((c, S) => c.drawImage(W1.cv, S.x(-11), S.y(16), S.s(22), S.s(32)));
  // P2 and P3: pieces drawn in plate coordinates
  const panel = (dx: number, back?: (c: CanvasRenderingContext2D, S: Scale) => void) => {
    const Wp = washFor(22, 32);
    const WO = offScale(Wp.S, dx);
    washPath(Wp.c, WO, rectPts(dx - 11, 9.6, dx + 11, 14.4), '#9DB6D8', { alpha: 0.4, stray: 0.2, seed: dx });
    let frontInk: HTMLCanvasElement | null = null;
    return book.piece(22, 32, {
      px: PANEL_PX,
      seed: dx,
      draw: (c, S) => {
        const O = offScale(S, dx);
        drawFrame(c, O);
        drawCountry(c, O, dx);
        drawPlain(c, O, dx, Wp.c, WO);
        drawRing(c, O, dx, Wp.c, WO);
        drawCutaway(c, O, dx, eng, Wp.c, WO);
        paintCutawayMagnets(Wp.c, WO, eng);
        frontInk = c.canvas;
      },
      paint: (c, S) => c.drawImage(Wp.cv, S.x(-11), S.y(16), S.s(22), S.s(32)),
      backPaint: (c, S) => {
        c.save();
        c.globalAlpha = BACK_TINT.alpha;
        c.fillStyle = BACK_TINT.color;
        c.fillRect(0, 0, c.canvas.width, c.canvas.height);
        c.globalAlpha = BACK_WASH_THROUGH;
        c.translate(c.canvas.width, 0);
        c.scale(-1, 1);
        c.drawImage(Wp.cv, S.x(-11), S.y(16), S.s(22), S.s(32));
        c.restore();
      },
      // the back: thin laid paper with the plate's print showing through, mirrored and faint (no flat grey card while
      // the plate swings open), then whatever is printed on the back
      back: (c, S) => {
        if (frontInk) {
          c.save();
          c.globalAlpha = BACK_SHOW_THROUGH;
          c.translate(c.canvas.width, 0);
          c.scale(-1, 1);
          c.drawImage(frontInk, 0, 0, c.canvas.width, c.canvas.height);
          c.restore();
        }
        back?.(c, S);
      },
    });
  };
  const p2 = panel(22, (c, S) => {
    // the outside of the folded plate (drawn as seen from behind)
    setType(c, S, E_OUTRO.foldBack, { x: -7, y: 2.0, w: 14, h: 1.2 }, { id: 'gold/outro/foldBack', caps: true, size: 0.6, weight: 640, tracking: 0.22, lines: 1 });
    setType(c, S, E_OUTRO.foldBackSub, { x: -7, y: 0.6, w: 14, h: 1.4 }, { id: 'gold/outro/foldBackSub', italic: true, size: 0.46, lines: 2 });
    ruleOrn(c, S, -3, 3, -1.3, 0.03);
  });
  const p3 = panel(44);
  const glowOf = (p: ReturnType<typeof panel>) => [p.front, p.back].map((m) => (m as THREE.MeshStandardMaterial).userData.gd.uGdGlow as { value: number });
  const glowP2 = glowOf(p2), glowP3 = glowOf(p3);
  // the hinges: P2 at the right page's fore-edge, P3 at P2's far edge
  const zA = 0.07;
  const mountA = R.mount(11, 0, zA);
  const hingeA = new THREE.Group();
  mountA.add(hingeA);
  const mk = (p: ReturnType<typeof panel>) => {
    const g = new THREE.Group();
    const geo = new THREE.PlaneGeometry(22, 32, 2, 2);
    geo.translate(11, 0, 0);
    const f = new THREE.Mesh(geo, p.front), b = new THREE.Mesh(geo, p.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
    // the paper's thin cut edge along the free side
    return g;
  };
  const panelA = mk(p2);
  hingeA.add(panelA);
  const hingeB = new THREE.Group();
  hingeB.position.set(22, 0, 0.022);
  hingeA.add(hingeB);
  hingeB.add(mk(p3));
  // the stack's contact shadow on the page while folded
  const stackShadow = contactShadow(22.2, 32.2, false, 0.32, -zA + 0.004);
  stackShadow.position.x = -11 + 0.09;
  mountA.add(stackShadow);
  // the droop: the open plate lies down onto the desk beyond the fore-edge
  book.group.updateMatrixWorld(true);
  const edge = R.point(11, 0, 0);
  const deskY = book.group.localToWorld(new THREE.Vector3(0, 0, 0)).y;
  // (sweep 10 round 3) solved on the page's own slope at the fore-edge: the hinge's frame leans down with the page
  // there, and with the slope left out the plate's last 5 cm went under the desk (the ring was cut by a ragged edge
  // 5 cm short of the plate's own, seen once the plate was lit). The far edge now lies PLATE_REST cm above the oak
  const o0 = R.point(11, 0, zA);
  const ex = o0.clone().sub(R.point(10.8, 0, zA)).normalize(), en = R.point(11, 0, zA + 1).sub(o0).normalize();
  const da = 44 * ex.y, db = 44 * en.y, dc = deskY + PLATE_REST - o0.y;
  const droop = DROOP_OLD
    ? Math.asin(Math.min(0.25, Math.max(0, edge.y - deskY - 0.12) / 44))
    : Math.max(0, Math.acos(Math.max(-1, Math.min(1, dc / Math.hypot(da, db)))) - Math.atan2(db, da));

  // THE BILL: an account-book leaf tipped in on P1, pasted along its head with two red wafers (BILL)
  const billP = book.piece(BILL.w, BILL.h, {
    px: 150,
    seed: 215,
    draw: (c, S) => drawBill(c, offScale(S, BILL.x, BILL.y)),
    paint: (c, S) => paintBill(c, offScale(S, BILL.x, BILL.y)),
  });
  const billGeo = new THREE.PlaneGeometry(BILL.w, BILL.h, 24, 10);
  {
    // the foot's spring: nothing at the pasted head, most at the foot's corners
    const pos = billGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const d = (BILL.h / 2 - pos.getY(i)) / BILL.h;
      pos.setZ(i, d * d * (0.6 + 0.4 * Math.pow(Math.abs(pos.getX(i)) / (BILL.w / 2), 2)));
    }
    billGeo.computeVertexNormals();
  }
  const billRoot = R.mount(BILL.x, BILL.y, 0.012);
  const billLeaf = new THREE.Group();
  billRoot.add(billLeaf);
  for (const mat of [billP.front, billP.back]) {
    const m = new THREE.Mesh(billGeo, mat);
    m.castShadow = m.receiveShadow = true;
    billLeaf.add(m);
  }
  const billShadow = tightShadow(BILL.w, BILL.h, 0.2, 0.22, -0.008);
  billRoot.add(billShadow);
  const waferMat = new THREE.MeshStandardMaterial({ color: 0xb2321f, roughness: 0.42, metalness: 0 });
  const wafers = new THREE.Group();
  billRoot.add(wafers);
  for (const sx of [-1, 1]) {
    const wafer = new THREE.Mesh(new THREE.CylinderGeometry(BILL.wafer.r, BILL.wafer.r * 1.04, 0.035, 28), waferMat);
    wafer.rotation.x = Math.PI / 2;
    wafer.position.set(sx * (BILL.w / 2 - BILL.wafer.inX), BILL.h / 2 - BILL.wafer.inY, 0.02);
    wafer.castShadow = true;
    wafers.add(wafer);
  }
  book.adopt(wafers, 0.05);

  // the slip: pasted on P1 (hidden under the folded panels until the plate opens)
  const prot = await GdProtons.create({ book, page: R, x: P1.slip.x, y: P1.slip.y, size: P1.slip.size, nucleus: false });
  // the reader's notes: the fact by the slip, the red total on the SUMMA line
  const times = {
    open0: T.lead - UNFOLD.lead,
    open1: T.lead - UNFOLD.lead + UNFOLD.p2 + UNFOLD.gap + UNFOLD.p3,
    click0: T.smashers + CLICK.after,
    // the cut to the bill (e-cam O4 at noteEnd - CUT.bill), the scroll's switch with it (outro.ts)
    noteEnd: T.far,
    refold0: T.worthEnd + REFOLD.after,
    refold1: T.worthEnd + REFOLD.after + REFOLD.p3 + REFOLD.gap + REFOLD.p2,
  };
  prot.click(times.click0, SHARED.protons.gold, CLICK.step);
  // (the camera cuts to the slip `CLICK_CUT` s before the first click: e-cam CUT.click)
  const factT0 = times.click0 - CLICK_CUT + FACT_IN;
  R.note(SHARED.protons.fact, { x: P1.note.x, y: P1.note.y, w: P1.note.w, h: P1.note.h }, { t0: factT0, t1: factT0 + NOTE_DUR, size: 0.62, lines: 3, id: 'gold/outro/fact' });
  R.note(SHARED.closing.smasherCost, { x: P1.total.x, y: P1.total.y, w: P1.total.w, h: P1.total.h }, { t0: T.far + TOTAL_AFTER, t1: T.worth - TOTAL_DONE, size: 0.66, lines: 2, ink: 'red', align: 'center', weight: TOTAL_WEIGHT, id: 'gold/outro/total' });

  const open = (t: number) => {
    const a0 = times.open0, a1 = a0 + UNFOLD.p2, b0 = a1 + UNFOLD.gap, b1 = b0 + UNFOLD.p3;
    const r0 = times.refold0, r1 = r0 + REFOLD.p3, r2 = r1 + REFOLD.gap, r3 = r2 + REFOLD.p2;
    const p2v = minJerk(seg(t, a0, a1)) * (1 - minJerk(seg(t, r2, r3)));
    const p3v = minJerk(seg(t, b0, b1)) * (1 - minJerk(seg(t, r0, r1)));
    return { p2: p2v, p3: p3v };
  };

  // look-at points (world), the plate taken as open
  const P = {
    page: R.point(0, 0, 0),
    riffle: R.point(0, -3.5, 0),
    slip: R.point(P1.slip.x + 3.2, P1.slip.y + 0.2, 0),
    slipNote: R.point(1.6, 0.4, 0),
    bill: R.point(0, -8.2, 0),
    // the bill with its total: from THE BILL's head to the red SUMMA (16:9)
    billAll: R.point(0, -8.9, 0),
    diagram: R.point(0, P1.diagram.y - 0.5, 0),
    plate: R.point(11, 0, 0).add(new THREE.Vector3(11, 0, 0)),
    // the plate's centre shifted toward its foot, so the frame's top is desk (the lyric scroll sits there)
    plateHigh: R.point(11, 0, 0).add(new THREE.Vector3(11, 0, 4.2)),
    ring: R.point(11, 0, 0).add(new THREE.Vector3(RING.x - 11, 0, -RING.y)),
    cutaway: R.point(11, 0, 0).add(new THREE.Vector3((CUT.x0 + CUT.x1) / 2 - 11, -0.6, -(CUT.y0 + CUT.y1) / 2)),
  };
  void landed;

  return {
    times,
    open,
    at(name: string) {
      return ((P as Record<string, THREE.Vector3>)[name] ?? P.page).clone();
    },
    prepare() {},
    update(t: number) {
      const o = open(t);
      // P2: −π (folded over the page) → droop (lying out over the desk); P3: −π (folded onto P2's face) → 0
      hingeA.rotation.y = -Math.PI + (Math.PI + droop) * o.p2;
      hingeB.rotation.y = -Math.PI * (1 - o.p3);
      // a little life in the paper as it swings: the free panel bows
      panelA.rotation.x = 0.02 * Math.sin(Math.PI * o.p2);
      // lit through by the candle while it stands up (never a cold blue-grey card)
      const glowAt = (p: number) => PANEL_GLOW * Math.min(1, PANEL_GLOW_HOLD * Math.sin(Math.PI * p));
      for (const u of glowP2) u.value = glowAt(o.p2);
      for (const u of glowP3) u.value = glowAt(o.p3);
      (stackShadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * (1 - Math.min(1, o.p2 * 3));
      // THE BILL's foot springs up once the folded plate's weight is off it, and lies flat again before it returns
      const free = BILL.lift * ease01(seg(o.p2, BILL.free[0], BILL.free[1]));
      billLeaf.scale.z = Math.max(1e-3, free);
      // under the folded plate it is wholly covered: hidden, so its wafers can't flicker through the plate 0.2 mm above
      billRoot.visible = o.p2 > 0.01;
      (billShadow.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.5 * free;
      const showSlip = o.p2 > 0.55;
      for (const ch of prot.group.children) ch.visible = showSlip;
      prot.update(t);
    },
  };
}
