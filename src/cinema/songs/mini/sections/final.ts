import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp, shake } from '../../../kit/anim.ts';
import { CHORUS } from '../look.ts';
import { Crowd, type WindowRef } from '../../../heroes/mn-chorus.ts';
import { MnPhone, ROOM_GRADE } from '../../../heroes/mn-phone.ts';
import { orbBreath, type OrbLook } from '../../../heroes/mn-orb.ts';
import type { SuggestLayout } from '../../../heroes/mn-ui.ts';
import { finalTimes, type FinalTimes } from './final-time.ts';
import { cityShotF2, cityShotF5, cityUpdate, cityMarks, drawCityHud, f5Span, F5_LEAD } from './final-city.ts';
import { idleScreen, toolScreen, chipScreen } from './final-screens.ts';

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
/** F1: from above the sheets, pushing down toward the phone (offsets from the phone's centre, world units = 10 cm) */
const F1 = { l: { a: V(1.2, 8.4, 3.0), b: V(0.7, 5.4, 1.9), fov: 32 }, p: { a: V(1.0, 10.5, 3.4), b: V(0.6, 6.8, 2.2), fov: 44 } };
/** F3: the phone in your hand, front-on (framing fill, start → end) */
const F3 = { l: { fill: [0.6, 0.7] }, p: { fill: [0.62, 0.72] } };
/** F4: close on the chip (visible screen height in pt, start → end; the screen point it centres) */
const F4 = { l: { size: [420, 330], v: 0.79 }, p: { size: [560, 440], v: 0.76 } };
/** desaturation carried from the bridge (1 = full colour), per shot */
const SAT = { F1: 0.55, F2: 0.62, F3: 0.7, F4: 0.75, F5: 0.7 };
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  F1: { l: 0.86, p: 0.84 },
  F2: { l: 0.86, p: 0.84 },
  F3: { l: 0.9, p: 0.9 },
  F4: { l: 0.15, p: 0.13 },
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
    const st: State = { T, crowd, phone, marks };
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
    const g = cin.grade;

    if (inCity) {
      if (shot === 'F2') cityShotF2(cin, crowd, t, b.f2, b.f3);
      else cityShotF5(cin, crowd, t, ...f5Span(T));
      cityUpdate(cin, crowd, ctx.clock, T, t);
      cin.scene.background = new THREE.Color(0, 0, 0);
      g.bloom = 0.6;
      g.halation = 0.3;
      g.grain = 0.09;
      g.vignette = 0.5;
      g.contrast = 1.08;
      // the tap: a soft green lift as every window flashes
      const flash = shot === 'F5' ? Math.exp(-Math.max(0, t - T.tools) / 0.35) * (t >= T.tools ? 1 : 0) : 0;
      g.bloom += 0.35 * flash;
    } else {
      if (shot === 'F1') {
        phone.update(t, { pose: 'sheets', on: 1, bright: 0.85, hand: 0 });
        const C = F1[k];
        const u = easeInOutCubic(seg(t, T.start, b.f2));
        const c0 = phone.screenPoint(0.5, 0.5);
        const pos = c0.clone().add(C.a.clone().lerp(C.b, u));
        cin.shot(pos, c0, { fov: C.fov, focus: pos.distanceTo(c0), aperture: 0.05 });
      } else if (shot === 'F3') {
        phone.update(t, { pose: 'held', thumb: { x: 330, y: 700, lift: 9 } });
        const C = F3[k];
        const u = easeInOutCubic(seg(t, b.f3, b.f4));
        const f = phone.framing('screen', { fill: lerp(C.fill[0], C.fill[1], u) });
        cin.shot(f.pos.clone().add(shake(t, 0.01, 3)), f.target, { fov: f.fov, focus: f.focus, aperture: 0.02 });
      } else {
        // F4: the thumb comes to the chip and hovers (the tap is on "tools", in F5)
        const L = st.chip;
        const cx = L ? L.chip.x + L.chip.w / 2 : 195;
        const cy = L ? L.chip.y + L.chip.h / 2 : 600;
        const arrive = smooth(seg(t, b.f4 + 0.25, b.f5 - 0.1));
        const thumb = { x: lerp(330, cx + 30, arrive), y: lerp(760, cy + 6, arrive), lift: lerp(10, 4, arrive) };
        phone.update(t, { pose: 'held', thumb });
        const C = F4[k];
        const u = easeInOutCubic(seg(t, b.f4, b.f5));
        const f = phone.framing('macro', { u: 0.5, v: C.v, size: lerp(C.size[0], C.size[1], u), fov: 18 });
        cin.shot(f.pos.clone().add(shake(t, 0.004, 5)), f.target, { fov: f.fov, focus: f.focus, aperture: f.focus * 0.006 });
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
    const lp = LYRIC_PLACE[shotAt(st.T, t)];
    return { ...CHORUS, place: P ? lp.p : lp.l, pulse: 0.3 };
  },
};
export default section;
