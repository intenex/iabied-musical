import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { SHARED, LABEL_KIT } from '../copy.ts';
import { Hall, initDawn, hallGrade, hallWarm, hallPlace, HALL_U, wlLit, dawn, lampAt, lampColour } from '../../../heroes/wl-hall.ts';
import { setHallLight } from '../../../heroes/wl-light.ts';
import { Needle } from '../../../heroes/wl-stitch.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { WlFrame, FRAME } from '../../../heroes/wl-frame.ts';
import { clamp01, smooth, seg, easeInOutCubic } from '../../../kit/anim.ts';
/** smoothstep of x across [a, b] */
const ss = (a: number, b: number, x: number) => smooth(seg(x, a, b));
import { SamplerFrame } from './prayer-frame.ts';
import { SC } from './prayer-sampler.ts';
import { dTimes, type DTimes } from './d-time.ts';
import { LabelShot, LABEL_W, readBlocks, READ9_SPLIT, P7_HEM, underPose } from './d-label-shot.ts';
import { SFRAME, PICTURE_LIGHT } from './prayer-frame.ts';
import { PITCH, ROWS } from './prayer-sampler.ts';
import { panel7 } from './bridge-panel.ts';
import { setVoid } from '../palette.ts';

/**
 * PRAYER (builder D) · 216.72–240.10 · the choir a cappella, then the narrator spoken over a held chord; the key
 * change's full-band hit lands inside it (239.26). docs/storyboard-19.md › PRAYER.
 *
 * Shots (chosen on sub.frameT, moving on sub.t):
 *   P0  prayerOn → may − CUT_LEAD   the bridge's last shot held: Panel 7's museum label (Lewis), read to the end
 *                                   (d-label-shot.ts: the same camera in both sections, so the cut is seamless)
 *   P1  → fade                      THE SAMPLER on the south wall between two bright windows, in the shade:
 *                                   stillness; the verse cross-stitched word by word as it's sung ("May we be
 *                                   wrong, / all of us who warned / and shamed for how wrong we were"), the needle
 *                                   at the working cell; a slow push in to the verse
 *   P2  fade → andM − 0.1           "Fade away, forgotten": line 4 goes in, then YEARS PASS in a locked-off
 *                                   time-lapse: the morning sun's patch through the east window slides across it
 *                                   in one slow day (DAYS), the needle races through the rest (lines 5–6, the house,
 *                                   WROUGHT BY…), the colours bleach, dust gathers on the glass
 *   P3  andM → LABEL_AT             "And may humanity live happily ever after": a slow tilt down the faded verse to
 *                                   the little house with the family, their dog and the apple trees, and WROUGHT BY
 *                                   ALL OF US WHO WARNED
 *   P4  LABEL_AT → but − 0.02       the sampler's museum label, hung under the frame for this read ("Its colours have faded in the sun,
 *                                   as its makers hoped" · "But they will not put their last hope in doing nothing.")
 *   P5  but → 240.10                SNAP BACK TO NOW: macro on the last panel's linen (E's frame); on "not" the
 *                                   gold-threaded needle pierces the linen at the IF's first stitch; on "nothing."
 *                                   the thread is drawn through, snapping taut on the key change's hit (239.26) as
 *                                   the light floods (A's dawn step 5); the lens HOLDS through the hit (the polish
 *                                   pass, 2026-10-23: no pull back, no kick; the light is the hit); E's final cuts in
 *                                   on its downbeat
 * Lyrics: the choir's lines as cross stitch on tape (`sampler`), mode 'quiet' while the sampler shows the same words;
 * the spoken line on the printed slip (`spoken`), low, clear of the needle.
 */

// ---------------------------------------------------------------- tweakables
/** the sampler shot starts this long before the choir's "May" (a cut in the silence) */
const CUT_LEAD = 0.34;
/** the pilaster's depth off the south wall (wl-hall: the shallow pilasters between the south windows); the sampler
 * hangs on its face, the label on the wall beside it */
const PILASTER = 0.08;
/** P1's opening: the camera this far out from the sampler (m, across the hall), offset along the wall and up, aiming a little above the frame
 * (window 4: 9:16 opens nearer, d9 2.2 (was 3.6), the sampler about three quarters of the tall frame's width, aimed at
 * its middle (ty9 0, was 0.12) so it sits clear above the read-along; it opened as a small square on a bare wall.
 * Sweep 2026-10-30: 16:9 likewise, d 3.0 (was 9.6) and aimed at its middle (ty 0.02, was 0.25): it opened on a tiny
 * frame on a bare white wall for ~3 s while "May we be wrong" was stitched into it unreadably small, 218.3-221.5) */
