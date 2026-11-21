import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import type { Cinema } from '../cinema.ts';
import { MN } from '../songs/mini/palette.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { initOrb } from './mn-orb.ts';
import { HIT_CLEAR, loadUIFonts, UI } from './mn-ui.ts';
import { GRIP, MnHand } from './mn-hand.ts';
import { easeIO, minJerk } from '../kit/motion.ts';
import { bellN, trackV, type TrackKey } from '../kit/hand-motion.ts';

/** re-exported for convenience: the UI kit's sizes (390 × 844 points) */
export { UI } from './mn-ui.ts';

/**
 * THE PHONE, THE HAND, THE ROOM (No. 11 "Sable-Mini"; builder A, shared by
 * every builder). The whole film is one phone, in your hand, at night.
 *
 *   the phone   a generic, original slab (no real design): an anodised
 *               aluminium band, cover glass with a curved edge highlight,
 *               buttons, a camera bump with three lenses; the display is a
 *               canvas texture at real pixel density (`phone.screen`, 1170 ×
 *               2532 px = 390 × 844 UI points) with a SUBPIXEL MACRO MODE (as
 *               the camera pushes in, the OLED's RGB subpixels resolve, with
 *               the black matrix between them and real display bloom on
 *               white); the glass reflects the room (a window, the ceiling),
 *               carries fingerprint smudges, a hairline scratch and dust; a
 *               haptic micro-shake on taps; dims when idle; face-down it
 *               leaks light round its edges onto the sheets.
 *   the hand    a sculpted right hand (heroes/mn-hand.ts, after No. 02's
 *               ay-hand) holding the phone, the thumb hovering, tapping and
 *               scrolling, touching the glass without passing through it.
 *   the room    your dark bedroom at 2 AM: sheets, a pillow, a bedside lamp
 *               (off), the city at night through the window in bokeh (amber
 *               and teal); the screen is the only warm light (a light that
 *               takes the screen's own average colour).
 *
 * UNITS: 1 world unit = 10 cm (PHONE.unit), so the camera's 5 mm near plane
 * allows true macro. The phone: 0.712 × 1.468 × 0.079 (71 × 147 × 8 mm). The
 * bed's top sheet is the plane y = 0; the window is on the wall at z = -30.
 * PHONE LOCAL FRAME: origin at the body's centre, screen facing +z, top +y.
 *
 * API
 *   const phone = await MnPhone.create(cin, { room, hand, density })   in setup; add phone.group to ctx.group
 *   phone.screen.draw = (c, t) => { ... }   your per-frame UI: c is the screen's 2D context, cleared to black and
 *                                           scaled to UI POINTS (390 × 844); use heroes/mn-ui.ts
 *   phone.prepare(t)                        in section.prepare(): runs screen.draw and uploads the texture
 *   phone.update(t, state)                  in section.update() every sub-frame: poses phone, hand, room, lights
 *   state (all optional) = {
 *     pose:   'held' | 'lying' | 'sheets' | 'faceDown' | { pos, quat }   where the phone is (default 'held': in your hand
 *             above the bed, screen tilted up; 'lying': held up in front of your face as you lie in bed, the window behind it)
 *     flip:   0..1    turn the phone over about its long axis (1 = face down) on top of the pose
 *     on:     0..1    display power (0 = black glass)
 *     bright: 0..2    display brightness (1 normal; 0.35 idle-dim)
 *     thumb:  { x, y, lift } | null   the thumb tip over the screen in UI points; lift in mm (0 = touching)
 *     rest:   { x, y, lift }          where the thumb hovers while `thumb` is null (default 430, 490, -2 mm: beside the right edge, off the glass)
 *     taps:   number[]               tap times: a haptic micro-shake after each
 *     hand:   0..1    the hand's presence (0 hides it; default 1 when pose is 'held', else 0)
 *     room:   0..1    the room's visibility (default 1)
 *     lamp:   0..1    a little warm practical light (default 0: the lamp is off)
 *     shake:  number  extra handheld drift amplitude (world units, default 0.006)
 *     backdrop: 0..1  soft city bokeh behind the phone from any camera angle (default 0): depth for close shots
 *   }
 *   phone.screenPoint(u, v, out?)           world point on the glass at screen uv (0..1, u right, v DOWN from the top)
 *   phone.ptToWorld(x, y, out?)             the same in UI points (x 0..390, y 0..844)
 *   phone.screenNormal(out?)                the glass's outward normal (world)
 *   phone.screenCorners()                   [topLeft, topRight, bottomRight, bottomLeft] world points
 *   phone.framing(name, o?)                 a named camera framing for the CURRENT pose → { pos, target, fov, focus, aperture }:
 *                                           'screen' (front-on, the screen filling the frame; o.fill 0..1),
 *                                           'macro' (o.u, o.v, o.size = visible height in UI points; down to ~1 pt
 *                                           resolves the subpixels), 'overShoulder', 'handOnSheets', 'window',
 *                                           'faceDown'. Pass the result to cin.shot(pos, target, {fov, focus, aperture}).
 *   phone.tapAt(t, taps, rest?)             helper: a thumb path for a list of taps
 *                                           [{ x, y, t, hold?, approach? (s, default 0.6) }] → { x, y, lift }: from the rest
 *                                           right edge (default 430, 490, lift -2: off the glass) it travels in, lands exactly on each
 *                                           t, holds, lifts, and goes back to the rest after the last tap
 *   PHONE                                   dimensions (world units) and screen size (px, pt)
 *
 * Grade: the room wants a low-light phone-camera feel (deep blacks, grain
 * 0.08–0.12, halation, bloom on the screen); see ROOM_GRADE for a starting point.
 */

export const PHONE = {
  /** 1 world unit in metres */
  unit: 0.1,
  w: 0.712,
  h: 1.468,
  d: 0.079,
  /** plan-view corner radius of the body */
  corner: 0.108,
  /** the display (active area) */
  screenW: 0.664,
  screenH: 1.4369,
  screenCorner: 0.088,
  /** screen canvas pixels and UI points */
  px: [1170, 2532] as [number, number],
  pt: [UI.w, UI.h] as [number, number],
  ppt: 3,
};

/** how much brighter than physical the screen's spill is (1 = the display's true radiance; a touch more reads on camera) */
export const SCREEN_SPILL = 1.8;

/** Sweep 10, the product look: the phone is lit through what it reflects. Its metal and glass see a small set of
 *  light cards (one environment map for the film, built once, the same in every shot) instead of the engine's white
 *  room: a thin strip draws the bright line along the bezel, a big soft card lays a gradient on the glass.
 *  World axes: +z is toward you in bed, -z the window wall, +y up.
 *   cards     `dir` the card's direction from the phone, `half` its half-size as tangents (1 = 45 degrees wide),
 *             `soft` its feathered edge (same units), `col` x `gain` its brightness. window: the cool glow of the
 *             window wall (it lies across the back glass in the opening); street: the street lamp's warm strip beside
 *             it; sideL / sideR: the two walls beside you (cool on the left, warm on the right) and ceiling: the
 *             bright lines along the bezel when the screen faces you. The chamfer squeezes a quarter of the room into
 *             a few pixels, so a card must be wide to draw a line at all: these stand square to the phone's sides
 *             (a strip in front of the phone would hide under the glass); top: the big soft card above and behind you
 *             (the gradient on the glass); room: the dim room behind you (it fills the band's flat); lamp: one small
 *             hot point for the pings on chamfers and lenses
 *   ambient   what the metal sees where there is no card
 *   dark      how much of the reflections stays when a shot switches the room off (PhoneState.room = 0)
 *   band      the aluminium band: colour, `blast` the bead-blasted flat's roughness, `polish` the chamfer's, `env` gain,
 *             `glint` the brightest a lamp's own glint on the polished metal may get (1 = white; see capGlint). Keep it
 *             low: at 1.2 the teal window light's glint on the corner's chamfer drew 3 to 5 px cyan dashes, one per
 *             sub-frame of the opening's buzz (0-1.9 s). The bezel's bright lines are the cards, not this
 *   back      the frosted back glass: `rough` and `coat` (the clear coat's roughness), `env` gain
 *   bump      the camera plateau (glossy glass, a polished rim): `rough`, `env`
 *   lens      the lens glass: `env` gain, `coat` the coating's thickness in nm (its colour: 300 green, 420 magenta), `dome` its radius of curvature
 *   glass     the front glass: `sheen` how much of the cards the flat face shows (0 = none: raise with care, it sits
 *             over the UI), `edge` how much the curved 2.5D edge shows, `rim` the old even edge line that stays under it */
export const PHONE_LOOK = {
  cards: [
    { id: 'window', dir: [-0.4, 0.14, -0.9], half: [0.6, 0.16], soft: 0.2, col: [0.55, 0.68, 1.0], gain: 0.7 },
    { id: 'street', dir: [0.5, 0.14, -0.85], half: [0.045, 0.5], soft: 0.04, col: [1.0, 0.62, 0.3], gain: 2.4 },
    { id: 'sideL', dir: [-1.0, 0.1, -0.15], half: [0.6, 0.8], soft: 0.2, col: [0.8, 0.78, 1.0], gain: 2.0 },
    { id: 'sideR', dir: [1.0, 0.1, -0.15], half: [0.5, 0.7], soft: 0.2, col: [1.0, 0.78, 0.58], gain: 1.1 },
    { id: 'ceiling', dir: [0.0, 1.0, -0.1], half: [0.8, 0.5], soft: 0.3, col: [0.7, 0.68, 1.0], gain: 1.6 },
    { id: 'top', dir: [0.0, 0.62, 0.78], half: [0.9, 0.3], soft: 0.5, col: [0.62, 0.6, 1.0], gain: 0.8 },
    { id: 'room', dir: [0.0, -0.1, 1.0], half: [1.5, 0.3], soft: 0.4, col: [0.5, 0.46, 0.7], gain: 0.22 },
    { id: 'lamp', dir: [-0.62, 0.4, -0.67], half: [0.05, 0.05], soft: 0.03, col: [1.0, 0.75, 0.5], gain: 3 },
  ] as { id: string; dir: [number, number, number]; half: [number, number]; soft: number; col: [number, number, number]; gain: number }[],
  ambient: [0.014, 0.013, 0.02] as [number, number, number],
  dark: 0.25,
  band: { color: '#8C8794', blast: 0.4, polish: 0.14, env: 1.0, glint: 0.15 },
  back: { color: '#2B2733', rough: 0.5, coat: 0.3, env: 0.3 },
  bump: { color: '#1F1C28', rough: 0.14, env: 0.35 },
  lens: { env: 1.2, coat: 330, dome: 0.085 },
  glass: { sheen: 0.4, edge: 2.2, rim: 0.8 },
};

