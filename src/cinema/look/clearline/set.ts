import * as THREE from 'three';
import type { ClearLine } from './renderer.ts';
import { toon, type ToonMaterial } from './toon.ts';
import { srgb } from './color.ts';
import { segGeo } from './hand.ts';

/**
 * CLEAR LINE set: a small kitchen in a city apartment at 1 a.m.
 *
 * World: metres, floor y = 0, the back wall (with the big steel window) at
 * z = WALL_Z facing +z, the round table centred on the origin, its top at
 * TABLE_Y. The pendant hangs over the table; the night city and moon sit far
 * outside the window (a sky shader and instanced towers with lit windows).
 *
 * Everything is a toon material with its own ink weight: the set's lines are
 * thinner and bluer than the cast's, so the characters always read first.
 */

export const WALL_Z = -1.95;
export const TABLE_Y = 0.74;
export const TABLE_R = 0.56;
export const LAMP = new THREE.Vector3(0, 1.83, 0.02);
export const WINDOW = { x0: -1.15, x1: 1.15, y0: 1.02, y1: 2.42 };

export interface KitchenSet {
  root: THREE.Group;
  bulbMat: ToonMaterial;
  skyMat: ToonMaterial;
  clock: { hour: THREE.Object3D; minute: THREE.Object3D };
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

export const SKY_FRAG = /* glsl */ `
  {
    vec3 dir = normalize(vW - cameraPosition);
    float h = dir.y;
    // a painterly night gradient: deep indigo overhead, violet, then the city's warm haze low
    vec3 top = vec3(0.075, 0.09, 0.22);
    vec3 mid = vec3(0.2, 0.2, 0.42);
    vec3 low = vec3(0.47, 0.31, 0.5);
    vec3 glowC = vec3(0.86, 0.52, 0.47);
    vec3 c = mix(low, mid, smoothstep(0.0, 0.16, h));
    c = mix(c, top, smoothstep(0.14, 0.42, h));
    c = mix(glowC, c, smoothstep(-0.03, 0.07, h));
    // soft banded clouds, lit on the moon's side
    vec2 q = vec2(atan(dir.x, -dir.z) * 2.2, h * 7.0);
    float n = 0.0, a = 0.5;
    vec2 pp = q * vec2(1.0, 2.6) + vec2(0.0, 0.0);
    for (int i = 0; i < 4; i++) { n += a * (0.5 + 0.5 * sin(pp.x * 1.7 + sin(pp.y * 1.3 + float(i)) * 1.6) * sin(pp.y * 2.1 + float(i) * 1.7)); pp *= 2.03; a *= 0.5; }
    float band = smoothstep(0.62, 0.66, n) * smoothstep(0.05, 0.12, h) * (1.0 - smoothstep(0.32, 0.45, h));
    float band2 = smoothstep(0.7, 0.735, n) * smoothstep(0.05, 0.12, h) * (1.0 - smoothstep(0.32, 0.45, h));
    c = mix(c, c * 1.18 + vec3(0.03, 0.03, 0.06), band);
    c = mix(c, c * 1.12 + vec3(0.07, 0.06, 0.08), band2);
    // stars: sparse, tiny
    vec2 sc = vec2(atan(dir.x, -dir.z), h) * 260.0;
    vec2 cell = floor(sc);
    float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    vec2 sp = fract(sc) - 0.5 - (vec2(fract(r * 7.1), fract(r * 3.3)) - 0.5) * 0.6;
    float star = step(0.985, r) * (1.0 - smoothstep(0.03, 0.09, length(sp))) * smoothstep(0.12, 0.3, h);
    c = mix(c, vec3(0.95, 0.93, 1.0), star * 0.8);
    // the moon: a crisp disc with soft maria and a halo
    vec3 md = normalize(uMoonDir);
    float ang = acos(clamp(dot(dir, md), -1.0, 1.0));
    float mr = 0.016;
    float aaw = fwidth(ang) * 0.8;
    float disc = 1.0 - smoothstep(mr - aaw, mr + aaw, ang);
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 mx = normalize(cross(up, md));
    vec3 my = cross(md, mx);
    vec2 mp = vec2(dot(dir - md, mx), dot(dir - md, my)) / mr;
    float maria = smoothstep(0.32, 0.28, length(mp - vec2(-0.25, 0.2))) * 0.5 + smoothstep(0.24, 0.2, length(mp - vec2(0.28, -0.1))) * 0.4 + smoothstep(0.18, 0.14, length(mp - vec2(0.05, -0.45))) * 0.35;
    vec3 moonC = mix(vec3(1.0, 0.97, 0.88), vec3(0.86, 0.84, 0.86), maria);
    float halo = exp(-max(ang - mr, 0.0) / 0.045) * 0.16 + exp(-max(ang - mr, 0.0) / 0.01) * 0.2;
    c += vec3(0.55, 0.6, 0.85) * halo * (1.0 - disc);
    c = mix(c, moonC, disc);
    glow = disc * 0.3 + halo * 0.25;
    base = c;
  }
`;

const CITY_FRAG = /* glsl */ `
  {
    // facade colour by depth (haze), lit windows on a grid
    float dist = length(vW.xz - cameraPosition.xz);
    float haze = smoothstep(110.0, 360.0, dist);
    vec3 nearC = uNearC, farC = uFarC;
    vec3 fac = mix(nearC, farC, haze);
    // roof edges catch a little moonlight
    vec3 n = normalize(vNW);
    fac = mix(fac, fac * 1.25 + vec3(0.02, 0.02, 0.05), step(0.6, n.y));
    // windows: on faces turned toward us
    vec2 g = abs(n.z) > 0.5 ? vec2(vW.x, vW.y) : vec2(vW.z, vW.y);
    vec2 cs = vec2(2.6, 3.0);
    vec2 cell = floor(g / cs);
    vec2 f = fract(g / cs);
    float r = fract(sin(dot(cell + floor(vW.xz * 0.05) * 13.0, vec2(127.1, 311.7))) * 43758.5453);
    float win = step(0.18, f.x) * step(f.x, 0.82) * step(0.2, f.y) * step(f.y, 0.78);
    float lit = step(0.7, r) * win * step(0.3, abs(n.z) + abs(n.x)) * step(n.y, 0.5);
    vec3 wc = mix(vec3(1.0, 0.82, 0.52), vec3(1.0, 0.92, 0.72), fract(r * 9.7));
    wc = mix(wc, vec3(0.62, 0.8, 1.0), step(0.9, fract(r * 3.1)));
    wc = mix(wc, fac, haze * 0.55);
    float dark = win * (1.0 - lit) * 0.12;
    base = mix(fac * (1.0 - dark), wc, lit);
    glow = lit * (1.0 - haze) * 0.12;
  }
`;

const FLOOR_FRAG = /* glsl */ `
  {
    // planks: long boards with offset joints, faint tone variation
    float pw = 0.16;
    float row = floor(vW.x / pw);
    float off = fract(sin(row * 91.7) * 437.5) * 1.7;
    float along = vW.z + off;
    float joint = abs(fract(vW.x / pw) - 0.5);
    float seam = smoothstep(0.485, 0.497, joint);
    float endj = smoothstep(0.494, 0.499, abs(fract(along / 1.4) - 0.5));
    float tone = fract(sin(row * 13.1 + floor(along / 1.4) * 7.7) * 91.3) * 0.06;
    base *= 1.0 - tone; shade *= 1.0 - tone * 0.7;
    inkC = vec3(0.16, 0.12, 0.16);
    inkA = max(seam, endj) * 0.45;
  }
`;

const TILE_FRAG = /* glsl */ `
  {
    // white subway tiles with crisp grout
    vec2 t = vec2(vW.x / 0.15, vW.y / 0.075);
    t.x += step(1.0, mod(floor(t.y), 2.0)) * 0.5;
    vec2 f = abs(fract(t) - 0.5);
    float g = max(smoothstep(0.46, 0.49, f.x * 1.0), smoothstep(0.43, 0.48, f.y));
    inkC = shade * 0.75;
    inkA = g * 0.55;
  }
`;

const WOOD_FRAG = /* glsl */ `
  {
    // oak: soft long grain bands
    float gr = sin(vW.x * 95.0 + sin(vW.z * 3.1) * 0.9 + sin(vW.x * 6.0) * 1.4);
    float k = smoothstep(0.7, 0.95, gr) * 0.045;
    base *= 1.0 - k; shade *= 1.0 - k;
  }
`;

export function buildSet(cl: ClearLine): KitchenSet {
  const L = cl.lights;
  const root = new THREE.Group();
  root.name = 'set';
  cl.world.add(root);
  const ink = {
    wall: cl.ink('wall', { color: '#252944', width: 1.5, inner: 0.7, touch: 0.6, crease: 0.55, priority: 0 }),
    cab: cl.ink('cab', { color: '#262A46', width: 1.7, inner: 0.7, touch: 0.6, crease: 0.55, priority: 0 }),
    frame: cl.ink('frame', { color: '#141621', width: 1.6, inner: 0.7, touch: 0.6, crease: 0.5, priority: 0 }),
    table: cl.ink('table', { color: '#2A1E26', width: 2.2, inner: 0.7, touch: 0.6, crease: 0.55, priority: 1 }),
    lamp: cl.ink('lamp', { color: '#161A20', width: 2.0, inner: 0.7, touch: 0.6, crease: 0.55, priority: 1 }),
    cityN: cl.ink('city-near', { color: '#1B1E3C', width: 0.9, inner: 0.7, touch: 0.6, crease: 0.0, priority: 0 }),
    cityF: cl.ink('city-far', { color: '#2A2C52', width: 0.0, inner: 0, touch: 0, crease: 0, priority: 0 }),
    sky: cl.ink('sky', { color: '#000000', width: 0, inner: 0, touch: 0, crease: 0, priority: 0 }),
    deco: cl.ink('deco', { color: '#262A46', width: 1.5, inner: 0.7, touch: 0.6, crease: 0.55, priority: 0 }),
  };

  // ---- room shell
  const wallM = toon(L, { base: '#E4D4BE', shade: '#3A3F62', id: ink.wall, rim: 0 });
  const floorM = toon(L, { base: '#B47C52', shade: '#3A3149', id: ink.wall, rim: 0, frag: FLOOR_FRAG });
  const ceilM = toon(L, { base: '#E9E1D3', shade: '#2C3050', id: ink.wall, rim: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorM);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 1;
  root.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), ceilM);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 2.72, 1);
  root.add(ceil);
  // the back wall, built around the window opening
  const W = WINDOW;
  const wallT = 0.16;
  const wz = WALL_Z - wallT / 2;
  box(8, W.y0, wallT, wallM, 0, W.y0 / 2, wz, root);
  box(4 + W.x0, W.y1 - W.y0, wallT, wallM, (-4 + W.x0) / 2, (W.y0 + W.y1) / 2, wz, root);
  box(4 - W.x1, W.y1 - W.y0, wallT, wallM, (4 + W.x1) / 2, (W.y0 + W.y1) / 2, wz, root);
  box(8, 2.72 - W.y1, wallT, wallM, 0, (W.y1 + 2.72) / 2, wz, root);
  // left wall
  const lw = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.72), wallM);
  lw.rotation.y = Math.PI / 2;
  lw.position.set(-3.1, 1.36, 1);
  root.add(lw);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.72), wallM);
  rw.rotation.y = -Math.PI / 2;
  rw.position.set(3.1, 1.36, 1);
  root.add(rw);

  // ---- the window: black steel, three lights wide, a transom; a deep white sill
  const frameM = toon(L, { base: '#30333F', shade: '#15171F', id: ink.frame, rim: 0.4, spec: 0.4, specSize: 0.01 });
  const fz = WALL_Z - 0.05;
  const ft = 0.045;
  box(W.x1 - W.x0 + ft, ft, 0.06, frameM, 0, W.y1, fz, root);
  box(W.x1 - W.x0 + ft, ft, 0.06, frameM, 0, W.y0 + 0.02, fz, root);
  box(ft, W.y1 - W.y0, 0.06, frameM, W.x0, (W.y0 + W.y1) / 2, fz, root);
  box(ft, W.y1 - W.y0, 0.06, frameM, W.x1, (W.y0 + W.y1) / 2, fz, root);
  const tr = W.y0 + (W.y1 - W.y0) * 0.72;
  box(W.x1 - W.x0, 0.032, 0.05, frameM, 0, tr, fz, root);
  for (const k of [1 / 3, 2 / 3]) box(0.03, W.y1 - W.y0, 0.05, frameM, W.x0 + (W.x1 - W.x0) * k, (W.y0 + W.y1) / 2, fz, root);
  // thin glazing bars in the transom
  for (const k of [1 / 6, 0.5, 5 / 6]) box(0.016, W.y1 - tr, 0.04, frameM, W.x0 + (W.x1 - W.x0) * k, (tr + W.y1) / 2, fz, root);
  // reveal (the wall's thickness round the window)
  const revM = toon(L, { base: '#E7D9C6', shade: '#323756', id: ink.wall, rim: 0 });
  box(0.02, W.y1 - W.y0, wallT, revM, W.x0 - 0.02, (W.y0 + W.y1) / 2, wz, root);
  box(0.02, W.y1 - W.y0, wallT, revM, W.x1 + 0.02, (W.y0 + W.y1) / 2, wz, root);
  const sillM = toon(L, { base: '#F0EBE3', shade: '#4A5074', id: ink.cab, rim: 0.3 });
  box(W.x1 - W.x0 + 0.16, 0.035, 0.2, sillM, 0, W.y0 - 0.0, WALL_Z + 0.04, root);

  // ---- outside: sky, moon, the city
  const skyM = toon(L, { base: '#141A3A', id: ink.sky, flat: true, frag: SKY_FRAG, uniforms: { uMoonDir: { value: V(-0.17, 0.2, -1).normalize() } } });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 520), skyM);
  sky.position.set(0, 60, -385);
  root.add(sky);
  cl.noCast(sky);
  const city = (n: number, zMin: number, zMax: number, id: number, seed: number, nearC: string, farC: string, hMin: number, hMax: number) => {
    const m = toon(L, { base: '#1E2246', id, flat: true, frag: CITY_FRAG, uniforms: { uNearC: { value: srgb(nearC) }, uFarC: { value: srgb(farC) } } });
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, n);
    const mat = new THREE.Matrix4();
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const z = zMin + (zMax - zMin) * rnd();
      const spread = Math.abs(z) * 0.9;
      const x = (rnd() * 2 - 1) * spread;
      const w = 14 + rnd() * 30;
      const d = 14 + rnd() * 26;
      const h = hMin + Math.pow(rnd(), 2.4) * (hMax - hMin);
      mat.compose(V(x, h / 2 - 40, z), new THREE.Quaternion(), V(w, h, d));
      im.setMatrixAt(i, mat);
    }
    im.frustumCulled = false;
    root.add(im);
    cl.noCast(im);
    return im;
  };
  city(60, -110, -190, ink.cityN, 7, '#1A1D40', '#2B2D58', 22, 62);
  city(120, -200, -350, ink.cityF, 13, '#22264E', '#383968', 34, 78);

  // ---- kitchen run along the back wall
  const cabM = toon(L, { base: '#E9E2D6', shade: '#474D72', id: ink.cab, rim: 0.3 });
  const topM = toon(L, { base: '#3B3C4A', shade: '#1D1F30', id: ink.cab, rim: 0.3, spec: 0.5, specSize: 0.01 });
  const brassM = toon(L, { base: '#E5B866', shade: '#7A5E4E', id: ink.deco, spec: 1, specSize: 0.05 });
  const tileM = toon(L, { base: '#EEEBE5', shade: '#4C5278', id: ink.wall, rim: 0, frag: TILE_FRAG });
  const cz = WALL_Z + 0.3;
  // lower cabinets left and right of a sink run under the window
  const runs: [number, number][] = [[-2.9, -1.05], [-1.05, 1.05], [1.05, 2.9]];
  for (const [a, b] of runs) {
    const doors = Math.max(1, Math.round((b - a) / 0.55));
    const dw = (b - a) / doors;
    for (let i = 0; i < doors; i++) {
      const x = a + dw * (i + 0.5);
      box(dw - 0.008, 0.78, 0.58, cabM, x, 0.1 + 0.39, cz, root);
      box(0.012, 0.13, 0.02, brassM, x + dw * 0.35 * (i % 2 ? -1 : 1), 0.74, cz + 0.3, root);
    }
  }
  box(5.8, 0.1, 0.58, toon(L, { base: '#2C2D3A', shade: '#15161F', id: ink.cab }), 0, 0.05, cz - 0.02, root);
  box(5.8, 0.04, 0.63, topM, 0, 0.9, cz + 0.02, root);
  // backsplash tiles between the counter and the sill
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(5.8, W.y0 - 0.92), tileM);
  bs.position.set(0, (W.y0 + 0.92) / 2, WALL_Z + 0.002);
  root.add(bs);
  // upper cabinets on the left, an open shelf on the right
  box(1.5, 0.7, 0.34, cabM, -2.1, 1.95, WALL_Z + 0.17, root);
  for (let i = 0; i < 3; i++) box(0.012, 0.11, 0.02, brassM, -2.82 + i * 0.5 + 0.42, 1.68, WALL_Z + 0.35, root);
  for (let i = 0; i < 2; i++) box(0.006, 0.7, 0.01, toon(L, { base: '#D8D0C2', shade: '#3B4064', id: ink.cab }), -2.35 + i * 0.5, 1.95, WALL_Z + 0.345, root);
  // a warm LED strip under the upper cabinets, and the glow it throws on the tiles
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.012, 0.03), toon(L, { base: '#FFE4B0', id: ink.cab, flat: true, glow: 0.6 }));
  strip.position.set(-2.1, 1.594, WALL_Z + 0.31);
  root.add(strip);
  cl.noCast(strip);
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.7), toon(L, { base: '#E9C9A0', id: ink.wall, flat: true, frag: /* glsl */ `
    { float v = clamp((vL.y + 0.35) / 0.7, 0.0, 1.0); float u = abs(vL.x) / 0.75;
      float k = smoothstep(0.0, 1.0, v) * (1.0 - smoothstep(0.82, 1.0, u));
      vec3 wall = vec3(0.23, 0.25, 0.39);
      base = mix(wall, vec3(0.86, 0.72, 0.56), k * k * 0.6);
      // tiles: grout lines
      vec2 t = vec2(vW.x / 0.15, vW.y / 0.075); t.x += step(1.0, mod(floor(t.y), 2.0)) * 0.5;
      vec2 f = abs(fract(t) - 0.5);
      float g = max(smoothstep(0.46, 0.49, f.x), smoothstep(0.43, 0.48, f.y)) * step(vW.y, 1.02);
      inkC = base * 0.7; inkA = g * 0.5; }
  ` }));
  wash.position.set(-2.1, 1.25, WALL_Z + 0.004);
  root.add(wash);
  cl.noCast(wash);
  const shelfM = toon(L, { base: '#D49A62', shade: '#6E4A4C', id: ink.deco, frag: WOOD_FRAG });
  box(1.25, 0.035, 0.24, shelfM, 1.95, 1.62, WALL_Z + 0.12, root);
  box(1.25, 0.035, 0.24, shelfM, 1.95, 2.02, WALL_Z + 0.12, root);
  // jars and bowls on the shelves
  const jarM = toon(L, { base: '#CFE0E6', shade: '#4B5A80', id: ink.deco, spec: 0.8, specSize: 0.02 });
  const potM = toon(L, { base: '#C86E52', shade: '#5E3A4A', id: ink.deco });
  const leafM = toon(L, { base: '#5DA567', shade: '#1F4B45', id: ink.deco, rim: 0.4 });
  const jar = (x: number, y: number, r: number, h: number, m: THREE.Material) => {
    const j = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28), m);
    j.position.set(x, y + h / 2, WALL_Z + 0.12);
    root.add(j);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.018, 28), brassM);
    lid.position.set(x, y + h + 0.009, WALL_Z + 0.12);
    root.add(lid);
  };
  jar(1.5, 1.64, 0.045, 0.16, jarM);
  jar(1.63, 1.64, 0.04, 0.12, jarM);
  jar(1.75, 1.64, 0.05, 0.19, jarM);
  const books = toon(L, { base: '#3D7BFF', shade: '#273868', id: ink.deco });
  const books2 = toon(L, { base: '#E9C46A', shade: '#6E5A55', id: ink.deco });
  const books3 = toon(L, { base: '#D86F55', shade: '#6A3A48', id: ink.deco });
  [books, books2, books3, books2].forEach((m, i) => {
    const b = box(0.035, 0.22 - i * 0.015, 0.17, m, 2.15 + i * 0.04, 2.04 + (0.22 - i * 0.015) / 2, WALL_Z + 0.12, root);
    b.rotation.z = i === 3 ? 0.25 : 0;
    if (i === 3) b.position.x += 0.03;
  });
  // trailing plant on the top shelf
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 24), potM);
  pot.position.set(2.42, 2.04 + 0.06, WALL_Z + 0.12);
  root.add(pot);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), leafM);
    const hang = (i % 3) * 0.08;
    l.position.set(2.42 + Math.cos(a) * 0.08, 2.15 - hang - (i % 2) * 0.03, WALL_Z + 0.12 + Math.sin(a) * 0.06 + 0.02);
    l.scale.set(1, 0.55, 1);
    l.rotation.set(0.3 * Math.sin(a), a, 0.4);
    root.add(l);
  }
  // counter things: a kettle, a fruit bowl, a cutting board, a small herb pot on the sill
  const kettleM = toon(L, { base: '#E8EAEE', shade: '#4F5679', id: ink.deco, spec: 1, specSize: 0.03 });
  // a modern kettle: a tapered body, a lid with a knob, a handle across the top, a short spout
  const kpts = [[0.0, 0.0], [0.082, 0.0], [0.088, 0.008], [0.09, 0.03], [0.083, 0.13], [0.072, 0.17], [0.05, 0.178], [0.05, 0.186], [0.012, 0.19], [0.012, 0.2], [0.0, 0.205]]
    .map(([r, y]) => new THREE.Vector2(r + 1e-4, y));
  const kettle = new THREE.Mesh(new THREE.LatheGeometry(kpts, 40), kettleM);
  kettle.position.set(-1.65, 0.92, WALL_Z + 0.3);
  root.add(kettle);
  const darkM = toon(L, { base: '#2C2D38', shade: '#15161F', id: ink.deco });
  const kh = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 10, 24, Math.PI), darkM);
  kh.position.set(-1.65, 1.1, WALL_Z + 0.3);
  root.add(kh);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.06, 16), kettleM);
  spout.position.set(-1.65 + 0.095, 0.92 + 0.12, WALL_Z + 0.3);
  spout.rotation.z = -0.9;
  root.add(spout);
  const bowlM = toon(L, { base: '#7F95C8', shade: '#2E3866', id: ink.deco });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bowlM);
  bowl.material.side = THREE.DoubleSide;
  bowl.position.set(1.55, 1.04, WALL_Z + 0.3);
  root.add(bowl);
  const fruitM = toon(L, { base: '#F0A23C', shade: '#7A4A44', id: ink.deco, spec: 0.6, specSize: 0.03 });
  const fruit2 = toon(L, { base: '#E8DA5A', shade: '#6E6450', id: ink.deco, spec: 0.6, specSize: 0.03 });
  [[1.5, 0.0], [1.6, 0.03], [1.55, -0.05]].forEach(([x, dz], i) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), i === 1 ? fruit2 : fruitM);
    f.position.set(x, 0.97 + (i === 2 ? 0.03 : 0), WALL_Z + 0.3 + dz);
    root.add(f);
  });
  const board = box(0.3, 0.42, 0.02, shelfM, 1.95, 0.92 + 0.21, WALL_Z + 0.05, root);
  board.rotation.x = -0.08;
  const herb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.09, 20), toon(L, { base: '#F2EEE6', shade: '#4C5278', id: ink.deco }));
  herb.position.set(0.72, W.y0 + 0.06, WALL_Z + 0.06);
  root.add(herb);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), leafM);
    l.position.set(0.72 + Math.cos(a) * 0.035, W.y0 + 0.13 + (i % 3) * 0.025, WALL_Z + 0.06 + Math.sin(a) * 0.03);
    l.scale.set(0.7, 1.3, 0.5);
    l.rotation.z = Math.cos(a) * 0.5;
    root.add(l);
  }

  // ---- the clock (it's 1:04)
  const clockG = new THREE.Group();
  clockG.position.set(1.62, 2.15, WALL_Z + 0.02);
  root.add(clockG);
  const faceM = toon(L, { base: '#F4EFE6', shade: '#4E5478', id: ink.deco, rim: 0.2, frag: /* glsl */ `
    {
      vec2 p = vL.xy;
      float a = atan(p.y, p.x);
      float r = length(p);
      float tick = step(0.85, abs(cos(a * 6.0))) * step(0.085, r) * step(r, 0.1);
      inkC = vec3(0.16, 0.14, 0.2); inkA = tick * 0.9;
    }` });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.115, 48), faceM);
  face.position.z = 0.02;
  clockG.add(face);
  const rimC = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 12, 48), toon(L, { base: '#2C2D38', shade: '#15161F', id: ink.deco }));
  rimC.position.z = 0.02;
  clockG.add(rimC);
  const handM = toon(L, { base: '#22202A', id: ink.deco, flat: true });
  const hour = new THREE.Group();
  const hourM = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.004), handM);
  hourM.position.y = 0.025;
  hour.add(hourM);
  hour.position.z = 0.026;
  const minute = new THREE.Group();
  const minM = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.09, 0.004), handM);
  minM.position.y = 0.04;
  minute.add(minM);
  minute.position.z = 0.03;
  clockG.add(hour, minute);
  const setClock = (h: number, m: number) => {
    minute.rotation.z = -(m / 60) * Math.PI * 2;
    hour.rotation.z = -(((h % 12) + m / 60) / 12) * Math.PI * 2;
  };
  setClock(1, 4);

  // ---- the table: an oak top on a dark pedestal
  const oakM = toon(L, { base: '#DFA66A', shade: '#7E5453', id: ink.table, rim: 0.4, frag: WOOD_FRAG, spec: 0.25, specSize: 0.004, lap: 0.75 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R - 0.008, 0.035, 128), oakM);
  top.position.y = TABLE_Y - 0.0175;
  root.add(top);
  const pedM = toon(L, { base: '#34343F', shade: '#16161F', id: ink.table, rim: 0.5, spec: 0.5, specSize: 0.01 });
  const ped = new THREE.Mesh(new THREE.LatheGeometry([
    [0.0, 0.0], [0.26, 0.0], [0.26, 0.02], [0.2, 0.05], [0.07, 0.12], [0.045, 0.3], [0.045, 0.6], [0.12, 0.7], [0.12, 0.72], [0.0, 0.72],
  ].map(([r, y]) => new THREE.Vector2(r + 1e-4, y)), 64), pedM);
  root.add(ped);

  // ---- the pendant: a matte green dome, warm inside, a glowing bulb
  const shadeOut = toon(L, { base: '#2E5048', shade: '#15262A', id: ink.lamp, rim: 0.8, spec: 0.5, specSize: 0.02 });
  const domePts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    domePts.push(new THREE.Vector2(Math.sin(a) * 0.19 + 1e-4, Math.cos(a) * 0.15));
  }
  domePts.push(new THREE.Vector2(0.2, -0.005));
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 64), shadeOut);
  dome.position.copy(LAMP).add(V(0, 0.01, 0));
  shadeOut.side = THREE.FrontSide;
  root.add(dome);
  const inner = new THREE.Mesh(new THREE.LatheGeometry(domePts.map((p) => p.clone().multiplyScalar(0.985)), 64), toon(L, { base: '#F7C98A', id: ink.lamp, flat: true, glow: 0.2, side: THREE.BackSide }));
  inner.position.copy(dome.position);
  root.add(inner);
  const bulbMat = toon(L, { base: '#FFF6E2', id: ink.lamp, flat: true, glow: 1 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 16), bulbMat);
  bulb.position.copy(LAMP).add(V(0, -0.005, 0));
  root.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 2.72 - LAMP.y - 0.15, 8), toon(L, { base: '#22222C', id: ink.lamp }));
  cord.position.set(LAMP.x, (2.72 + LAMP.y + 0.15) / 2, LAMP.z);
  root.add(cord);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 24), toon(L, { base: '#2E5048', shade: '#15262A', id: ink.lamp }));
  canopy.position.set(LAMP.x, 2.705, LAMP.z);
  root.add(canopy);
  cl.noCast(dome, inner, bulb, cord, canopy);

  // the key light lives in the bulb
  L.uKeyPos.value.copy(LAMP).add(V(0, -0.02, 0));
  L.uKeyAxis.value.set(0, -1, 0);
  L.uKeyCos.value = Math.cos(THREE.MathUtils.degToRad(60));
  L.uKeyPoolCos.value = Math.cos(THREE.MathUtils.degToRad(30));
  L.uKeyPoolOuter.value = 0.9;
  cl.shadowCam.fov = 126;
  cl.shadowCam.near = 0.06;
  cl.shadowCam.far = 3.2;
  return { root, bulbMat, skyMat: skyM, clock: { hour, minute } };
}

export { segGeo };
