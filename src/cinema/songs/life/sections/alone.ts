import * as THREE from 'three';
import type { CinemaSection, SectionCtx } from '../../../song.ts';
import { lerp, seg, smooth } from '../../../kit/anim.ts';
import { cruise, mj } from './cam.ts';
import { WlLabel, labelGrade } from '../../../heroes/wl-label.ts';
import { SHARED, C_ALONE } from '../copy.ts';
import { LIFE } from '../look.ts';
import { aloneTimes, type AloneTimes } from './c-time.ts';
import { panel5, panel5Sched, panel5Back, panel5BackSched, P5 } from './alone-panel.ts';
import { CStage, frameRect, lectern, needleFollow, P, panelFrame } from './c-stage.ts';
import { panelPoint } from '../../../heroes/wl-hall.ts';
import { Needle, type StitchWork } from '../../../heroes/wl-stitch.ts';
import { WL, setVoid } from '../palette.ts';
import { LABEL_W, WHOLE_CARD, LATER_MEDIUM } from './d-label-shot.ts';
import type { Sched } from './c-plan.ts';

/**
 * ALONE · 135.12–163.04 · builder C · PANEL 5, 2023–2026: NOT ALONE. It hangs on the crossing screen (its front
 * faces west, its back east), so the camera can go round it.
 *
 * The skeptic (`duet`): "Wouldn't it be silly if nobody wanted to die / But everybody thought they were alone, so
 * nobody would try?"; the narrator (`lead`; the band drops out ≈149–155.5): "Twenty twenty-six: over a thousand
 * building AI signed their names / Asking for a way to slow it down. They're worried just the same"; the choir
 * (`choir`): "You're not alone!". Shots (chosen on sub.frameT, moving on sub.t):
 *   S1 ROW      start → alone         the front: one slow truck along the row of little houses, a person in each
 *                                     window; their banderoles IS IT ONLY ME? worked one after another; the caption
 *   (S2 ROUND, the swing round the screen's free end, is gone since the polish pass, 2026-10-23: a 1.9 s whip;
 *    "alone," now cuts straight to the back)
 *   S3 BACK     alone → twenty        the back of the cloth: knots, ends, and ONE THREAD running from every window
 *                                     to the next; the camera follows it along the row ("so nobody would try?")
 *   S4 SIGN     twenty → asking       the front again: the letter, its head and PLEASE FIND A WAY TO SLOW IT DOWN;
 *                                     the signatures worked faster and faster to a thousand as the frame pulls
 *                                     back; HERE OVER A THOUSAND … on "thousand"
 *   S5 LABEL    asking → youre        the panel's museum label on its lectern before the screen, held to read
 *                                     (9:16 reads it block by block)
 *   S6 REVEAL   youre → end           "You're not alone!": THE DAWN's fourth step, the sun shines through the
 *                                     linen from behind; the one thread shows through as a shadow joining every
 *                                     signature and every house; on "alone!" THEY WERE NOT ALONE couched in gold;
 *                                     one slow push from the whole screen onto the houses and the gold (16:9), one
 *                                     slow pan along the gold band as it's laid and couched (9:16)
 */

// ------------------------------------------------------------------ tweakables
/** cuts lead their word by this much (s) */
const CUT_LEAD = 0.1;
/** the cut to the back lands this long before "alone," (s) */
const ROUND_LAND = 0.05;
/** the back shot holds still on its label and the first houses until this word, then follows the thread (window 4:
 * a first-time viewer reads "the back of the cloth" before anything moves) */
const BACK_TRUCK_WORD: keyof AloneTimes = 'so';
/** the small museum label on the back of the cloth (copy.ts C_ALONE.backLabel): its centre on the panel (panel-local
 * m, in the blank linen over the banderoles, south of the caption's end), card width and type size (m), and how far
 * it stands off the cloth; shown only in the back shot */
const BACK_LABEL = { x: 2.2, y: 0.342, w: 0.34, body: 0.017, thick: 0.0012, standoff: 0.0015, shadow: 0.35 };
/** S6, 16:9 (sweep 9, critic #11): one slow pan along the gold band as it's laid and couched, THEY WERE (a) → NOT ALONE
 * (b), the houses' row under it in the sun through the linen, as the 9:16 does (FRAMES.gold.land). It was one push from
 * the whole screen 3 m across (half the frame bare floor, the gold a thin strip) onto the band 1.95 m across */
const REVEAL_PAN = { ramp: 0.4, a: [0.98, 0.3, 1.18, 0.3, -8] as Rect, b: [1.36, 0.3, 1.5, 0.3, -24] as Rect };
/** S6, 9:16: the pan along the gold band runs at an even pace with eased ends (cam.ts cruise: this share of the move
 * at each end speeding up / slowing down), so the nearer framing stays under ~25 px/frame */
