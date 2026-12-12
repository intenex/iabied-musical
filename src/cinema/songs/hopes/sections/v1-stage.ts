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
 *   paintStreet(th)  the backcloth: a cobbled street at dusk in true one-point perspective from the stalls (STREET):
 *                    brick terraces with sashes, cornices, chimney pots and the horse trades' shops (V1.shops), gas
 *                    lamps on the pavements, the church at the far end, a dusk sky
 *   streetCloth(cin) the floor cloth that carries its road down the stage to the curtain line, sett for sett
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

// ---------------------------------------------------------------- the street (the backcloth and its floor cloth)
/**
 * The street scene (v1 B, C; sweep 7, lens B: it was flat tan facades with plain window slots and a pale grid of a
 * road standing up off the stage like a pyramid). A cobbled street at dusk painted as a toy-theatre backcloth in true
 * one-point perspective from the stalls camera, its road carried on down the stage by a floor cloth, sett for sett,
 * so the road runs from the footlights to the church at the far end without a seam. Every trade on it lives off the
 * horse (V1.shops). Everything is placed in street metres (x across, y up, s = depth behind the backcloth) and
 * projected: k = dist / (dist + s); canvas x = w/2 + x·k·px, y = eyeY + (eye − y)·k·py.
 */
export const STREET = {
  /** the stalls camera's eye over the stage floor (frontShot: aim 0.45 × OPEN_H + lift 0.04) and its distance to the backcloth (m) */
  eye: 0.2115,
  dist: 0.995,
  /** the backcloth plane (theatre.slotSize) in m, so the canvas maps to it */
  slotW: 0.7,
  slotH: 0.48,
  /** half the road (kerb to kerb), the kerbstone's width, the house fronts' x */
  road: 0.17,
  kerb: 0.008,
  facade: 0.27,
  /** the street's depth: the nearest house front painted (off the canvas edge), the church across the far end */
  near: -0.235,
  far: 5.2,
  /** a granite sett (along the street, across it) and the pavement's flags (along, across) */
  sett: [0.0055, 0.0105] as [number, number],
  flag: [0.034, 0.045] as [number, number],
  /** the gas lamps: depths (left side; the right side's are staggered half a gap), x, the lantern's height */
  lamps: [0.25, 1.15, 2.4, 4.1],
  lampX: 0.186,
  lampH: 0.19,
  /** dusk: the sky (top, horizon), the haze over the far end, the lamps' light */
  skyTop: '#1c2540',
  skyLow: '#e39a63',
  haze: '#b98f78',
  lampLight: '#ffd58a',
  /** multiplied over the backcloth's road at its foot so it meets the floor cloth's tone under the stage light */
  groundMatch: '#d2d9f2',
  /** the floor cloth on the stage (theatre-root z from the backcloth to the curtain line; canvas px per m) */
  cloth: { w: 0.58, z0: -0.284, z1: -0.004, px: 3000 },
};

/** the gas lamps' light on the painted street (round 8, the critic's AAA 2: the lamps lit nothing): a warmer, wider
 *  pool on the pavement under each lamp (`pool`: alpha, radius as a share of the lamp's scale) and a soft wash on the
 *  house front beside it (`wall`: alpha, radius, how high up the lamp it centres). `?lamppools=0` shows the before */
const LAMP_GLOW = { pool: [0.8, 0.11], wall: [0.42, 0.075, 0.75] } as const;
const LAMP_GLOW_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lamppools') !== '0';

type Side = -1 | 1;
interface House { s0: number; s1: number; h: number; col: string; shop: number; seed: number }

/** the houses along one side, near to far (the first four are placed; the rest of the terrace is varied by seed) */
function terrace(side: Side): House[] {
  const S = STREET;
  const placed: [number, number, string, number][] =
    side < 0
      ? [
          [0.36, 0.53, '#6a3c2c', 0],
          [0.3, 0.47, '#86704f', -1],
          [0.38, 0.57, '#a8987a', 2],
          [0.33, 0.5, '#683a2b', -1],
        ]
      : [
          [0.37, 0.5, '#5b4638', 1],
          [0.31, 0.56, '#77472f', -1],
          [0.44, 0.49, '#9c8a6c', 3],
          [0.3, 0.53, '#6f4433', -1],
        ];
  const cols = ['#6a3c2c', '#7a4b35', '#86704f', '#a8987a', '#5b4638', '#73503a'];
  const out: House[] = [];
  let s = S.near;
  let i = 0;
  while (s < S.far) {
    const p = placed[i];
    const r = hash(i * 7.3 + (side > 0 ? 50 : 0));
    const len = p ? p[0] : 0.3 + r * 0.14;
    const h = p ? p[1] : 0.44 + hash(i * 3.1 + side) * 0.14;
    const col = p ? p[2] : cols[Math.floor(hash(i * 5.7 + side * 2) * cols.length)];
    out.push({ s0: s, s1: Math.min(S.far, s + len), h, col, shop: p ? p[3] : hash(i * 9.1 + side) > 0.6 ? -2 : -1, seed: i * 13 + (side > 0 ? 101 : 0) });
    s += len;
    i++;
  }
  return out;
}

