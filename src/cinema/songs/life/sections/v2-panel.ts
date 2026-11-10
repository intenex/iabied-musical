import { WL } from '../palette.ts';
import { SHARED, B_PANELS } from '../copy.ts';
import {
  figure,
  place,
  merge,
  town,
  tree,
  waves,
  island,
  secondSun,
  sun,
  destroyer,
  bomb,
  missileArc,
  flames,
  cloud,
  longTable,
  stool,
  treaty,
  torpedo,
  pose,
  type P2,
  type Stitch,
  type StitchPlan,
} from '../../../heroes/wl-figures.ts';
import { layoutText, type StitchWork } from '../../../heroes/wl-stitch.ts';

/**
 * PANELS 1 AND 2 as stitch plans (builder B; any builder's wide shot may import them). Panel-local metres: x from
 * the panel's west edge, y up from the cloth's bottom hem (lower border 0..0.08, main register 0.08..0.42, upper
 * border 0.42..0.50). Every item's id says what it is, so a section schedules or unpicks by prefix.
 *
 * PANEL 1 · 1945–1952 (4.5 m; ids 'p1.*'):
 *   x 0.12–1.45   1945: two small bombs falling over two little towns, two soldiers walking home;
 *                 caption HERE TWO BOMBS END A WAR ('p1.cap.bombs')
 *   x 1.58        a Bayeux tree (the tapestry's scene divider)
 *   x 1.72–4.42   1952, in the idiom of the Bayeux comet: Bayeux waves; a far island with palms (nobody on it:
 *                 its people had been moved away); the real sun ('p1.sun'); the SECOND SUN, bigger, weld with
 *                 an ash heart, over its rising cloud ('p1.second.*': the cloud's column, then its cap, then the
 *                 sun: stitch it on "second"); a ship far off, its men on deck shading their eyes and pointing
 *                 ('p1.ship', 'p1.watch.k'); caption THESE MEN WONDER AT A SECOND SUN ('p1.cap.wonder')
 *
 * PANEL 2 · 1952–1991, the war stitched in advance and then unpicked (6.5 m):
 *   'p2.*'   what stays: city A on the west coast (x 0.10–0.92), the sea (0.92–3.08), city B on the east coast
 *            (3.08–3.92), a tree (3.98), fields (4.12–6.42)
 *   'war.*'  THE FATE, stitched in advance (v2), unpicked in ch1:
 *            missiles crossing the sea both ways ('war.missile.k'); the caption over the sea, in three pieces so its
 *            last word goes first ('war.cap.a' HERE COMES THE NUCLEAR, 'war.cap.war' WAR, 'war.cap.b' · AS ANYONE
 *            COULD SEE); THE FIRE on city B ('war.fire', tag 'war.tag.fire'); THE FALLOUT over the fields ('war.fallout',
 *            tag 'war.tag.fallout'); THE DEAD in the lower border ('war.dead.k', tag 'war.tag.dead')
 *   'work.*' THE WORK that un-wrote it, stitched in its place (ch1):
 *            the long table bridging the sea, negotiators of both coasts seated along it, HERE THEY TALK FOR FORTY
 *            YEARS stitched on its cloth ('work.talk'); one thread from city A's tower to city B's ('work.hotline',
 *            caption 'work.cap.hotline'); HERE THEY UN-WRITE A FATE ALREADY WRITTEN in the war caption's place
 *            ('work.cap.unwrite'); two signers and a treaty where the fallout fell ('work.sign'); inspectors counting
 *            the missiles laid in rows ('work.count'); in the lower border where the dead lay, the living with their
 *            hands raised ('work.voices.k'); AND THERE WAS NO NUCLEAR WAR in couched gold ('work.after')
 */

/** the panels' lengths (mirror wl-hall's PANELS p1 and p2) */
export const P1_LEN = 4.5;
export const P2_LEN = 6.5;

/** where things are (panel-local), for the sections' cameras */
export const P1 = {
  /** the 1945 scene and its caption */
  bombs: { x0: 0.12, x1: 1.45, cap: { x: 0.18, y: 0.355, w: 1.2, h: 0.05 } },
  tree: 1.58,
  sea: { x0: 1.72, x1: 4.42 },
  island: [2.42, 0.15] as P2,
  sun: [3.02, 0.335] as P2,
  /** the second sun's cloud foot (it rises from the sea just east of the island, clear of its hump) */
  second: [2.68, 0.15] as P2,
  ship: [3.85, 0.15] as P2,
  watchCap: { x: 3.22, y: 0.355, w: 1.18, h: 0.05 },
  ground: 0.092,
  /** sizes */
  secondR: 0.062,
  secondRise: 0.118,
  shipLen: 0.6,
  watchH: 0.15,
};

/**
 * "what we'd decide instead" (v2, sweep 9, critic #8): on "decide" a needle lifts out WAR's MIDDLE LETTER, its short
 * strokes first (the A's bar, then its serifs) and its main stroke last, each drawn out over `dur` s, the next `step` s
 * after. The unpick's reverse order took the R's leg first, and WAR read WAP; with its A gone it reads W R over the
 * designer's ink, a word coming undone. ch1 starts from the same state (it calls this with v2's "decide"), then draws
 * out the rest. `pull`: each stitch rises in a loop this long before it comes out (StitchWork.pull; STITCH.pull 0.14).
 * The letters are found from the strokes (tall strokes overlapping in x make a letter; a short one, a bar or a serif,
 * goes with the letter it lies in or nearest), so any word in any script works: the middle letter, or the one nearest
 * the word's centre.
 */
