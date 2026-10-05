import { WL } from '../palette.ts';
import { SHARED, C_V3 } from '../copy.ts';
import { figure, banderole, place } from '../../../heroes/wl-figures.ts';
import type { V3Times } from './c-time.ts';
import { h1, lerp, merge, rect, wave, type P2, type Sched, type Stitch, type StitchPlan } from './c-plan.ts';
import { barrel, burst, destroyer, submarine } from './c-motifs.ts';

/**
 * PANEL 3 · 27 OCTOBER 1962 · B-59 (builder C; the panel's design, imported by any builder's wide shot).
 *
 * The Bayeux idiom, read left to right: a U.S. destroyer on a band of Bayeux sea drops depth charges (barrels
 * stitched one under the other as they sink, a stitched flipbook of the fall; ash bursts round a madder heart)
 * on a Soviet submarine below, shown in CUTAWAY (the Bayeux draws men as big as their boats; here the joke is the
 * cutaway): its inside in madder wool, three officers, its nuclear torpedo in the bow tube. Each officer's
 * banderole rises through the hull and the sea into the clear sky over it: LAUNCH, LAUNCH, NO. The third
 * officer faces the other two and raises his hand. Along the top, the deadpan captions; beside NO in the sky,
 * AND NOBODY FIRED; at the east end the sub has surfaced beside the ship. The rule is the hero: the caption says
 * all three had to agree; the officer is a role, never named.
 *
 * Panel-local metres (c-plan.ts): x from the panel's west edge, y up from the bottom hem; the main register is
 * 0.08–0.42. `panel3()` is the timeless plan (ids 'p3.*'); `panel3Sched(T)` is when its parts are worked (the
 * words that stitch them); everything not scheduled is already stitched when v3 opens. P3.poi has the cameras'
 * fixed points.
 */

/** the panel's length (m): wl-hall's panel map gives the real stretch; the content sits inside it */
export const P3_LEN = 5.0;

/** layout constants (panel-local m) */
export const P3 = {
  /** the sea's surface (the crest line) */
  surface: 0.312,
  /** the top caption band */
  capY0: 0.374,
  capY1: 0.414,
  /** the destroyer: west end, waterline, length */
  ship: { x: 0.28, L: 1.0 },
  /** the submarine in cutaway */
  sub: { x: 1.3, y: 0.086, L: 2.3, H: 0.21 },
  /** the three officers' feet x (the third faces the other two), their standing height */
  officers: [2.03, 2.26, 2.68] as const,
  offH: 0.158,
  /** the banderoles in the sky band: centre x, centre y, width */
  scrolls: [
    [1.98, 0.331, 0.2],
    [2.28, 0.352, 0.2],
    [2.66, 0.336, 0.12],
  ] as const,
  scrollH: 0.034,
  /** AND NOBODY FIRED, in the sky beside NO */
  nobody: { x: 2.8, y: 0.318, w: 0.62, h: 0.036 },
  /** the surfaced sub and the ship at the east end */
  after: { x: 3.75 },
  /** points of interest (cameras; panel-local m) */
  poi: {
    ship: [0.8, 0.33] as P2,
    charges: [1.0, 0.22] as P2,
    sub: [2.45, 0.18] as P2,
    torpedo: [3.35, 0.17] as P2,
    officers: [2.35, 0.18] as P2,
    hand: [2.64, 0.27] as P2,
    no: [2.66, 0.336] as P2,
    nobody: [3.11, 0.336] as P2,
  },
};

/** the four depth charges' sinking positions (west to east, each deeper) */
const FALL: P2[] = [
  [0.4, 0.272],
  [0.6, 0.235],
  [0.82, 0.2],
  [1.06, 0.17],
];
/** the bursts round the sub's stern: x, y, radius */
const BURSTS: [number, number, number][] = [
  [1.22, 0.22, 0.038],
  [1.1, 0.125, 0.03],
  [1.44, 0.29, 0.026],
];

