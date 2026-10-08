import * as THREE from 'three';
import type { ClearLine } from './renderer.ts';
import { toon, type ToonMaterial } from './toon.ts';
import { faceUniforms, applyFace, restFace, type FaceSpec, type FaceParams, type FaceUniforms } from './face.ts';
import * as S from './sculpt.ts';
import { Hand, HAND, type HandShape } from './hand.ts';

/**
 * CLEAR LINE characters: a seated, drivable cast member.
 *
 *   const june = new Character(cl, JUNE);       // bakes once (≈ 0.3 s)
 *   june.root.position.set(x, SEAT_Y, z); june.root.rotation.y = yaw;
 *   june.pose(pose);                             // every sub-frame
 *
 * CharacterPose (everything a scene engine drives):
 *   face        FaceParams (face.ts): mouth viseme blend, blinks, look offset
 *               (filled in from `look` unless lookManual), lid droop/squint,
 *               brows per side, blush
 *   look        world point the eyes fix on; the head turns `headFollow`
 *               (0..1) of the way there, then `head` adds yaw/pitch/roll
 *   spine       lean: pitch (+ forward), roll (+ toward her left), yaw (twist)
 *   breathe     0..1 breath phase amount (chest rise)
 *   armL/armR   wrist (world), fingers' direction and back-of-hand direction
 *               (world), elbow pole (a world direction the elbow bows toward),
 *               hand shape (hand.ts HAND presets, blendHand)
 *
 * Construction: SDF sculpts (sculpt.ts) baked to meshes once: head, hair,
 * body, garment, legs, shoes, chair; sleeves (and Felix's bare forearms) are
 * tubes re-swept every pose along a two-bone IK chain with a soft elbow.
 * Everything is a toon material (toon.ts) with its own ink id, so outlines
 * fall where a cartoonist would draw them: silhouettes heavy, clothing edges
 * and overlaps lighter, the face drawn by the face shader.
 */

export interface ArmPose {
  wrist: THREE.Vector3;
  fwd: THREE.Vector3;
  back: THREE.Vector3;
  pole: THREE.Vector3;
  hand: HandShape;
}

export interface CharacterPose {
  face: FaceParams;
  look: THREE.Vector3;
  headFollow: number;
  head: { yaw: number; pitch: number; roll: number };
  spine: { pitch: number; roll: number; yaw: number };
  breathe: number;
  armL: ArmPose;
  armR: ArmPose;
  /** use face.lookX/lookY as given instead of aiming at `look` */
  lookManual?: boolean;
}

export interface CharacterSpec {
  name: string;
  head: S.HeadShape;
  face: FaceSpec;
  hair: 'june' | 'felix';
  body: S.BodyShape;
  outfit: 'cardigan' | 'overshirt';
  handSize: number;
  upper: number;
  fore: number;
  /** head (and hair) scale: animated-series proportions */
  headScale: number;
  colors: {
    skin: string; skinShade: string; skinBand: string;
    hair: string; hairShade: string; hairSpec: string;
    inner: string; innerShade?: string;
    outer: string; outerShade?: string;
    legs: string; legsShade?: string; shoes: string;
    accent: string;
    chair: string; chairShade?: string;
  };
}

const C = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the cast
export const JUNE: CharacterSpec = {
  name: 'june',
  head: S.HEAD_JUNE,
  face: {
    eyeX: 2.8, eyeY: 9.9, eyeHW: 1.42, eyeUp: 1.36, eyeLo: 0.84, eyeTilt: 0.14,
    iris: 1.12, pupil: 0.5, lash: 0.34, flick: 0.42,
    browIn: 1.15, browOut: 4.15, browY: 12.55, browTh: 0.38, browArch: 0.34,
    mouthY: 4.65, mouthHW: 1.36,
    noseY: 6.55, noseW: 0.5, noseA: 0.65,
    blushX: 3.9, blushY: 7.0, blush: 0.3,
    droop: 0.22,
    irisColor: '#6E4636', sclera: '#F7F4EF', ink: '#2A1A20', brow: '#33242A',
    mouthIn: '#5E2130', tongue: '#D66C78', teeth: '#FCF8F2', blushColor: '#F2908A',
    screenCatch: 1, R: 10, cz: -0.006,
  },
  hair: 'june',
  body: S.BODY_JUNE,
  outfit: 'cardigan',
  handSize: 0.93,
  upper: 0.265,
  fore: 0.245,
  headScale: 1.1,
  colors: {
    skin: '#F5CAA8', skinShade: '#CC918A', skinBand: '#F6AE90',
    hair: '#3F2D35', hairShade: '#22192A', hairSpec: '#7E6070',
    inner: '#48587E', innerShade: '#2C3656',
    outer: '#E4AF5A', outerShade: '#A9704E',
    legs: '#363C5E', legsShade: '#1F233A', shoes: '#EEE9DF',
    accent: '#3D7BFF',
    chair: '#9A6448', chairShade: '#4A2E36',
  },
};

