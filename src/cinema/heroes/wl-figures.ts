import { WL } from '../songs/life/palette.ts';
import { strokeText } from './sh-trails.ts';

/**
 * THE STITCHED PEOPLE (and their props): No. 19 "Where There's Life" (builder B
 * owns it; every builder's panels are peopled with it). Figures in the manner
 * of the Bayeux Tapestry: in profile, big-headed, the face and hands left as
 * bare linen inside a stem-stitched outline, a dot of an eye, tunics and hose
 * filled in laid-and-couched wool, and the far limbs in a different colour from
 * the near ones, as the Bayeux does. Modern people (a flight attendant, men in
 * hats at a treaty table, a teletype operator, soldiers and police officers,
 * moms and dads) drawn in an eleventh-century idiom: that's the joke and the
 * medium.
 *
 * Everything here is DATA: a StitchPlan (vector outlines, fills with a lay
 * direction, knots, text in a box) that A's needlework kit (heroes/wl-stitch.ts)
 * turns into wool on linen. No THREE, no time: the caller schedules and unpicks
 * by id prefix with the kit (StitchWork.schedule / unpick).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { figure, pose, banderole, flipbook, place, merge, airliner, fuselage, cloud, waves,
 *            planToSVG, drawPlan2D, planBounds, type StitchPlan } from '../../../heroes/wl-figures.ts';
 *
 *   COORDINATES: P2 = [x, y] in metres of cloth, x right (east), y up. A figure's origin is between its
 *   feet on the ground line, facing +x (east); place() moves, scales, flips or turns any plan. On the
 *   hanging (A's panel-local convention) x runs from the panel's west edge and y from the bottom hem:
 *   lower border 0..0.08, main register 0.08..0.42, upper border 0.42..0.50. A standing adult is 0.20 m.
 *
 *   PLANS (A's schema, re-exported from wl-stitch.ts): { items: Stitch[] }, drawn in array order (later on top);
 *   each item { kind, color, id?, seq? } with kind
 *     'stem' | 'split' | 'gilt' | 'running'  path: P2[], closed?, width?     (outlines, lettering, couched gold)
 *     'laid' | 'satin'                       poly: P2[], holes?, angle?, couch?  (fills; angle = lay direction, rad)
 *     'knot'                                 at: P2[], size?                     (French knots: eyes, fallout)
 *     'cross'                                cells: P2[], cell?                  (cross stitch)
 *     'ink'                                  path: P2[], width?                  (the designer's underdrawing)
 *     'text'                                 text, box {x,y,w,h}, style 'stem'|'gilt'|'cross'|'ink', align?, valign?, maxCap?, minCap?
 *   Ids are dotted: every item a builder here makes is `${id}.${part}` (e.g. 'war.neg.3.armNear.fill'), so
 *   the kit can stitch or unpick a whole figure ('war.neg.3'), or one limb, by prefix.
 *
 *   1. A FIGURE
 *     const f = figure({ role: 'attendant', pose: 'limp', phase: 0.25, id: 'fall.walk.0',
 *                        height?: 0.20, facing?: 1 | -1, seed?: 0, detail?: 'full' | 'simple',
 *                        hold?: 'stick' | 'pen' | 'book' | 'pint' | 'racket' | 'dart' | 'pole' | 'paper' | 'clipboard',
 *                        colors?: Partial<RoleStyle>, outlineOnly?: false, ink?: false });
 *       -> StitchPlan & { anchors: { mouth, eye, head, top, hand, farHand, feet, hip }, bounds }
 *     Roles (ROLES): attendant (1972 uniform and cap), sailor (a ship's watcher, 1952), officer (naval: C's
 *       B-59), negotiator, signer, inspector, operator (teletype), citizen (seeded variety), mom, dad, child,
 *       elder, soldier, police, scholar (reader, teacher), worker, racer (a rider for E's race).
 *     Poses (pose(name, phase) or a Pose of your own): stand, walk, limp (with a stick), march, point,
 *       wonder (shading the eyes, looking up), pointUp (at the sky), raise (a hand up in front of the face:
 *       "no", "lift up our voice"), raiseHigh (a cheer), talk, sit,
 *       sign (at a table, pen down), sing, play (tennis swing), read, drink, throw (darts), kneel, carry,
 *       hold (a banner pole in both hands), ride (on a horse), lie (the dead: on the ground, face up).
 *     `phase` (0..1) steps walk / limp / march / play through one cycle (the stitched flipbook's frames).
 *     `outlineOnly`: stem outlines with no fills (a half-stitched figure, E's racers); `ink`: the whole
 *     figure as the designer's ink underdrawing (not yet stitched).
 *
 *   2. A BANDEROLE (a speech scroll with stitched words, stitching out from a mouth or a hand)
 *     const b = banderole({ text: 'NO', from: f.anchors.mouth, at: [x, y], w: 0.16, h: 0.05, id: 'b59.no',
 *                           color?: WL.walnut, ink?: WL.walnut, fill?: WL.buff, style?: 'stem' | 'gilt', curl?: 1 });
 *       ids: `${id}.tail` (the line from the speaker), `${id}.scroll` (+ `.fill`, `.ends`), `${id}.text`, in that seq
 *       order, so schedule(id, t0, t1) stitches it out from the speaker.
 *
 *   3. THE STITCHED FLIPBOOK (one figure repeated a step apart; the camera trucks past one per frame)
 *     flipbook(6, [0.24, 0], (k) => figure({ role: 'attendant', pose: 'limp', phase: k / 6, id: `fall.limp.${k}` }))
 *
 *   4. PROPS (each returns a StitchPlan; size in metres; ids `${id}.part`)
 *     airliner({ len?: 0.42, gap?: 0..1, id })  a DC-9 in profile; gap parts it behind the wing (the tail
 *       section comes away, both edges torn, loose thread ends curling); ids .front .tail .cut
 *     fuselage({ len?: 0.26, id })              the cabin section that fell, torn at the back, threads trailing
 *     cloud({ w, h, seed?, id })                a laid-and-couched cloud band with scalloped stem edges
 *     waves({ w, h, rows?, id })                Bayeux sea: rows of curling stem lines in woad and pale woad
 *     destroyer({ len?: 0.5, id, stays? })      a striped hull, lifebuoys on the rail where the Normans hung
 *       shields; anchors stern (the depth-charge rack), bow, bridge, deck
 *     depthCharge({ r?, burst?: 0..1, id })     a hooped drum; burst = ash knots and a ring of short rays
 *     torpedo({ len?: 0.12, id, warhead? })     body, fins; the nose `.warhead` its own id (stitch it on its word)
 *     submarine({ len?: 0.7, h?, id, cutaway? }) a 1962 hull and sail, CUT AWAY: the inside laid in madder,
 *       bulkheads, a deck; anchors tube (the bow tube's mouth), r0..r3 (rooms' floor centres), sail, floor
 *     house({ w?, h?, seed, id, empty?, person?: { seed, role, facing, raise }, door? })  a little house, one
 *       person in its window; anchors window, mouth, head, door, roof
 *     bust({ size, seed, role, facing, raise, id })   head and shoulders (a person in a window)
 *     horse({ len?: 0.24, phase, coat?, far?, id, outlineOnly?, ink? })   galloping east; anchors saddle, head, tail
 *     rider({ len, phase, role?, seed, coat, far, id, outlineOnly?, ink?, hold? })   a figure seated on a horse
 *     tree({ h?: 0.3, seed, id })               the Bayeux scene divider: twisted stems, curling branches, lobed leaves
 *     town({ w, h, seed, id, walls?, roofs?, land? })  towers, a hall with an arcade, a gate on a strip of land;
 *       anchors tower (the tallest top: string a hotline from it), centre, ground, left, right
 *     flames({ w, h, n, seed, id })             tongues of madder round weld
 *     sun({ r, rays, wavy?, id, color?, core?, gilt? })   a laid disc with rays (gilt: couched gold)
 *     island({ w, h, palms, id })               a low island with palms, nobody on it
 *     secondSun({ r, rise, id })                the 1952 bomb as the Bayeux comet: a weld sun with an ash heart over
 *       its cloud (column then cap, stitched bottom-up); anchors sun, foot
 *     bomb({ kind: 'thin' | 'fat', len, id })   a 1945 bomb falling nose down
 *     missileArc({ from, to, lift, u, len, id }) a missile at u along its arc with its trail behind it; anchors head
 *     longTable({ len, h, id, cloth?, figH?, drop? })  a long table with a scalloped cloth (drop: how far it hangs,
 *       × h; 0.38); anchors top, right, seat
 *     teletype({ w, id })                       the hotline's machine, its paper curling; anchors paper, top
 *     treaty({ w, h, id })                      a sheet with written lines and a hanging seal
 *     ballotBox({ w, id, ballot }), pillarBox({ h, id }), tub({ w, id }), tennisNet({ w, h, id }),
 *       dartboard({ r, id, dart? })             everyday things (anchors: slot, rim, top, bull)
 *     poleBanner({ text, top, w?, h?, id, cloth?, style? })   a banner on a pole (crossbar, swallowtail cloth, words)
 *     procession({ n, spacing, phase, seed, id, height?, roles?, banners?, every? })   everyone walking east (EVERYONE:
 *       moms and dads, children, soldiers, police officers, elders with sticks); every `every`-th carries a banner
 *   PropPlan = StitchPlan & { anchors: Record<string, P2> }.
 *
 *   5. PLACING AND MERGING
 *     place(plan, { at: [x, y], scale?: 1, flip?: false, rot?: 0 })   a transformed copy (text boxes stay upright)
 *     merge(...plans)                                                   one plan, items in argument order
 *     planBounds(plan)                                                  { x0, y0, x1, y1 }
 *
 *   6. PREVIEW STAND-INS (not the medium: for layout before the kit renders it)
 *     planToSVG(plan, { pxPerM?: 2000, pad?: 0.02 })  an SVG string (rsvg-convert it to look at a design)
 *     drawPlan2D(ctx2d, plan, { pxPerM, origin: [px, py] })  the same onto a canvas (a flat stand-in texture)
 */

// ---------------------------------------------------------------- the plan schema (A's: wl-stitch.ts)
import type { P2, Stitch, StitchBase, StitchPlan } from './wl-stitch.ts';
export type { P2, Stitch, StitchBase, StitchPlan };

/** the path-like kinds (stem, split, gilt, running, ink) */
export type PathStitch = Extract<Stitch, { path: P2[] }>;
export const isPath = (it: Stitch): it is PathStitch => 'path' in it;

// ---------------------------------------------------------------- small geometry
const add = (a: P2, b: P2): P2 => [a[0] + b[0], a[1] + b[1]];
const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]];
const mul = (a: P2, s: number): P2 => [a[0] * s, a[1] * s];
const len = (a: P2) => Math.hypot(a[0], a[1]);
const nrm = (a: P2): P2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
const perp = (a: P2): P2 => [-a[1], a[0]];
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const rot = (p: P2, a: number): P2 => {
  const c = Math.cos(a), s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
};
/** unit direction for an angle measured from straight DOWN, positive swinging FORWARD (+x) */
const dirA = (a: number): P2 => [Math.sin(a), -Math.cos(a)];
/** the angle (from down, forward positive) of a direction */
const angOf = (d: P2) => Math.atan2(d[0], -d[1]);

/** seeded random (mulberry32) */
function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chaikin corner-cutting; closed or open (open keeps its endpoints) */
function chaikin(p: P2[], n = 1, closed = true): P2[] {
  let q = p;
  for (let k = 0; k < n; k++) {
    if (q.length < 3) return q;
    const r: P2[] = closed ? [] : [q[0]];
    const m = closed ? q.length : q.length - 1;
    for (let i = 0; i < m; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      r.push(mix(a, b, 0.25), mix(a, b, 0.75));
    }
    if (!closed) r.push(q[q.length - 1]);
    q = r;
  }
  return q;
}

/** a hand-drawn wobble: each point nudged by up to `amt` (seeded) */
function wobble(p: P2[], amt: number, r: () => number): P2[] {
  return p.map(([x, y]) => [x + (r() - 0.5) * 2 * amt, y + (r() - 0.5) * 2 * amt] as P2);
}

/** points on an arc (angles in radians, standard orientation) */
function arc(c: P2, rx: number, ry: number, a0: number, a1: number, n: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([c[0] + Math.cos(a) * rx, c[1] + Math.sin(a) * ry]);
  }
  return out;
}
const ellipse = (c: P2, rx: number, ry: number, n = 20) => arc(c, rx, ry, 0, Math.PI * 2 * (1 - 1 / n), n - 1);

/**
 * A tapered strip (a limb, a pole, a missile body) around a polyline: widths per point, round caps.
 * Returns a closed polygon.
 */
function strip(pts: P2[], widths: number[], caps: [boolean, boolean] = [true, true]): P2[] {
  const n = pts.length;
  const L: P2[] = [], R: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const nn = perp(nrm(sub(b, a)));
    const w = widths[Math.min(i, widths.length - 1)] / 2;
    L.push(add(pts[i], mul(nn, w)));
    R.push(sub(pts[i], mul(nn, w)));
  }
  const capPts = (c: P2, d: P2, w: number) => {
    // a half circle from the left side round the tip to the right side
    const a0 = Math.atan2(perp(d)[1], perp(d)[0]);
    return arc(c, w, w, a0, a0 - Math.PI, 6).slice(1, -1);
  };
  const out: P2[] = [];
  const d0 = nrm(sub(pts[0], pts[1]));
  const d1 = nrm(sub(pts[n - 1], pts[n - 2]));
  out.push(...L);
  if (caps[1]) out.push(...capPts(pts[n - 1], d1, widths[Math.min(n - 1, widths.length - 1)] / 2));
  out.push(...R.reverse());
  if (caps[0]) out.push(...capPts(pts[0], d0, widths[0] / 2));
  return out;
}

/** a two-bone limb reaching from `root` toward `target` (lengths l1, l2); bend +1 bends the joint forward/up */
function ik2(root: P2, target: P2, l1: number, l2: number, bend: 1 | -1): [P2, P2] {
  let d = sub(target, root);
  let dl = len(d);
  const maxL = (l1 + l2) * 0.999, minL = Math.abs(l1 - l2) * 1.001 + 1e-6;
  if (dl > maxL) d = mul(nrm(d), maxL), (dl = maxL);
  if (dl < minL) d = mul(nrm(d), minL), (dl = minL);
  const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + dl * dl - l2 * l2) / (2 * l1 * dl))));
  const base = Math.atan2(d[1], d[0]);
  const ang = base + a * bend;
  const joint = add(root, [Math.cos(ang) * l1, Math.sin(ang) * l1]);
  return [joint, add(root, d)];
}

// ---------------------------------------------------------------- plans: placing and merging
export function merge(...plans: (StitchPlan | undefined | null | false)[]): StitchPlan {
  return { items: plans.flatMap((p) => (p ? p.items : [])) };
}

export interface PlaceOpts {
  at?: P2;
  scale?: number;
  /** mirror left-right (about the plan's origin) before turning */
  flip?: boolean;
  /** turn (radians, counter-clockwise) about the plan's origin */
  rot?: number;
  /** prefix every id (e.g. 'war.' + id) */
  idPrefix?: string;
  /** add to every seq */
  seqOffset?: number;
}

/** a transformed copy of a plan (text boxes stay upright: their corners' bounding box) */
export function place(plan: StitchPlan, o: PlaceOpts = {}): StitchPlan {
  const s = o.scale ?? 1, fl = o.flip ? -1 : 1, r = o.rot ?? 0, at = o.at ?? [0, 0];
  const tp = (p: P2): P2 => add(rot([p[0] * s * fl, p[1] * s], r), at);
  const tpath = (ps: P2[]) => ps.map(tp);
  const ang = (a: number | undefined) => (a === undefined ? undefined : (o.flip ? Math.PI - a : a) + r);
  const items = plan.items.map((it): Stitch => {
    const base = {
      ...it,
      id: it.id !== undefined && o.idPrefix ? o.idPrefix + it.id : it.id,
      seq: it.seq !== undefined && o.seqOffset ? it.seq + o.seqOffset : it.seq,
    };
    switch (it.kind) {
      case 'stem':
      case 'split':
      case 'gilt':
      case 'running':
        return { ...(base as typeof it), path: tpath(it.path), width: it.width };
      case 'ink':
        return { ...(base as typeof it), path: tpath(it.path), width: it.width !== undefined ? it.width * s : undefined };
      case 'laid':
      case 'satin':
        return { ...(base as typeof it), poly: tpath(it.poly), holes: it.holes?.map(tpath), angle: ang(it.angle) };
      case 'knot':
        return { ...(base as typeof it), at: tpath(it.at) };
      case 'cross':
        return { ...(base as typeof it), cells: tpath(it.cells), cell: it.cell };
      case 'text': {
        const b = it.box;
        const cs = [tp([b.x, b.y]), tp([b.x + b.w, b.y]), tp([b.x, b.y + b.h]), tp([b.x + b.w, b.y + b.h])];
        const x0 = Math.min(...cs.map((c) => c[0])), x1 = Math.max(...cs.map((c) => c[0]));
        const y0 = Math.min(...cs.map((c) => c[1])), y1 = Math.max(...cs.map((c) => c[1]));
        return {
          ...(base as typeof it),
          box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 },
          maxCap: it.maxCap !== undefined ? it.maxCap * s : undefined,
          minCap: it.minCap !== undefined ? it.minCap * s : undefined,
        };
      }
    }
  });
  return { items };
}

/** the plan's extent (metres) */
export function planBounds(plan: StitchPlan) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (p: P2) => {
    x0 = Math.min(x0, p[0]), x1 = Math.max(x1, p[0]), y0 = Math.min(y0, p[1]), y1 = Math.max(y1, p[1]);
  };
  for (const it of plan.items) {
    if (it.kind === 'laid' || it.kind === 'satin') it.poly.forEach(take);
    else if (it.kind === 'knot') it.at.forEach(take);
    else if (it.kind === 'cross') it.cells.forEach(take);
    else if (it.kind === 'text') take([it.box.x, it.box.y]), take([it.box.x + it.box.w, it.box.y + it.box.h]);
    else if (isPath(it)) it.path.forEach(take);
  }
  return { x0, y0, x1, y1 };
}

/** set seq on every item in array order, starting at `from` (returns the plan) */
export function sequence(plan: StitchPlan, from = 0): StitchPlan {
  plan.items.forEach((it, i) => (it.seq = from + i));
  return plan;
}

/** turn every item of a plan into the designer's ink (not yet stitched): fills become their outline */
export function asInk(plan: StitchPlan, color: string = WL.ink): StitchPlan {
  const items: Stitch[] = [];
  for (const it of plan.items) {
    if (it.kind === 'laid' || it.kind === 'satin') continue; // ink draws the outlines only
    if (it.kind === 'knot') items.push({ kind: 'ink', color, id: it.id, path: it.at.flatMap((p) => [p, add(p, [0.0008, 0.0008])]) });
    else if (it.kind === 'text') items.push({ ...it, color, style: 'ink' });
    else if (it.kind === 'cross') continue;
    else if (isPath(it)) items.push({ kind: 'ink', color, id: it.id, seq: it.seq, path: it.kind === 'ink' || !(it as { closed?: boolean }).closed ? it.path : [...it.path, it.path[0]] });
  }
  return { items };
}

// ---------------------------------------------------------------- the figure: roles, poses
export type Hat = 'none' | 'cap' | 'peaked' | 'fedora' | 'helmet' | 'police' | 'kerchief' | 'beret';
export type Hair = 'short' | 'bun' | 'long' | 'bald' | 'curly' | 'fringe';
export type HandShape = 'grip' | 'point' | 'open' | 'flat';
export type Hold = 'none' | 'stick' | 'pen' | 'book' | 'pint' | 'racket' | 'dart' | 'pole' | 'paper' | 'clipboard';

export interface RoleStyle {
  /** tunic / coat / dress fill */
  tunic: string;
  /** near sleeve (default tunic) */
  sleeve?: string;
  /** far sleeve: a different wool, as the Bayeux does */
  farSleeve: string;
  /** near and far legs (hose) */
  leg: string;
  farLeg: string;
  shoe: string;
  /** outline wool (stem stitch) */
  line: string;
  hair: string;
  hairStyle: Hair;
  hat: Hat;
  hatColor: string;
  /** hem: 'knee' tunic, 'skirt' (just above the knee), 'long' (to the ankle), 'coat' (below the knee) */
  hem: 'knee' | 'skirt' | 'long' | 'coat';
  /** a belt or a tie line in this wool */
  belt?: string;
  /** the decorative band at a tunic's hem, cuffs and neck (the Bayeux's contrasting borders); default: a
   * wool that contrasts with the tunic; 'none' for none (suits and uniforms have none) */
  band?: string;
  tie?: string;
  /** a full beard in the hair's wool */
  beard?: boolean;
  /** body height multiplier (child 0.62) and head size multiplier */
  scale?: number;
  headScale?: number;
  /** a stoop (radians of forward lean added) */
  stoop?: number;
}

