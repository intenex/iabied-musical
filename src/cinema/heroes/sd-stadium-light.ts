import * as THREE from 'three';
import { SD } from '../songs/shut/palette.ts';
import { BOWL } from './sd-stadium-map.ts';

/**
 * THE FLOODLIGHTS of No. 18's stadium (builder A; heroes/sd-stadium.ts re-exports all of it): four lattice pylons
 * at the bowl's corners, each with a head of four BANKS of lamps, and the shared light every shader in the film
 * reads, so the concrete, the field, B's cards, D's people and C's props are lit by the same lamps.
 *
 *   PYLONS[p]           { name, base (world, ground), head (the lamp head's centre), aim (what its lamps point at) }
 *                       p: 0 NE · 1 SE · 2 SW · 3 NW  (clockwise from the scoreboard end, as u)
 *   BANKS = 4           banks per pylon (bank 0 is the head's top row … 3 the bottom row); bank id = p·4 + b
 *   WARM_BANKS          the bank ids whose lamps are warm (FLOOD WARM); the rest are metal-halide white (FLOOD)
 *
 *   BankState = number | { level: 0..1, ember?: 0..1, cold?: 0..1 }
 *     level  the lamps' output (light, beams, the lamp faces)
 *     ember  a dying lamp's orange glow on its face only (no light): bankOff gives it
 *     cold   the metal-halide warm-up tint (blue-green, dim): bankOn gives it
 *   bankOn(t, tOn, warm = 0.9)        a strike: nothing before tOn; on it the CLANK (an arc flash on the lamp face),
 *                                     then a cold, dim glow warming to full white over `warm` seconds
 *   bankOff(t, tOff, fade = 0.35)     the arc goes out over `fade` s; the glass glows orange and cools over ~1.4 s
 *   bankLevel(t, tOn, tOff?)          bankOn, then bankOff (either may be omitted with ±Infinity)
 *   clankAt(t, tOn)                   0..1 the strike's flash (for a camera kick or a sound-shaped hit)
 *
 * In your own ShaderMaterial (cards, people):
 *   uniforms: { ...SDL_U, ...yours },  and in GLSL:  ${SDL_GLSL}
 *     void sdlShade(vec3 p, vec3 n, vec3 v, float shin, out vec3 dif, out vec3 spec)
 *           dif = irradiance (multiply by albedo / PI, like three.js), spec = a Blinn lobe (multiply by your F0)
 *     void sdlShadeV(p, n, v, shin, vec4 vis, out dif, out spec)   the same with each pylon's light × vis (the
 *           bowl's own shadows: per seat from seatVisibility() in sd-stadium.ts, as an instance attribute)
 *     vec3 sdlFog(vec3 col, vec3 p)      the bowl's haze toward the camera (lit by the floods; black when they're off)
 *     vec3 sdlAmbient                    the night sky's fill (already in dif)
 *   The extra lights (D's phone torches, C's work lamps) go in with setExtraLights([...]) each sub-frame, before
 *   render; they light everyone's custom shaders. Standard three.js materials are lit by the stadium's real
 *   SpotLights (one per pylon) and need their envMap set (docs/07-cinema.md's env note).
 */

export const PYLON_COUNT = 4;
export const BANKS = 4;
/** one lamp per bank column: lamps per bank (a row on the head) */
export const LAMPS_PER_BANK = 10;
/** the extra lights (point or spot) a section may add: torches, work lamps */
export const EXTRA = 12;
const NL = PYLON_COUNT + EXTRA;

export interface Pylon {
  name: string;
  /** the tower's foot on the ground */
  base: THREE.Vector3;
  /** the lamp head's centre */
  head: THREE.Vector3;
  /** the point the head faces */
  aim: THREE.Vector3;
}

/** the pylons stand on the ends' diagonals, outside the rim */
export const PYLON = {
  /** plan distance outside the d = 0 curve, on the 45° diagonals of the ends */
  d: 84,
  /** the lamp head's centre height */
  headY: 76,
  /** the head (a steel frame of lamp banks): width, height, tilt down (rad) */
  headW: 15,
  headH: 9.4,
  tilt: 0.42,
  /** how wide each pylon's light spreads (cone half-angle, rad) and its soft edge */
  cone: 1.05,
  penumbra: 0.35,
  /** the irradiance one fully lit pylon puts on a surface facing it (three.js units, decay 0) */
  power: 2.4,
};

