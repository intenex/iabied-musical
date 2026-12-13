import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { mj, picTravel, evenK, cruise } from './cam.ts';
import { WlFrame, FRAME, type Framing, type FrameState } from '../../../heroes/wl-frame.ts';
import { Hall, hallWarm, initDawn, hallGrade, dawn, FRAMINGS, panelPoint, panelFrame, PANELS, HALL_U, TREE11_ON } from '../../../heroes/wl-hall.ts';
import { eTimes, type ETimes } from './e-time.ts';
import { buildHanging, type Hanging } from './e-hanging.ts';
import { setVoid } from '../palette.ts';

/**
 * FINAL · 240.10–280.75 · FULL MORNING: THE GOLD IF (builder E). Storyboard: docs/storyboard-19.md › FINAL. Brief:
 * docs/book/19-where-theres-life.md (the chorus now means everything the show has argued; the payoff lights the IF,
 * never strikes the thesis; "win" = survive, by not building it; Closing Words: rise to the occasion, humanity, and
 * win). Both soloists and the full choir after the key change (the hit at ≈239.26 is in D's prayer: the gold thread
 * drawn taut, the light flooding). Full morning: the sun low in the east window behind the frame (A's dawn).
 * Shots (frame-time windows from E's word times, e-time.ts; the hero is heroes/wl-frame.ts):
 *   S1 hall      240.10 → "Where"      the film's first image again, now in full morning: low over the floor at the
 *                                      west end looking down the long hall to the great east window, the frame
 *                                      against the window; one slow push (HALL_EAST), over the key change's tail
 *   S1b chron    "Where (life)"        the whole chronicle on the north wall in the sun, seen along the wall from
 *                                      Panel 2 to the far end (the history the film has stitched): one slow push
 *                                      along it (CHRON; round 3: the hall wide alone held 4.5 s on an empty floor,
 *                                      the hanging a thin strip at the edge)
 *   S2 if        "Where (breath)"      close on the IF: the gold couched in time-lapse, the needle at the working
 *                                      edge (the band drops out: stillness)
 *   S3 holes     "We can un-write"     Panel 2 in full sun: HERE THEY UN-WRITE A FATE ALREADY WRITTEN stitched over
 *                                      the unpicked war's needle holes and ink (UNWRITE; it read as a giant head when
 *                                      it was a macro on the holes alone)
 *   S4 ink       "a fate"              back on the last panel: the inked race, the fate already written (the plan)
 *   S5 voices    "If we lift"          Panel 2's lower register held: the voices stitched with their hands raised,
 *                                      one after another (no truck since the polish pass)
 *   S6 lived     "Where (life)" (2nd)  back to Panel 4 in the morning sun: SHE LIVED in gold beside EASY CALL: SHE'LL DIE,
 *                                      the song's first proof, on its hook (sweep 8: this was a soft close-up of four
 *                                      border motifs on the show's last big hook)
 *   S7 thesis    "It's not over"       the thesis stitched in walnut, letter by letter; IT still only ink
 *   S8 rise      "Rise"                the camera on the line from the stitched sun to the real one: the sun climbs in
 *                                      the window behind the frame, the whole cloth lit from behind and swelling with
 *                                      the held note (RISE_GLOW), the stitched sun on the real one, the IF finished and
 *                                      blazing; on "humanity" the people are stitched on the hill at its foot, hands up
 *                                      (PEOPLE_END, wl-frame-plan PEOPLE); held through the silence
 *   S9 win       "And win!"            THE REST IS NOT STITCHED YET stitched in the lower border's blank stretch on
 *                                      "win!", then the camera rises off the frame to the window and the sun
 * Words: copy.ts › SHARED.panels.last (+ E_FRAME). Edit map: ../EDIT.md › E.
 */

