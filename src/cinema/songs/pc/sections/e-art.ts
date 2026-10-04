import * as THREE from 'three';
import type { Cinema } from '../../../cinema.ts';
import { loadFonts } from '../../../../motion/fonts.ts';
import { fitText, drawFitted, type FitOptions } from '../../../kit/fit.ts';
import { PC } from '../palette.ts';

/**
 * Builder E's shared art helpers (v3 + outro): canvases, textures, fonts, the
 * control room's materials (enamel, Bakelite, chrome, glass, brass) and the
 * engraved label plate. Free for E's files only; no other builder imports this.
 *
 *   mkCanvas(w, h) → [canvas, ctx]          mkTexture(canvas, srgb?, repeat?)
 *   fontsReady()                            await before drawing any text at setup
 *   mats(cin)                               the room's materials (envMap set explicitly: docs/07-cinema.md)
 *   plateCanvas(text, o)                    an engraved label plate (white core through black), laid out with kit/fit
 *   h2(x, y), vnoise2(x, y)                 hash / value noise for canvas grain
 */

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', { willReadFrequently: true })!];
}

export function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
export function fontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      [
        '900 80px "Big Shoulders Display"',
        '800 80px "Big Shoulders Display"',
        '700 80px "Big Shoulders Display"',
        '500 40px "Martian Mono"',
        '700 40px "Martian Mono"',
        '300 40px "Martian Mono"',
        '500 40px "Inter Tight"',
        '600 40px "Inter Tight"',
        '700 40px "Inter Tight"',
        '800 40px "Inter Tight"',
        '400 40px "Fraunces"',
        '700 40px "Fraunces"',
        '900 40px "Fraunces"',
        'italic 400 40px "Fraunces"',
        'italic 600 40px "Fraunces"',
      ].map((f) => document.fonts.load(f)),
    );
  })();
  return fontsP;
}

export const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function vnoise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// ---------------------------------------------------------------- materials
export interface RoomMats {
  enamel: THREE.MeshPhysicalMaterial;
  enamelDark: THREE.MeshPhysicalMaterial;
  bakelite: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshPhysicalMaterial;
  steel: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
}

let enamelTex: THREE.Texture | null = null;
/** a faint orange-peel and wear map for enamel (roughness variation) */
function enamelRough() {
  if (enamelTex) return enamelTex;
  const N = 256;
  const [cv, c] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const n = 0.5 * vnoise2(x / 7, y / 7) + 0.3 * vnoise2(x / 2.3, y / 2.3) + 0.2 * vnoise2(x / 31, y / 31);
      const v = Math.round(120 + 70 * n);
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  enamelTex = mkTexture(cv, false, true);
  return enamelTex;
}

