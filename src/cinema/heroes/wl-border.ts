import { WL } from '../songs/life/palette.ts';

/**
 * THE BORDERS (No. 19 "Where There's Life", builder D; SHARED hero). The upper and
 * lower borders that run the whole length of the hanging, as the Bayeux
 * Tapestry's do: a narrow band above and below the main field, divided by
 * slanting bars of laid-and-couched colour into compartments, each holding a
 * beast or a plant in the same wool, outlined in stem stitch. They carry the
 * film's small stories:
 *   - 'dogLion'  the living dog trotting past the dead lion (A's v1, under Panel 4:
 *                Ecclesiastes 9:4, a living dog is better than a dead lion);
 *   - 'dead'     the dead of the expected war, small grey figures lying still (B's v2,
 *                under Panel 2; sober, as the Bayeux border keeps its dead);
 *   - 'sheep'    a huddle of frightened sheep in dark wool (D's bridge, under Panel 7:
 *                "not huddled, frightened, in the dark");
 *   - the callbacks, small and warm, one emblem from each of a few earlier songs
 *     (a layperson needn't know them): 'ice' No. 01's ice cube melting, 'nest' No. 06's
 *     nest of stars, 'wire' No. 12's birds on a wire, 'reactor' No. 14's reactor (cold),
 *     'ladder' No. 17's ladder lying flat on the ground, 'chip' No. 18's chip inside
 *     its observer's ring (the ring in several nations' colours);
 *   - the GOLD DAWN THREAD: one couched gilt line along the lower border's bottom
 *     edge, the whole length of the hanging toward the frame (E lights it end to end
 *     in the final chorus: it's gilt, the sun does the lighting).
 *
 * The border is DATA: a stitch plan for any stretch, in metres on the cloth, for
 * A's needlework kit (wl-stitch) to stitch. Until the kit lands, drawPlan() is a
 * Canvas2D stand-in that paints a plan as laid-and-couched fills and stem-stitch
 * outlines (a preview, not the film's medium).
 *
 * Stable API (it only grows):
 *
 *   import { borderPlan, motifPlan, BORDER, BORDER_AT, drawPlan, type StitchPlan } from '../../../heroes/wl-border.ts';
 *
 *   const plan = borderPlan({
 *     band: 'lower' | 'upper',
 *     x0, x1,          // the stretch along the hanging, metres (x = 0 at the hanging's west end)
 *     y0,              // the band's bottom edge on the cloth, metres
 *     h,               // the band's height, metres (Bayeux ≈ 1/7 of the cloth's height)
 *     specials?,       // [{ motif: MotifId, x: centre (m), span?: m with no bars, flip?, phase? }]
 *                      //   default: none; pass BORDER_AT entries placed with A's panel map
 *     goldThread?,     // the gilt dawn line along the bottom edge (default: true on 'lower')
 *     edge?,           // the stem-stitch line between the band and the main field (default true)
 *     seed?,
 *   });
 *   → StitchPlan { items } in metres (x along the hanging, y up)
 *
 *   motifPlan(id, { x, y0, h, flip?, phase?, id? })   one motif on its own (e.g. B's dead, A's dog
 *                                               in its flipbook phases: phase 0..1 of the trot)
 *   BORDER = { pitch, barW, slant, ... }        the bars' geometry (× the band height)
 *   BORDER_AT = { fall: ['dogLion'], war: ['dead'], life: ['sheep'], callbacks: [...] }
 *                                               which special goes under which panel
 *   BORDER_PANEL[panelId] = { lower: Special[], upper: Special[] }   the specials with panel-local x (the hall
 *                                               adds the panel's x0); 'blank' = a clear span with no bars
 *   drawPlan(c, plan, view, o?)                  the Canvas2D stand-in (view: { x0, y1, ppm }:
 *                                               canvas x = (x - x0) * ppm, y = (y1 - y) * ppm)
 *
 * StitchPlan is wl-stitch's own type ({ items: Stitch[] }: 'laid' fills with an
 * angle, 'stem' / 'gilt' paths with a width, 'knot's), so a border goes straight to
 * the kit. Every item has a dotted id under 'border.<band>.<k>.<motif>' (specials:
 * 'border.<band>.<motif>'; the gilt line: 'border.dawnThread'), so StitchWork can
 * schedule or unpick a beast by prefix. Colours are display hex strings from WL.
 */

export type Pt = [number, number];
export type MotifId =
  | 'lion' | 'birds' | 'plant' | 'hound' | 'fish' | 'deer'
  | 'dogLion' | 'dog' | 'deadLion' | 'dead' | 'sheep'
  | 'ice' | 'nest' | 'wire' | 'reactor' | 'ladder' | 'chip'
  /** a clear stretch: no bars, no beasts (the panel's owner stitches its own there); give it a span */
  | 'blank';

/**
 * wl-stitch's plan type (A's, as published to the builders; mirrored here until
 * wl-stitch.ts exports it, then imported). Metres on the cloth, x east, y up.
 */
type StitchBase = { color: string; id?: string; seq?: number };
export type Stitch =
  | (StitchBase & { kind: 'stem' | 'split' | 'gilt' | 'running'; path: Pt[]; closed?: boolean; width?: number })
  | (StitchBase & { kind: 'laid' | 'satin'; poly: Pt[]; holes?: Pt[][]; angle?: number; couch?: string; width?: number })
  | (StitchBase & { kind: 'knot'; at: Pt[]; size?: number })
  | (StitchBase & { kind: 'cross'; cells: Pt[]; cell?: number })
  | (StitchBase & { kind: 'ink'; path: Pt[]; width?: number });
export interface StitchPlan { items: Stitch[] }

/** the draft's own element types (band units, before placement) */
interface PlanFill { kind: 'laid'; poly: Pt[]; dir: number; color: string; couch?: string }
interface PlanStroke { kind: 'stem' | 'split' | 'gilt'; pts: Pt[]; closed?: boolean; color: string; w?: number }
interface PlanKnots { kind: 'knot'; pts: Pt[]; color: string; r?: number }

export interface Special { motif: MotifId; x: number; span?: number; flip?: boolean; phase?: number }

