import * as THREE from 'three';
import type { Clock } from '../../motion/video.ts';
import { WL } from '../songs/life/palette.ts';
import { NOISE } from '../glsl/common.glsl.ts';

/**
 * THE DAWN and THE HALL'S LIGHT (No. 19 "Where There's Life"; builder A owns it; wl-hall.ts re-exports all of
 * it, so import from '../../../heroes/wl-hall.ts'). The only light in the film is the sun's: before sunrise a
 * cool grey skylight through the windows; then the real sunrise, keyed to the song, coming in low through the
 * great east window and the tall south sash windows, raking across the hanging. Its patches, window-bar
 * shadows and shafts are ANALYTIC: every shader computes `sunMask(p)` (is p lit through a window opening, past
 * its glazing bars?) from the hall's real geometry, so every material agrees at any scale, with no shadow maps.
 *
 * Units: metres; x east (west wall x = 0, east wall x = HALL.len), y up (floor 0), z south (north wall z = 0,
 * south wall z = HALL.width). The hanging is on the north wall, facing south; the south wall has the windows.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { dawn, initDawn, DAWN_STEPS, HALL, HALL_U, HALL_GLSL, setHallLight, hallGrade, wlLit } from wl-hall.ts
 *
 *   initDawn(ctx.clock)          once in every section's setup (idempotent): resolves the steps' word times
 *   const d = dawn(t)            → {
 *       m,                       // the morning so far: 0 pre-dawn … 7 the sun over the sill (DAWN_STEPS[].m)
 *       step,                    // how many steps have passed (0..7)
 *       sunDir: Vector3,         // unit vector TOWARD the sun (world)
 *       alt, az,                 // the sun's altitude and azimuth (radians; az from east toward south)
 *       sun: Color,              // the sun's light (linear, × intensity; black before sunrise)
 *       sky: Color,              // the cool skylight through the windows (linear fill)
 *       east: Color,             // the warm horizon glow through the east-facing glass (linear)
 *       bounce: Color,           // warm light bounced off the sunlit floor
 *       horizon, zenith: Color,  // the sky outside (display linear, for the windows' view)
 *       glow,                    // 0..1 the horizon's warm band
 *       exposure,                // a suggested exposure for this moment (hallGrade uses it)
 *     }
 *   setHallLight(t)              writes dawn(t) into HALL_U (every wl material reads it). The hall calls it in
 *                                its update(); a section without the hall calls it itself once per sub-frame.
 *   HALL_U                       the shared uniforms object: spread it into your ShaderMaterial's uniforms
 *                                (`uniforms: { ...HALL_U, ... }`: same objects, so one write updates everything)
 *   HALL_GLSL                    the lighting every wl shader shares (include it after your uniforms):
 *       float sunMask(vec3 p)                        1 where the sun reaches p through a window, past its bars
 *       vec3  hallIrr(vec3 p, vec3 n)                irradiance at p (sun × mask × n·L + skylight + glow + bounce)
 *       vec3  hallIrrSoft(vec3 p, vec3 n, float w)   the same with the diffuse wrapped by w (wool, linen)
 *       vec3  hallSpec(vec3 p, vec3 n, vec3 v, float rough)   specular radiance (the sun's glint + the windows)
 *       vec3  hallTrans(vec3 p, vec3 n)              light arriving from BEHIND a surface facing n (through linen)
 *       vec3  hallKey(vec3 p, out float frac)        the key direction at p (the sun where it's lit, else the
 *                                                    soft window light) and its share of the light (0..1)
 *       float hallAir(vec3 ro, vec3 rd, float tmax, float jitter)  in-scattered sunlight along a ray (shafts)
 *   sunAt(p, t) → 0..1           the same window test in JS (choose framings where the sun falls)
 *   hallGrade(cin, t, o?)        the film's grade at time t (exposure from the dawn, cool → warm), for every shot;
 *                                o.meter = { p, n } meters the exposure on the shot's subject (recommended)
 *   irrAt(p, n, t)               the light (luminance) on a surface, in JS
 *   wlLit(material)              patch a MeshStandard/Physical material (a label, a bench) so the hall's sun
 *                                reaches it only through the windows (adds the analytic sunMask to its light)
 *
 * THE STEPS (the morning rises a notch each time a fate is un-written; keyed to sung words, never bare times):
 * see DAWN_STEPS below. To move a step, change its word key there. Between steps the light keeps rising slowly.
 */

// ---------------------------------------------------------------- the hall's geometry (shared by every shader)
export const HALL = {
  /** west wall x = 0 → east wall x = len */
  len: 48,
  /** north wall z = 0 → south wall z = width */
  width: 11,
  /** ceiling */
  height: 8,
  /** wall thickness at the windows (the reveals that clip low sun) */
  wall: 0.32,
  /** the tall south sash windows: centres (x), sill, top, width, panes (cols × rows) and bar width */
  south: { x: [6, 13, 20, 27, 34, 41], sill: 1.2, top: 6.2, w: 2.0, cols: 3, rows: 6, bar: 0.035 },
  /** the great east window: centre z, width, sill, top, panes and mullion width */
  east: { z: 5.5, w: 3.6, sill: 0.6, top: 6.4, cols: 4, rows: 8, bar: 0.05 },
};

/**
 * THE SUN IN THE HALL'S WIDES (sweep 10 round 11, critic 10 row 2 / W1): in the two sunlit gallery wides (v3's hall,
 * 132.2-135.1, both aspects; ch2's hall, 183.7-190.3, 16:9) the room was one tone across wall, floor and air, the beams
 * flat black strips. A section's hall shot may call `setHallRake(shot)` after hall.update (setHallLight turns it off
 * every sub-frame, so every other shot draws exactly as before):
 *   `alt`, `az`  the low sun the sashes' light comes in by for this shot (degrees; az from east toward south), fixed
 *                to the room, so the bars move on the screen only as the camera does;
 *   `east`       whether the great east window throws the rake too (the south sashes always do);
 *   `top`        the light comes through the windows only up to this height (m; the upper sashes are shaded by the
 *                roofs across the street), so the barred patches lie on the floor and stop short of the hanging;
 *   `k`          the patches' light (× the dawn's sun colour at this time);
 *   `amb`        × the soft light on the floor, the walls and the ceiling in this shot (below 1 the room's shade
 *                deepens, so the bars read without the frame growing brighter: keep the mean luma within 3 levels);
 *   `beam`       the light bounced up from the sunlit floor onto the roof beams' undersides and the lower half of
 *                their sides (× the dawn's sun colour; their tops stay dark), so they read as timber;
 *   `air`        × the sunlit air's strength in this shot (the section applies it to hall.air): below 1 the even haze
 *                thins, so the room behind it holds its light and shade.
 * RAKE_SOFT is the blur of the patches' edges per metre from the window (a low sun's soft bars); RAKE_BAR the glazing
 * bars' width in the raking light (m; the sashes' real bars, 0.035 and 0.05, blur away on the floor at this distance,
 * these read as long soft bars of shade). `&wlsun11=0` = before.
 */
export interface HallRake { alt: number; az: number; east: boolean; top: number; k: number; amb: number; beam: number; air: number }
export const RAKE_SOFT = 0.008;
export const RAKE_BAR = { south: 0.09, east: 0.11 };
/** the beams' bounced light: × on their undersides, × on the lower half of their sides */
export const BEAM_LIFT = { under: 1.0, side: 0.6 };
 /** the treeline as a band (HALL_U.uTree): its height (radians above the eye's level) and its colour (× the horizon's,
 * × the sun's): a warm dark, never the zenith's blue; `still` how much of the old glass's wobble it loses (its edge then
 * reads as one line, not lumps). `&wltree11=0` = before */
export const TREE_BAND = { el: 0.027, wave: 0.004, horizon: 0.05, sun: 0.004, still: 0.75 };
export const TREE11_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wltree11') === '0');
export const SUN11_ON = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wlsun11') === '0');

/** the hanging stands this far off the wall (wl-hall HANGING.off; the lamps aim at it) */
const HANGING_OFF_FOR_AIM = 0.07;

// ---------------------------------------------------------------- THE STEPS
/**
 * Each step eases in from its word over `dur` s (70% of its rise) while the light drifts up slowly between the
 * previous step and this one (the other 30%). `end: true` keys the word's END. Order matters (m = step index).
 */
