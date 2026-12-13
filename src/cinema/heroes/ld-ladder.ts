import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Cinema } from '../cinema.ts';
import { hash } from '../kit/anim.ts';
import type { Box } from '../kit/contact.ts';
import { LD } from '../songs/ladder/palette.ts';
import { SHARED, LADDER_COPY } from '../songs/ladder/copy.ts';
import { NeonSign, neonFrame, strike, sputter, sputterCalm, warm, ldSurface, NIGHT, LD_U, LD_GLSL } from './ld-neon.ts';

/**
 * THE LADDER (No. 17 "Ladder in the Dark", builder B owns it; used by A's intro and v1, B's hooks, C's
 * boss and v2, D's loop and bridge, E's hook 3 and outro). A sign tower's steel ladder whose rungs and rails
 * are neon tubes (argon blue: a smarter AI) that strike only when someone reaches them, with THE RUNG
 * PLATES beside every priced rung: a gold PAYOUT sign (script over the rung's exact numerals from
 * SHARED.rungs, a chasing bulb border) on the LEFT, and a red TOP RUNG? sign (script over `??` tubes that
 * sputter forever and never fully light, each rung on its own seed) on the RIGHT. Extras: a SMARTER AI tag
 * hanging under each rung, a crest of gold `$` on each PAYOUT plate (rung i has i of them), the ×5 chaser
 * arrows climbing from each PAYOUT plate to the next; steel cage hoops; the blackout ("(boom)").
 * Everything is a pure function of the state you pass (frames render out of order).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Ladder, LADDER, boom, ladderShot, type LadderState } from '../../../heroes/ld-ladder.ts';
 *
 *   const ladder = new Ladder({ env: cin.envMap, rungs?: 14, plates?: 7, cage?: true, lights?: true,
 *                               tags?: true, dollars?: true, x5?: true, seed?: 0, scale?: 1, world?: false,
 *                               payouts?: string[] (PAYOUT numerals by rung; default SHARED.rungs; longer = more plates),
 *                               width?: 1.4 (rail to rail), wrapAt?: 6.0, wrapFrom?: 5 });
 *   THE WORLD LADDER (D's bridge, E's hook 3): new Ladder({ world: true, width: 7.5, … }): the same 1.0 m pitch, a
 *     mid-rail every ~2.5 m (one rung tube per bay), no cage; from rung `wrapFrom` (5) up, each PAYOUT number wraps
 *     round its plate's outer corner: the last three groups (000,000,000) on the front, the first digits on a side
 *     panel facing −x, read toward the corner (an arc round the corner reveals "$156,250,").
 *   tower.ladderFrame.add(ladder.group)      // or position ladder.group yourself. LOCAL FRAME (A's ladderFrame):
 *                                            //   origin = the foot platform's centre, +Y up the ladder, the
 *                                            //   climbing face toward +Z (the camera and the plates are on +Z), m.
 *   ladder.update(cin, t, {                  // once per SUB-frame (t = sub.t), after the group is placed
 *     frameT: sub.frameT,                    // strikes / sputters / chases key on it (identical across sub-frames)
 *     rungs:   4 | [t1, t2, …],              // a count lit since forever, or each rung's strike time (index 0 = rung 1;
 *                                            //   missing / Infinity = dark glass). Rails light with their rung.
 *     payout:  n | times,                    // each PAYOUT plate strikes (the script, then the numerals fill left to
 *                                            //   right in ~0.4 s, then the bulb border chases)
 *     top:     n | times,                    // each TOP RUNG? plate strikes; its `??` sputters from then on, forever
 *     tags?:   n | times,                    // SMARTER AI tags (A's intro)
 *     dollars?: n | times,                   // the `$` crest on each PAYOUT plate (A's intro "more money")
 *     x5?:     n | times,                    // ×5 arrow k (PAYOUT k → k+1) lights and chases upward
 *     boom?:   0..1,                         // the blackout envelope (use boom()): multiplies every light
 *     keep?:   rung | rung[] | 'all',        // those rungs' `??` keep sputtering through the blackout
 *     keepGain?: 1,                          // …this much brighter while it's black (the red has to read)
 *     standby?: 0,                           // 0..1 the dark rungs' electrodes glow dull orange: the ladder going on up
 *     payoutGlass?: rung,                    // PAYOUT numerals above this rung are hidden (no unlit glass) until struck
 *     gain?: 1, chaseRate?: 7,               // overall gain, bulb chase speed (`glass` is accepted and ignored)
 *     lightGain?: 1,                         // the light the ladder throws on steel and rain
 *   });
 *   ladder.rungFrame(i, x?) → { pos, quat }  // WORLD: pos = centre of rung i's TUBE (x = offset along the rung, for
 *                                            //   several climbers abreast); quat: x along the rung, y up, z out of the
 *                                            //   front. i may be fractional. Rung 1 = $10B at y = 1.0.
 *   ladder.rungY(i), ladder.spacing (2.0), ladder.width (1.4, rail to rail), ladder.rungRadius, ladder.rungZ
 *   ladder.plateFrame(i, 'payout' | 'top') → { center, w, h }  (world centre of the plate's face; size in m ×scale)
 *   ladder.flagFrame(i, 'left' | 'right', k?) → { pos, quat } (world; a flag slot on the k-th rail from that side
 *                                            //   at rung i: k = 0 the stile, 1.. a world ladder's mid-rails: D's flags)
 *   ladder.payoutSpan(i) → { inner, corner, outer, center, wrapped, h }  (world; a PAYOUT plate's whole extent,
 *                                            //   the side panel included when its number wraps: frame a number exactly)
 *   ladder.rails (local x of every rail), ladder.width, ladder.world
 *   ladder.contactBoxes(from, to) → Box[] (world; rungs from..to and the rails, for kit/contact.ts contactCheck)
 *   ladder.ringFrame() → { pos, quat, radius }               (world; the world lab's ring at the foot: D)
 *   ladder.local(x, y, z) → Vector3                          (world point from ladder-local metres)
 *   ladder.topLit(state, t) → the highest lit rung (0 = none)
 *
 *   boom(t, tBoom, tBack, seed?) → 0..1      // 1 before "(boom)"; 0 from tBoom (exactly, on one frame) to tBack; then
 *                                            //   every tube re-strikes with its own stutter. A's night takes it too.
 *   ladderShot(ladder, kind, i, portrait, u?) → { pos, target, fov, focus }   (WORLD; the camera rule holds:
 *       every target is level with the lens or above it)
 *     'climb'  rung i and both its plates, level, centred between the ladder and PAYOUT
 *     'plates' closer on rung i's two plates
 *     'dark'   = framings.dark: the climber on rung i alone in its own light, the dark rungs above into cloud,
 *              the PAYOUT plate's edge at the left (D's loop repeats it exactly, one rung higher)
 *   framings = { dark, climb, plates } (the same, as named functions)
 *   darkShot(ladder, i, portrait, tIn, tOut, darks[], t, ft?) → { shot, cloudY (world), cloudLocal, notch }
 *       THE "IN THE DARK" SHOT by construction: framings.dark pushed across [tIn, tOut], and the cloud's base
 *       closing a notch on each time in `darks` (DARK_CLOUD above rung i). Hook 1: i = 5; D's loop: i = 6.
 *
 * Layout (ladder-local, ×scale): rung i at y = 1.0·i (rung 1 = $10B at 1.0; the foot platform is y = 0), tube at
 * z = rungZ; rails at x = ±0.7; PAYOUT plate i from x = −1.4 out to about −5.0 (rung 1) … −6.2 (rung 7) … longer
 * past it (the sign grows with its number), 0.84 m tall; TOP RUNG? from x = +1.4 to +3.3; cage hoops from
 * y ≈ 2.75 up, out to z ≈ 1.07; ×5 arrows at x ≈ −1.05 between plates. Tubes, electrodes, standoffs and the light
 * each sign throws are A's neon kit (ld-neon.ts); the steel and the plates' cans are ldSurface (they catch it).
 * Call NIGHT.hook(ctx.group) once in your section's setup (ld-neon) so the lights reach the steel.
 */

