import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, clamp01, hit, easeInOutCubic } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { armsAt } from '../../../heroes/qz-puppets.ts';
import { VOICES, VOICES_ON_PAPER } from '../look.ts';
import { BR1 } from '../copy.ts';
import { br1Times, BR1_LINES, type Br1Times } from './br1-time.ts';
import { findLine } from './bonus-time.ts';
import { PAGE, PHOTO_CHAIN, type El } from './br1-paper.ts';
import { bridgeStage, type BridgeStage } from './br1-stage.ts';

/**
 * BRIDGE 1 · 121.6–137.9 · builder D. Storyboard: docs/storyboard-09.md
 * (BR1, Style fidelity). Book: Ch. 6, "Is this, too, pure fantasy?": in 2008
 * people answered the protein-folding step with "pure fantasy … a thousand
 * years of experimentation".
 *
 * The set goes dark; one spotlight finds the exhibit plinth, and on it a
 * 2008 front page (br1-paper.ts) that prints itself as the hostess sings.
 * Its photos are live halftone (the faceless panel, the protein string, the
 * glassware, the beige computer).
 *
 * Shots (frame time; every hit keyed to a sung word, br1-time.ts):
 *   O  → "Back" + 0.9    the dark studio under one spot, on from the cut (SPOT_HELD; the old bang: SPOT_AT);
 *                        the hostess beside the plinth sings; the masthead prints on "Back"
 *                                                                "Back in two thousand"
 *   M  → "experts" −0.35 down onto the masthead; the year box prints 2008 on "eight"
 *                                                                "eight, the"
 *   P  → "Predict" −0.3  across the live photo: the faceless panel nods as it swears
 *                                                                "experts swore,"
 *   B  → "Never" −0.25   the explainer box: WHAT IS A PROTEIN? prints on "Predict", the
 *                        chain photo writhes; the body and WHAT SHAPE WILL IT FOLD INTO? print
 *                        on "shape"; the chain coils on "folds"      "Predict the shape a protein folds?"
 *   H  → "That's" −0.25  up off the page: the headline slams in on "Never!"     "Never!"
 *   S  → "Far" −0.3      the subhead prints on "thousand" and counts to 1,000 over "thousand
 *                        years"; down to the lab photo, which prints on "lab"
 *                                                                "That's a thousand years of lab work!"
 *   C  → end             the computer box: its head prints over "Far too hard", the photo and
 *                        caption on "computer", 0.0001% over "however clever"; the ticker
 *                        prints on "however"; the camera rises to the whole front page
 *                                                                "Far too hard … however clever!"
 * Words: copy.ts BR1. Edit map: ../EDIT.md (D · BONUS + BR1 + BR2).
 */

// ---------------------------------------------------------------- tweakables
/** the spot bangs on this long after the section starts (the bonus set has just blacked out) */
const SPOT_AT = 0.14;
/** O (sweep 10 r4 critic row 4): the spot is already on at the cut from the tree. With the bang (SPOT_AT after the
 *  cut, a one-frame switch with a flare) she stood dark for four frames and the light snapped on: a stutter in the
 *  cut, not a cue. The cut itself is the lights-down. `&qzspot=0` on the studio URL shows the old bang. */