export const DAWN_STEPS = [
  /** v1 "lived.": the first warm light on the horizon (no direct sun yet) */
  { name: 'lived', m: 1, sec: 'v1', line: 'Easy call. But she lived. Walked with a limp all her days', word: 'lived', fb: 33.46, dur: 2.6 },
  /** ch1 "Rise": the sun's first edge over the roofs: through the east window a gold band along the floor and a
   *  low raking sliver down the west half of the north wall (Panels 1–2: B's needle holes catch it) */
  { name: 'rise1', m: 2, sec: 'ch1', line: 'Rise to the occasion, humanity', word: 'Rise', fb: 107.96, dur: 3.2 },
  /** v3 "here (we still can be)": a shaft through the first south window; the far west wall catches the sun */
  { name: 'here', m: 3, sec: 'v3', line: 'Two said "launch." One said "no." One voice, and here we still can be', word: 'here', fb: 132.3, dur: 2.4 },
  /** alone "You're not alone!": the sun down the hall onto the back of the crossing screen (through the linen) */
  { name: 'notAlone', m: 4, sec: 'alone', line: "You're not alone!", word: "You're", fb: 161.06, dur: 0.9 },
  /** ch2 "Where (there's life)": over the chorus the sun swings round onto Panels 6 and 7 (warm daylight) */
  { name: 'ch2', m: 4.6, sec: 'ch2', line: "Where there's life, there's hope", word: 'Where', fb: 163.16, dur: 14 },
  /** bridge "And (when you've spoken up)": full sun on Panel 7 */
  { name: 'bridge', m: 4.8, sec: 'bridge', line: "And when you've spoken up and done all you can do", word: 'And', fb: 191.0, dur: 4 },
  /** the key change's full-band hit (the first snare after the spoken "nothing." ends: +0.30 s = 239.26,
   *  measured by wl-d): full morning floods the hall */
  { name: 'keyChange', m: 5, sec: 'prayer', line: 'But we will not put our last hope in doing nothing.', word: 'nothing', end: true, lag: 0.3, fb: 239.26, dur: 1.4 },
  /** final "Rise": the sun climbs in the east window behind the frame (wl-e) */
  { name: 'rise3', m: 6, sec: 'final', line: 'Rise to the occasion, humanity', word: 'Rise', fb: 262.72, dur: 7.0 },
  /** outro "And win.": the sun clears the sill */
  { name: 'win', m: 7, sec: 'outro', line: 'And win.', word: 'And', fb: 280.92, dur: 5.0 },
] as const;

/**
 * The morning at each value of m. alt/az in degrees (az from east toward south: negative = north of east, so
 * the first light only comes through the east window). Through the low east window the sun rakes down the
 * whole hall: at az ≈ 5° it lands on the west end of the north wall, at ≈ 9° on Panels 1–4 and the BACK of the
 * crossing screen (C's reveal), at ≈ 26–29° on Panels 6–7 (ch2, the bridge); the south windows throw their
 * barred patches on the floor and, from the final chorus, on the west half of the north wall. sun / sky / east
 * are [display hex, intensity]; exposure is a suggestion for the grade.
 */
const KEYS = [
  { m: 0, alt: -6, az: -12, sun: ['#000000', 0], sky: [WL.predawn, 1.25], east: ['#9A8C9E', 0.5], bounce: 0, horizon: '#6E6474', zenith: '#22263A', glow: 0.12, exposure: 0.9 },
  { m: 1, alt: -2.4, az: -9, sun: ['#000000', 0], sky: ['#6A6C80', 1.2], east: ['#F0A262', 1.0], bounce: 0, horizon: '#C88A6A', zenith: '#3A4058', glow: 0.42, exposure: 0.8 },
  { m: 2, alt: 1.6, az: 6, sun: ['#FF9442', 2.4], sky: ['#80838F', 1.1], east: [WL.dawn, 0.34], bounce: 0.08, horizon: '#F2A060', zenith: '#58637E', glow: 0.8, exposure: 0.9 },
  { m: 3, alt: 3.0, az: 8, sun: ['#FFA24E', 2.6], sky: ['#959AA8', 0.8], east: [WL.dawn, 0.34], bounce: 0.12, horizon: '#F6B678', zenith: '#6B7A96', glow: 0.75, exposure: 0.85 },
  { m: 4, alt: 4.0, az: 9, sun: [WL.dawn, 2.8], sky: ['#A8AFBB', 0.6], east: ['#FFC27A', 0.3], bounce: 0.16, horizon: '#F8C88E', zenith: '#7D8DA8', glow: 0.65, exposure: 0.8 },
  { m: 4.6, alt: 5.0, az: 26, sun: ['#FFD6A6', 3.0], sky: ['#B0B8C4', 0.55], east: ['#FFD49A', 0.3], bounce: 0.18, horizon: '#F9D09C', zenith: '#8696B0', glow: 0.6, exposure: 0.8 },
  { m: 4.8, alt: 5.5, az: 29, sun: ['#FFDDB2', 3.1], sky: ['#B4BCC8', 0.55], east: [WL.sun, 0.3], bounce: 0.19, horizon: '#FAD6A4', zenith: '#8A9AB4', glow: 0.58, exposure: 0.78 },
  { m: 5, alt: 6.0, az: 22, sun: ['#FFE0B8', 3.2], sky: [WL.skylight, 0.55], east: [WL.sun, 0.3], bounce: 0.2, horizon: '#FAD9A8', zenith: '#8C9CB6', glow: 0.55, exposure: 0.74 },
  { m: 6, alt: 8.0, az: 18, sun: [WL.sun, 3.3], sky: ['#BEC6D2', 0.55], east: [WL.sun, 0.3], bounce: 0.22, horizon: '#FCE2B8', zenith: '#94A4BE', glow: 0.5, exposure: 0.7 },
  { m: 7, alt: 10.0, az: 16, sun: ['#FFE8C6', 3.4], sky: ['#C4CBD5', 0.55], east: [WL.sun, 0.3], bounce: 0.24, horizon: '#FDE8C4', zenith: '#9AAAC2', glow: 0.45, exposure: 0.68 },
] as const;

// ---------------------------------------------------------------- the clock
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
let stepT: number[] = DAWN_STEPS.map((s) => s.fb);

/** resolve the steps' word times from the aligned timing (call in setup; cheap and idempotent) */
export function initDawn(clock: Clock) {
  stepT = DAWN_STEPS.map((s) => {
    const line = clock.linesIn(s.sec).find((l) => norm(l.text) === norm(s.line));
    const w = line?.words.find((x) => norm(x.text) === norm(s.word));
    if (!w) return s.fb;
    const lag = 'lag' in s ? s.lag : 0;
    return ('end' in s && s.end ? (w.t1 ?? s.fb - lag) : w.t0) + lag;
  });
}
/** the resolved step times (seconds), in order */
export const dawnTimes = () => stepT.slice();

const sstep = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3));

/** the morning m(t): 0 … 7 (fractional), rising slowly between steps and in eased notches on the words */
export function morning(t: number) {
  let m = 0;
  for (let i = 0; i < stepT.length; i++) {
    const t0 = i === 0 ? 0 : stepT[i - 1];
    const dm = DAWN_STEPS[i].m - (i === 0 ? 0 : DAWN_STEPS[i - 1].m);
    const drift = sstep((t - t0) / Math.max(1, stepT[i] - t0));
    const notch = easeOut((t - stepT[i]) / DAWN_STEPS[i].dur);
    m += dm * (0.25 * drift + 0.75 * notch);
  }
  return m;
}

const cHex = (hex: string) => new THREE.Color(hex);
const mixC = (a: THREE.Color, b: THREE.Color, k: number) => a.clone().lerp(b, k);
/**
 * THE GALLERY'S LAMPS (sweep 8): before the sun there is a row of swan-neck picture lamps over the hanging, amber as
 * everything human in this film: the cloth glows in a dark room, and the dawn takes over from them. `ROW` is where
 * they stand (world m): `x0` + k·`pitch` within `spans`, at height `y`, `z` off the north wall, aimed at the cloth's
 * middle `aimY`; `cone` the hood's cut-off (cos, soft → hard); `power` their light at m (the morning, see KEYS);
 * they go out as the sun comes round.
 */
/** ROW_SPILL's shape (sweep 10 round 9): `up` = from where to where above a lamp (the sine of the angle up from it) the
 * spill comes in, `soft` m² added to the distance² (larger = a broader, flatter glow), `hood` m² (distance²) inside which a lamp's own
 * hood gets none of it. Its strength is HALL_U.uRowSpill,
 * set by a section after hall.update (0 = none) */