/** one house front as an elevation (px, y down; Y in m up from the pavement), drawn as seen from the road */
function drawHouse(c: CanvasRenderingContext2D, H: House, E: number, Wpx: number, Htop: number, side: Side) {
  const len = H.s1 - H.s0;
  const Y = (m: number) => (Htop - m) * E;
  const X = (m: number) => m * E; // along the house front, from its screen-left end
  const rect = (x0: number, y0: number, x1: number, y1: number, col: string, a = 1) => {
    c.globalAlpha = a;
    c.fillStyle = col;
    c.fillRect(X(x0), Y(y1), X(x1 - x0), Y(y0) - Y(y1));
    c.globalAlpha = 1;
  };
  const line = (x0: number, y0: number, x1: number, y1: number, col: string, wpx: number, a = 1) => {
    c.globalAlpha = a;
    c.strokeStyle = col;
    c.lineWidth = wpx;
    c.beginPath();
    c.moveTo(X(x0), Y(y0));
    c.lineTo(X(x1), Y(y1));
    c.stroke();
    c.globalAlpha = 1;
  };
  const ink = '#1d140f';
  const stone = '#cfc2a4';
  const h = H.h;
  // the brick (or stucco) front, mottled, its courses engraved
  rect(0, 0, len, h, H.col);
  for (let k = 0; k < 90; k++) {
    const rx = hash(H.seed + k * 1.7) * len, ry = hash(H.seed + k * 2.9) * h;
    rect(rx, ry, rx + 0.02 + hash(k + H.seed) * 0.03, ry + 0.008, hash(k * 3.3) > 0.5 ? '#2a1a12' : '#e8d2b0', 0.06);
  }
  const stucco = H.col === '#a8987a' || H.col === '#9c8a6c';
  for (let m = 0.0038; m < h; m += stucco ? 0.016 : 0.0038) line(0, m, len, m, ink, Math.max(0.6, E * 0.0004), stucco ? 0.18 : 0.13);
  // dusk: the front in shade, an engraver's diagonal hatch, darker up under the cornice
  c.save();
  c.beginPath();
  c.rect(0, Y(h), Wpx, Y(0) - Y(h));
  c.clip();
  c.strokeStyle = ink;
  c.globalAlpha = 0.12;
  c.lineWidth = Math.max(0.8, E * 0.0005);
  const gap = Math.max(3, E * 0.0028);
  for (let d = -Y(0); d < Wpx + Y(0); d += gap) {
    c.beginPath();
    c.moveTo(d, Y(0));
    c.lineTo(d + Y(0) * 0.6, 0);
    c.stroke();
  }
  c.restore();
  const g = c.createLinearGradient(0, Y(h), 0, Y(h * 0.55));
  g.addColorStop(0, 'rgba(20,14,22,0.45)');
  g.addColorStop(1, 'rgba(20,14,22,0)');
  c.fillStyle = g;
  c.fillRect(0, Y(h), Wpx, Y(h * 0.55) - Y(h));
  // the windows: bays across, a storey each 0.15 m up from the shop's string course
  const bays = Math.max(2, Math.round(len / 0.11));
  const bayW = len / bays;
  const lit: [number, number, number, number][] = [];
  const win = (cx: number, y0: number, wh: number, ww: number, seed: number) => {
    const x0 = cx - ww / 2, x1 = cx + ww / 2, y1 = y0 + wh;
    // the stone surround, the lintel with its keystone, the sill
    rect(x0 - 0.004, y0 - 0.003, x1 + 0.004, y1 + 0.004, stone, 0.9);
    rect(x0 - 0.007, y1 + 0.004, x1 + 0.007, y1 + 0.011, stone);
    rect(cx - 0.004, y1 + 0.002, cx + 0.004, y1 + 0.013, '#e0d5ba');
    rect(x0 - 0.006, y0 - 0.008, x1 + 0.006, y0 - 0.003, stone);
    line(x0 - 0.006, y0 - 0.008, x1 + 0.006, y0 - 0.008, ink, Math.max(1, E * 0.0008), 0.6);
    const on = hash(seed) > 0.42;
    if (on) {
      const gl = c.createLinearGradient(0, Y(y1), 0, Y(y0));
      gl.addColorStop(0, '#ffe6a6');
      gl.addColorStop(1, '#f2a64e');
      c.fillStyle = gl;
      c.fillRect(X(x0), Y(y1), X(ww), Y(y0) - Y(y1));
      lit.push([x0, y0, x1, y1]);
      // curtains drawn back either side, a few with a lamp-lit figure's shadow on the blind
      const cc = ['#6b1f1a', '#3e4a2a', '#5a3a5a'][Math.floor(hash(seed * 2.1) * 3)];
      rect(x0, y0, x0 + ww * 0.2, y1, cc, 0.85);
      rect(x1 - ww * 0.2, y0, x1, y1, cc, 0.85);
      if (hash(seed * 4.7) > 0.75) {
        c.globalAlpha = 0.55;
        c.fillStyle = '#4a2a14';
        c.beginPath();
        c.ellipse(X(cx), Y(y0 + wh * 0.62), X(ww * 0.12), X(ww * 0.15), 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(X(cx - ww * 0.2), Y(y0 + wh * 0.5), X(ww * 0.4), Y(y0) - Y(y0 + wh * 0.5));
        c.globalAlpha = 1;
      }
    } else {
      const gl = c.createLinearGradient(0, Y(y1), 0, Y(y0));
      gl.addColorStop(0, '#5f6e8c');
      gl.addColorStop(0.5, '#2c3550');
      gl.addColorStop(1, '#1b2134');
      c.fillStyle = gl;
      c.fillRect(X(x0), Y(y1), X(ww), Y(y0) - Y(y1));
      // the dusk sky caught in the glass
      c.globalAlpha = 0.25;
      c.fillStyle = '#e7b48a';
      c.beginPath();
      c.moveTo(X(x0), Y(y1 - wh * 0.15));
      c.lineTo(X(x0 + ww * 0.45), Y(y1));
      c.lineTo(X(x0 + ww * 0.7), Y(y1));
      c.lineTo(X(x0), Y(y1 - wh * 0.55));
      c.fill();
      c.globalAlpha = 1;
    }
    // the sashes: six over six, a meeting rail, the frame
    const bar = '#e9e1cc';
    const bw = Math.max(1, E * 0.0011);
    line(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, bar, bw * 1.6);
    for (const f of [1 / 3, 2 / 3]) line(x0 + ww * f, y0, x0 + ww * f, y1, bar, bw);
    for (const f of [0.25, 0.75]) line(x0, y0 + wh * f, x1, y0 + wh * f, bar, bw);
    c.strokeStyle = bar;
    c.lineWidth = bw * 1.8;
    c.strokeRect(X(x0), Y(y1), X(ww), Y(y0) - Y(y1));
  };
  const storeys: [number, number][] = [
    [0.205, 0.092],
    [0.345, 0.078],
  ];
  if (h > 0.52) storeys.push([0.462, 0.05]);
  for (let si = 0; si < storeys.length; si++) {
    const [y0, wh] = storeys[si];
    if (y0 + wh > h - 0.035) continue;
    for (let b = 0; b < bays; b++) win((b + 0.5) * bayW, y0, wh, Math.min(0.046, bayW * 0.5), H.seed * 31 + si * 7 + b * 3);
  }
  // the string course over the ground floor
  rect(0, 0.165, len, 0.174, stone);
  line(0, 0.165, len, 0.165, ink, Math.max(1, E * 0.0012), 0.7);
  // the ground floor: a shop (fascia, lit window, door) or a house (door with a fanlight, a window, area railings)
  if (H.shop >= 0 || H.shop === -2) {
    const fasc = ['#173a2c', '#4a1414', '#14243f', '#2a2018'][(H.shop >= 0 ? H.shop : H.seed) % 4];
    rect(0.006, 0, 0.018, 0.165, stone);
    rect(len - 0.018, 0, len - 0.006, 0.165, stone);
    rect(0.018, 0.133, len - 0.018, 0.162, fasc);
    rect(0.016, 0.16, len - 0.016, 0.166, '#e3d6b8');
    if (H.shop >= 0) {
      const word = V1.shops[H.shop] ?? '';
      const fw = len - 0.05;
      let size = 0.021 * E;
      c.save();
      c.font = `900 ${size}px "Big Shoulders Display"`;
      const tw = c.measureText(word).width * 1.12;
      if (tw > X(fw)) size *= X(fw) / tw;
      c.restore();
      PAINT.label(c, word, X(len / 2), Y(0.1385), size, { font: 'display', colour: '#e8c66a', track: 0.12 });
    }
    // the shop window, lit, its glazing bars, the stall riser under it; the door at the far end
    const wx0 = 0.022, wx1 = len - 0.06;
    rect(wx0, 0.0, wx1, 0.03, '#2a1c14');
    // the lit interior: bright at the middle of the glass, falling off to the frame (the shop's depth)
    {
      const mx = X((wx0 + wx1) / 2), my = Y(0.075);
      const gl = c.createRadialGradient(mx, my, 0, mx, my, X((wx1 - wx0) * 0.62));
      gl.addColorStop(0, '#ffdc96');
      gl.addColorStop(0.5, '#e8963e');
      gl.addColorStop(1, '#6e3416');
      c.fillStyle = gl;
      c.fillRect(X(wx0), Y(0.128), X(wx1 - wx0), Y(0.03) - Y(0.128));
    }
    lit.push([wx0, 0.03, wx1, 0.128]);
    // the goods in the window, against the light: the horse's trades (V1.shops' order)
    {
      const dark = '#2e1c12';
      const n = Math.max(2, Math.floor((wx1 - wx0) / 0.05));
      c.save();
      c.beginPath();
      c.rect(X(wx0), Y(0.128), X(wx1 - wx0), Y(0.03) - Y(0.128));
      c.clip();
      c.fillStyle = dark;
      c.strokeStyle = dark;
      for (let k = 0; k < n; k++) {
        const gx = wx0 + ((k + 0.5) / n) * (wx1 - wx0);
        const kind = H.shop >= 0 ? H.shop : 4;
        if (kind === 0) {
          // the saddler: a saddle on its rack, a horse collar hung beside it
          if (k % 2 === 0) {
            // a saddle hung on the window's rail: the seat dipping between pommel and cantle, the flap below, a stirrup
            c.fillRect(X(gx - 0.026), Y(0.0815), X(0.052), Y(0.08) - Y(0.0815));
            c.beginPath();
            c.moveTo(X(gx - 0.021), Y(0.084));
            c.quadraticCurveTo(X(gx - 0.006), Y(0.074), X(gx + 0.012), Y(0.078));
            c.lineTo(X(gx + 0.02), Y(0.087));
            c.lineTo(X(gx + 0.021), Y(0.078));
            c.quadraticCurveTo(X(gx + 0.02), Y(0.066), X(gx + 0.012), Y(0.062));
            c.lineTo(X(gx - 0.012), Y(0.062));
            c.quadraticCurveTo(X(gx - 0.02), Y(0.068), X(gx - 0.021), Y(0.078));
            c.closePath();
            c.fill();
            c.lineWidth = X(0.0016);
            c.beginPath();
            c.moveTo(X(gx + 0.004), Y(0.062));
            c.lineTo(X(gx + 0.004), Y(0.05));
            c.stroke();
            c.beginPath();
            c.arc(X(gx + 0.004), Y(0.046), X(0.0045), Math.PI * 1.1, Math.PI * 1.9, true);
            c.stroke();
          } else {
            c.lineWidth = X(0.0045);
            c.beginPath();
            c.ellipse(X(gx), Y(0.09), X(0.011), X(0.016), 0, 0, Math.PI * 2);
            c.stroke();
          }
        } else if (kind === 1) {
          // corn and hay: tied sacks, a bale
          if (k % 3 === 2) {
            c.fillRect(X(gx - 0.016), Y(0.06), X(0.032), Y(0.03) - Y(0.06));
          } else {
            c.beginPath();
            c.ellipse(X(gx), Y(0.052), X(0.011), X(0.022), 0, 0, Math.PI * 2);
            c.fill();
            c.fillRect(X(gx - 0.003), Y(0.08), X(0.006), X(0.006));
          }
        } else if (kind === 2) {
          // the farrier: horseshoes hung in rows on a board, an anvil
          c.lineWidth = X(0.0028);
          for (const hy of [0.11, 0.088]) {
            c.beginPath();
            c.arc(X(gx), Y(hy), X(0.007), Math.PI * 0.05, Math.PI * 0.95, true);
            c.stroke();
          }
          if (k % 2 === 0) {
            c.beginPath();
            c.moveTo(X(gx - 0.016), Y(0.06));
            c.lineTo(X(gx + 0.02), Y(0.06));
            c.lineTo(X(gx + 0.008), Y(0.05));
            c.lineTo(X(gx + 0.006), Y(0.032));
            c.lineTo(X(gx - 0.006), Y(0.032));
            c.lineTo(X(gx - 0.008), Y(0.05));
            c.closePath();
            c.fill();
          }
        } else if (kind === 3) {
          // the livery stables: a lantern-lit stall, a horse's head over the half door
          c.fillRect(X(gx - 0.018), Y(0.06), X(0.036), Y(0.03) - Y(0.06));
          c.beginPath();
          c.moveTo(X(gx - 0.004), Y(0.06));
          c.quadraticCurveTo(X(gx - 0.002), Y(0.09), X(gx + 0.006), Y(0.098));
          c.lineTo(X(gx + 0.016), Y(0.088));
          c.lineTo(X(gx + 0.014), Y(0.082));
          c.quadraticCurveTo(X(gx + 0.008), Y(0.075), X(gx + 0.008), Y(0.06));
          c.closePath();
          c.fill();
        } else {
          // a chandler's: jars and bottles on shelves
          for (const sy of [0.03, 0.08]) {
            c.fillRect(X(gx - 0.02), Y(sy + 0.002), X(0.04), Y(sy) - Y(sy + 0.002));
            for (let b = -1; b <= 1; b++) c.fillRect(X(gx + b * 0.012 - 0.003), Y(sy + 0.018 + hash(k + b) * 0.008), X(0.006), Y(sy) - Y(sy + 0.018 + hash(k + b) * 0.008));
          }
        }
      }
      // the glass catches a pale diagonal of the street's dusk
      c.globalAlpha = 0.16;
      c.fillStyle = '#fff4dc';
      c.beginPath();
      c.moveTo(X(wx0 + (wx1 - wx0) * 0.55), Y(0.128));
      c.lineTo(X(wx0 + (wx1 - wx0) * 0.72), Y(0.128));
      c.lineTo(X(wx0 + (wx1 - wx0) * 0.5), Y(0.03));
      c.lineTo(X(wx0 + (wx1 - wx0) * 0.33), Y(0.03));
      c.closePath();
      c.fill();
      c.restore();
    }
    for (let k = 1; k < 4; k++) line(wx0 + ((wx1 - wx0) * k) / 4, 0.03, wx0 + ((wx1 - wx0) * k) / 4, 0.128, '#2a1c14', Math.max(1, E * 0.0014));
    line(wx0, 0.105, wx1, 0.105, '#2a1c14', Math.max(1, E * 0.001));
    rect(len - 0.052, 0.0, len - 0.024, 0.128, '#2c1d16');
    rect(len - 0.048, 0.07, len - 0.028, 0.122, '#f0b866');
    lit.push([len - 0.048, 0.07, len - 0.028, 0.122]);
  } else {
    // a front door: panelled, a lit fanlight over it, two steps; a window; the area railings
    const dx = side < 0 ? 0.02 : len - 0.055;
    rect(dx - 0.006, 0.0, dx + 0.041, 0.006, stone);
    rect(dx, 0.006, dx + 0.035, 0.112, '#1e2a26');
    rect(dx + 0.004, 0.02, dx + 0.016, 0.06, '#2c3a34');
    rect(dx + 0.019, 0.02, dx + 0.031, 0.06, '#2c3a34');
    c.fillStyle = '#ffd98e';
    c.beginPath();
    c.ellipse(X(dx + 0.0175), Y(0.114), X(0.016), X(0.016), 0, Math.PI, Math.PI * 2);
    c.fill();
    rect(dx - 0.004, 0.112, dx + 0.039, 0.116, stone);
    const wx = side < 0 ? len - 0.07 : 0.02;
    win(wx + 0.023, 0.05, 0.085, 0.046, H.seed * 17 + 5);
    for (let rx = 0.004; rx < len - 0.002; rx += 0.0045) line(rx, 0.0, rx, 0.034, '#121010', Math.max(1, E * 0.0009), 0.85);
    line(0, 0.034, len, 0.034, '#121010', Math.max(1, E * 0.0014), 0.9);
  }
  // the cornice: a stone band on dentils, its shadow under it; the parapet's coping over the gutter
  rect(0, h - 0.032, len, h - 0.02, stone);
  for (let dx = 0.002; dx < len; dx += 0.007) rect(dx, h - 0.036, dx + 0.0035, h - 0.032, stone);
  rect(0, h - 0.041, len, h - 0.036, '#000', 0.35);
  rect(0, h - 0.004, len, h, '#ddd0b2');
  line(0, h, len, h, ink, Math.max(1, E * 0.0012), 0.8);
  line(0, h - 0.032, len, h - 0.032, ink, Math.max(1, E * 0.001), 0.5);
  // a chimney stack on the party wall at the far end of the front, its pots, a wisp of coal smoke from one
  const cx0 = side < 0 ? len - 0.04 : 0.006;
  rect(cx0, h, cx0 + 0.034, h + 0.046, '#5c3426');
  for (let m = h + 0.004; m < h + 0.046; m += 0.004) line(cx0, m, cx0 + 0.034, m, ink, Math.max(0.6, E * 0.0004), 0.2);
  rect(cx0 - 0.003, h + 0.046, cx0 + 0.037, h + 0.051, stone);
  for (let p = 0; p < 3; p++) {
    const px = cx0 + 0.006 + p * 0.011;
    rect(px - 0.003, h + 0.051, px + 0.003, h + 0.064, '#9b5a38');
    rect(px - 0.0035, h + 0.063, px + 0.0035, h + 0.066, '#b06a44');
  }
  if (hash(H.seed * 1.9) > 0.45) {
    c.save();
    c.strokeStyle = '#8d8a92';
    c.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      c.globalAlpha = 0.16 - k * 0.04;
      c.lineWidth = X(0.005 + k * 0.004);
      c.beginPath();
      const px = cx0 + 0.017;
      c.moveTo(X(px), Y(h + 0.066));
      c.bezierCurveTo(X(px + 0.004), Y(h + 0.085), X(px - 0.006), Y(h + 0.1), X(px + 0.01), Y(Htop - 0.002));
      c.stroke();
    }
    c.restore();
  }
  // the downpipe on the party wall, the engraver's outline round the front
  line(side < 0 ? len - 0.002 : 0.002, h - 0.03, side < 0 ? len - 0.002 : 0.002, 0, '#151010', Math.max(1, E * 0.0018), 0.9);
  c.strokeStyle = ink;
  c.lineWidth = Math.max(1, E * 0.0012);
  c.globalAlpha = 0.7;
  c.strokeRect(X(0), Y(h), X(len), Y(0) - Y(h));
  c.globalAlpha = 1;
  return lit;
}

