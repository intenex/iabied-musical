import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { MN } from '../palette.ts';

/**
 * V1's cloud server room (builder A): the 2,000 stolen chips. A rented cage
 * at night: two rows of racks facing a cold aisle (13 + 12 = 25 racks × 10
 * servers × 8 chips = 2,000 status LEDs, No. 10's LED rails at 1% of the big
 * run), every LED Cherenkov blue and flickering with Sable's thinking, a
 * glossy floor; overhead (OVERHEAD) the cage's welded-mesh roof, cable ladders
 * with their cables, drop rods, dead light fittings and a concrete soffit, lit
 * from below by the LEDs; an emergency light far down the aisle; nobody there. Metres, floor y = 0,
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

/** the overhead (sweep 7; metres): the run's length, the concrete soffit's height; the cable ladders over each row
 *  (height, width, side-rail depth, rung pitch) and the cables on each; drop rods' pitch; the cage's welded-mesh roof
 *  (height, cell, wire, frame pitch); dead light fittings' pitch; the blue up-lights that carry the LEDs' glow to the
 *  overhead (count, intensity); the emergency light at the far end (z, glow, light) */
export const OVERHEAD = {
  length: 9.4,
  soffit: 3.7,
  ladder: { y: 2.48, w: 0.45, rail: 0.07, rung: 0.3 },
  cables: 9,
  rodEvery: 1.8,
  mesh: { y: 3.05, cell: 0.05, wire: 0.004, frame: 1.2 },
  fittingEvery: 2.4,
  upLights: 6,
  upLight: 0.75,
  exit: { z: -8.95, glow: 0.55, light: 0.12 },
  /** cables dropping from each ladder into each rack's roof grommet (per rack) */
  drops: 5,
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
    // the rack's roof (the camera looks down on the right row's in HIDDEN): powder-coated steel with two vent grids
    // and a brush grommet where the cables drop in (mipmapped: the holes fade to a tone, they never shimmer)
    const topTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#5a5c64';
      c.fillRect(0, 0, 256, 256);
      // the vents: rows of slots, front and back
      c.fillStyle = '#121318';
      for (const y0 of [24, 168])
        for (let y = y0; y < y0 + 64; y += 8) for (let x = 30; x < 226; x += 14) c.fillRect(x, y, 10, 3);
      // the brush grommet (middle): a dark slot with bristles
      c.fillStyle = '#0b0c10';
      c.fillRect(70, 108, 116, 40);
      c.fillStyle = '#26282f';
      for (let x = 72; x < 184; x += 3) c.fillRect(x, 110 + ((x * 7) % 5), 1, 36);
      c.fillStyle = '#0b0c10';
      c.fillRect(70, 126, 116, 4);
      // panel seams and four bolts
      c.fillStyle = '#3c3e45';
      c.fillRect(0, 0, 256, 3);
      c.fillRect(0, 253, 256, 3);
      c.fillStyle = '#7a7c84';
      for (const [x, y] of [[12, 12], [244, 12], [12, 244], [244, 244]]) c.fillRect(x - 2, y - 2, 4, 4);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
      return t;
    })();
    const roofMat = new THREE.MeshStandardMaterial({ map: topTex, color: lin('#8A8C94'), roughness: 0.6, metalness: 0.2, envMap: env, envMapIntensity: RACK.steel * 0.7 });
    const rackMats = [body, body, roofMat, body, body, body];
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
      const rack = new THREE.Mesh(rackGeo, rackMats);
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
    // ---- the overhead (sweep 7: it was a black void above the racks, the trays invisible edge-on): the cage's
    // welded-mesh roof, cable ladders over both rows with their cables, drop rods to a concrete soffit, dead
    // light fittings, all lit from below by the LEDs; an emergency light glowing far down the aisle
    this.buildOverhead(cin);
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
    // the LEDs' glow rising to the overhead: blue fills high in the aisle, close to each row's top
    for (let i = 0; i < OVERHEAD.upLights; i++) {
      const l = new THREE.PointLight(lin(MN.cherenkov), OVERHEAD.upLight, 5, 2);
      l.position.set((i % 2 ? 1 : -1) * 0.35, RACK.h + 0.05, -0.8 - i * 1.5);
      this.group.add(l);
    }
  }

  /** the overhead: OVERHEAD's mesh roof, ladders, cables, rods, soffit, fittings and the far emergency light */
  private buildOverhead(cin: Cinema) {
    const env = cin.envMap;
    const O = OVERHEAD;
    const len = O.length;
    const zc = -len / 2 + 0.6;
    // the concrete soffit
    // (board-formed concrete: the formwork's panel joints and tie holes, a little tonal variation per panel)
    const slabTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 512;
      const c = cv.getContext('2d')!;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 2; i++) {
          const v = 40 + Math.round(10 * Math.abs(Math.sin(i * 3.7 + j * 1.9)));
          c.fillStyle = `rgb(${v},${v},${v + 4})`;
          c.fillRect(i * 256, j * 128, 256, 128);
        }
      c.fillStyle = '#1c1d22';
      for (let j = 0; j <= 4; j++) c.fillRect(0, j * 128 - 2, 512, 4);
      for (let i = 0; i <= 2; i++) c.fillRect(i * 256 - 2, 0, 4, 512);
      c.fillStyle = '#16171b';
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) for (const [dx, dy] of [[64, 32], [192, 32], [64, 96], [192, 96]]) c.beginPath(), c.arc(i * 256 + dx, j * 128 + dy, 5, 0, Math.PI * 2), c.fill();
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(9 / 2.4, (len + 4) / 2.4);
      t.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
      return t;
    })();
    const soffit = new THREE.Mesh(new THREE.PlaneGeometry(9, len + 4), new THREE.MeshStandardMaterial({ map: slabTex, color: lin('#9A9CA8'), roughness: 0.95, envMap: env, envMapIntensity: 0.02 }));
    soffit.rotation.x = Math.PI / 2;
    soffit.position.set(0, O.soffit, zc);
    this.group.add(soffit);
    // the galvanised steel of the ladders and rods
    const steel = new THREE.MeshStandardMaterial({ color: lin('#5A5E68'), roughness: 0.42, metalness: 0.85, envMap: env, envMapIntensity: 0.05 });
    const rungGeo = new THREE.BoxGeometry(O.ladder.w, 0.018, 0.025);
    const nR = Math.floor(len / O.ladder.rung);
    const rungs = new THREE.InstancedMesh(rungGeo, steel, nR * 2);
    const rodGeo = new THREE.CylinderGeometry(0.006, 0.006, O.soffit - O.ladder.y, 6);
    const nRod = Math.floor(len / O.rodEvery) + 1;
    const rods = new THREE.InstancedMesh(rodGeo, steel, nRod * 4);
    const m = new THREE.Matrix4();
    let ri = 0;
    let di = 0;
    const cableCols = ['#1B2A4A', '#2B2E36', '#3E8E9A', '#22252C', '#2E4F86', '#C9A23A', '#30333B'].map(lin);
    for (const side of [-1, 1]) {
      const x = side * (RACK.aisle / 2 + RACK.d / 2);
      // the ladder's two side rails (C-channel) and its rungs
      for (const e of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.02, O.ladder.rail, len), steel);
        rail.position.set(x + e * O.ladder.w / 2, O.ladder.y + O.ladder.rail / 2, zc);
        this.group.add(rail);
      }
      for (let i = 0; i < nR; i++) {
        m.makeTranslation(x, O.ladder.y + 0.01, 0.6 - 0.1 - i * O.ladder.rung);
        rungs.setMatrixAt(ri++, m);
      }
      // drop rods from the soffit to each rail
      for (let i = 0; i < nRod; i++)
        for (const e of [-1, 1]) {
          m.makeTranslation(x + e * (O.ladder.w / 2 + 0.02), (O.soffit + O.ladder.y) / 2, 0.4 - i * O.rodEvery);
          rods.setMatrixAt(di++, m);
        }
      // the cables laid on the rungs: a loose bundle, each one wandering a little across the ladder and sagging
      // a hair between rungs
      for (let c = 0; c < O.cables; c++) {
        const h = (k: number) => {
          const v = Math.sin((c + 1) * 12.99 + side * 7.1 + k * 78.23) * 43758.55;
          return v - Math.floor(v);
        };
        const r = 0.008 + 0.01 * h(1);
        const x0 = x + (h(2) - 0.5) * (O.ladder.w - 0.08);
        const lift = O.ladder.y + 0.02 + r + 0.022 * Math.floor(h(3) * 3);
        const pts: THREE.Vector3[] = [];
        const N = 90;
        for (let k = 0; k <= N; k++) {
          const z = 0.6 - (k / N) * len;
          const wob = 0.035 * Math.sin(z * (0.35 + h(4) * 0.4) + h(5) * 6) + 0.015 * Math.sin(z * 1.7 + h(6) * 9);
          const sag = 0.004 * Math.abs(Math.sin((z / O.ladder.rung) * Math.PI));
          pts.push(new THREE.Vector3(x0 + wob, lift - sag, z));
        }
        const col = cableCols[Math.floor(h(7) * cableCols.length)];
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, r, 8, false), new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.0, envMap: env, envMapIntensity: 0.04 }));
        this.group.add(tube);
      }
    }
    // the drops: from each rack's roof grommet up into the ladder over it, each cable bending into the run
    const dropCols = ['#1B2A4A', '#2B2E36', '#3E8E9A', '#2E4F86', '#22252C'].map(lin);
    const dropMats = dropCols.map((cc) => new THREE.MeshStandardMaterial({ color: cc, roughness: 0.55, envMap: env, envMapIntensity: 0.04 }));
    for (const side of [-1, 1]) {
      const n = side < 0 ? RACK.left : RACK.right;
      const x = side * (RACK.aisle / 2 + RACK.d / 2);
      for (let i = 0; i < n; i++) {
        const z = -0.6 - i * RACK.w;
        // (a tied bundle per rack, 3 to 6 cables, heading up or down the run)
        const nc = 3 + Math.floor(((Math.sin(i * 9.1 + side * 2.3) * 43758.55) % 1 + 1) % 1 * (O.drops + 1 - 3 + 1));
        const dir = Math.sin(i * 5.7 + side) > -0.3 ? -1 : 1;
        for (let c = 0; c < Math.min(nc, O.drops + 1); c++) {
          const h = (k: number) => {
            const v = Math.sin((i * 7 + c + 1) * 41.3 + side * 3.3 + k * 17.7) * 43758.55;
            return v - Math.floor(v);
          };
          const a = c * 2.4;
          const dx = Math.cos(a) * 0.012 * Math.sqrt(c) + (h(1) - 0.5) * 0.006;
          const dz = Math.sin(a) * 0.012 * Math.sqrt(c) + (h(2) - 0.5) * 0.006;
          const run = dir * (0.16 + 0.05 * h(3));
          const r = 0.007 + 0.004 * h(4);
          const y0 = RACK.h - 0.02;
          const y1 = O.ladder.y + 0.03 + r;
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x + dx, y0, z + dz),
            new THREE.Vector3(x + dx, y0 + 0.12, z + dz),
            new THREE.Vector3(x + dx * 0.8, y1 - 0.06, z + dz + run * 0.15),
            new THREE.Vector3(x + dx * 0.7, y1, z + dz + run * 0.6),
            new THREE.Vector3(x + dx * 0.7, y1, z + dz + run),
          ]);
          this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, r, 6, false), dropMats[Math.floor(h(5) * dropMats.length)]));
        }
      }
    }
    rungs.instanceMatrix.needsUpdate = true;
    rods.count = di;
    rods.instanceMatrix.needsUpdate = true;
    this.group.add(rungs, rods);
    // the cage's welded-mesh roof: lit wire against the dark soffit; the texture is mipmapped and anisotropic and
    // its alpha is the wire's coverage, so far down the aisle the grid fades to a fine veil instead of shimmering
    const meshTex = (() => {
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const c = cv.getContext('2d')!;
      c.clearRect(0, 0, 256, 256);
      c.fillStyle = '#ffffff';
      const n = 4;
      const step = 256 / n;
      const wire = Math.max(2, Math.round(step * O.mesh.wire / O.mesh.cell));
      for (let i = 0; i < n; i++) {
        c.fillRect(i * step, 0, wire, 256);
        c.fillRect(0, i * step, 256, wire);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    })();
    const W = 2 * (RACK.aisle / 2 + RACK.d) + 0.6;
    meshTex.repeat.set(W / (O.mesh.cell * 4), len / (O.mesh.cell * 4));
    const roof = new THREE.Mesh(
      new THREE.PlaneGeometry(W, len),
      new THREE.MeshStandardMaterial({ color: lin('#8A90A0'), alphaMap: meshTex, transparent: true, depthWrite: false, roughness: 0.4, metalness: 0.7, envMap: env, envMapIntensity: 0.05, side: THREE.DoubleSide }),
    );
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, O.mesh.y, zc);
    this.group.add(roof);
    // the roof's frame: angle-iron edges over each row and cross members
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, len), steel);
      e.position.set(side * (W / 2 - 0.02), O.mesh.y, zc);
      this.group.add(e);
    }
    for (let i = 0; i <= Math.floor(len / O.mesh.frame); i++) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(W, 0.035, 0.035), steel);
      e.position.set(0, O.mesh.y + 0.02, 0.6 - i * O.mesh.frame);
      this.group.add(e);
    }
    // dead light fittings under the soffit (it's night, nobody's here): long housings, their diffusers dark glass
    const housing = new THREE.MeshStandardMaterial({ color: lin('#2A2C33'), roughness: 0.5, metalness: 0.5, envMap: env, envMapIntensity: 0.05 });
    const diffuser = new THREE.MeshStandardMaterial({ color: lin('#3A3D46'), roughness: 0.25, metalness: 0.0, envMap: env, envMapIntensity: 0.08 });
    for (let i = 0; i < Math.floor(len / O.fittingEvery); i++) {
      const z = -1.2 - i * O.fittingEvery;
      const hsg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 1.2), housing);
      hsg.position.set(0, O.soffit - 0.12, z);
      const df = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 1.14), diffuser);
      df.position.set(0, O.soffit - 0.16, z);
      const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 5), steel);
      hang.position.set(0, O.soffit - 0.045, z);
      this.group.add(hsg, df, hang);
    }
    // the emergency light far down the aisle: a small cool-green glow over the end wall, and its light
    const eg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.9, 0.45).multiplyScalar(O.exit.glow) }));
    eg.position.set(0.25, RACK.h + 0.55, O.exit.z + 0.03);
    this.group.add(eg);
    const el = new THREE.PointLight(new THREE.Color(0.2, 0.95, 0.55), O.exit.light, 4, 2);
    el.position.set(0.25, RACK.h + 0.45, O.exit.z + 0.35);
    this.group.add(el);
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