export const ROW_SPILL = { up: [-0.25, 0.6] as [number, number], soft: 0.35, hood: [0.02, 0.15] as [number, number] };
export const ROW = {
  x0: 4.1, pitch: 1.6, y: 2.42, z: 0.95, aimY: 1.5, cone: [0.5, 0.92] as [number, number],
  spans: [[3.2, 27.4], [31.1, 42.4]] as [number, number][],
  col: new THREE.Color(1.0, 0.70, 0.40),
  /** [m, power] */
  power: [[0, 0.62], [1, 0.62], [2, 0.5], [3, 0.26], [4, 0.1], [4.6, 0.0], [7, 0.0]] as [number, number][],
};
/** the sky's gain through the windows over the morning: 1 up to m `from`, down to `to` by m `at` */
const SKY_GAIN = { from: 3, at: 6, to: 0.55 };
const ROW_QP = typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlrow') ? Number(new URLSearchParams(location.search).get('wlrow')) : 1;
export function rowPower(m: number) {
  const P = ROW.power;
  for (let i = 0; i + 1 < P.length; i++) if (m <= P[i + 1][0]) return ROW_QP * (P[i][1] + ((P[i + 1][1] - P[i][1]) * (m - P[i][0])) / (P[i + 1][0] - P[i][0]));
  return 0;
}
const ROW_AXIS = new THREE.Vector3(0, ROW.aimY - ROW.y, HANGING_OFF_FOR_AIM - ROW.z).normalize();
/**
 * THE LAMPS' POOL ON THE CLOTH (sweep 10 round 3, look row 4): each picture lamp throws a pool down the cloth, so the
 * hanging reads as a lit object in a room and not as an evenly lit strip. It shapes the lamps' light only (the hall's
 * cool fill is untouched, so the falloff goes cooler as it goes darker), and only in the shaders: the exposure meter
 * (`rowE`) reads the even row as before, so no shot's exposure moves.
 *   `between` how far the light dips midway between two lamps at the cloth's top edge (0 = even);
 *   `merge`   the share of that dip left at the hem (the pools spread and run together on the way down);
 *   `hem`     how far the light dips from the top edge to the hem (0 = even);
 *   `heart`   x the light under a lamp at the top edge (set so the picture's band, mid-cloth, keeps its mean: with
 *             these numbers 1.01 x the even row; the lamps are about a third of the cloth's light, so a pixel moves by 5-10%);
 *   `y`       world y the falloff runs between (just under the hem, just over the top edge);
 *   `reach`   the pool applies this near the north wall (m off it: whole, gone).
 * A/B without editing: `--q "&wlpool=0"` is the even row (the before); `&wlpool=2` doubles the falloff.
 */
export const ROW_POOL = {
  between: 0.55, merge: 0.4, hem: 0.48, heart: 1.65,
  y: [1.24, 1.84] as [number, number], reach: [0.3, 0.7] as [number, number],
};
const ROW_POOL_QP = typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlpool') ? Number(new URLSearchParams(location.search).get('wlpool')) : 1;
/** the row's light on a surface at p facing n, per unit power */
export function rowE(p: THREE.Vector3Like, n: THREE.Vector3Like) {
  let e = 0;
  const i0 = Math.floor((p.x - ROW.x0) / ROW.pitch);
  for (let k = -2; k <= 3; k++) {
    const x = ROW.x0 + (i0 + k) * ROW.pitch;
    if (!ROW.spans.some(([a, b]) => x >= a && x <= b)) continue;
    const dx = x - p.x, dy = ROW.y - p.y, dz = ROW.z - p.z;
    const r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2);
    const ndl = Math.max(0, (n.x * dx + n.y * dy + n.z * dz) / r);
    const ca = -(ROW_AXIS.x * dx + ROW_AXIS.y * dy + ROW_AXIS.z * dz) / r;
    const u = Math.min(1, Math.max(0, (ca - ROW.cone[0]) / (ROW.cone[1] - ROW.cone[0])));
    e += (ndl * u * u * (3 - 2 * u)) / (r2 + 0.02);
  }
  return e;
}

/** A/B (sweep 7, window 10): `?wlfill=m:k[,m:k…]` scales the skylight in the hall (the fill: sky, and the room's
 * bounce of it) at key m by k, e.g. `?wlfill=2:0.6,3:0.8` (the sun's arrival on "Rise" and v3 "here") */
const FILL_QP: Record<number, number> =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('wlfill')
    ? Object.fromEntries((new URLSearchParams(location.search).get('wlfill') ?? '').split(',').map((s) => s.split(':').map(Number)))
    : {};
const KC = KEYS.map((k) => ({
  sun: cHex(k.sun[0] as string).multiplyScalar(k.sun[1] as number),
  sky: cHex(k.sky[0] as string).multiplyScalar((k.sky[1] as number) * (FILL_QP[k.m] ?? 1)),
  east: cHex(k.east[0] as string).multiplyScalar(k.east[1] as number),
  horizon: cHex(k.horizon),
  zenith: cHex(k.zenith),
}));

export interface Dawn {
  m: number;
  step: number;
  sunDir: THREE.Vector3;
  alt: number;
  az: number;
  sun: THREE.Color;
  sky: THREE.Color;
  east: THREE.Color;
  bounce: THREE.Color;
  room: THREE.Color;
  horizon: THREE.Color;
  zenith: THREE.Color;
  glow: number;
  exposure: number;
}

/** how much of the skylight and the sun the dark room bounces back as fill (lime-wash was 0.32 and 0.05) */
const ROOM_SKY = 0.14;
const ROOM_SUN = 0.035;
/** THE DAWN at song time t (pure) */
export function dawn(t: number): Dawn {
  const m = Math.min(KEYS[KEYS.length - 1].m, Math.max(0, morning(t)));
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].m <= m) i++;
  const f = Math.min(1, Math.max(0, (m - KEYS[i].m) / (KEYS[i + 1].m - KEYS[i].m)));
  const A = KEYS[i];
  const B = KEYS[i + 1];
  const lerp = (a: number, b: number) => a + (b - a) * f;
  const alt = THREE.MathUtils.degToRad(lerp(A.alt, B.alt));
  const az = THREE.MathUtils.degToRad(lerp(A.az, B.az));
  const sunDir = new THREE.Vector3(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)).normalize();
  // the disc clears the roofs at about +1°: below that the direct light fades out (and reddens)
  const clear = sstep((THREE.MathUtils.radToDeg(alt) - 0.4) / 1.4);
  const sun = mixC(KC[i].sun, KC[i + 1].sun, f).multiplyScalar(clear);
  const sky = mixC(KC[i].sky, KC[i + 1].sky, f);
  const east = mixC(KC[i].east, KC[i + 1].east, f);
  const bounce = sun.clone().multiplyScalar(lerp(A.bounce, B.bounce) * 0.25);
  // the room's own fill: the skylight and the sun's patches bounced off the dark plaster and the oak (warm and little)
  const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
  const room = sky.clone().multiplyScalar(ROOM_SKY).add(new THREE.Color(1, 0.86, 0.72).multiplyScalar(lum(sun) * ROOM_SUN));
  let step = 0;
  for (const s of stepT) if (t >= s) step++;
  return {
    m,
    step,
    sunDir,
    alt,
    az,
    sun,
    sky,
    east,
    bounce,
    room,
    horizon: mixC(KC[i].horizon, KC[i + 1].horizon, f),
    zenith: mixC(KC[i].zenith, KC[i + 1].zenith, f),
    glow: lerp(A.glow, B.glow),
    exposure: lerp(A.exposure, B.exposure),
  };
}

// ---------------------------------------------------------------- the sun's reach, in JS (for framing)
const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const rectJ = (qx: number, qy: number, w: number, h: number, s: number) => sm(-s, s, qx) * sm(-s, s, w - qx) * sm(-s, s, qy) * sm(-s, s, h - qy);
const barsJ = (qx: number, qy: number, w: number, h: number, cols: number, rows: number, bar: number, s: number) => {
  const cw = w / cols;
  const ch = h / rows;
  const fx = ((qx % cw) + cw) % cw;
  const fy = ((qy % ch) + ch) % ch;
  const dx = Math.min(fx, cw - fx);
  const dy = Math.min(fy, ch - fy);
  return sm(bar / 2 - s, bar / 2 + s, dx) * sm(bar / 2 - s, bar / 2 + s, dy);
};
/**
 * The same test as the shaders' sunMask(p), in JS: 0..1, how much the sun reaches world point p at time t
 * through the windows (without the glass ripple). Use it to choose framings where the sun falls.
 */