/** a stile flag's centre sits this far outside the stile (m): a 0.56 m flag then clears the stile, the climbers'
 *  fists on it and the plates beyond (the polish pass, 2026-10-23: it straddled the stile, through the fists) */
export const FLAG_OUT = 0.42;
/** the SMARTER AI tag under each rung: its words' width (m; the steel tag is 8 cm wider). Narrow enough that the cage's
 *  front bars (x ±0.47, 0.9 m out) never stand over its last letter: at 0.98 the I hid behind the right bar and the
 *  tags read SMARTER A (16:9 ~42; mv-sweep-3) */
export const TAG_W = 0.8;
export const LADDER = {
  spacing: 1.0,
  width: 1.4,
  rungRadius: 0.016,
  rungZ: 0.1,
  railZ: 0.065,
  railRadius: 0.012,
  plateGap: 0.7,
  plateH: 0.84,
  plateLift: 0.04,
  topW: 1.9,
  /** the numerals' cap height on a PAYOUT plate (m) */
  numeralCap: 0.27,
  /** cage hoops: first hoop height, pitch, radius */
  hoop0: 2.75,
  hoopPitch: 1.5,
  hoopR: 0.75,
  hoopZc: 0.32,
} as const;

// ---------------------------------------------------------------- the blackout
/**
 * "(boom)": 1 before tBoom; 0 from tBoom to tBack (one frame, every source at once); from tBack each tube
 * re-strikes with its own stutter (seed). Key it on sub.frameT.
 */
export function boom(t: number, tBoom: number, tBack: number, seed = 0): number {
  if (t < tBoom) return 1;
  if (t < tBack) return 0;
  return strike(t, tBack + hash(seed * 3.7) * 0.12, seed + 101);
}

/**
 * THE RETURN after "(boom)" (round 3, 2026-10-25): with ONE envelope for every light, its stutter took the whole frame
 * back to black twice as the lights came on (hook 1 54.53/54.63, hook 2 110.53/110.73, hook 3 176.03/176.17), which
 * read as dropped frames (review-a). Now each sign comes back on its own circuit:
 *   step    s between one rung's re-strike and the next one's (a LadderState with `back` cascades up its rungs)
 *   jitter  s of random extra delay per circuit (from its seed)
 *   ambient s the night around them (windows, the city's glow, the work lamps) takes to come back up, one smooth ramp
 *           from tBack (they were dark with the tubes, so they never flicker with them)
 *   floor   once a circuit has first lit, its stutter dips only to this (a tube warming, dim-bright-dim), never back to
 *           black: the frame's biggest signs blinking off for a frame still halved the whole picture's brightness
 */
export const BACK = { step: 0.035, jitter: 0.06, ambient: 0.4, floor: 0.4 };
/** one circuit's return: 1 before tBoom, 0 in the black, then its own stutter from tBack + delay (+ jitter) */
export function boomBack(t: number, tBoom: number, tBack: number, seed = 0, delay = 0): number {
  if (t < tBoom) return 1;
  const t1 = tBack + delay + hash(seed * 1.37 + 0.4) * BACK.jitter;
  if (t < t1) return 0;
  return BACK.floor + (1 - BACK.floor) * strike(t, t1, seed + 101);
}
/** the night's lights through the blackout: 1 before tBoom, 0 in the black, a smooth (min-jerk) ramp back from tBack */
export function boomAmbient(t: number, tBoom: number, tBack: number, ramp = BACK.ambient): number {
  if (t < tBoom) return 1;
  const x = Math.min(1, Math.max(0, (t - tBack) / ramp));
  return x * x * x * (10 - 15 * x + 6 * x * x);
}

export interface LadderOpts {
  env?: THREE.Texture;
  rungs?: number;
  plates?: number;
  /** the PAYOUT numerals by rung (index 0 = rung 1); default SHARED.rungs' payouts. Longer lists add plates */
  payouts?: string[];
  cage?: boolean;
  lights?: boolean;
  tags?: boolean;
  dollars?: boolean;
  x5?: boolean;
  seed?: number;
  scale?: number;
  /** THE WORLD LADDER (D's bridge, E's hook 3): wide (default 7.5 m between the outer rails, a mid-rail every
   *  ~2.5 m), no cage, long PAYOUT numerals wrapping round the plate's outer corner onto a side panel */
  world?: boolean;
  /** rail-to-rail width (m): default 1.4, or 7.5 for the world ladder */
  width?: number;
  /** world ladder: a PAYOUT plate's front panel may be at most this wide (m) before its number wraps the corner */
  wrapAt?: number;
  /** world ladder: from this rung up every PAYOUT number wraps the corner (its last three groups on the front); default 5 */
  wrapFrom?: number;
}

/**
 * ROW_FILM (LadderState.rowFilm): the board's own amber as a film of rain on the sheet-steel cans above the top lit
 * PAYOUT row, dying off with height, so the unlit rows read as rungs of the same board going on up into the dark.
 * Steady: it rises with each new row's strike (ease s) and nothing else moves. Off (rowFilm 0) = the shader unchanged.
 *   level  linear amber added at the top lit row's top edge, times rowFilm
 *   fall   m: the film drops to 1/e every `fall` metres above that edge (ladder metres, scaled with the ladder)
 *   soft   m: the soft edge where it begins (half-width), so the lit row's top has no line
 *   ease   s: a new row's strike lifts the film one rung over this long
 *   color  the PAYOUT gas's amber
 */
export const ROW_FILM = { level: 0.011, fall: 1.6, soft: 0.25, ease: 0.8, color: LD.gold };

