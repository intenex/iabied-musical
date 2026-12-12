import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, lerp } from '../../../kit/anim.ts';
import { MnPhone, ROOM_GRADE, UI, type PoseName } from '../../../heroes/mn-phone.ts';
import { GRIP } from '../../../heroes/mn-hand.ts';
import { orbBreath } from '../../../heroes/mn-orb.ts';
import { aviationPulse } from '../../../heroes/mn-chorus.ts';
import { NightWindow } from './one-window.ts';
import { caption } from '../../../heroes/mn-ui.ts';
import { VOICES } from '../look.ts';
import { PRE1 } from '../copy.ts';
import { pre1Times, type Pre1Times } from './pre1-time.ts';
import { chatScreen, fileScreen, chipCentre, chatTaps, FILE_OLD } from './pre1-screens.ts';
import { Deck, DECK_SHAPE, type DeckShape } from './pre1-deck.ts';

/**
 * PRE1 · ≈43.3 → 51.1 · "A FILE ON WHO YOU ARE" (builder B). "Tell me what
 * you need (I know) / Tell me what you want (I know) / I've read everything
 * you've written / Got a file on who you are"
 * Storyboard: docs/storyboard-11.md (PRE1). Book: Ch. 8 (Sable "has the spare
 * capacity to pay attention to, build a small file on, and decide how to
 * manipulate … every individual human being on Earth"; it learned from "huge
 * swaths of internet text"). Screens: pre1-screens.ts. The deck: pre1-deck.ts.
 *
 * Shots (chosen by frame time; hits keyed to sung words, pre1-time.ts):
 *   P1 CHAT  start → "I've"      your phone, close: Sable-mini's bubble asks; before you've typed a letter
 *                                the keyboard already offers your answer ("someone who listens"), and on
 *                                "(I know)" it ghosts into the field by itself; "Tell me what you want": it's
 *                                right again ("to matter to someone"); on the second "(I know)" your thumb
 *                                taps it: sent, read at once
 *   P2 DECK  "I've" → "Got"      everything you've written springs up out of the glass, card after card
 *                                (old texts, notes, posts, searches, drafts), fanning over like a sprung deck;
 *                                caption: IT WAS TRAINED ON MOST OF WHAT PEOPLE HAVE WRITTEN ONLINE
 *   P3 FILE  "Got" → end         the file opens: YOU (a silhouette, no face), "sleeps badly · lonely on
 *                                Sundays · trusts: Sable-mini" typing in on "file", "who", "you"; on "are" it
 *                                shrinks into one tile of a wall of everyone's files; caption: NOW IT KEEPS A
 *                                SMALL FILE ON EVERY PERSON ON EARTH
 * The room (sweep 7): the phone is held up in front of you in bed ('lying', as in the intro and ONE), the bedroom
 * window across the room behind it, far out of focus (one-window.ts), fixed in the world where PRE1_WINDOW frames it
 * in P1's end camera; P3 sees the same window from its own camera (it was a phone on black). P2 looks across the room,
 * away from the window: the window is out of its frame (A's soft bokeh, as before).
 * Words: copy.ts PRE1. Edit map: ../EDIT.md (B · PRE1 + CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** P1: how much of the frame the phone fills, where on the screen the camera aims (0..1 down), and (16:9) how far
 *  right of centre the phone sits so the read-along has the left of the frame */
const P1_CAM = { l: { fill: 1.02, v: 0.6, shift: 0.42, fov: 24 }, p: { fill: 0.74, v: 0.43, shift: 0, fov: 30 } };
/** P1: a slow push toward the keyboard over the shot (fraction of the distance), on a gentle arc round the phone
 *  (degrees about its up axis, from +ARC/2 to -ARC/2: the camera drifts from the thumb's side toward the window's, so
 *  the window's lights slide slowly behind the phone; one eased move) */
const P1_PUSH = 0.1;
const P1_ARC = 5;
/** P2: the camera beside the phone (offset in the screen's frame: right, up, out), aimed this far out of the glass and
 *  to its side; `focus` = the point it focuses on (right, up, out: the cards in mid-flight), `aperture` its blur */
