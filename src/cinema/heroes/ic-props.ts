import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { IC } from '../songs/icecream/palette.ts';
import { candy, jelly, satin, chrome, labelTexture, fitFont, CF, applyStudioEnv } from './ic-studio.ts';
import { solidScript } from '../kit/i18n.ts';
import { Sculpt, meshSculpt, chain, sphere, ellipsoid, vnoise3, type V3 } from './pieces-sculpt.ts';

/**
 * IC PROPS (No. 05 "Ice Cream", owner builder C): evolution's prizes from
 * verse 2, built as product-shot props. Builder A shows them behind ch2's
 * freezer doors; builder E's bridge pairs them with Mink's twists.
 *
 * Units: real size in METRES (a packet is 7 cm wide). Scale the group for a
 * macro set. Each prop's origin and facing are given below. Every material
 * gets the env you pass (three r186: see docs/07-cinema.md).
 *
 * ---------------------------------------------------------------- API
 *   SWEETENER PACKET (generic pastel, no brand): the "fake sugar"
 *     const p = new SweetenerPacket({ env, text, color? })   await p.ready
 *       text: PacketText { word, kcal, sub?, back?: string[] } (pass copy.ts)
 *       color: the packet's pastel (default IC.pink)
 *       origin: the packet's centre; face +z; 0.07 wide (x) x 0.05 tall (y)
 *     p.pose({ tear?: 0..1, t? })   tear = the top strip rips off along the tear line
 *     p.spout() -> world point of the torn opening (pour from here)
 *     p.backPanel() -> world point of the fine-print panel (on the back, -z)
 *   GRAIN STREAM (the sweetener pouring)
 *     const s = new GrainStream({ count?, color? }); group.add(s.points)
 *     s.pose({ t, t0, from: Vector3, floor: y, rate?: 0..1, spread? })  (world units)
 *   CHILI (a glossy red chili pepper, green calyx and stem)
 *     const c = new Chili({ env });   await c.ready
 *       origin: the stem end; the body lies along +x (0.12 long), curling a little toward -y
 *     c.pose({ t, heat: 0..1 })  heat = an inner ember glow, heat haze and rising
 *       wisps (the flare on "burn"); 0 = a plain beauty shot
 *     c.anchors() -> { tip, middle, stem } world points
 *   PILL PACK (a 28-day calendar blister pack, generic)
 *     const k = new PillPack({ env, days, title? });  await k.ready
 *       origin: the card's centre; blisters face +z; 0.1 wide x 0.075 tall
 *     k.pose({ popped: number of blisters already pushed out, from MON of week 1 })
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ================================================================ the sweetener packet
export interface PacketText {
  /** the big generic word on the front, e.g. 'SWEET' */
  word: string;
  /** the badge, e.g. '0 kcal' */
  kcal: string;
  /** a small line under the word, e.g. 'ZERO-CALORIE SWEETENER' */
  sub?: string;
  /** fine-print lines on the back panel */
  back?: string[];
  /** the tiny word printed by the tear line (default 'TEAR') */
  tear?: string;
}

/** ja/zh-Hans only: the packet's hero word asks for 700 (the CJK serif's bold, as Fraunces 700); `?packetbold=0` = before (400) */
const PACKET_WORD_BOLD = typeof location === 'undefined' || new URLSearchParams(location.search).get('packetbold') !== '0';
const PK = { w: 0.07, h: 0.05, puff: 0.0042, band: 0.0055, tearAt: 0.0175 };

/** the packet's size (m, unscaled; centred on its group's origin, its face in local x/y, the pillow along ±z) and
 *  `rough`, the most the crimp ridges and the paper's wrinkle add to the pillow (for stacking packets without contact) */
export const PACKET = { w: PK.w, h: PK.h, rough: 0.00065 };
/** the pillow's height above the packet's mid-plane at a point of its face (one side; the same on both) */
export function packetPuff(x: number, y: number) {
  const hw = PK.w / 2;
  const inner = PK.h / 2 - PK.band;
  if (Math.abs(x) > hw || Math.abs(y) >= inner) return 0;
  return PK.puff * Math.max(0, 1 - Math.pow(Math.abs(x / hw), 6)) * (1 - Math.pow(Math.abs(y) / inner, 3));
}

