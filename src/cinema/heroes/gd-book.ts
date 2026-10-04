import * as THREE from 'three';
import type { Cinema } from '../cinema.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { fitText, drawFitted, type FitOptions, type FitBox } from '../kit/fit.ts';
import { clamp01, noise1 } from '../kit/anim.ts';
import { GD } from '../songs/gold/palette.ts';

/**
 * THE BOOK (No. 15 "Lead Into Gold", builder A; docs/storyboard-15.md › The look). A hand-coloured engraved
 * treatise of about 1617, open on an oak reading desk by candle and window light. Everyone builds on it:
 * its laid paper, its ink, its hand-colour washes, its movable parts and its light are the film's medium.
 *
 *   import { GdBook, INKC } from '../../../heroes/gd-book.ts';
 *   const book = await GdBook.create(ctx.cin, { at: 0.4 });     // in setup(); `at` = how far through the book (0..1)
 *   ctx.group.add(book.group);
 *   const s = book.spread('king');                               // a named spread: s.left, s.right (GdPage)
 *   s.right.draw((c, S) => { c.fillStyle = INKC.black; c.fillRect(S.x(-5), S.y(5), S.s(10), S.s(0.1)); });
 *   s.right.paint((c, S) => { c.fillStyle = GD.vermilion; ... });     // hand-colour washes
 *   s.right.plate({ x0: -8, y0: -6, x1: 8, y1: 10 });                // a plate mark (pressed bevel, wiped tone)
 *   s.right.text('PLATE XIIII', { x: -8, y: 12, w: 16, h: 1.2 }, { caps: true });
 *   book.schedule([{ t: 0, show: 'title' }, { t: T.king, show: 'king', dur: 0.9 }]);   // page turns, by song time
 *   update(ctx, sub) → book.update(sub.t, { morning: 0, candle: 1 });
 *   const f = book.framing('right', ctx.cin.portrait);  ctx.cin.shot(f.pos, f.target, { fov: f.fov, aperture: 0.06 });
 *
 * UNITS AND FRAMES. Centimetres. World (book.group): the desk top is y = 0; the book lies open centred on the
 * origin, its gutter (spine) along the z axis; the reader sits at +z, so a page's head (top) is toward −z; the
 * left page is x < 0, the right page x > 0. PAGE-LOCAL (every page call): origin at the page's centre, x to the
 * reader's right, y up the page (toward its head), z out of the paper; a page is BOOK_SIZE.pageW × pageH
 * (22 × 32 cm, a small folio). The left page's gutter is its x = +11, the right page's x = −11. Pages curve
 * down into the gutter as a real open book does (book.point follows the curve).
 *
 * PAGES. book.spread(name) → { left, right } (GdPage). A GdPage has two canvases at page resolution:
 *   page.draw((c, S) => …)    THE INK (printed or engraved): an opaque black canvas composited 'lighter';
 *       draw with INKC.black ('#ff0000' = warm black ink), INKC.red ('#00ff00' = rubric red ink), INKC.gold
 *       ('#0000ff' = gold leaf: metallic, catches the candle), or INKC.all for black over everything. To clear
 *       ink, fill '#000' with c.globalCompositeOperation = 'source-over'. S.x(cm), S.y(cm) → px (y flips),
 *       S.s(cm) → px length, S.px = px per cm.
 *   page.paint((c, S) => …)   THE HAND-COLOUR: transparent watercolour, composited 'multiply' (overlaps
 *       darken like glazes); paint in real pigment colours (GD.vermilion, GD.verdigris, GD.ochre, GD.azurite)
 *       with globalAlpha for strength. The shader pools pigment at each wash's edges, granulates it, and lets it
 *       stray a hair past the lines. A wash never hides the ink (ink is laid over it).
 *   page.plate(rect)          a plate mark: the bevelled rectangle a copperplate presses into the paper, with
 *       the wiped plate tone inside it and the paper pressed smooth (raking light shows it). Up to 6 a page.
 *   page.text(str, box, o)    set type in the book's letterpress (Fraunces), laid out with kit/fit (never a fixed
 *       size). box in page cm {x, y (top), w, h}. o = { caps (spaced roman capitals), italic, size (max cap cm),
 *       align, ink ('black' | 'red'), weight, lines (max), id (QA name), tracking }.
 *   page.commit()             call after drawing in prepare() (setup drawing needs no commit).
 *   page.mount(x, y, z?)      → THREE.Group riding the page at page-local (x, y): x/y along the page, z out of it.
 *       Movable parts and 3D props go here; they follow the page's curve and ride its leaf through a page turn.
 *   page.point(x, y, z?)      → world point (where the page lies now; for look-at targets).
 *
 * PAGE TURNS. book.schedule(steps): steps = [{ t, show, dur? }] in song seconds, sorted. At t the spread
 * `show` begins; with dur > 0 a single leaf turns over (forward if `show` was made after the shown spread,
 * backward if before) from t to t + dur, bending as paper does (its free corner lags), casting its shadow.
 * Pure function of time. book.shown(t) → { from, to, u } for the caller's own timing.
 *
 * MATERIALS (for every builder; all share the book's light, cast and take shadows):
 *   gdPaperMaterial(o)        laid paper (chain and laid lines in raking light, fibre, formation, foxing, thumb
 *       soil, aged edges, a deckled fore-edge, cockle) with optional ink/wash textures and plate marks; o =
 *       { size: [w, h] cm, ink?, wash?, seed?, fore? (+1/−1: which x edge is the fore-edge; 0 none), age? (0..1),
 *       deckle? (cm), alphaCut? (a texture whose alpha cuts the paper's outline) }. Paper coords come from uv × size.
 *   gdInkMaterial(o)          ENGRAVED INK FOR 3D MESHES: the mesh drawn as a copperplate engraving on the book's
 *       own paper: burin lines that follow form (o.lines: 'uv' along uv.y, crossing along uv.x | 'axis' slices
 *       along o.axis in object space | 'contour' iso-height lines), swelling where the engraver's light (o.key,
 *       world dir) turns away, a crossing family in shadow, a third in the deepest; highlights left as paper; an
 *       optional hand-colour wash (o.wash colour, o.washK 0..1) pooling at the silhouette and straying. o.mode:
 *       'print' = shaded as if printed flat on the page under it (page light, the engraving carries the form)
 *       | 'form' = lit with its own normals (a paper part standing up). o.freq [primary, crossing] lines per unit.
 *   gdKeyline(geometry, width) → a back-face hull mesh: the engraver's keyline round a silhouette (width in cm).
 *   book.engrave(mesh | group, o?) applies gdInkMaterial + keylines + shadows to every mesh inside.
 *   book.adopt(obj)            your own Standard/Physical materials: explicit envMap (low), shadows on.
 *
 * MOVABLE PARTS (real devices of 16th–17th-century books; they move only as paper moves). Each takes a page and
 * page-local placement, draws its own faces with the same (c, S) API (its own small canvases), and returns
 * { group, set(…) } that the caller drives per sub-frame from song time:
 *   book.volvelle(page, { x, y, r, draw, paint?, back?, under? }) → v.set(angleRad)   a paper disc turning on a
 *       knotted thread through the page; `under(c, S)` draws the page beneath it (ink).
 *   book.flap(page, { x, y, w, h, hinge: 'top'|'bottom'|'left'|'right', draw, paint?, back? }) → f.set(open 0..1)
 *       paper glued along one edge, lifting with a curl; the page beneath shows when it opens.
 *   book.pullTab(page, { x, y, w, len, dir: [dx, dy], travel, draw, paint? }) → p.set(u 0..1)   a strip through
 *       two slits; it slides `travel` cm along dir.
 *   book.fold(page, { x, y, w, h, draw, paint?, cut? }) → f.set(raise 0..1)   a cut-out standing up off the page on
 *       its fold (a figure, a house): flat at 0, upright at 1. `cut(c, S)` paints its outline (alpha) — the
 *       ink draw's own shapes are used if omitted.
 *
 * THE LIGHT RIG (book.light; book.update drives it): a candle in a brass chamberstick low at the left (the key,
 * raking across the paper; it flickers), cool window light from the upper right (fill), a dim room. update's
 * o.morning (0..1) grows the window into morning (the bridge, gd-d); o.candle (0..1) its level; candleOut(t0)
 * → a 0..1 level for a candle snuffed at t0 (flame gutters, smoke). bookGrade(cin.grade, k) sets the warm
 * book grade.
 *
 * FRAMINGS. book.framing(name, portrait, o?) → { pos, target, fov, focus } (world) for 'spread' | 'left' |
 * 'right' | 'gutter' | 'plate' (o.page, o.x, o.y, o.size: a macro on a page region) | 'raking' (low across the
 * right page, to show the plate marks) | 'desk' (wide, with the candle) | 'cover' (the closed book).
 * book.anchor(name) → world points: 'left', 'right', 'gutter', 'candle'.
 *
 * Owner: builder A (gd-a). The API only grows; tell the director when it changes.
 */

// ---------------------------------------------------------------- dimensions (cm)
export const BOOK_SIZE = {
  pageW: 22,
  pageH: 32,
  /** the boards' overhang beyond the pages */
  square: 0.45,
  boardT: 0.42,
  /** the whole text block's thickness */
  blockT: 3.6,
  /** canvas px per cm for a page's ink; washes are a quarter of that */
  px: 88,
};
const W = BOOK_SIZE.pageW;
const H = BOOK_SIZE.pageH;

/** ink channels for page.draw: R = warm black ink, G = rubric red, B = gold leaf (composited 'lighter') */
export const INKC = { black: '#ff0000', red: '#00ff00', gold: '#0000ff', all: '#ffffff' };

/** the book's printed colours (linear-ish albedos used in the shaders) */
const INK_RGB = [0.028, 0.022, 0.018];
const RED_RGB = [0.52, 0.09, 0.045];
const GOLD_RGB = [1.0, 0.74, 0.32];

