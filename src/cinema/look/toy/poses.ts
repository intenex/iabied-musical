import * as THREE from 'three';
import { anim3On } from './anim.ts';
import { HANDS, frameZY, type ArmPose, type BodyPose, type FacePose, type FingerPose, type FootPose, type ToyCharacter } from './character.ts';

/**
 * DESIGNER TOY · BASE POSES (world space): standing on a spot, sitting on a seat with the forearms
 * on the table, arms hanging. perform.ts layers walking, sitting down, gestures, holds and the face
 * on top of these. All pure.
 */

export const UP = new THREE.Vector3(0, 1, 0);
export const fwdOf = (yaw: number) => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
/** the character's left (+X in figure space) for a facing yaw */
export const leftOf = (yaw: number) => new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

/** the pelvis height above a seat surface (the pelvis rests on it) */
export const seatLift = (c: ToyCharacter) => c.dims.pelvisY * 0.84;

export function feetStanding(c: ToyCharacter, x: number, z: number, yaw: number, spread = 1): { L: FootPose; R: FootPose } {
  const D = c.dims;
  const lft = leftOf(yaw);
  const fw = fwdOf(yaw);
  const w = D.hipX * 1.05 * spread;
  const mk = (s: number): FootPose => ({
    pos: new THREE.Vector3(x, D.ankle, z).addScaledVector(lft, w * s).addScaledVector(fw, 0.01),
    yaw: yaw + 0.12 * s,
  });
  return { L: mk(1), R: mk(-1) };
}

/** a hanging hand's break at the wrist (FingerPose.wrist: flex, deviate; rad): toward the little finger, the fingers a touch back
 *  (flexed in, 0.15, June's hanging hand went 6 cm into her cardigan's hem at the hip, 14 at 13.4) */
const HANG_WRIST = [-0.06, -0.12];
/**
 * STAND_ARMS: standing, each character's own habit in the hanging arms, so two people standing don't hang as each other's
 * mirror (as SEAT_LEGS for sitting): per hand, the wrist `fwd` ahead, `up` (the elbow bent that much more), `out` from the
 * body (m at S 1.45), and the palm turned `turn` toward the back (+, in the hand's facing hint). June carries her left hand
 * a touch forward and bent, its fingers on along the forearm, its palm turned back; Felix his right. Carried by EVERY
 * hanging-arm source with one weight (`habit` of armsHanging: perform.ts standHabitK, 1 standing, eased out round each sit
 * and stand, times 1 - the walk's carriage walking; the standing 'lap' stroke's hang too), so the hand never jumps where
 * the arms' source changes: in the standing pose alone (v3) the wrist jumped 4 cm as a walk handed over to it and back,
 * 15's Felix at 2.60 and 10.63; and it's out through a sit or a stand, as v3 had it: carried into them, June's hand went
 * 2.8 cm into her pelvis as she sat (01 at 36.5) and Felix's fingers strobed as he stood (13 at 1.63).
 * `__toyAB.standarms = false` or `&toyoff=standarms` hangs the mirror
 */
