import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { easeInOutCubic, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { LIFE } from '../look.ts';
import { v3Times, type V3Times } from './c-time.ts';
import { panel3, panel3Sched, P3 } from './v3-panel.ts';
import { CStage, frameRect, needleFollow, panelFrame } from './c-stage.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WL } from '../palette.ts';
import type { Sched } from './c-plan.ts';
import { addOtherPanels } from './c-hanging.ts';

/**
 * V3 · 121.54–135.12 · builder C · PANEL 3, 27 OCTOBER 1962: B-59. One "no".
 *
 * The narrator (`lead`): "Cuban Missile Crisis, a sub with a nuke: three officers had to agree / Two said
 * "launch." One said "no." One voice, and here we still can be". The band comes back in with "Cuban" out of
 * ch1's dead stop. Shots (each chosen on sub.frameT, moving on sub.t):
 *   S1 SHIP     start → SUB_CUT        the destroyer on its Bayeux sea, its caption stitched on "Cuban Missile
 *                                      Crisis,"; the depth charges sink one under the other from "Missile", the
 *                                      bursts on "Crisis," (a small camera kick)
 *   S2 SUB      SUB_CUT → three        down and along the submarine in cutaway to the bow tube; the warhead and
 *                                      A NUCLEAR TORPEDO stitched on "nuke:"
 *   S3 RULE     three → two            the three officers and HERE THREE OFFICERS MUST ALL AGREE TO FIRE, stitched
 *                                      on "three officers had to agree" (16:9 holds the whole caption; 9:16
 *                                      follows the needle along it, then settles on the officers)
 *   S4 LAUNCH   two → said2            LAUNCH from the first officer on "said", LAUNCH from the second on
 *                                      "launch.": the banderoles rise through the hull and the sea
 *   S5 NO       said2 → here           close on the third officer: his arm stitched up, palm out, on "no.", NO
 *                                      rises; the frame HOLDS on the hand ≥ 1.5 s; on "One voice," AND NOBODY FIRED
 *                                      is stitched beside it and the frame eases to take it in
 *   S6 HALL     here → end             "here we still can be": the pull back off the hand, up and along the hall
 *                                      past every later panel (everything after exists because of this "no");
 *                                      THE DAWN's third step, a shaft through the first south window (A's dawn)
 */

// ------------------------------------------------------------------ tweakables
/** S1 → S2 cut: this long after "Crisis," (the bursts have landed) */
const SUB_CUT_AFTER_CRISIS = 1.05;
/** cuts lead their word by this much (s), so the new frame is up before the word */
const CUT_LEAD = 0.1;
/** S5 starts on the second "said" (the third officer turns) */
const NO_CUT_WORD = 'said2' as const;
/** 9:16 S3: the pan from the caption's first half to its second, seconds after "three" (start, end) */
const RULE_PAN: [number, number] = [0.85, 1.35];
/** S6's pull back runs this long from "here" */
const PULL_DUR = 2.35;
/** the camera kick on "Crisis," (world m) and its decay (s) */
const KICK = 0.006;
const KICK_TAU = 0.35;
/** lens */
const FOV = 30;
const APERTURE_CLOSE = 0.006;
/** stopped down for words that must read across the frame */
const APERTURE_READ = 0.002;
const APERTURE_WIDE = 0.012;
/** S6: where the pull back lands (world m): by the wall at eye level, looking east along the hanging, past the crossing screen, to the great east window and the dawn */
const HALL_END = { pos: new THREE.Vector3(15.6, 1.65, 2.4), target: new THREE.Vector3(38.0, 1.8, 0.9), fov: 34 };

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
  sub: { land: { a: [2.15, 0.22, 1.1, 0.3, 12], b: [2.85, 0.21, 0.95, 0.28, 8] }, por: { a: [2.2, 0.22, 0.46, 0.3, 10], b: [3.05, 0.2, 0.42, 0.26, 6] } },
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
    ['hall', T.here],
  ];
  return s.map(([id, t0], i) => ({ id, t0, t1: s[i + 1]?.[1] ?? T.end }));
}

let stage: CStage;
let work: StitchWork;
let needle: Needle;
let SCHED: Sched;
let T: V3Times;
let SHOTS: Shot[];

function shotAt(t: number) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].t0) return SHOTS[i];
  return SHOTS[0];
}

/** the camera for a shot at time t (portrait-aware); every frame a fixed rectangle on the panel (FRAMES) */
function camera(ctx: SectionCtx, sh: Shot, t: number) {
  const cin = ctx.cin;
  const asp = cin.aspect;
  const por = cin.portrait;
  const u = seg(t, sh.t0, sh.t1);
  const F = (r: Rect) => frameRect('p3', r[0], r[1], r[2], r[3], asp, { fov: FOV, room: por ? 0.24 : 0.26, yawDeg: r[4] ?? 0, pitchDeg: r[5] ?? 0 });
  const fr = (id: keyof typeof FRAMES, end: 'a' | 'b') => F(FRAMES[id][por ? 'por' : 'land'][end]);
  let pose: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number };
  let aperture = APERTURE_CLOSE;
  switch (sh.id) {
    case 'ship':
      pose = lerpPose(fr('ship', 'a'), fr('ship', 'b'), smooth(u));
      break;
    case 'sub':
      pose = lerpPose(fr('sub', 'a'), fr('sub', 'b'), easeInOutCubic(u));
      break;
    case 'rule': {
      if (!por) pose = lerpPose(fr('rule', 'a'), fr('rule', 'b'), smooth(u));
      else {
        // 9:16: two holds under the caption: HERE THREE OFFICERS over the officers, then MUST ALL AGREE TO FIRE
        const k = easeInOutCubic(seg(t, T.three + RULE_PAN[0], T.three + RULE_PAN[1]));
        pose = lerpPose(fr('rule', 'a'), fr('rule', 'b'), k);
      }
      break;
    }
    case 'launch':
      pose = lerpPose(fr('launch', 'a'), fr('launch', 'b'), smooth(u));
      break;
    case 'no':
      // close on the third officer; on "One voice," ease to take in AND NOBODY FIRED (the lens stops down so the
      // words beside NO are sharp)
      pose = lerpPose(fr('no', 'a'), fr('no', 'b'), easeInOutCubic(seg(t, T.one2 - 0.05, T.one2 + 0.75)));
      aperture = lerp(APERTURE_CLOSE, APERTURE_READ, seg(t, T.one2 - 0.05, T.one2 + 0.75));
      break;
    case 'hall': {
      const k = easeInOutCubic(seg(t, sh.t0, sh.t0 + PULL_DUR));
      const end = { pos: HALL_END.pos.clone(), target: HALL_END.target.clone(), focus: HALL_END.pos.distanceTo(HALL_END.target) * 0.55, fov: por ? HALL_END.fov + 14 : HALL_END.fov };
      pose = lerpPose(fr('no', 'b'), end, k);
      // keep drifting after the move lands
      pose.pos.x += 0.25 * seg(t, sh.t0 + PULL_DUR, sh.t1);
      aperture = lerp(APERTURE_CLOSE, APERTURE_WIDE, k);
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
    const sh = shotAt(sub.frameT);
    const pose = camera(ctx, sh, sub.t);
    // meter the exposure on what the shot looks at (the cloth, or the label)
    stage.update(ctx.cin, sub, { meter: { p: pose.target, n: METER_N(sh.id) } });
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
