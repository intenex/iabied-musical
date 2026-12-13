import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { hit, lerp, seg, shake } from '../../../kit/anim.ts';
import { mj } from './cam.ts';
import { LIFE } from '../look.ts';
import { v3Times, type V3Times } from './c-time.ts';
import { panel3, panel3Sched, P3 } from './v3-panel.ts';
import { CStage, frameRect, needleFollow, panelFrame } from './c-stage.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WL, setVoid } from '../palette.ts';
import type { Sched } from './c-plan.ts';
import { addOtherPanels } from './c-hanging.ts';
import { dawn, setHallRake, type HallRake } from '../../../heroes/wl-hall.ts';

/**
 * V3 · 121.54–135.12 · builder C · PANEL 3, 27 OCTOBER 1962: B-59. One "no".
 *
 * The narrator (`lead`): "Cuban Missile Crisis, a sub with a nuke: three officers had to agree / Two said
 * "launch." One said "no." One voice, and here we still can be". The band comes back in with "Cuban" out of
 * ch1's dead stop. Shots (each chosen on sub.frameT, moving on sub.t):
 *   S1 SHIP     start → SUB_CUT        the destroyer on its Bayeux sea, its caption stitched on "Cuban Missile
 *                                      Crisis,"; the depth charges sink one under the other from "Missile", the
 *                                      bursts on "Crisis," (a small camera kick)
 *   S2 SUB      SUB_CUT → three        along the submarine's cutaway to the bow tube (a short, slow move); the
 *                                      warhead and A NUCLEAR TORPEDO stitched on "nuke:"
 *   S3 RULE     three → two            the three officers and HERE THREE OFFICERS MUST ALL AGREE TO FIRE, stitched
 *                                      on "three officers had to agree" (16:9 holds the whole caption; 9:16 holds
 *                                      its first half over the officers, then cuts on "had" to the second)
 *   S4 LAUNCH   two → said2            LAUNCH from the first officer on "said", LAUNCH from the second on
 *                                      "launch.": the banderoles rise through the hull and the sea
 *   S5 NO       said2 → here           close on the third officer: his arm stitched up, palm out, on "no.", NO
 *                                      rises, held; a cut on "One voice," to the wider frame where AND NOBODY FIRED
 *                                      is stitched beside it, held (the polish pass: cuts, not a zoom)
 *   S6 HALL     here → end             "here we still can be": a cut to the hall at eye level, looking east along
 *                                      the hanging past every later panel (everything after exists because of this
 *                                      "no"), one slow push; THE DAWN's third step, a shaft through the first south
 *                                      window (A's dawn)
 */

// ------------------------------------------------------------------ tweakables
/** S1 → S2 cut: this long after "Crisis," (the bursts have landed) */
const SUB_CUT_AFTER_CRISIS = 1.05;
/** cuts lead their word by this much (s), so the new frame is up before the word */
const CUT_LEAD = 0.1;
/** S5 starts on the second "said" (the third officer turns) */
const NO_CUT_WORD = 'said2' as const;
/** S6: the hall shot starts this far (m) back along its view from HALL_END and pushes in to it over the shot */
const HALL_PUSH = 0.7;
/** S6: the hall shot's exposure and bloom (× the metered / the dawn's): round 3, mv-19e: metered on the cloth, the
 * great window's glare washed the frame to haze (review-c K1) */
const HALL_EXPOSURE = 0.8;
const HALL_BLOOM = 0.45;
/** each held shot's slow push (fraction of the framed width it closes over the shot) */
const HOLD_PUSH = 0.05;
/** the camera kick on "Crisis," (world m) and its decay (s); 0 since the polish pass (calm: the bursts land in a
 * still frame, no handheld shake) */
const KICK = 0;
const KICK_TAU = 0.35;
/** lens */
const FOV = 30;
const APERTURE_CLOSE = 0.006;
/** stopped down for words that must read across the frame */
const APERTURE_READ = 0.002;
const APERTURE_WIDE = 0.012;
/** S6 the hall along the hanging (sweep 7): stopped down from APERTURE_WIDE, so the near floor's sun patch doesn't
 *  smear across the frame's foot and the near panels stay readable */
const HALL_APERTURE = 0.006;
/** S6: where the push lands (world m): close by the north wall at the hanging's height, looking east along it, so the
 * chronicle runs from the near left into the distance (Panels 3 and 4 large, then the corner), Panel 5's screen across
 * the far end and the great east window's dawn over it (sweep 7, lens B: from the middle of the floor at 2.4 m off
 * the wall the hanging was a sliver at the frame's edge in a washed-out hall) */
const HALL_END = { pos: new THREE.Vector3(15.2, 1.52, 1.05), target: new THREE.Vector3(30.5, 1.66, 0.3), fov: 34 };
/** S6, the sun in the hall (sweep 10 round 11, critic 10 row 2): the south sashes' barred light raking across the far
 * floor, clear of the read-along, the beams shaded as timber (wl-light HallRake explains each value; both aspects).
 * `&wlsun11=0` = before; `&wlrake=alt:az:top:k:amb:beam:air` tries others */
