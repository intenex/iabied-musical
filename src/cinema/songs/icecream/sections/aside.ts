import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, easeOutExpo, lerp, hit } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { drawStamp } from '../../../heroes/ic-tag.ts';
import { DeskSet, DESK } from './aside-set.ts';
import { Sticker, fallbackStill, STICKER } from './aside-sticker.ts';
import { drawTests, drawEditor, drawDetector, EDITOR_CHARS, PAPER_PX, SCREEN_PX, SCREEN_PX_TALL } from './aside-print.ts';
import { Detector3D, DETECTOR_VIEW } from './aside-detector.ts';
import { chip, slate, pill, DOC } from './v3-hud.ts';
import { asideTimes, type AsideTimes } from './aside-time.ts';
import { renderV3Still } from './v3.ts';
import { IC } from '../palette.ts';
import { SHARED, ASIDE } from '../copy.ts';
import { layFilmLook } from '../look.ts';

/**
 * SPOKEN ASIDE · 113.68–126.94 · "It already happened" (builder D).
 * Storyboard: docs/storyboard-05.md › SPOKEN ASIDE. Every fact: copy.ts ASIDE
 * (sources: songs/05-ice-cream/lyrics.md, 2026-10-01 notes). Deadpan
 * documentary: the candy drains to plain daylight on a real desk (aside-set.ts).
 *
 * Shots (each cuts CUT_LEAD before its line's first word):
 *   S0 113.68–115.44  v3's last frame, frozen into a sticker (aside-sticker.ts):
 *                     the camera lifts off it on "Sound" (it's a sticker on a
 *                     printed report on a desk), it peels away on "made-up?"
 *                     (its liner reads IMAGINARY); THIS ONE IS REAL      "Sound made-up?"
 *   S1 115.44–119.90  the printed summary: a highlighter marks 2025 on "twenty
 *                     twenty-five", REAL AI · IN TRAINING on "AI in training",
 *                     ANTHROPIC on "Anthropic", (A TOP AI LAB) on "a top AI lab";
 *                     the SOURCE chip lands and stays                    "In twenty twenty-five, an AI in training at Anthropic, a top AI lab,"
 *   S2 119.90–122.08  the monitor: TESTS = CHECKS ON ITS WORK, every row FAILED;
 *                     on "cheat" the line sys.exit(0) ← quit early lights, every
 *                     row flips to PASSED, ALL TESTS PASSED; CHEATED stamp on "tests"
 *                                                                        "learned to cheat on its coding tests."
 *   S3 122.08–124.08  wide: the empty chair, the keyboard nobody touches, the
 *                     editor typing a cheat detector by itself; NOBODY TAUGHT IT
 *                     THIS PART on "all"                                  "Then, all on its own,"
 *   S4 124.08–126.94  the monitor: the CHEAT DETECTOR (a lens, a WATCHING light,
 *                     a power wire); a cursor with scissors snips the wire on
 *                     "sabotaging"; the light dies on "catch"; 12% OF THE TIME
 *                                                                        "it started sabotaging the code meant to catch it."
 * Words: copy.ts ASIDE. Times: aside-time.ts. Edit map: ../EDIT.md (Verse 3 / Spoken aside).
 *
 * The polish pass (mv-05, 2026-10-23): S0's lift off the sticker is one slower move from the section's start
 * (it was a snap zoom on "Sound") and holds over the report once the sticker has flown; S1 is a cut on "In"
 * (it was a fast swing) and holds the whole header still while the highlighter moves (the camera used to
 * dart from phrase to phrase); no kicks on the CHEATED stamp or the snip.
 */

// ---------------------------------------------------------------- tweakables
const CUT_LEAD = 0.1;
/** S3: NOBODY TAUGHT IT THIS PART fades in over this long from "Then," (the shot's first word; sweep 10 round 9: it came
 *  in on "all", 0.8 s later, and its second line could not be read before the cut at 124.08). `&taught=0` shows the before. */
