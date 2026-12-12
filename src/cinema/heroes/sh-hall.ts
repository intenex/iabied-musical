import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Cinema } from '../cinema.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { fitText, drawFitted } from '../kit/fit.ts';
import { SH } from '../songs/sixteen/palette.ts';
import { SHARED } from '../songs/sixteen/copy.ts';
import { filmLook } from '../songs/sixteen/look.ts';
import { Trails } from './sh-trails.ts';
import { TripodCam } from './sh-hall-tripod.ts';
import { HALL_NIGHT, NIGHT_GLSL, NightFittings, nightOn, nightUniforms, streamsLit, type NightState } from './sh-hall-night.ts';

/**
 * THE HALL: Galvanic's GPU hall at night, the main set of No. 10 "Sixteen
 * Hours" (builder A owns it; most sections stand in it). A real 3D world at
 * human scale (metres): aisles of racks to the horizon under a long skylight,
 * 200,000 GPU status LEDs (one per GPU), the dark control room behind a glass
 * wall at the near end (builder B's printer and panel live in it), the tripod
 * camera with its shutter open all night, the star clock through the
 * skylight, and the darkroom door. Everything is a pure function of the
 * parameters you pass each sub-frame.
 *
 * ---------------------------------------------------------------- WORLD (metres, y up)
 *   The floor is y = 0. The hall runs from the control room's glass wall (z = 0) toward −z: five blocks of
 *   25 racks along z (z ≈ −4 … −113.6), with 2.4 m cross aisles between blocks, and the back wall at z = −117.
 *   The MAIN AISLE runs down x = 0 (4 m wide, x −2 … 2): the tripod stands in it. Ten rows of racks each
 *   side (x ±2 … ±27.2), alternating cold aisles (1.8 m, rack fronts face each other, LEDs visible) and hot
 *   aisles (1.2 m, rack backs). Side walls at x = ±30. The roof is y = 9 with a skylight strip over the main
 *   aisle (x −3 … 3). The control room is the box z 0 … 7, x −7 … 7, floor y = 0, ceiling 3.2, behind the
 *   glass wall (window x −6 … 6, y 0.9 … 2.9). The darkroom door is in the front wall at x = −12.
 *   A rack is 0.8 m wide (along z), 1.2 m deep (x) and 2.4 m tall: 10 servers × 8 GPUs = 80 GPUs, each
 *   with a status LED on the front; 2,500 racks = 200,000 GPUs.
 *   HALL.slots: every named place (see below). HALL.cams: named framings (shoot with hallCam). Place your
 *   things at the slots; ask the director (who asks A) to move one.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { ShHall, HALL, hallCam, rackAt, railAt, gradeExposure, gradeLog } from '../../../heroes/sh-hall.ts';
 *   const hall = await ShHall.create(ctx.cin, {
 *     reflect?: true,                      // the half-mirror floor (a real Reflector at half resolution)
 *     fieldGlsl?: string,                  // your own GPU-field colouring (below)
 *     fieldUniforms?: Record<string, IUniform>,
 *   });
 *   ctx.group.add(hall.group);
 *   // every sub-frame, AFTER cin.shot(...):
 *   hall.update(cin, {
 *     t,                                   // song time (sub.t)
 *     field?: {                            // THE GPU FIELD (200,000 LEDs). Every value 0..1 unless noted
 *       standby?: number,                  //   the sparse red standby LEDs before the run (intro). 0
 *       run?: number,                      //   Sable thinking: every LED flickers Cherenkov blue. 0
 *       task?: number, spare?: number,     //   level multipliers for the two groups (1, 1): the task cluster
 *                                          //   (12,854 GPUs near the tripod) and the spare field (187,146)
 *       taskGold?: number,                 //   the task cluster's colour toward gold-white (pre1). 0
 *       violet?: number,                   //   every LED's blue slides toward violet (after hour one). 0
 *       seeds?: number,                    //   a sparse amber fraction (the seeds, bridge on). 0
 *       wave?: { center: Vector3Like, radius: number, width?: number, glow?: number },  // only LEDs inside the
 *                                          //   radius are on (a flare spreading from a point; width = soft edge, 3 m;
 *                                          //   glow = extra brightness of the LEDs at the moving front, 0)
 *       breath?: number, kick?: number,    //   breathe with the beat: level × (1 + breath × kick); pass
 *                                          //   kick = ctx.clock.audio.kickP(t)
 *       flash?: number,                    //   a white flare over everything (the shutter's click). 0
 *       gain?: number,                     //   overall (1)
 *       size?: number,                     //   LED size multiplier (1)
 *     },
 *     banks?: number | number[] | ((i: number, n: number) => number),
 *                                          // THE OVERHEAD LIGHTS: 10 banks along the hall (0 = nearest the
 *                                          //   control room … 9 = the far end), each 0..1. 0
 *     haze?: number,                       // aisle haze density (1)
 *     dawn?: number,                       // 0 night .. 1 sunrise through the skylight (the sky pales, the
 *                                          //   stars fade, warm light falls down the main aisle). 0
 *     dawnFill?: number,                   // the dawn's hemisphere and sun lights x this (1; the outro's desk 0.3)
 *     stars?: { hour: number, open?: boolean, gain?: number },  // THE STAR CLOCK: arcs of 15° per night hour
 *                                          //   (pass nightHour(clock, t)); open = false draws stars as points
 *                                          //   (the shutter is closed, before "Begin."); default hour 0, open true
 *     room?: { light?: number, green?: number, door?: number, fill?: number },  // the control room: ceiling light 0..1 (1),
 *                                          //   the panel's green glow on the room (1), door swing 0 shut .. 1 open,
 *                                          //   fill = the troffer's even point light as a share of `light` (1; a
 *                                          //   section that brings its own shaped key from the troffer lowers it)
 *     tripod?: { wind?: number (the timer key's turn), shutter?: number, timer?: string, limit?: number, press?: number, flash?: number, visible?: boolean },
 *                                          // THE TRIPOD CAMERA: shutter 0 closed .. 1 open; timer = the dial's
 *                                          //   readout ('16:00:00' or runClock(...)); limit = the red set index on
 *                                          //   the 16-hour dial, in hours (16); hand = the run hand (hours; default
 *                                          //   the readout's); press 0..1 the cable
 *                                          //   release's plunger; flash 0..1 a white pop at the lens
 *     darkroom?: { lamp?: number },        // the red IN USE lamp over the darkroom door (1)
 *     floor?: { reflect?: number },        // mirror strength (0.55)
 *     roomFloor?: { sheen: number, lift: number },  // the control room's floor as worn vinyl (round 8, No. 10's O2 only):
 *                                          //   sheen 0..1 (roughness 0.9 -> 0.45, so a practical pools in it),
 *                                          //   lift 0..1 (the colour a little lighter); absent = as it always was
 *     night?: { work?, green?, sky?, dust?, dustKey? },  // THE HALL'S NIGHT FITTINGS (sh-hall-night.ts HALL_NIGHT):
 *                                          //   the work light at the first cross aisle (1), the green window's light
 *                                          //   on the hall (1), the skylight on the racks (1), dust in the warm key's
 *                                          //   beam (0; pass 1 on the shots where the key is on the plate camera)
 *   });
 *   hall.anchor(name) -> world point for HUD callouts / look-at targets: 'tripod' | 'lens' | 'timer' | 'glass' |
 *     'printer' | 'panel' | 'door' | 'skylight' | 'pole' | 'darkroom' | 'task' | 'horizon'
 *   hall.room (Group): the control room (it never moves). Put B's printer (ShLog.group) at HALL.slots.printer
 *     with rotation.y = printerYaw, and its panel (log.panel.group) at HALL.slots.panel with rotation.y = panelYaw.
 *   hall.gpu(i, out?) -> world position of GPU i's LED (0..199,999); hall.isTask(i) -> boolean
 *   hall.taskCount (12,854), hall.spareCount (187,146)
 *   rackAt(side, row, block, j) -> { pos (front-face centre at y = 1.2), normal (out of the front), yaw, z }
 *     side ±1 (x sign), row 0..9 (0 = beside the main aisle), block 0..4 (0 = nearest the glass), j 0..24
 *   railAt(rack, server) -> { a, b } the server's 8-LED rail endpoints (server 0 = bottom .. 9 = top)
 *   hallCam(cin, name, o?) shoot a named framing (HALL.cams; aspect-aware). o: { dolly?, lift?, fov?, aperture?, focus? }
 *   gradeExposure(cin, o?)  THE EXPOSURE's grade (real grain, red halation around every light, teal shadows,
 *                           warm highlights: colour film pushed through a long exposure)
 *                           o.toe: the film curve's toe lift (HALL_NIGHT.toe; pass 0 for deep blacks)
 *   gradeLog(cin, o?)       THE LOG's grade (cleaner, cooler, flatter)
 *
 *   Your own GPU colouring: fieldGlsl defines
 *     vec3 fieldColor(vec3 p, float id, float grp, float seed, float t, vec3 c)
 *   where p = LED world position, id = GPU index 0..199999, grp = 1 task / 0 spare, seed = 0..1 per GPU,
 *   t = song time, c = the preset colour (HDR, linear); return the colour you want. Declare any uniforms you
 *   pass in fieldUniforms inside the string.
 */

// ---------------------------------------------------------------- layout (the layout authority: builder A)
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const RACK = { w: 0.8, d: 1.2, h: 2.4, servers: 10, gpus: 8, serverY0: 0.3, serverPitch: 0.19 };
const ROWS = 10;
const BLOCKS = 5;
const PER_BLOCK = 25;
const CROSS = 2.4;
const Z0 = -4.0;
const BLOCK_LEN = PER_BLOCK * RACK.w + CROSS;
/** x of row k's centre (side +1) and whether its front faces the main aisle (toward x = 0) */
const rowX = (k: number) => 2.6 + Math.floor(k / 2) * 5.4 + (k % 2) * 2.4;
const rowFacesIn = (k: number) => k % 2 === 0;
const rackZ = (b: number, j: number) => Z0 - (b * BLOCK_LEN + (j + 0.5) * RACK.w);

