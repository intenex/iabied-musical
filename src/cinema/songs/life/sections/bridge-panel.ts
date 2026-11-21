import { WL } from '../palette.ts';
import { SHARED, BRIDGE_COPY } from '../copy.ts';
import { figure, pose, place, merge, asInk, tree, town, longTable, stool, type StitchPlan, type P2, type Stitch } from '../../../heroes/wl-figures.ts';
import { borderPlan, BORDER_PANEL } from '../../../heroes/wl-border.ts';
import { layout as lastLayout, itDrawing } from '../../../heroes/wl-frame-art.ts';

/**
 * PANEL 7 · ANY DAY (builder D, the bridge): "And when you've spoken up and done all you can do, live well!", in the
 * Bayeux idiom, as a stitch plan in wl-stitch's schema (panel-local metres: x from the panel's west edge along the
 * hanging, y up from the bottom hem; lower border 0..0.08, main register 0.08..0.42, upper border 0.42..0.50).
 * Every caption is SHARED.panels.life's; every vignette has its own id prefix so the bridge stitches it in
 * time-lapse as it's sung, and the designer's ink drawing of each lies under it (ids 'ink.life.*', always there):
 *
 *   life.speak   0.00–0.86  HERE THEY SPEAK UP, WRITE AND VOTE: two talking, a letter posted in a pillar box, a ballot
 *                           cast, in the caption's order (first, so the living well comes after the doing, never instead of it)
 *   life.well    0.86–1.44  AND THEN THEY LIVE WELL in couched gold: a couple walking out between two trees
 *   life.bathe   1.44–2.02  HERE THEY BATHE THE CHILDREN: a dad kneeling with a jug, two children in a tub
 *   life.read    2.02–2.42  HERE THEY READ: a grandfather on a bench, a child with a book
 *   life.tennis  2.42–3.06  HERE THEY PLAY TENNIS: two players and a net, the ball's flight (life.tennis.ball)
 *   life.teach   3.06–3.50  HERE ONE TEACHES: a teacher at a board (a circle and a triangle), three children
 *   life.sing    3.50–3.94  HERE THEY SING: three singers, notes rising
 *   life.pub     3.94–4.94  HERE THEY LAUGH OVER A PINT AND A GAME OF DARTS: three at a table with pints, a darts
 *                           player; the dart's flight (life.pub.flight) and the dart in the board (life.pub.dart)
 *   life.finds   4.94–6.00  HERE IT FINDS THEM DOING HUMAN THINGS: a child at homework, two dancing in a kitchen, an
 *                           old man in his chair and his cat (No. 17's people from the windows)
 *   life.border  the lower and upper borders (wl-border), the frightened sheep under 5.15 (BORDER_PANEL.p7)
 * Props are drawn here (a pillar box, a ballot box, a tub, a net, a board, a dartboard, a shelf, a chair, a cat) in
 * the figures' idiom; they switch to wl-figures' props when those land.
 */

export const P7 = {
  len: 6.0,
  /** the main register's floor and the caption band */
  ground: 0.08,
  cap: { y: 0.33, h: 0.08, max: 0.027 },
  /** each vignette's stretch (panel-local x) and the point the camera looks at (x, y) */
  v: {
    speak: { x0: 0.0, x1: 0.86 },
    well: { x0: 0.86, x1: 1.44 },
    bathe: { x0: 1.44, x1: 2.02 },
    read: { x0: 2.02, x1: 2.42 },
    tennis: { x0: 2.42, x1: 3.06 },
    teach: { x0: 3.06, x1: 3.5 },
    sing: { x0: 3.5, x1: 3.94 },
    pub: { x0: 3.94, x1: 4.94 },
    finds: { x0: 4.94, x1: 6.0 },
  },
  /** the dartboard's centre (panel-local) */
  board: [4.86, 0.255] as P2,
};
export type Vignette = keyof typeof P7.v;

/**
 * 9:16: each caption wrapped narrow over its own vignette (centre x, box width, m), so one vignette fills the tall
 * frame's width with its caption whole above it and no neighbour's caption crossing the frame's edges. The pub's
 * caption is stitched in two halves there (split after BRIDGE_COPY.pubSplitAfter): over the table, then over the
 * darts ('life.pub.game.cap'); so are the first caption (the talkers, then the letter and the ballot:
 * 'life.speak.vote.cap') and the last (the homework and the dance, then the old man and his cat: 'life.finds.human.cap').
 */
export const CAP9: Record<string, { x: number; w: number }> = {
  'life.speak.cap': { x: 0.2, w: 0.36 },
  'life.speak.vote.cap': { x: 0.6, w: 0.38 },
  'life.well.cap': { x: 1.15, w: 0.44 },
  'life.bathe.cap': { x: 1.69, w: 0.38 },
  'life.read.cap': { x: 2.2, w: 0.32 },
  'life.tennis.cap': { x: 2.74, w: 0.46 },
  'life.teach.cap': { x: 3.29, w: 0.36 },
  'life.sing.cap': { x: 3.71, w: 0.32 },
  'life.pub.cap': { x: 4.15, w: 0.38 },
  'life.pub.game.cap': { x: 4.71, w: 0.4 },
  'life.finds.cap': { x: 5.2, w: 0.4 },
  'life.finds.human.cap': { x: 5.71, w: 0.36 },
};
let PORTRAIT = false;

const G = P7.ground;
/** the homework child's chair back (m above the seat; 0 = a stool): sweep 7 seats her, she sat on air */
export const HOMEWORK_CHAIR_BACK = 0.04;
/**
 * "Let what comes find us doing human things" (window 4, review-c 212-213: nothing in the vignette was the thing that
 * comes, so HERE IT FINDS THEM had no IT): the last panel's IT, small, beside the old man and his cat at the panel's
 * east end, only drawn in ink (the film's grammar: IT is never stitched; nobody's built it yet), its name on its
 * scroll. x0/x1: its span (panel-local m), on the ground; `ink`: line widths × this (the last panel's are for an IT
 * three and a half times the size, so its lines scaled down would vanish); ids 'life.it.*' (bridge.ts inks it on "comes": IT_INK)
 */
export const FINDS_IT = { x0: 5.865, x1: 5.99, ink: 3.2 };
/** the kitchen dance's hold: where the two stand (panel x), each one's near and far hand targets (figure units from the
 *  shoulder: forward, up) */
const DANCE = { x: [5.285, 5.385], lean: -0.05, his: { near: [0.25, -0.16] as P2, far: [0.27, -0.12] as P2 }, hers: { near: [0.25, -0.16] as P2, far: [0.27, -0.12] as P2 } };
/** the kitchen dance's shelf of plates read as a shelf of balls over the couple (review-c): off, the pot alone */
const KITCHEN_PLATES = false;
const LW = 0.0022;

// ---------------------------------------------------------------- small drawing helpers (the figures' idiom)
function chaikin(pts: P2[], n = 2, closed = true): P2[] {
  let p = pts;
  for (let k = 0; k < n; k++) {
    const q: P2[] = [];
    const N = p.length;
    for (let i = 0; i < (closed ? N : N - 1); i++) {
      const a = p[i], b = p[(i + 1) % N];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!closed) q.unshift(p[0]), q.push(p[N - 1]);
    p = q;
  }
  return p;
}
const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ellipse = (cx: number, cy: number, rx: number, ry: number, n = 24): P2[] => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * rx, cy + Math.sin((i / n) * Math.PI * 2) * ry] as P2);
function shape(id: string, poly: P2[], fill: string, angle = 0.3, line: string = WL.walnut): Stitch[] {
  return [
    { kind: 'laid', poly, angle, color: fill, id: `${id}.fill` },
    { kind: 'stem', path: poly, closed: true, color: line, width: LW, id: `${id}.line` },
  ];
}
const stem = (id: string, path: P2[], color: string = WL.walnut, width = LW): Stitch => ({ kind: 'stem', path, color, width, id });
const run = (id: string, path: P2[], color: string, width = 0.0016): Stitch => ({ kind: 'running', path, color, width, id });
const knots = (id: string, at: P2[], color: string, size = 0.004): Stitch => ({ kind: 'knot', at, color, size, id });
const arcPts = (a: P2, b: P2, lift: number, n = 16): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + Math.sin(Math.PI * u) * lift] as P2;
  });