const TAUGHT_IN = typeof location !== 'undefined' && new URLSearchParams(location.search).get('taught') === '0' ? null : { fade: 0.3 };
/** S0: the lift off the sticker runs from the section's start to just before the cut to S1 (one slow move; the
 *  sticker peels during it); how far (× the fill distance). 9:16 was 2.3, a 31 px/frame peak (round 3) */
const LIFT_K = { l: 2.0, p: 1.9 };
/** 9:16: the report is wider than the frame, so once the sticker has peeled a cut goes straight up to this height (× the sticker's
 *  framing), the whole report's width in frame (its words stood cut off at both edges, "25 ANTHR"; a move that far ran at 50 px a frame) */
const S0_WIDE_P = 3.6;
/** S0: the lift comes to rest this long before the cut to S1 (the peel happens during it) */
const LIFT_END_LEAD = 0.12;
/** S1: how much the still header framing leans toward the phrase being marked (0 = a still frame) */
const S1_FOLLOW = 0;
/** S0: the peel starts PEEL_LAG after "made-up" and takes PEEL_DUR (the camera holds still); then it flies off over FLY_DUR while the camera swings to the report */
const PEEL_LAG = 0.04;
const PEEL_DUR = 0.55;
const FLY_DUR = 0.4;
/** the peeled sticker slides off low and sideways (sticker-image units, its image is 1 tall; the camera is ~3.3 above):
 *  `side` along the paper (x, z), a low `rise` off it, and how far it tips (`tilt`, rad) and spins (`spin`) as it goes.
 *  (It used to fly UP 3 units, into the lens: a huge smear over the report in 9:16, review-c) */
const FLY = { side: new THREE.Vector3(-2.8, 0, -2.0), rise: 0.45, tilt: 0.35, spin: 0.5 };
/** S1: each highlighter stroke takes this long from its word */
const HL_DUR = 0.42;
/** S2: the hack line lights on "cheat" (lead), the rows flip over FLIP_DUR, the banner lands, the stamp on "tests" */
const HACK_LEAD = 0.02;
const FLIP_DUR = 0.45;
const STAMP_LEAD = 0.0;
/** S0, 16:9: where "Sound made-up?" sits across the frame */
const SOUND_X = 0.74;
/** the CHEATED stamp's place and size. 16:9: in the gap between the check rows' words and their PASSED column; 9:16: under the
 *  ALL TESTS PASSED banner. (It landed in the middle of the rows and hid "adds up a bill" and "sorts names") */
const STAMP_ON_BOARD = { l: { x: 0.648, y: 0.595, size: 84 }, p: { x: 0.5, y: 0.82, size: 130 } };
/** S3: the editor types from "Then" to TYPE_END s before S4 */
const TYPE_END = 0.15;
/** S4: the gadget builds over BUILD_DUR from the shot's start; the snip lands SNIP_AFTER s after "sabotaging"; the light dies on "catch" */
const BUILD_DUR = 0.55;
const SNIP_AFTER = 0.32;
const DARK_DUR = 0.18;
/** the documentary grade (the candy drains away) and the frozen v3 grade it starts from */
const DOC_GRADE = { exposure: 1.06, bloom: 0.12, bloomRadius: 0.6, halation: 0.05, vignette: 0.22, grain: 0.065, contrast: 1.02, saturation: 0.78, aberration: 0.25 };
const V3_GRADE = { exposure: 1.02, bloom: 0.3, bloomRadius: 0.75, halation: 0.14, vignette: 0.38, grain: 0.05, contrast: 1.08, saturation: 1.1, aberration: 0.4 };
/** where the sticker lies on the report (paper u, v from its top-left) */
const STICKER_AT = { u: 0.5, v: 0.26 };

