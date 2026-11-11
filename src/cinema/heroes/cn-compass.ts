import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addGlass } from './ic-saucer.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { CN } from '../songs/nest/palette.ts';
import { COMPASS } from '../songs/nest/copy.ts';

/**
 * THE MIND-INSTRUMENT (No. 06 "Correct Nest"; builder C). The film's spine:
 * every mind in the sky carries one. A small, real brass navigation
 * instrument, a ship's binnacle crossed with an astrolabe:
 *   - a turned brass plinth and a fork (yoke) holding a gimballed compass
 *     bowl under a glass dome, an ivory compass card engraved with a degree
 *     scale, a compass rose and a little star chart;
 *   - the WANTS needle: black lacquer with luminous paint (the word WANTS and
 *     the arrowhead glow softly), on a jewelled pivot. It points where the
 *     mind is headed;
 *   - the SMART throttle: a brass quadrant on the right with an ivory enamel
 *     face engraved SMART and a scale of luminous pips; a lever with a bone
 *     grip swings UP from 3 o'clock toward 12 as the mind gets smarter, the
 *     pips lighting as it passes;
 *   - an engraved meridian ring arching over the dome, topped by an
 *     astrolabe's throne and shackle ring.
 * Three variants: 'birds' (warm, rose-tinted brass, ember paint, a warm star
 * inlaid on the card), 'alien' (neutral brass, pale moon paint) and 'grown'
 * (the same object built of Cherenkov blue light: the mind grown from numbers,
 * bridge and final chorus only).
 *
 * Engraving is real: black-wax-filled grooves in albedo + bump + roughness, as
 * on old instruments. Glass is additive (addGlass from ic-saucer.ts) so the
 * needle under it stays visible. Pure functions of time; no state between
 * calls.
 *
 * ---------------------------------------------------------------- API
 *   await compassReady()                 // once, in setup(): loads fonts, draws the engraving
 *                                        //   textures (cached for every instance)
 *   const m = new MindInstrument({ variant: 'birds' | 'alien' | 'grown', words?: { smart, wants } })
 *   group.add(m.group)                   // origin: centre of the base, sitting on y = 0; +y up;
 *                                        //   the dial faces up, the front faces +z, the throttle is on +x.
 *                                        //   Local size: ~1.0 tall, ~1.15 wide (scale the group).
 *   m.setEnv(env, k = 1)                 // reflections: ALWAYS assign (the r186 env gotcha);
 *                                        //   moonEnv(renderer) is a moonlit sky made for this brass
 *   m.update(t, pose)                    // pure function of (t, pose); call per sub-frame
 *     pose (all optional):
 *       smart    0..1  the throttle (0 = lever at 3 o'clock, 1 = nearly upright); the pips light as it passes
 *       wants    radians, the needle's bearing in the dial plane: 0 = local +z (front), +PI/2 = local +x
 *       wantsAt  THREE.Vector3 (world): point the needle at this target (overrides wants; holds
 *                dead still in the world even while the bowl sways)
 *       twitch   0..1  a nervous shiver of the needle (0 = locked)
 *       sway     0..1  the gimballed bowl rocks (engine power); the needle stays locked
 *       mark     radians, the card's rotation: the birds' warm star inlay sits at this bearing
 *                (set mark = wants and the needle points at the star); default 0 (front)
 *       glow     0..1  the luminous paint / pips (grown: the whole light). Default 1.
 *       kick     0..1  a click flash on the pips and a shudder of the lever (a hit)
 *   m.anchor(name, out?)                 // world points: 'needle' (pivot) | 'needleTip' | 'dial' |
 *                                        //   'throttle' (the bone grip) | 'quadrant' (face centre) |
 *                                        //   'smartLabel' (the engraved SMART) | 'dome' (top of the
 *                                        //   glass) | 'crest' (the shackle ring) | 'base'
 *   m.headingDir(out?)                   // world unit vector the needle points along
 *   m.reading()                          // the card's engraved degrees under the needle (for readouts)
 *   MindInstrument.H, MindInstrument.DIAL_R   // local height (1.0) and card radius
 *
 *   const f = new CompassFlock(n, { variant })   // n small instruments at once (instanced; cheap):
 *   group.add(f.group); f.setEnv(env)            //   the whole flock is ~16 draw calls
 *   f.set(i, { pos, scale, yaw?, tilt?, smart?, wants?, wantsAt?, glow?, visible? })  // per instance
 *     yaw: the body's rotation about +y (rad); tilt: a lean about local x; wants / wantsAt as above
 *   f.commit()                                   // after the set() calls of a sub-frame
 *   (simplified detail, no pips or engraving bump: fine below ~15% of the frame height)
 *
 *   const tr = new MindTrail(cin.lensUniforms, { color, width?, n?, head?, defocus? })   // a mind's trail
 *   group.add(tr.mesh)                   // a camera-facing ribbon of light (additive HDR, blooms)
 *   tr.setPoints(pts)                    // any control points (world); resampled smoothly by length
 *   tr.update({ draw, tail?, bright?, width?, head? })
 *       draw   0..1 how much of the path is drawn from its start (the head rides at `draw`)
 *       (segments behind the camera are clipped at the near plane in the vertex stage)
 *       tail   0..1 erase from the start up to here (a moving comet: tail = draw - 0.4)
 *       bright HDR multiplier (1 = a clear line; 2-4 blooms)   width: the ribbon's full width, px at 1080 (default 5; the hot core is about half of it)
 *       head   0..1 the comet head's size   taper: 0..1 thinner toward the tail (1; 0 = even width)
 *       defocus: 0..1 how much it follows the lens blur (0.35;
 *       it draws its own smooth, energy-conserving blur, so far trails behind a macro hero stay readable)
 *   tr.headPoint(out?)                   // world position of the head (for HUD tags)
 *   steerPath(from, dir, { length, straight, seed?, up?, arc? })  // a mind's path: low `straight`
 *       meanders and curls; 1 = a confident straight line. Returns control points.
 *   arcPath(from, to, { lift?, bend?, n? })  // a smooth arc between two points (arrows to targets)
 *
 *   BIRD_STAR                            // world direction of the birds' warm star (their needle's
 *                                        //   target; "OUR NEST"); place things at camPos + BIRD_STAR * d
 *   new WarmStar(cin.lensUniforms)       // that star: s.place(p); s.update({ t, glow, size }); s.mesh
 *   new GlowPoints(cin.lensUniforms, n)  // instanced points of light: set(i, pos, { size, color, spikes }), commit()
 *   moonEnv(renderer)                    // PMREM: night sky, a bright moon, a faint warm horizon
 *   COMPASS_TINT                         // the variants' light colours (paint, pips, trails)
 *
 * Words: the engraved SMART / WANTS default to copy.ts COMPASS (callers may pass their own).
 */

export type CompassVariant = 'birds' | 'alien' | 'grown';

export interface InstrumentPose {
  smart?: number;
  wants?: number;
  wantsAt?: THREE.Vector3;
  twitch?: number;
  sway?: number;
  mark?: number;
  glow?: number;
  kick?: number;
}

// ---------------------------------------------------------------- dimensions (local units)
/** the compass bowl's rim plane (the gimbal centre) */
const BOWL_Y = 0.5;
const BOWL_R = 0.27;
const DIAL_R = 0.245;
const DIAL_Y = BOWL_Y - 0.016;
const NEEDLE_Y = DIAL_Y + 0.012;
const YOKE_X = 0.385;
const MERID_R = 0.4;
const MERID_W = 0.032;
/** the throttle: pivot, radius, the lever's sweep (deg from +x, counter-clockwise) */
const THR_PIVOT = new THREE.Vector3(0.45, 0.3, 0.06);
/** the quadrant's face turns this far toward the front-right (rad) */
const THR_YAW = 0.42;
const THR_FRAME = new THREE.Matrix4().compose(THR_PIVOT, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THR_YAW, 0)), new THREE.Vector3(1, 1, 1));
const THR_R = 0.27;
const THR_A0 = -8;
const THR_A1 = 80;
const THR_PIPS = 8;
/** the variants' light colours (luminous paint, pips, trails) */
export const COMPASS_TINT = {
  birds: new THREE.Color(CN.ember),
  alien: new THREE.Color(CN.moon),
  grown: new THREE.Color(CN.cherenkov),
};
/** brass tints per variant (linear) */
const BRASS = {
  birds: new THREE.Color(1.0, 0.64, 0.36),
  alien: new THREE.Color(0.98, 0.72, 0.33),
  grown: new THREE.Color(0.98, 0.72, 0.33),
};

/**
 * THE BRASS'S LOOK (sweep 10): a museum photograph of an antique instrument. `?cnbrass=0` = the look before.
 *   rough     the brass's roughness scale (lower = a harder polish, darker darks, hotter lines of light)
 *   aniso     lathe-turned: the highlight stretched across the turning (0 = round highlights). LEAVE AT 0:
 *             above 0 the thin bezel and gimbal rings mirror the HDR moon all the way round and the bloom
 *             veils the dial (bisected at 82.5; out/review/mv10/06/brass/bisect.jpg)
 *   ring      the turning rings' depth in the bump (tool marks of three widths, each line its own depth)
 *   oxide     the tarnish: how dark and how un-metallic the oxide patches go (0..1)
 *   lacquer   the old lacquer coat (clearcoat) and its roughness
 *   strip, fill, warm   the light cards the metal and the glass reflect (keep under ~0.5, they bloom; 0 = off): a long cool strip
 *             high on the left (the line of light down the rings), a broad soft fill in front, a warm strip low right
 *   ivory     the compass card's tone (an aged ivory, not white paper)
 */
const BRASS_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnbrass') === '0');
const BRASS_LOOK = {
  rough: 1,
  aniso: 0,
  ring: 1.1,
  oxide: 0.75,
  lacquer: 0.25,
  lacquerRough: 0.4,
  strip: 0.35,
  fill: 0.05,
  warm: 0.3,
  ivory: '#E4D6B8',
};

/**
 * THE ROOM (sweep 10, round 2): the brass as a machined, engraved, lacquered object photographed in a dark room.
 * `?cnroom=0` = the look before (the brass pass alone). Needs the brass pass (`?cnbrass=0` switches both off).
 *   window      the soft window card's light in the bare metal (linear; the brass's own colour multiplies it; keep
 *               under ~0.8: above it the thin rings start to bloom over the dial)
 *   windowDir   where the window hangs IN THE WORLD (x right, y up, z toward the usual lens): high, right and
 *               BEHIND the instrument, so its reflection lies on the far shoulders and slides as the camera moves
 *   windowSize  half-width, half-height (tangents); `windowSoft` its edge on a perfect mirror (roughness widens it)
 *   bars        the glazing bars, seen only in the lacquer's sharp copy (0 = one pane)
 *   lacquer     the window's sharp, colourless copy in the lacquer coat (strongest at a glancing angle)
 *   bounce      the warm bounce from below (a table's light on the undersides); `bounceColor` its colour
 *   turn        lathe-turned metal: how far the window's reflection is drawn out ACROSS the tool marks (0 = round);
 *               `turnPolished` the same on the polished parts (bezel, gimbal ring, bosses), `turnPlate` on the
 *               engraved plates (meridian, lever), `turnScale` on the dial's chapter ring (radial, a turned disc)
 *   scale       1 = the dial's degree scale is an engraved brass chapter ring round the ivory card (0 = print on the card)
 *   scaleBrass  the ring's colour (the card's `ivory` multiplies it); `scaleRough` its brushed roughness;
 *               `scaleMetal` how metallic (below 1 keeps a little body colour, so it never goes dead black)
 *   shoulder    the cuts' polished shoulders: bright metal beside the dark wax, which is what catches the key
 *   patina      dark oxide in the recesses of the turned parts (0 = clean); `patinaTint` its colour
 */
const ROOM_ON = BRASS_ON && !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnroom') === '0');
const ROOM_LOOK = {
  window: 0.95,
  windowDir: [0.5, 0.72, -0.48] as [number, number, number],
  windowSize: [0.55, 0.38] as [number, number],
  windowSoft: 0.1,
  bars: 0.05,
  lacquer: 0.5,
  bounce: 0.2,
  bounceColor: '#FFB070',
  turn: 0.5,
  turnPolished: 0.15,
  turnPlate: 0.35,
  turnScale: 0.3,
  scale: 1,
  scaleBrass: '#F4C466',
  scaleRough: 0.4,
  scaleMetal: 0.35,
  shoulder: 0.6,
  patina: 0.7,
  patinaTint: '#57462A',
};

/**
 * The room in the metal: a window card and a warm bounce, added to a brass material's own light. The window is
 * analytic (no texture, no pass), fixed in the world, capped by `window`, so it never feeds the bloom the way the
 * HDR moon does; on turned parts it is drawn out across the tool marks (five taps along the surface's v, or along
 * the radius when `radial`).
 */