/** the street's ground in plan: the setts, the gutters, the kerbstones, the pavement's flags (street metres) */
function drawGround(
  quad: (pts: [number, number][], col: string, a?: number) => void,
  sFrom: number,
  sTo: number,
  detail: (s: number) => boolean,
) {
  const S = STREET;
  const [L, Wd] = S.sett;
  // the road: rows of granite setts, each row offset half a sett, every sett its own grey
  for (let n = Math.floor(sFrom / L); n * L < sTo; n++) {
    const s0 = n * L, s1 = s0 + L;
    if (!detail(s0)) break;
    const off = ((n & 1) * 0.5 + hash(n * 0.37) * 0.2) * Wd;
    for (let x = -S.road - off; x < S.road; x += Wd) {
      const x0 = Math.max(-S.road, x), x1 = Math.min(S.road, x + Wd);
      if (x1 - x0 < 0.001) continue;
      const r = hash(n * 7.13 + Math.round(x * 1000) * 0.31);
      const tone = r < 0.33 ? '#4f4d55' : r < 0.66 ? '#5e5a5c' : '#6a6260';
      const j = 0.0009;
      quad(
        [
          [x0 + j, s0 + j],
          [x1 - j, s0 + j],
          [x1 - j, s1 - j],
          [x0 + j, s1 - j],
        ],
        tone,
      );
      // the sett's rounded top catches the lamps and the last of the sky on its far edge
      quad(
        [
          [x0 + j * 2, s1 - j * 2.2],
          [x1 - j * 2, s1 - j * 2.2],
          [x1 - j * 2, s1 - j],
          [x0 + j * 2, s1 - j],
        ],
        '#b9aa98',
        0.6,
      );
    }
  }
  // the gutters by the kerbs
  for (const sd of [-1, 1]) {
    quad(
      [
        [sd * (S.road - 0.009), sFrom],
        [sd * S.road, sFrom],
        [sd * S.road, sTo],
        [sd * (S.road - 0.009), sTo],
      ],
      '#1a1716',
      0.5,
    );
    // the kerbstones (long granite, joints across), then the pavement's flags to the house fronts
    const xk0 = sd * S.road, xk1 = sd * (S.road + S.kerb);
    quad(
      [
        [xk0, sFrom],
        [xk1, sFrom],
        [xk1, sTo],
        [xk0, sTo],
      ],
      '#b4aa9a',
    );
    const [FL, FW] = S.flag;
    for (let m = Math.floor(sFrom / FL); m * FL < sTo; m++) {
      const s0 = m * FL, s1 = s0 + FL;
      for (let col = 0; ; col++) {
        const xa = S.road + S.kerb + col * FW;
        if (xa >= S.facade) break;
        const xb = Math.min(S.facade, xa + FW);
        const r = hash(m * 3.7 + col * 1.3 + sd * 11);
        quad(
          [
            [sd * xa, s0 + 0.0007],
            [sd * xb, s0 + 0.0007],
            [sd * xb, s1 - 0.0007],
            [sd * xa, s1 - 0.0007],
          ],
          r < 0.5 ? '#8f8678' : '#9d9384',
        );
      }
      if (m % 2 === 0) {
        const s = m * FL;
        if (s > sFrom && s < sTo) {
          // the kerb's joints
          quad(
            [
              [xk0, s],
              [xk1, s],
              [xk1, s + 0.0008],
              [xk0, s + 0.0008],
            ],
            '#3a3430',
          );
        }
      }
    }
  }
}

