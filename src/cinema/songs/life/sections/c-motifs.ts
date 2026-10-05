import { WL } from '../palette.ts';
import { ellipse, h1, lerp, rect, spline, xf, type P2, type Stitch, type StitchPlan } from './c-plan.ts';

/**
 * C's PROPS in the Bayeux idiom (builder C), as stitch plans (A's schema) in metres, each item id'd
 * `${id}.${part}` so a section can schedule or unpick a part by prefix: a destroyer, a depth charge, an
 * underwater burst, a submarine in cutaway, a little house with a window and a door. The people (officers,
 * householders, the procession) and banderoles come from B's wl-figures.
 */

const T = (p: P2[], o: Parameters<typeof xf>[1]) => xf(p, o);

/** a destroyer in side view, bow to the east (+x), waterline at y; L = hull length */
export function destroyer(x: number, y: number, L: number, id: string): StitchPlan {
  // squat, as a long low warship is: heights in units of the hull's length
  const P = (p: P2[]) => T(p, { x, y, sx: L, sy: L * 0.55 });
  const hull: P2[] = [[0.02, -0.02], [0.86, -0.02], [1.0, 0.07], [0.0, 0.05]];
  const house: P2[] = [[0.6, 0.055], [0.82, 0.062], [0.8, 0.115], [0.66, 0.115]];
  const f1: P2[] = [[0.42, 0.055], [0.48, 0.055], [0.475, 0.125], [0.425, 0.125]];
  const f2: P2[] = [[0.32, 0.055], [0.38, 0.055], [0.375, 0.125], [0.325, 0.125]];
  const items: Stitch[] = [
    { kind: 'laid', color: WL.ash, id: `${id}.hull.fill`, poly: P(hull), angle: 0, couch: WL.walnut },
    { kind: 'stem', color: WL.walnut, id: `${id}.hull`, path: P(hull), closed: true },
    { kind: 'laid', color: WL.buff, id: `${id}.house.fill`, poly: P(house), angle: Math.PI / 2 },
    { kind: 'stem', color: WL.walnut, id: `${id}.house`, path: P(house), closed: true },
    { kind: 'laid', color: WL.walnut, id: `${id}.funnel.fill`, poly: P(f1), angle: Math.PI / 2 },
    { kind: 'laid', color: WL.walnut, id: `${id}.funnel.fill`, poly: P(f2), angle: Math.PI / 2 },
    { kind: 'stem', color: WL.walnut, id: `${id}.mast`, path: P([[0.72, 0.115], [0.72, 0.16]]) },
    { kind: 'stem', color: WL.walnut, id: `${id}.mast`, path: P([[0.69, 0.145], [0.75, 0.145]]) },
    { kind: 'stem', color: WL.walnut, id: `${id}.gun`, path: P([[0.88, 0.068], [0.97, 0.082]]) },
    { kind: 'stem', color: WL.walnut, id: `${id}.gun`, path: P([[0.14, 0.052], [0.06, 0.066]]) },
    { kind: 'knot', color: WL.walnut, id: `${id}.racks`, at: P([[0.03, 0.062], [0.05, 0.062], [0.07, 0.062]]), size: 0.005 },
  ];
  return { items };
}

/** a depth charge (a barrel, r = half its length) at (x, y), tumbling by `rot` */
export function barrel(x: number, y: number, r: number, rot: number, id: string): StitchPlan {
  const b = T([[-1, -0.72], [1, -0.72], [1, 0.72], [-1, 0.72]], { x, y, s: r, rot });
  return {
    items: [
      { kind: 'satin', color: WL.walnut, id: `${id}.body`, poly: b, angle: rot + Math.PI / 2 },
      { kind: 'stem', color: WL.ash, id: `${id}.hoop`, path: T([[-0.55, -0.72], [-0.55, 0.72]], { x, y, s: r, rot }), width: 0.0014 },
      { kind: 'stem', color: WL.ash, id: `${id}.hoop`, path: T([[0.55, -0.72], [0.55, 0.72]], { x, y, s: r, rot }), width: 0.0014 },
    ],
  };
}

