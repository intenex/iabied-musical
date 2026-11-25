import { WL } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { figure, airliner, fuselage, cloud, tree, place, merge } from '../../../heroes/wl-figures.ts';
import type { StitchPlan, Stitch, P2 } from '../../../heroes/wl-stitch.ts';

/**
 * PANEL 4 · 1972 (builder A; v1 stitches it, any wide shot shows it): the fall, told left to right in the
 * Bayeux's continuous narrative on the hanging's R1 run (PANELS.p4: run x 17.5–22.5, world x 21–26).
 * Panel-local metres: x from the panel's west edge, y up from the bottom hem; main register y 0.08–0.42.
 *
 *   A  x 0.15–1.60  HERE A BOMB TEARS A PLANE APART: the airliner whole in a sky of laid-and-couched cloud,
 *                   then the same airliner parted behind the wing (torn edges, loose threads curling; no fire)
 *   B  x 1.70–3.20  HERE A FLIGHT ATTENDANT FALLS SIX MILES (… AND LIVES, stitched on "lived."): the cabin
 *                   section falling down the cloth in six steps (the stitched flipbook of the fall) through
 *                   cloud to a snowy wooded slope; beside it the verdict tag EASY CALL: SHE'LL DIE and, beside
 *                   the tag (never over it), SHE LIVED in couched gold
 *   C  x 3.30–4.70  her walk with a stick along the lower register, a stitched flipbook of eight steps
 *   the lower border under C: wl-d's living dog and dead lion (BORDER_PANEL.p4)
 *
 * Every word is SHARED.panels.fall (copy.ts). Ids (schedule/unpick by prefix): fall.sky · fall.plane.whole ·
 * fall.plane.parted · fall.cap.tear · fall.cap.fall · fall.cap.lives · fall.fuse.<k> · fall.ground · fall.tag ·
 * fall.lived · fall.walk.<k> · fall.walkGround.
 * panel4() is the panel as the film leaves it (everything stitched); v1 hides the late items until their words.
 */

/** the panel's layout (panel-local metres) */
/** the walk's ground line: its centre over the figures' origin (m); 0.0012 puts its top edge at their soles */
export const WALK_LINE = 0.0012;

export const P4 = {
  len: 5.0,
  capY: 0.352,
  capH: 0.058,
  /** scene A */
  tearCap: { x: 0.15, w: 1.45 },
  planeWhole: { at: [0.55, 0.228] as P2, len: 0.42 },
  planeParted: { at: [1.3, 0.232] as P2, len: 0.42, gap: 0.85 },
  /** scene B: the fall's caption, its words to come, the flipbook of the falling cabin */
  fallCap: { x: 1.7, w: 1.52 },
  livesCap: { x: 3.24, w: 0.5 },
  fuse: { n: 6, at: [1.8, 0.3] as P2, step: [0.088, -0.039] as P2, len: 0.088, tumble: [-0.08, 0.42, -0.3, 0.55, -0.18, 0.04] },
  slope: { x0: 1.68, x1: 3.0 },
  trees: [2.42, 2.56, 2.71, 2.87],
  tag: { x: 2.42, y: 0.19, w: 0.32, h: 0.105 },
  lived: { x: 2.78, y: 0.2, w: 0.42, h: 0.085 },
  /** scene C: the walk */
  walk: { n: 8, x0: 3.42, dx: 0.155, y: 0.09, h: 0.17 },
  walkGround: { x0: 3.28, x1: 4.86 },
  /** where wl-d's dog and lion sit in the lower border (panel x; BORDER_PANEL.p4) */
  dogLion: 3.95,
};

/**
 * The attendant in the falling cabin (sweep 10 round 4, critic 4 #5: nobody was on screen for "A flight attendant fell
 * six miles"; six bare tan slabs read as planks). Each step of the fall's flipbook is now the cabin section with its
 * row of windows and HER in it, drawn from the hip up over the cabin's wall as the Bayeux draws the people in its
 * ships: the same woman as the walk (role 'attendant': the cap, the bun, the uniform), tumbling with the cabin, at
 * rest and upright in the last step on the snow. The flipbook is five larger steps (it was six small ones) over the
 * same path, so v1's camera (S3, keyed to P4.fuse) falls as before.
 *   h       her standing height (m; about half of it shows over the cabin)
 *   sink    her hip this far under the cabin's top edge (m)
 *   along   her place along the cabin from its middle (share of its length; + toward the fall)
 *   tall    the cabin's height as a share of its length (it hides her skirt)
 *   poses   one per step: near arm and far arm as [shoulder, elbow] (rad from straight down, + forward), her lean,
 *           her head's tilt (+ looks up), mouth open
 * `on: false` (or `&wlher=0`) = the six bare cabin sections and the clouds where they were.
 */