const SPOT_HELD = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzspot') !== '0';
/** where the hostess stands beside the plinth (and faces) in the opening (the spot: br1-stage.ts BRIDGE_SPOT) */
const HOSTESS_AT = new THREE.Vector3(-0.95, 0, 1.2);
const HOSTESS_YAW = 0.5;
/** the bell jar flies out over this span after the spot comes on */
const DOME_OUT = [0.5, 1.6];
/** each print element's word and how long its roller takes (s); lead = before the word */
const PRINT = { top: 0.55, year: 0.18, head: 0.09, sub: 0.35, photo: 0.6, box: 0.45, boxQ: 0.5, body: 0.9, lab: 0.35, comp: 0.4, ticker: 0.6 };
/** the subhead counts 0 → 1,000 from "thousand" to the end of "years" */
const COUNT_LAG = 0.0;
/** close-up lens: aperture (thin lens) for the page shots and the opening */
const AP_PAGE = 0.0035;
/** H: the rise off the page on "Never!" takes this long (s) */
const H_RISE = 0.9;
/** O: where the push onto the plinth ends (camera, and the aim's offset from the plinth top): the hostess whole beside it */
const O_END = { l: new THREE.Vector3(1.45, 1.9, 3.0), p: new THREE.Vector3(0.55, 2.0, 3.9) };
const O_AIM = { l: new THREE.Vector3(-0.3, 0.3, 0), p: new THREE.Vector3(-0.5, 0.4, 0) };
/** P: a slow eased drift across the panel's photo. Page point (x, y), the camera's height and setback over it (overPage
 *  units; 9:16 is steepened by PORTRAIT_STEEP), the camera's sideways offset (dx), start (a) and end (b). Sweep 7: 9:16
 *  cut the caption at both ends all through the shot ("NEL, WHO ASKED NOT TO BE NAMED, GIVES ITS VERDIC"); it now frames
 *  the whole photo and its caption (both keylines well inside the frame), a step further back and square to the page,
 *  with a small drift right and push in. 16:9 is as it was */
const P_PANEL = {
  l: { a: { x: 0.22, y: 0.43, up: 0.2, back: 0.22, dx: -0.03 }, b: { x: 0.44, y: 0.45, up: 0.19, back: 0.2, dx: 0.02 } },
  p: { a: { x: 0.34, y: 0.45, up: 0.728, back: 0.635, dx: 0 }, b: { x: 0.35, y: 0.45, up: 0.703, back: 0.614, dx: 0 } },
};
/** S: the cut from the subhead to the lab photo comes this long before "lab" (s) */
const S_CUT = 0.12;
/** S, the lab half: a slow eased drift over the whole lab photo and its caption. Page point (x, y), the camera's height
 *  and setback over it (overPage units; 9:16 is steepened by PORTRAIT_STEEP), start (a) and end (b). Sweep 7: 9:16
 *  cropped the photo on both sides and its caption to "RK, YEAR ONE OF A THOUSAN"; it now frames all of both, a step
 *  further back and left, and pushes in a little. 16:9 is as it was (a push onto the drum counter put the caption under
 *  the read-along, and at the photo's halftone the drums' digits don't read) */
const S_LAB = {
  l: { a: { x: 0.5, y: 0.71, up: 0.235, back: 0.2 }, b: { x: 0.5, y: 0.71, up: 0.22, back: 0.2 } },
  p: { a: { x: 0.47, y: 0.722, up: 0.38, back: 0.35 }, b: { x: 0.475, y: 0.72, up: 0.35, back: 0.32 } },
};
/** M in 9:16 ("Back in two thousand eight, the experts swore,"): the drift over the masthead, start (a) and end (b): the
 *  page point, the camera's height and setback over it, its sideways offset (overPage). Far enough back that the
 *  masthead and the OUTLOOK ear are whole, as in 16:9 (closer, at (0.42, 0.3) up 0.62, it was cut at both edges over a
 *  frame of blank paper; sweep 10 r3 critic item 13) */
const M_CAM_P = { a: { x: 0.5, y: 0.2, up: 0.95, back: 0.62, dx: -0.02 }, b: { x: 0.49, y: 0.22, up: 1.0, back: 0.66, dx: -0.02 } };
/** the lab photo's drum counter rolls from 0000 to 0001 (YEAR ONE OF A THOUSAND) over "work": lead before the word, roll (s) */
const LAB_CLICK = { lead: 0.04, roll: 0.24 };
/** C: the pull back to the whole front page takes this long from "however" (s) */
const C_PULL = 1.6;
const AP_OPEN = 0.01;
/** the read-along per shot and aspect (l 16:9, p 9:16): its voices' look (VOICES, gold and cream, over the dark studio;
 *  VOICES_ON_PAPER, dark ink with its own paper scrim, over the newsprint) and its place. Sweep 7: in 9:16 B and H set
 *  "Predict the shape a protein folds? Never!" on the paper's body text at 0.86 (the box's story and WHAT SHAPE WILL IT
 *  FOLD INTO? in B, the front page's columns in H; in 16:9 B's 'low' row lay on the box's story and WHAT SHAPE too).
 *  B (127.02-129.81) now sets it on the box's flat tint right of the chain photo, under the WHAT IS A PROTEIN? bar and
 *  over the callout, in both aspects (16:9 in three rows; blank paper at 127.1, before the box prints);
 *  H (129.81-131.27, up off the page) and S's subhead half (to the cut on "lab", the same camera held) in the hostess's
 *  gold on the dark studio above the page's top edge (16:9 H: on the blank paper between the headline, which slams in
 *  above it on "Never!", and the photos: at 'low' it lay on the panel photo and its hanging chain; 16:9 S's subhead half,
 *  where the subhead prints in that band: two rows on the panel photo's empty backdrop, between the chain and the box,
 *  over the panellists' heads); S's lab half (from the cut on "lab", the page filling the frame) on
 *  the panel photo's empty floor under the desk, between the panellists and the caption (at 0.86 it lay on the story's
 *  last column). Each changes only on the cuts */
