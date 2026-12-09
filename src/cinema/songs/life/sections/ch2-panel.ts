import { WL } from '../palette.ts';
import { SHARED, C_CH2 } from '../copy.ts';
import { citizen, figure, house, place, poleBanner, shadeWool, ROLES, type Figure } from '../../../heroes/wl-figures.ts';
import type { Ch2Times } from './c-time.ts';
import type { StitchWork } from '../../../heroes/wl-stitch.ts';
import { stitchFigure, type FigureFlow } from './stitch-order.ts';
import { cutHoles, h1, houseHoles, lerp, merge, spline, textHole, type P2, type Sched, type Stitch, type StitchPlan } from './c-plan.ts';

/**
 * PANEL 6 · NOW · THE PROCESSION (builder C; the panel's design, imported by any builder's wide shot). On the
 * north wall again (wl-hall R3), just east of the crossing screen.
 *
 * Read left to right (west to east):
 *   THE HOUSES: four little houses like Panel 5's, their doors open, a person stepping out of each:
 *     HERE THEY COME OUT OF THEIR HOUSES (on "Where there's life").
 *   THE PROCESSION OF EVERYONE, walking east, each walker a step further on in the stride than the one behind
 *     (the stitched flipbook): those just out of their houses, then the people who build AI, grandparents,
 *     teachers, children, police officers, soldiers, mothers and fathers, each group named over its heads as the
 *     Bayeux names its people; at the head three walkers with poles. It is STITCHED AS IT WALKS: the needle
 *     works east from walker to walker through the chorus, the camera trucking with it. HERE THEY FIND EACH
 *     OTHER over the middle (on "un-write"). On "lift up our voice" the poles rise and their banners are worked:
 *     WE'D RATHER NOT DIE OF THIS · NOBODY BUILDS IT · A TREATY, PLEASE, and HERE THEY LIFT UP THEIR VOICE.
 *   THE WORKING EDGE: beyond the head, more walkers only drawn in the designer's ink (not stitched yet). On "It's
 *     not over, it's not done" the needle stitches the first of them: the procession isn't finished.
 *
 * Panel-local metres (c-plan.ts): x from the panel's west edge, y up from the bottom hem; the main register is
 * 0.08–0.42. `panel6()` is the timeless plan (ids 'p6.*'), `panel6Sched(T)` when its parts are worked. P6 has
 * the cameras' points; `walkers()` the procession's layout (each walker's x, so a camera can follow the needle).
 */

export const P6_LEN = 5.5;

export const P6 = {
  ground: 0.094,
  /** a walker's height and the spacing in a group, the gap between groups */
  walkerH: 0.19,
  spacing: 0.112,
  groupGap: 0.06,
  /** the procession's tail (first walker west) */
  x0: 1.2,
  /** the houses */
  houses: { n: 4, x0: 0.17, dx: 0.255, w: 0.12, h: 0.08 },
  /** the name band over the heads, the top caption band */
  nameY0: 0.302,
  nameY1: 0.338,
  capY0: 0.376,
  capY1: 0.415,
  /** how far each banner pole rises on "voice" (m; staggered), and the banners' size. Sweep 7: every banner hangs
   * under the caption band (capY0); at 0.075 the outer two lay under HERE THEY LIFT UP THEIR VOICE's letters */
  poleRise: [0.042, 0.028, 0.042],
  banner: { w: 0.19, h: 0.062 },
  /** ink walkers beyond the head */
  inkN: 3,
};

type Group = { name?: string; roles: string[]; spacing?: number };
/** the procession west → east (the tail first, the head last); names from copy.ts › C_CH2.groups */
function groups(): Group[] {
  const g = C_CH2.groups;
  return [
    { roles: ['citizen', 'citizen', 'child', 'citizen'] },
    { name: g.builders, roles: ['signer', 'signer', 'signer'] },
    { name: g.elders, roles: ['elder', 'elder', 'elder'] },
    { name: g.teachers, roles: ['scholar', 'scholar'] },
    { name: g.children, roles: ['child', 'child', 'child', 'child'] },
    { name: g.police, roles: ['police', 'police', 'police'] },
    { name: g.soldiers, roles: ['soldier', 'soldier', 'soldier'] },
    { name: g.parents, roles: ['mom', 'child', 'dad', 'mom', 'dad'] },
    // the head: three walkers with banner poles, spaced so their banners don't overlap
    { roles: ['citizen', 'citizen', 'citizen'], spacing: 0.215 },
  ];
}

