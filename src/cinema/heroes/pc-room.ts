import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Cinema } from '../cinema.ts';
import { fitText, drawFitted, withoutTextAudit, type FitOptions, type FitResult } from '../kit/fit.ts';
import { loadFonts } from '../../motion/fonts.ts';
import { PC } from '../songs/pc/palette.ts';
import { hash } from '../kit/anim.ts';
import { SHARED, PC_ROOM } from '../songs/pc/copy.ts';

/**
 * THE CONTROL ROOM (No. 14 "Prompt Critical", builder A; docs/storyboard-14.md ›
 * The look). The whole film's set: the control room of a 1980s power reactor
 * built as a real physical set. A long benchboard of grey-green enamelled steel
 * (a vertical instrument face over a sloped desk), black Bakelite caps with
 * engraved white labels, analog needles behind glass, chrome bezels, amber and
 * red lamps, a fascia of engraved section plates with `UNIT 4` in the middle,
 * fluorescent tubes in two rows down the hall (each can strike and flicker on).
 *
 *   import { PcRoom, ROOM, flickerOn, type RoomState } from '../../../heroes/pc-room.ts';
 *   const room = await PcRoom.create(ctx.cin);    // in setup(); ~0.3 s
 *   ctx.group.add(room.group);                    // leave room.group at the origin: anchors are room = world
 *   update(ctx, sub) → room.update(sub.t, state)  // EVERY sub-frame; the pose is a pure function of `state`
 *   const f = room.framing('crt');                // named framings: { pos, target, fov } fitted to the aspect
 *   ctx.cin.shot(f.pos, f.target, { fov: f.fov });
 *   room.anchor('estopCap') → THREE.Vector3       // fixed world points for look-at, hands and macros
 *
 * World: metres, y up, floor y = 0. The benchboard's instrument face is the plane z = 0 (facing +z, toward
 * the operators); the sloped desk runs from (y 1.12, z 0) down to (y 0.86, z 0.55). The board spans
 * x ∈ [−6.3, 6.3] in 0.9 m sections. Left to right: strip-chart (−4.05) · rod board (−2.7) · CRT (−1.35) ·
 * THE GAUGE slot (−0.45) · AI MIND gauge slot (+0.45) · REACTOR curse panel (+1.35) · the AI twin's rest
 * (+2.25, it slides in on a rail from the right) · specimen window (+3.15). On the desk: rod levers under
 * the rod board, the clipboard under the CRT, EMERGENCY STOP centre (x 0), OFF under the curse panel.
 * The hall: ceiling y 3.3, fluorescent fixtures in two rows (z 0.9 and 2.6) at x = −7.2 … 7.2 every 1.6.
 *
 * RoomState (every field optional; omitted = the default; pass it every sub-frame):
 *   lights      0..1   the fluorescent master (default 1)
 *   tubes       per-tube 0..1 (× lights): a number, an array indexed like ROOM.tubes, or (i, tube) => v.
 *                      flickerOn(t, tStart, seed) gives a real fluorescent strike (blinks, then on).
 *                      softStrike(t, tStart, s) is the calm one (one soft catch, then a swell) for a lamp that fills the frame.
 *   emergency   0..1   bulkhead emergency lamps (dim amber-red) for the dark room after the drop (default 0)
 *   emergencyEach per bulkhead 0..1 × emergency, its light only (2 = the one over the hall's middle); omitted = all 1
 *   alarm       0..1+  the red alarm beacons and a red wash (you pulse it; > 1 overdrives) (default 0)
 *   needles     per-meter 0..1 of scale for every generic meter on the board (default: each at its own idle
 *                      reading with a tremble); number | array | (i) => v. 0 = every needle on zero.
 *   needleGain  0..1   scales the idle readings (0 = all needles drop to zero, keeping each meter's own idle shape)
 *   lamps       per-lamp 0..1+ for every generic indicator lamp (default: an idle pattern); 0 = all dark.
 *   lampGain    0..1+  scales the idle lamp pattern (0 = all dark)
 *   reactor     { lamps: per-lamp (4: SPEED, NARROW MARGINS, FEEDS ITSELF, COMPLICATIONS) 0..1+ (> 1 overdrive),
 *                 extra: 0..1 (the tile SHARED.curses.reactorExtra lit), extraPhrases: 0..3 (its phrases one by one:
 *                 phrase k lit by clamp01(extraPhrases − k)), power: 0..1 (panel pilot, default 1) }
 *   ai          { slide: 0..1 (0 = off the rail to the right, out of the hall; 1 = in place beside REACTOR;
 *                 default 0), lamps: per-lamp 0..1+ (AI blue), worse: per-lamp 0..1 (the WORSE tile beside each
 *                 lamp lit red), extra: 0..1 (the tile SHARED.curses.aiExtra), extraPhrases: 0..3 (as above), power: 0..1 (back-light and pilot
 *                 warming up in AI blue; default 0), stamp: 0..1 (the red WORSE stamp on its name plate) }
 *   rods        { out: per-rod 0..1 (0 = fully IN, 1 = fully OUT; default: ROOM.rodsInDefault = 23 in, the rest out,
 *                 never all in: the brief allows no total rod count on screen), counter?: number (the RODS IN
 *                 counter; fractional values roll the wheels; default = rods with out < 0.5), rule?: 0..1
 *                 (the plate SHARED.night.rule shown; default 0), ruleGlow?: 0..1 (the plate lit red) }
 *   levers      per-lever 0..1 (the 8 rod levers on the desk: 0 = rest, 1 = pulled toward the operator)
 *   estop       { guard: 0..1 (the clear guard flipped up), press: 0..1 (the red cap pushed in), lit: 0..1 }
 *   off         0..1   the single OFF switch thrown (0 = up/on, 1 = down/OFF)
 *   crt         { power: 0..1 (default 1), gain: HDR gain (default 1.6) }
 *   chart       { pens: number[] (each pen's x across the paper 0..1; 2 pens), scroll: metres of paper fed
 *                 (moves the printed grid if you draw it with drawChartPaper), light: 0..1, inks: [hex, hex] (each
 *                 pen's cap and tip colour; default black and red) }. Pen 0 writes at ROOM.chart.penRows[0] (= penRow)
 *                 of the paper's height, pen 1 a few mm higher at penRows[1], so they can pass each other.
 *                 Opt-in `key` (lux, default 0 = off): a real lamp over the recorder (CHART_KEY) pooling on the pens'
 *                 row, so the paper falls off away from them and the rail and pens cast soft shadows on it (the
 *                 paper's own `light` glow is flat; sweep 7, v3's chart close-ups).
 *   specimen    0..1   the specimen window's steel shutter raised (default 0)
 *   gaugeLight  0..1   the lamp over the gauge slots (default 1)
 *   annunciator per-tile 0..1+ for the band of frosted tiles above the board (default a few lit; alarm flashes red ones)
 *   clock       hours  the wall clock above UNIT 4 (default 01:20:55 + t, so it reads 01:23:40 at t = 165)
 *   chairs      0..1   the three operators' chairs in front of the board (default 1; 0 hides them)
 *   pools       0..1+  pools of light under the fixtures (spotlights per column; default 0)
 *   fill        ≥ 0    the even fill (area lights, sky fill, most of the env, part of the overhead key) × this (default 1);
 *                      with pools for contrast
 *   ceilingGlow 0..1+  the ceiling round each fixture lit by its own tubes (default 0)
 *   roomEnv     bool   reflections from a probe of this hall (its tubes, ceiling, walls; made once, on first use)
 *                      instead of the studio environment (default false). Chrome and glossy enamel stop blooming
 *                      white from the studio's light boxes and mirror the room's tubes instead.
 *   curseSign   0..1   the illuminated sign FOUR THINGS THAT MAKE A MACHINE HARD TO CONTROL over the curse panels lit
 *
 * Pieces you draw on (each holds a canvas; draw in prepare(), then call .refresh()):
 *   room.crt.canvas (1024×768)      the phosphor CRT: draw in colour on black (CRT_INK from pc-sparks.ts);
 *                                   the screen adds scanlines, curvature, glass and bloom.
 *   room.clipboard.canvas (1024×1448)  the clipboard's sheet (paper; drawClipboardPaper(c) for a blank log sheet)
 *   room.chart.canvas (768×1024)    the strip-chart paper visible in the recorder window (paper moves DOWN;
 *                                   the pens write on the row at ROOM.chart.penRow of the canvas height);
 *                                   drawChartPaper(c, w, h, scroll) prints the grid first.
 *   piece.draw((c, w, h) => …)      shorthand: clears, calls you, refreshes. piece.setCanvas(cv) swaps in yours.
 *
 * Slots (THREE.Groups you add your own hero to; the room is in METRES, so a centimetre hero goes in with
 * hero.group.scale.setScalar(0.01)):
 *   room.slots.gauge     THE GAUGE (builder B): origin = the instrument's BACK centre on the face plane (z = 0,
 *                        the face), +y up, +z out of the board toward the operators. A clear mounting plate
 *                        ROOM.slot (0.62 w × 0.86 h) at x −0.45, centre height ROOM.faceCY (1.78 m).
 *                          room.slots.gauge.add(g.group); g.group.scale.setScalar(0.01);
 *   room.slots.gaugeAI   the AI MIND twin beside it (x +0.45, same plate); 0.9 m between the two centres
 *   room.slots.specimen  behind the specimen window's glass (0.6 × 0.6, 0.4 deep; origin at the cavity's
 *                        centre): the grown organism (v3). Raise the shutter with state.specimen.
 *   room.slots.timer     builder D's split timer (0.92 × 0.5 m panel): origin on the face plane at the plate's centre
 *                        (x +4.05, y 1.78), a clear plate ROOM.timerSlot (0.96 × 0.56). Anchor and framing 'timer'.
 *   World transforms: room.slots.gauge.getWorldPosition/getWorldQuaternion (identity rotation; room at origin).
 *
 * Anchors (room.anchor(name); room = world): header, unit4, board, chart, chartPen0, chartPen1, rods,
 *   rodsCounter, rodsRule, rod{i}, crt, gauge, gaugeAI, curses (REACTOR centre), cursesAI (the AI twin at rest),
 *   cursesBoth, curseSign, clock, curseLamp{0..3}, aiLamp{0..3}, aiWorse{0..3}, reactorExtra, aiExtra, aiPlate, reactorPlate,
 *   specimen, timer, desk, estop, estopCap, estopGuardEdge, estopHinge, off, offTip, offAxis, lever{0..7},
 *   leverTip{0..7}, levers, clipboard, clipboardClip, needle{i}, lamp{i}, hallEnd, tube{i}.
 *   Moving parts (ai slide, estop guard, off lever, levers) give their anchors for the state you last passed
 *   to update(); pass the same state first if you need them before the frame.
 * Framings (room.framing(name, aspect = the camera's)): hall (down the hall from the right end), wide (the
 *   whole board), board, header, unit4, chart, rods, rodsCounter, crt, gauge, gaugeAI, gauges, curses,
 *   cursesAI, cursesBoth, curseSign, curseLamp{0..3}, aiLamp{0..3}, specimen, timer, desk, estop, off, levers, clipboard.
 *   Each returns { pos, target, fov } fitted so the piece fills the frame in 16:9 and 9:16.
 *
 * room.adopt(obj, { shadows?, env? }): bring your own hero into the room's light (cin.envMap with reflection
 * scaled by the tubes, so it darkens with the room; shadows cast and received). Call once after building it.
 * Also: room.materials (the room's enamel, enamelDark, bakelite, chrome, brass, black, glass, red, face, needle…,
 * for your own props; they already carry cin.envMap), room.rodCount, room.deskPoint(x, s, lift), room.deskNormal(),
 * bezelGeometry(w, h, holeW, holeH, depth) (a moulded bezel with a window).
 *
 * Words: SHARED.room, SHARED.curses, SHARED.night (director's), PC_ROOM (builder A's block: panel plates,
 * meter legends). Owner: builder A. Stable API; it only grows.
 */

// ---------------------------------------------------------------- light levels (tweak here)
const LIGHT = {
  /** each RectAreaLight at full tubes */
  area: 0.55,
  /** hemisphere fill at full tubes */
  hemi: 0.12,
  /** each pool spotlight under a fixture column at full tubes (× state.pools) */
  pool: 34,
  /** the overhead shadow-casting key at full tubes, and its shadow map size */
  key: 3.2,
  shadowMap: 2048,
  /** environment reflection (× each material's own envMapIntensity) at full tubes */
  env: 0.55,
};

/** state.pools: each pool's cone (rad) and how soft its edge is (0..1) */
const POOL = { angle: 0.34, penumbra: 0.75 };
/** state.chart.key: the strip-chart's key, a lamp above and in front of the recorder (m from the window's centre: x
 *  right, y up, z out), aimed `aim` m below the pens' rail, so it pools on the pens' row and falls off down the paper,
 *  and the rail and pens throw soft shadows a centimetre or two below them; the cone (rad) and its edge's softness;
 *  warm, like a tungsten hood lamp; `decay` gentler than the inverse square, so the paper's foot doesn't go black */
const CHART_KEY = { from: [-0.16, 0.6, 0.55] as const, aim: 0.06, angle: 0.42, penumbra: 1, decay: 1.2, color: '#FFF1DE', shadowMap: 1024 };
/** the clipboard (sweep 7): masonite hardboard (fibre speckle, a worn lighter rim, a satin face); a pressed-steel spring
 *  clip riveted at its top (satin nickel, rough enough that a close key doesn't clip it: it was a mirror-chrome box); two sheets under the top one,
 *  their edges a few mm proud at the sides and the foot (dx, dz m; turn rad; tone) */
const CLIPBOARD = {
  /** its contact shadow on the desk (sweep 7: the overhead key's shadow map is too coarse for a 6 mm board and the
   *  tubes' even fill swamps the shot's lamp, so the board sat pasted on the enamel): a tight dark rim where the board
   *  meets the desk (`rim` m of blur, `rimDark`), and a soft drop shadow (`soft` m of blur, `softDark`) set `off` m right
   *  and down the slope, away from the lamp above and to the left */
  shadow: { rim: 0.0012, rimDark: 0.7, soft: 0.007, softDark: 0.6, off: [0.004, 0.005] as [number, number] },
  board: '#5A3D25',
  steel: '#A3A19A',
  steelRough: 0.5,
  under: [
    { dx: 0.0032, dz: 0.003, turn: -0.012, tone: '#E3DAC4' },
    { dx: -0.0022, dz: 0.004, turn: 0.008, tone: '#D8CEB6' },
  ],
};
/** THE GAUGE's twin's empty mounting plate (intro, v1, v2: before the AI MIND twin is bolted on in the def): it was
 *  a bare black slab mid-frame in intro S3 UNIT 4. Now the fitters have primed it (`primer`, matte, sprayed in
 *  passes; `w` × `h` m, the plate inside its rim) and marked it out like the AI bay (AI_BAY): grease-pencil corners
 *  at the twin's outline (`outline` m), a centre cross, its four bolt holes drilled to bright steel (`holes` m from
 *  the centre). Paint only; hidden whenever a twin is mounted (def, hook, build, v3, final unchanged) */
const AI_GAUGE_BAY = { w: 0.596, h: 0.836, primer: '#606C66', marks: 0.6, outline: [0.32, 0.54] as const, holes: [0.118, 0.218] as const };
/** state.ceilingGlow: the glow's strength at full tubes, its size (r² in m², and squeezed along the fixture) */
const CEIL_GLOW = { gain: 0.5, r2: 0.12, stretch: 0.55, bounce: 0.3 };
/** state.roomEnv: where the hall's reflection probe sits (the operators' place), and its reflection gain */
const PROBE = { at: [0, 1.55, 2.6] as const, gain: 2.4 };

/** the one old tube far down the hall that shimmers (index into ROOM.tubes) */
const TIRED_TUBE = 2;

// ---------------------------------------------------------------- dimensions (m)
const SEC = 0.9;
export const ROOM = {
  floorY: 0,
  ceilY: 3.3,
  /** the benchboard */
  board: { x0: -6.3, x1: 6.3, faceY0: 1.12, faceY1: 2.42, fasciaY1: 2.8, deskFrontZ: 0.55, deskFrontY: 0.86, depth: 0.5 },
  sec: SEC,
  /** section centres (x) */
  at: { chart: -4.05, rods: -2.7, crt: -1.35, gauge: -0.45, gaugeAI: 0.45, curses: 1.35, cursesAI: 2.25, specimen: 3.15, timer: 4.05 },
  /** builder D's split-timer panel (0.92 × 0.5 m) mounts on this plate */
  timerSlot: { w: 0.96, h: 0.56 },
  /** where the AI twin waits when slide = 0 */
  aiOffX: 7.6,
  /** the face's vertical centre */
  faceCY: 1.78,
  /** the gauge mounting plates (clear area; THE GAUGE is 0.32 × 0.54 × 0.10 m at scale 0.01) */
  slot: { w: 0.62, h: 0.86 },
  specimenSlot: { w: 0.6, h: 0.6, depth: 0.4 },
  crt: { w: 0.62, h: 0.465 },
  /** penRow: where pen 0 writes (fraction of the paper's height from the top); pen 1 writes PEN_OFFSET m higher, at penRows[1] */
  chart: { w: 0.42, h: 0.56, penRow: 0.32, penRows: [0.32, 0.32 - 0.009 / 0.56] as [number, number] },
  rodBoard: { r: 0.5, rings: 7 },
  /** rods in when nobody drives the board (state.rods.out omitted): builder D's night starts from the same 23 */
  rodsInDefault: 23,
  tubes: (() => {
    const out: { x: number; z: number; row: number; col: number }[] = [];
    for (let row = 0; row < 2; row++) for (let col = 0; col < 10; col++) out.push({ x: -7.2 + col * 1.6, z: row ? 2.6 : 0.9, row, col });
    return out;
  })(),
};
/** the curse panels hang from their rail this far off the face (m): as the AI twin rolls in it must clear what is on
 *  the wall (the inspection window's chrome frame stands 16 mm proud; mv7-14: the twin's back ran flush at z = 0 and
 *  slid through it at 30.8-31.4) */
const CURSE_STANDOFF = 0.025;
/** the curse panels' rail (m: radius; height over the panels' tops; z off the face; the trolley wheels' radius). The
 *  wheels ride on its top and must pass under the curse sign's housing (its bottom is 0.145 over the panels' tops):
 *  mv7-14, the wheels set on the rail (they sat half inside it) rose 2.3 cm into the sign's housing; the rail now
 *  runs 3 cm lower on smaller wheels, 1.5 cm clear */
const CURSE_RAIL = { r: 0.012, y: 0.07, z: 0.09, wheel: 0.024 };

export type PerIndex = number | readonly number[] | ((i: number) => number);
const per = (v: PerIndex | undefined, i: number, def: number) =>
  v === undefined ? def : typeof v === 'number' ? v : typeof v === 'function' ? v(i) : (v[i] ?? def);

export interface RoomState {
  lights?: number;
  tubes?: number | readonly number[] | ((i: number, tube: (typeof ROOM.tubes)[number]) => number);
  emergency?: number;
  /** per bulkhead, × emergency, for its light only (0 and 1: the hall's far ends; 2: over the hall's middle, in front of
   *  the board); omitted = every one at 1, as before (sweep 10 round 9, No. 14 v3: its warm pool washed the top of the
   *  REACTOR curse panel) */
  emergencyEach?: PerIndex;
  alarm?: number;
  needles?: PerIndex;
  /** multiplies the default (idle) needle readings: 0 = every needle on zero (ignored where `needles` is given) */
  needleGain?: number;
  lamps?: PerIndex;
  /** multiplies the default (idle) lamp pattern: 0 = every generic lamp dark (ignored where `lamps` is given) */
  lampGain?: number;
  reactor?: { lamps?: PerIndex; extra?: number; extraPhrases?: number; power?: number };
  ai?: { slide?: number; lamps?: PerIndex; worse?: PerIndex; extra?: number; extraPhrases?: number; power?: number; stamp?: number };
  rods?: { out?: PerIndex; counter?: number; rule?: number; ruleGlow?: number };
  levers?: PerIndex;
  estop?: { guard?: number; press?: number; lit?: number };
  off?: number;
  /** `glass` 0..1: the tube's glass mirrors the hall's ceiling tubes (CRT_GLASS; default 0: none), × the tubes' own
   *  level. `glassLamp`: a lamp beside the tube tints the glass: its colour × level, and where it is (room x, y, z) */
  crt?: { power?: number; gain?: number; glass?: number; glassLamp?: { color: [number, number, number]; at: [number, number, number] } };
  chart?: { pens?: number[]; scroll?: number; light?: number; inks?: string[]; key?: number };
  specimen?: number;
  gaugeLight?: number;
  /** the annunciator band above the board: per tile 0..1+ (default: a few lit; alarm flashes the red ones) */
  annunciator?: PerIndex;
  /** the wall clock, in hours (default 01:20:55 + t: it reads 01:23:40 at t = 165, the emergency stop) */
  clock?: number;
  /** the operators' chairs shown (default 1) */
  chairs?: number;
  /** pools of light under the fixtures, 0..1+ (default 0); pair with fill < 1 for a less even, more contrasty hall */
  pools?: number;
  /** the even fill (area lights, sky fill, most of the env reflection, part of the key) × this (default 1) */
  fill?: number;
  /** the illuminated sign over the curse panels (SHARED.curses.caption) lit 0..1 (default 0: readable, unlit) */
  curseSign?: number;
  /** the unlit sign's letters: 1 (default) pale, readable under the room's light; 0 the face's own tone (SIGN_DARK), so
   *  a sign that has not struck yet says nothing (the intro's crane, where the tape under it is saying the same words) */
  curseSignLetters?: number;
  /** reflections from a probe of the hall itself (tubes, ceiling, walls) instead of the studio environment
   *  (default false): chrome and glossy enamel then mirror this room's tubes, not a studio's light boxes */
  roomEnv?: boolean;
  /** the ceiling round each fixture lit by its own tubes (0..1+, default 0: the ceiling only takes the fill) */
  ceilingGlow?: number;
}

