import * as THREE from 'three';
import { text3d, type Text3D, type FontKey } from '../../../kit/text3d.ts';
import { hashN } from '../../../heroes/growth.ts';

/**
 * Chorus type kit: extruded slab type (a stack of SDF layers: a bright
 * engraved face over darker depth slices, so it reads as a solid block that
 * motion-blurs and defocuses), plus glyph masks rasterised from the same
 * faces so growth can be seeded inside or over the letters.
 */

export interface SlabOpts {
  font?: FontKey;
  size?: number;
  depth?: number;
  layers?: number;
  face?: THREE.ColorRepresentation;
  side?: THREE.ColorRepresentation;
  /** engraving stripes across the face (lines per unit of local height; 0 = solid) */
  stripes?: number;
  letterSpacing?: number;
  anchorX?: 'left' | 'center' | 'right';
}

/** a basic material whose SDF text gets horizontal engraving stripes + an HDR gain */
export function stripeMaterial(color: THREE.ColorRepresentation, stripes: number, gain = 1) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false });
  const uni = { uStripes: { value: stripes }, uGain: { value: gain }, uCut: { value: -1e9 }, uGlowCol: { value: new THREE.Color(0x3d7bff) }, uGlow: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vSP;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vSP = transformed;');
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'varying vec3 vSP; uniform float uStripes, uGain, uCut, uGlow; uniform vec3 uGlowCol;\nvoid main() {')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if(uStripes > 0.0){
          float f = vSP.y * uStripes;
          float x = abs(fract(f) - 0.5);
          float aa = fwidth(f) * 1.2;
          float L = 1.0 - smoothstep(0.26 - aa, 0.26 + aa, x);
          L = mix(L, 0.55, smoothstep(0.3, 0.8, aa));
          gl_FragColor.rgb *= 0.08 + 0.92*L;
        }
        gl_FragColor.rgb = gl_FragColor.rgb * uGain + uGlowCol * uGlow;
        if(vSP.x < uCut) discard;`,
      );
  };
  m.customProgramCacheKey = () => 'stripe-v1';
  (m as THREE.MeshBasicMaterial & { uni: typeof uni }).uni = uni;
  return m as THREE.MeshBasicMaterial & { uni: typeof uni };
}

export class SlabType extends THREE.Group {
  readonly slabs: Text3D[] = [];
  readonly face: Text3D;
  readonly faceMat: ReturnType<typeof stripeMaterial>;
  readonly sideMats: ReturnType<typeof stripeMaterial>[] = [];
  constructor(readonly str: string, o: SlabOpts = {}) {
    super();
    const size = o.size ?? 1;
    const depth = o.depth ?? size * 0.18;
    const n = o.layers ?? 10;
    const sideCol = new THREE.Color(o.side ?? 0x10141c);
    for (let i = n - 1; i >= 1; i--) {
      const t = text3d(str, { font: o.font ?? 'display', size, anchorX: o.anchorX ?? 'center', anchorY: 'middle', letterSpacing: o.letterSpacing ?? 0 });
      const k = i / (n - 1);
      const m = stripeMaterial(sideCol.clone().multiplyScalar(1.0 - 0.7 * k), 0, 1);
      t.material = m;
      (t as unknown as { color: unknown }).color = null;
      this.sideMats.push(m);
      t.position.z = -depth * k;
      this.add(t);
      this.slabs.push(t);
    }
    this.face = text3d(str, { font: o.font ?? 'display', size, anchorX: o.anchorX ?? 'center', anchorY: 'middle', letterSpacing: o.letterSpacing ?? 0 });
    this.faceMat = stripeMaterial(o.face ?? 0xece6d8, o.stripes ?? 0, 1);
    this.face.material = this.faceMat;
    (this.face as unknown as { color: unknown }).color = null;
    this.add(this.face);
    this.slabs.push(this.face);
  }
  set opacity(a: number) {
    this.faceMat.opacity = a;
    this.sideMats.forEach((m) => (m.opacity = a));
    this.visible = a > 0.002;
  }
}

export interface GlyphMask {
  w: number;
  h: number;
  data: Uint8ClampedArray;
  /** ink bounds in pixels */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** rasterise a string with a CSS font; returns alpha mask + ink bounds */
export function rasterMask(str: string, cssFont: string, px = 400): GlyphMask {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.font = cssFont.replace('{px}', String(px));
  const m = ctx.measureText(str);
  const w = Math.ceil(m.width + px * 0.4);
  const h = Math.ceil(px * 1.6);
  c.width = w;
  c.height = h;
  ctx.font = cssFont.replace('{px}', String(px));
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, px * 0.2, px * 1.2);
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = 0;
  let y1 = 0;
  const a = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = data[(y * w + x) * 4 + 3];
      a[y * w + x] = v;
      if (v > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  return { w, h, data: a, x0, y0, x1, y1 };
}

/** is pixel (x,y) of the mask ink? */
export const inkAt = (M: GlyphMask, x: number, y: number) => {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= M.w || yi >= M.h) return false;
  return M.data[yi * M.w + xi] > 127;
};

/** map mask pixel -> local 3D (x right, y up), fitting ink bounds to a box of height H centred at 0 */
export function maskMapper(M: GlyphMask, H: number) {
  const s = H / (M.y1 - M.y0);
  const cx = (M.x0 + M.x1) / 2;
  const cy = (M.y0 + M.y1) / 2;
  return {
    s,
    width: (M.x1 - M.x0) * s,
    toLocal: (x: number, y: number) => [(x - cx) * s, -(y - cy) * s] as [number, number],
    toPixel: (lx: number, ly: number) => [lx / s + cx, -ly / s + cy] as [number, number],
  };
}

/**
 * attractors in/around letters. mode 'fill' = inside the letter volume;
 * 'skin' = on the front/back faces and edges (tendrils that wrap the letters)
 */
export function maskAttractors(M: GlyphMask, H: number, count: number, zHalf: number, mode: 'fill' | 'skin', seed = 1) {
  const map = maskMapper(M, H);
  const out = new Float32Array(count * 3);
  let k = 0;
  for (let i = 0; k < count && i < count * 60; i++) {
    const px = M.x0 + hashN(i * 1.71 + seed * 11.3) * (M.x1 - M.x0);
    const py = M.y0 + hashN(i * 2.93 + seed * 5.7 + 0.2) * (M.y1 - M.y0);
    if (!inkAt(M, px, py)) continue;
    const [lx, ly] = map.toLocal(px, py);
    let z: number;
    if (mode === 'fill') z = (hashN(i * 4.1 + seed) * 2 - 1) * zHalf;
    else {
      const edge = !inkAt(M, px + 6, py) || !inkAt(M, px - 6, py) || !inkAt(M, px, py + 6) || !inkAt(M, px, py - 6);
      z = edge ? (hashN(i * 4.1 + seed) * 2 - 1) * zHalf * 1.1 : (hashN(i * 6.3 + seed) < 0.62 ? 1 : -1) * (zHalf + 0.03);
    }
    out[k * 3] = lx;
    out[k * 3 + 1] = ly;
    out[k * 3 + 2] = z;
    k++;
  }
  return { pts: out.slice(0, k * 3), map };
}
