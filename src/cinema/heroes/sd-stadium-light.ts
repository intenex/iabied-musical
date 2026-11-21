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

/**
 * THE LIGHT'S SHAPE (sweep 10). Four equal lamps from four corners lit every surface the same from both sides: a stand
 * read as a flat sheet and a bowed card had no gradient across it. Now every stand has a key and a fill, and the
 * floods' light on the stands falls away up the tiers (they are trained on the pitch).
 */
export const LIGHT_SHAPE = {
  /** each pylon's share of the light (NE, SE, SW, NW): the scoreboard end's two pylons are the key, the other end's
   *  the fill, so each long stand is brightest at its key end and falls away along its length, and a bowed card has a
   *  lit side (1, 1, 1, 1 = the old even light; keep the mean near 1). Round 1 alternated them (1.3, 0.72, 1.3, 0.72):
   *  a stand's near pair then cancelled its far pair and the stand stayed even from end to end. The scoreboard faces
   *  the fill end's pylons, so its wash (BOARD_LIGHT.fill in sd-board.ts) is raised to match: change both together */
  share: [1.4, 0.6, 0.6, 1.4],
  /** the key pylons' tint and the fill pylons' tint (linear multipliers): a warm key, a cooler fill */
  keyTint: [1.0, 0.975, 0.93] as [number, number, number],
  fillTint: [0.9, 0.97, 1.08] as [number, number, number],
  /** the floods' light on the stands: full up to `fallY0` m over the pitch, down to `fallTop` of it by `fallY1` m */
  fallY0: 14,
  fallY1: 46,
  fallTop: 0.68,
  /**
   * THE SPILL'S REACH (sweep 10, round 2: the wides). The lamps are trained on the pitch; what lands on the stands is
   * spill, and it thins with the distance from each lamp head, so a stand seen across the pitch is brightest at its key
   * pylon's end and falls away toward the other (it was one even sheet from end to end).
   *   reach     0 = no falloff (the old even stand) … 1 = the full inverse square
   *   reachAt   the distance (m) at which the spill is at its nominal level (a head to the middle of the far stand)
   *   reachMin / reachMax   the falloff's floor and ceiling (so the far end never goes black, the near end never burns)
   *   reachY0 / reachY1     it fades in between these heights (m): the pitch and the people on it keep their even light
   */
  reach: 1,
  reachAt: 250,
  reachMin: 0.85,
  reachMax: 2,
  reachY0: 2,
  reachY1: 8,
};
/**
 * THE HAZE'S GLOW (sweep 10): the damp air between the lens and a surface scatters the lamps' light forward, so the
 * haze is brightest looking toward a lamp head and nearly clear looking away (it was one flat colour, too thin to see).
 */
export const HAZE_GLOW = {
  /** how much of a pylon's light the haze sends to the lens looking straight at its head (× the pylon's irradiance) */
  gain: 0.05,
  /** the forward lobe's tightness (Henyey-Greenstein g: 0 = even in every direction, 0.8 = a tight glow round the lamp) */
  g: 0.82,
  /** the haze the lens looks through is at least this many times the flat density (the glow needs air to show in) */
  thick: 1,
};
/**
 * THE LAMPS' HALOS IN THE SKY (sweep 10, round 2): the same glow, carried on past the rim into the night sky, so a lamp
 * head stands in a soft halo and the sky over the stand is not one flat navy (SKY_FRAG in sd-stadium.ts reads it).
 *   gain   the share of the haze's glow the sky shows (0 = the old flat sky)
 *   low    the haze is a layer over the bowl: the halo keeps this share straight up and all of it at the horizon
 */
export const SKY_HALO = { gain: 0.55, low: 0.35 };
/**
 * THE SCOREBOARD'S SPILL (sweep 10, round 2): the board's lit face and its work lamps wash the tiers under it, so the
 * crowd below the board reads as people when the key comes from the board's own end (those tiers face the fill end).
 * It is a soft local light at the board (sd-stadium.ts places it from the board's mount), and it follows the pylons'
 * level, so it goes out with the floods.
 *   gain    its strength next to the board, in a pylon's units (0 = none)
 *   tint    the lamps' warm colour (linear)
 *   half    the distance (m) at which it has fallen to half; range: where it ends (keep it under about 95 m, or it
 *           reaches the long stands' ends)
 *   up/out  where it sits: metres over the face's bottom edge, metres in front of the face
 *   wrap    how far it wraps round a body (0 = a point lamp, 1 = even from every side): the face is 30 m of lit board
 *   pool    how much of the frame's pool of floodlight (setPool) applies to it (1 = like the floods)
 *   full    the pylons' summed light (r + g + b) with every bank on (sd-board.ts uses the same number)
 */
