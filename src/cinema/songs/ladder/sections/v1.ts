import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import type { SubFrame } from '../../../cinema.ts';
import { CLIMB } from '../look.ts';
import { A_V1 } from '../copy.ts';
import { Night, levelShot } from '../../../heroes/ld-night.ts';
import { ldSurface, tubeLookOn } from '../../../heroes/ld-neon.ts';
import { Ladder, REACH } from '../../../heroes/ld-ladder.ts';
import { RegisterSign } from '../../../heroes/ld-signs.ts';
import { Figure, climbAt, poseAt } from '../../../heroes/ld-figures.ts';
import type { PoseName } from '../../../heroes/ld-figures-shape.ts';
import { seg, smooth, easeInOutCubic, hit, hash } from '../../../kit/anim.ts';
import { v1Times, beatAfter, checkClimber, type V1Times } from './a-time.ts';
import { ease, dip, kickAt } from './cam.ts';

/**
 * V1 (≈56.52 → ≈68.66; builder A). THE NARRATOR, rapped. THE FOREST OF LADDERS: dozens of AI labs' sign towers
 * across the skyline (ld-night 'forest'), each climber in its own small pool of light, the same black above each.
 *   F1  "Every" → "see" − LOOK_LEAD   "Every AI lab is climbing, can't see a thing": the skyline from above the set
 *                                    roof's parapet: every tower's lit rungs and climber (C's Figure) climbing on
 *                                    the beat, cloud and black above all of them
 *   F2  "see" → "Hands" − 0.1        the nearest lab's climber halts and looks left on "see", right after it (lookL,
 *                                    lookR): can't see a thing; nothing above but dark glass and cloud
 *   F3  "Hands" → "money" − 0.12     "Hands on the rungs,": MACRO: the climber's raised neon hand closes on the dark rung
 *                                    above and the rung strikes under it (the hand in front of the rung, never through it)
 *   F3b "money" − 0.12 → "Each" − 0.1 "hear the money ring": the gold `$` register sign on the tower (D's RegisterSign),
 *                                    the climber soft behind; it rings on "ring": the `$` flashes, coins chase down its chute
 *   F4  "Each" → "One" − 0.1         "Each step up, a smarter machine, five times the pay": the climber steps up onto
 *                                    rung 4 on "step"; its SMARTER AI tag strikes on "smarter"; the ×5 arrow from
 *                                    PAYOUT 3 to 4 on "five"; PAYOUT 4 ($1,250,000,000,000) strikes on "pay"
 *   F5  "One" → 68.66                "One step's the last step. Which one? Can't say.": low on rung 4 looking UP the
 *                                    ladder: identical dark rungs; on "Which" the TOP RUNG? signs above strike one
 *                                    after another up into the cloud (lit: LID.f5), every `??` sputtering, none lit;
 *                                    hold on "say."
 * Words: SHARED via A_V1 (copy.ts); the plates' words are B's (SHARED.rungs, SHARED.plates). Times: a-time.ts › v1Times.
 * The camera rule: every target is level with the lens or above it.
 */

// ---------------------------------------------------------------- tweakables
/** F1's skyline (ld-night `skyline`, as the intro's): the blocks behind the forest in the lit lid were flat grey boxes;
 *  with it they fade up into the lid, their windows lit in irregular rows, tanks and masts on their roofs, slow red
 *  obstruction lights (sweep 7). F1 only: the near shots are about the climbers */