/** the panel's stitch plan (timeless; ids 'p3.*') */
export function panel3(): StitchPlan {
  const items: Stitch[] = [];
  const add = (p: StitchPlan) => items.push(...p.items);
  const S = P3.surface;

  // ---- THE SEA: a laid band under the crests, then sparse deep-water lines
  items.push({ kind: 'laid', color: WL.woadPale, id: 'p3.sea.band.fill', poly: [...wave(0.04, P3_LEN - 0.04, S, 0.006, 0.16, 1, 0.01), [P3_LEN - 0.04, S - 0.034], [0.04, S - 0.034]], angle: 0, couch: WL.woad });
  items.push({ kind: 'stem', color: WL.woad, id: 'p3.sea.crest', path: wave(0.04, P3_LEN - 0.04, S, 0.006, 0.16, 1, 0.008) });
  items.push({ kind: 'stem', color: WL.woad, id: 'p3.sea.crest', path: wave(0.07, P3_LEN - 0.07, S - 0.017, 0.005, 0.13, 3, 0.008) });
  for (let i = 0; i < 4; i++) {
    const y = S - 0.075 - i * 0.045;
    items.push({ kind: 'stem', color: WL.woadPale, id: 'p3.sea.deep', path: wave(0.1 + 0.07 * (i % 2), P3_LEN - 0.1, y, 0.004, 0.22 + 0.03 * i, 5 + i, 0.012) });
  }
  // a few Bayeux fish in the deep
  for (let i = 0; i < 6; i++) {
    const x = 0.3 + i * 0.2 + h1(i) * 0.08 + (i > 2 ? 2.9 : 0);
    const y = 0.12 + h1(i + 9) * 0.08;
    items.push({ kind: 'stem', color: WL.sage, id: 'p3.sea.fish', path: [[x, y], [x + 0.025, y + 0.008], [x + 0.045, y], [x + 0.025, y - 0.008], [x, y], [x - 0.01, y + 0.008], [x - 0.01, y - 0.008], [x, y]] });
  }

  // ---- THE SHIP and its name; the first caption
  add(destroyer(P3.ship.x, S, P3.ship.L, 'p3.ship'));
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.ship.name', text: C_V3.ship, box: { x: P3.ship.x + 0.08, y: S + 0.048, w: 0.18, h: 0.018 }, style: 'stem', align: 'left' });
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.cap1', text: SHARED.panels.b59.captions[0], box: { x: 0.12, y: P3.capY0, w: 1.6, h: P3.capY1 - P3.capY0 }, style: 'stem', align: 'left' });

  // ---- THE DEPTH CHARGES (the flipbook of the fall) and the bursts
  FALL.forEach(([x, y], i) => {
    add(barrel(x, y, 0.016, 0.5 + i * 0.7, `p3.charge.${i}`));
    if (i > 0) items.push({ kind: 'knot', color: WL.woadPale, id: `p3.charge.${i}.wake`, at: [0.3, 0.55, 0.8].map((k) => [lerp(FALL[i - 1][0], x, k), lerp(FALL[i - 1][1], y, k)] as P2), size: 0.003 });
  });
  BURSTS.forEach(([x, y, r], i) => add(burst(x, y, r, 11 + i * 5, `p3.burst.${i}`)));

  // ---- THE SUBMARINE in cutaway, its name on the sail, the torpedo's tag
  const sub = submarine(P3.sub.x, P3.sub.y, P3.sub.L, P3.sub.H, 'p3.sub');
  add(sub.plan);
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.sub.name', text: C_V3.boat, box: sub.nameBox, style: 'stem', align: 'center' });
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.torpedo.tag', text: C_V3.torpedo, box: { x: sub.torpedoBox.x0 - 0.04, y: P3.sub.y - 0.034, w: 0.4, h: 0.024 }, style: 'stem', align: 'left' });

  // ---- THE THREE OFFICERS (B's people); the third faces the other two, his near arm raised ("no")
  const floor = sub.interior.y0 + 0.004;
  const [x1, x2, x3] = P3.officers;
  const o1 = figure({ role: 'officer', pose: 'point', id: 'p3.officer1', height: P3.offH, facing: 1, seed: 1 });
  const o2 = figure({ role: 'officer', pose: 'talk', id: 'p3.officer2', height: P3.offH, facing: 1, seed: 2 });
  const o3 = figure({ role: 'officer', pose: 'raise', id: 'p3.officer3', height: P3.offH, facing: -1, seed: 3 });
  add(place(o1, { at: [x1, floor] }));
  add(place(o2, { at: [x2, floor] }));
  add(place(o3, { at: [x3, floor] }));
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.cap2', text: SHARED.panels.b59.captions[1], box: { x: 1.78, y: P3.capY0, w: 1.75, h: P3.capY1 - P3.capY0 }, style: 'stem', align: 'left' });

  // ---- THE VOTES: a banderole from each mouth up through the hull and the sea into the sky
  const mouth = (f: typeof o1, x: number): P2 => [x + f.anchors.mouth[0], floor + f.anchors.mouth[1]];
  const mouths = [mouth(o1, x1), mouth(o2, x2), mouth(o3, x3)];
  SHARED.panels.b59.votes.forEach((word, i) => {
    const [cx, cy, w] = P3.scrolls[i];
    add(banderole({ text: word, from: mouths[i], at: [cx, cy], w, h: P3.scrollH, id: `p3.vote${i}`, ink: i === 2 ? WL.madderDeep : WL.walnut, mirror: i === 2, curl: 0.8 }));
  });

  // ---- AFTER: AND NOBODY FIRED in the sky beside NO; the sub surfaced beside the ship at the east end
  const N = P3.nobody;
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.nobody', text: SHARED.panels.b59.after, box: { x: N.x, y: N.y, w: N.w, h: N.h }, style: 'stem', align: 'left' });
  const A = P3.after.x;
  add(destroyer(A + 0.45, S, 0.55, 'p3.after.ship'));
  const hull: P2[] = [[A - 0.05, S - 0.012], [A + 0.38, S - 0.012], [A + 0.42, S + 0.006], [A - 0.02, S + 0.012]];
  items.push(
    { kind: 'laid', color: WL.ash, id: 'p3.after.sub.fill', poly: hull, angle: 0 },
    { kind: 'stem', color: WL.walnut, id: 'p3.after.sub', path: hull, closed: true },
    { kind: 'laid', color: WL.ash, id: 'p3.after.sail.fill', poly: rect(A + 0.12, S + 0.008, A + 0.2, S + 0.05), angle: Math.PI / 2 },
    { kind: 'stem', color: WL.walnut, id: 'p3.after.sail', path: rect(A + 0.12, S + 0.008, A + 0.2, S + 0.05), closed: true },
  );
  add(place(figure({ role: 'sailor', pose: 'wonder', id: 'p3.after.sailor', height: 0.055, facing: 1, detail: 'simple' }), { at: [A + 0.16, S + 0.05] }));
  return merge({ items });
}