/** a figure placed on the ground at x */
const fig = (x: number, o: Parameters<typeof figure>[0], y = G) => {
  const f = figure({ skin: WL.linen, ...o });
  return { plan: place(f, { at: [x, y] }), anchors: Object.fromEntries(Object.entries(f.anchors).map(([k, p]) => [k, p ? ([p[0] + x, p[1] + y] as P2) : p])) as Record<string, P2> };
};
/**
 * Keep only what lies above y (what an embroiderer stitches of a figure behind a table or in a tub: the hidden part
 * is simply never worked). Fills are clipped (Sutherland–Hodgman against the line), paths split where they dip below.
 */
function clipAbove(plan: StitchPlan, y: number): StitchPlan {
  const items: Stitch[] = [];
  const cut = (a: P2, b: P2): P2 => {
    const u = (y - a[1]) / (b[1] - a[1]);
    return [a[0] + (b[0] - a[0]) * u, y];
  };
  for (const it of plan.items) {
    if (it.kind === 'laid' || it.kind === 'satin') {
      const out: P2[] = [];
      const P = it.poly;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const ia = a[1] >= y, ib = b[1] >= y;
        if (ia) out.push(a);
        if (ia !== ib) out.push(cut(a, b));
      }
      if (out.length >= 3) items.push({ ...it, poly: out });
    } else if ('path' in it) {
      const P = 'closed' in it && it.closed ? [...it.path, it.path[0]] : it.path;
      let cur: P2[] = [];
      const flush = () => {
        if (cur.length >= 2) items.push({ ...it, path: cur, closed: false } as Stitch);
        cur = [];
      };
      for (let i = 0; i < P.length; i++) {
        const a = P[i];
        if (a[1] >= y) cur.push(a);
        const b = P[i + 1];
        if (!b) break;
        if ((a[1] >= y) !== (b[1] >= y)) {
          const c = cut(a, b);
          if (a[1] >= y) {
            cur.push(c);
            flush();
          } else cur.push(c);
        }
      }
      flush();
    } else if (it.kind === 'knot') {
      const at = it.at.filter((p) => p[1] >= y);
      if (at.length) items.push({ ...it, at });
    } else items.push(it);
  }
  return { items };
}
function caption(id: string, text: string, x0: number, x1: number, style: 'stem' | 'gilt' = 'stem', maxCap = P7.cap.max): Stitch {
  const c9 = PORTRAIT ? CAP9[id] : undefined;
  // 9:16: a narrow box over the vignette, a little taller so the caption wraps to two lines
  const box = c9 ? { x: c9.x - c9.w / 2, y: P7.cap.y - 0.012, w: c9.w, h: P7.cap.h + 0.012 } : { x: x0 + 0.035, y: P7.cap.y, w: x1 - x0 - 0.07, h: P7.cap.h };
  return { kind: 'text', text, box, style, align: 'center', valign: 'middle', maxCap: c9 ? P7.cap.max : maxCap, color: style === 'gilt' ? WELL_GOLD : WL.walnut, id, ...(style === 'gilt' ? { width: GILT_W, dots: WELL_DOTS } : {}) };
}
/** the gold caption's stroke (m): bold couched gold (the polish pass, 2026-10-23: a single couched pair read as a
 * faint dotted line in the sunlit haze; sweep 10 round 3: 0.0042 -> 0.005 for weight on the band) */
const GILT_W = 0.005;
/** the gold caption's gilt: the pale hot gold (sweep 10 round 3: WL.gold on the walnut band read as a dim olive) */
const WELL_GOLD = WL.goldHot;
/** no stitched dots between the gold caption's words (in the pale gold wool they shone as four orange beads) */
const WELL_DOTS = false;
/** AND THEN THEY LIVE WELL's walnut band has no couching rows (sweep 10 round 3, critic #5 of the gold captions: the
 * rows lie higher than the couched gold and cut every letter into dots, unreadable in the 1.6 s the walk gives it);
 * true brings them back */
const WELL_BAND_COUCHED = false;

// ---------------------------------------------------------------- the props (stand-ins until wl-figures has them)
function pillarBox(id: string, x: number): Stitch[] {
  const w = 0.056, h = 0.17;
  const body = chaikin([[x - w / 2, G], [x + w / 2, G], [x + w / 2, G + h * 0.82], [x + w * 0.42, G + h * 0.95], [x, G + h], [x - w * 0.42, G + h * 0.95], [x - w / 2, G + h * 0.82]], 2);
  return [
    ...shape(`${id}.body`, body, WL.madder, Math.PI / 2),
    ...shape(`${id}.cap`, chaikin([[x - w * 0.56, G + h * 0.8], [x + w * 0.56, G + h * 0.8], [x + w * 0.5, G + h * 0.86], [x - w * 0.5, G + h * 0.86]], 1), WL.madderDeep, 0),
    stem(`${id}.slot`, [[x - w * 0.28, G + h * 0.7], [x + w * 0.28, G + h * 0.7]], WL.walnut, 0.003),
    ...shape(`${id}.base`, rect(x - w * 0.56, G, x + w * 0.56, G + 0.012), WL.walnut, 0),
    // the letter going in: standing in the slot, its lower half already inside (sweep 7, LETTER)
    ...shape(`${id}.letter`, rect(x + LETTER.x0, G + h * 0.7 - 0.002, x + LETTER.x0 + LETTER.w, G + h * 0.7 + LETTER.up), WL.linen, 0),
    stem(`${id}.letter.edge`, [[x + LETTER.x0, G + h * 0.7], [x + LETTER.x0, G + h * 0.7 + LETTER.up], [x + LETTER.x0 + LETTER.w, G + h * 0.7 + LETTER.up], [x + LETTER.x0 + LETTER.w, G + h * 0.7]], WL.walnut, 0.0016),
  ];
}
/** the mother posts her letter (sweep 7): it stands in the pillar box's slot (`x0` from the box's centre, `w` wide, `up`
 * m showing above the slot), her hand gripping its left edge; she stands at `momX` with her arm at `arm` (wl-figures
 * armT) so the hand reaches it; she is stitched after the box, so her hand lies over its face on the letter's edge. It
 * was held at the box's cap beside the slot, in nothing. */
const LETTER = { x0: -0.013, w: 0.026, up: 0.013, momX: 0.463, arm: [0.4, -0.2] as [number, number] };
/** the voter's arm (wl-figures armT: shoulder, elbow; sweep 7): his hand grips the ballot's left edge as it goes into
 * the slot (at [0.34, -0.28] the hand hung at the box's side under its lid, hidden by the box: a hand gripping
 * nothing, the ballot standing in the slot on its own) */