// ---------------------------------------------------------------- tweakables
/** cuts: lead (s) before the keyed word */
export const CUT = { chron: 0.3, if: 0.3, holes: 0.3, ink: 0.05, voices: 0.3, lived: 0.3, thesis: 0.3, rise: 0.45, win: 0.3 };
/** the IF couched in time-lapse after "Where (breath)": the whole gold I is already there from D's hit (FRAME.ifSplit,
 *  which D's prayer passes as its IF_FIRST); the F is couched from there to done */
export const IF_COUCH = { first: FRAME.ifSplit, lead: 0.1, end: 'choiceEnd' as const };
/** the thesis stitched letter by letter: lead after "It's", and how far before "done!"'s end it finishes */
export const THESIS = { lead: 0.08, endEarly: 0.25 };
/** 16:9 thesis shot: the aim between the IF and the thesis (0 = the IF, 1 = the thesis's centre), the distance (m)
 * and the slow push (fraction) */
export const THESIS_L = { mix: 0.55, dist: 1.2, push: 0.05 };
/** 9:16 thesis shot: the frame's centre (cloth x, m) and distance, so the IF and the thesis are both whole */
export const THESIS_P = { x: 0.43, dist: 2.45 };
/** "And win!": the choir's banderole at this scale (×, the look's own is 1.14) */
export const WIN_SCALE = 1.7;
/** the racers' stitching by the final (past 1 so every racer is whole, past FRAME.raceSpread): whole outlines */
export const RACE_DONE = 1.25;
/** humanity on the hill (wl-frame-plan PEOPLE): stitched from "humanity" until this long before the held note's end (s) */
export const PEOPLE_END = 0.3;
/** the stitched sun: from "Rise" over this long (s) */
export const SUN_STITCH = 1.6;
/** THE REST IS NOT STITCHED YET: from "win!" over this long (s) */
export const REST_STITCH = 2.2;
/** 9:16 framing of THE REST IS NOT STITCHED YET: distance (m) and lens, the aim this far above the line (m: the IT
 * box over it), the lens this far above the aim, the aim this far to the viewer's right of the line's box (m: the
 * words sit left in it). Round 3: at 1.9 m the loom was framed wide and the film's last idea
 * was ~10 px tall on a phone; now it fills about two thirds of the width */
export const REST_P = { dist: 1.12, fov: 34, up: 0.035, lift: 0.04, dx: 0.012 };
/** the camera on the sun line: distance from the stitched sun (m), per aspect, and the slow push over the shot */
export const SUNLINE = { land: 1.05, port: 1.6, push: 0.18 };
/** the rise off the frame once THE REST IS NOT STITCHED YET is whole: start (s after "win!"; the caption is done at
 *  REST_STITCH) and length (it comes to rest just before the outro's cut), retimed so the PICTURE moves evenly, with
 *  jerk-free ramps over `ramp` of its length each side (round 3: a plain ease from the close framing raced at the
 *  start, 44 px/frame in its first second, then crawled; then an even ~29.7 px/frame cruise; sweep 7: it sets off as the
 *  caption's last stitch lands (REST_STITCH) with shorter ramps, so the cruise is slower, ~25 px/frame) */
export const RISE_OFF = { after: 2.2, dur: 5.1, ramp: 0.2 };
/** 9:16's rise: from the close REST_P framing the picture travels about half again as far, so it starts as the
 *  line's last stitch lands (REST_STITCH) and runs to the same rest before the outro's cut, with shorter ramps (round
 *  3, mv-19e: at RISE_OFF's timing it peaked 38.9 px/frame at 1920 tall; then 29.7; sweep 7 a touch earlier with
 *  shorter ramps for a slower cruise) */
export const RISE_OFF_P = { after: 1.9, dur: 5.4, ramp: 0.16 };
/** the rise off the frame ends looking into the east window (sweep 7: metered on the IF all the way, the window filled
 *  the frame blown to a peach haze): as the camera leaves the frame the exposure eases from EXPOSURE.win toward the
 *  window's (× the metered one, over the last 65% of the rise), so the land and the morning sky read through the bars
 *  and the cut to the outro's sill (exposed for the window) keeps its light */
