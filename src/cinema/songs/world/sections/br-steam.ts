import * as THREE from 'three';
import { fillMaterial, keyMaterial, keyLine, curl, cloudBand, steamPuff, setAlpha, setHeat, setOver, type PrintMaterial } from '../../../heroes/wd-print.ts';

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

/**
 * THE WAVE AS A PRINT (sweep 10, round 6). The first wave was a pale arch, four thin lines and one spiral disc copied a
 * dozen times: the film's one quote of the best-known woodblock print read as clip art beside the print around it. Now
 * each wave is cut the way that print is: a deep blue block wiped pale toward the sea (`deep`, `base`), paler bands that
 * follow the curve up the back and over the crest (`bands`, each with a white reserve line beside it), a white foam
 * cap along the crest and the lip whose lower edge breaks into hooked fingers over the blue (`claws` of them,
 * `clawLen` long: the print's claws),
 * spray dots off the tip (`spray`), a scalloped skirt of foam where it leaves the sea, and, because this wave is
 * boiling, steam that leaves the crest as scalloped puffs of different sizes (`PLUMES`, the key line broken:
 * `puffVoids`). Same place, size and timing as before; the three waves differ by seed. Nothing here is a
 * function of time except the old breathing. `?wdwave=0` shows the first wave.
 */
export const WAVE_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdwave') === '0'),
  deep: '#3A5887',
  base: '#C4CFDA',
  band: '#93A9C6',
  reserve: '#F3EEE2',
  foam: '#F8F3E7',
  foamShade: '#CBD3DA',
  /** where the pale bands run between the hollow face (0) and the back (1) */
  bands: [0.3, 0.5, 0.68, 0.84],
  bandWidth: 0.046,
  /** the foam cap: where it starts along the back (0 = the sea, 1 = the lip's tip) and how thick it is, crest to tip (unit height) */
  capFrom: 0.43,
  capThick: [0.05, 0.1] as [number, number],
  claws: 10,
  clawLen: [0.07, 0.17] as [number, number],
  clawWidth: 0.066,
  /** how far a finger turns from straight across the lip toward the tip (0..1), and how far its tip hooks back under (radians) */
  clawLean: 0.45,
  clawHook: 1.2,
  spray: 6,
  puffVoids: 0.5,
  /** how long the wisp under each puff is (unit height; 0 = none: with a wisp the puffs read as balloons on strings) */
  wisp: 0,
  /** the steam comes in over this part of the rise (0..1) */
  steamIn: [0.5, 0.9] as [number, number],
  /** the black the ink flood lays over the wave while it fades (the triptych's "the sky goes dark") */
  inkOver: '#0E0C0A',
};

/** the steam off the big wave: where each puff sits (unit height: x right, y up), its half-size, its lobes, which way its curl turns */
const PLUMES = [
  { x: -0.36, y: 1.27, rx: 0.16, ry: 0.1, lobes: 7, dir: 1 },
  { x: 0.02, y: 1.36, rx: 0.115, ry: 0.078, lobes: 6, dir: -1 },
  { x: 0.32, y: 1.12, rx: 0.095, ry: 0.066, lobes: 5, dir: 1 },
  { x: -0.74, y: 1.14, rx: 0.08, ry: 0.058, lobes: 5, dir: -1 },
  { x: 0.55, y: 0.86, rx: 0.07, ry: 0.05, lobes: 4, dir: 1 },
];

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