export const FELIX: CharacterSpec = {
  name: 'felix',
  head: S.HEAD_FELIX,
  face: {
    eyeX: 2.9, eyeY: 9.8, eyeHW: 1.34, eyeUp: 1.16, eyeLo: 0.76, eyeTilt: 0.03,
    iris: 1.05, pupil: 0.47, lash: 0.28, flick: 0,
    browIn: 1.05, browOut: 4.3, browY: 12.45, browTh: 0.54, browArch: 0.28,
    mouthY: 4.15, mouthHW: 1.6,
    noseY: 6.35, noseW: 0.62, noseA: 0.72,
    blushX: 4.0, blushY: 6.8, blush: 0.12,
    droop: 0,
    irisColor: '#7A5A34', sclera: '#F7F4EF', ink: '#2A1A20', brow: '#4A2C20',
    mouthIn: '#5E2130', tongue: '#D66C78', teeth: '#FCF8F2', blushColor: '#EE8F86',
    screenCatch: 0, R: 10.2, cz: -0.008,
  },
  hair: 'felix',
  body: S.BODY_FELIX,
  outfit: 'overshirt',
  handSize: 1.02,
  upper: 0.285,
  fore: 0.26,
  headScale: 1.1,
  colors: {
    skin: '#F3C6A3', skinShade: '#C88D86', skinBand: '#F5AC8E',
    hair: '#6C4532', hairShade: '#3A2522', hairSpec: '#A87A58',
    inner: '#F2ECE0', innerShade: '#ABA5BC',
    outer: '#2F8984', outerShade: '#1C5460',
    legs: '#41588C', legsShade: '#27345C', shoes: '#2C2C36',
    accent: '#E9E2D2',
    chair: '#9A6448', chairShade: '#4A2E36',
  },
};

// ---------------------------------------------------------------- tubes (sleeves, strands)
/** a swept tube whose path and radius change every pose */
export class Tube {
  readonly geo = new THREE.BufferGeometry();
  private pos: Float32Array;
  private nrm: Float32Array;
  constructor(readonly segs: number, readonly radial: number) {
    const nv = (segs + 1) * (radial + 1);
    this.pos = new Float32Array(nv * 3);
    this.nrm = new Float32Array(nv * 3);
    const uv = new Float32Array(nv * 2);
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++)
      for (let j = 0; j <= radial; j++) {
        const k = i * (radial + 1) + j;
        uv[k * 2] = i / segs;
        uv[k * 2 + 1] = j / radial;
        if (i < segs && j < radial) {
          const a = k, b = k + radial + 1, c = k + radial + 2, d = k + 1;
          idx.push(a, d, b, b, d, c);
        }
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.geo.setIndex(idx);
  }

