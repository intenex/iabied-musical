import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * THE PEOPLE IN THE WINDOWS (builder E; the outro's coda only). Ordinary people at home at night, seen from the
 * street through lamplit windows: the people the top rung would kill, who never climbed (docs/storyboard-17.md ›
 * OUTRO). Hopper's "Night Windows" is the model: simple, solid figures, warm lamplight, no faces needed (nobody
 * looks up). Built from smooth lathe and capsule forms in metres, posed by joint angles (no skinning), lit by the
 * rooms' own lamps (e-rooms.ts).
 *
 *   const f = new Folk(spec, mats)             spec: kind (adult | old | child | teen), height, build, skin, hair,
 *                                              hairStyle, top, sleeves, bottom, skirt, shoes, apron
 *   f.group                                    origin = between the feet on the floor; faces +Z; +X = its LEFT
 *   f.pose(p: FolkPose)                        joint angles in radians (all optional, default 0 = standing, arms down)
 *   f.anchor('handL' | 'handR' | 'head' | 'lap', out)   world point after pose (call group.updateMatrixWorld first)
 *   new Cat(mats).group / .update(t, o)        a cat sitting (on a sill, a lap); tail and head move with t
 *   new Baby(mats).group / .update(t)          a swaddled baby asleep, breathing
 *   folkMats(envMap)                           the shared material cache (matte cloth and skin, env fill kept low)
 *
 * Pose conventions (FolkPose): spine `bend` + leans forward, `side` + toward its left, `twist` + turns the
 * shoulders to its left; head `nod` + looks down, `turn` + to its left, `tilt` + toward its left shoulder;
 * arms [fwd, out, twist]: fwd + raises the arm forward, out + lifts it away from the body; `elbow` + flexes;
 * legs [fwd, out]: fwd + lifts the thigh forward; `knee` + bends the shin back. `sit` drops the pelvis to a seat
 * of that height (m) with the thighs forward and the shins down unless the legs are given.
 */

export interface FolkSpec {
  kind: 'adult' | 'old' | 'child' | 'teen';
  /** crown height standing (m) */
  height?: number;
  /** girth multiplier (0.85 slight … 1.25 stout) */
  build?: number;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'pony' | 'curly' | 'none';
  top: string;
  sleeves?: 'long' | 'short' | 'rolled';
  bottom: string;
  skirt?: boolean;
  shoes: string;
  /** an apron over the front (the cook) */
  apron?: string;
  /** a V at the neck in a darker shade (scrubs) */
  vneck?: boolean;
  /** a lanyard (the nurse's badge) */
  lanyard?: string;
  /** 0..1 how far the colours go to silhouette (default SILHOUETTE.amount) */
  silhouette?: number;
}

/**
 * The people read as SILHOUETTES (Hopper's night windows): every figure's colours are pulled most of the way to a warm
 * near-black, so a person is a dark shape against their lit room, with only a hint of their clothes' colour where the
 * lamp grazes them. `amount` 0 = full colour, 1 = black; a spec may override it.
 */
export const SILHOUETTE = { amount: 0.84, tone: '#0b0806' };
const silHex = (hex: string, k: number) => '#' + new THREE.Color(hex).lerp(new THREE.Color(SILHOUETTE.tone), k).getHexString();

export type Arm = [number, number, number];
export interface FolkPose {
  bend?: number;
  side?: number;
  twist?: number;
  nod?: number;
  turn?: number;
  tilt?: number;
  armL?: Arm;
  armR?: Arm;
  elbowL?: number;
  elbowR?: number;
  /** wrist bend (+ palm toward the forearm's front) */
  wristL?: number;
  wristR?: number;
  legL?: [number, number];
  legR?: [number, number];
  kneeL?: number;
  kneeR?: number;
  /** seat height (m): sits the figure down */
  sit?: number;
  /** how far the hips slide forward on the seat (m) */
  slouch?: number;
}

export type Mats = (hex: string, o?: { rough?: number; emissive?: string; ei?: number; sheen?: boolean }) => THREE.MeshStandardMaterial;