export interface Walker {
  i: number;
  x: number;
  role: string;
  group: number;
  carries: number;
  fig: Figure;
}

/** the rank behind the walkers: how far back along the line (m), its height and how much deeper its dye */
const MATE = { dx: 0.05, h: 0.95, dye: 0.8 };
/** the walkers' layout (deterministic): x of each walker's feet, its figure (placed at the origin) */
export function walkers(): { list: Walker[]; spans: { name?: string; x0: number; x1: number }[]; head: number } {
  const list: Walker[] = [];
  const spans: { name?: string; x0: number; x1: number }[] = [];
  let x = P6.x0;
  let i = 0;
  const G = groups();
  G.forEach((g, gi) => {
    const sx = x;
    const headGroup = gi === G.length - 1;
    g.roles.forEach((role, k) => {
      const child = role === 'child';
      const carries = headGroup ? k : -1;
      const style = role === 'citizen' ? citizen(41 + i * 7) : (role as never);
      // each walker a step on in the stride from the one behind: the stitched flipbook
      const phase = (i * 0.165) % 1;
      const fig = figure({ role: style, pose: carries >= 0 ? 'hold' : role === 'elder' ? 'limp' : 'walk', phase, id: `p6.walk.${i}`, seed: 300 + i, skin: WL.linen, height: P6.walkerH, hold: carries >= 0 ? 'pole' : role === 'elder' ? 'stick' : 'none', facing: 1 });
      list.push({ i, x, role, group: gi, carries, fig });
      x += (g.spacing ?? P6.spacing) * (child ? 0.78 : 1);
      i++;
    });
    spans.push({ name: g.name, x0: sx - P6.spacing * 0.45, x1: x - P6.spacing * 0.55 });
    x += P6.groupGap;
  });
  return { list, spans, head: list[list.length - 1].x };
}