const W = WL;
/** a wool's colour × k (a deeper or paler dye of the same wool) */
export function shadeWool(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
  return '#' + c((n >> 16) & 255) + c((n >> 8) & 255) + c(n & 255);
}
/** a wool's lightness, 0..1 */
function luma(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (0.3 * ((n >> 16) & 255) + 0.55 * ((n >> 8) & 255) + 0.15 * (n & 255)) / 255;
}
/** the roles (colours from palette.ts; the far limbs always in a second wool) */
export const ROLES: Record<string, RoleStyle> = {
  // 1972: the flight attendant (A's v1): a uniform jacket and skirt, a cap, hair in a bun
  attendant: { band: 'none', tunic: W.woad, farSleeve: W.woadPale, leg: W.buff, farLeg: W.linenDeep, shoe: W.walnut, line: W.walnut, hair: W.madderDeep, hairStyle: 'bun', hat: 'cap', hatColor: W.woad, hem: 'skirt', belt: W.madder },
  // 1952: a ship's watcher (B's Panel 1): a sailor's jumper and a round cap
  sailor: { tunic: W.woadPale, farSleeve: W.buff, leg: W.woad, farLeg: W.sage, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'beret', hatColor: W.linen, hem: 'knee', belt: W.woad },
  // naval officers (C's B-59): a dark coat, a peaked cap
  officer: { band: 'none', tunic: W.woad, farSleeve: W.sage, leg: W.walnut, farLeg: W.ash, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'peaked', hatColor: W.woad, hem: 'coat', belt: W.weld },
  // negotiators and signers (B's ch1): suits drawn as long Norman coats, hats, a tie
  negotiator: { band: 'none', tunic: W.walnut, sleeve: W.walnut, farSleeve: W.ash, leg: W.ash, farLeg: W.buff, shoe: W.walnut, line: W.walnut, hair: W.ash, hairStyle: 'short', hat: 'fedora', hatColor: W.ash, hem: 'coat', tie: W.madder },
  signer: { band: 'none', tunic: W.woad, farSleeve: W.woadPale, leg: W.ash, farLeg: W.buff, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'none', hatColor: W.ash, hem: 'coat', tie: W.weld },
  inspector: { band: 'none', tunic: W.sage, farSleeve: W.buff, leg: W.walnut, farLeg: W.ash, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'peaked', hatColor: W.sage, hem: 'coat', belt: W.walnut },
  operator: { tunic: W.buff, farSleeve: W.weld, leg: W.woad, farLeg: W.sage, shoe: W.walnut, line: W.walnut, hair: W.madderDeep, hairStyle: 'short', hat: 'none', hatColor: W.ash, hem: 'knee', belt: W.walnut },
  // everyone (C's procession, D's vignettes): seeded variety comes from citizen()
  citizen: { tunic: W.madder, farSleeve: W.weld, leg: W.sage, farLeg: W.woad, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'none', hatColor: W.ash, hem: 'knee', belt: W.walnut },
  mom: { tunic: W.sage, farSleeve: W.buff, leg: W.walnut, farLeg: W.ash, shoe: W.walnut, line: W.walnut, hair: W.madderDeep, hairStyle: 'long', hat: 'none', hatColor: W.madder, hem: 'long', belt: W.weld },
  dad: { tunic: W.weld, farSleeve: W.madder, leg: W.woad, farLeg: W.sage, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'none', hatColor: W.ash, hem: 'knee', belt: W.walnut },
  child: { tunic: W.madder, farSleeve: W.weld, leg: W.woadPale, farLeg: W.sage, shoe: W.walnut, line: W.walnut, hair: W.weld, hairStyle: 'curly', hat: 'none', hatColor: W.ash, hem: 'knee', scale: 0.62, headScale: 1.22 },
  elder: { tunic: W.ash, farSleeve: W.buff, leg: W.walnut, farLeg: W.sage, shoe: W.walnut, line: W.walnut, hair: W.linen, hairStyle: 'bald', hat: 'none', hatColor: W.ash, hem: 'coat', stoop: 0.18, beard: true },
  soldier: { tunic: W.sage, farSleeve: W.buff, leg: W.sage, farLeg: W.walnut, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'helmet', hatColor: W.sage, hem: 'knee', belt: W.walnut },
  police: { band: 'none', tunic: W.woad, farSleeve: W.walnut, leg: W.woad, farLeg: W.walnut, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'police', hatColor: W.woad, hem: 'coat', belt: W.weld },
  scholar: { tunic: W.madderDeep, farSleeve: W.buff, leg: W.walnut, farLeg: W.ash, shoe: W.walnut, line: W.walnut, hair: W.ash, hairStyle: 'fringe', hat: 'none', hatColor: W.ash, hem: 'coat', belt: W.weld, beard: true },
  worker: { tunic: W.buff, farSleeve: W.sage, leg: W.woad, farLeg: W.walnut, shoe: W.walnut, line: W.walnut, hair: W.madderDeep, hairStyle: 'short', hat: 'kerchief', hatColor: W.madder, hem: 'knee', belt: W.walnut },
  racer: { band: 'none', tunic: W.ash, farSleeve: W.buff, leg: W.walnut, farLeg: W.ash, shoe: W.walnut, line: W.walnut, hair: W.walnut, hairStyle: 'short', hat: 'none', hatColor: W.ash, hem: 'coat', tie: W.ash },
};

const TUNICS = [W.madder, W.weld, W.sage, W.woad, W.buff, W.woadPale, W.madderDeep, W.ash];
const HAIRS = [W.walnut, W.madderDeep, W.ash, W.weld, W.walnut, W.linenDeep];
/** a seeded everyday person (the procession, the vignettes): varied coats, hair, hems, hats */
export function citizen(seed: number, base: keyof typeof ROLES = 'citizen'): RoleStyle {
  const r = rng(seed * 7.13 + 3);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length) % a.length];
  const tunic = pick(TUNICS);
  let far = pick(TUNICS);
  if (far === tunic) far = TUNICS[(TUNICS.indexOf(tunic) + 3) % TUNICS.length];
  const leg = pick([W.sage, W.woad, W.walnut, W.buff, W.ash]);
  let farLeg = pick([W.sage, W.woad, W.walnut, W.buff, W.ash, W.madder]);
  if (farLeg === leg) farLeg = W.buff === leg ? W.ash : W.buff;
  const long = r() < 0.35;
  const style: Hair = long ? pick(['long', 'bun'] as const) : pick(['short', 'curly', 'fringe', 'short'] as const);
  const hat: Hat = r() < 0.22 ? pick(['cap', 'kerchief', 'beret', 'fedora'] as const) : 'none';
  return {
    ...ROLES[base],
    tunic,
    farSleeve: far,
    leg,
    farLeg,
    hair: pick(HAIRS),
    hairStyle: style,
    hat,
    hatColor: pick([W.madder, W.woad, W.sage, W.ash, W.buff]),
    hem: long ? 'long' : pick(['knee', 'coat', 'knee'] as const),
    belt: r() < 0.6 ? pick([W.walnut, W.weld, W.madderDeep]) : undefined,
    beard: !long && r() < 0.28,
  };
}

/** a pose: angles in radians measured from straight down, positive swinging forward (the way the figure faces) */
export interface Pose {
  /** torso lean (+ forward) */
  lean?: number;
  /** head tilt (+ looks up) */
  head?: number;
  /** near arm: [shoulder angle, elbow bend (+ folds the forearm forward/up)]; or a hand target (figure units from the shoulder) */
  arm?: [number, number];
  armT?: P2;
  farArm?: [number, number];
  farArmT?: P2;
  /** near leg: [hip angle (+ thigh forward), knee bend (+ shin folds back)] */
  leg?: [number, number];
  farLeg?: [number, number];
  hand?: HandShape;
  farHand?: HandShape;
  /** the near hand's own direction (angle from down), when it shouldn't follow the forearm (a hand shading the eyes) */
  handA?: number;
  /** seated: the pelvis rests at this height (figure units) */
  seat?: number;
  /** kneeling on the near knee */
  kneel?: boolean;
  /** lying on the ground, face up (the dead in the border) */
  lie?: boolean;
  /** mouth open (singing, calling out) */
  open?: boolean;
}

const TAU = Math.PI * 2;
/** the pose library; `p` (0..1) steps a cycle (walk, limp, march, play, ride) */
export function pose(name: string, p = 0): Pose {
  const s = Math.sin(TAU * p), c = Math.cos(TAU * p);
  switch (name) {
    case 'stand':
      return { lean: 0.02, arm: [0.22, 0.45], farArm: [-0.08, 0.3], leg: [0.07, 0.02], farLeg: [-0.07, 0.02], hand: 'grip', farHand: 'grip' };
    case 'walk':
      return {
        lean: 0.06,
        arm: [-0.38 * s, 0.35 + 0.2 * Math.max(0, -s)],
        farArm: [0.38 * s, 0.35 + 0.2 * Math.max(0, s)],
        leg: [0.42 * s, 0.08 + 0.55 * Math.max(0, c) * Math.max(0, s + 0.3)],
        farLeg: [-0.42 * s, 0.08 + 0.55 * Math.max(0, -c) * Math.max(0, -s + 0.3)],
        hand: 'grip',
        farHand: 'grip',
      };
    case 'march':
      return {
        lean: 0.04,
        arm: [-0.6 * s, 0.25],
        farArm: [0.6 * s, 0.25],
        leg: [0.5 * s, 0.1 + 0.6 * Math.max(0, c) * Math.max(0, s + 0.3)],
        farLeg: [-0.5 * s, 0.1 + 0.6 * Math.max(0, -c) * Math.max(0, -s + 0.3)],
        hand: 'grip',
        farHand: 'grip',
        head: 0.05,
      };
    case 'limp': {
      // the near leg stiff and short-stepping, the far leg carrying; a stick planted ahead in the near hand
      const st = 0.22 * s;
      return {
        lean: 0.14 + 0.04 * Math.max(0, -s),
        head: 0.02,
        armT: [0.15 + 0.02 * s, -0.33],
        farArm: [0.25 * s, 0.4],
        leg: [st, 0.02],
        farLeg: [-st * 1.4, 0.1 + 0.4 * Math.max(0, -c) * Math.max(0, -s + 0.3)],
        hand: 'grip',
        farHand: 'grip',
      };
    }
    case 'point':
      return { lean: 0.03, arm: [1.95, 0.08], farArm: [0.15, 0.5], leg: [0.12, 0.02], farLeg: [-0.12, 0.02], hand: 'point', farHand: 'grip' };
    case 'wonder':
      // the near hand flat over the brow, shading the eyes, the head tipped back; the far arm hangs (the
      // face is bare linen, so no far limb may cross it). For pointing at the sight use 'pointUp'.
      return { lean: -0.06, head: 0.3, armT: [0.15, 0.15], handA: -Math.PI / 2 - 0.15, farArm: [-0.15, 0.2], leg: [0.12, 0.02], farLeg: [-0.1, 0.02], hand: 'flat', farHand: 'open' };
    case 'pointUp':
      // pointing up and ahead at something in the sky, the arm clear in front of the face
      return { lean: -0.04, head: 0.28, arm: [2.2, 0.3], farArm: [0.1, 0.35], leg: [0.12, 0.02], farLeg: [-0.1, 0.02], hand: 'point', farHand: 'grip' };
    case 'raise':
      // a hand raised in front of the face (a vote, an oath, "no", "lift up our voice"): upper arm forward, forearm up
      return { lean: 0.0, head: 0.1, arm: [1.72, 1.25], farArm: [0.05, 0.3], leg: [0.07, 0.02], farLeg: [-0.07, 0.02], hand: 'open', farHand: 'grip', open: true };
    case 'raiseHigh':
      // the whole arm up ahead of the face (a cheer)
      return { lean: -0.02, head: 0.16, arm: [2.45, 0.25], farArm: [0.05, 0.3], leg: [0.07, 0.02], farLeg: [-0.07, 0.02], hand: 'open', farHand: 'grip', open: true };
    case 'talk':
      return { lean: 0.04, arm: [1.25, 0.45], farArm: [0.25, 0.55], leg: [0.1, 0.02], farLeg: [-0.1, 0.02], hand: 'point', farHand: 'grip', open: true };
    case 'sit':
      return { lean: 0.06, seat: 0.27, armT: [0.16, -0.12], farArmT: [0.13, -0.1], leg: [1.52, 1.5], farLeg: [1.45, 1.38], hand: 'grip', farHand: 'grip' };
    case 'sign':
      // seated, leaning over the table, the pen down on the page
      return { lean: 0.32, head: -0.22, seat: 0.27, armT: [0.2, -0.16], farArmT: [0.16, -0.12], leg: [1.52, 1.5], farLeg: [1.45, 1.38], hand: 'grip', farHand: 'flat' };
    case 'sing':
      return { lean: -0.02, head: 0.2, armT: [0.13, -0.05], farArmT: [0.11, -0.04], leg: [0.07, 0.02], farLeg: [-0.07, 0.02], hand: 'grip', farHand: 'grip', open: true };
    case 'play': {
      // a tennis swing through the phase: back, through, follow-on
      const sw = -1.0 + 3.4 * p;
      return { lean: 0.08, arm: [sw, 0.2], farArm: [0.9 - 0.6 * p, 0.3], leg: [0.4, 0.15], farLeg: [-0.35, 0.05], hand: 'grip', farHand: 'open' };
    }
    case 'read':
      return { lean: 0.08, head: -0.28, armT: [0.14, -0.06], farArmT: [0.12, -0.05], leg: [0.07, 0.02], farLeg: [-0.07, 0.02], hand: 'grip', farHand: 'grip' };
    case 'drink':
      return { lean: -0.04, head: 0.18, armT: [0.1, 0.1], farArm: [0.1, 0.4], leg: [0.08, 0.02], farLeg: [-0.08, 0.02], hand: 'grip', farHand: 'grip', open: true };
    case 'throw':
      return { lean: 0.1, arm: [1.7 - 0.6 * p, 0.12 + 1.2 * (1 - p)], farArm: [0.6, 0.6], leg: [0.32, 0.05], farLeg: [-0.3, 0.05], hand: 'grip', farHand: 'open' };
    case 'kneel':
      return { lean: 0.18, head: -0.15, kneel: true, armT: [0.2, -0.2], farArmT: [0.18, -0.16], leg: [-0.1, 1.55], farLeg: [1.3, 1.35], hand: 'open', farHand: 'open' };
    case 'carry':
      return { lean: -0.04, armT: [0.16, -0.08], farArmT: [0.14, -0.05], leg: [0.1, 0.02], farLeg: [-0.1, 0.02], hand: 'grip', farHand: 'grip' };
    case 'hold':
      // a banner pole held upright in front, both hands on it
      return { lean: 0.02, armT: [0.13, 0.02], farArmT: [0.12, -0.08], leg: [0.3 * s, 0.1], farLeg: [-0.3 * s, 0.1], hand: 'grip', farHand: 'grip', head: 0.06 };
    case 'ride':
      return { lean: 0.12 + 0.05 * s, head: 0.04, armT: [0.15, -0.1], farArmT: [0.13, -0.08], seat: 0.27, leg: [0.55, 1.0], farLeg: [0.5, 0.95], hand: 'grip', farHand: 'grip' };
    case 'lie':
      return { lie: true, arm: [0.12, 0.05], farArm: [-0.1, 0.05], leg: [0.04, 0.0], farLeg: [-0.04, 0.0], hand: 'open', farHand: 'open' };
    default:
      return pose('stand');
  }
}

export interface FigureOpts {
  role?: keyof typeof ROLES | RoleStyle;
  /** a pose name (see pose()) or a Pose */
  pose?: string | Pose;
  /** cycle phase 0..1 for walk / limp / march / play / throw / ride */
  phase?: number;
  /** id prefix: every item is `${id}.${part}` */
  id?: string;
  /** standing height in metres (default 0.20; children are role-scaled) */
  height?: number;
  /** 1 faces east (+x), -1 west */
  facing?: 1 | -1;
  /** seeds the hand-drawn wobble (and citizen() variety when role is 'citizen') */
  seed?: number;
  /** 'simple' for small figures (the borders): no eye, plainer head, no belt or tie */
  detail?: 'full' | 'simple';
  hold?: Hold;
  colors?: Partial<RoleStyle>;
  /** stem outlines only (a half-stitched figure) */
  outlineOnly?: boolean;
  /** the designer's ink only (not yet stitched) */
  ink?: boolean;
  /** lay the face, neck and hands in this wool instead of leaving them bare linen (a figure on a laid ground) */
  skin?: string;
  /** hand-drawn wobble in figure units (default 0.006) */
  wobble?: number;
}

export interface Figure extends StitchPlan {
  /** plan-space points (metres, after facing and height) */
  anchors: { mouth: P2; eye: P2; head: P2; top: P2; hand: P2; farHand: P2; feet: P2; hip: P2; holdTip?: P2 };
  bounds: { x0: number; y0: number; x1: number; y1: number };
}

// body proportions in figure units (standing height 1): big heads, as the Bayeux draws them
const B = {
  hipY: 0.47,
  spine: 0.315, // hip → shoulder
  neck: 0.035,
  headR: 0.078,
  upper: 0.165,
  fore: 0.15,
  thigh: 0.245,
  shin: 0.215,
  ankle: 0.022,
  armW: [0.074, 0.064, 0.05] as number[],
  legW: [0.098, 0.072, 0.054, 0.046] as number[],
};

/** the face's knots by the figure's height (m): the eye's French knot (`eye`, sized for a `full`-height figure), and
 *  under `small` the knot shrinks with the height (never under `eyeMin`, a knot that still reads) and the brow is left
 *  out (sweep 9: the last panel's people and Panel 2's voices read as wearing sunglasses) */
export const FACE = { small: 0.08, full: 0.2, eye: 0.0035, eyeMin: 0.0016 };

