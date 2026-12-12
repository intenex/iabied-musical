import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { World, type WorldSpec } from './v1-worlds.ts';
import { StarNest } from './v1-bignest.ts';
import { Glints } from './v1-sky.ts';
import { MindInstrument, MindTrail, CompassFlock, compassReady, moonEnv } from '../../../heroes/cn-compass.ts';
import { SKY } from '../../../heroes/cn-world.ts';
import { CN } from '../palette.ts';

/**
 * THE FIELD OF MINDS (builder B: v1 B and D, v2 B). Out among the stars: six
 * worlds, each with its mind-instrument (builder C's MindInstrument) floating
 * beside it, and far beyond them the warm star the boy dreams about, sitting
 * in a nest of septillions of stones (StarNest). Each instrument draws a thin
 * bearing line from its WANTS needle along its heading.
 *   v1: every needle (and line) points at the warm star: the boy's assumption.
 *   v2: they swing away, each to its own heading: the girl's answer.
 *
 *   const F = await Field.build(cin)
 *   section.group.add(F.group)            // F.group's -z axis looks along FIELD_DIR (the sky the
 *                                          //   birds were looking at from the hill), see fieldToWorld()
 *   F.pose(t, cin, { warm, toward: (i) => 0..1, nest, line: (i) => 0..1 })
 *
 * Layout constants are FIELD (below), in the field's own frame: the camera
 * sits on the +z side looking toward the nest at FIELD.nest.
 */

const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * The sky the birds look at from the hill (world direction): up the Milky Way
 * from its core toward the zenith. The field is laid out along it, so the
 * crane up from the hill match-cuts into the push among the worlds.
 */
export const FIELD_DIR = SKY.core.clone().multiplyScalar(0.62).add(new THREE.Vector3(-0.25, 1, 0.35).normalize().multiplyScalar(0.38)).normalize();
/** the field's frame: local -z = FIELD_DIR, local +y ~ world up */
export const FIELD_Q = (() => {
  const z = FIELD_DIR.clone().negate();
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
})();
/** where the field sits in world space (far from the hill: the camera's far plane is 400) */
export const FIELD_AT = new THREE.Vector3(0, 3000, 0);
/** a point in the field's frame → world */
export function fieldToWorld(p: THREE.Vector3) {
  return p.clone().applyQuaternion(FIELD_Q).add(FIELD_AT);
}
export function fieldDirToWorld(d: THREE.Vector3) {
  return d.clone().applyQuaternion(FIELD_Q);
}

export const FIELD = {
  /** the warm star in its nest of stones (field frame) and its scale (star radius) */
  nest: V3(0, 0, -110),
  nestScale: 4.2,
  /** the worlds: position, a sun direction (field frame), and the spec */
  worlds: [
    // the flyby (v1 B): worlds the push passes, from far to near
    { at: V3(-7.5, 3.6, 70), sun: V3(0.5, 0.45, -0.75), spec: { kind: 'desert', radius: 1.3, seed: 4, a: '#c8a27c', b: '#86664a', atmo: '#e6c6a0', city: 0.8, spin: 0.02 } },
    { at: V3(8.5, -3.8, 38), sun: V3(-0.65, 0.55, -0.5), spec: { kind: 'ocean', radius: 1.5, seed: 2, a: '#1d4f86', b: '#5e7448', atmo: '#6fa6ff', city: 1, clouds: 0.75, tilt: 0.3, spin: 0.03 } },
    { at: V3(-6.2, -3.4, 8), sun: V3(0.7, 0.45, -0.4), spec: { kind: 'teal', radius: 1.4, seed: 5, a: '#0e6a6a', b: '#a9b089', atmo: '#7fe0d8', city: 0.8, clouds: 0.6, tilt: -0.2, spin: 0.03 } },
    { at: V3(4.6, -1.9, -24), sun: V3(-0.6, 0.6, -0.5), spec: { kind: 'gas', radius: 2.0, seed: 1, a: '#d8c4a2', b: '#9a7a58', atmo: '#ffd9a8', rings: { inner: 1.45, outer: 2.35, tilt: 0.42, col: '#d9ccb2' }, tilt: 0.25, spin: 0.05 } },
    // round the warm star (v1 D, v2 B): the minds that frame the dream
    { at: V3(11, 6.5, -86), sun: V3(-0.55, 0.25, -0.75), spec: { kind: 'ice', radius: 1.6, seed: 3, a: '#e9f0ff', b: '#8fb0dc', atmo: '#bcd4ff', city: 0.5, spin: 0.02 } },
    { at: V3(-13, 5.5, -92), sun: V3(0.6, -0.25, -0.75), spec: { kind: 'ocean', radius: 2.0, seed: 9, a: '#2a5a7a', b: '#8a8a60', atmo: '#8fc0ff', city: 0.9, clouds: 0.5, spin: 0.02 } },
    { at: V3(13, -8.5, -96), sun: V3(-0.7, 0.5, -0.45), spec: { kind: 'gas', radius: 2.6, seed: 7, a: '#a9bcd9', b: '#5d6f94', atmo: '#9ec2ff', tilt: 0.5, spin: 0.04 } },
  ] as { at: THREE.Vector3; sun: THREE.Vector3; spec: WorldSpec }[],
  /** each world's instrument: offset from the world (in world radii, x/y mirrored toward the frame's centre line) and scale (in world radii) */
  dialOffset: V3(1.25, -0.7, 1.0),
  dialScale: 1.1,
  /** the instruments tip toward the camera (radians about x) so the card is seen */
  dialTip: 0.85,
  /** how far a bearing line runs (field units) when it isn't aimed at the nest */
  lineLen: 40,
  /** the many smaller minds round the warm star (instanced instruments, no world drawn): count, shell radii, sizes */
  flock: { n: 22, rMin: 20, rMax: 46, sMin: 1.1, sMax: 2.2, seed: 5 },
};

