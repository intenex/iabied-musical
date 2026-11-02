import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { silver } from '../../../heroes/al-film.ts';
import { lifeboatGeometry } from './c-ship.ts';
import { V2 } from '../copy.ts';
import { fillFitted } from '../../../kit/fit.ts';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * THE BOAT DECK (v2, builder C): a stretch of the liner's boat deck at human scale (metres), authored in
 * SILVER for the night newsreel. Deck planking with caulked seams; the white deckhouse wall with its lit
 * windows, a door and globe lamps on brackets; the rail (teak cap, stanchions, two bars) with lifebuoys
 * lettered as the ship's were; two curved davits with blocks and falls lowering a clinker lifeboat (its number
 * painted on the bow, thwarts, oars); steamer chairs; the black hull plating below the rail with portholes; the
 * dark sea twenty metres down and the stars.
 *
 * Frame: origin on the deck at the rail's foot, midway between the davits; +x along the ship (toward the bow),
 * +z outboard (over the side), +y up. The deck runs inboard to z = −DECK.depth; the deckhouse wall stands there.
 *
 *   const deck = new BoatDeck(cin, { boatNumber: V2.boat6 });  group.add(deck.group);
 *   deck.update({ boatDrop: m (0 = at the davit heads), boatSwing: rad, lamps: 0..1, t })
 *   deck.boat (the lifeboat group, origin at its gunwale centre), deck.anchors (fixed world-ish points: rail, gauge spot)
 */
/** (mv7) the lifeboat's fittings: the bottom boards' depth under the gunwale (m; the lady's floor in v2), the strakes'
 *  width (clinker laps, m) and the ribs' spacing inside, the bow lantern (boat-local x, height over the gunwale,
 *  its light's power and range, the flame's brightness) */
export const BOAT = { floor: 0.62, strake: 0.13, rib: 0.34, lantern: { x: 3.55, y: 0.95, power: 2.6, range: 7, glow: 3.2 } };
/** (mv7) the top row of lit portholes under the rail (m; rows 2.6 m apart): in the white sheer strake, so the
 *  descent passes lit windows (r3's top row at −4.2 never came into view) */
const PORT_Y = -1.5;
export const DECK = { length: 22, depth: 6, wallH: 3.1, railH: 1.06, drop: 19.5, davitX: 3.9, boatOut: 1.55, boatHang: 1.25 };

const h1 = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function mat(cin: Cinema, tone: number, o: THREE.MeshStandardMaterialParameters = {}) {
  return new THREE.MeshStandardMaterial({ color: silver(tone), roughness: 0.6, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.03, ...o });
}

/** (mv7 w8) the rail's teak cap: a varnished, rounded rail with long grain. r3's was a flat grey box, and in the pass
 *  insert it fills most of the frame. `tone` its mean value, `tile` m of rail per texture tile, `round` the edges'
 *  radius (m), `coat` the varnish (clearcoat, its roughness) */
