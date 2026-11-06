import { fitText, drawFitted } from '../../../kit/fit.ts';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, hash, easeOutBack, spring } from '../../../kit/anim.ts';
import { tryModel, fitHeight, bounds, type ModelInstance } from '../../../kit/models.ts';
import { canvas, texture, inkText, font, laidPaper, paperTone } from '../../../heroes/hc-art.ts';
import { officeMat, restyle, brassMat } from '../../../heroes/hc-office.ts';
import { makeThing, type ItemId, type Thing } from '../../../heroes/hc-cabinet.ts';
import { HC } from '../palette.ts';
import { V3 } from '../copy.ts';

/**
 * THE PETS (v3, builder B): living miniatures and props for the Theatre of
 * Proofs, in theatre-stage units (metres; dogs ~0.08 tall). Every pose is a
 * pure function of its params.
 *
 *  - Animal: a real model (cat / wolf / labrador) restyled into the film's
 *    light, with procedural touches on its idle clip: tail wag, head low (a
 *    prowl), sunk into a cushion (a curled-up loaf), a spin (the toy
 *    theatre's transformation trick).
 *  - ClockworkHound: the labrador remade in polished brass and cream enamel,
 *    seams and rivets, a wind-up key turning on its back, standing on a
 *    wheeled pull-toy base.
 *  - Cushion, Couch (a parlour chesterfield in velvet), Pawprints (muddy prints
 *    appearing along a path), FlownCard (a painted notice flown in on
 *    strings), SoldTag (a paper tag that flips over to SOLD), Podium (three
 *    show blocks, blue-lit things the machine would rather have, rosettes).
 */

// ---------------------------------------------------------------- animals
export type AnimalId = 'cat' | 'wolf' | 'labrador';

/** bone names per model (the cat's rig is a different family) */
const TAIL: Record<AnimalId, string[]> = {
  cat: ['Wolf_Tail_01_02SHJnt', 'Wolf_Tail_01_03SHJnt', 'Wolf_Tail_01_04SHJnt', 'Wolf_Tail_01_05SHJnt'],
  wolf: ['Tail1_38', 'Tail2_37', 'Tail3_36', 'Tail4_35', 'Tail5_34'],
  labrador: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5'],
};
const NECK: Record<AnimalId, string[]> = {
  cat: ['Wolf_Neck_01SHJnt', 'Wolf_Neck_02SHJnt'],
  wolf: ['Neck1_13', 'Neck2_12', 'Neck3_11'],
  labrador: ['Neck1', 'Neck2', 'Neck3'],
};

/**
 * THE GAIT (the polish pass, mv-07): the three models only carry idle clips, so an animal moved across the
 * stage slid on still feet. A procedural walk swings each leg's upper bone about the animal's sideways axis
 * and lifts the lower bone on the swing, driven by the DISTANCE travelled (so a planted paw stays put and the
 * cadence follows the speed: it slows to a stop with the animal). Legs: [upper, lower] per leg, front L, front
 * R, hind L, hind R (names as the loader gives them: dots dropped).
 */
const LEGS: Record<AnimalId, [string, string][]> = {
  cat: [
    ['Wolf_l_FrontLeg_HipSHJnt', 'Wolf_l_FrontLeg_KneeSHJnt'],
    ['Wolf_r_FrontLeg_HipSHJnt', 'Wolf_r_FrontLeg_KneeSHJnt'],
    ['Wolf_l_HindLeg_HipSHJnt', 'Wolf_l_HindLeg_Knee1SHJnt'],
    ['Wolf_r_HindLeg_HipSHJnt', 'Wolf_r_HindLeg_Knee1SHJnt'],
  ],
  wolf: [
    ['FrontUpperLegL_16', 'FrontLowerLegL_15'],
    ['FrontUpperLegR_19', 'FrontLowerLegR_18'],
    ['BackLegL_25', 'BackUpperLegL_24'],
    ['BackLegR_29', 'BackUpperLegR_28'],
  ],
  labrador: [
    ['FrontUpperLegL', 'FrontLowerLegL'],
    ['FrontUpperLegR', 'FrontLowerLegR'],
    ['BackLegL', 'BackUpperLegL'],
    ['BackLegR', 'BackUpperLegR'],
  ],
};
/**
 * walk: a lateral-sequence walk (hind L, fore L, hind R, fore R a quarter apart), stance share `duty`, the hip's
 * swing ±`swing` rad, the lower leg's lift `lift` rad mid-swing, one full cycle per `stride` × the animal's height.
 * bound: the cat's dash (fores together, hinds together), longer strides, the body arcing `arc` × height.
 * `sign` flips the swing if a rig's sideways axis points the other way.
 */