const SKYLINE = 1;
/** the nearest lab's tower (ld-night 'forest' near spot, world) */
const NEAR = { x: -6, y: 1.5, z: -42 };
/** PAYOUT numerals above this rung are hidden until they strike (rungs past 4 are our arithmetic: B's ladder) */
const PAYOUT_GLASS = 4;
/** how many labs stand across the skyline (besides the near one) */
const FOREST_N = 64;
/** forest towers within this distance (m) of the set roof carry rung plates */
const PLATED = 140;
/** F1: the skyline from above the parapet (world) */
// (sweep 7: the 16:9 wide was a thin band of small labs under black at fov 50; at 34 the forest stacks up bigger in
//  depth, and the cloud lid (CLOUD.f1, lower, lit by GLOW.f1) swallows the towers' tops across the whole skyline)
const SKY = { pos: new THREE.Vector3(3, 9.5, -9), target: new THREE.Vector3(-6, 11, -220), drift: 3.0, fov: 25, ppos: new THREE.Vector3(-15, 4.6, -27), ptarget: new THREE.Vector3(9, 7.2, -63), pdrift: 1.2, pfov: 60 };
/** the forest climbers step on beats where hash < STEP_P (an animated sign's loop, each lab on its own phase) */
const STEP_P = 0.4;
/** F2: the nearest climber's look: lookL from "see", lookR LOOK_R s later, back to 'stop' at "thing" end */
const LOOK_LEAD = 0.18;
const LOOK_R = 0.42;
/** the far climbers' in-betweens per step (F1's wide) */
const FOREST_STEP = 10;
/** the hand's rise to the rung on "Hands": turning back to the front this long after "thing", the eased move's length,
 *  and when it lands relative to "Hands" (the fist closes as the word starts) */
const HAND_FROM = 0.0;
const HAND_MOVE = 0.36;
const HAND_CLOSE = 0.0;
/** F2 camera (ladder-local): level with the climber's head, a little right of the ladder */
const LOOKSHOT = { x: 0.9, z: 4.4, pz: 6.2, fov: 40, pfov: 58 };
/** F3: the macro on the left hand closing on rung 4: the camera sits this far from the hand (m, ladder axes), looking past it */
const MACRO = { grip: new THREE.Vector3(-0.38, 1.0, 0.05), off: new THREE.Vector3(-0.16, 0.06, 1.2), poff: new THREE.Vector3(-0.1, 0.06, 1.45), fov: 30, pfov: 44, push: 0.15 };
/** F3, the polish pass (2026-10-23): the macro read as an abstract neon hook. It now stands `back` × further off and
 *  aims `aim` m from the hand (toward his head), so the climber's raised arm, his head and the fist closing on the
 *  rung are all in frame: a neon man's hand on a rung */
/** F3's air and lens (sweep 10, lift 3). This close, the glow a lit figure throws into the haze (half a metre wide) and
 *  the lens's bloom were one flat grey veil over the whole cut-out, and the tubes blown-out strokes in it. `scatter` =
 *  that haze glow against the night's default (1), `bloom` and `halation` = this shot's own (the film's are 0.42 and
 *  0.3), `exposure` = the lens stopped down for a light source this near (1 = the film's). `?tubeglow=0` shows the
 *  shot as it was */
const MACRO_AIR = { scatter: 0.3, bloom: 0.22, halation: 0.12, exposure: 0.7 };
const MACRO_FRAME = { back: 2.1, aim: new THREE.Vector3(0.2, -0.4, 0) };
/** F3 cuts in this long before "Hands", so we see the open hand come up and close */
const MACRO_LEAD = 0.34;
/** F3b: the register shot starts this long before "money"; the camera in front of the roundel (m) */
const REG_LEAD = 0.12;
const REGSHOT = { dist: 2.6, pdist: 3.4, x: -0.55, fov: 40, pfov: 56 };
/** 9:16, the register shot (sweep 10 round 9, critic 9's defect 4): the tall frame caught the right half of rung 1's
 *  red TOP RUNG? plate in its top left corner ("...ung?", cut by two edges) with the read-along lying half on it.
 *  That one plate is unlit while the register shot is on screen in 9:16 (the shots either side do not change; 16:9's
 *  frame ends under it). `?cointop=0` = lit, as it was */