/** a burst under water: ash stem rays and French knots round a madder heart (sober: no fire) */
export function burst(x: number, y: number, r: number, seed: number, id: string): StitchPlan {
  const items: Stitch[] = [{ kind: 'satin', color: WL.madderDeep, id: `${id}.heart`, poly: ellipse(x, y, r * 0.22, r * 0.22, 10) }];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + h1(seed + i) * 0.4;
    const r0 = r * 0.3, r1 = r * (0.75 + 0.35 * h1(seed * 3 + i));
    items.push({ kind: 'stem', color: WL.ash, id: `${id}.ray`, path: [[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1]], width: 0.0024 });
  }
  const knots: P2[] = [];
  for (let i = 0; i < 14; i++) {
    const a = h1(seed * 7 + i) * Math.PI * 2;
    const rr = r * (0.9 + 0.5 * h1(seed * 11 + i));
    knots.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  items.push({ kind: 'knot', color: WL.ash, id: `${id}.knots`, at: knots, size: 0.0035 });
  return { items };
}

/**
 * a submarine in cutaway, bow to the east: the hull's outline in walnut, its skin in ash at the ends, the middle
 * cut open to a madder-red interior with bulkheads; a sail (conning tower) with a periscope; the bow tube with
 * its torpedo (`${id}.torpedo`) and warhead (`${id}.warhead`, stitched on its own word). Returns the plan and the
 * places a section needs: the interior box, the sail's name box, the torpedo's box.
 */
export function submarine(x: number, y: number, L: number, H: number, id: string) {
  const hull: P2[] = [];
  const N = 40;
  const r = (u: number) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.8) * 1.0)), 0.42);
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    hull.push([x + u * L, y + H / 2 + (H / 2) * r(u)]);
  }
  for (let i = N; i >= 0; i--) {
    const u = i / N;
    hull.push([x + u * L, y + H / 2 - (H / 2) * r(u) * 0.94]);
  }
  const cut0 = x + L * 0.25, cut1 = x + L * 0.78;
  const inner: P2[] = rect(cut0, y + H * 0.1, cut1, y + H * 0.9);
  const sail: P2[] = [[x + L * 0.36, y + H * 0.96], [x + L * 0.52, y + H * 0.96], [x + L * 0.5, y + H * 1.16], [x + L * 0.39, y + H * 1.16]];
  const ty = y + H * 0.42;
  const tx0 = cut1 + L * 0.02, tx1 = x + L * 0.955;
  const tw = H * 0.05;
  const torpedo: P2[] = [[tx0, ty - tw], [tx1 - L * 0.04, ty - tw], [tx1 - L * 0.04, ty + tw], [tx0, ty + tw]];
  const warhead: P2[] = [[tx1 - L * 0.04, ty - tw], [tx1, ty], [tx1 - L * 0.04, ty + tw]];
  const items: Stitch[] = [
    { kind: 'laid', color: WL.ash, id: `${id}.hull.fill`, poly: hull, angle: 0, couch: WL.walnut },
    { kind: 'laid', color: WL.madder, id: `${id}.inside.fill`, poly: inner, angle: Math.PI / 2, couch: WL.madderDeep },
    { kind: 'laid', color: WL.ash, id: `${id}.sail.fill`, poly: sail, angle: Math.PI / 2, couch: WL.walnut },
    { kind: 'stem', color: WL.walnut, id: `${id}.hull`, path: hull, closed: true, width: 0.0032 },
    { kind: 'stem', color: WL.walnut, id: `${id}.inside`, path: inner, closed: true },
    { kind: 'stem', color: WL.walnut, id: `${id}.sail`, path: sail, closed: true },
    { kind: 'stem', color: WL.madderDeep, id: `${id}.bulkhead`, path: [[lerp(cut0, cut1, 0.24), y + H * 0.1], [lerp(cut0, cut1, 0.24), y + H * 0.9]] },
    { kind: 'stem', color: WL.madderDeep, id: `${id}.bulkhead`, path: [[lerp(cut0, cut1, 0.83), y + H * 0.1], [lerp(cut0, cut1, 0.83), y + H * 0.9]] },
    { kind: 'stem', color: WL.walnut, id: `${id}.periscope`, path: [[x + L * 0.46, y + H * 1.16], [x + L * 0.46, y + H * 1.3], [x + L * 0.49, y + H * 1.3]] },
    // the bow tube and the torpedo in it
    { kind: 'stem', color: WL.walnut, id: `${id}.tube`, path: [[tx0 - L * 0.005, ty - tw * 1.6], [tx1 + L * 0.004, ty - tw * 1.6]] },
    { kind: 'stem', color: WL.walnut, id: `${id}.tube`, path: [[tx0 - L * 0.005, ty + tw * 1.6], [tx1 + L * 0.004, ty + tw * 1.6]] },
    { kind: 'laid', color: WL.ash, id: `${id}.torpedo.fill`, poly: torpedo, angle: 0 },
    { kind: 'stem', color: WL.walnut, id: `${id}.torpedo`, path: torpedo, closed: true, width: 0.0022 },
    { kind: 'satin', color: WL.weld, id: `${id}.warhead.fill`, poly: warhead, angle: Math.PI / 2 },
    { kind: 'stem', color: WL.walnut, id: `${id}.warhead`, path: warhead, closed: true, width: 0.0022 },
  ];
  return {
    plan: { items } as StitchPlan,
    interior: { x0: cut0, x1: cut1, y0: y + H * 0.1, y1: y + H * 0.9 },
    nameBox: { x: x + L * 0.395, y: y + H * 0.99, w: L * 0.1, h: H * 0.15 },
    torpedoBox: { x0: tx0, x1: tx1, y: ty },
  };
}