export const HALL = {
  floorY: 0,
  roofY: 9,
  rack: RACK,
  rows: ROWS,
  blocks: BLOCKS,
  perBlock: PER_BLOCK,
  gpus: 200000,
  task: 12854,
  spare: 187146,
  extent: { x0: -30, x1: 30, z0: -117, z1: 0 },
  mainAisle: { x0: -2, x1: 2 },
  skylight: { x0: -3, x1: 3, z0: -113.6, z1: -4, y: 9 },
  /** the control room box */
  room: { x0: -7, x1: 7, z0: 0, z1: 7, y1: 3.2, window: { x0: -6, x1: 6, y0: 0.9, y1: 2.9 } },
  /** the celestial pole (unit direction): north is down the hall (−z), 38° up */
  pole: V3(0, Math.sin((38 * Math.PI) / 180), -Math.cos((38 * Math.PI) / 180)),
  slots: {
    /** the tripod's feet centre on the floor, and the way its lens looks (yaw 0 = down the hall, −z) */
    tripod: V3(0, 0, -11),
    tripodYaw: 0,
    /** the lens centre (where the shutter is) */
    lens: V3(0, 1.52, -11.265),
    /** the task cluster's centre (the 12,854 GPUs nearest this point are the math) */
    task: V3(0, 1.2, -19),
    /** the control-room glass: centre of the window, its normal points into the hall (−z) */
    glass: V3(0, 1.9, 0),
    /** B's printer: its steel stand's centre ON THE FLOOR (ShLog's origin) and heading. The front faces +z (the
     *  operator, inside the room); the paper rises, curls over and falls behind it (−z) onto the fan-fold stack,
     *  between the printer and the glass, so from the hall you see the stack grow against the window */
    printer: V3(1.8, 0, 1.75),
    printerYaw: 0,
    /** a long desk under the left half of the window (phones, a monitor, the run binder): top centre and size */
    bench: { pos: V3(-3.4, 0.76, 0.75), w: 4.6, d: 0.85 },
    /** B's annunciator panel: ShPanel's origin (the tile face's centre) on the room's back wall, facing the glass;
     *  the cabinet (0.12 m deep) sits flush on the wall. Rotate the panel group by panelYaw */
    panel: V3(0.6, 1.75, 6.87),
    panelYaw: Math.PI,
    panelSize: { w: 4.4, h: 1.6 },
    /** where the fan-fold stack lands (floor), for cameras */
    stack: V3(1.8, 0, 1.15),
    /** the room's door (back wall, hinge side x = −5.4); ghosts leave through it toward +z */
    door: { pos: V3(-4.95, 0, 7), w: 0.9, h: 2.1 },
    /** a walk from the bench to the door (ghost paths) */
    exitPath: [V3(0.4, 0, 2.6), V3(-2.0, 0, 3.9), V3(-4.95, 0, 6.6), V3(-4.95, 0, 8.4)],
    /** the darkroom door in the front wall (facing the hall), its sign and lamp; E's room may sit behind it (z > 0) */
    darkroom: { pos: V3(-12, 0, -0.02), w: 1.0, h: 2.1 },
    /** the main aisle's centre line at floor level, near and far */
    aisleNear: V3(0, 0, -4),
    aisleFar: V3(0, 0, -113),
    /** a cold aisle (between rows 1 and 2, side +1): its centre line x and a point in block 0 */
    coldAisleX: 6.5,
    /** the skylight's centre (roof height) */
    skylight: V3(0, 9, -40),
  },
  /** named framings: pos, target, vertical fov; l = 16:9, p = 9:16 */
  cams: {
    /** down the main aisle from behind the tripod: the camera, the aisle, the horizon */
    aisle: { l: { pos: V3(0.9, 1.75, -7.2), tgt: V3(0, 1.5, -40), fov: 38 }, p: { pos: V3(0.7, 1.7, -6.6), tgt: V3(0, 2.0, -40), fov: 62 } },
    /** close on the tripod camera's lens and shutter, three-quarter front */
    tripod: { l: { pos: V3(0.75, 1.6, -12.4), tgt: V3(0, 1.45, -11.1), fov: 30 }, p: { pos: V3(0.6, 1.6, -12.6), tgt: V3(0, 1.4, -11.1), fov: 48 } },
    /** the timer dial on the tripod leg */
    timer: { l: { pos: V3(0.62, 1.2, -11.55), tgt: V3(0.2, 1.08, -11.1), fov: 26 }, p: { pos: V3(0.6, 1.2, -11.7), tgt: V3(0.2, 1.06, -11.1), fov: 40 } },
    /** high over the aisles toward the horizon (the crane) */
    crane: { l: { pos: V3(-6, 7.8, -6), tgt: V3(2, 1.5, -60), fov: 42 }, p: { pos: V3(-5, 7.8, -5), tgt: V3(1, 1.0, -50), fov: 66 } },
    /** from the hall looking back at the control-room glass (the green room behind it) */
    glass: { l: { pos: V3(1.5, 1.7, -9), tgt: V3(0, 1.8, 0.5), fov: 34 }, p: { pos: V3(1.2, 1.7, -10), tgt: V3(0, 1.9, 0.5), fov: 56 } },
    /** inside the control room looking out through the glass at the hall */
    inside: { l: { pos: V3(-1.4, 1.5, 5.2), tgt: V3(0.5, 1.4, -6), fov: 40 }, p: { pos: V3(-1.0, 1.5, 5.6), tgt: V3(0.3, 1.5, -6), fov: 62 } },
    /** up through the skylight at the star clock */
    skylight: { l: { pos: V3(0, 1.6, -14), tgt: V3(0, 9.4, -26), fov: 50 }, p: { pos: V3(0, 1.6, -14), tgt: V3(0, 9.4, -24), fov: 72 } },
    /** low across the floor's reflections down a cold aisle */
    floor: { l: { pos: V3(6.5, 0.35, -5), tgt: V3(6.5, 0.6, -30), fov: 36 }, p: { pos: V3(6.5, 0.4, -5), tgt: V3(6.5, 0.9, -30), fov: 58 } },
    /** the darkroom door */
    darkroom: { l: { pos: V3(-10.2, 1.6, -4.5), tgt: V3(-12, 1.4, 0), fov: 36 }, p: { pos: V3(-10.4, 1.6, -5.2), tgt: V3(-12, 1.5, 0), fov: 56 } },
    /** macro along one LED rail (row 0, side +1, block 0): pair with railAt() for exact points */
    rail: { l: { pos: V3(1.55, 1.25, -9.0), tgt: V3(2.0, 1.2, -12.0), fov: 28 }, p: { pos: V3(1.5, 1.25, -9.0), tgt: V3(2.0, 1.2, -12.0), fov: 44 } },
  },
};
export type HallCamName = keyof typeof HALL.cams;

/** a rack's front face (see the API) */
export function rackAt(side: number, row: number, block: number, j: number) {
  const s = side < 0 ? -1 : 1;
  const x = s * rowX(row);
  const inward = rowFacesIn(row);
  const nx = (inward ? -1 : 1) * s;
  const z = rackZ(block, j);
  return { pos: V3(x + nx * RACK.d * 0.5, 1.2, z), normal: V3(nx, 0, 0), yaw: nx > 0 ? Math.PI / 2 : -Math.PI / 2, z, x };
}
/** a server's LED rail on a rack's front face: 8 LEDs from a to b (along z) */
export function railAt(rack: ReturnType<typeof rackAt>, server: number) {
  const y = RACK.serverY0 + server * RACK.serverPitch + 0.06;
  const x = rack.pos.x + rack.normal.x * 0.012;
  return { a: V3(x, y, rack.z + 0.31), b: V3(x, y, rack.z - 0.31), y };
}

export interface HallField {
  standby?: number;
  run?: number;
  task?: number;
  spare?: number;
  taskGold?: number;
  violet?: number;
  seeds?: number;
  wave?: { center: THREE.Vector3Like; radius: number; width?: number; glow?: number };
  breath?: number;
  kick?: number;
  flash?: number;
  gain?: number;
  size?: number;
}
export interface HallState {
  t: number;
  field?: HallField;
  banks?: number | number[] | ((i: number, n: number) => number);
  haze?: number;
  dawn?: number;
  /** the dawn's real lights (hemisphere and the skylight's sun) x this (1); the outro's desk (O3/O4) sits under the
   *  control room's ceiling, where they'd light the bench evenly */
  dawnFill?: number;
  stars?: { hour: number; open?: boolean; gain?: number };
  room?: { light?: number; green?: number; door?: number; fill?: number };
  tripod?: { release?: boolean; wind?: number; shutter?: number; timer?: string; limit?: number; hand?: number; press?: number; flash?: number; visible?: boolean };
  darkroom?: { lamp?: number };
  /** the hall's night fittings (sh-hall-night.ts): per-shot multipliers, and dust in the key's beam */
  night?: NightState;
  floor?: { reflect?: number };
  roomFloor?: { sheen: number; lift: number };
  /** THE STREAMS: Sable's thinking as light trails through the racks (see HallStreams) */
  streams?: HallStreams;
}
export interface HallOpts {
  reflect?: boolean;
  /** how many stream trails (2400); 0 = none */
  streams?: number;
  fieldGlsl?: string;
  fieldUniforms?: Record<string, THREE.IUniform>;
}

const N_BANKS = 10;
const HALL_ROOF = 9;
const lin = (h: string) => new THREE.Color(h);

// ---------------------------------------------------------------- shared GLSL: banks, haze, LED spill
const HALL_GLSL = /* glsl */ `
  uniform float uBanks[${N_BANKS}];
  uniform float uHaze, uDawn, uSpill, uT;
  uniform vec3 uSpillCol;
  float bankAt(float z){
    float f = clamp((-z - 2.0) / 11.4, 0.0, ${N_BANKS - 1}.0);
    int i = int(floor(f)); float u = f - floor(f);
    float a = 0.0, b = 0.0;
    for (int k = 0; k < ${N_BANKS}; k++) { if (k == i) a = uBanks[k]; if (k == i + 1) b = uBanks[k]; }
    if (i >= ${N_BANKS - 1}) b = a;
    return mix(a, b, smoothstep(0.0, 1.0, u));
  }
  vec3 hazeCol(){
    vec3 night = vec3(0.003, 0.008, 0.011);
    vec3 led = uSpillCol * 0.008 * uSpill;
    vec3 dawn = mix(vec3(0.07, 0.09, 0.12), vec3(0.13, 0.11, 0.09), uDawn) * uDawn;
    return night + led + dawn + vec3(0.05, 0.058, 0.064) * bankAt(-30.0);
  }
  vec3 applyHaze(vec3 c, vec3 w){
    float d = length(w - cameraPosition);
    float f = 1.0 - exp(-d * 0.016 * uHaze);
    return mix(c, hazeCol(), f);
  }
  // distance (m) from p to the nearest rack front facing a cold aisle (or the main aisle), and whether p is
  // in cold-aisle air (fronts on both sides) or hot-aisle air
  float ledGlow(vec3 p){
    float ax = abs(p.x) - 2.0;
    float inZ = step(-113.6, p.z) * step(p.z, -4.0);
    // within a block (cross aisles have no racks)
    float bz = mod(-p.z - 4.0, ${BLOCK_LEN.toFixed(2)});
    inZ *= smoothstep(${(PER_BLOCK * RACK.w + 0.6).toFixed(2)}, ${(PER_BLOCK * RACK.w - 0.4).toFixed(2)}, bz) * smoothstep(-0.6, 0.4, bz);
    float d;
    if (ax < 0.0) d = -ax; // the main aisle: fronts at |x| = 2 on both sides
    else { float q = mod(ax, 5.4); d = q > 3.6 ? min(q - 3.6, 5.4 - q) : 9.0; }
    float band = smoothstep(0.1, 0.4, p.y) * (1.0 - smoothstep(2.1, 2.9, p.y));
    float g = exp(-d * 1.8) * 0.85 + exp(-d * 0.5) * 0.15;
    return g * band * inZ;
  }
  float fixtureCone(vec3 p){
    float ax = abs(p.x);
    float dxa = ax < 3.0 ? ax : abs(mod(ax - 6.5 + 2.7, 5.4) - 2.7);
    float below = 6.4 - p.y;
    if (below < 0.0) return exp(-dxa * dxa * 18.0) * exp(below * 6.0) * 0.6;
    float w = 0.25 + below * 0.42;
    return exp(-dxa * dxa / (w * w)) * (1.2 / (1.0 + below * 0.45));
  }
  ${NIGHT_GLSL}
`;

