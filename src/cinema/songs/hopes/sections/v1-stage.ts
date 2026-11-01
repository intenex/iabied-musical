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
  /** the team's size in model units (≈ m), centred: z from the tail's tips (zMin) to the noses (zMax); H tall; xh the half width of the pair */
  dims = { zMin: -1.64, zMax: 1.64, L: 3.28, H: 2.38, xh: 1.0 };
  private pose = { x: 0, y: 0, z: 0, yaw: 0 };
  /** the reins' loose ends (skinned vertices), see reinEnd() */
  reins: { mesh: THREE.SkinnedMesh; idx: number[] }[] = [];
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
      t.dims = { zMin: meshB.min.z - c.z, zMax: meshB.max.z - c.z, L: meshB.max.z - meshB.min.z, H: meshB.max.y - meshB.min.y, xh: (meshB.max.x - meshB.min.x) / 2 };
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
      // the reins' loose ends (they stop in the air over the rumps): the rear tips of the two top-harness meshes
      inst.root.traverse((o) => {
        const me = o as THREE.SkinnedMesh;
        if (!me.isSkinnedMesh) return;
        const g = me.geometry;
        g.computeBoundingBox();
        const bb = g.boundingBox!;
        if (!(bb.min.y > 1.5 && bb.min.z < -0.95 && bb.max.z > 1.7)) return;
        const pa = g.getAttribute('position');
        const ends: number[] = [];
        for (let i = 0; i < pa.count; i++) if (pa.getZ(i) < bb.min.z + 0.05) ends.push(i);
        ends.sort((a, b) => pa.getX(a) - pa.getX(b));
        // split into the left and right rein at the widest gap across
        let cut = ends.length, gap = 0.06;
        for (let i = 1; i < ends.length; i++) {
          const d = pa.getX(ends[i]) - pa.getX(ends[i - 1]);
          if (d > gap) (gap = d), (cut = i);
        }
        for (const part of [ends.slice(0, cut), ends.slice(cut)]) if (part.length) t.reins.push({ mesh: me, idx: part });
      });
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
    this.pose = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw };
    // reset the neck to rest first (the walk may not animate it: nothing may carry over between frames)
    for (const n of this.neck) n.b.quaternion.copy(n.q);
    this.inst.pose(this.clip, p.walk);
    const toss = p.toss ?? 0;
    if (toss > 0) for (const n of this.neck) n.b.rotateX(-toss * 0.22);
  }
  /** rein i's loose end (stage-local; call after set()) */
  reinEnd(i: number, out = new THREE.Vector3()) {
    const r = this.reins[i];
    out.set(0, 0, 0);
    if (!r) return out;
    this.group.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    for (const k of r.idx) out.add(r.mesh.getVertexPosition(k, v).applyMatrix4(r.mesh.matrixWorld));
    out.divideScalar(r.idx.length);
    return this.group.parent ? this.group.parent.worldToLocal(out) : out;
  }
  /** the tails' tips ahead of the team's centre (stage m; negative: behind) */
  get tailAhead() {
    return this.dims.zMin * MINI;
  }
  /**
   * a point on the team (stage-local): fz 0 at the tails' tips .. 1 at the noses, fy 0 the hooves .. 1 the ears,
   * side ±1 the horse (+1 = the model's +x, upstage once turned to walk +x), off from that horse's centre line (model units, + outward)
   */
  at(fz: number, fy: number, side: number, off = 0, out = new THREE.Vector3()) {
    const d = this.dims;
    out.set(side * (HORSE_X * d.xh + off), fy * d.H, d.zMin + fz * d.L).multiplyScalar(MINI);
    out.applyAxisAngle(UP, this.pose.yaw);
    return out.add(new THREE.Vector3(this.pose.x, this.pose.y, this.pose.z));
  }
}
const UP = new THREE.Vector3(0, 1, 0);
/** each horse's centre line, as a fraction of the pair's half width */
const HORSE_X = 0.59;

