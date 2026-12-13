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
 * Pure function of time. book.shown(t) → { from, to, u } for the caller's own timing. update(t, { through }) lets a
 * turning leaf's far face glow with the candle light passing through the paper (for fast turns: no dark strobe).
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
 *   book.flap(page, { x, y, w, h, hinge: 'top'|'bottom'|'left'|'right', draw, paint?, back?, z?, cut? }) → f.set(open 0..1)  (z: hinge height off the page, default 0.02;
 *       cut(c, S): the flap's outline (alpha), as fold's; its contact shadow follows it)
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

/** debug: ?gdbare hides every book mesh but the two pages (to tell the book's meshes from a caller's) */
const DEBUG_BARE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('gdbare');

// ---------------------------------------------------------------- dimensions (cm)
/** the things on the desk round the book (GdBook › buildDeskProps), world cm */
export const DESK_PROPS = {
  ink: { x: -33, z: -5 },
  books: { x: -46, z: -33, rot: 0.42 },
  crucible: { x: 43, z: -38 },
  pigs: [[6.5, 2.0, 0.5, 0], [8.4, -1.2, 0.2, 0], [7.2, 0.3, 0.35, 1.5]] as [number, number, number, number][],
  dividers: { x: 30, z: 21, rot: 0.7 },
};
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

/**
 * Sweep 10, cut card has a thickness. Where the eye looks past a cut-out's outline at a slant it sees the card's wall:
 * the pale core under the printed face, lit from its own side (a bright hairline toward the flame, a dim one away from
 * it). Drawn in the paper shader for every piece with a `cut` outline, with no new geometry: the eye's ray is followed
 * `thick` cm into the card. `?card=0` on the studio URL shows the film without it.
 *  - thick: the card's thickness in cm (0 = off; a sturdy pop-up's board);
 *  - graze: the smallest cosine of the view angle the wall is drawn for (at a glancing view the wall is never wider
 *    than thick / graze);
 *  - core: the core's colour: paler and less yellow than the aged, printed face.
 *  - turn: how far the wall's light turns from the face's to a square-cut wall's (1 = square cut: white toward the
 *    flame, near black away from it; lower is calmer, 0 = lit as the face);
 *  - slope: the reach (cm) over which the outline's direction is read for the wall's light (wider = smoother along a
 *    slanted or curved edge).
 */
export const CARD = { thick: 0.08, graze: 0.3, core: [0.9, 0.86, 0.76], turn: 0.7, slope: 0.12 };
const CARD_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('card') === '0';
/** the cut edge's colour for a piece with a modelled edge (gd-figures' cards): CARD.core, or `before` under ?card=0 */
export function cardCore(before: THREE.ColorRepresentation) {
  return CARD_OFF ? new THREE.Color(before) : new THREE.Color().setRGB(CARD.core[0], CARD.core[1], CARD.core[2]);
}

/** ink channels for page.draw: R = warm black ink, G = rubric red, B = gold leaf (composited 'lighter') */
export const INKC = { black: '#ff0000', red: '#00ff00', gold: '#0000ff', all: '#ffffff' };

/** the book's printed colours (linear-ish albedos used in the shaders) */
const INK_RGB = [0.028, 0.022, 0.018];
const RED_RGB = [0.52, 0.09, 0.045];
/** a reader's note in red ink (the bill's total, the film's point: "COST: MORE THAN ALL THE GOLD IT WILL EVER MAKE") is a
 *  darker vermilion than the printed red, written with a heavier pen (`note(..., { weight })`): thin, in RED_RGB, its strokes
 *  only half covered the paper at a reading distance and it read pale orange on the cream (sweep 9, critic #20) */
const NOTE_RED_RGB = [0.22, 0.02, 0.012];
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
    float cock = fbm3(vec3(p * 0.13, uGdSeed + 9.0));
    float plateH = -0.022 * pl.x;
    return flatK * (0.0032 * laid + 0.0011 * chain + 0.0045 * fib) + 0.014 * cock + plateH;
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
    base *= 1.0 - 0.024 * laid * (1.0 - smoothstep(0.25, 0.6, aa * 9.2));
    float cx = p.x / 2.5 + 0.18 * vnoise(vec3(p.y * 0.12, 3.0, uGdSeed)) + 0.37;
    float chain = exp(-pow((fract(cx) - 0.5) * 2.5 / 0.12, 2.0));
    base *= 1.0 - 0.016 * chain;
    // fine mottle (the pulp's fibres at macro)
    base *= 0.975 + 0.05 * fbm3(vec3(p * 24.0, uGdSeed + 13.0));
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
  uniform sampler2D tGdNote;
  uniform float uGdHasNote;
  uniform float uGdNoteRev[8];
  uniform float uGdNoteInk[8];
  uniform float uGdHasInk;
  uniform float uGdHasWash;
  uniform float uGdHasCut;
  uniform float uGdCardT;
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
  // the cut outline; past it the eye may still meet the card's wall (CARD): its ray, followed uGdCardT cm into the card
  float gdWall = 0.0;
  vec3 gdWallN = vec3(0.0, 0.0, 1.0);
  vec3 gdVp = -vViewPosition;
  vec3 gdDp1 = dFdx(gdVp), gdDp2 = dFdy(gdVp);
  vec2 gdDu1 = dFdx(vGdUvRaw), gdDu2 = dFdy(vGdUvRaw);
  if (uGdHasCut > 0.5 && texture2D(tGdCut, vGdUvRaw).a < 0.5) {
    if (uGdCardT <= 0.0) discard;
    vec3 gdNg = normalize(cross(gdDp1, gdDp2));
    vec3 gdP2 = cross(gdDp2, gdNg), gdP1 = cross(gdNg, gdDp1);
    float gdDet = dot(gdDp1, gdP2);
    if (abs(gdDet) < 1e-12) discard;
    // the view-space gradients of u and v on the card, and the eye's ray
    vec3 gdGu = (gdP2 * gdDu1.x + gdP1 * gdDu2.x) / gdDet;
    vec3 gdGv = (gdP2 * gdDu1.y + gdP1 * gdDu2.y) / gdDet;
    vec3 gdRay = normalize(gdVp);
    vec2 gdOff = vec2(dot(gdGu, gdRay), dot(gdGv, gdRay)) * (uGdCardT / max(abs(dot(gdNg, gdRay)), ${CARD.graze.toFixed(3)}));
    // (read at a named level: inside this branch the lens's own choice of level is undefined at the outline, and a
    // coarse one draws the wall in beads)
    if (max(textureLod(tGdCut, vGdUvRaw + gdOff, 0.0).a, textureLod(tGdCut, vGdUvRaw + 0.5 * gdOff, 0.0).a) < 0.5) discard;
    gdWall = 1.0;
    // the wall faces down the outline's slope (out of the card); where the slope is too faint, back along the ray
    vec2 gdQ = vGdUvRaw + 0.5 * gdOff;
    // (a wide, blurred slope: read at the outline's own texels, a slanted edge's stair steps turn the wall's light
    // on and off along it, a beaded line)
    vec2 gdE = ${CARD.slope.toFixed(3)} / uGdSize;
    float gdAu = textureLod(tGdCut, gdQ + vec2(gdE.x, 0.0), 2.5).a - textureLod(tGdCut, gdQ - vec2(gdE.x, 0.0), 2.5).a;
    float gdAv = textureLod(tGdCut, gdQ + vec2(0.0, gdE.y), 2.5).a - textureLod(tGdCut, gdQ - vec2(0.0, gdE.y), 2.5).a;
    vec3 gdSlope = gdGu * (gdAu / gdE.x) + gdGv * (gdAv / gdE.y);
    vec3 gdBack = -(gdRay - gdNg * dot(gdNg, gdRay));
    vec3 gdFace = dot(gdNg, gdRay) < 0.0 ? gdNg : -gdNg;
    gdWallN = normalize(mix(gdFace, normalize(dot(gdSlope, gdSlope) > 1e-8 ? -gdSlope : gdBack), ${CARD.turn.toFixed(3)}));
  }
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
      float dens = clamp(a * uGdWashK * (0.95 + 0.34 * gran + 0.8 * pool), 0.0, 1.0);
      // a little richer than the pigment's own swatch: real hand-colour reads saturated against the paper
      float pl = dot(pig, vec3(0.299, 0.587, 0.114));
      pig = clamp(mix(vec3(pl), pig, 1.3), 0.0, 1.0);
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
  // a reader's notes, written into the paper in iron-gall ink, revealed as the pen goes (R ink, G order, B which note)
  if (uGdHasNote > 0.5) {
    vec3 nt = texture2D(tGdNote, vGdUv).rgb;
    if (nt.r > 0.004) {
      int ni = int(clamp(floor(nt.b * 8.0), 0.0, 7.0));
      float rev = 0.0, inkKind = 0.0;
      for (int i = 0; i < 8; i++) if (i == ni) { rev = uGdNoteRev[i]; inkKind = uGdNoteInk[i]; }
      // 0 iron-gall brown, 1 black, 2 red
      vec3 nInk = inkKind < 0.5 ? vec3(0.048, 0.027, 0.015) : inkKind < 1.5 ? vec3(${INK_RGB.join(', ')}) : vec3(${NOTE_RED_RGB.join(', ')});
      float wrote = 1.0 - smoothstep(rev - 0.012, rev + 0.002, nt.g);
      float fresh = rev < 0.999 ? exp(-max(0.0, rev - nt.g) * 40.0) * step(nt.g, rev) : 0.0;
      float tooth = vnoise(vec3(gdP * 120.0, 11.0));
      float k = clamp(nt.r * wrote * (0.9 + 0.15 * tooth), 0.0, 1.0);
      gdCol = mix(gdCol, nInk * (1.0 - 0.3 * fresh), k);
      gdInkAmt = max(gdInkAmt, k * 0.7);
    }
  }
  // the card's wall: the pale core, no print
  if (gdWall > 0.5) {
    gdCol = vec3(${CARD.core.map((v) => v.toFixed(3)).join(', ')}) * (0.93 + 0.1 * vnoise(vec3(gdP * 60.0, uGdSeed + 9.0)));
    gdGold = 0.0;
    gdInkAmt = 0.0;
  }
  diffuseColor.rgb = gdCol;
