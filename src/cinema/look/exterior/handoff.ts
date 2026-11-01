import * as THREE from 'three';
import type { Cinema, SubFrame } from '../../cinema.ts';
import type { Look, SceneInfo, StageFrame } from '../../../show/stage/look.ts';
import { createLook as createToyLook } from '../toy/look.ts';
import type { BodyPose, ToyCharacter } from '../toy/character.ts';
import { minJerk } from '../../kit/motion.ts';

/**
 * THE HAND-OFF: the overture's last frame is the prologue's first, so the cast must stand, sit, turn, look and hold exactly
 * as 01 does at t = 0, or the cut jumps (June's head 3-5 cm, Felix's free hand 7 cm, both faces turned a little: their
 * acting at the end of 00 comes from 00's own staging, 01's from what 01 is about to do).
 *
 * So the prologue's own frame 0 is acted once, off screen, by a second toy kitchen set up with book-01 (never drawn), and
 * each actor's final pose there (the BodyPose the rig was last posed with) is kept. Over the overture's last BLEND s the
 * actors' own poses are blended into those (numbers, vectors, rotations; min-jerk), and the props in their hands go with
 * the hands (each prop's place in its hand blended from 00's to 01's). At the last frame the cast is 01's frame 0.
 */

/** how long before the overture's end its cast starts settling into the prologue's frame 0 (s) */
export const HANDOFF_BLEND = 1.7;
/** the props that can be in someone's hand at the cut */
const HELD = ['prop-letter', 'prop-box'];
/** a prop this near a hand (m) is in it */
const IN_HAND = 0.45;

type Chars = Map<string, ToyCharacter>;
const charsOf = (look: Look) => (look as unknown as { chars: Chars }).chars;
const chairsOf = (look: Look) => (look as unknown as { set: { furniture?: { chairs?: Record<string, THREE.Object3D> } } }).set.furniture?.chairs ?? {};
/** the chairs nobody sits in during the overture (Felix's is under him, as in 01) */
const FREE_CHAIRS = ['chair-june'];

/** a deep copy of a pose (the performer edits its poses in place between rig calls) */
function clonePose<T>(x: T): T {
  if (x === null || typeof x !== 'object') return x;
  const o = x as unknown as { clone?: () => unknown };
  if (x instanceof THREE.Vector2 || x instanceof THREE.Vector3 || x instanceof THREE.Vector4 || x instanceof THREE.Quaternion || x instanceof THREE.Color || x instanceof THREE.Euler || x instanceof THREE.Matrix4) return o.clone!() as T;
  if (Array.isArray(x)) return x.map(clonePose) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) out[k] = clonePose(v);
  return out as T;
}

/** a pose between a and b (w 0..1): numbers and vectors lerp, rotations slerp, the rest switches halfway */
function blendPose(a: unknown, b: unknown, w: number): unknown {
  if (b === undefined) return typeof a === 'number' ? a * (1 - w) : a;
  if (a === undefined) return typeof b === 'number' ? b * w : b;
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * w;
  if (a instanceof THREE.Quaternion && b instanceof THREE.Quaternion) return a.clone().slerp(b, w);
  if ((a instanceof THREE.Vector2 && b instanceof THREE.Vector2) || (a instanceof THREE.Vector3 && b instanceof THREE.Vector3) || (a instanceof THREE.Vector4 && b instanceof THREE.Vector4)) return (a.clone() as THREE.Vector3).lerp(b as THREE.Vector3, w);
  if (a instanceof THREE.Color && b instanceof THREE.Color) return a.clone().lerp(b, w);
  if (a instanceof THREE.Matrix4 && b instanceof THREE.Matrix4) return blendMatrix(a, b, w);
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((x, i) => blendPose(x, b[i], w));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = blendPose((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], w);
    return out;
  }
  return w < 0.5 ? a : b;
}