// ---------------------------------------------------------------- deterministic helpers (canvas side)
export const h2 = (x: number, y: number, s = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
export function vnoise2(x: number, y: number, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), c = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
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
/** the faces the book prints with (once; await before drawing type in setup) */
export function bookFontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['400 40px "Fraunces"', '500 40px "Fraunces"', '600 40px "Fraunces"', '700 40px "Fraunces"', '900 40px "Fraunces"', 'italic 400 40px "Fraunces"', 'italic 600 40px "Fraunces"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return fontsP;
}

/** a page-cm → canvas-px mapping (y flips: canvas y grows down) */
export interface Scale {
  x(cm: number): number;
  y(cm: number): number;
  s(cm: number): number;
  px: number;
  /** the drawing's size in cm */
  w: number;
  h: number;
}
export function scaleFor(w: number, h: number, px: number): Scale {
  return { x: (x) => (x + w / 2) * px, y: (y) => (h / 2 - y) * px, s: (cm) => cm * px, px, w, h };
}

// ---------------------------------------------------------------- shaders: the paper
/** the shared paper GLSL (laid paper albedo and relief); any builder may include it in their own shaders */
export const GD_PAPER_GLSL = /* glsl */ `
  ${NOISE}
  uniform vec2 uGdSize;
  uniform float uGdSeed;
  uniform float uGdFore;
  uniform float uGdAge;
  uniform float uGdDeckle;
  uniform vec4 uGdPlates[6];
  uniform float uGdPlateN;
  float gdLine(float f, float w, float aa){
    float x = abs(fract(f) - 0.5);
    return 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
  }
  // signed distance to a rect (cm; negative inside)
  float gdRectSD(vec2 p, vec4 r){
    vec2 c = 0.5 * (r.xy + r.zw), hs = 0.5 * abs(r.zw - r.xy);
    vec2 q = abs(p - c) - hs;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  }
  // how much of each plate mark: x = inside (0..1), y = bevel ramp, z = the plate's own printed edge line
  vec3 gdPlate(vec2 p){
    vec3 o = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      if (float(i) >= uGdPlateN) break;
      float sd = gdRectSD(p, uGdPlates[i]);
      o.x = max(o.x, 1.0 - smoothstep(-0.16, 0.0, sd));
      o.y = max(o.y, exp(-pow((sd + 0.07) / 0.07, 2.0)));
      o.z = max(o.z, exp(-pow((sd + 0.015) / 0.018, 2.0)));
    }
    return o;
  }
  // relief (cm): laid and chain lines, fibre, cockle, the plate mark's bevel (pressed in)
  float gdHeight(vec2 p, float aa){
    vec3 pl = gdPlate(p);
    float flatK = 1.0 - 0.65 * pl.x;
    // laid lines: across the page (along x), ~9 a cm, wobbling a little
    float ly = p.y * 9.2 + 0.25 * vnoise(vec3(p * vec2(0.6, 3.0), uGdSeed));
    float laid = 0.5 + 0.5 * cos(6.2832 * ly);
    laid = laid * laid * (1.0 - smoothstep(0.25, 0.6, aa * 9.2));
    // chain lines: down the page (along y), every ~2.5 cm
    float cx = p.x / 2.5 + 0.18 * vnoise(vec3(p.y * 0.12, 3.0, uGdSeed)) + 0.37;
    float chain = exp(-pow((fract(cx) - 0.5) * 2.5 / 0.05, 2.0)) * (1.0 - smoothstep(0.02, 0.1, aa));
    float fib = fbm3(vec3(p * 7.0, uGdSeed + 2.0));
    float cock = fbm3(vec3(p * 0.22, uGdSeed + 9.0));
    float plateH = -0.022 * pl.x;
    return flatK * (0.0022 * laid + 0.0026 * chain + 0.004 * fib) + 0.05 * cock + plateH;
  }
  // the paper's colour (albedo) at p (cm)
  vec3 gdPaperAlbedo(vec2 p, float aa){
    vec3 base = vec3(0.86, 0.79, 0.64);
    // formation (cloudy pulp) and fibre flecks
    float form = fbm3(vec3(p * 0.9, uGdSeed + 4.0));
    base *= 0.965 + 0.07 * form;
    float fl = vnoise(vec3(p * 38.0, uGdSeed + 5.0));
    base *= 0.985 + 0.03 * fl;
    // the laid and chain lines show faintly in the tone too
    float ly = p.y * 9.2 + 0.25 * vnoise(vec3(p * vec2(0.6, 3.0), uGdSeed));
    float laid = 0.5 + 0.5 * cos(6.2832 * ly);
    base *= 1.0 - 0.018 * laid * (1.0 - smoothstep(0.25, 0.6, aa * 9.2));
    float cx = p.x / 2.5 + 0.18 * vnoise(vec3(p.y * 0.12, 3.0, uGdSeed)) + 0.37;
    float chain = exp(-pow((fract(cx) - 0.5) * 2.5 / 0.09, 2.0));
    base *= 1.0 - 0.03 * chain;
    // age: the edges yellow and darken (the fore-edge and the head most), a few foxing spots
    vec2 hs = 0.5 * uGdSize;
    float dx = hs.x - abs(p.x), dy = hs.y - abs(p.y);
    float foreD = uGdFore == 0.0 ? 99.0 : hs.x - p.x * uGdFore;
    float edge = exp(-min(dx, dy) / 0.9) * 0.6 + exp(-foreD / 1.4) * 0.5 + exp(-(hs.y - p.y) / 1.6) * 0.25;
    vec3 aged = vec3(0.72, 0.58, 0.38);
    base = mix(base, base * aged / 0.8, clamp(edge * (0.55 + 0.45 * vnoise(vec3(p * 1.3, uGdSeed + 6.0))) * uGdAge, 0.0, 0.85));
    // foxing: rare rust spots with a soft halo
    vec2 fc = p * 0.9;
    vec2 cell = floor(fc);
    float fox = 0.0;
    for (int j = 0; j < 4; j++) {
      vec2 o = vec2(float(j / 2), float(j - 2 * (j / 2)));
      vec2 id = cell + o;
      float rnd = hash12(id + uGdSeed * 7.1);
      if (rnd < 0.82) continue;
      vec2 c = id + vec2(hash12(id + 3.3), hash12(id + 5.7));
      float r = 0.08 + 0.22 * hash12(id + 9.1);
      float d = length(fc - c) / r;
      fox = max(fox, exp(-d * d * 2.0) * (0.5 + 0.5 * hash12(id + 1.7)));
    }
    base = mix(base, vec3(0.62, 0.42, 0.22), fox * 0.55 * uGdAge);
    // thumb soil at the fore-edge's lower corner (where readers turn the page)
    if (uGdFore != 0.0) {
      vec2 tc = vec2(uGdFore * hs.x * 0.86, -hs.y * 0.82);
      float td = length((p - tc) / vec2(2.6, 3.4));
      float soil = exp(-td * td * 1.8) * (0.55 + 0.45 * fbm3(vec3(p * 2.2, uGdSeed + 8.0)));
      base *= 1.0 - 0.13 * soil * uGdAge;
    }
    // the plate mark: wiped plate tone inside, the plate's own bevelled edge printing faintly
    vec3 pl = gdPlate(p);
    float wipe = fbm3(vec3(p.x * 0.6 + p.y * 0.25, p.y * 3.2, uGdSeed + 11.0));
    base *= 1.0 - pl.x * (0.03 + 0.035 * wipe);
    base *= 1.0 - 0.32 * pl.z;
    return base;
  }
`;

/** vertex: paper coords (cm) from uv × size, world position */
const PAPER_VERT_PARS = /* glsl */ `
  uniform vec2 uGdSizeV;
  uniform float uGdFlipU;
  varying vec2 vGdP;
  varying vec2 vGdUv;
  varying vec2 vGdUvRaw;
`;
const PAPER_VERT_MAIN = /* glsl */ `
  vec2 gdUv = vec2(mix(uv.x, 1.0 - uv.x, uGdFlipU), uv.y);
  vGdUv = gdUv;
  vGdUvRaw = uv;
  vGdP = (gdUv - 0.5) * uGdSizeV;
`;

const PAPER_FRAG_PARS = /* glsl */ `
  ${GD_PAPER_GLSL}
  uniform sampler2D tGdInk;
  uniform sampler2D tGdWash;
  uniform sampler2D tGdCut;
  uniform float uGdHasInk;
  uniform float uGdHasWash;
  uniform float uGdHasCut;
  uniform float uGdWashK;
  uniform float uGdInkK;
  varying vec2 vGdP;
  varying vec2 vGdUv;
  varying vec2 vGdUvRaw;
  // the tangent-frame gradient of page coords (cotangent frame; Schüler)
  vec3 gdPerturb(vec3 N, vec3 pos, vec2 p, vec2 g){
    vec3 dp1 = dFdx(pos), dp2 = dFdy(pos);
    vec2 du1 = dFdx(p), du2 = dFdy(p);
    vec3 dp2perp = cross(dp2, N), dp1perp = cross(N, dp1);
    float det = dot(dp1, dp2perp);
    if (abs(det) < 1e-12) return N;
    vec3 gu = (dp2perp * du1.x + dp1perp * du2.x) / det;
    vec3 gv = (dp2perp * du1.y + dp1perp * du2.y) / det;
    return normalize(N - (g.x * gu + g.y * gv));
  }
`;

const PAPER_FRAG_MAP = /* glsl */ `
  vec2 gdP = vGdP;
  float gdAA = length(fwidth(gdP));
  vec2 gdHs = 0.5 * uGdSize;
  // the deckled fore-edge and the cut outline
  if (uGdFore != 0.0 && uGdDeckle > 0.0) {
    float dk = uGdDeckle * (0.35 + 0.65 * fbm3(vec3(gdP.y * 1.7, uGdSeed, 1.0)));
    if (gdP.x * uGdFore > gdHs.x - dk) discard;
  }
  if (uGdHasCut > 0.5 && texture2D(tGdCut, vGdUvRaw).a < 0.5) discard;
  vec3 gdCol = gdPaperAlbedo(gdP, gdAA);
  // hand-colour washes: transparent pigment, pooled at the edges, granulated, straying a hair
  float gdWashA = 0.0;
  if (uGdHasWash > 0.5) {
    vec2 st = vec2(vnoise(vec3(gdP * 1.3, 21.0)), vnoise(vec3(gdP * 1.3, 37.0))) - 0.5;
    vec2 wuv = vGdUv + st * 0.07 / uGdSize;
    vec4 w = texture2D(tGdWash, wuv);
    vec4 wb = texture2D(tGdWash, wuv, 3.0);
    float a = w.a;
    if (a > 0.002) {
      vec3 pig = clamp(w.rgb / a, 0.0, 1.0);
      float pool = clamp((a - wb.a) * 3.2, 0.0, 1.0);
      float gran = vnoise(vec3(gdP * 42.0, 3.0)) * 0.6 + vnoise(vec3(gdP * 9.0, 5.0)) * 0.4;
      float dens = clamp(a * uGdWashK * (0.78 + 0.34 * gran + 0.75 * pool), 0.0, 1.0);
      gdCol *= mix(vec3(1.0), pig, dens);
      gdWashA = dens;
    }
  }
  // the ink: R = black, G = red, B = gold leaf; it takes the paper's tooth and squeezes at its edges
  float gdGold = 0.0;
  float gdInkAmt = 0.0;
  if (uGdHasInk > 0.5) {
    vec3 k = texture2D(tGdInk, vGdUv).rgb;
    vec3 kb = texture2D(tGdInk, vGdUv, 2.0).rgb;
    float tooth = vnoise(vec3(gdP * 140.0, 7.0));
    vec3 sq = clamp((k - kb) * 1.2, 0.0, 1.0);
    vec3 kk = clamp(k * (0.84 + 0.26 * tooth) + 0.12 * sq * k, 0.0, 1.0) * uGdInkK;
    gdCol = mix(gdCol, vec3(${RED_RGB.join(', ')}), kk.g);
    gdCol = mix(gdCol, vec3(${INK_RGB.join(', ')}), kk.r);
    gdGold = kk.b * (1.0 - kk.r);
    gdCol = mix(gdCol, vec3(${GOLD_RGB.join(', ')}), gdGold);
    gdInkAmt = max(kk.r, kk.g);
  }
  diffuseColor.rgb = gdCol;
`;

const PAPER_FRAG_ROUGH = /* glsl */ `
  #include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor, 1.0, gdGold);
  roughnessFactor = mix(roughnessFactor, 0.34, gdGold);
  roughnessFactor = mix(roughnessFactor, 0.62, gdInkAmt * 0.8);
`;

const PAPER_FRAG_NORMAL = /* glsl */ `
  #include <normal_fragment_maps>
  {
    float e = 0.004;
    float h0 = gdHeight(gdP, gdAA);
    vec2 gdG = vec2(gdHeight(gdP + vec2(e, 0.0), gdAA) - h0, gdHeight(gdP + vec2(0.0, e), gdAA) - h0) / e;
    normal = gdPerturb(normal, -vViewPosition, gdP, gdG);
  }
`;

export interface PaperOpts {
  /** the piece's size in cm (paper coords = (uv − 0.5) × size) */
  size: [number, number];
  ink?: THREE.Texture | null;
  wash?: THREE.Texture | null;
  /** a texture whose alpha cuts the outline (a cut-out figure) */
  cut?: THREE.Texture | null;
  seed?: number;
  /** which x edge is the fore-edge (+1 right, −1 left, 0 none): deckle, thumb soil, age */
  fore?: number;
  age?: number;
  deckle?: number;
  side?: THREE.Side;
  /** sample uv mirrored in u (the back of a leaf) */
  flipU?: boolean;
  roughness?: number;
}

/** a laid-paper material (MeshStandardMaterial underneath: the book's lights and shadows reach it) */
export function gdPaperMaterial(o: PaperOpts) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: o.roughness ?? 0.9, metalness: 0, side: o.side ?? THREE.FrontSide });
  const U = {
    uGdSize: { value: new THREE.Vector2(...o.size) },
    uGdSizeV: { value: new THREE.Vector2(...o.size) },
    uGdSeed: { value: o.seed ?? 1 },
    uGdFore: { value: o.fore ?? 0 },
    uGdAge: { value: o.age ?? 1 },
    uGdDeckle: { value: o.deckle ?? 0 },
    uGdPlates: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    uGdPlateN: { value: 0 },
    uGdFlipU: { value: o.flipU ? 1 : 0 },
    tGdInk: { value: o.ink ?? null },
    tGdWash: { value: o.wash ?? null },
    tGdCut: { value: o.cut ?? null },
    uGdHasInk: { value: o.ink ? 1 : 0 },
    uGdHasWash: { value: o.wash ? 1 : 0 },
    uGdHasCut: { value: o.cut ? 1 : 0 },
    uGdWashK: { value: 1 },
    uGdInkK: { value: 1 },
  };
  m.userData.gd = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = PAPER_VERT_PARS + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + PAPER_VERT_MAIN);
    sh.fragmentShader = PAPER_FRAG_PARS + sh.fragmentShader
      .replace('#include <map_fragment>', PAPER_FRAG_MAP)
      .replace('#include <metalnessmap_fragment>', PAPER_FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', PAPER_FRAG_NORMAL);
  };
  m.customProgramCacheKey = () => 'gd-paper';
  return m;
}
const gdU = (m: THREE.Material) => m.userData.gd as {
  uGdPlates: { value: THREE.Vector4[] };
  uGdPlateN: { value: number };
  tGdInk: { value: THREE.Texture | null };
  tGdWash: { value: THREE.Texture | null };
  uGdHasInk: { value: number };
  uGdHasWash: { value: number };
  uGdWashK: { value: number };
  uGdInkK: { value: number };
};