export const GAIT = {
  walk: { phase: [0.25, 0.75, 0, 0.5], duty: 0.62, swing: 0.42, lift: 0.7, stride: 0.66, arc: 0.012 },
  bound: { phase: [0.0, 0.06, 0.5, 0.56], duty: 0.35, swing: 0.62, lift: 0.9, stride: 2.4, arc: 0.14 },
  sign: { cat: 1, wolf: 1, labrador: 1 } as Record<AnimalId, number>,
};
const _ax = new THREE.Vector3();
const _pq = new THREE.Quaternion();
const _rq = new THREE.Quaternion();
/** rotate a bone about a WORLD axis (its parent's world rotation taken out) */
function rotWorld(b: THREE.Object3D, axisWorld: THREE.Vector3, ang: number) {
  if (!b.parent || Math.abs(ang) < 1e-6) return;
  b.parent.getWorldQuaternion(_pq);
  _ax.copy(axisWorld).applyQuaternion(_pq.invert()).normalize();
  b.quaternion.premultiply(_rq.setFromAxisAngle(_ax, ang));
}

export interface AnimalPose {
  t: number;
  /** clip time (s) */
  clip?: number;
  /** tail wag amount (rad) and speed (Hz) */
  wag?: number;
  wagHz?: number;
  /** head lowered (rad; negative raises) */
  headDown?: number;
  /** head turned toward the camera (rad, about the neck's sideways axis) */
  headTurn?: number;
  /** tail curled sideways round the body (rad per bone) */
  curl?: number;
  /** the procedural gait (GAIT): distance travelled along the animal's facing (m), how much (0..1), walk or bound */
  gait?: { dist: number; amount?: number; kind?: 'walk' | 'bound' };
}

export class Animal {
  readonly group = new THREE.Group();
  readonly inner = new THREE.Group();
  inst: ModelInstance | null = null;
  readonly height: number;
  constructor(readonly id: AnimalId, height: number) {
    this.height = height;
    this.group.add(this.inner);
  }
  async load(cin: Cinema, o: { env?: number; rough?: number } = {}) {
    const m = await tryModel(this.id);
    if (!m) return this;
    const i = m.instance();
    fitHeight(i.root, this.height);
    restyle(i.root, cin, { env: o.env ?? 0.18, rough: o.rough ?? 0.55, clone: true });
    this.inner.add(i.root);
    // the models face +z: turn them to face +x (stage right) by default; callers set group.rotation.y
    this.inner.rotation.y = Math.PI / 2;
    this.inst = i;
    return this;
  }
  private mudU = { uMud: { value: 0 }, uMudY: { value: 0 }, uMudBand: { value: 1 } };
  /** darken the legs with wet mud up to `height` (fraction of the animal's height); set amount per frame with mud() */
  enableMud(height = 0.2) {
    const i = this.inst;
    if (!i) return;
    i.root.updateMatrixWorld(true);
    const s = i.root.scale.x;
    const b = bounds(i.root);
    const natH = (b.max.y - b.min.y) / s;
    this.mudU.uMudY.value = b.min.y / s + natH * height;
    this.mudU.uMudBand.value = natH * 0.05;
    const u = this.mudU;
    i.root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      const mat = me.material as THREE.MeshStandardMaterial;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vMudY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMudY = position.y;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vMudY; uniform float uMud, uMudY, uMudBand; float mudK;')
          .replace('#include <color_fragment>', '#include <color_fragment>\nmudK = uMud * smoothstep(uMudY + uMudBand, uMudY - uMudBand, vMudY);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11, 0.06, 0.025), mudK);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.6, mudK);');
      };
      mat.customProgramCacheKey = () => 'hc-b-mud';
      mat.needsUpdate = true;
    });
  }
  mud(amount: number) {
    this.mudU.uMud.value = clamp01(amount);
  }

  pose(p: AnimalPose) {
    const i = this.inst;
    if (!i) return;
    i.pose(0, p.clip ?? p.t);
    const tail = TAIL[this.id];
    const wag = p.wag ?? 0;
    const hz = p.wagHz ?? 3;
    tail.forEach((b, k) => {
      const bone = i.bone(b);
      if (!bone) return;
      bone.rotation.y += wag * Math.sin(p.t * hz * Math.PI * 2 - k * 0.7) * (0.6 + k * 0.15) + (p.curl ?? 0);
    });
    NECK[this.id].forEach((b) => {
      const bone = i.bone(b);
      if (!bone) return;
      bone.rotation.x -= (p.headDown ?? 0) / NECK[this.id].length;
      bone.rotation.y += (p.headTurn ?? 0) / NECK[this.id].length;
    });
    this.inner.position.y = 0;
    if (p.gait && (p.gait.amount ?? 1) > 0.001) this.walk(p.gait.dist, p.gait.amount ?? 1, p.gait.kind ?? 'walk');
  }

  /** the procedural gait (see GAIT): call after the clip's pose; it rotates the leg bones about the sideways axis */
  private walk(dist: number, amt: number, kind: 'walk' | 'bound') {
    const i = this.inst;
    if (!i) return;
    const G = GAIT[kind];
    const sgn = GAIT.sign[this.id];
    this.group.updateMatrixWorld(true);
    // the animal faces the group's +x (load() turns the model): its sideways axis is the group's +z
    const lat = new THREE.Vector3(0, 0, 1).transformDirection(this.group.matrixWorld);
    const phi = dist / (G.stride * this.height);
    const frac = (x: number) => x - Math.floor(x);
    const sm = (u: number) => u * u * (3 - 2 * u);
    LEGS[this.id].forEach(([up, lo], k) => {
      const ub = i.bone(up) ?? i.bone(up.replace(/([LR])(_\d+)?$/, '.$1$2'));
      const lb = i.bone(lo) ?? i.bone(lo.replace(/([LR])(_\d+)?$/, '.$1$2'));
      const p = frac(phi + G.phase[k]);
      let hip: number;
      let knee = 0;
      if (p < G.duty) hip = G.swing * (1 - 2 * (p / G.duty));
      else {
        const u = (p - G.duty) / (1 - G.duty);
        hip = G.swing * (-1 + 2 * sm(u));
        knee = Math.sin(Math.PI * u) * G.lift;
      }
      if (ub) rotWorld(ub, lat, sgn * hip * amt);
      // the fore paw folds back as it lifts, the hind paw tucks forward under the body
      if (lb) rotWorld(lb, lat, sgn * (k < 2 ? -1 : 1) * knee * amt);
    });
    // the body rises and falls with the steps (the bound: one arc per stride)
    const arc = kind === 'bound' ? Math.sin(Math.PI * frac(phi)) : Math.abs(Math.sin(2 * Math.PI * phi));
    this.inner.position.y = G.arc * this.height * arc * amt;
  }
}