function blendMatrix(a: THREE.Matrix4, b: THREE.Matrix4, w: number) {
  const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), sa = new THREE.Vector3();
  const pb = new THREE.Vector3(), qb = new THREE.Quaternion(), sb = new THREE.Vector3();
  a.decompose(pa, qa, sa);
  b.decompose(pb, qb, sb);
  return new THREE.Matrix4().compose(pa.lerp(pb, w), qa.slerp(qb, w), sa.lerp(sb, w));
}

/**
 * which hand of which actor holds each prop (the nearest hand within IN_HAND, or the one `by` names), and the prop's
 * matrix in that hand
 */
function handHolds(chars: Chars, root: THREE.Object3D, by?: Map<string, { id: string; side: 'L' | 'R' }>) {
  const out = new Map<string, { id: string; side: 'L' | 'R'; rel: THREE.Matrix4 }>();
  for (const name of HELD) {
    const p = root.getObjectByName(name);
    if (!p || !p.visible) continue;
    p.updateWorldMatrix(true, false);
    const at = new THREE.Vector3().setFromMatrixPosition(p.matrixWorld);
    let best: { id: string; side: 'L' | 'R'; d: number; hw: THREE.Matrix4 } | null = null;
    const want = by?.get(name);
    for (const [id, c] of chars)
      for (const side of ['L', 'R'] as const) {
        if (want && (want.id !== id || want.side !== side)) continue;
        const hw = c.handWorld(side);
        const d = new THREE.Vector3().setFromMatrixPosition(hw).distanceTo(at);
        if ((want || d < IN_HAND) && (!best || d < best.d)) best = { id, side, d, hw: hw.clone() };
      }
    if (best) out.set(name, { id: best.id, side: best.side, rel: best.hw.clone().invert().multiply(p.matrixWorld) });
  }
  return out;
}

/**
 * a hand that crosses the table to its place in the prologue's pose is carried over it: lifted at mid-way by a share of
 * the way it goes (m), so the fingers don't drag through the top on the straight line (01's Felix's free hand, 7 cm)
 */
const HAND_ARC = { k: 0.6, max: 0.05 };
function arcHands(a: BodyPose, b: BodyPose, P: BodyPose, w: number) {
  for (const s of ['L', 'R'] as const) {
    const wa = a.arms?.[s]?.wrist, wb = b.arms?.[s]?.wrist, wp = P.arms?.[s]?.wrist;
    if (!wa || !wb || !wp) continue;
    const d = Math.hypot(wb.x - wa.x, wb.z - wa.z);
    wp.y += Math.min(HAND_ARC.max, HAND_ARC.k * d) * Math.sin(Math.PI * w);
  }
}

export class Handoff {
  private toy01 = createToyLook();
  private group01 = new THREE.Group();
  private taps00 = new Map<string, BodyPose>();
  private taps01 = new Map<string, BodyPose>();
  /** the prologue's frame 0, per aspect: each actor's pose and each held prop's place in its hand */
  private target: Partial<Record<'land' | 'port', { poses: Map<string, BodyPose>; holds: ReturnType<typeof handHolds>; chairs: Map<string, THREE.Vector3> }>> = {};

  constructor(
    private pro: SceneInfo,
    private toy00: Look,
    private group00: THREE.Object3D,
  ) {}

  /** set up the off-screen prologue kitchen (call before the overture's own kitchen is set up) */
  async setup(cin: Cinema) {
    await this.toy01.setup(cin, this.pro, this.group01);
  }

  /** after both kitchens are set up: record every rig call's pose */
  tapAll() {
    tap(charsOf(this.toy00), this.taps00);
    tap(charsOf(this.toy01), this.taps01);
  }

