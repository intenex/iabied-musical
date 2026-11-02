import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { tryModel, eachMaterial, type ModelInstance } from '../../../kit/models.ts';
import { woodTexture } from '../../../heroes/hc-cabinet.ts';
import { HC } from '../palette.ts';

/**
 * THE ORRERY (v4, builder C): the real brass orrery model (`orrery`, 21 bones,
 * clips `Neptune 1 Min Orbit` / `Earth 1 Min Orbit`) restyled into the lamp
 * light, with its planets RESIZED BY MASS on the sung words.
 *
 * The model's balls are already at their real relative RADII (Jupiter 11×
 * Earth). We hide the model's own balls (their vertices are collapsed in a
 * private copy of the geometry) and ride our own spheres on the planet bones,
 * textured from the model's own atlas. `mass` 0 → 1 morphs each sphere from
 * its true radius to a radius whose AREA is proportional to the planet's MASS
 * (radius ∝ √mass, so the AREA you see is proportional to the mass): Jupiter
 * swells ×2.3 (it is 71% of everything orbiting the Sun), Saturn ×1.5, and
 * Earth ends up 1/18 of Jupiter across (it was 1/11): a speck, 0.2%.
 * Masses (Earth = 1), NASA fact sheet:
 * Mercury 0.0553, Venus 0.815, Earth 1, Mars 0.107, Jupiter 317.8, Saturn 95.2,
 * Uranus 14.5, Neptune 17.1.
 *
 * Units: metres. The group's origin is on the desk under the orrery's shaft; it
 * is ORRERY_WIDTH across at full spread. Pose with update(); query planets with
 * planetWorld(name).
 */

export type Planet = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';
export const PLANETS: Planet[] = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

/** Earth = 1 (NASA planetary fact sheet) */
export const MASS: Record<Planet, number> = { mercury: 0.0553, venus: 0.815, earth: 1, mars: 0.107, jupiter: 317.8, saturn: 95.2, uranus: 14.5, neptune: 17.1 };

/** the orrery's width on the desk at full spread (m) */
export const ORRERY_WIDTH = 0.34;
/** Jupiter's radius in the mass view, in model units (its true-radius ball is 17.4): it swells ×2.3 */
const JUPITER_MASS_R = 40;
/** the Sun ball's glow (its emissive map); the caller dims it further in the mass view */
const SUN_GLOW = 0.35;
/**
 * the Sun is the orrery's lamp: a warm point light at the Sun ball's centre (sweep 7), so the brass arms
 * catch it, each planet shows a lit day side facing the Sun and a dark night side, and the desk under it
 * gets a warm pool. power (cd, scaled by the caller's `sun`), reach (m, where it fades out), colour.
 * No shadows: the light sits inside the model's own Sun ball, which would swallow it.
 */
const SUN_LIGHT = { power: 0.03, reach: 0.5, color: new THREE.Color(1, 0.7, 0.4) };
/**
 * the turned mahogany stand the orrery stands on (sweep 7): posed, the model's base disc rides a few centimetres
 * above its own origin (the build used to sit it by a box that counted our planet spheres at their unscaled size),
 * so it floated over the desk, plain to see from v4 A's low view. The stand is built to the measured gap, so the
 * disc sits on its brass ring and the stand's foot on the desk. flare = the foot's radius over the top's;
 * ring = the brass ring's height (m); over = how far the top reaches past the disc (x its radius)
 */
const STAND = { flare: 1.2, ring: 0.004, over: 1.06 };

