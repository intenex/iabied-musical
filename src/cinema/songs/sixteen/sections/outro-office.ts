import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';
import { OUTRO } from '../copy.ts';
import { DeskCalendar, Windows } from './outro-sheet.ts';

/**
 * O9 · THE OFFICE AT MORNING (sweep 7: rebuilt from a flat sill, a two-box laptop and one flat wall of windows, the
 * film's plainest shot). A desk at a tall office window, low morning sun coming in through it: the mullions throw long
 * shadow bars across the oak, the laptop, the mug and the calendar cast real shadows toward the lens and are rimmed by
 * the sun; a mug of coffee breathes a little backlit steam (the engineers' coffee, a few days on, somewhere else); across
 * the street a glass tower whose screens flip one by one to UPGRADED, a second tower behind it in the morning haze, the
 * sun's glow at the top left of the sky. Local coordinates: the desk top at y = DESK.top, the window plane at z = WIN.z,
 * x across the window; the outro places the group at OFFICE_AT and its cameras in the same frame.
 * Tweak: SUN (direction, colour, power, shadow softness), FILL (the room's bounce that keeps the calendar readable),
 * DESK, WIN (mullion positions), MUG/STEAM, TOWERS, SKY.
 */

/** the desk top's height and depth (the window's foot is at its back edge) */
const DESK = { top: 1.0, w: 2.6, d: 1.32, z: 0.32, wood: '#b48b62' };
/** the window: its plane, mullions (x), the transom's height, the frame's section */
const WIN = { z: -0.34, mullions: [-1.25, 0.15, 1.55], transom: 2.95, head: 3.4, w: 0.07, d: 0.09 };
/** the sun: direction toward it (outside, low, behind the window to the left), colour, power; shadow softness */
const SUN = { dir: new THREE.Vector3(-0.45, 0.4, -0.8).normalize(), color: '#FFD3A0', power: 4.6, radius: 4, map: 2048 };
/** the room's bounce from behind the lens (keeps the calendar's face and the laptop's front readable) and the sky fill */
const FILL = { color: '#E9E2D8', power: 0.6, hemiSky: '#c4d6ee', hemiGround: '#6e5a46', hemi: 0.55 };
/** the mug (at the window between the laptop and the calendar) and its steam */
const MUG = { at: new THREE.Vector3(-0.1, 0, -0.2), yaw: -0.45 };
/** a closed notebook and a pen in the foreground (only the tall frame sees them: depth under the desk's front) */
const NOTEBOOK = { at: new THREE.Vector3(0.1, 0, 0.62), yaw: 0.32 };
const STEAM = { alpha: 0.3, rise: 0.9, w: 0.1, h: 0.22 };
/** the towers across the street: A (the screens) and B (behind, in haze) */
const TOWERS = { a: { at: new THREE.Vector3(2, 6, -46), scale: new THREE.Vector3(0.72, 1, 1), yaw: 0.3 }, b: { at: new THREE.Vector3(-40, 14, -95), w: 26, h: 52, yaw: 0.5 } };
/** the sky: the glow of the sun just out of the frame's top left (uv), its size and strength */
const SKY = { sun: new THREE.Vector2(0.25, 0.56), size: 0.1, glow: 0.9, gain: 0.66 };

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function std(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.1;
  return m;
}

/** shadows on: cast and receive for every mesh under `o` */
function shade(o: THREE.Object3D, cast = true, receive = true) {
  o.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = cast;
      m.receiveShadow = receive;
    }
  });
}

/** oak: long flat-sawn grain, a few cathedral arches, pores, a faint wear sheen along the front edge */
function oakTex() {
  return canvasTex(2048, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#b88f66');
    g.addColorStop(1, '#a87f58');
    c.fillStyle = g;
    c.fillRect(0, 0, 2048, 512);
    // grain lines: long, gently wavy, varied weight and tone
    for (let i = 0; i < 240; i++) {
      const y0 = hash(i) * 512;
      const amp = 2 + hash(i + 9) * 7;
      const fr = 0.002 + hash(i + 3) * 0.004;
      const dark = hash(i + 5) < 0.7;
      c.strokeStyle = dark ? `rgba(92,58,32,${0.06 + hash(i + 7) * 0.16})` : `rgba(230,200,160,${0.05 + hash(i + 7) * 0.08})`;
      c.lineWidth = 0.6 + hash(i + 11) * 2.2;
      c.beginPath();
      for (let x = 0; x <= 2048; x += 16) {
        const y = y0 + Math.sin(x * fr + i) * amp + Math.sin(x * fr * 3.1 + i * 2) * amp * 0.3;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    // two cathedral figures (nested arches) where the board crossed the growth rings
    for (const [cx, cy, n] of [
      [620, 300, 9],
      [1540, 170, 7],
    ] as [number, number, number][]) {
      for (let k = 0; k < n; k++) {
        c.strokeStyle = `rgba(96,60,34,${0.1 + 0.06 * (k % 2)})`;
        c.lineWidth = 1.2 + (k % 3) * 0.6;
        c.beginPath();
        c.ellipse(cx, cy, 120 + k * 46, 18 + k * 9, 0, Math.PI * 0.08, Math.PI * 0.92);
        c.stroke();
      }
    }
    // pores
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = `rgba(70,44,24,${0.05 + hash(i * 3.1) * 0.1})`;
      c.fillRect(hash(i * 1.7) * 2048, hash(i * 2.3) * 512, 1 + hash(i) * 3, 1);
    }
  });
}