/** paint the street backcloth into the theatre's slot (v1 B, C) */
export function paintStreet(th: Theatre, slot = 0) {
  th.paint(slot, (c, w, h) => {
    const S = STREET;
    const px = w / S.slotW, py = h / S.slotH;
    const eyeY = h - S.eye * py;
    const kOf = (s: number) => S.dist / (S.dist + s);
    const P = (x: number, y: number, s: number): [number, number] => {
      const k = kOf(s);
      return [w / 2 + x * k * px, eyeY + (S.eye - y) * k * py];
    };
    PAINT.ground(c, w, h, 31);
    // ---- the dusk sky: indigo overhead to a low amber glow down the street, banks of cloud lit from under, the moon
    PAINT.sky(c, w, h, eyeY, S.skyTop, S.skyLow);
    const glow = c.createRadialGradient(w / 2, eyeY, 0, w / 2, eyeY, w * 0.42);
    glow.addColorStop(0, 'rgba(255,214,150,0.9)');
    glow.addColorStop(0.35, 'rgba(236,150,92,0.45)');
    glow.addColorStop(1, 'rgba(236,150,92,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, eyeY + 40);
    // long banks of stratus, soft-edged, their undersides lit by the sunset down the street
    c.save();
    c.filter = 'blur(7px)';
    for (let k = 0; k < 9; k++) {
      const cy = eyeY * (0.22 + hash(k * 4.1) * 0.62), cx = w * (0.1 + hash(k * 2.3) * 0.8), rw = w * (0.1 + hash(k * 1.7) * 0.14);
      const rh = 5 + hash(k * 3.9) * 9;
      for (let lobe = 0; lobe < 4; lobe++) {
        const lx = cx + (lobe - 1.5) * rw * 0.45, ly = cy + (hash(k * 9 + lobe) - 0.5) * rh;
        c.globalAlpha = 0.32;
        c.fillStyle = '#463d58';
        c.beginPath();
        c.ellipse(lx, ly, rw * 0.42, rh, 0, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 0.3 * (0.4 + 0.6 * (cy / eyeY));
        c.fillStyle = '#f2a676';
        c.beginPath();
        c.ellipse(lx, ly + rh * 0.55, rw * 0.36, rh * 0.38, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
    c.save();
    c.fillStyle = '#f7ecd0';
    c.shadowColor = 'rgba(255,240,200,0.8)';
    c.shadowBlur = 30;
    const mx = w * 0.66, my = eyeY * 0.38;
    c.beginPath();
    c.arc(mx, my, 30, 0, Math.PI * 2);
    c.arc(mx + 13, my - 6, 27, 0, Math.PI * 2, true);
    c.fill('evenodd');
    c.restore();
    for (let k = 0; k < 26; k++) {
      c.globalAlpha = 0.35 + hash(k * 6.1) * 0.5;
      c.fillStyle = '#fff6dc';
      c.beginPath();
      c.arc(w * hash(k * 2.17), eyeY * 0.45 * hash(k * 5.3), 1.2 + hash(k) * 1.6, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    // ---- the far end: roofs across it and the church's tower and spire against the glow, its clock lit
    {
      const k = kOf(S.far);
      const base = P(0, 0, S.far)[1];
      const sc = k * px;
      c.save();
      c.translate(w / 2, base);
      c.scale(sc, (k * py) / 1);
      // (local units: metres, y up = negative)
      c.fillStyle = '#4c3f4c';
      c.beginPath();
      c.moveTo(-0.6, 0);
      for (let x = -0.6; x < 0.6; x += 0.12) {
        const rh = 0.3 + hash(x * 9 + 3) * 0.12;
        c.lineTo(x, -rh);
        c.lineTo(x + 0.06, -rh - 0.05);
        c.lineTo(x + 0.12, -rh);
      }
      c.lineTo(0.6, 0);
      c.closePath();
      c.fill();
      // the tower, belfry and spire
      const tx = 0.04;
      c.fillStyle = '#3e3442';
      c.fillRect(tx - 0.05, -0.62, 0.1, 0.62);
      c.beginPath();
      c.moveTo(tx - 0.056, -0.62);
      c.lineTo(tx, -1.12);
      c.lineTo(tx + 0.056, -0.62);
      c.closePath();
      c.fill();
      c.fillStyle = '#ffd98a';
      c.beginPath();
      c.arc(tx, -0.5, 0.022, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#e8b45c';
      for (const wx of [-0.028, 0.012]) c.fillRect(tx + wx, -0.6, 0.016, 0.05);
      // lit windows in the far houses
      for (let k2 = 0; k2 < 14; k2++) {
        if (hash(k2 * 3.3) < 0.45) continue;
        c.fillStyle = '#f4c06a';
        c.fillRect(-0.55 + k2 * 0.08, -0.12 - hash(k2) * 0.12, 0.018, 0.03);
      }
      c.restore();
    }
    // ---- the ground: the setts in projection, detailed while a row is a couple of pixels, a wash beyond
    const quadP = (pts: [number, number][], col: string, a = 1) => {
      c.globalAlpha = a;
      c.fillStyle = col;
      c.beginPath();
      pts.forEach(([x, s], i) => {
        const [qx, qy] = P(x, 0, s);
        if (i === 0) c.moveTo(qx, qy);
        else c.lineTo(qx, qy);
      });
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
    };
    {
      // the far road and pavements as washes, the setts' rows engraved across them
      const road = new Path2D();
      const a = P(-S.road, 0, 0), b = P(S.road, 0, 0), f0 = P(-S.road, 0, S.far), f1 = P(S.road, 0, S.far);
      road.moveTo(a[0], a[1]);
      road.lineTo(b[0], b[1]);
      road.lineTo(f1[0], f1[1]);
      road.lineTo(f0[0], f0[1]);
      road.closePath();
      PAINT.wash(c, road, '#57514f', 0.95);
      for (const sd of [-1, 1]) {
        const pv = new Path2D();
        const q = [P(sd * S.road, 0, 0), P(sd * S.facade, 0, 0), P(sd * S.facade, 0, S.far), P(sd * S.road, 0, S.far)];
        pv.moveTo(q[0][0], q[0][1]);
        q.slice(1).forEach((p) => pv.lineTo(p[0], p[1]));
        pv.closePath();
        PAINT.wash(c, pv, '#8a8174', 0.95);
      }
      c.save();
      c.clip(road);
      c.strokeStyle = '#1d1816';
      for (let s = 0.8; s < S.far; s *= 1.035) {
        const y = P(0, 0, s)[1];
        c.globalAlpha = 0.35;
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }
      c.restore();
    }
    drawGround(quadP, 0, S.far, (s) => s < 0.9);
    {
      // the backcloth takes the stage's warm bounce that the floor cloth doesn't: cooler and darker at its foot, so the
      // road meets the cloth's without a step (STREET.groundMatch), easing off up the street
      const g0 = P(0, 0, 0)[1], g1 = P(0, 0, 1.2)[1];
      const gm = c.createLinearGradient(0, g0, 0, g1);
      gm.addColorStop(0, S.groundMatch);
      gm.addColorStop(1, '#ffffff');
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = gm;
      c.fillRect(0, eyeY, w, h - eyeY);
      c.restore();
    }
    // the lamps' pools of light on the pavements and the setts
    const lamps: [number, number][] = [];
    for (const s of S.lamps) {
      lamps.push([-S.lampX, s]);
      lamps.push([S.lampX, s + 0.45]);
    }
    for (const [lx, ls] of lamps) {
      const [cx, cy] = P(lx, 0, ls);
      const k = kOf(ls);
      const rx = (LAMP_GLOW_ON ? LAMP_GLOW.pool[1] : 0.07) * k * px, ry = Math.max(4, P(lx, 0, ls - 0.06)[1] - cy);
      const pool = c.createRadialGradient(cx, cy, 0, cx, cy, rx);
      pool.addColorStop(0, `rgba(255,214,140,${LAMP_GLOW_ON ? LAMP_GLOW.pool[0] : 0.55})`);
      if (LAMP_GLOW_ON) pool.addColorStop(0.45, `rgba(255,200,120,${LAMP_GLOW.pool[0] * 0.35})`);
      pool.addColorStop(1, 'rgba(255,214,140,0)');
      c.save();
      c.translate(cx, cy);
      c.scale(1, ry / rx);
      c.translate(-cx, -cy);
      c.fillStyle = pool;
      c.beginPath();
      c.arc(cx, cy, rx, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // dusk haze gathering down the far end of the street, over the church and the far road
    {
      const hz = c.createRadialGradient(w / 2, eyeY, 0, w / 2, eyeY, w * 0.2);
      hz.addColorStop(0, 'rgba(206,150,118,0.5)');
      hz.addColorStop(1, 'rgba(206,150,118,0)');
      c.fillStyle = hz;
      c.fillRect(0, 0, w, h);
    }
    // ---- the house fronts, far to near on each side, projected column by column off their elevations
    for (const side of [-1, 1] as Side[]) {
      const F = side * S.facade;
      const houses = terrace(side).reverse();
      for (const H of houses) {
        const kNear = kOf(Math.max(H.s0, S.near));
        const E = Math.max(260, Math.min(2600, 2400 * kNear));
        const Htop = H.h + 0.11;
        const len = H.s1 - H.s0;
        const Wpx = Math.ceil(len * E), Hpx = Math.ceil(Htop * E);
        const [cv, hc] = canvas(Wpx, Hpx);
        drawHouse(hc, H, E, Wpx, Htop, side);
        // aerial perspective: the far houses sink into the dusk haze (their lit windows less)
        const kMid = kOf((H.s0 + H.s1) / 2);
        const fade = Math.min(0.7, Math.pow(Math.max(0, 1 - kMid), 1.6) * 0.85);
        hc.globalCompositeOperation = 'source-atop';
        hc.globalAlpha = fade;
        hc.fillStyle = S.haze;
        hc.fillRect(0, 0, Wpx, Hpx);
        hc.globalCompositeOperation = 'source-over';
        hc.globalAlpha = 1;
        // the columns: screen x from the house's near end to its far end
        const xNear = w / 2 + F * kOf(H.s0) * px, xFar = w / 2 + F * kOf(H.s1) * px;
        const xa = Math.max(0, Math.min(xNear, xFar)), xb = Math.min(w, Math.max(xNear, xFar));
        for (let x = Math.floor(xa); x < xb; x++) {
          const kx = Math.abs((x + 0.5 - w / 2) / (S.facade * px));
          const s = S.dist / kx - S.dist;
          const u = (s - H.s0) / len;
          const ex = side < 0 ? u * Wpx : (1 - u) * Wpx;
          const kx2 = Math.abs((x + 1.5 - w / 2) / (S.facade * px));
          const u2 = (S.dist / kx2 - S.dist - H.s0) / len;
          const ex2 = side < 0 ? u2 * Wpx : (1 - u2) * Wpx;
          const e0 = Math.max(0, Math.min(ex, ex2)), e1 = Math.min(Wpx, Math.max(ex, ex2, e0 + 0.5));
          const top = eyeY + (S.eye - Htop) * kx * py;
          c.drawImage(cv, e0, 0, Math.max(0.5, e1 - e0), Hpx, x, top, 1.6, Htop * kx * py);
        }
        cv.width = cv.height = 0;
      }
    }
    // the lamps' wash on the house fronts beside them (lamppools)
    if (LAMP_GLOW_ON) {
      c.save();
      c.globalCompositeOperation = 'screen';
      for (const [lx, ls] of lamps) {
        if (ls > S.far) continue;
        const k = kOf(ls);
        const [wx, wy] = P(lx * 1.25, S.lampH * LAMP_GLOW.wall[2], ls);
        const r = LAMP_GLOW.wall[1] * k * px;
        const g = c.createRadialGradient(wx, wy, 0, wx, wy, r);
        g.addColorStop(0, `rgba(255,190,110,${LAMP_GLOW.wall[0]})`);
        g.addColorStop(1, 'rgba(255,190,110,0)');
        c.fillStyle = g;
        c.fillRect(wx - r, wy - r, 2 * r, 2 * r);
      }
      c.restore();
    }
    // ---- the gas lamps: iron posts on the pavement edge, a glazed lantern on each, a halo in the dusk
    for (const [lx, ls] of [...lamps].sort((a, b) => b[1] - a[1])) {
      if (ls > S.far) continue;
      const k = kOf(ls);
      const [bx, by] = P(lx, 0, ls);
      const [tx, ty] = P(lx, S.lampH, ls);
      const pw = Math.max(1.2, 0.0032 * k * px);
      c.strokeStyle = '#141011';
      c.lineWidth = pw;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(tx, ty);
      c.stroke();
      c.fillStyle = '#141011';
      c.fillRect(bx - pw * 1.6, by - 0.012 * k * py, pw * 3.2, 0.012 * k * py);
      // the ladder bar
      const [, yb] = P(lx, S.lampH - 0.02, ls);
      c.fillRect(tx - pw * 2.4, yb, pw * 4.8, Math.max(1, pw * 0.5));
      // the lantern: a tapering glazed box, its cap and finial
      const lw = 0.011 * k * px, lh = 0.02 * k * py;
      const halo = c.createRadialGradient(tx, ty - lh * 0.5, 0, tx, ty - lh * 0.5, 0.06 * k * px);
      halo.addColorStop(0, 'rgba(255,226,160,0.85)');
      halo.addColorStop(0.3, 'rgba(255,200,120,0.35)');
      halo.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(tx, ty - lh * 0.5, 0.06 * k * px, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fff4d0';
      c.beginPath();
      c.moveTo(tx - lw * 0.38, ty);
      c.lineTo(tx + lw * 0.38, ty);
      c.lineTo(tx + lw * 0.5, ty - lh);
      c.lineTo(tx - lw * 0.5, ty - lh);
      c.closePath();
      c.fill();
      c.strokeStyle = '#141011';
      c.lineWidth = Math.max(0.8, pw * 0.4);
      c.stroke();
      c.beginPath();
      c.moveTo(tx, ty);
      c.lineTo(tx, ty - lh);
      c.stroke();
      c.fillStyle = '#141011';
      c.beginPath();
      c.moveTo(tx - lw * 0.62, ty - lh);
      c.lineTo(tx + lw * 0.62, ty - lh);
      c.lineTo(tx, ty - lh * 1.45);
      c.closePath();
      c.fill();
    }
    PAINT.vignette(c, w, h, 0.35);
  });
}

/**
 * The floor cloth: the street's road and pavements carried down the stage from the backcloth to the curtain line
 * (in the same setts, rows and flags as the backcloth's, so the two meet without a seam). Add it to theatre.root.
 */
export function streetCloth(cin: Cinema, trap?: { x: number; z: number }) {
  const S = STREET;
  const C = S.cloth;
  const dz = C.z1 - C.z0;
  const W = Math.round(C.w * C.px), Hh = Math.round(dz * C.px);
  const [cv, c] = canvas(W, Hh);
  // plan: canvas x = (x + w/2)·px; canvas y = −s·px (the top row is the backcloth's foot, s = 0)
  c.fillStyle = '#2a2420';
  c.fillRect(0, 0, W, Hh);
  const quad = (pts: [number, number][], col: string, a = 1) => {
    c.globalAlpha = a;
    c.fillStyle = col;
    c.beginPath();
    pts.forEach(([x, s], i) => {
      const qx = (x + C.w / 2) * C.px, qy = -s * C.px;
      if (i === 0) c.moveTo(qx, qy);
      else c.lineTo(qx, qy);
    });
    c.closePath();
    c.fill();
    c.globalAlpha = 1;
  };
  drawGround(quad, -dz - 0.002, 0.0001, () => true);
  // the house fronts' foot beyond the pavements (under the wings)
  c.fillStyle = '#1e1714';
  c.fillRect(0, 0, (C.w / 2 - S.facade) * C.px, Hh);
  c.fillRect(W - (C.w / 2 - S.facade) * C.px, 0, (C.w / 2 - S.facade) * C.px, Hh);
  // the trap the signpost springs up through: a square cut in the cloth over the boards' trap, dark below
  if (trap) {
    const tx = (trap.x + C.w / 2) * C.px, ty = (trap.z - C.z0) * C.px;
    const r = 0.008 * C.px;
    c.fillStyle = '#9a8c78';
    c.fillRect(tx - r - 3, ty - r - 3, 2 * r + 6, 2 * r + 6);
    c.fillStyle = '#0c0907';
    c.fillRect(tx - r, ty - r, 2 * r, 2 * r);
  }
  const tex = texture(cv, true);
  const mat = officeMat(cin, { map: tex, roughness: 0.8, env: 0.08 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(C.w, dz), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}

void seg;