/** one cached matte material per colour; the env fill is kept low so the lamps model the forms */
export function folkMats(envMap: THREE.Texture | null): Mats {
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  return (hex, o = {}) => {
    const key = `${hex}|${o.rough ?? 0.82}|${o.emissive ?? ''}|${o.ei ?? 0}`;
    let m = cache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness: o.rough ?? 0.82, metalness: 0 });
      if (envMap) {
        m.envMap = envMap;
        m.envMapIntensity = 0.025;
      }
      if (o.emissive) {
        m.emissive = new THREE.Color(o.emissive);
        m.emissiveIntensity = o.ei ?? 1;
      }
      cache.set(key, m);
    }
    return m;
  };
}

// ---------------------------------------------------------------- geometry helpers
/** a tapered capsule hanging from its top joint along −Y: radius r0 at the joint, r1 at the far end */
export function taper(len: number, r0: number, r1: number, seg = 18): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const n = 6;
  // bottom pole up to the far end's equator, the side, then the near end's cap to the top pole (increasing y)
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.sin(a)), -len - r1 * Math.cos(a)));
  }
  for (let i = 1; i < 4; i++) {
    const u = i / 4;
    pts.push(new THREE.Vector2(r1 + (r0 - r1) * u, -len + len * u));
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, r0 * Math.cos(a)), r0 * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, seg);
}

/** a lathe from (radius, y) pairs, bottom to top, closed at both ends */
export function lathe(prof: [number, number][], seg = 24): THREE.LatheGeometry {
  const pts = prof.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y));
  return new THREE.LatheGeometry(pts, seg);
}

export function rbox(w: number, h: number, d: number, r = 0.02): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent?: THREE.Object3D) {
  const x = new THREE.Mesh(g, m);
  parent?.add(x);
  return x;
}

const shade = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

// ---------------------------------------------------------------- the figure
interface Limb {
  root: THREE.Group;
  mid: THREE.Group;
  end: THREE.Group;
}

export class Folk {
  readonly group = new THREE.Group();
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private neck = new THREE.Group();
  private head = new THREE.Group();
  private armL!: Limb;
  private armR!: Limb;
  private legL!: Limb;
  private legR!: Limb;
  private dims: { hip: number; thigh: number; shin: number; ankle: number; sh: number; ua: number; fa: number; footL: number; s: number };
  private handPts: { L: THREE.Object3D; R: THREE.Object3D };
  private lapPt = new THREE.Object3D();

