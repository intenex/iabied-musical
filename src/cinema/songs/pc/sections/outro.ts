import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { seg, clamp01 } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { MANUAL, layFilmLook } from '../look.ts';
import { fontsReady } from './e-art.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { Page, END_DIALS } from './outro-page.ts';
import { Kettle } from './outro-kettle.ts';

/**
 * OUTRO · 261.7–292 · AS SAFE AS A TEAKETTLE (builder E).
 * Storyboard: docs/storyboard-14.md › Outro. Brief: docs/book/14-prompt-critical.md (Ch. 12: the RBMK design's lead
 * scientific consultant boasted it was as safe as a teakettle; the caption uses the book's role, never a name).
 * The medium switches to a steel engraving: a page of an old hardware catalogue lying on a kitchen table under one
 * warm lamp (outro-page.ts), the kettle engraved on it (outro-kettle.ts: modelled in 3D, drawn only in ink lines on
 * the page's paper, so the cut and the type are one print). It steams with every geiger click and whistles.
 *
 * Shots (one continuous camera; by the FRAME's time):
 *   O1 PAGE  261.7  the page on the table, the lamp's pool, the engraved kettle steaming on its gas ring; the camera
 *                   settles onto the plate (region A)
 *   O2 PLATE "The reactor's top science adviser said it was as safe as a teakettle."  the testimonial prints in under
 *                   FIG. 14 as he says it (the book's role on "top science adviser", the quote on "safe"); the
 *                   whistle rises and screams on "teakettle"; the beat cuts dead (the steam hangs); the band slams back
 *                   and the kettle shrieks, the lid rattling on the beat
 *   O3 END   the groove (≈274.3): the camera travels down the page to the end card (SHARED.endCard), which prints in
 *                   line by line on the beats and holds to the last frame (≈12 s)
 * Words: copy.ts OUTRO + SHARED.teakettle + SHARED.endCard. Music times: outro-time.ts. Edit map: ../EDIT.md (E · OUTRO).
 */

// ---------------------------------------------------------------- tweakables (page units: 1 = the frame's width; s)
/** the lens */
const FOV = 28;
/** O1: how much wider than the plate the opening frame is, its tilt (the page lying on the table), and when it lands */
const OPEN_WIDE = 1.42;
const OPEN_TILT = 0.2;
const OPEN_LAND = 1.9;
/** the slow push while the plate holds, and on the end card (fraction closer) */
const HOLD_PUSH = 0.035;
/** O3: the travel down to the end card takes this long from the groove (mv-14: 1.8 s ran 74 px/frame in 9:16) */
const TRAVEL = 3.0;
/** the end card's three print-ins, in beats after the groove comes in: line 1, line 2, the rest */
const END_BEATS = [4, 6, 10];
/** the kettle's pose on the page: yaw (3/4 view) and pitch (seen a little from above) */
const KETTLE_YAW = -0.42;
const KETTLE_PITCH = 0.2;
/** steam: every geiger click puffs; before the whistle only every other click, and smaller */
const PUFF_EVERY_EARLY = 2;
/** the whistle: rises from "safe" to "teakettle", screams to the hush; after the slam it shrieks with the band */
const JET_RISE_FROM = 'safe';
/** the grade's exposure (paper reads cream, ink near-black) */
const EXPOSURE = 1.32;
/** the end card's frame: this much wider than region B (a margin round the printed rules) */
const END_WIDE = 1.07;
/** the film's grounding (look.ts FILM_LOOK) on the printed plate: none. The plate is ink on paper, and the kettle is drawn
 *  from a model, so a crease's shade landed inside its handle and under its spout as a grey smudge the engraver never cut
 *  (sweep 10 round 3). 1 = the film's value */
const PLATE_GROUNDING = 0;
/** the lamp: its level, dimming a little as the band decays at the end */
const LAMP_END_DIM = 0.12;

interface St {
  T: OutroTimes;
  page: Page;
  kettle: Kettle;
  clicks: number[];
  beat: number;
  endT: [number, number, number];
}
const ST = new WeakMap<SectionCtx, St>();

function jetAt(t: number, T: OutroTimes) {
  const rise = minJerk(seg(t, (T as unknown as Record<string, number>)[JET_RISE_FROM], T.teakettle + 0.1));
  const cut = t >= T.hush && t < T.slam ? 0 : 1;
  const gap = t >= T.gap && t < T.groove ? 0.35 : 1;
  return rise * cut * gap;
}

