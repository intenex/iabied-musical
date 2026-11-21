import * as THREE from 'three';
import { World, type WorldSpec } from './v1-worlds.ts';

/**
 * ALIEN WORLDS AND WHAT THEY BUILD (builder B, v2 "Never counted stones at
 * all, just built their lives up there"). Beautiful, strange, indifferent, and
 * nothing nest-like (Ch. 5: "I'd be surprised if most aliens are birds with
 * nests at all"; "a hundred different built-in emotions… ten thousand different
 * things"). Each is a real-looking World with a megastructure round it:
 *
 *   'ring'     a band of hexagonal habitat modules girdling a gas giant, windows lit
 *   'spiral'   a spiral necklace of glowing habitats wound round a teal ocean world
 *   'lattice'  a moon wrapped in a geodesic lattice of struts, its nodes lit
 *
 *   const a = new AlienWorld('ring', env, { radius, seed });
 *   group.add(a.group);
 *   a.update(t, { sun: dirToSun (world), built: 0..1, lights: 0..1 })
 *
 * `built` assembles the structure (modules appear round the ring, the spiral
 * winds out, struts join); `lights` turns their windows on. Colours are cool:
 * moon silver, teal, violet. No red, no menace.
 */

export type AlienKind = 'ring' | 'spiral' | 'lattice';

/** the ring world's gas giant as a photographed one (sweep 10 r3 critic AAA #1: a pastel ball lit from the front with a
 *  wide fuzzy halo): its sun turned `sunTurn` rad so a terminator crosses it, limb darkening `limb`, the halo thinned
 *  to `thin` radii at `halo`, a thin lit limb `rim`, belts with contrast `belts` and festooned edges `festoon`
 *  (World's `giant`, v1-worlds.ts). The other two alien worlds take the same turned sun (AlienWorld.update). Look-dev `?cngiant=sunTurn=0.9;thin=0.02` (numbers), `?cngiant=0` = before */
const GIANT_LOOK: Record<string, number> = { sunTurn: -0.65, limb: 0.8, thin: 0.018, halo: 0.9, rim: 0.9, belts: 0.5, festoon: 0.7 };
const GIANT_ON = (() => {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cngiant') : null;
  if (q === '0') return false;
  if (q) for (const kv of q.split(';')) { const [k, v] = kv.split('='); if (k in GIANT_LOOK) GIANT_LOOK[k] = Number(v); }
  return true;
})();
const SPECS: Record<AlienKind, WorldSpec> = {
  ring: { kind: 'gas', radius: 1, seed: 11, a: '#e0d4ea', b: '#5a5c8c', atmo: '#b4b8ff', tilt: 0.38, spin: 0.03, ...(GIANT_ON ? { giant: GIANT_LOOK as WorldSpec['giant'] } : {}) },
  spiral: { kind: 'teal', radius: 1, seed: 13, a: '#0b5e66', b: '#6f8a7a', atmo: '#7ff0e6', city: 0.6, clouds: 0.55, tilt: -0.25, spin: 0.025 },
  lattice: { kind: 'ice', radius: 1, seed: 17, a: '#dfe6f5', b: '#8e9ac4', atmo: '#c8d0ff', city: 0.3, spin: 0.015 },
};

const LIGHT_COL: Record<AlienKind, THREE.Color> = {
  ring: new THREE.Color('#bfe8ff'),
  spiral: new THREE.Color('#e4dcff'),
  lattice: new THREE.Color('#9ff5ea'),
};