`;

/** a turning leaf's light cap (LEAF_CAP): the candle's Lambert light over distance^decay at this point, against what
 *  the open page gets at the same x/z; the whole outgoing light (diffuse, sheen, glow) is scaled down to fit */
const PAPER_FRAG_CAP = /* glsl */ `
  if (uGdCap > 0.0) {
    vec3 gdL = uGdCandle - vGdW;
    float gdR = length(gdL);
    float gdLit = max(0.0, dot(normalize(vGdN), gdL / gdR)) / pow(gdR, uGdDecay);
    vec3 gdLf = uGdCandle - vec3(vGdW.x, uGdPageY, vGdW.z);
    float gdRf = length(gdLf);
    float gdRef = max(0.0, gdLf.y / gdRf) / pow(gdRf, uGdDecay);
    // THRU_CAP: the light passing through the leaf (its emissive glow) held to uGdThruCap x what the open page sends
    // back from the candle at the same place, paper for paper
    // (channel by channel, so the capped leaf takes the candle's colour as the page does)
    if (uGdThruCap > 0.0) {
      vec3 gdPage = diffuseColor.rgb * uGdCandleI * (gdRef * RECIPROCAL_PI * uGdThruCap);
      outgoingLight -= max(vec3(0.0), totalEmissiveRadiance - gdPage);
    }
    outgoingLight *= mix(1.0, min(1.0, uGdCap * gdRef / max(gdLit, 1e-12)), uGdCapK);
  }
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
  if (gdWall > 0.5) normal = gdWallN;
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
    tGdNote: { value: null as THREE.Texture | null },
    uGdHasNote: { value: 0 },
    uGdNoteRev: { value: [0, 0, 0, 0, 0, 0, 0, 0] },
    uGdNoteInk: { value: [0, 0, 0, 0, 0, 0, 0, 0] },
    uGdHasInk: { value: o.ink ? 1 : 0 },
    uGdHasWash: { value: o.wash ? 1 : 0 },
    uGdHasCut: { value: o.cut ? 1 : 0 },
    /** the card's thickness in cm (CARD.thick): the wall seen past a cut outline; 0 = a card with no thickness */
    uGdCardT: { value: o.cut && !CARD_OFF ? CARD.thick : 0 },
    uGdWashK: { value: 1 },
    uGdInkK: { value: 1 },
    /** light passing through the leaf (a page held up to the candle glows from behind); the book sets it on a turning leaf */
    uGdGlow: { value: 0 },
    /** on a turning leaf (the book sets it): each point's candle light held to uGdCap x the light the open page gets
     *  at the same place (0 = off), eased in by uGdCapK; the candle's and the page's world position */
    uGdCap: { value: 0 },
    uGdCapK: { value: 0 },
    uGdCandle: { value: new THREE.Vector3() },
    uGdPageY: { value: 0 },
    uGdDecay: { value: 2 },
    /** THRU_CAP (the book sets them on a turning leaf): the cap on the light through the leaf, x the open page's
     *  candle light (0 = off), and the candle's colour x intensity */
    uGdThruCap: { value: 0 },
    uGdCandleI: { value: new THREE.Vector3() },
  };
  m.userData.gd = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vGdW;\nvarying vec3 vGdN;\n' + PAPER_VERT_PARS + sh.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n' + PAPER_VERT_MAIN)
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vGdW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vGdN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = PAPER_FRAG_PARS + sh.fragmentShader
      .replace('#include <map_fragment>', PAPER_FRAG_MAP)
      .replace('#include <opaque_fragment>', PAPER_FRAG_CAP + '\n#include <opaque_fragment>')
      .replace('#include <metalnessmap_fragment>', PAPER_FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', PAPER_FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.82, 0.6) * uGdGlow;');
    sh.fragmentShader = 'uniform float uGdGlow, uGdCap, uGdCapK, uGdPageY, uGdDecay, uGdThruCap;\nuniform vec3 uGdCandle, uGdCandleI;\nvarying vec3 vGdW;\nvarying vec3 vGdN;\n' + sh.fragmentShader;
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
    float patchy = smoothstep(0.25, 0.6, vnoise(vGdO * 2.2 + 9.0) + 0.35);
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
  /**
   * A marginal note that WRITES ITSELF between t0 and t1 (song s): a reader's hand in brown iron-gall ink
   * (o.hand, default) or the book's printed italic side-note (o.hand = false: printed into the page's ink, simply
   * there). A leading '☞' is drawn as a pen manicule. Box in page cm (x, y = top-left). Hand notes are written into
   * the page itself (its own note texture: the ink, the order the pen made it, which note), so they lie in the paper,
   * follow its curve, light and page turns; the book reveals them. Up to 8 hand notes a page.
   */
  note(text: string, box: FitBox, o: { t0?: number; t1?: number; hand?: boolean; size?: number; align?: 'left' | 'center' | 'right'; lines?: number; ink?: 'black' | 'red' | 'brown'; id?: string; weight?: number } = {}) {
    const hand = o.hand ?? true;
    const idx = this.notes.length;
    if (hand && idx >= 8) return { reveal: () => 1 };
    const S = this.S;
    let c: CanvasRenderingContext2D;
    if (hand) {
      if (!this.noteCanvas) {
        const [cv, cx] = mkCanvas(this.ink.width, this.ink.height);
        cx.fillStyle = '#000';
        cx.fillRect(0, 0, cv.width, cv.height);
        this.noteCanvas = cv;
        this.noteTex = mkTexture(cv, false);
        for (const m of [this.material, this.backMaterial]) {
          const U = m.userData.gd;
          U.tGdNote.value = this.noteTex;
          U.uGdHasNote.value = 1;
        }
      }
      c = this.noteCanvas.getContext('2d')!;
    } else c = this.ictx;
    c.save();
    let body = text;
    const mani = body.startsWith('☞');
    if (mani) body = body.slice(1).trim();
    const bx = S.x(box.x), by = S.y(box.y), bw = S.s(box.w), bh = S.s(box.h);
    const sizePx = S.s(o.size ?? 0.5) / 0.7;
    const maniW = mani ? sizePx * 1.25 : 0;
    const fo: FitOptions = {
      id: o.id ?? `gold/note/${this.name}/${body.slice(0, 18)}`,
      family: 'Fraunces',
      weight: o.weight ?? (hand ? 560 : 440),
      italic: true,
      maxSize: sizePx,
      minSize: S.s(0.14),
      align: o.align ?? 'left',
      valign: 'top',
      maxLines: o.lines,
      padding: 2,
      lineHeight: 1.12,
    };
    const r = fitText(c, body, { x: bx + maniW, y: by, w: bw - maniW, h: bh }, fo);
    const n = Math.max(1, r.lines.length);
    c.globalCompositeOperation = 'lighter';
    if (hand) {
      // which note (B) over its box, and the writing order (G): each line in turn, left to right, the manicule first
      c.fillStyle = `rgb(0,0,${Math.round(((idx + 0.5) / 8) * 255)})`;
      c.fillRect(bx, by, bw, bh);
      r.lines.forEach((ln, i) => {
        const x0 = mani && i === 0 ? bx : ln.x;
        const g = c.createLinearGradient(x0, 0, ln.x + ln.w, 0);
        const a = (i + (mani && i === 0 ? 0 : 0.02)) / n, b2 = (i + 1) / n;
        g.addColorStop(0, `rgb(0,${Math.round(a * 255)},0)`);
        g.addColorStop(1, `rgb(0,${Math.round(b2 * 255)},0)`);
        c.fillStyle = g;
        c.fillRect(x0, ln.y - r.size * 1.0, ln.x + ln.w - x0 + r.size * 0.2, r.size * 1.35);
      });
    }
    // the ink (R; or the page's black ink for a printed side-note): letter by letter, a hand's wobble and pressure
    const inkCol = hand ? '#ff0000' : o.ink === 'red' ? INKC.red : INKC.black;
    c.fillStyle = inkCol;
    c.font = r.font;
    let k = 0;
    for (const ln of r.lines) {
      let x = ln.x;
      for (const ch of ln.text) {
        const wch = c.measureText(ch).width;
        if (hand) {
          c.save();
          c.globalAlpha = 0.82 + 0.18 * h2(k, 3);
          c.translate(x, ln.y + (h2(k, 1) - 0.5) * r.size * 0.05);
          c.rotate((h2(k, 2) - 0.5) * 0.06);
          c.fillText(ch, 0, 0);
          c.restore();
        } else c.fillText(ch, x, ln.y);
        x += wch;
        k++;
      }
    }
    if (mani && r.lines[0]) drawManicule(c, bx, r.lines[0].y - r.size * 0.62, maniW * 0.9, inkCol, hand);
    c.restore();
    if (!hand) {
      this.inkTex.needsUpdate = true;
      return { reveal: () => 1 };
    }
    this.noteTex!.needsUpdate = true;
    const kind = o.ink === 'black' ? 1 : o.ink === 'red' ? 2 : 0;
    for (const m of [this.material, this.backMaterial]) (m.userData.gd.uGdNoteInk.value as number[])[idx] = kind;
    const t0 = o.t0 ?? -1e9, t1 = o.t1 ?? t0 + 1.2;
    this.notes.push({ t0, t1 });
    return { reveal: (t: number) => clamp01((t - t0) / Math.max(0.01, t1 - t0)) };
  }
  /** pose the notes' writing at t (the book calls this) */
  updateNotes(t: number) {
    if (!this.notes.length) return;
    for (const m of [this.material, this.backMaterial]) {
      const rv = m.userData.gd.uGdNoteRev.value as number[];
      this.notes.forEach((nt, i) => (rv[i] = clamp01((t - nt.t0) / Math.max(0.01, nt.t1 - nt.t0))));
    }
  }
  readonly notes: { t0: number; t1: number }[] = [];
  private noteCanvas: HTMLCanvasElement | null = null;
  private noteTex: THREE.CanvasTexture | null = null;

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
  // in the middle of a book the page plunges into a deep gutter; near the front (a thick side) the first leaf stays
  // high on its block and only curls down into the joint
  const y0 = Math.max(T - 1.5, 0.16 * T + 0.04);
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

/** the leaf's swing (0 lying right … 1 lying left) at arc length s from the spine and page height y, pose u and curl (as poseLeaf) */
function leafW(u: number, s: number, y: number, curl = 1) {
  const beta = LEAF_CURL * curl * Math.sin(2 * Math.PI * clamp01(u));
  const corner = 1 + 0.35 * (0.5 - y / H);
  const w = clamp01(u + beta * (s / W) * corner);
  return w * w * (3 - 2 * w);
}

/** the last pose u (0 lying right … 1 lying left) at which a leaf's free edge is still short of `tip` of its swing
 *  (leafW at the fore-edge, mid-height): from there on its shadow leaves the far page (TURN_SHADE) */
const TIP_CLEAR = new Map<string, number>();
function tipClear(curl: number, tip: number) {
  const key = `${curl}:${tip}`;
  let u = TIP_CLEAR.get(key);
  if (u === undefined) {
    u = 1;
    while (u > 0.5 && leafW(u - 0.005, W, 0, curl) >= tip) u -= 0.005;
    TIP_CLEAR.set(key, u);
  }
  return u;
}

/** how far a turning leaf's free edge leads as it lifts and lags as it lands (of the swing; a turn's `curl` scales it:
 * a page bearing pop-up folds is stiff card and turns with `curl` near 0, so a fold glued across it stays on the paper) */
const LEAF_CURL = 0.42;
/** a mount on the page a turning leaf is landing on hides once the leaf's swing over it passes this (0..1) */
const COVERED_HIDE = 0.97;

/** how much candle light passes through a turning leaf at its upright moment */
const LEAF_GLOW = 0.32;
/**
 * Sweep 10 round 3, light through standing card (LEAF_GLOW's idea, for the pop-up's standing folds): a fold() piece
 * that stands between the lens and a light (the morning's window shaft behind the stage and the rocket, 123-173; the
 * candle behind a fold at the page's foot) was a flat grey on the side we see. Paper lets light through: each face
 * now glows with `k` of the light falling on the other face (the candle, the shaft, the window; the paper shader's
 * warm uGdGlow, set per fold every frame in poseThru). The card's own shadow can't be told from another's in the
 * shadow maps, so this light is unshadowed: `gobo` is the share of the shaft a card takes on average through the
 * window's leads. A fold lying on the page takes none (its far face is on the paper). `?thru=0` on the studio URL
 * shows the film without it.
 */
export const CARD_THRU = { k: 0.22, gobo: 0.5 };
const THRU_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('thru') === '0';
// (update's `through`, opt-in, e.g. a fast riffle; mv-flash 2026-10-26: paper's real translucency on a turning leaf.
// The face turned away from the candle glows with the light passing through it, `through` x how squarely the other
// face meets the candle (x the candle's level), so a leaf standing between the lens and the page is warm paper, never
// a dark slab that strobes against the lit spread as leaf after leaf goes by. As the leaf passes edge-on to the flame,
// just before it lands, neither face meets the candle: LEAF_GRAZE (x through) keeps it softly lit there, within
// GRAZE_BAND of edge-on, as a flame of real size and the paper's scatter do.)
const LEAF_GRAZE = 0.9;
const GRAZE_BAND = 0.35;
/** a turning leaf never takes more than LEAF_CAP x the candle light the open page gets at the same place (0 = off):
 *  a leaf rising toward the flame, and above all its lagging free edge as it lands, turns square on to it and comes
 *  nearer, up to ~3x the page's light, and burned out white. mv-1516 (review-c No. 15 item 2): that flare and its
 *  bloom washed out the cream lyric banner over it (84.5 "Why are you so sure", 110.5 "There is no winner", both
 *  aspects); now a turning leaf is warm lit paper a touch brighter than the page, its edge crisp, and the banner stays
 *  clear. Per pixel in the paper shader (PAPER_FRAG_CAP), on the turning leaf only, eased in over the first and last
 *  LEAF_CAP_EASE of the turn (sin(pi u)), so a turn starts and lands without a step. Off on a leaf lit through
 *  (update's `through`: the riffle, v2's turn in), whose balance against the spread is set for photosensitivity,
 *  unless the section passes `cap: true` (v1's turn back, ch1's two turns).
 *  THRU_CAP (sweep 10 round 8, critic 8 defect 1; update's `thruCap`, 0 = off): the cap above holds only the face the
 *  candle falls on. The other face is lit by the light passing through the paper (LEAF_GLOW and `through`: an
 *  emissive glow, a fixed share of the paper's own colour whatever the candle gives the page), and on a blank back it
 *  burned out to a white blade with no paper tone (ch1's turns: 52.03-52.17 and 55.27-55.40, four and five frames,
 *  9:16's cut at 52.07 landing on it). With `thruCap` that glow is held, channel by channel, to `thruCap` x the
 *  candle light the open page sends back from the same place (paper for paper), so the far face is the page's own
 *  warm cream: 1.7 matches the open page (the page also has the room's fill; 2.2 glows a little, 0.9 is grey) */
