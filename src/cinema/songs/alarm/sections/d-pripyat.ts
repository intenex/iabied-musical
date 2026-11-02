import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { AlPerson } from '../../../heroes/al-people.ts';
import { Dust } from '../../../dust.ts';
import { clamp01, seg, smooth, hash } from '../../../kit/anim.ts';
import { springKick } from '../../../kit/motion.ts';
import { contactCheck, boxOf } from '../../../kit/contact.ts';
import { mkCanvas, rng } from '../../../heroes/al-press.ts';

/**
 * PRIPYAT, 1986 (builder D, v3 shots TOWN and WEDDING), on the newsreel's night-blue print.
 *
 *   TOWN     a boulevard at night between nine-storey panel blocks (balcony strips, scattered lit windows), lamp
 *            posts with their pools of light, birches in silhouette, the amusement park's Ferris wheel, and on
 *            the horizon the power station: a long block and its banded vent stack against a GLOW that flares
 *            on "blew" (a pillar of light, a lit plume of smoke under the clouds). Nobody on the street.
 *   WEDDING  outside a lit hall window at night: inside, the couple pose for their portrait (tender), the
 *            photographer at the side fires his flash on "weddings"; outside the glass, FINE SPECKS drift down
 *            through the window light ("while the fallout fell outside").
 *
 *   const town = new Town(cin);      group at the origin; TOWN_CAM = its camera
 *   town.update(t, { flare })        flare 0..: the glow's surge (a springKick on "blew")
 *   const wed = new Wedding(cin);    group at WEDDING_AT; WED_CAM = its camera
 *   await wed.ready; wed.update(sub, { flash, fallout })   flash: seconds since the flash fired (<0 = not yet)
 * Silver tones only (al-film's silverMat); the film stock tints the print night blue.
 */

export const WEDDING_AT = new THREE.Vector3(600, 0, 0);
/** the horizon group's scale (the station is ~2.4 km off; the camera's far plane is 400 m) */
const HZ = 0.14;

/** the town shot's camera (16:9 and 9:16): a boulevard at eye height, looking to the horizon */
export const TOWN_CAM = {
  land: { pos: new THREE.Vector3(4, 1.3, 30), look: new THREE.Vector3(1, 22, -300), fov: 27 },
  port: { pos: new THREE.Vector3(2, 1.3, 34), look: new THREE.Vector3(0, 30, -300), fov: 58 },
  /** a slow tripod pan (rad) over the shot */
  pan: 0.025,
};
/** the wedding shot's camera, outside the window */
export const WED_CAM = {
  land: { pos: new THREE.Vector3(0.1, 1.3, 3.9), look: new THREE.Vector3(-0.12, 1.42, -2.6), fov: 32 },
  port: { pos: new THREE.Vector3(0.05, 1.35, 4.6), look: new THREE.Vector3(-0.2, 1.55, -2.6), fov: 46 },
};

/** (mv7 w9) the wedding's designed light (was one wide spot and a point light: every surface the same grey). `key`: the
 *  chandelier's spot, narrowed to a pool on the couple (pos, aim, intensity, cone rad, penumbra); `rim`: a lamp high
 *  behind them by the drape, rimming their heads, shoulders and the bride's veil off the curtain; `room`: the room's
 *  fill (the walls and the drape's edges fall off into shadow); `focus`/`aperture`: the lens on the couple, the window's
 *  mullions and the fallout soft in front of them */
export const WED_LIGHT = {
  key: { pos: new THREE.Vector3(-1.9, 2.9, -0.9), at: new THREE.Vector3(0.3, 1.45, -2.65), power: 30, cone: 0.3, pen: 0.55 },
  rim: { pos: new THREE.Vector3(1.0, 3.0, -3.75), at: new THREE.Vector3(0.25, 1.5, -2.6), power: 16, cone: 0.42, pen: 0.5 },
  room: 4,
  /** (mv7 w10) the room's fill at head height (was 2.9 m, under the ceiling: it lit the drape's top and the garland) */
  roomAt: new THREE.Vector3(0.6, 2.1, -1.6),
  focus: new THREE.Vector3(0.28, 1.5, -2.65),
  aperture: 0.01,
  /** (mv7 w10) the garland's paper flowers and the drape's top in the room's shadow (tone; was 0.95, a row of bright
   *  beads over the couple) */
  garland: 0.42,
};
/** (mv7 w10) the window's sill at a hall's 0.9 m (was 0.55: the outer sill sat under the lyric card in both aspects), so
 *  the lit outer sill is a foreground ledge above the card where the fallout settles. `h` its top, `H` the opening's
 *  height (the transom stays near 2.3 m), `back`/`front` the outer sill's depth out from the wall (m), `rest` a settled
 *  speck's brightness over a falling one's (they catch the window's light on the ledge) */