const VOTE_ARM: [number, number] = [0.34, -0.1];
function ballotBox(id: string, x: number): Stitch[] {
  const w = 0.07, h = 0.048, top = G + 0.075;
  return [
    stem(`${id}.legs`, [[x - w * 0.4, G], [x - w * 0.35, top]], WL.oak),
    stem(`${id}.legs`, [[x + w * 0.4, G], [x + w * 0.35, top]], WL.oak),
    ...shape(`${id}.box`, rect(x - w / 2, top, x + w / 2, top + h), WL.buff, 0.2),
    stem(`${id}.slot`, [[x - w * 0.2, top + h], [x + w * 0.2, top + h]], WL.walnut, 0.003),
    // the ballot going in, a cross on it
    ...shape(`${id}.paper`, rect(x - w * 0.12, top + h - 0.004, x + w * 0.12, top + h + 0.03), WL.linen, 0),
    stem(`${id}.mark`, [[x - 0.006, top + h + 0.01], [x + 0.006, top + h + 0.022]], WL.madder, 0.0018),
    stem(`${id}.mark`, [[x - 0.006, top + h + 0.022], [x + 0.006, top + h + 0.01]], WL.madder, 0.0018),
  ];
}
/** the bath (sweep 7): the tub's height (m, from the ground line) and where its water line lies over the rim (m) */
const TUB = { w: 0.17, h: 0.06, water: 0.0012 };
function tub(id: string, x: number, w = TUB.w, h = TUB.h): Stitch[] {
  const bowl = chaikin([[x - w / 2, G + h], [x + w / 2, G + h], [x + w * 0.42, G + 0.008], [x - w * 0.42, G + 0.008]], 2);
  return [
    ...shape(`${id}.bowl`, bowl, WL.oak, Math.PI / 2),
    stem(`${id}.hoop`, [[x - w * 0.47, G + h * 0.72], [x + w * 0.47, G + h * 0.72]], WL.walnut, 0.003),
    stem(`${id}.hoop`, [[x - w * 0.44, G + h * 0.3], [x + w * 0.44, G + h * 0.3]], WL.walnut, 0.003),
    run(`${id}.water`, [[x - w * 0.46, G + h + TUB.water], [x + w * 0.46, G + h + TUB.water]], WL.woadPale),
    knots(`${id}.suds`, [[x - 0.05, G + h + 0.012], [x - 0.02, G + h + 0.018], [x + 0.03, G + h + 0.014], [x + 0.06, G + h + 0.01], [x + 0.005, G + h + 0.024]], WL.linen, 0.006),
  ];
}
function jug(id: string, at: P2): Stitch[] {
  const [x, y] = at;
  const body = chaikin([[x - 0.012, y - 0.03], [x + 0.012, y - 0.03], [x + 0.016, y - 0.008], [x + 0.008, y + 0.004], [x + 0.018, y + 0.01], [x - 0.012, y + 0.006]], 2);
  return [
    ...shape(`${id}.jug`, body, WL.madder, Math.PI / 2),
    run(`${id}.pour`, arcPts([x + 0.018, y + 0.008], [x + 0.06, y - 0.06], 0.012, 10), WL.woadPale),
    run(`${id}.pour`, arcPts([x + 0.016, y + 0.004], [x + 0.054, y - 0.064], 0.01, 10), WL.woadPale),
  ];
}
function bench(id: string, x0: number, x1: number, h = 0.054): Stitch[] {
  return [
    ...shape(`${id}.seat`, rect(x0, G + h - 0.008, x1, G + h), WL.oak, 0),
    stem(`${id}.leg`, [[x0 + 0.008, G], [x0 + 0.01, G + h - 0.008]], WL.oak),
    stem(`${id}.leg`, [[x1 - 0.008, G], [x1 - 0.01, G + h - 0.008]], WL.oak),
  ];
}
function net(id: string, x: number): Stitch[] {
  const h = 0.078, w = 0.05;
  const out: Stitch[] = [stem(`${id}.post`, [[x - w, G], [x - w, G + h]], WL.walnut, 0.003), stem(`${id}.post`, [[x + w, G], [x + w, G + h]], WL.walnut, 0.003)];
  out.push(stem(`${id}.tape`, [[x - w, G + h], [x + w, G + h]], WL.linen, 0.004));
  for (let k = 1; k < 8; k++) out.push(run(`${id}.mesh`, [[x - w, G + (h * k) / 8], [x + w, G + (h * k) / 8]], WL.ash, 0.0012));
  for (let k = -4; k <= 4; k++) out.push(run(`${id}.mesh`, [[x + (w * k) / 5, G], [x + (w * k) / 5, G + h]], WL.ash, 0.0012));
  return out;
}
function board(id: string, x: number): Stitch[] {
  const y0 = G + 0.1, w = 0.085, h = 0.065;
  return [
    stem(`${id}.easel`, [[x - 0.03, G], [x, y0 + h + 0.012]], WL.oak),
    stem(`${id}.easel`, [[x + 0.03, G], [x, y0 + h + 0.012]], WL.oak),
    ...shape(`${id}.slate`, rect(x - w / 2, y0, x + w / 2, y0 + h), WL.walnut, 0),
    // a lesson in shapes: a circle and a triangle chalked on it
    stem(`${id}.chalk`, ellipse(x - 0.018, y0 + h * 0.5, 0.012, 0.012, 14).concat([[x - 0.006, y0 + h * 0.5]]), WL.linen, 0.0016),
    stem(`${id}.chalk`, [[x + 0.006, y0 + h * 0.3], [x + 0.032, y0 + h * 0.3], [x + 0.019, y0 + h * 0.72], [x + 0.006, y0 + h * 0.3]], WL.linen, 0.0016),
  ];
}
function dartboard(id: string, c: P2): Stitch[] {
  const [x, y] = c;
  const out: Stitch[] = [stem(`${id}.post`, [[x + 0.004, G], [x + 0.004, y - 0.04]], WL.oak, 0.004)];
  const rings: [number, string][] = [[0.038, WL.walnut], [0.031, WL.weld], [0.022, WL.madder], [0.014, WL.weld], [0.007, WL.sage], [0.0032, WL.madder]];
  for (const [r, col] of rings) out.push(...shape(`${id}.ring`, ellipse(x, y, r, r, 28), col, 0.6));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    out.push(stem(`${id}.wire`, [[x + Math.cos(a) * 0.007, y + Math.sin(a) * 0.007], [x + Math.cos(a) * 0.031, y + Math.sin(a) * 0.031]], WL.ash, 0.0011));
  }
  return out;
}
function dart(id: string, tip: P2): Stitch[] {
  const [x, y] = tip;
  return [
    ...shape(`${id}.barrel`, [[x - 0.002, y + 0.002], [x - 0.026, y + 0.006], [x - 0.026, y - 0.001]], WL.ash, 0),
    ...shape(`${id}.flight`, [[x - 0.024, y + 0.004], [x - 0.04, y + 0.016], [x - 0.036, y + 0.002], [x - 0.04, y - 0.01]], WL.madder, 0),
  ];
}
function pint(id: string, at: P2): Stitch[] {
  const [x, y] = at;
  return [...shape(`${id}.glass`, [[x - 0.008, y], [x + 0.008, y], [x + 0.01, y + 0.028], [x - 0.01, y + 0.028]], WL.weld, Math.PI / 2), ...shape(`${id}.head`, [[x - 0.01, y + 0.028], [x + 0.01, y + 0.028], [x + 0.009, y + 0.034], [x - 0.009, y + 0.034]], WL.linen, 0)];
}
function chair(id: string, x: number, facing: 1 | -1): Stitch[] {
  const h = 0.054;
  const bx = x - facing * 0.02;
  return [
    ...shape(`${id}.seat`, rect(x - 0.026, G + h - 0.008, x + 0.026, G + h), WL.oak, 0),
    stem(`${id}.leg`, [[x - 0.022, G], [x - 0.022, G + h - 0.008]], WL.oak),
    stem(`${id}.leg`, [[x + 0.022, G], [x + 0.022, G + h - 0.008]], WL.oak),
    ...shape(`${id}.back`, rect(bx - 0.006, G + h, bx + 0.006, G + h + 0.085), WL.oak, Math.PI / 2),
  ];
}
function cat(id: string, x: number, facing: 1 | -1): Stitch[] {
  const f = (p: P2): P2 => [x + p[0] * facing, G + p[1]];
  const body = chaikin(([[-0.022, 0], [0.012, 0], [0.016, 0.02], [0.01, 0.036], [-0.006, 0.04], [-0.02, 0.026]] as P2[]).map(f), 2);
  const head = chaikin(([[0.004, 0.036], [0.022, 0.036], [0.026, 0.05], [0.022, 0.058], [0.019, 0.066], [0.015, 0.058], [0.008, 0.058], [0.004, 0.066], [0.001, 0.056]] as P2[]).map(f), 1);
  return [
    stem(`${id}.tail`, chaikin(([[-0.02, 0.006], [-0.04, 0.008], [-0.046, 0.024], [-0.038, 0.034]] as P2[]).map(f), 2, false), WL.walnut, 0.0035),
    ...shape(`${id}.body`, body, WL.ash, 0.4),
    ...shape(`${id}.head`, head, WL.ash, 0),
    knots(`${id}.eye`, [f([0.017, 0.05])], WL.weld, 0.003),
  ];
}
function shelf(id: string, x0: number, x1: number, y: number): Stitch[] {
  const out: Stitch[] = [...shape(`${id}.board`, rect(x0, y, x1, y + 0.006), WL.oak, 0)];
  const n = 4;
  for (let k = 0; k < n; k++) {
    const cx = x0 + 0.02 + k * ((x1 - x0 - 0.04) / (n - 1));
    out.push(...shape(`${id}.plate`, ellipse(cx, y + 0.02, 0.013, 0.013, 16), k % 2 ? WL.woadPale : WL.linen, 0));
    out.push(stem(`${id}.rim`, ellipse(cx, y + 0.02, 0.008, 0.008, 12).concat([[cx + 0.008, y + 0.02]]), WL.woad, 0.0012));
  }
  out.push(...shape(`${id}.pot`, chaikin([[x1 - 0.03, G + 0.0], [x1 - 0.002, G], [x1 + 0.002, G + 0.03], [x1 - 0.034, G + 0.03]], 1), WL.ash, 0));
  return out;
}
function notes(id: string, from: P2): Stitch[] {
  const out: Stitch[] = [];
  const pts: P2[] = [[0.0, 0.0], [0.022, 0.016], [0.04, 0.006], [0.058, 0.024]];
  pts.forEach(([dx, dy], k) => {
    const x = from[0] + dx, y = from[1] + dy;
    const col = k % 2 ? WL.weld : WL.madder;
    out.push(knots(`${id}.note${k}`, [[x, y]], col, 0.007));
    out.push(stem(`${id}.note${k}`, [[x + 0.0032, y], [x + 0.0032, y + 0.018]], col, 0.0016));
  });
  return out;
}


