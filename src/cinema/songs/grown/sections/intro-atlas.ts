import * as THREE from 'three';

/**
 * Glyph atlas for type that lives *inside* shaders (the typed line, the
 * infinite corpus, the typebar slugs, the lattice numbers). Each glyph is a
 * signed-distance field (TinySDF-style EDT from a Canvas2D raster), so type
 * stays crisp at macro magnification and can be eroded / roughened like real
 * ink by perturbing the threshold.
 *
 * Layout in the shader (mono): a character box is `adv` em wide and 1 em tall
 * (baseline at y = 0, cap height ~0.72). `glyphUV(code, p)` maps box-local em
 * coordinates to atlas UV.
 */

export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 8;
export const CELL = 128;
const FONT_PX = 84;
const RADIUS = 14;
/** baseline position inside a cell (px from top) */
const BASE_Y = 92;

export interface GlyphAtlas {
  tex: THREE.DataTexture;
  /** mono advance in em */
  adv: number;
  /** char -> atlas slot */
  code(ch: string): number;
  /** GLSL helpers (needs uniform sampler2D uAtlas) */
  glsl: string;
}

const CHARSET = (() => {
  let s = '';
  for (let c = 32; c < 127; c++) s += String.fromCharCode(c);
  return s + '—’“”•·∇×';
})();