function h(i: number, k: number) {
  const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export class AlienWorld {
  readonly group = new THREE.Group();
  readonly world: World;
  /** the structure (in the world's tilted frame) */
  readonly frame = new THREE.Group();
  private parts: THREE.InstancedMesh;
  private lamps: THREE.InstancedMesh;
  private lampMat: THREE.MeshBasicMaterial;
  private partMat: THREE.MeshStandardMaterial;
  private order: Float32Array;
  private mats: THREE.Matrix4[] = [];
  private lampMats: THREE.Matrix4[] = [];
  private lampOn: Float32Array;
  readonly radius: number;
  constructor(readonly kind: AlienKind, env: THREE.Texture, o: { radius?: number; seed?: number } = {}) {
    const R = (this.radius = o.radius ?? 1);
    const spec = { ...SPECS[kind], radius: R, seed: o.seed ?? SPECS[kind].seed };
    this.world = new World(spec);
    this.group.add(this.world.group);
    this.frame.rotation.z = spec.tilt ?? 0;
    if (kind === 'spiral') this.frame.rotation.x = 0.9;
    this.group.add(this.frame);
    this.partMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#b9bfcc'), metalness: 0.85, roughness: 0.32 });
    this.partMat.envMap = env;
    this.partMat.envMapIntensity = 0.5;
    this.lampMat = new THREE.MeshBasicMaterial({ color: LIGHT_COL[kind].clone().multiplyScalar(kind === 'spiral' ? 7.0 : 4.0), toneMapped: false });
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    let partGeo: THREE.BufferGeometry;
    let lampGeo: THREE.BufferGeometry;
    const order: number[] = [];
    if (kind === 'ring') {
      // three rows of hexagonal modules on a band at 1.9 R, in the ring plane (xz)
      partGeo = new THREE.CylinderGeometry(1, 1, 0.35, 6);
      lampGeo = new THREE.BoxGeometry(0.5, 0.42, 0.5);
      const n = 240;
      const up = new THREE.Vector3(0, 1, 0);
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + (row % 2) * (Math.PI / n);
          const rr = R * 1.9;
          const radial = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
          p.set(radial.x * rr, (row - 1.5) * R * 0.05, radial.z * rr);
          // a module's flat hexagonal face looks outward
          q.setFromUnitVectors(up, radial);
          const sz = R * 0.03 * (0.9 + 0.2 * h(i, row));
          s.set(sz, sz * (0.7 + 0.8 * h(i, row + 7)), sz);
          m4.compose(p.clone(), q.clone(), s.clone());
          this.mats.push(m4.clone());
          order.push(a / (Math.PI * 2));
          if (h(i, row + 3) > 0.42) {
            const lp = p.clone().addScaledVector(radial, sz * 0.32);
            this.lampMats.push(new THREE.Matrix4().compose(lp, q.clone(), new THREE.Vector3(sz * 0.42, sz * 0.12, sz * 0.42)));
          }
        }
      }
      // spokes: a few struts from the band to the poles
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.3;
        const from = new THREE.Vector3(Math.cos(a) * R * 1.88, 0, Math.sin(a) * R * 1.88);
        const to = new THREE.Vector3(Math.cos(a) * R * 1.05, 0, Math.sin(a) * R * 1.05);
        const mid = from.clone().add(to).multiplyScalar(0.5);
        const len = from.distanceTo(to);
        const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
        this.mats.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(R * 0.006, len / 0.35, R * 0.006)));
        order.push(k / 6);
      }
    } else if (kind === 'spiral') {
      // a two-armed spiral of bead habitats in a disc round the world, winding outward
      partGeo = new THREE.IcosahedronGeometry(1, 1);
      lampGeo = new THREE.IcosahedronGeometry(1, 1);
      const n = 900;
      for (let i = 0; i < n; i++) {
        const arm = i % 2;
        const u = Math.floor(i / 2) / (n / 2);
        const a = u * Math.PI * 1.7 + arm * Math.PI;
        const rr = R * (1.2 + Math.pow(u, 1.3) * 2.2);
        const jit = R * 0.05 * (h(i, 1) - 0.5);
        p.set(Math.cos(a) * rr + jit, R * 0.04 * (h(i, 2) - 0.5), Math.sin(a) * rr + jit);
        const sz = R * (0.04 + 0.045 * h(i, 3)) * (1 - 0.3 * u);
        m4.compose(p.clone(), new THREE.Quaternion(), new THREE.Vector3(sz, sz, sz));
        this.mats.push(m4.clone());
        order.push(u);
        if (h(i, 4) > 0.08) this.lampMats.push(new THREE.Matrix4().compose(p.clone(), new THREE.Quaternion(), new THREE.Vector3(sz * 0.92, sz * 0.92, sz * 0.92)));
      }
    } else {
      // a geodesic lattice: the edges of an icosphere at 1.35 R as thin struts, lamps at the nodes
      partGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1);
      lampGeo = new THREE.IcosahedronGeometry(1, 1);
      const ico = new THREE.IcosahedronGeometry(R * 1.35, 2);
      const pos = ico.getAttribute('position') as THREE.BufferAttribute;
      const key = (v: THREE.Vector3) => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      const nodes = new Map<string, THREE.Vector3>();
      const edges = new Set<string>();
      for (let f = 0; f < pos.count; f += 3) {
        const vs = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, f + k));
        vs.forEach((v) => nodes.set(key(v), v));
        for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
          const ka = key(vs[i]);
          const kb = key(vs[j]);
          const e = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
          if (edges.has(e)) continue;
          edges.add(e);
          const a = vs[i];
          const b = vs[j];
          const mid = a.clone().add(b).multiplyScalar(0.5);
          const len = a.distanceTo(b);
          const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
          this.mats.push(new THREE.Matrix4().compose(mid, qq, new THREE.Vector3(R * 0.011, len, R * 0.011)));
          // build order: from the south pole up
          order.push((mid.y / (R * 1.35) + 1) / 2);
        }
      }
      let k = 0;
      for (const v of nodes.values()) {
        const sz = R * 0.03 * (0.8 + 0.4 * h(k++, 9));
        this.lampMats.push(new THREE.Matrix4().compose(v.clone(), new THREE.Quaternion(), new THREE.Vector3(sz, sz, sz)));
      }
    }
    this.parts = new THREE.InstancedMesh(partGeo, this.partMat, this.mats.length);
    this.parts.frustumCulled = false;
    this.lamps = new THREE.InstancedMesh(lampGeo, this.lampMat, Math.max(1, this.lampMats.length));
    this.lamps.frustumCulled = false;
    this.order = new Float32Array(order);
    this.lampOn = new Float32Array(this.lampMats.length).map((_, i) => h(i, 21));
    this.frame.add(this.parts, this.lamps);
  }

  update(t: number, o: { sun: THREE.Vector3; built?: number; lights?: number; amt?: number }) {
    // one sun for the three worlds: the giant's turn (GIANT_LOOK.sunTurn) turns it for all of them, so their terminators agree
    const sun = GIANT_ON && this.kind !== 'ring' ? o.sun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), GIANT_LOOK.sunTurn) : o.sun;
    this.world.update(t, { sun, amt: o.amt });
    const built = o.built ?? 1;
    const lights = o.lights ?? 1;
    // the structure turns slowly with its world
    this.frame.rotation.y = 0.02 * t + (this.kind === 'spiral' ? -0.05 * t : 0);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const m = new THREE.Matrix4();
    const sc = new THREE.Matrix4();
    for (let i = 0; i < this.mats.length; i++) {
      const k = THREE.MathUtils.clamp((built - this.order[i] * 0.85) / 0.15, 0, 1);
      if (k <= 0) {
        this.parts.setMatrixAt(i, zero);
        continue;
      }
      // a module eases into place: grows from nothing
      const e = 1 - Math.pow(1 - k, 3);
      m.copy(this.mats[i]);
      sc.makeScale(e, e, e);
      const pp = new THREE.Vector3().setFromMatrixPosition(m);
      m.setPosition(0, 0, 0);
      m.premultiply(sc).setPosition(pp);
      this.parts.setMatrixAt(i, m);
    }
    this.parts.instanceMatrix.needsUpdate = true;
    const nl = this.lampMats.length;
    for (let i = 0; i < nl; i++) {
      const on = lights * built > this.lampOn[i] * 0.9 + 0.05;
      const tw = 0.75 + 0.25 * Math.sin(t * (1.5 + 2 * this.lampOn[i]) + i);
      if (!on) {
        this.lamps.setMatrixAt(i, zero);
        continue;
      }
      const lm = this.lampMats[i].clone();
      const pp = new THREE.Vector3().setFromMatrixPosition(lm);
      lm.setPosition(0, 0, 0);
      lm.premultiply(new THREE.Matrix4().makeScale(tw, tw, tw)).setPosition(pp);
      this.lamps.setMatrixAt(i, lm);
    }
    this.lamps.instanceMatrix.needsUpdate = true;
    this.lampMat.opacity = o.amt ?? 1;
  }
}
