import * as THREE from 'three';
import { SdPerson, type SdPose } from '../../../heroes/sd-people.ts';
import { RIG } from '../../../heroes/al-people-parts.ts';

/**
 * THE ENGINEERS (sweep 8): the lab's staff, the only people in the film: three leave at the top of the night (v1 S1),
 * two come back with coffee in the morning (outro O2). Sculpted, clothed people (No. 18's SdPerson, dressed here in
 * their own clothes) with a walk built for this film, in place of the raymarched capsule "ghosts" (see-through tailor's
 * dummies at the size O2 and 9:16's S1 show them).
 *
 * The walk: one leg stands on the floor while the other swings. A stance leg's angle runs linearly, so its foot stays
 * planted as the body passes over it (no sliding: the stride and the angle are tied, `thetaOf`); the swing leg's knee
 * lifts it clear; the hips drop as the legs spread, so the lowest foot is always on the floor; the arms swing against
 * the legs, the hips and shoulders counter-rotate. It eases in and out with the walker's speed (`gait`).
 *
 *   const e = new Engineer(cin, CAST.hoodie, { mug: true }); group.add(e.group); await e.ready;
 *   e.update(t, { pos, yaw, dist, gait, look, nod, lean, sway, frameT, visible })   pure, every sub-frame
 *   followPath(points, t0, speed)(t) → { pos, yaw, dist, gait }                      a person's path: rounded corners, a
 *                                                                                    bell of speed, no turn on the spot
 *
 * Tweak: `WALK` (stride, stance share, knee, arm swing, bob); `CAST` (clothes, height, heads).
 */

/** the walk: `stride` m per full cycle (two steps); `stance` the share of it a foot is on the floor; `knee` the swing
 *  knee's lift (rad); `arm` the arm swing (rad) and `elbow` the bend it adds; `twist` the hips against the shoulders */
export const WALK = { stride: 1.28, stance: 0.62, knee: 1.05, stanceKnee: 0.07, arm: 0.36, elbow: 0.22, twist: 0.09, lean: 0.035 };
/** the mug: where it rides (m, in the person's frame: side, height over the floor at 1.78 m stature, forward), its size */
export const MUG = { side: 0.14, y: 1.13, fwd: 0.27, r: 0.04, h: 0.095 };

/**
 * THE LIGHT ON THE ENGINEERS (sweep 10 round 3; the critic: "an unlit grey room and figures like untextured game
 * characters, seen from behind with no separation from the background"). Each section that shows them reads its own
 * constants (outro.ts O2_PEOPLE, v1.ts S1_KEY's `decay`); `&eng10=0` on the studio URL (or `&look10=0`) shows both
 * shots as they were.
 */
export function engLightOn() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
  return !(q && (q.get('eng10') === '0' || q.get('look10') === '0'));
}

export interface Dress {
  role: 'student' | 'mom' | 'dad';
  variant: number;
  stature: number;
  /** clothes, by SdPerson's wardrobe names (heroes/sd-people.ts › WEAR) */
  wear?: Record<string, string>;
  props?: string[];
}

/** who they are: a hoodie and jeans; a long camel coat; a work jacket. Bare heads, bare hands (it's a warm building) */
export const CAST: Record<'hoodie' | 'coat' | 'jacket', Dress> = {
  hoodie: { role: 'student', variant: 1, stature: 1.8, props: [] },
  coat: { role: 'mom', variant: 1, stature: 1.68, wear: { jacket: 'coatCamel', trim: 'coatCamel', shirt: 'knitCream', tie: 'knitCream' } },
  jacket: { role: 'dad', variant: 2, stature: 1.76 },
};

export interface EngineerPose {
  pos: THREE.Vector3Like;
  /** SdPerson's yaw: 0 faces +z */
  yaw: number;
  /** metres walked (drives the legs) */
  dist: number;
  /** 0 standing .. 1 walking */
  gait: number;
  look?: THREE.Vector3Like | null;
  lookAmt?: number;
  nod?: number;
  lean?: number;
  sway?: number;
  /** the mug comes up this far (m) from where it rides (a sip's start; outro.ts O2_RETURN) */
  mugUp?: number;
  frameT?: number;
  visible?: boolean;
}

