import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { LIFE } from '../look.ts';
import { WL, setVoid } from '../palette.ts';
import { Hall, initDawn, hallGrade, hallWarm, panelSurface, panelPoint, panelFrame, PANELS, lampAt, lampColour, LAMP_QP } from '../../../heroes/wl-hall.ts';
import { StitchWork, Needle } from '../../../heroes/wl-stitch.ts';
import { borderPlan, BORDER_PANEL } from '../../../heroes/wl-border.ts';
import { panel1, panel2Fate, P1, P2X, warLift, WAR_LIFT } from './v2-panel.ts';
import { v2Times, type V2Times } from './b-time.ts';
import { shootRegion, lerpRegion, shotAt, hangRegion, hangOpts, hangEdges, type Region, type ShotOpts } from './b-shot.ts';
import { METER } from './b-shot.ts';
import { minJerk } from '../../../kit/motion.ts';
import { steady, cruise } from './cam.ts';

/**
 * V2 · 44.62–71.67 (builder B): THE SKEPTIC sings 1952 (`duet`; a gentle band enters at ≈45.0). Panels 1 and 2
 * on the north wall of the hall, the morning still grey (A's dawn). Plans: ./v2-panel.ts. Word times: ./b-time.ts.
 *
 *   S1 [section start → "H-bomb"]  Panel 1, 1945: HERE TWO BOMBS END A WAR, two bombs over two towns, the
 *        soldiers walking home; a slow truck east.                                   ("Nineteen fifty-two,")
 *   S2 ["H-bomb" → "Anyone"]      Panel 1, 1952, the Bayeux comet: on "second" the SECOND SUN is stitched in
 *        time-lapse (its cloud rising from the sea, then the sun); a cut on "shore" to the ship, whose men shade
 *        their eyes, and THESE MEN WONDER AT A SECOND SUN is stitched over them (9:16 trucks east from THESE to SUN,
 *        framed on the hanging: SHIP_TRUCK_P).
 *   S3 ["Anyone" → "They were right"]  Panel 2, the war stitched in advance: missiles crossing the sea between two
 *        coasts' cities; the caption HERE COMES THE NUCLEAR WAR stitched as it's sung, its WAR finishing on "war",
 *        then · AS ANYONE COULD SEE.
 *   S4 ["They were right" → "They were only wrong"]  along the war, a tag stitched on each "right", a held shot
 *        each and a clean cut between (the polish pass: no trucks between them): THE FIRE (city B in flames,
 *        "fire,"), a cut on "the" to THE FALLOUT (grey knots raining on the fields, "fallout,"), a cut on the third
 *        "right" to THE DEAD (lying still in the lower border, "dead").
 *   S5 ["They were only wrong" → the cut]  close on the stitched WAR; a needle slides under its last stitch and,
 *        on "decide", lifts it: the unpicking begins (ch1 carries it on).
 */

// ---------------------------------------------------------------- tweakables
/** how long the time-lapse of each thing takes (s) */
const SECOND_DUR = 1.55; // the second sun: column, cap, disc and rays, from "second"
const WONDER_CAP_DUR = 1.35; // THESE MEN WONDER AT A SECOND SUN, from "shore"
const CAP_A_LEAD = 0.4; // the war caption's first piece starts this long after "coming:"
const WAR_DUR = 0.5; // WAR, ending on "war"
const CAP_B_DUR = 1.3; // · AS ANYONE COULD SEE, right after "war"
const TAG_DUR = 0.55; // THE FIRE / THE FALLOUT / THE DEAD, from their words
/** the needle under WAR's middle letter (v2-panel WAR_LIFT: its strokes come out from "decide"; ch1 finishes WAR): it
 *  arrives this long before "decide" (s), and its size (m: a large crewel needle; sweep 9, critic #8: the default 0.9 mm
 *  read as a hair at this distance) */