/** the model's balls in its own mesh space: bone name, ball centre x (all on +x at bind), radius, atlas uv box */
const BALLS: Record<Planet | 'sun', { bone: string; x: number; r: number; uv: [number, number, number, number] }> = {
  neptune: { bone: 'Neptune_01', x: 195, r: 6.2, uv: [0.231, 0.205, 0.453, 0.397] },
  uranus: { bone: 'Uranus_02', x: 165, r: 6.31, uv: [0.231, 0.402, 0.454, 0.598] },
  saturn: { bone: 'Saturn_03', x: 135, r: 14.49, uv: [0.231, 0.602, 0.453, 0.798] },
  jupiter: { bone: 'Jupiter_04', x: 95, r: 17.39, uv: [0.231, 0.803, 0.453, 1.0] },
  mars: { bone: 'Mars_05', x: 70, r: 0.845, uv: [0.0, 0.001, 0.223, 0.198] },
  earth: { bone: 'Earth_06', x: 60, r: 1.59, uv: [0.0, 0.202, 0.223, 0.397] },
  venus: { bone: 'Venus_07', x: 50, r: 1.51, uv: [0.0, 0.401, 0.223, 0.598] },
  mercury: { bone: 'Mercury_08', x: 40, r: 0.61, uv: [0.0, 0.602, 0.223, 0.8] },
  sun: { bone: 'Sun_09', x: 0, r: 34.8, uv: [0.0, 0.803, 0.222, 1.0] },
};

/**
 * Each arm's AZIMUTH round the shaft in the orrery's own space (radians from
 * +z, the side facing the desk's front edge, toward +x) at orbit = B_ORBIT_AT,
 * and its slow drift (rad/s). Chosen so that, from shot B's camera (front-right),
 * Earth sits clear of the Sun on its left, Jupiter swells behind on the right,
 * Saturn behind on the left, no two balls touch at full mass size, and no arm
 * swings into the toy theatre behind (Neptune stays back-left of it).
 */
export const ARMS: Record<Planet, { az: number; w: number }> = {
  mercury: { az: 2.6, w: 0.12 },
  venus: { az: -0.2, w: 0.09 },
  earth: { az: -1.07, w: 0.06 },
  mars: { az: 0.9, w: 0.05 },
  jupiter: { az: 1.9, w: 0.02 },
  saturn: { az: -1.6, w: 0.014 },
  uranus: { az: 2.6, w: 0.01 },
  neptune: { az: -2.81, w: 0.008 },
};
/** the orbit time at which ARMS' azimuths hold (shot B passes "starting" about here) */
export const B_ORBIT_AT = 5.7;

export interface OrreryParams {
  t: number;
  /** seconds of arm drift (the arms creep round at ARMS[p].w rad/s from ARMS[p].a) */
  orbit: number;
  /** 0 true radii .. 1 radius ∝ √mass (springy morph supplied by the caller) */
  mass: number;
  /** 0..1 the Sun's glow (dim it in the mass view: the pie counts only what orbits it) */
  sun?: number;
  /** 0..1 a blue pinprick on Earth: the machine starts here */
  start?: number;
}

export class Orrery {
  readonly group = new THREE.Group();
  inst: ModelInstance | null = null;
  private spheres = new Map<Planet | 'sun', { mesh: THREE.Mesh; anchor: THREE.Object3D; r0: number; per: number }>();
  private sunMat: THREE.MeshStandardMaterial | null = null;
  /** SUN_LIGHT: the lamp inside the Sun */
  readonly sunLight = new THREE.PointLight(SUN_LIGHT.color, 0, SUN_LIGHT.reach, 2);
  private startMark: THREE.Mesh;
  private startMat: THREE.MeshBasicMaterial;
  private scale = 0.001;
  /** each planet bone's rest rotation (all arms in a line) and the orbit axis in their parent's space */
  private rest = new Map<Planet, { bone: THREE.Bone; q0: THREE.Quaternion }>();
  private axis = new THREE.Vector3(0, 1, 0);
  private sunAnchor: THREE.Object3D | null = null;
  /** STAND: the turned mahogany stand under the base disc (built to the measured gap) */
  stand: THREE.Group | null = null;
  /** each planet's azimuth (orrery space) with its arm at rest, and which way the arm angle turns it */
  private az0: Record<Planet, number> = { mercury: 0, venus: 0, earth: 0, mars: 0, jupiter: 0, saturn: 0, uranus: 0, neptune: 0 };
  private armSign = 1;