export interface Framing {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

// ---------------------------------------------------------------- helpers
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
function h2(a: number, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * A fluorescent tube striking: dark until tStart, then a few uneven blinks (the starter trying), a dim
 * flutter, then full on. Deterministic in t; seed varies the pattern per tube.
 */
export function flickerOn(t: number, tStart: number, seed = 0) {
  const u = t - tStart;
  if (u < 0) return 0;
  if (u > 1.1) return 1;
  const blinks = [0, 0.09, 0.22, 0.31, 0.52, 0.6].map((b, k) => b * (0.8 + 0.4 * h2(seed, k, 5)));
  for (let k = 0; k < blinks.length; k += 2) {
    if (u >= blinks[k] && u < blinks[k] + 0.04 + 0.03 * h2(seed, k, 6)) return 0.85;
  }
  if (u > 0.7) return 0.55 + 0.45 * smooth((u - 0.7) / 0.4) + 0.06 * Math.sin(u * 377);
  return 0.04;
}

/**
 * The lit lens of every panel lamp (sweep 8): a jewel, not a flat disc. An indicator lamp's lens is pressed glass with a
 * small bulb behind it, so it's hottest over the filament and falls off to the glass's own colour at the rim, cut into
 * rings and facets that catch the light. Without this the emissive was uniform and blew out to a flat cream disc in every
 * close-up (88.5, 91, 163, 192, 201). The lens's UVs run round it (u) and from rim to pole (v). `LENS_GLOW`: the
 * brightness at the filament and the rim (the material's emissive scales both), the hot core's reach (0..1 from the
 * pole), the ring and facet counts and how much they cut.
 */
export const LENS_GLOW = { hot: 1, rim: 0.3, core: 0.62, rings: 11, facets: 64, ringCut: 0.1, facetCut: 0.1 };
let lensGlow: THREE.CanvasTexture | null = null;
function lensGlowTex() {
  if (lensGlow) return lensGlow;
  const w = 512, h = 256;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  const im = c.createImageData(w, h);
  const G = LENS_GLOW;
  for (let y = 0; y < h; y++) {
    // canvas y 0 is the texture's v = 1: the pole
    const fromPole = y / (h - 1);
    const core = Math.exp(-Math.pow(fromPole / G.core, 2) * 2.4);
    const ring = 0.5 + 0.5 * Math.cos(fromPole * G.rings * Math.PI * 2);
    for (let x = 0; x < w; x++) {
      const facet = Math.abs(((x / w) * G.facets + (y % 2 ? 0 : 0)) % 1 - 0.5) * 2;
      // the facets only show away from the filament, where the glass isn't washed out by it
      const cut = (1 - G.ringCut * Math.pow(ring, 3)) * (1 - G.facetCut * (1 - facet) * (1 - core));
      const v = (G.rim + (G.hot - G.rim) * core) * cut;
      const i = (y * w + x) * 4;
      const b = Math.round(255 * Math.min(1, Math.max(0, v)));
      im.data[i] = im.data[i + 1] = im.data[i + 2] = b;
      im.data[i + 3] = 255;
    }
  }
  c.putImageData(im, 0, 0);
  lensGlow = new THREE.CanvasTexture(cv);
  lensGlow.colorSpace = THREE.SRGBColorSpace;
  lensGlow.anisotropy = 4;
  return lensGlow;
}

/**
 * Sweep 10: a lit lamp lights the panel round it. Every indicator lamp carries a soft disc of its own colour a hair
 * over the surface it's mounted on (additive, under the label plates so no engraved word loses contrast), and the disc
 * follows the lens's own emissive, so every lamp list and every state drives it with nothing to wire.
 * The fall-off is a small source standing off a plane: (1 + (d/h)^2)^-1.5, d from the lamp's axis, measured in lamp
 * radii and set to 1 at the bezel's foot.
 *   gain   the paint's brightness at the bezel's foot per unit of the lens's emissive intensity
 *   reach  the disc's radius in lamp radii (it fades to nothing there)
 *   height the source's height over the paint in lamp radii (higher = a wider, softer skirt)
 *   lift   m over the paint
 *   paint  how far the light takes the enamel's colour (0 = the lamp's own colour, 1 = fully tinted by the paint)
 */
export const LAMP_SPILL = { gain: 0.055, reach: 5.5, height: 1.1, lift: 0.0009, paint: 0.45 };
let lampSpill: THREE.CanvasTexture | null = null;
function lampSpillTex() {
  if (lampSpill) return lampSpill;
  const N = 256, S = LAMP_SPILL;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const c = cv.getContext('2d')!;
  const im = c.createImageData(N, N);
  const fall = (d: number) => Math.pow(1 + (d / S.height) ** 2, -1.5);
  const foot = fall(1.45), edge = fall(S.reach);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2 * S.reach;
      const v = Math.min(1, Math.max(0, (fall(d) - edge) / (foot - edge)));
      // an ordered half-step of dither, so the long faint tail doesn't band in 8 bits
      const b = Math.floor(255 * v + ((x * 5 + y * 3) % 8) / 8);
      const i = (y * N + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = Math.min(255, b);
      im.data[i + 3] = 255;
    }
  }
  c.putImageData(im, 0, 0);
  lampSpill = new THREE.CanvasTexture(cv);
  lampSpill.colorSpace = THREE.NoColorSpace;
  return lampSpill;
}
const LAMP_SPILL_GEO = new THREE.PlaneGeometry(1, 1);

/** A calm strike for a lamp that fills much of the frame (photosensitivity, mv-flash 2026-10-26): flickerOn's three
 *  blinks in 0.6 s read as 3.5 flashes a second when the lamp is most of the picture. Here the tube catches ONCE (a
 *  soft ping to `ping` for `hold` s), sinks back to a faint `low` glow, and from `swellAt` s swells on over
 *  `swellDur` s (eased): at most one flash, then a rise. */
export type SoftStrike = { ping: number; hold: number; low: number; swellAt: number; swellDur: number };
export function softStrike(t: number, tStart: number, s: SoftStrike) {
  const u = t - tStart;
  if (u < 0) return 0;
  const on = s.low + (1 - s.low) * smooth((u - s.swellAt) / s.swellDur);
  return u < s.hold ? Math.max(s.ping, on) : on;
}

/**
 * The label plates' 2D canvases are drawn on the CPU (sweep 10 round 8; `&cpu13=0` = the before, GPU canvases), as the
 * film's section art already is (e-art, build-art, def-manual, pc-core, pc-gauge: `willReadFrequently`). Chrome draws a
 * 2D canvas on the GPU when it can, and on a shared, loaded GPU such a canvas can come back EMPTY: a cold page at 28.0 s
 * (16:9) drew the reactor's curse panel with every name plate blank and a white smear across it (REACTOR, SPEED, NARROW
 * MARGINS, FEEDS ITSELF: each plate's colour canvas empty, its normal map garbage), once in five fresh loads; the frame
 * rendered again was whole (`out/review/mv10/14/r8/v/cold-crop-1-2.jpg`). A GPU canvas's pixels are not kept when Chrome
 * drops its GPU context; a CPU canvas has none to drop. Every canvas that carries words asks for it (`mkCanvas`'s `cpu`):
 * `plateCanvas`, `plateRelief`, the annunciator tiles, the meters' faces, the AI gauge bay, the WORSE stamp, the lit
 * sign's three strips (round 8 second builder's stretch). Not the big painted surfaces (face, desk, floor, ceiling): every room canvas on the CPU (or No. 02's page-wide `andyet/canvas.ts`) took a cold page's first frame from
 * about 10-20 s to 200 s; the plates alone cost about 10-25 s once per page load.
 */
const CPU_CANVAS = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cpu13') === '0');
const CTX2D: CanvasRenderingContext2DSettings | undefined = CPU_CANVAS ? { willReadFrequently: true } : undefined;
/** a 2D canvas; `cpu`: drawn on the CPU (the label plates, CPU_CANVAS) */
export function mkCanvas(w: number, h: number, cpu = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w));
  cv.height = Math.max(2, Math.round(h));
  return [cv, cv.getContext('2d', cpu ? CTX2D : undefined)!];
}
export function mkTexture(cv: HTMLCanvasElement, srgb = true, repeat = false) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 16;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let fontsP: Promise<void> | null = null;
export function roomFontsReady() {
  fontsP ??= (async () => {
    await loadFonts();
    await Promise.all(
      ['700 80px "Big Shoulders Display"', '900 80px "Big Shoulders Display"', '600 40px "Inter Tight"', '500 40px "Martian Mono"', '400 40px "Martian Mono"'].map((f) =>
        document.fonts.load(f),
      ),
    );
  })();
  return fontsP;
}

/**
 * Look: THE LABEL PLATES (sweep 10 round 3). Every plate `plateMesh` builds is engraver's laminate (traffolyte): a satin
 * black (or warning red) skin over a pale core. Its edge is chamfered through the skin, so the core shows as a pale line
 * all round; the letters are cut through to the core and filled with matt paint, so each stroke's upper wall is in shade
 * and its lower wall catches the lamp; the skin keeps its gloss and the engraver's faint rub marks, the paint and the
 * core have none; a plate with screws carries two real slotted heads (SCREW's) over the painted ones, which stay as
 * their contact shadows. Before, a plate was a flat print with a painted grey disc for a screw.
 *   bevel, chamfer   the chamfer's width (a share of the plate's height) and its slope (1 = 45 degrees; 0 = a flat edge)
 *   core, coreAmt    the core's colour on the chamfer and how strongly it is drawn (0 = no pale edge)
 *   depth, wall      the cut's depth and its wall's width, shares of the letter size (depth 0 = flat letters)
 *   shade            the baked shade under the cut's upper edge (0..1)
 *   face, fill, rub  the skin's roughness, the paint's, and the rub marks' share of the skin's
 *   screw            the real head's radius, a share of the plate's height (0 = the painted screws as before)
 * `&plate10=0` on the studio URL (or `--q '&plate10=0'` on render/frames.ts) shows the plates as they were.
 */
export const PLATE = { bevel: 0.05, chamfer: 0.8, core: '#CFC7B2', coreAmt: 0.6, depth: 0.038, wall: 0.028, shade: 0.4, face: 0.36, fill: 0.85, rub: 0.12, screw: 0.11 };
const PLATE_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('plate10') === '0');
/** sweep 10 round 4's defect fixes in this hero; `&fix11=0` on the studio URL shows the before */
/** the curse sign's cut letters with no light behind them (state.curseSignLetters 0; sweep 10 round 8): a shade off the
 *  face's own near-black, so the sign reads as a dark bar until it strikes */
const SIGN_DARK = '#1b1917';
const FIX11 = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('fix11') === '0');
/**
 * THE RED "WORSE" STAMP on the AI curse panel (intro S8, v1's first shot), in the panel's own metres from its top
 * centre: `x`, `y` the stamp's centre, `w`, `h` its size, `rot` its tilt (rad). It lands on bare enamel below the
 * right of the AI name plate: clear of the panel's pilot lamp (at x 0.30, y -0.08: the dark dome sat in the last
 * letter, so the stamp read "WORSC") and of the name plate's right screw (x 0.12, y -0.08). Its low left corner laps
 * the blank end of the first curse label, short of its word. `&fix11=0` = where it was.
 */
export const AI_STAMP = FIX11 ? { x: 0.14, y: -0.138, w: 0.255, h: 0.098, rot: 0.12 } : { x: 0.19, y: -0.1, w: 0.3, h: 0.115, rot: 0.12 };
interface PlateRelief {
  normal?: HTMLCanvasElement;
  /** R = the clearcoat's share (the skin only), G = roughness */
  orm?: HTMLCanvasElement;
}
/** PLATE's relief for a laid-out plate: the chamfer and the cut letters as a normal map, and the gloss as a map */
function plateRelief(wPx: number, hPx: number, r: FitResult, out: PlateRelief) {
  const W = Math.max(2, Math.round(wPx)), H = Math.max(2, Math.round(hPx));
  // the letters as a soft mask: the blur is the cut's sloped wall
  const [mc, m] = mkCanvas(W, H, CPU_CANVAS);
  m.fillStyle = '#fff';
  m.fillRect(0, 0, W, H);
  m.filter = `blur(${Math.max(0.6, r.size * PLATE.wall).toFixed(2)}px)`;
  m.fillStyle = '#000';
  withoutTextAudit(() => drawFitted(m, r));
  m.filter = 'none';
  const src = m.getImageData(0, 0, W, H).data;
  const B = Math.max(2, H * PLATE.bevel), depth = r.size * PLATE.depth;
  const cut = new Float32Array(W * H), hgt = new Float32Array(W * H), edge = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      cut[i] = 1 - src[i * 4] / 255;
      edge[i] = Math.min(x + 0.5, y + 0.5, W - x - 0.5, H - y - 0.5);
      hgt[i] = Math.min(edge[i], B) * PLATE.chamfer - cut[i] * depth; // px
    }
  const [nc, n] = mkCanvas(W, H, CPU_CANVAS);
  const [oc, o] = mkCanvas(W, H, CPU_CANVAS);
  const ni = n.createImageData(W, H), oi = o.createImageData(W, H);
  const at = (x: number, y: number) => hgt[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let y = 0; y < H; y++) {
    const rub = 1 + PLATE.rub * (h2(y, W, 7) - 0.5) * 2;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const nx = -(at(x + 1, y) - at(x - 1, y)) / 2, ny = (at(x, y + 1) - at(x, y - 1)) / 2; // canvas y runs down, v up
      const l = Math.hypot(nx, ny, 1);
      ni.data[i * 4] = Math.round(255 * (0.5 + (0.5 * nx) / l));
      ni.data[i * 4 + 1] = Math.round(255 * (0.5 + (0.5 * ny) / l));
      ni.data[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l));
      ni.data[i * 4 + 3] = 255;
      const skin = (edge[i] >= B ? 1 : 0) * (1 - Math.min(1, Math.max(0, (cut[i] - 0.15) / 0.35)));
      const rough = PLATE.fill + (Math.min(1, PLATE.face * rub) - PLATE.fill) * skin;
      oi.data[i * 4] = Math.round(255 * skin);
      oi.data[i * 4 + 1] = Math.round(255 * rough);
      oi.data[i * 4 + 2] = 0;
      oi.data[i * 4 + 3] = 255;
    }
  }
  n.putImageData(ni, 0, 0);
  o.putImageData(oi, 0, 0);
  void mc;
  out.normal = nc;
  out.orm = oc;
}

/** an engraved label plate: white core lettering cut through black phenolic (or red, for warnings). With `relief`
 *  (plateMesh) it is drawn for PLATE's laminate and fills `relief` with its normal and gloss maps */
function plateCanvas(text: string, wPx: number, hPx: number, o: { id: string; bg?: string; fg?: string; maxLines?: number; screws?: boolean; weight?: number; relief?: PlateRelief } ) {
  const [cv, c] = mkCanvas(wPx, hPx, CPU_CANVAS);
  const lam = !!o.relief && PLATE_ON;
  const bg = o.bg ?? '#141210';
  c.fillStyle = bg;
  c.fillRect(0, 0, wPx, hPx);
  // a bevelled edge and faint machining
  if (!lam) {
    c.strokeStyle = 'rgba(255,255,255,0.10)';
    c.lineWidth = Math.max(2, hPx * 0.04);
    c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, wPx - c.lineWidth, hPx - c.lineWidth);
  }
  for (let k = 0; k < 60; k++) {
    c.fillStyle = `rgba(255,255,255,${0.012 + 0.02 * h2(k, wPx, 3)})`;
    c.fillRect(0, h2(k, hPx, 4) * hPx, wPx, 1);
  }
  const padX = o.screws ? hPx * 0.75 : hPx * 0.18;
  const fo: FitOptions = {
    id: o.id,
    family: 'Big Shoulders Display',
    weight: o.weight ?? 700,
    maxSize: hPx * 0.62,
    minSize: Math.max(10, hPx * 0.14),
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: o.maxLines ?? 2,
    tracking: 0.06,
    lineHeight: 1.0,
  };
  const r = fitText(c, text, { x: padX, y: hPx * 0.08, w: wPx - padX * 2, h: hPx * 0.84 }, fo);
  // the engraving: a dark cut shadow under the white core
  c.fillStyle = lam ? `rgba(0,0,0,${PLATE.shade})` : 'rgba(0,0,0,0.85)';
  c.save();
  c.translate(0, Math.max(1, r.size * (lam ? 0.022 : 0.04)));
  drawFitted(c, r);
  c.restore();
  c.fillStyle = o.fg ?? PC.label;
  drawFitted(c, r);
  if (lam) {
    // the chamfer through the skin: the pale core all round
    const B = Math.max(2, hPx * PLATE.bevel);
    c.save();
    c.globalAlpha = PLATE.coreAmt;
    c.strokeStyle = PLATE.core;
    c.lineWidth = B;
    c.strokeRect(B / 2, B / 2, cv.width - B, cv.height - B);
    c.restore();
    plateRelief(cv.width, cv.height, r, o.relief!);
  }
  if (o.screws && lam && PLATE.screw > 0) {
    // real heads stand here (plateMesh): the painted screw is their contact shadow
    for (const sx of [hPx * 0.35, wPx - hPx * 0.35]) {
      const R = hPx * PLATE.screw;
      const g = c.createRadialGradient(sx, hPx / 2 + R * 0.12, R * 0.7, sx, hPx / 2 + R * 0.12, R * 1.45);
      g.addColorStop(0, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, hPx / 2 + R * 0.12, R * 1.45, 0, Math.PI * 2);
      c.fill();
    }
  } else if (o.screws) {
    for (const sx of [hPx * 0.35, wPx - hPx * 0.35]) {
      const g = c.createRadialGradient(sx - 2, hPx / 2 - 2, 1, sx, hPx / 2, hPx * 0.13);
      g.addColorStop(0, '#d8dadc');
      g.addColorStop(1, '#55585a');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, hPx / 2, hPx * 0.13, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#2a2a2a';
      c.lineWidth = Math.max(1.5, hPx * 0.025);
      c.beginPath();
      const a = h2(sx | 0, 9) * Math.PI;
      c.moveTo(sx - Math.cos(a) * hPx * 0.1, hPx / 2 - Math.sin(a) * hPx * 0.1);
      c.lineTo(sx + Math.cos(a) * hPx * 0.1, hPx / 2 + Math.sin(a) * hPx * 0.1);
      c.stroke();
    }
  }
  return cv;
}

/** an annunciator tile: frosted glass with engraved letters, lit from behind */
function tileCanvas(text: string, wPx: number, hPx: number, id: string) {
  const [cv, c] = mkCanvas(wPx, hPx, CPU_CANVAS);
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, wPx, hPx);
  const r = fitText(c, text, { x: wPx * 0.06, y: hPx * 0.1, w: wPx * 0.88, h: hPx * 0.8 }, {
    id,
    family: 'Big Shoulders Display',
    weight: 800,
    maxSize: hPx * 0.6,
    minSize: Math.max(9, hPx * 0.12),
    upper: true,
    align: 'center',
    valign: 'middle',
    maxLines: 3,
    tracking: 0.05,
    lineHeight: 1.0,
  });
  c.fillStyle = '#1a1a1a';
  drawFitted(c, r);
  return cv;
}

/** the enamel's surface: subtle mottling + orange peel (map) */
let enamelTexP: { map: THREE.CanvasTexture; rough: THREE.CanvasTexture } | null = null;
function enamelTex() {
  if (enamelTexP) return enamelTexP;
  const N = 512;
  const [cv, c] = mkCanvas(N, N);
  const [rv, r] = mkCanvas(N, N);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, N, N);
  r.fillStyle = '#7a7a7a';
  r.fillRect(0, 0, N, N);
  for (let k = 0; k < 2600; k++) {
    const x = h2(k, 1) * N, y = h2(k, 2) * N, s = 2 + 18 * h2(k, 3) ** 3;
    const v = h2(k, 4);
    c.fillStyle = `rgba(${v > 0.5 ? '255,255,250' : '40,48,44'},${0.02 + 0.03 * h2(k, 5)})`;
    c.beginPath();
    c.arc(x, y, s, 0, Math.PI * 2);
    c.fill();
    r.fillStyle = `rgba(${v > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + 0.05 * h2(k, 6)})`;
    r.beginPath();
    r.arc(x, y, s * 0.6, 0, Math.PI * 2);
    r.fill();
  }
  enamelTexP = { map: mkTexture(cv, true, true), rough: mkTexture(rv, false, true) };
  return enamelTexP;
}


/**
 * Sweep 10: the paint's skin. Sprayed enamel dries with an orange peel: a fine, shallow ripple in the top coat that
 * breaks up every reflection of the tubes and gives the key something to rake across. One tiling normal map
 * (`tile` m a repeat, `px` px across), two sizes of ripple (`fine` and `coarse`: their wavelengths in m; `coarseAmt`:
 * the coarse one's height against the fine one's), laid on the console's face and desk and on the curse panels'
 * bodies, each with its own repeat so the ripple is the same size everywhere.
 *   slope  the ripple's RMS slope (0.1 = barely there, 0.3 = a thick brushed-on coat)
 *   coat   how strongly it bends the clearcoat's reflections
 *   base   how strongly it bends the paint's own shading under the coat
 *   aniso  the map's anisotropic filtering: kept low on purpose, so a panel seen edge-on smooths out instead of
 *          glittering (16 = every ripple stays sharp at grazing angles and sparkles as the camera moves)
 */
export const ENAMEL_PEEL = { tile: 0.16, px: 512, fine: 0.003, coarse: 0.009, coarseAmt: 0.7, slope: 0.065, coat: 0.5, base: 0.3, aniso: 2 };
let enamelPeel: THREE.CanvasTexture | null = null;
/** the orange peel's normal map for a surface of w × h metres whose UVs run 0..1 across it */
function peelTex(w: number, h: number) {
  if (!enamelPeel) {
    const E = ENAMEL_PEEL, N = E.px;
    // band-limited noise that tiles: white noise, blurred with wrap-around (three box passes each way = a Gaussian)
    const field = (seed: number, wavelength: number) => {
      let f = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) f[i] = h2(i % N, Math.floor(i / N), seed) - 0.5;
      const rad = Math.max(1, Math.round(((wavelength / E.tile) * N) / 4));
      const pass = (src: Float32Array, dx: number, dy: number) => {
        const dst = new Float32Array(N * N);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            let a = 0;
            for (let k = -rad; k <= rad; k++) a += src[((y + k * dy + N * 8) % N) * N + ((x + k * dx + N * 8) % N)];
            dst[y * N + x] = a;
          }
        return dst;
      };
      for (let k = 0; k < 2; k++) f = pass(pass(f, 1, 0), 0, 1);
      let m = 0, v = 0;
      for (let i = 0; i < N * N; i++) m += f[i];
      m /= N * N;
      for (let i = 0; i < N * N; i++) v += (f[i] - m) ** 2;
      const sd = Math.sqrt(v / (N * N)) || 1;
      for (let i = 0; i < N * N; i++) f[i] = (f[i] - m) / sd;
      return f;
    };
    const fine = field(71, E.fine), coarse = field(72, E.coarse);
    const hgt = new Float32Array(N * N);
    // height in px units: a ripple's slope is its height over a quarter of its wavelength
    const pxOf = (m: number) => (m / E.tile) * N;
    for (let i = 0; i < N * N; i++) hgt[i] = fine[i] * pxOf(E.fine) + coarse[i] * pxOf(E.coarse) * E.coarseAmt;
    const gx = new Float32Array(N * N), gy = new Float32Array(N * N);
    let g2 = 0;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        gx[i] = (hgt[y * N + ((x + 1) % N)] - hgt[y * N + ((x + N - 1) % N)]) / 2;
        gy[i] = (hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x]) / 2;
        g2 += gx[i] ** 2 + gy[i] ** 2;
      }
    const k = E.slope / (Math.sqrt(g2 / (N * N)) || 1);
    const [cv, c] = mkCanvas(N, N);
    const im = c.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const nx = -gx[i] * k, ny = gy[i] * k; // canvas y runs down, the texture's v up
      const l = Math.hypot(nx, ny, 1);
      im.data[i * 4] = Math.round(255 * (0.5 + (0.5 * nx) / l));
      im.data[i * 4 + 1] = Math.round(255 * (0.5 + (0.5 * ny) / l));
      im.data[i * 4 + 2] = Math.round(255 * (0.5 + 0.5 / l));
      im.data[i * 4 + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    enamelPeel = mkTexture(cv, false, true);
  }
  const t = enamelPeel.clone();
  t.repeat.set(w / ENAMEL_PEEL.tile, h / ENAMEL_PEEL.tile);
  t.anisotropy = ENAMEL_PEEL.aniso;
  t.needsUpdate = true;
  return t;
}
/** ENAMEL_PEEL on a painted material whose UVs run 0..1 across w × h metres */
function peelOn(m: THREE.MeshPhysicalMaterial, w: number, h: number) {
  const t = peelTex(w, h);
  m.normalMap = t;
  m.normalScale = new THREE.Vector2(ENAMEL_PEEL.base, ENAMEL_PEEL.base);
  m.clearcoatNormalMap = t;
  m.clearcoatNormalScale = new THREE.Vector2(ENAMEL_PEEL.coat, ENAMEL_PEEL.coat);
  return m;
}

/**
 * Sweep 10: real screw heads. The face's seam screws were painted dots; now a slotted pan head of plated steel stands
 * on each (the painted one under it is its contact shadow), and each curse panel is held by four at its corners.
 * `r`, `h`: the head's radius and height (m); `slot`: the slot's half-width in radii; `cut`: how deep it's cut (0..1
 * of the head's height); `rough`, `color`: the plating; `inset`: the curse panels' screws from their corners (m).
 */
export const SCREW = { r: 0.0045, h: 0.0017, slot: 0.13, cut: 0.62, rough: 0.34, color: '#B4B6B0', inset: 0.03 };
let screwGeoP: THREE.BufferGeometry | null = null;
function screwGeo() {
  if (screwGeoP) return screwGeoP;
  const S = SCREW, e = 0.012;
  // a grid over the head with two tight columns each side of the slot, so its walls stand straight
  const xs = [-1, -0.92, -0.8, -0.64, -0.46, -0.3, -S.slot - e, -S.slot, 0, S.slot, S.slot + e, 0.3, 0.46, 0.64, 0.8, 0.92, 1];
  const ys: number[] = [];
  for (let j = 0; j <= 16; j++) ys.push(-Math.cos((j / 16) * Math.PI)); // closer rows toward the rim
  const pos: number[] = [], idx: number[] = [];
  for (const y of ys)
    for (const x of xs) {
      let px = x, py = y;
      const d = Math.hypot(x, y);
      if (d > 1) {
        px = x / d;
        py = y / d;
      }
      const dd = Math.min(1, Math.hypot(px, py));
      let z = Math.pow(1 - dd ** 3, 0.6);
      if (Math.abs(x) <= S.slot + 1e-6) z = Math.min(z, 1 - S.cut);
      pos.push(px * S.r, py * S.r, z * S.h);
    }
  const W = xs.length;
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c2 = a + W, d2 = c2 + 1;
      idx.push(a, b, d2, a, d2, c2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  screwGeoP = g;
  return g;
}
let screwMatP: THREE.MeshStandardMaterial | null = null;
function screwMat() {
  screwMatP ??= new THREE.MeshStandardMaterial({ color: SCREW.color, metalness: 1, roughness: SCREW.rough, envMapIntensity: 0.9 });
  return screwMatP;
}

// ---------------------------------------------------------------- enamel painting (canvas)
const PAINT = {
  /** px per metre of the painted face, desk and kick textures */
  ppm: 560,
  /** how dark the soft shadow round each instrument is */
  ao: 0.22,
};

/** the AI twin's bay (right of REACTOR), painted ready for it before it arrives (intro S6 looks at it for ~8 s): the
 *  old instruments' holes blanked and painted over, the twin's outline masked off and resprayed fresh, the fitters'
 *  grease-pencil marks at its corners and centre. All paint (nothing proud of the face: the twin rolls over it), all
 *  inside the twin's outline by `inset` (m), so the installed twin hides it. `fresh` = how far the new coat covers
 *  the old mottling (0..1), `gloss` how much smoother it is, `marks` the pencil's strength, `blanks` the blanking
 *  plates' edges under the paint */
const AI_BAY = { inset: 0.012, fresh: 0.55, gloss: 0.16, marks: 0.42, blanks: 0.16 };

/** the desk's wear at macro size (sweep 7, critic-w2 #8): its painted skin is PAINT.ppm over 12.6 m, too coarse for
 *  scuffs in the E-STOP and LOG macros, so a tiling layer lies a hair over the paint (`lift` m, under the contact
 *  shadows): hairline scratches, most along the desk (sleeves, binders and clipboards slide sideways; `across` of
 *  them run down the slope), light where the clearcoat is cut (`light`) and dark where grime sits in them (`dark`),
 *  and faint dull wipes (`wipes`, `wipeA`). `tile` m per repeat at `ppm`. `rest`: the polish dulled where hands rest
 *  (roughness added at the front of each working panel). `ring`: a tea ring where the mug stood before (offset from
 *  the mug, m along the desk and down the slope; its radius and strength) */
const DESK_WEAR = {
  tile: 0.5,
  ppm: 2048,
  lift: 0.00015,
  scratches: 1200,
  across: 0.12,
  light: 0.26,
  dark: 0.18,
  wipes: 12,
  wipeA: 0.07,
  rest: 0.16,
  ring: { dx: -0.11, ds: 0.05, r: 0.0385, a: 0.3 },
};

function deskWearTex() {
  const S = DESK_WEAR, N = Math.round(S.tile * S.ppm);
  const [cv, c] = mkCanvas(N, N);
  const tiled = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) fn(ox, oy);
  };
  for (let k = 0; k < S.wipes; k++) {
    const x = h2(k, 911) * N, y = h2(k, 912) * N, rx = (0.05 + 0.12 * h2(k, 913)) * S.ppm, ry = rx * (0.2 + 0.25 * h2(k, 914));
    tiled((ox, oy) => {
      c.save();
      c.translate(x + ox, y + oy);
      c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, `rgba(196,204,200,${S.wipeA})`);
      g.addColorStop(1, 'rgba(196,204,200,0)');
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    });
  }
  c.lineCap = 'round';
  for (let k = 0; k < S.scratches; k++) {
    const x = h2(k, 921) * N, y = h2(k, 922) * N;
    const len = (0.002 + 0.032 * h2(k, 923) ** 2) * S.ppm;
    const a = (h2(k, 924) < S.across ? Math.PI / 2 : 0) + (h2(k, 925) - 0.5) * 0.35;
    const light = h2(k, 926) < 0.65;
    const v = 0.35 + 0.65 * h2(k, 927);
    c.strokeStyle = light ? `rgba(214,222,218,${S.light * v})` : `rgba(6,10,9,${S.dark * v})`;
    c.lineWidth = 0.8 + 1.3 * h2(k, 928) ** 2;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len, bow = (h2(k, 929) - 0.5) * len * 0.15;
    tiled((ox, oy) => {
      if (x + ox < -len || x + ox > N + len || y + oy < -len || y + oy > N + len) return;
      c.beginPath();
      c.moveTo(x + ox - dx / 2, y + oy - dy / 2);
      c.quadraticCurveTo(x + ox - Math.sin(a) * bow, y + oy + Math.cos(a) * bow, x + ox + dx / 2, y + oy + dy / 2);
      c.stroke();
    });
  }
  return mkTexture(cv, true, true);
}