export const RISE_OFF_WINDOW = { exposure: 0.42 };
/** the hall shot on the key change (sweep 7: from the west end at 30° the full-morning hall was an empty bright floor,
 *  the frame a speck in a milky haze 44 m off, the crossing screen's post in front of it; a long lens from there put
 *  the post across the frame): the eye stays low over the floor on the hall's axis, now just east of the crossing
 *  screen (HALL_EAST), on a longer lens that makes the frame the subject, standing on its trestles against the great
 *  east window, the hanging of Panels 6 and 7 leading to it on the left: the width framed at the frame (m; 16:9,
 *  9:16), the aim's lift above the frame's working area (m), and the hall's sunlit air in the shot (A's default
 *  0.014 is a veil at this depth) */
export const HALL_LONG = { width: [8.0, 3.6] as [number, number], lift: 0.35, air: 0.006 };
/** the voices' time-lapse along Panel 2's lower border (s after "If"; over) and the truck's span (panel-x, m) */
export const VOICES = { lead: 0.15, dur: 2.6, x0: 3.8, x1: 4.25 };
/** the hall shot on the key change: low over the floor on the hall's axis, looking east to the frame and the great
 * east window (the intro's first image in full morning); one slow push from → to over the shot (world m; round 3: the
 * shot ends on "Where", so the push is short). The lens and the aim: HALL_LONG */
export const HALL_EAST = { from: new THREE.Vector3(30.7, 0.42, 6.85), to: new THREE.Vector3(31.35, 0.44, 6.78) };
/** S1b, from "Where (life)": the chronicle along the north wall (R1) in the morning sun, Panel 2 at the frame's near
 * edge receding to the far end; one slow push from → to (world m) over the shot, the lens aimed at `target`; per
 * aspect (16:9, 9:16); `focus` (m, the middle of the visible hanging), aperture. 9:16 (mv-19e): a longer lens from
 * nearer the wall, so the hanging's near end fills about half the tall frame (at 44° it was a thin band between two
 * bare thirds of wall) */
export const CHRON = {
  l: { from: new THREE.Vector3(9.5, 1.55, 2.2), to: new THREE.Vector3(10.0, 1.55, 2.05), target: new THREE.Vector3(17.5, 1.48, 0.07), fov: 30 },
  p: { from: new THREE.Vector3(13.9, 1.55, 0.8), to: new THREE.Vector3(14.15, 1.55, 0.76), target: new THREE.Vector3(16.6, 1.52, 0.07), fov: 30 },
  focus: 4.5,
  ap: 0.0015,
};
/** S3: Panel 2's un-write caption (its bounds from B's plan in setup): the frame's width around it (16:9, 9:16 m),
 * a slow push (fraction of the distance), the lens, how far west of the caption's centre it aims (m: HERE A
 * HOTLINE IS STRUNG sits just west of it) and how far under it (m, per aspect; sweep 7: at 0.03 the read-along slip
 * lay over HERE THEY TALK FOR FORTY YEARS on the table's front in 16:9; now the cloth sits higher, the slip over the
 * lower border) */
export const UNWRITE = { w: [1.3, 0.86] as [number, number], push: 0.05, fov: [28, 32] as [number, number], id: 'work.cap.unwrite', dx: 0.18, dy: [0.072, 0.03] as [number, number] };
/** S5: the voices held: the framing's centre (panel-x, y m), distance and lens (16:9, 9:16), a slow push. Both sit
 * east of the signing table, west of the counting (round 3: at x 4.0 the table and its signer filled the tall frame
 * above two small voices, one cut at the edge; in 16:9 its yellow cloth and legs were cut by the frame's top, under
 * the read-along): the voices whole across the frame, the dead's outlines between them, the fields over them */
