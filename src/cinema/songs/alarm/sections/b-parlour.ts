import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Cinema } from '../../../cinema.ts';
import { silver, silverMat } from '../../../heroes/al-film.ts';
import { AlGauge, type GaugeMode } from '../../../heroes/al-gauge.ts';
import { AlFire } from '../../../heroes/al-fire.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { B_PARLOUR } from '../copy.ts';

/**
 * THE CROONER'S PARLOUR (builder B; ch1 + ch2, docs/storyboard-16.md › CH1, CH2). The set of his sound short,
 * built at real scale in metres and authored in SILVER tones (the film's amber tint dyes it; nothing here is
 * coloured but the stencils: the barometer's red needle and the fire):
 *   - the back wall (z = WALL_Z): striped wallpaper with a small fleur in the light stripes over a panelled
 *     wainscot and a dado rail; a picture rail and a cornice; a sampler (B_PARLOUR.sampler) in a frame
 *   - the WINDOW behind him (a sash window, night outside, LACE curtains inside, velvet drapes and a pelmet):
 *     where the fire starts (a lick at the sill in ch1; the lace alight and the wallpaper blistering in ch2)
 *   - THE GAUGE on the wall at his left (the parlour barometer, al-gauge 'parlour'): he reaches back for the
 *     ALARM knob without looking
 *   - the ARCHWAY to the hall at screen left, a spindled half-wall across it: the quartet pops up behind it
 *   - a standard lamp (a fringed shade, a practical light), a horn gramophone on a side table, an armchair,
 *     a patterned rug on floorboards
 * The crooner stands at CROONER (feet), facing +z (the camera's side). His left is +x (screen right).
 *
 *   const P = await Parlour.create(cin, { mode: 'film' });  group.add(P.group);
 *   P.sill / P.lace (AlFire line on the sill, sheet on the lace) · P.gauge (AlGauge) · P.anchors (points)
 *   P.update(t, { lamp })  every sub-frame (fires, gauge, lamp flicker)
 */

// ---------------------------------------------------------------- the room (metres)
export const ROOM = {
  /** the back wall plane */
  wallZ: -1.6,
  /** side walls */
  left: -2.7,
  right: 2.7,
  ceil: 3.0,
  /** the wainscot's top (dado rail) and the picture rail */
  dado: 0.92,
  picture: 2.42,
};
/** the window in the back wall: x centre, width, sill and head heights */
export const WINDOW = { x: -0.35, w: 1.1, sill: 0.95, head: 2.4 };
/** the archway to the hall (screen left): centre x, width, height; the half-wall the quartet ducks behind */
export const ARCH = { x: -1.98, w: 1.3, h: 2.1, rail: 1.12, hallFloor: -0.18 };
/** the parlour barometer's mount (the case's back centre on the wall) */
export const BAROMETER = new THREE.Vector3(0.66, 1.46, ROOM.wallZ);
/** where the crooner stands (feet) */
export const CROONER = new THREE.Vector3(0.24, 0, -1.12);
/** the lace's print tone (lit by the arc, a brighter lace outshines the fire behind it) */
const LACE_TONE = 0.72;
/** the sill fire's extent along the sill (window-local x): the left of the window, clear of him */
export const SILL_FIRE: [number, number] = [-0.48, 0.0];
/** the standard lamp (foot) and the gramophone's table */
export const LAMP = new THREE.Vector3(1.85, 0, -1.2);
export const GRAMOPHONE = new THREE.Vector3(1.2, 0, -1.28);
/**
 * (sweep 10) THE ROOM'S LAMP LIGHT. Sweep 9's parlour was evenly grey: the arc's cone was wide enough to wash the whole back
 * wall at one level, so nothing in the room had a direction. Now the arc is a POOL on him (a narrower cone that falls off all
 * the way to its edge; its place and level are sweep 9's, so his face is lit as before), the standard lamp is a real source
 * with its own pool on the wall and the floor at screen right, the window's lace spills a little into the room, the rim from
 * behind cuts his hat and shoulders out of the wall, and the corners fall to the fill.
 * `?allight=0` on the studio URL shows sweep 9's even light (the before).
 */
export const ROOM_LIGHT = {
  /** the arc's cone (radians; sweep 9: 0.42) and how much of it is falloff (0..1; sweep 9: 0.55). Wider = a flatter wall */
  keyAngle: 0.26,
  keyPenumbra: 1,
  /** the arc's level (sweep 9: 70; his face sits at the cone's centre, so the same number keeps the same face) */
  key: 70,
  /** the rim from behind and above him (sweep 9: 13) */
  rim: 20,
  /** the fill from everywhere (sweep 9: 0.55): the level the corners fall to */
  fill: 0.55,
  /** the standard lamp's bulb (x the section's lamp flicker; sweep 9: 2.2) and how far it reaches (metres; sweep 9: 5) */
  lamp: 3.4,
  lampReach: 4.5,
  /** the window's spill onto the sill, the drapes and the floor below (sweep 9: 0.15) */
  window: 0.5,
};
/** false with `?allight=0`: sweep 9's light */
const ROOM_LIGHT_ON = typeof location === 'undefined' || !/[?&]allight=0(&|$)/.test(location.search);

// ---------------------------------------------------------------- deterministic helpers
const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
function vn(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}
function texture(cv: HTMLCanvasElement, repeat?: [number, number], srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}
/** a grey in sRGB hex for a print tone 0..1 (canvas drawing) */
const g = (tone: number) => {
  const v = Math.round(Math.min(1, Math.max(0, tone)) * 255);
  return `rgb(${v},${v},${v})`;
};