// ---------------------------------------------------------------- THE SETTINGS (sweep 8)
/**
 * Every vignette used to stand on bare linen (thin people on a wide empty cloth). Now each human thing happens
 * somewhere, in the Bayeux's own way of drawing rooms: slim columns with weld capitals, round arches, a tiled roof
 * under the caption; and the room's things behind the people. Drawn before the people, in the vignette's id prefix, so
 * it is stitched with them (the ink underdrawing follows). `SET`: where the arches spring and the roof's top (m).
 */
const SET = { spring: G + 0.186, top: 0.316, col: 0.0075 };
function arcade(id: string, x0: number, x1: number, o: { bays?: number; roof?: string; band?: string; column?: string } = {}): Stitch[] {
  const out: Stitch[] = [];
  const bays = o.bays ?? 1;
  const roof = o.roof ?? WL.woad;
  const band = o.band ?? WL.madder;
  const col = o.column ?? WL.buff;
  const w = (x1 - x0) / bays;
  const rise = Math.min(w * 0.42, SET.top - SET.spring - 0.03);
  // the roof: a laid slope across the top, tiles in scallop rows, a finial at each end
  const yb = SET.spring + rise * 0.7;
  const roofPoly: P2[] = [[x0 - 0.02, yb], [x1 + 0.02, yb], [x1 - 0.008, SET.top], [x0 + 0.008, SET.top]];
  out.push(...shape(`${id}.arch.roof`, roofPoly, roof, 0));
  const dark = WL.walnut;
  for (let r = 1; r <= 2; r++) {
    const y = yb + ((SET.top - yb) * r) / 3;
    const path: P2[] = [];
    const inset = 0.02 - 0.012 * (r / 3);
    const n = Math.max(4, Math.round((x1 - x0) / 0.022));
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      path.push([x0 - inset + (x1 - x0 + 2 * inset) * u, y - (k % 2 ? 0.004 : 0)]);
    }
    out.push(stem(`${id}.arch.tile`, path, dark, 0.0011));
  }
  out.push(knots(`${id}.arch.finial`, [[x0 + 0.008, SET.top + 0.002], [x1 - 0.008, SET.top + 0.002]], WL.weld, 0.0055));
  // the arches, each a double line with a band of knots along it
  for (let b = 0; b < bays; b++) {
    const a0 = x0 + b * w, a1 = a0 + w;
    const arc = (lift: number, dy = 0): P2[] => Array.from({ length: 19 }, (_, i) => {
      const t = Math.PI * (1 - i / 18);
      return [(a0 + a1) / 2 + Math.cos(t) * (w / 2), SET.spring + dy + Math.sin(t) * lift] as P2;
    });
    // the spandrel between the arch and the roof
    out.push(...shape(`${id}.arch.spandrel.${b}`, [...arc(rise), [a1, yb + 0.001], [a0, yb + 0.001]], WL.linenDeep, 0.2));
    out.push(stem(`${id}.arch.line`, arc(rise + 0.006, 0.0), dark, 0.0026));
    out.push(stem(`${id}.arch.band`, arc(rise - 0.0015, 0.0), band, 0.0032));
  }
  // the columns: shaft, capital, base
  for (let b = 0; b <= bays; b++) {
    const x = x0 + b * w;
    out.push(...shape(`${id}.arch.column`, rect(x - SET.col / 2, G, x + SET.col / 2, SET.spring), col, Math.PI / 2));
    out.push(...shape(`${id}.arch.capital`, [[x - SET.col * 1.15, SET.spring], [x + SET.col * 1.15, SET.spring], [x + SET.col * 0.7, SET.spring - 0.012], [x - SET.col * 0.7, SET.spring - 0.012]], WL.weld, 0));
    out.push(...shape(`${id}.arch.base`, rect(x - SET.col, G, x + SET.col, G + 0.008), WL.walnut, 0));
  }
  return out;
}
/** a hanging lantern on its chain */
function lantern(id: string, x: number, top: number, l = 0.03): Stitch[] {
  const y = top - l;
  return [
    stem(`${id}.chain`, [[x, top], [x, y + 0.016]], WL.walnut, 0.0012),
    ...shape(`${id}.glass`, [[x - 0.008, y], [x + 0.008, y], [x + 0.011, y + 0.016], [x - 0.011, y + 0.016]], WL.weld, Math.PI / 2),
    knots(`${id}.flame`, [[x, y + 0.008]], WL.goldHot, 0.005),
  ];
}
/** a wall of books: `rows` shelves between y0 and y1 with bright spines */
function bookcase(id: string, x0: number, x1: number, y0: number, y1: number, rows = 3): Stitch[] {
  const out: Stitch[] = [];
  const cols = [WL.madder, WL.woad, WL.weld, WL.sage, WL.madderDeep, WL.woadPale, WL.buff];
  let k = 0;
  const hash = (n: number) => { const v = Math.sin(n * 91.3) * 43758.5453; return v - Math.floor(v); };
  const rowH = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const y = y0 + r * rowH;
    out.push(...shape(`${id}.board`, rect(x0 - 0.004, y - 0.004, x1 + 0.004, y), WL.oak, 0));
    let x = x0;
    while (x < x1 - 0.006) {
      const bw = 0.006 + hash(k) * 0.0065, bh = rowH * (0.62 + hash(k + 9) * 0.28);
      const c = cols[Math.floor(hash(k + 3) * cols.length)];
      out.push({ kind: 'satin', color: c, id: `${id}.spine`, poly: rect(x, y, x + bw, y + bh), angle: 0 });
      x += bw + 0.0015;
      k++;
    }
  }
  out.push(...shape(`${id}.board`, rect(x0 - 0.004, y1 - 0.004, x1 + 0.004, y1), WL.oak, 0));
  out.push(stem(`${id}.side`, [[x0 - 0.004, G], [x0 - 0.004, y1]], WL.oak, 0.003), stem(`${id}.side`, [[x1 + 0.004, G], [x1 + 0.004, y1]], WL.oak, 0.003));
  return out;
}
/** a little window with a tied curtain: linen sky, woad night or a day's weld */
function roomWindow(id: string, x: number, y: number, w = 0.06, h = 0.075, glass: string = WL.woadPale): Stitch[] {
  const out: Stitch[] = [...shape(`${id}.pane`, [...Array.from({ length: 9 }, (_, i) => [x + Math.cos(Math.PI * (1 - i / 8)) * (w / 2), y + h * 0.7 + Math.sin(Math.PI * (1 - i / 8)) * (w / 2)] as P2), [x + w / 2, y], [x - w / 2, y]], glass, 0)];
  out.push(stem(`${id}.bar`, [[x, y], [x, y + h * 0.7 + w / 2]], WL.walnut, 0.0014), stem(`${id}.bar`, [[x - w / 2, y + h * 0.45], [x + w / 2, y + h * 0.45]], WL.walnut, 0.0014));
  return out;
}

