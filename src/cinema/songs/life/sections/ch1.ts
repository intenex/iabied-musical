import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { WL, setVoid } from '../palette.ts';
import { SHARED } from '../copy.ts';
import { Hall, initDawn, hallGrade, hallWarm, panelSurface, panelPoint, panelFrame, PANELS } from '../../../heroes/wl-hall.ts';
import { StitchWork, Needle } from '../../../heroes/wl-stitch.ts';
import { borderPlan, BORDER_PANEL } from '../../../heroes/wl-border.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { LABEL_W, hemSill, hemSillIf, hemPose, LATER_MEDIUM } from './d-label-shot.ts';
import { panel1, panel2Fate, panel2Work, panel2Voices, panel2Folk, P2X, warLift, warRest, WAR_LIFT } from './v2-panel.ts';
import { ch1Times, v2Times, type Ch1Times } from './b-time.ts';
import { shootRegion, regionPose, lerpRegion, shotAt, hangRegion, hangOpts, hangEdges, hangAt, hangAtOpts, HANG_P, type Region, type ShotOpts } from './b-shot.ts';
import { METER } from './b-shot.ts';
import { minJerk } from '../../../kit/motion.ts';
import { smooth, seg } from '../../../kit/anim.ts';
import { stitchInOrder, type StitchGroup } from './stitch-order.ts';

/**
 * CH1 · 86.94–121.54 (builder B): BOTH sing chorus 1 (`choir`; organ and strings; the pickup "Where there's" lands
 * "life" on the downbeat 87.92; after the held "win" the band stops dead ≈119.5–121.7). THE UNPICKING: the nuclear
 * war that was stitched in advance on Panel 2 (v2) is drawn out, thread by thread, leaving its needle holes and the
 * designer's ink line; the work that un-wrote it is stitched in its place. Plans: ./v2-panel.ts. Times: ./b-time.ts.
 *
 *   L1 ["Where there's life, there's hope" 87.06]  close on WAR, its middle letter gone on v2's "decide"; the needle
 *        draws the rest out from "life" (sweep 9: it was a wide of Panel 2, WAR a small word).
 *   L2 ["Where there's breath, there's a choice" 90.62]  close on the caption: WAR, then the rest of HERE COMES
 *        THE NUCLEAR WAR · AS ANYONE COULD SEE drawn out by needles, the holes and the ink left.
 *   L3 ["We can un-write a fate already written" 94.26]  the sea scene: the missiles drawn out; HERE THEY UN-WRITE
 *        A FATE ALREADY WRITTEN stitched in the war caption's place on "un-write"; the long table bridging the sea,
 *        its negotiators and HERE THEY TALK FOR FORTY YEARS on its cloth; one hotline thread tower to tower.
 *   L4 ["If we lift up our voice" 97.64]  the lower border: the dead drawn out, the living stitched in their
 *        place, their hands raised by "voice".
 *   L5 ["Where there's life, there's hope" 100.38]  the fields: the fallout gone; HERE THEY SIGN, HERE THEY COUNT
 *        EACH OTHER'S MISSILES; AND THERE WAS NO NUCLEAR WAR couched in gold.
 *   L6 ["It's not over, it's not done" 103.84]  the museum label under Panel 2 (SHARED.panels.war.label), held.
 *   L7 ["Rise to the occasion, humanity" 107.96]  the pull back from the panel along the hall: THE DAWN's second
 *        step, the sun's first edge, a gold band across the floor.
 *   L8 ["And win" 114.18 → the cut]  macro: city B standing whole, the needle holes and ink of the flames that
 *        never burned round its roofs, catching the sun's first raking light; held through the band's dead stop.
 */

// ---------------------------------------------------------------- tweakables
/** unpicking windows (s, after their words; see setup) */
const WAR_OUT = [88.0, 91.7] as const; // WAR (from the pickup's first bar to "breath")
const CAP_OUT_DUR = 2.6; // the rest of the war caption, from "breath" + 0.2
const MISSILES_OUT_DUR = 1.8; // from "We"
const FIRE_OUT_DUR = 1.6;
const DEAD_OUT_DUR = 1.1; // from "If"
const FALLOUT_OUT_DUR = 1.4; // from "If"
/** the farm in the fallout comes out row by row, from "voice" - `lead` to "voice" - `end` (sweep 10 round 3, critic 19 #2:
 * as one of the fallout's many items its share of FALLOUT_OUT_DUR was a single frame, so it popped out at 99.10) */
const FARM_OUT = { lead: 0.8, end: 0.1 };
/** 9:16 only: the walnut band under the gold caption is laid before the cut to its framing, from "voice" + `from` to
 * "voice" + `to` (critic 19 #3: laid in view it crossed the tall frame in two frames, a black slab slapped on at 100.4) */
const BAND_P = { from: -0.5, to: 0.2 };
/** stitching windows */
const UNWRITE_DUR = 1.6; // the un-write caption, from "un-write"
const TALK_AT = 0.7, TALK_DUR = 2.5; // the table and its negotiators, from "We" + TALK_AT
const HOTLINE_AT = 1.6, HOTLINE_DUR = 1.0;
const VOICES_LEAD = 1.0; // the living in the border finish their raised hands on "voice"
/** the order things are stitched in (sweep 7: the negotiators were stitched sitting on air, and the long table under
 * them after; now the table first, then both coasts' negotiators at once, then HERE THEY TALK FOR FORTY YEARS on its
 * cloth): groups and their shares of the TALK window (stitch-order.ts) */