// ---------------------------------------------------------------- canvases
/** striped wallpaper: wide light stripes with a small fleur, narrow dark pinstripe pairs, paper mottle */
function wallpaperTex() {
  const W = 512, H = 512;
  const [cv, c] = canvas(W, H);
  // one repeat = 0.32 m wide, 0.32 m tall
  c.fillStyle = g(0.6);
  c.fillRect(0, 0, W, H);
  // the dark stripe band
  c.fillStyle = g(0.43);
  c.fillRect(W * 0.62, 0, W * 0.38, H);
  // pinstripes either side of the light band
  c.fillStyle = g(0.3);
  for (const x of [0.58, 0.6, 0.0, 0.02]) c.fillRect(W * x, 0, W * 0.008, H);
  // the fleur in the light band (two per repeat, offset)
  const fleur = (x: number, y: number, s: number) => {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = g(0.48);
    c.beginPath();
    c.moveTo(0, -30);
    c.bezierCurveTo(12, -18, 10, -4, 0, 4);
    c.bezierCurveTo(-10, -4, -12, -18, 0, -30);
    c.fill();
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, 2);
      c.bezierCurveTo(sx * 10, -6, sx * 26, -6, sx * 22, 10);
      c.bezierCurveTo(sx * 18, 4, sx * 8, 6, 0, 10);
      c.fill();
    }
    c.fillRect(-2, 6, 4, 18);
    c.fillRect(-9, 12, 18, 3);
    c.restore();
  };
  fleur(W * 0.3, H * 0.27, 1.6);
  fleur(W * 0.3, H * 0.77, 1.6);
  // a fine vertical ribbing in the dark band (flock)
  c.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = W * 0.62; x < W; x += 6) c.fillRect(x, 0, 2, H);
  // paper mottle and age
  const img = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = vn(x / 40, y / 40, 3) * 0.5 + vn(x / 7, y / 7, 4) * 0.5;
      const k = 1 + (n - 0.5) * 0.08;
      const i = (y * W + x) * 4;
      img.data[i] *= k;
      img.data[i + 1] *= k;
      img.data[i + 2] *= k;
    }
  c.putImageData(img, 0, 0);
  return texture(cv, [1, 1]);
}

/** Nottingham lace: a net ground of hexagonal mesh, a scalloped hem, a border of flowers and a central medallion */
function laceTex() {
  const W = 512, H = 1024;
  const [cv, c] = canvas(W, H);
  c.clearRect(0, 0, W, H);
  c.strokeStyle = '#fff';
  c.fillStyle = '#fff';
  // the net: a fine diagonal mesh
  c.globalAlpha = 0.35;
  c.lineWidth = 1.2;
  for (let k = -H; k < W + H; k += 9) {
    c.beginPath();
    c.moveTo(k, 0);
    c.lineTo(k + H, H);
    c.stroke();
    c.beginPath();
    c.moveTo(k, H);
    c.lineTo(k + H, 0);
    c.stroke();
  }
  c.globalAlpha = 1;
  // flowers: rosettes in a lattice (denser at the hem)
  const rosette = (x: number, y: number, r: number) => {
    c.lineWidth = 2.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, r * 0.22, a, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, r * 0.18, 0, Math.PI * 2);
    c.fill();
  };
  for (let row = 0; row < 9; row++)
    for (let col = 0; col < 4; col++) {
      const x = (col + (row % 2) * 0.5) * (W / 4) + W / 8;
      const y = row * (H / 9) + 50;
      rosette(x, y, 18 + (row > 6 ? 6 : 0));
    }
  // vines between
  c.lineWidth = 2;
  for (let col = 0; col <= 4; col++) {
    c.beginPath();
    for (let y = 0; y <= H; y += 8) {
      const x = col * (W / 4) + Math.sin(y / 40) * 14;
      y ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.stroke();
  }
  // the hem: a solid band and scallops (alpha cuts the scallops out below)
  c.fillRect(0, H - 90, W, 26);
  for (let x = 0; x < W; x += 64) {
    c.beginPath();
    c.arc(x + 32, H - 64, 32, 0, Math.PI);
    c.fill();
  }
  c.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < W; x += 64) {
    c.beginPath();
    c.arc(x + 32, H - 64, 18, 0, Math.PI);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  return texture(cv, [2, 1]);
}

