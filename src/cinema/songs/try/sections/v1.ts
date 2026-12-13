import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { VERSE, VERSE_DARK, setShadowMap } from '../look.ts';
import { V1 } from '../copy.ts';
import { FtPage, deskGrade, FT_CAM, warpZ, PAPER_FROM_SIDE, type Stamp } from '../../../heroes/ft-page.ts';
import { FtGap } from '../../../heroes/ft-gap.ts';
import { v1Times, introTimes, type V1Times } from './a-time.ts';
import { region, apply, push, cuts, blend, type View } from './a-cam.ts';
import { slipDraw, clippingDraw, cyanotypeDraw, bridgeStrokes, wingStrokes, flyerStrokes, arrowStrokes, buildBook, drawBookArt } from './a-art.ts';
import { aTries, SPIN_TO } from './a-tries.ts';
import { satinCounters } from './final-set.ts';
import { countInSlip, deskBand } from './intro.ts';

/**
 * VERSE 1 · 10.7–23.3 · "Every bridge that's ever standing…" (builder A).
 * Storyboard: docs/storyboard-13.md › V1. Brief: docs/book/13-first-try.md (lines 1–4). Book: Ch. 10, the
 * opening: engineers learn by failing and fixing, which needs someone left to learn; the hilltop jumpers risked
 * only themselves and the Wrights built on their notes.
 *
 * Everything stays LEFT of the red line (before) until the last line. Three rows down the left half of the page:
 *   ROW 1 (y 0–8)    the 1940 halftone clipping of the twisting bridge, the pen's redrawn STIFFER DECK
 *   ROW 2 (y −10–−1) the cyanotype glider (one pilot, his own hill), the wing re-tried, the 1903 flyer
 *   ROW 3 (y −18–−11) the stamped loop BREAK → FIX → TRY round the LESSONS book, which fattens as TRIES spins
 *   RIGHT, row 3     the loop crosses the line: BREAK lands, and nothing else. The pen lies with no hand, the book
 *                    open and blank; slip 3: WITH THIS ONE, "NO ONE LEFT" MEANS EVERYONE.
 *
 * Shots (chosen by the FRAME's time; inside each, hard cuts on the words between held framings, see CAM*; the
 * polish pass, 2026-10-23: no whips, no crash zooms, no handheld: each framing holds with a slow push):
 *  S1  → "Every"(L2)    it opens on TRIES (the cut in from the intro's crane) and eases down into ROW 1's wide as
 *                       the clipping lands on "bridge" (OPEN); a cut to the
 *                       pen's redraw on "some"; a cut to TRIES for its click (3) on "fell"
 *  S2  → "That's"       ROW 2 wide (cyanotype on "plane", the wing re-tried from "flying"); a cut to the 1903
 *                       flyer and BUILT ON THEIR NOTES on "wings"; a cut to TRIES (4) for "floor"
 *  S3  → TRIES insert   ROW 3: the loop held wide while each stamp slams (BREAK, FIX, TRY + the LESSONS book,
 *                       which fattens as TRIES spins)
 *  S3b → "But"          TRIES close: it spins to 4,000 and lands
 *  S4  → end            across the line, the right side held with a slow push: BREAK on "breaks", then the pen
 *                       with no hand, the blank book and slip 3 (on "no")
 * Words: copy.ts V1. Word times: a-time.ts. Art: a-art.ts. Camera: a-cam.ts. Edit map: ../EDIT.md (A · V1).
 */

// ---------------------------------------------------------------- tweakables (page cm; seconds)
/** row 1: the clipping (centre, size, tilt), the redraw */
const CLIP = { x: -10.4, y: 3.9, w: 6.0, h: 8.0, rot: -0.035 };
const REDRAW = { x: -6.7, y: 3.2, w: 5.4, label: { x: -4.0, y: 1.7, size: 0.42 } };
/** row 2 */
/** the cyanotype is taped across its top edge */
const CYAN = { x: -10.5, y: -5.0, w: 5.8, h: 5.4, rot: 0.03 };
/** its curl (cm at the free edges; under the raking key its right edge throws a shadow that grows with this: at 0.1 it
 *  read as a card floating over the page) */
const CYAN_CURL = 0.06;
/** the re-tried wing in pen, and its crash on "some wings hit the floor" (sweep 9: nothing hit anything; the line read
 *  over a close of hairlines): the wing drawn tipped `tilt` rad nose-down off a hill (`hill`: its slope's two ends), its
 *  low tip on the ground at the hill's foot (`ground`: y and the flat's two ends); a red crash burst at the tip on "hit"
 *  (`burst`: rays' least and most length, cm). (x, y) = the wing's chord centre before the tilt */
