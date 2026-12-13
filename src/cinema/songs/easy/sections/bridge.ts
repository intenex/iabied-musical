import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { BOOK, Ghost, ShadowPass, popupUniforms, type PopupU } from '../../../heroes/popup.ts';
import { Dust } from '../../../dust.ts';
import { HUD } from '../../../hud.ts';
import { clamp01, easeInOutCubic, hit, lerp, noise1, seg, smooth } from '../../../kit/anim.ts';
import { blankArt, coverArt, ground1Art, ground2Art, ground3Art, ground4Art, pageText, sky1Art, sky2Art, sky3Art } from './bridge-art.ts';
import { Barley } from './bridge-barley.ts';
import { Book } from './bridge-book.ts';
import { Forest } from './bridge-forest.ts';
import { callout, counter, frameMarks, heightLine, hudScrim, ruler } from './bridge-hud.ts';
import { Lattice } from './bridge-lattice.ts';
import { PaperMind, MIND } from './bridge-mind.ts';
import { Shore, SHORE_SKY } from './bridge-shore.ts';
import { TURNS, bridgeTimes, type BT } from './bridge-time.ts';
import { BRIDGE } from '../copy.ts';
import { ease5, glide } from './glide.ts';

/**
 * BRIDGE · "Once upon a time": the pop-up book of deep time.
 *
 * A giant storybook lies open under one warm lamp in the dark. Its page
 * numbers are YEARS AGO, and every page comes faster than the last:
 *   2,500,000,000  the air turns to poison (oxygen: the new life's waste gas)
 *     470,000,000  the stone turns to forest
 *          10,000  we plant the barley, and a village becomes a city
 *             NOW  a blank page: a point of light builds itself into a mind,
 *                  taller than the city, unfinished; the book closes on it.
 * Pop-ups are layered paper that rise as a page opens and fold flat as it
 * turns. See docs/storyboard-01.md (BRIDGE) and the book's Introduction.
 *
 * Words on screen (the pages, the cover, the HUD, the callouts): copy.ts
 * (BRIDGE). Word times: bridge-time.ts. Edit map: ../EDIT.md.
 */

// ---------------------------------------------------------------- tuning: the music-driven beats (absolute seconds)
// The sung words drive each page (bridge-time.ts). The page turns (TURNS in
// bridge-time.ts) fall in the music between the lines, so they and the beats
// around them are set in seconds. To retime a turn, move TURNS and these together.
/** the section opens: the closed book from above */
const OPEN = 138.28;
/**
 * 16:9: the closed-book shots aim this much nearer the lens (book units along z) and open the lens this much wider
 * (degrees), so the cover's lower edge rides at ~0.75 of the frame while ch2's held "...should know" is up and the dark
 * table under it holds that line and "Once upon a time..." (the cover's look in lyrics()); they used to sit on the
 * cover's border rules (mv7-01, 2026-11-04). It holds until the swing (COVER_SWING) starts (the held line has gone by
 * ~138.8) and eases off on the swing's own curve, so the two are one move
 */
const COVER_LIFT_L = { lookZ: 0.34, fov: 7 };
/**
 * the swing back from the closed book to the shore as the cover flies open on "time" (s1b -> s1c): one slow eased move
 * (`ease5`) from `lead` (s) before "time" to the cut into the macro on "air"; the push in on the title before it
 * (s1a -> s1b, from OPEN to 0.12 s before "time") ends on the same ease, so it hands over without a corner. It was an
 * easeInOutCubic from 0.12 s before "time" with the lift easing off on its own (16:9 37 px/frame, kink 6.9; 9:16 39,
 * kink 9.6; mv7-01, 2026-11-04)
 */
const COVER_SWING = { lead: 0.55 };
/**
 * turns 1 and 2: each is one slow eased move (`glide`, from `craneFrom` to the next page's next beat) from the wide
 * (wide1 / s4c) up over the turning leaf (through the overhead turnA / turnB: the leaf lifts, the next page's land
 * rises under it) and down onto the next page, landing at its next beat (s4b across the bare rock at the cut on
 * "forest" / a6 over the furrows at barley - 0.3), never stopping on a pose (`path`). `knotsL` / `knotsP` (16:9 /
 * 9:16) are the shares of the move at which it passes each pose, in proportion to how far the picture moves on each
 * leg (campath; the drop to the page pushes in, so it gets the biggest share); `ramp` is the share of the time spent
 * easing in and out. `fastFrom`-`fastTo` is the short-shutter, high-sample window (and the wide lyric placement ends
 * at `fastFrom`). Each was a crane to the overhead, a hold, a 0.8 s drop to the page, then the creep (16:9 89-99
 * px/frame, 9:16 a whip to 183); now 16:9 14 / 14, 9:16 23 / 24, no kink (mv7-01, 2026-11-04)
 */
const TURN1 = { craneFrom: 144.2, knotsL: [0, 0.18, 1], knotsP: [0, 0.3, 1], ramp: 0.15, fastFrom: 144.5, fastTo: 146.2 };
const TURN2 = { craneFrom: 152.05, knotsL: [0, 0.2, 1], knotsP: [0, 0.35, 1], ramp: 0.15, fastFrom: 152.4, fastTo: 153.75 };
/**
 * turn 3 is one slow eased crane (`ease5`, from `craneFrom` to `craneTo`) from page 3's pull back (s6c, reached at
 * `wideUntil`) straight up and over the turning leaf onto the blank page (s8a), landing as "Once upon a time" begins,
 * just before the push down to the point of light (from once4 + 0.3; keep `craneTo` before it). It peaks at 14 px/frame
 * (16:9) / 25 (9:16) with no kink; it was a 0.5 s whip (160.4-160.9 via a closer overhead, then a second ease from
 * 161.1: 67 / 106 px/frame, kinks 24 / 43; mv7-01, 2026-11-04)
 */
const TURN3 = { wideUntil: 160.12, craneFrom: 160.12, craneTo: 162.35, fastFrom: 160.45, fastTo: 161.3 };
/** 9:16: page 3's cameras (s6a over the furrows, s6b into the barley, s6c the pull back) sit and aim this far along x
 *  (book units, - = left): from 0 the tall frame cut the page's 10,000 / years ago at its left edge ("0,000 / ears
 *  ago", 154.2-159.5; sweep 2026-10-31) */