export const PYLONS: Pylon[] = (() => {
  const out: Pylon[] = [];
  const R = BOWL.r0 + PYLON.d;
  const H = BOWL.halfStraight;
  // NE, SE, SW, NW
  const dirs = [
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ];
  const names = ['NE', 'SE', 'SW', 'NW'];
  dirs.forEach(([sx, sz], p) => {
    const x = sx * R * Math.SQRT1_2;
    const z = sz * (H + R * Math.SQRT1_2);
    out.push({
      name: names[p],
      base: new THREE.Vector3(x, 0, z),
      head: new THREE.Vector3(x * 0.985, PYLON.headY, z * 0.985),
      aim: new THREE.Vector3(-sx * 6, 4, -sz * 10),
    });
  });
  return out;
})();

/** banks with warm lamps (FLOOD WARM): one per pylon, so the light is cool with a warm undertone */
export const WARM_BANKS = new Set([2, 5, 8 + 1, 12 + 3]);

export type BankState = number | { level: number; ember?: number; cold?: number };
export interface BankResolved {
  level: number;
  ember: number;
  cold: number;
}
export const resolveBank = (s: BankState | undefined): BankResolved =>
  s === undefined ? { level: 1, ember: 0, cold: 0 } : typeof s === 'number' ? { level: s, ember: 0, cold: 0 } : { level: s.level, ember: s.ember ?? 0, cold: s.cold ?? 0 };

const sm = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** the strike's flash on the lamp face (0..1): a hard arc pop on the CLANK */
export function clankAt(t: number, tOn: number) {
  if (t < tOn) return 0;
  const x = t - tOn;
  return Math.exp(-x / 0.05);
}
/** a bank switching on at tOn: the clank, then a cold glow warming to full over `warm` s */
export function bankOn(t: number, tOn: number, warm = 0.9): BankResolved {
  if (t < tOn) return { level: 0, ember: 0, cold: 0 };
  const x = (t - tOn) / warm;
  const ramp = 1 - Math.pow(1 - Math.min(1, x), 2.2);
  const level = Math.min(1, 0.16 + 0.84 * ramp + 0.9 * clankAt(t, tOn));
  return { level, ember: 0, cold: 1 - sm(Math.min(1, x * 1.1)) };
}
/** a bank switching off at tOff: the light goes over `fade` s, the glass glows orange and cools */
export function bankOff(t: number, tOff: number, fade = 0.35): BankResolved {
  if (t < tOff) return { level: 1, ember: 0, cold: 0 };
  const x = t - tOff;
  const level = Math.max(0, 1 - sm(x / fade));
  const ember = Math.exp(-x / 0.7) * sm(x / 0.12);
  return { level, ember, cold: 0 };
}
/** on at tOn, off at tOff */
export function bankLevel(t: number, tOn = -Infinity, tOff = Infinity, warm = 0.9): BankResolved {
  const a = tOn === -Infinity ? { level: 1, ember: 0, cold: 0 } : bankOn(t, tOn, warm);
  if (t < tOff) return a;
  const b = bankOff(t, tOff);
  return { level: a.level * b.level, ember: b.ember * a.level, cold: a.cold };
}

// ---------------------------------------------------------------- the shared light
const v3s = (n: number, x = 0, y = 0, z = 0) => Array.from({ length: n }, () => new THREE.Vector3(x, y, z));
/**
 * The uniforms every No. 18 shader shares (posed once per sub-frame by the stadium; spread them into yours).
 *   sdlP / sdlD / sdlC / sdlK: each light's position, direction, colour × power (irradiance), cone (x cos outer,
 *   y cos inner; z 1 = a point light with no cone, 0 = a spot), sdlR: the range of an extra light (m; 0 = none)
 */
export const SDL_U = {
  sdlP: { value: v3s(NL) },
  sdlD: { value: v3s(NL, 0, -1, 0) },
  sdlC: { value: v3s(NL) },
  sdlK: { value: v3s(NL, Math.cos(1), Math.cos(0.7), 0) },
  sdlR: { value: new Array(NL).fill(0) as number[] },
  sdlAmb: { value: new THREE.Vector3(0.004, 0.005, 0.008) },
  sdlFogC: { value: new THREE.Vector3(0.01, 0.012, 0.016) },
  sdlFogD: { value: 0.0016 },
  sdlTime: { value: 0 },
};