const WING = {
  x: -4.2, y: -2.85, w: 4.2, tilt: -0.42,
  hill: [[-7.1, -2.55], [-3.9, -3.62]] as [number, number][],
  ground: { y: -3.62, x0: -3.9, x1: -1.3 },
  burst: { r0: 0.12, r1: 0.62, n: 8 },
  label: { x: -4.2, y: -4.3, size: 0.38 },
};
const FLYER = { x: -4.2, y: -6.6, w: 4.4, label: { x: -4.2, y: -8.25, size: 0.25 } };
/** row 3: the loop's three stamps in front of the LESSONS book (sweep 7, lens B: S3 looks low up the page, so the book
 *  stands at the back of the loop, its page block toward the lens, and BREAK, FIX and TRY land in front of it, clear of
 *  its footprint; BREAK → FIX bows toward the reader under the book's tail, `ARROW_BOW`) */
const LOOP = { break: { x: -12.2, y: -14.5 }, fix: { x: -2.8, y: -14.5 }, try: { x: -7.5, y: -17.2 }, w: 3.4, h: 1.45 };
const ARROW_BOW = { breakFix: -1.3, fixTry: 0.6, tryBreak: 0.6 };
const BOOK = { x: -7.5, y: -11.4, rot: 0.04, thick0: 0.2, thick1: 1.4, w: 4.4, h: 5.6 };
/** the book is slapped down on "learn" (not lying there from the verse's start, where it sat under S2's lyric): it
 *  falls `from` cm (above both aspects' S3 frames, so it never appears in mid-air) in `fall` s, tilted `tilt` rad,
 *  lands flat and bounces `bounce` cm for `settle` s */
const BOOK_DROP = { from: 30, fall: 0.25, tilt: 0.1, bounce: 0.15, settle: 0.14 };
/** right, row 3 */
const RBREAK = { x: 4.4, y: -12.6 };
const PEN = { x: 1.6, y: -17.3, rot: 0.16 };
const RBOOK = { x: 10.6, y: -13.2, rot: -0.08, w: 3.6, h: 4.8 };
const SLIP3 = { x: 7.0, y: -9.9, w: 12.6, h: 1.35, rot: 0.012 };
/** TRIES: 2 at the start of v1, +1 on "fell" and "floor", then the free spin through L3 to SPIN_TO (a-tries.ts) */
/** seconds before a lyric word a paper object starts falling (it lands ON the word) */
const LAND = 0.0;
/** how high the wooden stamp hovers before and after each slam (cm; low keeps it out of the low shots) */
const STAMP_HOVER = 14;
/** the loop's three stamps come down from, and go back up to, above S3's low frame (the tool shows only from just before
 *  its drop to the top of its lift: at 6 cm it appeared and vanished in mid-air in front of the book) */
const LOOP_HOVER = 22;
/**
 * Row 3's key (S3 and S4, sweep 7 lens B): a low warm spot from the front left, raking across the loop so the paper's
 * tooth, the stamps' wooden blocks and the fattening LESSONS book throw real shadows up the page, away from the lens,
 * and the book's page block (toward the lens) is lit (the room lamp, dimmed, stays behind as the rim). It aims at the
 * loop in S3 and at the right side (`aimS4`) in S4 (a cut between them). Sheet cm
 * (x right, y up the page, z off the paper); `lampDim` lowers the room lamp while it is on, so the pool reads.
 */
const ROW3_KEY = { pos: [-22, -34, 13], aim: [-7, -13.5, 0], aimS4: [6.9, -13.6, 0], color: 0xffdcb4, intensity: 3200, angle: 0.5, penumbra: 0.7, lampDim: 0.55 };
/** rows 1 and 2 (S1, S2, sweep 7 lens B): the same raking key as row 3, from the front left, aimed per framing (the
 *  wide, the pen's redraw or the flyer, the TRIES close), so the clipping's and the cyanotype's curl and TRIES throw
 *  shadows up the page and the paper's tooth reads; it stays on through the whole verse (S3b's spin too), so the light
 *  doesn't jump at the cuts; `lampDim` = the room lamp's level under it. Sheet cm, as ROW3_KEY */
