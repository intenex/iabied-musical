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
  [T.pill, T.twist + 0.2],
  [T.fake, T.gibberish],
  [T.peacocks, T.iLike - 0.1],
];
/** the stutter as a door lights (s) */
/** Mink's mouth in pair 3: its soft smile at rest, and how far it opens on a syllable (bridge.ts passes the jaw) */
const MINK_MOUTH = { rest: 0.12, open: 0.7 };
const STUTTER = 0.16;
/** the case light colours */
const WARM = new THREE.Color(NIGHT.warm);
const AI = new THREE.Color(NIGHT.ai);
/** pooled interior lights */
const POOL = 4;
const POOL_POWER = 2.6;
/** where a pooled lamp sits in its case (height, depth from the glass): high and forward, so flat paper faces catch it */
const POOL_AT = { v: 1.62, w: -0.03 };
/** pair 0's case lamp before the shed lights come on (the smiles carry shot B) */
const LAMP_DARK = 0.42;
/** tag size (m wide) and how far below the plate's centre it hangs */
export const TAG_SCALE = 0.4;
const TAG_HANG_V = 0.125;
/** content scales (the heroes' own units → the cabinet) */
const PILL_SCALE = 6.2;
const PACKET_SCALE = 4.6;
const PEACOCK_SCALE = 0.56;
const MINK_SCALE = 0.135;
const YOU_SCALE = 2.6;
/** the plinths' lacquer: a dusk mauve (they sit behind the read-along, and pale they took the words' contrast under the case lamps) */
const PLINTH_COLOR = '#6B6170';
/** the marionettes' stage (the plinth top their feet dangle over; the paper "you" stands on it) */
const PUPPET_FLOOR = 0.64;

/** a door's light level at t: a stutter on, then steady */
export function doorLevel(t: number, on: number) {
  if (t < on) return 0;
  const a = t - on;
  if (a > STUTTER) return 1;
  const k = Math.floor(a * 60);
  return hash(k * 3.1 + on) > 0.45 ? 0.9 : 0.1;
}