const COIN_TOP_OUT_P = { on: !(typeof location !== 'undefined' && location.search.includes('cointop=0')) };
/** the register sign on the near tower (ladder-local back centre) */
const REGISTER = { at: new THREE.Vector3(3.7, -0.45, 0.15), size: 1.25 };
/** its arms back to the lattice: where they end (ladder-local x), their section (m), their heights either side of its centre */
const REGISTER_ARMS = { x0: 0.8, t: 0.05, dy: [0.34, -0.34] };
/** F4: the 'climb' framing on rung 3.5 (ladder-local) */
const STEPSHOT = { x: -1.3, px: -2.4, y: 4.9, z: 7.6, pz: 11.5, fov: 42, pfov: 60, push: 0.6 };
/** F5: low at rung 4 looking up the TOP RUNG? column (ladder-local), the tilt up on "Which" */
const UP = { cam: new THREE.Vector3(2.6, 1.4, 13), aim: new THREE.Vector3(0.9, 4.2, 0), pcam: new THREE.Vector3(1.5, 2.2, 9.6), paim: new THREE.Vector3(0.95, 6.7, 0), fov: 52, pfov: 60, push: 0.8, tilt: 0.35 };
/** F5's shutter (fraction of a frame) during the tilt (0.2 strobed once the tilt was slowed; 0.35 keeps the letters
 *  readable and the move smooth) */
const F5_SHUTTER = 0.35;
/** F5, sweep 8: rebuilt. It looked up a black wall of unlit plates from beside the column, under a brown lid, the
 *  read-along over the climber. Now the whole idea in one frame, from out in front and low: the climber on his rung
 *  at the foot of the frame, the dark rungs going on up with their embers (`F5_STANDBY`), and on "Which" a `??` strikes
 *  beside each one, up into the rolling cloud (`LID.f5`, `CLOUD.f5`, `F5_FINE`). One slow push (`UP.push` m) and tilt
 *  (`UP.tilt` m the aim rises), from "One" to the cut. Lens and aim are ladder-local (`p…` = 9:16). */
const F5_STANDBY = 0.75;
const F5_FINE = 1;
/** the ?? plates above rung 4 strike this far apart (s), upward from "Which" */
const QSTEP = 0.13;
/** cloud base (world y) per shot, and the city's glow */
const CLOUD = { f1: 22, near: 14.5, f5: 13.2 };
const GLOW = { f1: 2.1, near: 1.2 };
/** F1's cloud lid lit from below by the whole city (ld-night `cloudLit`; sweep 7: at the night's default it read as
 *  near-black over the labs, not a ceiling every lab climbs into) */
const LID = { f1: 2.6, f5: 1.5 };
/** the lit lid's light on the towers, the cans and the roofs under it (ld-night `lidLight`, sweep 7; 0 = none): in F1
 *  the near ladder's cans above rung 4 stood as black slabs against the lit lid; in F5 ("Which one? Can't say.") the
 *  TOP RUNG? column climbed as a black wall into a black sky, so its `??`s "recede into the cloud" with no cloud to see.
 *  F5 now looks up into a lit lid (LID.f5, its base `CLOUD.f5` m over the near roof, low enough that the top cans
 *  fade into it) and the `??`s climb into it and vanish */
const LID_LIGHT = { f1: 0.5, f5: 0.12 };

// ---------------------------------------------------------------- state
let night: Night;
const ladders: Ladder[] = [];
const climbers: Figure[] = [];
const from: number[] = [];
const steps: number[][] = [];
let register: RegisterSign;
let T: V1Times;
let beats: number[] = [];
/** where the near climber's left hand closes on rung 4 (world; measured once in setup from its climbL frame) */
const HAND_AT = new THREE.Vector3();
/** the rung that hand grips (it strikes on "Hands") */
let handRung = 5;

function shotAt(ft: number) {
  if (ft < T.see - LOOK_LEAD) return 1;
  if (ft < T.hands - MACRO_LEAD) return 2;
  if (ft < T.money - REG_LEAD) return 3;
  if (ft < T.each - 0.1) return 6;
  if (ft < T.one - 0.1) return 4;
  return 5;
}

const W = (o: THREE.Object3D, x = 0, y = 0, z = 0) => o.localToWorld(new THREE.Vector3(x, y, z));