/** a little house with a gable, one arched window and a door; returns the plan and the window's box */
export function house(x: number, y: number, w: number, h: number, id: string, o: { wall?: string; roof?: string; door?: boolean; seed?: number } = {}) {
  const wall = o.wall ?? WL.buff;
  const roof = o.roof ?? WL.madder;
  const ridge = h * (0.38 + 0.12 * h1(o.seed ?? 0));
  const body = rect(x, y, x + w, y + h);
  const gable: P2[] = [[x - w * 0.08, y + h], [x + w * 1.08, y + h], [x + w / 2, y + h + ridge]];
  const win = { x: x + w * 0.14, y: y + h * 0.3, w: w * 0.52, h: h * 0.56 };
  const arch = [[win.x, win.y], [win.x + win.w, win.y], [win.x + win.w, win.y + win.h * 0.78], ...ellipse(win.x + win.w / 2, win.y + win.h * 0.78, win.w / 2, win.h * 0.22, 10, 0, Math.PI), [win.x, win.y]] as P2[];
  const items: Stitch[] = [
    { kind: 'laid', color: wall, id: `${id}.wall.fill`, poly: body, angle: Math.PI / 2, holes: [arch] },
    { kind: 'laid', color: roof, id: `${id}.roof.fill`, poly: gable, angle: 0.5 },
    { kind: 'stem', color: WL.walnut, id: `${id}.wall`, path: body, closed: true },
    { kind: 'stem', color: WL.walnut, id: `${id}.roof`, path: gable, closed: true },
    { kind: 'stem', color: WL.walnut, id: `${id}.window`, path: arch, closed: true },
  ];
  if (o.door !== false) {
    const dx = x + w * 0.74, dw = w * 0.18;
    items.push({ kind: 'laid', color: WL.walnut, id: `${id}.door.fill`, poly: rect(dx, y, dx + dw, y + h * 0.56), angle: Math.PI / 2 });
  }
  return { plan: { items } as StitchPlan, win };
}

/**
 * STAND-IN figure (until wl-figures lands): a Bayeux-ish profile, ids `${id}.body`, `${id}.armNear` (stitch it
 * later for a raised hand), anchors for the mouth and the near hand. wl-figures' figure() replaces it.
 */
