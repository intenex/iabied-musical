import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { pieceGeometry, SpotBeam, enableShadows } from './gh-chess.ts';
import { PS } from '../songs/stick/palette.ts';
import { BOARDS } from '../songs/stick/copy.ts';
import { loadFonts } from '../../motion/fonts.ts';

/**
 * THE FOUR BOARDS (No. 08 "Point a Stick", v2b; reused by ch2). Owner: builder C
 * (ps-c). The book's gameboard ladder (Ch. 6) as four boards on black velvet,
 * each in its own pool of light: what's lit is what you know.
 *   1 TIC-TAC-TOE  fully lit; its whole game tree draws itself above it (a tidy fan)
 *   2 CHESS        fully lit; a king topples; its tree runs off into the dark;
 *                  the rule-lines of the mate glow (the cage)
 *   3 HIDDEN       half the board under fog, pieces moving inside it
 *   4 UNKNOWN      the frame dissolves and the squares run on into the dark;
 *                  the dark squares can become the night sea (the beach is one square)
 * Everything is cut paper printed in woodcut ink (the codex's cousin): lines
 * thicken in shadow and thin out in the light, and any piece's ink can un-draw
 * (`unInk`), leaving a blank paper piece that tips over: the stick's work.
 * Stable API: it only grows.
 *
 * ── Units and frames ──────────────────────────────────────────────────────
 *   BOARD space: one square = 1. Origin = the board's centre ON the playing
 *   surface (y = 0). Files a.. run along +x, ranks 1.. along -z (rank 1 nearest
 *   a camera at +z), exactly like gh-chess. A rung's group carries its world
 *   placement (position / rotation / scale); Ladder places them for you
 *   (RUNG_SCALE: chess-size boards at 0.5 world units per square).
 *
 * ── Setup ────────────────────────────────────────────────────────────────
 *   await boardsReady()            fonts for the placards (once, before building)
 *   const ladder = new Ladder(cin)          all four rungs on the velvet (or build rungs alone:)
 *   new ChessRung(cin, o?) / new TttRung(cin, o?) / new FogRung(cin, o?) / new EdgeRung(cin, o?)
 *     o.position   FEN placement for the 8×8 rungs (white = 'paper' cut cotton, black = 'ink')
 *     o.moves      MoveSpec[]  { from, to, t (lands), dur?, style?: 'slide'|'hop' }
 *     o.topples    ToppleSpec[] { sq, t, dir? }   whoever stands on sq at t tips over
 *     o.placard    { num, name } | false   the paper placard's words (defaults: copy.ts BOARDS)
 *     o.pool       PoolOpts { radius, height, power, color, shadow }
 *
 * ── Every sub-frame ──────────────────────────────────────────────────────
 *   ladder.set({ t, sub, ttt?, chess?, fog?, edge? })   (sub = the SubFrame: soft shadows)
 *   rung.set({ t, sub, light 0..1, radius?, beam 0..1, spill?, motes?, show 0..1, placard 0..1, mod?, ...per rung })
 *     mod(id, pose)   edit any piece's InkPose before it's applied (id = its START square)
 *       e.g. strike a piece:  mod: (id, p) => { if (id === 'g8') Object.assign(p, struck(t, tHit)) }
 *       e.g. hop a knight:    mod: (id, p) => { if (id === 'g1') Object.assign(p, hop('g1', 'f3', u)) }
 *     TttRung   + tree 0..1 (its whole tree draws itself), outcomes 0..1 (the rim of results)
 *     ChessRung + tree 0..1 (the runaway tree), cage 0..1 (the mate's rule-lines glow)
 *     FogRung   + fog 0..1 (the fog rolls over `cover` of the board), cover 0..1 (default 0.55)
 *     EdgeRung  + edge 0..1 (frame dissolves, squares run on into the dark),
 *                 sea 0..1 (dark squares become the night sea), beach 0..1 (the lit beach square)
 *
 * ── Lookups (world space, call after set) ────────────────────────────────
 *   sq(name, n = 8) → board-space Vector3   ('e4'; n = 3 for tic-tac-toe, 'b2' its centre)
 *   rung.sqWorld('e4') → world Vector3       a square's centre on the surface
 *   rung.pieceWorld(id, 'top'|'head'|'base'|'center') → world Vector3
 *   rung.game.piece(id) → InkPiece; rung.game.squareOf(id, t); rung.game.posOf(id, t)
 *   rung.poolCentre() → world Vector3; ladder.rungs.{ttt, chess, fog, edge}
 *
 * ── Pieces ───────────────────────────────────────────────────────────────
 *   new InkPiece(kind 'K'|'Q'|'R'|'B'|'N'|'P'|'X'|'O', side 'paper'|'ink'|'red', env?)
 *   piece.set({ pos, lift, yaw, lean, leanYaw, topple 0..1, toppleYaw, unInk 0..1,
 *               glow, dim, scale, visible })
 *     unInk: the ink lines un-draw stroke by stroke from the top (a hairline of
 *     lattice light where they leave), then the fill drains to blank paper.
 *   struck(t, tHit, dir?) → { unInk, topple, toppleYaw }   the standard "the stick
 *     arrives" timing: ink gone by STRIKE.ink s, tips at STRIKE.tip (pure function of t)
 *   hop(from, to, u, n = 8) → { pos, lift, lean, leanYaw }   a hop (a knight's L) at progress u
 *
 * ── Materials (shared with the forge) ─────────────────────────────────────
 *   woodcutMaterial(o) → a lit MeshStandardMaterial printed in woodcut ink
 *     (hatching follows `mode`, reacts to the real light, un-inks, frosts):
 *     mat.userData.u.{uUnInk, uGlow, uFrostO, uFrostR, uFrostAmt, uDim}
 *   PoolLight   a spot from above with soft shadows and a haze beam; set({ spill }) lets its light run past the
 *               board onto the velvet, set({ motes }) puts dust in the beam (BeamMotes, MOTES)
 *   ladder.set({ rim, velvet })   a cool moon behind the line (LADDER_RIM) and the velvet's lift (sweep 7)
 *   velvetMaterial(env)   the black velvet
 */

// ---------------------------------------------------------------- helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const seg = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x: number, s = 1.7) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const col = (c: string) => new THREE.Color(c);
const smooth01 = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

/** chess-size rungs: world units per square */
export const RUNG_SCALE = 0.5;

let readyP: Promise<void> | null = null;
/** fonts for the placards (await once before building) */
export function boardsReady() {
  readyP ??= loadFonts().then(() =>
    Promise.all([document.fonts.load('900 80px "Big Shoulders Display"'), document.fonts.load('italic 600 60px Fraunces')]).then(() => undefined),
  );
  return readyP;
}

// ---------------------------------------------------------------- squares
export function sq(name: string, n = 8): THREE.Vector3 {
  const f = name.charCodeAt(0) - 97;
  const r = Number(name.slice(1)) - 1;
  const h = (n - 1) / 2;
  return new THREE.Vector3(f - h, 0, h - r);
}
export const sqName = (file: number, rank: number) => String.fromCharCode(97 + file) + String(rank + 1);

// ---------------------------------------------------------------- woodcut material
export interface WoodcutOpts {
  color?: THREE.ColorRepresentation;
  vertexColors?: boolean;
  /** an ink body: paper-coloured hairlines that thicken in the light */
  invert?: boolean;
  /** per-vertex/instance `aInk` attribute (1 = ink body) instead of `invert` */
  inkAttr?: boolean;
  /** hatch field: 'rings' object y (turned pieces), 'diag' object xz, 'world' world xz, 'side' object x+y */
  mode?: 'rings' | 'diag' | 'world' | 'side';
  /** base hatch lines per unit (object or world): lines snap to octaves of it, spaced ~px pixels on screen */
  freq?: number;
  /** on-screen spacing of the hatch lines (px at the render size; default 5.5) */
  px?: number;
  /** cross-hatching in the deepest shade 0..1 (default 0: woodcut cuts run one way) */
  cross?: number;
  /** ice-fern tiles per world metre (frost) */
  frostScale?: number;
  /** line strength 0..1 */
  line?: number;
  /** linear luminance that counts as fully lit */
  ref?: number;
  /** silhouette ink 0..1 */
  outline?: number;
  fibre?: number;
  roughness?: number;
  env?: THREE.Texture;
  envAmt?: number;
  /** un-ink sweep axis (object space) and its extent along it */
  axis?: THREE.Vector3;
  range?: [number, number];
  /** the blank paper an un-inked surface drains to */
  blank?: THREE.ColorRepresentation;
  side?: THREE.Side;
  map?: THREE.Texture | null;
  transparent?: boolean;
}
export type WoodcutMaterial = THREE.MeshStandardMaterial & { userData: { u: Record<string, THREE.IUniform> } };

const WC_MODE = { rings: 0, diag: 1, world: 2, side: 3 } as const;

/**
 * ice ferns: dendrites drawn on a tileable canvas (white on black, used as a mask): main stems that
 * fork, each feathered with short side branches at about 60°, the way frost grows on a window
 */
let FROST_TEX: THREE.CanvasTexture | null = null;
export function frostTexture(): THREE.CanvasTexture {
  if (FROST_TEX) return FROST_TEX;
  const N = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, N, N);
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  let seed = 1;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const seg = (x0: number, y0: number, x1: number, y1: number, w: number, a: number) => {
    c.globalAlpha = a;
    c.lineWidth = w;
    for (const dx of [-N, 0, N])
      for (const dy of [-N, 0, N]) {
        c.beginPath();
        c.moveTo(x0 + dx, y0 + dy);
        c.lineTo(x1 + dx, y1 + dy);
        c.stroke();
      }
  };
  const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const steps = Math.max(2, Math.floor(len / 9));
    let px = x;
    let py = y;
    let a = ang;
    for (let i = 0; i < steps; i++) {
      a += (rnd() - 0.5) * 0.12;
      const nx = px + Math.cos(a) * (len / steps);
      const ny = py + Math.sin(a) * (len / steps);
      const ww = w * (1 - (i / steps) * 0.7);
      seg(px, py, nx, ny, ww, 0.95);
      // feathers: short side twigs both sides, shrinking toward the tip
      if (depth > 0 && i % 2 === 0) {
        const fl = len * 0.22 * (1 - i / steps) + 4;
        for (const sgn of [-1, 1]) {
          if (rnd() < 0.85) branch(nx, ny, a + sgn * (1.0 + (rnd() - 0.5) * 0.2), fl * (0.6 + 0.5 * rnd()), ww * 0.55, depth - 1);
        }
      }
      // an occasional fork into a new stem
      if (depth > 1 && rnd() < 0.06) branch(nx, ny, a + (rnd() < 0.5 ? -1 : 1) * 0.55, len * 0.55, ww * 0.85, depth - 1);
      px = nx;
      py = ny;
    }
  };
  for (let k = 0; k < 10; k++) branch(rnd() * N, rnd() * N, rnd() * Math.PI * 2, 260 + rnd() * 260, 5.0, 3);
  // a fine crystalline grain between the ferns
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * N;
    const y = rnd() * N;
    const a = rnd() * Math.PI;
    const l = 2 + rnd() * 6;
    seg(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 0.8, 0.35);
  }
  c.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  FROST_TEX = t;
  return t;
}

