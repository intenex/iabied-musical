import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { vinyl } from './materials.ts';

/**
 * DESIGNER TOY · THE KITCHEN at 1 a.m. (a modern city apartment): an oak
 * table under a mustard dome pendant, two moulded chairs, a black steel
 * window onto the night city (painted layers with lit windows and a moon),
 * a green kitchen run with a lit shelf, a tall plant, the props (laptop with
 * its blue screen, two mugs, a glass with a melting ice cube, June's desk box
 * with its plant, Felix's offer letter).
 *
 * World: metres, floor y = 0, the table centred on the origin (top at
 * TABLE_Y), June's chair at -x, Felix's at +x, the window wall at z = -1.05,
 * the camera side +z. Every material is the vinyl material: the set is the
 * same soft matte toy world as the characters, with crisp rounded bevels.
 */

export const TABLE_Y = 0.46;
export const SEAT_Y = 0.27;
export const WALL_Z = -1.05;
/** the laptop screen's blue */
export const CHERENKOV = 0x3d7bff;
/** how far both chairs are turned from facing each other toward the camera (rad): the two-shot is cheated open */
export const CHEAT = 0.6;

export interface ToySet {
  root: THREE.Group;
  env: THREE.Texture;
  lights: {
    pendant: THREE.SpotLight;
    moon: THREE.DirectionalLight;
    laptop: THREE.RectAreaLight;
    bounce: THREE.RectAreaLight;
    hemi: THREE.HemisphereLight;
    shelf: THREE.RectAreaLight;
  };
  /** the bulb's world position (for eye catchlights) */
  bulb: THREE.Vector3;
  laptopScreen: THREE.Mesh;
  letter: THREE.Mesh;
  ice: THREE.Mesh;
  water: THREE.Mesh;
  /** placements */
  seats: { june: { pos: THREE.Vector3; yaw: number }; felix: { pos: THREE.Vector3; yaw: number } };
  city: THREE.Group;
}

// ---------------------------------------------------------------- canvas textures
function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** deterministic random */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function woodTexture(base: string, dark: string, planks: number, seed: number, w = 1024, h = 1024) {
  const { c, g } = canvas(w, h);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const pw = w / planks;
  for (let i = 0; i < planks; i++) {
    g.globalAlpha = 0.08 + r() * 0.1;
    g.fillStyle = r() > 0.5 ? dark : '#fff4e0';
    g.fillRect(i * pw, 0, pw, h);
    // grain
    g.globalAlpha = 0.07;
    g.strokeStyle = dark;
    g.lineWidth = 1.2;
    for (let k = 0; k < 9; k++) {
      const x0 = i * pw + r() * pw;
      g.beginPath();
      g.moveTo(x0, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x0 + Math.sin(y * 0.01 + k + i) * 4 + Math.sin(y * 0.037 + r()) * 1.5, y);
      g.stroke();
    }
    g.globalAlpha = 0.35;
    g.fillStyle = dark;
    g.fillRect(i * pw, 0, 2, h);
    // plank ends
    const ends = 1 + Math.floor(r() * 2);
    for (let e = 0; e < ends; e++) g.fillRect(i * pw, r() * h, pw, 2);
  }
  g.globalAlpha = 1;
  return tex(c);
}