const LYRIC_PLACE: Record<'O' | 'M' | 'page' | 'P' | 'B' | 'H' | 'sub' | 'lab', { l: LyricLook; p: LyricLook }> = {
  // (M in 9:16: on the blank paper under the whole masthead, left of the empty photo box, above the column; M_CAM_P)
  M: { l: { ...VOICES_ON_PAPER, place: 'low' }, p: { ...VOICES_ON_PAPER, place: 0.74, x: 0.37, width: 0.56 } },
  O: { l: { ...VOICES, place: 'low' }, p: { ...VOICES, place: 0.84 } },
  page: { l: { ...VOICES_ON_PAPER, place: 'low' }, p: { ...VOICES_ON_PAPER, place: 0.86 } },
  // (P in 9:16: the hostess's gold on the dark above the page; at 0.86 the line lay on the story's body text)
  P: { l: { ...VOICES_ON_PAPER, place: 'low' }, p: { ...VOICES, place: 0.09 } },
  B: { l: { ...VOICES_ON_PAPER, place: 0.415, x: 0.59, width: 0.25 }, p: { ...VOICES_ON_PAPER, place: 0.3, x: 0.7, width: 0.5 } },
  H: { l: { ...VOICES_ON_PAPER, place: 0.6 }, p: { ...VOICES, place: 0.1 } },
  sub: { l: { ...VOICES_ON_PAPER, place: 0.86, x: 0.52, width: 0.3 }, p: { ...VOICES, place: 0.1 } },
  lab: { l: { ...VOICES_ON_PAPER, place: 'low' }, p: { ...VOICES_ON_PAPER, place: 0.22, width: 0.8 } },
};
/** C ("Far too hard for any computer, however clever!"), 16:9: a feathered band of blank newsprint behind the read-along
 *  (centre y, half-width, half-height as fractions of the frame; a its cover at the centre; paper its colour, the lit
 *  page's tone). The line lay on the INSIDE box's own lines and the photo's caption (sweep 10 r3 critic item 4). a 0 for none. */
/** C in 9:16 (sweep 10 r4 critic row 7): "Far too hard for any computer, however clever!" in the hostess's gold on the
 *  dark floor under the page. In the page's ink at 0.86 it left the paper after half a second and sat on black, grey on
 *  the kit's grey ground. `&qzfar=0` on the studio URL shows the old ink. */
const C_LYRIC_P: LyricLook & { on: boolean } = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzfar') !== '0',
  ...VOICES,
  // (right of centre and low: the page's lower left corner dips to 0.93 of the frame for the line's first frames)
  place: 0.96,
  x: 0.58,
};
/** C: where on the page (its v, 0 top to 1 foot) the close on the computer box starts; it drifts to C_END_V by
 *  "computer". 16:9 (sweep 10 r8, critic row 3): from 0.74 the paper's own joke caption, A COMPUTER TRIES. PROGRESS SO
 *  FAR: 0.0000%, printed in under the frame's foot and rose through the read-along's band for a second (133.9-134.9),
 *  the sung line on top of it and the band half erasing it. From 0.8 the caption prints in above the band and stays
 *  there: the joke reads whole, then the line under it. 9:16 is as it was (its line is on the dark floor under the
 *  page). The band of blank newsprint (C_GUTTER) is whole from the cut's first frame now: the line arrives over the
 *  INSIDE box, where it used to arrive on paper not yet printed. `&qzjoke=0` on the studio URL shows the old start. */
