import * as THREE from 'three';
import { IC } from '../palette.ts';
import { chrome, applyStudioEnv } from '../../../heroes/ic-studio.ts';
import { SweetenerPacket, Chili, PillPack, PACKET, packetPuff } from '../../../heroes/ic-props.ts';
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
/** the loose packets land this far apart (s) at most, all of them at least RAIN_CLEAR before the hero packet, so the hero
 *  lands on top of the pile on "sugar" and nothing lands on it before it springs upright */
const RAIN_GAP = 0.05;
const RAIN_CLEAR = 0.06;
/** the pile: each packet comes to rest on what is under it when it lands (the pedestal's top, its chrome rim, the packets
 *  already down), tipped the way a stiff packet settles lowest; on the way in it rides over the packets already there,
 *  never through them. `gap`: between touching surfaces (m, packet space); `slope`: the steepest tip (rise per metre);
 *  `steps`: the tip search's grid per axis */
const PILE = { gap: 0.0003, slope: 0.45, steps: 17 };
/** the loose packets' pillow (× the hero's; real packets lie thin, and fat ones heaped up into a tower) */
const LOOSE_FLAT = 0.6;
/** where the loose packets come to rest: a loose ring round the middle, where the hero lands on top (heaped over the
 *  middle, nine stacked into a tower the hero then stood on): each one's distance from the pedestal's middle (m,
 *  world; the ring is squashed front to back by RING_Z), how far its yaw strays from lying along the ring (rad), and
 *  how far round it strays from its even spot (× the spacing) */
const RAIN_SPOT = [0.15, 0.185];
const RING_Z = 0.85;
const RING_YAW = 0.5;
const RING_JIT = 0.5;
/** the hero's chrome card holder: its round foot's radius (m, packet space; it stands on the pile, so a narrow foot) */
const HOLDER_FOOT = 0.025;
const HOLDER_BASE = 0.006;
/** how deep the card stands in the foot's slot (m, packet space) */
const HOLDER_SLOT = 0.002;
/** how low a packet's underside reaches below its centre when it stands at `th` rad from lying face up (its edge and
 *  its pillow, the larger) */
function underside(th: number) {
  let m = 0;
  for (const f of FACE) m = Math.max(m, Math.abs(f.v) * Math.sin(th) + (f.puff + PACKET.rough) * Math.cos(th));
  return m;
}
/** the pedestal's chrome rim: its tube's radius (m, world; Pedestal's) */
const RIM_TUBE = 0.018;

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
/** a packet's resting pose in pedestal-top packet space: its centre (x, z), its yaw, its centre's height y and its tip
 *  (the slopes a, b of its mid-plane along its own width and height) */
interface Lay {
  x: number;
  z: number;
  yaw: number;
  y: number;
  a: number;
  b: number;
  /** its pillow's thickness (× a full packet's) */
  flat: number;
}
const HW = PACKET.w / 2;
const HH = PACKET.h / 2;
/** sample points over a packet's face (local u along the width, v along the height) with the pillow under each */
const FACE: { u: number; v: number; puff: number }[] = [];
for (let i = 0; i <= 8; i++)
  for (let j = 0; j <= 6; j++) {
    const u = -HW + (i / 8) * PACKET.w;
    const v = -HH + (j / 6) * PACKET.h;
    FACE.push({ u, v, puff: packetPuff(u, v) });
  }
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const eA = new THREE.Euler();
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);