function roomPatch(mat: THREE.MeshPhysicalMaterial, o: { turn: number; lacquer?: number; radial?: boolean; key: string }) {
  if (!ROOM_ON) return mat;
  const L = ROOM_LOOK;
  const w = new THREE.Vector3(...L.windowDir).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(w).normalize();
  const v = w.clone().cross(u).normalize();
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uRoomWin = { value: new THREE.Vector4(L.window, L.windowSoft, L.bars, (o.lacquer ?? 1) * L.lacquer) };
    sh.uniforms.uRoomW = { value: w };
    sh.uniforms.uRoomU = { value: u };
    sh.uniforms.uRoomV = { value: v };
    sh.uniforms.uRoomSize = { value: new THREE.Vector2(...L.windowSize) };
    sh.uniforms.uRoomBounce = { value: new THREE.Color(L.bounceColor).multiplyScalar(L.bounce) };
    sh.uniforms.uRoomTurn = { value: o.turn };
    const at = '#include <opaque_fragment>';
    if (!sh.fragmentShader.includes(at) || !sh.fragmentShader.includes('#include <metalnessmap_fragment>')) console.warn('patch cn-room not found');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        #ifdef USE_COLOR
          // the patina in the recesses (the vertex colour): an oxide, so rougher and hardly metal
          float rPat = clamp(1.0 - vColor.g, 0.0, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.92, rPat * 0.85);
          metalnessFactor *= 1.0 - 0.7 * rPat;
        #endif`,
      )
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 uRoomWin; uniform vec3 uRoomW; uniform vec3 uRoomU; uniform vec3 uRoomV;
        uniform vec2 uRoomSize; uniform vec3 uRoomBounce; uniform float uRoomTurn;
        // the window card seen along a world direction: a soft box (soft = its edge, in half-sizes), optional bars
        float roomPane(vec3 d, float soft, float bars) {
          float gd = dot(d, uRoomW);
          if (gd <= 0.02) return 0.0;
          vec2 p = vec2(dot(d, uRoomU), dot(d, uRoomV)) / gd;
          vec2 q = abs(p) / uRoomSize;
          float box = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, q.x)) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, q.y));
          if (bars > 0.0) {
            vec2 b = vec2(abs(p.x), abs(p.y - uRoomSize.y * 0.18));
            vec2 bar = smoothstep(vec2(bars * 0.5), vec2(bars * 1.5), b);
            box *= bar.x * bar.y;
          }
          return box * smoothstep(0.02, 0.3, gd);
        }`,
      )
      .replace(
        at,
        `{
          vec3 rV = normalize(vViewPosition);
          vec3 rN = normalize(normal);
          float rNV = clamp(dot(rN, rV), 0.0, 1.0);
          float rFr = pow(1.0 - rNV, 5.0);
          vec3 rF = material.specularColor + (vec3(1.0) - material.specularColor) * rFr;
          float rSoft = clamp(uRoomWin.y + material.roughness * 0.8, 0.02, 0.95);
          // across the tool marks: the surface's v direction (or its radius), from the uv's screen derivatives
          vec3 rS = vec3(0.0);
          #ifdef USE_MAP
            vec3 dpx = dFdx(vViewPosition); vec3 dpy = dFdy(vViewPosition);
            vec2 dux = dFdx(vMapUv); vec2 duy = dFdy(vMapUv);
            float det = dux.x * duy.y - dux.y * duy.x;
            if (abs(det) > 1e-14) {
              vec3 pu = (dpx * duy.y - dpy * dux.y) / det;
              vec3 pv = (dpy * dux.x - dpx * duy.x) / det;
              #ifdef ROOM_RADIAL
                vec2 rad = normalize(vMapUv - 0.5 + 1e-5);
                vec3 s = pu * rad.x + pv * rad.y;
              #else
                vec3 s = pv;
              #endif
              // vViewPosition is minus the view position: the sign does not matter, the taps are symmetric
              s -= rN * dot(rN, s);
              float sl = length(s);
              if (sl > 1e-9) rS = s / sl;
            }
          #endif
          float rAcc = 0.0;
          for (int i = -2; i <= 2; i++) {
            vec3 n = normalize(rN + rS * (float(i) * 0.5 * uRoomTurn));
            vec3 rw = inverseTransformDirection(reflect(-rV, n), viewMatrix);
            rAcc += roomPane(rw, rSoft, 0.0) * (i == 0 ? 0.3 : (i == -1 || i == 1 ? 0.22 : 0.13));
          }
          vec3 rR = inverseTransformDirection(reflect(-rV, rN), viewMatrix);
          vec3 rAdd = rF * (vec3(0.86, 0.93, 1.0) * uRoomWin.x * rAcc + uRoomBounce * smoothstep(0.2, -0.7, rR.y));
          #ifdef USE_COLOR
            rAdd *= vColor.g;
          #endif
          #ifdef USE_CLEARCOAT
            vec3 rC = inverseTransformDirection(reflect(-rV, normalize(clearcoatNormal)), viewMatrix);
            float rCn = clamp(dot(normalize(clearcoatNormal), rV), 0.0, 1.0);
            rAdd += vec3(0.86, 0.93, 1.0) * uRoomWin.w * material.clearcoat * (0.06 + 0.94 * pow(1.0 - rCn, 5.0)) * roomPane(rC, uRoomWin.y, uRoomWin.z);
          #endif
          outgoingLight += rAdd;
        }
        ${at}`,
      );
  };
  if (o.radial) mat.defines = { ...mat.defines, ROOM_RADIAL: '' };
  mat.customProgramCacheKey = () => 'cn-room-' + o.key;
  return mat;
}

/**
 * THE DOME'S GLASS (sweep 10): a coated optic, not a clear film. `?cnglass=0` = the shared glass as before.
 *   env        how much of the sky (the moon, the light cards) the dome mirrors
 *   coat       the lens coating: how far the reflections take its colours (0 = plain glass);
 *              `coatNear` is its colour seen square on, `coatFar` at a glancing angle
 *   window     the soft window's highlight (linear light; keep under ~0.4, it must never veil the card)
 *   windowDir  where the window hangs IN THE CAMERA'S FRAME (x right, y up, z toward the lens): high and BEYOND
 *              the instrument (z < 0) puts the highlight on the dome's far shoulder, off the needle's word and
 *              off the lyric; more -x slides it left
 *   windowSize half-width, half-height (tangents); `windowSoft` its edge; `mullion` the glazing bars (0 = one pane)
 *   inner      the same window mirrored a second time in the glass's inner face: its strength against the
 *              first, `innerShift` its offset, `innerTint` its colour (the thickness of the glass)
 *   edge       the ground edge where the glass sits in the bezel: a bright line and a dark one
 *   card       the ivory card's warm sheen in the glass at a glancing angle
 */
const GLASS_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cnglass') === '0');
const GLASS_LOOK = {
  env: 1.15,
  coat: 0.7,
  coatNear: '#A88BFF',
  coatFar: '#7BFFC0',
  window: 0.38,
  windowDir: [0.34, 0.7, -0.6] as [number, number, number],
  windowSize: [0.3, 0.46] as [number, number],
  windowSoft: 0.05,
  mullion: 0.03,
  inner: 0.4,
  innerShift: [0.08, -0.06] as [number, number],
  innerTint: '#FFD6A0',
  edge: 0.3,
  card: 0.08,
};

/** the dome: additive like the shared glass (everything under it stays sharp), with its own coating and window */
function domeGlass(): THREE.MeshPhysicalMaterial {
  const L = GLASS_LOOK;
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x000000,
    metalness: 0,
    roughness: 0.02,
    clearcoat: 1,
    clearcoatRoughness: 0,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  m.userData.envK = L.env;
  m.defines = { ...m.defines, USE_UV: '' };
  const w = new THREE.Vector3(...L.windowDir).normalize();
  const u = new THREE.Vector3(0, 1, 0).cross(w).normalize();
  const v = w.clone().cross(u).normalize();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCnCoat = { value: L.coat };
    sh.uniforms.uCnCoatNear = { value: new THREE.Color(L.coatNear) };
    sh.uniforms.uCnCoatFar = { value: new THREE.Color(L.coatFar) };
    sh.uniforms.uCnWin = { value: new THREE.Vector4(L.window, L.inner, L.windowSoft, L.mullion) };
    sh.uniforms.uCnWinW = { value: w };
    sh.uniforms.uCnWinU = { value: u };
    sh.uniforms.uCnWinV = { value: v };
    sh.uniforms.uCnWinSize = { value: new THREE.Vector2(...L.windowSize) };
    sh.uniforms.uCnInnerShift = { value: new THREE.Vector2(...L.innerShift) };
    sh.uniforms.uCnInnerTint = { value: new THREE.Color(L.innerTint) };
    sh.uniforms.uCnEdge = { value: L.edge };
    sh.uniforms.uCnCard = { value: new THREE.Color(BRASS_LOOK.ivory).multiplyScalar(L.card) };
    const at = '#include <opaque_fragment>';
    if (!sh.fragmentShader.includes(at)) console.warn('patch cn-glass not found');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uCnCoat; uniform vec3 uCnCoatNear; uniform vec3 uCnCoatFar;
        uniform vec4 uCnWin; uniform vec3 uCnWinW; uniform vec3 uCnWinU; uniform vec3 uCnWinV;
        uniform vec2 uCnWinSize; uniform vec2 uCnInnerShift; uniform vec3 uCnInnerTint;
        uniform float uCnEdge; uniform vec3 uCnCard;
        // a soft window pane with one upright and one cross glazing bar; the bars fade out when they go under a pixel
        float cnPane(vec2 p) {
          vec2 q = abs(p) / uCnWinSize;
          float s = uCnWin.z;
          float box = (1.0 - smoothstep(1.0 - s, 1.0 + s, q.x)) * (1.0 - smoothstep(1.0 - s, 1.0 + s, q.y));
          float mw = uCnWin.w;
          float bars = 1.0;
          if (mw > 0.0) {
            vec2 fw = fwidth(p);
            vec2 b = vec2(abs(p.x), abs(p.y - uCnWinSize.y * 0.18));
            vec2 bar = smoothstep(vec2(mw * 0.5), vec2(mw * 1.6) + fw, b);
            vec2 keep = clamp(fw / mw - 0.4, 0.0, 1.0);
            bar = mix(bar, vec2(0.9), keep);
            bars = bar.x * bar.y;
          }
          float grad = 0.72 + 0.28 * clamp(p.y / uCnWinSize.y, -1.0, 1.0);
          return box * bars * grad;
        }`,
      )
      .replace(
        at,
        `{
          vec3 gV = normalize(vViewPosition);
          vec3 gN = normalize(normal);
          float graze = 1.0 - clamp(dot(gN, gV), 0.0, 1.0);
          // the coating: what the glass mirrors goes violet square on and green at a glancing angle
          vec3 coat = mix(uCnCoatNear, uCnCoatFar, smoothstep(0.15, 0.75, graze));
          outgoingLight *= mix(vec3(1.0), coat * 1.2, uCnCoat);
          // the window, in the camera's frame: once in the outer face, once (shifted, warmer, weaker) in the inner
          vec3 gR = reflect(-gV, gN);
          float gd = dot(gR, uCnWinW);
          if (gd > 0.08) {
            vec2 wp = vec2(dot(gR, uCnWinU), dot(gR, uCnWinV)) / gd;
            float fres = 0.6 + 1.4 * graze * graze;
            vec3 first = mix(vec3(0.86, 0.93, 1.0), coat * 1.15, uCnCoat * 0.25) * cnPane(wp);
            vec3 second = uCnInnerTint * uCnWin.y * cnPane(wp * 1.12 + uCnInnerShift);
            outgoingLight += (first + second) * uCnWin.x * fres;
          }
          // the card's ivory in the glass at a glancing angle
          outgoingLight += uCnCard * graze * graze * graze;
          // the ground edge in the bezel (uv.y = 0 at the dome's foot): a bright line over a dark one
          float ew = max(fwidth(vUv.y), 1e-4);
          float ek = clamp(0.012 / ew, 0.0, 1.0);
          float line = (1.0 - smoothstep(0.0, 0.012 + ew, abs(vUv.y - 0.045))) * ek;
          outgoingLight += vec3(0.8, 0.9, 1.0) * uCnEdge * line * (0.4 + 0.6 * graze);
        }
        ${at}`,
      );
  };
  m.customProgramCacheKey = () => 'cn-dome-glass';
  return m;
}

// ---------------------------------------------------------------- deterministic noise
const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const vn = (x: number, y: number) => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi);
  const b = h2(xi + 1, yi);
  const c = h2(xi, yi + 1);
  const d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number, oct = 5) => {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * vn(x * f, y * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
};
const hash1 = (n: number) => {
  const x = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return x - Math.floor(x);
};
const noise1 = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return (hash1(i + seed * 17.13) * (1 - u) + hash1(i + 1 + seed * 17.13) * u) * 2 - 1;
};

// ---------------------------------------------------------------- textures
interface EngraveSet {
  albedo: THREE.Texture;
  bump: THREE.Texture;
  rough: THREE.Texture;
  /** the ink (grooves / letters) as alpha: the grown variant glows along it */
  ink: THREE.Texture;
  /** luminous paint (emissive), when the plate has any */
  lum?: THREE.Texture;
}