/** the bars' geometry, in band heights */
export const BORDER = {
  /** bar to bar along the band */
  pitch: 1.72,
  /** a bar's width (horizontal) */
  barW: 0.15,
  /** a bar's slant: its top is this far right of its bottom */
  slant: 0.42,
  /** the bars stop short of the band's edges */
  inset: 0.05,
  /** outline thread width (m per band height) */
  line: 0.022,
  /** the bars' colours, in turn */
  barColors: [WL.madder, WL.sage, WL.weld, WL.woad, WL.buff],
};

/** which special motifs go under which panel (A's panel map places them) */
export const BORDER_AT = {
  /** Panel 4, 1972 (A's v1): the living dog and the dead lion, in the lower border */
  fall: ['dogLion'] as MotifId[],
  /** Panel 2, the war stitched in advance (B's v2): its dead, in the lower border */
  war: ['dead'] as MotifId[],
  /** Panel 7, live well (D's bridge): the frightened sheep, in the lower border */
  life: ['sheep'] as MotifId[],
  /** the callbacks, one per panel along the UPPER border, west to east */
  callbacks: ['ice', 'nest', 'wire', 'reactor', 'ladder', 'chip'] as MotifId[],
};

/**
 * THE SPECIALS, PER PANEL (panel-local x in metres from the panel's west edge, as each owner's panel plan):
 * the hall adds PANELS[id].x0 to place them on its run. Upper-border callbacks sit one per panel.
 *   p2: a clear span for B's own dead (war.dead.k, unpicked in ch1 for the living, hands raised)
 *   p4: A's dog and lion (under the fall)
 *   p7: D's sheep (under the end of the live-well panel)
 */
export const BORDER_PANEL: Record<string, { lower: Special[]; upper: Special[] }> = {
  c0: { lower: [], upper: [{ motif: 'ice', x: 1.0 }] },
  p1: { lower: [], upper: [{ motif: 'nest', x: 2.2 }] },
  p2: { lower: [{ motif: 'blank', x: 4.99, span: 2.86 }], upper: [{ motif: 'wire', x: 1.6 }] },
  p3: { lower: [], upper: [{ motif: 'reactor', x: 2.4 }] },
  p4: { lower: [{ motif: 'dogLion', x: 2.5 }], upper: [] },
  p5: { lower: [], upper: [] },
  p6: { lower: [], upper: [{ motif: 'ladder', x: 2.75 }] },
  p7: { lower: [{ motif: 'sheep', x: 5.15 }], upper: [{ motif: 'chip', x: 0.9 }] },
};

/** how wide a special runs with no bars (band heights) */
const SPAN: Partial<Record<MotifId, number>> = { dogLion: 3.4, dead: 3.6, sheep: 3.8, wire: 1.6 };

// ───────────────────────────────────────────────────────────── geometry helpers (band units: height 1)

/** Catmull-Rom through control points */
function cr(ctrl: Pt[], closed = true, n = 7): Pt[] {
  const out: Pt[] = [];
  const N = ctrl.length;
  const P = (i: number) => (closed ? ctrl[(i + N) % N] : ctrl[Math.max(0, Math.min(N - 1, i))]);
  const segs = closed ? N : N - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  if (!closed) out.push(ctrl[N - 1]);
  return out;
}

function ell(cx: number, cy: number, rx: number, ry: number, n = 22, rot = 0): Pt[] {
  const c = Math.cos(rot), s = Math.sin(rot);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c] as Pt;
  });
}

/** a tapered limb from a to b (widths w0 at a, w1 at b), rounded at b */
function limb(a: Pt, b: Pt, w0: number, w1: number): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  return [
    [a[0] + nx * w0 / 2, a[1] + ny * w0 / 2],
    [b[0] + nx * w1 / 2, b[1] + ny * w1 / 2],
    [b[0] + dx / L * w1 * 0.4, b[1] + dy / L * w1 * 0.4],
    [b[0] - nx * w1 / 2, b[1] - ny * w1 / 2],
    [a[0] - nx * w0 / 2, a[1] - ny * w0 / 2],
  ];
}

/** a pointed leaf from a (stem end) to b (tip), half-width w */
function leaf(a: Pt, b: Pt, w: number): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const m = (k: number, s: number): Pt => [a[0] + dx * k + nx * w * s, a[1] + dy * k + ny * w * s];
  return cr([a, m(0.3, 0.9), m(0.62, 0.75), b, m(0.62, -0.75), m(0.3, -0.9)], true, 5);
}

/** a scalloped fleece round (cx, cy) */
function fleece(cx: number, cy: number, rx: number, ry: number, bumps = 9, seed = 0): Pt[] {
  const n = bumps * 6;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const b = 1 + 0.13 * Math.abs(Math.sin((a * bumps) / 2 + seed));
    return [cx + Math.cos(a) * rx * b, cy + Math.sin(a) * ry * b] as Pt;
  });
}

function star(cx: number, cy: number, r: number, rot = 0): Pt[] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = rot + Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? r * 0.42 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });
}

/** a motif in band units before placement: fills get a walnut stem outline unless `bare` */
interface Draft {
  fills: (PlanFill & { bare?: boolean; line?: string })[];
  strokes: PlanStroke[];
  knots: PlanKnots[];
}
const draft = (): Draft => ({ fills: [], strokes: [], knots: [] });
const F = (d: Draft, poly: Pt[], color: string, dir = 0, o: { bare?: boolean; line?: string; couch?: string } = {}) =>
  d.fills.push({ kind: 'laid', poly, dir, color, ...o });
const S = (d: Draft, pts: Pt[], color: string = WL.walnut, w?: number, kind: PlanStroke['kind'] = 'stem', closed = false) =>
  d.strokes.push({ kind, pts, color, w, closed });
const K = (d: Draft, pts: Pt[], color: string = WL.walnut, r?: number) => d.knots.push({ kind: 'knot', pts, color, r });

function merge(a: Draft, b: Draft) {
  a.fills.push(...b.fills);
  a.strokes.push(...b.strokes);
  a.knots.push(...b.knots);
  return a;
}