export function woodcutMaterial(o: WoodcutOpts = {}): WoodcutMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: o.color ?? PS.amateLight,
    vertexColors: !!o.vertexColors,
    roughness: o.roughness ?? 0.86,
    metalness: 0,
    envMapIntensity: o.envAmt ?? 0.02,
    side: o.side ?? THREE.FrontSide,
    map: o.map ?? null,
    transparent: !!o.transparent,
  }) as WoodcutMaterial;
  if (o.env) mat.envMap = o.env;
  const u: Record<string, THREE.IUniform> = {
    uInkC: { value: col(PS.ink) },
    uHair: { value: col(PS.amateLight) },
    uBlank: { value: new THREE.Color(o.blank ?? '#EFE6D2') },
    uMode: { value: WC_MODE[o.mode ?? 'rings'] },
    uFreq: { value: o.freq ?? 40 },
    uLineAmt: { value: o.line ?? 1 },
    uRef: { value: o.ref ?? 1.0 },
    uInvert: { value: o.invert ? 1 : 0 },
    uOutline: { value: o.outline ?? 0 },
    uFibre: { value: o.fibre ?? 0.22 },
    uUnInk: { value: 0 },
    uAxis: { value: (o.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize() },
    uY0: { value: o.range?.[0] ?? 0 },
    uY1: { value: o.range?.[1] ?? 1 },
    uFrontGlow: { value: 1.2 },
    uFrostO: { value: new THREE.Vector3() },
    uFrostR: { value: 0 },
    uFrostAmt: { value: 0 },
    uFrostC: { value: col(PS.frost) },
    uFrostTex: { value: frostTexture() },
    uFrostScale: { value: o.frostScale ?? 2.2 },
    uGlow: { value: 0 },
    uGlowC: { value: col(PS.fire) },
    uDim: { value: 0 },
    uCross: { value: o.cross ?? 0 },
  };
  mat.userData.u = u;
  mat.defines = { ...(mat.defines ?? {}), WC_PX: (o.px ?? 9).toFixed(2) };
  if (o.inkAttr) mat.defines.WC_INK_ATTR = '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vObjP; varying vec3 vWcP; varying float vInk;
        #ifdef WC_INK_ATTR
        attribute float aInk;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vObjP = position;
        #ifdef WC_INK_ATTR
        vInk = aInk;
        #else
        vInk = 0.0;
        #endif`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
        vWcP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
        vWcP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vObjP; varying vec3 vWcP; varying float vInk;
        uniform vec3 uInkC, uHair, uBlank, uAxis, uFrostO, uFrostC, uGlowC;
        uniform sampler2D uFrostTex; uniform float uFrostScale;
        uniform float uCross, uMode, uFreq, uLineAmt, uRef, uInvert, uOutline, uFibre, uUnInk, uY0, uY1, uFrontGlow, uFrostR, uFrostAmt, uGlow, uDim;
        ${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float wcInv = max(uInvert, vInk);
        // the hatch field: s (the cut direction) and s2 (across it), in units of the chosen space
        vec3 wcSp = uMode > 1.5 && uMode < 2.5 ? vWcP : vObjP;
        vec3 wcNn = normalize(cross(dFdx(wcSp), dFdy(wcSp)));
        vec3 wcAn = abs(wcNn);
        float wcS; float wcS2;
        if (uMode < 0.5) { wcS = vObjP.y; wcS2 = dot(vObjP.xz, vec2(0.7071, 0.7071)); }
        else if (uMode < 1.5) { wcS = dot(vObjP.xz, vec2(0.7071, 0.7071)); wcS2 = dot(vObjP.xz, vec2(0.7071, -0.7071)); }
        else if (wcAn.y > max(wcAn.x, wcAn.z)) { wcS = dot(wcSp.xz, vec2(0.7071, 0.7071)); wcS2 = dot(wcSp.xz, vec2(0.7071, -0.7071)); }
        else if (wcAn.x > wcAn.z) { wcS = dot(wcSp.zy, vec2(0.6, 0.8)); wcS2 = dot(wcSp.zy, vec2(0.8, -0.6)); }
        else { wcS = dot(wcSp.xy, vec2(0.6, 0.8)); wcS2 = dot(wcSp.xy, vec2(0.8, -0.6)); }
        // a little hand-cut wobble in every line
        wcS += (0.18 / uFreq) * (vnoise(vec3(wcS * uFreq * 0.35, wcS2 * uFreq * 0.08, 1.7)) - 0.5);
        // constant on-screen density: pick the octave of uFreq that spaces lines ~uPx pixels apart,
        // and fade the in-between lines in as the camera closes (no swimming, no moire)
        float wcD = max(fwidth(wcS), 1e-7);
        float wcLev = clamp(log2(1.0 / (WC_PX * wcD * uFreq)), -4.0, 5.0);
        float wcF0 = uFreq * exp2(floor(wcLev));
        float wcW = fract(wcLev);
        float wcF = wcS * wcF0;
        float wcY = clamp((dot(vObjP, uAxis) - uY0) / max(1e-4, uY1 - uY0), 0.0, 1.0);
        float wcIdx = floor(wcS * uFreq * 2.0);
        float wcStag = (hash12(vec2(wcIdx, 3.1)) - 0.5) * 0.3;
        float wcLineFront = 1.25 - clamp(uUnInk / 0.7, 0.0, 1.0) * 1.6 + wcStag;
        float wcGone = uUnInk > 0.0 ? step(wcLineFront, wcY) : 0.0;
        float wcDrainFront = 1.2 - clamp((uUnInk - 0.3) / 0.7, 0.0, 1.0) * 1.5;
        float wcDrain = uUnInk > 0.0 ? smoothstep(wcDrainFront - 0.05, wcDrainFront + 0.05, wcY) : 0.0;
        vec3 wcFp = wcSp;
        float wcFb = vnoise(wcFp * vec3(70.0, 9.0, 70.0)) * 0.6 + vnoise(wcFp * 230.0) * 0.4;
        diffuseColor.rgb *= 1.0 - uFibre * (wcFb - 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, uBlank, wcDrain);
        diffuseColor.rgb *= 1.0 - uDim;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          float tone = clamp(lum / uRef, 0.0, 1.0);
          float inv = wcInv * (1.0 - wcDrain);
          float lw = inv > 0.5 ? mix(0.05, 0.42, tone * tone) : mix(0.62, 0.04, sqrt(tone));
          // a cut is never finer than ~1.3 px: where the tone asks for less, the line drops out instead
          float minW = 1.3 / WC_PX;
          float keep = smoothstep(minW * 0.35, minW * 0.8, lw);
          lw = max(lw, minW);
          float lwk = lw * (1.0 - 0.45 * wcW);
          float F1 = wcF * 2.0;
          float aa0 = fwidth(wcF) * 1.1;
          float aa1 = fwidth(F1) * 1.1;
          float L0 = 1.0 - smoothstep(lwk * 0.5 - aa0, lwk * 0.5 + aa0, abs(fract(wcF) - 0.5));
          float L1 = (1.0 - smoothstep(lwk * 0.5 - aa1, lwk * 0.5 + aa1, abs(fract(F1) - 0.5))) * wcW;
          float L = max(L0, L1) * keep;
          // a second family crosses only in the deepest shade (paper bodies)
          float F2 = wcS2 * wcF0 * 1.0;
          float a2 = fwidth(F2) * 1.1;
          float w2 = 0.3 * (1.0 - smoothstep(0.0, 0.06, tone)) * uCross;
          float L2 = (1.0 - smoothstep(w2 * 0.5 - a2, w2 * 0.5 + a2, abs(fract(F2) - 0.5))) * (1.0 - inv);
          L = max(L, L2);
          L *= uLineAmt * (1.0 - wcGone) * (1.0 - wcDrain);
          float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
          float ol = (1.0 - smoothstep(0.16, 0.3, ndv)) * uOutline * (1.0 - wcDrain) * (1.0 - wcGone);
          if (inv > 0.5) {
            outgoingLight = mix(outgoingLight, uHair * (0.02 + lum * 0.9), L);
          } else {
            outgoingLight = mix(outgoingLight, outgoingLight * 0.05 + uInkC * 0.004, max(L, ol));
          }
          // where the ink is leaving: a hairline of lattice light
          float fr = uUnInk > 0.0 && uUnInk < 0.99 ? exp(-pow((wcY - wcLineFront) * 30.0, 2.0)) * uFrontGlow : 0.0;
          outgoingLight += vec3(0.55, 0.8, 1.4) * fr * (1.0 - wcDrain);
          // frost (the forge's cold): a white crust grows out from uFrostO with a ragged, crisp front;
          // inside it, fine feathers of white cut radiating from the source, and glints
          if (uFrostAmt > 0.0 && uFrostR > 0.0) {
            vec3 rel = vWcP - uFrostO;
            float fd = length(rel);
            float en = fbm3(vWcP * 3.5) * 0.6 + fbm3(vWcP * 11.0 + 3.0) * 0.4;
            float front = uFrostR * (0.72 + 0.56 * en);
            float cover = (1.0 - smoothstep(front - 0.025, front + 0.005, fd)) * uFrostAmt;
            if (cover > 0.0) {
              vec3 n3 = abs(normalize(cross(dFdx(vWcP), dFdy(vWcP))));
              // ice ferns: a drawn dendrite texture (frostTexture), projected on the dominant plane
              vec2 fuv = n3.y > max(n3.x, n3.z) ? vWcP.xz : (n3.x > n3.z ? vWcP.zy : vWcP.xy);
              fuv *= uFrostScale;
              float fa = texture2D(uFrostTex, fuv).r;
              float fb = texture2D(uFrostTex, fuv * 2.37 + 0.31).r;
              float fern = max(fa, fb * 0.6);
              // far away (or tiny on screen) the ferns fade to their average white
              float fwf = length(fwidth(fuv));
              fern = mix(fern, 0.35, smoothstep(0.004, 0.02, fwf));
              // near the source the frost is a thick white coat; toward the front it's lace
              float coat = 1.0 - smoothstep(uFrostR * 0.12, uFrostR * 0.5, fd);
              float rim = smoothstep(front - 0.1, front - 0.01, fd);
              float lit = max(lum, 0.1);
              vec3 crust = uFrostC * vec3(0.86, 0.94, 1.0) * (0.25 + 0.7 * lit);
              vec3 fc = outgoingLight * vec3(0.6, 0.7, 0.85);
              fc = mix(fc, crust * 1.15, clamp(coat * 0.75 + rim * 0.45, 0.0, 1.0));
              fc = mix(fc, crust * 1.6 + uFrostC * 0.04, fern);
              outgoingLight = mix(outgoingLight, fc, cover);
            }
          }
          outgoingLight += uGlowC * uGlow;
        }
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `ps-woodcut-v4${o.inkAttr ? '-ink' : ''}-${(o.px ?? 9).toFixed(2)}`;
  return mat;
}

