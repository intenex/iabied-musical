import * as THREE from 'three';
import { IC } from '../palette.ts';
import { chrome, applyStudioEnv } from '../../../heroes/ic-studio.ts';
import { SweetenerPacket, Chili, PillPack } from '../../../heroes/ic-props.ts';
import { ShelfTag, tagReady, swing, type TagFace } from '../../../heroes/ic-tag.ts';
import { Pedestal } from './v2-set.ts';
import { PROPS } from '../copy.ts';

/**
 * VERSE 2's prize row (builder C): the pedestals in an arc in front of
 * EVOLUTION's machine, one per prize, and the chrome rail above them where
 * each prize's shelf tag (builder A's ShelfTag: TRAINED FOR → GOT) swings in
 * and hangs. By "see?" the row of tags is the diagram.
 *
 * Slots (world, metres; the machine is at the origin facing +z):
 *   tongue · sugar · chili · feather (the peacock's souvenir) · pill
 */

// ---------------------------------------------------------------- tweakables
/** the loose packets come in on a slant: their outward speed (m/s, along each one's own direction from the
 *  pedestal's middle), so each enters the top-down frame from its edge instead of falling through the lens */
const RAIN_DRIFT = 0.9;
/** the loose packets' toss height (× the old drop, which started above the top-down lens: they crossed the 16:9 frame
 *  huge and motion-blurred, 55.4-55.8), how long before landing each one shows (s; still off frame then), the slide's
 *  settle (s: the sideways speed eases to rest as it lands, no dead stop) and the tumble (rad/s) */
const RAIN_HEIGHT = 0.4;
const RAIN_SHOW = 0.6;
const RAIN_SLIDE = 0.15;
const RAIN_TUMBLE = 4;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export type Slot = 'tongue' | 'sugar' | 'chili' | 'feather' | 'pill' | 'cone';
export const SLOTS: Slot[] = ['tongue', 'sugar', 'chili', 'feather', 'pill', 'cone'];
/** the row: a straight line of pedestals in front of the machine (a gap in the middle shows it) */
export const ROW = { z: 1.25, x: { tongue: -1.68, sugar: -1.12, chili: -0.56, feather: 0.56, pill: 1.12, cone: 1.68 } as Record<Slot, number>, h: 0.3, r: 0.2 };
/** the rail's height and depth (the tags hang from it, behind the pedestals) */
export const RAIL_Y = 0.86;
export const RAIL_Z = ROW.z - 0.12;

export function slotPos(s: Slot) {
  return V(ROW.x[s], 0, ROW.z);
}
/** the pedestal top's centre for slot s */
export function slotTop(s: Slot) {
  return slotPos(s).add(V(0, ROW.h, 0));
}
/** every prize faces the audience (+z) */
export function slotYaw(_s: Slot) {
  return 0;
}

export class PrizeRow {
  readonly group = new THREE.Group();
  readonly pedestals: Record<Slot, Pedestal> = {} as Record<Slot, Pedestal>;
  readonly tags: Partial<Record<Slot, ShelfTag>> = {};
  readonly rail: THREE.Group = new THREE.Group();
  readonly ready: Promise<void>;
  constructor(env: THREE.Texture, faces: Partial<Record<Slot, TagFace>>) {
    const colors: Record<Slot, string> = { tongue: IC.mint, sugar: IC.pink, chili: IC.mint, feather: IC.lilac, pill: IC.butter, cone: IC.pink };
    for (const s of SLOTS) {
      const p = new Pedestal(env, { r: ROW.r, h: ROW.h, color: colors[s] });
      p.group.position.copy(slotPos(s));
      this.pedestals[s] = p;
      this.group.add(p.group);
    }
    // the rail: a straight chrome bar on two end posts, behind the pedestals
    const cm = chrome(env);
    const x0 = ROW.x.tongue - 0.3;
    const x1 = ROW.x.cone + 0.3;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, x1 - x0, 24), cm);
    bar.rotation.z = Math.PI / 2;
    bar.position.set((x0 + x1) / 2, RAIL_Y, RAIL_Z);
    bar.castShadow = true;
    this.rail.add(bar);
    for (const x of [-0.32, 0.32]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, RAIL_Y, 16), cm);
      post.position.set(x, RAIL_Y / 2, RAIL_Z);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.012, 32), cm);
      foot.position.set(x, 0.006, RAIL_Z);
      this.rail.add(post, foot);
    }
    for (const x of [x0, x1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 10), cm);
      cap.position.set(x, RAIL_Y, RAIL_Z);
      this.rail.add(cap);
    }
    this.group.add(this.rail);
    this.ready = tagReady().then(() => {
      for (const s of SLOTS) {
        const f = faces[s];
        if (!f) continue;
        const paper = ({ tongue: 'mint', sugar: 'pink', chili: 'butter', feather: 'lilac', pill: 'mint', cone: 'cream' } as const)[s];
        const tag = new ShelfTag({ front: f, paper, hang: 'string', stringLen: 0.22, env, fillRow: s === 'pill' ? 1 : -1 });
        this.tags[s] = tag;
        this.group.add(tag.group);
      }
      applyStudioEnv(this.group, env);
    });
  }
  /** the rail point above slot s */
  railAt(s: Slot) {
    return V(ROW.x[s], RAIL_Y, RAIL_Z);
  }
  /** pose a slot's tag: it drops onto the rail at t0 (swinging in), hangs after */
  poseTag(s: Slot, t: number, t0: number, o: { scale?: number; glow?: number; fill?: number; visible?: boolean } = {}) {
    const tag = this.tags[s];
    if (!tag) return;
    const k = Math.min(1, Math.max(0, (t - (t0 - 0.22)) / 0.22));
    const drop = 1 - (1 - k) * (1 - k);
    const at = this.railAt(s).add(V(0, 0.3 * (1 - drop), 0));
    tag.pose({
      pos: at,
      scale: o.scale ?? 0.3,
      yaw: 0,
      swing: swing(t, t0, { amp: 0.45, freq: 1.3, damp: 0.16 }) * 0.8,
      twist: 0.12 * Math.sin((t - t0) * 2.1) * Math.exp(-Math.max(0, t - t0) * 0.8),
      glow: o.glow ?? Math.exp(-Math.max(0, t - t0) / 0.3) * (t > t0 ? 1 : 0),
      fill: o.fill,
      time: t,
      visible: (o.visible ?? true) && t > t0 - 0.22,
    });
  }
}