export const BOARD_SPILL = {
  gain: 5,
  tint: [1.0, 0.9, 0.74] as [number, number, number],
  half: 30,
  range: 90,
  up: 4,
  out: 6,
  wrap: 0.4,
  pool: 1,
  full: 26,
};
/**
 * `?sdwide=0` on the page's address shows the film BEFORE round 2's wides, for before/after pairs: round 1's light
 * (alternating key and fill, no reach, the gentler fall up the tiers), no halos in the sky, no spill from the board,
 * no crowd shade (CROWD_SHADE in sd-cards-glsl.ts), the board's old wash (BOARD_LIGHT.fill in sd-board.ts) and no
 * key of its own on the intro's close (S5_KEY in sections/intro.ts). The constants are read once, when the page loads.
 */
export const WIDE_LOOK = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdwide') === '0');
if (!WIDE_LOOK) {
  Object.assign(LIGHT_SHAPE, { share: [1.3, 0.72, 1.3, 0.72], fallY1: 50, fallTop: 0.78, reach: 0 });
  SKY_HALO.gain = 0;
  BOARD_SPILL.gain = 0;
}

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
  /** the frame's pool of floodlight (setPool): x, y the pool's centre in the frame (-1..1), z its inner radius, w the
   *  light left outside it (1 = no pool) */
  sdlPool: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** x tan(half vertical fov), y aspect, z the pool's outer radius, w how much wider than tall it is */
  sdlPoolK: { value: new THREE.Vector4(1, 1.78, 2, 1) },
  /** the scoreboard's spill (BOARD_SPILL): xyz where it sits in the world, w 1 once the stadium has placed it */
  sdlSpill: { value: new THREE.Vector4(0, 0, 0, 0) },
};