// cameras (world units: 1 = 10 cm; the desk top is y = 0)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 9:16: S1 looks this far right of the header's middle (so ANTHROPIC fits) */
const S1_LOOK_P = V(0.04, 0, 0.3);
const CAM = {
  /** S1: over the report, raised 45° from the near side */
  s1Off: V(0.2, 2.1, 2.0),
  s1OffP: V(0.3, 5.4, 3.6),
  s1Fov: 30,
  /** S2 / S4: the monitor */
  s2: { p0: V(1.0, 5.2, 6.6), p1: V(0.7, 5.1, 5.9), t: V(0, 4.95, -2.27), fov: 32 },
  s4: { p0: V(1.3, 5.0, 6.2), p1: V(0.95, 4.9, 5.5), t: V(0.3, 4.85, -2.27), fov: 31 },
  /** 9:16: the pivoted monitor, framed whole under the high lyric */
  s2P: { p0: V(1.1, 5.0, 8.4), p1: V(0.8, 4.95, 7.6), t: V(0, 4.75, -2.27), fov: 42 },
  s4P: { p0: V(1.3, 4.9, 8.2), p1: V(1.0, 4.85, 7.4), t: V(0.1, 4.7, -2.27), fov: 42 },
  /** S3: the wide from behind the empty chair at a sitter's eye height: its dark backrest soft in the foreground,
   *  the keyboard nobody touches over it, the monitor typing by itself, the lyric on the wall above it (it framed the
   *  monitor alone, and in 9:16 the lyric sat on the code's first line); one slow push in, the focus on the screen */
  s3P: { p0: V(2.7, 3.45, 17.6), p1: V(2.4, 3.4, 16.4), t: V(-0.2, 3.35, -2.3), fov: 40 },
  s3: { p0: V(4.7, 3.45, 16.6), p1: V(4.25, 3.35, 15.4), t: V(-0.6, 2.6, -1.5), fov: 34 },
  /** S3's aperture (the chair and the near desk go soft; the screen stays sharp) */
  s3Ap: 0.075,
};

// ---------------------------------------------------------------- state
type Shot = 'S0' | 'S1' | 'S2' | 'S3' | 'S4';
interface World {
  set: DeskSet;
  sticker: Sticker;
  stickerGroup: THREE.Group;
  still: THREE.WebGLRenderTarget | null;
  stillTried: boolean;
  detector: Detector3D;
}
let W: World;
let T: AsideTimes;


function shotAt(t: number): Shot {
  const L = T.lines;
  if (t < L[1] - CUT_LEAD) return 'S0';
  if (t < L[2] - CUT_LEAD) return 'S1';
  if (t < L[3] - CUT_LEAD) return 'S2';
  if (t < L[4] - CUT_LEAD) return 'S3';
  return 'S4';
}
const shotStart = (s: Shot) => ({ S0: T.t0, S1: T.lines[1] - CUT_LEAD, S2: T.lines[2] - CUT_LEAD, S3: T.lines[3] - CUT_LEAD, S4: T.lines[4] - CUT_LEAD })[s];

/** the paper's highlighter strokes at t */
function ink(t: number) {
  return {
    year: easeInOutCubic(seg(t, T.twenty, T.twenty + HL_DUR)),
    what: easeInOutCubic(seg(t, T.ai, T.ai + HL_DUR + 0.2)),
    lab: easeInOutCubic(seg(t, T.anthropic, T.anthropic + HL_DUR)),
    labNote: easeInOutCubic(seg(t, T.top - 0.05, T.top - 0.05 + HL_DUR + 0.2)),
  };
}

/** the sticker's centre and the camera distance at which its image exactly fills the frame */
function stickerFrame(cin: SectionCtx['cin']) {
  const c = W.set.paperPoint(STICKER_AT.u, STICKER_AT.v);
  c.y += 0.03;
  const fov = 34;
  const d = STICKER.imageH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  void cin;
  return { c, d, fov };
}

function phraseTarget(key: 'year' | 'lab' | 'labNote' | 'what') {
  const r = W.set.rects[key] ?? [100, 200, 300, 100];
  return W.set.paperPoint((r[0] + r[2] / 2) / PAPER_PX.w, (r[1] + r[3] / 2) / PAPER_PX.h);
}