type P2 = [number, number];
const bezier = (a: P2, b: P2, c: P2, d: P2, n: number) => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const m = 1 - u;
    pts.push(new THREE.Vector2(m * m * m * a[0] + 3 * m * m * u * b[0] + 3 * m * u * u * c[0] + u * u * u * d[0], m * m * m * a[1] + 3 * m * m * u * b[1] + 3 * m * u * u * c[1] + u * u * u * d[1]));
  }
  return pts;
};
/** n + 1 points evenly spaced along a polyline */
function even(pts: THREE.Vector2[], n: number) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[cum.length - 1];
  const out: THREE.Vector2[] = [];
  let j = 1;
  for (let i = 0; i <= n; i++) {
    const d = (i / n) * L;
    while (j < pts.length - 1 && cum[j] < d) j++;
    const k = (d - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]);
    out.push(pts[j - 1].clone().lerp(pts[j], Math.min(1, Math.max(0, k))));
  }
  return out;
}
/** a hash in 0..1 that never changes (the cut of each finger, puff and dot) */
const hash = (i: number, seed: number) => {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const v3 = (pts: THREE.Vector2[], z: number) => pts.map((p) => new THREE.Vector3(p.x, p.y, z));

/** the wave's edges in unit height, overhanging to the left: the back (base right, over the crest, to the lip's tip), the lip's underside (from the hollow out to the tip) and the hollow face (foot to the lip) */
const BACK = () => [...bezier([0.66, 0], [0.57, 0.42], [0.36, 0.9], [0.04, 1.0], 22), ...bezier([0.04, 1.0], [-0.34, 1.13], [-0.86, 1.04], [-0.94, 0.6], 26).slice(1)];
const UNDER = () => bezier([-0.3, 0.56], [-0.3, 0.82], [-0.68, 0.94], [-0.94, 0.6], 26);
const HOLLOW = () => bezier([-0.52, 0], [-0.3, 0.12], [-0.2, 0.38], [-0.3, 0.56], 18);

/** a foam finger: a tongue from its base that narrows and hooks back under, with a round tip. Returns the outline from one side of the base round the tip to the other */
function finger(bx: number, by: number, ang: number, len: number, w: number, hook: number) {
  const L: THREE.Vector2[] = [];
  const R: THREE.Vector2[] = [];
  const n = 9;
  let x = bx;
  let y = by;
  let a = ang;
  let hw = w / 2;
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    a = ang + hook * s * s;
    hw = (w / 2) * (1 - 0.45 * s);
    L.push(new THREE.Vector2(x - Math.sin(a) * hw, y + Math.cos(a) * hw));
    R.push(new THREE.Vector2(x + Math.sin(a) * hw, y - Math.cos(a) * hw));
    if (i < n) {
      x += (Math.cos(a) * len) / n;
      y += (Math.sin(a) * len) / n;
    }
  }
  const tip: THREE.Vector2[] = [];
  for (let i = 1; i < 6; i++) {
    const b = a + Math.PI / 2 - (i / 6) * Math.PI;
    tip.push(new THREE.Vector2(x + Math.cos(b) * hw, y + Math.sin(b) * hw));
  }
  return [...L, ...tip, ...R.reverse()];
}