/** the black velvet the boards stand on (sheen at grazing angles, a fibre pile) */
export function velvetMaterial(env?: THREE.Texture) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x0b0a0c,
    roughness: 0.95,
    metalness: 0,
    sheen: 1,
    sheenColor: new THREE.Color(0x4a3a30),
    sheenRoughness: 0.45,
    envMapIntensity: 0.015,
  });
  if (env) m.envMap = env;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVelW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvVelW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vVelW;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float vp = vnoise(vVelW * vec3(3.0, 1.0, 3.0)) * 0.5 + vnoise(vVelW * 40.0) * 0.5;
        diffuseColor.rgb *= 0.75 + 0.5 * vp;`,
      );
  };
  m.customProgramCacheKey = () => 'ps-velvet-v1';
  return m;
}

// ---------------------------------------------------------------- the pool of light
export interface PoolOpts {
  radius?: number;
  height?: number;
  power?: number;
  color?: THREE.ColorRepresentation;
  shadow?: number;
  /** the lamp leans toward the camera side (+z) by this fraction of its height (lights card faces) */
  lean?: number;
}
export class PoolLight {
  readonly group = new THREE.Group();
  readonly spot: THREE.SpotLight;
  readonly beam = new SpotBeam();
  /** dust drifting in the beam (off unless set({ motes }) asks for it) */
  readonly motes = new BeamMotes();
  constructor(r: THREE.WebGLRenderer, readonly o: PoolOpts = {}) {
    enableShadows(r);
    this.group.add(this.motes.points);
    this.spot = new THREE.SpotLight(o.color ?? PS.fireHot, 0, 0, 0.4, 0.22, 2);
    this.spot.castShadow = true;
    const S = o.shadow ?? 2048;
    this.spot.shadow.mapSize.set(S, S);
    this.spot.shadow.bias = -0.0002;
    this.spot.shadow.normalBias = 0.015;
    this.spot.shadow.camera.near = 0.5;
    this.spot.shadow.camera.far = 40;
    this.group.add(this.spot, this.spot.target, this.beam.mesh);
  }
  /**
   * at = world floor centre of the pool; light 0..1 dims it; radius / height in
   * world units; beam 0..1 = the haze cone; sub = the SubFrame (soft shadows)
   */
  /**
   * spill (default 1): the light's cone reaches spill × radius, softening from 0.8 × radius out, so the velvet
   * round the board catches the edge of the pool (the haze cone keeps `radius`); motes 0..1: dust in the beam
   */
  set(p: { at: THREE.Vector3; light?: number; radius?: number; height?: number; power?: number; color?: THREE.ColorRepresentation; beam?: number; sub?: { k: number; n: number }; soft?: number; time?: number; spill?: number; motes?: number }) {
    const h = p.height ?? this.o.height ?? 7;
    const rad = p.radius ?? this.o.radius ?? 2.5;
    const lean = this.o.lean ?? 0.35;
    const light = clamp01(p.light ?? 1);
    const pos = new THREE.Vector3(p.at.x, p.at.y + h, p.at.z + h * lean);
    const L = Math.hypot(h, h * lean);
    const spill = Math.max(1, p.spill ?? 1);
    this.spot.angle = Math.atan((rad * spill) / L);
    this.spot.penumbra = spill > 1 ? 1 - 0.78 / spill : 0.22;
    this.spot.position.copy(pos);
    this.spot.target.position.copy(p.at);
    // intensity scales with distance² so the pool's brightness holds whatever its height
    this.spot.intensity = (p.power ?? this.o.power ?? 7) * L * L * light;
    this.spot.color.set((p.color ?? this.o.color ?? PS.fireHot) as THREE.ColorRepresentation);
    this.spot.visible = light > 0.001;
    const soft = p.soft ?? 0.12 * h;
    if (p.sub && p.sub.n > 1 && soft > 0) {
      const k = p.sub.k;
      const rr = Math.sqrt((k + 0.5) / p.sub.n) * soft;
      const th = k * 2.39996 + 0.7;
      const d = new THREE.Vector3().subVectors(p.at, pos).normalize();
      const a = new THREE.Vector3(0, 1, 0).cross(d).normalize();
      const b = d.clone().cross(a).normalize();
      this.spot.position.addScaledVector(a, Math.cos(th) * rr).addScaledVector(b, Math.sin(th) * rr);
    }
    this.spot.target.updateMatrixWorld();
    const beam = (p.beam ?? 0.6) * light;
    this.beam.set({ from: pos, to: p.at, radius: rad * 1.02, color: p.color ?? this.o.color ?? PS.fireHot, amt: 0.05 * beam, time: p.time ?? 0 });
    // the motes keep to the lamp's still position (not the soft-shadow jitter above)
    this.motes.set({ from: new THREE.Vector3(p.at.x, p.at.y + h, p.at.z + h * lean), to: p.at, radius: rad, color: p.color ?? this.o.color ?? PS.fireHot, amt: (p.motes ?? 0) * light, time: p.time ?? 0 });
  }
}

/**
 * Dust in a pool's beam: a few hundred specks inside the cone, drifting down and sideways very slowly, each catching
 * the lamp now and then (a slow glint). Brightest near the lamp's axis, gone near the floor, the lamp and the lens.
 */
export const MOTES = {
  /** specks per beam */
  n: 260,
  /** speck size (world m) and the most pixels it may cover at 1080 lines */
  size: 0.014,
  maxPx: 3.2,
  /** drift: down the beam (fraction of its length per s) and sideways (m) */
  fall: 0.006,
  sway: 0.05,
  /** brightness (additive, × the lamp colour) */
  gain: 1.3,
};
export class BeamMotes {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;
  constructor(n = MOTES.n) {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(n * 4);
    let r = 0x2f6e2b1;
    const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    // positions are made in the shader; a dummy attribute keeps three happy
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uFrom: { value: new THREE.Vector3() },
        uTo: { value: new THREE.Vector3() },
        uRad: { value: 1 },
        uCol: { value: new THREE.Color() },
        uAmt: { value: 0 },
        uTime: { value: 0 },
        uPx: { value: 540 },
      },
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform vec3 uFrom, uTo; uniform float uRad, uTime, uPx, uAmt; varying float vB;
        void main(){
          vec3 ax = uTo - uFrom; float L = length(ax); vec3 d = ax / L;
          vec3 a = normalize(cross(abs(d.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), d)); vec3 b = cross(d, a);
          // along the beam: a slow fall that wraps; the envelope hides the wrap
          // (uniform in the cone's volume, which grows as u², so u = cube root)
          float u = pow(fract(aSeed.x + uTime * ${MOTES.fall.toFixed(4)} * (0.6 + 0.8 * aSeed.w)), 0.3333);
          float rr = sqrt(aSeed.y) * 0.92;
          float th = aSeed.z * 6.2832 + uTime * 0.05 * (aSeed.w - 0.5);
          vec3 p = uFrom + d * (u * L) + (a * cos(th) + b * sin(th)) * (rr * uRad * u);
          p += vec3(sin(uTime * 0.31 + aSeed.z * 40.0), sin(uTime * 0.23 + aSeed.w * 30.0) * 0.5, cos(uTime * 0.27 + aSeed.y * 50.0)) * ${MOTES.sway.toFixed(3)} * (0.5 + aSeed.w);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = -mv.z;
          float px = ${MOTES.size.toFixed(4)} * (0.45 + 1.1 * aSeed.w * aSeed.w) * projectionMatrix[1][1] * uPx / max(dist, 0.01);
          gl_PointSize = clamp(px, 1.0, ${MOTES.maxPx.toFixed(2)} * uPx / 540.0);
          // brighter near the axis and the lamp; gone at both ends; a slow glint as each speck turns
          float env = smoothstep(0.08, 0.25, u) * (1.0 - smoothstep(0.82, 0.97, u));
          float core = 1.0 - 0.6 * rr;
          float glint = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.6 + 1.2 * aSeed.y) + aSeed.x * 50.0), 3.0);
          float lens = smoothstep(1.2, 3.5, dist);
          // a speck smaller than a pixel spreads its light: keep its total, not its peak
          float cov = min(1.0, px * px);
          vB = uAmt * env * core * glint * lens * cov * ${MOTES.gain.toFixed(2)};
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; varying float vB;
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float f = max(0.0, 1.0 - dot(q, q)); gl_FragColor = vec4(uCol * vB * f * f, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }
  set(p: { from: THREE.Vector3; to: THREE.Vector3; radius: number; color: THREE.ColorRepresentation; amt: number; time: number }) {
    const u = this.mat.uniforms;
    u.uFrom.value.copy(p.from);
    u.uTo.value.copy(p.to);
    u.uRad.value = p.radius;
    u.uCol.value.set(p.color as THREE.ColorRepresentation);
    u.uAmt.value = p.amt;
    u.uTime.value = p.time;
    this.points.visible = p.amt > 0.001;
    this.points.onBeforeRender = (r) => {
      const v = new THREE.Vector2();
      r.getDrawingBufferSize(v);
      u.uPx.value = v.y / 2;
    };
  }
}

// ---------------------------------------------------------------- pieces
export type InkKind = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' | 'X' | 'O';
export type InkSide = 'paper' | 'ink' | 'red';
export interface InkPose {
  pos: THREE.Vector3Like;
  lift: number;
  yaw: number;
  lean: number;
  leanYaw: number;
  topple: number;
  toppleYaw: number;
  unInk: number;
  glow: number;
  dim: number;
  scale: number;
  visible: boolean;
}
export const inkPose0 = (): InkPose => ({ pos: { x: 0, y: 0, z: 0 }, lift: 0, yaw: 0, lean: 0, leanYaw: 0, topple: 0, toppleYaw: 0, unInk: 0, glow: 0, dim: 0, scale: 1, visible: true });

/** fallen-over rest angle (lies on its collar) */
const REST: Record<InkKind, number> = { K: 1.32, Q: 1.3, B: 1.27, N: 1.25, R: 1.33, P: 1.22, X: 0, O: 0 };

interface InkGeo {
  body: THREE.BufferGeometry;
  accent?: THREE.BufferGeometry;
  top: number;
  rb: number;
  axis: THREE.Vector3;
  range: [number, number];
}
const inkGeoCache = new Map<InkKind, InkGeo>();
function tokenGeometry(kind: 'X' | 'O'): THREE.BufferGeometry {
  const T = 0.13;
  let shapes: THREE.Shape[];
  if (kind === 'O') {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.33, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.2, 0, Math.PI * 2, true);
    s.holes.push(hole);
    shapes = [s];
  } else {
    // two cut bars, a little tapered at the ends (a carver's X)
    const bar = (a: number) => {
      const s = new THREE.Shape();
      const L = 0.4;
      const w = 0.085;
      const pts: [number, number][] = [
        [-L, -w * 0.8],
        [0, -w],
        [L, -w * 0.8],
        [L + 0.02, 0],
        [L, w * 0.8],
        [0, w],
        [-L, w * 0.8],
        [-L - 0.02, 0],
      ];
      const c = Math.cos(a);
      const sn = Math.sin(a);
      pts.forEach(([x, y], i) => {
        const X = x * c - y * sn;
        const Y = x * sn + y * c;
        if (i === 0) s.moveTo(X, Y);
        else s.lineTo(X, Y);
      });
      s.closePath();
      return s;
    };
    shapes = [bar(Math.PI / 4), bar(-Math.PI / 4)];
  }
  const geos = shapes.map((s) => {
    const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.012, 0);
    return g.index ? g.toNonIndexed() : g;
  });
  const g = mergeGeometries(geos, false)!;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
function inkGeometry(kind: InkKind): InkGeo {
  const hit = inkGeoCache.get(kind);
  if (hit) return hit;
  let out: InkGeo;
  if (kind === 'X' || kind === 'O') {
    out = { body: tokenGeometry(kind), top: 0.16, rb: 0.36, axis: new THREE.Vector3(1, 0, 0), range: [-0.42, 0.42] };
  } else {
    const g = pieceGeometry(kind);
    const body = g.body.clone();
    const accent = g.accent.clone();
    body.computeBoundingBox();
    const bb = body.boundingBox!;
    const top = Math.max(bb.max.y, 0.3);
    out = { body, accent, top, rb: Math.max(bb.max.x, 0.2) * 0.95, axis: new THREE.Vector3(0, 1, 0), range: [0, top + (kind === 'K' ? 0.25 : 0.05)] };
  }
  inkGeoCache.set(kind, out);
  return out;
}

export class InkPiece {
  readonly group = new THREE.Group();
  private tiltG = new THREE.Group();
  private inner = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly accent?: THREE.Mesh;
  readonly mats: WoodcutMaterial[] = [];
  readonly geo: InkGeo;
  pose: InkPose = inkPose0();
  constructor(readonly kind: InkKind, readonly side: InkSide, env?: THREE.Texture) {
    this.geo = inkGeometry(kind);
    const g = this.geo;
    const fill = side === 'ink' ? PS.ink : side === 'red' ? PS.cochineal : PS.cotton;
    const token = kind === 'X' || kind === 'O';
    const bodyMat = woodcutMaterial({
      color: fill,
      invert: side === 'ink',
      mode: token ? 'diag' : 'rings',
      freq: token ? 34 : 34,
      outline: side === 'ink' ? 0 : 0.85,
      env,
      envAmt: side === 'ink' ? 0.05 : 0.02,
      roughness: side === 'ink' ? 0.5 : 0.82,
      axis: g.axis,
      range: g.range,
      ref: side === 'ink' ? 0.6 : 1.0,
    });
    if (side === 'red') bodyMat.userData.u.uHair.value = col(PS.amateLight);
    this.mats.push(bodyMat);
    this.body = new THREE.Mesh(g.body, bodyMat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.inner.add(this.body);
    if (g.accent) {
      const accMat = woodcutMaterial({ color: side === 'ink' ? PS.cochineal : PS.ink, invert: side !== 'ink', mode: 'rings', freq: 60, env, axis: g.axis, range: g.range, ref: 0.8, roughness: 0.6 });
      this.mats.push(accMat);
      this.accent = new THREE.Mesh(g.accent, accMat);
      this.accent.castShadow = true;
      this.inner.add(this.accent);
    }
    this.group.add(this.tiltG);
    this.tiltG.add(this.inner);
  }
  get height() {
    return this.geo.top;
  }
  set(p: Partial<InkPose>) {
    const P = (this.pose = { ...inkPose0(), ...p });
    this.group.visible = P.visible && P.scale > 0.0005;
    if (!this.group.visible) return;
    this.group.position.set(P.pos.x, P.pos.y + P.lift, P.pos.z);
    this.group.scale.setScalar(P.scale);
    const rb = this.geo.rb;
    const th = P.topple * REST[this.kind] + P.lean;
    const dir = P.topple > 0 ? P.toppleYaw : P.leanYaw;
    const ax = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
    const pivot = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)).multiplyScalar(P.topple > 0 ? rb : 0);
    this.tiltG.position.copy(pivot);
    this.tiltG.quaternion.setFromAxisAngle(ax, th);
    this.inner.position.copy(pivot).multiplyScalar(-1);
    this.inner.rotation.y = P.yaw;
    for (const m of this.mats) {
      const u = m.userData.u;
      u.uUnInk.value = clamp01(P.unInk);
      u.uGlow.value = P.glow * 0.25;
      u.uDim.value = P.dim;
    }
  }
  anchor(name: 'top' | 'head' | 'base' | 'center'): THREE.Vector3 {
    const top = this.geo.top;
    const y = name === 'top' ? top + 0.06 : name === 'head' ? top * 0.82 : name === 'center' ? top * 0.5 : 0;
    this.group.updateWorldMatrix(true, true);
    return this.inner.localToWorld(new THREE.Vector3(0, y, 0));
  }
}

/** the stick's standard timing (ch2 and anyone striking a piece) */
export const STRIKE = { ink: 0.75, tip: 0.6, fall: 0.42 };
/** a piece struck by the stick at tHit: its ink un-draws, then it tips (dir: fall direction about +y) */
export function struck(t: number, tHit: number, dir = 0): { unInk: number; topple: number; toppleYaw: number } {
  if (t < tHit) return { unInk: 0, topple: 0, toppleYaw: dir };
  const k = t - tHit;
  const unInk = clamp01(k / STRIKE.ink);
  const kf = k - STRIKE.tip;
  let topple = 0;
  if (kf > 0) {
    const fall = Math.min(1, Math.pow(kf / STRIKE.fall, 2));
    const bounce = kf > STRIKE.fall ? 0.1 * Math.abs(Math.sin((kf - STRIKE.fall) * 14)) * Math.exp(-(kf - STRIKE.fall) * 7) : 0;
    topple = fall - bounce;
  }
  return { unInk, topple, toppleYaw: dir };
}
/** a hop from one square to another (a knight's L), at progress u 0..1 */
export function hop(from: string, to: string, u: number, n = 8): { pos: THREE.Vector3; lift: number; lean: number; leanYaw: number } {
  const a = sq(from, n);
  const b = sq(to, n);
  const k = clamp01(u);
  const e = easeInOut(k);
  return {
    pos: a.clone().lerp(b, e),
    lift: Math.sin(Math.PI * k) * (0.55 + 0.1 * a.distanceTo(b)),
    lean: 0.25 * Math.sin(Math.PI * k) * (1 - 2 * k),
    leanYaw: Math.atan2(b.x - a.x, b.z - a.z),
  };
}

// ---------------------------------------------------------------- a game (pieces + timed moves)
export interface PieceSpec {
  id: string;
  kind: InkKind;
  side: InkSide;
  /** the square it stands on (or lands on, if `t` is set) */
  at: string;
  /** drops onto the board at this time (hidden before) */
  t?: number;
}
export interface MoveSpec {
  from: string;
  to: string;
  /** the moment it lands */
  t: number;
  dur?: number;
  style?: 'slide' | 'hop';
}
export interface ToppleSpec {
  sq: string;
  t: number;
  dir?: number;
}
interface Resolved {
  id: string;
  from: string;
  to: string;
  t0: number;
  t: number;
  style: 'slide' | 'hop';
  victim?: string;
}
/** parse a FEN placement into pieces (upper case = white = 'paper', lower = 'ink') */
export function fenPieces(fen: string, white: InkSide = 'paper', black: InkSide = 'ink'): PieceSpec[] {
  const out: PieceSpec[] = [];
  fen.split(' ')[0].split('/').forEach((row, ri) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) {
        f += Number(ch);
        continue;
      }
      const name = sqName(f, 7 - ri);
      out.push({ id: name, kind: ch.toUpperCase() as InkKind, side: ch === ch.toUpperCase() ? white : black, at: name });
      f++;
    }
  });
  return out;
}

export class BoardGame {
  readonly group = new THREE.Group();
  readonly pieces = new Map<string, InkPiece>();
  private specs = new Map<string, PieceSpec>();
  private res: Resolved[] = [];
  private topp: { id: string; t: number; dir: number }[] = [];
  constructor(readonly n: number, specs: PieceSpec[], o: { moves?: MoveSpec[]; topples?: ToppleSpec[]; env?: THREE.Texture } = {}) {
    for (const s of specs) {
      const p = new InkPiece(s.kind, s.side, o.env);
      this.pieces.set(s.id, p);
      this.specs.set(s.id, s);
      this.group.add(p.group);
    }
    this.setMoves(o.moves ?? [], o.topples ?? []);
  }
  setMoves(moves: MoveSpec[], topples: ToppleSpec[] = []) {
    const occ = new Map<string, string>();
    for (const [id, s] of this.specs) if (s.t === undefined) occ.set(s.at, id);
    const drops = [...this.specs.values()].filter((s) => s.t !== undefined).map((s) => ({ kind: 'drop' as const, s, t: s.t! }));
    const events = [...moves.map((m) => ({ kind: 'move' as const, m, t: m.t })), ...drops].sort((a, b) => a.t - b.t);
    this.res = [];
    for (const e of events) {
      if (e.kind === 'drop') {
        occ.set(e.s.at, e.s.id);
        continue;
      }
      const m = e.m;
      const id = occ.get(m.from);
      if (!id) {
        console.warn(`ps-boards: no piece on ${m.from} for a move to ${m.to}`);
        continue;
      }
      const victim = occ.get(m.to);
      occ.delete(m.from);
      occ.set(m.to, id);
      const p = this.pieces.get(id)!;
      const style = m.style ?? (p.kind === 'N' ? 'hop' : 'slide');
      const dur = m.dur ?? (style === 'hop' ? 0.42 : 0.38);
      this.res.push({ id, from: m.from, to: m.to, t0: m.t - dur, t: m.t, style, victim });
    }
    this.topp = [];
    for (const tp of topples) {
      let id: string | undefined;
      for (const [pid] of this.pieces) if (this.squareOf(pid, tp.t) === tp.sq) id = pid;
      if (id) this.topp.push({ id, t: tp.t, dir: tp.dir ?? 0 });
    }
  }
  piece(id: string) {
    return this.pieces.get(id)!;
  }
  /** the square a piece stands on (or is heading to) at t */
  squareOf(id: string, t: number): string {
    let s = this.specs.get(id)?.at ?? id;
    for (const r of this.res) if (r.id === id && t >= r.t0) s = r.to;
    return s;
  }
  posOf(id: string, t: number): THREE.Vector3 {
    return this.poseOf(id, t).pos as THREE.Vector3;
  }
  poseOf(id: string, t: number): InkPose {
    const P = inkPose0();
    const spec = this.specs.get(id)!;
    const p = this.pieces.get(id)!;
    const n = this.n;
    let at = sq(spec.at, n);
    // dropping onto the board
    if (spec.t !== undefined) {
      const k = t - spec.t;
      if (k < -0.22) P.visible = false;
      else if (k < 0) P.lift = Math.pow(-k / 0.22, 2) * 0.9;
      else if (k < 0.5) P.lift = Math.max(0, Math.sin(k * 24) * Math.exp(-k * 12)) * 0.08;
    }
    let cur: Resolved | undefined;
    for (const r of this.res) {
      if (r.id !== id) continue;
      if (t >= r.t) at = sq(r.to, n);
      else if (t >= r.t0) cur = r;
    }
    if (p.kind === 'N') P.yaw = p.side === 'ink' ? -Math.PI * 0.75 : Math.PI / 4;
    if (cur) {
      const u = seg(t, cur.t0, cur.t);
      if (cur.style === 'hop') {
        const h = hop(cur.from, cur.to, u, n);
        at = h.pos;
        P.lift = h.lift;
        P.lean = h.lean;
        P.leanYaw = h.leanYaw;
      } else {
        const a = sq(cur.from, n);
        const b = sq(cur.to, n);
        at = a.clone().lerp(b, easeInOut(clamp01(u * 1.05)));
        P.lift = 0.07 * Math.sin(Math.PI * u);
        P.lean = 0.22 * Math.sin(Math.PI * Math.min(1, u * 1.15));
        P.leanYaw = Math.atan2(b.x - a.x, b.z - a.z);
      }
    }
    for (const r of this.res) {
      if (r.id !== id || t < r.t) continue;
      const k = t - r.t;
      if (k < 0.5) {
        P.lift += Math.max(0, Math.sin(k * 26) * Math.exp(-k * 11)) * 0.06;
        P.lean -= 0.12 * Math.sin(k * 20) * Math.exp(-k * 9);
        P.leanYaw = Math.atan2(sq(r.to, n).x - sq(r.from, n).x, sq(r.to, n).z - sq(r.from, n).z);
      }
    }
    // captured: knocked off along the capturing move
    const cap = this.res.find((r) => r.victim === id);
    if (cap && t >= cap.t) {
      const k = t - cap.t;
      const a = sq(cap.from, n);
      const b = sq(cap.to, n);
      const d = b.clone().sub(a).setY(0).normalize();
      at = b.clone().addScaledVector(d, 4.5 * k);
      P.lift = Math.max(-0.3, 2.4 * k - 9.8 * k * k);
      P.topple = clamp01(k * 3);
      P.toppleYaw = Math.atan2(d.x, d.z);
      P.visible = P.visible && k < 1.1;
    }
    for (const tp of this.topp) {
      if (tp.id !== id || t < tp.t) continue;
      const k = t - tp.t;
      const fall = Math.min(1, Math.pow(k / 0.42, 2));
      const bounce = k > 0.42 ? 0.1 * Math.abs(Math.sin((k - 0.42) * 14)) * Math.exp(-(k - 0.42) * 7) : 0;
      P.topple = fall - bounce;
      P.toppleYaw = tp.dir;
    }
    P.pos = at;
    return P;
  }
  /** pose every piece for t; mod may edit each pose before it's applied */
  pose(t: number, mod?: (id: string, p: InkPose) => void) {
    for (const [id, piece] of this.pieces) {
      const P = this.poseOf(id, t);
      mod?.(id, P);
      piece.set(P);
    }
  }
}

// ---------------------------------------------------------------- boards
/** hand-cut paper tiles (one merged mesh: colour + aInk per vertex) */
function tileGeometry(n: number, light: THREE.Color, dark: THREE.Color, seed: number, thick = 0.05): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let f = 0; f < n; f++)
    for (let r = 0; r < n; r++) {
      const idx = r * n + f + seed * 97;
      const s = new THREE.Shape();
      const j = (k: number) => (hash(idx * 13.7 + k * 3.3) - 0.5) * 0.035;
      const h = 0.482;
      s.moveTo(-h + j(1), -h + j(2));
      s.lineTo(h + j(3), -h + j(4));
      s.lineTo(h + j(5), h + j(6));
      s.lineTo(-h + j(7), h + j(8));
      s.closePath();
      const g0 = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
      const g = g0.index ? g0.toNonIndexed() : g0;
      g.rotateX(-Math.PI / 2);
      g.rotateY((hash(idx * 7.1) - 0.5) * 0.014);
      const c = sq(sqName(f, r), n);
      g.translate(c.x, -thick, c.z);
      const cnt = g.getAttribute('position').count;
      const isDark = (f + r) % 2 === 0;
      const base = isDark ? dark : light;
      const tint = 0.93 + 0.1 * hash(idx * 2.9);
      const cols = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) cols.set([base.r * tint, base.g * tint, base.b * tint], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g.setAttribute('aInk', new THREE.BufferAttribute(new Float32Array(cnt).fill(isDark ? 1 : 0), 1));
      g.deleteAttribute('uv');
      parts.push(g);
    }
  return mergeGeometries(parts, false)!;
}

/** a cut-card frame around an n×n board, with a plinth under it */
function frameGeometry(n: number, border: number, thick = 0.09): THREE.BufferGeometry {
  const half = n / 2 + border;
  const inner = n / 2 + 0.02;
  const s = new THREE.Shape();
  s.moveTo(-half, -half);
  s.lineTo(half, -half);
  s.lineTo(half, half);
  s.lineTo(-half, half);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-inner, -inner);
  hole.lineTo(-inner, inner);
  hole.lineTo(inner, inner);
  hole.lineTo(inner, -inner);
  hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -thick + 0.012, 0);
  g.deleteAttribute('uv');
  return g;
}

/** paper placard (number + name) on a canvas, for a rung */
function placardTexture(num: string, name: string): THREE.CanvasTexture {
  const W = 1024;
  const H = 384;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d')!;
  c.fillStyle = PS.cotton;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = hash(i * 5.3) > 0.5 ? 'rgba(120,90,50,0.06)' : 'rgba(255,255,255,0.07)';
    c.fillRect(hash(i * 1.7) * W, hash(i * 3.1 + 7) * H, 2 + hash(i) * 6, 1 + hash(i * 9) * 2);
  }
  c.strokeStyle = PS.ink;
  c.lineWidth = 8;
  c.strokeRect(22, 22, W - 44, H - 44);
  c.lineWidth = 2.5;
  c.strokeRect(38, 38, W - 76, H - 76);
  // the number in a ring, then the name
  c.fillStyle = PS.ink;
  c.beginPath();
  c.arc(170, H / 2, 98, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PS.cotton;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 150px "Big Shoulders Display"';
  c.fillText(num, 170, H / 2 + 8);
  c.fillStyle = PS.ink;
  c.textAlign = 'left';
  let fs = 150;
  c.font = `900 ${fs}px "Big Shoulders Display"`;
  while (c.measureText(name).width > W - 360 && fs > 60) {
    fs -= 6;
    c.font = `900 ${fs}px "Big Shoulders Display"`;
  }
  c.fillText(name, 300, H / 2 + 8);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export class Placard {
  readonly group = new THREE.Group();
  readonly size = new THREE.Vector2(2.4, 0.9);
  private mat: THREE.MeshStandardMaterial;
  constructor(num: string, name: string, env?: THREE.Texture) {
    // its own faint light, so the far rungs' names read in the dark past their pools (sweep 8: "UNKNOWN RULES" at 1.8:1)
    const tex = placardTexture(num, name);
    this.mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, envMapIntensity: 0.02, emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0.16 });
    if (env) this.mat.envMap = env;
    const edge = new THREE.MeshStandardMaterial({ color: PS.amateDeep, roughness: 0.9, envMapIntensity: 0.02 });
    if (env) edge.envMap = env;
    const g = new THREE.BoxGeometry(this.size.x, this.size.y, 0.03);
    const m = new THREE.Mesh(g, [edge, edge, edge, edge, this.mat, edge]);
    m.castShadow = true;
    m.receiveShadow = true;
    m.position.y = this.size.y / 2;
    // a little paper easel foot behind it
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.02), edge);
    foot.position.set(0, 0.32, -0.16);
    foot.rotation.x = 0.45;
    foot.castShadow = true;
    this.group.add(m, foot);
  }
  set(p: { show?: number }) {
    const s = clamp01(p.show ?? 1);
    this.group.visible = s > 0.001;
    this.group.scale.setScalar(Math.max(0.001, easeOutBack(s, 1.6)));
  }
}

// ---------------------------------------------------------------- the game tree (a fan of tiny boards)
export interface FanNode {
  parent: number;
  depth: number;
  /** atlas cell for its card, or -1 for a line only */
  cell: number;
}
export interface FanOpts {
  /** arc radius per depth (local units) */
  radii: number[];
  /** half-angle of each depth's arc (radians) */
  spread: number[];
  /** card size per depth (0 = no card) */
  cards: number[];
  atlas?: THREE.Texture;
  grid?: number;
  env?: THREE.Texture;
  line?: THREE.ColorRepresentation;
  lineW?: number[];
}
export class TreeFan {
  readonly group = new THREE.Group();
  readonly pos: THREE.Vector3[] = [];
  private keys: number[] = [];
  private cardMesh?: THREE.InstancedMesh;
  private cardMat?: THREE.ShaderMaterial;
  private cardNodes: number[] = [];
  private lineMat: THREE.ShaderMaterial;
  constructor(readonly nodes: FanNode[], readonly o: FanOpts) {
    const maxD = Math.max(...nodes.map((n) => n.depth));
    // DFS order per depth keeps each family together under its parent
    const kids: number[][] = nodes.map(() => []);
    nodes.forEach((n, i) => n.parent >= 0 && kids[n.parent].push(i));
    const order: number[][] = Array.from({ length: maxD + 1 }, () => []);
    const visit = (i: number) => {
      order[nodes[i].depth].push(i);
      for (const k of kids[i]) visit(k);
    };
    nodes.forEach((n, i) => n.parent < 0 && visit(i));
    const ang = new Array<number>(nodes.length).fill(0);
    order.forEach((list, d) => {
      const sp = o.spread[Math.min(d, o.spread.length - 1)];
      list.forEach((i, k) => {
        ang[i] = list.length === 1 ? 0 : lerp(-sp, sp, (k + 0.5) / list.length);
        this.keys[i] = (d + (list.length === 1 ? 0 : (k / list.length) * 0.6)) / (maxD + 1);
      });
    });
    nodes.forEach((n, i) => {
      const r = o.radii[Math.min(n.depth, o.radii.length - 1)];
      this.pos[i] = new THREE.Vector3(Math.sin(ang[i]) * r, Math.cos(ang[i]) * r, 0);
    });
    // cards
    const withCard = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.cell >= 0 && (o.cards[n.depth] ?? 0) > 0);
    if (withCard.length && o.atlas) {
      const grid = o.grid ?? 8;
      const g = new THREE.BoxGeometry(1, 1, 0.025);
      const cells = new Float32Array(withCard.length * 2);
      withCard.forEach(({ n }, k) => {
        const cx = n.cell % grid;
        const cy = Math.floor(n.cell / grid);
        cells[k * 2] = cx / grid;
        cells[k * 2 + 1] = 1 - (cy + 1) / grid;
      });
      g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
      // the cards light themselves from the pool's warm key (they hang above its cone), dimming
      // with their distance from the pool's centre: inside it they're known, outside they fade to dark
      this.cardMat = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: o.atlas }, uGrid: { value: grid }, uFadeAt: { value: new THREE.Vector3() }, uFadeR: { value: 1e6 }, uKey: { value: new THREE.Color(PS.fireHot) }, uGain: { value: 1.25 } },
        vertexShader: /* glsl */ `attribute vec2 aCell; uniform float uGrid; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
          void main(){ vUv = uv / uGrid + aCell; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz;
            vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform vec3 uFadeAt, uKey; uniform float uFadeR, uGain; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
          void main(){
            vec3 tex = texture2D(uMap, vUv).rgb;
            float d = length(vW - uFadeAt);
            float lit = 1.0 - smoothstep(uFadeR * 0.6, uFadeR * 1.2, d);
            float shade = 0.75 + 0.25 * clamp(dot(normalize(vN), normalize(vec3(0.0, 0.6, 1.0))), 0.0, 1.0);
            vec3 c = tex * tex * uKey * uGain * shade * (0.02 + 0.98 * lit);
            gl_FragColor = vec4(c, 1.0);
          }`,
      });
      this.cardMesh = new THREE.InstancedMesh(g, this.cardMat, withCard.length);
      this.cardMesh.castShadow = false;
      this.cardMesh.receiveShadow = false;
      this.cardNodes = withCard.map(({ i }) => i);
      this.cardMesh.frustumCulled = false;
      this.group.add(this.cardMesh);
    }
    // lines: one ribbon per edge, drawn progressively from parent to child
    const P: number[] = [];
    const T: number[] = [];
    const K: number[] = [];
    const idx: number[] = [];
    let v = 0;
    nodes.forEach((n, i) => {
      if (n.parent < 0) return;
      const a = this.pos[n.parent];
      const b = this.pos[i];
      const w = (o.lineW ?? [0.03])[Math.min(n.depth, (o.lineW ?? [0.03]).length - 1)];
      const d = b.clone().sub(a);
      const nrm = new THREE.Vector3(-d.y, d.x, 0).normalize().multiplyScalar(w / 2);
      const k0 = this.keys[n.parent] + 0.02;
      const k1 = this.keys[i];
      for (const [p, tt] of [
        [a.clone().add(nrm), 0],
        [a.clone().sub(nrm), 0],
        [b.clone().add(nrm), 1],
        [b.clone().sub(nrm), 1],
      ] as [THREE.Vector3, number][]) {
        P.push(p.x, p.y, -0.005);
        T.push(tt);
        K.push(k0, k1);
      }
      idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      v += 4;
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    lg.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
    lg.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2));
    lg.setIndex(idx);
    this.lineMat = new THREE.ShaderMaterial({
      uniforms: {
        uDraw: { value: 0 },
        uCol: { value: new THREE.Color(o.line ?? PS.amateLight) },
        uFadeAt: { value: new THREE.Vector3() },
        uFadeR: { value: 1e6 },
        uAlpha: { value: 1 },
      },
      vertexShader: /* glsl */ `attribute float aT; attribute vec2 aK; varying float vT; varying vec2 vK; varying vec3 vW;
        void main(){ vT = aT; vK = aK; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `uniform float uDraw, uFadeR, uAlpha; uniform vec3 uCol, uFadeAt; varying float vT; varying vec2 vK; varying vec3 vW;
        void main(){
          float k = mix(vK.x, vK.y, vT);
          if (uDraw < k) discard;
          float d = length(vW - uFadeAt);
          float lit = 1.0 - smoothstep(uFadeR * 0.6, uFadeR * 1.2, d);
          float tip = smoothstep(0.0, 0.03, uDraw - k);
          gl_FragColor = vec4(uCol * (0.03 + 0.97 * lit) * (0.6 + 0.4 * tip), uAlpha);
        }`,
      transparent: true,
      depthWrite: false,
    });
    const lines = new THREE.Mesh(lg, this.lineMat);
    lines.frustumCulled = false;
    this.group.add(lines);
  }
  /** draw 0..1 grows the tree from its root; fadeAt/fadeR (world) = the pool: lines dim outside it */
  set(p: { draw: number; fadeAt?: THREE.Vector3; fadeR?: number; alpha?: number }) {
    const d = clamp01(p.draw);
    this.group.visible = d > 0.001 && (p.alpha ?? 1) > 0.001;
    if (!this.group.visible) return;
    this.lineMat.uniforms.uDraw.value = d * 1.02;
    if (p.fadeAt) this.lineMat.uniforms.uFadeAt.value.copy(p.fadeAt);
    this.lineMat.uniforms.uFadeR.value = p.fadeR ?? 1e6;
    this.lineMat.uniforms.uAlpha.value = p.alpha ?? 1;
    if (this.cardMat) {
      if (p.fadeAt) this.cardMat.uniforms.uFadeAt.value.copy(p.fadeAt);
      this.cardMat.uniforms.uFadeR.value = p.fadeR ?? 1e6;
    }
    if (this.cardMesh) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      this.cardNodes.forEach((ni, k) => {
        const n = this.nodes[ni];
        const s0 = this.o.cards[n.depth] ?? 0;
        const kk = this.keys[ni];
        const pop = clamp01(easeOutBack(seg(d * 1.02, kk, kk + 0.06), 2));
        const s = Math.max(0.0001, s0 * pop);
        m.compose(this.pos[ni], q, new THREE.Vector3(s, s, s));
        this.cardMesh!.setMatrixAt(k, m);
      });
      this.cardMesh.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---- tic-tac-toe: the whole tree, up to symmetry (1, 3, 12, 38 positions)
type TttState = number[];
const SYMS: number[][] = (() => {
  const id = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const rot = (s: number[]) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => s[i]);
  const flip = (s: number[]) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => s[i]);
  const out: number[][] = [];
  let s = id;
  for (let r = 0; r < 4; r++) {
    out.push(s, flip(s));
    s = rot(s);
  }
  return out;
})();
const canon = (st: TttState) => SYMS.map((p) => p.map((i) => st[i]).join('')).sort()[0];
const tttWinner = (s: TttState) => {
  const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  for (const [a, b, c] of L) if (s[a] && s[a] === s[b] && s[a] === s[c]) return s[a];
  return 0;
};
/** the tic-tac-toe tree to maxDepth (unique positions per level, each joined to its first parent) */
export function tttTree(maxDepth = 3): { nodes: FanNode[]; states: TttState[] } {
  const nodes: FanNode[] = [{ parent: -1, depth: 0, cell: 0 }];
  const states: TttState[] = [[0, 0, 0, 0, 0, 0, 0, 0, 0]];
  let frontier = [0];
  for (let d = 1; d <= maxDepth; d++) {
    const seen = new Set<string>();
    const next: number[] = [];
    for (const pi of frontier) {
      const s = states[pi];
      if (tttWinner(s)) continue;
      const player = d % 2 === 1 ? 1 : 2;
      for (let c = 0; c < 9; c++) {
        if (s[c]) continue;
        const ns = s.slice();
        ns[c] = player;
        const key = canon(ns);
        if (seen.has(key)) continue;
        seen.add(key);
        states.push(ns);
        nodes.push({ parent: pi, depth: d, cell: nodes.length });
        next.push(nodes.length - 1);
      }
    }
    frontier = next;
  }
  return { nodes, states };
}