/** the laptop's deck: the keyboard well and keys, the trackpad (colour), and its metal/rough map */
function deckTex(orm: boolean) {
  return canvasTex(
    1024,
    700,
    (c) => {
      // ORM: g = roughness, b = metalness
      const alu = orm ? 'rgb(0,90,230)' : '#aab0b8';
      c.fillStyle = alu;
      c.fillRect(0, 0, 1024, 700);
      // the keyboard well
      const kx = 70,
        ky = 40,
        kw = 884,
        kh = 340;
      c.fillStyle = orm ? 'rgb(0,150,40)' : '#26282c';
      c.beginPath();
      c.roundRect(kx, ky, kw, kh, 14);
      c.fill();
      // keys: a function row, four letter rows, the space row
      const rows = [14, 14, 14, 13, 12];
      const kh0 = 58,
        gap = 7;
      for (let r = 0; r < 6; r++) {
        const y = ky + 10 + r * (kh0 + gap) - (r === 0 ? 0 : 22);
        const h = r === 0 ? 30 : kh0;
        if (r === 5) {
          // the bottom row: modifiers, a long space bar, arrows
          const xs = [0, 64, 128, 192];
          for (const x of xs) key(c, kx + 10 + x, y, 58, h, orm);
          key(c, kx + 10 + 256, y, 330, h, orm);
          for (const x of [596, 660]) key(c, kx + 10 + x, y, 58, h, orm);
          key(c, kx + 10 + 724, y + h / 2 + 1, 46, h / 2 - 2, orm);
          key(c, kx + 10 + 772, y, 46, h / 2 - 2, orm);
          key(c, kx + 10 + 772, y + h / 2 + 1, 46, h / 2 - 2, orm);
          key(c, kx + 10 + 820, y + h / 2 + 1, 44, h / 2 - 2, orm);
          continue;
        }
        const n = r === 0 ? 14 : rows[r - 1];
        const kwid = (kw - 20 - (n - 1) * gap) / n;
        for (let i = 0; i < n; i++) key(c, kx + 10 + i * (kwid + gap), y, kwid, h, orm);
      }
      // the trackpad
      c.fillStyle = orm ? 'rgb(0,70,200)' : '#a2a8b0';
      c.beginPath();
      c.roundRect(340, 420, 344, 240, 18);
      c.fill();
      if (!orm) {
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 2;
        c.stroke();
      }
    },
    !orm,
  );
}
function key(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, orm: boolean) {
  c.fillStyle = orm ? 'rgb(0,120,0)' : '#141518';
  c.beginPath();
  c.roundRect(x, y, w, h, 6);
  c.fill();
  if (!orm) {
    c.fillStyle = 'rgba(255,255,255,0.06)';
    c.fillRect(x + 4, y + 3, w - 8, 3);
  }
}