const P3_SHIFT_P = -0.18;
/** 16:9: page 3's pull back (s6c, "And the world was never the same", 157.7-160.4) aims this much lower (book units), so
 *  the grown city's base rides above the read-along, which sits on the barley in front of it (it sat on the city's
 *  base houses at 160.0; mv7-01, 2026-11-04) */
const P3_PULL_DROP_L = 0.3;
/** each page's callouts: shown until `until`, fading out from `out` */
const P1_CALLOUTS = { o2Until: 144.6, o2Out: 144.3, oldLifeUntil: 144.5, oldLifeOut: 144.2 };
/** 9:16: the strength of the dark scrim behind the page counter and the ruler (bridge-hud `hudScrim`; 0 = none) */
/** the sub-line under a callout on the printed pages: dark ink (dim bone read ~1.4:1 on the skies, sand and barley) */
const CALLOUT_SUB = '#141A28';
/** the read-along under the closed cover (quiet: 0.72 of full size): when it starts to grow after "time" (`from`), when it's full size (`grow`), when it turns to dark ink (`ink`, the page reaching it), and the place it grows to (`page`, the kit's 'low') */
const COVER_LYRIC = { from: -0.05, grow: 0.25, ink: 0.04, page: 0.855 };
/**
 * 9:16, pages 1 and 2: how long after "And" the pull back carries the page's front edge above the read-along, when the
 * words go from dark ink (on the page) to white (on the dark desk). It switched ~0.6 s too early: white words with a dark
 * smudge on the pale page, the unsung ones almost gone (142.5-143.1, 150.7-151.2). `back1` / `back2`: how long after the
 * turn's fastFrom the rising page reaches the words again (dark ink on the black desk under a pale oval before that).
 */
const P_OFF_PAGE = { p1: 1.3, p2: 1.45, back1: 0.22, back2: 0.18 };
const HUD_SCRIM_P = 0.62;
const P2_CALLOUTS = { plantsUntil: 152.4, plantsOut: 152.1 };
const P3_CALLOUTS = { farmsUntil: 160.5, farmsOut: 160.2 };
/** the blank page (page 4) is up: the lyric moves to the top of frame */
const BLANK_PAGE_AT = 161.3;
/**
 * pages 1-3 (from the cover's open to the blank page): the read-along is printed on a cream laid-paper slip with
 * printer's rules (the kit's 'print' ground), laid on the page like a caption strip. Bare on the page it lay on the
 * striped pop-up hills (138.3-142.2), on the grey engraved stone (146.3-150.1) and, in 16:9, on the page's own printed
 * verse and year (141.8-144.5, 149.8-152.4, 157.7-160.4): words over words (critic3 #1, #2, #7). The slip comes in
 * at the hard cut on "air" (the cover's open keeps the bare ink, so nothing pops mid-shot). 'paper' = before;
 * `&bslip=0` on the studio URL shows it
 */
const PAGE_LYRIC_THEME: 'print' | 'paper' =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('bslip') === '0' ? 'paper' : 'print';
/**
 * the slip is under the first line from the frame the line turns to page ink, as the cover flies open (it came in at
 * the cut on "air": for a second the bare line lay on the page's printed year, both aspects, 139.4-140.3; critic8
 * defect 1). And the page's own print in its front margin (the verse that inks in as it is sung, the year and its
 * rules) is gone wherever the slip lies on that margin: the slip cut the year in half and the verse's first words
 * poked out at its left (16:9, 141.8-144.5, 149.8-152.4; critic8 defect 2). `top`: the margin begins this far from
 * the page's front edge (book units; the verse's top), fading in over `band`; `l`: the print's strength on pages 1-3
 * in 16:9 (0 = bare paper, 1 = as printed); `pOpen`: on page 1 in 9:16 until the cut on "air" (after it 9:16's slip
 * sits on the desk or above the print, so the print stays). The page's stamp is not print: it stays.
 * `&bmargin=0` on the studio URL = before (the slip from the cut, the print everywhere)
 */
const SLIP_FROM_OPEN = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('bmargin') === '0');
const MARGIN_PRINT = { top: 0.71, band: 0.03, l: [0, 0, 0], pOpen: 0 };
/**
 * 9:16, pages 1 and 2: the margin's print also goes while the pull back sweeps the slip across it (the slip cut the
 * printed year in half under the printed verse at 142.5 and a cut "47" showed at its corner at 149.5; critic9 defect 1,
 * the 16:9 fix never made in 9:16). Keyed to the words: the print fades out over `fade` s ending `outBy` s after
 * "poison" (page 1) and on "forest" (page 2), and comes back over `fade` s once the words leave the page
 * (P_OFF_PAGE.p1 / p2 after "And"), so it reads whole before and after (143.5, 146.5-148.5, 151.5-156.5).
 * `&bmarginp=0` on the studio URL = before (the print stays on in 9:16 after "air")
 */
const MARGIN_PRINT_P = { on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('bmarginp') === '0'), fade: 0.3, outBy: 0.15 };
/** 9:16: page 3's read-along (from the end of turn 2 to the blank page) sits this high (0..1 of the frame), on the
 *  barley above the page's blurred print; at 'low' (0.83) its lower half touched the print in the pull back (159.3-160.0;
 *  mv7-01, 2026-11-04) */
const P3_LYRIC_P = 0.79;
/** page 4: where the ghost of the city stands (behind the mind's back strip) and the mind's inner light (page s) */
const MIND_GHOST_S = 0.55;
const MIND_GLOW_S = 0.73;
/** the grade (bloom rises as the mind grows; a flash kicks on each page's stamp) */
const GRADE = { exposure: 1.0, bloom: 0.14, bloomRadius: 0.7, halation: 0.1, vignette: 0.6, aberration: 0.35, grain: 0.055, saturation: 1.0, contrast: 1.18, lift: [0.002, 0.002, 0.004] as [number, number, number] };

interface CamPose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  focus?: number;
  ap: number;
  roll?: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: CamPose, b: CamPose, u: number): CamPose => ({
  pos: a.pos.clone().lerp(b.pos, u),
  look: a.look.clone().lerp(b.look, u),
  fov: lerp(a.fov, b.fov, u),
  focus: a.focus !== undefined && b.focus !== undefined ? lerp(a.focus, b.focus, u) : undefined,
  ap: lerp(a.ap, b.ap, u),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, u),
});