const TALK_ORDER: StitchGroup[] = [['work.talk.table', 0.7], [['work.talk.a', 'work.talk.b'], 1.4], ['work.talk.cap', 0.5]];
/** the signing: the little table, the signers on their stools, the treaty between them, then HERE THEY SIGN */
const SIGN_ORDER: StitchGroup[] = [['work.sign.table', 0.35], [['work.sign.a', 'work.sign.b'], 0.6], ['work.sign.treaty', 0.2], ['work.sign.cap', 0.35]];
const SIGN_AT = -1.0, SIGN_DUR = 1.6; // from "Where" (the second): begun off screen under "voice", so L5 opens on it
const COUNT_AT = -1.2, COUNT_DUR = 2.0; // begun under "voice": 9:16 cuts to it at voice + P_VOICE_HOLD
const AFTER_AT = 0.55, AFTER_DUR = 1.45; // AND THERE WAS NO NUCLEAR WAR, from "Where" (the second) + AFTER_AT: done ≈102.4, held whole to the label
/** the walnut banderole under the gold caption is laid from "Where" (the second) + BAND_AT to the gold's start (v2-panel
 * GOLD_BAND); 9:16 cuts to the gold's framing on L5's start, so the band is laid in it */
const BAND_AT = -0.05;
/** how strongly the designer's ink shows where the war was unpicked (the new captions are stitched over it) */
const GHOST_INK = 0.55;
/** the war caption's ink fades from `lead` s before "We" to `lag` s after "un-write" (its new caption is stitched on that spot) */
const GHOST_FADE = { lead: 0.6, lag: 0.2 };
/** the label under Panel 2 (panel-local x) and its shot's exposure trim (the card is white) */
const LABEL_X = 3.5;
/** 9:16 (window 12): the card under the hem in its own shot too, framed as 16:9 (`on`; it sat at the tall frame's top
 * under the dado rail over bare wall): the card at most `fill` of the width, the read-along's share `tape` under it.
 * `show` (window 14): m of cloth over the hem at the frame's top, on the card's plane: the cloth stands 7 cm nearer the
 * lens, so at fov 40 the frame's top falls ~2.5 cm lower on it and HEM.show's 0.095 cut the band's top (the living
 * figure's raised fist, 106.0); this holds the whole band, its top edge just in, and `tape` 0.27 keeps the frame as
 * wide as before (at 0.3 the taller frame widened and the next figure showed cut at the right edge; the read-along is
 * one line) */
const LABEL_HEM9 = { on: true, fill: 0.94, tape: 0.27, dx: 0.255, show: 0.105 };
/** `dx` (window 13): in its own 9:16 read the card hangs this far east of LABEL_X (m), centred under the first of the
 * war's dead in the lower border, unpicked, with the living figure stitched over it: the tall frame then holds that one
 * whole (the card says a fate that looks written can be un-written) instead of a bird with its partner's head cut at the
 * left edge (106.0). Cut to and away from; the Rise move after it finds the card back at LABEL_X under the hem, as 16:9
 * (at +dx it sat cut by the moving frame's right edge, 108.5, 111.0); 16:9 keeps LABEL_X (its frame holds both) */
const LABEL_EXPOSURE = 1;
/** camera regions */
const R_CAP: Region = { panel: 'p2', x: 1.8, y: 0.355, w: 1.25, h: 0.17 };
const R_CAP2: Region = { panel: 'p2', x: 1.8, y: 0.35, w: 1.1, h: 0.16 };
const R_SEA: Region = { panel: 'p2', x: 1.8, y: 0.26, w: 1.6, h: 0.3 };
const R_SEA2: Region = { panel: 'p2', x: 1.8, y: 0.265, w: 1.45, h: 0.28 };
/** L4: close on the border as the living are stitched over the dead's holes (a figure ≈ a third of the frame) */
const R_BORDER: Region = { panel: 'p2', x: 4.42, y: 0.05, w: 0.42, h: 0.09 };
const R_BORDER2: Region = { panel: 'p2', x: 4.62, y: 0.05, w: 0.42, h: 0.09 };
/** L5 trucks from the signing to the counting and the gold caption over it */
/** 16:9 L5: one slow push from the signing to the gold caption, the counting beside it (no truck: no smear) */
const R_SIGN: Region = { panel: 'p2', x: 4.98, y: 0.27, w: 1.72, h: 0.3 };
/** …and settles on the gold caption whole, the counting under it, before it's stitched; held to the label */
const R_AFTER: Region = { panel: 'p2', x: 5.17, y: 0.29, w: 1.3, h: 0.3 };
/** the pull back on "Rise": from the panel to the hall (world points) */
const RISE_FROM: Region = { panel: 'p2', x: 3.2, y: 0.25, w: 2.4, h: 0.36 };
/** the end of the pull back (sweep 7, critic-w2 #3: it ended out in the hall on ~65% blank wall): back by the wall
 * at the hanging's height, east of Panel 2, looking west along the north wall: the chronicle fills the upper half and
 * recedes to the east window's light at the far end (as the v3 hall shot `HALL_END` does) */
const RISE_TO = { pos: new THREE.Vector3(17.4, 1.45, 1.05), target: new THREE.Vector3(13.3, 1.5, 0.07), fov: 36 };
/** the pull back's exposure trim at its end (eased in with the move; 1 = the meter's): the linen keeps its colour
 * instead of washing to peach on the bright wall */