/** when Panel 3's parts are worked (song seconds, keyed to the sung words): [id prefix, t0, t1] */
export function panel3Sched(T: V3Times): Sched {
  const s: Sched = [
    // the first caption on "Cuban Missile Crisis,"
    ['p3.cap1', T.cuban, T.crisis + 0.25],
    // the barrels sink one under the other from "Missile" to "Crisis,"; the bursts on "Crisis,"
    ...FALL.map((_, i): [string, number, number] => [`p3.charge.${i}`, lerp(T.missile, T.crisis, i / FALL.length), lerp(T.missile, T.crisis, i / FALL.length) + 0.1]),
    ...BURSTS.map((_, i): [string, number, number] => [`p3.burst.${i}`, T.crisis + i * 0.14, T.crisis + i * 0.14 + 0.24]),
    // the warhead and its tag on "nuke:"
    ['p3.sub.warhead', T.nuke - 0.06, T.nuke + 0.3],
    ['p3.torpedo.tag', T.nuke + 0.08, T.three - 0.15],
    // the second caption on "three officers had to agree"
    ['p3.cap2', T.three, T.agree + 0.2],
    // LAUNCH on "said", LAUNCH on "launch."
    ['p3.vote0', T.said1 - 0.06, T.launch + 0.06],
    ['p3.vote1', T.launch - 0.04, T.launch + 0.46],
    // the third officer's hand goes up on "no." and NO rises
    ['p3.officer3.armNear', T.no - 0.22, T.no + 0.06],
    ['p3.officer3.handNear', T.no + 0.0, T.no + 0.14],
    ['p3.vote2', T.no - 0.06, T.no + 0.34],
    // AND NOBODY FIRED on "One voice,"
    ['p3.nobody', T.one2, T.here - 0.12],
  ];
  return s;
}
