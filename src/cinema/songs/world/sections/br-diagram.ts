import * as THREE from 'three';
import { WD } from '../palette.ts';
import { PIGMENT, fillMaterial, keyMaterial, keyLine, printShape, circle, setInk, setAlpha, rng, type PrintMaterial } from '../../../heroes/wd-print.ts';
import { discMaterial, setDisc, mixHex } from './br-print.ts';

/**
 * THE DIAGRAM PLATE (builder D, br shot A: "A hotter world sheds heat faster"): a woodblock-printed science
 * plate in the manner of the Edo prints of Western learning: two globes printed side by side (stacked in
 * 9:16), each an orthographic Earth with a graticule and its continents cut as flat blocks. Both start as
 * today's Earth; the second one HEATS on "hotter world" (its seas bleach to a dry ochre, the land browns, a
 * vermilion halo is wiped round it) and, on "sheds heat … faster", throws off more, fatter, faster heat
 * arrows (×16: twice the absolute temperature sheds sixteen times the heat), and fills with machines.
 * All flat print blocks (wd-print's materials), in the plane z = 0 of this group; the group sits at AT.
 *
 *   const d = new Diagram(); ctx.group.add(d.group)      // setup
 *   d.update(t, k)                                       // k: { heat, more, fast, factories, print } 0..1
 *   d.layout(portrait)                                   // the globes' positions for this aspect
 *   d.cam(portrait) → { pos, target, fov }               // the plate's framing
 *   d.anchor(i, 'label' | 'times') → world point         // for the HUD's labels
 */

/** the plate's place in the world (far from the view, which is hidden while the plate is on) */
export const AT = new THREE.Vector3(0, 600, 0);
/** globe radius (world units) and centres per aspect */
const R = 1;
const LAYOUT = {
  land: [new THREE.Vector2(-1.6, -0.12), new THREE.Vector2(1.6, -0.12)],
  port: [new THREE.Vector2(0, 1.32), new THREE.Vector2(0, -1.42)],
};
/** camera distance, fov and aim height per aspect (9:16 stands back and aims low so the hot globe and its halo end
 * above the read-along slip; r1's slip covered the globe's lower third) */
const CAM = { land: { d: 7.6, fov: 34, y: 0.05 }, port: { d: 9.2, fov: 52, y: -0.42 } };
/** heat arrows: count per globe slot, travel (world units beyond the rim), speed (cycles per second) */
const ARROWS = 16;
const COOL_ARROWS = 6;
const TRAVEL = 0.7;
/** the hot globe's arrows start this far further out (its halo's reach beyond the rim, world units) */
const HALO_CLEAR = 0.3;

/** the globes' centre of view (orthographic): lat, lon (degrees) */
const LAT0 = 12;
const LON0 = 16;