function cv(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function tex(c: HTMLCanvasElement, srgb: boolean, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** a noise field (0..1) shared by every brass surface */
let noiseField: Float32Array | null = null;
const NF = 256;
function noiseAt(u: number, v: number) {
  if (!noiseField) {
    noiseField = new Float32Array(NF * NF);
    for (let y = 0; y < NF; y++)
      for (let x = 0; x < NF; x++) {
        // tileable: blend four offset samples
        const fx = x / NF;
        const fy = y / NF;
        const s = (ox: number, oy: number) => fbm((x + ox) / 32, (y + oy) / 32, 5);
        const a = s(0, 0) * (1 - fx) * (1 - fy) + s(-NF, 0) * fx * (1 - fy) + s(0, -NF) * (1 - fx) * fy + s(-NF, -NF) * fx * fy;
        noiseField[y * NF + x] = a;
      }
  }
  const x = ((Math.floor(u * NF) % NF) + NF) % NF;
  const y = ((Math.floor(v * NF) % NF) + NF) % NF;
  return noiseField[y * NF + x];
}

/**
 * Aged brass: tarnish blotches, fine turning rings (constant v: lathe parts get
 * rings) and hairline scratches. Returns albedo / roughness / bump, tileable.
 */
function brassSurface(rings: boolean): { albedo: THREE.Texture; rough: THREE.Texture; bump: THREE.Texture } {
  const S = 512;
  const a = cv(S, S);
  const r = cv(S, S);
  const b = cv(S, S);
  const ac = a.getContext('2d')!;
  const rc = r.getContext('2d')!;
  const bc = b.getContext('2d')!;
  const ai = ac.createImageData(S, S);
  const ri = rc.createImageData(S, S);
  const bi = bc.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = noiseAt(x / S, y / S);
      const n2 = noiseAt(x / S * 3.1 + 0.37, y / S * 3.1 + 0.11);
      // tarnish: darker, slightly browner where the noise is high
      const tarn = Math.max(0, (n - 0.52) * 2.6);
      const i = (y * S + x) * 4;
      if (BRASS_ON) {
        // turned on a lathe: tool marks of three widths along constant v (they tile: whole turns in S), each line's
        // depth its own, so the rings read as cut, not printed; brushed plates get a fine straight grain instead
        const TAU = Math.PI * 2;
        const line = hash1(y * 1.37) * 0.5 + hash1(Math.floor(y / 3) * 2.11) * 0.3 + hash1(Math.floor(y / 11) * 3.7) * 0.2;
        const ring = rings ? 0.45 * (0.5 + 0.5 * Math.sin((y / S) * TAU * 64)) + 0.55 * line : 0.5 + 0.5 * (hash1(x * 1.93) - 0.5);
        // the oxide: brown-black patches with a soft edge, a little verdigris in their middles; it is not metal
        const ox = Math.min(1, tarn * 1.5) * BRASS_LOOK.oxide;
        const verd = Math.max(0, tarn - 0.75) * 0.5 * BRASS_LOOK.oxide;
        const k = 0.9 + 0.1 * n2 - 0.06 * (ring - 0.5);
        ai.data[i] = Math.min(255, 255 * k * (1 - 0.62 * ox - 0.1 * verd));
        ai.data[i + 1] = Math.min(255, 255 * k * (1 - 0.66 * ox + 0.1 * verd));
        ai.data[i + 2] = Math.min(255, 255 * k * (1 - 0.74 * ox + 0.06 * verd));
        ai.data[i + 3] = 255;
        // G = roughness (handling wear in the gloss: a slow +-0.1), B = metalness (the oxide is a dull non-metal)
        const rough = 0.3 + 0.2 * (n - 0.35) + 0.08 * n2 + 0.5 * ox + 0.1 * (ring - 0.5);
        ri.data[i] = ri.data[i + 1] = Math.max(20, Math.min(255, 255 * rough));
        ri.data[i + 2] = Math.min(255, 255 * (1 - 0.8 * ox));
        ri.data[i + 3] = 255;
        const bump = 0.5 + 0.3 * (ring - 0.5) + 0.06 * (n2 - 0.5) - 0.1 * ox;
        bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = Math.max(0, Math.min(255, 255 * bump));
        bi.data[i + 3] = 255;
        continue;
      }
      const ring = rings ? 0.5 + 0.5 * Math.sin(y * 0.9 + n2 * 3) : 0.5;
      const k = 0.86 + 0.14 * n2 - 0.3 * tarn;
      ai.data[i] = Math.min(255, 255 * k * (1 - 0.05 * tarn));
      ai.data[i + 1] = Math.min(255, 255 * k * (1 - 0.12 * tarn));
      ai.data[i + 2] = Math.min(255, 255 * k * (1 - 0.22 * tarn));
      ai.data[i + 3] = 255;
      const rough = 0.26 + 0.16 * n2 + 0.32 * tarn + (rings ? 0.04 * ring : 0);
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = Math.min(255, 255 * rough);
      ri.data[i + 3] = 255;
      const bump = 0.5 + (rings ? 0.18 * ring : 0) + 0.12 * (n2 - 0.5);
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = Math.min(255, 255 * bump);
      bi.data[i + 3] = 255;
    }
  ac.putImageData(ai, 0, 0);
  rc.putImageData(ri, 0, 0);
  bc.putImageData(bi, 0, 0);
  // hairline scratches (polish marks): light in roughness, faint in albedo
  for (let k = 0; k < 140; k++) {
    const x0 = hash1(k * 3.1) * S;
    const y0 = hash1(k * 5.7) * S;
    const ang = hash1(k * 7.9) * Math.PI;
    const len = 20 + hash1(k * 9.3) * 90;
    for (const [c, col, w] of [
      [rc, 'rgba(30,30,30,0.35)', 0.8],
      [ac, 'rgba(255,240,210,0.10)', 0.7],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      c.stroke();
    }
  }
  return { albedo: tex(a, true, true), rough: tex(r, false, true), bump: tex(b, false, true) };
}

/** more for an engraved plate that is part metal (the dial's chapter ring) */
interface PlateExtra {
  /** paints white where the plate is bare metal (goes to the roughness map's B, three's metalness channel) */
  metal?: (c: CanvasRenderingContext2D) => void;
  /** paints over the base roughness, under the wax (grey = roughness) */
  rough?: (c: CanvasRenderingContext2D) => void;
  /** paints over the bump's white plate, under the cuts (darker = lower) */
  bump?: (c: CanvasRenderingContext2D) => void;
  /** traces the path of the region whose cuts get polished shoulders, and how strong they are (0..1) */
  clip?: (c: CanvasRenderingContext2D) => void;
  shoulder?: number;
}

/**
 * An engraved plate: `base` paints the surface (colour), `ink` draws the
 * grooves in black on a transparent canvas, `lum` (optional) the luminous
 * paint in white. Returns the maps (grooves: dark wax in albedo, deep in bump,
 * rough in roughness).
 */
function engraved(w: number, h: number, base: (c: CanvasRenderingContext2D) => void, ink: (c: CanvasRenderingContext2D) => void, lum?: (c: CanvasRenderingContext2D) => void, baseRough = 0.45, extra?: PlateExtra): EngraveSet {
  const inkC = cv(w, h);
  ink(inkC.getContext('2d')!);
  const al = cv(w, h);
  const ac = al.getContext('2d')!;
  base(ac);
  // the cuts' shoulders inside `extra.clip`: a soft pale halo of the ink (bright, polished metal beside the wax)
  let halo: HTMLCanvasElement | null = null;
  if (extra?.clip && (extra.shoulder ?? 0) > 0) {
    halo = cv(w, h);
    const hc = halo.getContext('2d')!;
    hc.filter = `blur(${Math.max(1.6, w / 800)}px)`;
    hc.drawImage(inkC, 0, 0);
    hc.drawImage(inkC, 0, 0);
    hc.filter = 'none';
    hc.globalCompositeOperation = 'source-in';
    hc.fillStyle = '#fff';
    hc.fillRect(0, 0, w, h);
    ac.save();
    extra.clip(ac);
    ac.clip();
    ac.globalAlpha = extra.shoulder!;
    ac.globalCompositeOperation = 'soft-light';
    ac.drawImage(halo, 0, 0);
    ac.drawImage(halo, 0, 0);
    ac.restore();
  }
  ac.globalAlpha = 0.92;
  ac.drawImage(inkC, 0, 0);
  ac.globalAlpha = 1;
  // bump: white plate, grooves dark (slightly softened)
  const bu = cv(w, h);
  const bc = bu.getContext('2d')!;
  bc.fillStyle = '#ffffff';
  bc.fillRect(0, 0, w, h);
  extra?.bump?.(bc);
  bc.filter = `blur(${Math.max(0.6, w / 1400)}px)`;
  bc.drawImage(inkC, 0, 0);
  bc.filter = 'none';
  // roughness: base, the wax in the grooves rougher
  const ro = cv(w, h);
  const rc = ro.getContext('2d')!;
  const g = Math.round(255 * baseRough);
  rc.fillStyle = `rgb(${g},${g},${g})`;
  rc.fillRect(0, 0, w, h);
  extra?.rough?.(rc);
  if (halo && extra?.clip) {
    // the shoulders are burnished: lower roughness beside every cut
    const pol = cv(w, h);
    const pc = pol.getContext('2d')!;
    pc.drawImage(halo, 0, 0);
    pc.globalCompositeOperation = 'source-in';
    pc.fillStyle = 'rgb(46,46,46)';
    pc.fillRect(0, 0, w, h);
    rc.save();
    extra.clip(rc);
    rc.clip();
    rc.globalAlpha = Math.min(1, extra.shoulder! * 1.2);
    rc.drawImage(pol, 0, 0);
    rc.restore();
  }
  const tint = cv(w, h);
  const tc = tint.getContext('2d')!;
  tc.drawImage(inkC, 0, 0);
  tc.globalCompositeOperation = 'source-in';
  tc.fillStyle = 'rgb(225,225,225)';
  tc.fillRect(0, 0, w, h);
  rc.drawImage(tint, 0, 0);
  if (extra?.metal) {
    // B = metalness: white where `metal` paints, less in the cuts (the wax is not metal)
    const mcv = cv(w, h);
    const mc = mcv.getContext('2d')!;
    mc.fillStyle = '#000';
    mc.fillRect(0, 0, w, h);
    extra.metal(mc);
    mc.globalAlpha = 0.9;
    mc.drawImage(inkC, 0, 0);
    const md = mc.getImageData(0, 0, w, h).data;
    const rd = rc.getImageData(0, 0, w, h);
    for (let i = 0; i < md.length; i += 4) rd.data[i + 2] = md[i];
    rc.putImageData(rd, 0, 0);
  }
  const out: EngraveSet = { albedo: tex(al, true), bump: tex(bu, false), rough: tex(ro, false), ink: tex(inkC, false) };
  if (lum) {
    const lc = cv(w, h);
    const l = lc.getContext('2d')!;
    l.fillStyle = '#000';
    l.fillRect(0, 0, w, h);
    lum(l);
    out.lum = tex(lc, true);
  }
  return out;
}

const FONT_SERIF = '"Fraunces"';
/** where the word sits along the needle (u: 0 tail .. 1 tip), clear of the pivot jewel */
const NEEDLE_WORD_U = 0.69;
const FONT_MONO = '"Martian Mono"';

/** the ivory compass card: degree scale, compass rose, a little star chart */
function dialSet(): EngraveSet {
  const S = 2048;
  const C = S / 2;
  const R = S * 0.49;
  // the room's chapter ring: the degree scale's band (from just inside its inner double line to the card's edge)
  const CHAPTER = ROOM_ON && ROOM_LOOK.scale > 0;
  const CHAPTER_R0 = 0.762;
  const chapterPath = (c: CanvasRenderingContext2D) => {
    c.beginPath();
    c.arc(C, C, R * 1.03, 0, Math.PI * 2);
    c.arc(C, C, R * CHAPTER_R0, 0, Math.PI * 2, true);
  };
  return engraved(
    S,
    S,
    (c) => {
      // aged ivory enamel: warmer and darker toward the rim, faint mottling
      const g = c.createRadialGradient(C, C, 0, C, C, R);
      g.addColorStop(0, '#EEE6D2');
      g.addColorStop(0.75, '#E6DBC2');
      g.addColorStop(1, '#C9B995');
      c.fillStyle = '#B8A784';
      c.fillRect(0, 0, S, S);
      c.fillStyle = g;
      c.beginPath();
      c.arc(C, C, R, 0, Math.PI * 2);
      c.fill();
      const id = c.getImageData(0, 0, S, S);
      for (let y = 0; y < S; y += 1)
        for (let x = 0; x < S; x += 1) {
          const n = noiseAt(x / 700, y / 700) - 0.5;
          const i = (y * S + x) * 4;
          id.data[i] += n * 22;
          id.data[i + 1] += n * 20;
          id.data[i + 2] += n * 14;
        }
      c.putImageData(id, 0, 0);
      if (CHAPTER) {
        // the chapter ring: brass turned on a faceplate (fine concentric tool marks), a dark step where it meets the card
        chapterPath(c);
        c.fillStyle = ROOM_LOOK.scaleBrass;
        c.fill();
        c.save();
        chapterPath(c);
        c.clip();
        for (let k = 0; k < 260; k++) {
          c.strokeStyle = hash1(k * 7.1) > 0.5 ? 'rgba(255,248,220,0.12)' : 'rgba(80,56,20,0.12)';
          c.lineWidth = 0.8 + 2.2 * hash1(k * 1.7);
          c.beginPath();
          c.arc(C, C, R * (CHAPTER_R0 + (1.02 - CHAPTER_R0) * hash1(k * 3.3)), 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
        c.strokeStyle = 'rgba(38,26,10,0.75)';
        c.lineWidth = 6;
        c.beginPath();
        c.arc(C, C, R * CHAPTER_R0, 0, Math.PI * 2);
        c.stroke();
      }
    },
    (c) => {
      c.strokeStyle = '#000';
      c.fillStyle = '#000';
      c.translate(C, C);
      const ring = (r: number, w: number) => {
        c.lineWidth = w;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      };
      ring(R * 0.985, 5);
      ring(R * 0.955, 2.5);
      ring(R * 0.8, 2.5);
      ring(R * 0.775, 5);
      ring(R * 0.44, 2.5);
      ring(R * 0.42, 1.5);
      // degree ticks
      for (let d = 0; d < 360; d++) {
        const a = (d / 360) * Math.PI * 2;
        const long = d % 10 === 0 ? 0.11 : d % 5 === 0 ? 0.075 : 0.045;
        c.lineWidth = d % 10 === 0 ? 4.5 : d % 5 === 0 ? 3 : 2;
        c.beginPath();
        c.moveTo(Math.sin(a) * R * 0.955, -Math.cos(a) * R * 0.955);
        c.lineTo(Math.sin(a) * R * (0.955 - long), -Math.cos(a) * R * (0.955 - long));
        c.stroke();
      }
      // numerals every 30 degrees (instrument digits, not words)
      c.font = `500 ${Math.round(S * 0.026)}px ${FONT_MONO}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let d = 0; d < 360; d += 30) {
        const a = (d / 360) * Math.PI * 2;
        c.save();
        c.rotate(a);
        c.fillText(String(d), 0, -R * 0.81 + S * 0.0);
        c.restore();
      }
      // compass rose: 16 points, outlined, the eight main ones half-filled
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const main = k % 2 === 0;
        const L = R * (k % 4 === 0 ? 0.42 : main ? 0.32 : 0.22);
        const W = R * (main ? 0.06 : 0.035);
        c.save();
        c.rotate(a);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(0, -L);
        c.lineTo(W, -W * 1.1);
        c.lineTo(0, 0);
        c.closePath();
        if (main) c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(0, -L);
        c.lineTo(-W, -W * 1.1);
        c.lineTo(0, 0);
        c.closePath();
        c.stroke();
        c.restore();
      }
      // the star chart between the rose and the scale: engraved stars (crosses), a few joined
      const stars: [number, number][] = [];
      for (let k = 0; k < 70; k++) {
        const a = hash1(k * 4.17) * Math.PI * 2;
        const rr = R * (0.47 + 0.27 * hash1(k * 6.31));
        stars.push([Math.sin(a) * rr, -Math.cos(a) * rr]);
        const s = 4 + 9 * hash1(k * 2.9);
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(stars[k][0] - s, stars[k][1]);
        c.lineTo(stars[k][0] + s, stars[k][1]);
        c.moveTo(stars[k][0], stars[k][1] - s);
        c.lineTo(stars[k][0], stars[k][1] + s);
        c.stroke();
        c.beginPath();
        c.arc(stars[k][0], stars[k][1], s * 0.35, 0, Math.PI * 2);
        c.fill();
      }
      c.lineWidth = 1.4;
      c.setLineDash([10, 8]);
      for (let k = 0; k < 24; k++) {
        const a = stars[(k * 7) % stars.length];
        const b = stars[(k * 7 + 3) % stars.length];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > R * 0.3) continue;
        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(b[0], b[1]);
        c.stroke();
      }
      c.setLineDash([]);
    },
    undefined,
    0.62,
    CHAPTER
      ? {
          metal: (c) => {
            const m = Math.round(255 * ROOM_LOOK.scaleMetal);
            chapterPath(c);
            c.fillStyle = `rgb(${m},${m},${m})`;
            c.fill();
          },
          rough: (c) => {
            const g = Math.round(255 * ROOM_LOOK.scaleRough);
            chapterPath(c);
            c.fillStyle = `rgb(${g},${g},${g})`;
            c.fill();
            c.save();
            chapterPath(c);
            c.clip();
            for (let k = 0; k < 200; k++) {
              const d = Math.round(g + (hash1(k * 5.3) - 0.5) * 60);
              c.strokeStyle = `rgba(${d},${d},${d},0.6)`;
              c.lineWidth = 1 + 2.5 * hash1(k * 2.3);
              c.beginPath();
              c.arc(C, C, R * (CHAPTER_R0 + (1.02 - CHAPTER_R0) * hash1(k * 9.1)), 0, Math.PI * 2);
              c.stroke();
            }
            c.restore();
          },
          bump: (c) => {
            // the ring stands a hair proud of the card; its tool marks are faint grooves
            c.save();
            chapterPath(c);
            c.clip();
            for (let k = 0; k < 160; k++) {
              c.strokeStyle = `rgba(0,0,0,${0.05 + 0.1 * hash1(k * 4.9)})`;
              c.lineWidth = 1 + 1.5 * hash1(k * 6.7);
              c.beginPath();
              c.arc(C, C, R * (CHAPTER_R0 + (1.02 - CHAPTER_R0) * hash1(k * 8.3)), 0, Math.PI * 2);
              c.stroke();
            }
            c.restore();
            c.strokeStyle = 'rgba(0,0,0,0.5)';
            c.lineWidth = 5;
            c.beginPath();
            c.arc(C, C, R * CHAPTER_R0, 0, Math.PI * 2);
            c.stroke();
          },
          clip: chapterPath,
          shoulder: ROOM_LOOK.shoulder,
        }
      : undefined,
  );
}

/** the throttle's ivory enamel face: a scale along the arc, the word SMART */
function quadSet(word: string): EngraveSet {
  // canvas covers the face's bounding box in the pivot's frame: x 0..R (right), y -0.06R..R (up)
  const W = 1024;
  const H = 1024;
  const toPx = (x: number, y: number): [number, number] => [x * W, H - y * H];
  return engraved(
    W,
    H,
    (c) => {
      c.fillStyle = '#E3D7BC';
      c.fillRect(0, 0, W, H);
      const id = c.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const n = noiseAt(x / 500 + 0.3, y / 500) - 0.5;
          const i = (y * W + x) * 4;
          id.data[i] += n * 26;
          id.data[i + 1] += n * 22;
          id.data[i + 2] += n * 16;
        }
      c.putImageData(id, 0, 0);
    },
    (c) => {
      c.strokeStyle = '#000';
      c.fillStyle = '#000';
      const [px, py] = toPx(0, 0);
      const arc = (rf: number, w: number) => {
        c.lineWidth = w;
        c.beginPath();
        c.arc(px, py, rf * W, (-THR_A1 * Math.PI) / 180, (-THR_A0 * Math.PI) / 180);
        c.stroke();
      };
      arc(0.94, 6);
      arc(0.9, 3);
      arc(0.72, 3);
      // ticks: fine every 2 deg, long at each pip
      for (let a = THR_A0; a <= THR_A1 + 0.01; a += 2) {
        const r = (a * Math.PI) / 180;
        const pip = Math.abs(((a - THR_A0) / (THR_A1 - THR_A0)) * (THR_PIPS - 1) - Math.round(((a - THR_A0) / (THR_A1 - THR_A0)) * (THR_PIPS - 1))) < 0.12;
        const r0 = 0.9;
        const r1 = pip ? 0.74 : 0.84;
        c.lineWidth = pip ? 5 : 2.5;
        c.beginPath();
        c.moveTo(px + Math.cos(r) * r0 * W, py - Math.sin(r) * r0 * W);
        c.lineTo(px + Math.cos(r) * r1 * W, py - Math.sin(r) * r1 * W);
        c.stroke();
      }
      // a rising wedge (more = up) inside the scale
      c.beginPath();
      for (let a = THR_A0; a <= THR_A1; a += 1) {
        const r = (a * Math.PI) / 180;
        const k = (a - THR_A0) / (THR_A1 - THR_A0);
        const rr = 0.66 - 0.07 * k;
        c.lineTo(px + Math.cos(r) * rr * W, py - Math.sin(r) * rr * W);
      }
      for (let a = THR_A1; a >= THR_A0; a -= 1) {
        const r = (a * Math.PI) / 180;
        c.lineTo(px + Math.cos(r) * 0.66 * W, py - Math.sin(r) * 0.66 * W);
      }
      c.closePath();
      c.fill();
      // the word, engraved in serif capitals, horizontal in the fan's lower half
      c.font = `700 ${Math.round(W * 0.11)}px ${FONT_SERIF}`;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(W * 0.012)}px`;
      const [tx, ty] = toPx(0.5, 0.12);
      c.fillText(word, tx, ty);
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(tx - W * 0.25, ty + W * 0.03);
      c.lineTo(tx + W * 0.25, ty + W * 0.03);
      c.stroke();
    },
    undefined,
    0.5,
  );
}

/** the needle's top face: black lacquer with the word in luminous paint (u: tail -> tip) */
/**
 * The needle's top face. `turned` draws the word turned 180° in place (same spot, the tip
 * stroke unchanged): the instrument shows that version whenever the needle points left on
 * screen, so WANTS always reads left to right, never upside down.
 */
function needleSet(word: string, turned = false): EngraveSet {
  const W = 1024;
  const H = 192;
  const letters = (c: CanvasRenderingContext2D) => {
    c.font = `700 ${Math.round(H * 0.46)}px ${FONT_SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(H * 0.04)}px`;
    c.save();
    c.translate(W * NEEDLE_WORD_U, H * 0.5);
    if (turned) c.rotate(Math.PI);
    c.fillText(word, 0, H * 0.03 * (turned ? -1 : 1));
    c.restore();
    // the arrowhead's luminous tip (the right end)
    c.beginPath();
    c.moveTo(W * 0.86, H * 0.5);
    c.lineTo(W * 0.995, H * 0.5);
    c.lineWidth = H * 0.16;
    c.stroke();
  };
  return engraved(
    W,
    H,
    (c) => {
      // black lacquer body, polished brass at the tail weight
      c.fillStyle = '#0d0c0b';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#B08A4A';
      c.fillRect(0, 0, W * 0.09, H);
      c.fillStyle = '#ECE2C8';
      letters(c);
    },
    (c) => {
      c.fillStyle = '#000';
      c.strokeStyle = '#000';
      letters(c);
    },
    (c) => {
      c.fillStyle = '#fff';
      c.strokeStyle = '#fff';
      letters(c);
    },
    0.3,
  );
}

/** the lever blade's top face: polished brass, the word engraved along it (u: pivot -> grip) */
function leverSet(word: string): EngraveSet {
  const W = 1024;
  const H = 160;
  const letters = (c: CanvasRenderingContext2D) => {
    c.font = `700 ${Math.round(H * 0.6)}px ${FONT_SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${Math.round(H * 0.08)}px`;
    c.fillText(word, W * 0.5, H * 0.54);
    c.lineWidth = 3;
    c.strokeRect(W * 0.2, H * 0.14, W * 0.6, H * 0.74);
  };
  return engraved(
    W,
    H,
    (c) => {
      c.fillStyle = '#D8B474';
      c.fillRect(0, 0, W, H);
      const id = c.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const n = noiseAt(x / 260 + 0.7, y / 90) - 0.5;
          const i = (y * W + x) * 4;
          id.data[i] += n * 40;
          id.data[i + 1] += n * 34;
          id.data[i + 2] += n * 22;
        }
      c.putImageData(id, 0, 0);
    },
    (c) => {
      c.fillStyle = '#000';
      c.strokeStyle = '#000';
      letters(c);
    },
    undefined,
    0.3,
  );
}

/** the meridian ring's face: a degree scale (u: angle 0..PI, v: inner..outer) */
function meridSet(): EngraveSet {
  const W = 2048;
  const H = 96;
  return engraved(
    W,
    H,
    (c) => {
      c.fillStyle = '#C9A766';
      c.fillRect(0, 0, W, H);
      const id = c.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const n = noiseAt(x / 300, y / 60) - 0.5;
          const i = (y * W + x) * 4;
          id.data[i] += n * 40;
          id.data[i + 1] += n * 34;
          id.data[i + 2] += n * 24;
        }
      c.putImageData(id, 0, 0);
    },
    (c) => {
      c.strokeStyle = '#000';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, H * 0.12);
      c.lineTo(W, H * 0.12);
      c.moveTo(0, H * 0.88);
      c.lineTo(W, H * 0.88);
      c.stroke();
      for (let d = 0; d <= 180; d++) {
        const x = (d / 180) * W;
        const L = d % 10 === 0 ? 0.6 : d % 5 === 0 ? 0.42 : 0.26;
        c.lineWidth = d % 10 === 0 ? 3.5 : 2;
        c.beginPath();
        c.moveTo(x, H * 0.88);
        c.lineTo(x, H * (0.88 - L));
        c.stroke();
      }
    },
    undefined,
    0.42,
  );
}

let READY: Promise<void> | null = null;
let TX: {
  brass: ReturnType<typeof brassSurface>;
  brassFlat: ReturnType<typeof brassSurface>;
  dial: EngraveSet;
  merid: EngraveSet;
  quads: Map<string, EngraveSet>;
  needles: Map<string, EngraveSet>;
  levers: Map<string, EngraveSet>;
  glow: THREE.Texture;
} | null = null;

/** load fonts and draw the shared engraving textures (await once in setup) */
export function compassReady(): Promise<void> {
  if (!READY)
    READY = (async () => {
      await loadFonts();
      await document.fonts.load(`700 64px ${FONT_SERIF}`);
      await document.fonts.load(`500 64px ${FONT_MONO}`);
      const g = cv(128, 128);
      const gc = g.getContext('2d')!;
      const rg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,255,255,1)');
      rg.addColorStop(0.25, 'rgba(255,255,255,0.35)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      gc.fillStyle = rg;
      gc.fillRect(0, 0, 128, 128);
      TX = {
        brass: brassSurface(true),
        brassFlat: brassSurface(false),
        dial: dialSet(),
        merid: meridSet(),
        quads: new Map(),
        needles: new Map(),
        levers: new Map(),
        glow: tex(g, false),
      };
    })();
  return READY;
}
function quadTex(word: string) {
  let s = TX!.quads.get(word);
  if (!s) TX!.quads.set(word, (s = quadSet(word)));
  return s;
}
function leverTex(word: string) {
  let s = TX!.levers.get(word);
  if (!s) TX!.levers.set(word, (s = leverSet(word)));
  return s;
}
function needleTex(word: string, turned = false) {
  const key = (turned ? '~' : '') + word;
  let s = TX!.needles.get(key);
  if (!s) TX!.needles.set(key, (s = needleSet(word, turned)));
  return s;
}

// ---------------------------------------------------------------- the moonlit environment
const envCache = new WeakMap<THREE.WebGLRenderer, THREE.Texture>();
/** a PMREM night sky for the brass: a dark gradient, a bright moon with a halo, a faint warm horizon */
export function moonEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const hit = envCache.get(renderer);
  if (hit) return hit;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `varying vec3 vD;
        void main(){
          float y = vD.y;
          vec3 zen = vec3(0.014, 0.016, 0.024);
          vec3 hor = vec3(0.040, 0.044, 0.056);
          vec3 c = mix(hor, zen, smoothstep(0.0, 0.7, y));
          // a faint warm glow along the horizon (the world's lit edge, distant nests)
          c += vec3(0.11, 0.06, 0.025) * exp(-abs(y + 0.02) * 14.0);
          // the ground below: dark
          c = mix(c, vec3(0.006, 0.007, 0.008), smoothstep(0.0, -0.15, y));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }),
  );
  scene.add(sky);
  const moonDir = new THREE.Vector3(-0.55, 0.62, 0.55).normalize();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 1.0, 1.06).multiplyScalar(60) }));
  moon.position.copy(moonDir).multiplyScalar(40);
  scene.add(moon);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.66, 0.8).multiplyScalar(0.9) }));
  halo.position.copy(moonDir).multiplyScalar(44);
  scene.add(halo);
  // a soft overhead skylight panel and a warm low card (glow from the nests / warm star)
  const card = (w: number, h: number, pos: THREE.Vector3, col: THREE.Color) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  card(40, 40, new THREE.Vector3(0, 30, 0), new THREE.Color(0.07, 0.075, 0.09));
  // warm: a big soft card low on the right (the nests' glow, the warm star) and a warm floor bounce
  card(26, 10, new THREE.Vector3(28, 4, 8), new THREE.Color(1.0, 0.6, 0.28).multiplyScalar(0.55));
  card(30, 30, new THREE.Vector3(0, -26, 6), new THREE.Color(0.5, 0.32, 0.16).multiplyScalar(0.25));
  card(16, 3, new THREE.Vector3(-24, 6, -26), new THREE.Color(0.6, 0.64, 0.75).multiplyScalar(0.4));
  if (BRASS_ON) {
    // light the reflection, not the object (a tabletop photographer's cards): a long cool strip high on the left
    // draws the line of light down every ring and tube; a broad dim fill in front keeps the shadow side brass, not
    // black; a warm strip low on the right is the warm star's side. Between them the sky stays dark: the contrast
    // is what reads as polished metal.
    const L = BRASS_LOOK;
    if (L.strip > 0) card(5, 34, new THREE.Vector3(-26, 22, 14), new THREE.Color(0.78, 0.86, 1.0).multiplyScalar(L.strip));
    if (L.strip > 0) card(3, 22, new THREE.Vector3(20, 26, -22), new THREE.Color(0.8, 0.86, 1.0).multiplyScalar(L.strip * 0.45));
    if (L.fill > 0) card(30, 22, new THREE.Vector3(4, 10, 34), new THREE.Color(0.62, 0.68, 0.84).multiplyScalar(L.fill));
    if (L.warm > 0) card(20, 3, new THREE.Vector3(30, -3, 16), new THREE.Color(1.0, 0.62, 0.3).multiplyScalar(L.warm));
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.02).texture;
  pm.dispose();
  envCache.set(renderer, env);
  return env;
}

// ---------------------------------------------------------------- materials
type MatKey = 'brass' | 'brassDark' | 'brassPolished' | 'dial' | 'quad' | 'needle' | 'lever' | 'merid' | 'bone' | 'glass' | 'jewel' | 'star' | 'pip' | 'lacquer';

const LIGHT_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main(){
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    #ifdef USE_INSTANCING
      mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    #else
      vN = normalize(normalMatrix * normal);
    #endif
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const LIGHT_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uK, uBody, uEdge, uInkK; uniform sampler2D uInk;
  varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main(){
    vec3 n = normalize(vN); vec3 v = normalize(vV);
    float ndv = abs(dot(n, v));
    float fr = pow(max(1.0 - ndv, 0.0), 2.5);
    float ink = texture2D(uInk, vUv).a;
    vec3 c = uColor * (uBody + uEdge * fr + uInkK * ink) * uK;
    gl_FragColor = vec4(c, 1.0);
  }`;

/** the grown variant's material: the same surfaces drawn in Cherenkov light (edges and engraving glow) */
function lightMat(ink: THREE.Texture | null, body: number, edge: number, inkK: number) {
  const m = new THREE.ShaderMaterial({
    vertexShader: LIGHT_VERT,
    fragmentShader: LIGHT_FRAG,
    uniforms: {
      uColor: { value: COMPASS_TINT.grown.clone() },
      uK: { value: 1 },
      uBody: { value: body },
      uEdge: { value: edge },
      uInkK: { value: inkK },
      uInk: { value: ink ?? BLANK() },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  m.userData.light = { body, edge, inkK };
  return m;
}
let blank: THREE.Texture | null = null;
const BLANK = () => {
  if (!blank) {
    blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blank.needsUpdate = true;
  }
  return blank;
};

interface MatSet {
  m: Record<MatKey, THREE.Material>;
  /** the needle's two engravings: [reads with the tip to the right, turned for the tip to the left] */
  needleSets: [EngraveSet, EngraveSet];
  /** materials whose emissive follows glow (paint, pips) */
  lum: THREE.Material[];
  variant: CompassVariant;
}

function makeMats(variant: CompassVariant, words: { smart: string; wants: string }): MatSet {
  const T = TX!;
  const paint = COMPASS_TINT[variant];
  const q = quadTex(words.smart);
  const nd = needleTex(words.wants);
  const lv = leverTex(words.smart);
  if (variant === 'grown') {
    const m: Record<MatKey, THREE.Material> = {
      brass: lightMat(null, 0.05, 1.3, 0),
      brassDark: lightMat(null, 0.04, 1.0, 0),
      brassPolished: lightMat(null, 0.06, 1.6, 0),
      dial: lightMat(T.dial.ink, 0.035, 0.6, 1.4),
      quad: lightMat(q.ink, 0.04, 0.8, 1.6),
      needle: lightMat(nd.ink, 0.25, 1.2, 3.0),
      lever: lightMat(lv.ink, 0.08, 1.4, 2.4),
      merid: lightMat(T.merid.ink, 0.06, 1.2, 1.6),
      bone: lightMat(null, 0.1, 1.6, 0),
      glass: lightMat(null, 0.0, 0.35, 0),
      jewel: lightMat(null, 0.6, 2.0, 0),
      star: lightMat(null, 0.0, 0.0, 0),
      pip: lightMat(null, 0.8, 1.0, 0),
      lacquer: lightMat(null, 0.03, 0.9, 0),
    };
    return { m, lum: [m.needle, m.pip, m.jewel], variant, needleSets: [nd, needleTex(words.wants, true)] };
  }
  const tint = BRASS[variant];
  const brass = (rough: number, flat = false, dark = 1) => {
    const s = flat ? T.brassFlat : T.brass;
    const mat = new THREE.MeshPhysicalMaterial({
      color: tint.clone().multiplyScalar(dark),
      metalness: 1,
      roughness: rough,
      map: s.albedo,
      roughnessMap: s.rough,
      bumpMap: s.bump,
      bumpScale: 0.6,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    });
    if (BRASS_ON) {
      const L = BRASS_LOOK;
      mat.roughness = rough * L.rough;
      mat.metalnessMap = s.rough; // B = metalness: the oxide patches are not metal
      mat.bumpScale = 0.6 * L.ring;
      // turned parts: u runs round the turning on every lathe, torus, tube and cylinder here, so the highlight
      // stretches along v (across the tool marks), as on a real turned ring
      mat.anisotropy = flat ? L.aniso * 0.6 : L.aniso;
      mat.anisotropyRotation = Math.PI / 2;
      mat.clearcoat = L.lacquer;
      mat.clearcoatRoughness = L.lacquerRough;
    }
    mat.userData.envK = 1;
    mat.vertexColors = ROOM_ON && ROOM_LOOK.patina > 0; // the patina in the recesses (buildParts paints it)
    // the polished parts mirror the window nearly whole; the turned ones draw it out across their tool marks
    return roomPatch(mat, rough < 0.9 ? { turn: ROOM_LOOK.turnPolished, key: 'polished' } : { turn: ROOM_LOOK.turn, key: 'turned' });
  };
  const plate = (set: EngraveSet, o: THREE.MeshPhysicalMaterialParameters) => {
    const mat = new THREE.MeshPhysicalMaterial({ map: set.albedo, roughnessMap: set.rough, bumpMap: set.bump, bumpScale: 1.2, ...o });
    mat.userData.envK = 1;
    return mat;
  };
  const ROOM_SCALE = ROOM_ON && ROOM_LOOK.scale > 0;
  const lumNeedle = new THREE.Color(paint).multiplyScalar(1);
  const m: Record<MatKey, THREE.Material> = {
    brass: brass(1, false),
    brassDark: brass(1, false, 0.62),
    brassPolished: brass(0.55, false),
    // with the room on, the card's rim is an engraved brass chapter ring (the roughness map's B is its metalness)
    dial: roomPatch(plate(T.dial, { color: BRASS_ON ? new THREE.Color(BRASS_LOOK.ivory) : 0xffffff, metalness: ROOM_SCALE ? 1 : 0, metalnessMap: ROOM_SCALE ? T.dial.rough : null, roughness: 1, clearcoat: 0.3, clearcoatRoughness: 0.4 }), { turn: ROOM_LOOK.turnScale, lacquer: 0, radial: true, key: 'scale' }),
    quad: plate(q, { color: 0xffffff, metalness: 0, roughness: 1, clearcoat: 0.45, clearcoatRoughness: 0.3 }),
    needle: plate(nd, { color: 0xffffff, metalness: 0.2, roughness: 1, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: lumNeedle, emissiveMap: nd.lum, emissiveIntensity: 1.2 }),
    merid: roomPatch(plate(T.merid, { color: tint.clone().multiplyScalar(1.05), metalness: 1, roughness: 1 }), { turn: ROOM_LOOK.turnPlate, key: 'plate' }),
    lever: roomPatch(plate(lv, { color: tint.clone().multiplyScalar(1.1), metalness: 0.92, roughness: 1, clearcoat: 0.4, clearcoatRoughness: 0.2 }), { turn: ROOM_LOOK.turnPlate, key: 'plate' }),
    bone: (() => {
      const b = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#D9CDB4'), roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#fff4e0') });
      b.userData.envK = 0.6;
      return b;
    })(),
    glass: GLASS_ON ? domeGlass() : addGlass({ envK: 1.3 }),
    jewel: (() => {
      const j = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(paint).multiplyScalar(0.4), roughness: 0.05, metalness: 0, clearcoat: 1, emissive: paint.clone(), emissiveIntensity: 0.6 });
      j.userData.envK = 1.4;
      return j;
    })(),
    star: new THREE.MeshBasicMaterial({ color: new THREE.Color(CN.ember).multiplyScalar(variant === 'birds' ? 3 : 0) }),
    pip: (() => {
      const p = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.08, 0.07, 0.06), roughness: 0.15, metalness: 0, clearcoat: 1, emissive: paint.clone(), emissiveIntensity: 0 });
      p.userData.envK = 1;
      return p;
    })(),
    lacquer: (() => {
      const l = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.02, 0.02, 0.022), roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
      l.userData.envK = 1;
      return l;
    })(),
  };
  return { m, lum: [m.needle, m.jewel], variant, needleSets: [nd, needleTex(words.wants, true)] };
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
/** point a needle material at one of its two engravings */
function setNeedleSet(mat: THREE.Material, set: EngraveSet) {
  const sm = mat as THREE.ShaderMaterial;
  if (sm.uniforms?.uInk) {
    sm.uniforms.uInk.value = set.ink;
    return;
  }
  const pm = mat as THREE.MeshPhysicalMaterial;
  if (pm.map === set.albedo) return;
  pm.map = set.albedo;
  pm.roughnessMap = set.rough;
  pm.bumpMap = set.bump;
  pm.emissiveMap = set.lum ?? null;
}