/** an atlas of tiny paper tic-tac-toe cards (grid×grid cells) */
export function tttAtlas(states: TttState[], grid = 8): THREE.CanvasTexture {
  const C = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = C * grid;
  const c = cv.getContext('2d')!;
  states.slice(0, grid * grid).forEach((s, i) => {
    const x0 = (i % grid) * C;
    const y0 = Math.floor(i / grid) * C;
    c.fillStyle = PS.cotton;
    c.fillRect(x0, y0, C, C);
    c.strokeStyle = PS.ink;
    c.lineCap = 'round';
    c.lineWidth = 5;
    const m = 18;
    const w = (C - 2 * m) / 3;
    for (let k = 1; k < 3; k++) {
      c.beginPath();
      c.moveTo(x0 + m + k * w, y0 + m - 4);
      c.lineTo(x0 + m + k * w, y0 + C - m + 4);
      c.moveTo(x0 + m - 4, y0 + m + k * w);
      c.lineTo(x0 + C - m + 4, y0 + m + k * w);
      c.stroke();
    }
    s.forEach((v, cell) => {
      const cx = x0 + m + (cell % 3) * w + w / 2;
      const cy = y0 + m + Math.floor(cell / 3) * w + w / 2;
      const r = w * 0.3;
      if (v === 1) {
        c.strokeStyle = PS.ink;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(cx - r, cy - r);
        c.lineTo(cx + r, cy + r);
        c.moveTo(cx + r, cy - r);
        c.lineTo(cx - r, cy + r);
        c.stroke();
      } else if (v === 2) {
        c.strokeStyle = PS.cochineal;
        c.lineWidth = 6;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.stroke();
      }
    });
    c.strokeStyle = 'rgba(23,17,11,0.5)';
    c.lineWidth = 2;
    c.strokeRect(x0 + 3, y0 + 3, C - 6, C - 6);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** an atlas of tiny chessboards in mid-game (variants for the runaway tree) */
export function chessAtlas(grid = 4): THREE.CanvasTexture {
  const C = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = C * grid;
  const c = cv.getContext('2d')!;
  for (let i = 0; i < grid * grid; i++) {
    const x0 = (i % grid) * C;
    const y0 = Math.floor(i / grid) * C;
    const m = 8;
    const w = (C - 2 * m) / 8;
    c.fillStyle = PS.cotton;
    c.fillRect(x0, y0, C, C);
    for (let f = 0; f < 8; f++)
      for (let r = 0; r < 8; r++) {
        c.fillStyle = (f + r) % 2 ? PS.amateLight : PS.amateDeep;
        c.fillRect(x0 + m + f * w, y0 + m + r * w, w, w);
        const h = hash(i * 71.3 + f * 8.1 + r * 1.7);
        const home = r < 2 || r > 5 ? 0.62 : 0.12;
        if (h < home) {
          c.fillStyle = r < 4 ? PS.ink : PS.cotton;
          c.beginPath();
          c.arc(x0 + m + f * w + w / 2, y0 + m + r * w + w / 2, w * 0.32, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = PS.ink;
          c.lineWidth = 1.2;
          c.stroke();
        }
      }
    c.strokeStyle = PS.ink;
    c.lineWidth = 2;
    c.strokeRect(x0 + m, y0 + m, C - 2 * m, C - 2 * m);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the chess tree: 20 openings, a handful of replies each, then lines only, running off into the dark */
export function chessTree(): FanNode[] {
  const nodes: FanNode[] = [{ parent: -1, depth: 0, cell: 0 }];
  const d1: number[] = [];
  for (let i = 0; i < 20; i++) {
    nodes.push({ parent: 0, depth: 1, cell: 1 + (i % 15) });
    d1.push(nodes.length - 1);
  }
  const d2: number[] = [];
  for (const p of d1)
    for (let i = 0; i < 7; i++) {
      nodes.push({ parent: p, depth: 2, cell: 1 + ((p * 7 + i) % 15) });
      d2.push(nodes.length - 1);
    }
  for (const p of d2)
    for (let i = 0; i < 3; i++) nodes.push({ parent: p, depth: 3, cell: -1 });
  return nodes;
}

// ---------------------------------------------------------------- fog
/** volumetric fog by camera-facing slices (composites with the pieces inside it) */
export class FogVolume {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  constructor(slices = 56) {
    const P: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i < slices; i++) {
      // back to front: slice 0 is the farthest
      const z = lerp(1, -1, i / (slices - 1));
      const v = i * 4;
      P.push(-1, -1, z, 1, -1, z, 1, 1, z, -1, 1, z);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uCenter: { value: new THREE.Vector3() },
        uR: { value: 3 },
        uInv: { value: new THREE.Matrix4() },
        uMin: { value: new THREE.Vector3(-4, 0, -4) },
        uMax: { value: new THREE.Vector3(4, 1.4, 4) },
        uCover: { value: 0.55 },
        uDensity: { value: 0 },
        uCol: { value: new THREE.Color(PS.cotton) },
        uTime: { value: 0 },
        uPool: { value: new THREE.Vector3() },
        uPoolR: { value: 3 },
        uSlices: { value: slices },
      },
      vertexShader: /* glsl */ `uniform vec3 uCenter; uniform float uR; varying vec3 vW;
        void main(){
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
          vec3 w = uCenter + (right * position.x + up * position.y + fwd * position.z) * uR;
          vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: /* glsl */ `uniform mat4 uInv; uniform vec3 uMin, uMax, uCol, uPool; uniform float uCover, uDensity, uTime, uPoolR, uR, uSlices; varying vec3 vW;
        ${NOISE}
        void main(){
          vec3 l = (uInv * vec4(vW, 1.0)).xyz;
          if (any(lessThan(l, uMin)) || any(greaterThan(l, uMax))) discard;
          vec3 q = l * 0.85 + vec3(uTime * 0.18, 0.0, uTime * 0.07);
          float n = fbm3(q) * 0.75 + fbm3(q * 2.7 + 5.0) * 0.35;
          float edgeX = mix(uMin.x, uMax.x, uCover) + (fbm3(vec3(l.z * 0.6, uTime * 0.2, 3.0)) - 0.5) * 1.6;
          float cover = 1.0 - smoothstep(edgeX - 0.9, edgeX + 0.5, l.x);
          float h = (l.y - uMin.y) / (uMax.y - uMin.y);
          float vert = (1.0 - smoothstep(0.35, 1.0, h)) * smoothstep(0.0, 0.06, h);
          vec3 b = min(l - uMin, uMax - l);
          float soft = smoothstep(0.0, 0.7, min(b.x, b.z));
          float dens = uDensity * cover * vert * soft * smoothstep(0.38, 0.85, n);
          float dz = 2.0 * uR / uSlices;
          float a = 1.0 - exp(-dens * dz * 3.2);
          float lit = 1.0 - smoothstep(uPoolR * 0.7, uPoolR * 1.3, length(vW.xz - uPool.xz));
          vec3 c = uCol * (0.03 + 0.55 * lit) * (0.6 + 0.6 * n);
          gl_FragColor = vec4(c, a);
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  /** box in the parent's local frame (board space), parent = the object it sits in */
  set(p: { parent: THREE.Object3D; min: THREE.Vector3; max: THREE.Vector3; cover: number; density: number; time: number; pool: THREE.Vector3; poolR: number; color?: THREE.ColorRepresentation }) {
    const u = this.mat.uniforms;
    this.mesh.visible = p.density > 0.001;
    if (!this.mesh.visible) return;
    p.parent.updateWorldMatrix(true, false);
    const c = p.min.clone().add(p.max).multiplyScalar(0.5);
    const wc = p.parent.localToWorld(c.clone());
    const corner = p.parent.localToWorld(p.max.clone());
    u.uCenter.value.copy(wc);
    u.uR.value = wc.distanceTo(corner) * 1.05;
    u.uInv.value.copy(p.parent.matrixWorld).invert();
    u.uMin.value.copy(p.min);
    u.uMax.value.copy(p.max);
    u.uCover.value = p.cover;
    u.uDensity.value = p.density;
    u.uTime.value = p.time;
    u.uPool.value.copy(p.pool);
    u.uPoolR.value = p.poolR;
    if (p.color !== undefined) u.uCol.value.set(p.color as THREE.ColorRepresentation);
  }
}

// ---------------------------------------------------------------- rungs
export interface RungOpts {
  pool?: PoolOpts;
  placard?: { num: string; name: string } | false;
  env?: THREE.Texture;
}
export interface RungPose {
  t: number;
  sub?: { k: number; n: number };
  /** pool brightness 0..1 */
  light?: number;
  /** pool radius (world) */
  radius?: number;
  /** haze in the beam 0..1 */
  beam?: number;
  /** the pool's light reaches spill × radius, so the velvet round the board catches its edge (1 = the board only) */
  spill?: number;
  /** dust drifting in the beam 0..1 */
  motes?: number;
  /** the whole rung 0..1 (scales in) */
  show?: number;
  placard?: number;
  mod?: (id: string, p: InkPose) => void;
}

abstract class Rung {
  readonly group = new THREE.Group();
  /** board space (the rung's board sits here, scaled) */
  readonly board = new THREE.Group();
  readonly pool: PoolLight;
  readonly placard?: Placard;
  abstract readonly game: BoardGame;
  abstract readonly n: number;
  protected env?: THREE.Texture;
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: RungOpts, def: { num: string; name: string }, scale: number, poolDef: PoolOpts) {
    this.env = o.env ?? cin.envMap;
    this.group.add(this.board);
    this.board.scale.setScalar(scale);
    this.pool = new PoolLight(cin.renderer, { ...poolDef, ...o.pool });
    // the pool lives in world space (not scaled with the board)
    this.group.add(this.pool.group);
    if (o.placard !== false) {
      const w = o.placard ?? def;
      this.placard = new Placard(w.num, w.name, this.env);
      this.group.add(this.placard.group);
    }
  }
  /** world floor centre of the pool */
  poolCentre(): THREE.Vector3 {
    this.group.updateWorldMatrix(true, false);
    return this.group.localToWorld(new THREE.Vector3(0, 0, 0));
  }
  sqWorld(name: string): THREE.Vector3 {
    this.board.updateWorldMatrix(true, false);
    return this.board.localToWorld(sq(name, this.n));
  }
  pieceWorld(id: string, where: 'top' | 'head' | 'base' | 'center' = 'center'): THREE.Vector3 {
    return this.game.piece(id).anchor(where);
  }
  protected base(p: RungPose, placardZ: number) {
    const s = clamp01(p.show ?? 1);
    this.group.visible = s > 0.001;
    if (!this.group.visible) return false;
    // the pool lives in the rung's own frame (keep the rung group unscaled; scale `board` instead)
    this.pool.set({ at: new THREE.Vector3(0, 0, 0), light: (p.light ?? 1) * s, radius: p.radius, beam: p.beam, sub: p.sub, time: p.t, spill: p.spill, motes: p.motes });
    if (this.placard) {
      this.placard.group.position.set(0, 0, placardZ + 0.25);
      this.placard.group.rotation.set(-0.2, 0.35, 0);
      this.placard.set({ show: (p.placard ?? 1) * s });
      this.placard.group.scale.multiplyScalar(1.15);
    }
    return true;
  }
}

/** the woodcut board materials (tiles: paper + ink per vertex; frame; plinth) */
function boardMats(env?: THREE.Texture) {
  return {
    tiles: woodcutMaterial({ vertexColors: true, color: 0xffffff, inkAttr: true, mode: 'world', freq: 26, env, ref: 1.1, roughness: 0.8 }),
    frame: woodcutMaterial({ color: PS.amateDeep, mode: 'world', freq: 30, env, ref: 0.8, outline: 0 }),
    plinth: woodcutMaterial({ color: '#3A2A1C', mode: 'side', freq: 14, env, ref: 0.5 }),
  };
}

function plinthMesh(half: number, h: number, mat: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(-half, -half);
  s.lineTo(half, -half);
  s.lineTo(half, half);
  s.lineTo(-half, half);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute('uv');
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export interface ChessRungOpts extends RungOpts {
  position?: string;
  moves?: MoveSpec[];
  topples?: ToppleSpec[];
  /** the mate's rule-lines (board-space segments) that glow on `cage` */
  cage?: [string, string][];
}
/** a back-rank mate: your king (paper, near side) walled in by its own pawns, the ink rook on the back rank */
export const CHESS_POSITION = '4r1k1/5ppp/8/8/8/8/5PPP/1Q4K1';
export const CHESS_CAGE: [string, string][] = [
  ['e1', 'h1'],
  ['e1', 'a1'],
  ['f2', 'f2'],
  ['g2', 'g2'],
  ['h2', 'h2'],
];

export class ChessRung extends Rung {
  readonly n = 8;
  readonly game: BoardGame;
  readonly tree: TreeFan;
  private cageMeshes: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; k: number }[] = [];
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: ChessRungOpts = {}) {
    super(cin, o, BOARDS.rungs.chess, RUNG_SCALE, { radius: 3.3, height: 7.5, power: 9 });
    const env = this.env;
    const M = boardMats(env);
    const tiles = new THREE.Mesh(tileGeometry(8, col(PS.amateLight), col(PS.ink), 2), M.tiles);
    tiles.receiveShadow = true;
    tiles.castShadow = true;
    const frame = new THREE.Mesh(frameGeometry(8, 0.55), M.frame);
    frame.receiveShadow = true;
    frame.castShadow = true;
    const plinth = plinthMesh(4.75, 0.35, M.plinth);
    plinth.position.y = -0.09 - 0.35 - 0.02;
    this.board.add(tiles, frame, plinth);
    this.board.position.y = 0.48 * RUNG_SCALE;
    this.game = new BoardGame(8, fenPieces(o.position ?? CHESS_POSITION), { moves: o.moves, topples: o.topples, env });
    this.board.add(this.game.group);
    // the runaway tree: a fan rising behind the board, out past the pool into the dark
    this.tree = new TreeFan(chessTree(), {
      radii: [0, 3.0, 6.8, 13],
      spread: [0, 1.15, 1.35, 1.5],
      cards: [1.15, 0.62, 0.36, 0],
      atlas: chessAtlas(4),
      grid: 4,
      env,
      lineW: [0.05, 0.04, 0.026, 0.018],
    });
    this.tree.group.position.set(0, 0.9, -5.0);
    this.tree.group.rotation.x = -0.1;
    this.board.add(this.tree.group);
    // the cage: glowing rule-lines on the board surface
    for (const [a, b] of o.cage ?? CHESS_CAGE) {
      const A = sq(a);
      const B = sq(b);
      const L = A.distanceTo(B);
      const mat = new THREE.MeshBasicMaterial({ color: col(PS.fire).multiplyScalar(1.3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      let mesh: THREE.Mesh;
      if (L < 0.01) {
        // a ring round a blocking square (the king's own pawn)
        mesh = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.43, 48).rotateX(-Math.PI / 2), mat);
        mesh.position.set(A.x, 0.012, A.z);
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(L, 0.01, 0.07), mat);
        mesh.position.set((A.x + B.x) / 2, 0.012, (A.z + B.z) / 2);
        mesh.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
      }
      this.board.add(mesh);
      this.cageMeshes.push({ mesh, mat, k: this.cageMeshes.length });
    }
  }
  set(p: RungPose & { tree?: number; cage?: number }) {
    if (!this.base(p, 8 * RUNG_SCALE * 0.5 + 0.95)) return;
    this.game.pose(p.t, p.mod);
    const pc = this.poolCentre();
    this.tree.set({ draw: p.tree ?? 0, fadeAt: pc.clone().add(new THREE.Vector3(0, 1.2, -1.5)), fadeR: (p.radius ?? 3.3) * 1.25 });
    const cage = clamp01(p.cage ?? 0);
    const N = this.cageMeshes.length;
    for (const c of this.cageMeshes) {
      const u = seg(cage, (c.k / N) * 0.6, (c.k / N) * 0.6 + 0.4);
      c.mesh.visible = u > 0.001;
      c.mat.opacity = u;
      if (c.mesh.geometry.type === 'BoxGeometry') c.mesh.scale.x = Math.max(0.001, easeInOut(u));
    }
  }
}

export interface TttRungOpts extends RungOpts {
  /** the game: X then O, each with its landing time */
  moves?: { at: string; t: number }[];
}
export class TttRung extends Rung {
  readonly n = 3;
  readonly game: BoardGame;
  readonly tree: TreeFan;
  private rim: THREE.Mesh;
  private rimMat: THREE.MeshStandardMaterial;
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: TttRungOpts = {}) {
    super(cin, o, BOARDS.rungs.ttt, 1, { radius: 3.0, height: 7.5, power: 9 });
    const env = this.env;
    // a thick amate card with the # brushed on in ink
    const card = woodcutMaterial({ color: PS.amateLight, mode: 'world', freq: 24, env, ref: 1.1, outline: 0 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.1, 3.3), card);
    board.position.y = -0.05;
    board.receiveShadow = true;
    board.castShadow = true;
    const inkM = woodcutMaterial({ color: PS.ink, invert: true, mode: 'world', freq: 40, env, ref: 0.7 });
    for (let k = 0; k < 4; k++) {
      const vert = k < 2;
      const off = k % 2 === 0 ? -0.5 : 0.5;
      const s = new THREE.Shape();
      const L = 1.45;
      const w = 0.055;
      const jit = (i: number) => (hash(k * 9.1 + i) - 0.5) * 0.02;
      s.moveTo(-L, -w * 0.5 + jit(1));
      s.quadraticCurveTo(0, -w * 1.1 + jit(2), L, -w * 0.3 + jit(3));
      s.lineTo(L + 0.04, 0);
      s.lineTo(L, w * 0.4 + jit(4));
      s.quadraticCurveTo(0, w * 1.15 + jit(5), -L, w * 0.6 + jit(6));
      s.lineTo(-L - 0.05, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 16 });
      g.rotateX(-Math.PI / 2);
      if (vert) g.rotateY(Math.PI / 2);
      g.translate(vert ? off : 0, 0.001, vert ? 0 : off);
      g.deleteAttribute('uv');
      const m = new THREE.Mesh(g, inkM);
      m.receiveShadow = true;
      this.board.add(m);
    }
    const plinth = plinthMesh(1.85, 0.3, boardMats(env).plinth);
    plinth.position.y = -0.1 - 0.3 - 0.02;
    this.board.add(board, plinth);
    this.board.position.y = 0.44;
    const moves = o.moves ?? [];
    const specs: PieceSpec[] = moves.map((m, i) => ({ id: m.at, kind: i % 2 === 0 ? 'X' : 'O', side: i % 2 === 0 ? 'ink' : 'red', at: m.at, t: m.t }));
    this.game = new BoardGame(3, specs, { env });
    this.board.add(this.game.group);
    const T = tttTree(3);
    this.tree = new TreeFan(T.nodes, {
      radii: [0, 1.0, 2.05, 3.15],
      spread: [0, 0.62, 1.0, 1.22],
      cards: [0.42, 0.34, 0.24, 0.13],
      atlas: tttAtlas(T.states, 8),
      grid: 8,
      env,
      lineW: [0.02, 0.018, 0.014, 0.01],
      line: PS.amateLight,
    });
    this.tree.group.position.set(0, 0.5, -2.0);
    this.tree.group.rotation.x = -0.1;
    this.board.add(this.tree.group);
    // the rim of outcomes: every branch ends somewhere known
    this.rimMat = new THREE.MeshStandardMaterial({ color: PS.cotton, roughness: 0.8, emissive: col(PS.fireHot), emissiveIntensity: 0, envMapIntensity: 0.02 });
    if (env) this.rimMat.envMap = env;
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.016, 6, 128, 2 * 1.22 + 0.2), this.rimMat);
    this.rim.rotation.z = Math.PI / 2 - (1.22 + 0.1);
    this.tree.group.add(this.rim);
  }
  set(p: RungPose & { tree?: number; outcomes?: number }) {
    if (!this.base(p, 1.65 + 0.55)) return;
    this.game.pose(p.t, p.mod);
    this.tree.set({ draw: p.tree ?? 0, fadeAt: this.poolCentre(), fadeR: 9 });
    const oc = clamp01(p.outcomes ?? 0);
    this.rim.visible = oc > 0.001;
    this.rimMat.emissiveIntensity = 1.5 * oc;
  }
}

export interface FogRungOpts extends RungOpts {
  position?: string;
  moves?: MoveSpec[];
}
export const FOG_POSITION = 'r3k2r/pp3ppp/2n1b3/3p4/3P4/2N1B3/PP3PPP/R3K2R';
export class FogRung extends Rung {
  readonly n = 8;
  readonly game: BoardGame;
  readonly fogVol = new FogVolume();
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: FogRungOpts = {}) {
    super(cin, o, BOARDS.rungs.fog, RUNG_SCALE, { radius: 3.3, height: 7.5, power: 9 });
    const env = this.env;
    const M = boardMats(env);
    const tiles = new THREE.Mesh(tileGeometry(8, col(PS.amateLight), col(PS.ink), 5), M.tiles);
    tiles.receiveShadow = true;
    const frame = new THREE.Mesh(frameGeometry(8, 0.55), M.frame);
    frame.receiveShadow = true;
    frame.castShadow = true;
    const plinth = plinthMesh(4.75, 0.35, M.plinth);
    plinth.position.y = -0.09 - 0.35 - 0.02;
    this.board.add(tiles, frame, plinth);
    this.board.position.y = 0.48 * RUNG_SCALE;
    this.game = new BoardGame(8, fenPieces(o.position ?? FOG_POSITION), { moves: o.moves, env });
    this.board.add(this.game.group, this.fogVol.mesh);
  }
  set(p: RungPose & { fog?: number; cover?: number }) {
    if (!this.base(p, 8 * RUNG_SCALE * 0.5 + 0.95)) return;
    this.game.pose(p.t, p.mod);
    this.fogVol.set({
      parent: this.board,
      min: new THREE.Vector3(-4.6, 0, -4.6),
      max: new THREE.Vector3(4.6, 2.6, 4.6),
      cover: p.cover ?? 0.55,
      density: 1.6 * clamp01(p.fog ?? 0),
      time: p.t,
      pool: this.poolCentre(),
      poolR: p.radius ?? 3.3,
    });
  }
}

