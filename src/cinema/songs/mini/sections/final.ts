import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { spotTime } from './lyric-spot.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { CHORUS } from '../look.ts';
import { Crowd, aviationPulse, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { MnPhone, ROOM_GRADE, type PoseName } from '../../../heroes/mn-phone.ts';
import { orbBreath, type OrbLook } from '../../../heroes/mn-orb.ts';
import { typedKeys, type SuggestLayout } from '../../../heroes/mn-ui.ts';
import { SHARED } from '../copy.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';
import { cityShotF2, cityShotF5, cityUpdate, cityMarks, drawCityHud, f5Span, F5_LEAD } from './final-city.ts';
import { CHIP_CPS, idleScreen, toolScreen, chipScreen } from './final-screens.ts';
import { phoneShot, phoneCamera } from './final-lens.ts';
import { NightWindow } from './one-window.ts';

/**
 * FINAL · ≈166.22 → ≈181.78 (the outro's bar) · THE HOOK, SLOWED AND HAUNTED (builder E). After the bridge's
 * grief the friendly product is still here, smaller now; the city of phones has fewer windows lit (one in ten
 * gone); and on the last word every phone left taps the same chip at once, "AIs are just tools ✓", and the
 * city goes quiet. Storyboard: docs/storyboard-11.md › FINAL. Book: Ch. 8, "Everyone knows that AIs are just
 * tools" (the complacency that is Sable's cover) and the aftermath (ten percent dead).
 *
 * Shots (chosen by frame time; word times from final-time.ts):
 *   F1 ALONE   start → "I'm here for you"     your phone face-up on the dark sheets, from above: the orb small on
 *                                            its screen, its idle line; a slow push down toward it
 *   F2 CITY    → 2nd "Sable-mini"             B's crowd of phones from the rooftops, fewer windows lit, a slow drift
 *   F3 TOOL    → "Everybody"                  the phone in your hand: on "tool" a wrench badge snaps onto the orb
 *   F4 CHIP    → "AIs"                        close on the keyboard: "AI involvement: none" types in, the chip
 *                                            offers "AIs are just tools ✓", your thumb comes to it
 *   F5 TAP     → end (and on in outro O0)     high over the city: on "tools" every lit window taps at once (the
 *                                            chip's green ✓ everywhere); the toast; then the lights go out
 * Words: copy.ts FINAL (+ SHARED.chorusChip). City: final-city.ts. Screens: final-screens.ts. Edit map: ../EDIT.md (E).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** cuts: each shot starts this long before its line's first word (s) */
const LEAD = { f2: 0.12, f3: 0.33, f4: 0.2, f5: F5_LEAD };
/**
 * F1: a crane up and in, from low across the sheets (the phone face up in its own pool of light on the fabric) to
 * over the screen (the orb, small now, and its idle line) (camera a → b, aim ta → tb; world units = 10 cm)
 */
const F1 = {
  l: { a: V(2.1, 0.62, 3.3), b: V(0.75, 1.62, 1.95), ta: V(-0.25, 0.2, -0.7), tb: V(0, 0, 0.52), fov: 34 },
  p: { a: V(1.9, 0.8, 3.9), b: V(0.7, 2.2, 2.45), ta: V(-0.2, 0.25, -0.8), tb: V(0, 0, 0.42), fov: 50 },
};
/** F1: the screen's brightness (the light that spills on the sheets) */
const F1_BRIGHT = 1.6;
/** F1: the screen's light spilling onto the sheets (a lilac point just above the glass): colour, strength, reach */
const SPILL = { color: '#B79BFF', power: 7, dist: 9, lift: 0.35 };
/** F3: the phone in your hand, close on the orb (visible screen height in pt start → end; the screen point it centres) */
// (16:9 a little wider than it was, so the hand round the phone reads as a hand, not fingertip blobs at the edge)
const F3 = { l: { size: [880, 740], v: 0.47 }, p: { size: [820, 700], v: 0.47 } };
/** F3 (sweep 7): the phone held up in bed (F3_POSE 'lying', as ONE and the chorus's CHIP: phoneShot frames the rest
 *  pose, so the framing and the thumb are the same in the phone's frame), with the bedroom window across the room
 *  behind it at night, far out of focus (one-window.ts), framed in F3's END camera: 16:9 left of the phone, the hand's
 *  side dark (`behind` units behind the camera's target, `at` the opening's centre in the frame); 9:16 behind the
 *  phone, its lights in the side strips. F4 (the close on the keyboard) keeps 'held' on black: an insert.
 *  AMT its brightness (the city has lost windows: dimmer than the chorus), LENS its self-defocus */
const F3_POSE: PoseName = 'lying';
const F3_WINDOW = { l: { behind: 45, at: [-0.66, 0.25] as [number, number] }, p: { behind: 26, at: [0.0, 0.3] as [number, number] } };
const F3_WINDOW_AMT = 0.55;
const F3_WINDOW_LENS = 0.06;
/** F4: where the thumb comes to hover before the tap (the chip's right end; pt below its middle; lift mm) */
const F4_THUMB = { along: 0.95, below: 18, lift: 5 };
/** F4: close on the field and the chip (visible screen height in pt start → end; the screen point it centres) */
// (9:16 centres a little lower on the screen, so the orb's icon is out of the frame's top and the read-along has
// the dark band above the field: F3_F4_SPOT)
const F4 = { l: { size: [380, 300], v: 0.6 }, p: { size: [800, 720], v: 0.69 } };
/** desaturation carried from the bridge (1 = full colour), per shot */
const SAT = { F1: 0.55, F2: 0.62, F3: 0.7, F4: 0.75, F5: 0.7 };
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
/** F3 and F4 share one spot, since "Everybody knows…" is read ahead (lyric-spot.ts) across the cut between them: high,
 *  on the dark screen above the orb (F3) and above the field (F4). (F3 sat low: the line faded in there as a smear
 *  and jumped to the top on the cut.) 16:9 0.165 (was 0.13): F3 opens with the status bar in view, and at 0.13 "I'M"
 *  sat ~15 px under "2:14 AM" (175.8); keep it above F4's field (its top ~0.26 of the frame, 178.2). */
const F3_F4_SPOT = { l: 0.165, p: 0.15 };
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  // (16:9 at F2's height: "in your pocket" is still leaving at the cut to F2 and jumped up 30 px on it)
  F1: { l: 0.86, p: 0.84 },
  F2: { l: 0.86, p: 0.84 },
  F3: F3_F4_SPOT,
  F4: F3_F4_SPOT,
  F5: { l: 0.86, p: 0.84 },
};

