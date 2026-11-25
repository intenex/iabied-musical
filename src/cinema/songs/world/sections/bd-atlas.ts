import * as THREE from 'three';
import { PRINT_GLSL, paperTexture, PRINT_SHARED, hexRGB, rng } from '../../../heroes/wd-print.ts';
import { fitText, drawFitted, fitWidth, fontString } from '../../../kit/fit.ts';
import { WD } from '../palette.ts';
import { E_BD } from '../copy.ts';

/**
 * THE STAR ATLAS (No. 12 bd, builder E): an open folio celestial atlas on a desk under one warm lamp, its
 * double-page plate the night sky of another world, COELUM ALTERUM, TAB. XII. The real thing, and how each
 * mark is made here:
 *   - the PLATE: an aquatint night (WD.atlasNight) bitten into copper, the stars and the constellation figures
 *     left in the paper; the figures engraved in line and hatching and then HAND-COLOURED in washes; curved
 *     coordinate lines of a conic projection, a degree scale round the neat line, a title cartouche with
 *     rolled ends, a legend of star sizes, Latin names with English glosses in italic. Drawn once into a
 *     canvas (`drawPlate`), printed on the curved pages with paper fibre and aquatint grain (pageMaterial).
 *   - their AI is one of their constellations: CUSTOS, the Keeper, a lantern on a shepherd's crook. Its gold
 *     wash floods in on cue (uCustos).
 *   - THE WALL: blue-black ink spreading from Earth's direction (the plate's right edge), stars flaring machine
 *     blue (#3D7BFF) and going out under it, stopping dead at the border both minds agreed (`wallR()`, the same
 *     curve in the shader and the canvas). HIC FUERUNT STELLAE reversed out of the ink; ghost rings where each
 *     star was; TERRA ⊕ at the wall's far end; ghost young worlds; the treaty line with its rose border wash
 *     and two seals (theirs vermilion with the lantern, ours blue with a ring).
 *   - the BOOK: two curved pages over page blocks and leather boards; at the end the right half swings over
 *     and the atlas closes (gilt title on the cover).
 *
 * Plate coordinates ("P"): x 0..1.6 (left page 0..0.8, gutter 0.8), y 0..1 (bottom → top). World: the spread
 * lies on the desk (y up), 16 × 10 units, x = P.x·10 − 8, z = 5 − P.y·10.
 *
 *   const atlas = new Atlas(); group.add(atlas.group); await atlas.build(cin)
 *   atlas.update(state: AtlasState)     per sub-frame (every reveal is a uniform)
 *   atlas.at(px, py)                    → world point on the open page (camera targets, HUD anchors)
 *   AT                                  the layout (where each figure, label and wall feature is, in P)
 * Words: E_BD (copy.ts), drawn into the plate at load (reload to see edits).
 */

// ---------------------------------------------------------------- layout (P coordinates)
export const PW = 1.6;
/** the plate's neat line (inside it the aquatint) */
export const NEAT = { x0: 0.06, x1: 1.54, y0: 0.085, y1: 0.925 };
/** the wall: its origin (Earth's direction, on the right neat line), radius and the shape of its border */
export const WALL = { o: new THREE.Vector2(1.54, 0.47), r: 0.5 };
export function wallR(th: number) {
  return WALL.r * (1 + 0.1 * Math.sin(2 * th + 1.0) + 0.05 * Math.sin(5 * th + 2.0) + 0.025 * Math.sin(11 * th + 0.5));
}
/** arrival of the ink at P (0 at the origin, 1 on the treaty line) */
export function wallA(x: number, y: number) {
  const dx = x - WALL.o.x;
  const dy = y - WALL.o.y;
  return Math.hypot(dx, dy) / wallR(Math.atan2(dy, dx));
}
/** the treaty line's angular span inside the plate (radians, measured at the wall's origin) */
export const TREATY_TH: [number, number] = [Math.PI * 0.52, Math.PI * 1.47];

export const AT = {
  custos: { x: 0.44, y: 0.47, s: 0.17 },
  nautilus: { x: 0.2, y: 0.52, s: 0.09 }, // sweep 10, round 4: up the page (it was at y 0.37, under "far, some" in 16:9's opening, 228-232)
  germen: { x: 0.63, y: 0.2, s: 0.09 },
  pons: { x: 0.6, y: 0.7, s: 0.1 },
  campana: { x: 0.93, y: 0.45, s: 0.09 }, // sweep 9: up off the "theirs" seal and the lyric's row (it was at y 0.23)
  scala: { x: 1.13, y: 0.79, s: 0.12 },
  title: { x: 0.1, y: 0.76, w: 0.38, h: 0.135 },
  legend: { x: 0.085, y: 0.105, w: 0.2, h: 0.11 },
  /** the wall's lettering (a gentle arc, inside the ink) */
  hic: { x: 1.33, y: 0.53, w: 0.36 },
  terra: { x: 1.43, y: 0.37 },
  sealTh: Math.PI * 1.13,
  young: [
    [1.24, 0.32],
    [1.39, 0.69],
    [1.3, 0.2],
    [1.18, 0.55],
    // sweep 7: was [1.43, 0.27], under TERRA's gloss (its planet sat on "began"); now below its second line
    [1.49, 0.17],
    [1.32, 0.42],
  ] as [number, number][],
};

/** TERRA's second gloss line (E_BD.earthSub2): its box's width and its top below TERRA's lettering (P units; the
 * first line's top is 0.036, its box 0.024 tall) */
const TERRA_GLOSS2 = { w: 0.2, dy: 0.062 };

// ---------------------------------------------------------------- the book's shape (world units)
/** spread size and the book's build (covers, page blocks) */
const BOOK = { w: 16, h: 10, cover: 0.1, block: 0.5, overhang: 0.25 };
const BASE = BOOK.cover + BOOK.block;
/** the treaty seals' size on the page (world units) */
const SEAL_SIZE = 1.0;
/** the page's rise from the gutter (world units, d = distance from the gutter) */
const CURVE_GLSL = /* glsl */ `
float pageC(float d){ return 0.6 * (1.0 - exp(-d / 1.1)) - 0.025 * d; }
float pageDC(float d){ return 0.6 / 1.1 * exp(-d / 1.1) - 0.025; }`;
export const pageC = (d: number) => 0.6 * (1 - Math.exp(-d / 1.1)) - 0.025 * d;

const CW = 4096;
const CH = 2560;
/** canvas px per P unit */
const K = CH;
const X = (px: number) => px * K;
const Y = (py: number) => (1 - py) * K;

const PAPER = '#ECE2CA';
const PAPER_INK = '#EFE6CF';
const NIGHT = WD.atlasNight;
const v3 = (hex: string) => new THREE.Vector3(...hexRGB(hex));

export interface AtlasState {
  t: number;
  /** the ink's front (0 = none, 1 = at the treaty line; > 1 fills to it) */
  front: number;
  /** HIC FUERUNT STELLAE engraving on (0..1, left to right) */
  letter: number;
  /** TERRA on (0..1) */
  terra: number;
  /** the young worlds on (0..1) */
  young: number;
  /** the treaty line drawn along (0..1) */
  treaty: number;
  /** the two seals stamped (0..1 each) */
  seals: [number, number];
  /** CUSTOS's gold wash (0..1) */
  custos: number;
  /** the book closing (0 open → 1 shut) */
  close: number;
  /** the lamp (1 full, 0 out) */
  lamp: number;
  /** machine light's bloom gain */
  glow: number;
}

// ---------------------------------------------------------------- shaders
const PAGE_VERT = /* glsl */ `
${CURVE_GLSL}
uniform float uFlat, uBaseY;
varying vec2 vUv;
varying vec3 vWorld, vN;
varying vec4 vClip;
varying float vWdAsp;
void main(){
  vUv = uv;
  vec3 p = position;
  float d = abs(p.x);
  p.y += uBaseY + pageC(d) * (1.0 - uFlat);
  float dy = sign(p.x) * pageDC(d) * (1.0 - uFlat);
  vec3 n = normalize(vec3(-dy, 1.0, 0.0));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  vec4 clip = projectionMatrix * viewMatrix * w;
  vClip = clip;
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  gl_Position = clip;
}`;

/**
 * THE ATLAS PAGE AS A PHOTOGRAPHED SHEET (sweep 10, round 3). The page had a lamp and a gutter shade but no surface:
 * the plate read as a picture on a card. ATLAS_PHOTO gives it what a lamp finds on an old atlas leaf:
 *   - RELIEF: the laid paper's ribs (fine lines across the page) and chain lines (wide-spaced, down it), its tooth and
 *     fibres, as a bump the lamp rakes (lit on the lamp's side, shaded on the other), under the ink as on the margin;
 *   - SHEEN: the aquatint's oily ink catches the lamp softly where the page mirrors it toward the lens, broken by the
 *     rosin's grain; the reserved paper (stars, lines, letters, margins) stays matt, so the marks sit IN the ink.
 * Everything is a function of the page's own px and the lamp and lens positions, never of time: the sheen travels
 * only as the camera does. The relief fades where the page is small on screen (it would alias). `?wdatlas=0` shows
 * the page as it was.
 */
export const ATLAS_PHOTO = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdatlas') === '0'),
  /** the bump's strength (0 = a flat sheet) */
  relief: 2.4,
  /** laid lines: their spacing in plate px (4096 across the spread) and height; chain lines: spacing and height */
  laid: 7.5,
  laidH: 0.02,
  chain: 172,
  chainH: 0.03,
  /** the tooth's height and the fibres' */
  tooth: 0.05,
  fibre: 0.1,
  /** the ink's sheen: its strength (HDR units at the mirror point) and how tight it is (higher = a smaller pool) */
  sheen: 0.0032,
  sheenPow: 9,
  /** how strongly the bump breaks the sheen (0 = an even pool of light) */
  sheenBreak: 8,
};

const LIGHT_GLSL = /* glsl */ `
uniform vec3 uLamp, uLampCol, uAmbCol;
uniform float uLampI;
// the lamp: warm key with a soft pool, a cool dim fill (display-space multipliers)
vec3 lampLight(vec3 p, vec3 n){
  vec3 l = uLamp - p;
  float dist = length(l);
  l /= dist;
  float dif = max(dot(n, l), 0.0);
  float pool = 1.0 / (1.0 + pow(dist / 24.0, 2.0)) * 1.2;
  float edge = smoothstep(34.0, 12.0, length(p.xz - vec2(-2.0, -1.0)));
  return uAmbCol * (0.35 + 0.65 * edge) * uLampI + uLampCol * dif * pool * (0.55 + 0.45 * edge) * uLampI;
}`;

