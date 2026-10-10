import * as THREE from 'three';
import { CLOCK } from './set-layout.ts';

/**
 * THE NIGHT: what the sky, the city and the window light look like at any
 * kitchen clock (hours after midnight: 11:52 p.m. = -0.13, 6:38 a.m. = 6.63).
 * Pure functions of the clock; the set reads them every frame.
 *
 *   until 5.2   deep night blue, stars, a big low moon that crosses the window from its left pane
 *               (midnight) to its right (4:30) and sinks to the skyline, setting behind it at 5:12;
 *               the city's windows go dark one by one as people go to bed (fewest at 4)
 *   5.05 – 5.85 the first paling at the horizon (15 and 16 see it begin: 16 at 5:33 still a slate
 *               pre-dawn blue), then the blue drains to grey between the two scenes, from 5:34 to
 *               5:51 (scene 17: "the window has gone from black to grey")
 *   to 6.4      the grey-blue hour: no moon, no stars, early risers' lights coming on
 *   6.42 – 6.6  dawn: the show's first warm light (#FFB35C), the sun low on the left,
 *               its beam through the window across the table (scene 19, 6:38 a.m.)
 *
 * Tweak the look of the night here: the colours (NIGHT, GREY, DAWN), the moon's
 * path (MOON), the sun (SUN), the lit-window curve (LIT) and the paling (PALE).
 * The master wide sees the window's sky between azimuths of about -18° and 0°.
 */

const C = (hex: number) => new THREE.Color(hex);

/** sky colours: zenith, horizon, the glow near the horizon (city light at night, the sun at dawn) */
export const NIGHT = { top: C(0x060d26), hor: C(0x1a2a5a), glow: C(0x3a3a6e), haze: C(0x15204a) };
export const GREY = { top: C(0x56637e), hor: C(0x9aa3b4), glow: C(0xb3b5bf), haze: C(0x7d8799) };
export const DAWN = { top: C(0x3d5c96), hor: C(0xf0a868), glow: C(CLOCK.DAWN_HEX), haze: C(0x8c7c96) };

/**
 * the moon: azimuth (deg, 0 = straight out of the window, − = to the left) and elevation (deg) at the overture
 * (11:49 p.m.) and at `set`, when it slips behind the skyline (hours after midnight). It stays in the master's
 * window through the dark scenes (3:38–4:31), where it is the room's key.
 */
export const MOON = { az0: -21, el0: 8.5, az1: -2, el1: 1.6, set: 5.2, size: 1.5 };
/** the dawn sun: low on the left so its beam crosses the table */
export const SUN = { az: -24, el: 10, intensity: 13 };
/** the first paling of the sky at the horizon before the grey: from PALE.from to the grey's start, up to PALE.amount of the way to the grey horizon */
export const PALE = { from: 5.05, amount: 0.35 };
/** lit fraction of the city's windows through the night [clock, fraction] */
export const LIT: [number, number][] = [
  [-1, 0.6],
  [0, 0.5],
  [1, 0.34],
  [2, 0.2],
  [3, 0.11],
  [4, 0.06],
  [5, 0.07],
  [5.5, 0.12],
  [6.0, 0.2],
  [6.4, 0.26],
  [7.2, 0.16],
];

const sm = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const ramp = (x: number, a: number, b: number) => sm((x - a) / (b - a));

export function curve(pts: [number, number][], x: number) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + (y1 - y0) * sm((x - x0) / (x1 - x0));
    }
  }
  return pts[pts.length - 1][1];
}