const ROW_KEY = {
  s1: { pos: [-25, -9, 11], aim: [-9.6, 5.2, 0], angle: 0.34, lampDim: 0.38 },
  pen: { pos: [-23, -14, 11], aim: [-7.2, 2.4, 0], angle: 0.34, lampDim: 0.5 },
  s2: { pos: [-25, -19, 11], aim: [-7.6, -4.4, 0], angle: 0.28, lampDim: 0.38 },
  /** 9:16's S2 wide shows row 1 and TRIES above row 2: the pool reaches up the page so TRIES's digits read */
  s2P: { pos: [-25, -21, 13], aim: [-7.8, -0.8, 0], angle: 0.42, lampDim: 0.38 },
  flyer: { pos: [-22, -24, 11], aim: [-5.6, -7.0, 0], angle: 0.32, lampDim: 0.5 },
  crash: { pos: [-22, -18, 11], aim: [-4.2, -2.9, 0], angle: 0.3, lampDim: 0.5 },
  counter: { pos: [-22, -6, 12], aim: [-7.25, 9.8, 1.2], angle: 0.3, lampDim: 0.38 },
};
/** the wides' focus (the clipping, the cyanotype) and lens */
const WIDE_FOCUS = { s1: { x: -10.4, y: 3.9 }, s2: { x: -9.0, y: -4.6 }, aperture: 0.16 };
/**
 * v1's opening (sweep 7, lens B: it opened on 0.8 s of bare paper waiting for the clipping): the intro's crane cuts to
 * S1's wide turned up onto TRIES (its face lit by the same warm key from the front left), standing `push` of the way in
 * toward it, and one slow eased move tilts down and settles back into the wide, arriving `arrive` s after the clipping
 * lands on "bridge" (the clipping falls into the move). The move starts `move` s before "bridge" (on the cut); the
 * key's aim, the focus and the lens ride the same ease from TRIES to the clipping (`ROW_KEY.counter` → `ROW_KEY.s1`),
 * and the room lamp from `lampDim0` (the crane's level, so the cut doesn't jump) to the wide's. `aim`: TRIES's face
 * (page cm, z off the paper); `pushP`: 9:16's share.
 */
const OPEN = { aim: { x: -7.25, y: 9.4, z: 1.4 }, push: 0.12, pushP: 0.12, move: 1.12, arrive: 0.3, focus: { x: -7.25, y: 8.4 }, aperture: 0.08, lampDim0: 0.5 };

// ---------------------------------------------------------------- camera (page cm: cx, cy, w × h framed above the lyrics)
/** [cx, cy, w, h, options]; in 9:16, options.pw replaces w and options.pdy shifts cy */
type Cam = [number, number, number, number, (Parameters<typeof region>[6] & { pw?: number; pdy?: number })?];
/** S1: wide on row 1 + TRIES; the pen's redraw; TRIES close (its click on "fell") */
const CAM1: Record<string, Cam> = {
  wide: [-9.2, 5.4, 10.5, 13.5, { tilt: 1.0, yaw: 0.14, low: 0.34, fovL: 30, fovP: 46, z: 0.3 }],
  wideP: [-8.7, 9.9, 10.9, 12.0, { tilt: 0.95, yaw: 0.06, low: 0.3, fovP: 46, z: 0.3 }],
  pen: [-6.6, 1.9, 13.0, 6.6, { tilt: 0.5, yaw: -0.05 }],
  counter: [-7.25, 9.6, 8.6, 5.2, { tilt: 0.95, z: 1.3, low: 0.3, fovL: 30, fovP: 46 }],
};
/** S2: wide on row 2; the flyer + BUILT ON THEIR NOTES; TRIES close (its click on "floor") */
const CAM2: Record<string, Cam> = {
  wide: [-7.8, -4.0, 11.0, 9.0, { tilt: 1.0, yaw: 0.14, low: 0.34, fovL: 30, fovP: 46, z: 0.3 }],
  wideP: [-7.9, 3.0, 13.3, 13.0, { tilt: 0.95, yaw: 0.06, low: 0.3, fovP: 46, z: 0.3 }],
  flyer: [-5.6, -7.6, 11.5, 6.6, { tilt: 0.5, yaw: 0.06 }],
  /** the close on the crashed wing, the hill and the burst (sweep 9: it was the 1903 flyer's hairlines being drawn) */
  crash: [-4.2, -2.75, 8.0, 4.4, { tilt: 0.5, yaw: 0.06 }],
  counter: [-7.25, 9.6, 8.6, 5.2, { tilt: 0.95, z: 1.3, low: 0.3, fovL: 30, fovP: 46 }],
};
/** S3: the loop wide (BREAK, FIX, TRY and the LESSONS book), held while the stamps slam */
const CAM3: Record<string, Cam> = {
  wide: [-7.4, -13.8, 14.4, 9.0, { tilt: 0.95, yaw: 0.16, low: 0.35, fovL: 30, fovP: 46, z: 0.4 }],
  /** 9:16: steeper and closer, the page filling the frame's width (the loop at the foot, the book, the history and the
   *  spinning TRIES counter above) instead of a far page over a black half-frame */
  wideP: [-7.5, -10.5, 15.4, 17.0, { tilt: 0.62, yaw: 0.1, low: 0.2, fovP: 46, z: 0.4 }],
};
/** S3's slow push (share of the distance over the shot; more pushed TRY, at the loop's foot, into the lyric band) */
const CAM3_PUSH = 0.045;
/** S3's focus: the loop's middle (page cm), so the three stamps land sharp and the history up the page falls soft */
const CAM3_FOCUS = { x: -7.5, y: -15.2 };
/** S3b: TRIES spinning to SPIN_TO */
const CAM_SPIN: Cam = [-7.25, 10.4, 8.4, 8.6, { tilt: 1.12, z: 1.7, low: 0.36, fovL: 28, fovP: 42, pw: 7.2 }];
/** S3b in 16:9: the counter sits higher and left of centre, so the lyric band falls on the paper right of the
 *  clipping (ink on the light pen sketch), not on the counter's steel or the clipping's headline */