const PAGE_FRAG = /* glsl */ `
${PRINT_GLSL}
${LIGHT_GLSL}
uniform sampler2D uPlate, uAux1, uAux2;
uniform vec2 uWallO;
uniform float uWallR, uFront, uLetter, uTerra, uYoung, uTreaty, uCustos, uTime, uGlow, uFlareW;
uniform vec2 uTreatyTh;
uniform vec4 uNeat;
uniform vec3 uInk, uInkWet, uPale, uRose, uGold, uCher, uEarth;
varying vec2 vUv;
varying vec3 vWorld, vN;
varying vec4 vClip;
${ATLAS_PHOTO.on ? `// ATLAS_PHOTO: the laid leaf's height at plate px q (ribs across, chain lines down, tooth, fibres); laidK fades the ribs
float atlasH(vec2 q, float laidK){
  float wob = (wdNoise(q * 0.011) - 0.5) * 2.4;
  float laid = sin((q.y + wob) * ${(2 * Math.PI / ATLAS_PHOTO.laid).toFixed(4)}) * ${ATLAS_PHOTO.laidH.toFixed(4)} * laidK;
  float cx = abs(fract(q.x / ${ATLAS_PHOTO.chain.toFixed(1)} + 0.31) - 0.5) * ${ATLAS_PHOTO.chain.toFixed(1)};
  float chain = (1.0 - smoothstep(0.0, 4.0, cx)) * ${ATLAS_PHOTO.chainH.toFixed(4)};
  float tooth = ((wdNoise(q * 0.42) - 0.5) + (wdNoise(q * 1.1 + 4.2) - 0.5) * 0.5) * ${ATLAS_PHOTO.tooth.toFixed(4)};
  float fib = (texture2D(uPaperTex, q * 1.6 / 1024.0).r - 0.5) * ${ATLAS_PHOTO.fibre.toFixed(4)};
  return laid + chain + tooth + fib;
}` : ''}
float wallR(float th){ return uWallR * (1.0 + 0.1 * sin(2.0 * th + 1.0) + 0.05 * sin(5.0 * th + 2.0) + 0.025 * sin(11.0 * th + 0.5)); }
void main(){
  vec2 P = vec2(vUv.x * ${PW.toFixed(2)}, vUv.y);
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * vec2(${CW.toFixed(1)}, ${CH.toFixed(1)});
  vec2 auv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 col = texture2D(uPlate, vUv).rgb;
  vec4 a1 = texture2D(uAux1, auv);
  vec4 a2 = texture2D(uAux2, auv);
  vec3 paper = wdPaperRaw(px * 1.6);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  // aquatint: the rosin ground's reticulated grain in the bitten (dark) tone; fibre in the paper
  float aq = wdNoise(px * 0.85) * 0.55 + wdNoise(px * 2.2 + 3.1) * 0.3 + wdNoise(px * 0.18 + 9.0) * 0.35;
  float dark = 1.0 - smoothstep(0.25, 0.6, lum);
  col *= 1.0 + (aq - 0.6) * 0.3 * dark;
  // the rosin's reticulation: tiny specks of paper where the acid didn't bite, and a medium mottle of the bite
  float speck = smoothstep(0.8, 0.9, wdNoise(px * 0.62 + 2.7)) * smoothstep(0.35, 0.75, wdNoise(px * 0.07));
  col = mix(col, col * 1.9 + 0.04, speck * 0.35 * dark);
  col *= 1.0 + (wdNoise(px * 0.012) - 0.5) * 0.18 * dark;
  // the engraved line's ink take: the light marks (stars, lines, letters) printed a little unevenly
  float mark = smoothstep(0.35, 0.7, lum) * (1.0 - step(0.82, lum) * 0.0);
  col *= 1.0 - mark * (0.16 * wdNoise(px * 0.35 + 5.0) + 0.06 * wdNoise(px * 1.4));
  // the sheet's fibre and mottle (the margins and the reserved paper)
  col *= 1.0 + (paper.x * 0.05 - max(-paper.y, 0.0) * 0.025) * (1.0 - dark * 0.7) + (wdNoise(px * 0.004) - 0.5) * 0.05;
  // CUSTOS: its gold wash floods in (the colourist's brush), a little uneven like a real wash
  float wash = a2.b * uCustos * (0.8 + 0.4 * wdNoise(px * 0.02));
  col = mix(col, uGold, clamp(wash, 0.0, 1.0) * 0.62);
  // ---- the wall
  vec2 dv = P - uWallO;
  float th = atan(dv.y, dv.x);
  if(th < 0.0) th += 6.2831853;
  float A = length(dv) / wallR(th);
  float inPlate = step(uNeat.x, P.x) * step(P.x, uNeat.y) * step(uNeat.z, P.y) * step(P.y, uNeat.w);
  float n1 = wdFbm(P * 22.0) - 0.5;
  float aw = A + n1 * 0.16 * (1.0 - smoothstep(0.85, 1.0, A)) + (wdNoise(px * 0.05) - 0.5) * 0.02;
  float fw = max(fwidth(aw), 1e-4);
  float inked = smoothstep(uFront + fw, uFront - fw, aw);
  float fA = max(fwidth(A), 1e-5);
  float border = 1.0 - smoothstep(1.0 - fA, 1.0 + fA, A);
  inked *= border * inPlate * step(0.001, uFront);
  // the ink: blue-black, with the plate's grain and a wet, darker rim at the moving front
  float wet = exp(-pow((uFront - aw) / 0.03, 2.0)) * step(aw, uFront) * (1.0 - smoothstep(1.0, 1.15, uFront));
  vec3 ink = uInk * (1.0 + (aq - 0.6) * 0.25);
  ink = mix(ink, uInkWet, wet * 0.8);
  col = mix(col, ink, inked);
  // what's printed into the ink, reversed out (pale): ghost rings where each star was, after it goes out
  float after = smoothstep(aw + 0.03, aw + 0.14, uFront);
  col = mix(col, uPale * 0.55, a1.b * inked * after * 0.7);
  // HIC FUERUNT STELLAE: engraved left to right
  float lt = smoothstep(P.x - 0.01, P.x + 0.01, mix(1.1, 1.56, uLetter));
  col = mix(col, uPale, a1.a * inked * lt);
  // the young worlds: faint printed outlines
  col = mix(col, uPale * 0.8, a2.r * inked * uYoung * 0.75);
  // TERRA
  col = mix(col, uEarth, a2.a * uTerra);
  // the treaty: a rose border wash outside the line, and the line itself, drawn along it
  float tn = clamp((th - uTreatyTh.x) / (uTreatyTh.y - uTreatyTh.x), 0.0, 1.0);
  float drawn = smoothstep(tn - 0.02, tn + 0.02, uTreaty * 1.04);
  float band = (1.0 - smoothstep(1.0, 1.05, A)) * smoothstep(1.0 - fA, 1.0 + fA, A) * inPlate;
  col = mix(col, uRose, band * drawn * 0.42 * (0.85 + 0.3 * wdNoise(px * 0.03)));
  col = mix(col, uPale, a2.g * drawn);
  // ---- the lamp
  vec3 n = normalize(vN);
  vec3 l = normalize(uLamp - vWorld);
  vec3 v = normalize(cameraPosition - vWorld);
${ATLAS_PHOTO.on ? `  // ATLAS_PHOTO: the leaf's surface as a bump (the page's own axes in the world come from the derivatives of its px)
  vec3 nb = n;
  {
    vec3 wx = dFdx(vWorld), wy = dFdy(vWorld);
    vec2 ux = dFdx(px), uy = dFdy(px);
    float det = ux.x * uy.y - ux.y * uy.x;
    float fw = length(fwidth(px));
    float fine = 1.0 - smoothstep(1.3, 2.6, fw);
    if(abs(det) > 1e-9 && fine > 0.0){
      vec3 T = normalize((wx * uy.y - wy * ux.y) / det);
      vec3 B = normalize((wy * ux.x - wx * uy.x) / det);
      float laidK = 1.0 - smoothstep(0.7, 1.4, fw);
      float h0 = atlasH(px, laidK), hx = atlasH(px + vec2(1.5, 0.0), laidK), hy = atlasH(px + vec2(0.0, 1.5), laidK);
      nb = normalize(n - (T * (hx - h0) + B * (hy - h0)) * fine * ${ATLAS_PHOTO.relief.toFixed(2)});
    }
  }
  vec3 lit = lampLight(vWorld, nb);` : `  vec3 nb = n;
  vec3 lit = lampLight(vWorld, n);`}
  // gutter shade: the page curls into the shadow of the binding
  float g = abs(vUv.x - 0.5) * 16.0;
  lit *= 0.45 + 0.55 * smoothstep(0.0, 1.4, g);
  vec3 outc = wdToHDR(clamp(col * lit, 0.0, 1.0));
  // wet ink catches the lamp
  float spec = pow(max(dot(reflect(-l, n), v), 0.0), 60.0);
  outc += uLampCol * spec * inked * 0.05 * uLampI;
${ATLAS_PHOTO.on ? `  // ATLAS_PHOTO: the bitten tone's oily ink mirrors the lamp softly, broken by the rosin's grain; bare paper stays matt
  float inkA = max(dark * (1.0 - smoothstep(0.3, 0.55, dot(col, vec3(0.299, 0.587, 0.114)))), inked * 0.8);
  float sheen = pow(max(dot(reflect(-l, nb), v), 0.0), ${ATLAS_PHOTO.sheenPow.toFixed(1)});
  outc += uLampCol * sheen * inkA * ${ATLAS_PHOTO.sheen.toFixed(4)} * uLampI * (0.55 + 0.9 * aq) * smoothstep(0.0, 1.4, g)
    * clamp(1.0 + ${ATLAS_PHOTO.sheenBreak.toFixed(1)} * (dot(nb, l) - dot(n, l)), 0.3, 1.8);` : ''}
  // machine light: each star flares blue as the ink reaches it, then goes out under it
  float flare = smoothstep(aw - uFlareW, aw, uFront) * exp(-max(0.0, uFront - aw) / 0.04) * (1.0 - smoothstep(1.08, 1.16, uFront));
  float halo = texture2D(uAux1, auv, 5.0).r;
  outc += uCher * (a1.r * 3.5 + halo * 2.5) * flare * uGlow * border;
  gl_FragColor = vec4(outc, 1.0);
}`;

/** a plain lit surface (page edges, covers, desk): albedo from a function of uv/world in the fragment */
function litMaterial(frag: string, uniforms: Record<string, THREE.IUniform>, opts: { curve?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...LIGHT_U, uPaperTex: { value: paperTexture() }, uSheet: PRINT_SHARED.uSheet },
    vertexShader: /* glsl */ `
      ${CURVE_GLSL}
      uniform float uFlat, uBaseY;
      attribute float aTop;
      varying vec2 vUv;
      varying vec3 vWorld, vN;
      varying float vWdAsp;
      void main(){
        vUv = uv;
        vec3 p = position;
        ${opts.curve ? 'p.y += aTop * (uBaseY + pageC(abs(p.x)) * (1.0 - uFlat));' : ''}
        vec4 w = modelMatrix * vec4(p, 1.0);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      ${PRINT_GLSL}
      ${LIGHT_GLSL}
      varying vec2 vUv;
      varying vec3 vWorld, vN;
      ${frag}`,
  });
}