// ---------------------------------------------------------------- the laptop (its screen flips to UPGRADED)
class OfficeLaptop {
  readonly group = new THREE.Group();
  private before: THREE.CanvasTexture;
  private after: THREE.CanvasTexture;
  private screen: THREE.MeshBasicMaterial;
  private glow: THREE.PointLight;
  constructor(cin: Cinema) {
    this.before = canvasTex(800, 500, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 500);
      g.addColorStop(0, '#1d2a3c');
      g.addColorStop(1, '#0c121c');
      c.fillStyle = g;
      c.fillRect(0, 0, 800, 500);
      c.fillStyle = 'rgba(40,60,90,0.9)';
      c.fillRect(0, 0, 800, 34);
      c.fillStyle = 'rgba(160,190,230,0.35)';
      for (let i = 0; i < 7; i++) c.fillRect(70, 90 + i * 48, 300 + ((i * 97) % 300), 14);
      c.fillStyle = 'rgba(160,190,230,0.18)';
      c.fillRect(470, 90, 260, 300);
    });
    this.after = canvasTex(800, 500, (c) => {
      c.fillStyle = '#04120A';
      c.fillRect(0, 0, 800, 500);
      c.strokeStyle = 'rgba(61,255,122,0.5)';
      c.lineWidth = 4;
      c.strokeRect(30, 30, 740, 440);
      c.fillStyle = '#3DFF7A';
      let r = fitText(c, OUTRO.upgraded, { x: 60, y: 110, w: 680, h: 170 }, { id: 'sixteen/outro/laptop-upgraded', family: CF.display7, weight: 700, maxSize: 170, minSize: 40, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.06 });
      drawFitted(c, r);
      c.fillStyle = '#BFFFD2';
      r = fitText(c, OUTRO.upgradedSub, { x: 80, y: 300, w: 640, h: 80 }, { id: 'sixteen/outro/laptop-sub', family: CF.mono, weight: 500, maxSize: 52, minSize: 16, align: 'center', valign: 'middle', maxLines: 1 });
      drawFitted(c, r);
    });
    const alu = std(cin, { color: '#a9afb7', metalness: 0.85, roughness: 0.32, env: 0.55 });
    const W = 0.31,
      D = 0.215,
      H = 0.015;
    const base = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 3, 0.005), alu);
    base.position.y = H / 2;
    const orm = deckTex(true);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.012, D - 0.012), std(cin, { map: deckTex(false), roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, env: 0.55 }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = H + 0.0003;
    const lid = new THREE.Group();
    lid.position.set(0, H - 0.002, -D / 2 + 0.004);
    lid.rotation.x = -0.3;
    const shell = new THREE.Mesh(new RoundedBoxGeometry(W, 0.205, 0.006, 3, 0.0028), alu);
    shell.position.set(0, 0.1025, -0.003);
    const bezel = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.008, 0.199), std(cin, { color: '#08090b', roughness: 0.12, metalness: 0, env: 0.9 }));
    bezel.position.set(0, 0.1025, 0.0002);
    this.screen = new THREE.MeshBasicMaterial({ map: this.before, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.284, 0.178), this.screen);
    scr.position.set(0, 0.106, 0.0005);
    lid.add(shell, bezel, scr);
    // the screen's light on the deck and the oak in front of it
    this.glow = new THREE.PointLight('#7fa6e0', 0.03, 0.9, 2);
    this.glow.position.set(0, 0.11, 0.09);
    lid.add(this.glow);
    this.group.add(base, deck, lid);
    shade(this.group);
    scr.castShadow = false;
  }
  update(on: number) {
    this.screen.map = on >= 0.5 ? this.after : this.before;
    const flash = Math.max(0, 1 - Math.abs(on - 0.5) * 8);
    this.screen.color.setScalar(1.5 + flash * 3);
    this.glow.color.set(on >= 0.5 ? '#52ff8e' : '#7fa6e0');
    this.glow.intensity = 0.03 + flash * 0.08;
  }
}

// ---------------------------------------------------------------- the mug, and its steam
const STEAM_FRAG = /* glsl */ `
  uniform float uT, uA; uniform vec3 uCol; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    float y = vUv.y;
    float x = vUv.x - 0.5 + 0.1 * sin(y * 5.0 - uT * 1.1) * y + (n(vec2(y * 2.6 - uT * 0.5, 3.0)) - 0.5) * 0.3 * y;
    float w = 0.05 + 0.16 * y;
    float wisp = exp(-x * x / (w * w)) * (0.45 + 0.55 * n(vec2(x * 7.0, y * 3.5 - uT * 0.8)));
    float a = wisp * smoothstep(0.0, 0.18, y) * (1.0 - smoothstep(0.4, 1.0, y)) * uA;
    gl_FragColor = vec4(uCol * a, a);
  }`;

