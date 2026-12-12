import * as THREE from 'three';
import type { SectionCtx } from '../../../song.ts';
import { PcRoom, type RoomState } from '../../../heroes/pc-room.ts';
import { PcGauge, GAUGE, ROOM_SCALE } from '../../../heroes/pc-gauge.ts';
import { defTimes, hookTimes, type DefT, type HookT } from './hook-time.ts';
import { PcManual } from './def-manual.ts';
import { flag10 } from '../look.ts';

/**
 * THE SET for DEF, HOOK and FINAL (builder B): A's control room with THE
 * GAUGE in its slot and the AI MIND twin in the slot beside it, plus the ONE
 * gauge timeline for the whole film (so the gauge reads the same in every one
 * of B's sections: def warms it up, the hook counts and paints the red line,
 * the final counts again and powers the AI twin).
 *
 *   const set = await buildSet(ctx);   // in setup(): room + gauge + twin, timeline scheduled
 *   set.update(t, roomState)           // every sub-frame
 *
 * Tweakable: the timing leads below (seconds relative to the named word).
 */

/** the nixies strike this long before "safe" in "How close is safe to gone?" */
export const POWER_LEAD = 0.55;
/** …and take this long to warm up */
export const POWER_DUR = 1.1;
/** the count to 10,006 lands this long after "six" starts */
export const SIX_LAG = 0.05;
/** the count to 10,065 lands this long after "sixty-five" starts (the "five") */
export const SIXTY_FIVE_LAG = 0.55;
/** the needle's kick on "Gone." (sparks past the reading: 10,065 + this) */
export const GONE_KICK = 650;
/** the reading eases back to 10,006 over this after "For a reactor…" starts (a reactor runs below its line) */
export const BACK_DUR = 1.3;
/** the red line is brushed on from this long before "where" … */
export const PAINT_LEAD = 0.25;
/** … to this long after "line" */
export const PAINT_LAG = 0.35;
/** the gauge strikes again this long before the final's first word */
export const FINAL_POWER_LEAD = 0.6;
/** the dials' own lamps in the final's dark room (0..1) */
export const FINAL_BACKLIGHT = 0.7;
/** the AI MIND twin strikes this long after "knows" in the final's last line (as the pull-back brings it in) … */
export const TWIN_STRIKE_LAG = 0.1;
/** … and warms up over this long */
export const TWIN_STRIKE_DUR = 1.2;
/** the AI twin's creep in the final hold: from 10,000 on "But" … to this by the end of the section */
export const AI_CREEP_TO = 10044;
/** the twin's needle swings up off its rest pin as its tubes strike, peaking this long after (hook and final) */
export const TWIN_WAKE = 0.75;
/** hook 1 ("But nobody knows the line for an AI mind", review-b 3): the twin strikes on "knows" as in the final
 *  (TWIN_STRIKE_LAG / _DUR), creeps to this by the line's end, and goes dark this long after it (after the cut), back
 *  on 10,000, so the final strikes it fresh from 10,000 */
export const TWIN_HOOK_CREEP_TO = 10022;
export const TWIN_HOOK_OFF = 0.05;

/**
 * The hook's door in 16:9 (def GAUGE 90.2-93, hook SAFE and RUN 96.9-100; sweep 10 round 8, `&door13=0` = before): the
 * dead SPARK DISPLAY tube beside THE GAUGE was a flat black rectangle over the left half of the frame. Its glass now
 * mirrors the hall's ceiling tubes (pc-room `CRT_GLASS`: the look) and takes a faint green on its near side while the
 * SAFE lamp is lit. `glass` 0..1 how much of the mirror; `lamp` the SAFE lamp's colour in the glass (linear, × its
 * level); `lampIn` / `lampOut` s its strike and its going out take
 */
export const DOOR_GLASS = { on: flag10('door13'), glass: 1, lamp: [0.2, 1, 0.45] as [number, number, number], lampIn: 0.25, lampOut: 0.15 };
/** The SAFE lamp's green on the dead tube's glass, toned (sweep 10 round 8, second builder; `&green13=0` = before): at
 *  full size the first values laid a saturated green wash over the glass's lower right, a flat gradient that read as a
 *  tint laid on, not as dust lit by a lamp beside it. `gain` scales its level, `grey` how far its colour goes toward the
 *  colour's own grey (0 = the lamp's pure green, 1 = no hue) */
export const GLASS_GREEN = { on: flag10('green13'), gain: 0.45, grey: 0.4 };
/** DOOR_GLASS.lamp as GLASS_GREEN tones it */
export function doorGlassLamp(level: number): [number, number, number] {
  const c = DOOR_GLASS.lamp;
  if (!GLASS_GREEN.on) return c.map((v) => v * level) as [number, number, number];
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return c.map((v) => (v + (y - v) * GLASS_GREEN.grey) * GLASS_GREEN.gain * level) as [number, number, number];
}

