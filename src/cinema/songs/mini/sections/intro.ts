import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { VOICES } from '../look.ts';
import { HAND_OLD, spotTime } from './lyric-spot.ts';
import { MnPhone, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { orbBreath } from '../../../heroes/mn-orb.ts';
import { aviationPulse } from '../../../heroes/mn-chorus.ts';
import { NightWindow } from './one-window.ts';
import { minJerk } from '../../../kit/motion.ts';
import { introTimes, type IntroTimes } from './intro-time.ts';
import { drawLock, drawMontage, drawHi, HI } from './intro-screens.ts';

/**
 * INTRO (0 → 18.4; builder A). Your phone, your bed, 2:14 AM.
 *   I1 FACEDOWN  0 → "The"          black; the phone lights up face-down on the sheets (light leaks round its
 *                                   edges onto the cotton) and buzzes twice; the cut on "The" picks it up (it no
 *                                   longer floats up and flips itself over: no hand was holding it)
 *   I2 LOCK      "The" → "One"      the lock screen in your hand, the window's city behind: THE LOG's banner
 *                                   THE STORY CONTINUES. lands on "The"
 *   I3 FRAMING   "One" → "Galvanic's"  closer: ONE WAY IT COULD GO. (DETAILS INVENTED; ONLY THE ENDING IS A
 *                                   PREDICTION.) lands on "One"
 *   I4 MONTAGE   "Galvanic's" → "Hi."  into the screen: Galvanic's news; nine businesses running Sable; on
 *                                   "work … companies" its copies wake one by one, seeds running the channels
 *                                   carved overnight (book Ch. 8's first paragraph); the plain caption
 *   I5 HI        "Hi." → "I'm"      the orb blooms in the middle of the screen; the bubble "Hi."
 *   I6 HERE      "I'm" → end        "I'm here for you." types out; the camera eases back to the hand, the
 *                                   screen's glow on the fingers, the dark room breathing
 * I2–I6 share one room: the bedroom window across it (one-window.ts, as ch1's ONE has it), fixed in the world where
 * INTRO_WINDOW frames it in I2's end camera, far out of focus behind the phone; every later shot sees the same window
 * from its own camera (it was sparse bokeh dots on black).
 * Lines: THE LOG (spoken) ×3, Sable (whisper) ×2. Words: copy.ts › INTRO, SHARED. Times: intro-time.ts.
 * Edit map: ../EDIT.md › A · INTRO + V1.
 */

// ---------------------------------------------------------------- tweakables
/** a cut lands this long before its word */
const CUT = 0.08;
/** I1: the screen wakes (the notification chime) and the phone buzzes on the sheets (s) */
const WAKE_T = 0.5;
const BUZZ = [0.52, 0.74];
/** I1: how much of the sheet's relief shows (heroes/mn-phone.ts SHEET; F1 has 1): none here, the sheet stays smooth
 *  as released: the leak's light lies at the sheet's own level and rakes every fold hard (even at 0.25 they read as a
 *  melted, liquid surface in this close) */
const I1_SHEET = 0;
/** I1 camera: low across the sheets */
const I1_CAM = { pos: new THREE.Vector3(1.15, 0.42, 1.7), pos2: new THREE.Vector3(0.95, 0.5, 1.35), target: new THREE.Vector3(0, 0.1, 0), fov: 30, fovP: 46, aperture: 0.03 };
/** I1's ROOM (sweep 10 round 6; `?mnopen=0` on the URL shows the old shot: the phone's back on pure black, both ends
 *  cut by the frame in 9:16). The film's first image now says bed, night and city before any word:
 *   - `leak`: once the screen wakes, its light pools on the sheet round the face-down body (a lilac point inside it, as
 *     the outro's O5 has; the hero's own leak is a faint smudge at this exposure). `power` at full wake;
 *   - `night`: the sheet before the wake: a dim cool light from the window's side (a point high beyond the phone), so
 *     the first half second has a bed in it and the body has a rim;
 *   - `window`: the bedroom window across the room (one-window.ts), framed in this shot's END camera per aspect (`at`:
 *     the opening's centre, -1..1 of the half-frame), far out of focus (`lens`), dimmed (`amt`): the city's lights
 *     over the bed;
 *   - `camL`, `camP`: the camera per aspect. 9:16 stands back so the whole phone is in the frame */
const I1_OLD = typeof location !== 'undefined' && location.search.includes('mnopen=0');
const I1_ROOM = {
  leak: { color: '#B79BFF', power: 6, dist: 7, y: 0.05 },
  night: { color: '#7FA6C8', power: 60, dist: 60, pos: new THREE.Vector3(-3, 4.5, -9) },
  window: { l: { behind: 38, at: [-0.42, 0.78] as [number, number] }, p: { behind: 38, at: [-0.22, 0.8] as [number, number] }, lens: 0.06, amt: 0.8 },
  camL: { pos: new THREE.Vector3(1.2, 0.42, 1.78), pos2: new THREE.Vector3(1.03, 0.5, 1.5), target: new THREE.Vector3(0, 0.2, 0), fov: 32 },
  camP: { pos: new THREE.Vector3(1.7, 0.62, 2.5), pos2: new THREE.Vector3(1.5, 0.68, 2.2), target: new THREE.Vector3(0, 0.1, 0), fov: 46 },
};
/** I2/I3/I6 cameras, in the phone's frame: n = out of the screen, up, right (world units: 10 cm) */
const I2_CAM = { d: 3.9, d2: 3.3, up: -0.42, right: -0.62, fov: 30, fovP: 36, aperture: 0.05 };
const I3_CAM = { d: 2.6, d2: 2.15, up: -0.12, right: -0.25, fov: 30, fovP: 36, aperture: 0.03 };
/** 9:16 SEATS (sweep 10 round 4; `?mnseat=0` on the URL shows the old ones). THE LOG's three opening strips: the first
 *  two were drawn 'quiet' (0.72 of the size), the smallest type in the film for its first words, and the second and
 *  third touched the phone's bottom bezel (6.9, 12-14). Now all three are full size in 9:16, I3's strip sits lower
 *  (`framing`), and I4's push ends a little wider (`fillTo`: the phone's foot stops at 0.845 of the frame, it reached
 *  0.86) with its three rows a little lower (`montage`) */
const SEAT_OLD = typeof location !== 'undefined' && location.search.includes('mnseat=0');
/** THE CUT TO "Hi." (sweep 10 round 4; `?mnline=0` on the URL shows the old one): THE LOG's strip is gone by the cut (it
 *  hung seven frames into the "Hi." shot, then dropped), and "Hi." comes up in its own shot's spot (it ghosted in under
 *  the strip and jumped to its place at 14.34) */
const LINE_OLD = typeof location !== 'undefined' && location.search.includes('mnline=0');
const SEAT_P = SEAT_OLD ? { quiet: true, framing: 0.9, montage: 0.9, fillTo: 0.86 } : { quiet: false, framing: HAND_OLD ? 0.945 : 0.949, montage: 0.918, fillTo: 0.83 };
/** 9:16 (sweep 10 round 8, lyric-spot.ts): THE LOG's third strip waits for the cut to I4 (it came up over I3's phone, across
 *  its lower screen and bezel, 8.70-8.97). The spot switches on that cut, and the two seats differ by just over the kit's
 *  0.03 (`framing` 0.949, 8 px lower than it was, against `montage` 0.918), so the kit holds the strip to the cut;
 *  `wholeByFirst` has it whole by "Galvanic's". 16:9 is as it was (its strip comes up beside the phone, on the room) */
const STRIP_ON_CUT_P = !HAND_OLD && !SEAT_OLD;
const I4_FILL = { from: 0.92, to: 1.04, fromP: 0.8, toP: SEAT_P.fillTo };
const I5_FILL = { from: 0.92, to: 1.02, fromP: 0.8, toP: 0.86 };
/** I6: the ease back ends this long before "you." ends, so the camera rests before the cut to v1 (s) */
const HERE_SETTLE = 0.05;
const I6_CAM = { d0: 2.0, d1: 4.6, up: -0.55, right: -1.15, fov: 32, fovP: 44, aperture: 0.06 };
/** 9:16: the phone sits this much of the frame height above centre (the read-along takes the band below) */
const PORTRAIT_LIFT = 0.07;
/** 9:16: the POV cameras (I2, I3) stand this much further back so the whole phone fits; I3 stands closer, on the
 *  banners, so the cuts I2 → I3 → I4 read as a cut-in and a cut-out (I3 and I4 were the same framing: a jump) */
const PORTRAIT_DIST = { I2: 1.32, I3: 1.0 };
/** 16:9: the phone sits left of centre by this much of its width (the read-along takes the right) */
const SHIFT_L = 0.62;
/** read-along placement: beside the phone in 16:9, low in 9:16 */
const LYRIC_X = 0.72;
const LYRIC_PLACE = 0.44;
/** "I'm here for you." has gone this long after its last word (s) */
const LINE_GONE_AFTER = 0.06;
const LYRIC_PLACE_P = 0.9;
/** 16:9, I6 HERE: the read-along sits LEFT of the phone, in the dark room, level with the bubble that types the same
 *  words. On the right (place 0.72, x 0.76) it lay across the back of the hand for the line's first 0.7 s while the
 *  camera eases back (16.7-17.4), its unsung grey on the skin once the hand took the screen's bounce (GRIP.face);
 *  at place 0.5 it lay across the lit thumb, then on the window's bottom edge. The phone's left edge stays right of
 *  x 0.31 through the whole ease-back, so the line (about 0.13 of the frame wide, quiet) never meets it */
const LYRIC_HERE = { place: 0.72, x: 0.125, width: 0.22 };
/** 9:16, I5 HI and I6 HERE: the quiet line sits this low, under the phone (at 0.9 "Hi." and "I'm here for you." lay
 *  on the phone's lower bezel and home bar while the screen fills the frame, 15.0-17.0) */
const LYRIC_PLACE_P_CLOSE = 0.955;
/** the bedroom window across the room (one-window.ts), placed once for I2–I6: framed in I2's END camera per aspect
 *  (`behind` = units behind that camera's target; `at` = the opening's centre in that frame, -1..1 of the half-frame);
 *  its lens (the self-defocus aperture, world units) and its brightness */
const INTRO_WINDOW = { l: { behind: 38, at: [0.45, 0.3] as [number, number] }, p: { behind: 38, at: [0.12, 0.5] as [number, number] } };
const INTRO_WINDOW_LENS = 0.06;
const INTRO_WINDOW_AMT = 1;
/** the phone's pose in I2–I6 */
const POSE: PoseName = 'lying';

type Shot = 'FACEDOWN' | 'LOCK' | 'FRAMING' | 'MONTAGE' | 'HI' | 'HERE';

interface State {
  T: IntroTimes;
  phone: MnPhone;
  win: NightWindow;
  /** I1's own lights (I1_ROOM): the screen's leak on the sheet, the night's light from the window's side */
  leak: THREE.PointLight;
  night: THREE.PointLight;
}
const ST = new WeakMap<SectionCtx, State>();

function shotAt(T: IntroTimes, t: number): Shot {
  if (t < T.the - CUT) return 'FACEDOWN';
  if (t < T.one - CUT) return 'LOCK';
  if (t < T.galvanic - CUT) return 'FRAMING';
  if (t < T.hi - 0.45) return 'MONTAGE';
  if (t < T.im - CUT) return 'HI';
  return 'HERE';
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};

/** the phone's frame for a base pose: centre, out-of-screen n, up, right */
function frameOf(phone: MnPhone, pose: PoseName) {
  const P = phone.poseOf(pose);
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(P.quat);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(P.quat);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(P.quat);
  return { c: P.pos.clone(), n, up, right };
}

/** a front-on camera on the screen at `fill` (how much of the frame height the phone takes) */
function screenCam(phone: MnPhone, ctx: SectionCtx, fill: number, v = 0.5) {
  const F = frameOf(phone, POSE);
  const fov = 28;
  const aspect = ctx.cin.W / ctx.cin.H;
  const visH = Math.max(1.468 / fill, 0.712 / fill / aspect);
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  // 16:9: shift the phone left of centre (the read-along sits right of it)
  const visW = visH * aspect;
  const shift = ctx.cin.portrait ? 0 : Math.max(0, visW * 0.5 - 0.712 * 0.62 - visW * 0.06) * 0.62;
  const target = F.c.clone().addScaledVector(F.up, (0.5 - v) * 1.437).addScaledVector(F.right, shift);
  // 9:16: the phone sits high, the read-along takes the band below it
  if (ctx.cin.portrait) target.addScaledVector(F.up, -visH * PORTRAIT_LIFT);
  return { pos: target.clone().addScaledVector(F.n, dist), target, fov, dist };
}

/** I2 (LOCK) and I3 (FRAMING): a slow push in on the lock screen (k 0..1 through the shot) */
function lockCam(F: ReturnType<typeof frameOf>, P: boolean, shot: 'LOCK' | 'FRAMING', k: number) {
  const C = shot === 'LOCK' ? I2_CAM : I3_CAM;
  const d = (C.d + (C.d2 - C.d) * k) * (P ? PORTRAIT_DIST[shot === 'LOCK' ? 'I2' : 'I3'] : 1);
  const pos = F.c.clone().addScaledVector(F.n, d).addScaledVector(F.up, C.up).addScaledVector(F.right, C.right);
  const target = F.c.clone().addScaledVector(F.up, (shot === 'LOCK' ? 0.05 : 0.18) - (P ? 0.24 : 0)).addScaledVector(F.right, P ? 0 : SHIFT_L * 0.712 * (shot === 'LOCK' ? 1.2 : 0.95));
  pos.addScaledVector(F.right, P ? 0 : SHIFT_L * 0.712 * 0.5);
  return { pos, target, fov: P ? C.fovP : C.fov, aperture: C.aperture };
}

const section: CinemaSection = {
  async setup(ctx) {
    const T = introTimes(ctx);
    const phone = await MnPhone.create(ctx.cin);
    ctx.group.add(phone.group);
    const win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
    const leak = new THREE.PointLight(I1_ROOM.leak.color, 0, I1_ROOM.leak.dist, 2);
    const night = new THREE.PointLight(I1_ROOM.night.color, 0, I1_ROOM.night.dist, 2);
    night.position.copy(I1_ROOM.night.pos);
    ctx.group.add(leak, night);
    ST.set(ctx, { T, phone, win, leak, night });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T, phone } = st;
    const shot = shotAt(T, t);
    const breath = orbBreath(ctx.clock, t);
    if (shot === 'FACEDOWN' || shot === 'LOCK' || shot === 'FRAMING') phone.screen.draw = (c, tt) => drawLock(c, tt, T);
    else if (shot === 'MONTAGE') phone.screen.draw = (c, tt) => drawMontage(c, tt, T);
    else phone.screen.draw = (c, tt) => drawHi(c, tt, T, { breath });
    phone.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, phone, win } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    cin.scene.background = new THREE.Color(0, 0, 0);
    Object.assign(cin.grade, ROOM_GRADE);
    win.group.visible = false;
    st.leak.intensity = 0;
    st.night.intensity = 0;

    if (shot === 'FACEDOWN') {
      // face-down on the sheets; it wakes and buzzes; the cut on "The" is the pick-up
      const base = phone.poseOf('sheets');
      const on = smooth(seg(t, WAKE_T, WAKE_T + 0.25));
      phone.update(t, { pose: { pos: base.pos, quat: base.quat }, flip: 1, on, hand: 0, shake: 0, taps: BUZZ, sheet: I1_SHEET, roomWindow: I1_OLD });
      // one slow push across the sheets, from the black to the cut
      const push = smooth(seg(t, 0, T.the));
      const C = I1_OLD ? { ...I1_CAM, fov: P ? I1_CAM.fovP : I1_CAM.fov } : P ? I1_ROOM.camP : I1_ROOM.camL;
      const cam = C.pos.clone().lerp(C.pos2, push);
      const tgt = C.target.clone();
      cin.shot(cam, tgt, { fov: C.fov, aperture: I1_CAM.aperture, focus: cam.distanceTo(tgt) });
      cin.grade.exposure = 1.15;
      if (!I1_OLD) {
        // the room (I1_ROOM): the night's light on the sheet from the first frame, the screen's leak from the wake, the
        // window across the room framed in the shot's end camera
        st.night.intensity = I1_ROOM.night.power;
        st.leak.position.copy(phone.screenPoint(0.5, 0.5)).setY(I1_ROOM.leak.y);
        st.leak.intensity = I1_ROOM.leak.power * on;
        const W = I1_ROOM.window;
        win.place(C.pos2, C.target, C.fov, cin.W / cin.H, P, W[P ? 'p' : 'l']);
        win.group.visible = true;
        win.update({ t, amt: W.amt, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: W.lens });
      }
      return;
    }

    // the room's own window and the camera-facing bokeh are off: the NightWindow draws the window, defocused
    phone.update(t, { pose: POSE, shake: 0.007, backdrop: 0, roomWindow: false });
    const F = frameOf(phone, POSE);
    // the window: one place in the world for every shot from here on (framed in I2's end camera)
    const ref = lockCam(F, P, 'LOCK', 1);
    win.place(ref.pos, ref.target, ref.fov, cin.W / cin.H, P, INTRO_WINDOW[P ? 'p' : 'l']);
    win.group.visible = true;
    const winUpdate = () => win.update({ t, amt: INTRO_WINDOW_AMT, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: INTRO_WINDOW_LENS });
    // debug views of the hand (?mnshot=hand-front|hand-left|hand-close|hand-thumb)
    const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mnshot') : null;
    if (dbg && dbg.startsWith('hand')) {
      const views: Record<string, [THREE.Vector3, THREE.Vector3, number]> = {
        'hand-front': [F.c.clone().addScaledVector(F.n, 3.2), F.c.clone(), 34],
        'hand-left': [F.c.clone().addScaledVector(F.n, 1.6).addScaledVector(F.right, -2.6).addScaledVector(F.up, 0.3), F.c.clone().addScaledVector(F.right, -0.3), 30],
        'hand-close': [F.c.clone().addScaledVector(F.n, 1.4).addScaledVector(F.right, -0.45).addScaledVector(F.up, 0.1), F.c.clone().addScaledVector(F.right, -0.38).addScaledVector(F.up, 0.05), 30],
        'hand-thumb': [F.c.clone().addScaledVector(F.n, 1.5).addScaledVector(F.right, 0.6).addScaledVector(F.up, -0.1), F.c.clone().addScaledVector(F.right, 0.42).addScaledVector(F.up, 0.05), 30],
        'hand-keys': [F.c.clone().addScaledVector(F.n, 2.2).addScaledVector(F.right, 0.1).addScaledVector(F.up, -0.45), F.c.clone().addScaledVector(F.right, 0.1).addScaledVector(F.up, -0.45), 30],
        'hand-tip': [F.c.clone().addScaledVector(F.n, 1.25).addScaledVector(F.right, 0.05).addScaledVector(F.up, -0.28), F.c.clone().addScaledVector(F.right, 0.05).addScaledVector(F.up, -0.28), 30],
        'hand-side': [F.c.clone().addScaledVector(F.n, 0.8).addScaledVector(F.right, 3.2).addScaledVector(F.up, -0.5), F.c.clone().addScaledVector(F.right, 0.3).addScaledVector(F.up, -0.5), 30],
        'hand-back': [F.c.clone().addScaledVector(F.n, -3.4).addScaledVector(F.right, 0.3).addScaledVector(F.up, -0.2), F.c.clone().addScaledVector(F.right, 0.3).addScaledVector(F.up, -0.2), 34],
        'hand-low': [F.c.clone().addScaledVector(F.n, 2.4).addScaledVector(F.right, -1.0).addScaledVector(F.up, -2.4), F.c.clone().addScaledVector(F.right, 0.2).addScaledVector(F.up, -0.4), 30],
      };
      const v = views[dbg] ?? views['hand-front'];
      cin.shot(v[0], v[1], { fov: v[2], aperture: 0.002, focus: v[0].distanceTo(v[1]) });
      winUpdate();
      return;
    }
    if (shot === 'LOCK' || shot === 'FRAMING') {
      const t0 = shot === 'LOCK' ? T.the - CUT : T.one - CUT;
      const t1 = shot === 'LOCK' ? T.one - CUT : T.galvanic - CUT;
      const c = lockCam(F, P, shot, smooth(seg(t, t0, t1)));
      cin.shot(c.pos, c.target, { fov: c.fov, aperture: c.aperture, focus: c.pos.distanceTo(F.c) });
      winUpdate();
      return;
    }
    if (shot === 'MONTAGE' || shot === 'HI') {
      const M = shot === 'MONTAGE' ? I4_FILL : I5_FILL;
      const t0 = shot === 'MONTAGE' ? T.galvanic - CUT : T.hi - 0.45;
      const t1 = shot === 'MONTAGE' ? T.hi - 0.45 : T.im - CUT;
      const k = smooth(seg(t, t0, t1));
      const fill = P ? M.fromP + (M.toP - M.fromP) * k : M.from + (M.to - M.from) * k;
      const v = shot === 'MONTAGE' ? 0.5 + 0.06 * k : HI.orbY / 844 + 0.06;
      const s = screenCam(phone, ctx, fill, v);
      cin.shot(s.pos, s.target, { fov: s.fov, aperture: 0.004, focus: s.dist });
      winUpdate();
      cin.grade.grain = 0.07;
      return;
    }
    // HERE: ease back from the screen to the hand and the dark room
    const k = minJerk(seg(t, T.im - CUT, T.youEnd - HERE_SETTLE));
    const C = I6_CAM;
    const d = C.d0 + (C.d1 - C.d0) * k;
    const pos = F.c.clone().addScaledVector(F.n, d).addScaledVector(F.up, C.up * k).addScaledVector(F.right, C.right * k);
    const target = F.c.clone().addScaledVector(F.up, -0.15 * k).addScaledVector(F.right, 0.25 * k);
    cin.shot(pos, target, { fov: P ? C.fovP : C.fov, aperture: C.aperture * (0.4 + 0.6 * k), focus: pos.distanceTo(F.c) });
    winUpdate();
  },

  lyrics(ctx, t) {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    // the shot the newest line is sung in, once the older line has all but faded (lyric-spot.ts): a line read ahead
    // across a cut already has that shot's size ('quiet' or full)
    // (9:16: not at the cut to the montage, STRIP_ON_CUT_P: the spot switches on it and the kit holds the strip to the cut)
    const shot0 = st ? shotAt(st.T, spotTime(ctx.clock.lines, t, [st.T.the - CUT, st.T.one - CUT, ...(P && STRIP_ON_CUT_P ? [] : [st.T.galvanic - CUT]), st.T.hi - 0.45, st.T.im - CUT])) : 'LOCK';
    // from the cut to "Hi." the spot is that shot's own: the montage's strip has gone by then (`goneBy` below)
    const hiCut = st ? st.T.hi - 0.45 : 0;
    const shot = st && !LINE_OLD && t >= hiCut && t < st.T.im - CUT ? 'HI' : shot0;
    // the banners and bubbles already show these words: the read-along stays, calmer
    // (not Hi. and I'm here for you.: the film's first sung words, they were so small they read as a watermark)
    const quiet = shot === 'LOCK' || shot === 'FRAMING';
    // "I'm here for you." is gone as v1's first line comes up (in 9:16 they lay on each other for a moment, 18.3-18.5)
    // (and THE LOG's strip is gone by the cut to "Hi.": until "Hi." is sung the same call asks for that; the strip has
    // long left by the time the value changes, so nothing comes back)
    const gone = st ? { goneBy: !LINE_OLD && t < st.T.hi ? hiCut : st.T.youEnd + LINE_GONE_AFTER } : {};
    // (9:16, sweep 10 round 4: THE LOG's strips at full size, each clear of the phone's foot: SEAT_P)
    if (P) return { ...VOICES, ...gone, ...(STRIP_ON_CUT_P && shot === 'MONTAGE' ? { wholeByFirst: true } : {}), place: shot === 'HI' || shot === 'HERE' ? LYRIC_PLACE_P_CLOSE : shot === 'LOCK' ? LYRIC_PLACE_P : shot === 'FRAMING' ? SEAT_P.framing : SEAT_P.montage, mode: quiet && SEAT_P.quiet ? 'quiet' : 'full' };
    if (shot === 'HERE') return { ...VOICES, ...gone, ...LYRIC_HERE };
    return { ...VOICES, ...gone, place: LYRIC_PLACE, x: LYRIC_X, width: 0.36, mode: quiet ? 'quiet' : 'full' };
  },
};
export default section;
