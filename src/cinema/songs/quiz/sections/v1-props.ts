import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { loadCanvasFonts } from '../../../heroes/ic-studio.ts';

/**
 * V1 PROPS KIT (builder B): materials and canvases used by v1's exhibit, LED
 * macro and oscilloscope. Every material takes the studio's reflection map
 * explicitly (docs/07-cinema.md: env leaks otherwise).
 */

export const fontsReady = () => loadCanvasFonts();

export interface MatO {
  color?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  env?: number;
  map?: THREE.Texture;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  clearcoat?: number;
  side?: THREE.Side;
}

export function phys(env: THREE.Texture, o: MatO = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(o.color ?? 0xffffff),
    roughness: o.roughness ?? 0.4,
    metalness: o.metalness ?? 0,
    clearcoat: o.clearcoat ?? 0,
    clearcoatRoughness: 0.08,
    map: o.map ?? null,
    emissive: new THREE.Color(o.emissive ?? 0x000000),
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
  m.envMap = env;
  m.envMapIntensity = o.env ?? 0.5;
  return m;
}
export const brassM = (env: THREE.Texture, rough = 0.28) => phys(env, { color: 0xd9a95a, metalness: 1, roughness: rough, env: 1.1, clearcoat: 0.3 });
export const chromeM = (env: THREE.Texture, rough = 0.12) => phys(env, { color: 0xdcdcdc, metalness: 1, roughness: rough, env: 1.1 });
export const blackPlasticM = (env: THREE.Texture, rough = 0.45) => phys(env, { color: 0x111214, roughness: rough, env: 0.35, clearcoat: 0.2 });

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d')!];
}
export function tex(cv: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function roundedShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
export const rbox = (w: number, h: number, d: number, r: number, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);

/** UVs for an extruded shape's face, 0..1 over the w × h rectangle (so a canvas maps onto the face) */
export function faceUV(geo: THREE.BufferGeometry, w: number, h: number) {
  const p = geo.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / w + 0.5;
    uv[i * 2 + 1] = p.getY(i) / h + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