const P2_CAM = {
  l: { off: V(1.9, -1.0, 3.6), aim: 1.1, side: -0.9, fov: 40, focus: V(-1.5, 0.3, 1.4), aperture: 0.011 },
  p: { off: V(1.1, -1.3, 4.6), aim: 1.4, side: -0.45, fov: 50, focus: V(-0.9, 1.0, 1.4), aperture: 0.018 },
};
/** P2: cards launch from "I've" (minus this) at this spacing; how much of "I've read everything" they span */
const DECK_LEAD = 0.08;
/** P2, THE WORDS IN LAYERS (sweep 10 round 6; `?mnpre=0` on the URL shows the old ones). Two things stacked words on
 *  words in 9:16 at 47.0-48.6: the echo "(I know)" dropped under the NEXT line, so the screen read "I've read everything
 *  you've written / I know"; and the highest cards of the fan drifted up behind the caption and the read-along, three
 *  layers of type. Now the echo stays under its own lead ("Tell me what you want" holds dimmed until the echo ends, the
 *  lyric kit's `echoWithLead`, as ch1's "(mini)"), both aspects; and the 9:16 fan tops out under the caption (`rise` 0.54,
 *  `fan` 0.72: a card's climb is rise ± fan/2, so the highest is 0.9 of the default path; it was 1.45) */
const PRE_OLD = typeof location !== 'undefined' && location.search.includes('mnpre=0');
/** P2: the fan's shape per aspect (pre1-deck.ts DeckShape): in 16:9 it sweeps wide across the frame from the phone at
 *  the right and the cards grow as they come (the default fan left the frame's left half empty: the r2 "half-empty
 *  shot" at 47-49 s); 9:16 a narrower, lower fan that stays inside the frame and under the caption (the default
 *  streamed off the left edge and up under the caption, 47.6-48.6); in 9:16 the cards lean less and each later card
 *  flies a little nearer (`lean`, `stagger`): in the narrow fan two cards cut through each other (48.1-48.6) */
const DECK_SHAPE_P2: Record<'l' | 'p', DeckShape> = { l: { spread: 1.9, rise: 0.18, grow: 0.4, lean: 0.16, stagger: 0.03, fan: 1.0, upright: true }, p: PRE_OLD ? { ...DECK_SHAPE, spread: 0.7, rise: 0.7, grow: 0.1, lean: 0.12, stagger: 0.03, fan: 1.5, upright: true } : { ...DECK_SHAPE, spread: 0.7, rise: 0.54, grow: 0.1, lean: 0.12, stagger: 0.03, fan: 0.72, upright: true } };
/** P3: the screen framing and the push toward the card's lines (9:16 `v` 0.38: the phone sits about 70 px lower than it
 *  did at 0.43, so its top stays under the caption through the push) */
const P3_CAM = { l: { fill: 1.0, v: 0.5, shift: 0.42, fov: 24 }, p: { fill: 0.74, v: FILE_OLD ? 0.43 : 0.38, shift: 0, fov: 30 } };
const P3_PUSH = 0.16;
/** P3: the same kind of arc, the other way (degrees, over the push in and the ease back) */
const P3_ARC = 4;
/** read-along placement (fraction of frame height; 16:9 / 9:16): ONE spot for all three shots, since lines are read
 *  ahead across both cuts and "(I know)" spans the first (each shot had its own: the lines jumped on the cuts). 16:9
 *  low on the left (the phone at the right); 9:16 in the top band above the caption, low enough that an older line
 *  rising above the newest stays in frame (at 0.065 it rose off the top edge) */
/** sweep 10 round 8: 9:16 0.1 (0.088): with three rows up (lead, echo, next line, 47.0-47.6) the dimmed lead stood
 *  26 px under the frame's top edge; 23 px lower it keeps about 50 px, and the third row stays clear of the caption.
 *  `?mnpretop=0` shows 0.088 */