export const WAR_LIFT = { dur: 0.55, step: 0.32, pull: 0.32 };
/** the windows WAR_LIFT gives WAR's middle letter's strokes from `t0` ("decide"): [id, u0, u1, x, y] (work coords: the
 *  stroke's centre) in the order they come out */
export function warLift(work: StitchWork, t0: number) {
  type S = ReturnType<StitchWork['strokes']>[number] & { c: number; h: number };
  const all: S[] = work.strokes('war.cap.war').map((q) => ({ ...q, c: (q.x0 + q.x1) / 2, h: q.y1 - q.y0 }));
  if (!all.length) return [] as [string, number, number, number, number][];
  const hMax = Math.max(...all.map((q) => q.h));
  const tall = all.filter((q) => q.h > 0.5 * hMax).sort((a, b) => a.x0 - b.x0);
  const letters: { x0: number; x1: number; s: S[] }[] = [];
  for (const q of tall) {
    const last = letters[letters.length - 1];
    if (last && q.x0 < last.x1) {
      last.x1 = Math.max(last.x1, q.x1);
      last.s.push(q);
    } else letters.push({ x0: q.x0, x1: q.x1, s: [q] });
  }
  const gap = (q: S, l: (typeof letters)[number]) => (q.c < l.x0 ? l.x0 - q.c : q.c > l.x1 ? q.c - l.x1 : 0);
  const short = all.filter((q) => !tall.includes(q));
  const mine = new Map<S, number>();
  for (const q of short) {
    let best = 0;
    letters.forEach((l, i) => { if (gap(q, l) < gap(q, letters[best])) best = i; });
    mine.set(q, best);
  }
  const wx = (Math.min(...all.map((q) => q.x0)) + Math.max(...all.map((q) => q.x1))) / 2;
  const li = letters.length % 2 ? (letters.length - 1) / 2 : letters.reduce((b, l, i) => (Math.abs((l.x0 + l.x1) / 2 - wx) < Math.abs((letters[b].x0 + letters[b].x1) / 2 - wx) ? i : b), 0);
  const L = letters[li];
  const lc = (L.x0 + L.x1) / 2;
  const out = [...short.filter((q) => mine.get(q) === li).sort((a, b) => Math.abs(a.c - lc) - Math.abs(b.c - lc)), ...L.s];
  return out.map((q, k): [string, number, number, number, number] => [q.id, t0 + k * WAR_LIFT.step, t0 + k * WAR_LIFT.step + WAR_LIFT.dur, q.c, (q.y0 + q.y1) / 2]);
}
/** the rest of WAR after warLift (ch1, from "life"): its strokes from the middle outward, the window [u0, u1] shared by
 *  their stitch counts, so the word erodes from its gap and never reads as another word (the reverse order took the
 *  R's leg first: WAP). [id, u0, u1] */
export function warRest(work: StitchWork, lifted: string[], u0: number, u1: number) {
  const s = work.strokes('war.cap.war');
  const gone = new Set(lifted);
  const g = s.filter((q) => gone.has(q.id));
  const all = (g.length ? g : s);
  const mid = (Math.min(...all.map((q) => q.x0)) + Math.max(...all.map((q) => q.x1))) / 2;
  const rest = s.filter((q) => !gone.has(q.id)).sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - mid) - Math.abs((b.x0 + b.x1) / 2 - mid));
  const tot = rest.reduce((n, q) => n + q.n, 0) || 1;
  let c = 0;
  return rest.map((q): [string, number, number] => {
    const a = u0 + ((u1 - u0) * c) / tot;
    c += q.n;
    return [q.id, a, u0 + ((u1 - u0) * c) / tot];
  });
}

export const P2X = {
  cityA: { x0: 0.1, w: 0.86 },
  sea: { x0: 0.96, x1: 2.5 },
  cityB: { x0: 2.5, w: 0.86 },
  tree: 3.44,
  fields: { x0: 3.56, x1: 6.42 },
  ground: 0.088,
  seaTop: 0.15,
  /** the war caption over the sea, two lines (the un-write caption takes its place): centre x, the lines' baselines
   * area (line 1 above line 2), the letter height all its pieces share */
  cap: { cx: 1.8, y1: 0.374, y2: 0.322, h: 0.046 },
  capCap: 0.038,
  /** HERE THEY UN-WRITE …'s box width (it wraps onto two lines) */
  unwriteW: 0.8,
  /** the fallout and its cloud over the fields; the dead's stretch of the lower border */
  fallout: { x0: 3.66, x1: 6.3 },
  dead: { x0: 3.66, x1: 6.32 },
  /** THE DEAD's tag, in the field just above the border (the fallout and the crops keep clear of it) */
  deadTag: { x: 5.5, y: 0.142, w: 0.66, h: 0.036 },
  /** the work: the table across the sea, its top height; the signing and the counting */
  table: { x0: 1.0, x1: 2.46, base: 0.1, h: 0.072 },
  /** how far the table's cloth hangs (× its height): deep enough for HERE THEY TALK FOR FORTY YEARS on it */
  tableDrop: 0.6,
  /** the signers' chair backs (m; 0 = plain stools): sweep 7 seats them, they sat on air */
  signBack: 0.05,
  sign: { x0: 3.66, x1: 4.62 },
  count: { x0: 4.76, x1: 6.32 },
  /** the gold caption's band (over the fields, where the fallout's tag was) */
  /** two lines (AND THERE WAS NO / NUCLEAR WAR), so it frames whole in 9:16 too */
  after: { x: 4.72, y: 0.332, w: 0.55, h: 0.088 },
  /** (the walnut banderole under it: GOLD_BAND) */
  /** HERE THEY COUNT EACH OTHER'S MISSILES on two lines, beside the near inspector, under the gold caption */
  countCap: { x: 5.3, y: 0.262, w: 0.56, h: 0.068 },
  /** THE FALLOUT's tag (the gold caption keeps clear of it) */
  falloutTag: { x: 4.2, y: 0.362, w: 0.72, h: 0.04 },
  /** the hotline thread's height on the towers and its sag (m) */
  hotlineY: 0.292,
  /** HERE A HOTLINE IS STRUNG: its box (two short lines over the thread, west of the un-write caption) and its cap */
  hotlineCap: { x: 1.02, y: 0.296, w: 0.26, h: 0.074, cap: 0.018 },
  hotlineSag: 0.01,
  /** the gap either side of WAR in the war caption (× its letter height) */
  warGap: 0.55,
};

