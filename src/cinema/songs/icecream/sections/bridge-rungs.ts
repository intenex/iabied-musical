import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ShelfTag, tagReady, swing, type TagFace } from '../../../heroes/ic-tag.ts';
import { PillPack, SweetenerPacket } from '../../../heroes/ic-props.ts';
import { Peacock } from '../../../heroes/ic-peacock.ts';
import { Mink, type ChatMsg } from '../../../heroes/ic-mink.ts';
import { seg, smooth, hash } from '../../../kit/anim.ts';
import { IC } from '../palette.ts';
import { BRIDGE } from '../copy.ts';
import type { BridgeTimes } from './bridge-time.ts';
import { NightSet, wallPt, DOOR_W, DOOR_Y, DOOR_H, CAB_D, PLATE_V } from './bridge-set.ts';
import { Shed, paperPerson } from './bridge-cages.ts';
import { Marionettes } from './bridge-puppets.ts';
import { TokenCandies } from './bridge-tokens.ts';
import { AngryBubbles } from './bridge-angry.ts';
import { NIGHT, env } from './bridge-kit.ts';

/**
 * THE RUNGS (builder E): everything behind the bridge's eight doors, and the
 * two tags on each pair. Pair k = doors (k,'L') and (k,'R') of the night set:
 *
 *   pair 0  L: the battery-hen shed        R: the caged smilers on drips (Shed)
 *   pair 1  L: the pill pack (C's PillPack) R: the paper "you", then the yay-puppets
 *   pair 2  L: fake-sugar packets (C's)    R: the glitch-word candies
 *   pair 3  L: the peacock (C's Peacock)   R: Mink (D's hero) + the angry bubbles
 *
 * Each door "lights in turn" on its word (DOOR_ON below): a fluorescent stutter,
 * then its case light (warm for the human world, Cherenkov for Mink). A pool of
 * POOL point lights follows the brightest doors (light count stays constant).
 *
 *   const R = new Rungs(set); await R.build(T)
 *   R.prepare(t)               per frame (Mink's screen)
 *   R.pose(t, T)               per sub-frame → door levels for the set's DoorStates
 */

/** when each door lights (by word): returns the word time; [k][0] = left, [k][1] = right */
export const DOOR_ON = (T: BridgeTimes) => [
  [T.cages, T.zero],
  [T.pill, T.swap - 0.25],
  [T.fake, T.gibberish],
  [T.peacocks, T.iLike - 0.1],
];
/** the stutter as a door lights (s) */
const STUTTER = 0.16;
/** the case light colours */
const WARM = new THREE.Color(NIGHT.warm);
const AI = new THREE.Color(NIGHT.ai);
/** pooled interior lights */
const POOL = 4;
const POOL_POWER = 1.6;
/** pair 0's case lamp before the shed lights come on (the smiles carry shot B) */
const LAMP_DARK = 0.12;
/** tag size (m wide) and how far below the plate's centre it hangs */
export const TAG_SCALE = 0.4;
const TAG_HANG_V = 0.125;
/** content scales (the heroes' own units → the cabinet) */
const PILL_SCALE = 4.4;
const PACKET_SCALE = 4.6;
const PEACOCK_SCALE = 0.56;
const MINK_SCALE = 0.135;
const YOU_SCALE = 2.6;

/** a door's light level at t: a stutter on, then steady */
export function doorLevel(t: number, on: number) {
  if (t < on) return 0;
  const a = t - on;
  if (a > STUTTER) return 1;
  const k = Math.floor(a * 60);
  return hash(k * 3.1 + on) > 0.45 ? 0.9 : 0.1;
}

export interface DoorLevels {
  /** [k][0] left, [k][1] right */
  lv: [number, number][];
}

export class Rungs {
  readonly set: NightSet;
  humans!: Shed;
  hens!: Shed;
  pill!: PillPack;
  puppets!: Marionettes;
  packets: SweetenerPacket[] = [];
  candies!: TokenCandies;
  peacock!: Peacock;
  mink!: Mink;
  bubbles!: AngryBubbles;
  readonly minkTags: ShelfTag[] = [];
  readonly twinTags: ShelfTag[] = [];
  private pool: THREE.PointLight[] = [];
  private plinthMat!: THREE.MeshPhysicalMaterial;
  private on: number[][] = [];

  constructor(set: NightSet) {
    this.set = set;
  }