export function standInFigure(o: { x: number; y: number; h?: number; facing?: 1 | -1; tunic?: string; legs?: string; pose?: 'stand' | 'raise' | 'walk'; phase?: number; id: string }) {
  const H = o.h ?? 0.2;
  const f = o.facing ?? 1;
  const P = (p: P2[]) => T(p, { x: o.x, y: o.y, s: H, flip: f < 0 });
  const walk = o.pose === 'walk' ? Math.sin((o.phase ?? 0) * Math.PI * 2) * 0.14 : 0;
  const tun: P2[] = [[-0.07, 0.78], [-0.11, 0.6], [-0.17, 0.36], [0.17, 0.36], [0.12, 0.6], [0.08, 0.78]];
  const head = ellipse(0.02, 0.89, 0.075, 0.08, 16);
  const items: Stitch[] = [
    { kind: 'stem', color: WL.walnut, id: `${o.id}.body.leg`, path: P([[-0.03, 0.45], [-0.04 - walk, 0.2], [-0.05 - walk, 0], [0.04 - walk, 0]]), width: 0.004 },
    { kind: 'stem', color: o.legs ?? WL.woad, id: `${o.id}.body.leg`, path: P([[0.03, 0.45], [0.04 + walk, 0.2], [0.03 + walk, 0], [0.12 + walk, 0]]), width: 0.004 },
    { kind: 'laid', color: o.tunic ?? WL.madder, id: `${o.id}.body.tunic.fill`, poly: P(spline(tun, 3, true)), angle: 0.2 },
    { kind: 'stem', color: WL.walnut, id: `${o.id}.body.tunic`, path: P(spline(tun, 3, true)), closed: true },
    { kind: 'stem', color: WL.walnut, id: `${o.id}.body.head`, path: P(head), closed: true },
    { kind: 'knot', color: WL.walnut, id: `${o.id}.body.eye`, at: P([[0.06, 0.9]]), size: 0.0025 },
    { kind: 'stem', color: WL.walnut, id: `${o.id}.body.armFar`, path: P([[-0.02, 0.76], [-0.06, 0.6], [-0.04, 0.46]]), width: 0.0035 },
  ];
  const raise = o.pose === 'raise';
  const arm: P2[] = raise ? [[0.05, 0.76], [0.16, 0.9], [0.18, 1.08]] : [[0.05, 0.76], [0.08, 0.6], [0.06, 0.46]];
  items.push({ kind: 'stem', color: o.tunic ?? WL.madder, id: `${o.id}.armNear`, path: P(arm), width: 0.004 });
  if (raise) {
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 2 + (i - 1.5) * 0.2;
      items.push({ kind: 'stem', color: WL.walnut, id: `${o.id}.armNear.hand`, path: P([[0.18, 1.08], [0.18 + Math.cos(a) * 0.06, 1.08 + Math.sin(a) * 0.07]]), width: 0.0018 });
    }
  }
  const mouth = P([[0.09, 0.86]])[0];
  const hand = P([arm[arm.length - 1]])[0];
  return { plan: { items } as StitchPlan, anchors: { mouth, hand, top: P([[0.02, 0.98]])[0] } };
}

/** STAND-IN banderole (until wl-figures lands): ids `${id}.tail`, `${id}.scroll`, `${id}.text` */
export function standInBanderole(o: { text: string; from?: P2; at: P2; w: number; h: number; id: string; style?: 'stem' | 'gilt'; fill?: string }): StitchPlan {
  const [cx, cy] = o.at;
  const body = rect(cx - o.w / 2, cy - o.h / 2, cx + o.w / 2, cy + o.h / 2);
  const items: Stitch[] = [];
  if (o.from) items.push({ kind: 'stem', color: WL.walnut, id: `${o.id}.tail`, path: spline([o.from, [lerp(o.from[0], cx, 0.5), lerp(o.from[1], cy, 0.6) + o.h * 0.3], [cx - o.w / 2, cy - o.h * 0.2]], 6) });
  if (o.fill) items.push({ kind: 'laid', color: o.fill, id: `${o.id}.scroll.fill`, poly: body, angle: 0 });
  items.push({ kind: o.style === 'gilt' ? 'gilt' : 'stem', color: o.style === 'gilt' ? WL.gold : WL.walnut, id: `${o.id}.scroll`, path: body, closed: true });
  items.push({ kind: 'text', color: o.style === 'gilt' ? WL.gold : WL.walnut, id: `${o.id}.text`, text: o.text, box: { x: cx - o.w / 2 + o.h * 0.15, y: cy - o.h * 0.34, w: o.w - o.h * 0.3, h: o.h * 0.68 }, style: o.style ?? 'stem', align: 'center', valign: 'middle', maxCap: o.h * 0.52 });
  return { items };
}