  constructor(readonly spec: FolkSpec, M0: Mats) {
    const sk = spec.silhouette ?? SILHOUETTE.amount;
    const M: Mats = (hex, o) => M0(silHex(hex, sk), o);
    const kind = spec.kind;
    const H = spec.height ?? (kind === 'child' ? 1.3 : kind === 'teen' ? 1.6 : kind === 'old' ? 1.66 : 1.72);
    const s = H / 1.72; // body scale
    const b = spec.build ?? 1;
    const headK = kind === 'child' ? 1.18 : kind === 'teen' ? 1.05 : 1; // children's heads are big for their bodies
    const hr = 0.098 * s * headK; // head radius
    const ankle = 0.075 * s;
    const shin = 0.42 * s;
    const thigh = 0.41 * s;
    const hip = ankle + shin + thigh;
    const torsoH = 0.5 * s * (kind === 'child' ? 0.95 : 1);
    const ua = 0.29 * s, fa = 0.25 * s;
    const sh = 0.175 * s * (0.9 + 0.1 * b); // half shoulder width
    const footL = 0.25 * s;
    this.dims = { hip, thigh, shin, ankle, sh, ua, fa, footL, s };

    const skin = M(spec.skin, { rough: 0.62 });
    const top = M(spec.top);
    const topDk = M(shade(spec.top, 0.72));
    const bottom = M(spec.bottom);
    const shoes = M(spec.shoes, { rough: 0.5 });
    const hair = M(spec.hair, { rough: 0.7 });
    const sleeve = spec.sleeves === 'short' ? skin : top;

    this.group.add(this.pelvis);
    this.pelvis.position.y = hip;

    // pelvis block (trousers) and the torso (shirt): a lathe flattened front to back
    const pel = mesh(
      lathe([
        [0.0, -0.1 * s],
        [0.11 * s * b, -0.085 * s],
        [0.16 * s * b, -0.03 * s],
        [0.165 * s * b, 0.03 * s],
        [0.15 * s * b, 0.09 * s],
        [0.0, 0.1 * s],
      ]),
      bottom,
      this.pelvis,
    );
    pel.scale.z = 0.72;
    this.pelvis.add(this.spine);
    this.spine.position.y = 0.06 * s;
    const W = (k: number) => k * s * b;
    const torso = mesh(
      lathe([
        [0.0, -0.04 * s],
        [W(0.145), -0.02 * s],
        [W(0.138), torsoH * 0.3],
        [W(0.152), torsoH * 0.62],
        [W(0.165), torsoH * 0.8],
        [W(0.15), torsoH * 0.92],
        [0.085 * s, torsoH * 0.99],
        [0.0, torsoH * 1.0],
      ]),
      top,
      this.spine,
    );
    torso.scale.z = 0.66;
    // a skirt hangs from the waist
    if (spec.skirt) {
      const sk = mesh(lathe([[0.0, -0.46 * s], [W(0.24), -0.46 * s], [W(0.2), -0.25 * s], [W(0.155), 0.0], [0.0, 0.02 * s]]), bottom, this.pelvis);
      sk.scale.z = 0.8;
      sk.position.y = 0.04 * s;
    }
    if (spec.apron) {
      const ap = mesh(rbox(0.26 * s, 0.62 * s, 0.01, 0.005), M(spec.apron), this.spine);
      ap.position.set(0, 0.02 * s, W(0.165) * 0.66 + 0.012);
    }
    if (spec.vneck) {
      const v = mesh(new THREE.ConeGeometry(0.05 * s, 0.1 * s, 3), topDk, this.spine);
      v.rotation.z = Math.PI;
      v.scale.z = 0.25;
      v.position.set(0, torsoH * 0.88, W(0.15) * 0.66 * 0.9);
    }
    if (spec.lanyard) {
      const lm = M(spec.lanyard);
      const ly = mesh(new THREE.TorusGeometry(0.09 * s, 0.004, 4, 24, Math.PI), lm, this.spine);
      ly.rotation.z = Math.PI;
      ly.position.set(0, torsoH * 0.95, W(0.15) * 0.62);
      ly.scale.set(1, 2.2, 1);
      const card = mesh(rbox(0.055 * s, 0.08 * s, 0.004, 0.004), M('#E8E4DA', { rough: 0.4 }), this.spine);
      card.position.set(0, torsoH * 0.52, W(0.165) * 0.66 + 0.01);
    }

    // neck and head
    this.spine.add(this.neck);
    this.neck.position.y = torsoH * 0.97;
    mesh(taper(0.07 * s, 0.045 * s, 0.05 * s, 12), skin, this.neck).position.y = 0.07 * s;
    this.neck.add(this.head);
    this.head.position.y = 0.075 * s;
    const skull = mesh(new THREE.SphereGeometry(hr, 28, 20), skin, this.head);
    skull.scale.set(0.9, 1.08, 1.0);
    skull.position.set(0, hr * 0.95, 0.005);
    const jaw = mesh(new THREE.SphereGeometry(hr * 0.72, 20, 14), skin, this.head);
    jaw.scale.set(0.95, 0.8, 1.0);
    jaw.position.set(0, hr * 0.55, hr * 0.22);
    const nose = mesh(new THREE.SphereGeometry(hr * 0.16, 10, 8), skin, this.head);
    nose.scale.set(0.7, 1.1, 1);
    nose.position.set(0, hr * 0.85, hr * 0.98);
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(hr * 0.2, 10, 8), skin, this.head);
      ear.scale.set(0.45, 1, 0.75);
      ear.position.set(sx * hr * 0.9, hr * 0.92, -0.01);
    }
    this.hair(spec, hr, hair);

    // arms (shoulder joints at the top of the torso, a little in from its edge)
    const mkArm = (sx: number): Limb => {
      const root = new THREE.Group();
      root.position.set(sx * sh, torsoH * 0.86, 0);
      this.spine.add(root);
      const shoulder = mesh(new THREE.SphereGeometry(0.052 * s * b, 14, 10), sleeve === skin ? top : top, root);
      shoulder.scale.set(1, 0.9, 0.95);
      mesh(taper(ua, 0.048 * s * b, 0.038 * s * b), spec.sleeves === 'short' ? skin : top, root);
      if (spec.sleeves === 'short') mesh(taper(ua * 0.4, 0.056 * s * b, 0.05 * s * b), top, root);
      const mid = new THREE.Group();
      mid.position.y = -ua;
      root.add(mid);
      const faMat = spec.sleeves === 'long' || spec.sleeves === undefined ? top : skin;
      mesh(taper(fa, 0.038 * s * b, 0.03 * s), faMat, mid);
      if (spec.sleeves === 'rolled') mesh(taper(0.05 * s, 0.045 * s * b, 0.043 * s * b), top, mid);
      const end = new THREE.Group();
      end.position.y = -fa;
      mid.add(end);
      const hand = mesh(new THREE.SphereGeometry(0.045 * s, 14, 10), skin, end);
      hand.scale.set(0.62, 1.55, 1.05);
      hand.position.y = -0.06 * s;
      const thumb = mesh(new THREE.SphereGeometry(0.02 * s, 8, 6), skin, end);
      thumb.scale.set(0.8, 1.6, 0.8);
      thumb.position.set(-sx * 0.012 * s, -0.04 * s, 0.03 * s);
      const pt = new THREE.Object3D();
      pt.position.y = -0.075 * s;
      end.add(pt);
      return { root, mid, end };
    };
    this.armL = mkArm(1);
    this.armR = mkArm(-1);
    this.handPts = { L: this.armL.end.children[this.armL.end.children.length - 1], R: this.armR.end.children[this.armR.end.children.length - 1] };

    // legs (hip joints in the pelvis)
    const mkLeg = (sx: number): Limb => {
      const root = new THREE.Group();
      root.position.set(sx * 0.088 * s * b, 0, 0);
      this.pelvis.add(root);
      const legMat = spec.skirt ? skin : bottom;
      mesh(taper(thigh, 0.078 * s * b, 0.055 * s * b), spec.skirt ? M(shade(spec.skin, 0.92), { rough: 0.6 }) : legMat, root);
      const mid = new THREE.Group();
      mid.position.y = -thigh;
      root.add(mid);
      mesh(taper(shin, 0.055 * s * b, 0.036 * s), spec.skirt ? M(shade(spec.skin, 0.92), { rough: 0.6 }) : legMat, mid);
      const end = new THREE.Group();
      end.position.y = -shin;
      mid.add(end);
      const foot = mesh(rbox(0.085 * s, 0.07 * s, footL, 0.03 * s), shoes, end);
      foot.position.set(0, -ankle * 0.55, footL * 0.32);
      return { root, mid, end };
    };
    this.legL = mkLeg(1);
    this.legR = mkLeg(-1);
    this.pelvis.add(this.lapPt);
    this.lapPt.position.set(0, 0.05 * s, 0.25 * s);

    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.pose({});
  }

  private hair(spec: FolkSpec, hr: number, hair: THREE.Material) {
    const st = spec.hairStyle;
    if (st === 'none') return;
    const cap = (k = 1.06, from = 0, to = 0.55) => {
      const g = new THREE.SphereGeometry(hr * k, 28, 16, 0, Math.PI * 2, from * Math.PI, to * Math.PI);
      const m = mesh(g, hair, this.head);
      m.scale.set(0.92, 1.08, 1.04);
      m.position.set(0, hr * 0.98, -0.006);
      return m;
    };
    if (st === 'bald') {
      // a fringe of grey round the back and sides
      const f = mesh(new THREE.TorusGeometry(hr * 0.86, hr * 0.13, 8, 28, Math.PI * 1.25), hair, this.head);
      f.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI * 0.125 + Math.PI);
      f.position.set(0, hr * 0.85, -0.01);
      return;
    }
    const c = cap(st === 'curly' ? 1.12 : 1.06, 0, st === 'short' ? 0.52 : 0.58);
    c.rotation.x = -0.32; // the hairline sits higher at the front
    if (st === 'long' || st === 'pony') {
      if (st === 'long') {
        const back = mesh(lathe([[0.0, -hr * 1.1], [hr * 0.95, -hr * 0.95], [hr * 1.04, 0], [hr * 0.98, hr * 0.5], [0, hr * 0.7]], 20), hair, this.head);
        back.scale.set(1, 1, 0.6);
        back.position.set(0, hr * 0.9, -hr * 0.35);
      } else {
        const p = mesh(taper(hr * 1.3, hr * 0.28, hr * 0.12, 10), hair, this.head);
        p.position.set(0, hr * 1.2, -hr * 0.95);
        p.rotation.x = 0.35;
      }
    }
    if (st === 'bun') {
      const bn = mesh(new THREE.SphereGeometry(hr * 0.42, 14, 10), hair, this.head);
      bn.position.set(0, hr * 1.55, -hr * 0.62);
    }
    if (st === 'curly') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const q = mesh(new THREE.SphereGeometry(hr * 0.34, 10, 8), hair, this.head);
        q.position.set(Math.cos(a) * hr * 0.8, hr * (1.3 + 0.25 * Math.sin(i * 2.1)), Math.sin(a) * hr * 0.75 - hr * 0.1);
      }
    }
  }

  /** pose every joint (pure: call once per sub-frame with the whole pose) */
  pose(p: FolkPose) {
    const d = this.dims;
    const sit = p.sit;
    const legL = p.legL ?? (sit !== undefined ? [1.5, 0.08] : [0, 0]);
    const legR = p.legR ?? (sit !== undefined ? [1.5, -0.08] : [0, 0]);
    const kneeL = p.kneeL ?? (sit !== undefined ? 1.5 : 0);
    const kneeR = p.kneeR ?? (sit !== undefined ? 1.5 : 0);
    this.pelvis.position.set(0, sit !== undefined ? sit + 0.06 * d.s : d.hip, sit !== undefined ? (p.slouch ?? 0) : 0);
    this.pelvis.rotation.set(sit !== undefined ? -(p.slouch ?? 0) * 0.9 : 0, 0, 0);
    this.spine.rotation.set(p.bend ?? 0, p.twist ?? 0, -(p.side ?? 0) * -1, 'YXZ');
    this.spine.rotation.z = p.side ?? 0;
    this.neck.rotation.set((p.nod ?? 0) * 0.35, (p.turn ?? 0) * 0.3, (p.tilt ?? 0) * 0.3, 'YXZ');
    this.head.rotation.set((p.nod ?? 0) * 0.65, (p.turn ?? 0) * 0.7, (p.tilt ?? 0) * 0.7, 'YXZ');
    const arm = (l: Limb, a: Arm | undefined, elbow: number | undefined, wrist: number | undefined, sx: number) => {
      const [fwd, out, tw] = a ?? [0, 0.06, 0];
      l.root.rotation.set(-fwd, tw * sx, sx * out, 'ZXY');
      l.mid.rotation.set(-(elbow ?? 0.12), 0, 0);
      l.end.rotation.set(-(wrist ?? 0), 0, 0);
    };
    arm(this.armL, p.armL, p.elbowL, p.wristL, 1);
    arm(this.armR, p.armR, p.elbowR, p.wristR, -1);
    const leg = (l: Limb, a: [number, number], knee: number, sx: number) => {
      l.root.rotation.set(-a[0], 0, sx * a[1], 'ZXY');
      l.mid.rotation.set(knee, 0, 0);
      // keep the foot flat-ish: undo the thigh and knee pitch
      l.end.rotation.set(a[0] - knee, 0, 0);
    };
    leg(this.legL, legL as [number, number], kneeL, 1);
    leg(this.legR, legR as [number, number], kneeR, -1);
  }

  anchor(name: 'handL' | 'handR' | 'head' | 'lap', out = new THREE.Vector3()) {
    const o = name === 'handL' ? this.handPts.L : name === 'handR' ? this.handPts.R : name === 'lap' ? this.lapPt : this.head;
    return o.getWorldPosition(out);
  }
  get hipHeight() {
    return this.dims.hip;
  }
}

