import { WL } from '../palette.ts';
import { SHARED, C_V3 } from '../copy.ts';
import { figure, banderole, place, destroyer, depthCharge, submarine, torpedo } from '../../../heroes/wl-figures.ts';
import type { V3Times } from './c-time.ts';
import { clipPathsOutside, cutHoles, h1, lerp, merge, recouch, relay, silhouette, wave, type P2, type Sched, type Stitch, type StitchPlan } from './c-plan.ts';

/**
 * PANEL 3 · 27 OCTOBER 1962 · B-59 (builder C; the panel's design, imported by any builder's wide shot).
 *
 * The Bayeux idiom, read left to right: a U.S. destroyer on a band of Bayeux sea drops depth charges (drums
 * stitched one under the other as they sink, a stitched flipbook of the fall; ash bursts) on a Soviet submarine
 * forced up under the waves, shown in CUTAWAY (the Bayeux draws men as big as their boats; here the joke is the
 * cutaway): its inside in madder wool, three officers in the room by the bow, its nuclear torpedo in the tube.
 * Each officer's banderole rises through the hull into the clear sky over the sea: LAUNCH, LAUNCH, NO. The third
 * officer faces the other two and raises his hand. Along the top, the deadpan captions; beside NO in the sky,
 * AND NOBODY FIRED; at the east end the sub rides on the surface beside the ship. The rule is the hero: the
 * caption says all three had to agree; the officer is a role, never named.
 *
 * The people and props are B's (wl-figures). Panel-local metres (c-plan.ts): x from the panel's west edge, y up
 * from the bottom hem; the main register is 0.08–0.42. `panel3()` is the timeless plan (ids 'p3.*');
 * `panel3Sched(T)` says when its parts are worked (the words that stitch them); everything unscheduled is already
 * stitched when v3 opens. P3.poi has the cameras' fixed points.
 */

/** the panel's length (m): wl-hall's panel map gives the real stretch; the content sits inside it */
export const P3_LEN = 4.5;

/** layout constants (panel-local m) */
export const P3 = {
  /** the sea's surface (the crest line) */
  surface: 0.333,
  /** the top caption band */
  capY0: 0.376,
  capY1: 0.415,
  /** the destroyer (centre x, length) */
  ship: { x: 0.42, len: 0.6 },
  /** the submarine in cutaway: keel midships, length, hull height; the sail and periscopes squashed to fit under the captions */
  sub: { x: 2.45, y: 0.09, len: 1.7, h: 0.225, sailTop: 0.368, scopeTop: 0.372 },
  /** the sail's shift aft (m): it stands over the stern, the sky over the officers clear */
  sailShift: -0.6,
  /** the three officers' feet x (the third faces the other two) and standing height */
  officers: [2.33, 2.49, 2.71] as const,
  offH: 0.113,
  /** the banderoles in the sky band: centre x, centre y, width (sweep 7: the second sat at 0.357 and its top roll
   *  touched the caption's THREE over it; now it stands a shade higher than the first, clear of the caption) */
  scrolls: [
    [2.31, 0.35, 0.15],
    [2.5, 0.3515, 0.15],
    [2.72, 0.35, 0.1],
  ] as const,
  scrollH: 0.03,
  /** AND NOBODY FIRED, in the sky beside NO */
  nobody: { x: 2.8, y: 0.336, w: 0.62, h: 0.03 },
  /** the first caption over the falling charges, the second over the sub */
  cap1: { x: 0.78, w: 1.36 },
  cap2: { x: 2.22, w: 1.7 },
  /** the surfaced sub and the ship at the east end */
  after: { x: 3.95 },
  /** points of interest (cameras; panel-local m) */
  poi: {
    ship: [0.45, 0.36] as P2,
    charges: [0.85, 0.25] as P2,
    sub: [2.45, 0.2] as P2,
    torpedo: [3.1, 0.18] as P2,
    officers: [2.52, 0.2] as P2,
    hand: [2.66, 0.27] as P2,
    no: [2.72, 0.35] as P2,
    nobody: [3.0, 0.351] as P2,
  },
};