export interface DoorLevels {
  /** [k][0] left, [k][1] right: each door's state (0 dark → 1 lit) */
  lv: [number, number][];
  /** each case's light (pair 0's smilers stay dark until "Humans": the smiles carry shot B) */
  glow: [number, number][];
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
  /** the flood's tag: GOT ▒▒▒▒▒▒ (static), hung over the aisle (shot G) */
  floodTag!: ShelfTag;
  private staticStrip!: StaticStrip;
  private floodLamp!: THREE.PointLight;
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
    this.plinthMat = new THREE.MeshPhysicalMaterial({ color: PLINTH_COLOR, roughness: 0.35, clearcoat: 0.8, envMap: env(), envMapIntensity: 0.1 });
    const plinth = (k: number, side: 'L' | 'R', y: number, w = 0.46, d = 0.36) => {
      const p = new THREE.Mesh(new RoundedBoxGeometry(w, y - DOOR_Y, d, 3, 0.02), this.plinthMat);
      p.position.set(0, (y + DOOR_Y) / 2, -0.36);
      S.content(k, side).add(p);
    };
    // ---- pair 1: the pill pack; the paper "you"; the puppets
    this.pill = new PillPack({ env: E, days: BRIDGE.pill.days, title: BRIDGE.pill.title });
    await this.pill.ready;
    this.pill.group.scale.setScalar(PILL_SCALE);
    this.pill.group.position.set(0, 1.18, -0.24);
    this.pill.group.rotation.set(-0.18, 0.12, 0.05);
    this.pill.pose({ popped: 17 });
    S.content(1, 'L').add(this.pill.group);
    const you = paperPerson({ skin: '#F1C9A5', hair: '#8A5A2B', shirt: IC.pink, variant: 3 });
    you.scale.setScalar(YOU_SCALE);
    you.position.set(0, PUPPET_FLOOR, -0.3);
    this.puppets = new Marionettes({ yay: BRIDGE.yay, you });
    S.content(1, 'R').add(this.puppets.group);
    plinth(1, 'R', PUPPET_FLOOR, 0.62, 0.34);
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
    this.floodTag = new ShelfTag({ front: minkFace(BRIDGE.mink.unknown, BRIDGE.mink.unknownFoot), paper: 'pink', hang: 'string', stringLen: 0.5, env: E });
    S.group.add(this.floodTag.group);
    // its GOT row: moving blue static, written left to right on "recognize" (unreadable on purpose)
    this.staticStrip = new StaticStrip();
    this.floodTag.attach(this.staticStrip.mesh, STATIC_UV.u, STATIC_UV.v);
    this.floodLamp = new THREE.PointLight('#DCE6FF', 0, 2.2, 1.4);
    this.floodLamp.position.copy(FLOOD_TAG.pos).add(new THREE.Vector3(0.1, -0.3, 0.7));
    S.group.add(this.floodLamp);
    // ---- the light pool
    for (let i = 0; i < POOL; i++) {
      const L = new THREE.PointLight('#FFFFFF', 0, 2.2, 1.5);
      S.group.add(L);
      this.pool.push(L);
    }
  }

  /** the flood tag's card centre (world), for the focus pull */
  floodTagPos() {
    return this.floodTag.uvToWorld(0.5, 0.5);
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
  pose(t: number, T: BridgeTimes, o: { floodOut: number; near: number; flood: number; jaw?: number; tokenClose?: boolean }): DoorLevels {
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
    // (close on the hero token, the other two candies would be cut by the frame's edge and the lyric: they sit that shot out)
    this.candies.pose(t, { on: T.gibberish, segs: [T.solid, T.gold, T.magikarp], sweet: T.sweet, heroOnly: o.tokenClose });
    this.packets.forEach((p, i) => {
      p.group.position.y += 0;
      p.group.rotation.z = [-0.1, 0.22, -0.18][i] + Math.sin(t * 1.1 + i * 2) * 0.03;
    });
    // pair 3
    const fan = 0.35 + 0.65 * smooth(seg(t, T.tail - 0.05, T.tail + 0.9));
    this.peacock.pose({ t, fan, shiver: Math.exp(-Math.max(0, t - T.tail - 0.9) / 0.5) * (t > T.tail + 0.6 ? 1 : 0), head: { yaw: 0.15 * Math.sin(t * 0.8), pitch: 0 } });
    const grin = smooth(seg(t, T.angry - 0.02, T.angry + 0.25));
    // Mink sings its line (o.jaw, from bridge.ts's speech track): its soft smile opens on each syllable; the grin on "angry"
    const say = MINK_MOUTH.rest + MINK_MOUTH.open * (o.jaw ?? 0);
    this.mink.update(t, { smile: say * (1 - grin), grin, happy: 0.3 * (1 - grin), gaze: { x: 0, y: 0 }, want: 0.35 + 0.4 * grin, screen: 0.9 * lv[3][1] + 0.1 });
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
      // (a neighbour's tags at the frame's edge were cut-off words: only the pair we're at shows them)
      const here = k === o.near;
      mt.pose({ pos: p, scale: TAG_SCALE, yaw: Math.PI / 2, swing: sw, flip, fill, glow: 0.4 * lv[k][1], visible: out > 0.5 && here });
      const tw = this.twinTags[k];
      tw.pose({ pos: this.tagPivot(k, 'L'), scale: TAG_SCALE, yaw: Math.PI / 2, swing: swing(t, a, { amp: 0.15, freq: 1.0, damp: 0.25 }) * (t > a ? 1 : 0.05), glow: 0.3 * lv[k][0], visible: out > 0.5 && here && t > a - 0.02 });
    }
    // the flood's tag: swings in over the aisle on "Twist", GOT fills with ▒ on "recognize"
    const fin = seg(t, T.twistA - 0.1, T.twistA + 0.5);
    this.floodTag.pose({
      pos: FLOOD_TAG.pos,
      scale: FLOOD_TAG.scale,
      yaw: FLOOD_TAG.yaw,
      swing: swing(t, T.twistA + 0.3, { amp: 0.5, freq: 0.9, damp: 0.22 }) * fin + (1 - fin) * 1.2,
      glow: 0.15,
      visible: o.flood > 0.5 && t > T.twistA - 0.1,
    });
    this.staticStrip.pose(t, seg(t, T.recognize - 0.02, T.recognize + 0.35));
    this.floodLamp.intensity = o.flood > 0.5 ? 0.45 * fin : 0;
    // contents fade out as the flood takes the doors
    for (let k = 0; k < 4; k++) for (const sd of ['L', 'R'] as const) this.set.content(k, sd).visible = out > 0.02;
    // the case lamps: pair 0's smilers are lit only by their glowing smiles until "Humans"
    const lamp = lv.map(([l, r], k) => [l, k === 0 ? r * (LAMP_DARK + (1 - LAMP_DARK) * shedLights) : r] as [number, number]);
    this.poolLights(lamp, o.near);
    return { lv, glow: lamp };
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
      L.position.copy(g.localToWorld(new THREE.Vector3(0, POOL_AT.v, POOL_AT.w)));
      L.color.copy(c.side === 'L' ? WARM : AI).lerp(new THREE.Color('#FFFFFF'), 0.35);
      L.intensity = POOL_POWER * c.v;
    });
  }
}

/** the flood's tag (world): hung from the ceiling over the aisle, ahead of the flood camera */
const FLOOD_TAG = { pos: new THREE.Vector3(-0.2, 2.42, -11.7), scale: 0.66, yaw: 0.15 };
/** the static strip's centre on the flood tag's face (uv, from bottom-left): the GOT row */
const STATIC_UV = { u: 0.47, v: 0.29 };

/** blue TV static in a strip (the AI's unreadable "GOT"), revealed left to right */
class StaticStrip {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uReveal: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uT, uReveal; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          if (vUv.x > uReveal) discard;
          // chunky blocks of static in six "letters", each block flickering 24× a second
          vec2 cell = floor(vec2(vUv.x * 54.0, vUv.y * 9.0));
          float letter = floor(vUv.x * 6.0);
          float gap = step(0.86, fract(vUv.x * 6.0));
          float n = h(cell + floor(uT * 24.0) * vec2(1.7, 3.1));
          float v = step(0.38, n) * (1.0 - gap);
          vec3 ink = mix(vec3(0.10, 0.12, 0.30), vec3(0.24, 0.48, 1.0) * 1.6, step(0.8, n));
          if (v < 0.5) discard;
          gl_FragColor = vec4(ink, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.1), this.mat);
  }
  pose(t: number, reveal: number) {
    this.mat.uniforms.uT.value = t;
    this.mat.uniforms.uReveal.value = reveal;
    this.mesh.visible = reveal > 0.001;
  }
}

/** where the pair shots stand (m out from the glass); the sheds' forced perspective aims here */
export const PAIR_EYE_W = 2.55;
export const PAIR_EYE_V = 1.5;
export { CAB_D };