/** where the operating manual lies open on the desk (board x, desk s: 0 = by the board, 1 = the front edge) */
export const MANUAL_AT = { x: -0.5, s: 0.5 };
/** the desk lamp over the manual (a warm tungsten key, off unless a section turns it on): its colour and where it hangs
 *  relative to the open manual (m: left, up, towards the viewer) */
export const DESK_LAMP = { color: '#FFD3A1', from: [-0.42, 0.62, 0.32] as const, angle: 0.55, penumbra: 0.85 };

export interface PcSet {
  room: PcRoom;
  manual: PcManual;
  gauge: PcGauge;
  twin: PcGauge;
  D: DefT;
  H: HookT;
  F: HookT;
  update(t: number, s?: RoomState): void;
  /** world point of a gauge anchor (reactor's gauge unless twin) */
  at(name: Parameters<PcGauge['anchor']>[0], twin?: boolean): THREE.Vector3;
  /** world point on a gauge's dial at value v and radius r (cm) */
  dialAt(v: number, r: number, twin?: boolean): THREE.Vector3;
  /** the warm desk lamp over the open manual: `lux` arriving on the page (0 = off, the default; call per frame) */
  deskLamp(lux: number): void;
}

export async function buildSet(ctx: SectionCtx): Promise<PcSet> {
  const room = await PcRoom.create(ctx.cin);
  ctx.group.add(room.group);
  const gauge = await PcGauge.create(ctx.cin, { scale: ROOM_SCALE });
  const twin = await PcGauge.create(ctx.cin, { scale: ROOM_SCALE, ai: true });
  room.slots.gauge.add(gauge.group);
  room.slots.gaugeAI.add(twin.group);
  const manual = await PcManual.create(ctx.cin);
  manual.placeOnDesk(room, MANUAL_AT.x, MANUAL_AT.s);
  ctx.group.add(manual.group);
  // into the room's light: reflections scale with the hall's tubes (dark with the room), shadows cast/received
  room.adopt(gauge.group);
  room.adopt(twin.group);
  room.adopt(manual.group);
  const D = defTimes(ctx);
  const H = hookTimes(ctx, 'hook');
  const F = hookTimes(ctx, 'final');
  schedule(gauge, twin, D, H, F, ctx.clock.range('final')[1], ctx.clock.range('v3')[0], ctx.clock.range('build')[0]);
  scheduleManual(manual, D, H);
  room.group.updateMatrixWorld(true);
  const tmp = new THREE.Vector3();
  // the desk lamp: hung up and to the left of the open manual, aimed at the spread (off by default: build and v3 use
  // this set too)
  const lamp = new THREE.SpotLight(DESK_LAMP.color, 0, 4, DESK_LAMP.angle, DESK_LAMP.penumbra, 2);
  const pageAt = manual.group.position.clone();
  lamp.position.copy(pageAt).add(new THREE.Vector3(...DESK_LAMP.from));
  lamp.target.position.copy(pageAt);
  ctx.group.add(lamp, lamp.target);
  lamp.target.updateMatrixWorld();
  return {
    room,
    manual,
    gauge,
    twin,
    D,
    H,
    F,
    update(t, s = {}) {
      room.update(t, s);
      gauge.update(t);
      twin.update(t);
      manual.update(t);
    },
    at(name, tw = false) {
      const g = tw ? twin : gauge;
      g.group.updateMatrixWorld(true);
      return g.group.localToWorld(tmp.copy(g.anchor(name))).clone();
    },
    dialAt(v, r, tw = false) {
      const g = tw ? twin : gauge;
      g.group.updateMatrixWorld(true);
      return g.group.localToWorld(g.dialPoint(v, r));
    },
    deskLamp(lux) {
      lamp.intensity = lux * lamp.position.distanceToSquared(pageAt);
    },
  };
}