/** the four depth charges' sinking positions (west to east, each deeper): the flipbook of the fall */
const FALL: P2[] = [
  [0.3, 0.3],
  [0.56, 0.262],
  [0.84, 0.224],
  [1.12, 0.188],
];
/** the bursts round the sub's stern: x, y, drum radius */
const BURSTS: [number, number, number][] = [
  [1.38, 0.23, 0.014],
  [1.22, 0.14, 0.012],
  [1.5, 0.31, 0.011],
];

/** squash a plan's points above a pivot height (the sail and periscopes under the caption band) */
function squashAbove(plan: StitchPlan, prefix: string, pivot: number, top: number): StitchPlan {
  let hi = -Infinity;
  const each = (f: (p: P2) => void) =>
    plan.items.forEach((it) => {
      if (!(it.id ?? '').startsWith(prefix)) return;
      const pts = 'poly' in it ? it.poly : 'at' in it ? it.at : 'path' in it ? it.path : [];
      pts.forEach(f);
    });
  each((p) => (hi = Math.max(hi, p[1])));
  if (!(hi > top)) return plan;
  const k = (top - pivot) / (hi - pivot);
  const items = plan.items.map((it): Stitch => {
    if (!(it.id ?? '').startsWith(prefix)) return it;
    const m = (ps: P2[]) => ps.map(([x, y]) => [x, y > pivot ? pivot + (y - pivot) * k : y] as P2);
    if ('poly' in it) return { ...it, poly: m(it.poly) };
    if ('at' in it) return { ...it, at: m(it.at) };
    if ('path' in it) return { ...it, path: m(it.path) };
    return it;
  });
  return { items };
}

/** move the items under any of the prefixes along x */
function shiftX(plan: StitchPlan, prefixes: string[], dx: number): StitchPlan {
  const hit = (id?: string) => prefixes.some((p) => (id ?? '').startsWith(p));
  const m = (ps: P2[]) => ps.map(([x, y]) => [x + dx, y] as P2);
  return {
    items: plan.items.map((it): Stitch => {
      if (!hit(it.id)) return it;
      if ('poly' in it) return { ...it, poly: m(it.poly) };
      if ('at' in it) return { ...it, at: m(it.at) };
      if ('path' in it) return { ...it, path: m(it.path) };
      return it;
    }),
  };
}

/** A NUCLEAR TORPEDO's box width: it ends inside the room, short of the bow (it ran on over the hull's red and grey) */
const TORPEDO_TAG_W = 0.3;
/** the tag's letters lie this much (m) over the room's laid floor (sweep 10 round 3: at 0 the floor's couching rows
 * cut every letter into dots; 128.4-132.2 it could not be read) */