// ---------------------------------------------------------------- shot D: packets
export class PacketRain {
  readonly group = new THREE.Group();
  readonly hero: SweetenerPacket;
  readonly ready: Promise<void>;
  private loose: SweetenerPacket[] = [];
  private holder: THREE.Group;
  constructor(env: THREE.Texture, renderer: THREE.WebGLRenderer) {
    const cols = [IC.pink, IC.mint, IC.butter, IC.lilac];
    this.hero = new SweetenerPacket({ env, text: PROPS.packet, color: IC.pink, renderer });
    this.group.add(this.hero.group);
    for (let i = 0; i < 9; i++) {
      const p = new SweetenerPacket({ env, text: PROPS.packet, color: cols[i % cols.length], renderer });
      this.loose.push(p);
      this.group.add(p.group);
    }
    // a little chrome card holder for the hero packet
    this.holder = new THREE.Group();
    const cm = chrome(env);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.006, 32), cm);
    const wire = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0015, 8, 24, Math.PI), cm);
    wire.position.y = 0.012;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.012, 8), cm);
    stem.position.y = 0.006;
    this.holder.add(base, wire, stem);
    this.group.add(this.holder);
    this.ready = Promise.all([this.hero.ready, ...this.loose.map((l) => l.ready)]).then(() => undefined);
  }
  /** t0 = when the first loose packet lands; land = when the hero lands face-up; up = when it springs upright */
  pose(t: number, t0: number, land: number, up: number, scale: number) {
    // packets in pedestal-top space (metres; the group is scaled by `scale`)
    this.loose.forEach((p, i) => {
      const at = t0 + i * 0.07 + h1(i * 3.3) * 0.05;
      const r = 0.05 + 0.1 * h1(i * 5.1);
      const a = h1(i * 7.3) * 6.28;
      const x = (Math.cos(a) * r) / scale;
      const z = (Math.sin(a) * r * 0.8) / scale;
      const yaw = h1(i * 2.9) * 6.28;
      const fall = Math.max(0, at - t);
      const y = 0.0015 + i * 0.0011 + (4.9 * fall * fall * 0.35 * RAIN_HEIGHT) / scale;
      const tumble = fall * RAIN_TUMBLE;
      // tossed in low from outside the frame on a slant, sliding to rest (straight down, they fell through the top-down lens)
      const out = (RAIN_DRIFT * (fall - RAIN_SLIDE * (1 - Math.exp(-fall / RAIN_SLIDE)))) / scale;
      p.group.position.set(x + Math.cos(a) * out, y, z + Math.sin(a) * out);
      p.group.rotation.set(-Math.PI / 2 + tumble * 0.7, yaw + tumble * 0.3, tumble * 0.5, 'YXZ');
      p.group.visible = t > at - RAIN_SHOW;
      if (t > at) p.group.position.y += ((0.006 * Math.exp(-(t - at) * 18) * Math.abs(Math.sin((t - at) * 30))) / scale) * 0.3;
      p.pose({ tear: 0 });
    });
    // the hero packet: drops in face-up on `land`, springs upright into its holder on `up`
    const k0 = Math.min(1, Math.max(0, (t - up) / 0.35));
    const k = k0 <= 0 ? 0 : 1 - Math.exp(-k0 * 6) * Math.cos(k0 * 9);
    const fall = Math.max(0, land - t);
    const bounce = t > land ? 0.004 * Math.exp(-(t - land) * 14) * Math.abs(Math.sin((t - land) * 26)) : 0;
    this.hero.group.position.set(0, 0.004 + (0.022 * k) + (0.4 * fall * fall * 4.9 * 0.35) / scale + bounce, 0.008 * k);
    this.hero.group.rotation.set((-Math.PI / 2) * (1 - k) + fall * 4, fall * 2 + 0.12 * (1 - k), 0);
    this.hero.group.visible = t > land - 0.7;
    this.holder.position.set(0, 0, 0.008);
    this.holder.visible = k > 0.01;
    this.holder.scale.setScalar(Math.max(0.001, Math.min(1, k * 1.5)));
    this.group.scale.setScalar(scale);
  }
  badge() {
    return this.hero.group.localToWorld(V(0.022, 0.0, 0.005));
  }
}

export { Chili, PillPack };