function xform(d: Draft, f: (p: Pt) => Pt, flipDir = false): Draft {
  const mp = (ps: Pt[]) => ps.map(f);
  return {
    fills: d.fills.map((x) => ({ ...x, poly: mp(x.poly), dir: flipDir ? Math.PI - x.dir : x.dir })),
    strokes: d.strokes.map((x) => ({ ...x, pts: mp(x.pts) })),
    knots: d.knots.map((x) => ({ ...x, pts: mp(x.pts) })),
  };
}
const flipX = (d: Draft) => xform(d, ([x, y]) => [-x, y], true);
const move = (d: Draft, dx: number, dy = 0, s = 1) => xform(d, ([x, y]) => [x * s + dx, y * s + dy]);

// ───────────────────────────────────────────────────────────── the beasts (band units, facing right, ground y ≈ 0.08)

function lion(): Draft {
  const d = draft();
  // far legs first (the Bayeux gives the far limbs another colour)
  F(d, limb([0.15, 0.36], [0.17, 0.09], 0.075, 0.05), WL.madderDeep, Math.PI / 2);
  F(d, limb([-0.18, 0.35], [-0.16, 0.09], 0.08, 0.05), WL.madderDeep, Math.PI / 2);
  // the tail, curling over the back to a tuft
  S(d, cr([[-0.34, 0.45], [-0.46, 0.5], [-0.51, 0.63], [-0.45, 0.75], [-0.36, 0.77]], false), WL.walnut, 0.03);
  F(d, leaf([-0.37, 0.77], [-0.25, 0.84], 0.045), WL.madder, 0.6);
  // body
  F(d, cr([[-0.37, 0.41], [-0.29, 0.53], [-0.05, 0.56], [0.18, 0.58], [0.3, 0.51], [0.31, 0.38], [0.12, 0.33], [-0.12, 0.32], [-0.32, 0.33]]), WL.weld, 0.15);
  // near legs
  F(d, limb([0.24, 0.38], [0.28, 0.09], 0.085, 0.055), WL.weld, Math.PI / 2);
  F(d, limb([-0.28, 0.37], [-0.31, 0.09], 0.09, 0.055), WL.weld, Math.PI / 2);
  // paws
  for (const x of [0.29, 0.18, -0.32, -0.15]) F(d, ell(x + 0.02, 0.085, 0.045, 0.025, 12), WL.buff, 0);
  // mane, then the head
  F(d, cr([[0.21, 0.5], [0.25, 0.7], [0.35, 0.78], [0.47, 0.75], [0.53, 0.63], [0.48, 0.5], [0.34, 0.45]]), WL.madder, 1.2);
  for (let i = 0; i < 6; i++) S(d, [[0.3 + i * 0.03, 0.5 + (i % 2) * 0.03], [0.34 + i * 0.03, 0.72 - (i % 3) * 0.03]], WL.madderDeep, 0.012);
  F(d, cr([[0.36, 0.66], [0.42, 0.72], [0.5, 0.69], [0.57, 0.62], [0.55, 0.56], [0.46, 0.55], [0.38, 0.58]]), WL.weld, 0);
  K(d, [[0.48, 0.65]], WL.walnut);
  S(d, [[0.53, 0.58], [0.57, 0.58]], WL.madderDeep, 0.012);
  return d;
}

function deadLion(): Draft {
  const d = draft();
  // on its back, legs in the air (the Bayeux's dead horses tumble the same way)
  F(d, limb([0.16, 0.34], [0.17, 0.63], 0.075, 0.05), WL.madderDeep, Math.PI / 2);
  F(d, limb([-0.18, 0.34], [-0.18, 0.62], 0.08, 0.05), WL.madderDeep, Math.PI / 2);
  S(d, cr([[-0.35, 0.21], [-0.47, 0.14], [-0.58, 0.11], [-0.66, 0.12]], false), WL.walnut, 0.03);
  F(d, leaf([-0.66, 0.12], [-0.78, 0.1], 0.04), WL.madder, 0);
  F(d, cr([[-0.37, 0.25], [-0.29, 0.13], [-0.05, 0.1], [0.18, 0.09], [0.3, 0.16], [0.31, 0.29], [0.12, 0.35], [-0.12, 0.36], [-0.32, 0.34]]), WL.weld, 0.1);
  F(d, limb([0.24, 0.32], [0.28, 0.66], 0.085, 0.055), WL.weld, Math.PI / 2);
  F(d, limb([-0.27, 0.32], [-0.31, 0.63], 0.09, 0.055), WL.weld, Math.PI / 2);
  for (const [x, y] of [[0.29, 0.67], [0.17, 0.64], [-0.32, 0.64], [-0.18, 0.63]] as Pt[]) F(d, ell(x, y, 0.04, 0.025, 12), WL.buff, 0);
  F(d, cr([[0.26, 0.11], [0.28, 0.29], [0.4, 0.34], [0.52, 0.28], [0.56, 0.16], [0.49, 0.08], [0.35, 0.08]]), WL.madder, 1.2);
  F(d, cr([[0.4, 0.12], [0.44, 0.23], [0.53, 0.24], [0.61, 0.18], [0.6, 0.11], [0.49, 0.09]]), WL.weld, 0);
  // eyes closed
  S(d, [[0.47, 0.17], [0.52, 0.16]], WL.walnut, 0.014);
  return d;
}