export const SDL_GLSL = /* glsl */ `
  #define SDL_N ${NL}
  #define SDL_PYL ${PYLON_COUNT}
  #define SDL_FALL_Y0 ${LIGHT_SHAPE.fallY0.toFixed(2)}
  #define SDL_FALL_Y1 ${LIGHT_SHAPE.fallY1.toFixed(2)}
  #define SDL_FALL_TOP ${LIGHT_SHAPE.fallTop.toFixed(3)}
  #define SDL_HAZE_GAIN ${HAZE_GLOW.gain.toFixed(4)}
  #define SDL_HAZE_G ${HAZE_GLOW.g.toFixed(3)}
  #define SDL_HAZE_THICK ${HAZE_GLOW.thick.toFixed(3)}
  #define SDL_REACH ${LIGHT_SHAPE.reach.toFixed(3)}
  #define SDL_REACH_AT ${LIGHT_SHAPE.reachAt.toFixed(2)}
  #define SDL_REACH_MIN ${LIGHT_SHAPE.reachMin.toFixed(3)}
  #define SDL_REACH_MAX ${LIGHT_SHAPE.reachMax.toFixed(3)}
  #define SDL_REACH_Y0 ${LIGHT_SHAPE.reachY0.toFixed(2)}
  #define SDL_REACH_Y1 ${LIGHT_SHAPE.reachY1.toFixed(2)}
  uniform vec3 sdlP[SDL_N]; uniform vec3 sdlD[SDL_N]; uniform vec3 sdlC[SDL_N]; uniform vec3 sdlK[SDL_N];
  uniform float sdlR[SDL_N];
  uniform vec3 sdlAmb, sdlFogC; uniform float sdlFogD, sdlTime;
  #define SDL_SPILL_GAIN ${BOARD_SPILL.gain.toFixed(3)}
  #define SDL_SPILL_TINT vec3(${BOARD_SPILL.tint.map((v) => v.toFixed(3)).join(', ')})
  #define SDL_SPILL_HALF ${BOARD_SPILL.half.toFixed(2)}
  #define SDL_SPILL_RANGE ${BOARD_SPILL.range.toFixed(2)}
  #define SDL_SPILL_WRAP ${BOARD_SPILL.wrap.toFixed(3)}
  #define SDL_SPILL_POOL ${BOARD_SPILL.pool.toFixed(3)}
  #define SDL_SPILL_FULL ${BOARD_SPILL.full.toFixed(2)}
  uniform vec4 sdlPool, sdlPoolK, sdlSpill;
  // the pool of floodlight in this frame (setPool): the banks are trained on what the shot is about, and the light falls
  // away toward the frame's edges (never below sdlPool.w), so a stunt stands lit in a dark bowl, not on a flat grey one
  float sdlPoolAt(vec3 p){
    if (sdlPool.w >= 0.999) return 1.0;
    vec3 q = (viewMatrix * vec4(p, 1.0)).xyz;
    vec2 ndc = q.xy / max(-q.z * sdlPoolK.x, 1e-3);
    // ndc: y -1..1 up the frame, x -aspect..aspect across it (a round pool is round on screen); wide stretches it across
    vec2 e = ndc - vec2(sdlPool.x * sdlPoolK.y, sdlPool.y);
    e.x /= sdlPoolK.w * max(1.0, sdlPoolK.y * 0.72);
    return mix(sdlPool.w, 1.0, 1.0 - smoothstep(sdlPool.z, sdlPoolK.z, length(e)));
  }
  vec3 sdlE(int i, vec3 p, out vec3 L){
    vec3 d = sdlP[i] - p; float r = length(d); L = d / max(r, 1e-4);
    float cone = sdlK[i].z > 0.5 ? 1.0 : smoothstep(sdlK[i].x, sdlK[i].y, dot(-L, sdlD[i]));
    if (i < SDL_PYL) {
      cone *= sdlPoolAt(p) * mix(1.0, SDL_FALL_TOP, smoothstep(SDL_FALL_Y0, SDL_FALL_Y1, p.y));
      // the spill on the stands thins with the distance from the lamp head (LIGHT_SHAPE.reach)
      float q = SDL_REACH_AT / max(r, 1.0);
      cone *= mix(1.0, clamp(q * q, SDL_REACH_MIN, SDL_REACH_MAX), SDL_REACH * smoothstep(SDL_REACH_Y0, SDL_REACH_Y1, p.y));
    }
    float fall = sdlR[i] > 0.0 ? 1.0 / (1.0 + r*r / (sdlR[i]*sdlR[i]*0.04)) * (1.0 - smoothstep(sdlR[i]*0.7, sdlR[i], r)) : 1.0;
    return sdlC[i] * cone * fall;
  }
  // the scoreboard's wash on the tiers under it (BOARD_SPILL): its irradiance at p times how much of it a surface
  // facing n takes (a wide source, so it wraps round a body)
  vec3 sdlSpillOn(vec3 p, vec3 n){
    if (sdlSpill.w <= 0.0) return vec3(0.0);
    vec3 d = sdlSpill.xyz - p; float r = length(d);
    if (r >= SDL_SPILL_RANGE) return vec3(0.0);
    vec3 s = sdlC[0] + sdlC[1] + sdlC[2] + sdlC[3];
    float lvl = clamp((s.x + s.y + s.z) / SDL_SPILL_FULL, 0.0, 1.0);
    float fall = (1.0 - smoothstep(SDL_SPILL_RANGE * 0.6, SDL_SPILL_RANGE, r)) / (1.0 + r * r / (SDL_SPILL_HALF * SDL_SPILL_HALF));
    float nl = max(dot(n, d / max(r, 1e-4)) * (1.0 - SDL_SPILL_WRAP) + SDL_SPILL_WRAP, 0.0);
    return SDL_SPILL_TINT * (SDL_SPILL_GAIN * sdlSpill.w * lvl * fall * nl * mix(1.0, sdlPoolAt(p), SDL_SPILL_POOL));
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
    dif += sdlSpillOn(p, n);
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
    dif += sdlSpillOn(p, n);
  }
  // sdlShadeV plus a glossy coat over the surface (card stock's varnish, a poncho, wet paint): coat is the coat's
  // highlight from every lamp (GGX at roughness rough, Fresnel from f0; add it to the colour as it is), and back
  // the irradiance on the surface's other side (for light coming through thin stock)
  void sdlShadeC(vec3 p, vec3 n, vec3 v, float shin, vec4 vis, float rough, float f0, out vec3 dif, out vec3 spec, out vec3 coat, out vec3 back){
    dif = sdlAmb * (0.6 + 0.4 * n.y); spec = vec3(0.0); coat = vec3(0.0); back = sdlAmb * (0.6 - 0.4 * n.y);
    float a = rough * rough, a2 = a * a;
    float nv = max(dot(n, v), 1e-3);
    for(int i = 0; i < SDL_N; i++){
      if(sdlC[i].x + sdlC[i].y + sdlC[i].z <= 0.0) continue;
      vec3 L; vec3 E = sdlE(i, p, L);
      if (i < 4) E *= (i == 0 ? vis.x : i == 1 ? vis.y : i == 2 ? vis.z : vis.w);
      float nlS = dot(n, L);
      back += E * max(-nlS, 0.0);
      if (nlS <= 0.0) continue;
      float nl = nlS;
      dif += E * nl;
      vec3 h = normalize(L + v);
      float nh = max(dot(n, h), 0.0);
      spec += E * pow(nh, shin) * (shin + 8.0) * 0.0398 * nl;
      float dd = nh * nh * (a2 - 1.0) + 1.0;
      float D = a2 / (3.14159265 * dd * dd);
      float G = 0.5 / (nl * (nv * (1.0 - a) + a) + nv * (nl * (1.0 - a) + a));
      float F = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0);
      coat += E * (D * G * F * nl);
    }
    dif += sdlSpillOn(p, n);
  }
  // the haze's colour along a ray from the lens (unit rd): the flat haze plus each pylon's forward-scattered glow
  vec3 sdlHazeC(vec3 rd){
    vec3 c = sdlFogC;
    float g = SDL_HAZE_G, g2 = g * g;
    for(int i = 0; i < SDL_PYL; i++){
      float mu = dot(rd, normalize(sdlP[i] - cameraPosition));
      // Henyey-Greenstein, scaled so looking straight at the lamp gives 1
      float ph = pow((1.0 - g) * (1.0 - g) / (1.0 + g2 - 2.0 * g * mu), 1.5);
      c += sdlC[i] * (SDL_HAZE_GAIN * ph);
    }
    return c;
  }
  vec3 sdlFog(vec3 col, vec3 p){
    vec3 ray = p - cameraPosition;
    float d = length(ray);
    return mix(col, sdlHazeC(ray / max(d, 1e-4)), 1.0 - exp(-d * sdlFogD * SDL_HAZE_THICK));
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

/**
 * THE POOL (sweep 8): where the banks are trained in this frame. Every pylon's light on every shader that reads SDL_U
 * falls from full inside `inner` to `floor` at `outer` (radii in half frame-heights from the pool's centre `x, y`,
 * -1..1 in the frame; `wide` stretches the ellipse across, on top of the frame's own aspect), so what a shot is about
 * stands lit in a darker bowl, not on a flat grey one. It is locked to the frame, so a slow push never slides it across
 * a picture. Stadium.pose() sets POOL_DEFAULT every sub-frame; a shot may call setPool() after pose(), before render
 * (`null` turns it off: every lamp at full).
 */
export interface Pool {
  x?: number;
  y?: number;
  inner?: number;
  outer?: number;
  floor?: number;
  wide?: number;
}
export const POOL_DEFAULT = { x: 0, y: -0.06, inner: 0.5, outer: 1.55, floor: 0.26, wide: 1 };
export function setPool(o: Pool | null) {
  const U = SDL_U;
  if (!o) {
    U.sdlPool.value.set(0, 0, 1, 1);
    return;
  }
  const P = { ...POOL_DEFAULT, ...o };
  U.sdlPool.value.set(P.x, P.y, P.inner, P.floor);
  U.sdlPoolK.value.z = P.outer;
  U.sdlPoolK.value.w = P.wide;
}
/** the frame's lens, for the pool: Stadium's sky mesh calls this just before anything is drawn */
export function poolLens(cam: { fov: number; aspect: number }) {
  SDL_U.sdlPoolK.value.x = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
  SDL_U.sdlPoolK.value.y = cam.aspect;
}
/**
 * THE NIGHT'S TINT (sweep 8), on every shot's grade: floodlit paper warm against a navy night, shadows lifted toward
 * blue. It was neutral: whites read lavender-grey, the stands a flat grey sheet.
 */
export const NIGHT_TINT = {
  gain: [1.04, 1.0, 0.93] as [number, number, number],
  lift: [0.002, 0.003, 0.011] as [number, number, number],
  /** the stands' fine rows of cards turned chromatic aberration into rainbow moiré */
  aberration: 0.08,
  bloom: 0.2,
  halation: 0.1,
};

/** linear colours of the lamps */
export const LAMP = {
  cool: new THREE.Color(SD.flood),
  warm: new THREE.Color(SD.floodWarm),
  /** a metal-halide lamp warming up: dim blue-green */
  cold: new THREE.Color('#7FD6E8'),
  /** a dying lamp's glass */
  ember: new THREE.Color('#FF7A2A'),
};