/** the lamp's uniforms, shared by every atlas material */
const LIGHT_U = {
  uLamp: { value: new THREE.Vector3(-13, 17, -9) },
  uLampCol: { value: new THREE.Vector3(1.0, 0.88, 0.7) },
  uAmbCol: { value: new THREE.Vector3(0.16, 0.17, 0.22) },
  uLampI: { value: 1 },
};

// ---------------------------------------------------------------- the plate (Canvas2D)
type C2 = CanvasRenderingContext2D;
interface Star {
  x: number;
  y: number;
  m: number;
}

function canvas(w = CW, h = CH, fill = '#000') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  return g;
}

/** a star symbol as old atlases engrave them: a disc, and for the bright ones rays (8 for 1st magnitude) */
function starGlyph(c: C2, x: number, y: number, m: number, ink: string, k = 1) {
  const r = [0, 15, 11, 8, 5.5, 3.6, 2.4][Math.max(1, Math.min(6, Math.round(m)))] * k;
  c.fillStyle = ink;
  c.strokeStyle = ink;
  if (m <= 3.5) {
    const rays = m <= 1.5 ? 8 : m <= 2.5 ? 6 : 5;
    c.beginPath();
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 === 0 ? r * 2.1 : r * 0.62;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
    c.fill();
  }
  c.beginPath();
  c.arc(x, y, r * 0.75, 0, Math.PI * 2);
  c.fill();
}

const insideBox = (x: number, y: number, b: { x: number; y: number; w: number; h: number }, pad = 0) =>
  x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;

/** the field stars (seeded): positions in P, magnitudes 1..6 (many faint, few bright) */
function makeStars(): Star[] {
  const r = rng(1207);
  const out: Star[] = [];
  let guard = 0;
  while (out.length < 1300 && guard++ < 20000) {
    const x = NEAT.x0 + 0.01 + r() * (NEAT.x1 - NEAT.x0 - 0.02);
    const y = NEAT.y0 + 0.01 + r() * (NEAT.y1 - NEAT.y0 - 0.02);
    if (insideBox(x, y, AT.title, 0.02) || insideBox(x, y, AT.legend, 0.015)) continue;
    if (Math.abs(x - 0.8) < 0.012) continue;
    // a little denser along the Milky Way
    const mw = Math.abs(y - milky(x));
    if (mw > 0.12 && r() < 0.35) continue;
    const u = r();
    const m = u < 0.012 ? 1 : u < 0.04 ? 2 : u < 0.1 ? 3 : u < 0.25 ? 4 : u < 0.55 ? 5 : 6;
    out.push({ x, y, m });
  }
  return out;
}
/** the Milky Way's spine (P.y at P.x) */
const milky = (x: number) => 0.18 + 0.5 * (x / PW) + 0.08 * Math.sin(x * 3.1 + 0.4);

/** a figure's local frame: unit coords (y up) → canvas px */
function frameOf(c: C2, f: { x: number; y: number; s: number }, rot = 0) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.translate(X(f.x), Y(f.y));
  c.rotate(-rot);
  c.scale(f.s * K, -f.s * K);
  return 1 / (f.s * K);
}

interface Figure {
  key: string;
  at: { x: number; y: number; s: number };
  rot?: number;
  wash: string;
  /** the outline paths (unit coords) */
  draw: (c: C2, px: number) => Path2D;
  /** the wash's area, when the outline isn't a closed shape */
  washPath?: () => Path2D;
  stars: [number, number, number][];
}

function crookPath(): Path2D {
  const p = new Path2D();
  p.moveTo(0.15, -1.0);
  p.lineTo(0.15, 0.62);
  p.arc(-0.1, 0.62, 0.25, 0, Math.PI, false);
  p.quadraticCurveTo(-0.35, 0.5, -0.27, 0.48);
  return p;
}
function lanternPath(): Path2D {
  const p = new Path2D();
  // ring and chain
  p.moveTo(-0.33, 0.6);
  p.lineTo(-0.33, 0.5);
  p.moveTo(-0.3, 0.47);
  p.arc(-0.33, 0.47, 0.03, 0, Math.PI * 2);
  // cap
  p.moveTo(-0.5, 0.33);
  p.lineTo(-0.33, 0.44);
  p.lineTo(-0.16, 0.33);
  p.closePath();
  // body
  p.moveTo(-0.47, 0.33);
  p.lineTo(-0.19, 0.33);
  p.lineTo(-0.16, -0.06);
  p.lineTo(-0.5, -0.06);
  p.closePath();
  // panes
  p.moveTo(-0.33, 0.33);
  p.lineTo(-0.33, -0.06);
  p.moveTo(-0.48, 0.14);
  p.lineTo(-0.18, 0.14);
  // base
  p.moveTo(-0.53, -0.06);
  p.lineTo(-0.13, -0.06);
  p.lineTo(-0.17, -0.12);
  p.lineTo(-0.49, -0.12);
  p.closePath();
  return p;
}
function flamePath(): Path2D {
  const p = new Path2D();
  p.moveTo(-0.33, 0.26);
  p.bezierCurveTo(-0.27, 0.16, -0.26, 0.07, -0.33, 0.03);
  p.bezierCurveTo(-0.4, 0.07, -0.39, 0.16, -0.33, 0.26);
  return p;
}