const TORPEDO_TAG_RAISE = 0.0013;
/** the tag's wool: cream on the dark room (WL.goldHot, raised, glowed orange there) */
const TORPEDO_TAG_COL = WL.linen;
/** the control room's ground: the dim red battle-light (its wool, the couching), and the pale wool of faces and hands */
const ROOM = { wool: '#5E2219', couch: '#4A1A13', skin: WL.linen };
/** the officers' coats: dark blue with a paler far sleeve; the hat band gold; a beard on the eldest, the one who says no */
const OFFICER_LOOK = [
  { tunic: '#42597A', farSleeve: '#2F4058', leg: '#2B2A2C', farLeg: '#3A3A3C', line: '#20150F' },
  { tunic: '#42597A', farSleeve: '#2F4058', leg: '#2B2A2C', farLeg: '#3A3A3C', line: '#20150F' },
  { tunic: '#4C6484', farSleeve: '#2F4058', leg: '#2B2A2C', farLeg: '#3A3A3C', line: '#20150F', beard: true, hair: WL.ash },
];
function roomPoly(): P2[] {
  const sb = P3.sub;
  return [
    [sb.x - sb.len * 0.355, sb.y + sb.h * 0.255],
    [sb.x + sb.len * 0.43, sb.y + sb.h * 0.255],
    [sb.x + sb.len * 0.43, sb.y + sb.h * 0.79],
    [sb.x - sb.len * 0.355, sb.y + sb.h * 0.79],
  ];
}
/** what fills the room: two pipe runs under the deckhead with their valve wheels, gauges, caged lamps, a bunk tier, a ladder */
function roomFittings(): Stitch[] {
  const sb = P3.sub;
  const out: Stitch[] = [];
  const x0 = sb.x - sb.len * 0.345, x1 = sb.x + sb.len * 0.42;
  const yTop = sb.y + sb.h * 0.79, yFloor = sb.y + sb.h * 0.255;
  const pipe = '#B7A98D', brass = WL.weld, iron = '#8A8580';
  // the pipes: two long runs and a drop
  for (const dy of [0.012, 0.021]) out.push({ kind: 'stem', color: dy < 0.015 ? pipe : iron, id: 'p3.sub.room.pipe', path: [[x0, yTop - dy], [x1, yTop - dy]] });
  const wheel = (x: number, y: number, r: number) => {
    const ring: P2[] = Array.from({ length: 14 }, (_, i) => [x + Math.cos((i / 14) * Math.PI * 2) * r, y + Math.sin((i / 14) * Math.PI * 2) * r] as P2);
    out.push({ kind: 'stem', color: brass, id: 'p3.sub.room.valve', path: ring, closed: true });
    out.push({ kind: 'split', color: brass, id: 'p3.sub.room.valve', path: [[x - r, y], [x + r, y]] });
    out.push({ kind: 'split', color: brass, id: 'p3.sub.room.valve', path: [[x, y - r], [x, y + r]] });
  };
  [-0.27, -0.08, 0.13, 0.33].forEach((u) => wheel(sb.x + sb.len * u, yTop - 0.029, 0.006));
  // a run of gauges at the officers' head height, and between them the caged battle-lamps
  const gauge = (x: number, y: number, r: number, a: number) => {
    const ring: P2[] = Array.from({ length: 18 }, (_, i) => [x + Math.cos((i / 18) * Math.PI * 2) * r, y + Math.sin((i / 18) * Math.PI * 2) * r] as P2);
    out.push({ kind: 'satin', color: '#D8CBAA', id: 'p3.sub.room.gauge.fill', poly: ring, angle: 0 });
    out.push({ kind: 'stem', color: brass, id: 'p3.sub.room.gauge', path: ring, closed: true });
    out.push({ kind: 'split', color: '#20150F', id: 'p3.sub.room.gauge', path: [[x, y], [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8]] });
  };
  [-0.31, -0.25, -0.2, 0.37, 0.41].forEach((u, i) => gauge(sb.x + sb.len * u, yFloor + 0.082 - (i % 2) * 0.012, 0.0085, 0.8 + i * 1.3));
  const lamp = (x: number) => {
    const y = yTop - 0.04;
    out.push({ kind: 'satin', color: '#E58A3C', id: 'p3.sub.room.lamp.fill', poly: Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * Math.PI * 2) * 0.0065, y + Math.sin((i / 12) * Math.PI * 2) * 0.0065] as P2), angle: 0 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push({ kind: 'split', color: '#C9672F', id: 'p3.sub.room.lamp.ray', path: [[x + Math.cos(a) * 0.0095, y + Math.sin(a) * 0.0095], [x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.015]] });
    }
  };
  [-0.17, 0.0, 0.2].forEach((u) => lamp(sb.x + sb.len * u));
  // the bunk tier and a ladder aft of the officers
  const bx = sb.x - sb.len * 0.335;
  for (let k = 0; k < 3; k++) {
    const y = yFloor + 0.012 + k * 0.03;
    out.push({ kind: 'laid', color: '#8F8778', id: 'p3.sub.room.bunk.fill', poly: [[bx, y], [bx + 0.17, y], [bx + 0.17, y + 0.009], [bx, y + 0.009]], angle: 0 });
    out.push({ kind: 'stem', color: '#20150F', id: 'p3.sub.room.bunk', path: [[bx, y], [bx + 0.17, y]] });
  }
  const lx = bx + 0.22;
  out.push({ kind: 'stem', color: iron, id: 'p3.sub.room.ladder', path: [[lx, yFloor], [lx, yTop]] });
  out.push({ kind: 'stem', color: iron, id: 'p3.sub.room.ladder', path: [[lx + 0.02, yFloor], [lx + 0.02, yTop]] });
  for (let y = yFloor + 0.012; y < yTop - 0.004; y += 0.013) out.push({ kind: 'split', color: iron, id: 'p3.sub.room.ladder', path: [[lx, y], [lx + 0.02, y]] });
  return out;
}

