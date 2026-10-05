import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { easeInOutCubic, lerp, seg, smooth } from '../../../kit/anim.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { SHARED } from '../copy.ts';
import { LIFE } from '../look.ts';
import { aloneTimes, type AloneTimes } from './c-time.ts';
import { panel5, panel5Sched, panel5Back, panel5BackSched, P5 } from './alone-panel.ts';
import { CStage, frameRect, lectern, needleFollow, P, panelFrame } from './c-stage.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WL } from '../palette.ts';
import type { Sched } from './c-plan.ts';

/**
 * ALONE · 135.12–163.04 · builder C · PANEL 5, 2023–2026: NOT ALONE. It hangs on the crossing screen (its front
 * faces west, its back east), so the camera can go round it.
 *
 * The skeptic (`duet`): "Wouldn't it be silly if nobody wanted to die / But everybody thought they were alone, so
 * nobody would try?"; the narrator (`lead`; the band drops out ≈149–155.5): "Twenty twenty-six: over a thousand
 * building AI signed their names / Asking for a way to slow it down. They're worried just the same"; the choir
 * (`choir`): "You're not alone!". Shots (chosen on sub.frameT, moving on sub.t):
 *   S1 ROW      start → but           the front: a truck along the row of little houses, a person in each window;
 *                                     their banderoles IS IT ONLY ME? worked one after another; the caption
 *   S2 ROUND    but → alone           "But everybody thought they were alone,": the camera swings off the row and
 *                                     round the free end of the screen (its post) to THE BACK, landing on "alone,"
 *   S3 BACK     alone → twenty        the back of the cloth: knots, ends, and ONE THREAD running from every window
 *                                     to the next; the camera follows it along the row ("so nobody would try?")
 *   S4 SIGN     twenty → asking       the front again: the letter, its head and PLEASE FIND A WAY TO SLOW IT DOWN;
 *                                     the signatures worked faster and faster to a thousand as the frame pulls
 *                                     back; HERE OVER A THOUSAND … on "thousand"
 *   S5 LABEL    asking → youre        the panel's museum label on its lectern before the screen, held to read
 *                                     (9:16 reads it block by block)
 *   S6 REVEAL   youre → end           "You're not alone!": THE DAWN's fourth step, the sun shines through the
 *                                     linen from behind; the one thread shows through as a shadow joining every
 *                                     signature and every house; on "alone!" THEY WERE NOT ALONE couched in gold
 */

// ------------------------------------------------------------------ tweakables
/** cuts lead their word by this much (s) */
const CUT_LEAD = 0.1;
/** S2: the swing round the screen's free end lands this long before "alone," (s) */
const ROUND_LAND = 0.05;
/** S6: the push in from the whole screen (the web) to the gold, seconds relative to "alone!" (start, end) */
const REVEAL_PAN: [number, number] = [-0.42, 0.05];
/** 9:16: the follow along the gold as it's couched (s after "alone!": start, end) */
const GOLD_FOLLOW: [number, number] = [0.05, 0.6];
/** the sun through Panel 5's linen before and at the reveal, the one thread's shadow before it (none), and the rise (s) */
const BACKLIT = { before: 0.0, threadBefore: 0.0, after: 1.8, rise: 0.55 };
/** the needle follows the first this-many signatures (after that the signing is too fast to follow) */
const NEEDLE_SIGS = 24;
/** the hall's sunlit air in alone's shots (wl-hall's default), and the reveal's exposure (× the metered one) */
const AIR = 0.014;
const REVEAL_EXPOSURE = 0.8;
/** lens */
const FOV = 30;
const APERTURE = 0.006;
/** the lectern by the screen's free (south) end, out of the reveal's view (world: floor point; its reader stands to the west) */
const LECTERN_AT = new THREE.Vector3(28.15, 0, 6.5);