/** the walnut banderole under AND THERE WAS NO NUCLEAR WAR: its margins round the caption (m), its top (clear of the
 * upper border at 0.42), its wool, and the gold strokes' width (bolder than a single couched pair) */
export const GOLD_BAND = { m: 0.014, mv: 0.007, top: 0.417, wool: WL.walnut, giltW: 0.0052 };
/** the hotline's single thread: madder wool (warm, human; gold is kept for AND THERE WAS NO NUCLEAR WAR) */
export const HOTLINE_WOOL = WL.madder;
/** the voices in the lower border ("lift up our voice"): their standing height (m) and the cheer's arm (the upper arm's
 * angle up from hanging, rad; 'raiseHigh' is 2.45). Round 3, mv-19e: at 0.072 with 'raiseHigh' the hands reached the
 * border's top rule (0.08) and read as holding it up; now every hand stops ~4 mm under it (tops 0.073 / 0.075) */
export const VOICE_H = 0.064;
export const VOICE_ARM = 2.2;

const text = (id: string, t: string, box: { x: number; y: number; w: number; h: number }, o: Partial<Extract<Stitch, { kind: 'text' }>> = {}): Stitch => ({
  kind: 'text',
  color: WL.walnut,
  id,
  text: t,
  box,
  style: 'stem',
  align: 'center',
  valign: 'middle',
  ...o,
});

// ---------------------------------------------------------------- PANEL 1
export function panel1(): StitchPlan {
  const g = P1.ground;
  const plans: StitchPlan[] = [];
  // 1945: two little towns, a bomb falling over each, two soldiers walking home east
  plans.push(place(town({ w: 0.44, h: 0.13, seed: 3, id: 'p1.townA', land: 0.012 }), { at: [0.16, g - 0.004] }));
  plans.push(place(town({ w: 0.42, h: 0.12, seed: 8, id: 'p1.townB', land: 0.012, roofs: [WL.woad, WL.sage, WL.madderDeep] }), { at: [0.72, g - 0.004] }));
  plans.push(place(bomb({ kind: 'thin', len: 0.065, id: 'p1.bomb.0' }), { at: [0.38, 0.255] }));
  plans.push(place(bomb({ kind: 'fat', len: 0.062, id: 'p1.bomb.1' }), { at: [0.93, 0.25] }));
  for (let k = 0; k < 2; k++) plans.push(place(figure({ role: 'soldier', pose: 'walk', phase: 0.15 + k * 0.45, id: `p1.home.${k}`, height: 0.17, seed: 40 + k }), { at: [1.25 + k * 0.11, g] }));
  plans.push({ items: [text('p1.cap.bombs', SHARED.panels.bombs.captions[0], P1.bombs.cap)] });
  plans.push(place(tree({ h: 0.29, seed: 1, id: 'p1.tree' }), { at: [P1.tree, g] }));
  // 1952: the sea, the island, the suns, the ship and its watchers
  plans.push(place(waves({ w: P1.sea.x1 - P1.sea.x0, h: 0.066, rows: 4, id: 'p1.sea', seed: 2 }), { at: [P1.sea.x0, g - 0.002] }));
  plans.push(place(island({ w: 0.34, h: 0.03, palms: 3, id: 'p1.island', seed: 4 }), { at: P1.island }));
  plans.push(place(sun({ r: 0.028, rays: 12, id: 'p1.sun' }), { at: P1.sun }));
  plans.push(place(secondSun({ r: P1.secondR, rise: P1.secondRise, id: 'p1.second' }), { at: P1.second }));
  const ship = destroyer({ len: P1.shipLen, id: 'p1.ship', bands: [WL.ash, WL.woad, WL.buff], stays: false });
  plans.push(place(ship, { at: P1.ship, flip: true }));
  // the watchers on deck, facing west toward the second sun: shading their eyes, pointing
  const deckY = P1.ship[1] + ship.anchors.deck[1];
  const watchers: [number, string][] = [[-0.3, 'wonder'], [-0.1, 'pointUp'], [0.1, 'wonder'], [0.3, 'pointUp']];
  watchers.forEach(([dx, p], k) => plans.push(place(figure({ role: 'sailor', pose: p, id: `p1.watch.${k}`, height: P1.watchH, facing: -1, seed: 60 + k }), { at: [P1.ship[0] + dx * P1.shipLen * 0.6, deckY] })));
  plans.push({ items: [text('p1.cap.wonder', SHARED.panels.bombs.captions[1], P1.watchCap)] });
  return merge(...plans);
}