/** what lives in the Bayeux's water (sweep 8: the sea was bare linen with a few thin lines): filled fish with an eye and
 * a tail (`FISH`: x, y, size, wool, 1 faces east), the seabed's sand and pebbles, weed standing in it, clear of the hulls */
const FISH: [number, number, number, string, 1 | -1][] = [
  [0.2, 0.17, 1, WL.sage, 1], [0.46, 0.125, 0.85, WL.weld, 1], [0.72, 0.17, 1.15, WL.woad, -1], [1.0, 0.118, 0.9, WL.madder, 1], [0.34, 0.235, 0.75, WL.woad, 1], [1.28, 0.285, 0.8, WL.sage, -1],
  [3.5, 0.135, 1.1, WL.woad, 1], [3.68, 0.215, 0.85, WL.weld, -1], [3.92, 0.13, 1, WL.madder, 1], [4.14, 0.23, 1.15, WL.sage, -1], [4.32, 0.12, 0.8, WL.woad, 1],
];
const WEED_X = [0.12, 0.3, 0.62, 0.9, 1.2, 1.46, 3.42, 3.62, 3.84, 4.08, 4.28];
function seaLife(): Stitch[] {
  const out: Stitch[] = [];
  const y0 = 0.083;
  const sand: P2[] = [[0.03, y0], [P3_LEN - 0.03, y0]];
  for (let k = 40; k >= 0; k--) {
    const x = 0.03 + ((P3_LEN - 0.06) * k) / 40;
    sand.push([x, y0 + 0.01 + 0.004 * Math.sin(x * 9) + 0.002 * Math.sin(x * 31)]);
  }
  out.push({ kind: 'laid', color: WL.buff, id: 'p3.sea.bed.fill', poly: sand, angle: 0.05 });
  out.push({ kind: 'knot', color: WL.walnut, id: 'p3.sea.bed.pebble', at: Array.from({ length: 46 }, (_, k) => [0.06 + k * 0.095 + h1(k + 70) * 0.05, y0 + 0.003 + h1(k + 30) * 0.005] as P2), size: 0.0034 });
  for (const x of WEED_X) {
    const h = 0.03 + h1(x * 41) * 0.03;
    const path: P2[] = Array.from({ length: 7 }, (_, k) => [x + Math.sin(k * 1.3 + x * 9) * 0.006, y0 + 0.008 + (h * k) / 6] as P2);
    out.push({ kind: 'stem', color: WL.sage, id: 'p3.sea.weed', path });
    for (let k = 2; k < 7; k += 2) out.push({ kind: 'satin', color: WL.sage, id: 'p3.sea.weed.leaf', poly: [path[k], [path[k][0] + (k % 4 ? 0.014 : -0.014), path[k][1] + 0.01], [path[k][0] + (k % 4 ? 0.003 : -0.003), path[k][1] + 0.004]], angle: 0.6 });
  }
  FISH.forEach(([x, y, s, col, dir], i) => {
    const L = 0.034 * s, H = 0.012 * s;
    const body: P2[] = Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      return [x + Math.cos(a) * L * dir, y + Math.sin(a) * H * (1 - 0.25 * Math.cos(a))] as P2;
    });
    const tail: P2[] = [[x - L * 0.9 * dir, y], [x - L * 1.5 * dir, y + H * 0.9], [x - L * 1.32 * dir, y], [x - L * 1.5 * dir, y - H * 0.9]];
    out.push({ kind: 'satin', color: col, id: `p3.sea.fish.${i}.tail`, poly: tail, angle: 0.2 });
    out.push({ kind: 'laid', color: col, id: `p3.sea.fish.${i}.fill`, poly: body, angle: 0.15 });
    out.push({ kind: 'stem', color: WL.walnut, id: `p3.sea.fish.${i}.line`, path: body, closed: true });
    out.push({ kind: 'split', color: WL.linen, id: `p3.sea.fish.${i}.scale`, path: [[x - L * 0.35 * dir, y - H * 0.2], [x + L * 0.3 * dir, y - H * 0.2]] });
    out.push({ kind: 'knot', color: WL.linen, id: `p3.sea.fish.${i}.eye`, at: [[x + L * 0.6 * dir, y + H * 0.22]], size: 0.0034 });
  });
  return out;
}

