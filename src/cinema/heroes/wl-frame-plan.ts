import * as THREE from 'three';
import { WL } from '../songs/life/palette.ts';
import { rider, figure, pose, place, merge, asInk, type StitchPlan, type Stitch, type P2 } from './wl-figures.ts';
import { borderPlan } from './wl-border.ts';
import { loadTTF } from './blocktype.ts';
import { layout, itDrawing, hills, sun as sunArt, ellipse, type Layout, type Strokes } from './wl-frame-art.ts';

/**
 * THE LAST PANEL AS A STITCH PLAN (No. 19, builder E): the frame's linen in the needlework kit's schema (wl-stitch,
 * as published by wl-a; the types come through wl-figures). CLOTH METRES: origin at the working area's bottom-left
 * (the lower border's bottom edge, at the left roller), x right (east), y up; the area is LAST.W × LAST.H cm
 * (1.60 × 0.50 m): lower border 0..0.08, main register 0.08..0.42, upper border 0.42..0.50. The composition is
 * wl-frame-art.ts › layout (in cm, centred); here it becomes thread and ink.
 *
 * IDS (schedule, hide or unpick by prefix; nothing here is ever unpicked):
 *   last.race.ink.<k>   the k-th horseman in the designer's ink (k = 0 hindmost … 3 leading)
 *   last.race.st.<k>    the same horseman in stem stitch (outline only: the racers are half stitched)
 *   last.ground.ink / .st   the race's ground line
 *   last.hills.ink / last.hills.st (the band in sage, its line)   the far horizon under the sunrise
 *   last.sun.ink / last.sun.st (couched gilt ring and rays)       the stitched sun, half risen
 *   last.if.ink         the IF's outline, inked (the plan for the goldwork)
 *   last.if.st.I / last.if.st.F   the IF in couched gold (laid gilt, couched with madder silk; a gilt outline)
 *   last.thesis.ink / last.thesis.st   ANYONE BUILDS IT, / EVERYONE DIES (ink capitals; stem stitch in walnut)
 *   last.caption.ink    HERE THEY RACE TO BUILD AN AI SMARTER THAN US (only ever ink)
 *   last.it.<part>      IT: body, arms, mask, eyes, hatch, marks, label (only ever ink; never stitched)
 *   last.rest           THE REST IS NOT STITCHED YET (stem stitch, walnut, in the lower border's blank stretch)
 *   border.upper.* / border.lower.* / border.dawnThread   D's borders on this stretch (the callbacks above, the gold
 *                       dawn thread along the bottom edge); last.border.ink.* their inked continuation
 *   last.race.st.<k>.mallet / .malletHead   each racer's builder's mallet (a tool to build with)
 *   last.note.it        the designer's note for the embroiderers in small ink capitals (DO NOT STITCH, with a stroke
 *                       to IT)
 */

export interface LastWords {
  race: string;
  it: string;
  thesis: string[];
  if: string;
  unfinished: string;
  /** the designer's note for the embroiderers (copy.ts › E_FRAME.notes) */
  notes?: { it: string };
}

/** colours by meaning (WL) */
const C = {
  ink: WL.ink,
  thesis: WL.walnut,
  gold: WL.gold,
  couch: WL.madder,
  hills: WL.sage,
  line: WL.walnut,
};

/** the racers' horses and riders, hindmost → leading */
const RACERS = [
  { coat: WL.buff, far: WL.madder, role: 'racer' },
  { coat: WL.weld, far: WL.sage, role: 'racer' },
  { coat: WL.ash, far: WL.woad, role: 'racer' },
  { coat: WL.sage, far: WL.weld, role: 'racer' },
] as const;

/** humanity on the hill: how many, their span along the hill from its west end (m), their standing height (m), how far
 *  above the hill's lower edge their feet are (m), the cheer's arm (rad), and how far they keep from the parked needle (m) */
export const PEOPLE = { n: 13, x0: 0.012, x1: 0.302, h: 0.056, foot: 0.002, arm: 2.1, clear: 0.013 };
/** the racers' size (horse length, m) and how far below the caption they keep */
export const RACE = { len: 0.118, n: 4 };

/** re-id every item of a plan: `${prefix}.${n}` keeps the item's own part names after the old prefix's first segment */
function reid(plan: StitchPlan, prefix: string): StitchPlan {
  return {
    items: plan.items.map((it, i) => ({ ...it, id: `${prefix}.${it.id ? it.id.split('.').slice(1).join('.') || i : i}` }) as Stitch),
  };
}