const C_JOKE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzjoke') !== '0';
const C_START_V = { l: C_JOKE_ON ? 0.8 : 0.74, p: 0.74 };
const C_END_V = 0.82;
const C_GUTTER = { l: { y: 0.835, rx: 0.37, ry: 0.078, a: 0.95 }, p: { y: 0.86, rx: 0.5, ry: 0.05, a: 0 }, paper: [206, 201, 189] as const };
/**
 * O ("Back in two thousand eight", the bell jar): lights down as ONE spotlight, not a grey dim (sweep 10 r3, the critic's
 * AAA gap 2). The spot's cone widens to `angle` so its warm pool takes her and the floor round the plinth; the marquee's
 * bulbs glow as embers (`bulbs`, no chase) so the black has a set in it; the grade keeps the pool's warmth (`saturation`
 * in place of GRADE's + 0.15). `&qzdown=0` shows the old look.
 */
export const O_POOL = {
  on: typeof location === 'undefined' || new URLSearchParams(location.search).get('qzdown') !== '0',
  angle: 0.2,
  bulbs: 0.1,
  saturation: 0.72,
};
/** grade: 2008 is desaturated and warm */
const GRADE = { exposure: 1.0, saturation: 0.32, vignette: 0.55, bloom: 0.22, grain: 0.085 };

// ---------------------------------------------------------------- state
type Shot = 'O' | 'M' | 'P' | 'B' | 'H' | 'S' | 'C';
let T: Br1Times;
let W: BridgeStage;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const shotAt = (t: number): Shot =>
  t < T.back + 0.9 ? 'O' : t < T.experts - 0.35 ? 'M' : t < T.predict - 0.3 ? 'P' : t < T.never - 0.25 ? 'B' : t < T.thats - 0.25 ? 'H' : t < T.far - 0.3 ? 'S' : 'C';

/** each element's print progress at t (0 blank … 1 printed) */
function revAt(t: number): Partial<Record<El, number>> {
  const r = (t0: number, dur: number) => clamp01((t - t0) / dur);
  return {
    top: r(T.back - 0.1, PRINT.top),
    body: r(T.two, PRINT.body),
    year: r(T.eight - 0.04, PRINT.year),
    photo: r(T.experts - 0.3, PRINT.photo),
    box: r(T.predict - 0.1, PRINT.box),
    boxQ: r(T.shape - 0.05, PRINT.boxQ),
    head: r(T.never - 0.04, PRINT.head),
    sub: r(T.thousand - 0.1, PRINT.sub),
    lab: r(T.lab - 0.08, PRINT.lab),
    comp: Math.max(r(T.far - 0.1, PRINT.comp) * 0.999, 0),
    ticker: r(T.however - 0.05, PRINT.ticker),
  };
}
/** the subhead's live count (0 → 1,000 over "thousand years") */
function countAt(t: number) {
  const u = smooth(seg(t, T.thousand + COUNT_LAG, T.years + 0.29));
  const n = Math.round(1000 * u * u);
  return n >= 1000 ? BR1.paper.subFinal : n.toLocaleString('en-US');
}
/** the computer's progress readout */
function pctAt(t: number) {
  const u = seg(t, T.however, T.cleverEnd);
  return (u * 0.0001).toFixed(4);
}