function camera(ctx: SectionCtx, sub: SubFrame, shot: number) {
  const cin = ctx.cin;
  const P = cin.portrait;
  const t = sub.t;
  const lad = ladders[0];
  if (shot === 1) {
    const u = smooth(seg(t, T.every - 0.3, T.see));
    // 9:16: along the line of the nearest three labs (the near one 14 m off), each with its lit plates, craning up
    const dr = P ? SKY.pdrift : SKY.drift;
    const pos = (P ? SKY.ppos : SKY.pos).clone().add(new THREE.Vector3(-dr * u, (P ? 1.2 : 0.4) * u, 0));
    levelShot(cin, pos, (P ? SKY.ptarget : SKY.target).clone().add(new THREE.Vector3(-dr * u, 0, 0)), { fov: P ? SKY.pfov : SKY.fov, aperture: P ? 0.02 : 0.0, focus: P ? 15 : undefined });
    return;
  }
  if (shot === 2) {
    const u = smooth(seg(t, T.see - LOOK_LEAD, T.hands));
    const head = W(lad.group, 0, from[0] + 1.75, 0);
    const pos = W(lad.group, LOOKSHOT.x, from[0] + 1.75, (P ? LOOKSHOT.pz : LOOKSHOT.z) - 0.5 * u);
    levelShot(cin, pos, head.clone().add(new THREE.Vector3(0, 0.15, 0)), { fov: P ? LOOKSHOT.pfov : LOOKSHOT.fov, aperture: 0.025 });
    return;
  }
  if (shot === 3) {
    // frontal and tight on the hand on rung 4: before "Hands" on where it will close (its slot in the climbL frame)
    const grip = HAND_AT.clone();
    const aim = grip.clone().add(MACRO_FRAME.aim);
    const drift = smooth(seg(t, T.hands - 0.1, T.money));
    const off = (P ? MACRO.poff : MACRO.off).clone().multiplyScalar(MACRO_FRAME.back * (1 - MACRO.push * drift));
    const cam = aim.clone().add(off);
    levelShot(cin, cam, aim, { fov: P ? MACRO.pfov : MACRO.fov, aperture: 0.005, focus: cam.distanceTo(grip) });
    return;
  }
  if (shot === 6) {
    const reg = W(register.group, 0, 0, 0.1);
    const ring = kickAt(t, T.ring, 0.14);
    const u = smooth(seg(t, T.money - REG_LEAD, T.each));
    const cam = reg.clone().add(new THREE.Vector3(REGSHOT.x - 0.2 * u, 0, (P ? REGSHOT.pdist : REGSHOT.dist) - 0.3 * u)).add(dip(ring, 0.02));
    levelShot(cin, cam, reg.clone().add(new THREE.Vector3(-0.35, 0.05, 0)), { fov: P ? REGSHOT.pfov : REGSHOT.fov, aperture: 0.04, focus: cam.distanceTo(reg) });
    return;
  }
  if (shot === 4) {
    const u = smooth(seg(t, T.each - 0.1, T.one));
    const sx = P ? STEPSHOT.px : STEPSHOT.x;
    const pos = W(lad.group, sx, STEPSHOT.y + 0.4 * u, (P ? STEPSHOT.pz : STEPSHOT.z) - STEPSHOT.push * u);
    const tgt = W(lad.group, sx, STEPSHOT.y + 0.4 * u + 0.25, 0);
    levelShot(cin, pos, tgt, { fov: P ? STEPSHOT.pfov : STEPSHOT.fov, aperture: 0.02 });
    return;
  }
  // F5: the climber low in the frame, the rungs and the `??`s going on up into the cloud (one slow push and tilt)
  const u = ease(t, T.one - 0.1, T.end);
  const c0 = W(lad.group, (P ? UP.pcam : UP.cam).x, (P ? UP.pcam : UP.cam).y, (P ? UP.pcam : UP.cam).z);
  const a0 = W(lad.group, (P ? UP.paim : UP.aim).x, (P ? UP.paim : UP.aim).y, (P ? UP.paim : UP.aim).z);
  const cam = c0.clone().addScaledVector(a0.clone().sub(c0).normalize(), UP.push * u);
  levelShot(cin, cam, a0.add(new THREE.Vector3(0, UP.tilt * u, 0)), { fov: P ? UP.pfov : UP.fov, aperture: 0.012, focus: cam.distanceTo(W(lad.group, 0.9, 5.5, 0)) });
}