/** a figure in the Bayeux idiom as a stitch plan (see the header) */
export function figure(o: FigureOpts = {}): Figure {
  const roleIn = o.role ?? 'citizen';
  const baseRole: RoleStyle = typeof roleIn === 'string' ? (roleIn === 'citizen' && o.seed !== undefined ? citizen(o.seed) : ROLES[roleIn] ?? ROLES.citizen) : roleIn;
  const R: RoleStyle = { ...baseRole, ...o.colors };
  const P: Pose = typeof o.pose === 'object' ? o.pose : pose(o.pose ?? 'stand', o.phase ?? 0);
  const id = o.id ?? 'fig';
  const simple = o.detail === 'simple';
  const rand = rng((o.seed ?? 0) + 17);
  const wob = o.wobble ?? 0.006;
  const H = (o.height ?? 0.2) * (R.scale ?? 1);
  const headR = B.headR * (R.headScale ?? 1);
  const items: Stitch[] = [];
  const line = R.line;
  const push = (it: Stitch) => items.push(it);
  const fill = (part: string, poly: P2[], color: string, angle: number, couch?: string) => {
    if (o.outlineOnly || o.ink) return;
    push({ kind: 'laid', color, id: `${id}.${part}.fill`, poly: wobble(poly, wob * 0.5, rand), angle, couch });
  };
  const outline = (part: string, poly: P2[], closed = true, color = line, kind: 'stem' | 'split' = 'stem') =>
    push({ kind: o.ink ? 'ink' : kind, color: o.ink ? W.ink : color, id: `${id}.${part}.line`, path: wobble(poly, wob * 0.5, rand), ...(o.ink ? {} : { closed }) } as Stitch);
  const satin = (part: string, poly: P2[], color: string, angle = 0) => {
    if (o.outlineOnly || o.ink) return outline(part, poly);
    push({ kind: 'satin', color, id: `${id}.${part}.fill`, poly, angle });
  };

  // ---- the skeleton (figure units, facing +x; feet on y = 0)
  const lean = (P.lean ?? 0) + (R.stoop ?? 0);
  const legs = [P.leg ?? [0.05, 0], P.farLeg ?? [-0.05, 0]] as [number, number][];
  const legPts = (hip: P2, [ha, ka]: [number, number]) => {
    const knee = add(hip, mul(dirA(ha), B.thigh));
    const ankle = add(knee, mul(dirA(ha - ka), B.shin));
    return { hip, knee, ankle, shinA: ha - ka };
  };
  let hipY: number;
  if (P.seat !== undefined) hipY = P.seat;
  else if (P.kneel) hipY = B.thigh * Math.cos(legs[0][0]) + 0.03;
  else {
    const drop = (l: [number, number]) => B.thigh * Math.cos(l[0]) + B.shin * Math.cos(l[0] - l[1]);
    hipY = Math.max(drop(legs[0]), drop(legs[1])) + B.ankle;
  }
  const hip: P2 = [0, hipY];
  const up: P2 = [Math.sin(lean), Math.cos(lean)];
  const fwd: P2 = [Math.cos(lean), -Math.sin(lean)];
  const T = (p: P2): P2 => add(hip, add(mul(fwd, p[0]), mul(up, p[1]))); // torso frame → figure
  const shoulder = T([0.0, B.spine - 0.02]);
  const neckBase = T([0.008, B.spine]);
  const headTilt = P.head ?? 0;
  const headC = add(neckBase, rot([0.018, B.neck + headR * 0.95], -lean * 0.5));

  const near = legPts(hip, legs[0]);
  const far = legPts(add(hip, [-0.006, 0]), legs[1]);
  if (P.kneel) {
    // the near knee on the ground, its shin lying back along it
    near.knee = [hip[0] + 0.02, 0.03];
    near.ankle = [hip[0] - 0.19, 0.022];
    near.shinA = angOf(sub(near.ankle, near.knee));
  }

  const armPts = (sh: P2, ang?: [number, number], tgt?: P2) => {
    if (tgt) {
      // the elbow hangs below the reach (bend -1 when reaching forward, +1 when reaching back)
      const [elbow, hand] = ik2(sh, add(sh, tgt), B.upper, B.fore, tgt[0] >= 0 ? -1 : 1);
      return { sh, elbow, hand, foreA: angOf(sub(hand, elbow)) };
    }
    const [sa, ea] = ang ?? [0.1, 0.3];
    const elbow = add(sh, mul(dirA(sa), B.upper));
    const hand = add(elbow, mul(dirA(sa + ea), B.fore));
    return { sh, elbow, hand, foreA: sa + ea };
  };
  const armN = armPts(add(shoulder, mul(fwd, 0.006)), P.arm, P.armT);
  const armF = armPts(add(shoulder, mul(fwd, -0.004)), P.farArm, P.farArmT);

  // ---- parts as polygons (figure units)
  const leg = (L: typeof near, kneelFoot = false) => {
    const poly = strip([L.hip, L.knee, L.ankle], B.legW.slice(0, 3), [false, true]);
    const fd = kneelFoot ? -0.45 : 0.15 * (L.shinA + 0.0) + (L.shinA < -0.2 ? 0.2 : 0);
    const A = L.ankle;
    const shoe = [
      add(A, rot([-0.024, 0.006], fd)),
      add(A, rot([-0.026, -0.016], fd)),
      add(A, rot([0.02, -0.022], fd)),
      add(A, rot([0.072, -0.02], fd)),
      add(A, rot([0.05, -0.004], fd)),
      add(A, rot([0.018, 0.012], fd)),
    ] as P2[];
    return { poly: chaikin(poly, 1), shoe: chaikin(shoe, 1) };
  };
  const arm = (A: typeof armN) => chaikin(strip([A.sh, A.elbow, A.hand], B.armW), 1);
  const hand = (A: typeof armN, shape: HandShape, handA?: number): { poly: P2[]; fingers: P2[][] } => {
    const d = dirA(handA ?? A.foreA);
    const n = perp(d);
    const h = A.hand;
    // a real hand's size: the Bayeux draws them big and speaking
    const at = (u: number, v: number) => add(h, add(mul(d, u * 1.28), mul(n, v * 1.28)));
    if (shape === 'point') {
      return {
        poly: chaikin([at(-0.012, 0.02), at(0.02, 0.022), at(0.03, 0.012), at(0.07, 0.012), at(0.072, 0.003), at(0.03, 0.0), at(0.028, -0.016), at(0.0, -0.02), at(-0.012, -0.016)], 1),
        fingers: [[at(0.012, -0.004), at(0.026, -0.006)], [at(0.012, -0.011), at(0.024, -0.012)]],
      };
    }
    if (shape === 'open' || shape === 'flat') {
      const spread = shape === 'open' ? 1 : 0.4;
      return {
        poly: chaikin([at(-0.01, 0.018), at(0.035, 0.024), at(0.062, 0.016 * spread + 0.004), at(0.066, 0.0), at(0.06, -0.014 * spread - 0.004), at(0.03, -0.02), at(0.024, -0.034 * spread), at(0.012, -0.03 * spread), at(0.006, -0.018), at(-0.012, -0.016)], 1),
        fingers: [[at(0.03, 0.012), at(0.058, 0.014 * spread)], [at(0.03, 0.004), at(0.062, 0.004)], [at(0.03, -0.006), at(0.058, -0.008 * spread)]],
      };
    }
    // a closed hand: the knuckles and the thumb across them
    return { poly: chaikin(ellipse(at(0.018, 0), 0.03, 0.026, 10), 1), fingers: [[at(0.03, 0.012), at(0.032, -0.012)], [at(0.02, 0.016), at(0.022, -0.016)], [at(0.004, -0.018), at(0.03, -0.008)]] };
  };

  // the tunic: the torso in the torso frame, the skirt hanging from the waist straight down
  const hemDrop = { knee: 0.235, skirt: 0.2, coat: 0.3, long: 0.43 }[R.hem];
  const kneesX = [near.knee[0], far.knee[0]];
  const seated = P.seat !== undefined;
  const front = seated ? Math.max(...kneesX) + 0.03 : Math.max(0.1, Math.max(...kneesX) * 0.85 + 0.035);
  const back = seated ? -0.09 : Math.min(-0.095, Math.min(...kneesX) * 0.85 - 0.035);
  const waistF = T([0.074, 0.04]), waistB = T([-0.074, 0.04]);
  const hemY = seated ? hip[1] - 0.02 : Math.max(0.03, hip[1] - hemDrop);
  const hemFront: P2 = seated ? [front, hip[1] + 0.005] : [hip[0] + front + 0.014, hemY + 0.012];
  const hemBack: P2 = seated ? [hip[0] + back, hemY] : [hip[0] + back - 0.014, hemY + 0.008];
  const tunic = chaikin(
    [
      T([0.04, B.spine + 0.004]),
      T([0.08, B.spine - 0.022]),
      T([0.092, 0.22]),
      T([0.08, 0.12]),
      waistF,
      seated ? mix(waistF, hemFront, 0.5) : add(waistF, [0.02 + (front - 0.1) * 0.3, -0.06]),
      hemFront,
      seated ? [hemFront[0] - 0.05, hemFront[1] - 0.025] : [mix(hemFront, hemBack, 0.3)[0], hemY - 0.006],
      seated ? [hip[0] + 0.0, hip[1] - 0.03] : [mix(hemFront, hemBack, 0.7)[0], hemY - 0.004],
      hemBack,
      seated ? [hip[0] - 0.09, hip[1] + 0.01] : add(waistB, [-0.02 + (back + 0.1) * 0.3, -0.06]),
      waistB,
      T([-0.078, 0.13]),
      T([-0.086, 0.24]),
      T([-0.072, B.spine - 0.02]),
      T([-0.032, B.spine + 0.004]),
    ],
    2,
  );

  // the head in profile: the skull's round back, brow, a long nose, lips, chin, jaw (face left as linen)
  const hr = headR;
  const hc = headC;
  const H2 = (p: P2): P2 => add(hc, rot(mul(p, hr), headTilt)); // head frame: unit = head radius
  const headPoly = chaikin(
    [
      ...arc([0, 0], 1, 1.02, Math.PI * 1.32, Math.PI * 0.38, 9).map(H2),
      H2([0.82, 0.62]),
      H2([0.98, 0.25]),
      H2([1.02, 0.1]),
      H2([1.36, -0.16]),
      H2([1.24, -0.26]),
      H2([1.02, -0.3]),
      H2([1.08, -0.44]),
      H2(P.open ? [0.96, -0.52] : [1.02, -0.52]),
      H2([1.02, -0.62]),
      H2([0.92, -0.78]),
      H2([0.6, -0.92]),
      H2([0.32, -0.96]),
      H2([0.02, -0.98]),
      H2([-0.3, -0.96]),
    ],
    1,
  );
  const eye = H2([0.58, 0.08]);
  const mouth = H2([1.25, -0.48]);
  const top = H2([0, 1.02]);
  const neckPoly = chaikin([H2([0.25, -0.9]), H2([-0.35, -0.9]), T([-0.03, B.spine - 0.01]), T([0.035, B.spine - 0.01])], 1);

  // hair (under any hat) and the hat
  const hairPoly = (): P2[] | null => {
    switch (R.hairStyle) {
      case 'bald':
        return chaikin([H2([-0.95, -0.25]), H2([-1.08, 0.05]), H2([-0.98, 0.3]), H2([-0.72, 0.18]), H2([-0.62, -0.1]), H2([-0.7, -0.3])], 1);
      case 'long':
        return chaikin([...arc([0, 0], 1.1, 1.12, Math.PI * 0.42, Math.PI * 1.05, 6).map(H2), H2([-1.12, -0.6]), H2([-1.05, -1.25]), H2([-0.75, -1.35]), H2([-0.5, -0.8]), H2([-0.35, -0.2]), H2([0.1, 0.55]), H2([0.55, 0.62])], 1);
      case 'bun':
        return chaikin([...arc([0, 0], 1.08, 1.1, Math.PI * 0.4, Math.PI * 1.2, 7).map(H2), H2([-0.62, -0.62]), H2([-0.42, -0.15]), H2([0.1, 0.5]), H2([0.6, 0.62])], 1);
      case 'curly':
        return chaikin([...arc([0, 0], 1.16, 1.18, Math.PI * 0.32, Math.PI * 1.2, 9).map((p, i) => mul(p, 1 + (i % 2) * 0.05)).map(H2), H2([-0.7, -0.6]), H2([-0.45, -0.1]), H2([0.2, 0.45]), H2([0.75, 0.52])], 1);
      case 'fringe':
        return chaikin([...arc([0, 0], 1.08, 1.1, Math.PI * 0.3, Math.PI * 1.15, 7).map(H2), H2([-0.75, -0.55]), H2([-0.5, -0.2]), H2([0.2, 0.4]), H2([0.88, 0.42])], 1);
      default:
        return chaikin([...arc([0, 0], 1.07, 1.09, Math.PI * 0.36, Math.PI * 1.16, 7).map(H2), H2([-0.72, -0.52]), H2([-0.48, -0.18]), H2([0.15, 0.48]), H2([0.68, 0.56])], 1);
    }
  };
  const bunPoly = R.hairStyle === 'bun' ? chaikin(ellipse(H2([-1.12, 0.12]), hr * 0.42, hr * 0.38, 10), 1) : null;
  const hatPoly = (): { poly: P2[]; detail?: P2[] } | null => {
    switch (R.hat) {
      case 'cap': // a small uniform cap set forward on the head
        return { poly: chaikin([H2([-0.55, 0.78]), H2([-0.5, 1.28]), H2([0.55, 1.36]), H2([0.75, 0.86]), H2([0.1, 0.8])], 1), detail: [H2([-0.5, 0.98]), H2([0.68, 1.04])] };
      case 'peaked':
        return { poly: chaikin([H2([-0.85, 0.62]), H2([-0.9, 1.12]), H2([0.4, 1.22]), H2([0.78, 0.92]), H2([1.38, 0.66]), H2([1.32, 0.56]), H2([0.7, 0.66]), H2([-0.2, 0.62])], 1), detail: [H2([-0.86, 0.82]), H2([0.74, 0.88])] };
      case 'fedora':
        return { poly: chaikin([H2([-1.35, 0.62]), H2([-0.82, 0.78]), H2([-0.72, 1.32]), H2([-0.1, 1.48]), H2([0.55, 1.32]), H2([0.72, 0.84]), H2([1.38, 0.74]), H2([1.32, 0.62]), H2([0.2, 0.62])], 1), detail: [H2([-0.76, 0.98]), H2([0.68, 1.0])] };
      case 'helmet':
        return { poly: chaikin([H2([-1.2, 0.34]), ...arc([0, 0.34], 1.1, 1.0, Math.PI, 0, 8).map(H2), H2([1.18, 0.34]), H2([0.3, 0.4])], 1) };
      case 'police':
        return { poly: chaikin([H2([-0.88, 0.6]), H2([-0.6, 1.62]), H2([0.0, 1.86]), H2([0.55, 1.6]), H2([0.84, 0.66]), H2([1.28, 0.6]), H2([1.2, 0.5]), H2([0.0, 0.55])], 1), detail: [H2([-0.82, 0.8]), H2([0.8, 0.8])] };
      case 'kerchief':
        return { poly: chaikin([H2([-0.95, -0.35]), H2([-1.15, 0.4]), H2([-0.5, 1.12]), H2([0.5, 1.08]), H2([0.86, 0.6]), H2([0.2, 0.62]), H2([-0.4, 0.3]), H2([-0.6, -0.3])], 1) };
      case 'beret':
        return { poly: chaikin([H2([-0.95, 0.62]), H2([-1.05, 1.0]), H2([-0.3, 1.32]), H2([0.6, 1.18]), H2([0.8, 0.8]), H2([0.0, 0.64])], 1) };
      default:
        return null;
    }
  };

  // ---- a held prop (relative to the near hand and the forearm's line)
  let holdTip: P2 | undefined;
  const propItems: Stitch[] = [];
  const hold = o.hold ?? 'none';
  const pushProp = (it: Stitch) => propItems.push(it);
  if (hold !== 'none') {
    const hd = dirA(armN.foreA), hn = perp(hd);
    const h = add(armN.hand, mul(hd, 0.018));
    const at = (u: number, v: number) => add(h, add(mul(hd, u), mul(hn, v)));
    const stick = (a: P2, b: P2, w: number, color: string, part: string) => {
      pushProp({ kind: o.outlineOnly || o.ink ? (o.ink ? 'ink' : 'stem') : 'satin', color: o.ink ? W.ink : color, id: `${id}.${part}`, ...(o.outlineOnly || o.ink ? { path: chaikin(strip([a, b], [w, w]), 1), closed: true } : { poly: strip([a, b], [w, w]), angle: angOf(sub(b, a)) + Math.PI / 2 }) } as Stitch);
    };
    switch (hold) {
      case 'stick': {
        const g: P2 = [armN.hand[0] + 0.045, 0.0];
        stick(add(armN.hand, [-0.004, 0.035]), g, 0.016, W.oak, 'stick');
        holdTip = g;
        break;
      }
      case 'pole': {
        const x = armN.hand[0] + 0.004;
        stick([x, 0.03], [x, armN.hand[1] + 0.42], 0.016, W.oak, 'pole');
        holdTip = [x, armN.hand[1] + 0.42];
        break;
      }
      case 'pen':
        stick(at(0.0, 0.0), at(0.03, -0.045), 0.009, W.walnut, 'pen');
        holdTip = at(0.03, -0.045);
        break;
      case 'dart':
        stick(at(0.0, 0.0), at(0.06, 0.0), 0.008, W.walnut, 'dart');
        pushProp({ kind: o.ink ? 'ink' : 'stem', color: o.ink ? W.ink : W.madder, id: `${id}.dart.flight`, path: [at(-0.004, 0.01), at(0.006, 0.0), at(-0.004, -0.01)] } as Stitch);
        holdTip = at(0.06, 0);
        break;
      case 'racket': {
        const tip = at(0.0, 0.0);
        const head = add(tip, mul(hd, 0.14));
        stick(tip, add(tip, mul(hd, 0.075)), 0.012, W.walnut, 'racket.handle');
        const rim = chaikin(ellipse(head, 0.045, 0.06, 12).map((p) => add(head, rot(sub(p, head), angOf(hd) - Math.PI / 2))), 1);
        pushProp({ kind: o.ink ? 'ink' : 'stem', color: o.ink ? W.ink : W.walnut, id: `${id}.racket.rim`, path: rim, closed: true } as Stitch);
        if (!o.ink) for (let k = -2; k <= 2; k++) pushProp({ kind: 'running', color: W.buff, id: `${id}.racket.string`, path: [add(head, add(mul(hn, k * 0.016), mul(hd, -0.05))), add(head, add(mul(hn, k * 0.016), mul(hd, 0.05)))] });
        holdTip = head;
        break;
      }
      case 'pint': {
        const g = at(0.01, 0.0);
        const glass = chaikin([add(g, [-0.022, -0.035]), add(g, [0.022, -0.035]), add(g, [0.026, 0.035]), add(g, [-0.026, 0.035])], 1);
        if (!o.outlineOnly && !o.ink) pushProp({ kind: 'laid', color: W.weld, id: `${id}.pint.fill`, poly: glass, angle: Math.PI / 2 });
        if (!o.outlineOnly && !o.ink) pushProp({ kind: 'satin', color: W.linen, id: `${id}.pint.head`, poly: chaikin([add(g, [-0.026, 0.026]), add(g, [0.026, 0.026]), add(g, [0.03, 0.045]), add(g, [-0.03, 0.045])], 1), angle: 0 });
        pushProp({ kind: o.ink ? 'ink' : 'stem', color: o.ink ? W.ink : W.walnut, id: `${id}.pint.line`, path: glass, closed: true } as Stitch);
        holdTip = add(g, [0, 0.045]);
        break;
      }
      case 'book':
      case 'paper':
      case 'clipboard': {
        const c0 = add(armN.hand, [0.005, 0.02]);
        const w = hold === 'book' ? 0.09 : 0.075, h = hold === 'book' ? 0.065 : 0.085;
        const tilt = hold === 'book' ? 0.5 : 0.25;
        const q = [add(c0, rot([-w / 2, -h / 2], tilt)), add(c0, rot([w / 2, -h / 2], tilt)), add(c0, rot([w / 2, h / 2], tilt)), add(c0, rot([-w / 2, h / 2], tilt))] as P2[];
        const col = hold === 'book' ? W.madderDeep : hold === 'clipboard' ? W.oak : W.linen;
        if (!o.outlineOnly && !o.ink) pushProp({ kind: 'laid', color: col, id: `${id}.${hold}.fill`, poly: q, angle: tilt });
        pushProp({ kind: o.ink ? 'ink' : 'stem', color: o.ink ? W.ink : W.walnut, id: `${id}.${hold}.line`, path: q, closed: true } as Stitch);
        if (hold === 'book') pushProp({ kind: o.ink ? 'ink' : 'split', color: o.ink ? W.ink : W.walnut, id: `${id}.book.spine`, path: [mix(q[0], q[1], 0.5), mix(q[3], q[2], 0.5)] } as Stitch);
        else for (let k = 1; k <= 3; k++) pushProp({ kind: o.ink ? 'ink' : 'running', color: o.ink ? W.ink : W.ash, id: `${id}.${hold}.lines`, path: [mix(mix(q[0], q[3], k / 4.5 + 0.1), mix(q[1], q[2], k / 4.5 + 0.1), 0.15), mix(mix(q[0], q[3], k / 4.5 + 0.1), mix(q[1], q[2], k / 4.5 + 0.1), 0.85)] } as Stitch);
        holdTip = q[2];
        break;
      }
    }
  }

  // ---- stitch it, back to front: far leg, far arm, near leg, tunic, near arm, neck and head, hair, hat, eye
  const lF = leg(far), lN = leg(near, P.kneel);
  const longHem = R.hem === 'long' && !seated;
  if (!longHem || true) {
    fill('legFar', lF.poly, R.farLeg, far.shinA + Math.PI / 2);
    outline('legFar', lF.poly);
    satin('shoeFar', lF.shoe, R.shoe);
  }
  const fArm = arm(armF);
  fill('armFar', fArm, R.farSleeve, armF.foreA + Math.PI / 2);
  outline('armFar', fArm);
  const hF = hand(armF, P.farHand ?? 'grip');
  if (o.skin) fill('handFar', hF.poly, o.skin, 0.4);
  outline('handFar', hF.poly);
  fill('legNear', lN.poly, R.leg, near.shinA + Math.PI / 2);
  outline('legNear', lN.poly);
  satin('shoeNear', lN.shoe, R.shoe);
  fill('tunic', tunic, R.tunic, Math.PI / 2 + lean * 0.5);
  // the tunic's far third worked in a deeper dye, and its folds stem-stitched in: the cloth has weight
  if (!simple && !o.outlineOnly && !o.ink) {
    const backPanel = chaikin([T([-0.032, B.spine + 0.002]), T([-0.072, B.spine - 0.02]), T([-0.086, 0.24]), T([-0.078, 0.13]), waistB, ...(seated ? [[hip[0] - 0.09, hip[1] + 0.01] as P2] : [add(waistB, [-0.02 + (back + 0.1) * 0.3, -0.06]), hemBack, [mix(hemFront, hemBack, 0.72)[0], hemY - 0.004] as P2, mix(waistB, waistF, 0.3)]), T([-0.03, 0.16])], 1);
    push({ kind: 'laid', color: shadeWool(R.tunic, 0.72), id: `${id}.tunic.shade`, poly: backPanel, angle: Math.PI / 2 + lean * 0.5 });
  }
  outline('tunic', tunic);
  if (!simple && !o.ink && !o.outlineOnly) {
    const fold = luma(R.tunic) < 0.2 ? shadeWool(R.tunic, 1.9) : shadeWool(R.tunic, 0.5);
    if (!seated) {
      const fx = [0.3, 0.55, 0.78];
      for (let k = 0; k < fx.length; k++) {
        const top = mix(waistB, waistF, fx[k]);
        const bot: P2 = [mix(hemBack, hemFront, fx[k] + (k - 1) * 0.04)[0], hemY + 0.012 + (k % 2) * 0.012];
        push({ kind: 'split', color: fold, id: `${id}.fold.${k}`, path: chaikin([add(top, [0, -0.012]), add(mix(top, bot, 0.5), [(k - 1) * 0.006, 0]), bot], 1, false) });
      }
    }
    push({ kind: 'split', color: fold, id: `${id}.fold.chest`, path: chaikin([T([0.075, 0.2]), T([0.03, 0.17]), T([-0.02, 0.2])], 1, false) });
  }
  if (!simple && R.belt && !o.ink) push({ kind: 'stem', color: R.belt, id: `${id}.belt`, path: [mix(waistB, waistF, 0.02), mix(waistB, waistF, 0.98)] });
  if (!simple && R.tie && !o.ink) push({ kind: 'split', color: R.tie, id: `${id}.tie`, path: [T([0.048, B.spine - 0.012]), T([0.06, 0.16])] });
  // the Bayeux's contrasting bands: at the hem, the neck (and the cuffs, below); tunics and dresses, not suits
  const band = R.band === 'none' ? null : R.band ?? (R.hem === 'coat' ? null : R.tunic === W.weld ? W.madder : R.tunic === W.madder || R.tunic === W.madderDeep ? W.weld : W.buff);
  if (!simple && band && !o.ink && !seated) {
    const hb = 0.028;
    push({ kind: 'stem', color: band, id: `${id}.band.hem`, path: chaikin([add(hemBack, [0.012, hb]), [mix(hemFront, hemBack, 0.5)[0], hemY + hb - 0.004], add(hemFront, [-0.014, hb + 0.004])], 2, false) });
    push({ kind: 'split', color: band, id: `${id}.band.neck`, path: [T([-0.03, B.spine - 0.012]), T([0.0, B.spine - 0.03]), T([0.036, B.spine - 0.014])] });
    const dots: P2[] = [];
    for (let k = 1; k <= 7; k++) dots.push([mix(hemBack, hemFront, k / 8)[0], hemY + 0.018]);
    push({ kind: 'knot', color: band, id: `${id}.band.dots`, at: dots, size: 0.0026 });
  }
  if (o.skin) {
    fill('neck', neckPoly, o.skin, 0.4);
    fill('head', headPoly, o.skin, 0.4);
  }
  outline('neck', neckPoly, true);
  outline('head', headPoly, true);
  const hp = hairPoly();
  if (hp && R.hat !== 'helmet' && R.hat !== 'kerchief') {
    fill('hair', hp, R.hair, Math.PI * 0.25);
    outline('hair', hp, true, line, 'split');
  }
  if (bunPoly) {
    fill('bun', bunPoly, R.hair, 0.6);
    outline('bun', bunPoly, true, line, 'split');
  }
  const hat = hatPoly();
  if (hat) {
    fill('hat', hat.poly, R.hatColor, 0);
    outline('hat', hat.poly);
    if (hat.detail && !simple && !o.ink) push({ kind: 'split', color: R.hat === 'police' ? W.weld : line, id: `${id}.hat.band`, path: hat.detail });
  }
  // sweep 9 (critic 19 #3): on a small figure (FACE.small) the eye's knot shrinks with its height and the brow is left
  // out: at the full 3.5 mm knot under a brow of thread as thick as at full size, the last panel's people (5.6 cm) and
  // Panel 2's voices (6.4 cm) read as wearing sunglasses
  const small = H < FACE.small;
  if (!simple) push({ kind: o.ink ? 'ink' : 'knot', color: o.ink ? W.ink : line, id: `${id}.eye`, ...(o.ink ? { path: [eye, add(eye, [0.002, 0.002])] } : { at: [eye], size: small ? Math.max(FACE.eyeMin, FACE.eye * H / FACE.full) : FACE.eye }) } as Stitch);
  if (!simple && !o.ink && !o.outlineOnly) {
    if (!small) push({ kind: 'split', color: line, id: `${id}.brow`, path: [H2([0.32, 0.3]), H2([0.62, 0.34]), H2([0.86, 0.26])] });
    push({ kind: 'split', color: line, id: `${id}.mouth`, path: P.open ? [H2([0.62, -0.46]), H2([0.98, -0.5])] : [H2([0.66, -0.56]), H2([0.84, -0.52]), H2([1.0, -0.52])] });
    if (!P.lie) push({ kind: 'knot', color: W.madder, id: `${id}.cheek`, at: [H2([0.42, -0.26])], size: Math.max(0.0009, 0.0032 * Math.min(1, H / 0.2)) });
    if (hp && R.hat !== 'helmet' && R.hat !== 'kerchief' && R.hairStyle !== 'bald') {
      const strand = luma(R.hair) < 0.2 ? shadeWool(R.hair, 1.9) : shadeWool(R.hair, 0.55);
      for (let k = 0; k < 3; k++) push({ kind: 'split', color: strand, id: `${id}.hair.strand`, path: chaikin([H2([-0.82 + k * 0.26, 0.72 - k * 0.04]), H2([-0.5 + k * 0.28, 0.82 + k * 0.03]), H2([-0.18 + k * 0.3, 0.74 + k * 0.03])], 1, false) });
    }
    if (R.beard) {
      const beard = chaikin([H2([0.98, -0.46]), H2([1.06, -0.66]), H2([0.92, -1.08]), H2([0.42, -1.26]), H2([-0.12, -1.02]), H2([-0.24, -0.62]), H2([0.2, -0.56]), H2([0.56, -0.62])], 1);
      push({ kind: 'laid', color: R.hair, id: `${id}.beard.fill`, poly: beard, angle: 1.2 });
      push({ kind: 'split', color: line, id: `${id}.beard.line`, path: beard, closed: true });
    }
  }
  // near arm over the tunic, the held prop between arm and hand
  const nArm = arm(armN);
  fill('armNear', nArm, R.sleeve ?? R.tunic, armN.foreA + Math.PI / 2);
  outline('armNear', nArm);
  if (!simple && band && !o.ink) {
    // a cuff band across the near forearm, just short of the hand
    const d = dirA(armN.foreA), n = perp(d);
    const c = add(armN.hand, mul(d, -0.022));
    push({ kind: 'stem', color: band, id: `${id}.band.cuff`, path: [add(c, mul(n, 0.021)), add(c, mul(n, -0.021))] });
  }
  items.push(...propItems);
  const hN = hand(armN, P.hand ?? 'grip', P.handA);
  if (o.skin) fill('handNear', hN.poly, o.skin, 0.4);
  outline('handNear', hN.poly);
  // (a small figure's hand is its outline round the skin: finger lines in thread at full thickness filled it dark, a mitt)
  if (!simple && !o.ink && !small) for (const f of [...hN.fingers, ...hF.fingers]) push({ kind: 'split', color: line, id: `${id}.fingers`, path: f });

  // ---- to plan space: lie down if dead, face the way asked, scale to height
  const face = o.facing ?? 1;
  const lie = P.lie ?? false;
  const toPlan = (p: P2): P2 => {
    let q = p;
    if (lie) q = rot([q[0], q[1]], Math.PI / 2), (q = [q[0] + 0.0, q[1] + 0.07]);
    return [q[0] * H * face, q[1] * H];
  };
  const out = place({ items }, { scale: 1 }).items.map((it): Stitch => {
    // our own transform (place() can't do the lie rotation + facing + unit scale in one)
    switch (it.kind) {
      case 'laid':
      case 'satin':
        return { ...it, poly: it.poly.map(toPlan), angle: it.angle === undefined ? undefined : face < 0 ? Math.PI - (it.angle + (lie ? Math.PI / 2 : 0)) : it.angle + (lie ? Math.PI / 2 : 0) };
      case 'knot':
        return { ...it, at: it.at.map(toPlan) };
      case 'cross':
        return { ...it, cells: it.cells.map(toPlan) };
      case 'text':
        return it;
      default:
        return { ...it, path: it.path.map(toPlan) };
    }
  });
  const plan: StitchPlan = { items: out };
  return {
    items: plan.items,
    anchors: {
      mouth: toPlan(mouth),
      eye: toPlan(eye),
      head: toPlan(hc),
      top: toPlan(hat ? (R.hat === 'police' ? H2([0, 1.86]) : R.hat === 'fedora' ? H2([-0.1, 1.48]) : H2([0, 1.3])) : top),
      hand: toPlan(armN.hand),
      farHand: toPlan(armF.hand),
      feet: toPlan([0, 0]),
      hip: toPlan(hip),
      holdTip: holdTip ? toPlan(holdTip) : undefined,
    },
    bounds: planBounds(plan),
  };
}