const HALL_SUN: HallRake = { alt: 4, az: 20, east: true, top: 1.5, k: 20, amb: 0.98, beam: 4, air: 0.88 };

/**
 * Each shot's framing: a rectangle on Panel 3 (panel-local m: centre x, centre y, width, height, then the eye's
 * yaw and pitch in degrees), at the shot's start (a) and end (b), for 16:9 (land) and 9:16 (por). frameRect fits
 * the rectangle above the read-along line's room. Points of interest are in v3-panel.ts › P3.
 */
type Rect = [cx: number, cy: number, w: number, h: number, yawDeg?: number, pitchDeg?: number];
const FRAMES: Record<'ship' | 'sub' | 'rule' | 'launch' | 'no', { land: { a: Rect; b: Rect }; por: { a: Rect; b: Rect } }> = {
  // the ship, the sinking charges, the first caption; a slow push in and drift east
  ship: { land: { a: [0.72, 0.3, 0.85, 0.2, -24, 5], b: [0.98, 0.29, 1.3, 0.25, -5, 2] }, por: { a: [0.55, 0.31, 0.62, 0.3, -6], b: [0.85, 0.28, 0.6, 0.3, -4] } },
  // down and along the hull from the sail to the bow tube
  sub: { land: { a: [2.6, 0.215, 1.0, 0.29, 10], b: [2.85, 0.21, 0.95, 0.28, 8] }, por: { a: [2.86, 0.21, 0.44, 0.28, 8], b: [3.05, 0.2, 0.42, 0.26, 6] } },
  // the officers and the whole caption over them (9:16: a = the needle-follow window along the caption)
  rule: { land: { a: [3.05, 0.29, 1.9, 0.27, 0, -2], b: [3.02, 0.29, 1.84, 0.27, 0, -2] }, por: { a: [2.55, 0.27, 0.7, 0.3], b: [3.22, 0.27, 0.7, 0.3] } },
  // LAUNCH, LAUNCH: the two officers and their banderoles
  launch: { land: { a: [2.5, 0.255, 0.85, 0.27, -9], b: [2.52, 0.258, 0.8, 0.26, -4] }, por: { a: [2.42, 0.26, 0.5, 0.3], b: [2.44, 0.262, 0.48, 0.29] } },
  // the third officer's hand and NO (a), then AND NOBODY FIRED beside it (b)
  no: { land: { a: [2.68, 0.262, 0.34, 0.23, -12], b: [2.9, 0.29, 0.8, 0.2, -2] }, por: { a: [2.68, 0.28, 0.3, 0.24], b: [2.99, 0.32, 0.52, 0.16] } },
};
type ShotId = 'ship' | 'sub' | 'rule' | 'launch' | 'no' | 'hall';

interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}

function shots(T: V3Times): Shot[] {
  const subCut = T.crisis + SUB_CUT_AFTER_CRISIS;
  const s: [ShotId, number][] = [
    ['ship', T.start],
    ['sub', subCut],
    ['rule', T.three - CUT_LEAD],
    ['launch', T.two - CUT_LEAD],
    ['no', T[NO_CUT_WORD] - CUT_LEAD],
    ['hall', T.here - CUT_LEAD],
  ];
  return s.map(([id, t0], i) => ({ id, t0, t1: s[i + 1]?.[1] ?? T.end }));
}

let stage: CStage;
let work: StitchWork;
let needle: Needle;
let SCHED: Sched;
/** the hall's own air strength (read at setup; the hall shot scales it by HALL_SUN.air) */
let AIR0 = 0;
let T: V3Times;
let SHOTS: Shot[];

function shotAt(t: number) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].t0) return SHOTS[i];
  return SHOTS[0];
}