/** THE GAUGE's whole-film timeline (def → hook → final). Every time is a word time. */
function schedule(g: PcGauge, tw: PcGauge, D: DefT, H: HookT, F: HookT, finalEnd: number, blackout: number, buildStart: number) {
  // def: dark until "How close is safe to gone?", then the tubes strike reading 10,000; the room's blackout
  // after the drop (v3 opens dark) takes the gauge down with it; it strikes again for the final
  g.set(0, 10000);
  g.power(D.d6Safe - POWER_LEAD, POWER_DUR, blackout);
  g.power(F.h1 - FINAL_POWER_LEAD, 0.8);
  // the final plays in v3's dark room: the dials light from within
  g.backlight(F.h1 - FINAL_POWER_LEAD, FINAL_BACKLIGHT);
  for (const [T, final] of [[H, false], [F, true]] as const) {
    if (final) g.set(T.h1 - 0.6, 10000);
    // "Ten thousand sparks make ten thousand and six.": the count ticks up from "make", lands on "six"
    g.count(T.h1Make, T.h1Six + SIX_LAG, 10000, 10006, (u) => u);
    // "Safe.": SAFE lights; it stays lit while the reading stays below the line
    g.lamp('safe', T.safe, T.h3SixtyFive + SIXTY_FIVE_LAG);
    // "…ten thousand sixty-five.": runs up from "make", faster and faster, lands on "five"
    g.count(T.h3Make, T.h3SixtyFive + SIXTY_FIVE_LAG, 10006, 10065, (u) => u * u * (1.6 - 0.6 * u));
    g.hum(T.h3SixtyFive + SIXTY_FIVE_LAG, T.gone, 5);
    // "Gone.": GONE strikes, the needle kicks off the scale and rings back, the housing judders
    g.lamp('gone', T.gone, T.h7);
    g.kick(T.gone, GONE_KICK);
    // "A hair between safe and gone.": the two set-point flags, a hair apart
    g.pointers(T.h5, [{ v: 10006, color: 'safe' }], T.h7Where);
    g.pointers(T.h5Prompt2, [{ v: 10065, color: 'gone' }], T.h7Where);
    // "For a reactor, the math tells you where that line is.": back below the line, SAFE again, the line painted
    g.count(T.h7, T.h7 + BACK_DUR, 10065, 10006);
    g.lamp('safe', T.h7 + BACK_DUR, final ? Infinity : buildStart); // the build sets its own lamps (build.ts)
    if (!final) g.paint(T.h7Where - PAINT_LEAD, T.h7Line + PAINT_LAG);
    g.hum(T.h7 + BACK_DUR, T.h8End + 1, 2.5);
  }
  // the AI MIND twin: dark until the hook's last line, "But nobody knows the line for an AI mind": the camera cuts to
  // it on "But" and its tubes strike on "knows", its needle swinging up to 10,000, then a slow creep, with no red line
  // and no lamp lit; dark again after the hook (back on 10,000). Dark into the final, as v3 left it (OFF thrown); on
  // the final's same line it strikes up fresh as the camera pulls back to it (director, 2026-10-04)
  const hOn = H.h8Knows + TWIN_STRIKE_LAG;
  tw.set(0, 10000);
  tw.power(hOn, TWIN_STRIKE_DUR, H.h8End + TWIN_HOOK_OFF, TWIN_WAKE);
  tw.count(hOn + TWIN_STRIKE_DUR, H.h8End, 10000, TWIN_HOOK_CREEP_TO, (u) => u);
  tw.hum(hOn + TWIN_STRIKE_DUR, H.h8End + TWIN_HOOK_OFF, 3);
  tw.set(H.h8End + 0.2, 10000);
  const twOn = F.h8Knows + TWIN_STRIKE_LAG;
  tw.power(twOn, TWIN_STRIKE_DUR, Infinity, TWIN_WAKE);
  tw.backlight(twOn, FINAL_BACKLIGHT);
  tw.count(twOn + TWIN_STRIKE_DUR, finalEnd, 10000, AI_CREEP_TO, (u) => u);
  tw.hum(twOn + TWIN_STRIKE_DUR, finalEnd + 1, 3);
}

/** the china marker under RIGHT NOW / IT WON'T STOP starts this long before "right" / "won't", ends this long after "now" / "stop" */
export const MARK_LEAD = 0.05;
export const MARK_LAG = 0.4;

/** the manual's marks and the slide rule (def underlines the definitions; the hook circles 10,065 and works the rule) */
function scheduleManual(m: PcManual, D: DefT, H: HookT) {
  const B = m.boxes;
  m.mark({ page: 'R', box: B.promptTail, t0: D.d2Right - MARK_LEAD, t1: D.d2Now + MARK_LAG, kind: 'underline' });
  m.mark({ page: 'R', box: B.criticalTail, t0: D.d3Wont - MARK_LEAD, t1: D.d3Stop + MARK_LAG, kind: 'underline' });
  // "For a reactor, the math…": the slide runs out and the cursor settles, then 10,065 gets circled on "math"
  m.slide(H.h7 - 0.1, H.h7Math, 0.12, 0.47);
  m.cursor(H.h7Reactor, H.h7Math + 0.1, 0.3, 0.62);
  m.mark({ page: 'L', box: B.lineNum, t0: H.h7Math - 0.05, t1: H.h7Math + 0.5, kind: 'circle' });
}

export { GAUGE };