// ---------------------------------------------------------------- banderoles (speech scrolls)
export interface BanderoleOpts {
  text: string;
  /** where the scroll's tail starts: a mouth or a hand anchor (plan space) */
  from?: P2;
  /** the scroll's centre */
  at: P2;
  /** the scroll's length and height (metres) */
  w: number;
  h: number;
  id?: string;
  /** outline wool */
  color?: string;
  /** the words' wool */
  ink?: string;
  /** a laid fill under the words (default none: the linen shows) */
  fill?: string;
  /** 'gilt' couches the words and the outline in gold */
  style?: 'stem' | 'gilt';
  /** how much the scroll waves and its ends curl (0..1.5) */
  curl?: number;
  /** tilt (radians) */
  tilt?: number;
  /** the tail's wool (default the outline's) */
  tail?: string;
  /** the scroll's ends turn back to the left side (the speaker is to the right of the scroll) */
  mirror?: boolean;
}

/** a speech scroll with fitted stitched words, its tail from the speaker (ids .tail, .scroll(.fill, .ends), .text) */
export function banderole(o: BanderoleOpts): StitchPlan {
  const id = o.id ?? 'scroll';
  const col = o.color ?? W.walnut;
  const ink = o.ink ?? W.walnut;
  const gold = o.style === 'gilt';
  const cu = o.curl ?? 1;
  const items: Stitch[] = [];
  const { w, h } = o;
  const tilt = o.tilt ?? 0;
  const C = o.at;
  const P = (x: number, y: number): P2 => add(C, rot([x, y], tilt));
  // the ribbon: top and bottom edges wave together; the ends turn over in a small curl
  const n = 14;
  const wave = (u: number) => Math.sin(u * Math.PI * 1.5 + 0.3) * h * 0.14 * cu;
  const topE: P2[] = [], botE: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = -w / 2 + u * w;
    topE.push(P(x, h / 2 + wave(u)));
    botE.push(P(x, -h / 2 + wave(u)));
  }
  const body = [...topE, ...botE.reverse()];
  // swallowtail ends turned back
  const endL: P2[] = [P(-w / 2, h / 2 + wave(0)), P(-w / 2 - h * 0.55, h * 0.5 + wave(0) - h * 0.15), P(-w / 2 - h * 0.32, wave(0)), P(-w / 2 - h * 0.55, -h * 0.5 + wave(0) - h * 0.15), P(-w / 2, -h / 2 + wave(0))];
  const endR: P2[] = [P(w / 2, h / 2 + wave(1)), P(w / 2 + h * 0.55, h * 0.5 + wave(1) + h * 0.12), P(w / 2 + h * 0.32, wave(1)), P(w / 2 + h * 0.55, -h * 0.5 + wave(1) + h * 0.12), P(w / 2, -h / 2 + wave(1))];
  // the tail from the speaker to the nearer end
  if (o.from) {
    const nearL = Math.hypot(o.from[0] - (C[0] - w / 2), o.from[1] - C[1]) < Math.hypot(o.from[0] - (C[0] + w / 2), o.from[1] - C[1]);
    const end = nearL ? P(-w / 2 - h * 0.1, -h * 0.2 + wave(0)) : P(w / 2 + h * 0.1, -h * 0.2 + wave(1));
    const mid = add(mix(o.from, end, 0.5), [0, h * 0.35]);
    items.push({ kind: gold ? 'gilt' : 'stem', color: gold ? W.gold : o.tail ?? col, id: `${id}.tail`, path: chaikin([o.from, mid, end], 2, false) });
  }
  if (o.fill) items.push({ kind: 'laid', color: o.fill, id: `${id}.scroll.fill`, poly: body, angle: tilt });
  items.push({ kind: gold ? 'gilt' : 'stem', color: gold ? W.gold : col, id: `${id}.scroll`, path: chaikin(body, 1), closed: true });
  items.push({ kind: gold ? 'gilt' : 'stem', color: gold ? W.gold : col, id: `${id}.scroll.ends`, path: chaikin(endL, 1, false) });
  items.push({ kind: gold ? 'gilt' : 'stem', color: gold ? W.gold : col, id: `${id}.scroll.ends`, path: chaikin(endR, 1, false) });
  // the words, fitted into the ribbon (the kit lays them out with fit.ts)
  const tb = { x: C[0] - w / 2 + h * 0.15, y: C[1] - h / 2 + h * 0.16, w: w - h * 0.3, h: h * 0.68 };
  items.push({ kind: 'text', color: gold ? W.gold : ink, id: `${id}.text`, text: o.text, box: tb, style: gold ? 'gilt' : 'stem', align: 'center', valign: 'middle', maxCap: h * 0.52 });
  return { items };
}

// ---------------------------------------------------------------- the stitched flipbook
/** n copies of a plan a step apart (each made by fn(k)); ids are left as fn gives them */
export function flipbook(n: number, step: P2, fn: (k: number) => StitchPlan): StitchPlan {
  return merge(...Array.from({ length: n }, (_, k) => place(fn(k), { at: mul(step, k) })));
}

// ---------------------------------------------------------------- props
/** a stem-stitch outline + laid fill of one closed shape */
function shape(id: string, poly: P2[], fillCol: string | null, lineCol: string, angle = 0, couch?: string): Stitch[] {
  const out: Stitch[] = [];
  if (fillCol) out.push({ kind: 'laid', color: fillCol, id: `${id}.fill`, poly, angle, couch });
  out.push({ kind: 'stem', color: lineCol, id: `${id}.line`, path: poly, closed: true });
  return out;
}

/** a torn edge: a zigzag between two points (for the parting plane) */
function torn(a: P2, b: P2, teeth: number, amp: number, seed: number): P2[] {
  const r = rng(seed);
  const d = sub(b, a), nn = perp(nrm(d));
  const out: P2[] = [a];
  for (let i = 1; i < teeth; i++) out.push(add(add(a, mul(d, i / teeth)), mul(nn, (i % 2 ? 1 : -1) * amp * (0.5 + r()))));
  out.push(b);
  return out;
}

/** loose thread ends curling off a torn edge (stem stitch) */
function looseEnds(edge: P2[], dirOut: P2, lenM: number, count: number, color: string, id: string, seed: number): Stitch[] {
  const r = rng(seed);
  const out: Stitch[] = [];
  for (let k = 0; k < count; k++) {
    const a = edge[Math.floor(((k + 0.5) / count) * (edge.length - 1))];
    const pts: P2[] = [a];
    let d = nrm(add(dirOut, [(r() - 0.5) * 0.6, (r() - 0.5) * 0.6]));
    let p = a;
    const L = lenM * (0.5 + r());
    const curl = (r() < 0.5 ? 1 : -1) * (2.4 + r() * 2);
    for (let i = 1; i <= 9; i++) {
      d = rot(d, (curl * (i / 9) * 0.5) / 3);
      p = add(p, mul(d, L / 9));
      pts.push(p);
    }
    out.push({ kind: 'stem', color, id, path: pts });
  }
  return out;
}

export interface AirlinerOpts {
  /** nose-to-tail length (m) */
  len?: number;
  /** 0 whole .. 1 apart: the tail section comes away behind the wing */
  gap?: number;
  id?: string;
  body?: string;
  tail?: string;
  line?: string;
}

/**
 * A twin-jet airliner in profile, flying east (a DC-9: a slim body, two engines on the tail, a T-tail),
 * in the Bayeux idiom: laid wool body, stem outlines, its windows French knots. `gap` parts it behind
 * the wing: the tail section turns away and drops back, both edges torn, loose threads curling.
 * Origin: under the wing root, on the fuselage's belly line. ids: .front.* .tail.* .cut.*
 */
export function airliner(o: AirlinerOpts = {}): StitchPlan {
  const L = o.len ?? 0.42;
  const id = o.id ?? 'plane';
  const g = Math.max(0, Math.min(1, o.gap ?? 0));
  const body = o.body ?? W.buff, fin = o.tail ?? W.madder, line = o.line ?? W.walnut;
  const U = (x: number, y: number): P2 => [(x - 0.5) * L, y * L]; // units of L, x 0 tail .. 1 nose
  const cut = 0.4; // the parting line (behind the wing)
  // the fuselage outline, split in two at `cut`
  const top = (x: number) => (x > 0.9 ? 0.085 - 0.05 * Math.pow((x - 0.9) / 0.1, 1.6) : x < 0.12 ? 0.068 + 0.017 * (x / 0.12) : 0.085);
  const bot = (x: number) => (x > 0.93 ? 0.035 * Math.pow((x - 0.93) / 0.07, 1.3) : x < 0.3 ? 0.06 * Math.pow((0.3 - x) / 0.3, 1.5) : 0);
  const outlineRange = (x0: number, x1: number, n: number) => {
    const t: P2[] = [], b: P2[] = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      t.push(U(x, top(x)));
      b.push(U(x, bot(x)));
    }
    return { t, b };
  };
  const tornCut = (side: number) => torn(U(cut, top(cut)), U(cut, bot(cut)), 7, 0.012 * L * (g > 0 ? 1 : 0), 31 + side);
  // FRONT: nose to the cut (with the wing and windows)
  const fr = outlineRange(cut, 1.0, 26);
  const frontPoly = g > 0 ? [...fr.t, ...fr.b.slice().reverse(), ...tornCut(0).slice(1, -1).reverse()] : null;
  // TAIL: tail cone to the cut (with the fin, the stabiliser, the engines)
  const tr = outlineRange(0.0, cut, 14);
  const tailBody = g > 0 ? [...tr.t, ...tornCut(1).slice(1, -1), ...tr.b.slice().reverse()] : null;
  const whole = outlineRange(0.0, 1.0, 40);
  const wholePoly = [...whole.t, ...whole.b.slice().reverse()];
  const finPoly = [U(0.2, 0.085), U(0.115, 0.25), U(0.05, 0.252), U(0.03, 0.083)];
  const stabPoly = [U(0.135, 0.25), U(0.03, 0.268), U(-0.01, 0.262), U(0.02, 0.246), U(0.11, 0.242)];
  const engine = chaikin([U(0.17, 0.068), U(0.3, 0.064), U(0.31, 0.083), U(0.3, 0.102), U(0.17, 0.098), U(0.16, 0.083)], 2);
  const pylon = [U(0.22, 0.085), U(0.26, 0.085), U(0.27, 0.07), U(0.21, 0.07)];
  const wing = chaikin([U(0.6, 0.012), U(0.48, 0.006), U(0.36, -0.03), U(0.33, -0.04), U(0.37, -0.042), U(0.58, -0.006)], 1);
  const windows: P2[] = [];
  for (let x = 0.42; x < 0.87; x += 0.024) windows.push(U(x, 0.058));
  const tailWindows: P2[] = [];
  for (let x = 0.33; x < cut - 0.005; x += 0.024) tailWindows.push(U(x, 0.058));
  const cockpit = [U(0.925, 0.07), U(0.955, 0.066), U(0.952, 0.058), U(0.922, 0.06)];
  const door = [U(0.885, 0.012), U(0.905, 0.012), U(0.905, 0.07), U(0.885, 0.07)];
  const cheat = (x0: number, x1: number): P2[] => {
    const out: P2[] = [];
    for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / 12) out.push(U(x, 0.044));
    return out;
  };

  const itemsF: Stitch[] = [], itemsT: Stitch[] = [];
  if (g <= 0) {
    // whole: one outline
    itemsF.push(...shape(`${id}.front.wing`, wing, W.woadPale, line, -0.3));
    itemsF.push(...shape(`${id}.front.body`, wholePoly, body, line, 0));
    itemsF.push({ kind: 'stem', color: W.woad, id: `${id}.front.cheat`, path: cheat(0.12, 0.96) });
    itemsF.push({ kind: 'knot', color: W.walnut, id: `${id}.front.windows`, at: [...tailWindows, ...windows], size: 0.003 });
    itemsF.push(...shape(`${id}.front.cockpit`, cockpit, W.woad, line, 0));
    itemsF.push({ kind: 'split', color: line, id: `${id}.front.door`, path: door, closed: true });
    itemsT.push(...shape(`${id}.tail.fin`, finPoly, fin, line, 1.2));
    itemsT.push(...shape(`${id}.tail.stab`, stabPoly, fin, line, 0));
    itemsT.push(...shape(`${id}.tail.pylon`, pylon, W.ash, line, 1.57));
    itemsT.push(...shape(`${id}.tail.engine`, engine, W.ash, line, 0));
    itemsT.push({ kind: 'split', color: line, id: `${id}.tail.intake`, path: [U(0.295, 0.068), U(0.295, 0.098)] });
    return { items: [...itemsT.slice(0, 4), ...itemsF, ...itemsT.slice(4)] };
  }
  itemsF.push(...shape(`${id}.front.wing`, wing, W.woadPale, line, -0.3));
  itemsF.push(...shape(`${id}.front.body`, frontPoly!, body, line, 0));
  itemsF.push({ kind: 'stem', color: W.woad, id: `${id}.front.cheat`, path: cheat(cut + 0.01, 0.96) });
  itemsF.push({ kind: 'knot', color: W.walnut, id: `${id}.front.windows`, at: windows, size: 0.003 });
  itemsF.push(...shape(`${id}.front.cockpit`, cockpit, W.woad, line, 0));
  itemsF.push({ kind: 'split', color: line, id: `${id}.front.door`, path: door, closed: true });
  itemsT.push(...shape(`${id}.tail.fin`, finPoly, fin, line, 1.2));
  itemsT.push(...shape(`${id}.tail.stab`, stabPoly, fin, line, 0));
  itemsT.push(...shape(`${id}.tail.body`, tailBody!, body, line, 0));
  itemsT.push({ kind: 'stem', color: W.woad, id: `${id}.tail.cheat`, path: cheat(0.12, cut - 0.01) });
  itemsT.push({ kind: 'knot', color: W.walnut, id: `${id}.tail.windows`, at: tailWindows, size: 0.003 });
  itemsT.push(...shape(`${id}.tail.pylon`, pylon, W.ash, line, 1.57));
  itemsT.push(...shape(`${id}.tail.engine`, engine, W.ash, line, 0));
  itemsT.push({ kind: 'split', color: line, id: `${id}.tail.intake`, path: [U(0.295, 0.068), U(0.295, 0.098)] });
  // loose threads where it parted
  const cF = tornCut(0), cT = tornCut(1);
  itemsF.push(...looseEnds(cF, [-1, -0.2], 0.03 * L * (0.4 + g), 4, line, `${id}.cut.front`, 5));
  itemsT.push(...looseEnds(cT, [1, 0.1], 0.03 * L * (0.4 + g), 3, line, `${id}.cut.tail`, 9));
  // the parting: the tail turns away and drops back; the front dips its nose
  const pivot = U(cut, 0.04);
  const front = place({ items: itemsF }, { at: add(pivot, [0.02 * L * g, -0.02 * L * g]), rot: -0.12 * g });
  const tail = place({ items: itemsT }, { at: add(pivot, [-0.12 * L * g, -0.16 * L * g]), rot: 0.55 * g });
  const pre = (p: StitchPlan) => place(p, { at: mul(pivot, -1) });
  return merge(place(pre(tail), {}), place(pre(front), {}));
}

