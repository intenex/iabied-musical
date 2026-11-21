import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { hash, clamp01 } from '../../../kit/anim.ts';
import { silverMat, silver } from '../../../heroes/al-film.ts';
import { Beam } from '../../../heroes/al-house.ts';
import { A_V1 } from '../copy.ts';
import { doorGlass, blackboard, label } from './v1-art.ts';
import { AL_SHADOWS } from '../shadows.ts';

/**
 * MIDGLEY'S LABORATORY, 1921 (v1, builder A), photographed on nitrate (every material in silver tones).
 * Origin on the floor at the bench's centre line; +z toward the door (the camera's side). Pieces:
 *   - the front wall with the DOOR (frosted glass upper panel, gilt lettering A_V1.door), which swings inward
 *   - the lab: chequered lino, a dark wainscot, plaster above; the sash WINDOW at back left with daylight
 *     (a haze shaft); the BLACKBOARD (a chalk sketch of a cylinder); shelves of reagent bottles; an enamel
 *     pendant lamp
 *   - the BENCH (a black soapstone top on oak): glassware (flasks, a retort stand, test tubes), the brown
 *     bottle TETRAETHYL LEAD (a prop he can hold), the PIPETTE (with a drop that forms and falls)
 *   - the TEST ENGINE on its stand: a finned single cylinder, a big flywheel, the fuel cup; it KNOCKS
 *     (judders, puffs) until it PURRS (lab.engine(t, knock))
 *   - the WASH STAND with the enamel BASIN and the can stencilled TETRAETHYL LEAD (the stunt)
 *   - the GAUGE MOUNT on the back wall (B's lead face hangs at `GAUGE_AT`)
 * Anchors (lab-local): LAB.*
 */

/** (sweep 9) the test engine's exhaust: which side of the block it leaves (+1 = the engine's +x, away from Midgley at
 *  PIPETTE_STAND; r1-sweep 8 had it on his side, -1), how its puffs drift over their life (m: out, up, back) and grow
 *  (critic 16 #7: the puffs drifted across his hair, eye and nose on every knock, 25.9-27.5) */
export const EXHAUST = { side: 1, drift: [0.22, 0.5, -0.12] as [number, number, number], grow: 1.8 };
/**
 * (sweep 10, lift 2) THE LAB'S LIGHT. Sweep 9's lab threw no shadow at all: the sun shone through the back wall onto
 * everything at one level, and the men and the glassware stood on the floor and the bench without touching them. Now the SUN
 * comes in through the sash window only (along the haze shaft, `SUN_DIR`): a patch of daylight with the sash bars' shadow
 * on the bench and the lino, and the rest of the room falls to the lamps. The PHOTOFLOOD (the key on him) throws soft
 * shadows, so every figure, flask and stand sits on its surface and marks the wall behind it. The SKY is what is left of
 * the old through-the-wall light: a low rim on hats and shoulders so nobody merges with the plaster.
 * The film's shadow maps are switched on in `../shadows.ts` (once per page, from `video.ts`); `?alshadow=0` on the studio
 * URL is the film before: no shadows anywhere and sweep 9's lab light, frame for frame.
 */
export const LAB_LIGHT = {
  /** the sun's patch through the window (sweep 9: 3.2, unshadowed) and how soft the sash bars' shadow is (shadow texels) */
  sun: 7,
  sunSoft: 3,
  /** the sky's rim from behind, through the wall as before, on everything (sweep 9: the whole 3.2; 0 = none) */
  sky: 1.3,
  /** the photoflood on him: its level (sweep 9: 26), its cone (0.55) and falloff (0.7), how soft its shadows are */
  key: 26,
  keyAngle: 0.55,
  keyPenumbra: 0.85,
  keySoft: 6,
  /** the pendant's pool on the bench (sweep 9: 2.2) and the fill from everywhere (sweep 9: 0.22) */
  pendant: 2.8,
  fill: 0.22,
  /** where the photoflood stands and aims (lab-local m): at the bench, and for the stunt at the basin, where it moves to
   *  the camera's left so that the near photographer's raised flash pan does not shade the other one, and Midgley's
   *  shadow falls behind him on the bench instead of under the window */
  keyAt: [-1.3, 2.7, 1.9] as [number, number, number],
  keyAim: [-0.2, 1.2, -0.9] as [number, number, number],
  basinKeyAt: [-2.3, 2.6, 1.7] as [number, number, number],
  basinKeyAim: [-0.7, 1.25, -0.1] as [number, number, number],
};
/** the sun's direction through the window (lab-local, pointing into the room): the haze shaft and the daylight patch share it */
export const SUN_DIR = new THREE.Vector3(0.55, -0.62, 1).normalize();
/** false with `?alshadow=0` (../shadows.ts): sweep 9's light */
const LAB_LIGHT_ON = AL_SHADOWS;
export const LAB = {
  benchZ: -0.55,
  benchH: 0.92,
  midgley: new THREE.Vector3(-0.1, 0, -1.2),
  engine: new THREE.Vector3(1.55, 0, -0.75),
  cup: new THREE.Vector3(1.55, 1.37, -0.75),
  basin: new THREE.Vector3(-1.25, 0.88, 0.15),
  gauge: new THREE.Vector3(0.12, 1.52, -2.17),
  doorZ: 2.4,
  doorW: 0.95,
  doorH: 2.15,
  window: { x0: -2.6, x1: -1.1, y0: 1.0, y1: 2.75, z: -2.2 },
  bottle: new THREE.Vector3(-0.55, 0.92, -0.5),
};

