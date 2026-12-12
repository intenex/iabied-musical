import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../palette.ts';
import { candy, chrome } from '../../../heroes/ic-studio.ts';
import { Dust } from '../../../dust.ts';
import { enableShadows, SpotBeam } from '../../../heroes/gh-chess.ts';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/**
 * VERSE 2 sets (builder C): the glossy toy-store showroom where EVOLUTION's
 * capsule machine stands under a pink spotlight, the product pedestals the
 * prizes land on, the sparkle bokeh, and the light rig (a soft-shadowed key,
 * coloured rims, a top spot, a fill) shared by every v2/pre shot.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** THE SHOWROOM'S FAR SIDE (sweep 10 round 8, third builder; `&drape=0` shows the before: a floor in a void, one
 *  glow card). A stage drape in the film's deep rose hangs just past the floor's far edge (`back` m behind it), from
 *  the floor up out of every frame: soft vertical pleats (`pleat` m deep, `freq` per m, a slow wander so no two are
 *  alike) that take the glow behind the machine (the halo's own colour, strength, place and size, so I_RISE and
 *  I_STEP still drive it), `glowK` of the old glow at its heart and `spread` times its width, and a dim rose
 *  `amb` everywhere else, so the room has a far side even where the glow does not reach. Shaded in its own shader
 *  (no scene light), nothing moves. Tried: amb 0.3, glowK 0.9, spread 1.25, freq 2.4 (a loud red
 *  theatre curtain lit end to end, its pleats a regular stripe). Look-dev: `&drape=amb:0.2,glowK:0.9,spread:1.2,pleat:0.12,freq:2.4,color:6A2050`. */
const DRAPE_Q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('drape');
export const SHOW_DRAPE = { on: DRAPE_Q !== '0', back: 0.2, color: '#6A2050', amb: 0.12, glowK: 0.75, spread: 0.9, pleat: 0.12, freq: 1.8 };
if (DRAPE_Q && DRAPE_Q !== '0' && DRAPE_Q !== '1')
  for (const kv of DRAPE_Q.split(',')) {
    const [k, v] = kv.split(':');
    if (k === 'amb' || k === 'glowK' || k === 'spread' || k === 'pleat' || k === 'freq' || k === 'back') SHOW_DRAPE[k] = Number(v);
    else if (k === 'color') SHOW_DRAPE.color = '#' + v;
  }