export function mats(cin: Cinema, envI = 0.25): RoomMats {
  const env = cin.envMap;
  const phys = (o: THREE.MeshPhysicalMaterialParameters, ei = envI) => {
    const m = new THREE.MeshPhysicalMaterial(o);
    m.envMap = env;
    m.envMapIntensity = ei;
    return m;
  };
  const rough = enamelRough();
  const enamel = phys({ color: PC.enamel, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, roughnessMap: rough });
  const enamelDark = phys({ color: PC.enamelShadow, roughness: 0.5, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4, roughnessMap: rough });
  const bakelite = phys({ color: PC.bakelite, roughness: 0.32, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const chrome = phys({ color: PC.chrome, roughness: 0.12, metalness: 1 }, envI * 3);
  const brass = phys({ color: PC.brass, roughness: 0.3, metalness: 1 }, envI * 2);
  const steel = phys({ color: 0x8a8f92, roughness: 0.38, metalness: 1 }, envI * 2);
  const glass = phys({ color: 0xffffff, roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: 0.12, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false }, envI * 4);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  rubber.envMap = env;
  rubber.envMapIntensity = envI * 0.3;
  const floor = new THREE.MeshStandardMaterial({ color: 0x2b2f2c, roughness: 0.55, metalness: 0 });
  floor.envMap = env;
  floor.envMapIntensity = envI * 0.5;
  return { enamel, enamelDark, bakelite, chrome, brass, steel, glass, rubber, floor };
}

// ---------------------------------------------------------------- engraved label plates
export interface PlateOpts {
  id: string;
  /** canvas px */
  w: number;
  h: number;
  /** plate colour (default Bakelite black) and the engraved core's colour (default label white) */
  bg?: string;
  ink?: string;
  family?: string;
  weight?: number;
  maxSize?: number;
  tracking?: number;
  maxLines?: number;
  /** screws in the corners */
  screws?: boolean;
}

/** an engraved plate: the black lamination cut through to the white core (soft inner shadow on the cut), screws, edge wear */
export function plateCanvas(text: string, o: PlateOpts) {
  const [cv, c] = mkCanvas(o.w, o.h);
  drawPlate(c, text, 0, 0, o.w, o.h, o);
  return cv;
}

export function drawPlate(c: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, o: Omit<PlateOpts, 'w' | 'h'>) {
  const bg = o.bg ?? '#141210';
  const ink = o.ink ?? PC.label;
  c.save();
  c.translate(x, y);
  const r = Math.min(w, h) * 0.12;
  c.beginPath();
  c.roundRect(0, 0, w, h, r);
  c.fillStyle = bg;
  c.fill();
  // satin grain on the lamination
  c.globalAlpha = 0.06;
  for (let i = 0; i < 90; i++) {
    const yy = (h_(i, 3) * h) | 0;
    c.fillStyle = h_(i, 9) > 0.5 ? '#ffffff' : '#000000';
    c.fillRect(0, yy, w, 1);
  }
  c.globalAlpha = 1;
  // bevelled edge
  c.lineWidth = Math.max(1, h * 0.025);
  c.strokeStyle = 'rgba(255,255,255,0.10)';
  c.beginPath();
  c.roundRect(c.lineWidth, c.lineWidth, w - 2 * c.lineWidth, h - 2 * c.lineWidth, r * 0.8);
  c.stroke();
  const pad = o.screws ? h * 0.42 : h * 0.12;
  const fo: FitOptions = {
    id: o.id,
    family: o.family ?? 'Big Shoulders Display',
    weight: o.weight ?? 800,
    maxSize: o.maxSize ?? h * 0.62,
    minSize: 8,
    upper: true,
    tracking: o.tracking ?? 0.08,
    align: 'center',
    valign: 'middle',
    maxLines: o.maxLines ?? 1,
    padding: h * 0.12,
  };
  const fr = fitText(c, text, { x: pad, y: 0, w: w - 2 * pad, h }, fo);
  // the cut: a dark shadow on the upper-left inside the groove, then the white core
  c.fillStyle = 'rgba(0,0,0,0.85)';
  c.save();
  c.translate(-fr.size * 0.02, -fr.size * 0.02);
  drawFitted(c, fr);
  c.restore();
  c.fillStyle = ink;
  drawFitted(c, fr);
  if (o.screws) {
    for (const sx of [h * 0.22, w - h * 0.22]) {
      const sy = h / 2, sr = h * 0.11;
      const g = c.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, sr * 0.1, sx, sy, sr);
      g.addColorStop(0, '#d8d8d2');
      g.addColorStop(1, '#55534e');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, sy, sr, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2a2926';
      c.lineWidth = sr * 0.25;
      const a = h_(sx, sy) * Math.PI;
      c.beginPath();
      c.moveTo(sx - Math.cos(a) * sr * 0.8, sy - Math.sin(a) * sr * 0.8);
      c.lineTo(sx + Math.cos(a) * sr * 0.8, sy + Math.sin(a) * sr * 0.8);
      c.stroke();
    }
  }
  c.restore();
}
const h_ = (a: number, b: number) => h2(a * 1.37 + 0.11, b * 0.71 + 0.37);

/** a soft round glow sprite texture (white core, falloff), for lamp halos and bokeh */
let glowTex: THREE.Texture | null = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const N = 128;
  const [cv, c] = mkCanvas(N, N);
  const g = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.2, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, N, N);
  glowTex = mkTexture(cv, false);
  return glowTex;
}