const OPEN = { d: 2.5, d9: 2.0, dx: 0.0, dy: 0.05, ty: 0.02, ty9: 0.0 };
/** a word's crosses are worked over its sung length, within these bounds (s) */
const WORD_MIN = 0.28;
const WORD_MAX = 0.9;
/** "Fade away, forgotten": the time-lapse runs from "forgotten" for this long (s); the needle finishes the rest in RUSH s */
const LAPSE_LEAD = 0.15;
const RUSH = 0.85;
/**
 * "And may humanity live happily ever after" is stitched AS IT IS SUNG (sweep 10 round 3, critic #5): in the lapse's
 * last second the two lines, the house, the family, the trees and the dog all stitched on in about 20 frames (the RUSH),
 * a line before it was sung. Now the lapse holds at FADE AWAY · FORGOTTEN, and P3 is one still framing of the sampler's
 * lower part (the last two lines, the house, WROUGHT BY) with a slow push (`push`, a share of the distance): the
 * lines' top `top` down the frame (so the line above stays out of it), WROUGHT BY's foot at `foot16` / `foot9` (clear
 * over the read-along), at most `fill16` / `fill9` of the width: each word is worked on its own sung time, the house and family from `house[0]` to
 * `house[1]` (words of the line: the picture of the line grows as it is sung), WROUGHT BY from `wrought[0]` to
 * `wrought[1]`. P3 cuts to the label before "after" is sung, so the last word is worked just ahead of the cut (done
 * `cutGap` s before it, over at least `minDur`). `fadeLapse`: the share of the fading done in the lapse; the rest
 * runs on across this shot, so the new stitches go on fading with the old. `on: false` = the rush and the tilt, as before.
 */
const LAST_LINE = { on: true, top: 0.035, foot16: 0.75, foot9: 0.7, fill16: 0.96, fill9: 0.94, push: 0.025, house: ['humanity', 'ever'] as const, wrought: ['liveH', 'ever'] as const, cutGap: 0.06, minDur: 0.3, fadeLapse: 0.6 };
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('wllast') === '0') LAST_LINE.on = false;
/** how many days (sun crossings) pass in the time-lapse, and how faded and dusty it ends (0..1). Each day is one
 * swell of light over the sampler, so a day never runs shorter than DAY_MIN (s): photosensitive safety, never three
 * flashes a second (round 3: 6 days in the 1.5 s lapse swelled the frame's light ~4 times a second, luma jumping
 * 170 <-> 209; now one slow day: the sun's patch slides across once while the colours bleach and the dust gathers) */
const DAYS = 1;
const DAY_MIN = 1.2;
const FADE_END = 0.55;
const DUST_END = 0.85;
/** the sun through the east window during the time-lapse: azimuth sweep (deg, north of east = negative), altitude */
const LAPSE_AZ: [number, number] = [-38, -18];
const LAPSE_ALT = 9;
/** the time-lapse sun's colour at its brightest (linear; the patch should glow, not blow out) */
const LAPSE_SUN: [number, number, number] = [1.15, 0.92, 0.66];
/** the day's light swells in and out as sin(π·phase)^LAPSE_SWELL: 2 eases the patch onto the sampler (at 1 the frame
 * brightened by 30 luma levels in 6 frames as the patch came on) */
const LAPSE_SWELL = 2;
/** the time-lapse's exposure (× the meter's: it meters the shade, the patches pass over it) */
const LAPSE_EXPOSURE = 0.85;
/**
 * The lapse's sun as light in the room (sweep 10 round 4, critic 4 #4): the patch came up over the sampler and the
 * wall in four frames on "forgotten" and dropped again within a second (luma 108 -> 132 in 0.1 s): a flash in the
 * calmest bar of the song. Now the sun comes round over the whole locked-off shot: from `lead` s after the cut on
 * "Fade" to the lapse's end, `peak` x LAPSE_SUN at its height, the window's bars sliding across the sampler from
 * `az[0]` to `az[1]` (deg; the sampler stays inside the east window's patch all the way, so no edge of the patch
 * sweeps the frame), swelling and going as sin(pi * phase)^`swell`. The fading and the dust still run from
 * "forgotten" (the lapse's own clock). `on: false` (or `&wllapse=0`) = the pulse as before.
 */
const LAPSE_LIGHT = { on: true, lead: 0.0, peak: 0.4, swell: 2, az: [-33, -23] as [number, number] };
if (typeof location !== 'undefined') {
  const q = new URLSearchParams(location.search);
  if (q.get('wllapse') === '0') LAPSE_LIGHT.on = false;
  // A/B: &wllapsek=peak,az0,az1,lead
  const k = (q.get('wllapsek') ?? '').split(',').map(Number);
  if (k.length >= 1 && q.get('wllapsek')) {
    if (Number.isFinite(k[0])) LAPSE_LIGHT.peak = k[0];
    if (Number.isFinite(k[1])) LAPSE_LIGHT.az[0] = k[1];
    if (Number.isFinite(k[2])) LAPSE_LIGHT.az[1] = k[2];
    if (Number.isFinite(k[3])) LAPSE_LIGHT.lead = k[3];
  }
}
/** probe only: &wllph=<phase 0..1> freezes the lapse's sun at that phase at full `peak` (to see where the patch lies) */
const LAPSE_PROBE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wllph') ? Number(new URLSearchParams(location.search).get('wllph')) : -1;
/** P3 → P4: when the camera moves to the sampler's label (s before the spoken "But") */
const LABEL_LEAD = 2.75;
/** 9:16 (window 12): in P4 only (a cut in and out; beside the frame it is off the tall frames of P1-P3, and hung under
 * the frame all prayer it showed at their foot, cut by the frame's edge and the read-along, 219.0-233.4) the sampler's
 * card hangs centred under the glazed frame (`gap` m under the moulding) and P4 frames it as the cards under the
 * hanging (d-label-shot underPose): `show` m of the frame's foot across the top (the moulding and its gilt slip; 0.13
 * showed the linen and the last row too, but the card fell to ~0.7 of the width), the card at most `fill` of the width,
 * the read-along's share `tape` under it. It sat beside the frame, at the tall frame's top over bare wall */