export const HER = {
  on: true,
  h: 0.082,
  sink: 0.005,
  along: -0.04,
  tall: 0.3,
  poses: [
    { arm: [2.0, 0.35], farArm: [-1.9, -0.3], lean: -0.1, head: 0.2, open: true },
    { arm: [2.5, 0.2], farArm: [-2.3, -0.25], lean: 0.05, head: 0.1, open: true },
    { arm: [1.7, 0.6], farArm: [-1.5, -0.5], lean: -0.05, head: 0.15, open: true },
    { arm: [1.2, 0.9], farArm: [-0.9, -0.7], lean: 0.08, head: 0.05, open: true },
    { arm: [0.5, 0.7], farArm: [-0.2, 0.4], lean: 0.02, head: 0.0, open: false },
  ] as { arm: [number, number]; farArm: [number, number]; lean: number; head: number; open: boolean }[],
  /** the flipbook with her in it: steps, the first one's centre, the step, the cabin's length, each step's tumble (rad) */
  fuse: { n: 5, at: [1.8, 0.288] as P2, step: [0.11, -0.0458] as P2, len: 0.1, tumble: [-0.1, 0.3, -0.24, 0.2, 0.03] },
  /** the two clouds beside the fall, clear of her figures (her face is bare linen: a cloud would show through it) */
  clouds: [{ at: [2.17, 0.287] as P2, w: 0.3, h: 0.045 }, { at: [2.28, 0.226] as P2, w: 0.2, h: 0.036 }],
};
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlher') === '0') HER.on = false;
if (HER.on) Object.assign(P4.fuse, HER.fuse);
/** a figure in the cabin: what its wall hides is never worked */
const noLegs = <T extends StitchPlan>(f: T): T => ({ ...f, items: f.items.filter((it) => !/\.(leg|shoe)(Near|Far)/.test(it.id ?? '')) });

const F = SHARED.panels.fall;
/** the clouds are couched in their own pale blue (a linen-coloured couching reads as stripes) */
const SKY_COUCH = '#93A8AE';

const cap = (id: string, text: string, x: number, w: number, color: string = WL.walnut, y = P4.capY, h = P4.capH): Stitch => ({
  kind: 'text',
  id,
  text,
  box: { x, y, w, h },
  style: 'stem',
  color,
  align: 'left',
  maxCap: h * 0.62,
});

/** scene A: the sky, the plane whole, the plane parted, the caption */
export function sceneA(): StitchPlan {
  return merge(
    place(cloud({ w: 0.55, h: 0.055, seed: 1, id: 'fall.sky.a0', couch: SKY_COUCH }), { at: [0.42, 0.115] }),
    place(cloud({ w: 0.42, h: 0.05, seed: 2, id: 'fall.sky.a1', couch: SKY_COUCH }), { at: [1.08, 0.1] }),
    place(cloud({ w: 0.3, h: 0.045, seed: 3, id: 'fall.sky.a2', couch: SKY_COUCH }), { at: [1.55, 0.27] }),
    place(airliner({ len: P4.planeWhole.len, gap: 0, id: 'fall.plane.whole' }), { at: P4.planeWhole.at }),
    place(airliner({ len: P4.planeParted.len, gap: P4.planeParted.gap, id: 'fall.plane.parted' }), { at: P4.planeParted.at }),
    { items: [cap('fall.cap.tear', F.captions[0], P4.tearCap.x, P4.tearCap.w)] },
  );
}