export class Lab {
  readonly group = new THREE.Group();
  readonly door = new THREE.Group();
  readonly bottle = new THREE.Group();
  readonly pipette = new THREE.Group();
  readonly drop: THREE.Mesh;
  /** the ring on the fuel where the drop lands (lab.ripple) */
  readonly ring: THREE.Mesh;
  readonly sunBeam = new Beam(false);
  private engineBlock = new THREE.Group();
  private flywheel = new THREE.Group();
  private puffs: THREE.Mesh[] = [];
  private puffMat: THREE.MeshBasicMaterial[] = [];
  readonly sun: THREE.DirectionalLight;
  readonly pendant: THREE.PointLight;
  readonly fill: THREE.HemisphereLight;
  readonly key: THREE.SpotLight;

  constructor(cin: Cinema) {
    const G = this.group;
    G.name = 'v1-lab';
    const M = (tone: number, o: Parameters<typeof silverMat>[2] = {}) => silverMat(cin, tone, o);
    // ---- floor: chequered lino
    const fc = document.createElement('canvas');
    fc.width = 1024;
    fc.height = 1024;
    const f = fc.getContext('2d')!;
    for (let i = 0; i < 8; i++)
      for (let k = 0; k < 8; k++) {
        const v = (i + k) % 2 ? 0.16 : 0.62;
        f.fillStyle = `rgb(${v * 255},${v * 250},${v * 240})`;
        f.fillRect(i * 128, k * 128, 128, 128);
      }
    for (let i = 0; i < 3000; i++) {
      f.fillStyle = `rgba(${hash(i) < 0.5 ? '0,0,0' : '255,255,255'},0.05)`;
      f.fillRect(hash(i * 1.3) * 1024, hash(i * 2.1) * 1024, 3, 3);
    }
    const ft = new THREE.CanvasTexture(fc);
    ft.colorSpace = THREE.SRGBColorSpace;
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(4, 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), M(1, { rough: 0.4, env: 0.05, map: ft }));
    floor.rotation.x = -Math.PI / 2;
    G.add(floor);
    // ---- walls: back, left, right, front (with the door opening)
    const plaster = M(0.66, { rough: 0.95 });
    const wains = M(0.22, { rough: 0.55, clearcoat: 0.3 });
    const back = new THREE.Group();
    // back wall split round the window
    const W = LAB.window;
    const addBox = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      g.add(b);
      return b;
    };
    addBox(back, 3.1 - W.x1, 3.4, 0.1, (W.x1 + 3.1) / 2, 1.7, W.z - 0.05, plaster);
    addBox(back, W.x0 + 3.1, 3.4, 0.1, (W.x0 - 3.1) / 2, 1.7, W.z - 0.05, plaster);
    addBox(back, W.x1 - W.x0, W.y0, 0.1, (W.x0 + W.x1) / 2, W.y0 / 2, W.z - 0.05, plaster);
    addBox(back, W.x1 - W.x0, 3.4 - W.y1, 0.1, (W.x0 + W.x1) / 2, (W.y1 + 3.4) / 2, W.z - 0.05, plaster);
    // wainscot
    addBox(back, 6.2, 1.05, 0.04, 0, 0.525, W.z + 0.02, wains);
    addBox(back, 6.2, 0.05, 0.08, 0, 1.06, W.z + 0.04, M(0.35, { rough: 0.4 }));
    G.add(back);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.4), plaster);
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(sx * 3.1, 1.7, 0.2);
      G.add(side);
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.05), wains);
      sw.rotation.y = -sx * Math.PI / 2;
      sw.position.set(sx * 3.08, 0.525, 0.2);
      G.add(sw);
    }
    // the window: sash frames, glass, the bright day outside
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0 + 0.6, W.y1 - W.y0 + 0.6), new THREE.MeshBasicMaterial({ color: silver(1).multiplyScalar(2.4) }));
    sky.position.set((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, W.z - 0.6);
    sky.userData.noShadow = true; // the day outside stands between the sun and the window: it must not shade the room
    G.add(sky);
    const frameM = M(0.5, { rough: 0.6 });
    const wx = (W.x0 + W.x1) / 2;
    const wy = (W.y0 + W.y1) / 2;
    for (const [w, h, x, y] of [
      [W.x1 - W.x0 + 0.1, 0.08, wx, W.y0],
      [W.x1 - W.x0 + 0.1, 0.08, wx, W.y1],
      [0.08, W.y1 - W.y0, W.x0, wy],
      [0.08, W.y1 - W.y0, W.x1, wy],
      [W.x1 - W.x0, 0.05, wx, wy],
      [0.035, W.y1 - W.y0, wx - (W.x1 - W.x0) / 6, wy],
      [0.035, W.y1 - W.y0, wx + (W.x1 - W.x0) / 6, wy],
      [W.x1 - W.x0, 0.035, wx, W.y0 + (W.y1 - W.y0) * 0.25],
      [W.x1 - W.x0, 0.035, wx, W.y0 + (W.y1 - W.y0) * 0.75],
    ] as const)
      addBox(G, w, h, 0.07, x, y, W.z - 0.02, frameM);
    // the sunlight through it (a haze shaft), and the light itself
    this.sun = new THREE.DirectionalLight(0xffffff, 3.2);
    this.sun.position.set(wx - 2.5, 4.5, W.z - 3.0);
    this.sun.target.position.set(0.4, 0.6, 0.2);
    G.add(this.sun, this.sun.target);
    G.add(this.sunBeam.mesh);
    // ---- the blackboard, shelves
    const bbTex = new THREE.CanvasTexture(blackboard());
    bbTex.colorSpace = THREE.SRGBColorSpace;
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.0), M(1, { rough: 0.9, map: bbTex }));
    bb.position.set(1.55, 1.85, W.z + 0.035);
    G.add(bb);
    addBox(G, 1.85, 1.1, 0.03, 1.55, 1.85, W.z + 0.005, M(0.42, { rough: 0.5 }));
    addBox(G, 1.8, 0.04, 0.08, 1.55, 1.33, W.z + 0.05, M(0.42, { rough: 0.5 }));
    // shelves of reagent bottles on the left wall
    const shelfM = M(0.3, { rough: 0.5 });
    const glassM = M(0.55, { rough: 0.08, clearcoat: 1, env: 0.35 });
    const darkGlass = M(0.18, { rough: 0.1, clearcoat: 1, env: 0.3 });
    for (let r = 0; r < 3; r++) {
      const sy = 1.35 + r * 0.42;
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 1.8), shelfM);
      sh.position.set(-2.95, sy, -0.9);
      G.add(sh);
      for (let k = 0; k < 9; k++) {
        const hgt = 0.14 + 0.12 * hash(r * 9 + k);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035 + 0.02 * hash(k * 3 + r), 0.04 + 0.02 * hash(k * 3 + r), hgt, 14), hash(k * 7 + r) < 0.5 ? glassM : darkGlass);
        b.position.set(-2.92, sy + hgt / 2 + 0.015, -1.7 + k * 0.19);
        G.add(b);
      }
    }
    // ---- the enamel pendant lamp over the bench
    const shadeG = new THREE.LatheGeometry([new THREE.Vector2(0.03, 0.0), new THREE.Vector2(0.06, -0.02), new THREE.Vector2(0.2, -0.16), new THREE.Vector2(0.24, -0.2)], 32);
    const shade = new THREE.Mesh(shadeG, M(0.85, { rough: 0.3, clearcoat: 0.8, side: THREE.DoubleSide }));
    shade.position.set(0.1, 2.55, -0.6);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.85, 6), M(0.15));
    cord.position.set(0.1, 2.97, -0.6);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), new THREE.MeshBasicMaterial({ color: silver(1).multiplyScalar(4) }));
    bulb.position.set(0.1, 2.42, -0.6);
    G.add(shade, cord, bulb);
    this.pendant = new THREE.PointLight(0xffffff, 2.2, 6, 1.6);
    this.pendant.position.set(0.1, 2.35, -0.6);
    G.add(this.pendant);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x303030, 0.22);
    G.add(this.fill);
    // the newsreel's photoflood on a stand, high on the camera's side (the key on him), and the corridor's lamp
    this.key = new THREE.SpotLight(0xffffff, 26, 12, 0.55, 0.7, 1.3);
    this.key.position.set(-1.3, 2.7, 1.9);
    this.key.target.position.set(-0.2, 1.2, -0.9);
    G.add(this.key, this.key.target);
    const corridor = new THREE.PointLight(0xffffff, 3.5, 5, 1.6);
    corridor.position.set(0.3, 2.7, LAB.doorZ + 1.3);
    G.add(corridor);
    if (LAB_LIGHT_ON) {
      // (sweep 10) the sun enters by the window only: it lies along the haze shaft and the walls shade the rest of the room
      // (the shadow's view is centred on the room so that every corner is inside it: outside it the sun would be unshaded)
      const rc = new THREE.Vector3(0, 1.7, 0.2);
      this.sun.position.copy(rc).addScaledVector(SUN_DIR, -11);
      this.sun.target.position.copy(rc);
      this.sun.intensity = LAB_LIGHT.sun;
      this.sun.castShadow = true;
      this.sun.shadow.mapSize.set(4096, 4096);
      this.sun.shadow.radius = LAB_LIGHT.sunSoft;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.01;
      const sc = this.sun.shadow.camera;
      sc.left = sc.bottom = -5;
      sc.right = sc.top = 5;
      sc.near = 1;
      sc.far = 22;
      sc.updateProjectionMatrix();
      // a lid over the room that only the shadow pass sees (the set has no ceiling: the sun would pour in over the wall)
      const lid = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.1, 6.6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      lid.position.set(0, 3.5, 0.2);
      lid.castShadow = true;
      lid.userData.noShadow = true;
      G.add(lid);
      // the sky: what is left of the old through-the-wall light, a low rim on hats and shoulders
      if (LAB_LIGHT.sky > 0) {
        const skyLight = new THREE.DirectionalLight(0xffffff, LAB_LIGHT.sky);
        skyLight.position.set(wx - 2.5, 4.5, W.z - 3.0);
        skyLight.target.position.set(0.4, 0.6, 0.2);
        G.add(skyLight, skyLight.target);
      }
      // the photoflood throws soft shadows: figures, flasks and stands sit on the floor and the bench
      this.key.intensity = LAB_LIGHT.key;
      this.key.angle = LAB_LIGHT.keyAngle;
      this.key.penumbra = LAB_LIGHT.keyPenumbra;
      this.key.castShadow = true;
      this.key.shadow.mapSize.set(2048, 2048);
      this.key.shadow.bias = -0.0004;
      this.key.shadow.radius = LAB_LIGHT.keySoft;
      this.pendant.intensity = LAB_LIGHT.pendant;
      this.fill.intensity = LAB_LIGHT.fill;
    }
    // ---- the bench
    const oak = M(0.38, { rough: 0.55, clearcoat: 0.2 });
    const top = M(0.08, { rough: 0.25, clearcoat: 0.5, env: 0.08 });
    addBox(G, 2.6, 0.05, 0.8, 0.15, LAB.benchH - 0.025, LAB.benchZ, top);
    addBox(G, 2.5, LAB.benchH - 0.05, 0.72, 0.15, (LAB.benchH - 0.05) / 2, LAB.benchZ, oak);
    // drawer fronts with knobs (on the camera's side)
    for (let i = 0; i < 4; i++) {
      addBox(G, 0.56, 0.24, 0.02, -0.82 + i * 0.62, 0.68, LAB.benchZ + 0.37, M(0.44, { rough: 0.5 }));
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), M(0.8, { metal: 0.9, rough: 0.3, env: 0.2 }));
      kn.position.set(-0.82 + i * 0.62, 0.68, LAB.benchZ + 0.39);
      G.add(kn);
    }
    // glassware on the bench
    const flask = (x: number, z: number, s: number, fillTone: number) => {
      const pts = [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.09, 0), new THREE.Vector2(0.1, 0.01), new THREE.Vector2(0.03, 0.15), new THREE.Vector2(0.022, 0.2), new THREE.Vector2(0.024, 0.22)].map((p) => p.multiplyScalar(s));
      const fl = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), glassM);
      fl.position.set(x, LAB.benchH, z);
      G.add(fl);
      const liq = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.004), new THREE.Vector2(0.085, 0.004), new THREE.Vector2(0.06, 0.05)].map((p) => p.multiplyScalar(s)), 24), M(fillTone, { rough: 0.2, clearcoat: 1 }));
      liq.position.copy(fl.position);
      G.add(liq);
    };
    flask(-0.95, -0.55, 1.1, 0.3);
    flask(0.55, -0.7, 0.9, 0.6);
    flask(0.35, -0.42, 0.7, 0.15);
    // a retort stand with a round-bottom flask
    const stand = new THREE.Group();
    addBox(stand, 0.22, 0.015, 0.14, 0, 0.0075, 0, M(0.2, { rough: 0.4 }));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.6, 8), M(0.75, { metal: 0.9, rough: 0.3, env: 0.2 }));
    rod.position.set(-0.07, 0.3, 0);
    stand.add(rod);
    const rb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), glassM);
    rb.position.set(0.02, 0.3, 0);
    stand.add(rb);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 12), glassM);
    neck.position.set(0.02, 0.43, 0);
    stand.add(neck);
    addBox(stand, 0.1, 0.012, 0.02, -0.02, 0.4, 0, M(0.75, { metal: 0.9, rough: 0.3 }));
    stand.position.set(-0.45, LAB.benchH, -0.75);
    G.add(stand);
    // a rack of test tubes
    const rack = new THREE.Group();
    addBox(rack, 0.26, 0.012, 0.07, 0, 0.09, 0, oak);
    addBox(rack, 0.26, 0.012, 0.07, 0, 0.0, 0, oak);
    for (let i = 0; i < 6; i++) {
      const tt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 10), glassM);
      tt.position.set(-0.105 + i * 0.042, 0.075, 0);
      rack.add(tt);
    }
    rack.position.set(0.95, LAB.benchH, -0.35);
    G.add(rack);
    // ---- the brown bottle of TETRAETHYL LEAD (a prop: the caller moves `bottle`)
    const btlTex = new THREE.CanvasTexture(label([A_V1.bottle, A_V1.bottleSub], { w: 700, h: 360, id: 'alarm/v1/bottle' }));
    btlTex.colorSpace = THREE.SRGBColorSpace;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 24), M(0.16, { rough: 0.1, clearcoat: 1, env: 0.4 }));
    body.position.y = 0.08;
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), body.material);
    shoulder.position.y = 0.16;
    const bneck = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.05, 12), body.material);
    bneck.position.y = 0.215;
    const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.03, 12), M(0.45, { rough: 0.6 }));
    stopper.position.y = 0.25;
    const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.0462, 0.0462, 0.08, 32, 1, true, -0.9, 1.8), M(1, { rough: 0.9, map: btlTex }));
    lbl.position.y = 0.085;
    lbl.rotation.y = Math.PI / 2 + Math.PI;
    this.bottle.add(body, shoulder, bneck, stopper, lbl);
    this.bottle.position.copy(LAB.bottle);
    G.add(this.bottle);
    // ---- the pipette (glass tube, a rubber bulb) and its drop
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0015, 0.22, 10), glassM);
    tube.position.y = -0.11;
    const bulb2 = new THREE.Mesh(new THREE.SphereGeometry(0.016, 14, 10), M(0.25, { rough: 0.5 }));
    bulb2.scale.y = 1.6;
    bulb2.position.y = 0.02;
    const inside = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.001, 0.12, 8), M(0.12, { rough: 0.2 }));
    inside.position.y = -0.16;
    this.pipette.add(tube, bulb2, inside);
    G.add(this.pipette);
    this.drop = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 14, 10), M(0.1, { rough: 0.05, clearcoat: 1, env: 0.5 }));
    G.add(this.drop);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 32), new THREE.MeshBasicMaterial({ color: silver(1), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2;
    G.add(this.ring);
    // ---- the test engine
    this.buildEngine(cin, M, glassM);
    // ---- the wash stand, the basin, the can
    const ws = new THREE.Group();
    for (const [x, z] of [[-0.22, -0.18], [0.22, -0.18], [-0.22, 0.18], [0.22, 0.18]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.8, 8), oak);
      leg.position.set(x, 0.4, z);
      ws.add(leg);
    }
    addBox(ws, 0.56, 0.04, 0.48, 0, 0.8, 0, oak);
    const basin = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.12, 0.0), new THREE.Vector2(0.2, 0.07), new THREE.Vector2(0.23, 0.1), new THREE.Vector2(0.24, 0.1)], 40), M(0.9, { rough: 0.22, clearcoat: 1, side: THREE.DoubleSide, env: 0.15 }));
    basin.position.y = 0.82;
    ws.add(basin);
    const liquid = new THREE.Mesh(new THREE.CircleGeometry(0.19, 40), M(0.3, { rough: 0.04, clearcoat: 1, env: 0.4 }));
    liquid.rotation.x = -Math.PI / 2;
    liquid.position.y = 0.82 + 0.065;
    ws.add(liquid);
    const canTex = new THREE.CanvasTexture(label([A_V1.basin, A_V1.bottleSub], { w: 700, h: 500, id: 'alarm/v1/can', dark: true }));
    canTex.colorSpace = THREE.SRGBColorSpace;
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.1), [M(0.25), M(0.25), M(0.3), M(0.25), M(1, { rough: 0.6, map: canTex }), M(0.25)]);
    can.position.set(0.17, 0.82 + 0.12, 0.14);
    can.rotation.y = -0.35;
    ws.add(can);
    ws.position.set(LAB.basin.x, 0, LAB.basin.z);
    G.add(ws);
    // ---- the front wall and the door (frosted glass panel, gilt lettering)
    const fw = new THREE.Group();
    const dw = LAB.doorW;
    const sideW = 3.1 - dw / 2;
    addBox(fw, sideW, 3.4, 0.12, -(dw / 2 + sideW / 2), 1.7, LAB.doorZ, plaster);
    addBox(fw, sideW, 3.4, 0.12, dw / 2 + sideW / 2, 1.7, LAB.doorZ, plaster);
    addBox(fw, dw, 3.4 - LAB.doorH, 0.12, 0, (LAB.doorH + 3.4) / 2, LAB.doorZ, plaster);
    // the architrave
    const arch = M(0.3, { rough: 0.45, clearcoat: 0.3 });
    addBox(fw, 0.09, LAB.doorH + 0.09, 0.16, -dw / 2 - 0.045, (LAB.doorH + 0.09) / 2, LAB.doorZ, arch);
    addBox(fw, 0.09, LAB.doorH + 0.09, 0.16, dw / 2 + 0.045, (LAB.doorH + 0.09) / 2, LAB.doorZ, arch);
    addBox(fw, dw + 0.18, 0.09, 0.16, 0, LAB.doorH + 0.045, LAB.doorZ, arch);
    G.add(fw);
    // the door leaf, hinged at its left edge (x = -dw/2), swinging into the lab
    const leaf = new THREE.Group();
    const wood = M(0.34, { rough: 0.5, clearcoat: 0.3 });
    addBox(leaf, dw, 1.0, 0.045, dw / 2, 0.5, 0, wood);
    addBox(leaf, dw, 0.12, 0.045, dw / 2, LAB.doorH - 0.06, 0, wood);
    addBox(leaf, 0.12, LAB.doorH - 1.0, 0.045, 0.06, 1.0 + (LAB.doorH - 1.0) / 2, 0, wood);
    addBox(leaf, 0.12, LAB.doorH - 1.0, 0.045, dw - 0.06, 1.0 + (LAB.doorH - 1.0) / 2, 0, wood);
    const gTex = new THREE.CanvasTexture(doorGlass());
    gTex.colorSpace = THREE.SRGBColorSpace;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.24, LAB.doorH - 1.12), M(1, { rough: 0.6, map: gTex, emissive: 0.0, side: THREE.DoubleSide }));
    (glass.material as THREE.MeshStandardMaterial).emissive = silver(0.75);
    (glass.material as THREE.MeshStandardMaterial).emissiveMap = gTex;
    (glass.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
    glass.position.set(dw / 2, 1.0 + (LAB.doorH - 1.12) / 2 + 0.0, 0.0);
    leaf.add(glass);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), M(0.85, { metal: 0.95, rough: 0.25, env: 0.3 }));
    knob.position.set(dw - 0.1, 1.0, 0.045);
    leaf.add(knob);
    this.door.add(leaf);
    this.door.position.set(-dw / 2, 0, LAB.doorZ);
    G.add(this.door);
    // the corridor beyond the door (dark, a little light on the floor)
    const corr = new THREE.Mesh(new THREE.PlaneGeometry(3, 4), M(0.25, { rough: 0.7 }));
    corr.rotation.x = -Math.PI / 2;
    corr.position.set(0, 0.001, LAB.doorZ + 2);
    G.add(corr);
  }

  private buildEngine(cin: Cinema, M: (t: number, o?: Parameters<typeof silverMat>[2]) => THREE.MeshStandardMaterial, glassM: THREE.Material) {
    const E = new THREE.Group();
    const iron = M(0.26, { rough: 0.45, metal: 0.6, env: 0.12 });
    const bright = M(0.78, { rough: 0.25, metal: 0.95, env: 0.3 });
    // the stand (an iron trestle) and the bed plate
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.42), M(0.3, { rough: 0.6 }));
    base.position.y = 0.35;
    E.add(base);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.46), iron);
    bed.position.y = 0.725;
    E.add(bed);
    const B = this.engineBlock;
    // crankcase
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 28), iron);
    crank.rotation.x = Math.PI / 2;
    crank.position.y = 0.88;
    B.add(crank);
    // the finned cylinder
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 24), iron);
    cyl.position.y = 1.12;
    B.add(cyl);
    for (let i = 0; i < 9; i++) {
      const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.012, 28), iron);
      fin.position.y = 1.0 + i * 0.03;
      B.add(fin);
    }
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 24), iron);
    head.position.y = 1.3;
    B.add(head);
    // the spark plug and the exhaust pipe
    const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 10), bright);
    plug.position.set(0.04, 1.36, 0.03);
    B.add(plug);
    // (sweep 9) the exhaust on the engine's far side from Midgley (EXHAUST): on his side its puffs drifted over his face
    const ex = EXHAUST.side;
    const exG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.08 * ex, 1.2, 0), new THREE.Vector3(0.2 * ex, 1.22, 0), new THREE.Vector3(0.28 * ex, 1.35, -0.02), new THREE.Vector3(0.3 * ex, 1.52, -0.04)]), 20, 0.022, 10);
    B.add(new THREE.Mesh(exG, iron));
    // the fuel cup on top: a little glass cup on a brass stem
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), bright);
    stem.position.set(0, 1.355, 0);
    B.add(stem);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.026, 0.05, 20, 1, true), glassM);
    cup.position.set(0, 1.395, 0);
    B.add(cup);
    const fuel = new THREE.Mesh(new THREE.CircleGeometry(0.031, 20), M(0.55, { rough: 0.05, clearcoat: 1, env: 0.4 }));
    fuel.rotation.x = -Math.PI / 2;
    fuel.position.set(0, 1.405, 0);
    B.add(fuel);
    E.add(B);
    // the flywheel (spokes, a heavy rim) on the side facing the camera
    const F = this.flywheel;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 12, 48), iron);
    F.add(rim);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.42, 0.016), iron);
      sp.rotation.z = (i / 6) * Math.PI;
      F.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 16), bright);
    hub.rotation.x = Math.PI / 2;
    F.add(hub);
    // a white tick on the rim so the spin reads
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.035), M(0.95));
    tick.position.set(0, 0.22, 0.01);
    F.add(tick);
    F.position.set(0, 0.88, 0.17);
    E.add(F);
    // exhaust puffs (soft discs, billboards facing +z)
    for (let i = 0; i < 6; i++) {
      const pm = new THREE.MeshBasicMaterial({ color: silver(0.85), transparent: true, opacity: 0, depthWrite: false, map: puffTexture() });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), pm);
      E.add(p);
      this.puffs.push(p);
      this.puffMat.push(pm);
    }
    E.position.copy(LAB.engine);
    E.rotation.y = -0.35;
    this.group.add(E);
    this.engineRoot = E;
    // (sweep 10) every opaque piece of the set throws and takes shadow (the people and the gauge already do)
    if (LAB_LIGHT_ON)
      this.group.traverse((ob) => {
        const m = ob as THREE.Mesh;
        if (!m.isMesh || m.userData.noShadow) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        if (mats.every((x) => !x.transparent && x.blending === THREE.NormalBlending && (x as THREE.MeshBasicMaterial).isMeshBasicMaterial !== true)) {
          m.castShadow = true;
          m.receiveShadow = true;
        }
      });
  }
  engineRoot!: THREE.Group;

  /**
   * the engine at t: `knock` 0..1 (1 = knocking: the block judders, the flywheel lurches, the exhaust coughs
   * puffs; 0 = a smooth purr); `rpm` the flywheel's turns a second
   */
  engine(t: number, knock: number, rpm = 3.2) {
    // knocks land on a firing rhythm (every other turn), each a sharp jolt that rings down
    const period = 1 / (rpm / 2);
    const ph = (t % period) / period;
    const jolt = Math.exp(-ph * 9) * knock;
    const j = (s: number) => (hash(Math.floor(t * 60) * 1.7 + s) - 0.5) * 2;
    this.engineBlock.position.set(j(1) * 0.004 * jolt, Math.abs(j(2)) * 0.006 * jolt, j(3) * 0.003 * jolt);
    this.engineBlock.rotation.set(j(4) * 0.02 * jolt, 0, j(5) * 0.025 * jolt);
    // the flywheel's angle: steady when purring; it lurches on each knock
    const ang = t * rpm * Math.PI * 2 - knock * 0.6 * Math.sin(ph * Math.PI * 2);
    this.flywheel.rotation.z = -ang;
    this.flywheel.position.y = 0.88 + Math.abs(j(6)) * 0.003 * jolt;
    // puffs: one per knock, rising and spreading from the exhaust
    this.puffs.forEach((p, i) => {
      const k = Math.floor(t / period) - i;
      const age = t - k * period;
      const strong = knock * (0.6 + 0.4 * hash(k * 1.3));
      const life = 1.6;
      const u = clamp01(age / life);
      const X = EXHAUST;
      p.position.set(X.side * (0.3 + u * X.drift[0]) + Math.sin(age * 2 + k) * 0.03, 1.55 + u * X.drift[1], -0.04 + u * X.drift[2]);
      p.scale.setScalar(0.4 + u * X.grow);
      p.rotation.z = k * 1.7 + age * 0.4;
      this.puffMat[i].opacity = strong * Math.max(0, (1 - u)) * Math.min(1, age * 12) * 0.55;
      p.visible = this.puffMat[i].opacity > 0.003;
    });
  }

  /** the ring spreading on the fuel cup's surface after the drop lands at t0 */
  ripple(t: number, t0: number) {
    const age = t - t0;
    const m = this.ring.material as THREE.MeshBasicMaterial;
    this.ring.visible = age > 0 && age < 0.6;
    if (!this.ring.visible) return;
    this.ring.position.copy(LAB.cup).add(new THREE.Vector3(0, 0.012, 0));
    this.ring.scale.setScalar(0.004 + age * 0.05);
    m.opacity = 0.8 * (1 - age / 0.6);
  }

  /** the door's swing 0 (shut) … 1 (open, swung into the lab) */
  doorOpen(k: number) {
    this.door.rotation.y = -k * 1.6;
  }

  /** pose the window's haze shaft (density 0..) at time t */
  /** (sweep 10) the photoflood's place for this shot: at the basin (the stunt) or at the bench (`LAB_LIGHT.keyAt`,
   *  `basinKeyAt`). Nothing moves with `?alshadow=0`. */
  keyFor(basin: boolean) {
    if (!LAB_LIGHT_ON) return;
    this.key.position.set(...(basin ? LAB_LIGHT.basinKeyAt : LAB_LIGHT.keyAt));
    this.key.target.position.set(...(basin ? LAB_LIGHT.basinKeyAim : LAB_LIGHT.keyAim));
  }
  sunShaft(t: number, dens: number) {
    const W = LAB.window;
    const c = new THREE.Vector3((W.x0 + W.x1) / 2, (W.y0 + W.y1) / 2, W.z);
    const dir = SUN_DIR;
    const apex = c.clone().addScaledVector(dir, -14);
    const target = c.clone().addScaledVector(dir, 3.2);
    const apexW = this.group.localToWorld(apex.clone());
    const tgtW = this.group.localToWorld(target.clone());
    const halfW = ((W.x1 - W.x0) / 2) * (17.2 / 14);
    const halfH = ((W.y1 - W.y0) / 2) * (17.2 / 14);
    this.sunBeam.pose(apexW, tgtW, halfW, halfH, silver(1), 2.2, dens, t);
  }
}