/** the panel's stitch plan (timeless; ids 'p3.*') */
export function panel3(): StitchPlan {
  const items: Stitch[] = [];
  const add = (p: StitchPlan) => items.push(...p.items);
  const S = P3.surface;

  // ---- THE SEA: a laid band under the crests, then sparse deep-water lines and a few fish
  items.push({ kind: 'laid', color: WL.woadPale, id: 'p3.sea.band.fill', poly: [...wave(0.04, P3_LEN - 0.04, S, 0.006, 0.16, 1, 0.01), [P3_LEN - 0.04, S - 0.034], [0.04, S - 0.034]], angle: 0, couch: WL.woad });
  items.push({ kind: 'stem', color: WL.woad, id: 'p3.sea.crest', path: wave(0.04, P3_LEN - 0.04, S, 0.006, 0.16, 1, 0.008) });
  items.push({ kind: 'stem', color: WL.woad, id: 'p3.sea.crest', path: wave(0.07, P3_LEN - 0.07, S - 0.017, 0.005, 0.13, 3, 0.008) });
  for (let i = 0; i < 5; i++) {
    const y = S - 0.072 - i * 0.045;
    items.push({ kind: 'stem', color: WL.woadPale, id: 'p3.sea.deep', path: wave(0.1 + 0.07 * (i % 2), P3_LEN - 0.1, y, 0.004, 0.22 + 0.03 * i, 5 + i, 0.012) });
  }
  items.push(...seaLife());

  // ---- THE SHIP (B's destroyer), its name, and the first caption over the falling charges
  const ship = destroyer({ len: P3.ship.len, id: 'p3.ship' });
  add(squashAbove(place(ship, { at: [P3.ship.x, S] }), 'p3.ship.mast', S + 0.08, P3.capY1 - 0.004));
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.ship.name', text: C_V3.ship, box: { x: P3.ship.x - 0.22, y: S - 0.06, w: 0.2, h: 0.018 }, style: 'stem', align: 'left' });
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.cap1', text: SHARED.panels.b59.captions[0], box: { x: P3.cap1.x, y: P3.capY0, w: P3.cap1.w, h: P3.capY1 - P3.capY0 }, style: 'stem', align: 'left' });

  // ---- THE DEPTH CHARGES: drums sinking one under the other from the stern (the flipbook of the fall); the bursts
  FALL.forEach(([x, y], i) => {
    add(place(depthCharge({ r: 0.013, id: `p3.charge.${i}`, seed: i }), { at: [x, y], rot: 0.4 + i * 0.6 }));
    if (i > 0) items.push({ kind: 'knot', color: WL.woadPale, id: `p3.charge.${i}.wake`, at: [0.3, 0.55, 0.8].map((k) => [lerp(FALL[i - 1][0], x, k), lerp(FALL[i - 1][1], y, k)] as P2), size: 0.003 });
  });
  BURSTS.forEach(([x, y, r], i) => add(place(depthCharge({ r, burst: 1, id: `p3.burst.${i}`, seed: 11 + i }), { at: [x, y] })));

  // ---- THE SUBMARINE (B's, in cutaway), its sail squashed under the captions; its name; the torpedo in the tube
  const sb = P3.sub;
  const sub = submarine({ len: sb.len, h: sb.h, id: 'p3.sub', cutaway: true });
  // one long control room: no bulkheads between the three officers
  let subPlan = place({ items: sub.items.filter((it) => !(it.id ?? '').startsWith('p3.sub.bulkhead')) }, { at: [sb.x, sb.y] });
  subPlan = squashAbove(subPlan, 'p3.sub.sail', sb.y + sb.h * 0.9, sb.sailTop);
  subPlan = squashAbove(subPlan, 'p3.sub.scope', sb.y + sb.h * 0.9, sb.scopeTop);
  // the sail moved aft (west) so the sky over the officers is clear for their banderoles (the Bayeux's licence)
  subPlan = shiftX(subPlan, ['p3.sub.sail', 'p3.sub.scope'], P3.sailShift);
  add(subPlan);
  // THE ROOM: not bare linen. The control room's dim red battle-light, laid deep, its pipes, valves, gauges and lamps
  // worked over it; the officers stand on it with their faces and hands laid pale, so they read as men in a red room
  items.push({ kind: 'laid', color: ROOM.wool, id: 'p3.sub.room.fill', poly: roomPoly(), angle: Math.PI / 2, couch: ROOM.couch });
  items.push(...roomFittings());
  const sailX = sb.x + sb.len * 0.035 + P3.sailShift;
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.sub.name', text: C_V3.boat, box: { x: sailX - 0.075, y: sb.y + sb.h * 0.9 + 0.004, w: 0.15, h: sb.sailTop - (sb.y + sb.h * 0.9) - 0.01 }, style: 'stem', align: 'center' });
  const tube: P2 = [sb.x + sub.anchors.tube[0], sb.y + sub.anchors.tube[1]];
  const tLen = 0.3;
  add(place(torpedo({ len: tLen, id: 'p3.sub.torpedo', warhead: WL.madderDeep }), { at: [tube[0] - tLen / 2 - 0.01, sb.y + sb.h * 0.42] }));
  // its tag on the room's floor under the torpedo (the room's linen runs to the bow)
  items.push({ kind: 'text', color: TORPEDO_TAG_COL, id: 'p3.torpedo.tag', text: C_V3.torpedo, box: { x: sb.x + sb.len * 0.43 - 0.012 - TORPEDO_TAG_W, y: sb.y + sb.h * 0.262, w: TORPEDO_TAG_W, h: 0.021 }, style: 'stem', align: 'right', raise: TORPEDO_TAG_RAISE });

  // ---- THE THREE OFFICERS (B's people) in the room by the bow; the third faces the other two, his near arm raised
  const floor = sb.y + (sub.anchors.floor?.[1] ?? sb.h * 0.24) + 0.002;
  const [x1, x2, x3] = P3.officers;
  const o1 = figure({ role: 'officer', pose: 'point', id: 'p3.officer1', height: P3.offH, facing: 1, seed: 1, skin: ROOM.skin, colors: OFFICER_LOOK[0] });
  const o2 = figure({ role: 'officer', pose: 'talk', id: 'p3.officer2', height: P3.offH, facing: 1, seed: 2, skin: ROOM.skin, colors: OFFICER_LOOK[1] });
  const o3 = figure({ role: 'officer', pose: 'raise', id: 'p3.officer3', height: P3.offH, facing: -1, seed: 3, skin: ROOM.skin, colors: OFFICER_LOOK[2] });
  add(place(o1, { at: [x1, floor] }));
  add(place(o2, { at: [x2, floor] }));
  add(place(o3, { at: [x3, floor] }));
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.cap2', text: SHARED.panels.b59.captions[1], box: { x: P3.cap2.x, y: P3.capY0, w: P3.cap2.w, h: P3.capY1 - P3.capY0 }, style: 'stem', align: 'left' });

  // ---- THE VOTES: a banderole from each mouth up through the hull into the sky
  const mouth = (f: typeof o1, x: number): P2 => [x + f.anchors.mouth[0], floor + f.anchors.mouth[1]];
  // NO's tail rises from the crown of his head, not past the hand he has raised (it read as a hand holding a rope)
  const mouths = [mouth(o1, x1), mouth(o2, x2), [x3 + o3.anchors.top[0] + 0.003, floor + o3.anchors.top[1]] as P2];
  SHARED.panels.b59.votes.forEach((word, i) => {
    const [cx, cy, w] = P3.scrolls[i];
    add(banderole({ text: word, from: mouths[i], at: [cx, cy], w, h: P3.scrollH, id: `p3.vote${i}`, ink: i === 2 ? WL.madderDeep : WL.walnut, curl: 0.7, tail: WL.weld }));
  });

  // ---- AFTER: AND NOBODY FIRED in the sky beside NO; the sub on the surface beside the ship at the east end
  const N = P3.nobody;
  items.push({ kind: 'text', color: WL.walnut, id: 'p3.nobody', text: SHARED.panels.b59.after, box: { x: N.x, y: N.y, w: N.w, h: N.h }, style: 'stem', align: 'left' });
  const A = P3.after.x;
  add(squashAbove(place(destroyer({ len: 0.36, id: 'p3.after.ship' }), { at: [A + 0.33, S] }), 'p3.after.ship.mast', S + 0.06, P3.capY1 - 0.004));
  const sub2 = place(submarine({ len: 0.42, h: 0.05, id: 'p3.after.sub', cutaway: false }), { at: [A, S - 0.032] });
  add(squashAbove(sub2, 'p3.after.sub.scope', S + 0.02, S + 0.05));
  add(place(figure({ role: 'sailor', pose: 'wonder', id: 'p3.after.sailor', height: 0.05, facing: 1, detail: 'simple' }), { at: [A + 0.01, S + 0.04] }));
  return groundsStopShort(merge({ items }));
}