/** cm (centred) → cloth metres */
function toCloth(L: Layout) {
  return (p: [number, number]): P2 => [(p[0] + L.W / 2) / 100, (p[1] + L.H / 2) / 100];
}

let ttfP: ReturnType<typeof loadTTF> | null = null;

/** the IF's letters as closed outlines (cloth m), from Fraunces 700, left baseline at (x, y), cap height `cap` */
async function ifOutlines(text: string, x: number, y: number, cap: number) {
  ttfP ??= loadTTF('/fonts/static/Fraunces-700.ttf');
  const ttf = await ttfP;
  const out: { ch: string; polys: P2[][]; x0: number; x1: number }[] = [];
  let cx = x;
  const track = cap * 0.06;
  for (const ch of text) {
    const shapes: THREE.Shape[] = ttf.shapes(ch);
    const polys: P2[][] = [];
    for (const s of shapes) {
      polys.push(s.getPoints(10).map((p) => [cx + p.x * cap, y + p.y * cap] as P2));
      for (const h of s.holes) polys.push(h.getPoints(10).map((p) => [cx + p.x * cap, y + p.y * cap] as P2));
    }
    const adv = ttf.adv(ch) * cap;
    out.push({ ch, polys, x0: cx, x1: cx + adv });
    cx += adv + track;
  }
  return out;
}

/** strokes (cm) → ink items (cloth m) */
function inkItems(s: Strokes, id: string, X: (p: [number, number]) => P2, width: number, seq0 = 0): Stitch[] {
  return s.filter((p) => p.length > 1).map((p, i) => ({ kind: 'ink', color: C.ink, id: `${id}.${i}`, path: p.map(X), width, seq: seq0 + i * 1e-3 }) as Stitch);
}

/**
 * The whole last panel as one plan, plus its anchors (cloth m). Async: the IF's letterforms come from the Fraunces
 * TrueType outlines.
 */
