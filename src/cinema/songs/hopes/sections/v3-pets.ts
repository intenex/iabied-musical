import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { clamp01, smooth, hash, easeOutBack, spring } from '../../../kit/anim.ts';
import { tryModel, fitHeight, bounds, type ModelInstance } from '../../../kit/models.ts';
import { canvas, texture, inkText, font, laidPaper } from '../../../heroes/hc-art.ts';
import { officeMat, restyle, brassMat } from '../../../heroes/hc-office.ts';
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
 *    wheeled pull-toy base with its maker's plate PATENT AUTOMATIC HOUND.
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
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.66, 0.55), enamelK);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.045, 0.03), seamK);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.8, 0.45), riv * flank * 0.8);
        }`,
      )
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, enamelK);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, enamelK); roughnessFactor = mix(roughnessFactor, 0.6, seamK);');
  };
  m.customProgramCacheKey = () => 'hc-b-clockwork';
  return m;
}

/** a maker's plate: engraved letters on brass */
function plateTexture(str: string, w = 1024, h = 160) {
  const [cv, c] = canvas(w, h);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#e6c77e');
  g.addColorStop(0.5, '#b8913f');
  g.addColorStop(1, '#8a6a28');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = '#4a3410';
  c.lineWidth = 6;
  c.strokeRect(8, 8, w - 16, h - 16);
  inkText(c, str, w / 2, h * 0.68, { font: font('display', 800, Math.round(h * 0.56)), align: 'center', track: 6, color: '#2a1c06', maxW: w - 60, uneven: 0.3 });
  return texture(cv);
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
    // the pull-toy base: a mahogany plank on four spoked brass wheels, the maker's plate on its side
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
    const plateT = plateTexture(V3.hound);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.86, L * 0.86 * (160 / 1024)), officeMat(cin, { map: plateT, metalness: 0.8, roughness: 0.3, env: 0.5 }));
    plate.position.set(0, plank.position.y, W / 2 + 0.0006);
    this.group.add(plank, plate);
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
  }
}

/** muddy pawprints that appear along a path (local points), each at its own time */
export class Pawprints {
  readonly mesh: THREE.InstancedMesh;
  private pts: { p: THREE.Vector3; yaw: number; t: number }[] = [];
  constructor(cin: Cinema, n: number, size = 0.012) {
    const [cv, c] = canvas(256, 256);
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(128, 160, 52, 44, 0, 0, Math.PI * 2);
    c.fill();
    for (const [x, y, r] of [
      [70, 92, 22],
      [108, 66, 24],
      [150, 66, 24],
      [188, 92, 22],
    ]) {
      c.beginPath();
      c.ellipse(x, y, r * 0.8, r, 0, 0, Math.PI * 2);
      c.fill();
    }
    // spatters
    for (let i = 0; i < 18; i++) {
      c.beginPath();
      c.arc(128 + (hash(i) - 0.5) * 220, 128 + (hash(i * 3) - 0.5) * 220, 2 + hash(i * 7) * 7, 0, Math.PI * 2);
      c.fill();
    }
    const alpha = texture(cv, false);
    const m = officeMat(cin, { color: new THREE.Color('#4a2e14'), roughness: 0.35, env: 0.3, alphaMap: alpha, alphaTest: 0.4, transparent: false });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), m, n);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  /** lay the path: points (local), times each print appears */
  setPath(pts: { p: THREE.Vector3; yaw: number; t: number }[]) {
    this.pts = pts;
  }
  update(t: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    for (let i = 0; i < this.mesh.count; i++) {
      const pt = this.pts[i];
      const k = pt ? clamp01((t - pt.t) / 0.08) : 0;
      e.set(-Math.PI / 2, 0, pt ? pt.yaw : 0, 'XYZ');
      q.setFromEuler(e);
      s.setScalar(k > 0 ? 0.6 + 0.4 * k : 0);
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
      officeMat(cin, { map: texture(cv), roughness: 0.75, env: 0.05 }),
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
  constructor(cin: Cinema, word: string, w = 0.03) {
    const h = w * 0.55;
    const [cv, c] = canvas(512, 280);
    laidPaper(c, 512, 280, { seed: 91, base: '#F2E9D4' });
    inkText(c, word, 256, 200, { font: font('display', 900, 190), align: 'center', track: 10, color: HC.stamp, seed: 92 });
    c.strokeStyle = HC.stamp;
    c.lineWidth = 10;
    c.strokeRect(14, 14, 484, 252);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), officeMat(cin, { map: texture(cv), roughness: 0.8, side: THREE.FrontSide }));
    const [bcv, bc] = canvas(256, 140);
    laidPaper(bc, 256, 140, { seed: 93, base: '#E8DEC6' });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), officeMat(cin, { map: texture(bcv), roughness: 0.8 }));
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
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.5, r * 1.6), officeMat(cin, { color: new THREE.Color(col), roughness: 0.5, side: THREE.DoubleSide }));
    tail.position.set(s * r * 0.3, -r * 1.1, -0.0005);
    tail.rotation.z = s * 0.25;
    g.add(tail);
  }
  disc.castShadow = true;
  g.add(disc);
  return g;
}

export class Podium {
  readonly group = new THREE.Group();
  /** the three blocks' tops (local), 1st, 2nd, 3rd */
  readonly tops: THREE.Vector3[] = [];
  private things: THREE.Mesh[] = [];
  private rosettes: THREE.Group[] = [];
  private thingMats: THREE.MeshStandardMaterial[] = [];
  private glow: THREE.PointLight;
  constructor(cin: Cinema, w = 0.075) {
    const heights = [0.07, 0.048, 0.034];
    const xs = [0, -w * 1.02, w * 1.02];
    const paint = ['#5a1712', '#2a3d5a', '#3f2d1a'];
    for (let i = 0; i < 3; i++) {
      const [cv, c] = canvas(512, 512);
      c.fillStyle = paint[i];
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = HC.gilt;
      c.lineWidth = 14;
      c.strokeRect(24, 24, 464, 464);
      inkText(c, V3.podium.places[i], 256, 330, { font: font('display', 900, 230), align: 'center', color: '#e6c77e', uneven: 0.2, seed: 97 + i });
      const mats = [0, 1, 2, 3, 4, 5].map((k) => officeMat(cin, k === 4 ? { map: texture(cv), roughness: 0.5, env: 0.15 } : { color: new THREE.Color(paint[i]), roughness: 0.5, env: 0.15 }));
      const b = new THREE.Mesh(new RoundedBoxGeometry(w, heights[i], w * 0.8, 2, 0.002), mats);
      b.position.set(xs[i], heights[i] / 2, 0);
      b.castShadow = b.receiveShadow = true;
      this.group.add(b);
      this.tops.push(new THREE.Vector3(xs[i], heights[i], 0));
    }
    // the blue-lit things it would rather have: a crystal, a knot, a lattice sphere
    const geos = [new THREE.OctahedronGeometry(w * 0.3, 0), new THREE.TorusKnotGeometry(w * 0.16, w * 0.05, 120, 16), new THREE.IcosahedronGeometry(w * 0.24, 1)];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshStandardMaterial({ color: '#0d1630', emissive: new THREE.Color(HC.cherenkov), emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.3, envMap: cin.envMap, envMapIntensity: 0.5, wireframe: i === 2 });
      const th = new THREE.Mesh(geos[i], m);
      th.position.copy(this.tops[i]).add(new THREE.Vector3(0, w * 0.34, 0));
      th.castShadow = true;
      this.group.add(th);
      this.things.push(th);
      this.thingMats.push(m);
      const ro = rosette(cin, i === 0 ? V3.podium.rosette : V3.podium.places[i], i === 0 ? '#1d3f8f' : i === 1 ? '#8a1c1c' : '#a07a2a', w * 0.22);
      ro.position.copy(this.tops[i]).add(new THREE.Vector3(0, -w * 0.22, w * 0.41));
      this.group.add(ro);
      this.rosettes.push(ro);
    }
    this.glow = new THREE.PointLight(HC.cherenkov, 0, 0.6, 2);
    this.glow.position.set(0, 0.12, 0.05);
    this.group.add(this.glow);
  }
  /** pins: per place 0..1 the rosette arriving; glow: the things' emission */
  update(t: number, pins: number[], glow = 1) {
    for (let i = 0; i < 3; i++) {
      const k = clamp01(pins[i] ?? 0);
      const ro = this.rosettes[i];
      ro.scale.setScalar(Math.max(0.0001, easeOutBack(k, 2)));
      ro.rotation.z = (1 - k) * 1.2;
      ro.visible = k > 0.001;
      const th = this.things[i];
      th.rotation.y = t * (0.4 + i * 0.15);
      th.rotation.x = Math.sin(t * 0.7 + i) * 0.2;
      th.position.y = this.tops[i].y + 0.026 + Math.sin(t * 1.4 + i * 2) * 0.002;
      this.thingMats[i].emissiveIntensity = 1.2 * glow;
    }
    this.glow.intensity = 0.04 * glow;
  }
}

export { smooth };