const section: CinemaSection = {
  async setup(ctx) {
    layFilmLook(ctx.cin);
    await fontsReady();
    const T = outroTimes(ctx);
    const { cin } = ctx;
    const page = new Page(cin.portrait, cin.W / cin.H);
    ctx.group.add(page.group);
    const kettle = new Kettle(page.uniforms);
    kettle.group.position.copy(page.kettleAt);
    kettle.group.scale.setScalar(page.kettleScale);
    kettle.group.rotation.set(KETTLE_PITCH, KETTLE_YAW, 0, 'XYZ');
    page.group.add(kettle.group);
    page.syncMatrix();
    // the geiger clicks (the take's own onsets in the outro), and the beat length
    const clicks = ctx.clock.audio.snare.filter((x) => x > T.start - 2 && x < T.end + 1);
    const m = ctx.clock.map;
    const beat = m.beatToTime(m.timeToBeat(T.groove) + 1) - T.groove;
    const b0 = Math.round(m.timeToBeat(T.groove));
    const endT = END_BEATS.map((b) => m.beatToTime(b0 + b)) as [number, number, number];
    ST.set(ctx, { T, page, kettle, clicks, beat, endT });
  },
  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, page, kettle } = st;
    const puffs = st.clicks.filter((c, i) => c < t && c > t - 2 && (c > T.safe || i % PUFF_EVERY_EARLY === 0));
    const tip = kettle.spoutTip();
    kettle.group.updateMatrixWorld(true);
    const w = kettle.group.localToWorld(tip.clone());
    page.group.worldToLocal(w);
    const hush = t >= T.hush && t < T.slam ? 1 : 0;
    page.drawAnim(t, {
      capA: seg(t, T.top - 0.1, T.adviser + 0.6),
      quoteA: seg(t, T.safe - 0.1, T.safe + 0.45),
      flame: 1,
      puffs,
      jet: jetAt(t, T),
      jetPulse: (((t - T.slam) / st.beat) % 1 + 1) % 1,
      spout: new THREE.Vector2(w.x, w.y),
      hush,
    });
    const k = st.endT.map((e) => seg(t, e - 0.05, e + 0.35)) as [number, number, number];
    page.setEnd(k);
    // the needles live through the held card: the reactor's stops a hair short of its line, the AI mind's never stops
    const N = END_DIALS.needle, Lv = END_DIALS.live;
    const t0 = st.endT[2] + Lv.from;
    const ur = seg(t, t0, t0 + Lv.reactorDur), um = seg(t, t0, t0 + Lv.mindDur);
    const crawl = (um < 0.3 ? (um * um) / 0.6 : 0.15 + (um - 0.3)) / 0.85;
    page.setNeedles(N.reactor + (Lv.reactorTo - N.reactor) * minJerk(ur), N.mind + (Lv.mindTo - N.mind) * crawl);
  },
  update(ctx, sub) {
    const st = ST.get(ctx)!;
    const { cin } = ctx;
    const { T, page, kettle } = st;
    const t = sub.t;
    // the lid rattles on the clicks (harder while it whistles), the flap opens with the jet
    let rattle = 0;
    const jet = jetAt(t, T);
    for (const c of st.clicks) {
      const a = t - c;
      if (a < 0 || a > 0.25) continue;
      rattle += Math.exp(-a / 0.05) * Math.sin(a * 90) * (0.25 + 0.75 * jet);
    }
    kettle.update(t, { rattle, flap: jet });
    // the lamp dims a hair as the band decays
    page.uniforms.uLevel.value = 1 - LAMP_END_DIM * seg(t, T.fade, T.end);
    // ---- camera: open wide and tilted on the page, settle onto the plate, hold, travel down to the end card
    const RA = page.regionA, RB = page.regionB;
    const tv = Math.tan(((FOV * Math.PI) / 180) / 2);
    const dA = RA.h / 2 / tv;
    const land = minJerk(seg(t, T.start, T.start + OPEN_LAND));
    // the holds' slow pushes ease in and out (mv-14: they were linear, starting and stopping on a corner)
    const push = 1 - HOLD_PUSH * minJerk(seg(t, T.start + OPEN_LAND, T.groove)) - HOLD_PUSH * minJerk(seg(t, T.groove + TRAVEL, T.end));
    const travel = minJerk(seg(t, T.groove, T.groove + TRAVEL));
    const d = dA * (OPEN_WIDE + (1 - OPEN_WIDE) * land) * push * (1 + (END_WIDE - 1) * travel);
    const cy = RA.cy + (RB.cy - RA.cy) * travel;
    const tilt = OPEN_TILT * (1 - land);
    const target = new THREE.Vector3(0, cy - 0.02 * (1 - land), 0);
    const pos = new THREE.Vector3(0, cy - Math.sin(tilt) * d, Math.cos(tilt) * d);
    cin.shot(pos, target, { fov: FOV, aperture: 0.0006 * (1 - land) + 0.0002 });
    cin.scene.background = new THREE.Color('#0b0806');
    const g = cin.grade;
    g.ao = (g.ao ?? 0) * PLATE_GROUNDING;
    g.contact = (g.contact ?? 0) * PLATE_GROUNDING;
    g.exposure = EXPOSURE * seg(t, T.start - 0.05, T.start + 0.35);
    g.bloom = 0.05;
    g.halation = 0.04;
    g.vignette = 0.4;
    g.grain = 0.05;
    g.saturation = 0.95;
    g.contrast = 1.16;
    g.aberration = 0.2;
    g.lift = [0, 0, 0];
    void clamp01;
  },
  // the engineer's line is typed straight onto the catalogue page (director, round 1): the paper theme, not the
  // film-wide printout strip
  lyrics: (ctx) => ({ ...MANUAL, voices: { ...MANUAL.voices, spoken: { font: 'mono', theme: 'paper' } }, place: ctx.cin.portrait ? 0.87 : 'low' }),
};
export default section;
