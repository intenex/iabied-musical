import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, type ModelInstance } from '../../../kit/models.ts';
import { clamp01, smooth, seg, lerp, hash } from '../../../kit/anim.ts';
import { HC } from '../palette.ts';
import { V1 } from '../copy.ts';
import { restyle, officeMat } from '../../../heroes/hc-office.ts';
import { PAINT, type Theatre } from '../../../heroes/hc-theatre.ts';
import { canvas, texture, inkText, font } from '../../../heroes/hc-art.ts';

/**
 * Verse 1's living miniatures on builder B's Theatre of Proofs (stage-local
 * metres: floor at y = 0, x ∈ ±0.25 across, z ∈ ±0.11, +z downstage):
 *   Team       the two draft horses in harness (`draft-horses`, clip draft_Walk), with a head toss
 *   Carriage   the coach (`carriage`), its shafts dropping when the team is unhitched
 *   MotorCar   the Model T (`model-t`), wheels that spin, puffs of exhaust
 *   Signpost   a little wooden post: PASTURE → (copy.ts V1.pasture), springs up from a trap
 *   paintStreet(th)  the backdrop: a cobbled street at dusk, painted in B's engraved-wash style
 * All motion is a pure function of the caller's params (no state between frames).
 */

/** the horses' coats, darkened a touch under the stage key (1 = as modelled) */
const HORSE_TONE = 0.72;
/** the blond manes, tails and leg feathering (they caught the footlights and bloomed white) */
const HAIR_TONE = 0.42;
/** a warm varnish over the coach and the motorcar (they read grey-blue under the stage key) */
const VARNISH = new THREE.Color(1.0, 0.82, 0.62);
/** miniature scale: real metres → stage metres (horses ≈ 0.13 m tall) */
export const MINI = 1 / 16;

function sizeOf(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root, true);
}

// ---------------------------------------------------------------- the team
export class Team {
  readonly group = new THREE.Group();
  inst: ModelInstance | null = null;
  private neck: { b: THREE.Bone; q: THREE.Quaternion }[] = [];
  private clip = 'draft_Walk';
  static async create(cin: Cinema) {
    const t = new Team();
    const m = await tryModel('draft-horses');
    if (m) {
      const inst = m.instance();
      t.inst = inst;
      t.clip = m.clips[0]?.name ?? t.clip;
      // a stray copy of a tail mesh sits 166 model units away from the team: hide it
      inst.root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && /tail-print/i.test(o.name) && !(o as THREE.SkinnedMesh).isSkinnedMesh) o.visible = false;
      });
      inst.pose(t.clip, 0);
      const inner = new THREE.Group();
      inner.add(inst.root);
      // the team is ~2.06 model units tall (≈ metres); scale to miniature, feet on the floor, centred
      const b = sizeOf(inst.root);
      const meshB = new THREE.Box3();
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh && me.visible) meshB.union(new THREE.Box3().setFromObject(me, true));
      });
      void b;
      const c = meshB.getCenter(new THREE.Vector3());
      inst.root.position.set(-c.x, -meshB.min.y, -c.z);
      inner.scale.setScalar(MINI);
      restyle(inst.root, cin, { env: 0.18, clone: true });
      // the coats read too pale under the stage key: a touch deeper
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        for (const mm of (Array.isArray(me.material) ? me.material : [me.material]) as THREE.MeshStandardMaterial[]) {
          // the hair (mane, tail, feathering: one blond texture) is what blooms: darker, matte, no sheen
          const hair = /soreny|farok|labszor/i.test(mm.name);
          mm.color?.multiplyScalar(hair ? HAIR_TONE : HORSE_TONE);
          mm.roughness = hair ? 1 : Math.max(mm.roughness, 0.7);
          mm.envMapIntensity = hair ? 0.04 : 0.12;
        }
      });
      t.group.add(inner);
      inst.bones().forEach((bn, name) => {
        if (/^neck|^skull/i.test(name)) t.neck.push({ b: bn, q: bn.quaternion.clone() });
      });
    }
    return t;
  }
  /**
   * pos (stage-local), yaw (0 = facing +z; π/2 = walking toward +x), walk = clip time (s),
   * toss 0..1 (heads thrown up and back), show
   */
  set(p: { pos: THREE.Vector3Like; yaw: number; walk: number; toss?: number; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    if (!this.group.visible || !this.inst) return;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.y = p.yaw;
    // reset the neck to rest first (the walk may not animate it: nothing may carry over between frames)
    for (const n of this.neck) n.b.quaternion.copy(n.q);
    this.inst.pose(this.clip, p.walk);
    const toss = p.toss ?? 0;
    if (toss > 0) for (const n of this.neck) n.b.rotateX(-toss * 0.22);
  }
}