const RISE_EXPOSURE = 0.8;
/** 9:16 ends nearer the wall, so the hanging fills more of the tall frame */
const RISE_TO_P = { pos: new THREE.Vector3(16.2, 1.48, 0.8), target: new THREE.Vector3(13.0, 1.52, 0.07), fov: 50 };
/**
 * the pull back's pace warp (sweep 7, window 7). For the old end out in the hall, a metre of the move near the cloth
 * swept the frame several times faster than out in the hall, so an ease on the path peaked early (9:16 29.2 px/frame
 * at 109.8); the warp evened it: progress u from the eased share σ by σ = (1−b)(1−(1−u)^p) + b·u (fit to that path's
 * screen speed: p, b), the ease over [Rise, And − `end`] (s). The end by the wall (window 9) keeps the camera near the
 * cloth all the way, so the plain min-jerk ease is already an even glide (16:9 6.5, 9:16 10.2 px/f, no kinks) and the
 * warp is OFF in both aspects (`on`); refit p, b before turning it back on for another end.
 */
const RISE_PACE = { p: 2.5, b: 0.3, end: 0.3, on: { landscape: false, portrait: false } };
/**
 * L7 (sweep 9, critic #12): "Rise to the occasion, humanity" ALONG the lower border, where the living were stitched over
 * the war's dead with their hands up ("If we lift up our voice"): low by the cloth at an angle, the crowd of raised hands
 * receding east, the signing and the gold AND THERE WAS NO NUCLEAR WAR above them, one slow push along it, so the word
 * "humanity" has its people in it. It was the pull back into the dim hall ('hall', RISE_FROM → RISE_TO: the cloth at a
 * grazing angle, one man counting missiles, nobody who could be humanity; the dawn's step still lands on "Rise" in the
 * light of every shot). The eye: panel x from `x0` to `x1` (m), rising a touch from `y[0]` to `y[1]` up the panel (the
 * crowd first, then the signing over it), `out` m off the cloth; it looks `ahead` m east of itself at panel height `ly`
 * (from, to); 9:16 `py`, `ply` (looking higher, so the cloth fills the tall frame over the read-along); `fov` per aspect
 * [16:9, 9:16]; `ap` the lens (m).
 */
const RISE_SHOT: 'along' | 'hall' = 'along';
const RISE_ALONG = { x0: 3.52, x1: 3.86, y: [0.03, 0.045] as [number, number], out: 0.32, ahead: 0.36, ly: [0.04, 0.055] as [number, number], py: [0.06, 0.07] as [number, number], ply: [0.105, 0.115] as [number, number], fov: [32, 50] as [number, number], ap: 0.003 };
/**
 * 16:9 (sweep 10 round 4, critic 4 #7): the treaty table ran along the frame's top edge with both signers cut off at
 * the shoulders for the whole shot (9:16 framed them whole). The 16:9 lens is a little wider and looks higher, so the
 * signers sit whole over the crowd and the hem still clears the read-along: `fov`, the look-at height `ly` (from, to),
 * the eye's height `y`, `out` off the cloth, `ahead`. The wider frame's lower left corner reached the wall card under
 * the hem (LABEL_X), so in this shot the card hangs under the dado rail, out of frame (a cut in and out).
 * `on: false` (or `&wlrise=0`) = RISE_ALONG's own 16:9 framing.
 * A/B: `&wlrise=<fov>,<ly0>,<ly1>,<y0>,<y1>,<out>,<ahead>`.
 */
const RISE_WHOLE16 = { on: true, fov: 46, ly: [0.078, 0.093] as [number, number], y: [0.03, 0.045] as [number, number], out: 0.32, ahead: 0.36 };
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search).get('wlrise');
  if (q === '0') RISE_WHOLE16.on = false;
  else if (q) {
    const k = q.split(',').map(Number);
    const R = RISE_WHOLE16;
    if (Number.isFinite(k[0])) R.fov = k[0];
    if (Number.isFinite(k[1])) R.ly[0] = k[1];
    if (Number.isFinite(k[2])) R.ly[1] = k[2];
    if (Number.isFinite(k[3])) R.y[0] = k[3];
    if (Number.isFinite(k[4])) R.y[1] = k[4];
    if (Number.isFinite(k[5])) R.out = k[5];
    if (Number.isFinite(k[6])) R.ahead = k[6];
  }
}
/** the macro on the needle holes: a missile's arc at its top, sun raking */
/** (centred on the unpicked fire round city B, set in setup) */
let R_HOLES: Region = { panel: 'p2', x: 1.62, y: 0.3, w: 0.26, h: 0.1 };
let R_HOLES2: Region = { panel: 'p2', x: 1.66, y: 0.298, w: 0.21, h: 0.08 };
const SHOT = { fov: 30, pfov: 46 };
/**
 * 9:16: ONE BEAT PER FRAME (the cloth across the middle, filling the width, the lyric tape under its hem). Regions
 * framed with portraitW 1 (the region's own width fills the frame):
 *   L3  the un-write caption stitched and the table under it, held in L2's own framing (no jump cut: the same lens
 *       carries on from the unpicking; P_TABLE_CUT off);
 *   L4  the living in the border until just after "voice", then cut to the inspectors counting (P_COUNT);
 *   L5  AND THERE WAS NO / NUCLEAR WAR alone (P_AFTER): its walnut banderole laid, then the gold, held.
 */
/** the sunlit air per shot (A's shafts): a hero shaft on the pull back after "Rise", thin elsewhere so the stitched
 * captions stay crisp, none on the label or the macro */