/**
 * one continuous move through several poses at s (0..1): pose j is passed at s = knots[j] (0 for the first, 1 for the
 * last). A cubic Hermite curve through their positions, aims, lenses and focus (a pose with no focus focuses on its
 * aim), with monotone slopes (a value that rises then falls crests at the pose, never overshoots it; the speed is
 * continuous through every pose: the move passes them, never stops on one). Set the knots in proportion to how far the
 * picture moves on each leg and put a flat-topped ease on s (`glide`), so the picture moves at an even, slow pace and
 * the move starts and lands at rest (turns 1 and 2; mv7-01, 2026-11-04)
 */
const path = (poses: CamPose[], knots: number[], s: number): CamPose => {
  const x = clamp01(s);
  const n = poses.length;
  let i = 0;
  while (i < n - 2 && x > knots[i + 1]) i++;
  const h = knots[i + 1] - knots[i];
  const v = (x - knots[i]) / h;
  const h00 = 2 * v * v * v - 3 * v * v + 1, h10 = v * v * v - 2 * v * v + v, h01 = -2 * v * v * v + 3 * v * v, h11 = v * v * v - v * v;
  const curve = (val: (c: CamPose) => number) => {
    const y = poses.map(val);
    const sl = (j: number) => (y[j + 1] - y[j]) / (knots[j + 1] - knots[j]);
    const tan = (j: number) => {
      if (j === 0) return sl(0);
      if (j === n - 1) return sl(n - 2);
      const a = sl(j - 1), b = sl(j);
      if (a * b <= 0) return 0;
      const m = (y[j + 1] - y[j - 1]) / (knots[j + 1] - knots[j - 1]);
      return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b)));
    };
    return h00 * y[i] + h10 * h * tan(i) + h01 * y[i + 1] + h11 * h * tan(i + 1);
  };
  return {
    pos: V(curve((c) => c.pos.x), curve((c) => c.pos.y), curve((c) => c.pos.z)),
    look: V(curve((c) => c.look.x), curve((c) => c.look.y), curve((c) => c.look.z)),
    fov: curve((c) => c.fov),
    focus: curve((c) => c.focus ?? c.pos.distanceTo(c.look)),
    ap: curve((c) => c.ap),
    roll: curve((c) => c.roll ?? 0),
  };
};

class Bridge {
  U: PopupU = popupUniforms();
  shadow!: ShadowPass;
  book!: Book;
  shore!: Shore;
  forest!: Forest;
  barley!: Barley;
  lattice!: Lattice;
  ghost!: Ghost;
  /** page 4's mind: pleated paper strips that unfold from behind the chip (bridge-mind.ts) */
  mind!: PaperMind;
  dust!: Dust;
  T!: BT;
  /** per-frame state for the HUD (from the frame's centre sub-frame) */
  lat = { h: 0, glow: 0, top: new THREE.Vector3(), base: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };

  setup(ctx: SectionCtx) {
    const t0 = performance.now();
    this.build(ctx);
    console.info(`[bridge] setup ${(performance.now() - t0).toFixed(0)} ms`);
  }

  build(ctx: SectionCtx) {
    const { cin, clock } = ctx;
    this.T = bridgeTimes(clock, ctx.id);
    const T = this.T;
    this.shadow = new ShadowPass(this.U, 2048, 40);
    this.book = new Book(this.U, this.T);
    ctx.group.add(this.book.group);
    const L = this.book.leaves;
    // prints
    const cov = coverArt();
    L[0].u.uEmboss.value = cov.ink;
    const s1 = sky1Art();
    L[0].u.uInkB.value = s1.ink;
    L[0].u.uPhB.value = s1.phase;
    L[0].u.uWashB.value = s1.wash;
    L[0].u.uAnimFace.value = 1;
    L[0].au.uAnimA.value.copy(SHORE_SKY.rust);
    L[0].au.uAnimB.value.copy(SHORE_SKY.blue);
    L[0].au.uAnimSoft.value = 0.35;
    L[0].au.uAnimNoise.value = 0.9;
    const g1 = ground1Art();
    L[1].u.uInkF.value = g1.ink;
    L[1].u.uPhF.value = g1.phase;
    L[1].u.uWashF.value = g1.wash;
    const s2 = sky2Art();
    L[1].u.uInkB.value = s2.ink;
    L[1].u.uPhB.value = s2.phase;
    L[1].u.uWashB.value = s2.wash;
    const g2 = ground2Art();
    L[2].u.uInkF.value = g2.ink;
    L[2].u.uPhF.value = g2.phase;
    L[2].u.uWashF.value = g2.wash;
    L[2].u.uAnimFace.value = 0;
    const s3 = sky3Art();
    L[2].u.uInkB.value = s3.ink;
    L[2].u.uPhB.value = s3.phase;
    L[2].u.uWashB.value = s3.wash;
    const g3 = ground3Art();
    L[3].u.uInkF.value = g3.ink;
    L[3].u.uPhF.value = g3.phase;
    L[3].u.uWashF.value = g3.wash;
    const bl = blankArt();
    L[3].u.uInkB.value = bl.ink;
    L[3].u.uPhB.value = bl.phase;
    L[3].u.uWashB.value = bl.wash;
    const g4 = ground4Art();
    L[4].u.uInkF.value = g4.ink;
    L[4].u.uPhF.value = g4.phase;
    L[4].u.uWashF.value = g4.wash;
    L[5].u.uInkF.value = bl.ink;
    L[5].u.uPhF.value = bl.phase;
    L[5].u.uWashF.value = bl.wash;
    // the sung words ink into each near page as they are sung
    const PT = BRIDGE.pageText;
    const SN = BRIDGE.stamp.nums;
    this.pageWords(1, PT[0], [T.l1, T.n1], { num: SN[0], t: T.same1 });
    this.pageWords(2, PT[1], [T.l2, T.n2], { num: SN[1], t: T.same2 });
    this.pageWords(3, PT[2], [T.l3, T.n3], { num: SN[2], t: T.same3 });
    this.pageWords(4, PT[3], [[...T.l4, ...T.sp.slice(0, 6)], T.sp.slice(6)]);
    this.shore = new Shore(this.U, cin.lensUniforms, T);
    this.shore.bubbles.mat.uniforms.uLampPos = this.U.uLampPos;
    ctx.group.add(this.shore.group);
    this.forest = new Forest(this.U, T);
    this.forest.mossify(L[2].au);
    ctx.group.add(this.forest.group);
    this.barley = new Barley(this.U, T);
    ctx.group.add(this.barley.group);
    this.lattice = new Lattice(this.U, cin.lensUniforms, T);
    ctx.group.add(this.lattice.group);
    // the lattice keeps the chip, the clock and the height curve; the mind itself is paper now
    this.lattice.edges.visible = this.lattice.nodes.visible = this.lattice.dendFrame.visible = false;
    this.mind = new PaperMind(this.U);
    ctx.group.add(this.mind.group);
    // the city from the page before shows through the blank page as a pencil trace
    const city = this.barley.city[0];
    this.ghost = new Ghost(city.tex.ink, city.w, city.h);
    ctx.group.add(this.ghost.mesh);
    this.dust = new Dust(cin.lensUniforms, 1400, new THREE.Vector3(7, 4, 6), new THREE.Color(1.0, 0.86, 0.66));
    this.dust.points.position.set(0, 1.6, 1.0);
    this.dust.mat.uniforms.uRise.value = 0.02;
    this.dust.mat.uniforms.uScale.value = 0.6;
    ctx.group.add(this.dust.points);
  }

