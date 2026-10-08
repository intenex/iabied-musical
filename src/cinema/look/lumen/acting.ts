import * as THREE from 'three';
import type { ActorCue, Emotion, Viseme } from '../../../show/director.ts';
import type { ActorState, StageState } from '../../../show/stage/blocking.ts';
import type { Expr } from './head.ts';
import type { HandPose, Pose } from './character.ts';
import { ROOM, markPos, seatOf, walkAt } from './room.ts';

/**
 * LUMEN ACTING: the stage's cues → a Lumen Pose. Pure functions of time.
 *
 *   mouth(cue)              the Director's viseme + co-articulation blend → mouth channels
 *   feeling(emotion, amt)   an [audio tag]'s emotion → brows, lids, smile
 *   body(state)             where an actor is, which way they face, how seated, the gait
 *   hands(...)              resting on the table, beats on stressed words, the phone,
 *                           hanging and swinging while walking, gestures
 *   springVec(t, f)         a spring chasing f(t) (the head turning between eye-lines)
 */

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export const MOUTH: Record<Viseme, Expr> = {
  rest: {},
  MBP: { press: 1 },
  FV: { tuck: 1, jaw: 0.12, teeth: 0.7 },
  A: { jaw: 0.72, wide: 0.1, teeth: 0.25 },
  E: { jaw: 0.3, wide: 0.5, smile: 0.1, teeth: 0.5 },
  O: { jaw: 0.46, round: 0.8 },
  L: { jaw: 0.28, teeth: 0.5 },
};

const MOUTH_KEYS: (keyof Expr)[] = ['jaw', 'wide', 'smile', 'press', 'teeth', 'tuck', 'round'];

export function mouth(cue: ActorCue, gain = 1): Expr {
  const a = MOUTH[cue.viseme], b = MOUTH[cue.next];
  const o: Record<string, number> = {};
  for (const k of MOUTH_KEYS) o[k] = (((a[k] as number) ?? 0) * (1 - cue.blend) + ((b[k] as number) ?? 0) * cue.blend) * gain;
  return o as Expr;
}

export const FEELING: Record<Emotion, Expr> = {
  neutral: {},
  happy: { smile: 0.55, squint: 0.3, browUp: 0.2 },
  amused: { smile: 0.4, squint: 0.22, browAsym: 0.25 },
  tired: { lid: 0.45, browIn: 0.15, smile: -0.05 },
  serious: { browKnit: 0.35, browUp: -0.15, lid: 0.15 },
  sad: { browIn: 0.5, lid: 0.25, smile: -0.12 },
  surprised: { wideEye: 0.7, browUp: 0.7, jaw: 0.12 },
  skeptical: { browAsym: 0.5, smile: -0.1, lid: 0.18 },
  worried: { browIn: 0.55, browKnit: 0.25 },
  sleepy: { lid: 0.6 },
  tender: { browIn: 0.3, smile: 0.18, lid: 0.15 },
};

/** sum of expressions (gaze from the last that has one) */
export function addExpr(...es: Expr[]): Expr {
  const o: Record<string, number | [number, number]> = {};
  for (const e of es)
    for (const [k, v] of Object.entries(e)) {
      if (k === 'gaze') o[k] = v as [number, number];
      else o[k] = ((o[k] as number) ?? 0) + (v as number) ;
    }
  return o as Expr;
}

export function scaleExpr(e: Expr, k: number): Expr {
  const o: Record<string, unknown> = {};
  for (const [kk, v] of Object.entries(e)) o[kk] = kk === 'gaze' ? v : (v as number) * k;
  return o as Expr;
}

/** a spring (2D) chasing target(s), integrated over the last `win` seconds: pure */
export function springVec(t: number, target: (s: number) => [number, number], freq = 2.4, zeta = 0.85, win = 0.7, hz = 60): [number, number] {
  const w = Math.PI * 2 * freq;
  const n = Math.max(2, Math.ceil(win * hz));
  const dt = win / n;
  const s0 = t - win;
  let [x, y] = target(s0);
  let vx = 0, vy = 0;
  for (let i = 1; i <= n; i++) {
    const [gx, gy] = target(s0 + i * dt);
    vx += (w * w * (gx - x) - 2 * zeta * w * vx) * dt;
    vy += (w * w * (gy - y) - 2 * zeta * w * vy) * dt;
    x += vx * dt;
    y += vy * dt;
  }
  return [x, y];
}

export interface Body {
  present: boolean;
  pos: THREE.Vector3;
  yaw: number;
  sit: number;
  walk: { phase: number; amt: number; stride: number } | undefined;
  /** 0..1..0 over a sit-down or stand-up (lean forward through it) */
  rising: number;
}

