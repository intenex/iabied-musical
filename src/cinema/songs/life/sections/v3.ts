import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { easeInOutCubic, hit, lerp, seg, shake, smooth } from '../../../kit/anim.ts';
import { LIFE } from '../look.ts';
import { v3Times, type V3Times } from './c-time.ts';
import { panel3, panel3Sched, P3 } from './v3-panel.ts';
import { StandInStage, frameRect, P } from './c-stage.ts';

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
/** S6's pull back runs this long from "here" */
const PULL_DUR = 2.35;
/** the camera kick on "Crisis," (world m) and its decay (s) */
const KICK = 0.006;
const KICK_TAU = 0.35;
/** lens */
const FOV = 30;
const APERTURE_CLOSE = 0.004;
const APERTURE_WIDE = 0.012;
/** S6: the high vantage at the end of the pull back (world m) and what it looks at */
const HALL_END = { pos: new THREE.Vector3(18.6, 4.9, 8.6), target: new THREE.Vector3(37.5, 1.5, 1.2), fov: 44 };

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

let stage: StandInStage;
let T: V3Times;
let SHOTS: Shot[];

function shotAt(t: number) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].t0) return SHOTS[i];
  return SHOTS[0];
}

/** the camera for a shot at time t (portrait-aware); everything a fixed point on the panel */
function camera(ctx: SectionCtx, sh: Shot, t: number) {
  const cin = ctx.cin;
  const asp = cin.aspect;
  const por = cin.portrait;
  const u = seg(t, sh.t0, sh.t1);
  const fr = (cx: number, cy: number, w: number, h: number, o: Parameters<typeof frameRect>[6] = {}) => frameRect('p3', cx, cy, w, h, asp, { fov: FOV, room: por ? 0.24 : 0.2, ...o });
  let pose: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number };
  let aperture = APERTURE_CLOSE;
  switch (sh.id) {
    case 'ship': {
      // the ship, the sinking charges and the first caption; a slow push in and drift east
      const a = por ? fr(0.85, 0.27, 0.62, 0.42, { yawDeg: -6 }) : fr(0.95, 0.25, 1.75, 0.42, { yawDeg: -8, pitchDeg: 3 });
      const b = por ? fr(1.05, 0.25, 0.5, 0.36, { yawDeg: -4 }) : fr(1.05, 0.25, 1.55, 0.38, { yawDeg: -5, pitchDeg: 2 });
      pose = lerpPose(a, b, smooth(u));
      break;
    }
    case 'sub': {
      // along the hull to the bow tube
      const a = por ? fr(2.0, 0.2, 0.42, 0.3, { yawDeg: 10 }) : fr(2.0, 0.2, 1.1, 0.3, { yawDeg: 12 });
      const b = por ? fr(3.25, 0.18, 0.36, 0.26, { yawDeg: 6 }) : fr(3.0, 0.2, 0.95, 0.28, { yawDeg: 8 });
      pose = lerpPose(a, b, easeInOutCubic(u));
      break;
    }
    case 'rule': {
      if (!por) {
        // the officers and the whole caption above them, held to read
        const a = fr(2.55, 0.25, 1.9, 0.4, { pitchDeg: -2 });
        const b = fr(2.52, 0.25, 1.82, 0.4, { pitchDeg: -2 });
        pose = lerpPose(a, b, smooth(u));
      } else {
        // 9:16: follow the needle along the caption, then settle on the officers under it
        const cap = SHARED_CAP2;
        const k = seg(t, T.three, T.agree + 0.15);
        const xa = lerp(cap.x0 + 0.17, cap.x1 - 0.17, smooth(k));
        const a = fr(xa, 0.34, 0.4, 0.2);
        const b = fr(2.42, 0.25, 0.42, 0.36);
        pose = lerpPose(a, b, smooth(seg(t, T.agree + 0.1, sh.t1)));
      }
      break;
    }
    case 'launch': {
      const a = por ? fr(2.2, 0.25, 0.5, 0.3) : fr(2.35, 0.24, 1.15, 0.33);
      const b = por ? fr(2.22, 0.25, 0.47, 0.3) : fr(2.38, 0.245, 1.08, 0.32);
      pose = lerpPose(a, b, smooth(u));
      break;
    }
    case 'no': {
      // close on the third officer; on "One voice," ease to take in AND NOBODY FIRED
      const a = por ? fr(2.63, 0.25, 0.22, 0.24) : fr(2.64, 0.245, 0.4, 0.22, { yawDeg: -4 });
      const b = por ? fr(2.95, 0.28, 0.66, 0.2) : fr(2.95, 0.265, 0.95, 0.24, { yawDeg: -3 });
      pose = lerpPose(a, b, easeInOutCubic(seg(t, T.one2 - 0.05, T.one2 + 0.75)));
      break;
    }
    case 'hall': {
      const a = por ? fr(2.95, 0.28, 0.66, 0.2) : fr(2.95, 0.265, 0.95, 0.24, { yawDeg: -3 });
      const k = easeInOutCubic(seg(t, sh.t0, sh.t0 + PULL_DUR));
      const end = { pos: HALL_END.pos.clone(), target: HALL_END.target.clone(), focus: HALL_END.pos.distanceTo(HALL_END.target) * 0.55, fov: por ? HALL_END.fov + 14 : HALL_END.fov };
      pose = lerpPose(a, end, k);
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
}

function lerpPose(a: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number }, b: { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number }, k: number) {
  return { pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), focus: lerp(a.focus, b.focus, k), fov: lerp(a.fov, b.fov, k) };
}

/** caption 2's span (panel-local x), for the 9:16 needle-follow (the plan fits it to x 1.72 + 1.75) */
const SHARED_CAP2 = { x0: 1.85, x1: 3.45 };

const section: CinemaSection = {
  async setup(ctx) {
    T = v3Times(ctx);
    SHOTS = shots(T);
    ctx.cin.renderer.shadowMap.enabled = true;
    stage = new StandInStage(ctx.cin);
    stage.addPanel('p3', panel3(), panel3Sched(T), ctx.cin);
    ctx.group.add(stage.group);
  },
  prepare(_ctx, t) {
    stage.draw(t);
  },
  update(ctx, sub) {
    const sh = shotAt(sub.frameT);
    camera(ctx, sh, sub.t);
    stage.light(sub.t);
    stage.aimSun(P('p3', P3.poi.sub[0], 0.25), 12, 40);
    const g = ctx.cin.grade;
    g.exposure = 1.0;
    g.vignette = 0.3;
    g.grain = 0.04;
    g.bloom = 0.2;
    g.saturation = 0.95;
    ctx.cin.scene.background = new THREE.Color('#2a2622');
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