// ---------------------------------------------------------------- cameras
interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  ap: number;
  focus?: number;
  roll?: number;
}
/** a camera over the page: looking at page point (x, y) from `back` m toward the audience and `up` m above, slid by `dx` */
/** 9:16: the page shots look more steeply down (the tall frame fills with page, not with the black studio) */
const PORTRAIT_STEEP = { up: 1.05, back: 0.5 };
let portrait = false;
function overPage(x: number, y: number, up: number, back: number, dx = 0): { pos: THREE.Vector3; tgt: THREE.Vector3 } {
  // offsets were tuned on a 0.6 m page: scale to the page's real size
  const k = PAGE.w / 0.6;
  const tgt = W.page.at(x, y);
  const pu = portrait ? PORTRAIT_STEEP.up : 1;
  const pb = portrait ? PORTRAIT_STEEP.back : 1;
  const pos = tgt.clone().add(V(dx * k, up * k * pu, back * k * pb));
  return { pos, tgt };
}
function camFor(ctx: SectionCtx, s: Shot, t: number, ft = t): Cam {
  const P = ctx.cin.portrait;
  portrait = P;
  const pt = W.top;
  if (s === 'O') {
    // (a shorter push, minJerk: 3.2 m in 1.6 s ran at 68 px/frame in 9:16, polish pass)
    const u = minJerk(seg(t, T.t0, T.back + 0.9));
    // (it ends with her whole, singing beside the paper: it ended on the plinth with her head out of frame, polish pass)
    const pos = (P ? V(1.4, 2.15, 4.3) : V(1.9, 1.95, 4.2)).lerp(P ? O_END.p : O_END.l, u);
    const tgt = pt.clone().add(V(-0.35, 0.45, 0)).lerp(pt.clone().add(P ? O_AIM.p : O_AIM.l), u);
    return { pos, tgt, fov: P ? 44 : 32, ap: AP_OPEN, focus: pos.distanceTo(pt) };
  }
  if (s === 'M') {
    const u = smooth(seg(t, T.back + 0.9, T.experts - 0.35));
    const a = P ? overPage(M_CAM_P.a.x, M_CAM_P.a.y, M_CAM_P.a.up, M_CAM_P.a.back, M_CAM_P.a.dx) : overPage(0.42, 0.075, 0.2, 0.22, -0.04);
    const b = P ? overPage(M_CAM_P.b.x, M_CAM_P.b.y, M_CAM_P.b.up, M_CAM_P.b.back, M_CAM_P.b.dx) : overPage(0.7, 0.11, 0.19, 0.2, 0.02);
    const pos = a.pos.lerp(b.pos, u);
    const tgt = a.tgt.lerp(b.tgt, u);
    return { pos, tgt, fov: P ? 52 : 38, ap: AP_PAGE };
  }
  if (s === 'P') {
    const u = smooth(seg(t, T.experts - 0.35, T.predict - 0.3));
    const L = P ? P_PANEL.p : P_PANEL.l;
    const a = overPage(L.a.x, L.a.y, L.a.up, L.a.back, L.a.dx);
    const b = overPage(L.b.x, L.b.y, L.b.up, L.b.back, L.b.dx);
    return { pos: a.pos.lerp(b.pos, u), tgt: a.tgt.lerp(b.tgt, u), fov: P ? 50 : 40, ap: AP_PAGE };
  }
  if (s === 'B') {
    const u = smooth(seg(t, T.predict - 0.3, T.never - 0.25));
    const a = overPage(0.81, 0.39, 0.2, 0.17, 0.02);
    const b = overPage(0.81, 0.47, 0.22, 0.16, -0.02);
    return { pos: a.pos.lerp(b.pos, u), tgt: a.tgt.lerp(b.tgt, u), fov: P ? 52 : 40, ap: AP_PAGE };
  }
  if (s === 'H') {
    // (up off the page over H_RISE s, eased: in 0.45 s it read as a snap, polish pass)
    const u = minJerk(seg(t, T.never - 0.25, T.never - 0.25 + H_RISE));
    const a = overPage(0.5, P ? 0.4 : 0.2, P ? 0.8 : 0.3, P ? 0.5 : 0.28);
    const b = overPage(0.5, P ? 0.42 : 0.22, P ? 1.0 : 0.38, P ? 0.62 : 0.3);
    return { pos: a.pos.lerp(b.pos, u), tgt: a.tgt.lerp(b.tgt, u), fov: P ? 50 : 38, ap: AP_PAGE * 0.6 };
  }
  if (s === 'S') {
    // the subhead counting to 1,000 (held, a slow drift), then a cut to the lab photo on "lab" (polish pass: a 0.6 s pan
    // down the page, 160-180 px/frame, read as a whip)
    if (ft < T.lab - S_CUT) {
      const u = smooth(seg(t, T.thats - 0.25, T.lab - S_CUT));
      const a = overPage(0.5, P ? 0.42 : 0.26, P ? 1.0 : 0.26, P ? 0.62 : 0.24, -0.015 + 0.03 * u);
      return { pos: a.pos, tgt: a.tgt, fov: P ? 50 : 38, ap: AP_PAGE };
    }
    const u = smooth(seg(t, T.lab - S_CUT, T.far - 0.3));
    const L = P ? S_LAB.p : S_LAB.l;
    const a = overPage(L.a.x, L.a.y, L.a.up, L.a.back, 0.02);
    const b = overPage(L.b.x, L.b.y, L.b.up, L.b.back, 0.02);
    return { pos: a.pos.lerp(b.pos, u), tgt: a.tgt.lerp(b.tgt, u), fov: P ? 50 : 38, ap: AP_PAGE };
  }
  // C: the computer box, then up to the whole front page
  const u = smooth(seg(t, T.far - 0.3, T.computer + 0.4));
  // (the pull back to the whole page arrives at rest C_PULL s after "however": it ran to the section's end and was still
  // moving at the cut, 97 px/frame, polish pass)
  const v = minJerk(seg(t, T.however - 0.1, T.however + C_PULL));
  const a = overPage(0.81, P ? C_START_V.p : C_START_V.l, P ? 0.5 : 0.2, P ? 0.42 : 0.17, -0.02);
  const b = overPage(0.81, C_END_V, P ? 0.48 : 0.2, P ? 0.4 : 0.15, 0.01);
  const c = overPage(0.5, 0.5, P ? 1.25 : 0.62, P ? 0.7 : 0.55);
  const pos = a.pos.lerp(b.pos, u).lerp(c.pos, v);
  const tgt = a.tgt.lerp(b.tgt, u).lerp(c.tgt, v);
  return { pos, tgt, fov: P ? 50 : 38, ap: lerp(AP_PAGE, AP_PAGE * 0.4, v) };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  async setup(ctx) {
    T = br1Times(ctx);
    W = await bridgeStage(ctx);
    // the photo world's protein hangs from its own fly line
    PHOTO_CHAIN.hook.set(0.05, 6.3, -0.2);
    W.hostess.speak(ctx.clock.linesIn('br1').filter((l) => l.voice === 'lead'));
    void findLine;
    void BR1_LINES;
  },

  prepare(ctx, t) {
    // pose the photo world for this frame and shoot it (the page prints these renders)
    const ph = W.page.photo;
    const nodAt = (i: number) => seg(t, T.swore - 0.1 + i * 0.12, T.swore + 0.5 + i * 0.12);
    ph.experts.forEach((e, i) => e.pose({ nod: nodAt(i), lean: 0.05 * smooth(seg(t, T.experts - 0.2, T.swore)), turn: (i - 1) * -0.08 + 0.06 * Math.sin(t * 0.7 + i) }));
    ph.protein.update({
      t,
      hook: PHOTO_CHAIN.hook,
      centre: PHOTO_CHAIN.hook,
      foldT0: 1e9,
      // the foot winds into a coil on "folds" and lets go on "Never!" (COIL in br1-protein.ts; the old curl lifted the
      // string out of the photo's frame on the very word)
      coil: smooth(seg(t, T.folds - 0.1, T.folds + 0.35)) * (1 - smooth(seg(t, T.never - 0.1, T.never + 0.6))),
      key: ph.key.position,
      keyCol: new THREE.Color(1.6, 1.5, 1.4),
      fill: 0.15,
      beadScale: 1.55,
    });
    ph.lab.counter(smooth(seg(t, T.work - LAB_CLICK.lead, T.work - LAB_CLICK.lead + LAB_CLICK.roll)));
    ph.computer.setScreen({ mode: t > T.computer - 0.1 ? 1 : 0, pct: pctAt(t), bar: t > T.computer ? 0.004 : 0, spin: Math.floor(t * 8) * 0.4 });
    ph.render(ctx.cin);
    W.page.update(t, { rev: revAt(t), count: countAt(t), pct: pctAt(t) });
  },

  update(ctx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    W.page.update(t, { rev: revAt(t) });
    // the spot: on from the cut (SPOT_HELD); the old cue was a hard switch with a filament flare
    const on = SPOT_HELD ? 1 : t < T.t0 + SPOT_AT ? 0 : clamp01((t - T.t0 - SPOT_AT) / 0.04) * (1 + 0.3 * Math.exp(-(t - T.t0 - SPOT_AT) / 0.1));
    // the camera (round 3: the shake() kicks on the headline's slam and the year's stamp are gone: cam-kick.ts)
    const cam = camFor(ctx, s, t, sub.frameT);
    cin.shot(cam.pos, cam.tgt, { fov: cam.fov, aperture: cam.ap, focus: cam.focus });
    // the hostess beside the plinth (the opening only), singing into her mic
    W.hostess.update(t, {
      pos: HOSTESS_AT,
      yaw: HOSTESS_YAW,
      frameT: sub.frameT,
      look: s === 'O' ? cin.camera.position : W.top,
      arms: (u: number) => armsAt(u, [
        [T.t0, 'mic'],
        [T.thousand0 + 0.2, 'present'],
      ]),
      visible: s === 'O',
    });
    // the studio, dark but for the one spot (A's special lamp)
    const pool = O_POOL.on && s === 'O';
    W.light(cin, t, { spot: on, dome: 1 - smooth(seg(t, T.t0 + DOME_OUT[0], T.t0 + DOME_OUT[1])), haze: 1, ...(pool ? { spotAngle: O_POOL.angle, bulbs: O_POOL.bulbs * on, chase: 0 } : {}) });
    // grade (after A's studio grade): 2008 is desaturated and warm
    const G = cin.grade;
    G.exposure = GRADE.exposure;
    G.saturation = s === 'O' ? (pool ? O_POOL.saturation : GRADE.saturation + 0.15) : GRADE.saturation;
    G.vignette = GRADE.vignette;
    G.bloom = GRADE.bloom;
    G.grain = GRADE.grain;
    G.gain = [1.06, 1.0, 0.9];
    G.lift = [0.006, 0.005, 0.003];
    G.flash = 0.25 * hit(t, T.never, 0.08);
    G.flashColor = [1, 0.97, 0.9];
  },

  shutter: (ctx, t) => (shotAt(t) === 'H' && t > T.never - 0.05 && t < T.never + 0.25 ? 0.25 : 0.5),

  hud(ctx, t) {
    // C (16:9): a feathered band of blank newsprint under the read-along, so the page's own small type (the INSIDE box,
    // the photo's caption) doesn't show through the sung line (C_GUTTER)
    const cin = ctx.cin;
    const g0 = cin.portrait ? C_GUTTER.p : C_GUTTER.l;
    if (shotAt(t) !== 'C' || g0.a <= 0) return;
    const k = g0.a * (C_JOKE_ON ? 1 : smooth(seg(t, T.far - 0.3, T.far - 0.05)));
    const c = cin.hud;
    c.save();
    c.translate(cin.W * 0.5, cin.H * g0.y);
    c.scale(cin.W * g0.rx, cin.H * g0.ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    const [r, gg, b] = C_GUTTER.paper;
    g.addColorStop(0, `rgba(${r},${gg},${b},${k})`);
    g.addColorStop(0.6, `rgba(${r},${gg},${b},${k * 0.85})`);
    g.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  },

  lyrics(ctx, t): LyricLook {
    const P = ctx.cin.portrait;
    const s = shotAt(t);
    // the opening is the dark studio: the hostess's gold; over the page, ink on paper (LYRIC_PLACE)
    const L = LYRIC_PLACE[s === 'S' ? (t < T.lab - S_CUT ? 'sub' : 'lab') : s === 'O' || s === 'M' || s === 'P' || s === 'B' || s === 'H' ? s : 'page'];
    if (s === 'C' && P && C_LYRIC_P.on) {
      const { on: _on, ...look } = C_LYRIC_P;
      return look;
    }
    return { ...(P ? L.p : L.l) };
  },
};
export default section;
void PAGE;