/** heading (rad, 0 = +Z) from a direction on the floor */
export const headingOf = (d: THREE.Vector3) => Math.atan2(d.x, d.z);

function wrapPi(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** where an actor is and how they stand, from the blocking (other actors' positions resolve `face`) */
export function body(a: ActorState, all: StageState): Body {
  const from = markPos(a.from), to = markPos(a.to);
  // walks go round the furniture (the toy set's path finder)
  const w = a.from !== a.to && a.u < 1 ? walkAt(a.from, a.to, a.u) : null;
  const pos = w ? w.pos : to.clone();
  const dist = w ? w.length : 0;
  const walking = a.u > 0 && a.u < 1 && dist > 0.05;
  // seated / standing blend
  let sit: number;
  if (a.postureFrom === a.posture) sit = a.posture === 'sit' ? 1 : 0;
  else sit = a.posture === 'sit' ? a.postureU : 1 - a.postureU;
  const rising = a.postureFrom !== a.posture && a.postureU > 0 && a.postureU < 1 ? Math.sin(Math.PI * a.postureU) : 0;
  // heading: a chair faces the table (cheated); walking faces the way; standing faces `face` or the other actor
  const seat = seatOf(a.to);
  let yaw: number;
  const restYaw = (() => {
    if (seat && a.u >= 1) return seat.yaw;
    const f = a.face;
    let tgt: THREE.Vector3 | null = null;
    if (f && all.actors[f]) {
      const o = all.actors[f];
      tgt = markPos(o.from).lerp(markPos(o.to), o.u);
    } else if (f) tgt = markPos(f);
    else {
      const other = Object.values(all.actors).find((o) => o.id !== a.id && o.present);
      if (other) tgt = markPos(other.from).lerp(markPos(other.to), other.u);
    }
    if (tgt && tgt.distanceTo(pos) > 0.05) return headingOf(tgt.clone().sub(pos));
    return seat ? seat.yaw : 0;
  })();
  if (walking && w) {
    const travel = w.yaw;
    // turn into the walk over its first 20%, out of it toward the rest heading over the last 25%
    const into = sm(a.walkT / 0.2), outOf = sm((a.walkT - 0.75) / 0.25);
    const fromYaw = seatOf(a.from)?.yaw ?? restYaw;
    yaw = fromYaw + wrapPi(travel - fromYaw) * into;
    yaw = yaw + wrapPi(restYaw - yaw) * outOf;
  } else yaw = restYaw;
  const stride = 1.25;
  const walk = walking || (a.walkT > 0 && a.walkT < 1) ? { phase: (dist * a.u) / stride, amt: sm(a.walkT / 0.12) * (1 - sm((a.walkT - 0.88) / 0.12)), stride } : undefined;
  return { present: a.present || (a.u < 1 && a.u > 0), pos, yaw, sit, walk, rising };
}

/** an estimate of an actor's eye position (for eye-lines, before their pose is solved) */
export function eyeEstimate(b: Body): THREE.Vector3 {
  const h = 1.2 * b.sit + 1.6 * (1 - b.sit);
  const fwd = V(Math.sin(b.yaw), 0, Math.cos(b.yaw));
  return b.pos.clone().setY(h).addScaledVector(fwd, 0.06 + 0.04 * b.sit);
}

/** the body's frame on the floor */
export function floorFrame(b: Body) {
  return new THREE.Matrix4().compose(b.pos.clone().setY(0), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), b.yaw), V(1, 1, 1));
}

export interface HandCtx {
  id: string;
  b: Body;
  cue: ActorCue;
  state: ActorState;
  t: number;
  /** world point the actor's attention is on (for points and phone angles) */
  focus: THREE.Vector3;
  /** a world point to the front of the other actor (for pointing) */
  other?: THREE.Vector3;
  /** picking up the phone: when it started and where the phone lay */
  pickup?: { since: number; rest: THREE.Vector3 };
}

/** picking a prop up: reach 0..REACH s, lift REACH..PICKUP s */
export const PICKUP = 0.95;
const REACH = 0.42;
/** 0..1 through a pickup, and whether the prop is in the hand yet */
export function pickupPhase(t: number, since: number) {
  const u = (t - since) / PICKUP;
  return { u: Math.max(0, Math.min(1, u)), inHand: t - since >= REACH };
}

/**
 * Both hands' poses. Seated: on the table (June's left on her laptop), the
 * free hand lifts on stressed words when the actor is speaking with energy.
 * Holding the phone: in front of the chest, screen to the face. Standing:
 * hanging, swinging against the stride. Gestures override.
 */