const NEEDLE_IN = 1.1;
const NEEDLE_SIZE = { r: 0.00072, len: 0.052 };
/** camera regions (panel-local metres: centre x, y, width and height that must fit above the lyric tape) */
const R_1945: Region = { panel: 'p1', x: 0.76, y: 0.255, w: 1.3, h: 0.36 };
const R_1945b: Region = { panel: 'p1', x: 0.9, y: 0.255, w: 1.2, h: 0.34 };
const R_ISLAND: Region = { panel: 'p1', x: 2.6, y: 0.27, w: 0.8, h: 0.3 };
const R_SHIP: Region = { panel: 'p1', x: 3.78, y: 0.27, w: 1.25, h: 0.3 };
/** a cut lands this long before its word (s) */
const CUT = 0.08;
/** 9:16 trucks along the 1945 caption (S1): from, to (panel-local x); S2's ship in 9:16: its centre and the share of
 * R_SHIP's width it keeps (wide enough for THESE MEN WONDER AT A SECOND SUN whole, so the shot holds still) */
const R_1945_P = [0.48, 1.12];
/** 9:16: the truck along the 1945 caption runs at an even pace with eased ends (cam.ts cruise ramp; window 4: the
 * min-jerk truck peaked at 33.4 px/frame in the middle). Window 11: 0.42 → 1.18 with ramp 0.3 still peaked at 26.9
 * px/f; the path is shortened (HERE and WAR each kept clear of the frame's edges) and the ramps shortened, so the
 * cruise is slower */
const R_1945_RAMP = 0.22;
/** 9:16 (sweep 7): the tall frame can't hold THESE MEN WONDER AT A SECOND SUN whole over the ship (held at x 3.85 it cut
 * THESE and SUN, so the second sun was never named): it trucks east with the needle as the caption is stitched, from
 * THESE to SUN (as the 1945 caption's truck), framed on the hanging (b-shot HANG_P): from THESE at the frame's west
 * edge to SUN at its east edge (`edge` m in from each, from the caption's stitched bounds), the cruise's ramps (cam.ts);
 * seen from `yaw`° (from the east, steeper than the 16:9's) so more of the caption fits and the truck stays calm */
const SHIP_TRUCK_P = { ramp: 0.3, edge: 0.03, yaw: -38 };
/** S3 follows the war caption's working edge along the sea: the region's width and height, its lag behind the edge;
 * `steady` (s): the follow is averaged over ± this window so it glides instead of stepping with each piece; 9:16
 * keeps `portraitW` of the width (wider than the default, so the follow is slower on screen) */
const R_FOLLOW = { y: 0.285, w: 1.15, h: 0.3, lag: 0.3, x0: 0.62, steady: 0.7, taps: 49, portraitW: 0.52 };
/** …then, this long before "war", it settles on the whole caption (9:16: on WAR) and holds while it's read */
const SETTLE_LEAD = 1.5, SETTLE_DUR = 0.9;
/** 9:16: the follow comes to rest on WAR (the frame's centre `lag` m behind the working edge, so WAR ends up just
 * right of centre) while the lens straightens over the last `dur` s before "war"; `steady` (s): 9:16 averages the follow
 * over ± this window (window 4: at R_FOLLOW.steady the follow sped up, slowed at the gap between lines and sped up again,
 * and braked in two steps onto WAR: kinks to 3.2 px/frame² at 54.3-57.0), with `taps` samples (dense, so the
 * stitching's corners don't come through as small steps every sample) */
const SETTLE_P = { lead: 1.4, dur: 1.4, portraitW: 0.52, lag: 0.2, steady: 1.2, taps: 49 };
const R_CAPTION: Region = { panel: 'p2', x: 1.8, y: 0.33, w: 1.3, h: 0.2 };
const R_CAPTION_P = { w: 1.0, h: 0.2 };
const R_FIRE: Region = { panel: 'p2', x: 2.94, y: 0.27, w: 0.95, h: 0.3 };
const R_FALLOUT: Region = { panel: 'p2', x: 4.55, y: 0.235, w: 1.2, h: 0.32 };
/** THE DEAD (window 4, review-c: the dead were small grey shapes along the hem of a wide on the fallout, the tag cut
 * at the frame's edge, in 9:16 never seen): the tag THE DEAD centred with the dead lying under it, near; 9:16 its own
 * width (`R_DEAD_P.w` is the frame's, not scaled by PORTRAIT_W) so the tag is whole over two or three of the dead */