function hound(phase = 0): Draft {
  // trotting: the diagonal pairs swing together (phase 0..1 is one stride)
  const d = draft();
  const a = Math.sin(phase * Math.PI * 2) * 0.42;
  const leg = (hip: Pt, ang: number, len: number, w: number, color: string) => {
    const knee: Pt = [hip[0] + Math.sin(ang) * len * 0.5, hip[1] - Math.cos(ang) * len * 0.5];
    const foot: Pt = [knee[0] + Math.sin(ang * 0.4) * len * 0.5, Math.max(0.08, knee[1] - Math.cos(ang * 0.4) * len * 0.5)];
    F(d, limb(hip, knee, w, w * 0.75), color, Math.PI / 2);
    F(d, limb(knee, foot, w * 0.75, w * 0.55), color, Math.PI / 2);
  };
  leg([0.15, 0.37], -a, 0.3, 0.06, WL.ash);
  leg([-0.2, 0.37], a, 0.3, 0.065, WL.ash);
  S(d, cr([[-0.29, 0.43], [-0.39, 0.52], [-0.42, 0.62], [-0.37, 0.67]], false), WL.walnut, 0.028);
  F(d, cr([[-0.31, 0.4], [-0.23, 0.48], [0.03, 0.47], [0.2, 0.49], [0.27, 0.43], [0.24, 0.35], [0.05, 0.33], [-0.2, 0.33], [-0.3, 0.35]]), WL.buff, 0.1);
  leg([0.22, 0.38], a, 0.3, 0.065, WL.buff);
  leg([-0.25, 0.38], -a, 0.3, 0.07, WL.buff);
  F(d, cr([[0.19, 0.45], [0.25, 0.57], [0.31, 0.63], [0.43, 0.6], [0.49, 0.555], [0.41, 0.52], [0.32, 0.5], [0.27, 0.42]]), WL.buff, 0.4);
  // ear and a red collar: somebody's dog
  F(d, cr([[0.3, 0.6], [0.27, 0.71], [0.35, 0.65]], true, 4), WL.walnut, 1.4);
  S(d, [[0.215, 0.5], [0.285, 0.47]], WL.madder, 0.03);
  K(d, [[0.37, 0.58]], WL.walnut);
  return d;
}

function birds(): Draft {
  const one = draft();
  F(one, [[-0.17, 0.3], [-0.34, 0.39], [-0.37, 0.32], [-0.32, 0.25], [-0.16, 0.25]], WL.woad, 0);
  S(one, [[0.0, 0.25], [0.02, 0.085]], WL.walnut, 0.02);
  S(one, [[0.06, 0.26], [0.08, 0.085]], WL.walnut, 0.02);
  F(one, cr([[-0.18, 0.3], [-0.05, 0.4], [0.1, 0.4], [0.16, 0.34], [0.1, 0.27], [-0.05, 0.24]]), WL.sage, 0.2);
  F(one, cr([[0.08, 0.38], [0.12, 0.52], [0.16, 0.62], [0.22, 0.66], [0.27, 0.63], [0.24, 0.58], [0.19, 0.55], [0.15, 0.45], [0.15, 0.36]]), WL.weld, 1.3);
  F(one, [[0.265, 0.645], [0.34, 0.625], [0.265, 0.605]], WL.madder, 0);
  F(one, cr([[-0.1, 0.38], [-0.15, 0.55], [-0.09, 0.73], [0.02, 0.79], [0.0, 0.62], [0.04, 0.42]]), WL.madder, 1.1);
  K(one, [[0.215, 0.62]], WL.walnut);
  return merge(move(one, -0.36), flipX(move(one, -0.36)));
}

function plant(): Draft {
  const d = draft();
  S(d, cr([[0, 0.08], [0.03, 0.3], [-0.03, 0.52], [0.0, 0.74]], false), WL.walnut, 0.03);
  F(d, leaf([0.01, 0.3], [-0.24, 0.5], 0.06), WL.sage, 2.4);
  F(d, leaf([-0.01, 0.46], [0.25, 0.64], 0.06), WL.sage, 0.7);
  F(d, leaf([0.0, 0.73], [0.03, 0.92], 0.06), WL.weld, 1.5);
  F(d, leaf([0.02, 0.2], [0.2, 0.3], 0.04), WL.weld, 0.5);
  K(d, [[-0.26, 0.52], [0.27, 0.66]], WL.madder);
  return d;
}

function fish(): Draft {
  const one = draft();
  F(one, [[-0.2, 0.42], [-0.32, 0.5], [-0.3, 0.34]], WL.woadPale, 0);
  F(one, cr([[-0.22, 0.42], [-0.05, 0.5], [0.14, 0.48], [0.22, 0.42], [0.14, 0.36], [-0.05, 0.34]]), WL.woad, 0);
  F(one, cr([[-0.02, 0.48], [0.04, 0.56], [0.1, 0.48]], true, 4), WL.woadPale, 1.2);
  K(one, [[0.15, 0.43]], WL.walnut);
  return merge(move(flipX(one), 0, 0.12), move(one, 0, -0.12));
}

function deer(): Draft {
  const d = draft();
  F(d, limb([0.15, 0.36], [0.16, 0.09], 0.05, 0.035), WL.madderDeep, Math.PI / 2);
  F(d, limb([-0.17, 0.36], [-0.18, 0.09], 0.055, 0.035), WL.madderDeep, Math.PI / 2);
  F(d, cr([[-0.28, 0.42], [-0.22, 0.5], [0.05, 0.5], [0.2, 0.52], [0.26, 0.46], [0.22, 0.37], [0.0, 0.35], [-0.22, 0.36]]), WL.madder, 0.1);
  F(d, limb([0.22, 0.38], [0.25, 0.09], 0.055, 0.035), WL.madder, Math.PI / 2);
  F(d, limb([-0.23, 0.38], [-0.25, 0.09], 0.06, 0.035), WL.madder, Math.PI / 2);
  F(d, cr([[0.19, 0.48], [0.25, 0.64], [0.33, 0.7], [0.4, 0.66], [0.36, 0.62], [0.29, 0.6], [0.26, 0.46]]), WL.madder, 1.2);
  S(d, cr([[0.31, 0.7], [0.29, 0.8], [0.24, 0.88]], false), WL.walnut, 0.02);
  S(d, cr([[0.29, 0.79], [0.35, 0.86], [0.37, 0.93]], false), WL.walnut, 0.02);
  F(d, [[-0.28, 0.45], [-0.34, 0.52], [-0.3, 0.43]], WL.buff, 0);
  K(d, [[0.33, 0.66]], WL.walnut);
  return d;
}