export const CAP = { tone: 0.42, tile: 0.7, round: 0.014, coat: 0.75, coatRough: 0.22 };
function capGrainTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(208,208,208)';
  g.fillRect(0, 0, 1024, 128);
  // long grain lines, gently wavy, light and dark, some paired (quarter-sawn teak)
  for (let i = 0; i < 70; i++) {
    const y0 = h1(i * 3.1) * 128;
    const amp = 1 + h1(i * 7.7) * 4;
    const ph = h1(i * 1.9) * 6.28;
    const v = 150 + Math.round(h1(i * 5.3) * 90);
    g.strokeStyle = `rgba(${v},${v},${v},${0.25 + h1(i * 2.2) * 0.45})`;
    g.lineWidth = 0.6 + h1(i * 4.4) * 2.2;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16) {
      const y = y0 + amp * Math.sin((x / 1024) * Math.PI * 2 * (1 + (i % 3)) + ph);
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // pores: short dark dashes along the grain
  for (let i = 0; i < 900; i++) {
    const x = h1(i * 0.37) * 1024, y = h1(i * 0.91 + 3) * 128;
    g.fillStyle = `rgba(90,90,90,${0.15 + h1(i * 1.3) * 0.3})`;
    g.fillRect(x, y, 3 + h1(i * 2.9) * 9, 0.8);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** deck planking: long planks with black caulking seams and butt joints, worn grain */
function planksTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const g = c.getContext('2d')!;
  for (let r = 0; r < 16; r++) {
    const y = r * 64;
    let x = -h1(r) * 400;
    while (x < 1024) {
      const len = 260 + h1(x + r * 9) * 300;
      const v = 150 + Math.floor(h1(r * 31 + x) * 40);
      g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      g.fillRect(x, y, len, 64);
      // grain
      g.strokeStyle = 'rgba(60,50,40,0.18)';
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        const yy = y + 6 + k * 10 + h1(x + k) * 6;
        g.moveTo(x, yy);
        g.bezierCurveTo(x + len * 0.3, yy + 3, x + len * 0.6, yy - 3, x + len, yy + 1);
        g.stroke();
      }
      g.fillStyle = '#141210';
      g.fillRect(x + len - 3, y, 3, 64);
      x += len;
    }
    g.fillStyle = '#0e0d0c';
    g.fillRect(0, y + 60, 1024, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** the deckhouse wall: white-painted plating with rivet lines, big lit windows with mullions, a door */
function wallTextures(len: number) {
  const W = 2048;
  const H = 288;
  const base = document.createElement('canvas');
  base.width = W;
  base.height = H;
  const emis = document.createElement('canvas');
  emis.width = W;
  emis.height = H;
  const b = base.getContext('2d')!;
  const e = emis.getContext('2d')!;
  b.fillStyle = '#d6d2c8';
  b.fillRect(0, 0, W, H);
  e.fillStyle = '#000';
  e.fillRect(0, 0, W, H);
  const pxm = W / len;
  // plating seams and rivets
  b.fillStyle = 'rgba(0,0,0,0.16)';
  for (let x = 0; x < W; x += pxm * 1.8) b.fillRect(x, 0, 2, H);
  b.fillRect(0, H * 0.33, W, 2);
  b.fillStyle = 'rgba(0,0,0,0.25)';
  for (let x = 0; x < W; x += 9) {
    b.fillRect(x, H * 0.33 - 5, 2, 2);
    b.fillRect(x, H * 0.95, 2, 2);
  }
  // windows: tall, rounded tops, four lights each with mullions; lit warm from inside
  const n = Math.floor(len / 2.4);
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * (W / n);
    const isDoor = i === Math.floor(n / 2);
    const w = pxm * (isDoor ? 0.95 : 1.15);
    const top = H * (isDoor ? 0.18 : 0.22);
    const bot = H * (isDoor ? 0.98 : 0.72);
    b.fillStyle = '#2a2826';
    b.fillRect(cx - w / 2 - 6, top - 6, w + 12, bot - top + 12);
    b.fillStyle = '#0b0b0b';
    b.fillRect(cx - w / 2, top, w, bot - top);
    const lit = isDoor ? 0.8 : 0.85 + 0.15 * h1(i);
    e.fillStyle = `rgba(255,255,255,${lit})`;
    e.fillRect(cx - w / 2, top, w, bot - top);
    // mullions
    b.fillStyle = '#d6d2c8';
    e.fillStyle = '#000';
    for (const f of [0.5]) {
      b.fillRect(cx - 3, top, 6, bot - top);
      e.fillRect(cx - 3, top, 6, bot - top);
      b.fillRect(cx - w / 2, top + (bot - top) * f, w, 6);
      e.fillRect(cx - w / 2, top + (bot - top) * f, w, 6);
    }
    // a curtain half-drawn in some windows (a soft dark edge)
    if (!isDoor && h1(i * 7) < 0.4) {
      const g2 = e.createLinearGradient(cx - w / 2, 0, cx - w / 2 + w * 0.4, 0);
      g2.addColorStop(0, 'rgba(0,0,0,0.85)');
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      e.fillStyle = g2;
      e.fillRect(cx - w / 2, top, w * 0.4, bot - top);
    }
  }
  const tb = new THREE.CanvasTexture(base);
  const te = new THREE.CanvasTexture(emis);
  for (const t of [tb, te]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
  }
  return { map: tb, emissive: te };
}

/** (mv7) a ship's side plating, 7.2 m × 2.6 m a tile: four plates with butt seams, a lap along the top and bottom,
 *  rivet rows along every seam, a little unevenness per plate */
function platingTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 370;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 4; i++) {
    const v = 236 - Math.floor(h1(i * 5.3) * 14);
    g.fillStyle = `rgb(${v},${v},${v - 3})`;
    g.fillRect(i * 256, 0, 256, 370);
  }
  g.fillStyle = 'rgba(0,0,0,0.42)';
  for (let i = 0; i < 4; i++) g.fillRect(i * 256, 0, 3, 370);
  g.fillRect(0, 0, 1024, 4);
  g.fillStyle = 'rgba(0,0,0,0.22)';
  g.fillRect(0, 364, 1024, 6);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  for (let x = 6; x < 1024; x += 11) {
    g.fillRect(x, 10, 3, 3);
    g.fillRect(x, 354, 3, 3);
  }
  for (let i = 0; i < 4; i++) for (let y = 16; y < 352; y += 11) g.fillRect(i * 256 + 9, y, 3, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** a lifebuoy's lettering around the ring (the ship's name and port) */
function buoyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e8e4da';
  g.fillRect(0, 0, 1024, 128);
  // four dark quarter bands (the period's red bands, dark on ortho stock)
  g.fillStyle = '#3a3634';
  for (let k = 0; k < 4; k++) g.fillRect(k * 256 + 96, 0, 64, 128);
  g.fillStyle = '#1a1816';
  const [a, b2] = V2.buoy;
  // the name and the port between the bands, laid out to fit each gap
  const word = (t: string, x0: number, x1: number, k: number) =>
    fillFitted(g, t, { x: x0, y: 8, w: x1 - x0, h: 112 }, { id: `alarm/v2/buoy-${k}`, family: 'Big Shoulders Display', weight: 800, maxSize: 84, minSize: 20, maxLines: 1, align: 'center', valign: 'middle', padding: 4 });
  word(a, 160, 352, 0);
  word(b2, 416, 608, 1);
  word(a, 672, 864, 2);
  word(b2, 928, 1120 - 96, 3);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** a number painted on the bow (white boat, black figure) */
function numberTexture(n: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 256, 256);
  g.fillStyle = '#121110';
  fillFitted(g, n, { x: 16, y: 16, w: 224, h: 224 }, { id: 'alarm/v2/boat-number', family: 'Big Shoulders Display', weight: 900, maxSize: 220, minSize: 40, maxLines: 1, align: 'center', valign: 'middle', padding: 4 });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** (mv7) clinker planking on the white hull: a dark lap line every BOAT.strake m of height, each strake a shade
 *  darker toward its lower edge, and the ribs inside (back faces), in the hull's own (object) frame */
function clinker(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uStrake = { value: BOAT.strake };
    sh.uniforms.uRib = { value: BOAT.rib };
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    sh.fragmentShader = 'varying vec3 vObj;\nuniform float uStrake;\nuniform float uRib;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float sk = fract(-vObj.y / uStrake);
      float lap = smoothstep(0.0, 0.07, sk) * (1.0 - 0.6 * smoothstep(0.93, 1.0, sk));
      diffuseColor.rgb *= mix(0.55, 1.0, lap) * (1.0 - 0.07 * sk);
      if (!gl_FrontFacing) {
        float rb = abs(fract(vObj.x / uRib) - 0.5);
        diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.03, 0.07, rb));
      }`,
    );
  };
  m.customProgramCacheKey = () => 'al-clinker';
}

/** (mv7) the lifeboat's bottom boards: a flat plank floor `depth` under the gunwale, following the hull's section
 *  there (lifeboatGeometry's U-section), a few cm in from the planking; UVs along the planks */
function bottomBoards(L: number, B: number, D: number, depth: number, seg = 40) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let n = 0;
  for (let i = 0; i <= seg; i++) {
    const u = 0.04 + (0.92 * i) / seg;
    const x = (u - 0.5) * L;
    const s = Math.sin(Math.PI * u);
    const w = Math.pow(s, 0.62) * (B / 2);
    const sheer = 0.18 * D * Math.pow(2 * Math.abs(u - 0.5), 2.2);
    const sa = (sheer + depth) / (D * Math.pow(s, 0.25));
    const half = sa >= 1 ? 0 : Math.max(0, Math.sqrt(1 - sa * sa) * w * 0.975 - 0.03);
    pos.push(x, -depth, -half, x, -depth, half);
    uv.push(x / 2, 0, x / 2, half / 1.2);
    if (i > 0) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    n += 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** a steamer chair: a slatted reclining back, a seat, a leg rest, wooden frame */
function steamerChair(m: THREE.Material) {
  const g = new THREE.Group();
  const slat = (w: number, l: number, at: THREE.Vector3, rx: number) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, l), m);
    s.position.copy(at);
    s.rotation.x = rx;
    g.add(s);
  };
  slat(0.56, 0.62, new THREE.Vector3(0, 0.62, -0.42), -1.05);
  slat(0.56, 0.5, new THREE.Vector3(0, 0.36, 0.05), -0.12);
  slat(0.52, 0.55, new THREE.Vector3(0, 0.3, 0.55), 0.18);
  for (const sx of [-0.29, 0.29]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 1.5), m);
    rail.position.set(sx, 0.32, 0.05);
    rail.rotation.x = 0.1;
    g.add(rail);
    for (const z of [-0.55, 0.75]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), m);
      leg.position.set(sx, 0.17, z);
      g.add(leg);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.55), m);
    arm.position.set(sx * 1.05, 0.55, -0.15);
    g.add(arm);
  }
  return g;
}

export class BoatDeck {
  readonly group = new THREE.Group();
  readonly boat = new THREE.Group();
  /** (mv7) the lifeboat's bow lantern (its light) */
  lantern!: THREE.PointLight;
  /** (mv7 w8) the lantern's flame (its colour is its brightness: v2 dims it for the pass insert, where its defocused glow
   *  filled the top of the frame) */
  flame?: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  /** the lifeboat's hull mesh (white) and its gunwale */
  private falls: THREE.Mesh[] = [];
  private fallTops: THREE.Vector3[] = [];
  /** the falls' hauling parts (group-local): from the davit block down to the deck cleat */
  readonly hauls: { top: THREE.Vector3; cleat: THREE.Vector3 }[] = [];
  /** a point on hauling part i at height y (group-local) */
  haulAt(i: number, y: number, out = new THREE.Vector3()) {
    const h = this.hauls[i];
    const u = (y - h.top.y) / (h.cleat.y - h.top.y);
    return out.lerpVectors(h.top, h.cleat, Math.max(0, Math.min(1, u)));
  }
  private windows: THREE.MeshStandardMaterial;
  private lampMat: THREE.MeshBasicMaterial;
  readonly lights: THREE.PointLight[] = [];
  readonly chairs: THREE.Group[] = [];
  /** fixed points (group-local): on the rail's top at x, the gauge's place on the wall */
  readonly gaugeSpot = new THREE.Vector3(-1.25, 1.42, -1.05);
  /** the gauge's mounting post (a teak board on a stanchion inboard of the rail, facing +x along the deck) */
  readonly gaugePost = new THREE.Group();
  readonly stars: THREE.Points;

  /** railGap: [x0, x1] an opening in the rail (where they step into the boat) */
  constructor(cin: Cinema, o: { boatNumber?: string; chairs?: boolean; railGap?: [number, number]; davits?: boolean; gaugePost?: boolean; buoys?: number[] } = {}) {
    const g = this.group;
    const L = DECK.length;
    const D = DECK.depth;
    // ---- the deck
    const pl = planksTexture();
    pl.repeat.set(L / 9, D / 9 * 2);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(L, D), mat(cin, 0.62, { map: pl, roughness: 0.75 }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0, -D / 2);
    deck.receiveShadow = true;
    g.add(deck);
    // ---- the deckhouse wall with its windows, and its roof edge
    const wt = wallTextures(L);
    this.windows = new THREE.MeshStandardMaterial({ color: silver(0.82), map: wt.map, emissive: new THREE.Color(1, 1, 1), emissiveMap: wt.emissive, emissiveIntensity: 1.6, roughness: 0.55, envMap: cin.envMap, envMapIntensity: 0.03 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(L, DECK.wallH), this.windows);
    wall.position.set(0, DECK.wallH / 2, -D);
    g.add(wall);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(L, 0.18, 0.9), mat(cin, 0.8));
    eave.position.set(0, DECK.wallH + 0.09, -D + 0.3);
    g.add(eave);
    // ---- globe lamps on brackets along the wall
    this.lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.1) });
    for (let i = 0; i < 5; i++) {
      const x = -L / 2 + 2.2 + i * ((L - 4.4) / 4);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), this.lampMat);
      lamp.position.set(x, 2.55, -D + 0.32);
      g.add(lamp);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.3), mat(cin, 0.3));
      br.position.set(x, 2.68, -D + 0.17);
      g.add(br);
      if (i % 2 === 0) {
        const pt = new THREE.PointLight(0xffffff, 6, 9, 1.6);
        pt.position.copy(lamp.position).add(new THREE.Vector3(0, -0.05, 0.12));
        g.add(pt);
        this.lights.push(pt);
      }
    }
    // ---- the rail: stanchions, two bars, a teak cap; lifebuoys hung on it
    const railMat = mat(cin, 0.5, { roughness: 0.4 });
    const grain = capGrainTexture();
    const gap = o.railGap ?? [1e9, 1e9];
    const runs: [number, number][] = gap[0] < 1e8 ? [[-L / 2, gap[0]], [gap[1], L / 2]] : [[-L / 2, L / 2]];
    for (let x = -L / 2; x <= L / 2 + 1e-6; x += 1.22) {
      if (x > gap[0] - 0.05 && x < gap[1] + 0.05) continue;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, DECK.railH, 8), railMat);
      s.position.set(x, DECK.railH / 2, 0);
      g.add(s);
    }
    for (const [a, b] of runs) {
      for (const y of [0.36, 0.7]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, b - a, 6), railMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.set((a + b) / 2, y, 0);
        g.add(bar);
      }
      // (mv7 w8) rounded, grained and varnished (CAP); was a flat box, tone 0.34
      const map = grain.clone();
      map.repeat.set((b - a) / CAP.tile, 1);
      map.needsUpdate = true;
      const teak = new THREE.MeshPhysicalMaterial({ color: silver(CAP.tone), map, roughness: 0.5, metalness: 0, clearcoat: CAP.coat, clearcoatRoughness: CAP.coatRough, envMap: cin.envMap, envMapIntensity: 0.05 });
      const cap = new THREE.Mesh(new RoundedBoxGeometry(b - a, 0.06, 0.11, 3, CAP.round), teak);
      cap.position.set((a + b) / 2, DECK.railH, 0);
      g.add(cap);
      // a stanchion closes each run at the gap
      if (gap[0] < 1e8) {
        const e = a === -L / 2 ? b : a;
        const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, DECK.railH + 0.04, 8), railMat);
        s.position.set(e, (DECK.railH + 0.04) / 2, 0);
        g.add(s);
      }
    }
    const bt = buoyTexture();
    for (const x of o.buoys ?? [-7.4, 7.6]) {
      const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.085, 14, 48), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6, envMap: cin.envMap, envMapIntensity: 0.03 }));
      buoy.position.set(x, 0.62, 0.11);
      g.add(buoy);
    }
    // ---- the hull side below the rail: black plating, a white sheer strake, portholes
    // (mv7) riveted plating: butt seams, laps and rivet rows (r3's sheer strake was a blank white band)
    const plate = platingTexture();
    const hullPlate = plate.clone();
    hullPlate.repeat.set((L * 3) / 7.2, (DECK.drop + 4) / 2.6);
    plate.repeat.set((L * 3) / 7.2, 1);
    const hull = new THREE.Mesh(new THREE.PlaneGeometry(L * 3, DECK.drop + 4), mat(cin, 0.1, { roughness: 0.4, map: hullPlate }));
    hull.position.set(0, -(DECK.drop + 4) / 2, 0.02);
    hull.rotation.y = 0;
    g.add(hull);
    const strake = new THREE.Mesh(new THREE.PlaneGeometry(L * 3, 2.6), mat(cin, 0.74, { map: plate }));
    strake.position.set(0, -1.3, 0.025);
    g.add(strake);
    {
      const geo = new THREE.CircleGeometry(0.2, 12);
      const n = 3 * 26;
      const inst = new THREE.InstancedMesh(geo, this.lampMat, n);
      const M = new THREE.Matrix4();
      let k = 0;
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 26; i++) {
          const on = h1(r * 99 + i) < 0.8;
          M.compose(new THREE.Vector3(-L * 1.4 + i * 2.6 + r * 0.9, PORT_Y - r * 2.6, 0.03), new THREE.Quaternion(), new THREE.Vector3(on ? 1 : 1e-4, on ? 1 : 1e-4, 1));
          inst.setMatrixAt(k++, M);
        }
      g.add(inst);
    }
    // ---- the davits: curved arms rising at the rail and reaching out over the side, a block at each head
    const davitMat = mat(cin, 0.55, { roughness: 0.45 });
    for (const sx of o.davits === false ? [] : [-1, 1]) {
      const x = sx * DECK.davitX;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, -0.25), new THREE.Vector3(x, 1.8, -0.15), new THREE.Vector3(x, 2.9, 0.4), new THREE.Vector3(x, 3.05, DECK.boatOut + 0.05)]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.075, 10), davitMat));
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.5), davitMat);
      base.position.set(x, 0.12, -0.25);
      g.add(base);
      const block = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14).rotateZ(Math.PI / 2), davitMat);
      block.position.set(x, 2.92, DECK.boatOut);
      g.add(block);
      this.fallTops.push(new THREE.Vector3(x, 2.85, DECK.boatOut));
      // the hauling part: from the block back inboard and down to a cleat on the deck, where a sailor pays it out
      const cleat = new THREE.Vector3(x + sx * 0.75, 0.22, -0.95);
      const top = new THREE.Vector3(x, 2.82, DECK.boatOut - 0.08);
      this.hauls.push({ top, cleat });
      const hd = cleat.clone().sub(top);
      const haul = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, hd.length(), 6), mat(cin, 0.72, { roughness: 0.9 }));
      haul.position.copy(top).add(cleat).multiplyScalar(0.5);
      haul.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hd.normalize());
      g.add(haul);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.08), davitMat);
      cl.position.copy(cleat).add(new THREE.Vector3(0, -0.14, 0));
      g.add(cl);
      // the slack coiled down on the deck beside the cleat
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 120; i++) {
        const a = i * 0.32;
        const r = 0.12 + 0.0022 * i;
        pts.push(new THREE.Vector3(cleat.x + sx * 0.45 + Math.cos(a) * r, 0.02 + 0.0004 * i, cleat.z + 0.1 + Math.sin(a) * r));
      }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.017, 6), mat(cin, 0.7, { roughness: 0.9 })));
      // the falls: rope from the block down to the boat's hook (stretched each frame)
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), mat(cin, 0.72, { roughness: 0.9 }));
      g.add(rope);
      this.falls.push(rope);
    }
    // ---- the lifeboat: white clinker hull, a dark gunwale, thwarts, oars, its number on the bow
    {
      const hullGeo = lifeboatGeometry(8.6, 2.5, 1.05);
      const bm = mat(cin, 0.86, { roughness: 0.45, side: THREE.DoubleSide });
      clinker(bm);
      this.boat.add(new THREE.Mesh(hullGeo, bm));
      // (mv7) the bottom boards she stands on, 0.62 m under the gunwale (r3 had none: her feet stood on air in the
      // white bowl), cut to the hull's own section at that depth
      this.boat.add(new THREE.Mesh(bottomBoards(8.6, 2.5, 1.05, BOAT.floor), mat(cin, 0.42, { roughness: 0.7, map: planksTexture() })));
      // (mv7) the boat's lantern on a short pole at the bow: it lights the boat, the people in it and the hull
      // plating beside it (r3's lowering and descent were a grey shape on black)
      {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, BOAT.lantern.y + 0.25, 6), mat(cin, 0.3));
        pole.position.set(BOAT.lantern.x, (BOAT.lantern.y - 0.25) / 2 - 0.12, 0);
        const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.2, 8, 1, true), mat(cin, 0.2, { wireframe: true }));
        cage.position.set(BOAT.lantern.x, BOAT.lantern.y, 0);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(BOAT.lantern.glow, BOAT.lantern.glow, BOAT.lantern.glow * 0.94) }));
        flame.position.copy(cage.position);
        this.lantern = new THREE.PointLight(0xffffff, BOAT.lantern.power, BOAT.lantern.range, 1.5);
        this.lantern.position.set(BOAT.lantern.x - 0.05, BOAT.lantern.y + 0.05, 0);
        this.flame = flame;
        this.boat.add(pole, cage, flame, this.lantern);
      }
      const gun = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 64), mat(cin, 0.3));
      gun.scale.set(4.3, 1.25, 1);
      gun.rotation.x = Math.PI / 2;
      gun.position.y = 0.06;
      this.boat.add(gun);
      for (let i = -3; i <= 3; i++) {
        const w = 2.2 * Math.pow(Math.sin(Math.PI * (0.5 + i / 8.6)), 0.62);
        const th = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, w), mat(cin, 0.6));
        th.position.set(i * 1.05, -0.32, 0);
        this.boat.add(th);
      }
      for (const z of [-0.5, 0.5]) {
        const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.2, 6).rotateZ(Math.PI / 2), mat(cin, 0.5));
        oar.position.set(0, -0.2, z);
        this.boat.add(oar);
      }
      const num = numberTexture(o.boatNumber ?? V2.boat6);
      for (const side of [1, -1]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshStandardMaterial({ map: num, transparent: true, roughness: 0.5, envMap: cin.envMap, envMapIntensity: 0.03, polygonOffset: true, polygonOffsetFactor: -2 }));
        p.position.set(3.3, -0.32, side * 0.86);
        p.rotation.y = side > 0 ? 0.35 : Math.PI - 0.35;
        this.boat.add(p);
      }
      g.add(this.boat);
    }
    // ---- the gauge's post: a teak board on a white stanchion, inboard of the rail, facing forward (+x)
    if (o.gaugePost !== false) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 12), mat(cin, 0.78, { roughness: 0.5 }));
      post.position.set(this.gaugeSpot.x - 0.12, 0.95, this.gaugeSpot.z);
      g.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.62), mat(cin, 0.34, { roughness: 0.45 }));
      board.position.set(this.gaugeSpot.x - 0.04, this.gaugeSpot.y, this.gaugeSpot.z);
      g.add(board);
      this.gaugePost.position.copy(this.gaugeSpot);
      this.gaugePost.rotation.y = Math.PI / 2;
      g.add(this.gaugePost);
    }
    // ---- steamer chairs along the wall
    if (o.chairs !== false) {
      const wood = mat(cin, 0.5, { roughness: 0.55 });
      for (const [x, ry] of [
        [-8.2, 0.25],
        [-6.9, 0.1],
        [-5.6, -0.15],
        [5.2, 0.2],
        [6.5, -0.1],
        [7.8, 0.05],
      ] as const) {
        const ch = steamerChair(wood);
        ch.position.set(x, 0, -D + 1.1);
        ch.rotation.y = Math.PI + ry;
        g.add(ch);
        this.chairs.push(ch);
      }
    }
    // ---- the sea far below, and the stars
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), mat(cin, 0.025, { roughness: 0.15 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -DECK.drop;
    g.add(sea);
    {
      const n = 1800;
      const p = new Float32Array(n * 3);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const az = h1(i * 3.3) * Math.PI * 2;
        const el = Math.pow(h1(i * 5.1 + 1), 1.5) * 1.4 - 0.05;
        const r = 330;
        p.set([Math.cos(el) * Math.cos(az) * r, Math.sin(el) * r - DECK.drop * 0.5, Math.cos(el) * Math.sin(az) * r], i * 3);
        const b = 0.3 + 1.5 * Math.pow(h1(i * 11.7), 6);
        c.set([b, b, b], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      this.stars = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.0, sizeAttenuation: false, vertexColors: true, depthWrite: false }));
      this.stars.frustumCulled = false;
      g.add(this.stars);
    }
  }

  /**
   * pose (pure). boatDrop: metres the boat has been lowered from its stowed height at the davit heads (it hangs
   * DECK.boatHang below the blocks); boatSwing: its swing (rad) about the falls; boatTilt: its fore-aft tilt
   */
  update(o: { boatDrop?: number; boatSwing?: number; boatTilt?: number; lamps?: number } = {}) {
    const drop = o.boatDrop ?? 0;
    const y = (this.fallTops[0]?.y ?? 2.85) - DECK.boatHang - drop;
    this.boat.position.set(0, y, DECK.boatOut);
    this.boat.rotation.set(o.boatSwing ?? 0, 0, o.boatTilt ?? 0);
    this.boat.updateMatrix();
    // the falls run from the blocks to the boat's hooks (fore and aft, on the boat's centre line)
    this.falls.forEach((rope, i) => {
      if (!this.fallTops[i]) return;
      const top = this.fallTops[i];
      const hook = new THREE.Vector3(top.x * 0.92, 0.25, 0).applyMatrix4(this.boat.matrix);
      const d = hook.clone().sub(top);
      rope.position.copy(top).add(hook).multiplyScalar(0.5);
      rope.scale.set(1, Math.max(0.01, d.length()), 1);
      rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    });
    const lm = o.lamps ?? 1;
    this.windows.emissiveIntensity = 1.6 * lm;
    this.lampMat.color.setScalar(2.2 * lm);
    for (const l of this.lights) l.intensity = 6 * lm;
  }
}
