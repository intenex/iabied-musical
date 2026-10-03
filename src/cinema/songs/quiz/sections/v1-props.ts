import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { loadCanvasFonts, CF } from '../../../heroes/ic-studio.ts';

/**
 * V1 PROPS KIT (builder B): materials, canvases and the engraved brass museum
 * tag used by v1's exhibit, LED macro and oscilloscope. Every material takes
 * the studio's reflection map explicitly (docs/07-cinema.md: env leaks
 * otherwise). Text is laid out with kit/fit.ts.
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

const INK = '#22160A';

/**
 * an engraved brass museum tag (face toward +z, centred), title in display caps, an optional serif
 * sub-line, a double rule. Await fontsReady() first.
 */
export function brassTag(env: THREE.Texture, o: { id: string; title: string; sub?: string; w: number; h: number }) {
  const ppm = Math.min(2600, 1100 / o.w);
  const W = Math.round(o.w * ppm);
  const H = Math.round(o.h * ppm);
  const [cv, c] = canvas(W, H);
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#EDC982');
  g.addColorStop(0.5, '#C99A4B');
  g.addColorStop(1, '#A87C35');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalAlpha = 0.08;
  for (let i = 0; i < H; i += 2) {
    c.fillStyle = (i * 7919) % 3 === 0 ? '#FFF2C8' : '#6E4E1E';
    c.fillRect(0, i, W, 1);
  }
  c.globalAlpha = 1;
  const m = Math.min(W, H);
  const pad = m * 0.09;
  c.strokeStyle = INK;
  c.lineWidth = Math.max(2, m * 0.014);
  rr(c, pad * 0.55, pad * 0.55, W - pad * 1.1, H - pad * 1.1, m * 0.07);
  c.stroke();
  c.lineWidth = Math.max(1, m * 0.005);
  rr(c, pad * 0.85, pad * 0.85, W - pad * 1.7, H - pad * 1.7, m * 0.055);
  c.stroke();
  const box = { x: pad * 1.25, y: pad * 1.15, w: W - pad * 2.5, h: H - pad * 2.3 };
  const split = o.sub ? 0.58 : 1;
  const tb = { x: box.x, y: box.y, w: box.w, h: box.h * split };
  const tr = fitText(c, o.title, tb, { id: `${o.id}/title`, family: CF.display7, weight: 700, maxSize: tb.h * 0.92, minSize: 10, upper: true, valign: o.sub ? 'bottom' : 'middle', tracking: 0.05, padding: 2 });
  const engrave = (r: ReturnType<typeof fitText>) => {
    c.fillStyle = 'rgba(255,240,200,0.55)';
    c.save();
    c.translate(0, Math.max(1, r.size * 0.035));
    drawFitted(c, r);
    c.restore();
    c.fillStyle = INK;
    drawFitted(c, r);
  };
  engrave(tr);
  if (o.sub) {
    const sb = { x: box.x, y: box.y + box.h * split, w: box.w, h: box.h * (1 - split) };
    engrave(fitText(c, o.sub, sb, { id: `${o.id}/sub`, family: CF.serifIt, weight: 300, italic: true, maxSize: Math.min(sb.h * 0.85, tr.size * 0.6), minSize: 8, padding: 2, maxLines: 1 }));
  }
  const depth = Math.min(o.w, o.h) * 0.06;
  const geo = faceUV(new THREE.ExtrudeGeometry(roundedShape(o.w, o.h, Math.min(o.w, o.h) * 0.1), { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.35, bevelSegments: 2, curveSegments: 8 }), o.w, o.h);
  geo.translate(0, 0, -depth);
  const mat = phys(env, { map: tex(cv), metalness: 0.6, roughness: 0.4, env: 1.4, clearcoat: 0.3 });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, w: o.w, h: o.h, mat };
}
