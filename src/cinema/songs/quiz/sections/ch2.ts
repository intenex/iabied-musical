import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp, easeInOutCubic } from '../../../kit/anim.ts';
import { slamDip } from './cam-kick.ts';
import { springKick } from '../../../kit/motion.ts';
import { CHORUS, CHORUS_REPEAT } from '../look.ts';
import { chorusProgram, chorusState } from '../../../heroes/qz-chorus.ts';
import { gradeStudio, STUDIO } from '../../../heroes/qz-studio.ts';
import { armsAt, type PuppetPose } from '../../../heroes/qz-puppets.ts';
import { EStage } from './ch2-stage.ts';
import { ch2Times, type ChorusTimes } from './ch2-time.ts';

/**
 * CH2 · 75.1–85.9 · CHORUS 2: the hook again, with two plaques on THE FLOOR
 * (builder E). Storyboard: docs/storyboard-09.md › CH2. The ch1 choreography
 * through builder A's chorus kit (qz-chorus.ts: logo words, the singers' punch,
 * DING, the two conditions, the YES flare, the WOULD IT? flip), but the camera
 * works the apron: the two lit plaques (HUMANS · 2023, HUMANS · 2015) in the
 * foreground, three dark slots waiting. Every angle is new (ch1 was the
 * hostess to camera and the big crane from the house).
 *
 * Shots (keyed to the sung words in ch2-time.ts; each starts LEAD.x before its word):
 *   A  t0 → "(Do"        THE PIT: low in front of the rail, the two lit plaques big in the left foreground, the
 *                        three dark slots receding, the hostess singing at her mark beyond; the focus racks from
 *                        the plaques to her on "superintelligence"; a slow dolly along the rail
 *                                                   "Could a superintelligence do that?"
 *   B  → "Could"²        THE SCRIM, LONG LENS: from the house past plaque 2 and the dark slots, the three backing
 *                        singers punching the air behind the frosted glass
 *                                                   "(Do that!)"
 *   C  → "(Ding"         THE CRANE DOWN: from high over the house (the whole set, the audience below) down to
 *                        the rail, landing on the two lit plaques and the dark slots on "that?"
 *                                                   "Could a superintelligence do that?"
 *   D  → "If"            THE DING: the tote board's gold DING lamps and the bell
 *                                                   "(Ding ding!)"
 *   E  → "Could it?"     THE CONDITIONS: low past the lit plaques up at the tote board; PHYSICS ALLOWS IT ✓
 *                        on "physics", SMART ENOUGH ✓ on "smart"; a slow push
 *                                                   "If the laws of physics let it, and it's smart enough to try"
 *   F  → "Would"         THE SKEPTIC SQUIRMS, from low under his podium, the YES sign flaring white-hot above him
 *                                                   "Could it? (Yes!)"
 *   G1 → "(Don't"        THE PANEL FROM THE AUDIENCE: a long lens past the show's TV camera as WOULD IT? flips
 *                        over to NOT TONIGHT'S QUESTION
 *   G2 → end             THE WINK: the hostess, close, winks on "why"
 *                                                   "Would it? (Don't ask why!)"
 * Words: the chorus kit's (A's CHORUS_WORDS) and SHARED.plaques (the row). Edit map: ../EDIT.md (E block).
 */

// ---------------------------------------------------------------- tweakables
/** each shot starts this long before its word (s) */
const LEAD = { b: 0.06, c: 0.1, d: 0.08, e: 0.05, f: 0.08, g1: 0.06, g2: 0.1 };
/** A: the rack from the plaques to the hostess runs between these times after "superintelligence"¹ starts (s) */
const A_RACK: [number, number] = [0.25, 0.9];
/** E: the push-in toward the board over the shot (m) */
const E_PUSH = 0.9;
/** F: the skeptic flinches back on "(Yes!)": lean (rad), twist away (rad), head tilt (rad) */
const F_FLINCH = { lean: -0.07, twist: 0.3, tilt: -0.1 };
/** G2: the wink peaks this long after "why" starts and is held this long (s) */
const WINK = { lag: 0.02, hold: 0.32 };
/** G1: the aim sits this far off the panel (world m), leaving room below for the front row's heads */
const G1_AIM = { l: new THREE.Vector3(0, -0.25, 0), p: new THREE.Vector3(0.3, 0.6, 0) };
/** ch2 A (9:16): the hook's place (fraction of the frame height), under the logo on the dark curtain */
const A_LYRIC_P = 0.44;
/** 9:16 G2 (the wink, "(Don't ask why!)"): the aside sat on her gold bodice; it goes down and left onto the dark of the
 *  curtain's foot beside her (sweep 10 r3 critic item 12) */