// ---------------------------------------------------------------- PANEL 2: what stays
export function panel2Base(): StitchPlan {
  const g = P2X.ground;
  const cityA = town({ w: P2X.cityA.w, h: 0.17, seed: 21, id: 'p2.cityA', land: 0.028, roofs: [WL.madder, WL.madderDeep, WL.weld] });
  const cityB = town({ w: P2X.cityB.w, h: 0.17, seed: 34, id: 'p2.cityB', land: 0.028, roofs: [WL.woad, WL.sage, WL.ash] });
  const fields: P2[] = [[P2X.fields.x0, g], [P2X.fields.x1, g], [P2X.fields.x1, g + 0.018], [P2X.fields.x0, g + 0.022]];
  const furrows: Stitch[] = [];
  for (let x = P2X.fields.x0 + 0.03; x < P2X.fields.x1 - 0.02; x += 0.07) if (x < P2X.deadTag.x - 0.02 || x > P2X.deadTag.x + P2X.deadTag.w + 0.02) furrows.push({ kind: 'split', color: WL.weld, id: 'p2.fields.crop', path: [[x, g + 0.022], [x - 0.006, g + 0.04], [x + 0.004, g + 0.052]] });
  return merge(
    place(waves({ w: P2X.sea.x1 - P2X.sea.x0, h: P2X.seaTop - g, rows: 4, id: 'p2.sea', seed: 7 }), { at: [P2X.sea.x0, g] }),
    place(cityA, { at: [P2X.cityA.x0, g - 0.004] }),
    place(cityB, { at: [P2X.cityB.x0, g - 0.004] }),
    place(tree({ h: 0.29, seed: 5, id: 'p2.tree' }), { at: [P2X.tree, g] }),
    { items: [{ kind: 'laid', color: WL.sage, id: 'p2.fields.fill', poly: fields, angle: 0 }, { kind: 'stem', color: WL.walnut, id: 'p2.fields.line', path: fields, closed: true }, ...furrows] },
  );
}

/** the towers the hotline runs between (plan points) */
export function capitals() {
  const g = P2X.ground;
  const a = town({ w: P2X.cityA.w, h: 0.17, seed: 21, id: 'x', land: 0.028 });
  const b = town({ w: P2X.cityB.w, h: 0.17, seed: 34, id: 'x', land: 0.028 });
  return {
    a: [P2X.cityA.x0 + a.anchors.tower[0], P2X.hotlineY] as P2,
    b: [P2X.cityB.x0 + b.anchors.tower[0], P2X.hotlineY] as P2,
  };
}

// ---------------------------------------------------------------- PANEL 2: the war, stitched in advance
/** the blighted land under the fallout: dark patches on the fields, stalks bent over, bare trees, a farm's roof gone */
function falloutLand(): StitchPlan {
  const g = P2X.ground;
  const F = P2X.fallout;
  const items: Stitch[] = [];
  const hh = (n: number) => {
    const x = Math.sin(n * 91.7 + 11.3) * 43758.5453;
    return x - Math.floor(x);
  };
  // the crop laid flat: bent, burnt stalks
  for (let i = 0; i < 70; i++) {
    const x = F.x0 + 0.02 + (i / 70) * (F.x1 - F.x0 - 0.04) + hh(i) * 0.012;
    if (x > P2X.deadTag.x - 0.02 && x < P2X.deadTag.x + P2X.deadTag.w + 0.02) continue;
    const h = 0.012 + hh(i + 40) * 0.012;
    const lean = (hh(i + 80) - 0.3) * 0.02;
    items.push({ kind: 'split', color: WL.walnut, id: 'war.fallout.stalk', path: [[x, g + 0.018], [x + lean * 0.5, g + 0.018 + h * 0.7], [x + lean * 1.6, g + 0.018 + h * 0.8]] });
  }
  // three bare trees: a trunk and forked branches, nothing else
  [3.86, 4.9, 6.06].forEach((x, t) => {
    const trunk = 0.1 + t * 0.012;
    const y0 = g + 0.016;
    const seg = (a: P2, ang: number, l: number, depth: number, k: number) => {
      const b: P2 = [a[0] + Math.sin(ang) * l, a[1] + Math.cos(ang) * l];
      items.push({ kind: 'stem', color: WL.walnut, id: `war.fallout.tree.${t}`, path: [a, b], width: 0.0012 + depth * 0.0009 } as Stitch);
      if (depth <= 0) return;
      const j = (hh(k * 7.3 + t) - 0.5) * 0.3;
      seg(b, ang - 0.55 + j, l * 0.68, depth - 1, k * 2 + 1);
      seg(b, ang + 0.5 + j, l * 0.62, depth - 1, k * 2 + 2);
    };
    seg([x, y0], 0.04, trunk * 0.46, 3, 1);
  });
  // a farm with its roof burnt off: walls, an empty door, the rafters
  const fx = 4.32, fy = g + 0.016, fw = 0.16, fh = 0.07;
  const wall: P2[] = [[fx, fy], [fx + fw, fy], [fx + fw, fy + fh * 0.8], [fx + fw * 0.72, fy + fh * 0.62], [fx + fw * 0.46, fy + fh], [fx + fw * 0.2, fy + fh * 0.7], [fx, fy + fh]];
  items.push({ kind: 'laid', color: '#8F8778', id: 'war.fallout.farm.fill', poly: wall, angle: Math.PI / 2 });
  items.push({ kind: 'stem', color: WL.walnut, id: 'war.fallout.farm.line', path: wall, closed: true });
  items.push({ kind: 'laid', color: WL.walnut, id: 'war.fallout.farm.door.fill', poly: [[fx + fw * 0.4, fy], [fx + fw * 0.6, fy], [fx + fw * 0.6, fy + fh * 0.5], [fx + fw * 0.4, fy + fh * 0.5]], angle: 0 });
  for (let k = 0; k < 4; k++) items.push({ kind: 'split', color: WL.walnut, id: 'war.fallout.farm.rafter', path: [[fx + fw * (0.12 + k * 0.24), fy + fh * 0.72], [fx + fw * (0.2 + k * 0.24), fy + fh * 1.12]] });
  return { items };
}