/** a direction from azimuth (deg, around +y from -z toward -x for negative) and elevation (deg) */
export function skyDir(azDeg: number, elDeg: number) {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

export interface NightState {
  clock: number;
  /** 0..1 weights: grey hour, dawn */
  grey: number;
  dawn: number;
  top: THREE.Color;
  hor: THREE.Color;
  glow: THREE.Color;
  haze: THREE.Color;
  stars: number;
  moonDir: THREE.Vector3;
  moon: number;
  sunDir: THREE.Vector3;
  sun: number;
  /** city windows: the night's lit fraction, and the early risers' share */
  lit: number;
  /** the light that comes in through the window (an area light in the window) */
  windowCol: THREE.Color;
  windowI: number;
  /** the directional light through the window: the moon at night, the sun at dawn */
  keyDir: THREE.Vector3;
  keyCol: THREE.Color;
  keyI: number;
  /** ambient sky light in the room (hemisphere) */
  ambSky: THREE.Color;
  ambGround: THREE.Color;
  ambI: number;
  /** a 0..1 daylight level for exposure and reflections */
  day: number;
}

export function night(clock: number): NightState {
  const grey = ramp(clock, CLOCK.NIGHT_END - 0.05, CLOCK.GREY0 + 0.05);
  const dawn = ramp(clock, CLOCK.DAWN - 0.08, CLOCK.DAWN + 0.1);
  const mix3 = (a: THREE.Color, b: THREE.Color, c: THREE.Color) => a.clone().lerp(b, grey).lerp(c, dawn);
  // the deep middle of the night is a touch darker than midnight
  const deep = 1 - 0.18 * Math.exp(-(((clock - 3.5) / 1.6) ** 2));
  // the first paling at the horizon before the grey (the horizon and its glow band only; the zenith stays night)
  const pale = ramp(clock, PALE.from, CLOCK.NIGHT_END - 0.05) * PALE.amount * (1 - grey);
  const top = mix3(NIGHT.top.clone().multiplyScalar(deep), GREY.top, DAWN.top);
  const hor = mix3(NIGHT.hor.clone().multiplyScalar(deep).lerp(GREY.hor, pale), GREY.hor, DAWN.hor);
  const glow = mix3(NIGHT.glow.clone().lerp(GREY.glow, pale), GREY.glow, DAWN.glow);
  const haze = mix3(NIGHT.haze, GREY.haze, DAWN.haze);
  // the moon crosses the window and sinks to the skyline, then sets behind it (a quarter-hour's dip)
  const mu = THREE.MathUtils.clamp((clock + 0.2) / (MOON.set + 0.2), 0, 1);
  const setting = ramp(clock, MOON.set - 0.25, MOON.set + 0.05);
  const moonDir = skyDir(MOON.az0 + (MOON.az1 - MOON.az0) * mu, MOON.el0 + (MOON.el1 - MOON.el0) * mu - 2.6 * setting);
  const moon = (1 - grey) * (1 - setting);
  const sunDir = skyDir(SUN.az, SUN.el);
  const sun = dawn;
  const day = Math.max(grey * 0.45, dawn);
  // light in through the window
  const windowCol = new THREE.Color(0x5068b4).lerp(C(0xa9b4c9), grey).lerp(C(0xffc890), dawn);
  const windowI = 1.4 + 4.0 * grey - 2.4 * dawn;
  const keyDir = moonDir.clone().lerp(sunDir, dawn).normalize();
  const keyCol = C(0x8fa9ff).lerp(C(CLOCK.DAWN_HEX), dawn);
  // the dawn sun: warm and low across the table, strong enough to read as sunlight without bleaching the skin it crosses
  const keyI = 0.9 * moon * (1 - dawn) + SUN.intensity * dawn;
  const ambSky = C(0x33447a).lerp(C(0x7d8aa6), grey).lerp(C(0xa8a0b8), dawn);
  const ambGround = C(0x3a2a1e).lerp(C(0x4a4038), grey).lerp(C(0x8a5a3a), dawn);
  const ambI = 0.16 + 0.35 * grey - 0.2 * dawn;
  return { clock, grey, dawn, top, hor, glow, haze, stars: (1 - grey) * (1 - 0.5 * pale), moonDir, moon, sunDir, sun, lit: curve(LIT, clock), windowCol, windowI, keyDir, keyCol, keyI, ambSky, ambGround, ambI, day };
}