export function sunAt(p: THREE.Vector3Like, t: number, bars = true): number {
  const d = dawn(t);
  if (d.sun.r + d.sun.g + d.sun.b < 1e-4) return 0;
  const L = d.sunDir;
  let m = 0;
  if (L.z > 0.002) {
    const ti = (HALL.width - p.z) / L.z;
    const tg = (HALL.width + HALL.wall * 0.45 - p.z) / L.z;
    const to = (HALL.width + HALL.wall - p.z) / L.z;
    const s = ti * 0.006 + 0.003;
    const S = HALL.south;
    for (const xc of S.x) {
      const ox = xc - S.w / 2;
      const w = S.w;
      const h = S.top - S.sill;
      const r =
        rectJ(p.x + L.x * ti - ox, p.y + L.y * ti - S.sill, w, h, s) *
        rectJ(p.x + L.x * to - ox, p.y + L.y * to - S.sill, w, h, s) *
        (bars ? barsJ(p.x + L.x * tg - ox, p.y + L.y * tg - S.sill, w, h, S.cols, S.rows, S.bar, s * 0.6) : 1);
      m = Math.max(m, r);
    }
  }
  if (L.x > 0.002) {
    const ti = (HALL.len - p.x) / L.x;
    const tg = (HALL.len + HALL.wall * 0.45 - p.x) / L.x;
    const to = (HALL.len + HALL.wall - p.x) / L.x;
    const s = ti * 0.006 + 0.003;
    const E = HALL.east;
    const oz = E.z - E.w / 2;
    const w = E.w;
    const h = E.top - E.sill;
    const r =
      rectJ(p.z + L.z * ti - oz, p.y + L.y * ti - E.sill, w, h, s) *
      rectJ(p.z + L.z * to - oz, p.y + L.y * to - E.sill, w, h, s) *
      (bars ? barsJ(p.z + L.z * tg - oz, p.y + L.y * tg - E.sill, w, h, E.cols, E.rows, E.bar, s * 0.6) : 1);
    m = Math.max(m, r);
  }
  return m;
}

// ---------------------------------------------------------------- shared uniforms + GLSL
const S = HALL.south;
const E = HALL.east;
export const HALL_U = {
  uSunDir: { value: new THREE.Vector3(1, 0, 0) },
  uSunCol: { value: new THREE.Color(0, 0, 0) },
  uSkyCol: { value: new THREE.Color(0.2, 0.2, 0.25) },
  uEastCol: { value: new THREE.Color(0, 0, 0) },
  uBounceCol: { value: new THREE.Color(0, 0, 0) },
  /** light bounced round the white room (the walls are lime-wash): a soft, nearly neutral fill from everywhere */
  uRoomCol: { value: new THREE.Color(0.05, 0.05, 0.06) },
  uHorizon: { value: new THREE.Color(0.5, 0.45, 0.5) },
  uZenith: { value: new THREE.Color(0.1, 0.1, 0.15) },
  uGlow: { value: 0 },
  /** extra multiplier on the sun reaching backlit linen (C's reveal ramps it); 1 = physical */
  uBacklit: { value: 1 },
  /** the song time (for slow motion of dust, glass ripple) */
  uHallTime: { value: 0 },
  /** dust density in the shafts (sections may tune) */
  uDust: { value: 1 },
  /** the hall's air: how quickly distance hazes (per metre) */
  uFog: { value: 0.009 },
  /** THE STITCHER'S LAMP (sweep 7): a small warm source by the work before sunrise; its colour × power (black = off),
   * its position (world) and its size (m: softens the falloff close to it). setHallLight turns it off every
   * sub-frame; a section that wants it calls setHallLamp after hall.update */
  /** the sky through the windows × this (a section may lower it after hall.update, so the window keeps its colour) */
  uSkyGain: { value: 1 },
  /** THE GALLERY'S LAMPS: colour × power of the row (black when the sun has taken over) */
  uRowCol: { value: new THREE.Color(0, 0, 0) },
  /** the lamps' spill up the wall and onto the ceiling (ROW_SPILL; 0 = none, as before: setHallLight resets it every sub-frame) */
  uRowSpill: { value: 0 },
  uLampCol: { value: new THREE.Color(0, 0, 0) },
  uLampPos: { value: new THREE.Vector3(0, 1, 1) },
  uLampR: { value: 0.12 },
  /** THE SUN IN THE WIDES (HallRake, sweep 10 round 11): the rake's direction toward the sun, its light (black = off), the
   * sashes' lit height, × the soft light on the floor / walls / ceiling, and the beams' bounced light (black = off) */
  uRakeDir: { value: new THREE.Vector3(0, 1, 0) },
  uRakeCol: { value: new THREE.Color(0, 0, 0) },
  uRakeTop: { value: 0 },
  uRakeAmb: { value: 1 },
  /** which openings the rake comes through: (the south sashes, the east window), 1 = yes */
  uRakeWin: { value: new THREE.Vector2(1, 1) },
  uBeamCol: { value: new THREE.Color(0, 0, 0) },
  /** THE TREELINE AS A BAND (sweep 10 round 11, critic 10 W3): 0 = the town's roofs and hills as drawn; 1 = one soft, warm
   * dark band along the horizon (no roof blobs, no blue edge in the glare). A section sets it after hall.update */
  uTree: { value: 0 },
};

/** write dawn(t) into the shared uniforms (once per sub-frame; the hall's update does it) */
export function setHallLight(t: number, d: Dawn = dawn(t)) {
  HALL_U.uSunDir.value.copy(d.sunDir);
  HALL_U.uSunCol.value.copy(d.sun);
  HALL_U.uSkyCol.value.copy(d.sky);
  HALL_U.uEastCol.value.copy(d.east);
  HALL_U.uBounceCol.value.copy(d.bounce);
  HALL_U.uRoomCol.value.copy(d.room);
  HALL_U.uHorizon.value.copy(d.horizon);
  HALL_U.uZenith.value.copy(d.zenith);
  HALL_U.uGlow.value = d.glow;
  HALL_U.uHallTime.value = t;
  HALL_U.uRowCol.value.copy(ROW.col).multiplyScalar(rowPower(d.m));
  HALL_U.uRowSpill.value = 0;
  // the full morning's windows keep their colour: the land, the bars and a warm sky, not a white blank
  HALL_U.uSkyGain.value = d.m <= SKY_GAIN.from ? 1 : Math.max(SKY_GAIN.to, 1 - ((1 - SKY_GAIN.to) * (d.m - SKY_GAIN.from)) / (SKY_GAIN.at - SKY_GAIN.from));
  HALL_U.uLampCol.value.setRGB(0, 0, 0);
  lampMetered = true;
  HALL_U.uRakeCol.value.setRGB(0, 0, 0);
  HALL_U.uRakeAmb.value = 1;
  HALL_U.uBeamCol.value.setRGB(0, 0, 0);
  HALL_U.uTree.value = 0;
  return d;
}

/** THE SUN IN THE WIDES (HallRake): a section's sunlit hall shot calls this after hall.update; off with &wlsun11=0 */
const RAKE_QP = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlrake') : null;
export function setHallRake(base: HallRake, d: Dawn): HallRake | null {
  if (!SUN11_ON) return null;
  // `&wlrake=alt:az:top:k:amb:beam:air` tries other values in every raking shot (an empty field keeps the shot's own)
  const q = RAKE_QP ? RAKE_QP.split(':') : [];
  const keys = ['alt', 'az', 'top', 'k', 'amb', 'beam', 'air'] as const;
  const r = { ...base };
  keys.forEach((k, i) => { if (q[i] !== undefined && q[i] !== '' && Number.isFinite(Number(q[i]))) r[k] = Number(q[i]); });
  const alt = THREE.MathUtils.degToRad(r.alt);
  const az = THREE.MathUtils.degToRad(r.az);
  HALL_U.uRakeDir.value.set(Math.cos(alt) * Math.cos(az), Math.sin(alt), Math.cos(alt) * Math.sin(az)).normalize();
  HALL_U.uRakeCol.value.copy(d.sun).multiplyScalar(r.k);
  HALL_U.uRakeTop.value = r.top;
  HALL_U.uRakeAmb.value = r.amb;
  HALL_U.uRakeWin.value.set(1, r.east ? 1 : 0);
  HALL_U.uBeamCol.value.copy(d.sun).multiplyScalar(r.beam);
  return r;
}

