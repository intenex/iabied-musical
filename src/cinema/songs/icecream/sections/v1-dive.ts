import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { blockFont } from '../../../heroes/blocktype.ts';
import { hash } from '../../../kit/anim.ts';
import { IC } from '../palette.ts';

/**
 * THE DIVE (verse 1, builder B): "Walk into the supermarket". Today's town from
 * the air, where the camera falls out of the clouds onto a candy-coloured
 * supermarket, drops through its skylight and lands at the mouth of builder
 * A's freezer aisle (heroes/ic-aisle.ts), on ch1's first frame.
 *
 * Units: metres, town at the world origin so builder A's Aisle sits at its own
 * origin (the aisle runs from z = 0.3 toward -z, floor y = 0, ceiling 3.4).
 *   const town = await Town.build(env, { sign })   group.add(town.group)
 *   town.update(t, { clouds: 0..1 (cloud layer opacity), sun: 0..1 })
 *   TOWN.skylight     the skylight's centre (the camera drops through here)
 *   town.sunLight     the day sun (off inside the store)
 */

export const TOWN = {
  /** roof top height */
  roofY: 4.9,
  /** the skylight over the aisle mouth (centre, size) */
  skylight: new THREE.Vector3(0.15, 4.9, 0.9),
  skyW: 2.4,
  skyD: 2.2,
  /** the store's footprint */
  x0: -22,
  x1: 22,
  z0: -36,
  z1: 6,
  /** the cloud deck the camera falls through */
  cloudY0: 24,
  cloudY1: 40,
};