function hf(i: number, k: number) {
  const x = Math.sin((i + 1) * 12.9898 + k * 78.233 + FIELD.flock.seed * 7.1) * 43758.5453;
  return x - Math.floor(x);
}
/** the flock's poses (field frame): spread round the warm star, kept off the camera's line of sight */
export const FLOCK = Array.from({ length: FIELD.flock.n }, (_, i) => {
  const F = FIELD.flock;
  // a direction on the sphere, rejected near the +z axis (where the camera looks from)
  let d = new THREE.Vector3();
  for (let k = 0; k < 20; k++) {
    const u = hf(i, 1 + k * 3) * 2 - 1;
    const ph = hf(i, 2 + k * 3) * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    d = new THREE.Vector3(r * Math.cos(ph), u * 0.75, r * Math.sin(ph));
    if (d.z < 0.55 && d.z > -0.6) break;
  }
  d.normalize();
  const rad = F.rMin + (F.rMax - F.rMin) * hf(i, 70);
  const a = 2.1 + i * 2.39996;
  return {
    pos: FIELD.nest.clone().addScaledVector(d, rad).add(new THREE.Vector3(0, 0, 14)),
    scale: F.sMin + (F.sMax - F.sMin) * hf(i, 71),
    yaw: (hf(i, 72) - 0.5) * 1.2,
    tilt: 0.7 + 0.3 * hf(i, 73),
    own: new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.8, -0.2 - 0.3 * Math.abs(Math.sin(i * 1.3))).normalize(),
  };
});

export class Field {
  readonly group = new THREE.Group();
  readonly worlds: World[] = [];
  readonly dials: MindInstrument[] = [];
  readonly lines: MindTrail[] = [];
  readonly nest: StarNest;
  readonly glints: Glints;
  readonly flock: CompassFlock;
  readonly flockLines: MindTrail[] = [];
  readonly key: THREE.DirectionalLight;
  readonly warmLight: THREE.PointLight;
  readonly hemi: THREE.HemisphereLight;
  /** each instrument's own heading (field frame), away from the nest */
  readonly own: THREE.Vector3[] = [];