export const SDL_GLSL = /* glsl */ `
  #define SDL_N ${NL}
  #define SDL_PYL ${PYLON_COUNT}
  uniform vec3 sdlP[SDL_N]; uniform vec3 sdlD[SDL_N]; uniform vec3 sdlC[SDL_N]; uniform vec3 sdlK[SDL_N];
  uniform float sdlR[SDL_N];
  uniform vec3 sdlAmb, sdlFogC; uniform float sdlFogD, sdlTime;
  vec3 sdlE(int i, vec3 p, out vec3 L){
    vec3 d = sdlP[i] - p; float r = length(d); L = d / max(r, 1e-4);
    float cone = sdlK[i].z > 0.5 ? 1.0 : smoothstep(sdlK[i].x, sdlK[i].y, dot(-L, sdlD[i]));
    float fall = sdlR[i] > 0.0 ? 1.0 / (1.0 + r*r / (sdlR[i]*sdlR[i]*0.04)) * (1.0 - smoothstep(sdlR[i]*0.7, sdlR[i], r)) : 1.0;
    return sdlC[i] * cone * fall;
  }
  void sdlShade(vec3 p, vec3 n, vec3 v, float shin, out vec3 dif, out vec3 spec){
    dif = sdlAmb * (0.6 + 0.4 * n.y); spec = vec3(0.0);
    for(int i = 0; i < SDL_N; i++){
      if(sdlC[i].x + sdlC[i].y + sdlC[i].z <= 0.0) continue;
      vec3 L; vec3 E = sdlE(i, p, L);
      float nl = max(dot(n, L), 0.0);
      dif += E * nl;
      vec3 h = normalize(L + v);
      spec += E * pow(max(dot(n, h), 0.0), shin) * (shin + 8.0) * 0.0398 * nl;
    }
  }
  // the same, with each pylon's light scaled by vis (x NE, y SE, z SW, w NW: 0 = in the bowl's shadow); the
  // stadium bakes it per seat (seatVisibility()) and per vertex of its concrete
  void sdlShadeV(vec3 p, vec3 n, vec3 v, float shin, vec4 vis, out vec3 dif, out vec3 spec){
    dif = sdlAmb * (0.6 + 0.4 * n.y); spec = vec3(0.0);
    for(int i = 0; i < SDL_N; i++){
      if(sdlC[i].x + sdlC[i].y + sdlC[i].z <= 0.0) continue;
      vec3 L; vec3 E = sdlE(i, p, L);
      if (i < 4) E *= (i == 0 ? vis.x : i == 1 ? vis.y : i == 2 ? vis.z : vis.w);
      float nl = max(dot(n, L), 0.0);
      dif += E * nl;
      vec3 h = normalize(L + v);
      spec += E * pow(max(dot(n, h), 0.0), shin) * (shin + 8.0) * 0.0398 * nl;
    }
  }
  vec3 sdlFog(vec3 col, vec3 p){
    float d = length(cameraPosition - p);
    return mix(col, sdlFogC, 1.0 - exp(-d * sdlFogD));
  }
`;

export interface ExtraLight {
  pos: THREE.Vector3Like;
  /** linear colour (multiplied by power) */
  color: THREE.ColorRepresentation;
  /** irradiance near the lamp (at ~20% of range) */
  power: number;
  /** reach (m): it falls to nothing by here */
  range: number;
  /** a spot: its direction and cone (rad); omit for a point light */
  dir?: THREE.Vector3Like;
  angle?: number;
  penumbra?: number;
}
const _c = new THREE.Color();
/** set the extra lights for this sub-frame (up to EXTRA; the rest switch off). Call after stadium.pose(). */
export function setExtraLights(list: ExtraLight[]) {
  const U = SDL_U;
  for (let k = 0; k < EXTRA; k++) {
    const i = PYLON_COUNT + k;
    const L = list[k];
    if (!L || L.power <= 0) {
      U.sdlC.value[i].set(0, 0, 0);
      U.sdlR.value[i] = 0;
      continue;
    }
    U.sdlP.value[i].set(L.pos.x, L.pos.y, L.pos.z);
    _c.set(L.color);
    U.sdlC.value[i].set(_c.r, _c.g, _c.b).multiplyScalar(L.power);
    U.sdlR.value[i] = L.range;
    if (L.dir) {
      U.sdlD.value[i].set(L.dir.x, L.dir.y, L.dir.z).normalize();
      const a = L.angle ?? 0.5;
      U.sdlK.value[i].set(Math.cos(a), Math.cos(a * (1 - (L.penumbra ?? 0.3))), 0);
    } else U.sdlK.value[i].set(-1, -1, 1);
  }
}

/** linear colours of the lamps */
export const LAMP = {
  cool: new THREE.Color(SD.flood),
  warm: new THREE.Color(SD.floodWarm),
  /** a metal-halide lamp warming up: dim blue-green */
  cold: new THREE.Color('#7FD6E8'),
  /** a dying lamp's glass */
  ember: new THREE.Color('#FF7A2A'),
};