/** the panel's stitch plan (timeless; ids 'p6.*') */
export function panel6(): StitchPlan {
  const items: Stitch[] = [];
  const add = (p: StitchPlan) => items.push(...p.items);
  const gy = P6.ground;

  // ---- the ground under everyone: a stem line with tufts
  items.push({ kind: 'stem', color: WL.sage, id: 'p6.ground', path: spline([[0.04, gy], [2.5, gy + 0.002], [P6_LEN - 0.05, gy - 0.001]], 8) });
  for (let i = 0; i < 80; i++) {
    const x = 0.06 + i * 0.068 + h1(i + 50) * 0.02;
    items.push({ kind: 'stem', color: WL.sage, id: 'p6.ground.tuft', path: [[x, gy], [x + 0.004, gy + 0.012]] });
  }

  // ---- THE HOUSES, doors open, a person stepping out of each
  const H = P6.houses;
  for (let i = 0; i < H.n; i++) {
    const x = H.x0 + i * H.dx;
    const hp = house({ w: H.w, h: H.h, seed: 101 + i * 5, id: `p6.house.${i}`, empty: true, door: 'open' });
    add(place(hp, { at: [x, gy] }));
    const door: P2 = [x + hp.anchors.door[0], gy];
    const role = ['mom', 'dad', 'elder', 'citizen'][i];
    const style = role === 'citizen' ? citizen(77 + i) : (role as never);
    add(place(figure({ role: style, pose: 'walk', phase: 0.15 + i * 0.2, id: `p6.out.${i}`, seed: 500 + i, height: P6.walkerH * 0.96, facing: 1 }), { at: [door[0] + 0.035, gy] }));
  }
  items.push({ kind: 'text', color: WL.walnut, id: 'p6.cap.out', text: C_CH2.leave, box: { x: 0.08, y: P6.capY0, w: 1.06, h: P6.capY1 - P6.capY0 }, style: 'stem', align: 'left' });

  // ---- THE PROCESSION: each walker, the groups' names, the head's poles and banners
  const W = walkers();
  for (const w of W.list) {
    // the rank behind: a second person half a step back in a deeper wool, stitched with the one in front, so it reads
    // as a crowd and not a queue (sweep 8). Not behind the banners or the children
    if (w.carries < 0 && w.role !== 'child') {
      const base = w.role === 'citizen' ? citizen(700 + w.i) : ROLES[w.role];
      const mate = figure({ role: { ...base, tunic: shadeWool(base.tunic, MATE.dye), farSleeve: shadeWool(base.farSleeve, MATE.dye) }, pose: w.role === 'elder' ? 'stand' : 'walk', phase: (w.i * 0.165 + 0.5) % 1, id: `p6.walk.${w.i}.mate`, seed: 700 + w.i, height: P6.walkerH * MATE.h, skin: WL.linen });
      add(place(mate, { at: [w.x - MATE.dx, gy] }));
    }
    add(place(w.fig, { at: [w.x, gy] }));
  }
  for (const s of W.spans) {
    if (!s.name) continue;
    items.push({ kind: 'text', color: WL.walnut, id: `p6.name.${W.spans.indexOf(s)}`, text: s.name, box: { x: s.x0, y: P6.nameY0, w: s.x1 - s.x0, h: P6.nameY1 - P6.nameY0 }, style: 'stem', align: 'center' });
  }
  for (const w of W.list) {
    if (w.carries < 0 || !w.fig.anchors.holdTip) continue;
    const tip: P2 = [w.x + w.fig.anchors.holdTip[0], gy + w.fig.anchors.holdTip[1]];
    const top: P2 = [tip[0], tip[1] + P6.poleRise[w.carries % P6.poleRise.length]];
    // the banner on its pole, worked on "voice"; the pole stops under the cloth (it ran up through the words, which sit
    // on bare linen in holes in the cloth, so it read across them)
    const bottom = top[1] - P6.banner.h * 0.82;
    const poleId = w.fig.items.find((it) => (it.id ?? '').endsWith('.pole'))?.id;
    for (const it of items) if (it.id === poleId && 'poly' in it) it.poly = it.poly.map(([x, y]) => [x, Math.min(y, bottom)] as P2);
    add(poleBanner({ text: SHARED.panels.voices.banners[w.carries], top, w: P6.banner.w, h: P6.banner.h, id: `p6.banner.${w.carries}`, cloth: [WL.buff, WL.weld, WL.woadPale][w.carries % 3] }));
  }
  // the captions over the middle and over the head
  const mid = W.list[Math.floor(W.list.length * 0.4)].x;
  items.push({ kind: 'text', color: WL.walnut, id: 'p6.cap.find', text: SHARED.panels.voices.captions[0], box: { x: mid - 0.25, y: P6.capY0, w: 1.15, h: P6.capY1 - P6.capY0 }, style: 'stem', align: 'left' });
  items.push({ kind: 'text', color: WL.walnut, id: 'p6.cap.voice', text: SHARED.panels.voices.captions[1], box: { x: W.head - 0.95, y: P6.capY0, w: 1.3, h: P6.capY1 - P6.capY0 }, style: 'stem', align: 'left' });

  // ---- THE WORKING EDGE: more walkers beyond the head, only inked; the first stitched over its ink on "not done"
  for (let k = 0; k < P6.inkN; k++) {
    const x = W.head + 0.16 + k * P6.spacing;
    const opts = { role: citizen(900 + k), pose: 'walk', phase: (W.list.length + k) * 0.165 % 1, seed: 900 + k, height: P6.walkerH, facing: 1 as const };
    add(place(figure({ ...opts, id: `p6.ink.${k}`, ink: true }), { at: [x, gy] }));
    if (k === 0) add(place(figure({ ...opts, id: 'p6.next.0' }), { at: [x, gy] }));
  }
  // no fill under another: the houses' walls round their windows and doors, the banners' cloth round their words
  let plan = merge({ items });
  for (let i = 0; i < H.n; i++) plan = houseHoles(plan, `p6.house.${i}`);
  for (let k = 0; k < 3; k++) plan = cutHoles(plan, `p6.banner.${k}.cloth.fill`, [textHole(plan, `p6.banner.${k}.text`, 0.003)]);
  return plan;
}