/** the packet's pillow surface (one side): z = side * puff * shape + crimp ridges */
function pillow(x0: number, x1: number, y0: number, y1: number, side: 1 | -1, nx = 56, ny = 40) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, nx, ny);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const hw = PK.w / 2;
  const hh = PK.h / 2;
  const inner = hh - PK.band;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const fx = 1 - Math.pow(Math.abs(x / hw), 6);
    const yi = Math.min(1, Math.abs(y) / inner);
    const fy = Math.abs(y) < inner ? 1 - Math.pow(yi, 3) : 0;
    let z = side * PK.puff * Math.max(0, fx) * fy;
    // crimped seals top and bottom: fine zigzag ridges (the same on both sides: sealed)
    const band = Math.abs(y) > inner ? Math.min(1, (Math.abs(y) - inner) / 0.0012) : 0;
    z += band * 0.00045 * (Math.abs(((x * 900) % 2) - 1) * 2 - 1);
    // a hair of wrinkle in the paper
    z += side * 0.00018 * Math.sin(x * 210 + y * 90) * fy;
    p.setZ(i, z);
    uv.setXY(i, side > 0 ? (x + hw) / PK.w : 1 - (x + hw) / PK.w, (y + hh) / PK.h);
  }
  if (side < 0) {
    // back faces -z: flip winding
    const idx = g.getIndex()!;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i + 1);
      idx.setX(i + 1, idx.getX(i + 2));
      idx.setX(i + 2, a);
    }
  }
  g.computeVertexNormals();
  return g;
}