export class Town {
  readonly group = new THREE.Group();
  readonly sunLight: THREE.DirectionalLight;
  readonly skyLight: THREE.HemisphereLight;
  private sky: THREE.Mesh;
  private clouds: THREE.InstancedMesh;
  private cloudMat: THREE.ShaderMaterial;
  private constructor() {
    const g = this.group;
    // ---- daylight sky dome
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(380, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: /* glsl */ `varying vec3 vD; void main(){ float y = vD.y; vec3 c = mix(vec3(0.85, 0.92, 1.0), vec3(0.22, 0.48, 0.95), smoothstep(-0.05, 0.6, y)); c = mix(vec3(0.75, 0.82, 0.86), c, smoothstep(-0.2, 0.0, y)); gl_FragColor = vec4(c * 1.2, 1.0); }`,
      }),
    );
    this.sky.renderOrder = -1;
    g.add(this.sky);
    // ---- the ground: asphalt lot with painted bays, grass beyond
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ color: 0x5f8a4a, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.02;
    g.add(grass);
    const lotC = document.createElement('canvas');
    lotC.width = 2048;
    lotC.height = 2048;
    const lc = lotC.getContext('2d')!;
    lc.fillStyle = '#3b3d42';
    lc.fillRect(0, 0, 2048, 2048);
    for (let i = 0; i < 40000; i++) {
      lc.fillStyle = `rgba(${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},${hash(i) > 0.5 ? 255 : 0},0.04)`;
      lc.fillRect(hash(i * 1.1) * 2048, hash(i * 2.3) * 2048, 2, 2);
    }
    lc.strokeStyle = 'rgba(255,255,255,0.85)';
    lc.lineWidth = 5;
    for (let row = 0; row < 4; row++) {
      const y0 = 1180 + row * 200;
      for (let k = 0; k < 40; k++) {
        const x = 120 + k * 46;
        lc.beginPath();
        lc.moveTo(x, y0);
        lc.lineTo(x, y0 + 110);
        lc.stroke();
      }
    }
    const lotTex = new THREE.CanvasTexture(lotC);
    lotTex.colorSpace = THREE.SRGBColorSpace;
    lotTex.anisotropy = 8;
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: lotTex, roughness: 0.9 }));
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(0, 0, 30);
    g.add(lot);
    // cars in the bays (rounded candy-coloured bodies, dark glass)
    const carCols = [IC.pink, IC.mint, IC.butter, IC.cream, IC.lilac, 0x8fb4d8, 0xe8e8ec];
    const glassM = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.15, metalness: 0.4 });
    for (let i = 0; i < 46; i++) {
      if (hash(i * 4.4) < 0.35) continue;
      const row = i % 4;
      const k = Math.floor(i / 4) * 3 + Math.floor(hash(i) * 3);
      const x = -60 + 120 * ((120 + k * 46 + 23) / 2048);
      const z = 30 - 60 + 120 * ((1180 + row * 200 + 55) / 2048);
      const car = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.7, 4.2, 3, 0.3), new THREE.MeshPhysicalMaterial({ color: carCols[i % carCols.length], roughness: 0.3, clearcoat: 1 }));
      body.position.y = 0.55;
      car.add(body);
      const cab = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.55, 2.2, 3, 0.25), glassM);
      cab.position.set(0, 1.1, -0.2);
      car.add(cab);
      car.position.set(x, 0, z);
      car.rotation.y = hash(i * 9) * 0.1;
      g.add(car);
    }
    // trees round the lot
    const leaf = new THREE.MeshStandardMaterial({ color: 0x4f8f4a, roughness: 0.9 });
    const bark = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 });
    for (let i = 0; i < 30; i++) {
      const a = hash(i * 3.3);
      const x = (a - 0.5) * 140;
      const z = 66 + hash(i * 7.1) * 20;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3, 6), bark);
      tr.position.set(x, 1.5, z);
      g.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 + hash(i) * 1.2, 1), leaf);
      cr.position.set(x, 4.2, z);
      g.add(cr);
    }
    // ---- the store: a big candy box (cream walls, a pink band, a mint awning), a flat roof
    const S = TOWN;
    const W = S.x1 - S.x0;
    const D = S.z1 - S.z0;
    const wallM = new THREE.MeshStandardMaterial({ color: new THREE.Color(IC.cream), roughness: 0.7 });
    const pinkM = new THREE.MeshStandardMaterial({ color: new THREE.Color(IC.pinkDeep), roughness: 0.5 });
    const roofM = new THREE.MeshStandardMaterial({ color: new THREE.Color('#E9E2E6'), roughness: 0.85 });
    const wall = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    };
    const H = S.roofY;
    wall(W, H, 0.3, (S.x0 + S.x1) / 2, H / 2, S.z1, wallM);
    wall(W, H, 0.3, (S.x0 + S.x1) / 2, H / 2, S.z0, wallM);
    wall(0.3, H, D, S.x0, H / 2, (S.z0 + S.z1) / 2, wallM);
    wall(0.3, H, D, S.x1, H / 2, (S.z0 + S.z1) / 2, wallM);
    // the pink band and parapet along the front, a mint awning over the doors
    wall(W + 0.4, 0.9, 0.5, (S.x0 + S.x1) / 2, H + 0.2, S.z1 + 0.1, pinkM);
    const awn = wall(10, 0.18, 2.2, 0, 3.0, S.z1 + 1.1, new THREE.MeshStandardMaterial({ color: new THREE.Color(IC.mint), roughness: 0.5 }));
    awn.rotation.x = 0.12;
    // glass doors at the front (dark)
    wall(6, 2.6, 0.1, 0, 1.3, S.z1 + 0.18, glassM);
    // the roof, in four slabs round the skylight opening; parapets round the edge
    const sk = S.skylight;
    const rx0 = sk.x - S.skyW / 2;
    const rx1 = sk.x + S.skyW / 2;
    const rz0 = sk.z - S.skyD / 2;
    const rz1 = sk.z + S.skyD / 2;
    const slab = (x0: number, x1: number, z0: number, z1: number) => wall(x1 - x0, 0.25, z1 - z0, (x0 + x1) / 2, H - 0.12, (z0 + z1) / 2, roofM);
    slab(S.x0, S.x1, S.z0, rz0);
    slab(S.x0, S.x1, rz1, S.z1);
    slab(S.x0, rx0, rz0, rz1);
    slab(rx1, S.x1, rz0, rz1);
    for (const [w, d, x, z] of [
      [W, 0.3, 0, S.z0],
      [0.3, D, S.x0, (S.z0 + S.z1) / 2],
      [0.3, D, S.x1, (S.z0 + S.z1) / 2],
    ] as const)
      wall(w, 0.6, d, x, H + 0.3, z, wallM);
    // roof membrane seams, HVAC boxes and vents
    const hvacM = new THREE.MeshStandardMaterial({ color: 0xc9cdd2, roughness: 0.5, metalness: 0.3 });
    for (let i = 0; i < 9; i++) {
      const x = S.x0 + 4 + hash(i * 2.2) * (W - 8);
      const z = S.z0 + 4 + hash(i * 5.5) * (D - 10);
      if (Math.abs(x - sk.x) < 3 && Math.abs(z - sk.z) < 3) continue;
      const b = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.1, 1.6, 2, 0.08), hvacM);
      b.position.set(x, H + 0.55, z);
      g.add(b);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0x40444a, roughness: 0.6 }));
      fan.position.set(x, H + 1.12, z);
      g.add(fan);
    }
    // more skylights in a row (dark glass), and the one we drop through: open (no glass) with a bright frame
    const frameM = new THREE.MeshStandardMaterial({ color: 0xf2f2f4, roughness: 0.4, metalness: 0.2 });
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const z = sk.z - k * 7;
      if (z < S.z0 + 2 || z > S.z1 - 2) continue;
      const pane = new THREE.Mesh(new THREE.BoxGeometry(S.skyW, 0.12, S.skyD), new THREE.MeshPhysicalMaterial({ color: 0x9fc6e8, roughness: 0.05, metalness: 0.1, clearcoat: 1 }));
      pane.position.set(sk.x, H + 0.06, z);
      g.add(pane);
    }
    for (const [w, d, x, z] of [
      [S.skyW + 0.3, 0.15, sk.x, rz0],
      [S.skyW + 0.3, 0.15, sk.x, rz1],
      [0.15, S.skyD + 0.3, rx0, sk.z],
      [0.15, S.skyD + 0.3, rx1, sk.z],
    ] as const)
      wall(w, 0.35, d, x, H + 0.1, z, frameM);
    // lights
    this.sunLight = new THREE.DirectionalLight(0xfff2e0, 3.2);
    this.sunLight.position.set(-30, 60, 40);
    g.add(this.sunLight, this.sunLight.target);
    this.skyLight = new THREE.HemisphereLight(0xbfd8ff, 0x5a6a50, 1.1);
    g.add(this.skyLight);
    // ---- the cloud deck: big soft billboards (fbm puffs), lit from the sun side
    this.cloudMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 1 } },
      vertexShader: /* glsl */ `attribute float aSeed; varying vec2 vUv; varying float vSeed;
        void main(){ vUv = uv; vSeed = aSeed;
          vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
          c.xy += position.xy * s;
          gl_Position = projectionMatrix * c; }`,
      fragmentShader: /* glsl */ `uniform float uA; varying vec2 vUv; varying float vSeed;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for(int i=0;i<5;i++){ s += a*n(p); p *= 2.07; a *= 0.5; } return s; }
        void main(){
          vec2 p = vUv - 0.5;
          float r = length(p) * 2.0;
          float d = fbm(p*3.0 + vSeed*17.0) - r*0.75;
          float a = smoothstep(0.0, 0.35, d) * uA;
          if (a < 0.003) discard;
          float lit = 0.82 + 0.25 * smoothstep(-0.4, 0.4, p.y + fbm(p*5.0 + vSeed)*0.3);
          gl_FragColor = vec4(vec3(1.0, 0.99, 0.97) * lit * 1.25, a);
        }`,
      transparent: true,
      depthWrite: false,
    });
    const NC = 220;
    const cg = new THREE.PlaneGeometry(1, 1);
    const seeds = new Float32Array(NC);
    this.clouds = new THREE.InstancedMesh(cg, this.cloudMat, NC);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < NC; i++) {
      const x = (hash(i * 1.9) - 0.5) * 160;
      const z = (hash(i * 3.7) - 0.5) * 160 + 10;
      const y = S.cloudY0 + hash(i * 5.3) * (S.cloudY1 - S.cloudY0);
      const s = 14 + hash(i * 7.7) * 22;
      m4.makeScale(s, s * 0.7, 1).setPosition(x, y, z);
      this.clouds.setMatrixAt(i, m4);
      seeds[i] = hash(i * 9.9);
    }
    cg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.clouds.frustumCulled = false;
    g.add(this.clouds);
  }
  static async build(sign: string) {
    const t = new Town();
    // the store's sign along the front parapet: big 3D letters
    const font = await blockFont({ depth: 0.25, bevel: 0.03 }, '/fonts/static/BigShoulders-900.ttf');
    const { geometry, width } = font.word(sign, { tracking: 0.06, anchor: 0.5 });
    const letters = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(IC.pinkDeep), roughness: 0.4, clearcoat: 0.6 }));
    // painted big on the roof, readable from the air (the camera comes in from the south, +z)
    const capH = 4.2;
    const fit = Math.min(capH, 34 / width);
    letters.scale.set(fit, fit, 0.3);
    letters.position.set(0, TOWN.roofY + 0.02, TOWN.skylight.z - 8);
    letters.rotation.x = -Math.PI / 2;
    t.group.add(letters);
    // and a pink band with a candy-stripe awning edge along the front
    const stripeC = document.createElement('canvas');
    stripeC.width = 512;
    stripeC.height = 64;
    const sc = stripeC.getContext('2d')!;
    for (let i = 0; i < 16; i++) {
      sc.fillStyle = i % 2 ? IC.cream : IC.pink;
      sc.fillRect(i * 32, 0, 32, 64);
    }
    const stripeT = new THREE.CanvasTexture(stripeC);
    stripeT.colorSpace = THREE.SRGBColorSpace;
    stripeT.wrapS = THREE.RepeatWrapping;
    stripeT.repeat.set(6, 1);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(44, 1.2), new THREE.MeshStandardMaterial({ map: stripeT, roughness: 0.6 }));
    stripe.position.set(0, TOWN.roofY - 1.1, TOWN.z1 + 0.17);
    t.group.add(stripe);
    return t;
  }
  setEnv(env: THREE.Texture, k = 0.6) {
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        m.envMap = env;
        m.envMapIntensity = k;
      }
    });
  }
  update(_t: number, o: { clouds: number; sun: number; outside: boolean }) {
    this.cloudMat.uniforms.uA.value = o.clouds;
    this.clouds.visible = o.clouds > 0.001;
    this.sunLight.intensity = 3.2 * o.sun;
    this.skyLight.intensity = 1.1 * o.sun;
    this.sky.visible = o.outside;
  }
}