/** a seamless sweep (floor curving up into a back wall), gradient-coloured, glossy floor */
export class Showroom {
  readonly group = new THREE.Group();
  readonly floorMat: THREE.MeshPhysicalMaterial;
  readonly wallMat: THREE.MeshStandardMaterial;
  readonly dust: Dust;
  readonly dust2: Dust;
  floor!: THREE.Mesh;
  mirror?: Reflector;
  halo!: THREE.Mesh;
  drape?: THREE.Mesh;
  beam!: SpotBeam;
  constructor(env: THREE.Texture, lens: Record<string, THREE.IUniform>, o: { floor?: string; wall?: string; wallHi?: string; z0?: number; radius?: number; mirror?: boolean; mirrorTint?: string; halo?: string; drape?: boolean } = {}) {
    // the sweep's profile in (z, y): flat floor from front to z0, a quarter circle, a wall up to 14
    const R = o.radius ?? 4;
    const z0 = o.z0 ?? -3;
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(14, 0));
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * (Math.PI / 2);
      pts.push(new THREE.Vector2(z0 - Math.sin(a) * R, R - Math.cos(a) * R));
    }
    pts.push(new THREE.Vector2(z0 - R, 16));
    const w = 40;
    const nx = 2;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const cLo = new THREE.Color(o.wall ?? '#5E1D40');
    const cHi = new THREE.Color(o.wallHi ?? '#12050D');
    for (let j = 0; j < pts.length; j++) {
      for (let i = 0; i <= nx; i++) {
        pos.push(-w / 2 + (i / nx) * w, pts[j].y, pts[j].x);
        const k = Math.min(1, pts[j].y / 9);
        const c = cLo.clone().lerp(cHi, Math.pow(k, 0.7));
        col.push(c.r, c.g, c.b);
      }
      if (j < pts.length - 1)
        for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i;
          const b = a + nx + 1;
          idx.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, envMap: env, envMapIntensity: 0.15 });
    const sweep = new THREE.Mesh(g, this.wallMat);
    sweep.receiveShadow = true;
    // the floor: a lit lacquer plane (pools of light, shadows) that is a little see-through,
    // over a real mirror (Reflector): the machine's reflection shows through the gloss
    this.floorMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.floor ?? '#B4447C'), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 0.35, transparent: true, opacity: o.mirror === false ? 1 : 0.8, depthWrite: true });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, 14 - z0), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.0008, (14 + z0) / 2);
    floor.receiveShadow = true;
    this.floor = floor;
    this.group.add(sweep, floor);
    if (o.mirror !== false) {
      const mirror = new Reflector(new THREE.PlaneGeometry(w, 14 - z0), { textureWidth: 1024, textureHeight: 1024, color: new THREE.Color(o.mirrorTint ?? '#E8B0CC'), clipBias: 0.002 });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.set(0, -0.0005, (14 + z0) / 2);
      // the lit floor must not occlude the reflection pass
      const before = mirror.onBeforeRender.bind(mirror);
      mirror.onBeforeRender = (...args: Parameters<typeof before>) => {
        const v = floor.visible;
        floor.visible = false;
        before(...args);
        floor.visible = v;
      };
      this.mirror = mirror;
      this.group.add(mirror);
    }
    // a soft light pool on the backdrop behind the hero (an emissive radial card on the wall)
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(o.halo ?? '#FF7FB8') }, uAmt: { value: 0.6 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uAmt; varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float a = exp(-r*r*3.2) * (1.0 - smoothstep(0.85, 1.0, r)); gl_FragColor = vec4(uCol * a * uAmt, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.scale.set(9, 7, 1);
    halo.position.set(0, 3.2, z0 - R - 0.02 + 0.05);
    this.halo = halo;
    this.group.add(halo);
    if (o.drape && SHOW_DRAPE.on) {
      // SHOW_DRAPE: the stage drape past the floor's far edge, lit by the halo's glow (shares its uniforms and transform)
      const D = SHOW_DRAPE;
      const hu = (halo.material as THREE.ShaderMaterial).uniforms;
      const dg = new THREE.PlaneGeometry(w, 16, 320, 1);
      dg.translate(0, 8, 0);
      const drape = new THREE.Mesh(
        dg,
        new THREE.ShaderMaterial({
          uniforms: { uCol: hu.uCol, uAmt: hu.uAmt, uHp: { value: halo.position }, uHs: { value: halo.scale }, uBase: { value: new THREE.Color(D.color) }, uAmb: { value: D.amb }, uK: { value: D.glowK }, uSpread: { value: D.spread }, uDepth: { value: D.pleat }, uFreq: { value: D.freq } },
          vertexShader: /* glsl */ `
            uniform float uDepth; uniform float uFreq;
            varying vec3 vP; varying float vSlope;
            float ph(float x){ return x * uFreq * 6.2832 + 2.2 * sin(x * 0.41) + 1.1 * sin(x * 1.37 + 2.0); }
            void main(){
              vec3 p = position;
              float a = ph(p.x);
              p.z += uDepth * (0.7 + 0.3 * sin(p.x * 0.53)) * sin(a);
              float da = uFreq * 6.2832 + 2.2 * 0.41 * cos(p.x * 0.41) + 1.1 * 1.37 * cos(p.x * 1.37 + 2.0);
              float dk = 0.7 + 0.3 * sin(p.x * 0.53);
              vSlope = uDepth * dk * cos(a) * da;
              vP = p;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uCol; uniform float uAmt; uniform vec3 uHp; uniform vec3 uHs; uniform vec3 uBase;
            uniform float uAmb; uniform float uK; uniform float uSpread;
            varying vec3 vP; varying float vSlope;
            void main(){
              // the pleat's facing: light from the front, a little from the right; the hollows darker, but on average the drape
              // keeps the old glow's light (so the cuts into the showroom are no darker: 47.57, 56.10, 69.30)
              vec3 n = normalize(vec3(-vSlope, 0.0, 1.0));
              float face = clamp(dot(n, normalize(vec3(0.25, 0.1, 1.0))), 0.0, 1.0);
              float shade = 0.62 + 0.5 * pow(face, 3.0);
              vec2 q = (vP.xy - uHp.xy) / (uHs.xy * uSpread);
              float r = length(q) * 2.0;
              float g = exp(-r * r * 3.2) * uAmt * uK;
              // a dim rose everywhere, darker toward the top
              float up = 1.0 - smoothstep(1.0, 11.0, vP.y) * 0.7;
              vec3 c = uBase * uAmb * up * shade + uCol * g * shade;
              gl_FragColor = vec4(c, 1.0);
            }`,
        }),
      );
      drape.position.set(0, 0, z0 - D.back);
      this.drape = drape;
      this.group.add(drape);
    }
    this.beam = new SpotBeam();
    this.group.add(this.beam.mesh);
    // sparkle bokeh: far pink and near white motes
    this.dust = new Dust(lens, 260, V(14, 6, 6), new THREE.Color(1.0, 0.55, 0.78));
    this.dust.points.position.set(0, 2.6, z0 - 1.5);
    this.dust.mat.uniforms.uScale.value = 1.6;
    this.dust.mat.uniforms.uAmt.value = 0.45;
    this.dust2 = new Dust(lens, 120, V(6, 3, 3), new THREE.Color(1.0, 0.95, 0.9));
    this.dust2.points.position.set(0, 1.2, 2.2);
    this.dust2.mat.uniforms.uScale.value = 0.6;
    this.dust2.mat.uniforms.uAmt.value = 0.1;
    this.group.add(this.dust.points, this.dust2.points);
  }
  update(t: number) {
    this.dust.update(t);
    this.dust2.update(t);
  }
}

