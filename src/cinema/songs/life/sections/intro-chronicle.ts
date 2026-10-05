import { WL } from '../palette.ts';
import { A_INTRO } from '../copy.ts';
import { figure, waves, tree, house, rider, place, merge } from '../../../heroes/wl-figures.ts';
import type { StitchPlan, Stitch, P2 } from '../../../heroes/wl-stitch.ts';

/**
 * THE CHRONICLE BEFORE 1945 (builder A; PANELS.c0, run R1 x 0–2.0, world x 3.5–5.5): the hanging's opening
 * stretch, glided along in the intro. Older times the world felt finished and wasn't, in the Bayeux's own idiom:
 * a longship of raiders on Bayeux waves (HERE RAIDERS COME BY SEA), townsfolk at their doors in a plague year
 * (HERE THE PLAGUE COMES AGAIN), then riders and people going about their lives under a tree (AND THE WORLD DID
 * NOT END). Words: copy.ts › A_INTRO.chronicle. Panel-local metres (x from the run's start, y from the hem).
 */

export const C0 = {
  len: 2.5,
  ship: { at: [0.42, 0.105] as P2, len: 0.52 },
  capY: 0.352,
  capH: 0.055,
};

const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n = 10): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/** a longship in the Bayeux's way: striped sail, shields on the rail, dragon posts, oars; origin at the keel's middle */
export function longship(o: { len?: number; id?: string } = {}): StitchPlan {
  const L = o.len ?? 0.5;
  const id = o.id ?? 'ship';
  const items: Stitch[] = [];
  const n = 18;
  const bottom: P2[] = [];
  const top: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = -L / 2 + L * t;
    bottom.push([x, -0.012 * Math.sin(Math.PI * t) + 0.012 * Math.pow(Math.abs(2 * t - 1), 4)]);
    top.push([x, 0.045 + 0.04 * Math.pow(Math.abs(2 * t - 1), 3)]);
  }
  const hull = [...bottom, ...top.reverse()];
  items.push({ kind: 'laid', id: `${id}.hull`, color: WL.walnut, couch: WL.buff, angle: 0, poly: hull });
  items.push({ kind: 'stem', id: `${id}.hull.line`, color: WL.walnut, path: hull, closed: true });
  // strakes: two stem lines along the hull in buff
  for (const k of [0.33, 0.66]) {
    const st: P2[] = [];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      st.push([-L / 2 + L * t, k * 0.045 + 0.002 + 0.03 * k * Math.pow(Math.abs(2 * t - 1), 3)]);
    }
    items.push({ kind: 'stem', id: `${id}.strake`, color: WL.buff, path: st });
  }
  // the dragon posts at stem and stern
  for (const s of [-1, 1]) {
    const x0 = (s * L) / 2;
    const post: P2[] = [[x0, 0.085], [x0 + s * 0.012, 0.11], [x0 + s * 0.008, 0.132], ...arcPts(x0 - s * 0.004, 0.132, 0.012, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI * 1.6 : -Math.PI * 0.6, 8)];
    items.push({ kind: 'stem', id: `${id}.post`, color: WL.madder, path: post });
    items.push({ kind: 'knot', id: `${id}.eye`, color: WL.walnut, at: [[x0 + s * 0.006, 0.137]], size: 0.003 });
  }
  // mast, yard and the striped sail
  items.push({ kind: 'stem', id: `${id}.mast`, color: WL.walnut, path: [[0, 0.045], [0, 0.205]] });
  items.push({ kind: 'stem', id: `${id}.yard`, color: WL.walnut, path: [[-0.1, 0.195], [0.1, 0.195]] });
  const stripes = 6;
  for (let k = 0; k < stripes; k++) {
    const xa = -0.095 + (0.19 * k) / stripes;
    const xb = -0.095 + (0.19 * (k + 1)) / stripes;
    const bulge = (x: number) => 0.085 - 0.01 * (1 - Math.pow(x / 0.095, 2));
    items.push({ kind: 'laid', id: `${id}.sail.${k}`, color: k % 2 ? WL.weld : WL.madder, angle: Math.PI / 2, poly: [[xa, bulge(xa)], [xb, bulge(xb)], [xb, 0.19], [xa, 0.19]] });
  }
  items.push({ kind: 'stem', id: `${id}.sail.line`, color: WL.walnut, path: [[-0.095, 0.19], [0.095, 0.19], [0.095, 0.085], [0, 0.075], [-0.095, 0.085]], closed: true });
  // the shields along the rail
  for (let k = 0; k < 7; k++) {
    const x = -L * 0.32 + (L * 0.64 * k) / 6;
    const poly = arcPts(x, 0.048, 0.011, 0, Math.PI * 2, 12).slice(0, -1);
    items.push({ kind: 'satin', id: `${id}.shield.${k}`, color: [WL.sage, WL.weld, WL.madder][k % 3], angle: 0.4, poly });
    items.push({ kind: 'stem', id: `${id}.shield.${k}.rim`, color: WL.walnut, path: poly, closed: true, width: 0.0016 });
  }
  // oars into the water
  for (let k = 0; k < 5; k++) {
    const x = -L * 0.28 + (L * 0.56 * k) / 4;
    items.push({ kind: 'stem', id: `${id}.oar`, color: WL.walnut, path: [[x, 0.012], [x - 0.03, -0.035]], width: 0.0016 });
  }
  return { items };
}