const hallUniforms = () => ({
  uBanks: { value: new Array(N_BANKS).fill(0) },
  uHaze: { value: 1 },
  uDawn: { value: 0 },
  uSpill: { value: 0 },
  uSpillCol: { value: lin(SH.cherenkov) },
  uT: { value: 0 },
  ...nightUniforms(),
});
type HallUniforms = ReturnType<typeof hallUniforms>;

// ---------------------------------------------------------------- racks
const RACK_VERT = /* glsl */ `
  attribute vec4 aRack; // side, row, block, facesIn
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec4 vRack;
  void main(){
    vL = position; vN = normal; vRack = aRack;
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RACK_FRAG = /* glsl */ `
  ${NOISE}
  ${HALL_GLSL}
  uniform vec3 uSteel;
  varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec4 vRack;
  float aaStep(float e, float x){ float w = fwidth(x) * 0.75 + 1e-5; return smoothstep(e - w, e + w, x); }
  void main(){
    vec3 N = normalize(vN);
    // local: x depth (front +0.6), y 0..2.4, z width −0.4..0.4
    vec3 col = uSteel;
    float face = 0.0; // 1 front, −1 back
    if (N.x > 0.5) face = 1.0; else if (N.x < -0.5) face = -1.0;
    vec3 emisC = vec3(0.0);
    float y = vL.y, z = vL.z;
    float rackSeed = hash12(vec2(vRack.y * 31.0 + vRack.x * 7.0, floor(vW.z / 0.8)));
    if (abs(face) > 0.5) {
      // the door: a frame, a perforated field, a handle
      float fx = min(z + 0.4, 0.4 - z), fy = min(y, 2.4 - y);
      float frame = 1.0 - aaStep(0.04, min(fx, fy));
      // hex perforation: holes reveal the dark servers behind
      vec2 q = vec2(z, y) / 0.011;
      vec2 r = vec2(1.0, 1.732);
      vec2 h = r * 0.5;
      vec2 a = mod(q, r) - h; vec2 b = mod(q - h, r) - h;
      vec2 g = dot(a, a) < dot(b, b) ? a : b;
      float hole = 1.0 - smoothstep(0.30, 0.42, length(g));
      float fw = fwidth(q.x);
      hole = mix(hole, 0.45, clamp(fw * 1.2 - 0.2, 0.0, 1.0)); // fade to its average when small (no moiré)
      // the servers behind: 10 slabs with dark gaps; a faint blue from their own LEDs
      float sy = (y - 0.3) / 0.19;
      float slab = step(0.0, sy) * step(sy, 10.0) * smoothstep(0.03, 0.12, fract(sy)) * smoothstep(0.97, 0.88, fract(sy));
      vec3 inside = vec3(0.006, 0.007, 0.009) * (0.6 + 0.6 * slab);
      emisC = uSpillCol * uSpill * 0.018 * slab * step(0.5, face) * hole * (1.0 - frame) * (0.6 + 0.8 * vnoise(vec3(vW.z * 4.0, y * 6.0, uT * 3.0)));
      col = mix(uSteel * 1.05, inside, hole * (1.0 - frame));
      // the handle: a vertical bar near the hinge-free edge
      float hz = abs(z - 0.33), hy = abs(y - 1.25);
      float handle = (1.0 - aaStep(0.012, hz)) * (1.0 - aaStep(0.16, hy));
      col = mix(col, uSteel * 2.2, handle);
      // a small label plate at the top
      float lab = (1.0 - aaStep(0.09, abs(z))) * (1.0 - aaStep(0.018, abs(y - 2.29)));
      col = mix(col, vec3(0.16, 0.17, 0.17), lab);
      if (face < 0.0) col *= 0.75;
    } else if (N.y > 0.5) {
      // the rack top: dark steel with a vented grille and a cable cut-out, darker than the doors
      vec2 tq = vec2(vL.x, vL.z);
      float grille = smoothstep(0.35, 0.5, abs(fract(tq.x / 0.02) - 0.5) * 2.0) * step(abs(tq.x), 0.45) * step(abs(tq.y), 0.3);
      float cut = step(abs(tq.x + 0.42), 0.08) * step(abs(tq.y), 0.25);
      col = uSteel * (0.4 - 0.18 * grille) * (1.0 - 0.8 * cut);
    } else {
      // side panels (seen at the row ends): brushed steel, a vertical seam, a cable-tray cut-out at the top, a
      // perforated vent strip, a row label plate, bolt heads
      float u = vL.x; // across the side (−0.6 back .. +0.6 front)
      col = uSteel * (0.85 + 0.15 * vnoise(vec3(u * 3.0, y * 40.0, 1.0)));
      float seam = 1.0 - aaStep(0.006, abs(u));
      col *= 1.0 - 0.5 * seam;
      vec2 vq = vec2(u - 0.38, y - 1.2) / 0.012;
      vec2 vf = fract(vq) - 0.5;
      float vent = step(abs(u - 0.38), 0.08) * step(abs(y - 1.2), 0.9) * (1.0 - smoothstep(0.25, 0.35, length(vf)));
      col = mix(col, vec3(0.004), vent * 0.8);
      float plate = step(abs(u + 0.25), 0.16) * step(abs(y - 2.05), 0.07);
      col = mix(col, vec3(0.55, 0.56, 0.52) * (0.8 + 0.2 * step(0.5, fract(u * 30.0))), plate);
      float bolt = (1.0 - smoothstep(0.008, 0.012, length(vec2(abs(u) - 0.55, mod(y, 0.6) - 0.3))));
      col += vec3(0.08) * bolt;
    }
    col *= 0.92 + 0.16 * rackSeed;
    // light: the banks overhead (cool fluorescent), the LEDs' own spill on the fronts, dawn from the skylight
    float bank = bankAt(vW.z);
    vec3 V = normalize(cameraPosition - vW);
    vec3 Nw = normalize(vec3(N.x * (vRack.w > 0.5 ? -vRack.x : vRack.x), N.y, N.z));
    float top = max(0.0, Nw.y);
    float diffuse = 0.18 + 0.82 * (0.35 + 0.65 * top) * smoothstep(0.0, 2.4, y + 0.6);
    vec3 fluor = vec3(0.9, 0.95, 1.0) * bank * diffuse * 3.6;
    float spillF = (face > 0.5 ? 1.0 : 0.25) * uSpill;
    vec3 spill = uSpillCol * spillF * 0.12 * (0.6 + 0.4 * sin(vW.z * 1.3 + uT * 2.0 + y * 3.0) * 0.5 + 0.2);
    float mainAisle = 1.0 - smoothstep(3.5, 9.0, abs(vW.x));
    // dawn falls from the skylight: it lights tops strongly, the fronts only a little (keeps the racks' shading)
    vec3 dawn = mix(vec3(0.55, 0.7, 1.0), vec3(1.0, 0.82, 0.62), uDawn) * uDawn * (0.25 + 0.75 * mainAisle) * (0.4 + 0.6 * smoothstep(0.0, 2.4, y)) * (0.3 + 0.9 * top) * 0.8;
    vec3 H = normalize(V + vec3(0.0, 1.0, 0.0));
    float sp = pow(max(dot(Nw, H), 0.0), 40.0) * bank * 0.25;
    // the hall's night fittings (sh-hall-night.ts): the work light, the green window, the skylight on tops and upper doors
    vec3 nightE = nightLight(vW, Nw, ${HALL_NIGHT.work.racks.toFixed(2)}, ${HALL_NIGHT.green.racks.toFixed(2)}) + uSkyAmb * vec3(0.55, 0.68, 0.9) * 0.5 * (0.2 + 0.8 * top) * (0.35 + 0.65 * mainAisle) * smoothstep(0.4, 2.4, y) + uStreamWash * (0.3 + 0.7 * mainAisle) * smoothstep(0.05, 0.7, y);
    vec3 c = col * (fluor + spill + dawn + nightE + vec3(0.006, 0.012, 0.016)) + sp * vec3(0.8, 0.9, 1.0) + emisC;
    c = applyHaze(c, vW);
    gl_FragColor = vec4(c, 1.0);
  }`;

// ---------------------------------------------------------------- the GPU field (points)
const FIELD_VERT = (custom: string) => /* glsl */ `
  ${NOISE}
  attribute vec4 aG;   // id, grp (1 task), seed, facing x sign (the LED faces ±x)
  uniform float uT, uStandby, uRun, uTask, uSpare, uTaskGold, uViolet, uSeeds, uBreath, uKick, uFlash, uGain, uSize;
  uniform vec4 uWave; uniform float uWaveW, uWaveGlow;
  uniform float uPxH, uFocus, uCoC;
  uniform vec3 uBlue, uCore, uRed, uGold, uVio, uAmber;
  varying vec3 vC; varying float vSoft;
  ${custom || 'vec3 fieldColor(vec3 p, float id, float grp, float seed, float t, vec3 c){ return c; }'}
  void main(){
    float id = aG.x, grp = aG.y, seed = aG.z;
    vec4 w = modelMatrix * vec4(position, 1.0);
    // standby: a sparse few red LEDs, steady, a slow blink on some
    float sb = step(fract(seed * 7.13), 0.11) * (0.7 + 0.3 * step(0.5, fract(uT * 0.4 + seed * 13.0)));
    vec3 c = uRed * sb * uStandby * 4.0;
    // running: every LED flickers with its own rhythm (activity), Cherenkov blue with a hot core
    float act = 0.35 + 0.65 * vnoise(vec3(uT * (2.5 + 6.0 * seed), seed * 91.0, id * 0.0007));
    act *= 0.8 + 0.4 * step(0.985, fract(seed * 53.0 + floor(uT * 9.0) * 0.137));
    float lvl = uRun * mix(uSpare, uTask, grp);
    if (uWave.w > 0.0) {
      float wd = length(w.xyz - uWave.xyz);
      lvl *= 1.0 - smoothstep(uWave.w - uWaveW, uWave.w, wd);
      // the wave front flares: every LED blazes as the front passes, then settles
      float fr = (wd - (uWave.w - uWaveW * 0.5)) / uWaveW;
      lvl += uRun * uWaveGlow * exp(-fr * fr * 2.0) * step(wd, uWave.w);
    }
    lvl *= 1.0 + uBreath * uKick;
    vec3 blue = mix(uBlue, uVio, uViolet);
    vec3 run = mix(blue, uCore, 0.18 + 0.3 * act) * act * 3.0;
    run = mix(run, mix(uGold, vec3(1.0, 0.97, 0.9), 0.5) * (1.2 + act), uTaskGold * grp);
    run = mix(run, uAmber * 1.4 * act, uSeeds * step(fract(seed * 19.7), 0.03));
    c += run * lvl;
    c += vec3(1.0) * uFlash * 2.0;
    c = fieldColor(w.xyz, id, grp, seed, uT, c) * uGain;
    // the LED faces ±x: from behind the rack you don't see it
    vec3 V = normalize(cameraPosition - w.xyz);
    float facing = smoothstep(-0.05, 0.25, V.x * aG.w);
    c *= facing;
    vec4 mv = viewMatrix * w;
    gl_Position = projectionMatrix * mv;
    float z = max(0.05, -mv.z);
    // a 5 mm LED: its own size on screen, never under 1 px; defocus grows it into a disc (energy conserving)
    float core = uSize * 0.006 * uPxH * projectionMatrix[1][1] * 0.5 / z;
    float coc = uCoC * abs(1.0 / z - 1.0 / uFocus) * 0.7;
    float size = max(max(core, 1.2), coc);
    gl_PointSize = clamp(size, 1.0, 64.0);
    float energy = max(core, 1.2) / size;
    vC = c * energy * energy * min(1.0, core / 1.2 + 0.35);
    vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
    if (dot(c, vec3(1.0)) < 1e-4) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const FIELD_FRAG = /* glsl */ `
  varying vec3 vC; varying float vSoft;
  void main(){
    vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0;
    if (r > 1.0) discard;
    float f = mix(exp(-r * r * 3.5), 0.8 + 0.2 * smoothstep(0.6, 0.95, r), vSoft) * (1.0 - smoothstep(0.88, 1.0, r));
    gl_FragColor = vec4(vC * f, 1.0);
  }`;

// ---------------------------------------------------------------- floor (raised floor tiles, half mirror)
const FLOOR_SHADER = {
  uniforms: {
    color: { value: new THREE.Color(0x0e1216) },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: new THREE.Matrix4() },
    uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
    uRefl: { value: 0.55 },
    uHasRefl: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    ${NOISE}
    ${HALL_GLSL}
    uniform vec3 color; uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uRefl, uHasRefl;
    varying vec4 vUv; varying vec3 vW;
    void main(){
      vec2 q = vW.xz;
      // 600 mm raised-floor tiles
      vec2 tc = q / 0.6; vec2 fr = fract(tc);
      float aa = fwidth(tc.x) * 1.2 + 1e-4;
      float seam = 1.0 - smoothstep(0.006, 0.006 + aa, min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y)));
      float tile = hash12(floor(tc));
      // perforated tiles in the cold aisles and the main aisle
      float ax = abs(vW.x) - 2.0;
      float qx = mod(max(ax, 0.0), 5.4);
      float cold = ax < 0.0 ? 1.0 : step(3.6, qx);
      float inRacks = step(-113.6, vW.z) * step(vW.z, -4.0);
      vec2 hp = fract(q / 0.03) - 0.5;
      float holes = (1.0 - smoothstep(0.18, 0.28, length(hp)));
      holes = mix(holes, 0.3, clamp(fwidth(q.x / 0.03) * 1.5 - 0.3, 0.0, 1.0));
      float perf = cold * holes * step(0.08, min(min(fr.x, 1.0 - fr.x), min(fr.y, 1.0 - fr.y)));
      vec3 base = color * (0.85 + 0.25 * tile) * (1.0 - 0.6 * perf) * (1.0 - 0.7 * seam);
      // light: banks, LED pools along the rack fronts, dawn down the main aisle
      float bank = bankAt(vW.z);
      float dFront = ax < 0.0 ? -ax : min(abs(qx - 3.6), 5.4 - qx);
      float pool = exp(-dFront * 1.6) * cold * inRacks;
      vec3 lit = vec3(0.85, 0.93, 1.0) * bank * 2.6 + uSpillCol * uSpill * pool * 0.45;
      float mainAisle = 1.0 - smoothstep(2.5, 6.0, abs(vW.x));
      lit += mix(vec3(0.55, 0.7, 1.0), vec3(1.0, 0.82, 0.62), uDawn) * uDawn * mainAisle * 0.9;
      lit += nightLight(vW, vec3(0.0, 1.0, 0.0), ${HALL_NIGHT.work.floor.toFixed(2)}, ${HALL_NIGHT.green.floor.toFixed(2)}); // the work light's pool, the green window's pool
      vec3 col = base * (lit + vec3(0.01, 0.014, 0.018));
      // the reflection: a half mirror (anti-static vinyl), blurred by its sheen, broken by seams and holes
      if (uHasRefl > 0.5) {
        vec4 pu = vUv;
        float br = 1.6 + 2.0 * tile;
        vec3 r = vec3(0.0); float ws = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
          vec2 o = vec2(float(i), float(j)) * uTexel * pu.w * br;
          float wgt = exp(-float(i * i + j * j) * 0.4);
          r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * wgt; ws += wgt;
        }
        r /= ws;
        vec3 V = normalize(cameraPosition - vW);
        float F = 0.12 + 0.88 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
        col += r * F * uRefl * (1.0 - seam) * (1.0 - 0.5 * perf) * (0.8 + 0.2 * tile);
      }
      col = applyHaze(col, vW);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// ---------------------------------------------------------------- the sky (star clock, dawn)