// ---------------------------------------------------------------- the carriage
export class Carriage {
  readonly group = new THREE.Group();
  private tilt = new THREE.Group();
  static async create(cin: Cinema) {
    const c = new Carriage();
    const m = await tryModel('carriage');
    if (m) {
      const inst = m.instance();
      const b = sizeOf(inst.root);
      const ctr = b.getCenter(new THREE.Vector3());
      // the model's wheels: the rear axle sits near +x (its shafts point to -x); pivot the tilt at the rear axle
      const rearX = b.max.x - (b.max.x - b.min.x) * 0.18;
      inst.root.position.set(-rearX, -b.min.y, -ctr.z);
      // real coach ≈ 3.1 m long including shafts: model units are cm
      const s = 0.01 * MINI;
      const inner = new THREE.Group();
      inner.add(inst.root);
      inner.scale.setScalar(s);
      // face +x (shafts forward, toward the team)
      inner.rotation.y = Math.PI;
      c.tilt.add(inner);
      restyle(inst.root, cin, { env: 0.12, clone: true });
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh) for (const mm of (Array.isArray(me.material) ? me.material : [me.material]) as THREE.MeshStandardMaterial[]) mm.color?.multiply(VARNISH).multiplyScalar(0.9);
      });
    }
    c.group.add(c.tilt);
    return c;
  }
  /** pos = the rear axle on the floor; shafts drop forward by `drop` 0..1 (unhitched) */
  set(p: { pos: THREE.Vector3Like; yaw?: number; drop?: number; roll?: number; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.y = p.yaw ?? 0;
    // pitched about the rear axle: the shafts' tips come down onto the boards
    this.tilt.rotation.z = -(p.drop ?? 0) * 0.16;
    void p.roll;
  }
  /** the carriage's length ahead of the rear axle (stage m), for spacing the team */
  static get reach() {
    return 3.09 * 0.82 * MINI;
  }
}