/** a layer of the night city: building silhouettes with lit windows (transparent above the roofs) */
function cityLayer(o: { seed: number; w: number; h: number; body: string; edge: string; minH: number; maxH: number; bw: [number, number]; win: [number, number]; lit: number; blur: number; gap: number; sky?: boolean }) {
  const { c, g } = canvas(o.w, o.h);
  const r = rng(o.seed);
  if (o.sky) {
    const grd = g.createLinearGradient(0, 0, 0, o.h);
    grd.addColorStop(0, '#0a1430');
    grd.addColorStop(0.55, '#16264c');
    grd.addColorStop(0.85, '#2b3563');
    grd.addColorStop(1, '#4a3c63');
    g.fillStyle = grd;
    g.fillRect(0, 0, o.w, o.h);
    // stars
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = 0.3 + r() * 0.5;
      g.fillStyle = '#dfe6ff';
      const s = r() < 0.15 ? 2.2 : 1.3;
      g.beginPath();
      g.arc(r() * o.w, r() * o.h * 0.6, s, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // the moon: a crisp disc with a soft halo and two quiet maria
    const mx = o.w * 0.585, my = o.h * 0.5, mr = o.h * 0.045;
    const halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    halo.addColorStop(0, 'rgba(200,215,255,0.35)');
    halo.addColorStop(1, 'rgba(200,215,255,0)');
    g.fillStyle = halo;
    g.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
    g.fillStyle = '#f6f0de';
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(190,180,160,0.35)';
    g.beginPath();
    g.arc(mx - mr * 0.3, my - mr * 0.15, mr * 0.28, 0, Math.PI * 2);
    g.arc(mx + mr * 0.25, my + mr * 0.3, mr * 0.2, 0, Math.PI * 2);
    g.fill();
    return tex(c);
  }
  g.filter = o.blur > 0 ? `blur(${o.blur}px)` : 'none';
  let x = -r() * 40;
  while (x < o.w) {
    const bw = o.bw[0] + r() * (o.bw[1] - o.bw[0]);
    const bh = o.minH + r() * (o.maxH - o.minH);
    const top = o.h - bh;
    g.fillStyle = o.body;
    const rr = Math.min(10, bw * 0.06);
    g.beginPath();
    g.roundRect(x, top, bw, bh + 10, [rr, rr, 0, 0]);
    g.fill();
    // a lit edge on one side (the moon)
    g.fillStyle = o.edge;
    g.fillRect(x, top + rr, 2.5, bh);
    // setbacks and rooftop boxes
    if (r() < 0.5) {
      g.fillStyle = o.body;
      const sw = bw * (0.3 + r() * 0.3);
      g.beginPath();
      g.roundRect(x + bw * 0.2, top - bh * 0.08, sw, bh * 0.1, [4, 4, 0, 0]);
      g.fill();
    }
    // windows
    const [ww, wh] = o.win;
    const cols = Math.max(1, Math.floor((bw - ww) / (ww * 1.9)));
    const rows = Math.floor((bh - wh * 2) / (wh * 1.8));
    const x0 = x + (bw - cols * ww * 1.9 + ww * 0.9) / 2;
    for (let cI = 0; cI < cols; cI++)
      for (let rI = 0; rI < rows; rI++) {
        const lit = r() < o.lit;
        const wx = x0 + cI * ww * 1.9;
        const wy = top + wh * 1.4 + rI * wh * 1.8;
        if (lit) {
          const warm = r() < 0.8;
          g.fillStyle = warm ? (r() < 0.5 ? '#ffd28a' : '#ffbe6b') : '#a9cfff';
          g.globalAlpha = 0.7 + r() * 0.3;
        } else {
          g.fillStyle = '#26304a';
          g.globalAlpha = 0.6;
        }
        g.fillRect(wx, wy, ww, wh);
        g.globalAlpha = 1;
      }
    x += bw + o.gap * r();
  }
  g.filter = 'none';
  return tex(c);
}

// ---------------------------------------------------------------- screen + letter art
function screenTexture() {
  const { c, g } = canvas(768, 512);
  g.fillStyle = '#0b1a3e';
  g.fillRect(0, 0, 768, 512);
  // a document: title bar, paragraphs, a rising curve chart
  g.fillStyle = '#16306e';
  g.fillRect(0, 0, 768, 44);
  g.fillStyle = '#3d7bff';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.arc(24 + i * 22, 22, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#dce8ff';
  g.fillRect(48, 80, 300, 18);
  g.globalAlpha = 0.55;
  for (let i = 0; i < 9; i++) g.fillRect(48, 120 + i * 22, 260 + ((i * 37) % 60), 8);
  g.globalAlpha = 1;
  g.strokeStyle = '#7fb0ff';
  g.lineWidth = 2;
  g.strokeRect(400, 80, 320, 220);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const y = 290 - 200 * Math.pow(u, 3.2);
    if (i === 0) g.moveTo(410 + u * 300, y);
    else g.lineTo(410 + u * 300, y);
  }
  g.stroke();
  g.fillStyle = '#ff5a4a';
  g.beginPath();
  g.arc(710, 92, 9, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.5;
  g.fillStyle = '#dce8ff';
  for (let i = 0; i < 5; i++) g.fillRect(48, 350 + i * 22, 620 - ((i * 53) % 140), 8);
  g.globalAlpha = 1;
  return tex(c);
}

function letterTexture() {
  const { c, g } = canvas(700, 990);
  g.fillStyle = '#fbf8f1';
  g.fillRect(0, 0, 700, 990);
  // a fictional lab's mark: a ring and a dot
  g.strokeStyle = '#2f5bd8';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(92, 96, 34, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#2f5bd8';
  g.beginPath();
  g.arc(92, 96, 11, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1d2333';
  g.font = '700 30px "Inter Tight", "Helvetica Neue", Arial, sans-serif';
  g.fillText('LATTICE LABS', 146, 108);
  g.fillStyle = '#2f5bd8';
  g.fillRect(60, 170, 580, 4);
  g.fillStyle = '#1d2333';
  g.font = '800 64px "Inter Tight", "Helvetica Neue", Arial, sans-serif';
  g.fillText('Offer of', 60, 280);
  g.fillText('Employment', 60, 352);
  g.font = '500 26px "Inter Tight", "Helvetica Neue", Arial, sans-serif';
  g.fillStyle = '#3b4256';
  g.fillText('Senior Research Engineer', 60, 410);
  g.globalAlpha = 0.28;
  for (let i = 0; i < 12; i++) g.fillRect(60, 470 + i * 30, 560 - ((i * 47) % 160), 10);
  g.globalAlpha = 1;
  // the signature and a highlighted salary line
  g.fillStyle = 'rgba(255, 214, 80, 0.75)';
  g.fillRect(56, 860, 330, 34);
  g.fillStyle = '#1d2333';
  g.font = '700 26px "Inter Tight", "Helvetica Neue", Arial, sans-serif';
  g.fillText('Start date: Monday', 64, 886);
  g.strokeStyle = '#1d2333';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(430, 900);
  g.bezierCurveTo(470, 840, 500, 930, 540, 870);
  g.bezierCurveTo(560, 850, 590, 900, 640, 880);
  g.stroke();
  return tex(c);
}

function clockTexture() {
  const { c, g } = canvas(512, 512);
  g.fillStyle = '#f4efe6';
  g.beginPath();
  g.arc(256, 256, 250, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#22262e';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineWidth = i % 3 === 0 ? 14 : 7;
    g.beginPath();
    g.moveTo(256 + Math.sin(a) * 200, 256 - Math.cos(a) * 200);
    g.lineTo(256 + Math.sin(a) * 228, 256 - Math.cos(a) * 228);
    g.stroke();
  }
  // 1:04
  const hA = ((1 + 4 / 60) / 12) * Math.PI * 2;
  const mA = (4 / 60) * Math.PI * 2;
  g.lineCap = 'round';
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(256, 256);
  g.lineTo(256 + Math.sin(hA) * 120, 256 - Math.cos(hA) * 120);
  g.stroke();
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(256, 256);
  g.lineTo(256 + Math.sin(mA) * 185, 256 - Math.cos(mA) * 185);
  g.stroke();
  g.fillStyle = '#e0563a';
  g.beginPath();
  g.arc(256, 256, 14, 0, Math.PI * 2);
  g.fill();
  return tex(c);
}

function printTexture() {
  const { c, g } = canvas(512, 680);
  g.fillStyle = '#efe6d6';
  g.fillRect(0, 0, 512, 680);
  g.fillStyle = '#e0a43a';
  g.beginPath();
  g.arc(300, 250, 150, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2f5a6e';
  g.fillRect(70, 360, 260, 230);
  g.fillStyle = '#d0674c';
  g.beginPath();
  g.moveTo(330, 590);
  g.lineTo(450, 400);
  g.lineTo(450, 590);
  g.fill();
  return tex(c);
}

// ---------------------------------------------------------------- the environment (reflections and soft fill)
function makeEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.045, 0.04, 0.045), side: THREE.BackSide }));
  room.position.y = 1.2;
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.05, 0.035) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.3;
  s.add(floor);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.6, 1.8) }));
  lamp.position.set(0, 2.6, 0);
  lamp.rotation.x = Math.PI / 2;
  s.add(lamp);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.36, 0.2) }));
  pool.position.set(0, -0.29, 0);
  pool.rotation.x = -Math.PI / 2;
  s.add(pool);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.17, 0.4) }));
  win.position.set(0, 1.4, -2.95);
  s.add(win);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}