// (`tilt`: the fingers tilted forward (+, rad), the hand carrying on the line of the forearm the more-bent elbow brings
// forward. Turned only about the vertical (`turn`) and moved fore and aft, the habit was undone by the chest's own twist,
// which moves the hanging hands fore and aft and turns them the other way in the chest's frame: where the twist was the
// habit's opposite, the hands hung as each other's mirror, 06's June at 19.8-22.5 (a 0.13 rad look twist), Felix at
// 37.1-38.6; a tilt fore and aft is the same in any twist)
const STAND_ARMS: Record<string, Partial<Record<'L' | 'R', { fwd: number; up: number; out: number; turn: number; tilt: number }>>> = {
  june: { L: { fwd: 0.025, up: 0.02, out: 0.005, turn: 0.15, tilt: 0.45 }, R: { fwd: -0.01, up: 0, out: 0, turn: -0.05, tilt: -0.05 } },
  felix: { L: { fwd: -0.01, up: 0, out: 0.005, turn: -0.05, tilt: -0.05 }, R: { fwd: 0.03, up: 0.025, out: 0, turn: 0.15, tilt: 0.45 } },
};
const standArmsOn = () => (globalThis as { __toyAB?: Record<string, boolean> }).__toyAB?.standarms !== false && !(typeof location !== 'undefined' && /[?&]toyoff=[^&]*\bstandarms\b/.test(location.search));
/** STAND_ARMS's habit for hand s (1 left, -1 right) at weight k, scaled to the character: the wrist's offsets and the palm's turn */
export function standHabit(c: ToyCharacter, s: number, k: number): { fwd: number; up: number; out: number; turn: number; tilt: number } {
  const hb = k > 0 && standArmsOn() ? STAND_ARMS[c.id]?.[s > 0 ? 'L' : 'R'] : undefined;
  if (!hb) return { fwd: 0, up: 0, out: 0, turn: 0, tilt: 0 };
  const m = k * (c.S / 1.45);
  return { fwd: hb.fwd * m, up: hb.up * m, out: hb.out * m, turn: hb.turn * k, tilt: hb.tilt * k };
}
/** a hanging hand's fingers' way: down, `HANG_TILT` forward (tan) and a touch out, and the habit's `tilt` forward more */
const HANG_TILT = 0.12;
export const hangZ = (fw: THREE.Vector3, out: THREE.Vector3, tilt: number) => new THREE.Vector3(0, -1, 0).addScaledVector(fw, Math.tan(Math.atan(HANG_TILT) + tilt)).addScaledVector(out, 0.04);
/**
 * r3:acting3 STAND_CLOSE (`&toyoff=standclose`): with round 3's wider shoulders and slimmer waist the arms hung straight
 * down 3 cm outside the shoulder line, 6-7 cm off the hips: arms held off the body (the checker: Felix in 04 at 2, 08 at
 * 14-18, 13 at 6-26). Per character the wrist comes `in` m toward the hip, the arm `bend` of its length shorter (the elbow
 * a little bent) and the hand `fwd` m further ahead
 */
const STAND_CLOSE = {
  on: anim3On('standclose'),
  // (Felix only: June's at in 0.015, bend 0.012, fwd 0.008 took her right hand 2.2 cm into the box as she let go of it, 1.1 before, 01 at 28.88)
  who: { felix: { in: 0.035, bend: 0.015, fwd: 0.01 } } as Record<string, { in: number; bend: number; fwd: number }>,
};
/** arms hanging at the sides, a little forward, elbows soft (and, by `habit` 0..1, each character's own, STAND_ARMS) */
export function armsHanging(c: ToyCharacter, pelvis: THREE.Vector3, yaw: number, lean = 0, habit = 0): { L: ArmPose; R: ArmPose } {
  const D = c.dims;
  const lft = leftOf(yaw);
  const fw = fwdOf(yaw);
  const mk = (s: number): ArmPose => {
    const hb = standHabit(c, s, habit);
    const shoulder = pelvis.clone().addScaledVector(UP, D.shoulderY).addScaledVector(lft, D.shoulderX * s).addScaledVector(fw, lean * D.shoulderY);
    // r3:acting3 STAND_CLOSE: the hanging hands in by the hips and the elbows a little bent (the wrist `in` m inside its old
    // place, `bend` of the arm's length shorter, `fwd` m further ahead)
    const SC = STAND_CLOSE.on ? STAND_CLOSE.who[c.id] : undefined;
    const wrist = shoulder.clone().addScaledVector(UP, -(D.upper + D.fore) * (0.94 - (SC?.bend ?? 0)) + hb.up).addScaledVector(lft, (0.03 - (SC?.in ?? 0) + hb.out) * s).addScaledVector(fw, 0.04 + (SC?.fwd ?? 0) + hb.fwd);
    const hand = frameZY(hangZ(fw, lft.clone().multiplyScalar(s), hb.tilt), lft.clone().multiplyScalar(s).addScaledVector(fw, 0.3 + hb.turn));
    return { wrist, hand, fingers: { ...HANDS.relaxed, wrist: HANG_WRIST }, pole: lft.clone().multiplyScalar(0.3 * s).addScaledVector(fw, -1) };
  };
  return { L: mk(1), R: mk(-1) };
}

/** standing on a spot, the arms hanging with `habit` of the standing habit (STAND_ARMS; perform.ts eases it round sits and stands) */
export function standPose(c: ToyCharacter, x: number, z: number, yaw: number, face: FacePose = {}, habit = 1): BodyPose {
  const D = c.dims;
  const pelvis = new THREE.Vector3(x, D.hip * 0.985, z);
  return { pelvis, yaw, pitch: 0.02, feet: feetStanding(c, x, z, yaw), arms: armsHanging(c, pelvis, yaw, 0, habit), spine: { lean: 0.02 }, face };
}