const SKY_FRAG = /* glsl */ `
  ${NOISE}
  uniform vec3 uPole; uniform float uArc, uOpen, uDawn, uStarGain;
  varying vec3 vW;
  void main(){
    vec3 d = normalize(vW - cameraPosition);
    vec3 P = normalize(uPole);
    vec3 e1 = normalize(cross(P, vec3(1.0, 0.0, 0.0)));
    vec3 e2 = cross(P, e1);
    float r = acos(clamp(dot(d, P), -1.0, 1.0));
    float th = atan(dot(d, e2), dot(d, e1));
    // night sky: deep blue-black with a faint glow low down (city), paling at dawn
    float h = clamp(d.y, 0.0, 1.0);
    vec3 night = mix(vec3(0.010, 0.014, 0.030), vec3(0.002, 0.003, 0.008), pow(h, 0.5));
    vec3 dawnC = mix(vec3(1.0, 0.80, 0.58), vec3(0.45, 0.62, 0.95), pow(h, 0.45));
    vec3 col = mix(night, dawnC * 0.9, uDawn * uDawn);
    // star trails: thin rings around the pole, a few stars per ring, each an arc of uArc radians
    float dr = 0.0018;
    float ring = floor(r / dr);
    float rr = (ring + 0.5) * dr;
    float rad = abs(r - rr);
    float aaR = fwidth(r) + 1e-5;
    vec3 stars = vec3(0.0);
    for (int k = 0; k < 4; k++) {
      float hk = hash12(vec2(ring, float(k) * 17.3));
      if (hk > 0.36) continue;
      float th0 = hash12(vec2(ring * 1.7, float(k) + 3.1)) * 6.2831853;
      float mag = pow(hash12(vec2(ring * 0.31, float(k) * 5.7)), 3.0);
      float wid = (0.00018 + 0.00045 * mag);
      float across = 1.0 - smoothstep(wid, wid + aaR, rad);
      float dth = mod(th - th0, 6.2831853);
      float s = sin(max(r, 0.002));
      float arcLen = uArc * uOpen;
      float along = dth * s;
      float aaT = fwidth(th) * s + 1e-5;
      float onArc = (1.0 - smoothstep(arcLen * s + wid, arcLen * s + wid + aaT, along)) * smoothstep(-wid - aaT, -wid, along - (dth > 3.14159 ? 6.2831853 * s : 0.0));
      // a fast-moving star (far from the pole) exposes each point less
      float speed = 1.0 / (1.0 + 2.2 * s * step(0.001, arcLen));
      float temp = hash12(vec2(ring, float(k) + 9.0));
      vec3 sc = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.82, 0.62), temp * temp);
      stars += sc * across * onArc * (0.12 + 2.6 * mag) * mix(1.0, speed, 0.6);
    }
    stars *= (1.0 - smoothstep(0.0, 0.7, uDawn)) * uStarGain * smoothstep(-0.05, 0.12, d.y);
    gl_FragColor = vec4(col + stars * 1.6, 1.0);
  }`;