/** the cabin section that fell (nose lost, torn front and back, threads trailing); origin at its centre.
 *  `tall`: its height as a share of its length (0.22). `panes`: its windows as a row of small glazed panes (pale woad
 *  satin, outlined) instead of knots, so it reads as a piece of an airliner at a step back (sweep 10 round 4) */
export function fuselage(o: { len?: number; id?: string; body?: string; line?: string; seed?: number; tall?: number; panes?: boolean } = {}): StitchPlan {
  const L = o.len ?? 0.26;
  const id = o.id ?? 'fuselage';
  const body = o.body ?? W.buff, line = o.line ?? W.walnut;
  const hh = L * (o.tall ?? 0.22);
  const a = torn([L / 2, hh / 2], [L / 2, -hh / 2], 6, L * 0.02, (o.seed ?? 0) + 3);
  const b = torn([-L / 2, -hh / 2], [-L / 2, hh / 2], 6, L * 0.02, (o.seed ?? 0) + 4);
  const poly = [[-L / 2, hh / 2] as P2, ...a, ...b.slice(0, -1)];
  const items: Stitch[] = [...shape(`${id}.body`, poly, body, line, 0)];
  if (o.panes) {
    // a row of cabin windows over the cheat line
    const n = 5, pw = L * 0.068, ph = hh * 0.3, y0 = hh * 0.02;
    for (let i = 0; i < n; i++) {
      const x = -L * 0.36 + (L * 0.72 * i) / (n - 1);
      const pane: P2[] = [[x - pw / 2, y0], [x + pw / 2, y0], [x + pw / 2, y0 + ph], [x - pw / 2, y0 + ph]];
      items.push({ kind: 'satin', color: W.woadPale, id: `${id}.pane.fill`, poly: pane, angle: Math.PI / 2 });
      items.push({ kind: 'split', color: line, id: `${id}.pane.line`, path: pane, closed: true });
    }
    items.push({ kind: 'stem', color: W.madder, id: `${id}.cheat`, path: [[-L / 2 + 0.004, -hh * 0.2], [L / 2 - 0.004, -hh * 0.2]] });
  } else {
    const win: P2[] = [];
    for (let x = -L / 2 + L * 0.08; x < L / 2 - L * 0.05; x += L * 0.07) win.push([x, hh * 0.15]);
    items.push({ kind: 'stem', color: W.woad, id: `${id}.cheat`, path: [[-L / 2 + 0.004, -hh * 0.12], [L / 2 - 0.004, -hh * 0.12]] });
    items.push({ kind: 'knot', color: W.walnut, id: `${id}.windows`, at: win, size: 0.003 });
  }
  items.push(...looseEnds(a, [1, 0], L * 0.07, 3, line, `${id}.threads`, 11));
  items.push(...looseEnds(b, [-1, 0], L * 0.08, 4, line, `${id}.threads`, 13));
  return { items };
}

/** a cloud band in the idiom: scalloped top, flatter base, laid-and-couched fill, stem edge; origin at its base centre */
export function cloud(o: { w: number; h: number; seed?: number; id?: string; color?: string; line?: string; couch?: string }): StitchPlan {
  const r = rng((o.seed ?? 0) + 41);
  const id = o.id ?? 'cloud';
  const { w, h } = o;
  const n = 4 + Math.floor(r() * 3);
  const pts: P2[] = [[w / 2, h * 0.12]];
  // scallops across the top, right to left
  for (let i = 0; i < n; i++) {
    const x0 = w / 2 - (w * i) / n, x1 = w / 2 - (w * (i + 1)) / n;
    const peak = h * (0.55 + 0.45 * Math.sin(((i + 0.5) / n) * Math.PI)) * (0.8 + r() * 0.3);
    const c: P2 = [(x0 + x1) / 2, peak * 0.55];
    pts.push(...arc(c, (x0 - x1) / 2, peak * 0.5, 0, Math.PI, 7).slice(1));
  }
  pts.push([-w / 2, h * 0.12], [-w / 2 + w * 0.06, 0], [w / 2 - w * 0.06, 0]);
  const poly = chaikin(pts, 1);
  const items: Stitch[] = [{ kind: 'laid', color: o.color ?? W.woadPale, id: `${id}.fill`, poly, angle: 0, couch: o.couch ?? W.linen }, { kind: 'stem', color: o.line ?? W.woad, id: `${id}.line`, path: poly, closed: true }];
  // an inner scallop line or two (the Bayeux draws its fills in bands)
  for (let k = 1; k <= 2; k++) {
    const yk = h * 0.18 * k;
    const ln: P2[] = [];
    for (let i = 0; i <= 16; i++) {
      const x = -w / 2 + w * 0.12 + (w * 0.76 * i) / 16;
      ln.push([x, yk + Math.abs(Math.sin((i / 16) * Math.PI * (n - 1))) * h * 0.08]);
    }
    items.push({ kind: 'split', color: o.line ?? W.woad, id: `${id}.band`, path: ln });
  }
  return { items };
}

/** the sea in the Bayeux idiom: rows of wavy stem lines that curl at their crests; origin bottom-left */
export function waves(o: { w: number; h: number; rows?: number; id?: string; colors?: string[]; seed?: number }): StitchPlan {
  const rows = o.rows ?? 4;
  const id = o.id ?? 'sea';
  const cols = o.colors ?? [W.woad, W.woadPale];
  const r = rng((o.seed ?? 0) + 5);
  const items: Stitch[] = [];
  const wl = o.h * 0.9; // wavelength
  for (let k = 0; k < rows; k++) {
    const y = (o.h * (k + 0.5)) / rows;
    const amp = (o.h / rows) * 0.28;
    const ph = r() * Math.PI * 2;
    const pts: P2[] = [];
    for (let x = 0; x <= o.w + 1e-6; x += o.w / 80) pts.push([x, y + Math.sin((x / wl) * Math.PI * 2 + ph + k) * amp]);
    items.push({ kind: 'stem', color: cols[k % cols.length], id: `${id}.row${k}`, path: pts });
    // a curl at each crest
    for (let x = ((((Math.PI / 2 - ph - k) / (Math.PI * 2)) * wl) % wl + wl) % wl; x < o.w - wl * 0.2; x += wl) {
      const c: P2 = [x + wl * 0.08, y + amp * 0.55];
      const sp: P2[] = [];
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * 0.5 - (i / 8) * Math.PI * 1.5;
        const rr = amp * 0.75 * (1 - i / 12);
        sp.push([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr]);
      }
      items.push({ kind: 'split', color: cols[k % cols.length], id: `${id}.curl${k}`, path: sp });
    }
  }
  return { items };
}

// ---------------------------------------------------------------- props: the sea war (C's v3; B's Panel 1 ship)
/** a filled shape's items with a chosen stitch for the fill */
function solid(id: string, poly: P2[], col: string, line: string, angle = 0, kind: 'laid' | 'satin' = 'laid', couch?: string): Stitch[] {
  return [{ kind, color: col, id: `${id}.fill`, poly, angle, couch } as Stitch, { kind: 'stem', color: line, id: `${id}.line`, path: poly, closed: true }];
}
/** a horizontal capsule (rounded rectangle) centred at c */
function capsule(c: P2, w: number, h: number, n = 6): P2[] {
  const r = h / 2;
  return [...arc([c[0] + w / 2 - r, c[1]], r, r, -Math.PI / 2, Math.PI / 2, n), ...arc([c[0] - w / 2 + r, c[1]], r, r, Math.PI / 2, Math.PI * 1.5, n)];
}
const rectP = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

export interface PropPlan extends StitchPlan {
  /** named points (plan space) the caller hangs things on */
  anchors: Record<string, P2>;
}

/**
 * A destroyer in profile, in the Bayeux idiom (its hull striped in bands of wool like the Norman ships, its rail
 * hung with lifebuoys where the Normans hung their shields), facing east. Origin: waterline, midships.
 * ids: .hull .band .deck .bridge .funnel .mast .gun .buoy .rack. anchors: stern (the depth-charge rack), bow, bridge.
 */
export function destroyer(o: { len?: number; id?: string; hull?: string; bands?: string[]; line?: string; stays?: boolean } = {}): PropPlan {
  const L = o.len ?? 0.5;
  const id = o.id ?? 'destroyer';
  const line = o.line ?? W.walnut;
  const bands = o.bands ?? [W.ash, W.woad, W.buff];
  const U = (x: number, y: number): P2 => [x * L, y * L];
  const items: Stitch[] = [];
  // the hull: a raised bow, a long sheer, a transom stern; below the waterline only a little shows
  const hull = chaikin([U(-0.5, 0.055), U(-0.2, 0.05), U(0.2, 0.058), U(0.5, 0.085), U(0.44, 0.0), U(0.4, -0.03), U(-0.44, -0.028), U(-0.49, 0.0)], 1);
  items.push(...solid(`${id}.hull`, hull, o.hull ?? W.ash, line, 0));
  // plank bands
  for (let k = 0; k < 3; k++) {
    const y = 0.008 + k * 0.016;
    items.push({ kind: 'stem', color: bands[k % bands.length], id: `${id}.band`, path: chaikin([U(-0.48, y + 0.002), U(-0.1, y), U(0.25, y + 0.004), U(0.44 + k * 0.012, y + 0.012)], 2, false) });
  }
  // the deck line and the superstructure
  const sup = rectP(-0.06 * L, 0.052 * L, 0.12 * L, 0.11 * L);
  items.push(...solid(`${id}.deck`, chaikin([U(-0.24, 0.05), U(-0.24, 0.075), U(0.2, 0.075), U(0.2, 0.058)], 0), W.buff, line, 0));
  items.push(...solid(`${id}.bridge`, sup, W.linenDeep, line, Math.PI / 2));
  items.push(...solid(`${id}.bridge.top`, rectP(0.04 * L, 0.11 * L, 0.115 * L, 0.135 * L), W.linenDeep, line, Math.PI / 2));
  const win: P2[] = [];
  for (let x = 0.05; x < 0.11; x += 0.014) win.push(U(x, 0.123));
  items.push({ kind: 'knot', color: W.walnut, id: `${id}.bridge.windows`, at: win, size: 0.003 });
  // the funnel (raked), its cap band
  const fun = [U(-0.12, 0.074), U(-0.05, 0.074), U(-0.07, 0.17), U(-0.135, 0.17)] as P2[];
  items.push(...solid(`${id}.funnel`, fun, W.ash, line, Math.PI / 2 - 0.2));
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.funnel.cap`, path: [U(-0.133, 0.158), U(-0.068, 0.158)] });
  // the mast and its yard
  items.push({ kind: 'stem', color: line, id: `${id}.mast`, path: [U(0.06, 0.135), U(0.055, 0.27)] });
  items.push({ kind: 'stem', color: line, id: `${id}.mast`, path: [U(0.01, 0.235), U(0.1, 0.235)] });
  if (o.stays !== false) {
    items.push({ kind: 'split', color: line, id: `${id}.mast.stay`, path: [U(0.055, 0.27), U(0.36, 0.08)] });
    items.push({ kind: 'split', color: line, id: `${id}.mast.stay`, path: [U(0.055, 0.27), U(-0.3, 0.075)] });
  }
  // guns fore and aft
  for (const [x, f] of [[0.3, 1], [-0.32, -1]] as [number, number][]) {
    const t = chaikin([U(x - 0.04, 0.075), U(x - 0.035, 0.1), U(x + 0.03, 0.1), U(x + 0.04, 0.075)], 1);
    items.push(...solid(`${id}.gun`, t, W.ash, line, 0));
    items.push({ kind: 'stem', color: line, id: `${id}.gun`, path: [U(x + 0.02 * f, 0.092), U(x + 0.11 * f, 0.105)] });
  }
  // lifebuoys along the rail, where the Bayeux ships hang their shields
  for (let x = -0.2; x <= 0.19; x += 0.06) {
    items.push({ kind: 'stem', color: W.madder, id: `${id}.buoy`, path: ellipse(U(x, 0.064), 0.008 * L * 1.6, 0.008 * L * 1.6, 10), closed: true });
  }
  // the depth-charge rack at the stern
  items.push(...solid(`${id}.rack`, rectP(-0.49 * L, 0.055 * L, -0.42 * L, 0.075 * L), W.walnut, line, Math.PI / 2, 'satin'));
  return { items, anchors: { stern: U(-0.47, 0.08), bow: U(0.5, 0.085), bridge: U(0.08, 0.135), deck: U(0, 0.075) } };
}

/** a depth charge (a drum with hoops), centred at its middle; `burst` (0..1) ash knots and a ring of short rays */
export function depthCharge(o: { r?: number; id?: string; burst?: number; seed?: number } = {}): StitchPlan {
  const r = o.r ?? 0.012;
  const id = o.id ?? 'charge';
  const b = o.burst ?? 0;
  const items: Stitch[] = [];
  if (b <= 0.5) {
    const drum = capsule([0, 0], r * 2.2, r * 1.8, 4);
    items.push(...solid(`${id}.drum`, drum, W.ash, W.walnut, Math.PI / 2, 'satin'));
    items.push({ kind: 'split', color: W.walnut, id: `${id}.hoop`, path: [[-r * 0.45, -r * 0.85], [-r * 0.45, r * 0.85]] });
    items.push({ kind: 'split', color: W.walnut, id: `${id}.hoop`, path: [[r * 0.45, -r * 0.85], [r * 0.45, r * 0.85]] });
  }
  if (b > 0) {
    const rr = rng((o.seed ?? 0) + 77);
    const R = r * (1.5 + 3 * b);
    const knots: P2[] = [];
    for (let k = 0; k < 18; k++) {
      const a = rr() * Math.PI * 2, d = R * Math.sqrt(rr());
      knots.push([Math.cos(a) * d, Math.sin(a) * d * 0.9]);
    }
    items.push({ kind: 'knot', color: W.ash, id: `${id}.burst`, at: knots, size: 0.004 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.2;
      items.push({ kind: 'stem', color: W.ash, id: `${id}.burst.ray`, path: [[Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05], [Math.cos(a) * R * 1.45, Math.sin(a) * R * 1.45]] });
    }
  }
  return { items };
}

/**
 * A torpedo (or a missile lying flat): a long body, a rounded nose, fins and a screw at the tail, facing east.
 * Origin: its centre. The nose (`.warhead`) is a separate id in its own wool, so it can be stitched on its word.
 */
export function torpedo(o: { len?: number; id?: string; body?: string; warhead?: string; line?: string } = {}): StitchPlan {
  const L = o.len ?? 0.12;
  const id = o.id ?? 'torpedo';
  const line = o.line ?? W.walnut;
  const h = L * 0.085;
  const items: Stitch[] = [];
  const body = [[-L / 2 + h * 0.4, h / 2], [L * 0.28, h / 2], [L * 0.28, -h / 2], [-L / 2 + h * 0.4, -h / 2], [-L / 2, -h * 0.25], [-L / 2, h * 0.25]] as P2[];
  items.push(...solid(`${id}.body`, body, o.body ?? W.ash, line, 0));
  const nose = chaikin([[L * 0.28, h / 2], [L * 0.42, h * 0.42], [L / 2, 0], [L * 0.42, -h * 0.42], [L * 0.28, -h / 2]], 1);
  items.push(...solid(`${id}.warhead`, nose, o.warhead ?? W.madderDeep, line, 0));
  items.push({ kind: 'stem', color: line, id: `${id}.fins`, path: [[-L / 2 + h * 0.2, h * 0.3], [-L / 2 - h * 0.2, h * 1.0], [-L / 2 + h * 0.9, h * 0.5]] });
  items.push({ kind: 'stem', color: line, id: `${id}.fins`, path: [[-L / 2 + h * 0.2, -h * 0.3], [-L / 2 - h * 0.2, -h * 1.0], [-L / 2 + h * 0.9, -h * 0.5]] });
  items.push({ kind: 'split', color: line, id: `${id}.band`, path: [[L * 0.1, h / 2], [L * 0.1, -h / 2]] });
  return { items };
}

/**
 * A submarine of 1962 in profile (a long hull, its sail with periscopes, a screw and rudder), facing east, and
 * CUT AWAY: the pressure hull's inside laid in madder wool (the panel's own red; never a warning light), with
 * bulkheads in split stitch and a deck. `h` sets the hull's height (make it fat for a big cutaway). Origin: the
 * keel, midships. anchors: tube (the bow tube's mouth: lay a torpedo there), rooms (centres of the compartments,
 * west to east: rooms.r0 … r3, each with its floor height `floor`), sail.
 * ids: .hull .inside .bulkhead .deck .sail .scope .screw .tube
 */
export function submarine(o: { len?: number; h?: number; id?: string; hull?: string; inside?: string; line?: string; cutaway?: boolean } = {}): PropPlan {
  const L = o.len ?? 0.7;
  const H = o.h ?? L * 0.16;
  const id = o.id ?? 'sub';
  const line = o.line ?? W.walnut;
  const cut = o.cutaway ?? true;
  const items: Stitch[] = [];
  // the outer hull: a long cigar with a blunt bow, the stern drawn out to the screw
  const hullPts: P2[] = [];
  const top = (u: number) => (u > 0.42 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.42) / 0.08, 2))) : u < -0.3 ? 1 - Math.pow((-0.3 - u) / 0.2, 1.6) * 0.75 : 1);
  for (let i = 0; i <= 30; i++) {
    const u = -0.5 + i / 30;
    hullPts.push([u * L, H / 2 + (H / 2) * top(u)]);
  }
  for (let i = 30; i >= 0; i--) {
    const u = -0.5 + i / 30;
    hullPts.push([u * L, H / 2 - (H / 2) * top(u) * (u < -0.3 ? 0.9 : 1)]);
  }
  const hull = chaikin(hullPts, 1);
  // the sail (conning tower) and its periscopes
  const sail = chaikin([[-0.06 * L, H * 0.9], [-0.05 * L, H * 1.55], [0.08 * L, H * 1.55], [0.12 * L, H * 1.25], [0.13 * L, H * 0.9]], 1);
  items.push(...solid(`${id}.sail`, sail, o.hull ?? W.ash, line, Math.PI / 2));
  items.push({ kind: 'stem', color: line, id: `${id}.scope`, path: [[0.0, H * 1.55], [0.0, H * 1.95], [0.02 * L, H * 1.95]] });
  items.push({ kind: 'stem', color: line, id: `${id}.scope`, path: [[0.035 * L, H * 1.55], [0.035 * L, H * 1.8]] });
  items.push(...solid(`${id}.hull`, hull, o.hull ?? W.ash, line, 0));
  // the screw and rudder at the stern
  items.push(...solid(`${id}.screw`, chaikin([[-0.5 * L, H * 0.5], [-0.53 * L, H * 0.85], [-0.545 * L, H * 0.5], [-0.53 * L, H * 0.15]], 1), W.weld, line, Math.PI / 2, 'satin'));
  items.push({ kind: 'stem', color: line, id: `${id}.rudder`, path: [[-0.47 * L, H * 0.5], [-0.49 * L, H * 1.05], [-0.43 * L, H * 0.85]] });
  const anchors: Record<string, P2> = { sail: [0.03 * L, H * 1.55], tube: [0.47 * L, H * 0.42] };
  if (cut) {
    // the inside: the pressure hull inset from the outer, laid in madder; bulkheads split it into four rooms
    const ins = 0.12;
    const inner = chaikin([[-0.38 * L, H * ins + H * 0.08], [0.4 * L, H * ins], [0.44 * L, H * 0.3], [0.44 * L, H * 0.75], [0.4 * L, H * (1 - ins)], [-0.38 * L, H * (1 - ins) - H * 0.05], [-0.42 * L, H * 0.5]], 1);
    items.push(...solid(`${id}.inside`, inner, o.inside ?? W.madder, W.madderDeep, 0, 'laid', W.madderDeep));
    const floor = H * 0.24;
    items.push({ kind: 'stem', color: W.walnut, id: `${id}.deck`, path: [[-0.39 * L, floor], [0.43 * L, floor]] });
    const walls = [-0.18, 0.02, 0.24];
    for (const x of walls) items.push({ kind: 'split', color: W.madderDeep, id: `${id}.bulkhead`, path: [[x * L, floor], [x * L, H * (1 - ins) - 0.004]] });
    const xs = [-0.38, ...walls, 0.43];
    xs.slice(0, -1).forEach((x, i) => (anchors[`r${i}`] = [((x + xs[i + 1]) / 2) * L, floor]));
    anchors.floor = [0, floor];
    // the bow tube
    items.push({ kind: 'stem', color: W.walnut, id: `${id}.tube`, path: [[0.3 * L, H * 0.34], [0.47 * L, H * 0.34]] });
    items.push({ kind: 'stem', color: W.walnut, id: `${id}.tube`, path: [[0.3 * L, H * 0.5], [0.47 * L, H * 0.5]] });
  }
  return { items, anchors };
}

// ---------------------------------------------------------------- props: houses and their people (C's alone)
/**
 * A head and shoulders in profile (a person seen in a window), facing east. Origin: the bottom of the shoulders.
 * `size` = the head's radius (m). anchors: mouth, head, hand (where a raised hand would be).
 */
export function bust(o: { size?: number; seed?: number; role?: keyof typeof ROLES | RoleStyle; id?: string; facing?: 1 | -1; raise?: boolean } = {}): PropPlan {
  const r = o.size ?? 0.011;
  const id = o.id ?? 'bust';
  const R: RoleStyle = typeof o.role === 'object' ? o.role : o.role ? ROLES[o.role] : citizen(o.seed ?? 0);
  const f = o.facing ?? 1;
  const items: Stitch[] = [];
  const F = (p: P2): P2 => [p[0] * f, p[1]];
  const sh = chaikin([[-r * 2.0, 0], [-r * 1.9, r * 1.2], [-r * 1.2, r * 1.8], [r * 1.1, r * 1.8], [r * 1.9, r * 1.1], [r * 2.0, 0]], 2).map(F);
  items.push(...solid(`${id}.body`, sh, R.tunic, R.line, Math.PI / 2));
  const hc: P2 = [r * 0.15, r * 2.75];
  const H2 = (p: P2): P2 => F(add(hc, mul(p, r)));
  const head = chaikin([...arc([0, 0], 1, 1.02, Math.PI * 1.32, Math.PI * 0.38, 9).map(H2), H2([0.82, 0.62]), H2([0.98, 0.25]), H2([1.36, -0.16]), H2([1.02, -0.3]), H2([1.06, -0.5]), H2([0.92, -0.78]), H2([0.5, -0.95]), H2([0.0, -0.98]), H2([-0.3, -0.96])], 1);
  const hair = chaikin([...arc([0, 0], 1.08, 1.1, Math.PI * 0.36, Math.PI * 1.16, 7).map(H2), H2([-0.72, -0.52]), H2([-0.48, -0.18]), H2([0.15, 0.48]), H2([0.68, 0.56])], 1);
  items.push({ kind: 'stem', color: R.line, id: `${id}.neck.line`, path: [F([r * 0.2, r * 1.8]), F([r * 0.4, r * 1.95]), F([-r * 0.5, r * 2.0]), F([-r * 0.45, r * 1.8])] });
  items.push({ kind: 'stem', color: R.line, id: `${id}.head.line`, path: head, closed: true });
  items.push({ kind: 'laid', color: R.hair, id: `${id}.hair.fill`, poly: hair, angle: 0.8 });
  items.push({ kind: 'split', color: R.line, id: `${id}.hair.line`, path: hair, closed: true });
  items.push({ kind: 'knot', color: R.line, id: `${id}.eye`, at: [H2([0.58, 0.08])], size: Math.min(0.0035, r * 0.3) });
  const anchors: Record<string, P2> = { mouth: H2([1.25, -0.45]), head: H2([0, 0]), hand: F([r * 2.2, r * 3.4]) };
  if (o.raise) {
    const arm = chaikin(strip([F([r * 1.2, r * 1.2]), F([r * 2.1, r * 1.9]), F([r * 2.2, r * 3.3])], [r * 0.8, r * 0.7, r * 0.6]), 1);
    items.push(...solid(`${id}.arm`, arm, R.sleeve ?? R.tunic, R.line, Math.PI / 2));
    items.push({ kind: 'stem', color: R.line, id: `${id}.hand.line`, path: chaikin(ellipse(F([r * 2.25, r * 3.65]), r * 0.42, r * 0.55, 10), 1), closed: true });
  }
  return { items, anchors };
}

/**
 * A little house in the idiom (walls, a pitched roof of couched tiles, a door, one window), a person in the
 * window (bust) unless `empty`. Seeded variety: wall and roof wools, pitch, window shape, a chimney. Origin: the
 * middle of its ground line. anchors: window (centre), mouth (the person's), door (its foot), roof (the ridge).
 * ids: .wall .roof .tile .door .window .person.*
 */
export function house(o: { w?: number; h?: number; seed?: number; id?: string; empty?: boolean; person?: { seed?: number; role?: keyof typeof ROLES | RoleStyle; facing?: 1 | -1; raise?: boolean }; door?: 'shut' | 'open' } = {}): PropPlan {
  const rr = rng((o.seed ?? 0) * 3.7 + 91);
  const w = o.w ?? 0.085, h = o.h ?? 0.07;
  const id = o.id ?? 'house';
  const walls = [W.buff, W.linenDeep, W.weld, W.woadPale, W.sage];
  const roofs = [W.madder, W.woad, W.sage, W.madderDeep, W.ash];
  const wall = walls[Math.floor(rr() * walls.length)];
  let roof = roofs[Math.floor(rr() * roofs.length)];
  if (roof === wall) roof = W.madder;
  const pitch = h * (0.55 + rr() * 0.35);
  const items: Stitch[] = [];
  items.push(...solid(`${id}.wall`, rectP(-w / 2, 0, w / 2, h), wall, W.walnut, Math.PI / 2));
  const roofPoly: P2[] = [[-w / 2 - w * 0.08, h - 0.002], [w / 2 + w * 0.08, h - 0.002], [w * 0.04, h + pitch], [-w * 0.04, h + pitch]];
  if (rr() < 0.5) items.push(...solid(`${id}.chimney`, rectP(w * 0.2, h + pitch * 0.35, w * 0.3, h + pitch * 0.85), W.madderDeep, W.walnut, Math.PI / 2, 'satin'));
  items.push(...solid(`${id}.roof`, roofPoly, roof, W.walnut, 0));
  for (let k = 1; k <= 2; k++) {
    const y = h + (pitch * k) / 3;
    const xw = (w / 2 + w * 0.08) * (1 - k / 3) + w * 0.04 * (k / 3);
    items.push({ kind: 'split', color: W.walnut, id: `${id}.tile`, path: [[-xw, y], [xw, y]] });
  }
  // the door on one side, the window on the other
  const dx = rr() < 0.5 ? -1 : 1;
  const door = chaikin([[dx * w * 0.32 - w * 0.08, 0], [dx * w * 0.32 + w * 0.08, 0], [dx * w * 0.32 + w * 0.08, h * 0.5], [dx * w * 0.32, h * 0.62], [dx * w * 0.32 - w * 0.08, h * 0.5]], 1);
  items.push(...solid(`${id}.door`, door, o.door === 'open' ? W.walnut : W.oak, W.walnut, Math.PI / 2, 'satin'));
  const wx = -dx * w * 0.12, wy = h * 0.52;
  const ww = w * 0.42, wh = h * 0.56;
  const arched = rr() < 0.5;
  const winPoly = arched
    ? [[wx - ww / 2, wy - wh / 2], [wx + ww / 2, wy - wh / 2], ...arc([wx, wy + wh / 2 - ww / 2], ww / 2, ww / 2, 0, Math.PI, 8).slice(0), [wx - ww / 2, wy - wh / 2]] as P2[]
    : rectP(wx - ww / 2, wy - wh / 2, wx + ww / 2, wy + wh / 2);
  items.push(...solid(`${id}.window`, winPoly, W.woad, W.walnut, 0));
  const anchors: Record<string, P2> = { window: [wx, wy], door: [dx * w * 0.32, 0], roof: [0, h + pitch], mouth: [wx, wy] };
  if (!o.empty) {
    const ps = o.person ?? {};
    const b = bust({ size: ww * 0.2, seed: ps.seed ?? (o.seed ?? 0) + 5, role: ps.role, id: `${id}.person`, facing: ps.facing ?? (dx > 0 ? -1 : 1), raise: ps.raise });
    const at: P2 = [wx, wy - wh / 2 + 0.001];
    items.push(...place(b, { at }).items);
    anchors.mouth = add(b.anchors.mouth, at);
    anchors.head = add(b.anchors.head, at);
  }
  // the sill under the window
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.window.sill`, path: [[wx - ww / 2 - w * 0.04, wy - wh / 2], [wx + ww / 2 + w * 0.04, wy - wh / 2]] });
  return { items, anchors };
}