const _q = new THREE.Quaternion();
const _x = new THREE.Vector3(1, 0, 0);
const _y = new THREE.Vector3(0, 1, 0);
const smoother = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** one leg's angles at gait-cycle phase p (0..1): thigh (rad, + forward), knee (rad, + bent), and whether it stands */
function legAt(p: number, theta: number) {
  const S = WALK.stance;
  if (p < S) {
    // stance: planted; the thigh runs linearly from forward to back
    const u = p / S;
    return { th: theta * (1 - 2 * u), kn: WALK.stanceKnee * (0.6 + 0.4 * Math.sin(Math.PI * u)) };
  }
  const u = (p - S) / (1 - S);
  return { th: -theta + 2 * theta * smoother(u), kn: WALK.stanceKnee + WALK.knee * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05)), 1.3) };
}

export class Engineer {
  readonly group = new THREE.Group();
  readonly person: SdPerson;
  readonly ready: Promise<void>;
  readonly stature: number;
  private mug: THREE.Group | null = null;
  private k: number;
  private theta: number;
  private seed: number;

  constructor(cin: { envMap?: THREE.Texture | null }, dress: Dress, o: { mug?: boolean; seed?: number } = {}) {
    this.seed = o.seed ?? 0;
    this.person = new SdPerson(dress.role as never, { variant: dress.variant, env: cin.envMap ?? undefined, seat: null, shoulders: false });
    // their own clothes: no hats or gloves, no backpacks or carriers unless asked
    const d = this.person.def;
    d.hat = 'none';
    d.gloves = false;
    d.stature = dress.stature;
    d.props = (dress.props ?? []) as typeof d.props;
    for (const [k, v] of Object.entries(dress.wear ?? {})) (d.wear as Record<string, string>)[k] = v;
    this.stature = dress.stature;
    this.k = dress.stature / 1.78;
    // the stance angle from the stride: over the stance the foot must stay planted while the body travels stance × stride
    const leg = (RIG.thigh + RIG.shin) * this.k;
    this.theta = Math.asin(Math.min(0.6, (WALK.stance * WALK.stride) / (2 * leg)));
    this.group.add(this.person.group);
    if (o.mug) {
      this.mug = buildMug(cin.envMap ?? null);
      this.group.add(this.mug);
    }
    this.ready = this.person.ready.then(() => {
      this.person.group.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.isMesh) m.castShadow = true;
      });
    });
  }

  update(t: number, p: EngineerPose) {
    const vis = p.visible !== false;
    this.group.visible = vis;
    if (!vis) return;
    const g = Math.max(0, Math.min(1, p.gait));
    const fwd = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const reach: NonNullable<SdPose['reach']> = [];
    if (this.mug) {
      const m = new THREE.Vector3(p.pos.x, 0, p.pos.z).addScaledVector(left, MUG.side * this.k).addScaledVector(fwd, MUG.fwd * this.k).setY(MUG.y * this.k + 0.012 * Math.sin((t + this.seed) * 0.9) + (p.mugUp ?? 0));
      reach.push({ side: 'L', at: m, amt: 1, hand: 'grip', fing: fwd.clone().multiplyScalar(0.75).addScaledVector(left, -0.66), palm: fwd.clone().multiplyScalar(0.66).addScaledVector(left, -0.75) });
      this.mug.position.copy(m);
    }
    // the legs first, so the hips' drop goes to the body's position
    const P = this.person.al.parts;
    const phase = p.dist / WALK.stride + this.seed * 0.137;
    const pL = phase - Math.floor(phase);
    const pR = (phase + 0.5) % 1;
    const L = legAt(pL, this.theta);
    const R = legAt(pR, this.theta);
    const Lt = RIG.thigh * this.k;
    const Ls = RIG.shin * this.k;
    const reachY = (a: { th: number; kn: number }) => Lt * Math.cos(a.th * g) + Ls * Math.cos((a.th - a.kn) * g);
    const drop = Math.max(reachY(L), reachY(R)) - (Lt + Ls);
    // standing, the hips still shift a little from foot to foot
    const idle = (1 - g) * 0.012 * Math.sin((t + this.seed) * 0.8);
    this.person.update(t, {
      pos: { x: p.pos.x + idle * left.x, y: drop, z: p.pos.z + idle * left.z },
      yaw: p.yaw,
      cardOn: false,
      reach,
      look: p.look ?? undefined,
      lookAmt: p.lookAmt,
      nod: p.nod ?? 0,
      lean: (p.lean ?? 0) + g * WALK.lean,
      sway: p.sway ?? 0,
      frameT: p.frameT,
      seed: this.seed + 3.1,
    });
    if (!P) return;
    const legPose = (s: 'L' | 'R', a: { th: number; kn: number }) => {
      P.thigh[s].rotation.x = -a.th * g;
      P.shin[s].rotation.x = a.kn * g;
    };
    legPose('L', L);
    legPose('R', R);
    // the hips and shoulders counter-rotate with the stride (the leg swings forward with its hip)
    const tw = Math.sin(pL * Math.PI * 2 + Math.PI / 2) * WALK.twist * g;
    P.hips.rotateOnAxis(_y, -tw);
    P.spine.rotateOnAxis(_y, tw * 1.6);
    // the arms swing against the legs (the left arm with the right leg); not the arm that holds the mug
    for (const [s, other] of [['L', R], ['R', L]] as const) {
      if (s === 'L' && this.mug) continue;
      const sw = (other.th / this.theta) * WALK.arm * g;
      P.upper[s].quaternion.premultiply(_q.setFromAxisAngle(_x, -sw));
      P.fore[s].quaternion.multiply(_q.setFromAxisAngle(_x, -WALK.elbow * g * (0.5 + 0.5 * (other.th / this.theta))));
    }
  }
}