/** the glass's fingerprints: ridge frequency (radians per uv: ~0.5 mm pitch on the 147 mm glass), how deep the
 *  ridges modulate the smudge, and how much display light the smudges scatter */
const SMUDGE = { ridgeFreq: 2000, ridgeDepth: 0.45, scatter: 0.4 };
/** THE TOUCH (sweep 10 round 3; the critic: "the typing thumb never touches the phone: no shadow or darkening on the
 *  keys under it, no reflection in the glass"). Drawn by the glass's own shader from the thumb's end bone (a capsule,
 *  MnHand.touch), so it costs no pass and follows the thumb exactly:
 *    shade    the screen under and round the pad darkens where the skin is within `reach` (world units, 1 = 10 cm) of
 *             the glass, by up to `amt`: broad and faint while the thumb hovers, tight and dark as the pad lands
 *    mirror   the thumb's underside, lit by the screen, reflected in the glass: it meets the thumb where the pad
 *             touches and parts from it as the thumb lifts. `amt` multiplies the glass's own Fresnel reflection (1 =
 *             physical: faint from above, clear at a low angle), `lit` the lit skin's level, `fall` the height over the
 *             glass at which the screen's light on it has halved, `soft` and `blur` the edge's softness (at the glass,
 *             and more per unit of distance: the smudged glass is no mirror)
 *  `?mntouch=0` on the URL shows the glass without them */
export const TOUCH = {
  on: !(typeof location !== 'undefined' && location.search.includes('mntouch=0')),
  shade: { amt: 0.46, reach: 0.055 },
  mirror: { amt: 2.2, lit: 0.55, fall: 0.1, soft: 0.01, blur: 0.3 },
};

/** the thumb's taps (MnPhone.tapAt): the travel's ease (leave = power out of the start, land = into the end: quick
 *  departure, long soft arrival), how far the path bows (share of the distance), the hover and the extra rise
 *  mid-way (mm), the drop into the glass (s, accelerating), the lift-off (s) and the way back to the rest (s), and how slowly the hand's grip follows the thumb (s, baseTau).
 *  Sweep 9: a quicker drop and lift-off (0.2 s each read as a thumb freezing on the glass, then leaving) */
const THUMB_MOVE = { leave: 1.5, land: 2.6, arc: 0.12, hover: 4, rise: 2.5, drop: 0.15, liftOff: 0.13, back: 0.6, smooth: 0.04, typeIn: 0.42, typeHover: 2.4, typeDip: 0.075, typeSmooth: 0.016, baseTau: 0.45 };

/** the bed's sheet (sweep 7; it read as a flat CG plane under F1's spill): where the phone rests the sheet is pressed
 *  flat and lifted to meet its underside (`rest`: the flat zone's height, world units; the phone's underside is at
 *  0.01 in the 'sheets' and 'faceDown' poses, the sheet sat 3 mm under it); the fabric's shading relief (heights,
 *  world units), growing out from the phone's footprint (`free`: from / to, in footprint radii): broad soft folds
 *  (`fold` amplitude, `scale[0]` their size, stretched along the bed), thin sharp creases (`crease`, `scale[1]`), a
 *  few long creases pulled from the phone (`pull`), and the cotton's slub in the albedo (`slub`). (No thread weave:
 *  at the closes' grazing angles it aliased into moiré.) */
const SHEET = { rest: 0.0095, free: [0.75, 1.5] as [number, number], fold: 0.04, crease: 0.012, pull: 0.012, scale: [0.6, 0.18] as [number, number], slub: 0.1 };

/** a starting grade for the room shots */
export const ROOM_GRADE = { grain: 0.06, halation: 0.22, bloom: 0.26, vignette: 0.45, aberration: 0.22, contrast: 1.08, lift: [0.002, 0.002, 0.005] as [number, number, number] };

export type PoseName = 'held' | 'lying' | 'sheets' | 'faceDown';

export interface ThumbState {
  x: number;
  y: number;
  /** lift above the glass, mm (0 = touching) */
  lift: number;
  /** where the thumb has been working lately (the path through a slow low-pass, UI points): the hand shifts its grip for this,
   *  not for each key (GRIP.reach in mn-hand.ts) */
  base?: { x: number; y: number };
}

export interface PhoneState {
  pose?: PoseName | { pos: THREE.Vector3Like; quat: THREE.Quaternion };
  flip?: number;
  on?: number;
  bright?: number;
  thumb?: ThumbState | null;
  /** where the thumb hovers when `thumb` is null (UI points, lift mm); default GRIP.rest (430, 490, -2 mm: beside the right edge) */
  rest?: ThumbState;
  taps?: number[];
  hand?: number;
  room?: number;
  lamp?: number;
  shake?: number;
  /**
   * 0..1 out-of-focus city bokeh behind the phone, whatever the camera angle
   * (amber, teal, lilac discs ~2.5 m behind it, facing the camera): depth
   * behind close phone shots instead of pure black. Default 0.
   */
  backdrop?: number;
  /** the sheet's relief (SHEET's folds and creases; 1 = as authored, 0 = smooth): a close with a light at the sheet's
   *  level (O5's leak) rakes it hard, so it takes less */
  sheet?: number;
  /**
   * the room's own window wall, its night sky and its city bokeh (default true). ch1/ch2 ONE turns them off and
   * draws its own defocused window behind the phone (sections/one-window.ts).
   */
  roomWindow?: boolean;
}

export interface Framing {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
  aperture: number;
}

export interface PhoneScreen {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  /** canvas pixels */
  W: number;
  H: number;
  /** UI points (390 × 844) and px per point */
  ptW: number;
  ptH: number;
  scale: number;
  /** your per-frame UI (c is cleared to black and scaled to points) */
  draw: ((c: CanvasRenderingContext2D, t: number) => void) | null;
  /** the screen's average colour after the last draw (linear RGB, 0..1) */
  avg: THREE.Color;
}

const lin = (hex: string) => new THREE.Color(hex);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerpN = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};

// ------------------------------------------------------------------ geometry
function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** a flat rounded rect in the xy plane with uv 0..1 over its bounds */
function roundedRectGeo(w: number, h: number, r: number, seg = 24) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, h, r), seg);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}

// ------------------------------------------------------------------ the light cards (PHONE_LOOK.cards)
/** a card's frame: its direction and the two tangents its size is measured along */
function cardFrame(dir: [number, number, number]) {
  const d = new THREE.Vector3(...dir).normalize();
  const up = Math.abs(d.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const cx = new THREE.Vector3().crossVectors(up, d).normalize();
  const cy = new THREE.Vector3().crossVectors(d, cx).normalize();
  return { d, cx, cy };
}
const v3 = (v: THREE.Vector3 | [number, number, number]) => {
  const a = Array.isArray(v) ? v : [v.x, v.y, v.z];
  return `vec3(${a.map((n) => n.toFixed(5)).join(', ')})`;
};
/** a card's soft shape from its tangent coordinates (shared by the environment map and the front glass's own
 *  reflection, so the metal and the glass see the same lights) */
const CARD_SHAPE = /* glsl */ `
float cardSd(vec2 p, vec2 b){ float r = min(b.x, b.y); vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float cardShape(vec2 pq, vec2 hf, float soft){ return 1.0 - smoothstep(-soft, soft, cardSd(pq, hf)); }
`;
/** the cards as the front glass sees them: vec3 cardsEnv(vec3 R) */
const CARDS_GLSL =
  CARD_SHAPE +
  `vec3 cardsEnv(vec3 R){\n  vec3 c = vec3(0.0); float z;\n` +
  PHONE_LOOK.cards
    .map((k) => {
      const f = cardFrame(k.dir);
      const col: [number, number, number] = [k.col[0] * k.gain, k.col[1] * k.gain, k.col[2] * k.gain];
      return `  z = dot(R, ${v3(f.d)}); if(z > 0.02) c += ${v3(col)} * cardShape(vec2(dot(R, ${v3(f.cx)}), dot(R, ${v3(f.cy)})) / z, vec2(${k.half[0].toFixed(4)}, ${k.half[1].toFixed(4)}), ${k.soft.toFixed(4)});\n`;
    })
    .join('') +
  `  return c;\n}\n`;

/** the film's reflection environment: the cards on a dark ground, prefiltered once per renderer */
const PHONE_ENV = new WeakMap<Cinema, THREE.Texture>();
function phoneEnv(cin: Cinema): THREE.Texture {
  const had = PHONE_ENV.get(cin);
  if (had) return had;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(...PHONE_LOOK.ambient);
  const D = 8;
  for (const k of PHONE_LOOK.cards) {
    const f = cardFrame(k.dir);
    const ext: [number, number] = [k.half[0] + k.soft, k.half[1] + k.soft];
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Vector3(k.col[0] * k.gain, k.col[1] * k.gain, k.col[2] * k.gain) }, uHalf: { value: new THREE.Vector2(...k.half) }, uExt: { value: new THREE.Vector2(...ext) }, uSoft: { value: k.soft } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `precision highp float; uniform vec3 uCol; uniform vec2 uHalf, uExt; uniform float uSoft; varying vec2 vUv;${CARD_SHAPE}
void main(){ gl_FragColor = vec4(uCol * cardShape((vUv * 2.0 - 1.0) * uExt, uHalf, uSoft), 1.0); }`,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      transparent: true,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * ext[0] * D, 2 * ext[1] * D), mat);
    // the plane's +x, +y and normal along the card's tangents and its direction
    m.matrixAutoUpdate = false;
    m.matrix.makeBasis(f.cx, f.cy, f.d).setPosition(f.d.clone().multiplyScalar(D));
    m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false;
    scene.add(m);
  }
  const pm = new THREE.PMREMGenerator(cin.renderer);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  });
  PHONE_ENV.set(cin, tex);
  return tex;
}

/** the band's finish, written into the standard metal: a bead-blasted flat with a polished chamfer, the antenna
 *  breaks, and the bottom edge's port, speaker holes and microphone (object space, world units) */
/** Caps a lamp's own glint on polished metal at PHONE_LOOK.band.glint. A point light on a polished, tightly curved
 *  edge is a pixel hundreds of times white; out of focus the lens blur draws it as a ring of coloured dots. The cards'
 *  reflections (the environment) are not touched. */
const capGlint = (frag: string) =>
  frag.replace(
    '#include <lights_fragment_begin>',
    `#include <lights_fragment_begin>
  { vec3 gs = reflectedLight.directSpecular; reflectedLight.directSpecular = gs * min(1.0, ${PHONE_LOOK.band.glint.toFixed(3)} / max(max(gs.r, max(gs.g, gs.b)), 1e-4)); }`,
  );