// ---------------------------------------------------------------- the motorcar
export class MotorCar {
  readonly group = new THREE.Group();
  private wheels: { pivot: THREE.Group }[] = [];
  private puffs: THREE.Mesh[] = [];
  private puffMat: THREE.MeshStandardMaterial;
  private tailLocal = new THREE.Vector3();
  private body = new THREE.Group();
  constructor(cin: Cinema) {
    this.puffMat = officeMat(cin, { color: 0xbab3a6, roughness: 1, transparent: true, opacity: 0.6, depthWrite: false, env: 0.05 });
  }
  static async create(cin: Cinema) {
    const car = new MotorCar(cin);
    const m = await tryModel('model-t');
    if (m) {
      const inst = m.instance();
      const root = inst.root;
      const b = sizeOf(root);
      const len = b.max.x - b.min.x;
      // a touring Model T is ~3.4 m long
      const s = (3.4 / len) * MINI;
      const ctr = b.getCenter(new THREE.Vector3());
      root.position.set(-ctr.x, -b.min.y, -ctr.z);
      const inner = new THREE.Group();
      inner.add(root);
      inner.scale.setScalar(s);
      inner.rotation.y = Math.PI; // face +x
      car.body.add(inner);
      restyle(root, cin, { env: 0.2, clone: true });
      root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        for (const mm of (Array.isArray(me.material) ? me.material : [me.material]) as THREE.MeshStandardMaterial[]) if (!/GOLD/i.test(mm.name)) mm.color?.lerp(mm.color.clone().multiply(VARNISH), 0.6);
      });
      // the headlamps' own glow is too hot in the toy's scale
      root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        const mats = Array.isArray(me.material) ? me.material : [me.material];
        for (const mm of mats as THREE.MeshStandardMaterial[]) if (mm.emissive) mm.emissiveIntensity = Math.min(mm.emissiveIntensity ?? 1, 0.25);
      });
      // wheels: the four tyres (pPipe6..9) and every part whose centre lies inside a tyre: reparent each
      // set under a pivot at the tyre's centre so it can spin about the axle
      root.updateMatrixWorld(true);
      const tyres: THREE.Object3D[] = [];
      root.traverse((o) => {
        if (/^pPipe[6-9]$/.test(o.name)) tyres.push(o);
      });
      const parts: THREE.Mesh[] = [];
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) parts.push(o as THREE.Mesh);
      });
      for (const ty of tyres) {
        const tb = new THREE.Box3().setFromObject(ty, true);
        const tc = tb.getCenter(new THREE.Vector3());
        const r = Math.max(tb.max.y - tb.min.y, tb.max.x - tb.min.x) / 2;
        const pivot = new THREE.Group();
        root.add(pivot);
        pivot.position.copy(root.worldToLocal(tc.clone()));
        pivot.updateMatrixWorld(true);
        for (const pt of parts) {
          if (!pt.parent) continue;
          const pb = new THREE.Box3().setFromObject(pt, true);
          const pc = pb.getCenter(new THREE.Vector3());
          const ps = pb.getSize(new THREE.Vector3());
          if (pc.distanceTo(tc) < r * 0.9 && Math.max(ps.x, ps.y) < r * 2.3) pivot.attach(pt);
        }
        car.wheels.push({ pivot });
      }
      // exhaust: behind the car, low
      car.tailLocal.set(-1.75 * MINI, 0.25 * MINI, 0.35 * MINI);
    }
    car.group.add(car.body);
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), car.puffMat.clone());
      car.puffs.push(p);
      car.group.add(p);
    }
    return car;
  }
  /** pos (stage-local, centre on the floor), yaw (0 = facing +x), roll = distance travelled (m: spins the wheels),
   *  chug 0..1 (the engine's shiver), puff = time (s) since the engine started (exhaust), show */
  set(p: { pos: THREE.Vector3Like; yaw?: number; roll: number; chug?: number; puff?: number; t: number; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001;
    if (!this.group.visible) return;
    this.group.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.group.rotation.y = p.yaw ?? 0;
    const wr = 0.37 * MINI; // wheel radius (stage m)
    for (const w of this.wheels) w.pivot.rotation.z = p.roll / wr;
    const chug = p.chug ?? 0;
    this.body.position.y = Math.abs(Math.sin(p.t * 38)) * 0.0007 * chug;
    this.body.rotation.x = Math.sin(p.t * 31) * 0.01 * chug;
    // puffs: each one born every 0.22 s, drifting up and back, growing and fading
    const pt = p.puff ?? -1;
    this.puffs.forEach((m, i) => {
      if (pt < 0) {
        m.visible = false;
        return;
      }
      const period = 0.22;
      const age = ((pt - i * period) % (period * this.puffs.length) + period * this.puffs.length) % (period * this.puffs.length);
      const born = pt - age >= 0;
      m.visible = born;
      const u = age / (period * this.puffs.length);
      m.position.set(this.tailLocal.x - u * 0.03, this.tailLocal.y + u * 0.025, this.tailLocal.z + (hash(i) - 0.5) * 0.01);
      m.scale.setScalar(0.4 + u * 2.2);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - u) * smooth(clamp01(u * 8));
    });
  }
}