const G2_LYRIC_P = { place: 0.9, x: 0.27 };
/** 16:9 G2: the aside was printed across her gold dress and glove ('low'); it sits on the curtain at her left, level
 *  with her shoulder, as in chorus 1 (sweep 10 r4 critic row 2). `&qzaside=0` on the studio URL shows the old place. */
const G2_LYRIC_L = { place: 0.6, x: 0.27, width: 0.3 };
/** 9:16 E (the conditions, "If the laws of physics let it, and it's smart enough to try"): across the frame in two rows
 *  the line ran into the marquee's bulb letters, TRY on the S of SUPERINTELLIGENCE (sweep 10 r8, critic row 4). It is
 *  set narrower and left of centre, three rows on the dark over the tote board, clear of the letters for the whole
 *  push. `&qztry=0` on the studio URL shows the old two rows. */
const E_LYRIC_P = { x: 0.365, width: 0.57 };
/** 16:9 B (the scrim, "(Do that!)"): the singers' echo sits a step under the hook, which puts it on their own cream
 *  shadow screen, small white italic on cream (sweep 10 r8, critic row 9). It is inked dark there, a little larger, as
 *  the skeptic's lines are on the same screen in 9:16: type printed on the screen the singers stand behind.
 *  `&qzecho=0` on the studio URL shows the old white. */
const B_ECHO_L = { theme: 'paper' as const, scale: 1.3 };
const ECHO_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzecho') !== '0';
/** 16:9 E (sweep 10 r8, critic row 6): the conditions line came up early, blurred, over the DING close while "(Ding
 *  ding!)" was sung (80.1-80.4): D and E had the read-along in one place. E's is set a little left of centre (more than
 *  the kit's tolerance for a moved line), so the line waits for the cut and arrives whole on it (`wholeByFirst`).
 *  `&qzlead=0` on the studio URL shows the old read-ahead. */