// ---------------------------------------------------------------- props: the horse (E's racers)
/**
 * A horse in the Bayeux manner (an arched neck, a small head, long slim legs; a horse may be any wool), galloping
 * east through `phase` (0..1; a flipbook steps it). Origin: between its hooves on the ground. `len` nose to tail.
 * anchors: saddle (seat a figure({ pose: 'ride' }) there: its hip), head, tail. ids: .legFar .body .legNear .mane .tail .tack
 */
export function horse(o: { len?: number; phase?: number; id?: string; coat?: string; far?: string; line?: string; outlineOnly?: boolean; ink?: boolean } = {}): PropPlan {
  const L = o.len ?? 0.24;
  const id = o.id ?? 'horse';
  const line = o.ink ? W.ink : o.line ?? W.walnut;
  const coat = o.coat ?? W.buff, far = o.far ?? W.madder;
  const p = o.phase ?? 0;
  const U = (x: number, y: number): P2 => [x * L, y * L];
  const items: Stitch[] = [];
  const draw = (part: string, poly: P2[], col: string, angle: number) => {
    if (o.ink) return items.push({ kind: 'ink', color: W.ink, id: `${id}.${part}.line`, path: [...poly, poly[0]] });
    if (!o.outlineOnly) items.push({ kind: 'laid', color: col, id: `${id}.${part}.fill`, poly, angle });
    items.push({ kind: 'stem', color: line, id: `${id}.${part}.line`, path: poly, closed: true });
  };
  const s = Math.sin(TAU * p), c = Math.cos(TAU * p);
  const bodyY = 0.5 + 0.02 * c;
  // legs: shoulder and hip joints, angles from down (+ forward), knees fold
  const leg = (root: P2, a: number, k: number, fore: boolean): P2[] => {
    const l1 = 0.2, l2 = 0.22;
    const knee = add(root, mul(dirA(a), l1));
    const hoof = add(knee, mul(dirA(a + (fore ? k : -k)), l2));
    const pts = strip([root, knee, hoof], [0.07, 0.04, 0.032], [false, true]);
    return chaikin(pts, 1).map(([x, y]) => [x * L, y * L] as P2);
  };
  const sh: P2 = [0.2, bodyY - 0.05], hp: P2 = [-0.22, bodyY - 0.03];
  draw('legFar', leg(sh, 0.55 * s + 0.15, 0.4 * Math.max(0, -s), true), far, 0);
  draw('legFar', leg(hp, -0.5 * s - 0.1, 0.5 * Math.max(0, s), false), far, 0);
  // (the neck rises from the withers; the head at the top front; this outline runs round neck, head, chest, belly, rump)
  const body = chaikin([U(0.2, bodyY + 0.07), U(0.32, bodyY + 0.2), U(0.4, bodyY + 0.3), U(0.46, bodyY + 0.35), U(0.5, bodyY + 0.36), U(0.58, bodyY + 0.24), U(0.6, bodyY + 0.2), U(0.56, bodyY + 0.18), U(0.46, bodyY + 0.24), U(0.4, bodyY + 0.12), U(0.36, bodyY + 0.0), U(0.3, bodyY - 0.1), U(0.18, bodyY - 0.13), U(-0.12, bodyY - 0.12), U(-0.26, bodyY - 0.08), U(-0.3, bodyY + 0.0), U(-0.25, bodyY + 0.07), U(-0.05, bodyY + 0.05)], 1);
  draw('body', body, coat, 0.2);
  draw('legNear', leg([0.22, bodyY - 0.06], -0.55 * s + 0.1, 0.4 * Math.max(0, s), true), coat, 0);
  draw('legNear', leg([-0.2, bodyY - 0.04], 0.5 * s - 0.05, 0.5 * Math.max(0, -s), false), coat, 0);
  const ink = o.ink;
  items.push({ kind: ink ? 'ink' : 'stem', color: line, id: `${id}.mane`, path: [U(0.25, bodyY + 0.11), U(0.34, bodyY + 0.22), U(0.42, bodyY + 0.33), U(0.47, bodyY + 0.37)] } as Stitch);
  items.push({ kind: ink ? 'ink' : 'stem', color: line, id: `${id}.ear`, path: [U(0.475, bodyY + 0.355), U(0.47, bodyY + 0.41), U(0.495, bodyY + 0.36)] } as Stitch);
  items.push({ kind: ink ? 'ink' : 'stem', color: line, id: `${id}.tail`, path: chaikin([U(-0.28, bodyY + 0.04), U(-0.36, bodyY + 0.02 + 0.03 * s), U(-0.42, bodyY - 0.08), U(-0.4, bodyY - 0.2)], 2, false) } as Stitch);
  items.push({ kind: ink ? 'ink' : 'stem', color: line, id: `${id}.tail`, path: chaikin([U(-0.28, bodyY + 0.02), U(-0.34, bodyY - 0.02), U(-0.37, bodyY - 0.14)], 2, false) } as Stitch);
  if (!ink) items.push({ kind: 'knot', color: line, id: `${id}.eye`, at: [U(0.5, bodyY + 0.3)], size: 0.003 });
  items.push({ kind: ink ? 'ink' : 'split', color: line, id: `${id}.tack`, path: [U(0.56, bodyY + 0.22), U(0.47, bodyY + 0.27), U(0.3, bodyY + 0.12)] } as Stitch);
  // the saddle and its girth
  const sad = chaikin([U(-0.06, bodyY + 0.05), U(0.12, bodyY + 0.07), U(0.1, bodyY - 0.02), U(-0.04, bodyY - 0.03)], 1);
  if (!o.outlineOnly && !ink) items.push({ kind: 'satin', color: W.madderDeep, id: `${id}.tack.saddle`, poly: sad, angle: 0 });
  items.push({ kind: ink ? 'ink' : 'stem', color: line, id: `${id}.tack.saddle.line`, path: sad, ...(ink ? {} : { closed: true }) } as Stitch);
  return { items, anchors: { saddle: U(0.03, bodyY + 0.05), head: U(0.52, bodyY + 0.3), tail: U(-0.4, bodyY - 0.2) } };
}

/** a rider on a horse (both from the plans above), galloping east; origin under the horse's hooves */
export function rider(o: { len?: number; phase?: number; id?: string; role?: keyof typeof ROLES | RoleStyle; seed?: number; coat?: string; far?: string; outlineOnly?: boolean; ink?: boolean; hold?: Hold } = {}): PropPlan {
  const id = o.id ?? 'rider';
  const L = o.len ?? 0.24;
  const h = horse({ len: L, phase: o.phase, id: `${id}.horse`, coat: o.coat, far: o.far, outlineOnly: o.outlineOnly, ink: o.ink });
  const f = figure({ role: o.role ?? 'racer', seed: o.seed, pose: 'ride', phase: o.phase, id: `${id}.man`, height: L * 0.72, outlineOnly: o.outlineOnly, ink: o.ink, hold: o.hold });
  // seat the figure's hip on the saddle; its far leg hides behind the horse, so draw: far leg … horse … rest
  const at = sub(h.anchors.saddle, f.anchors.hip);
  const man = place(f, { at });
  const farLeg = man.items.filter((it) => it.id?.includes('.legFar') || it.id?.includes('.shoeFar'));
  const rest = man.items.filter((it) => !(it.id?.includes('.legFar') || it.id?.includes('.shoeFar')));
  return { items: [...farLeg, ...h.items, ...rest], anchors: { ...h.anchors, head: add(f.anchors.head, at), hand: add(f.anchors.hand, at) } };
}


// ---------------------------------------------------------------- props: the world of the chronicle (anyone's panels)
/**
 * A Bayeux tree, the tapestry's own scene divider: two stems twisting round each other, branches curling out
 * into lobed leaves. Origin: its foot. ids .trunk .branch .leaf
 */
export function tree(o: { h?: number; seed?: number; id?: string; leaf?: string; leaf2?: string; trunk?: string; line?: string } = {}): StitchPlan {
  const h = o.h ?? 0.3;
  const id = o.id ?? 'tree';
  const r = rng((o.seed ?? 0) + 211);
  const line = o.line ?? W.walnut;
  const items: Stitch[] = [];
  const trunkH = h * 0.55;
  // two strands twisting
  for (const s of [1, -1]) {
    const pts: P2[] = [];
    for (let i = 0; i <= 16; i++) {
      const y = (trunkH * i) / 16;
      pts.push([Math.sin((i / 16) * Math.PI * 3) * h * 0.028 * s, y]);
    }
    items.push({ kind: 'stem', color: o.trunk ?? W.oak, id: `${id}.trunk`, path: pts });
  }
  items.push({ kind: 'stem', color: line, id: `${id}.trunk`, path: [[-h * 0.06, 0], [-h * 0.02, h * 0.01], [h * 0.02, h * 0.01], [h * 0.06, 0]] });
  // branches: up-left, up-right, up; each curls and ends in a lobed leaf
  const tips: [P2, number][] = [];
  const nb = 3 + Math.floor(r() * 2);
  for (let b = 0; b < nb; b++) {
    const side = b % 2 ? 1 : -1;
    const a0 = Math.PI / 2 + side * (0.4 + 0.5 * (b / nb)) + (r() - 0.5) * 0.2;
    const base: P2 = [0, trunkH * (0.75 + 0.25 * (b / nb))];
    const pts: P2[] = [base];
    let p = base, a = a0;
    const L = h * (0.28 + r() * 0.12);
    for (let i = 1; i <= 10; i++) {
      a -= side * 0.13;
      p = add(p, [Math.cos(a) * (L / 10), Math.sin(a) * (L / 10)]);
      pts.push(p);
    }
    items.push({ kind: 'stem', color: o.trunk ?? W.oak, id: `${id}.branch`, path: pts });
    tips.push([p, a]);
  }
  tips.push([[0, h * 0.93], Math.PI / 2]);
  tips.forEach(([p, a], k) => {
    const s = h * (0.11 + r() * 0.04);
    const d: P2 = [Math.cos(a), Math.sin(a)], n = perp(d);
    const at = (u: number, v: number) => add(p, add(mul(d, u * s), mul(n, v * s)));
    const leaf = chaikin([at(-0.3, 0), at(0.1, 0.55), at(0.55, 0.62), at(0.75, 0.3), at(1.1, 0.0), at(0.75, -0.3), at(0.55, -0.62), at(0.1, -0.55)], 2);
    items.push({ kind: 'laid', color: k % 2 ? o.leaf2 ?? W.weld : o.leaf ?? W.sage, id: `${id}.leaf.fill`, poly: leaf, angle: a });
    items.push({ kind: 'stem', color: line, id: `${id}.leaf.line`, path: leaf, closed: true });
    items.push({ kind: 'split', color: line, id: `${id}.leaf.vein`, path: [at(-0.1, 0), at(0.85, 0)] });
  });
  return { items };
}

export interface TownOpts {
  w?: number;
  h?: number;
  seed?: number;
  id?: string;
  /** wall wools, roof wools */
  walls?: string[];
  roofs?: string[];
  /** a strip of land under the town (to the shore): its height and wool */
  land?: number;
  landColor?: string;
}
/**
 * A town in the Bayeux idiom: towers with pointed roofs, a hall with an arcade, a gate, on a strip of land.
 * Origin: bottom-left of the land. anchors: tower (the tallest tower's top), centre, ground (the street line
 * at its middle), left, right (its ends on the ground). ids .land .bldg.k.(wall|roof|arch|win)
 */