// ---------------------------------------------------------------- the signpost
export class Signpost {
  readonly group = new THREE.Group();
  private board: THREE.Group;
  constructor(cin: Cinema) {
    const wood = officeMat(cin, { color: 0x6a4a2c, roughness: 0.7, env: 0.08 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.12, 0.006), wood);
    post.position.y = 0.06;
    post.castShadow = true;
    this.group.add(post);
    // the arrow board, lettered in white paint
    const [cv, c] = canvas(640, 160);
    c.fillStyle = '#5b3a1e';
    c.beginPath();
    c.moveTo(0, 20);
    c.lineTo(540, 20);
    c.lineTo(630, 80);
    c.lineTo(540, 140);
    c.lineTo(0, 140);
    c.closePath();
    c.fill();
    c.strokeStyle = '#2a170a';
    c.lineWidth = 6;
    c.stroke();
    inkText(c, V1.pasture, 290, 112, { font: font('display', 900, 92), color: '#F1E8D4', align: 'center', track: 6, uneven: 0.6 });
    const tex = texture(cv, true);
    const bm = officeMat(cin, { map: tex, transparent: true, alphaTest: 0.5, roughness: 0.6, env: 0.08, side: THREE.DoubleSide });
    this.board = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.02), bm);
    board.castShadow = true;
    this.board.add(board);
    this.board.position.set(0.03, 0.105, 0.004);
    this.group.add(this.board);
  }
  /** rise 0..1 (springs up from the trap with an overshoot), sway (the board swings) */
  set(p: { pos: THREE.Vector3Like; rise: number; sway?: number; show?: number }) {
    this.group.visible = (p.show ?? 1) > 0.001 && p.rise > 0.001;
    const r = p.rise;
    this.group.position.set(p.pos.x, p.pos.y - (1 - r) * 0.13, p.pos.z);
    this.board.rotation.z = (p.sway ?? 0) * 0.15;
  }
}

