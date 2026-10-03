import * as THREE from 'three';
import { fillMaterial, keyMaterial, keyLine, curl, setAlpha, setHeat, type PrintMaterial } from '../../../heroes/wd-print.ts';

/**
 * THE GREAT WAVE OF STEAM (builder D, br shot D and the triptych's first sheet: "The oceans boil away to cool
 * its machines"): Hokusai's wave, quoted and turned to steam. It rises off the sea behind the wire as the
 * thermometer passes WATER BOILS: a white body wiped grey at its base, a crest that overhangs toward the
 * land and curls into a spiral, claw-curls at its lip, and the face's flow lines, all cut as keyblock lines.
 * Two smaller waves rise farther out. Flat print blocks facing the camera, standing on the sea.
 *
 *   const s = new SteamWave(); ctx.group.add(s.group)   // setup
 *   s.update(t, rise, heat?, ink?)                      // rise 0..1 (0 = flat on the sea, 1 = full height); ink 0..1 (the black flood takes it)
 */

/** where the waves stand on the sea (world) and their size (height, world units) */
const WAVES = [
  { at: new THREE.Vector3(43, 0, -108), h: 31, flip: false, delay: 0, seed: 1 },
  { at: new THREE.Vector3(70, 0, -150), h: 24, flip: false, delay: 0.16, seed: 2 },
  { at: new THREE.Vector3(26, 0, -86), h: 14, flip: true, delay: 0.3, seed: 3 },
];

/** the body's shade at the sea (wiped up to white at the crest, so the wave reads against a pale sky) and its flow lines' ink */
const STEAM_SHADE = '#5E7898';
const FLOW_INK = '#2E3F57';

/** the wave's outline in unit height (x right, y up), overhanging to the left (toward the land) */
function outline(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const bez = (a: number[], b: number[], c: number[], d: number[], n: number) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const m = 1 - u;
      pts.push(new THREE.Vector2(m * m * m * a[0] + 3 * m * m * u * b[0] + 3 * m * u * u * c[0] + u * u * u * d[0], m * m * m * a[1] + 3 * m * m * u * b[1] + 3 * m * u * u * c[1] + u * u * u * d[1]));
    }
  };
  // base right → up the back (convex) → over the crest → the overhanging lip → the claw tip → under the lip → down the face (concave) → base left
  bez([0.62, 0], [0.5, 0.5], [0.3, 0.95], [0.0, 1.0], 18);
  bez([0.0, 1.0], [-0.35, 1.05], [-0.7, 0.95], [-0.82, 0.72], 16);
  bez([-0.82, 0.72], [-0.88, 0.6], [-0.8, 0.52], [-0.7, 0.56], 8);
  // the lip curls back under itself, then the hollow face drops to the sea
  bez([-0.7, 0.56], [-0.6, 0.62], [-0.5, 0.6], [-0.42, 0.5], 8);
  bez([-0.42, 0.5], [-0.36, 0.34], [-0.46, 0.14], [-0.6, 0], 14);
  return pts;
}

interface Wave {
  g: THREE.Group;
  mats: PrintMaterial[];
  keys: PrintMaterial[];
  curls: PrintMaterial[];
  delay: number;
}

export class SteamWave {
  readonly group = new THREE.Group();
  private waves: Wave[] = [];