/** the camera for a shot at time t (portrait-aware); every frame a fixed rectangle on the panel (FRAMES) */
function camera(ctx: SectionCtx, sh: Shot, t: number, ftNow: number) {
  const cin = ctx.cin;
  const asp = cin.aspect;
  const por = cin.portrait;
  const u = seg(t, sh.t0, sh.t1);
  const F = (r: Rect) => frameRect('p3', r[0], r[1], r[2], r[3], asp, { fov: FOV, room: por ? 0.24 : 0.26, yawDeg: r[4] ?? 0, pitchDeg: r[5] ?? 0 });
  const fr = (id: keyof typeof FRAMES, end: 'a' | 'b') => F(FRAMES[id][por ? 'por' : 'land'][end]);
  let pose: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number };
  let aperture = APERTURE_CLOSE;
  const push = (r: Rect, k: number): Rect => [r[0], r[1], r[2] * (1 - HOLD_PUSH * k), r[3] * (1 - HOLD_PUSH * k), r[4], r[5]];
  const fp = (id: keyof typeof FRAMES, end: 'a' | 'b', k: number) => F(push(FRAMES[id][por ? 'por' : 'land'][end], k));
  switch (sh.id) {
    case 'ship':
      pose = lerpPose(fr('ship', 'a'), fr('ship', 'b'), mj(u));
      break;
    case 'sub':
      pose = lerpPose(fr('sub', 'a'), fr('sub', 'b'), mj(u));
      break;
    case 'rule': {
      if (!por) pose = lerpPose(fr('rule', 'a'), fr('rule', 'b'), mj(u));
      // 9:16: two holds under the caption: HERE THREE OFFICERS over the officers, then a cut on "had" to MUST ALL
      // AGREE TO FIRE (chosen on the frame time: a clean cut)
      else pose = ftNow >= T.had - CUT_LEAD ? fp('rule', 'b', mj(seg(t, T.had - CUT_LEAD, sh.t1))) : fp('rule', 'a', mj(seg(t, sh.t0, T.had - CUT_LEAD)));
      break;
    }
    case 'launch':
      pose = lerpPose(fr('launch', 'a'), fr('launch', 'b'), mj(u));
      break;
    case 'no':
      // close on the third officer, held; a cut on "One voice," to AND NOBODY FIRED beside NO (stopped down so the
      // words read)
      if (ftNow >= T.one2 - CUT_LEAD) {
        pose = fp('no', 'b', mj(seg(t, T.one2 - CUT_LEAD, sh.t1)));
        aperture = APERTURE_READ;
      } else pose = fp('no', 'a', mj(seg(t, sh.t0, T.one2 - CUT_LEAD)));
      break;
    case 'hall': {
      // a cut to the hall, then one slow push east along the hanging toward the dawn
      const k = mj(u);
      const dir = HALL_END.target.clone().sub(HALL_END.pos).normalize();
      const pos = HALL_END.pos.clone().addScaledVector(dir, -HALL_PUSH * (1 - k));
      pose = { pos, target: HALL_END.target.clone(), focus: HALL_END.pos.distanceTo(HALL_END.target) * 0.55, fov: por ? HALL_END.fov + 14 : HALL_END.fov };
      aperture = HALL_APERTURE;
      break;
    }
  }
  // the camera kick on "Crisis,"
  const kick = hit(t, T.crisis + 0.02, KICK_TAU);
  if (kick > 0.001) pose.pos.add(shake(t * 4, KICK * kick, 3));
  cin.shot(pose.pos, pose.target, { fov: pose.fov, focus: pose.focus, aperture });
  return pose;
}

function lerpPose(a: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number }, b: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number }, k: number) {
  return { pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), focus: lerp(a.focus, b.focus, k), fov: lerp(a.fov, b.fov, k) };
}


/** the surface each shot meters its exposure on: the cloth's normal (the hall wide meters on the cloth too) */
const METER_N = (_id: ShotId) => panelFrame('p3').normal;

const section: CinemaSection = {
  async setup(ctx) {
    T = v3Times(ctx);
    SHOTS = shots(T);
    stage = new CStage(ctx);
    AIR0 = stage.hall.air;
    SCHED = panel3Sched(T);
    work = stage.addPanel('p3', panel3(), SCHED);
    // the needle at the working edge of whatever is being stitched (a caption, a banderole, the raised arm)
    needle = new Needle({ thread: WL.walnut, len: 0.055 });
    ctx.group.add(needle.group);
    // the pull back up the hall sees every later panel
    await addOtherPanels(ctx, stage, ['p3']);
    // last: compile the shaders up front (wl-a: a heavy first frame can otherwise come back blank)
    await stage.warm(ctx);
  },
  update(ctx, sub) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const sh = shotAt(sub.frameT);
    const pose = camera(ctx, sh, sub.t, sub.frameT);
    // meter the exposure on what the shot looks at (the cloth, or the label)
    stage.update(ctx.cin, sub, { meter: { p: pose.target, n: METER_N(sh.id) }, ...(sh.id === 'hall' ? { exposure: HALL_EXPOSURE, bloom: HALL_BLOOM } : {}) });
    // the sun in the hall (HALL_SUN): its barred light, the beams, the thinner air; every other shot as before
    const rake = sh.id === 'hall' ? setHallRake(HALL_SUN, dawn(sub.t)) : null;
    stage.hall.air = AIR0 * (rake ? rake.air : 1);
    needleFollow(needle, work, SCHED, sub.frameT);
  },
  lyrics(ctx, t) {
    if (!SHOTS) return { ...LIFE };
    const sh = shotAt(t);
    // the line sits on the wall under the hanging (clean lime-wash), never over a caption or a banderole
    if (sh.id === 'hall') return { ...LIFE, place: 'low' };
    return { ...LIFE, place: ctx.cin.portrait ? 0.8 : 'low' };
  },
};
export default section;