  async build(T: BridgeTimes, cin: { envMap: THREE.Texture; renderer: THREE.WebGLRenderer }) {
    const S = this.set;
    const E = cin.envMap;
    this.on = DOOR_ON(T);
    await tagReady();
    // ---- pair 0: the sheds (forced perspective toward the pair's eye)
    const eye = (side: 'L' | 'R') => new THREE.Vector3(S.pairU(0) - S.doorU(0, side), PAIR_EYE_V, PAIR_EYE_W);
    this.hens = new Shed('hen', { x0: -0.38, x1: 0.38, depth: 3.2, wall: -1, eye: eye('L'), seed: 2 });
    S.content(0, 'L').add(this.hens.group);
    this.humans = new Shed('human', { x0: -0.38, x1: 0.38, depth: 3.2, wall: 1, eye: eye('R'), drip: BRIDGE.drip, seed: 1 });
    S.content(0, 'R').add(this.humans.group);
    // a candy plinth for the props (pastel lacquer)
    this.plinthMat = new THREE.MeshPhysicalMaterial({ color: '#F4E9F2', roughness: 0.35, clearcoat: 0.8, envMap: env(), envMapIntensity: 0.1 });
    const plinth = (k: number, side: 'L' | 'R', y: number, w = 0.46, d = 0.36) => {
      const p = new THREE.Mesh(new RoundedBoxGeometry(w, y - DOOR_Y, d, 3, 0.02), this.plinthMat);
      p.position.set(0, (y + DOOR_Y) / 2, -0.36);
      S.content(k, side).add(p);
    };
    // ---- pair 1: the pill pack; the paper "you"; the puppets
    this.pill = new PillPack({ env: E, days: BRIDGE.pill.days, title: BRIDGE.pill.title });
    await this.pill.ready;
    this.pill.group.scale.setScalar(PILL_SCALE);
    this.pill.group.position.set(0, 1.22, -0.3);
    this.pill.group.rotation.set(-0.18, 0.12, 0.05);
    this.pill.pose({ popped: 17 });
    S.content(1, 'L').add(this.pill.group);
    const you = paperPerson({ skin: '#E8B48F', hair: '#2B1B12', shirt: IC.pink, variant: 1 });
    you.scale.setScalar(YOU_SCALE);
    you.position.set(0, 0.78, -0.3);
    this.puppets = new Marionettes({ yay: BRIDGE.yay, you });
    S.content(1, 'R').add(this.puppets.group);
    plinth(1, 'R', 0.78, 0.4, 0.3);
    // ---- pair 2: three packets (mirroring the three candies); the candies
    const packetSpots = [
      [0, 1.12, -0.22, 1, -0.1],
      [-0.13, 1.6, -0.38, 0.8, 0.22],
      [0.1, 0.66, -0.32, 0.75, -0.18],
    ];
    for (const [x, y, z, s, r] of packetSpots) {
      const pk = new SweetenerPacket({ env: E, text: BRIDGE.packet });
      await pk.ready;
      pk.group.scale.setScalar(PACKET_SCALE * s);
      pk.group.position.set(x, y, z);
      pk.group.rotation.set(0, 0.15, r);
      pk.pose({ tear: 0 });
      S.content(2, 'L').add(pk.group);
      this.packets.push(pk);
    }
    this.candies = new TokenCandies(BRIDGE.tokens);
    await this.candies.ready;
    S.content(2, 'R').add(this.candies.group);
    // ---- pair 3: the peacock; Mink and the bubbles
    this.peacock = new Peacock({ env: E, quality: 'cameo' });
    await this.peacock.ready;
    this.peacock.group.scale.setScalar(PEACOCK_SCALE);
    this.peacock.group.position.set(0.02, 0.7, -0.46);
    S.content(3, 'L').add(this.peacock.group);
    plinth(3, 'L', 0.7, 0.5, 0.4);
    // clip the fan at its case's side walls (it is ~1.7 m wide; the door is 0.8)
    {
      const g = S.content(3, 'L');
      g.updateWorldMatrix(true, false);
      const a = g.localToWorld(new THREE.Vector3(-DOOR_W / 2 + 0.03, 0, 0));
      const b = g.localToWorld(new THREE.Vector3(DOOR_W / 2 - 0.03, 0, 0));
      const dir = b.clone().sub(a).normalize();
      const planes = [new THREE.Plane().setFromNormalAndCoplanarPoint(dir, a), new THREE.Plane().setFromNormalAndCoplanarPoint(dir.clone().negate(), b)];
      this.peacock.group.traverse((o) => {
        const ms = (o as THREE.Mesh).material;
        if (!ms) return;
        for (const m of Array.isArray(ms) ? ms : [ms]) {
          (m as THREE.Material).clippingPlanes = planes;
          (m as THREE.Material).needsUpdate = true;
        }
      });
    }
    this.mink = new Mink({ env: E });
    await this.mink.ready;
    this.mink.group.scale.setScalar(MINK_SCALE);
    this.mink.group.position.set(0, 0.86, -0.34);
    S.content(3, 'R').add(this.mink.group);
    plinth(3, 'R', 0.86, 0.5, 0.36);
    this.bubbles = new AngryBubbles(BRIDGE.angry);
    S.content(3, 'R').add(this.bubbles.group);
    // ---- the tags: Mink's on Mink's handle, the twin's on the twin's handle
    const minkFace = (value: string, foot: string): TagFace => ({
      header: BRIDGE.mink.header,
      rows: [BRIDGE.mink.trained, { label: BRIDGE.mink.gotLabel, value }],
      foot,
      code: BRIDGE.mink.code,
    });
    const gots = [
      [BRIDGE.mink.zero, BRIDGE.mink.zeroFoot],
      [BRIDGE.mink.puppets, BRIDGE.mink.puppetsFoot],
      [BRIDGE.mink.gibberish, BRIDGE.mink.gibberishFoot],
      [BRIDGE.mink.anger, BRIDGE.mink.angerFoot],
    ];
    for (let k = 0; k < 4; k++) {
      const mt = new ShelfTag({
        front: minkFace(gots[k][0], gots[k][1]),
        back: k === 0 ? minkFace(BRIDGE.mink.cages, BRIDGE.mink.cagesFoot) : undefined,
        paper: 'pink',
        hang: 'string',
        stringLen: 0.12,
        fillRow: 1,
        env: E,
      });
      S.group.add(mt.group);
      this.minkTags.push(mt);
      const tw = new ShelfTag({ front: BRIDGE.twins[k], paper: 'mint', hang: 'string', stringLen: 0.12, env: E });
      S.group.add(tw.group);
      this.twinTags.push(tw);
    }
    // ---- the light pool
    for (let i = 0; i < POOL; i++) {
      const L = new THREE.PointLight('#FFFFFF', 0, 2.2, 1.5);
      S.group.add(L);
      this.pool.push(L);
    }
  }