function edt(data: Float64Array, w: number, h: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  for (let x = 0; x < w; x++) edt1d(data, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(data, y * w, 1, w, f, v, z);
}
function edt1d(grid: Float64Array, offset: number, stride: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    const qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

let cached: Promise<GlyphAtlas> | null = null;

export function glyphAtlas(): Promise<GlyphAtlas> {
  if (cached) return cached;
  cached = (async () => {
    const family = '"Martian Mono"';
    const weight = 430;
    try {
      await document.fonts.load(`${weight} ${FONT_PX}px ${family}`);
    } catch {
      /* fall back to whatever is there */
    }
    const W = ATLAS_COLS * CELL;
    const H = ATLAS_ROWS * CELL;
    const cv = document.createElement('canvas');
    cv.width = CELL;
    cv.height = CELL;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.font = `${weight} ${FONT_PX}px ${family}`;
    const advPx = c.measureText('M').width;
    const adv = advPx / FONT_PX;
    const x0 = (CELL - advPx) / 2;
    const out = new Uint8Array(W * H);
    const n = CELL * CELL;
    const outer = new Float64Array(n);
    const inner = new Float64Array(n);
    const f = new Float64Array(CELL);
    const z = new Float64Array(CELL + 1);
    const v = new Uint16Array(CELL);
    const slots = new Map<string, number>();
    [...CHARSET].forEach((ch, i) => {
      if (i >= ATLAS_COLS * ATLAS_ROWS) return;
      slots.set(ch, i);
      c.clearRect(0, 0, CELL, CELL);
      c.fillStyle = '#fff';
      c.textBaseline = 'alphabetic';
      c.font = `${weight} ${FONT_PX}px ${family}`;
      if (ch === '∇') {
        // our own nabla (not in the font): an open downward triangle
        c.lineWidth = 9;
        c.strokeStyle = '#fff';
        c.beginPath();
        c.moveTo(x0 + 2, BASE_Y - 62);
        c.lineTo(x0 + advPx - 2, BASE_Y - 62);
        c.lineTo(x0 + advPx / 2, BASE_Y);
        c.closePath();
        c.stroke();
      } else {
        const w = c.measureText(ch).width;
        c.fillText(ch, x0 + (advPx - w) / 2, BASE_Y);
      }
      const img = c.getImageData(0, 0, CELL, CELL).data;
      for (let k = 0; k < n; k++) {
        const a = img[k * 4 + 3] / 255;
        if (a >= 1) {
          outer[k] = 0;
          inner[k] = 1e20;
        } else if (a <= 0) {
          outer[k] = 1e20;
          inner[k] = 0;
        } else {
          const d = 0.5 - a;
          outer[k] = d > 0 ? d * d : 0;
          inner[k] = d < 0 ? d * d : 0;
        }
      }
      edt(outer, CELL, CELL, f, v, z);
      edt(inner, CELL, CELL, f, v, z);
      const cx = (i % ATLAS_COLS) * CELL;
      const cy = Math.floor(i / ATLAS_COLS) * CELL;
      for (let y = 0; y < CELL; y++) {
        for (let x = 0; x < CELL; x++) {
          const k = y * CELL + x;
          const d = Math.sqrt(outer[k]) - Math.sqrt(inner[k]);
          // 0.5 = edge, >0.5 inside
          const val = Math.round(255 - 255 * (d / RADIUS / 2 + 0.5));
          // texture rows go bottom-up in GL; keep rows top-down and flip v in the shader
          out[(cy + y) * W + cx + x] = Math.max(0, Math.min(255, val));
        }
      }
    });
    const tex = new THREE.DataTexture(out, W, H, THREE.RedFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    const glsl = /* glsl */ `
      const float A_COLS = ${ATLAS_COLS.toFixed(1)};
      const float A_ROWS = ${ATLAS_ROWS.toFixed(1)};
      const float A_ADV = ${adv.toFixed(5)};
      // box-local em coords (x in [0,A_ADV], y up from baseline) -> atlas uv
      vec2 glyphUV(float code, vec2 p){
        vec2 px = vec2(${x0.toFixed(3)} + p.x * ${FONT_PX.toFixed(1)}, ${BASE_Y.toFixed(1)} - p.y * ${FONT_PX.toFixed(1)});
        px = clamp(px, vec2(1.0), vec2(${(CELL - 1).toFixed(1)}));
        vec2 cell = vec2(mod(code, A_COLS), floor(code / A_COLS));
        return vec2((cell.x * ${CELL.toFixed(1)} + px.x) / ${W.toFixed(1)}, (cell.y * ${CELL.toFixed(1)} + px.y) / ${H.toFixed(1)});
      }
      // signed distance in em (positive inside)
      float glyphSD(float code, vec2 p){
        float s = texture2D(uAtlas, glyphUV(code, p)).r;
        return (s - 0.5) * ${((2 * RADIUS) / FONT_PX).toFixed(5)};
      }
      // anisotropic: pass the screen derivatives of the continuous em coords
      float glyphSDG(float code, vec2 p, vec2 dx, vec2 dy){
        vec2 k = vec2(${FONT_PX.toFixed(1)} / ${W.toFixed(1)}, -${FONT_PX.toFixed(1)} / ${H.toFixed(1)});
        float s = textureGrad(uAtlas, glyphUV(code, p), dx * k, dy * k).r;
        return (s - 0.5) * ${((2 * RADIUS) / FONT_PX).toFixed(5)};
      }
      float glyphSDL(float code, vec2 p, float lod){
        float s = textureLod(uAtlas, glyphUV(code, p), lod).r;
        return (s - 0.5) * ${((2 * RADIUS) / FONT_PX).toFixed(5)};
      }
    `;
    return {
      tex,
      adv,
      code: (ch: string) => slots.get(ch) ?? 0,
      glsl,
    };
  })();
  return cached;
}

/* ------------------------------------------------------------------ corpus */

// A deterministic "internet": short original fragments of every register the
// training data contains (stories, recipes, code, forums, manuals, news).
const FRAGMENTS = [
  'Once upon a time there was a small house at the edge of the forest.',
  'It was a dark and stormy night; the rain fell in torrents.',
  'Preheat the oven to 180 degrees and grease a round tin.',
  'def forward(x): return relu(W @ x + b)',
  'Click here to subscribe to our newsletter.',
  'The mitochondria is the powerhouse of the cell.',
  'Q: how do I boil an egg? A: place it in cold water, then heat.',
  'Terms of service apply. All rights reserved.',
  'The quick brown fox jumps over the lazy dog.',
  'In 1998 the committee decided to postpone the vote again.',
  'I think the answer depends on what you mean by understand.',
  'for (let i = 0; i < n; i++) sum += w[i] * x[i];',
  'Chapter One. The letter arrived on a Tuesday.',
  'Add two cups of flour, a pinch of salt, and stir.',
  'Thanks in advance! Edit: solved, it was the cable.',
  'The committee thanks the anonymous reviewers.',
  'She said nothing for a long time, then laughed.',
  'import numpy as np',
  'Results may vary. Consult your physician.',
  'He opened the door and the room was full of light.',
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
  'The weather tomorrow: cloudy, with a chance of rain.',
  'Please do not reply to this email.',
  'As shown in Table 3, the effect was not significant.',
  'Once upon a time, in a kingdom by the sea,',
  'Step 4: tighten the bolts in a star pattern.',
  'if err != nil { return nil, err }',
  'The end. Or was it?',
  'Posted by anonymous at 3:14 am.',
  'We hold these results to be preliminary.',
  'The cat sat on the mat and looked at the moon.',
  'Page not found. Return to the home page.',
  'Why is the sky blue? Rayleigh scattering.',
  'My grandmother always said to salt the water.',
  'SELECT * FROM users WHERE id = 42;',
  'Once upon a time there lived a king who had three daughters.',
  'Warning: contents may be hot.',
  'The train leaves at 6:40 from platform nine.',
  'Dear Sir or Madam, I am writing to complain.',
  'The model was trained for 90 days on 4096 chips.',
  'He counted the stars until he fell asleep.',
  'Keep out of reach of children.',
  'return x if x > 0 else 0',
  'And they all lived happily ever after.',
  'Scroll down for the recipe.',
  'The river was wide and slow and brown.',
  'Loading... please wait.',
  'She wrote the number on her hand: 15 14 3.',
];

let corpusCache: THREE.DataTexture | null = null;
export const CORPUS_W = 256;
export const CORPUS_H = 256;

/** the corpus as a data texture of atlas slots (R8, CORPUS_W x CORPUS_H) */
export function corpusTexture(atlas: GlyphAtlas) {
  if (corpusCache) return corpusCache;
  const n = CORPUS_W * CORPUS_H;
  const data = new Uint8Array(n);
  let k = 0;
  let i = 0;
  const hash = (x: number) => {
    const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  while (k < n) {
    const frag = FRAGMENTS[Math.floor(hash(i * 1.37 + 0.5) * FRAGMENTS.length)] + '  ';
    for (const ch of frag) {
      if (k >= n) break;
      data[k++] = atlas.code(ch);
    }
    i++;
  }
  const tex = new THREE.DataTexture(data, CORPUS_W, CORPUS_H, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  corpusCache = tex;
  return tex;
}