const SPIN_L = { cx: -4.6, low: 0.46 };
/** S4: the right side across the line, held with a slow push: BREAK lands, then the pen with no hand, the blank book, slip 3 */
const CAM4: Record<string, Cam> = { right: [6.9, -13.6, 13, 9.2, { tilt: 0.45, yaw: -0.06, low: 0.38, fovL: 34, fovP: 54 }] };
/** S4's push (share of the distance) */
const CAM4_PUSH = 0.12;
/** each held framing creeps in by this share of its distance (a slow push, never a zoom) */
const CAM_CREEP = 0.05;
/** a cut lands this long before the word it is for (the frame is ready as the word lands) */
/**
 * verse 1's first line on the cut (sweep 10 round 10, row 2). Since round 9 the intro-to-verse cut falls 0.12 s before
 * "Every" (handoff.ts HANDOFF.lead), and the kit's usual 0.25 s fade-in started on the cut, so the line was a ghost on
 * the verse's first frames and still fading in while "Every" was sung (10.63-10.8). With the kit's `arriveOnCut` the
 * line waits until `by` s before its first word ("Every", L1 by text) and with `wholeByFirst` it is then whole on its
 * first frame (the kit draws a line with under two frames left whole at once, no rise): the cut's second frame, a card
 * already on the page before "Every". Only while L1 is the line (to its end); the other lines are untouched.
 * `?v1oncut=0`: the old fade from the cut.
 */
const L1_ON_CUT = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('v1oncut') === '0'), by: 0.06 };
const CUT_LEAD = 0.06;
/** when the intro's count-in slip leaves the page in 16:9, relative to the cut to the pen's redraw (s; half a frame
 *  before it, so the wide's last frame still has it whole and the pen's first frame's shutter doesn't catch a sliver) */
const SLIP_GONE = -0.017;

interface St {
  T: V1Times;
  page: FtPage;
  gap: FtGap;
  book: THREE.Group;
  rbook: THREE.Group;
  stamps: Stamp[];
  key: THREE.SpotLight;
  countIn: THREE.Object3D;
}
const ST = new WeakMap<SectionCtx, St>();