// ---------------------------------------------------------------- shaders: engraved ink for 3D meshes
export interface InkOpts {
  /** how the burin lines run: 'uv' (along uv.y, crossing uv.x), 'axis' (object-space slices along `axis`), 'contour' */
  lines?: 'uv' | 'axis' | 'contour';
  axis?: THREE.Vector3;
  /** lines per unit: [primary, crossing] (uv: per uv unit; axis/contour: per object unit) */
  freq?: [number, number];
  /** the engraver's light (world direction toward it); default upper left, a little toward the reader */
  key?: THREE.Vector3;
  /** extra tone (a darker material) 0..1 */
  darken?: number;
  /** 0 matte … 1 polished (a sharp highlight left as bare paper) */
  spec?: number;
  /** a hand-colour wash (a pigment colour) and its strength */
  wash?: THREE.ColorRepresentation;
  washK?: number;
  /** 'print' = shaded as printed flat on the page (the engraving carries the form) | 'form' = lit by its own normals */
  mode?: 'print' | 'form';
  /** the page normal used in 'print' mode (world) */
  flatN?: THREE.Vector3;
  seed?: number;
  side?: THREE.Side;
}

const INK3D_VERT_PARS = /* glsl */ `
  varying vec3 vGdO; varying vec3 vGdWN; varying vec3 vGdWP; varying vec2 vGdUv3;
`;
const INK3D_VERT_MAIN = /* glsl */ `
  vGdO = position;
  vGdUv3 = uv;
  vGdWN = normalize(mat3(modelMatrix) * normal);
  vGdWP = (modelMatrix * vec4(position, 1.0)).xyz;
`;
const INK3D_FRAG_PARS = /* glsl */ `
  ${GD_PAPER_GLSL}
  varying vec3 vGdO; varying vec3 vGdWN; varying vec3 vGdWP; varying vec2 vGdUv3;
  uniform vec3 uGdKey;
  uniform vec2 uGdFreq;
  uniform vec3 uGdAxis;
  uniform float uGdDarken;
  uniform float uGdSpec;
  uniform vec3 uGdWash;
  uniform float uGdWashK3;
  uniform float uGdPrint;
  uniform vec3 uGdFlatN;
  uniform float uGdLines;
  float gdCov(float f, float w){
    float aa = fwidth(f) * 1.1;
    float x = abs(fract(f) - 0.5);
    float c = 1.0 - smoothstep(w * 0.5 - aa, w * 0.5 + aa, x);
    // too fine to resolve (far or moving): the average tone, never moire
    return mix(c, w, smoothstep(0.22, 0.55, aa));
  }
`;
const INK3D_FRAG_MAP = /* glsl */ `
  vec3 gdN = normalize(vGdWN);
  if (!gl_FrontFacing) gdN = -gdN;
  vec3 gdV = normalize(cameraPosition - vGdWP);
  float gdDif = max(dot(gdN, uGdKey), 0.0);
  float gdRim = pow(1.0 - max(dot(gdN, gdV), 0.0), 2.0);
  float gdSp = pow(max(dot(reflect(-uGdKey, gdN), gdV), 0.0), mix(8.0, 48.0, uGdSpec));
  float gdTone = 0.2 + 0.88 * gdDif - 0.16 * gdRim;
  float gdD = clamp(1.0 - gdTone + uGdDarken - gdSp * (0.5 + 0.8 * uGdSpec), 0.0, 1.0);
  float gf1, gf2;
  if (uGdLines < 0.5) { gf1 = vGdUv3.y * uGdFreq.x; gf2 = vGdUv3.x * uGdFreq.y; }
  else if (uGdLines < 1.5) {
    vec3 ax = normalize(uGdAxis);
    vec3 side = normalize(cross(ax, abs(ax.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    gf1 = dot(vGdO, ax) * uGdFreq.x;
    gf2 = atan(dot(vGdO, cross(ax, side)), dot(vGdO, side)) / 6.2832 * uGdFreq.y;
  } else {
    gf1 = vGdO.y * uGdFreq.x + 0.6 * fbm3(vGdO * 1.5);
    gf2 = (vGdO.x * 0.7 + vGdO.z * 0.7) * uGdFreq.y;
  }
  // the burin's hand: a slow wobble in the line spacing
  gf1 += 0.12 * vnoise(vec3(vGdO * 3.0 + 4.0));
  float c1 = gdCov(gf1, clamp(0.05 + gdD * 0.86, 0.0, 0.92));
  float c2 = gdCov(gf2 + 0.25, clamp((gdD - 0.62) * 1.7, 0.0, 0.8));
  float c3 = gdCov((gf1 + gf2) * 0.7071, clamp((gdD - 0.82) * 2.2, 0.0, 0.7));
  float gdInk3 = max(c1, max(c2, c3));
  vec2 gdPP = vec2(vGdWP.x, -vGdWP.z);
  vec3 gdPaper = gdPaperAlbedo(gdPP, length(fwidth(gdPP)));
  if (uGdWashK3 > 0.0) {
    float gran = vnoise(vec3(gdPP * 40.0, 3.0)) * 0.6 + vnoise(vec3(gdPP * 8.0, 5.0)) * 0.4;
    float patchy = smoothstep(0.25, 0.6, vnoise(vec3(vGdO * 2.2, 9.0)) + 0.35);
    float dens = clamp(uGdWashK3 * (0.7 + 0.3 * gran + 0.9 * gdRim) * patchy, 0.0, 1.0);
    gdPaper *= mix(vec3(1.0), uGdWash, dens);
  }
  diffuseColor.rgb = mix(gdPaper, vec3(${INK_RGB.join(', ')}), gdInk3);
`;
const INK3D_FRAG_NORMAL = /* glsl */ `
  #include <normal_fragment_maps>
  if (uGdPrint > 0.5) normal = normalize((viewMatrix * vec4(uGdFlatN, 0.0)).xyz);
`;

/** a 3D mesh drawn as a copperplate engraving on the book's paper (see the header) */
export function gdInkMaterial(o: InkOpts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0, side: o.side ?? THREE.FrontSide });
  const wash = new THREE.Color(o.wash ?? 0xffffff);
  const U = {
    uGdSize: { value: new THREE.Vector2(200, 200) },
    uGdSeed: { value: o.seed ?? 3 },
    uGdFore: { value: 0 },
    uGdAge: { value: 0.4 },
    uGdDeckle: { value: 0 },
    uGdPlates: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) },
    uGdPlateN: { value: 0 },
    uGdKey: { value: (o.key ?? new THREE.Vector3(-0.6, 0.65, 0.45)).clone().normalize() },
    uGdFreq: { value: new THREE.Vector2(...(o.freq ?? [60, 80])) },
    uGdAxis: { value: (o.axis ?? new THREE.Vector3(0, 1, 0)).clone() },
    uGdDarken: { value: o.darken ?? 0 },
    uGdSpec: { value: o.spec ?? 0.4 },
    uGdWash: { value: new THREE.Vector3(wash.r, wash.g, wash.b) },
    uGdWashK3: { value: o.wash ? o.washK ?? 0.7 : 0 },
    uGdPrint: { value: (o.mode ?? 'form') === 'print' ? 1 : 0 },
    uGdFlatN: { value: (o.flatN ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
    uGdLines: { value: o.lines === 'axis' ? 1 : o.lines === 'contour' ? 2 : 0 },
  };
  m.userData.gdInk = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = INK3D_VERT_PARS + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + INK3D_VERT_MAIN);
    sh.fragmentShader = INK3D_FRAG_PARS + sh.fragmentShader
      .replace('#include <map_fragment>', INK3D_FRAG_MAP)
      .replace('#include <normal_fragment_maps>', INK3D_FRAG_NORMAL);
  };
  m.customProgramCacheKey = () => 'gd-ink3d';
  return m;
}