/** whether the lamp's light counts in the exposure meter (irrAt): true = the meter keys the lit subject (the lamp
 * replaces some of the exposure); false = the meter keys the hall's ambient and the lamp lights over it (its pool
 * reads brighter than the room). Reset to true every sub-frame with the lamp. */
let lampMetered = true;

/** the lamp's light: a candle-warm flame (linear) */
export const LAMP_COL = new THREE.Color(1.0, 0.56, 0.24);
/**
 * Light the stitcher's lamp at world point `pos` for this sub-frame (after hall.update, which turns it off): `power`
 * scales its light (irradiance at 1 m, × LAMP_COL; 0 = off), `r` its size (m). Its pool falls off with the square
 * of the distance and rakes across the cloth from the side it stands on, so the weave and the stitches' relief read
 * (the stitches' shadows lean away from it: hallKey). Read by every wl shader, the exposure meter (irrAt) and the
 * glints of gold (hallSpec).
 */
/** A/B and tuning: `?wllamp=k[,dx,dy,out]` overrides a section's lamp (k: its share of the subject's light; 0 = off) */
export const LAMP_QP: number[] | null =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('wllamp')
    ? (new URLSearchParams(location.search).get('wllamp') ?? '0').split(',').map(Number)
    : null;
/**
 * Light the stitcher's lamp for a shot: standing at world point `pos`, as bright as it needs to be to add `k` × the
 * hall's light at time `t0` to the shot's subject (point `subj` facing `n`). A fixed moment, so the power is fixed and
 * the rising dawn outgrows the lamp. Call after hall.update (the lamp is off then, so the hall's light excludes it).
 */
export function lampAt(pos: THREE.Vector3, subj: THREE.Vector3, n: THREE.Vector3, t0: number, k: number, r = 0.12, metered = true, col: THREE.Color = LAMP_COL) {
  if (!(k > 0)) return;
  const amb = irrAt(subj, n, t0);
  const L = new THREE.Vector3().subVectors(pos, subj);
  const r2 = L.lengthSq();
  const ndl = Math.max(0.05, L.normalize().dot(n));
  const lum = col.r * 0.3 + col.g * 0.55 + col.b * 0.15;
  setHallLamp(pos, (k * amb * (r2 + r * r)) / (ndl * lum), r, col, metered);
}
/** the lamp's colour `w` of the way from white light to LAMP_COL's flame (1 = the flame) */
export const lampColour = (w: number) => new THREE.Color(1, 1, 1).lerp(LAMP_COL, Math.min(1, Math.max(0, w)));
/** `metered` false: the exposure meter (irrAt) leaves the lamp out, so it lights over the shot's exposure */
export function setHallLamp(pos: THREE.Vector3Like, power: number, r = 0.12, col: THREE.Color = LAMP_COL, metered = true) {
  lampMetered = metered;
  HALL_U.uLampPos.value.set(pos.x, pos.y, pos.z);
  HALL_U.uLampCol.value.copy(col).multiplyScalar(Math.max(0, power));
  HALL_U.uLampR.value = r;
}

const f = (x: number) => x.toFixed(4);
/**
 * THE PAGE KEY (sweep 10 round 11, cold page): a comment, different on every page, at the head of every wl shader.
 * Chrome keeps the shader programs a page compiled and hands them to the next page of the same browser that asks for
 * the same source; on this GPU a program reused that way computes sin() of large numbers a hair differently, and the
 * floor's and the linen's sin-hash randoms (`fract(sin(x) * 43758.5)`) blow that up into other board tones and another
 * weave (up to 64/255). Releases draw every chunk on its browser's first page, so the film was designed, reviewed and
 * released with the freshly compiled look; this key makes every page compile afresh and draw that look. It is a
 * comment only: no pixel depends on it (each frame is still a function of film time alone).
 */