type Rect = [cx: number, cy: number, w: number, h: number, yawDeg?: number, pitchDeg?: number];
/** framings on Panel 5 (panel-local m: centre x, y, width, height, eye yaw and pitch, degrees), start a / end b */
const FRAMES: Record<'row' | 'back' | 'sign' | 'web' | 'gold', { land: { a: Rect; b: Rect }; por: { a: Rect; b: Rect } }> = {
  // the truck along the row, north to south (reading order from the west)
  row: { land: { a: [0.55, 0.255, 0.9, 0.3, -10], b: [2.05, 0.255, 0.9, 0.3, -6] }, por: { a: [0.35, 0.25, 0.42, 0.3, -8], b: [2.2, 0.25, 0.42, 0.3, -5] } },
  // the back: along the thread, from the last house back up the row (the back is mirrored)
  back: { land: { a: [2.15, 0.21, 0.85, 0.24, 14], b: [1.0, 0.21, 1.0, 0.26, 8] }, por: { a: [2.2, 0.21, 0.42, 0.26, 12], b: [1.4, 0.21, 0.46, 0.27, 6] } },
  // the letter and the first signatures (a), the field of a thousand (b)
  sign: { land: { a: [2.95, 0.25, 0.64, 0.23, -12], b: [3.75, 0.25, 2.3, 0.34, -4] }, por: { a: [2.95, 0.25, 0.6, 0.24], b: [3.3, 0.25, 0.95, 0.34] } },
  // the reveal: the web through the signatures (a) → the houses and the gold (b)
  // the whole screen in the sun from behind: the one thread joining every house and every signature (a), drifting
  web: { land: { a: [2.45, 0.25, 3.5, 0.34], b: [2.25, 0.26, 3.2, 0.32] }, por: { a: [1.28, 0.27, 1.6, 0.3], b: [1.28, 0.28, 1.5, 0.28] } },
  gold: { land: { a: [1.28, 0.31, 2.02, 0.24], b: [1.28, 0.315, 1.9, 0.22] }, por: { a: [0.92, 0.33, 0.84, 0.14], b: [1.66, 0.33, 0.84, 0.14] } },
};

type ShotId = 'row' | 'round' | 'back' | 'sign' | 'label' | 'reveal';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}

function shots(T: AloneTimes): Shot[] {
  const s: [ShotId, number][] = [
    ['row', T.start],
    ['round', T.but - CUT_LEAD],
    ['back', T.alone - ROUND_LAND],
    ['sign', T.twenty - CUT_LEAD],
    ['label', T.asking - CUT_LEAD],
    ['reveal', T.youre - CUT_LEAD],
  ];
  return s.map(([id, t0], i) => ({ id, t0, t1: s[i + 1]?.[1] ?? T.end }));
}

let stage: CStage;
let work: StitchWork;
let needle: Needle;
let SCHED: Sched;
let T: AloneTimes;
let SHOTS: Shot[];
let label: WlLabel;

function shotAt(t: number) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].t0) return SHOTS[i];
  return SHOTS[0];
}

type Pose = { pos: THREE.Vector3; target: THREE.Vector3; focus: number; fov: number };
const lerpPose = (a: Pose, b: Pose, k: number): Pose => ({ pos: a.pos.clone().lerp(b.pos, k), target: a.target.clone().lerp(b.target, k), focus: lerp(a.focus, b.focus, k), fov: lerp(a.fov, b.fov, k) });

/** a frame of the BACK of Panel 5: the same rectangle seen from the east (mirror the pose through the cloth) */
function backPose(p: Pose): Pose {
  const f = panelFrame('p5');
  const mirror = (v: THREE.Vector3) => {
    const d = v.clone().sub(f.origin).dot(f.normal);
    return v.clone().addScaledVector(f.normal, -2 * d);
  };
  return { pos: mirror(p.pos), target: mirror(p.target), focus: p.focus, fov: p.fov };
}