  /** a near page's storybook text: a drop cap; each word inks in as it is sung */
  pageWords(k: number, lines: string[], timed: { text: string; t0: number; t1: number }[][], stamp?: { num: string; t: number }) {
    const leaf = this.book.leaves[k];
    const w = 3.3;
    const h = 0.42;
    const { tex, words } = pageText(lines, w, h, { size: 0.105, dropCap: true, stamp: stamp ? { num: stamp.num, x: 0.88, y: 0.5, r: 0.2 } : undefined });
    if (stamp) leaf.u.uStampT.value = stamp.t;
    const rect = new THREE.Vector4((BOOK.W - w) / 2, BOOK.D - 0.29 - h, (BOOK.W - w) / 2 + w, BOOK.D - 0.29);
    const list = words.map((wd) => {
      const tw = timed[wd.line]?.[wd.word];
      return { r: wd.r, t0: tw ? tw.t0 : 1e9, t1: tw ? tw.t1 : 1e9 };
    });
    leaf.setText(tex, rect, list);
  }

  // ---------------------------------------------------------------- camera
  /** the camera at sub-frame time t; the hard cuts (on "air", "poison" and "forest") are picked from the output
   *  frame's time ft, so a cut frame never double-exposes two set-ups (the other branches meet continuously) */
  cam(t: number, P: boolean, ft: number): CamPose {
    const T = this.T;
    // S1 · the closed book from above; the cover swings away; crane down into the shore
    const s1a: CamPose = { pos: P ? V(0.1, 6.4, 3.4) : V(0.15, 3.75, 2.95), look: V(0, 0.1, P ? 1.3 : 1.62), fov: 44, ap: 0.02 };
    const s2a: CamPose = { pos: P ? V(0.0, 0.32, 1.98) : V(0.18, 0.3, 1.95), look: V(-0.18, 0.5, 1.0), fov: P ? 42 : 30, ap: 0.012, focus: 0.98 };
    const s2b: CamPose = { pos: P ? V(-0.1, 0.34, 1.86) : V(0.06, 0.32, 1.84), look: V(-0.18, 0.56, 1.0), fov: P ? 42 : 30, ap: 0.012, focus: 0.86 };
    const s2c: CamPose = { pos: P ? V(0.0, 1.3, 4.4) : V(0.05, 1.08, 3.55), look: V(-0.25, 0.42, 1.2), fov: P ? 46 : 38, ap: 0.02, focus: 2.5 };
    const wide1: CamPose = { pos: P ? V(0.4, 2.9, 6.9) : V(0.95, 2.7, 5.5), look: V(0.15, 0.62, 0.95), fov: P ? 46 : 36, ap: 0.025 };
    // the poison shot: a medium on the whole shore (sky, domes, the old mats in front), drifting
    const s2d: CamPose = { pos: P ? V(0.05, 1.45, 4.2) : V(0.15, 1.28, 3.65), look: V(-0.25, 0.3, 1.25), fov: P ? 48 : 40, ap: 0.02, focus: 2.4 };
    // the title is read as it is sung; on "time" the cover flies open: rise back to watch the shore pop up
    const s1b: CamPose = { pos: P ? V(0.1, 5.6, 3.2) : V(0.12, 3.25, 2.85), look: V(0, 0.1, P ? 1.3 : 1.6), fov: P ? 44 : 42, ap: 0.02 };
    const s1c: CamPose = { pos: P ? V(0.3, 2.4, 6.4) : V(0.55, 1.75, 4.9), look: V(-0.05, P ? 0.75 : 0.62, 0.6), fov: P ? 46 : 38, ap: 0.022 };
    // the push in on the title (s1a -> s1b) hands over to the swing back (-> s1c), which starts COVER_SWING.lead before
    // "time" as one slow eased move and runs to the hard cut into the macro on "air" (60 ms ahead of the word)
    const swing = ease5(seg(t, T.time1 - COVER_SWING.lead, T.air - 0.06));
    // (16:9: the cover's lift over the closed book, easing off on the swing's curve: COVER_LIFT_L)
    const lift = (c: CamPose): CamPose => {
      const k = P ? 0 : 1 - swing;
      return k ? { ...c, look: c.look.clone().setZ(c.look.z + COVER_LIFT_L.lookZ * k), fov: c.fov + COVER_LIFT_L.fov * k } : c;
    };
    const title = mix(s1a, s1b, ease5(seg(t, OPEN, T.time1 - 0.12)));
    if (ft < T.air - 0.06) return lift(mix(title, s1c, swing));
    // hard cut on "poison" (80 ms ahead of the word)
    if (ft < T.poison - 0.08) return mix(s2a, s2b, smooth(seg(t, T.air - 0.06, T.poison - 0.08)));
    if (t < T.and1 + 0.3) return mix(s2c, s2d, smooth(seg(t, T.poison - 0.08, T.and1 + 0.3)));
    if (t < TURN1.craneFrom) return mix(s2d, wide1, easeInOutCubic(seg(t, T.and1 + 0.3, T.same1 + 0.1)));
    // S3 · turn 1: one slow crane up and over the leaf as it lifts (the shore folds flat on it, the rock rises
    // beneath) and down across the bare rock (TURN1)
    // (the overhead sits ~0.8 of its old distance from its aim (P 5.35 -> 4.0, L 4.68 -> 3.8), so the drop to the page
    // pushes in less: TURN1)
    const turnA: CamPose = { pos: P ? V(0.39, 3.77, 3.18) : V(0.58, 3.48, 3.2), look: V(0.05, 0.4, 1.05), fov: P ? 48 : 40, ap: 0.025 };
    // S4 · page 2: across the bare rock; on "forest" a medium on the whole land as the green wave crosses it; rise over the forest
    const s4b: CamPose = { pos: P ? V(0.2, 0.55, 2.8) : V(0.35, 0.5, 2.65), look: V(-0.75, 0.42, 0.85), fov: P ? 44 : 34, ap: 0.018, focus: 2.0 };
    const s4m: CamPose = { pos: P ? V(0.8, 1.05, 4.6) : V(1.5, 0.95, 4.1), look: V(-0.1, 0.42, 0.95), fov: P ? 46 : 36, ap: 0.02, focus: 3.4 };
    const s4m2: CamPose = { pos: P ? V(0.6, 1.1, 4.4) : V(1.15, 1.0, 3.85), look: V(-0.05, 0.45, 0.95), fov: P ? 46 : 36, ap: 0.02, focus: 3.1 };
    const s4c: CamPose = { pos: P ? V(0.6, 2.4, 6.6) : V(-1.2, 2.0, 5.2), look: V(0.15, 0.6, 0.85), fov: P ? 46 : 36, ap: 0.025 };
    // hard cut to the medium 80 ms ahead of "forest", just before the wave sets off
    const cutF = T.forest - 0.08;
    if (ft < cutF) return path([wide1, turnA, s4b], P ? TURN1.knotsP : TURN1.knotsL, glide(seg(t, TURN1.craneFrom, cutF), TURN1.ramp));
    if (t < T.and2 + 0.4) return mix(s4m, s4m2, smooth(seg(t, cutF, T.and2 + 0.4)));
    if (t < TURN2.craneFrom) return mix(s4m2, s4c, easeInOutCubic(seg(t, T.and2 + 0.4, T.same2 + 0.1)));
    // S5 · turn 2: from above again, the other side, in one slow crane down onto the furrows (TURN2)
    // (nearer its aim, like turnA: P 5.34 -> 4.0, L 4.68 -> 3.8)
    const turnB: CamPose = { pos: P ? V(-0.46, 3.85, 3.04) : V(-0.74, 3.56, 3.04), look: V(-0.05, 0.4, 1.05), fov: P ? 48 : 40, ap: 0.025 };
    // looking down over the furrows: the rows pop up as they are sown, front to back
    const p3 = P ? P3_SHIFT_P : 0;
    const s6a: CamPose = { pos: P ? V(0.55 + p3, 1.15, 3.55) : V(0.95, 0.95, 3.25), look: V(p3, 0.12, 1.3), fov: P ? 44 : 34, ap: 0.012, focus: P ? 1.95 : 1.75 };
    // S6 · page 3: low in the barley as it is planted; the village pops; the city grows; crane up
    // on "barley": down into the field, focus racks from the ears to the village popping up behind
    const s6b: CamPose = { pos: P ? V(0.4 + p3, 0.42, 3.05) : V(0.6, 0.38, 2.9), look: V(p3, 0.2, 1.0), fov: P ? 42 : 32, ap: 0.012, focus: P ? 2.1 : 1.95 };
    const s6c: CamPose = { pos: P ? V(0.4 + p3, 1.0, 4.9) : V(0.8, 0.95, 4.4), look: V(p3, P ? 0.95 : 0.95 - P3_PULL_DROP_L, 0.5), fov: P ? 48 : 38, ap: 0.02, focus: 4.0 };
    // the furrows' slow creep while the rows are sown (a6), the end of turn 2's move
    const a6 = { ...s6a, pos: s6a.pos.clone().add(V(-0.12, -0.06, -0.1)) };
    if (t < T.barley - 0.3) return path([s4c, turnB, a6], P ? TURN2.knotsP : TURN2.knotsL, glide(seg(t, TURN2.craneFrom, T.barley - 0.3), TURN2.ramp));
    if (t < T.and3) {
      const m = mix(a6, s6b, easeInOutCubic(seg(t, T.barley - 0.3, T.barley + 0.5)));
      // rack: the ears in front (1.3) on "barley", then the village (2.0)
      m.focus = lerp(P ? 1.45 : 1.35, P ? 2.1 : 1.95, smooth(seg(t, T.barley - 0.1, T.barley + 0.35)));
      m.ap = 0.009;
      return m;
    }
    // (the pull back on ease5: easeInOutCubic peaked at 3x its mean speed with a corner, 9:16 55 px/frame)
    if (t < TURN3.wideUntil) return mix(s6b, s6c, ease5(seg(t, T.and3, T.same3 + 0.25)));
    // S7 · turn 3: one slow crane straight up and over the turning leaf (the city folds flat) onto the blank page
    const s8a: CamPose = { pos: P ? V(0.0, 5.4, 3.9) : V(0.0, 4.4, 3.9), look: V(0, 0.15, 1.2), fov: P ? 46 : 38, ap: 0.02 };
    const s8b: CamPose = { pos: P ? V(0.1, 0.5, 2.8) : V(0.15, 0.4, 2.7), look: V(0, P ? 0.2 : 0.12, 1.2), fov: P ? 42 : 34, ap: 0.012, focus: 1.53 };
    if (t < T.once4 + 0.3) return mix(s6c, s8a, ease5(seg(t, TURN3.craneFrom, TURN3.craneTo)));
    // S8 · "Once upon a time": the blank page; on "time" a point of light; push down to it
    if (t < T.humanity - 0.45) return mix(s8a, s8b, easeInOutCubic(seg(t, T.once4 + 0.3, T.humanity - 0.45)));
    // S9 · grazing the page at its edge (the brink); rise over it on "brink"; then the whole mind, outgrowing the city
    const s9a: CamPose = { pos: P ? V(0.06, 0.08, 3.15) : V(0.1, 0.08, 3.0), look: V(0, P ? 0.28 : 0.2, 1.18), fov: P ? 50 : 40, ap: 0.012, focus: 1.85 };
    const s9b: CamPose = { pos: P ? V(0.08, 0.5, 3.6) : V(0.12, 0.42, 3.4), look: V(0, P ? 0.6 : 0.42, 1.18), fov: P ? 52 : 44, ap: 0.014, focus: 2.25 };
    const s9c: CamPose = { pos: P ? V(0.25, 0.85, 5.6) : V(0.3, 0.8, 5.35), look: V(0, P ? 1.0 : 0.8, 1.18), fov: P ? 52 : 44, ap: 0.016, focus: 4.2 };
    if (t < T.humanity) return mix(s8b, s9a, easeInOutCubic(seg(t, T.humanity - 0.45, T.humanity)));
    if (t < T.brink + 0.5) return mix(s9a, s9b, easeInOutCubic(seg(t, T.brink - 0.2, T.brink + 0.5)));
    if (t < T.itself + 0.6) return mix(s9b, s9c, easeInOutCubic(seg(t, T.brink + 0.5, T.itself + 0.2)));
    // S10 · the book begins to close on it
    const s10: CamPose = { pos: P ? V(0.4, 1.3, 6.4) : V(0.5, 1.2, 5.9), look: V(0, P ? 0.95 : 0.75, 0.9), fov: P ? 52 : 44, ap: 0.016, focus: 5.0 };
    return mix(s9c, s10, easeInOutCubic(seg(t, T.itself + 0.6, T.itself + 3.3)));
  }