const R_DEAD: Region = { panel: 'p2', x: 5.83, y: 0.095, w: 0.8, h: 0.2 };
const R_DEAD_P: Region = { panel: 'p2', x: 5.83, y: 0.11, w: 0.36, h: 0.2 };
/** …and where its centre sits down the tall frame (b-shot `top`; default 0.4): lower, so the hem lands just over the read-along */
const R_DEAD_P_TOP = 0.52;
/** close on WAR: from, to (pushing in). 16:9 starts on the whole caption (`R_WORD_A_L`: its centre and size, panel
 * m) so HERE COMES THE NUCLEAR WAR · AS ANYONE COULD SEE reads before the push onto WAR ("only wrong about one
 * thing"); round 3, mv-19e: from 0.46 m on WAR it cropped the line to "…AR·WAR / …SEE" */
const R_WORD_A = { w: 0.46, h: 0.16 };
const R_WORD_A_L = { x: 1.8, y: 0.335, w: 1.2, h: 0.2 };
const R_WORD_B = { w: 0.22, h: 0.075 };
/** the push's ramps (share of it spent speeding up and slowing down; cam.ts cruise): an even push, peak ~20 px/frame */
const WORD_RAMP = 0.3;
const SHOT = { fov: 30, pfov: 46 };
/** each shot's angle off square-on (deg; + from the west, the cloth receding east; − from the east): depth, the
 * cloth's sag and the stitches' relief show; the S3 follow keeps its angle as it settles to be read (sweep 7: from
 * 22° the straightening swung the frame, 27.7 px/frame; the caption reads at 22°). Sweep 7 (Depth): 22°
 * as v1's cloth shots (they were 8-12°, the sideK 0.14-0.22 of b-shot), the lens opened by `apK` (b-shot: the aperture
 * as a share of the eye's distance; `papK` 9:16) so the near and far cloth soften while the region's centre stays sharp;
 * 9:16's S3 follow from `ps3`°, held as it comes to rest on WAR (framed on the hanging, the steeper angle keeps the
 * follow's pace calm on screen, 23 px/frame at most; straightening as it settled swung the frame: 26) */
const ANGLE = { s1: 22, s2: -22, s3: 22, s4: -22, s5: -22, apK: 0.01, papK: 0.007, ps3: 36 };
/* 9:16 (sweep 7): the ship (S2) and the war's follow (S3) frame the hanging, not the wall (b-shot HANG_P: they were a
 * band in the top half of the tall frame over a bare half of wall) */

/**
 * THE STITCHER'S LAMP (sweep 7, Light; OFF: k 0, tried and not landed, see docs/progress/mv/sweep7/19.md › window 6):
 * a warm lamp by the work before sunrise, below the hanging and west of each shot's subject. Its place from the
 * shot's subject (panel-local m: `dx` along, `dy` up; `out` m from the cloth), `k`: what it adds to the subject's
 * light (× the hall's at the section's start; 0 = off). `amb` 1: the meter leaves the lamp out (it lights over the
 * exposure), `ex` trims that exposure, `warm` its colour (0 white … 1 the flame). `?wllamp=k,dx,dy,out[,amb,ex,warm]`
 * overrides it for A/B. Subjects: lampSubject(). wl-light › lampAt / setHallLamp / lampColour. Window 7 tried the
 * ambient-metered lamp too (not landed: a faint warm wash at normal size, no pool edge; near the cloth it washes).
 */
const LAMP = { k: 0, dx: -1.0, dy: -0.35, out: 0.6, amb: 0, ex: 1, warm: 1 };

let hall: Hall;
let w1: StitchWork, w2: StitchWork;
let needle: Needle;
/** the working needles of the time-lapse (the second sun, the caption, the tags), each with its tail of wool */
let workNeedles: Needle[] = [];
let T: V2Times;
let warBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
/** WAR's middle letter's strokes as they come out: [id, u0, u1, x, y] (v2-panel warLift) */
let liftRun: [string, number, number, number, number][] = [];
let wonderBox = { x0: 0, y0: 0, x1: 0, y1: 0 };
/** the war caption's pieces as stitched: [t0, t1, x0, x1] (panel-local x), for S3's follow */
let capRun: [number, number, number, number][] = [];