export interface EdgeRungOpts extends RungOpts {
  position?: string;
  moves?: MoveSpec[];
  /** squares out from the centre (the board runs this far into the dark) */
  reach?: number;
}
export const EDGE_POSITION = '8/8/3k4/8/4P3/2K5/8/8';
export class EdgeRung extends Rung {
  readonly n = 8;
  readonly game: BoardGame;
  private tiles: THREE.InstancedMesh;
  private tileInfo: { f: number; r: number; d: number; dark: boolean; ph: number }[] = [];
  private frame: THREE.Mesh;
  private frameMat: WoodcutMaterial;
  private tileMat: WoodcutMaterial;
  private beachLight: THREE.PointLight;
  private flame: THREE.Group;
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: EdgeRungOpts = {}) {
    super(cin, o, BOARDS.rungs.edge, RUNG_SCALE, { radius: 2.6, height: 7.5, power: 9 });
    const env = this.env;
    const R = o.reach ?? 26;
    // the board's own 8×8 plus every square beyond it, out to R (instanced)
    const tg0 = new THREE.BoxGeometry(0.965, 0.05, 0.965);
    tg0.translate(0, -0.025, 0);
    const list: { f: number; r: number; d: number; dark: boolean; ph: number }[] = [];
    for (let f = -R; f < R; f++)
      for (let r = -R; r < R; r++) {
        const cx = f + 0.5;
        const cz = r + 0.5;
        const d = Math.max(Math.abs(cx), Math.abs(cz)) - 0.5;
        if (Math.hypot(cx, cz) > R) continue;
        list.push({ f: cx, r: cz, d, dark: (f + r) % 2 === 0, ph: hash(f * 31.7 + r * 7.3) });
      }
    this.tileInfo = list;
    const inkA = new Float32Array(list.length);
    list.forEach((t, i) => (inkA[i] = t.dark ? 1 : 0));
    tg0.setAttribute('aInk', new THREE.InstancedBufferAttribute(inkA, 1));
    this.tileMat = woodcutMaterial({ color: 0xffffff, inkAttr: true, mode: 'world', freq: 26, env, ref: 1.1, roughness: 0.8 });
    this.tiles = new THREE.InstancedMesh(tg0, this.tileMat, list.length);
    this.tiles.receiveShadow = true;
    this.tiles.frustumCulled = false;
    const c = new THREE.Color();
    list.forEach((t, i) => {
      c.set(t.dark ? PS.ink : PS.amateLight).multiplyScalar(0.93 + 0.1 * t.ph);
      this.tiles.setColorAt(i, c);
    });
    this.board.add(this.tiles);
    this.frameMat = woodcutMaterial({ color: PS.amateDeep, mode: 'world', freq: 30, env, ref: 0.8, transparent: true });
    this.frame = new THREE.Mesh(frameGeometry(8, 0.55), this.frameMat);
    this.frame.castShadow = true;
    this.frame.receiveShadow = true;
    this.board.add(this.frame);
    this.board.position.y = 0.03;
    this.game = new BoardGame(8, fenPieces(o.position ?? EDGE_POSITION), { moves: o.moves, env });
    this.board.add(this.game.group);
    // the sea's paper crests: one cut-paper curl per square, shown as the dark squares become the night sea
    const cs = new THREE.Shape();
    cs.moveTo(-0.36, -0.05);
    cs.quadraticCurveTo(-0.05, 0.16, 0.26, 0.06);
    cs.quadraticCurveTo(0.36, 0.0, 0.3, -0.1);
    cs.quadraticCurveTo(0.24, -0.02, 0.12, 0.0);
    cs.quadraticCurveTo(-0.08, 0.06, -0.36, -0.05);
    const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.02, bevelEnabled: false, curveSegments: 10 });
    cg.rotateX(-Math.PI / 2);
    cg.translate(0, 0.012, 0.15);
    const crestM = new THREE.MeshStandardMaterial({ color: '#DCE6EE', roughness: 0.8, envMapIntensity: 0.0 });
    if (env) crestM.envMap = env;
    this.crests = new THREE.InstancedMesh(cg, crestM, list.length);
    this.crests.frustumCulled = false;
    this.board.add(this.crests);
    // the moon over the sea (cool, from high up), and the beach: one lit square with a fire bowl
    this.moonLight = new THREE.DirectionalLight(PS.moon, 0);
    this.moonLight.position.set(-6, 14, 4);
    this.board.add(this.moonLight, this.moonLight.target);
    this.beachLight = new THREE.PointLight(PS.fire, 0, 2.2, 1.6);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.12, 20), new THREE.MeshStandardMaterial({ color: '#7A4A2A', roughness: 0.8, emissive: col(PS.ember), emissiveIntensity: 0.25 }));
    bowl.position.y = 0.06;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 16), new THREE.MeshBasicMaterial({ color: col(PS.fireHot).multiplyScalar(2.2) }));
    flame.position.y = 0.28;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: col(PS.fire).multiplyScalar(1.2), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = 0.22;
    this.flame = new THREE.Group();
    this.flame.add(bowl, flame, glow);
    this.board.add(this.beachLight, this.flame);
  }
  private crests: THREE.InstancedMesh;
  private moonLight: THREE.DirectionalLight;
  set(p: RungPose & { edge?: number; sea?: number; beach?: number; beachAt?: string }) {
    if (!this.base(p, 8 * RUNG_SCALE * 0.5 + 0.95)) return;
    const sea = clamp01(p.sea ?? 0);
    const userMod = p.mod;
    this.game.pose(p.t, (id, ps) => {
      userMod?.(id, ps);
      // the pieces sink away as the board becomes the sea (or the beach's fire takes the board)
      ps.scale *= 1 - smooth01(Math.max(seg(sea, 0.1, 0.5), seg(clamp01(p.beach ?? 0), 0.0, 0.6)));
      if (ps.scale < 0.01) ps.visible = false;
    });
    const edge = clamp01(p.edge ?? 0);
    // the frame dissolves; the squares beyond it rise out of the dark, ring by ring
    this.frame.visible = edge < 0.999;
    this.frameMat.opacity = 1 - seg(edge, 0, 0.45);
    (this.frameMat.userData.u.uUnInk as THREE.IUniform).value = seg(edge, 0, 0.5);
    const reach = 4 + edge * 30;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const sc = new THREE.Vector3();
    const c = new THREE.Color();
    const seaC = col(PS.sea).multiplyScalar(0.8);
    const seaD = col(PS.mayaBlue).multiplyScalar(0.62);
    const sand = col(PS.amateLight);
    const bp = sq(p.beachAt ?? 'e4');
    this.tileInfo.forEach((ti, i) => {
      const inside = ti.d < 4;
      const u = inside ? 1 : clamp01((reach - ti.d) / 2.5);
      const s = Math.max(0.0001, inside ? 1 : easeOutBack(u, 1.2));
      const db = Math.max(Math.abs(ti.f - bp.x), Math.abs(ti.r - bp.z));
      const shore = db < 0.6 ? 1 : 0;
      const wave = sea * (1 - shore);
      const ph = p.t * 1.5 + ti.ph * 6.283 + ti.f * 0.45 + ti.r * 0.2;
      const bob = wave * 0.1 * Math.sin(ph);
      e.set(wave * 0.12 * Math.sin(ph + 1.2), 0, wave * 0.1 * Math.cos(ph * 0.8));
      q.setFromEuler(e);
      sc.set(s, Math.max(0.0001, s), s);
      m.compose(new THREE.Vector3(ti.f, bob - (1 - u) * 0.3 - wave * 0.04, ti.r), q, sc);
      this.tiles.setMatrixAt(i, m);
      const tint = 0.93 + 0.1 * ti.ph;
      if (sea > 0) {
        if (shore) c.set(ti.dark ? PS.ink : PS.amateLight).lerp(sand, sea);
        else c.set(ti.dark ? PS.ink : PS.amateLight).lerp(ti.dark ? seaC : seaD, sea);
        this.tiles.setColorAt(i, c.multiplyScalar(tint));
      } else {
        this.tiles.setColorAt(i, c.set(ti.dark ? PS.ink : PS.amateLight).multiplyScalar(tint));
      }
      // a crest on every sea square (it rides the tile)
      const cv = wave * u * (0.7 + 0.6 * ti.ph);
      const qc = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (ti.ph - 0.5) * 0.9));
      m.compose(new THREE.Vector3(ti.f + (ti.ph - 0.5) * 0.3, bob - wave * 0.04, ti.r + (hash(ti.ph * 91.7) - 0.5) * 0.3), qc, sc.set(Math.max(0.0001, cv * s), Math.max(0.0001, cv * s), Math.max(0.0001, cv * s)));
      this.crests.setMatrixAt(i, m);
    });
    this.tiles.instanceMatrix.needsUpdate = true;
    if (this.tiles.instanceColor) this.tiles.instanceColor.needsUpdate = true;
    this.crests.instanceMatrix.needsUpdate = true;
    this.crests.visible = sea > 0.01;
    this.tileMat.userData.u.uLineAmt.value = 1 - 0.75 * sea;
    // a faint moon shows the squares running on into the dark (then the sea)
    this.moonLight.intensity = 0.28 * edge + 0.8 * sea;
    this.moonLight.target.position.set(0, 0, 0);
    const beach = clamp01(p.beach ?? 0);
    this.beachLight.position.set(bp.x, 0.55, bp.z);
    this.beachLight.intensity = 2.2 * beach * (1 + 0.15 * Math.sin(p.t * 17) * Math.sin(p.t * 7.3));
    this.flame.position.set(bp.x, 0, bp.z);
    this.flame.visible = beach > 0.01;
    this.flame.scale.setScalar(Math.max(0.001, beach) * 1.7);
    // as the sea comes up, the board's own pool gives way to the beach's fire
    this.pool.spot.intensity *= 1 - 0.85 * sea;
  }
  /** world centre of the beach square */
  beachWorld(at = 'e4'): THREE.Vector3 {
    return this.sqWorld(at);
  }
}