const LEAF_CAP = 1.15;
const LEAF_CAP_EASE = 0.3;
/**
 * THE CAPPED LEAF'S LANDING (sweep 10 round 6; round 4's owed 9:16 34.97): on a turn that passes `cap: true` (v1's
 * turn back to the town, whose leaf lands face-on to the flame) the cap was eased off over the turn's last 2.5 frames
 * (LEAF_CAP_EASE), just as the lagging free edge whips over square to the candle: the leaf went pale and the landed
 * page was 10 of 255 darker one frame later in 9:16, where the leaf fills the frame. Such a leaf now keeps its cap to
 * the landing, and the cap eases from LEAF_CAP down to `cap` x the open page's light between `from` and `to` of the
 * turn (at 1.0 the leaf's last frame was 4 of 255 under the landed page). `?capland=0`: as before. Other turns (no
 * `cap` option) are untouched
 */
const CAP_LAND = { from: 0.7, to: 0.95, cap: 1.06 };
const LEAF_PURE = typeof location === 'undefined' || new URLSearchParams(location.search).get('leafpure') !== '0';
const CAP_LAND_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('capland') === '0';
/**
 * A REAL PAGE TURN'S SHADE (sweep 10 round 4, the critic's defects 1 and 2; `?turn=0` on the studio URL is the before).
 * A lifted leaf stands between the candle and the far page for nearly the whole turn: its free edge trails the root
 * and whips over in the last two or three frames. With one hard shadow the page under the leaf was pure black
 * (18.2-18.5: 85% of 9:16) and lit again between two frames at the landing (55.20, 58.97, 71.90, 80.07, 84.83, 110.47,
 * 124.13). A leaf is thin paper under a broad flame in a room: its shade is soft, and it thins as the leaf comes down.
 * book.shade(t, base) is the candle's shadow strength (0 none … 1 black) around every scheduled turn; update() sets it
 * on each frame, and a section with its own level at rest passes that as `base`:
 *  - depth: the strength while the leaf stands (the page under it is dim paper, never black);
 *  - floor: the strength as the free edge crosses the flame's line (what is left to switch in that one frame);
 *  - in: a forward turn reaches `depth` this long (s) after the leaf starts to lift (the page it uncovers is dim
 *    from the first frame it shows);
 *  - ease: the shade thins from `depth` to `floor` over this long (s; 7 frames), ending as the leaf's free edge comes
 *    down past `tip` of its swing (0 lying right … 1 lying left; 0.75 is 45 degrees over the candle's page, where its
 *    shadow starts to leave the far page). The time of that is worked out from the turn's own curl: a curled leaf's
 *    edge trails to within three frames of the landing, a stiff one (curl 0) crosses two thirds of the way through.
 *    A backward turn's shade deepens over as long once its edge has risen past `tip`, and thins again over `ease`
 *    before its last `land` s;
 *  - pre: a backward turn's shadows thin to `floor` over this long (s) before the leaf lifts;
 *  - back: the standing pieces' shadows come back over this long (s) after the leaf has landed.
 * Deeper shade under the leaf: raise `depth` (above 0.7 the page under it goes muddy). A softer landing: lower `floor`
 * or lengthen `ease`.
 */
export const TURN_SHADE = { depth: 0.55, floor: 0.12, in: 0.08, ease: 0.23, tip: 0.75, land: 0.07, pre: 0.25, back: 0.3 };
const TURN_SHADE_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('turn') === '0';
/** the candle's shadow strength at rest: a flame is a broad source, its shadows are soft and never black */
export const CANDLE_SHADE = 0.72;

// ---------------------------------------------------------------- the light rig
export const LIGHT = {
  /** the candle's flame (world cm) */
  candleAt: new THREE.Vector3(-60, 29, 17),
  candleColor: 0xffcb92,
  /** a physical (inverse-square) falloff: the near page is bright, the far page and fore-edge drop toward shadow,
   *  the desk goes nearly black at the frame's edges */
  /** (sweep 8) was 11000: the paper sat far over white, so the print rose from black to tan (ink's albedo x too much
   *  light) and the page lost its shape; here the paper sits at its full cream, the ink near black, the pages fall off */
  candleIntensity: 7200,
  candleDecay: 1.8,
  windowColor: 0xb8c8e0,
  windowDir: new THREE.Vector3(0.55, 0.75, -0.45),
  /** the night's cool fill through the window (a faint directional) */
  windowIntensity: 0.16,
  ambient: 0.04,
  /**
   * the morning (gd-d's bridge, update's o.morning): a shaft of daylight through a leaded window falls across the
   * book from the upper right (a spot projecting the window's panes and mullions), growing with o.morning
   */
  shaftAt: new THREE.Vector3(70, 92, -58),
  shaftTarget: new THREE.Vector3(4, 0, 1),
  shaftColor: 0xfff1dc,
  shaftIntensity: 52000,
  shaftAngle: 0.25,
  /** how much the morning lifts the room's fill (and the env reflections) */
  morningFill: 1.4,
  /**
   * the flame's size (cm): the light is jittered across a disc this wide, one point per sub-frame (stratified by the
   * sub-frame's phase in the shutter), so the averaged shadows get a real penumbra: a paper sliver seen edge-on casts
   * a soft, faint shadow (no razor lines), while things touching the page keep crisp contact shadows
   */
  flameR: 1.8,
};

/**
 * Sweep 10, the pop-up as real paper under a real lamp: the shared grounding, laid on every shot of the film
 * (GdBook.create sets cin.filmLook; every section builds the book). `?ground=0` on the studio URL shows the film
 * without it (the before of every pair in out/review/mv10/15).
 *  - ao: the soft dark where card meets page, in the folds, the gutter and under lifted leaves (0 = off; above 0.7
 *    the pale page greys around every standing piece);
 *  - aoTint: the colour of that dark: a warm brown, the page's own bounce, never soot;
 *  - contact: the short, tight shadow at the foot of each standing piece, toward the lamp that casts shadows;
 *  - film: the filmic curve's share (a real shoulder: the page under the candle rolls off to cream instead of
 *    clipping; 0.6 is the shared recipe's value for pale paper).
 */
export const GROUND_LOOK: Partial<Cinema['grade']> = { ao: 0.6, aoTint: [0.3, 0.2, 0.14], contact: 0.6, film: 0.6 };
const GROUND_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('ground') === '0';

/**
 * Sweep 10 round 3, the book has a place: black is never empty. In the low wides the book was a lit band in pure
 * black (the oak's print is very dark, and the far wall was the bare background colour). `?room=0` on the studio URL
 * shows the film without it.
 *  - desk: how many times more of the lamp the oak gives back at the pool's centre (1 = the oak as before). It scales
 *    the wood's own colour, so every cast and contact shadow on the desk stays as dark as it was against the wood;
 *  - reach: the pool's radius (cm): at `reach` the lift is a third of `desk`, at twice `reach` a thirteenth;
 *  - far: the share of the lift that reaches the whole desk (a wide, weak second pool: the oak between the book and the
 *    far wall is not a black gap);
 *  - at: the pool's centre on the desk (world x, z): between the flame and the book;
 *  - even: how far the grain's contrast is evened out at the pool's centre (0..1): lifted as it was, the oak's figure
 *    read as hard stripes at a low angle;
 *  - day: the share of the lift kept in the morning (the window's shaft already shows the wood);
 *  - bounce: the desk's light back up onto the text block's edges (the tail edge faces the lens in the low wides and
 *    stood in the flame's own plane: a black band under the pages). Emissive, x the candle's level; 0 = off;
 *  - wall: the far wall's level by candle (linear, at the flame's height): an oak dado under plaster, far out of
 *    focus, the candle's glow falling off along it. 0 = no wall (the bare background);
 *  - wallSeen: the share of that level the wall shows the lens directly (its foot is a strip along the top edge of
 *    the lowest shots; at 1 the strip is brighter than the sheen under it and reads as a band);
 *  - wallDay: the wall's level in full morning, as a multiple of `wall`;
 *  - wallZ: where the wall stands (world z; the desk's far edge is at -160);
 *  - rail: the dado rail's height above the desk top (cm);
 *  - sheen: the wall's glow mirrored in the oiled oak at a low view angle (x the oak's own Fresnel; 0 = off): seen
 *    from low down, the desk beyond the book is the wall's soft glow, not black. sheenSoft: its blur (mip levels).
 */
export const ROOM = { desk: 3.4, reach: 58, far: 0.22, at: [-14, 2] as [number, number], even: 0.45, day: 0.35, bounce: 0.06, wall: 0.4, wallSeen: 0.55, wallDay: 2.2, wallZ: -164, rail: 26, sheen: 0.8, sheenSoft: 4 };
const ROOM_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('room') === '0';

/** the warm book grade (k = 1 full) */
export function bookGrade(g: Cinema['grade'], k = 1) {
  g.exposure *= 1 + 0.05 * k;
  g.bloom = 0.24;
  g.bloomRadius = 0.7;
  g.halation = 0.2;
  g.vignette = 0.55;
  g.aberration = 0.25;
  g.grain = 0.05;
  g.saturation = 1 + 0.06 * k;
  // a deeper, warm black and more range; the ink lines keep their detail (the lift stays ≥ 0)
  g.contrast = 1.04 + 0.12 * k;
  g.lift = [0.004 * k, 0.002 * k, 0.0];
  g.gain = [1 + 0.03 * k, 1, 1 - 0.05 * k];
}

/**
 * a candle snuffed at t0: 1 → 0 over SNUFF s in one clean fall (sweep 10 round 6, critic 4 #8: it guttered on a sine
 * for 0.7 s and fell to as little as half its level on the first frame; with the window's light rising under it the
 * end card fluttered +10, -5, -3, +6 of 255 and ended brighter than by the lamp). `?snuff=0`: the gutter, as before
 */
export const SNUFF = 0.3;
export const SNUFF_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('snuff') === '0';
export function candleOut(t: number, t0: number) {
  if (t < t0) return 1;
  if (SNUFF_OFF) {
    const u = (t - t0) / 0.7;
    return u >= 1 ? 0 : (1 - u) * (1 - u) * (0.75 + 0.25 * Math.sin(t * 40));
  }
  const u = (t - t0) / SNUFF;
  return u >= 1 ? 0 : (1 - u) * (1 - u);
}

// ---------------------------------------------------------------- the book
export interface BookOpts {
  /** how far through the book the spread lies (0 = the front, 1 = the back): sets each side's thickness */
  at?: number;
  /** the desk and candle (default true) */
  desk?: boolean;
  /** shadow map size (default 2048) */
  shadowMap?: number;
  /**
   * the front board can close (the intro): the left side (board, its few leaves, its page) swings over on the
   * spine onto the right block; drive it with update's o.cover (0 closed … 1 open). Use with at ≈ 0.
   */
  cover?: boolean;
}

interface Step {
  t: number;
  show: string;
  dur?: number;
  /** how much the leaf curls as it turns (default 1; 0 = a stiff board page, for a leaf carrying standing folds) */
  curl?: number;
}
type Spread = { name: string; index: number; left: GdPage; right: GdPage };

export class GdBook {
  readonly group = new THREE.Group();
  /** mounted parts live here (world-placed each update) */
  readonly mountRoot = new THREE.Group();
  readonly light: { candle: THREE.SpotLight; window: THREE.DirectionalLight; shaft: THREE.SpotLight; ambient: THREE.HemisphereLight; flame: THREE.Group };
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
  private leafState: { from: Spread; to: Spread; u: number; fwd: boolean; curl: number } | null = null;
  /** the left and right side groups (board, block edges, page); the left one swings when the cover opens */
  private sideL = new THREE.Group();
  private sideR = new THREE.Group();
  private coverOut: THREE.Group | null = null;
  private coverU = 1;
  private glowing: THREE.MeshStandardMaterial[] = [];
  private shownSpread: Spread | null = null;
  /** ROOM: the desk's lift at the pool's centre (the desk shader's uniform) and the far wall's material */
  private deskCatch = { value: ROOM.desk - 1 };
  private wallMat: THREE.MeshBasicMaterial | null = null;
  /** CARD_THRU: the standing folds and their two faces */
  private thruFolds: { root: THREE.Object3D; hinge: THREE.Object3D; h: number; front: THREE.MeshStandardMaterial; back: THREE.MeshStandardMaterial }[] = [];
  private blockEdge: THREE.MeshStandardMaterial | null = null;
  /** the far wall's level and colour this frame (the wall's material and its mirror in the desk) */
  private wallLevel = { value: new THREE.Color(0, 0, 0) };