/** floorboards: long boards with seams, grain and wax; and a rug with a patterned border */
function boardsTex() {
  const W = 512, H = 512;
  const [cv, c] = canvas(W, H);
  const img = c.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const board = Math.floor(x / 64);
      const seam = x % 64 < 2 ? 0.35 : 1;
      const grain = 0.5 + 0.5 * Math.sin((y / H) * 30 + vn(x / 30, y / 140, board) * 6 + board * 2.1);
      const tone = (0.27 + 0.06 * h2(board, 1) + grain * 0.05 + vn(x / 3, y / 50, 9) * 0.03) * seam;
      const v = Math.round(Math.pow(tone, 1) * 255);
      const i = (y * W + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  return texture(cv, [6, 6]);
}
function rugTex() {
  const W = 1024, H = 640;
  const [cv, c] = canvas(W, H);
  c.fillStyle = g(0.32);
  c.fillRect(0, 0, W, H);
  // borders
  const band = (m: number, w: number, tone: number) => {
    c.strokeStyle = g(tone);
    c.lineWidth = w;
    c.strokeRect(m, m, W - m * 2, H - m * 2);
  };
  band(14, 18, 0.18);
  band(48, 40, 0.5);
  band(78, 8, 0.2);
  // the border's repeating motif (lozenges)
  c.fillStyle = g(0.24);
  for (let x = 60; x < W - 60; x += 40) {
    for (const y of [48, H - 48]) {
      c.beginPath();
      c.moveTo(x, y - 14);
      c.lineTo(x + 12, y);
      c.lineTo(x, y + 14);
      c.lineTo(x - 12, y);
      c.fill();
    }
  }
  for (let y = 70; y < H - 60; y += 40) {
    for (const x of [48, W - 48]) {
      c.beginPath();
      c.moveTo(x, y - 14);
      c.lineTo(x + 12, y);
      c.lineTo(x, y + 14);
      c.lineTo(x - 12, y);
      c.fill();
    }
  }
  // the field: a central medallion and a lattice
  c.strokeStyle = g(0.42);
  c.lineWidth = 3;
  for (let x = 120; x < W - 100; x += 60)
    for (let y = 120; y < H - 100; y += 60) {
      c.beginPath();
      c.moveTo(x, y - 12);
      c.lineTo(x + 12, y);
      c.lineTo(x, y + 12);
      c.lineTo(x - 12, y);
      c.closePath();
      c.stroke();
    }
  c.fillStyle = g(0.55);
  c.beginPath();
  c.ellipse(W / 2, H / 2, 150, 110, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = g(0.26);
  c.beginPath();
  c.ellipse(W / 2, H / 2, 110, 76, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = g(0.5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.beginPath();
    c.ellipse(W / 2 + Math.cos(a) * 60, H / 2 + Math.sin(a) * 42, 22, 9, a, 0, Math.PI * 2);
    c.fill();
  }
  // wool: a fine pile noise
  const img = c.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = 1 + (h2(x, y, 5) - 0.5) * 0.18 + (vn(x / 30, y / 30, 6) - 0.5) * 0.12;
      const i = (y * W + x) * 4;
      img.data[i] *= k;
      img.data[i + 1] *= k;
      img.data[i + 2] *= k;
    }
  c.putImageData(img, 0, 0);
  return texture(cv);
}
/** the sampler: cross-stitch on linen, a border of stitched flowers, the words */
function samplerTex(text: string) {
  const W = 768, H = 560;
  const [cv, c] = canvas(W, H);
  c.fillStyle = g(0.82);
  c.fillRect(0, 0, W, H);
  // linen weave
  c.fillStyle = 'rgba(0,0,0,0.05)';
  for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
  // a cross-stitch border
  c.strokeStyle = g(0.35);
  c.lineWidth = 2;
  const cross = (x: number, y: number, s: number) => {
    c.beginPath();
    c.moveTo(x - s, y - s);
    c.lineTo(x + s, y + s);
    c.moveTo(x + s, y - s);
    c.lineTo(x - s, y + s);
    c.stroke();
  };
  for (let x = 30; x < W - 20; x += 12) {
    cross(x, 30, 4);
    cross(x, H - 30, 4);
  }
  for (let y = 42; y < H - 30; y += 12) {
    cross(30, y, 4);
    cross(W - 30, y, 4);
  }
  // corner flowers
  for (const [x, y] of [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]]) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      cross(x + Math.cos(a) * 12, y + Math.sin(a) * 12, 4);
    }
    cross(x, y, 3);
  }
  c.fillStyle = g(0.2);
  const r = fitText(c, text, { x: 110, y: 110, w: W - 220, h: H - 220 }, { id: 'alarm/b/sampler', family: 'Fraunces', weight: 600, italic: true, maxSize: 110, minSize: 24, align: 'center', maxLines: 2, padding: 6 });
  drawFitted(c, r);
  return texture(cv);
}

// ---------------------------------------------------------------- the set
export interface ParlourOpts {
  mode?: GaugeMode;
}

export class Parlour {
  readonly group = new THREE.Group();
  readonly gauge: AlGauge;
  /** the fire at the window sill (a lick in ch1) */
  readonly sill: AlFire;
  /** the fire climbing the lace curtains (ch2) */
  readonly lace: AlFire;
  /** the lace curtains' material (scorched and burnt through by `lace`) */
  readonly laceMat: THREE.MeshStandardMaterial;
  /** the wallpaper's material (blisters and chars round the window) */
  readonly paperMat: THREE.MeshStandardMaterial;
  /** the drapes', pelmet's and chair's velvet (the drapes singe as the lace burns) */
  readonly velvetMat: THREE.MeshStandardMaterial;
  /** the lights: key (the arc lamp), back (the halo), fill, the standard lamp's bulb */
  readonly lights: { obie: THREE.PointLight; key: THREE.SpotLight; back: THREE.SpotLight; fill: THREE.HemisphereLight; lamp: THREE.PointLight; window: THREE.RectAreaLight | THREE.PointLight };
  /** named points (world = group-local, the group sits at the origin) */
  readonly anchors = {
    crooner: CROONER.clone(),
    barometer: BAROMETER.clone(),
    window: new THREE.Vector3(WINDOW.x, (WINDOW.sill + WINDOW.head) / 2, ROOM.wallZ),
    sill: new THREE.Vector3(WINDOW.x, WINDOW.sill, ROOM.wallZ + 0.12),
    arch: new THREE.Vector3(ARCH.x, ARCH.rail, ROOM.wallZ),
    quartet: new THREE.Vector3(ARCH.x, ARCH.hallFloor, ROOM.wallZ - 0.45),
    lamp: LAMP.clone(),
    gramophone: GRAMOPHONE.clone(),
  };
  private lampShade!: THREE.Mesh;