  /** the prologue's frame 0 acted off screen, for this page's aspect (once) */
  private targetFor(cin: Cinema) {
    const k = cin.portrait ? 'port' : 'land';
    if (this.target[k]) return this.target[k]!;
    const sc = this.pro;
    sc.director.portrait = cin.portrait;
    const cues: StageFrame['cues'] = {};
    for (const id of sc.cast) cues[id] = sc.director.actor(id, 0);
    const f: StageFrame = { t: 0, frameT: 0, state: sc.blocking.at(0), cues, shot: { ...sc.director.shot(0), u: 0 }, clock: sc.clock0, scene: sc, sinceSwitch: 0 };
    const sub: SubFrame = { t: 0, frameT: 0, k: 0, n: 1 };
    this.taps01.clear();
    this.toy01.frame(cin, f, sub);
    const poses = new Map<string, BodyPose>();
    for (const [id, p] of this.taps01) poses.set(id, clonePose(p));
    this.group01.updateMatrixWorld(true);
    // and its chairs (June's stands pulled out at 01's start, ready for her: tucked in at the overture's, it showed in 9:16)
    const chairs = new Map<string, THREE.Vector3>();
    for (const [id, o] of Object.entries(chairsOf(this.toy01))) chairs.set(id, o.position.clone());
    return (this.target[k] = { poses, holds: handHolds(charsOf(this.toy01), this.group01), chairs });
  }

  /** the furniture as the prologue opens on it, for the whole overture: the chair nobody sits in here */
  furniture(cin: Cinema) {
    const T = this.targetFor(cin);
    const ch = chairsOf(this.toy00);
    for (const id of FREE_CHAIRS) {
      const p = T.chairs.get(id);
      if (p && ch[id]) ch[id].position.copy(p);
    }
  }

  /** before the overture's kitchen is posed for this sub-frame (so the off-screen prologue's camera and grade are overwritten) */
  prime(cin: Cinema) {
    this.targetFor(cin);
    this.taps00.clear();
  }

  /** after the overture's kitchen is posed: settle the cast into the prologue's frame 0 over the last HANDOFF_BLEND s */
  settle(cin: Cinema, t: number, end: number) {
    const u = (t - (end - HANDOFF_BLEND)) / HANDOFF_BLEND;
    if (u <= 0) return;
    const w = minJerk(Math.min(1, u));
    const T = this.targetFor(cin);
    const chars = charsOf(this.toy00);
    this.group00.updateMatrixWorld(true);
    // (each prop stays in the hand the prologue holds it in: chosen by nearness, the box swapped hands mid-settle, 7.6 cm)
    const holds = handHolds(chars, this.group00, T.holds);
    for (const [id, c] of chars) {
      const a = this.taps00.get(id);
      const b = T.poses.get(id);
      if (!a || !b || !c.root.visible) continue;
      // (no follow-through in the settle: its lag comes from the overture's own motion, and 01 opens on a still cast: with
      // it, June's head and Felix's face stood 2-4 px off 01's frame 0 at the cut. The cast is still for a second before
      // the settle (medley.ts staging), so there's no lag to lose when it goes)
      c.follow = null;
      const P = blendPose(a, b, w) as BodyPose;
      arcHands(a, b, P, w);
      c.pose(P);
    }
    // the props go with the hands that hold them, their place in the hand blended to the prologue's
    for (const [name, h] of holds) {
      const p = this.group00.getObjectByName(name);
      const c = chars.get(h.id);
      if (!p || !c) continue;
      const h1 = T.holds.get(name);
      const rel = h1 ? blendMatrix(h.rel, h1.rel, w) : h.rel;
      const world = c.handWorld(h.side).clone().multiply(rel);
      p.parent!.updateWorldMatrix(true, false);
      const local = p.parent!.matrixWorld.clone().invert().multiply(world);
      local.decompose(p.position, p.quaternion, p.scale);
      p.updateMatrixWorld(true);
    }
  }
}

/** keep a copy of the pose each character's rig was last posed with */
function tap(chars: Chars, into: Map<string, BodyPose>) {
  for (const [id, c] of chars) {
    const proto = Object.getPrototypeOf(c) as { pose: (P: BodyPose) => void };
    (c as unknown as { pose: (P: BodyPose) => void }).pose = (P: BodyPose) => {
      into.set(id, clonePose(P));
      proto.pose.call(c, P);
    };
  }
}