  /** sweep along pts (segs+1 points) with radius r(s), s = 0..1; `hint` seeds the ring frame */
  sweep(pts: THREE.Vector3[], r: (s: number) => number, hint = new THREE.Vector3(0, 1, 0)) {
    const n = this.segs;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), o = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
      T.subVectors(b, a).normalize();
      if (i === 0) N.copy(hint).addScaledVector(T, -hint.dot(T));
      else N.addScaledVector(T, -N.dot(T));
      if (N.lengthSq() < 1e-8) N.set(1, 0, 0).addScaledVector(T, -T.x);
      N.normalize();
      B.crossVectors(T, N);
      const s = i / n;
      const rr = r(s);
      const dr = (r(Math.min(1, s + 0.01)) - r(Math.max(0, s - 0.01))) / (0.02 * Math.max(1e-4, pts[0].distanceTo(pts[n])));
      const tilt = Math.atan(dr);
      for (let j = 0; j <= this.radial; j++) {
        const th = (j / this.radial) * Math.PI * 2;
        o.copy(N).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
        const k = (i * (this.radial + 1) + j) * 3;
        this.pos[k] = pts[i].x + o.x * rr;
        this.pos[k + 1] = pts[i].y + o.y * rr;
        this.pos[k + 2] = pts[i].z + o.z * rr;
        const nx = o.x * Math.cos(tilt) - T.x * Math.sin(tilt);
        const ny = o.y * Math.cos(tilt) - T.y * Math.sin(tilt);
        const nz = o.z * Math.cos(tilt) - T.z * Math.sin(tilt);
        this.nrm[k] = nx;
        this.nrm[k + 1] = ny;
        this.nrm[k + 2] = nz;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
    this.geo.computeBoundingSphere();
  }
}

/** points along a smooth curve through `via`, evenly spaced by arc length, restricted to [s0, s1] */
export function curvePts(via: THREE.Vector3[], n: number, s0 = 0, s1 = 1): THREE.Vector3[] {
  const c = new THREE.CatmullRomCurve3(via, false, 'centripetal');
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) out.push(c.getPointAt(s0 + (s1 - s0) * (i / n)));
  return out;
}