function applyEnv(mats: Iterable<THREE.Material>, env: THREE.Texture, k: number) {
  for (const m of mats) {
    const s = m as THREE.MeshStandardMaterial;
    if ('envMap' in s && (s as any).isMeshStandardMaterial) {
      s.envMap = env;
      s.envMapIntensity = (s.userData.envK ?? 1) * k;
      s.needsUpdate = true;
    } else if ((m as any).isMeshPhysicalMaterial) {
      s.envMap = env;
      s.envMapIntensity = (s.userData.envK ?? 1) * k;
      s.needsUpdate = true;
    }
  }
}

// ---------------------------------------------------------------- geometry
type Move = 'none' | 'gimbal' | 'dial' | 'needle' | 'lever';
interface Part {
  name: string;
  geo: THREE.BufferGeometry;
  mat: MatKey;
  move: Move;
}

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

function lathe(pts: [number, number][], seg: number) {
  const g = new THREE.LatheGeometry(
    pts.map(([r, y]) => V2(Math.max(0.0001, r), y)),
    seg,
  );
  return g;
}
/** remap a geometry's uvs from its position (planar, xy of the given axes) */
function planarUV(g: THREE.BufferGeometry, fn: (p: THREE.Vector3) => [number, number]) {
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const [a, b] = fn(v);
    uv[i * 2] = a;
    uv[i * 2 + 1] = b;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function buildParts(lod: 'hero' | 'small'): Part[] {
  const S = lod === 'hero' ? 1 : 0.4;
  const seg = (n: number) => Math.max(8, Math.round(n * S));
  const P: Part[] = [];
  const PATINA = ROOM_ON && ROOM_LOOK.patina > 0;
  const patinaTint = new THREE.Color(ROOM_LOOK.patinaTint);
  /**
   * `prof` (a lathe's profile) paints the patina: the vertex colour goes from white to `patinaTint` in the profile's
   * inside corners (coves, the foot of a bead, under a lip). Every brass part gets a colour (white without a profile).
   */
  const add = (name: string, geo: THREE.BufferGeometry, mat: MatKey, move: Move = 'none', prof?: [number, number][], profFlip = false) => {
    if (PATINA && (mat === 'brass' || mat === 'brassDark' || mat === 'brassPolished')) {
      const n = geo.getAttribute('position').count;
      const col = new Float32Array(n * 3).fill(1);
      if (prof) {
        const m = prof.length;
        const cav = new Float32Array(m);
        for (let j = 1; j < m - 1; j++) {
          const ax = prof[j][0] - prof[j - 1][0];
          const ay = prof[j][1] - prof[j - 1][1];
          const bx = prof[j + 1][0] - prof[j][0];
          const by = prof[j + 1][1] - prof[j][1];
          const l = Math.hypot(ax, ay) * Math.hypot(bx, by) || 1;
          // travelling along the profile with the outside on the right (on the left with `profFlip`): a negative
          // turn is an inside corner
          cav[j] = Math.max(0, Math.min(1, (((profFlip ? 1 : -1) * (ax * by - ay * bx)) / l) * 1.6));
        }
        const c = new THREE.Color();
        for (let k = 0; k < n; k++) {
          const j = k % m;
          const v = Math.max(cav[j], 0.35 * Math.max(cav[Math.max(0, j - 1)], cav[Math.min(m - 1, j + 1)]));
          c.setRGB(1, 1, 1).lerp(patinaTint, v * ROOM_LOOK.patina);
          col[k * 3] = c.r;
          col[k * 3 + 1] = c.g;
          col[k * 3 + 2] = c.b;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    P.push({ name, geo, mat, move });
  };

  // ---- plinth: a turned foot, cove, bead, waisted column, collar
  const plinth: [number, number][] = [
    [0, 0],
    [0.3, 0],
    [0.306, 0.006],
    [0.306, 0.02],
    [0.296, 0.028],
    [0.284, 0.03],
    [0.27, 0.04],
    [0.235, 0.062],
    [0.215, 0.072],
    [0.214, 0.084],
    [0.205, 0.09],
    [0.19, 0.092],
    [0.15, 0.1],
    [0.11, 0.112],
    [0.085, 0.13],
    [0.072, 0.16],
    [0.07, 0.19],
    [0.076, 0.2],
    [0.09, 0.205],
    [0.092, 0.218],
    [0.08, 0.226],
    [0.062, 0.232],
    [0, 0.234],
  ];
  add('plinth', lathe(plinth, seg(96)), 'brass', 'none', plinth);
  // a dark recessed band (lacquer) under the foot bead for contrast
  add('band', lathe([[0.2155, 0.073], [0.217, 0.078], [0.2155, 0.083]], seg(96)), 'brassDark');

  // ---- the yoke: a U-shaped fork from the collar up to the gimbal pivots at +-YOKE_X
  const yoke = new THREE.CatmullRomCurve3([V(-YOKE_X, BOWL_Y, 0), V(-YOKE_X + 0.01, BOWL_Y - 0.12, 0), V(-0.25, 0.27, 0), V(-0.08, 0.232, 0), V(0, 0.228, 0), V(0.08, 0.232, 0), V(0.25, 0.27, 0), V(YOKE_X - 0.01, BOWL_Y - 0.12, 0), V(YOKE_X, BOWL_Y, 0)]);
  add('yoke', new THREE.TubeGeometry(yoke, seg(96), 0.021, seg(14), false), 'brass');
  // pivot bosses (where the gimbal and meridian ring meet the fork)
  for (const s of [-1, 1]) {
    const boss = new THREE.CylinderGeometry(0.03, 0.03, 0.05, seg(24));
    boss.rotateZ(Math.PI / 2);
    boss.translate(s * YOKE_X, BOWL_Y, 0);
    add('boss', boss, 'brassPolished');
    const cap = new THREE.SphereGeometry(0.022, seg(16), seg(10));
    cap.translate(s * (YOKE_X + 0.028), BOWL_Y, 0);
    add('bossCap', cap, 'brassPolished');
    // gimbal pin from the boss to the ring
    const pin = new THREE.CylinderGeometry(0.008, 0.008, YOKE_X - 0.315, seg(10));
    pin.rotateZ(Math.PI / 2);
    pin.translate(s * (0.315 + (YOKE_X - 0.315) / 2), BOWL_Y, 0);
    add('pin', pin, 'brassDark');
  }

  // ---- the gimbal ring and the bowl (both rock in the gimbal)
  const gring = new THREE.TorusGeometry(0.315, 0.011, seg(12), seg(96));
  gring.rotateX(Math.PI / 2);
  gring.translate(0, BOWL_Y, 0);
  add('gimbalRing', gring, 'brassPolished', 'gimbal');
  for (const s of [-1, 1]) {
    const pin = new THREE.CylinderGeometry(0.007, 0.007, 0.05, seg(10));
    pin.rotateX(Math.PI / 2);
    pin.translate(0, BOWL_Y, s * (0.29 + 0.0));
    add('bowlPin', pin, 'brassDark', 'gimbal');
  }
  // the bowl: outer skin from the bottom to the rim, a rolled lip, the inner wall
  const bowl: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    bowl.push([Math.sin(a) * BOWL_R, BOWL_Y - 0.13 + (1 - Math.cos(a)) * 0.13 - 0.0]);
  }
  bowl.unshift([0, BOWL_Y - 0.135]);
  bowl.push([BOWL_R + 0.004, BOWL_Y + 0.004], [BOWL_R - 0.002, BOWL_Y + 0.012], [DIAL_R + 0.012, BOWL_Y + 0.012], [DIAL_R + 0.006, DIAL_Y]);
  add('bowl', lathe(bowl, seg(96)), 'brass', 'gimbal', bowl);
  // a finial knob under the bowl (the gimbal weight)
  add('bowlKnob', lathe([[0, BOWL_Y - 0.175], [0.018, BOWL_Y - 0.17], [0.026, BOWL_Y - 0.155], [0.02, BOWL_Y - 0.138], [0, BOWL_Y - 0.134]], seg(24)), 'brassPolished', 'gimbal');

  // ---- the card (rotates with `mark`), the warm star inlay, the needle and its jewel
  const dial = new THREE.CircleGeometry(DIAL_R + 0.006, seg(128));
  dial.rotateX(-Math.PI / 2);
  dial.translate(0, DIAL_Y, 0);
  // CircleGeometry uv: u = x/r, v = y/r mapped to 0..1; after rotateX(-PI/2) canvas top = -z (back)
  add('dial', dial, 'dial', 'dial');
  // the warm star (birds): an 8-point star inlaid at the card's front
  {
    const sh = new THREE.Shape();
    const n = 8;
    for (let k = 0; k <= n * 2; k++) {
      const a = (k / (n * 2)) * Math.PI * 2;
      const r = k % 2 === 0 ? 0.019 : 0.0075;
      const x = Math.sin(a) * r;
      const y = Math.cos(a) * r;
      if (k === 0) sh.moveTo(x, y);
      else sh.lineTo(x, y);
    }
    const g = new THREE.ShapeGeometry(sh);
    g.rotateX(-Math.PI / 2);
    g.translate(0, DIAL_Y + 0.0015, DIAL_R * 0.62);
    add('star', g, 'star', 'dial');
  }
  // the needle: a spear, black lacquer, luminous word and tip; brass tail weight
  {
    const L0 = -0.175;
    const L1 = 0.215;
    const sh = new THREE.Shape();
    sh.moveTo(L1, 0);
    sh.lineTo(L1 - 0.06, 0.022);
    sh.lineTo(0.02, 0.03);
    sh.lineTo(L0 + 0.03, 0.022);
    sh.lineTo(L0, 0.034);
    sh.lineTo(L0 - 0.012, 0.0);
    sh.lineTo(L0, -0.034);
    sh.lineTo(L0 + 0.03, -0.022);
    sh.lineTo(0.02, -0.03);
    sh.lineTo(L1 - 0.06, -0.022);
    sh.lineTo(L1, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 });
    planarUV(g, (p) => [(p.x - (L0 - 0.012)) / (L1 - (L0 - 0.012)), (p.y + 0.034) / 0.068]);
    // shape x -> local +z (tip forward), shape y -> local x, extrusion -> up
    g.rotateX(-Math.PI / 2);
    g.rotateY(-Math.PI / 2);
    g.translate(0, NEEDLE_Y, 0);
    add('needle', g, 'needle', 'needle');
    const jewel = new THREE.SphereGeometry(0.016, seg(20), seg(12), 0, Math.PI * 2, 0, Math.PI / 2);
    jewel.translate(0, NEEDLE_Y + 0.006, 0);
    add('jewel', jewel, 'jewel', 'needle');
    const collar = new THREE.CylinderGeometry(0.02, 0.022, 0.008, seg(24));
    collar.translate(0, NEEDLE_Y + 0.004, 0);
    add('collar', collar, 'brassPolished', 'needle');
  }
  // the bezel: a knurled ring holding the glass, and the dome
  {
    const bez: [number, number][] = [
      [DIAL_R + 0.004, BOWL_Y + 0.012],
      [DIAL_R + 0.004, BOWL_Y + 0.026],
      [DIAL_R + 0.014, BOWL_Y + 0.034],
      [BOWL_R + 0.01, BOWL_Y + 0.032],
      [BOWL_R + 0.016, BOWL_Y + 0.022],
      [BOWL_R + 0.016, BOWL_Y + 0.012],
      [BOWL_R + 0.006, BOWL_Y + 0.008],
    ];
    add('bezel', lathe(bez, seg(128)), 'brassPolished', 'gimbal', bez, true);
    const Rs = 0.34;
    const base = DIAL_R + 0.006;
    const th = Math.asin(base / Rs);
    const dome = new THREE.SphereGeometry(Rs, seg(96), seg(32), 0, Math.PI * 2, 0, th);
    dome.translate(0, BOWL_Y + 0.03 - Rs * Math.cos(th), 0);
    add('dome', dome, 'glass', 'gimbal');
  }

  // ---- the meridian ring: a flat engraved band arching over the dome, facing front
  {
    const sh = new THREE.Shape();
    const r0 = MERID_R - MERID_W;
    const r1 = MERID_R;
    sh.absarc(0, 0, r1, 0, Math.PI, false);
    sh.absarc(0, 0, r0, Math.PI, 0, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: seg(96) });
    planarUV(g, (p) => {
      const a = Math.atan2(p.y, p.x);
      const r = Math.hypot(p.x, p.y);
      return [1 - Math.min(1, Math.max(0, a / Math.PI)), (r - r0) / (r1 - r0)];
    });
    g.translate(0, BOWL_Y, -0.01);
    add('meridian', g, 'merid');
    // its feet onto the bosses
    for (const s of [-1, 1]) {
      const f = new THREE.BoxGeometry(0.03, 0.03, 0.03);
      f.translate(s * (MERID_R - MERID_W / 2), BOWL_Y + 0.008, 0);
      add('meridFoot', f, 'brassPolished');
    }
    // the throne (a pierced crest) and the shackle ring at the top
    const cr = new THREE.Shape();
    cr.moveTo(-0.05, 0);
    cr.bezierCurveTo(-0.05, 0.03, -0.03, 0.035, -0.022, 0.05);
    cr.bezierCurveTo(-0.018, 0.062, -0.01, 0.07, 0, 0.074);
    cr.bezierCurveTo(0.01, 0.07, 0.018, 0.062, 0.022, 0.05);
    cr.bezierCurveTo(0.03, 0.035, 0.05, 0.03, 0.05, 0);
    cr.lineTo(-0.05, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0.036, 0.012, 0, Math.PI * 2, true);
    cr.holes.push(hole);
    const cg = new THREE.ExtrudeGeometry(cr, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: seg(16) });
    cg.translate(0, BOWL_Y + MERID_R - 0.004, -0.008);
    add('crest', cg, 'brassPolished');
    const shackle = new THREE.TorusGeometry(0.03, 0.0055, seg(10), seg(40));
    shackle.translate(0, BOWL_Y + MERID_R + 0.098, 0);
    add('shackle', shackle, 'brassPolished');
  }

  // ---- the throttle: bracket, quadrant frame, enamel face, pips, lever with bone grip.
  // Built in the pivot's own frame (x along the 3 o'clock lever, y up, z out of the face),
  // then placed by THR_FRAME (pivot position + a yaw toward the front-right).
  {
    const M = THR_FRAME;
    const fixed = (name: string, g: THREE.BufferGeometry, mat: MatKey) => add(name, g.applyMatrix4(M), mat);
    // bracket from the yoke's right arm to the back of the quadrant
    const pivW = V(0, 0, -0.03).applyMatrix4(M);
    const br = new THREE.CatmullRomCurve3([V(YOKE_X - 0.01, BOWL_Y - 0.14, 0), V(YOKE_X + 0.02, BOWL_Y - 0.16, 0.03), pivW]);
    add('bracket', new THREE.TubeGeometry(br, seg(24), 0.014, seg(10), false), 'brass');
    const a0 = (THR_A0 - 6) * (Math.PI / 180);
    const a1 = (THR_A1 + 6) * (Math.PI / 180);
    const frame = new THREE.Shape();
    frame.moveTo(Math.cos(a0) * 0.05, Math.sin(a0) * 0.05);
    frame.absarc(0, 0, THR_R + 0.02, a0, a1, false);
    frame.absarc(0, 0, 0.05, a1, a0, true);
    const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: seg(48) });
    fg.translate(0, 0, -0.03);
    fixed('quadFrame', fg, 'brass');
    // the enamel face, proud of the frame's front (frame front cap at z = -0.004)
    const face = new THREE.Shape();
    const b0 = (THR_A0 - 3) * (Math.PI / 180);
    const b1 = (THR_A1 + 3) * (Math.PI / 180);
    face.moveTo(Math.cos(b0) * 0.07, Math.sin(b0) * 0.07);
    face.absarc(0, 0, THR_R, b0, b1, false);
    face.absarc(0, 0, 0.07, b1, b0, true);
    const facG = new THREE.ShapeGeometry(face, seg(48));
    // canvas covers x 0..R, y 0..R (texture y up): u = x / R, v = y / R
    planarUV(facG, (p) => [p.x / THR_R, p.y / THR_R]);
    facG.translate(0, 0, -0.0022);
    fixed('quadFace', facG, 'quad');
    // pips: little glass lamps along the arc (lit by smart)
    for (let k = 0; k < THR_PIPS; k++) {
      const a = (THR_A0 + ((THR_A1 - THR_A0) * k) / (THR_PIPS - 1)) * (Math.PI / 180);
      const g = new THREE.SphereGeometry(0.0085, seg(14), seg(8), 0, Math.PI * 2, 0, Math.PI / 2);
      g.rotateX(Math.PI / 2);
      g.translate(Math.cos(a) * THR_R * 0.82, Math.sin(a) * THR_R * 0.82, -0.0018);
      fixed('pip' + k, g, 'pip');
    }
    // the pivot hub
    const hub = new THREE.CylinderGeometry(0.03, 0.034, 0.03, seg(28));
    hub.rotateX(Math.PI / 2);
    hub.translate(0, 0, 0.004);
    fixed('hub', hub, 'brassPolished');
    // the lever (in the pivot frame; the instrument turns it about z): a tapered blade along +x, a bone grip
    const bl = new THREE.Shape();
    bl.moveTo(-0.045, -0.027);
    bl.lineTo(THR_R - 0.01, -0.016);
    bl.quadraticCurveTo(THR_R + 0.035, 0, THR_R - 0.01, 0.016);
    bl.lineTo(-0.045, 0.027);
    bl.quadraticCurveTo(-0.065, 0, -0.045, -0.027);
    const blg = new THREE.ExtrudeGeometry(bl, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 8 });
    planarUV(blg, (p) => [(p.x + 0.065) / (THR_R + 0.1), (p.y + 0.027) / 0.054]);
    blg.translate(0, 0, 0.018);
    add('lever', blg, 'lever', 'lever');
    const nut = new THREE.CylinderGeometry(0.016, 0.016, 0.014, 6);
    nut.rotateX(Math.PI / 2);
    nut.translate(0, 0, 0.034);
    add('nut', nut, 'brassPolished', 'lever');
    // the grip: turned bone, sticking out of the face toward the viewer (+z)
    const grip: [number, number][] = [
      [0, 0],
      [0.012, 0],
      [0.012, 0.012],
      [0.02, 0.022],
      [0.024, 0.045],
      [0.021, 0.062],
      [0.012, 0.07],
      [0, 0.072],
    ];
    const gg = lathe(grip, seg(28));
    gg.rotateX(Math.PI / 2);
    gg.translate(THR_R - 0.005, 0, 0.03);
    add('grip', gg, 'bone', 'lever');
    const ferrule = new THREE.CylinderGeometry(0.0135, 0.0135, 0.012, seg(20));
    ferrule.rotateX(Math.PI / 2);
    ferrule.translate(THR_R - 0.005, 0, 0.034);
    add('ferrule', ferrule, 'brassPolished', 'lever');
  }
  return P;
}

