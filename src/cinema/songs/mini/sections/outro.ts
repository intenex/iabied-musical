import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { VOICES } from '../look.ts';
import { spotTime } from './lyric-spot.ts';
import { Crowd, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { MnPhone, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { GRIP } from '../../../heroes/mn-hand.ts';
import { orbBreath, type OrbLook } from '../../../heroes/mn-orb.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';
import { outroTimes, type OutroTimes } from './outro-time.ts';
import { cityShotF5, cityUpdate, cityMarks, drawCityHud, f5Span } from './final-city.ts';
import { outroScreen, JOIN, OPEN_FROM, stripCenter } from './outro-screens.ts';
import { Afternoon } from './outro-day.ts';
import { phoneShot, phoneCamera } from './final-lens.ts';
import { NightWindow } from './one-window.ts';
import { minJerk } from '../../../kit/motion.ts';
import { EndCard } from './outro-endcard.ts';

/**
 * OUTRO · ≈181.78 (its bar) → 212.01 · ANOTHER YEAR PASSES; YOUR AI DOCTOR WILL SEE YOU NOW (builder E).
 * THE LOG speaks two sentences, then Sable-mini, as the AI doctor, in the same friendly bubble as every
 * other line of the film, says "I'm sorry. You have cancer." For once the keyboard has no suggestion to
 * offer. Sable whispers "I'm here for you." over typing dots that never become a message; the phone
 * dims, is laid face down, its light leaking round the edges, and goes dark. Then the end card.
 * Storyboard: docs/storyboard-11.md › OUTRO. Book: Ch. 8's last two sentences ("Another year passes. Your
 * AI doctor tells you that you have cancer."); the helper that made the plague is the doctor.
 *
 * Shots (chosen by frame time; word times from outro-time.ts):
 *   O0 QUIET   start → "Another"          the final's last shot carried on (final-city.ts): the city's windows
 *                                        going out, the camera rising; the toast leaves
 *   O1 LOCK    "Another" → the chat       the phone in your hand a year later, 2:14 PM, curtains drawn on a grey
 *                                        afternoon: held up in front of you in bed (OUT_POSE), the bedroom window
 *                                        behind it as in pre1/v2/br, by day (one-window.ts `day`, OUT_WINDOW; its
 *                                        light: outro-day.ts). THE LOG's banner ANOTHER YEAR PASSES.,
 *                                        Sable-mini's notification counting up to a message a day for a year;
 *                                        on "Your" the Health banner, on "doctor" the app opens: the doctor is
 *                                        the orb; "The doctor will see you now" on "now"; your thumb taps Join
 *   O3 CHAT    → "I'm here for you"       close on the chat: "I'm sorry." "You have cancer." in the pearl
 *                                        bubbles; the push settles on the keyboard's empty strip: No suggestions
 *   O4 DOTS    → +1.7 s after the whisper the typing dots that never become a message; the screen dims
 *   O5 DOWN    → END_CARD                 face down on the sheets, the light leaking round its edges, going dark
 *   O6 END     → end                      the end card (outro-endcard.ts), fully legible from ≈205.8
 * Words: copy.ts OUTRO (+ SHARED.endCard, SHARED.status.yearLater). Screens: outro-screens.ts. Edit map:
 * ../EDIT.md (E).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 9:16 O1's SEAT (sweep 10 round 4; `?mnseat=0` on the URL shows the old one): THE LOG's two printout strips sat at the
 *  frame's foot, where this take's pushes put the phone itself: "ANOTHER YEAR PASSES." straddled the bottom bezel and
 *  "YOUR AI DOCTOR WILL SEE YOU NOW." lay on the screen under the Join button as the thumb came in. Now the phone sits
 *  lower in the frame through O1 (each 9:16 framing's v in `O1.p`: the phone's top edge about 0.12-0.14 of the frame
 *  down) and the strips take the room above it (`LYRIC.O0/O1.p`). O3 starts where O1 rests (`O3.p.a`), so the doctor's
 *  two lines keep their spot on the screen (`LYRIC.O3.p`, 0.28 -> 0.425 of the frame) and the push to the keyboard's
 *  empty strip ends where it always did (`O3.p.b`) */
const SEAT_OLD = typeof location !== 'undefined' && location.search.includes('mnseat=0');
/** O1 starts this long before "Another" (s); the phone wakes over WAKE s from then */
const O1_LEAD = 0.15;
const WAKE = 0.35;
/** O3 (the chat) starts this long before "I'm sorry." (s; the typing dots are already up) */
const O3_LEAD = 0.75;
/** O4 starts this long before the whisper (s); O5 this long after it ends (s) */
const O4_LEAD = 0.2;
const O5_LAG = 1.7;
/** the end card lights up this long after the whisper's last word (s) */
const END_CARD_AT = 6.0;
/** Join is tapped this long after "now." ends (s) */
const JOIN_LAG = 0.35;
/**
 * O1's camera reads the screen in turn (visible screen height in pt, the screen v at the frame's centre), keyed
 * to words, and RESTS between its two moves (the user's rule, 2026-10-22: no camera that never settles): the whole
 * lock screen as it wakes → the notification stack while the count rolls ("passes") → the appointment card with
 * Join once the app opens ("doctor"). In 16:9 the phone sits RIGHT of centre (frame widths) and the LOG's lines
 * sit on the dark to its left. O1_MOVES: each move starts `lead` s before its word and runs `dur` s, a min-jerk ease
 * in log size (an even zoom: no kick as it starts or lands; sweep 7: the push to the stack was a 1.1 s cubic,
 * 27 px a frame with a 4.2 px/frame² kink at 185.0).
 * 9:16 `whole` stands a little wider and aims a little low on the screen (1040, 0.55; was 1000, 0.5), so the phone's
 * bottom edge clears THE LOG's printout strip under it (`LYRIC.O1.p`, place 0.93): it lay across the lower bezel
 * as the lock screen woke (183.7-184.4).
 */
const O1 = {
  l: { whole: [900, 0.5], stack: [470, 0.39], card: [580, 0.45], right: 0.15 },
  p: SEAT_OLD ? { whole: [1040, 0.55], stack: [740, 0.4], card: [770, 0.45], right: 0 } : { whole: [1040, 0.457], stack: [740, 0.305], card: [770, 0.318], right: 0 },
};
const O1_MOVES = { stack: { lead: 0.35, dur: 1.55 }, card: { lead: 0.1, dur: 1.1 } };
/** O3: the chat (size, v): the header to the field at first → after "cancer." the bubbles and the empty strip */
const O3 = { l: { a: [580, 0.45], b: [400, 0.56], right: 0.15 }, p: { a: O1.p.card, b: [720, 0.52], right: 0 } };
/** O3: where the thumb comes to hover after "cancer." (UI points from the empty strip's centre, lift mm): beside
 *  the words, never over them */
const O3_THUMB = { dx: 168, dy: 40, lift: 6 };
/** O3: the push to the strip runs from "cancer." ends over this long (s) */
const O3_PUSH = 2.2;
/** O4: pulling back from the chat while the dots go on (size, v start → end) */
const O4 = { l: { a: [400, 0.56], b: [940, 0.5], right: 0.15 }, p: { a: [720, 0.52], b: [1040, 0.5], right: 0 } };
/** O1 → O3 → O4 is one take: each shot starts where the last one rests (O3.a = O1's card, O4.a = O3.b), with one
 *  roll (ALIGN), so the cuts between them are invisible and the app changes on the screen as it would in your hand */
const ALIGN = 0.75;
const DIM = 0.32;
/** O3–O4: the chat's brightness (lower than the lock screen's so the pearl bubbles' ink doesn't wash out in the bloom) */
const CHAT_BRIGHT = 0.72;
/** O5: the light goes out over this window (s before the end card) */
const DARK = { from: 2.4, to: 0.6 };
/** O5: the screen's brightness as it lies face down (the light that leaks round the edges) */
const LEAK = 1.4;
/** O5: how much of the sheet's relief shows (heroes/mn-phone.ts SHEET; F1 has 1): none here, the sheet stays smooth
 *  as released: the leak's light lies at the sheet's own level and rakes every fold hard (even at 0.25 they read as a
 *  melted, liquid surface in this close) */
const O5_SHEET = 0;
/** O5, 9:16 (sweep 10 round 6; `?mnopen=0` on the URL shows the old framing, with the film's first shot as it was): the
 *  camera stands this much further back along its own line, so the whole phone is in the frame for the last image (both
 *  ends were cut by the frame; 16:9 always showed it whole) */
const O5_BACK_P = 1.4;
const BOOKEND_OLD = typeof location !== 'undefined' && location.search.includes('mnopen=0');
/** O5: the leak's light on the sheets (a lilac point inside the face-down body; no shadows, so it pools round the edges) */
const LEAK_LIGHT = { color: '#B79BFF', power: 9, dist: 7, y: 0.05 };
/** the afternoon behind the curtains, per shot (0 = A's night room): its light in the room (outro-day.ts) */
const DAY = { O1: 1, O3: 1, O4: 0.9, O5: 0.5 };
/** O1: the tap that opens the Health banner: this long before "doctor" (s; the panel grows from the contact), at this share across the banner */
const OPEN_TAP = { lead: 0.04, x: 0.62 };
/** O1–O4: the phone is held up in front of you in bed, as in pre1, v2 and br (the cameras frame its rest pose, so
 *  every framing, the thumb and the tap are the same in the phone's frame) */
const OUT_POSE: PoseName = 'lying';
/** O1–O4: the bedroom window by day behind the phone (one-window.ts, day 1: the curtains drawn, grey daylight through
 *  them), fixed in the room for the whole take, framed in the take's reference camera (O1's card framing, OUT_REF):
 *  16:9 upper left above the read-along, where br had it at night (the hand's side dark); 9:16 behind the phone, its
 *  light in the side strips. `behind` = units behind the camera's target; `at` = the opening's centre in the frame */
const OUT_WINDOW = { l: { behind: 45, at: [-0.5, 0.7] as [number, number] }, p: { behind: 26, at: [0.0, 0.3] as [number, number] } };
const OUT_REF = 'card' as const;
/** the window's brightness per shot (O4 dims with the screen), and its own lens (the self-defocus) */
const OUT_WINDOW_AMT = { O1: 0.85, O3: 0.8, O4: 0.72 };
const OUT_WINDOW_LENS = 0.06;
/** where the read-along sits per shot (fraction of frame height; x and width fractions of the frame width) */
/** O3: the AI doctor's "I'm sorry." / "You have cancer." (the film's payoff) drawn this much larger than the
 *  read-along's sans (16:9 / 9:16); they were 'quiet' (0.72x) beside the screen's small bubbles */
const PAYOFF = { l: 1.7, p: 1.4 };
/** 16:9: the end card's whisper (line 73) in the card's foot, under the credit line (frame fraction from the top) */
const WHISPER_END_L = 0.93;
const WHISPER_OLD = typeof location !== 'undefined' && location.search.includes('mnwhisper=0');
const LYRIC: Record<Shot, { l: LyricLook; p: LyricLook }> = {
  // (O0 carries THE LOG's first line in from the city: the same place as O1, so it doesn't jump on the cut)
  // (16:9 O0–O4: under the window by day, on the dark wall: place 0.64; it was 0.5 on black)
  // (9:16 O0-O1, sweep 10 round 4: above the phone, `SEAT_OLD`'s note)
  O0: { l: { place: 0.64, x: 0.21, width: 0.32 }, p: { place: SEAT_OLD ? 0.93 : 0.07 } },
  O1: { l: { place: 0.64, x: 0.21, width: 0.32 }, p: { place: SEAT_OLD ? 0.93 : 0.07 } },
  // (O3: full size, not 'quiet', and the doctor's lines PAYOFF times larger; 9:16 at O4's height, so the whisper read
  // ahead into O3 doesn't jump or change size on the cut)
  O3: { l: { place: 0.64, x: 0.21, width: 0.32 }, p: { place: SEAT_OLD ? 0.28 : 0.425 } },
  O4: { l: { place: 0.64, x: 0.21, width: 0.32 }, p: { place: 0.28 } },
  O5: { l: { place: 0.82 }, p: { place: 0.8 } },
  // (O6 16:9, sweep 10 round 9: the second whisper, 208.84-209.88, is the only line sung here; at 0.86 its ground darkened
  // the card's credit line "IF ANYONE BUILDS IT, EVERYONE DIES · THE MUSICAL" and its words touched it. `WHISPER_END_L`
  // sets it in the card's foot, under that line. `?mnwhisper=0` = 0.86)
  O6: { l: { place: WHISPER_OLD ? 0.86 : WHISPER_END_L }, p: { place: 0.84 } },
};

// ---------------------------------------------------------------- shots
type Shot = 'O0' | 'O1' | 'O3' | 'O4' | 'O5' | 'O6';
function bounds(T: OutroTimes) {
  return {
    o1: T.another - O1_LEAD,
    o3: T.sorry - O3_LEAD,
    o4: T.here - O4_LEAD,
    o5: T.hereEnd + O5_LAG,
    o6: T.hereEnd + END_CARD_AT,
  };
}
function shotAt(T: OutroTimes, t: number): Shot {
  const b = bounds(T);
  if (t < b.o1) return 'O0';
  if (t < b.o3) return 'O1';
  if (t < b.o4) return 'O3';
  if (t < b.o5) return 'O4';
  if (t < b.o6) return 'O5';
  return 'O6';
}

// ---------------------------------------------------------------- state
interface State {
  T: OutroTimes;
  FT: FinalTimes;
  crowd: Crowd;
  marks: WindowRef[];
  phone: MnPhone;
  day: Afternoon;
  win: NightWindow;
  card: EndCard;
  tJoin: number;
  leak: THREE.PointLight;
}
const ST = new WeakMap<SectionCtx, State>();

const look = (ctx: SectionCtx, t: number): OrbLook => ({ t, breath: orbBreath(ctx.clock, t) * 0.5, spin: t * 0.12 });

const section: CinemaSection = {
  async setup(ctx) {
    const T = outroTimes(ctx);
    const FT = finalTimes(ctx);
    const crowd = await Crowd.create(ctx.cin, {});
    ctx.group.add(crowd.group);
    const marks = cityMarks(crowd, FT, ctx.cin.portrait);
    const phone = await MnPhone.create(ctx.cin, { room: true, hand: true });
    ctx.group.add(phone.group);
    const day = new Afternoon();
    ctx.group.add(day.group);
    const win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
    const card = new EndCard(ctx.cin);
    ctx.group.add(card.group);
    const tJoin = T.nowEnd + JOIN_LAG;
    phone.screen.draw = (c, t) => outroScreen(c, t, T, look(ctx, t), tJoin);
    const leak = new THREE.PointLight(LEAK_LIGHT.color, 0, LEAK_LIGHT.dist, 2);
    ctx.group.add(leak);
    ST.set(ctx, { T, FT, crowd, marks, phone, day, win, card, tJoin, leak });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const s = shotAt(st.T, t);
    if (s !== 'O0' && s !== 'O6') st.phone.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, FT, crowd, phone, day, card } = st;
    const cin = ctx.cin;
    const k = cin.portrait ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    const g = cin.grade;
    crowd.group.visible = shot === 'O0';
    phone.group.visible = shot !== 'O0' && shot !== 'O6';
    card.group.visible = shot === 'O6';
    st.leak.intensity = 0;
    day.update(shot === 'O0' || shot === 'O6' ? 0 : DAY[shot]);
    phone.hand?.setDay(shot === 'O0' || shot === 'O6' ? 0 : DAY[shot]);
    st.win.group.visible = false;
    // O1–O4: the window by day, fixed for the take (placed after phone.update: the pose is set), its light from it
    const lit = (s: 'O1' | 'O3' | 'O4') => {
      const R = O1[k];
      const ref = phoneCamera(cin, phone, { size: R[OUT_REF][0], v: R[OUT_REF][1], fov: 30, right: R.right, align: ALIGN });
      st.win.place(ref.pos, ref.target, ref.fov, cin.W / cin.H, cin.portrait, OUT_WINDOW[k]);
      st.win.update({ t, amt: OUT_WINDOW_AMT[s], day: 1, aperture: OUT_WINDOW_LENS });
      day.update(DAY[s], { curtain: false, from: st.win.center() });
    };

    if (shot === 'O0') {
      cityShotF5(cin, crowd, t, ...f5Span(FT));
      cityUpdate(cin, crowd, ctx.clock, FT, t);
      cin.scene.background = new THREE.Color(0, 0, 0);
      Object.assign(g, { bloom: 0.42, halation: 0.26, grain: 0.055, vignette: 0.45, contrast: 1.08, saturation: 0.7 });
      return;
    }
    if (shot === 'O6') {
      card.update(cin, t, b.o6, T.end);
      Object.assign(g, { grain: 0.05, vignette: 0.45, bloom: 0.12, halation: 0.1, aberration: 0.25 });
      return;
    }

    cin.scene.background = new THREE.Color('#030205');
    Object.assign(g, { ...ROOM_GRADE, lift: [...ROOM_GRADE.lift] as [number, number, number] });
    g.saturation = 0.8;

    if (shot === 'O1') {
      const on = smooth(seg(t, b.o1, b.o1 + WAKE));
      // the thumb opens the Health banner on "doctor" (sweep 9: the app opened by itself), back to its rest, then taps Join
      const tOpen = st.T.doctor - OPEN_TAP.lead;
      const thumb =
        t < (tOpen + st.tJoin) / 2
          ? phone.tapAt(t, [{ x: OPEN_FROM.x + OPEN_FROM.w * OPEN_TAP.x, y: OPEN_FROM.y + OPEN_FROM.h / 2, t: tOpen }], GRIP.rest, { back: 0.55 })
          : phone.tapAt(t, [{ x: JOIN.x + JOIN.w / 2, y: JOIN.y + JOIN.h / 2, t: st.tJoin }], GRIP.rest);
      phone.update(t, { pose: OUT_POSE, on, thumb, taps: [tOpen, st.tJoin], roomWindow: false, backdrop: 0 });
      const C = O1[k];
      // two moves, each from rest to rest, so the camera holds between them instead of flowing through them
      const M = O1_MOVES;
      const m1 = minJerk(seg(t, T.passes - M.stack.lead, T.passes - M.stack.lead + M.stack.dur));
      const m2 = minJerk(seg(t, T.doctor - M.card.lead, T.doctor - M.card.lead + M.card.dur));
      const [a, z, m] = m2 > 0 ? [C.stack, C.card, m2] : [C.whole, C.stack, m1];
      const size = Math.exp(lerp(Math.log(a[0]), Math.log(z[0]), m));
      phoneShot(cin, phone, { size, v: lerp(a[1], z[1], m), fov: 30, right: C.right, align: ALIGN, t });
      lit('O1');
    } else if (shot === 'O3') {
      // after "cancer." the thumb comes up over the empty suggestion strip and hovers: nothing to tap
      const sc = stripCenter();
      const come = smooth(seg(t, T.cancerEnd + 0.5, T.cancerEnd + 1.6));
      // it hovers just right of and below the words, so "No suggestions" stays in plain sight (O3_THUMB)
      const thumb = { x: lerp(340, sc.x + O3_THUMB.dx, come), y: lerp(760, sc.y + O3_THUMB.dy, come), lift: lerp(10, O3_THUMB.lift, come) + (0.5 * Math.sin(t * 1.3) + 0.3 * Math.sin(t * 2.7 + 1.1)) * come };
      phone.update(t, { pose: OUT_POSE, thumb, bright: CHAT_BRIGHT, roomWindow: false, backdrop: 0 });
      const C = O3[k];
      // (9:16 since sweep 10 round 4: the push is longer on screen, from the lower phone to the keyboard's strip, so it takes
      // the even minimum-jerk ease: peak 15 px a frame; the cubic's middle ran at 24)
      const u = (cin.portrait && !SEAT_OLD ? minJerk : easeInOutCubic)(seg(t, T.cancerEnd, T.cancerEnd + O3_PUSH));
      phoneShot(cin, phone, { size: lerp(C.a[0], C.b[0], u), v: lerp(C.a[1], C.b[1], u), fov: 30, right: C.right, align: ALIGN, t });
      lit('O3');
    } else if (shot === 'O4') {
      const bright = lerp(CHAT_BRIGHT, DIM, smooth(seg(t, T.hereEnd + 0.3, T.hereEnd + 1.2)));
      phone.update(t, { pose: OUT_POSE, bright, rest: GRIP.rest, roomWindow: false, backdrop: 0 });
      const C = O4[k];
      const u = easeInOutCubic(seg(t, b.o4, b.o5));
      phoneShot(cin, phone, { size: lerp(C.a[0], C.b[0], u), v: lerp(C.a[1], C.b[1], u), fov: 30, right: C.right, align: ALIGN, t });
      lit('O4');
    } else {
      const bright = LEAK * (1 - smooth(seg(t, b.o6 - DARK.from, b.o6 - DARK.to)));
      phone.update(t, { pose: 'faceDown', on: 1, bright, hand: 0, sheet: O5_SHEET });
      st.leak.position.copy(phone.screenPoint(0.5, 0.5)).setY(LEAK_LIGHT.y);
      st.leak.intensity = LEAK_LIGHT.power * (bright / LEAK);
      const f = phone.framing('faceDown');
      const u = easeInOutCubic(seg(t, b.o5, b.o6));
      const from = cin.portrait && !BOOKEND_OLD ? f.target.clone().add(f.pos.clone().sub(f.target).multiplyScalar(O5_BACK_P)) : f.pos;
      const pos = from.clone().lerp(f.target, 0.12 * u);
      cin.shot(pos, f.target, { fov: f.fov, focus: pos.distanceTo(f.target), aperture: f.aperture });
      g.fade = smooth(seg(t, b.o6 - 0.5, b.o6));
    }
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st || shotAt(st.T, t) !== 'O0') return;
    drawCityHud(ctx.cin, st.crowd, st.marks, st.FT, t, f5Span(st.FT)[1]);
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    if (!st) return { ...VOICES };
    // the spot of the shot the newest line is sung in, once the older line has all but faded (lyric-spot.ts)
    const shot = shotAt(st.T, spotTime(ctx.clock.lines, t, Object.values(bounds(st.T))));
    const L = LYRIC[shot];
    const P = ctx.cin.portrait;
    const voices = shot === 'O3' ? { ...VOICES.voices, duet: { ...VOICES.voices?.duet, scale: PAYOFF[P ? 'p' : 'l'] } } : VOICES.voices;
    return { ...VOICES, ...(P ? L.p : L.l), voices };
  },
};
export default section;