  private constructor(cin: Cinema) {
    this.group.quaternion.copy(FIELD_Q);
    this.group.position.copy(FIELD_AT);
    this.nest = new StarNest({ seed: 3 });
    this.nest.group.position.copy(FIELD.nest);
    this.nest.group.scale.setScalar(FIELD.nestScale);
    this.group.add(this.nest.group);
    const env = moonEnv(cin.renderer);
    FIELD.worlds.forEach((w, i) => {
      const world = new World(w.spec);
      world.group.position.copy(w.at);
      this.group.add(world.group);
      this.worlds.push(world);
      const d = new MindInstrument({ variant: 'alien' });
      d.setEnv(env, 0.9);
      const R = w.spec.radius;
      const sx = Math.sign(-w.at.x) || 1;
      const sy = Math.sign(-w.at.y) || 1;
      d.group.position.copy(w.at).add(V3(FIELD.dialOffset.x * sx, FIELD.dialOffset.y * -sy, FIELD.dialOffset.z).multiplyScalar(R));
      d.group.scale.setScalar(FIELD.dialScale * R);
      d.group.rotation.set(FIELD.dialTip, -0.25 * sx, 0);
      this.group.add(d.group);
      this.dials.push(d);
      // its own way: off into the dark, away from the nest and from the others (deterministic)
      const a = 0.9 + i * 2.39;
      // (always away from the camera side, +z: a line pointing at the lens would smear across the frame)
      this.own.push(V3(Math.cos(a), Math.sin(a), -0.15 - 0.3 * Math.abs(Math.sin(i * 1.9))).normalize());
      const line = new MindTrail(cin.lensUniforms, { color: CN.ember, width: 3.2, head: 0.8, defocus: 0.2 });
      this.group.add(line.mesh);
      this.lines.push(line);
    });
    this.flock = new CompassFlock(FLOCK.length, { variant: 'alien' });
    this.flock.setEnv(env, 0.9);
    this.group.add(this.flock.group);
    for (let i = 0; i < FLOCK.length; i++) {
      const line = new MindTrail(cin.lensUniforms, { color: CN.ember, width: 2.2, head: 0.6, defocus: 0.2 });
      this.group.add(line.mesh);
      this.flockLines.push(line);
    }
    this.glints = new Glints(cin.lensUniforms, FIELD.worlds.length + 1);
    this.group.add(this.glints.points);
    // starlight: a cool key from the upper left (field frame), a warm wash from the nest's star
    this.key = new THREE.DirectionalLight(new THREE.Color(CN.moon), 1.8);
    this.key.position.set(-8, 9, 7);
    this.key.target.position.set(0, 0, -30);
    this.group.add(this.key, this.key.target);
    this.warmLight = new THREE.PointLight(new THREE.Color(CN.ember), 0, 0, 2);
    this.warmLight.position.copy(FIELD.nest);
    this.group.add(this.warmLight);
    this.hemi = new THREE.HemisphereLight(0x1a2438, 0x05070c, 0.4);
    this.group.add(this.hemi);
  }

  static async build(cin: Cinema) {
    await compassReady();
    const f = new Field(cin);
    await Promise.all([...f.dials.map((d) => d.ready), f.flock.ready]);
    return f;
  }

  /** the nest's star, world space */
  nestWorld() {
    return fieldToWorld(FIELD.nest);
  }