const AIR = { base: 0.003, rise: 0.022, macro: 0.0, label: 0.0 };
const P_CUT = 0.25;
const P_TABLE: Region = { panel: 'p2', x: 1.82, y: 0.2, w: 0.86, h: 0.2 };
/** 9:16 L3: cut to P_TABLE at UNWRITE_DUR + P_CUT (off since the polish pass: a jump cut onto nearly the same framing) */
const P_TABLE_CUT = false;
const P_VOICE_HOLD = 0.45;
/** 9:16 L4 ("If we lift up our voice"): the border's width in the frame (× R_BORDER's w) and where its centre sits down
 * the frame (round 3: at 0.62 / 0.42 the living were small at the top of the frame over a bare half of wall; now
 * closer and lower, the hem just over the lyric tape, held still at panel-x `x` with two voices whole, as the final's
 * 9:16 voices) */
const P_BORDER = { x: 4.55, portraitW: 0.42, top: 0.58 };
/** 16:9 L4: where the border's centre sits down the frame (sweep 7: at 0.42 the hem stood at two thirds of the frame
 * over a bare band of wall above the read-along, both aspects; now the cloth comes down to just over the read-along,
 * and 9:16 is nearer: the voices larger, no bare wall) */
const L_BORDER_TOP = 0.52;
const P_COUNT: Region = { panel: 'p2', x: 5.5, y: 0.23, w: 0.62, h: 0.22 };
const P_AFTER: Region = { panel: 'p2', x: 5.0, y: 0.37, w: 0.7, h: 0.13 };
const PFULL = { portraitW: 1, top: 0.44 };
/** each beat's angle off square-on (deg; + from the west, the cloth receding east; − from the east). Sweep 7 (Depth):
 * 22° as v1's cloth shots (they were 7-17°, b-shot's sideK 0.12-0.3), the lens opened by `apK` (the aperture as a share
 * of the eye's distance; `papK` 9:16) so the near and far cloth soften while the region's centre stays sharp; the label
 * (L6) and the pull back (L7) are not cloth shots */
const ANGLE = { l1: 22, l2: -22, l3: 22, l4: -22, l5: -22, l8: -22, apK: 0.01, papK: 0.007 };
/**
 * L1 (sweep 9, critic #4): the chorus opens close on WAR, its middle letter already gone (v2's "decide"), as its needle
 * draws the rest out from "life": the hook's first image is the war coming undone (it was a wide of Panel 2, half the
 * frame dark wall, WAR a small word). One slow push from `a` to `b` over the shot: the frame's centre's offset from
 * WAR's centre (m, + east / up) and its width on the cloth (m); 16:9 seen from the west (ANGLE.l1), 9:16 (`pa`, `pb`)
 * square-on to the tall frame (`top`: where the centre sits down it). L2 then cuts round to the whole caption.
 */
const L1_WAR = { a: { dx: 0.04, dy: 0.0, w: 0.26 }, b: { dx: 0.036, dy: 0.0, w: 0.225 }, yaw: 14, pa: { dx: 0.02, dy: -0.015, w: 0.22 }, pb: { dx: 0.018, dy: -0.013, w: 0.19 }, pyaw: 18, top: 0.4 };
/** L1's needle: a large crewel needle (as v2's), so it reads at this distance */
const L1_NEEDLE = { r: 0.00072, len: 0.052 };
/** 9:16 L2 (sweep 7): framed on the hanging as L1 (it was the band over a bare wall), cut round to `yaw`° from the EAST
 * (the reverse of L1's angle) and trucking slowly west with the needles as the rest of the war caption is drawn out:
 * from its east end (WAR's ink) at the frame's east edge to HERE at its west (`edge` m of linen beyond each), eased
 * over the shot, so each word is seen as its thread comes out */
const P_CAP = { yaw: -36, edge: 0.03 };
/** 9:16 L3 (sweep 7): cut back round to `yaw`° from the west on HERE THEY … (`lead` m of linen west of the caption) as
 * the un-write caption is stitched, framed on the hanging as L1; one slow move east with its needle that eases back a
 * little (the framed height HANG_P.h → `h1` m, its centre `top0` → `top1` down the frame, so the hem stays just over the
 * read-along) and settles `settle` s after the caption's last stitch on HERE THEY UN-WRITE A FATE ALREADY WRITTEN and
 * HERE THEY TALK FOR FORTY YEARS (stitched under it before the cut) both whole, `edge` m of linen beyond them; held.
 * `bal`: where the frame's centre sits in the room the captions leave (0: they touch its east edge, 1: its west); past
 * a half, as the far (east) side's linen reads narrower on screen */
const P_UNWRITE = { yaw: 40, lead: 0.03, h1: 0.85, top0: HANG_P.top, top1: 0.46, edge: 0.012, bal: 0.62, settle: 0.3 };
const NEEDLES = 6;

let hall: Hall;
let w2: StitchWork, w2c: StitchWork, w2k: StitchWork, w2f: StitchWork, w1: StitchWork;
let lab: WlLabel;
let needles: Needle[] = [];
let T: Ch1Times;
let boxes: Record<string, { x0: number; y0: number; x1: number; y1: number }> = {};