/**
 * how each character sits (feet from the default, per foot: `fwd` m at S 1 ahead, `out` in hip widths, `yaw` rad turned
 * out): June's feet tucked back and close, Felix's knees apart and his right leg out ahead, so two people at the table
 * never sit as each other's mirror
 */
const SEAT_LEGS: Record<string, { L: { fwd: number; out: number; yaw: number }; R: { fwd: number; out: number; yaw: number } }> = {
  june: { L: { fwd: -0.05, out: -0.35, yaw: -0.1 }, R: { fwd: -0.02, out: -0.3, yaw: 0.05 } },
  felix: { L: { fwd: 0, out: 0, yaw: 0 }, R: { fwd: 0.09, out: 0.25, yaw: -0.25 } },
  default: { L: { fwd: 0, out: 0, yaw: 0 }, R: { fwd: 0, out: 0, yaw: 0 } },
};

export interface SeatSpec {
  hip: [number, number, number];
  yaw: number;
}
export interface TableSpec {
  top: number;
  rect: [number, number, number, number];
}

/**
 * seated on a seat, facing its yaw, feet on the floor, forearms resting on the table (wrists just
 * above its top), hands relaxed palms down, a slight forward lean so the elbows reach the edge.
 */
export function sitPose(c: ToyCharacter, seat: SeatSpec, table: TableSpec | null, face: FacePose = {}, o: { lean?: number; armsOnTable?: boolean } = {}): BodyPose {
  const D = c.dims;
  const yaw = seat.yaw;
  const fw = fwdOf(yaw);
  const lft = leftOf(yaw);
  const pelvis = new THREE.Vector3(seat.hip[0], seat.hip[1] + seatLift(c), seat.hip[2]);
  // feet: the knees over the ankles, a little apart and turned out; each character sits their own way (SEAT_LEGS)
  const knee = D.thigh * 0.96;
  const L = SEAT_LEGS[c.id] ?? SEAT_LEGS.default;
  const feet = {
    L: { pos: pelvis.clone().addScaledVector(fw, knee + 0.02 + L.L.fwd * c.S).addScaledVector(lft, D.hipX * (1.25 + L.L.out)).setY(D.ankle), yaw: yaw + 0.16 + L.L.yaw, pitch: 0 },
    R: { pos: pelvis.clone().addScaledVector(fw, knee + 0.05 + L.R.fwd * c.S).addScaledVector(lft, -D.hipX * (1.15 + L.R.out)).setY(D.ankle), yaw: yaw - 0.1 + L.R.yaw, pitch: 0 },
  };
  // if the shins can't reach the floor, point the toes
  const reach = D.shin + D.ankle;
  const drop = pelvis.y - D.ankle;
  if (drop > Math.hypot(reach, 0) * 0.99) for (const f of [feet.L, feet.R]) f.pitch = -0.2;
  const lean = o.lean ?? 0.12;
  const armsOn = o.armsOnTable !== false && !!table;
  const arms = armsOn ? armsOnTable(c, pelvis, yaw, lean, table!) : armsInLap(c, pelvis, yaw, lean);
  return { pelvis, yaw, pitch: -0.08, feet, arms, spine: { lean }, face };
}

/** the shoulder point for a pelvis, yaw and lean (approximate, for arm targets) */
export function shoulderAt(c: ToyCharacter, pelvis: THREE.Vector3, yaw: number, lean: number, s: number) {
  const D = c.dims;
  const fw = fwdOf(yaw);
  return pelvis
    .clone()
    .addScaledVector(UP, D.shoulderY * Math.cos(lean))
    .addScaledVector(fw, D.shoulderY * Math.sin(lean))
    .addScaledVector(leftOf(yaw), D.shoulderX * s);
}

/**
 * the forearms on the table: the elbow drops toward the top (as far as the upper arm allows), the forearm
 * lies along the top turned in toward the other hand, the wrist a hand's thickness above it
 */