  /** which page the HUD is on (0..3) and how far into the turn to the next */
  hudState(t: number) {
    const turns = TURNS;
    let page = 0;
    let turn = 0;
    for (let i = 0; i < 3; i++) {
      if (t >= turns[i][1]) page = i + 1;
      else if (t >= turns[i][0]) {
        page = i;
        turn = seg(t, turns[i][0], turns[i][1]);
        break;
      }
    }
    return { page, turn };
  }

  update(ctx: SectionCtx, sub: SubFrame) {
    const { cin } = ctx;
    const t = sub.t;
    const T = this.T;
    const U = this.U;
    U.uTime.value = t;
    this.book.pose(t);
    const L = this.book.leaves;
    // the margin's print goes where the read-along's slip lies on it (MARGIN_PRINT); a hard switch at the cut on "air" in 9:16
    for (let k = 1; k <= 3; k++) {
      let on = !SLIP_FROM_OPEN ? 1 : cin.portrait ? (k === 1 && sub.frameT < T.air - 0.06 ? MARGIN_PRINT.pOpen : 1) : MARGIN_PRINT.l[k - 1];
      if (SLIP_FROM_OPEN && cin.portrait && MARGIN_PRINT_P.on && k <= 2 && on > 0) {
        const F = MARGIN_PRINT_P.fade;
        const outAt = k === 1 ? T.poison + MARGIN_PRINT_P.outBy : T.forest;
        const backAt = k === 1 ? T.and1 + P_OFF_PAGE.p1 : T.and2 + P_OFF_PAGE.p2;
        on *= 1 - smooth(seg(t, outAt - F, outAt)) * (1 - smooth(seg(t, backAt, backAt + F)));
      }
      L[k].u.uMargin.value.set(BOOK.D - MARGIN_PRINT.top, MARGIN_PRINT.band, on);
    }
    // page 1: the oxygen front on the sky page, from the sea upward, starting on "poison"
    const so = L[0].pose.frame(SHORE_SKY.origin[0], SHORE_SKY.origin[1]);
    L[0].au.uAnimO.value.copy(so.P);
    L[0].au.uAnimR.value = lerp(-0.6, 4.2, Math.pow(seg(t, T.poison - 0.05, T.never1 + 0.3), 0.85));
    // camera (look-dev override: &bcam=x,y,z,lx,ly,lz,fov); first, so a turning leaf's pop-ups can keep inside its outline
    const c = this.cam(t, cin.portrait, sub.frameT);
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('bcam') : null;
    if (dbg) {
      const v = dbg.split(',').map(Number);
      c.pos.set(v[0], v[1], v[2]);
      c.look.set(v[3], v[4], v[5]);
      c.fov = v[6] ?? 30;
      c.ap = 0;
      c.focus = undefined;
    }
    const open = this.book.open;
    // each spread's pop-ups fold flat before the facing page (the leaf before) meets them, and rise as it lifts off (bridge-fold.ts)
    this.shore.update(t, open[1], L[1].pose, { flat: 0, face: L[0].pose, cam: c.pos });
    this.forest.update(t, open[2], L[2], { flat: 0, face: L[1].pose, cam: c.pos });
    this.barley.update(t, open[3], L[3], { flat: 0, face: L[2].pose, cam: c.pos });
    const lit = this.lattice.update(t, open[4], L[4].pose);
    const pm = this.mind.update(open[4], L[4].pose, this.lattice.heightAt(t), this.lattice.clockAt(t) / 12.6, clamp01((t - T.itself) / 0.15), smooth(seg(t, T.humanity - 0.1, T.humanity + 0.35)));
    const lat = { ...lit, h: pm.h, top: pm.top, base: pm.base, up: pm.up, glow: lit.glow };
    // the ghost of the city stands just behind the mind, at the same footing
    this.ghost.onPage(L[4].pose, 0, MIND_GHOST_S, (Math.PI / 2) * smooth(clamp01((open[4] - 0.05) / 0.9)));
    this.ghost.u.uAmt.value = 0.6 * smooth(seg(t, T.mind - 0.7, T.mind - 0.1)) * (1 - 0.4 * smooth(seg(t, T.itself + 0.4, T.itself + 1.5)));
    this.ghost.mesh.visible = open[4] > 0.01;
    if (sub.k === Math.floor(sub.n / 2)) this.lat = { h: lat.h, glow: lat.glow, top: lat.top.clone(), base: lat.base.clone(), up: lat.up.clone() };
    // light: one warm lamp, upper left front; the Cherenkov rim from behind; the mind's own light on page 4
    U.uLampPos.value.set(-3.1, 4.6, 4.4);
    U.uLampDir.value.copy(V(0.15, 0.75, 0.15).sub(U.uLampPos.value).normalize());
    // after "time" the room darkens around the point of light; by "brink" the mind is the only light
    const dim4 = 1 - 0.6 * smooth(seg(t, T.time4, T.time4 + 1.4)) - 0.35 * smooth(seg(t, T.humanity, T.brink));
    U.uLampCol.value.set(1.0, 0.85, 0.66).multiplyScalar(2.4 * dim4 * (1 - 0.85 * smooth(seg(t, T.itself + 1.0, T.itself + 3.0))));
    U.uLampCone.value.set(Math.cos(0.24), Math.cos(0.5));
    U.uFill.value.set(0.04, 0.032, 0.026).multiplyScalar(dim4);
    U.uBackDir.value.set(0.55, 0.55, -1).normalize();
    U.uBackCol.value.set(0.24, 0.48, 1.0).multiplyScalar(0.45);
    if (open[4] > 0.01) {
      // inside the mind: between its middle and back strips, half way up
      U.uGlowPos.value.copy(lat.top).lerp(lat.base, 0.55);
      U.uGlowPos.value.addScaledVector(L[4].pose.frame(0, 1).T, MIND_GLOW_S - MIND.strips[0].s);
      U.uGlowCol.value.set(0.24, 0.48, 1.0).multiplyScalar(lat.glow * 0.8);
      U.uGlowRange.value = 0.45 + lat.h * 0.45;
    } else U.uGlowCol.value.set(0, 0, 0);
    this.dust.update(t);
    // a macro rig: tiny drift; a kick on each lock / stamp
    const kick = hit(t, T.same1, 0.1) + hit(t, T.same2, 0.1) + hit(t, T.same3, 0.1);
    const sh = new THREE.Vector3(noise1(t * 0.8, 1), noise1(t * 0.7, 2), noise1(t * 0.6, 3)).multiplyScalar(0.005 + 0.02 * kick);
    const pos = c.pos.clone().add(sh);
    cin.shot(pos, c.look, { fov: c.fov, focus: c.focus ?? pos.distanceTo(c.look), aperture: c.ap, roll: c.roll ?? 0 });
    // shadows from the lamp: every caster, every sub-frame
    this.shadow.render(cin.renderer, cin.scene, V(0.0, 0.6, 0.4));
    cin.scene.background = new THREE.Color(0x030405);
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.bloom = GRADE.bloom + 0.12 * smooth(seg(t, T.humanity, T.smarter));
    G.bloomRadius = GRADE.bloomRadius;
    G.halation = GRADE.halation;
    G.vignette = GRADE.vignette;
    G.aberration = GRADE.aberration;
    G.grain = GRADE.grain;
    G.saturation = GRADE.saturation;
    G.contrast = GRADE.contrast;
    G.lift = GRADE.lift;
    G.flash = 0.06 * kick;
    G.flashColor = [1, 0.96, 0.9];
    // the end: dark before the breakdown's void
    G.fade = smooth(seg(t, T.itself + 3.0, T.itself + 3.55));
  }