export class SweetenerPacket {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private strip = new THREE.Group();
  private stripPivot = V(-PK.w / 2, PK.h / 2 - PK.tearAt, 0);
  constructor(o: { env: THREE.Texture; text: PacketText; color?: string; renderer?: THREE.WebGLRenderer }) {
    const env = o.env;
    const col = o.color ?? IC.pink;
    const body = new THREE.Group();
    this.group.add(body, this.strip);
    const front = satin(0xffffff, env, { roughness: 0.48, env: 0.5 });
    const back = satin(0xffffff, env, { roughness: 0.5, env: 0.45 });
    front.side = THREE.FrontSide;
    back.side = THREE.FrontSide;
    const yTear = PK.h / 2 - PK.tearAt;
    body.add(new THREE.Mesh(pillow(-PK.w / 2, PK.w / 2, -PK.h / 2, yTear, 1), front), new THREE.Mesh(pillow(-PK.w / 2, PK.w / 2, -PK.h / 2, yTear, -1), back));
    // the tear strip (its pivot at the left end of the tear line)
    const sf = new THREE.Mesh(pillow(-PK.w / 2, PK.w / 2, yTear, PK.h / 2, 1, 56, 10), front);
    const sb = new THREE.Mesh(pillow(-PK.w / 2, PK.w / 2, yTear, PK.h / 2, -1, 56, 10), back);
    for (const m of [sf, sb]) m.position.sub(this.stripPivot);
    this.strip.position.copy(this.stripPivot);
    this.strip.add(sf, sb);
    const tx = o.text;
    this.ready = Promise.all([
      labelTexture(1400, 1000, (c, w, h) => {
        // front: the pastel field, a soft sheen band, the generic word, the 0 kcal badge
        c.fillStyle = col;
        c.fillRect(0, 0, w, h);
        const g = c.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, 'rgba(255,255,255,0.22)');
        g.addColorStop(0.5, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.06)');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        // crimp bands: slightly darker, with a printed dotted seal line
        c.fillStyle = 'rgba(0,0,0,0.07)';
        c.fillRect(0, 0, w, h * (PK.band / PK.h));
        c.fillRect(0, h - h * (PK.band / PK.h), w, h * (PK.band / PK.h));
        // the tear line: a row of tiny dashes and a little scissors-free notch mark
        c.strokeStyle = 'rgba(27,20,32,0.35)';
        c.setLineDash([10, 9]);
        c.lineWidth = 3;
        const ty = h * (PK.tearAt / PK.h);
        c.beginPath();
        c.moveTo(20, ty);
        c.lineTo(w - 20, ty);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = 'rgba(27,20,32,0.55)';
        c.font = `500 30px ${CF.mono}`;
        c.textAlign = 'left';
        c.fillText(tx.tear ?? 'TEAR', 34, ty - 14);
        // white rounded panel
        const px = w * 0.08;
        const py = h * 0.27;
        const pw = w * 0.84;
        const ph = h * 0.6;
        c.fillStyle = 'rgba(255,253,248,0.94)';
        roundRect(c, px, py, pw, ph, 60);
        c.fill();
        // the word
        c.fillStyle = IC.ink;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        // in Japanese and Chinese the word's face is the language's serif (kit/i18n.ts mapFont): asked at the alias's own
        // weight (Fraunces 700), not the unset 400 (sweep 10 round 10; English unchanged: solidScript() is false there)
        const wordW = solidScript() && PACKET_WORD_BOLD ? 'italic 700' : 'italic';
        const fs = fitFont(c, tx.word, CF.serifBold, 250, pw * 0.62, wordW);
        c.font = `${wordW} ${fs}px ${CF.serifBold}`;
        c.fillText(tx.word, px + pw * 0.37, py + ph * 0.42);
        if (tx.sub) {
          const ss = fitFont(c, tx.sub, CF.mono, 38, pw * 0.62);
          c.font = `500 ${ss}px ${CF.mono}`;
          c.fillStyle = 'rgba(27,20,32,0.75)';
          c.fillText(tx.sub, px + pw * 0.37, py + ph * 0.8);
        }
        // the badge: a mint disc with 0 kcal
        const bx = px + pw * 0.82;
        const by = py + ph * 0.48;
        const br = ph * 0.38;
        c.fillStyle = IC.mintDeep;
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#FFFFFF';
        c.beginPath();
        c.arc(bx, by, br * 0.86, 0, Math.PI * 2);
        c.lineWidth = 6;
        c.strokeStyle = '#FFFFFF';
        c.stroke();
        const [num, unit] = splitKcal(tx.kcal);
        c.font = `900 ${br * 1.05}px ${CF.display}`;
        c.fillText(num, bx, by - br * 0.12);
        c.font = `500 ${br * 0.3}px ${CF.mono}`;
        c.fillText(unit, bx, by + br * 0.5);
        // a little sparkle (the "sweet" ding)
        star(c, px + pw * 0.08, py + ph * 0.18, 34, '#FFFFFF');
        star(c, px + pw * 0.64, py + ph * 0.12, 22, col);
      }, o.renderer),
      labelTexture(1400, 1000, (c, w, h) => {
        // back: paper white, a pastel border, the fine-print panel
        c.fillStyle = '#FBF7EF';
        c.fillRect(0, 0, w, h);
        c.fillStyle = col;
        c.fillRect(0, 0, w, h * 0.12);
        c.fillRect(0, h * 0.9, w, h * 0.1);
        const lines = tx.back ?? [];
        c.fillStyle = IC.ink;
        c.textAlign = 'left';
        c.textBaseline = 'alphabetic';
        // nutrition-label style box
        const bx = w * 0.09;
        const by = h * 0.2;
        const bw = w * 0.82;
        c.strokeStyle = IC.ink;
        c.lineWidth = 7;
        c.strokeRect(bx, by, bw, h * 0.64);
        let y = by + 92;
        lines.forEach((ln, i) => {
          const big = i === 0;
          const sz = fitFont(c, ln, big ? CF.display : CF.mono, big ? 92 : 62, bw - 70, big ? '900' : '500');
          c.font = `${big ? 900 : 500} ${sz}px ${big ? CF.display : CF.mono}`;
          c.fillText(ln, bx + 34, y);
          y += big ? 40 : 18;
          c.fillRect(bx + 20, y, bw - 40, big ? 10 : 4);
          y += big ? 90 : 80;
        });
      }, o.renderer),
    ]).then(([tf, tb]) => {
      front.map = tf;
      back.map = tb;
      front.needsUpdate = true;
      back.needsUpdate = true;
      applyStudioEnv(this.group, env);
    });
  }
  pose(p: { tear?: number; t?: number }) {
    const k = Math.min(1, Math.max(0, p.tear ?? 0));
    // the strip peels from the right end, hinging at the left, and lifts away
    this.strip.rotation.set(0, -k * 0.6, k * 1.15);
    this.strip.position.copy(this.stripPivot).add(V(-k * 0.01, k * 0.012, k * 0.02));
    this.strip.visible = k < 0.98;
  }
  spout() {
    return this.group.localToWorld(V(PK.w * 0.25, PK.h / 2 - PK.tearAt + 0.001, 0));
  }
  backPanel() {
    return this.group.localToWorld(V(0, 0, -0.004));
  }
  static readonly SIZE = { w: PK.w, h: PK.h };
}