// ---------------------------------------------------------------- the instrument
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();

export class MindInstrument {
  static readonly H = 1.0;
  static readonly DIAL_R = DIAL_R;
  readonly group = new THREE.Group();
  readonly variant: CompassVariant;
  /** resolves when ready (compassReady() + build) */
  readonly ready: Promise<void>;
  private mats!: MatSet;
  private gimX = new THREE.Group();
  private gimZ = new THREE.Group();
  private dialPivot = new THREE.Group();
  private needlePivot = new THREE.Group();
  private leverPivot = new THREE.Group();
  private pips: THREE.MeshPhysicalMaterial[] = [];
  private pipLight: THREE.ShaderMaterial[] = [];
  private built = false;
  private lastBearing = 0;
  private lastMark = 0;

  constructor(o: { variant?: CompassVariant; words?: { smart?: string; wants?: string } } = {}) {
    this.variant = o.variant ?? 'alien';
    const words = { smart: o.words?.smart ?? COMPASS.smart, wants: o.words?.wants ?? COMPASS.wants };
    this.group.name = `mind-instrument-${this.variant}`;
    this.ready = compassReady().then(() => this.build(words));
    if (TX) this.build(words);
  }

  private build(words: { smart: string; wants: string }) {
    if (this.built) return;
    this.built = true;
    this.mats = makeMats(this.variant, words);
    const piv = V(0, BOWL_Y, 0);
    this.gimX.position.copy(piv);
    this.group.add(this.gimX);
    this.gimX.add(this.gimZ);
    this.dialPivot.position.set(0, 0, 0);
    this.gimZ.add(this.dialPivot);
    this.needlePivot.position.set(0, 0, 0);
    this.gimZ.add(this.needlePivot);
    this.leverPivot.position.copy(THR_PIVOT);
    this.group.add(this.leverPivot);
    const grown = this.variant === 'grown';
    for (const p of buildParts('hero')) {
      let mat = this.mats.m[p.mat];
      if (p.name.startsWith('pip')) {
        mat = mat.clone();
        if (grown) this.pipLight.push(mat as THREE.ShaderMaterial);
        else this.pips.push(mat as THREE.MeshPhysicalMaterial);
        (mat as THREE.Material).userData = { ...this.mats.m.pip.userData };
      }
      if (p.mat === 'star' && this.variant !== 'birds') continue;
      const mesh = new THREE.Mesh(p.geo, mat);
      mesh.name = p.name;
      if (!grown) {
        mesh.castShadow = p.mat !== 'glass';
        mesh.receiveShadow = true;
      }
      if (p.mat === 'glass') mesh.renderOrder = 2;
      if (p.name === 'needle') {
        // keep WANTS reading left to right: when the tip points left on screen, show the turned word
        const sets = this.mats.needleSets;
        mesh.onBeforeRender = (_r, _s, cam) => {
          _a.set(0, NEEDLE_Y - BOWL_Y, -0.15).applyMatrix4(this.needlePivot.matrixWorld).project(cam);
          _b.set(0, NEEDLE_Y - BOWL_Y, 0.2).applyMatrix4(this.needlePivot.matrixWorld).project(cam);
          const dx = (_b.x - _a.x) * (cam as THREE.PerspectiveCamera).aspect;
          const len = Math.hypot(dx, _b.y - _a.y) || 1;
          setNeedleSet(mesh.material as THREE.Material, sets[dx < -0.1 * len ? 1 : 0]);
        };
      }
      switch (p.move) {
        case 'gimbal':
          mesh.position.copy(piv).negate();
          this.gimZ.add(mesh);
          break;
        case 'dial':
          mesh.position.copy(piv).negate();
          this.dialPivot.add(mesh);
          break;
        case 'needle':
          mesh.position.copy(piv).negate();
          this.needlePivot.add(mesh);
          break;
        case 'lever':
          this.leverPivot.add(mesh);
          break;
        default:
          this.group.add(mesh);
      }
    }
    this.update(0, {});
  }

