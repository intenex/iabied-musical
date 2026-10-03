import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VOICES } from '../look.ts';
import { V1 } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, warpZ, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { v1Times, introTimes, type V1Times } from './a-time.ts';
import { region, blend, handheld, apply, punch, push, whips, type View } from './a-cam.ts';
import { slipDraw, clippingDraw, cyanotypeDraw, bridgeStrokes, wingStrokes, flyerStrokes, arrowStrokes, buildBook, drawBookArt } from './a-art.ts';
import { aTries, SPIN_TO } from './a-tries.ts';

/**
 * VERSE 1 · 10.7–23.3 · "Every bridge that's ever standing…" (builder A).
 * Storyboard: docs/storyboard-13.md › V1. Brief: docs/book/13-first-try.md (lines 1–4). Book: Ch. 10, the
 * opening: engineers learn by failing and fixing, which needs someone left to learn; the hilltop jumpers risked
 * only themselves and the Wrights built on their notes.
 *
 * Everything stays LEFT of the red line (before) until the last line. Three rows down the left half of the page:
 *   ROW 1 (y 0–8)    the 1940 halftone clipping of the twisting bridge, the pen's redrawn STIFFER DECK, slip 1
 *   ROW 2 (y −10–−1) the cyanotype glider (one pilot, his own hill), the wing re-tried, the 1903 flyer, slip 2
 *   ROW 3 (y −18–−11) the stamped loop BREAK → FIX → TRY round the LESSONS book, which fattens as TRIES spins
 *   RIGHT, row 3     the loop crosses the line: BREAK lands, and nothing else. The pen lies with no hand, the book
 *                    open and blank; slip 3: WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE.
 *
 * Shots (chosen by the FRAME's time; inside each, cut on the beat with whips and crash zooms, see CAM*):
 *  S1  → "Every"(L2)    ROW 1 wide with TRIES (clipping lands on "bridge", slip 1 on "standing"); a crash zoom
 *                       onto the pen's redraw on "some"; a whip up to TRIES for its click (3) on "fell"; back
 *                       to the row for STIFFER DECK
 *  S2  → "That's"       ROW 2 wide (cyanotype on "plane", the wing re-tried from "flying"); a crash zoom onto
 *                       the 1903 flyer, BUILT ON THEIR NOTES and slip 2 on "wings"; a whip to TRIES (4) on "floor"
 *  S3  → TRIES insert   ROW 3: the loop wide, then a whip onto each stamp as it slams (BREAK, FIX, TRY + the
 *                       LESSONS book, which fattens as TRIES spins)
 *  S3b → "But"          TRIES close: it spins to 4,000 and lands
 *  S4  → end            from the loop, across the line to the right: BREAK on "breaks", then on "no" a punch in
 *                       to the pen with no hand, the blank book and slip 3
 * Words: copy.ts V1. Word times: a-time.ts. Art: a-art.ts. Camera: a-cam.ts. Edit map: ../EDIT.md (A · V1).
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** row 1: the clipping (centre, size, tilt), the redraw, the slip */
const CLIP = { x: -10.4, y: 3.9, w: 6.0, h: 8.0, rot: -0.035 };
const REDRAW = { x: -6.7, y: 3.2, w: 5.4, label: { x: -4.0, y: 1.7, size: 0.42 } };
const SLIP1 = { x: -6.9, y: -1.0, w: 12.6, h: 1.35, rot: 0.01 };
/** row 2 */
/** the cyanotype is taped across its top edge (corner tape would reach up over slip 1) */
const CYAN = { x: -10.5, y: -5.0, w: 5.8, h: 5.4, rot: 0.03 };
const WING = { x: -4.2, y: -3.2, w: 4.2, label: { x: -4.2, y: -4.3, size: 0.38 } };
const FLYER = { x: -4.2, y: -6.6, w: 4.4, label: { x: -4.2, y: -8.25, size: 0.25 } };
const SLIP2 = { x: -6.9, y: -9.9, w: 12.6, h: 1.35, rot: -0.008 };
/** row 3: the loop's three stamps, the book */
const LOOP = { break: { x: -11.6, y: -12.6 }, fix: { x: -6.2, y: -12.6 }, try: { x: -8.9, y: -16.4 }, w: 3.4, h: 1.45 };
const BOOK = { x: -2.6, y: -15.6, rot: 0.12, thick0: 0.2, thick1: 1.4, w: 4.2, h: 5.4 };
/** right, row 3 */
const RBREAK = { x: 4.4, y: -12.6 };
const PEN = { x: 1.6, y: -17.3, rot: 0.16 };
const RBOOK = { x: 10.6, y: -13.2, rot: -0.08, w: 3.6, h: 4.8 };
const SLIP3 = { x: 7.0, y: -9.9, w: 12.6, h: 1.35, rot: 0.012 };
/** TRIES: 2 at the start of v1, +1 on "fell" and "floor", then the free spin through L3 to SPIN_TO (a-tries.ts) */
/** seconds before a lyric word a paper object starts falling (it lands ON the word) */
const LAND = 0.0;
/** how high the wooden stamp hovers before and after each slam (cm; low keeps it out of the low shots) */
const STAMP_HOVER = 6;