/** two-bone IK: the elbow for shoulder S, wrist W, bone lengths a, b, bowing toward `pole` */
export function solveElbow(S0: THREE.Vector3, W: THREE.Vector3, a: number, b: number, pole: THREE.Vector3) {
  const d = W.clone().sub(S0);
  let L = d.length();
  const dir = d.normalize();
  L = THREE.MathUtils.clamp(L, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const x = (a * a - b * b + L * L) / (2 * L);
  const h = Math.sqrt(Math.max(a * a - x * x, 0));
  const pd = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = S0.clone().addScaledVector(dir, x).addScaledVector(pd, h);
  const wrist = S0.clone().addScaledVector(dir, L);
  return { elbow, wrist };
}

/** find the surface of an SDF along +z from z0 (for placing trims on a baked garment) */
function surfaceZ(f: (x: number, y: number, z: number) => number, x: number, y: number, z0 = 0.3) {
  let z = z0;
  for (let i = 0; i < 200; i++) {
    const d = f(x, y, z);
    if (d < 1e-4) return z;
    z -= Math.max(d * 0.8, 5e-4);
  }
  return z;
}

// ---------------------------------------------------------------- the character
export class Character {
  readonly root = new THREE.Group();
  readonly spine = new THREE.Group();
  readonly chest = new THREE.Group();
  readonly neck = new THREE.Group();
  readonly head = new THREE.Group();
  readonly handL: Hand;
  readonly handR: Hand;
  readonly faceU: FaceUniforms;
  readonly mats: Record<string, ToonMaterial> = {};
  readonly ids: Record<string, number> = {};
  private sleeves: { L: Tube; R: Tube };
  private fore?: { L: Tube; R: Tube };
  private strands: { tube: Tube; via: THREE.Vector3[]; r0: number }[] = [];
  private shoulder: { L: THREE.Vector3; R: THREE.Vector3 };
  private last: CharacterPose | null = null;

  constructor(readonly cl: ClearLine, readonly spec: CharacterSpec) {
    const L = cl.lights;
    const c = spec.colors;
    const n = spec.name;
    // ink: silhouettes heaviest on skin and hair, clothing a touch lighter
    this.ids.skin = cl.ink(`${n}-skin`, { color: '#2A1A20', width: 2.7, inner: 0.62, touch: 0.5, crease: 0.4, priority: 3 });
    this.ids.hair = cl.ink(`${n}-hair`, { color: '#22161C', width: 2.7, inner: 0.55, touch: 0.6, crease: 0.4, priority: 4 });
    this.ids.inner = cl.ink(`${n}-inner`, { color: '#2A1E28', width: 2.4, inner: 0.6, touch: 0.55, crease: 0.4, priority: 1 });
    this.ids.outer = cl.ink(`${n}-outer`, { color: '#2A1E26', width: 2.5, inner: 0.6, touch: 0.55, crease: 0.42, priority: 2 });
    this.ids.legs = cl.ink(`${n}-legs`, { color: '#1E1C2C', width: 2.2, inner: 0.6, touch: 0.5, priority: 1 });
    this.ids.chair = cl.ink(`${n}-chair`, { color: '#262A40', width: 2.0, inner: 0.6, touch: 0.5, priority: 0 });
    this.ids.collar = cl.ink(`${n}-collar`, { color: '#2A1E26', width: 2.2, inner: 0.6, touch: 0.5, crease: 0.42, priority: 2 });
    this.ids.acc = cl.ink(`${n}-acc`, { color: '#22161C', width: 1.8, inner: 0.6, touch: 0.5, priority: 5 });

    this.faceU = faceUniforms(spec.face);
    const skinO = { base: c.skin, shade: c.skinShade, rim: 0.9, rimTh: 0.5, wrap: 0.3 };
    this.mats.face = toon(L, {
      ...skinO,
      id: this.ids.skin,
      face: this.faceU,
      // the face takes no cast shadows: a nose's own shadow reads as a smudge on a cartoon face
      shadows: false,
      smoothNormal: { c: C(0, 0.11, -0.005), r: C(0.08, 0.11, 0.095), amt: 0.95 },
    });
    this.mats.skin = toon(L, { ...skinO, id: this.ids.skin });
    this.mats.skinDS = toon(L, { ...skinO, id: this.ids.skin, side: THREE.DoubleSide });
    this.mats.hair = toon(L, { base: c.hair, shade: c.hairShade, id: this.ids.hair, rim: 1, rimTh: 0.45, lap: 0, wrap: 0.2, frag: HAIR_FRAG(spec.hair), uniforms: { uSheen: { value: new THREE.Color().setHex(parseInt(c.hairSpec.slice(1), 16), THREE.LinearSRGBColorSpace) } } });
    this.mats.strand = toon(L, { base: c.hair, shade: c.hairShade, id: this.ids.hair, rim: 0.6, rimTh: 0.5, lap: 0, wrap: 0.2 });
    // clothes take no cast shadows: hair tips and arms throw spiky shapes on curved cloth; the
    // neck, hands, table and floor still do (the shapes that sell contact)
    this.mats.inner = toon(L, { base: c.inner, shade: c.innerShade, id: this.ids.inner, rim: 0.7, wrap: 0.25, lap: 0, shadows: false });
    this.mats.outer = toon(L, { base: c.outer, shade: c.outerShade, id: this.ids.outer, rim: 0.8, side: THREE.DoubleSide, wrap: 0.25, lap: 0, shadows: false, frag: KNIT_FRAG(spec.outfit === 'cardigan', false) });
    // sleeves are re-swept every pose and bend hard at the elbow: no cast shadows on them (they streak)
    this.mats.sleeve = toon(L, { base: c.outer, shade: c.outerShade, id: this.ids.outer, rim: 0.8, side: THREE.DoubleSide, wrap: 0.25, lap: 0, shadows: false, defines: { NO_BACK_DARK: 1 }, frag: KNIT_FRAG(spec.outfit === 'cardigan', true) });
    this.mats.collar = toon(L, { base: spec.outfit === 'cardigan' ? '#EDBE6C' : c.outer, shade: spec.outfit === 'cardigan' ? '#B07A52' : c.outerShade, id: this.ids.collar, rim: 0.8, wrap: 0.3, lap: 0, shadows: false, frag: spec.outfit === 'cardigan' ? KNIT_FRAG(true, true) : '' });
    this.mats.legs = toon(L, { base: c.legs, shade: c.legsShade, id: this.ids.legs, rim: 0.6, wrap: 0.2, lap: 0 });
    this.mats.shoes = toon(L, { base: c.shoes, shade: spec.outfit === 'cardigan' ? '#8E93AE' : '#17171F', id: this.ids.legs, rim: 0.5, lap: 0 });
    this.mats.chair = toon(L, { base: c.chair, shade: c.chairShade, id: this.ids.chair, rim: 0.5, spec: 0.5, specSize: 0.015, lap: 0 });
    this.mats.chairLeg = toon(L, { base: '#2A2A34', shade: '#15151E', id: this.ids.chair, rim: 0.4 });
    this.mats.accent = toon(L, { base: c.accent, id: this.ids.acc, rim: 0.6 });
    this.mats.gold = toon(L, { base: '#F2C66A', shade: '#8A6A4A', id: this.ids.acc, spec: 1, specSize: 0.08 });

    // ---- hierarchy
    const B = spec.body;
    this.root.name = n;
    this.root.add(this.spine);
    this.spine.position.set(0, 0.1, -0.01);
    this.spine.add(this.chest);
    this.chest.position.set(0, -0.1, 0.01);
    this.spine.add(this.neck);
    this.neck.position.set(0, B.shoulderY + 0.012 - 0.1, -0.012);
    this.neck.add(this.head);
    this.head.position.set(0, 0.05, 0.01);
    this.head.scale.setScalar(spec.headScale);

    // ---- sculpts
    const headGeo = S.bakeHead(spec.head);
    this.head.add(new THREE.Mesh(headGeo, this.mats.face));
    const hairF = spec.hair === 'june' ? S.hairJuneSDF() : S.hairFelixSDF();
    this.head.add(new THREE.Mesh(S.bakeHair(hairF), this.mats.hair));
    const neckGeo = S.bake((x, y, z) => S.rcone(x, y, z, [0, -0.04, -0.004], [0, 0.06, 0.0], B.neckR * 1.15, B.neckR * 1.06), [-0.07, -0.1, -0.07], [0.07, 0.12, 0.07], 0.003);
    this.neck.add(new THREE.Mesh(neckGeo, this.mats.skin));

    const bodyF = S.bodySDF(B);
    this.chest.add(new THREE.Mesh(S.bakeBody(bodyF), this.mats.inner));
    let garF: (x: number, y: number, z: number) => number;
    if (spec.outfit === 'cardigan') {
      garF = S.garmentSDF(B, { loft: 0.017, open: 0.048, openFlare: 0.035, neck: 0.082 });
    } else {
      garF = S.garmentSDF(B, { loft: 0.012, open: 0.05, openFlare: 0.02, neck: 0.08, drape: 0.006 });
    }
    this.chest.add(new THREE.Mesh(S.bakeBody(garF, 0.0034), this.mats.outer));
    this.buildTrims(garF);
    this.root.add(new THREE.Mesh(S.bakeLegs(S.legsSDF()), this.mats.legs));
    this.root.add(new THREE.Mesh(S.bakeLegs(S.shoesSDF(), 0.004), this.mats.shoes));
    // chair: a shell on four splayed legs
    const chair = new THREE.Mesh(S.bakeChair(), this.mats.chair);
    chair.position.set(0, -0.012, -0.02);
    this.root.add(chair);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 0.47, 12), this.mats.chairLeg);
      leg.position.set(lx * 0.17, -0.25, lz * 0.16 - 0.02);
      leg.rotation.set(lz * 0.08, 0, -lx * 0.08);
      this.root.add(leg);
    }
    // hair extras
    if (spec.hair === 'june') {
      const scr = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0105, 12, 32), this.mats.accent);
      scr.position.set(0, 0.197, -0.064);
      scr.rotation.set(-0.95, 0, 0);
      this.head.add(scr);
      // loose strands at the temples
      const strands: [THREE.Vector3[], number][] = [
        [[C(0.062, 0.156, 0.05), C(0.079, 0.13, 0.058), C(0.08, 0.104, 0.062), C(0.072, 0.082, 0.06)], 0.0052],
        [[C(-0.064, 0.154, 0.052), C(-0.08, 0.126, 0.058), C(-0.079, 0.1, 0.06)], 0.0046],
      ];
      for (const [via, r0] of strands) {
        const tube = new Tube(18, 8);
        this.head.add(new THREE.Mesh(tube.geo, this.mats.strand));
        this.strands.push({ tube, via, r0 });
      }
      for (const sx of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 10, 8), this.mats.gold);
        e.position.set(sx * 0.085, 0.079, -0.016);
        this.head.add(e);
      }
    }
    // ---- arms and hands
    this.sleeves = { L: new Tube(36, 18), R: new Tube(36, 18) };
    const sleeveMat = this.mats.sleeve;
    const sl = [new THREE.Mesh(this.sleeves.L.geo, sleeveMat), new THREE.Mesh(this.sleeves.R.geo, sleeveMat)];
    cl.world.add(...sl);
    // arms cast no shadows: on curved cloth an arm's shadow reads as drips, not form
    cl.noCast(...sl);
    if (spec.outfit === 'overshirt') {
      this.fore = { L: new Tube(20, 16), R: new Tube(20, 16) };
      const fa = [new THREE.Mesh(this.fore.L.geo, this.mats.skinDS), new THREE.Mesh(this.fore.R.geo, this.mats.skinDS)];
      cl.world.add(...fa);
      cl.noCast(...fa);
    }
    const palm = S.bakePalm();
    this.handL = new Hand(this.mats.skin, palm, 'L', spec.handSize);
    this.handR = new Hand(this.mats.skin, palm, 'R', spec.handSize);
    cl.world.add(this.handL.group, this.handR.group);
    const sx = B.shoulder + 0.008;
    this.shoulder = { L: C(sx, B.shoulderY - 0.04 - 0.1, -0.008), R: C(-sx, B.shoulderY - 0.04 - 0.1, -0.008) };
    cl.world.add(this.root);
    for (const s of this.strands) s.tube.sweep(curvePts(s.via, s.tube.segs), (u) => s.r0 * (1 - 0.8 * u) * Math.min(1, u * 8 + 0.4));
  }

  /** collar, placket, buttons: trims laid on the baked garment */
  private buildTrims(garF: (x: number, y: number, z: number) => number) {
    const B = this.spec.body;
    const cardigan = this.spec.outfit === 'cardigan';
    const open = cardigan ? 0.048 : 0.05;
    const flare = cardigan ? 0.035 : 0.02;
    const edge = (y: number) => open + flare * THREE.MathUtils.clamp((0.42 - y) / 0.4, 0, 1);
    const side = (sx: number) => {
      const pts: THREE.Vector3[] = [];
      for (const y of [0.03, 0.12, 0.22, 0.31, 0.38]) {
        const x = sx * (edge(y) + 0.004);
        pts.push(C(x, y, surfaceZ(garF, x, y) - (cardigan ? 0.002 : 0.004)));
      }
      return pts;
    };
    // up the left edge, round the back of the neck, down the right
    const ny = B.shoulderY;
    const neckRing = (a: number, rad: number, yy: number) => C(Math.sin(a) * rad, yy, Math.cos(a) * rad - 0.012);
    const L = side(1);
    const R = side(-1).reverse();
    // the band sits on the neckline (garmentSDF carves the neck hole at 0.08–0.082)
    const nr = cardigan ? B.neckR + 0.03 : 0.084;
    const via = [
      ...L,
      neckRing(0.55, nr + 0.006, ny - 0.03),
      neckRing(1.45, nr + 0.004, ny - 0.004),
      neckRing(Math.PI, nr, ny + 0.01),
      neckRing(-1.45, nr + 0.004, ny - 0.004),
      neckRing(-0.55, nr + 0.006, ny - 0.03),
      ...R,
    ];
    const tube = new Tube(120, 14);
    const pts = curvePts(via, 120);
    if (cardigan) {
      // the shawl collar and button band: a thick knit roll, fullest round the neck
      tube.sweep(pts, (s) => {
        const neck = Math.exp(-Math.pow((s - 0.5) / 0.22, 2));
        return 0.013 + 0.008 * neck;
      }, C(0, 0, 1));
    } else {
      // a shirt collar band and placket: slim round the neck, flatter down the front
      tube.sweep(pts, (s) => {
        const neck = Math.exp(-Math.pow((s - 0.5) / 0.2, 2));
        return 0.0075 + 0.0085 * neck;
      }, C(0, 0, 1));
    }
    const m = new THREE.Mesh(tube.geo, this.mats.collar);
    this.chest.add(m);
    if (!cardigan) {
      // the T-shirt's crew neck, and buttons down his right placket
      const rib = new THREE.Mesh(new THREE.TorusGeometry(B.neckR + 0.012, 0.0055, 10, 40), this.mats.inner);
      rib.position.set(0, ny + 0.004, -0.008);
      rib.rotation.set(Math.PI / 2 + 0.32, 0, 0);
      this.chest.add(rib);
      for (const y of [0.1, 0.2, 0.3]) {
        const x = -(edge(y) + 0.012);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 14), this.mats.chairLeg);
        b.position.set(x, y, surfaceZ(garF, x, y) + 0.001);
        b.rotation.set(Math.PI / 2, 0, 0);
        this.chest.add(b);
      }
    }
  }

  /** world position of a shoulder joint (after the spine is posed) */
  shoulderWorld(side: 'L' | 'R') {
    return this.shoulder[side].clone().applyMatrix4(this.spine.matrixWorld);
  }

  /** world position of the eyes' midpoint */
  eyesWorld() {
    return C(0, this.spec.face.eyeY * 0.01, 0.09).applyMatrix4(this.head.matrixWorld);
  }

  headWorld() {
    return C(0, 0.11, 0.0).applyMatrix4(this.head.matrixWorld);
  }

  pose(p: CharacterPose) {
    this.last = p;
    // spine and breath
    this.spine.rotation.set(p.spine.pitch, p.spine.yaw, -p.spine.roll, 'YXZ');
    const b = p.breathe;
    this.chest.scale.set(1 + 0.004 * b, 1 + 0.006 * b, 1 + 0.014 * b);
    this.neck.position.y = this.spec.body.shoulderY + 0.012 - 0.1 + 0.003 * b;
    this.root.updateMatrixWorld(true);
    // head: aim toward the look target by headFollow, then the extra turn
    const hw = new THREE.Vector3().setFromMatrixPosition(this.head.matrixWorld);
    const toT = p.look.clone().sub(hw);
    const inv = new THREE.Matrix4().copy(this.neck.matrixWorld).invert();
    const dl = toT.clone().transformDirection(inv);
    const yaw = Math.atan2(dl.x, dl.z);
    const pitch = -Math.atan2(dl.y, Math.hypot(dl.x, dl.z));
    const f = p.headFollow;
    this.head.rotation.set(pitch * f * 0.8 + p.head.pitch, yaw * f + p.head.yaw, p.head.roll, 'YXZ');
    this.head.updateMatrixWorld(true);
    // eyes
    const face = { ...p.face };
    if (!p.lookManual) {
      const ew = this.eyesWorld();
      const de = p.look.clone().sub(ew).transformDirection(new THREE.Matrix4().copy(this.head.matrixWorld).invert());
      const ey = Math.atan2(de.x, de.z);
      const ep = Math.atan2(de.y, Math.hypot(de.x, de.z));
      face.lookX = THREE.MathUtils.clamp(ey / 0.55, -1, 1);
      face.lookY = THREE.MathUtils.clamp(ep / 0.45, -1, 1);
    }
    applyFace(this.faceU, this.spec.face, face);
    // strands: a little sway with the head's roll/turn
    // arms
    this.arm('L', p.armL);
    this.arm('R', p.armR);
  }

  private arm(side: 'L' | 'R', a: ArmPose) {
    const sp = this.spec;
    const Sh = this.shoulderWorld(side);
    const { elbow, wrist } = solveElbow(Sh, a.wrist, sp.upper, sp.fore, a.pole);
    // the sleeve starts inside the body, toward its centre
    const inward = C(side === 'L' ? -1 : 1, 0.25, 0).transformDirection(this.spine.matrixWorld);
    const S0 = Sh.clone().addScaledVector(inward, 0.09);
    const fdir = wrist.clone().sub(elbow).normalize();
    const W1 = wrist.clone().addScaledVector(fdir, 0.012);
    const via = [S0, Sh, Sh.clone().lerp(elbow, 0.62), elbow, elbow.clone().lerp(W1, 0.32), W1];
    const hint = a.pole.clone();
    const hand = side === 'L' ? this.handL : this.handR;
    if (sp.outfit === 'cardigan') {
      const pts = curvePts(via, this.sleeves[side].segs);
      this.sleeves[side].sweep(pts, (s) => {
        const base = THREE.MathUtils.lerp(0.03, 0.06, THREE.MathUtils.smoothstep(s, 0.12, 0.24)) - 0.02 * s;
        const cuff = Math.exp(-Math.pow((s - 0.935) / 0.035, 2)) * 0.007;
        const end = s > 0.975 ? (s - 0.975) * -0.25 : 0;
        return base + cuff + end;
      }, hint);
    } else {
      const pts = curvePts(via, this.sleeves[side].segs, 0, 0.6);
      this.sleeves[side].sweep(pts, (s) => {
        const base = THREE.MathUtils.lerp(0.028, 0.058, THREE.MathUtils.smoothstep(s, 0.2, 0.36)) - 0.012 * s;
        const cuff = Math.exp(-Math.pow((s - 0.9) / 0.07, 2)) * 0.008;
        return base + cuff;
      }, hint);
      const fp = curvePts(via, this.fore!.L.segs, 0.52, 1);
      this.fore![side].sweep(fp, (s) => 0.035 - 0.009 * s + 0.003 * Math.exp(-Math.pow((s - 0.2) / 0.15, 2)), hint);
    }
    hand.shape(a.hand);
    hand.place(wrist, a.fwd, a.back);
  }
}