// ---------------------------------------------------------------- build
export function buildSet(renderer: THREE.WebGLRenderer): ToySet {
  RectAreaLightUniformsLib.init();
  const env = makeEnv(renderer);
  const root = new THREE.Group();
  const V = (o: Parameters<typeof vinyl>[0]) => vinyl({ env, envI: 0.35, ...o });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], parent: THREE.Object3D = root, cast = true) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const RB = (w: number, h: number, d: number, r: number, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);

  // ---- room
  const wallM = V({ color: 0x5d7486, rough: 0.9, sheen: 0.1, coat: 0, wrap: 0.2, speckle: 0.03, envI: 0.25 });
  const floorTex = woodTexture('#b88d63', '#5a3a22', 6, 7);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(4, 4);
  const floorM = V({ color: 0xffffff, map: floorTex, rough: 0.6, sheen: 0, coat: 0.25, coatRough: 0.3, wrap: 0.1, speckle: 0.0 });
  const floor = add(new THREE.PlaneGeometry(8, 8), floorM, [0, 0, 0], [-Math.PI / 2, 0, 0], root, false);
  floor.receiveShadow = true;
  const ceil = add(new THREE.PlaneGeometry(8, 8), V({ color: 0x8a96a0, rough: 0.95, sheen: 0, coat: 0, envI: 0.2 }), [0, 2.25, 0], [Math.PI / 2, 0, 0], root, false);
  void ceil;
  // back wall with the window opening (x ±0.8, y 0.62..1.74), 0.14 deep
  const WX = 0.8, WY0 = 0.62, WY1 = 1.74, WD = 0.14;
  const wz = WALL_Z - WD / 2;
  add(new THREE.BoxGeometry(3.2, 2.25, WD), wallM, [-WX - 1.6, 1.125, wz]);
  add(new THREE.BoxGeometry(3.2, 2.25, WD), wallM, [WX + 1.6, 1.125, wz]);
  add(new THREE.BoxGeometry(WX * 2, WY0, WD), wallM, [0, WY0 / 2, wz]);
  add(new THREE.BoxGeometry(WX * 2, 2.25 - WY1, WD), wallM, [0, (2.25 + WY1) / 2, wz]);
  // side walls
  add(new THREE.PlaneGeometry(4, 2.25), wallM, [-2.4, 1.125, 0.6], [0, Math.PI / 2, 0], root, false);
  add(new THREE.PlaneGeometry(4, 2.25), wallM, [2.4, 1.125, 0.6], [0, -Math.PI / 2, 0], root, false);
  // skirting
  const skirtM = V({ color: 0x4d6273, rough: 0.7, coat: 0.1 });
  add(RB(4.8, 0.06, 0.02, 0.006), skirtM, [0, 0.03, WALL_Z + 0.01]);

  // ---- the window: black steel frame, a sill, glass glints
  const steel = V({ color: 0x1b1d22, rough: 0.45, sheen: 0.1, coat: 0.4, coatRough: 0.25, wrap: 0.1, speckle: 0.01 });
  const fz = WALL_Z - WD * 0.55;
  const bar = 0.032;
  add(RB(WX * 2, bar, 0.04, 0.008), steel, [0, WY0 + bar / 2, fz]);
  add(RB(WX * 2, bar, 0.04, 0.008), steel, [0, WY1 - bar / 2, fz]);
  add(RB(bar, WY1 - WY0, 0.04, 0.008), steel, [-WX + bar / 2, (WY0 + WY1) / 2, fz]);
  add(RB(bar, WY1 - WY0, 0.04, 0.008), steel, [WX - bar / 2, (WY0 + WY1) / 2, fz]);
  add(RB(0.022, WY1 - WY0, 0.03, 0.006), steel, [0, (WY0 + WY1) / 2, fz]);
  for (const x of [-WX / 2, WX / 2]) add(RB(0.016, WY1 - WY0, 0.026, 0.005), steel, [x, (WY0 + WY1) / 2, fz]);
  add(RB(WX * 2, 0.018, 0.026, 0.005), steel, [0, WY0 + (WY1 - WY0) * 0.68, fz]);
  const sillM = V({ color: 0xece6dc, rough: 0.5, coat: 0.25, coatRough: 0.3 });
  add(RB(WX * 2 + 0.1, 0.03, 0.2, 0.01), sillM, [0, WY0 - 0.015, WALL_Z + 0.02]);
  // a little sill plant (a round cactus in a terracotta pot) and a jar
  const terra = V({ color: 0xc8664a, rough: 0.75, sheen: 0.1, coat: 0.05 });
  add(new THREE.CylinderGeometry(0.045, 0.036, 0.07, 32), terra, [0.55, WY0 + 0.035, WALL_Z + 0.03]);
  const cactus = V({ color: 0x5f8f5a, rough: 0.6, sheen: 0.3, coat: 0.1, wrap: 0.3, sss: [0.5, 0.8, 0.4] });
  const cs = add(new THREE.SphereGeometry(0.042, 32, 24), cactus, [0.55, WY0 + 0.1, WALL_Z + 0.03]);
  cs.scale.set(1, 1.25, 1);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 32), V({ color: 0x9fc0c8, rough: 0.3, coat: 0.6, transparent: true, opacity: 0.55 }), [-0.58, WY0 + 0.045, WALL_Z + 0.03]);

  // ---- the city outside
  const city = new THREE.Group();
  root.add(city);
  const cityMat = (t: THREE.Texture, k: number) => new THREE.MeshBasicMaterial({ map: t, transparent: true, color: new THREE.Color(k, k, k), depthWrite: false, toneMapped: false, fog: false });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: cityLayer({ seed: 1, w: 2048, h: 1024, body: '', edge: '', minH: 0, maxH: 0, bw: [0, 0], win: [0, 0], lit: 0, blur: 0, gap: 0, sky: true }), color: new THREE.Color(1, 1, 1), fog: false }));
  sky.position.set(0, 4.2, -22);
  city.add(sky);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), cityMat(cityLayer({ seed: 3, w: 2048, h: 512, body: '#1d2a4e', edge: '#2c3c66', minH: 80, maxH: 300, bw: [60, 150], win: [5, 7], lit: 0.28, blur: 1.2, gap: 20 }), 1.1));
  far.position.set(0, 1.3, -16);
  city.add(far);
  const mid = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.4), cityMat(cityLayer({ seed: 11, w: 2048, h: 700, body: '#141d36', edge: '#24345c', minH: 180, maxH: 640, bw: [120, 280], win: [9, 12], lit: 0.32, blur: 1.6, gap: 40 }), 1.15));
  mid.position.set(0.4, 1.0, -8);
  city.add(mid);
  const near = new THREE.Mesh(new THREE.PlaneGeometry(7, 3.4), cityMat(cityLayer({ seed: 23, w: 2048, h: 1000, body: '#10172b', edge: '#1e2b4c', minH: 560, maxH: 900, bw: [380, 640], win: [26, 34], lit: 0.4, blur: 2.2, gap: 120 }), 1.1));
  near.position.set(-0.6, 0.5, -4.2);
  city.add(near);

  // ---- kitchen run (left of the window): green cabinets, a stone top, a lit shelf
  const green = V({ color: 0xe6dccb, rough: 0.6, sheen: 0.25, coat: 0.2, coatRough: 0.35, wrap: 0.2 });
  const stone = V({ color: 0xeee9e1, rough: 0.35, sheen: 0.0, coat: 0.45, coatRough: 0.2, speckle: 0.12 });
  const brass = V({ color: 0xc89b4a, rough: 0.3, metal: 0.9, sheen: 0, coat: 0.3 });
  const runX0 = -2.35, runX1 = -0.98;
  const runW = runX1 - runX0, runCx = (runX0 + runX1) / 2;
  const cz = WALL_Z + 0.2;
  add(RB(runW, 0.5, 0.36, 0.012), green, [runCx, 0.27, cz]);
  for (let i = 0; i < 3; i++) {
    const x = runX0 + (i + 0.5) * (runW / 3);
    add(RB(runW / 3 - 0.012, 0.44, 0.012, 0.004), green, [x, 0.27, cz + 0.182]);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 12), brass, [x + runW / 6 - 0.05, 0.42, cz + 0.196], [0, 0, 0]);
  }
  add(RB(runW + 0.02, 0.03, 0.4, 0.008), stone, [runCx, 0.535, cz + 0.01]);
  add(RB(runW, 0.025, 0.2, 0.006), V({ color: 0xb98d63, rough: 0.55, coat: 0.2 }), [runCx, 1.15, WALL_Z + 0.1]);
  // the shelf's things: jars, a bowl stack, a trailing plant
  const jarM = V({ color: 0xf0e6d4, rough: 0.4, coat: 0.4 });
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.032, 0.032, 0.08 + i * 0.015, 28), jarM, [runX0 + 0.25 + i * 0.09, 1.2 + i * 0.0075, WALL_Z + 0.1]);
  const bowlM = V({ color: 0x2f5a6e, rough: 0.45, coat: 0.35 });
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.07 - i * 0.004, 0.05 - i * 0.004, 0.022, 32), bowlM, [runX0 + 0.75, 1.175 + i * 0.022, WALL_Z + 0.1]);
  add(new THREE.CylinderGeometry(0.035, 0.03, 0.06, 24), terra, [runX1 - 0.15, 1.192, WALL_Z + 0.1]);
  const leafM = V({ color: 0x4f8a4c, rough: 0.55, sheen: 0.3, coat: 0.15, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
  for (let i = 0; i < 9; i++) {
    const l = add(new THREE.SphereGeometry(0.02, 16, 12), leafM, [runX1 - 0.15 + Math.sin(i * 2.1) * 0.03, 1.2 - i * 0.03, WALL_Z + 0.11 + Math.cos(i * 2.1) * 0.02]);
    l.scale.set(1, 0.4, 0.7);
    l.rotation.set(i, i * 0.7, 0);
  }
  // the warm LED under the shelf, on the backsplash and counter
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.1, 1.1) });
  add(new THREE.BoxGeometry(runW - 0.04, 0.006, 0.01), ledM, [runCx, 1.133, WALL_Z + 0.18], [0, 0, 0], root, false);
  const shelf = new THREE.RectAreaLight(0xffc27a, 3.2, runW - 0.1, 0.05);
  shelf.position.set(runCx, 1.12, WALL_Z + 0.14);
  shelf.lookAt(runCx, 0.5, WALL_Z + 0.14);
  root.add(shelf);
  // a kettle and a cutting board on the counter
  const kettle = add(new THREE.SphereGeometry(0.08, 32, 24), V({ color: 0xe9e4da, rough: 0.35, coat: 0.5 }), [runX1 - 0.32, 0.6, cz]);
  kettle.scale.set(1, 0.9, 1);
  add(RB(0.3, 0.02, 0.2, 0.008), V({ color: 0xc9a27a, rough: 0.6, coat: 0.15 }), [runX0 + 0.4, 0.56, cz + 0.02], [0, 0.2, 0]);
  // the wall clock (1:04)
  const clockM = V({ color: 0xffffff, map: clockTexture(), rough: 0.5, coat: 0.3, speckle: 0 });
  add(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 48), V({ color: 0x22262e, rough: 0.4, coat: 0.3 }), [-1.62, 1.55, WALL_Z + 0.013], [Math.PI / 2, 0, 0]);
  add(new THREE.CircleGeometry(0.118, 48), clockM, [-1.62, 1.55, WALL_Z + 0.027]);

  // ---- right of the window: a tall plant and a framed print
  add(new THREE.CylinderGeometry(0.15, 0.12, 0.32, 40), V({ color: 0xece6dc, rough: 0.55, coat: 0.2 }), [1.22, 0.16, WALL_Z + 0.3]);
  const bigLeaf = V({ color: 0x3f7a4a, rough: 0.5, sheen: 0.35, coat: 0.2, wrap: 0.35, sss: [0.45, 0.8, 0.35] });
  const stemM = V({ color: 0x5a7a40, rough: 0.6 });
  const pr = rng(5);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.3;
    const hgt = 0.55 + pr() * 0.75;
    const lean = 0.18 + pr() * 0.22;
    const tip = new THREE.Vector3(1.22 + Math.cos(a) * lean, 0.3 + hgt, WALL_Z + 0.3 + Math.sin(a) * lean * 0.8);
    const base = new THREE.Vector3(1.22, 0.3, WALL_Z + 0.3);
    const mid = base.clone().lerp(tip, 0.5);
    const len = tip.distanceTo(base);
    const st = add(new THREE.CylinderGeometry(0.006, 0.008, len, 8), stemM, [mid.x, mid.y, mid.z]);
    st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(base).normalize());
    const leaf = add(new THREE.SphereGeometry(0.1, 32, 20), bigLeaf, [tip.x, tip.y, tip.z]);
    leaf.scale.set(1, 0.12, 0.62);
    leaf.rotation.set(0.5 * Math.sin(a), -a, 0.6 * Math.cos(a), 'YXZ');
  }
  add(RB(0.36, 0.48, 0.02, 0.006), V({ color: 0x22262e, rough: 0.4, coat: 0.3 }), [1.75, 1.3, WALL_Z + 0.01]);
  add(new THREE.PlaneGeometry(0.32, 0.44), V({ color: 0xffffff, map: printTexture(), rough: 0.8, coat: 0, speckle: 0 }), [1.75, 1.3, WALL_Z + 0.021]);

  // ---- the table and chairs
  const oakTex = woodTexture('#c9a27a', '#7a5434', 5, 19, 1024, 512);
  const oak = V({ color: 0xffffff, map: oakTex, rough: 0.5, sheen: 0.1, coat: 0.35, coatRough: 0.28, wrap: 0.15, speckle: 0.01 });
  add(RB(0.88, 0.036, 0.62, 0.014), oak, [0, TABLE_Y - 0.018, 0]);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const leg = add(new THREE.CylinderGeometry(0.016, 0.011, TABLE_Y - 0.03, 20), oak, [sx * 0.36, (TABLE_Y - 0.03) / 2, sz * 0.24]);
      leg.rotation.set(sz * 0.05, 0, -sx * 0.05);
    }
  const chairM = V({ color: 0xd3a24a, rough: 0.55, sheen: 0.25, coat: 0.25, coatRough: 0.35, wrap: 0.2 });
  const chairLegM = V({ color: 0x1b1d22, rough: 0.45, coat: 0.3 });
  const seats = {
    june: { pos: new THREE.Vector3(-0.52, SEAT_Y, 0.05), yaw: Math.PI / 2 - CHEAT },
    felix: { pos: new THREE.Vector3(0.53, SEAT_Y, 0.05), yaw: -Math.PI / 2 + CHEAT },
  };
  for (const s of [seats.june, seats.felix]) {
    const ch = new THREE.Group();
    ch.position.set(s.pos.x, 0, s.pos.z);
    ch.rotation.y = s.yaw;
    root.add(ch);
    // a moulded seat, two back legs that rise to carry a curved backrest, two front legs
    add(RB(0.31, 0.034, 0.3, 0.014), chairM, [0, SEAT_Y - 0.017, 0], [0, 0, 0], ch);
    for (const sx of [-1, 1]) {
      const a = new THREE.Vector3(sx * 0.125, 0, -0.13);
      const b = new THREE.Vector3(sx * 0.13, SEAT_Y + 0.27, -0.155);
      const leg = add(new THREE.CylinderGeometry(0.0085, 0.009, a.distanceTo(b), 14), chairLegM, [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], [0, 0, 0], ch);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      const f = add(new THREE.CylinderGeometry(0.0085, 0.008, SEAT_Y - 0.03, 14), chairLegM, [sx * 0.125, (SEAT_Y - 0.03) / 2, 0.12], [0, 0, 0], ch);
      void f;
    }
    const back = new THREE.CylinderGeometry(0.3, 0.3, 0.13, 40, 1, true, Math.PI - 0.52, 1.04);
    const bm = add(back, V({ color: 0xd3a24a, rough: 0.55, sheen: 0.25, coat: 0.25, coatRough: 0.35, wrap: 0.2, side: THREE.DoubleSide }), [0, SEAT_Y + 0.21, 0.13], [0, 0, 0], ch);
    void bm;
  }

  // ---- the pendant: a mustard dome, a warm bulb, a cord
  const shadeOut = V({ color: 0xe0a43a, rough: 0.45, sheen: 0.2, coat: 0.45, coatRough: 0.25, wrap: 0.15 });
  const shadeIn = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.7), side: THREE.BackSide });
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const a = u * Math.PI * 0.5;
    prof.push(new THREE.Vector2(0.012 + Math.sin(a) * 0.19, Math.cos(a) * 0.13));
  }
  prof.push(new THREE.Vector2(0.205, 0.0));
  prof.reverse();
  const PY = 1.16;
  const domeG = new THREE.LatheGeometry(prof, 64);
  add(domeG, shadeOut, [0, PY, 0], [0, 0, 0], root, false);
  add(domeG, shadeIn, [0, PY - 0.002, 0], [0, 0, 0], root, false);
  const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 10, 6) });
  add(new THREE.SphereGeometry(0.038, 32, 24), bulbM, [0, PY + 0.02, 0], [0, 0, 0], root, false);
  add(new THREE.CylinderGeometry(0.004, 0.004, 2.25 - PY - 0.13, 8), chairLegM, [0, (2.25 + PY + 0.13) / 2, 0], [0, 0, 0], root, false);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24), chairLegM, [0, 2.24, 0], [0, 0, 0], root, false);
  const bulb = new THREE.Vector3(0, PY + 0.02, 0);

  // ---- props on the table
  // the laptop, in front of June, its screen toward her
  const alu = V({ color: 0xb8bdc5, rough: 0.32, metal: 0.55, sheen: 0, coat: 0.3, coatRough: 0.2, wrap: 0.1, speckle: 0.01 });
  const lap = new THREE.Group();
  lap.position.set(-0.2, TABLE_Y, 0.02);
  lap.rotation.y = -(Math.PI / 2 - 0.12); // the screen faces June's face (she turns to Felix; it stays on her) // the screen faces June (−x), square to her as she sits turned toward the camera
  root.add(lap);
  add(RB(0.3, 0.012, 0.21, 0.005), alu, [0, 0.006, 0], [0, 0, 0], lap);
  add(RB(0.26, 0.002, 0.1, 0.0008), V({ color: 0x2a2d33, rough: 0.6, coat: 0.1 }), [0, 0.0125, -0.015], [0, 0, 0], lap);
  const lid = new THREE.Group();
  lid.position.set(0, 0.012, -0.105);
  lid.rotation.x = -0.42; // open past upright, leaning back toward her face
  lap.add(lid);
  add(RB(0.3, 0.2, 0.007, 0.005), alu, [0, 0.1, -0.0035], [0, 0, 0], lid);
  const screenTex = screenTexture();
  const screenM = new THREE.MeshBasicMaterial({ map: screenTex, color: new THREE.Color(1.4, 1.4, 1.4) });
  const laptopScreen = add(new THREE.PlaneGeometry(0.276, 0.178), screenM, [0, 0.102, 0.0005], [0, 0, 0], lid, false);
  // the laptop's light on June
  // the screen is #3D7BFF; its light on skin is nudged toward cyan so it reads as screen-blue, not lilac
  const laptop = new THREE.RectAreaLight(0x2f8cff, 17, 0.276, 0.178);
  laptop.position.set(0, 0.102, 0.004);
  laptop.rotation.set(0, Math.PI, 0); // RectAreaLight shines down its -Z; the screen faces +Z
  lid.add(laptop);

  // the mugs
  const mugA = V({ color: 0xf2eee6, rough: 0.35, coat: 0.5, coatRough: 0.2 });
  const mugB = V({ color: 0xd0674c, rough: 0.4, coat: 0.45, coatRough: 0.22 });
  const mugIn = V({ color: 0x3a2114, rough: 0.2, coat: 0.6 });
  const mug = (m: THREE.Material, x: number, z: number, rot: number) => {
    const g = new THREE.Group();
    g.position.set(x, TABLE_Y, z);
    g.rotation.y = rot;
    root.add(g);
    const prof2 = [new THREE.Vector2(0.0, 0), new THREE.Vector2(0.034, 0), new THREE.Vector2(0.037, 0.004), new THREE.Vector2(0.038, 0.085), new THREE.Vector2(0.034, 0.088), new THREE.Vector2(0.032, 0.012)];
    add(new THREE.LatheGeometry(prof2, 48), m, [0, 0, 0], [0, 0, 0], g);
    add(new THREE.CircleGeometry(0.032, 32), mugIn, [0, 0.07, 0], [-Math.PI / 2, 0, 0], g);
    add(new THREE.TorusGeometry(0.022, 0.006, 16, 32, Math.PI * 1.1), m, [0.04, 0.045, 0], [0, 0, -Math.PI * 0.55], g);
  };
  mug(mugA, -0.3, 0.2, 0.6);
  mug(mugB, 0.28, -0.17, 2.2);
  // the glass with a melting ice cube (Felix's)
  const glassG = new THREE.Group();
  glassG.position.set(0.24, TABLE_Y, 0.16);
  root.add(glassG);
  const glassM = vinyl({ color: 0xdfeaf2, rough: 0.08, sheen: 0, coat: 1, coatRough: 0.05, wrap: 0, speckle: 0, transparent: true, opacity: 0.22, env, envI: 1.2 });
  glassM.depthWrite = false;
  const gp = [new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.03, 0.0), new THREE.Vector2(0.033, 0.006), new THREE.Vector2(0.038, 0.11), new THREE.Vector2(0.036, 0.11), new THREE.Vector2(0.031, 0.008), new THREE.Vector2(0.0, 0.008)];
  const glass = add(new THREE.LatheGeometry(gp, 48), glassM, [0, 0, 0], [0, 0, 0], glassG, false);
  glass.renderOrder = 3;
  const waterM = vinyl({ color: 0xc9e2f0, rough: 0.1, sheen: 0, coat: 0.8, coatRough: 0.05, wrap: 0, speckle: 0, transparent: true, opacity: 0.3, env, envI: 1 });
  waterM.depthWrite = false;
  const water = add(new THREE.CylinderGeometry(0.034, 0.031, 0.05, 40), waterM, [0, 0.033, 0], [0, 0, 0], glassG, false);
  water.renderOrder = 2;
  const iceM = vinyl({ color: 0xeef6ff, rough: 0.15, sheen: 0, coat: 1, coatRough: 0.1, wrap: 0.6, sss: [0.6, 0.8, 1.0], speckle: 0, transparent: true, opacity: 0.75, env, envI: 1 });
  const ice = add(RB(0.03, 0.026, 0.03, 0.008), iceM, [0.004, 0.056, -0.002], [0.2, 0.5, 0.1], glassG, false);
  ice.renderOrder = 2;
  // the wet ring on the table
  const ring = add(new THREE.RingGeometry(0.034, 0.04, 48), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }), [0.24, TABLE_Y + 0.0006, 0.16], [-Math.PI / 2, 0, 0], root, false);
  void ring;

  // June's desk box with its plant
  const kraft = V({ color: 0xc49a6c, rough: 0.85, sheen: 0.15, coat: 0, wrap: 0.25, speckle: 0.08 });
  const boxG = new THREE.Group();
  boxG.position.set(-0.08, TABLE_Y, -0.2);
  boxG.rotation.y = 0.25;
  root.add(boxG);
  const BW = 0.24, BH = 0.13, BD = 0.17, T = 0.006;
  add(RB(BW, T, BD, 0.002), kraft, [0, T / 2, 0], [0, 0, 0], boxG);
  add(RB(BW, BH, T, 0.002), kraft, [0, BH / 2, BD / 2], [0, 0, 0], boxG);
  add(RB(BW, BH, T, 0.002), kraft, [0, BH / 2, -BD / 2], [0, 0, 0], boxG);
  add(RB(T, BH, BD, 0.002), kraft, [BW / 2, BH / 2, 0], [0, 0, 0], boxG);
  add(RB(T, BH, BD, 0.002), kraft, [-BW / 2, BH / 2, 0], [0, 0, 0], boxG);
  // open flaps
  const flap = (x: number, z: number, w: number, d: number, rx: number, rz: number) => {
    const f = add(RB(w, T, d, 0.002), kraft, [x, BH, z], [rx, 0, rz], boxG);
    return f;
  };
  flap(0, BD / 2 + 0.04, BW, 0.08, 0.7, 0);
  flap(0, -BD / 2 - 0.035, BW, 0.07, -0.9, 0);
  flap(BW / 2 + 0.035, 0, 0.07, BD, 0, -1.1);
  // the desk plant: a snake plant in a white pot, poking out
  add(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 32), V({ color: 0xf4f0e8, rough: 0.4, coat: 0.4 }), [-0.04, 0.08, 0.01], [0, 0, 0], boxG);
  const snake = V({ color: 0x4f8a52, rough: 0.5, sheen: 0.3, coat: 0.25, wrap: 0.35, sss: [0.5, 0.85, 0.35] });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const h = 0.12 + (i % 3) * 0.035;
    const l = add(new THREE.CapsuleGeometry(0.012, h, 6, 16), snake, [-0.04 + Math.cos(a) * 0.016, 0.12 + h / 2, 0.01 + Math.sin(a) * 0.016], [Math.sin(a) * 0.18, a, Math.cos(a) * 0.18], boxG);
    l.scale.set(1, 1, 0.35);
  }
  // a framed photo tilting out, a mug with pens
  add(RB(0.09, 0.11, 0.008, 0.003), V({ color: 0x2f5a6e, rough: 0.4, coat: 0.3 }), [0.06, 0.12, -0.05], [-0.3, 0.2, 0], boxG);
  add(new THREE.CylinderGeometry(0.028, 0.028, 0.08, 24), V({ color: 0x46695a, rough: 0.4, coat: 0.4 }), [0.07, 0.07, 0.04], [0, 0, 0], boxG);
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 8), V({ color: [0xe0563a, 0x2f5bd8, 0x1b1d22][i], rough: 0.4, coat: 0.4 }), [0.07 + (i - 1) * 0.01, 0.12, 0.04 + (i % 2) * 0.008], [0.15 * (i - 1), 0, 0.12 * (i - 1)], boxG);

  // the letter (held by Felix; the lab hangs it in his hand)
  const lg = new THREE.PlaneGeometry(0.105, 0.148, 8, 12);
  const lp = lg.getAttribute('position');
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), y = lp.getY(i);
    lp.setZ(i, -0.01 * (x / 0.0525) ** 2 * 0.5 + 0.004 * Math.sin((y + 0.074) * 18) * (x > 0.03 ? 1 : 0.2));
  }
  lg.computeVertexNormals();
  const letter = new THREE.Mesh(lg, vinyl({ color: 0xffffff, map: letterTexture(), rough: 0.8, sheen: 0.1, coat: 0, wrap: 0.5, sss: [0.9, 0.85, 0.75], speckle: 0, side: THREE.DoubleSide, env, envI: 0.4 }));
  letter.castShadow = true;
  letter.receiveShadow = true;

  // ---- lights
  const pendant = new THREE.SpotLight(0xffc78f, 5.4, 6, 1.0, 0.72, 2);
  pendant.position.copy(bulb);
  // the cone leans toward Felix: he laughs in the full warm light; June catches its softer edge on top, the laptop's blue below
  pendant.target.position.set(0.09, TABLE_Y, 0.02);
  pendant.castShadow = true;
  pendant.shadow.mapSize.set(2048, 2048);
  pendant.shadow.camera.near = 0.05;
  pendant.shadow.camera.far = 3;
  pendant.shadow.bias = -0.0004;
  pendant.shadow.normalBias = 0.012;
  pendant.shadow.radius = 5;
  root.add(pendant, pendant.target);
  // the lamp's softer spill on June's side (she sits at the cone's edge, but never in the dark)
  const spill = new THREE.SpotLight(0xffc78f, 0.0, 4, 0.5, 1, 2);
  spill.position.copy(bulb);
  spill.target.position.set(-0.5, 0.68, 0.12);
  spill.name = 'spill';
  root.add(spill, spill.target);
  // the shelf LED behind June kicks a warm rim along her cheek, ear and hair
  const kicker = new THREE.SpotLight(0xffb36b, 2.4, 5, 0.32, 0.85, 2);
  kicker.position.set(-1.45, 1.1, -0.82);
  kicker.target.position.set(-0.5, 0.82, 0.08);
  kicker.name = 'kicker';
  root.add(kicker, kicker.target);
  const moon = new THREE.DirectionalLight(0x8fa9ff, 0.9);
  moon.position.set(-0.8, 2.0, -3.2);
  moon.target.position.set(0, 0.6, 0);
  root.add(moon, moon.target);
  const bounce = new THREE.RectAreaLight(0xffb27a, 0.45, 0.8, 0.55);
  bounce.position.set(0, TABLE_Y + 0.005, 0);
  bounce.lookAt(0, 2, 0);
  root.add(bounce);
  const hemi = new THREE.HemisphereLight(0x33447a, 0x3a2a1e, 0.18);
  root.add(hemi);
  // a soft fill from the open side of the room (the camera side): no face ever goes grey
  const fill = new THREE.RectAreaLight(0xe8e2f0, 0.32, 1.4, 0.9);
  fill.position.set(0, 1.05, 1.7);
  fill.lookAt(0, 0.68, 0);
  fill.name = 'fill';
  root.add(fill);

  return { root, env, lights: { pendant, moon, laptop, bounce, hemi, shelf }, bulb, laptopScreen, letter, ice, water, seats, city };
}