// ---------------------------------------------------------------- the backdrop
/** a cobbled street at dusk: lit shop windows, a gas lamp, the livery stable, cobbles running to a low horizon */
export function paintStreet(th: Theatre, slot = 0) {
  th.paint(slot, (c, w, h) => {
    PAINT.ground(c, w, h, 31);
    const hz = h * 0.58;
    PAINT.sky(c, w, h, hz, '#3d4f6e', '#e8b98a');
    // a thin moon
    c.save();
    c.fillStyle = '#f5e7c8';
    c.globalAlpha = 0.85;
    c.beginPath();
    c.arc(w * 0.78, h * 0.16, 34, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    c.arc(w * 0.795, h * 0.15, 30, 0, Math.PI * 2);
    c.fill();
    c.restore();
    // terraces either side, in perspective toward a vanishing point
    const vp = { x: w * 0.52, y: hz };
    const house = (x0: number, x1: number, top0: number, top1: number, col: string, seed: number) => {
      const path = new Path2D();
      path.moveTo(x0, h);
      path.lineTo(x0, top0);
      path.lineTo(x1, top1);
      path.lineTo(x1, h);
      path.closePath();
      PAINT.wash(c, path, col, 0.7);
      PAINT.hatch(c, path, { angle: -1.2, gap: 8, width: 1.4, alpha: 0.35 });
      PAINT.ink(c, path, 3);
      // windows, a few lit warm
      const n = 3;
      for (let i = 0; i < n; i++) {
        const u0 = (i + 0.25) / n;
        const u1 = (i + 0.7) / n;
        for (const v of [0.35, 0.6]) {
          const xa = lerp(x0, x1, u0);
          const xb = lerp(x0, x1, u1);
          const ya = lerp(top0, top1, u0) + (h - lerp(top0, top1, u0)) * (v - 0.12);
          const yb = lerp(top0, top1, u1) + (h - lerp(top0, top1, u1)) * (v - 0.12);
          const hh = (h - lerp(top0, top1, (u0 + u1) / 2)) * 0.14;
          const wp = new Path2D();
          wp.moveTo(xa, ya);
          wp.lineTo(xb, yb);
          wp.lineTo(xb, yb + hh);
          wp.lineTo(xa, ya + hh);
          wp.closePath();
          const lit = hash(seed * 13 + i * 7 + v * 3) > 0.4;
          PAINT.wash(c, wp, lit ? '#ffcf7a' : '#2c3344', lit ? 0.95 : 0.8);
          PAINT.ink(c, wp, 2);
        }
      }
    };
    house(0, w * 0.2, h * 0.08, h * 0.3, '#7a5a48', 1);
    house(w * 0.2, w * 0.36, h * 0.3, hz - h * 0.12, '#8a6c52', 2);
    house(w * 0.36, w * 0.46, hz - h * 0.12, hz - h * 0.05, '#6c5a50', 3);
    house(w, w * 0.8, h * 0.1, h * 0.32, '#6e5446', 4);
    house(w * 0.8, w * 0.66, h * 0.32, hz - h * 0.12, '#80644e', 5);
    house(w * 0.66, w * 0.58, hz - h * 0.12, hz - h * 0.05, '#655448', 6);
    // shop signs (copy.ts V1.street)
    PAINT.label(c, V1.street.livery, w * 0.17, h * 0.47, 44, { font: 'display', colour: '#2a1a0c', align: 'center', track: 0.06 });
    PAINT.label(c, V1.street.coach, w * 0.83, h * 0.5, 34, { font: 'display', colour: '#2a1a0c', align: 'center', track: 0.06 });
    // the cobbled road running away to the vanishing point: a dark wash, kerbs converging, rows of setts
    const road = new Path2D();
    road.moveTo(w * 0.22, h);
    road.lineTo(vp.x - 14, hz);
    road.lineTo(vp.x + 14, hz);
    road.lineTo(w * 0.78, h);
    road.closePath();
    PAINT.wash(c, road, '#5c5046', 0.85);
    c.save();
    c.clip(road);
    c.strokeStyle = HC.ink;
    // converging joints (the setts' long lines run toward the vanishing point)
    for (let k = -8; k <= 8; k++) {
      c.globalAlpha = 0.35;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(vp.x + k * 1.5, hz);
      c.lineTo(vp.x + k * (w * 0.035), h);
      c.stroke();
    }
    for (let r = 0; r < 30; r++) {
      const v = Math.pow(r / 30, 1.9);
      const y = hz + (h - hz) * v;
      c.globalAlpha = 0.2 + v * 0.5;
      c.lineWidth = 0.6 + v * 2.4;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.restore();
    // kerbs and pavements either side
    for (const sx of [-1, 1]) {
      const kerb = new Path2D();
      kerb.moveTo(vp.x + sx * 14, hz);
      kerb.lineTo(sx < 0 ? w * 0.22 : w * 0.78, h);
      c.save();
      c.strokeStyle = HC.ink;
      c.lineWidth = 4;
      c.stroke(kerb);
      c.restore();
      const pave = new Path2D();
      pave.moveTo(vp.x + sx * 14, hz);
      pave.lineTo(sx < 0 ? w * 0.22 : w * 0.78, h);
      pave.lineTo(sx < 0 ? w * 0.02 : w * 0.98, h);
      pave.lineTo(vp.x + sx * 40, hz);
      pave.closePath();
      PAINT.wash(c, pave, '#9a8a76', 0.6);
    }
    // a gas lamp on the left pavement, its glow
    c.save();
    const g = c.createRadialGradient(w * 0.27, h * 0.36, 4, w * 0.27, h * 0.36, 160);
    g.addColorStop(0, 'rgba(255,214,140,0.85)');
    g.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = g;
    c.fillRect(w * 0.27 - 160, h * 0.36 - 160, 320, 320);
    c.strokeStyle = HC.ink;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(w * 0.27, h * 0.38);
    c.lineTo(w * 0.27, h * 0.86);
    c.stroke();
    c.fillStyle = '#ffe2a0';
    c.fillRect(w * 0.27 - 14, h * 0.33, 28, 34);
    c.strokeRect(w * 0.27 - 14, h * 0.33, 28, 34);
    c.restore();
    PAINT.vignette(c, w, h, 0.45);
  });
}

void seg;