/** a product pedestal: a chrome-rimmed candy turntable */
export class Pedestal {
  readonly group = new THREE.Group();
  readonly top: THREE.Group = new THREE.Group();
  readonly height: number;
  constructor(env: THREE.Texture, o: { r?: number; h?: number; color?: string; rim?: boolean } = {}) {
    const r = o.r ?? 0.5;
    const h = (this.height = o.h ?? 0.35);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 96, 1), candy(o.color ?? IC.mint, env, { roughness: 0.26 }));
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.018, 12, 96), chrome(env));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = h;
    const base = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, 0.014, 12, 96), chrome(env));
    base.rotation.x = Math.PI / 2;
    base.position.y = 0.012;
    this.top.position.y = h;
    this.group.add(body, base, this.top);
    if (o.rim !== false) this.group.add(rim);
  }
}

export interface SpotSpec {
  pos: THREE.Vector3Like;
  target: THREE.Vector3Like;
  color?: THREE.ColorRepresentation;
  power?: number;
  angle?: number;
  penumbra?: number;
}
export interface RigSet {
  key?: SpotSpec & { soft?: number };
  rimA?: SpotSpec;
  rimB?: SpotSpec;
  top?: SpotSpec;
  fill?: number;
  fillSky?: THREE.ColorRepresentation;
  fillGround?: THREE.ColorRepresentation;
  sub?: { k: number; n: number };
}

const GOLD = Math.PI * (3 - Math.sqrt(5));

/** the light rig: a soft-shadowed key, two coloured rims, a top spot and a hemisphere fill */
export class Rig {
  readonly group = new THREE.Group();
  readonly key: THREE.SpotLight;
  readonly rimA: THREE.SpotLight;
  readonly rimB: THREE.SpotLight;
  readonly top: THREE.SpotLight;
  readonly fill: THREE.HemisphereLight;
  constructor(r: THREE.WebGLRenderer, shadow = 2048) {
    enableShadows(r);
    const mk = (cast: boolean) => {
      const s = new THREE.SpotLight(0xffffff, 0, 0, 0.5, 0.5, 2);
      if (cast) {
        s.castShadow = true;
        s.shadow.mapSize.set(shadow, shadow);
        s.shadow.bias = -0.0002;
        s.shadow.normalBias = 0.015;
        s.shadow.camera.near = 0.3;
        s.shadow.camera.far = 40;
      }
      this.group.add(s, s.target);
      return s;
    };
    this.key = mk(true);
    this.rimA = mk(false);
    this.rimB = mk(false);
    this.top = mk(true);
    this.top.shadow.mapSize.set(1024, 1024);
    this.fill = new THREE.HemisphereLight(0xffffff, 0x000000, 0);
    this.group.add(this.fill);
  }
  set(p: RigSet) {
    const spot = (L: THREE.SpotLight, s: SpotSpec | undefined, soft = 0) => {
      if (!s) {
        L.intensity = 0;
        L.visible = false;
        return;
      }
      L.visible = true;
      L.position.set(s.pos.x, s.pos.y, s.pos.z);
      // soft shadows: jitter the key's position over a disc across the sub-frames
      if (soft > 0 && p.sub) {
        const rr = Math.sqrt((p.sub.k + 0.5) / p.sub.n) * soft;
        const th = p.sub.k * GOLD;
        L.position.x += Math.cos(th) * rr;
        L.position.z += Math.sin(th) * rr;
      }
      L.target.position.set(s.target.x, s.target.y, s.target.z);
      L.color.set(s.color ?? 0xffffff);
      L.intensity = s.power ?? 100;
      L.angle = s.angle ?? 0.5;
      L.penumbra = s.penumbra ?? 0.5;
    };
    spot(this.key, p.key, p.key?.soft ?? 0);
    spot(this.rimA, p.rimA);
    spot(this.rimB, p.rimB);
    spot(this.top, p.top);
    this.fill.intensity = p.fill ?? 0;
    this.fill.color.set(p.fillSky ?? 0xffe6f0);
    this.fill.groundColor.set(p.fillGround ?? 0x200a18);
  }
}

/** a little chrome-and-pink marquee sign with bulbs around it (the WANT light) */
export function marqueeFrame(env: THREE.Texture, w: number, h: number, d: number, color: string) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h) * 0.12), candy(color, env, { roughness: 0.25 }));
  box.castShadow = true;
  g.add(box);
  return g;
}