export function hands(c: HandCtx): { L: HandPose; R: HandPose; phoneHand: 'L' | 'R' | null } {
  const { b, cue, state, t } = c;
  const F = floorFrame(b);
  const P = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(F);
  /** a unit direction in the body's frame */
  const D = (x: number, y: number, z: number) => V(x, y, z).transformDirection(F);
  /** an offset (length kept) in the body's frame */
  const O = (x: number, y: number, z: number) => D(x, y, z).multiplyScalar(Math.hypot(x, y, z));
  const tableY = ROOM.table.y + 0.028;
  // table edge distance in front of this seat
  const seat = seatOf(state.to);
  const reach = seat ? 0.37 : 0.4;
  const phoneHand: 'L' | 'R' | null = state.hold.R === 'phone' ? 'R' : state.hold.L === 'phone' ? 'L' : null;
  const out: { L: HandPose; R: HandPose } = { L: null as unknown as HandPose, R: null as unknown as HandPose };
  for (const side of ['L', 'R'] as const) {
    const sg = side === 'L' ? 1 : -1;
    // seated rest: forearms on the table
    // Felix's glass stands right in front of him: his hands rest either side of it
    const rx = c.id === 'FELIX' ? 0.15 : 0.11, rz = c.id === 'FELIX' ? reach - 0.1 : reach - 0.05;
    const restSeat: HandPose = {
      pos: P(sg * rx, tableY, rz),
      dir: D(-sg * 0.25, -0.06, 1).normalize(),
      palm: D(0, -1, 0),
      shape: 'rest',
    };
    if (c.id === 'JUNE' && side === 'L') {
      // her left hand on the laptop's palm rest
      restSeat.pos = P(sg * 0.12, tableY - 0.01, reach + 0.04);
      restSeat.shape = 'type';
    }
    // beats: the free hand lifts and opens on stressed words while speaking
    if (side === 'R' && cue.speaking && phoneHand !== 'R') {
      const lift = cue.nod * (0.4 + 0.6 * cue.energy);
      restSeat.pos.add(O(0.02 * lift, 0.07 * lift, 0.03 * lift));
      restSeat.dir = D(-sg * 0.2, 0.35 * lift, 1).normalize();
      restSeat.palm = D(0.3 * lift * -sg, -1 + 0.8 * lift, 0.4 * lift).normalize();
      if (lift > 0.3) restSeat.shape = 'open';
    }
    // standing: hanging at the sides, swinging against the stride
    const swing = b.walk ? Math.sin((b.walk.phase + (side === 'L' ? 0.5 : 0)) * Math.PI * 2) * b.walk.amt : 0;
    const restStand: HandPose = {
      // arms hanging nearly straight: the wrist a little below the hip, swinging on an arc
      pos: P(sg * 0.2, 0.72 + Math.abs(swing) * 0.03, 0.02 + swing * 0.13),
      dir: D(-sg * 0.08, -1, 0.1 + swing * 0.35).normalize(),
      palm: D(-sg, 0, 0.1),
      shape: 'rest',
    };
    let hp: HandPose = mixHand(restStand, restSeat, b.sit);
    // the phone: held in front of the chest, screen toward the face
    if (phoneHand === side) {
      // low, at the table's edge, tipped up toward the face (the screen lights it from below)
      // held up in front of the chest, tipped toward the face: from across the table it reads as a slab of light
      const y = tableY + 0.13 + 0.42 * (1 - b.sit);
      const holding: HandPose = {
        pos: P(-sg * 0.03, y, 0.27),
        dir: D(-sg * 0.3, 0.85, 0.42).normalize(),
        palm: D(sg * 0.15, 0.42, -0.9).normalize(),
        shape: 'phone',
      };
      hp = holding;
      if (c.pickup && t - c.pickup.since < PICKUP) {
        // reach to where it lies (palm down over it), close on it, lift it to the face
        const dt = t - c.pickup.since;
        const grab: HandPose = { pos: c.pickup.rest.clone().add(V(0, 0.032, 0)).addScaledVector(D(0, 0, 1), -0.05), dir: D(-sg * 0.2, -0.25, 1).normalize(), palm: D(0, -1, 0.1).normalize(), shape: 'hold' };
        const rest = mixHand(restStand, restSeat, b.sit);
        if (dt < REACH) hp = mixHand(rest, grab, sm(dt / REACH));
        else hp = mixHand(grab, holding, sm((dt - REACH) / (PICKUP - REACH)));
      }
    }
    out[side] = hp;
  }
  // gestures (one-shot, from @do NAME gesture …)
  const g = state.gesture;
  if (g) {
    const env = sm(g.u / 0.25) * (1 - sm((g.u - 0.7) / 0.3));
    const R = out.R;
    const head = P(0, 0.47 + 0.75 * b.sit + 1.55 * (1 - b.sit) - 0.47 * b.sit, 0.1);
    let tgt: HandPose | null = null;
    switch (g.name) {
      case 'point':
        if (c.other) tgt = { pos: P(-0.1, tableY + 0.22, 0.42), dir: c.other.clone().sub(P(-0.1, tableY + 0.22, 0.42)).normalize(), palm: D(0, -1, 0), shape: 'point' };
        break;
      case 'raise':
      case 'wave':
      case 'count':
        tgt = { pos: P(-0.16, tableY + 0.32, 0.3), dir: D(0, 1, 0.2).normalize(), palm: D(0, 0, 1), shape: 'open' };
        if (g.name === 'wave') tgt.dir.applyAxisAngle(D(0, 0, 1), Math.sin(g.u * Math.PI * 6) * 0.35);
        break;
      case 'shrug':
      case 'spread':
        for (const side of ['L', 'R'] as const) {
          const sg = side === 'L' ? 1 : -1;
          const o: HandPose = { pos: P(sg * 0.3, tableY + 0.14, 0.3), dir: D(sg * 0.6, 0.2, 1).normalize(), palm: D(0, 1, 0), shape: 'open' };
          out[side] = mixHand(out[side], o, env);
        }
        break;
      case 'rub-eyes':
      case 'facepalm':
        tgt = { pos: head.clone().add(O(-0.04, -0.12, 0.05)), dir: D(0.1, 1, -0.2).normalize(), palm: D(0, 0, -1), shape: 'open' };
        break;
      case 'sip':
        tgt = { pos: head.clone().add(O(-0.06, -0.2, 0.12)), dir: D(0.4, 0.6, 0.2).normalize(), palm: D(1, 0, 0), shape: 'mug' };
        break;
    }
    if (tgt) out.R = mixHand(R, tgt, env);
  }
  return { ...out, phoneHand };
}