/** the same cap for a plain polished material (the buttons, the camera's rims) */
function glintCapped<T extends THREE.MeshPhysicalMaterial>(mat: T): T {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = capGlint(sh.fragmentShader);
  };
  mat.customProgramCacheKey = () => 'mn-glint-cap';
  return mat;
}

/** the radius of the rounded edge between the band and the faces (the body mesh's bevel; bandFinish's normals use it) */
const BAND_BEVEL = 0.016;

function bandFinish(mat: THREE.MeshPhysicalMaterial) {
  mat.onBeforeCompile = (sh) => {
    // the mesh is faceted (an extrude has flat normals: 8 steps round the edge, 24 round a corner), and a polished
    // facet smaller than a pixel flashes a card as a hot dot. The band's true shape is known (a rounded rect whose
    // edges are rounded by the bevel), so its normals are computed from the position: one smooth surface.
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec3 vObjP; varying vec3 vObjN;
vec3 bandNormal(vec3 p){
  const float C = ${PHONE.corner.toFixed(4)}; const float BV = ${BAND_BEVEL.toFixed(4)};
  vec2 q = abs(p.xy) - vec2(${(PHONE.w / 2).toFixed(4)}, ${(PHONE.h / 2).toFixed(4)}) + C;
  vec2 m = max(q, 0.0);
  vec2 n2 = (length(m) > 1e-6 ? normalize(m) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0))) * vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  float r = clamp(length(m) + min(max(q.x, q.y), 0.0) - C + BV, 0.0, BV);
  float zc = max(abs(p.z) - (${(PHONE.d / 2).toFixed(4)} - BV), 0.0);
  return normalize(vec3(n2 * (r + 1e-5), (p.z < 0.0 ? -1.0 : 1.0) * zc));
}`,
      )
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = bandNormal(position);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjP = position; vObjN = objectNormal;');
    sh.fragmentShader = capGlint(sh.fragmentShader)
      .replace('#include <common>', `#include <common>\nvarying vec3 vObjP; varying vec3 vObjN;\nfloat bandRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`)
      .replace(
        '#include <metalnessmap_fragment>',
        /* glsl */ `#include <metalnessmap_fragment>
  {
    vec3 on = normalize(vObjN);
    // the chamfers (between the flat side and the faces) are polished, the flat is blasted
    float chamfer = smoothstep(0.22, 0.5, abs(on.z));
    roughnessFactor = mix(${PHONE_LOOK.band.blast.toFixed(3)}, ${PHONE_LOOK.band.polish.toFixed(3)}, chamfer);
    float aa = max(fwidth(vObjP.y), fwidth(vObjP.x)) + 1e-5;
    // antenna breaks: four thin plastic lines across the band
    float side = step(0.3, abs(vObjP.x)) * step(abs(vObjP.y), 0.7);
    float ant = side * (1.0 - smoothstep(0.006 - aa, 0.006 + aa, abs(abs(vObjP.y) - 0.535)));
    // the bottom edge: the port, six speaker holes, a microphone
    float hole = 0.0;
    if(vObjP.y < -0.6 && on.y < -0.6){
      vec2 b = vObjP.xz;
      float ab = max(fwidth(b.x), fwidth(b.y)) + 1e-5;
      hole = 1.0 - smoothstep(-ab, ab, bandRR(b, vec2(0.043, 0.0135), 0.0135));
      for(int i = 0; i < 6; i++) hole = max(hole, 1.0 - smoothstep(-ab, ab, length(b - vec2(0.105 + float(i) * 0.023, 0.0)) - 0.0068));
      hole = max(hole, 1.0 - smoothstep(-ab, ab, length(b - vec2(-0.105, 0.0)) - 0.0055));
      hole = max(hole, 1.0 - smoothstep(-ab, ab, length(b - vec2(-0.128, 0.0)) - 0.0055));
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.05, 0.06), ant);
    metalnessFactor = mix(metalnessFactor, 0.0, ant);
    roughnessFactor = mix(roughnessFactor, 0.55, ant);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), hole);
    metalnessFactor = mix(metalnessFactor, 0.0, hole);
    roughnessFactor = mix(roughnessFactor, 1.0, hole);
  }`,
      );
  };
  mat.customProgramCacheKey = () => 'mn-band-12';
}

// ------------------------------------------------------------------ the glass + display shader
const GLASS_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
void main(){
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const GLASS_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tScreen;
uniform vec2 uTex;          // canvas px
uniform vec2 uGlass;        // glass size (world)
uniform vec2 uDisp;         // display size (world)
uniform float uDispR, uGlassR;
uniform float uOn, uBright, uTime, uGain;
uniform vec3 uWin, uWin2, uRoomTint;
uniform float uSmudge, uRoom;
uniform vec3 uCapA, uCapB, uTouchSkin;   // TOUCH: the thumb's end bone (world), the lit skin's colour
uniform float uCapR, uTouch;             // its radius; 0 = no thumb
varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
${NOISE}
// closest points of the ray P + t*D (t >= 0) and the segment A-B: (t, s along the segment 0..1)
vec2 raySeg(vec3 P, vec3 D, vec3 A, vec3 B){
  vec3 u = B - A; vec3 w = P - A;
  float a = dot(D, D), b = dot(D, u), c = dot(u, u), d = dot(D, w), e = dot(u, w);
  float den = a*c - b*b;
  float s = den > 1e-9 ? clamp((a*e - b*d) / den, 0.0, 1.0) : 0.0;
  float t = max((b*s - d) / a, 0.0);
  s = clamp((e + b*t) / c, 0.0, 1.0);
  return vec2(t, s);
}

float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
${CARDS_GLSL}
// the room as the glass sees it (a procedural reflection): a dark ceiling, the window's city bokeh, the screen's own glow on the ceiling
vec3 roomEnv(vec3 R){
  vec3 c = vec3(0.004, 0.0035, 0.007);
  // ceiling: a faint lilac bounce of the screen's light
  c += uRoomTint * 0.05 * smoothstep(0.2, 0.95, R.y);
  // the window (behind and to the side): a soft rectangle of city glow with bokeh
  vec2 w = vec2(atan(R.x, -R.z), R.y);
  float win = smoothstep(0.08, 0.0, sdRR(w - vec2(0.55, 0.18), vec2(0.42, 0.26), 0.05));
  vec2 bq = w * vec2(26.0, 30.0);
  vec2 id = floor(bq); vec2 f = fract(bq) - 0.5;
  float h = hash12(id);
  float dotv = smoothstep(0.42, 0.1, length(f)) * step(0.55, h);
  vec3 bok = mix(uWin, uWin2, step(0.78, fract(h*13.7))) * dotv * (0.4 + 0.6*fract(h*7.1));
  // (strong enough to read on the black of the glass, as a real phone shows the window behind you: F is only 4 % face on)
  c += win * (vec3(0.03, 0.03, 0.046) + bok * 0.55);
  return c * uRoom;
}

// fingerprints: a few oval whorls of fine ridges, mostly in the thumb's zone
const float RIDGE_FREQ = ${SMUDGE.ridgeFreq.toFixed(1)};
const float RIDGE_DEPTH = ${SMUDGE.ridgeDepth.toFixed(3)};
float smudge(vec2 p){
  float s = 0.0;
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    vec2 c = vec2(0.22 + 0.5*hash12(vec2(fi, 3.1)), 0.18 + 0.62*hash12(vec2(fi, 7.7)));
    vec2 d = (p - c) * vec2(1.0, 0.62);
    float r = length(d);
    float blob = smoothstep(0.16, 0.02, r) * (0.5 + 0.5*hash12(vec2(fi, 1.9)));
    // ridges at a real fingertip's pitch (~0.5 mm), faded to their average once a ridge is under a few pixels
    // (at 4x that pitch they read as wavy contour lines, like moire, across every close shot)
    float ph = r * RIDGE_FREQ + vnoise(vec3(p*40.0, fi))*6.0;
    float ridges = 0.5 + 0.5*sin(ph);
    ridges = mix(0.5, ridges, smoothstep(1.6, 0.7, fwidth(ph)));
    s += blob * (1.0 - RIDGE_DEPTH + RIDGE_DEPTH*ridges);
  }
  // a broad greasy wipe
  s += 0.25 * smoothstep(0.55, 0.85, fbm3(vec3(p*vec2(3.0, 1.6), 2.0)));
  return clamp(s, 0.0, 1.0);
}

