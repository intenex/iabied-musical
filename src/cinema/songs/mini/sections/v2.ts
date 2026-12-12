import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { clamp01, smooth, lerp } from '../../../kit/anim.ts';
import { minJerk } from '../../../kit/motion.ts';
import { MnPhone, PHONE, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { GRIP } from '../../../heroes/mn-hand.ts';
import { orbBreath } from '../../../heroes/mn-orb.ts';
import { aviationPulse } from '../../../heroes/mn-chorus.ts';
import { NightWindow } from './one-window.ts';
import { drawResources, resourceLog, resourcesHeight, resourceTick, type ResourceEntry } from '../../../heroes/mn-resources.ts';
import { VOICES } from '../look.ts';
import { ARRIVE_OLD, AOC, AOC_GONE, markCut, nearCut, CUT_MARK } from './lyric-spot.ts';
import { v2Times, type V2Times } from './v2-time.ts';
import { drawMaps, drawCards } from './v2-maps.ts';
import { drawCam } from './v2-cam.ts';
import { drawChapel, CHAPEL_TAP } from './v2-chapel.ts';
import { drawMoney } from './v2-money.ts';
import { drawRival, drawNews, drawReport, chipCentre, noteKeys } from './v2-lab.ts';

/**
 * VERSE 2 · ≈80.34 → ≈109.96 · PEOPLE, MONEY, INFLUENCE; THE RIVALS SABOTAGED (builder C).
 * Storyboard: docs/storyboard-11.md › V2. Book: Ch. 8, "resource gathering" (the
 * loneliest befriended, the North Dakota barn, the ready-made cult, passwords and
 * wallets, freelance salaries, lobbyists) and the sabotage of rival labs ("Everyone
 * knows that AIs are just tools").
 *
 * Every shot is an app on the one phone, in your hand, at 2 AM (A's MnPhone); the
 * camera lives close, pushing into the screen's region that matters. Shots are
 * chosen from the frame's time; moves run on the sub-frame's time. The room (sweep 7):
 * the phone is held up in front of you in bed (V2_POSE), the bedroom window across the
 * room behind it, far out of focus (one-window.ts, fixed in the world by V2_WINDOW).
 *   M1 start → "let"     Maps: the prairie's section-road grid; the pin drops on the farm on "man"; the place
 *                        card on "Dakota"; caption: Sable-mini befriends the loneliest people first (v2-maps.ts)
 *   M2 "let" → "Now"     Cards: four aces flip on "win"; YOU WIN; the streak's last pill on "cards" (+1 friend)
 *   M3 "Now" → "Some"    the barn camera at night (infrared CCTV): six idle robots boxed on "six … robots"
 *                        (+6 robots); purpose: — on "what"; caption: no plan for them yet (v2-cam.ts)
 *   M4 … (in progress)
 * Words: copy.ts V2 and RESOURCES. Word times: v2-time.ts. Edit map: ../EDIT.md (C · V2).
 */

// ---------------------------------------------------------------- tweakables
/** cut leads: a shot opens this long before the word it starts on (s) */
const CUT = 0.1;
/** the RESOURCES widget's width (pt) */
const WIDGET_W = 150;
/** the read-along: 9:16 in the band below the phone; 16:9 in the room to the right of the phone */
const LYRIC_P = { place: 0.915 };
const LYRIC_L = { place: 0.44, x: 0.81, width: 0.33, align: 'center' as const };
/** each new stanza waits for the old one to rise out of its way (the kit's `clearFirst`): in the narrow 16:9 column
 *  both are three rows, and their 0.15 s overlap at each hand-off was a six-row grey jumble (85.0, 96.4, 104.5) */
const LYRIC_CLEAR_FIRST = true;
/** sweep 10 round 8: the apps whose read-along is marked so a line waits for its cut (lyric-spot.ts `markCut`; the
 *  money and news lines are 0.09 smaller), and the shots whose cut in is then held (`?mnarrive=0`: the old hand-overs) */
const HELD_SHOTS: ShotId[] = ['money', 'news'];
const HELD_CUTS: ShotId[] = ['money', 'rival', 'news', 'report'];
/** the shutter (fraction of a frame): moves over screen text read better short */
const SHUTTER = 0.3;
/** bloom on the shots with paper-white surfaces (the banknotes, the playing cards) */
const GRADE_PAPER_BLOOM = 0.26;
/** the phone's pose (sweep 7): held up in front of you in bed, the bedroom window across the room behind it, as in the
 *  intro, PRE1 and ONE (on 'held' the camera looked down past the phone into black) */
const V2_POSE: PoseName = 'lying';
/** the bedroom window (one-window.ts), fixed in the room for the whole verse: framed in the reference camera `V2_REF`
 *  (`behind` = units behind its target; `at` = the opening's centre in that frame, -1..1 of the half-frame); its
 *  self-defocus aperture and brightness. 16:9: up to the right, behind the read-along, the hand's side below it in
 *  the dark wall; 9:16: behind the phone, its lights in the side strips */
const V2_WINDOW = { l: { behind: 38, at: [0.68, 0.3] as [number, number] }, p: { behind: 38, at: [0.0, 0.42] as [number, number] } };
const V2_WINDOW_LENS = 0.06;
const V2_WINDOW_AMT = 0.7;
/** the reference framing the window is placed in (16:9: screen height v, s pt of screen in the frame's height, the
 *  screen's centre at L_FX; 9:16: PS.wide with the screen's bottom at P_BOTTOM) */
const V2_REF = { v: 0.4, s: 400 };

let T: V2Times;
let phone: MnPhone;
let log: ResourceEntry[];
let win: NightWindow;

type ShotId = 'maps' | 'cards' | 'cam' | 'chapel' | 'money' | 'rival' | 'news' | 'report';
const SHOTS: { id: ShotId; from: (T: V2Times) => number }[] = [
  { id: 'maps', from: (T) => T.t0 },
  { id: 'cards', from: (T) => T.let - CUT },
  { id: 'cam', from: (T) => T.now - CUT },
  { id: 'chapel', from: (T) => T.some - CUT },
  { id: 'money', from: (T) => T.a3 - CUT },
  { id: 'rival', from: (T) => T.every - CUT },
  { id: 'news', from: (T) => T.scandals - CUT },
  { id: 'report', from: (T) => T.they - CUT },
];
function shotAt(t: number) {
  let i = 0;
  for (let k = 0; k < SHOTS.length; k++) if (t >= SHOTS[k].from(T)) i = k;
  const a = SHOTS[i].from(T);
  const b = i + 1 < SHOTS.length ? SHOTS[i + 1].from(T) : T.t1 + 0.2;
  return { id: SHOTS[i].id, a, b };
}

/** where the RESOURCES widget floats on each app (pt): out of the way of what the shot is about */
const WIDGET_AT: Record<ShotId, { x: number; y: number; rows: number } | null> = {
  maps: { x: 390 - WIDGET_W - 14, y: 110, rows: 2 },
  cards: { x: 390 - WIDGET_W - 14, y: 104, rows: 2 },
  cam: { x: 390 - WIDGET_W - 14, y: 464, rows: 2 },
  chapel: { x: 390 - WIDGET_W - 14, y: 504, rows: 1 },
  money: { x: 390 - WIDGET_W - 14, y: 52, rows: 1 },
  rival: { x: 390 - WIDGET_W - 14, y: 170, rows: 2 },
  news: { x: 390 - WIDGET_W - 14, y: 52, rows: 1 },
  report: { x: 390 - WIDGET_W - 14, y: 382, rows: 1 },
};

function drawScreen(c: CanvasRenderingContext2D, t: number) {
  const s = shotAt(t);
  if (s.id === 'maps') drawMaps(c, t, T);
  else if (s.id === 'cards') drawCards(c, t, T);
  else if (s.id === 'cam') drawCam(c, t, T);
  else if (s.id === 'chapel') drawChapel(c, t, T);
  else if (s.id === 'money') drawMoney(c, t, T);
  else if (s.id === 'rival') drawRival(c, t, T);
  else if (s.id === 'news') drawNews(c, t, T);
  else if (s.id === 'report') drawReport(c, t, T);
  else {
    c.fillStyle = '#16141C';
    c.fillRect(0, 0, 390, 844);
  }
  const w = WIDGET_AT[s.id];
  // the widget appears with its first tick (an empty widget reads as a glitch)
  const shown = smooth((t - (log[0].t - 0.35)) / 0.3);
  if (w && shown > 0) drawResources(c, { x: w.x, y: w.y, w: WIDGET_W, h: resourcesHeight(WIDGET_W, w.rows) }, t, log, { maxRows: w.rows, alpha: shown });
}

// ---------------------------------------------------------------- the camera
const _v = new THREE.Vector3();
/**
 * Aim at screen point (u, v) so `size` points of the screen fill the frame's height, from a direction
 * turned `yaw`/`pitch` degrees off the glass's normal; rolled so the screen reads upright (plus `roll`°).
 */
function aim(ctx: SectionCtx, u: number, v: number, size: number, o: { yaw?: number; pitch?: number; fov?: number; ap?: number; roll?: number } = {}) {
  // framed on the phone's REST pose: the camera holds still while the phone floats and buzzes in the hand
  const target = phone.restPoint(u, v);
  const n = phone.restNormal();
  const up = phone.restUp();
  const right = new THREE.Vector3().crossVectors(up, n).normalize();
  const yw = THREE.MathUtils.degToRad(o.yaw ?? 0);
  const pt = THREE.MathUtils.degToRad(o.pitch ?? 0);
  const dir = n.clone().multiplyScalar(Math.cos(yw) * Math.cos(pt)).addScaledVector(right, Math.sin(yw) * Math.cos(pt)).addScaledVector(up, Math.sin(pt)).normalize();
  const fov = o.fov ?? 24;
  const visH = (size / 844) * PHONE.screenH;
  const dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  const pos = target.clone().addScaledVector(dir, dist);
  // roll: line the camera's up with the screen's up (cin.shot looks along world up)
  const d = target.clone().sub(pos).normalize();
  const u0 = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  const want = up.clone().addScaledVector(d, -up.dot(d)).normalize();
  const roll = Math.atan2(d.dot(_v.crossVectors(u0, want)), u0.dot(want)) + THREE.MathUtils.degToRad(o.roll ?? 0);
  return { pos, target, fov, focus: dist, aperture: o.ap ?? dist * 0.012, roll: -roll };
}
type Aim = ReturnType<typeof aim>;
function blend(a: Aim, b: Aim, k: number): Aim {
  return {
    pos: a.pos.clone().lerp(b.pos, k),
    target: a.target.clone().lerp(b.target, k),
    fov: lerp(a.fov, b.fov, k),
    focus: lerp(a.focus, b.focus, k),
    aperture: lerp(a.aperture, b.aperture, k),
    roll: lerp(a.roll, b.roll, k),
  };
}

// ---------------------------------------------------------------- the shots' cameras (keyed to sung words)
/**
 * A camera key: from time `t` the camera eases (over `d` s) to look at screen height `v` (0 top .. 1 bottom)
 * with `s` points of screen filling the frame's height, turned `yaw`/`pitch`° off the glass's normal.
 * 16:9: the screen's centre sits at frame x `fx` (default 0.31), leaving the side away from the hand for the
 * read-along. 9:16: the screen's bottom edge sits at 80% of the frame's height (the lyric band is below the
 * phone), so only `s` (and the angles) matter.
 */
interface Key {
  t: number;
  v?: number;
  s: number;
  yaw?: number;
  pitch?: number;
  d?: number;
  fx?: number;
  /** the screen x (pt) placed at fx (default the screen's centre, 195) */
  cx?: number;
  /** a hard cut to this framing at t (picked on the frame's time), instead of a move */
  cut?: boolean;
}
/** the shortest camera move (s): slower than this reads as a whip */
const CALM_D = 1.0;
/** 16:9, the chip taps: the camera looks down the screen from above-left, so the thumb (coming from the lower
 * right) hides what's below and right of its pad, not the field it's filling */
const TAP_ANGLE = { yaw: -10, pitch: 14 };
/** where the screen's bottom edge sits in a 9:16 frame (the lyrics take the band below it) */
const P_BOTTOM = 0.83;
/** 9:16: the visible screen height (pt) of the wide and the close framings: at >= 1060 the whole screen fits under
 *  the frame's top with a margin (at 940-1000 its top, where the apps' captions sit, was cut by the frame's edge) */
const PS = { wide: 1120, close: 1065 };
/** 16:9: the screen's centre in the frame (the read-along takes the right side) */
const L_FX = 0.31;

function keysFor(id: ShotId, P: boolean): Key[] {
  const t = T;
  if (P) {
    // 9:16: the whole screen in view (PS: its top clear of the frame's edge), the band below for the lyrics;
    // gentle pushes and turns
    const k: Record<ShotId, Key[]> = {
      maps: [{ t: t.t0, s: 1250, yaw: 10, pitch: -6 }, { t: t.lonely - 0.5, s: PS.close, yaw: 3, d: 1.5 }],
      cards: [{ t: t.let - 0.1, s: PS.wide, yaw: -8, pitch: 5 }, { t: t.win - 0.1, s: PS.close, yaw: -3, pitch: 2, d: 1.2 }],
      cam: [{ t: t.now - 0.1, s: PS.wide, yaw: 6, pitch: -3 }, { t: t.six - 0.1, s: PS.close, yaw: 2, d: 2.2 }],
      chapel: [{ t: t.some - 0.1, s: PS.wide, yaw: -6 }, { t: t.built, s: PS.close, yaw: -2, d: 1.4 }, { t: t.didnt - 0.1, s: PS.wide, yaw: 2, d: 1.2 }],
      money: [{ t: t.a3 - 0.1, s: PS.wide, yaw: 7, pitch: -4 }, { t: t.lobbyist, s: PS.close, yaw: 2, d: 1.6 }],
      rival: [{ t: t.every - 0.1, s: PS.wide, yaw: -6, pitch: 4 }, { t: t.bugs - 0.2, s: PS.close, yaw: -2, d: 1.2 }],
      news: [{ t: t.scandals - 0.1, s: PS.wide, yaw: 6 }, { t: t.minds, s: PS.close, yaw: 2, d: 1.4 }],
      report: [{ t: t.they - 0.1, s: PS.wide, yaw: -4, pitch: 3 }, { t: t.shrug, s: PS.close, yaw: 0, d: 1.2 }],
    };
    return k[id];
  }
  // 16:9: the camera reads the screen calmly (the user's rule, 2026-10-22: no whips, no fidgeting). Each shot
  // holds, makes at most one or two slow eased moves (CALM_D and up), and changes subject by a CUT (`cut`), never
  // a whip. At s >= 360 the whole screen width fits in the left 62% of the frame; the few closer keys put their
  // subject `cx` at fx instead.
  const k: Record<ShotId, Key[]> = {
    // the Maps app zooms itself; the camera pushes in once, from the whole phone to the farm, as the pin drops (2.2 s:
    // over 2.0 s it peaked at 25 px/frame; sweep 7)
    maps: [
      { t: t.t0, v: 0.5, s: 1100, yaw: 10, pitch: -6, fx: 0.33 },
      { t: t.found - 0.55, v: 0.47, s: 430, yaw: 3, d: 2.2 },
    ],
    // the aces flip on "win" in a close framing; then one slow widen to YOU WIN and the streak. Both framings keep the
    // screen's top in: the app's title over the table at first, then the caption box and the RESOURCES widget over
    // YOU WIN (sweep 2026-10-31: at v 0.33 / 0.455 the title was cut and the caption and widget slid off the top,
    // 83.6-85.3)
    // (the widen starts with the flip and takes 1.22 s, ending just before the cut on "Now": over 1.0 s from "win" + 0.12
    // it peaked at 29 px/frame; sweep 7)
    cards: [
      { t: t.let - 0.1, v: 0.3, s: 430, yaw: -7, pitch: 4 },
      { t: t.win - 0.04, v: 0.425, s: 625, yaw: -3, pitch: 1, d: 1.22 },
    ],
    // the barn feed: a slow push onto the robots as they're boxed; on "never" a cut down to the readout (it opens
    // with the app's title whole: at v 0.29 it was cut by the frame's top; sweep 2026-10-31)
    cam: [
      { t: t.now - 0.1, v: 0.27, s: 350, yaw: 5, pitch: -2 },
      { t: t.six - 0.35, v: 0.3, s: 285, cx: 190, yaw: 3, d: 1.6 },
      { t: t.never1 - 0.08, v: 0.6, s: 390, yaw: 1, cut: true },
    ],
    // the album, the tap on "built", then one slow widen so the window, the group's message and the caption share
    // the frame from "didn't"
    // (the album's header whole in both: at v 0.32 / 0.335 it was cut by the frame's top, 89.0-90.4; sweep 2026-10-31)
    chapel: [
      { t: t.some - 0.1, v: 0.295, s: 400, yaw: -5 },
      { t: t.church - 0.35, v: 0.305, s: 480, yaw: 1, d: 1.0 },
    ],
    // the three notes: it holds on the newest (each lands on top: crypto, "coffee with a lobbyist", freelance), then
    // one slow pull out from "freelance" to all three (1.6 s, peak ~25 px/frame; 1.4 s to a wider frame peaked at
    // 31). (A 0.9 s cut to the microprint loupe on "lobbyist" was an unreadable flash of cream type in a dark film;
    // the calendar note's own line says it)
    money: [
      { t: t.a3 - 0.1, v: 0.25, s: 370, yaw: 7, pitch: -3 },
      { t: t.freelance + 0.05, v: 0.43, s: 560, yaw: 6, pitch: -3, d: 1.6 },
    ],
    // the loss curve: a slow push to where it goes flat ("bugs"); a cut to the field for the chip on "trace"
    rival: [
      { t: t.every - 0.1, v: 0.3, s: 380, yaw: -6, pitch: 3 },
      // (the whole width stays in: at s 280, cx 240 the frame cut the chart's left, "trace" read "race")
      { t: t.rivals - 0.1, v: 0.34, s: 372, yaw: -3, d: 1.3 },
      { t: t.never2 - 0.3, v: 0.62, s: 420, yaw: TAP_ANGLE.yaw, pitch: TAP_ANGLE.pitch, cut: true },
    ],
    // the tagged press photos, held; one slow move down to the chip for the tap on "place" (1.6 s from "minds", arriving
    // 0.2 s before the tap: over 1.35 s it peaked at 29 px/frame; sweep 7)
    news: [
      { t: t.scandals - 0.1, v: 0.33, s: 400, yaw: 0 },
      { t: t.keep - 0.85, v: 0.6, s: 420, yaw: TAP_ANGLE.yaw, pitch: TAP_ANGLE.pitch, d: 1.6 },
    ],
    // INTRUSION DETECTED, held; down to the chip for "Some" (1.85 s from "breaking", as the fields fill: over 1.5 s it
    // peaked at 31 px/frame; sweep 7); back up to CASE CLOSED for "tools"
    report: [
      { t: t.they - 0.1, v: 0.29, s: 380, yaw: -5, pitch: 4 },
      { t: t.shrug - 1.1, v: 0.6, s: 420, yaw: TAP_ANGLE.yaw, pitch: TAP_ANGLE.pitch, d: 1.85 },
      { t: t.ai - 0.8, v: 0.42, s: 420, yaw: -2, d: 1.6 },
    ],
  };
  return k[id];
}

/**
 * The key in force and the camera at time t. The key index is picked on the frame's time (a cut never straddles
 * a frame's sub-frames); moves run on the sub-frame's time with a minimum-jerk ease (no snap start, no snap stop).
 */
function keyAt(keys: Key[], t: number, frameT: number) {
  let i = 0;
  for (let k = 0; k < keys.length; k++) if (frameT >= keys[k].t) i = k;
  const cur = keys[i];
  const prev = keys[Math.max(0, i - 1)];
  const k = i === 0 || cur.cut ? 1 : minJerk(clamp01((t - cur.t) / (cur.d ?? CALM_D)));
  const L = (a: number | undefined, b: number | undefined, dflt: number) => lerp(a ?? dflt, b ?? dflt, k);
  return {
    v: L(prev.v, cur.v, 0.5),
    s: L(prev.s, cur.s, 400),
    yaw: L(prev.yaw, cur.yaw, 0),
    pitch: L(prev.pitch, cur.pitch, 0),
    fx: L(prev.fx, cur.fx, L_FX),
    cx: L(prev.cx, cur.cx, 195),
  };
}

/** the shot's camera at sub-frame time t (the shot itself was chosen from the frame's time) */
function camera(ctx: SectionCtx, id: ShotId, t: number, frameT: number): Aim {
  const P = ctx.cin.portrait;
  let keys = keysFor(id, P);
  // 9:16 is one take: each app opens where the last shot's camera rests (the screen changes in your hand; a
  // near-identical framing cut jumped), then makes its own slow move
  const i = SHOTS.findIndex((x) => x.id === id);
  if (P && i > 0) {
    const prev = keysFor(SHOTS[i - 1].id, P);
    const end = prev[prev.length - 1];
    keys = [{ ...keys[0], s: end.s, yaw: end.yaw, pitch: end.pitch, v: end.v }, ...keys.slice(1)];
  }
  const c = keyAt(keys, t, frameT);
  if (P) {
    // the screen's bottom edge at P_BOTTOM of the frame
    const v = (844 - (P_BOTTOM - 0.5) * c.s) / 844;
    return aim(ctx, 0.5, v, c.s, { yaw: c.yaw, pitch: c.pitch });
  }
  const aspect = ctx.cin.W / ctx.cin.H;
  const u = (c.cx + (0.5 - c.fx) * c.s * aspect) / 390;
  return aim(ctx, u, c.v, c.s, { yaw: c.yaw, pitch: c.pitch });
}

/** the reference framing the window is placed in (the rest pose's: the window stays put in the room) */
function refCamera(ctx: SectionCtx): Aim {
  if (ctx.cin.portrait) return aim(ctx, 0.5, (844 - (P_BOTTOM - 0.5) * PS.wide) / 844, PS.wide);
  const u = (195 + (0.5 - L_FX) * V2_REF.s * (ctx.cin.W / ctx.cin.H)) / 390;
  return aim(ctx, u, V2_REF.v, V2_REF.s);
}

// ---------------------------------------------------------------- the thumb
/** where the thumb waits, beside the phone's right edge, off the glass (pt, lift mm) */
const THUMB_REST = GRIP.rest;
/** M1's screen brightness: the satellite view is a bright picture, and at 2 AM the phone is turned down (sweep 9) */
const MAPS_BRIGHT = 0.8;
/** the thumb leaves its rest this long before a tap (s): it arrives late, so it covers the chip only briefly; and it
 *  is back at its rest this long after its press (s) */
const THUMB_REACH = 0.55;
const THUMB_BACK = 0.6;
/** the taps (pt, s): the album's first photo on "built", each alibi chip on its word */
function tapList() {
  return [
    { ...CHAPEL_TAP, t: T.built - 0.05 },
    { ...chipCentre('rival'), t: T.trace, keys: noteKeys('rival', T.trace) },
    { ...chipCentre('news'), t: T.place, keys: noteKeys('news', T.place) },
    { ...chipCentre('report'), t: T.some2, keys: noteKeys('report', T.some2) },
  ] as { x: number; y: number; t: number; keys?: ReturnType<typeof noteKeys> }[];
}
/** the thumb path: from rest it reaches each tap on an arc (a quick departure, a soft arrival, the drop into the
 *  glass on the tap's t; MnPhone.tapAt), and goes back out of frame over THUMB_BACK s */
function thumbAt(t: number) {
  for (const k of tapList()) {
    const from = k.keys?.length ? k.keys[0].t - 0.42 : k.t - THUMB_REACH;
    if (t < from || t > k.t + 0.12 + THUMB_BACK) continue;
    return phone.tapAt(t, [...(k.keys ?? []), { x: k.x, y: k.y, t: k.t, approach: THUMB_REACH }], THUMB_REST, { back: THUMB_BACK });
  }
  return null;
}

const section: CinemaSection = {
  // a shorter shutter than the film's: the camera travels over text, which must stay readable mid-move
  shutter: SHUTTER,
  async setup(ctx: SectionCtx) {
    T = v2Times(ctx);
    log = resourceLog(ctx.clock);
    phone = await MnPhone.create(ctx.cin);
    ctx.group.add(phone.group);
    phone.screen.draw = (c, t) => drawScreen(c, t);
    win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
  },
  prepare(ctx, t) {
    phone.prepare(t);
  },
  update(ctx: SectionCtx, sub: SubFrame) {
    const t = sub.t;
    const s = shotAt(sub.frameT);
    const taps = [...log.map((e) => e.t), ...tapList().map((k) => k.t)];
    // the room's own window and the camera-facing bokeh are off: the NightWindow draws the window, defocused
    phone.update(t, { pose: V2_POSE, thumb: thumbAt(t), rest: THUMB_REST, taps, shake: 0.004 + 0.004 * resourceTick(t, log), roomWindow: false, backdrop: 0, bright: s.id === 'maps' ? MAPS_BRIGHT : undefined });
    const P = ctx.cin.portrait;
    const ref = refCamera(ctx);
    win.place(ref.pos, ref.target, ref.fov, ctx.cin.W / ctx.cin.H, P, V2_WINDOW[P ? 'p' : 'l']);
    const f = camera(ctx, s.id, t, sub.frameT);
    ctx.cin.shot(f.pos, f.target, { fov: f.fov, focus: f.focus, aperture: f.aperture, roll: f.roll });
    win.update({ t, amt: V2_WINDOW_AMT, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: V2_WINDOW_LENS });
    const g = ctx.cin.grade;
    Object.assign(g, ROOM_GRADE);
    g.grain = 0.07;
    // the paper notes and the white cards bloom less than the room's default
    if (s.id === 'money' || s.id === 'cards') g.bloom = GRADE_PAPER_BLOOM;
  },
  // the read-along: 9:16 in the band below the phone; 16:9 on the right, away from the hand
  lyrics: (ctx, t): LyricLook => {
    const look: LyricLook = { ...(ctx.cin.portrait ? { ...VOICES, place: LYRIC_P.place } : { ...VOICES, ...LYRIC_L }), clearFirst: LYRIC_CLEAR_FIRST };
    if (ARRIVE_OLD || !T) return look;
    // every app holds one line and they all share one spot: HELD_SHOTS are marked (lyric-spot.ts `markCut`), so each
    // line from the church to the break-in arrives on its own cut and the one before leaves by it
    const cuts = SHOTS.filter((x) => HELD_CUTS.includes(x.id)).map((x) => x.from(T));
    // the kit's arriveOnCut: each line from the crypto line to the break-in waits for its own app's cut
    // (and the line before it gone by that cut, `goneBy`: with clearFirst the newer line otherwise waited for it and
    // came up 0.1 s after its first word, 92.77)
    if (AOC) {
      const near = cuts.find((c) => Math.abs(t - c) < AOC_GONE);
      return { ...look, arriveOnCut: cuts, ...(near !== undefined ? { goneBy: near } : {}), ...(nearCut(t, cuts) ? { wholeByFirst: true } : {}) };
    }
    const s = shotAt(t);
    const marked = HELD_SHOTS.includes(s.id) ? markCut(look, CUT_MARK.smaller) : look;
    return nearCut(t, SHOTS.filter((x) => HELD_CUTS.includes(x.id)).map((x) => x.from(T))) ? { ...marked, wholeByFirst: true } : marked;
  },
};
export default section;