/** the dead of the expected war: small grey figures lying still (sober, never graphic) */
function dead(): Draft {
  const d = draft();
  const body = (x: number, flip: boolean, s: number) => {
    const b = draft();
    F(b, cr([[-0.28, 0.12], [-0.25, 0.19], [0.1, 0.2], [0.2, 0.18], [0.2, 0.1], [0.0, 0.09], [-0.25, 0.09]]), WL.ash, 0);
    F(b, ell(0.29, 0.15, 0.065, 0.055, 16), WL.ash, 0);
    F(b, limb([-0.2, 0.12], [-0.44, 0.13], 0.06, 0.05), WL.ash, 0);
    F(b, limb([0.05, 0.18], [0.16, 0.27], 0.045, 0.035), WL.ash, 0.8);
    const o = flip ? flipX(b) : b;
    return move(o, x, 0, s);
  };
  merge(d, body(-1.05, false, 1));
  merge(d, body(-0.15, true, 0.95));
  merge(d, body(0.9, false, 1.05));
  return d;
}

/** a frightened sheep, facing right, head down; the fleece in dark undyed wool */
function sheep(cx: number, cy: number, s: number, flip: boolean, wool: string, seed: number): Draft {
  const d = draft();
  for (const [x, y] of [[0.12, 0.0], [0.05, 0.0], [-0.1, 0.0], [-0.16, 0.0]] as Pt[]) F(d, limb([x, 0.2], [x + 0.01, 0.06], 0.035, 0.03), WL.walnut, Math.PI / 2, { bare: true });
  F(d, fleece(0, 0.27, 0.2, 0.13, 9, seed), wool, 0.3, { couch: WL.walnut });
  // the head, low and turned in; the eye's white shows (the fright)
  F(d, cr([[0.15, 0.27], [0.2, 0.3], [0.27, 0.27], [0.3, 0.2], [0.26, 0.16], [0.18, 0.19]]), WL.walnut, 1.0, { line: WL.walnut });
  F(d, leaf([0.19, 0.29], [0.14, 0.35], 0.025), WL.walnut, 1.3, { line: WL.walnut });
  K(d, [[0.235, 0.255]], WL.linen, 0.016);
  K(d, [[0.24, 0.252]], WL.walnut, 0.008);
  const o = flip ? flipX(d) : d;
  return move(o, cx, cy, s);
}

function sheepHuddle(): Draft {
  const d = draft();
  const W = [WL.ash, WL.walnut, '#5C534A', WL.ash, '#4A4038', WL.walnut, '#5C534A'];
  // back row (higher, drawn first), then the front row, pressed together, heads in
  const back: [number, number, boolean][] = [[-0.9, 0.12, false], [-0.38, 0.14, true], [0.12, 0.13, false], [0.62, 0.12, true]];
  const front: [number, number, boolean][] = [[-1.2, 0.0, false], [-0.65, 0.01, false], [-0.12, 0.0, true], [0.4, 0.01, false], [0.95, 0.0, true]];
  back.forEach(([x, y, f], i) => merge(d, sheep(x, y, 0.95, f, W[i % W.length], i * 1.7)));
  front.forEach(([x, y, f], i) => merge(d, sheep(x, y, 1.0, f, W[(i + 3) % W.length], i * 2.3 + 1)));
  return d;
}

// ───────────────────────────────────────────────────────────── the callbacks (small, warm, decorative)

function ice(): Draft {
  // No. 01: an ice cube, melting (its corners slumping, three drops, a puddle)
  const d = draft();
  F(d, cr([[-0.3, 0.12], [-0.1, 0.16], [0.18, 0.15], [0.32, 0.11], [0.12, 0.08], [-0.15, 0.08]]), WL.woadPale, 0, { line: WL.woad });
  F(d, [[-0.18, 0.18], [0.02, 0.13], [0.04, 0.45], [-0.17, 0.5]], WL.linenDeep, Math.PI / 2, { line: WL.woad });
  F(d, [[0.02, 0.13], [0.2, 0.19], [0.21, 0.5], [0.04, 0.45]], WL.woadPale, Math.PI / 2, { line: WL.woad });
  F(d, [[-0.17, 0.5], [0.04, 0.45], [0.21, 0.5], [0.0, 0.56]], '#E8E4D8', 0.3, { line: WL.woad });
  for (const [x, y] of [[0.27, 0.36], [0.29, 0.25], [-0.24, 0.3]] as Pt[]) F(d, cr([[x, y + 0.05], [x + 0.025, y], [x, y - 0.02], [x - 0.025, y]], true, 4), WL.woadPale, 1.5, { line: WL.woad });
  return d;
}

function nest(): Draft {
  // No. 06: a nest of stars (a woven twig bowl holding gilt stars)
  const d = draft();
  F(d, cr([[-0.34, 0.36], [-0.28, 0.18], [-0.1, 0.1], [0.1, 0.1], [0.28, 0.18], [0.34, 0.36], [0.0, 0.3]]), WL.buff, 0, { line: WL.walnut });
  for (let i = 0; i < 7; i++) S(d, cr([[-0.32 + i * 0.02, 0.33 - i * 0.03], [0.0, 0.17 + (i % 3) * 0.03], [0.32 - i * 0.02, 0.33 - i * 0.03]], false), i % 2 ? WL.walnut : '#6B4E36', 0.014);
  for (const [x, y, r] of [[-0.14, 0.45, 0.07], [0.06, 0.52, 0.085], [0.2, 0.42, 0.06]] as [number, number, number][]) S(d, star(x, y, r, x), WL.gold, 0.016, 'gilt', true);
  return d;
}

function wire(): Draft {
  // No. 12: birds on a wire (two posts, a sagging wire, three small birds)
  const d = draft();
  S(d, [[-0.62, 0.08], [-0.6, 0.8]], WL.walnut, 0.035);
  S(d, [[0.62, 0.08], [0.6, 0.8]], WL.walnut, 0.035);
  const w = (x: number) => 0.7 - 0.12 * (1 - (x / 0.6) ** 2);
  S(d, Array.from({ length: 13 }, (_, i) => { const x = -0.6 + i * 0.1; return [x, w(x)] as Pt; }), WL.walnut, 0.014);
  const bird = (x: number, flip: boolean, c: string) => {
    const b = draft();
    F(b, cr([[-0.06, 0.03], [-0.02, 0.09], [0.05, 0.09], [0.08, 0.05], [0.04, 0.0], [-0.04, 0.0]]), c, 0.2);
    F(b, ell(0.06, 0.11, 0.035, 0.032, 12), c, 0);
    F(b, [[-0.05, 0.03], [-0.12, 0.0], [-0.06, 0.0]], c, 0);
    F(b, [[0.09, 0.115], [0.125, 0.105], [0.09, 0.098]], WL.weld, 0, { bare: true });
    return move(flip ? flipX(b) : b, x, w(x) + 0.006, 1.25);
  };
  merge(d, bird(-0.25, false, WL.woad));
  merge(d, bird(0.05, false, WL.madder));
  merge(d, bird(0.32, true, WL.sage));
  return d;
}