export const WED_SILL = { h: 0.9, H: 1.9, back: 0.12, front: 0.55, rest: 1.7 };
/**
 * (mv7 w11) THE PHOTOGRAPHER'S PRESS CAMERA (critic: with only the flash pan raised, his hand at his head read as a
 * salute): a folding press camera held under his left palm ('flash' grips its top), its lens and bellows toward the
 * couple. size [w, h, d] of the body (m), the bellows' length, how far below the palm its centre hangs (his curled
 * fingers reach ~5.5 cm below the palm: the body's top sits under them, qa-contact), its leather handle's height (the
 * fingers close round it), how far out
 * from his side it hangs while his arms rest (so it clears his leg), its tone (film silver)
 */
export const WED_CAMERA = { size: [0.13, 0.15, 0.1] as [number, number, number], bellows: 0.09, below: 0.135, handle: 0.06, side: 0.075, tone: 0.12 };
/** (mv7 w10) the couple turned a little toward each other (was groom -0.55, bride -0.2: she stood square to the lens);
 *  yaw 0 faces the window, + turns toward +x (the groom's side) */
export const WED_POSE = {
  groom: { pos: new THREE.Vector3(0.55, 0, -2.75), yaw: -0.78 },
  bride: { pos: new THREE.Vector3(0.04, 0, -2.6), yaw: 0.18 },
};