/** "If we lift up our voice!" (sweep 8): the head of Panel 6's procession in the morning sun, its banners up under HERE THEY LIFT UP THEIR VOICE (it was Panel 2's lower border: a green band and three tiny figures). x, y on p6, the eye's distance, the lens, a slow push */
export const VOICES_HOLD = { x: [4.7, 4.78] as [number, number], y: [0.33, 0.14] as [number, number], dist: [1.75, 1.32] as [number, number], fov: [22, 46] as [number, number], push: 0.05 };
/** S6, the second "Where there's life, there's hope!": Panel 4 in the morning sun, SHE LIVED in gold beside the verdict tag (panel-x, y m; the frame's width at the cloth, 16:9 and 9:16, m; the lens; a slow push, fraction of the distance) */
export const LIVED_SHOT = { x: [2.8, 2.99] as [number, number], y: [0.215, 0.2] as [number, number], w: [1.02, 0.46] as [number, number], fov: [26, 30] as [number, number], push: 0.06 };
/** 9:16, the hall shot at the east window (240.1-241.6; sweep 10 round 11, critic 10 W3): the town's roofs along the
 * window's foot drew as blobs with a blue edge inside the glare; 1 = one soft warm-dark band (wl-light TREE_BAND).
 * `&wltree11=0` = before */
const TREE9 = 1;
/** exposure per shot (× the metered one) and the final's contrast floor */
export const EXPOSURE: Partial<Record<string, number>> = { if: 0.78, rise: 0.46, thesis: 0.8, win: 0.8, lived: 0.9, ink: 0.82 };
export const GRADE = { contrast: 1.16, saturation: 1.12 };
/** look-dev only: `&wlrisesun=<n>` tries a RISE_SUN without editing (0.22 = the sweep 3 value, the before) */
const Q_RISE_SUN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlrisesun') ? Number(new URLSearchParams(location.search).get('wlrisesun')) : undefined;
/** the hall's sunlit air per shot (hall.air; A's default 0.014): low wherever the IF or the thesis is read */
export const AIR: Record<string, number> = { default: 0.014, if: 0.002, thesis: 0.003, rise: 0.0015, win: 0.003, lived: 0.004, ink: 0.004 };
/** the sun's bloom in the grade on "Rise" (hallGrade's bloom option): the gold and the sun through the cloth flare */
export const RISE_BLOOM = 0.5;
/** the sun through the linen on "Rise" (× physical): enough to glow, not so much the cloth goes milky */
export const RISE_BACK = 0.4;
/** the sun's disc seen through the cloth behind the gold IF on "Rise" (wl-frame's bloom, × FRAME.bloom.k): a warm
 *  glow between the I and the F, not a white hot spot (mv-sweep-3: at 1 it burned white there, large in 9:16, 263-271) */
export const RISE_SUN = Q_RISE_SUN ?? 0.04;
/** the morning through the whole cloth on "Rise" (wl-frame's `vast`, × the sun's colour): `from` as the shot opens, `to` at the end of the held "humanity", swelling with the note */
/** the gold's glint as "humanity" lands (kept low: over the glowing linen more of it only pales the gold) */
export const RISE_GLINT = 0.35;
export const RISE_GLOW = { from: 0.12, to: [0.3, 0.12] as [number, number] };

interface St {
  T: ETimes;
  frame: WlFrame;
  hall: Hall;
  H: Hanging;
  /** where S3 looks: the un-write caption on Panel 2 (panel-x, y m) */
  holesAt: [number, number];
  /** the rise off the frame: the picture's travel along it, per aspect (cam.ts picTravel) */
  riseS?: { P: boolean; S: number[] };
}
const ST = new WeakMap<SectionCtx, St>();

type Shot = 'hall' | 'chron' | 'if' | 'holes' | 'ink' | 'voices' | 'lived' | 'thesis' | 'rise' | 'win';
/** 9:16 shots whose read-along sits high (on the upper border): the IF-alone framings, where low lay on the race */
const HIGH9: Shot[] = ['if', 'rise'];
/**
 * 9:16, "And win!" (sweep 10 round 6; critic 4 #13): high, the banderole lay across the brow of the inked face of IT
 * (272.4-276.2). In the tall frame it sits this far down the frame instead (0 top … 1 bottom): on the stretcher's
 * lower bar and its lacing, under THE REST IS NOT STITCHED YET as it is worked and over the basket of wool, with
 * nothing drawn or stitched under it. 16:9 keeps `high` (bare linen there). `&wlwin9=0` = high, as before.
 */