/**
 * THE WALKERS ARRIVE AS PEOPLE (sweep 10 round 6; critic 4 #10: "a leg, a slab, then the figure", in 9:16 a headless
 * body in close-up at 168.0). Each walker's outline is stitched first, feet to head, then the wool climbs it
 * (stitch-order `stitchFigure`; the shares of the walker's window are explained there). `dur` = the window in walker
 * spacings (it was 1.4: about ten frames for 41 parts; 1.9 gives the wool fourteen). The people stepping out of the
 * houses (163.2-165.8) take the same order in their own 0.6 s. `on: false` (or `&wlflow=0`) = plan order, as before.
 */
export const WALK_FLOW: FigureFlow & { on: boolean; dur: number } = { on: true, dur: 1.9, outSpan: 0.2, outLen: 0.16, fillAt: 0.2, fillSpan: 0.45, fillLen: 0.35 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlflow') === '0') WALK_FLOW.on = false;
/** a walker's window as it was (walker spacings): the groups' names stay keyed to it */
const WALK_DUR0 = 1.4;

/** the needle's walk along the procession: walker i is worked from needleT(i) (song s) */
export function needleTimes(T: Ch2Times) {
  const W = walkers();
  const n = W.list.length;
  const tA = T.where2 - 0.15;
  const tB = T.lift - 0.1;
  return W.list.map((w) => lerp(tA, tB, w.i / n));
}

/** when Panel 6's parts are worked (song seconds, keyed to the sung words): [id prefix, t0, t1] */
export function panel6Sched(T: Ch2Times): Sched {
  const s: Sched = [];
  // the people step out of their houses on "Where there's life, there's hope"; the caption with them
  for (let i = 0; i < P6.houses.n; i++) s.push([`p6.out.${i}.`, lerp(T.where1, T.hope1, i / P6.houses.n), lerp(T.where1, T.hope1, i / P6.houses.n) + 0.6]);
  s.push(['p6.cap.out', T.where1 + 0.1, T.hope1 + 0.4]);
  // the procession worked walker by walker from "breath" to "lift": the needle walking east
  const W = walkers();
  const nt = needleTimes(T);
  const dur = (nt[1] - nt[0]) * WALK_DUR0;
  const walk = (nt[1] - nt[0]) * (WALK_FLOW.on ? WALK_FLOW.dur : WALK_DUR0);
  W.list.forEach((w, i) => s.push([`p6.walk.${w.i}.`, nt[i], nt[i] + walk]));
  // each group's name as its last walker is done
  W.spans.forEach((sp, g) => {
    if (!sp.name) return;
    const last = W.list.filter((w) => w.group === g).pop()!;
    s.push([`p6.name.${g}`, nt[last.i] + dur * 0.6, nt[last.i] + dur * 0.6 + 0.5]);
  });
  // HERE THEY FIND EACH OTHER on "un-write … written"
  s.push(['p6.cap.find', T.unwrite, T.written + 0.2]);
  // the poles rise and the banners are worked on "lift up our voice", one after another; the caption with them
  for (let k = 0; k < 3; k++) {
    const a = lerp(T.lift, T.voice, k / 3);
    s.push([`p6.banner.${k}.`, a, a + 0.55]);
  }
  s.push(['p6.cap.voice', T.voice - 0.25, T.voice + 0.6]);
  // the walker beyond the head stitched over its ink on "It's not over, it's not done"
  s.push(['p6.next.0.', T.its + 0.15, T.done + 0.3]);
  return s;
}

/** after `panel6Sched` is applied: each person's parts re-timed inside their window (WALK_FLOW) */
export function panel6Flow(work: StitchWork, T: Ch2Times) {
  if (!WALK_FLOW.on) return;
  for (let i = 0; i < P6.houses.n; i++) {
    const a = lerp(T.where1, T.hope1, i / P6.houses.n);
    stitchFigure(work, `p6.out.${i}.`, a, a + 0.6, WALK_FLOW);
  }
  const nt = needleTimes(T);
  const walk = (nt[1] - nt[0]) * WALK_FLOW.dur;
  walkers().list.forEach((w, i) => stitchFigure(work, `p6.walk.${w.i}.`, nt[i], nt[i] + walk, WALK_FLOW));
}