// ---------------------------------------------------------------- the ladder
/** where the four rungs stand on the velvet (world) */
export const LADDER = {
  ttt: new THREE.Vector3(0, 0, 0),
  chess: new THREE.Vector3(5.6, 0, -3.2),
  fog: new THREE.Vector3(11.2, 0, -6.4),
  edge: new THREE.Vector3(16.8, 0, -9.6),
};
/** the moon behind the line of boards (Ladder.set({ rim })): a soft spot behind and beyond the fourth board, low, so
 *  it grazes the velvet toward the lens and rims the plinths and pieces; it falls off (decay 2) into the dark */
export const LADDER_RIM = { from: new THREE.Vector3(30, 12, -34), at: new THREE.Vector3(7, 0, -4.5), angle: 0.8, power: 700, tint: 0.45 };
export interface LadderOpts {
  /** per-rung options (moves, placards, pools) */
  ttt?: TttRungOpts;
  chess?: ChessRungOpts;
  fog?: FogRungOpts;
  edge?: EdgeRungOpts;
  /** the velvet floor (default on) */
  floor?: boolean;
}
export class Ladder {
  readonly group = new THREE.Group();
  readonly rungs: { ttt: TttRung; chess: ChessRung; fog: FogRung; edge: EdgeRung };
  readonly floor?: THREE.Mesh;
  private moon: THREE.HemisphereLight;
  /** a cool moon skimming the velvet from behind the line (off unless set({ rim })) */
  private rim: THREE.SpotLight;
  private velvet0 = new THREE.Color(0x0b0a0c);
  constructor(cin: { renderer: THREE.WebGLRenderer; envMap: THREE.Texture }, o: LadderOpts = {}) {
    this.rungs = {
      ttt: new TttRung(cin, o.ttt),
      chess: new ChessRung(cin, o.chess),
      fog: new FogRung(cin, o.fog),
      edge: new EdgeRung(cin, o.edge),
    };
    for (const k of ['ttt', 'chess', 'fog', 'edge'] as const) {
      this.rungs[k].group.position.copy(LADDER[k]);
      this.group.add(this.rungs[k].group);
    }
    if (o.floor !== false) {
      this.floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), velvetMaterial(cin.envMap));
      this.floor.receiveShadow = true;
      this.floor.position.set(8, -0.001, -12);
      this.group.add(this.floor);
    }
    this.moon = new THREE.HemisphereLight(PS.moon, 0x000000, 0.02);
    this.group.add(this.moon);
    // a spot with a real falloff, so the velvet glows behind the boards and goes dark well before the floor's edge
    this.rim = new THREE.SpotLight(new THREE.Color(PS.moon).lerp(new THREE.Color(PS.cotton), LADDER_RIM.tint), 0, 0, LADDER_RIM.angle, 1, 2);
    this.rim.position.copy(LADDER_RIM.from);
    this.rim.target.position.copy(LADDER_RIM.at);
    this.group.add(this.rim, this.rim.target);
  }
  set(p: {
    t: number;
    sub?: { k: number; n: number };
    moon?: number;
    /** the moon skimming the velvet from behind the line 0..1 (× LADDER_RIM.power) */
    rim?: number;
    /** the velvet's colour × this (1 = near black; its pile shows in the pools' spill above ~1.5) */
    velvet?: number;
    ttt?: Partial<Parameters<TttRung['set']>[0]>;
    chess?: Partial<Parameters<ChessRung['set']>[0]>;
    fog?: Partial<Parameters<FogRung['set']>[0]>;
    edge?: Partial<Parameters<EdgeRung['set']>[0]>;
  }) {
    this.moon.intensity = p.moon ?? 0.02;
    this.rim.intensity = (p.rim ?? 0) * LADDER_RIM.power;
    this.rim.visible = this.rim.intensity > 0.001;
    if (this.floor) (this.floor.material as THREE.MeshPhysicalMaterial).color.copy(this.velvet0).multiplyScalar(p.velvet ?? 1);
    this.rungs.ttt.set({ t: p.t, sub: p.sub, ...p.ttt });
    this.rungs.chess.set({ t: p.t, sub: p.sub, ...p.chess });
    this.rungs.fog.set({ t: p.t, sub: p.sub, ...p.fog });
    this.rungs.edge.set({ t: p.t, sub: p.sub, ...p.edge });
  }
}