export function town(o: TownOpts = {}): PropPlan {
  const w = o.w ?? 0.6, h = o.h ?? 0.2;
  const id = o.id ?? 'town';
  const r = rng((o.seed ?? 0) + 401);
  const walls = o.walls ?? [W.buff, W.linenDeep, W.weld];
  const roofs = o.roofs ?? [W.madder, W.woad, W.sage];
  const land = o.land ?? 0.02;
  const items: Stitch[] = [];
  if (land > 0) items.push(...shape(`${id}.land`, chaikin([[0, 0], [w, 0], [w, land * 0.8], [w * 0.7, land], [w * 0.3, land * 1.05], [0, land * 0.9]], 1), o.landColor ?? W.sage, W.walnut, 0));
  const kinds = ['tower', 'hall', 'tower', 'gate', 'hall', 'tower'];
  let x = w * 0.02;
  let k = 0;
  let tallest: P2 = [w / 2, land + h];
  while (x < w * 0.96) {
    const kind = kinds[(k + Math.floor(r() * 2)) % kinds.length];
    const bw = kind === 'tower' ? w * (0.1 + r() * 0.05) : kind === 'gate' ? w * 0.12 : w * (0.2 + r() * 0.08);
    if (x + bw > w * 0.98) break;
    const bh = kind === 'tower' ? h * (0.62 + r() * 0.2) : kind === 'gate' ? h * 0.45 : h * (0.35 + r() * 0.12);
    const wall = walls[Math.floor(r() * walls.length)], roof = roofs[Math.floor(r() * roofs.length)];
    const b = `${id}.bldg.${k}`;
    const y0 = land * 0.9;
    items.push(...shape(`${b}.wall`, rectP(x, y0, x + bw, y0 + bh), wall, W.walnut, Math.PI / 2));
    if (kind === 'tower') {
      const top: P2 = [x + bw / 2, y0 + bh + bw * 0.9];
      items.push(...shape(`${b}.roof`, [[x - bw * 0.08, y0 + bh], [x + bw * 1.08, y0 + bh], top], roof, W.walnut, Math.PI / 2 + 0.3));
      items.push({ kind: 'stem', color: W.walnut, id: `${b}.roof.finial`, path: [top, add(top, [0, bw * 0.25])] });
      items.push({ kind: 'knot', color: W.weld, id: `${b}.roof.finial`, at: [add(top, [0, bw * 0.3])], size: 0.004 });
      if (top[1] > tallest[1] - 1e-6 || k === 0) tallest = add(top, [0, bw * 0.3]);
      const wy = y0 + bh * 0.62;
      items.push(...solid(`${b}.win`, [...arc([x + bw / 2, wy], bw * 0.16, bw * 0.16, 0, Math.PI, 5), [x + bw * 0.34, wy - bw * 0.3], [x + bw * 0.66, wy - bw * 0.3]], W.woad, W.walnut, 0, 'satin'));
    } else if (kind === 'hall') {
      items.push(...shape(`${b}.roof`, [[x - bw * 0.04, y0 + bh], [x + bw * 1.04, y0 + bh], [x + bw * 0.88, y0 + bh + bh * 0.5], [x + bw * 0.12, y0 + bh + bh * 0.5]], roof, W.walnut, 0));
      const na = Math.max(2, Math.round(bw / (h * 0.16)));
      for (let a = 0; a < na; a++) {
        const ax = x + (bw * (a + 0.5)) / na, aw = (bw / na) * 0.32;
        items.push({ kind: 'stem', color: W.walnut, id: `${b}.arch`, path: [[ax - aw, y0], [ax - aw, y0 + bh * 0.45], ...arc([ax, y0 + bh * 0.45], aw, aw, Math.PI, 0, 6).slice(1), [ax + aw, y0]] });
      }
    } else {
      items.push({ kind: 'laid', color: W.walnut, id: `${b}.arch.fill`, poly: [[x + bw * 0.28, y0], [x + bw * 0.72, y0], [x + bw * 0.72, y0 + bh * 0.5], ...arc([x + bw / 2, y0 + bh * 0.5], bw * 0.22, bw * 0.22, 0, Math.PI, 6).slice(1)], angle: Math.PI / 2 });
      // crenellations
      const cr: P2[] = [[x, y0 + bh]];
      for (let c = 0; c < 5; c++) {
        const cx0 = x + (bw * c) / 5, cx1 = x + (bw * (c + 1)) / 5;
        cr.push([cx0, y0 + bh + (c % 2 ? 0 : bw * 0.12)], [cx1, y0 + bh + (c % 2 ? 0 : bw * 0.12)]);
      }
      items.push({ kind: 'stem', color: W.walnut, id: `${b}.crenel`, path: cr });
    }
    x += bw + w * 0.01;
    k++;
  }
  return { items, anchors: { tower: tallest, centre: [w / 2, land + h * 0.5], ground: [w / 2, land * 0.9], left: [0, land * 0.9], right: [w, land * 0.9] } };
}

/** tongues of flame (madder round weld), tall and wavy with curling tips, rising from a line (the Bayeux's burning
 * house); origin bottom-left. ids .flame.k(.fill|.core|.line) */
export function flames(o: { w?: number; h?: number; n?: number; seed?: number; id?: string } = {}): StitchPlan {
  const w = o.w ?? 0.2, h = o.h ?? 0.12;
  const n = o.n ?? 5;
  const id = o.id ?? 'flames';
  const r = rng((o.seed ?? 0) + 501);
  const items: Stitch[] = [];
  const tongue = (cx: number, fw: number, fh: number, lean: number, ph: number, s: number): P2[] => {
    // left edge up, the tip, right edge down; both edges wave, the tip leans and hooks over
    const L: P2[] = [], R: P2[] = [];
    const m = 10;
    for (let i = 0; i <= m; i++) {
      const v = i / m;
      const half = (fw / 2) * s * Math.pow(1 - v, 0.8) * (0.85 + 0.15 * Math.sin(v * 9 + ph));
      const x = cx + lean * fh * v * v + Math.sin(v * 7 + ph) * fw * 0.12 * v;
      L.push([x - half, fh * s * v]);
      R.push([x + half, fh * s * v]);
    }
    const tip = L[m];
    const hook: P2 = [tip[0] + lean * fh * 0.25 + fw * 0.12 * Math.sign(lean || 1), tip[1] - fh * 0.06];
    return chaikin([...L.slice(0, m), tip, hook, ...R.slice(0, m).reverse()], 1);
  };
  for (let k = 0; k < n; k++) {
    const cx = (w * (k + 0.5)) / n + (r() - 0.5) * (w / n) * 0.5;
    const fh = h * (0.5 + r() * 0.5), fw = (w / n) * (0.85 + r() * 0.35);
    const lean = (r() - 0.5) * 0.5;
    const ph = r() * 6;
    const outer = tongue(cx, fw, fh, lean, ph, 1);
    items.push({ kind: 'laid', color: W.madder, id: `${id}.flame.${k}.fill`, poly: outer, angle: Math.PI / 2 + lean * 0.5, couch: W.madderDeep });
    items.push({ kind: 'laid', color: W.weld, id: `${id}.flame.${k}.core`, poly: tongue(cx, fw * 0.55, fh * 0.75, lean, ph + 1, 1), angle: Math.PI / 2 + lean * 0.5 });
    items.push({ kind: 'stem', color: W.madderDeep, id: `${id}.flame.${k}.line`, path: outer, closed: true });
  }
  return { items };
}

/**
 * A stitched sun: a laid disc, a ring or two, rays (straight, or wavy like the Bayeux's comet). `gilt` couches it
 * in gold (hope that people made: the last panel's sun). Origin: its centre. ids .disc .ring .ray
 */
export function sun(o: { r?: number; rays?: number; wavy?: boolean; id?: string; color?: string; core?: string; line?: string; gilt?: boolean } = {}): StitchPlan {
  const R = o.r ?? 0.04;
  const id = o.id ?? 'sun';
  const col = o.color ?? W.weld, line = o.line ?? W.madderDeep;
  const items: Stitch[] = [];
  const disc = ellipse([0, 0], R, R, 28);
  items.push({ kind: 'laid', color: col, id: `${id}.disc.fill`, poly: disc, angle: 0.3, couch: o.core ?? col, ...(o.gilt ? { metal: true } : {}) } as Stitch);
  if (o.core) items.push({ kind: 'laid', color: o.core, id: `${id}.disc.core`, poly: ellipse([0, 0], R * 0.55, R * 0.55, 20), angle: 1.2 });
  items.push({ kind: o.gilt ? 'gilt' : 'stem', color: o.gilt ? W.gold : line, id: `${id}.ring`, path: disc, closed: true });
  const n = o.rays ?? 12;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.13;
    const pts: P2[] = [];
    for (let i = 0; i <= 8; i++) {
      const d = R * (1.18 + (i / 8) * (k % 2 ? 0.55 : 0.85));
      const off = o.wavy ? Math.sin((i / 8) * Math.PI * 2) * R * 0.08 : 0;
      pts.push([Math.cos(a) * d - Math.sin(a) * off, Math.sin(a) * d + Math.cos(a) * off]);
    }
    items.push({ kind: o.gilt ? 'gilt' : 'stem', color: o.gilt ? W.gold : col === W.weld ? W.weld : line, id: `${id}.ray`, path: pts });
  }
  return { items };
}

/** an island on the sea's edge: a low hump of land, a beach, a few palms (no people). Origin: its middle at the waterline. */
export function island(o: { w?: number; h?: number; palms?: number; seed?: number; id?: string } = {}): StitchPlan {
  const w = o.w ?? 0.3, h = o.h ?? 0.035;
  const id = o.id ?? 'island';
  const r = rng((o.seed ?? 0) + 601);
  const items: Stitch[] = [];
  const hump = chaikin([[-w / 2, 0], [-w * 0.32, h * 0.7], [-w * 0.05, h], [w * 0.25, h * 0.85], [w / 2, 0]], 2);
  items.push(...shape(`${id}.land`, hump, W.sage, W.walnut, 0));
  items.push({ kind: 'stem', color: W.buff, id: `${id}.beach`, path: [[-w / 2 + 0.004, 0.004], [w / 2 - 0.004, 0.004]] });
  const n = o.palms ?? 3;
  for (let k = 0; k < n; k++) {
    const x = -w * 0.3 + (w * 0.6 * (k + 0.5)) / n + (r() - 0.5) * w * 0.08;
    const base: P2 = [x, h * 0.8];
    const lean = (r() - 0.5) * 0.5;
    const top: P2 = add(base, [lean * h * 1.2, h * 2.2]);
    items.push({ kind: 'stem', color: W.oak, id: `${id}.palm.${k}`, path: chaikin([base, add(mix(base, top, 0.5), [lean * h * 0.3, 0]), top], 2, false) });
    for (let f = 0; f < 5; f++) {
      const a = Math.PI * (0.1 + 0.8 * (f / 4));
      const tip = add(top, [Math.cos(a) * h * 1.1, Math.sin(a) * h * 0.5 - h * 0.4]);
      items.push({ kind: 'stem', color: W.sage, id: `${id}.palm.${k}.frond`, path: chaikin([top, add(mix(top, tip, 0.5), [0, h * 0.25]), tip], 2, false) });
    }
  }
  return { items };
}

/**
 * The second sun (the 1952 H-bomb) in the idiom of the Bayeux comet: a great disc of weld wool with an ash heart,
 * wavy rays, and under it its cloud rising from the sea, a column and a cap laid in ash. Distant and sober.
 * Origin: the column's foot on the waterline. ids .cloud.(column|cap|rim) .sun.*  anchors: sun (the disc's centre)
 */
export function secondSun(o: { r?: number; rise?: number; id?: string } = {}): PropPlan {
  const R = o.r ?? 0.06;
  const rise = o.rise ?? 0.17;
  const id = o.id ?? 'second';
  const items: Stitch[] = [];
  const paleAsh = '#AEA79E';
  const deepAsh = '#6C6660';
  const c: P2 = [0, rise + R * 0.66];
  const disc = (r: number) => chaikin(ellipse(c, r, r, 28), 1);
  // the sun itself, drawn first (under the cloud; the schedule stitches the cloud first): the Bayeux comet's flaming
  // rays all round it, long in weld and short in madder, a madder ring, a weld face and a hot heart
  const N = 28;
  for (let k = 0; k < N; k++) {
    const a = ((k + 0.5) / N) * TAU;
    const d: P2 = [Math.cos(a), Math.sin(a)];
    if (d[1] < -0.62) continue; // the cloud hides what would dive into the sea
    const long = k % 2 === 0;
    const r0 = R * 1.0, r1 = R * (long ? 1.86 : 1.42);
    const w = R * (long ? 0.1 : 0.085);
    const nn = perp(d);
    const L: P2[] = [], Rr: P2[] = [];
    for (let i = 0; i <= 7; i++) {
      const v = i / 7;
      const off = Math.sin(v * 5 + k * 1.7) * R * 0.05 * v;
      const hw = w * (1 - v) ** 0.8;
      const m = add(c, add(mul(d, r0 + (r1 - r0) * v), mul(nn, off)));
      L.push(add(m, mul(nn, hw)));
      Rr.push(add(m, mul(nn, -hw)));
    }
    items.push({ kind: 'satin', color: long ? W.weld : W.madder, id: `${id}.sun.ray.${k}`, poly: [...L, ...Rr.slice(0, -1).reverse()], angle: a + Math.PI / 2 });
  }
  items.push({ kind: 'laid', color: W.madder, id: `${id}.sun.ring.fill`, poly: disc(R), angle: 0.5, couch: W.madderDeep });
  items.push({ kind: 'laid', color: W.weld, id: `${id}.sun.face.fill`, poly: disc(R * 0.82), angle: 0.5, couch: W.madder });
  items.push({ kind: 'laid', color: W.goldHot, id: `${id}.sun.heart.fill`, poly: disc(R * 0.46), angle: 2.0, couch: W.weld });
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.sun.line`, path: disc(R), closed: true });
  items.push({ kind: 'split', color: W.madderDeep, id: `${id}.sun.line`, path: disc(R * 0.82), closed: true });
  // a puff of smoke: a scalloped round, its own outline and a curl stitched in it
  const puff = (part: string, x: number, y: number, r: number, col: string, seed: number) => {
    const n = 7;
    const pts: P2[] = [];
    for (let i = 0; i < n * 5; i++) {
      const a = (i / (n * 5)) * TAU;
      const sc = 1 + 0.13 * Math.abs(Math.sin((a * n) / 2 + seed));
      pts.push([x + Math.cos(a) * r * sc, y + Math.sin(a) * r * sc]);
    }
    const poly = chaikin(pts, 1);
    items.push({ kind: 'laid', color: col, id: `${id}.cloud.${part}.fill`, poly, angle: seed * 1.3 });
    items.push({ kind: 'split', color: W.walnut, id: `${id}.cloud.${part}.line`, path: poly, closed: true });
    const curl: P2[] = [];
    for (let i = 0; i <= 12; i++) {
      const v = i / 12;
      const a = seed * 2.1 + v * TAU * 1.05;
      const rr = r * (0.62 - 0.46 * v);
      curl.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    items.push({ kind: 'split', color: deepAsh, id: `${id}.cloud.${part}.curl`, path: curl });
  };
  // the base surge, along the water
  [-1.0, 1.0, -0.5, 0.5, 0].forEach((u, i) => puff(`base.${i}`, u * R * 1.15, R * (0.14 + 0.05 * (1 - Math.abs(u))), R * (0.3 + 0.05 * (1 - Math.abs(u))), i % 2 ? paleAsh : W.ash, 3 + i));
  // the column, rolling up from the sea (bottom first): stacked rolls of smoke
  const rolls = Math.max(5, Math.round(rise / (R * 0.42)));
  for (let k = 0; k < rolls; k++) {
    const v = (k + 0.5) / rolls;
    const y = R * 0.24 + (rise - R * 0.22) * v;
    const hw = R * (0.42 - 0.12 * Math.sin(v * Math.PI) + 0.1 * v);
    const rh = (rise / rolls) * 0.72;
    const poly = chaikin([[-hw, y - rh], [hw, y - rh], [hw * 1.1, y], [hw, y + rh], [-hw, y + rh], [-hw * 1.1, y]], 2);
    items.push({ kind: 'laid', color: k % 2 ? W.ash : paleAsh, id: `${id}.cloud.column.${k}.fill`, poly, angle: 0.1 });
    items.push({ kind: 'split', color: W.walnut, id: `${id}.cloud.column.${k}.line`, path: poly, closed: true });
    items.push({ kind: 'split', color: deepAsh, id: `${id}.cloud.column.${k}.fold`, path: chaikin([[-hw * 0.6, y - rh * 0.4], [0, y + rh * 0.3], [hw * 0.6, y - rh * 0.4]], 1, false) });
  }
  // the head: a broad collar of smoke under the sun's chin, outer puffs first
  [-1.5, 1.5, -1.05, 1.05, -0.55, 0.55, 0].forEach((u, i) => puff(`cap.${i}`, u * R, rise + R * (0.02 + 0.16 * (1 - Math.abs(u) / 1.5)), R * (0.42 - 0.07 * (Math.abs(u) / 1.5)), i % 2 ? paleAsh : W.ash, 9 + i));
  return { items, anchors: { sun: c, foot: [0, 0] } };
}

/** a 1945 bomb, falling (nose down): 'thin' (long) or 'fat' (round), ash wool, its fins. Origin: its nose. */
export function bomb(o: { kind?: 'thin' | 'fat'; len?: number; id?: string } = {}): StitchPlan {
  const L = o.len ?? 0.06;
  const id = o.id ?? 'bomb';
  const items: Stitch[] = [];
  const body = o.kind === 'fat' ? chaikin(ellipse([0, L * 0.38], L * 0.24, L * 0.36, 16), 1) : chaikin(capsule([0, 0], L * 0.75, L * 0.17, 5).map(([x, y]) => [y, x + L * 0.38] as P2), 1);
  items.push(...shape(`${id}.body`, body, W.ash, W.walnut, Math.PI / 2));
  const t0: P2 = [0, o.kind === 'fat' ? L * 0.72 : L * 0.74];
  items.push(...solid(`${id}.fins`, [add(t0, [-L * 0.13, L * 0.04]), add(t0, [L * 0.13, L * 0.04]), add(t0, [L * 0.13, L * 0.2]), add(t0, [-L * 0.13, L * 0.2])], W.walnut, W.walnut, 0, 'satin'));
  return { items };
}

/**
 * A missile in flight along an arc, with its trail: the arc from `from` to `to` rising `lift` above the higher end
 * (a path), the trail stitched behind the missile up to `u` (0..1 along the arc), the missile at u.
 * ids .trail .missile.(body|warhead|fins). anchors: head (the missile's nose)
 */
export function missileArc(o: { from: P2; to: P2; lift?: number; u?: number; len?: number; id?: string; trail?: string }): PropPlan {
  const id = o.id ?? 'missile';
  const u = o.u ?? 0.6;
  const lift = o.lift ?? 0.12;
  const at = (s: number): P2 => [o.from[0] + (o.to[0] - o.from[0]) * s, o.from[1] + (o.to[1] - o.from[1]) * s + Math.sin(s * Math.PI) * lift];
  const trail: P2[] = [];
  for (let i = 0; i <= 40; i++) trail.push(at((u * i) / 40));
  const items: Stitch[] = [{ kind: 'stem', color: o.trail ?? W.ash, id: `${id}.trail`, path: trail }];
  const p = at(u), q = at(Math.min(1, u + 0.01));
  const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const L = o.len ?? 0.07;
  const m = torpedo({ len: L, id: `${id}.missile`, body: W.linenDeep, warhead: W.madderDeep });
  items.push(...place(m, { at: add(p, [-Math.cos(a) * L * 0.5, -Math.sin(a) * L * 0.5]), rot: a }).items);
  return { items, anchors: { head: add(p, [Math.cos(a) * L * 0.0, Math.sin(a) * L * 0.0]) } };
}

/**
 * A long table with a cloth (the Bayeux's banquet table, put to use for talks): a board, a cloth hanging in
 * scallops, trestle legs. Origin: left end on the ground. anchors: top (left end of the tabletop), seat (seat
 * height for figure({ pose: 'sit' }) of a given height: hip y = seat), right. ids .board .cloth .leg
 */
export function longTable(o: { len?: number; h?: number; id?: string; cloth?: string; figH?: number; drop?: number } = {}): PropPlan {
  const L = o.len ?? 0.6, h = o.h ?? 0.075;
  const id = o.id ?? 'table';
  const items: Stitch[] = [];
  for (const x of [L * 0.08, L * 0.5, L * 0.92]) items.push({ kind: 'stem', color: W.oak, id: `${id}.leg`, path: [[x - h * 0.2, 0], [x, h * 0.6], [x + h * 0.2, 0]] });
  const cloth: P2[] = [[0, h], [L, h]];
  const n = Math.max(3, Math.round(L / (h * 0.7)));
  const hem = h * (1 - (o.drop ?? 0.38));
  cloth.push([L, hem]);
  for (let k = n; k > 0; k--) {
    const x0 = (L * k) / n, x1 = (L * (k - 1)) / n;
    cloth.push(...arc([(x0 + x1) / 2, hem], (x0 - x1) / 2, h * 0.12, 0, -Math.PI, 5).slice(1));
  }
  const cl = chaikin(cloth, 1);
  items.push(...shape(`${id}.cloth`, cl, o.cloth ?? W.linenDeep, W.walnut, 0));
  items.push(...shape(`${id}.board`, rectP(-h * 0.08, h, L + h * 0.08, h + h * 0.12), W.oak, W.walnut, 0));
  const fh = o.figH ?? 0.2;
  return { items, anchors: { top: [0, h + h * 0.12], right: [L, h + h * 0.12], seat: [0, fh * 0.27] } };
}

/**
 * A stool (or, with `back`, a chair) for a seated figure, so nobody sits on air (sweep 7: Panel 2's signers and
 * Panel 7's child at her homework sat on nothing). The seat's top is at `seat` (a seated figure's hip: pass
 * `figure(...).anchors.hip[1]`), its board `w` wide, two splayed legs; `back` (m) adds a chair's back on the side away
 * from `facing`. Place it at the figure's own `at` and stitch it BEFORE the figure, so the figure's fills lie over it.
 * Origin: under the seat's centre on the ground. ids .leg .seat .back
 */
export function stool(o: { seat: number; w?: number; id?: string; facing?: 1 | -1; back?: number }): PropPlan {
  const s = o.seat, w = o.w ?? s * 0.85;
  const id = o.id ?? 'stool';
  const t = Math.max(0.004, s * 0.14);
  const items: Stitch[] = [];
  for (const k of [-1, 1]) items.push({ kind: 'stem', color: W.oak, id: `${id}.leg`, path: [[k * w * 0.48, 0], [k * w * 0.36, s - t]] });
  items.push(...shape(`${id}.seat`, rectP(-w / 2, s - t, w / 2, s), W.oak, W.walnut, 0));
  if (o.back) {
    const bx = -(o.facing ?? 1) * (w / 2 - t * 0.5);
    items.push(...shape(`${id}.back`, rectP(bx - t * 0.5, s, bx + t * 0.5, s + o.back), W.oak, W.walnut, Math.PI / 2));
  }
  return { items, anchors: { seat: [0, s] } };
}

/** a teletype on its stand (a box, a sloped keyboard, the paper rising off its platen and curling). Origin: its foot. */
export function teletype(o: { w?: number; id?: string } = {}): PropPlan {
  const w = o.w ?? 0.06;
  const id = o.id ?? 'teletype';
  const items: Stitch[] = [];
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.stand`, path: [[-w * 0.4, 0], [-w * 0.35, w * 0.55]] });
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.stand`, path: [[w * 0.4, 0], [w * 0.35, w * 0.55]] });
  const box = chaikin([[-w / 2, w * 0.55], [w / 2, w * 0.55], [w / 2, w * 0.95], [w * 0.15, w * 1.0], [-w / 2, w * 0.82]], 1);
  items.push(...shape(`${id}.box`, box, W.sage, W.walnut, 0));
  items.push({ kind: 'knot', color: W.walnut, id: `${id}.keys`, at: [0, 1, 2, 3].map((k) => [-w * 0.38 + k * w * 0.1, w * 0.72 + k * w * 0.02] as P2), size: 0.0025 });
  const paper: P2[] = [[w * 0.25, w * 1.0], [w * 0.28, w * 1.4], [w * 0.22, w * 1.7], [w * 0.36, w * 1.85], [w * 0.48, w * 1.72]];
  items.push({ kind: 'stem', color: W.linenDeep, id: `${id}.paper`, path: chaikin(paper, 2, false) });
  return { items, anchors: { paper: [w * 0.48, w * 1.72], top: [0, w * 1.0] } };
}

/** a sheet with written lines and a hanging seal (a treaty); origin its centre. ids .sheet .lines .seal */
export function treaty(o: { w?: number; h?: number; id?: string } = {}): StitchPlan {
  const w = o.w ?? 0.06, h = o.h ?? 0.075;
  const id = o.id ?? 'treaty';
  const items: Stitch[] = [...shape(`${id}.sheet`, chaikin([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2 + w * 0.05, h / 2], [-w / 2 + w * 0.05, h / 2]], 0), W.linen, W.walnut, 0)];
  for (let k = 0; k < 4; k++) items.push({ kind: 'running', color: W.walnut, id: `${id}.lines`, path: [[-w * 0.36 + k * 0.002, h * (0.3 - k * 0.17)], [w * 0.36 + k * 0.002, h * (0.3 - k * 0.17)]] });
  items.push({ kind: 'stem', color: W.madder, id: `${id}.seal`, path: [[w * 0.1, -h / 2], [w * 0.14, -h * 0.72]] });
  items.push({ kind: 'satin', color: W.madder, id: `${id}.seal.disc`, poly: ellipse([w * 0.15, -h * 0.8], w * 0.12, w * 0.12, 12), angle: 0.5 });
  return { items };
}


// ---------------------------------------------------------------- props: everyday life (D's live-well panel may use its own)
/** a ballot box: a box with a slot, a ballot going in (`ballot` 0..1 how far in); origin its foot */
export function ballotBox(o: { w?: number; id?: string; ballot?: number } = {}): PropPlan {
  const w = o.w ?? 0.06;
  const id = o.id ?? 'ballot';
  const items: Stitch[] = [...solid(`${id}.box`, rectP(-w / 2, 0, w / 2, w * 0.85), W.woad, W.walnut, Math.PI / 2)];
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.slot`, path: [[-w * 0.22, w * 0.85], [w * 0.22, w * 0.85]] });
  // the ballot's foot rests in the slot, lifted by (1 - ballot) of its height
  const b = o.ballot ?? 0.6;
  const sy = w * 0.85 + w * 0.1 + w * 0.3 * (1 - b);
  const sheet = rectP(-w * 0.16, sy - w * 0.1, w * 0.16, sy + w * 0.35);
  items.push(...solid(`${id}.sheet`, sheet, W.linen, W.walnut, 0));
  items.push({ kind: 'split', color: W.madder, id: `${id}.cross`, path: [[-w * 0.07, sy + w * 0.08], [w * 0.07, sy + w * 0.22]] });
  items.push({ kind: 'split', color: W.madder, id: `${id}.cross`, path: [[w * 0.07, sy + w * 0.08], [-w * 0.07, sy + w * 0.22]] });
  return { items, anchors: { slot: [0, w * 0.85] } };
}