void main(){
  // local glass coords (world units), from the uv over the glass
  vec2 q = (vUv - 0.5) * uGlass;
  float dGlass = sdRR(q, uGlass*0.5, uGlassR);
  float dDisp = sdRR(q, uDisp*0.5, uDispR);
  vec2 uvS = vec2(q.x / uDisp.x + 0.5, 0.5 - q.y / uDisp.y);   // v down, like the canvas
  float px = fwidth(dDisp);
  float inDisp = clamp(0.5 - dDisp / max(px, 1e-6), 0.0, 1.0);

  // ---- the display
  vec2 p = uvS * uTex;
  vec2 fw = fwidth(p);
  float spp = 1.0 / max(max(fw.x, fw.y), 1e-5);   // screen pixels per display pixel
  float macro = smoothstep(2.2, 7.0, spp);
  vec2 uvT = vec2(uvS.x, 1.0 - uvS.y);   // the canvas texture is flipY
  vec3 col = texture2D(tScreen, uvT).rgb;
  if(macro > 0.0){
    vec2 cell = floor(p);
    vec2 f = fract(p);
    vec2 cuv = (cell + 0.5) / uTex;
    vec3 cc = texture2D(tScreen, vec2(cuv.x, 1.0 - cuv.y)).rgb;
    // RGB stripe subpixels: rounded bars with the black matrix between them
    float aa = clamp(1.5 / spp, 0.01, 0.2);
    vec3 m;
    float yb = smoothstep(0.08, 0.08 + aa, f.y) * smoothstep(0.92, 0.92 - aa, f.y);
    m.r = smoothstep(0.04, 0.04 + aa, f.x) * smoothstep(0.30, 0.30 - aa, f.x);
    m.g = smoothstep(0.37, 0.37 + aa, f.x) * smoothstep(0.63, 0.63 - aa, f.x);
    m.b = smoothstep(0.70, 0.70 + aa, f.x) * smoothstep(0.96, 0.96 - aa, f.x);
    m *= yb;
    // each bar covers ~0.22 of its pixel: gain to keep the average, plus a little emitter glow
    vec3 sub = cc * m * (1.0 / 0.22);
    vec2 g = f - vec2(0.17, 0.5); vec2 gg = f - vec2(0.5, 0.5); vec2 gb = f - vec2(0.83, 0.5);
    sub += cc * vec3(exp(-dot(g,g)*30.0), exp(-dot(gg,gg)*30.0), exp(-dot(gb,gb)*30.0)) * 0.35;
    col = mix(col, sub, macro);
  }
  vec3 disp = col * uBright * uOn * uGain * inDisp;
  // the front camera: a small punch-hole in the display, its lens a dark glint (no brand's notch)
  {
    float hr = 0.021;
    float hd = length(q - vec2(0.0, uDisp.y*0.5 - 0.062));
    float hole = 1.0 - smoothstep(hr - px, hr + px, hd);
    float glint = (1.0 - smoothstep(0.0, hr*0.42, length(q - vec2(-hr*0.28, uDisp.y*0.5 - 0.062 + hr*0.3)))) * 0.05;
    disp = mix(disp, vec3(0.002, 0.002, 0.004) + vec3(0.5, 0.55, 0.8)*glint, hole);
  }

  // ---- the glass
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vN);
  // the 2.5D edge: the glass curves down over its last ~1.6 mm
  float edgeW = 0.016;
  float e = smoothstep(-edgeW, 0.0, dGlass);
  vec2 outward = normalize(q + 1e-6) ;
  // the outward direction of the rounded rect (approx by gradient)
  vec2 gq = vec2(sdRR(q + vec2(1e-3, 0.0), uGlass*0.5, uGlassR) - sdRR(q - vec2(1e-3, 0.0), uGlass*0.5, uGlassR),
                 sdRR(q + vec2(0.0, 1e-3), uGlass*0.5, uGlassR) - sdRR(q - vec2(0.0, 1e-3), uGlass*0.5, uGlassR));
  outward = normalize(gq + 1e-7);
  // tangent frame of the glass in world (from the model matrix columns via derivatives)
  vec3 dpx = dFdx(vWorld), dpy = dFdy(vWorld);
  vec2 dux = dFdx(vUv), duy = dFdy(vUv);
  float det = dux.x*duy.y - dux.y*duy.x;
  vec3 Tu = normalize((dpx*duy.y - dpy*dux.y) / (det + 1e-12));
  vec3 Tv = normalize(cross(N, Tu));
  vec3 Nn = normalize(N + (Tu*outward.x + Tv*outward.y) * e * 1.6);
  // smudges perturb and haze the reflection
  float sm = smudge(vUv) * uSmudge;
  vec3 R = reflect(-V, Nn);
  float ndv = clamp(dot(Nn, V), 0.0, 1.0);
  float F = 0.04 + 0.96*pow(max(1.0 - ndv, 0.0), 5.0);
  // the light cards (PHONE_LOOK): a faint soft gradient on the flat face, the full lights on the curved edge
  vec3 env = roomEnv(R) + cardsEnv(R) * mix(${PHONE_LOOK.glass.sheen.toFixed(3)}, ${PHONE_LOOK.glass.edge.toFixed(3)}, e) * uRoom;
  // the edge highlight: a thin bright line where the curve catches the window and ceiling
  float rim = e * (1.0 - e) * 4.0;
  vec3 hi = (vec3(0.035, 0.035, 0.042) + uRoomTint*0.012) * rim * uRoom * ${PHONE_LOOK.glass.rim.toFixed(3)};
  // hairline scratch: a long faint arc
  float sc = abs(q.y - 0.18 - 0.35*q.x - 0.4*q.x*q.x);
  float scratch = smoothstep(0.0012, 0.0, sc) * step(-0.26, q.x) * step(q.x, 0.12);
  // dust: sparse bright motes
  vec2 dq = vUv * vec2(90.0, 180.0);
  float dh = hash12(floor(dq));
  float dust = step(0.993, dh) * smoothstep(0.35, 0.0, length(fract(dq) - 0.5));
  // smudge and dust catch light: the display's own glow and the room's
  float lum = dot(col, vec3(0.3, 0.5, 0.2)) * uBright * uOn;
  vec3 scatter = (vec3(0.02, 0.018, 0.026)*uRoom + col * 0.08 * uOn) * (sm * ${SMUDGE.scatter.toFixed(3)} + dust * 1.5 + scratch * 0.8);
  // THE TOUCH: the thumb's shade on the screen and its reflection in the glass
  float tShade = 0.0, tMir = 0.0; vec3 tCol = vec3(0.0);
  if(uTouch > 0.0){
    vec3 ax = uCapB - uCapA;
    float sg = clamp(dot(vWorld - uCapA, ax) / dot(ax, ax), 0.0, 1.0);
    float gap = length(vWorld - (uCapA + ax*sg)) - uCapR;   // from this point of the glass to the skin
    tShade = uTouch * ${TOUCH.shade.amt.toFixed(3)} * (1.0 - smoothstep(0.0, ${TOUCH.shade.reach.toFixed(4)}, gap));
    vec3 Rf = reflect(-V, N);
    vec2 ts = raySeg(vWorld, Rf, uCapA, uCapB);
    vec3 onAx = mix(uCapA, uCapB, ts.y);
    float dr = length(vWorld + Rf*ts.x - onAx);
    float soft = ${TOUCH.mirror.soft.toFixed(4)} + ts.x * ${TOUCH.mirror.blur.toFixed(3)};
    float hgt = max(dot(onAx - vWorld, N) - uCapR, 0.0);     // the skin's height over the glass there
    float lit = 1.0 / (1.0 + pow(hgt / ${TOUCH.mirror.fall.toFixed(4)}, 2.0));
    tMir = uTouch * (1.0 - smoothstep(uCapR - soft, uCapR + soft, dr)) * step(0.0, dot(onAx - vWorld, N));
    tCol = uTouchSkin * lit * ${TOUCH.mirror.amt.toFixed(3)};
  }
  vec3 refl = mix(env, tCol, tMir) * F * (1.0 - 0.5*sm) + hi + scatter * (1.0 - tShade);
  // outside the display: the black border under the glass
  vec3 o = disp * (1.0 - tShade) + refl;
  // outside the glass shape: transparent (the body shows)
  float inGlass = clamp(0.5 - dGlass / max(fwidth(dGlass), 1e-6), 0.0, 1.0);
  if(inGlass <= 0.0) discard;
  gl_FragColor = vec4(o, 1.0);
}
`;

/** the skin's colour in the glass's reflection (linear; the hand's own, GRIP.skin) */
const TOUCH_SKIN = new THREE.Color(0xc99a82);

// ------------------------------------------------------------------ the room
const SHEET_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }
`;

/** soft folds for the sheets (deterministic, setup only) */
function sheetHeight(x: number, z: number) {
  const f1 = Math.sin(x * 0.55 + Math.sin(z * 0.21) * 1.7) * 0.22;
  const f2 = Math.sin(z * 0.9 + x * 0.28 + Math.sin(x * 0.4) * 2.0) * 0.12;
  const f3 = Math.sin((x * 0.8 - z * 0.6) * 1.3 + 1.7) * 0.05;
  const ridge = Math.exp(-Math.pow((x * 0.35 + z * 0.9 + 3.0) / 1.4, 2)) * 0.5;
  return f1 + f2 + f3 + ridge;
}

export class MnPhone {
  readonly group = new THREE.Group();
  /** the phone body (posed by update) */
  readonly phone = new THREE.Group();
  readonly screen: PhoneScreen;
  readonly hand: MnHand | null;
  readonly room = new THREE.Group();
  /** the room's window wall, sky, curtain and city bokeh (state.roomWindow) */
  private winSet = new THREE.Group();
  readonly glassMat: THREE.ShaderMaterial;
  /** the screen as an area light (its average colour): bounded near the glass, so a thumb on it is lit, never blown out */
  readonly screenLight: THREE.RectAreaLight;
  readonly leakLight: THREE.PointLight;
  readonly lampLight: THREE.PointLight;
  readonly windowLight: THREE.DirectionalLight;
  readonly bokeh: THREE.Points;
  /** the camera-facing bokeh behind the phone (state.backdrop) */
  readonly backBokeh: THREE.Points;
  private backAmt = 0;
  /** the materials that reflect the light cards, each with its own gain (PHONE_LOOK; dimmed with the room in update) */
  private envMats: { m: THREE.MeshPhysicalMaterial; k: number }[] = [];
  /** the sheet's relief amount (PhoneState.sheet) */
  private sheetAmt = { value: 1 };
  private bokehMat: THREE.ShaderMaterial;
  private avgCv: HTMLCanvasElement;
  private state: Required<Omit<PhoneState, 'pose' | 'thumb' | 'rest' | 'backdrop' | 'roomWindow' | 'sheet'>> & { thumb: ThumbState | null } = { flip: 0, on: 1, bright: 1, taps: [], hand: 1, room: 1, lamp: 0, shake: 0.006, thumb: null };
  private glassZ = PHONE.d / 2 + 0.0005;
  /** the phone's pose without the handheld drift and the haptic buzz (the rest* anchors): a camera framed on it
   *  stays still while the phone floats and buzzes inside the frame */
  private restM = new THREE.Matrix4();
  private restQ = new THREE.Quaternion();