function splitKcal(s: string): [string, string] {
  const m = s.match(/^(\S+)\s+(.*)$/);
  return m ? [m[1], m[2]] : [s, ''];
}
export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.save();
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.22 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.restore();
}

// ================================================================ the grain stream (sweetener pouring)
export class GrainStream {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(o: { count?: number; color?: THREE.ColorRepresentation; size?: number } = {}) {
    const n = o.count ?? 900;
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) seed.set([i / n, h1(i * 3.1), h1(i * 7.7), h1(i * 1.3)], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uFrom: { value: new THREE.Vector3() },
        uFloor: { value: -1 },
        uRate: { value: 1 },
        uSpread: { value: 0.004 },
        uSize: { value: o.size ?? 0.0009 },
        uColor: { value: new THREE.Color(o.color ?? 0xfffcf4) },
        uPxH: { value: 1080 },
        uFov: { value: 0.6 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float uT, uFloor, uRate, uSpread, uSize, uPxH, uFov; uniform vec3 uFrom; varying float vA;
        void main(){
          // a particle leaves the spout every (1/n) of a 0.9 s cycle; it falls under gravity
          float cyc = 0.9;
          float age = mod(uT - seed.x*cyc, cyc);
          float born = uT - age;
          vec3 v0 = vec3((seed.y-0.5)*0.05, -0.02 - 0.05*seed.z, (seed.w-0.5)*0.05);
          vec3 p = uFrom + v0*age + vec3(0.0, -4.9*age*age, 0.0);
          p.xz += (vec2(seed.y, seed.w)-0.5) * uSpread * (1.0 + age*6.0);
          vA = step(seed.z, uRate) * step(0.0, uT) * step(uFloor, p.y);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uSize * uPxH / (-mv.z * uFov), 1.0, 6.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main(){ if(vA < 0.5) discard; vec2 c = gl_PointCoord - 0.5; if(dot(c,c) > 0.25) discard; gl_FragColor = vec4(uColor*1.4, 1.0); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
  }
  pose(p: { t: number; t0: number; from: THREE.Vector3; floor: number; rate?: number; spread?: number; pxH?: number; fov?: number }) {
    const u = this.mat.uniforms;
    u.uT.value = p.t - p.t0;
    u.uFrom.value.copy(p.from);
    u.uFloor.value = p.floor;
    u.uRate.value = p.rate ?? 1;
    u.uSpread.value = p.spread ?? 0.004;
    if (p.pxH) u.uPxH.value = p.pxH;
    if (p.fov) u.uFov.value = Math.tan((p.fov * Math.PI) / 360) * 2;
  }
}

// ================================================================ the chili
/** the chili's centreline (stem end at the origin, along +x, curling down at the tip) */
function chiliCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, -0.002, 0), V(0.05, -0.006, 0.002), V(0.08, -0.014, 0.003), V(0.104, -0.026, 0.001), V(0.12, -0.042, -0.002)], false, 'centripetal');
}