function reactor(): Draft {
  // No. 14: the reactor, cold (a cooling tower with no plume)
  const d = draft();
  F(d, cr([[-0.26, 0.08], [-0.2, 0.35], [-0.16, 0.56], [-0.19, 0.74], [0.19, 0.74], [0.16, 0.56], [0.2, 0.35], [0.26, 0.08]], true, 5), WL.ash, Math.PI / 2, { line: WL.walnut });
  F(d, ell(0, 0.74, 0.19, 0.035, 18), '#6E6A65', 0, { line: WL.walnut });
  for (const y of [0.2, 0.4, 0.6]) S(d, [[-0.23 + y * 0.12, y], [0.23 - y * 0.12, y]], '#6E6A65', 0.012);
  F(d, [[-0.42, 0.08], [-0.3, 0.08], [-0.3, 0.3], [-0.42, 0.3]], WL.buff, 0, { line: WL.walnut });
  return d;
}

function ladder(): Draft {
  // No. 17: the ladder, lying flat on the ground (nobody climbing)
  const d = draft();
  for (let i = 0; i < 9; i++) S(d, [[-0.68 + i * 0.03, 0.08], [-0.66 + i * 0.03 + (i % 2) * 0.02, 0.15]], WL.sage, 0.016);
  for (let i = 0; i < 9; i++) S(d, [[0.42 + i * 0.03, 0.08], [0.44 + i * 0.03 + (i % 2) * 0.02, 0.14]], WL.sage, 0.016);
  F(d, [[-0.6, 0.1], [0.6, 0.1], [0.6, 0.14], [-0.6, 0.14]], '#9C7A52', 0, { line: WL.walnut });
  F(d, [[-0.56, 0.24], [0.64, 0.24], [0.64, 0.28], [-0.56, 0.28]], '#9C7A52', 0, { line: WL.walnut });
  for (let i = 0; i < 8; i++) {
    const x = -0.52 + i * 0.155;
    S(d, [[x, 0.14], [x + 0.03, 0.24]], WL.oak, 0.03);
  }
  return d;
}

function chip(): Draft {
  // No. 18: a chip inside its observer's ring (the ring in several nations' colours, never two)
  const d = draft();
  F(d, [[-0.13, 0.31], [0.13, 0.31], [0.13, 0.57], [-0.13, 0.57]], WL.walnut, 0, { line: WL.walnut });
  F(d, [[-0.08, 0.36], [0.08, 0.36], [0.08, 0.52], [-0.08, 0.52]], WL.ash, 0, { line: WL.walnut });
  for (let i = 0; i < 4; i++) {
    const o = -0.09 + i * 0.06;
    S(d, [[o, 0.57], [o, 0.62]], WL.walnut, 0.012);
    S(d, [[o, 0.31], [o, 0.26]], WL.walnut, 0.012);
    S(d, [[-0.13, 0.35 + i * 0.06], [-0.18, 0.35 + i * 0.06]], WL.walnut, 0.012);
    S(d, [[0.13, 0.35 + i * 0.06], [0.18, 0.35 + i * 0.06]], WL.walnut, 0.012);
  }
  const cols = [WL.madder, WL.weld, WL.sage, WL.woad, WL.buff];
  const R = 0.36;
  cols.forEach((c, k) => {
    const a0 = (k / cols.length) * Math.PI * 2 + 0.08;
    const a1 = ((k + 1) / cols.length) * Math.PI * 2 - 0.08;
    const pts: Pt[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = a0 + (a1 - a0) * (i / 10);
      pts.push([Math.cos(a) * R, 0.44 + Math.sin(a) * R]);
    }
    S(d, pts, c, 0.05);
  });
  return d;
}

/** a motif in band units (origin: compartment centre on the band's floor) */
function motifDraft(id: MotifId, phase = 0): Draft {
  switch (id) {
    case 'lion': return lion();
    case 'deadLion': return deadLion();
    case 'hound':
    case 'dog': return hound(phase);
    case 'dogLion': return merge(move(hound(phase), -0.9), move(deadLion(), 0.85));
    case 'birds': return birds();
    case 'plant': return plant();
    case 'fish': return fish();
    case 'deer': return deer();
    case 'dead': return dead();
    case 'sheep': return sheepHuddle();
    case 'ice': return ice();
    case 'nest': return nest();
    case 'wire': return wire();
    case 'reactor': return reactor();
    case 'ladder': return ladder();
    case 'chip': return chip();
    case 'blank': return draft();
  }
}

/** band units → metres: centre x (m), band bottom y0 (m), band height h (m); ids under `id` (e.g. 'border.lower.12.lion') */
function place(d: Draft, x: number, y0: number, h: number, id: string): StitchPlan {
  const p = xform(d, ([u, v]) => [x + u * h, y0 + v * h]);
  const lw = BORDER.line * h;
  const items: Stitch[] = [];
  p.fills.forEach((f, i) => {
    items.push({ kind: 'laid', poly: f.poly, angle: f.dir, color: f.color, couch: f.couch, id: `${id}.fill${i}` });
    if (!f.bare) items.push({ kind: 'stem', path: f.poly, closed: true, color: f.line ?? WL.walnut, width: lw * 0.8, id: `${id}.line${i}` });
  });
  p.strokes.forEach((st, i) => items.push({ kind: st.kind, path: st.pts, closed: st.closed, color: st.color, width: (st.w ?? BORDER.line) * h, id: `${id}.stroke${i}` }));
  p.knots.forEach((k, i) => items.push({ kind: 'knot', at: k.pts, color: k.color, size: (k.r ?? 0.018) * h * 2, id: `${id}.knot${i}` }));
  return { items };
}