// ---------------------------------------------------------------- shots
type Shot = 'F1' | 'F2' | 'F3' | 'F4' | 'F5';
function bounds(T: FinalTimes) {
  return { f2: T.here - LEAD.f2, f3: T.sable2 - LEAD.f3, f4: T.every - LEAD.f4, f5: T.ais - LEAD.f5 };
}
function shotAt(T: FinalTimes, t: number): Shot {
  const b = bounds(T);
  if (t < b.f2) return 'F1';
  if (t < b.f3) return 'F2';
  if (t < b.f4) return 'F3';
  if (t < b.f5) return 'F4';
  return 'F5';
}

// ---------------------------------------------------------------- state
interface State {
  T: FinalTimes;
  crowd: Crowd;
  phone: MnPhone;
  /** the windows that get a HUD ✓ in F5 */
  marks: WindowRef[];
  /** the chip's layout from the last F4 screen draw (the thumb aims at it) */
  chip?: SuggestLayout;
  /** F1: the screen's spill on the sheets */
  spill: THREE.PointLight;
  /** F3: the bedroom window behind the phone */
  win: NightWindow;
}
const ST = new WeakMap<SectionCtx, State>();

const look = (ctx: SectionCtx, t: number): OrbLook => ({ t, breath: orbBreath(ctx.clock, t) * 0.7, spin: t * 0.15 });