export function panel2War(): StitchPlan {
  const g = P2X.ground;
  const plans: StitchPlan[] = [];
  const cap = capitals();
  // missiles crossing the sea both ways, each in flight with its trail
  // a fleet of missiles crossing the sea both ways (as the Bayeux's fleet crosses the Channel), each in flight
  const A = (dx: number, y: number): P2 => [cap.a[0] + dx, y], Bp = (dx: number, y: number): P2 => [cap.b[0] + dx, y];
  const arcs: { from: P2; to: P2; lift: number; u: number }[] = [
    { from: A(0.04, 0.24), to: Bp(-0.04, 0.23), lift: 0.06, u: 0.64 },
    { from: A(0.12, 0.22), to: Bp(0.02, 0.2), lift: 0.05, u: 0.42 },
    { from: A(-0.04, 0.2), to: Bp(0.14, 0.2), lift: 0.08, u: 0.8 },
    { from: A(0.2, 0.19), to: Bp(-0.12, 0.17), lift: 0.04, u: 0.27 },
    { from: Bp(-0.02, 0.235), to: A(0.02, 0.215), lift: 0.055, u: 0.56 },
    { from: Bp(0.1, 0.205), to: A(0.14, 0.19), lift: 0.07, u: 0.36 },
    { from: Bp(-0.14, 0.19), to: A(-0.06, 0.2), lift: 0.045, u: 0.74 },
  ];
  arcs.forEach((a, k) => plans.push(missileArc({ ...a, len: 0.085, id: `war.missile.${k}` })));
  // the caption over the sea on two lines, in three pieces sharing one letter height, so its last word can be
  // unpicked first: HERE COMES THE NUCLEAR | WAR / · AS ANYONE COULD SEE. Widths measured with the kit's lettering.
  const C = P2X.cap;
  const [pa, pb] = B_PANELS.warCaptionSplit;
  const k = P2X.capCap;
  const wOf = (t: string) => layoutText(t, { x: 0, y: 0, w: 10, h: k }, { style: 'stem', maxCap: k, minCap: k, align: 'left' }).lines[0]?.w ?? 0;
  const gap = P2X.warGap * k;
  const wa = wOf(pa), ww = wOf(B_PANELS.warWord), wb = wOf(pb);
  const l1 = wa + gap + ww;
  const xa = C.cx - l1 / 2;
  const dotY = C.y1 + C.h / 2 - k / 2 + k * 0.42;
  const pad = 0.006;
  plans.push({
    items: [
      text('war.cap.a', pa, { x: xa - pad, y: C.y1, w: wa + 2 * pad, h: C.h }, { align: 'left', maxCap: k, minCap: k }),
      { kind: 'knot', color: WL.walnut, id: 'war.cap.a.dot', at: [[xa + wa + gap / 2, dotY]], size: 0.0034 },
      text('war.cap.war', B_PANELS.warWord, { x: xa + wa + gap - pad, y: C.y1, w: ww + 2 * pad, h: C.h }, { align: 'left', maxCap: k, minCap: k }),
      text('war.cap.b', pb, { x: C.cx - wb / 2 - pad, y: C.y2, w: wb + 2 * pad, h: C.h }, { align: 'left', maxCap: k, minCap: k }),
    ],
  });
  // THE FIRE on city B's roofs, its tag in the band above
  plans.push(place(flames({ w: 0.66, h: 0.15, n: 9, seed: 3, id: 'war.fire' }), { at: [P2X.cityB.x0 + 0.08, 0.17] }));
  plans.push({ items: [text('war.tag.fire', SHARED.panels.war.right[0], { x: P2X.cityB.x0 + 0.08, y: 0.36, w: 0.68, h: 0.04 }, { maxCap: 0.028 })] });
  // THE FALLOUT over the fields: an ash cloud and grey French knots drifting down from it
  const F = P2X.fallout;
  // the blight first (on the fields' crops), the dead trees standing in it, then the cloud over them
  plans.push(falloutLand());
  // the cloud in three tiers rolling over the fields: the far pale one, the dark belly, the near grey
  plans.push(place(cloud({ w: F.x1 - F.x0 + 0.05, h: 0.066, seed: 17, id: 'war.fallout.cloud.far', color: '#A8A29A', line: WL.walnut, couch: WL.ash }), { at: [(F.x0 + F.x1) / 2 + 0.03, 0.275] }));
  plans.push(place(cloud({ w: F.x1 - F.x0 - 0.1, h: 0.05, seed: 23, id: 'war.fallout.cloud.belly', color: '#5F5A56', line: WL.walnut, couch: WL.walnut }), { at: [(F.x0 + F.x1) / 2 - 0.04, 0.25] }));
  plans.push(place(cloud({ w: F.x1 - F.x0 - 0.3, h: 0.056, seed: 9, id: 'war.fallout.cloud.near', color: WL.ash, line: WL.walnut, couch: WL.walnut }), { at: [(F.x0 + F.x1) / 2 + 0.05, 0.26] }));
  // the ash falling in slanted strands under the belly
  {
    const strands: Stitch[] = [];
    for (let i = 0; i < 90; i++) {
      const h1 = Math.sin(i * 12.9898) * 43758.5453, h2 = Math.sin(i * 78.233) * 12543.31;
      const u = h1 - Math.floor(h1), v = h2 - Math.floor(h2);
      const x = F.x0 + 0.04 + u * (F.x1 - F.x0 - 0.08), y = 0.232 - v * 0.085, l = 0.014 + v * 0.016;
      const tb = P2X.deadTag;
      if (x > tb.x - 0.03 && x < tb.x + tb.w + 0.03 && y - l < tb.y + tb.h + 0.012) continue;
      strands.push({ kind: 'split', color: i % 3 ? '#6F6A65' : WL.walnut, id: 'war.fallout.ash', path: [[x, y], [x - l * 0.45, y - l]] });
    }
    plans.push({ items: strands });
  }
  // the knots on a jittered grid (hash, not a lattice: no streaks), thinning toward the ground
  const knots: P2[] = [];
  const hh = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let gx = 0, i = 0; gx < (F.x1 - F.x0 - 0.06) / 0.034; gx++)
    for (let gy = 0; gy < 8; gy++, i++) {
      if (hh(i * 3.1 + 7) < gy * 0.07) continue;
      const k: P2 = [F.x0 + 0.03 + (gx + hh(i * 1.7)) * 0.034, 0.24 - (gy + hh(i * 2.3 + 1)) * 0.0185];
      const tb = P2X.deadTag;
      if (k[0] > tb.x - 0.02 && k[0] < tb.x + tb.w + 0.02 && k[1] > tb.y - 0.012 && k[1] < tb.y + tb.h + 0.012) continue;
      knots.push(k);
    }
  plans.push({ items: [{ kind: 'knot', color: WL.ash, id: 'war.fallout.knots', at: knots, size: 0.0052 }] });
  plans.push({ items: [text('war.tag.fallout', SHARED.panels.war.right[1], P2X.falloutTag, { maxCap: 0.028 })] });
  // THE DEAD in the lower border, lying still (as the Bayeux border keeps its dead), its tag just above
  const D = P2X.dead;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const x = D.x0 + ((D.x1 - D.x0) * (i + 0.5)) / n;
    plans.push(place(figure({ role: 'citizen', seed: 90 + i, pose: 'lie', id: `war.dead.${i}`, height: 0.12, wobble: 0.003, colors: { tunic: WL.ash, farSleeve: WL.ash, leg: WL.ash, farLeg: WL.ash, hair: WL.ash, hatColor: WL.ash, sleeve: WL.ash, line: WL.walnut } }), { at: [x + 0.06, 0.012] }));
  }
  plans.push({ items: [text('war.tag.dead', SHARED.panels.war.right[2], P2X.deadTag, { maxCap: 0.026 })] });
  return merge(...plans);
}