  hud(ctx: SectionCtx, t: number) {
    const { cin } = ctx;
    const T = this.T;
    const c = cin.hud;
    const st = this.hudState(t);
    const alpha = clamp01((t - T.time1 - 0.4) / 0.4) * (1 - clamp01((t - T.itself - 1.0) / 0.6));
    frameMarks(c, cin.W, cin.H, 0.5 * alpha);
    // 9:16: the instruments sit over the pale pages (in 16:9 over the dark beyond the book), where the PAGE line, the
    // ruler and NEXT PAGE IN all but vanished (153-166): a soft dark scrim behind the block (HUD_SCRIM_P)
    if (cin.portrait) hudScrim(cin, alpha * HUD_SCRIM_P);
    // a soft shadow under the instruments so they read over bright paper
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.75)';
    c.shadowBlur = 10;
    counter(cin, t, { ...st, alpha });
    ruler(cin, t, { ...st, alpha });
    c.restore();
    const L = this.book.leaves;
    const P = cin.portrait;
    // callout label scale: readable on a phone
    const ck = P ? 1.5 : 1.25;
    // page 1: the new gas, and the old life it poisons
    if (t > T.air - 0.05 && t < P1_CALLOUTS.o2Until) {
      // the ring locks onto one stream rising from the living cap of the central dome
      const p = this.shore.streamPoint(-0.18, 1.0, L[1].pose, 0.15);
      const sp = cin.project(p);
      const k = clamp01((t - T.air + 0.05) / 0.12) * (1 - clamp01((t - P1_CALLOUTS.o2Out) / 0.25));
      const r = THREE.MathUtils.clamp(34 / Math.max(0.3, cin.camera.position.distanceTo(p)), 14, 48);
      if (sp.visible)
        callout(c, sp.x, sp.y, r, sp.x + (P ? 110 : 200), sp.y - (P ? 170 : 130), BRIDGE.oxygen.label, t > T.same1 - 0.2 ? BRIDGE.oxygen.subLate : BRIDGE.oxygen.sub, k, HUD.blue, ck, CALLOUT_SUB);
    }
    if (t > T.poison + 0.2 && t < P1_CALLOUTS.oldLifeUntil) {
      const m = this.shore.mats[2];
      const f = L[1].pose.frame(m.xc, m.s - 0.1);
      const sp = cin.project(f.P);
      const k = clamp01((t - T.poison - 0.2) / 0.12) * (1 - clamp01((t - P1_CALLOUTS.oldLifeOut) / 0.25));
      if (sp.visible && sp.x > 40 && sp.x < cin.W - 40) callout(c, sp.x, sp.y, 20, sp.x + (P ? 60 : 90), sp.y - (P ? 170 : 150), BRIDGE.oldLife.label, BRIDGE.oldLife.sub, k, HUD.bone, ck, CALLOUT_SUB);
    }
    // page 2: the green wave
    if (t > T.forest - 0.1 && t < P2_CALLOUTS.plantsUntil) {
      const x = lerp(this.forest.x0, this.forest.x1, seg(t, this.forest.tA, this.forest.tB));
      const f = L[2].pose.frame(THREE.MathUtils.clamp(x - 0.2, -1.9, 1.9), 1.5);
      const sp = cin.project(f.P.clone().add(V(0, 0.2, 0)));
      const k = clamp01((t - T.forest + 0.1) / 0.15) * (1 - clamp01((t - P2_CALLOUTS.plantsOut) / 0.25));
      if (sp.visible) callout(c, sp.x, sp.y, 18, sp.x - (P ? 60 : 160), sp.y - 120, BRIDGE.plants.label, BRIDGE.plants.sub, k, HUD.bone, ck, CALLOUT_SUB);
    }
    // page 3: barley, village, city
    if (t > T.barley && t < P3_CALLOUTS.farmsUntil) {
      const f = L[3].pose.frame(0.35, 1.0);
      const sp = cin.project(f.P.clone().add(V(0, 0.12, 0)));
      const k = clamp01((t - T.barley) / 0.15) * (1 - clamp01((t - P3_CALLOUTS.farmsOut) / 0.25));
      const F = BRIDGE.farms;
      const lab = t > T.same3 ? F.cities : t > T.world3 ? F.towns : F.villages;
      if (sp.visible) callout(c, sp.x, sp.y, 18, sp.x + (P ? 40 : 170), sp.y - 130, lab, t > T.same3 ? F.subCities : F.sub, k, HUD.bone, ck, CALLOUT_SUB);
    }
    // page 4: the height of the city (the page before) and the mind outgrowing it
    if (t > T.mind - 0.3 && t < T.itself + 1.4) {
      const base = this.lat.base;
      const up = this.lat.up;
      const hc = this.barley.cityH;
      const a = base.clone().addScaledVector(up, hc).add(V(-0.9, 0, 0));
      const b = base.clone().addScaledVector(up, hc).add(V(0.9, 0, 0));
      const k = clamp01((t - T.mind + 0.3) / 0.3) * (1 - clamp01((t - T.itself - 1.1) / 0.3));
      const passed = this.lat.h > hc;
      heightLine(cin, a, b, passed ? BRIDGE.city.passed : BRIDGE.city.label, BRIDGE.city.sub, k, passed ? HUD.dim : HUD.bone, ck);
    }
    if (t > T.humanity + 0.3 && t < T.itself + 1.4) {
      const sp = cin.project(this.lat.top);
      const k = clamp01((t - T.humanity - 0.3) / 0.2) * (1 - clamp01((t - T.itself - 1.1) / 0.3));
      const done = t > T.itself;
      const ly = Math.max(P ? 300 : 110, sp.y - 60);
      if (sp.visible) callout(c, sp.x, sp.y, 18, sp.x + (P ? (done ? -70 : 90) : 190), ly, done ? BRIDGE.mind.done : BRIDGE.mind.label, done ? BRIDGE.mind.doneSub : BRIDGE.mind.rising((this.lat.h * 10).toFixed(1)), k, HUD.blue, ck);
    }
  }

  lyrics(ctx: SectionCtx, t: number): LyricLook {
    const T = this.T;
    const P = ctx.cin.portrait;
    // the cover's own title carries "Once upon a time": the lyric goes quiet under it
    // ... and as the book flies open it grows to the page's size and place, in dark ink once it's over the page (it popped
    // from small white type to large dark type in one frame, on the page; mv8-01, 2026-11-06)
    if (t < T.time1 + COVER_LYRIC.grow) {
      const g = smooth(seg(t, T.time1 + COVER_LYRIC.from, T.time1 + COVER_LYRIC.grow));
      return { theme: t < T.time1 + COVER_LYRIC.ink ? 'night' : SLIP_FROM_OPEN ? PAGE_LYRIC_THEME : 'paper', place: lerp(P ? 0.86 : 0.9, COVER_LYRIC.page, g), mode: 'quiet', scale: lerp(1, 1 / 0.72, g) };
    }
    if (t >= T.humanity - 0.5) return { theme: 'night', font: 'serif', place: P ? 0.84 : 0.86, scale: 1.18, width: P ? 0.9 : 0.8 };
    if (t >= BLANK_PAGE_AT) return { theme: 'paper', place: P ? 0.24 : 'high' };
    // wide shots in portrait: the lyric sits below the book, on the dark desk
    const T2 = this.T;
    const wide = (t > T2.and1 + 0.6 && t < TURN1.fastFrom) || (t > T2.and2 + 0.9 && t < TURN2.fastFrom);
    const offPage = (t > T2.and1 + P_OFF_PAGE.p1 && t < TURN1.fastFrom + P_OFF_PAGE.back1) || (t > T2.and2 + P_OFF_PAGE.p2 && t < TURN2.fastFrom + P_OFF_PAGE.back2);
    // (the slip is its own ground: it stays on through the 9:16 pull backs, where bare words went white on the desk)
    const slip = PAGE_LYRIC_THEME === 'print' && (SLIP_FROM_OPEN || t >= T.air - 0.06);
    if (P && offPage && !slip) return { theme: 'night', place: 'low' };
    if (!slip) {
      if (!P && wide) return { theme: 'paper', place: 'low', x: 0.4 };
      return { theme: 'paper', place: 'low' };
    }
    if (P && t > TURN2.fastTo) return { theme: PAGE_LYRIC_THEME, place: P3_LYRIC_P };
    // the lock: keep the page's stamp (right of the text) clear
    if (!P && wide) return { theme: PAGE_LYRIC_THEME, place: 'low', x: 0.4 };
    return { theme: PAGE_LYRIC_THEME, place: 'low' };
  }
}

