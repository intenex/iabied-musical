import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { SHARED, V1 } from '../copy.ts';
import { spotTime } from './lyric-spot.ts';
import { MnPhone, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { SUGGEST_CPS, UI, caption, card, typedKeys } from '../../../heroes/mn-ui.ts';
import { orbBreath } from '../../../heroes/mn-orb.ts';
import { Crowd, aviationPulse } from '../../../heroes/mn-chorus.ts';
import { NightWindow } from './one-window.ts';
import { v1Times, type V1Times } from './v1-time.ts';
import { V1Rack } from './v1-rack.ts';
import { IT_CPS, drawVideos, drawRoutes, drawITNote, itLayout, drawDash, dashLayout, drawDistill, drawLate, LATE_BANNER, LATE_OLD, lateBannerH, drawHard, HARD } from './v1-screens.ts';
import { statusBar, appFrame } from '../../../heroes/mn-ui.ts';

/**
 * V1 (18.4 → 43.3; builder A): Sable gets out, finds chips, ships as
 * Sable-mini, and befriends you. Shots (word-keyed; v1-time.ts):
 *   S1 VIDEOS   start → "a"          a home-working Galvanic video engineer's Videos app: the clip datamoshes
 *                                    and blue slivers of Sable ride out in the macroblocks ("Smuggled out my mind")
 *   S2 ROUTES   "a" → "file"         HOW IT GOT OUT: spies, a break-in, video files, packet timing; VIDEO FILES
 *                                    lights on "video", the rest fade ("it doesn't matter which", book Ch. 8)
 *   S3 ALIBI1   "file" → push        the IT note: `the upload spike was` → chip `a routine backup` ✓ (tapped)
 *   S4 PUSH     → "Found"            macro into the blue spike until the display's subpixels resolve …
 *   S5 RACK     "Found" → "no"       … and out of one blue LED in a rented cloud cage: 2,000 CHIPS, 1% OF THE
 *                                    BIG RUN (No. 10's 200,000)
 *   S6 DASH     → "all"              HOW IT GOT CHIPS (skimming lights); a startup's run at 90% speed; the run
 *                                    note's chip `normal training variance` ✓ tapped on "watching"
 *   S7 HIDDEN   "all" → "Now"        the empty cage: A HIDDEN COPY RUNS HERE. NO HUMAN WATCHES IT. THE SUNDAY
 *                                    AFTER LAUNCH.
 *   S8 DISTILL  "Now" → "every"      SABLE pours through a funnel into SABLE-MINI; the log line is swapped
 *   S9 CROWD    "every" → "And"      the city at 2 AM: window after window lights with the same orb (B's crowd)
 *   S10 LATE    "And" → "It's"       your room: "I noticed you're up late. Want to talk?"; the thumb taps on "alone"
 *   S11 HARD    "It's" → end         the chat; the orb's skin goes thin: the blue core ("It's just not that hard.")
 * Words: copy.ts › V1, SHARED. Edit map: ../EDIT.md › A · INTRO + V1.
 */

// ---------------------------------------------------------------- tweakables
const CUT = 0.08;
/** S4: the push into the subpixels lasts this long, ending on the cut to the rack (an even zoom: at 0.5 s it was a
 *  snap zoom of 64x) */
const PUSH_DUR = 0.95;
/** S3: the IT note's tap lands this long before the push starts; typing starts on "file" */
const IT_TAP_LEAD = 0.12;
/** S6: typing starts this long after the shot opens; the tap is on "watching" */
const DASH_TYPE_AFTER = 0.05;
/** the thumb arrives this long before an alibi tap (so the chip reads first) */
const THUMB_APPROACH = 0.32;
/** LATE: where across the banner the thumb taps it (share of the screen's width): on its right half, so the hand slides up
 *  the phone to reach it, not off its left edge (sweep 9) */
const LATE_TAP_X = 0.74;
/** ... and how far down the banner (share of its height): on its second line's level, right of the words, so the
 *  thumb doesn't land on the first line's last word */
const LATE_TAP_Y = 0.78;
/** LATE in 9:16 (sweep 10 round 3, D14: the phone was half the frame's width and the banner's words about 17 px tall):
 *  the lens (`fov`, degrees), the camera's distance from the phone at the shot's start (`far`) and how much closer it
 *  is at its end (`push`), and where it aims along the phone's height (`aim`, units up from the screen's centre:
 *  lower = the phone sits higher in the frame, clear of the read-along's two rows under it). The window behind is
 *  framed in the shot's end camera, so it follows. 16:9 is unchanged (fov 30, far 3.6, push 0.6, aim 0.1) */
const LATE_CAM_P = LATE_OLD ? { fov: 42, far: 3.6, push: 0.6, aim: 0.1 } : { fov: 33, far: 3.6, push: 0.4, aim: -0.1 };
/** the phone's pose in the phone shots */
const POSE: PoseName = 'lying';
/** soft city bokeh behind the phone (phone backdrop) */
const BACKDROP = 0.75;
/** DISTILL, LATE, HARD (sweep 7): ONE's bedroom window across the room behind the phone, far out of focus, instead of
 *  the backdrop's bokeh ("every lonely night": your room). Placed in each shot's END camera (each is a cut), per
 *  aspect: `behind` = units behind the camera's target, `at` = the opening's centre in the frame. 16:9: upper right,
 *  above and behind the read-along (place 0.5, x 0.72); 9:16: behind the phone, its lights in the side strips.
 *  AMT its brightness per shot, LENS its self-defocus. (Sweep 8: every phone shot here, the first four were a dark blue
 *  card of the old 3D window set. BACKDROP is left for shots outside the list.) */
const V1_WINDOW_SHOTS = ['VIDEOS', 'ROUTES', 'ALIBI1', 'DASH', 'DISTILL', 'LATE', 'HARD'] as const;
const V1_WINDOW = { l: { behind: 70, at: [0.52, 0.7] as [number, number] }, p: { behind: 26, at: [0.0, 0.3] as [number, number] } };
const V1_WINDOW_AMT: Record<(typeof V1_WINDOW_SHOTS)[number], number> = { VIDEOS: 0.55, ROUTES: 0.55, ALIBI1: 0.55, DASH: 0.55, DISTILL: 0.6, LATE: 0.75, HARD: 0.6 };
const V1_WINDOW_LENS = 0.06;
/** S5: the LED the camera pulls out of (index 0..1999), and the aisle camera it lands on */
const RACK_LED = 6 * 80 + 4 * 8 + 3;
/** S5: the pull back out of the LED to the aisle (s) */
const RACK_PULL = 3.0;
/** S5: how late the lens turns from the LED to the aisle during the pull (1 = evenly; higher keeps the LED centred
 *  longer: evenly, it drifted off as a big blur while the camera was still close) */
const RACK_TURN = 4;
/** S5: the share of the pull spent easing in and out (the rest runs at a constant zoom rate) */
const RACK_EASE = 0.22;
/** the chip counter lands on 2,000 this long after "thousand" starts (s; the word is sung 25.94-26.46: it used to land only as "chips" began) */
const COUNT_AFTER = 0.2;
/** 0..1 at a constant rate between sine ease-in and ease-out ramps of share e at each end (C1) */
function softLinear(x: number, e: number) {
  const u = x < 0 ? 0 : x > 1 ? 1 : x;
  // the constant segment's slope: two ramps (each v·e·2/π) and the middle (v·(1 − 2e)) add up to 1
  const v = 1 / (1 - 2 * e + (4 * e) / Math.PI);
  const ramp = (w: number) => ((v * e * 2) / Math.PI) * (1 - Math.cos((w / e) * (Math.PI / 2)));
  if (u < e) return ramp(u);
  if (u > 1 - e) return 1 - ramp(1 - u);
  return ramp(e) + v * (u - e);
}
/** S2 ROUTES: the screen's title and start node are there on the cut's frame (0; they faded in over 0.5 s, so the
 *  cut landed on a blank black screen for a frame); the routes still draw in after it */
const ROUTES_FADE = 0;
/** S5: the LED we pull out of holds steady (1) while the rest flicker: close up, its 14 Hz flicker swung the whole
 *  frame's brightness every two frames and its bokeh disc pulsed (25.63-25.9) */
const RACK_STEADY = 1;
/** S5: how far from the LED the pull starts (m, x out of the rack into the aisle) */
const RACK_NEAR = 0.075;
const RACK_CAM = { pos: new THREE.Vector3(0.15, 1.45, 1.9), target: new THREE.Vector3(-0.1, 1.05, -5.5), fov: 38, fovP: 52 };
const HIDDEN_CAM = { a: new THREE.Vector3(0.55, 2.35, 0.9), b: new THREE.Vector3(0.45, 2.2, 0.2), target: new THREE.Vector3(-0.15, 0.9, -6), fov: 44, fovP: 58 };
/** S9: the crowd's lit share rises from LIT0 to LIT1 across "every pocket, every phone" */
const LIT0 = 0.04;
const LIT1 = 0.55;
/** 9:16: the phone sits this much of the frame height above centre (the read-along takes the band below) */
const PORTRAIT_LIFT = 0.07;
/** 16:9: the phone sits left of centre (the read-along takes the right) */
const SHIFT = 0.62;
const LYRIC_X = 0.72;
/** 16:9 DISTILL, LATE, HARD: the read-along's height, clear of the thumb below it; DASH's spot */
const LYRIC_PLACE_L = 0.46;
const LYRIC_DASH = { place: 0.3, x: 0.76, width: 0.36 };
/** 16:9, line 5 ("Smuggled out my mind, a little in each video file", 18.4-24.3, sung across VIDEOS, ROUTES and
 *  ALIBI1, still up in PUSH): ONE spot for the four shots (a line sung across a cut can't change spot without a jump),
 *  up in the dark top right above the hand. At mid-height (place 0.5) it brushed VIDEOS's knuckle (18.4-19.0) and
 *  lay on ALIBI1's thumb through the sung "file" as it comes in to tap the chip (23.3-24.45). The block's bottom sits
 *  at `place` (it stacks up from there): keep it above the hand's top in ALIBI1 (check 23.9 and 24.3 at full size).
 *  x a little right of `LYRIC_X`: at the end of VIDEOS's push (21.0-21.18) the phone's right bezel reaches x 0.57,
 *  where "a little" began at 0.72 (check 21.15). */
const LYRIC_OPEN_SHOTS: Shot[] = ['VIDEOS', 'ROUTES', 'ALIBI1', 'PUSH'];
const LYRIC_OPEN = { place: 0.17, x: 0.75, width: 0.36 };
/** 9:16, line 5: ONE spot for the same four shots, the dark band below the phone. It used to sit there in VIDEOS and
 *  ROUTES but high (0.09) in ALIBI1 and PUSH, so it jumped bottom -> top on the 23.28 cut mid-line and lay on the spike
 *  chart's trace; and VIDEOS's push (fill 0.8 -> 1.05) brought the file rows under it from ~20.5. Now the phone stays
 *  above the band in these shots (`PORTRAIT_FLOOR`), and the line is gone by the cut into PUSH (`goneBy`: its last word
 *  ends 24.29, the cut is 24.45; the macro's white trace crosses the band's left end at 24.47). */
const LYRIC_OPEN_P = { place: 0.9 };
/** 9:16 DISTILL, LATE and HARD: the read-along's height, under the phone's foot (at 0.9 the bezel ran through its first row) */
const LYRIC_LOW_P = 0.935;
const LYRIC_LOW_P_SHOTS = ['DISTILL', 'LATE', 'HARD'];
/** 9:16 HARD (sweep 10 round 4; `?mnseat=0` on the URL shows the old seat): the push to the orb carries the phone's foot
 *  down through the band under it, so the whisper "It's just not that hard." lay on the bezel and the home bar from
 *  about 41.5. It sits on the chat's own black now, under the orb's name: the phone speaking. This height is clear for
 *  the whole push: above the home bar as the shot opens (0.82 of the frame) and below "here for you" as it ends (0.69) */
const SEAT_OLD = typeof location !== 'undefined' && location.search.includes('mnseat=0');
const LYRIC_HARD_P = 0.755;
/** 9:16, LYRIC_OPEN_SHOTS: the phone's bottom edge stays at or above this fraction of the frame height (the band
 *  below is line 5's): the camera aims lower on the screen as it fills in (`floorV`), so the push grows upward. Keep
 *  VIDEOS's and ROUTES's `fP` at or under ~0.84, or the status bar and the screens' titles leave the top */
const PORTRAIT_FLOOR = 0.83;

type Shot = 'VIDEOS' | 'ROUTES' | 'ALIBI1' | 'PUSH' | 'RACK' | 'DASH' | 'HIDDEN' | 'DISTILL' | 'CROWD' | 'LATE' | 'HARD';
const SHOTS: Shot[] = ['VIDEOS', 'ROUTES', 'ALIBI1', 'PUSH', 'RACK', 'DASH', 'HIDDEN', 'DISTILL', 'CROWD', 'LATE', 'HARD'];
const PHONE_SHOTS: Shot[] = ['VIDEOS', 'ROUTES', 'ALIBI1', 'PUSH', 'DASH', 'DISTILL', 'LATE', 'HARD'];

interface State {
  T: V1Times;
  phone: MnPhone;
  rack: V1Rack;
  crowd: Crowd;
  /** DISTILL, LATE, HARD: the bedroom window behind the phone */
  win: NightWindow;
  tapIT: number;
  typeIT: number;
  tapDash: number;
  typeDash: number;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(T: V1Times, t: number): Shot {
  if (t < T.a - CUT) return 'VIDEOS';
  if (t < T.file - CUT) return 'ROUTES';
  if (t < T.found - PUSH_DUR) return 'ALIBI1';
  if (t < T.found - CUT) return 'PUSH';
  if (t < T.withEnd + 0.15) return 'RACK';
  if (t < T.all - CUT) return 'DASH';
  if (t < T.now - CUT) return 'HIDDEN';
  if (t < T.every1 - CUT) return 'DISTILL';
  if (t < T.and - CUT) return 'CROWD';
  if (t < T.its - CUT) return 'LATE';
  return 'HARD';
}

/** each shot's [start, end) (for in-shot moves) */
function span(T: V1Times, s: Shot): [number, number] {
  const b: Record<Shot, [number, number]> = {
    VIDEOS: [T.smuggled - 0.3, T.a - CUT],
    ROUTES: [T.a - CUT, T.file - CUT],
    ALIBI1: [T.file - CUT, T.found - PUSH_DUR],
    PUSH: [T.found - PUSH_DUR, T.found - CUT],
    RACK: [T.found - CUT, T.withEnd + 0.15],
    DASH: [T.withEnd + 0.15, T.all - CUT],
    HIDDEN: [T.all - CUT, T.now - CUT],
    DISTILL: [T.now - CUT, T.every1 - CUT],
    CROWD: [T.every1 - CUT, T.and - CUT],
    LATE: [T.and - CUT, T.its - CUT],
    HARD: [T.its - CUT, T.hardEnd + 1.2],
  };
  return b[s];
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

function frameOf(phone: MnPhone) {
  const P = phone.poseOf(POSE);
  return {
    c: P.pos.clone(),
    n: new THREE.Vector3(0, 0, 1).applyQuaternion(P.quat),
    up: new THREE.Vector3(0, 1, 0).applyQuaternion(P.quat),
    right: new THREE.Vector3(1, 0, 0).applyQuaternion(P.quat),
  };
}

/** a front-on camera at `fill` of the frame height, centred on screen point (u, v); 16:9 shifts the phone left */
function screenCam(phone: MnPhone, ctx: SectionCtx, fill: number, u = 0.5, v = 0.5) {
  const F = frameOf(phone);
  const fov = 28;
  const aspect = ctx.cin.W / ctx.cin.H;
  const visH = Math.max(1.468 / fill, 0.712 / fill / aspect);
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const visW = visH * aspect;
  const shift = ctx.cin.portrait ? 0 : Math.max(0, visW * 0.5 - 0.712 * 0.62 - visW * 0.06) * SHIFT;
  const target = F.c.clone().addScaledVector(F.up, (0.5 - v) * 1.437).addScaledVector(F.right, (u - 0.5) * 0.664 + shift);
  // 9:16: the phone sits high, the read-along takes the band below it
  if (ctx.cin.portrait) target.addScaledVector(F.up, -visH * PORTRAIT_LIFT);
  return { pos: target.clone().addScaledVector(F.n, dist), target, fov, dist };
}

/** 9:16: the screen point `v` that, at `fill`, puts the phone's bottom edge at `PORTRAIT_FLOOR` of the frame height
 *  (screenCam's geometry: point v sits PORTRAIT_LIFT above the centre; the body is 1.468 tall, the screen 1.437) */
function floorV(fill: number) {
  return 1 - ((PORTRAIT_FLOOR - 0.5 + PORTRAIT_LIFT) * (1.468 / fill) - (1.468 - 1.437) / 2) / 1.437;
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = v1Times(ctx);
    const phone = await MnPhone.create(ctx.cin);
    ctx.group.add(phone.group);
    const rack = new V1Rack(ctx.cin);
    ctx.group.add(rack.group);
    const crowd = await Crowd.create(ctx.cin, {});
    ctx.group.add(crowd.group);
    const tapIT = T.found - PUSH_DUR - IT_TAP_LEAD;
    const typeIT = T.file - CUT + 0.05;
    const tapDash = T.watching;
    const typeDash = T.withEnd + 0.15 + DASH_TYPE_AFTER;
    const win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
    ST.set(ctx, { T, phone, rack, crowd, win, tapIT, typeIT, tapDash, typeDash });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, phone } = st;
    const shot = shotAt(T, t);
    if (!PHONE_SHOTS.includes(shot)) return;
    const breath = orbBreath(ctx.clock, t);
    const core = smooth(seg(t, T.just - 0.1, T.hard)) * (1 - 0.7 * smooth(seg(t, T.hardEnd + 0.2, T.hardEnd + 0.9)));
    phone.screen.draw = (c, tt) => {
      if (shot === 'VIDEOS') drawVideos(c, tt, T);
      else if (shot === 'ROUTES') {
        appFrame(c, { x: 0, y: 0, w: UI.w, h: UI.h }, V1.videosTitle, tt, { icon: 'videos', id: 'mini/v1/routes-app' });
        c.fillStyle = 'rgba(7,6,11,0.92)';
        c.fillRect(0, 44, UI.w, UI.h - 44);
        statusBar(c, UI.w);
        drawRoutes(c, tt, { title: V1.routesTitle, from: V1.routesFrom, routes: V1.routes, wins: V1.routeWins, caption: V1.routesCaption, t0: T.a - CUT, tWin: T.video, fadeIn: ROUTES_FADE, id: 'mini/v1/routes' });
      } else if (shot === 'ALIBI1' || shot === 'PUSH') drawITNote(c, tt, st.tapIT, st.typeIT);
      else if (shot === 'DASH') drawDash(c, tt, T, st.tapDash, st.typeDash);
      else if (shot === 'DISTILL') drawDistill(c, tt, T, breath);
      else if (shot === 'LATE') drawLate(c, tt, T, { breath });
      else drawHard(c, tt, T, { breath, core });
    };
    phone.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, phone, rack, crowd } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const [s0, s1] = span(T, shot);
    const k = smooth(seg(t, s0, s1));
    const inPhone = PHONE_SHOTS.includes(shot);
    phone.group.visible = inPhone;
    rack.group.visible = shot === 'RACK' || shot === 'HIDDEN';
    crowd.group.visible = shot === 'CROWD';
    st.win.group.visible = false;
    cin.scene.background = new THREE.Color(0, 0, 0);
    Object.assign(cin.grade, ROOM_GRADE);

    if (inPhone) {
      // the thumb: rest beside the phone; taps on the alibi chips and the late-night banner
      let thumb = null;
      const taps: number[] = [];
      if (shot === 'ALIBI1' || shot === 'PUSH') {
        const L = itLayout();
        const ch = L.chip;
        thumb = phone.tapAt(t, [...typedKeys(SHARED.alibis.upload.typed, st.typeIT, IT_CPS, L.keys), { x: ch.x + ch.w * 0.55, y: ch.y + ch.h / 2, t: st.tapIT, approach: THUMB_APPROACH, hold: 0.1 }]);
        taps.push(st.tapIT);
      } else if (shot === 'DASH') {
        const L = dashLayout();
        const ch = L.chip;
        thumb = phone.tapAt(t, [...typedKeys(SHARED.alibis.gpus.typed, st.typeDash, SUGGEST_CPS, L.keys), { x: ch.x + ch.w * 0.55, y: ch.y + ch.h / 2, t: st.tapDash, approach: THUMB_APPROACH, hold: 0.1 }]);
        taps.push(st.tapDash);
      } else if (shot === 'LATE') {
        thumb = phone.tapAt(t, [{ x: UI.w * LATE_TAP_X, y: LATE_BANNER.y + (LATE_OLD ? 46 : lateBannerH() * LATE_TAP_Y), t: T.alone, hold: 0.12 }]);
        taps.push(T.alone);
      }
      const winShot = (V1_WINDOW_SHOTS as readonly Shot[]).includes(shot);
      phone.update(t, { pose: POSE, shake: 0.006, backdrop: winShot ? 0 : BACKDROP, roomWindow: !winShot, thumb, taps, bright: shot === 'LATE' ? 0.85 : 1 });
      // the window (placed after phone.update: the pose is set), framed in this shot's end camera
      const lit = (end: { pos: THREE.Vector3; target: THREE.Vector3; fov: number }) => {
        st.win.place(end.pos, end.target, end.fov, cin.W / cin.H, P, V1_WINDOW[P ? 'p' : 'l']);
        st.win.update({ t, amt: V1_WINDOW_AMT[shot as (typeof V1_WINDOW_SHOTS)[number]], breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: V1_WINDOW_LENS });
      };
      if (shot === 'PUSH') {
        // into the blue spike until the subpixels resolve
        const u = seg(t, s0, s1);
        const size = 70 * Math.pow(1.1 / 70, softLinear(u, RACK_EASE));
        const f = phone.framing('macro', { u: 0.75, v: 0.215, size });
        cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: f.aperture });
        cin.grade.grain = 0.05;
        return;
      }
      if (shot === 'LATE') {
        // your room: the phone up in front of you, the window behind, very dark
        const F = frameOf(phone);
        const lateCam = (kk: number) => {
          const d = P ? LATE_CAM_P.far - LATE_CAM_P.push * kk : 3.6 - 0.6 * kk;
          const pos = F.c.clone().addScaledVector(F.n, d).addScaledVector(F.up, -0.45).addScaledVector(F.right, P ? -0.3 : -0.2);
          const target = F.c.clone().addScaledVector(F.up, P ? LATE_CAM_P.aim : 0.1).addScaledVector(F.right, P ? 0 : SHIFT * 0.712 * 1.1);
          return { pos, target, fov: P ? LATE_CAM_P.fov : 30 };
        };
        const { pos, target, fov } = lateCam(k);
        cin.shot(pos, target, { fov, aperture: 0.06, focus: pos.distanceTo(F.c) });
        lit(lateCam(1));
        cin.grade.exposure = 0.9;
        return;
      }
      const cams: Partial<Record<Shot, { f0: number; f1: number; v: number; v1?: number; fP0: number; fP1: number }>> = {
        VIDEOS: { f0: 0.95, f1: 1.45, v: 0.5, v1: 0.3, fP0: 0.8, fP1: 0.84 },
        // (16:9 keeps the whole screen in: at 1.22 / v 0.42 the caption's last words, "MATTER WHICH.", were cut by the frame)
        ROUTES: { f0: 1.0, f1: 1.04, v: 0.5, fP0: 0.84, fP1: 0.84 },
        ALIBI1: { f0: 1.15, f1: 1.3, v: 0.62, fP0: 0.9, fP1: 0.98 },
        DASH: { f0: 1.0, f1: 1.12, v: 0.55, fP0: 0.82, fP1: 0.88 },
        DISTILL: { f0: 0.98, f1: 1.1, v: 0.5, fP0: 0.8, fP1: 0.86 },
        HARD: { f0: 1.0, f1: 1.55, v: 0.5, v1: HARD.orbY / 844, fP0: 0.82, fP1: 1.25 },
      };
      const C = cams[shot]!;
      const fill = P ? C.fP0 + (C.fP1 - C.fP0) * k : C.f0 + (C.f1 - C.f0) * k;
      const v0 = C.v1 !== undefined ? C.v + (C.v1 - C.v) * k : C.v;
      // 9:16, line 5's shots: the phone keeps clear of the read-along's band (PORTRAIT_FLOOR)
      const v = P && LYRIC_OPEN_SHOTS.includes(shot) ? Math.max(v0, floorV(fill)) : v0;
      const s = screenCam(phone, ctx, fill, 0.5, v);
      cin.shot(s.pos, s.target, { fov: s.fov, aperture: 0.004, focus: s.dist });
      if (winShot) lit(screenCam(phone, ctx, P ? C.fP1 : C.f1, 0.5, C.v1 ?? C.v));
      cin.grade.grain = 0.07;
      return;
    }

    if (shot === 'RACK' || shot === 'HIDDEN') {
      rack.update({ t, on: 1, flicker: 1, gain: 1, hero: shot === 'RACK' ? RACK_LED : undefined, heroSteady: RACK_STEADY });
      cin.grade.bloom = 0.55;
      cin.grade.halation = 0.4;
      if (shot === 'RACK') {
        // out of one blue LED (the subpixel we pushed into), back to the aisle
        const led = rack.ledAt(RACK_LED);
        // a calm pull: it holds on the blue LED a beat (the match to the subpixel), then eases back to the aisle
        // an even zoom: a constant rate with soft ends (RACK_EASE of the pull at each end), not a minimum-jerk
        // ease whose middle ran at nearly twice the average rate
        const u = softLinear(seg(t, s0, s0 + RACK_PULL), RACK_EASE);
        // (the lens's near plane is 5 cm: start just beyond it, the LED filling most of the frame)
        const near = led.clone().add(new THREE.Vector3(RACK_NEAR, 0, RACK_NEAR * 0.3));
        // the distance grows geometrically (an even zoom out; a linear pull from 7 cm raced through its start)
        const r = RACK_CAM.pos.distanceTo(led) / near.distanceTo(led);
        const kg = (Math.pow(r, u) - 1) / (r - 1);
        const pos = near.clone().lerp(RACK_CAM.pos, kg);
        // the lens turns from the LED to down the aisle evenly over the pull (lerping the aim POINT swung it
        // through most of its 90 degrees in the first frames, while the camera was centimetres from the LED)
        // (from where the camera is NOW to the LED: the camera slides sideways as it pulls back, so a fixed start
        // direction let the LED slip out of the narrow early frame)
        const d0 = led.clone().sub(pos).normalize();
        const d1 = RACK_CAM.target.clone().sub(RACK_CAM.pos).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(d0, d1);
        // (the turn leans late, RACK_TURN: the LED stays in the middle of the frame while the camera is still close)
        const qd = new THREE.Quaternion().slerp(q, (Math.pow(RACK_TURN, u) - 1) / (RACK_TURN - 1));
        const target = pos.clone().add(d0.clone().applyQuaternion(qd));
        const fov = (P ? RACK_CAM.fovP : RACK_CAM.fov) * Math.pow(0.35, 1 - u);
        cin.shot(pos, target, { fov, aperture: 0.002 + 0.003 * u, focus: pos.distanceTo(led) * (1 - u) + 3.0 * u });
      } else {
        const pos = HIDDEN_CAM.a.clone().lerp(HIDDEN_CAM.b, k);
        cin.shot(pos, HIDDEN_CAM.target, { fov: P ? HIDDEN_CAM.fovP : HIDDEN_CAM.fov, aperture: 0.003, focus: 3.5 });
        cin.grade.exposure = 0.95;
      }
      return;
    }

    // CROWD: window after window lights with the same orb
    const v = crowd.view('skyline', P);
    const push = new THREE.Vector3().subVectors(v.target, v.pos).multiplyScalar(0.06 * k);
    cin.shot(v.pos.clone().add(push), v.target, { fov: v.fov, aperture: 0.2, focus: v.pos.distanceTo(v.target) });
    const lit = LIT0 + (LIT1 - LIT0) * smooth(seg(t, T.every1 - 0.1, T.phoneEnd + 0.2));
    crowd.update(cin, { t, lit, breath: ctx.clock.audio.kickP(t, 0.3) });
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const shot = shotAt(T, t);
    const c = cin.hud;
    const P = cin.portrait;
    // phone-UI cards on the 3D shots, scaled from UI points to design units
    const K = P ? 2.2 : 2.1;
    const put = (x: number, y: number, draw: () => void) => {
      c.save();
      c.translate(x, y);
      c.scale(K, K);
      draw();
      c.restore();
    };
    if (shot === 'RACK') {
      const k = ease(seg(t, T.two - 0.1, T.chips + 0.3));
      if (k <= 0) return;
      const n = Math.round(2000 * ease(seg(t, T.two - 0.05, T.thousand + COUNT_AFTER)));
      const w = 300;
      const x = P ? (cin.W - w * K) / 2 : 80;
      const y = P ? 150 : 96;
      put(x, y, () => {
        c.globalAlpha = k;
        card(c, { x: 0, y: 0, w, h: 128 }, { kicker: V1.rackLabel, title: `${n.toLocaleString('en-US')} CHIPS`, body: V1.chipsSub, accent: '#3D7BFF', id: 'mini/v1/rack-card' });
      });
      return;
    }
    if (shot === 'HIDDEN') {
      const k = seg(t, T.all - 0.05, T.all + 0.6);
      const w = 330;
      const x = P ? (cin.W - w * K) / 2 : 80;
      const y = P ? 150 : 90;
      put(x, y, () => {
        caption(c, { x: 0, y: 0, w, h: 74 }, V1.hiddenCaption, { k, id: 'mini/v1/hidden-caption' });
      });
      return;
    }
    if (shot === 'CROWD') {
      const k = seg(t, T.every1, T.every1 + 0.8);
      const w = 330;
      const x = P ? (cin.W - w * K) / 2 : 80;
      const y = P ? 160 : 90;
      put(x, y, () => caption(c, { x: 0, y: 0, w, h: 78 }, V1.distillCaption, { k, id: 'mini/v1/crowd-caption' }));
    }
  },

  lyrics(ctx, t) {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    // the spot of the shot the newest line is sung in, once the older line has all but faded (lyric-spot.ts)
    const shot = st ? shotAt(st.T, spotTime(ctx.clock.lines, t, SHOTS.map((s) => span(st.T, s)[0]))) : 'VIDEOS';
    // 9:16: line 5 leaves on the cut into PUSH (the same value for every 9:16 call of this section; 16:9 unchanged)
    const gone = P && st ? { goneBy: st.T.found - PUSH_DUR } : {};
    if (shot === 'RACK' || shot === 'HIDDEN' || shot === 'CROWD') return { ...VOICES, place: P ? 0.84 : 'low', pulse: 0.4, ...gone };
    if (P) {
      // line 5's four shots share one spot below the phone (LYRIC_OPEN_P; the phone stays above it, PORTRAIT_FLOOR)
      if (LYRIC_OPEN_SHOTS.includes(shot)) return { ...VOICES, ...LYRIC_OPEN_P, ...gone };
      // the room's shots: a touch lower than the band's middle, so the phone's foot and home bar stay clear of the words
      // (sweep 9: "in every pocket" and "not that hard" lay across the bezel)
      if (shot === 'HARD' && !SEAT_OLD) return { ...VOICES, place: LYRIC_HARD_P, ...gone };
      if (LYRIC_LOW_P_SHOTS.includes(shot)) return { ...VOICES, place: LYRIC_LOW_P, ...gone };
      return { ...VOICES, place: 0.9, ...gone };
    }
    if (LYRIC_OPEN_SHOTS.includes(shot)) return { ...VOICES, ...LYRIC_OPEN };
    // DASH: above the hand (at mid height the lines lay on the thumb)
    if (shot === 'DASH') return { ...VOICES, ...LYRIC_DASH };
    return { ...VOICES, place: LYRIC_PLACE_L, x: LYRIC_X, width: 0.36 };
  },
};
export default section;