// ---------------------------------------------------------------- the vignettes
/** a caption split in two halves after the word `after` (no new words): [first, second] */
function halves(text: string, after: string): [string, string] {
  const words = text.split(' ');
  const k = words.findIndex((w) => w.replace(/[^A-Z]/gi, '').toUpperCase() === after) + 1 || Math.ceil(words.length / 2);
  return [words.slice(0, k).join(' '), words.slice(k).join(' ')];
}

function speak(): StitchPlan {
  const items: Stitch[] = [];
  // the street behind them: a town's houses in quiet wool
  items.push(...place(town({ w: 0.84, h: 0.17, seed: 44, id: 'life.speak.town', land: 0, walls: [WL.buff, '#D9CCAE', WL.linenDeep], roofs: [WL.sage, WL.woadPale, WL.ash] }), { at: [0.0, G] }).items);
  // in the caption's order: two talking (speak up), a letter posted (write), a ballot cast (vote)
  const a = fig(0.12, { role: 'citizen', id: 'life.speak.talkA', pose: 'talk', seed: 11 });
  const b = fig(0.27, { role: 'elder', id: 'life.speak.talkB', pose: 'talk', facing: -1, seed: 4 });
  const mom = fig(LETTER.momX, { role: 'mom', id: 'life.speak.letter', pose: { ...pose('stand'), armT: LETTER.arm, hand: 'grip' }, seed: 2 });
  const voter = fig(0.65, { role: 'dad', id: 'life.speak.voter', pose: { ...pose('stand'), lean: 0.12, armT: VOTE_ARM, hand: 'grip' }, seed: 5 });
  items.push(...a.plan.items, ...b.plan.items);
  items.push(...pillarBox('life.speak.pillar', 0.535), ...mom.plan.items);
  items.push(...voter.plan.items, ...ballotBox('life.speak.ballot', 0.725));
  if (PORTRAIT) {
    // 9:16: over the talkers, then over the letter and the ballot
    const [h1, h2] = halves(SHARED.panels.life.first, BRIDGE_COPY.speakSplitAfter);
    items.push(caption('life.speak.cap', h1, 0, 0), caption('life.speak.vote.cap', h2, 0, 0));
  } else items.push(caption('life.speak.cap', SHARED.panels.life.first, P7.v.speak.x0, P7.v.speak.x1));
  return { items };
}

function well(): StitchPlan {
  const items: Stitch[] = [];
  // out into the morning: a low green hill, flowers along it, the sun over it in gold
  const hill: P2[] = [[0.88, G], [1.42, G]];
  for (let k = 12; k >= 0; k--) hill.push([0.88 + (0.54 * k) / 12, G + 0.018 + 0.03 * Math.sin((k / 12) * Math.PI) + (k % 3 === 0 ? 0.002 : 0)]);
  items.push(...shape('life.well.hill', chaikin(hill, 1), WL.sage, 0.1));
  items.push(knots('life.well.flower', Array.from({ length: 16 }, (_, k) => [0.91 + k * 0.032, G + 0.01 + 0.012 * Math.sin(k * 1.9) + 0.012] as P2), WL.madder, 0.0042));
  items.push(knots('life.well.flower', Array.from({ length: 14 }, (_, k) => [0.925 + k * 0.035, G + 0.008 + 0.009 * Math.cos(k * 2.3) + 0.012] as P2), WL.weld, 0.0042));
  items.push(...place(tree({ h: 0.225, seed: 3, id: 'life.well.treeL' }), { at: [0.92, G] }).items);
  items.push(...place(tree({ h: 0.22, seed: 7, id: 'life.well.treeR' }), { at: [1.39, G] }).items);
  items.push(...fig(1.07, { role: 'mom', id: 'life.well.a', pose: 'walk', phase: 0.15, seed: 21, colors: { tunic: WL.madder } }).plan.items);
  items.push(...fig(1.19, { role: 'dad', id: 'life.well.b', pose: 'walk', phase: 0.65, seed: 22 }).plan.items);
  // the gold on a walnut band, as the film's other gold captions (on bare linen in the sun it hardly read)
  const c9w = CAP9['life.well.cap'];
  const bx0 = PORTRAIT ? c9w.x - c9w.w / 2 - 0.012 : 0.885, bx1 = PORTRAIT ? c9w.x + c9w.w / 2 + 0.012 : 1.415;
  const by0 = (PORTRAIT ? P7.cap.y - 0.012 : P7.cap.y) + 0.002, by1 = P7.cap.y + P7.cap.h + 0.002;
  items.push({ kind: 'laid', color: WL.walnut, id: 'life.well.band.fill', poly: [[bx0 - 0.018, by0], [bx1 + 0.018, by0], [bx1 + 0.004, (by0 + by1) / 2], [bx1 + 0.018, by1], [bx0 - 0.018, by1], [bx0 - 0.004, (by0 + by1) / 2]], angle: Math.PI / 2, couch: WL.walnut, spacing: 0.008, couched: WELL_BAND_COUCHED } as Stitch);
  items.push(caption('life.well.cap', SHARED.panels.life.live, P7.v.well.x0, P7.v.well.x1, 'gilt'));
  return { items };
}