// ---------------------------------------------------------------- the carriage
export class Carriage {
  readonly group = new THREE.Group();
  private tilt = new THREE.Group();
  /** the splinter bar (the crossbar the traces pull on) ahead of the rear axle, and its height (stage m) */
  barAhead = 0.122;
  barY = 0.048;
  private raw = { rearX: 61.5, minY: -1.05, s: 0.01 * MINI };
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
      c.raw = { rearX, minY: b.min.y, s };
      c.barAhead = (rearX - BAR_RAW.x) * s;
      c.barY = (BAR_RAW.y - b.min.y) * s;
      // the model's pole is a 0.5 m stub beyond the splinter bar (it ended in the air between the horses): cut it off;
      // the Harness gives the team a full pole, neck yoke, whiffletrees and traces
      inst.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (!me.isMesh) return;
        const g = me.geometry.clone();
        const pa = g.getAttribute('position');
        const idx = g.getIndex();
        if (!idx) return;
        const keep: number[] = [];
        for (let i = 0; i < idx.count; i += 3) {
          const a = idx.getX(i), bb = idx.getX(i + 1), cc = idx.getX(i + 2);
          if (Math.max(pa.getX(a), pa.getX(bb), pa.getX(cc)) < BAR_RAW.stub) continue;
          keep.push(a, bb, cc);
        }
        g.setIndex(keep);
        me.geometry = g;
      });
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
    // the coach stays level: the pole drops on its own hinge (Harness)
    this.tilt.rotation.z = 0;
    void p.drop;
    void p.roll;
  }
  /** a point on the coach from the model's raw cm (x along it, y up) and a stage z offset across it */
  point(rx: number, ry: number, dz = 0, out = new THREE.Vector3()) {
    const g = this.group, r = this.raw;
    return out.set((r.rearX - rx) * r.s, (ry - r.minY) * r.s, dz).applyAxisAngle(UP, g.rotation.y).add(g.position);
  }
  /** the splinter bar's centre (stage-local) */
  bar(out = new THREE.Vector3()) {
    const g = this.group;
    return out.set(this.barAhead, this.barY, 0).applyAxisAngle(UP, g.rotation.y).add(g.position);
  }
}
/** the carriage model's splinter bar (raw cm: its centre x, height) and where its pole stub starts (x below this is cut) */
const BAR_RAW = { x: -133.5, y: 75.4, stub: -140.6 };

// ---------------------------------------------------------------- the harness
/**
 * The team's harness to the carriage (sweep 7: the team read as unhitched): a pole from the splinter bar forward
 * between the horses to a neck yoke strapped to both collars, a whiffletree per horse on the bar, and two leather
 * traces per horse from the hames back along the flanks to its whiffletree, drawn taut while they pull.
 * On the unhitch (`hitched` 1 → 0) the traces come off the whiffletrees and are looped up on the hips, the yoke's
 * straps let go, and the pole drops on its hinge until its tip rests on the boards.
 */