const WIN_PLACE9: number | 'high' = typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlwin9') === '0' ? 'high' : 0.7;
function shotAt(T: ETimes, ft: number): Shot {
  if (ft < T.where1 - CUT.chron) return 'hall';
  if (ft < T.where2 - CUT.if) return 'chron';
  if (ft < T.we3 - CUT.holes) return 'if';
  if (ft < T.fate - CUT.ink) return 'holes';
  if (ft < T.if4 - CUT.voices) return 'ink';
  if (ft < T.where5 - CUT.lived) return 'voices';
  if (ft < T.its6 - CUT.thesis) return 'lived';
  if (ft < T.rise - CUT.rise) return 'thesis';
  if (ft < T.and8 - CUT.win) return 'rise';
  return 'win';
}
function shotStart(T: ETimes, s: Shot) {
  return {
    hall: T.finalStart,
    chron: T.where1 - CUT.chron,
    if: T.where2 - CUT.if,
    holes: T.we3 - CUT.holes,
    ink: T.fate - CUT.ink,
    voices: T.if4 - CUT.voices,
    lived: T.where5 - CUT.lived,
    thesis: T.its6 - CUT.thesis,
    rise: T.rise - CUT.rise,
    win: T.and8 - CUT.win,
  }[s];
}

const mixF = (a: Framing, b: Framing, u: number): Framing => ({
  pos: a.pos.clone().lerp(b.pos, u),
  target: a.target.clone().lerp(b.target, u),
  fov: lerp(a.fov, b.fov, u),
  focus: lerp(a.focus, b.focus, u),
});
const F = (pos: THREE.Vector3, target: THREE.Vector3, fov: number): Framing => ({ pos, target, fov, focus: pos.distanceTo(target) });