function bathe(): StitchPlan {
  const items: Stitch[] = [];
  // a warm room: arch, a window, towels on a rail, steam off the water
  items.push(...arcade('life.bathe.room', 1.47, 1.99, { bays: 1, roof: WL.sage, band: WL.madder }));
  items.push(...roomWindow('life.bathe.window', 1.92, G + 0.1));
  items.push(stem('life.bathe.rail', [[1.495, G + 0.135], [1.565, G + 0.135]], WL.oak, 0.003));
  for (const [x, c] of [[1.51, WL.madder], [1.545, WL.woadPale]] as [number, string][]) {
    items.push(...shape('life.bathe.towel', rect(x - 0.012, G + 0.075, x + 0.012, G + 0.135), c, Math.PI / 2));
    items.push(stem('life.bathe.towel.stripe', [[x - 0.012, G + 0.088], [x + 0.012, G + 0.088]], WL.linen, 0.0018));
  }
  const dad = fig(1.53, { role: 'dad', id: 'life.bathe.dad', pose: { ...pose('kneel'), armT: [0.3, 0.05], farArmT: [0.25, 0.0] }, seed: 31 });
  items.push(...dad.plan.items);
  // the children in the tub: only what shows above its rim is stitched (sweep 7: they were cut at a water line 4 mm
  // over the rim, so they sat on the tub instead of in it; `TUB_WATER` lays the water on the rim)
  const water = G + TUB.h;
  items.push(...clipAbove(fig(1.68, { role: 'child', id: 'life.bathe.childA', pose: { ...pose('sit'), farArmT: [0.1, 0.2], armT: [0.16, 0.22], open: true }, seed: 32 }, G + 0.012).plan, water).items);
  items.push(...clipAbove(fig(1.8, { role: 'child', id: 'life.bathe.childB', pose: { ...pose('sit'), armT: [0.14, 0.26], open: true }, facing: -1, seed: 33, colors: { hair: WL.walnut } }, G + 0.012).plan, water).items);
  items.push(...tub('life.bathe.tub', 1.74));
  for (const [x, y] of [[1.64, G + 0.1], [1.86, G + 0.1], [1.74, G + 0.13]] as [number, number][]) {
    items.push(stem('life.bathe.steam', chaikin([[x, y], [x + 0.008, y + 0.016], [x - 0.006, y + 0.032], [x + 0.006, y + 0.048]], 2, false), WL.woadPale, 0.0016));
  }
  items.push(...jug('life.bathe.jug', [dad.anchors.hand[0] + 0.004, dad.anchors.hand[1] + 0.012]));
  items.push(caption('life.bathe.cap', SHARED.panels.life.vignettes[0], P7.v.bathe.x0, P7.v.bathe.x1));
  return { items };
}

function read(): StitchPlan {
  const items: Stitch[] = [];
  // a library: the arch and a wall of bright spines behind the bench
  items.push(...arcade('life.read.room', 2.03, 2.41, { bays: 1, roof: WL.madderDeep, band: WL.weld }));
  items.push(...bookcase('life.read.books', 2.07, 2.37, G + 0.04, G + 0.178, 3));
  items.push(...bench('life.read.bench', 2.06, 2.16));
  items.push(...fig(2.11, { role: 'elder', id: 'life.read.elder', pose: 'sit', hold: 'book', seed: 41 }).plan.items);
  items.push(...fig(2.33, { role: 'child', id: 'life.read.child', pose: 'read', hold: 'book', facing: -1, seed: 42 }).plan.items);
  items.push(caption('life.read.cap', SHARED.panels.life.vignettes[1], P7.v.read.x0, P7.v.read.x1));
  return { items };
}

function tennis(): StitchPlan {
  const items: Stitch[] = [];
  // out of doors: a hedge along the court's back, a young tree either end, the morning sun over it
  items.push(...place(tree({ h: 0.24, seed: 12, id: 'life.tennis.treeL' }), { at: [2.45, G] }).items);
  items.push(...place(tree({ h: 0.22, seed: 15, id: 'life.tennis.treeR' }), { at: [3.03, G] }).items);
  {
    const hedge: P2[] = [[2.48, G], [3.0, G]];
    for (let k = 14; k >= 0; k--) hedge.push([2.48 + (0.52 * k) / 14, G + 0.052 + (k % 2 ? 0.006 : 0)]);
    items.push(...shape('life.tennis.hedge', chaikin(hedge, 1), WL.sage, 1.2));
  }
  const a = fig(2.5, { role: 'citizen', id: 'life.tennis.a', pose: 'play', phase: 0.78, hold: 'racket', seed: 51, colors: { tunic: WL.linen } });
  const b = fig(2.98, { role: 'mom', id: 'life.tennis.b', pose: 'play', phase: 0.22, hold: 'racket', facing: -1, seed: 52, colors: { tunic: WL.linen, farSleeve: WL.buff } });
  items.push(...a.plan.items, ...b.plan.items, ...net('life.tennis.net', 2.74));
  // the rally: the ball's flight from one racket to the other, the ball at its end
  const from: P2 = a.anchors.holdTip ?? [2.56, G + 0.15];
  const to: P2 = b.anchors.holdTip ?? [2.92, G + 0.14];
  // the rally as a stitched flipbook: the ball at four steps of its flight over a dashed trail, the last at the racket
  const arc = arcPts(from, to, 0.055, 24);
  items.push(run('life.tennis.ball.flight', arc, WL.weld, 0.0012));
  [6, 12, 18].forEach((i, k) => items.push(knots(`life.tennis.ball.step${k}`, [arc[i]], WL.weld, 0.0055)));
  items.push(knots('life.tennis.ball.ball', [[to[0] - 0.012, to[1] + 0.006]], WL.weld, 0.008));
  items.push(caption('life.tennis.cap', SHARED.panels.life.vignettes[2], P7.v.tennis.x0, P7.v.tennis.x1));
  return { items };
}

function teach(): StitchPlan {
  const items: Stitch[] = [];
  // a schoolroom: arch, a globe on its stand on the shelf, a window
  items.push(...arcade('life.teach.room', 3.08, 3.48, { bays: 1, roof: WL.woad, band: WL.weld }));
  items.push(...roomWindow('life.teach.window', 3.28, G + 0.115, 0.05, 0.05));
  items.push(...shape('life.teach.shelf', rect(3.36, G + 0.14, 3.46, G + 0.145), WL.oak, 0));
  items.push(...shape('life.teach.globe', ellipse(3.41, G + 0.17, 0.021, 0.021, 20), WL.woadPale, 0.5));
  items.push(stem('life.teach.globe.line', ellipse(3.41, G + 0.17, 0.021, 0.008, 16).concat([[3.431, G + 0.17]]), WL.walnut, 0.0011), stem('life.teach.globe.line', ellipse(3.41, G + 0.17, 0.008, 0.021, 16).concat([[3.418, G + 0.17]]), WL.walnut, 0.0011), stem('life.teach.globe.stand', [[3.41, G + 0.145], [3.41, G + 0.149]], WL.walnut, 0.003));
  items.push(...board('life.teach.board', 3.12));
  items.push(...fig(3.22, { role: 'scholar', id: 'life.teach.teacher', pose: 'point', facing: -1, seed: 61 }).plan.items);
  items.push(...bench('life.teach.bench', 3.3, 3.5, 0.034));
  for (let k = 0; k < 3; k++) items.push(...fig(3.33 + k * 0.07, { role: 'child', id: `life.teach.child${k}`, pose: { ...pose('sit'), seat: 0.27, head: 0.12 }, facing: -1, seed: 62 + k }, G - 0.02).plan.items);
  items.push(caption('life.teach.cap', SHARED.panels.life.vignettes[3], P7.v.teach.x0, P7.v.teach.x1));
  return { items };
}