const E_LYRIC_L = { x: 0.465 };
const LEAD_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzlead') !== '0';
const TRY_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qztry') !== '0';
const ASIDE_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('qzaside') !== '0';
/** ch2 C: how far (m) the crane swings out sideways over the house on its way down */
const C_SWING = 0.5;
/** the shutter (fraction of a frame): shorter for the crane and the cuts */
const SHUTTER = 0.4;
/** cameras (stage-local; 16:9 / 9:16) */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Cam {
  p0: THREE.Vector3;
  p1?: THREE.Vector3;
  t0?: THREE.Vector3;
  t1?: THREE.Vector3;
  fov: number;
}
const CAM: Record<string, Cam> = {
  a: { p0: V(-3.75, 0.8, 5.25), p1: V(-2.95, 0.84, 5.1), t0: V(-1.85, 0.78, 2.85), t1: V(-0.55, 1.25, 0.6), fov: 42 },
  aP: { p0: V(-3.0, 0.8, 6.3), p1: V(-2.5, 0.84, 6.15), t0: V(-1.9, 0.95, 2.85), t1: V(-0.8, 1.5, 0.4), fov: 56 },
  b: { p0: V(-3.5, 0.55, 5.3), p1: V(-3.3, 0.58, 5.2), t0: V(5.3, 2.05, -2.75), t1: V(5.3, 2.15, -2.75), fov: 24 },
  bP: { p0: V(-2.9, 0.6, 5.6), p1: V(-2.7, 0.63, 5.5), t0: V(5.3, 1.45, -2.75), t1: V(5.3, 1.55, -2.75), fov: 40 },
  // (the crane starts lower and closer: from 9.4 m over the house it fell 9 m in 2 s, about 45 px/frame, polish pass)
  c: { p0: V(0.4, 5.2, 10.2), p1: V(-0.6, 0.85, 4.75), t0: V(0, 0.2, 1.0), t1: V(-1.6, 0.62, 2.85), fov: 40 },
  cP: { p0: V(0.3, 6.0, 11.6), p1: V(-0.7, 0.9, 5.4), t0: V(0, 0.6, 0.6), t1: V(-1.6, 0.7, 2.85), fov: 60 },
  d: { p0: V(-3.2, 2.9, 1.3), p1: V(-3.35, 2.95, 1.05), fov: 30 },
  dP: { p0: V(-3.0, 3.0, 2.2), p1: V(-3.15, 3.05, 1.95), fov: 48 },
  e: { p0: V(-1.0, 0.55, 5.7), t0: V(-4.6, 2.2, -1.6), fov: 36 },
  eP: { p0: V(-1.6, 0.6, 6.6), t0: V(-4.7, 2.4, -1.6), fov: 56 },
  f: { p0: V(2.95, 0.95, 3.0), p1: V(3.05, 1.0, 2.85), t0: V(4.1, 2.45, 0.2), fov: 50 },
  fP: { p0: V(2.9, 0.9, 3.6), p1: V(3.0, 0.95, 3.45), t0: V(4.0, 2.7, 0.2), fov: 64 },
  g1: { p0: V(-2.25, 0.35, 9.35), p1: V(-2.3, 0.39, 9.2), fov: 22 },
  g1P: { p0: V(-0.9, 0.55, 9.35), p1: V(-0.95, 0.59, 9.2), fov: 34 },
  g2: { p0: V(0.55, 1.62, 1.55), p1: V(0.42, 1.64, 1.25), fov: 30 },
  g2P: { p0: V(0.45, 1.64, 1.9), p1: V(0.35, 1.66, 1.6), fov: 44 },
};

/** D and G1 look square at the tote board: distance from the anchor (m) at the shot's start and end, lift (m), side (m) */
const BOARD_CAM = {
  d: { d0: 4.6, d1: 4.2, lift: 0.35, side: 0.25 },
  dP: { d0: 6.0, d1: 5.6, lift: 0.3, side: 0.15 },
};
/** a camera square-on to the tote board (A: the board faces +z turned by STUDIO.slots.board.yaw) */
function boardCam(anchor: THREE.Vector3, o: { d0: number; d1: number; lift: number; side: number }, u: number) {
  const yaw = STUDIO.slots.board.yaw;
  const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  return anchor.clone().addScaledVector(n, lerp(o.d0, o.d1, easeInOutCubic(u))).addScaledVector(side, o.side).add(new THREE.Vector3(0, o.lift, 0));
}

type Shot = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g1' | 'g2';

let S: EStage;
let T: ChorusTimes;

/** each shot's start (s); a shot runs to the next one's start */
function starts(): [Shot, number][] {
  return [
    ['a', -Infinity],
    ['b', T.doThat - LEAD.b],
    ['c', T.could2 - LEAD.c],
    ['d', T.ding - LEAD.d],
    ['e', T.if - LEAD.e],
    ['f', T.couldIt - LEAD.f],
    ['g1', T.wouldIt - LEAD.g1],
    ['g2', T.dont - LEAD.g2],
  ];
}
function shotAt(t: number): { s: Shot; a: number; b: number } {
  const L = starts();
  let i = 0;
  for (let k = 0; k < L.length; k++) if (t >= L[k][1]) i = k;
  const a = i === 0 ? T.t0 : L[i][1];
  const b = i + 1 < L.length ? L[i + 1][1] : T.t1;
  return { s: L[i][0], a, b };
}