  constructor() {
    const body = outline();
    WAVES.forEach((w, wi) => {
      const g = new THREE.Group();
      const mats: PrintMaterial[] = [];
      const keys: PrintMaterial[] = [];
      const curls: PrintMaterial[] = [];
      // the body: steam white, wiped grey toward the sea
      const fill = fillMaterial({ ink: '#F8F3E7', ink2: STEAM_SHADE, bokashi: { axis: 'y', from: 0.05, to: 1.0, wobble: 0.08, pow: 1.6 }, grain: 0.25, grainScale: 6, emboss: 0.6, embossScale: 9, seed: 300 + wi });
      const fm = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(body), 24), fill);
      g.add(fm);
      mats.push(fill);
      const key = keyMaterial({ seed: 310 + wi, rough: 0.3 });
      g.add(keyLine(body.map((p) => new THREE.Vector3(p.x, p.y, 0.002)), { width: 0.016, closed: false, taper: [0.02, 0.02], pressure: 0.4, material: key }));
      keys.push(key);
      // the face's flow lines: the body's front and back, offset inward (the wave's lines in the print)
      const flow = keyMaterial({ seed: 320 + wi, rough: 0.35, voids: 0.4, ink: FLOW_INK });
      for (let k = 1; k <= 4; k++) {
        const s = 1 - k * 0.16;
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 30; i++) {
          const u = i / 30;
          // a line sweeping up the back and over toward the curl
          const x = 0.5 * s - u * (0.55 + 0.1 * k) * s;
          const y = Math.sin(u * Math.PI * 0.62) * (0.9 - k * 0.12);
          pts.push(new THREE.Vector3(x, y, 0.003));
        }
        g.add(keyLine(pts, { width: 0.008, taper: [0.3, 0.2], pressure: 0.5, material: flow }));
      }
      // the crest's spiral (it curls on as the wave rises)
      const cm = keyMaterial({ seed: 330 + wi, rough: 0.3 });
      g.add(keyLine(curl({ x: -0.55, y: 0.76, r: 0.13, turns: 1.4, dir: 1, start: 0.6, tight: 0.8 }).map((p) => new THREE.Vector3(p.x, p.y, 0.004)), { width: 0.014, taper: [0.04, 0.6], pressure: 0.4, material: cm }));
      curls.push(cm);
      // the claws at the lip: small curls hooking down toward the land
      const claws = [
        { x: -0.84, y: 0.66, r: 0.05 },
        { x: -0.76, y: 0.83, r: 0.045 },
        { x: -0.62, y: 0.94, r: 0.04 },
        { x: -0.46, y: 1.0, r: 0.035 },
        { x: -0.3, y: 1.03, r: 0.03 },
      ];
      claws.forEach((c, ci) => {
        const m = keyMaterial({ seed: 340 + wi * 10 + ci, rough: 0.3 });
        const disc = fillMaterial({ ink: '#FAF6EC', grain: 0.1, seed: 360 + wi * 10 + ci });
        const dm = new THREE.Mesh(new THREE.CircleGeometry(c.r * 1.1, 24), disc);
        dm.position.set(c.x, c.y, 0.0035);
        g.add(dm);
        mats.push(disc);
        g.add(keyLine(curl({ x: c.x, y: c.y, r: c.r, turns: 1.1, dir: 1, start: 0.2, tight: 0.7 }).map((p) => new THREE.Vector3(p.x, p.y, 0.005)), { width: 0.009, taper: [0.05, 0.5], pressure: 0.3, material: m }));
        curls.push(m);
      });
      // puffs where the wave leaves the sea
      for (let k = 0; k < 6; k++) {
        const x = -0.55 + k * 0.23;
        const r = 0.07 + ((k * 37) % 5) * 0.012;
        const disc = fillMaterial({ ink: '#F4EFE4', ink2: '#C9C2B4', bokashi: { axis: 'y', from: -r, to: r * 0.6 }, grain: 0.1, seed: 380 + wi * 10 + k });
        const dm = new THREE.Mesh(new THREE.CircleGeometry(r, 28), disc);
        dm.position.set(x, r * 0.55, 0.006);
        g.add(dm);
        mats.push(disc);
        const m = keyMaterial({ seed: 390 + wi * 10 + k, rough: 0.3 });
        g.add(keyLine(curl({ x, y: r * 0.55, r: r * 0.7, turns: 1.0, dir: k % 2 ? 1 : -1, start: 0, tight: 0.6 }).map((p) => new THREE.Vector3(p.x, p.y, 0.007)), { width: 0.007, taper: [0.05, 0.5], pressure: 0.3, material: m }));
        curls.push(m);
      }
      g.position.copy(w.at);
      g.userData = { h: w.h, flip: w.flip, seed: w.seed };
      this.group.add(g);
      this.waves.push({ g, mats, keys, curls, delay: w.delay });
    });
  }

  /** rise 0..1: each wave stands up off the sea (a little after the one before), its curls drawing on */
  update(t: number, rise: number, heat = 0, ink = 0) {
    this.group.visible = rise > 0.002 && ink < 0.998;
    if (!this.group.visible) return;
    this.waves.forEach((w) => {
      const r = Math.min(1, Math.max(0, (rise - w.delay) / (1 - w.delay)));
      const e = r * r * (3 - 2 * r);
      const { h, flip, seed } = w.g.userData as { h: number; flip: boolean; seed: number };
      w.g.visible = e > 0.01;
      // it rises, leans toward the land as it grows, and breathes
      const breathe = 1 + Math.sin(t * 0.9 + seed * 2) * 0.015;
      w.g.scale.set(h * (flip ? -1 : 1) * (0.7 + 0.3 * e) * breathe, h * e * breathe, 1);
      w.g.rotation.z = (flip ? -1 : 1) * Math.sin(t * 0.5 + seed) * 0.012;
      for (const m of w.mats) setHeat(m, heat * 0.1);
      for (const m of [...w.mats, ...w.keys, ...w.curls]) setAlpha(m, Math.min(1, e * 3) * (1 - ink));
      for (const m of w.curls) m.uniforms.uPass.value = Math.min(1, Math.max(0, (e - 0.35) / 0.55));
    });
  }
}