const SAMPLER_CARD9 = { on: true, gap: 0.035, show: 0.075, fill: 0.94, tape: 0.3 };
/** 16:9 the same (window 13): in P4 only the card hangs centred under the glazed frame and is framed under it, held
 * still (`show` m of the frame's foot across the top, the card at most `fill` of the width, as the cards under the
 * hanging, ~0.45; the read-along's share `tape`, room for the taller panel of the spoken "But…" as it comes in). It was
 * the card beside the frame at 0.74 of the width on bare wall, pushed in, its foot under the read-along (233.8-236.2) */
const SAMPLER_CARD16 = { on: true, show: 0.075, fill: 0.5, tape: 0.3 };
/** the glazed frame's outer foot below the sampler's centre (m) */
const FRAME_FOOT = (ROWS * PITCH) / 2 + SFRAME.margin + SFRAME.slip + SFRAME.mould;
/** 9:16: the lens moves on to the label's last two blocks this long before "But" (s); only when d-label-shot's
 * READ9_SPLIT is on (round 3: off, the whole card is held, it fits above the read-along) */
const READ9_SECOND = 1.6;
/** P5: the needle's pierce takes this long from "not"; the pull runs from "nothing." to the hit */
const PIERCE_DUR = 0.42;
/** the camera kick on the hit (m); 0 since the polish pass (calm: the light floods a still frame) */
const HIT_KICK = 0;
/** the needle macro's aperture (a sliver of focus at 0.26 m) */
const MACRO_AP = 0.0014;
/** the hall's sunlit air per shot (wl-hall default 0.014): P1 opens with it across the hall and clears as the lens
 * nears the glass; none on the sampler and the labels; a little on the needle macro */
const AIR = { sampler: 0.01, macro: 0.006 };
/** the needle macro: distance (m) per aspect, how far below the hole the lens aims (so the hole sits high), a slight
 * angle; `reveal` (off since the polish pass) pulls back to the whole IF on the hit over revealDur */
const MACRO = { d16: 0.11, d9: 0.16, lift16: 0.012, lift9: 0.028, side: 0.22, reveal16: 0.42, reveal9: 0.62, revealDur: 0.8, reveal: false };
/** how far the needle goes in on "not" (0..1: at 1 it slides out of sight; less keeps its eye and gold thread in view) */
const PIERCE_MAX = 0.62;
/** the gold I is couched as the thread is drawn through, from this point of the pull (stitch.if ends at FRAME.ifSplit:
 * the whole I; wl-e's final starts from the same constant). How fast: `I_COUCH` */
const I_FROM_PULL = 0.5;
/**
 * P5, HOW THE GOLD I GOES ON (sweep 10 round 8; critic 8 defect 1: after 2.5 s of one slow stitch the whole outline of
 * the letter's foot appeared as a couched cord in ONE frame, 238.90 to 238.93, and the fill in the next five: a pop in
 * the calmest bar of the song). Now, at a hand's even pace:
 *   the outline's cord, from `from` of the pull (the thread starting to draw) to the key change's hit: `line` =
 *     [the share of its length this lens sees (down the foot's serif and along its base to the needle), the share of
 *     that time it takes]; the rest of the letter's outline (out of frame) goes on in the time left;
 *   then the fill, from the hit to `done` s before the cut to the final: `fill` = [the share of the fill's work this
 *     lens sees (the gold laid row by row across the foot, then couched down), the share of that time it takes].
 * Per aspect [16:9, 9:16] (the tall frame sees more of the letter). `on: false` (or `--q "&wlcouch=0"`) = the old
 * 0.37 s, outline and fill whole on the hit. A/B: `--q "&wlcouch=from,lineNear,lineSlow,fillNear,fillSlow,done"`.
 */
/**
 * The gold's fill at a hand's pace to the cut (sweep 10 round 9; critic 9 row 3: at round 8's `fill` the gold crossed
 * the part of the foot this lens sees in about 0.3 s (16:9) or 0.5 s (9:16) after the hit, the needle still, then sat
 * finished for half a second in the calmest bar). Measured in clips, the lens sees the first `fill[a][0]` of the fill's
 * work, so the gold now crosses it over `fill[a][1]` of the time from the hit to `done` s before the cut to the final:
 * about 0.68 s, finished about 0.1 s before the cut. Word times unchanged. `&wlfillpace=0` = before (round 8's pace).
 */