// ---------------------------------------------------------------- PANEL 2: the work that un-wrote it
/** how many crossed trestles carry the long table */
const TABLE_LEGS = 7;
/** a figure seated behind the long table: what the cloth hides is simply never worked (their legs hung over the sea) */
function noLegs<T extends StitchPlan>(f: T): T {
  return { ...f, items: f.items.filter((it) => !/\.(leg|shoe)(Near|Far)/.test(it.id ?? '')) };
}
/** the people of city B on the held "And win": how many, the margin at the town's ends (m), their height (m), their feet above the ground line (m: on the town's land) */
export const FOLK = { n: 9, inset: 0.03, h: 0.1, lift: 0.004 };
/** the town that didn't burn: its people out in front of it, stitched one by one on the held "And win" (ch1 FOLK_AT) */
export function panel2Folk(): StitchPlan {
  const g = P2X.ground;
  const plans: StitchPlan[] = [];
  const FK = P2X.cityB;
  for (let i = 0; i < FOLK.n; i++) {
    const x = FK.x0 + FOLK.inset + ((FK.w - 2 * FOLK.inset) * (i + 0.5)) / FOLK.n;
    const cheer = { ...pose('raiseHigh'), arm: [VOICE_ARM, 0.25] as [number, number] };
    const kid = i % 3 === 1;
    plans.push(place(figure({ role: kid ? 'child' : 'citizen', seed: 240 + i * 3, pose: i % 4 === 0 ? pose('walk', 0.2) : i % 2 ? cheer : 'raise', id: `work.folk.${i}`, height: FOLK.h, wobble: 0.003, facing: i % 2 ? -1 : 1 }), { at: [x, g + FOLK.lift] }));
  }
  return merge(...plans);
}
export function panel2Work(): StitchPlan {
  const g = P2X.ground;
  const plans: StitchPlan[] = [];
  // HERE THEY UN-WRITE A FATE ALREADY WRITTEN, in the war caption's place
  const C = P2X.cap;
  // two lines (HERE THEY UN-WRITE A FATE / ALREADY WRITTEN) in the war caption's place, so 9:16 can frame it alone
  plans.push({ items: [text('work.cap.unwrite', SHARED.panels.war.unwritten, { x: C.cx - P2X.unwriteW / 2, y: C.y2, w: P2X.unwriteW, h: C.y1 + C.h - C.y2 }, { maxCap: P2X.capCap })] });
  // the long table bridging the sea; negotiators of both coasts along it, meeting in the middle
  const T = P2X.table;
  const tb = longTable({ len: T.x1 - T.x0, h: T.h, id: 'work.talk.table', cloth: WL.buff, drop: P2X.tableDrop });
  const nSide = 4;
  const seatY = T.base;
  const sp = (T.x1 - T.x0) / (2 * nSide + 1);
  for (let i = 0; i < nSide; i++) {
    const xa = T.x0 + sp * (i + 0.7), xb = T.x1 - sp * (i + 0.7);
    const pa = i === nSide - 1 ? 'talk' : i % 2 ? 'sign' : 'sit';
    plans.push(place(noLegs(figure({ role: i % 2 ? 'signer' : 'negotiator', pose: pa === 'talk' ? { ...sitTalk } : pa, id: `work.talk.a${i}`, seed: 120 + i, hold: pa === 'sign' ? 'paper' : 'none' })), { at: [xa, seatY] }));
    plans.push(place(noLegs(figure({ role: i % 2 ? 'negotiator' : 'signer', pose: pa === 'talk' ? { ...sitTalk } : pa, id: `work.talk.b${i}`, seed: 140 + i, facing: -1, hold: pa === 'sign' ? 'paper' : 'none', colors: { tunic: i % 2 ? WL.woad : WL.sage, sleeve: i % 2 ? WL.woad : WL.sage } })), { at: [xb, seatY] }));
  }
  plans.push(place(tb, { at: [T.x0, T.base] }));
  // its trestles down into the water, so it stands as a table across the sea, not a boat on it
  {
    const legs: Stitch[] = [];
    const hemY = T.base + T.h * (1 - P2X.tableDrop);
    for (let k = 0; k < TABLE_LEGS; k++) {
      const x = T.x0 + 0.05 + ((T.x1 - T.x0 - 0.1) * k) / (TABLE_LEGS - 1);
      legs.push({ kind: 'stem', color: WL.oak, id: 'work.talk.table.leg', path: [[x - 0.012, hemY + 0.002], [x + 0.012, g + 0.002]], width: 0.0032 } as Stitch);
      legs.push({ kind: 'stem', color: WL.oak, id: 'work.talk.table.leg', path: [[x + 0.012, hemY + 0.002], [x - 0.012, g + 0.002]], width: 0.0032 } as Stitch);
    }
    plans.push({ items: legs });
  }
  // HERE THEY TALK FOR FORTY YEARS, stitched along the tablecloth
  plans.push({ items: [text('work.talk.cap', SHARED.panels.war.work[0], { x: T.x0 + 0.06, y: T.base + T.h * (1 - P2X.tableDrop) + 0.004, w: T.x1 - T.x0 - 0.12, h: T.h * P2X.tableDrop - 0.008 }, { maxCap: 0.028 })] });
  // the hotline: one thread between the two capitals' towers, sagging a little
  const cap = capitals();
  const thread: P2[] = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    thread.push([cap.a[0] + (cap.b[0] - cap.a[0]) * u, cap.a[1] + (cap.b[1] - cap.a[1]) * u - Math.sin(u * Math.PI) * P2X.hotlineSag]);
  }
  plans.push({ items: [{ kind: 'stem', color: HOTLINE_WOOL, id: 'work.hotline', path: thread }] });
  // its caption on two short lines over the thread, west of the un-write caption (the polish pass, 2026-10-23: in
  // the middle at y 0.312 it ran into the un-write caption's ALREADY WRITTEN)
  const HC = P2X.hotlineCap;
  plans.push({ items: [text('work.cap.hotline', SHARED.panels.war.work[3], { x: HC.x, y: HC.y, w: HC.w, h: HC.h }, { maxCap: HC.cap, align: 'left' })] });
  // HERE THEY SIGN: two signers at a small table with a treaty, where the fallout fell
  const S = P2X.sign;
  const sm = (S.x0 + S.x1) / 2;
  const small = longTable({ len: 0.2, h: T.h, id: 'work.sign.table', cloth: WL.weld });
  // each signer on a stool (sweep 7: they sat on air at the table's ends), stitched before them (ch1 SIGN_ORDER)
  const signA = figure({ role: 'signer', pose: 'sign', hold: 'pen', id: 'work.sign.a', seed: 160 });
  const signB = figure({ role: 'negotiator', pose: 'sign', hold: 'pen', id: 'work.sign.b', seed: 161, facing: -1, colors: { tunic: WL.sage, sleeve: WL.sage } });
  plans.push(place(stool({ seat: signA.anchors.hip[1], id: 'work.sign.a.stool', facing: 1, back: P2X.signBack }), { at: [sm - 0.13 + signA.anchors.hip[0], g] }));
  plans.push(place(signA, { at: [sm - 0.13, g] }));
  plans.push(place(stool({ seat: signB.anchors.hip[1], id: 'work.sign.b.stool', facing: -1, back: P2X.signBack }), { at: [sm + 0.13 + signB.anchors.hip[0], g] }));
  plans.push(place(signB, { at: [sm + 0.13, g] }));
  plans.push(place(small, { at: [sm - 0.1, g] }));
  plans.push(place(treaty({ w: 0.07, h: 0.05, id: 'work.sign.treaty' }), { at: [sm, g + T.h + 0.03] }));
  plans.push({ items: [text('work.sign.cap', SHARED.panels.war.work[1], { x: S.x0, y: 0.3, w: S.x1 - S.x0, h: 0.034 }, { maxCap: 0.022 })] });
  // HERE THEY COUNT EACH OTHER'S MISSILES: the missiles laid in rows on the ground, an inspector from each side
  const Q = P2X.count;
  // its caption first (stitched before the counting, so a close shot reads it while the rows are laid down)
  const [c1, c2] = B_PANELS.countSplit;
  const cc = P2X.countCap, ch = cc.h / 2;
  plans.push({
    items: [
      text('work.count.cap.a', c1, { x: cc.x, y: cc.y + ch, w: cc.w, h: ch }, { maxCap: 0.023, minCap: 0.023 }),
      text('work.count.cap.b', c2, { x: cc.x, y: cc.y, w: cc.w, h: ch }, { maxCap: 0.023, minCap: 0.023 }),
    ],
  });
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 7; i++) plans.push(place(torpedo({ len: 0.12, id: `work.count.missile.${r}.${i}`, body: WL.linenDeep, warhead: WL.ash }), { at: [Q.x0 + 0.36 + i * 0.14 + (r % 2) * 0.05, g + 0.02 + r * 0.032] }));
  plans.push(place(figure({ role: 'inspector', pose: 'point', id: 'work.count.a', seed: 170, hold: 'clipboard' }), { at: [Q.x0 + 0.16, g] }));
  plans.push(place(figure({ role: 'inspector', pose: 'stand', id: 'work.count.b', seed: 171, facing: -1, hold: 'clipboard', colors: { tunic: WL.woad, hatColor: WL.woad, sleeve: WL.woad } }), { at: [Q.x1 - 0.1, g] }));
  // tally marks on the near inspector's board side: four strokes and a bar, twice
  const tal: Stitch[] = [];
  for (let s = 0; s < 2; s++) {
    const x0 = Q.x0 + 0.42 + s * 0.08;
    for (let i = 0; i < 4; i++) tal.push({ kind: 'stem', color: WL.walnut, id: 'work.count.tally', path: [[x0 + i * 0.011, 0.196], [x0 + i * 0.011, 0.223]] });
    tal.push({ kind: 'stem', color: WL.walnut, id: 'work.count.tally', path: [[x0 - 0.006, 0.199], [x0 + 0.04, 0.221]] });
  }
  plans.push({ items: tal });
  // AND THERE WAS NO NUCLEAR WAR, in couched gold on a walnut banderole laid just before it (the polish pass,
  // 2026-10-23: gold straight on the grey linen read as a faint dotted outline; on walnut it reads at once, the
  // same device as Panel 5's THEY WERE NOT ALONE). Ids 'work.goldband.*' (scheduled apart from 'work.after')
  const A = P2X.after;
  const B = GOLD_BAND;
  const gx0 = A.x - B.m, gx1 = A.x + A.w + B.m, gy0 = A.y - B.mv, gy1 = Math.min(A.y + A.h + B.mv, B.top), gh = gy1 - gy0;
  const band: P2[] = [[gx0, gy0], [gx1, gy0], [gx1 + gh * 0.36, gy0 + gh * 0.02], [gx1 + gh * 0.14, gy0 + gh * 0.5], [gx1 + gh * 0.36, gy1 - gh * 0.02], [gx1, gy1], [gx0, gy1], [gx0 - gh * 0.36, gy1 - gh * 0.02], [gx0 - gh * 0.14, gy0 + gh * 0.5], [gx0 - gh * 0.36, gy0 + gh * 0.02]];
  plans.push({
    items: [
      { kind: 'laid', color: B.wool, id: 'work.goldband.fill', poly: band, angle: Math.PI / 2, couch: WL.walnut, spacing: 0.008 },
      { kind: 'stem', color: WL.gold, id: 'work.goldband.edge', path: band, closed: true },
    ],
  });
  plans.push({ items: [text('work.after', SHARED.panels.war.after, P2X.after, { style: 'gilt', color: WL.gold, maxCap: 0.034, minCap: 0.03, align: 'center', width: B.giltW })] });
  return merge(...plans);
}

