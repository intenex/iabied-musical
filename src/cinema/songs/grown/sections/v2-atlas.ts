import * as THREE from 'three';

/**
 * Glyph atlases for shader-side text (the printout, the particle letters, the
 * lattice numbers, the code canyon). A shader picks a glyph by index and
 * samples its cell with textureGrad on the continuous coordinate, so there
 * are no mip seams at cell borders.
 */

const loaded = new Map<string, Promise<void>>();

export function loadFont(family: string, url: string) {
  let p = loaded.get(family);
  if (!p) {
    const f = new FontFace(family, `url(${url})`, { weight: '100 900' });
    p = f.load().then((ff) => {
      document.fonts.add(ff);
    });
    loaded.set(family, p);
  }
  return p;
}

export interface Atlas {
  tex: THREE.Texture;
  cols: number;
  rows: number;
  index: (ch: string) => number;
  chars: string;
}

/** one glyph per square cell, white on transparent (alpha = coverage) */
export async function glyphAtlas(chars: string, opts: { family?: string; url?: string; weight?: number; cell?: number; scale?: number } = {}): Promise<Atlas> {
  const family = opts.family ?? 'V2Mono';
  await loadFont(family, opts.url ?? '/fonts/static/MartianMono-500.ttf');
  await document.fonts.load(`${opts.weight ?? 500} 64px "${family}"`);
  const cell = opts.cell ?? 128;
  const cols = Math.ceil(Math.sqrt(chars.length));
  const rows = Math.ceil(chars.length / cols);
  const cv = document.createElement('canvas');
  cv.width = cols * cell;
  cv.height = rows * cell;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${opts.weight ?? 500} ${Math.round(cell * (opts.scale ?? 0.72))}px "${family}"`;
  for (let i = 0; i < chars.length; i++) {
    const x = (i % cols) * cell + cell / 2;
    const y = Math.floor(i / cols) * cell + cell / 2 + cell * 0.04;
    c.fillText(chars[i], x, y);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return { tex, cols, rows, chars, index: (ch) => Math.max(0, chars.indexOf(ch)) };
}

/**
 * GLSL: sample glyph `g` of an atlas at cell-local uv (0..1, y down), with
 * derivatives taken from a continuous coordinate `cont` (cell units).
 */
export const GLYPH_GLSL = /* glsl */ `
float glyphAt(sampler2D atlas, vec2 grid, float g, vec2 luv, vec2 cont){
  vec2 cell = vec2(mod(g, grid.x), floor(g / grid.x));
  vec2 uv = (cell + clamp(luv, 0.0, 1.0)) / grid;
  vec2 dx = dFdx(cont) / grid, dy = dFdy(cont) / grid;
  return textureGrad(atlas, vec2(uv.x, 1.0 - uv.y), dx * vec2(1.0, -1.0), dy * vec2(1.0, -1.0)).a;
}
`;