const GOLD_PAN_RAMP = 0.4;
/** the sun through Panel 5's linen before and at the reveal, the one thread's shadow before it (none), and the rise (s) */
const BACKLIT = { before: 0.0, threadBefore: 0.0, after: 1.8, rise: 0.55 };
/** the needle follows the first this-many signatures (after that the signing is too fast to follow) */
const NEEDLE_SIGS = 24;
/** the hall's sunlit air in alone's shots (wl-hall's default), and the reveal's exposure (× the metered one) */
const AIR = 0.003;
const REVEAL_EXPOSURE = 0.8;
/** lens */
const FOV = 30;
const APERTURE = 0.006;
/** S5, 16:9: the label read from a little below square-on (m in the card's plane: a slight angle, so the lectern's oak
 * top and the brass ledge under the card read as a thing, not a flat brown ground; sideways it turned the card's
 * lines aslant; sweep 7) and how much of the frame the card fills */
const LABEL_VIEW = { offset: [0.015, -0.07] as [number, number], fill: 0.62 };
/** S5, 9:16 (sweep 7, window 11): the card printed narrower with bigger type (d-label-shot `LABEL_W`, as the other
 * labels' 9:16 cards) and framed whole, its edges and a sliver of the lectern's oak each side filling `fill` of the
 * width, with one slow push in over the hold (`push`, a share of the distance, min-jerk). It was the 0.3 m card edge to
 * edge on its type, its sides bled off the frame, the small print too small for a phone, drifting down the card */
const LABEL_VIEW_P = { fill: 0.94, push: 0.03 };
/** the lectern by the screen's free (south) end, out of the reveal's view (world: floor point; its reader stands to the west) */
const LECTERN_AT = new THREE.Vector3(28.15, 0, 6.5);

type Rect = [cx: number, cy: number, w: number, h: number, yawDeg?: number, pitchDeg?: number];
/** framings on Panel 5 (panel-local m: centre x, y, width, height, eye yaw and pitch, degrees), start a / end b */
const FRAMES: Record<'row' | 'back' | 'sign' | 'gold', { land: { a: Rect; b: Rect }; por: { a: Rect; b: Rect } }> = {
  // the truck along the row, north to south (reading order from the west)
  row: { land: { a: [0.55, 0.255, 0.9, 0.3, -10], b: [2.05, 0.255, 0.9, 0.3, -6] }, por: { a: [0.5, 0.25, 0.5, 0.3, -8], b: [1.95, 0.25, 0.5, 0.3, -5] } },
  // the back: held on its label and the last houses (a), then along the thread back up the row (b; the back is
  // mirrored); the move is shorter since it starts on BACK_TRUCK_WORD, so it stays as calm (~22 px/f)
  back: { land: { a: [2.15, 0.23, 0.85, 0.24, 14], b: [1.4, 0.23, 1.0, 0.26, 8] }, por: { a: [2.2, 0.21, 0.42, 0.26, 12], b: [1.68, 0.21, 0.46, 0.27, 6] } },
  // the letter and the first signatures (a), the field of a thousand (b); 9:16 trucks from the letter to the field as
  // HERE OVER A THOUSAND … is stitched over them, landing on WHO BUILD AI SIGN THEIR NAMES whole (the frame's left
  // edge in the gap after THOUSAND) and the eye higher, so the cloth sits in the frame's middle over the read-along
  // (mv-sweep-3: b at 3.3, 0.95 wide cut the caption at both edges, the panel in the top third over bare floor)
  sign: { land: { a: [2.95, 0.25, 0.64, 0.23, -12], b: [3.75, 0.25, 2.3, 0.34, -4] }, por: { a: [2.95, 0.34, 0.6, 0.24], b: [3.89, 0.5, 1.0, 0.34] } },
  // the reveal, 9:16: along the gold band, THEY WERE (a) → NOT ALONE (b) (16:9: REVEAL_FROM → REVEAL_END); window 4:
  // nearer (w 0.65, was 0.84) and the eye a little higher on the cloth (cy 0.43, was 0.33), so the band sits in the
  // tall frame's middle just over the read-along, not in its top third over bare floor
  gold: { land: { a: [1.28, 0.31, 2.02, 0.24], b: [1.28, 0.315, 1.9, 0.22] }, por: { a: [1.03, 0.43, 0.65, 0.14], b: [1.63, 0.43, 0.65, 0.14] } },
};

type ShotId = 'row' | 'back' | 'sign' | 'label' | 'reveal';
interface Shot {
  id: ShotId;
  t0: number;
  t1: number;
}