const PRE1_SPOT = { l: 0.86, p: typeof location !== 'undefined' && location.search.includes('mnpretop=0') ? 0.088 : 0.1 };
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = { P1: PRE1_SPOT, P2: PRE1_SPOT, P3: PRE1_SPOT };
/** captions (HUD design units): top band, under the read-along in 9:16; size factor for A's caption() */
const CAPTION = { l: { y: 64, w: 760, h: 92, k: 2.0, x: 0.5 }, p: { y: 236, w: 900, h: 140, k: 2.4, x: 0.5 } };
/** P3's caption, "NOW IT KEEPS A SMALL FILE ON EVERY PERSON ON EARTH" (sweep 10 round 3): it comes in on "file" (`lead` s
 *  before the word, over `fade` s; it came on "are" and was up for 0.6 s), and it has a clear place: 16:9 on the room left
 *  of the phone (`x` = its centre, fraction of the frame's width; centred, its right end lay on the phone's top), 9:16 in
 *  the gap between the read-along and the phone's top (at CAPTION's y it lay across the status bar) */
const EVERYONE_CAP = { lead: 0.1, fade: 0.4, l: { ...CAPTION.l, x: 0.355 }, p: { ...CAPTION.p, y: 186, h: 124 } };
/** 16:9: the read-along's x (the phone sits right of centre in P1 and P3, the words on the left) */
const LYRIC_X = 0.27;
/** the screen's brightness in these close shots (a white bubble at full brightness blooms out) */
const BRIGHT = 0.78;
/** where the thumb waits (A's default: beside the right edge, off the glass) */
const THUMB_REST = GRIP.rest;
/** the phone's pose: P1 and P3 held up in front of you in bed, the window behind it (the intro's and ONE's pose); P2
 *  keeps 'held' (its camera sits beside the phone, looking across the room, away from the window: the deck's fan and
 *  framing were designed on that pose, and cin.shot's world-up would roll them on 'lying') */
const POSE: PoseName = 'lying';
const P2_POSE: PoseName = 'held';
/** the bedroom window (one-window.ts), placed once for the section: framed in P1's END camera per aspect (`behind` =
 *  units behind that camera's target; `at` = the opening's centre in that frame, -1..1 of the half-frame); its
 *  self-defocus aperture and brightness; P2's camera-facing bokeh (where the window is out of its frame) */
const PRE1_WINDOW = { l: { behind: 38, at: [-0.5, 0.54] as [number, number] }, p: { behind: 38, at: [0.0, 0.42] as [number, number] } };
const PRE1_WINDOW_LENS = 0.06;
const PRE1_WINDOW_AMT = 0.8;
const P2_BACKDROP = 0;
/** P2's look across the room: the same night outside, a window behind the cards (framed in the shot's end camera) */
const P2_WINDOW = { l: { behind: 30, at: [-0.28, 0.42] as [number, number] }, p: { behind: 30, at: [-0.05, 0.5] as [number, number] } };
const P2_WINDOW_LENS = 0.05;

type Shot = 'P1' | 'P2' | 'P3';
function bounds(T: Pre1Times) {
  return { p2: T.read0 - 0.1, p3: T.file0 - 0.1 };
}
function shotAt(T: Pre1Times, t: number): Shot {
  const b = bounds(T);
  if (t < b.p2) return 'P1';
  if (t < b.p3) return 'P2';
  return 'P3';
}