const FILL_PACE = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlfillpace') !== '0', fill: [[0.3, 0.92], [0.55, 0.92]], done: 0.06 };
/**
 * The 9:16 fill's pace (sweep 10 round 10; critic 10's `still there`: at 0.55 the gold crossed the tall frame's part of
 * the foot in about eight frames, 239.40-239.67: that lens sees only about the fill's first third, not 0.55). `near` is
 * the share of the fill laid over the first 0.92 of the time, as 16:9's: the gold now crosses the tall frame's foot from
 * about 239.46 to 239.90. `&wlfill9=0` = before (0.55).
 */
const FILL_PACE9 = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlfill9') !== '0', near: 0.36 };
if (FILL_PACE.on && FILL_PACE9.on) FILL_PACE.fill[1] = [FILL_PACE9.near, FILL_PACE.fill[1][1]];
const I_COUCH = (() => {
  const d = { on: true, from: 0.2, line: [[0.09, 0.7], [0.09, 0.7]], fill: FILL_PACE.on ? FILL_PACE.fill : [[0.6, 0.85], [0.6, 0.85]], done: FILL_PACE.on ? FILL_PACE.done : 0.1 };
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlcouch') : null;
  if (q === '0') d.on = false;
  else if (q) {
    const v = q.split(',').map(Number);
    if (Number.isFinite(v[0])) d.from = v[0];
    if (Number.isFinite(v[1]) && Number.isFinite(v[2])) d.line = [[v[1], v[2]], [v[1], v[2]]];
    if (Number.isFinite(v[3]) && Number.isFinite(v[4])) d.fill = [[v[3], v[4]], [v[3], v[4]]];
    if (Number.isFinite(v[5])) d.done = v[5];
  }
  return d;
})();
/**
 * P5's LIGHT IS HELD (sweep 10 round 8; critic 8 defect 2: in the shot's last 0.6 s the dawn's next step began, the
 * frame darkened by an eighth and the hill's brown cord went black from the left under a hard shadow: a light change
 * with no cause in the picture). The macro keeps the morning of its first frame ("But") to the cut; the final cuts in
 * with the risen light. `hold: false` (or `--q "&wlmacrolight=0"`) = the live dawn.
 */
/**
 * The read-along tape in 16:9's P1 (sweep 10 round 10; critic 10 W2: from across the hall the tape sat on the sampler
 * frame's lower moulding, about 218.1-221.3). `place` (0..1 of the frame's height; the kit's 'low' is 0.86) sets it a
 * few percent lower, on the wall under the frame, until the push carries the moulding down through it (about 221.3-222)
 * and off the frame. 9:16 and the other shots keep 'low'. `&wltape=0` = before.
 */
const TAPE16_P1 = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('wltape') !== '0', place: 0.89 };
const MACRO_LIGHT = { hold: typeof location === 'undefined' || new URLSearchParams(location.search).get('wlmacrolight') !== '0' };

// ---------------------------------------------------------------- state
let hall: Hall;
let sampler: SamplerFrame;
let needle: Needle;
let lab: WlLabel;
let frame: WlFrame;
let labelShot: LabelShot;
/** the sampler's card's two hangs (9:16 SAMPLER_CARD9) */
let labAt: { beside: THREE.Vector3; under: THREE.Vector3; yaw: number };
let T: DTimes;
const v = new THREE.Vector3();

/** the sampler's view: a target box (world centre, w, h) filling `fill` of the frame square-on */
function frameBox(cin: SectionCtx['cin'], c: THREE.Vector3, w: number, h: number, fill: number, fov: number) {
  const th = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const d = Math.max(h / fill / (2 * th), w / fill / (2 * th * cin.aspect));
  return { pos: c.clone().addScaledVector(sampler.normal, d), target: c.clone(), d };
}

/** an even pace over the part in frame: the first `near` of the work over the first `slow` of the time, the rest after */
const pace = (u: number, [near, slow]: number[]) => (u < slow ? (near * u) / slow : near + ((1 - near) * (u - slow)) / (1 - slow));
/** the gold I's progress in P5, 0..1 of the letter (wl-frame: its outline over [0, FRAME.ifLine], then its fill) */
function iCouch(ft: number, portrait: boolean) {
  if (!I_COUCH.on) return seg(ft, T.nothing + I_FROM_PULL * (T.hit - T.nothing), T.hit);
  const a = portrait ? 1 : 0;
  if (ft < T.hit) return FRAME.ifLine * pace(seg(ft, T.nothing + I_COUCH.from * (T.hit - T.nothing), T.hit), I_COUCH.line[a]);
  return FRAME.ifLine + (1 - FRAME.ifLine) * pace(seg(ft, T.hit, T.finalOn - I_COUCH.done), I_COUCH.fill[a]);
}
function shotAt(t: number) {
  if (t < T.may - CUT_LEAD) return 'P0';
  if (t < T.fade) return 'P1';
  if (t < T.andM - 0.1) return 'P2';
  if (t < T.but - LABEL_LEAD) return 'P3';
  if (t < T.but - 0.02) return 'P4';
  return 'P5';
}