// coarse coastlines (lat, lon), enough to read as Africa, Europe, Arabia, India and Brazil's bulge
const AFRICA: [number, number][] = [
  [35.8, -5.9], [37.0, 10.0], [33.5, 11.0], [32.6, 15.0], [30.5, 19.0], [32.8, 22.0], [31.5, 25.0], [31.4, 30.0], [31.2, 32.3], [29.9, 32.6], [27.0, 33.9], [22.0, 36.8],
  [18.0, 38.5], [15.5, 39.5], [12.5, 43.3], [11.8, 51.2], [7.0, 49.5], [2.0, 45.5], [-1.5, 41.5], [-4.5, 39.5], [-10.5, 40.4], [-15.0, 40.7], [-20.0, 35.0],
  [-25.9, 32.9], [-29.9, 31.0], [-33.0, 27.5], [-34.0, 25.6], [-34.8, 20.0], [-33.9, 18.4], [-28.6, 16.5], [-22.9, 14.5], [-17.0, 11.8], [-12.0, 13.6], [-6.0, 12.3],
  [-1.0, 9.0], [0.4, 9.4], [3.8, 9.6], [4.3, 6.0], [6.4, 3.4], [5.5, -0.2], [4.5, -7.5], [7.0, -12.0], [9.5, -13.7], [12.0, -16.8], [14.7, -17.5], [21.0, -17.0],
  [27.0, -13.2], [30.4, -9.6], [33.6, -7.6],
];
const MADAGASCAR: [number, number][] = [[-12.0, 49.3], [-16.0, 50.3], [-25.6, 47.0], [-24.0, 43.7], [-16.0, 44.4]];
const EURASIA: [number, number][] = [
  [36.0, -5.6], [38.0, -0.5], [41.4, 2.2], [43.3, 5.4], [44.4, 8.9], [42.5, 11.0], [40.6, 14.3], [38.0, 15.6], [40.4, 17.0], [40.6, 18.5], [43.0, 14.0], [45.6, 13.8],
  [42.6, 18.1], [40.0, 19.8], [36.6, 22.0], [38.5, 24.0], [40.9, 26.0], [41.2, 29.0], [41.5, 32.0], [42.0, 35.0], [41.0, 39.0], [41.5, 41.5], [44.5, 38.0], [46.5, 30.5],
  [45.5, 29.5], [43.0, 28.0], [41.0, 28.8], [40.4, 26.5], [38.4, 26.5], [36.8, 28.0], [36.2, 30.0], [36.6, 34.5], [36.6, 36.2], [34.0, 35.5], [31.5, 34.4], [29.5, 35.0],
  [24.0, 38.0], [21.5, 39.1], [16.9, 42.5], [12.8, 43.5], [12.8, 45.0], [14.5, 49.0], [17.0, 54.5], [18.0, 56.5], [22.5, 59.8], [24.0, 57.0], [26.4, 56.4], [24.0, 52.0],
  [26.2, 50.2], [29.4, 48.0], [30.0, 50.0], [27.0, 56.8], [25.3, 61.5], [24.8, 66.8], [22.5, 69.0], [21.0, 72.8], [19.0, 72.8], [15.0, 74.0], [11.0, 75.8], [8.1, 77.5],
  [10.0, 79.8], [13.0, 80.3], [16.0, 82.0], [20.3, 86.8], [22.0, 88.5], [22.0, 90.0], [20.0, 92.5], [16.5, 94.5], [16.0, 97.6], [13.0, 98.5], [10.0, 98.5], [8.0, 98.3],
  [4.0, 100.5], [1.5, 103.5], [8.0, 104.5], [13.0, 100.5], [12.0, 103.0], [10.5, 106.5], [16.0, 108.5], [21.0, 108.0], [30.0, 112.0], [45.0, 112.0], [60.0, 112.0],
  [72.0, 112.0], [73.0, 80.0], [69.0, 60.0], [68.5, 43.0], [70.0, 32.0], [71.0, 26.0], [67.5, 13.0], [62.5, 5.0], [58.0, 6.5], [57.7, 10.6], [55.5, 8.1], [53.5, 8.0],
  [51.0, 2.5], [49.6, -1.6], [48.4, -4.8], [46.2, -1.2], [43.4, -1.8], [43.3, -9.2], [37.0, -9.0],
];
const BRITAIN: [number, number][] = [[50.1, -5.6], [50.8, 1.2], [52.9, 1.7], [55.8, -1.8], [58.6, -3.1], [58.4, -5.2], [55.5, -5.6], [54.5, -3.3], [53.3, -4.6], [51.7, -5.2]];
const IRELAND: [number, number][] = [[51.5, -9.8], [52.1, -6.4], [54.4, -5.6], [55.3, -7.3], [54.3, -10.1], [53.0, -9.9]];
const SAMERICA: [number, number][] = [
  [10.5, -66.0], [10.6, -61.5], [8.5, -59.8], [5.8, -55.0], [4.0, -51.5], [1.5, -50.0], [-1.0, -48.5], [-2.8, -40.0], [-5.2, -35.3], [-8.0, -34.9], [-13.0, -38.5],
  [-18.0, -39.5], [-23.0, -43.0], [-25.5, -48.5], [-29.0, -49.0], [-33.0, -52.5], [-34.9, -56.0], [-38.7, -62.3], [-42.0, -63.5], [-46.0, -67.5], [-52.0, -69.0],
  [-54.0, -70.0], [-50.0, -74.0], [-40.0, -74.0], [-30.0, -72.0], [-18.0, -71.0], [-5.0, -75.0], [5.0, -75.0], [11.0, -72.0],
];
const LANDS = [AFRICA, MADAGASCAR, EURASIA, BRITAIN, IRELAND, SAMERICA];
/** where the machines stand (lat, lon), in the order they appear on the hot Earth (the first three are on both) */
const MACHINES: [number, number][] = [
  [48, 9], [5, 22], [24, 44], [28, 2], [-12, 26], [52, 30], [18, 77], [-25, 23], [10, 0], [34, 52], [0, 34], [42, 0], [-3, 15], [20, 18], [60, 50], [-30, 28],
];