type ShotId = 'S1' | 'S2' | 'S3' | 'S3b' | 'S4';
/** v1's opening move, 0 (on TRIES) → 1 (S1's wide), eased, at song time t (OPEN) */
function openU(T: V1Times, t: number) {
  return minJerk(seg(t, T.bridge - OPEN.move, T.bridge + OPEN.arrive));
}
/** the opening's key: ROW_KEY.counter → ROW_KEY.s1 with the camera's ease, the room lamp from the crane's level */
function openKey(T: V1Times, t: number) {
  const u = openU(T, t), a = ROW_KEY.counter, b = ROW_KEY.s1;
  const mix = (p: number[], q: number[]) => p.map((x, i) => x + (q[i] - x) * u);
  return { pos: mix(a.pos, b.pos), aim: mix(a.aim, b.aim), angle: a.angle + (b.angle - a.angle) * u, lampDim: OPEN.lampDim0 + (b.lampDim - OPEN.lampDim0) * u };
}
/** the raking key at frame time ft (per framing: ROW_KEY in S1, S2 and S3b, ROW3_KEY in S3 and S4) */
function keyAt(T: V1Times, ft: number, portrait = false): { pos: number[]; aim: number[]; angle?: number; lampDim?: number } {
  const sh = shotAt(T, ft).s;
  if (sh === 'S2' && portrait && ft < T.wings - CUT_LEAD) return ROW_KEY.s2P;
  if (sh === 'S1') return ft < T.some - CUT_LEAD ? openKey(T, ft) : ft < T.fell - CUT_LEAD ? ROW_KEY.pen : ROW_KEY.counter;
  if (sh === 'S2') return ft < T.wings - CUT_LEAD ? ROW_KEY.s2 : ft < T.floor - CUT_LEAD ? ROW_KEY.crash : ROW_KEY.counter;
  if (sh === 'S3') return ROW3_KEY;
  if (sh === 'S3b') return ROW_KEY.counter;
  return { pos: ROW3_KEY.pos, aim: ROW3_KEY.aimS4 };
}
/** how long (s) S2's TRIES close holds after its cut on "floor", so the click to 4 can be read; S3 then cuts in, at
 *  least `beforeLearn` s before the LESSONS book slaps down on "learn". (Sweep 10 round 3, critic 3's defect 4: S3 cut
 *  in on "That's", 8 frames after the close began, and the counter flickered past unread.) `on` false = the old cut
 *  (`&floorhold=0`) */