/**
 * Grounds stop short of their motifs (as real laid work does, with a little bare linen round each motif): the sub's
 * hull fill round its cut-away inside and its sail, the inside round the officers and the torpedo, the sea band
 * round the hulls; big fills laid across their short side (vertical threads, couched across).
 */
function groundsStopShort(plan: StitchPlan): StitchPlan {
  const sb = P3.sub;
  const poly = (id: string) => {
    const it = plan.items.find((i) => i.id === id);
    return it && 'poly' in it ? it.poly : [];
  };
  // the cut-away inside: a madder frame (the pressure hull's walls, the deck under it) round a room of bare linen,
  // so the officers stand clear on the linen as the Bayeux's people do
  const room: P2[] = [
    [sb.x - sb.len * 0.355, sb.y + sb.h * 0.255],
    [sb.x + sb.len * 0.43, sb.y + sb.h * 0.255],
    [sb.x + sb.len * 0.43, sb.y + sb.h * 0.79],
    [sb.x - sb.len * 0.355, sb.y + sb.h * 0.79],
  ];
  // the sea's deep lines and its fish stop at the hulls (they pass behind them)
  const hulls = [silhouette(plan, 'p3.sub.hull', 0.004), silhouette(plan, 'p3.sub.sail', 0.004), silhouette(plan, 'p3.ship.hull', 0.003), silhouette(plan, 'p3.after.', 0.003)];
  plan = clipPathsOutside(plan, 'p3.sea.deep', hulls);
  plan = clipPathsOutside(plan, 'p3.sea.fish', hulls);
  plan = cutHoles(plan, 'p3.sub.hull.fill', [poly('p3.sub.inside.fill'), silhouette(plan, 'p3.sub.sail')]);
  plan = cutHoles(plan, 'p3.sub.inside.fill', [room, silhouette(plan, 'p3.sub.torpedo.', 0.003)]);
  plan = cutHoles(plan, 'p3.sub.room.fill', [silhouette(plan, 'p3.sub.torpedo.', 0.003)]);
  plan = cutHoles(plan, 'p3.sea.band.fill', [silhouette(plan, 'p3.ship.hull', 0.002), silhouette(plan, 'p3.sub.hull', 0.002), silhouette(plan, 'p3.sub.sail', 0.002), silhouette(plan, 'p3.after.ship.hull', 0.002), silhouette(plan, 'p3.after.sub.hull', 0.002)]);
  for (const f of ['p3.sub.hull.fill', 'p3.sub.inside.fill', 'p3.sub.room.fill', 'p3.sea.band.fill', 'p3.ship.hull.fill', 'p3.after.']) plan = relay(plan, f, Math.PI / 2);
  // couched in their own colour, the couching rows spaced wider: big grounds read as wool, not as stripes
  plan = recouch(plan, 'p3.sub.hull.fill', WL.ash, COUCH_SPACING);
  plan = recouch(plan, 'p3.sub.inside.fill', WL.madder, COUCH_SPACING);
  plan = recouch(plan, 'p3.sub.room.fill', ROOM.couch, COUCH_SPACING);
  plan = recouch(plan, 'p3.sea.band.fill', WL.woadPale, COUCH_SPACING);
  return plan;
}