/** one wave, cut as the print cuts it (WAVE_PRINT). `rich` 0..1: how much steam and spray it carries (the far and near waves carry less) */
function printWave(wi: number, rich: number) {
  const P = WAVE_PRINT;
  const g = new THREE.Group();
  const mats: PrintMaterial[] = [];
  const keys: PrintMaterial[] = [];
  const curls: PrintMaterial[] = [];
  const steamFills: PrintMaterial[] = [];
  const steamKeys: PrintMaterial[] = [];
  const seed = 400 + wi * 40;
  const N = 60;
  const back = even(BACK(), N);
  const under = even(UNDER(), N);
  const face = even([...HOLLOW(), ...UNDER().slice(1)], N);
  let z = 0;
  const up = () => (z += 0.012);

  // the body: the deep block, wiped pale where it leaves the sea
  const bodyPts = [...back, ...under.slice(0, -1).reverse(), ...HOLLOW().slice(0, -1).reverse()];
  const body = fillMaterial({ ink: P.deep, ink2: P.base, bokashi: { axis: 'y', from: 0.0, to: 0.46, wobble: 0.1, pow: 0.8 }, grain: 0.3, grainScale: 7, emboss: 0.35, embossScale: 9, seed });
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(bodyPts), 24), body));
  mats.push(body);

  // the paler bands that follow the curve, each with a white reserve line on its seaward side
  const bandM = keyMaterial({ seed: seed + 1, rough: 0.25, voids: 0.18, ink: P.band });
  const resM = keyMaterial({ seed: seed + 2, rough: 0.3, voids: 0.3, ink: P.reserve });
  const between = (k: number, u0: number, u1: number) => {
    const pts: THREE.Vector2[] = [];
    for (let i = Math.round(u0 * N); i <= Math.round(u1 * N); i++) pts.push(face[i].clone().lerp(back[i], k));
    return pts;
  };
  up();
  P.bands.forEach((k, bi) => {
    const top = 0.78 - 0.05 * hash(bi, seed);
    g.add(keyLine(v3(between(k, 0.07 + 0.03 * hash(bi + 9, seed), top), z), { width: P.bandWidth * (0.8 + 0.4 * hash(bi + 3, seed)), taper: [0.25, 0.45], tip: 0.1, pressure: 0.25, material: bandM }));
    g.add(keyLine(v3(between(k + 0.055, 0.12, top - 0.06), z + 0.004), { width: 0.0075, taper: [0.2, 0.3], pressure: 0.4, material: resM }));
  });
  keys.push(bandM, resM);

  // the block's own key line
  up();
  const key = keyMaterial({ seed: seed + 3, rough: 0.3 });
  g.add(keyLine(v3(bodyPts, z), { width: 0.016, closed: false, taper: [0.02, 0.02], pressure: 0.4, material: key }));
  keys.push(key);

  // the foam: a white cap along the crest and the lip's top (thicker toward the tip); its lower edge breaks into
  // hooked fingers that reach down over the blue and, at the tip, out into the air
  up();
  const foamM = fillMaterial({ ink: P.foam, ink2: P.foamShade, bokashi: { axis: 'y', from: 0.5, to: 0.95, wobble: 0.1 }, grain: 0.12, seed: seed + 4 });
  mats.push(foamM);
  const cap = back.slice(Math.round(N * P.capFrom));
  const M = cap.length - 1;
  const inner: THREE.Vector2[] = [];
  const lean: number[] = [];
  for (let j = 0; j <= M; j++) {
    const u = j / M;
    const across = under[Math.round(u * N)].clone().sub(cap[j]);
    const d = across.length();
    const th = Math.min(d * 0.6, (P.capThick[0] + (P.capThick[1] - P.capThick[0]) * u) * Math.min(1, u * 7) * (0.86 + 0.14 * Math.abs(Math.sin(u * Math.PI * 7.5 + wi))));
    inner.push(cap[j].clone().addScaledVector(across, d > 1e-4 ? th / d : 0));
    // a finger leaves the cap across the lip, turned part of the way toward the tip
    const a0 = Math.atan2(across.y, across.x);
    const tg = cap[Math.min(M, j + 1)].clone().sub(cap[Math.max(0, j - 1)]);
    let da = Math.atan2(tg.y, tg.x) - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    lean.push(d > 1e-4 ? a0 + da * P.clawLean : Math.atan2(tg.y, tg.x));
  }
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([...cap, ...inner.slice(0, M).reverse()]), 12).translate(0, 0, z), foamM));
  const clawPts: THREE.Vector2[][] = [];
  for (let c = 0; c < P.claws; c++) {
    const u = 0.1 + (0.9 * (c + 0.5 + 0.3 * (hash(c, seed) - 0.5))) / P.claws;
    const j = Math.min(M, Math.max(1, Math.round(u * M)));
    const ang = lean[j];
    const len = P.clawLen[0] + (P.clawLen[1] - P.clawLen[0]) * (0.2 + 0.8 * u) * (0.6 + 0.4 * hash(c + 20, seed));
    // rooted a little inside the cap, so the finger and the cap are one white
    const f = finger(inner[j].x - Math.cos(ang) * 0.025, inner[j].y - Math.sin(ang) * 0.025, ang, len + 0.025, P.clawWidth * (0.8 + 0.4 * hash(c + 40, seed)), P.clawHook * (0.7 + 0.5 * hash(c + 60, seed)));
    clawPts.push(f);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(f), 8).translate(0, 0, z + 0.003), foamM));
  }
  up();
  const foamKey = keyMaterial({ seed: seed + 5, rough: 0.3, voids: 0.15 });
  // the cap's lower edge is cut only between the fingers: each finger's own outline carries it past
  for (const f of clawPts) g.add(keyLine(v3(f.slice(3, f.length - 3), z), { width: 0.0085, taper: [0.08, 0.08], pressure: 0.35, material: foamKey }));
  g.add(keyLine(v3(inner.slice(0, Math.round(M * 0.14)), z), { width: 0.007, taper: [0.3, 0.1], pressure: 0.45, material: foamKey }));
  curls.push(foamKey);
  // spray off the tip: a few dots of foam, each with its ring
  const sprayN = Math.round(P.spray * rich);
  const sprayKey = keyMaterial({ seed: seed + 6, rough: 0.3, voids: 0.25 });
  for (let d = 0; d < sprayN; d++) {
    const r = 0.009 + 0.011 * hash(d + 80, seed);
    const x = -0.99 + 0.34 * hash(d + 90, seed);
    const y = 0.4 + 0.2 * hash(d + 100, seed) + 0.3 * (x + 0.99);
    const dm = new THREE.Mesh(new THREE.CircleGeometry(r, 14), foamM);
    dm.position.set(x, y, z);
    g.add(dm);
    g.add(keyLine(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(x + Math.cos((i / 14) * Math.PI * 2) * r, y + Math.sin((i / 14) * Math.PI * 2) * r, z + 0.004)), { width: 0.005, taper: [0.2, 0.2], pressure: 0.3, material: sprayKey }));
  }
  curls.push(sprayKey);

  // where it leaves the sea: a low scalloped skirt of foam, wiped grey underneath
  up();
  const skirtM = fillMaterial({ ink: P.foam, ink2: '#B9C0C4', bokashi: { axis: 'y', from: -0.03, to: 0.07, wobble: 0.03 }, grain: 0.1, seed: seed + 7 });
  mats.push(skirtM);
  const skirt = cloudBand(1.34, 0.11, { scallops: 7, seed: wi * 1.7 + 0.4 }).map((p) => new THREE.Vector2(p.x + 0.07, p.y + 0.035));
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(skirt), 12).translate(0, 0, z), skirtM));
  const skirtKey = keyMaterial({ seed: seed + 8, rough: 0.35, voids: 0.45 });
  g.add(keyLine(v3(skirt.slice(Math.round(skirt.length * 0.34), Math.round(skirt.length * 0.92)), z + 0.004), { width: 0.0075, taper: [0.15, 0.15], pressure: 0.4, material: skirtKey }));
  curls.push(skirtKey);

  // the steam: scalloped puffs over the crest, each with its own curl (and a wisp under it if WAVE_PRINT.wisp > 0)
  up();
  const wispM = keyMaterial({ seed: seed + 9, rough: 0.35, voids: 0.5, ink: FLOW_INK });
  const puffM = fillMaterial({ ink: P.foam, ink2: '#D9D6CC', bokashi: { axis: 'y', from: 0.6, to: 1.25, wobble: 0.12 }, grain: 0.1, seed: seed + 10 });
  const puffKey = keyMaterial({ seed: seed + 11, rough: 0.35, voids: P.puffVoids });
  const curlKey = keyMaterial({ seed: seed + 12, rough: 0.3, voids: 0.2 });
  const plumeN = Math.max(2, Math.round(PLUMES.length * rich));
  PLUMES.slice(0, plumeN).forEach((pl, pi) => {
    // the far and near waves shuffle the big wave's layout a little, so no two are copies
    const jx = wi ? (hash(pi + 120, seed) - 0.5) * 0.16 : 0;
    const jy = wi ? (hash(pi + 130, seed) - 0.5) * 0.1 : 0;
    const cx = pl.x + jx;
    const cy = pl.y + jy;
    if (P.wisp > 0) {
      // two short wisps under the puff: the steam's trail, thinning downward
      const foot: P2 = [cx - pl.dir * 0.03, cy - pl.ry * 0.9 - P.wisp];
      const stem = bezier(foot, [foot[0] + pl.dir * 0.05, foot[1] + P.wisp * 0.35], [cx - pl.dir * 0.05, cy - pl.ry * 1.6], [cx - pl.dir * pl.rx * 0.15, cy - pl.ry * 0.7], 12);
      g.add(keyLine(v3(stem, z), { width: 0.0065, taper: [0.6, 0.15], pressure: 0.5, material: wispM }));
      g.add(keyLine(v3(stem.slice(4).map((p) => new THREE.Vector2(p.x + pl.dir * pl.rx * 0.45, p.y + 0.012)), z), { width: 0.005, taper: [0.5, 0.2], pressure: 0.5, material: wispM }));
    }
    const out = steamPuff(pl.rx, pl.ry, pl.lobes, seed + pi).map((q) => new THREE.Vector2(q.x + cx, q.y + cy));
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(out), 8).translate(0, 0, z + 0.004), puffM));
    g.add(keyLine(v3(out, z + 0.008), { width: 0.006, closed: true, pressure: 0.45, material: puffKey }));
    g.add(keyLine(v3(curl({ x: cx + pl.dir * pl.rx * 0.18, y: cy - pl.ry * 0.05, r: pl.ry * (0.5 + 0.12 * hash(pi + 140, seed)), turns: 1.0 + 0.4 * hash(pi + 150, seed), dir: pl.dir, start: -Math.PI / 2 - pl.dir * 0.6, tight: 0.72 }), z + 0.012), { width: 0.007, taper: [0.05, 0.5], pressure: 0.3, material: curlKey }));
  });
  steamFills.push(puffM);
  steamKeys.push(wispM, puffKey, curlKey);
  return { g, mats, keys, curls, steamFills, steamKeys };
}