function camera(ctx: SectionCtx, sh: Shot, t: number) {
  const cin = ctx.cin;
  const por = cin.portrait;
  const u = seg(t, sh.t0, sh.t1);
  const F = (r: Rect) => frameRect('p5', r[0], r[1], r[2], r[3], cin.aspect, { fov: FOV, room: por ? 0.24 : 0.26, yawDeg: r[4] ?? 0, pitchDeg: r[5] ?? 0 });
  const fr = (id: keyof typeof FRAMES, end: 'a' | 'b') => F(FRAMES[id][por ? 'por' : 'land'][end]);
  let pose: Pose;
  switch (sh.id) {
    case 'row':
      pose = lerpPose(fr('row', 'a'), fr('row', 'b'), smooth(u));
      break;
    case 'round': {
      // swing off the row's end, round the post at the screen's free end, onto the back
      const a = fr('row', 'b');
      const b = backPose(fr('back', 'a'));
      const end = P('p5', P5_END, 0.9);
      const k = easeInOutCubic(u);
      // the arc: around the free end at a radius that clears the post
      const R = 2.4;
      const a0 = Math.atan2(a.pos.z - end.z, a.pos.x - end.x);
      const a1 = Math.atan2(b.pos.z - end.z, b.pos.x - end.x);
      let da = a1 - a0;
      // go round the south (free) end: the arc passes through +z of the post
      if (da < 0) da += Math.PI * 2;
      const ang = a0 + da * k;
      const rr = lerp(a.pos.clone().setY(end.y).distanceTo(end), b.pos.clone().setY(end.y).distanceTo(end), k) + R * Math.sin(Math.PI * k) * 0.6;
      const pos = new THREE.Vector3(end.x + Math.cos(ang) * rr, lerp(a.pos.y, b.pos.y, k) + 0.35 * Math.sin(Math.PI * k), end.z + Math.sin(ang) * rr);
      const tgt = a.target.clone().lerp(b.target, smooth(seg(k, 0.15, 0.95))).lerp(end, 0.5 * Math.sin(Math.PI * k));
      pose = { pos, target: tgt, focus: pos.distanceTo(tgt), fov: lerp(a.fov, b.fov, k) + 8 * Math.sin(Math.PI * k) };
      break;
    }
    case 'back':
      pose = backPose(lerpPose(fr('back', 'a'), fr('back', 'b'), smooth(u)));
      break;
    case 'sign': {
      // hold on the letter as it is worked, then pull back with the signing
      const k = smooth(seg(t, T.twenty + 0.9, T.names + 0.3));
      pose = lerpPose(fr('sign', 'a'), fr('sign', 'b'), k);
      break;
    }
    case 'label': {
      const blocks = label.blockCount;
      // 16:9: the whole card; 9:16: the card edge to edge (its width binds), drifting down it as it's read
      if (!por) pose = labelPose(cin.aspect, 0.66);
      else {
        const a = labelPose(cin.aspect, 0.94, [0, Math.min(2, blocks - 1)]);
        const b = labelPose(cin.aspect, 0.94, [Math.max(0, blocks - 3), blocks - 1]);
        pose = lerpPose(a, b, smooth(seg(t, sh.t0 + 1.2, sh.t1 - 0.6)));
      }
      break;
    }
    case 'reveal': {
      const k = easeInOutCubic(seg(t, T.alone2 + REVEAL_PAN[0], T.alone2 + REVEAL_PAN[1]));
      const web = lerpPose(fr('web', 'a'), fr('web', 'b'), smooth(seg(t, sh.t0, T.alone2 + REVEAL_PAN[0])));
      pose = lerpPose(web, fr('gold', 'a'), k);
      // 16:9: a slow push on the whole gold line; 9:16: the camera follows the couching, THEY WERE → NOT ALONE
      pose = lerpPose(pose, fr('gold', 'b'), por ? easeInOutCubic(seg(t, T.alone2 + GOLD_FOLLOW[0], T.alone2 + GOLD_FOLLOW[1])) : smooth(seg(t, T.alone2, sh.t1 + 0.6)));
      break;
    }
  }
  cin.shot(pose.pos, pose.target, { fov: pose.fov, focus: pose.focus, aperture: APERTURE });
  return pose;
}

/** the label on its lectern, square-on, the card in the frame's upper part (the read-along line under it) */
function labelPose(aspect: number, fill: number, blocks?: readonly [number, number]): Pose {
  let box: { u0: number; v0: number; u1: number; v1: number } | undefined;
  if (blocks) {
    const a = label.blockAt(blocks[0]), b = label.blockAt(blocks[1]);
    box = { u0: Math.min(a.u0, b.u0), u1: Math.max(a.u1, b.u1), v0: Math.min(a.v0, b.v0), v1: Math.max(a.v1, b.v1) };
  }
  const p = label.frameOn({ fov: FOV, aspect, fill, box });
  // lift the card above the lyric's band: move the eye and the target down the card's up axis
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(label.group.quaternion);
  const th = Math.tan(((FOV / 2) * Math.PI) / 180) * p.focus;
  p.pos.addScaledVector(up, -th * 0.22);
  p.target.addScaledVector(up, -th * 0.22);
  return p;
}