const section: CinemaSection = {
  async setup(ctx) {
    const T = finalTimes(ctx);
    const crowd = await Crowd.create(ctx.cin, {});
    ctx.group.add(crowd.group);
    const phone = await MnPhone.create(ctx.cin, { room: true, hand: true });
    ctx.group.add(phone.group);
    const marks = cityMarks(crowd, T, ctx.cin.portrait);
    const spill = new THREE.PointLight(SPILL.color, 0, SPILL.dist, 2);
    ctx.group.add(spill);
    const win = new NightWindow(ctx.cin);
    ctx.group.add(win.group);
    const st: State = { T, crowd, phone, marks, spill, win };
    phone.screen.draw = (c, t) => {
      const s = shotAt(T, t);
      if (s === 'F1') idleScreen(c, t, look(ctx, t));
      else if (s === 'F3') toolScreen(c, t, T, look(ctx, t));
      else if (s === 'F4') st.chip = chipScreen(c, t, T, look(ctx, t));
    };
    ST.set(ctx, st);
  },

  prepare(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const s = shotAt(st.T, t);
    if (s === 'F1' || s === 'F3' || s === 'F4') st.phone.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { T, crowd, phone } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const k = P ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    const inCity = shot === 'F2' || shot === 'F5';
    crowd.group.visible = inCity;
    phone.group.visible = !inCity;
    st.spill.intensity = shot === 'F1' ? SPILL.power : 0;
    st.win.group.visible = false;
    const g = cin.grade;

    if (inCity) {
      if (shot === 'F2') cityShotF2(cin, crowd, t, b.f2, b.f3);
      else cityShotF5(cin, crowd, t, ...f5Span(T));
      cityUpdate(cin, crowd, ctx.clock, T, t);
      cin.scene.background = new THREE.Color(0, 0, 0);
      g.bloom = 0.42;
      g.halation = 0.26;
      g.grain = 0.055;
      g.vignette = 0.45;
      g.contrast = 1.08;
      // the tap: a soft green lift as every window flashes
      const flash = shot === 'F5' ? Math.exp(-Math.max(0, t - T.tools) / 0.35) * (t >= T.tools ? 1 : 0) : 0;
      g.bloom += 0.35 * flash;
    } else {
      if (shot === 'F1') {
        phone.update(t, { pose: 'sheets', on: 1, bright: F1_BRIGHT, hand: 0 });
        const C = F1[k];
        const u = easeInOutCubic(seg(t, T.start, b.f2));
        const pos = C.a.clone().lerp(C.b, u);
        const tgt = C.ta.clone().lerp(C.tb, u);
        const ph = phone.screenPoint(0.5, 0.5);
        st.spill.position.copy(phone.screenPoint(0.5, 0.45)).addScaledVector(phone.screenNormal(), SPILL.lift);
        const dbg = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('mnef1') : null;
        if (dbg) {
          const q = dbg.split(',').map(Number);
          pos.set(q[0], q[1], q[2]);
          tgt.set(q[3], q[4], q[5]);
        }
        cin.shot(pos, tgt, { fov: dbg ? Number(dbg.split(',')[6]) : C.fov, focus: pos.distanceTo(ph), aperture: 0.06 });
      } else if (shot === 'F3') {
        phone.update(t, { pose: F3_POSE, rest: { x: 330, y: 720, lift: 9 }, roomWindow: false, backdrop: 0 });
        const C = F3[k];
        const u = easeInOutCubic(seg(t, b.f3, b.f4));
        phoneShot(cin, phone, { v: C.v, size: lerp(C.size[0], C.size[1], u), fov: 30, align: 0.8, t });
        // the window, fixed for the shot, framed in its end camera (placed after phone.update: the pose is set)
        const E = phoneCamera(cin, phone, { v: C.v, size: C.size[1], fov: 30, align: 0.8 });
        st.win.place(E.pos, E.target, E.fov, cin.W / cin.H, P, F3_WINDOW[k]);
        st.win.update({ t, amt: F3_WINDOW_AMT, breath: orbBreath(ctx.clock, t), aviation: aviationPulse(t), aperture: F3_WINDOW_LENS });
      } else {
        // F4: the thumb comes to the chip and hovers (the tap is on "tools", in F5)
        const L = st.chip;
        // it hovers over the chip's right end (F4_THUMB: a share of the chip's width, pt below its middle), so the
        // words "AIs are just tools" stay readable up to the cut (it covered half of them)
        const cx = L ? L.chip.x + L.chip.w * F4_THUMB.along : 195;
        const cy = L ? L.chip.y + L.chip.h / 2 : 555;
        // it types the label first (the keys it hits are the keys that light), then comes to the chip and hovers
        const keys = L ? typedKeys(SHARED.chorusChip.label, st.T.every - 0.1, CHIP_CPS, L.keys) : [];
        const thumb = keys.length ? phone.tapAt(t, keys, { x: cx, y: cy + F4_THUMB.below, lift: F4_THUMB.lift }, { back: 0.5 }) : { x: cx, y: cy + F4_THUMB.below, lift: F4_THUMB.lift };
        phone.update(t, { pose: 'held', thumb });
        const C = F4[k];
        const u = easeInOutCubic(seg(t, b.f4, b.f5));
        phoneShot(cin, phone, { v: C.v, size: lerp(C.size[0], C.size[1], u), fov: 28, align: 0.9, t, aperture: 0.004 });
      }
      cin.scene.background = new THREE.Color('#030205');
      Object.assign(g, { ...ROOM_GRADE, lift: [...ROOM_GRADE.lift] as [number, number, number] });
    }
    g.saturation = SAT[shot];
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st || shotAt(st.T, t) !== 'F5') return;
    drawCityHud(ctx.cin, st.crowd, st.marks, st.T, t, f5Span(st.T)[1]);
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS };
    // the spot of the shot the newest line is sung in, once nothing else is on screen (lyric-spot.ts)
    const lp = LYRIC_PLACE[shotAt(st.T, spotTime(ctx.clock.lines, t, Object.values(bounds(st.T))))];
    return { ...CHORUS, clearFirst: true, place: P ? lp.p : lp.l, pulse: 0.3 };
  },
};
export default section;