function mug(cin: Cinema) {
  const g = new THREE.Group();
  const pts = [
    [0.0, 0.0],
    [0.034, 0.0],
    [0.039, 0.003],
    [0.041, 0.015],
    [0.0425, 0.09],
    [0.0423, 0.0955],
    [0.0405, 0.0965],
    [0.0388, 0.093],
    [0.0382, 0.012],
    [0.0, 0.009],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const glaze = std(cin, { color: '#efebe3', roughness: 0.22, env: 0.6 });
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), glaze);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0062, 14, 40, Math.PI * 1.15), glaze);
  handle.rotation.z = -Math.PI * 0.575;
  handle.position.set(0.04, 0.05, 0);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.0385, 48), std(cin, { color: '#24130a', roughness: 0.06, env: 0.9 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.079;
  g.add(body, handle, coffee);
  shade(g);
  return g;
}

// ---------------------------------------------------------------- the sky behind the street, the sun's glow at its top left
const SKY_FRAG = /* glsl */ `
  uniform vec2 uSun; uniform float uSize, uGlow, uGain; varying vec2 vUv;
  void main(){
    vec3 low = vec3(1.0, 0.76, 0.52), high = vec3(0.5, 0.66, 0.9);
    vec3 col = mix(low, high, smoothstep(0.08, 0.85, vUv.y));
    vec2 d = (vUv - uSun) * vec2(1.85, 1.0);
    float r = length(d);
    col += vec3(1.0, 0.86, 0.66) * uGlow * (exp(-r * r / (uSize * uSize)) * 0.9 + exp(-r / (uSize * 2.2)) * 0.35);
    gl_FragColor = vec4(col * uGain, 1.0);
  }`;

/** tower B: a far tower in the morning haze, its glass catching the sky, the window grid faint */
const HAZE_FRAG = /* glsl */ `
  uniform float uShade; varying vec2 vUv;
  void main(){
    vec2 g = vUv * vec2(9.0, 22.0); vec2 f = fract(g);
    float mull = step(0.08, f.x) * step(f.x, 0.92) * step(0.12, f.y) * step(f.y, 0.9);
    vec3 glass = mix(vec3(0.13, 0.17, 0.24), vec3(0.24, 0.3, 0.4), vUv.y);
    vec3 col = glass * mix(0.7, 1.0, mull) * uShade;
    vec3 haze = vec3(0.86, 0.74, 0.6);
    gl_FragColor = vec4(mix(col, haze, 0.3 * (1.0 - 0.4 * vUv.y)), 1.0);
  }`;

export class Office {
  readonly group = new THREE.Group();
  private laptop: OfficeLaptop;
  private wins: Windows;
  private steam: THREE.ShaderMaterial;
  static async create(cin: Cinema) {
    await loadCanvasFonts();
    const cal = await DeskCalendar.create(cin);
    const wins = await Windows.create();
    return new Office(cin, cal, wins);
  }
  private constructor(cin: Cinema, cal: DeskCalendar, wins: Windows) {
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFShadowMap;
    const g = this.group;
    // ---- the desk: oak with a soft bevel
    const oak = oakTex();
    oak.wrapS = oak.wrapT = THREE.RepeatWrapping;
    const desk = new THREE.Mesh(new RoundedBoxGeometry(DESK.w, 0.045, DESK.d, 3, 0.008), std(cin, { map: oak, roughness: 0.48, env: 0.35 }));
    desk.position.set(0, DESK.top - 0.0225, DESK.z);
    desk.receiveShadow = true;
    g.add(desk);
    // ---- the window: anodised mullions, a transom, a foot rail where the glass meets the desk, a head
    const frameM = std(cin, { color: '#2b2f35', roughness: 0.38, metalness: 0.65, env: 0.3 });
    const frame = new THREE.Group();
    for (const x of WIN.mullions) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(WIN.w, WIN.head - DESK.top, WIN.d, 2, 0.006), frameM);
      m.position.set(x, (WIN.head + DESK.top) / 2, WIN.z);
      frame.add(m);
    }
    const span = WIN.mullions[2] - WIN.mullions[0] + 1.4;
    const cx = (WIN.mullions[0] + WIN.mullions[2]) / 2;
    for (const [y, h] of [
      [WIN.transom, 0.07],
      [DESK.top + 0.025, 0.05],
      [WIN.head, 0.12],
    ] as [number, number][]) {
      const r = new THREE.Mesh(new RoundedBoxGeometry(span, h, WIN.d, 2, 0.006), frameM);
      r.position.set(cx, y, WIN.z);
      frame.add(r);
    }
    shade(frame, true, true);
    g.add(frame);
    // ---- on the desk: the laptop, the calendar, the mug
    this.laptop = new OfficeLaptop(cin);
    this.laptop.group.position.set(-0.42, DESK.top, -0.02);
    this.laptop.group.rotation.y = 0.35;
    cal.group.position.set(0.12, DESK.top, 0.04);
    cal.group.rotation.y = -0.2;
    shade(cal.group);
    const m = mug(cin);
    m.position.set(MUG.at.x, DESK.top, MUG.at.z);
    m.rotation.y = MUG.yaw;
    this.steam = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: STEAM_FRAG,
      uniforms: { uT: { value: 0 }, uA: { value: STEAM.alpha }, uCol: { value: new THREE.Color('#FFE7CC') } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const steam = new THREE.Mesh(new THREE.PlaneGeometry(STEAM.w, STEAM.h), this.steam);
    steam.position.set(MUG.at.x, DESK.top + 0.095 + STEAM.h / 2, MUG.at.z);
    steam.rotation.y = 0.15;
    const nb = new THREE.Group();
    const cover = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.014, 0.21, 2, 0.004), std(cin, { color: '#22304a', roughness: 0.82, env: 0.15 }));
    cover.position.y = 0.007;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0152, 0.212), std(cin, { color: '#14161a', roughness: 0.6 }));
    band.position.set(0.055, 0.0076, 0);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.14, 20), std(cin, { color: '#16171a', roughness: 0.3, metalness: 0.2, env: 0.5 }));
    pen.rotation.set(Math.PI / 2, 0, 0.5);
    pen.position.set(-0.02, 0.0185, 0.0);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 0.05), std(cin, { color: '#c9ccd2', metalness: 0.95, roughness: 0.25, env: 0.8 }));
    clip.rotation.y = 0.5;
    clip.position.set(-0.035, 0.0235, -0.03);
    nb.add(cover, band, pen, clip);
    shade(nb);
    nb.position.set(NOTEBOOK.at.x, DESK.top, NOTEBOOK.at.z);
    nb.rotation.y = NOTEBOOK.yaw;
    g.add(this.laptop.group, cal.group, m, steam, nb);
    // ---- the street: tower A (the screens), tower B in the haze behind, the sky
    this.wins = wins;
    wins.group.position.copy(TOWERS.a.at);
    wins.group.scale.copy(TOWERS.a.scale);
    wins.group.rotation.y = TOWERS.a.yaw;
    const hazeM = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: HAZE_FRAG,
      uniforms: { uShade: { value: 1 } },
    });
    const towerB = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(TOWERS.b.w, TOWERS.b.h), hazeM);
    const sideM = hazeM.clone();
    sideM.uniforms.uShade.value = 0.62;
    const side = new THREE.Mesh(new THREE.PlaneGeometry(TOWERS.b.w * 0.6, TOWERS.b.h), sideM);
    side.rotation.y = Math.PI / 2;
    side.position.set(TOWERS.b.w / 2, 0, -TOWERS.b.w * 0.3);
    towerB.add(front, side);
    towerB.position.copy(TOWERS.b.at);
    towerB.rotation.y = TOWERS.b.yaw;
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 140),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: SKY_FRAG,
        uniforms: { uSun: { value: SKY.sun }, uSize: { value: SKY.size }, uGlow: { value: SKY.glow }, uGain: { value: SKY.gain } },
        depthWrite: false,
      }),
    );
    sky.position.set(0, 30, -120);
    g.add(wins.group, towerB, sky);
    // ---- light: the low sun through the window (real shadows), the room's bounce from behind the lens, the sky
    const sun = new THREE.DirectionalLight(SUN.color, SUN.power);
    const aim = new THREE.Vector3(-0.15, DESK.top, -0.1);
    sun.position.copy(aim).addScaledVector(SUN.dir, 5);
    sun.target.position.copy(aim);
    sun.castShadow = true;
    sun.shadow.mapSize.set(SUN.map, SUN.map);
    const sc = sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = -1.8;
    sc.right = 1.8;
    sc.top = 1.8;
    sc.bottom = -1.8;
    sc.near = 0.5;
    sc.far = 12;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = SUN.radius;
    const fill = new THREE.DirectionalLight(FILL.color, FILL.power);
    fill.position.set(1.2, 2.2, 3.5);
    fill.target.position.copy(aim);
    const hemi = new THREE.HemisphereLight(FILL.hemiSky, FILL.hemiGround, FILL.hemi);
    g.add(sun, sun.target, fill, fill.target, hemi);
  }
  /** t: song time; flip 0..1 the tower's screens; laptop 0..1 the laptop's flip */
  update(o: { t: number; flip: number; laptop: number }) {
    this.wins.update({ flip: o.flip, dawn: 1 });
    this.laptop.update(o.laptop);
    this.steam.uniforms.uT.value = o.t * STEAM.rise;
  }
}