  /** where door (k, side)'s tag hangs: from the bottom edge of its lit plate, over the top of the glass */
  tagPivot(k: number, side: 'L' | 'R', out = new THREE.Vector3()) {
    return wallPt(this.set.doorU(k, side), DOOR_Y + DOOR_H + PLATE_V - TAG_HANG_V, 0.1, out);
  }

  prepare(t: number, T: BridgeTimes) {
    // Mink's screen: the users' angry messages pop in on "angry" (red bubbles; D's chat renderer)
    const msgs: ChatMsg[] = BRIDGE.angryChat.map((text, i) => ({ who: 'user' as const, text, at: T.angry + i * 0.18, tone: 'angry' as const }));
    this.mink.drawScreen({ t, msgs: msgs.filter((m) => t >= m.at - 0.01), mood: 'night' });
  }

  /** pose all content; returns each door's light level */
  pose(t: number, T: BridgeTimes, o: { floodOut: number; near: number }): DoorLevels {
    const lv: [number, number][] = this.on.map(([a, b]) => [doorLevel(t, a), doorLevel(t, b)]);
    const out = 1 - o.floodOut;
    // pair 0
    const smiles = smooth(seg(t, T.smiles - 0.1, T.smiles + 0.5)) * (1 - 0.55 * smooth(seg(t, T.humans, T.humans + 0.6))) + 0.35 * Math.exp(-Math.max(0, t - T.happy) / 0.4) * (t > T.happy ? 1 : 0);
    const shedLights = smooth(seg(t, T.humans - 0.05, T.humans + 0.25));
    this.humans.pose(t, { smiles: smiles * lv[0][1], lights: shedLights * lv[0][1], drip: T.drip, tint: AI, far: lv[0][1] });
    this.hens.pose(t, { lights: lv[0][0], tint: WARM, far: lv[0][0] });
    // pair 1
    this.puppets.pose(t, { drop: T.puppets - 0.12, swap: T.swap, yays: [T.yay1, T.yay2, T.yay3], glow: lv[1][1], tint: AI });
    // pair 2
    this.candies.pose(t, { on: T.gibberish, segs: [T.solid, T.gold, T.magikarp], sweet: T.sweet });
    this.packets.forEach((p, i) => {
      p.group.position.y += 0;
      p.group.rotation.z = [-0.1, 0.22, -0.18][i] + Math.sin(t * 1.1 + i * 2) * 0.03;
    });
    // pair 3
    const fan = 0.35 + 0.65 * smooth(seg(t, T.tail - 0.05, T.tail + 0.9));
    this.peacock.pose({ t, fan, shiver: Math.exp(-Math.max(0, t - T.tail - 0.9) / 0.5) * (t > T.tail + 0.6 ? 1 : 0), head: { yaw: 0.15 * Math.sin(t * 0.8), pitch: 0 } });
    const grin = smooth(seg(t, T.angry - 0.02, T.angry + 0.25));
    this.mink.update(t, { smile: 0.6 + 0.4 * (1 - grin), grin, happy: 0.3 * (1 - grin), gaze: { x: 0, y: 0 }, want: 0.35 + 0.4 * grin, screen: 0.9 * lv[3][1] + 0.1 });
    this.bubbles.pose(t, { at: T.angry, amt: lv[3][1] });
    // tags: hang from the handles; Mink's GOT row is written on its word; pair 0's flips on "cages"
    const fillAt = [T.trained, T.puppets, T.gibberish, T.angry];
    for (let k = 0; k < 4; k++) {
      const [a, b] = this.on[k];
      const mt = this.minkTags[k];
      const p = this.tagPivot(k, 'R');
      const fill = seg(t, fillAt[k] - 0.02, fillAt[k] + 0.45);
      const flip = k === 0 ? smooth(seg(t, T.cages - 0.1, T.cages + 0.35)) : 0;
      const sw = swing(t, Math.max(b, fillAt[k] - 0.05), { amp: 0.12, freq: 1.1, damp: 0.25 }) * (t > b ? 1 : 0.1) + (k === 0 ? 0.25 * Math.sin(flip * Math.PI) : 0);
      mt.pose({ pos: p, scale: TAG_SCALE, yaw: Math.PI / 2, swing: sw, flip, fill, glow: 0.4 * lv[k][1], visible: out > 0.5 });
      const tw = this.twinTags[k];
      tw.pose({ pos: this.tagPivot(k, 'L'), scale: TAG_SCALE, yaw: Math.PI / 2, swing: swing(t, a, { amp: 0.15, freq: 1.0, damp: 0.25 }) * (t > a ? 1 : 0.05), glow: 0.3 * lv[k][0], visible: out > 0.5 && t > a - 0.02 });
    }
    // contents fade out as the flood takes the doors
    for (let k = 0; k < 4; k++) for (const sd of ['L', 'R'] as const) this.set.content(k, sd).visible = out > 0.02;
    // the case lamps: pair 0's smilers are lit only by their glowing smiles until "Humans"
    const lamp = lv.map(([l, r], k) => [l, k === 0 ? r * (LAMP_DARK + (1 - LAMP_DARK) * shedLights) : r] as [number, number]);
    this.poolLights(lamp, o.near);
    return { lv };
  }