const FLOOR_HOLD = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('floorhold') === '0'),
  hold: 0.6,
  beforeLearn: 0.3,
};
function shotAt(T: V1Times, ft: number): { s: ShotId; a: number; b: number } {
  const s3 = FLOOR_HOLD.on ? Math.max(T.l3 - 0.06, Math.min(T.floor - CUT_LEAD + FLOOR_HOLD.hold, T.learn - FLOOR_HOLD.beforeLearn)) : T.l3 - 0.06;
  const cuts: [ShotId, number][] = [
    ['S1', T.l1 - 0.35],
    ['S2', T.l2 - 0.1],
    ['S3', s3],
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
/** a hill's slope in pen from a (its brow) down to b (its foot), easing flat at both ends */
function curveTo(a: [number, number], b: [number, number]): [number, number][] {
  return Array.from({ length: 17 }, (_, k) => {
    const u = k / 16;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * (u * u * (3 - 2 * u))] as [number, number];
  });
}

export function v1Page(page: FtPage, T: V1Times) {
  page.writeHeader(-20, -10);
  // ROW 1
  const clip = page.paper(clippingDraw(V1.bridge), { ...CLIP, t: T.bridge + LAND, px: 90, stock: 'newsprint', tape: 'top', curl: 0.12, from: PAPER_FROM_SIDE });
  const bridge = bridgeStrokes(REDRAW.w).map((s) => s.map(([x, y]) => [x + REDRAW.x, y + REDRAW.y] as [number, number]));
  page.ink(bridge, { t0: T.some - 0.05, t1: T.before + 0.25, weight: 0.045 });
  page.ink(V1.bridge.redraw, { x: REDRAW.label.x, y: REDRAW.label.y, size: REDRAW.label.size, align: 'center', t0: T.before + 0.1, t1: T.l1End + 0.15, color: 'red', weight: 0.055 });
  page.skip(1); // a cut slip's slot: the marks after it keep their layering and jitter

  // ROW 2
  const cyan = page.paper(cyanotypeDraw(V1.glider), { ...CYAN, t: T.plane + LAND, px: 80, stock: 'none', tape: 'top', curl: CYAN_CURL });
  // the wing, tipped nose-down about its middle, the hill it came off and the ground it hit (sweep 9)
  const wh = WING.w * 0.28 * 0.55; // about the middle of wingStrokes' height
  const wc = Math.cos(WING.tilt), ws = Math.sin(WING.tilt);
  const wing = wingStrokes(WING.w).map((s) => s.map(([x, y]) => [WING.x + x * wc - (y - wh) * ws, WING.y + wh + x * ws + (y - wh) * wc] as [number, number]));
  const hill = WING.hill.map(([x, y], i, a) => (i ? curveTo(a[0], [x, y]) : [])).filter((p) => p.length);
  const ground: [number, number][] = [[WING.ground.x0, WING.ground.y], [WING.ground.x1, WING.ground.y]];
  page.ink([...hill, ground], { t0: T.flying - 0.05, t1: T.flying + 0.35, weight: 0.04 });
  page.ink(wing, { t0: T.flying + 0.3, t1: T.wings - 0.05, weight: 0.045 });
  // the crash on "hit": a burst of short red rays up off the ground at the wing's low tip
  const tip = wing.flat().reduce((m, p) => (p[1] < m[1] ? p : m));
  const burst: [number, number][][] = Array.from({ length: WING.burst.n }, (_, i) => {
    const a = 0.25 + (i / (WING.burst.n - 1)) * (Math.PI - 0.5);
    const r = WING.burst.r0 + (WING.burst.r1 - WING.burst.r0) * (0.6 + 0.4 * Math.abs(Math.sin(i * 2.7)));
    return [[tip[0] + Math.cos(a) * WING.burst.r0, WING.ground.y + 0.04 + Math.sin(a) * WING.burst.r0], [tip[0] + Math.cos(a) * r, WING.ground.y + 0.04 + Math.sin(a) * r]];
  });
  page.ink(burst, { t0: T.hit, t1: T.hit + 0.14, color: 'red', weight: 0.055 });
  page.ink(V1.glider.retry, { x: WING.label.x, y: WING.label.y, size: WING.label.size, align: 'center', t0: T.wings - 0.05, t1: T.hit, color: 'red', weight: 0.05 });
  const flyer = flyerStrokes(FLYER.w).map((s) => s.map(([x, y]) => [x + FLYER.x, y + FLYER.y] as [number, number]));
  page.ink(flyer, { t0: T.wings, t1: T.floor + 0.1, weight: 0.04 });
  page.ink(V1.glider.wright, { x: FLYER.label.x, y: FLYER.label.y, size: FLYER.label.size, align: 'center', t0: T.hit, t1: T.l3 + 0.15, weight: 0.04 });
  page.skip(1); // a cut slip's slot

  // ROW 3: the loop
  const stamps: Stamp[] = [];
  stamps.push(page.stamp(V1.loop.break, { ...LOOP.break, w: LOOP.w, h: LOOP.h, t: T.break, rot: -0.05, tool: true, hover: LOOP_HOVER }));
  page.ink(arrowStrokes([LOOP.break.x + 1.9, LOOP.break.y - 0.3], [LOOP.fix.x - 1.9, LOOP.fix.y - 0.3], ARROW_BOW.breakFix), { t0: T.break + 0.2, t1: T.fix - 0.05, weight: 0.04 });
  stamps.push(page.stamp(V1.loop.fix, { ...LOOP.fix, w: LOOP.w, h: LOOP.h, t: T.fix, rot: 0.04, tool: true, seed: 11, hover: LOOP_HOVER }));
  page.ink(arrowStrokes([LOOP.fix.x, LOOP.fix.y - 0.9], [LOOP.try.x + 1.9, LOOP.try.y + 0.3], ARROW_BOW.fixTry), { t0: T.fix + 0.2, t1: T.try - 0.05, weight: 0.04 });
  stamps.push(page.stamp(V1.loop.try, { ...LOOP.try, w: LOOP.w, h: LOOP.h, t: T.try, rot: -0.03, tool: true, seed: 17, hover: LOOP_HOVER }));
  page.ink(arrowStrokes([LOOP.try.x - 1.9, LOOP.try.y + 0.3], [LOOP.break.x, LOOP.break.y - 0.9], ARROW_BOW.tryBreak), { t0: T.try + 0.2, t1: T.l3End + 0.1, weight: 0.04 });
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
  page.artLayer((c, S) => drawBookArt(c, S, BOOK.x, BOOK.y, BOOK.rot, BOOK.w, BOOK.h, V1.loop.book, 'try/v1/book-art', false), { t: T.learn });
  page.artLayer((c, S) => drawBookArt(c, S, RBOOK.x, RBOOK.y, RBOOK.rot, RBOOK.w, RBOOK.h, V1.after.book, 'try/v1/rbook-art', true));
  return { book, rbook, stamps, papers: [clip, cyan] };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = v1Times(ctx);
    const I = introTimes(ctx);
    // the room lamp dims while a raking key is on (S1's and S2's wides, S3, S4), so its pool and shadows read
    const page = await FtPage.create(ctx.cin, { dim: (t) => keyAt(T, t).lampDim ?? ROW3_KEY.lampDim });
    const gap = await FtGap.create(ctx.cin);
    gap.placeOn(page);
    // the intro's satin pair (its crane cuts in to TRIES at v1's start: plain steel here jumped to a darker, brushed
    // counter on the cut)
    satinCounters(gap, ctx.cin);
    aTries(gap, I, T);
    ctx.group.add(page.group);
    // the intro's count-in slip still lies under TRIES (it vanished on the cut from the crane), half under the clipping.
    // In 16:9 it is gone from the cut to the pen's redraw on "some" (`SLIP_GONE`, in update: that framing doesn't show
    // its spot, and in TRIES's close on "fell" its red type sat under the read-along); 9:16's pen framing shows its spot,
    // so there it stays for the verse. Not in v1Page, which the chorus photocopies reuse
    const countIn = countInSlip(page, -1e9, undefined, ctx.cin.portrait);
    const { book, rbook, stamps, papers } = v1Page(page, T);

    // ------------------------------------------------ row 3's raking key (real shadows: the books, the stamps' blocks)
    const key = new THREE.SpotLight(ROW3_KEY.color, 0, 0, ROW3_KEY.angle, ROW3_KEY.penumbra, 2);
    key.position.set(ROW3_KEY.pos[0], ROW3_KEY.pos[1], ROW3_KEY.pos[2]);
    key.target.position.set(ROW3_KEY.aim[0], ROW3_KEY.aim[1], ROW3_KEY.aim[2]);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 5;
    key.shadow.camera.far = 90;
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    page.sheet.add(key, key.target);
    page.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.receiveShadow = true;
    });
    for (const st of stamps) st.tool?.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));
    // rows 1 and 2's raking key: the clipping's and the cyanotype's curl and TRIES throw real shadows up the page
    for (const o of [...papers.map((p) => p.group), countIn.group, gap.left.group]) o.traverse((m) => ((m as THREE.Mesh).isMesh ? (m.castShadow = true) : 0));

    ST.set(ctx, { T, page, gap, book, rbook, stamps, key, countIn: countIn.group });
  },

  update(ctx, sub: SubFrame) {
    const s = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page } = s;
    const t = sub.t;
    cin.camera.near = FT_CAM.near;
    cin.camera.far = FT_CAM.far;
    cin.scene.background = new THREE.Color(0x020203);
    setShadowMap(cin, true);
    page.update(t);
    s.gap.update(t);
    // the count-in slip leaves 16:9 on the cut to the pen's redraw (setup)
    if (!cin.portrait && t >= T.some - CUT_LEAD + SLIP_GONE) s.countIn.visible = false;
    const k = keyAt(T, sub.frameT, cin.portrait);
    s.key.intensity = ROW3_KEY.intensity * page.lamp(t);
    s.key.position.set(k.pos[0], k.pos[1], k.pos[2]);
    s.key.target.position.set(k.aim[0], k.aim[1], k.aim[2]);
    s.key.angle = k.angle ?? ROW3_KEY.angle;
    // the book is slapped down on "learn", then fattens with every lesson (the spin)
    const a = t - T.learn;
    s.book.visible = a > -BOOK_DROP.fall;
    const fallU = clamp01(-a / BOOK_DROP.fall);
    const lift = a < 0 ? BOOK_DROP.from * fallU * fallU : a < BOOK_DROP.settle ? BOOK_DROP.bounce * Math.sin((Math.PI * a) / BOOK_DROP.settle) : 0;
    s.book.position.z = warpZ(BOOK.x, BOOK.y) + 0.01 + lift;
    s.book.rotation.x = Math.PI / 2 + BOOK_DROP.tilt * fallU;
    (s.book.userData.setThick as (k: number) => void)(BOOK.thick0 + (BOOK.thick1 - BOOK.thick0) * clamp01((s.gap.left.value(t) - 4) / (SPIN_TO - 4)) ** 0.5);

    const sh = shotAt(T, sub.frameT);
    const ft = sub.frameT;
    let v: View;
    const R = (cx: number, cy: number, w: number, h: number, o: Cam[4] = {}) => () => region(page, cin, cx, cy + (cin.portrait ? o.pdy ?? 0 : 0), cin.portrait && o.pw ? o.pw : w, h, { fovL: 32, fovP: 52, ...o });
    const L = CUT_LEAD;
    if (sh.s === 'S1') {
      // wide on row 1 (the clipping lands on "bridge"); a cut to the pen's redraw on
      // "some"; a cut to TRIES for its click on "fell"
      v = cuts([cin.portrait ? CAM1.wideP : CAM1.wide, CAM1.pen, CAM1.counter].map((c) => R(...c)), [sh.a, T.some - L, T.fell - L, sh.b], ft, t, CAM_CREEP);
      // the opening: on TRIES (the cut in from the intro's crane), then one eased move down to the wide (OPEN)
      if (ft < T.some - L) {
        const a = OPEN.aim, tries = page.point(a.x, a.y, a.z);
        const open: View = { pos: v.pos.clone().lerp(tries, cin.portrait ? OPEN.pushP : OPEN.push), target: tries, fov: v.fov };
        v = blend(open, v, t, T.bridge - OPEN.move, T.bridge + OPEN.arrive);
      }
    } else if (sh.s === 'S2') {
      // wide on row 2 (the cyanotype lands on "plane"); a cut in on the crashed wing on "wings" (its burst on "hit");
      // a cut to TRIES for its click on "floor"
      v = cuts([cin.portrait ? CAM2.wideP : CAM2.wide, CAM2.crash, CAM2.counter].map((c) => R(...c)), [sh.a, T.wings - L, T.floor - L, sh.b], ft, t, CAM_CREEP);
    } else if (sh.s === 'S3') {
      // the loop held wide while BREAK, FIX and TRY slam on their words
      v = push(R(...(cin.portrait ? CAM3.wideP : CAM3.wide))(), t, sh.a, sh.b, CAM3_PUSH);
    } else if (sh.s === 'S3b') {
      // TRIES lands on 4,000 (framed above the lyric band), pushing in
      const [cx, cy, w, h, o] = CAM_SPIN;
      v = push(cin.portrait ? R(cx, cy, w, h, o)() : R(SPIN_L.cx, cy, w, h, { ...o, low: SPIN_L.low })(), t, sh.a, sh.b, 0.14);
    } else {
      // across the line, the right side held with a slow push: BREAK lands on "breaks"; then the pen with no hand
      v = push(R(...CAM4.right)(), t, sh.a, sh.b, CAM4_PUSH);
    }
    // S1's and S2's wides focus on the clipping / the cyanotype (the near paper under the lyric and the rows up the page soft)
    const wf = sh.s === 'S1' && ft < T.some - L ? WIDE_FOCUS.s1 : sh.s === 'S2' && ft < T.wings - L ? WIDE_FOCUS.s2 : null;
    const fp = sh.s === 'S3' ? CAM3_FOCUS : wf;
    let focus = fp ? v.pos.distanceTo(page.point(fp.x, fp.y, 0)) : undefined;
    let aperture = sh.s === 'S3b' ? 0.05 : sh.s === 'S3' || wf ? (sh.s === 'S3' ? 0.16 : WIDE_FOCUS.aperture) : 0.11;
    if (wf === WIDE_FOCUS.s1) {
      // the opening: the focus and the lens ride the move's ease from TRIES to the clipping
      const u = openU(T, t), f = OPEN.focus;
      focus = v.pos.distanceTo(page.point(f.x + (wf.x - f.x) * u, f.y + (wf.y - f.y) * u, 0));
      aperture = OPEN.aperture + (WIDE_FOCUS.aperture - OPEN.aperture) * u;
    }
    // 9:16: the intro crane's lit desk band carried across the cut, easing off as the move tilts down off the desk
    deskBand(page, cin.portrait && sh.s === 'S1' && ft < T.some - L ? 1 - openU(T, t) : 0);
    apply(cin, v, { aperture, focus });
    deskGrade(cin.grade, 1);
  },

  // row 3 lies at the foot of the page, so in S4 the lyric band falls on the dark desk (light type, framed with
  // low 0.38 so the page's edge stays above it), and in S3 (the low view) on the paper's foot in 16:9, the desk in 9:16; in S3b's TRIES close it lies on the paper below the counter
  // in both aspects (in 9:16 it went high over the dark desk and its slip sat on TRIES's top; low, it stays put through
  // S3 → S3b → S4, where L3's tail and L4 cross the cuts)
  lyrics: (ctx, t) => {
    const s = ST.get(ctx);
    const sh = s ? shotAt(s.T, t).s : 'S1';
    const P = ctx.cin.portrait;
    // S3 looks low up the page: in 16:9 the band lies on the paper's foot (ink), in 9:16 on the desk below it (light)
    const dark = (sh === 'S3' && P) || sh === 'S4';
    const look = { ...(dark ? VERSE_DARK : VERSE), place: 'low' as const, scale: P ? 1.3 : 1.15 };
    if (!L1_ON_CUT.on) return look;
    const V = v1Times(ctx);
    return t < V.l1End ? { ...look, wholeByFirst: true, arriveOnCut: [V.l1 - L1_ON_CUT.by] } : look;
  },
};
export default section;