/** a pillar box (a round-topped post box with its slot); origin its foot */
export function pillarBox(o: { h?: number; id?: string } = {}): PropPlan {
  const h = o.h ?? 0.11;
  const id = o.id ?? 'pillar';
  const r = h * 0.22;
  const body = chaikin([[-r, 0], [r, 0], [r, h - r], ...arc([0, h - r], r, r * 0.8, 0, Math.PI, 8).slice(1, -1), [-r, h - r]], 1);
  const items: Stitch[] = [...solid(`${id}.body`, body, W.madder, W.walnut, Math.PI / 2)];
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.slot`, path: [[-r * 0.55, h * 0.68], [r * 0.55, h * 0.68]] });
  items.push({ kind: 'stem', color: W.madderDeep, id: `${id}.band`, path: [[-r, h * 0.12], [r, h * 0.12]] });
  return { items, anchors: { slot: [0, h * 0.68] } };
}

/** a bath tub on feet (water in pale woad); origin its foot centre */
export function tub(o: { w?: number; id?: string } = {}): PropPlan {
  const w = o.w ?? 0.16;
  const id = o.id ?? 'tub';
  const h = w * 0.36;
  const body = chaikin([[-w / 2, h], [-w * 0.46, h * 0.25], [-w * 0.36, h * 0.1], [w * 0.36, h * 0.1], [w * 0.46, h * 0.25], [w / 2, h]], 2);
  const items: Stitch[] = [];
  items.push(...solid(`${id}.water`, rectP(-w * 0.46, h * 0.82, w * 0.46, h * 1.02), W.woadPale, W.woad, 0));
  items.push(...solid(`${id}.body`, body, W.linenDeep, W.walnut, 0));
  for (const x of [-w * 0.32, w * 0.32]) items.push({ kind: 'stem', color: W.walnut, id: `${id}.foot`, path: [[x, h * 0.12], [x * 1.06, 0]] });
  return { items, anchors: { rim: [0, h] } };
}

/** a tennis net with its posts; origin its foot centre */
export function tennisNet(o: { w?: number; h?: number; id?: string } = {}): PropPlan {
  const w = o.w ?? 0.06, h = o.h ?? 0.06;
  const id = o.id ?? 'net';
  const items: Stitch[] = [];
  for (const x of [-w / 2, w / 2]) items.push({ kind: 'stem', color: W.oak, id: `${id}.post`, path: [[x, 0], [x, h]] });
  items.push({ kind: 'stem', color: W.linen, id: `${id}.tape`, path: [[-w / 2, h * 0.95], [w / 2, h * 0.95]] });
  for (let k = 1; k < 5; k++) items.push({ kind: 'running', color: W.ash, id: `${id}.mesh`, path: [[-w / 2, (h * 0.95 * k) / 5], [w / 2, (h * 0.95 * k) / 5]] });
  for (let k = 1; k < 4; k++) items.push({ kind: 'running', color: W.ash, id: `${id}.mesh`, path: [[-w / 2 + (w * k) / 4, h * 0.95], [-w / 2 + (w * k) / 4, 0]] });
  return { items, anchors: { top: [0, h] } };
}

/** a dartboard (rings in madder and sage, the bull in weld) and, optionally, a dart in it; origin its centre */
export function dartboard(o: { r?: number; id?: string; dart?: boolean } = {}): PropPlan {
  const r = o.r ?? 0.035;
  const id = o.id ?? 'board';
  const items: Stitch[] = [];
  const rings: [number, string][] = [[1, W.walnut], [0.78, W.madder], [0.56, W.sage], [0.34, W.madder], [0.14, W.weld]];
  for (const [k, c] of rings) items.push({ kind: 'laid', color: c, id: `${id}.ring`, poly: ellipse([0, 0], r * k, r * k, 24), angle: 0.4 });
  items.push({ kind: 'stem', color: W.walnut, id: `${id}.rim`, path: ellipse([0, 0], r, r, 24), closed: true });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    items.push({ kind: 'split', color: W.linen, id: `${id}.wire`, path: [[Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16], [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]] });
  }
  if (o.dart) {
    items.push({ kind: 'stem', color: W.walnut, id: `${id}.dart`, path: [[r * 0.18, r * 0.12], [r * 1.0, r * 0.28]] });
    items.push({ kind: 'stem', color: W.madder, id: `${id}.dart.flight`, path: [[r * 0.92, r * 0.42], [r * 1.0, r * 0.28], [r * 1.12, r * 0.18]] });
  }
  return { items, anchors: { bull: [0, 0] } };
}

// ---------------------------------------------------------------- the procession (C's ch2) and banners on poles
/**
 * A banner on a pole: a crossbar at the pole's top, a cloth hanging from it with a swallowtail foot, the words
 * stitched on it (fitted). `top` = the pole's top (plan space). ids .bar .cloth(.fill) .text
 */
export function poleBanner(o: { text: string; top: P2; w?: number; h?: number; id?: string; cloth?: string; ink?: string; line?: string; style?: 'stem' | 'gilt' }): StitchPlan {
  const w = o.w ?? 0.12, h = o.h ?? 0.055;
  const id = o.id ?? 'banner';
  const line = o.line ?? W.walnut;
  const [x, y] = o.top;
  const items: Stitch[] = [];
  items.push({ kind: 'stem', color: W.oak, id: `${id}.bar`, path: [[x - w / 2 - 0.006, y - 0.004], [x + w / 2 + 0.006, y - 0.004]] });
  const cloth = chaikin([[x - w / 2, y - 0.006], [x + w / 2, y - 0.006], [x + w / 2, y - h], [x + w * 0.25, y - h * 0.86], [x, y - h * 1.04], [x - w * 0.25, y - h * 0.86], [x - w / 2, y - h]], 1);
  items.push({ kind: 'laid', color: o.cloth ?? W.buff, id: `${id}.cloth.fill`, poly: cloth, angle: Math.PI / 2 });
  items.push({ kind: o.style === 'gilt' ? 'gilt' : 'stem', color: o.style === 'gilt' ? W.gold : line, id: `${id}.cloth.line`, path: cloth, closed: true });
  items.push({ kind: 'text', color: o.style === 'gilt' ? W.gold : o.ink ?? W.walnut, id: `${id}.text`, text: o.text, box: { x: x - w / 2 + w * 0.07, y: y - h * 0.8, w: w * 0.86, h: h * 0.7 }, style: o.style === 'gilt' ? 'gilt' : 'stem', align: 'center', valign: 'middle' });
  return { items };
}

/** the procession's mix of everyone (the book: soldiers and police officers alongside moms and dads) */
export const EVERYONE: (keyof typeof ROLES)[] = ['mom', 'dad', 'child', 'soldier', 'elder', 'citizen', 'police', 'mom', 'child', 'dad', 'citizen', 'worker', 'scholar', 'citizen'];

/**
 * A procession walking east: n people `spacing` apart, everyone in the mix, each at its own stride phase
 * (`phase` advances them all: a flipbook steps phase 0, 1/k, 2/k …). `banners` puts a pole banner in the hands of
 * every `every`-th walker (texts in turn). Origin: the first (eastmost) walker's feet; the rest follow west.
 * ids: `${id}.${i}.*` per walker, `${id}.${i}.banner.*`.
 */
export function procession(o: { n?: number; spacing?: number; phase?: number; seed?: number; id?: string; height?: number; roles?: (keyof typeof ROLES)[]; banners?: string[]; every?: number; bannerW?: number }): PropPlan {
  const n = o.n ?? 10, sp = o.spacing ?? 0.1;
  const id = o.id ?? 'proc';
  const roles = o.roles ?? EVERYONE;
  const r = rng((o.seed ?? 0) + 13);
  const plans: StitchPlan[][] = [];
  const anchors: Record<string, P2> = {};
  let b = 0;
  for (let i = 0; i < n; i++) {
    const role = roles[(i + (o.seed ?? 0)) % roles.length];
    const off = r();
    const x = -i * sp + (r() - 0.5) * sp * 0.25;
    const carries = o.banners && o.banners.length && (i % (o.every ?? 3)) === 1;
    const pp = ((o.phase ?? 0) + off) % 1;
    const style = role === 'citizen' ? citizen((o.seed ?? 0) * 31 + i) : role;
    const f = figure({ role: style, pose: carries ? 'hold' : role === 'elder' ? 'limp' : 'walk', phase: pp, id: `${id}.${i}`, seed: (o.seed ?? 0) * 17 + i, height: o.height, hold: carries ? 'pole' : role === 'elder' ? 'stick' : 'none' });
    const group: StitchPlan[] = [place(f, { at: [x, 0] })];
    anchors[`w${i}`] = add(f.anchors.mouth, [x, 0]);
    if (carries && f.anchors.holdTip) {
      const t = o.banners![b++ % o.banners!.length];
      group.push(poleBanner({ text: t, top: add(f.anchors.holdTip, [x, 0]), w: o.bannerW ?? 0.17, h: 0.06, id: `${id}.${i}.banner`, cloth: [W.buff, W.weld, W.woadPale][b % 3] }));
    }
    plans.push(group);
  }
  // westmost first, so the eastern walkers overlap the ones behind them (each banner over its own pole)
  return { items: merge(...plans.reverse().flat()).items, anchors };
}

// ---------------------------------------------------------------- preview stand-ins (not the medium)
const WOOL_W = 0.0025;
function textStrokes(it: Extract<Stitch, { kind: 'text' }>) {
  const st = strokeText(it.text.replace(/[’‘]/g, "'"), { tracking: 0.6 });
  const units = Math.max(1e-6, st.width);
  let cap = Math.min(it.box.h * 0.82, (it.box.w / units) * 6);
  if (it.maxCap) cap = Math.min(cap, it.maxCap);
  const k = cap / 6;
  const tw = units * k;
  const x0 = it.align === 'left' ? it.box.x : it.align === 'right' ? it.box.x + it.box.w - tw : it.box.x + (it.box.w - tw) / 2;
  const y0 = it.valign === 'top' ? it.box.y + it.box.h - cap : it.valign === 'bottom' ? it.box.y : it.box.y + (it.box.h - cap) / 2;
  return { strokes: st.strokes.map((s) => s.map(([x, y]) => [x0 + x * k, y0 + y * k] as P2)), cap };
}

/** an SVG of a plan (y up becomes y down); fills flat with lay-direction hatching, outlines as wool-width strokes */
export function planToSVG(plan: StitchPlan, o: { pxPerM?: number; pad?: number; bg?: string } = {}) {
  const k = o.pxPerM ?? 2000, pad = o.pad ?? 0.02;
  const b = planBounds(plan);
  const Wd = (b.x1 - b.x0 + pad * 2) * k, Ht = (b.y1 - b.y0 + pad * 2) * k;
  const X = (p: P2) => `${((p[0] - b.x0 + pad) * k).toFixed(1)},${((b.y1 + pad - p[1]) * k).toFixed(1)}`;
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd.toFixed(0)}" height="${Ht.toFixed(0)}"><rect width="100%" height="100%" fill="${o.bg ?? WL.linen}"/>`];
  let hid = 0;
  for (const it of plan.items) {
    if (it.kind === 'laid' || it.kind === 'satin') {
      const a = it.angle ?? 0;
      const pid = `h${hid++}`;
      const sp = (it.kind === 'satin' ? 0.0012 : 0.0018) * k;
      out.push(`<defs><pattern id="${pid}" patternUnits="userSpaceOnUse" width="${sp.toFixed(2)}" height="${sp.toFixed(2)}" patternTransform="rotate(${((-a * 180) / Math.PI).toFixed(1)})"><rect width="100%" height="100%" fill="${it.color}"/><line x1="0" y1="0" x2="${sp.toFixed(2)}" y2="0" stroke="#000" stroke-opacity="0.18" stroke-width="${(sp * 0.25).toFixed(2)}"/></pattern></defs>`);
      out.push(`<polygon points="${it.poly.map(X).join(' ')}" fill="url(#${pid})"/>`);
    } else if (it.kind === 'knot') {
      for (const p of it.at) out.push(`<circle cx="${X(p).split(',')[0]}" cy="${X(p).split(',')[1]}" r="${(((it.size ?? 0.003) * k) / 2 + 1).toFixed(1)}" fill="${it.color}"/>`);
    } else if (it.kind === 'cross') {
      const c = (it.cell ?? 0.0025) * k * 0.45;
      for (const p of it.cells) {
        const [x, y] = X(p).split(',').map(Number);
        out.push(`<path d="M${x - c},${y - c}L${x + c},${y + c}M${x + c},${y - c}L${x - c},${y + c}" stroke="${it.color}" stroke-width="${(c * 0.6).toFixed(1)}"/>`);
      }
    } else if (it.kind === 'text') {
      const { strokes } = textStrokes(it);
      const sw = it.style === 'ink' ? 0.0008 * k : WOOL_W * k;
      for (const s of strokes) out.push(`<polyline points="${s.map(X).join(' ')}" fill="none" stroke="${it.color}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    } else if (isPath(it)) {
      const pts = it.path.map(X).join(' ');
      const closed = (it as { closed?: boolean }).closed;
      const sw = it.kind === 'ink' ? (it.width ?? 0.0008) * k : it.kind === 'split' ? WOOL_W * 0.8 * k : it.kind === 'running' ? WOOL_W * 0.6 * k : (it.width ?? WOOL_W) * k;
      const dash = it.kind === 'running' ? ` stroke-dasharray="${(0.003 * k).toFixed(1)} ${(0.002 * k).toFixed(1)}"` : it.kind === 'stem' ? ` stroke-dasharray="${(0.0034 * k).toFixed(1)} ${(0.0004 * k).toFixed(1)}"` : '';
      const col = it.kind === 'gilt' ? W.gold : it.color;
      out.push(`<${closed ? 'polygon' : 'polyline'} points="${pts}" fill="none" stroke="${col}" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${dash}${it.kind === 'ink' ? ' stroke-opacity="0.7"' : ''}/>`);
    }
  }
  out.push('</svg>');
  return out.join('\n');
}

/** draw a plan onto a 2D canvas (a flat stand-in texture until the kit renders it); y up in the plan */
export function drawPlan2D(c: CanvasRenderingContext2D, plan: StitchPlan, o: { pxPerM: number; origin: P2; alpha?: number }) {
  const k = o.pxPerM;
  const X = (p: P2): P2 => [o.origin[0] + p[0] * k, o.origin[1] - p[1] * k];
  c.save();
  c.globalAlpha = o.alpha ?? 1;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const pathOf = (ps: P2[], closed = false) => {
    c.beginPath();
    ps.forEach((p, i) => (i ? c.lineTo(...X(p)) : c.moveTo(...X(p))));
    if (closed) c.closePath();
  };
  for (const it of plan.items) {
    if (it.kind === 'laid' || it.kind === 'satin') {
      pathOf(it.poly, true);
      c.fillStyle = it.color;
      c.fill();
      // lay direction hatching
      c.save();
      c.clip();
      const bb = planBounds({ items: [it] });
      const a = it.angle ?? 0;
      const d: P2 = [Math.cos(a), Math.sin(a)], n = perp(d);
      const ctr: P2 = [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2];
      const R = Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0);
      c.strokeStyle = 'rgba(0,0,0,0.16)';
      c.lineWidth = Math.max(0.5, 0.0005 * k);
      for (let s = -R; s < R; s += it.kind === 'satin' ? 0.0012 : 0.0018) {
        const p0 = add(ctr, add(mul(n, s), mul(d, -R))), p1 = add(ctr, add(mul(n, s), mul(d, R)));
        c.beginPath();
        c.moveTo(...X(p0));
        c.lineTo(...X(p1));
        c.stroke();
      }
      c.restore();
    } else if (it.kind === 'knot') {
      c.fillStyle = it.color;
      for (const p of it.at) {
        c.beginPath();
        c.arc(...X(p), Math.max(1, ((it.size ?? 0.003) * k) / 2), 0, Math.PI * 2);
        c.fill();
      }
    } else if (it.kind === 'cross') {
      c.strokeStyle = it.color;
      const s = (it.cell ?? 0.0025) * k * 0.45;
      c.lineWidth = Math.max(1, s * 0.6);
      for (const p of it.cells) {
        const [x, y] = X(p);
        c.beginPath();
        c.moveTo(x - s, y - s);
        c.lineTo(x + s, y + s);
        c.moveTo(x + s, y - s);
        c.lineTo(x - s, y + s);
        c.stroke();
      }
    } else if (it.kind === 'text') {
      const { strokes } = textStrokes(it);
      c.strokeStyle = it.style === 'gilt' ? W.gold : it.color;
      c.lineWidth = Math.max(1, (it.style === 'ink' ? 0.0008 : WOOL_W) * k);
      for (const s of strokes) pathOf(s), c.stroke();
    } else if (isPath(it)) {
      c.strokeStyle = it.kind === 'gilt' ? W.gold : it.color;
      c.lineWidth = Math.max(1, (it.kind === 'ink' ? it.width ?? 0.0008 : it.kind === 'split' ? WOOL_W * 0.8 : it.kind === 'running' ? WOOL_W * 0.6 : it.width ?? WOOL_W) * k);
      if (it.kind === 'ink') c.globalAlpha = (o.alpha ?? 1) * 0.7;
      pathOf(it.path, (it as { closed?: boolean }).closed);
      c.stroke();
      c.globalAlpha = o.alpha ?? 1;
    }
  }
  c.restore();
}