const PAGE_KEY = Math.random().toString(36).slice(2);
export const HALL_GLSL = /* glsl */ `
// page ${PAGE_KEY} (THE PAGE KEY above: every page compiles its own programs)
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uEastCol; uniform vec3 uBounceCol;
uniform vec3 uRoomCol; uniform vec3 uHorizon; uniform vec3 uZenith; uniform float uGlow; uniform float uBacklit; uniform float uHallTime; uniform float uDust; uniform float uFog;
uniform vec3 uLampCol; uniform vec3 uLampPos; uniform float uLampR; uniform vec3 uRowCol; uniform float uSkyGain; uniform float uRowSpill;
uniform vec3 uRakeDir; uniform vec3 uRakeCol; uniform float uRakeTop; uniform float uRakeAmb; uniform vec3 uBeamCol; uniform vec2 uRakeWin; uniform float uTree;
#ifndef WL_NOISE
#define WL_NOISE
${NOISE}
#endif
// one bad pixel (a NaN) would blank the whole frame through the bloom: every wl shader's output goes through this
#ifndef WL_NAN
#define WL_NAN vec3(0.0)
#endif
vec3 wlSafe(vec3 c){ return (any(isnan(c)) || any(isinf(c))) ? WL_NAN : clamp(c, 0.0, 1.0e4); }
const float HALL_LEN = ${f(HALL.len)};
const float HALL_W = ${f(HALL.width)};
const float HALL_H = ${f(HALL.height)};
const float HALL_WALL = ${f(HALL.wall)};
// one window opening: q = the hit point in the window's plane, measured from its bottom-left (m)
float wlRect(vec2 q, vec2 size, float soft){
  vec2 a = smoothstep(vec2(-soft), vec2(soft), q) * smoothstep(vec2(-soft), vec2(soft), size - q);
  return a.x * a.y;
}
float wlBars(vec2 q, vec2 size, vec2 panes, float bar, float soft){
  vec2 cell = size / panes;
  vec2 fq = mod(q, cell);
  vec2 d = min(fq, cell - fq);
  vec2 b = smoothstep(vec2(bar * 0.5 - soft), vec2(bar * 0.5 + soft), d);
  return b.x * b.y;
}
// old wavy glass: the light through each pane ripples a little (slow, so it doesn't flicker)
float wlGlass(vec2 q){
  return 0.9 + 0.2 * vnoise(vec3(q * vec2(3.1, 2.3), 0.37));
}
float sunMask(vec3 p){
  if (uSunCol.r + uSunCol.g + uSunCol.b < 1e-4) return 0.0;
  vec3 L = uSunDir;
  float m = 0.0;
  // the south sash windows (inner face z = HALL_W, glass halfway into the reveal, outer face + HALL_WALL)
  if (L.z > 0.002) {
    float ti = (HALL_W - p.z) / L.z;
    float tg = (HALL_W + HALL_WALL * 0.45 - p.z) / L.z;
    float to = (HALL_W + HALL_WALL - p.z) / L.z;
    if (ti > 0.0) {
      vec3 hi = p + L * ti; vec3 hg = p + L * tg; vec3 ho = p + L * to;
      float soft = ti * 0.006 + 0.003;
      vec2 size = vec2(${f(S.w)}, ${f(S.top - S.sill)});
      for (int i = 0; i < ${S.x.length}; i++) {
        float xc = ${`float[${S.x.length}](${S.x.map((x) => f(x)).join(',')})`}[i];
        vec2 o = vec2(xc - ${f(S.w / 2)}, ${f(S.sill)});
        vec2 qi = hi.xy - o;
        if (qi.x < -0.3 || qi.x > size.x + 0.3) continue;
        vec2 qg = hg.xy - o; vec2 qo = ho.xy - o;
        float r = wlRect(qi, size, soft) * wlRect(qo, size, soft) * wlBars(qg, size, vec2(${S.cols}.0, ${S.rows}.0), ${f(S.bar)}, soft * 0.6) * wlGlass(qg);
        m = max(m, r);
      }
    }
  }
  // the great east window (inner face x = HALL_LEN)
  if (L.x > 0.002) {
    float ti = (HALL_LEN - p.x) / L.x;
    float tg = (HALL_LEN + HALL_WALL * 0.45 - p.x) / L.x;
    float to = (HALL_LEN + HALL_WALL - p.x) / L.x;
    if (ti > 0.0) {
      vec3 hi = p + L * ti; vec3 hg = p + L * tg; vec3 ho = p + L * to;
      float soft = ti * 0.006 + 0.003;
      vec2 size = vec2(${f(E.w)}, ${f(E.top - E.sill)});
      vec2 o = vec2(${f(E.z - E.w / 2)}, ${f(E.sill)});
      vec2 qi = hi.zy - o; vec2 qg = hg.zy - o; vec2 qo = ho.zy - o;
      float r = wlRect(qi, size, soft) * wlRect(qo, size, soft) * wlBars(qg, size, vec2(${E.cols}.0, ${E.rows}.0), ${f(E.bar)}, soft * 0.6) * wlGlass(qg * 0.8 + 3.0);
      m = max(m, r);
    }
  }
  return m;
}
// THE SUN IN THE WIDES (HallRake, sweep 10 round 11): the south sashes' barred light by the shot's own low sun
// (uRakeDir), up to the lit height uRakeTop; only the floor, walls, ceiling and beams read it, only where uRakeCol > 0
bool wlRakeOn(){ return uRakeCol.r + uRakeCol.g + uRakeCol.b > 1e-5; }
float wlRakeMask(vec3 p){
  vec3 L = uRakeDir;
  float m = 0.0;
  // the south sashes, lit up to uRakeTop
  if (uRakeWin.x > 0.5 && L.z > 0.002) {
    float ti = (HALL_W - p.z) / L.z;
    float tg = (HALL_W + HALL_WALL * 0.45 - p.z) / L.z;
    float to = (HALL_W + HALL_WALL - p.z) / L.z;
    if (ti > 0.05) {  // a window never lights its own wall's face
      vec3 hi = p + L * ti; vec3 hg = p + L * tg; vec3 ho = p + L * to;
      float soft = ti * ${f(RAKE_SOFT)} + 0.003;
      vec2 size = vec2(${f(S.w)}, max(uRakeTop - ${f(S.sill)}, 0.0));
      for (int i = 0; i < ${S.x.length}; i++) {
        float xc = ${`float[${S.x.length}](${S.x.map((x) => f(x)).join(',')})`}[i];
        vec2 o = vec2(xc - ${f(S.w / 2)}, ${f(S.sill)});
        vec2 qi = hi.xy - o;
        if (qi.x < -0.6 || qi.x > size.x + 0.6) continue;
        vec2 qg = hg.xy - o; vec2 qo = ho.xy - o;
        float r = wlRect(qi, size, soft) * wlRect(qo, size, soft) * wlBars(qg, vec2(${f(S.w)}, ${f(S.top - S.sill)}), vec2(${S.cols}.0, ${S.rows}.0), ${f(RAKE_BAR.south)}, soft * 0.6);
        m = max(m, r);
      }
    }
  }
  // the great east window, lit up to uRakeTop
  if (uRakeWin.y > 0.5 && L.x > 0.002) {
    float ti = (HALL_LEN - p.x) / L.x;
    float tg = (HALL_LEN + HALL_WALL * 0.45 - p.x) / L.x;
    float to = (HALL_LEN + HALL_WALL - p.x) / L.x;
    if (ti > 0.05) {  // a window never lights its own wall's face
      vec3 hi = p + L * ti; vec3 hg = p + L * tg; vec3 ho = p + L * to;
      float soft = ti * ${f(RAKE_SOFT)} + 0.003;
      vec2 size = vec2(${f(E.w)}, max(uRakeTop - ${f(E.sill)}, 0.0));
      vec2 o = vec2(${f(E.z - E.w / 2)}, ${f(E.sill)});
      vec2 qi = hi.zy - o; vec2 qg = hg.zy - o; vec2 qo = ho.zy - o;
      float r = wlRect(qi, size, soft) * wlRect(qo, size, soft) * wlBars(qg, vec2(${f(E.w)}, ${f(E.top - E.sill)}), vec2(${E.cols}.0, ${E.rows}.0), ${f(RAKE_BAR.east)}, soft * 0.6);
      m = max(m, r);
    }
  }
  return m;
}
// the floor's, a wall's or the ceiling's irradiance in a raking shot: the soft light × uRakeAmb plus the barred sun
vec3 wlRake(vec3 irr, vec3 p, vec3 n){
  return irr * uRakeAmb + uRakeCol * wlRakeMask(p) * max(dot(n, uRakeDir), 0.0);
}
// the soft window light's direction at p: skylight from the south windows, the warm glow from the east
vec3 wlSkyDir(vec3 p){
  return normalize(vec3(0.18, 0.55, 1.0));
}
vec3 wlEastDir(vec3 p){
  return normalize(vec3(1.0, 0.12, 0.42));
}
// how much window light reaches p: brighter near the south windows and toward the east end
float wlSkyFall(vec3 p){ return 0.78 + 0.22 * clamp(p.z / HALL_W, 0.0, 1.0); }
float wlEastFall(vec3 p){ return 0.35 + 0.65 * exp(-(HALL_LEN - p.x) / 16.0); }
// the stitcher's lamp (black = off): its light at p facing n, wrapped by w, softened within uLampR of it
bool wlLampOn(){ return uLampCol.r + uLampCol.g + uLampCol.b > 1e-5; }
vec3 wlLampIrr(vec3 p, vec3 n, float wrap){
  if (!wlLampOn()) return vec3(0.0);
  vec3 d = uLampPos - p; float r2 = dot(d, d); vec3 L = d * inversesqrt(max(r2, 1e-6));
  float ndl = max((dot(n, L) + wrap) / (1.0 + wrap), 0.0);
  return uLampCol * ndl / (r2 + uLampR * uLampR);
}
// the gallery's lamps: the row over the hanging (see ROW); wlRowEach adds one lamp's light and tracks the nearest
bool wlRowOn(){ return uRowCol.r + uRowCol.g + uRowCol.b > 1e-5; }
float wlRowLive(float x){ return (x >= ${f(ROW.spans[0][0])} && x <= ${f(ROW.spans[0][1])}) || (x >= ${f(ROW.spans[1][0])} && x <= ${f(ROW.spans[1][1])}) ? 1.0 : 0.0; }
const vec3 WL_ROW_AXIS = vec3(0.0, ${f(ROW_AXIS.y)}, ${f(ROW_AXIS.z)});
// the lamps' pool on the cloth (see ROW_POOL): 1 where the row stays even
float wlRowPool(vec3 p){
  float c = 0.5 + 0.5 * cos(6.2831853 * (p.x - ${f(ROW.x0)}) / ${f(ROW.pitch)});
  float v = smoothstep(${f(ROW_POOL.y[0])}, ${f(ROW_POOL.y[1])}, p.y);
  float g = ${f(1 + (ROW_POOL.heart - 1) * ROW_POOL_QP)} * (1.0 - ${f(ROW_POOL.hem * ROW_POOL_QP)} * (1.0 - v)) * (1.0 - ${f(ROW_POOL.between * ROW_POOL_QP)} * (1.0 - c) * mix(${f(ROW_POOL.merge)}, 1.0, v));
  return mix(g, 1.0, smoothstep(${f(ROW_POOL.reach[0])}, ${f(ROW_POOL.reach[1])}, p.z));
}
float wlRowE(vec3 p, vec3 n, float wrap, out vec3 nearL){
  float e = 0.0; float best = 1e9; nearL = vec3(0.0, 1.0, 0.0);
  float i0 = floor((p.x - ${f(ROW.x0)}) / ${f(ROW.pitch)});
  for (int k = -2; k <= 3; k++) {
    float x = ${f(ROW.x0)} + (i0 + float(k)) * ${f(ROW.pitch)};
    if (wlRowLive(x) < 0.5) continue;
    vec3 d = vec3(x, ${f(ROW.y)}, ${f(ROW.z)}) - p;
    float r2 = dot(d, d); vec3 L = d * inversesqrt(r2);
    float ndl = (dot(n, L) + wrap) / (1.0 + wrap);
    float cone = smoothstep(${f(ROW.cone[0])}, ${f(ROW.cone[1])}, dot(-L, WL_ROW_AXIS));
    e += max(ndl, 0.0) * cone / (r2 + 0.02);
    if (r2 < best) { best = r2; nearL = L; }
  }
  ${ROW_POOL_QP > 0 ? 'e *= wlRowPool(p);' : ''}
  return e;
}
// ROW_SPILL (sweep 10 round 9): a picture lamp's reflector leaks a little light upward and its pool on the cloth throws
// some back: a soft warm glow up the wall over each lamp and onto the ceiling's beams above the row, falling off with
// distance. Only where a section sets uRowSpill (> 0; the intro's 16:9 opening); 0 leaves every pixel as before.
float wlRowSpillE(vec3 p, vec3 n){
  float e = 0.0;
  float i0 = floor((p.x - ${f(ROW.x0)}) / ${f(ROW.pitch)});
  for (int k = -2; k <= 3; k++) {
    float x = ${f(ROW.x0)} + (i0 + float(k)) * ${f(ROW.pitch)};
    if (wlRowLive(x) < 0.5) continue;
    vec3 d = vec3(x, ${f(ROW.y)}, ${f(ROW.z)}) - p;
    float r2 = dot(d, d); vec3 L = d * inversesqrt(r2);
    float ndl = max((dot(n, L) + 0.3) / 1.3, 0.0);
    float up = smoothstep(${f(ROW_SPILL.up[0])}, ${f(ROW_SPILL.up[1])}, -L.y);
    // not on the lamp's own hood (its reflector faces down: nothing of its own light reaches its outside)
    e += ndl * up * smoothstep(${f(ROW_SPILL.hood[0])}, ${f(ROW_SPILL.hood[1])}, r2) / (r2 + ${f(ROW_SPILL.soft)});
  }
  return e;
}
vec3 wlRowIrr(vec3 p, vec3 n, float wrap){
  if (!wlRowOn() || p.z > 6.0) return vec3(0.0);
  vec3 L; vec3 e = uRowCol * wlRowE(p, n, wrap, L);
  if (uRowSpill > 0.0) e += uRowCol * uRowSpill * wlRowSpillE(p, n);
  return e;
}
vec3 hallIrrSoft(vec3 p, vec3 n, float wrap){
  float sm = sunMask(p);
  float ndl = (dot(n, uSunDir) + wrap) / (1.0 + wrap);
  vec3 irr = uSunCol * sm * max(ndl, 0.0);
  float ks = (dot(n, wlSkyDir(p)) + 0.75) / 1.75;
  irr += uSkyCol * wlSkyFall(p) * max(ks, 0.04);
  float ke = (dot(n, wlEastDir(p)) + 0.35) / 1.35;
  irr += uEastCol * wlEastFall(p) * max(ke, 0.0);
  irr += uBounceCol * max(0.0, 0.55 - 0.45 * n.y);
  irr += uRoomCol * (0.85 + 0.15 * n.y);
  irr += wlLampIrr(p, n, wrap);
  irr += wlRowIrr(p, n, wrap);
  return irr;
}
vec3 hallIrr(vec3 p, vec3 n){ return hallIrrSoft(p, n, 0.0); }
// what the windows look like in a reflection direction r (for metal and gloss)
// what a reflection sees: the actual window openings (the east window and the south sashes, their glow; soft by
// the distance × roughness) over the dim room; the sunlit floor below
vec3 wlEnvR(vec3 p, vec3 r, float rough){
  vec3 room = uRoomCol * 1.4 + uSkyCol * 0.15;
  vec3 e = room;
  vec3 skyRad = (uHorizon * 1.4 + uSkyCol * 0.8 + uEastCol * 1.5) * 2.2;
  if (r.x > 0.02) {
    float t = (HALL_LEN - p.x) / r.x;
    vec3 h = p + r * t;
    float s = 0.02 + t * rough * 0.35;
    vec2 q = h.zy - vec2(${f(E.z - E.w / 2)}, ${f(E.sill)});
    float w = wlRect(q, vec2(${f(E.w)}, ${f(E.top - E.sill)}), s);
    e = mix(e, skyRad * (1.0 + uGlow) + uSunCol * 0.4, w);
  }
  if (r.z > 0.02) {
    float t = (HALL_W - p.z) / r.z;
    vec3 h = p + r * t;
    float s = 0.02 + t * rough * 0.35;
    float w = 0.0;
    for (int i = 0; i < ${S.x.length}; i++) {
      float xc = ${`float[${S.x.length}](${S.x.map((x) => f(x)).join(',')})`}[i];
      w = max(w, wlRect(h.xy - vec2(xc - ${f(S.w / 2)}, ${f(S.sill)}), vec2(${f(S.w)}, ${f(S.top - S.sill)}), s));
    }
    e = mix(e, skyRad * 0.8, w);
  }
  e += uBounceCol * smoothstep(0.1, -0.6, r.y) * 2.0;
  return e;
}
vec3 wlEnv(vec3 p, vec3 r){ return wlEnvR(p, r, 0.3); }
vec3 hallSpec(vec3 p, vec3 n, vec3 v, float rough){
  float a = max(rough * rough, 0.002);
  vec3 h = normalize(uSunDir + v);
  float nh = max(dot(n, h), 0.0);
  float d = a / (3.14159 * pow(nh * nh * (a - 1.0) + 1.0, 2.0) + 1e-5);
  float sm = sunMask(p);
  vec3 s = uSunCol * sm * d * max(dot(n, uSunDir), 0.0) * 0.25;
  vec3 r = reflect(-v, n);
  s += wlEnvR(p, r, rough) * (1.0 - rough * 0.7);
  if (wlLampOn()) {
    vec3 dl = uLampPos - p; float r2 = dot(dl, dl); vec3 Ll = dl * inversesqrt(max(r2, 1e-6));
    vec3 hl = normalize(Ll + v); float nhl = max(dot(n, hl), 0.0);
    float dd = a / (3.14159 * pow(nhl * nhl * (a - 1.0) + 1.0, 2.0) + 1e-5);
    s += uLampCol * dd * max(dot(n, Ll), 0.0) * 0.25 / (r2 + uLampR * uLampR);
  }
  if (wlRowOn() && p.z < 6.0) {
    vec3 Lr; float er = wlRowE(p, n, 0.0, Lr);
    vec3 hl = normalize(Lr + v); float nhl = max(dot(n, hl), 0.0);
    float dd = a / (3.14159 * pow(nhl * nhl * (a - 1.0) + 1.0, 2.0) + 1e-5);
    s += uRowCol * dd * er * 0.25;
  }
  return s;
}
// light arriving from behind a surface whose front faces n (the sun through linen)
vec3 hallTrans(vec3 p, vec3 n){
  float sm = sunMask(p);
  vec3 tr = uSunCol * sm * max(-dot(n, uSunDir), 0.0) * uBacklit;
  tr += uSkyCol * wlSkyFall(p) * max(-dot(n, wlSkyDir(p)), 0.0) * 0.5;
  tr += uEastCol * wlEastFall(p) * max(-dot(n, wlEastDir(p)), 0.0);
  return tr;
}
// the key: the sun where it reaches p, otherwise the soft window light; frac = its share of the light at p
vec3 hallKey(vec3 p, vec3 n, out float frac, out float soft){
  float sm = sunMask(p);
  float sunE = dot(uSunCol, vec3(0.3, 0.55, 0.15)) * sm * max(dot(n, uSunDir), 0.0);
  float skyE = dot(uSkyCol, vec3(0.3, 0.55, 0.15)) * wlSkyFall(p) * 0.8 + dot(uEastCol, vec3(0.3, 0.55, 0.15)) * wlEastFall(p) * 0.6;
  float tot = sunE + skyE + 1e-5;
  // the stitcher's lamp, where it outshines the windows: the stitches' shadows lean away from it
  if (wlLampOn()) {
    vec3 dl = uLampPos - p; float r2 = dot(dl, dl); vec3 Ll = dl * inversesqrt(max(r2, 1e-6));
    float lampE = dot(uLampCol, vec3(0.3, 0.55, 0.15)) * max(dot(n, Ll), 0.0) / (r2 + uLampR * uLampR);
    if (lampE > max(sunE, skyE * 0.5)) { frac = lampE / (tot + lampE); soft = 0.06; return Ll; }
  }
  if (wlRowOn() && p.z < 6.0) {
    vec3 Lr; float er = dot(uRowCol, vec3(0.3, 0.55, 0.15)) * wlRowE(p, n, 0.0, Lr);
    if (er > max(sunE, skyE * 0.5)) { frac = er / (tot + er); soft = 0.10; return Lr; }
  }
  if (sunE > skyE * 0.25) { frac = sunE / tot; soft = 0.012; return uSunDir; }
  // no sun here: the windows are the key, a big soft light; where the east window's glow dominates (before
  // sunrise) it rakes along the hanging from the east, so the shadows lean west and are less diffuse
  float ke = dot(uEastCol, vec3(0.3, 0.55, 0.15)) * wlEastFall(p);
  float ks = dot(uSkyCol, vec3(0.3, 0.55, 0.15)) * wlSkyFall(p);
  float we = ke / max(ke + ks, 1e-4);
  frac = 0.5 + 0.15 * we; soft = mix(0.6, 0.26, we);
  return normalize(wlSkyDir(p) * ks + wlEastDir(p) * ke * 1.6);
}
// the hall's air: distance hazes toward the light that fills the room (aerial perspective down a long hall)
vec3 hallFog(vec3 col, vec3 p){
  float d = length(p - cameraPosition);
  float f = 1.0 - exp(-d * uFog);
  vec3 rd = (p - cameraPosition) / max(d, 1e-4);
  vec3 air = uRoomCol * 0.55 + uSkyCol * 0.06 + uEastCol * 0.35 * smoothstep(0.3, 1.0, rd.x) + uSunCol * 0.01;
  return mix(col, air, f);
}
// in-scattered sunlight along a ray from ro (direction rd, unit) up to tmax: the shafts made visible by dust
float hallAir(vec3 ro, vec3 rd, float tmax, float j){
  if (uSunCol.r + uSunCol.g + uSunCol.b < 1e-4) return 0.0;
  float n = 20.0;
  float dt = tmax / n;
  float acc = 0.0;
  for (int i = 0; i < 20; i++) {
    vec3 q = ro + rd * dt * (float(i) + j);
    if (q.y < 0.0 || q.y > HALL_H || q.z < 0.0 || q.z > HALL_W || q.x < 0.0 || q.x > HALL_LEN) continue;
    float dens = 0.55 + 0.9 * vnoise(q * vec3(0.9, 1.6, 0.9) + vec3(uHallTime * 0.02, uHallTime * 0.035, 0.0));
    acc += sunMask(q) * dens * dt;
  }
  // forward scattering: brighter looking toward the sun
  float c = dot(rd, uSunDir);
  float g = 0.55;
  float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  return acc * (0.15 + 0.85 * hg * 0.25);
}
`;