const HULL_VERT = /* glsl */ `
  uniform float uW;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 n = normalize(mat3(modelMatrix) * normal);
    w.xyz += n * uW;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HULL_FRAG = /* glsl */ `
  void main(){ gl_FragColor = vec4(${INK_RGB.map((v) => (v * 0.5).toFixed(4)).join(', ')}, 1.0); }`;

/** the engraver's keyline round a silhouette: a back-face hull pushed out `width` cm along the normals */
export function gdKeyline(geo: THREE.BufferGeometry, width = 0.025) {
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: HULL_VERT, fragmentShader: HULL_FRAG, side: THREE.BackSide, uniforms: { uW: { value: width } } }));
  m.userData.gdKeyline = true;
  return m;
}

// ---------------------------------------------------------------- a page
export interface TextOpts {
  caps?: boolean;
  italic?: boolean;
  /** largest cap height to try, cm */
  size?: number;
  min?: number;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  ink?: 'black' | 'red' | 'gold';
  weight?: number;
  lines?: number;
  lineHeight?: number;
  tracking?: number;
  id?: string;
}

export class GdPage {
  readonly w = W;
  readonly h = H;
  readonly ink: HTMLCanvasElement;
  readonly wash: HTMLCanvasElement;
  readonly S: Scale;
  readonly SW: Scale;
  readonly inkTex: THREE.CanvasTexture;
  readonly washTex: THREE.CanvasTexture;
  /** the page's material (shared by its static mesh and the turning leaf) */
  readonly material: THREE.MeshStandardMaterial;
  /** the same page seen from its back (a turning leaf's other face) */
  readonly backMaterial: THREE.MeshStandardMaterial;
  readonly plates: { x0: number; y0: number; x1: number; y1: number }[] = [];
  /** mounted groups (page-local placement) */
  readonly mounts: { g: THREE.Group; x: number; y: number; z: number }[] = [];
  private ictx: CanvasRenderingContext2D;
  private wctx: CanvasRenderingContext2D;

  constructor(
    readonly book: GdBook,
    readonly name: string,
    readonly side: -1 | 1,
    px = BOOK_SIZE.px,
  ) {
    [this.ink, this.ictx] = mkCanvas(W * px, H * px);
    this.ictx.fillStyle = '#000';
    this.ictx.fillRect(0, 0, this.ink.width, this.ink.height);
    const wpx = Math.max(16, px / 4);
    [this.wash, this.wctx] = mkCanvas(W * wpx, H * wpx);
    this.S = scaleFor(W, H, px);
    this.SW = scaleFor(W, H, wpx);
    this.inkTex = mkTexture(this.ink, false);
    this.washTex = mkTexture(this.wash, false);
    this.washTex.premultiplyAlpha = true;
    const seed = 1 + (hashStr(name) % 97) + (side > 0 ? 0.5 : 0);
    const mk = (flip: boolean) =>
      gdPaperMaterial({ size: [W, H], ink: this.inkTex, wash: this.washTex, seed, fore: side, age: 1, deckle: 0.12, side: flip ? THREE.BackSide : THREE.FrontSide, flipU: flip });
    this.material = mk(false);
    this.backMaterial = mk(true);
    this.material.polygonOffset = true;
    this.material.polygonOffsetFactor = 1;
    this.material.polygonOffsetUnits = 2;
  }

  /** draw ink (see INKC); composite 'lighter' on black */
  draw(fn: (c: CanvasRenderingContext2D, S: Scale) => void) {
    const c = this.ictx;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = INKC.black;
    c.strokeStyle = INKC.black;
    fn(c, this.S);
    c.restore();
    this.inkTex.needsUpdate = true;
    return this;
  }
  /** paint hand-colour washes (real pigment colours, composited 'multiply') */
  paint(fn: (c: CanvasRenderingContext2D, S: Scale) => void) {
    const c = this.wctx;
    c.save();
    c.globalCompositeOperation = 'multiply';
    fn(c, this.SW);
    c.restore();
    this.washTex.needsUpdate = true;
    return this;
  }
  /** a plate mark (page cm) */
  plate(r: { x0: number; y0: number; x1: number; y1: number }) {
    if (this.plates.length >= 6) return this;
    this.plates.push(r);
    for (const m of [this.material, this.backMaterial]) {
      const U = gdU(m);
      U.uGdPlates.value[this.plates.length - 1].set(r.x0, r.y0, r.x1, r.y1);
      U.uGdPlateN.value = this.plates.length;
    }
    return this;
  }
  /** set type (letterpress) into a box in page cm (x, y = top-left) */
  text(str: string, box: FitBox, o: TextOpts = {}) {
    const S = this.S;
    this.draw((c) => {
      c.fillStyle = o.ink === 'red' ? INKC.red : o.ink === 'gold' ? INKC.gold : INKC.black;
      const b = { x: S.x(box.x), y: S.y(box.y), w: S.s(box.w), h: S.s(box.h) };
      const fo: FitOptions = {
        id: o.id ?? `gold/book/${this.name}/${str.slice(0, 18)}`,
        family: 'Fraunces',
        weight: o.weight ?? (o.caps ? 560 : 430),
        italic: !!o.italic,
        maxSize: S.s(o.size ?? box.h) / (o.caps ? 0.72 : 0.7),
        minSize: S.s(o.min ?? 0.18),
        upper: !!o.caps,
        tracking: o.tracking ?? (o.caps ? 0.14 : 0),
        align: o.align ?? 'center',
        valign: o.valign ?? 'middle',
        maxLines: o.lines,
        lineHeight: o.lineHeight,
        padding: 1,
      };
      drawFitted(c, fitText(c, str, b, fo));
    });
    return this;
  }
  /** a group riding the page at page-local (x, y); +z out of the paper */
  mount(x: number, y: number, z = 0) {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    this.mounts.push({ g, x, y, z });
    this.book.mountRoot.add(g);
    return g;
  }
  /** world point on this page where it lies now (static) */
  point(x: number, y: number, z = 0, out = new THREE.Vector3()) {
    return this.book.surfacePoint(this.side, x, y, z, out);
  }
  /** after drawing in prepare(): re-upload */
  commit() {
    this.inkTex.needsUpdate = true;
    this.washTex.needsUpdate = true;
  }
}

function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------------------------------------------------------------- the page's curve (cross-section)
interface Profile {
  /** arc length samples 0..W → x (from the spine, outward), y (above the board top), angle */
  x: Float32Array;
  y: Float32Array;
  a: Float32Array;
}
const NPROF = 256;
/** a side of the text block `T` cm thick: the page rises steeply out of the gutter and flattens to the fore-edge */
function makeProfile(T: number): Profile {
  const x = new Float32Array(NPROF + 1), y = new Float32Array(NPROF + 1), a = new Float32Array(NPROF + 1);
  const y0 = 0.16 * T + 0.04;
  const rise = Math.max(0.0001, T - y0 + 0.04);
  const th0 = 1.0;
  const k = rise / 0.946;
  const ds = W / NPROF;
  let X = 0.03, Y = y0;
  for (let i = 0; i <= NPROF; i++) {
    const s = i * ds;
    const th = th0 * Math.exp(-s / k) - 0.012 * clamp01((s - W * 0.55) / (W * 0.45)) + 0.006 * Math.sin((s / W) * Math.PI) * Math.min(1, T);
    x[i] = X;
    y[i] = Y;
    a[i] = th;
    X += Math.cos(th) * ds;
    Y += Math.sin(th) * ds;
  }
  return { x, y, a };
}
function sampleProf(P: Profile, s: number) {
  const f = clamp01(s / W) * NPROF;
  const i = Math.min(NPROF - 1, Math.floor(f)), u = f - i;
  return { x: P.x[i] + (P.x[i + 1] - P.x[i]) * u, y: P.y[i] + (P.y[i + 1] - P.y[i]) * u, a: P.a[i] + (P.a[i + 1] - P.a[i]) * u };
}

// ---------------------------------------------------------------- the light rig
export const LIGHT = {
  /** the candle's flame (world cm) */
  candleAt: new THREE.Vector3(-54, 15.5, -9),
  candleColor: 0xffb05a,
  candleIntensity: 1150,
  candleDecay: 1.2,
  windowColor: 0xb8c8e0,
  windowDir: new THREE.Vector3(0.55, 0.75, -0.45),
  windowIntensity: 0.55,
  morningIntensity: 2.6,
  ambient: 0.16,
};

/** the warm book grade (k = 1 full) */
export function bookGrade(g: Cinema['grade'], k = 1) {
  g.exposure *= 1 + 0.05 * k;
  g.bloom = 0.22;
  g.bloomRadius = 0.7;
  g.halation = 0.18;
  g.vignette = 0.42;
  g.aberration = 0.25;
  g.grain = 0.05;
  g.saturation = 1 - 0.04 * k;
  g.contrast = 1.04;
  g.lift = [0.012 * k, 0.008 * k, 0.004 * k];
  g.gain = [1 + 0.02 * k, 1, 1 - 0.04 * k];
}

/** a candle snuffed at t0: 1 → 0 over ~0.7 s (the flame gutters first) */
export function candleOut(t: number, t0: number) {
  if (t < t0) return 1;
  const u = (t - t0) / 0.7;
  if (u >= 1) return 0;
  return (1 - u) * (1 - u) * (0.75 + 0.25 * Math.sin(t * 40));
}

// ---------------------------------------------------------------- the book
export interface BookOpts {
  /** how far through the book the spread lies (0 = the front, 1 = the back): sets each side's thickness */
  at?: number;
  /** the desk and candle (default true) */
  desk?: boolean;
  /** shadow map size (default 2048) */
  shadowMap?: number;
}

interface Step {
  t: number;
  show: string;
  dur?: number;
}
type Spread = { name: string; index: number; left: GdPage; right: GdPage };

export class GdBook {
  readonly group = new THREE.Group();
  /** mounted parts live here (world-placed each update) */
  readonly mountRoot = new THREE.Group();
  readonly light: { candle: THREE.SpotLight; window: THREE.DirectionalLight; ambient: THREE.HemisphereLight; flame: THREE.Group };
  readonly spreads = new Map<string, Spread>();
  private order: Spread[] = [];
  private steps: Step[] = [];
  private profL: Profile;
  private profR: Profile;
  readonly thick: { left: number; right: number };
  private pageL!: THREE.Mesh;
  private pageR!: THREE.Mesh;
  private leafF!: THREE.Mesh;
  private leafB!: THREE.Mesh;
  private leafGeo!: { pos: THREE.BufferAttribute; nor: THREE.BufferAttribute; geoF: THREE.BufferGeometry; geoB: THREE.BufferGeometry };
  private envMats: THREE.MeshStandardMaterial[] = [];
  private flameMat!: THREE.MeshBasicMaterial;
  private flameCore!: THREE.MeshBasicMaterial;
  private leafState: { from: Spread; to: Spread; u: number; fwd: boolean } | null = null;
  private shownSpread: Spread | null = null;

  private constructor(
    readonly cin: Cinema,
    readonly opts: BookOpts,
  ) {
    const at = clamp01(opts.at ?? 0.5);
    const T = BOOK_SIZE.blockT;
    this.thick = { left: Math.max(0.05, T * at), right: Math.max(0.05, T * (1 - at)) };
    this.profL = makeProfile(this.thick.left);
    this.profR = makeProfile(this.thick.right);
    const candle = new THREE.SpotLight(LIGHT.candleColor, LIGHT.candleIntensity, 0, 0.95, 0.9, LIGHT.candleDecay);
    const win = new THREE.DirectionalLight(LIGHT.windowColor, LIGHT.windowIntensity);
    const amb = new THREE.HemisphereLight(0x5a6478, 0x24170c, LIGHT.ambient);
    this.light = { candle, window: win, ambient: amb, flame: new THREE.Group() };
  }

  static async create(cin: Cinema, opts: BookOpts = {}) {
    await bookFontsReady();
    const b = new GdBook(cin, opts);
    b.build();
    return b;
  }

  private envMat<T extends THREE.MeshStandardMaterial>(m: T, k = 0.03) {
    m.envMap = this.cin.envMap;
    m.envMapIntensity = k;
    this.envMats.push(m);
    return m;
  }

  /** your own Standard/Physical materials: explicit low envMap (no milky fill), shadows on */
  adopt(obj: THREE.Object3D, env = 0.03) {
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.userData.gdKeyline) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const ms = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of ms) {
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.isMeshStandardMaterial && !sm.envMap) this.envMat(sm, env);
      }
    });
    return obj;
  }

  /** draw every mesh inside as an engraving (gdInkMaterial + keylines + shadows) */
  engrave(obj: THREE.Object3D, o: InkOpts & { keyline?: number } = {}) {
    const meshes: THREE.Mesh[] = [];
    obj.traverse((x) => {
      const m = x as THREE.Mesh;
      if (m.isMesh && !m.userData.gdKeyline) meshes.push(m);
    });
    for (const m of meshes) {
      m.material = this.envMat(gdInkMaterial(o), 0.02);
      m.castShadow = true;
      m.receiveShadow = true;
      if ((o.keyline ?? 0.02) > 0) m.add(gdKeyline(m.geometry, o.keyline ?? 0.02));
    }
    return obj;
  }

  private build() {
    const r = this.cin.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    const G = this.group;
    G.add(this.mountRoot);
    if (this.opts.desk !== false) this.buildDesk();
    this.buildBoards();
    this.buildBlock();
    // the two static pages and the turning leaf
    this.pageL = new THREE.Mesh(this.pageGeometry(-1), new THREE.MeshStandardMaterial());
    this.pageR = new THREE.Mesh(this.pageGeometry(1), new THREE.MeshStandardMaterial());
    for (const p of [this.pageL, this.pageR]) {
      p.receiveShadow = true;
      p.castShadow = true;
      G.add(p);
    }
    this.buildLeaf();
    this.buildSewing();
    this.buildLight();
  }

  // -------------------------------------------------------------- geometry
  /** world point on the static page surface of `side` at page-local (x, y), z out of the paper */
  surfacePoint(side: number, x: number, y: number, z = 0, out = new THREE.Vector3()) {
    const P = side < 0 ? this.profL : this.profR;
    const s = side < 0 ? W / 2 - x : x + W / 2;
    const q = sampleProf(P, s);
    // the cross-section normal: right page (−sin a, cos a), left page (sin a, cos a)
    out.set(side * q.x - side * Math.sin(q.a) * z, BOOK_SIZE.boardT + q.y + Math.cos(q.a) * z, -y);
    return out.applyMatrix4(this.group.matrixWorld);
  }
  /** the page frame at (x, y): position, and its x/y/normal axes in world */
  private surfaceFrame(side: number, x: number, y: number, m: THREE.Matrix4) {
    const P = side < 0 ? this.profL : this.profR;
    const s = side < 0 ? W / 2 - x : x + W / 2;
    const q = sampleProf(P, s);
    // tangent along +s (away from the spine), outward
    const tx = Math.cos(q.a) * side, ty = Math.sin(q.a);
    // page +x: for the right page = +s direction; for the left page = −s direction
    const ax = new THREE.Vector3(side > 0 ? tx : -tx, side > 0 ? ty : -ty, 0);
    const ay = new THREE.Vector3(0, 0, -1);
    const az = new THREE.Vector3().crossVectors(ax, ay).normalize();
    if (az.y < 0) az.negate();
    const pos = new THREE.Vector3(side * q.x, BOOK_SIZE.boardT + q.y, -y);
    m.makeBasis(ax, ay, az).setPosition(pos);
    return m;
  }

  private pageGeometry(side: -1 | 1) {
    const g = new THREE.PlaneGeometry(W, H, 96, 48);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const P = side < 0 ? this.profL : this.profR;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const s = side < 0 ? W / 2 - x : x + W / 2;
      const q = sampleProf(P, s);
      v.set(side * q.x, BOOK_SIZE.boardT + q.y, -y);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }

  private buildLeaf() {
    const geoF = new THREE.PlaneGeometry(W, H, 64, 24);
    const pos = geoF.getAttribute('position') as THREE.BufferAttribute;
    const nor = geoF.getAttribute('normal') as THREE.BufferAttribute;
    pos.setUsage(THREE.DynamicDrawUsage);
    nor.setUsage(THREE.DynamicDrawUsage);
    const geoB = new THREE.BufferGeometry();
    geoB.setAttribute('position', pos);
    geoB.setAttribute('normal', nor);
    geoB.setAttribute('uv', geoF.getAttribute('uv'));
    geoB.setIndex(geoF.getIndex());
    this.leafGeo = { pos, nor, geoF, geoB };
    this.leafF = new THREE.Mesh(geoF, new THREE.MeshStandardMaterial());
    this.leafB = new THREE.Mesh(geoB, new THREE.MeshStandardMaterial());
    for (const m of [this.leafF, this.leafB]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  /** pose the turning leaf at progress u (0 = lying on the right, 1 = on the left; mirrored for backward) */
  private poseLeaf(u: number) {
    const { pos } = this.leafGeo;
    const NX = 65, NY = 25;
    const R = this.profR, L = this.profL;
    // the free edge leads while the leaf lifts (the reader holds the fore-edge) and lags as it lands
    const beta = 0.42 * Math.sin(2 * Math.PI * clamp01(u));
    const ease = (w: number) => w * w * (3 - 2 * w);
    for (let j = 0; j < NY; j++) {
      // PlaneGeometry rows run from +H/2 (j = 0) down to −H/2
      const y = H / 2 - (j / (NY - 1)) * H;
      // the lower corner (nearest the reader, where the hand is) leads
      const corner = 1 + 0.35 * (0.5 - y / H);
      let X = 0, Y = 0;
      const w0 = ease(clamp01(u));
      const r0 = sampleProf(R, 0), l0 = sampleProf(L, 0);
      X = r0.x * (1 - w0) - l0.x * w0;
      Y = r0.y * (1 - w0) + l0.y * w0;
      const ds = W / (NX - 1);
      for (let i = 0; i < NX; i++) {
        const s = i * ds;
        const sr = sampleProf(R, s), sl = sampleProf(L, s);
        const w = ease(clamp01(u + beta * (s / W) * corner));
        const psi = sr.a * (1 - w) + (Math.PI - sl.a) * w;
        const idx = j * NX + i;
        // the leaf rides a hair above the page it lies on
        const lift = 0.012 + 0.02 * Math.sin(Math.PI * clamp01(u));
        pos.setXYZ(idx, X - Math.sin(psi) * lift, BOOK_SIZE.boardT + Y + Math.cos(psi) * lift, -y);
        X += Math.cos(psi) * ds;
        Y += Math.sin(psi) * ds;
      }
    }
    pos.needsUpdate = true;
    this.leafGeo.geoF.computeVertexNormals();
    this.leafGeo.nor.needsUpdate = true;
  }
  /** the frame on the turning leaf at page-local (x, y) of the page lying RIGHT at u = 0 */
  private leafFrame(x: number, y: number, back: boolean, m: THREE.Matrix4) {
    const NX = 65, NY = 25;
    const { pos } = this.leafGeo;
    const fi = ((x + W / 2) / W) * (NX - 1), fj = ((H / 2 - y) / H) * (NY - 1);
    const i = Math.min(NX - 2, Math.max(0, Math.floor(fi))), j = Math.min(NY - 2, Math.max(0, Math.floor(fj)));
    const a = new THREE.Vector3().fromBufferAttribute(pos, j * NX + i);
    const b = new THREE.Vector3().fromBufferAttribute(pos, j * NX + i + 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, (j + 1) * NX + i);
    const fu = fi - i, fv = fj - j;
    const p = a.clone().addScaledVector(b.clone().sub(a), fu).addScaledVector(c.clone().sub(a), fv);
    const ax = b.clone().sub(a).normalize();
    const ay = a.clone().sub(c).normalize();
    if (back) ax.negate();
    const az = new THREE.Vector3().crossVectors(ax, ay).normalize();
    m.makeBasis(ax, ay, az).setPosition(p);
    return m;
  }

  private buildBoards() {
    const s = BOOK_SIZE.square, bt = BOOK_SIZE.boardT;
    const leather = leatherTextures();
    const mat = this.envMat(new THREE.MeshStandardMaterial({ map: leather.map, bumpMap: leather.bump, bumpScale: 0.6, roughness: 0.62, color: 0xffffff }), 0.05);
    for (const side of [-1, 1]) {
      const prof = side < 0 ? this.profL : this.profR;
      const outer = prof.x[NPROF] + s;
      const geo = new THREE.BoxGeometry(outer, bt, H + 2 * s);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(side * (outer / 2 + 0.05), bt / 2, 0);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    // the spine under the gutter: a rounded leather back
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, H + 2 * s, 24, 1, true, Math.PI / 2, Math.PI), mat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.35, 0);
    spine.scale.set(1, 1, 0.55);
    this.group.add(spine);
  }

  /** the text block's head, tail and fore-edge on each side: a stack of leaves (the edges sprinkled red) */
  private buildBlock() {
    const edge = edgeTexture();
    const mat = this.envMat(new THREE.MeshStandardMaterial({ map: edge, roughness: 0.95, side: THREE.DoubleSide }), 0.03);
    const bt = BOOK_SIZE.boardT;
    for (const side of [-1, 1] as const) {
      const P = side < 0 ? this.profL : this.profR;
      const T = side < 0 ? this.thick.left : this.thick.right;
      // head and tail: the profile down to the board
      const shape = new THREE.Shape();
      shape.moveTo(side * P.x[0], bt);
      for (let i = 0; i <= NPROF; i += 4) shape.lineTo(side * P.x[i], bt + P.y[i] - 0.01);
      shape.lineTo(side * P.x[NPROF], bt);
      shape.closePath();
      const sg = new THREE.ShapeGeometry(shape, 1);
      // uv: v = height fraction (the leaves' lines)
      const sp = sg.getAttribute('position') as THREE.BufferAttribute;
      const suv = sg.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < sp.count; i++) suv.setXY(i, Math.abs(sp.getX(i)) / W, (sp.getY(i) - bt) / Math.max(0.2, T));
      for (const z of [-H / 2, H / 2]) {
        const m = new THREE.Mesh(sg, mat);
        m.position.z = z;
        if (z < 0) m.rotation.y = Math.PI, m.scale.x = -1;
        m.receiveShadow = true;
        this.group.add(m);
      }
      // fore-edge
      const fy = P.y[NPROF];
      const fg = new THREE.PlaneGeometry(H, fy);
      const fuv = fg.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * (H / W), fuv.getY(i) * (fy / Math.max(0.2, T)));
      const fm = new THREE.Mesh(fg, mat);
      fm.rotation.y = side * Math.PI / 2;
      fm.position.set(side * (P.x[NPROF] - 0.01), bt + fy / 2, 0);
      fm.receiveShadow = true;
      this.group.add(fm);
    }
  }

  /** the sewing in the gutter: linen thread through the fold at five stations, a kettle stitch at each end */
  private buildSewing() {
    const thread = this.envMat(new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.8 }), 0.02);
    const r0 = sampleProf(this.profR, 0), l0 = sampleProf(this.profL, 0);
    const y = BOOK_SIZE.boardT + (r0.y + l0.y) / 2 + 0.01;
    const stations = [-14.2, -9, -3, 3, 9, 14.2];
    for (let k = 0; k < stations.length - 1; k += 2) {
      const z0 = stations[k], z1 = stations[k + 1];
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, y - 0.1, z0), new THREE.Vector3(0, y + 0.02, z0 + 0.3), new THREE.Vector3(0, y + 0.02, z1 - 0.3), new THREE.Vector3(0, y - 0.1, z1)]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.035, 6, false), thread);
      m.castShadow = true;
      this.group.add(m);
    }
  }

  private buildDesk() {
    const wood = woodTextures();
    wood.map.repeat.set(4, 4);
    wood.bump.repeat.set(4, 4);
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      this.envMat(new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bump, bumpScale: 0.5, roughness: 0.5, color: 0xffffff }), 0.04),
    );
    desk.rotation.x = -Math.PI / 2;
    desk.receiveShadow = true;
    this.group.add(desk);
  }

  private buildLight() {
    const L = this.light;
    const at = LIGHT.candleAt;
    // the chamberstick: a brass dish with a drip pan, a socket, a ring handle; a stub of tallow candle
    const brass = this.envMat(new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 1, roughness: 0.32 }), 0.25);
    const stick = new THREE.Group();
    stick.position.set(at.x, 0, at.z);
    const dish = new THREE.LatheGeometry(
      [[0, 0], [5.2, 0], [5.6, 0.25], [5.5, 0.6], [5.1, 0.7], [4.8, 0.45], [1.4, 0.5], [1.15, 0.9], [1.25, 2.6], [1.5, 2.9], [1.45, 3.1], [0, 3.1]].map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    );
    const dm = new THREE.Mesh(dish, brass);
    dm.castShadow = dm.receiveShadow = true;
    stick.add(dm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.28, 12, 32), brass);
    ring.position.set(6.4, 0.5, 0);
    ring.rotation.x = Math.PI / 2;
    stick.add(ring);
    const wax = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.55, emissive: new THREE.Color(0xff9a40), emissiveIntensity: 0.0 });
    this.envMat(wax, 0.05);
    const candleH = at.y - 3.1 - 1.1;
    const cg = new THREE.CylinderGeometry(1.05, 1.1, candleH, 32, 8);
    // drips and a melted, cupped top
    const cp = cg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
      const a = Math.atan2(z, x);
      const drip = Math.max(0, Math.sin(a * 3 + 1) * Math.sin(a * 7)) * 0.12 * clamp01((y + candleH / 2) / candleH);
      const r = Math.hypot(x, z);
      if (r > 0.01) cp.setXYZ(i, x * (1 + drip / r), y, z * (1 + drip / r));
    }
    cg.computeVertexNormals();
    const candle = new THREE.Mesh(cg, wax);
    candle.position.y = 3.1 + candleH / 2;
    candle.castShadow = false;
    stick.add(candle);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 }));
    wick.position.y = 3.1 + candleH + 0.3;
    stick.add(wick);
    this.group.add(stick);
    // the flame: a teardrop with a hot core, blue at its root (HDR: it blooms)
    this.flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 2.6, 0.8), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flameCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7, 4.5), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    const tear = new THREE.LatheGeometry(
      Array.from({ length: 16 }, (_, i) => {
        const u = i / 15;
        return new THREE.Vector2(0.42 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - 0.35 * u), u * 2.6);
      }),
      20,
    );
    const outer = new THREE.Mesh(tear, this.flameMat);
    const core = new THREE.Mesh(tear, this.flameCore);
    core.scale.set(0.45, 0.55, 0.45);
    core.position.y = 0.15;
    L.flame.add(outer, core);
    L.flame.position.set(at.x, 3.1 + candleH + 0.45, at.z);
    this.group.add(L.flame);
    (L.flame.userData as { wax: THREE.MeshStandardMaterial }).wax = wax;

    // the candle's light (a spot aimed at the book: one shadow pass) and the window's
    L.candle.position.copy(at);
    L.candle.target.position.set(6, 0, 0);
    L.candle.castShadow = true;
    const sm = this.opts.shadowMap ?? 2048;
    L.candle.shadow.mapSize.set(sm, sm);
    L.candle.shadow.camera.near = 2;
    L.candle.shadow.camera.far = 200;
    L.candle.shadow.bias = -0.0002;
    L.candle.shadow.normalBias = 0.02;
    L.candle.shadow.radius = 3;
    L.window.position.copy(LIGHT.windowDir).multiplyScalar(120);
    L.window.target.position.set(0, 0, 0);
    L.window.castShadow = true;
    L.window.shadow.mapSize.set(sm, sm);
    const oc = L.window.shadow.camera as THREE.OrthographicCamera;
    oc.left = -45;
    oc.right = 45;
    oc.top = 45;
    oc.bottom = -45;
    oc.near = 10;
    oc.far = 260;
    L.window.shadow.bias = -0.0003;
    L.window.shadow.normalBias = 0.03;
    L.window.shadow.radius = 6;
    this.group.add(L.candle, L.candle.target, L.window, L.window.target, L.ambient);
  }

  // -------------------------------------------------------------- spreads and turns
  /** a named spread (created in order: page turns go forward to later spreads) */
  spread(name: string, o: { px?: number } = {}) {
    let s = this.spreads.get(name);
    if (s) return s;
    s = { name, index: this.order.length, left: new GdPage(this, `${name}-L`, -1, o.px), right: new GdPage(this, `${name}-R`, 1, o.px) };
    this.envMat(s.left.material, 0.02);
    this.envMat(s.left.backMaterial, 0.02);
    this.envMat(s.right.material, 0.02);
    this.envMat(s.right.backMaterial, 0.02);
    this.spreads.set(name, s);
    this.order.push(s);
    if (!this.steps.length) this.steps.push({ t: -1e9, show: name });
    return s;
  }

  /** the turn plan (song seconds): [{ t, show, dur? }] */
  schedule(steps: Step[]) {
    this.steps = [...steps].sort((a, b) => a.t - b.t);
  }

  /** which spread is shown at t, and any turn in progress */
  shown(t: number) {
    const st = this.steps;
    let i = 0;
    while (i + 1 < st.length && st[i + 1].t <= t) i++;
    const cur = st[i];
    const to = this.spreads.get(cur?.show ?? '') ?? this.order[0];
    if (i > 0 && cur.dur && t < cur.t + cur.dur) {
      const from = this.spreads.get(st[i - 1].show) ?? this.order[0];
      return { from, to, u: clamp01((t - cur.t) / cur.dur) };
    }
    return { from: to, to, u: 1 };
  }

  // -------------------------------------------------------------- per sub-frame
  update(t: number, o: { morning?: number; candle?: number; flicker?: number } = {}) {
    this.group.updateMatrixWorld(true);
    const sh = this.shown(t);
    const turning = sh.from !== sh.to && sh.u > 0 && sh.u < 1;
    const fwd = sh.to.index >= sh.from.index;
    if (!turning) {
      this.pageL.material = sh.to.left.material;
      this.pageR.material = sh.to.right.material;
      this.leafF.visible = this.leafB.visible = false;
      this.leafState = null;
      this.shownSpread = sh.to;
    } else {
      // forward: the old right page lifts and lands as the new left page (beneath: old left, new right)
      const A = sh.from, B = sh.to;
      if (fwd) {
        this.pageL.material = A.left.material;
        this.pageR.material = B.right.material;
        this.leafF.material = A.right.material;
        this.leafB.material = B.left.backMaterial;
        this.poseLeaf(sh.u);
      } else {
        this.pageL.material = B.left.material;
        this.pageR.material = A.right.material;
        this.leafF.material = B.right.material;
        this.leafB.material = A.left.backMaterial;
        this.poseLeaf(1 - sh.u);
      }
      this.leafF.visible = this.leafB.visible = true;
      this.leafState = { from: A, to: B, u: sh.u, fwd };
      this.shownSpread = null;
    }
    this.placeMounts();
    this.poseLight(t, o);
  }

  private placeMounts() {
    const m4 = new THREE.Matrix4();
    const off = new THREE.Matrix4();
    const all = this.order;
    for (const s of all)
      for (const pg of [s.left, s.right])
        for (const mt of pg.mounts) {
          let vis = false;
          const ls = this.leafState;
          if (!ls) {
            if (this.shownSpread === s) {
              this.surfaceFrame(pg.side, mt.x, mt.y, m4);
              vis = true;
            }
          } else {
            // which page is where during the turn
            const onStaticL = ls.fwd ? ls.from.left === pg : ls.to.left === pg;
            const onStaticR = ls.fwd ? ls.to.right === pg : ls.from.right === pg;
            const onLeafF = ls.fwd ? ls.from.right === pg : ls.to.right === pg;
            const onLeafB = ls.fwd ? ls.to.left === pg : ls.from.left === pg;
            if (onStaticL || onStaticR) {
              this.surfaceFrame(pg.side, mt.x, mt.y, m4);
              vis = true;
            } else if (onLeafF) {
              this.leafFrame(mt.x, mt.y, false, m4);
              vis = true;
            } else if (onLeafB) {
              // the back face: page-local x mirrors across the leaf
              this.leafFrame(-mt.x, mt.y, true, m4);
              const flip = new THREE.Matrix4().makeRotationY(Math.PI);
              m4.multiply(flip);
              vis = true;
            }
          }
          mt.g.visible = vis;
          if (vis) {
            off.makeTranslation(0, 0, mt.z);
            mt.g.matrix.copy(m4).multiply(off);
            mt.g.matrixWorldNeedsUpdate = true;
          }
        }
  }

  private poseLight(t: number, o: { morning?: number; candle?: number; flicker?: number }) {
    const L = this.light;
    const k = o.candle ?? 1;
    const fl = (o.flicker ?? 1) * (0.06 * noise1(t * 7.3, 3) + 0.035 * noise1(t * 17.1, 5) + 0.02 * noise1(t * 31.7, 9));
    const lev = Math.max(0, k * (1 + fl));
    L.candle.intensity = LIGHT.candleIntensity * lev;
    // the flame sways a few mm: the shadows breathe
    const sway = new THREE.Vector3(0.08 * noise1(t * 2.1, 11), 0.05 * noise1(t * 3.3, 12), 0.08 * noise1(t * 1.7, 13));
    L.candle.position.copy(LIGHT.candleAt).add(sway);
    L.flame.scale.set(1 + 0.08 * fl * 3, (1 + 0.12 * noise1(t * 5.1, 21)) * Math.max(0.001, k), 1 + 0.08 * fl * 3);
    L.flame.rotation.z = 0.06 * noise1(t * 2.3, 22);
    L.flame.visible = k > 0.02;
    this.flameMat.opacity = 0.85 * clamp01(k * 1.4);
    this.flameCore.opacity = 0.9 * clamp01(k * 1.4);
    const wax = (L.flame.userData as { wax: THREE.MeshStandardMaterial }).wax;
    wax.emissiveIntensity = 0.12 * lev;
    const mo = clamp01(o.morning ?? 0);
    L.window.intensity = LIGHT.windowIntensity + (LIGHT.morningIntensity - LIGHT.windowIntensity) * mo;
    L.window.color.set(LIGHT.windowColor).lerp(new THREE.Color(0xf2efe6), mo * 0.7);
    L.ambient.intensity = LIGHT.ambient * (1 + 2.5 * mo);
    for (const m of this.envMats) m.envMapIntensity = (m.userData.envBase ??= m.envMapIntensity) * (1 + 3 * mo);
  }

  // -------------------------------------------------------------- framings and anchors
  anchor(name: 'left' | 'right' | 'gutter' | 'candle') {
    if (name === 'candle') return LIGHT.candleAt.clone().applyMatrix4(this.group.matrixWorld);
    if (name === 'gutter') return this.surfacePoint(1, -W / 2, 0, 0).setX(0);
    return this.surfacePoint(name === 'left' ? -1 : 1, 0, 0, 0);
  }

  /**
   * Named camera framings (world). The camera stands on the reader's side (+z) above the desk.
   * 'plate': o.page (-1 | 1), o.x, o.y (page-local cm), o.size (cm of page across the frame's short side).
   */
  framing(name: 'spread' | 'left' | 'right' | 'gutter' | 'plate' | 'raking' | 'desk' | 'cover', portrait = false, o: { page?: -1 | 1; x?: number; y?: number; size?: number } = {}) {
    const pt = (side: number, x: number, y: number) => this.surfacePoint(side, x, y, 0);
    const look = (target: THREE.Vector3, dir: THREE.Vector3, dist: number, fov: number) => {
      const pos = target.clone().addScaledVector(dir.normalize(), dist);
      return { pos, target, fov, focus: dist };
    };
    const vfovFor = (sizeShort: number, dist: number) => (2 * Math.atan(sizeShort / 2 / dist) * 180) / Math.PI;
    switch (name) {
      case 'spread': {
        const tgt = new THREE.Vector3(0, 1.6, -0.5).applyMatrix4(this.group.matrixWorld);
        return portrait ? look(tgt, new THREE.Vector3(0, 1.0, 0.36), 78, 40) : look(tgt, new THREE.Vector3(0, 1.0, 0.42), 70, 34);
      }
      case 'left':
      case 'right': {
        const side = name === 'left' ? -1 : 1;
        const tgt = pt(side, 0, 0);
        return portrait ? look(tgt, new THREE.Vector3(-side * 0.04, 1, 0.3), 62, 34) : look(tgt, new THREE.Vector3(-side * 0.08, 1, 0.42), 52, 36);
      }
      case 'gutter': {
        const tgt = new THREE.Vector3(0, 1.2, 2).applyMatrix4(this.group.matrixWorld);
        return look(tgt, new THREE.Vector3(0, 0.55, 1), portrait ? 30 : 26, portrait ? 44 : 34);
      }
      case 'plate': {
        const side = o.page ?? 1;
        const tgt = pt(side, o.x ?? 0, o.y ?? 0);
        const size = o.size ?? 12;
        const dist = 30;
        return look(tgt, new THREE.Vector3(-side * 0.05, 1, 0.38), dist, vfovFor(size, dist) * (portrait ? 1.6 : 1));
      }
      case 'raking': {
        const tgt = pt(1, 0, 2);
        return look(tgt, new THREE.Vector3(0.12, 0.3, 1), portrait ? 36 : 30, portrait ? 46 : 32);
      }
      case 'desk': {
        const tgt = new THREE.Vector3(-8, 2, -2).applyMatrix4(this.group.matrixWorld);
        return look(tgt, new THREE.Vector3(0.05, 0.75, 0.7), portrait ? 130 : 105, portrait ? 44 : 36);
      }
      case 'cover':
      default: {
        const tgt = new THREE.Vector3(W / 2, 3, 0).applyMatrix4(this.group.matrixWorld);
        return look(tgt, new THREE.Vector3(-0.1, 0.9, 0.55), portrait ? 80 : 64, 36);
      }
    }
  }

  // -------------------------------------------------------------- movable parts
  /** a paper piece (its own small canvases): the base of every movable part */
  piece(w: number, h: number, o: { px?: number; draw?: Drawer; paint?: Drawer; back?: Drawer; cut?: Drawer; seed?: number } = {}) {
    const px = o.px ?? 80;
    const S = scaleFor(w, h, px);
    const SW = scaleFor(w, h, Math.max(16, px / 3));
    const [ic, ictx] = mkCanvas(w * px, h * px);
    ictx.fillStyle = '#000';
    ictx.fillRect(0, 0, ic.width, ic.height);
    ictx.globalCompositeOperation = 'lighter';
    ictx.fillStyle = ictx.strokeStyle = INKC.black;
    o.draw?.(ictx, S);
    const [wc, wctx] = mkCanvas(w * SW.px, h * SW.px);
    wctx.globalCompositeOperation = 'multiply';
    o.paint?.(wctx, SW);
    const inkT = mkTexture(ic, false);
    const washT = mkTexture(wc, false);
    washT.premultiplyAlpha = true;
    let cutT: THREE.CanvasTexture | null = null;
    if (o.cut) {
      const [cc, cctx] = mkCanvas(w * Math.min(px, 48), h * Math.min(px, 48));
      cctx.fillStyle = '#fff';
      o.cut(cctx, scaleFor(w, h, Math.min(px, 48)));
      cutT = mkTexture(cc, false);
    }
    const seed = 20 + ((w * 13.7 + h * 7.1 + (o.seed ?? 0)) % 50);
    const front = this.envMat(gdPaperMaterial({ size: [w, h], ink: inkT, wash: washT, cut: cutT, seed, age: 0.7 }), 0.02);
    let backMat: THREE.MeshStandardMaterial;
    if (o.back) {
      const [bc, bctx] = mkCanvas(w * px, h * px);
      bctx.fillStyle = '#000';
      bctx.fillRect(0, 0, bc.width, bc.height);
      bctx.globalCompositeOperation = 'lighter';
      bctx.fillStyle = bctx.strokeStyle = INKC.black;
      o.back(bctx, S);
      backMat = this.envMat(gdPaperMaterial({ size: [w, h], ink: mkTexture(bc, false), cut: cutT, seed: seed + 3, age: 0.8, side: THREE.BackSide, flipU: true }), 0.02);
    } else backMat = this.envMat(gdPaperMaterial({ size: [w, h], cut: cutT, seed: seed + 3, age: 0.8, side: THREE.BackSide, flipU: true }), 0.02);
    return { front, back: backMat, S, ink: ic, wash: wc, inkT, washT, cutT };
  }

  /** a volvelle: a paper disc on a knotted thread pivot (see the header) */
  volvelle(page: GdPage, o: { x: number; y: number; r: number; draw: Drawer; paint?: Drawer; back?: Drawer; px?: number }) {
    const root = page.mount(o.x, o.y, 0);
    const disc = new THREE.Group();
    disc.position.z = 0.03;
    root.add(disc);
    const p = this.piece(o.r * 2, o.r * 2, { px: o.px ?? 90, draw: o.draw, paint: o.paint, back: o.back, cut: (c, S) => {
      c.beginPath();
      c.arc(S.x(0), S.y(0), S.s(o.r), 0, Math.PI * 2);
      c.fill();
    } });
    const geo = new THREE.CircleGeometry(o.r, 96);
    const f = new THREE.Mesh(geo, p.front);
    const b = new THREE.Mesh(geo, p.back);
    // the disc's cut edge: a thin paper wall
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(o.r, o.r, 0.025, 96, 1, true), this.envMat(new THREE.MeshStandardMaterial({ color: 0xcdbb94, roughness: 0.95 }), 0.02));
    rim.rotation.x = Math.PI / 2;
    rim.position.z = -0.0125;
    for (const m of [f, b, rim]) {
      m.castShadow = true;
      m.receiveShadow = true;
      disc.add(m);
    }
    // the thread: a knot on top, two cut tails
    const thread = this.envMat(new THREE.MeshStandardMaterial({ color: 0xcfc1a0, roughness: 0.85 }), 0.02);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.09, 0.035, 48, 6, 2, 3), thread);
    knot.position.z = 0.1;
    root.add(knot);
    for (const [ang, len] of [[0.6, 0.55], [2.3, 0.42]]) {
      const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0.1), new THREE.Vector3(Math.cos(ang) * len * 0.5, Math.sin(ang) * len * 0.5, 0.08), new THREE.Vector3(Math.cos(ang + 0.3) * len, Math.sin(ang + 0.3) * len, 0.05)]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.022, 5, false), thread);
      tail.castShadow = true;
      root.add(tail);
    }
    knot.castShadow = true;
    return {
      group: root,
      disc,
      set(angle: number) {
        disc.rotation.z = angle;
      },
    };
  }

  /** a flap glued along one edge (see the header) */
  flap(page: GdPage, o: { x: number; y: number; w: number; h: number; hinge: 'top' | 'bottom' | 'left' | 'right'; draw: Drawer; paint?: Drawer; back?: Drawer; px?: number }) {
    const root = page.mount(o.x, o.y, 0.02);
    const p = this.piece(o.w, o.h, { px: o.px ?? 80, draw: o.draw, paint: o.paint, back: o.back });
    const geo = new THREE.PlaneGeometry(o.w, o.h, 24, 24);
    const base = (geo.getAttribute('position') as THREE.BufferAttribute).clone();
    const f = new THREE.Mesh(geo, p.front);
    const b = new THREE.Mesh(geo, p.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
    const hinge = o.hinge;
    // hinge axis in flap-local coords: distance from the hinge edge along `d`
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const set = (open: number) => {
      const a = clamp01(open) * Math.PI * 0.92;
      const curl = Math.sin(clamp01(open) * Math.PI) * 0.35;
      const L = hinge === 'top' || hinge === 'bottom' ? o.h : o.w;
      for (let i = 0; i < pos.count; i++) {
        const x = base.getX(i), y = base.getY(i);
        // d: distance from the hinge edge
        const d = hinge === 'top' ? o.h / 2 - y : hinge === 'bottom' ? y + o.h / 2 : hinge === 'left' ? x + o.w / 2 : o.w / 2 - x;
        // bend: the angle grows along d (theta = a + k d), so the free edge bows open a little (a curl)
        const k = curl / L;
        const along = Math.abs(k) < 1e-5 ? d * Math.cos(a) : (Math.sin(a + k * d) - Math.sin(a)) / k;
        const up = Math.abs(k) < 1e-5 ? d * Math.sin(a) : (Math.cos(a) - Math.cos(a + k * d)) / k;
        let nx = x, ny = y;
        if (hinge === 'top') ny = o.h / 2 - along;
        else if (hinge === 'bottom') ny = -o.h / 2 + along;
        else if (hinge === 'left') nx = -o.w / 2 + along;
        else nx = o.w / 2 - along;
        pos.setXYZ(i, nx, ny, up);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
    set(0);
    return { group: root, set };
  }

  /** a pull-tab: a paper strip sliding through two slits (see the header) */
  pullTab(page: GdPage, o: { x: number; y: number; w: number; len: number; dir: [number, number]; travel: number; draw: Drawer; paint?: Drawer; px?: number }) {
    const root = page.mount(o.x, o.y, 0.015);
    const ang = Math.atan2(o.dir[1], o.dir[0]);
    root.rotation.z = ang;
    const slide = new THREE.Group();
    root.add(slide);
    const p = this.piece(o.len, o.w, { px: o.px ?? 70, draw: o.draw, paint: o.paint });
    const geo = new THREE.PlaneGeometry(o.len, o.w);
    const f = new THREE.Mesh(geo, p.front);
    f.castShadow = f.receiveShadow = true;
    slide.add(f);
    // the slits: two dark cuts in the page the strip passes under (drawn on the page's ink)
    const S = page.S;
    page.draw((c) => {
      c.save();
      c.translate(S.x(o.x), S.y(o.y));
      c.rotate(-ang);
      c.fillStyle = INKC.black;
      for (const sx of [-o.len / 2 - 0.25, o.len / 2 + o.travel + 0.25]) c.fillRect(S.s(sx) - S.s(0.03), -S.s(o.w / 2 + 0.15), S.s(0.06), S.s(o.w + 0.3));
      c.restore();
    });
    return {
      group: root,
      set(u: number) {
        slide.position.x = clamp01(u) * o.travel;
      },
    };
  }

  /** a cut-out standing up off the page on its fold (see the header) */
  fold(page: GdPage, o: { x: number; y: number; w: number; h: number; draw: Drawer; paint?: Drawer; cut?: Drawer; back?: Drawer; px?: number }) {
    const root = page.mount(o.x, o.y, 0.01);
    const hinge = new THREE.Group();
    root.add(hinge);
    const p = this.piece(o.w, o.h, { px: o.px ?? 90, draw: o.draw, paint: o.paint, back: o.back, cut: o.cut ?? ((c, S) => {
      c.fillRect(0, 0, S.s(o.w), S.s(o.h));
    }) });
    const geo = new THREE.PlaneGeometry(o.w, o.h);
    geo.translate(0, o.h / 2, 0);
    const f = new THREE.Mesh(geo, p.front);
    const b = new THREE.Mesh(geo, p.back);
    for (const m of [f, b]) {
      m.castShadow = m.receiveShadow = true;
      if (p.cutT) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: p.cutT, alphaTest: 0.5 });
      hinge.add(m);
    }
    // the fold tab glued to the page under it
    const tab = new THREE.Mesh(new THREE.PlaneGeometry(o.w * 0.7, 0.8), this.envMat(gdPaperMaterial({ size: [o.w * 0.7, 0.8], seed: 7, age: 0.6 }), 0.02));
    tab.position.set(0, -0.4, 0.005);
    tab.receiveShadow = true;
    root.add(tab);
    return {
      group: root,
      hinge,
      set(raise: number) {
        // flat on the page (lying head-up the page) at 0, upright at 1
        hinge.rotation.x = clamp01(raise) * Math.PI * 0.5 - 0.0;
        hinge.visible = true;
      },
    };
  }
}

export type Drawer = (c: CanvasRenderingContext2D, S: Scale) => void;

// ---------------------------------------------------------------- textures (canvas)
let woodT: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;
/** oiled oak: long grain, rays (oak's flecks), a few darker figure lines */
function woodTextures() {
  if (woodT) return woodT;
  const N = 1024;
  const [cv, c] = mkCanvas(N, N);
  const [bv, b] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  const bimg = b.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N;
      // grain runs along x; tileable via torus noise
      const wob = vnoise2(Math.cos(u * 6.283) * 1.2 + 5, Math.sin(u * 6.283) * 1.2 + v * 9, 3) * 0.35 + vnoise2(Math.sin(u * 6.283) * 0.8, v * 3, 4) * 0.5;
      const ring = 0.5 + 0.5 * Math.sin((v * 46 + wob) * 6.283);
      const fine = vnoise2(Math.cos(u * 6.283) * 60 + Math.sin(u * 6.283) * 20, v * 520, 5);
      const ray = Math.pow(vnoise2(Math.cos(u * 6.283) * 14, v * 140, 6), 7) * 2.2;
      const g = 0.5 + 0.22 * Math.pow(ring, 3) + 0.18 * fine + 0.25 * ray;
      const i = (y * N + x) * 4;
      img.data[i] = Math.round(255 * Math.min(1, 0.27 * g));
      img.data[i + 1] = Math.round(255 * Math.min(1, 0.17 * g));
      img.data[i + 2] = Math.round(255 * Math.min(1, 0.1 * g));
      img.data[i + 3] = 255;
      const bh = Math.round(255 * (0.5 + 0.25 * ring + 0.2 * fine));
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bh;
      bimg.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  b.putImageData(bimg, 0, 0);
  woodT = { map: mkTexture(cv, true, true), bump: mkTexture(bv, false, true) };
  return woodT;
}

let leatherT: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null;
/** dark calf over boards: pebbled grain, scuffs, a blind-tooled double fillet panel */
function leatherTextures() {
  if (leatherT) return leatherT;
  const N = 1024;
  const [cv, c] = mkCanvas(N, N);
  const [bv, b] = mkCanvas(N, N);
  const img = c.createImageData(N, N);
  const bimg = b.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const n = vnoise2(x / 6, y / 6, 1) * 0.5 + vnoise2(x / 2.2, y / 2.2, 2) * 0.3 + vnoise2(x / 40, y / 40, 3) * 0.2;
      const scuff = Math.pow(vnoise2(x / 90, y / 25, 4), 4);
      const g = 0.75 + 0.3 * n + 0.6 * scuff;
      const i = (y * N + x) * 4;
      img.data[i] = Math.round(255 * Math.min(1, 0.2 * g));
      img.data[i + 1] = Math.round(255 * Math.min(1, 0.11 * g));
      img.data[i + 2] = Math.round(255 * Math.min(1, 0.06 * g));
      img.data[i + 3] = 255;
      const bh = Math.round(255 * (0.4 + 0.5 * n));
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = bh;
      bimg.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  b.putImageData(bimg, 0, 0);
  // blind tooling: two fillets round a panel (pressed: darker, lower)
  for (const [ctx, col] of [[c, 'rgba(10,5,2,0.55)'], [b, 'rgba(0,0,0,0.9)']] as const) {
    ctx.strokeStyle = col;
    for (const [m, lw] of [[60, 6], [80, 3], [170, 3]] as const) {
      ctx.lineWidth = lw;
      ctx.strokeRect(m, m, N - 2 * m, N - 2 * m);
    }
  }
  leatherT = { map: mkTexture(cv, true), bump: mkTexture(bv, false) };
  return leatherT;
}

let edgeT: THREE.CanvasTexture | null = null;
/** the text block's edges: a stack of leaves (fine lines), sprinkled red, darker with dust */
function edgeTexture() {
  if (edgeT) return edgeT;
  const N = 1024;
  const [cv, c] = mkCanvas(N, N);
  c.fillStyle = '#cdb98f';
  c.fillRect(0, 0, N, N);
  // leaves: horizontal lines (v = height)
  for (let i = 0; i < 260; i++) {
    const y = (i / 260) * N + (h2(i, 1) - 0.5) * 2;
    c.strokeStyle = `rgba(80,60,35,${0.18 + 0.25 * h2(i, 2)})`;
    c.lineWidth = 0.8 + h2(i, 3) * 1.2;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= N; x += 64) c.lineTo(x, y + (vnoise2(x / 200, i, 4) - 0.5) * 3);
    c.stroke();
  }
  // red sprinkle
  for (let k = 0; k < 9000; k++) {
    c.fillStyle = `rgba(150,40,22,${0.25 + 0.45 * h2(k, 5)})`;
    c.beginPath();
    c.arc(h2(k, 6) * N, h2(k, 7) * N, 0.6 + 1.6 * h2(k, 8), 0, Math.PI * 2);
    c.fill();
  }
  edgeT = mkTexture(cv, true, true);
  return edgeT;
}