function shots(T: AloneTimes): Shot[] {
  const s: [ShotId, number][] = [
    ['row', T.start],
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
let backLabel: WlLabel;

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
    case 'back':
      pose = backPose(lerpPose(fr('back', 'a'), fr('back', 'b'), smooth(seg(t, T[BACK_TRUCK_WORD], sh.t1))));
      break;
    case 'sign': {
      // hold on the letter as it is worked, then pull back with the signing
      const k = smooth(seg(t, T.twenty + 0.9, T.names + 0.3));
      pose = lerpPose(fr('sign', 'a'), fr('sign', 'b'), k);
      break;
    }
    case 'label': {
      // 16:9: the whole card from a little below; 9:16: the whole narrower card filling the width, one slow push in
      if (!por) pose = labelPose(cin.aspect, LABEL_VIEW.fill, undefined, LABEL_VIEW.offset);
      else {
        pose = labelPose(cin.aspect, LABEL_VIEW_P.fill, 'whole');
        const k = LABEL_VIEW_P.push * mj(seg(t, sh.t0, sh.t1));
        pose.pos.lerp(pose.target, k);
        pose.focus = pose.pos.distanceTo(pose.target);
      }
      break;
    }
    case 'reveal': {
      // 16:9: one slow push from the whole screen in the sun onto the houses and the gold band; 9:16: one slow pan
      // along the band, THEY WERE → NOT ALONE, as it's laid and couched
      pose = por ? lerpPose(fr('gold', 'a'), fr('gold', 'b'), cruise(u, GOLD_PAN_RAMP)) : lerpPose(F(REVEAL_PAN.a), F(REVEAL_PAN.b), cruise(u, REVEAL_PAN.ramp));
      break;
    }
  }
  cin.shot(pose.pos, pose.target, { fov: pose.fov, focus: pose.focus, aperture: APERTURE });
  return pose;
}

/** the label on its lectern, square-on, the card in the frame's upper part (the read-along line under it) */
function labelPose(aspect: number, fill: number, blocks?: readonly [number, number] | 'whole', offset?: [number, number]): Pose {
  let box: { u0: number; v0: number; u1: number; v1: number } | undefined;
  if (blocks === 'whole') box = { u0: -WHOLE_CARD, u1: 1 + WHOLE_CARD, v0: 0, v1: 1 };
  else if (blocks) {
    const a = label.blockAt(blocks[0]), b = label.blockAt(blocks[1]);
    box = { u0: Math.min(a.u0, b.u0), u1: Math.max(a.u1, b.u1), v0: Math.min(a.v0, b.v0), v1: Math.max(a.v1, b.v1) };
  }
  const p = label.frameOn({ fov: FOV, aspect, fill, box, offset });
  // lift the card above the lyric's band: move the eye and the target down the card's up axis
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(label.group.quaternion);
  const th = Math.tan(((FOV / 2) * Math.PI) / 180) * p.focus;
  p.pos.addScaledVector(up, -th * 0.22);
  p.target.addScaledVector(up, -th * 0.22);
  return p;
}

/** the surface each shot meters on: the front of the screen, its back, or the label's face */
const METER_N = (id: ShotId) => (id === 'back' ? panelFrame('p5').normal.clone().negate() : id === 'label' ? label.normal() : panelFrame('p5').normal);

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
    label = await WlLabel.create(ctx.cin, { label: SHARED.panels.alone.label, id: 'life/alone/label', medium: LATER_MEDIUM, ...(ctx.cin.portrait ? { width: LABEL_W.w9, body: LABEL_W.body } : { width: 0.3 }) });
    // the card stands on the lectern's brass ledge
    label.set({ pos: lec.labelPos.clone().addScaledVector(lec.down, lec.ledgeS - label.h / 2), yaw: lec.labelYaw, pitch: lec.labelPitch });
    ctx.group.add(label.group);
    // the back's own label, on the east face of the cloth: the card's plane at the cloth's most eastward point under
    // it (the hanging's gentle wave curves away behind its edges, never through it), its face to the east
    backLabel = await WlLabel.create(ctx.cin, { label: C_ALONE.backLabel, id: 'life/alone/backlabel', width: BACK_LABEL.w, body: BACK_LABEL.body, medium: null, thick: BACK_LABEL.thick, standoff: BACK_LABEL.standoff });
    {
      const f = panelFrame('p5');
      const east = f.normal.clone().negate();
      let far = -Infinity;
      for (let i = 0; i <= 10; i++)
        for (let j = 0; j <= 4; j++) {
          const q = panelPoint('p5', BACK_LABEL.x + (i / 10 - 0.5) * backLabel.w, BACK_LABEL.y + (j / 4 - 0.5) * backLabel.h);
          far = Math.max(far, q.sub(f.origin).dot(east));
        }
      const pos = P('p5', BACK_LABEL.x, BACK_LABEL.y).addScaledVector(east, far);
      backLabel.set({ pos, yaw: Math.atan2(east.x, east.z), shadow: BACK_LABEL.shadow });
    }
    backLabel.group.visible = false;
    ctx.group.add(backLabel.group);
    // last: compile the shaders up front (wl-a: a heavy first frame can otherwise come back blank)
    await stage.warm(ctx);
  },
  update(ctx, sub) {
    setVoid(ctx.cin); // frame order: the void by name (palette VOID)
    const sh = shotAt(sub.frameT);
    const pose = camera(ctx, sh, sub.t);
    backLabel.group.visible = sh.id === 'back';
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
  lyrics(ctx, t) {
    if (!SHOTS) return { ...LIFE };
    const sh = shotAt(t);
    if (sh.id === 'label') return { ...LIFE, place: 'low' };
    return { ...LIFE, place: ctx.cin.portrait ? 0.8 : 'low' };
  },
};
export default section;