const FIGURES: Figure[] = [
  {
    key: 'nautilus',
    at: AT.nautilus,
    wash: WD.rose,
    washPath: () => {
      const p = new Path2D();
      for (let a = 0; a <= Math.PI * 4.4; a += 0.05) {
        const r = 0.06 * Math.exp(0.19 * a);
        p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      p.closePath();
      return p;
    },
    draw: () => {
      const p = new Path2D();
      const R = (a: number) => 0.06 * Math.exp(0.19 * a);
      for (let a = 0; a <= Math.PI * 4.4; a += 0.05) {
        const r = R(a);
        if (a === 0) p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      for (let a = Math.PI * 2.2; a <= Math.PI * 4.4; a += 0.42) {
        p.moveTo(Math.cos(a) * R(a), Math.sin(a) * R(a));
        p.quadraticCurveTo(Math.cos(a - 0.6) * R(a) * 0.7, Math.sin(a - 0.6) * R(a) * 0.7, Math.cos(a - Math.PI * 2) * R(a - Math.PI * 2), Math.sin(a - Math.PI * 2) * R(a - Math.PI * 2));
      }
      return p;
    },
    stars: [
      [0.55, 0.62, 2],
      [-0.75, 0.1, 3],
      [0.1, -0.68, 3],
      [0.2, 0.1, 4],
      [-0.2, 0.42, 4],
    ],
  },
  {
    key: 'germen',
    at: AT.germen,
    rot: 0.15,
    wash: WD.leaf,
    draw: () => {
      const p = new Path2D();
      p.ellipse(0, -0.45, 0.42, 0.28, 0.2, 0, Math.PI * 2);
      p.moveTo(0.02, -0.2);
      p.bezierCurveTo(0.1, 0.1, -0.12, 0.3, 0.0, 0.62);
      p.moveTo(0.0, 0.5);
      p.bezierCurveTo(-0.25, 0.75, -0.55, 0.62, -0.62, 0.45);
      p.bezierCurveTo(-0.4, 0.38, -0.15, 0.4, 0.0, 0.5);
      p.moveTo(0.02, 0.58);
      p.bezierCurveTo(0.25, 0.85, 0.55, 0.78, 0.6, 0.62);
      p.bezierCurveTo(0.42, 0.5, 0.18, 0.5, 0.02, 0.58);
      return p;
    },
    stars: [
      [0.0, -0.45, 3],
      [-0.45, 0.5, 4],
      [0.48, 0.66, 3],
      [0.0, 0.62, 4],
    ],
  },
  {
    key: 'pons',
    at: AT.pons,
    wash: WD.ochre,
    draw: () => {
      const p = new Path2D();
      p.moveTo(-1, 0.3);
      p.lineTo(1, 0.3);
      p.moveTo(-1, 0.42);
      p.lineTo(1, 0.42);
      p.moveTo(-0.62, -0.5);
      p.arc(0, -0.5, 0.62, Math.PI, 0, true);
      p.moveTo(-0.45, -0.5);
      p.arc(0, -0.5, 0.45, Math.PI, 0, true);
      for (let i = 1; i < 9; i++) {
        const a = Math.PI - (i / 9) * Math.PI;
        p.moveTo(Math.cos(a) * 0.45, -0.5 + Math.sin(a) * 0.45);
        p.lineTo(Math.cos(a) * 0.62, -0.5 + Math.sin(a) * 0.62);
      }
      p.moveTo(-0.95, 0.3);
      p.lineTo(-0.95, -0.5);
      p.moveTo(0.95, 0.3);
      p.lineTo(0.95, -0.5);
      return p;
    },
    stars: [
      [-0.95, 0.36, 3],
      [0.95, 0.36, 3],
      [0, 0.12, 2],
      [-0.6, -0.48, 4],
      [0.6, -0.48, 4],
    ],
  },
  {
    key: 'campana',
    at: AT.campana,
    wash: WD.prussianPale,
    draw: () => {
      const p = new Path2D();
      p.moveTo(-0.12, 0.62);
      p.bezierCurveTo(-0.38, 0.6, -0.36, 0.1, -0.42, -0.25);
      p.quadraticCurveTo(-0.5, -0.45, -0.62, -0.5);
      p.lineTo(0.62, -0.5);
      p.quadraticCurveTo(0.5, -0.45, 0.42, -0.25);
      p.bezierCurveTo(0.36, 0.1, 0.38, 0.6, 0.12, 0.62);
      p.closePath();
      p.moveTo(-0.1, 0.62);
      p.lineTo(-0.1, 0.78);
      p.lineTo(0.1, 0.78);
      p.lineTo(0.1, 0.62);
      p.moveTo(0.0, 0.3);
      p.lineTo(0.0, -0.58);
      p.moveTo(0.09, -0.66);
      p.arc(0.0, -0.66, 0.09, 0, Math.PI * 2);
      p.moveTo(-0.44, -0.32);
      p.quadraticCurveTo(0, -0.24, 0.44, -0.32);
      return p;
    },
    stars: [
      [0, 0.75, 3],
      [-0.6, -0.5, 3],
      [0.6, -0.5, 2],
      [0, -0.66, 4],
    ],
  },
  {
    key: 'scala',
    at: AT.scala,
    rot: -0.45,
    wash: WD.rose,
    draw: () => {
      const p = new Path2D();
      p.moveTo(-0.2, -1);
      p.lineTo(-0.2, 1);
      p.moveTo(0.2, -1);
      p.lineTo(0.2, 1);
      for (let y = -0.85; y < 1; y += 0.24) {
        p.moveTo(-0.2, y);
        p.lineTo(0.2, y);
      }
      return p;
    },
    stars: [
      [-0.2, -1, 3],
      [0.2, 1, 2],
      [-0.2, 0.55, 4],
      [0.2, -0.3, 4],
      [0.2, 0.25, 3],
      [-0.2, -0.05, 4],
    ],
  },
];

/** text along a gentle arc (centre cx, cy in px; letters spaced by their own widths), sized by fitWidth */
function arcText(c: C2, s: string, cx: number, cy: number, w: number, bend: number, o: { id: string; family: string; weight: number; italic?: boolean; maxSize: number; tracking: number }) {
  const size = fitWidth(c, s, w, { ...o, minSize: 12 });
  c.font = fontString(o, size);
  (c as C2 & { letterSpacing?: string }).letterSpacing = '0px';
  const track = o.tracking * size;
  const widths = [...s].map((ch) => c.measureText(ch).width + track);
  const total = widths.reduce((a, b) => a + b, 0) - track;
  const R = (w * w) / (8 * Math.max(1e-3, bend));
  let x = -total / 2;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  [...s].forEach((ch, i) => {
    const mid = x + widths[i] / 2;
    const a = mid / R;
    c.save();
    c.translate(cx + Math.sin(a) * R, cy - Math.cos(a) * R + R);
    c.rotate(a);
    c.fillText(ch, -widths[i] / 2 + track / 2, 0);
    c.restore();
    x += widths[i];
  });
  return size;
}

/** an ornamental cartouche: a paper panel with rolled scroll ends and a double rule */
function cartouche(c: C2, b: { x: number; y: number; w: number; h: number }) {
  const x0 = X(b.x);
  const y0 = Y(b.y + b.h);
  const w = b.w * K;
  const h = b.h * K;
  const roll = h * 0.22;
  c.save();
  c.fillStyle = PAPER_INK;
  c.strokeStyle = '#3A3026';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x0 + roll, y0);
  c.lineTo(x0 + w - roll, y0);
  c.bezierCurveTo(x0 + w - roll * 0.2, y0 + h * 0.15, x0 + w - roll * 0.2, y0 + h * 0.85, x0 + w - roll, y0 + h);
  c.lineTo(x0 + roll, y0 + h);
  c.bezierCurveTo(x0 + roll * 0.2, y0 + h * 0.85, x0 + roll * 0.2, y0 + h * 0.15, x0 + roll, y0);
  c.closePath();
  c.fill();
  c.stroke();
  // the rolled ends (a spiral each side)
  for (const [sx, dir] of [
    [x0 + roll * 0.55, -1],
    [x0 + w - roll * 0.55, 1],
  ] as [number, number][]) {
    for (const sy of [y0 + roll * 0.7, y0 + h - roll * 0.7]) {
      c.beginPath();
      for (let a = 0; a < Math.PI * 3.2; a += 0.1) {
        const r = roll * 0.5 * (1 - a / (Math.PI * 3.6));
        c.lineTo(sx + dir * Math.cos(a) * r, sy + Math.sin(a) * r * (sy < y0 + h / 2 ? 1 : -1));
      }
      c.fill();
      c.stroke();
    }
  }
  c.lineWidth = 1.4;
  c.strokeRect(x0 + roll * 1.1, y0 + h * 0.08, w - roll * 2.2, h * 0.84);
  // engraved shading along the lower edge
  c.globalAlpha = 0.35;
  for (let i = 0; i < 40; i++) {
    const xx = x0 + roll * 1.2 + (i / 40) * (w - roll * 2.4);
    c.beginPath();
    c.moveTo(xx, y0 + h * 0.86);
    c.lineTo(xx + h * 0.05, y0 + h * 0.91);
    c.stroke();
  }
  c.restore();
}

/** the plate and its two packed overlay textures */
function drawPlate(stars: Star[]) {
  const c = canvas(CW, CH, PAPER);
  // paper tone: a slightly warmer edge (the sheet's age), and the plate mark (the copper's bevelled edge)
  const nx0 = X(NEAT.x0);
  const nx1 = X(NEAT.x1);
  const ny0 = Y(NEAT.y1);
  const ny1 = Y(NEAT.y0);
  c.strokeStyle = 'rgba(120,100,70,0.35)';
  c.lineWidth = 6;
  c.strokeRect(nx0 - 70, ny0 - 70, nx1 - nx0 + 140, ny1 - ny0 + 140);
  // ---- the aquatint night (darker at the top, as the plate was bitten longer there)
  const g = c.createLinearGradient(0, ny0, 0, ny1);
  g.addColorStop(0, '#141A2C');
  g.addColorStop(0.6, NIGHT);
  g.addColorStop(1, '#222A45');
  c.fillStyle = g;
  c.fillRect(nx0, ny0, nx1 - nx0, ny1 - ny0);
  c.save();
  c.beginPath();
  c.rect(nx0, ny0, nx1 - nx0, ny1 - ny0);
  c.clip();
  // the Milky Way: a paler, stopped-out band of soft blotches and stipple
  const r = rng(77);
  for (let i = 0; i < 2600; i++) {
    const x = NEAT.x0 + r() * (NEAT.x1 - NEAT.x0);
    const off = (r() + r() + r() - 1.5) * 0.11;
    const y = milky(x) + off;
    const rr = (0.01 + r() * 0.035) * K;
    const a = 0.05 * (1 - Math.abs(off) / 0.17);
    const gg = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), rr);
    gg.addColorStop(0, `rgba(170,180,210,${Math.max(0, a)})`);
    gg.addColorStop(1, 'rgba(170,180,210,0)');
    c.fillStyle = gg;
    c.fillRect(X(x) - rr, Y(y) - rr, rr * 2, rr * 2);
  }
  c.fillStyle = 'rgba(225,220,205,0.45)';
  for (let i = 0; i < 26000; i++) {
    const x = NEAT.x0 + r() * (NEAT.x1 - NEAT.x0);
    const off = (r() + r() + r() + r() - 2) * 0.08;
    const y = milky(x) + off;
    c.fillRect(X(x), Y(y), 2.2, 2.2);
  }
  // ---- coordinate lines: a conic projection (declination arcs round a pole above the plate, hour lines from it)
  const pole = { x: 0.8, y: 2.05 };
  c.strokeStyle = 'rgba(232,224,204,0.32)';
  c.lineWidth = 2;
  for (let rr = 1.18; rr < 2.15; rr += 0.135) {
    c.beginPath();
    c.arc(X(pole.x), Y(pole.y), rr * K, 0, Math.PI);
    c.stroke();
  }
  for (let a = -6; a <= 6; a++) {
    const ang = Math.PI / 2 + a * 0.085;
    c.beginPath();
    c.moveTo(X(pole.x) + Math.cos(ang) * 1.0 * K, Y(pole.y) + Math.sin(ang) * 1.0 * K);
    c.lineTo(X(pole.x) + Math.cos(ang) * 2.3 * K, Y(pole.y) + Math.sin(ang) * 2.3 * K);
    c.stroke();
  }
  // the ecliptic: a dashed arc
  c.setLineDash([26, 16]);
  c.strokeStyle = 'rgba(232,210,160,0.45)';
  c.lineWidth = 3;
  c.beginPath();
  for (let x = NEAT.x0; x <= NEAT.x1; x += 0.01) c.lineTo(X(x), Y(0.6 - 0.32 * Math.pow((x - 0.8) / 0.8, 2) + 0.05 * Math.sin(x * 2)));
  c.stroke();
  c.setLineDash([]);
  // ---- the constellation figures: engraved line, hatching, the colourist's wash
  for (const f of FIGURES) drawFigure(c, f);
  drawCustos(c);
  c.setTransform(1, 0, 0, 1, 0, 0);
  // ---- the field stars, left in the paper
  for (const s of stars) starGlyph(c, X(s.x), Y(s.y), s.m, PAPER_INK);
  c.restore();
  // ---- the neat line and its degree scale
  c.strokeStyle = '#2E2720';
  c.lineWidth = 5;
  c.strokeRect(nx0, ny0, nx1 - nx0, ny1 - ny0);
  const band = 0.014 * K;
  c.lineWidth = 2.5;
  c.strokeRect(nx0 - band, ny0 - band, nx1 - nx0 + band * 2, ny1 - ny0 + band * 2);
  c.fillStyle = '#2E2720';
  const step = 0.025 * K;
  for (let i = 0, x = nx0; x < nx1; x += step, i++) {
    if (i % 2) continue;
    c.fillRect(x, ny0 - band, Math.min(step, nx1 - x), band);
    c.fillRect(x, ny1, Math.min(step, nx1 - x), band);
  }
  for (let i = 0, y = ny0; y < ny1; y += step, i++) {
    if (i % 2) continue;
    c.fillRect(nx0 - band, y, band, Math.min(step, ny1 - y));
    c.fillRect(nx1, y, band, Math.min(step, ny1 - y));
  }
  // hour numerals along the top, degrees down the sides
  c.fillStyle = '#2E2720';
  const hours = ['XVIII', 'XVII', 'XVI', 'XV', 'XIV', 'XIII', 'XII', 'XI', 'X', 'IX', 'VIII', 'VII', 'VI'];
  hours.forEach((hName, i) => {
    const xx = NEAT.x0 + 0.06 + (i / (hours.length - 1)) * (NEAT.x1 - NEAT.x0 - 0.12);
    if (Math.abs(xx - 0.8) < 0.04) return;
    drawFitted(c, fitText(c, hName, { x: X(xx) - 60, y: ny0 - band - 62, w: 120, h: 52 }, { id: 'world/bd/plate-hour', family: 'Fraunces', weight: 520, maxSize: 34, minSize: 12, align: 'center', valign: 'middle', padding: 2 }));
  });
  // ---- the margins: SEPTENTRIO above, MERIDIES below, the plate number top right
  const marg = (s: string, y: number, id: string, x0 = 0.5, w = 0.6) =>
    drawFitted(c, fitText(c, s, { x: X(x0), y: Y(y), w: w * K, h: 0.03 * K }, { id, family: 'Fraunces', weight: 560, maxSize: 64, minSize: 14, tracking: 0.5, upper: true, align: 'center', valign: 'middle', padding: 2 }));
  marg(E_BD.north, 0.998, 'world/bd/plate-north');
  marg(E_BD.south, 0.06, 'world/bd/plate-south');
  marg(E_BD.plate, 0.998, 'world/bd/plate-number', 1.3, 0.22);
  // ---- the title cartouche and the legend
  cartouche(c, AT.title);
  const T = AT.title;
  c.fillStyle = '#2A221B';
  drawFitted(c, fitText(c, E_BD.title, { x: X(T.x + 0.06), y: Y(T.y + T.h * 0.86), w: (T.w - 0.12) * K, h: T.h * 0.42 * K }, { id: 'world/bd/plate-title', family: 'Fraunces', weight: 680, maxSize: 130, minSize: 20, tracking: 0.14, upper: true, align: 'center', valign: 'middle', padding: 2 }));
  drawFitted(c, fitText(c, E_BD.titleSub, { x: X(T.x + 0.06), y: Y(T.y + T.h * 0.42), w: (T.w - 0.12) * K, h: T.h * 0.3 * K }, { id: 'world/bd/plate-titlesub', family: 'Fraunces', weight: 440, italic: true, maxSize: 60, minSize: 14, align: 'center', valign: 'middle', padding: 2, maxLines: 2 }));
  const L = AT.legend;
  c.fillStyle = 'rgba(236,226,202,0.92)';
  c.fillRect(X(L.x), Y(L.y + L.h), L.w * K, L.h * K);
  c.strokeStyle = '#2E2720';
  c.lineWidth = 3;
  c.strokeRect(X(L.x), Y(L.y + L.h), L.w * K, L.h * K);
  c.lineWidth = 1.2;
  c.strokeRect(X(L.x) + 8, Y(L.y + L.h) + 8, L.w * K - 16, L.h * K - 16);
  c.fillStyle = '#2A221B';
  drawFitted(c, fitText(c, E_BD.legend, { x: X(L.x + 0.01), y: Y(L.y + L.h - 0.006), w: (L.w - 0.02) * K, h: 0.032 * K }, { id: 'world/bd/plate-legend', family: 'Fraunces', weight: 620, maxSize: 52, minSize: 12, tracking: 0.25, upper: true, align: 'center', valign: 'middle', padding: 2 }));
  for (let m = 1; m <= 6; m++) {
    const xx = X(L.x + 0.02 + ((m - 1) / 5) * (L.w - 0.04));
    // (sweep 8: the sub line printed across the numerals; the rows now stack: title, stars, numerals, sub line)
    starGlyph(c, xx, Y(L.y + 0.059), m, '#2A221B');
    drawFitted(c, fitText(c, String(m), { x: xx - 30, y: Y(L.y + 0.045), w: 60, h: 0.02 * K }, { id: 'world/bd/plate-legend-n', family: 'Fraunces', weight: 500, maxSize: 34, minSize: 10, align: 'center', valign: 'middle', padding: 1 }));
  }
  drawFitted(c, fitText(c, E_BD.legendSub, { x: X(L.x + 0.01), y: Y(L.y + 0.024), w: (L.w - 0.02) * K, h: 0.018 * K }, { id: 'world/bd/plate-legendsub', family: 'Fraunces', weight: 440, italic: true, maxSize: 40, minSize: 10, align: 'center', valign: 'middle', padding: 1 }));
  // the gutter: the two leaves meet here; a faint fold shadow is in the shader
  return c;
}

