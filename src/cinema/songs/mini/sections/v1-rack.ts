import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { MN } from '../palette.ts';

/**
 * V1's cloud server room (builder A): the 2,000 stolen chips. A rented cage
 * at night: two rows of racks facing a cold aisle (13 + 12 = 25 racks × 10
 * servers × 8 chips = 2,000 status LEDs, No. 10's LED rails at 1% of the big
 * run), every LED Cherenkov blue and flickering with Sable's thinking, a
 * glossy floor, cable trays overhead, haze, nobody there. Metres, floor y = 0,
 * the aisle runs along -z from z = 0; the cage is its own world (the phone and
 * the room are hidden while it plays).
 *
 *   const rack = new V1Rack(cin); group.add(rack.group);
 *   rack.update({ t, on, flicker, gain, hero, heroSteady })     every sub-frame
 *   rack.ledAt(i)                             world position of LED i (0..1999), for a camera that pulls out of one
 *   RACK                                      the layout constants
 */

export const RACK = {
  /** racks per side (left, right) */
  left: 13,
  right: 12,
  /** rack: width along the aisle (z), depth (x), height (m) */
  w: 0.6,
  d: 1.1,
  h: 2.1,
  /** the aisle's width (m) */
  aisle: 1.5,
  /** servers per rack, chips per server */
  servers: 10,
  chips: 8,
  /** the status LEDs' size (m) */
  led: 0.011,
  /** the servers' own light seen through the perforated doors (emissive intensity) and the cage's ceiling light,
   *  so the cage reads as rows of cabinets, not dotted rails (no backlight: on the glossy floor it glared white) */
  doorGlow: 0.55,
  top: 1.3,
  steel: 0.14,
};

const lin = (hex: string) => new THREE.Color(hex);

export class V1Rack {
  readonly group = new THREE.Group();
  readonly leds: THREE.InstancedMesh;
  readonly ledMat: THREE.ShaderMaterial;
  private readonly pos: THREE.Vector3[] = [];
  private seeds: Float32Array = new Float32Array(0);