/** the people of city B (v2-panel FOLK) stitched one by one: from this long after "win" to this long after the held note's end (s) */
const FOLK_AT = { lead: 0.1, past: 1.2, relief: 2.5 };

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    initDawn(ctx.clock);
    T = ch1Times(ctx);
    hall = new Hall();
    ctx.group.add(hall.group);
    const len = (id: string) => PANELS[id].x1 - PANELS[id].x0;
    const borders = (id: 'p1' | 'p2', seed: number) => [
      ...borderPlan({ band: 'lower', x0: 0, x1: len(id), y0: 0, h: 0.08, seed, specials: BORDER_PANEL[id].lower }).items,
      ...borderPlan({ band: 'upper', x0: 0, x1: len(id), y0: 0.42, h: 0.08, seed: seed + 5, specials: BORDER_PANEL[id].upper }).items,
    ];
    // the fate (with the designer's ink under it, which the unpicking reveals) and the work (no ink: it wasn't
    // drawn in advance) as two works on the same cloth
    const fate = panel2Fate().items;
    const isCap = (it: { id?: string }) => (it.id ?? '').startsWith('war.cap');
    w2 = new StitchWork({ items: [...borders('p2', 23), ...fate.filter((it) => !isCap(it))] }, { surface: panelSurface('p2'), at: [PANELS.p2.x0, 0], inkUnder: true, ink: GHOST_INK });
    // the war caption on its own work, so its ink can go: HERE THEY UN-WRITE … is stitched where it stood, and two
    // captions on one spot were unreadable (GHOST_FADE)
    w2c = new StitchWork({ items: fate.filter(isCap) }, { surface: panelSurface('p2'), at: [PANELS.p2.x0, 0], inkUnder: true, ink: GHOST_INK });
    w2k = new StitchWork({ items: [...panel2Work().items, ...panel2Voices().items] }, { surface: panelSurface('p2'), at: [PANELS.p2.x0, 0] });
    // the town's people on their own work over the town, their threads standing proud of its fills (FOLK_AT.relief)
    w2f = new StitchWork(panel2Folk(), { surface: panelSurface('p2'), at: [PANELS.p2.x0, 0], relief: FOLK_AT.relief });
    // Panel 1 too, for the pull back along the wall
    w1 = new StitchWork({ items: [...borders('p1', 11), ...panel1().items] }, { surface: panelSurface('p1'), at: [PANELS.p1.x0, 0] });
    ctx.group.add(w2.group, w2c.group, w2k.group, w2f.group, w1.group);
    // THE UNPICKING (the war's threads drawn out; holes and the ink line left)
    // WAR's middle letter came out in v2 on "decide" (v2-panel warLift, the same windows: long gone by now); the rest
    // of WAR is drawn out from "life"
    const lift = warLift(w2c, v2Times(ctx).decide);
    for (const [id, u0, u1] of lift) w2c.unpickItem(id, u0, u1);
    for (const [id, u0, u1] of warRest(w2c, lift.map((l) => l[0]), WAR_OUT[0], WAR_OUT[1])) w2c.unpickItem(id, u0, u1);
    // each stitch rises in a loop before it comes out, as on "decide" (v2-panel WAR_LIFT.pull)
    w2c.pull = WAR_LIFT.pull;
    w2c.unpick('war.cap.a', T.breath + 0.2, T.breath + 0.2 + CAP_OUT_DUR);
    w2c.unpick('war.cap.b', T.breath + 0.4, T.breath + 0.4 + CAP_OUT_DUR);
    w2.unpick('war.missile', T.we, T.we + MISSILES_OUT_DUR);
    w2.unpick('war.fire', T.we + 0.3, T.we + 0.3 + FIRE_OUT_DUR);
    w2.unpick('war.tag.fire', T.we + 0.2, T.we + 0.9);
    w2.unpick('war.dead', T.if, T.if + DEAD_OUT_DUR);
    w2.unpick('war.tag.dead', T.if, T.if + 0.6);
    w2.unpick('war.fallout', T.if + 0.1, T.if + 0.1 + FALLOUT_OUT_DUR);
    w2.unpick('war.fallout.farm', T.voice - FARM_OUT.lead, T.voice - FARM_OUT.end);
    w2.unpick('war.tag.fallout', T.where2 - 0.4, T.where2 + 0.3);
    // THE WORK, stitched in its place
    w2k.schedule('work.cap.unwrite', T.unwrite, T.unwrite + UNWRITE_DUR);
    stitchInOrder(w2k, T.we + TALK_AT, T.we + TALK_AT + TALK_DUR, TALK_ORDER);
    w2k.schedule('work.hotline', T.we + HOTLINE_AT, T.we + HOTLINE_AT + HOTLINE_DUR);
    w2k.schedule('work.cap.hotline', T.we + HOTLINE_AT + HOTLINE_DUR - 0.2, T.if - 0.05);
    w2k.schedule('work.voices', T.voice - VOICES_LEAD, T.voice);
    stitchInOrder(w2k, T.where2 + SIGN_AT, T.where2 + SIGN_AT + SIGN_DUR, SIGN_ORDER);
    w2k.schedule('work.count', T.where2 + COUNT_AT, T.where2 + COUNT_AT + COUNT_DUR);
    if (ctx.cin.portrait) w2k.schedule('work.goldband', T.voice + BAND_P.from, T.voice + BAND_P.to);
    else w2k.schedule('work.goldband', T.where2 + BAND_AT, T.where2 + AFTER_AT - 0.04);
    w2k.schedule('work.after', T.where2 + AFTER_AT, T.where2 + AFTER_AT + AFTER_DUR);
    // the town's people come out as the "win" is held
    w2f.schedule('work.folk', T.win + FOLK_AT.lead, T.winEnd + FOLK_AT.past);
    for (const k of ['war.cap.war', 'war.cap.a', 'war.cap.b']) boxes[k] = w2c.bounds(k);
    for (const k of ['work.talk', 'work.hotline', 'work.cap.unwrite', 'work.talk.cap']) boxes[k] = w2k.bounds(k);
    for (let i = 0; i < 7; i++) boxes[`war.missile.${i}`] = w2.bounds(`war.missile.${i}`);
    // the macro on "And win": city B standing whole, the holes and ink of the flames that never burned round its
    // roofs, in the sun's first raking light (A's sliver along the north wall reaches panel-local x 0–4)
    const fb = w2.bounds('war.fire');
    const fx = (fb.x0 + fb.x1) / 2 - PANELS.p2.x0, fy = (fb.y0 + fb.y1) / 2;
    R_HOLES = { panel: 'p2', x: fx - 0.04, y: fy - 0.01, w: 0.5, h: 0.19 };
    R_HOLES2 = { panel: 'p2', x: fx + 0.02, y: fy - 0.005, w: 0.4, h: 0.15 };
    for (let i = 0; i < NEEDLES; i++) {
      // the first (WAR's, in L1's close) a large crewel needle, as v2's on "decide"
      const n = new Needle({ thread: WL.walnut, ...(i === 0 ? L1_NEEDLE : {}) });
      needles.push(n);
      ctx.group.add(n.group);
    }
    // the museum label under Panel 2
    // 9:16 prints the card narrower with bigger type (as the bridge's and the prayer's: d-label-shot LABEL_W), so its
    // title reads in the tall frame (window 10: the 16:9 card was a small block in a bare wall)
    lab = await WlLabel.create(ctx.cin, { label: SHARED.panels.war.label, id: 'life/ch1/label', medium: LATER_MEDIUM, ...(ctx.cin.portrait ? { width: LABEL_W.w9, body: LABEL_W.body } : {}) });
    ctx.group.add(lab.group);
    // 16:9 hangs it just under the hem (d-label-shot HEM), 9:16 under the dado rail
    hall.hangLabel(lab, 'p2', LABEL_X, hemSill(ctx.cin.portrait));
    await hallWarm(ctx);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const cin = ctx.cin;
    const t = sub.t, ft = sub.frameT;
    hall.update(t, cin);
    w2.update(ft);
    w2c.update(ft);
    // the old caption's ink goes as the new one comes
    w2c.inkOpacity = GHOST_INK * (1 - smooth(seg(ft, T.we - GHOST_FADE.lead, T.unwrite + GHOST_FADE.lag)));
    w2k.update(ft);
    w2f.update(ft);
    w1.update(ft);
    for (const n of needles) n.group.visible = false;
    const starts = [0, T.breath0 - 0.1, T.we - 0.1, T.if - 0.1, T.where2 - 0.1, T.its - 0.1, T.rise - 0.1, T.and - 0.1];
    const k = shotAt(starts, ft);
    // 9:16 (window 12): the card under the hem from its own shot (k 5) on, so the Rise move after it finds it there
    // (108.5, 111.0); under the dado rail before; 16:9 under the hem all section (no other shot of ch1 reaches it)
    if (cin.portrait) hall.hangLabel(lab, 'p2', LABEL_X + (k === 5 && LABEL_HEM9.on ? LABEL_HEM9.dx : 0), hemSillIf(true, k >= 5, LABEL_HEM9.on));
    // 16:9: under the hem, but under the dado rail in the Rise shot's wider frame (RISE_WHOLE16: it cut the card's corner)
    else hall.hangLabel(lab, 'p2', LABEL_X, hemSillIf(false, !(k === 6 && RISE_SHOT === 'along' && RISE_WHOLE16.on)));
    let riseAir = AIR.base, riseEx = 1;
    if (k === 0) {
      // close on WAR (L1_WAR): one slow push
      const b = boxes['war.cap.war'];
      const wx = (b.x0 + b.x1) / 2 - PANELS.p2.x0, wy = (b.y0 + b.y1) / 2;
      const P = cin.portrait;
      const A = P ? L1_WAR.pa : L1_WAR.a, B = P ? L1_WAR.pb : L1_WAR.b;
      const reg = (q: typeof A): Region => ({ panel: 'p2', x: wx + q.dx, y: wy + q.dy, w: q.w, h: 0.05 });
      shootRegion(cin, lerpRegion(reg(A), reg(B), t, T.where - 0.1, T.breath0 - 0.1), shotOpts(cin, P ? L1_WAR.pyaw : L1_WAR.yaw, { top: L1_WAR.top, portraitW: 1, fillW: 1 }));
      unpickNeedle(0, 'war.cap.war', t, WAR_OUT[0], WAR_OUT[1]);
    } else if (k === 1) {
      if (cin.portrait) {
        const e = hangEdges(cin, P_CAP.yaw, SHOT.pfov);
        const x0 = Math.max(boxes['war.cap.war'].x1, boxes['war.cap.b'].x1) - PANELS.p2.x0 + P_CAP.edge - e.east;
        const x1 = Math.min(x0, boxes['war.cap.a'].x0 - PANELS.p2.x0 - P_CAP.edge + e.west);
        const u = minJerk(Math.min(1, Math.max(0, (t - T.breath0) / (T.we - 0.1 - T.breath0))));
        shootRegion(cin, hangRegion('p2', x0 + (x1 - x0) * u), shotOpts(cin, P_CAP.yaw, hangOpts()));
      }
      else shootRegion(cin, lerpRegion(R_CAP, R_CAP2, t, T.breath0, T.we), shotOpts(cin, ANGLE.l2, { portraitW: 0.72 }));
      unpickNeedle(0, 'war.cap.war', t, WAR_OUT[0], WAR_OUT[1]);
      unpickNeedle(1, 'war.cap.a', t, T.breath + 0.2, T.breath + 0.2 + CAP_OUT_DUR);
      unpickNeedle(2, 'war.cap.b', t, T.breath + 0.4, T.breath + 0.4 + CAP_OUT_DUR);
    } else if (k === 2) {
      const tc = T.unwrite + UNWRITE_DUR + P_CUT;
      if (!cin.portrait) shootRegion(cin, lerpRegion(R_SEA, R_SEA2, t, T.we, T.if), shotOpts(cin, ANGLE.l3));
      // 9:16: framed on the hanging (P_UNWRITE), from HERE THEY … east and a little back to the whole caption, held
      else if (P_UNWRITE.h1 > 0) {
        const P = P_UNWRITE, uw = boxes['work.cap.unwrite'], tk = boxes['work.talk.cap'], x00 = PANELS.p2.x0;
        const e0 = hangEdges(cin, P.yaw, SHOT.pfov), e1 = hangEdges(cin, P.yaw, SHOT.pfov, P.h1);
        const xs = uw.x0 - x00 - P.lead + e0.west;
        // the end: both captions inside the frame, centred in the room left
        const lo = Math.max(uw.x1, tk.x1) - x00 + P.edge - e1.east, hi = Math.min(uw.x0, tk.x0) - x00 - P.edge + e1.west;
        const xe = lo + (hi - lo) * P.bal;
        const u = minJerk(Math.min(1, Math.max(0, (t - (T.we - 0.1)) / (T.unwrite + UNWRITE_DUR + P.settle - (T.we - 0.1)))));
        const h = HANG_P.h + (P.h1 - HANG_P.h) * u;
        shootRegion(cin, hangAt('p2', xs + (xe - xs) * u, h), shotOpts(cin, P.yaw, hangAtOpts(P.top0 + (P.top1 - P.top0) * u)));
      }
      // (before sweep 7: held in the unpicking's own framing R_CAP2, the panel a band across the tall frame)
      else if (ft < tc || !P_TABLE_CUT) shootRegion(cin, R_CAP2, shotOpts(cin, ANGLE.l2, { portraitW: 0.72 }));
      else shootRegion(cin, P_TABLE, shotOpts(cin, ANGLE.l3, PFULL));
      for (let i = 0; i < 4; i++) unpickNeedle(i, `war.missile.${i * 2}`, t, T.we, T.we + MISSILES_OUT_DUR);
      stitchNeedle(4, 'work.talk', ft, t);
      stitchNeedle(5, 'work.cap.unwrite', ft, t);
    } else if (k === 3) {
      if (cin.portrait && ft >= T.voice + P_VOICE_HOLD) shootRegion(cin, P_COUNT, shotOpts(cin, ANGLE.l5, PFULL));
      else if (cin.portrait) shootRegion(cin, { ...R_BORDER, x: P_BORDER.x }, shotOpts(cin, ANGLE.l4, { top: P_BORDER.top, portraitW: P_BORDER.portraitW }));
      else shootRegion(cin, lerpRegion(R_BORDER, R_BORDER2, t, T.if, T.where2), shotOpts(cin, ANGLE.l4, { top: L_BORDER_TOP }));
    } else if (k === 4) {
      if (!cin.portrait) shootRegion(cin, lerpRegion(R_SIGN, R_AFTER, t, T.where2 - 0.1, T.its - 0.1), shotOpts(cin, ANGLE.l5));
      // 9:16: framed on the hanging (b-shot HANG_P: it was a band across the middle of the tall frame)
      else shootRegion(cin, hangRegion('p2', P_AFTER.x), shotOpts(cin, ANGLE.l5, hangOpts()));
    } else if (k === 5) {
      if (cin.portrait && LABEL_HEM9.on) {
        // 9:16: as 16:9, the card under Panel 2's hem, the lower border across the frame's top, the read-along under it
        const p = hemPose([lab], 40, cin.aspect, { fill: LABEL_HEM9.fill, tape: LABEL_HEM9.tape, show: LABEL_HEM9.show });
        cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: 0.0012 });
      } else if (cin.portrait) {
        const p = lab.frameOn({ fov: 40, aspect: cin.aspect, fill: 0.86, offset: [0.03, 0.0] });
        // keep the card above the lyric tape: aim a little below the card's centre
        const lower = new THREE.Vector3(0, -0.035 * 1.6, 0);
        cin.shot(p.pos.clone().add(lower), p.target.clone().add(lower), { fov: p.fov, focus: p.focus, aperture: 0.0012 });
      } else {
        // 16:9: the card under Panel 2's hem, the cloth's lower border across the frame's top (d-label-shot HEM)
        const p = hemPose([lab], 26, cin.aspect);
        cin.shot(p.pos, p.target, { fov: p.fov, focus: p.focus, aperture: 0.0012 });
      }
      METER.p.copy(lab.face());
      METER.n.copy(lab.normal());
    } else if (k === 6 && RISE_SHOT === 'along') {
      const R = RISE_ALONG;
      const u = minJerk(Math.min(1, Math.max(0, (t - T.rise) / (T.and - T.rise - RISE_PACE.end))));
      const x = R.x0 + (R.x1 - R.x0) * u;
      const f = panelFrame('p2');
      // 16:9: the signers whole over the crowd (RISE_WHOLE16)
      const W16 = !cin.portrait && RISE_WHOLE16.on ? RISE_WHOLE16 : null;
      const ey = cin.portrait ? R.py : W16 ? W16.y : R.y, ly = cin.portrait ? R.ply : W16 ? W16.ly : R.ly;
      const pos = panelPoint('p2', x, ey[0] + (ey[1] - ey[0]) * u).addScaledVector(f.normal, W16 ? W16.out : R.out);
      const target = panelPoint('p2', x + (W16 ? W16.ahead : R.ahead), ly[0] + (ly[1] - ly[0]) * u);
      cin.shot(pos, target, { fov: cin.portrait ? R.fov[1] : W16 ? W16.fov : R.fov[0], focus: pos.distanceTo(target), aperture: R.ap });
      METER.p.copy(target);
      METER.n.copy(f.normal);
    } else if (k === 6) {
      const a = regionPose(cin, RISE_FROM, SHOT);
      const s = minJerk(Math.min(1, Math.max(0, (t - T.rise) / (T.and - T.rise - RISE_PACE.end))));
      const u = (cin.portrait ? RISE_PACE.on.portrait : RISE_PACE.on.landscape) ? risePace(s) : s;
      // the shaft grows as the hall opens up (thin while the captions are still in frame)
      riseAir = AIR.base + (AIR.rise - AIR.base) * u * u;
      riseEx = 1 + (RISE_EXPOSURE - 1) * u;
      const end = cin.portrait ? RISE_TO_P : RISE_TO;
      const pos = a.pos.clone().lerp(end.pos, u);
      const target = a.target.clone().lerp(end.target, u);
      const fov = a.fov + ((cin.portrait ? RISE_TO_P.fov : RISE_TO.fov) - a.fov) * u;
      cin.shot(pos, target, { fov, aperture: 0.002 });
      METER.p.copy(a.subject).lerp(end.target, u);
      METER.n.set(0, 0, 1);
    } else {
      shootRegion(cin, lerpRegion(R_HOLES, R_HOLES2, t, T.and, T.and + 7), shotOpts(cin, ANGLE.l8, { portraitW: 0.75 }));
    }
    for (const w of [w1, w2, w2c, w2k, w2f]) w.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    hall.air = k === 6 ? riseAir : k === 7 ? AIR.macro : k === 5 ? AIR.label : AIR.base;
    hallGrade(cin, t, { meter: { p: METER.p, n: METER.n }, exposure: k === 5 ? LABEL_EXPOSURE : k === 6 ? riseEx : 1 });
    if (k === 5) labelGrade(cin); // the label is read: no bloom or halation on its near-black print
  },
  lyrics: () => ({ ...LIFE, place: 'low' }),
};