const shot = new Bridge();
const section: CinemaSection = {
  // a shorter shutter on the fast moves (cover swing, page turns, the close): one page sweeping, not a smear
  shutter: (ctx, t) => {
    const T = shot.T;
    if (!T) return 0.5;
    if (t > T.time1 - 0.15 && t < T.air) return 0.3;
    if ((t > TURN1.fastFrom && t < TURN1.fastTo) || (t > TURN2.fastFrom && t < TURN2.fastTo)) return 0.22;
    if (t > TURN3.fastFrom && t < TURN3.fastTo) return 0.14;
    if (t > T.itself + 0.5 && t < T.itself + 3.3) return 0.35;
    return 0.5;
  },
  // more sub-frames where things move fast (the cover swing, the page turns, the close) so motion blur is smooth
  samples: (ctx, t) => {
    const T = shot.T;
    if (!T) return 12;
    if (t > T.time1 - 0.15 && t < T.air) return 20;
    if (t > TURN3.fastFrom && t < TURN3.fastTo) return 24;
    const fast = (t > TURN1.fastFrom && t < TURN1.fastTo) || (t > TURN2.fastFrom && t < TURN2.fastTo) || (t > T.itself + 0.5 && t < T.itself + 3.3);
    return fast ? 20 : 12;
  },
  setup: (ctx) => shot.setup(ctx),
  update: (ctx, sub) => shot.update(ctx, sub),
  hud: (ctx, t) => shot.hud(ctx, t),
  lyrics: (ctx, t) => shot.lyrics(ctx, t),
};
export default section;