export function mixHand(a: HandPose, b: HandPose, k: number): HandPose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const shA = typeof a.shape === 'string' ? a.shape : 'rest';
  return {
    pos: a.pos.clone().lerp(b.pos, k),
    dir: a.dir.clone().lerp(b.dir, k).normalize(),
    palm: a.palm.clone().lerp(b.palm, k).normalize(),
    shape: k > 0.5 ? b.shape : shA,
    elbow: (a.elbow ?? 0) * (1 - k) + (b.elbow ?? 0) * k,
  };
}

/** torso lean, twist and head motion from the gesture and the voice */
export function torso(c: { b: Body; cue: ActorCue; state: ActorState; t: number; id: string }): Pick<Pose, 'lean' | 'side' | 'twist' | 'shrug'> & { pitch: number; yaw: number; roll: number } {
  const { b, cue, state, t } = c;
  let lean = (c.id === 'JUNE' ? 0.1 : 0.03) * b.sit + 0.32 * b.rising + (b.walk ? 0.05 * b.walk.amt : 0);
  let twist = 0, side = 0, shrug = 0, pitch = 0, yaw = 0, roll = 0;
  // speaking: a small, irregular head bob; stressed words nod
  const e = cue.speaking ? cue.energy : 0;
  pitch += cue.nod * 0.09 + Math.sin(t * 6.1) * 0.012 * e + Math.sin(t * 2.3 + 1) * 0.01 * e;
  yaw += Math.sin(t * 1.7 + (c.id === 'JUNE' ? 0 : 2)) * 0.03 * (0.4 + e);
  roll += Math.sin(t * 1.1 + 0.5) * 0.025;
  const g = state.gesture;
  if (g) {
    const env = sm(g.u / 0.25) * (1 - sm((g.u - 0.7) / 0.3));
    switch (g.name) {
      case 'nod':
        pitch += Math.sin(g.u * Math.PI * 4) * 0.12 * env;
        break;
      case 'shake':
        yaw += Math.sin(g.u * Math.PI * 5) * 0.2 * env;
        break;
      case 'shrug':
        shrug += env;
        roll += 0.08 * env;
        break;
      case 'laugh':
        pitch -= 0.15 * env;
        shrug += 0.3 * env * (0.5 + 0.5 * Math.sin(g.u * 40));
        break;
      case 'lean-in':
        lean += 0.2 * env;
        break;
      case 'sit-back':
        lean -= 0.15 * env;
        break;
      case 'facepalm':
      case 'rub-eyes':
        pitch += 0.18 * env;
        break;
    }
  }
  return { lean, side, twist, shrug, pitch, yaw, roll };
}