export class Chili {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private body?: THREE.Mesh;
  private bodyMat: THREE.MeshPhysicalMaterial;
  private wisps: THREE.Mesh[] = [];
  private haze: THREE.Mesh;
  private heatU = { uHeat: { value: 0 }, uT: { value: 0 } };
  private curve = chiliCurve();
  constructor(o: { env: THREE.Texture }) {
    const env = o.env;
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x9a0710),
      roughness: 0.16,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      sheen: 0.5,
      sheenColor: new THREE.Color(0xff5a3c),
      sheenRoughness: 0.4,
      envMap: env,
      envMapIntensity: 1.1,
      emissive: new THREE.Color(0xff3a08),
      emissiveIntensity: 0,
    });
    const hu = this.heatU;
    this.bodyMat.onBeforeCompile = (sh) => {
      sh.uniforms.uHeat = hu.uHeat;
      sh.uniforms.uT = hu.uT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; attribute float ao; varying float vAO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vAO = ao;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uHeat, uT; varying vec3 vObj; varying float vAO;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           // the ember: hot veins that crawl along the pod when it flares
           float vein = 0.5 + 0.5*sin(vObj.x*260.0 - uT*7.0 + sin(vObj.y*400.0 + vObj.z*300.0)*1.6);
           totalEmissiveRadiance = vec3(1.0, 0.28, 0.04) * uHeat * (0.08 + 0.9*pow(vein, 8.0)) * 1.4;
           diffuseColor.rgb *= mix(0.55, 1.0, vAO);`,
        );
    };
    const green = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0x3f7a22), roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: env, envMapIntensity: 0.8 });
    // heat haze: a transmissive sheet with a moving wavy normal map (it really refracts what's behind)
    const nm = hazeNormal();
    const hazeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0, ior: 1.12, thickness: 0.02, normalMap: nm, normalScale: new THREE.Vector2(0.9, 0.9), envMap: env, envMapIntensity: 0, transparent: true, opacity: 1, depthWrite: false, specularIntensity: 0 });
    this.haze = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), hazeMat);
    this.haze.position.set(0.06, 0.05, 0.0);
    this.haze.visible = false;
    this.group.add(this.haze);
    // the rising wisps: additive ribbons of orange light
    const wispMat = new THREE.ShaderMaterial({
      uniforms: { uHeat: hu.uHeat, uT: hu.uT, uSeed: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uHeat, uT, uSeed; varying vec2 vUv;
        float n2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(n2(i), n2(i+vec2(1,0)), f.x), mix(n2(i+vec2(0,1)), n2(i+vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 uv = vUv; float y = uv.y;
          float x = uv.x - 0.5 + 0.18*sin(y*7.0 - uT*5.0 + uSeed*6.0) * y;
          float n = vn(vec2(uv.x*6.0 + uSeed*13.0, y*5.0 - uT*3.2));
          float core = exp(-pow(x/(0.07 + 0.1*y), 2.0)) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.45, 1.0, y));
          float a = core * smoothstep(0.4, 0.85, n + 0.3*(1.0-y)) * uHeat;
          vec3 col = mix(vec3(1.0, 0.7, 0.35), vec3(1.0, 0.25, 0.05), y);
          gl_FragColor = vec4(col * a * 0.45, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i++) {
      const m = wispMat.clone();
      m.uniforms.uHeat = hu.uHeat;
      m.uniforms.uT = hu.uT;
      m.uniforms.uSeed = { value: i * 1.37 };
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.06), m);
      const u = 0.25 + i * 0.18;
      const p = this.curve.getPointAt(u);
      w.position.set(p.x, p.y + 0.035, p.z + (i % 2 ? 0.004 : -0.004));
      w.visible = false;
      this.wisps.push(w);
      this.group.add(w);
    }
    const bodyMat = this.bodyMat;
    this.ready = (async () => {
      // the pod: a tapered tube along the curve, with three soft lobes and a few creases
      const S = new Sculpt();
      const curve = this.curve;
      const N = 18;
      const pts: V3[] = [];
      const rad: number[] = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const p = curve.getPointAt(u);
        pts.push([p.x, p.y, p.z]);
        // shoulders near the stem, a long taper to a pointed tip
        const r = 0.0135 * Math.pow(Math.max(0, 1 - u), 0.62) * (0.82 + 0.25 * Math.sin(Math.min(1, u * 4) * Math.PI * 0.5)) + 0.0006;
        rad.push(r);
      }
      S.add(chain(pts, rad, 0.003), 0, 0.002);
      // the rounded shoulder that meets the calyx
      S.add(ellipsoid([0.004, 0, 0], [0.008, 0.0125, 0.0125]), 0, 0.004);
      S.noise((x, y, z) => {
        // three lobes (angle around the local axis ~ atan2(z, y)) and long creases
        const a = Math.atan2(z, y + 0.006 * x * 10);
        return -0.0007 * Math.cos(3 * a + x * 30) + 0.00035 * (vnoise3(x * 160, y * 160, z * 160) - 0.5);
      }, 0.0012);
      S.bounds([-0.012, -0.06, -0.02], [0.13, 0.02, 0.02]);
      const pod = meshSculpt(S, 0.0011, 1, { aoScale: 0.004 });
      const body = new THREE.Mesh(pod.geometry, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;
      this.body = body;
      this.group.add(body);
      // the calyx (five lobes hugging the shoulder) and a curved stem
      const C = new Sculpt();
      C.add(ellipsoid([-0.003, 0, 0], [0.004, 0.011, 0.011]), 0, 0.002);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        C.add(ellipsoid([0.001, Math.cos(a) * 0.009, Math.sin(a) * 0.009], [0.0055, 0.0042, 0.0042]), 0, 0.003);
      }
      C.add(chain([[-0.004, 0, 0], [-0.012, 0.004, 0], [-0.02, 0.012, 0.002], [-0.024, 0.022, 0.004]], [0.0028, 0.0024, 0.002, 0.0019], 0.002), 0, 0.003);
      C.add(sphere([-0.024, 0.022, 0.004], 0.0022), 0, 0.001);
      C.bounds([-0.03, -0.016, -0.016], [0.01, 0.028, 0.016]);
      const cal = meshSculpt(C, 0.0008, 1, { aoScale: 0.003 });
      const cm = new THREE.Mesh(cal.geometry, green);
      cm.castShadow = true;
      this.group.add(cm);
      applyStudioEnv(this.group, env);
    })();
  }
  pose(p: { t: number; heat: number }) {
    const h = Math.max(0, Math.min(1, p.heat));
    this.heatU.uHeat.value = h;
    this.heatU.uT.value = p.t;
    this.bodyMat.emissiveIntensity = h > 0 ? 1 : 0;
    for (const w of this.wisps) w.visible = h > 0.02;
    this.haze.visible = h > 0.05;
    const nm = (this.haze.material as THREE.MeshPhysicalMaterial).normalMap!;
    nm.offset.set(Math.sin(p.t * 1.3) * 0.1, -p.t * 0.45);
    (this.haze.material as THREE.MeshPhysicalMaterial).normalScale.setScalar(1.2 * h);
  }
  anchors() {
    const w = (u: number) => this.group.localToWorld(this.curve.getPointAt(u));
    return { tip: w(1), middle: w(0.5), stem: this.group.localToWorld(V(-0.024, 0.022, 0.004)) };
  }
}

function hazeNormal() {
  const N = 128;
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      const nx = Math.sin(u * Math.PI * 6 + Math.sin(v * Math.PI * 4) * 1.5) * 0.5 + Math.sin(u * Math.PI * 14 + v * 9) * 0.2;
      const ny = Math.cos(v * Math.PI * 8 + Math.sin(u * Math.PI * 6) * 1.2) * 0.5;
      d.set([Math.round(128 + 120 * nx * 0.7), Math.round(128 + 120 * ny * 0.7), 255, 255], (y * N + x) * 4);
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// ================================================================ the pill pack
const PP = { w: 0.1, h: 0.075, cols: 7, rows: 4 };

export class PillPack {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private pills: THREE.Mesh[] = [];
  private domes: THREE.Mesh[] = [];
  constructor(o: { env: THREE.Texture; days: string[]; title?: string; color?: string; renderer?: THREE.WebGLRenderer }) {
    const env = o.env;
    const col = o.color ?? IC.lilac;
    const cardMat = satin(0xffffff, env, { roughness: 0.4, env: 0.5 });
    const card = new THREE.Mesh(new RoundedBoxGeometry(PP.w, PP.h, 0.0012, 2, 0.0005), cardMat);
    this.group.add(card);
    // the foil back (silver)
    const foil = new THREE.Mesh(new THREE.PlaneGeometry(PP.w * 0.98, PP.h * 0.98), chrome(env, { roughness: 0.35, color: 0xd8dbe2 }));
    foil.rotation.y = Math.PI;
    foil.position.z = -0.0007;
    this.group.add(foil);
    const domeG = new THREE.SphereGeometry(0.0046, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    domeG.rotateX(Math.PI / 2);
    domeG.scale(1, 1, 0.75);
    const domeM = jelly(0xffffff, env, { transmission: 0.95, thickness: 0.001, roughness: 0.05 });
    const pillG = new THREE.SphereGeometry(0.0034, 24, 12);
    pillG.scale(1, 1, 0.42);
    const pillM = candy(IC.cream, env, { roughness: 0.35, clearcoat: 0.4 });
    const pillLast = candy(IC.mint, env, { roughness: 0.35, clearcoat: 0.4 });
    const gx = PP.w * 0.12;
    const gy = PP.h * 0.15;
    const sx = (PP.w * 0.84) / (PP.cols - 1);
    const sy = (PP.h * 0.6) / (PP.rows - 1);
    for (let r = 0; r < PP.rows; r++)
      for (let c = 0; c < PP.cols; c++) {
        const x = -PP.w / 2 + gx * 0.6 + c * sx;
        const y = PP.h / 2 - gy - 0.012 - r * sy;
        const d = new THREE.Mesh(domeG, domeM);
        d.position.set(x, y, 0.0006);
        const p = new THREE.Mesh(pillG, r === PP.rows - 1 ? pillLast : pillM);
        p.position.set(x, y, 0.0022);
        this.group.add(d, p);
        this.domes.push(d);
        this.pills.push(p);
      }
    this.ready = labelTexture(1400, 1050, (c, w, h) => {
      c.fillStyle = col;
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(c, 24, 24, w - 48, h - 48, 40);
      c.fill();
      c.fillStyle = IC.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const days = o.days;
      for (let k = 0; k < PP.cols; k++) {
        const x = ((gx * 0.6 + k * sx) / PP.w) * w;
        c.font = `500 44px ${CF.mono}`;
        c.fillText(days[k % days.length] ?? '', x, h * 0.085);
      }
      // a soft ring under each blister
      for (let r = 0; r < PP.rows; r++)
        for (let k = 0; k < PP.cols; k++) {
          const x = ((gx * 0.6 + k * sx) / PP.w) * w;
          const y = ((gy + 0.012 + r * sy) / PP.h) * h;
          c.strokeStyle = 'rgba(27,20,32,0.25)';
          c.lineWidth = 5;
          c.beginPath();
          c.arc(x, y, 72, 0, Math.PI * 2);
          c.stroke();
        }
      if (o.title) {
        c.font = `900 66px ${CF.display}`;
        c.fillText(o.title, w / 2, h * 0.93);
      }
      // a little arrow: start here
      c.fillStyle = IC.pinkDeep;
      c.beginPath();
      c.moveTo(w * 0.02, h * 0.2);
      c.lineTo(w * 0.055, h * 0.24);
      c.lineTo(w * 0.02, h * 0.28);
      c.fill();
    }, o.renderer).then((tex) => {
      cardMat.map = tex;
      cardMat.needsUpdate = true;
      applyStudioEnv(this.group, env);
    });
  }
  pose(p: { popped?: number }) {
    const n = Math.max(0, Math.floor(p.popped ?? 0));
    this.pills.forEach((pl, i) => {
      // calendar order: row by row from the top-left
      pl.visible = i >= n;
      this.domes[i].scale.set(1, 1, i < n ? 0.25 : 1);
    });
  }
  static readonly SIZE = { w: PP.w, h: PP.h };
}