function camAt(ctx: SectionCtx, s: Shot, t: number, ft: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  if (s === 'S0' || s === 'S1') {
    const f = stickerFrame(cin);
    // S1's view: over the header, following the highlighter from phrase to phrase
    const tYear = phraseTarget('year');
    const tWhat = phraseTarget('what');
    const tLab = phraseTarget('lab');
    const tNote = phraseTarget('labNote');
    const k1 = minJerk(seg(t, T.an, T.ai + 0.2));
    const k2 = minJerk(seg(t, T.trainingEnd, T.anthropic + 0.15));
    const k3 = minJerk(seg(t, T.anthropicEnd, T.top + 0.1));
    const follow = tYear.clone().lerp(tWhat, k1).lerp(tLab, k2).lerp(tNote, k3 * 0.6);
    // the header as a whole, centred between the phrases
    const mid = tYear.clone().lerp(tLab, 0.5).lerp(tWhat, 0.35);
    const look = mid.clone().lerp(follow, S1_FOLLOW).add(P ? S1_LOOK_P : V(0, 0, 0));
    const off = (P ? CAM.s1OffP : CAM.s1Off).clone().multiplyScalar(1 - 0.12 * minJerk(seg(t, shotStart('S1'), T.lines[2])));
    const s1p = look.clone().add(off);
    // S0: straight down onto the sticker (its image fills the frame), then lift off and swing round to the report
    const lift = minJerk(seg(t, T.t0, shotStart('S1') - LIFT_END_LEAD));
    // S0 holds over the report once the sticker has gone; S1 is a cut on "In" to the angled view of the header
    const swing = s === 'S1' ? 1 : 0;
    const wide = P && s === 'S0' && ft >= T.madeUp + PEEL_LAG + PEEL_DUR;
    const top = f.c.clone().add(V(0, f.d * (wide ? S0_WIDE_P : 1 + ((P ? LIFT_K.p : LIFT_K.l) - 1) * lift), 0.0005));
    const pos = top.clone().lerp(s1p, swing);
    const tgt = f.c.clone().lerp(look, swing);
    const fov = lerp(f.fov, P ? CAM.s1Fov * 1.35 : CAM.s1Fov, swing);
    // the roll lines the frozen frame up with the sticker (which lies at the paper's yaw)
    const roll = DESK.paper.yaw * (1 - swing);
    const ap = lerp(0.0, 0.02, Math.max(lift * 0.5, swing));
    return { p: pos, t: tgt, fov, roll, ap };
  }
  if (s === 'S2' || s === 'S4') {
    const C = s === 'S2' ? (P ? CAM.s2P : CAM.s2) : P ? CAM.s4P : CAM.s4;
    const u = easeInOutCubic(seg(t, shotStart(s), s === 'S2' ? shotStart('S3') : T.t1));
    const p = C.p0.clone().lerp(C.p1, u);
    return { p, t: C.t.clone(), fov: C.fov, roll: 0, ap: 0.02 };
  }
  const C = P ? CAM.s3P : CAM.s3;
  const u = easeInOutCubic(seg(t, shotStart('S3'), shotStart('S4')));
  const p = C.p0.clone().lerp(C.p1, u);
  return { p, t: C.t.clone(), fov: C.fov, roll: 0, ap: CAM.s3Ap };
}