const D2R = Math.PI / 180;
/** orthographic projection onto the unit disc; points behind the limb are pushed onto it */
function ortho(lat: number, lon: number) {
  const la = lat * D2R;
  const lo = (lon - LON0) * D2R;
  const l0 = LAT0 * D2R;
  const x = Math.cos(la) * Math.sin(lo);
  const y = Math.cos(l0) * Math.sin(la) - Math.sin(l0) * Math.cos(la) * Math.cos(lo);
  const c = Math.sin(l0) * Math.sin(la) + Math.cos(l0) * Math.cos(la) * Math.cos(lo);
  const v = new THREE.Vector2(x, y);
  if (c < 0) v.normalize();
  return { v, front: c >= 0 };
}
function densify(pts: [number, number][], step = 2) {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

interface Arrow {
  g: THREE.Group;
  line: PrintMaterial;
  head: PrintMaterial;
  angle: number;
  phase: number;
}

interface Globe {
  g: THREE.Group;
  sea: THREE.ShaderMaterial;
  halo: THREE.ShaderMaterial;
  haloMesh: THREE.Mesh;
  land: PrintMaterial[];
  grid: PrintMaterial;
  rim: PrintMaterial;
  arrows: Arrow[];
  machines: { g: THREE.Group; mats: PrintMaterial[] }[];
}

const COOL = { sea: PIGMENT.prussian, seaLit: '#6D8DB5', land: PIGMENT.leaf, landB: PIGMENT.leafPale };
const HOT = { sea: '#D9B57A', seaLit: '#EBD5A6', land: '#8A4A2A', landB: '#B0663A', halo: WD.vermilion };

export class Diagram {
  readonly group = new THREE.Group();
  private globes: Globe[] = [];
  private between: THREE.Group;
  private betweenKey: PrintMaterial;
  private betweenFill: PrintMaterial;
  private portrait = false;

  constructor() {
    this.group.position.copy(AT);
    // the plate's paper (a washi sheet; the print's frame draws the margin over it in the HUD)
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), fillMaterial({ ink: WD.washi, grain: 0.05, seed: 81 }));
    paper.position.z = -0.4;
    this.group.add(paper);
    for (let i = 0; i < 2; i++) this.globes.push(this.globe(i));
    // the printed arrow between the globes: today → heated (drawn on "hotter")
    this.between = new THREE.Group();
    const shaft = [new THREE.Vector2(-0.34, -0.07), new THREE.Vector2(0.12, -0.07), new THREE.Vector2(0.12, -0.17), new THREE.Vector2(0.38, 0), new THREE.Vector2(0.12, 0.17), new THREE.Vector2(0.12, 0.07), new THREE.Vector2(-0.34, 0.07)];
    this.betweenFill = fillMaterial({ ink: WD.vermilion, grain: 0.5, seed: 91 });
    this.betweenKey = keyMaterial({ seed: 92 });
    const s = printShape(shaft, { fill: false, fillMaterial: this.betweenFill, key: { width: 0.03, taper: [0, 0], material: this.betweenKey } });
    const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(shaft)), this.betweenFill);
    s.add(fm);
    this.between.add(s);
    this.group.add(this.between);
  }

  private globe(i: number): Globe {
    const g = new THREE.Group();
    const R0 = rng(500 + i * 17);
    // the halo (behind), the sea disc (radial bokashi: lit top-left, deep at the rim), the land blocks, the graticule, the rim
    const halo = discMaterial({ inner: HOT.halo, outer: HOT.halo, r0: 1 / 1.55, r1: 1, radius: R * 1.55, ring: true, density: 0.85, seed: 3 + i, alpha: 0 });
    const haloMesh = new THREE.Mesh(new THREE.CircleGeometry(R * 1.55, 96), halo);
    haloMesh.position.z = -0.05;
    haloMesh.renderOrder = 1;
    g.add(haloMesh);
    const sea = discMaterial({ inner: COOL.seaLit, outer: COOL.sea, r0: 0.05, r1: 0.95, radius: R, density: 1, seed: 7 + i });
    const seaMesh = new THREE.Mesh(new THREE.CircleGeometry(R, 128), sea);
    seaMesh.renderOrder = 2;
    g.add(seaMesh);
    const land: PrintMaterial[] = [];
    const landKey = keyMaterial({ seed: 30 + i, rough: 0.3 });
    LANDS.forEach((L, k) => {
      const pts = densify(L, 1.5).map(([la, lo]) => ortho(la, lo).v.multiplyScalar(R * 0.995));
      const m = fillMaterial({ ink: COOL.land, ink2: COOL.landB, bokashi: { axis: 'y', from: -0.9, to: 0.9, wobble: 0.2 }, grain: 0.45, grainScale: 9, seed: 40 + k + i * 9 });
      const shp = printShape(pts, { fill: false, fillMaterial: m, z: 0.01, key: { width: 0.012, taper: [0, 0], pressure: 0.25, material: landKey } });
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), m);
      fm.position.z = 0.01;
      fm.renderOrder = 3;
      shp.add(fm);
      shp.traverse((o) => { if (o !== fm) o.renderOrder = 4; });
      g.add(shp);
      land.push(m);
    });
    // graticule: parallels every 30°, meridians every 30° (front hemisphere only)
    const grid = keyMaterial({ seed: 60 + i, rough: 0.2, voids: 0.45 });
    for (let lat = -60; lat <= 60; lat += 30) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 3) {
        const o = ortho(lat, lon);
        if (o.front) pts.push(new THREE.Vector3(o.v.x * R, o.v.y * R, 0.02));
        else if (pts.length > 1) break;
      }
      if (pts.length > 2) g.add(Object.assign(keyLine(sortArc(pts), { width: 0.006, taper: [0.05, 0.05], pressure: 0.2, material: grid, smooth: false }), { renderOrder: 4 }));
    }
    for (let lon = LON0 - 90; lon <= LON0 + 90; lon += 30) {
      const pts: THREE.Vector3[] = [];
      for (let lat = -90; lat <= 90; lat += 3) {
        const o = ortho(lat, lon);
        if (o.front) pts.push(new THREE.Vector3(o.v.x * R, o.v.y * R, 0.02));
      }
      if (pts.length > 2) g.add(Object.assign(keyLine(pts, { width: 0.006, taper: [0.05, 0.05], pressure: 0.2, material: grid, smooth: false }), { renderOrder: 4 }));
    }
    // the rim: one confident keyblock line
    const rim = keyMaterial({ seed: 70 + i });
    g.add(Object.assign(keyLine(circle(R, 160).map((p) => new THREE.Vector3(p.x, p.y, 0.03)), { width: 0.028, closed: true, pressure: 0.35, material: rim }), { renderOrder: 5 }));
    // heat arrows: a wavy shaft and a head, pointing out along +x in the arrow's local frame
    const arrows: Arrow[] = [];
    for (let a = 0; a < ARROWS; a++) {
      const ag = new THREE.Group();
      const L = 0.5;
      const wav: THREE.Vector3[] = [];
      for (let k = 0; k <= 40; k++) {
        const x = (k / 40) * L;
        wav.push(new THREE.Vector3(x, Math.sin((x / L) * Math.PI * 2 * 2.0) * 0.045 * Math.sin((x / L) * Math.PI * 0.9 + 0.2), 0.04));
      }
      const line = keyMaterial({ ink: WD.vermilion, seed: 80 + a + i * 31, voids: 0.15 });
      const lm = keyLine(wav, { width: 0.05, taper: [0.25, 0.02], pressure: 0.3, material: line, smooth: true });
      lm.renderOrder = 6;
      ag.add(lm);
      const head = fillMaterial({ ink: WD.vermilion, grain: 0.3, seed: 120 + a + i * 31 });
      const tri = [new THREE.Vector2(L - 0.01, -0.08), new THREE.Vector2(L + 0.15, 0), new THREE.Vector2(L - 0.01, 0.08)];
      const hm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tri)), head);
      hm.position.z = 0.04;
      hm.renderOrder = 6;
      ag.add(hm);
      g.add(ag);
      // the first COOL_ARROWS are evenly spaced; the rest fill the gaps (a little jitter)
      const angle = a < COOL_ARROWS ? (a / COOL_ARROWS) * Math.PI * 2 + 0.3 : ((a - COOL_ARROWS + 0.5) / (ARROWS - COOL_ARROWS)) * Math.PI * 2 + 0.3 + (R0() - 0.5) * 0.15;
      arrows.push({ g: ag, line, head, angle, phase: R0() });
    }
    // machines: a sawtooth-roofed hall with a chimney, printed in sumi on the land
    const machines = MACHINES.map(([la, lo], k) => {
      const mg = new THREE.Group();
      const o = ortho(la, lo);
      const s = 0.075 * Math.sqrt(Math.max(0.3, 1 - o.v.lengthSq()));
      const hall = [
        new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 0.9), new THREE.Vector2(0.55, 0.55), new THREE.Vector2(0.55, 0.9), new THREE.Vector2(0.1, 0.55),
        new THREE.Vector2(0.1, 0.9), new THREE.Vector2(-0.35, 0.55), new THREE.Vector2(-0.35, 1.5), new THREE.Vector2(-0.6, 1.5), new THREE.Vector2(-0.6, 0.9), new THREE.Vector2(-1, 0.6),
      ].map((p) => p.clone().multiplyScalar(s));
      const m = fillMaterial({ ink: WD.sumi, grain: 0.2, seed: 140 + k + i * 41 });
      const hm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(hall)), m);
      hm.renderOrder = 5;
      mg.add(hm);
      mg.position.set(o.v.x * R, o.v.y * R - s * 0.4, 0.035);
      g.add(mg);
      return { g: mg, mats: [m] };
    });
    this.group.add(g);
    return { g, sea, halo, haloMesh, land, grid, rim, arrows, machines };
  }

  layout(portrait: boolean) {
    this.portrait = portrait;
    const L = portrait ? LAYOUT.port : LAYOUT.land;
    this.globes.forEach((gl, i) => gl.g.position.set(L[i].x, L[i].y, 0));
    const mid = L[0].clone().add(L[1]).multiplyScalar(0.5);
    this.between.position.set(mid.x, mid.y, 0.02);
    this.between.rotation.z = portrait ? -Math.PI / 2 : 0;
  }

  /** the plate's framing for this aspect (world, includes AT) with a slow push k (0..1) */
  cam(portrait: boolean, push = 0) {
    const c = portrait ? CAM.port : CAM.land;
    const d = c.d * (1 - 0.06 * push);
    const target = new THREE.Vector3(0, c.y, 0).add(AT);
    return { pos: target.clone().add(new THREE.Vector3(0, 0, d)), target, fov: c.fov };
  }

  /** a world point for a HUD label: under globe i ('label'), or beside the hot globe's arrows ('times') */
  anchor(i: number, what: 'label' | 'times' | 'centre') {
    const L = this.portrait ? LAYOUT.port : LAYOUT.land;
    const c = L[i];
    if (what === 'centre') return new THREE.Vector3(c.x, c.y, 0).add(AT);
    // 9:16: up beside the hot globe's shoulder (below it is the lyric slip)
    if (what === 'times') return new THREE.Vector3(c.x + (this.portrait ? 1.3 : 1.15), c.y + (this.portrait ? 0.78 : -0.95), 0).add(AT);
    return new THREE.Vector3(c.x, c.y + R + (this.portrait ? 0.3 : 0.36), 0).add(AT);
  }

  /**
   * Pose the plate at time t. k.print: 0..1 the plate printing on (keylines and blocks); k.heat: 0..1 the
   * second globe heated; k.more: 0..1 its extra arrows; k.fast: 0..1 their speed and weight; k.machines:
   * how many machines stand on the hot Earth (0..16; the cool Earth keeps three); k.between: the arrow
   * between them (0..1).
   */
  update(t: number, k: { print: number; heat: number; more: number; fast: number; machines: number; between: number }) {
    this.globes.forEach((gl, i) => {
      const heat = i === 1 ? k.heat : 0;
      setDisc(gl.sea, mixHex(COOL.seaLit, HOT.seaLit, heat), mixHex(COOL.sea, HOT.sea, heat));
      for (const m of gl.land) setInk(m, mixHex(COOL.land, HOT.land, heat), mixHex(COOL.landB, HOT.landB, heat));
      gl.halo.uniforms.uAlpha.value = heat;
      gl.haloMesh.visible = heat > 0.005;
      gl.haloMesh.scale.setScalar(0.85 + 0.15 * heat + Math.sin(t * 3.1) * 0.01 * heat);
      const pr = Math.min(1, k.print * 1.2);
      for (const m of [gl.rim, gl.grid]) m.uniforms.uPass.value = pr;
      gl.sea.uniforms.uAlpha.value = Math.min(1, Math.max(0, k.print * 2 - 0.4));
      for (const m of gl.land) setAlpha(m, Math.min(1, Math.max(0, k.print * 2 - 0.7)));
      // arrows: the cool ones (and the hot globe's first six) drift out slowly; the hot globe's extra ones join
      const fast = i === 1 ? k.fast : 0;
      const more = i === 1 ? k.more : 0;
      const L = this.portrait ? LAYOUT.port : LAYOUT.land;
      const other = L[1 - i].clone().sub(L[i]).normalize();
      const speed = 0.32 + fast * 0.5;
      const size = 0.72 + (i === 1 ? heat * 0.1 + fast * 0.16 : 0);
      gl.arrows.forEach((a, n) => {
        const extra = n >= COOL_ARROWS;
        const on = extra ? Math.min(1, Math.max(0, more * (ARROWS - COOL_ARROWS) - (n - COOL_ARROWS))) : 1;
        // a pure function of t: the phase accumulates the speed change smoothly (speed ramps are short)
        const u = (((t * speed + a.phase) % 1) + 1) % 1;
        // arrows pointing at the other globe stay home (they would land on it)
        const toward = Math.cos(a.angle) * other.x + Math.sin(a.angle) * other.y;
        const away = 1 - Math.min(1, Math.max(0, (toward - 0.5) / 0.3));
        const alpha = away * on * Math.sin(Math.PI * u) ** 0.7 * Math.min(1, Math.max(0, k.print * 2 - 1));
        a.g.visible = alpha > 0.01;
        if (!a.g.visible) return;
        // the hot globe's arrows start outside its vermilion halo, so they read against the paper
        const r = R + 0.06 + (i === 1 ? heat * HALO_CLEAR : 0) + u * TRAVEL * (0.8 + 0.2 * size);
        a.g.position.set(Math.cos(a.angle) * r, Math.sin(a.angle) * r, 0);
        a.g.rotation.z = a.angle;
        a.g.scale.set(size * (0.9 + 0.15 * fast), size * (1 + fast * 0.3), 1);
        setAlpha(a.line, alpha);
        setAlpha(a.head, alpha);
      });
      gl.machines.forEach((m, n) => {
        const want = i === 1 ? Math.max(3, k.machines) : 3;
        const on = Math.min(1, Math.max(0, want - n));
        const s = on > 0 ? 0.6 + 0.4 * on + (on < 1 ? Math.sin(on * Math.PI) * 0.4 : 0) : 0;
        m.g.visible = on > 0.01 && k.print > 0.6;
        m.g.scale.setScalar(Math.max(0.001, s));
      });
    });
    this.between.visible = k.between > 0.01;
    this.between.scale.set(Math.max(0.001, k.between), 1, 1);
    setAlpha(this.betweenFill, Math.min(1, k.between * 1.5));
    this.betweenKey.uniforms.uPass.value = k.between;
  }
}

/** order a parallel's front-hemisphere points left to right (the sampling can wrap around the dateline) */
function sortArc(pts: THREE.Vector3[]) {
  return pts.slice().sort((a, b) => a.x - b.x);
}