const section: CinemaSection = {
  async setup(ctx) {
    T = v1Times(ctx);
    night = await Night.create(ctx.cin, { layout: 'forest', near: [NEAR], towers: FOREST_N });
    ctx.group.add(night.group);
    const camHome = new THREE.Vector3(0, 0, 0);
    // every beat in the verse (the forest climbers step on some of them)
    beats = [];
    for (let k = -2; k < 20; k++) beats.push(beatAfter(ctx, T.every, k));
    night.towers.forEach((tw, i) => {
      const near = i === 0;
      const plated = near || tw.base.distanceTo(camHome) < PLATED;
      const l = new Ladder(near ? { env: ctx.cin.envMap, seed: 40 + i } : { env: ctx.cin.envMap, seed: 40 + i, plates: plated ? 6 : 0, tags: plated, dollars: false, x5: false, cage: plated, rungs: 12 });
      tw.ladderFrame.add(l.group);
      ladders.push(l);
      const c = A_V1.companies[i % A_V1.companies.length];
      const poses: PoseName[] = near ? ['stop', 'offL', 'peerL', 'peerR'] : ['stop'];
      const f = new Figure({ role: 'climber', name: c.name, ladder: l, seed: 40 + i, poses });
      ctx.group.add(f.group);
      climbers.push(f);
      from.push(near ? 3 : 1 + Math.floor(hash(i * 7.31) * 4));
      steps.push(near ? [] : beats.filter((b, k) => hash(i * 13.7 + k * 1.93) < STEP_P));
    });
    // measure the hand once: the climbL frame on rung 4's climb (a fixed point for the macro, not the live figure)
    ctx.cin.scene.updateMatrixWorld(true);
    climbers[0].update(ctx.cin, 0, { ft: 0, pose: 'stop', ladder: ladders[0], rung: from[0] });
    climbers[0].group.updateMatrixWorld(true);
    HAND_AT.copy(climbers[0].slot('handL', 'stop'));
    handRung = Math.max(from[0] + 1, Math.round(ladders[0].group.worldToLocal(HAND_AT.clone()).y));
    register = new RegisterSign({ size: REGISTER.size });
    register.group.position.copy(REGISTER.at);
    night.tower(0).ladderFrame.add(register.group);
    // its steel: two arms back to the tower's lattice (sweep 8: it floated in the air off the tower)
    const steel = ldSurface({ color: '#191a1d', rough: 0.45, metal: 0.5, wet: 0.5 });
    for (const dy of REGISTER_ARMS.dy) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(REGISTER.at.x - REGISTER_ARMS.x0, REGISTER_ARMS.t, REGISTER_ARMS.t), steel);
      arm.position.set((REGISTER.at.x + REGISTER_ARMS.x0) / 2, REGISTER.at.y + dy, REGISTER.at.z - REGISTER_ARMS.t);
      night.tower(0).ladderFrame.add(arm);
    }
  },

  update(ctx, sub) {
    const ft = sub.frameT;
    const shot = shotAt(ft);
    const far = shot === 1;
    const up = shot === 5;
    // the forest: each climber on its own beat loop; its rungs lit to the one it holds
    night.towers.forEach((_, i) => {
      const l = ladders[i];
      const f = climbers[i];
      if (i === 0) return;
      const c = climbAt(ft, steps[i], { from: from[i], rest: 'stop' });
      // the forest is only seen in the wide (small, far): a step of FOREST_STEP drawings is plenty; in the close shots
      // they're out of focus behind the near lab and hold their stance
      if (c.motion) {
        if (!far) c.motion = undefined;
        else c.motion.u = Math.round(c.motion.u * FOREST_STEP) / FOREST_STEP;
      }
      const lit = Array.from({ length: from[i] + 1 }, () => 0).concat(steps[i]);
      l.update(ctx.cin, sub.t, { frameT: ft, rungs: lit, reach: true, payout: from[i], top: from[i], tags: from[i], payoutGlass: PAYOUT_GLASS });
      f.update(ctx.cin, sub.t, { ft, pose: c.pose, motion: c.motion, ladder: l, rung: c.rung });
    });
    // the nearest lab: the climber on rung 3; PAYOUT 4, its tag and the ×5 come with the step onto rung 4
    const l0 = ladders[0];
    const top = [0, 0, 0, T.pay + 0.12].concat([5, 6, 7, 8, 9, 10].map((k) => T.which + (k - 5) * QSTEP));
    if (COIN_TOP_OUT_P.on && ctx.cin.portrait && shot === 6) top[0] = Infinity;
    // rungs to the one its hands hold are lit; the rung its raised hand closes on strikes on "Hands"
    // (and the next one when his hand closes on it after the step onto rung 4: he must never hold a dark rung)
    const rungs = Array.from({ length: handRung + 1 }, (_, k) => (k === handRung ? T.step + REACH.lag : k + 1 === handRung ? T.hands + 0.04 : 0));
    l0.update(ctx.cin, sub.t, { frameT: ft, rungs, payout: [0, 0, 0, T.pay], top, tags: [0, 0, 0, T.smarter], x5: [0, 0, T.five], payoutGlass: PAYOUT_GLASS, standby: up ? F5_STANDBY : 0 });
    // one hand off the rung, peering round into the dark ("can't see a thing"); it comes up and closes on the rung on
    // "Hands" (the rung strikes round the fist); the step onto rung 4 on "step"
    const c = climbAt(ft, [T.step], { from: from[0], first: 'R' });
    const peer = c.motion
      ? c
      : poseAt(ft, [[T.see, 'peerL'], [T.see + LOOK_R, 'peerR'], [T.thingEnd + HAND_FROM, 'offL'], [T.hands + HAND_CLOSE, 'stop']], { first: 'offL', dur: HAND_MOVE, rung: from[0] });
    const rung = c.rung;
    climbers[0].update(ctx.cin, sub.t, { ft, pose: peer.pose, motion: peer.motion, ladder: l0, rung });
    checkClimber('v1/near-climber', sub.t, climbers[0], l0, rung);
    register.update(ft, { on: T.every - 1, ring: T.ring, cin: ctx.cin });
    register.group.visible = !up; // (F5's lens would catch half of it at the foot of the frame)
    // the camera after the figures (F3 aims at the hand's slot), the night after the camera (the sky follows the lens)
    camera(ctx, sub, shot);
    night.update(ctx.cin, sub.t, { frameT: ft, cloudBase: far ? CLOUD.f1 : night.tower(0).roofY + (up ? CLOUD.f5 : CLOUD.near), glow: far ? GLOW.f1 : GLOW.near, cloudLit: far ? LID.f1 : up ? LID.f5 : 1, lidLight: far ? LID_LIGHT.f1 : up ? LID_LIGHT.f5 : 0, skyline: far ? SKYLINE : 0 , cloudFine: up ? F5_FINE : 0, scatter: shot === 3 && tubeLookOn() ? MACRO_AIR.scatter : 1 });
    const g = ctx.cin.grade;
    g.bloom = 0.42;
    g.bloomRadius = 0.85;
    g.halation = 0.3;
    if (shot === 3 && tubeLookOn()) {
      // F3, the fists close on the rung: the tubes' glow in the air and the lens stays tight (MACRO_AIR)
      g.bloom = MACRO_AIR.bloom;
      g.halation = MACRO_AIR.halation;
      g.exposure = MACRO_AIR.exposure;
    }
    g.vignette = 0.42;
    g.grain = 0.055;
    g.contrast = 1.08;
    g.flash = 0.05 * hit(ft, T.ring, 0.1);
    g.flashColor = [1, 0.85, 0.5];
  },

  // a short shutter while the camera tilts up the ?? column (the plates' letters stay crisp)
  shutter: (_ctx, t) => (T && shotAt(t) === 5 ? F5_SHUTTER : 0.5),

  lyrics(ctx, t) {
    // after the cut to the boss, V4's last words leave from the top (the boss's line hangs there), so they rise out
    // of its way instead of hanging over THE BOSS (the 68.66 seam)
    if (T && t >= T.end) return { ...CLIMB, place: 'high' };
    const s = T ? shotAt(t) : 1;
    // (9:16 keeps the top slot in F5 too: low, the card lay across the climber's legs and his rung while the sky above
    //  him was free, sweep 10, critic 3 #2)
    if (s === 5 && !ctx.cin.portrait) return { ...CLIMB, place: 'low', x: 0.56 };
    return { ...CLIMB, place: 'high' };
  },
};
export default section;