let puffTex: THREE.CanvasTexture | null = null;
function puffTexture() {
  if (puffTex) return puffTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  for (let i = 0; i < 18; i++) {
    const x = 128 + (hash(i * 1.3) - 0.5) * 110;
    const y = 128 + (hash(i * 2.9) - 0.5) * 110;
    const r = 30 + 40 * hash(i * 4.3);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  }
  puffTex = new THREE.CanvasTexture(cv);
  return puffTex;
}

/** a burst of smoke (the flash powder's curl, a puff from an exhaust): soft billboards that rise and spread */
export class Smoke {
  readonly group = new THREE.Group();
  private meshes: THREE.Mesh[] = [];
  private mats: THREE.MeshBasicMaterial[] = [];
  constructor(n = 12, tone = 0.86) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.MeshBasicMaterial({ color: silver(tone), transparent: true, opacity: 0, depthWrite: false, map: puffTexture() });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      p.renderOrder = 8;
      this.group.add(p);
      this.meshes.push(p);
      this.mats.push(m);
    }
  }
  /** the burst at time t, set off at t0 from `origin` (parent-local), facing the world point `eye` */
  pose(t: number, t0: number, origin: THREE.Vector3, eye: THREE.Vector3, o: { rise?: number; spread?: number; life?: number; amt?: number; size?: number } = {}) {
    const life = o.life ?? 2.2;
    this.meshes.forEach((m, i) => {
      const age = t - t0 - i * 0.015;
      const u = clamp01(age / life);
      const vis = age > 0 && u < 1;
      m.visible = vis;
      if (!vis) return;
      const a = hash(i * 3.7) * Math.PI * 2;
      const r = (o.spread ?? 0.35) * Math.pow(u, 0.6) * (0.3 + 0.7 * hash(i * 5.1));
      m.position.set(origin.x + Math.cos(a) * r, origin.y + (o.rise ?? 0.6) * Math.pow(u, 0.7) * (0.6 + 0.6 * hash(i * 2.3)), origin.z + Math.sin(a) * r * 0.6);
      m.scale.setScalar((o.size ?? 0.18) * (0.5 + 2.6 * Math.pow(u, 0.5)) * (0.7 + 0.6 * hash(i * 4.4)));
      m.lookAt(eye);
      m.rotateZ(i * 1.3 + age * 0.3);
      this.mats[i].opacity = (o.amt ?? 0.7) * Math.pow(1 - u, 1.3) * Math.min(1, age * 18);
    });
  }
}