/** the screen's free (south) end, panel-local x */
const P5_END = 5.0;

/** the surface each shot meters on: the front of the screen, its back, or the label's face */
const METER_N = (id: ShotId) => (id === 'back' || id === 'round' ? panelFrame('p5').normal.clone().negate() : id === 'label' ? label.normal() : panelFrame('p5').normal);

const section: CinemaSection = {
  async setup(ctx) {
    T = aloneTimes(ctx);
    SHOTS = shots(T);
    stage = new CStage(ctx);
    SCHED = panel5Sched(T);
    // couched gold has no back to speak of (its ends are plunged and tied off), so THEY WERE NOT ALONE is its own
    // work without the back's travelling threads; everything else is worked with its back (the one thread)
    const plan = panel5();
    const isGold = (it: { id?: string }) => (it.id ?? '').startsWith('p5.reveal');
    work = stage.addPanel('p5', { items: plan.items.filter((it) => !isGold(it)) }, [...SCHED, ...panel5BackSched(T)], { back: true, backThreads: panel5Back().items });
    stage.addPanel('p5', { items: plan.items.filter(isGold) }, SCHED, { borders: false, key: 'p5.gold' });
    // the needle at the working edge (the banderoles, the letter, the first signatures; the gold on "alone!")
    needle = new Needle({ thread: WL.walnut, len: 0.055 });
    ctx.group.add(needle.group);
    const lec = lectern(ctx.cin, LECTERN_AT, -Math.PI / 2);
    ctx.group.add(lec.group);
    label = await WlLabel.create(ctx.cin, { label: SHARED.panels.alone.label, id: 'life/alone/label', width: 0.3 });
    label.set({ pos: lec.labelPos, yaw: lec.labelYaw, pitch: lec.labelPitch });
    ctx.group.add(label.group);
    // last: compile the shaders up front (wl-a: a heavy first frame can otherwise come back blank)
    await stage.warm(ctx);
  },
  update(ctx, sub) {
    const sh = shotAt(sub.frameT);
    const pose = camera(ctx, sh, sub.t);
    // THE DAWN's fourth step puts the sun on the screen's back; the reveal ramps how much comes through the linen
    // and how strongly the one thread's shadow shows on the front
    const k = smooth(seg(sub.t, T.youre, T.youre + BACKLIT.rise));
    stage.backlit('p5', lerp(BACKLIT.before, BACKLIT.after, k), lerp(BACKLIT.threadBefore, BACKLIT.after, k));
    // meter the exposure on what the shot looks at (the cloth, or the label)
    // the reveal meters on the gold itself and keeps the sunlit air out of it (the gold must read gold)
    stage.hall.air = sh.id === 'reveal' ? 0 : AIR;
    const meterP = sh.id === 'reveal' ? P('p5', P5.poi.gold[0], P5.poi.gold[1]) : pose.target;
    stage.update(ctx.cin, sub, { meter: { p: meterP, n: METER_N(sh.id) }, exposure: sh.id === 'reveal' ? REVEAL_EXPOSURE : 1 });
    // a label read: no bloom or halation, so its ink stays crisp
    if (sh.id === 'label') labelGrade(ctx.cin);
    // only on the front's work; a signature's needle only while the signing is slow enough to follow
    needleFollow(needle, work, SCHED, sub.frameT, (p) => p !== 'p5.reveal' && (!p.startsWith('p5.sig.') || Number(p.split('.')[2]) < NEEDLE_SIGS));
  },
  shutter(_ctx, t) {
    // the swing round the screen is fast: a shorter shutter keeps the cloth from smearing
    return SHOTS && shotAt(t).id === 'round' ? 0.25 : 0.5;
  },
  lyrics(ctx, t) {
    if (!SHOTS) return { ...LIFE };
    const sh = shotAt(t);
    if (sh.id === 'label') return { ...LIFE, place: 'low' };
    return { ...LIFE, place: ctx.cin.portrait ? 0.8 : 'low' };
  },
};
export default section;