/** the tea ring (DESK_WEAR.ring) on a 0.1 m decal: a thin broken ring, darker where the tea pooled at its foot */
function mugRingTex() {
  const R = DESK_WEAR.ring, P = 2560, N = Math.round(0.1 * P);
  const [cv, c] = mkCanvas(N, N);
  const r = R.r * P;
  for (let k = 0; k < 220; k++) {
    const a0 = (k / 220) * Math.PI * 2, a1 = ((k + 1.2) / 220) * Math.PI * 2;
    const pool = 0.5 + 0.5 * Math.cos(a0 - 1.9);
    const gap = a0 > 4.3 && a0 < 4.9 ? 0.15 : 1;
    const w = (1.4 + 2.2 * pool + 0.8 * h2(k, 931)) * gap;
    c.strokeStyle = `rgba(86,52,22,${R.a * (0.45 + 0.55 * pool) * gap * (0.8 + 0.2 * h2(k, 932))})`;
    c.lineWidth = w;
    c.beginPath();
    c.arc(N / 2, N / 2, r + (h2(k, 933) - 0.5) * 0.8, a0, a1);
    c.stroke();
  }
  const g = c.createRadialGradient(N / 2, N / 2, r * 0.2, N / 2, N / 2, r);
  g.addColorStop(0, 'rgba(86,52,22,0)');
  g.addColorStop(1, `rgba(86,52,22,${R.a * 0.12})`);
  c.fillStyle = g;
  c.beginPath();
  c.arc(N / 2, N / 2, r, 0, Math.PI * 2);
  c.fill();
  return mkTexture(cv);
}

function paintEnamel(c: CanvasRenderingContext2D, r: CanvasRenderingContext2D, W: number, H: number, PPM: number, seed: number, base: string = PC.enamel) {
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(108,108,108)';
  r.fillRect(0, 0, W, H);
  // low-frequency mottling: brush-sprayed enamel is never perfectly even
  const n = Math.round((W * H) / (PPM * PPM) * 30);
  for (let k = 0; k < n; k++) {
    const x = h2(k, seed, 1) * W, y = h2(k, seed, 2) * H, rad = (0.03 + 0.15 * h2(k, seed, 3)) * PPM;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const light = h2(k, seed, 4) > 0.5;
    g.addColorStop(0, light ? 'rgba(255,255,248,0.035)' : 'rgba(20,28,24,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    const gr = r.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.10)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    r.fillStyle = gr;
    r.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // orange peel and dust nibs (roughness only, plus the odd nib in colour)
  const nibs = Math.round((W * H) / (PPM * PPM) * 900);
  for (let k = 0; k < nibs; k++) {
    const x = h2(k, seed, 5) * W, y = h2(k, seed, 6) * H;
    r.fillStyle = `rgba(${h2(k, seed, 7) > 0.5 ? '255,255,255' : '0,0,0'},0.18)`;
    r.fillRect(x, y, 2, 2);
    if (k % 9 === 0) {
      c.fillStyle = 'rgba(255,255,250,0.10)';
      c.fillRect(x, y, 1, 1);
    }
  }
}

/** a paint chip: primer and bare steel showing, a lighter broken rim */
function chip(c: CanvasRenderingContext2D, r: CanvasRenderingContext2D, x: number, y: number, rad: number, seed: number) {
  if (rad < 0.6) return;
  const pts: [number, number][] = [];
  const n = 6 + Math.floor(h2(seed, 1) * 5);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = rad * (0.5 + 0.7 * h2(seed, k + 2));
    pts.push([x + Math.cos(a) * rr * 1.3, y + Math.sin(a) * rr]);
  }
  const path = (g: CanvasRenderingContext2D, grow: number) => {
    g.beginPath();
    pts.forEach(([px, py], k) => {
      const qx = x + (px - x) * grow, qy = y + (py - y) * grow;
      if (k === 0) g.moveTo(qx, qy);
      else g.lineTo(qx, qy);
    });
    g.closePath();
  };
  c.fillStyle = 'rgba(236,236,226,0.35)';
  path(c, 1.35);
  c.fill();
  c.fillStyle = h2(seed, 30) > 0.4 ? '#3B3F3C' : '#7A7F82';
  path(c, 1);
  c.fill();
  r.fillStyle = 'rgba(255,255,255,0.7)';
  path(r, 1);
  r.fill();
}

function screw(c: CanvasRenderingContext2D, x: number, y: number, rad: number, seed: number) {
  const g = c.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
  g.addColorStop(0, '#e2e4e2');
  g.addColorStop(0.7, '#8d918f');
  g.addColorStop(1, '#3d413f');
  c.fillStyle = 'rgba(10,14,12,0.5)';
  c.beginPath();
  c.arc(x, y + rad * 0.15, rad * 1.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, rad, 0, Math.PI * 2);
  c.fill();
  const a = h2(Math.round(seed), 3) * Math.PI;
  c.strokeStyle = 'rgba(20,20,20,0.8)';
  c.lineWidth = Math.max(1, rad * 0.25);
  c.beginPath();
  c.moveTo(x - Math.cos(a) * rad * 0.8, y - Math.sin(a) * rad * 0.8);
  c.lineTo(x + Math.cos(a) * rad * 0.8, y + Math.sin(a) * rad * 0.8);
  c.stroke();
}


/** a moulded bezel: a rounded rectangle with a rounded window cut through it, bevelled, depth along +z from z = 0 */
export function bezelGeometry(w: number, h: number, hw: number, hh: number, depth: number, r = 0.02, hr = 0.015, bevel = 0.006) {
  const rr = (sh: THREE.Path | THREE.Shape, W: number, H: number, R: number) => {
    sh.moveTo(-W / 2 + R, -H / 2);
    sh.lineTo(W / 2 - R, -H / 2);
    sh.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + R);
    sh.lineTo(W / 2, H / 2 - R);
    sh.quadraticCurveTo(W / 2, H / 2, W / 2 - R, H / 2);
    sh.lineTo(-W / 2 + R, H / 2);
    sh.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - R);
    sh.lineTo(-W / 2, -H / 2 + R);
    sh.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + R, -H / 2);
  };
  const shape = new THREE.Shape();
  rr(shape, w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel));
  const hole = new THREE.Path();
  rr(hole, hw + bevel * 2, hh + bevel * 2, hr + bevel);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, bevel);
  g.computeVertexNormals();
  return g;
}


/** the board face's outline (centred on the face's middle) with the specimen window cut out */
function faceOutline(len: number, faceH: number) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, -faceH / 2);
  s.lineTo(len / 2, -faceH / 2);
  s.lineTo(len / 2, faceH / 2);
  s.lineTo(-len / 2, faceH / 2);
  s.closePath();
  const S = ROOM.specimenSlot;
  const cx = ROOM.at.specimen, cy = ROOM.faceCY - (ROOM.board.faceY0 + faceH / 2);
  const h = new THREE.Path();
  h.moveTo(cx - S.w / 2, cy - S.h / 2);
  h.lineTo(cx - S.w / 2, cy + S.h / 2);
  h.lineTo(cx + S.w / 2, cy + S.h / 2);
  h.lineTo(cx + S.w / 2, cy - S.h / 2);
  h.closePath();
  s.holes.push(h);
  return s;
}