  private constructor(cin: Cinema, gauge: AlGauge, o: ParlourOpts) {
    const mode = o.mode ?? 'film';
    this.gauge = gauge;
    const G = this.group;
    const env = cin.envMap;
    // ---- materials (silver tones)
    this.paperMat = silverMat(cin, 1, { rough: 0.85, map: wallpaperTex() });
    (this.paperMat.map as THREE.Texture).repeat.set(1 / 0.32, 1 / 0.32);
    const wood = silverMat(cin, 0.32, { rough: 0.45, clearcoat: 0.4, env: 0.05 });
    const woodDark = silverMat(cin, 0.2, { rough: 0.4, clearcoat: 0.5, env: 0.05 });
    const plaster = silverMat(cin, 0.78, { rough: 0.9 });
    const brass = silverMat(cin, 0.8, { rough: 0.3, metal: 1, env: 0.6 });
    const velvet = silverMat(cin, 0.22, { rough: 0.95, sheen: 1 });
    this.velvetMat = velvet;
    // ---- floor, rug, ceiling
    const boards = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.right - ROOM.left, 8), silverMat(cin, 1, { rough: 0.55, clearcoat: 0.3, map: boardsTex() }));
    boards.rotation.x = -Math.PI / 2;
    boards.position.set(0, 0, ROOM.wallZ + 4);
    G.add(boards);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), silverMat(cin, 1, { rough: 0.98, map: rugTex() }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0.1, 0.004, -0.2);
    G.add(rug);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.right - ROOM.left, 8), plaster);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, ROOM.ceil, ROOM.wallZ + 4);
    ceil.userData.noShadow = true;
    G.add(ceil);
    // ---- the back wall: wallpaper above the dado, wainscot below, with holes for the window and the arch
    this.buildWall(cin, wood, woodDark, plaster);
    // side walls (only seen in wide shots)
    for (const sx of [ROOM.left, ROOM.right]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(8, ROOM.ceil), this.paperMat);
      side.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      side.position.set(sx, ROOM.ceil / 2, ROOM.wallZ + 4);
      G.add(side);
    }
    // ---- the window
    this.laceMat = silverMat(cin, LACE_TONE, { rough: 0.9, map: laceTex(), side: THREE.DoubleSide }) as THREE.MeshStandardMaterial;
    this.laceMat.transparent = true;
    this.laceMat.alphaTest = 0.25;
    this.laceMat.alphaMap = this.laceMat.map;
    this.buildWindow(cin, wood, velvet, brass);
    // ---- the archway to the hall, its spindled half-wall, the hall beyond
    this.buildArch(cin, wood, woodDark, plaster);
    // ---- the barometer
    gauge.group.position.copy(BAROMETER).add(new THREE.Vector3(0, 0, 0.005));
    G.add(gauge.group);
    // a brass picture hook and a cord above it
    const hook = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), brass);
    hook.position.set(BAROMETER.x, BAROMETER.y + 0.34, ROOM.wallZ + 0.01);
    G.add(hook);
    // ---- the standard lamp, the gramophone, an armchair, the sampler
    this.buildLamp(cin, brass, velvet);
    this.buildGramophone(cin, wood, woodDark, brass);
    this.buildChair(cin, wood, velvet);
    const sampler = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.306), silverMat(cin, 1, { rough: 0.9, map: samplerTex(B_PARLOUR.sampler) }));
    sampler.position.set(1.62, 1.78, ROOM.wallZ + 0.03);
    G.add(sampler);
    const frame = new THREE.Mesh(this.frameGeo(0.42, 0.306, 0.04, 0.025), silverMat(cin, 0.55, { rough: 0.35, metal: 1, env: 0.5 }));
    frame.position.set(1.62, 1.78, ROOM.wallZ + 0.005);
    G.add(frame);
    // ---- fire: the sill (a line just inside the glass), the lace (a sheet over both curtains)
    this.sill = AlFire.create(cin, { mode, region: { kind: 'line', a: [SILL_FIRE[0], 0, 0], b: [SILL_FIRE[1], 0, 0], h: 0.55 }, ceiling: ROOM.ceil - WINDOW.sill - 0.05, seed: 3, lightPower: 0.8 });
    this.sill.group.position.set(WINDOW.x, WINDOW.sill + 0.03, ROOM.wallZ + 0.1);
    G.add(this.sill.group);
    this.lace = AlFire.create(cin, { mode, region: { kind: 'sheet', w: WINDOW.w + 0.1, h: WINDOW.head - WINDOW.sill + 0.05, d: 0.06 }, ceiling: ROOM.ceil - WINDOW.sill - 0.05, seed: 7, lightPower: 1.6 });
    this.lace.group.position.set(WINDOW.x, WINDOW.sill + 0.02, ROOM.wallZ + 0.11);
    G.add(this.lace.group);
    this.lace.scorch(this.laceMat, { holes: true, edge: 0.06, spread: 0.05, holeDepth: 0.45, glow: 0.3 });
    // the paper round the window chars behind the climbing fire and blisters ahead of it; the drapes and pelmet singe
    this.lace.scorch(this.paperMat, { edge: 0.08, spread: 0.38, blister: 0.14 });
    this.lace.scorch(this.velvetMat, { edge: 0.06, spread: 0.3 });
    this.sill.scorch(this.paperMat, { edge: 0.1 });
    // ---- lights (white on film: the tint dyes the frame)
    const key = new THREE.SpotLight('#ffffff', 70, 14, 0.42, 0.55, 1.6);
    key.position.set(-1.9, 2.75, 2.6);
    key.target.position.set(0.1, 1.3, -1.0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.radius = 4;
    const back = new THREE.SpotLight('#ffffff', 13, 8, 0.32, 0.6, 1.6);
    back.position.set(0.9, 2.95, -1.5);
    back.target.position.copy(CROONER).add(new THREE.Vector3(0, 1.55, 0.1));
    const fill = new THREE.HemisphereLight('#ffffff', '#2a2a2a', 0.55);
    const lamp = new THREE.PointLight('#ffffff', 1.2, 5, 2);
    lamp.position.copy(LAMP).add(new THREE.Vector3(0, 1.48, 0));
    const win = new THREE.PointLight('#ffffff', 0.15, 3, 2);
    win.position.set(WINDOW.x, 1.7, ROOM.wallZ - 0.6);
    if (ROOM_LIGHT_ON) {
      key.angle = ROOM_LIGHT.keyAngle;
      key.penumbra = ROOM_LIGHT.keyPenumbra;
      key.intensity = ROOM_LIGHT.key;
      back.intensity = ROOM_LIGHT.rim;
      fill.intensity = ROOM_LIGHT.fill;
      lamp.distance = ROOM_LIGHT.lampReach;
      win.intensity = ROOM_LIGHT.window;
    }
    G.add(key, key.target, back, back.target, fill, lamp, win);
    // (sweep 8) THE OBIE: a small soft lamp by the lens (a cameraman's trick for faces): it fills the shadows the key's nose and
    // brim throw in his close shots, and throws none of its own; ch1/ch2 put it at the camera, per shot (`OBIE`)
    const obie = new THREE.PointLight('#ffffff', 0, 3.4, 2);
    this.group.add(obie);
    this.lights = { obie, key, back, fill, lamp, window: win };
    this.group.traverse((ob) => {
      const m = ob as THREE.Mesh;
      if (!m.isMesh || m.userData.noShadow) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const opaque = mats.every((x) => !x.transparent && x.blending === THREE.NormalBlending);
      if (opaque) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    void env;
  }

  static async create(cin: Cinema, o: ParlourOpts = {}) {
    const gauge = await AlGauge.create(cin, { face: 'parlour', mode: o.mode ?? 'film' });
    return new Parlour(cin, gauge, o);
  }

  /** a picture frame's moulding (a rectangle ring with a bevelled section) around w × h */
  private frameGeo(w: number, h: number, b: number, d: number) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 - b, -h / 2 - b);
    s.lineTo(w / 2 + b, -h / 2 - b);
    s.lineTo(w / 2 + b, h / 2 + b);
    s.lineTo(-w / 2 - b, h / 2 + b);
    s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w / 2, -h / 2);
    hole.lineTo(-w / 2, h / 2);
    hole.lineTo(w / 2, h / 2);
    hole.lineTo(w / 2, -h / 2);
    hole.closePath();
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: d * 0.4, bevelSize: b * 0.35, bevelSegments: 3 });
  }

  private buildWall(cin: Cinema, wood: THREE.Material, woodDark: THREE.Material, plaster: THREE.Material) {
    const G = this.group;
    const z = ROOM.wallZ;
    const W = ROOM.right - ROOM.left;
    // the papered wall (from the dado to the picture rail; plaster frieze above), with the window and arch cut out
    // one outline that goes round the archway (which breaks the dado), the window as a hole inside it
    const ax0 = ARCH.x - ARCH.w / 2, ax1 = ARCH.x + ARCH.w / 2;
    const archSide = ARCH.h - (ARCH.w / 2) * 0.35;
    const wallShape = new THREE.Shape();
    wallShape.moveTo(ROOM.left, ROOM.dado);
    wallShape.lineTo(ax0, ROOM.dado);
    wallShape.lineTo(ax0, archSide);
    wallShape.quadraticCurveTo(ARCH.x, ARCH.h + ARCH.w * 0.12, ax1, archSide);
    wallShape.lineTo(ax1, ROOM.dado);
    wallShape.lineTo(ROOM.right, ROOM.dado);
    wallShape.lineTo(ROOM.right, ROOM.picture);
    wallShape.lineTo(ROOM.left, ROOM.picture);
    wallShape.closePath();
    const win = new THREE.Path();
    const wx0 = WINDOW.x - WINDOW.w / 2 - 0.09, wx1 = WINDOW.x + WINDOW.w / 2 + 0.09;
    win.moveTo(wx0, WINDOW.sill);
    win.lineTo(wx0, WINDOW.head);
    win.lineTo(wx1, WINDOW.head);
    win.lineTo(wx1, WINDOW.sill);
    win.closePath();
    wallShape.holes.push(win);
    const wallGeo = new THREE.ShapeGeometry(wallShape, 24);
    // world-scale UVs (the paper's repeat is in metres)
    const pos = wallGeo.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i);
      uv[i * 2 + 1] = pos.getY(i);
    }
    wallGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const wall = new THREE.Mesh(wallGeo, this.paperMat);
    wall.position.z = z;
    G.add(wall);
    // the frieze above the picture rail and the cornice
    const frieze = new THREE.Mesh(new THREE.PlaneGeometry(W, ROOM.ceil - ROOM.picture), plaster);
    frieze.position.set(0, (ROOM.ceil + ROOM.picture) / 2, z);
    G.add(frieze);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.12), plaster);
    cornice.position.set(0, ROOM.ceil - 0.06, z + 0.06);
    G.add(cornice);
    const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, 0.18), plaster);
    cornice2.position.set(0, ROOM.ceil - 0.15, z + 0.03);
    G.add(cornice2);
    // the picture rail and the dado rail (mouldings)
    const rail = (y: number, h: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(W, h, d, 2, Math.min(h, d) * 0.3), mat);
      m.position.set(0, y, z + d / 2);
      G.add(m);
    };
    rail(ROOM.picture, 0.035, 0.03, wood);
    // the wainscot: panelled boards below the dado (the window bay and the arch break it)
    // the wainscot either side of the archway
    for (const [x0, x1] of [[ROOM.left, ax0], [ax1, ROOM.right]]) {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, ROOM.dado), wood);
      wm.position.set((x0 + x1) / 2, ROOM.dado / 2, z);
      G.add(wm);
    }
    // raised panels on the wainscot
    for (let x = ROOM.left + 0.35; x < ROOM.right - 0.2; x += 0.62) {
      if (x > ARCH.x - ARCH.w / 2 - 0.3 && x < ARCH.x + ARCH.w / 2 + 0.05) continue;
      const p = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.5, 0.025, 2, 0.008), woodDark);
      p.position.set(x + 0.24, 0.42, z + 0.012);
      G.add(p);
    }
    // the dado rail and the skirting stop at the archway's jambs
    const railSeg = (y: number, h: number, d: number, mat: THREE.Material) => {
      for (const [x0, x1] of [[ROOM.left, ax0], [ax1, ROOM.right]]) {
        const m = new THREE.Mesh(new RoundedBoxGeometry(x1 - x0, h, d, 2, Math.min(h, d) * 0.3), mat);
        m.position.set((x0 + x1) / 2, y, z + d / 2);
        G.add(m);
      }
    };
    railSeg(ROOM.dado, 0.05, 0.045, wood);
    railSeg(0.09, 0.18, 0.025, woodDark);
  }

  private buildWindow(cin: Cinema, wood: THREE.Material, velvet: THREE.Material, brass: THREE.Material) {
    /** (mv7) the drapes' tie-backs: the cord's radius round the gathered velvet (m), its depth (fraction of r) and
     *  how far out from the drape's centre its rosette hook sits on the wall */
    const TIEBACK = { r: 0.068, depth: 0.78, hook: 0.07 };
    /** (mv7) the drapes' centres, out from the window's edge (m): at 0.12 his left upper arm went through the right-hand
     *  drape on the reach for ALARM in ch1 and ch2 (collide/16.md rows 29, 31); now they overlap the architrave */
    const DRAPE_OUT = 0.065;
    const G = this.group;
    const z = ROOM.wallZ;
    const { x, w, sill, head } = WINDOW;
    const h = head - sill;
    // the reveal (the wall's depth round the window), the sill board, the architrave
    const revealMat = silverMat(cin, 0.7, { rough: 0.9 });
    for (const sx of [-1, 1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, h, 0.3), revealMat);
      r.position.set(x + sx * (w / 2 + 0.08), sill + h / 2, z - 0.15);
      G.add(r);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.02, 0.3), revealMat);
    top.position.set(x, head, z - 0.15);
    G.add(top);
    const sillB = new THREE.Mesh(new RoundedBoxGeometry(w + 0.3, 0.04, 0.24, 2, 0.01), wood);
    sillB.position.set(x, sill - 0.02, z + 0.04);
    G.add(sillB);
    const arch = new THREE.Mesh(this.frameGeo(w + 0.18, h, 0.08, 0.02), wood);
    arch.position.set(x, sill + h / 2, z);
    G.add(arch);
    // the sashes: two, each with glazing bars (3 × 2 panes), the meeting rail, glass
    const frameMat = silverMat(cin, 0.85, { rough: 0.5 });
    const gz = z - 0.12;
    const bar = (bx: number, by: number, bw: number, bh: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.035), frameMat);
      m.position.set(bx, by, gz);
      G.add(m);
    };
    bar(x, sill + 0.03, w, 0.06);
    bar(x, head - 0.03, w, 0.06);
    bar(x, sill + h / 2, w, 0.05);
    bar(x - w / 2 + 0.025, sill + h / 2, 0.05, h);
    bar(x + w / 2 - 0.025, sill + h / 2, 0.05, h);
    for (const fx of [-1 / 6, 1 / 6]) bar(x + fx * w * 1.0, sill + h / 2, 0.022, h);
    for (const fy of [0.25, 0.75]) bar(x, sill + h * fy, w, 0.022);
    // the night outside: a dark street with a lamp's glow far off (a backdrop beyond the glass)
    const [cv, c] = canvas(512, 512);
    const sky = c.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, g(0.08));
    sky.addColorStop(0.6, g(0.14));
    sky.addColorStop(1, g(0.1));
    c.fillStyle = sky;
    c.fillRect(0, 0, 512, 512);
    const glow = c.createRadialGradient(360, 300, 4, 360, 300, 140);
    glow.addColorStop(0, g(0.75));
    glow.addColorStop(0.08, g(0.4));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 512, 512);
    // rooftops opposite
    c.fillStyle = g(0.04);
    c.beginPath();
    c.moveTo(0, 360);
    for (const [px, py] of [[60, 360], [60, 330], [140, 330], [170, 300], [200, 330], [300, 330], [300, 350], [420, 350], [430, 320], [512, 320]]) c.lineTo(px, py);
    c.lineTo(512, 512);
    c.lineTo(0, 512);
    c.fill();
    const night = new THREE.Mesh(new THREE.PlaneGeometry(w * 3, h * 2.2), new THREE.MeshBasicMaterial({ map: texture(cv) }));
    night.position.set(x, sill + h / 2, z - 1.4);
    night.userData.noShadow = true;
    G.add(night);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.05, envMap: cin.envMap, envMapIntensity: 0.15, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    glass.position.set(x, sill + h / 2, gz - 0.01);
    G.add(glass);
    // the lace: two panels in gentle folds hanging from a brass rod inside the frame, the hems on the sill
    const lw = w * 0.56, lh = h - 0.06;
    for (const sx of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(lw, lh, 48, 8);
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), py = p.getY(i);
        const fold = Math.sin((px / lw) * Math.PI * 7 + sx) * 0.018 * (0.6 + 0.4 * (0.5 - py / lh));
        // tied back a little toward the sides at the bottom
        const tie = sx * Math.max(0, 0.25 - (py / lh + 0.5)) * 0.25 * (px * sx + lw / 2) / lw;
        p.setXYZ(i, px + tie * 0, py, fold);
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, this.laceMat);
      m.position.set(x + sx * (w / 2 - lw / 2 + 0.02), sill + 0.01 + lh / 2 + 0.03, z + 0.06);
      m.userData.noShadow = true;
      G.add(m);
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, w + 0.3, 12), brass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(x, head + 0.02, z + 0.07);
    G.add(rod);
    // velvet drapes either side (heavy folds), and the pelmet
    for (const sx of [-1, 1]) {
      const dw = 0.2, dh = head - 0.02 + 0.22;
      const geo = new THREE.PlaneGeometry(dw, dh, 40, 10);
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), py = p.getY(i);
        const fold = Math.sin((px / dw) * Math.PI * 5.5 + sx * 0.7) * 0.035 + 0.03;
        // gathered toward the tie-back at y ≈ 1.0
        const gather = 1 - 0.45 * Math.exp(-(((py + dh / 2 - 1.0) / 0.25) ** 2));
        p.setXYZ(i, px * gather, py, fold * (0.7 + 0.3 * gather));
      }
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, velvet);
      m.position.set(x + sx * (w / 2 + DRAPE_OUT), dh / 2, z + 0.13);
      G.add(m);
      // (mv7) the tie-back: a velvet cord round the gathered drape (r3's brass ring hung 6 cm in front of the
      // velvet, touching nothing: it floated at his hip in the knob shots), hooked to a brass rosette on the wall
      const tie = new THREE.Mesh(new THREE.TorusGeometry(TIEBACK.r, 0.009, 8, 40).rotateX(Math.PI / 2), velvet);
      tie.scale.set(1, 1, TIEBACK.depth);
      tie.position.set(x + sx * (w / 2 + DRAPE_OUT), 1.0, z + 0.16);
      G.add(tie);
      const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.012, 20).rotateX(Math.PI / 2), brass);
      rose.position.set(x + sx * (w / 2 + DRAPE_OUT + TIEBACK.hook), 1.0, z + 0.006);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 8).rotateX(Math.PI / 2), brass);
      arm.position.set(rose.position.x, 1.0, z + 0.085);
      G.add(rose, arm);
    }
    const pelmet = new THREE.Mesh(new RoundedBoxGeometry(w + 0.62, 0.24, 0.14, 2, 0.02), velvet);
    pelmet.position.set(x, head + 0.16, z + 0.12);
    G.add(pelmet);
    // a fringe under the pelmet (tassels)
    for (let k = 0; k < 28; k++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.009, 0.06, 6), silverMat(cin, 0.5, { rough: 0.7 }));
      t.position.set(x - (w + 0.58) / 2 + (k + 0.5) * ((w + 0.58) / 28), head + 0.01, z + 0.19);
      G.add(t);
    }
  }

  private buildArch(cin: Cinema, wood: THREE.Material, woodDark: THREE.Material, plaster: THREE.Material) {
    const G = this.group;
    const z = ROOM.wallZ;
    const ax0 = ARCH.x - ARCH.w / 2, ax1 = ARCH.x + ARCH.w / 2;
    // the arch's architrave (two jambs and a flat elliptical head)
    for (const sx of [ax0, ax1]) {
      const j = new THREE.Mesh(new RoundedBoxGeometry(0.1, ARCH.h, 0.06, 2, 0.01), wood);
      j.position.set(sx, ARCH.h / 2, z + 0.02);
      G.add(j);
    }
    const headCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax0, ARCH.h - (ARCH.w / 2) * 0.35, z + 0.03),
      new THREE.Vector3(ARCH.x, ARCH.h + ARCH.w * 0.12, z + 0.03),
      new THREE.Vector3(ax1, ARCH.h - (ARCH.w / 2) * 0.35, z + 0.03),
    );
    const headM = new THREE.Mesh(new THREE.TubeGeometry(headCurve, 40, 0.045, 8), wood);
    G.add(headM);
    // the hall beyond: a darker papered wall, a step down, a gas bracket's glow
    const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w + 1.2, 2.0), silverMat(cin, 0.25, { rough: 0.8 }));
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(ARCH.x, ARCH.hallFloor, z - 1.0);
    G.add(hallFloor);
    const step = new THREE.Mesh(new THREE.BoxGeometry(ARCH.w, -ARCH.hallFloor, 0.3), woodDark);
    step.position.set(ARCH.x, ARCH.hallFloor / 2, z - 0.15);
    G.add(step);
    const hallWall = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w + 1.4, ARCH.h + 0.6), silverMat(cin, 0.3, { rough: 0.85 }));
    hallWall.position.set(ARCH.x, (ARCH.h + 0.6) / 2 + ARCH.hallFloor, z - 1.9);
    G.add(hallWall);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(1.9, ARCH.h + 0.6), silverMat(cin, 0.26, { rough: 0.85 }));
      side.rotation.y = -sx * Math.PI / 2;
      side.position.set(ARCH.x + sx * (ARCH.w / 2 + 0.05), (ARCH.h + 0.6) / 2 + ARCH.hallFloor, z - 0.95);
      G.add(side);
    }
    const archKey = new THREE.SpotLight('#ffffff', 18, 7, 0.45, 0.6, 1.6);
    archKey.position.set(ARCH.x + 1.2, 2.7, z + 2.2);
    archKey.target.position.set(ARCH.x, 1.45, z - 0.45);
    G.add(archKey, archKey.target);
    const hallLight = new THREE.PointLight('#ffffff', 0.5, 3, 2);
    hallLight.position.set(ARCH.x + 0.5, 2.0, z - 1.4);
    G.add(hallLight);
    // the spindled half-wall across the arch (the quartet ducks behind it): a capping rail, a bottom rail, turned spindles
    const capH = ARCH.rail;
    const cap = new THREE.Mesh(new RoundedBoxGeometry(ARCH.w, 0.07, 0.14, 2, 0.015), wood);
    cap.position.set(ARCH.x, capH, z - 0.02);
    G.add(cap);
    const base = new THREE.Mesh(new THREE.BoxGeometry(ARCH.w, 0.22, 0.1), woodDark);
    base.position.set(ARCH.x, 0.11, z - 0.02);
    G.add(base);
    const prof: THREE.Vector2[] = [];
    const sh = capH - 0.22 - 0.035;
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const r = 0.018 + 0.012 * Math.sin(u * Math.PI * 3) ** 2 + (u < 0.08 || u > 0.92 ? 0.01 : 0);
      prof.push(new THREE.Vector2(r, u * sh));
    }
    const spGeo = new THREE.LatheGeometry(prof, 16);
    const n = 13;
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(spGeo, wood);
      s.position.set(ax0 + 0.08 + (i * (ARCH.w - 0.16)) / (n - 1), 0.22, z - 0.02);
      G.add(s);
    }
    // a solid backing behind the spindles (a portière curtain, so the ducked men stay hidden)
    const port = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w, capH), silverMat(cin, 0.18, { rough: 0.95, sheen: 0.8 }));
    port.position.set(ARCH.x, capH / 2, z - 0.09);
    G.add(port);
    void plaster;
  }

  private buildLamp(cin: Cinema, brass: THREE.Material, velvet: THREE.Material) {
    const G = this.group;
    const L = LAMP;
    // a turned brass column on a tripod foot
    const prof: THREE.Vector2[] = [];
    const pts: [number, number][] = [[0, 0], [0.16, 0.0], [0.17, 0.02], [0.06, 0.06], [0.04, 0.1], [0.022, 0.16], [0.018, 1.3], [0.03, 1.32], [0.016, 1.36], [0.016, 1.42], [0, 1.42]];
    for (const [r, y] of pts) prof.push(new THREE.Vector2(r, y));
    const col = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), brass);
    col.position.copy(L);
    G.add(col);
    // the fringed shade: a flared drum in silk, a beaded fringe
    const shadeProf = [new THREE.Vector2(0.17, 0), new THREE.Vector2(0.22, -0.04), new THREE.Vector2(0.26, -0.24), new THREE.Vector2(0.27, -0.26)];
    const silk = silverMat(cin, 0.85, { rough: 0.8, side: THREE.DoubleSide, emissive: 0.0 });
    this.lampShade = new THREE.Mesh(new THREE.LatheGeometry(shadeProf, 48), silk);
    this.lampShade.position.copy(L).add(new THREE.Vector3(0, 1.66, 0));
    this.lampShade.userData.noShadow = true;
    G.add(this.lampShade);
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.07, 5), velvet);
      f.position.copy(L).add(new THREE.Vector3(Math.cos(a) * 0.27, 1.66 - 0.26 - 0.035, Math.sin(a) * 0.27));
      G.add(f);
    }
  }

  private buildGramophone(cin: Cinema, wood: THREE.Material, woodDark: THREE.Material, brass: THREE.Material) {
    const G = this.group;
    const P = GRAMOPHONE;
    // a small round table on a pedestal
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 48), wood);
    top.position.copy(P).add(new THREE.Vector3(0, 0.72, 0));
    G.add(top);
    const ped = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0.2, 0), new THREE.Vector2(0.05, 0.08), new THREE.Vector2(0.035, 0.4), new THREE.Vector2(0.05, 0.7), new THREE.Vector2(0, 0.7)], 24), woodDark);
    ped.position.copy(P);
    G.add(ped);
    // the cabinet, turntable, record, crank
    const cab = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.15, 0.34, 2, 0.01), woodDark);
    cab.position.copy(P).add(new THREE.Vector3(0, 0.81, 0));
    G.add(cab);
    const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.006, 48), silverMat(cin, 0.06, { rough: 0.25, clearcoat: 0.8, env: 0.2 }));
    rec.position.copy(P).add(new THREE.Vector3(0, 0.892, 0));
    G.add(rec);
    // the tone arm and the flower horn (a flared, petalled cone pointing up and toward the room)
    const hornProf: THREE.Vector2[] = [];
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      hornProf.push(new THREE.Vector2(0.015 + Math.pow(u, 3.2) * 0.26, u * 0.5));
    }
    const hornGeo = new THREE.LatheGeometry(hornProf, 48);
    // petals: a scalloped rim (radial ripple)
    const hp = hornGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.06 * Math.cos(a * 8) * Math.pow(y / 0.5, 3);
      hp.setXYZ(i, x * k, y, z * k);
    }
    hornGeo.computeVertexNormals();
    const horn = new THREE.Mesh(hornGeo, silverMat(cin, 0.5, { rough: 0.3, metal: 0.85, env: 0.35, side: THREE.DoubleSide }));
    horn.position.copy(P).add(new THREE.Vector3(0.06, 0.95, 0.02));
    horn.rotation.set(-0.5, 0.6, -0.55);
    G.add(horn);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.18, 10), brass);
    arm.position.copy(P).add(new THREE.Vector3(0.08, 0.92, 0.02));
    arm.rotation.z = 1.2;
    G.add(arm);
  }

  private buildChair(cin: Cinema, wood: THREE.Material, velvet: THREE.Material) {
    const G = this.group;
    const c = new THREE.Group();
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.16, 0.66, 3, 0.05), velvet);
    seat.position.set(0, 0.42, 0);
    const back = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.62, 0.16, 3, 0.06), velvet);
    back.position.set(0, 0.78, -0.27);
    back.rotation.x = -0.12;
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.26, 0.64, 3, 0.05), velvet);
      arm.position.set(sx * 0.33, 0.6, 0.0);
      c.add(arm);
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.34, 10), wood);
        leg.position.set(sx * 0.3, 0.17, sz * 0.27);
        c.add(leg);
      }
    }
    const skirt = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.12, 0.68, 2, 0.02), velvet);
    skirt.position.set(0, 0.3, 0);
    c.add(seat, back, skirt);
    c.position.set(1.45, 0, -0.25);
    c.rotation.y = -0.6;
    G.add(c);
    void cin;
  }

  /** every sub-frame: fires, the barometer, the lamp's practical glow */
  update(t: number, o: { lamp?: number } = {}) {
    this.gauge.update(t);
    this.sill.update(t);
    this.lace.update(t);
    const lamp = o.lamp ?? 1;
    this.lights.lamp.intensity = (ROOM_LIGHT_ON ? ROOM_LIGHT.lamp : 2.2) * lamp;
    const m = this.lampShade.material as THREE.MeshStandardMaterial;
    m.emissive = silver(0.9);
    m.emissiveIntensity = 0.9 * lamp;
  }
}