function figureLabel(c: C2, f: { x: number; y: number }, name: string, w: number, dy: number, id: string, gloss: string) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = PAPER_INK;
  const cx = X(f.x);
  const cy = Y(f.y + dy);
  const size = fitWidth(c, name, w * K, { id, family: 'Fraunces', weight: 560, italic: true, maxSize: 72, minSize: 14, tracking: 0.28 });
  c.font = fontString({ family: 'Fraunces', weight: 560, italic: true }, size);
  (c as C2 & { letterSpacing?: string }).letterSpacing = `${size * 0.28}px`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(name, cx + size * 0.14, cy);
  (c as C2 & { letterSpacing?: string }).letterSpacing = '0px';
  drawFitted(c, fitText(c, gloss, { x: cx - w * K * 0.9, y: cy + size * 0.6, w: w * K * 1.8, h: size * 1.1 }, { id: id + '-gloss', family: 'Fraunces', weight: 420, italic: true, maxSize: size * 0.8, minSize: 12, align: 'center', valign: 'top', padding: 1, maxLines: 1 }));
}

function hatch(c: C2, path: Path2D, px: number, ang: number, gap: number, alpha: number) {
  c.save();
  c.clip(path);
  c.globalAlpha = alpha;
  c.lineWidth = 1.6 * px;
  c.beginPath();
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  for (let s = -1.6; s < 1.6; s += gap * px) {
    c.moveTo(-1.6 * ca - s * sa, -1.6 * sa + s * ca);
    c.lineTo(1.6 * ca - s * sa, 1.6 * sa + s * ca);
  }
  c.stroke();
  c.restore();
}

function drawFigure(c: C2, f: Figure) {
  const px = frameOf(c, f.at, f.rot ?? 0);
  const p = f.draw(c, px);
  c.strokeStyle = PAPER_INK;
  c.fillStyle = f.wash;
  // the wash: a pale transparent colour, laid a little outside the line as a colourist would
  c.globalAlpha = 0.55;
  c.globalCompositeOperation = 'screen';
  c.fill(f.washPath ? f.washPath() : p, f.washPath ? 'nonzero' : 'evenodd');
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  hatch(c, p, px, 0.8, 11, 0.28);
  c.lineWidth = 3.2 * px;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.globalAlpha = 0.85;
  c.stroke(p);
  c.globalAlpha = 1;
  // its stars
  for (const [sx, sy, m] of f.stars) {
    const q = new DOMPoint(sx, sy).matrixTransform(c.getTransform());
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    starGlyph(c, q.x, q.y, m, PAPER_INK);
    c.restore();
  }
}

/** CUSTOS, the Keeper (their AI): a lantern on a crook. The outline is printed; the gold wash is overlay (uCustos). */
const CUSTOS_STARS: [number, number, number][] = [
  [0.15, -0.98, 3],
  [0.15, -0.25, 4],
  [-0.1, 0.87, 2],
  [-0.33, 0.47, 3],
  [-0.33, 0.14, 1],
  [-0.5, -0.06, 4],
  [-0.16, -0.06, 4],
];
function drawCustos(c: C2) {
  const px = frameOf(c, AT.custos);
  c.strokeStyle = PAPER_INK;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const crook = crookPath();
  const lantern = lanternPath();
  const flame = flamePath();
  c.lineWidth = 4.5 * px;
  c.globalAlpha = 0.9;
  c.stroke(crook);
  c.lineWidth = 3.4 * px;
  c.stroke(lantern);
  c.stroke(flame);
  hatch(c, lantern, px, -0.7, 10, 0.25);
  // rays from the lantern (short engraved strokes): it gives light
  c.lineWidth = 2.2 * px;
  c.globalAlpha = 0.6;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    c.beginPath();
    c.moveTo(-0.33 + Math.cos(a) * 0.36, 0.12 + Math.sin(a) * 0.36);
    c.lineTo(-0.33 + Math.cos(a) * (i % 2 ? 0.46 : 0.52), 0.12 + Math.sin(a) * (i % 2 ? 0.46 : 0.52));
    c.stroke();
  }
  c.globalAlpha = 1;
  for (const [sx, sy, m] of CUSTOS_STARS) {
    const q = new DOMPoint(sx, sy).matrixTransform(c.getTransform());
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    starGlyph(c, q.x, q.y, m, PAPER_INK, 1.15);
    c.restore();
  }
  // sweep 9: the label a little right (0.3 s left of the figure put "the" of its gloss under the MAGNITUDINES card's corner)
  figureLabel(c, { x: AT.custos.x - 0.17 * AT.custos.s, y: AT.custos.y }, E_BD.keeper, 0.2, -1.32 * AT.custos.s, 'world/bd/plate-custos', E_BD.keeperSub);
}