// ---------------------------------------------------------------- paper helpers (exported for callers)
/** the strip-chart's printed grid on its paper, scrolled by `scroll` metres of paper fed (paper moves down) */
export function drawChartPaper(c: CanvasRenderingContext2D, w: number, h: number, scroll = 0) {
  c.fillStyle = '#EEE9D8';
  c.fillRect(0, 0, w, h);
  const pxPerM = h / ROOM.chart.h;
  const off = ((scroll * pxPerM) % (h / 10) + h / 10) % (h / 10);
  c.strokeStyle = 'rgba(200,70,60,0.35)';
  c.lineWidth = 1;
  for (let k = -1; k <= 50; k++) {
    const y = k * (h / 50) + (off % (h / 50));
    c.globalAlpha = k % 5 === 0 ? 0.9 : 0.4;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  for (let k = 0; k <= 20; k++) {
    const x = (k / 20) * w;
    c.globalAlpha = k % 5 === 0 ? 0.9 : 0.4;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** a blank operator's log sheet for the clipboard (ruled, a printed header band) */
export function drawClipboardPaper(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = '#EDE6D2';
  c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(70,90,120,0.28)';
  c.lineWidth = 2;
  for (let y = h * 0.16; y < h * 0.95; y += h * 0.034) {
    c.beginPath();
    c.moveTo(w * 0.06, y);
    c.lineTo(w * 0.94, y);
    c.stroke();
  }
  c.strokeStyle = 'rgba(180,50,40,0.35)';
  c.beginPath();
  c.moveTo(w * 0.15, h * 0.12);
  c.lineTo(w * 0.15, h * 0.96);
  c.stroke();
}

/** a soft shadow decal's material: black through an alpha map (white = full shadow), drawn over the surface it lies on */
export function contactShadowMat(alpha: THREE.Texture) {
  return new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: alpha, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
/** the clipboard's contact shadow (CLIPBOARD.shadow) on a 0.30 × 0.39 m decal centred under the 0.24 × 0.33 m board */
function clipboardShadowTex() {
  const PPM = 1600, W = Math.round(0.3 * PPM), H = Math.round(0.39 * PPM);
  const [cv, c] = mkCanvas(W, H);
  const S = CLIPBOARD.shadow;
  c.fillStyle = '#000';
  c.fillRect(0, 0, W, H);
  const rect = (dx: number, dz: number, grow: number) => {
    const w = (0.24 + grow) * PPM, h = (0.33 + grow) * PPM, r = 0.004 * PPM;
    const x = W / 2 - w / 2 + dx * PPM, y = H / 2 - h / 2 + dz * PPM;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  c.filter = `blur(${(S.soft * PPM).toFixed(1)}px)`;
  c.fillStyle = `rgba(255,255,255,${S.softDark})`;
  rect(S.off[0], S.off[1], 0.002);
  c.filter = `blur(${(S.rim * PPM).toFixed(1)}px)`;
  c.fillStyle = `rgba(255,255,255,${S.rimDark})`;
  rect(0, 0, 0.001);
  c.filter = 'none';
  return mkTexture(cv, false);
}

/** the clipboard's masonite (CLIPBOARD.board): fibre speckle, faint long fibres, a worn lighter rim, a few scuffs */
function hardboardTex() {
  const W = 384, H = 528;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = CLIPBOARD.board;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000; i++) {
    const v = h2(i, 3);
    c.fillStyle = v > 0.5 ? `rgba(255,226,180,${0.03 + 0.05 * h2(i, 4)})` : `rgba(20,10,4,${0.05 + 0.07 * h2(i, 4)})`;
    c.fillRect(h2(i, 1) * W, h2(i, 2) * H, 1 + h2(i, 5) * 1.5, 1);
  }
  c.lineWidth = 1;
  for (let i = 0; i < 160; i++) {
    const x = h2(i, 11) * W, y = h2(i, 12) * H, a = (h2(i, 13) - 0.5) * 0.6, l = 6 + h2(i, 14) * 18;
    c.strokeStyle = h2(i, 15) > 0.5 ? 'rgba(255,220,170,0.05)' : 'rgba(30,16,6,0.06)';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  // the rim, rubbed lighter by hands and the desk
  for (let k = 0; k < 14; k++) {
    c.strokeStyle = `rgba(214,170,120,${0.05 * (1 - k / 14)})`;
    c.strokeRect(k + 0.5, k + 0.5, W - 2 * k - 1, H - 2 * k - 1);
  }
  // scuffs: short pale arcs
  for (let i = 0; i < 12; i++) {
    c.strokeStyle = 'rgba(230,196,150,0.08)';
    c.lineWidth = 1 + h2(i, 31) * 2;
    c.beginPath();
    c.arc(h2(i, 32) * W, h2(i, 33) * H, 10 + h2(i, 34) * 30, h2(i, 35) * 6, h2(i, 35) * 6 + 0.4 + h2(i, 36) * 0.6);
    c.stroke();
  }
  return mkTexture(cv);
}
/** a plain log sheet under the top one (CLIPBOARD.under): its tone, the ruling's ends, a handled edge */
function underSheetTex(tone: string, seed: number) {
  const W = 256, H = 362;
  const [cv, c] = mkCanvas(W, H);
  c.fillStyle = tone;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(70,90,120,0.22)';
  c.lineWidth = 1;
  for (let y = H * 0.16; y < H * 0.95; y += H * 0.034) {
    c.beginPath();
    c.moveTo(W * 0.06, y);
    c.lineTo(W * 0.94, y);
    c.stroke();
  }
  for (let k = 0; k < 4; k++) {
    c.strokeStyle = `rgba(90,70,40,${0.05 * (1 - k / 4) * (1 + 0.3 * seed)})`;
    c.strokeRect(k + 0.5, k + 0.5, W - 2 * k - 1, H - 2 * k - 1);
  }
  return mkTexture(cv);
}

// ---------------------------------------------------------------- canvas pieces
export class CanvasPiece {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  constructor(w: number, h: number, srgb = true) {
    [this.canvas, this.ctx] = mkCanvas(w, h);
    this.texture = mkTexture(this.canvas, srgb);
    this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
  }
  refresh() {
    this.texture.needsUpdate = true;
  }
  draw(fn: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
    const c = this.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    fn(c, this.canvas.width, this.canvas.height);
    c.restore();
    this.refresh();
  }
  setCanvas(cv: HTMLCanvasElement) {
    this.canvas = cv;
    this.ctx = cv.getContext('2d')!;
    this.texture.image = cv;
    this.texture.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the CRT shader
/**
 * The CRT's glass as a dark mirror (state.crt.glass; sweep 10 round 8). A dead tube was a flat black rectangle, half of
 * a 16:9 frame at the hook's door (90.8-97.6). A real faceplate is a section of a sphere, so the hall's two rows of
 * ceiling fixtures hang in it as bent, broken bars that slide as the camera moves; a lamp beside the tube lays a faint
 * tint on the side of the glass that faces it. All of it is computed from the camera and the room's own geometry
 * (ROOM.tubes, ROOM.ceilY): no texture, nothing random.
 *   radius   the faceplate's sphere (m): smaller = rounder, the bars sit lower and bend more
 *   bar      a tube's level in the glass at the middle of the face (linear, × the hall's tubes' level × state.crt.glass)
 *   soft     a bar's softness: [at the glass, per metre the reflected ray travels] (m on the ceiling)
 *   ceiling  the lit ceiling round each row of fixtures, × `bar`
 *   edge     how much stronger the mirror is at a grazing view (Fresnel)
 *   lamp     the tint a lamp beside the tube lays on the glass (state.crt.glassLamp: its colour × level, its place)
 */
export const CRT_GLASS = { radius: 0.75, bar: 0.085, soft: [0.03, 0.02] as [number, number], ceiling: 0.3, edge: 3, lamp: 0.035 };
const g4 = (n: number) => n.toFixed(4);
const CRT_VERT = /* glsl */ `varying vec2 vUv; varying vec3 vLocal; varying vec3 vCam;
  void main(){ vUv = uv; vLocal = position; vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CRT_FRAG = /* glsl */ `
  uniform sampler2D tMap; uniform float uPower, uGain, uTime;
  uniform float uGlass; uniform vec3 uGlassLamp; uniform vec3 uGlassLampAt;
  varying vec2 vUv; varying vec3 vLocal; varying vec3 vCam;
  // the room in the glass (CRT_GLASS): lengths in m, in the tube face's own frame (x right, y up, z out of the wall)
  vec3 crtGlass(vec2 q){
    vec2 p = q * vec2(${g4(ROOM.crt.w / 2)}, ${g4(ROOM.crt.h / 2)});
    float R = ${g4(CRT_GLASS.radius)};
    vec3 n = normalize(vec3(p / R, sqrt(max(1.0 - dot(p, p) / (R * R), 0.05))));
    vec3 v = normalize(vLocal - vCam);
    vec3 r = reflect(v, n);
    float fres = 1.0 + ${g4(CRT_GLASS.edge)} * pow(1.0 - max(dot(-v, n), 0.0), 3.0);
    vec3 col = vec3(0.0);
    if (r.y > 0.02) {
      float s = (${g4(ROOM.ceilY - 0.085 - (ROOM.faceCY + 0.08))} - vLocal.y) / r.y;
      vec2 h = vLocal.xz + r.xz * s;
      // fixtures every 1.6 m along the wall, a 1.22 m tube pair in each; two rows out from the wall
      float along = abs(mod(h.x - ${g4(ROOM.tubes[0].x - ROOM.at.crt)} + 0.8, 1.6) - 0.8);
      float len = 1.0 - smoothstep(0.56, 0.68, along);
      float soft = ${g4(CRT_GLASS.soft[0])} + ${g4(CRT_GLASS.soft[1])} * s;
      float z0 = h.y - ${g4(ROOM.tubes[0].z - 0.04)}, z1 = h.y - ${g4(ROOM.tubes[10].z - 0.04)};
      float bars = exp(-pow((z0 - 0.055) / soft, 2.0)) + exp(-pow((z0 + 0.055) / soft, 2.0))
                 + exp(-pow((z1 - 0.055) / soft, 2.0)) + exp(-pow((z1 + 0.055) / soft, 2.0));
      float ceil = (exp(-pow(z0 / 0.5, 2.0)) + exp(-pow(z1 / 0.5, 2.0))) * (0.55 + 0.45 * len);
      col += vec3(0.93, 0.98, 1.0) * ${g4(CRT_GLASS.bar)} * (bars * len + ceil * ${g4(CRT_GLASS.ceiling)}) * uGlass;
    }
    // a lamp beside the tube: its light on the side of the glass that faces it (the dust on a faceplate scatters it)
    vec3 toL = uGlassLampAt - vec3(p, 0.0);
    float facing = max(dot(n, normalize(toL)), 0.0);
    col += uGlassLamp * ${g4(CRT_GLASS.lamp)} * facing * facing / (0.15 + dot(toL, toL));
    return col * fres;
  }
  void main(){
    // barrel curvature of the tube face
    vec2 q = vUv * 2.0 - 1.0;
    q *= 1.0 + 0.045 * dot(q, q);
    vec2 uv = q * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(crtGlass(vUv * 2.0 - 1.0), 1.0); return; }
    vec3 c = texture2D(tMap, uv).rgb;
    // phosphor bleed: a soft halo from neighbours
    vec2 px = vec2(1.0 / 1024.0, 1.0 / 768.0);
    vec3 halo = (texture2D(tMap, uv + px * vec2(3.0, 0.0)).rgb + texture2D(tMap, uv - px * vec2(3.0, 0.0)).rgb
               + texture2D(tMap, uv + px * vec2(0.0, 3.0)).rgb + texture2D(tMap, uv - px * vec2(0.0, 3.0)).rgb) * 0.25;
    c = max(c, halo * 0.55);
    c = pow(c, vec3(2.2));
    // scanlines (the raster) and a faint aperture grille
    float scan = 0.72 + 0.28 * pow(abs(sin(uv.y * 768.0 * 3.14159 * 0.5)), 1.4);
    float grille = 0.9 + 0.1 * sin(uv.x * 1024.0 * 3.14159);
    // the tube's own faint glow (an unlit phosphor is not black) and edge falloff
    float vig = smoothstep(1.25, 0.55, length(q));
    vec3 base = vec3(0.004, 0.012, 0.008);
    vec3 col = (base + c * scan * grille * uGain) * vig * uPower;
    col += crtGlass(vUv * 2.0 - 1.0);
    gl_FragColor = vec4(col, 1.0);
  }`;
const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---------------------------------------------------------------- the room
interface Meter {
  needle: THREE.Object3D;
  idle: number;
  seed: number;
  pos: THREE.Vector3;
}
interface Lamp {
  mat: THREE.MeshStandardMaterial;
  color: THREE.Color;
  idle: number;
  pos: THREE.Vector3;
}
interface CursePanel {
  root: THREE.Group;
  lamps: Lamp[];
  worse: THREE.MeshStandardMaterial[];
  extra: THREE.MeshStandardMaterial[];
  pilot: THREE.MeshStandardMaterial;
  back: THREE.MeshStandardMaterial;
  stamp?: THREE.Mesh;
  lampLocal: THREE.Vector3[];
  worseLocal: THREE.Vector3[];
  extraLocal: THREE.Vector3;
  plateLocal: THREE.Vector3;
}

export class PcRoom {
  readonly group = new THREE.Group();
  readonly slots = { gauge: new THREE.Group(), gaugeAI: new THREE.Group(), specimen: new THREE.Group(), timer: new THREE.Group() };
  readonly crt = new CanvasPiece(1024, 768, true);
  readonly clipboard = new CanvasPiece(1024, 1448, true);
  readonly chart = new CanvasPiece(768, 1024, true);

  private mats!: Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
  /** the room's own materials (enamel, enamelDark, bakelite, chrome, brass, black, glass, red, face, needle, wall, floor, ceiling), to match them in your own props */
  get materials() {
    return this.mats;
  }
  /** how many brake rods the rod board shows (rod{i} anchors, rods.out indices) */
  get rodCount() {
    return this.rodPos.length;
  }
  private meters: Meter[] = [];
  /** LAMP_SPILL: each lamp's light on the paint (follows its lens's emissive at the end of update) */
  private spills: { lens: THREE.MeshStandardMaterial; mat: THREE.MeshBasicMaterial; mesh: THREE.Mesh }[] = [];
  private lamps: Lamp[] = [];
  private reactorPanel!: CursePanel;
  private aiPanel!: CursePanel;
  private tubeMats: THREE.MeshStandardMaterial[] = [];
  private areaLights: THREE.RectAreaLight[] = [];
  private hemi!: THREE.HemisphereLight;
  private key!: THREE.DirectionalLight;
  private poolLights: THREE.SpotLight[] = [];
  private alarmLights: THREE.PointLight[] = [];
  private alarmMats: THREE.MeshStandardMaterial[] = [];
  private emergencyLights: THREE.PointLight[] = [];
  private emergencyMats: THREE.MeshStandardMaterial[] = [];
  private gaugeLamp!: THREE.SpotLight;
  /** state.roomEnv: the probe of this hall (made on first use) and which env the room's materials show now */
  private cin!: Cinema;
  private probe: THREE.Texture | null = null;
  private envShown: THREE.Texture | null = null;
  /** state.ceilingGlow: per tube (x, z, level) for the ceiling's shader, and the gain */
  private ceilGlow = { value: ROOM.tubes.map((tb) => new THREE.Vector3(tb.x, tb.z, 0)) };
  private ceilGain = { value: 0 };
  private crtMat!: THREE.ShaderMaterial;
  private rodNeedles!: THREE.InstancedMesh;
  private rodLamps!: THREE.InstancedMesh;
  private rodPos: THREE.Vector2[] = [];
  /** the default rod pattern: ROOM.rodsInDefault rods in (the same ones builder D starts the night from), the rest out */
  private rodDefault: number[] = [];
  private counter = new CanvasPiece(256, 128, true);
  private counterShown = NaN;
  private rulePlate!: THREE.Mesh;
  private ruleMat!: THREE.MeshStandardMaterial;
  private levers: { pivot: THREE.Group; tip: THREE.Vector3 }[] = [];
  private estopGuard!: THREE.Group;
  private estopCap!: THREE.Group;
  private estopMat!: THREE.MeshStandardMaterial;
  private offLever!: THREE.Group;
  private pens: THREE.Group[] = [];
  private penInks: THREE.MeshPhysicalMaterial[] = [];
  private penInkShown: string[] = [];
  private chartLamp!: THREE.MeshStandardMaterial;
  private chartKey!: THREE.SpotLight;
  private chartKeyAt = 1;
  private aiGaugeBay!: THREE.Group;
  private shutter!: THREE.Mesh;
  private signMat!: THREE.MeshStandardMaterial;
  /** the hall's tubes' mean level this frame (0..1), for the CRT's glass */
  private tubeMean = 0;
  private signMapPale!: THREE.Texture;
  private signMapDark!: THREE.Texture;
  private anchors = new Map<string, THREE.Vector3>();
  /** the hall and the board's carcass (not instruments: they cast no painted shadow) */
  private structure = new Set<THREE.Object3D>();
  private last: RoomState = {};

  static async create(cin: Cinema) {
    await roomFontsReady();
    RectAreaLightUniformsLib.init();
    const r = new PcRoom();
    r.cin = cin;
    r.build(cin);
    r.takeEnv(cin);
    r.update(0, {});
    return r;
  }

  /**
   * Bring your own object into the room's light: its Standard/Physical materials get cin.envMap with their
   * reflection scaled by the hall's tubes (as the room's own are), so it goes dark with the room; its opaque
   * meshes cast and receive the overhead key's shadows (o.shadows, default true). Call once after building it.
   */
  adopt(obj: THREE.Object3D, o: { shadows?: boolean; env?: number } = {}) {
    const seen = new Set<THREE.Material>(this.envMats.map((e) => e.m));
    obj.traverse((n) => {
      const me = n as THREE.Mesh;
      if (!me.isMesh) return;
      const mats = Array.isArray(me.material) ? me.material : [me.material];
      if (o.shadows !== false) {
        const glow = mats[0] instanceof THREE.MeshBasicMaterial || mats[0] instanceof THREE.ShaderMaterial || mats[0].transparent;
        me.castShadow = !glow;
        me.receiveShadow = !glow;
      }
      for (const m of mats) {
        if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial)) continue;
        seen.add(m);
        m.envMap = this.envTex;
        this.envMats.push({ m, base: o.env ?? (m.envMapIntensity === 1 ? 0.4 : m.envMapIntensity) });
      }
    });
    this.envShown = null; // update() hands the adopted materials whichever env the room shows
  }

  /** a reflection probe of the hall itself, every tube lit (state.roomEnv): made once, on first use */
  private roomProbe() {
    if (this.probe) return this.probe;
    const r = this.cin.renderer;
    const parent = this.group.parent;
    const scene = new THREE.Scene();
    scene.add(this.group);
    // the plain lit hall (no roomEnv here: no recursion), the twin off its rail
    this.update(0, { ai: { slide: 0 } });
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.05, 40, rt);
    cam.position.set(PROBE.at[0], PROBE.at[1], PROBE.at[2]);
    scene.add(cam);
    const prev = r.getRenderTarget();
    cam.update(r, scene);
    const pm = new THREE.PMREMGenerator(r);
    this.probe = pm.fromCubemap(rt.texture).texture;
    pm.dispose();
    rt.dispose();
    r.setRenderTarget(prev);
    scene.remove(cam);
    if (parent) parent.add(this.group);
    else scene.remove(this.group);
    return this.probe;
  }
  private envTex: THREE.Texture | null = null;

  /** take control of the environment light (docs/07-cinema.md): every room material gets cin.envMap explicitly,
   *  and its reflection scales with the hall's light in update(), so a dark room is truly dark */
  private envMats: { m: THREE.MeshStandardMaterial; base: number }[] = [];
  private takeEnv(cin: Cinema) {
    this.envTex = cin.envMap;
    const seen = new Set<THREE.Material>();
    // soft shadows from the overhead key (the renderer's shadow map is switched on for the film's sections)
    cin.renderer.shadowMap.enabled = true;
    cin.renderer.shadowMap.type = THREE.PCFShadowMap; // (three now filters PCF softly; PCFSoftShadowMap is gone)
    this.group.traverse((o) => {
      const me = o as THREE.Mesh;
      if (me.isMesh) {
        const m0 = (Array.isArray(me.material) ? me.material[0] : me.material) as THREE.Material;
        const glow = m0 instanceof THREE.MeshBasicMaterial || m0 instanceof THREE.ShaderMaterial || m0.transparent;
        me.castShadow = !glow;
        me.receiveShadow = !glow;
      }
    });
    this.group.traverse((o) => {
      const mm = (o as THREE.Mesh).material;
      if (!mm) return;
      for (const m of Array.isArray(mm) ? mm : [mm]) {
        if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial)) continue;
        seen.add(m);
        m.envMap = cin.envMap;
        this.envMats.push({ m, base: m.envMapIntensity === 1 ? 0.4 : m.envMapIntensity });
      }
    });
  }

  // ------------------------------------------------------------ materials
  private buildMats() {
    const en = enamelTex();
    const enamel = new THREE.MeshPhysicalMaterial({
      color: PC.enamel,
      map: en.map,
      roughness: 0.42,
      roughnessMap: en.rough,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.6,
    });
    const enamelDark = enamel.clone();
    enamelDark.color = new THREE.Color(PC.enamelShadow);
    const bakelite = new THREE.MeshPhysicalMaterial({ color: PC.bakelite, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.7 });
    const chrome = new THREE.MeshStandardMaterial({ color: PC.chrome, roughness: 0.16, metalness: 1, envMapIntensity: 1.1 });
    const brass = new THREE.MeshStandardMaterial({ color: PC.brass, roughness: 0.3, metalness: 1, envMapIntensity: 1 });
    const black = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.6, envMapIntensity: 0.3 });
    const wall = new THREE.MeshStandardMaterial({ color: '#B9C2BB', roughness: 0.85, envMapIntensity: 0.3 });
    const ceiling = new THREE.MeshStandardMaterial({ color: '#D6D8D2', roughness: 0.9, envMapIntensity: 0.2 });
    // state.ceilingGlow: the tiles (and the fixtures' housings) round each fixture lit by its own tubes
    ceiling.onBeforeCompile = (sh) => {
      sh.uniforms.uCeilGlow = this.ceilGlow;
      sh.uniforms.uCeilGain = this.ceilGain;
      sh.vertexShader = 'varying vec3 vCeilW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vCeilW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader =
        `uniform vec3 uCeilGlow[${ROOM.tubes.length}];\nuniform float uCeilGain;\nvarying vec3 vCeilW;\n` +
        sh.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
  if (uCeilGain > 0.0) {
    float cg = 0.0;
    for (int i = 0; i < ${ROOM.tubes.length}; i++) {
      vec3 g = uCeilGlow[i];
      vec2 d = (vCeilW.xz - g.xy) * vec2(${CEIL_GLOW.stretch.toFixed(3)}, 1.0);
      cg += g.z * (exp(-dot(d, d) / ${CEIL_GLOW.r2.toFixed(3)}) + ${(CEIL_GLOW.bounce / ROOM.tubes.length).toFixed(5)});
    }
    totalEmissiveRadiance += diffuseColor.rgb * cg * uCeilGain;
  }`,
        );
    };
    ceiling.customProgramCacheKey = () => 'pc-room-ceiling-glow';
    const floor = new THREE.MeshPhysicalMaterial({ color: '#6E6A5E', roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.5 });
    const face = new THREE.MeshStandardMaterial({ color: '#F1EEE4', roughness: 0.55, envMapIntensity: 0.4 });
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.04,
      metalness: 0,
      transmission: 0,
      transparent: true,
      opacity: 0.05,
      envMapIntensity: 1.2,
      depthWrite: false,
    });
    const needle = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 });
    const red = new THREE.MeshPhysicalMaterial({ color: PC.red, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    this.mats = { enamel, enamelDark, bakelite, chrome, brass, black, wall, ceiling, floor, face, glass, needle, red };
  }

  private addMesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  private plateMesh(text: string, w: number, h: number, id: string, o: { bg?: string; fg?: string; screws?: boolean; maxLines?: number } = {}) {
    const ppm = 900;
    const relief: PlateRelief = {};
    const cv = plateCanvas(text, w * ppm, h * ppm, { id, ...o, relief });
    const mat = new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.6 });
    const lam = !!relief.normal && !!relief.orm;
    if (lam) {
      // PLATE: the chamfer and the cut letters in relief; gloss on the skin only
      const orm = mkTexture(relief.orm!, false);
      mat.normalMap = mkTexture(relief.normal!, false);
      mat.roughnessMap = orm;
      mat.roughness = 1;
      mat.clearcoatMap = orm;
    }
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.004, 2, 0.0015), [mat, mat, mat, mat, mat, mat].map((x, k) => (k === 4 ? mat : this.mats.bakelite)));
    if (lam && o.screws && PLATE.screw > 0) {
      const k = (h * PLATE.screw) / SCREW.r;
      for (const sx of [-1, 1]) {
        const hd = new THREE.Mesh(screwGeo(), screwMat());
        hd.scale.set(k, k, Math.min(k, 2.2));
        hd.position.set(sx * (w / 2 - h * 0.35), 0, 0.002);
        hd.rotation.z = h2(sx + 2, Math.round(w * 1000), 9) * Math.PI;
        m.add(hd);
      }
    }
    return m;
  }

  // ------------------------------------------------------------ build
  private build(cin: Cinema) {
    this.buildMats();
    const G = this.group;
    const M = this.mats;
    const B = ROOM.board;

    // ---- the hall: floor, back wall, ceiling, end walls
    const hallW = 17, hallD = 9;
    const floor = this.addMesh(new THREE.PlaneGeometry(hallW, hallD), M.floor, G, 0, 0, hallD / 2 - 1.2);
    floor.rotation.x = -Math.PI / 2;
    const back = this.addMesh(new THREE.PlaneGeometry(hallW, ROOM.ceilY), M.wall, G, 0, ROOM.ceilY / 2, -B.depth - 0.1);
    const ceil = this.addMesh(new THREE.PlaneGeometry(hallW, hallD), M.ceiling, G, 0, ROOM.ceilY, hallD / 2 - 1.2);
    ceil.rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) {
      const end = this.addMesh(new THREE.PlaneGeometry(hallD, ROOM.ceilY), M.wall, G, sx * hallW / 2, ROOM.ceilY / 2, hallD / 2 - 1.2);
      end.rotation.y = -sx * Math.PI / 2;
      this.structure.add(end);
    }
    const front = this.addMesh(new THREE.PlaneGeometry(hallW, ROOM.ceilY), M.wall, G, 0, ROOM.ceilY / 2, hallD - 1.2);
    front.rotation.y = Math.PI;
    this.structure.add(front);
    this.buildEndWall(hallW, hallD);

    // ---- the benchboard: vertical face, sloped desk, kick plate, fascia
    const len = B.x1 - B.x0;
    const faceH = B.faceY1 - B.faceY0;
    // the face carcass, with a real hole through it for the specimen window
    const faceShape = faceOutline(len, faceH);
    const faceBox = this.addMesh(new THREE.ExtrudeGeometry(faceShape, { depth: B.depth, bevelEnabled: false }), M.enamel, G, 0, B.faceY0 + faceH / 2, -B.depth);
    const deskDz = B.deskFrontZ, deskDy = B.faceY0 - B.deskFrontY;
    const deskLen = Math.hypot(deskDz, deskDy);
    const dn = this.deskNormal();
    const desk = this.addMesh(new THREE.BoxGeometry(len, 0.03, deskLen + 0.02), M.enamel, G, 0, (B.faceY0 + B.deskFrontY) / 2 - dn.y * 0.015, deskDz / 2 - dn.z * 0.015);
    desk.rotation.x = Math.atan2(deskDy, deskDz);
    const kick = this.addMesh(new THREE.BoxGeometry(len, B.deskFrontY, B.depth + deskDz), M.enamelDark, G, 0, B.deskFrontY / 2 - 0.01, (deskDz - B.depth) / 2 - 0.03);
    this.structure.add(faceBox).add(desk).add(kick).add(floor).add(back).add(ceil);
    // a chrome trim along the desk's front edge and the face/desk joint
    for (const [y, z] of [[B.deskFrontY, deskDz], [B.faceY0, 0.005]] as const) {
      const trim = this.addMesh(new THREE.CylinderGeometry(0.008, 0.008, len, 10), M.chrome, G, 0, y, z);
      trim.rotation.z = Math.PI / 2;
    }
    // section seams (dark gaps between the 0.9 m cabinets)
    for (let x = B.x0; x <= B.x1 + 1e-6; x += SEC) {
      this.addMesh(new THREE.BoxGeometry(0.006, faceH, 0.004), M.black, G, x, B.faceY0 + faceH / 2, 0.001);
    }
    // the fascia above the face, slightly proud
    const fasH = B.fasciaY1 - B.faceY1;
    this.addMesh(new THREE.BoxGeometry(len + 0.04, fasH, B.depth + 0.06), M.enamelDark, G, 0, B.faceY1 + fasH / 2, -B.depth / 2 + 0.03);
    // section plates on the fascia
    const secs = PC_ROOM.sections;
    for (let k = 0; k < secs.length; k++) {
      const x = B.x0 + SEC * (k + 0.5);
      if (Math.abs(x) < SEC) continue; // UNIT 4 lives in the middle
      if (Math.abs(x - (ROOM.at.curses + ROOM.at.cursesAI) / 2) < SEC * 0.6) continue; // the curse sign spans these two
      const p = this.plateMesh(secs[k], 0.62, 0.075, `pc/room/section-${k}`, { screws: true });
      p.position.set(x, B.faceY1 + fasH * 0.5, 0.062);
      G.add(p);
    }
    const unit = this.plateMesh(SHARED.room.unit, 0.86, 0.24, 'pc/room/unit4', { screws: true });
    unit.position.set(0, B.faceY1 + fasH * 0.5, 0.064);
    G.add(unit);
    this.anchors.set('unit4', new THREE.Vector3(0, B.faceY1 + fasH * 0.5, 0.07));
    this.anchors.set('header', new THREE.Vector3(0, B.faceY1 + fasH * 0.5, 0.07));

    // ---- the fluorescent fixtures (emissive tubes) and their light
    const fixGeo = new THREE.BoxGeometry(1.3, 0.06, 0.24);
    const tubeGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.22, 12);
    for (let i = 0; i < ROOM.tubes.length; i++) {
      const tb = ROOM.tubes[i];
      this.addMesh(fixGeo, M.ceiling, G, tb.x, ROOM.ceilY - 0.03, tb.z);
      // each tube's phosphor a touch different: cool white, one warmer, one greener
      const tint = new THREE.Color('#F2F7FF').lerp(new THREE.Color(h2(i, 812) > 0.7 ? '#FFF1DC' : '#EAFBEF'), 0.5 * h2(i, 813));
      const mat = new THREE.MeshStandardMaterial({ color: '#202020', emissive: tint, emissiveIntensity: 0, roughness: 0.4 });
      this.tubeMats.push(mat);
      for (const dz of [-0.055, 0.055]) {
        const tube = this.addMesh(tubeGeo, mat, G, tb.x, ROOM.ceilY - 0.085, tb.z + dz);
        tube.rotation.z = Math.PI / 2;
      }
      this.anchors.set(`tube${i}`, new THREE.Vector3(tb.x, ROOM.ceilY - 0.09, tb.z));
    }
    // area lights: one per pair of columns (both rows), aimed down
    for (let k = 0; k < 5; k++) {
      const x = -7.2 + (k * 2 + 0.5) * 1.6;
      const L = new THREE.RectAreaLight('#EEF4FF', 0, 3.0, 2.6);
      L.position.set(x, ROOM.ceilY - 0.1, 1.75);
      L.lookAt(x, 0, 1.75);
      G.add(L);
      this.areaLights.push(L);
    }
    this.hemi = new THREE.HemisphereLight('#DDE6EE', '#2a2a26', 0.3);
    G.add(this.hemi);
    // the soft overhead key: the tubes' combined light, casting the shadows under the fascia, the bezels, the
    // hanging curse panels and the chairs (its position wobbles a little per sub-frame for soft penumbrae)
    this.key = new THREE.DirectionalLight('#EEF3FF', 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(LIGHT.shadowMap, LIGHT.shadowMap);
    const sc = this.key.shadow.camera;
    sc.left = -8.6;
    sc.right = 8.6;
    sc.top = 5;
    sc.bottom = -5;
    sc.near = 0.5;
    sc.far = 12;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 4;
    this.key.target.position.set(0, 1.0, 0.6);
    // pools of light under the fixtures (state.pools; off by default so other shots keep their light)
    for (let col = 0; col < 10; col++) {
      const x = -7.2 + col * 1.6;
      const L = new THREE.SpotLight('#F2F6FF', 0, 7, POOL.angle, POOL.penumbra, 2);
      L.position.set(x, ROOM.ceilY - 0.12, 1.75);
      L.target.position.set(x, 0, 1.9);
      G.add(L, L.target);
      this.poolLights.push(L);
    }
    G.add(this.key, this.key.target);
    // alarm beacons on the fascia ends and emergency bulkheads
    for (const x of [-5.4, 5.4]) {
      const bm = new THREE.MeshStandardMaterial({ color: '#400', emissive: PC.red, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.9 });
      this.alarmMats.push(bm);
      this.addMesh(new THREE.SphereGeometry(0.07, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), bm, G, x, B.fasciaY1 + 0.0, 0.0);
      const L = new THREE.PointLight(PC.red, 0, 9, 1.6);
      L.position.set(x, B.fasciaY1 + 0.1, 0.4);
      G.add(L);
      this.alarmLights.push(L);
    }
    for (const [x, z] of [[-6.9, -B.depth - 0.06], [6.9, -B.depth - 0.06], [0, 4.2]]) {
      const em = new THREE.MeshStandardMaterial({ color: '#332', emissive: '#FF9A50', emissiveIntensity: 0, roughness: 0.4 });
      this.emergencyMats.push(em);
      this.addMesh(new RoundedBoxGeometry(0.32, 0.12, 0.08, 2, 0.02), em, G, x, ROOM.ceilY - 0.25, z);
      const L = new THREE.PointLight('#FF9A50', 0, 9, 1.5);
      L.position.set(x, ROOM.ceilY - 0.4, z + (z < 0 ? 0.5 : -0.5));
      G.add(L);
      this.emergencyLights.push(L);
    }

    // ---- generic meters and lamps on the filler sections
    this.buildFiller();

    // ---- the strip-chart recorder
    this.buildChart();
    // ---- the rod board
    this.buildRods();
    // ---- the CRT
    this.buildCrt();
    // ---- the gauge slots
    this.buildGaugeSlots();
    // ---- the curse panels and the rail
    this.buildCurses();
    // ---- the specimen window
    this.buildSpecimen();
    // ---- the desk: levers, clipboard, emergency stop, OFF
    this.buildDesk();
    // ---- the upper tier (annunciator band, wall clock) and the chairs
    this.buildUpper();
    this.buildChairs();
    this.buildProps();

    this.anchors.set('board', new THREE.Vector3(0, ROOM.faceCY, 0));
    this.anchors.set('desk', this.deskPoint(0, 0.5, 0));
    // ---- paint the enamel: seams, screws, chips, finger marks and the soft shadow round every instrument
    this.paintSurfaces();
    this.anchors.set('hallEnd', new THREE.Vector3(7.6, 1.7, 2.6));
    void cin;
  }




  /** the far (left) end wall: the plant's mimic diagram, a door with a wired-glass window, a fire extinguisher */
  private buildEndWall(hallW: number, hallD: number) {
    const M = this.mats;
    const x = -hallW / 2 + 0.01;
    const zc = 1.6;
    // the mimic board: a painted schematic of the plant on enamel (pipes, pumps, valves; no words)
    const W = 4.2, H = 1.7, P = 300;
    const [cv, c] = mkCanvas(W * P, H * P);
    c.fillStyle = '#8B9C94';
    c.fillRect(0, 0, W * P, H * P);
    const col = ['#1c1c1c', '#ECE8DC', '#C8352B', '#2E5E9A'];
    c.lineCap = 'square';
    for (let k = 0; k < 28; k++) {
      c.strokeStyle = col[k % col.length];
      c.lineWidth = 6 + 6 * h2(k, 601);
      c.beginPath();
      let px = h2(k, 602) * W * P, py = h2(k, 603) * H * P;
      c.moveTo(px, py);
      for (let q = 0; q < 5; q++) {
        if (q % 2 === 0) px = h2(k, q, 604) * W * P;
        else py = h2(k, q, 605) * H * P;
        c.lineTo(px, py);
      }
      c.stroke();
    }
    for (let k = 0; k < 22; k++) {
      const px = h2(k, 611) * W * P, py = h2(k, 612) * H * P, r = 18 + 22 * h2(k, 613);
      c.fillStyle = '#ECE8DC';
      c.strokeStyle = '#1c1c1c';
      c.lineWidth = 5;
      c.beginPath();
      if (k % 3 === 0) {
        c.moveTo(px - r, py - r * 0.6);
        c.lineTo(px + r, py + r * 0.6);
        c.lineTo(px + r, py - r * 0.6);
        c.lineTo(px - r, py + r * 0.6);
        c.closePath();
      } else c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.strokeStyle = '#1c1c1c';
    c.lineWidth = 14;
    c.strokeRect(7, 7, W * P - 14, H * P - 14);
    const mm = new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const mimic = this.addMesh(new THREE.PlaneGeometry(W, H), mm, this.group, x + 0.02, 1.75, zc);
    mimic.rotation.y = Math.PI / 2;
    this.addMesh(new THREE.BoxGeometry(0.04, H + 0.08, W + 0.08), M.enamelDark, this.group, x + 0.0, 1.75, zc);
    // a steel door with a wired-glass window
    const door = new THREE.Group();
    door.position.set(x + 0.02, 0, zc + W / 2 + 1.0);
    door.rotation.y = Math.PI / 2;
    this.group.add(door);
    this.addMesh(new THREE.BoxGeometry(1.0, 2.1, 0.04), M.enamelDark, door, 0, 1.05, 0);
    this.addMesh(new THREE.BoxGeometry(0.3, 0.4, 0.045), M.glass, door, 0, 1.55, 0);
    this.addMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 10), M.chrome, door, 0.38, 1.0, 0.04).rotation.z = Math.PI / 2;
    // a red fire extinguisher on a bracket
    const ext = this.addMesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 20), M.red, this.group, x + 0.12, 0.65, zc - W / 2 - 0.5);
    void ext;
    void hallD;
  }

  // ------------------------------------------------------------ the upper tier: annunciator band and wall clock
  private annBase!: THREE.InstancedMesh;
  private annGlow!: THREE.InstancedMesh;
  private annIdle: number[] = [];
  private annRed: boolean[] = [];
  private clockHands: THREE.Object3D[] = [];
  private chairs = new THREE.Group();

  private buildUpper() {
    const M = this.mats;
    const B = ROOM.board;
    const y0 = B.fasciaY1 + 0.02, y1 = ROOM.ceilY - 0.12;
    const len = B.x1 - B.x0;
    const band = this.addMesh(new THREE.BoxGeometry(len + 0.04, y1 - y0, 0.3), M.enamelDark, this.group, 0, (y0 + y1) / 2, -0.15);
    this.structure.add(band);
    // the tiles: frosted glass windows in a grid (lit ones glow)
    const tw = 0.1, th = 0.052, gx = 0.012, gy = 0.012;
    const rows = Math.floor((y1 - y0 - 0.04) / (th + gy));
    const pos: THREE.Vector2[] = [];
    for (let r = 0; r < rows; r++) {
      for (let x = B.x0 + 0.08; x < B.x1 - 0.08; x += tw + gx) {
        if (Math.abs(x + tw / 2) < 0.34) continue; // the clock
        pos.push(new THREE.Vector2(x + tw / 2, y1 - 0.03 - th / 2 - r * (th + gy)));
      }
    }
    const geo = new THREE.BoxGeometry(tw, th, 0.008);
    const baseMat = new THREE.MeshStandardMaterial({ color: '#D9D6C8', roughness: 0.55, envMapIntensity: 0.3 });
    this.annBase = new THREE.InstancedMesh(geo, baseMat, pos.length);
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.annGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(tw * 0.96, th * 0.92), glowMat, pos.length);
    const m = new THREE.Matrix4();
    for (let i = 0; i < pos.length; i++) {
      m.makeTranslation(pos[i].x, pos[i].y, 0.004);
      this.annBase.setMatrixAt(i, m);
      m.makeTranslation(pos[i].x, pos[i].y, 0.0085);
      this.annGlow.setMatrixAt(i, m);
      this.annGlow.setColorAt(i, new THREE.Color(0, 0, 0));
      this.annIdle.push(h2(i, 501) > 0.93 ? 1 : 0);
      this.annRed.push(h2(i, 502) > 0.55);
    }
    this.group.add(this.annBase, this.annGlow);
    // the wall clock in the middle of the band
    const cg = new THREE.Group();
    cg.position.set(0, (y0 + y1) / 2, 0.0);
    this.group.add(cg);
    const R = Math.min(0.17, (y1 - y0) / 2 - 0.02);
    this.addMesh(new THREE.CylinderGeometry(R + 0.015, R + 0.015, 0.05, 48), M.bakelite, cg, 0, 0, 0.025).rotation.x = Math.PI / 2;
    const [fcv, fc] = mkCanvas(512, 512);
    fc.fillStyle = '#F2EFE6';
    fc.beginPath();
    fc.arc(256, 256, 256, 0, Math.PI * 2);
    fc.fill();
    fc.fillStyle = '#151515';
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const big = k % 5 === 0;
      fc.save();
      fc.translate(256 + Math.sin(a) * 222, 256 - Math.cos(a) * 222);
      fc.rotate(a);
      fc.fillRect(big ? -6 : -2, -16, big ? 12 : 4, big ? 36 : 16);
      fc.restore();
    }
    fc.font = '700 64px "Big Shoulders Display"';
    fc.textAlign = 'center';
    fc.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      fc.fillText(String(k), 256 + Math.sin(a) * 160, 260 - Math.cos(a) * 160);
    }
    const faceMat = new THREE.MeshStandardMaterial({ map: mkTexture(fcv), roughness: 0.5, envMapIntensity: 0.3 });
    this.addMesh(new THREE.CircleGeometry(R, 48), faceMat, cg, 0, 0, 0.051);
    for (const [len2, wid, col, z] of [[R * 0.55, 0.012, '#111', 0.054], [R * 0.82, 0.008, '#111', 0.056], [R * 0.86, 0.003, PC.red, 0.058]] as const) {
      const hand = new THREE.Group();
      hand.position.set(0, 0, z);
      cg.add(hand);
      const hm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 });
      this.addMesh(new THREE.BoxGeometry(wid, len2, 0.002), hm, hand, 0, len2 * 0.4, 0);
      this.clockHands.push(hand);
    }
    this.addMesh(new THREE.CircleGeometry(R + 0.005, 48), M.glass, cg, 0, 0, 0.062);
    this.anchors.set('clock', new THREE.Vector3(0, (y0 + y1) / 2, 0.06));
  }


  // ------------------------------------------------------------ the desk's life: a phone, binders, a mug; the safety poster
  private buildProps() {
    const M = this.mats;
    // a black Bakelite desk telephone under the specimen window
    const ph = this.onDesk(ROOM.at.specimen + 0.05, 0.52, 0);
    ph.rotation.y = -0.25;
    this.addMesh(new RoundedBoxGeometry(0.2, 0.07, 0.22, 4, 0.03), M.bakelite, ph, 0, 0.035, 0);
    const dial = this.addMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 28), M.chrome, ph, 0, 0.068, 0.04);
    void dial;
    this.addMesh(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 28), M.bakelite, ph, 0, 0.074, 0.04);
    const hs = new THREE.Group();
    hs.position.set(0, 0.1, -0.03);
    ph.add(hs);
    this.addMesh(new RoundedBoxGeometry(0.24, 0.035, 0.05, 3, 0.016), M.bakelite, hs, 0, 0, 0);
    for (const sx of [-1, 1]) this.addMesh(new THREE.CylinderGeometry(0.032, 0.026, 0.04, 18), M.bakelite, hs, sx * 0.1, -0.018, 0);
    // a coiled cord: a helix from the handset to the body
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 80; k++) {
      const u = k / 80;
      pts.push(new THREE.Vector3(-0.12 - 0.04 * u + 0.008 * Math.cos(u * 60), 0.08 - 0.06 * u + 0.008 * Math.sin(u * 60), -0.03 + 0.05 * u));
    }
    this.addMesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.0025, 6), M.bakelite, ph);
    // a stack of operating binders at the left end
    const bd = this.onDesk(-5.55, 0.5, 0);
    bd.rotation.y = 0.12;
    const covers = ['#3B4F6B', '#6B2E2A', '#2F4A3A', '#3B4F6B'];
    for (let k = 0; k < 4; k++) {
      const cm = new THREE.MeshStandardMaterial({ color: covers[k], roughness: 0.75 });
      const b = this.addMesh(new RoundedBoxGeometry(0.24, 0.045, 0.31, 2, 0.006), cm, bd, (h2(k, 821) - 0.5) * 0.02, 0.0225 + k * 0.046, (h2(k, 822) - 0.5) * 0.02);
      b.rotation.y = (h2(k, 823) - 0.5) * 0.12;
      const pages = new THREE.MeshStandardMaterial({ color: '#E8E1CD', roughness: 0.9 });
      this.addMesh(new THREE.BoxGeometry(0.225, 0.035, 0.012), pages, b, 0, 0, 0.152);
    }
    // a mug of tea gone cold beside the rod levers (white enamel with a chipped rim)
    const mg = this.onDesk(ROOM.at.rods + 0.78, 0.62, 0);
    {
      const R = DESK_WEAR.ring, deskLen = Math.hypot(ROOM.board.deskFrontZ, ROOM.board.faceY0 - ROOM.board.deskFrontY);
      const rg = this.onDesk(ROOM.at.rods + 0.78 + R.dx, 0.62 + R.ds / deskLen, 0.0006 + DESK_WEAR.lift * 1.5);
      const ring = this.addMesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: mugRingTex(), transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), rg);
      ring.rotation.x = -Math.PI / 2;
      ring.renderOrder = -1;
    }
    const mugMat = new THREE.MeshPhysicalMaterial({ color: '#E9E6DE', roughness: 0.3, clearcoat: 0.6 });
    const body = new THREE.LatheGeometry([new THREE.Vector2(0.0, 0), new THREE.Vector2(0.038, 0), new THREE.Vector2(0.04, 0.005), new THREE.Vector2(0.04, 0.09), new THREE.Vector2(0.036, 0.092), new THREE.Vector2(0.036, 0.012)], 32);
    this.addMesh(body, mugMat, mg);
    const handle = this.addMesh(new THREE.TorusGeometry(0.022, 0.006, 8, 20, Math.PI), mugMat, mg, 0.04, 0.048, 0);
    handle.rotation.z = -Math.PI / 2;
    const tea = new THREE.MeshPhysicalMaterial({ color: '#4A2A12', roughness: 0.05, clearcoat: 1 });
    this.addMesh(new THREE.CircleGeometry(0.035, 24), tea, mg, 0, 0.075, 0).rotation.x = -Math.PI / 2;

    // the safety poster on the far wall, by the door: an industrial poster in red, black and cream diagonals
    const W = 0.6, H = 0.84, P = 900;
    const [cv, c] = mkCanvas(W * P, H * P);
    const w = cv.width, h = cv.height;
    c.fillStyle = '#EAE0C8';
    c.fillRect(0, 0, w, h);
    // sunburst rays and a big red diagonal
    c.save();
    c.translate(w * 0.72, h * 0.3);
    for (let k = 0; k < 18; k++) {
      c.rotate((Math.PI * 2) / 18);
      c.fillStyle = k % 2 ? 'rgba(200,53,43,0.16)' : 'rgba(28,26,23,0.05)';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w * 1.2, -w * 0.09);
      c.lineTo(w * 1.2, w * 0.09);
      c.closePath();
      c.fill();
    }
    c.restore();
    c.fillStyle = PC.manualRed;
    c.beginPath();
    c.moveTo(0, h * 0.62);
    c.lineTo(w, h * 0.42);
    c.lineTo(w, h * 0.58);
    c.lineTo(0, h * 0.78);
    c.closePath();
    c.fill();
    c.fillStyle = '#1C1A17';
    c.beginPath();
    c.arc(w * 0.72, h * 0.3, w * 0.16, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#EAE0C8';
    c.beginPath();
    c.arc(w * 0.72, h * 0.3, w * 0.07, 0, Math.PI * 2);
    c.fill();
    const r1 = fitText(c, PC_ROOM.poster.title, { x: w * 0.06, y: h * 0.05, w: w * 0.5, h: h * 0.34 }, { id: 'pc/room/poster-title', family: 'Big Shoulders Display', weight: 900, maxSize: h * 0.16, minSize: 20, upper: true, align: 'left', valign: 'top', maxLines: 3, lineHeight: 0.95 });
    c.fillStyle = '#1C1A17';
    drawFitted(c, r1);
    c.save();
    c.translate(w * 0.5, h * 0.6);
    c.rotate(-Math.atan2(h * 0.2, w));
    const r2 = fitText(c, PC_ROOM.poster.line, { x: -w * 0.46, y: -h * 0.055, w: w * 0.92, h: h * 0.11 }, { id: 'pc/room/poster-line', family: 'Big Shoulders Display', weight: 800, maxSize: h * 0.08, minSize: 14, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.08 });
    c.fillStyle = '#EAE0C8';
    drawFitted(c, r2);
    c.restore();
    const r3 = fitText(c, PC_ROOM.poster.foot, { x: w * 0.06, y: h * 0.86, w: w * 0.88, h: h * 0.08 }, { id: 'pc/room/poster-foot', family: 'Martian Mono', weight: 500, maxSize: h * 0.035, minSize: 10, upper: true, align: 'left', valign: 'middle', maxLines: 2 });
    c.fillStyle = '#1C1A17';
    drawFitted(c, r3);
    // halftone grain and a little sun fade
    for (let k = 0; k < 6000; k++) {
      c.fillStyle = `rgba(28,26,23,${0.03 + 0.04 * h2(k, 831)})`;
      c.fillRect(h2(k, 832) * w, h2(k, 833) * h, 2, 2);
    }
    const pm = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.85 });
    const poster = this.addMesh(new THREE.PlaneGeometry(W, H), pm, this.group, -8.48, 1.62, 6.85);
    poster.rotation.y = Math.PI / 2;
    poster.rotation.z = 0.012;
  }

  // ------------------------------------------------------------ the operators' chairs
  private buildChairs() {
    const M = this.mats;
    const fabric = new THREE.MeshStandardMaterial({ color: '#4A4238', roughness: 0.95, envMapIntensity: 0.2 });
    const steel = M.chrome;
    const place: [number, number, number][] = [[-2.5, 1.3, 0.35], [0.35, 1.42, -0.25], [3.0, 1.25, 0.7]];
    for (const [x, z, yaw] of place) {
      const ch = new THREE.Group();
      ch.position.set(x, 0, z);
      ch.rotation.y = yaw;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const leg = this.addMesh(new THREE.BoxGeometry(0.03, 0.025, 0.3), M.black, ch, Math.sin(a) * 0.15, 0.07, Math.cos(a) * 0.15);
        leg.rotation.y = a;
        this.addMesh(new THREE.SphereGeometry(0.025, 10, 8), M.black, ch, Math.sin(a) * 0.3, 0.025, Math.cos(a) * 0.3);
      }
      this.addMesh(new THREE.CylinderGeometry(0.025, 0.03, 0.36, 12), steel, ch, 0, 0.25, 0);
      this.addMesh(new RoundedBoxGeometry(0.46, 0.08, 0.44, 3, 0.03), fabric, ch, 0, 0.47, 0);
      this.addMesh(new THREE.BoxGeometry(0.04, 0.3, 0.02), steel, ch, 0, 0.62, 0.21);
      this.addMesh(new RoundedBoxGeometry(0.42, 0.34, 0.07, 3, 0.03), fabric, ch, 0, 0.86, 0.24).rotation.x = -0.08;
      this.chairs.add(ch);
    }
    this.group.add(this.chairs);
  }

  // ------------------------------------------------------------ the painted enamel
  /** footprints of everything mounted on the face (x, y, w, h, depth in m) and on the desk (x, s, w, d) */
  private collectPrints() {
    const B = ROOM.board;
    const face: { x: number; y: number; w: number; h: number; d: number; round: boolean }[] = [];
    const desk: { x: number; s: number; w: number; l: number; h: number }[] = [];
    const box = new THREE.Box3();
    const n = this.deskNormal();
    const deskLen = Math.hypot(B.deskFrontZ, B.faceY0 - B.deskFrontY);
    const down = new THREE.Vector3(0, B.deskFrontY - B.faceY0, B.deskFrontZ).normalize();
    const top = new THREE.Vector3(0, B.faceY0, 0);
    this.group.updateMatrixWorld(true);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || this.structure.has(m)) return;
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material;
      if (mat.transparent) return;
      if (m instanceof THREE.InstancedMesh) return;
      box.setFromObject(m);
      const c = box.getCenter(new THREE.Vector3());
      const sz = box.getSize(new THREE.Vector3());
      if (sz.x > 3 || sz.y > 1.5) return;
      const gt = m.geometry.type;
      const round = /Circle|Torus|Cylinder|Sphere/.test(gt);
      if (box.min.z > -0.02 && box.min.z < 0.25 && c.y > B.faceY0 - 0.02 && c.y < B.faceY1 + 0.02 && box.max.z > 0.004) {
        face.push({ x: c.x, y: c.y, w: sz.x, h: sz.y, d: box.max.z, round });
        return;
      }
      // on the desk: centre close to the slope plane
      const rel = c.clone().sub(top);
      const h = rel.dot(n);
      const along = rel.dot(down);
      if (h > -0.01 && h < 0.2 && along > -0.02 && along < deskLen + 0.02 && Math.abs(c.x) < 6.4) {
        desk.push({ x: c.x, s: along / deskLen, w: sz.x, l: Math.max(sz.z, 0.02) * 1.1, h: Math.max(0.01, h * 2) });
      }
    });
    return { face, desk };
  }

  /** AI_BAY: the twin's bay on the face canvas (X, Y map metres to its px) */
  private paintAiBay(c: CanvasRenderingContext2D, r: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number) {
    const B = ROOM.board, PPM = PAINT.ppm, A = AI_BAY;
    const cx = ROOM.at.cursesAI, top = B.faceY1 + 0.02; // the twin hangs from the rail: 0.84 × 1.0 m below its top
    const x0 = X(cx - 0.42 + A.inset), x1 = X(cx + 0.42 - A.inset), y0 = Y(B.faceY1), y1 = Y(top - 1.0 + A.inset);
    const w = x1 - x0, h = y1 - y0, px = (m: number) => m * PPM;
    // the old instruments' cut-outs, blanked with plates and painted over: their edges and rivets ghost through
    const blank = (bx: number, by: number, bw: number, bh: number, round: boolean, seed: number) => {
      const ex = X(bx), ey = Y(by), ew = px(bw), eh = px(bh);
      const outline = (g: CanvasRenderingContext2D, dx: number, dy: number) => {
        g.beginPath();
        if (round) g.ellipse(ex + dx, ey + dy, ew / 2, eh / 2, 0, 0, Math.PI * 2);
        else g.rect(ex - ew / 2 + dx, ey - eh / 2 + dy, ew, eh);
      };
      c.lineWidth = 2;
      c.strokeStyle = `rgba(10,16,14,${A.blanks})`; // the plate's lower edge in shadow (lit from above)
      outline(c, 0, 1.2);
      c.stroke();
      c.strokeStyle = `rgba(255,255,248,${A.blanks * 0.8})`;
      outline(c, 0, -1);
      c.stroke();
      const n = round ? 4 : 6;
      for (let k = 0; k < n; k++) {
        const a = round ? Math.PI / 4 + (k * Math.PI) / 2 : 0;
        const rx = round ? ex + Math.cos(a) * (ew / 2 + px(0.012)) : ex + (k % 3 - 1) * (ew / 2 + px(0.012)) * (k % 3 === 1 ? 0 : 1);
        const ry = round ? ey + Math.sin(a) * (eh / 2 + px(0.012)) : ey + (k < 3 ? -1 : 1) * (eh / 2 + px(0.014));
        const rr = px(0.0035) * (0.9 + 0.2 * h2(seed, k));
        c.fillStyle = `rgba(10,16,14,${A.blanks * 1.4})`;
        c.beginPath();
        c.arc(rx, ry + 1, rr, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = `rgba(250,250,240,${A.blanks * 1.1})`;
        c.beginPath();
        c.arc(rx - 0.4, ry - 0.5, rr * 0.8, 0, Math.PI * 2);
        c.fill();
      }
    };
    // the new coat: covers most of the old mottling, a touch cleaner and glossier
    c.save();
    c.beginPath();
    c.rect(x0, y0, w, h);
    c.clip();
    c.fillStyle = PC.enamel;
    c.globalAlpha = A.fresh;
    c.fillRect(x0, y0, w, h);
    c.globalAlpha = 1;
    const sheen = c.createLinearGradient(x0, y0, x0, y1);
    sheen.addColorStop(0, 'rgba(255,255,246,0.05)');
    sheen.addColorStop(1, 'rgba(255,255,246,0.02)');
    c.fillStyle = sheen;
    c.fillRect(x0, y0, w, h);
    // a few soft runs of the spray (lighter and darker passes)
    for (let k = 0; k < 7; k++) {
      const yy = y0 + h * h2(k, 61), hh = px(0.04 + 0.08 * h2(k, 62));
      c.fillStyle = h2(k, 63) > 0.5 ? 'rgba(255,255,248,0.018)' : 'rgba(20,30,26,0.02)';
      c.fillRect(x0, yy, w, hh);
    }
    blank(cx - 0.2, B.faceY1 - 0.4, 0.13, 0.13, true, 1);
    blank(cx + 0.2, B.faceY1 - 0.4, 0.13, 0.13, true, 2);
    blank(cx, B.faceY1 - 0.7, 0.34, 0.11, false, 3);
    c.restore();
    r.fillStyle = `rgba(0,0,0,${A.gloss})`;
    r.fillRect(x0, y0, w, h);
    // the masking tape's edge: a fine ridge of paint, lit on top, shadowed under
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(255,255,248,0.16)';
    c.beginPath();
    c.moveTo(x0, y1);
    c.lineTo(x0, y0);
    c.moveTo(x1, y0);
    c.lineTo(x1, y1);
    c.stroke();
    c.strokeStyle = 'rgba(8,12,10,0.28)';
    c.beginPath();
    c.moveTo(x0, y1 + 1);
    c.lineTo(x1, y1 + 1);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,248,0.12)';
    c.beginPath();
    c.moveTo(x0, y1 - 1);
    c.lineTo(x1, y1 - 1);
    c.stroke();
    r.strokeStyle = 'rgba(255,255,255,0.3)';
    r.lineWidth = 3;
    r.strokeRect(x0, y0, w, h);
    // the fitters' grease pencil: an L at each lower corner, ticks on the centre line, a cross where the twin's centre
    // lands (slightly wobbly, pressed harder at the start of each stroke)
    const pencil = (pts: [number, number][], seed: number) => {
      for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = `rgba(226,232,226,${A.marks * (pass ? 0.45 : 1)})`;
        c.lineWidth = pass ? 3.4 : 2;
        c.lineCap = 'round';
        c.beginPath();
        pts.forEach(([mx, my], k) => {
          const jx = (h2(seed, k, 71) - 0.5) * 1.6, jy = (h2(seed, k, 72) - 0.5) * 1.6;
          if (k === 0) c.moveTo(mx + jx, my + jy);
          else c.lineTo(mx + jx, my + jy);
        });
        c.stroke();
      }
    };
    const m = px(0.012), L = px(0.06);
    pencil([[x0 + m, y1 - m - L], [x0 + m, y1 - m], [x0 + m + L, y1 - m]], 1);
    pencil([[x1 - m - L, y1 - m], [x1 - m, y1 - m], [x1 - m, y1 - m - L]], 2);
    pencil([[x0 + m, y0 + m + L * 0.6], [x0 + m, y0 + m], [x0 + m + L, y0 + m]], 3);
    pencil([[x1 - m - L, y0 + m], [x1 - m, y0 + m], [x1 - m, y0 + m + L * 0.6]], 4);
    const mx = (x0 + x1) / 2;
    pencil([[mx, y0 + m], [mx, y0 + m + px(0.035)]], 5);
    pencil([[mx, y1 - m], [mx, y1 - m - px(0.035)]], 6);
    const my = Y(top - 0.5);
    pencil([[mx - px(0.025), my], [mx + px(0.025), my]], 7);
    pencil([[mx, my - px(0.025)], [mx, my + px(0.025)]], 8);
  }

  private paintSurfaces() {
    const B = ROOM.board;
    const M = this.mats;
    const len = B.x1 - B.x0;
    const faceH = B.faceY1 - B.faceY0;
    const prints = this.collectPrints();
    const PPM = PAINT.ppm;
    const env = { envMapIntensity: 0.6 };

    // ---- the vertical face
    {
      const W = Math.round(len * PPM), H = Math.round(faceH * PPM);
      const [cv, c] = mkCanvas(W, H);
      const [rv, r] = mkCanvas(W, H);
      const X = (x: number) => (x - B.x0) * PPM, Y = (y: number) => (B.faceY1 - y) * PPM;
      paintEnamel(c, r, W, H, PPM, 11);
      // each cabinet a touch different (painted at different times)
      for (let k = 0; k < len / SEC; k++) {
        c.fillStyle = h2(k, 3) > 0.5 ? `rgba(255,255,245,${0.015 + 0.02 * h2(k, 4)})` : `rgba(20,30,26,${0.015 + 0.025 * h2(k, 5)})`;
        c.fillRect(k * SEC * PPM, 0, SEC * PPM, H);
      }
      // the soft shadow under and around every instrument (lit from the tubes above and in front)
      c.save();
      for (const f of prints.face) {
        const spread = Math.min(0.05, 0.01 + f.d * 0.5);
        c.filter = `blur(${Math.max(2, spread * PPM * 0.6).toFixed(1)}px)`;
        c.fillStyle = `rgba(14,22,20,${PAINT.ao * (f.w > 0.4 ? 0.6 : 1)})`;
        if (f.round) {
          c.beginPath();
          c.ellipse(X(f.x), Y(f.y - spread * 0.5), (f.w / 2 + spread * 0.3) * PPM, (f.h / 2 + spread * 0.7) * PPM, 0, 0, Math.PI * 2);
          c.fill();
        } else {
          const x0 = X(f.x - f.w / 2 - spread * 0.3), y0 = Y(f.y + f.h / 2 - spread * 0.2);
          c.fillRect(x0, y0, (f.w + spread * 0.6) * PPM, (f.h + spread * 1.4) * PPM);
        }
      }
      c.restore();
      // finger marks round the controls (greasy: darker and shinier)
      for (const f of prints.face) {
        if (f.w > 0.5) continue;
        for (let k = 0; k < 3; k++) {
          const seed = Math.round(f.x * 1000 + f.y * 77) + k;
          if (h2(seed, 21) > 0.45) continue;
          const ex = X(f.x + (h2(seed, 22) - 0.5) * f.w * 1.4), ey = Y(f.y - f.h * (0.4 + 0.5 * h2(seed, 23)));
          const er = (0.008 + 0.012 * h2(seed, 24)) * PPM;
          c.fillStyle = 'rgba(40,40,30,0.045)';
          r.fillStyle = 'rgba(0,0,0,0.25)';
          for (const g of [c, r]) {
            g.beginPath();
            g.ellipse(ex, ey, er, er * 1.3, h2(seed, 25), 0, Math.PI * 2);
            g.fill();
          }
        }
      }
      this.paintAiBay(c, r, X, Y);
      // seams between cabinets, screws at their corners, chips along edges
      const heads: [number, number, number][] = []; // SCREW: where the real heads stand (x, y in m; seed)
      for (let k = 0; k <= len / SEC + 1e-6; k++) {
        const x = X(B.x0 + k * SEC);
        c.fillStyle = 'rgba(8,12,10,0.85)';
        c.fillRect(x - 1.5, 0, 3, H);
        c.fillStyle = 'rgba(255,255,250,0.18)';
        c.fillRect(x + 1.5, 0, 1, H);
        r.fillStyle = '#e0e0e0';
        r.fillRect(x - 2, 0, 4, H);
        for (const yy of [0.03, faceH / 2, faceH - 0.03]) {
          for (const dx of [-0.025, 0.025]) {
            if ((k === 0 && dx < 0) || (k >= len / SEC - 1e-6 && dx > 0)) continue;
            screw(c, x + dx * PPM, yy * PPM, 0.0045 * PPM, k * 7 + yy * 100 + dx * 1000);
            heads.push([B.x0 + k * SEC + dx, B.faceY1 - yy, k * 7 + yy * 100 + dx * 1000]);
          }
        }
        for (let j = 0; j < 9; j++) chip(c, r, x + (h2(k, j, 31) - 0.5) * 0.012 * PPM, h2(k, j, 32) * H, (0.0015 + 0.004 * h2(k, j, 33) ** 2) * PPM, k * 31 + j);
      }
      // chips along the bottom edge (where the desk meets the face: knocked by clipboards and elbows)
      for (let j = 0; j < 160; j++) chip(c, r, h2(j, 41) * W, H - (0.002 + 0.02 * h2(j, 42) ** 2) * PPM, (0.001 + 0.004 * h2(j, 43) ** 3) * PPM, 900 + j);
      // fine scratches
      c.strokeStyle = 'rgba(255,255,250,0.07)';
      c.lineWidth = 1;
      for (let j = 0; j < 260; j++) {
        const x = h2(j, 51) * W, y = h2(j, 52) * H, l = (0.01 + 0.05 * h2(j, 53)) * PPM, a = (h2(j, 54) - 0.5) * 0.8;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
      const mat = peelOn(new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughnessMap: mkTexture(rv, false), roughness: 1, clearcoat: 0.45, clearcoatRoughness: 0.32, ...env }), len, faceH);
      // SCREW: a real slotted head on every painted seam screw
      const im = new THREE.InstancedMesh(screwGeo(), screwMat(), heads.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
      heads.forEach(([hx, hy, seed], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(hx, hy, 0.0006), q.setFromAxisAngle(zAxis, h2(Math.round(seed), 3) * Math.PI), one)));
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
      this.structure.add(im);
      const fg = new THREE.ShapeGeometry(faceOutline(len, faceH), 1);
      const fp = fg.attributes.position as THREE.BufferAttribute;
      const fuv = fg.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < fp.count; i++) fuv.setXY(i, fp.getX(i) / len + 0.5, fp.getY(i) / faceH + 0.5);
      const face = this.addMesh(fg, mat, this.group, 0, B.faceY0 + faceH / 2, 0.0006);
      this.structure.add(face);
    }

    // ---- the sloped desk
    {
      const deskLen = Math.hypot(B.deskFrontZ, B.faceY0 - B.deskFrontY);
      const W = Math.round(len * PPM), H = Math.round(deskLen * PPM);
      const [cv, c] = mkCanvas(W, H);
      const [rv, r] = mkCanvas(W, H);
      paintEnamel(c, r, W, H, PPM, 12);
      c.save();
      for (const f of prints.desk) {
        const spread = Math.min(0.04, 0.008 + f.h * 0.4);
        c.filter = `blur(${Math.max(2, spread * PPM * 0.6).toFixed(1)}px)`;
        c.fillStyle = `rgba(14,22,20,${PAINT.ao * 0.9})`;
        c.fillRect((f.x - B.x0 - f.w / 2 - spread * 0.3) * PPM, (f.s * deskLen - f.l / 2 - spread * 0.2) * PPM, (f.w + spread * 0.6) * PPM, (f.l + spread * 1.2) * PPM);
      }
      c.restore();
      // the front edge: worn by forearms (paint thinned to grey steel at the very edge, polished)
      const wear = c.createLinearGradient(0, H - 0.07 * PPM, 0, H);
      wear.addColorStop(0, 'rgba(120,128,124,0)');
      wear.addColorStop(0.7, 'rgba(120,128,124,0.10)');
      wear.addColorStop(1, 'rgba(150,152,150,0.45)');
      c.fillStyle = wear;
      c.fillRect(0, H - 0.07 * PPM, W, 0.07 * PPM);
      const rw = r.createLinearGradient(0, H - 0.09 * PPM, 0, H);
      rw.addColorStop(0, 'rgba(0,0,0,0)');
      rw.addColorStop(1, 'rgba(0,0,0,0.45)');
      r.fillStyle = rw;
      r.fillRect(0, H - 0.09 * PPM, W, 0.09 * PPM);
      for (let j = 0; j < 260; j++) chip(c, r, h2(j, 61) * W, H - (0.001 + 0.015 * h2(j, 62) ** 2) * PPM, (0.001 + 0.005 * h2(j, 63) ** 3) * PPM, 2000 + j);
      // the polish dulled where hands rest, at the front of each working panel (DESK_WEAR.rest)
      for (const ax of [ROOM.at.chart, ROOM.at.rods, ROOM.at.crt, ROOM.at.gauge, ROOM.at.curses, ROOM.at.specimen, ROOM.at.timer]) {
        const x = (ax - B.x0) * PPM, y = H * 0.8, rx = 0.32 * PPM, ry = 0.16 * PPM;
        r.save();
        r.translate(x, y);
        r.scale(1, ry / rx);
        const g = r.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, `rgba(255,255,255,${DESK_WEAR.rest})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        r.fillStyle = g;
        r.fillRect(-rx, -rx, rx * 2, rx * 2);
        r.restore();
      }
      for (let k = 0; k <= len / SEC + 1e-6; k++) {
        const x = k * SEC * PPM;
        c.fillStyle = 'rgba(8,12,10,0.8)';
        c.fillRect(x - 1.5, 0, 3, H);
      }
      const mat = peelOn(new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughnessMap: mkTexture(rv, false), roughness: 1, clearcoat: 0.5, clearcoatRoughness: 0.25, ...env }), len, deskLen);
      const g = this.onDesk(0, 0.5, 0.0006);
      const plane = this.addMesh(new THREE.PlaneGeometry(len, deskLen), mat, g);
      plane.rotation.x = -Math.PI / 2;
      this.structure.add(plane);
      // the fine wear (DESK_WEAR), a tiling layer a hair over the paint, drawn before the contact shadows
      const wt = deskWearTex();
      wt.repeat.set(len / DESK_WEAR.tile, deskLen / DESK_WEAR.tile);
      const wm = new THREE.MeshStandardMaterial({ map: wt, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...env });
      const wearLayer = this.addMesh(new THREE.PlaneGeometry(len, deskLen), wm, g, 0, DESK_WEAR.lift, 0);
      wearLayer.rotation.x = -Math.PI / 2;
      wearLayer.renderOrder = -1;
    }

    // ---- the kick plates: cabinet doors with louvres, chrome handles, shoe scuffs
    {
      const kH = B.deskFrontY - 0.02;
      const W = Math.round(len * PPM * 0.5), H = Math.round(kH * PPM * 0.5);
      const P = PPM * 0.5;
      const [cv, c] = mkCanvas(W, H);
      const [rv, r] = mkCanvas(W, H);
      paintEnamel(c, r, W, H, P, 13, PC.enamelShadow);
      for (let k = 0; k < len / SEC - 1e-6; k++) {
        const x0 = k * SEC * P;
        // the door's outline (a shadow gap) and its louvres
        c.strokeStyle = 'rgba(5,8,7,0.9)';
        c.lineWidth = 2;
        c.strokeRect(x0 + 0.02 * P, 0.03 * P, (SEC - 0.04) * P, (kH - 0.1) * P);
        for (let j = 0; j < 7; j++) {
          const ly = (0.08 + j * 0.035) * P;
          c.fillStyle = 'rgba(4,6,5,0.85)';
          c.fillRect(x0 + 0.25 * P, ly, 0.4 * P, 0.012 * P);
          c.fillStyle = 'rgba(255,255,255,0.08)';
          c.fillRect(x0 + 0.25 * P, ly + 0.012 * P, 0.4 * P, 1);
        }
      }
      // shoe scuffs along the bottom
      for (let j = 0; j < 140; j++) {
        c.fillStyle = `rgba(10,10,10,${0.05 + 0.12 * h2(j, 71)})`;
        const x = h2(j, 72) * W, y = H - (0.01 + 0.12 * h2(j, 73) ** 2) * P;
        c.beginPath();
        c.ellipse(x, y, (0.01 + 0.04 * h2(j, 74)) * P, (0.002 + 0.006 * h2(j, 75)) * P, (h2(j, 76) - 0.5) * 0.4, 0, Math.PI * 2);
        c.fill();
      }
      const mat = new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughnessMap: mkTexture(rv, false), roughness: 1, clearcoat: 0.3, clearcoatRoughness: 0.4, ...env });
      const kick = this.addMesh(new THREE.PlaneGeometry(len, kH), mat, this.group, 0, kH / 2 + 0.005, B.deskFrontZ - 0.03 + 0.0006);
      this.structure.add(kick);
      // door handles
      for (let k = 0; k < len / SEC - 1e-6; k++) {
        const hx = B.x0 + k * SEC + SEC - 0.08;
        const hnd = this.addMesh(new RoundedBoxGeometry(0.018, 0.12, 0.022, 2, 0.006), M.chrome, this.group, hx, 0.5, B.deskFrontZ - 0.03 + 0.011);
        this.structure.add(hnd);
      }
    }

    // ---- the floor: linoleum tiles, waxed
    {
      const T = 0.3, N = 8, P = 256;
      const [cv, c] = mkCanvas(N * P, N * P);
      const [rv, r] = mkCanvas(N * P, N * P);
      r.fillStyle = '#505050';
      r.fillRect(0, 0, N * P, N * P);
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const dark = (i + j) % 2 === 0;
          const base = dark ? [104, 104, 94] : [124, 122, 110];
          const jit = (h2(i, j, 81) - 0.5) * 10;
          c.fillStyle = `rgb(${base[0] + jit},${base[1] + jit},${base[2] + jit})`;
          c.fillRect(i * P, j * P, P, P);
          // marbling
          for (let k = 0; k < 40; k++) {
            c.strokeStyle = `rgba(${dark ? '160,155,140' : '70,66,58'},${0.04 + 0.06 * h2(i * 99 + k, j, 82)})`;
            c.lineWidth = 1 + 3 * h2(i, j * 99 + k, 83);
            c.beginPath();
            let x = i * P + h2(i, j, k) * P, y = j * P + h2(j, i, k) * P;
            c.moveTo(x, y);
            for (let q = 0; q < 5; q++) {
              x += (h2(i, k, q) - 0.4) * P * 0.25;
              y += (h2(j, k, q + 9) - 0.5) * P * 0.25;
              c.lineTo(x, y);
            }
            c.stroke();
          }
          c.strokeStyle = 'rgba(20,20,16,0.6)';
          c.lineWidth = 2;
          c.strokeRect(i * P + 1, j * P + 1, P - 2, P - 2);
          // traffic wear: duller in patches
          r.fillStyle = `rgba(255,255,255,${0.1 * h2(i, j, 84)})`;
          r.fillRect(i * P, j * P, P, P);
        }
      }
      const map = mkTexture(cv, true, true);
      const rough = mkTexture(rv, false, true);
      const hallW = 17, hallD = 9;
      map.repeat.set(hallW / (T * N), hallD / (T * N));
      rough.repeat.copy(map.repeat);
      const m = M.floor as THREE.MeshPhysicalMaterial;
      m.map = map;
      m.roughnessMap = rough;
      m.roughness = 0.75;
      m.color = new THREE.Color('#ffffff');
      m.clearcoat = 0.6;
      m.clearcoatRoughness = 0.12;
      m.needsUpdate = true;
    }

    // ---- the ceiling: acoustic tiles in a T-bar grid
    {
      const P = 512;
      const [cv, c] = mkCanvas(P, P);
      c.fillStyle = '#D2D3CC';
      c.fillRect(0, 0, P, P);
      for (let k = 0; k < 2200; k++) {
        c.fillStyle = `rgba(60,60,55,${0.08 + 0.15 * h2(k, 91)})`;
        c.fillRect(h2(k, 92) * P, h2(k, 93) * P, 1 + 2 * h2(k, 94), 1 + 2 * h2(k, 95));
      }
      c.fillStyle = '#9a9c96';
      c.fillRect(0, 0, P, 8);
      c.fillRect(0, 0, 8, P);
      const map = mkTexture(cv, true, true);
      map.repeat.set(17 / 0.6, 9 / 0.6);
      const m = M.ceiling as THREE.MeshStandardMaterial;
      m.map = map;
      m.needsUpdate = true;
    }
  }

  /** a point on the sloped desk: s = 0 at the top edge (joint with the face), 1 at the front edge */
  deskPoint(x: number, s: number, lift = 0) {
    const B = ROOM.board;
    const y = B.faceY0 + (B.deskFrontY - B.faceY0) * s;
    const z = B.deskFrontZ * s;
    const n = this.deskNormal();
    return new THREE.Vector3(x, y, z).addScaledVector(n, lift);
  }
  deskNormal() {
    const B = ROOM.board;
    return new THREE.Vector3(0, B.deskFrontZ, B.faceY0 - B.deskFrontY).normalize();
  }
  /** an Object3D placed on the desk at (x, s), its +y the desk's normal, +z toward the operator (down the slope) */
  private onDesk(x: number, s: number, lift = 0) {
    const g = new THREE.Group();
    g.position.copy(this.deskPoint(x, s, lift));
    const B = ROOM.board;
    g.rotation.x = Math.atan2(B.faceY0 - B.deskFrontY, B.deskFrontZ);
    this.group.add(g);
    return g;
  }

  private meter(parent: THREE.Object3D, x: number, y: number, w: number, legend: string, id: string, idle: number) {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    parent.add(g);
    // chrome bezel, a cream scale behind glass, a black needle with a counterweight
    this.addMesh(new RoundedBoxGeometry(w, w * 0.86, 0.03, 3, 0.006), M.bakelite, g, 0, 0, 0.012);
    const ppm = 1400;
    const [cv, c] = mkCanvas(w * ppm, w * 0.72 * ppm, CPU_CANVAS);
    const W = cv.width, H = cv.height;
    c.fillStyle = '#F1EEE4';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = W * 0.008;
    c.beginPath();
    c.arc(W / 2, H * 0.92, H * 0.7, Math.PI * 1.2, Math.PI * 1.8);
    c.stroke();
    for (let k = 0; k <= 20; k++) {
      const a = Math.PI * (1.2 + 0.6 * (k / 20));
      const r0 = H * 0.7, r1 = H * (k % 5 === 0 ? 0.6 : 0.65);
      c.lineWidth = W * (k % 5 === 0 ? 0.008 : 0.004);
      c.beginPath();
      c.moveTo(W / 2 + Math.cos(a) * r0, H * 0.92 + Math.sin(a) * r0);
      c.lineTo(W / 2 + Math.cos(a) * r1, H * 0.92 + Math.sin(a) * r1);
      c.stroke();
    }
    // the red zone at the top of the scale
    c.strokeStyle = PC.red;
    c.lineWidth = W * 0.02;
    c.beginPath();
    c.arc(W / 2, H * 0.92, H * 0.73, Math.PI * 1.68, Math.PI * 1.8);
    c.stroke();
    c.fillStyle = '#1a1a1a';
    const r = fitText(c, legend, { x: W * 0.2, y: H * 0.5, w: W * 0.6, h: H * 0.22 }, { id, family: 'Big Shoulders Display', weight: 700, maxSize: H * 0.2, minSize: 8, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.06 });
    drawFitted(c, r);
    const faceMat = new THREE.MeshStandardMaterial({ map: mkTexture(cv), roughness: 0.6, envMapIntensity: 0.3 });
    this.addMesh(new THREE.PlaneGeometry(w * 0.86, w * 0.62), faceMat, g, 0, 0.0, 0.0275);
    const needle = new THREE.Group();
    needle.position.set(0, -w * 0.26, 0.031);
    g.add(needle);
    this.addMesh(new THREE.BoxGeometry(0.0016, w * 0.44, 0.001), M.needle, needle, 0, w * 0.22, 0);
    this.addMesh(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 10), M.needle, needle, 0, 0, 0).rotation.x = Math.PI / 2;
    this.addMesh(new THREE.PlaneGeometry(w * 0.86, w * 0.7), M.glass, g, 0, 0, 0.034);
    const wp = new THREE.Vector3();
    g.updateMatrixWorld(true);
    g.getWorldPosition(wp);
    this.meters.push({ needle, idle, seed: this.meters.length, pos: wp });
    this.anchors.set(`needle${this.meters.length - 1}`, wp.clone().add(new THREE.Vector3(0, 0, 0.03)));
  }

  private lamp(parent: THREE.Object3D, x: number, y: number, z: number, r: number, color: string, idle: number, list: Lamp[] = this.lamps) {
    const M = this.mats;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const bez = this.addMesh(new THREE.CylinderGeometry(r * 1.35, r * 1.45, r * 0.6, 72), M.chrome, g, 0, 0, r * 0.3);
    bez.rotation.x = Math.PI / 2;
    const col = new THREE.Color(color);
    const mat = new THREE.MeshPhysicalMaterial({ color: col.clone().multiplyScalar(0.25), emissive: col, emissiveIntensity: 0, emissiveMap: lensGlowTex(), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
    const lens = this.addMesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mat, g, 0, 0, r * 0.55);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(1, 0.55, 1);
    const wp = new THREE.Vector3();
    g.updateMatrixWorld(true);
    g.getWorldPosition(wp);
    // LAMP_SPILL: the lit lens's light on the paint round it
    const spillMat = new THREE.MeshBasicMaterial({
      color: col.clone().lerp(col.clone().multiply(new THREE.Color(PC.enamel)).multiplyScalar(1.6), LAMP_SPILL.paint),
      map: lampSpillTex(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const spill = new THREE.Mesh(LAMP_SPILL_GEO, spillMat);
    spill.scale.setScalar(r * LAMP_SPILL.reach * 2);
    spill.position.z = LAMP_SPILL.lift;
    spill.visible = false;
    g.add(spill);
    this.spills.push({ lens: mat, mat: spillMat, mesh: spill });
    const L: Lamp = { mat, color: col, idle, pos: wp.add(new THREE.Vector3(0, 0, r)) };
    list.push(L);
    return L;
  }

  private buildFiller() {
    const B = ROOM.board;
    const used = new Set([ROOM.at.chart, ROOM.at.rods - SEC / 2, ROOM.at.rods + SEC / 2, ROOM.at.crt, ROOM.at.gauge, ROOM.at.gaugeAI, ROOM.at.curses, ROOM.at.cursesAI, ROOM.at.specimen, ROOM.at.timer].map((v) => Math.round(v * 100)));
    const legends = PC_ROOM.meters;
    let li = 0;
    for (let x = B.x0 + SEC / 2; x < B.x1; x += SEC) {
      if (used.has(Math.round(x * 100))) {
        // under the special instruments, a row of small lamps along the face's foot
        for (let k = 0; k < 6; k++) this.lamp(this.group, x - 0.3 + k * 0.12, B.faceY0 + 0.07, 0, 0.012, k % 3 === 2 ? PC.red : PC.amber, h2(k, x * 100) > 0.7 ? 1 : 0);
        continue;
      }
      // a 3 × 2 grid of meters, a row of lamps above them, switches below
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const mx = x - 0.27 + col * 0.27;
          const my = B.faceY1 - 0.32 - row * 0.3;
          this.meter(this.group, mx, my, 0.2, legends[li++ % legends.length], `pc/room/meter-${li}`, 0.25 + 0.5 * h2(li, 31));
        }
      }
      for (let k = 0; k < 7; k++) this.lamp(this.group, x - 0.36 + k * 0.12, B.faceY1 - 0.1, 0, 0.014, k % 4 === 3 ? PC.red : PC.amber, h2(k, x * 100, 2) > 0.6 ? 1 : 0);
      // Bakelite switch caps on the desk below this section
      for (let k = 0; k < 5; k++) {
        const g = this.onDesk(x - 0.3 + k * 0.15, 0.45, 0);
        this.addMesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 16), this.mats.bakelite, g, 0, 0.015, 0);
        this.addMesh(new THREE.BoxGeometry(0.008, 0.012, 0.03), this.mats.bakelite, g, 0, 0.034, 0).rotation.y = h2(k, x * 10) * 1.5;
      }
    }
  }

  private buildChart() {
    const B = ROOM.board;
    const M = this.mats;
    const x = ROOM.at.chart, y = ROOM.faceCY, C = ROOM.chart;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    this.group.add(g);
    // the recorder's housing: a moulded black bezel round a recessed window (front at z 0.07)
    this.addMesh(bezelGeometry(C.w + 0.12, C.h + 0.16, C.w + 0.01, C.h + 0.01, 0.07, 0.02, 0.006), M.bakelite, g, 0, 0, 0);
    // the recess: dark walls and a back plate behind the paper
    this.addMesh(new THREE.PlaneGeometry(C.w + 0.02, C.h + 0.02), M.black, g, 0, 0, 0.004);
    const paperMat = new THREE.MeshStandardMaterial({ map: this.chart.texture, roughness: 0.85, envMapIntensity: 0.2, emissive: '#ffffff', emissiveMap: this.chart.texture, emissiveIntensity: 0 });
    this.chartLamp = paperMat;
    // the paper curls slightly over a roller at the top and bottom
    const pgeo = new THREE.PlaneGeometry(C.w, C.h, 1, 24);
    const pp = pgeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const v = pp.getY(i) / (C.h / 2);
      pp.setZ(i, 0.008 * (1 - v * v * v * v));
    }
    pgeo.computeVertexNormals();
    this.addMesh(pgeo, paperMat, g, 0, 0, 0.014);
    // the pen rail and pens (writing on the paper at penRow)
    const railY = C.h / 2 - C.h * C.penRow;
    const rail = this.addMesh(new THREE.CylinderGeometry(0.004, 0.004, C.w + 0.01, 10), M.chrome, g, 0, railY + 0.02, 0.042);
    rail.rotation.z = Math.PI / 2;
    for (let k = 0; k < 2; k++) {
      // the two pens write a few mm apart in height so they can pass each other
      const pen = new THREE.Group();
      pen.position.set(0, C.h / 2 - C.h * C.penRows[k], 0.022 + k * 0.004);
      g.add(pen);
      this.addMesh(new RoundedBoxGeometry(0.02, 0.034, 0.02, 2, 0.004), M.bakelite, pen, 0, 0.016, 0.018);
      const arm = this.addMesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.02, 8), M.chrome, pen, 0, 0.004, 0.009);
      arm.rotation.x = 0.6;
      const ink = new THREE.MeshPhysicalMaterial({ color: k ? PC.red : '#1a1a1a', roughness: 0.3, clearcoat: 0.8 });
      this.penInks.push(ink);
      this.addMesh(new THREE.ConeGeometry(0.0035, 0.01, 10), ink, pen, 0, -0.001, 0.001).rotation.x = Math.PI;
      this.addMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12), ink, pen, 0, 0.03, 0.03).rotation.x = Math.PI / 2;
      this.pens.push(pen);
    }
    this.addMesh(new THREE.PlaneGeometry(C.w + 0.01, C.h + 0.01), M.glass, g, 0, 0, 0.062);
    const plate = this.plateMesh(PC_ROOM.chartPlate, 0.3, 0.045, 'pc/room/chart-plate');
    plate.position.set(0, -C.h / 2 - 0.05, 0.073);
    g.add(plate);
    this.anchors.set('chart', new THREE.Vector3(x, y, 0.03));
    this.anchors.set('chartPen0', new THREE.Vector3(x, y + railY, 0.025));
    this.anchors.set('chartPen1', new THREE.Vector3(x, y + railY, 0.025));
    // the recorder's key (state.chart.key, off by default): always present, so turning it on recompiles nothing
    const K = new THREE.SpotLight(CHART_KEY.color, 0, 2, CHART_KEY.angle, CHART_KEY.penumbra, CHART_KEY.decay);
    K.position.set(CHART_KEY.from[0], CHART_KEY.from[1], CHART_KEY.from[2]);
    K.target.position.set(0, railY - CHART_KEY.aim, 0.018);
    K.castShadow = true;
    K.shadow.mapSize.set(CHART_KEY.shadowMap, CHART_KEY.shadowMap);
    K.shadow.camera.near = 0.2;
    K.shadow.camera.far = 1.6;
    K.shadow.bias = -0.0004;
    K.shadow.normalBias = 0.004;
    K.shadow.radius = 3;
    g.add(K, K.target);
    this.chartKey = K;
    this.chartKeyAt = new THREE.Vector3(0, railY - CHART_KEY.aim, 0.018).distanceTo(K.position);
    void B;
  }

  private buildRods() {
    const M = this.mats;
    const R = ROOM.rodBoard;
    const cx = ROOM.at.rods - 0.12, cy = ROOM.faceCY + 0.02;
    const g = new THREE.Group();
    g.position.set(cx, cy, 0);
    this.group.add(g);
    // the brass rim and a dark round field
    const rim = this.addMesh(new THREE.TorusGeometry(R.r + 0.03, 0.014, 12, 96), M.brass, g, 0, 0, 0.012);
    void rim;
    this.addMesh(new THREE.CircleGeometry(R.r + 0.02, 96), M.enamelDark, g, 0, 0, 0.004);
    // dial positions: a square grid clipped to the circle
    const step = (R.r * 2) / (R.rings * 2 + 1.2);
    for (let iy = -R.rings; iy <= R.rings; iy++) {
      for (let ix = -R.rings; ix <= R.rings; ix++) {
        const px = ix * step, py = iy * step;
        if (Math.hypot(px, py) > R.r - step * 0.45) continue;
        this.rodPos.push(new THREE.Vector2(px, py));
      }
    }
    const n = this.rodPos.length;
    const dialR = step * 0.4;
    const faceGeo = new THREE.CircleGeometry(dialR, 24);
    const [dcv, dc] = mkCanvas(128, 128);
    dc.fillStyle = '#E6E1D2';
    dc.fillRect(0, 0, 128, 128);
    dc.strokeStyle = '#1b1b1b';
    dc.lineWidth = 3;
    dc.beginPath();
    dc.arc(64, 64, 50, Math.PI * 0.5, Math.PI * 1.5);
    dc.stroke();
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * 0.5 + (k / 10) * Math.PI;
      dc.lineWidth = k % 5 === 0 ? 4 : 2;
      dc.beginPath();
      dc.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
      dc.lineTo(64 + Math.cos(a) * (k % 5 === 0 ? 38 : 43), 64 + Math.sin(a) * (k % 5 === 0 ? 38 : 43));
      dc.stroke();
    }
    const dialMat = new THREE.MeshStandardMaterial({ map: mkTexture(dcv), roughness: 0.55, envMapIntensity: 0.3 });
    const faces = new THREE.InstancedMesh(faceGeo, dialMat, n);
    const bezGeo = new THREE.TorusGeometry(dialR, dialR * 0.14, 8, 24);
    const bezels = new THREE.InstancedMesh(bezGeo, M.chrome, n);
    const needleGeo = new THREE.BoxGeometry(dialR * 0.16, dialR * 0.9, 0.001).translate(0, dialR * 0.4, 0);
    this.rodNeedles = new THREE.InstancedMesh(needleGeo, M.needle, n);
    const lampGeo = new THREE.CircleGeometry(dialR * 0.22, 12);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.rodLamps = new THREE.InstancedMesh(lampGeo, lampMat, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p = this.rodPos[i];
      m.makeTranslation(p.x, p.y, 0.014);
      faces.setMatrixAt(i, m);
      m.makeTranslation(p.x, p.y, 0.016);
      bezels.setMatrixAt(i, m);
      m.makeTranslation(p.x, p.y, 0.017);
      this.rodNeedles.setMatrixAt(i, m);
      m.makeTranslation(p.x + dialR * 0.55, p.y - dialR * 0.55, 0.0145);
      this.rodLamps.setMatrixAt(i, m);
      this.rodLamps.setColorAt(i, new THREE.Color(0, 0, 0));
      this.anchors.set(`rod${i}`, new THREE.Vector3(cx + p.x, cy + p.y, 0.02));
    }
    g.add(faces, bezels, this.rodNeedles, this.rodLamps);
    this.addMesh(new THREE.CircleGeometry(R.r + 0.02, 96), M.glass, g, 0, 0, 0.03);
    // the RODS IN counter and the rule plate to the right of the circle
    const kx = R.r + 0.17;
    const label = this.plateMesh(SHARED.night.rodsIn, 0.2, 0.045, 'pc/room/rods-in');
    label.position.set(kx, 0.16, 0.012);
    g.add(label);
    this.addMesh(new RoundedBoxGeometry(0.22, 0.13, 0.04, 3, 0.008), M.bakelite, g, kx, 0.06, 0.0);
    const cMat = new THREE.MeshStandardMaterial({ map: this.counter.texture, emissive: '#ffffff', emissiveMap: this.counter.texture, emissiveIntensity: 0.25, roughness: 0.5 });
    this.addMesh(new THREE.PlaneGeometry(0.18, 0.09), cMat, g, kx, 0.06, 0.021);
    this.addMesh(new THREE.PlaneGeometry(0.19, 0.1), M.glass, g, kx, 0.06, 0.024);
    const rc = plateCanvas(SHARED.night.rule, 0.22 * 900, 0.1 * 900, { id: 'pc/room/rule', bg: '#5a120e', maxLines: 2 });
    this.ruleMat = new THREE.MeshStandardMaterial({ map: mkTexture(rc), emissive: '#ffffff', emissiveMap: mkTexture(rc), emissiveIntensity: 0, roughness: 0.4 });
    this.rulePlate = this.addMesh(new THREE.PlaneGeometry(0.22, 0.1), this.ruleMat, g, kx, -0.08, 0.012);
    this.rulePlate.visible = false;
    const plate = this.plateMesh(PC_ROOM.rodsPlate, 0.42, 0.05, 'pc/room/rods-plate');
    plate.position.set(0, -R.r - 0.065, 0.012);
    g.add(plate);
    {
      // the default: RODS_IN_DEFAULT in, never all of them (the brief: no total rod count on screen)
      const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a * 7.13 + 1) - hash(b * 7.13 + 1));
      const inSet = new Set(idx.slice(0, ROOM.rodsInDefault));
      this.rodDefault = Array.from({ length: n }, (_, i) => (inSet.has(i) ? 0 : 1));
    }
    this.anchors.set('rods', new THREE.Vector3(cx, cy, 0.03));
    this.anchors.set('rodsCounter', new THREE.Vector3(cx + kx, cy + 0.06, 0.03));
    this.anchors.set('rodsRule', new THREE.Vector3(cx + kx, cy - 0.08, 0.02));
  }

  private drawCounter(v: number) {
    if (v === this.counterShown) return;
    this.counterShown = v;
    this.counter.draw((c, w, h) => {
      c.fillStyle = '#0c0c0d';
      c.fillRect(0, 0, w, h);
      const digits = 3;
      const dw = w / digits;
      const pitch = h * 0.8;
      for (let d = 0; d < digits; d++) {
        const place = Math.pow(10, digits - 1 - d);
        // an odometer: a wheel turns only while the wheel to its right rolls from 9 to 0
        const lower = v % place;
        const frac = place === 1 ? v - Math.floor(v) : lower > place - 1 ? lower - (place - 1) : 0;
        const base = Math.floor(v / place) % 10;
        const x0 = d * dw + 4, y0 = 6, ww = dw - 8, hh = h - 12;
        c.save();
        c.beginPath();
        c.rect(x0, y0, ww, hh);
        c.clip();
        // the wheel: a drum, darker toward its top and bottom
        const g = c.createLinearGradient(0, y0, 0, y0 + hh);
        g.addColorStop(0, '#060607');
        g.addColorStop(0.5, '#1d1d20');
        g.addColorStop(1, '#060607');
        c.fillStyle = g;
        c.fillRect(x0, y0, ww, hh);
        c.fillStyle = '#F4F1E8';
        c.font = `700 ${Math.round(h * 0.7)}px "Big Shoulders Display"`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        withoutTextAudit(() => {
          for (let k = 0; k <= 1; k++) {
            const y = h / 2 + (frac - k) * pitch;
            if (y < -pitch / 2 || y > h + pitch / 2) continue;
            const num = (base + k) % 10;
            // no leading zeros on the left wheels
            if (d < digits - 1 && v < place && num === 0 && frac === 0) continue;
            c.fillText(String(num), d * dw + dw / 2, y);
          }
        });
        c.restore();
      }
    });
  }

  private buildCrt() {
    const M = this.mats;
    const x = ROOM.at.crt, y = ROOM.faceCY + 0.08, C = ROOM.crt;
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    this.group.add(g);
    this.addMesh(bezelGeometry(C.w + 0.14, C.h + 0.14, C.w - 0.01, C.h - 0.01, 0.075, 0.035, 0.045, 0.008), M.bakelite, g, 0, 0, 0);
    this.addMesh(new THREE.PlaneGeometry(C.w + 0.02, C.h + 0.02), M.black, g, 0, 0, 0.004);
    this.crtMat = new THREE.ShaderMaterial({
      uniforms: { tMap: { value: this.crt.texture }, uPower: { value: 1 }, uGain: { value: 1.6 }, uTime: { value: 0 }, uGlass: { value: 0 }, uGlassLamp: { value: new THREE.Vector3() }, uGlassLampAt: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: CRT_VERT,
      fragmentShader: CRT_FRAG,
    });
    // a slightly domed tube face
    const geo = new THREE.PlaneGeometry(C.w, C.h, 24, 18);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / (C.w / 2), v = pos.getY(i) / (C.h / 2);
      pos.setZ(i, 0.018 * (1 - 0.5 * (u * u + v * v)));
    }
    geo.computeVertexNormals();
    this.addMesh(geo, this.crtMat, g, 0, 0, 0.04);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.025, envMapIntensity: 0.5, depthWrite: false });
    const gg = geo.clone();
    this.addMesh(gg, glass, g, 0, 0, 0.0425);
    const plate = this.plateMesh(PC_ROOM.crtPlate, 0.34, 0.045, 'pc/room/crt-plate');
    // the legend plate sits ABOVE the tube (the lyric band under a CRT close-up stays clear of it)
    plate.position.set(0, C.h / 2 + 0.1, 0.012);
    g.add(plate);
    this.anchors.set('crt', new THREE.Vector3(x, y, 0.05));
  }

  /** AI_GAUGE_BAY: the twin's empty plate primed and marked out (hidden in update() once a twin is in) */
  private buildAiGaugeBay(x: number, y: number) {
    const A = AI_GAUGE_BAY;
    const g = new THREE.Group();
    g.position.set(x, y, 0.003);
    this.group.add(g);
    this.aiGaugeBay = g;
    const ppm = 1400, W = Math.round(A.w * ppm), H = Math.round(A.h * ppm);
    const [cv, c] = mkCanvas(W, H, CPU_CANVAS);
    const X = (m: number) => W / 2 + m * ppm, Y = (m: number) => H / 2 - m * ppm, px = (m: number) => m * ppm;
    // the primer, sprayed in passes, a little mottled
    c.fillStyle = A.primer;
    c.fillRect(0, 0, W, H);
    for (let k = 0; k < 9; k++) {
      const yy = H * h2(k, 71), hh = px(0.03 + 0.06 * h2(k, 72));
      c.fillStyle = h2(k, 73) > 0.5 ? 'rgba(255,255,246,0.03)' : 'rgba(16,24,20,0.04)';
      c.fillRect(0, yy, W, hh);
    }
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = h2(i, 74) > 0.5 ? 'rgba(255,255,246,0.05)' : 'rgba(10,16,12,0.06)';
      c.fillRect(h2(i, 75) * W, h2(i, 76) * H, 1.5, 1.5);
    }
    // the masking tape's edge: a fine ridge, lit on top, shadowed under
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(255,255,248,0.2)';
    c.beginPath();
    c.moveTo(1, H - 1);
    c.lineTo(1, 1);
    c.lineTo(W - 1, 1);
    c.stroke();
    c.strokeStyle = 'rgba(6,10,8,0.35)';
    c.beginPath();
    c.moveTo(W - 1, 1);
    c.lineTo(W - 1, H - 1);
    c.lineTo(1, H - 1);
    c.stroke();
    // the four bolt holes, drilled through the paint to bright steel
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const hx = X(sx * A.holes[0]), hy = Y(sy * A.holes[1]);
      c.fillStyle = 'rgba(196,200,196,0.9)';
      c.beginPath();
      c.arc(hx, hy, px(0.0062), 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#0d100f';
      c.beginPath();
      c.arc(hx, hy + 0.6, px(0.0042), 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255,255,250,0.5)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(hx, hy, px(0.0058), Math.PI * 1.05, Math.PI * 1.75);
      c.stroke();
    }
    // the fitters' grease pencil: corner marks, a centre cross with its ring, each stroke a little wobbly
    const wax = (pts: [number, number][], seed: number) => {
      c.strokeStyle = `rgba(238,228,196,${A.marks})`;
      c.lineWidth = px(0.0026);
      c.lineCap = 'round';
      c.beginPath();
      pts.forEach(([mx, my], k) => {
        const jx = (h2(seed, k, 1) - 0.5) * px(0.0012), jy = (h2(seed, k, 2) - 0.5) * px(0.0012);
        if (k) c.lineTo(X(mx) + jx, Y(my) + jy);
        else c.moveTo(X(mx) + jx, Y(my) + jy);
      });
      c.stroke();
    };
    const ix = A.outline[0] / 2, iy = A.outline[1] / 2, L = 0.045;
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], k) => wax([[sx * (ix - L), sy * iy], [sx * ix, sy * iy], [sx * ix, sy * (iy - L)]], 10 + k));
    wax([[-0.03, 0.06], [0.03, 0.06]], 20);
    wax([[0, 0.09], [0, 0.03]], 21);
    {
      c.strokeStyle = `rgba(238,228,196,${A.marks * 0.9})`;
      c.lineWidth = px(0.0022);
      c.beginPath();
      c.ellipse(X(0) + 1, Y(0.06), px(0.012), px(0.0115), 0.3, 0.2, Math.PI * 2.05);
      c.stroke();
    }
    const mat = new THREE.MeshPhysicalMaterial({ map: mkTexture(cv), roughness: 0.66, clearcoat: 0.12, clearcoatRoughness: 0.55, envMapIntensity: 0.4 });
    this.addMesh(new THREE.PlaneGeometry(A.w, A.h), mat, g, 0, 0, 0.0002);
  }

  private buildGaugeSlots() {
    const M = this.mats;
    const S = ROOM.slot;
    for (const [key, x] of [['gauge', ROOM.at.gauge], ['gaugeAI', ROOM.at.gaugeAI]] as const) {
      const y = ROOM.faceCY;
      // a mounting plate flush with the face (darker enamel, four studs): the instrument bolts on here
      this.addMesh(new RoundedBoxGeometry(S.w, S.h, 0.006, 2, 0.004), M.enamelDark, this.group, x, y, 0.0);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const st = this.addMesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 12), M.chrome, this.group, x + sx * (S.w / 2 - 0.03), y + sy * (S.h / 2 - 0.03), 0.006);
        st.rotation.x = Math.PI / 2;
      }
      const slot = this.slots[key];
      slot.position.set(x, y, 0.003);
      this.group.add(slot);
      this.anchors.set(key, new THREE.Vector3(x, y, 0.05));
      if (key === 'gaugeAI') this.buildAiGaugeBay(x, y);
    }
    // builder D's timer plate
    {
      const T = ROOM.timerSlot, x = ROOM.at.timer, y = ROOM.faceCY;
      this.addMesh(new RoundedBoxGeometry(T.w, T.h, 0.006, 2, 0.004), M.enamelDark, this.group, x, y, 0.0);
      this.slots.timer.position.set(x, y, 0.003);
      this.group.add(this.slots.timer);
      this.anchors.set('timer', new THREE.Vector3(x, y, 0.04));
    }
    // a hooded lamp over the pair
    this.gaugeLamp = new THREE.SpotLight('#FFF4E0', 0, 3, 0.9, 0.6, 2);
    this.gaugeLamp.position.set(0, ROOM.board.faceY1 + 0.25, 0.5);
    this.gaugeLamp.target.position.set(0, ROOM.faceCY, 0);
    this.group.add(this.gaugeLamp, this.gaugeLamp.target);
  }

  private buildCursePanel(name: string, ai: boolean): CursePanel {
    const M = this.mats;
    const root = new THREE.Group();
    const W = 0.84, H = 1.0, D = 0.12;
    const color = ai ? PC.ai : PC.amber;
    const body = peelOn(new THREE.MeshPhysicalMaterial({ color: ai ? '#5E6C70' : PC.enamel, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, map: enamelTex().map, envMapIntensity: 0.6 }), W, H);
    this.addMesh(new RoundedBoxGeometry(W, H, D, 3, 0.012), body, root, 0, -H / 2, D / 2);
    // SCREW: four slotted heads hold the panel at its corners
    for (const [sx, sy] of [[-1, 0], [1, 0], [-1, 1], [1, 1]] as const) {
      const hd = this.addMesh(screwGeo(), screwMat(), root, sx * (W / 2 - SCREW.inset), sy ? -H + SCREW.inset : -SCREW.inset, D);
      hd.rotation.z = h2(sx + 2, sy, ai ? 5 : 6) * Math.PI;
    }
    // the back-light panel: a faint glow behind the face's slots (ai power)
    const back = new THREE.MeshStandardMaterial({ color: '#0a0c10', emissive: color, emissiveIntensity: 0, roughness: 0.6 });
    this.addMesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06), back, root, 0, -H / 2, D + 0.0008).visible = false;
    // name plate
    const plate = this.plateMesh(name, 0.46, 0.09, `pc/room/curse-plate-${ai ? 'ai' : 'reactor'}`, { screws: true });
    const plateLocal = new THREE.Vector3(-0.08, -0.08, D + 0.003);
    plate.position.copy(plateLocal);
    root.add(plate);
    // pilot lamp
    const pilot = new THREE.MeshStandardMaterial({ color: '#111', emissive: color, emissiveIntensity: 0, roughness: 0.2 });
    this.addMesh(new THREE.SphereGeometry(0.014, 16, 10), pilot, root, W / 2 - 0.12, -0.08, D + 0.004);
    // four rows: lamp · engraved label · WORSE tile
    const lamps: Lamp[] = [];
    const worse: THREE.MeshStandardMaterial[] = [];
    const lampLocal: THREE.Vector3[] = [];
    const worseLocal: THREE.Vector3[] = [];
    for (let k = 0; k < 4; k++) {
      const y = -0.22 - k * 0.165;
      this.lamp(root, -W / 2 + 0.1, y, D, 0.045, color, 0, lamps);
      lampLocal.push(new THREE.Vector3(-W / 2 + 0.1, y, D + 0.05));
      const lp = this.plateMesh(SHARED.curses.lamps[k], 0.42, 0.075, `pc/room/curse-${ai ? 'ai' : 'r'}-${k}`);
      lp.position.set(-W / 2 + 0.38, y, D + 0.003);
      root.add(lp);
      const tc = tileCanvas(SHARED.curses.worse, 220, 90, `pc/room/worse-${k}`);
      const tm = new THREE.MeshStandardMaterial({ color: '#2a0d0b', emissive: PC.red, emissiveMap: mkTexture(tc), emissiveIntensity: 0, roughness: 0.3, map: mkTexture(tc) });
      tm.color = new THREE.Color('#2a1210');
      tm.envMapIntensity = 0.5;
      const tile = this.addMesh(new THREE.BoxGeometry(0.15, 0.062, 0.012), [M.black, M.black, M.black, M.black, tm, M.black] as any, root, W / 2 - 0.1, y, D + 0.006);
      tile.visible = ai;
      worse.push(tm);
      worseLocal.push(new THREE.Vector3(W / 2 - 0.1, y, D + 0.013));
    }
    // the extra tile at the foot: one annunciator window per phrase (split on " · ")
    const phrases = (ai ? SHARED.curses.aiExtra : SHARED.curses.reactorExtra).split(' · ');
    const extra: THREE.MeshStandardMaterial[] = [];
    const ew = (W - 0.1) / phrases.length;
    for (let k = 0; k < phrases.length; k++) {
      const ec = tileCanvas(phrases[k], 300, 90, `pc/room/extra-${ai ? 'ai' : 'r'}-${k}`);
      const em = new THREE.MeshStandardMaterial({ color: '#1e1c1a', emissive: ai ? PC.ai : PC.label, emissiveMap: mkTexture(ec), emissiveIntensity: 0, roughness: 0.3, map: mkTexture(ec) });
      extra.push(em);
      this.addMesh(new THREE.BoxGeometry(ew - 0.008, 0.075, 0.012), [M.black, M.black, M.black, M.black, em, M.black] as any, root, -(W - 0.1) / 2 + ew * (k + 0.5), -H + 0.07, D + 0.006);
    }
    const extraLocal = new THREE.Vector3(0, -H + 0.07, D + 0.013);
    // the trolley on the rail: two wheels riding ON the rail's top (they sat half inside it), each on an axle held by
    // a strap down the rail's front side to the panel's top (the wall side would hit the rail's brackets). The panel
    // hangs CURSE_STANDOFF off the face, so root z = world z - CURSE_STANDOFF
    {
      const rz = CURSE_RAIL.z - CURSE_STANDOFF, wr = CURSE_RAIL.wheel, wy = CURSE_RAIL.y + CURSE_RAIL.r + wr;
      for (const sx of [-0.3, 0.3]) {
        const wh = this.addMesh(new THREE.CylinderGeometry(wr, wr, 0.02, 24), M.chrome, root, sx, wy, rz);
        wh.rotation.x = Math.PI / 2;
        const sz = rz + CURSE_RAIL.r + 0.006;
        this.addMesh(new THREE.BoxGeometry(0.026, wy + 0.012, 0.006), M.chrome, root, sx, (wy + 0.012) / 2, sz);
        const ax = this.addMesh(new THREE.CylinderGeometry(0.006, 0.006, sz - rz + 0.012, 12), M.chrome, root, sx, wy, (sz + rz) / 2);
        ax.rotation.x = Math.PI / 2;
        this.addMesh(new THREE.BoxGeometry(0.05, 0.012, D * 0.6), M.chrome, root, sx, 0.006, Math.min(sz, D * 0.7));
      }
    }
    let stamp: THREE.Mesh | undefined;
    if (ai) {
      const [sc, c] = mkCanvas(420, 160, CPU_CANVAS);
      c.strokeStyle = PC.red;
      c.fillStyle = PC.red;
      c.lineWidth = 12;
      c.strokeRect(10, 10, 400, 140);
      const r = fitText(c, SHARED.curses.worse, { x: 24, y: 20, w: 372, h: 120 }, { id: 'pc/room/ai-stamp', family: 'Big Shoulders Display', weight: 900, maxSize: 110, minSize: 30, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.1 });
      drawFitted(c, r);
      // ink texture: knock out speckles so it reads as a rubber stamp
      c.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 900; k++) {
        c.globalAlpha = 0.3 + 0.7 * h2(k, 41);
        c.fillRect(h2(k, 42) * 420, h2(k, 43) * 160, 1 + 4 * h2(k, 44), 1 + 3 * h2(k, 45));
      }
      const sm = new THREE.MeshStandardMaterial({ map: mkTexture(sc), transparent: true, opacity: 0, roughness: 0.7, depthWrite: false, emissive: PC.red, emissiveMap: mkTexture(sc), emissiveIntensity: 0.15 });
      stamp = this.addMesh(new THREE.PlaneGeometry(AI_STAMP.w, AI_STAMP.h), sm, root, AI_STAMP.x, AI_STAMP.y, D + 0.008);
      stamp.rotation.z = AI_STAMP.rot;
    }
    return { root, lamps, worse, extra, pilot, back, stamp, lampLocal, worseLocal, extraLocal, plateLocal };
  }

  private buildCurses() {
    const M = this.mats;
    const B = ROOM.board;
    const railY = B.faceY1 + 0.02;
    // the rail: a chrome bar on brackets from the REACTOR panel off to the right end of the hall
    const x0 = ROOM.at.curses - 0.5, x1 = 8.4;
    const rail = this.addMesh(new THREE.CylinderGeometry(CURSE_RAIL.r, CURSE_RAIL.r, x1 - x0, 12), M.chrome, this.group, (x0 + x1) / 2, railY + CURSE_RAIL.y, CURSE_RAIL.z);
    rail.rotation.z = Math.PI / 2;
    // its brackets hold it from behind and below, never above its running top (the twin's wheels roll over them)
    for (let x = x0 + 0.1; x < x1; x += 0.9) this.addMesh(new THREE.BoxGeometry(0.02, 0.03, CURSE_RAIL.z), M.chrome, this.group, x, railY + CURSE_RAIL.y - 0.008, CURSE_RAIL.z / 2);
    this.reactorPanel = this.buildCursePanel(SHARED.curses.reactorPanel, false);
    this.reactorPanel.root.position.set(ROOM.at.curses, railY, CURSE_STANDOFF);
    this.group.add(this.reactorPanel.root);
    this.aiPanel = this.buildCursePanel(SHARED.curses.aiPanel, true);
    this.aiPanel.root.position.set(ROOM.aiOffX, railY, CURSE_STANDOFF);
    this.group.add(this.aiPanel.root);
    // the illuminated sign over both curse panels: SHARED.curses.caption (state.curseSign lights it)
    const sw = SEC * 2 - 0.1, sh = 0.17;
    // an opaque black face with the letters cut through it, lit from behind (they read even unlit)
    const [scv, sctx] = mkCanvas(1400, 136, CPU_CANVAS);
    const [ecv, ectx] = mkCanvas(1400, 136, CPU_CANVAS);
    sctx.fillStyle = '#121110';
    sctx.fillRect(0, 0, 1400, 136);
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, 1400, 136);
    const sr = fitText(sctx, SHARED.curses.caption, { x: 40, y: 14, w: 1320, h: 108 }, { id: 'pc/room/curses-sign', family: 'Big Shoulders Display', weight: 800, maxSize: 96, minSize: 20, upper: true, align: 'center', valign: 'middle', maxLines: 1, tracking: 0.08 });
    sctx.fillStyle = '#9b958a';
    drawFitted(sctx, sr);
    ectx.fillStyle = '#ffffff';
    drawFitted(ectx, sr);
    // the same face with its letters at the face's tone (state.curseSignLetters 0): cut letters with no light behind them
    const [dcv, dctx] = mkCanvas(1400, 136, CPU_CANVAS);
    dctx.fillStyle = '#121110';
    dctx.fillRect(0, 0, 1400, 136);
    dctx.fillStyle = SIGN_DARK;
    drawFitted(dctx, sr);
    this.signMapPale = mkTexture(scv);
    this.signMapDark = mkTexture(dcv);
    this.signMat = new THREE.MeshStandardMaterial({ map: this.signMapPale, emissive: '#FFE9C4', emissiveMap: mkTexture(ecv), emissiveIntensity: 0, roughness: 0.35 });
    const sx = (ROOM.at.curses + ROOM.at.cursesAI) / 2, sy = ROOM.board.faceY1 + 0.27;
    this.addMesh(new RoundedBoxGeometry(sw + 0.04, sh + 0.04, 0.07, 2, 0.01), M.bakelite, this.group, sx, sy, 0.065);
    this.addMesh(new THREE.PlaneGeometry(sw, sh), this.signMat, this.group, sx, sy, 0.101);
    this.anchors.set('curseSign', new THREE.Vector3(sx, sy, 0.1));
  }

  private buildSpecimen() {
    const M = this.mats;
    const S = ROOM.specimenSlot;
    const x = ROOM.at.specimen, y = ROOM.faceCY;
    // the cavity: a near-black velvet back and dark enamel walls (the organism brings its own light)
    const velvet = new THREE.MeshStandardMaterial({ color: '#030304', roughness: 1, envMapIntensity: 0.05 });
    this.addMesh(new THREE.BoxGeometry(S.w, S.h, 0.01), velvet, this.group, x, y, -S.depth);
    for (const sx of [-1, 1]) this.addMesh(new THREE.BoxGeometry(0.01, S.h, S.depth), M.enamelDark, this.group, x + sx * S.w / 2, y, -S.depth / 2);
    for (const sy of [-1, 1]) this.addMesh(new THREE.BoxGeometry(S.w, 0.01, S.depth), M.enamelDark, this.group, x, y + sy * S.h / 2, -S.depth / 2);
    for (const [fx, fy, fw, fh] of [[0, S.h / 2 + 0.012, S.w + 0.048, 0.024], [0, -S.h / 2 - 0.012, S.w + 0.048, 0.024], [S.w / 2 + 0.012, 0, 0.024, S.h], [-S.w / 2 - 0.012, 0, 0.024, S.h]]) {
      this.addMesh(new RoundedBoxGeometry(fw, fh, 0.016, 2, 0.005), M.chrome, this.group, x + fx, y + fy, 0.008);
    }
    this.slots.specimen.position.set(x, y, -S.depth / 2);
    this.group.add(this.slots.specimen);
    this.shutter = this.addMesh(new THREE.BoxGeometry(S.w, S.h, 0.008), M.enamelDark, this.group, x, y, -0.005);
    this.addMesh(new THREE.PlaneGeometry(S.w, S.h), M.glass, this.group, x, y, 0.004);
    const plate = this.plateMesh(PC_ROOM.specimenPlate, 0.4, 0.05, 'pc/room/specimen-plate');
    plate.position.set(x, y - S.h / 2 - 0.07, 0.006);
    this.group.add(plate);
    this.anchors.set('specimen', new THREE.Vector3(x, y, 0));
  }

  private buildDesk() {
    const M = this.mats;
    // rod levers: 8 under the rod board
    for (let k = 0; k < 8; k++) {
      const x = ROOM.at.rods - 0.56 + k * 0.16;
      const base = this.onDesk(x, 0.5, 0);
      this.addMesh(new RoundedBoxGeometry(0.07, 0.02, 0.12, 2, 0.006), M.bakelite, base, 0, 0.01, 0);
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.02, 0);
      base.add(pivot);
      this.addMesh(new THREE.CylinderGeometry(0.005, 0.006, 0.11, 10), M.chrome, pivot, 0, 0.055, 0);
      this.addMesh(new THREE.SphereGeometry(0.016, 16, 12), M.bakelite, pivot, 0, 0.115, 0);
      this.levers.push({ pivot, tip: new THREE.Vector3(0, 0.115, 0) });
    }
    const lp = this.plateMesh(PC_ROOM.leversPlate, 0.5, 0.04, 'pc/room/levers-plate');
    const lpG = this.onDesk(ROOM.at.rods, 0.86, 0.0005);
    lp.rotation.x = -Math.PI / 2;
    lpG.add(lp);

    // the clipboard: masonite hardboard, two sheets under the log, a pressed-steel spring clip (CLIPBOARD), lying on
    // the desk under the CRT
    const cb = this.onDesk(ROOM.at.crt, 0.5, 0.003);
    cb.rotation.z = 0;
    const board = new THREE.MeshStandardMaterial({ color: '#ffffff', map: hardboardTex(), roughness: 0.6, envMapIntensity: 0.25 });
    this.addMesh(new RoundedBoxGeometry(0.24, 0.006, 0.33, 2, 0.003), board, cb, 0, 0, 0);
    // its contact shadow, a decal a hair over the desk's painted skin (the board's foot is 3 mm under its centre; the
    // paint plane lies 0.6 mm over the desk's face)
    {
      const sh = this.addMesh(new THREE.PlaneGeometry(0.3, 0.39), contactShadowMat(clipboardShadowTex()), cb, 0, -0.003 + 0.0006 + 0.0003, 0);
      sh.rotation.x = -Math.PI / 2;
      sh.renderOrder = 1;
    }
    CLIPBOARD.under.forEach((u, k) => {
      const m = new THREE.MeshStandardMaterial({ map: underSheetTex(u.tone, k), roughness: 0.92, envMapIntensity: 0.15 });
      const sh = this.addMesh(new THREE.PlaneGeometry(0.21, 0.297), m, cb, u.dx, 0.0033 - 0.0002 * k, 0.012 + u.dz);
      sh.rotation.set(-Math.PI / 2, 0, u.turn);
    });
    const sheetMat = new THREE.MeshStandardMaterial({ map: this.clipboard.texture, roughness: 0.9, envMapIntensity: 0.2 });
    const sheet = this.addMesh(new THREE.PlaneGeometry(0.21, 0.297), sheetMat, cb, 0, 0.0035, 0.012);
    sheet.rotation.x = -Math.PI / 2;
    {
      const steel = new THREE.MeshStandardMaterial({ color: CLIPBOARD.steel, metalness: 1, roughness: CLIPBOARD.steelRough, envMapIntensity: 0.9 });
      // the base plate riveted to the board above the sheets' heads, and its two domed rivets
      this.addMesh(new RoundedBoxGeometry(0.104, 0.0012, 0.026, 1, 0.0005), steel, cb, 0, 0.0036, -0.152);
      for (const sx of [-1, 1]) {
        const rv = this.addMesh(new THREE.SphereGeometry(0.0028, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, cb, sx * 0.04, 0.0042, -0.158);
        rv.scale.y = 0.45;
      }
      // the hinge's rolled barrel
      const barrel = this.addMesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.086, 20), steel, cb, 0, 0.0078, -0.147);
      barrel.rotation.z = Math.PI / 2;
      // the jaw and its thumb lever: one pressed strip bent over the barrel, its lip pinching the sheets above the
      // log's header (z, y in m)
      const pts: [number, number][] = [[-0.1665, 0.0128], [-0.161, 0.0136], [-0.154, 0.0128], [-0.149, 0.0118], [-0.145, 0.0116], [-0.141, 0.0108], [-0.137, 0.0093], [-0.133, 0.0072], [-0.13, 0.0054], [-0.1278, 0.0044]];
      const T = 0.0008, P = pts.map(([z, y]) => new THREE.Vector2(-z, y));
      const top: THREE.Vector2[] = [], bot: THREE.Vector2[] = [];
      P.forEach((p, i) => {
        const d = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
        const n = new THREE.Vector2(-d.y, d.x);
        top.push(p.clone().addScaledVector(n, T / 2));
        bot.push(p.clone().addScaledVector(n, -T / 2));
      });
      const W = 0.092;
      const jaw = new THREE.ExtrudeGeometry(new THREE.Shape([...top, ...bot.reverse()]), { depth: W, bevelEnabled: true, bevelThickness: 0.0003, bevelSize: 0.0002, bevelSegments: 2, curveSegments: 4 });
      jaw.rotateY(Math.PI / 2);
      jaw.translate(-W / 2, 0, 0);
      // smooth shading along the bend (the extrusion's normals are per facet: it read as flat bands)
      jaw.deleteAttribute('normal');
      jaw.deleteAttribute('uv');
      const jawS = mergeVertices(jaw, 1e-5);
      jawS.computeVertexNormals();
      this.addMesh(jawS, steel, cb, 0, 0, 0);
    }
    cb.updateMatrixWorld(true);
    this.anchors.set('clipboard', cb.localToWorld(new THREE.Vector3(0, 0.004, 0.012)));
    this.anchors.set('clipboardClip', cb.localToWorld(new THREE.Vector3(0, 0.015, -0.145)));
    drawClipboardPaper(this.clipboard.ctx, 1024, 1448);
    this.clipboard.refresh();

    // EMERGENCY STOP: a red mushroom cap in a yellow-rimmed collar under a hinged clear guard
    const es = this.onDesk(0, 0.5, 0);
    this.addMesh(new THREE.CylinderGeometry(0.07, 0.075, 0.02, 32), M.bakelite, es, 0, 0.01, 0);
    this.estopMat = new THREE.MeshPhysicalMaterial({ color: PC.red, emissive: PC.red, emissiveIntensity: 0, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
    this.estopCap = new THREE.Group();
    this.estopCap.position.set(0, 0.02, 0);
    es.add(this.estopCap);
    this.addMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16), M.chrome, this.estopCap, 0, 0.015, 0);
    const capMesh = this.addMesh(new THREE.SphereGeometry(0.045, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), this.estopMat, this.estopCap, 0, 0.03, 0);
    capMesh.scale.set(1, 0.55, 1);
    this.estopGuard = new THREE.Group();
    this.estopGuard.position.set(0, 0.02, -0.075);
    es.add(this.estopGuard);
    const guardMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.22, clearcoat: 1, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false });
    const gTop = this.addMesh(new THREE.BoxGeometry(0.16, 0.004, 0.15), guardMat, this.estopGuard, 0, 0.07, 0.075);
    void gTop;
    for (const sx of [-1, 1]) this.addMesh(new THREE.BoxGeometry(0.004, 0.07, 0.15), guardMat, this.estopGuard, sx * 0.08, 0.035, 0.075);
    this.addMesh(new THREE.BoxGeometry(0.16, 0.07, 0.004), guardMat, this.estopGuard, 0, 0.035, 0.15);
    const hinge = this.addMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 10), M.chrome, this.estopGuard, 0, 0.0, 0.0);
    hinge.rotation.z = Math.PI / 2;
    const ep = this.plateMesh(SHARED.room.emergencyStop, 0.2, 0.04, 'pc/room/estop-plate', { bg: '#5a120e' });
    const epG = this.onDesk(0, 0.86, 0.0005);
    ep.rotation.x = -Math.PI / 2;
    epG.add(ep);
    this.anchors.set('estop', this.deskPoint(0, 0.5, 0.05));

    // OFF: one big black lever switch under the curse panel
    const off = this.onDesk(ROOM.at.curses, 0.5, 0);
    this.addMesh(new RoundedBoxGeometry(0.12, 0.03, 0.16, 2, 0.008), M.bakelite, off, 0, 0.015, 0);
    // the slot the lever pivots in (along its throw): the shaft's foot dips into it as it swings (mv7-14: it sank into
    // the solid bakelite top)
    this.addMesh(new RoundedBoxGeometry(0.03, 0.002, 0.118, 2, 0.0009), M.black, off, 0, 0.0302, 0);
    this.offLever = new THREE.Group();
    this.offLever.position.set(0, 0.03, 0);
    off.add(this.offLever);
    this.addMesh(new THREE.CylinderGeometry(0.009, 0.011, 0.13, 12), M.chrome, this.offLever, 0, 0.065, 0);
    this.addMesh(new RoundedBoxGeometry(0.06, 0.03, 0.03, 2, 0.01), M.bakelite, this.offLever, 0, 0.14, 0);
    const op = this.plateMesh(SHARED.room.off, 0.1, 0.04, 'pc/room/off-plate');
    const opG = this.onDesk(ROOM.at.curses, 0.86, 0.0005);
    op.rotation.x = -Math.PI / 2;
    opG.add(op);
    this.anchors.set('off', this.deskPoint(ROOM.at.curses, 0.5, 0.05));
  }

  // ------------------------------------------------------------ anchors & framings
  anchor(name: string): THREE.Vector3 {
    const s = this.last;
    const a = this.anchors.get(name);
    if (a && !/^(cursesAI|aiLamp|aiWorse|aiExtra|aiPlate|estopCap|estopGuardEdge|estopHinge|offTip|offAxis|leverTip|lever\d|levers|curseLamp|reactor|curses$|cursesBoth|lamp\d)/.test(name)) return a.clone();
    const B = ROOM.board;
    const railY = B.faceY1 + 0.02;
    const aiX = ROOM.aiOffX + (ROOM.at.cursesAI - ROOM.aiOffX) * smooth(s.ai?.slide ?? 0);
    const m = name.match(/^([a-zA-Z]+)(\d*)$/);
    const base = m ? m[1] : name;
    const i = m && m[2] ? Number(m[2]) : 0;
    const panelPt = (p: CursePanel, x: number, local: THREE.Vector3) => new THREE.Vector3(x + local.x, railY + local.y, CURSE_STANDOFF + local.z);
    switch (base) {
      case 'curses':
        return new THREE.Vector3(ROOM.at.curses, railY - 0.5, CURSE_STANDOFF + 0.12);
      case 'cursesAI':
        return new THREE.Vector3(aiX, railY - 0.5, CURSE_STANDOFF + 0.12);
      case 'cursesBoth':
        return new THREE.Vector3((ROOM.at.curses + ROOM.at.cursesAI) / 2, railY - 0.5, CURSE_STANDOFF + 0.12);
      case 'curseLamp':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.lampLocal[i]);
      case 'aiLamp':
        return panelPt(this.aiPanel, aiX, this.aiPanel.lampLocal[i]);
      case 'aiWorse':
        return panelPt(this.aiPanel, aiX, this.aiPanel.worseLocal[i]);
      case 'reactorExtra':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.extraLocal);
      case 'aiExtra':
        return panelPt(this.aiPanel, aiX, this.aiPanel.extraLocal);
      case 'reactorPlate':
        return panelPt(this.reactorPanel, ROOM.at.curses, this.reactorPanel.plateLocal);
      case 'aiPlate':
        return panelPt(this.aiPanel, aiX, this.aiPanel.plateLocal);
      case 'lamp':
        return this.lamps[i]?.pos.clone() ?? new THREE.Vector3();
      case 'levers':
        return this.deskPoint(ROOM.at.rods, 0.5, 0.06);
      case 'lever':
      case 'leverTip': {
        const L = this.levers[i];
        if (!L) return new THREE.Vector3();
        L.pivot.updateMatrixWorld(true);
        return L.pivot.localToWorld(base === 'lever' ? new THREE.Vector3(0, 0, 0) : L.tip.clone());
      }
      case 'estopCap':
        this.estopCap.updateMatrixWorld(true);
        return this.estopCap.localToWorld(new THREE.Vector3(0, 0.055, 0));
      case 'estopGuardEdge':
        this.estopGuard.updateMatrixWorld(true);
        return this.estopGuard.localToWorld(new THREE.Vector3(0, 0.05, 0.152));
      case 'estopHinge':
        this.estopGuard.updateMatrixWorld(true);
        return this.estopGuard.localToWorld(new THREE.Vector3(0, 0, 0));
      case 'offTip':
        this.offLever.updateMatrixWorld(true);
        return this.offLever.localToWorld(new THREE.Vector3(0, 0.155, 0));
      case 'offAxis':
        this.offLever.updateMatrixWorld(true);
        return this.offLever.localToWorld(new THREE.Vector3(0, 0, 0));
    }
    return a ? a.clone() : new THREE.Vector3(0, ROOM.faceCY, 0);
  }

  /** a framing that fits a w × h subject at `target`, the camera along `dir` from it */
  private fitFraming(target: THREE.Vector3, dir: THREE.Vector3, w: number, h: number, fov: number, aspect: number): Framing {
    const tv = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(h / 2 / tv, w / 2 / (tv * aspect)) * 1.08;
    return { pos: target.clone().addScaledVector(dir.clone().normalize(), d), target: target.clone(), fov };
  }

  framing(name: string, aspect = 16 / 9): Framing {
    const front = new THREE.Vector3(0, 0.08, 1);
    const desk = new THREE.Vector3(0, 0.9, 0.75);
    const m = name.match(/^([a-zA-Z]+)(\d*)$/);
    const base = m ? m[1] : name;
    const i = m && m[2] ? Number(m[2]) : 0;
    switch (base) {
      case 'hall': {
        const pos = new THREE.Vector3(7.4, 1.65, 3.4);
        return { pos, target: new THREE.Vector3(-2, 1.9, 0.4), fov: aspect < 1 ? 62 : 44 };
      }
      case 'wide':
        return this.fitFraming(new THREE.Vector3(0, 1.75, 0.2), new THREE.Vector3(0, 0.1, 1), 9.5, 2.6, 40, aspect);
      case 'board':
        return this.fitFraming(new THREE.Vector3(-0.9, 1.75, 0.1), front, 4.6, 1.6, 36, aspect);
      case 'header':
      case 'unit4':
        return this.fitFraming(this.anchor('unit4'), new THREE.Vector3(0, -0.15, 1), 1.4, 0.6, 30, aspect);
      case 'chart':
        return this.fitFraming(this.anchor('chart'), front, 0.62, 0.8, 32, aspect);
      case 'rods':
        return this.fitFraming(this.anchor('rods').add(new THREE.Vector3(0.12, 0, 0)), front, 1.5, 1.2, 32, aspect);
      case 'rodsCounter':
        return this.fitFraming(this.anchor('rodsCounter').add(new THREE.Vector3(0, -0.05, 0)), front, 0.4, 0.4, 30, aspect);
      case 'crt':
        return this.fitFraming(this.anchor('crt'), front, 0.72, 0.56, 32, aspect);
      case 'gauge':
        return this.fitFraming(this.anchor('gauge'), front, 0.9, 1.2, 32, aspect);
      case 'gaugeAI':
        return this.fitFraming(this.anchor('gaugeAI'), front, 0.9, 1.2, 32, aspect);
      case 'gauges':
        return this.fitFraming(new THREE.Vector3(0, ROOM.faceCY, 0), front, 1.9, 1.25, 32, aspect);
      case 'curses':
        return this.fitFraming(this.anchor('curses'), front, 1.0, 1.15, 32, aspect);
      case 'cursesAI':
        return this.fitFraming(this.anchor('cursesAI'), front, 1.0, 1.15, 32, aspect);
      case 'cursesBoth':
        return this.fitFraming(this.anchor('cursesBoth'), front, 2.0, 1.2, 32, aspect);
      case 'curseSign':
        return this.fitFraming(this.anchor('curseSign'), new THREE.Vector3(0, -0.2, 1), 1.9, 0.5, 30, aspect);
      case 'curseLamp':
        return this.fitFraming(this.anchor(`curseLamp${i}`).add(new THREE.Vector3(0.26, 0, 0)), front, 0.7, 0.24, 30, aspect);
      case 'aiLamp':
        return this.fitFraming(this.anchor(`aiLamp${i}`).add(new THREE.Vector3(0.3, 0, 0)), front, 0.78, 0.24, 30, aspect);
      case 'specimen':
        return this.fitFraming(this.anchor('specimen'), front, 0.8, 0.8, 32, aspect);
      case 'timer':
        return this.fitFraming(this.anchor('timer'), front, 1.05, 0.62, 32, aspect);
      case 'desk':
        return this.fitFraming(this.deskPoint(0, 0.5, 0), desk, 3.0, 0.8, 34, aspect);
      case 'estop':
        return this.fitFraming(this.deskPoint(0, 0.55, 0.04), desk, 0.36, 0.36, 30, aspect);
      case 'off':
        return this.fitFraming(this.deskPoint(ROOM.at.curses, 0.55, 0.05), desk, 0.36, 0.36, 30, aspect);
      case 'levers':
        return this.fitFraming(this.deskPoint(ROOM.at.rods, 0.55, 0.05), desk, 1.4, 0.5, 30, aspect);
      case 'clipboard':
        return this.fitFraming(this.anchor('clipboard'), this.deskNormal().add(new THREE.Vector3(0, 0, 0.3)), 0.28, 0.36, 30, aspect);
    }
    return this.fitFraming(new THREE.Vector3(0, 1.75, 0.2), front, 4, 2, 36, aspect);
  }

  // ------------------------------------------------------------ update (pure in state)
  update(t: number, s: RoomState = {}) {
    // the reflections first (making the probe poses the room, so it comes before this state is applied)
    const env = s.roomEnv ? this.roomProbe() : this.envTex;
    if (env !== this.envShown) {
      for (const e of this.envMats) e.m.envMap = env;
      this.envShown = env;
    }
    this.last = s;
    const B = ROOM.board;
    // ---- lights
    const master = s.lights ?? 1;
    let sum = 0;
    const colLevels: number[] = new Array(10).fill(0);
    for (let i = 0; i < ROOM.tubes.length; i++) {
      const tb = ROOM.tubes[i];
      const v = s.tubes === undefined ? 1 : typeof s.tubes === 'number' ? s.tubes : typeof s.tubes === 'function' ? s.tubes(i, tb) : (s.tubes[i] ?? 1);
      const lv = clamp01(v) * master;
      const age = 0.88 + 0.12 * h2(i, 811);
      const tired = i === TIRED_TUBE ? 0.82 + 0.18 * Math.sin(t * 52 + Math.sin(t * 3.1) * 4) : 1;
      this.tubeMats[i].emissiveIntensity = lv * 2.2 * age * tired;
      this.ceilGlow.value[i].z = lv * age * tired;
      colLevels[tb.col] += lv / 2;
      sum += lv;
    }
    this.tubeMean = sum / ROOM.tubes.length;
    const fill = Math.max(0, s.fill ?? 1);
    for (let k = 0; k < this.areaLights.length; k++) this.areaLights[k].intensity = ((colLevels[k * 2] + colLevels[k * 2 + 1]) / 2) * LIGHT.area * fill;
    this.ceilGain.value = Math.max(0, s.ceilingGlow ?? 0) * CEIL_GLOW.gain;
    const pools = Math.max(0, s.pools ?? 0);
    for (let col = 0; col < this.poolLights.length; col++) this.poolLights[col].intensity = colLevels[col] * LIGHT.pool * pools;
    {
      const lit = sum / ROOM.tubes.length;
      this.key.intensity = lit * LIGHT.key * (0.35 + 0.65 * Math.min(1, s.fill ?? 1));
      // a small disc of positions across the shutter: soft penumbrae from a big source
      const a = h2(Math.floor(t * 2400), 7) * Math.PI * 2, r = 0.35 * Math.sqrt(h2(Math.floor(t * 2400), 8));
      this.key.position.set(0.4 + Math.cos(a) * r, 3.25, 2.9 + Math.sin(a) * r);
    }
    const avg = sum / ROOM.tubes.length;
    this.hemi.intensity = (0.02 + LIGHT.hemi * avg) * fill;
    const envK = (LIGHT.env * avg * (0.25 + 0.75 * fill) + 0.04 * clamp01(s.emergency ?? 0)) * (s.roomEnv ? PROBE.gain : 1);
    for (const e of this.envMats) e.m.envMapIntensity = e.base * envK;
    const alarm = Math.max(0, s.alarm ?? 0);
    for (const L of this.alarmLights) L.intensity = alarm * 6;
    for (const m of this.alarmMats) m.emissiveIntensity = alarm * 6;
    const em = clamp01(s.emergency ?? 0);
    this.emergencyLights.forEach((L, i) => (L.intensity = s.emergencyEach === undefined ? em * 3 : em * 3 * Math.max(0, per(s.emergencyEach, i, 1))));
    for (const m of this.emergencyMats) m.emissiveIntensity = em * 3;
    this.gaugeLamp.intensity = (s.gaugeLight ?? 1) * 1.6 * Math.max(avg, 0.15);

    // ---- generic meters and lamps
    for (let i = 0; i < this.meters.length; i++) {
      const me = this.meters[i];
      const idle = me.idle + 0.012 * Math.sin(t * (2.1 + (me.seed % 5) * 0.37) + me.seed);
      const v = clamp01(per(s.needles, i, idle * (s.needleGain ?? 1)));
      me.needle.rotation.z = (0.5 - v) * Math.PI * 0.55;
    }
    for (let i = 0; i < this.lamps.length; i++) {
      const L = this.lamps[i];
      const v = Math.max(0, per(s.lamps, i, L.idle * (s.lampGain ?? 1)));
      L.mat.emissiveIntensity = v * 3.2;
    }

    // ---- curse panels
    const rp = this.reactorPanel, ap = this.aiPanel;
    const rPow = s.reactor?.power ?? 1;
    rp.pilot.emissiveIntensity = rPow * 2;
    for (let k = 0; k < 4; k++) rp.lamps[k].mat.emissiveIntensity = Math.max(0, per(s.reactor?.lamps, k, 0)) * 4.5;
    rp.extra.forEach((m, k) => (m.emissiveIntensity = Math.max(clamp01(s.reactor?.extra ?? 0), clamp01((s.reactor?.extraPhrases ?? 0) - k)) * 1.6));
    const slide = smooth(s.ai?.slide ?? 0);
    ap.root.position.x = ROOM.aiOffX + (ROOM.at.cursesAI - ROOM.aiOffX) * slide;
    // a little swing on the rail as it brakes into place
    const vel = (s.ai?.slide ?? 0) > 0 && (s.ai?.slide ?? 0) < 1 ? 1 : 0;
    ap.root.rotation.z = vel * 0.0;
    const aPow = clamp01(s.ai?.power ?? 0);
    ap.pilot.emissiveIntensity = aPow * 2.5;
    for (let k = 0; k < 4; k++) {
      ap.lamps[k].mat.emissiveIntensity = Math.max(0, per(s.ai?.lamps, k, 0)) * 4.5;
      ap.worse[k].emissiveIntensity = clamp01(per(s.ai?.worse, k, 0)) * 2.4;
    }
    ap.extra.forEach((m, k) => (m.emissiveIntensity = Math.max(clamp01(s.ai?.extra ?? 0), clamp01((s.ai?.extraPhrases ?? 0) - k)) * 1.6));
    if (ap.stamp) {
      const st = clamp01(s.ai?.stamp ?? 0);
      (ap.stamp.material as THREE.MeshStandardMaterial).opacity = st > 0 ? Math.min(1, st * 3) : 0;
      const sc = 1 + 0.6 * (1 - smooth(st * 2.5));
      ap.stamp.scale.set(sc, sc, 1);
    }

    // ---- rods
    let nIn = 0;
    const n = this.rodPos.length;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const one = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const out = clamp01(per(s.rods?.out, i, this.rodDefault[i] ?? 0));
      if (out < 0.5) nIn++;
      const p = this.rodPos[i];
      // needle: IN points down (6 o'clock), OUT points up (12 o'clock), sweeping through 9 o'clock
      q.setFromAxisAngle(zAxis, Math.PI + out * -Math.PI);
      m4.compose(new THREE.Vector3(p.x, p.y, 0.017), q, one);
      this.rodNeedles.setMatrixAt(i, m4);
      // the dial's pilot: green when IN, dark when OUT
      col.setRGB(0.08 * (1 - out), 0.55 * (1 - out), 0.14 * (1 - out));
      this.rodLamps.setColorAt(i, col);
    }
    this.rodNeedles.instanceMatrix.needsUpdate = true;
    if (this.rodLamps.instanceColor) this.rodLamps.instanceColor.needsUpdate = true;
    const counter = s.rods?.counter ?? nIn;
    this.drawCounter(Math.round(counter * 100) / 100);
    const rule = clamp01(s.rods?.rule ?? 0);
    this.rulePlate.visible = rule > 0;
    this.rulePlate.scale.setScalar(Math.max(0.001, smooth(rule * 1.2)));
    this.ruleMat.emissiveIntensity = clamp01(s.rods?.ruleGlow ?? 0) * 1.4 + 0.05;

    // ---- levers
    for (let k = 0; k < this.levers.length; k++) this.levers[k].pivot.rotation.x = clamp01(per(s.levers, k, 0)) * 0.7;

    // ---- emergency stop
    this.estopGuard.rotation.x = -clamp01(s.estop?.guard ?? 0) * 1.9;
    this.estopCap.position.y = 0.02 - clamp01(s.estop?.press ?? 0) * 0.016;
    this.estopMat.emissiveIntensity = clamp01(s.estop?.lit ?? 0) * 2.5 + 0.05;

    // ---- OFF
    this.offLever.rotation.x = (-0.5 + clamp01(s.off ?? 0)) * 1.2;

    // ---- CRT
    this.crtMat.uniforms.uPower.value = clamp01(s.crt?.power ?? 1);
    this.crtMat.uniforms.uGain.value = s.crt?.gain ?? 1.6;
    this.crtMat.uniforms.uTime.value = t;
    this.crtMat.uniforms.uGlass.value = clamp01(s.crt?.glass ?? 0) * this.tubeMean;
    const gl = s.crt?.glassLamp;
    (this.crtMat.uniforms.uGlassLamp.value as THREE.Vector3).set(gl?.color[0] ?? 0, gl?.color[1] ?? 0, gl?.color[2] ?? 0);
    // the lamp's place in the tube face's frame (the face's centre is the room's (ROOM.at.crt, faceCY + 0.08, 0.04))
    if (gl) (this.crtMat.uniforms.uGlassLampAt.value as THREE.Vector3).set(gl.at[0] - ROOM.at.crt, gl.at[1] - (ROOM.faceCY + 0.08), gl.at[2] - 0.04);

    // ---- chart
    const pens = s.chart?.pens ?? [0.5, 0.5];
    for (let k = 0; k < this.pens.length; k++) {
      const u = clamp01(pens[k] ?? 0.5);
      this.pens[k].position.x = (u - 0.5) * ROOM.chart.w;
      this.pens[k].visible = k < pens.length;
      const ink = s.chart?.inks?.[k];
      if (ink && ink !== this.penInkShown[k]) {
        this.penInks[k].color.set(ink);
        this.penInkShown[k] = ink;
      }
    }
    this.chartLamp.emissiveIntensity = clamp01(s.chart?.light ?? 0.15) * 0.6;
    // lux at the pens' row, whatever the distance (decay CHART_KEY.decay)
    this.chartKey.intensity = Math.max(0, s.chart?.key ?? 0) * Math.pow(this.chartKeyAt, CHART_KEY.decay);
    // the twin's empty plate: primed and marked only while no twin is bolted on
    this.aiGaugeBay.visible = this.slots.gaugeAI.children.length === 0;

    // ---- annunciator band, clock, chairs
    {
      const n = this.annIdle.length;
      const col = new THREE.Color();
      const amber = new THREE.Color(PC.amber), red = new THREE.Color(PC.red), white = new THREE.Color('#FFF6E0');
      for (let i = 0; i < n; i++) {
        let v = per(s.annunciator, i, this.annIdle[i]) * Math.min(1, avg * 1.2 + 0.2);
        if (alarm > 0 && this.annRed[i]) {
          const ph = Math.sin(t * (5 + 3 * h2(i, 503)) + h2(i, 504) * 6) > 0 ? 1 : 0.15;
          v = Math.max(v, alarm * ph);
        }
        const base = this.annRed[i] && alarm > 0 ? red : this.annIdle[i] ? amber : white;
        col.copy(base).multiplyScalar(Math.max(0, v) * 1.6);
        this.annGlow.setColorAt(i, col);
      }
      if (this.annGlow.instanceColor) this.annGlow.instanceColor.needsUpdate = true;
      const hours = s.clock ?? 1 + 20 / 60 + 55 / 3600 + t / 3600;
      const sec = (hours * 3600) % 60;
      const min = (hours * 60) % 60;
      this.clockHands[0].rotation.z = -((hours % 12) / 12) * Math.PI * 2;
      this.clockHands[1].rotation.z = -(min / 60) * Math.PI * 2;
      // the seconds hand steps once a second with a small bounce
      const stepU = sec - Math.floor(sec);
      const step = Math.floor(sec) + Math.min(1, stepU / 0.08) + (stepU > 0.08 ? 0.04 * Math.exp(-(stepU - 0.08) * 30) * Math.sin((stepU - 0.08) * 90) : 0);
      this.clockHands[2].rotation.z = -(step / 60) * Math.PI * 2;
      this.chairs.visible = (s.chairs ?? 1) > 0.5;
      // the letters' own tone while unlit (curseSignLetters); once the sign strikes, its light carries them
      const signDark = (s.curseSignLetters ?? 1) < 0.5 && (s.curseSign ?? 0) <= 0;
      this.signMat.map = signDark ? this.signMapDark : this.signMapPale;
      this.signMat.emissiveIntensity = clamp01(s.curseSign ?? 0) * 2.2 + (signDark ? 0 : 0.04);
    }

    // ---- LAMP_SPILL: every lamp's light on the paint round it (after all the lamp lists above have set their lenses)
    for (const sp of this.spills) {
      const o = sp.lens.emissiveIntensity * LAMP_SPILL.gain;
      sp.mat.opacity = o;
      sp.mesh.visible = o > 0.003;
    }

    // ---- specimen shutter
    const sh = clamp01(s.specimen ?? 0);
    this.shutter.position.y = ROOM.faceCY + sh * ROOM.specimenSlot.h;
    this.shutter.visible = sh < 0.999;
    void B;
  }
}