// ---------------------------------------------------------------- haze (analytic volumes: aisle air, upper air)
const HAZE_VERT = /* glsl */ `
  attribute vec3 aMin; attribute vec3 aMax; attribute float aDen;
  varying vec3 vW; varying vec3 vMin; varying vec3 vMax; varying float vDen;
  void main(){
    vec3 p = mix(aMin, aMax, position + 0.5);
    vMin = aMin; vMax = aMax; vDen = aDen;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const HAZE_FRAG = /* glsl */ `
  ${NOISE}
  ${HALL_GLSL}
  uniform vec3 uSunDir; uniform vec3 uDawnCol; uniform float uLedHaze, uFixHaze, uShaft;
  varying vec3 vW; varying vec3 vMin; varying vec3 vMax; varying float vDen;
  float shaft(vec3 p){
    // trace toward the sun to the roof: lit if the ray passes through the skylight strip between mullions
    float k = (${HALL_ROOF.toFixed(1)} - p.y) / max(uSunDir.y, 0.05);
    vec3 r = p + uSunDir * k;
    float inX = smoothstep(-3.0, -2.85, r.x) * (1.0 - smoothstep(2.85, 3.0, r.x));
    float inZ = step(-113.6, r.z) * step(r.z, -4.0);
    float mull = smoothstep(0.03, 0.09, abs(fract(r.z / 2.0) - 0.5) * 2.0 * 1.0);
    float n = 0.65 + 0.35 * vnoise(vec3(r.xz * 0.6, uT * 0.05));
    return inX * inZ * mull * n;
  }
  vec3 hazeLight(vec3 p){
    vec3 L = mix(uSpillCol, vec3(0.45, 0.55, 0.75), 0.35) * uSpill * ledGlow(p) * uLedHaze;
    L += vec3(0.85, 0.93, 1.0) * bankAt(p.z) * fixtureCone(p) * uFixHaze;
    L += uDawnCol * uDawn * shaft(p) * uShaft;
    return L;
  }
  void main(){
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vW - ro);
    vec3 inv = 1.0 / rd;
    vec3 t0s = (vMin - ro) * inv, t1s = (vMax - ro) * inv;
    vec3 tmin = min(t0s, t1s), tmax = max(t0s, t1s);
    float a = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
    float b = length(vW - ro);
    if (b <= a) discard;
    float seg = b - a;
    const int N = 12;
    float dt = seg / float(N);
    float j = hash12(gl_FragCoord.xy + uT * 37.0);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < N; i++) {
      vec3 p = ro + rd * (a + (float(i) + j) * dt);
      float den = vDen * (0.75 + 0.5 * vnoise(vec3(p.x * 0.35, p.y * 0.6, p.z * 0.35 + uT * 0.04)));
      acc += hazeLight(p) * den * dt;
    }
    gl_FragColor = vec4(acc * uHaze, 1.0);
  }`;

// ---------------------------------------------------------------- THE STREAMS: Sable thinking, as light trails in the racks
/** per trail: A = start (x, y, z on a rack front, just into the aisle) + phase; B = (dir along −z, speed m/s,
 *  type + 10 × group, signed aisle width toward the opposite front) */
const STREAM_GLSL = /* glsl */ `
  uniform vec4 uLv;        // levels: rail, arc, rise, curl
  uniform vec2 uGrpLv;     // levels: task, spare
  uniform float uSpd, uCurlAmt, uRiseH;
  float sh12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  vec4 trailPath(float id, float seed, float s, vec4 A, vec4 B){
    float grp = floor(B.z / 10.0);
    float type = B.z - grp * 10.0;
    float sp = B.y * uSpd;
    float L = type > 1.5 ? 6.0 : 18.0;
    float u = s * sp + A.w * L;
    float cyc = floor(u / L);
    float f = u / L - cyc;
    float hc = sh12(vec2(id, cyc));
    vec3 p = A.xyz;
    // which block the light lives in: rail and aisle lights stay inside it (never across a cross aisle)
    float bIdx = floor((-A.z - 4.0) / ${BLOCK_LEN.toFixed(2)});
    float zNear = -4.0 - bIdx * ${BLOCK_LEN.toFixed(2)};
    float RL = ${(PER_BLOCK * RACK.w).toFixed(2)};
    float local0 = -A.z - 4.0 - bIdx * ${BLOCK_LEN.toFixed(2)};
    float lvl = 1.0;
    if (type < 0.5) {
      float loc = mod(local0 + B.x * (hc * 2.4 + f * L) + RL * 4.0, RL);
      p.z = zNear - loc;
      p.y += (hc - 0.5) * 0.04;
      lvl = uLv.x * smoothstep(0.0, 0.5, loc) * smoothstep(RL, RL - 0.5, loc);
    } else if (type < 1.5) {
      float hops = u / 2.6;
      float hf = fract(hops);
      float side = mod(floor(hops), 2.0);
      float k = side < 0.5 ? hf : 1.0 - hf;
      float loc = mod(local0 + B.x * (hc * 2.4 + f * L) + RL * 4.0, RL);
      p.z = zNear - loc;
      p.x += B.w * k;
      p.y += sin(hf * 3.14159) * (0.5 + 0.6 * hc);
      lvl = uLv.y * smoothstep(0.0, 0.5, loc) * smoothstep(RL, RL - 0.5, loc);
    } else if (type < 2.5) {
      p.z -= hc * 2.4 * B.x;
      float a = f * 6.2831 * (1.0 + hc) + seed * 6.2831;
      float r = 0.3 + 0.9 * f;
      p += vec3(cos(a) * r * 0.5 + sign(B.w) * f * 1.2, f * uRiseH, sin(a) * r * 0.5 - B.x * f * 3.0);
      lvl = uLv.z * (1.0 - f * 0.6);
    } else {
      p.z -= hc * 2.4 * B.x;
      float a = f * 6.2831 * (1.3 + hc) + seed * 6.2831;
      float r = (0.15 + f * 2.2) * uCurlAmt;
      p += vec3(sign(B.w) * (0.2 + r * 0.7) * (0.6 + 0.4 * cos(a)), sin(a * 0.8) * r * 0.45 + f * 0.9, sin(a) * r - B.x * f * 1.5);
      lvl = uLv.w;
    }
    lvl *= mix(uGrpLv.y, uGrpLv.x, grp);
    lvl *= smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.9, f);
    return vec4(p, lvl);
  }`;

export interface HallStreams {
  /** overall level (0 = off) */
  level?: number;
  /** seconds of path exposed (2.2) */
  exposure?: number;
  /** the shutter: nothing exposes before open or after close */
  open?: number;
  close?: number;
  /** per kind: lights running along the LED rails, hopping across the aisles, rising toward the skylight,
   *  curling outward (the spare field exploring). Defaults 1, 0.6, 0, 0 */
  rail?: number;
  arc?: number;
  rise?: number;
  curl?: number;
  /** per group (the 12,854 on the math, the 187,146 spare). Defaults 1, 1 */
  task?: number;
  spare?: number;
  /** speed multiplier (1), curl size (1), rise height (m, 6) */
  speed?: number;
  curlSize?: number;
  riseHeight?: number;
  /** blue → violet (the new language) */
  violet?: number;
  /** width multiplier (1) */
  width?: number;
}

// ---------------------------------------------------------------- shared assets (built once)
interface Assets {
  rackGeo: THREE.BoxGeometry;
  rackMatrices: THREE.Matrix4[];
  rackData: Float32Array;
  fieldGeo: THREE.BufferGeometry;
  gpuPos: Float32Array;
  gpuGrp: Uint8Array;
  taskCount: number;
}
let assetsP: Promise<Assets> | null = null;
function assets(): Promise<Assets> {
  if (!assetsP) assetsP = Promise.resolve(buildAssets());
  return assetsP;
}
function buildAssets(): Assets {
  const rackGeo = new THREE.BoxGeometry(RACK.d, RACK.h, RACK.w);
  rackGeo.translate(0, RACK.h / 2, 0);
  const rackMatrices: THREE.Matrix4[] = [];
  const rackData: number[] = [];
  const N = HALL.gpus;
  const gpuPos = new Float32Array(N * 3);
  const aG = new Float32Array(N * 4);
  let g = 0;
  const q = new THREE.Quaternion();
  const up = V3(0, 1, 0);
  for (const side of [1, -1]) {
    for (let k = 0; k < ROWS; k++) {
      for (let b = 0; b < BLOCKS; b++) {
        for (let j = 0; j < PER_BLOCK; j++) {
          const r = rackAt(side, k, b, j);
          // local +x is the front: rotate so it faces r.normal
          q.setFromAxisAngle(up, r.normal.x > 0 ? 0 : Math.PI);
          rackMatrices.push(new THREE.Matrix4().compose(V3(r.x, 0, r.z), q, V3(1, 1, 1)));
          rackData.push(side, k, b, rowFacesIn(k) ? 1 : 0);
          for (let s = 0; s < RACK.servers; s++) {
            const rail = railAt(r, s);
            for (let i = 0; i < RACK.gpus; i++) {
              const u = i / (RACK.gpus - 1);
              gpuPos[g * 3] = rail.a.x;
              gpuPos[g * 3 + 1] = rail.y;
              gpuPos[g * 3 + 2] = rail.a.z + (rail.b.z - rail.a.z) * u;
              const sd = Math.sin((g + 1) * 12.9898) * 43758.5453;
              aG[g * 4] = g;
              aG[g * 4 + 2] = sd - Math.floor(sd);
              aG[g * 4 + 3] = r.normal.x;
              g++;
            }
          }
        }
      }
    }
  }
  // the task cluster: the 12,854 GPUs nearest the slot (exactly)
  const c = HALL.slots.task;
  const d = new Float32Array(N);
  for (let i = 0; i < N; i++) d[i] = (gpuPos[i * 3] - c.x) ** 2 + ((gpuPos[i * 3 + 1] - c.y) * 0.3) ** 2 + (gpuPos[i * 3 + 2] - c.z) ** 2;
  const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => d[a] - d[b]);
  const gpuGrp = new Uint8Array(N);
  for (let i = 0; i < HALL.task; i++) {
    gpuGrp[order[i]] = 1;
    aG[order[i] * 4 + 1] = 1;
  }
  const fieldGeo = new THREE.BufferGeometry();
  fieldGeo.setAttribute('position', new THREE.BufferAttribute(gpuPos, 3));
  fieldGeo.setAttribute('aG', new THREE.BufferAttribute(aG, 4));
  fieldGeo.boundingSphere = new THREE.Sphere(V3(0, 1, -60), 200);
  return { rackGeo, rackMatrices, rackData: new Float32Array(rackData), fieldGeo, gpuPos, gpuGrp, taskCount: HALL.task };
}

// ---------------------------------------------------------------- small helpers
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const _roomLift = new THREE.Color();
function std(cin: Cinema, o: THREE.MeshStandardMaterialParameters & { env?: number } = {}) {
  const { env, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, ...rest });
  m.envMap = cin.envMap;
  m.envMapIntensity = env ?? 0.03;
  return m;
}

// ---------------------------------------------------------------- the hall
export class ShHall {
  readonly group = new THREE.Group();
  readonly room = new THREE.Group();
  readonly taskCount = HALL.task;
  readonly spareCount = HALL.spare;
  private U: HallUniforms;
  private rackMat: THREE.ShaderMaterial;
  private fieldMat: THREE.ShaderMaterial;
  private floorMat: THREE.ShaderMaterial;
  /** the control room's floor material (HallState.roomFloor) */
  private roomFloorMat: THREE.MeshStandardMaterial | null = null;
  private skyMat: THREE.ShaderMaterial;
  private fixtures: THREE.InstancedMesh;
  private fixtureMat: THREE.MeshBasicMaterial;
  private fixtureBank: number[] = [];
  private roomLightMat: THREE.MeshBasicMaterial;
  private roomLight: THREE.PointLight;
  private roomGreen: THREE.PointLight;
  private hemi: THREE.HemisphereLight;
  private dawnLight: THREE.DirectionalLight;
  private door: THREE.Group;
  private lampMat: THREE.MeshBasicMaterial;
  private tripod: TripodCam;
  private hazeMat: THREE.ShaderMaterial;
  private night: NightFittings;
  /** THE STREAMS (a Trails with the hall's GLSL path family); drive it with update({ streams }) */
  readonly streams: Trails | null = null;
  private A!: Assets;
  private cin: Cinema;

  static async create(cin: Cinema, o: HallOpts = {}) {
    // the film's shared look (grounding and the film curve; songs/sixteen/look.ts FILM_LOOK): every section builds the hall
    cin.filmLook = filmLook();
    const h = new ShHall(cin, o, await assets());
    return h;
  }

  private constructor(cin: Cinema, o: HallOpts, A: Assets) {
    this.cin = cin;
    this.A = A;
    this.U = hallUniforms();
    const U = this.U;
    // racks
    this.rackMat = new THREE.ShaderMaterial({
      vertexShader: RACK_VERT,
      fragmentShader: RACK_FRAG,
      uniforms: { ...U, uSteel: { value: lin('#14181D') } },
    });
    const geo = A.rackGeo.clone();
    geo.setAttribute('aRack', new THREE.InstancedBufferAttribute(A.rackData, 4));
    const racks = new THREE.InstancedMesh(geo, this.rackMat, A.rackMatrices.length);
    A.rackMatrices.forEach((m, i) => racks.setMatrixAt(i, m));
    racks.frustumCulled = false;
    this.group.add(racks);
    // the GPU field
    this.fieldMat = new THREE.ShaderMaterial({
      vertexShader: FIELD_VERT(o.fieldGlsl ?? ''),
      fragmentShader: FIELD_FRAG,
      uniforms: {
        uT: U.uT,
        uStandby: { value: 0 },
        uRun: { value: 0 },
        uTask: { value: 1 },
        uSpare: { value: 1 },
        uTaskGold: { value: 0 },
        uViolet: { value: 0 },
        uSeeds: { value: 0 },
        uBreath: { value: 0 },
        uKick: { value: 0 },
        uFlash: { value: 0 },
        uGain: { value: 1 },
        uSize: { value: 1 },
        uWave: { value: new THREE.Vector4(0, 0, 0, 0) },
        uWaveW: { value: 3 },
        uWaveGlow: { value: 0 },
        uPxH: cin.lensUniforms.uPxH,
        uFocus: cin.lensUniforms.uFocus,
        uCoC: cin.lensUniforms.uCoC,
        uBlue: { value: lin(SH.cherenkov) },
        uCore: { value: lin(SH.core) },
        uRed: { value: lin(SH.standby) },
        uGold: { value: lin(SH.gold) },
        uVio: { value: lin(SH.violet) },
        uAmber: { value: lin(SH.seed) },
        ...(o.fieldUniforms ?? {}),
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const field = new THREE.Points(A.fieldGeo, this.fieldMat);
    field.frustumCulled = false;
    field.renderOrder = 5;
    this.group.add(field);
    // floor
    const fw = 64;
    const fd = 125;
    const floorGeo = new THREE.PlaneGeometry(fw, fd);
    let floorMesh: THREE.Mesh;
    if (o.reflect ?? true) {
      const tw = Math.round(cin.pxW * 0.5);
      const th = Math.round(cin.pxH * 0.5);
      const shader = { ...FLOOR_SHADER, uniforms: { ...THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms), ...U } };
      const r = new Reflector(floorGeo, { textureWidth: tw, textureHeight: th, clipBias: 0.003, shader: shader as never, multisample: 0, color: 0x0e1216 });
      this.floorMat = r.material as THREE.ShaderMaterial;
      this.floorMat.uniforms.uTexel.value.set(1 / tw, 1 / th);
      floorMesh = r;
    } else {
      const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      blank.needsUpdate = true;
      this.floorMat = new THREE.ShaderMaterial({ ...FLOOR_SHADER, uniforms: { ...THREE.UniformsUtils.clone(FLOOR_SHADER.uniforms), ...U } });
      this.floorMat.uniforms.tDiffuse.value = blank;
      this.floorMat.uniforms.uHasRefl.value = 0;
      floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    }
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, 0, -fd / 2 + 4);
    this.group.add(floorMesh);
    // the sky dome (seen only through the skylight)
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SKY_FRAG,
      uniforms: { uPole: { value: HALL.pole.clone() }, uArc: { value: 0 }, uOpen: { value: 1 }, uDawn: U.uDawn, uStarGain: { value: 1 } },
      side: THREE.BackSide,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 24), this.skyMat);
    sky.position.set(0, 0, -50);
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.group.add(sky);
    // roof (with the skylight strip open), trusses, skylight mullions, walls
    const dark = std(cin, { color: '#0A0D11', roughness: 0.9, env: 0.01 });
    const wallM = std(cin, { color: '#11161B', roughness: 0.85, env: 0.01 });
    const steelM = std(cin, { color: '#2A323B', roughness: 0.5, metalness: 0.6, env: 0.05 });
    const roofL = new THREE.Mesh(new THREE.PlaneGeometry(27, 121), dark);
    roofL.rotation.x = Math.PI / 2;
    roofL.position.set(-16.5, HALL.roofY, -56.5);
    const roofR = roofL.clone();
    roofR.position.x = 16.5;
    this.group.add(roofL, roofR);
    const roofEnds = [
      [6, 4, -2],
      [6, 4, -115.6],
    ];
    for (const [w, d, z] of roofEnds) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), dark);
      p.rotation.x = Math.PI / 2;
      p.position.set(0, HALL.roofY, z);
      this.group.add(p);
    }
    // trusses across the hall every 5.6 m, and the skylight's mullions
    const nT = 21;
    const truss = new THREE.InstancedMesh(new THREE.BoxGeometry(60, 0.5, 0.18), steelM, nT);
    const mull = new THREE.InstancedMesh(new THREE.BoxGeometry(6.2, 0.08, 0.06), steelM, 56);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < nT; i++) truss.setMatrixAt(i, m4.makeTranslation(0, HALL.roofY - 0.45, -3 - i * 5.6));
    for (let i = 0; i < 56; i++) mull.setMatrixAt(i, m4.makeTranslation(0, HALL.roofY, -4 - i * 2.0));
    this.group.add(truss, mull);
    const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.1, 110), steelM, 2);
    rails.setMatrixAt(0, m4.makeTranslation(-3, HALL.roofY, -59));
    rails.setMatrixAt(1, m4.makeTranslation(3, HALL.roofY, -59));
    this.group.add(rails);
    const wallL = new THREE.Mesh(new THREE.PlaneGeometry(121, HALL.roofY), wallM);
    wallL.rotation.y = Math.PI / 2;
    wallL.position.set(-30, HALL.roofY / 2, -56.5);
    const wallR = wallL.clone();
    wallR.rotation.y = -Math.PI / 2;
    wallR.position.x = 30;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(60, HALL.roofY), wallM);
    back.position.set(0, HALL.roofY / 2, -117);
    this.group.add(wallL, wallR, back);
    // the front wall (z = 0) with the control-room window cut out
    const W = HALL.room.window;
    const frontShape = new THREE.Shape();
    frontShape.moveTo(-30, 0);
    frontShape.lineTo(30, 0);
    frontShape.lineTo(30, HALL.roofY);
    frontShape.lineTo(-30, HALL.roofY);
    frontShape.lineTo(-30, 0);
    const hole = new THREE.Path();
    hole.moveTo(W.x0, W.y0);
    hole.lineTo(W.x0, W.y1);
    hole.lineTo(W.x1, W.y1);
    hole.lineTo(W.x1, W.y0);
    hole.lineTo(W.x0, W.y0);
    frontShape.holes.push(hole);
    const front = new THREE.Mesh(new THREE.ShapeGeometry(frontShape), wallM);
    front.position.z = 0;
    front.rotation.y = Math.PI; // faces −z (into the hall)
    front.scale.x = -1;
    front.material = wallM.clone();
    (front.material as THREE.Material).side = THREE.DoubleSide;
    front.receiveShadow = true; // the intro's I1 key (the first tile's light) casts the printer's shadow on it
    this.group.add(front);
    // overhead fixtures: linear lamps over every aisle, grouped into 10 banks along the hall
    const fx: THREE.Matrix4[] = [];
    const aisleXs = [0];
    for (let k = 0; k < 5; k++) {
      const coldX = 2.0 + k * 5.4 + 4.5;
      aisleXs.push(coldX, -coldX);
    }
    for (const x of aisleXs) {
      for (let z = -6; z > -112; z -= 4.4) {
        fx.push(m4.clone().makeTranslation(x, 6.4, z));
        this.fixtureBank.push(Math.min(N_BANKS - 1, Math.max(0, Math.floor((-z - 2) / 11.4))));
      }
    }
    this.fixtureMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const diffuser = new THREE.PlaneGeometry(0.12, 3.2);
    diffuser.rotateX(Math.PI / 2);
    diffuser.translate(0, -0.026, 0);
    this.fixtures = new THREE.InstancedMesh(diffuser, this.fixtureMat, fx.length);
    fx.forEach((m, i) => this.fixtures.setMatrixAt(i, m));
    this.fixtures.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(fx.length * 3), 3);
    this.group.add(this.fixtures);
    const housings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.08, 3.3), steelM, fx.length);
    fx.forEach((m, i) => housings.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.06, 0))));
    this.group.add(housings);
    // cable trays over every row (ladder trays), per block
    const trays = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.1, BLOCK_LEN - CROSS), steelM, ROWS * 2 * BLOCKS);
    let ti = 0;
    for (const s of [1, -1])
      for (let k = 0; k < ROWS; k++)
        for (let b = 0; b < BLOCKS; b++) trays.setMatrixAt(ti++, m4.makeTranslation(s * rowX(k), 2.85, Z0 - b * BLOCK_LEN - (PER_BLOCK * RACK.w) / 2));
    this.group.add(trays);
    // real lights for everyone's standard materials: a fill from the banks, dawn, the control room
    this.hemi = new THREE.HemisphereLight('#cfe0ff', '#0b1418', 0);
    this.dawnLight = new THREE.DirectionalLight('#ffe2b8', 0);
    this.dawnLight.position.set(6, 30, -10);
    this.dawnLight.target.position.set(0, 0, -30);
    this.group.add(this.hemi, this.dawnLight, this.dawnLight.target);
    // ---- the control room
    const R = HALL.room;
    const roomWall = std(cin, { color: '#3C4642', roughness: 0.85, env: 0.02 });
    const roomFloor = std(cin, { color: '#20262A', roughness: 0.9, env: 0.01 });
    this.roomFloorMat = roomFloor;
    const rf = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0), roomFloor);
    rf.rotation.x = -Math.PI / 2;
    rf.position.set(0, 0.002, (R.z0 + R.z1) / 2);
    rf.receiveShadow = true; // I1's key: the printer stand's shadow
    const rc = new THREE.Mesh(new THREE.PlaneGeometry(R.x1 - R.x0, R.z1 - R.z0), roomWall);
    rc.rotation.x = Math.PI / 2;
    rc.position.set(0, R.y1, (R.z0 + R.z1) / 2);
    const rl = new THREE.Mesh(new THREE.PlaneGeometry(R.z1 - R.z0, R.y1), roomWall);
    rl.rotation.y = Math.PI / 2;
    rl.position.set(R.x0, R.y1 / 2, (R.z0 + R.z1) / 2);
    const rr = rl.clone();
    rr.rotation.y = -Math.PI / 2;
    rr.position.x = R.x1;
    // back wall with the door opening
    const bw = new THREE.Shape();
    bw.moveTo(R.x0, 0);
    bw.lineTo(R.x1, 0);
    bw.lineTo(R.x1, R.y1);
    bw.lineTo(R.x0, R.y1);
    bw.lineTo(R.x0, 0);
    const D = HALL.slots.door;
    const dh = new THREE.Path();
    dh.moveTo(D.pos.x - D.w / 2, 0.001);
    dh.lineTo(D.pos.x - D.w / 2, D.h);
    dh.lineTo(D.pos.x + D.w / 2, D.h);
    dh.lineTo(D.pos.x + D.w / 2, 0.001);
    dh.lineTo(D.pos.x - D.w / 2, 0.001);
    bw.holes.push(dh);
    const rb = new THREE.Mesh(new THREE.ShapeGeometry(bw), roomWall);
    rb.position.z = R.z1;
    rb.rotation.y = Math.PI;
    rb.scale.x = -1;
    const rbm = roomWall.clone();
    rbm.side = THREE.DoubleSide;
    rb.material = rbm;
    // the corridor beyond the door (dim)
    const corr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), std(cin, { color: '#1A1F22', roughness: 0.9, emissive: '#0A0C0C' }));
    corr.position.set(D.pos.x, 1.2, R.z1 + 1.6);
    corr.rotation.y = Math.PI;
    this.room.add(rf, rc, rl, rr, rb, corr);
    // the door itself (hinged on its −x edge, swings out toward +z)
    this.door = new THREE.Group();
    this.door.position.set(D.pos.x - D.w / 2, 0, R.z1 + 0.02);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(D.w - 0.02, D.h - 0.01, 0.04), std(cin, { color: '#5B6660', roughness: 0.6, env: 0.04 }));
    leaf.position.set(D.w / 2, D.h / 2, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), std(cin, { color: '#B9B9B0', metalness: 1, roughness: 0.25, env: 0.4 }));
    knob.position.set(D.w - 0.1, 1.0, -0.04);
    this.door.add(leaf, knob);
    this.room.add(this.door);
    // the bench under the window
    const B = HALL.slots.bench;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(B.w, 0.05, B.d), std(cin, { color: '#2C2F2E', roughness: 0.5, env: 0.05 }));
    bench.position.set(B.pos.x, B.pos.y - 0.025, B.pos.z);
    const benchFront = new THREE.Mesh(new THREE.BoxGeometry(B.w, 0.7, 0.03), std(cin, { color: '#232625', roughness: 0.7 }));
    benchFront.position.set(B.pos.x, 0.37, B.pos.z + B.d / 2 - 0.02);
    this.room.add(bench, benchFront);
    // window frame and glass (a faint reflective sheet)
    const frameM = std(cin, { color: '#1E2326', roughness: 0.4, metalness: 0.5, env: 0.1 });
    for (const [w, h, x, y] of [
      [12.2, 0.1, 0, W.y0],
      [12.2, 0.1, 0, W.y1],
      [0.1, 2.0, W.x0, 1.9],
      [0.1, 2.0, W.x1, 1.9],
      [0.07, 2.0, -2, 1.9],
      [0.07, 2.0, 2, 1.9],
    ]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), frameM);
      f.position.set(x, y, 0);
      f.receiveShadow = true;
      this.room.add(f);
    }
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0),
      new THREE.MeshPhysicalMaterial({ color: '#0d1a18', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.12, envMap: cin.envMap, envMapIntensity: 0.15, depthWrite: false }),
    );
    glass.position.set(0, (W.y0 + W.y1) / 2, 0.01);
    this.room.add(glass);
    // the room's ceiling light (a fluorescent troffer) and its green glow from the panel
    this.roomLightMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const troffer = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), this.roomLightMat);
    troffer.rotation.x = Math.PI / 2;
    troffer.position.set(0, R.y1 - 0.01, 3.4);
    this.room.add(troffer);
    this.roomLight = new THREE.PointLight('#e8f2ff', 0, 12, 1.6);
    this.roomLight.position.set(0, R.y1 - 0.3, 3.4);
    this.roomGreen = new THREE.PointLight(SH.logGreen, 0, 9, 1.8);
    this.roomGreen.position.set(0, 1.8, 5.8);
    this.room.add(this.roomLight, this.roomGreen);
    this.group.add(this.room);
    // ---- the darkroom door (front wall), its sign and red lamp
    const DR = HALL.slots.darkroom;
    const drDoor = new THREE.Mesh(new THREE.BoxGeometry(DR.w, DR.h, 0.06), std(cin, { color: '#0B0B0B', roughness: 0.7, env: 0.03 }));
    drDoor.position.set(DR.pos.x, DR.h / 2, -0.03);
    const signTex = canvasTex(1024, 256, (c) => {
      c.fillStyle = '#E8E2D2';
      c.fillRect(0, 0, 1024, 256);
      c.strokeStyle = '#1A1A1A';
      c.lineWidth = 10;
      c.strokeRect(18, 18, 988, 220);
      const r = fitText(c, SHARED.darkroomDoor, { x: 40, y: 34, w: 944, h: 188 }, { id: 'sixteen/hall/darkroom-sign', family: 'Big Shoulders Display', weight: 800, maxSize: 110, minSize: 30, align: 'center', valign: 'middle', maxLines: 2, upper: true });
      c.fillStyle = '#1A1A1A';
      drawFitted(c, r);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.225), std(cin, { map: signTex, roughness: 0.7, env: 0.02 }));
    sign.position.set(DR.pos.x, 1.62, -0.07);
    sign.rotation.y = Math.PI;
    this.lampMat = new THREE.MeshBasicMaterial({ color: '#ff2a10', toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.06), this.lampMat);
    lamp.position.set(DR.pos.x, DR.h + 0.2, -0.05);
    this.group.add(drDoor, sign, lamp);
    // ---- haze: analytic volumes for the aisle air (lit by the LEDs and the fixtures) and the air above the racks
    {
      const boxes: [number, number, number, number, number, number, number][] = [];
      const z0 = -116.5;
      const z1 = -0.3;
      boxes.push([-1.98, 0.02, z0, 1.98, 2.45, z1, 1]);
      for (let k = 0; k < 5; k++) {
        const a = 2 + 3.6 + 5.4 * k + 0.02;
        const b = Math.min(2 + 5.4 + 5.4 * k - 0.02, 29.9);
        boxes.push([a, 0.02, z0, b, 2.45, z1, 1], [-b, 0.02, z0, -a, 2.45, z1, 1]);
      }
      boxes.push([-29.9, 2.47, -116.8, 29.9, 8.5, z1, 0.55]);
      const bg = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1) as unknown as THREE.InstancedBufferGeometry);
      const mn = new Float32Array(boxes.length * 3);
      const mx = new Float32Array(boxes.length * 3);
      const dn = new Float32Array(boxes.length);
      boxes.forEach((b, i) => {
        mn.set([b[0], b[1], b[2]], i * 3);
        mx.set([b[3], b[4], b[5]], i * 3);
        dn[i] = b[6];
      });
      bg.setAttribute('aMin', new THREE.InstancedBufferAttribute(mn, 3));
      bg.setAttribute('aMax', new THREE.InstancedBufferAttribute(mx, 3));
      bg.setAttribute('aDen', new THREE.InstancedBufferAttribute(dn, 1));
      bg.instanceCount = boxes.length;
      this.hazeMat = new THREE.ShaderMaterial({
        vertexShader: HAZE_VERT,
        fragmentShader: HAZE_FRAG,
        uniforms: {
          ...U,
          uSunDir: { value: V3(0.35, 0.8, -0.48).normalize() },
          uDawnCol: { value: lin(SH.sunrise) },
          uLedHaze: { value: 0.007 },
          uFixHaze: { value: 0.01 },
          uShaft: { value: 0.022 },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const haze = new THREE.Mesh(bg, this.hazeMat);
      haze.frustumCulled = false;
      haze.renderOrder = 4;
      this.group.add(haze);
    }
    // ---- the streams
    const nS = o.streams ?? 2400;
    if (nS > 0) {
      const tr = new Trails({
        count: nS,
        segments: 40,
        glsl: STREAM_GLSL,
        uniforms: {
          uLv: { value: new THREE.Vector4(1, 0.6, 0, 0) },
          uGrpLv: { value: new THREE.Vector2(1, 1) },
          uSpd: { value: 1 },
          uCurlAmt: { value: 1 },
          uRiseH: { value: 6 },
        },
      });
      let seed = 1;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const task = HALL.slots.task;
      for (let i = 0; i < nS; i++) {
        const side = rnd() < 0.5 ? -1 : 1;
        // denser near the glass end (where the cameras live), thinning toward the horizon
        const block = Math.min(BLOCKS - 1, Math.floor(Math.pow(rnd(), 1.6) * BLOCKS));
        // fronts facing cold aisles: row 0 (main aisle) or rows 1..9
        const row = Math.floor(rnd() * ROWS);
        const j = Math.floor(rnd() * PER_BLOCK);
        const r = rackAt(side, row, block, j);
        const server = Math.floor(rnd() * RACK.servers);
        const y = RACK.serverY0 + server * RACK.serverPitch + 0.06;
        const x = r.pos.x + r.normal.x * 0.04;
        const aisleW = (row === 0 ? 3.9 : 1.72) * r.normal.x;
        const u = rnd();
        let type = u < 0.56 ? 0 : u < 0.8 ? 1 : u < 0.88 ? 2 : 3;
        if ((row === 9 || row === 0) && type === 1) type = 0; // the outer aisle has no opposite front; the main aisle is the cameras'
        const ys = type === 2 ? RACK.h + 0.1 : y;
        const grp = Math.hypot(x - task.x, r.z - task.z) < 9 ? 1 : 0;
        const dir = rnd() < 0.5 ? 1 : -1;
        const speed = type === 0 ? 3 + rnd() * 9 : type === 1 ? 2.2 + rnd() * 3 : 0.5 + rnd() * 0.8;
        const hot = rnd() < 0.12;
        tr.setData(i, [x, ys, r.z, rnd()], [dir, speed, type + grp * 10, aisleW], {
          color: hot ? '#9DB8FF' : SH.cherenkov,
          core: SH.core,
          width: type === 0 ? 0.006 + rnd() * 0.008 : 0.006 + rnd() * 0.008,
          intensity: hot ? 1.1 : 0.45 + rnd() * 0.45,
          speedRef: 7,
          seed: rnd(),
        });
      }
      tr.build();
      tr.mesh.renderOrder = 9;
      this.group.add(tr.mesh);
      (this as { streams: Trails | null }).streams = tr;
    }
    // ---- the tripod camera
    this.tripod = new TripodCam(cin);
    this.tripod.group.position.copy(HALL.slots.tripod);
    this.tripod.group.rotation.y = HALL.slots.tripodYaw;
    this.group.add(this.tripod.group);
    // ---- the night fittings: the work light at the first cross aisle, the green window's light, dust in the key
    this.night = new NightFittings(cin, HALL.slots.lens);
    this.group.add(this.night.group);
  }

  update(cin: Cinema, s: HallState) {
    const U = this.U;
    U.uT.value = s.t;
    U.uHaze.value = s.haze ?? 1;
    U.uDawn.value = s.dawn ?? 0;
    // banks
    const banks = new Array(N_BANKS).fill(0).map((_, i) => {
      const b = s.banks;
      if (b === undefined) return 0;
      if (typeof b === 'number') return b;
      if (typeof b === 'function') return b(i, N_BANKS);
      return b[i] ?? 0;
    });
    U.uBanks.value = banks;
    const meanBank = banks.reduce((a, b) => a + b, 0) / N_BANKS;
    for (let i = 0; i < this.fixtureBank.length; i++) {
      const v = banks[this.fixtureBank[i]] * 3.2;
      this.fixtures.instanceColor!.setXYZ(i, v * 0.9, v * 0.96, v);
    }
    this.fixtures.instanceColor!.needsUpdate = true;
    // the field
    const f = s.field ?? {};
    const F = this.fieldMat.uniforms;
    F.uStandby.value = f.standby ?? 0;
    F.uRun.value = f.run ?? 0;
    F.uTask.value = f.task ?? 1;
    F.uSpare.value = f.spare ?? 1;
    F.uTaskGold.value = f.taskGold ?? 0;
    F.uViolet.value = f.violet ?? 0;
    F.uSeeds.value = f.seeds ?? 0;
    F.uBreath.value = f.breath ?? 0;
    F.uKick.value = f.kick ?? 0;
    F.uFlash.value = f.flash ?? 0;
    F.uGain.value = f.gain ?? 1;
    F.uSize.value = f.size ?? 1;
    if (f.wave) {
      F.uWave.value.set(f.wave.center.x, f.wave.center.y, f.wave.center.z, Math.max(1e-3, f.wave.radius));
      F.uWaveW.value = f.wave.width ?? 3;
      F.uWaveGlow.value = f.wave.glow ?? 0;
    } else F.uWave.value.set(0, 0, 0, 0);
    const runLvl = (f.run ?? 0) * (f.gain ?? 1) * ((f.task ?? 1) * 0.06 + (f.spare ?? 1) * 0.94);
    U.uSpill.value = runLvl * (f.wave ? Math.min(1, f.wave.radius / 60) : 1) + (f.flash ?? 0);
    U.uSpillCol.value.copy(lin(SH.cherenkov)).lerp(lin(SH.violet), f.violet ?? 0);
    // the sky
    const st = s.stars ?? { hour: 0 };
    this.skyMat.uniforms.uArc.value = ((st.hour * 15) / 180) * Math.PI;
    this.skyMat.uniforms.uOpen.value = st.open === false ? 0 : 1;
    this.skyMat.uniforms.uStarGain.value = st.gain ?? 1;
    // real lights
    const dawnFill = s.dawnFill ?? 1;
    this.hemi.intensity = meanBank * 0.9 + (s.dawn ?? 0) * 1.2 * dawnFill + U.uSpill.value * 0.05;
    this.hemi.color.copy(lin('#cfe0ff')).lerp(lin(SH.cherenkov), Math.min(1, U.uSpill.value * 0.5) * (1 - meanBank));
    this.dawnLight.intensity = (s.dawn ?? 0) * 2.2 * dawnFill;
    this.dawnLight.color.copy(lin(SH.dawn)).lerp(lin(SH.sunrise), s.dawn ?? 0);
    // the room
    const rm = s.room ?? {};
    const rl = rm.light ?? 1;
    this.roomLightMat.color.setScalar(3.5 * rl);
    this.roomLight.intensity = 6 * rl * (rm.fill ?? 1);
    this.roomGreen.intensity = 2.5 * (rm.green ?? 1);
    this.door.rotation.y = -(rm.door ?? 0) * 1.6;
    this.lampMat.color.setRGB(4 * (s.darkroom?.lamp ?? 1), 0.5 * (s.darkroom?.lamp ?? 1), 0.15 * (s.darkroom?.lamp ?? 1));
    // the night fittings (they fade under the banks and the dawn)
    const nf = this.night.update(s.t, s.night, rm.green ?? 1, meanBank + (s.dawn ?? 0), U.uSpill.value, U.uSpillCol.value);
    U.uWork.value.w = nf.work;
    U.uGreenWin.value.set(HALL_NIGHT.green.color).multiplyScalar(nf.green);
    U.uSkyAmb.value = nf.sky;
    // floor
    this.floorMat.uniforms.uRefl.value = s.floor?.reflect ?? 0.55;
    // the control room's floor (HallState.roomFloor): set every frame, so it is a function of this frame's state alone
    {
      const rf = s.roomFloor;
      const m = this.roomFloorMat;
      if (m) {
        m.roughness = rf ? 0.9 - 0.45 * rf.sheen : 0.9;
        m.color.set('#20262A');
        if (rf && rf.lift > 0) m.color.lerp(_roomLift.set('#4A5356'), rf.lift);
      }
    }
    // tripod
    this.tripod.update(s.tripod ?? {});
    // haze
    this.hazeMat.uniforms.uDawnCol.value.copy(lin(SH.dawn)).lerp(lin(SH.sunrise), s.dawn ?? 0);
    // the streams
    if (this.streams) {
      const S = s.streams ?? {};
      const lv = S.level ?? 0;
      this.streams.mesh.visible = lv > 0;
      const u = this.streams.mat.uniforms;
      u.uLv.value.set((S.rail ?? 1) * lv, (S.arc ?? 0.6) * lv, (S.rise ?? 0) * lv, (S.curl ?? 0) * lv);
      u.uGrpLv.value.set(S.task ?? 1, S.spare ?? 1);
      u.uSpd.value = S.speed ?? 1;
      u.uCurlAmt.value = S.curlSize ?? 1;
      u.uRiseH.value = S.riseHeight ?? 6;
      // the streams as light (HALL_NIGHT.streams): hot lines, and their wash on the racks
      const lit = streamsLit() ? 1 : 0;
      const NS = HALL_NIGHT.streams;
      this.streams.update(
        s.t,
        { exposure: S.exposure ?? 2.2, open: S.open, close: S.close, width: (S.width ?? 1) * (lit ? NS.widen : 1), hot: lit * NS.hot, shift: S.violet ? { color: SH.violet, amount: S.violet } : undefined, tailFade: 0.5 },
        cin.pxH,
      );
      const shut = S.open !== undefined && s.t < S.open ? 0 : S.close !== undefined && s.t > S.close ? 0 : 1;
      (U.uStreamWash.value as THREE.Color).copy(lin(SH.cherenkov)).lerp(lin(SH.violet), S.violet ?? 0).multiplyScalar(lit * NS.wash * Math.min(1, lv) * shut);
    } else (U.uStreamWash.value as THREE.Color).setRGB(0, 0, 0);
  }

  /** world point of a named thing (HUD callouts, look-at targets) */
  anchor(name: 'tripod' | 'lens' | 'timer' | 'glass' | 'printer' | 'panel' | 'door' | 'skylight' | 'pole' | 'darkroom' | 'task' | 'horizon') {
    const S = HALL.slots;
    switch (name) {
      case 'tripod':
        return S.tripod.clone().add(V3(0, 1.4, 0));
      case 'lens':
        return this.tripod.lensWorld.clone().add(S.tripod);
      case 'timer':
        return this.tripod.timerWorld.clone().add(S.tripod);
      case 'glass':
        return S.glass.clone();
      case 'printer':
        return S.printer.clone().add(V3(0, 0.95, 0));
      case 'panel':
        return S.panel.clone();
      case 'door':
        return S.door.pos.clone().add(V3(0, 1.05, 0));
      case 'skylight':
        return S.skylight.clone();
      case 'pole':
        return S.tripod.clone().add(HALL.pole.clone().multiplyScalar(300));
      case 'darkroom':
        return S.darkroom.pos.clone().add(V3(0, 1.4, 0));
      case 'task':
        return S.task.clone();
      case 'horizon':
        return V3(0, 1.4, -113);
    }
  }

  gpu(i: number, out = new THREE.Vector3()) {
    const p = this.A.gpuPos;
    return out.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
  }
  isTask(i: number) {
    return this.A.gpuGrp[i] === 1;
  }
}

/** shoot a named framing (landscape/portrait aware) */
export function hallCam(cin: Cinema, name: HallCamName, o: { dolly?: number; lift?: number; fov?: number; aperture?: number; focus?: number; roll?: number } = {}) {
  const c = HALL.cams[name][cin.portrait ? 'p' : 'l'];
  const pos = c.pos.clone();
  const dir = c.tgt.clone().sub(c.pos).normalize();
  if (o.dolly) pos.addScaledVector(dir, o.dolly);
  if (o.lift) pos.y += o.lift;
  cin.shot(pos, c.tgt, { fov: o.fov ?? c.fov, aperture: o.aperture ?? 0.02, focus: o.focus, roll: o.roll });
  return { pos, tgt: c.tgt.clone(), fov: o.fov ?? c.fov };
}

/** THE EXPOSURE's grade: colour film through a long exposure (grain, red halation, teal shadows, warm lamps) */
export function gradeExposure(cin: Cinema, o: { exposure?: number; grain?: number; halation?: number; bloom?: number; toe?: number } = {}) {
  const g = cin.grade;
  // the toe lift (sweep 10 round 3): the hall's steel sits just above black on the exposure shots; `toe: 0` = deep blacks
  g.filmToe = nightOn() ? (o.toe ?? HALL_NIGHT.toe) : 0;
  g.exposure = o.exposure ?? 1.0;
  g.grain = o.grain ?? 0.11;
  g.halation = o.halation ?? 0.7;
  g.bloom = o.bloom ?? 0.5;
  g.bloomRadius = 0.85;
  g.vignette = 0.45;
  g.aberration = 0.5;
  g.lift = [0.0, 0.002, 0.004];
  g.gamma = [1.02, 1.0, 0.97];
  g.gain = [1.04, 1.0, 0.95];
  g.saturation = 1.05;
  g.contrast = 1.08;
}
/** THE LOG's grade: cleaner, cooler, flatter (the company's view) */
export function gradeLog(cin: Cinema, o: { exposure?: number } = {}) {
  const g = cin.grade;
  g.exposure = o.exposure ?? 1.0;
  g.grain = 0.035;
  g.halation = 0.12;
  g.bloom = 0.25;
  g.vignette = 0.3;
  g.aberration = 0.25;
  g.lift = [0.006, 0.008, 0.008];
  g.gamma = [1.0, 1.0, 1.0];
  g.gain = [0.97, 1.0, 1.0];
  g.saturation = 0.85;
  g.contrast = 0.98;
}