const section: CinemaSection = {
  async setup(ctx: SectionCtx) {
    initDawn(ctx.clock);
    T = v2Times(ctx);
    hall = new Hall();
    ctx.group.add(hall.group);
    // the borders under and over both panels (D's; BORDER_PANEL leaves the dead's stretch of p2 blank for B's own dead)
    const p1len = PANELS.p1.x1 - PANELS.p1.x0, p2len = PANELS.p2.x1 - PANELS.p2.x0;
    const borders = (id: 'p1' | 'p2', len: number, seed: number) => ({
      items: [
        ...borderPlan({ band: 'lower', x0: 0, x1: len, y0: 0, h: 0.08, seed, specials: BORDER_PANEL[id].lower }).items,
        ...borderPlan({ band: 'upper', x0: 0, x1: len, y0: 0.42, h: 0.08, seed: seed + 5, specials: BORDER_PANEL[id].upper }).items,
      ],
    });
    w1 = new StitchWork({ items: [...borders('p1', p1len, 11).items, ...panel1().items] }, { surface: panelSurface('p1'), at: [PANELS.p1.x0, 0] });
    w2 = new StitchWork({ items: [...borders('p2', p2len, 23).items, ...panel2Fate().items] }, { surface: panelSurface('p2'), at: [PANELS.p2.x0, 0], inkUnder: true });
    ctx.group.add(w1.group, w2.group);
    // what's stitched as it's sung (everything else was stitched long ago)
    // the cloud rolls up from the sea, then the sun comes out of it (the plan draws the sun under the cloud)
    w1.schedule('p1.second.cloud', T.second - 0.1, T.second + SECOND_DUR * 0.6);
    w1.schedule('p1.second.sun', T.second + 0.25, T.second + SECOND_DUR);
    w1.schedule('p1.cap.wonder', T.shore, T.shore + WONDER_CAP_DUR);
    w2.schedule('war.cap.a', T.coming + CAP_A_LEAD, T.war - WAR_DUR - 0.05);
    w2.schedule('war.cap.war', T.war - WAR_DUR, T.war);
    w2.schedule('war.cap.b', T.war + 0.08, T.war + 0.08 + CAP_B_DUR);
    w2.schedule('war.tag.fire', T.fire, T.fire + TAG_DUR);
    w2.schedule('war.tag.fallout', T.fallout, T.fallout + TAG_DUR);
    w2.schedule('war.tag.dead', T.dead, T.dead + TAG_DUR);
    // "decide": the needle lifts WAR's middle letter out, stroke by stroke (WAR_LIFT); each stitch rises in a loop first
    liftRun = warLift(w2, T.decide);
    for (const [id, u0, u1] of liftRun) w2.unpickItem(id, u0, u1);
    w2.pull = WAR_LIFT.pull;
    warBox = w2.bounds('war.cap.war');
    wonderBox = w1.bounds('p1.cap.wonder');
    const ox = PANELS.p2.x0;
    const ba = w2.bounds('war.cap.a'), bw = w2.bounds('war.cap.war'), bb = w2.bounds('war.cap.b');
    capRun = [
      [T.coming + CAP_A_LEAD, T.war - WAR_DUR - 0.05, ba.x0 - ox, ba.x1 - ox],
      [T.war - WAR_DUR, T.war, bw.x0 - ox, bw.x1 - ox],
      [T.war + 0.08, T.war + 0.08 + CAP_B_DUR, bb.x0 - ox, bb.x1 - ox],
    ];
    needle = new Needle({ thread: WL.walnut, ...NEEDLE_SIZE });
    ctx.group.add(needle.group);
    for (const c of [WL.weld, WL.walnut]) {
      const n = new Needle({ thread: c });
      workNeedles.push(n);
      ctx.group.add(n.group);
    }
    await hallWarm(ctx);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const cin = ctx.cin;
    const t = sub.t, ft = sub.frameT;
    hall.update(t, cin);
    w1.update(ft);
    w2.update(ft);
    const starts = [0, T.hbomb - 0.1, T.shore - CUT, T.anyone - 0.15, T.they - 0.12, T.theFallout - CUT, T.right3 - CUT, T.only - 0.12];
    const k = shotAt(starts, ft);
    needle.group.visible = false;
    for (const n of workNeedles) n.group.visible = false;
    if (k === 0) {
      // 9:16 can't hold the 1945 caption whole: it trucks along it instead
      const a = cin.portrait ? { ...R_1945, x: R_1945_P[0] } : R_1945, b = cin.portrait ? { ...R_1945b, x: R_1945_P[1] } : R_1945b;
      let r = lerpRegion(a, b, t, 44.6, T.hbomb);
      if (cin.portrait) {
        const u = cruise(Math.min(1, Math.max(0, (t - 44.6) / (T.hbomb - 44.6))), R_1945_RAMP);
        r = { panel: a.panel, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, w: a.w + (b.w - a.w) * u, h: a.h + (b.h - a.h) * u };
      }
      shootRegion(cin, r, shotOpts(cin, ANGLE.s1));
    } else if (k === 1) {
      // hold on the island while the second sun is stitched
      shootRegion(cin, R_ISLAND, shotOpts(cin, ANGLE.s2));
      workNeedle(0, w1, 'p1', 'p1.second', ft);
    } else if (k === 2) {
      // a cut on "shore" to the ship as THESE MEN WONDER AT A SECOND SUN is stitched over its men
      let r = R_SHIP;
      if (cin.portrait) {
        const t0 = T.shore - CUT, t1 = T.anyone - 0.15;
        const u = cruise(Math.min(1, Math.max(0, (t - t0) / (t1 - t0))), SHIP_TRUCK_P.ramp);
        // the frame's half-width on the cloth (HANG_P's distance), so THESE starts at its west edge and SUN ends at its east
        const e = hangEdges(cin, SHIP_TRUCK_P.yaw);
        const x0 = wonderBox.x0 - PANELS.p1.x0 - SHIP_TRUCK_P.edge + e.west, x1 = Math.max(x0, wonderBox.x1 - PANELS.p1.x0 + SHIP_TRUCK_P.edge - e.east);
        r = hangRegion('p1', x0 + (x1 - x0) * u);
      }
      shootRegion(cin, r, cin.portrait ? shotOpts(cin, SHIP_TRUCK_P.yaw, hangOpts()) : shotOpts(cin, ANGLE.s2));
      workNeedle(0, w1, 'p1', 'p1.second', ft);
      workNeedle(1, w1, 'p1', 'p1.cap.wonder', ft);
    } else if (k === 3) {
      // follow the caption's working edge as the prophecy is stitched, then settle on it to be read: ONE path (the
      // follow blended into the settle with a min-jerk weight), every parameter steadied, so it never kinks
      const P = cin.portrait;
      const ts = T.war - (P ? SETTLE_P.lead : SETTLE_LEAD);
      const sd = P ? SETTLE_P.dur : SETTLE_DUR;
      const settle: Region = P ? { panel: 'p2', x: (warBox.x0 + warBox.x1) / 2 - PANELS.p2.x0 - 0.08, y: 0.33, ...R_CAPTION_P } : R_CAPTION;
      const lo = T.anyone - 0.15;
      const hi = T.they - 0.12;
      const par = (tt: number) => {
        const wgt = minJerk(Math.min(1, Math.max(0, (tt - ts) / sd)));
        if (P) {
          // 9:16: the follow simply comes to rest on WAR as its last stitch goes in (no separate settle move)
          const px = Math.max(R_FOLLOW.x0, capEdge(Math.min(tt, T.war)) - SETTLE_P.lag);
          return [px, R_FOLLOW.y + (settle.y - R_FOLLOW.y) * wgt, R_FOLLOW.w, R_FOLLOW.h, ANGLE.ps3, R_FOLLOW.portraitW];
        }
        const fx = Math.max(R_FOLLOW.x0, capEdge(Math.min(tt, ts + sd)) - R_FOLLOW.lag);
        return [fx + (settle.x - fx) * wgt, R_FOLLOW.y + (settle.y - R_FOLLOW.y) * wgt, R_FOLLOW.w + (settle.w - R_FOLLOW.w) * wgt, R_FOLLOW.h + (settle.h - R_FOLLOW.h) * wgt, ANGLE.s3, R_FOLLOW.portraitW + (SETTLE_P.portraitW - R_FOLLOW.portraitW) * wgt];
      };
      const v = [0, 1, 2, 3, 4, 5].map((i) => steady((u) => par(u)[i], t, lo, hi, P ? SETTLE_P.steady : R_FOLLOW.steady, P ? SETTLE_P.taps : R_FOLLOW.taps));
      // 9:16 frames the hanging (HANG_P): the follow's x as before, the height and centre the hanging's
      if (P) shootRegion(cin, hangRegion('p2', v[0]), shotOpts(cin, v[4], hangOpts()));
      else shootRegion(cin, { panel: 'p2', x: v[0], y: v[1], w: v[2], h: v[3] }, shotOpts(cin, v[4]));
      workNeedle(1, w2, 'p2', 'war.cap', ft);
    } else if (k >= 4 && k <= 6) {
      // THE FIRE, THE FALLOUT, THE DEAD: each held while its tag is stitched, a cut between
      const deadP = k === 6 && cin.portrait;
      shootRegion(cin, k === 4 ? R_FIRE : k === 5 ? R_FALLOUT : deadP ? R_DEAD_P : R_DEAD, shotOpts(cin, ANGLE.s4, { portraitW: deadP ? 1 : undefined, top: deadP ? R_DEAD_P_TOP : undefined }));
      workNeedle(1, w2, 'p2', 'war.tag', ft);
    } else {
      const cx = (warBox.x0 + warBox.x1) / 2 - PANELS.p2.x0, cy = (warBox.y0 + warBox.y1) / 2;
      const u = cruise(Math.min(1, Math.max(0, (t - T.only) / (T.decide + 0.6 - T.only))), WORD_RAMP);
      const A = cin.portrait ? { x: cx + 0.02, y: cy - 0.01, ...R_WORD_A } : R_WORD_A_L;
      // the size eases on a log scale (an even push on screen), the centre with it
      const g = Math.log(R_WORD_B.w / A.w), w = A.w * Math.exp(g * u), uc = (A.w - w) / (A.w - R_WORD_B.w);
      const reg: Region = { panel: 'p2', x: A.x + (cx + 0.02 - A.x) * uc, y: A.y + (cy - 0.01 - A.y) * uc, w, h: A.h * (w / A.w) * (1 - uc) + R_WORD_B.h * uc };
      shootRegion(cin, reg, shotOpts(cin, ANGLE.s5, { top: 0.42, portraitW: 1.15 }));
      poseNeedle(t);
    }
    // detail levels from the camera (A's kit: full fibre up close, cheaper far)
    w1.autoDetail(cin.camera.position);
    w2.autoDetail(cin.camera.position);
    hall.lod(cin.camera.position);
    // the stitcher's lamp, placed from the shot's subject (fixed per shot, so it never slides with a move)
    const la = lampSubject(k);
    const q = LAMP_QP ?? [LAMP.k, LAMP.dx, LAMP.dy, LAMP.out, LAMP.amb, LAMP.ex, LAMP.warm];
    const f = panelFrame(la.panel);
    const amb = q[0] > 0 && q[4] > 0;
    lampAt(panelPoint(la.panel, la.x + q[1], la.y + q[2]).addScaledVector(f.normal, q[3]), panelPoint(la.panel, la.x, la.y), f.normal, 44.62, q[0], 0.12, !amb, lampColour(q[6] ?? 1));
    hallGrade(cin, t, { meter: { p: METER.p, n: METER.n }, exposure: amb ? (q[5] ?? 1) : 1 });
  },
  lyrics: (ctx, t) => {
    // the tape sits low on the linen of the lower border and the sea; under the close WAR shot it's on clean linen
    void ctx;
    void t;
    return { ...LIFE, place: 'low' };
  },
};