/** a cloth shot's options: its angle (deg, ANGLE) and the lens opened with the distance (ANGLE.apK) */
function shotOpts(cin: { portrait: boolean }, yaw: number, o: ShotOpts = {}): ShotOpts {
  return { ...SHOT, yaw, apK: cin.portrait ? ANGLE.papK : ANGLE.apK, ...o };
}

/** a needle drawing a thread out: it travels from the item's east end to its west as [u0, u1] runs */
function unpickNeedle(i: number, id: string, t: number, u0: number, u1: number) {
  const b = boxes[id];
  if (!b || t < u0 - 0.3 || t > u1 + 0.2) return;
  const u = Math.min(1, Math.max(0, (t - u0) / (u1 - u0)));
  const surf = panelSurface('p2');
  const x = b.x1 - (b.x1 - b.x0) * u, y = (b.y0 + b.y1) / 2;
  const at = surf.point(x, y);
  const nrm = surf.normal(x, y);
  const tip = at.clone().addScaledVector(nrm, 0.002 + 0.002 * Math.sin(t * 9 + i));
  const eyeDir = new THREE.Vector3(0.75, 0.15, 0).addScaledVector(nrm, 0.65);
  needles[i].pose({ tip, eyeDir, visible: true });
}

/** a needle at the working edge of a stitching item, its tail of wool back to the cloth */
function stitchNeedle(i: number, id: string, ft: number, t: number) {
  void t;
  const e = w2k.edge(id, ft);
  if (!e.active) return;
  const nrm = e.normal.clone();
  const tip = e.world.clone().addScaledVector(nrm, -0.002);
  const eyeDir = nrm.clone().multiplyScalar(0.9).add(new THREE.Vector3(e.dir[0] * 0.3, e.dir[1] * 0.3 + 0.1, 0));
  const eye = tip.clone().addScaledVector(eyeDir.clone().normalize(), 0.042);
  const back = e.world.clone().addScaledVector(nrm, 0.0015);
  needles[i].pose({ tip, eyeDir, threadTo: [eye.clone().lerp(back, 0.5).addScaledVector(nrm, 0.012), back], visible: true });
}

void panelPoint;
export default section;

/** the pull back's progress u for an eased share σ of its screen travel (RISE_PACE: inverts σ(u) by bisection) */
function risePace(sig: number) {
  const { p, b } = RISE_PACE;
  const f = (u: number) => (1 - b) * (1 - Math.pow(1 - u, p)) + b * u;
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (f(m) < sig) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