  static async create(cin: Cinema): Promise<Orrery> {
    const o = new Orrery();
    await o.build(cin);
    return o;
  }

  private constructor() {
    this.startMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3d7bff), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    this.startMark = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 48), this.startMat);
    this.sunLight.castShadow = false;
    this.group.add(this.sunLight);
  }

  private async build(cin: Cinema) {
    const m = await tryModel('orrery');
    if (!m) return;
    const inst = m.instance();
    this.inst = inst;
    const root = inst.root;
    // restyle: brass and enamel in the lamp light; a private geometry copy with the balls collapsed
    let skinned: THREE.SkinnedMesh | null = null;
    root.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (sm.isSkinnedMesh) skinned = sm;
    });
    eachMaterial(root, (mat) => {
      const mm = (mat as THREE.MeshStandardMaterial).clone();
      mm.envMap = cin.envMap;
      mm.envMapIntensity = 0.5;
      mm.emissiveIntensity = 0;
      mm.needsUpdate = true;
      return mm;
    });
    root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (me.isMesh) {
        me.castShadow = true;
        me.receiveShadow = true;
      }
    });
    const sk = skinned as THREE.SkinnedMesh | null;
    const atlas = sk ? ((sk.material as THREE.MeshStandardMaterial).map ?? null) : null;
    const emisMap = sk ? ((sk.material as THREE.MeshStandardMaterial).emissiveMap ?? null) : null;
    if (sk) {
      const geo = sk.geometry.clone();
      sk.geometry = geo;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        for (const b of Object.values(BALLS)) {
          if (b.bone === 'Sun_09') continue;
          const [u0, v0, u1, v1] = b.uv;
          if (u < u0 - 0.002 || u > u1 + 0.002 || v < v0 - 0.002 || v > v1 + 0.002) continue;
          const dx = pos.getX(i) - b.x;
          const d = Math.hypot(dx, pos.getY(i), pos.getZ(i));
          if (d < b.r * 1.25) pos.setXYZ(i, b.x, 0, 0);
        }
      }
      pos.needsUpdate = true;
      // our own spheres, riding on the bones at the balls' bind positions
      sk.skeleton.bones.forEach(() => {});
      for (const [name, b] of Object.entries(BALLS) as [Planet | 'sun', (typeof BALLS)['earth']][]) {
        const bi = sk.skeleton.bones.findIndex((x) => x.name === b.bone);
        if (bi < 0) continue;
        const bone = sk.skeleton.bones[bi];
        // bone space = boneInverse · bindMatrix · (mesh-space point)
        const toBone = (x: number) => new THREE.Vector3(x, 0, 0).applyMatrix4(sk.bindMatrix).applyMatrix4(sk.skeleton.boneInverses[bi]);
        const local = toBone(b.x);
        // bone units per mesh unit (FBX rigs carry their own scale)
        const per = toBone(b.x + 1).distanceTo(local);
        const anchor = new THREE.Object3D();
        anchor.position.copy(local);
        bone.add(anchor);
        if (name === 'sun') {
          // the Sun keeps the model's own ball; we only drive its glow
          this.sunAnchor = anchor;
          continue;
        }
        const g = new THREE.SphereGeometry(1, 48, 32);
        const uvs = g.getAttribute('uv') as THREE.BufferAttribute;
        const [u0, v0, u1, v1] = b.uv;
        for (let i = 0; i < uvs.count; i++) uvs.setXY(i, u0 + uvs.getX(i) * (u1 - u0), v0 + uvs.getY(i) * (v1 - v0));
        const mat = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.45, metalness: 0.05, envMap: cin.envMap, envMapIntensity: 0.25 });
        const mesh = new THREE.Mesh(g, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // the anchor lives in bone space, whose scale is the model's: size the sphere in mesh units
        anchor.add(mesh);
        if (name === 'saturn') {
          // Saturn's rings (the model's own went with its ball): banded, tilted, riding on the sphere
          const rg = new THREE.RingGeometry(1.25, 2.25, 96, 1);
          const ruv = rg.getAttribute('uv') as THREE.BufferAttribute;
          const rp = rg.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < ruv.count; i++) {
            const rr = Math.hypot(rp.getX(i), rp.getY(i));
            ruv.setXY(i, (rr - 1.25) / 1.0, 0.5);
          }
          const [rc, rx] = [document.createElement('canvas'), 0];
          rc.width = 256;
          rc.height = 4;
          const c2 = rc.getContext('2d', { willReadFrequently: true })!;
          for (let x = 0; x < 256; x++) {
            const u = x / 255;
            const band = 0.55 + 0.45 * Math.sin(u * 40 + rx) * Math.sin(u * 13);
            const gap = u > 0.58 && u < 0.64 ? 0.1 : 1;
            const a = (u < 0.04 || u > 0.97 ? 0.2 : 0.85) * gap;
            c2.fillStyle = `rgba(${Math.round(210 * band + 30)},${Math.round(190 * band + 25)},${Math.round(150 * band + 20)},${a})`;
            c2.fillRect(x, 0, 1, 4);
          }
          const rt = new THREE.CanvasTexture(rc);
          rt.colorSpace = THREE.SRGBColorSpace;
          const ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: rt, transparent: true, side: THREE.DoubleSide, roughness: 0.6, envMap: cin.envMap, envMapIntensity: 0.2, depthWrite: false }));
          ring.rotation.x = Math.PI / 2 - 0.45;
          ring.rotation.y = 0.3;
          mesh.add(ring);
        }
        this.spheres.set(name, { mesh, anchor, r0: b.r, per });
      }
      // the Sun's own ball glows from the model's emissive map
      const mm = sk.material as THREE.MeshStandardMaterial;
      mm.emissiveMap = emisMap;
      mm.emissive = new THREE.Color(1, 0.75, 0.45);
      this.sunMat = mm;
      // the start mark rides with Earth
      const e = this.spheres.get('earth');
      if (e) e.anchor.add(this.startMark);
    }
    // the orbit axis, from the clip (Earth's arm a quarter turn on), and every arm's rest rotation
    if (sk) {
      const eb = sk.skeleton.bones.find((b) => b.name === BALLS.earth.bone);
      if (eb) {
        inst.pose('Earth 1 Min Orbit', 0);
        const q0 = eb.quaternion.clone();
        inst.pose('Earth 1 Min Orbit', 7.5);
        const d = eb.quaternion.clone().multiply(q0.clone().invert());
        const ax = new THREE.Vector3(d.x, d.y, d.z);
        if (ax.lengthSq() > 1e-8) this.axis = ax.normalize();
        inst.pose('Earth 1 Min Orbit', 0);
        for (const pl of PLANETS) {
          const b = sk.skeleton.bones.find((x) => x.name === BALLS[pl].bone);
          if (b) this.rest.set(pl, { bone: b, q0: b.quaternion.clone() });
        }
      }
    }
    // fit: ORRERY_WIDTH across at full spread (Neptune's arm reach ×2), feet on y = 0
    const wrap = new THREE.Group();
    wrap.add(root);
    this.group.add(wrap);
    // scale so Neptune's arm reaches ORRERY_WIDTH / 2 from the shaft
    root.updateMatrixWorld(true);
    const nep = this.spheres.get('neptune');
    let reach = 1;
    if (nep) {
      nep.anchor.updateWorldMatrix(true, false);
      const np = nep.anchor.getWorldPosition(new THREE.Vector3());
      const sun = this.sunAnchor ?? root;
      sun.updateWorldMatrix(true, false);
      const sp = sun.getWorldPosition(new THREE.Vector3());
      reach = Math.hypot(np.x - sp.x, np.z - sp.z) || 1;
    }
    this.scale = ORRERY_WIDTH / 2 / reach;
    wrap.scale.setScalar(this.scale);
    root.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(wrap, true);
    wrap.position.y = -b2.min.y;
    // calibrate: each planet's azimuth at rest, and the turn direction of a positive arm angle
    if (this.rest.size) {
      this.group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4();
      const azOf = (pl: Planet) => {
        this.group.updateMatrixWorld(true);
        inv.copy(this.group.matrixWorld).invert();
        const pw = this.planetWorld(pl).applyMatrix4(inv);
        const sw = this.planetWorld('sun').applyMatrix4(inv);
        return Math.atan2(pw.x - sw.x, pw.z - sw.z);
      };
      for (const pl of PLANETS) this.az0[pl] = azOf(pl);
      const e = this.rest.get('earth')!;
      e.bone.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(this.axis, 0.3)).multiply(e.q0);
      let d = azOf('earth') - this.az0.earth;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.armSign = d >= 0 ? 1 : -1;
      e.bone.quaternion.copy(e.q0);
    }
    if (sk) this.buildStand(cin, sk);
  }

  /** STAND: measure where the posed base disc really sits (the skinned mesh alone) and turn a stand to fill the gap */
  private buildStand(cin: Cinema, sk: THREE.SkinnedMesh) {
    this.update({ t: 0, orbit: B_ORBIT_AT, mass: 0 });
    this.group.updateMatrixWorld(true);
    const inv = this.group.matrixWorld.clone().invert();
    const pos = sk.geometry.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const pts: THREE.Vector3[] = [];
    let minY = Infinity;
    for (let i = 0; i < pos.count; i++) {
      sk.getVertexPosition(i, v);
      v.applyMatrix4(sk.matrixWorld).applyMatrix4(inv);
      pts.push(v.clone());
      if (v.y < minY) minY = v.y;
    }
    const shaft = this.planetWorld('sun').applyMatrix4(inv);
    let r = 0;
    for (const p of pts) if (p.y < minY + 0.004) r = Math.max(r, Math.hypot(p.x - shaft.x, p.z - shaft.z));
    const H = minY;
    if (!(H > 0.003) || !(r > 0.01)) return;
    const R = r * STAND.over;
    const Rf = R * STAND.flare;
    const ringY = H - STAND.ring;
    // the profile, foot to top: a plinth step, an ogee up to a bead, a waisted drum, a cavetto under the ring
    const prof: [number, number][] = [
      [0, 0],
      [Rf, 0],
      [Rf, 0.004],
      [Rf * 0.99, 0.0055],
    ];
    const ogee0 = 0.0055;
    const ogee1 = Math.min(0.02, ringY * 0.42);
    for (let k = 1; k <= 8; k++) {
      const u = k / 8;
      const s = 0.5 - 0.5 * Math.cos(Math.PI * u);
      prof.push([lerpN(Rf * 0.99, R * 0.9, s), ogee0 + (ogee1 - ogee0) * u]);
    }
    const bead0 = ogee1;
    const bead1 = Math.min(bead0 + 0.006, ringY - 0.01);
    for (let k = 0; k <= 6; k++) {
      const a = (k / 6) * Math.PI;
      prof.push([R * 0.9 + Math.sin(a) * 0.0028, bead0 + (bead1 - bead0) * (k / 6)]);
    }
    // the drum, gently waisted
    const drum1 = ringY - 0.006;
    for (let k = 0; k <= 6; k++) {
      const u = k / 6;
      prof.push([R * (0.86 - 0.03 * Math.sin(Math.PI * u)), bead1 + (drum1 - bead1) * u]);
    }
    // the cavetto flaring out under the brass ring
    for (let k = 1; k <= 5; k++) {
      const u = k / 5;
      prof.push([R * (0.86 + 0.14 * (1 - Math.cos((Math.PI / 2) * u))), drum1 + (ringY - drum1) * Math.sin((Math.PI / 2) * u)]);
    }
    prof.push([R, ringY], [0, ringY]);
    const wood = woodTexture();
    wood.repeat.set(3, 1);
    const woodMat = new THREE.MeshPhysicalMaterial({ map: wood, color: 0xd8a890, roughness: 0.34, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.18, envMap: cin.envMap, envMapIntensity: 0.4 });
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 96), woodMat);
    // the brass ring the disc sits on
    const brass = new THREE.MeshStandardMaterial({ color: HC.brass, metalness: 1, roughness: 0.3, envMap: cin.envMap, envMapIntensity: 0.9 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.02, STAND.ring, 96, 1, false), brass);
    ring.position.y = ringY + STAND.ring / 2;
    const g = new THREE.Group();
    g.name = 'orrery-stand';
    g.add(body, ring);
    g.position.set(shaft.x, 0, shaft.z);
    for (const m of [body, ring]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    this.group.add(g);
    this.stand = g;
  }

  update(p: OrreryParams) {
    const inst = this.inst;
    if (!inst) return;
    inst.pose('Earth 1 Min Orbit', 0);
    const q = new THREE.Quaternion();
    for (const [pl, r] of this.rest) {
      const az = ARMS[pl].az + ARMS[pl].w * (p.orbit - B_ORBIT_AT);
      q.setFromAxisAngle(this.axis, this.armSign * (az - this.az0[pl]));
      r.bone.quaternion.copy(q).multiply(r.q0);
    }
    const sunK = p.sun ?? 1;
    if (this.sunMat) this.sunMat.emissiveIntensity = SUN_GLOW * sunK;
    // the lamp inside the Sun rides with its ball (the arms turn round it, so it stays on the shaft)
    this.group.updateMatrixWorld(true);
    this.sunLight.position.copy(this.group.worldToLocal(this.planetWorld('sun')));
    this.sunLight.intensity = SUN_LIGHT.power * sunK;
    const k = JUPITER_MASS_R / Math.sqrt(MASS.jupiter);
    for (const [name, s] of this.spheres) {
      if (name === 'sun') continue;
      const rm = k * Math.sqrt(MASS[name as Planet]);
      const r = s.r0 + (rm - s.r0) * p.mass;
      s.mesh.scale.setScalar(Math.max(r, 0.05) * s.per);
      s.mesh.rotation.y = p.t * 0.6;
    }
    const st = p.start ?? 0;
    this.startMat.opacity = st;
    const e = this.spheres.get('earth');
    if (e) {
      const r = e.mesh.scale.x;
      this.startMark.scale.setScalar(r * (1.0 + 0.15 * Math.sin(p.t * 5)));
    }
    this.startMark.visible = st > 0.01;
  }

  /** a planet's world centre */
  planetWorld(name: Planet | 'sun', out = new THREE.Vector3()) {
    if (name === 'sun' && this.sunAnchor) {
      this.sunAnchor.updateWorldMatrix(true, false);
      return this.sunAnchor.getWorldPosition(out);
    }
    const s = this.spheres.get(name);
    if (!s) return this.group.getWorldPosition(out);
    s.anchor.updateWorldMatrix(true, false);
    return s.anchor.getWorldPosition(out);
  }
  /** a planet's current radius in world units */
  planetRadius(name: Planet) {
    const s = this.spheres.get(name);
    if (!s) return 0.01;
    s.mesh.updateWorldMatrix(true, false);
    const v = new THREE.Vector3();
    s.mesh.getWorldScale(v);
    return v.x;
  }
  /** make the start mark face the camera (call after update, per sub-frame) */
  faceMark(cam: THREE.Camera) {
    if (!this.startMark.visible) return;
    this.startMark.updateWorldMatrix(true, false);
    const p = this.startMark.getWorldPosition(new THREE.Vector3());
    const q = new THREE.Quaternion();
    this.startMark.parent!.getWorldQuaternion(q);
    this.startMark.quaternion.copy(q.invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(cam.position, p, cam.up))));
  }
}

const lerpN = (a: number, b: number, u: number) => a + (b - a) * u;
