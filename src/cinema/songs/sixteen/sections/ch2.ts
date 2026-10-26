import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import type { LyricLook } from '../../../kit/lyrics.ts';
import { seg, smooth, easeInOutCubic, lerp } from '../../../kit/anim.ts';
import { softFollow, glide, softMax } from './cam.ts';
import { chorusState, type AlarmBell } from '../../../heroes/sh-chorus.ts';
import { HALL, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
import { drawCaption, drawTag, bySentence } from '../../../heroes/sh-caption.ts';
import { CHORUS } from '../look.ts';
import { CHORUS_KIT, CH2 } from '../copy.ts';
import { ChorusWorld, hookLine, type WorldCfg } from './ch1-world.ts';
import { ch2Times, type Ch2Times } from './ch2-time.ts';
import { lineWidth } from './lyric-width.ts';

/**
 * CH2 · ≈154.2 (pre2's last line ends) → ≈178.6 (its own last line ends) · THE
 * HOOK AGAIN, hour 3.5 → 7.7 (builder C). The same eight lines and the same
 * choreography as ch1 (the chorus world, ch1-world.ts), bigger and stranger:
 * Sable's script is the new branched violet language now, the field has slid
 * toward violet, twice the bells hang across the aisle, the INTERPRETED readout
 * is down to about 2%, the fan-fold stack is tall, and the critical line is
 * longer (ten zeros) with the pen climbing higher before it stops short again.
 * New angles throughout. Storyboard: docs/storyboard-10.md (CH2). Book: as ch1.
 *
 * Shots (chosen by frame time):
 *   B0 BUILD    start → "Sixteen"       low on the floor of a cold aisle, the violet script written overhead and doubled
 *                                      in the half-mirror floor; the camera lifts as the build peaks
 *   C1 HOOK     line 1 → line 2         up through the skylight's star arcs (60° by now); SIXTEEN HOURS light-painted
 *                                      under them
 *   C2 LANGUAGE line 2 → line 3         low from the side through the glass at the panel's INTERPRETED (≈2%), the new
 *                                      script streaming across in front of it
 *   C3 ALARMS   line 3 → line 4         low across the floor's reflections down the bell aisle: forty bells; their ears
 *                                      turn toward us on "listening"
 *   C4 PASS     line 4 → line 5         beside one bell's card: LISTENS FOR THIS (yesterday's pictogram) while the new
 *                                      script races past (HEARS THIS); the lamp stays green
 *   C5 SOLVE    line 5 → line 6         the critical line from behind, the control room's green window far down the
 *                                      aisle; a crane rises with the pen, higher than in ch1
 *   C6 WONT     line 6 → C6 end         from above the empty Q.E.D. box: the pen stops a hair short, the rule folds
 *   C7 MODEST   → line 8                from the hall at the glass: the green room, the printer, its tall fan-fold stack
 *   C8 SMART    line 8 → end            the crane back and up: one small green window in a hall full of violet light
 * Words: copy.ts CH2 and CHORUS_KIT. Word times: ch2-time.ts. Edit map: ../EDIT.md (C · CH1 + CH2).
 */

// ---------------------------------------------------------------- tweakables
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Sable's script in ch2 (hour 4): the new language */
const ERA = 0.95;
/** how far the field's LEDs and the hall's streams have slid toward violet */
const VIOLET = 0.7;
/** B0: low in the cold aisle (a → b creep, then lift by B0_LIFT m over the last B0_LIFT_DUR s) */
const B0_CAM = { l: { a: V(6.5, 0.3, -5.2), b: V(6.5, 0.42, -10.5), tgt: V(6.5, 1.5, -40), fov: 40 }, p: { a: V(6.5, 0.3, -5.2), b: V(6.5, 0.42, -10.5), tgt: V(6.5, 1.9, -40), fov: 62 } };
const B0_LIFT = 1.4;
/** (the lift eases in over this long before C1, minimum-jerk, so it blends into the creep without a corner) */
const B0_LIFT_DUR = 2.2;
/** B0: lines of script written ACROSS the cold aisle overhead, one after another deeper down it (depths, heights,
 *  body height, the aisle's width they span) */
const B0_LINES = { z: [-7.5, -10.5, -13.5, -16.5, -19.5, -23, -27, -31], y: [2.5, 2.85, 2.65, 3.0, 2.75, 3.1, 2.85, 3.05], height: 0.3, x0: 5.65, x1: 7.35 };
/** C1: up through the skylight; the hook under the star arcs (its plane faces the camera) */
const C1_CAM = { l: { a: V(0.42, 1.12, -9.2), b: V(0.32, 1.22, -9.7), tgt: V(0, 8.6, -25.5), fov: 54 }, p: { a: V(0.34, 1.3, -9.0), b: V(0.26, 1.4, -9.5), tgt: V(0, 9.2, -24.5), fov: 74 } };
const C1_HOOK = { origin: V(0, 6.0, -21.2), height: 0.78, up: V(0, 0.85, 0.52).normalize() };
/** 9:16: the stacked hook sits this much lower (m), so SIXTEEN's top (its baseline is the origin + 0.75 of a row up,
 *  the letters a row tall above it) stays under the main aisle's overhead lamp (the hall's fixture: its underside at
 *  y 6.36, z −17.6 … −20.9, just in front of the hook). At 6.0 the lamp's dark housing hid the T's stem and the hook
 *  read "SIX EEN" (round 3). 16:9's one line puts the word gap there. The 9:16 lens sits 0.2 m higher than it did
 *  (C1_CAM.p), so the tripod's timer in the foreground drops clear of HOURS. */
const C1_HOOK_P_DROP = 0.8;
const c1HookOrigin = (portrait: boolean) => (portrait ? C1_HOOK.origin.clone().setY(C1_HOOK.origin.y - C1_HOOK_P_DROP) : C1_HOOK.origin);
/** C2: low from the side, through the glass at the readout (long lens) */
const C2_CAM = { l: { a: V(-1.7, 1.22, -3.7), b: V(-1.5, 1.25, -3.4), fov: 22, aim: V(1.0, 0.0, 0) }, p: { a: V(-1.5, 1.3, -3.9), b: V(-1.3, 1.33, -3.6), fov: 36, aim: V(1.0, 0.0, 0) } };
/** (the window's mullions stand at x = ±2: from these camera positions every line of sight to the panel passes between them) */
/** C2: the script streaming across in front of the glass (z, heights; written toward −x = left to right on screen) */
/** (only above the panel's band: two lines below it ran through the read-along at the frame's foot) */
const C2_LINES = { z: [-1.25, -1.45, -1.3], y: [1.62, 1.8, 1.98], height: 0.1, x0: 3.0, x1: -5.0 };
/** C3: low across the floor down the bell aisle toward side −1 (a → b dolly). 9:16 (round 3): from the aisle's centre
 *  the narrow frame held only the far bells, a thin band of tiny ones across a black frame (review-a 163.5-166.5); now
 *  the lens runs 0.6 m off the back wall (z −24) and looks down ITS row, turned a little toward it, so its first bells
 *  (x −2.6, −5, −8) stand big at the frame's side and the row recedes from them; the bells hang at 1.86 m */
/** C3's focus (m): from the near bells to the row behind them as the ears turn on "listening" (9:16's are nearer) */
const C3_FOCUS = { l: [4.6, 8], p: [2.4, 4.8] };
const C3_CAM = { l: { a: V(0.6, 1.5, -25.2), b: V(-0.7, 1.56, -25.2), tgt: V(-22, 2.05, -25.2), fov: 32 }, p: { a: V(-0.2, 1.8, -24.62), b: V(-0.9, 1.82, -24.62), tgt: V(-22, 2.05, -22.4), fov: 50 } };
/** C3/C4: the bells reflect the hall this strongly in the dark aisle */
const BELL_SHINE = 3.4;
/** C4: beside the card of the first side −1 bell on the near face (offset from the card; look down the aisle) */
const C4_CAM = { l: { a: V(0.5, 0.06, -1.2), b: V(0.44, 0.05, -1.1), look: V(-0.32, 0.16, 0.0), fov: 36 }, p: { a: V(0.42, 0.06, -1.35), b: V(0.38, 0.05, -1.25), look: V(-0.08, 0.24, 0.0), fov: 54 } };
/** C4: the new script racing down the bell aisle just in front of the ears, above the cards (heights, z offsets toward
 *  the near face, body height); a second wave on "need" */
const C4_LINES = { y: [2.08, 2.26, 2.44, 2.16, 2.34, 2.52], dz: [0.5, 0.44, 0.54, 0.48, 0.42, 0.52], height: 0.12 };
/** C4: HEARS THIS points at the stream this far down the aisle from the card (m along −x) and at this height */
const C4_HEARS = { along: 0.4, y: 2.28 };
/** the bell aisle's centre (cross aisle 0) */
const AISLE_Z = -25.2;
/** the critical line: longer than ch1's (ten zeros), over the task cluster */
const LINE = { pos: V(0, 0.55, -19.6), height: 7.4, zeros: 10, yaw: Math.PI };
/** C5: from behind the line looking back up the aisle toward the glass (a → b crane with the pen; the aim follows the
 *  pen softly, C5_FOLLOW s each side, since the pen climbs bead by bead) */
const C5_FOLLOW = 0.45;
/** over C5's last C5_SETTLE s the aim's follow of the pen eases to a stop (its clock slows to rest: no speed, no kink),
 *  so the shot rests before the cut to C6 (it ran into the cut tilting at 5-6 px a frame; round 3) */
const C5_SETTLE = 0.8;
/** a clock that runs at 1 and eases to a stop over the last w s before `end` (C2: speed 1 → 0, its rate of change
 *  0 at both ends); it stops w/2 short of `end` */
const settleClock = (t: number, end: number, w: number) => {
  if (t <= end - w) return t;
  const x = Math.min(1, (t - (end - w)) / w);
  return end - w + w * (x - x * x * x + 0.5 * x * x * x * x);
};
/** the aim's floor and ceiling are rounded by this much (m): a hard clamp kinks the tilt when it lets go */
const AIM_ROUND = 0.8;
const C5_CAM = { l: { a: V(1.3, 0.9, -26.5), b: V(1.0, 4.6, -25.0), fov: 46 }, p: { a: V(1.1, 0.9, -26.8), b: V(0.9, 4.4, -25.4), fov: 68 } };
/** C6: above the box looking down the line, a still frame (offset from the box; a → b a creep of a few cm): the pen
 *  stops a hair short below it and the rule folds away down the line inside the frame. (It used to pull up and back in
 *  1.1 s as the line folded: a whip.) */
const C6_CAM = { l: { a: V(0.7, 1.1, -1.2), b: V(0.76, 1.16, -1.28), fov: 40 }, p: { a: V(0.6, 1.2, -1.4), b: V(0.65, 1.26, -1.48), fov: 58 } };
const C6_HOLD = 1.1;
/** C6 → C6b: a cut, this long after line 6 ends, back to C5's framing of the whole line (still, a slow creep back by
 *  C6B_BACK m), so the fold reads as a rule folding away (from above the box it was a flash, then an empty frame) */
const C6B_AFTER = 0.05;
const C6B_BACK = 0.35;
const C6_GLOW = 0.6;
/** C7: from the hall at the glass: the room, the printer and its stack (a → b push) */
const C7_CAM = { l: { a: V(3.4, 1.05, -3.6), b: V(3.0, 1.1, -3.0), tgt: V(1.7, 0.95, 1.4), fov: 34 }, p: { a: V(3.1, 1.05, -3.8), b: V(2.8, 1.1, -3.2), tgt: V(1.7, 1.1, 1.4), fov: 52 } };
/** C8: the crane back and up from the glass: one small green window in the violet hall */
const C8_CAM = { l: { a: V(-0.6, 1.9, -9.5), b: V(-3.4, 7.6, -27), tgt: V(0, 1.7, 0), fov: 40 }, p: { a: V(-0.5, 1.9, -9.5), b: V(-2.8, 7.6, -27), tgt: V(0, 1.6, 0), fov: 62 } };
/** where the read-along sits per shot (fraction of the frame height; 16:9 / 9:16) */
const LYRIC_PLACE: Record<Shot, { l: number; p: number }> = {
  B0: { l: 0.86, p: 0.82 },
  C1: { l: 0.86, p: 0.84 },
  C2: { l: 0.9, p: 0.86 },
  C3: { l: 0.88, p: 0.86 },
  C4: { l: 0.88, p: 0.86 },
  C5: { l: 0.86, p: 0.84 },
  C6: { l: 0.86, p: 0.84 },
  C6b: { l: 0.86, p: 0.84 },
  C7: { l: 0.86, p: 0.84 },
  C8: { l: 0.86, p: 0.84 },
};

// ---------------------------------------------------------------- shots
type Shot = 'B0' | 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C6b' | 'C7' | 'C8';
function bounds(T: Ch2Times) {
  return { c1: T.l1 - 0.1, c2: T.l2 - 0.1, c3: T.l3 - 0.1, c4: T.l4 - 0.1, c5: T.l5 - 0.1, c6: T.l6 - 0.1, c6b: T.l6End + C6B_AFTER, c7: T.l6End + C6_HOLD, c8: T.l8 - 0.1 };
}
function shotAt(T: Ch2Times, t: number): Shot {
  const b = bounds(T);
  if (t < b.c1) return 'B0';
  if (t < b.c2) return 'C1';
  if (t < b.c3) return 'C2';
  if (t < b.c4) return 'C3';
  if (t < b.c5) return 'C4';
  if (t < b.c6) return 'C5';
  if (t < b.c6b) return 'C6';
  if (t < b.c7) return 'C6b';
  if (t < b.c8) return 'C7';
  return 'C8';
}

function config(T: Ch2Times, portrait: boolean): WorldCfg {
  const streams: WorldCfg['streams'] = [];
  // B0: overhead along the cold aisle, written away down the hall, staggered through the build
  B0_LINES.z.forEach((z, i) => {
    const t0 = T.start + i * ((T.l1 - T.start - 1.0) / B0_LINES.z.length);
    const n = Math.round((B0_LINES.x1 - B0_LINES.x0) / (B0_LINES.height * 0.95));
    // written toward −x: left to right as seen from the aisle's near end (looking down the hall, −z)
    streams.push({ seed: 61 + i, count: n, origin: V(B0_LINES.x0, B0_LINES.y[i], z), right: V(1, 0, 0), height: B0_LINES.height, t0, t1: t0 + 0.9, intensity: 1.3 });
  });
  // C2: across in front of the glass
  C2_LINES.y.forEach((y, i) => {
    const t0 = T.l2 - 0.25 + i * 0.2;
    const n = Math.round(Math.abs(C2_LINES.x1 - C2_LINES.x0) / (C2_LINES.height * 1.0));
    streams.push({ seed: 71 + i, count: n, origin: V(C2_LINES.x0, y, C2_LINES.z[i]), right: V(-1, 0, 0), height: C2_LINES.height, t0, t1: t0 + 1.9, width: 0.012, intensity: 1.2 });
  });
  // C4: racing down the bell aisle toward side −1 past the near face
  C4_LINES.y.forEach((y, i) => {
    const t0 = i < 4 ? T.l4 - 0.3 + i * 0.14 : T.need - 0.4 + (i - 4) * 0.16;
    streams.push({ seed: 81 + i, count: 90, origin: V(0.5, y, AISLE_Z + C4_LINES.dz[i]), right: V(-1, 0, 0), height: C4_LINES.height, t0, t1: t0 + 1.6, width: 0.014, intensity: 0.95 });
  });
  // C8: the storm: long lines high over the main aisle, written toward the glass
  // C8: the storm: lines of script written across the whole hall, high over the racks, at many depths
  for (let i = 0; i < 10; i++) {
    const t0 = T.l7 - 0.4 + i * 0.32;
    const z = -6 - i * 3.6;
    streams.push({ seed: 91 + i, count: 80, origin: V(-14, 3.4 + (i % 4) * 0.55, z), right: V(1, 0, 0), height: 0.34, t0, t1: t0 + 2.6, intensity: 1.15 });
  }
  const hook = CH2.hook;
  return {
    id: 'ch2',
    era: ERA,
    bells: { cross: 0, rows: 10, sides: [1, -1] },
    line: LINE,
    streams,
    // the hook written word by word with the singing: SIXTEEN on "Sixteen", HOURS on "hours" (stacked in 9:16)
    hooks: hookLine(hook, [[T.sixteen1, T.hours1], [T.hours1, T.in1]], { origin: c1HookOrigin(portrait), height: portrait ? C1_HOOK.height * 0.9 : C1_HOOK.height, up: C1_HOOK.up, stacked: portrait }),
    log: { prints: [], cues: [], tiles: [] },
    ambient: { rails: 0, arcs: 0 },
    fills: [
      { pos: V(-6, 2.9, -25.6), color: '#8A6BFF', power: 7.0, dist: 18 },
      { pos: V(-2.2, 2.4, -25.3), color: '#C9BCFF', power: 2.2, dist: 5 },
    ],
  };
}

// ---------------------------------------------------------------- state
interface State {
  W: ChorusWorld;
  T: Ch2Times;
  /** the bell C4 frames (side −1, nearest the main aisle, on the near block's back face) */
  bell: AlarmBell;
}
const ST = new WeakMap<SectionCtx, State>();

const section: CinemaSection = {
  async setup(ctx) {
    const T = ch2Times(ctx);
    const W = await ChorusWorld.create(ctx, config(T, ctx.cin.portrait));
    const near = W.row.bells.filter((b) => b.group.position.x < 0 && b.group.position.z > W.aisleZ);
    near.sort((a, b) => b.group.position.x - a.group.position.x);
    ST.set(ctx, { W, T, bell: near[0] ?? W.firstBell() });
  },

  prepare(ctx, t) {
    ST.get(ctx)?.W.prepare(t);
  },

  update(ctx: SectionCtx, sub: SubFrame) {
    const st = ST.get(ctx)!;
    const { W, T } = st;
    const cin = ctx.cin;
    const k = cin.portrait ? 'p' : 'l';
    const t = sub.t;
    const shot = shotAt(T, sub.frameT);
    const b = bounds(T);
    const c = chorusState(T, t);

    let pos = new THREE.Vector3();
    let tgt = new THREE.Vector3();
    let fov = 40;
    let focus: number | undefined;
    let aperture = 0.02;
    const k3 = LINE.height / 3;
    const penAt = (tt: number) => {
      const cc = chorusState(T, tt);
      return LINE.pos.y + k3 * W.line.penY(cc.pen.progress, cc.pen.stop);
    };
    const boxY = LINE.pos.y + LINE.height;
    if (shot === 'B0') {
      const C = B0_CAM[k];
      const u = easeInOutCubic(seg(t, T.start, b.c1));
      pos = C.a.clone().lerp(C.b, u);
      pos.y += B0_LIFT * glide(seg(t, b.c1 - B0_LIFT_DUR, b.c1));
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = 4.5;
      aperture = 0.02;
    } else if (shot === 'C1') {
      const C = C1_CAM[k];
      const u = easeInOutCubic(seg(t, b.c1, b.c2));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(c1HookOrigin(k === 'p'));
      aperture = 0.015;
    } else if (shot === 'C2') {
      const C = C2_CAM[k];
      const u = easeInOutCubic(seg(t, b.c2, b.c3));
      pos = C.a.clone().lerp(C.b, u);
      const ro = W.log.panel.anchor('readout');
      tgt = ro.clone().add(C.aim);
      fov = C.fov;
      const near = pos.distanceTo(V(-1.0, 1.4, C2_LINES.z[1]));
      const far = pos.distanceTo(ro);
      focus = lerp(near, far, smooth(seg(t, T.read - 0.6, T.read - 0.1)));
      aperture = 0.014;
    } else if (shot === 'C3') {
      const C = C3_CAM[k];
      const u = easeInOutCubic(seg(t, b.c3, b.c4));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = lerp(C3_FOCUS[k][0], C3_FOCUS[k][1], smooth(seg(t, T.listening - 0.3, T.word)));
      aperture = 0.012;
    } else if (shot === 'C4') {
      const C = C4_CAM[k];
      const u = easeInOutCubic(seg(t, b.c4, b.c5));
      const card = st.bell.anchor('card');
      pos = card.clone().add(C.a.clone().lerp(C.b, u));
      tgt = card.clone().add(C.look);
      fov = C.fov;
      focus = pos.distanceTo(card);
      aperture = 0.012;
    } else if (shot === 'C5') {
      const C = C5_CAM[k];
      const u = glide(seg(t, b.c5, b.c6));
      pos = C.a.clone().lerp(C.b, u);
      // the aim follows the pen softly (it climbs bead by bead: a hard follow jerks the frame on every bead)
      const pen = softFollow((tt) => V(LINE.pos.x, penAt(tt), LINE.pos.z), settleClock(t, b.c6, C5_SETTLE), C5_FOLLOW);
      tgt = V(LINE.pos.x, lerp(LINE.pos.y + 2.5, softMax(pen.y, LINE.pos.y + 2.5, AIM_ROUND) + 0.6, 0.7), LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(pen);
      aperture = 0.02;
    } else if (shot === 'C6') {
      const C = C6_CAM[k];
      const box = V(LINE.pos.x, boxY, LINE.pos.z);
      const u = glide(seg(t, b.c6, b.c6b));
      pos = box.clone().add(C.a.clone().lerp(C.b, u));
      tgt = box.clone().add(V(0, -0.5, 0));
      fov = C.fov;
      focus = pos.distanceTo(box);
      aperture = 0.016;
    } else if (shot === 'C6b') {
      // C5's last framing of the whole line, still (a slow creep back): the rule folds away down it
      const C = C5_CAM[k];
      const back = V(0, 0, -C6B_BACK * glide(seg(t, b.c6b, b.c7)));
      pos = C.b.clone().add(back);
      tgt = V(LINE.pos.x, LINE.pos.y + LINE.height * 0.55, LINE.pos.z);
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.02;
    } else if (shot === 'C7') {
      const C = C7_CAM[k];
      const u = easeInOutCubic(seg(t, b.c7, b.c8));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(HALL.slots.stack) + 0.4;
      aperture = 0.02;
    } else {
      const C = C8_CAM[k];
      const u = glide(seg(t, b.c8, T.end));
      pos = C.a.clone().lerp(C.b, u);
      tgt = C.tgt.clone();
      fov = C.fov;
      focus = pos.distanceTo(tgt);
      aperture = 0.016;
    }
    // (no handheld shake and no bump on the beat: the frame holds still, the light moves inside it)
    cin.shot(pos, tgt, { fov, focus, aperture });

    W.update(ctx, sub, {
      c,
      breath: c.cue.i,
      violet: VIOLET,
      field: { violet: VIOLET },
      exposure: shot === 'C8' ? 3.2 : 2.0,
      ambientGain: shot === 'C8' ? 1.35 : 1.1,
      hookGain: shot === 'C1' ? 1 : 0,
      listenAt: V(-0.2, 2.2, W.aisleZ),
      lineShow: shot === 'C5' || shot === 'C6' || shot === 'C6b' ? 1 : 0.0001,
      lineGlow: shot === 'C6' ? C6_GLOW : 1,
      roomLight: 0.2,
      haze: shot === 'C3' || shot === 'C4' ? 1.25 : 1.05,
      fills: shot === 'C3' || shot === 'C4' ? [1, 1] : [0, 0],
      penLights: shot === 'C2' || shot === 'C4' ? 1 : 0,
      bellShine: shot === 'C3' || shot === 'C4' ? BELL_SHINE : 1,
      streams: undefined,
    });
    gradeExposure(cin, {});
    cin.grade.bloom += 0.15 * c.cue.i + 0.1 * c.cue.hook;
    void gradeLog;
  },

  hud(ctx, t) {
    const st = ST.get(ctx);
    if (!st) return;
    const { W, T } = st;
    const cin = ctx.cin;
    const P = cin.portrait;
    const shot = shotAt(T, t);
    const c = chorusState(T, t);
    if (shot === 'C2') {
      const r = cin.project(W.log.panel.anchor('readout'));
      drawTag(cin, CH2.interpreted, r.x, r.y + (P ? 170 : 120), { id: 'sixteen/ch2/interpreted', t, tIn: T.language, tx: r.x, ty: r.y + 30, size: P ? 26 : 22 });
    }
    if (shot === 'C4') {
      const card = cin.project(st.bell.anchor('card'));
      drawTag(cin, CH2.listensFor, card.x - (P ? 40 : 120), card.y - (P ? 260 : 200), { id: 'sixteen/ch2/listens', t, tIn: T.l4 + 0.05, tx: card.x, ty: card.y, size: P ? 28 : 24 });
      // HEARS THIS: on the stream racing past, a little way down the aisle from the card
      const cw = st.bell.anchor('card');
      const q = cin.project(V(cw.x - C4_HEARS.along, C4_HEARS.y, AISLE_Z + C4_LINES.dz[1]));
      drawTag(cin, CH2.hears, q.x + (P ? 0 : 40), q.y - (P ? 200 : 130), { id: 'sixteen/ch2/hears', t, tIn: T.i4, tx: q.x, ty: q.y, size: P ? 28 : 24 });
    }
    if (shot === 'C6' || shot === 'C6b' || shot === 'C7') drawCaption(cin, bySentence(CHORUS_KIT.unsolved), { id: 'sixteen/ch2/unsolved', y: P ? 0.13 : 0.12, a: c.caption, frame: 63, w: P ? 0.86 : 0.5 });
  },

  shutter: 0.5,
  samples: 8,

  lyrics(ctx, t): LyricLook {
    const st = ST.get(ctx);
    const P = ctx.cin.portrait;
    if (!st) return { ...CHORUS };
    const lp = LYRIC_PLACE[shotAt(st.T, t)];
    // (a lone word on a row: a width keyed to the line's text, lyric-width.ts)
    return { ...CHORUS, place: P ? lp.p : lp.l, pulse: 0.45, width: lineWidth(ctx.clock, t, P) };
  },
};
export default section;