interface State {
  T: Pre1Times;
  phone: MnPhone;
  deck: Deck;
  win: NightWindow;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = pre1Times(ctx);
    const phone = await MnPhone.create(ctx.cin, {});
    ctx.group.add(phone.group);
    const deck = new Deck(PRE1.deck);
    ctx.group.add(deck.group);
    const win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
    ST.set(ctx, { T, phone, deck, win });
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const shot = shotAt(st.T, t);
    st.phone.screen.draw = shot === 'P3' ? (c, tt) => fileScreen(c, tt, st.T) : (c, tt) => chatScreen(c, tt, st.T);
    st.phone.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, phone, deck, win } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    cin.scene.background = new THREE.Color(0, 0, 0);
    // the thumb taps each answer's chip (chatTaps), back at its rest between them
    const [tTap1, tTap] = chatTaps(T);
    const chip = chipCentre();
    const tNow = t < (tTap1 + tTap) / 2 ? tTap1 : tTap;
    const thumb = shot === 'P1' && t > tNow - 0.7 ? phone.tapAt(t, [{ x: chip.x, y: chip.y, t: tNow }], THUMB_REST) : null;
    // P1/P3: the room's own window and A's bokeh are off (the NightWindow draws the window, defocused); P2 as released
    phone.update(t, { pose: shot === 'P2' ? P2_POSE : POSE, thumb, taps: [tTap1, tTap], rest: THUMB_REST, shake: 0.004, bright: BRIGHT, backdrop: shot === 'P2' ? P2_BACKDROP : 0, roomWindow: false, room: shot === 'P2' ? 0 : undefined });

    let pos: THREE.Vector3;
    let tgt: THREE.Vector3;
    let fov: number;
    let focus: number;
    let aperture: number;
    // the camera frames the phone's rest pose (it holds still; the phone floats and buzzes in the hand)
    const n = phone.restNormal();
    const up = phone.restUp();
    const right = new THREE.Vector3().crossVectors(up, n).normalize();
    /** swing the camera round the target about the phone's up axis (degrees; + toward the phone's right) */
    const arc = (pos: THREE.Vector3, tgt: THREE.Vector3, deg: number) => pos.clone().sub(tgt).applyAxisAngle(up, THREE.MathUtils.degToRad(deg)).add(tgt);
    const p1Cam = (u: number) => {
      const C = P1_CAM[k];
      const F = phone.framing('screen', { fill: C.fill, v: C.v, fov: C.fov });
      const d = F.pos.distanceTo(F.target);
      const sh = right.clone().multiplyScalar(-C.shift * d * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)) * (cin.W / cin.H));
      const tgt = F.target.clone().add(sh);
      const pos = F.pos.clone().addScaledVector(n, -d * P1_PUSH * u).add(sh);
      return { pos: arc(pos, tgt, P1_ARC * (0.5 - u)), tgt, fov: F.fov };
    };
    // the window: one place in the room for all three shots (framed in P1's end camera)
    const ref = p1Cam(1);
    win.place(ref.pos, ref.tgt, ref.fov, cin.W / cin.H, P, PRE1_WINDOW[k]);
    if (shot === 'P2') {
      const C = P2_CAM[k];
      const S = phone.restPoint(0.5, 0.55);
      const end = S.clone().addScaledVector(right, C.off.x - 0.2).addScaledVector(up, C.off.y).addScaledVector(n, C.off.z + 0.4);
      win.place(end, S.clone().addScaledVector(n, C.aim + 0.3).addScaledVector(right, C.side), C.fov, cin.W / cin.H, P, P2_WINDOW[k]);
    }
    if (shot === 'P1') {
      const c = p1Cam(smooth(seg(t, T.start, b.p2)));
      pos = c.pos;
      tgt = c.tgt;
      fov = c.fov;
      focus = pos.distanceTo(phone.ptToWorld(UI.w / 2, UI.h * 0.66));
      aperture = 0.012;
    } else if (shot === 'P2') {
      const C = P2_CAM[k];
      const S = phone.restPoint(0.5, 0.55);
      pos = S.clone().addScaledVector(right, C.off.x).addScaledVector(up, C.off.y).addScaledVector(n, C.off.z);
      const u = smooth(seg(t, b.p2, b.p3));
      pos.addScaledVector(n, 0.4 * u).addScaledVector(right, -0.2 * u);
      tgt = S.clone().addScaledVector(n, C.aim + 0.3 * u).addScaledVector(right, C.side);
      fov = C.fov;
      // focus on the cards in mid-flight (about 1.4 units out of the glass, drifting left)
      focus = pos.distanceTo(S.clone().addScaledVector(n, C.focus.z).addScaledVector(up, C.focus.y).addScaledVector(right, C.focus.x));
      aperture = C.aperture;
      const step = Math.max(0.05, (T.written - T.read0) / Math.max(1, deck.count - 2));
      deck.update(t, { origin: phone.screenPoint(0.5, 0.62).addScaledVector(phone.screenNormal(), 0.01), n: phone.screenNormal(), up: phone.screenUp(), right: new THREE.Vector3().crossVectors(phone.screenUp(), phone.screenNormal()).normalize() }, T.read0 - DECK_LEAD, step, pos, undefined, DECK_SHAPE_P2[k]);
    } else {
      const C = P3_CAM[k];
      const F = phone.framing('screen', { fill: C.fill, v: C.v, fov: C.fov });
      const d = F.pos.distanceTo(F.target);
      // push in toward the lines as they type, then ease back out as the card joins the wall on "are"
      // the push turns back as the card starts to shrink (on "you"; it was "are")
      const turn = FILE_OLD ? T.are : T.you;
      const push = P3_PUSH * smooth(seg(t, b.p3, turn)) * (1 - 0.8 * smooth(seg(t, turn, T.end)));
      const sh = right.clone().multiplyScalar(-C.shift * d * Math.tan(THREE.MathUtils.degToRad(C.fov / 2)) * (cin.W / cin.H));
      tgt = F.target.clone().add(sh);
      pos = arc(F.pos.clone().addScaledVector(n, -d * push).add(sh), tgt, P3_ARC * (smooth(seg(t, b.p3, T.end)) - 0.5));
      fov = F.fov;
      focus = pos.distanceTo(F.target);
      aperture = 0.012;
    }
    deck.group.visible = shot === 'P2';
    cin.shot(pos, tgt, { fov, focus, aperture });
    win.update({ t, amt: PRE1_WINDOW_AMT, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: shot === 'P2' ? P2_WINDOW_LENS : PRE1_WINDOW_LENS });
    Object.assign(cin.grade, ROOM_GRADE);
    cin.grade.bloom = 0.4 + 0.06 * ctx.clock.audio.kickP(t, 0.2);
    void lerp;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    const C = shot === 'P3' && !FILE_OLD ? EVERYONE_CAP[P ? 'p' : 'l'] : CAPTION[P ? 'p' : 'l'];
    const draw = (text: string, k: number, id: string) => {
      if (k <= 0) return;
      const c = cin.hud;
      c.save();
      c.scale(C.k, C.k);
      const w = C.w / C.k;
      const h = C.h / C.k;
      caption(c, { x: (cin.W * C.x - C.w / 2) / C.k, y: C.y / C.k, w, h }, text, { k, id });
      c.restore();
      void h;
    };
    if (shot === 'P2') draw(PRE1.trained, smooth(seg(t, T.read0, T.read0 + 0.45)), 'mini/pre1/trained');
    if (shot === 'P3') draw(PRE1.everyone, FILE_OLD ? smooth(seg(t, T.are - 0.1, T.are + 0.35)) : smooth(seg(t, T.file - EVERYONE_CAP.lead, T.file - EVERYONE_CAP.lead + EVERYONE_CAP.fade)), 'mini/pre1/everyone');
  },

  shutter: (ctx, t) => {
    const st = ST.get(ctx);
    return st && shotAt(st.T, t) === 'P2' ? 0.22 : 0.5;
  },
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...VOICES };
    const shot = shotAt(st.T, t);
    const lp = LYRIC_PLACE[shot];
    // lines and echoes overlap in the song: each echo stays under its own lead, and the pair rises clear as the next line
    // takes the spot (PRE_OLD: clearFirst, where the echo dropped under the next line)
    return { ...VOICES, ...(PRE_OLD ? { clearFirst: true } : { echoWithLead: true }), place: P ? lp.p : lp.l, x: P ? 0.5 : LYRIC_X, width: P ? undefined : 0.42 };
  },
};
export default section;