/** the stitcher's lamp's subject in shot k (its starting region's centre; S5 on WAR) */
function lampSubject(k: number): { panel: string; x: number; y: number } {
  const r = [R_1945, R_ISLAND, R_SHIP, R_CAPTION, R_FIRE, R_FALLOUT, R_DEAD][k];
  return r ?? { panel: 'p2', x: (warBox.x0 + warBox.x1) / 2 - PANELS.p2.x0, y: (warBox.y0 + warBox.y1) / 2 };
}

/** a cloth shot's options: its angle (deg, ANGLE) and the lens opened with the distance (ANGLE.apK) */
function shotOpts(cin: { portrait: boolean }, yaw: number, o: ShotOpts = {}): ShotOpts {
  return { ...SHOT, yaw, apK: cin.portrait ? ANGLE.papK : ANGLE.apK, ...o };
}

/** a needle at the working edge of what's being stitched (`prefix`), its tail of wool back to the cloth */
function workNeedle(i: number, w: StitchWork, panel: string, prefix: string, ft: number) {
  const e = w.edge(prefix, ft);
  if (!e.active) return;
  void panel;
  const nrm = e.normal.clone();
  const tip = e.world.clone().addScaledVector(nrm, -0.002);
  const eyeDir = nrm.clone().multiplyScalar(0.9).add(new THREE.Vector3(e.dir[0] * 0.3, e.dir[1] * 0.3 + 0.1, 0));
  const eye = tip.clone().addScaledVector(eyeDir.clone().normalize(), workNeedles[i].len * 0.93);
  const back = e.world.clone().addScaledVector(nrm, 0.0015);
  workNeedles[i].pose({ tip, eyeDir, threadTo: [eye.clone().lerp(back, 0.5).addScaledVector(nrm, 0.012), back], visible: true });
}