  /** move the light pool to the lit doors of the pair the camera is at (then its neighbours) */
  private poolLights(lv: [number, number][], near: number) {
    const cand: { k: number; side: 'L' | 'R'; v: number; s: number }[] = [];
    lv.forEach(([l, r], k) => {
      const w = 1 / (1 + 3 * Math.abs(k - near));
      cand.push({ k, side: 'L', v: l, s: l * w }, { k, side: 'R', v: r, s: r * w });
    });
    cand.sort((a, b) => b.s - a.s);
    this.pool.forEach((L, i) => {
      const c = cand[i];
      if (!c || c.v <= 0) {
        L.intensity = 0;
        return;
      }
      const g = this.set.content(c.k, c.side);
      g.updateWorldMatrix(true, false);
      L.position.copy(g.localToWorld(new THREE.Vector3(0, DOOR_Y + DOOR_H - 0.12, -0.06)));
      L.color.copy(c.side === 'L' ? WARM : AI).lerp(new THREE.Color('#FFFFFF'), 0.35);
      L.intensity = POOL_POWER * c.v;
    });
  }
}

/** where the pair shots stand (m out from the glass); the sheds' forced perspective aims here */
export const PAIR_EYE_W = 2.55;
export const PAIR_EYE_V = 1.5;
export { CAB_D };