  setEnv(env: THREE.Texture, k = 1) {
    if (!this.built) {
      this.ready.then(() => this.setEnv(env, k));
      return;
    }
    applyEnv([...Object.values(this.mats.m), ...this.pips], env, k);
  }

  /** the needle's bearing (rad) that points it at a world target */
  bearingTo(target: THREE.Vector3): number {
    this.group.updateMatrixWorld(true);
    const local = this.gimZ.worldToLocal(_v.copy(target));
    return Math.atan2(local.x, local.z);
  }

  update(t: number, p: InstrumentPose) {
    if (!this.built) return;
    const smart = Math.max(0, Math.min(1, p.smart ?? 0));
    const glow = p.glow ?? 1;
    const kick = p.kick ?? 0;
    const sway = p.sway ?? 0;
    // the gimbal rocks gently (engine power); the needle is compensated below
    this.gimX.rotation.x = sway * 0.06 * Math.sin(t * 5.3) + kick * 0.02 * Math.sin(t * 31);
    this.gimZ.rotation.z = sway * 0.05 * Math.sin(t * 4.1 + 1.3);
    this.dialPivot.rotation.y = p.mark ?? 0;
    let bearing = p.wants ?? 0;
    if (p.wantsAt) bearing = this.bearingTo(p.wantsAt);
    const tw = p.twitch ?? 0;
    if (tw > 0) bearing += tw * (0.35 * noise1(t * 7.0, 3) + 0.12 * noise1(t * 23.0, 5));
    this.needlePivot.rotation.y = bearing;
    this.lastBearing = bearing;
    this.lastMark = p.mark ?? 0;
    // the lever: rotates about z through the sweep; a shudder on a kick
    const ang = THR_A0 + (THR_A1 - THR_A0) * smart;
    this.leverPivot.rotation.set(0, THR_YAW, (ang * Math.PI) / 180 + kick * 0.012 * Math.sin(t * 40), 'YZX');
    // pips light as the lever passes them; the luminous paint follows glow
    const n = this.pips.length || this.pipLight.length;
    for (let k = 0; k < n; k++) {
      const at = k / (THR_PIPS - 1);
      const lit = Math.max(0, Math.min(1, (smart - at) * 10 + 0.6)) * (smart > 0.001 || k === 0 ? 1 : 0.35);
      if (this.pips[k]) this.pips[k].emissiveIntensity = (0.15 + 3.2 * lit + 2.5 * kick * lit) * glow;
      if (this.pipLight[k]) (this.pipLight[k].uniforms.uK.value as number) = (0.15 + 3 * lit + 2 * kick * lit) * glow;
    }
    if (this.variant === 'grown') {
      for (const m of Object.values(this.mats.m)) {
        const s = m as THREE.ShaderMaterial;
        if (s.uniforms?.uK && !this.pipLight.includes(s)) s.uniforms.uK.value = glow * (1 + 0.6 * kick);
      }
    } else {
      const nm = this.mats.m.needle as THREE.MeshPhysicalMaterial;
      nm.emissiveIntensity = 1.4 * glow;
      (this.mats.m.jewel as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.6 * glow;
    }
  }

  anchor(name: 'needle' | 'needleTip' | 'dial' | 'throttle' | 'quadrant' | 'smartLabel' | 'dome' | 'crest' | 'base', out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    switch (name) {
      case 'needle':
        return this.needlePivot.localToWorld(out.set(0, NEEDLE_Y - BOWL_Y, 0));
      case 'needleTip':
        return this.needlePivot.localToWorld(out.set(0, NEEDLE_Y - BOWL_Y, 0.215));
      case 'dial':
        return this.gimZ.localToWorld(out.set(0, DIAL_Y - BOWL_Y, 0));
      case 'throttle':
        return this.leverPivot.localToWorld(out.set(THR_R - 0.005, 0, 0.09));
      case 'quadrant':
        return this.group.localToWorld(out.set(0.12, 0.1, 0).applyMatrix4(THR_FRAME));
      case 'smartLabel':
        return this.group.localToWorld(out.set(0.5 * THR_R, 0.12 * THR_R + 0.012, 0).applyMatrix4(THR_FRAME));
      case 'dome':
        return this.gimZ.localToWorld(out.set(0, 0.03 + 0.12, 0));
      case 'crest':
        return this.group.localToWorld(out.set(0, BOWL_Y + MERID_R + 0.098, 0));
      default:
        return this.group.localToWorld(out.set(0, 0, 0));
    }
  }

  /** the card's reading under the needle after the last update (degrees, 0..360, as engraved) */
  reading() {
    const d = 180 - ((this.lastBearing - this.lastMark) * 180) / Math.PI;
    return ((d % 360) + 360) % 360;
  }

  headingDir(out = new THREE.Vector3()) {
    this.group.updateMatrixWorld(true);
    const a = this.needlePivot.localToWorld(new THREE.Vector3(0, 0, 0));
    const b = this.needlePivot.localToWorld(out.set(0, 0, 1));
    return b.sub(a).normalize();
  }
}

// ---------------------------------------------------------------- the flock (instanced)
export interface FlockPose {
  pos: THREE.Vector3;
  scale: number;
  yaw?: number;
  tilt?: number;
  smart?: number;
  wants?: number;
  wantsAt?: THREE.Vector3;
  glow?: number;
  visible?: boolean;
}

export class CompassFlock {
  readonly group = new THREE.Group();
  readonly variant: CompassVariant;
  readonly ready: Promise<void>;
  private statics: THREE.InstancedMesh[] = [];
  private needles: THREE.InstancedMesh[] = [];
  private levers: THREE.InstancedMesh[] = [];
  private dials: THREE.InstancedMesh[] = [];
  private mats!: MatSet;
  private poses: FlockPose[] = [];
  private built = false;