/** a person's way along a line of points: its corners rounded (a Catmull-Rom through them), a bell of speed at the
 *  start and the stop, the body turning with the path. From `t0` at `speed` m/s; stands at the ends */
export function followPath(points: THREE.Vector3[], t0: number, speed: number, o: { ease?: number } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const total = curve.getLength();
  const ease = o.ease ?? 0.75;
  // distance over time for a trapezoid of speed with soft shoulders: `ease` s up and down
  const dur = total / speed + ease;
  const distAt = (tt: number) => {
    const u = tt - t0;
    if (u <= 0) return 0;
    if (u >= dur) return total;
    // integral of speed × smoothstep(x) over the ramp: speed × ease × (x³ − x⁴/2)
    const ramp = (x: number) => speed * ease * (x * x * x - (x * x * x * x) / 2);
    if (u < ease) return ramp(u / ease);
    if (u > dur - ease) return total - ramp((dur - u) / ease);
    return ramp(1) + speed * (u - ease);
  };
  return Object.assign(
    (tt: number) => {
      const d = distAt(tt);
      const s = Math.min(1, d / total);
      const pos = curve.getPointAt(s);
      const dir = curve.getTangentAt(Math.min(0.999, Math.max(0.001, s)));
      const u = tt - t0;
      const gait = u <= 0 || u >= dur ? 0 : Math.min(1, Math.min(u, dur - u) / ease);
      return { pos, yaw: Math.atan2(dir.x, dir.z), dist: d, gait: gait * gait * (3 - 2 * gait) };
    },
    { dur, total },
  );
}

function buildMug(env: THREE.Texture | null) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.42, envMap: env, envMapIntensity: 0.25 });
  const pr: THREE.Vector2[] = [];
  const { r, h } = MUG;
  pr.push(new THREE.Vector2(0, -h / 2), new THREE.Vector2(r * 0.86, -h / 2), new THREE.Vector2(r, -h / 2 + 0.008), new THREE.Vector2(r, h / 2 - 0.002), new THREE.Vector2(r * 0.97, h / 2), new THREE.Vector2(r * 0.91, h / 2 - 0.002), new THREE.Vector2(r * 0.91, h / 2 - 0.012), new THREE.Vector2(0, h / 2 - 0.012));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pr, 32), mat);
  body.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 10, 20), mat);
  handle.position.set(-r - 0.012, 0, 0);
  handle.scale.y = 1.2;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(r * 0.9, 24), new THREE.MeshStandardMaterial({ color: 0x24120a, roughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = h / 2 - 0.014;
  g.add(body, handle, coffee);
  return g;
}