// ---------------------------------------------------------------- camera (page cm: cx, cy, w × h framed above the lyrics)
/** [cx, cy, w, h, options]; in 9:16, options.pw replaces w and options.pdy shifts cy */
type Cam = [number, number, number, number, (Parameters<typeof region>[6] & { pw?: number; pdy?: number })?];
/** S1: wide on row 1 + TRIES; the pen's redraw with the slip; TRIES close (its click on "fell") */
const CAM1: Record<string, Cam> = {
  wide: [-7.0, 4.6, 14, 12.5, { tilt: 0.6, yaw: 0.08 }],
  pen: [-6.6, 1.9, 13.0, 6.6, { tilt: 0.5, yaw: -0.05 }],
  counter: [-7.25, 9.6, 8.6, 5.2, { tilt: 0.95, z: 1.3, low: 0.3, fovL: 30, fovP: 46 }],
};
/** S2: wide on row 2; the flyer + BUILT ON THEIR NOTES + slip 2; TRIES close (its click on "floor") */
const CAM2: Record<string, Cam> = {
  wide: [-7.0, -5.0, 13.5, 10.5, { tilt: 0.42, yaw: -0.1 }],
  flyer: [-5.6, -7.6, 11.5, 6.6, { tilt: 0.5, yaw: 0.06 }],
  counter: [-7.25, 9.6, 8.6, 5.2, { tilt: 0.95, z: 1.3, low: 0.3, fovL: 30, fovP: 46 }],
};
/** S3: the loop wide, then onto BREAK, FIX, TRY (+ the LESSONS book) */
const CAM3: Record<string, Cam> = {
  wide: [-7.3, -14.4, 13.4, 8.4, { tilt: 0.3, yaw: 0.04, low: 0.32, fovL: 34, fovP: 54 }],
  break: [-9.4, -13.2, 8.6, 5.0, { tilt: 0.34, yaw: 0.06, low: 0.32, fovL: 34, fovP: 54 }],
  fix: [-7.2, -14.4, 8.6, 5.4, { tilt: 0.34, yaw: -0.05, low: 0.32, fovL: 34, fovP: 54 }],
  try: [-5.4, -15.6, 10.4, 6.4, { tilt: 0.38, yaw: 0.03, low: 0.32, fovL: 34, fovP: 54 }],
};
/** S3b: TRIES spinning to SPIN_TO */
const CAM_SPIN: Cam = [-7.25, 10.4, 8.4, 8.6, { tilt: 1.12, z: 1.7, low: 0.36, fovL: 28, fovP: 42, pw: 7.2 }];
/** S4: the punch in on "no": the pen with no hand, the blank book, slip 3 */
const CAM4: Record<string, Cam> = { after: [7.0, -13.2, 11.6, 8.2, { tilt: 0.5, yaw: -0.08, low: 0.32, fovL: 34, fovP: 54 }] };
/** a whip's length (s); how long the TRIES close holds after "fell"; the kick's crash zoom (share of distance) */
const CAM_WHIP = 0.14;
const CAM_COUNTER_HOLD = 0.5;
const KICK_PUNCH = 0.045;