const cap = (id: string, text: string, x: number, w: number): Stitch => ({
  kind: 'text',
  id,
  text,
  box: { x, y: C0.capY, w, h: C0.capH },
  style: 'stem',
  color: WL.walnut,
  align: 'left',
  maxCap: C0.capH * 0.6,
});

/** the stretch as stitched */
export function chronicle0(): StitchPlan {
  const T = A_INTRO.chronicle;
  return merge(
    // raiders by sea
    place(waves({ w: 0.86, h: 0.05, rows: 3, id: 'c0.sea', seed: 2 }), { at: [0.44, 0.085] }),
    place(longship({ len: C0.ship.len, id: 'c0.ship' }), { at: C0.ship.at }),
    { items: [cap('c0.cap.raiders', T.raiders, 0.06, 0.88)] },
    // a plague year: people at their doors, one shading her eyes, one carrying on
    place(house({ w: 0.12, h: 0.13, seed: 3, id: 'c0.house.0', person: { seed: 4, role: 'citizen', facing: 1 } }), { at: [1.06, 0.09] }),
    place(figure({ role: 'citizen', pose: 'wonder', id: 'c0.fig.0', seed: 5, height: 0.17 }), { at: [1.2, 0.09] }),
    place(figure({ role: 'elder', pose: 'walk', phase: 0.3, id: 'c0.fig.1', seed: 6, height: 0.16, hold: 'stick' }), { at: [1.31, 0.09] }),
    place(house({ w: 0.11, h: 0.12, seed: 7, id: 'c0.house.1', person: { seed: 8, role: 'mom', facing: -1 } }), { at: [1.46, 0.09] }),
    { items: [cap('c0.cap.plague', T.plague, 0.98, 0.64)] },
    // and the world did not end: riders, a tree, people at work and play
    place(tree({ h: 0.2, seed: 9, id: 'c0.tree.0' }), { at: [1.68, 0.09] }),
    place(rider({ len: 0.2, phase: 0.2, seed: 10, id: 'c0.rider.0' }), { at: [1.86, 0.09] }),
    place(figure({ role: 'child', pose: 'walk', phase: 0.6, id: 'c0.fig.2', seed: 11 }), { at: [2.08, 0.09] }),
    place(figure({ role: 'mom', pose: 'walk', phase: 0.1, id: 'c0.fig.3', seed: 13 }), { at: [2.2, 0.09] }),
    place(tree({ h: 0.17, seed: 12, id: 'c0.tree.1' }), { at: [2.38, 0.09] }),
    { items: [cap('c0.cap.after', T.after, 1.68, 0.78), { kind: 'stem', id: 'c0.ground', color: WL.sage, path: [[0.94, 0.086], [2.48, 0.088]] }] },
  );
}