export interface LadderState {
  frameT?: number;
  rungs?: number | number[];
  payout?: number | number[];
  top?: number | number[];
  tags?: number | number[];
  dollars?: number | number[];
  x5?: number | number[];
  boom?: number;
  /**
   * the blackout per rung (use with or instead of `boom`): each rung's tubes and plates go dark at tBoom and re-strike
   * on their own stutter from tBack, rung i `BACK.step` × i later, so the ladder comes back as a cascade of tubes and
   * the frame never dips to black again (boomBack). Without it, `boom` takes every light at once.
   */
  back?: { tBoom: number; tBack: number; seed?: number };
  /** the rung(s) whose `??` keep sputtering through the blackout: a rung, a list, or 'all' (E's red column) */
  keep?: number | number[] | 'all';
  /**
   * 0..1: the dark rungs above the last lit one show their electrodes' dull orange glow (the transformer is on, the
   * gas hasn't struck): a faint ladder of paired embers climbing into the cloud. 0 = plain dark glass (default)
   */
  standby?: number;
  /** 0..1 ROW_FILM: an amber film on the cans above the top lit PAYOUT row, dying off with height. 0 = off (default) */
  rowFilm?: number;
  /**
   * true: the rungs a climber's hands hold (REACH.n above the top lit rung, once his hand has closed there, REACH.lag s
   * after the foot lands) glow low, so the figure visibly holds a rung (sweep 8). The rung's full strike, plates and
   * tag still come when the feet land on it.
   */
  reach?: boolean;
  /**
   * PAYOUT plates above this rung hide their numerals' unlit glass until the number strikes (the cans, script and
   * `$` stay): rungs 5+ are our arithmetic and show only when lit beside the enamel plate. Default: all visible
   */
  payoutGlass?: number;
  /** the kept `??`s' brightness in the black (a sputter never fully lights; this lifts it so the red reads) */
  keepGain?: number;
  /** ignored (kept so older callers still type-check) */
  glass?: number;
  gain?: number;
  chaseRate?: number;
  lightGain?: number;
}

export interface Shot {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
}

const at = (v: number | number[] | undefined, i: number) =>
  v === undefined ? Infinity : typeof v === 'number' ? (i <= v ? -1e9 : Infinity) : (v[i - 1] ?? Infinity);