/** one motif on its own, in metres: x = its centre, y0 = the band's floor, h = the band's height */
export function motifPlan(id: MotifId, o: { x: number; y0: number; h: number; flip?: boolean; phase?: number; id?: string }): StitchPlan {
  let d = motifDraft(id, o.phase ?? 0);
  if (o.flip) d = flipX(d);
  return place(d, o.x, o.y0, o.h, o.id ?? `border.${id}`);
}

const GENERIC: MotifId[] = ['lion', 'birds', 'plant', 'deer', 'hound', 'fish', 'plant', 'lion', 'birds'];

const ihash = (n: number) => {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

export interface BorderOpts {
  band: 'lower' | 'upper';
  x0: number;
  x1: number;
  y0: number;
  h: number;
  specials?: Special[];
  goldThread?: boolean;
  edge?: boolean;
  seed?: number;
}

/** the border's stitch plan for the stretch [x0, x1] of one band (tiles seamlessly: bars are anchored at x = 0) */
export function borderPlan(o: BorderOpts): StitchPlan {
  const { h, y0 } = o;
  const items: Stitch[] = [];
  const add = (p: StitchPlan) => items.push(...p.items);
  const pre = `border.${o.band}`;
  const seed = (o.seed ?? 0) + (o.band === 'upper' ? 1000 : 0);
  const pitch = BORDER.pitch * h;
  // a small special takes one compartment (its x snaps to the nearest compartment's centre); a wide one runs
  // over several with no bars
  const snap = (x: number) => (Math.round((x - (BORDER.slant * h) / 2) / pitch - 0.5) + 0.5) * pitch + (BORDER.slant * h) / 2;
  const specials = (o.specials ?? []).map((s) => {
    const span = s.span ?? (SPAN[s.motif] ?? 1.2) * h;
    return { ...s, span, x: span <= 1.3 * h ? snap(s.x) : s.x };
  });
  const freeAt = (x: number) => !specials.some((s) => s.span! > 1.3 * h && Math.abs(x - s.x) < s.span! / 2);
  const k0 = Math.floor(o.x0 / pitch) - 1;
  const k1 = Math.ceil(o.x1 / pitch) + 1;
  const yb = y0 + BORDER.inset * h;
  const yt = y0 + (1 - BORDER.inset) * h;
  // the bars
  for (let k = k0; k <= k1; k++) {
    const xb = k * pitch;
    if (!freeAt(xb + (BORDER.slant * h) / 2)) continue;
    const bw = BORDER.barW * h;
    const sl = BORDER.slant * h;
    const poly: Pt[] = [[xb - bw / 2, yb], [xb + bw / 2, yb], [xb + bw / 2 + sl, yt], [xb - bw / 2 + sl, yt]];
    if (poly.every((p) => p[0] < o.x0 - pitch * 0.2) || poly.every((p) => p[0] > o.x1 + pitch * 0.2)) continue;
    const col = BORDER.barColors[((k % 5) + 5 + (o.band === 'upper' ? 2 : 0)) % 5];
    const dir = Math.atan2(yt - yb, sl);
    items.push({ kind: 'laid', poly, angle: dir, color: col, id: `${pre}.${k}.bar` });
    items.push({ kind: 'stem', path: poly, closed: true, color: WL.walnut, width: BORDER.line * h * 0.8, id: `${pre}.${k}.barline` });
  }
  // the compartments' beasts (specials override; generic ones keep clear of a special's span)
  for (let k = k0; k < k1; k++) {
    const xc = (k + 0.5) * pitch + (BORDER.slant * h) / 2;
    if (xc < o.x0 - pitch || xc > o.x1 + pitch) continue;
    const near = specials.find((s) => Math.abs(xc - s.x) < (s.span! > 1.3 * h ? s.span! / 2 + pitch / 2 - 0.05 * h : pitch / 2));
    if (near) continue;
    const r = ihash(k * 31 + seed);
    const id = GENERIC[Math.floor(r * GENERIC.length)];
    add(motifPlan(id, { x: xc, y0, h, flip: ihash(k * 17 + seed + 5) < 0.5, id: `${pre}.${k}.${id}` }));
  }
  for (const s of specials) if (s.x > o.x0 - s.span! && s.x < o.x1 + s.span!) add(motifPlan(s.motif, { x: s.x, y0, h, flip: s.flip, phase: s.phase, id: `${pre}.${s.motif}` }));
  // the line between the band and the main field
  if (o.edge !== false) {
    const ye = o.band === 'lower' ? y0 + h : y0;
    items.push({ kind: 'stem', path: [[o.x0, ye], [o.x1, ye]], color: WL.walnut, width: BORDER.line * h * 1.1, id: `${pre}.edge` });
  }
  // the gold dawn thread along the lower border's bottom edge
  if (o.goldThread ?? o.band === 'lower') {
    items.push({ kind: 'gilt', path: [[o.x0, y0 + 0.022 * h], [o.x1, y0 + 0.022 * h]], color: WL.gold, width: 0.014 * h, id: 'border.dawnThread' });
  }
  return { items };
}

// ───────────────────────────────────────────────────────────── the Canvas2D stand-in (until wl-stitch lands)

const shade = (hex: string, k: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/**
 * Paint a plan onto a canvas: laid threads across each fill along its direction,
 * couching threads across them, stem-stitch outlines, French knots, couched gilt.
 * A STAND-IN for wl-stitch (a preview of the design, not the medium).
 * view: canvas x = (x - x0) * ppm, y = (y1 - y) * ppm.
 */
export function drawPlan(c: CanvasRenderingContext2D, plan: StitchPlan, view: { x0: number; y1: number; ppm: number }, o: { thread?: number; fade?: (hex: string) => string } = {}) {
  const X = (p: Pt) => (p[0] - view.x0) * view.ppm;
  const Y = (p: Pt) => (view.y1 - p[1]) * view.ppm;
  const th = Math.max(1, (o.thread ?? 0.0011) * view.ppm);
  const col = o.fade ?? ((h: string) => h);
  c.save();
  c.lineCap = 'round';
  let n = 0;
  for (const f of plan.items) {
    if (f.kind !== 'laid' && f.kind !== 'satin') continue;
    const path = new Path2D();
    f.poly.forEach((p, i) => (i ? path.lineTo(X(p), Y(p)) : path.moveTo(X(p), Y(p))));
    path.closePath();
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const p of f.poly) {
      minx = Math.min(minx, X(p)); maxx = Math.max(maxx, X(p));
      miny = Math.min(miny, Y(p)); maxy = Math.max(maxy, Y(p));
    }
    c.save();
    // relief: the fill's shadow down-right
    c.translate(th * 0.8, th * 1.1);
    c.fillStyle = 'rgba(40,28,18,0.35)';
    c.fill(path);
    c.restore();
    c.save();
    c.clip(path);
    const base = col(f.color);
    c.fillStyle = shade(base, -0.25);
    c.fillRect(minx, miny, maxx - minx, maxy - miny);
    const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, R = Math.hypot(maxx - minx, maxy - miny) / 2 + 2;
    const ux = Math.cos(f.angle ?? 0), uy = -Math.sin(f.angle ?? 0);
    const vx = -uy, vy = ux;
    // laid threads
    for (let s = -R; s <= R; s += th * 1.15) {
      const j = ihash(n++);
      c.strokeStyle = shade(base, (j - 0.5) * 0.16);
      c.lineWidth = th * 1.05;
      c.beginPath();
      c.moveTo(cx + vx * s - ux * R, cy + vy * s - uy * R);
      c.lineTo(cx + vx * s + ux * R, cy + vy * s + uy * R);
      c.stroke();
      c.strokeStyle = shade(base, 0.22);
      c.globalAlpha = 0.5;
      c.lineWidth = th * 0.3;
      c.beginPath();
      c.moveTo(cx + vx * (s - th * 0.25) - ux * R, cy + vy * (s - th * 0.25) - uy * R);
      c.lineTo(cx + vx * (s - th * 0.25) + ux * R, cy + vy * (s - th * 0.25) + uy * R);
      c.stroke();
      c.globalAlpha = 1;
    }
    // couching threads across them, tacked down
    const cc = col(f.couch ?? f.color);
    for (let s = -R; s <= R; s += th * 6) {
      c.strokeStyle = shade(cc, -0.35);
      c.lineWidth = th * 1.0;
      c.beginPath();
      c.moveTo(cx + ux * s - vx * R, cy + uy * s - vy * R);
      c.lineTo(cx + ux * s + vx * R, cy + uy * s + vy * R);
      c.stroke();
      c.strokeStyle = shade(cc, 0.1);
      c.lineWidth = th * 0.6;
      c.stroke();
    }
    c.restore();
  }
  for (const s of plan.items) {
    if (s.kind !== 'stem' && s.kind !== 'split' && s.kind !== 'gilt' && s.kind !== 'running') continue;
    if (s.path.length < 2) continue;
    const w = Math.max(1, (s.width ?? 0.0022) * view.ppm);
    const pts = s.closed ? [...s.path, s.path[0]] : s.path;
    const base = col(s.color);
    if (s.kind === 'gilt') {
      for (const off of [-0.28, 0.28]) {
        c.strokeStyle = '#7A5A1E';
        c.lineWidth = w * 0.55;
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(X(p), Y(p) + off * w + w * 0.1) : c.moveTo(X(p), Y(p) + off * w + w * 0.1)));
        c.stroke();
        c.strokeStyle = base;
        c.lineWidth = w * 0.42;
        c.beginPath();
        pts.forEach((p, i) => (i ? c.lineTo(X(p), Y(p) + off * w) : c.moveTo(X(p), Y(p) + off * w)));
        c.stroke();
      }
      continue;
    }
    // stem stitch: short slanted overlapping stitches along the path
    c.strokeStyle = 'rgba(30,20,12,0.4)';
    c.lineWidth = w * 1.1;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(X(p) + w * 0.4, Y(p) + w * 0.5) : c.moveTo(X(p) + w * 0.4, Y(p) + w * 0.5)));
    c.stroke();
    let acc = 0;
    const step = w * 1.3;
    for (let i = 1; i < pts.length; i++) {
      const ax = X(pts[i - 1]), ay = Y(pts[i - 1]), bx = X(pts[i]), by = Y(pts[i]);
      const L = Math.hypot(bx - ax, by - ay);
      if (L < 1e-6) continue;
      const tx = (bx - ax) / L, ty = (by - ay) / L;
      for (let d = acc; d < L; d += step) {
        const px = ax + tx * d, py = ay + ty * d;
        const sx = tx * w * 1.4 + ty * w * 0.45, sy = ty * w * 1.4 - tx * w * 0.45;
        c.strokeStyle = shade(base, -0.2);
        c.lineWidth = w * 0.7;
        c.beginPath();
        c.moveTo(px - sx * 0.5, py - sy * 0.5);
        c.lineTo(px + sx * 0.5, py + sy * 0.5);
        c.stroke();
        c.strokeStyle = shade(base, 0.18);
        c.lineWidth = w * 0.3;
        c.beginPath();
        c.moveTo(px - sx * 0.3, py - sy * 0.3 - w * 0.12);
        c.lineTo(px + sx * 0.2, py + sy * 0.2 - w * 0.12);
        c.stroke();
        acc = d + step - L;
      }
      if (acc < 0) acc = 0;
    }
  }
  for (const k of plan.items) {
    if (k.kind !== 'knot') continue;
    const r = Math.max(1, ((k.size ?? 0.003) / 2) * view.ppm);
    for (const p of k.at) {
      c.fillStyle = 'rgba(30,20,12,0.45)';
      c.beginPath();
      c.arc(X(p) + r * 0.35, Y(p) + r * 0.45, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = col(k.color);
      c.beginPath();
      c.arc(X(p), Y(p), r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,250,235,0.35)';
      c.beginPath();
      c.arc(X(p) - r * 0.3, Y(p) - r * 0.3, r * 0.4, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
}