/** the couching rows' spacing on the big grounds (m) */
const COUCH_SPACING = 0.009;

/** when Panel 3's parts are worked (song seconds, keyed to the sung words): [id prefix, t0, t1] */
export function panel3Sched(T: V3Times): Sched {
  return [
    // the first caption on "Cuban Missile Crisis,"
    ['p3.cap1', T.cuban, T.crisis + 0.25],
    // the drums sink one under the other from "Missile" to "Crisis,"; the bursts on "Crisis,"
    ...FALL.map((_, i): [string, number, number] => [`p3.charge.${i}`, lerp(T.missile, T.crisis, i / FALL.length), lerp(T.missile, T.crisis, i / FALL.length) + 0.1]),
    ...BURSTS.map((_, i): [string, number, number] => [`p3.burst.${i}`, T.crisis + i * 0.14, T.crisis + i * 0.14 + 0.24]),
    // the warhead and its tag on "nuke:"
    ['p3.sub.torpedo.warhead', T.nuke - 0.06, T.nuke + 0.3],
    ['p3.torpedo.tag', T.nuke + 0.08, T.three - 0.15],
    // the second caption on "three officers had to agree"
    ['p3.cap2', T.three, T.agree + 0.2],
    // LAUNCH on "said", LAUNCH on "launch."
    ['p3.vote0', T.said1 - 0.06, T.launch + 0.06],
    ['p3.vote1', T.launch - 0.04, T.launch + 0.46],
    // the third officer's hand goes up on "no." and NO rises
    ['p3.officer3.armNear', T.no - 0.22, T.no + 0.06],
    ['p3.officer3.handNear', T.no + 0.0, T.no + 0.14],
    ['p3.vote2.tail', T.no - 0.1, T.no + 0.06],
    ['p3.vote2.scroll', T.no - 0.06, T.no + 0.14],
    // NO itself lands on the word
    ['p3.vote2.text', T.no - 0.02, T.no + 0.12],
    // AND NOBODY FIRED on "One voice,"
    ['p3.nobody', T.one2, T.here - 0.12],
  ];
}