// ---------------------------------------------------------------- the section
const section: CinemaSection = {
  shutter: (_ctx, t) => (T && t > T.madeUp && t < T.madeUp + PEEL_LAG + PEEL_DUR + FLY_DUR ? 0.25 : 0.5),

  async setup(ctx) {
    layFilmLook(ctx.cin);
    T = asideTimes(ctx);

    const cin = ctx.cin;
    cin.renderer.shadowMap.enabled = true;
    const set = new DeskSet(cin);
    ctx.group.add(set.group);
    const sticker = new Sticker(cin.W / cin.H);
    const stickerGroup = new THREE.Group();
    stickerGroup.add(sticker.mesh);
    ctx.group.add(stickerGroup);
    const sp = cin.portrait ? SCREEN_PX_TALL : SCREEN_PX;
    const detector = new Detector3D(cin.renderer, cin.envMap ?? null, cin.portrait, sp);
    W = { set, sticker, stickerGroup, still: null, stillTried: false, detector };
  },

  prepare(ctx, t) {
    if (!W) return;
    const cin = ctx.cin;
    // the frozen frame: render v3's last frame once (per page), at the output size
    if (!W.stillTried && t < T.lines[1]) {
      W.stillTried = true;
      const rt = new THREE.WebGLRenderTarget(cin.pxW, cin.pxH, { type: THREE.HalfFloatType, samples: 4, colorSpace: THREE.LinearSRGBColorSpace });
      let ok = false;
      try {
        ok = renderV3Still(rt);
      } catch (e) {
        console.warn('aside: v3 still failed', e);
      }
      W.still = ok ? rt : null;
      W.sticker.mat.uniforms.uImg.value = ok ? rt.texture : fallbackStill(512, Math.round((512 * cin.H) / cin.W));
    }
    W.set.drawPaper(ink(t));
    const s = shotAt(t);
    if (s === 'S2') {
      W.set.drawScreen((c) =>
        drawTests(c, {
          hack: smooth(seg(t, T.cheat - HACK_LEAD, T.cheat - HACK_LEAD + 0.18)),
          flip: seg(t, T.cheat + 0.12, T.cheat + 0.12 + FLIP_DUR),
          banner: easeOutExpo(seg(t, T.cheat + 0.12 + FLIP_DUR, T.cheat + 0.12 + FLIP_DUR + 0.2)),
        }),
      );
    } else if (s === 'S3') {
      const n = Math.floor(EDITOR_CHARS * seg(t, T.then - 0.05, shotStart('S4') - TYPE_END));
      W.set.drawScreen((c) => drawEditor(c, n, t));
    } else if (s === 'S4') {
      const st = {
        t,
        build: seg(t, shotStart('S4'), shotStart('S4') + BUILD_DUR),
        cursor: easeInOutCubic(seg(t, T.sabotaging - 0.1, T.sabotaging + SNIP_AFTER - 0.04)),
        snip: easeOutExpo(seg(t, T.sabotaging + SNIP_AFTER, T.sabotaging + SNIP_AFTER + 0.22)),
        dark: seg(t, T.catch_, T.catch_ + DARK_DUR),
      };
      // the detector is a real object: its little studio render shows through the window's viewport
      const D = W.detector;
      D.pose(st);
      D.render();
      const sp = cin.portrait ? SCREEN_PX_TALL : SCREEN_PX;
      W.set.setView(D.rt.texture, D.uvRect(sp));
      W.set.drawScreen((c) => drawDetector(c, { ...st, view: cin.portrait ? DETECTOR_VIEW.p : DETECTOR_VIEW.l, lamp: D.anchors.lamp, cut: D.anchors.cut }));
    }
    if (s !== 'S4') W.set.setView(null);
  },

  update(ctx, sub) {
    const t = sub.t;
    const cin = ctx.cin;
    const s = shotAt(sub.frameT);
    cin.scene.background = new THREE.Color('#D9DADB');
    // the sticker: frozen, lifted off, peeled, flown
    const St = W.sticker;
    const f = stickerFrame(cin);
    const sg = W.stickerGroup;
    // a flick: it speeds up as it goes, so it leaves the frame at speed (an ease-out parked it half out in a corner)
    const fly = Math.pow(seg(t, T.madeUp + PEEL_LAG + PEEL_DUR - 0.06, T.madeUp + PEEL_LAG + PEEL_DUR + FLY_DUR), 2);
    sg.visible = (s === 'S0' || s === 'S1') && fly < 1;
    sg.position.copy(f.c).addScaledVector(FLY.side, fly).add(V(0, FLY.rise * Math.sin((Math.PI / 2) * fly), 0));
    sg.rotation.set(0, DESK.paper.yaw, 0);
    St.mesh.rotation.set(-Math.PI / 2 - fly * FLY.tilt, 0, fly * FLY.spin);
    St.mat.uniforms.uPeel.value = 0.86 * easeInOutCubic(seg(t, T.madeUp + PEEL_LAG, T.madeUp + PEEL_LAG + PEEL_DUR));
    St.mat.uniforms.uShade.value = smooth(seg(t, T.t0, T.madeUp + PEEL_LAG));
    // the light, in the sticker's own space (from the window, upper left)
    St.mat.uniforms.uLight.value.set(-0.5, 0.45, 0.75).normalize();
    // camera
    const c = camAt(ctx, s, t, sub.frameT);
    cin.shot(c.p, c.t, { fov: c.fov, aperture: c.ap, roll: c.roll });
    // grade: the frozen candy frame keeps v3's grade until the lift, then drains to daylight
    const G = cin.grade;
    const drain = s === 'S0' ? smooth(seg(t, T.sound, T.madeUp + PEEL_LAG + PEEL_DUR)) : 1;
    for (const k of Object.keys(DOC_GRADE) as (keyof typeof DOC_GRADE)[]) (G as unknown as Record<string, number>)[k] = lerp(V3_GRADE[k], DOC_GRADE[k], drain);
    G.gain = [lerp(1, 0.98, drain), 1, lerp(1, 1.03, drain)];
  },

  hud(ctx, t) {
    const cin = ctx.cin;
    const c = cin.hud;
    const P = cin.portrait;
    const s = shotAt(t);
    const k = P ? 1.2 : 1;
    slate(c, SHARED.slate, 0.85, s === 'S0' && t < T.sound ? 'rgba(255,240,248,0.8)' : 'rgba(20,20,20,0.7)');
    // the answer to "Sound made-up?"
    if (s === 'S0' || s === 'S1') {
      const a = smooth(seg(t, T.madeUp + PEEL_LAG + PEEL_DUR, T.madeUp + PEEL_LAG + PEEL_DUR + 0.25)) * (1 - smooth(seg(t, T.ai, T.ai + 0.3)));
      chip(c, cin.W, cin.H, cin.W - 64, cin.H - 64 - 120 * k, ASIDE.real.tag, [ASIDE.real.sub], a, { k, style: DOC, align: 'right' });
    }
    // the source, from "twenty twenty-five" to the end
    const sa = smooth(seg(t, T.twenty + 0.1, T.twenty + 0.4));
    pill(c, cin.W, cin.H, 64, cin.H - 64 - 34 * k, ASIDE.source, sa, { k });
    if (s === 'S2') {
      // CHEATED, slammed on "tests", on the board's bare part: every check row still reads under it
      const at = P ? STAMP_ON_BOARD.p : STAMP_ON_BOARD.l;
      drawStamp(c, cin.W * at.x, cin.H * at.y, ASIDE.cheated, t, T.tests + STAMP_LEAD, { ink: IC.red, size: at.size, rot: -0.14 });
    }
    if (s === 'S3') {
      const a = TAUGHT_IN ? smooth(seg(t, T.then, T.then + TAUGHT_IN.fade)) : smooth(seg(t, T.all - 0.05, T.all + 0.25));
      chip(c, cin.W, cin.H, 64, cin.H * (P ? 0.66 : 0.6), ASIDE.nobody.big, [ASIDE.nobody.sub], a, { k: P ? 1.0 : 1.2, style: DOC });
    }
    if (s === 'S4') {
      const a = smooth(seg(t, T.sabotaging + SNIP_AFTER + 0.2, T.sabotaging + SNIP_AFTER + 0.5));
      chip(c, cin.W, cin.H, P ? 64 : cin.W - 64, cin.H * (P ? 0.78 : 0.25), ASIDE.detector.stat, [ASIDE.detector.statLine, ASIDE.detector.statSub], a, { k: P ? 1.3 : 1.45, style: DOC, align: P ? 'left' : 'right' });
    }
  },

  lyrics(ctx): LyricLook {
    const P = ctx.cin.portrait;
    // documentary subtitles: plain, quiet, high in the frame, dark on the daylight set
    // (16:9's sticker: "Sound made-up?" sits on the pink wall right of the monitor, not on the chat's words)
    const inS0 = !!T && shotAt(ctx.clock.t) === 'S0';
    const x = inS0 && !P ? SOUND_X : 0.5;
    if (inS0 && ctx.clock.t < T.sound + 0.3) return { theme: 'night', font: 'sans', place: 'high', scale: P ? 0.95 : 0.9, x };
    return { theme: 'paper', font: 'sans', place: 'high', scale: P ? 0.95 : 0.9, width: P ? 0.86 : 0.7, x };
  },
};
export default section;