/** the CUSTOS wash layer (white = the colourist's gold) */
function drawCustosWash(c: C2) {
  frameOf(c, AT.custos);
  c.fillStyle = '#fff';
  c.fill(lanternPath(), 'evenodd');
  c.globalAlpha = 0.7;
  const g = c.createRadialGradient(-0.33, 0.12, 0.05, -0.33, 0.12, 0.55);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(-0.33, 0.12, 0.55, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.lineWidth = 0.09;
  c.strokeStyle = '#fff';
  c.stroke(crookPath());
  c.setTransform(1, 0, 0, 1, 0, 0);
}

/**
 * Overlay layers are drawn one at a time on ONE scratch canvas (white on black) and their red channel copied
 * into a channel of an RGBA data texture: layer(out, ch) flushes the previous layer and hands back the cleared
 * scratch; packed(out) flushes and makes the texture. (Eight full-size canvases at once ran the page out of memory.)
 */
let SCRATCH: C2 | null = null;
let CUR: { out: Uint8Array; ch: number } | null = null;
function flush() {
  if (!CUR || !SCRATCH) return;
  const d = SCRATCH.getImageData(0, 0, CW, CH).data;
  const { out, ch } = CUR;
  for (let i = 0, n = CW * CH; i < n; i++) out[i * 4 + ch] = d[i * 4];
  CUR = null;
}
function layer(out: Uint8Array, ch: number): C2 {
  flush();
  SCRATCH ??= canvas();
  const c = SCRATCH;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.filter = 'none';
  c.setLineDash([]);
  c.fillStyle = '#000';
  c.fillRect(0, 0, CW, CH);
  CUR = { out, ch };
  return c;
}
function packed(out: Uint8Array): THREE.DataTexture {
  flush();
  const t = new THREE.DataTexture(out, CW, CH, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function drawOverlays(stars: Star[]) {
  // aux1: R the stars the wall eats (crisp), G their halo, B ghost rings where they were, A HIC FUERUNT STELLAE
  const eaten = stars.filter((s) => wallA(s.x, s.y) < 0.995 && s.x < NEAT.x1);
  const figStars: Star[] = [];
  for (const f of FIGURES) {
    for (const [sx, sy, m] of f.stars) {
      const ca = Math.cos(f.rot ?? 0);
      const sa = Math.sin(f.rot ?? 0);
      const x = f.at.x + (sx * ca - sy * sa) * f.at.s;
      const y = f.at.y + (sx * sa + sy * ca) * f.at.s;
      if (wallA(x, y) < 0.995) figStars.push({ x, y, m });
    }
  }
  const all = [...eaten, ...figStars];
  const o1 = new Uint8Array(CW * CH * 4);
  const o2 = new Uint8Array(CW * CH * 4);
  const r = layer(o1, 0);
  for (const s of all) starGlyph(r, X(s.x), Y(s.y), s.m, '#fff', 1.15);
  // (G is free: the flare's halo is the R layer's blurred mip, sampled in the shader)
  const b = layer(o1, 2);
  b.strokeStyle = '#fff';
  for (const s of all) {
    const rr = [0, 15, 11, 8, 5.5, 3.6, 2.4][Math.round(s.m)] * 1.4 + 3;
    b.lineWidth = 1.8;
    b.beginPath();
    b.arc(X(s.x), Y(s.y), rr, 0, Math.PI * 2);
    b.stroke();
  }
  const a = layer(o1, 3);
  a.fillStyle = '#fff';
  const H = AT.hic;
  arcText(a, E_BD.wall, X(H.x), Y(H.y), H.w * K, 0.02 * K, { id: 'world/bd/wall', family: 'Fraunces', weight: 640, maxSize: 120, tracking: 0.12 });
  arcText(a, E_BD.wallSub, X(H.x), Y(H.y - 0.055), H.w * 0.62 * K, 0.012 * K, { id: 'world/bd/wall-sub', family: 'Fraunces', weight: 440, italic: true, maxSize: 70, tracking: 0.02 });
  const aux1 = packed(o1);

  // aux2: R young worlds, G the treaty line + its lettering, B CUSTOS's wash, A TERRA
  const y = layer(o2, 0);
  y.strokeStyle = '#fff';
  y.fillStyle = '#fff';
  const rr2 = rng(31);
  AT.young.forEach(([x, yy], i) => {
    const R = (0.012 + rr2() * 0.008) * K;
    y.lineWidth = 2.4;
    y.setLineDash([]);
    y.beginPath();
    y.arc(X(x), Y(yy), R, 0, Math.PI * 2);
    y.stroke();
    // its terminator (a crescent of hatching) and its orbit, dotted
    y.save();
    y.beginPath();
    y.arc(X(x), Y(yy), R, 0, Math.PI * 2);
    y.clip();
    y.lineWidth = 1.4;
    for (let s = -R; s < R; s += 6) {
      y.beginPath();
      y.moveTo(X(x) + s, Y(yy) - R);
      y.lineTo(X(x) + s + R * 0.6, Y(yy) + R);
      if (s > R * 0.1) y.stroke();
    }
    y.restore();
    y.setLineDash([6, 9]);
    y.lineWidth = 1.6;
    y.beginPath();
    y.ellipse(X(x) - R * 2.2, Y(yy) + R * 0.4, R * 3.4, R * 1.3, 0.25 + i * 0.4, 0, Math.PI * 2);
    y.stroke();
    y.setLineDash([]);
  });
  // the treaty line: a firm dotted line (alternating dash and dot, as old maps draw borders)
  const tr = layer(o2, 1);
  tr.strokeStyle = '#fff';
  tr.fillStyle = '#fff';
  tr.lineWidth = 5;
  tr.save();
  tr.beginPath();
  tr.rect(X(NEAT.x0), Y(NEAT.y1), (NEAT.x1 - NEAT.x0) * K, (NEAT.y1 - NEAT.y0) * K);
  tr.clip();
  tr.setLineDash([30, 12, 5, 12]);
  tr.beginPath();
  for (let th = TREATY_TH[0] - 0.05; th <= TREATY_TH[1] + 0.05; th += 0.004) {
    const R = wallR(th);
    tr.lineTo(X(WALL.o.x + Math.cos(th) * R), Y(WALL.o.y + Math.sin(th) * R));
  }
  tr.stroke();
  tr.setLineDash([]);
  tr.restore();
  const cw = layer(o2, 2);
  drawCustosWash(cw);
  const te = layer(o2, 3);
  te.strokeStyle = '#fff';
  te.fillStyle = '#fff';
  const tx = X(AT.terra.x);
  const ty = Y(AT.terra.y);
  const tR = 0.011 * K;
  te.lineWidth = 4;
  te.beginPath();
  te.arc(tx, ty, tR, 0, Math.PI * 2);
  te.moveTo(tx - tR, ty);
  te.lineTo(tx + tR, ty);
  te.moveTo(tx, ty - tR);
  te.lineTo(tx, ty + tR);
  te.stroke();
  // a fine ring of rays round it: where the wall began
  te.lineWidth = 1.6;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    te.beginPath();
    te.moveTo(tx + Math.cos(a) * tR * 1.6, ty + Math.sin(a) * tR * 1.6);
    te.lineTo(tx + Math.cos(a) * tR * (i % 2 ? 2.2 : 2.8), ty + Math.sin(a) * tR * (i % 2 ? 2.2 : 2.8));
    te.stroke();
  }
  drawFitted(te, fitText(te, E_BD.earth, { x: tx - 0.07 * K, y: ty + tR * 3.0, w: 0.14 * K, h: 0.03 * K }, { id: 'world/bd/terra', family: 'Fraunces', weight: 640, italic: true, maxSize: 70, minSize: 14, tracking: 0.25, upper: true, align: 'center', valign: 'middle', padding: 2 }));
  drawFitted(te, fitText(te, E_BD.earthSub, { x: tx - 0.09 * K, y: ty + tR * 3.0 + 0.036 * K, w: 0.18 * K, h: 0.024 * K }, { id: 'world/bd/terra-sub', family: 'Fraunces', weight: 420, italic: true, maxSize: 48, minSize: 12, align: 'center', valign: 'middle', padding: 1, maxLines: 1 }));
  // sweep 7: the gloss's second line (why "They'll know we didn't mean to"), the same italic, under the first
  const g2 = TERRA_GLOSS2;
  drawFitted(te, fitText(te, E_BD.earthSub2, { x: tx - g2.w * 0.5 * K, y: ty + tR * 3.0 + g2.dy * K, w: g2.w * K, h: 0.024 * K }, { id: 'world/bd/terra-sub2', family: 'Fraunces', weight: 420, italic: true, maxSize: 48, minSize: 12, align: 'center', valign: 'middle', padding: 1, maxLines: 1 }));
  const aux2 = packed(o2);
  // free the scratch canvas
  SCRATCH = null;
  return { aux1, aux2 };
}

/** a seal's face (round): theirs vermilion with the lantern, ours blue with a plain ring; the word beneath */
function sealCanvas(theirs: boolean) {
  const S = 512;
  const c = canvas(S, S, 'rgba(0,0,0,0)');
  c.clearRect(0, 0, S, S);
  const ink = theirs ? WD.vermilion : '#2F55B8';
  const cx = S / 2;
  const cy = S * 0.42;
  const R = S * 0.3;
  c.fillStyle = ink;
  c.beginPath();
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const rr = R * (1 + 0.03 * Math.sin(i * 1.7) * Math.cos(i * 0.6));
    c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  c.fill();
  c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = '#000';
  c.fillStyle = '#000';
  c.lineWidth = S * 0.018;
  c.beginPath();
  c.arc(cx, cy, R * 0.84, 0, Math.PI * 2);
  c.stroke();
  if (theirs) {
    c.save();
    c.translate(cx + R * 0.1, cy - R * 0.05);
    c.scale(R * 0.8, -R * 0.8);
    c.lineWidth = 0.07;
    c.stroke(crookPath());
    c.fill(lanternPath(), 'evenodd');
    c.restore();
  } else {
    c.lineWidth = S * 0.05;
    c.beginPath();
    c.arc(cx, cy, R * 0.42, 0, Math.PI * 2);
    c.stroke();
  }
  // worn ink: specks where the seal didn't take
  const r = rng(theirs ? 5 : 6);
  for (let i = 0; i < 140; i++) {
    c.beginPath();
    c.arc(cx + (r() - 0.5) * R * 2, cy + (r() - 0.5) * R * 2, r() * 3 + 0.5, 0, Math.PI * 2);
    c.fill();
  }
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = PAPER_INK;
  drawFitted(c, fitText(c, theirs ? E_BD.sealTheirs : E_BD.sealOurs, { x: S * 0.15, y: S * 0.76, w: S * 0.7, h: S * 0.18 }, { id: 'world/bd/seal-word', family: 'Fraunces', weight: 480, italic: true, maxSize: 90, minSize: 14, align: 'center', valign: 'middle', padding: 2 }));
  const t = new THREE.CanvasTexture(c.canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * B5's closed cover, bound as a real atlas: dark goatskin (the morocco grain is drawn in the shader, so it holds at
 * any distance), gold-tooled fillets, corner stars and the title, and inside them a blind-tooled border (the hot
 * tool pressed with no gold: two fillet pairs with a lozenge roll between them). Design units: the canvas is
 * W x H at `res` px each. `press` is how deep the tools sank (world units); `grain`/`cell` the grain's relief and
 * pebble size (world units). The gold is a metal: it shows the lamp (a glint that slides along the rules as the
 * cover lands and its tooled walls turn to the lamp), not a flat yellow.
 */
const COVER = {
  W: 1100,
  H: 1400,
  res: 1.5,
  /** gold fillets: [inset, line width] */
  gilt: [
    [60, 6],
    [84, 2.5],
  ] as [number, number][],
  /** blind fillets: [inset, line width]; the lozenge roll runs at `roll` with lozenges [length, width] every `pitch` */
  blind: [
    [114, 2.2],
    [120, 1.4],
    [162, 1.4],
    [168, 2.2],
  ] as [number, number][],
  roll: 141,
  lozenge: [24, 10] as [number, number],
  pitch: 30,
  press: 0.011,
  grain: 0.0024,
  cell: 0.05,
  /** the gold leaf's colour (display) */
  gold: '#D9A848',
};

/** the cover's dyed skin: a slow mottle, and the dye worn paler where hands rub the edges and corners */
function coverCanvas() {
  const { W, H, res } = COVER;
  const c = canvas(Math.round(W * res), Math.round(H * res), '#43200F');
  c.scale(res, res);
  const r = rng(91);
  for (let i = 0; i < 150; i++) {
    const x = r() * W;
    const y = r() * H;
    const rad = 60 + r() * 220;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < 0.55 ? `rgba(16,7,4,${0.08 + r() * 0.1})` : `rgba(98,54,33,${0.06 + r() * 0.09})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const RUB = 'rgba(122,82,58,';
  for (const [x0, y0, x1, y1] of [
    [0, 0, 0, 46],
    [0, H, 0, H - 46],
    [0, 0, 46, 0],
    [W, 0, W - 46, 0],
  ]) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, RUB + '0.3)');
    g.addColorStop(1, RUB + '0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  for (const [x, y] of [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ]) {
    const g = c.createRadialGradient(x, y, 0, x, y, 110);
    g.addColorStop(0, RUB + '0.42)');
    g.addColorStop(1, RUB + '0)');
    c.fillStyle = g;
    c.fillRect(x - 110, y - 110, 220, 220);
  }
  // scuffs near the edges
  for (let i = 0; i < 500; i++) {
    const side = Math.floor(r() * 4);
    const d = Math.pow(r(), 2) * 60;
    const a = r();
    const x = side === 0 ? d : side === 1 ? W - d : a * W;
    const y = side === 2 ? d : side === 3 ? H - d : a * H;
    c.fillStyle = RUB + (0.05 + r() * 0.1) + ')';
    c.beginPath();
    c.ellipse(x, y, 2 + r() * 9, 1 + r() * 3, r() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  const t = new THREE.CanvasTexture(c.canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the tooling as data: R the gold leaf, B the blind tooling, G how far the tools pressed in (blurred: a groove's walls) */
function coverTools() {
  const { W, H, res } = COVER;
  const w = Math.round(W * res);
  const h = Math.round(H * res);
  const out = canvas(w, h, '#000');
  out.scale(res, res);
  const title = fitText(out, E_BD.cover, { x: 150, y: H * 0.3, w: W - 300, h: H * 0.2 }, { id: 'world/bd/cover', family: 'Fraunces', weight: 700, maxSize: 130, minSize: 24, tracking: 0.12, upper: true, align: 'center', valign: 'middle', padding: 4, maxLines: 2 });
  const gilt = (g: C2, ink: string) => {
    g.strokeStyle = ink;
    for (const [d, lw] of COVER.gilt) {
      g.lineWidth = lw;
      g.strokeRect(d, d, W - 2 * d, H - 2 * d);
    }
    // corner fleurons: small eight-point stars; the great star under the title
    for (const [x, y] of [
      [84, 84],
      [W - 84, 84],
      [84, H - 84],
      [W - 84, H - 84],
    ]) starGlyph(g, x, y, 1, ink, 1.6);
    starGlyph(g, W / 2, H * 0.62, 1, ink, 3);
    g.fillStyle = ink;
    drawFitted(g, title);
  };
  const blind = (g: C2, ink: string) => {
    g.strokeStyle = ink;
    g.fillStyle = ink;
    for (const [d, lw] of COVER.blind) {
      g.lineWidth = lw;
      g.strokeRect(d, d, W - 2 * d, H - 2 * d);
    }
    const R = COVER.roll;
    const [ll, lw] = COVER.lozenge;
    const lozenge = (x: number, y: number, along: 'x' | 'y') => {
      const a = ll / 2;
      const b = lw / 2;
      g.beginPath();
      if (along === 'x') {
        g.moveTo(x - a, y);
        g.lineTo(x, y - b);
        g.lineTo(x + a, y);
        g.lineTo(x, y + b);
      } else {
        g.moveTo(x, y - a);
        g.lineTo(x + b, y);
        g.lineTo(x, y + a);
        g.lineTo(x - b, y);
      }
      g.closePath();
      g.fill();
    };
    const dot = (x: number, y: number, rr: number) => {
      g.beginPath();
      g.arc(x, y, rr, 0, Math.PI * 2);
      g.fill();
    };
    for (const [len, along] of [
      [W - 2 * R, 'x'],
      [H - 2 * R, 'y'],
    ] as [number, 'x' | 'y'][]) {
      const n = Math.max(1, Math.round(len / COVER.pitch));
      const step = len / n;
      for (let i = 0; i < n; i++) {
        const s = R + step * (i + 0.5);
        for (const o of [R, along === 'x' ? H - R : W - R]) {
          if (along === 'x') lozenge(s, o, 'x');
          else lozenge(o, s, 'y');
          if (i > 0) {
            const sd = R + step * i;
            if (along === 'x') dot(sd, o, 1.8);
            else dot(o, sd, 1.8);
          }
        }
      }
    }
    // the corners of the roll: a small four-petal rosette
    for (const [x, y] of [
      [R, R],
      [W - R, R],
      [R, H - R],
      [W - R, H - R],
    ]) {
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(x + Math.cos((k * Math.PI) / 2) * 7, y + Math.sin((k * Math.PI) / 2) * 7, 7, 3.4, (k * Math.PI) / 2, 0, Math.PI * 2);
        g.fill();
      }
      dot(x, y, 2.6);
    }
  };
  out.globalCompositeOperation = 'lighter';
  gilt(out, '#ff0000');
  blind(out, '#0000ff');
  const p = canvas(w, h, '#000');
  p.scale(res, res);
  p.globalCompositeOperation = 'lighter';
  gilt(p, '#00ff00');
  blind(p, '#00b000');
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.filter = `blur(${(1.4 * res).toFixed(2)}px)`;
  out.drawImage(p.canvas, 0, 0);
  out.filter = 'none';
  const t = new THREE.CanvasTexture(out.canvas);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- the book
export class Atlas {
  readonly group = new THREE.Group();
  /** the right half (page, block, board): swings over the gutter to close the book */
  readonly right = new THREE.Group();
  private pageMat: THREE.ShaderMaterial[] = [];
  private flatMats: THREE.ShaderMaterial[] = [];
  private seals: THREE.Mesh[] = [];
  private cover?: THREE.Mesh;
  private built = false;

  /** the world point on the open page at plate coordinates P */
  at(px: number, py: number, lift = 0) {
    const x = px * 10 - 8;
    const z = 5 - py * 10;
    return new THREE.Vector3(x, BASE + pageC(Math.abs(x)) + lift, z);
  }

  async build() {
    if (this.built) return;
    this.built = true;
    const t0 = performance.now();
    const stars = makeStars();
    const plate = drawPlate(stars);
    const t1 = performance.now();
    const plateTex = new THREE.CanvasTexture(plate.canvas);
    plateTex.colorSpace = THREE.NoColorSpace;
    plateTex.anisotropy = 8;
    plateTex.generateMipmaps = true;
    plateTex.minFilter = THREE.LinearMipmapLinearFilter;
    const { aux1, aux2 } = drawOverlays(stars);
    console.warn(`[bd-atlas] plate ${Math.round(t1 - t0)} ms, overlays ${Math.round(performance.now() - t1)} ms`);
    const common = {
      uPlate: { value: plateTex },
      uAux1: { value: aux1 },
      uAux2: { value: aux2 },
      uPaperTex: { value: paperTexture() },
      uSheet: PRINT_SHARED.uSheet,
      uWallO: { value: WALL.o.clone() },
      uWallR: { value: WALL.r },
      uFront: { value: 0 },
      uLetter: { value: 0 },
      uTerra: { value: 0 },
      uYoung: { value: 0 },
      uTreaty: { value: 0 },
      uCustos: { value: 0 },
      uTime: { value: 0 },
      uGlow: { value: 1 },
      uFlareW: { value: 0.09 },
      uTreatyTh: { value: new THREE.Vector2(...TREATY_TH) },
      uNeat: { value: new THREE.Vector4(NEAT.x0, NEAT.x1, NEAT.y0, NEAT.y1) },
      uInk: { value: v3('#0C1020') },
      uInkWet: { value: v3('#070910') },
      uPale: { value: v3('#E9E0C8') },
      uRose: { value: v3(WD.rose) },
      uGold: { value: v3('#E2B85A') },
      uCher: { value: new THREE.Vector3(...hdrV(WD.cherenkov)) },
      uEarth: { value: v3('#9DBBFF') },
    };
    const mkPage = (side: -1 | 1, baseY: number) => {
      const geo = new THREE.PlaneGeometry(8, 10, 200, 2);
      geo.rotateX(-Math.PI / 2);
      geo.translate(side * 4, 0, 0);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 8) / 16, (5 - pos.getZ(i)) / 10);
      const m = new THREE.ShaderMaterial({ uniforms: { ...common, ...LIGHT_U, uFlat: { value: 0 }, uBaseY: { value: baseY } }, vertexShader: PAGE_VERT, fragmentShader: PAGE_FRAG });
      this.pageMat.push(m);
      return new THREE.Mesh(geo, m);
    };
    // left half: board, block, page (static)
    this.group.add(this.board(-1, 0), this.block(-1, BOOK.cover), mkPage(-1, BASE));
    // right half: everything relative to the pivot (the gutter at the left page's height)
    this.right.position.set(0, BASE, 0);
    const rb = this.board(1, -BASE);
    const rbl = this.block(1, BOOK.cover - BASE);
    const rp = mkPage(1, 0);
    this.right.add(rb, rbl, rp);
    // the cover's outer face (the underside while open): seen when the book is shut
    const cover = new THREE.Mesh(
      new THREE.PlaneGeometry(8 + BOOK.overhang, 10 + BOOK.overhang * 2),
      litMaterial(
        /* glsl */ `
        uniform sampler2D uMap, uTool;
        uniform vec3 uTx, uTy, uGilt;
        uniform vec2 uSize, uTexel;
        uniform float uPress, uGrainA, uCell;
        vec2 cvHash(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        // crushed morocco: pebbles creased at their walls, the creases wandering; 0 in a crease, 1 on a crown
        float morocco(vec2 p){
          p += 0.45 * vec2(wdNoise(p * 0.35), wdNoise(p * 0.35 + 9.1));
          vec2 i = floor(p), f = fract(p);
          float d1 = 9.0, d2 = 9.0;
          for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){
            vec2 g = vec2(float(x), float(y));
            vec2 r = g + 0.15 + 0.7 * cvHash(i + g) - f;
            float d = dot(r, r);
            if(d < d1){ d2 = d1; d1 = d; } else if(d < d2){ d2 = d; }
          }
          float e = clamp((sqrt(d2) - sqrt(d1)) / 0.5, 0.0, 1.0);
          return 1.0 - (1.0 - e) * (1.0 - e);
        }
        float leatherH(vec2 q){
          vec2 p = q / uCell * vec2(0.8, 1.15);
          return (morocco(p) + 0.35 * morocco(p * 2.3 + 31.7)) / 1.35;
        }
        void main(){
          vec2 q = vUv * uSize;
          vec4 tl = texture2D(uTool, vUv);
          float gilt = tl.r, blind = tl.b, press = tl.g;
          // the grain: pressed flat under the tools, and faded where a pixel covers half a pebble (no shimmer in the wide)
          float fp = length(fwidth(q));
          float vis = smoothstep(uCell * 0.6, uCell * 0.22, fp);
          float gA = uGrainA * vis * (1.0 - press);
          float e = uCell * 0.12;
          float h0 = leatherH(q);
          vec2 dg = vec2(leatherH(q + vec2(e, 0.0)) - h0, leatherH(q + vec2(0.0, e)) - h0) / e * gA;
          // the tooling's walls
          vec2 o = uTexel * 1.5;
          float px = texture2D(uTool, vUv + vec2(o.x, 0.0)).g - texture2D(uTool, vUv - vec2(o.x, 0.0)).g;
          float py = texture2D(uTool, vUv + vec2(0.0, o.y)).g - texture2D(uTool, vUv - vec2(0.0, o.y)).g;
          dg -= uPress * vec2(px / (2.0 * o.x * uSize.x), py / (2.0 * o.y * uSize.y));
          vec3 N = normalize(vN);
          vec3 n = normalize(N - dg.x * uTx - dg.y * uTy);
          vec3 l = normalize(uLamp - vWorld);
          vec3 v = normalize(cameraPosition - vWorld);
          float ndh = max(dot(n, normalize(l + v)), 0.0);
          // the skin: the creases darker, the pebbles' crowns a touch lighter; the hot blind tool burnishes it darker
          vec3 c = texture2D(uMap, vUv).rgb;
          c *= mix(1.0, mix(0.78, 1.05, h0), vis * (1.0 - press));
          c *= mix(1.0, 0.5, blind);
          // gold leaf: a metal, so dull where it mirrors the dark room; a faint leaf texture, a few spots where it didn't take
          float leaf = 0.82 + 0.18 * wdNoise(q * 45.0);
          float g = gilt * (1.0 - 0.45 * smoothstep(0.86, 0.95, wdNoise(q * 22.0 + 3.0)));
          vec3 base = mix(c, uGilt * (0.4 + 0.14 * leaf), g);
          vec3 lit = lampLight(vWorld, n);
          vec3 outc = wdToHDR(clamp(base * lit, 0.0, 1.0));
          // the lamp in the gold: a tight glint and a broader warm sheen; on the skin a soft low sheen on the crowns,
          // a little brighter on the burnished blind lines
          float glint = pow(ndh, 150.0) * 2.2 + pow(ndh, 28.0) * 0.38;
          float sheen = pow(ndh, 16.0) * 0.035 * (0.35 + 0.65 * mix(0.7, h0, vis)) + pow(ndh, 60.0) * 0.025 * blind;
          float facing = smoothstep(0.0, 0.2, dot(N, l));
          outc += uLampCol * uLampI * facing * (uGilt * glint * leaf * g + vec3(sheen) * (1.0 - g));
          gl_FragColor = vec4(outc, 1.0);
        }
`,
        {
          uMap: { value: coverCanvas() },
          uTool: { value: coverTools() },
          uTx: { value: new THREE.Vector3(1, 0, 0) },
          uTy: { value: new THREE.Vector3(0, 0, -1) },
          uGilt: { value: v3(COVER.gold) },
          uSize: { value: new THREE.Vector2(8 + BOOK.overhang, 10 + BOOK.overhang * 2) },
          uTexel: { value: new THREE.Vector2(1 / Math.round(COVER.W * COVER.res), 1 / Math.round(COVER.H * COVER.res)) },
          uPress: { value: COVER.press },
          uGrainA: { value: COVER.grain },
          uCell: { value: COVER.cell },
          uFlat: { value: 0 },
          uBaseY: { value: 0 },
        },
      ),
    );
    // underside (normal −y), laid out so the title reads correctly once the half has swung over
    cover.rotation.x = Math.PI / 2;
    cover.rotation.z = Math.PI;
    cover.position.set((8 + BOOK.overhang) / 2, -BASE - 0.002, 0);
    this.flatMats.push(cover.material as THREE.ShaderMaterial);
    this.right.add(cover);
    this.cover = cover;
    // the seals (theirs outside the line, ours inside it), on the right page
    for (const theirs of [true, false]) {
      const th = AT.sealTh + (theirs ? -0.07 : 0.07);
      const a = theirs ? 1.13 : 0.87;
      const R = wallR(th) * a;
      const p = { x: WALL.o.x + Math.cos(th) * R, y: WALL.o.y + Math.sin(th) * R };
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(SEAL_SIZE, SEAL_SIZE),
        litMaterial(
          /* glsl */ `
          uniform sampler2D uMap; uniform float uReveal;
          void main(){
            vec4 c = texture2D(uMap, vUv);
            if(c.a < 0.02) discard;
            vec3 lit = lampLight(vWorld, normalize(vN));
            gl_FragColor = vec4(wdToHDR(clamp(c.rgb * lit, 0.0, 1.0)), 1.0);
            if(uReveal < 0.01) discard;
          }`,
          { uMap: { value: sealCanvas(theirs) }, uReveal: { value: 0 }, uFlat: { value: 0 }, uBaseY: { value: 0 } },
        ),
      );
      const w = this.at(p.x, p.y, 0.012);
      m.position.set(w.x, w.y - BASE, w.z);
      m.rotation.x = -Math.PI / 2;
      const slope = 0.6 / 1.1 * Math.exp(-w.x / 1.1) - 0.025;
      m.rotation.y = -Math.atan(slope);
      m.userData.base = m.position.clone();
      this.seals.push(m);
      this.right.add(m);
    }
    this.group.add(this.right);
    // the desk
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      litMaterial(
        /* glsl */ `
        void main(){
          vec2 p = vWorld.xz;
          float plank = floor((p.x + 200.0) / 7.0);
          float gr = wdGrain(vec2(p.x * 0.9 + plank * 13.1, p.y * 0.25 + plank * 3.7), 1.6, 1.5708);
          vec3 c = mix(vec3(0.17, 0.1, 0.06), vec3(0.26, 0.16, 0.09), 0.5 + 0.5 * gr);
          c *= 0.85 + 0.3 * wdNoise(vec2(plank, 1.0) * 3.1);
          float seam = smoothstep(0.03, 0.0, abs(fract((p.x + 200.0) / 7.0) - 0.5) - 0.48);
          c *= 1.0 - 0.6 * seam;
          // the book's soft contact shadow
          vec2 q = abs(p) - vec2(8.2, 5.2);
          float dbox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
          c *= 0.35 + 0.65 * smoothstep(-0.2, 1.6, dbox);
          vec3 lit = lampLight(vWorld, vec3(0.0, 1.0, 0.0));
          gl_FragColor = vec4(wdToHDR(clamp(c * lit, 0.0, 1.0)), 1.0);
        }`,
        { uFlat: { value: 0 }, uBaseY: { value: 0 } },
      ),
    );
    desk.rotation.x = -Math.PI / 2;
    desk.position.y = -0.001;
    this.group.add(desk);
  }

  /** a leather board (open: lying flat at y0 .. y0 + cover) */
  private board(side: -1 | 1, y0: number) {
    const w = 8 + BOOK.overhang;
    const geo = new THREE.BoxGeometry(w, BOOK.cover, 10 + BOOK.overhang * 2);
    geo.translate((side * w) / 2, y0 + BOOK.cover / 2, 0);
    const m = litMaterial(
      /* glsl */ `
      void main(){
        vec3 c = vec3(0.23, 0.12, 0.08) * (0.85 + 0.3 * wdNoise(vWorld.xz * 6.0));
        vec3 lit = lampLight(vWorld, normalize(vN));
        gl_FragColor = vec4(wdToHDR(clamp(c * lit, 0.0, 1.0)), 1.0);
      }`,
      { uFlat: { value: 0 }, uBaseY: { value: 0 } },
    );
    this.flatMats.push(m);
    return new THREE.Mesh(geo, m);
  }

  /** a page block (the stacked leaves' edges), its top following the page's curve */
  private block(side: -1 | 1, y0: number) {
    const N = 120;
    const pos: number[] = [];
    const top: number[] = [];
    const nrm: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[], n: number[], ta: number[]) => {
      const i = pos.length / 3;
      for (const [k, p] of [a, b, c, d].entries()) {
        pos.push(p[0], p[1], p[2]);
        top.push(ta[k]);
        nrm.push(...n);
        uvs.push(k === 0 || k === 3 ? 0 : 1, k < 2 ? 0 : 1);
      }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    // fore-edge (outer side) and head/tail (top and bottom edges), strip by strip along x
    const ox = side * 8;
    const yb = y0;
    const yt = 0;
    quad([ox, yb, 5], [ox, yb, -5], [ox, yt, -5], [ox, yt, 5], [side, 0, 0], [0, 0, 1, 1]);
    for (let i = 0; i < N; i++) {
      const x0 = (side * 8 * i) / N;
      const x1 = (side * 8 * (i + 1)) / N;
      quad([x0, yb, 5], [x1, yb, 5], [x1, yt, 5], [x0, yt, 5], [0, 0, 1], [0, 0, 1, 1]);
      quad([x1, yb, -5], [x0, yb, -5], [x0, yt, -5], [x1, yt, -5], [0, 0, -1], [0, 0, 1, 1]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const m = litMaterial(
      /* glsl */ `
      void main(){
        // the leaves' edges: fine lines, slightly gilt-toned at the head
        float lines = 0.9 + 0.1 * sin(vWorld.y * 900.0 + wdNoise(vWorld.xz * 3.0) * 6.0);
        vec3 c = vec3(0.86, 0.8, 0.68) * lines;
        vec3 lit = lampLight(vWorld, normalize(vN));
        gl_FragColor = vec4(wdToHDR(clamp(c * lit, 0.0, 1.0)), 1.0);
      }`,
      { uFlat: { value: 0 }, uBaseY: { value: side > 0 ? 0 : BASE } },
      { curve: true },
    );
    m.side = THREE.DoubleSide;
    this.flatMats.push(m);
    return new THREE.Mesh(geo, m);
  }

  update(s: AtlasState) {
    if (!this.built) return;
    const flat = smoothstep01(s.close / 0.35);
    for (const m of this.pageMat) {
      const u = m.uniforms;
      u.uFront.value = s.front;
      u.uLetter.value = s.letter;
      u.uTerra.value = s.terra;
      u.uYoung.value = s.young;
      u.uTreaty.value = s.treaty;
      u.uCustos.value = s.custos;
      u.uTime.value = s.t;
      u.uGlow.value = s.glow;
      u.uFlat.value = flat;
    }
    for (const m of this.flatMats) if (m.uniforms.uFlat) m.uniforms.uFlat.value = flat;
    LIGHT_U.uLampI.value = s.lamp;
    // the right half swings over the gutter (after the pages relax flat)
    const k = smoothstep01((s.close - 0.15) / 0.85);
    this.right.rotation.z = Math.PI * k;
    // the cover's grain and tooling are bumps on its plane: its uv axes in the world, for the lit normal
    if (this.cover) {
      const u = (this.cover.material as THREE.ShaderMaterial).uniforms;
      this.cover.updateWorldMatrix(true, false);
      this.cover.matrixWorld.extractBasis(u.uTx.value, u.uTy.value, _tz);
      u.uTx.value.normalize();
      u.uTy.value.normalize();
    }
    this.seals.forEach((m, i) => {
      const r = s.seals[i];
      (m.material as THREE.ShaderMaterial).uniforms.uReveal.value = r;
      m.visible = r > 0.01;
      // the stamp comes down: a touch large, then pressed home
      const sc = r <= 0 ? 0 : 1 + 0.35 * (1 - smoothstep01(r));
      m.scale.setScalar(sc);
      // the page relaxes flat as the book closes: the seal follows it down
      const b = m.userData.base as THREE.Vector3;
      m.position.set(b.x, b.y - (pageC(Math.abs(b.x)) * flat), b.z);
    });
  }
}

const _tz = new THREE.Vector3();

const smoothstep01 = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** display hex → HDR linear (machine light, added after the print colour) */
function hdrV(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r * 2.2, c.g * 2.2, c.b * 2.2];
}