/** the time-lapse's day clock: 0..DAYS across [lapse0, lapse1] */
function lapse(t: number) {
  const a = T.forgotten - LAPSE_LEAD;
  const b = T.andM - 0.25;
  return { k: clamp01((t - a) / (b - a)), a, b };
}

const section: CinemaSection = {
  async setup(ctx) {
    const { cin, clock, group } = ctx;
    initDawn(clock);
    T = dTimes(ctx);
    hall = new Hall({ motes: { n: 1800 } });
    group.add(hall.group);
    // the sampler hangs on the face of the shallow pilaster between the two south windows (wl-hall's room)
    const sp0 = hallPlace('sampler');
    const sp = { pos: sp0.pos.clone().addScaledVector(sp0.normal, PILASTER), normal: sp0.normal };
    sampler = new SamplerFrame({ pos: sp.pos, normal: sp.normal });
    group.add(sampler.group);
    // the verse: each word worked as it's sung; the dot after "away" with it
    const cut3 = T.but - LABEL_LEAD;
    T.verseWords.forEach((w, k) => {
      if (k > 18 && !LAST_LINE.on) return;
      let t0 = w.t0;
      let t1 = t0 + Math.max(WORD_MIN, Math.min(WORD_MAX, w.t1 - w.t0));
      // the last line (LAST_LINE): as sung too; a word sung after P3's cut to the label is worked just ahead of the cut
      if (k > 18 && t1 > cut3 - LAST_LINE.cutGap) {
        t1 = cut3 - LAST_LINE.cutGap;
        t0 = Math.min(t0, t1 - LAST_LINE.minDur);
      }
      sampler.work.schedule(`sampler.w.${String(k).padStart(2, '0')}`, t0, t1);
      if (k === 17) sampler.work.schedule('sampler.dot.3', t1, t1 + 0.12);
    });
    if (LAST_LINE.on) {
      // the house, the family, the trees and the dog grow as the line is sung; then the makers' line
      sampler.work.schedule('sampler.house', T[LAST_LINE.house[0]], T[LAST_LINE.house[1]]);
      sampler.work.schedule('sampler.wrought', T[LAST_LINE.wrought[0]], Math.min(T[LAST_LINE.wrought[1]], cut3 - LAST_LINE.cutGap));
    } else {
      // the rest is finished in the time-lapse's first days
      const r0 = T.forgotten + 0.25;
      sampler.work.schedule('sampler.w.19', r0, r0 + RUSH * 0.32);
      sampler.work.schedule('sampler.w.2', r0 + RUSH * 0.32, r0 + RUSH * 0.55);
      sampler.work.schedule('sampler.house', r0 + RUSH * 0.55, r0 + RUSH * 0.88);
      sampler.work.schedule('sampler.wrought', r0 + RUSH * 0.88, r0 + RUSH);
    }
    // the needle at the working cell
    needle = new Needle({ thread: SC.blue, len: 0.04 });
    group.add(needle.group);
    // the sampler's museum label, beside the frame on the visitor's right
    lab = await WlLabel.create(cin, { label: SHARED.panels.sampler.label, id: 'life/prayer/label', medium: LABEL_KIT.samplerMedium, width: cin.portrait ? LABEL_W.w9 : LABEL_W.w16, body: LABEL_W.body });
    const lp = sp0.pos.clone().addScaledVector(sampler.right, 0.62 + lab.w / 2);
    lp.y = sp.pos.y - 0.12;
    labAt = { beside: lp.clone(), under: sp.pos.clone().setY(sp.pos.y - FRAME_FOOT - SAMPLER_CARD9.gap - lab.h / 2), yaw: Math.atan2(sp.normal.x, sp.normal.z) };
    lab.set({ pos: lp, yaw: labAt.yaw });
    group.add(lab.group);
    // E's last panel, for the needle on the spoken line
    frame = await WlFrame.create(cin);
    group.add(frame.group);
    // the bridge's last shot, held across the cut (Panel 7's label)
    labelShot = await LabelShot.create(cin, group);
    // P0 holds the card under Panel 7's hem with the lower border across the frame's top (d-label-shot HEM, P7_HEM),
    // so the border (the huddled sheep over the card) is built here too, the bridge's own items (bridge-panel panel7)
    if (!cin.portrait || P7_HEM.p9) {
      const lower = (it: { id?: string; path?: number[][] }) => (it.id ?? '').startsWith('life.border.border.lower') || (it.id === 'life.border.border.dawnThread' && (it.path?.[0]?.[1] ?? 1) < 0.2);
      hall.addWork({ items: panel7(cin.portrait).items.filter((it) => lower(it as { id?: string; path?: number[][] })) }, 'p7', { seed: 7 });
    }
    // compile every shader up front (a heavy section's first frame must never come back blank)
    await hallWarm(ctx);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const { cin } = ctx;
    const t = sub.t;
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const P = cin.portrait;
    const d = hall.update(t, cin);
    // the macro keeps the light of its first frame (MACRO_LIGHT): the dawn as it stood on "But", the air's motes live
    const tl = shot === 'P5' && MACRO_LIGHT.hold ? T.but : t;
    if (tl !== t) setHallLight(t, dawn(tl));
    // the sampler's picture light in the sampler's own shots (prayer-frame PICTURE_LIGHT; hall.update turned the lamp
    // off): a fixed power, set against the hall's light at "May"
    const pic = PICTURE_LIGHT.on && shot !== 'P0' && shot !== 'P5';
    if (pic) lampAt(sampler.lampPos, sampler.centre, sampler.normal, T.may, PICTURE_LIGHT.k, PICTURE_LIGHT.size, true, lampColour(PICTURE_LIGHT.warm));
    sampler.lit(pic);
    // 16:9: Panel 7's card under the hem while the bridge's read holds (P0), under the dado rail after the cut
    labelShot.hang(cin, shot === 'P0');
    // the sampler's card under its frame in its own read (P4), beside it in the rest (SAMPLER_CARD9, SAMPLER_CARD16)
    if (P ? SAMPLER_CARD9.on : SAMPLER_CARD16.on) lab.set({ pos: shot === 'P4' ? labAt.under : labAt.beside, yaw: labAt.yaw });
    // the sunlit air: the sampler shots look SOUTH into the windows' light (forward scatter would wash the linen
    // white) and the label reads want clean type; the needle macro keeps a little
    hall.air = shot === 'P5' ? AIR.macro : shot === 'P1' ? AIR.sampler * (1 - smooth(seg(t, T.may, T.may + 2.5))) : 0;
    sampler.work.update(ft);
    frame.update(t, {
      // the gold I couched in time-lapse as the thread is drawn taut, whole on the hit (E's final starts from FRAME.ifSplit)
      stitch: { if: shot === 'P5' ? FRAME.ifSplit * iCouch(ft, P) : 0 },
      macro: shot === 'P5' ? 1 : 0,
      needle: shot === 'P5' ? { mode: 'pierce', pierce: PIERCE_MAX * ss(T.notS, T.notS + PIERCE_DUR, t), pull: easeInOutCubic(clamp01((t - T.nothing) / Math.max(0.2, T.hit - T.nothing))) } : { mode: 'parked' },
    });
    // the time-lapse: years of sun and dust (pure functions of the frame time)
    const L = lapse(ft);
    // (LAST_LINE.fadeLapse: part of the fading in the lapse, the rest across the last line as it is stitched)
    const fadeK = FADE_END * (LAST_LINE.on ? LAST_LINE.fadeLapse * ss(0.05, 0.95, L.k) + (1 - LAST_LINE.fadeLapse) * ss(T.andM, T.ever, ft) : ss(0.05, 0.95, L.k));
    sampler.set({ dust: DUST_END * ss(0.0, 1.0, L.k), fade: fadeK });
    if (shot === 'P2' && LAPSE_LIGHT.on) {
      // the sun comes round over the whole locked-off shot (LAPSE_LIGHT): the window's bars slide across the sampler
      // while the light swells and goes, slowly
      const a = T.fade + LAPSE_LIGHT.lead;
      const ph = LAPSE_PROBE >= 0 ? LAPSE_PROBE : clamp01((ft - a) / (L.b - a));
      if (ph > 0 && ph < 1) {
        const az = THREE.MathUtils.degToRad(LAPSE_LIGHT.az[0] + (LAPSE_LIGHT.az[1] - LAPSE_LIGHT.az[0]) * ph);
        const alt = THREE.MathUtils.degToRad(LAPSE_ALT);
        HALL_U.uSunDir.value.set(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)).normalize();
        const up = LAPSE_PROBE >= 0 ? 1 : Math.pow(Math.sin(Math.PI * ph), LAPSE_LIGHT.swell);
        HALL_U.uSunCol.value.setRGB(LAPSE_SUN[0], LAPSE_SUN[1], LAPSE_SUN[2]).multiplyScalar(up * LAPSE_LIGHT.peak);
      }
    } else if (shot === 'P2' && L.k > 0 && L.k < 1) {
      // a day: the sun comes round, its patch through the east window slides west across the sampler, then goes
      const days = Math.max(1, Math.min(DAYS, Math.floor((L.b - L.a) / DAY_MIN)));
      const day = L.k * days;
      const ph = day - Math.floor(day);
      const az = THREE.MathUtils.degToRad(LAPSE_AZ[0] + (LAPSE_AZ[1] - LAPSE_AZ[0]) * ph);
      const alt = THREE.MathUtils.degToRad(LAPSE_ALT);
      HALL_U.uSunDir.value.set(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)).normalize();
      const up = Math.pow(Math.sin(Math.PI * ph), LAPSE_SWELL);
      HALL_U.uSunCol.value.setRGB(LAPSE_SUN[0], LAPSE_SUN[1], LAPSE_SUN[2]).multiplyScalar(up);
    }
    // the needle at the sampler's working cell
    const e = sampler.work.edge('sampler', ft);
    if (e.active && (shot === 'P1' || shot === 'P2')) {
      const tip = e.world.clone().addScaledVector(sampler.normal, 0.0012);
      const eyeDir = sampler.normal.clone().multiplyScalar(0.55).addScaledVector(sampler.up, 0.65).addScaledVector(sampler.right, 0.5).normalize();
      // the thread from the eye back down to the cell just worked: a short, slack curve, close to the linen
      const eye = tip.clone().addScaledVector(eyeDir, needle.len * 0.93);
      const mid = eye.clone().lerp(e.world, 0.55).addScaledVector(sampler.up, -0.006).addScaledVector(sampler.normal, 0.004);
      needle.pose({ tip, eyeDir, threadTo: [mid, e.world.clone().addScaledVector(sampler.normal, 0.0008)], visible: true });
    } else needle.pose({ tip: v.set(0, -10, 0), eyeDir: v, visible: false });

    // ---------------------------------------------------------------- camera
    const fov = P ? 40 : 30;
    if (shot === 'P0') {
      labelShot.camera(cin, t, ft);
    } else if (shot === 'P1') {
      // from across the hall (in front of Panel 7, where the bridge ended): the sampler small between its two bright
      // windows; then the long, slow push across the floor to the verse as it's stitched
      const k = clamp01((t - (T.may - CUT_LEAD)) / (T.fade - (T.may - CUT_LEAD)));
      const verse = sampler.lines(0, 2);
      const b = frameBox(cin, verse.centre.clone().addScaledVector(sampler.up, P ? -0.02 : -0.035), verse.w, verse.h, P ? 0.92 : 0.72, fov);
      const far = sampler.centre.clone().addScaledVector(sampler.normal, P ? OPEN.d9 : OPEN.d).add(v.set(OPEN.dx, OPEN.dy, 0));
      // ease the distance on a log scale: the long glide across the floor slows as it nears the glass
      const e = easeInOutCubic(k);
      const dFar = far.distanceTo(sampler.centre);
      const dNear = b.d;
      const dist = Math.exp(Math.log(dFar) + (Math.log(dNear) - Math.log(dFar)) * e);
      const u = (dFar - dist) / (dFar - dNear);
      const pos = far.clone().lerp(b.pos, clamp01(u));
      const tgt = sampler.centre.clone().add(v.set(0, P ? OPEN.ty9 : OPEN.ty, 0)).lerp(b.target, clamp01(u));
      cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: 0.004 * clamp01(u) + 0.002 });
    } else if (shot === 'P2') {
      // the time-lapse: locked off on the whole sampler (a real lapse never moves)
      const all = sampler.box('all');
      const f = frameBox(cin, all.centre.clone().addScaledVector(sampler.up, P ? -0.01 : -0.012), all.w, all.h, P ? 0.9 : 0.86, fov);
      cin.shot(f.pos, f.target, { fov, focus: f.d, aperture: 0.002 });
    } else if (shot === 'P3' && LAST_LINE.on) {
      // the sampler's lower part, still: the last two lines, the house and family, WROUGHT BY, each stitched as the
      // line is sung (LAST_LINE); one slow push
      const parts = [sampler.lines(4, 5), sampler.box('house'), sampler.box('wrought')];
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const b of parts) {
        const rel = b.centre.clone().sub(sampler.centre);
        const x = rel.dot(sampler.right), y = rel.dot(sampler.up);
        x0 = Math.min(x0, x - b.w / 2); x1 = Math.max(x1, x + b.w / 2); y0 = Math.min(y0, y - b.h / 2); y1 = Math.max(y1, y + b.h / 2);
      }
      // the frame: the box's top `top` down it (the line above stays out), its foot at `foot` (over the read-along),
      // or as wide as `fill` lets it be (9:16), the box then centred between the two
      const th = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
      const top = LAST_LINE.top, foot = P ? LAST_LINE.foot9 : LAST_LINE.foot16;
      const Hf = Math.max((y1 - y0) / (foot - top), (x1 - x0) / (P ? LAST_LINE.fill9 : LAST_LINE.fill16) / cin.aspect);
      const d = Hf / (2 * th);
      const c = sampler.centre.clone().addScaledVector(sampler.right, (x0 + x1) / 2).addScaledVector(sampler.up, (y0 + y1) / 2 - (0.5 - (top + foot) / 2) * Hf);
      const k = easeInOutCubic(clamp01((t - (T.andM - 0.1)) / (T.but - LABEL_LEAD - (T.andM - 0.1))));
      const pos = c.clone().addScaledVector(sampler.normal, d * (1 - LAST_LINE.push * k));
      cin.shot(pos, c, { fov, focus: pos.distanceTo(c), aperture: 0.003 });
    } else if (shot === 'P3') {
      // down the faded verse to the house and the WROUGHT BY line
      const k = easeInOutCubic(clamp01((t - T.andM) / (T.but - LABEL_LEAD - T.andM - 0.3)));
      const top = sampler.lines(4, 5);
      const house = sampler.box('house');
      const wr = sampler.box('wrought');
      const hc = house.centre.clone().lerp(wr.centre, 0.32);
      const a = frameBox(cin, top.centre, top.w, top.h * 1.6, P ? 0.9 : 0.62, fov);
      const b = frameBox(cin, hc, house.w, house.h + wr.h + 0.03, P ? 0.94 : 0.8, fov);
      const pos = a.pos.clone().lerp(b.pos, k);
      const tgt = a.target.clone().lerp(b.target, k);
      cin.shot(pos, tgt, { fov, focus: pos.distanceTo(tgt), aperture: 0.003 });
    } else if (shot === 'P4') {
      if (P) {
        // 9:16: the whole card filling the width (READ9_SPLIT: the heading and the prayer, then "Its colours have
        // faded…" and the AI line)
        const n = lab.blockCount;
        const steps: [number, number, number][] = READ9_SPLIT ? [[0, Math.min(2, n - 1), 0], [Math.min(3, n - 1), n - 1, T.but - READ9_SECOND]] : [[0, n - 1, 0]];
        const r = SAMPLER_CARD9.on ? underPose([lab], sampler.centre.y - FRAME_FOOT, fov, cin.aspect, SAMPLER_CARD9) : readBlocks(lab, cin, fov, steps, t, 0, ft);
        cin.shot(r.pos, r.target, { fov, focus: r.pos.distanceTo(r.target), aperture: 0.003 });
      } else if (SAMPLER_CARD16.on) {
        const r = underPose([lab], sampler.centre.y - FRAME_FOOT, fov, cin.aspect, SAMPLER_CARD16);
        cin.shot(r.pos, r.target, { fov, focus: r.pos.distanceTo(r.target), aperture: 0.003 });
      } else {
        const f = lab.frameOn({ fov, aspect: cin.aspect, fill: 0.74, offset: [0.03, 0.01] });
        const k = ss(T.but - LABEL_LEAD, T.but, t);
        const pos = f.pos.clone().addScaledVector(sampler.normal, -0.025 * k);
        cin.shot(pos, f.target, { fov, focus: pos.distanceTo(f.target), aperture: 0.003 });
      }
    } else {
      // macro on the last panel: the needle at the IF's first stitch (the foot of the gold I), held high in the frame so
      // the spoken line sits under it; a slow push as it pierces, the thread drawn taut, a kick on the hit, the light floods
      const hole = frame.anchor('ifStart');
      const nrm = frame.normal();
      const k = ss(T.but, T.hit, t);
      // on the hit the lens pulls back off the needle to the whole IF as the light floods (E's final cuts in next)
      const rev = MACRO.reveal ? easeInOutCubic(seg(t, T.hit, T.hit + MACRO.revealDur)) : 0;
      const d = (P ? MACRO.d9 : MACRO.d16) * (1 - 0.12 * k) * (1 - rev) + (P ? MACRO.reveal9 : MACRO.reveal16) * rev;
      const aim = hole.clone().add(v.set(0, -(P ? MACRO.lift9 : MACRO.lift16), 0)).lerp(frame.anchor('if'), rev);
      const target = aim;
      const kick = Math.exp(-Math.max(0, t - T.hit) * 9) * (t >= T.hit ? 1 : 0);
      const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm).normalize();
      const pos = target.clone().addScaledVector(nrm, d).addScaledVector(side, MACRO.side * d).add(v.set(0, d * 0.12 + kick * HIT_KICK, 0));
      cin.shot(pos, target, { fov, focus: pos.distanceTo(rev > 0.5 ? target : hole), aperture: MACRO_AP * (1 - 0.5 * rev) });
    }
    // detail levels: the hall's works, and the sampler's (it isn't in the hall)
    hall.lod(cin.camera.position);
    sampler.work.autoDetail(cin.camera.position);
    // meter each shot on its subject (the label, the sampler, the needle's linen)
    const meter =
      shot === 'P0' ? { p: labelShot.lab.face(), n: labelShot.lab.normal(), k: 1, key: 0.5 }
      : shot === 'P4' ? { p: lab.face(), n: lab.normal(), k: 1, key: 0.5 }
      : shot === 'P5' ? { p: frame.anchor('ifStart'), n: frame.normal(), key: 0.62 }
      : { p: sampler.centre, n: sampler.normal, key: 0.62 };
    hallGrade(cin, tl, { meter, exposure: shot === 'P2' ? LAPSE_EXPOSURE : 1 });
    if (shot === 'P0' || shot === 'P4') labelGrade(cin);
    void d;
    void dawn;
  },

  lyrics(ctx, t) {
    const shot = T ? shotAt(t) : 'P1';
    if (shot === 'P5') return { ...LIFE, place: 'low' };
    // the choir's prayer as cross stitch on tape; quiet while the sampler shows the same words
    const quiet = shot === 'P1' || shot === 'P2' || shot === 'P3';
    const place = shot === 'P1' && !ctx.cin.portrait && TAPE16_P1.on ? TAPE16_P1.place : 'low';
    return { ...LIFE, voices: { ...LIFE.voices, choir: { font: 'woolUp', theme: 'sampler' } }, place, mode: quiet ? 'quiet' : undefined };
  },
};
export default section;