// ---------------------------------------------------------------- textures
function glowTex() {
  const [cv, c] = mkCanvas(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(cv);
  return t;
}
/** a soft billow for smoke and cloud: lumpy noise in a soft mask */
function billowTex(seed: number) {
  const [cv, c] = mkCanvas(256, 256);
  const r = rng(seed);
  c.fillStyle = 'rgba(0,0,0,0)';
  c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 80;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d * 0.7;
    const rad = 20 + r() * 40;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(255,255,255,${0.12 + r() * 0.12})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return new THREE.CanvasTexture(cv);
}

// ================================================================ THE TOWN
export class Town {
  readonly group = new THREE.Group();
  private glow: THREE.Mesh[] = [];
  private plume: THREE.Mesh[] = [];
  private glowLight: THREE.PointLight;
  private clouds: THREE.Mesh[] = [];

  constructor(cin: Cinema) {
    const g = this.group;
    const env = 0.02;
    // the sky: dark overhead, a little lighter at the horizon, brighter toward the glow
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(370, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uGlow: { value: 1 } },
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uGlow; varying vec3 vD;
          void main(){
            float h = clamp(vD.y, 0.0, 1.0);
            vec3 base = mix(vec3(0.030), vec3(0.006), pow(h, 0.5));
            vec2 dir = normalize(vec2(vD.x, vD.z));
            float toward = max(0.0, dot(dir, normalize(vec2(0.05, -1.0))));
            float halo = pow(toward, 40.0) * exp(-h * 14.0) * 0.35 * uGlow;
            gl_FragColor = vec4(base + vec3(halo), 1.0);
          }`,
      }),
    );
    sky.renderOrder = -10;
    g.add(sky);
    this.sky = sky;
    // ground, the boulevard, the kerbs, the verges
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), silverMat(cin, 0.1, { rough: 0.95, env }));
    ground.rotation.x = -Math.PI / 2;
    g.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 260), silverMat(cin, 0.2, { rough: 0.55, env: 0.05 }));
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = 0.05;
    road.position.set(2, 0.01, -100);
    g.add(road);
    for (const s of [-1, 1]) {
      const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 260), silverMat(cin, 0.42, { env }));
      kerb.position.set(2 + s * 3.1, 0.06, -100);
      kerb.rotation.y = 0.05;
      g.add(kerb);
    }
    // the blocks: nine-storey panel buildings in rows down both sides, balcony strips, scattered lit windows
    const r = rng(1986);
    const blockMat = silverMat(cin, 0.3, { rough: 0.85, env });
    const slabMat = silverMat(cin, 0.42, { rough: 0.8, env });
    const winGeo = new THREE.PlaneGeometry(1.3, 1.45);
    const windows: { m: THREE.Matrix4; lit: number }[] = [];
    const addBlock = (x: number, z: number, w: number, d: number, floors: number, faceX: number) => {
      const h = floors * 2.8 + 1.2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blockMat);
      b.position.set(x, h / 2, z);
      g.add(b);
      // the face toward the boulevard (x = x - faceX * w/2): balconies and windows along z
      const fx = x - faceX * (w / 2 + 0.02);
      for (let f = 0; f < floors; f++) {
        const y = 1.2 + f * 2.8 + 1.5;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, d * 0.96), slabMat);
        slab.position.set(fx - faceX * 0.45, y - 1.0, z);
        g.add(slab);
        const n = Math.floor(d / 3.2);
        for (let k = 0; k < n; k++) {
          const wz = z - d / 2 + (k + 0.5) * (d / n);
          const m = new THREE.Matrix4().makeRotationY(-faceX * Math.PI / 2);
          m.setPosition(fx, y, wz);
          const lit = r() < 0.32 ? 0.6 + r() * 0.9 : 0.015 + r() * 0.03;
          windows.push({ m, lit });
        }
      }
      // the end wall toward the camera gets a column of windows too
      for (let f = 0; f < floors; f++) {
        const y = 1.2 + f * 2.8 + 1.5;
        for (const off of [-w * 0.25, w * 0.25]) {
          const m = new THREE.Matrix4();
          m.setPosition(x + off, y, z + d / 2 + 0.02);
          const lit = r() < 0.25 ? 0.6 + r() * 0.8 : 0.02;
          windows.push({ m, lit });
        }
      }
    };
    // the blocks stand back across the park in two groups, their long balconied fronts toward us, leaving a gap
    // on the horizon where the station glows
    const addFront = (x: number, z: number, len: number, floors: number, yaw = 0) => {
      const h = floors * 2.8 + 1.2;
      const d = 12;
      const grp = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, h, d), blockMat);
      b.position.set(0, h / 2, 0);
      grp.add(b);
      // a darker roof parapet and stair-tower bands every 4 bays
      const n = Math.floor(len / 3.2);
      for (let f = 0; f < floors; f++) {
        const y = 1.2 + f * 2.8 + 1.5;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(len * 0.98, 0.16, 0.9), slabMat);
        slab.position.set(0, y - 1.0, d / 2 + 0.45);
        grp.add(slab);
        for (let k = 0; k < n; k++) {
          const m = new THREE.Matrix4();
          m.setPosition(-len / 2 + (k + 0.5) * (len / n), y, d / 2 + 0.02);
          const lit = r() < 0.3 ? 0.55 + r() * 0.9 : 0.012 + r() * 0.03;
          windows.push({ m: m.premultiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)), lit });
        }
      }
      grp.position.set(x, 0, z);
      grp.rotation.y = yaw;
      g.add(grp);
    };
    addFront(-95, -170, 70, 9, 0.18);
    addFront(-60, -260, 20, 16, 0.1);
    addFront(-150, -240, 60, 9, 0.3);
    addFront(100, -190, 66, 9, -0.2);
    addFront(150, -280, 22, 16, -0.15);
    addFront(70, -330, 50, 9, -0.1);
    const win = new THREE.InstancedMesh(winGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true }), windows.length);
    windows.forEach((w, i) => {
      win.setMatrixAt(i, w.m);
      win.setColorAt(i, silver(1).multiplyScalar(w.lit));
    });
    g.add(win);
    // lamp posts along both kerbs: a concrete pole, a curved arm, a lamp head (emissive), a pool on the road
    const poleMat = silverMat(cin, 0.38, { rough: 0.7, env });
    const lampMat = new THREE.MeshBasicMaterial({ color: silver(1).multiplyScalar(3.2) });
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1;
      const z = -6 - i * 16;
      const x = 2 + s * 3.8 + z * -0.05;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.2, 8), poleMat);
      pole.position.set(x, 2.1, z);
      g.add(pole);
      // a globe lantern on top (a park lamp)
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lampMat);
      head.position.set(x, 4.35, z);
      g.add(head);
      if (i < 4) {
        const L = new THREE.PointLight(0xffffff, 26, 16, 2);
        L.position.set(x, 4.2, z);
        g.add(L);
      }
    }
    // birches along the verges: a pale trunk, a dark cloud of leaves (silhouettes against the glow)
    const trunkMat = silverMat(cin, 0.75, { rough: 0.8, env });
    const crownMat = silverMat(cin, 0.06, { rough: 1, env: 0 });
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1;
      const z = 6 - i * 4.5 - r() * 6;
      const x = 2 + s * (9 + r() * 30 + i * 0.6);
      const h = 7 + r() * 4;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, h, 6), trunkMat);
      tr.position.set(x, h / 2, z);
      g.add(tr);
      for (let k = 0; k < 4; k++) {
        const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + r() * 1.2, 1), crownMat);
        cr.position.set(x + (r() - 0.5) * 2, h - 0.5 + r() * 2.5, z + (r() - 0.5) * 2);
        cr.scale.y = 1.3;
        g.add(cr);
      }
    }
    // the Ferris wheel in the park (left, mid-distance): two rims, spokes, gondolas, an A-frame
    const wheel = new THREE.Group();
    const wMat = silverMat(cin, 0.5, { rough: 0.6, metal: 0.2, env: 0.04 });
    const R = 13;
    for (const zz of [-0.9, 0.9]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.12, 6, 96), wMat);
      rim.position.z = zz;
      wheel.add(rim);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(R * 0.55, 0.07, 6, 64), wMat);
      inner.position.z = zz;
      wheel.add(inner);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, R, 4), wMat);
        sp.position.set((Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, zz);
        sp.rotation.z = a - Math.PI / 2;
        wheel.add(sp);
      }
    }
    const gonMat = silverMat(cin, 0.62, { rough: 0.5, env: 0.04 });
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.1;
      const gon = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 1.3, 10, 1, false), gonMat);
      gon.position.set(Math.cos(a) * R, Math.sin(a) * R - 1.0, 0);
      wheel.add(gon);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.5, 10), gonMat);
      roof.position.set(Math.cos(a) * R, Math.sin(a) * R - 0.15, 0);
      wheel.add(roof);
    }
    for (const s of [-1, 1]) {
      for (const zz of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, R + 3.5, 6), wMat);
        leg.position.set(s * 3.4, -(R + 3.5) / 2 + 0.3, zz);
        leg.rotation.z = s * 0.26;
        wheel.add(leg);
      }
    }
    wheel.position.set(-6, R + 2.5, -120);
    wheel.rotation.y = 0.3;
    g.add(wheel);
    // THE POWER STATION on the horizon (built at its true distance, then the whole horizon group is scaled
    // toward the camera so it sits inside the camera's far plane at the same apparent size)
    const hz = new THREE.Group();
    hz.scale.setScalar(HZ);
    hz.position.set(4 * (1 - HZ), 0, 30 * (1 - HZ));
    g.add(hz);
    const plant = new THREE.Group();
    const pMat = silverMat(cin, 0.16, { rough: 0.9, env: 0 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(260, 40, 60), pMat);
    hall.position.set(0, 20, 0);
    plant.add(hall);
    const unit = new THREE.Mesh(new THREE.BoxGeometry(70, 70, 70), pMat);
    unit.position.set(60, 35, 10);
    plant.add(unit);
    for (let k = 0; k < 6; k++) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(4.2 - k * 0.35, 4.5 - k * 0.35, 25, 16), silverMat(cin, k % 2 ? 0.55 : 0.2, { rough: 0.8, env: 0 }));
      band.position.set(20, 70 + 12.5 + k * 25, 0);
      plant.add(band);
    }
    plant.position.set(60, 0, -2400);
    plant.rotation.y = -0.2;
    hz.add(plant);
    this.plantAt = plant.position.clone().add(new THREE.Vector3(60, 70, 10));
    // the GLOW: a hot core over the broken unit, a halo, a pillar of light, and a lit plume under the clouds
    const gt = glowTex();
    const glowMat = (k: number) =>
      new THREE.MeshBasicMaterial({ map: gt, color: silver(1).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const core = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), glowMat(2.2));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(700, 420), glowMat(0.5));
    const pillar = new THREE.Mesh(new THREE.PlaneGeometry(26, 520), glowMat(0.55));
    core.position.copy(this.plantAt);
    halo.position.copy(this.plantAt).add(new THREE.Vector3(0, 40, -20));
    pillar.position.copy(this.plantAt).add(new THREE.Vector3(0, 260, -10));
    this.glow.push(core, halo, pillar);
    hz.add(core, halo, pillar);
    // the plume: billows rising and leaning, lit from below
    for (let k = 0; k < 9; k++) {
      const pm = new THREE.Mesh(
        new THREE.PlaneGeometry(160, 120),
        new THREE.MeshBasicMaterial({ map: billowTex(30 + k), color: silver(0.9).multiplyScalar(0.55 - k * 0.04), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      pm.position.copy(this.plantAt).add(new THREE.Vector3(k * 26, 90 + k * 70, -30 - k * 5));
      pm.scale.setScalar(1 + k * 0.35);
      this.plume.push(pm);
      hz.add(pm);
    }
    // low clouds lit from beneath near the glow
    for (let k = 0; k < 7; k++) {
      const cm = new THREE.Mesh(
        new THREE.PlaneGeometry(900, 260),
        new THREE.MeshBasicMaterial({ map: billowTex(70 + k), color: silver(0.8).multiplyScalar(0.18), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      cm.position.copy(this.plantAt).add(new THREE.Vector3((k - 3) * 520, 560 + (k % 3) * 60, -300));
      this.clouds.push(cm);
      hz.add(cm);
    }
    this.glowLight = new THREE.PointLight(0xffffff, 0, 5000, 0);
    this.glowLight.position.copy(this.plantAt).add(new THREE.Vector3(0, 50, 100));
    hz.add(this.glowLight);
    // a faint moonless fill so the facades read
    const fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0.06);
    g.add(fill);
  }
  private sky: THREE.Mesh;
  readonly plantAt: THREE.Vector3;

  /** pose for time t; flare 0..1+ = the glow's surge (springKick on "blew") */
  update(t: number, o: { flare?: number; cam?: THREE.Camera } = {}) {
    const f = 1 + (o.flare ?? 0) * 0.9;
    const breathe = 1 + 0.06 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 13.1);
    const k = f * breathe;
    for (const m of [...this.glow, ...this.plume, ...this.clouds]) {
      if (o.cam) m.quaternion.copy(o.cam.quaternion);
    }
    (this.glow[0].material as THREE.MeshBasicMaterial).color.setScalar(2.2 * k);
    (this.glow[1].material as THREE.MeshBasicMaterial).color.setScalar(0.5 * k);
    (this.glow[2].material as THREE.MeshBasicMaterial).color.setScalar(0.5 * k);
    this.plume.forEach((m, i) => {
      m.position.y = this.plantAt.y + 90 + i * 70 + ((t * 9 + i * 13) % 70);
      (m.material as THREE.MeshBasicMaterial).color.setScalar((0.55 - i * 0.04) * (0.8 + 0.2 * k));
    });
    this.glowLight.intensity = 0.25 * k;
    (this.sky.material as THREE.ShaderMaterial).uniforms.uGlow.value = k;
  }
}

// ================================================================ THE WEDDING
/** (mv7 w10) the fallout settles on the outer sill: patches the Dust's vertex shader (by exact GLSL lines) so a speck
 *  whose fall crosses the sill's top inside its footprint stops there and stays, its drift frozen where it landed.
 *  `sill` = (top y, back z, front z, half width) in the wedding group's space; `uLandT0` (film s): specks that would
 *  have landed before it never fell (hidden), so the sill gathers only what falls on screen. Logs if a line moved. */
function landOnSill(dust: Dust, sill: THREE.Vector4) {
  const o = dust.points.position;
  const m = dust.mat;
  m.uniforms.uLand = { value: new THREE.Vector4(sill.x - o.y, sill.y - o.z, sill.z - o.z, sill.w) };
  m.uniforms.uLandT0 = { value: 1e9 };
  m.uniforms.uLandGain = { value: WED_SILL.rest };
  const swaps: [string, string][] = [
    ['uniform mat4 uBaseView, uBaseProj;', 'uniform mat4 uBaseView, uBaseProj; uniform vec4 uLand; uniform float uLandT0, uLandGain;'],
    [
      'p.x += sin(uTime*0.3 + seed*40.0)*0.15; p.z += cos(uTime*0.25 + seed*31.0)*0.15;',
      `vec2 drift = vec2(sin(uTime*0.3 + seed*40.0), cos(uTime*0.25 + seed*31.0))*0.15;
          float keep = 1.0; float landed = 0.0;
          float since = (uLand.x - p.y) / max(-uRise*(0.5+seed), 1e-3);
          if (since > 0.0 && since < 40.0) {
            float tl = uTime - since;
            vec2 dl = vec2(sin(tl*0.3 + seed*40.0), cos(tl*0.25 + seed*31.0))*0.15;
            vec2 xz = position.xz + dl;
            if (abs(xz.x) < uLand.w && xz.y > uLand.y && xz.y < uLand.z) {
              landed = 1.0; p.y = uLand.x; drift = dl;
              if (tl < uLandT0) keep = 0.0;
            }
          }
          p.xz += drift;`,
    ],
    [
      'gl_Position = uBaseProj * mv;',
      // a resting speck's disc drawn 8 cm nearer in depth, so the sill's top doesn't cut its lower half
      'gl_Position = uBaseProj * mv; if (landed > 0.5) { vec4 cb = uBaseProj * (mv + vec4(0.0, 0.0, 0.08, 0.0)); gl_Position.z = cb.z / cb.w * gl_Position.w; }',
    ],
    ['if(z < 0.6) vA = 0.0;', 'if(z < 0.6) vA = 0.0; vA *= keep * mix(1.0, uLandGain, landed);'],
  ];
  for (const [find, put] of swaps) {
    if (!m.vertexShader.includes(find)) console.error(`[d-pripyat] shader patch: '${find.slice(0, 60)}' not found`);
    m.vertexShader = m.vertexShader.replace(find, put);
  }
  m.needsUpdate = true;
}

export class Wedding {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  readonly groom: AlPerson;
  readonly bride: AlPerson;
  readonly photog: AlPerson;
  /** (mv7 w11) the photographer's press camera (posed under his left palm each frame) */
  readonly camera: THREE.Group;
  private flashLight: THREE.PointLight;
  private roomLight: THREE.PointLight;
  private smoke: THREE.Mesh;
  private dust: Dust;
  private glass: THREE.Mesh;
  private bouquet: THREE.Group;

  constructor(cin: Cinema) {
    const g = this.group;
    g.position.copy(WEDDING_AT);
    const env = 0.02;
    // the outside wall: rendered panels with a big window opening (3.2 × 2.3 m), sill at 0.6 m
    const wallMat = silverMat(cin, 0.1, { rough: 0.95, env: 0.005 });
    const W = 3.2;
    const H = WED_SILL.H;
    const sill = WED_SILL.h;
    const wall = new THREE.Group();
    const piece = (x: number, y: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), wallMat);
      m.position.set(x, y, 0);
      wall.add(m);
    };
    piece(-W / 2 - 4, 3, 8, 6);
    piece(W / 2 + 4, 3, 8, 6);
    piece(0, sill / 2, W, sill);
    piece(0, sill + H + (6 - sill - H) / 2, W, 6 - sill - H);
    g.add(wall);
    // the window frame: a heavy outer frame, a transom, mullions (lit edges)
    const frameMat = silverMat(cin, 0.55, { rough: 0.6, env: 0.03 });
    const bar = (x: number, y: number, w: number, h: number, d = 0.12) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, 0.1);
      g.add(m);
    };
    bar(0, sill + 0.04, W, 0.08);
    bar(0, sill + H - 0.04, W, 0.08);
    bar(-W / 2 + 0.04, sill + H / 2, 0.08, H);
    bar(W / 2 - 0.04, sill + H / 2, 0.08, H);
    bar(0, sill + H * 0.74, W, 0.06);
    bar(-W / 6, sill + H / 2, 0.05, H);
    bar(W / 6, sill + H / 2, 0.05, H);
    // the outer sill (catches the specks' light; the fallout settles on it, see the dust below)
    const osD = WED_SILL.front - WED_SILL.back;
    const os = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.05, osD), silverMat(cin, 0.5, { rough: 0.7, env }));
    os.position.set(0, sill - 0.025, WED_SILL.back + osD / 2);
    g.add(os);
    // the glass: a faint reflection of the night
    this.glass = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.1, envMap: cin.envMap, envMapIntensity: 0.25 }),
    );
    this.glass.position.set(0, sill + H / 2, 0.08);
    g.add(this.glass);
    // the room: a back wall with a draped curtain, a wall lamp, a table with flowers
    const room = new THREE.Group();
    const backMat = silverMat(cin, 0.38, { rough: 0.9, env: 0.005 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), backMat);
    back.position.set(0, 2, -4.2);
    room.add(back);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), silverMat(cin, 0.35, { rough: 0.7, env }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -2);
    room.add(floor);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), silverMat(cin, 0.5, { rough: 0.9, env }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 3.2, -2);
    room.add(ceil);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), backMat);
      side.rotation.y = -s * Math.PI / 2;
      side.position.set(s * 4.4, 2, -2);
      room.add(side);
    }
    // the drape behind the couple: a pleated curtain (a sine-folded plane)
    const dg = new THREE.PlaneGeometry(3.4, 3.0, 120, 4);
    const dp = dg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) dp.setZ(i, Math.sin(dp.getX(i) * 14) * 0.06 + Math.sin(dp.getX(i) * 5.3) * 0.03);
    dg.computeVertexNormals();
    const drape = new THREE.Mesh(dg, silverMat(cin, 0.6, { rough: 0.7, sheen: 0.6, env: 0.02 }));
    drape.position.set(0.25, 1.55, -4.05);
    room.add(drape);
    // a garland of paper flowers along the drape's top (in the room's shadow above the couple's pool)
    const flowerMat = silverMat(cin, 0.95, { rough: 0.8, env: 0.02 });
    const garlandMat = silverMat(cin, WED_LIGHT.garland, { rough: 0.85, env: 0.005 });
    for (let k = 0; k < 22; k++) {
      const u = k / 21;
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + 0.02 * hash(k), 1), garlandMat);
      fl.scale.z = 0.5; // paper rosettes, flat to the drape (were balls)
      fl.position.set(0.25 - 1.6 + u * 3.2, 2.9 - Math.sin(u * Math.PI) * 0.35, -3.95);
      room.add(fl);
    }
    // the table with a vase of flowers (left), a cloth to the floor
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.78, 32, 1, true), silverMat(cin, 0.92, { rough: 0.8, env: 0.02, side: THREE.DoubleSide }));
    cloth.position.set(-1.45, 0.39, -2.8);
    room.add(cloth);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.02, 32), silverMat(cin, 0.95, { rough: 0.7, env: 0.02 }));
    top.position.set(-1.45, 0.79, -2.8);
    room.add(top);
    const vase = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.07, 0.01), new THREE.Vector2(0.09, 0.12), new THREE.Vector2(0.05, 0.24), new THREE.Vector2(0.065, 0.3)], 20), silverMat(cin, 0.85, { rough: 0.15, env: 0.3 }));
    vase.position.set(-1.45, 0.8, -2.8);
    room.add(vase);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), flowerMat);
      fl.position.set(-1.45 + Math.cos(a) * 0.12, 1.18 + (k % 3) * 0.06, -2.8 + Math.sin(a) * 0.1);
      room.add(fl);
    }
    g.add(room);
    // the people: the couple centre-right, the photographer at the left with his flash
    this.groom = new AlPerson('groom', { mode: 'film', env: cin.envMap, detail: 'hero' });
    this.bride = new AlPerson('bride', { mode: 'film', env: cin.envMap, detail: 'hero' });
    this.photog = new AlPerson('photographer', { mode: 'film', variant: 1, env: cin.envMap });
    g.add(this.groom.group, this.bride.group, this.photog.group);
    // (mv7 w11) his press camera: a leather-black body, a strap handle on top (under his palm), a bellows and a lens
    {
      const [cw, ch, cd] = WED_CAMERA.size;
      const body = silverMat(cin, WED_CAMERA.tone, { rough: 0.55, env: 0.08 });
      const chrome = silverMat(cin, 0.8, { rough: 0.2, env: 0.5 });
      const cam = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), body);
      cam.add(box);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.55, WED_CAMERA.handle, 0.014), body);
      strap.position.set(0, ch / 2 + WED_CAMERA.handle / 2, 0);
      cam.add(strap);
      const bel = new THREE.Mesh(new THREE.CylinderGeometry(ch * 0.3, ch * 0.42, WED_CAMERA.bellows, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2), body);
      bel.position.set(0, -ch * 0.05, cd / 2 + WED_CAMERA.bellows / 2);
      cam.add(bel);
      const board = new THREE.Mesh(new THREE.BoxGeometry(ch * 0.46, ch * 0.46, 0.012), chrome);
      board.position.set(0, -ch * 0.05, cd / 2 + WED_CAMERA.bellows + 0.006);
      cam.add(board);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.03, 20).rotateX(Math.PI / 2), body);
      lens.position.set(0, -ch * 0.05, cd / 2 + WED_CAMERA.bellows + 0.027);
      cam.add(lens);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), silverMat(cin, 0.05, { rough: 0.05, env: 1.0 }));
      glass.position.set(0, -ch * 0.05, cd / 2 + WED_CAMERA.bellows + 0.0425);
      cam.add(glass);
      const finder = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.04), chrome);
      finder.position.set(cw * 0.3, ch / 2 + 0.013, cd * 0.15);
      cam.add(finder);
      this.camera = cam;
      g.add(cam);
    }
    // a bouquet for the bride (posed at her hands each frame)
    this.bouquet = new THREE.Group();
    for (let k = 0; k < 12; k++) {
      const a = k * 2.39;
      const rr = 0.03 + 0.045 * Math.sqrt(k / 12);
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.032, 1), flowerMat);
      fl.position.set(Math.cos(a) * rr, 0.02 * Math.cos(k), Math.sin(a) * rr);
      this.bouquet.add(fl);
    }
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.16, 6), flowerMat);
    ribbon.position.y = -0.09;
    this.bouquet.add(ribbon);
    g.add(this.bouquet);
    // the room's light (a chandelier off-frame), the flash, the flash's smoke
    this.roomLight = new THREE.PointLight(0xffffff, 3, 9, 1.8);
    this.roomLight.position.copy(WED_LIGHT.roomAt);
    g.add(this.roomLight);
    const keyIn = new THREE.SpotLight(0xffffff, WED_LIGHT.key.power, 14, WED_LIGHT.key.cone, WED_LIGHT.key.pen, 1.4);
    keyIn.position.copy(WED_LIGHT.key.pos);
    keyIn.target.position.copy(WED_LIGHT.key.at);
    g.add(keyIn, keyIn.target);
    const rim = new THREE.SpotLight(0xffffff, WED_LIGHT.rim.power, 8, WED_LIGHT.rim.cone, WED_LIGHT.rim.pen, 1.4);
    rim.position.copy(WED_LIGHT.rim.pos);
    rim.target.position.copy(WED_LIGHT.rim.at);
    g.add(rim, rim.target);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 10, 1.4);
    this.flashLight.position.set(-1.0, 2.3, -1.4);
    g.add(this.flashLight);
    this.smoke = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: billowTex(5), color: silver(0.9), transparent: true, depthWrite: false, opacity: 0 }),
    );
    g.add(this.smoke);
    // the night outside: a low wall glow from the window onto the specks; the fallout itself
    // (mv7 w10) the specks start in front of the window's frame (was z -0.1: some fell inside the room)
    const dz0 = WED_SILL.back + 0.04;
    const dz1 = 3.1;
    this.dust = new Dust(cin.lensUniforms, 2450, new THREE.Vector3(5.2, 8, dz1 - dz0), silver(1).multiplyScalar(1.3));
    this.dust.points.position.set(0, 1.6, (dz0 + dz1) / 2);
    (this.dust.mat.uniforms.uRise as THREE.IUniform).value = -0.22;
    (this.dust.mat.uniforms.uScale as THREE.IUniform).value = 1.5;
    landOnSill(this.dust, new THREE.Vector4(sill + 0.003, WED_SILL.back, WED_SILL.front, (W + 0.3) / 2 - 0.02));
    g.add(this.dust.points);
    const spill = new THREE.SpotLight(0xffffff, 6, 6, 0.9, 0.8, 1.2);
    spill.position.set(0, 1.9, -0.6);
    spill.target.position.set(0, 0.5, 3);
    g.add(spill, spill.target);
    this.ready = Promise.all([this.groom.ready, this.bride.ready, this.photog.ready]).then(() => undefined);
  }

  /** pose for a sub-frame: flash = seconds since the flash fired (< 0 before); fallout 0..1 = the specks' amount;
   *  landFrom = the film time the specks start settling on the sill (the fallout's first fall) */
  update(t: number, frameT: number, o: { flash: number; fallout: number; landFrom?: number; cam?: THREE.Camera }) {
    const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).add(WEDDING_AT);
    const groomPos = WED_POSE.groom.pos;
    const bridePos = WED_POSE.bride.pos;
    const photoPos = new THREE.Vector3(-1.15, 0, -1.6);
    const lookCam = at(-0.9, 1.6, -1.4);
    const tFlash = o.flash;
    // before the flash they look at each other; at the flash, at the photographer; then back, softly
    const toEach = tFlash < -0.25 ? 1 : tFlash < 0.6 ? 0 : clamp01((tFlash - 0.6) / 0.8);
    const bHead = this.bride.anchor('head');
    const gHead = this.groom.anchor('head');
    this.groom.update(t, {
      pos: groomPos, yaw: WED_POSE.groom.yaw, frameT, film: true,
      look: toEach > 0.5 ? bHead : lookCam, lookAmt: 0.7,
      arms: { rest: 0.7, heart: 0.3 }, smile: 0.55,
    });
    this.bride.update(t, {
      pos: bridePos, yaw: WED_POSE.bride.yaw, frameT, film: true,
      look: toEach > 0.5 ? gHead : lookCam, lookAmt: 0.75, tilt: 0.12,
      arms: 'hold', smile: 0.7,
    });
    // the photographer raises the flash pan before it fires, lowers it after
    const raise = smooth(seg(tFlash, -0.9, -0.3)) * (1 - smooth(seg(tFlash, 0.5, 1.2)));
    this.photog.update(t, {
      pos: photoPos, yaw: 0.85, frameT, film: true,
      look: at(0.35, 1.5, -2.7), lookAmt: 0.6,
      arms: { flash: raise, rest: 1 - raise }, lean: 0.06,
    });
    // (mv7 w11) his press camera under his left palm, facing where he faces (out from his side while he rests)
    {
      const yaw = 0.85;
      const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const palm = this.photog.anchor('handL');
      this.camera.position.copy(palm).sub(WEDDING_AT).add(new THREE.Vector3(0, -WED_CAMERA.below, 0)).addScaledVector(side, WED_CAMERA.side * (1 - raise));
      this.camera.rotation.set(0, yaw, 0);
      // QA: his left hand holds the camera's top (may press in a little); the right (the flash pan) stays clear of it
      const [cw, ch, cd] = WED_CAMERA.size;
      contactCheck('pripyat/photographer-hands-vs-camera', t, () => this.photog.spheres().map((q) => ({ c: q.c, r: q.r, part: q.name })), () => [boxOf(this.camera, { x: cw, y: ch, z: cd }, 'camera')], { allow: [{ box: 'camera', parts: ['L.'], depth: 0.015 }] });
    }
    // the bouquet in the bride's hands
    const hL = this.bride.anchor('handL');
    const hR = this.bride.anchor('handR');
    this.bouquet.position.copy(hL).add(hR).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.06, 0.04)).sub(WEDDING_AT);
    // the flash: a white burst, the room lit for a moment, then a curl of smoke rising from the pan
    const fk = tFlash >= 0 ? Math.exp(-tFlash / 0.07) : 0;
    this.flashLight.intensity = 260 * fk;
    const pan = this.photog.anchor('handR');
    this.flashLight.position.copy(pan).add(new THREE.Vector3(0, 0.15, 0)).sub(WEDDING_AT);
    const sm = tFlash >= 0 ? clamp01(tFlash / 0.15) * (1 - clamp01((tFlash - 0.6) / 1.4)) : 0;
    const sMat = this.smoke.material as THREE.MeshBasicMaterial;
    sMat.opacity = 0.55 * sm;
    this.smoke.visible = sm > 0.01;
    this.smoke.position.copy(pan).sub(WEDDING_AT).add(new THREE.Vector3(0.05 * tFlash, 0.25 + 0.35 * Math.max(0, tFlash), 0));
    this.smoke.scale.setScalar(0.6 + Math.max(0, tFlash) * 0.8);
    if (o.cam) this.smoke.quaternion.copy(o.cam.quaternion);
    // the fallout: falling specks in the window light
    this.dust.update(t);
    (this.dust.mat.uniforms.uAmt as THREE.IUniform).value = o.fallout;
    (this.dust.mat.uniforms.uLandT0 as THREE.IUniform).value = o.landFrom ?? 1e9;
    this.dust.points.visible = o.fallout > 0.001;
    this.roomLight.intensity = WED_LIGHT.room * (1 + 0.02 * Math.sin(t * 50));
  }
  /** the flash's brightness 0..1 at seconds since it fired (for the grade's white frame) */
  static flashFrame(tFlash: number) {
    return tFlash >= 0 ? Math.exp(-tFlash / 0.05) : 0;
  }
}

export { springKick };