/** scene B: the fall, the snowy slope, the verdict tag, SHE LIVED, the caption and its AND LIVES */
export function sceneB(): StitchPlan {
  const fuse: StitchPlan[] = [];
  for (let k = 0; k < P4.fuse.n; k++) {
    const at: P2 = [P4.fuse.at[0] + P4.fuse.step[0] * k, P4.fuse.at[1] + P4.fuse.step[1] * k];
    // it falls flat-ish, rocking a little step to step
    // it tumbles as it falls, and comes to rest nearly level in the snow
    if (!HER.on) {
      fuse.push(place(fuselage({ len: P4.fuse.len, id: `fall.fuse.${k}`, seed: k }), { at, rot: P4.fuse.tumble[k] ?? 0 }));
      continue;
    }
    // the cabin with HER in it (HER): she is worked first, the cabin's wall over her from the hip down
    const L = P4.fuse.len, hh = L * HER.tall;
    const ps = HER.poses[Math.min(k, HER.poses.length - 1)];
    const her = figure({ role: 'attendant', pose: { arm: ps.arm, farArm: ps.farArm, lean: ps.lean, head: ps.head, open: ps.open, hand: 'open', farHand: 'open' }, id: `fall.fuse.${k}.her`, height: HER.h, seed: 3 });
    const hip = her.anchors.hip;
    const inCabin = place(noLegs(her), { at: [L * HER.along - hip[0], hh / 2 - HER.sink - hip[1]] });
    fuse.push(place(merge(inCabin, fuselage({ len: L, id: `fall.fuse.${k}`, seed: k, tall: HER.tall, panes: true })), { at, rot: P4.fuse.tumble[k] ?? 0 }));
  }
  const S = P4.slope;
  const slope: P2[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = S.x0 + ((S.x1 - S.x0) * i) / 24;
    slope.push([x, 0.092 + 0.03 * Math.sin((x - S.x0) * 3.1) * Math.exp(-(x - S.x0) * 0.6) + 0.004 * Math.sin(x * 47)]);
  }
  const T = P4.tag;
  const tagPoly: P2[] = [
    [T.x + 0.022, T.y],
    [T.x + T.w, T.y],
    [T.x + T.w, T.y + T.h],
    [T.x + 0.022, T.y + T.h],
    [T.x, T.y + T.h / 2],
  ];
  const items: Stitch[] = [
    // the snow on the mountainside where it came down (January 1972), a band of pale wool under a stem line
    { kind: 'laid', id: 'fall.ground.snow', color: '#E6E0D2', couch: '#D8D2C2', angle: 0.05, poly: [...slope, [S.x1, 0.082], [S.x0, 0.082]] },
    { kind: 'stem', id: 'fall.ground.line', color: WL.sage, path: slope },
    // the verdict tag: a stitched label with an eyelet, its words in walnut
    { kind: 'stem', id: 'fall.tag.edge', color: WL.walnut, path: tagPoly, closed: true },
    { kind: 'knot', id: 'fall.tag.eyelet', color: WL.walnut, at: [[T.x + 0.02, T.y + T.h / 2]], size: 0.004 },
    { kind: 'text', id: 'fall.tag.text', text: F.verdict, box: { x: T.x + 0.035, y: T.y + 0.012, w: T.w - 0.05, h: T.h - 0.024 }, style: 'stem', color: WL.walnut, align: 'center', maxCap: 0.026, dots: false },
    // SHE LIVED in couched gold, beside the tag
    { kind: 'text', id: 'fall.lived', text: F.lived, box: { x: P4.lived.x, y: P4.lived.y, w: P4.lived.w, h: P4.lived.h }, style: 'gilt', color: WL.gold, align: 'center', maxCap: 0.054, dots: false, width: 0.0072 },
    cap('fall.cap.fall', F.captions[1], P4.fallCap.x, P4.fallCap.w),
    cap('fall.cap.lives', F.captions[2], P4.livesCap.x, P4.livesCap.w),
  ];
  return merge(
    place(cloud({ w: HER.on ? HER.clouds[0].w : 0.3, h: HER.on ? HER.clouds[0].h : 0.045, seed: 4, id: 'fall.sky.b0', couch: SKY_COUCH }), { at: HER.on ? HER.clouds[0].at : [1.98, 0.27] }),
    place(cloud({ w: HER.on ? HER.clouds[1].w : 0.26, h: HER.on ? HER.clouds[1].h : 0.04, seed: 5, id: 'fall.sky.b1', couch: SKY_COUCH }), { at: HER.on ? HER.clouds[1].at : [2.25, 0.2] }),
    ...P4.trees.map((x, i) => place(tree({ h: 0.07 + 0.012 * (i % 2), seed: 20 + i, id: `fall.tree.${i}` }), { at: [x, 0.1 + 0.004 * i] })),
    { items },
    ...fuse,
  );
}

/**
 * scene C: her walk with a stick, eight steps along the lower register ("Walked with a limp all her days"): one
 * stride's phases, and her days pass along the row (the polish pass, 2026-10-23): the cap comes off after the first
 * two (back from the crash), the hair greys from madder to silver (AGE.hair), and she stoops a little (AGE.stoop)
 */
export const AGE = { hair: [WL.madderDeep, WL.ash, '#C9C3B8'], capUntil: 2, stoop: 0.1 };
const mixHex = (a: string, b: string, k: number) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k);
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
};
export function sceneC(): StitchPlan {
  const W = P4.walk;
  const steps: StitchPlan[] = [];
  for (let k = 0; k < W.n; k++) {
    const u = k / (W.n - 1);
    const hair = u < 0.5 ? mixHex(AGE.hair[0], AGE.hair[1], u * 2) : mixHex(AGE.hair[1], AGE.hair[2], u * 2 - 1);
    const colors = { hair, hat: k < AGE.capUntil ? ('cap' as const) : ('none' as const), stoop: AGE.stoop * u };
    steps.push(place(figure({ role: 'attendant', pose: 'limp', phase: k / W.n, hold: 'stick', id: `fall.walk.${k}`, height: W.h, seed: 3, colors }), { at: [W.x0 + W.dx * k, W.y] }));
  }
  const G = P4.walkGround;
  // the ground line under her soles (they sit ~2.5 mm over the figure's origin): at W.y − 0.004 she walked ~5 mm over
  // it (sweep 7); now its top edge meets her soles and her stick's tip is planted in it
  return merge({ items: [{ kind: 'stem', id: 'fall.walkGround', color: WL.sage, path: [[G.x0, W.y + WALK_LINE], [G.x1, W.y + WALK_LINE]] }] }, ...steps);
}

/** Panel 4 as the film leaves it: everything stitched */
export function panel4(): StitchPlan {
  return merge(sceneA(), sceneB(), sceneC());
}