  private constructor(
    readonly cin: Cinema,
    readonly opts: BookOpts,
  ) {
    const at = clamp01(opts.at ?? 0.5);
    const T = BOOK_SIZE.blockT;
    this.thick = { left: Math.max(0.05, T * at), right: Math.max(0.05, T * (1 - at)) };
    this.profL = makeProfile(this.thick.left);
    this.profR = makeProfile(this.thick.right);
    // a candle lights every way: a wide, soft spot (one shadow pass) whose edge falls outside the frame
    const candle = new THREE.SpotLight(LIGHT.candleColor, LIGHT.candleIntensity, 0, 1.38, 0.55, LIGHT.candleDecay);
    const win = new THREE.DirectionalLight(LIGHT.windowColor, LIGHT.windowIntensity);
    const amb = new THREE.HemisphereLight(0x5a6478, 0x24170c, LIGHT.ambient);
    const shaft = new THREE.SpotLight(LIGHT.shaftColor, 0, 0, LIGHT.shaftAngle, 0.35, 2);
    this.light = { candle, window: win, shaft, ambient: amb, flame: new THREE.Group() };
  }

  static async create(cin: Cinema, opts: BookOpts = {}) {
    await bookFontsReady();
    const b = new GdBook(cin, opts);
    b.build();
    cin.filmLook = GROUND_OFF ? {} : { ...GROUND_LOOK };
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
    // each side's board, block edges and page live in a side group; with opts.cover the left one is the
    // front board swinging over on its hinge (the closed book, then the cover opening)
    G.add(this.sideL, this.sideR);
    if (this.opts.desk !== false) {
      this.buildDesk();
      this.buildDeskProps();
    }
    this.buildBoards();
    this.buildBlock();
    // the two static pages and the turning leaf
    this.pageL = new THREE.Mesh(this.pageGeometry(-1), new THREE.MeshStandardMaterial());
    this.pageR = new THREE.Mesh(this.pageGeometry(1), new THREE.MeshStandardMaterial());
    for (const p of [this.pageL, this.pageR]) {
      p.receiveShadow = true;
      // a static page casting would shade (with acne) whatever lies a hair above it; its curve shades itself
      p.castShadow = false;
    }
    this.sideL.add(this.pageL);
    this.sideR.add(this.pageR);
    if (this.opts.cover) this.buildCover();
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
    if (side < 0 && this.coverOut) out.applyMatrix4(this.sideL.matrix);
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
  private poseLeaf(u: number, curl = 1) {
    const { pos } = this.leafGeo;
    const NX = 65, NY = 25;
    const R = this.profR, L = this.profL;
    // the free edge leads while the leaf lifts (the reader holds the fore-edge) and lags as it lands
    const beta = LEAF_CURL * curl * Math.sin(2 * Math.PI * clamp01(u));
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
      (side < 0 ? this.sideL : this.sideR).add(m);
    }
    // the spine under the gutter: a rounded leather back
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, H + 2 * s, 24, 1, true, Math.PI / 2, Math.PI), mat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, 0.35, 0);
    spine.scale.set(1, 1, 0.55);
    this.group.add(spine);
  }

  /** the closed book's front: a tooled calf cover with a gilt sun (the left board's outer face), and the spine */
  private buildCover() {
    const bt = BOOK_SIZE.boardT, s = BOOK_SIZE.square;
    const T = this.thick.right;
    const ct = coverTextures();
    const coverMat = this.envMat(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bump, bumpScale: 0.8, roughnessMap: ct.rough, metalnessMap: ct.metal, roughness: 1, metalness: 1 }), 0.35);
    const leather = leatherTextures();
    const plain = this.envMat(new THREE.MeshStandardMaterial({ map: leather.map, bumpMap: leather.bump, bumpScale: 0.6, roughness: 0.62 }), 0.05);
    // swap the left board's outer (bottom) face to the tooled cover
    const board = this.sideL.children.find((c) => (c as THREE.Mesh).isMesh && ((c as THREE.Mesh).geometry as THREE.BufferGeometry).type === 'BoxGeometry') as THREE.Mesh | undefined;
    if (board) board.material = [plain, plain, plain, coverMat, plain, plain];
    // the spine: a rounded leather back standing at the block's left edge (it stays when the book opens at its front)
    const hgt = bt + T;
    const sp = new THREE.CylinderGeometry(hgt / 2, hgt / 2, H + 2 * s, 32, 1, true, Math.PI, Math.PI);
    sp.rotateX(Math.PI / 2);
    const spine = new THREE.Mesh(sp, plain);
    spine.scale.x = 0.32;
    spine.position.set(-0.02, hgt / 2, 0);
    spine.receiveShadow = true;
    this.group.add(spine);
    // raised bands across the spine (the cords the leaves are sewn onto)
    for (const z of [-9.5, -3.2, 3.2, 9.5]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(hgt / 2, 0.09, 8, 24, Math.PI), plain);
      band.rotation.z = Math.PI / 2;
      band.scale.set(1, 0.32, 1);
      band.position.set(-0.02, hgt / 2, z);
      this.group.add(band);
    }
    this.coverOut = new THREE.Group();
    this.coverOut.userData.spine = [spine, ...this.group.children.slice(-4)];
    this.sideL.matrixAutoUpdate = false;
  }

  /** the front board's swing: 0 = closed on the right block, 1 = open flat on the left */
  private poseCover(u: number) {
    const bt = BOOK_SIZE.boardT;
    const yp = bt + this.thick.right / 2;
    const e = clamp01(u);
    const phi = -Math.PI * (1 - e);
    const m = this.sideL.matrix;
    m.makeTranslation(0, yp, 0).multiply(new THREE.Matrix4().makeRotationZ(phi)).multiply(new THREE.Matrix4().makeTranslation(0, -yp, 0));
    this.sideL.matrixWorldNeedsUpdate = true;
    this.coverU = e;
    // the spine stands at the block's edge while the book is closed or opening; open flat it is out of sight
    for (const o of (this.coverOut?.userData.spine ?? []) as THREE.Object3D[]) o.visible = e < 0.999;
  }

  /** the text block's head, tail and fore-edge on each side: a stack of leaves (the edges sprinkled red) */
  private buildBlock() {
    const edge = edgeTexture();
    const mat = this.envMat(new THREE.MeshStandardMaterial({ map: edge, bumpMap: edge, bumpScale: 0.35, roughness: 0.95, side: THREE.DoubleSide }), 0.03);
    // ROOM: the desk's bounce on the block's edges (its level follows the candle in poseLight)
    if (!ROOM_OFF && ROOM.bounce > 0) {
      mat.emissive = new THREE.Color(1.0, 0.78, 0.52);
      mat.emissiveMap = edge;
      mat.emissiveIntensity = 0;
      this.blockEdge = mat;
    }
    const bt = BOOK_SIZE.boardT;
    for (const side of [-1, 1] as const) {
      const P = side < 0 ? this.profL : this.profR;
      const T = side < 0 ? this.thick.left : this.thick.right;
      // head and tail: a strip from the board up to the page's curve; the leaves' lines follow the curve
      const parent = side < 0 ? this.sideL : this.sideR;
      const n = NPROF / 4;
      const vtx: number[] = [], uvs: number[] = [], idx: number[] = [];
      for (let k = 0; k <= n; k++) {
        const i = k * 4;
        const top = bt + P.y[i] - 0.008;
        vtx.push(side * P.x[i], bt, 0, side * P.x[i], top, 0);
        uvs.push(P.x[i] / W, 0, P.x[i] / W, (top - bt) / 2.6);
        if (k < n) {
          const a = 2 * k;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(vtx, 3));
      sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      sg.setIndex(idx);
      sg.computeVertexNormals();
      for (const z of [-H / 2, H / 2]) {
        const m = new THREE.Mesh(sg, mat);
        m.position.z = z;
        m.receiveShadow = true;
        parent.add(m);
      }
      void T;
      // fore-edge
      const fy = P.y[NPROF];
      const fg = new THREE.PlaneGeometry(H, fy);
      const fuv = fg.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * (H / W), fuv.getY(i) * (fy / 2.6));
      const fm = new THREE.Mesh(fg, mat);
      fm.rotation.y = side * Math.PI / 2;
      fm.position.set(side * (P.x[NPROF] - 0.01), bt + fy / 2, 0);
      fm.receiveShadow = true;
      parent.add(fm);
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

  /**
   * THE ALCHEMIST'S DESK (sweep 8, lens "simplistic"): the book lay on a bare plank in the dark. Round it now, in the
   * wides, the things its reader works with, modelled, lit by the same candle and soft in the lens: a pewter inkwell with
   * a quill, two closed books, a clay crucible with pigs of lead, a pair of brass dividers. World cm; all clear of the
   * book and of the fold-out's sweep over the desk (right of the book, |z| < 17). DESK_PROPS moves or drops any of them.
   */
  private buildDeskProps() {
    const G = this.group;
    const P = DESK_PROPS;
    const add = (m: THREE.Mesh, cast = true) => {
      m.castShadow = cast;
      m.receiveShadow = true;
      G.add(m);
      return m;
    };
    const blob = (x: number, z: number, rx: number, rz: number, a = 0.62) => {
      // a soft contact shadow, longer away from the candle (the candle's own shadow map covers the book, not the desk's corners)
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const c = cv.getContext('2d')!;
      const g = c.createRadialGradient(64, 64, 6, 64, 64, 64);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.scale.set(rx * 2, rz * 2, 1);
      m.position.set(x, 0.015, z);
      G.add(m);
    };
    const lathe = (pts: [number, number][], mat: THREE.Material, seg = 48) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
    const std = (o: THREE.MeshStandardMaterialParameters, env = 0.2) => this.envMat(new THREE.MeshStandardMaterial(o), env);
    const pewter = std({ color: 0x7c776c, metalness: 0.82, roughness: 0.44 }, 0.3);
    const brass = std({ color: 0xb08a42, metalness: 0.92, roughness: 0.32 }, 0.4);
    const clay = std({ color: 0x46332a, roughness: 0.92 }, 0.02);
    const leadM = std({ color: 0x45474b, metalness: 0.72, roughness: 0.56 }, 0.14);
    const inkM = std({ color: 0x050403, roughness: 0.12 }, 0.5);
    // ---- the inkwell and its quill
    {
      const { x, z } = P.ink;
      const well = lathe([[0, 0], [2.6, 0], [2.75, 0.3], [2.5, 0.7], [2.1, 2.0], [1.3, 2.75], [1.15, 3.05], [1.3, 3.25], [1.05, 3.3], [0.95, 2.9], [0, 2.9]], pewter);
      well.position.set(x, 0, z);
      add(well);
      const ink = new THREE.Mesh(new THREE.CircleGeometry(0.98, 28), inkM);
      ink.rotation.x = -Math.PI / 2;
      ink.position.set(x, 2.92, z);
      G.add(ink);
      blob(x + 1.6, z, 5.2, 3.6);
      // the quill: a curved shaft and a feather card standing out of the well, leaning away from the candle
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 768;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#d9cfba';
      c.beginPath();
      c.moveTo(62, 8);
      c.bezierCurveTo(118, 150, 122, 420, 72, 560);
      c.lineTo(58, 560);
      c.bezierCurveTo(14, 420, 20, 170, 62, 8);
      c.fill();
      c.strokeStyle = 'rgba(70,58,44,0.55)';
      c.lineWidth = 1.6;
      for (let i = 0; i < 70; i++) {
        const y = 40 + i * 7.4;
        c.beginPath();
        c.moveTo(64, y + 24);
        c.lineTo(10, y);
        c.moveTo(64, y + 24);
        c.lineTo(118, y);
        c.stroke();
      }
      // gaps torn in the vane
      c.globalCompositeOperation = 'destination-out';
      for (const [cx, cy, sg] of [[24, 210, 1], [108, 330, -1], [26, 440, 1]] as const) {
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + sg * 24, cy + 26);
        c.lineTo(cx - sg * 16, cy + 22);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
      c.strokeStyle = '#efe6d2';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(64, 12);
      c.lineTo(65, 760);
      c.stroke();
      const q = new THREE.CanvasTexture(cv);
      q.colorSpace = THREE.SRGBColorSpace;
      // (its bare shaft comes up out of the well's mouth; the vane starts well above the rim)
      const qg = new THREE.PlaneGeometry(2.9, 17.4);
      qg.translate(0, 8.7, 0);
      const feather = new THREE.Mesh(qg, this.envMat(new THREE.MeshStandardMaterial({ map: q, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide }), 0.02));
      feather.position.set(x, 2.8, z);
      feather.rotation.set(0.05, 0.75, -0.2);
      add(feather).receiveShadow = false; // a card receiving its own shadow goes black
    }
    // ---- two closed books, in the opening shots only (the book with its cover): lit from one end they read as two
    // pale slabs floating in the dark behind the low shots (33 s)
    if (this.opts.cover) {
      const { x, z, rot } = P.books;
      const lt = leatherTextures();
      const edge = edgeTexture();
      const stack = [
        { w: 23, d: 31, h: 4.6, y: 0, r: 0, tint: 0xc09a78 },
        { w: 19, d: 26, h: 3.4, y: 4.6, r: 0.16, tint: 0x9aa58c },
      ];
      for (const b of stack) {
        const g = new THREE.Group();
        g.position.set(x, b.y, z);
        g.rotation.y = rot + b.r;
        const lm = this.envMat(new THREE.MeshStandardMaterial({ map: lt.map, bumpMap: lt.bump, bumpScale: 0.4, roughness: 0.62, color: b.tint }), 0.05);
        // (sweep 8) the page edges a good deal darker and the calf lighter: square on to the flame they read as two yellow planks
        // floating over black boards (0-5 s; 0xa39478, tints 0x86705a, 0x6f7a68)
        const pm = this.envMat(new THREE.MeshStandardMaterial({ map: edge, roughness: 0.95, color: 0x5c5040 }), 0.02);
        const t = 0.42;
        for (const yy of [t / 2, b.h - t / 2]) {
          const board = new THREE.Mesh(new THREE.BoxGeometry(b.w, t, b.d), lm);
          board.position.y = yy;
          board.castShadow = board.receiveShadow = true;
          g.add(board);
        }
        const pages = new THREE.Mesh(new THREE.BoxGeometry(b.w - 1, b.h - 2 * t, b.d - 0.9), pm);
        pages.position.set(0.3, b.h / 2, 0);
        pages.castShadow = true;
        g.add(pages);
        const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, b.h, b.d), lm);
        spine.position.set(-b.w / 2 + 0.2, b.h / 2, 0);
        g.add(spine);
        G.add(g);
      }
      blob(x + 1, z, 19, 22, 0.75);
    }
    // ---- a clay crucible, cold, and pigs of lead, also in the opening only (behind the low shots it read as a flowerpot
    // floating in the dark, 81-83, 152)
    if (this.opts.cover) {
      const { x, z } = P.crucible;
      const pot = lathe([[0, 0], [2.3, 0], [2.7, 0.5], [3.5, 4.2], [3.9, 7.2], [3.55, 7.3], [3.15, 4.4], [2.2, 1.0], [0, 0.8]], clay);
      pot.position.set(x, 0, z);
      add(pot);
      blob(x + 1, z, 6.8, 5);
      for (const [dx, dz, ry, yy] of P.pigs) {
        const pig = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 6.4, 6, 1), leadM);
        pig.rotation.set(0, ry, Math.PI / 2);
        pig.scale.set(1, 1, 0.72);
        pig.position.set(x + dx, 0.95 + yy, z + dz);
        add(pig);
      }
      blob(x + P.pigs[0][0], z + P.pigs[0][1], 6, 4);
    }
    // ---- a pair of brass dividers lying on the desk, a little open (the opening only: at a frame's foot they read as two sticks)
    if (this.opts.cover) {
      const { x, z, rot } = P.dividers;
      const g = new THREE.Group();
      g.position.set(x, 0.32, z);
      g.rotation.y = rot;
      for (const sg of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.03, 12.4, 12), brass);
        leg.rotation.set(Math.PI / 2, 0, 0);
        leg.position.set(sg * 0.95, 0, 6.2);
        leg.rotation.y = sg * 0.155;
        leg.castShadow = true;
        g.add(leg);
      }
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.36, 24), brass);
      head.position.set(0, 0, 0);
      head.castShadow = true;
      g.add(head);
      G.add(g);
      blob(x, z + 4, 3, 7, 0.5);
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
    if (ROOM_OFF) return;
    // ROOM: the oak catches the lamp in a soft pool round the book (the wood's colour is lifted there, so the light's
    // own falloff and every shadow on the desk keep their shape)
    const dm = desk.material;
    const wallOn = ROOM.wall > 0;
    dm.onBeforeCompile = (sh) => {
      sh.uniforms.uGdDeskCatch = this.deskCatch;
      sh.uniforms.uGdWall = this.wallLevel;
      sh.uniforms.tGdWall = { value: wallOn ? wallTexture() : null };
      sh.vertexShader = 'varying vec3 vGdDesk;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vGdDesk = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform float uGdDeskCatch;\nuniform vec3 uGdWall;\nuniform sampler2D tGdWall;\nvarying vec3 vGdDesk;\n' + sh.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
  { vec2 gdD = (vGdDesk.xz - vec2(${ROOM.at[0].toFixed(2)}, ${ROOM.at[1].toFixed(2)})) / ${ROOM.reach.toFixed(2)};
    float gdPool = ${(1 - ROOM.far).toFixed(3)} / (1.0 + 2.0 * dot(gdD, gdD) + 0.25 * dot(gdD, gdD) * dot(gdD, gdD)) + ${ROOM.far.toFixed(3)} / (1.0 + 0.15 * dot(gdD, gdD));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.028, 0.0158, 0.0089), ${ROOM.even.toFixed(3)} * gdPool * step(0.0001, uGdDeskCatch)) * (1.0 + uGdDeskCatch * gdPool); }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          wallOn
            ? `#include <emissivemap_fragment>
  { // the far wall's glow mirrored in the oiled oak, by the view's angle (Schlick): the desk's far reach is a soft sheen
    vec3 gdV = normalize(vGdDesk - cameraPosition);
    vec3 gdR = vec3(gdV.x, -gdV.y, gdV.z);
    if (gdR.z < -0.001) {
      float gdS = (${ROOM.wallZ.toFixed(1)} - vGdDesk.z) / gdR.z;
      vec2 gdUv = vec2((vGdDesk.x + gdR.x * gdS) / ${WALL_SIZE.w.toFixed(1)} + 0.5, (vGdDesk.y + gdR.y * gdS + ${WALL_SIZE.below.toFixed(1)}) / ${WALL_SIZE.h.toFixed(1)});
      float gdIn = step(0.0, gdUv.y) * step(gdUv.y, 1.0) * step(0.0, gdUv.x) * step(gdUv.x, 1.0);
      float gdF = 0.04 + 0.96 * pow(1.0 - clamp(-gdV.y, 0.0, 1.0), 5.0);
      totalEmissiveRadiance += uGdWall * texture2D(tGdWall, gdUv, ${ROOM.sheenSoft.toFixed(1)}).rgb * (gdF * gdIn * ${ROOM.sheen.toFixed(3)});
    } }`
            : '#include <emissivemap_fragment>',
        );
    };
    dm.customProgramCacheKey = () => 'gd-desk-room';
    // the far wall: an oak dado under plaster, painted as the candle lights it (unlit: its level follows the candle
    // and the morning in poseLight), far beyond the lens's focus
    if (ROOM.wall > 0) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(WALL_SIZE.w, WALL_SIZE.h), new THREE.MeshBasicMaterial({ map: wallTexture(), color: 0x000000 }));
      wall.position.set(0, WALL_SIZE.h / 2 - WALL_SIZE.below, ROOM.wallZ);
      this.group.add(wall);
      this.wallMat = wall.material;
    }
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
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), this.envMat(new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 }), 0.02));
    wick.position.y = 3.1 + candleH + 0.3;
    stick.add(wick);
    this.group.add(stick);
    // the flame: a teardrop with a hot core, blue at its root (HDR: it blooms)
    this.flameMat = new THREE.ShaderMaterial({
      uniforms: { uK: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uK; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float f = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
          float h = vUv.y;
          // a blue root, a white-hot core, an orange-gold tip
          vec3 col = mix(vec3(0.25, 0.45, 1.6), vec3(9.0, 6.6, 3.6), smoothstep(0.02, 0.22, h));
          col = mix(col, vec3(6.0, 2.4, 0.5), smoothstep(0.45, 0.95, h));
          float a = f * (1.0 - smoothstep(0.75, 1.0, h) * 0.6) * uK;
          gl_FragColor = vec4(col * a, a);
        }`,
    }) as unknown as THREE.MeshBasicMaterial;
    this.flameCore = this.flameMat;
    const tear = new THREE.LatheGeometry(
      Array.from({ length: 16 }, (_, i) => {
        const u = i / 15;
        return new THREE.Vector2(0.42 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - 0.35 * u), u * 2.6);
      }),
      20,
    );
    const outer = new THREE.Mesh(tear, this.flameMat);
    L.flame.add(outer);
    L.flame.position.set(at.x, 3.1 + candleH + 0.45, at.z);
    this.group.add(L.flame);
    (L.flame.userData as { wax: THREE.MeshStandardMaterial }).wax = wax;

    // the candle's light (a spot aimed at the book: one shadow pass) and the window's
    L.candle.position.copy(at);
    L.candle.target.position.set(6, 0, -3);
    L.candle.castShadow = true;
    const sm = this.opts.shadowMap ?? 2048;
    L.candle.shadow.mapSize.set(sm, sm);
    L.candle.shadow.camera.near = 2;
    L.candle.shadow.camera.far = 200;
    L.candle.shadow.bias = -0.0002;
    L.candle.shadow.normalBias = 0.035;
    L.candle.shadow.radius = 5;
    // a candle's flame is a broad source: its shadows are soft and never black
    (L.candle.shadow as THREE.LightShadow & { intensity: number }).intensity = CANDLE_SHADE;
    // the shadow camera covers the book, not the whole wide cone (sharper, no acne at the cone's edge)
    L.candle.shadow.focus = 0.5;
    L.window.position.copy(LIGHT.windowDir).multiplyScalar(120);
    L.window.target.position.set(0, 0, 0);
    L.window.castShadow = false;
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
    // the morning shaft: a spot through a leaded window (its panes projected onto the book; three needs its shadow on)
    L.shaft.position.copy(LIGHT.shaftAt);
    L.shaft.target.position.copy(LIGHT.shaftTarget);
    L.shaft.castShadow = true;
    L.shaft.shadow.mapSize.set(1024, 1024);
    L.shaft.shadow.camera.near = 40;
    L.shaft.shadow.camera.far = 260;
    L.shaft.shadow.bias = -0.0003;
    L.shaft.shadow.normalBias = 0.04;
    L.shaft.shadow.radius = 4;
    L.shaft.map = windowGobo();
    L.shaft.visible = false;
    this.group.add(L.candle, L.candle.target, L.window, L.window.target, L.shaft, L.shaft.target, L.ambient);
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
      return { from, to, u: clamp01((t - cur.t) / cur.dur), curl: cur.curl ?? 1 };
    }
    return { from: to, to, u: 1, curl: 1 };
  }

  /**
   * the candle's shadow strength at t (TURN_SHADE): `base` at rest, soft while a leaf stands, thinning before its
   * free edge crosses the flame's line, back to `base` after it lands. A pure function of time and the schedule.
   */
  shade(t: number, base = CANDLE_SHADE) {
    if (TURN_SHADE_OFF) return base;
    const S = TURN_SHADE, st = this.steps;
    const sm = (a: number, b: number) => {
      const x = clamp01((t - a) / Math.max(1e-6, b - a));
      return x * x * (3 - 2 * x);
    };
    const depth = Math.min(base, S.depth), floor = Math.min(base, S.floor);
    let lvl = base;
    for (let i = 1; i < st.length; i++) {
      const dur = st[i].dur;
      if (!dur) continue;
      const t0 = st[i].t, t1 = t0 + dur;
      if (t < t0 - S.pre || t > t1 + S.back) continue;
      const from = this.spreads.get(st[i - 1].show), to = this.spreads.get(st[i].show);
      if (!from || !to || from === to) continue;
      const fwd = to.index >= from.index;
      // when the free edge passes `tip` for the last time on its way to the candle's side (of the pose, 0..1)
      const uc = tipClear(st[i].curl ?? 1, S.tip);
      // k: how far the turn's own level stands in for the level at rest; g: 1 = depth, 0 = floor
      let k: number, g: number;
      if (fwd) {
        const tc = t0 + uc * dur;
        k = sm(t0, t0 + S.in) * (1 - sm(t1, t1 + S.back));
        g = 1 - sm(tc - S.ease, tc);
      } else {
        const tc = t0 + (1 - uc) * dur;
        k = sm(t0 - S.pre, t0) * (1 - sm(t1, t1 + S.back));
        g = Math.min(sm(tc, tc + S.ease), 1 - sm(t1 - S.land - S.ease, t1 - S.land));
      }
      lvl = Math.min(lvl, base + (floor + (depth - floor) * g - base) * k);
    }
    return lvl;
  }

  // -------------------------------------------------------------- per sub-frame
  update(t: number, o: { morning?: number; candle?: number; flicker?: number; cover?: number; through?: number; cap?: boolean; thruCap?: number; room?: number } = {}) {
    if (this.coverOut) this.poseCover(o.cover ?? 1);
    this.group.updateMatrixWorld(true);
    const sh = this.shown(t);
    const turning = sh.from !== sh.to && sh.u > 0 && sh.u < 1;
    const fwd = sh.to.index >= sh.from.index;
    for (const m of this.glowing) {
      m.userData.gd.uGdGlow.value = 0;
      m.userData.gd.uGdCap.value = 0;
      m.userData.gd.uGdThruCap.value = 0;
    }
    this.glowing = [];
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
        this.poseLeaf(sh.u, sh.curl);
      } else {
        this.pageL.material = B.left.material;
        this.pageR.material = A.right.material;
        this.leafF.material = B.right.material;
        this.leafB.material = A.left.backMaterial;
        this.poseLeaf(1 - sh.u, sh.curl);
      }
      this.leafF.visible = this.leafB.visible = true;
      // the lifted leaf is lit through by the candle (paper is translucent): it never goes cold and dark
      const glow = LEAF_GLOW * Math.sin(Math.PI * sh.u);
      // translucency (opt-in): the leaf's front normal turns from +y (lying right) over the gutter toward -x; the
      // face away from the candle is lit through by the light falling on the other face
      const th = Math.PI * (fwd ? sh.u : 1 - sh.u);
      const cd = LIGHT.candleAt.clone().normalize();
      const g = (o.through ?? 0) * (o.candle ?? 1), d = -Math.sin(th) * cd.x + Math.cos(th) * cd.y;
      const graze = LEAF_GRAZE * Math.max(0, 1 - Math.abs(d) / GRAZE_BAND);
      (this.leafF.material as THREE.MeshStandardMaterial).userData.gd.uGdGlow.value = glow + g * (Math.max(0, -d) + graze);
      (this.leafB.material as THREE.MeshStandardMaterial).userData.gd.uGdGlow.value = glow + g * (Math.max(0, d) + graze);
      // the light cap (LEAF_CAP): the candle's and the open page's world positions for the paper shader
      // (off on a leaf lit through, `through` > 0: the riffle's and ch1's fast turns are balanced against the lit spread
      // for photosensitivity, and darkening their near face made the riffle strobe more, 9:16 2.5 -> 3.0 a second)
      // (`cap: true` keeps it on a leaf lit through: a single slow turn whose leaf lands face-on to the flame, v1's turn
      // back to the town, burned pale for four frames and dropped as it landed, 9:16 34.83-34.97)
      const landE = Math.min(1, Math.max(0, (sh.u - CAP_LAND.from) / (CAP_LAND.to - CAP_LAND.from)));
      const landK = o.cap && !CAP_LAND_OFF ? landE * landE * (3 - 2 * landE) : 0;
      const capOn = (o.through ?? 0) > 0 && !o.cap ? 0 : LEAF_CAP + (CAP_LAND.cap - LEAF_CAP) * landK;
      // (CAP_LAND: a leaf that keeps its cap while lit through holds it to the landing and eases it down to the open
      // page's own light, so the landed page is no darker than the leaf's last frame)
      const hold = !!o.cap && !CAP_LAND_OFF && sh.u > 0.5;
      const capK = hold ? 1 : Math.min(1, Math.sin(Math.PI * sh.u) / LEAF_CAP_EASE);
      const candleW = this.light.candle.getWorldPosition(new THREE.Vector3());
      const pageY = this.group.localToWorld(new THREE.Vector3(0, BOOK_SIZE.boardT + sampleProf(this.profR, W / 2).y, 0)).y;
      for (const m of [this.leafF.material, this.leafB.material] as THREE.MeshStandardMaterial[]) {
        const U = m.userData.gd;
        U.uGdCap.value = capOn;
        U.uGdCapK.value = capK;
        U.uGdThruCap.value = capOn > 0 ? o.thruCap ?? 0 : 0;
        U.uGdCandle.value.copy(candleW);
        U.uGdPageY.value = pageY;
        U.uGdDecay.value = LIGHT.candleDecay;
      }
      this.glowing = [this.leafF.material as THREE.MeshStandardMaterial, this.leafB.material as THREE.MeshStandardMaterial];
      this.leafState = { from: A, to: B, u: sh.u, fwd, curl: sh.curl };
      this.shownSpread = null;
    }
    this.placeMounts();
    if (DEBUG_BARE) this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== this.pageL && o !== this.pageR) o.visible = false;
    });
    for (const sp of this.order) {
      sp.left.updateNotes(t);
      sp.right.updateNotes(t);
    }
    this.poseLight(t, o);
    // THRU_CAP: the candle's colour x intensity as posed for this frame, for the turning leaf's faces
    // (LEAF_PURE, sweep 10 round 8, fifth stretch: and its position as posed for this sub-frame; the cap's candle was
    // read before poseLight swayed it, so the leaf was lit from the PREVIOUS render's flame and a frame rendered alone
    // differed from the same frame inside a run by up to 5 of 255. `?leafpure=0`: as before)
    const candleNow = LEAF_PURE ? this.light.candle.getWorldPosition(new THREE.Vector3()) : null;
    for (const m of this.glowing) {
      const c = this.light.candle.color, k = this.light.candle.intensity;
      m.userData.gd.uGdCandleI.value.set(c.r * k, c.g * k, c.b * k);
      if (candleNow) m.userData.gd.uGdCandle.value.copy(candleNow);
    }
    (this.light.candle.shadow as THREE.LightShadow & { intensity: number }).intensity = this.shade(t);
    this.poseThru();
  }

  /** CARD_THRU: each standing fold's faces glow with the light on their other face (call after poseLight) */
  private poseThru() {
    if (!this.thruFolds.length) return;
    const L = this.light;
    const P = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Quaternion();
    const cPos = L.candle.getWorldPosition(new THREE.Vector3());
    const sPos = L.shaft.getWorldPosition(new THREE.Vector3());
    const sDir = L.shaft.target.getWorldPosition(new THREE.Vector3()).sub(sPos).normalize();
    const sOn = L.shaft.visible && L.shaft.intensity > 0;
    const c0 = Math.cos(L.shaft.angle), c1 = Math.cos(L.shaft.angle * (1 - L.shaft.penumbra));
    const wDir = L.window.getWorldPosition(new THREE.Vector3()).sub(L.window.target.getWorldPosition(new THREE.Vector3())).normalize();
    for (const f of this.thruFolds) {
      let front = 0, back = 0;
      if (f.root.visible) {
        f.hinge.updateWorldMatrix(true, false);
        P.set(0, f.h / 2, 0).applyMatrix4(f.hinge.matrixWorld);
        n.set(0, 0, 1).applyQuaternion(f.hinge.getWorldQuaternion(q));
        const add = (e: number, nl: number) => {
          if (nl > 0) front += e * nl;
          else back -= e * nl;
        };
        v.copy(cPos).sub(P);
        let d = v.length();
        add(L.candle.intensity / Math.max(0.01, Math.pow(d, L.candle.decay)), n.dot(v) / d);
        if (sOn) {
          v.copy(sPos).sub(P);
          d = v.length();
          const ca = -v.dot(sDir) / d;
          const spot = Math.min(1, Math.max(0, (ca - c0) / Math.max(1e-4, c1 - c0)));
          add((L.shaft.intensity / (d * d)) * spot * spot * (3 - 2 * spot) * CARD_THRU.gobo, n.dot(v) / d);
        }
        add(L.window.intensity, n.dot(wDir));
      }
      // (the face we see glows with the light on the other one; Lambert's 1/pi, as the lit paper)
      (f.front.userData.gd as { uGdGlow: { value: number } }).uGdGlow.value = (CARD_THRU.k * back) / Math.PI;
      (f.back.userData.gd as { uGdGlow: { value: number } }).uGdGlow.value = (CARD_THRU.k * front) / Math.PI;
    }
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
              if (pg.side < 0 && this.coverOut) m4.premultiply(this.sideL.matrix);
              vis = true;
            }
          } else {
            // which page is where during the turn
            const onStaticL = ls.fwd ? ls.from.left === pg : ls.to.left === pg;
            const onStaticR = ls.fwd ? ls.to.right === pg : ls.from.right === pg;
            const onLeafF = ls.fwd ? ls.from.right === pg : ls.to.right === pg;
            const onLeafB = ls.fwd ? ls.to.left === pg : ls.from.left === pg;
            // how far the leaf has swung over this point (0 lying right … 1 lying left), in the leaf's own pose
            const pu = ls.fwd ? ls.u : 1 - ls.u;
            const revealed = ls.fwd ? ls.to.right === pg : ls.to.left === pg;
            if (onStaticL || onStaticR) {
              this.surfaceFrame(pg.side, mt.x, mt.y, m4);
              // what's on the page being uncovered appears once the leaf has lifted off it (never through the leaf);
              // what's on the page being covered hides as the leaf comes down onto it (a flat figure stands a hair
              // proud of the paper and would poke through the landed leaf in the last frame)
              const sx = pg.side > 0 ? mt.x + W / 2 : W / 2 - mt.x;
              const w = leafW(pu, sx, mt.y, ls.curl);
              if (revealed) vis = pg.side > 0 ? w > 0.32 : w < 0.68;
              else vis = pg.side > 0 ? w > 1 - COVERED_HIDE : w < COVERED_HIDE;
            } else if (onLeafF) {
              this.leafFrame(mt.x, mt.y, false, m4);
              // on the leaf's face: shown until the face turns down past upright
              vis = leafW(pu, mt.x + W / 2, mt.y, ls.curl) < 0.55;
            } else if (onLeafB) {
              // the back face: page-local x mirrors across the leaf (leafFrame's back basis already faces away)
              this.leafFrame(-mt.x, mt.y, true, m4);
              vis = leafW(pu, -mt.x + W / 2, mt.y, ls.curl) > 0.45;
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

  private poseLight(t: number, o: { morning?: number; candle?: number; flicker?: number; room?: number }) {
    const L = this.light;
    const k = o.candle ?? 1;
    const fl = (o.flicker ?? 1) * (0.06 * noise1(t * 7.3, 3) + 0.035 * noise1(t * 17.1, 5) + 0.02 * noise1(t * 31.7, 9));
    const lev = Math.max(0, k * (1 + fl));
    L.candle.intensity = LIGHT.candleIntensity * lev;
    // the flame sways a few mm: the shadows breathe
    const sway = new THREE.Vector3(0.08 * noise1(t * 2.1, 11), 0.05 * noise1(t * 3.3, 12), 0.08 * noise1(t * 1.7, 13));
    // an area light by accumulation: this sub-frame's point on the flame's disc
    const cin = this.cin;
    const ph = (((t * cin.fps + 0.5) % 1) + 1) % 1 - 0.5;
    const u = (((ph / Math.max(0.05, cin.shutter) + 0.5) % 1) + 1) % 1;
    const ang = u * Math.PI * 2 * 2.618, rad = LIGHT.flameR * Math.sqrt((u * 0.9 + 0.05));
    sway.add(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.5, Math.sin(ang) * rad * 0.85));
    L.candle.position.copy(LIGHT.candleAt).add(sway);
    L.flame.scale.set(1 + 0.08 * fl * 3, (1 + 0.12 * noise1(t * 5.1, 21)) * Math.max(0.001, k), 1 + 0.08 * fl * 3);
    L.flame.rotation.z = 0.06 * noise1(t * 2.3, 22);
    L.flame.visible = k > 0.02;
    (this.flameMat as unknown as THREE.ShaderMaterial).uniforms.uK.value = clamp01(k * 1.4);
    const wax = (L.flame.userData as { wax: THREE.MeshStandardMaterial }).wax;
    wax.emissiveIntensity = 0.12 * lev;
    const mo = clamp01(o.morning ?? 0);
    L.window.intensity = LIGHT.windowIntensity * (1 + 2 * mo);
    L.window.color.set(LIGHT.windowColor).lerp(new THREE.Color(0xf2efe6), mo * 0.7);
    L.shaft.visible = mo > 0.001;
    L.shaft.intensity = LIGHT.shaftIntensity * mo;
    L.ambient.intensity = LIGHT.ambient * (1 + LIGHT.morningFill * 2 * mo);
    // ROOM: the oak's lift eases down in the morning; the far wall follows the candle and the morning
    this.deskCatch.value = (ROOM.desk - 1) * (1 - (1 - ROOM.day) * mo);
    if (this.blockEdge) this.blockEdge.emissiveIntensity = ROOM.bounce * lev;
    if (this.wallMat) {
      // (o.room: a shot's own multiple of the wall's level, for a low lens that looks across the desk's dark side)
      const w = ROOM.wall * (lev + ROOM.wallDay * mo) * (o.room ?? 1);
      this.wallLevel.value.setRGB(w * (1 - 0.12 * mo), w * (1 - 0.04 * mo), w * (1 + 0.5 * mo));
      this.wallMat.color.copy(this.wallLevel.value).multiplyScalar(ROOM.wallSeen);
    }
    for (const m of this.envMats) m.envMapIntensity = (m.userData.envBase ??= m.envMapIntensity) * (1 + LIGHT.morningFill * mo);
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
  piece(w: number, h: number, o: { px?: number; draw?: Drawer; paint?: Drawer; back?: Drawer; backPaint?: Drawer; cut?: Drawer; seed?: number } = {}) {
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
    // the back's wash (multiply, as `paint`): a tint for a back that should read as warm paper
    let backWashT: THREE.CanvasTexture | null = null;
    if (o.backPaint) {
      const [bw, bwctx] = mkCanvas(w * SW.px, h * SW.px);
      bwctx.globalCompositeOperation = 'multiply';
      o.backPaint(bwctx, SW);
      backWashT = mkTexture(bw, false);
      backWashT.premultiplyAlpha = true;
    }
    const front = this.envMat(gdPaperMaterial({ size: [w, h], ink: inkT, wash: washT, cut: cutT, seed, age: 0.7 }), 0.02);
    let backMat: THREE.MeshStandardMaterial;
    if (o.back) {
      const [bc, bctx] = mkCanvas(w * px, h * px);
      bctx.fillStyle = '#000';
      bctx.fillRect(0, 0, bc.width, bc.height);
      bctx.globalCompositeOperation = 'lighter';
      bctx.fillStyle = bctx.strokeStyle = INKC.black;
      o.back(bctx, S);
      backMat = this.envMat(gdPaperMaterial({ size: [w, h], ink: mkTexture(bc, false), wash: backWashT, cut: cutT, seed: seed + 3, age: 0.8, side: THREE.BackSide, flipU: true }), 0.02);
    } else backMat = this.envMat(gdPaperMaterial({ size: [w, h], wash: backWashT, cut: cutT, seed: seed + 3, age: 0.8, side: THREE.BackSide, flipU: true }), 0.02);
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
    // the disc's contact shadow on the page (thin paper lying on paper: the shadow map can't resolve it)
    root.add(contactShadow(o.r * 2 + 0.22, o.r * 2 + 0.22, true, 0.4));
    return {
      group: root,
      disc,
      set(angle: number) {
        disc.rotation.z = angle;
      },
    };
  }

  /** a flap glued along one edge (see the header) */
  flap(page: GdPage, o: { x: number; y: number; w: number; h: number; hinge: 'top' | 'bottom' | 'left' | 'right'; draw: Drawer; paint?: Drawer; back?: Drawer; backPaint?: Drawer; px?: number; z?: number; cut?: Drawer }) {
    // z: the flap's hinge height off the page (cm; default 0.02). A flap lying over flat pieces (pressed figures)
    // sits on them, so it's raised to clear their stack; its contact shadow stays on the page under them.
    // cut: the flap's outline (a cover with rounded corners); without it the flap is its whole rectangle
    const z0 = o.z ?? 0.02;
    const root = page.mount(o.x, o.y, z0);
    const p = this.piece(o.w, o.h, { px: o.px ?? 80, draw: o.draw, paint: o.paint, back: o.back, backPaint: o.backPaint, cut: o.cut });
    const csh = flapShadow(o.w, o.h, o.z === undefined ? FLAP_SHADOW.spread : FLAP_SHADOW.spreadRaised, o.z === undefined ? -0.017 : 0.003 - z0, o.cut);
    root.add(csh);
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
      // the contact shadow fades as the flap lifts off (the real shadow map takes over)
      (csh.material as THREE.MeshBasicMaterial).opacity = FLAP_SHADOW.opacity * (1 - clamp01(open * 4));
    };
    set(0);
    /** glow(front, back): the paper lit warm (gd paper shader's uGdGlow, 0 = off), e.g. the bounce off a lit page */
    const glow = (front: number, back: number) => {
      for (const [m, v] of [[p.front, front], [p.back, back]] as const) {
        const u = (m as THREE.MeshStandardMaterial).userData.gd?.uGdGlow as { value: number } | undefined;
        if (u) u.value = v;
      }
    };
    return { group: root, set, glow };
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
    slide.add(contactShadow(o.len + 0.18, o.w + 0.18, false, 0.34, -0.012));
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
    // light through the standing card (CARD_THRU): its two faces' glows are set every frame in poseThru
    if (!THRU_OFF && CARD_THRU.k > 0) this.thruFolds.push({ root, hinge, h: o.h, front: p.front, back: p.back });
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
      // (sweep 8) a walnut brown with a quieter figure: under the lower candle the old red-brown crushed to red blotches on black
      const g = 0.5 + 0.22 * Math.pow(ring, 3) + 0.18 * fine + 0.12 * ray;
      const i = (y * N + x) * 4;
      img.data[i] = Math.round(255 * Math.min(1, 0.27 * g));
      img.data[i + 1] = Math.round(255 * Math.min(1, 0.195 * g));
      img.data[i + 2] = Math.round(255 * Math.min(1, 0.135 * g));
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

/** ROOM's far wall (cm): its width and height, and how far it runs below the desk top */
const WALL_SIZE = { w: 1100, h: 330, below: 30 };
/** the wall's own softness (texture px, 1.6 px a cm) */
const WALL_SOFT = 5;
/** the candle's glow falls off this many times faster up the wall than along it */
const WALL_UP = 2.2;
let wallT: THREE.CanvasTexture | null = null;
/**
 * the far wall as the candle lights it (white = ROOM.wall): an oak dado to its rail (ROOM.rail above the desk
 * top), limewashed plaster over it, the flame's glow falling off from its own side (LIGHT.candleAt), the rail's top
 * edge catching it. Drawn soft: the lens never focuses here
 */
function wallTexture() {
  if (wallT) return wallT;
  const PX = 1.6; // px per cm
  const Wd = WALL_SIZE.w, Hd = WALL_SIZE.h;
  const [cv, c] = mkCanvas(Math.round(Wd * PX), Math.round(Hd * PX));
  const X = (x: number) => (x + Wd / 2) * PX, Y = (y: number) => (Hd - WALL_SIZE.below - y) * PX;
  const rail = ROOM.rail;
  // plaster over the rail, oak under it (greyed: the film's warm grade reddens any dim brown)
  c.fillStyle = '#aaa091';
  c.fillRect(0, 0, cv.width, Y(rail));
  c.fillStyle = '#a3968a';
  c.fillRect(0, Y(rail), cv.width, cv.height - Y(rail));
  // the rail: a dark underside, its top edge lit
  c.fillStyle = '#3a2f25';
  c.fillRect(0, Y(rail), cv.width, 3.2 * PX);
  c.fillStyle = '#b9a58c';
  c.fillRect(0, Y(rail + 1.2), cv.width, 1.2 * PX);
  // the plaster's and the oak's unevenness (soft blotches; no panel stiles: out of focus they read as blocks)
  for (let i = 0; i < 320; i++) {
    const x = vnoise2(i * 1.7, 3.1, 41) * cv.width, y = vnoise2(i * 2.3, 7.7, 42) * cv.height, r = (18 + 60 * vnoise2(i * 0.9, 1.3, 43)) * PX;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const d = vnoise2(i * 3.1, 9.9, 44) > 0.5;
    g.addColorStop(0, d ? 'rgba(0,0,0,0.10)' : 'rgba(255,240,215,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // the candle's glow: brightest level with the flame, falling off along the wall and up it
  // (it falls off WALL_UP times faster up the wall than along it: the foot of the wall, which a low lens sees mirrored
  // in the far desk, keeps the glow; the plaster higher up, mirrored from a steeper lens, is dimmer)
  const cx = X(LIGHT.candleAt.x), cy = Y(LIGHT.candleAt.y);
  c.globalCompositeOperation = 'multiply';
  c.save();
  c.translate(0, cy);
  c.scale(1, 1 / WALL_UP);
  c.translate(0, -cy);
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, 560 * PX);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.16, '#cdbfae');
  g.addColorStop(0.36, '#77695a');
  g.addColorStop(0.62, '#352c25');
  g.addColorStop(1, '#14100d');
  c.fillStyle = g;
  c.fillRect(0, -cv.height * WALL_UP, cv.width, cv.height * WALL_UP * 3);
  c.restore();
  // warm: the tallow flame's colour (held toward yellow: the film's grade turns a dim orange red)
  c.fillStyle = '#eed9b0';
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'source-over';
  // soft, whatever the lens does: nothing on the wall has an edge
  const [sv, sc] = mkCanvas(cv.width, cv.height);
  sc.filter = `blur(${WALL_SOFT}px)`;
  sc.drawImage(cv, 0, 0);
  sc.filter = 'none';
  wallT = mkTexture(sv, true);
  return wallT;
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
/**
 * the text block's edges: a stack of leaves, gathered in signatures (every EDGE.perGathering leaves a darker gap), the
 * leaves' ends uneven, sprinkled red, darker with dust. It read as a flat olive band filling the frame's foot (40-44 s,
 * 9:16's lower third; sweep 8): the 260 hairlines to the texture averaged out to one tone at any distance
 */
const EDGE = { px: 2048, leaves: 110, perGathering: 8, base: '#d6c49a', leaf: 0.3, gathering: 0.74, sprinkle: 16000 };
function edgeTexture() {
  if (edgeT) return edgeT;
  const N = EDGE.px;
  const [cv, c] = mkCanvas(N, N);
  c.fillStyle = EDGE.base;
  c.fillRect(0, 0, N, N);
  const gap = N / EDGE.leaves;
  // leaves: horizontal lines (v = height), each leaf a lit edge over a dark gap; a gathering's fold a deeper gap
  for (let i = 0; i < EDGE.leaves; i++) {
    const y = i * gap + (h2(i, 1) - 0.5) * gap * 0.3;
    const g = i % EDGE.perGathering === 0;
    const wob = (x: number, k: number) => y + (vnoise2(x / 240, i, k) - 0.5) * gap * 0.7;
    c.strokeStyle = `rgba(52,36,18,${g ? EDGE.gathering : EDGE.leaf * (0.55 + 0.9 * h2(i, 2))})`;
    c.lineWidth = g ? gap * 0.5 : gap * (0.16 + 0.2 * h2(i, 3));
    c.beginPath();
    c.moveTo(0, wob(0, 4));
    for (let x = 0; x <= N; x += 48) c.lineTo(x, wob(x, 4));
    c.stroke();
    c.strokeStyle = `rgba(248,236,206,${0.16 + 0.2 * h2(i, 9)})`;
    c.lineWidth = gap * 0.22;
    c.beginPath();
    c.moveTo(0, wob(0, 4) + gap * 0.42);
    for (let x = 0; x <= N; x += 48) c.lineTo(x, wob(x, 4) + gap * 0.42);
    c.stroke();
  }
  // red sprinkle
  for (let k = 0; k < EDGE.sprinkle; k++) {
    c.fillStyle = `rgba(150,40,22,${0.22 + 0.42 * h2(k, 5)})`;
    c.beginPath();
    c.arc(h2(k, 6) * N, h2(k, 7) * N, 0.8 + 2.0 * h2(k, 8), 0, Math.PI * 2);
    c.fill();
  }
  edgeT = mkTexture(cv, true, true);
  return edgeT;
}

let coverT: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture; metal: THREE.CanvasTexture } | null = null;
/** the front cover: dark calf, blind fillets, a gilt double fillet frame, gilt corner fleurons and a gilt sun */
function coverTextures() {
  if (coverT) return coverT;
  const Wp = 900, Hp = Math.round(900 * ((H + 2 * BOOK_SIZE.square) / (W + BOOK_SIZE.square)));
  const lt = leatherTextures();
  const mk = () => mkCanvas(Wp, Hp);
  const [cv, c] = mk();
  const [bv, b] = mk();
  const [rv, r] = mk();
  const [mv, m] = mk();
  c.drawImage(lt.map.image as HTMLCanvasElement, 0, 0, Wp, Hp);
  b.drawImage(lt.bump.image as HTMLCanvasElement, 0, 0, Wp, Hp);
  r.fillStyle = '#9a9a9a';
  r.fillRect(0, 0, Wp, Hp);
  m.fillStyle = '#000';
  m.fillRect(0, 0, Wp, Hp);
  // gilt: drawn into the colour (gold), roughness (low), metalness (1) and bump (pressed in)
  const gilt = (fn: (x: CanvasRenderingContext2D) => void) => {
    for (const [ctx, col] of [[c, '#c9a23c'], [r, '#4a4a4a'], [m, '#ffffff'], [b, 'rgba(0,0,0,0.85)']] as const) {
      ctx.save();
      ctx.fillStyle = ctx.strokeStyle = col;
      fn(ctx);
      ctx.restore();
    }
  };
  const cx = Wp / 2, cy = Hp / 2;
  gilt((x) => {
    x.lineWidth = 5;
    x.strokeRect(46, 46, Wp - 92, Hp - 92);
    x.lineWidth = 2.2;
    x.strokeRect(60, 60, Wp - 120, Hp - 120);
    // corner fleurons: a leaf spray in each corner
    for (const [fx, fy, sx, sy] of [[60, 60, 1, 1], [Wp - 60, 60, -1, 1], [60, Hp - 60, 1, -1], [Wp - 60, Hp - 60, -1, -1]]) {
      x.save();
      x.translate(fx, fy);
      x.scale(sx, sy);
      for (let k = 0; k < 3; k++) {
        x.save();
        x.rotate(0.25 + k * 0.52);
        x.beginPath();
        x.moveTo(0, 0);
        x.quadraticCurveTo(26, -10, 62, 0);
        x.quadraticCurveTo(26, 10, 0, 0);
        x.fill();
        x.restore();
      }
      x.beginPath();
      x.arc(22, 22, 5, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    // the centrepiece: a sun (gold's own sign) in a lozenge of dots
    x.save();
    x.translate(cx, cy);
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      const L = k % 2 ? 118 : 150;
      x.save();
      x.rotate(a);
      x.beginPath();
      x.moveTo(-9, 70);
      x.quadraticCurveTo(0, 70 + L * 0.5, 0, 70 + L * 0.62);
      x.quadraticCurveTo(0, 70 + L * 0.5, 9, 70);
      x.fill();
      x.restore();
    }
    x.lineWidth = 5;
    x.beginPath();
    x.arc(0, 0, 64, 0, Math.PI * 2);
    x.stroke();
    x.beginPath();
    x.arc(0, 0, 8, 0, Math.PI * 2);
    x.fill();
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      x.beginPath();
      x.arc(Math.cos(a) * 255, Math.sin(a) * 330, 4.5, 0, Math.PI * 2);
      x.fill();
    }
    x.restore();
  });
  // blind fillets (pressed, darker): a panel inside the gilt frame
  for (const [ctx, col] of [[c, 'rgba(8,4,2,0.6)'], [b, 'rgba(0,0,0,0.9)']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.strokeRect(118, 118, Wp - 236, Hp - 236);
    ctx.strokeRect(128, 128, Wp - 256, Hp - 256);
  }
  // wear: the gilt rubbed at the edges and high spots
  for (let k = 0; k < 2600; k++) {
    const x = h2(k, 41) * Wp, y = h2(k, 42) * Hp;
    const rr = 1 + 3 * h2(k, 43);
    c.fillStyle = 'rgba(40,20,10,0.5)';
    m.fillStyle = '#000';
    for (const ctx of [c, m]) {
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  coverT = { map: mkTexture(cv, true), bump: mkTexture(bv, false), rough: mkTexture(rv, false), metal: mkTexture(mv, false) };
  return coverT;
}

// ---------------------------------------------------------------- contact shadows, the manicule
let shadowTexs: Record<string, THREE.CanvasTexture> = {};
/** a soft dark blob under a thin paper piece, nudged away from the candle (page +x, a little −y) */
/**
 * a flap's contact shadow on the page (sweep 7: the flaps wore a pale grey halo a centimetre wide, the notebook's cover
 * at 65-66 s, ch2's slip, the town's flap, the lab's: contactShadow's blur grows with the piece, so round a 7 cm flap
 * it read as the flap floating). A flap lying on the page darkens only a hair round its edge: `spread` cm of falloff
 * (`spreadRaised` for a flap raised on pressed figures, `z`), at `opacity` (faded out as it lifts; the shadow map
 * takes over).
 */
export const FLAP_SHADOW = { spread: 0.14, spreadRaised: 0.28, opacity: 0.42 };
function flapShadow(w: number, h: number, spread: number, z: number, cut?: Drawer) {
  const pxcm = 24;
  const m = spread * 3;
  const [cv, c] = mkCanvas(Math.ceil((w + 2 * m) * pxcm), Math.ceil((h + 2 * m) * pxcm));
  c.filter = `blur(${((spread * pxcm) / 2).toFixed(2)}px)`;
  c.fillStyle = '#fff';
  if (cut) {
    // the flap's own outline (its rounded corners), so the shadow never shows a square corner past it
    c.save();
    c.translate(m * pxcm, m * pxcm);
    cut(c, scaleFor(w, h, pxcm));
    c.restore();
  } else c.fillRect(m * pxcm, m * pxcm, w * pxcm, h * pxcm);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(cv.width / pxcm, cv.height / pxcm),
    new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: mkTexture(cv, false), transparent: true, opacity: FLAP_SHADOW.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  );
  mesh.position.set(0.03, -0.02, z);
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * a slip's or a tipped-in leaf's contact shadow (sweep 8): as a flap's, a hair of falloff round its edge. contactShadow's
 * blur grows with the piece, so round the PROTONS slip and THE BILL it read as a pale rounded box a centimetre wide,
 * the slip sitting on a grey tray (196-206, 29, 113). `spread` cm of falloff, at `opacity`
 */
export function tightShadow(w: number, h: number, spread = FLAP_SHADOW.spread, opacity = FLAP_SHADOW.opacity, z = 0.002) {
  const m = flapShadow(w, h, spread, z);
  (m.material as THREE.MeshBasicMaterial).opacity = opacity;
  return m;
}

export function contactShadow(w: number, h: number, round: boolean, opacity = 0.35, z = 0.002) {
  const key = round ? 'r' : 'q';
  let tex = shadowTexs[key];
  if (!tex) {
    const N = 256;
    const [cv, c] = mkCanvas(N, N);
    c.filter = 'blur(10px)';
    c.fillStyle = '#fff';
    if (round) {
      c.beginPath();
      c.arc(N / 2, N / 2, N * 0.4, 0, Math.PI * 2);
      c.fill();
    } else c.fillRect(N * 0.1, N * 0.1, N * 0.8, N * 0.8);
    tex = shadowTexs[key] = mkTexture(cv, false);
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w / 0.8, h / 0.8),
    new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  );
  m.position.set(0.09, -0.05, z);
  m.renderOrder = 1;
  return m;
}

/** the manicule (a pointing hand, ☞) drawn with a pen: cuff, the back of the hand, curled fingers, the index finger */
export function drawManicule(c: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, hand = true) {
  const u = w / 2;
  c.save();
  c.translate(x, y);
  c.scale(u, u);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = hand ? 0.075 : 0.06;
  c.lineCap = c.lineJoin = 'round';
  // the cuff (a ruffle at the wrist)
  c.beginPath();
  c.moveTo(0.05, 0.12);
  for (let k = 0; k <= 4; k++) c.quadraticCurveTo(-0.05 + (k % 2) * 0.12, 0.12 + (k + 0.5) * 0.17, 0.05, 0.12 + (k + 1) * 0.17);
  c.stroke();
  c.beginPath();
  c.moveTo(0.05, 0.12);
  c.lineTo(0.3, 0.16);
  c.moveTo(0.05, 0.97);
  c.lineTo(0.3, 0.9);
  c.moveTo(0.3, 0.16);
  c.lineTo(0.3, 0.9);
  c.stroke();
  // the back of the hand and the index finger along the top
  c.beginPath();
  c.moveTo(0.3, 0.2);
  c.bezierCurveTo(0.5, 0.08, 0.75, 0.14, 0.95, 0.3);
  c.lineTo(1.86, 0.3);
  c.quadraticCurveTo(1.98, 0.38, 1.86, 0.46);
  c.lineTo(1.0, 0.46);
  c.stroke();
  // the thumb, folded over
  c.beginPath();
  c.moveTo(0.62, 0.4);
  c.quadraticCurveTo(0.85, 0.5, 1.06, 0.5);
  c.quadraticCurveTo(1.12, 0.56, 1.02, 0.6);
  c.quadraticCurveTo(0.8, 0.6, 0.62, 0.52);
  c.stroke();
  // three curled fingers
  for (let k = 0; k < 3; k++) {
    const yy = 0.6 + k * 0.11;
    c.beginPath();
    c.moveTo(0.62, yy);
    c.quadraticCurveTo(1.0 - k * 0.04, yy - 0.02, 1.0 - k * 0.04, yy + 0.05);
    c.quadraticCurveTo(1.0 - k * 0.04, yy + 0.1, 0.62, yy + 0.1);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0.3, 0.9);
  c.quadraticCurveTo(0.5, 0.95, 0.66, 0.92);
  c.stroke();
  // a few hatch strokes of shadow under the finger and in the palm
  c.lineWidth = hand ? 0.03 : 0.025;
  for (let k = 0; k < 6; k++) {
    c.beginPath();
    c.moveTo(1.05 + k * 0.12, 0.44);
    c.lineTo(1.12 + k * 0.12, 0.36);
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- the morning's window (a gobo for the shaft)
let goboT: THREE.CanvasTexture | null = null;
/** a leaded window seen by the light: four tall panes in diamond quarries, soft-edged (projected by the shaft) */
function windowGobo() {
  if (goboT) return goboT;
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  c.save();
  c.filter = 'blur(6px)';
  c.fillStyle = '#fff';
  const panes = [[0.2, 0.14, 0.27, 0.34], [0.53, 0.14, 0.27, 0.34], [0.2, 0.53, 0.27, 0.34], [0.53, 0.53, 0.27, 0.34]];
  for (const [x, y, w, h] of panes) c.fillRect(x * N, y * N, w * N, h * N);
  c.restore();
  // the lead quarries: thin diagonal shadows across the panes
  c.save();
  c.filter = 'blur(2px)';
  c.strokeStyle = 'rgba(0,0,0,0.55)';
  c.lineWidth = 3;
  for (let k = -12; k <= 12; k++) {
    c.beginPath();
    c.moveTo((0.5 + k * 0.06) * N - N, 0);
    c.lineTo((0.5 + k * 0.06) * N + N, 2 * N);
    c.moveTo((0.5 + k * 0.06) * N + N, 0);
    c.lineTo((0.5 + k * 0.06) * N - N, 2 * N);
    c.stroke();
  }
  c.restore();
  goboT = mkTexture(cv, true);
  return goboT;
}