// ---------------------------------------------------------------- the cat (on the sill, looking out at the street)
export class Cat {
  readonly group = new THREE.Group();
  private head = new THREE.Group();
  private tail: THREE.Mesh[] = [];
  private tailRoot = new THREE.Group();

  constructor(M: Mats, colour = '#2A2420') {
    const fur = M(colour, { rough: 0.9 });
    const lite = M(shade(colour, 1.5), { rough: 0.9 });
    // sitting: haunches low and wide, chest up, forelegs straight
    const body = mesh(lathe([[0.0, 0.0], [0.085, 0.01], [0.105, 0.06], [0.09, 0.13], [0.065, 0.2], [0.05, 0.25], [0.0, 0.27]], 20), fur, this.group);
    body.scale.z = 1.25;
    body.rotation.x = -0.18;
    for (const sx of [-1, 1]) {
      const leg = mesh(taper(0.13, 0.018, 0.014, 8), fur, this.group);
      leg.position.set(sx * 0.03, 0.15, 0.07);
      const paw = mesh(new THREE.SphereGeometry(0.018, 8, 6), lite, this.group);
      paw.scale.set(1, 0.6, 1.4);
      paw.position.set(sx * 0.03, 0.01, 0.08);
      const haunch = mesh(new THREE.SphereGeometry(0.06, 12, 8), fur, this.group);
      haunch.scale.set(0.7, 0.85, 1.2);
      haunch.position.set(sx * 0.055, 0.05, -0.03);
    }
    this.group.add(this.head);
    this.head.position.set(0, 0.27, 0.035);
    const skull = mesh(new THREE.SphereGeometry(0.048, 16, 12), fur, this.head);
    skull.scale.set(1.1, 0.95, 1);
    const muzzle = mesh(new THREE.SphereGeometry(0.024, 10, 8), lite, this.head);
    muzzle.position.set(0, -0.012, 0.04);
    for (const sx of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.02, 0.045, 4), fur, this.head);
      ear.position.set(sx * 0.03, 0.045, -0.002);
      ear.rotation.z = -sx * 0.25;
    }
    // the tail: a chain of segments curling round the paws, its tip flicking
    this.group.add(this.tailRoot);
    this.tailRoot.position.set(0, 0.02, -0.08);
    let parent: THREE.Object3D = this.tailRoot;
    for (let i = 0; i < 9; i++) {
      const seg = new THREE.Group();
      seg.position.z = i === 0 ? 0 : -0.028;
      parent.add(seg);
      const m = mesh(new THREE.SphereGeometry(0.016 - i * 0.0007, 8, 6), fur, seg);
      m.scale.z = 1.9;
      this.tail.push(m);
      parent = seg;
    }
  }

  /** t: song time; look: yaw of the head (radians, + to its left); flick: 0..1 how lively the tail tip is */
  update(t: number, o: { look?: number; flick?: number } = {}) {
    this.head.rotation.set(0.08 + 0.04 * Math.sin(t * 0.7), (o.look ?? 0) + 0.12 * Math.sin(t * 0.31), 0.05 * Math.sin(t * 0.5));
    const fl = o.flick ?? 0.6;
    let i = 0;
    for (const m of this.tail) {
      const seg = m.parent!;
      const k = i / this.tail.length;
      // curl round the side, the tip lifting and flicking
      seg.rotation.set(i === 0 ? 0.2 : 0.02 + k * 0.1 * fl * Math.sin(t * 2.3 - i * 0.6), i === 0 ? 1.0 : 0.32 + 0.12 * fl * k * Math.sin(t * 1.7 - i * 0.5), 0);
      i++;
    }
  }
}