export function armsOnTable(c: ToyCharacter, pelvis: THREE.Vector3, yaw: number, lean: number, table: TableSpec, spread = 1, inward = 0.5): { L: ArmPose; R: ArmPose } {
  const D = c.dims;
  const fw = fwdOf(yaw);
  const lft = leftOf(yaw);
  const [x0, z0, x1, z1] = table.rect;
  const mk = (s: number): ArmPose => {
    const sh = shoulderAt(c, pelvis, yaw, lean, s);
    // the elbow's sleeve rests on the top (a fat toy sleeve: its centre ~6.5 cm up)
    const elbowY = table.top + 0.065;
    const drop = sh.y - elbowY;
    const horiz = drop < D.upper ? Math.sqrt(D.upper * D.upper - drop * drop) : 0;
    const elbow = sh.clone().addScaledVector(fw, horiz * 0.92).addScaledVector(lft, 0.035 * s * spread);
    elbow.y = Math.max(elbowY, sh.y - D.upper * 0.999);
    const dir = fw.clone().multiplyScalar(Math.cos(inward)).addScaledVector(lft, -Math.sin(inward) * s).normalize();
    const wrist = elbow.clone().addScaledVector(dir, D.fore * 0.97);
    wrist.y = table.top + 0.024 * (D.hand / 1.45);
    wrist.x = Math.max(x0 + 0.05, Math.min(x1 - 0.05, wrist.x));
    wrist.z = Math.max(z0 + 0.05, Math.min(z1 - 0.05, wrist.z));
    const hand = frameZY(dir.clone().addScaledVector(lft, -0.25 * s).setY(-0.06), UP);
    const pole = elbow.clone().sub(sh.clone().lerp(wrist, 0.5)).normalize();
    return { wrist, hand, fingers: HANDS.rest, pole };
  };
  return { L: mk(1), R: mk(-1) };
}

export function armsInLap(c: ToyCharacter, pelvis: THREE.Vector3, yaw: number, lean: number): { L: ArmPose; R: ArmPose } {
  const D = c.dims;
  const fw = fwdOf(yaw);
  const lft = leftOf(yaw);
  const mk = (s: number): ArmPose => {
    const wrist = pelvis.clone().addScaledVector(fw, D.thigh * 0.55).addScaledVector(lft, s * D.hipX * 0.9).add(new THREE.Vector3(0, D.pelvisY * 1.1, 0));
    const hand = frameZY(fw.clone().addScaledVector(lft, -0.5 * s).setY(-0.25), UP);
    return { wrist, hand, fingers: HANDS.relaxed, pole: lft.clone().multiplyScalar(s).add(new THREE.Vector3(0, -0.5, 0)) };
  };
  void lean;
  return { L: mk(1), R: mk(-1) };
}

/** blend two body poses (positions lerp, orientations slerp) */
export function mixPose(a: BodyPose, b: BodyPose, u: number): BodyPose {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const L = (x = 0, y = 0) => x + (y - x) * u;
  const foot = (fa: FootPose, fb: FootPose): FootPose => ({ pos: fa.pos.clone().lerp(fb.pos, u), yaw: lerpAngle(fa.yaw, fb.yaw, u), pitch: L(fa.pitch, fb.pitch), roll: L(fa.roll, fb.roll) });
  const arm = (aa: ArmPose, ab: ArmPose): ArmPose => ({
    wrist: aa.wrist.clone().lerp(ab.wrist, u),
    hand: aa.hand.clone().slerp(ab.hand, u),
    pole: (aa.pole ?? new THREE.Vector3(0, -1, 0)).clone().lerp(ab.pole ?? new THREE.Vector3(0, -1, 0), u),
    fingers: mixF(aa.fingers ?? HANDS.relaxed, ab.fingers ?? HANDS.relaxed, u),
    shrug: L(aa.shrug, ab.shrug),
  });
  return {
    pelvis: a.pelvis.clone().lerp(b.pelvis, u),
    yaw: lerpAngle(a.yaw, b.yaw, u),
    pitch: L(a.pitch, b.pitch),
    roll: L(a.roll, b.roll),
    spine: { lean: L(a.spine?.lean, b.spine?.lean), twist: L(a.spine?.twist, b.spine?.twist), sway: L(a.spine?.sway, b.spine?.sway) },
    breath: L(a.breath, b.breath),
    feet: { L: foot(a.feet.L, b.feet.L), R: foot(a.feet.R, b.feet.R) },
    arms: { L: arm(a.arms.L, b.arms.L), R: arm(a.arms.R, b.arms.R) },
    face: u < 0.5 ? a.face : b.face,
  };
}
function mixF(a: FingerPose, b: FingerPose, u: number): FingerPose {
  const L = (x = 0, y = 0) => x + (y - x) * u;
  return { curl: [L(a.curl[0], b.curl[0]), L(a.curl[1], b.curl[1]), L(a.curl[2], b.curl[2])], tip: L(a.tip ?? 0.85, b.tip ?? 0.85), spread: L(a.spread, b.spread), thumb: L(a.thumb, b.thumb), thumbCurl: L(a.thumbCurl, b.thumbCurl) };
}
export function lerpAngle(a: number, b: number, u: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * u;
}