/** the light reaching a surface at p facing n at time t (luminance; the same model as hallIrr) */
export function irrAt(p: THREE.Vector3Like, n: THREE.Vector3Like, t: number): number {
  const d = dawn(t);
  const lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
  const N = new THREE.Vector3(n.x, n.y, n.z).normalize();
  const sky = new THREE.Vector3(0.18, 0.55, 1).normalize();
  const east = new THREE.Vector3(1, 0.12, 0.42).normalize();
  let e = lum(d.sun) * sunAt(p, t, false) * Math.max(0, N.dot(d.sunDir));
  e += lum(d.sky) * (0.78 + 0.22 * Math.min(1, Math.max(0, p.z / HALL.width))) * Math.max(0.04, (N.dot(sky) + 0.75) / 1.75);
  e += lum(d.east) * (0.35 + 0.65 * Math.exp(-(HALL.len - p.x) / 16)) * Math.max(0, (N.dot(east) + 0.35) / 1.35);
  e += lum(d.bounce) * Math.max(0, 0.55 - 0.45 * N.y);
  e += lum(d.room) * (0.85 + 0.15 * N.y);
  e += lum(ROW.col) * rowPower(d.m) * (p.z > 6 ? 0 : rowE(p, N));
  // the stitcher's lamp, as set for this sub-frame (unless it lights over the exposure: setHallLamp's `metered`)
  const lc = HALL_U.uLampCol.value;
  if (lampMetered && lc.r + lc.g + lc.b > 1e-5) {
    const L = HALL_U.uLampPos.value.clone().sub(p as THREE.Vector3);
    const r2 = L.lengthSq();
    e += (lum(lc) * Math.max(0, N.dot(L.normalize()))) / (r2 + HALL_U.uLampR.value ** 2);
  }
  return e;
}