interface Wave {
  g: THREE.Group;
  mats: PrintMaterial[];
  keys: PrintMaterial[];
  curls: PrintMaterial[];
  /** the steam's fills and lines (WAVE_PRINT): they come in late in the rise */
  steamFills: PrintMaterial[];
  steamKeys: PrintMaterial[];
  delay: number;
}

export class SteamWave {
  readonly group = new THREE.Group();
  private waves: Wave[] = [];

  constructor() {
    const body = outline();
    WAVES.forEach((w, wi) => {
      if (WAVE_PRINT.on) {
        const p = printWave(wi, [1, 0.6, 0.4][wi] ?? 0.5);
        p.g.position.copy(w.at);
        p.g.userData = { h: w.h, flip: w.flip, seed: w.seed };
        this.group.add(p.g);
        this.waves.push({ ...p, delay: w.delay });
        return;
      }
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
      this.waves.push({ g, mats, keys, curls, steamFills: [], steamKeys: [], delay: w.delay });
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
      // the black flood darkens the printed wave as it takes it (WAVE_PRINT.inkOver): a deep blue wave only faded stayed bright on a sheet already dark
      if (WAVE_PRINT.on) for (const m of [...w.mats, ...w.keys, ...w.curls, ...w.steamFills, ...w.steamKeys]) setOver(m, WAVE_PRINT.inkOver, ink);
      // the steam leaves the crest once the wave is most of the way up
      const st = Math.min(1, Math.max(0, (e - WAVE_PRINT.steamIn[0]) / (WAVE_PRINT.steamIn[1] - WAVE_PRINT.steamIn[0])));
      for (const m of w.steamFills) {
        setHeat(m, heat * 0.1);
        setAlpha(m, st * (1 - ink));
      }
      for (const m of w.steamKeys) {
        setAlpha(m, Math.min(1, st * 2) * (1 - ink));
        m.uniforms.uPass.value = st;
      }
    });
  }
}