  constructor(readonly n: number, o: { variant?: CompassVariant; words?: { smart?: string; wants?: string } } = {}) {
    this.variant = o.variant ?? 'alien';
    const words = { smart: o.words?.smart ?? COMPASS.smart, wants: o.words?.wants ?? COMPASS.wants };
    this.ready = compassReady().then(() => this.build(words));
    if (TX) this.build(words);
  }

  private build(words: { smart: string; wants: string }) {
    if (this.built) return;
    this.built = true;
    this.mats = makeMats(this.variant, words);
    const parts = buildParts('small').filter((p) => !p.name.startsWith('pip') && !(p.mat === 'star' && this.variant !== 'birds'));
    // group by (move class, material); merge each group into one instanced mesh
    const groups = new Map<string, Part[]>();
    for (const p of parts) {
      const cls = p.move === 'needle' ? 'needle' : p.move === 'lever' ? 'lever' : p.move === 'dial' ? 'dial' : 'static';
      const key = `${cls}:${p.mat}`;
      const arr = groups.get(key) ?? [];
      arr.push(p);
      groups.set(key, arr);
    }
    for (const [key, ps] of groups) {
      const geos = ps.map((p) => {
        const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name);
        if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
        return g;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const [cls, mk] = key.split(':') as [string, MatKey];
      const mesh = new THREE.InstancedMesh(merged, this.mats.m[mk], this.n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      if (mk === 'glass') mesh.renderOrder = 2;
      mesh.count = this.n;
      this.group.add(mesh);
      if (cls === 'needle') this.needles.push(mesh);
      else if (cls === 'lever') this.levers.push(mesh);
      else if (cls === 'dial') this.dials.push(mesh);
      else this.statics.push(mesh);
    }
    for (let i = 0; i < this.n; i++) this.poses.push({ pos: new THREE.Vector3(), scale: 0, visible: false });
    this.commit();
  }

  setEnv(env: THREE.Texture, k = 1) {
    if (!this.built) {
      this.ready.then(() => this.setEnv(env, k));
      return;
    }
    applyEnv(Object.values(this.mats.m), env, k);
  }

  set(i: number, p: FlockPose) {
    if (!this.built || i < 0 || i >= this.n) return;
    this.poses[i] = p;
  }

  commit() {
    if (!this.built) return;
    const body = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    const piv = V(0, BOWL_Y, 0);
    const tmp = new THREE.Matrix4();
    const inv = new THREE.Matrix4();
    let glowSum = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.poses[i];
      const vis = p.visible !== false && p.scale > 0;
      e.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
      q.setFromEuler(e);
      s.setScalar(vis ? p.scale : 0);
      body.compose(p.pos, q, s);
      for (const m of this.statics) m.setMatrixAt(i, body);
      for (const m of this.dials) m.setMatrixAt(i, body);
      // needle: rotate about the bowl's vertical axis
      let bearing = p.wants ?? 0;
      if (p.wantsAt) {
        inv.copy(body).invert();
        const l = _v.copy(p.wantsAt).applyMatrix4(inv);
        bearing = Math.atan2(l.x, l.z);
      }
      tmp.makeTranslation(piv.x, piv.y, piv.z).multiply(_m.makeRotationY(bearing)).multiply(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
      const nm = body.clone().multiply(tmp);
      for (const m of this.needles) m.setMatrixAt(i, nm);
      const ang = ((THR_A0 + (THR_A1 - THR_A0) * Math.max(0, Math.min(1, p.smart ?? 0))) * Math.PI) / 180;
      tmp.copy(THR_FRAME).multiply(_m.makeRotationZ(ang));
      const lm = body.clone().multiply(tmp);
      for (const m of this.levers) m.setMatrixAt(i, lm);
      glowSum += vis ? p.glow ?? 1 : 0;
    }
    for (const m of [...this.statics, ...this.needles, ...this.levers, ...this.dials]) m.instanceMatrix.needsUpdate = true;
    // the paint glow follows the flock's mean glow (instanced: one material)
    const g = glowSum / Math.max(1, this.poses.filter((p) => p.visible !== false && p.scale > 0).length || 1);
    if (this.variant === 'grown') {
      for (const m of Object.values(this.mats.m)) {
        const sm = m as THREE.ShaderMaterial;
        if (sm.uniforms?.uK) sm.uniforms.uK.value = g;
      }
    } else (this.mats.m.needle as THREE.MeshPhysicalMaterial).emissiveIntensity = 1.4 * g;
  }
}

// ---------------------------------------------------------------- the trails
const TRAIL_VERT = /* glsl */ `
  attribute vec3 prev; attribute vec3 next; attribute float side; attribute float u;
  uniform float uWidth, uPxH, uDraw, uTail, uHead, uFocus, uCoC, uDefocus, uTaper;
  uniform mat4 uBaseView, uBaseProj;
  varying float vU; varying float vSide; varying float vE;
  // move a view-space point that is behind the near plane along its segment to the plane
  vec3 toNear(vec3 a, vec3 b, float zc) { return a + (b - a) * clamp((zc - a.z) / (b.z - a.z), 0.0, 1.0); }
  void main(){
    // the ribbon skips the lens jitter and draws its own (energy-conserving) defocus,
    // so a far trail behind a macro hero stays a smooth, readable line of light
    mat4 vm = uBaseView * modelMatrix;
    vec3 vc = (vm * vec4(position, 1.0)).xyz;
    vec3 vp = (vm * vec4(prev, 1.0)).xyz;
    vec3 vn = (vm * vec4(next, 1.0)).xyz;
    // clip to just in front of the near plane: a point behind the camera (w <= 0) would flip
    // the ribbon's side vector and smear a wedge across the frame
    float near = uBaseProj[3][2] / (uBaseProj[2][2] - 1.0);
    float zc = -near * 1.05;
    if (vc.z > zc) {
      bool nIn = vn.z < zc; bool pIn = vp.z < zc;
      if (!nIn && !pIn) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vU = -1.0; vSide = 0.0; vE = 0.0; return; }
      vc = toNear(vc, nIn ? vn : vp, zc);
    }
    if (vp.z > zc) vp = toNear(vp, vc, zc);
    if (vn.z > zc) vn = toNear(vn, vc, zc);
    vec4 c = uBaseProj * vec4(vc, 1.0);
    vec4 p = uBaseProj * vec4(vp, 1.0);
    vec4 n = uBaseProj * vec4(vn, 1.0);
    float aspect = uBaseProj[1][1] / uBaseProj[0][0];
    vec2 sp = p.xy / max(p.w, 1e-4);
    vec2 sn = n.xy / max(n.w, 1e-4);
    sp.x *= aspect; sn.x *= aspect;
    vec2 d = sn - sp;
    d = length(d) < 1e-6 ? vec2(1.0, 0.0) : normalize(d);
    vec2 nrm = vec2(-d.y, d.x);
    float shortSide = uPxH * min(1.0, aspect);
    float k = shortSide / 1080.0;
    // taper toward the tail; a teardrop head at the drawing point
    float along = clamp((u - uTail) / max(uDraw - uTail, 1e-4), 0.0, 1.0);
    float w = uWidth * k * mix(1.0 - 0.65 * uTaper, 1.0, smoothstep(0.0, 0.85, along));
    w *= 1.0 + uHead * 2.8 * exp(-max(uDraw - u, 0.0) * 90.0) * step(u, uDraw + 0.002);
    float z = max(0.05, -vc.z);
    float coc = uDefocus * uCoC * abs(1.0 / z - 1.0 / uFocus);
    float wd = sqrt(w * w + coc * coc);
    vE = clamp(w / wd, 0.08, 1.0);
    // side = +-1 and NDC spans 2 per uPxH pixels: the ribbon is wd pixels wide in all
    vec2 off = nrm * side * wd / uPxH;
    off.x /= aspect;
    c.xy += off * c.w;
    vU = u; vSide = side;
    gl_Position = c;
  }`;
const TRAIL_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uBright, uDraw, uTail, uFade, uHead;
  varying float vU; varying float vSide; varying float vE;
  void main(){
    if (vU > uDraw + 0.002 || vU < uTail) discard;
    float x = abs(vSide);
    // in focus: a hot core and a soft halo; defocused: a flatter, dimmer band
    float core = mix(exp(-x * x * 3.0), exp(-x * x * 7.0), vE);
    float halo = exp(-x * x * 2.2) * 0.34;
    float along = smoothstep(uTail, uTail + uFade, vU);
    float head = exp(-max(uDraw - vU, 0.0) * 60.0) * uHead;
    float a = (core + halo) * along * (0.45 + 0.55 * smoothstep(uTail, uDraw, vU)) * vE;
    vec3 col = mix(uColor, vec3(1.0), 0.35 * core * head);
    gl_FragColor = vec4(col * uBright * a * (1.0 + 2.5 * head), 1.0);
  }`;

/** a mind's trail across the sky: a camera-facing ribbon of light with a comet head */
export class MindTrail {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private geo: THREE.BufferGeometry;
  private pts: THREE.Vector3[] = [];
  private n: number;
  private drawAt = 1;

  constructor(lens: Record<string, THREE.IUniform>, o: { color?: THREE.ColorRepresentation; width?: number; n?: number; head?: number; defocus?: number } = {}) {
    const n = (this.n = o.n ?? 160);
    this.geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 2 * 3);
    const side = new Float32Array(n * 2);
    const u = new Float32Array(n * 2);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      side[i * 2] = -1;
      side[i * 2 + 1] = 1;
      u[i * 2] = u[i * 2 + 1] = i / (n - 1);
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('prev', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('next', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('side', new THREE.BufferAttribute(side, 1));
    this.geo.setAttribute('u', new THREE.BufferAttribute(u, 1));
    this.geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uPxH: lens.uPxH,
        uBaseView: lens.uBaseView,
        uBaseProj: lens.uBaseProj,
        uFocus: lens.uFocus,
        uCoC: lens.uCoC,
        uDefocus: { value: o.defocus ?? 0.35 },
        uTaper: { value: 1 },
        uColor: { value: new THREE.Color(o.color ?? CN.moon) },
        uWidth: { value: o.width ?? 5 },
        uDraw: { value: 1 },
        uTail: { value: 0 },
        uFade: { value: 0.25 },
        uBright: { value: 1 },
        uHead: { value: o.head ?? 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  /** control points (world); resampled evenly by arc length */
  setPoints(ctrl: THREE.Vector3[]) {
    const n = this.n;
    if (ctrl.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    this.pts = curve.getSpacedPoints(n - 1);
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const prev = this.geo.getAttribute('prev') as THREE.BufferAttribute;
    const next = this.geo.getAttribute('next') as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const p = this.pts[i];
      const a = this.pts[Math.max(0, i - 1)];
      const b = this.pts[Math.min(n - 1, i + 1)];
      for (const s of [0, 1]) {
        const j = i * 2 + s;
        pos.setXYZ(j, p.x, p.y, p.z);
        prev.setXYZ(j, a.x, a.y, a.z);
        next.setXYZ(j, b.x, b.y, b.z);
      }
    }
    pos.needsUpdate = prev.needsUpdate = next.needsUpdate = true;
  }

  update(o: { draw?: number; tail?: number; bright?: number; width?: number; head?: number; fade?: number; color?: THREE.ColorRepresentation; defocus?: number; taper?: number }) {
    const U = this.mat.uniforms;
    if (o.defocus !== undefined) U.uDefocus.value = o.defocus;
    U.uTaper.value = o.taper ?? 1;
    this.drawAt = Math.max(0, Math.min(1, o.draw ?? 1));
    U.uDraw.value = this.drawAt;
    U.uTail.value = Math.max(0, Math.min(1, o.tail ?? 0));
    U.uBright.value = o.bright ?? 1;
    if (o.width !== undefined) U.uWidth.value = o.width;
    if (o.head !== undefined) U.uHead.value = o.head;
    if (o.fade !== undefined) U.uFade.value = o.fade;
    if (o.color !== undefined) (U.uColor.value as THREE.Color).set(o.color);
    this.mesh.visible = this.drawAt > U.uTail.value + 0.001 && (o.bright ?? 1) > 0.001;
  }

  /** world position of the head (at `draw`) */
  headPoint(out = new THREE.Vector3()) {
    if (!this.pts.length) return out.set(0, 0, 0);
    const f = this.drawAt * (this.pts.length - 1);
    const i = Math.min(this.pts.length - 2, Math.floor(f));
    return out.copy(this.pts[i]).lerp(this.pts[i + 1], f - i);
  }
}

/**
 * A mind's path: from `from` along `dir`, `length` long. Low `straight`
 * wanders (an engine too weak to hold a course); 1 is a confident straight
 * line. `arc` bends it toward `up` (a long sky-arc: the lift at distance s is
 * arc · s² / ARC_REF). The shape depends only on the distance along the path,
 * never on `length`, so a trail that grows keeps its drawn part still (no
 * shimmer under motion blur).
 */
const ARC_REF = 40;
export function steerPath(from: THREE.Vector3, dir: THREE.Vector3, o: { length: number; straight: number; seed?: number; up?: THREE.Vector3; arc?: number; n?: number }): THREE.Vector3[] {
  const n = o.n ?? 28;
  const seed = o.seed ?? 0;
  const d = dir.clone().normalize();
  const up = (o.up ?? V(0, 1, 0)).clone();
  const side = new THREE.Vector3().crossVectors(d, up).normalize();
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  const up2 = new THREE.Vector3().crossVectors(side, d).normalize();
  const wob = 1 - Math.max(0, Math.min(1, o.straight));
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * o.length;
    // a weak engine wanders off course, more the farther it gets (noise in metres along the path)
    const w1 = wob * 0.22 * s * noise1(s * 0.9 + seed * 3.1, seed);
    const w2 = wob * 0.15 * s * noise1(s * 0.7 + seed * 1.7 + 9, seed + 1);
    const a = ((o.arc ?? 0) * s * s) / ARC_REF;
    out.push(from.clone().addScaledVector(d, s).addScaledVector(side, w1).addScaledVector(up2, w2 + a));
  }
  return out;
}

/** a smooth arc from `from` to `to`, lifted along `lift` (world vector) and bent sideways by `bend` */
export function arcPath(from: THREE.Vector3, to: THREE.Vector3, o: { lift?: THREE.Vector3; bend?: THREE.Vector3; n?: number } = {}): THREE.Vector3[] {
  const n = o.n ?? 16;
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const p = from.clone().lerp(to, f);
    const b = 4 * f * (1 - f);
    if (o.lift) p.addScaledVector(o.lift, b);
    if (o.bend) p.addScaledVector(o.bend, b * (1 - f) * 1.5);
    out.push(p);
  }
  return out;
}

/** the soft round glow texture (for sprites: trail heads, stars) */
export function compassGlowTexture(): THREE.Texture {
  return TX!.glow;
}

// ---------------------------------------------------------------- stars of light
/**
 * The birds' warm star: where their WANTS needle points (their "eleven", our
 * nest in the choruses). A world direction (unit vector), up and to the left
 * of the big moon, clear of the Milky Way's core. Not SKY.sol (that's our Sun).
 */
export const BIRD_STAR = new THREE.Vector3(-0.75, 0.5, -0.45).normalize();

const GLOW_VERT = /* glsl */ `
  attribute vec2 corner;
  attribute vec3 iPos; attribute vec3 iCol; attribute vec2 iSize; // size px (halo radius at 1080), spikes
  uniform mat4 uBaseView, uBaseProj; uniform float uPxH, uFocus, uCoC, uDefocus;
  varying vec2 vC; varying float vE; varying vec3 vCol; varying float vSp;
  void main(){
    vec4 mv = uBaseView * modelMatrix * vec4(iPos, 1.0);
    vec4 c = uBaseProj * mv;
    float near = uBaseProj[3][2] / (uBaseProj[2][2] - 1.0);
    float aspect = uBaseProj[1][1] / uBaseProj[0][0];
    float k = uPxH * min(1.0, aspect) / 1080.0;
    float z = max(0.05, -mv.z);
    float coc = 0.5 * uDefocus * uCoC * abs(1.0 / z - 1.0 / uFocus);
    float s = iSize.x * k;
    float sd = sqrt(s * s + coc * coc);
    vE = clamp(s / sd, 0.08, 1.0);
    vec2 off = corner * 2.0 * sd / uPxH;
    off.x /= aspect;
    c.xy += off * c.w;
    vC = corner; vCol = iCol; vSp = iSize.y;
    gl_Position = (iSize.x <= 0.0 || mv.z > -near) ? vec4(2.0, 2.0, 2.0, 1.0) : c;
  }`;
const GLOW_FRAG = /* glsl */ `
  varying vec2 vC; varying float vE; varying vec3 vCol; varying float vSp;
  void main(){
    float r = length(vC);
    if (r > 1.0) discard;
    float core = exp(-r * r * 260.0) * 3.0;
    float mid = exp(-r * r * 40.0) * 0.6;
    float halo = exp(-r * r * 7.0) * 0.22;
    float sp = (exp(-abs(vC.x) * 120.0) * exp(-abs(vC.y) * 3.5) + exp(-abs(vC.y) * 120.0) * exp(-abs(vC.x) * 3.5)) * vSp;
    float a = ((core + mid + sp) * vE * vE + halo * vE) * (1.0 - smoothstep(0.8, 1.0, r));
    gl_FragColor = vec4(vCol * a, 1.0);
  }`;

/**
 * Points of light (stars, beacons, nodes): instanced camera-facing glows with
 * a hot core, a soft halo and optional four-point spikes. They skip the lens
 * jitter and draw their own smooth defocus (like the trails).
 *   const g = new GlowPoints(cin.lensUniforms, n, { defocus? });  group.add(g.mesh)
 *   g.set(i, pos, { size (halo radius px at 1080), color (HDR: multiply for bloom), spikes 0..1 })
 *   g.hide(i); g.commit()
 */
export class GlowPoints {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private pos: THREE.InstancedBufferAttribute;
  private col: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  constructor(lens: Record<string, THREE.IUniform>, readonly n: number, o: { defocus?: number } = {}) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('corner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.col = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute('iPos', this.pos);
    g.setAttribute('iCol', this.col);
    g.setAttribute('iSize', this.size);
    g.instanceCount = n;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      uniforms: { uBaseView: lens.uBaseView, uBaseProj: lens.uBaseProj, uPxH: lens.uPxH, uFocus: lens.uFocus, uCoC: lens.uCoC, uDefocus: { value: o.defocus ?? 0.35 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }
  set(i: number, p: THREE.Vector3Like, o: { size?: number; color?: THREE.Color; spikes?: number } = {}) {
    this.pos.setXYZ(i, p.x, p.y, p.z);
    const c = o.color ?? new THREE.Color(1, 1, 1);
    this.col.setXYZ(i, c.r, c.g, c.b);
    this.size.setXY(i, o.size ?? 20, o.spikes ?? 0);
  }
  hide(i: number) {
    this.size.setXY(i, 0, 0);
  }
  commit() {
    this.pos.needsUpdate = this.col.needsUpdate = this.size.needsUpdate = true;
  }
}

/**
 * The birds' warm star (or any one star of light): an ember point with a soft
 * halo and faint spikes that twinkles a little.
 *   const s = new WarmStar(cin.lensUniforms);  group.add(s.mesh)
 *   s.place(worldPos);  s.update({ t, glow?: 0..2, size?: px at 1080, color? })
 *   Place it far along BIRD_STAR from the camera (e.g. camPos + BIRD_STAR * 400).
 */
export class WarmStar {
  readonly pts: GlowPoints;
  readonly mesh: THREE.Mesh;
  private at = new THREE.Vector3();
  constructor(lens: Record<string, THREE.IUniform>) {
    this.pts = new GlowPoints(lens, 1, { defocus: 0.15 });
    this.mesh = this.pts.mesh;
  }
  place(p: THREE.Vector3Like) {
    this.at.set(p.x, p.y, p.z);
  }
  update(o: { t: number; glow?: number; size?: number; color?: THREE.ColorRepresentation }) {
    const g = o.glow ?? 1;
    const tw = 1 + 0.08 * Math.sin(o.t * 3.1) + 0.05 * Math.sin(o.t * 7.7 + 1.3);
    const col = new THREE.Color(o.color ?? CN.ember).multiplyScalar(2.2 * g * tw);
    this.pts.set(0, this.at, { size: (o.size ?? 26) * (0.85 + 0.15 * g), color: col, spikes: 0.5 });
    this.pts.commit();
    this.mesh.visible = g > 0.001;
  }
}