  /**
   * warm: 1 = the boy's warm dream, 0 = the colder sky.
   * toward(i): 1 = needle i points at the warm star, 0 = its own way (a swing in between).
   * line(i): 0..1 how much of needle i's bearing line is drawn.
   * stones: the star's nest of stones (0 = just the star; 1 = the whole nest).
   * star: the warm star's brightness.
   */
  pose(
    t: number,
    cin: Cinema,
    o: { warm: number; toward: (i: number) => number; line?: (i: number) => number; lineBright?: number; stones?: number; star?: number; twitch?: (i: number) => number; smart?: number; dials?: number; flock?: number; flockToward?: (i: number) => number; flockLine?: (i: number) => number; resolve?: (i: number) => number },
  ) {
    this.group.updateMatrixWorld(true);
    const camPos = cin.camera.position;
    const fov = THREE.MathUtils.degToRad(cin.lens.fov);
    const pxPerRad = cin.pxH / (2 * Math.tan(fov / 2));
    const lineCol = new THREE.Color(CN.ember).lerp(new THREE.Color(CN.moon), 1 - o.warm);
    FIELD.worlds.forEach((w, i) => {
      const world = this.worlds[i];
      // resolve(i) 0..1: world i's size (and its instrument's) as it resolves out of a point of light (v1 B's first frames)
      const rs = Math.max(1e-4, o.resolve?.(i) ?? 1);
      world.group.scale.setScalar(rs);
      world.update(t, { sun: fieldDirToWorld(w.sun), cityWarm: 0.3 + 0.5 * o.warm });
      const d = this.dials[i];
      d.group.scale.setScalar(FIELD.dialScale * w.spec.radius * rs);
      d.group.visible = (o.dials ?? 1) > 0.001;
      const k = o.toward(i);
      const p = d.group.position;
      const a = FIELD.nest.clone().sub(p).normalize();
      const b = this.own[i];
      // swing along the great arc from the nest's bearing to its own (never back toward the nest)
      const ang = a.angleTo(b);
      const axis = new THREE.Vector3().crossVectors(a, b).normalize();
      const dir = a.clone().applyAxisAngle(axis, ang * (1 - k));
      const tgtLocal = p.clone().addScaledVector(dir, 60);
      d.update(t, { wantsAt: this.group.localToWorld(tgtLocal.clone()), smart: o.smart ?? 0.85, twitch: o.twitch?.(i) ?? 0, glow: 0.55 + 0.45 * o.warm, sway: 0.12 });
      // the bearing line from the needle tip along the heading (to the star when aimed there)
      const tip = this.group.worldToLocal(d.anchor('needleTip'));
      // the line's length eases from 'to the star' to its own length as it swings (no pop)
      const len = THREE.MathUtils.lerp(FIELD.lineLen, tip.distanceTo(FIELD.nest) - FIELD.nestScale * 1.05, k);
      const end = tip.clone().addScaledVector(dir, len);
      const line = this.lines[i];
      line.setPoints([tip, tip.clone().lerp(end, 0.5), end]);
      const ld = o.line?.(i) ?? 0;
      line.update({ draw: ld, bright: 2.4 * Math.min(1, ld * 4) * (o.lineBright ?? 1), color: lineCol, head: 0.9 * (1 - ld) + 0.2 });
      // a far world reads as a star until its disc is a few pixels across
      const wp = this.group.localToWorld(w.at.clone());
      const dist = camPos.distanceTo(wp);
      const rpx = ((w.spec.radius * rs) / dist) * pxPerRad;
      const g = 1 - THREE.MathUtils.smoothstep(rpx, 1.5, 10);
      const col = new THREE.Color(w.spec.atmo || '#ffffff').lerp(new THREE.Color('#ffffff'), 0.6);
      this.glints.setPoint(i, w.at, col, g * 2.4, 1.0);
    });
    // the many smaller minds: needles on the warm star, or each its own way
    const fv = (o.flock ?? 0) * (o.resolve ? o.resolve(FIELD.worlds.length - 1) : 1);
    this.flock.group.visible = fv > 0.001;
    FLOCK.forEach((m, i) => {
      const k = o.flockToward?.(i) ?? 1;
      const a = FIELD.nest.clone().sub(m.pos).normalize();
      const ang = a.angleTo(m.own);
      const axis = new THREE.Vector3().crossVectors(a, m.own).normalize();
      const dir = a.clone().applyAxisAngle(axis, ang * (1 - k));
      this.flock.set(i, { pos: m.pos, scale: m.scale * fv, yaw: m.yaw, tilt: m.tilt, smart: o.smart ?? 0.85, wantsAt: m.pos.clone().addScaledVector(dir, 60), visible: fv > 0.001 });
      const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(m.tilt, m.yaw, 0, 'YXZ'));
      const tip = m.pos.clone().addScaledVector(up, 0.52 * m.scale);
      const len = THREE.MathUtils.lerp(FIELD.lineLen * 0.8, tip.distanceTo(FIELD.nest) - FIELD.nestScale * 1.05, k);
      const end = tip.clone().addScaledVector(dir, len);
      // only minds on screen draw a line (a line from an unseen instrument reads as a stray streak, and MindTrail
      // smears a ribbon whose start is far outside the frustum)
      const sp = this.group.localToWorld(tip.clone()).project(cin.camera);
      const edge = Math.max(Math.abs(sp.x), Math.abs(sp.y));
      const onScreen = sp.z < 1 ? 1 - THREE.MathUtils.smoothstep(edge, 0.92, 1.08) : 0;
      const ld = (o.flockLine?.(i) ?? 0) * (fv > 0.001 ? 1 : 0) * onScreen;
      this.flockLines[i].setPoints([tip, tip.clone().lerp(end, 0.5), end]);
      this.flockLines[i].update({ draw: ld, bright: 1.6 * Math.min(1, ld * 4) * (o.lineBright ?? 1), color: lineCol, head: 0.7 * (1 - ld) + 0.15 });
    });
    this.flock.commit();
    const stones = o.stones ?? 1;
    const star = o.star ?? 1;
    this.nest.stones.visible = stones > 0.001;
    this.nest.group.visible = star > 0.001;
    this.nest.update(t, { glow: o.warm, star });
    this.glints.setPoint(FIELD.worlds.length, FIELD.nest, new THREE.Color(CN.emberHot), 0, 1);
    this.glints.commit();
    this.warmLight.intensity = 1400 * star * (0.35 + 0.65 * o.warm);
  }
}