/** the living in the lower border where the dead lay, hands raised ("lift up our voice"); stitched in ch1 */
export function panel2Voices(): StitchPlan {
  const D = P2X.dead;
  // a crowd rising where the dead lay, not a few figures spaced out along the band (sweep 8: 18)
  const n = 34;
  const plans: StitchPlan[] = [];
  for (let i = 0; i < n; i++) {
    const x = D.x0 + ((D.x1 - D.x0) * (i + 0.5)) / n;
    const cheer = { ...pose('raiseHigh'), arm: [VOICE_ARM, 0.25] as [number, number] };
    plans.push(place(figure({ role: i % 3 === 2 ? 'child' : 'citizen', seed: 200 + i, pose: i % 2 ? cheer : 'raise', id: `work.voices.${i}`, height: VOICE_H, wobble: 0.003, facing: i % 2 ? 1 : -1 }), { at: [x, 0.008] }));
  }
  return merge(...plans);
}

/** a seated talker (one hand out across the table, the Bayeux's speaking gesture) */
const sitTalk = { lean: 0.08, seat: 0.27, arm: [1.35, 0.35] as [number, number], farArmT: [0.13, -0.1] as P2, leg: [1.52, 1.5] as [number, number], farLeg: [1.45, 1.38] as [number, number], hand: 'point' as const, farHand: 'grip' as const, open: true };

/**
 * Panel 2's base and war in stitching order for one StitchWork: the fire FIRST, so city B's roofs and towers
 * (stitched after it) cover it where they overlap (the kit hides an earlier fill under a later one): the flames
 * rise from behind the roofs, and when they're unpicked the town stands whole.
 */
export function panel2Fate(): StitchPlan {
  const war = panel2War().items;
  const fire = war.filter((it) => it.id?.startsWith('war.fire'));
  const rest = war.filter((it) => !it.id?.startsWith('war.fire'));
  return { items: [...fire, ...panel2Base().items, ...rest] };
}

/** everything of Panel 2 (base + war + work + voices), e.g. for a far wide shot that hides one or the other */
export function panel2All(): StitchPlan {
  return merge(panel2Base(), panel2War(), panel2Work(), panel2Voices(), panel2Folk());
}