// ---------------------------------------------------------------- the clockwork hound
/** brass and cream enamel panels with dark seams and rivets, from the bind-pose position (model units) */
function clockworkMaterial(cin: Cinema, freq: number, yBelly: number, yBack: number) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(HC.brass), metalness: 1, roughness: 0.24, envMap: cin.envMap, envMapIntensity: 0.65 });
  const u = { uFreq: { value: freq }, uBelly: { value: yBelly }, uBack: { value: yBack } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform float uFreq, uBelly, uBack; float enamelK; float seamK;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float z = vObj.z * uFreq;
          float idx = floor(z);
          float f = fract(z);
          float seamZ = 1.0 - smoothstep(0.0, 0.06, f) * smoothstep(1.0, 0.94, f);
          float flank = smoothstep(uBelly, uBelly + 0.02 / uFreq, vObj.y) * smoothstep(uBack, uBack - 0.02 / uFreq, vObj.y);
          float seamY = (1.0 - smoothstep(0.0, 0.03 / uFreq, abs(vObj.y - uBelly))) + (1.0 - smoothstep(0.0, 0.03 / uFreq, abs(vObj.y - uBack)));
          enamelK = flank * step(0.5, mod(idx, 2.0));
          seamK = clamp(max(seamZ * flank, seamY * 0.8), 0.0, 1.0);
          // rivets along the seams
          vec2 rv = vec2(f, vObj.y * uFreq * 2.0);
          float riv = 1.0 - smoothstep(0.05, 0.09, length(vec2(min(f, 1.0 - f) * 3.0, fract(vObj.y * uFreq * 1.5) - 0.5) ));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.16, 0.11), enamelK);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.045, 0.03), seamK);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.8, 0.45), riv * flank * 0.8);
        }`,
      )
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, enamelK);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.18, enamelK); roughnessFactor = mix(roughnessFactor, 0.6, seamK);');
  };
  m.customProgramCacheKey = () => 'hc-b-clockwork';
  return m;
}

export class ClockworkHound {
  readonly group = new THREE.Group();
  readonly dog: Animal;
  private key = new THREE.Group();
  private wheels: THREE.Mesh[] = [];
  readonly baseH = 0.014;
  private wheelR = 0.008;
  readonly length: number;

  constructor(height: number) {
    this.dog = new Animal('labrador', height);
    this.length = height * 1.3;
  }

  async load(cin: Cinema) {
    await this.dog.load(cin);
    const i = this.dog.inst;
    const h = this.dog.height;
    if (i) {
      // native bounds (model units) for the panel pattern
      i.root.updateMatrixWorld(true);
      const s = i.root.scale.x;
      const b = bounds(i.root);
      const natH = (b.max.y - b.min.y) / s;
      const y0 = b.min.y / s;
      const mat = clockworkMaterial(cin, 7.5 / natH, y0 + natH * 0.42, y0 + natH * 0.7);
      i.root.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh) me.material = mat;
      });
    }
    // the pull-toy base: a mahogany plank on four spoked brass wheels
    const L = h * 1.35, W = h * 0.55;
    const wood = officeMat(cin, { color: new THREE.Color('#3b1a0c'), roughness: 0.35, env: 0.2 });
    const plank = new THREE.Mesh(new RoundedBoxGeometry(L, this.baseH * 0.55, W, 3, this.baseH * 0.15), wood);
    plank.position.y = this.wheelR + this.baseH * 0.2;
    const brass = brassMat(cin);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const wh = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.TorusGeometry(this.wheelR * 0.85, this.wheelR * 0.16, 10, 28), brass);
        wh.add(rim);
        for (let k = 0; k < 6; k++) {
          const sp = new THREE.Mesh(new THREE.CylinderGeometry(this.wheelR * 0.06, this.wheelR * 0.06, this.wheelR * 1.7, 6), brass);
          sp.rotation.z = (k / 6) * Math.PI;
          wh.add(sp);
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(this.wheelR * 0.22, this.wheelR * 0.22, this.wheelR * 0.4, 12), brass);
        hub.rotation.x = Math.PI / 2;
        wh.add(hub);
        wh.position.set(sx * L * 0.36, this.wheelR, sz * (W / 2 + this.wheelR * 0.2));
        this.group.add(wh);
        this.wheels.push(wh as unknown as THREE.Mesh);
      }
    this.group.add(plank);
    // the dog stands on the plank
    this.dog.group.position.y = plank.position.y + this.baseH * 0.28;
    this.group.add(this.dog.group);
    // the wind-up key on its back: a shaft and a two-lobed bow
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.025, h * 0.025, h * 0.18, 10), brass);
    shaft.position.y = h * 0.09;
    const bow = new THREE.Group();
    for (const s of [-1, 1]) {
      const lobe = new THREE.Mesh(new THREE.TorusGeometry(h * 0.075, h * 0.022, 10, 24), brass);
      lobe.position.set(s * h * 0.08, 0, 0);
      bow.add(lobe);
    }
    bow.position.y = h * 0.2;
    this.key.add(shaft, bow);
    this.key.position.set(-h * 0.12, this.dog.group.position.y + h * 0.82, 0);
    this.group.add(this.key);
    this.group.traverse((o) => {
      const me = o as THREE.Mesh;
      if (me.isMesh) me.castShadow = me.receiveShadow = true;
    });
    return this;
  }

  /** roll = distance rolled (m, turns the wheels); t: clip and key time */
  pose(t: number, roll: number, o: { wag?: number; headTurn?: number; run?: number } = {}) {
    // stiff clockwork: the idle clip held, the head ticking in steps, the tail metronome-wagging
    const tick = Math.floor(t * 4) / 4;
    this.dog.pose({ t, clip: 2.0, wag: o.wag ?? 0.35, wagHz: 2, headDown: 0.06 * Math.sin(tick * 3), headTurn: o.headTurn ?? 0 });
    for (const w of this.wheels) w.rotation.z = -roll / this.wheelR;
    this.key.rotation.y = t * 2.2 * (o.run ?? 1);
  }
}

// ---------------------------------------------------------------- velvet
function velvet(cin: Cinema, color: string, sheen: string) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen), envMap: cin.envMap, envMapIntensity: 0.08 });
  return m;
}

/** puff the top of a box geometry (a cushion's dome) */
function puff(g: THREE.BufferGeometry, w: number, d: number, top: number, amt: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = clamp01(1 - Math.pow((2 * x) / w, 2)) * clamp01(1 - Math.pow((2 * z) / d, 2));
    if (y > top * 0.2) p.setY(i, y + amt * k);
    else if (y < -top * 0.2) p.setY(i, y - amt * 0.3 * k);
  }
  g.computeVertexNormals();
  return g;
}

export class Cushion {
  readonly group = new THREE.Group();
  readonly top: number;
  constructor(cin: Cinema, w = 0.12, d = 0.1, h = 0.022) {
    const g = puff(new RoundedBoxGeometry(w, h, d, 6, h * 0.45), w, d, h / 2, h * 0.45);
    const body = new THREE.Mesh(g, velvet(cin, '#6e1218', '#e07070'));
    body.position.y = h / 2 + h * 0.15;
    body.castShadow = body.receiveShadow = true;
    // a gilt cord round the edge and tassels at the corners
    const brass = brassMat(cin);
    const cord = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 64), brass);
    cord.scale.set(w * 0.5, d * 0.5, h * 0.2);
    cord.rotation.x = Math.PI / 2;
    cord.position.y = body.position.y;
    this.group.add(body, cord);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const tas = new THREE.Mesh(new THREE.ConeGeometry(h * 0.18, h * 0.6, 10), brass);
        tas.position.set((sx * w) / 2, body.position.y - h * 0.15, (sz * d) / 2);
        this.group.add(tas);
      }
    this.top = body.position.y + h / 2 + h * 0.45;
  }
}

export class Couch {
  readonly group = new THREE.Group();
  /** seat top height and the seat's extent (local x) */
  readonly seatY: number;
  readonly seatW: number;
  readonly seatD: number;
  /** the rolled arms: their x (±) and the top of the roll (local) */
  readonly armX: number;
  readonly armTop: number;
  constructor(cin: Cinema, w = 0.2) {
    const v = velvet(cin, '#c7a3a0', '#fff0ea');
    const seatH = w * 0.2, seatD = w * 0.42, legH = w * 0.09;
    const seat = new THREE.Mesh(puff(new RoundedBoxGeometry(w * 0.86, seatH * 0.55, seatD, 5, seatH * 0.2), w * 0.86, seatD, seatH * 0.27, seatH * 0.12), v);
    seat.position.y = legH + seatH * 0.55;
    const base = new THREE.Mesh(new RoundedBoxGeometry(w, seatH * 0.5, seatD * 1.02, 4, seatH * 0.12), v);
    base.position.y = legH + seatH * 0.22;
    const back = new THREE.Mesh(puff(new RoundedBoxGeometry(w, w * 0.32, seatD * 0.24, 5, w * 0.06), w, seatD * 0.24, w * 0.16, w * 0.02), v);
    back.position.set(0, legH + seatH * 0.4 + w * 0.17, -seatD * 0.42);
    back.rotation.x = -0.12;
    // rolled arms
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.075, w * 0.075, seatD * 1.06, 24), v);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(s * (w / 2 - w * 0.03), legH + seatH * 0.95, 0.0);
      const armBody = new THREE.Mesh(new RoundedBoxGeometry(w * 0.1, seatH * 0.9, seatD * 1.02, 3, w * 0.02), v);
      armBody.position.set(s * (w / 2 - w * 0.04), legH + seatH * 0.5, 0);
      this.group.add(arm, armBody);
    }
    // buttons (tufting) on the back
    const btn = officeMat(cin, { color: new THREE.Color('#6a4440'), roughness: 0.6 });
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 6; k++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(w * 0.008, 8, 6), btn);
        b.position.set(-w * 0.35 + (k + (r % 2) * 0.5) * w * 0.13, legH + seatH * 0.6 + w * (0.12 + r * 0.1), -seatD * 0.42 + seatD * 0.13);
        this.group.add(b);
      }
    // turned legs
    const wood = officeMat(cin, { color: new THREE.Color('#2a1208'), roughness: 0.35, env: 0.2 });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.016, w * 0.01, legH, 10), wood);
        leg.position.set(sx * w * 0.44, legH / 2, sz * seatD * 0.42);
        this.group.add(leg);
      }
    this.group.add(seat, base, back);
    this.group.traverse((o) => {
      const me = o as THREE.Mesh;
      if (me.isMesh) me.castShadow = me.receiveShadow = true;
    });
    this.seatY = legH + seatH * 0.55 + seatH * 0.275 + seatH * 0.12;
    this.seatW = w * 0.86;
    this.seatD = seatD;
    this.armX = w / 2 - w * 0.03;
    this.armTop = legH + seatH * 0.95 + w * 0.075;
  }
}

/** muddy pawprints that appear along a path (local points), each at its own time */
export class Pawprints {
  readonly mesh: THREE.InstancedMesh;
  private pts: { p: THREE.Vector3; yaw: number; t: number; tilt?: number }[] = [];
  constructor(cin: Cinema, n: number, size = 0.026) {
    // a paw: the main pad, four toes, a smear of mud and spatters (alpha); the mud's colour wetter at the centre
    const [cv, c] = canvas(256, 256);
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#fff';
    const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => {
      c.beginPath();
      c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      c.fill();
    };
    blob(128, 164, 56, 46);
    blob(128, 196, 34, 22);
    for (const [x, y, r, rot] of [
      [66, 98, 23, -0.4],
      [106, 66, 25, -0.15],
      [152, 66, 25, 0.15],
      [192, 98, 23, 0.4],
    ]) blob(x, y, r * 0.82, r, rot);
    for (let i = 0; i < 26; i++) {
      const a = hash(i * 1.7) * Math.PI * 2, r = 70 + hash(i * 3.1) * 50;
      c.beginPath();
      c.arc(128 + Math.cos(a) * r, 140 + Math.sin(a) * r * 0.9, 2 + hash(i * 7) * 8, 0, Math.PI * 2);
      c.fill();
    }
    const [mcv, mc] = canvas(256, 256);
    const g = mc.createRadialGradient(128, 150, 10, 128, 150, 130);
    g.addColorStop(0, '#4a2a10');
    g.addColorStop(0.6, '#3a1e0a');
    g.addColorStop(1, '#2a1406');
    mc.fillStyle = g;
    mc.fillRect(0, 0, 256, 256);
    const m = new THREE.MeshPhysicalMaterial({
      map: texture(mcv),
      alphaMap: texture(cv, false),
      alphaTest: 0.45,
      roughness: 0.45,
      clearcoat: 0.25,
      clearcoatRoughness: 0.3,
      envMap: cin.envMap,
      envMapIntensity: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), m, n);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  /** lay the path: points (local), the paw's heading (yaw), when each appears, and a tilt (rad, about the local x) for slopes */
  setPath(pts: { p: THREE.Vector3; yaw: number; t: number; tilt?: number }[]) {
    this.pts = pts;
  }
  update(t: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    for (let i = 0; i < this.mesh.count; i++) {
      const pt = this.pts[i];
      const k = pt ? clamp01((t - pt.t) / 0.06) : 0;
      e.set(-Math.PI / 2, pt?.tilt ?? 0, pt ? pt.yaw : 0, 'XYZ');
      q.setFromEuler(e);
      s.setScalar(k > 0 ? 0.75 + 0.25 * easeOutBack(k, 2) : 0);
      m.compose(pt ? pt.p : new THREE.Vector3(), q, s);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** a painted notice on card, flown in on two strings from the flies */
export class FlownCard {
  readonly group = new THREE.Group();
  private card: THREE.Mesh;
  private strings: THREE.Mesh[] = [];
  readonly w: number;
  readonly h: number;
  constructor(cin: Cinema, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number, px = 1024) {
    this.w = w;
    this.h = h;
    const ph = Math.round((px * h) / w);
    const [cv, c] = canvas(px, ph);
    laidPaper(c, px, ph, { seed: 81, base: '#EFE4C8' });
    draw(c, px, ph);
    this.card = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.0025, 2, 0.001), [
      officeMat(cin, { color: new THREE.Color('#d9cba8'), roughness: 0.8 }),
      officeMat(cin, { color: new THREE.Color('#d9cba8'), roughness: 0.8 }),
      officeMat(cin, { color: new THREE.Color('#d9cba8'), roughness: 0.8 }),
      officeMat(cin, { color: new THREE.Color('#d9cba8'), roughness: 0.8 }),
      officeMat(cin, { map: texture(cv), color: paperTone(), roughness: 0.75, env: 0.05 }),
      officeMat(cin, { color: new THREE.Color('#d9cba8'), roughness: 0.8 }),
    ]);
    this.card.castShadow = this.card.receiveShadow = true;
    const sm = officeMat(cin, { color: new THREE.Color('#2a2420'), roughness: 0.8 });
    for (const s of [-1, 1]) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0004, 0.0004, 1, 4), sm);
      str.position.x = s * w * 0.38;
      this.strings.push(str);
      this.group.add(str);
    }
    this.group.add(this.card);
  }
  /** fly: 0 = out above (by `rise` m) .. 1 = in place (with a little bounce); swing (rad) */
  update(t: number, fly: number, rise = 0.3) {
    const k = clamp01(fly);
    const y = (1 - easeOutBack(k, 1.1)) * rise;
    this.card.position.y = y;
    this.card.rotation.z = Math.sin(t * 2.2) * 0.02 * k + (1 - k) * 0.08;
    for (const s of this.strings) {
      const top = 0.4;
      const len = top - (y + this.h / 2);
      s.scale.y = Math.max(0.001, len);
      s.position.y = y + this.h / 2 + len / 2;
    }
    this.group.visible = k > 0.001;
  }
}

/** a paper tag on a string that flips over from blank to its word */
export class SoldTag {
  readonly group = new THREE.Group();
  private tag = new THREE.Group();
  constructor(cin: Cinema, word: string, w = 0.03, backWord = '') {
    const h = w * 0.55;
    const [cv, c] = canvas(512, 280);
    laidPaper(c, 512, 280, { seed: 91, base: '#F2E9D4' });
    inkText(c, word, 256, 200, { font: font('display', 900, 190), align: 'center', track: 10, color: HC.stamp, seed: 92 });
    c.strokeStyle = HC.stamp;
    c.lineWidth = 10;
    c.strokeRect(14, 14, 484, 252);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), officeMat(cin, { map: texture(cv), color: paperTone(), roughness: 0.8, side: THREE.FrontSide }));
    const [bcv, bc] = canvas(256, 140);
    laidPaper(bc, 256, 140, { seed: 93, base: '#E8DEC6' });
    if (backWord) {
      const r = fitText(bc, backWord, { x: 12, y: 12, w: 232, h: 116 }, { id: 'hopes/v3/forsale', family: 'Big Shoulders Display', weight: 900, maxSize: 78, minSize: 24, upper: true, lineHeight: 1, padding: 6 });
      bc.fillStyle = HC.ink;
      drawFitted(bc, r);
    }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), officeMat(cin, { map: texture(bcv), color: paperTone(), roughness: 0.8 }));
    back.rotation.y = Math.PI;
    front.position.y = back.position.y = -h / 2 - w * 0.1;
    front.castShadow = back.castShadow = true;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0003, 0.0003, w * 0.12, 4), officeMat(cin, { color: new THREE.Color('#3a2a1a') }));
    str.position.y = -w * 0.05;
    this.tag.add(front, back, str);
    this.group.add(this.tag);
  }
  /** flip 0 = back toward us .. 1 = the word toward us (springs over) */
  update(t: number, t0: number) {
    const s = spring(t, t0, 2.2, 0.38);
    this.tag.rotation.y = Math.PI * (1 - s);
    this.tag.rotation.z = Math.sin(t * 3) * 0.04;
  }
}

// ---------------------------------------------------------------- the show podium
/** a prize rosette: pleated ring, centre button, two ribbon tails, a word */
function rosette(cin: Cinema, word: string, col: string, r: number) {
  const g = new THREE.Group();
  const [cv, c] = canvas(512, 512);
  c.fillStyle = col;
  c.beginPath();
  c.arc(256, 256, 250, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150);
    c.lineTo(256 + Math.cos(a) * 250, 256 + Math.sin(a) * 250);
    c.stroke();
  }
  c.fillStyle = '#efe4c8';
  c.beginPath();
  c.arc(256, 256, 140, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = HC.gilt;
  c.lineWidth = 10;
  c.stroke();
  const parts = word.split(' ');
  parts.forEach((p, k) => inkText(c, p, 256, 256 + (k - (parts.length - 1) / 2) * 70 + 24, { font: font('display', 900, 72), align: 'center', track: 4, seed: 95 + k, maxW: 240 }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), officeMat(cin, { map: texture(cv), roughness: 0.6, side: THREE.DoubleSide }));
  for (const s of [-1, 1]) {
    // (the tails end clear of the plinth's moulded base, even on the 3rd's short plinth: PODIUM.heights)
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.5, r * 1.2), officeMat(cin, { color: new THREE.Color(col), roughness: 0.5, side: THREE.DoubleSide }));
    tail.position.set(s * r * 0.3, -r * 0.95, -0.0005);
    tail.rotation.z = s * 0.25;
    g.add(tail);
  }
  disc.castShadow = true;
  g.add(disc);
  return g;
}

/**
 * v3 D's podium: three show plinths (painted wood on a moulded base, a brass cap with baize on top, the place lettered
 * in gilt on the face, a rosette pinned below the cap) and on them the prize-winners: the machine's own favourite things
 * from the cabinet (hc-cabinet makeThing), so the show's winners are the ones it keeps in the chorus's cabinet. Sweep 7:
 * they were bare spinning primitives (an octahedron, a torus knot, a wire icosahedron) on plain blocks.
 */
const PODIUM = {
  /** the plinths' heights (1st, 2nd, 3rd; m, base to baize) */
  heights: [0.075, 0.056, 0.046],
  /** the moulded base and the brass cap (m) */
  base: 0.006,
  cap: 0.005,
  /** the winners, 1st to 3rd, and their size against the cabinet's (which stand ~0.13 m) */
  things: ['crystal', 'sphere', 'knot'] as ItemId[],
  thingScale: 0.36,
  /** the rosette's radius (× the plinth's width) and how far below the top it is pinned (× width; clear of the cap) */
  rosetteR: 0.17,
  rosetteDrop: 0.26,
};
export class Podium {
  readonly group = new THREE.Group();
  /** the three plinths' tops (local, on the baize), 1st, 2nd, 3rd */
  readonly tops: THREE.Vector3[] = [];
  private things: Thing[] = [];
  private rosettes: THREE.Group[] = [];
  private glow: THREE.PointLight;
  constructor(cin: Cinema, w = 0.075) {
    const P = PODIUM;
    const xs = [0, -w * 1.06, w * 1.06];
    const paint = ['#5a1712', '#2a3d5a', '#3f2d1a'];
    const wood = officeMat(cin, { color: new THREE.Color('#24160c'), roughness: 0.45, env: 0.2 });
    const brass = brassMat(cin);
    const baize = officeMat(cin, { color: new THREE.Color('#1f3a26'), roughness: 0.95 });
    for (let i = 0; i < 3; i++) {
      const H = P.heights[i];
      const bodyH = H - P.base - P.cap;
      // the face at the body's own aspect (so the gilt lines keep their width): grain and a sunk panel, gilt-lined;
      // the place is on the rosette pinned to it (a lettered place under the rosette was half hidden on the short ones)
      const fw = 512, fh = Math.round((512 * bodyH) / w);
      const [cv, c] = canvas(fw, fh);
      c.fillStyle = paint[i];
      c.fillRect(0, 0, fw, fh);
      c.globalAlpha = 0.12;
      for (let k = 0; k < 60; k++) {
        c.fillStyle = k % 2 ? '#000' : '#fff';
        c.fillRect(0, hash(k * 3.1 + i) * fh, fw, 1 + hash(k * 1.7) * 3);
      }
      c.globalAlpha = 1;
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = 16;
      c.strokeRect(38, 38, fw - 76, fh - 76);
      c.strokeStyle = HC.gilt;
      c.lineWidth = 7;
      c.strokeRect(26, 26, fw - 52, fh - 52);
      c.lineWidth = 3;
      c.strokeRect(50, 50, fw - 100, fh - 100);
      const mats = [0, 1, 2, 3, 4, 5].map((k) => officeMat(cin, k === 4 ? { map: texture(cv), roughness: 0.5, env: 0.15 } : { color: new THREE.Color(paint[i]), roughness: 0.5, env: 0.15 }));
      const body = new THREE.Mesh(new RoundedBoxGeometry(w, bodyH, w * 0.8, 2, 0.0015), mats);
      body.position.set(xs[i], P.base + bodyH / 2, 0);
      const base = new THREE.Mesh(new RoundedBoxGeometry(w * 1.1, P.base, w * 0.9, 2, 0.0015), wood);
      base.position.set(xs[i], P.base / 2, 0);
      const cap = new THREE.Mesh(new RoundedBoxGeometry(w * 1.07, P.cap, w * 0.87, 2, 0.0012), brass);
      cap.position.set(xs[i], H - P.cap / 2, 0);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.0012, w * 0.76), baize);
      cloth.position.set(xs[i], H + 0.0006, 0);
      for (const m of [body, base, cap, cloth]) {
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
      }
      this.tops.push(new THREE.Vector3(xs[i], H + 0.0012, 0));
    }
    // the winners: the cabinet's things, on the baize (the sphere floats over its ring)
    for (let i = 0; i < 3; i++) {
      const th = makeThing(P.things[i], cin.envMap, 3.1 + i * 1.37);
      th.obj.scale.setScalar(P.thingScale);
      th.obj.position.copy(this.tops[i]).add(new THREE.Vector3(0, th.cy * P.thingScale, 0));
      th.obj.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });
      this.group.add(th.obj);
      this.things.push(th);
      const r = w * P.rosetteR;
      const ro = rosette(cin, i === 0 ? V3.podium.rosette : V3.podium.places[i], i === 0 ? '#1d3f8f' : i === 1 ? '#8a1c1c' : '#a07a2a', r);
      ro.position.copy(this.tops[i]).add(new THREE.Vector3(0, -w * P.rosetteDrop, w * 0.41));
      this.group.add(ro);
      this.rosettes.push(ro);
    }
    this.glow = new THREE.PointLight(HC.cherenkov, 0, 0.6, 2);
    this.glow.position.set(0, 0.12, 0.05);
    this.group.add(this.glow);
  }
  /** pins: per place 0..1 the rosette arriving; glow: the things' light */
  update(t: number, pins: number[], glow = 1) {
    for (let i = 0; i < 3; i++) {
      const k = clamp01(pins[i] ?? 0);
      const ro = this.rosettes[i];
      ro.scale.setScalar(Math.max(0.0001, easeOutBack(k, 2)));
      ro.rotation.z = (1 - k) * 1.2;
      ro.visible = k > 0.001;
      const th = this.things[i];
      th.tick(t);
      for (const gm of th.glows) {
        if (gm.prop === 'color') (gm.m as THREE.MeshBasicMaterial).color.copy(gm.base).multiplyScalar(glow);
        else (gm.m as THREE.MeshStandardMaterial).emissive.copy(gm.base).multiplyScalar(glow);
      }
      const sh = (th.obj.userData as { shader?: THREE.ShaderMaterial }).shader;
      if (sh) sh.uniforms.uGlow.value = glow;
    }
    this.glow.intensity = 0.04 * glow;
  }
}

export { smooth };