// ---------------------------------------------------------------- the baby (swaddled, asleep, breathing)
export class Baby {
  readonly group = new THREE.Group();
  private chest: THREE.Mesh;
  constructor(M: Mats, blanket = '#C9B49A', skin = '#D9A383') {
    const bl = M(blanket, { rough: 0.95 });
    this.chest = mesh(new THREE.CapsuleGeometry(0.11, 0.26, 6, 16), bl, this.group);
    this.chest.rotation.x = Math.PI / 2;
    this.chest.scale.set(1, 1, 0.75);
    this.chest.position.set(0, 0.08, 0);
    const head = mesh(new THREE.SphereGeometry(0.075, 18, 14), M(skin, { rough: 0.6 }), this.group);
    head.position.set(0.02, 0.085, 0.27);
    head.rotation.y = 0.5;
    const cap = mesh(new THREE.SphereGeometry(0.079, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M('#E8DCC8'), head);
    cap.rotation.x = -0.9;
    const hand = mesh(new THREE.SphereGeometry(0.024, 10, 8), M(skin, { rough: 0.6 }), this.group);
    hand.position.set(-0.05, 0.16, 0.2);
  }
  update(t: number) {
    const br = 1 + 0.05 * Math.sin(t * 2 * Math.PI * 0.55);
    this.chest.scale.set(br, 1, 0.75 * br);
  }
}