/** where the war caption's needle is at time t (panel-local x), eased into its first piece */
function capEdge(t: number) {
  const [a0, , ax0] = capRun[0];
  if (t <= a0) return ax0 - (1 - minJerk(Math.min(1, Math.max(0, (t - T.anyone) / Math.max(0.01, a0 - T.anyone))))) * 0.12;
  for (let i = capRun.length - 1; i >= 0; i--) {
    const [t0, t1, x0, x1] = capRun[i];
    if (t >= t0) return x0 + (x1 - x0) * Math.min(1, (t - t0) / (t1 - t0));
  }
  return ax0;
}

/** the needle comes down from the east onto WAR's middle letter, its tip under the first stroke to come out (the A's
 *  bar), and on "decide" tips up, lifting it; it holds there, raised, as the letter comes undone round it */
function poseNeedle(t: number) {
  if (!liftRun.length || t < T.decide - NEEDLE_IN - 0.4) return;
  const surf = panelSurface('p2');
  const x = liftRun[0][3], y = liftRun[0][4];
  const at = surf.point(x, y);
  const nrm = surf.normal(x, y);
  const right = new THREE.Vector3(1, 0, 0);
  const slide = minJerk(Math.min(1, Math.max(0, (t - (T.decide - NEEDLE_IN)) / (NEEDLE_IN * 0.8))));
  const lift = minJerk(Math.min(1, Math.max(0, (t - T.decide) / 0.5)));
  // in from the east and above (clear of the R's and the A's threads), the tip just under the bar's thread; the shaft
  // rises east at ~25° so it clears the A's leg
  const tip = at.clone().addScaledVector(right, 0.03 * (1 - slide)).addScaledVector(nrm, 0.0006 + 0.014 * (1 - slide) ** 2 + 0.004 * lift);
  const eyeDir = right.clone().multiplyScalar(0.9).addScaledVector(nrm, 0.42 + 0.4 * lift).add(new THREE.Vector3(0, 0.1, 0));
  needle.pose({ tip, eyeDir, visible: slide > 0.01 });
}

export default section;