/** the panel's progress at time t (the frame's state for this section) */
function frameState(T: ETimes, t: number) {
  const ifP = IF_COUCH.first + (1 - IF_COUCH.first) * seg(t, T.where2 + IF_COUCH.lead, T[IF_COUCH.end]);
  return {
    ink: { race: 1, it: 1, thesis: 1, caption: 1 },
    stitch: {
      // by the final the racers are whole outlines: the race has gone on all through the song (over 1, past FRAME.raceSpread)
      race: RACE_DONE,
      if: ifP,
      thesis: seg(t, T.its6 + THESIS.lead, T.doneEnd - THESIS.endEarly),
      sun: seg(t, T.rise, T.rise + SUN_STITCH),
      people: seg(t, T.humanity, T.humanityEnd - PEOPLE_END),
      rest: seg(t, T.win8, T.win8 + REST_STITCH),
    },
  };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = eTimes(ctx);
    initDawn(ctx.clock);
    const hall = new Hall();
    ctx.group.add(hall.group);
    const H = await buildHanging(hall);
    // the voices along Panel 2's lower register are stitched (hands raised) as S5's camera passes them
    H.works.p2?.schedule('work.voices', T.if4 + VOICES.lead, T.if4 + VOICES.lead + VOICES.dur);
    const frame = await WlFrame.create(ctx.cin);
    ctx.group.add(frame.group);
    let holesAt: [number, number] = [1.8, 0.37];
    const w2 = H.works.p2;
    if (w2 && w2.itemsOf(UNWRITE.id).length) {
      const b = w2.bounds(UNWRITE.id);
      holesAt = [(b.x0 + b.x1) / 2 - PANELS.p2.x0, (b.y0 + b.y1) / 2];
    }
    ST.set(ctx, { T, frame, hall, H, holesAt });
    await hallWarm(ctx);
  },
  update(ctx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const st = ST.get(ctx);
    if (!st) return;
    const { T, frame, hall, H } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const u = t - shotStart(T, shot);
    hall.update(t, cin);
    // the sunlit air frames the windows, but never veils the gold IF or the thesis
    hall.air = shot === 'hall' ? HALL_LONG.air : (AIR[shot] ?? AIR.default);
    // 9:16, the frame at the east window: the treeline at the window's foot one soft dark band (TREE9)
    if (P && shot === 'hall' && TREE11_ON) HALL_U.uTree.value = TREE9;
    for (const w of Object.values(H.works)) w?.update(sub.frameT);

    const fs = frameState(T, sub.frameT);
    const d = dawn(t);
    let needle: NonNullable<FrameState['needle']> = { mode: 'parked' };
    if (shot === 'if') needle = { mode: 'work', at: 'if' };
    if (shot === 'thesis') needle = { mode: 'work', at: 'thesis' };
    if (shot === 'win' && t < T.win8 + REST_STITCH + 0.2) needle = { mode: 'work', at: 'rest' };
    const glint = shot === 'rise' ? smooth(seg(t, T.humanity - 0.5, T.humanity + 1.5)) * RISE_GLINT : 0;
    const vast = shot === 'rise' ? lerp(RISE_GLOW.from, RISE_GLOW.to[cin.portrait ? 1 : 0], smooth(seg(t, T.rise, T.humanityEnd))) : 0;
    frame.update(sub.frameT, { ...fs, needle, glint, vast, bloom: shot === 'rise' ? RISE_SUN : 1, back: shot === 'rise' || shot === 'win' ? RISE_BACK : 0.7 });

    let f: Framing;
    let ap = 0.006;
    const nrm = frame.normal();
    let meter: { p: THREE.Vector3; n: THREE.Vector3 } | undefined = { p: frame.anchor('if'), n: nrm };
    // the exposure trim, eased toward the window's as the rise leaves the frame
    let exposure = EXPOSURE[shot] ?? 1;
    switch (shot) {
      case 'hall': {
        // the film's first image in full morning: low at the west end, down the hall to the great east window
        const k = mj(seg(u, 0, shotStart(T, 'chron') - T.finalStart));
        const eye = HALL_EAST.from.clone().lerp(HALL_EAST.to, k);
        const aim = frame.anchor('panel').add(new THREE.Vector3(0, HALL_LONG.lift, 0));
        const dist = eye.distanceTo(aim);
        const halfW = (P ? HALL_LONG.width[1] : HALL_LONG.width[0]) / 2;
        const fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfW / dist / cin.aspect));
        f = F(eye, aim, fov);
        f.focus = dist;
        ap = 0.003;
        meter = undefined;
        break;
      }
      case 'chron': {
        // the whole chronicle along the north wall in the sun: one slow push along it
        const c = P ? CHRON.p : CHRON.l;
        const k = mj(seg(u, 0, shotStart(T, 'if') - shotStart(T, 'chron')));
        f = F(c.from.clone().lerp(c.to, k), c.target.clone(), c.fov);
        f.focus = CHRON.focus;
        ap = CHRON.ap;
        meter = { p: panelPoint('p2', 4.0, 0.25), n: panelFrame('p2').normal };
        break;
      }
      case 'if': {
        const a = frame.framing('if', P);
        f = { ...a, pos: a.pos.clone().addScaledVector(nrm, -0.06 * smooth(seg(u, 0, 4.2))) };
        f.focus = f.pos.distanceTo(f.target);
        ap = 0.0025;
        break;
      }
      case 'holes': {
        // Panel 2 in the sun: HERE THEY UN-WRITE A FATE ALREADY WRITTEN over the unpicked war's holes and ink
        const fr = panelFrame('p2');
        const target = panelPoint('p2', st.holesAt[0] - (P ? 0 : UNWRITE.dx), st.holesAt[1] - UNWRITE.dy[P ? 1 : 0]);
        const fov = P ? UNWRITE.fov[1] : UNWRITE.fov[0];
        const w = P ? UNWRITE.w[1] : UNWRITE.w[0];
        const dist = (w / cin.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2)) * (1 - UNWRITE.push * mj(seg(u, 0, shotStart(T, 'ink') - shotStart(T, 'holes'))));
        f = F(target.clone().addScaledVector(fr.normal, dist), target, fov);
        ap = 0.002;
        meter = { p: target, n: fr.normal };
        break;
      }
      case 'ink': {
        // the inked race on the last panel, held (a slow push): the fate already written, only in ink
        const a = frame.framing('race', P);
        f = { ...a, pos: a.pos.clone().lerp(a.target, 0.05 * mj(seg(u, 0, 2.3))) };
        if (P) {
          // 9:16: the race alone, galloping toward IT (the thesis above stays out of frame)
          const tg = frame.cloth(1.17, 0.18);
          f = F(tg.clone().addScaledVector(nrm, 0.78 * (1 - 0.04 * mj(seg(u, 0, 2.3)))), tg, 34);
        }
        ap = 0.006;
        break;
      }
      case 'voices': {
        // the procession's head with its banners, held, the read-along over the wall above the cloth
        const fr = panelFrame('p6');
        const target = panelPoint('p6', P ? VOICES_HOLD.x[1] : VOICES_HOLD.x[0], P ? VOICES_HOLD.y[1] : VOICES_HOLD.y[0]);
        const dist = (P ? VOICES_HOLD.dist[1] : VOICES_HOLD.dist[0]) * (1 - VOICES_HOLD.push * mj(seg(u, 0, 2.9)));
        f = F(target.clone().addScaledVector(fr.normal, dist), target, P ? VOICES_HOLD.fov[1] : VOICES_HOLD.fov[0]);
        ap = 0.002;
        meter = { p: target, n: fr.normal };
        break;
      }
      case 'lived': {
        // the song's first proof again, in the morning: SHE LIVED in gold beside EASY CALL: SHE'LL DIE
        const fr = panelFrame('p4');
        const i = P ? 1 : 0;
        const target = panelPoint('p4', LIVED_SHOT.x[i], LIVED_SHOT.y[i]);
        const dist = (LIVED_SHOT.w[i] / cin.aspect / 2 / Math.tan(THREE.MathUtils.degToRad(LIVED_SHOT.fov[i]) / 2)) * (1 - LIVED_SHOT.push * mj(seg(u, 0, shotStart(T, 'thesis') - shotStart(T, 'lived'))));
        f = F(target.clone().addScaledVector(fr.normal, dist), target, LIVED_SHOT.fov[i]);
        ap = 0.002;
        meter = { p: target, n: fr.normal };
        break;
      }
      case 'thesis': {
        // the gold IF and the whole thesis beside it as the walnut letters go in (the IF never cut at the edge), a
        // slow push
        const tg = frame.anchor('if').lerp(frame.anchor('thesis'), THESIS_L.mix);
        f = F(tg.clone().addScaledVector(nrm, THESIS_L.dist * (1 - THESIS_L.push * mj(seg(u, 0, 4)))).add(new THREE.Vector3(0, 0.02, 0)), tg, 30);
        if (P) {
          // 9:16: the gold IF and the whole thesis beside it, the panel a band across the middle
          const tp = frame.cloth(THESIS_P.x, 0.3);
          f = F(tp.clone().addScaledVector(nrm, THESIS_P.dist - 0.1 * mj(seg(u, 0, 4))), tp, 40);
        }
        ap = 0.005;
        break;
      }
      case 'rise': {
        // stand on the line from the stitched sun to the real one, and follow the sun as it climbs
        const dist = (P ? SUNLINE.port : SUNLINE.land) - SUNLINE.push * smooth(seg(u, 0, 9));
        const pos = frame.sunLine(d.sunDir, dist);
        // 16:9: the IF and the thesis whole; 9:16: the IF and its sun alone (never a cropped thesis)
        const target = P ? frame.framing('ifAlone', true).target : frame.anchor('sun').lerp(frame.anchor('thesis'), 0.3);
        const hHalf = P ? Math.atan(FRAME.ifAloneW / 2 / pos.distanceTo(target)) : 0;
        const fov = P ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hHalf) * 16 / 9)) : 30;
        f = F(pos, target, fov);
        ap = 0.003;
        meter = { p: frame.anchor('if'), n: nrm };
        break;
      }
      case 'win': {
        const rest = frame.framing('rest', P);
        if (P) {
          const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm).normalize();
          rest.target = rest.target.clone().add(new THREE.Vector3(0, REST_P.up, 0)).addScaledVector(right, REST_P.dx);
          rest.pos = rest.target.clone().addScaledVector(nrm, REST_P.dist).add(new THREE.Vector3(0, REST_P.lift, 0));
          rest.fov = REST_P.fov;
          rest.focus = rest.pos.distanceTo(rest.target);
        }
        // the rise ends looking over the frame's top at the sun in the window, the IF just under the top edge
        const above = frame.cloth(frame.plan.anchors.ifBox.x + frame.plan.anchors.ifBox.w * 0.5, 0.62);
        const RO = P ? RISE_OFF_P : RISE_OFF;
        const dEnd = dawn(T.win8 + RISE_OFF.after + RISE_OFF.dur).sunDir;
        const offPos = above.clone().addScaledVector(dEnd, -(P ? 3.4 : 2.6)).add(new THREE.Vector3(0, P ? 0.35 : 0.28, 0));
        const off = F(offPos, offPos.clone().addScaledVector(dEnd, 3).add(new THREE.Vector3(0, -0.12, 0)), P ? 46 : 36);
        // retimed on the picture's travel (measured once per aspect): even on screen, never racing off the close start
        if (!st.riseS || st.riseS.P !== P) st.riseS = { P, S: picTravel((k) => mixF(rest, off, k)) };
        const k = evenK(st.riseS.S, cruise(seg(t, T.win8 + RO.after, T.win8 + RO.after + RO.dur), RO.ramp));
        f = mixF(rest, off, k);
        ap = lerp(0.003, 0.0, k);
        const kw = smooth(seg(k, 0.35, 1));
        exposure = lerp(exposure, RISE_OFF_WINDOW.exposure, kw);
        break;
      }
    }
    void FRAMINGS;
    cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: ap });
    // detail levels for the eye (the frame's work sits outside the hall; the hall's own works too)
    frame.work.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    hallGrade(cin, t, { ...(meter ? { meter } : {}), exposure, bloom: shot === 'rise' ? RISE_BLOOM : 1 });
    cin.grade.contrast = Math.max(cin.grade.contrast, GRADE.contrast);
    cin.grade.saturation = Math.max(cin.grade.saturation, GRADE.saturation);
  },
  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && shotAt(st.T, t) === 'voices' ? 0.3 : 0.5;
  },
  lyrics: (ctx, t) => {
    const st = ST.get(ctx);
    if (!st) return { ...LIFE };
    const shot = shotAt(st.T, t);
    // 9:16's IF-alone shots (the IF, the Rise): low, the band lay across the race's horse and rider (sweep 9, critic #6);
    // high, it sits on the upper border's callbacks, the IF and its people clear under it
    const high = (shot === 'voices' && !ctx.cin.portrait) || shot === 'win' || (ctx.cin.portrait && HIGH9.includes(shot));
    // the last sung word is the biggest on the screen: the choir's banderole grows for "And win!" (WIN_SCALE)
    if (shot === 'win') return { ...LIFE, voices: { ...LIFE.voices, choir: { ...LIFE.voices?.choir, font: LIFE.voices?.choir?.font ?? 'serif', theme: LIFE.voices?.choir?.theme ?? 'bandGold', scale: WIN_SCALE } }, place: ctx.cin.portrait ? WIN_PLACE9 : 'high' };
    return { ...LIFE, place: high ? 'high' : 'low' };
  },
};
export default section;