export class PacketRain {
  readonly group = new THREE.Group();
  readonly hero: SweetenerPacket;
  readonly ready: Promise<void>;
  private loose: SweetenerPacket[] = [];
  private holder: THREE.Group;
  /** the pile, solved once per timing: each loose packet's landing time and rest, the hero's rest, the holder's floor */
  private pile: { key: string; at: number[]; lay: Lay[]; hero: Lay; holdY: number } | null = null;
  constructor(env: THREE.Texture, renderer: THREE.WebGLRenderer) {
    const cols = [IC.pink, IC.mint, IC.butter, IC.lilac];
    this.hero = new SweetenerPacket({ env, text: PROPS.packet, color: IC.pink, renderer });
    this.group.add(this.hero.group);
    for (let i = 0; i < 9; i++) {
      const p = new SweetenerPacket({ env, text: PROPS.packet, color: cols[i % cols.length], renderer });
      this.loose.push(p);
      this.group.add(p.group);
    }
    // a little chrome place-card holder for the hero packet: a round foot with a slot across its top
    this.holder = new THREE.Group();
    const cm = chrome(env);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(HOLDER_FOOT * 0.88, HOLDER_FOOT, HOLDER_BASE, 40), cm);
    base.position.y = HOLDER_BASE / 2;
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(HOLDER_FOOT * 1.7, 0.0022), new THREE.MeshBasicMaterial({ color: 0x0b0a0e }));
    slot.rotation.x = -Math.PI / 2;
    slot.position.y = HOLDER_BASE + 0.0001;
    this.holder.add(base, slot);
    this.group.add(this.holder);
    this.ready = Promise.all([this.hero.ready, ...this.loose.map((l) => l.ready)]).then(() => undefined);
  }
  /** the height of what lies under a point (packet space): the pedestal's top (0), its rim's tube, the packets in `lays` */
  private static floor(x: number, z: number, lays: Lay[], scale: number) {
    const R = ROW.r / scale;
    const tube = RIM_TUBE / scale;
    const rho = Math.hypot(x, z);
    let s = rho <= R ? 0 : -Infinity;
    const d = rho - R;
    if (Math.abs(d) < tube) s = Math.max(s, Math.sqrt(tube * tube - d * d));
    for (const L of lays) {
      const dx = x - L.x;
      const dz = z - L.z;
      const c = Math.cos(L.yaw);
      const sn = Math.sin(L.yaw);
      const u = dx * c - dz * sn;
      const v = -dx * sn - dz * c;
      if (Math.abs(u) > HW || Math.abs(v) > HH) continue;
      s = Math.max(s, L.y + L.a * u + L.b * v + packetPuff(u, v) * L.flat + PACKET.rough);
    }
    return s;
  }
  /** the lowest centre height at which a packet at (x, z, yaw) with tip (a, b) clears everything in `lays` */
  private static need(x: number, z: number, yaw: number, a: number, b: number, lays: Lay[], scale: number, flat = 1) {
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    let y = -Infinity;
    for (const f of FACE) {
      const fl = PacketRain.floor(x + f.u * c - f.v * sn, z - f.u * sn - f.v * c, lays, scale);
      if (fl > -Infinity) y = Math.max(y, fl + f.puff * flat + PACKET.rough - a * f.u - b * f.v);
    }
    return y + PILE.gap;
  }
  /** a packet dropped at (x, z, yaw) settles: the tip that leaves its centre lowest (a stiff packet's resting pose) */
  private static settle(x: number, z: number, yaw: number, lays: Lay[], scale: number, flat: number): Lay {
    let best: Lay = { x, z, yaw, y: PacketRain.need(x, z, yaw, 0, 0, lays, scale, flat), a: 0, b: 0, flat };
    const n = PILE.steps;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const a = PILE.slope * ((2 * i) / (n - 1) - 1);
        const b = PILE.slope * ((2 * j) / (n - 1) - 1);
        // a hair of preference for lying flat, so a packet on a flat floor never tips for nothing
        const y = PacketRain.need(x, z, yaw, a, b, lays, scale, flat) + 1e-5 * (Math.abs(a) + Math.abs(b));
        if (y < best.y - 1e-7) best = { x, z, yaw, y, a, b, flat };
      }
    return best;
  }
  /** each loose packet's rest spot (before the pile is solved): its centre, its yaw and the way it slides in */
  private spot(i: number, scale: number) {
    const n = this.loose.length;
    // round the ring out of order (0, 4, 8, 3, ...), so they don't land like a clock hand
    const a = (((i * 4) % n) + RING_JIT * (h1(i * 7.3) - 0.5)) * ((2 * Math.PI) / n) + 0.4;
    const r = RAIN_SPOT[0] + (RAIN_SPOT[1] - RAIN_SPOT[0]) * h1(i * 5.1);
    return { x: (Math.cos(a) * r) / scale, z: (Math.sin(a) * r * RING_Z) / scale, yaw: -a + Math.PI / 2 + RING_YAW * (h1(i * 2.9) - 0.5), dir: a };
  }
  private solve(t0: number, land: number, scale: number) {
    const key = `${t0}|${land}|${scale}`;
    if (this.pile?.key === key) return this.pile;
    const n = this.loose.length;
    const gap = Math.min(RAIN_GAP, (land - RAIN_CLEAR - t0) / (n - 0.5));
    const at = this.loose.map((_, i) => t0 + i * gap + h1(i * 3.3) * gap * 0.5);
    const lay: Lay[] = [];
    this.loose.forEach((_, i) => {
      const s = this.spot(i, scale);
      lay.push(PacketRain.settle(s.x, s.z, s.yaw, lay, scale, LOOSE_FLAT));
    });
    // the hero lands on top, square to the lens; its holder stands on what's under the hero's middle
    const hero = PacketRain.settle(0, 0, 0, lay, scale, 1);
    let holdY = 0;
    for (let k = 0; k < 13; k++) {
      const rr = k === 0 ? 0 : k < 5 ? HOLDER_FOOT / 2 : HOLDER_FOOT;
      const aa = (k * Math.PI) / 4;
      holdY = Math.max(holdY, PacketRain.floor(Math.cos(aa) * rr, 0.008 + Math.sin(aa) * rr, lay, scale));
    }
    // ... and stands high enough that the standing card's lower edge (wider than the foot) clears the packets under it
    for (let k = 0; k <= 12; k++)
      for (const dz of [-0.0045, 0, 0.0045]) {
        const edge = PacketRain.floor(-HW + (k / 12) * PACKET.w, 0.008 + dz, lay, scale);
        holdY = Math.max(holdY, edge + PILE.gap - (HOLDER_BASE - HOLDER_SLOT));
      }
    this.pile = { key, at, lay, hero, holdY };
    return this.pile;
  }
  /** t0 = when the first loose packet lands; land = when the hero lands face-up; up = when it springs upright */
  pose(t: number, t0: number, land: number, up: number, scale: number) {
    // packets in pedestal-top space (metres; the group is scaled by `scale`)
    const pile = this.solve(t0, land, scale);
    this.loose.forEach((p, i) => {
      const at = pile.at[i];
      const L = pile.lay[i];
      const dir = this.spot(i, scale).dir;
      const fall = Math.max(0, at - t);
      const tumble = fall * RAIN_TUMBLE;
      // its footprint's yaw: the spin about the vertical plus the spin in its own plane (both turn it on the lens)
      const yaw = L.yaw + 0.8 * tumble;
      // tossed in low from outside the frame on a slant, sliding to rest (straight down, they fell through the top-down lens)
      const out = (RAIN_DRIFT * (fall - RAIN_SLIDE * (1 - Math.exp(-fall / RAIN_SLIDE)))) / scale;
      const x = L.x + Math.cos(dir) * out;
      const z = L.z + Math.sin(dir) * out;
      let y = L.y + (4.9 * fall * fall * 0.35 * RAIN_HEIGHT) / scale;
      if (fall > 0) {
        // on the way in it rides over the packets already down (and the rim), its tumbling edge clear of them
        const down = pile.lay.filter((_, j) => pile.at[j] <= t);
        y = Math.max(y, PacketRain.need(x, z, yaw, L.a, L.b, down, scale, L.flat) + HH * Math.abs(Math.sin(0.7 * tumble)));
      } else y += ((0.006 * Math.exp(-(t - at) * 18) * Math.abs(Math.sin((t - at) * 30))) / scale) * 0.3;
      p.group.position.set(x, y, z);
      p.group.scale.set(1, 1, L.flat);
      // yaw · face up · the rest's tip · the tumble (about its width, then spinning in its own plane)
      p.group.quaternion.setFromEuler(eA.set(-Math.PI / 2, L.yaw + 0.3 * tumble, 0, 'YXZ'));
      p.group.quaternion.multiply(qA.setFromAxisAngle(AY, -Math.atan(L.a))).multiply(qB.setFromAxisAngle(AX, Math.atan(L.b) + 0.7 * tumble));
      p.group.quaternion.multiply(qA.setFromAxisAngle(AZ, 0.5 * tumble));
      p.group.visible = t > at - RAIN_SHOW;
      p.pose({ tear: 0 });
    });
    // the hero packet: drops in face-up on top of the pile on `land`, springs upright into its holder on `up`
    const H = pile.hero;
    const k0 = Math.min(1, Math.max(0, (t - up) / 0.35));
    const k = k0 <= 0 ? 0 : 1 - Math.exp(-k0 * 6) * Math.cos(k0 * 9);
    const fall = Math.max(0, land - t);
    const bounce = t > land ? 0.004 * Math.exp(-(t - land) * 14) * Math.abs(Math.sin((t - land) * 26)) : 0;
    let y = H.y + (0.4 * fall * fall * 4.9 * 0.35) / scale + bounce;
    // falling, its tumbling edges stay clear of the pile
    if (fall > 0) y = Math.max(y, H.y + HH * Math.abs(Math.sin(fall * 4)) + HW * Math.abs(Math.sin(fall * 2)));
    // springing up, it stands in the holder on the pile; its lower edge swings clear of the packets under it
    const grow = Math.max(0.001, Math.min(1, k * 1.5));
    const stand = pile.holdY + HOLDER_BASE - HOLDER_SLOT + HH;
    const seat = HOLDER_SLOT * Math.min(1, Math.max(0, (k - 0.85) / 0.15)) + PILE.gap;
    if (k > 0) y = Math.max(y + (stand - H.y) * k, pile.holdY + HOLDER_BASE * grow + underside((Math.PI / 2) * Math.min(1, k)) + PILE.gap - seat);
    this.hero.group.position.set(0, y, 0.008 * k);
    this.hero.group.rotation.set((-Math.PI / 2 + Math.atan(H.b)) * (1 - k) + fall * 4, -Math.atan(H.a) * (1 - k) + fall * 2, 0);
    this.hero.group.visible = t > land - 0.7;
    this.holder.position.set(0, pile.holdY, 0.008);
    this.holder.visible = k > 0.01;
    this.holder.scale.setScalar(grow);
    this.group.scale.setScalar(scale);
  }
  badge() {
    return this.hero.group.localToWorld(V(0.022, 0.0, 0.005));
  }
}

export { Chili, PillPack };