/** a subtle knit: vertical ribs on the cardigan (around the sleeve on tubes); nothing on the shirt */
function KNIT_FRAG(cardigan: boolean, tube: boolean) {
  if (!cardigan) return '';
  const coord = tube ? 'vUv.y * 22.0' : 'vL.x * 62.0';
  return /* glsl */ `
  {
    float rib = abs(fract(${coord}) - 0.5);
    float k = smoothstep(0.3, 0.48, rib) * 0.06;
    base *= 1.0 - k; shade *= 1.0 - k * 0.7;
  }`;
}

/** hair: a sheen band round the crown (lit side only: it lives in `base`), a few strand lines along the flow */
function HAIR_FRAG(kind: 'june' | 'felix') {
  const axis = kind === 'june' ? 'vec3(0.0, 0.216, -0.084)' : 'vec3(0.0, 0.17, -0.09)';
  return /* glsl */ `
  {
    // sheen: a band at a fixed height on the cap with a toothed lower edge (strand tips)
    vec3 c0 = vec3(0.0, 0.14, -0.01);
    vec3 dn = normalize(vL - c0);
    float lat = dn.y;
    float th = atan(dn.x, dn.z);
    float teeth = 0.035 * abs(sin(th * 16.0)) + 0.015 * sin(th * 37.0);
    float w = fwidth(lat) * 0.8;
    float band = smoothstep(0.74 - teeth * 0.7 - w, 0.74 - teeth * 0.7 + w, lat) * (1.0 - smoothstep(0.9 - w, 0.9 + w, lat)) * smoothstep(-0.2, 0.25, dn.z);
    base = mix(base, uSheen, band * 0.75);
    vec3 a = ${axis};
    vec3 d = vL - a;
    float ang = atan(d.x, d.y);
    float r = length(d);
    float n = ang * 11.0;
    float id = floor(n);
    float h = fract(sin(id * 91.3) * 437.1);
    float line = abs(fract(n) - 0.5);
    float lw = fwidth(n) * 0.9;
    float on = (1.0 - smoothstep(0.03 - lw, 0.03 + lw, line)) * step(0.5, h);
    on *= smoothstep(0.05, 0.075, r) * (1.0 - smoothstep(0.09 + 0.05 * h, 0.12 + 0.05 * h, r));
    inkC = mix(inkC, shade * 0.5, on);
    inkA = max(inkA, on * 0.5);
  }`;
}

export { restFace, HAND };