/**
 * the camera's position for sub-frame time t (stage-local) and how to find its target once the puppets are posed;
 * the SHOT is chosen by the frame's time ft, so a cut never blends two shots inside one frame's shutter
 */
function plan(ctx: SectionCtx, t: number, ft: number) {
  const P = ctx.cin.portrait;
  const { s, a, b } = shotAt(ft);
  const u = seg(t, a, b);
  const c = CAM[P ? `${s}P` : s];
  const e = easeInOutCubic(u);
  const pos = c.p1 ? new THREE.Vector3().lerpVectors(c.p0, c.p1, s === 'b' || s === 'd' || s === 'g1' ? u : e) : c.p0.clone();
  if (s === 'c') pos.x += Math.sin(e * Math.PI) * C_SWING; // the crane swings out over the house on its way down
  if (s === 'e') pos.addScaledVector(c.t0!.clone().sub(c.p0).normalize(), E_PUSH * e);
  return { s, u, e, c, pos };
}

function shoot(ctx: SectionCtx, t: number, p: ReturnType<typeof plan>, kick: number) {
  const { s, u, e, c } = p;
  let tgt: THREE.Vector3;
  let focus: number | undefined;
  let aperture = 0.02;
  const pos = S.world(p.pos).add(slamDip(kick));
  if (s === 'a') {
    tgt = S.world(new THREE.Vector3().lerpVectors(c.t0!, c.t1!, smooth(seg(t, T.super1 - 0.2, T.do1 + 0.2))));
    const plaqueD = pos.distanceTo(S.row.anchor(0).lerp(S.row.anchor(1), 0.5));
    const hostD = pos.distanceTo(S.hostess.anchor('head'));
    focus = lerp(plaqueD, hostD, smooth(seg(t, T.super1 + A_RACK[0], T.super1 + A_RACK[1])));
    aperture = 0.03;
  } else if (s === 'b') {
    // long lens from the house past plaque 2 and the dark slots, the scrim singers punching beyond
    tgt = S.world(new THREE.Vector3().lerpVectors(c.t0!, c.t1!, u));
    focus = pos.distanceTo(tgt);
    aperture = 0.02;
  } else if (s === 'c') {
    tgt = S.world(new THREE.Vector3().lerpVectors(c.t0!, c.t1!, smooth(seg(u, 0.25, 1))));
    aperture = lerp(0.006, 0.02, e);
  } else if (s === 'd') {
    // the whole board, its DING lamps along the top
    tgt = S.studio.anchor('ding').add(new THREE.Vector3(0, -0.3, 0));
    pos.copy(boardCam(tgt, ctx.cin.portrait ? BOARD_CAM.dP : BOARD_CAM.d, u)).add(slamDip(kick));
  } else if (s === 'e') {
    tgt = S.world(c.t0!);
    focus = pos.distanceTo(S.studio.anchor('row1'));
    aperture = 0.012;
  } else if (s === 'f') {
    // low under the podium: the skeptic squirms below the YES sign flaring white-hot above him
    tgt = S.world(c.t0!);
    focus = pos.distanceTo(S.skeptic.anchor('head'));
    aperture = 0.015;
  } else if (s === 'g1') {
    // from the audience, a long lens past the show's own TV camera (soft, frame left) onto the WOULD IT? panel flipping
    const panel = S.studio.anchor('would');
    tgt = panel.clone().add(ctx.cin.portrait ? G1_AIM.p : G1_AIM.l);
    focus = pos.distanceTo(panel);
    aperture = 0.022;
  } else {
    tgt = S.hostess.anchor('head');
    aperture = 0.025;
  }
  ctx.cin.shot(pos, tgt, { fov: c.fov, aperture, focus });
}