  constructor(cin: Cinema) {
    const env = cin.envMap;
    // the floor: dark, glossy epoxy with a faint reflection
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 30), new THREE.MeshPhysicalMaterial({ color: lin('#0B0C12'), roughness: 0.28, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.05 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -7);
    this.group.add(floor);
    // the racks: steel boxes with perforated doors (a fine grid on the front)
    const doorTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 512;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#16171E';
      c.fillRect(0, 0, 128, 512);
      c.fillStyle = '#06070A';
      for (let y = 6; y < 512; y += 7) for (let x = 6 + ((y / 7) % 2) * 3; x < 122; x += 7) c.fillRect(x, y, 3, 3);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    // what shows through the door's holes: the servers inside, ten bands of cool light (brighter at each server's
    // face, dark between), so every rack reads as a cabinet full of running machines
    const glowTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 512;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#000000';
      c.fillRect(0, 0, 128, 512);
      for (let y = 6; y < 512; y += 7)
        for (let x = 6 + ((y / 7) % 2) * 3; x < 122; x += 7) {
          const band = 0.5 + 0.5 * Math.cos(((y / 512) * RACK.servers) * Math.PI * 2);
          const v = 0.25 + 0.75 * band * band;
          c.fillStyle = `rgba(61,123,255,${v.toFixed(3)})`;
          c.fillRect(x, y, 3, 3);
        }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    const body = new THREE.MeshStandardMaterial({ color: lin('#1A1B22'), roughness: 0.45, metalness: 0.6, envMap: env, envMapIntensity: RACK.steel });
    const door = new THREE.MeshStandardMaterial({ map: doorTex, emissiveMap: glowTex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: RACK.doorGlow, roughness: 0.55, metalness: 0.5, envMap: env, envMapIntensity: RACK.steel * 0.8 });
    const rackGeo = new THREE.BoxGeometry(RACK.d, RACK.h, RACK.w * 0.96);
    const doorGeo = new THREE.PlaneGeometry(RACK.w * 0.92, RACK.h * 0.96);
    const ledN = (RACK.left + RACK.right) * RACK.servers * RACK.chips;
    const ledGeo = new THREE.PlaneGeometry(RACK.led, RACK.led);
    this.ledMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOn: { value: 1 }, uFlicker: { value: 1 }, uGain: { value: 1 }, uHeroSeed: { value: -1 }, uHeroSteady: { value: 0 }, uCol: { value: lin(MN.cherenkov).multiplyScalar(4.5) }, uHot: { value: lin(MN.core).multiplyScalar(4.2) } },
      vertexShader: /* glsl */ `
        attribute float aSeed; varying float vSeed; varying vec2 vUv;
        void main(){ vSeed = aSeed; vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uOn, uFlicker, uGain, uHeroSeed, uHeroSteady; uniform vec3 uCol, uHot; varying float vSeed; varying vec2 vUv;
        float h(float n){ return fract(sin(n*91.7)*43758.5); }
        void main(){
          vec2 q = vUv - 0.5; float r = length(q)*2.0;
          float core = smoothstep(1.0, 0.0, r);
          // thinking: each LED flickers on its own rhythm (a pure function of time)
          float k = floor(uTime*14.0 + vSeed*37.0);
          // (the hero LED, the one a camera pulls out of, can hold steady: close up its flicker was the whole frame's)
          float hero = 1.0 - step(1e-5, abs(vSeed - uHeroSeed));
          float f = mix(1.0, 0.35 + 0.65*step(0.35, h(k + vSeed*113.0)), uFlicker * (1.0 - hero * uHeroSteady));
          float on = step(vSeed, uOn);
          vec3 c = mix(uCol, uHot, core*core) * core * f * on * uGain;
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.leds = new THREE.InstancedMesh(ledGeo, this.ledMat, ledN);
    const seeds = new Float32Array(ledN);
    const m = new THREE.Matrix4();
    let li = 0;
    const place = (side: number, i: number) => {
      const x = side * (RACK.aisle / 2 + RACK.d / 2);
      const z = -0.6 - i * RACK.w;
      const rack = new THREE.Mesh(rackGeo, body);
      rack.position.set(x, RACK.h / 2, z);
      this.group.add(rack);
      // the door faces the aisle
      const dr = new THREE.Mesh(doorGeo, door);
      dr.position.set(x - side * (RACK.d / 2 + 0.002), RACK.h / 2, z);
      dr.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.group.add(dr);
      // the LEDs: 10 servers × 8 chips, a little rail of lights per server
      for (let s = 0; s < RACK.servers; s++)
        for (let g = 0; g < RACK.chips; g++) {
          const y = 0.25 + s * ((RACK.h - 0.4) / RACK.servers);
          const zz = z - RACK.w * 0.36 + (g / (RACK.chips - 1)) * RACK.w * 0.72;
          const p = new THREE.Vector3(x - side * (RACK.d / 2 + 0.006), y, zz);
          m.makeRotationY(side > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(p);
          this.leds.setMatrixAt(li, m);
          seeds[li] = (Math.sin(li * 12.9898) * 43758.5453) % 1;
          if (seeds[li] < 0) seeds[li] += 1;
          this.pos.push(p);
          li++;
        }
    };
    for (let i = 0; i < RACK.left; i++) place(-1, i);
    for (let i = 0; i < RACK.right; i++) place(1, i);
    this.leds.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.seeds = seeds;
    this.leds.frustumCulled = false;
    this.group.add(this.leds);
    // overhead cable trays and a dim aisle light far down the aisle (a cool exit sign glow)
    const tray = new THREE.MeshStandardMaterial({ color: lin('#121318'), roughness: 0.7, metalness: 0.4, envMap: env, envMapIntensity: 0.04 });
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 16), tray);
      t.position.set(side * (RACK.aisle / 2 + 0.4), RACK.h + 0.35, -8);
      this.group.add(t);
    }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: lin('#0A0B10'), roughness: 0.9, envMap: env, envMapIntensity: 0.02 }));
    back.position.set(0, 2, -9);
    this.group.add(back);
    // the LEDs light the aisle: a few blue fills along it
    // a faint cool light from the cage's ceiling so the racks' doors and the trays read as forms
    const top = new THREE.DirectionalLight(new THREE.Color(0.35, 0.42, 0.6), RACK.top);
    top.position.set(0.5, 4, 1);
    top.target.position.set(0, 0, -5);
    this.group.add(top, top.target);

    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(lin(MN.cherenkov), 0.35, 4, 2);
      l.position.set(0, 1.2, -1 - i * 2.2);
      this.group.add(l);
    }
  }

  /** world position (in the group's frame) of LED i */
  ledAt(i: number) {
    return this.pos[Math.max(0, Math.min(this.pos.length - 1, i))].clone();
  }

  /** `hero` = an LED index that holds steady by `heroSteady` (0..1) while the rest flicker */
  update(o: { t: number; on?: number; flicker?: number; gain?: number; hero?: number; heroSteady?: number }) {
    const u = this.ledMat.uniforms;
    u.uHeroSeed.value = o.hero === undefined ? -1 : this.seeds[Math.max(0, Math.min(this.seeds.length - 1, o.hero))];
    u.uHeroSteady.value = o.heroSteady ?? 0;
    u.uTime.value = o.t;
    u.uOn.value = o.on ?? 1;
    u.uFlicker.value = o.flicker ?? 1;
    u.uGain.value = o.gain ?? 1;
  }
}