function sing(): StitchPlan {
  const items: Stitch[] = [];
  // a front room: two arches, lanterns; a fiddler at the end
  items.push(...arcade('life.sing.room', 3.53, 3.91, { bays: 2, roof: WL.ash, band: WL.madder }));
  items.push(...lantern('life.sing.lantern', 3.62, SET.spring + 0.016), ...lantern('life.sing.lantern', 3.82, SET.spring + 0.016));
  const roles = ['mom', 'citizen', 'child'] as const;
  roles.forEach((r, k) => items.push(...fig(3.58 + k * 0.12, { role: r, id: `life.sing.s${k}`, pose: 'sing', seed: 71 + k }).plan.items));
  // the notes out of each mouth, under the arches
  items.push(...notes('life.sing.notes', [3.61, G + 0.165]));
  items.push(...notes('life.sing.notes2', [3.73, G + 0.165]));
  items.push(caption('life.sing.cap', SHARED.panels.life.vignettes[4], P7.v.sing.x0, P7.v.sing.x1));
  return { items };
}

function pub(): StitchPlan {
  const items: Stitch[] = [];
  // the pub: three bays, a shelf of tankards over the table, lanterns, barrels by the wall
  items.push(...arcade('life.pub.room', 3.97, 4.91, { bays: 3, roof: WL.madderDeep, band: WL.weld, column: WL.oak }));
  items.push(...shape('life.pub.shelf', rect(4.0, G + 0.158, 4.27, G + 0.163), WL.oak, 0));
  for (let k = 0; k < 7; k++) {
    const x = 4.018 + k * 0.038;
    const c = k % 3 === 0 ? WL.woadPale : k % 3 === 1 ? WL.ash : WL.weld;
    items.push(...shape(`life.pub.tankard.${k}`, [[x - 0.008, G + 0.163], [x + 0.008, G + 0.163], [x + 0.009, G + 0.19], [x - 0.009, G + 0.19]], c, Math.PI / 2));
    items.push(stem(`life.pub.tankard.${k}.handle`, chaikin([[x + 0.009, G + 0.17], [x + 0.016, G + 0.172], [x + 0.016, G + 0.182], [x + 0.009, G + 0.184]], 1, false), WL.walnut, 0.0013));
  }
  for (let k = 0; k < 2; k++) {
    const x = 4.37 + k * 0.058;
    items.push(...shape(`life.pub.barrel.${k}`, chaikin([[x - 0.022, G], [x + 0.022, G], [x + 0.03, G + 0.03], [x + 0.022, G + 0.06], [x - 0.022, G + 0.06], [x - 0.03, G + 0.03]], 1), WL.oak, Math.PI / 2));
    items.push(stem(`life.pub.barrel.${k}.hoop`, [[x - 0.027, G + 0.015], [x + 0.027, G + 0.015]], WL.walnut, 0.002), stem(`life.pub.barrel.${k}.hoop`, [[x - 0.027, G + 0.045], [x + 0.027, G + 0.045]], WL.walnut, 0.002));
  }
  items.push(...lantern('life.pub.lantern', 4.13, SET.spring + 0.016), ...lantern('life.pub.lantern', 4.44, SET.spring + 0.016), ...lantern('life.pub.lantern', 4.75, SET.spring + 0.016));
  const tx = 3.99;
  const top = G + 0.084;
  // three friends seated behind the table: only what shows above it is stitched
  const seated = (x: number, o: Parameters<typeof figure>[0]) => clipAbove(fig(x, o).plan, top + 0.004).items;
  items.push(...seated(4.04, { role: 'citizen', id: 'life.pub.a', pose: { ...pose('sit'), ...pose('drink'), seat: 0.27, leg: [1.52, 1.5], farLeg: [1.45, 1.38] }, hold: 'pint', seed: 81 }));
  items.push(...seated(4.15, { role: 'dad', id: 'life.pub.b', pose: { ...pose('sit'), ...pose('talk'), seat: 0.27, leg: [1.52, 1.5], farLeg: [1.45, 1.38], head: 0.32, open: true }, seed: 82 }));
  items.push(...seated(4.27, { role: 'mom', id: 'life.pub.c', pose: { ...pose('sit'), ...pose('drink'), seat: 0.27, leg: [1.52, 1.5], farLeg: [1.45, 1.38] }, hold: 'pint', facing: -1, seed: 83, colors: { tunic: WL.woad } }));
  items.push(...place(longTable({ len: 0.3, id: 'life.pub.table' }), { at: [tx, G] }).items);
  items.push(...pint('life.pub.pint1', [4.1, top]), ...pint('life.pub.pint2', [4.21, top]));
  const thrower = fig(4.55, { role: 'citizen', id: 'life.pub.thrower', pose: 'throw', phase: 1, seed: 84 });
  items.push(...thrower.plan.items);
  items.push(...dartboard('life.pub.board', P7.board));
  const hand = thrower.anchors.hand;
  items.push(run('life.pub.flight', arcPts([hand[0] + 0.01, hand[1] + 0.006], [P7.board[0] - 0.04, P7.board[1] + 0.006], 0.03, 18), WL.ash, 0.0012));
  items.push(...dart('life.pub.dart', [P7.board[0] - 0.004, P7.board[1] + 0.003]));
  const pubCap = SHARED.panels.life.vignettes[5];
  if (PORTRAIT) {
    // 9:16: the caption in two halves, over the table and over the darts
    const [h1, h2] = halves(pubCap, BRIDGE_COPY.pubSplitAfter);
    items.push(caption('life.pub.cap', h1, 0, 0), caption('life.pub.game.cap', h2, 0, 0));
  } else items.push(caption('life.pub.cap', pubCap, P7.v.pub.x0, P7.v.pub.x1, 'stem', 0.023));
  return { items };
}