interface St {
  T: V1Times;
  page: FtPage;
  gap: FtGap;
  book: THREE.Group;
  rbook: THREE.Group;
  stamps: Stamp[];
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S3b' | 'S4';
function shotAt(T: V1Times, ft: number): { s: ShotId; a: number; b: number } {
  const cuts: [ShotId, number][] = [
    ['S1', T.l1 - 0.35],
    ['S2', T.l2 - 0.1],
    ['S3', T.l3 - 0.06],
    ['S3b', T.try + 0.3],
    ['S4', T.l4 + 0.38],
  ];
  let i = 0;
  while (i + 1 < cuts.length && ft >= cuts[i + 1][1]) i++;
  return { s: cuts[i][0], a: Math.min(cuts[i][1], ft), b: cuts[i + 1]?.[1] ?? T.l4End + 0.3 };
}

/**
 * Everything V1 puts on the page (ink, clippings, slips, stamps, the two books), keyed to V1's words.
 * Exported so the page can be rebuilt elsewhere (a-pages.ts › aPageArt, the chorus photocopy).
 */
export function v1Page(page: FtPage, T: V1Times) {
  page.writeHeader(-20, -10);
  // ROW 1
  page.paper(clippingDraw(V1.bridge), { ...CLIP, t: T.bridge + LAND, px: 90, stock: 'newsprint', tape: 'top', curl: 0.12 });
  const bridge = bridgeStrokes(REDRAW.w).map((s) => s.map(([x, y]) => [x + REDRAW.x, y + REDRAW.y] as [number, number]));
  page.ink(bridge, { t0: T.some - 0.05, t1: T.before + 0.25, weight: 0.045 });
  page.ink(V1.bridge.redraw, { x: REDRAW.label.x, y: REDRAW.label.y, size: REDRAW.label.size, align: 'center', t0: T.before + 0.1, t1: T.l1End + 0.15, color: 'red', weight: 0.055 });
  page.paper(slipDraw(V1.bridge.slip, 'try/v1/slip1'), { ...SLIP1, t: T.standing, tape: 'none', curl: 0.03, drop: 0.3 });

  // ROW 2
  page.paper(cyanotypeDraw(V1.glider), { ...CYAN, t: T.plane + LAND, px: 80, stock: 'none', tape: 'top', curl: 0.1 });
  const wing = wingStrokes(WING.w).map((s) => s.map(([x, y]) => [x + WING.x, y + WING.y] as [number, number]));
  page.ink(wing, { t0: T.flying - 0.05, t1: T.wings - 0.05, weight: 0.045 });
  page.ink(V1.glider.retry, { x: WING.label.x, y: WING.label.y, size: WING.label.size, align: 'center', t0: T.wings - 0.05, t1: T.hit, color: 'red', weight: 0.05 });
  const flyer = flyerStrokes(FLYER.w).map((s) => s.map(([x, y]) => [x + FLYER.x, y + FLYER.y] as [number, number]));
  page.ink(flyer, { t0: T.wings, t1: T.floor + 0.1, weight: 0.04 });
  page.ink(V1.glider.wright, { x: FLYER.label.x, y: FLYER.label.y, size: FLYER.label.size, align: 'center', t0: T.hit, t1: T.l3 + 0.15, weight: 0.04 });
  page.paper(slipDraw(V1.glider.slip, 'try/v1/slip2'), { ...SLIP2, t: T.flying + 0.1, tape: 'none', curl: 0.03, drop: 0.3 });

  // ROW 3: the loop
  const stamps: Stamp[] = [];
  stamps.push(page.stamp(V1.loop.break, { ...LOOP.break, w: LOOP.w, h: LOOP.h, t: T.break, rot: -0.05, tool: true, hover: STAMP_HOVER }));
  page.ink(arrowStrokes([LOOP.break.x + 1.9, LOOP.break.y + 0.5], [LOOP.fix.x - 1.9, LOOP.fix.y + 0.5], 0.7), { t0: T.break + 0.2, t1: T.fix - 0.05, weight: 0.04 });
  stamps.push(page.stamp(V1.loop.fix, { ...LOOP.fix, w: LOOP.w, h: LOOP.h, t: T.fix, rot: 0.04, tool: true, seed: 11, hover: STAMP_HOVER }));
  page.ink(arrowStrokes([LOOP.fix.x, LOOP.fix.y - 0.9], [LOOP.try.x + 1.9, LOOP.try.y + 0.3], 0.7), { t0: T.fix + 0.2, t1: T.try - 0.05, weight: 0.04 });
  stamps.push(page.stamp(V1.loop.try, { ...LOOP.try, w: LOOP.w, h: LOOP.h, t: T.try, rot: -0.03, tool: true, seed: 17, hover: STAMP_HOVER }));
  page.ink(arrowStrokes([LOOP.try.x - 1.9, LOOP.try.y + 0.3], [LOOP.break.x, LOOP.break.y - 0.9], 0.7), { t0: T.try + 0.2, t1: T.l3End + 0.1, weight: 0.04 });
  const book = buildBook(V1.loop.book, 'try/v1/book', { w: BOOK.w, h: BOOK.h });
  page.sheet.add(book);
  book.position.set(BOOK.x, BOOK.y, warpZ(BOOK.x, BOOK.y) + 0.01);
  book.rotation.set(Math.PI / 2, BOOK.rot, 0);

  // RIGHT, row 3: it breaks, and nobody writes it down
  stamps.push(page.stamp(V1.loop.break, { ...RBREAK, w: LOOP.w, h: LOOP.h, t: T.breaks, rot: 0.06, tool: true, seed: 23, hover: STAMP_HOVER }));
  page.penRest(PEN.x, PEN.y, PEN.rot, -1e9);
  const rbook = buildBook(V1.after.book, 'try/v1/rbook', { open: true, w: RBOOK.w, h: RBOOK.h });
  page.sheet.add(rbook);
  rbook.position.set(RBOOK.x, RBOOK.y, warpZ(RBOOK.x, RBOOK.y) + 0.01);
  rbook.rotation.set(Math.PI / 2, RBOOK.rot, 0);
  page.paper(slipDraw(V1.after.slip, 'try/v1/slip3', { red: true }), { ...SLIP3, t: T.no, tape: 'none', curl: 0.03, drop: 0.3 });

  // the books are 3D; the page's art (page.art) draws them flat
  page.artLayer((c, S) => drawBookArt(c, S, BOOK.x, BOOK.y, BOOK.rot, BOOK.w, BOOK.h, V1.loop.book, 'try/v1/book-art', false));
  page.artLayer((c, S) => drawBookArt(c, S, RBOOK.x, RBOOK.y, RBOOK.rot, RBOOK.w, RBOOK.h, V1.after.book, 'try/v1/rbook-art', true));
  return { book, rbook, stamps };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = v1Times(ctx);
    const I = introTimes(ctx);
    const page = await FtPage.create(ctx.cin, {});
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    aTries(gap, I, T);
    ctx.group.add(page.group);
    const { book, rbook, stamps } = v1Page(page, T);

    ST.set(ctx, { T, page, gap, book, rbook, stamps });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    page.update(t);
    s.gap.update(t);
    // the book fattens with every lesson (the spin)
    (s.book.userData.setThick as (k: number) => void)(BOOK.thick0 + (BOOK.thick1 - BOOK.thick0) * clamp01((s.gap.left.value(t) - 4) / (SPIN_TO - 4)) ** 0.5);

    const sh = shotAt(T, sub.frameT);
    const kick = ctx.clock.audio.kickP(t) ?? 0;
    const impact = s.stamps.reduce((m, st) => Math.max(m, st.impact(t)), 0);
    let v: View;
    const R = (cx: number, cy: number, w: number, h: number, o: Cam[4] = {}) => () => region(page, cin, cx, cy + (cin.portrait ? o.pdy ?? 0 : 0), cin.portrait && o.pw ? o.pw : w, h, { fovL: 32, fovP: 52, ...o });
    if (sh.s === 'S1') {
      // wide on row 1 (the clipping lands on "bridge", the slip on "standing"); crash zoom onto the pen's redraw
      // on "some"; a whip up to TRIES for its click on "fell"; back to the row for STIFFER DECK
      v = whips([CAM1.wide, CAM1.pen, CAM1.counter, CAM1.pen].map((c) => R(...c)), [sh.a, T.some - 0.05, T.fell - 0.12, T.fell + CAM_COUNTER_HOLD], t, CAM_WHIP);
    } else if (sh.s === 'S2') {
      // wide on row 2 (the cyanotype lands on "plane"); crash zoom to the 1903 flyer and its slip on "wings";
      // a whip up to TRIES for its click on "floor"
      v = whips([CAM2.wide, CAM2.flyer, CAM2.counter].map((c) => R(...c)), [sh.a, T.wings - 0.05, T.hit], t, CAM_WHIP);
    } else if (sh.s === 'S3') {
      // round the loop: a whip onto each stamp as it slams on its word
      v = whips([CAM3.wide, CAM3.break, CAM3.fix, CAM3.try].map((c) => R(...c)), [sh.a, T.break - 0.1, T.fix - 0.1, T.try - 0.1], t, CAM_WHIP);
    } else if (sh.s === 'S3b') {
      // TRIES lands on 4,000 (framed above the lyric band), pushing in
      v = push(R(...CAM_SPIN)(), t, sh.a, sh.b, 0.14);
    } else {
      // across the line: from the loop to the right side; BREAK lands; on "no" a punch in to the pen with no hand
      const a = region(page, cin, -6.0, -14.2, 13, 8.4, { tilt: 0.4, fovL: 34, fovP: 54, low: 0.32 });
      const b = region(page, cin, 6.9, -13.6, 13, 9.2, { tilt: 0.45, yaw: -0.06, fovL: 34, fovP: 54, low: 0.32 });
      v = blend(a, b, t, sh.a + 0.15, T.breaks - 0.1);
      v = blend(v, R(...CAM4.after)(), t, T.no - 0.06, T.no + CAM_WHIP);
      // a slow push on the empty side while it sinks in
      v = push(v, t, T.no + CAM_WHIP, sh.b, 0.1);
    }
    // the kicks crash-zoom the lens; the stamps hit harder
    v = punch(v, Math.max(kick, impact * 1.6), KICK_PUNCH);
    v = handheld(v, t, 0.06 + 0.15 * impact, kick * 0.6, 3);
    apply(cin, v, { aperture: sh.s === 'S3b' ? 0.05 : 0.11 });
    deskGrade(cin.grade, 1);
  },

  lyrics: (ctx) => ({ ...VOICES, place: 'low', scale: ctx.cin.portrait ? 1.3 : 1.15 }),
};
export default section;