export const HARNESS = {
  /** on each horse (fractions of the team's length from the tails / of its height): the hames' trace hook, the back band, past the flank, past the rump */
  hames: { fz: 0.75, fy: 0.6, off: 0.36 },
  tug: { fz: 0.55, fy: 0.5, off: 0.47 },
  flank: { fz: 0.3, fy: 0.46, off: 0.47 },
  rump: { fz: 0.06, fy: 0.42, off: 0.48 },
  /** where a loose trace is looped up on the hip, and the low point of its loop */
  hook: { fz: 0.3, fy: 0.62, off: 0.56 },
  loop: { fz: 0.18, fy: 0.5, off: 0.56 },
  /** a let-go yoke strap hangs here from its collar (in front of the chest) */
  strapHang: { fz: 0.88, fy: 0.5 },
  /** the neck yoke ahead of the chests, the collars' bottoms its straps run to */
  yoke: { fz: 0.865, fy: 0.52 },
  collar: { fz: 0.835, fy: 0.57 },
  /** the whiffletree's half length (model units) and how far it sits ahead of the bar (stage m) */
  whiffleHalf: 0.36,
  whiffleAhead: 0.003,
  /** the reins: over the box's dashboard onto the driver's seat (the coach's raw cm), their spread across the seat (stage m),
   *  how far they sag; let go, they are looped over the horse's back */
  dash: { x: -118, y: 121 },
  seat: { x: -92, y: 106 },
  reinSpread: 0.006,
  reinSag: 0.006,
  reinDrape: [
    { fz: 0.3, fy: 0.88, off: 0.15 },
    { fz: 0.5, fy: 0.82, off: 0.45 },
    { fz: 0.54, fy: 0.6, off: 0.56 },
  ],
  /** the loose ends' swing as they come off (model units): traces up and out, reins up over the rump */
  swing: { up: 0.45, out: 0.25, reinUp: 1.0 },
  /** radii (stage m): the pole at its hinge and its tip, a trace, a whiffletree, the yoke */
  poleR: [0.0028, 0.0019] as [number, number],
  traceR: 0.0011,
  barR: 0.0013,
};
export class Harness {
  readonly group = new THREE.Group();
  private pole: THREE.Mesh;
  private yoke: THREE.Mesh;
  private whiffles: THREE.Mesh[] = [];
  private straps: THREE.Mesh[] = [];
  private leather: THREE.MeshStandardMaterial;
  constructor(cin: Cinema) {
    const env = cin.envMap;
    const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color('#4b2c18').multiply(VARNISH), roughness: 0.45, envMap: env, envMapIntensity: 0.14 });
    this.leather = new THREE.MeshStandardMaterial({ color: new THREE.Color('#1d1510'), roughness: 0.48, envMap: env, envMapIntensity: 0.14 });
    const H = HARNESS;
    // unit-length bars along +y, set between two points each frame
    this.pole = new THREE.Mesh(new THREE.CylinderGeometry(H.poleR[1], H.poleR[0], 1, 12, 1).translate(0, 0.5, 0), wood);
    this.yoke = new THREE.Mesh(new THREE.CylinderGeometry(H.barR, H.barR, 1, 10, 1).translate(0, 0.5, 0), wood);
    for (let i = 0; i < 2; i++) this.whiffles.push(new THREE.Mesh(new THREE.CylinderGeometry(H.barR, H.barR, 1, 10, 1).translate(0, 0.5, 0), wood));
    for (const m of [this.pole, this.yoke, ...this.whiffles]) {
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), this.leather);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      this.straps.push(m);
      this.group.add(m);
    }
  }
  private static span(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a);
    const L = d.length() || 1e-6;
    m.position.copy(a);
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(L));
    m.scale.set(1, L, 1);
  }
  private strap(i: number, pts: THREE.Vector3[], r: number) {
    const m = this.straps[i];
    m.geometry.dispose();
    m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 40, r, 6, false);
  }
  /** hitched 1 = in harness .. 0 = the traces looped up; drop 0..1 = the pole's tip down on the boards */
  set(team: Team, carriage: Carriage, p: { hitched: number; drop: number; show: number }) {
    this.group.visible = p.show > 0.001;
    if (!this.group.visible) return;
    const H = HARNESS;
    const free = 1 - Math.max(0, Math.min(1, p.hitched));
    const bar = carriage.bar();
    const xh = team.dims.xh;
    const fwd = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, carriage.group.rotation.y);
    const side = (s: number) => new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, carriage.group.rotation.y).multiplyScalar(-s);
    // the pole: hinged at the bar, its tip at the yoke while hitched; dropped, it pitches down until the tip rests on the boards
    const yokeAt = team.at(H.yoke.fz, H.yoke.fy, 0);
    const toYoke = yokeAt.clone().sub(bar);
    const len = toYoke.length();
    const pitch0 = Math.asin(Math.max(-1, Math.min(1, toYoke.y / len)));
    const pitch1 = -Math.asin(Math.min(1, (bar.y - H.poleR[1]) / len));
    const pitch = pitch0 + (pitch1 - pitch0) * p.drop;
    const flat = new THREE.Vector3(toYoke.x, 0, toYoke.z).normalize();
    const tip = bar.clone().add(flat.multiplyScalar(len * Math.cos(pitch))).setY(bar.y + len * Math.sin(pitch));
    Harness.span(this.pole, bar, tip);
    // the neck yoke across the tip, its straps up to the collars (let go, they hang from the collars)
    const across = side(1).normalize();
    const yHalf = (HORSE_X + 0.08) * xh * MINI;
    Harness.span(this.yoke, tip.clone().addScaledVector(across, -yHalf), tip.clone().addScaledVector(across, yHalf));
    for (const [i, s] of [[0, 1], [1, -1]] as const) {
      const collar = team.at(H.collar.fz, H.collar.fy, s);
      const end = tip.clone().addScaledVector(across, s * HORSE_X * xh * MINI);
      const hang = team.at(H.strapHang.fz, H.strapHang.fy, s);
      const lo = end.lerp(hang, free);
      this.strap(4 + i, [collar, collar.clone().lerp(lo, 0.5), lo], H.traceR * 0.8);
    }
    // the whiffletrees on the bar, one behind each horse; the traces from the hames to their ends
    let k = 0;
    for (const s of [1, -1]) {
      const centre = bar.clone().addScaledVector(fwd, H.whiffleAhead).addScaledVector(side(s), HORSE_X * xh * MINI);
      const half = side(s).multiplyScalar(H.whiffleHalf * xh * MINI);
      Harness.span(this.whiffles[k], centre.clone().sub(half), centre.clone().add(half));
      for (const o of [1, -1]) {
        const at = (q: { fz: number; fy: number; off: number }) => team.at(q.fz, q.fy, s, o * q.off);
        const hook = centre.clone().addScaledVector(side(s), o * H.whiffleHalf * xh * MINI);
        // coming off, the ends swing up and out round the quarters (never through them)
        const arc = Math.sin(Math.PI * free) * MINI;
        const bump = new THREE.Vector3(0, H.swing.up * arc, 0).addScaledVector(side(s), o > 0 ? H.swing.out * arc : 0);
        const pts = [at(H.hames), at(H.tug), at(H.flank), at(H.rump).lerp(at(H.loop), free).add(bump), hook.lerp(at(H.hook), free).add(bump)];
        this.strap(k * 2 + (o > 0 ? 0 : 1), pts, H.traceR);
      }
      k++;
    }
    // the reins: from their loose ends over the rumps, down over the dashboard onto the box seat
    for (let i = 0; i < Math.min(4, team.reins.length); i++) {
      const end = team.reinEnd(i);
      const dz = (end.z - bar.z) * 0.25;
      const dash = carriage.point(H.dash.x, H.dash.y, dz);
      const seat = carriage.point(H.seat.x, H.seat.y, dz + (i % 2 ? 1 : -1) * H.reinSpread);
      const sideOf = end.z < bar.z ? 1 : -1;
      const mid = end.clone().lerp(dash, 0.5);
      mid.y -= H.reinSag;
      // let go, the box ends are lifted over the rump and the reins drape over the back and down the outer flank
      const lift = new THREE.Vector3(0, Math.sin(Math.PI * free) * H.swing.reinUp * MINI, 0);
      const [a, b, c] = H.reinDrape.map((q) => team.at(q.fz, q.fy, sideOf, q.off));
      const pts = [end, mid.lerp(a, free), dash.lerp(b, free).add(lift), seat.lerp(c, free).add(lift)];
      this.strap(6 + i, pts, H.traceR * 0.55);
    }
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
/** a cobbled street at dusk: lit shop windows, a gas lamp, cobbles running to a low horizon */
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