function finds(): StitchPlan {
  const items: Stitch[] = [];
  // an evening at home: three bays (the study, the kitchen, the parlour), windows, pots on a rail, a rug
  items.push(...arcade('life.finds.room', 4.97, 5.855, { bays: 3, roof: WL.woad, band: WL.madder, column: WL.buff }));
  items.push(...roomWindow('life.finds.window', 5.11, G + 0.105, 0.05, 0.06));
  items.push(...roomWindow('life.finds.window', 5.69, G + 0.11, 0.05, 0.06));
  items.push(stem('life.finds.potrail', [[5.44, G + 0.158], [5.52, G + 0.158]], WL.walnut, 0.0026));
  for (const [x, c, r] of [[5.46, WL.madderDeep, 0.012], [5.5, WL.ash, 0.01]] as [number, string, number][]) {
    items.push(stem('life.finds.pot.hook', [[x, G + 0.158], [x, G + 0.146]], WL.walnut, 0.0012));
    items.push(...shape('life.finds.pot', chaikin([[x - r, G + 0.146], [x + r, G + 0.146], [x + r * 0.8, G + 0.118], [x - r * 0.8, G + 0.118]], 1), c, 0));
  }
  items.push(...shape('life.finds.rug', chaikin([[5.58, G], [5.84, G], [5.84, G + 0.006], [5.58, G + 0.006]], 0), WL.madder, 0));
  // a child doing homework at a little table
  // on a little chair (sweep 7: she sat on air), stitched before her so her fills lie over it
  const kid = fig(5.01, { role: 'child', id: 'life.finds.homework', pose: 'sign', hold: 'pen', seed: 91 });
  items.push(...place(stool({ seat: kid.anchors.hip[1] - G, id: 'life.finds.homework.chair', facing: 1, back: HOMEWORK_CHAIR_BACK }), { at: [kid.anchors.hip[0], G] }).items);
  items.push(...kid.plan.items);
  items.push(...shape('life.finds.desk.top', rect(5.04, G + 0.052, 5.13, G + 0.06), WL.oak, 0), stem('life.finds.desk.leg', [[5.05, G], [5.05, G + 0.052]], WL.oak), stem('life.finds.desk.leg', [[5.12, G], [5.12, G + 0.052]], WL.oak));
  items.push(...shape('life.finds.desk.book', rect(5.075, G + 0.06, 5.115, G + 0.066), WL.madder, 0));
  // two people dancing in a kitchen (a shelf of plates, a pot on the floor)
  if (KITCHEN_PLATES) items.push(...shelf('life.finds.kitchen', 5.2, 5.46, G + 0.21));
  else items.push(...shelf('life.finds.kitchen', 5.2, 5.46, G + 0.21).filter((it) => it.id === 'life.finds.kitchen.pot'));
  // the kitchen dance hand in hand (sweep 9, critic #13: his arm thrust at her waist and her hand at his forehead read
  // as a scuffle): both pairs of hands joined between them at the waist, each leaning back a little into the swing
  // (DANCE: where they stand, the lean, hand targets in figure units from the shoulder)
  items.push(...fig(DANCE.x[0], { role: 'dad', id: 'life.finds.danceA', pose: { ...pose('walk', 0.3), lean: DANCE.lean, armT: DANCE.his.near, farArmT: DANCE.his.far, hand: 'grip', farHand: 'grip', head: 0.06 }, seed: 92 }).plan.items);
  items.push(...fig(DANCE.x[1], { role: 'mom', id: 'life.finds.danceB', pose: { ...pose('walk', 0.8), lean: DANCE.lean, armT: DANCE.hers.near, farArmT: DANCE.hers.far, hand: 'grip', farHand: 'grip', head: 0.1 }, facing: -1, seed: 93, colors: { tunic: WL.madder } }).plan.items);
  // an old man in his chair, and his cat
  items.push(...chair('life.finds.chair', 5.64, 1));
  items.push(...fig(5.64, { role: 'elder', id: 'life.finds.old', pose: { ...pose('sit'), head: -0.1 }, seed: 94 }).plan.items);
  items.push(...cat('life.finds.cat', 5.8, -1));
  if (PORTRAIT) {
    // 9:16: over the homework and the dance, then over the old man and his cat
    const [h1, h2] = halves(SHARED.panels.life.found, BRIDGE_COPY.findsSplitAfter);
    items.push(caption('life.finds.cap', h1, 0, 0), caption('life.finds.human.cap', h2, 0, 0));
  } else items.push(caption('life.finds.cap', SHARED.panels.life.found, P7.v.finds.x0, P7.v.finds.x1));
  return { items };
}

/** IT in ink at the finds vignette's east end (FINDS_IT): the last panel's drawing (wl-frame-art itDrawing, cm),
 * scaled onto Panel 7 standing on the ground; never stitched */
function findsIt(): StitchPlan {
  const L = lastLayout();
  const d = itDrawing(L);
  const s = (FINDS_IT.x1 - FINDS_IT.x0) / (L.it.x1 - L.it.x0);
  const X = ([x, y]: [number, number]): P2 => [FINDS_IT.x0 + (x - L.it.x0) * s, G + (y - L.it.y0) * s];
  const k = (s / 0.01) * FINDS_IT.ink; // the last panel's widths are for 0.01 m per cm
  const items: Stitch[] = [];
  const add = (strokes: [number, number][][], id: string, w: number) =>
    strokes.filter((q) => q.length > 1).forEach((q, i) => items.push({ kind: 'ink', color: WL.ink, id: `life.it.${id}.${i}`, path: q.map(X), width: Math.max(0.0005, w * k) } as Stitch));
  add([d.body], 'body', 0.0013);
  add(d.folds, 'folds', 0.0009);
  add(d.arms, 'arms', 0.001);
  add(d.mask, 'mask', 0.0011);
  add(d.eyes, 'eyes', 0.0007);
  add(d.pupils.map(([x, y]) => [[x - 0.1 * L.k, y], [x + 0.1 * L.k, y]] as [number, number][]), 'pupils', 0.0028 * L.k);
  add(d.scroll, 'scroll', 0.0008);
  const cap = d.label.cap * s;
  const [lx, ly] = X([d.label.x, d.label.y]);
  items.push({ kind: 'text', text: SHARED.panels.last.it, box: { x: lx - cap * 1.2, y: ly - 0.001, w: cap * 2.4, h: cap * 1.15 }, style: 'ink', align: 'center', valign: 'bottom', maxCap: cap, color: WL.ink, width: Math.max(0.0007, 0.0018 * k), id: 'life.it.label' } as Stitch);
  return { items };
}

/** drop repeated points and degenerate items (a zero-length thread makes NaN normals in the kit) */
function sanitize(plan: StitchPlan): StitchPlan {
  const clean = (ps: P2[], min = 2) => {
    const out: P2[] = [];
    for (const p of ps) {
      if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
      const q = out[out.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 2e-5) out.push(p);
    }
    return out.length >= min ? out : null;
  };
  const items: Stitch[] = [];
  for (const it of plan.items) {
    if ('path' in it) {
      const path = clean(it.path);
      if (path) items.push({ ...it, path } as Stitch);
    } else if (it.kind === 'laid' || it.kind === 'satin') {
      const poly = clean(it.poly, 3);
      if (poly) items.push({ ...it, poly });
    } else items.push(it);
  }
  return { items };
}

/** the designer's ink drawing under each vignette (see panel7) */
export const INK_UNDER = true;

const PLANS: Record<'16' | '9', StitchPlan | null> = { '16': null, '9': null };
/**
 * Panel 7's whole plan (panel-local): the ink underdrawing first, then the borders, then the vignettes. `portrait`
 * lays the captions out for 9:16 (CAP9): each render is one aspect, so the cloth may differ between them.
 */
export function panel7(portrait = false): StitchPlan {
  const key = portrait ? '9' : '16';
  const cached = PLANS[key];
  if (cached) return cached;
  PORTRAIT = portrait;
  const vign = [speak(), well(), bathe(), read(), tennis(), teach(), sing(), pub(), finds()];
  const it = findsIt();
  // the designer's ink under the figures and props (not under the captions: their letters are drawn as they're
  // stitched)
  const ink = INK_UNDER ? asInk({ items: merge(...vign).items.filter((it) => it.kind !== 'text') }) : { items: [] };
  ink.items.forEach((it) => (it.id = `ink.${it.id ?? 'life'}`));
  const borders = merge(
    borderPlan({ band: 'lower', x0: 0, x1: P7.len, y0: 0, h: 0.08, specials: BORDER_PANEL.p7.lower }),
    borderPlan({ band: 'upper', x0: 0, x1: P7.len, y0: 0.42, h: 0.08, specials: BORDER_PANEL.p7.upper }),
  );
  borders.items.forEach((it) => (it.id = `life.border.${it.id ?? ''}`));
  const plan = sanitize(merge(ink, borders as StitchPlan, ...vign, it));
  PLANS[key] = plan;
  PORTRAIT = false;
  return plan;
}