export async function lastPlan(words: LastWords) {
  const L = layout();
  const X = toCloth(L);
  const k = L.k;
  const items: Stitch[] = [];
  const add = (p: StitchPlan | Stitch[]) => items.push(...(Array.isArray(p) ? p : p.items));
  const m = (cm: number) => cm / 100;

  // ---- the borders (D's): the stitched stretch, then the designer's ink, then blank linen
  const upperEnd = 1.02;
  const lowerEnd = 0.88;
  add(
    borderPlan({
      band: 'upper',
      x0: 0,
      x1: upperEnd,
      y0: 0.42,
      h: 0.08,
      specials: (['ice', 'nest', 'wire', 'reactor', 'ladder', 'chip'] as const).map((motif, i) => ({ motif, x: 0.08 + i * 0.165 })),
      seed: 19,
    }),
  );
  add(reid(asInk(borderPlan({ band: 'upper', x0: upperEnd, x1: upperEnd + 0.1, y0: 0.42, h: 0.08, seed: 19, edge: true })), 'last.border.ink.upper'));
  add(borderPlan({ band: 'lower', x0: 0, x1: lowerEnd, y0: 0, h: 0.08, goldThread: true, seed: 23 }));
  add(reid(asInk(borderPlan({ band: 'lower', x0: lowerEnd, x1: lowerEnd + 0.08, y0: 0, h: 0.08, seed: 23, goldThread: false })), 'last.border.ink.lower'));

  // ---- the far horizon and the sun (the sunrise the IF stands in)
  const hl = hills(L);
  add(inkItems([hl.top], 'last.hills.ink', X, 0.0008));
  items.push({ kind: 'laid', color: C.hills, id: 'last.hills.st.band', poly: hl.band.map(X), angle: 0.0, couch: WL.sage });
  items.push({ kind: 'stem', color: C.line, id: 'last.hills.st.line', path: hl.top.map(X) });
  // the IF's letterforms, known before the sun so its gilt can stop at the F (below)
  const ifs = await ifOutlines(words.if, m(L.ifBox.x + L.W / 2), m(L.ifBox.y + L.H / 2), m(L.ifBox.cap));
  const sp = sunArt(L);
  add(inkItems([sp.disc, ...sp.rays], 'last.sun.ink', X, 0.0007));
  // the sun: a ring of couched gilt (the disc's interior left bare, so the real sun can shine through it) and its rays
  const ring = ellipse(L.sun.x, L.sun.y, L.sun.r, L.sun.r, 64).filter(([, y]) => y >= L.sun.y - 0.2);
  // the sun's gilt stops at the F: laid across its open counter it read as cracks in the letter
  const fBox = { x0: ifs[ifs.length - 1].x0, x1: ifs[ifs.length - 1].x1, y0: m(L.ifBox.y + L.H / 2), y1: m(L.ifBox.y + L.H / 2) + m(L.ifBox.cap) };
  const clear = (path: P2[]) => {
    const runs: P2[][] = [];
    let run: P2[] = [];
    for (const p of path) {
      const inside = p[0] > fBox.x0 && p[0] < fBox.x1 && p[1] > fBox.y0 && p[1] < fBox.y1;
      if (inside) {
        if (run.length > 1) runs.push(run);
        run = [];
      } else run.push(p);
    }
    if (run.length > 1) runs.push(run);
    return runs;
  };
  clear(ring.map(X)).forEach((path, i) => items.push({ kind: 'gilt', color: C.gold, id: `last.sun.st.ring.${i}`, path }));
  const ring2 = ellipse(L.sun.x, L.sun.y, L.sun.r * 0.84, L.sun.r * 0.84, 56).filter(([, y]) => y >= L.sun.y - 0.2);
  clear(ring2.map(X)).forEach((path, i) => items.push({ kind: 'gilt', color: C.gold, id: `last.sun.st.ring2.${i}`, path }));
  sp.rays.forEach((r, i) => clear(r.map(X)).forEach((path, j) => items.push({ kind: 'gilt', color: C.gold, id: `last.sun.st.ray.${i}.${j}`, path })));

  // ---- the IF: inked outline (the plan), then couched gold (laid gilt couched with madder silk, a gilt outline)
  ifs.forEach((g, gi) => {
    g.polys.forEach((poly, pi) => items.push({ kind: 'ink', color: C.ink, id: `last.if.ink.${gi}.${pi}`, path: [...poly, poly[0]], width: 0.0008 }));
  });
  ifs.forEach((g) => {
    // a contour wound against the first is a hole; one wound with it is more letter (Fraunces' F is its body and, overlapping it, its middle arm: read as a hole, the arm was left bare)
    const area = (poly: P2[]) => poly.reduce((a, p, i) => a + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0);
    const sign = Math.sign(area(g.polys[0]));
    const solids = g.polys.filter((poly) => Math.sign(area(poly)) === sign);
    const holes = g.polys.filter((poly) => Math.sign(area(poly)) !== sign);
    solids.forEach((outer, i) => items.push({ kind: 'laid', color: C.gold, id: `last.if.st.${g.ch}.fill.${i}`, poly: outer, holes, angle: Math.PI / 2, couch: C.couch, metal: true } as Stitch));
    for (const [pi, poly] of g.polys.entries()) items.push({ kind: 'gilt', color: C.gold, id: `last.if.st.${g.ch}.line${pi}`, path: poly, closed: true });
  });

  // ---- HUMANITY ON THE HILL: stitched on "humanity" in the final, from the sun outward: the people standing at the foot
  // of the gold IF, hands up in the morning. The last panel has nobody in it but the racers until they're called.
  const hx = (u: number) => m(L.horizon.x0 + L.W / 2) + PEOPLE.x0 + (PEOPLE.x1 - PEOPLE.x0) * u;
  const footY = m(L.horizon.y - 3.6 * k + L.H / 2) + PEOPLE.foot;
  const sunX = m(L.sun.x + L.W / 2);
  const order = [...Array(PEOPLE.n).keys()].sort((a, b) => Math.abs(hx(a / (PEOPLE.n - 1)) - sunX) - Math.abs(hx(b / (PEOPLE.n - 1)) - sunX));
  order.forEach((i, rank) => {
    // nobody stands where the parked needle's thread runs
    const x0 = hx(i / (PEOPLE.n - 1));
    const nx = m(L.needle.inX + L.W / 2);
    const x = Math.abs(x0 - nx) < PEOPLE.clear ? nx + PEOPLE.clear * (x0 >= nx ? 1 : -1) : x0;
    const child = i % 4 === 2;
    const cheer = { ...pose('raiseHigh'), arm: [PEOPLE.arm, 0.25] as [number, number] };
    const fig = figure({ role: child ? 'child' : 'citizen', seed: 300 + i, pose: i % 2 ? cheer : 'raise', id: `last.people.${String(rank).padStart(2, '0')}`, height: PEOPLE.h * (1 + (((i * 7) % 5) - 2) * 0.03), wobble: 0.003, facing: x < sunX ? 1 : -1, skin: WL.buff });
    add(place(fig, { at: [x, footY + (i % 3) * 0.0015] }));
  });

  // ---- the thesis beside it: two lines of Roman capitals (ink first, then stem stitch in walnut)
  const capT = m(L.thesis.cap);
  const tx = m(L.thesis.x + L.W / 2);
  const box1 = { x: tx, y: m(L.thesis.y1 + L.H / 2) - capT * 0.1, w: m(L.W / 2 - 46 * k) - tx + 0.8, h: capT * 1.2 };
  const box2 = { x: tx, y: m(L.thesis.y2 + L.H / 2) - capT * 0.1, w: box1.w, h: capT * 1.2 };
  for (const [i, box] of [box1, box2].entries()) {
    items.push({ kind: 'text', text: words.thesis[i + 1], box, style: 'ink', align: 'left', valign: 'bottom', maxCap: capT, color: C.ink, id: `last.thesis.ink.${i}` } as Stitch);
  }
  for (const [i, box] of [box1, box2].entries()) {
    items.push({ kind: 'text', text: words.thesis[i + 1], box, style: 'stem', align: 'left', valign: 'bottom', maxCap: capT, color: C.thesis, id: `last.thesis.st.${i}` } as Stitch);
  }

  // ---- the caption (only ever ink): two lines under the thesis
  const capC = m(L.caption.cap);
  const cx = m(L.caption.x + L.W / 2);
  const [c1, c2] = splitCaption(words.race);
  items.push({ kind: 'text', text: c1, box: { x: cx, y: m(L.caption.y1 + L.H / 2) - capC * 0.1, w: 0.62, h: capC * 1.25 }, style: 'ink', align: 'left', valign: 'bottom', maxCap: capC, color: C.ink, id: 'last.caption.ink.0' } as Stitch);
  items.push({ kind: 'text', text: c2, box: { x: cx, y: m(L.caption.y2 + L.H / 2) - capC * 0.1, w: 0.62, h: capC * 1.25 }, style: 'ink', align: 'left', valign: 'bottom', maxCap: capC, color: C.ink, id: 'last.caption.ink.1' } as Stitch);

  // ---- the race: four horsemen galloping east, each inked and half stitched (outline only), mallets raised
  const gY = m(L.ground.y + L.H / 2);
  const ground: P2[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = m(L.ground.x0 + L.W / 2) + ((m(L.ground.x1) - m(L.ground.x0)) * i) / 60;
    ground.push([x, gY - 0.004 + Math.sin(i * 0.9) * 0.0018]);
  }
  items.push({ kind: 'ink', color: C.ink, id: 'last.ground.ink', path: ground, width: 0.0009 });
  items.push({ kind: 'stem', color: C.line, id: 'last.ground.st', path: ground });
  const x0 = m(L.race.x0 + L.W / 2) + 0.06;
  const x1 = m(L.race.x1 + L.W / 2) + 0.02;
  const racerAt: P2[] = [];
  for (let i = 0; i < RACE.n; i++) {
    const u = i / (RACE.n - 1);
    const at: P2 = [x0 + (x1 - x0) * u, gY + (i % 2 ? 0.006 : 0)];
    racerAt.push(at);
    const R = RACERS[i % RACERS.length];
    const phase = (i * 0.29 + 0.1) % 1;
    const len = RACE.len * (i % 2 ? 0.96 : 1);
    const ink = rider({ len, phase, id: 'r', coat: R.coat, far: R.far, ink: true, seed: 31 + i });
    const st = rider({ len, phase, id: 'r', coat: R.coat, far: R.far, outlineOnly: true, seed: 31 + i });
    add(reid(place(ink, { at }), `last.race.ink.${i}`));
    add(reid(place(st, { at }), `last.race.st.${i}`));
    // the builder's mallet in the rider's hand: a handle and a head (inked; stitched with the racer)
    const hand = st.anchors.hand ?? st.anchors.head;
    const h0: P2 = [at[0] + hand[0], at[1] + hand[1]];
    const h1: P2 = [h0[0] + 0.006, h0[1] + 0.03];
    const head: P2[] = [[h1[0] - 0.012, h1[1] - 0.002], [h1[0] + 0.012, h1[1] + 0.004], [h1[0] + 0.013, h1[1] - 0.004], [h1[0] - 0.011, h1[1] - 0.009]];
    items.push({ kind: 'ink', color: C.ink, id: `last.race.ink.${i}.mallet`, path: [h0, h1], width: 0.0008 });
    items.push({ kind: 'ink', color: C.ink, id: `last.race.ink.${i}.malletHead`, path: [...head, head[0]], width: 0.0008 });
    items.push({ kind: 'stem', color: C.line, id: `last.race.st.${i}.mallet`, path: [h0, h1] });
    items.push({ kind: 'satin', color: WL.oak, id: `last.race.st.${i}.malletHead`, poly: head, angle: 0.2 } as Stitch);
  }

  // ---- IT: a vast shape only drawn in ink (never stitched), its name on a scroll
  const it = itDrawing(L);
  add(inkItems([it.body], 'last.it.body', X, 0.0013));
  add(inkItems(it.folds, 'last.it.folds', X, 0.0009));
  add(inkItems(it.arms, 'last.it.arms', X, 0.001));
  add(inkItems(it.suckers, 'last.it.suckers', X, 0.0006));
  add(inkItems(it.mask, 'last.it.mask', X, 0.0011));
  add(inkItems(it.maskShade, 'last.it.maskShade', X, 0.0005));
  add(inkItems(it.eyes, 'last.it.eyes', X, 0.0007));
  add(inkItems(it.pupils.map(([x, y]) => [[x - 0.1 * k, y], [x + 0.1 * k, y]] as [number, number][]), 'last.it.pupils', X, 0.0028 * k));
  add(inkItems(it.hatch, 'last.it.hatch', X, 0.00045));
  add(inkItems(it.marks, 'last.it.marks', X, 0.0004));
  add(inkItems(it.scroll, 'last.it.scroll', X, 0.0008));
  const lab = it.label;
  const labCap = m(lab.cap);
  items.push({ kind: 'text', text: words.it, box: { x: m(lab.x + L.W / 2) - labCap * 1.2, y: m(lab.y + L.H / 2) - 0.002, w: labCap * 2.4, h: labCap * 1.15 }, style: 'ink', align: 'center', valign: 'bottom', maxCap: labCap, color: C.ink, width: 0.0018, id: 'last.it.label' } as Stitch);

  // ---- THE REST IS NOT STITCHED YET, in the lower border's blank stretch (the last thing stitched)
  const rest = L.rest;
  const restBox = { x: m(rest.x + L.W / 2), y: 0.012, w: 1.56 - m(rest.x + L.W / 2), h: 0.056 };
  items.push({ kind: 'text', text: words.unfinished, box: restBox, style: 'stem', align: 'center', valign: 'middle', maxCap: 0.021, color: C.thesis, id: 'last.rest' } as Stitch);

  // ---- the designer's note for the embroiderers (ink, small)
  if (words.notes) {
    const N = words.notes;
    const nc = 0.0095;
    const note = (id: string, text: string, x: number, y: number, w: number) =>
      items.push({ kind: 'text', text, box: { x, y, w, h: nc * 1.3 }, style: 'ink', align: 'left', valign: 'bottom', maxCap: nc, color: C.ink, width: 0.0006, id } as Stitch);
    note('last.note.it', N.it, 0.9, 0.318, 0.19);
    items.push({ kind: 'ink', color: C.ink, id: 'last.note.it.arrow', path: [[1.065, 0.322], [1.1, 0.318], [1.128, 0.306]], width: 0.0006 });
    items.push({ kind: 'ink', color: C.ink, id: 'last.note.it.arrowHead', path: [[1.118, 0.315], [1.128, 0.306], [1.116, 0.302]], width: 0.0006 });
  }

  const anchors = {
    ifStart: X([L.ifStart.x, L.ifStart.y]),
    sun: X([L.sun.x, L.sun.y]),
    racers: racerAt,
    restBox,
    thesis1: box1,
    thesis2: box2,
    ifBox: { x: ifs[0].x0, y: m(L.ifBox.y + L.H / 2), w: ifs[ifs.length - 1].x1 - ifs[0].x0, h: m(L.ifBox.cap) },
  };
  return { plan: merge({ items }), anchors, layout: L };
}
export type LastPlan = Awaited<ReturnType<typeof lastPlan>>;

/** HERE THEY RACE TO BUILD AN AI SMARTER THAN US → two balanced lines */
export function splitCaption(s: string): [string, string] {
  const w = s.split(' ');
  let best = 1;
  let bestD = Infinity;
  for (let i = 1; i < w.length; i++) {
    const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
}