// ---------------------------------------------------------------- the grade
/**
 * THE FILM'S GRADE (sweep 8): `key` the linen's meter before sunrise and what the morning adds; `keyTrim` scales a
 * section's own key, `keyCard` a card being read (k = 1), `cardLamp` that card's own lamp (out from the card, up, its share of the light); `vignette`, `saturation` from the lamps to the morning; `contrast`.
 */
export const GRADE = { key: [0.27, 0.2] as [number, number], keyTrim: 0.84, keyCard: 1.2, cardLamp: { out: 0.95, up: 0.6, k: 2.4 }, vignette: [0.5, 0.34] as [number, number], saturation: [1.02, 0.08] as [number, number], contrast: 1.1 };
const CARD_LAMP = new THREE.Color(1, 0.86, 0.68);
export interface HallGradeOpts {
  /** meter the shot on its subject: exposure follows the light on it (k = how much, 0..1, default 0.75) */
  meter?: { p: THREE.Vector3Like; n: THREE.Vector3Like; k?: number; key?: number };
  /** add to the dawn's suggested exposure (stops-ish multiplier, 1 = as suggested) */
  exposure?: number;
  /** a card being read (meter.k = 1): its own lamp in place of GRADE.cardLamp (`k` its share of the light on the card,
   *  `out` m from the card along its normal, `up` m higher, `r` its size). Far and large, it lights the things round
   *  the card as evenly as the card (the outro's last shot, sweep 10 round 8) */
  cardLamp?: { k: number; out?: number; up?: number; r?: number };
  /** 0..1 how much bloom the sun may throw (gold glints, the shafts) */
  bloom?: number;
  vignette?: number;
  grain?: number;
}
/** the film's grade at time t: exposure from the dawn; a cool lift before sunrise warming to amber, then daylight */
export function hallGrade(cin: { grade: import('../cinema.ts').Grade }, t: number, o: HallGradeOpts = {}) {
  const d = dawn(t);
  const g = cin.grade;
  const warm = Math.min(1, d.m / 4);
  let ex = d.exposure;
  if (o.meter) {
    const k = o.meter.k ?? 0.75;
    // a card being read has its own little lamp (a museum's): the card is clean and bright and the wall round it glows
    // instead of going black (it read dingy, mottled by the shade, on a dead wall)
    if (k === 1) {
      const N = new THREE.Vector3(o.meter.n.x, o.meter.n.y, o.meter.n.z).normalize();
      const P = new THREE.Vector3(o.meter.p.x, o.meter.p.y, o.meter.p.z);
      const L = { ...GRADE.cardLamp, r: 0.25, ...(o.cardLamp ?? {}) };
      lampAt(P.clone().addScaledVector(N, L.out).add(new THREE.Vector3(0, L.up, 0)), P, N, t, L.k, L.r, true, CARD_LAMP);
    }
    // the linen keeps its colour under the lamps and in the sun: never up on the curve's shoulder. A card being read
    // (k = 1) keeps its own key.
    const key = o.meter.key ? o.meter.key * (k < 1 ? GRADE.keyTrim : GRADE.keyCard) : GRADE.key[0] + GRADE.key[1] * warm;
    const auto = key / Math.max(0.02, irrAt(o.meter.p, o.meter.n, t));
    ex = Math.pow(d.exposure, 1 - k) * Math.pow(auto, k);
  }
  g.exposure = ex * (o.exposure ?? 1);
  g.bloom = (o.bloom ?? 1) * (0.03 + 0.03 * Math.min(1, d.m / 5));
  g.bloomRadius = 0.85;
  g.halation = 0.02 + 0.03 * warm;
  g.vignette = o.vignette ?? GRADE.vignette[0] + (GRADE.vignette[1] - GRADE.vignette[0]) * warm;
  g.aberration = 0.25;
  g.grain = o.grain ?? 0.035;
  g.lift = [0.003, 0.003, 0.005];
  g.gamma = [1, 1, 1];
  g.gain = [0.99 + 0.04 * warm, 0.99, 1.0 - 0.05 * warm];
  g.saturation = GRADE.saturation[0] + GRADE.saturation[1] * warm;
  g.contrast = GRADE.contrast;
  return d;
}

// ---------------------------------------------------------------- standard materials in the hall
/**
 * Patch a MeshStandard/Physical material so the hall's sun (a DirectionalLight the hall drives from the dawn)
 * reaches it only through the window openings (the analytic sunMask). Idempotent.
 */
export function wlLit<T extends THREE.Material>(mat: T): T {
  const m = mat as unknown as THREE.MeshStandardMaterial & { __wlLit?: boolean };
  if (m.__wlLit) return mat;
  m.__wlLit = true;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    Object.assign(sh.uniforms, HALL_U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWlWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWlWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWlWorld;\n${HALL_GLSL}`)
      .replace(
        '#include <lights_fragment_begin>',
        '#include <lights_fragment_begin>'.replace('', '') + '\n',
      )
      .replace(
        'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
        'directLight.color *= sunMask(vWlWorld);\n\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
      );
  };
  m.customProgramCacheKey = () => 'wlLit';
  m.needsUpdate = true;
  return mat;
}