  private constructor(readonly cin: Cinema, o: { room: boolean; hand: MnHand | null; density: number }) {
    const [W, H] = [Math.round(PHONE.px[0] * o.density), Math.round(PHONE.px[1] * o.density)];
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = cin.renderer.capabilities.getMaxAnisotropy();
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    this.screen = { canvas, ctx, texture, W, H, ptW: UI.w, ptH: UI.h, scale: W / UI.w, draw: null, avg: new THREE.Color(0, 0, 0) };
    this.avgCv = document.createElement('canvas');
    this.avgCv.width = 4;
    this.avgCv.height = 8;

    // ---- the body: an extruded rounded rect with rounded sides (the band)
    const bevel = BAND_BEVEL;
    const body = new THREE.ExtrudeGeometry(roundedRectShape(PHONE.w - bevel * 2, PHONE.h - bevel * 2, PHONE.corner - bevel), {
      depth: PHONE.d - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 8,
      curveSegments: 24,
    });
    body.translate(0, 0, -(PHONE.d - bevel * 2) / 2);
    body.computeVertexNormals();
    // the product look (PHONE_LOOK): the metal and glass reflect the film's light cards
    const LK = PHONE_LOOK;
    const env = phoneEnv(cin);
    const lit = <T extends THREE.MeshPhysicalMaterial>(m: T, k: number) => {
      m.envMap = env;
      m.envMapIntensity = k;
      this.envMats.push({ m, k });
      return m;
    };
    const band = lit(new THREE.MeshPhysicalMaterial({ color: lin(LK.band.color), metalness: 1, roughness: LK.band.blast }), LK.band.env);
    bandFinish(band);
    const back = lit(new THREE.MeshPhysicalMaterial({ color: lin(LK.back.color), metalness: 0.1, roughness: LK.back.rough, clearcoat: 1, clearcoatRoughness: LK.back.coat }), LK.back.env);
    const bodyMesh = new THREE.Mesh(body, [back, band]);
    this.phone.add(bodyMesh);
    // the black front under the glass (the body's front cap is back-glass material; cover it)
    const front = new THREE.Mesh(roundedRectGeo(PHONE.w - 0.012, PHONE.h - 0.012, PHONE.corner - 0.006), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    front.position.z = PHONE.d / 2 + 0.0001;
    this.phone.add(front);
    // ---- the glass + display
    const gw = PHONE.w - 0.02;
    const gh = PHONE.h - 0.02;
    this.glassMat = new THREE.ShaderMaterial({
      vertexShader: GLASS_VERT,
      fragmentShader: GLASS_FRAG,
      uniforms: {
        tScreen: { value: texture },
        uTex: { value: new THREE.Vector2(W, H) },
        uGlass: { value: new THREE.Vector2(gw, gh) },
        uDisp: { value: new THREE.Vector2(PHONE.screenW, PHONE.screenH) },
        uDispR: { value: PHONE.screenCorner },
        uGlassR: { value: PHONE.corner - 0.01 },
        uOn: { value: 1 },
        uBright: { value: 1 },
        uTime: { value: 0 },
        uGain: { value: 1.35 },
        uWin: { value: lin(MN.amber) },
        uWin2: { value: lin(MN.teal) },
        uRoomTint: { value: lin(MN.lilac) },
        uSmudge: { value: 1 },
        uRoom: { value: 1 },
        uCapA: { value: new THREE.Vector3() },
        uCapB: { value: new THREE.Vector3(0, 1, 0) },
        uCapR: { value: 0.08 },
        uTouch: { value: 0 },
        uTouchSkin: { value: new THREE.Color(0, 0, 0) },
      },
      extensions: { derivatives: true } as never,
    });
    const glass = new THREE.Mesh(roundedRectGeo(gw, gh, PHONE.corner - 0.01, 32), this.glassMat);
    glass.position.z = this.glassZ;
    this.phone.add(glass);
    // ---- buttons (right: power; left: two volume keys)
    const btnMat = glintCapped(lit(new THREE.MeshPhysicalMaterial({ color: lin(LK.band.color), metalness: 1, roughness: LK.band.polish + 0.08 }), LK.band.env));
    const btn = (len: number, y: number, side: number) => {
      const g = new THREE.CapsuleGeometry(0.009, len, 4, 12);
      const m = new THREE.Mesh(g, btnMat);
      m.position.set(side * (PHONE.w / 2 + 0.002), y, 0);
      m.scale.set(0.6, 1, 1.4);
      this.phone.add(m);
    };
    btn(0.13, 0.28, 1);
    btn(0.085, 0.36, -1);
    btn(0.085, 0.22, -1);
    // ---- the camera bump (back, top-left as seen from the back = top-right in local x>0)
    const bump = new THREE.ExtrudeGeometry(roundedRectShape(0.27, 0.27, 0.06), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 4, curveSegments: 16 });
    // the plateau: glossy glass (the back is frosted) inside a polished rim
    const bumpTop = lit(new THREE.MeshPhysicalMaterial({ color: lin(LK.bump.color), metalness: 0.1, roughness: LK.bump.rough, clearcoat: 1, clearcoatRoughness: 0.04 }), LK.bump.env);
    const polished = glintCapped(lit(new THREE.MeshPhysicalMaterial({ color: lin(LK.band.color), metalness: 1, roughness: LK.band.polish }), LK.band.env));
    const bumpMesh = new THREE.Mesh(bump, [bumpTop, polished]);
    bumpMesh.rotation.y = Math.PI;
    bumpMesh.position.set(PHONE.w / 2 - 0.035 - 0.135, PHONE.h / 2 - 0.035 - 0.135, -PHONE.d / 2 + 0.002);
    this.phone.add(bumpMesh);
    // the lenses: a coated dome of black glass (the coating tints what it reflects) in a polished collar
    const lensGlass = lit(new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0, roughness: 0.03, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [LK.lens.coat, LK.lens.coat] }), LK.lens.env);
    const ring = polished;
    const lensR = 0.031;
    const domeA = Math.asin(lensR / LK.lens.dome);
    const dome = new THREE.SphereGeometry(LK.lens.dome, 32, 8, 0, Math.PI * 2, 0, domeA);
    // the cap's pole on -z (out of the back), its rim in the z = 0 plane
    dome.rotateX(-Math.PI / 2);
    dome.translate(0, 0, LK.lens.dome * Math.cos(domeA));
    for (const [lx, ly] of [
      [0.055, 0.055],
      [-0.055, 0.055],
      [0.055, -0.055],
    ]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.014, 32), ring);
      r.rotation.x = Math.PI / 2;
      r.position.set(bumpMesh.position.x + lx, bumpMesh.position.y + ly, -PHONE.d / 2 - 0.02);
      this.phone.add(r);
      const l = new THREE.Mesh(dome, lensGlass);
      l.position.set(r.position.x, r.position.y, -PHONE.d / 2 - 0.0272);
      this.phone.add(l);
    }
    // the flash (the fourth corner) and the microphone beside it
    const flash = new THREE.Mesh(new THREE.CircleGeometry(0.022, 32), lit(new THREE.MeshPhysicalMaterial({ color: lin('#8F8A78'), metalness: 0, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 }), LK.bump.env));
    flash.rotation.y = Math.PI;
    flash.position.set(bumpMesh.position.x - 0.055, bumpMesh.position.y - 0.055, -PHONE.d / 2 - 0.0145);
    this.phone.add(flash);
    const mic = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    mic.rotation.y = Math.PI;
    mic.position.set(bumpMesh.position.x, bumpMesh.position.y, -PHONE.d / 2 - 0.0146);
    this.phone.add(mic);
    this.group.add(this.phone);

    // ---- lights: the screen's light (its average colour), the leak when face-down, a lamp, the window's cool spill
    this.screenLight = new THREE.RectAreaLight(0xffffff, 0, PHONE.screenW, PHONE.screenH);
    // a RectAreaLight emits toward its local -Z: turn it to face out of the glass
    this.screenLight.position.set(0, 0, this.glassZ + 0.003);
    this.screenLight.rotation.y = Math.PI;
    this.phone.add(this.screenLight);
    this.leakLight = new THREE.PointLight(0xffffff, 0, 6, 2);
    this.group.add(this.leakLight);
    this.lampLight = new THREE.PointLight(lin(MN.amber), 0, 40, 2);
    this.lampLight.position.set(-11, 6, -10);
    this.group.add(this.lampLight);
    this.windowLight = new THREE.DirectionalLight(lin(MN.teal), 0.0);
    this.windowLight.position.set(8, 10, -30);
    this.group.add(this.windowLight);

    // ---- the room
    this.room.add(this.winSet);
    if (o.room) this.buildRoom();
    this.room.visible = o.room;
    this.group.add(this.room);
    // the city through the window: self-defocusing bokeh points
    const N = 900;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const col = new Float32Array(N * 3);
    const amber = lin(MN.amber);
    const teal = lin(MN.teal);
    const white = new THREE.Color(1, 0.92, 0.8);
    for (let i = 0; i < N; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      // buildings: rows of windows at various depths, framed by the window opening
      const z = -60 - h(1) * 220;
      const spread = (-z / 30) * 1.0;
      pos[i * 3] = 8 + (h(2) - 0.5) * 12 * spread;
      pos[i * 3 + 1] = 4 + h(3) * 13 * spread * 0.55 - spread * 1.5;
      pos[i * 3 + 2] = z;
      seed[i] = h(4);
      const cpick = h(5);
      const c = cpick < 0.62 ? amber : cpick < 0.85 ? teal : white;
      col.set([c.r, c.g, c.b], i * 3);
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    bg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    bg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.bokehMat = new THREE.ShaderMaterial({
      uniforms: { ...cin.lensUniforms, uTime: { value: 0 }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; attribute vec3 color; uniform float uTime, uFocus, uCoC, uPxH;
        uniform mat4 uBaseView, uBaseProj; varying float vA; varying float vSoft; varying vec3 vCol;
        void main(){
          vec4 mv = uBaseView * modelMatrix * vec4(position, 1.0);
          gl_Position = uBaseProj * mv;
          float z = max(0.2, -mv.z);
          float core = (0.7 + 1.2*seed) * uPxH * 0.012 / z;
          float coc = uCoC * abs(1.0/z - 1.0/uFocus);
          float size = max(core, coc);
          gl_PointSize = clamp(size, 1.0, 260.0);
          float tw = 0.75 + 0.25*sin(uTime*(0.5 + seed*1.5) + seed*40.0);
          vA = (0.35 + 0.65*fract(seed*7.3)) * clamp((core*core)/(size*size), 0.07, 1.0) * tw;
          vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
          vCol = color;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAmt; varying float vA; varying float vSoft; varying vec3 vCol;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float r = length(c)*2.0; if(r > 1.0) discard;
          float fall = mix(1.0 - r*r, 0.8 + 0.2*smoothstep(0.6, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
          gl_FragColor = vec4(vCol * vA * uAmt * fall * 3.0, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.bokeh = new THREE.Points(bg, this.bokehMat);
    this.bokeh.frustumCulled = false;
    this.winSet.add(this.bokeh);
    // the camera-facing backdrop bokeh (a disc of soft lights in its own plane, placed behind the phone at render time)
    {
      const NB = 70;
      const bp = new Float32Array(NB * 3);
      const bs = new Float32Array(NB);
      const bc = new Float32Array(NB * 3);
      const lilac = lin(MN.lilac);
      for (let i = 0; i < NB; i++) {
        const h = (k: number) => {
          const x = Math.sin((i + 7) * 91.345 + k * 47.853) * 24634.6345;
          return x - Math.floor(x);
        };
        const a = h(1) * Math.PI * 2;
        const r = Math.sqrt(h(2));
        bp.set([Math.cos(a) * r * 1.6, Math.sin(a) * r * 1.0 - 0.15, 0], i * 3);
        bs[i] = h(3);
        const p = h(4);
        const c = p < 0.5 ? amber : p < 0.75 ? teal : p < 0.9 ? lilac : white;
        bc.set([c.r, c.g, c.b], i * 3);
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.BufferAttribute(bp, 3));
      g2.setAttribute('seed', new THREE.BufferAttribute(bs, 1));
      g2.setAttribute('color', new THREE.BufferAttribute(bc, 3));
      const m2 = this.bokehMat.clone();
      m2.uniforms = { ...cin.lensUniforms, uTime: { value: 0 }, uAmt: { value: 0 } };
      // big soft discs keep more of their light (a backdrop, not a physical light count)
      m2.vertexShader = m2.vertexShader.replace('clamp((core*core)/(size*size), 0.02, 1.0)', 'clamp((core*core)/(size*size), 0.22, 1.0)').replace('uPxH * 0.012 / z', 'uPxH * 0.05 / z');
      this.backBokeh = new THREE.Points(g2, m2);
      this.backBokeh.frustumCulled = false;
      this.backBokeh.matrixAutoUpdate = false;
      const inv = new THREE.Matrix4();
      const camPos = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      const dir = new THREE.Vector3();
      const q = new THREE.Quaternion();
      this.backBokeh.onBeforeRender = () => {
        inv.copy(cin.lensUniforms.uBaseView.value).invert();
        camPos.setFromMatrixPosition(inv);
        this.phone.getWorldPosition(ctr);
        dir.copy(ctr).sub(camPos);
        const dist = dir.length();
        dir.normalize();
        const D = 25;
        const pos = ctr.clone().addScaledVector(dir, D);
        q.setFromRotationMatrix(new THREE.Matrix4().lookAt(camPos, pos, new THREE.Vector3(0, 1, 0)));
        const sc = (D + dist) * 0.55;
        this.backBokeh.matrixWorld.compose(pos, q, new THREE.Vector3(sc, sc, sc));
        (this.backBokeh.material as THREE.ShaderMaterial).uniforms.uAmt.value = this.backAmt;
      };
      this.group.add(this.backBokeh);
    }
    this.hand = o.hand;
    if (this.hand) this.group.add(this.hand.group);
  }

  static async create(cin: Cinema, o: { room?: boolean; hand?: boolean; density?: number } = {}) {
    await loadUIFonts();
    RectAreaLightUniformsLib.init();
    initOrb(cin);
    const hand = o.hand === false ? null : await MnHand.create(cin);
    return new MnPhone(cin, { room: o.room ?? true, hand, density: o.density ?? 1 });
  }

  private buildRoom() {
    // the sheets: a big folded plane
    const g = new THREE.PlaneGeometry(40, 34, 220, 190);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -6);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      // flatten near the phone's resting spot so it lies flat
      const flat = smooth(Math.hypot(x / 2.2, z / 2.8) - 0.6);
      // (pressed flat where the phone rests, at the height of its underside: it sat 3 mm above the sheet)
      p.setY(i, sheetHeight(x, z) * flat + lerpN(SHEET.rest, -0.02, flat));
    }
    g.computeVertexNormals();
    const sheets = new THREE.MeshPhysicalMaterial({ color: lin(MN.sheets), roughness: 0.92, sheen: 0.6, sheenRoughness: 0.5, sheenColor: lin('#5A5370'), envMap: this.cin.envMap, envMapIntensity: 0.012 });
    sheets.onBeforeCompile = (sh) => {
      // the fabric's relief in the shading (SHEET): soft folds, creases, creases pulled from the phone; the slub
      sh.uniforms.uSheetAmt = this.sheetAmt;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSheetP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSheetP = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSheetP;
          uniform float uSheetAmt;
          float shH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float shN(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
            return mix(mix(shH(i), shH(i+vec2(1,0)), u.x), mix(shH(i+vec2(0,1)), shH(i+vec2(1,1)), u.x), u.y); }
          // the relief's height (world units) at p (the sheet's plane, x z)
          float sheetRelief(vec2 p, out float slub){
            // under the phone the sheet is pressed smooth; the folds grow out from its footprint
            float r = length(p * vec2(1.0 / 0.55, 1.0 / 0.95));
            float free_ = smoothstep(${SHEET.free[0].toFixed(2)}, ${SHEET.free[1].toFixed(2)}, r);
            // broad soft folds, stretched along the bed
            vec2 q = p / ${SHEET.scale[0].toFixed(3)};
            float f1 = shN(q * vec2(1.0, 0.28) + vec2(3.1, 7.7));
            float f2 = shN(q * vec2(0.55, 1.1) * 1.9 + vec2(8.3, 1.2));
            float w = ${SHEET.fold.toFixed(4)} * (0.65 * f1 * f1 * (3.0 - 2.0 * f1) + 0.35 * f2) * free_;
            // thin sharp creases where the fabric buckles
            float c = 1.0 - abs(2.0 * shN(p / ${SHEET.scale[1].toFixed(3)} * vec2(0.45, 1.0) + vec2(1.3, 2.9)) - 1.0);
            w += ${SHEET.crease.toFixed(4)} * pow(c, 4.0) * free_;
            // a few long creases pulled out from the phone (radial, fading with distance)
            float ang = atan(p.y, p.x);
            float rays = pow(abs(sin(ang * 3.0 + 0.6 * shN(p * 1.3))), 18.0);
            w += ${SHEET.pull.toFixed(4)} * rays * smoothstep(1.0, 1.8, r) * exp(-r / 3.5);
            slub = shN(p * 9.0) - 0.5;
            return w * uSheetAmt;
          }
          vec3 sheetBump(vec3 n, vec3 pos, float h){
            vec3 dpx = dFdx(pos), dpy = dFdy(pos); float hx = dFdx(h), hy = dFdy(h);
            vec3 r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
            vec3 gr = sign(det) * (hx * r1 + hy * r2);
            return abs(det) < 1e-14 ? n : normalize(abs(det) * n - gr);
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          float shSlub;
          float shRel = sheetRelief(vSheetP.xz, shSlub);
          normal = sheetBump(normal, -vViewPosition, shRel);`,
        )
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float sl; sheetRelief(vSheetP.xz, sl); diffuseColor.rgb *= 1.0 + ${SHEET.slub.toFixed(3)} * sl; }`);
    };
    sheets.customProgramCacheKey = () => 'mn-sheet-4';
    const sheetMesh = new THREE.Mesh(g, sheets);
    this.room.add(sheetMesh);
    // the pillow: a soft squashed lozenge behind
    const pg = new THREE.SphereGeometry(1, 64, 32);
    const pp = pg.getAttribute('position');
    for (let i = 0; i < pp.count; i++) {
      let x = pp.getX(i);
      let y = pp.getY(i);
      let z = pp.getZ(i);
      const sq = 1 - 0.18 * Math.pow(Math.abs(x), 6);
      y *= sq;
      z *= sq;
      x *= 1 + 0.04 * Math.sin(z * 6);
      pp.setXYZ(i, x * 7.2, y * 1.6, z * 3.6);
    }
    pg.computeVertexNormals();
    const pillow = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ color: lin('#1E1B28'), roughness: 0.95, sheen: 0.5, sheenColor: lin('#4E4766'), envMap: this.cin.envMap, envMapIntensity: 0.01 }));
    pillow.position.set(-1.5, 1.1, -13);
    pillow.rotation.y = 0.12;
    this.room.add(pillow);
    // the wall with the window opening, and the frame
    const wallMat = new THREE.MeshStandardMaterial({ color: lin('#121019'), roughness: 0.95, envMap: this.cin.envMap, envMapIntensity: 0.01 });
    const wallShape = new THREE.Shape();
    wallShape.moveTo(-40, -10);
    wallShape.lineTo(40, -10);
    wallShape.lineTo(40, 40);
    wallShape.lineTo(-40, 40);
    wallShape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(2, 5);
    hole.lineTo(16, 5);
    hole.lineTo(16, 22);
    hole.lineTo(2, 22);
    hole.closePath();
    wallShape.holes.push(hole);
    const wall = new THREE.Mesh(new THREE.ShapeGeometry(wallShape), wallMat);
    wall.position.z = -30;
    this.winSet.add(wall);
    const frameMat = new THREE.MeshStandardMaterial({ color: lin('#1A1722'), roughness: 0.7, envMap: this.cin.envMap, envMapIntensity: 0.02 });
    const bar = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), frameMat);
      m.position.set(x, y, -29.8);
      this.winSet.add(m);
    };
    bar(14.6, 0.5, 9, 5);
    bar(14.6, 0.5, 9, 22);
    bar(0.5, 17.4, 2, 13.5);
    bar(0.5, 17.4, 16, 13.5);
    bar(0.3, 17, 9, 13.5);
    bar(14, 0.3, 9, 13.5);
    // the night sky over the city, behind the window: deep violet, the city's amber-teal haze low down
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { uAmber: { value: lin(MN.amber) }, uTeal: { value: lin(MN.teal) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uAmber, uTeal; varying vec2 vUv;
        void main(){
          float y = vUv.y;
          vec3 c = mix(vec3(0.010, 0.010, 0.022), vec3(0.003, 0.003, 0.008), smoothstep(0.25, 0.9, y));
          c += uAmber * 0.035 * exp(-pow((y - 0.18) / 0.10, 2.0));
          c += uTeal * 0.02 * exp(-pow((y - 0.26) / 0.12, 2.0)) * (0.6 + 0.4 * sin(vUv.x * 9.0));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), skyMat);
    sky.position.set(9, 12, -58);
    this.winSet.add(sky);
    // a curtain edge (a soft dark drape at the window's left)
    const cg = new THREE.PlaneGeometry(4, 22, 40, 1);
    const cp = cg.getAttribute('position');
    for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 3.2) * 0.35);
    cg.computeVertexNormals();
    const curtain = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: lin('#0E0C14'), roughness: 1, side: THREE.DoubleSide, envMap: this.cin.envMap, envMapIntensity: 0.005 }));
    curtain.position.set(2.6, 13, -29);
    this.winSet.add(curtain);
    // the bedside table and the lamp (off): silhouettes catching a little light
    const wood = new THREE.MeshStandardMaterial({ color: lin('#17131A'), roughness: 0.6, envMap: this.cin.envMap, envMapIntensity: 0.02 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 4.5), wood);
    table.position.set(-13, 0, -12);
    // (they go with the 3D window set: in the shots that use NightWindow, whose room has its own furniture, this table
    // and lamp stood in the window's lights as a black cut-out)
    this.winSet.add(table);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 0.4, 32), wood);
    lampBase.position.set(-13, 3.2, -12.5);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 12), wood);
    stem.position.set(-13, 5, -12.5);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 2.2, 40, 1, true), new THREE.MeshStandardMaterial({ color: lin('#2A2430'), roughness: 0.9, side: THREE.DoubleSide, envMap: this.cin.envMap, envMapIntensity: 0.01 }));
    shade.position.set(-13, 7.3, -12.5);
    this.winSet.add(lampBase, stem, shade);
  }

  // ------------------------------------------------------------------ per frame
  /** run the screen's draw hook for frame time t and upload the texture (call from section.prepare) */
  prepare(t: number) {
    const s = this.screen;
    const c = s.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000';
    c.fillRect(0, 0, s.W, s.H);
    c.setTransform(s.scale, 0, 0, s.scale, 0, 0);
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    if (s.draw) {
      c.save();
      s.draw(c, t);
      c.restore();
    }
    s.texture.needsUpdate = true;
    // the screen's average colour (it lights the hand and the room)
    const a = this.avgCv.getContext('2d', { willReadFrequently: true })!;
    a.drawImage(s.canvas, 0, 0, 4, 8);
    const d = a.getImageData(0, 0, 4, 8).data;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += Math.pow(d[i] / 255, 2.2);
      g += Math.pow(d[i + 1] / 255, 2.2);
      b += Math.pow(d[i + 2] / 255, 2.2);
    }
    const n = d.length / 4;
    s.avg.setRGB(r / n, g / n, b / n);
  }

  /** the default poses (world) */
  poseOf(name: PoseName, out = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }) {
    if (name === 'held') {
      // held above the bed, tilted toward you (you lie on your back to the +z side)
      out.pos.set(0.2, 3.2, 3.2);
      out.quat.setFromEuler(new THREE.Euler(-0.95, 0.12, 0.05, 'YXZ'));
    } else if (name === 'lying') {
      // you lie in bed and hold it up in front of your face: the screen faces you (+z), the window is behind it
      out.pos.set(0.4, 3.6, 3.0);
      out.quat.setFromEuler(new THREE.Euler(0.12, 0.16, 0.05, 'YXZ'));
    } else if (name === 'sheets') {
      out.pos.set(0, PHONE.d / 2 + 0.01, 0);
      out.quat.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.35, 'YXZ'));
    } else {
      out.pos.set(0, PHONE.d / 2 + 0.01, 0);
      out.quat.setFromEuler(new THREE.Euler(Math.PI / 2, 0, -0.35, 'YXZ'));
    }
    return out;
  }

  /** pose everything for sub-frame time t (call from section.update) */
  update(t: number, st: PhoneState = {}) {
    const S = this.state;
    const poseName = typeof st.pose === 'string' ? st.pose : st.pose ? null : 'held';
    S.flip = st.flip ?? 0;
    S.on = st.on ?? 1;
    S.bright = st.bright ?? 1;
    S.taps = st.taps ?? [];
    S.room = st.room ?? 1;
    this.sheetAmt.value = st.sheet ?? 1;
    S.lamp = st.lamp ?? 0;
    S.shake = st.shake ?? 0.006;
    S.thumb = st.thumb ?? null;
    S.hand = st.hand ?? (poseName === 'held' || poseName === 'lying' ? 1 : 0);
    const custom = typeof st.pose === 'object' ? st.pose : null;
    const P = custom ? { pos: new THREE.Vector3(custom.pos.x, custom.pos.y, custom.pos.z), quat: custom.quat.clone() } : this.poseOf(poseName ?? 'held');
    // handheld drift + haptic micro-shake
    const hold = poseName === 'held' || poseName === 'lying' || (!poseName && S.hand > 0) ? 1 : 0;
    const dr = S.shake * hold;
    const off = new THREE.Vector3(Math.sin(t * 0.9) * dr + Math.sin(t * 2.3 + 1.2) * dr * 0.4, Math.sin(t * 0.7 + 2.0) * dr + Math.sin(t * 1.9) * dr * 0.3, Math.sin(t * 1.1 + 0.6) * dr * 0.5);
    let hap = 0;
    for (const tt of S.taps) {
      const u = t - tt;
      if (u >= 0 && u < 0.25) hap += Math.sin(u * 2 * Math.PI * 38) * Math.exp(-u / 0.045) * 0.0035;
    }
    const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), S.flip * Math.PI);
    const rotWobble = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 0.8 + 0.4) * 0.012 * hold, Math.sin(t * 0.6 + 1.3) * 0.015 * hold, hap * 2));
    this.phone.position.copy(P.pos).add(off);
    this.phone.quaternion.copy(P.quat).multiply(rotWobble).multiply(qx);
    this.phone.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(this.phone.quaternion), hap);
    this.phone.updateMatrixWorld(true);
    this.restQ.copy(P.quat).multiply(qx);
    this.restM.compose(P.pos, this.restQ, new THREE.Vector3(1, 1, 1));
    if (this.phone.parent) this.restM.premultiply(this.phone.parent.matrixWorld);
    // the display
    const u = this.glassMat.uniforms;
    u.uOn.value = S.on;
    u.uBright.value = S.bright;
    u.uTime.value = t;
    u.uRoom.value = S.room;
    const cardsOn = PHONE_LOOK.dark + (1 - PHONE_LOOK.dark) * S.room;
    for (const e of this.envMats) e.m.envMapIntensity = e.k * cardsOn;
    // lights from the screen
    const lum = S.on * S.bright;
    const avg = this.screen.avg;
    const glow = new THREE.Color(avg.r + 0.004, avg.g + 0.004, avg.b + 0.006);
    const avgL = avg.r * 0.3 + avg.g * 0.5 + avg.b * 0.2;
    // radiance = the display's own (its average × the display gain), times SCREEN_SPILL
    this.screenLight.color.copy(glow);
    this.screenLight.intensity = lum * this.glassMat.uniforms.uGain.value * SCREEN_SPILL;
    // face-down: the light leaks out round the edges onto the sheets
    const down = new THREE.Vector3(0, 0, 1).applyQuaternion(this.phone.quaternion).y < -0.5 ? 1 : 0;
    this.leakLight.position.copy(this.phone.position).add(new THREE.Vector3(0, -0.02, 0));
    this.leakLight.color.copy(glow).multiplyScalar(1 / Math.max(0.02, Math.max(glow.r, glow.g, glow.b)));
    this.leakLight.intensity = down * lum * (1.0 + 10 * avgL);
    this.lampLight.intensity = S.lamp * 120;
    this.windowLight.intensity = 0.16 * S.room;
    this.room.visible = S.room > 0.001;
    this.winSet.visible = st.roomWindow ?? true;
    this.bokehMat.uniforms.uTime.value = t;
    this.bokehMat.uniforms.uAmt.value = S.room;
    this.backAmt = (st.backdrop ?? 0) * 0.55;
    (this.backBokeh.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
    this.backBokeh.visible = this.backAmt > 0.001;
    // the hand
    if (this.hand) {
      this.hand.group.visible = S.hand > 0.001;
      if (this.hand.group.visible) this.hand.update(t, this, S.thumb, S.hand, glow, lum, st.rest);
      // THE TOUCH: the thumb's end bone for the glass's shade and reflection
      const on = TOUCH.on && this.hand.group.visible;
      u.uTouch.value = on ? S.hand : 0;
      if (on) {
        u.uCapA.value.copy(this.hand.touch.a);
        u.uCapB.value.copy(this.hand.touch.b);
        u.uCapR.value = this.hand.touch.r;
        const pk = Math.max(1e-4, glow.r, glow.g, glow.b);
        const sk = TOUCH_SKIN;
        (u.uTouchSkin.value as THREE.Color).setRGB((sk.r * glow.r) / pk, (sk.g * glow.g) / pk, (sk.b * glow.b) / pk).multiplyScalar(TOUCH.mirror.lit * lum);
      }
    } else u.uTouch.value = 0;
  }

  // ------------------------------------------------------------------ anchors
  /** world point on the glass at screen uv (u right, v down; 0..1 over the display) */
  screenPoint(u: number, v: number, out = new THREE.Vector3()) {
    out.set((u - 0.5) * PHONE.screenW, (0.5 - v) * PHONE.screenH, this.glassZ);
    return out.applyMatrix4(this.phone.matrixWorld);
  }

  /** world point on the glass at UI point (x, y) */
  ptToWorld(x: number, y: number, out = new THREE.Vector3()) {
    return this.screenPoint(x / UI.w, y / UI.h, out);
  }

  /** the rest* anchors: as screenPoint / ptToWorld / screenNormal / screenUp, on the pose WITHOUT the handheld
   *  drift and the haptic buzz. Frame a camera on these and it holds still while the phone lives in the frame. */
  restPoint(u: number, v: number, out = new THREE.Vector3()) {
    out.set((u - 0.5) * PHONE.screenW, (0.5 - v) * PHONE.screenH, this.glassZ);
    return out.applyMatrix4(this.restM);
  }

  restPtToWorld(x: number, y: number, out = new THREE.Vector3()) {
    return this.restPoint(x / UI.w, y / UI.h, out);
  }

  restNormal(out = new THREE.Vector3()) {
    return out.set(0, 0, 1).applyMatrix4(new THREE.Matrix4().extractRotation(this.restM)).normalize();
  }

  restUp(out = new THREE.Vector3()) {
    return out.set(0, 1, 0).applyMatrix4(new THREE.Matrix4().extractRotation(this.restM)).normalize();
  }

  screenNormal(out = new THREE.Vector3()) {
    return out.set(0, 0, 1).applyQuaternion(this.phone.getWorldQuaternion(new THREE.Quaternion())).normalize();
  }

  screenUp(out = new THREE.Vector3()) {
    return out.set(0, 1, 0).applyQuaternion(this.phone.getWorldQuaternion(new THREE.Quaternion())).normalize();
  }

  screenCorners() {
    return [this.screenPoint(0, 0), this.screenPoint(1, 0), this.screenPoint(1, 1), this.screenPoint(0, 1)];
  }

  /**
   * A named camera framing for the phone's CURRENT pose, without its handheld drift and haptic buzz (call after update()).
   * Returns { pos, target, fov, focus, aperture } for cin.shot().
   */
  framing(name: 'screen' | 'macro' | 'overShoulder' | 'handOnSheets' | 'window' | 'faceDown', o: { fill?: number; u?: number; v?: number; size?: number; fov?: number; portrait?: boolean; aperture?: number } = {}): Framing {
    const portrait = o.portrait ?? this.cin.portrait;
    const aspect = this.cin.W / this.cin.H;
    // framed on the REST pose (no handheld drift, no haptic buzz): the camera holds still and the phone lives in it
    const n = this.restNormal();
    const up = this.restUp();
    if (name === 'screen' || name === 'macro') {
      const u = o.u ?? 0.5;
      const v = o.v ?? 0.5;
      const target = this.restPoint(u, v);
      // visible height in world units
      let visH: number;
      let fov: number;
      let dist: number;
      if (name === 'macro') {
        // a macro lens: a fixed working distance (12 mm, clear of the 5 mm near plane), the fov sets the magnification
        visH = ((o.size ?? 40) / UI.h) * PHONE.screenH;
        dist = 0.12;
        fov = THREE.MathUtils.radToDeg(2 * Math.atan(visH / 2 / dist));
      } else {
        fov = o.fov ?? 28;
        const fill = o.fill ?? 0.9;
        const needH = PHONE.h / fill;
        const needW = PHONE.w / fill / aspect;
        visH = Math.max(needH, needW);
        dist = visH / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2);
      }
      const pos = target.clone().addScaledVector(n, dist);
      // keep the camera's up = the screen's up (cin.shot uses world up; tilt slightly so lookAt is stable)
      pos.addScaledVector(up, -dist * 0.0001);
      return { pos, target, fov, focus: dist, aperture: o.aperture ?? (name === 'macro' ? 0.0004 : 0.004) };
    }
    const c = new THREE.Vector3().setFromMatrixPosition(this.restM);
    if (name === 'overShoulder') {
      const pos = c.clone().add(new THREE.Vector3(1.6, 2.6, 4.6));
      const target = c.clone().add(new THREE.Vector3(-0.1, 0.0, -0.3));
      return { pos, target, fov: o.fov ?? (portrait ? 40 : 30), focus: pos.distanceTo(c), aperture: o.aperture ?? 0.05 };
    }
    if (name === 'handOnSheets') {
      const pos = c.clone().add(new THREE.Vector3(3.4, -1.9, 3.2));
      pos.y = Math.max(0.6, pos.y);
      const target = c.clone().add(new THREE.Vector3(-0.2, -0.4, 0));
      return { pos, target, fov: o.fov ?? (portrait ? 36 : 28), focus: pos.distanceTo(c), aperture: o.aperture ?? 0.06 };
    }
    if (name === 'window') {
      const pos = new THREE.Vector3(-4, 3.2, 8);
      const target = new THREE.Vector3(6, 10, -30);
      return { pos, target, fov: o.fov ?? (portrait ? 46 : 34), focus: pos.distanceTo(c), aperture: o.aperture ?? 0.08 };
    }
    // faceDown: low across the sheets
    const pos = c.clone().add(new THREE.Vector3(2.6, 0.7, 2.4));
    const target = c.clone().add(new THREE.Vector3(0, 0.05, 0));
    return { pos, target, fov: o.fov ?? (portrait ? 34 : 26), focus: pos.distanceTo(target), aperture: o.aperture ?? 0.05 };
  }

  /**
   * A thumb path for a list of taps (UI points), moved like a thumb (the user's rule since No. 02 r2: arcs, a quick
   * departure and a soft arrival, no robotic ramps). Between targets the pad travels on a shallow arc (it pivots
   * from the base of the thumb, so the path bows toward the palm) and rises off the glass mid-way; it arrives over
   * the target just as it drops (accelerating into the glass, as a tap does), touches exactly at the tap's t,
   * holds `hold` s, then lifts off quickly. After the last tap it returns to the rest on the same kind of arc.
   * Constants: THUMB_MOVE.
   */
  tapAt(t: number, taps: { x: number; y: number; t: number; hold?: number; approach?: number; type?: boolean }[], rest: { x: number; y: number; lift?: number } = GRIP.rest, o: { back?: number } = {}): ThumbState {
    if (taps.some((k) => k.type)) return this.typeAt(t, taps, rest, o);
    // a muscle can't change its force within a frame: the path through a low-pass (kit/hand-motion.ts), so no frame's speed
    // jumps at a boundary between the stretches below
    const raw = (s: number) => {
      const r = this.tapRaw(s, taps, rest, o);
      return [r.x, r.y, r.lift];
    };
    const v = bellN(t, raw, THUMB_MOVE.smooth, 7);
    const b = bellN(t, raw, THUMB_MOVE.baseTau, 9);
    return { x: v[0], y: v[1], lift: v[2], base: { x: b[0], y: b[1] } };
  }

  /**
   * A thumb typing, then tapping: from the rest it comes over the first key, dips onto each key on its time (a small soft
   * dip, no higher than THUMB_MOVE.typeHover between keys), carries on to the last tap (not `type`: the chip), drops onto
   * it, holds, and goes back. The path runs through every key's centre on its time, so the tip is over the key on the
   * frame it lights. Pure.
   */
  private typeAt(t: number, taps: { x: number; y: number; t: number; hold?: number; approach?: number; type?: boolean }[], rest: { x: number; y: number; lift?: number }, o: { back?: number }): ThumbState {
    const M = THUMB_MOVE;
    const last = taps.filter((k) => !k.type).sort((a, b) => a.t - b.t)[0];
    const hits = taps.filter((k) => k.type && (!last || k.t < last.t - HIT_CLEAR)).sort((a, b) => a.t - b.t);
    const restLift = rest.lift ?? -2;
    const hold = last?.hold ?? 0.12;
    const t0 = hits[0].t - (hits[0].approach ?? M.typeIn);
    const tEnd = last ? last.t + hold : hits[hits.length - 1].t + 0.08;
    const back = o.back ?? M.back;
    const keys: TrackKey[] = [{ t: t0, v: [rest.x, rest.y], stop: true }];
    // a stop on every key: a thumb presses, then hops (flowing through them, the path overshot between keys far apart)
    for (const h of hits) keys.push({ t: h.t, v: [h.x, h.y], stop: true });
    if (last) {
      keys.push({ t: last.t, v: [last.x, last.y], stop: true });
      keys.push({ t: tEnd, v: [last.x, last.y], stop: true });
    }
    keys.push({ t: tEnd + back, v: [rest.x, rest.y], stop: true });
    const lift = (s: number) => {
      if (s < t0) return restLift;
      // up off the rest to the hover, then back to the rest at the end
      const up = minJerk((s - t0) / Math.max(0.05, hits[0].t - t0));
      const down = minJerk((s - tEnd) / back);
      let h = restLift + (M.typeHover - restLift) * up + (restLift - M.typeHover) * down;
      // the dips onto the keys
      for (const k of hits) {
        const x = Math.abs(s - k.t) / M.typeDip;
        if (x < 1) h *= 1 - Math.cos((x * Math.PI) / 2) ** 2;
      }
      // the drop onto the chip, the hold, the lift off it
      if (last) {
        // (a short hop from the last key: the drop takes the hop's second half, so the thumb still lifts off the glass between them)
        const drop = Math.min(M.drop, 0.5 * (last.t - hits[hits.length - 1].t));
        if (s < last.t) h *= 1 - minJerk(Math.pow(Math.max(0, (s - (last.t - drop)) / drop), 1.3));
        else if (s < tEnd) h = 0;
        else h *= minJerk((s - tEnd) / M.liftOff);
      }
      return h;
    };
    const v = bellN(t, (s) => {
      const p = trackV(s, keys);
      return [p[0], p[1], lift(s)];
    }, M.typeSmooth, 5);
    const b = bellN(t, (s) => trackV(s, keys), M.baseTau, 9);
    return { x: v[0], y: v[1], lift: v[2], base: { x: b[0], y: b[1] } };
  }

  private tapRaw(t: number, taps: { x: number; y: number; t: number; hold?: number; approach?: number }[], rest: { x: number; y: number; lift?: number }, o: { back?: number }): ThumbState {
    const M = { ...THUMB_MOVE, back: o.back ?? THUMB_MOVE.back };
    const restLift = rest.lift ?? -2;
    if (!taps.length) return { x: rest.x, y: rest.y, lift: restLift };
    const sorted = [...taps].sort((a, b) => a.t - b.t);
    // the pad's position on an arc from a to b at progress u (bowing toward the palm: down and left on the screen)
    const arcAt = (ax: number, ay: number, bx: number, by: number, u: number) => {
      const dx = bx - ax;
      const dy = by - ay;
      const d = Math.hypot(dx, dy) || 1;
      let nx = -dy / d;
      let ny = dx / d;
      if (nx * -1 + ny * 1 < 0) {
        nx = -nx;
        ny = -ny;
      }
      const bow = M.arc * d * Math.sin(Math.PI * u);
      return { x: ax + dx * u + nx * bow, y: ay + dy * u + ny * bow };
    };
    let prev = { x: rest.x, y: rest.y, t: -1e9, hold: 0, lift: restLift };
    for (let i = 0; i < sorted.length; i++) {
      const k = sorted[i];
      const hold = k.hold ?? 0.12;
      if (t < k.t + hold) {
        if (t >= k.t) return { x: k.x, y: k.y, lift: 0 };
        // travelling from prev to k: leaves quickly, arrives softly, just as the drop begins
        const tStart = Math.max(prev.t + prev.hold, k.t - (k.approach ?? 0.6));
        const tArrive = k.t - M.drop * 0.55;
        const u = easeIO((t - tStart) / Math.max(0.05, tArrive - tStart), M.leave, M.land);
        const p = arcAt(prev.x, prev.y, k.x, k.y, u);
        // the lift: off the glass (or off the rest) up into the hover, higher mid-way; then the drop into the glass
        const up = easeIO((t - tStart) / M.liftOff, 1.2, 2.2);
        const hover = prev.lift + (M.hover - prev.lift) * up + M.rise * Math.sin(Math.PI * Math.min(1, u));
        // the drop: speed a bell, slowing softly into the glass (a thumb doesn't slam a phone)
        const dv = Math.min(1, Math.max(0, (t - (k.t - M.drop)) / M.drop));
        const lift = hover * (1 - minJerk(Math.pow(dv, 1.3)));
        return { x: p.x, y: p.y, lift };
      }
      prev = { x: k.x, y: k.y, t: k.t, hold, lift: 0 };
    }
    // back to the rest after the last tap, on the same kind of arc, lifting off first
    const tb = prev.t + prev.hold;
    const u = easeIO((t - tb) / M.back, M.leave, M.land);
    const p = arcAt(prev.x, prev.y, rest.x, rest.y, u);
    const lift = restLift * u + M.hover * Math.sin(Math.PI * Math.min(1, u)) * (1 - 0.3 * u);
    return { x: p.x, y: p.y, lift };
  }
}