const section: CinemaSection = {
  async setup(ctx) {
    S = await EStage.create(ctx, { lines: 'ch2' });
    ctx.group.add(S.group);
    T = ch2Times(ctx);
    chorusProgram(S.studio.board, T);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const cin = ctx.cin;
    const c = chorusState(T, t);
    const p = plan(ctx, t, sub.frameT);
    const camW = S.world(p.pos);
    // the hostess sings the hook (mic up), opens a hand to the board on "Could it?", winks on "why"
    const hostessArms = (u: number) => armsAt(u, [
      [T.t0 - 1, 'mic'],
      [T.couldIt, 'present'],
      [T.dont, 'mic'],
    ]);
    const wink = smooth(seg(t, T.why - 0.12 + WINK.lag, T.why + WINK.lag)) * (1 - smooth(seg(t, T.why + WINK.lag + WINK.hold, T.why + WINK.lag + WINK.hold + 0.15)));
    // the skeptic: arms crossed; on "(Yes!)" he flinches back from the sign, twists away and squints
    const flinch = Math.max(0, Math.min(1.2, springKick(t, T.yes, 4, 0.45)));
    const skeptic: PuppetPose = {
      arms: 'crossArms',
      lean: F_FLINCH.lean * flinch,
      twist: F_FLINCH.twist * flinch,
      tilt: F_FLINCH.tilt * flinch,
      brow: 0.6 * flinch,
      eyesOpen: 1 - 0.3 * flinch,
      mouth: flinch > 0.3 ? 'grim' : undefined,
      look: camW,
    };
    const r = S.pose(t, sub.frameT, {
      hostess: { arms: hostessArms, look: camW, lookAmt: 0.6, wink, smile: 0.4 + 0.5 * wink },
      skeptic,
    });
    // (round 3: only a plaque's slam dips the camera; the chorus cues kick nothing: cam-kick.ts)
    shoot(ctx, t, p, r.kick);
    S.light(t, { ...c, chase: 0.9, tower: 0.5 });
    gradeStudio(cin);
    cin.grade.flash = 0.08 * c.cue.yes;
  },
  shutter: () => SHUTTER,
  // the pit's rack leaves the engraved plaques far out of focus: more samples so the bokeh is smooth, not stepped
  samples: (ctx, t) => (shotAt(t).s === 'a' ? 14 : 8),
  lyrics(ctx, t): LyricLook {
    // (the hook's repeat cross-fades in place in 16:9; see CHORUS_REPEAT in look.ts for why not in 9:16)
    const C = ctx.cin.portrait ? CHORUS : CHORUS_REPEAT;
    const { s, a, b } = shotAt(t);
    // the words sit high when the hero is low (the pit, the crane's landing), low over the boards and the wink;
    // in 9:16 the crane's high start has the logo up top, so the words ride low over the audience until it lands
    const craneHigh = s === 'c' && ctx.cin.portrait && seg(t, a, b) < 0.75;
    // (9:16 pit: 'high' laid the hook on the logo's own bulb letters; it sits on the dark curtain under the logo, review round 2)
    const place: LyricLook['place'] = s === 'a' && ctx.cin.portrait ? A_LYRIC_P : s === 'g1' || s === 'g2' || craneHigh ? 'low' : 'high';
    if (s === 'b' && !ctx.cin.portrait && ECHO_ON) return { ...C, voices: { ...CHORUS.voices, backing: B_ECHO_L }, place, pulse: ctx.clock.audio.kickP(t) };
    if (s === 'e' && !ctx.cin.portrait && LEAD_ON) return { ...C, place, ...E_LYRIC_L, wholeByFirst: true, pulse: ctx.clock.audio.kickP(t) };
    if (s === 'e' && ctx.cin.portrait && TRY_ON) return { ...C, place, ...E_LYRIC_P, wholeByFirst: true, pulse: ctx.clock.audio.kickP(t) };
    if (s === 'g2' && ctx.cin.portrait) return { ...C, ...G2_LYRIC_P, pulse: ctx.clock.audio.kickP(t) };
    if (s === 'g2' && ASIDE_ON) return { ...C, ...G2_LYRIC_L, pulse: ctx.clock.audio.kickP(t) };
    return { ...C, place, pulse: ctx.clock.audio.kickP(t) };
  },
};
export default section;