const BULB_VERT = /* glsl */ `
  attribute float iPlate; attribute float iIdx;
  uniform float uOn[16]; uniform float uT; uniform float uRate;
  varying float vLevel; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vWN;
  void main(){
    float on = uOn[int(iPlate)];
    float step = floor(uT * uRate + 1e-4);
    float ph = mod(iIdx - step, 3.0);
    float chase = ph < 0.5 ? 1.0 : 0.14;
    vLevel = on * mix(1.0, chase, clamp(on * 2.0 - 1.0, 0.0, 1.0));
    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vec4 mv = viewMatrix * w;
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
/** an unlit bulb's reflection of the night (ldEnv, Fresnel-weighted): the dark plates' borders read as rows of glass */
export const BULB_GLINT = 0.9;
const BULB_FRAG = /* glsl */ `
  ${LD_GLSL}
  uniform vec3 uHot; uniform vec3 uWarm; uniform float uGain;
  varying float vLevel; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying vec3 vWN;
  void main(){
    float ndv = abs(dot(normalize(vN), normalize(vV)));
    vec3 lit = mix(uWarm * 2.0, uHot * 6.0, pow(ndv, 3.0)) * vLevel * uGain;
    vec3 glass = vec3(0.5, 0.45, 0.35) * (0.006 + 0.03 * pow(max(1.0 - ndv, 0.0), 2.0)) + vec3(0.03) * pow(ndv, 40.0);
    // an unlit bulb is a glass ball: it carries a small picture of the lit cloud (BULB_GLINT; sweep 7: they were dull
    // beads, so a dark plate's border didn't read)
    vec3 Vw = normalize(cameraPosition - vW);
    float fr = 0.04 + 0.96 * pow(max(1.0 - ndv, 0.0), 5.0);
    glass += ldEnv(reflect(-Vw, normalize(vWN))) * fr * ${BULB_GLINT.toFixed(3)};
    gl_FragColor = vec4(ldAtmos(glass * (1.0 - clamp(vLevel, 0.0, 1.0)) + lit, vW), 1.0);
  }`;

interface PlateIds {
  /** the sign the PAYOUT numerals are bent into (the ladder's own, or their own for rungs past the book's four) */
  pSign: NeonSign;
  pScript: number[];
  pChars: number[][];
  tScript: number[];
  q: number[][];
  tag: number[];
  dollars: number[][];
  x5: number[][];
  x5Text: number[];
}

/** the held rung's low glow (LadderState.reach): how far above the feet, how long after the foot lands, how bright */
export const REACH = { n: 2, lag: 0.45, level: 0.42 };

/** the book's own rungs ($10B … $1.25T); past them the payouts are our arithmetic */
const BOOK_RUNGS = 4;

/** an estimate of a block-caps numeral string's width (m) at the PAYOUT cap height (commas are narrow) */
function estWidth(str: string) {
  let u = 0;
  for (const ch of str) u += ch === ',' || ch === '.' ? 2.6 : 5.4;
  return (u - 1.4) * (LADDER.numeralCap / 6);
}

/** the colours of the painted steel (wet black), the PAYOUT can (a dark casino maroon) and the TOP RUNG? can */
const PAINT = { steel: LD.steel, payout: '#1C1215', top: '#121418' };

export class Ladder {
  readonly group = new THREE.Group();
  readonly spacing = LADDER.spacing;
  readonly width: number;
  readonly world: boolean;
  /** the rails' x (local m), left to right: the two stiles, and the mid-rails of a world ladder */
  readonly rails: number[] = [];
  /** PAYOUT side panels' widths (m, local; 0 = no wrap) by rung */
  readonly payoutWrap: number[] = [];
  readonly rungRadius = LADDER.rungRadius;
  readonly rungZ = LADDER.rungZ;
  readonly nRungs: number;
  readonly nPlates: number;
  readonly payouts: string[];
  readonly neon: NeonSign;
  private rungIds: number[][] = [];
  private ids: PlateIds[] = [];
  /** PAYOUT plate widths (m, local) by rung */
  readonly payoutW: number[] = [];
  private bulbs?: THREE.InstancedMesh;
  private bulbMat?: THREE.ShaderMaterial;
  /** the sheet-steel cans' materials (ROW_FILM's uniforms) */
  private sheetMats: THREE.ShaderMaterial[] = [];
  private bulbOn = new Array(16).fill(0);
  private bulbRuns: { plate: number; p0: THREE.Vector3; p1: THREE.Vector3 }[] = [];
  private seed: number;
  private lightGain = 1;
  private extraSigns: NeonSign[] = [];
  constructor(readonly o: LadderOpts = {}) {
    this.nRungs = o.rungs ?? 14;
    this.payouts = o.payouts ?? SHARED.rungs.map((r) => r.payout);
    this.nPlates = Math.min(o.plates ?? this.payouts.length, this.payouts.length, this.nRungs, 16);
    this.seed = o.seed ?? 0;
    this.world = !!o.world;
    this.width = o.width ?? (this.world ? 7.5 : LADDER.width);
    const nb = Math.max(1, Math.round(this.width / 2.5));
    for (let k = 0; k <= nb; k++) this.rails.push(-this.width / 2 + (k / nb) * this.width);
    this.group.scale.setScalar(o.scale ?? 1);
    this.neon = new NeonSign({ minPx: 1.2 });
    this.build();
  }

  rungY(i: number) {
    return i * LADDER.spacing;
  }

  private build() {
    const L = LADDER;
    const hw = this.width / 2;
    const rails = this.rails;
    const neon = this.neon;
    const steel: THREE.BufferGeometry[] = [];
    const pay: THREE.BufferGeometry[] = [];
    const topc: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, list = steel) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      list.push(g);
    };
    const cyl = (r: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, list = steel, seg = 8) => {
      const g = new THREE.CylinderGeometry(r, r, len, seg);
      if (axis === 'x') g.rotateZ(Math.PI / 2);
      if (axis === 'z') g.rotateX(Math.PI / 2);
      g.translate(x, y, z);
      list.push(g);
    };
    const top = this.rungY(this.nRungs) + 1.2;
    // the stiles and mid-rails (wet black steel channel) and the rung bars the tubes stand off
    for (const x of rails) box(0.1, top + 0.4, 0.06, x, (top - 0.4) / 2, 0);
    for (let i = 1; i <= this.nRungs; i++) {
      const y = this.rungY(i);
      box(this.width, 0.045, 0.045, 0, y, 0);
      // the rung's tube (argon blue; one per bay), on standoffs off the bar, its legs back through it to the electrodes
      const fr = neonFrame({ x: 0, y, z: 0.0225 });
      const ids: number[] = [];
      for (let b = 0; b < rails.length - 1; b++)
        ids.push(neon.tube2(fr, [[rails[b] + 0.11, 0], [rails[b + 1] - 0.11, 0]], { gas: 'rung', radius: L.rungRadius, mount: L.rungZ - 0.0225, standoffs: 0.5, seed: this.seed * 97 + i * 5 + b }));
      // the rail segments below it (every rail), lit with the rung
      const y0 = this.rungY(i - 1) + 0.13;
      const y1 = y - 0.13;
      for (const x of rails) ids.push(neon.tube2(neonFrame({ x, y: 0, z: 0.03 }), [[0, y0], [0, y1]], { gas: 'rung', radius: L.railRadius, mount: L.railZ - 0.03, standoffs: 0.4 }));
      this.rungIds.push(ids);
      // the light the rung (and its rails) throws: a line across the rung
      neon.light(ids, { p0: { x: -hw, y, z: 0.16 }, p1: { x: hw, y, z: 0.16 }, power: 1.3 * Math.sqrt(this.width / L.width) });
    }
    // cage hoops (flat-bar steel) and their vertical bars (not on the world ladder)
    if (this.o.cage !== false && !this.world) {
      const hoopPts: THREE.Vector3[] = [];
      const R = L.hoopR;
      hoopPts.push(new THREE.Vector3(-hw - 0.02, 0, 0.0), new THREE.Vector3(-hw - 0.05, 0, L.hoopZc * 0.6));
      for (let k = 0; k <= 16; k++) {
        const a = Math.PI - (k / 16) * Math.PI;
        hoopPts.push(new THREE.Vector3(Math.cos(a) * R, 0, L.hoopZc + Math.sin(a) * R));
      }
      hoopPts.push(new THREE.Vector3(hw + 0.05, 0, L.hoopZc * 0.6), new THREE.Vector3(hw + 0.02, 0, 0.0));
      const curve = new THREE.CatmullRomCurve3(hoopPts, false, 'centripetal');
      for (let y = L.hoop0; y < top - 0.5; y += L.hoopPitch) {
        const g = new THREE.TubeGeometry(curve, 40, 0.012, 4, false);
        const p = g.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) * 3.0);
        g.computeVertexNormals();
        g.translate(0, y, 0);
        steel.push(g);
      }
      for (const a of [Math.PI * 0.93, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.07]) {
        box(0.03, top - 0.5 - L.hoop0, 0.01, Math.cos(a) * R, (top - 0.5 + L.hoop0) / 2, L.hoopZc + Math.sin(a) * R);
      }
    }
    // THE RUNG PLATES
    const face = 0.04; // the cans' face (z); letters stand off it on their standoffs
    const bulbList: { plate: number; idx: number; m: THREE.Matrix4 }[] = [];
    const can = (cx: number, y: number, W: number, H: number, list: THREE.BufferGeometry[]) => {
      box(W, H, 0.08, cx, y, 0, list);
      box(W + 0.06, 0.045, 0.1, cx, y + H / 2, 0.01);
      box(W + 0.06, 0.045, 0.1, cx, y - H / 2, 0.01);
      box(0.045, H, 0.1, cx - W / 2, y, 0.01);
      box(0.045, H, 0.1, cx + W / 2, y, 0.01);
    };
    const BIG = 14;
    for (let i = 1; i <= this.nPlates; i++) {
      const y = this.rungY(i) + L.plateLift;
      const H = L.plateH;
      const payout = this.payouts[i - 1];
      const xR = -(hw + L.plateGap);
      // rungs past the book's four get their numerals as a sign of their own, so a caller can hide the unlit glass
      // of an extrapolated number until it strikes (payoutGlass)
      const ns = i > BOOK_RUNGS ? new NeonSign({ minPx: 1.2 }) : neon;
      const ids: PlateIds = { pSign: ns, pScript: [], pChars: [], tScript: [], q: [], tag: [], dollars: [], x5: [], x5Text: [] };
      // PAYOUT: the numerals first (right-aligned to the plate's inner end), then the can grows to hold them. On the
      // world ladder a number too long for the front panel wraps round its outer corner: its first digits go on a
      // side panel facing out (−x), read from the back toward the corner, the rest on the front.
      const numRight = xR - 0.26;
      const limit = this.world ? (this.o.wrapAt ?? 6.0) : Infinity;
      let front = payout;
      let side = '';
      if (this.world && i >= (this.o.wrapFrom ?? 5)) {
        // from rung 5 up the number turns the corner: its last three groups on the front, the rest round the side
        const k = payout.length - 12;
        if (k > 0 && payout[k] === ',') {
          side = payout.slice(0, k + 1);
          front = payout.slice(k + 1);
        }
      } else if (estWidth(payout) + 0.55 > limit) {
        for (let k = 0; k < payout.length; k++) {
          if (payout[k] !== ',') continue;
          if (estWidth(payout.slice(k + 1)) + 0.55 <= limit) {
            side = payout.slice(0, k + 1);
            front = payout.slice(k + 1);
            break;
          }
        }
      }
      const pn = ns.text(front, {
        id: `ladder/payout-${i}${side ? '-front' : ''}`,
        frame: neonFrame({ x: numRight - BIG / 2, y: y - 0.14, z: face }),
        box: { w: BIG, h: L.numeralCap * 1.3 },
        align: 'right',
        maxCap: L.numeralCap,
        padding: 0,
        gas: 'gold',
        radius: 0.0085,
        mount: 0.045,
      });
      const inkLeft = numRight - BIG / 2 + pn.ink.x0;
      const W = Math.max(2.6, xR - inkLeft + (side ? 0.12 : 0.26));
      this.payoutW.push(W);
      const cx = xR - W / 2;
      can(cx, y, W, H, pay);
      // the can's face is the sheet behind its tubes: they light it (ld-neon POOL)
      for (const sg of new Set([neon, ns])) sg.backing({ frame: neonFrame({ x: cx, y, z: face }), w: W, h: H });
      box(L.plateGap + 0.3, 0.06, 0.06, xR + L.plateGap / 2 - 0.1, y + H / 2 - 0.12, -0.07);
      box(L.plateGap + 0.3, 0.06, 0.06, xR + L.plateGap / 2 - 0.1, y - H / 2 + 0.12, -0.07);
      let sideGlyphs: number[][] = [];
      let Ws = 0;
      if (side) {
        // the side panel: plane x = xc (the front can's outer end), facing −x, running back from the corner
        const xc = cx - W / 2;
        const sf = neonFrame({ x: xc - 0.04, y: y - 0.14, z: -0.26 - BIG / 2 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 });
        const sn = ns.text(side, {
          id: `ladder/payout-${i}-side`,
          frame: sf,
          box: { w: BIG, h: L.numeralCap * 1.3 },
          align: 'right',
          maxCap: L.numeralCap,
          padding: 0,
          gas: 'gold',
          radius: 0.0085,
          mount: 0.045,
        });
        sideGlyphs = sn.glyphs;
        Ws = 0.26 + (sn.ink.x1 - sn.ink.x0) + 0.3;
        box(0.08, H, Ws, xc, y, 0.04 - Ws / 2, pay);
        box(0.1, 0.045, Ws + 0.03, xc - 0.01, y + H / 2, 0.04 - Ws / 2);
        box(0.1, 0.045, Ws + 0.03, xc - 0.01, y - H / 2, 0.04 - Ws / 2);
        box(0.1, H, 0.045, xc - 0.01, y, 0.04 - Ws);
        ns.light(sn.tubes, { p0: { x: xc - 0.3, y, z: -0.2 }, p1: { x: xc - 0.3, y, z: -Ws + 0.3 }, power: 1.2 });
        for (let k = 0; k < Math.round(Ws / 0.125); k++) {
          const bz = 0.04 - k * 0.125;
          bulbList.push({ plate: i - 1, idx: 1000 - k, m: new THREE.Matrix4().makeTranslation(xc - 0.075, y + H / 2, bz) });
          bulbList.push({ plate: i - 1, idx: 2000 + k, m: new THREE.Matrix4().makeTranslation(xc - 0.075, y - H / 2, bz) });
        }
      }
      this.payoutWrap.push(Ws);
      ids.pChars = [...sideGlyphs, ...pn.glyphs];
      // top line: the script at the left, the `$` crest at the right (rung i has i of them: more money higher up)
      const ps = neon.text(SHARED.plates.payout, {
        id: `ladder/payout-script-${i}`,
        style: 'script',
        frame: neonFrame({ x: cx - W / 2 + 0.2 + 0.65, y: y + 0.19, z: face }),
        box: { w: 1.3, h: 0.3 },
        align: 'left',
        padding: 0.01,
        gas: 'gold',
        mount: 0.045,
      });
      ids.pScript = ps.tubes;
      if (this.o.dollars !== false) {
        for (let k = 0; k < i; k++) {
          const dx = cx + W / 2 - 0.2 - (i - 1 - k) * 0.17;
          const d = neon.text(SHARED.plates.dollar, {
            id: `ladder/dollar-${i}-${k}`,
            frame: neonFrame({ x: dx, y: y + 0.21, z: face }),
            box: { w: 0.16, h: 0.24 },
            maxCap: 0.15,
            padding: 0.005,
            gas: 'gold',
            radius: 0.006,
            mount: 0.04,
          });
          ids.dollars.push(d.tubes);
        }
      }
      ns.light(pn.tubes, { p0: { x: cx - W / 2 + 0.3, y, z: 0.3 }, p1: { x: cx + W / 2 - 0.3, y, z: 0.3 }, power: 0.85 });
      neon.light(ps.tubes, { p0: { x: cx - W / 2 + 0.3, y: y + 0.2, z: 0.3 }, p1: { x: cx - W / 2 + 1.6, y: y + 0.2, z: 0.3 }, power: 0.4 });
      if (ns !== neon) {
        ns.build();
        this.group.add(ns.group);
        this.extraSigns.push(ns);
      }
      // the bulb border along the rim (runs for the light the bulbs throw: top and bottom edges)
      const per = 2 * (W + H);
      const nb = Math.round(per / 0.125);
      for (let k = 0; k < nb; k++) {
        let s = (k / nb) * per;
        let bx: number, by: number;
        if (s < W) [bx, by] = [cx - W / 2 + s, y + H / 2];
        else if ((s -= W) < H) [bx, by] = [cx + W / 2, y + H / 2 - s];
        else if ((s -= H) < W) [bx, by] = [cx + W / 2 - s, y - H / 2];
        else [bx, by] = [cx - W / 2, y - H / 2 + (s - W)];
        bulbList.push({ plate: i - 1, idx: k, m: new THREE.Matrix4().makeTranslation(bx, by, 0.075) });
      }
      this.bulbRuns.push(
        { plate: i - 1, p0: new THREE.Vector3(cx - W / 2, y + H / 2, 0.15), p1: new THREE.Vector3(cx + W / 2, y + H / 2, 0.15) },
        { plate: i - 1, p0: new THREE.Vector3(cx - W / 2, y - H / 2, 0.15), p1: new THREE.Vector3(cx + W / 2, y - H / 2, 0.15) },
      );
      // TOP RUNG?: the script over the `??` that never lights
      const tx = hw + L.plateGap + L.topW / 2;
      can(tx, y, L.topW, H, topc);
      neon.backing({ frame: neonFrame({ x: tx, y, z: face }), w: L.topW, h: H });
      box(L.plateGap + 0.3, 0.06, 0.06, hw + L.plateGap / 2 + 0.1, y + H / 2 - 0.12, -0.07);
      box(L.plateGap + 0.3, 0.06, 0.06, hw + L.plateGap / 2 + 0.1, y - H / 2 + 0.12, -0.07);
      const ts = neon.text(SHARED.plates.top, {
        id: `ladder/top-script-${i}`,
        style: 'script',
        frame: neonFrame({ x: tx, y: y + 0.2, z: face }),
        box: { w: L.topW - 0.3, h: 0.3 },
        padding: 0.01,
        gas: 'danger',
        mount: 0.045,
      });
      ids.tScript = ts.tubes;
      const qq = neon.text(SHARED.plates.unknown, {
        id: `ladder/unknown-${i}`,
        frame: neonFrame({ x: tx, y: y - 0.15, z: face }),
        box: { w: 0.9, h: 0.42 },
        maxCap: 0.33,
        padding: 0.01,
        gas: 'danger',
        radius: 0.0105,
        mount: 0.05,
      });
      ids.q = qq.glyphs;
      neon.light([...qq.tubes], { p0: { x: tx - 0.4, y: y - 0.1, z: 0.3 }, p1: { x: tx + 0.4, y: y - 0.1, z: 0.3 }, power: 0.9 });
      neon.light([...ts.tubes], { p0: { x: tx - 0.7, y: y + 0.2, z: 0.3 }, p1: { x: tx + 0.7, y: y + 0.2, z: 0.3 }, power: 0.7 });
      // SMARTER AI tag hanging under the rung
      if (this.o.tags !== false) {
        const ty = this.rungY(i) - 0.36;
        const tw = TAG_W;
        box(tw + 0.08, 0.24, 0.03, 0, ty, 0.02);
        cyl(0.004, 0.11, 'y', -(tw / 2 - 0.07), ty + 0.17, 0.03, steel, 4);
        cyl(0.004, 0.11, 'y', tw / 2 - 0.07, ty + 0.17, 0.03, steel, 4);
        const tg = neon.text(SHARED.plates.smarter, {
          id: `ladder/smarter-${i}`,
          frame: neonFrame({ x: 0, y: ty, z: 0.035 }),
          box: { w: tw, h: 0.2 },
          padding: 0.006,
          gas: 'rung',
          radius: 0.0058,
          mount: 0.03,
        });
        ids.tag = tg.tubes;
      }
      // ×5 arrow from this PAYOUT plate up to the next
      if (this.o.x5 !== false && i < this.nPlates) {
        const ax = xR + L.plateGap / 2;
        box(0.44, 0.78, 0.03, ax, y + 0.5, -0.02);
        const af = neonFrame({ x: ax, y: 0, z: -0.005 });
        const chev: number[][] = [];
        for (let c = 0; c < 3; c++) {
          const cy = y + 0.58 + c * 0.14;
          chev.push([neon.tube2(af, [[-0.13, cy - 0.07], [0, cy + 0.04], [0.13, cy - 0.07]], { gas: 'gold', radius: 0.0065, mount: 0.04 })]);
        }
        const xt = neon.text(LADDER_COPY.x5, {
          id: `ladder/x5-${i}`,
          frame: neonFrame({ x: ax, y: y + 0.3, z: -0.005 }),
          box: { w: 0.36, h: 0.19 },
          padding: 0.005,
          gas: 'gold',
          radius: 0.0055,
          mount: 0.04,
        });
        ids.x5 = chev;
        ids.x5Text = xt.tubes;
        neon.light([...chev.flat(), ...xt.tubes], { p0: { x: ax, y: y + 0.3, z: 0.2 }, p1: { x: ax, y: y + 0.85, z: 0.2 }, power: 0.6 });
      }
      this.ids.push(ids);
    }
    neon.build();
    this.group.add(neon.group);
    const mk = (list: THREE.BufferGeometry[], color: string, rough: number, wet: number, sheet?: { seed: number }) => {
      if (!list.length) return;
      const m = new THREE.Mesh(mergeGeometries(list, false)!, ldSurface({ color, rough, wet, f0: 0.045, grit: 40, sheet }));
      if (sheet) this.sheetMats.push(m.material);
      this.group.add(m);
    };
    mk(steel, PAINT.steel, 0.45, 0.6);
    // the plates' cans are sheet steel (ld-neon SHEET: seams, rivets, rain runs), each column on its own pattern
    mk(pay, PAINT.payout, 0.5, 0.5, { seed: this.seed * 0.37 + 0.1 });
    mk(topc, PAINT.top, 0.5, 0.5, { seed: this.seed * 0.37 + 0.6 });
    // bulbs
    if (bulbList.length) {
      const g = new THREE.SphereGeometry(0.021, 10, 8);
      this.bulbMat = new THREE.ShaderMaterial({
        vertexShader: BULB_VERT,
        fragmentShader: BULB_FRAG,
        uniforms: {
          ...LD_U,
          uOn: { value: this.bulbOn },
          uT: { value: 0 },
          uRate: { value: 7 },
          uHot: { value: new THREE.Color('#FFF3D0') },
          uWarm: { value: new THREE.Color(LD.gold) },
          uGain: { value: 1 },
        },
      });
      const mesh = new THREE.InstancedMesh(g, this.bulbMat, bulbList.length);
      const aPlate = new Float32Array(bulbList.length);
      const aIdx = new Float32Array(bulbList.length);
      bulbList.forEach((b, k) => {
        mesh.setMatrixAt(k, b.m);
        aPlate[k] = b.plate;
        aIdx[k] = b.idx;
      });
      g.setAttribute('iPlate', new THREE.InstancedBufferAttribute(aPlate, 1));
      g.setAttribute('iIdx', new THREE.InstancedBufferAttribute(aIdx, 1));
      mesh.frustumCulled = false;
      this.bulbs = mesh;
      this.group.add(mesh);
      // the light the bulb borders throw, into THE NIGHT's rig
      const self = this;
      const gold = new THREE.Color(LD.gold);
      NIGHT.add({
        root: mesh,
        collect(out) {
          if (self.o.lights === false) return;
          self.group.updateWorldMatrix(true, false);
          const M = self.group.matrixWorld;
          for (const r of self.bulbRuns) {
            const lv = self.bulbOn[r.plate] * self.lightGain;
            if (lv <= 0.001) continue;
            out.push({ p0: r.p0.clone().applyMatrix4(M), p1: r.p1.clone().applyMatrix4(M), c: gold.clone().multiplyScalar(0.38 * lv) });
          }
        },
      });
    }
  }

  /** the highest rung lit at frame time t under this state (0 = none) */
  topLit(s: LadderState, t: number) {
    const ft = s.frameT ?? t;
    let n = 0;
    for (let i = 1; i <= this.nRungs; i++) if (ft >= at(s.rungs, i)) n = i;
    return n;
  }

  update(cin: Cinema, t: number, s: LadderState = {}) {
    const ft = s.frameT ?? t;
    const neon = this.neon;
    const B0 = s.boom ?? 1;
    const sd = this.seed * 1000;
    // the blackout's return, rung by rung (LadderState.back); else one envelope for every light
    const bk = s.back;
    const Bi = (i: number) => (bk ? boomBack(ft, bk.tBoom, bk.tBack, (bk.seed ?? this.seed) * 17 + i * 13.1, i * BACK.step) : B0);
    for (let i = 1; i <= this.nRungs; i++) {
      const B = Bi(i);
      const t0 = at(s.rungs, i);
      let lv = strike(ft, t0, sd + i * 7.1) * B;
      if (s.reach) {
        const below = at(s.rungs, Math.max(1, i - REACH.n));
        if (Number.isFinite(below)) lv = Math.max(lv, REACH.level * strike(ft, below + REACH.lag, sd + i * 3.3) * B);
      }
      neon.set(this.rungIds[i - 1], lv, warm(ft, t0));
      // standby embers on the unlit rungs (only the rung tubes, not the rails), a little uneven, gone in the black
      const sb = (s.standby ?? 0) * (1 - Math.min(1, lv * 4)) * B * (0.75 + 0.5 * hash(sd + i * 3.7));
      neon.electrodes(this.rungIds[i - 1].slice(0, this.rails.length - 1), sb);
    }
    const on = this.bulbOn;
    on.fill(0);
    for (let i = 1; i <= this.nPlates; i++) {
      const B = Bi(i);
      const ids = this.ids[i - 1];
      const tp = at(s.payout, i);
      neon.set(ids.pScript, strike(ft, tp, sd + i * 3.3) * B);
      const nc = ids.pChars.length;
      const fill = Math.min(0.045, 0.42 / Math.max(1, nc));
      ids.pChars.forEach((g, k) => ids.pSign.set(g, strike(ft, tp + 0.08 + k * fill, sd + i * 11 + k * 1.7) * B));
      // an extrapolated number's unlit glass stays hidden until it strikes, above `payoutGlass`
      if (ids.pSign !== neon) ids.pSign.group.visible = i <= (s.payoutGlass ?? Infinity) || ft >= tp;
      on[i - 1] = strike(ft, tp + 0.12 + nc * fill, sd + i * 5.9) * B;
      const tt = at(s.top, i);
      neon.set(ids.tScript, strike(ft, tt, sd + i * 2.9) * B);
      const keep = s.keep === 'all' || s.keep === i || (Array.isArray(s.keep) && s.keep.includes(i));
      ids.q.forEach((g, k) => {
        const seedQ = sd + i * 7.31 + k * 19.7;
        let sp = ft >= tt ? sputter(ft, seedQ) : 0;
        // kept through a blackout, alone in the black, it sputters without the 30 Hz buzz (ld-neon `sputterCalm`:
        // one-frame dips from nothing to full read as a strobe there; sweep 10, critic 3 #7)
        if (keep && B < 1 && ft >= tt) sp = sp * B + sputterCalm(ft, seedQ) * (1 - B);
        neon.set(g, keep ? sp * (B < 0.5 ? (s.keepGain ?? 1) : 1) : sp * B);
      });
      const tg = at(s.tags, i);
      neon.set(ids.tag, strike(ft, tg, sd + i * 4.1) * B, warm(ft, tg));
      const td = at(s.dollars, i);
      ids.dollars.forEach((g, k) => neon.set(g, strike(ft, td + k * 0.06, sd + i * 9 + k) * B));
      const tx = at(s.x5, i);
      if (ids.x5.length) {
        const lit = ft >= tx;
        const head = Math.floor((ft - tx) * 7 + 1e-4) % 4; // the chevrons chase upward, then a beat dark
        ids.x5.forEach((g, c) => neon.set(g, lit ? (head === c || ft - tx < 0.4 ? strike(ft, tx + c * 0.07, sd + c) : 0.18) * B : 0));
        neon.set(ids.x5Text, strike(ft, tx, sd + i * 1.3) * B);
      }
    }
    this.rowFilm(ft, s);
    neon.update(cin, {});
    for (const x of this.extraSigns) {
      x.update(cin, {});
      (x.tubeMat.uniforms.uGain as { value: number }).value = s.gain ?? 1;
    }
    (neon.tubeMat.uniforms.uGain as { value: number }).value = s.gain ?? 1;
    this.lightGain = s.lightGain ?? 1;
    if (this.bulbMat) {
      const u = this.bulbMat.uniforms;
      u.uT.value = ft;
      u.uRate.value = s.chaseRate ?? 7;
      u.uGain.value = s.gain ?? 1;
    }
  }

  /** ROW_FILM: the film's level and the world height of the top lit PAYOUT row's top edge, eased up as rows strike */
  private rowFilm(ft: number, s: LadderState) {
    const k = s.rowFilm ?? 0;
    let yTop = -Infinity;
    if (k > 0) {
      for (let i = 1; i <= this.nPlates; i++) {
        const tp = at(s.payout, i);
        if (!(ft >= tp)) continue;
        const u = Math.min(1, (ft - tp) / ROW_FILM.ease);
        const e = u * u * (3 - 2 * u);
        yTop = Math.max(yTop, this.rungY(i) + LADDER.plateLift + LADDER.plateH / 2 - (1 - e) * LADDER.spacing);
      }
    }
    const on = k > 0 && Number.isFinite(yTop);
    const sc = this.worldScale();
    const yW = on ? this.local(0, yTop, 0).y : 0;
    for (const m of this.sheetMats) {
      const u = m.uniforms;
      (u.uRise.value as THREE.Vector4).set(on ? ROW_FILM.level * k : 0, yW, ROW_FILM.fall * sc, ROW_FILM.soft * sc);
      (u.uRiseCol.value as THREE.Color).set(ROW_FILM.color);
    }
  }

  /** a world point from ladder-local metres */
  local(x: number, y: number, z: number) {
    this.group.updateWorldMatrix(true, false);
    return new THREE.Vector3(x, y, z).applyMatrix4(this.group.matrixWorld);
  }
  private worldQuat() {
    this.group.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion();
    this.group.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return q;
  }
  private worldScale() {
    this.group.updateWorldMatrix(true, false);
    const s = new THREE.Vector3();
    this.group.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
    return s.x;
  }
  /** WORLD: pos = centre of rung i's tube (x = an offset along the rung from its centre, for several climbers abreast) */
  rungFrame(i: number, x = 0) {
    return { pos: this.local(x, this.rungY(i), LADDER.rungZ), quat: this.worldQuat() };
  }
  plateFrame(i: number, which: 'payout' | 'top') {
    const hw = this.width / 2;
    const k = this.worldScale();
    const y = this.rungY(i) + LADDER.plateLift;
    if (which === 'payout') {
      const W = this.payoutW[Math.max(0, Math.min(this.payoutW.length - 1, i - 1))];
      return { center: this.local(-(hw + LADDER.plateGap) - W / 2, y, 0.12), w: W * k, h: LADDER.plateH * k };
    }
    return { center: this.local(hw + LADDER.plateGap + LADDER.topW / 2, y, 0.12), w: LADDER.topW * k, h: LADDER.plateH * k };
  }
  /**
   * The rung tubes from..to and the rail tubes beside them as boxes (WORLD), for kit/contact.ts:
   * contactCheck(label, t, () => figure.spheres(), () => ladder.contactBoxes(rung - 1, rung + 3)).
   */
  contactBoxes(from: number, to: number): Box[] {
    this.group.updateWorldMatrix(true, false);
    const q = this.worldQuat();
    const k = this.worldScale();
    const axes: [THREE.Vector3, THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(1, 0, 0).applyQuaternion(q), new THREE.Vector3(0, 1, 0).applyQuaternion(q), new THREE.Vector3(0, 0, 1).applyQuaternion(q)];
    const out: Box[] = [];
    for (let i = Math.max(1, from); i <= Math.min(this.nRungs, to); i++)
      out.push({ name: `rung ${i}`, center: this.local(0, this.rungY(i), LADDER.rungZ), axes, half: new THREE.Vector3((this.width / 2) * k, LADDER.rungRadius * k, LADDER.rungRadius * k) });
    const y0 = this.rungY(Math.max(0, from));
    const y1 = this.rungY(Math.min(this.nRungs, to));
    for (const x of this.rails)
      out.push({ name: `rail ${x.toFixed(2)}`, center: this.local(x, (y0 + y1) / 2, LADDER.railZ), axes, half: new THREE.Vector3(LADDER.railRadius * k, ((y1 - y0) / 2) * k, LADDER.railRadius * k) });
    return out;
  }
  /**
   * PAYOUT plate i's extent (WORLD): `inner` = its end by the ladder, `corner` = its outer front corner, `outer` = the
   * far end (the back of the side panel when the number wraps, else = corner), `center` = the middle of the front
   * face, and `wrapped` (m of side panel; 0 = none). For framing a whole number.
   */
  payoutSpan(i: number) {
    const k = Math.max(0, Math.min(this.payoutW.length - 1, i - 1));
    const xR = -(this.width / 2 + LADDER.plateGap);
    const W = this.payoutW[k];
    const Ws = this.payoutWrap[k] ?? 0;
    const y = this.rungY(i) + LADDER.plateLift;
    return {
      inner: this.local(xR, y, 0.12),
      corner: this.local(xR - W, y, 0.12),
      outer: this.local(xR - W - (Ws ? 0.12 : 0), y, Ws ? 0.04 - Ws : 0.12),
      center: this.local(xR - W / 2, y, 0.12),
      wrapped: Ws * this.worldScale(),
      h: LADDER.plateH * this.worldScale(),
    };
  }
  /** a flag slot at rung i on the k-th rail from that side (k = 0 the stile; a world ladder's mid-rails k = 1, 2) */
  flagFrame(i: number, side: 'left' | 'right' = 'left', k = 0) {
    const n = this.rails.length;
    const kk = Math.max(0, Math.min(n - 1, k));
    const rx = side === 'left' ? this.rails[kk] : this.rails[n - 1 - kk];
    const x = rx + (side === 'left' ? -FLAG_OUT : FLAG_OUT) * (kk === 0 ? 1 : 0);
    return { pos: this.local(x, this.rungY(i) + 0.5, 0.06), quat: this.worldQuat() };
  }
  ringFrame() {
    return { pos: this.local(0, 0, 0.6), quat: this.worldQuat(), radius: (this.world ? this.width : 6) * this.worldScale() };
  }
}

// ---------------------------------------------------------------- framings (the camera rule: never look down)
function shotLocal(l: Ladder, p: [number, number, number], tg: [number, number, number], fov: number): Shot {
  const pos = l.local(...p);
  const target = l.local(...tg);
  if (target.y < pos.y) target.y = pos.y; // the camera rule
  return { pos, target, fov, focus: pos.distanceTo(target) };
}

export const framings = {
  /** rung i and both its plates, level, centred between PAYOUT and TOP RUNG?; u (0..1) drifts the camera */
  climb(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i);
    return portrait
      ? shotLocal(l, [-1.7 + u * 0.3, y + 0.4, 12.5 - u * 0.5], [-1.7, y + 1.4, 0], 50)
      : shotLocal(l, [-1.2 + u * 0.4, y + 0.3, 9.6 - u * 0.5], [-1.2, y + 0.8, 0], 34);
  },
  /** closer on rung i's two plates */
  plates(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i) + LADDER.plateLift;
    return portrait
      ? shotLocal(l, [-2.4 + u * 0.3, y, 6.4], [-2.4, y + 0.15, 0], 48)
      : shotLocal(l, [-1.4 + u * 0.3, y - 0.05, 5.6 - u * 0.25], [-1.4, y + 0.05, 0], 36);
  },
  /**
   * THE "IN THE DARK" FRAME (D's loop repeats it exactly, one rung higher): the climber on rung i alone in its
   * own pool of light, a little from below and to the right; rung i−1's lit PAYOUT at the lower left; the dark
   * rungs above rising into the cloud. u (0..1) is a slow push across the shot.
   */
  dark(l: Ladder, i: number, portrait: boolean, u = 0): Shot {
    const y = l.rungY(i);
    return portrait
      ? shotLocal(l, [-2.7 + u * 0.1, y - 1.25, 14.0 - u * 0.4], [-2.7, y + 1.35, 0], 54)
      : shotLocal(l, [-4.3 + u * 0.25, y - 0.85, 6.6 - u * 0.45], [-2.0, y + 1.05, 0], 46);
  },
};

/** the cloud's notches in the "In the dark" frame: its base above rung i, before the first "dark" and after each */
export const DARK_CLOUD = [2.9, 2.5, 2.2, 2.0, 1.85] as const;

/**
 * THE "IN THE DARK" SHOT, as a function of time (hook 1 at 44.66 on rung 5; D's loop "right back here" on
 * rung 6 by construction): the camera (framings.dark with u = the push across [tIn, tOut]) and the cloud's base,
 * which closes a notch on each time in `darks` (DARK_CLOUD). `cloudY` is WORLD y (pass it to A's night as the
 * cloud base, minus the roof's world y if that isn't 0); `cloudLocal` is ladder-local y.
 */
export function darkShot(l: Ladder, i: number, portrait: boolean, tIn: number, tOut: number, darks: number[], t: number, ft = t) {
  const u = Math.min(1, Math.max(0, (t - tIn) / Math.max(1e-6, tOut - tIn)));
  const shot = framings.dark(l, i, portrait, u);
  let k = 0;
  for (const d of darks) if (ft >= d) k++;
  const cloudLocal = l.rungY(i) + DARK_CLOUD[Math.min(k, DARK_CLOUD.length - 1)];
  return { shot, cloudLocal, cloudY: l.local(0, cloudLocal, 0).y, notch: k };
}

export function ladderShot(l: Ladder, kind: keyof typeof framings, i: number, portrait: boolean, u = 0): Shot {
  return framings[kind](l, i, portrait, u);
}
