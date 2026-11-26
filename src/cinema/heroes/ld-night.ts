import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Cinema } from '../cinema.ts';
import { LD } from '../songs/ladder/palette.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import { LD_U, LD_GLSL, NIGHT, ldSurface, neonLazy, type NightLight } from './ld-neon.ts';

/**
 * THE NIGHT (No. 17 "Ladder in the Dark"; builder A owns it, every section stands in it). The flat rooftops of a
 * dark mid-century city in the rain, at real scale (metres, y up): the set roof under the camera (wet tar that
 * mirrors every sign, puddles rippling in the rain, a brick parapet with coping, a water tank on its stand,
 * chimneys, vents, a roof-access bulkhead with a caged work lamp), the city's blocks around it (window grids, a low
 * lit share, the same integer hash in JS and GLSL so a caller knows which window is lit), the steel SIGN TOWERS
 * (open lattice painted black, rusting at the joints, a grated foot platform) with the mount frames every builder
 * hangs things on, the RAIN (streaks that glint only where a sign lights them), HAZE, the LOW CLOUD that swallows
 * every tower above `cloudBase` (lit from below by the city's sodium glow and by the signs under it), and the
 * BLACKOUT ("(boom)": every window and the city's glow to black on one frame).
 * Everything is a pure function of the state you pass (frames render out of order).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Night, levelShot, makeTower, TOWER, SET, ROW, CENTRE, STREET } from '../../../heroes/ld-night.ts';
 *
 *   const night = await Night.create(cin, {
 *     layout?: 'row' | 'forest' | 'centre' | 'rooftop',   // which towers stand where (below)
 *     seed?: 0, roof?: true (the set roof + its props), reflect?: true (the set roof is a real mirror),
 *     rain?: true, city?: true, towers?: number (override the layout's count),
 *     carve?: [{ x0, x1, z0, z1 }] (no filler block meets these world rects: E's street),
 *     towerBuilding?: true (false: no block under the towers; E builds its own),
 *   });
 *   ctx.group.add(night.group);          // (it also hooks NIGHT, the light gatherer, into night.group)
 *   night.update(cin, sub.t, {           // once per SUB-frame, AFTER cin.shot() (the sky and the rain follow the lens)
 *     frameT: sub.frameT,                // the rain's streaks key on it (identical across sub-frames: one streak, not dots)
 *     cloudBase?: 40,                    // world y of the low cloud's base (B's hook 1 closes it a notch per "dark")
 *     blackout?: 0,                      // 0..1: 1 = every window, the city's glow and the work lamps dark (B's boom)
 *     windows?: 0.09,                    // the share of the city's windows that are lit (E: up to 1 in the outro)
 *     rain?: 1, haze?: 1, glow?: 1,      // rain density/brightness, haze density, the city's sodium glow (multipliers)
 *     cloudLit?: 1, lidLight?: 0,        // the lid's own light (multiplier, warms above 1); its light on surfaces (0..1)
 *     lamps?: 1,                         // the caged work lamps on the set roof
 *     wet?: 1,                           // the set roof's mirror strength
 *     lensDrops?: 1,                     // the raindrops right by the lens that bokeh into soft discs of sign colour
 *     city?: 1,                          // 0 hides every city block (E's street)
 *   });
 *
 *   night.towers: Tower[]                 each { index, group, roofY, base (world, the roof under the ladder face),
 *                                         ladderFrame, footFrame, dangerFrame (THREE.Object3D: add your things to them),
 *                                         height (m above its roof) }
 *     ladderFrame  origin = the foot platform's centre (TOWER.platform m above the roof), +Y up, the climbing face
 *                  toward +Z: B's ladder (rung i at y = 1.0·i; plates 6.2 m left, 3.3 m right; hoops to z ≈ 1.05)
 *     footFrame    origin = the bottom centre of the company sign's backer (TOWER.footSign m above the roof),
 *                  face +Z: D's CompanySign (up to ~4.4 m wide, 2.6 m tall below the platform)
 *     dangerFrame  origin = the centre of the enamel DANGER plate's face, beside the ladder above the rung plates
 *                  (ladder-local x = TOWER.dangerX −2.4, y = TOWER.dangerRung 12.0), face +Z: D's EnamelPlate (its work
 *                  lamp sits above it; a rider plate can hang under it down to y ≈ 10.9)
 *   night.tower(i)                        the same, by index (the row: 0..7 from left to right)
 *   night.layout                          the layout's name; night.cloudBase (world y) after update
 *   night.view(name, portrait, i?)        → { pos, target, fov } (world; level or up: the camera rule):
 *     'rooftop' the set roof at eye height along the parapet · 'row' across the row of towers · 'forest' the
 *     skyline of towers · 'foot' tower i's company sign · 'danger' tower i's DANGER plate · 'macroRung' close and
 *     level on rung `rung` of tower i's ladder (view(name, portrait, i, rung))
 *
 *   makeTower(index?) → Tower        one tower on its own (lattice, platform, frames; origin at its base, ladder face
 *                                    +Z) for sections that place towers themselves (D's merge); add .group anywhere
 *   levelShot(cin, pos, target, { fov, focus?, aperture?, roll?, allowDown? })
 *       THE CAMERA RULE as a helper: until "Climb down." (190.72) a target below the lens is raised to the lens's
 *       height (level), never lower. Only E's outro passes allowDown: true.
 *
 * Coordinates (SET, ROW, CENTRE, STREET are exported): the set roof is y = 0 around the origin (x −34…34, z −14…18,
 * the parapet along its north edge z = −14); the street is y = −36 everywhere and is never seen before E's outro.
 * The row's towers are 16 m apart (x = −56 … +56): towers 2–5 stand on the set roof at z = −6 (their signs land in
 * its mirror), 0, 1, 6, 7 on the next roofs (heights −0.6…2.0). The centre tower is at (0, 3.0, −40) on a block
 * x −14…14, z −54…−27 across a 13 m street north of the set roof. The forest scatters dozens across the skyline
 * 60–330 m away. The camera's far plane is 400 m.
 */

type V3 = THREE.Vector3Like;
const lin = (c: THREE.ColorRepresentation) => new THREE.Color(c);

/** tower dimensions (m) */
export const TOWER = {
  /** lattice width (x) and depth (z, behind the ladder face) */
  w: 2.2,
  d: 1.6,
  /** panel height (girts every …) */
  panel: 1.5,
  /** the foot platform's height above the roof (= ladderFrame's origin) */
  platform: 3.6,
  /** the foot platform's guard rail's height: under rung 1's plates (their bottom is about 0.58 m up) */
  guard: 0.5,
  /** the company sign's bottom above the roof */
  footSign: 0.7,
  /** the DANGER plate's centre on the ladder (ladder-local x, y, m): above the rung plates (B builds them to rung 10) */
  dangerX: -2.4,
  dangerRung: 12.0,
  /** total height above the roof (well into the cloud) */
  height: 46,
  /** the ladder face's z in front of the lattice's front legs */
  face: 0.18,
};

/** the set roof (world): x x0…x1, z z0…z1 at y = 0; the parapet runs along its north edge (z0) and its sides */
export const SET = { x0: -34, x1: 34, z0: -14, z1: 18, parapetH: 1.03 };
/** the row: towers at x = x0 + i·dx; those on the set roof at z, the rest on the next roofs at these heights */
export const ROW = { x0: -56, dx: 16, z: -6, side: [1.2, -0.6, 0.0, 0.0, 0.0, 0.0, 0.8, 2.0] };
/** the centre tower (the world ladder) and its block across the street north of the set roof */
export const CENTRE = { x: 0, z: -40, roofY: 3.0, w: 28, south: -27, north: -54, parapetZ: -14 };
/** the street under every block (never seen until E's outro) */
export const STREET = -36;

export interface Tower {
  index: number;
  group: THREE.Group;
  roofY: number;
  base: THREE.Vector3;
  ladderFrame: THREE.Object3D;
  footFrame: THREE.Object3D;
  dangerFrame: THREE.Object3D;
  height: number;
}

export interface NightOpts {
  layout?: 'row' | 'forest' | 'centre' | 'rooftop';
  seed?: number;
  roof?: boolean;
  reflect?: boolean;
  rain?: boolean;
  city?: boolean;
  towers?: number;
  /** skip every filler city block whose footprint meets one of these rects (world x0…x1, z0…z1): E's street */
  carve?: { x0: number; x1: number; z0: number; z1: number }[];
  /** false: no block under the towers (the centre tower's block, or a row/forest tower's own roof): E builds its own */
  towerBuilding?: boolean;
  /** = towerBuilding (ld-e's name) */
  centreBuilding?: boolean;
  /** 'forest': towers 0… stand at these world spots (roof y, ladder face z) before the scattered ones (A's v1 near lab) */
  near?: { x: number; y: number; z: number }[];
  /** extra blocks (world centre x, z; size w, d; roof height top) built before the filler city, which keeps clear of
   *  them: roofs for towers a section moves itself (D's bridge: the companies' towers slide in along one roofline) */
  blocks?: { x: number; z: number; w: number; d: number; top: number; floorH?: number; bay?: number }[];
}

export interface NightUpdate {
  frameT?: number;
  cloudBase?: number;
  blackout?: number;
  windows?: number;
  rain?: number;
  haze?: number;
  glow?: number;
  /** how strongly the lights glow in the haze in front of surfaces, against the night's default (1). Lower it for a
   *  close-up of a lit figure: the glow is half a metre wide, so close it is a flat veil over the whole frame */
  scatter?: number;
  /** the lights' glow in the wet air seen against the SKY (0 = none, the default: the night as it was). With it a
   *  sign in front of open sky lights the air round it, falling off over a few metres (the bridge's ring) */
  air?: number;
  /** the low cloud's underside lit by the whole city below (multiplier on its own light, 1 = the night's default;
   *  above 1 it also warms toward sodium): the lid reads as a glowing ceiling every tower climbs into (v1's F1) */
  cloudLit?: number;
  /** the lit lid's light on everything under it (ld-neon `ldLidC`; sweep 7), as a fraction of a full overcast's: at 1
   *  a face that looks up is as bright as the lid over it × its albedo, an upright face half that. 0 (the default) =
   *  the night as before. It rides on the lid's own colour (cloudLit, glow), so a lit lid lights the white enamel and
   *  the transformer's paint softly and a dark lid lights nothing; the near-black paint of a can stays dark paint */
  lidLight?: number;
  /** 0..1 rolls of cloud a few metres across in the lid, drifting, the lid opaque overhead: for a low lit lid seen from
   *  under it, which is otherwise one flat tone (sweep 8). Default: up with `cloudLit` (none at 1, full by 1.6) */
  cloudFine?: number;
  lamps?: number;
  wet?: number;
  /** 0 hides every city block (E's street) */
  city?: number;
  /** 0..1 the skyline (SKY): the far blocks fade up into a thinner cloud with their lit windows glowing through it, the
   *  windows lit in irregular rows, the roofs' furniture and slow red obstruction lights (the intro; 0 = as before) */
  skyline?: number;
  /** the drops near the lens that bokeh (multiplier; 0 = none, e.g. a macro) */
  lensDrops?: number;
}

/** THE CAMERA RULE: a target below the lens is raised to the lens's height (until "Climb down.") */
/** THE CAMERA RULE's soft floor (m): a target that sinks toward lens height is eased onto it over this band (a smooth
 *  max, never below the lens), so a move that crosses level has no corner in its tilt (the polish pass, 2026-10-23) */
export const LEVEL_SOFT = 0.3;
export function levelShot(cin: Cinema, pos: V3, target: V3, o: { fov?: number; focus?: number; aperture?: number; roll?: number; allowDown?: boolean } = {}) {
  const h = Math.max(LEVEL_SOFT - Math.abs(target.y - pos.y), 0) / LEVEL_SOFT;
  const ty = o.allowDown ? target.y : Math.max(target.y, pos.y) + (h * h * LEVEL_SOFT) / 4;
  cin.shot(pos, { x: target.x, y: ty, z: target.z }, o);
}

// ================================================================ integer hash (identical in JS and GLSL)
function h32(x: number) {
  x >>>= 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
}
/** 0..1 for a window: building b, face f (0 +x, 1 −x, 2 +z, 3 −z), floor fl, column col, channel ch */
export function windowRnd(b: number, f: number, fl: number, col: number, ch = 0) {
  let k = h32(b * 4 + f);
  k = h32((k ^ Math.imul(fl + 1, 0x9e3779b9)) >>> 0);
  k = h32((k ^ Math.imul(col + 1000, 0x85ebca6b)) >>> 0);
  return (h32((k ^ Math.imul(ch + 1, 0x27d4eb2d)) >>> 0) & 0xffffff) / 16777216;
}
const GLSL_HASH = /* glsl */ `
  uint h32(uint x){ x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return x; }
  float windowRnd(int b, int f, int fl, int col, int ch){
    uint k = h32(uint(b * 4 + f));
    k = h32(k ^ (uint(fl + 1) * 0x9e3779b9u));
    k = h32(k ^ (uint(col + 1000) * 0x85ebca6bu));
    return float(h32(k ^ (uint(ch + 1) * 0x27d4eb2du)) & 0xffffffu) / 16777216.0;
  }
`;
const lh = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ================================================================ uniforms owned by the night
const NU = {
  uWinLit: { value: 0.12 },
  /** 0..1 the skyline treatment (update({ skyline })): irregular lit rows, the thinner far cloud, rooftop props */
  uSkyline: { value: 0 },
  uBlack: { value: 0 },
  /** 0..1 the lid's near billows in the sky shader (update({ cloudFine })) */
  uCloudFine: { value: 0 },
  uRainK: { value: 1 },
  uFrameT: { value: 0 },
  uWet: { value: 1 },
};

// ================================================================ the city's buildings (window grids)
interface Bld {
  id: number;
  x: number;
  z: number;
  w: number;
  d: number;
  top: number;
  floorH: number;
  bay: number;
  share: number;
}

/**
 * THE SKYLINE (update({ skyline: 1 }); the intro's far blocks, sweep 7 #23). At the night's default the far blocks
 * the low lens sees over the next roofs are the parts of them that stand in the low cloud, so they read as flat grey
 * boxes. With the skyline on: the cloud on the city is SKY.cloud of its density (the blocks fade upward into it), a lit
 * window's light carries further through it than the wall round it (SKY.glow of the cloud's depth: a glow in the
 * murk) and burns up to SKY.bright times the night's default, ramping in over SKY.brightFrom m (a far lit room against
 * the cloud's glow: at 1 they read darker than the lid behind them; a near one at 5 burned white under boss S1's sign), the windows are lit in irregular rows (runs of 2-6 on a floor lit together, SKY.run of a block's runs at
 * most, the block's own mood deciding how many; single windows besides, SKY.one), the office runs cool fluorescent;
 * and the roofs get their furniture (skylineProps: coping, stair bulkheads, water tanks on stands, plant boxes,
 * antenna masts) with red obstruction lights breathing slowly (SKY.beat s) on the masts and the tall blocks' corners.
 */
export const SKY = { cloud: 0.4, glow: 0.35, bright: 5, brightFrom: [25, 90], run: 0.75, one: 1.6, beat: 3.2, beacon: 1.6 };
const CITY_ATMOS = /* glsl */ `
  uniform float uSkyline;
  // ld-neon's ldAtmos with the skyline's cloud: the same sum, its cloud depth scaled by SKY.cloud (at uSkyline 1),
  // and the emission (em) seen through SKY.glow of the cloud's depth; at uSkyline 0 it is ldAtmos(col + em, p)
  vec3 cityAtmos(vec3 col, vec3 em, vec3 p){
    vec3 o = cameraPosition; vec3 d = p - o; float tm = length(d); d /= max(tm, 1e-4);
    float odH = ldHaze * tm;
    float odC = ldCloudOD(o, d, tm) * mix(1.0, ${SKY.cloud.toFixed(3)}, uSkyline);
    vec3 ins = vec3(0.0);
    vec3 cl = vec3(0.0);
    float sIn = d.y > 1e-4 ? max((ldCloudBase - o.y) / d.y, 0.0) : (o.y > ldCloudBase ? 0.0 : 1e9);
    vec3 pe = o + d * min(sIn, tm);
    for(int i = 0; i < LDN; i++){
      if(i >= ldN) break;
      vec3 q = ldSegRay(ldL0[i], ldL1[i], o, d);
      vec3 oq = q - o; float b = dot(oq, d); float h = sqrt(max(dot(oq, oq) - b * b, 0.0) + 0.3);
      ins += ldLC[i] * (atan((tm - b) / h) - atan(-b / h)) / h * exp(-h * 0.22);
      vec3 qc = ldSeg(ldL0[i], ldL1[i], pe); vec3 dc = pe - qc;
      cl += ldLC[i] / (dot(dc, dc) + 9.0);
    }
    float Th = exp(-odH), Tc = exp(-odC);
    vec3 cloudCol = ldLid(d.y) + cl * 0.2 * ldGainInv * (1.0 - ldCloudDim);
    vec3 r = col * Th * Tc + ins * ldScatter * ldHaze * 4.0 * Th * ldGainInv + ldHazeC * (1.0 - Th) + cloudCol * (1.0 - Tc) * Th;
    float far = 1.0 + ${(SKY.bright - 1).toFixed(2)} * smoothstep(${SKY.brightFrom[0].toFixed(1)}, ${SKY.brightFrom[1].toFixed(1)}, tm);
    return r + em * Th * mix(Tc, exp(-odC * ${SKY.glow.toFixed(3)}) * far, uSkyline);
  }
`;
const CITY_VERT = /* glsl */ `
  attribute vec4 aBld;   // id, floor height, bay width, lit share
  attribute vec3 aMin;   // the building's min corner (x, street y, z)
  attribute float aTop;  // roof height
  varying vec3 vW; varying vec3 vN; varying vec4 vBld; varying vec3 vMin; varying float vTop;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vBld = aBld; vMin = aMin; vTop = aTop;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CITY_FRAG = /* glsl */ `
  ${LD_GLSL}
  ${NOISE}
  ${GLSL_HASH}
  ${CITY_ATMOS}
  uniform float uWinLit, uBlack;
  varying vec3 vW; varying vec3 vN; varying vec4 vBld; varying vec3 vMin; varying float vTop;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 dif, spec;
    vec3 col;
    vec3 em = vec3(0.0);
    if(N.y > 0.5){
      // a flat roof: wet tar
      ldShade(vW, N, V, 0.12, dif, spec);
      vec3 alb = vec3(0.022, 0.021, 0.022) * (0.8 + 0.4 * vnoise(vW * 0.7));
      col = alb * dif * 0.318 + spec * 0.08 + ldEnv(reflect(-V, N)) * 0.08;
    } else {
      int face = abs(N.x) > 0.5 ? (N.x > 0.0 ? 0 : 1) : (N.z > 0.0 ? 2 : 3);
      vec3 T = vec3(-N.z, 0.0, N.x);
      float u = dot(vW.xz - vMin.xz, T.xz);
      float v = vW.y - vMin.y;
      float fh = vBld.y, bw = vBld.z;
      int fl = int(floor(v / fh));
      int cl = int(floor(u / bw));
      vec2 cell = vec2(fract(u / bw), fract(v / fh));
      // brick-dark facade with a parapet band at the top and floor lines
      float band = smoothstep(vTop - 0.9, vTop - 0.85, vW.y);
      float fl0 = 1.0 - smoothstep(0.0, 0.04, abs(cell.y - 0.02));
      vec3 alb = vec3(0.05, 0.038, 0.034) * (0.75 + 0.5 * vnoise(vec3(vW.xz * 0.9 + vW.y, vBld.x))) * (1.0 - 0.3 * fl0);
      alb = mix(alb, vec3(0.06, 0.06, 0.062), band);
      // the window: a sash window in the middle of the bay (44% wide, 52% of the floor), a stone sill under it
      vec2 wq = abs(cell - vec2(0.5, 0.5)) / vec2(0.22, 0.26);
      float inWin = (1.0 - band) * step(max(wq.x, wq.y), 1.0) * step(vW.y, vTop - 1.2) * step(1.0, v);
      float sill = (1.0 - band) * step(abs(cell.x - 0.5), 0.25) * step(abs(cell.y - 0.225), 0.014) * step(1.0, v);
      ldShade(vW, N, V, mix(0.8, 0.05, inWin), dif, spec);
      col = alb * dif * 0.318 * (1.0 - inWin) + spec * mix(0.02, 0.6, inWin) + vec3(0.03) * dif * sill;
      if(inWin > 0.5){
        int b = int(vBld.x + 0.5);
        float r0 = windowRnd(b, face, fl, cl, 0);
        float lit = step(r0, uWinLit * vBld.w) * (1.0 - uBlack);
        float r1 = windowRnd(b, face, fl, cl, 1);
        float r2 = windowRnd(b, face, fl, cl, 2);
        // warm tungsten mostly; a few cool fluorescents; a TV's blue flicker
        vec3 lamp = mix(vec3(1.0, 0.55, 0.24), vec3(1.0, 0.7, 0.42), r1);
        if(r2 > 0.9) lamp = vec3(0.55, 0.7, 1.0) * 0.8;
        if(r2 > 0.97) lamp = vec3(0.35, 0.5, 1.0) * (0.6 + 0.4 * fract(sin(floor(ldTime * 9.0 + r1 * 40.0) * 12.9898) * 43758.5));
        if(uSkyline > 0.0){
          // the skyline: a floor's windows in runs of 2-6 lit or dark together (an office floor, a corridor, a flat's
          // rooms); the block's mood decides how many; single windows besides
          float mood = windowRnd(b, 0, -3, 0, 6);
          float runW = 2.0 + floor(5.0 * windowRnd(b, face, fl, -5, 4));
          int run = int(floor(float(cl) / runW));
          float rr = windowRnd(b, face, fl, run + 400, 5);
          float runLit = step(rr, uSkyline * ${SKY.run.toFixed(3)} * mood * mood);
          float one = step(r0, uWinLit * vBld.w * (1.0 + uSkyline * ${SKY.one.toFixed(3)} * mood));
          lit = max(one, runLit) * (1.0 - uBlack);
          // an office run burns cool fluorescent, one tube colour along it
          if(runLit > 0.5 && windowRnd(b, face, fl, run + 400, 7) < 0.45) lamp = vec3(0.62, 0.78, 1.0) * (0.85 + 0.15 * r1);
        }
        vec2 wc = (cell - vec2(0.5, 0.5)) / vec2(0.22, 0.26);
        // the sash frames: a meeting rail across the middle, glazing bars, the frame round the edge (dark paint)
        float px = fwidth(wc.x) * 1.5 + 0.02;
        float frame = 1.0 - smoothstep(0.86, 0.86 + px, max(abs(wc.x), abs(wc.y)));
        float bars = smoothstep(0.035, 0.035 + px, abs(wc.y - 0.02)) * smoothstep(0.03, 0.03 + px, abs(wc.x));
        float glass = frame * bars;
        // a room behind the glass: lit from a lamp low in the room, falling off to the ceiling; curtains, blinds, a figure's shadow
        float room = (0.45 + 0.55 * exp(-dot(wc - vec2(r2 - 0.5, -0.4), wc - vec2(r2 - 0.5, -0.4)) * 1.4));
        float blinds = r1 > 0.62 ? 0.55 + 0.45 * smoothstep(0.35, 0.6, fract(wc.y * 9.0)) : 1.0;
        float curtain = r1 < 0.3 ? 1.0 - 0.75 * smoothstep(0.4, 0.75, abs(wc.x + (r2 - 0.5) * 0.2)) : 1.0;
        float shadow = r2 > 0.55 && r2 < 0.62 ? 1.0 - 0.7 * smoothstep(0.3, 0.1, length((wc - vec2(0.2, -0.3)) * vec2(1.6, 0.8))) : 1.0;
        em += lamp * lamp * lit * room * blinds * curtain * shadow * glass * (0.25 + 0.75 * r2) * 0.075;
        col += ldEnv(reflect(-V, N)) * 0.25 * (1.0 - lit) * glass;
        col += alb * dif * 0.318 * (1.0 - glass);
      }
    }
    gl_FragColor = vec4(cityAtmos(col, em, vW), 1.0);
  }`;

function cityMesh(blds: Bld[]) {
  const pos: number[] = [];
  const nrm: number[] = [];
  const bld: number[] = [];
  const mn: number[] = [];
  const top: number[] = [];
  for (const b of blds) {
    const g = new THREE.BoxGeometry(b.w, b.top - STREET, b.d).toNonIndexed();
    g.translate(b.x, (b.top + STREET) / 2, b.z);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      // skip the underside
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      bld.push(b.id, b.floorH, b.bay, b.share);
      mn.push(b.x - b.w / 2, STREET, b.z - b.d / 2);
      top.push(b.top);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aBld', new THREE.Float32BufferAttribute(bld, 4));
  g.setAttribute('aMin', new THREE.Float32BufferAttribute(mn, 3));
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...LD_U, ...NU }, vertexShader: CITY_VERT, fragmentShader: CITY_FRAG }));
  m.frustumCulled = false;
  m.name = 'night-city';
  return m;
}

// ================================================================ the skyline's roofs (update({ skyline }))
const PROP_FRAG = /* glsl */ `
  ${LD_GLSL}
  ${NOISE}
  ${CITY_ATMOS}
  varying vec3 vW; varying vec3 vN; varying vec3 vCol;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 dif, spec;
    ldShade(vW, N, V, 0.35, dif, spec);
    vec3 alb = vCol * (0.75 + 0.5 * vnoise(vW * 1.7));
    vec3 col = alb * dif * 0.318 + spec * 0.06 + ldEnv(reflect(-V, N)) * 0.06;
    gl_FragColor = vec4(cityAtmos(col, vec3(0.0), vW), 1.0);
  }`;
const BEACON_VERT = /* glsl */ `
  ${LD_GLSL}
  uniform float uSkyline, uViewH, uBeatT;
  attribute vec2 aB;   // phase (0..1), strength
  varying float vK; varying float vHalo;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 o = cameraPosition; vec3 d = w.xyz - o; float tm = length(d); d /= max(tm, 1e-4);
    float odC = ldCloudOD(o, d, tm) * mix(1.0, ${SKY.cloud.toFixed(3)}, uSkyline);
    // a slow breath (an obstruction light's steady burn, calm): 0.35 .. 1
    float s = 0.5 + 0.5 * sin(6.28318 * (uBeatT / ${SKY.beat.toFixed(2)} + aB.x));
    vK = aB.y * (0.35 + 0.65 * s * s * (3.0 - 2.0 * s)) * exp(-ldHaze * tm) * exp(-odC * ${SKY.glow.toFixed(3)}) * uSkyline;
    vHalo = 1.0 - exp(-odC);
    vec4 mv = viewMatrix * w;
    gl_Position = projectionMatrix * mv;
    // a 0.5 m glow, wider in the cloud (its light scattered round it)
    float px = 0.5 * projectionMatrix[1][1] * uViewH * 0.5 / max(-mv.z, 0.1);
    gl_PointSize = clamp(px * (1.0 + 5.0 * vHalo), 8.0, 72.0);
  }`;
const BEACON_FRAG = /* glsl */ `
  varying float vK; varying float vHalo;
  void main(){
    vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
    if(r2 > 1.0) discard;
    float core = exp(-r2 * 10.0);
    float halo = exp(-r2 * 4.0) * (0.12 + 0.3 * vHalo) * (1.0 - r2);
    gl_FragColor = vec4(vec3(1.0, 0.07, 0.025) * vK * (core + halo), 1.0);
  }`;

/** the filler blocks' roofs (ids 200+): stone coping, stair bulkheads, water tanks on steel stands, plant boxes and,
 *  on the tall blocks, antenna masts; red obstruction lights on the masts and the tallest blocks' corners */
function skylineProps(blds: Bld[]) {
  const parts: THREE.BufferGeometry[] = [];
  const C = { brick: lin('#3a2620'), steel: lin('#1a1c20'), wood: lin('#2c2118'), stone: lin('#3c3a38') };
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
    g.deleteAttribute('uv');
    const n = g.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  const box = (c: THREE.Color, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y + h / 2, z);
    paint(g, c);
  };
  const cyl = (c: THREE.Color, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 14) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false).toNonIndexed();
    g.translate(x, y + h / 2, z);
    paint(g, c);
  };
  const lights: number[] = [];
  const beat: number[] = [];
  for (const b of blds) {
    if (b.id < 200) continue;
    const q = (k: number) => lh(b.id * 13.7 + k * 1.31);
    const y = b.top;
    // the coping round the parapet
    box(C.stone, b.w + 0.3, 0.14, 0.5, b.x, y, b.z - b.d / 2 + 0.1);
    box(C.stone, b.w + 0.3, 0.14, 0.5, b.x, y, b.z + b.d / 2 - 0.1);
    box(C.stone, 0.5, 0.14, b.d, b.x - b.w / 2 + 0.1, y, b.z);
    box(C.stone, 0.5, 0.14, b.d, b.x + b.w / 2 - 0.1, y, b.z);
    const sx = b.w / 2 - 3.2, sz = b.d / 2 - 3.2;
    // the stair bulkhead (the −x half)
    if (q(1) < 0.75) {
      const w = 2.6 + 1.4 * q(2), h = 2.6 + 0.8 * q(3), d = 2.6 + 1.0 * q(4);
      const x = b.x - sx * (0.3 + 0.6 * q(5)), z = b.z + (q(6) - 0.5) * 2 * sz;
      box(C.brick, w, h, d, x, y, z);
      box(C.steel, w + 0.25, 0.12, d + 0.25, x, y + h, z);
    }
    // the water tank on its stand (the +x half): a wooden barrel, a conical cap, steel legs and hoops
    if (q(7) < 0.45) {
      const r = 1.3 + 0.7 * q(8), legH = 2.2 + 1.4 * q(9), th = 2.8 + 1.2 * q(10);
      const x = b.x + sx * (0.3 + 0.6 * q(11)), z = b.z + (q(12) - 0.5) * 2 * sz;
      for (const lx of [-1, 1]) for (const lz of [-1, 1]) box(C.steel, 0.16, legH, 0.16, x + lx * r * 0.7, y, z + lz * r * 0.7);
      box(C.steel, r * 1.8, 0.14, r * 1.8, x, y + legH, z);
      cyl(C.wood, r, r, th, x, y + legH + 0.14, z, 18);
      const cone = new THREE.ConeGeometry(r * 1.08, r * 0.7, 18, 1, false).toNonIndexed();
      cone.translate(x, y + legH + 0.14 + th + r * 0.35, z);
      paint(cone, C.wood);
      for (let k = 1; k <= 3; k++) {
        const hoop = new THREE.TorusGeometry(r + 0.03, 0.03, 4, 18).toNonIndexed();
        hoop.rotateX(Math.PI / 2);
        hoop.translate(x, y + legH + 0.14 + (th * k) / 4, z);
        paint(hoop, C.steel);
      }
    }
    // plant boxes (fans and ducts)
    const nP = Math.floor(q(13) * 3.2);
    for (let k = 0; k < nP; k++) box(C.steel, 1.4 + 0.8 * q(20 + k), 1.0 + 0.5 * q(24 + k), 1.1 + 0.6 * q(28 + k), b.x + (q(32 + k) - 0.5) * 2 * sx, y, b.z + (q(36 + k) - 0.5) * 2 * sz);
    // the tall blocks: an antenna mast with its obstruction lights; the tallest also light their corners
    const tall = y > 14 || q(40) > 0.86;
    if (tall) {
      const h = 6 + 9 * q(41), x = b.x + (q(42) - 0.5) * sx, z = b.z + (q(43) - 0.5) * sz;
      cyl(C.steel, 0.2, 0.06, h, x, y, z, 8);
      box(C.steel, 1.6, 0.08, 0.08, x, y + h * 0.62, z);
      box(C.steel, 1.1, 0.08, 0.08, x, y + h * 0.82, z);
      const ph = q(44);
      lights.push(x, y + h + 0.1, z);
      beat.push(ph, SKY.beacon);
      if (h > 10) {
        lights.push(x, y + h * 0.55, z);
        beat.push(ph, SKY.beacon * 0.6);
      }
      if (y > 24) for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
        lights.push(b.x + cx * (b.w / 2 - 0.3), y + 0.35, b.z + cz * (b.d / 2 - 0.3));
        beat.push(ph + 0.5, SKY.beacon * 0.5);
      }
    }
  }
  const props = new THREE.Mesh(
    mergeNonIndexed(parts),
    new THREE.ShaderMaterial({
      uniforms: { ...LD_U, ...NU },
      vertexColors: true,
      vertexShader: /* glsl */ `varying vec3 vW; varying vec3 vN; varying vec3 vCol;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = color; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: PROP_FRAG,
    }),
  );
  props.frustumCulled = false;
  props.name = 'night-skyline-props';
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lights, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(beat, 2));
  const beacons = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: { ...LD_U, ...NU, uViewH: { value: 1080 }, uBeatT: { value: 0 } },
      vertexShader: BEACON_VERT,
      fragmentShader: BEACON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  beacons.frustumCulled = false;
  beacons.renderOrder = 25;
  beacons.name = 'night-skyline-beacons';
  return { props, beacons };
}

// ================================================================ the towers (open steel lattice)
const TOWER_FRAG = /* glsl */ `
  ${LD_GLSL}
  ${NOISE}
  varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vH;
  void main(){
    vec3 N = normalize(vN);
    if(!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vW);
    // black paint, wet; rust blooming at the joints (every panel) and bleeding down from them
    float ph = mod(vH, ${TOWER.panel.toFixed(2)});
    float below = exp(-(${TOWER.panel.toFixed(2)} - ph) * 3.5) + exp(-ph * 9.0) * 0.6;
    float n = vnoise(vW * vec3(6.0, 1.6, 6.0));
    float rust = clamp(below * smoothstep(0.35, 0.75, n + 0.25 * vnoise(vW * 23.0)), 0.0, 1.0) * vCol.r;
    vec3 alb = mix(vec3(${lin(LD.steel).toArray().map((x) => x.toFixed(4)).join(', ')}) * 1.1, vec3(${lin(LD.rust).toArray().map((x) => x.toFixed(4)).join(', ')}) * 0.5, rust);
    float rough = mix(0.16, 0.7, rust);
    vec3 dif, spec; ldShade(vW, N, V, rough, dif, spec);
    float nv = max(dot(N, V), 0.0);
    float F = 0.035 + 0.965 * pow(max(1.0 - nv, 0.0), 5.0) * (1.0 - rough);
    vec3 col = alb * dif * 0.318 + spec * F * (1.0 - 0.7 * rust) + F * ldEnv(reflect(-V, N)) * 0.7;
    gl_FragColor = vec4(ldAtmos(col, vW), 1.0);
  }`;
const TOWER_VERT = /* glsl */ `
  attribute float aH; varying vec3 vW; varying vec3 vN; varying vec3 vCol; varying float vH;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vH = aH;
    #ifdef USE_COLOR
      vCol = color;
    #else
      vCol = vec3(1.0);
    #endif
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** a box member from a to b (centre line), cross-section sw × sd (rotated so `sd` faces `side`) */
function member(a: THREE.Vector3, b: THREE.Vector3, sw: number, sd: number, list: THREE.BufferGeometry[], rustK = 1) {
  const len = a.distanceTo(b);
  if (len < 1e-4) return;
  const g = new THREE.BoxGeometry(sw, len, sd).toNonIndexed();
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.applyQuaternion(q);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(rustK), 3));
  list.push(g);
}
/** an angle-iron leg (L-section) from a to b; `ox`, `oz` = which way the flanges point */
function angleLeg(a: THREE.Vector3, b: THREE.Vector3, ox: number, oz: number, list: THREE.BufferGeometry[]) {
  const f = 0.11;
  const th = 0.012;
  member(a.clone().add(new THREE.Vector3((ox * f) / 2, 0, 0)), b.clone().add(new THREE.Vector3((ox * f) / 2, 0, 0)), f, th, list);
  member(a.clone().add(new THREE.Vector3(0, 0, (oz * f) / 2)), b.clone().add(new THREE.Vector3(0, 0, (oz * f) / 2)), th, f, list);
}

/** the lattice of one tower in its local frame: origin = roof under the ladder face's centre, +z = the ladder side */
function towerGeometry(height: number) {
  const L: THREE.BufferGeometry[] = [];
  const W = TOWER.w / 2;
  const z0 = 0; // front legs
  const z1 = -TOWER.d;
  const P = TOWER.panel;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // four angle-iron legs, flanges pointing in
  angleLeg(V(-W, 0, z0), V(-W, height, z0), 1, -1, L);
  angleLeg(V(W, 0, z0), V(W, height, z0), -1, -1, L);
  angleLeg(V(-W, 0, z1), V(-W, height, z1), 1, 1, L);
  angleLeg(V(W, 0, z1), V(W, height, z1), -1, 1, L);
  const s = 0.06;
  const th = 0.012;
  for (let y = P; y <= height; y += P) {
    // girts on all four faces (flat bar)
    member(V(-W, y, z0), V(W, y, z0), th * 2, s, L, 1);
    member(V(-W, y, z1), V(W, y, z1), th * 2, s, L, 1);
    member(V(-W, y, z0), V(-W, y, z1), s, th * 2, L, 1);
    member(V(W, y, z0), V(W, y, z1), s, th * 2, L, 1);
    const y0 = y - P;
    // X bracing on the sides and the back (the front stays open behind the ladder)
    member(V(-W, y0, z0), V(-W, y, z1), 0.05, 0.01, L, 0.6);
    member(V(-W, y0, z1), V(-W, y, z0), 0.05, 0.01, L, 0.6);
    member(V(W, y0, z0), V(W, y, z1), 0.05, 0.01, L, 0.6);
    member(V(W, y0, z1), V(W, y, z0), 0.05, 0.01, L, 0.6);
    member(V(-W, y0, z1), V(W, y, z1), 0.01, 0.05, L, 0.6);
    member(V(W, y0, z1), V(-W, y, z1), 0.01, 0.05, L, 0.6);
    // gusset plates at the front joints
    member(V(-W + 0.06, y - 0.08, z0 + 0.008), V(-W + 0.06, y + 0.08, z0 + 0.008), 0.16, 0.008, L, 1.3);
    member(V(W - 0.06, y - 0.08, z0 + 0.008), V(W - 0.06, y + 0.08, z0 + 0.008), 0.16, 0.008, L, 1.3);
  }
  // dunnage: two steel beams under the tower, across the roof
  member(V(-W - 1.2, 0.12, z0 + 0.3), V(W + 1.2, 0.12, z0 + 0.3), 0.24, 0.16, L, 1.4);
  member(V(-W - 1.2, 0.12, z1 - 0.3), V(W + 1.2, 0.12, z1 - 0.3), 0.24, 0.16, L, 1.4);
  // the foot platform: grating, toe boards, handrails on the sides
  const py = TOWER.platform;
  const pf = 1.25;
  member(V(-W - 1.0, py - 0.03, z1), V(W + 1.0, py - 0.03, z1), 0.06, 0.06, L, 1);
  for (let x = -W - 1.0; x <= W + 1.0 + 1e-3; x += 0.04) member(V(x, py - 0.02, z1), V(x, py - 0.02, z0 + pf), 0.006, 0.03, L, 0.8);
  member(V(-W - 1.0, py - 0.03, z0 + pf), V(W + 1.0, py - 0.03, z0 + pf), 0.05, 0.1, L, 1);
  for (const sx of [-1, 1]) {
    const x = sx * (W + 1.0);
    member(V(x, py - 0.03, z1), V(x, py - 0.03, z0 + pf), 0.06, 0.06, L, 1);
    // a low rail (sweep 8): at 1.05 m its front run and corner post stood in front of rung 1's plates and struck through
    // the last three zeros of $10,000,000,000 and the TOP RUNG? under it, in every shot of the film
    const gh = TOWER.guard;
    for (const zz of [z1, z0 + pf]) member(V(x, py, zz), V(x, py + gh, zz), 0.04, 0.04, L, 1);
    member(V(x, py + gh, z1), V(x, py + gh, z0 + pf), 0.04, 0.04, L, 1);
    member(V(x, py + gh * 0.5, z1), V(x, py + gh * 0.5, z0 + pf), 0.03, 0.03, L, 1);
    member(V(x, py + gh, z0 + pf), V(sx * 0.95, py + gh, z0 + pf), 0.04, 0.04, L, 1);
    member(V(sx * 0.95, py, z0 + pf), V(sx * 0.95, py + gh, z0 + pf), 0.04, 0.04, L, 1);
    // brackets under the platform's front
    member(V(sx * W, py - 0.9, z0), V(sx * W, py - 0.05, z0 + pf), 0.05, 0.05, L, 1);
  }
  // the company sign's hangers (two drop rods from the platform to the sign's top)
  for (const sx of [-1, 1]) member(V(sx * 1.6, TOWER.footSign + 2.7, z0 + 0.35), V(sx * 1.6, py - 0.05, z0 + 0.35), 0.03, 0.03, L, 1);
  const H: number[] = [];
  const parts = L.map((g) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) H.push(p.getY(i));
    return g;
  });
  const g = mergeNonIndexed(parts);
  g.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1));
  return g;
}

function mergeNonIndexed(parts: THREE.BufferGeometry[]) {
  let n = 0;
  for (const p of parts) n += p.getAttribute('position').count;
  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const a = p.getAttribute('position');
    const b = p.getAttribute('normal');
    const c = p.getAttribute('color');
    for (let i = 0; i < a.count; i++) {
      const k = (o + i) * 3;
      pos[k] = a.getX(i);
      pos[k + 1] = a.getY(i);
      pos[k + 2] = a.getZ(i);
      nrm[k] = b.getX(i);
      nrm[k + 1] = b.getY(i);
      nrm[k + 2] = b.getZ(i);
      col[k] = c ? c.getX(i) : 1;
      col[k + 1] = c ? c.getY(i) : 1;
      col[k + 2] = c ? c.getZ(i) : 1;
    }
    o += a.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ================================================================ rain
/**
 * THE RAIN'S LOOK (sweep 10, lift 1: the rain as a lens sees it). The page param `?rainlens=0` shows the rain as it was
 * before (hard-edged streaks, 14,000 of them, lit evenly by the sky).
 * - `lens`: 1 = a streak away from the plane of focus is as wide and as soft as the lens's blur disc there (and as much
 *   dimmer), drawn once from the lens's centre: a drop near the lens is a broad soft smear, never a sharp rectangle or a
 *   comb of copies (the aperture samples drew one copy each). 0 = every streak sharp.
 * - `taper`: the share of a streak's length over which each end fades (a drop's exposure has no hard start or stop).
 * - `count`: how many drops fall in the box round the lens (36 x 26 x 36 m).
 * - `sign`: how brightly a drop catches a sign's light (x the old level), and `forward`: how much more when the sign is
 *   behind the drop as the lens sees it (backlit rain is the rain a camera sees).
 * - `sky`: the grey every drop takes from the overcast (x the old level): lower = the rain shows where a sign lights it
 *   and falls away into the dark elsewhere.
 * - `minPx`: a far streak's half-width on screen (px at the render's height), so it never thins to a dotted line.
 */
export const RAIN_LOOK = { lens: 1, taper: 0.28, count: 26000, sign: 1.3, forward: 2.1, sky: 0.6, minPx: 1.1 };
const RAIN_OLD = { lens: 0, taper: 0, count: 14000, sign: 1, forward: 1.4, sky: 1, minPx: 1.1 };
const rainLook = () => (typeof location !== 'undefined' && location.search.includes('rainlens=0') ? RAIN_OLD : RAIN_LOOK);
const RAIN_N = Math.max(RAIN_LOOK.count, RAIN_OLD.count);
const RAIN_VERT = /* glsl */ `
  ${LD_GLSL}
  attribute vec4 aDrop;   // x, z in the box (0..1), phase, size
  attribute vec2 aQ;      // quad corner: x across (-1..1), y along (0..1)
  uniform float uFrameT, uRainK, uLen, uFall;
  uniform float uLensK, uTaper, uSignK, uFwdK, uSkyK, uMinPx;
  uniform float uFocus, uCoC, uPxH;
  uniform mat4 uBaseView, uBaseProj;
  uniform vec3 uBox, uWind;
  varying float vV; varying vec3 vC; varying float vA; varying float vU; varying float vTaper;
  void main(){
    // the lens's centre draws the streak once (uLensK 1); the roof's mirror camera (metres away) and the look before
    // (uLensK 0) draw it from the rendering camera, as ever
    vec3 camB = (inverse(uBaseView) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float own = uLensK * step(distance(camB, cameraPosition), 0.5);
    vec3 cam = mix(cameraPosition, camB, step(0.5, own));
    mat4 V4 = viewMatrix; mat4 P4 = projectionMatrix;
    if(own > 0.5){ V4 = uBaseView; P4 = uBaseProj; }
    // the drop at the frame's time (identical in every sub-frame: one continuous streak per shutter)
    vec3 p0 = vec3(aDrop.x * uBox.x, aDrop.z * uBox.y, aDrop.y * uBox.z);
    vec3 off = vec3(0.0, -uFall, 0.0) * uFrameT + uWind * uFrameT;
    vec3 p = mod(p0 + off - cam + uBox * 0.5, uBox) - uBox * 0.5 + cam;
    vec3 dir = normalize(vec3(uWind.x, -uFall, uWind.z));
    float zc = max(-(V4 * vec4(p, 1.0)).z, 0.2);
    float pxPerM = uPxH * P4[1][1] * 0.5 / zc;
    float wid = 0.0011 * aDrop.w;
    float corePx = max(wid * pxPerM, 1e-4);
    // the blur disc's radius where the drop is (px): the streak is that much wider and longer, and that much dimmer
    float cocPx = own * 0.5 * uCoC * abs(1.0 / zc - 1.0 / max(uFocus, 0.2));
    float halfPx = max(max(corePx, uMinPx), cocPx);
    float grow = halfPx / corePx;
    float ext = max(halfPx - max(corePx, uMinPx), 0.0) / pxPerM;
    float halfLen = uLen * 0.5 + ext;
    vec3 c = p + dir * (aQ.y * 2.0 - 1.0) * halfLen;
    vec3 Vd = normalize(cam - c);
    vec3 side = normalize(cross(dir, Vd));
    float dcam = length(c - cam);
    c += side * aQ.x * wid * grow;
    vV = aQ.x; vU = aQ.y;
    vTaper = clamp(max(uTaper, ext / halfLen), 0.0, 0.5);
    // a drop glints where a sign lights it (forward scattering toward the lens is strongest)
    vec3 L = vec3(0.0);
    for(int i = 0; i < LDN; i++){
      if(i >= ldN) break;
      vec3 q = ldSeg(ldL0[i], ldL1[i], p); vec3 d = q - p; float d2 = dot(d, d) + 0.25;
      float fw = 0.35 + uFwdK * pow(max(dot(normalize(d), -Vd), 0.0), 3.0);
      L += ldLC[i] * fw / d2;
    }
    L = L * uSignK + (ldSky * 2.0 + ldBelow) * uSkyK;
    float near = smoothstep(0.9, 2.2, dcam);
    vC = L * uRainK * near / grow * (uLen * 0.5 / halfLen) * 0.42;
    vA = ldTrans(c);
    gl_Position = P4 * V4 * vec4(c, 1.0);
  }`;
const RAIN_FRAG = /* glsl */ `
  varying float vV; varying vec3 vC; varying float vA; varying float vU; varying float vTaper;
  void main(){
    float g = 1.0 - vV * vV;
    float e = vTaper > 1e-4 ? smoothstep(0.0, vTaper, vU) * smoothstep(0.0, vTaper, 1.0 - vU) : 1.0;
    gl_FragColor = vec4(vC * g * e * vA, 1.0);
  }`;

// ================================================================ drops near the lens: big soft bokeh discs that catch the neon
const LENSDROP_N = 900;
function lensDrops(lens: Record<string, THREE.IUniform>) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(LENSDROP_N * 3);
  const seed = new Float32Array(LENSDROP_N);
  for (let i = 0; i < LENSDROP_N; i++) {
    pos.set([lh(i * 3.7 + 0.11), lh(i * 5.3 + 0.21), lh(i * 7.9 + 0.31)], i * 3);
    seed[i] = lh(i * 9.1 + 0.41);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...LD_U, ...NU, ...lens, uBox: { value: new THREE.Vector3(7, 6, 7) }, uFall: { value: 9 }, uK: { value: 1 } },
    vertexShader: /* glsl */ `
      ${LD_GLSL}
      attribute float seed;
      uniform float uFrameT, uRainK, uFall, uK, uFocus, uCoC, uPxH;
      uniform vec3 uBox;
      uniform mat4 uBaseView, uBaseProj;
      varying float vA; varying vec3 vC; varying float vSoft;
      void main(){
        vec3 cam = cameraPosition;
        // a box of drops right round the lens, falling (at the frame's time: one disc per frame, not a smear of dots)
        vec3 p0 = position * uBox;
        vec3 p = mod(p0 + vec3(0.9, -uFall, 0.3) * uFrameT - cam + uBox * 0.5, uBox) - uBox * 0.5 + cam;
        vec4 mv = uBaseView * vec4(p, 1.0);
        gl_Position = uBaseProj * mv;
        float z = -mv.z;
        float core = (1.0 + 2.0 * seed) * uPxH * 0.0012 / max(z, 0.2);
        float coc = uCoC * abs(1.0 / max(z, 0.2) - 1.0 / uFocus);
        float size = max(core, coc);
        gl_PointSize = clamp(size, 1.0, 220.0);
        vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
        // the light the drop catches from every sign (a droplet is a tiny lens: it glints toward the camera)
        vec3 L = vec3(0.0);
        for(int i = 0; i < LDN; i++){
          if(i >= ldN) break;
          vec3 q = ldSeg(ldL0[i], ldL1[i], p); vec3 d = q - p;
          L += ldLC[i] / (dot(d, d) + 1.0);
        }
        vC = L * 0.8 + ldSky * 3.0;
        vA = uRainK * uK * clamp((core * core) / (size * size), 0.004, 1.0) * smoothstep(0.35, 0.8, z) * (1.0 - smoothstep(3.0, 3.5, z)) * step(0.0, z);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying vec3 vC; varying float vSoft;
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if(r > 1.0) discard;
        // in focus a bead; defocused a flat disc with a brighter rim (a wet drop's bokeh)
        float f = mix(1.0 - r * r, 0.7 + 0.3 * smoothstep(0.6, 0.97, r), vSoft) * (1.0 - smoothstep(0.9, 1.0, r));
        gl_FragColor = vec4(vC * vA * f, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 31;
  pts.name = 'night-lens-drops';
  return pts;
}

function rainMesh(lens: Record<string, THREE.IUniform>) {
  const look = rainLook();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('aQ', new THREE.Float32BufferAttribute([-1, 0, 1, 0, -1, 1, 1, 1], 2));
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const d = new Float32Array(RAIN_N * 4);
  for (let i = 0; i < RAIN_N; i++) d.set([lh(i * 1.3 + 0.1), lh(i * 2.7 + 0.2), lh(i * 3.1 + 0.3), 0.7 + 0.6 * lh(i * 5.3 + 0.4)], i * 4);
  g.setAttribute('aDrop', new THREE.InstancedBufferAttribute(d, 4));
  g.instanceCount = look.count;
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: {
        ...LD_U,
        ...NU,
        ...lens,
        uLensK: { value: look.lens },
        uTaper: { value: look.taper },
        uSignK: { value: look.sign },
        uFwdK: { value: look.forward },
        uSkyK: { value: look.sky },
        uMinPx: { value: look.minPx },
        uLen: { value: 0.16 },
        uFall: { value: 9 },
        uBox: { value: new THREE.Vector3(36, 26, 36) },
        uWind: { value: new THREE.Vector3(0.9, 0, 0.3) },
      },
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 30;
  m.name = 'night-rain';
  return m;
}

// ================================================================ the sky: the low cloud lit from below
/**
 * ONE NIGHT (sweep 10, round 4; critic 4's first gap: the wides stood under a mid-bright sepia overcast while the close
 * shots were navy black, day-for-night, and the grade flipped at a dozen cuts). A lid a section lifts (`cloudLit` > 1)
 * keeps its sodium only as a low band on the horizon; overhead it is the blue-black of the close shots, and the fog a
 * tower's top fades into follows it (ld-neon `ldLid`). A lid at 1 is untouched. `?onenight=0` = the lid as it was.
 *  - zenith: the lid's colour overhead (linear; about the luminance of an unlifted lid, blue instead of brown)
 *  - keep:   the share of a section's lift that still reaches overhead (0 = every lifted lid is the same dark overhead)
 *  - band:   how fast the sodium falls with elevation (it is down to 1/e where the view ray climbs 1/band per metre:
 *            4.5 is about 13 degrees up)
 *  - under:  the share of the signs' glow on the lid's underside that is kept (looking straight up from among lit
 *            boards the low cloud was one flat mauve: hook 2's 'tunnel' and 'tops', 99.7-100.7, 106.3-107.3)
 *  - ease:   a lid lifted by less than this takes the band in proportion (so a lid easing up from 1 never steps)
 */
export const NIGHT_SKY = { zenith: [0.005, 0.0064, 0.0098], keep: 0.1, band: 4.5, under: 0.35, ease: 0.3 };
export const oneNightOn = () => !(typeof location !== 'undefined' && location.search.includes('onenight=0'));
const SKY_FRAG = /* glsl */ `
  ${LD_GLSL}
  ${NOISE}
  uniform float uBlack;
  uniform float uCloudFine;
  varying vec3 vW;
  void main(){
    vec3 o = cameraPosition;
    vec3 d = normalize(vW - o);
    vec3 col = vec3(${lin(LD.night).toArray().map((x) => x.toFixed(5)).join(', ')});
    // the city's glow low on the horizon, in the haze
    col += ldHazeC * 1.6 * exp(-max(d.y, 0.0) * 7.0) * (1.0 - uBlack);
    if(d.y > 0.0 && o.y < ldCloudBase){
      float s = (ldCloudBase - o.y) / d.y;
      vec3 pc = o + d * s;
      float n = fbm3(vec3(pc.xz * 0.012, ldTime * 0.015)) ;
      float n2 = vnoise(vec3(pc.xz * 0.05, ldTime * 0.05 + 3.0));
      float bill = smoothstep(0.25, 0.85, n * 0.8 + n2 * 0.35);
      // the lid's near billows (update({ cloudFine })): the noise above is ~80 m across, so a low lid seen from under
      // it is one flat tone; this adds rolls a few metres across, drifting, and makes the lid opaque overhead
      float fine = fbm3(vec3(pc.xz * vec2(0.075, 0.11), ldTime * 0.035 + 7.0));
      float roll = smoothstep(0.28, 0.72, fine + 0.22 * (n2 - 0.5));
      bill = mix(bill, 0.1 + 1.25 * roll, uCloudFine);
      vec3 cl = vec3(0.0);
      for(int i = 0; i < LDN; i++){
        if(i >= ldN) break;
        vec3 q = ldSeg(ldL0[i], ldL1[i], pc); vec3 dc = pc - q;
        cl += ldLC[i] / (dot(dc, dc) + 16.0);
      }
      vec3 cloud = ldLid(d.y) * (0.45 + 1.1 * bill) + cl * (0.12 + 0.25 * bill) * ldGainInv * (1.0 - ldCloudDim);
      float fade = exp(-s * 0.004);
      col = mix(col + ldHazeC, cloud, mix((1.0 - exp(-s * 0.02)) * fade + (1.0 - fade) * 0.4, 0.92, uCloudFine));
    } else if(o.y >= ldCloudBase){
      col = ldCloudC * 1.2;
    }
    if(ldSkyAir > 0.0){
      // the lights' glow in the wet air between the lens and the cloud (update({ air })): ldAtmos's sum, for the sky
      float tm = (d.y > 1e-4 && o.y < ldCloudBase) ? min((ldCloudBase - o.y) / d.y, 300.0) : 300.0;
      vec3 ins = vec3(0.0);
      for(int i = 0; i < LDN; i++){
        if(i >= ldN) break;
        vec3 q = ldSegRay(ldL0[i], ldL1[i], o, d);
        vec3 oq = q - o; float b = dot(oq, d); float h = sqrt(max(dot(oq, oq) - b * b, 0.0) + 0.3);
        ins += ldLC[i] * (atan((tm - b) / h) - atan(-b / h)) / h * exp(-h * 0.22);
      }
      col += ins * ldScatter * ldHaze * 4.0 * ldGainInv * ldSkyAir;
    }
    gl_FragColor = vec4(col, 1.0);
  }`;
function skyMesh() {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(360, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: { ...LD_U, ...NU },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1000;
  m.name = 'night-sky';
  return m;
}

// ================================================================ the set roof (a real mirror) and its props
/**
 * THE WET ROOF'S LOOK (sweep 10, lift 2: the roof mirrors the signs as wet tar does). The page param `?roofwet=0`
 * shows the roof as it was. Recipes: songs/ladder/EDIT.md "Look (sweep 10)".
 *   streak  how far the rough tar drags a sign's reflection up and down the frame, in mirror texels (the mirror is half
 *           the frame's size, so 64 = 128 px at 1080p each way; most of the light stays in the first third of that). The old smear was 9 copies 9 texels apart, so a thin
 *           tube read as a ladder of faint ghosts; now it is one unbroken streak (each pixel takes its taps at its own
 *           phase, a fixed pattern on the frame: nothing boils)
 *   skew    0 = the streak reaches as far up the frame as down; 0.6 = 1.6 times as far toward the lens and 0.4
 *           times away from it, as on a real wet road
 *   tar     the rough tar's share of the mirror (was 0.6; puddles are 1)
 *   damp    0..1 the roof is wet in patches: toward a puddle the film of water is thicker, so the tar there mirrors
 *           more and smears less (0 = the same tar everywhere)
 */
export const ROOF_LOOK = { streak: 64, skew: 0.6, tar: 1.0, damp: 0.6 };
const roofLookOn = () => !(typeof location !== 'undefined' && location.search.includes('roofwet=0'));
const ROOF_SHADER = {
  name: 'LdRoof',
  uniforms: {
    color: { value: new THREE.Color(0x000000) },
    tDiffuse: { value: null as THREE.Texture | null },
    textureMatrix: { value: new THREE.Matrix4() },
    uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
    /** ROOF_LOOK: x = streak (0 = the look before sweep 10), y = skew, z = tar, w = damp */
    uRoofLook: { value: new THREE.Vector4(0, 0, 0.6, 0) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */ `
    ${LD_GLSL}
    ${NOISE}
    uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uWet, uFrameT; uniform vec4 uRoofLook;
    varying vec4 vUv; varying vec3 vW;
    // rain rings in a puddle: a few drops per cell per second, each ring expanding and fading
    vec2 ripples(vec2 q, float t){
      vec2 g = vec2(0.0);
      for(int k = 0; k < 2; k++){
        vec2 sq = q * (k == 0 ? 3.0 : 5.3) + float(k) * 7.7;
        vec2 id = floor(sq); vec2 f = fract(sq) - 0.5;
        for(int j = 0; j < 2; j++){
          float h = hash12(id + float(j) * 13.1);
          float ph = fract(t * (0.8 + 0.6 * h) + h * 7.0);
          vec2 c = vec2(hash12(id + 3.3 + float(j)), hash12(id + 5.7 + float(j))) - 0.5;
          vec2 dv = f - c * 0.6;
          float r = length(dv);
          float ring = sin((r - ph * 0.45) * 60.0) * exp(-abs(r - ph * 0.45) * 30.0) * (1.0 - ph);
          g += dv / max(r, 1e-3) * ring;
        }
      }
      return g * 0.08;
    }
    void main(){
      vec2 q = vW.xz;
      // roll roofing with seams, gravel grit, puddles where the roof sags
      float seam = 1.0 - smoothstep(0.0, 0.025, abs(fract(q.y / 0.91) - 0.5) * 0.91 - 0.43);
      float sag = fbm3(vec3(q * 0.16, 1.7)) + 0.08 * vnoise(vec3(q * 1.6, 2.0));
      float pud = smoothstep(0.44, 0.52, sag);
      float grit = vnoise(vec3(q * 40.0, 0.0));
      vec2 rip = ripples(q, uFrameT) * pud;
      // the tar's grain as a smooth bump: the gradient of two octaves of noise (raw noise values read as blocks)
      float e = 0.006;
      #define TARH(x) (vnoise(vec3((x) * 34.0, 1.0)) + 0.5 * vnoise(vec3((x) * 71.0 + 3.1, 2.0)))
      vec2 tg = vec2(TARH(q + vec2(e, 0.0)) - TARH(q - vec2(e, 0.0)), TARH(q + vec2(0.0, e)) - TARH(q - vec2(0.0, e))) / (2.0 * e);
      vec3 N = normalize(vec3(rip.x - (1.0 - pud) * tg.x * 0.0016, 1.0, rip.y - (1.0 - pud) * tg.y * 0.0016));
      vec3 V = normalize(cameraPosition - vW);
      float rough = mix(0.32, 0.02, pud);
      vec3 dif, spec; ldShade(vW, N, V, rough, dif, spec);
      vec3 alb = vec3(0.02, 0.019, 0.02) * (0.7 + 0.6 * grit) * (1.0 - 0.3 * seam);
      // the mirror: pushed around by the ripples and the grit, and smeared vertically on the rough tar
      vec4 pu = vUv;
      pu.xy += N.xz * pu.w * 0.25;
      // close up the half-res mirror is magnified: blur it more so its texels never read as squares
      float dcam = length(cameraPosition - vW);
      float sm = mix(9.0, 0.6, pud) + 2.5 / max(dcam, 0.5);
      vec3 r = vec3(0.0); float ws = 0.0;
      float smx = 2.0 / max(dcam, 0.5);
      float tarK = uRoofLook.z;
      if(uRoofLook.x < 0.5){
        // the look before sweep 10 (?roofwet=0): 9 copies, 9 texels apart on the tar
        for(int k = -4; k <= 4; k++){
          float w = exp(-float(k * k) * 0.14);
          vec2 o = vec2((mod(float(k), 2.0) - 0.5) * uTexel.x * smx, float(k) * uTexel.y * sm) * pu.w;
          r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * w;
          ws += w;
        }
      } else {
        // ROOF_LOOK: one unbroken streak, longer toward the lens; shorter and brighter where the roof is wetter
        float damp = smoothstep(0.26, 0.44, sag) * uRoofLook.w;
        float reach = mix(uRoofLook.x * (1.0 - 0.5 * damp), 2.4, pud) + 10.0 / max(dcam, 0.5);
        tarK *= 1.0 + 0.3 * damp;
        // each pixel's taps sit at its own phase (a fixed pattern on the frame), so the taps never line up as copies
        float ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        for(int k = 0; k < 21; k++){
          float sk = (float(k) + ph) / 21.0 * 2.0 - 1.0;
          // a bright core at the mirror image and a long tail: the sign stays readable in the roof, its light runs on
          float w = exp(-abs(sk) * 3.2);
          float dy = sk * (1.0 + (sk > 0.0 ? uRoofLook.y : -uRoofLook.y)) * reach;
          vec2 o = vec2((mod(float(k), 2.0) - 0.5) * uTexel.x * smx, dy * uTexel.y) * pu.w;
          r += texture2DProj(tDiffuse, vec4(pu.xy + o, pu.z, pu.w)).rgb * w;
          ws += w;
        }
      }
      r /= ws;
      float nv = clamp(dot(N, V), 0.0, 1.0);
      float F = 0.02 + 0.98 * pow(max(1.0 - nv, 0.0), 5.0);
      vec3 col = alb * dif * 0.318 * (1.0 - pud * 0.8) + spec * F * 0.6 + r * mix(tarK, 1.0, pud) * mix(0.35, 1.0, F) * uWet;
      gl_FragColor = vec4(ldAtmos(col, vW), 1.0);
    }`,
};

function propsGeometry(seed: number) {
  // brick (parapet, chimneys, bulkhead) and dark steel (tank stand, vents, pipes) and wood (the tank)
  const brick: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const wood: THREE.BufferGeometry[] = [];
  const box = (list: THREE.BufferGeometry[], w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.rotateY(ry);
    g.translate(x, y, z);
    g.deleteAttribute('uv');
    list.push(g);
  };
  const cyl = (list: THREE.BufferGeometry[], r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 18) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, false).toNonIndexed();
    g.translate(x, y + h / 2, z);
    g.deleteAttribute('uv');
    list.push(g);
  };
  // the parapet along the north edge (z = −14) and the sides, with stone coping
  box(brick, 68, 0.95, 0.4, 0, 0.475, -14);
  box(steel, 68.2, 0.08, 0.56, 0, 0.99, -14);
  box(brick, 0.4, 0.95, 32, -34, 0.475, 2);
  box(brick, 0.4, 0.95, 32, 34, 0.475, 2);
  // chimneys
  for (const [x, z, h] of [[-21, -8, 2.6], [14, -9.5, 3.1], [26, 4, 2.2]] as const) {
    box(brick, 1.1, h, 0.9, x, h / 2, z);
    box(steel, 1.25, 0.12, 1.05, x, h + 0.06, z);
    cyl(steel, 0.16, 0.16, 0.6, x + 0.2, h + 0.12, z);
  }
  // the roof-access bulkhead with its door
  box(brick, 3.2, 2.6, 2.6, 17, 1.3, 9);
  box(steel, 3.5, 0.14, 2.9, 17, 2.67, 9);
  box(steel, 0.95, 2.05, 0.06, 16.4, 1.03, 7.68);
  // the water tank: a wooden barrel on a steel stand, in the gap between towers 2 and 3's plates (B's plate zones stay clear)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(steel, 0.14, 3.2, 0.14, -17.5 + sx * 1.3, 1.6, -12.3 + sz * 1.3);
  box(steel, 3.2, 0.14, 3.2, -17.5, 3.25, -12.3);
  cyl(wood, 1.75, 1.75, 3.6, -17.5, 3.32, -12.3, 28);
  const cone = new THREE.ConeGeometry(1.95, 1.3, 28, 1, false).toNonIndexed();
  cone.translate(-17.5, 3.32 + 3.6 + 0.65, -12.3);
  cone.deleteAttribute('uv');
  wood.push(cone);
  for (let k = 0; k < 5; k++) {
    const hoop = new THREE.TorusGeometry(1.78, 0.025, 6, 36).toNonIndexed();
    hoop.rotateX(Math.PI / 2);
    hoop.translate(-17.5, 3.6 + k * 0.75, -12.3);
    hoop.deleteAttribute('uv');
    steel.push(hoop);
  }
  // mushroom vents and pipe runs
  for (let k = 0; k < 7; k++) {
    const x = -28 + lh(seed + k * 3.1) * 50;
    const z = -11 + lh(seed + k * 5.7) * 14;
    cyl(steel, 0.12, 0.12, 0.7, x, 0, z, 12);
    cyl(steel, 0.32, 0.05, 0.22, x, 0.7, z, 14);
  }
  box(steel, 22, 0.14, 0.14, -4, 0.35, -12.6);
  box(steel, 0.14, 0.14, 9, 7, 0.35, -8);
  return { brick: mergeNonIndexed(brick), steel: mergeNonIndexed(steel), wood: mergeNonIndexed(wood) };
}

// ================================================================ a tower on its own
let towerShared: { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial } | null = null;
/**
 * One steel sign tower (the lattice, its foot platform and its frames), the same as a row tower: origin at its base
 * (the roof under its front legs' centre), the ladder face toward +Z. For sections that place towers themselves
 * (D's merge). Its roofY/base are yours to set (they're 0 here).
 */
export function makeTower(index = 0): Tower {
  if (!towerShared)
    towerShared = {
      geo: towerGeometry(TOWER.height),
      mat: new THREE.ShaderMaterial({ uniforms: { ...LD_U }, vertexShader: TOWER_VERT, fragmentShader: TOWER_FRAG, vertexColors: true, side: THREE.DoubleSide }),
    };
  const g = new THREE.Group();
  g.name = `tower-${index}`;
  const m = new THREE.Mesh(towerShared.geo, towerShared.mat);
  m.name = `tower-lattice-${index}`;
  g.add(m);
  const ladderFrame = new THREE.Object3D();
  ladderFrame.position.set(0, TOWER.platform, TOWER.face);
  ladderFrame.name = `ladderFrame-${index}`;
  const footFrame = new THREE.Object3D();
  footFrame.position.set(0, TOWER.footSign, TOWER.face + 0.42);
  footFrame.name = `footFrame-${index}`;
  const dangerFrame = new THREE.Object3D();
  dangerFrame.position.set(TOWER.dangerX, TOWER.platform + TOWER.dangerRung, TOWER.face + 0.08);
  dangerFrame.name = `dangerFrame-${index}`;
  g.add(ladderFrame, footFrame, dangerFrame);
  return { index, group: g, roofY: 0, base: new THREE.Vector3(), ladderFrame, footFrame, dangerFrame, height: TOWER.height };
}

// ================================================================ the night
/**
 * PURE FRAMES (sweep 10, round 4): the lyric panels' pen is the same on every frame. The kit's sung neon word
 * (kit/lyrics.ts `tubeWord`) sets the HUD context's lineCap and lineJoin to 'round' BEFORE its save(), so the context
 * keeps them for the rest of the page's life; the black backer under those words (`neonBacker`) strokes its top rim
 * with whatever pen the context holds. So the rim's two ends were butt-capped on every frame a render page drew
 * before its first sung neon word, and round-capped on every frame after: the same film time gave a different frame
 * by where its page had started (measured at 1920x1080: 4 to 6 pixels at the backer's two top corners, at most 10
 * levels; 60.0 s as a page's first frame against its second, 120.0 s reached from 95.7 s against from 143.3 s).
 * Every section calls Night.update on every frame before the lyrics are drawn, so the pen is set here to the state
 * a running render settles into ('round'): each frame is then the same however the page reached it. Take this out
 * when the kit's `tubeWord` sets its pen inside its own save()/restore().
 */
function pinHudPen(cin: Cinema) {
  const hud = cin.hud as CanvasRenderingContext2D | undefined;
  if (!hud) return;
  if (hud.lineCap !== 'round') hud.lineCap = 'round';
  if (hud.lineJoin !== 'round') hud.lineJoin = 'round';
}

export class Night {
  readonly group = new THREE.Group();
  readonly towers: Tower[] = [];
  layout: NonNullable<NightOpts['layout']> = 'row';
  cloudBase = 40;
  private sky: THREE.Mesh;
  private rain?: THREE.Mesh;
  private drops?: THREE.Points;
  private lamps: { pos: THREE.Vector3; color: THREE.Color; power: number }[] = [];
  private lampMesh?: THREE.Mesh;
  private reflector?: Reflector;
  private k = { lamps: 1, black: 0 };
  private blds: Bld[] = [];
  /** every city block (hide it with update({ city: 0 })) */
  readonly cityGroup = new THREE.Group();
  /** the skyline's roof furniture and obstruction lights (shown with update({ skyline > 0 })) */
  readonly skylineGroup = new THREE.Group();
  private beacons?: THREE.Points;

  private constructor() {
    this.sky = skyMesh();
  }

  static async create(cin: Cinema, o: NightOpts = {}) {
    const n = new Night();
    n.layout = o.layout ?? 'row';
    const seed = o.seed ?? 0;
    if (o.centreBuilding === false) o = { ...o, towerBuilding: false };
    n.group.name = 'night';
    n.group.add(n.sky);
    NIGHT.hook(n.group);
    // from here on a sign's glass is bent when it is first drawn, not when it is built (ld-neon MEM)
    neonLazy(cin.scene);
    NIGHT.add({ root: n.group, collect: (out) => n.collectLamps(out) });

    // ---- tower placements (world: the roof under the ladder face's centre)
    const spots: { x: number; y: number; z: number; ry: number; own: boolean }[] = [];
    if (n.layout === 'row') {
      // towers 2–5 stand on the set roof itself (their signs land in its mirror); 0, 1, 6, 7 on the next roofs
      const cnt = o.towers ?? 8;
      for (let i = 0; i < cnt; i++) {
        const x = ROW.x0 + i * ROW.dx;
        const onSet = Math.abs(x) < SET.x1 - 4;
        spots.push({ x, y: onSet ? 0 : ROW.side[i % ROW.side.length], z: onSet ? ROW.z : ROW.z - 1 - (i % 2) * 1.2, ry: 0, own: !onSet });
      }
    } else if (n.layout === 'centre') {
      spots.push({ x: CENTRE.x, y: CENTRE.roofY, z: CENTRE.z, ry: 0, own: false });
      if (o.towerBuilding !== false) n.blds.push({ id: 99, x: CENTRE.x, z: (CENTRE.south + CENTRE.north) / 2, w: CENTRE.w, d: CENTRE.south - CENTRE.north, top: CENTRE.roofY, floorH: 3.3, bay: 2.8, share: 1 });
    } else if (n.layout === 'forest') {
      for (const p of o.near ?? []) spots.push({ x: p.x, y: p.y, z: p.z, ry: 0, own: true });
      // a skyline of towers north of the set roof, 40–250 m out, at least 15 m apart, on roofs that rise with distance
      const cnt = o.towers ?? 44;
      for (let i = 0, k = 0; i < cnt && k < cnt * 12; k++) {
        const u = lh(seed + k * 2.9);
        const r = 40 + 210 * Math.pow(u, 0.85);
        const x = (lh(seed + k * 1.7) - 0.5) * 2 * Math.min(r * 0.95, 240);
        const z = -Math.sqrt(Math.max(r * r - x * x, 0)) - 22;
        if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 15)) continue;
        spots.push({ x, y: -2 + 14 * lh(seed + k * 4.1) * Math.min(1, r / 160), z, ry: (lh(seed + k * 6.3) - 0.5) * 0.4, own: true });
        i++;
      }
    }
    (o.blocks ?? []).forEach((b, k) => n.blds.push({ id: 90 - k, x: b.x, z: b.z, w: b.w, d: b.d, top: b.top, floorH: b.floorH ?? 3.3, bay: b.bay ?? 2.7, share: 1 }));
    spots.forEach((s, i) => {
      const tw = makeTower(i);
      const g = tw.group;
      g.position.set(s.x, s.y, s.z);
      g.rotation.y = s.ry;
      n.group.add(g);
      n.towers.push({ ...tw, roofY: s.y, base: new THREE.Vector3(s.x, s.y, s.z + TOWER.face) });
      // the building a tower on another roof stands on
      if (s.own && o.towerBuilding !== false) n.blds.push({ id: 100 + i, x: s.x, z: s.z - 3, w: 15.6, d: 18, top: s.y, floorH: 3.3, bay: 2.7, share: 1 });
    });

    // ---- the city around (filler blocks; never inside the set roof, the street north of it or a tower's block)
    if (o.city !== false) {
      let id = 200;
      for (let gx = -9; gx <= 9; gx++)
        for (let gz = -9; gz <= 3; gz++) {
          const x = gx * 22 + (lh(gx * 3.1 + gz * 7.7 + seed) - 0.5) * 6;
          const z = gz * 22 + (lh(gx * 5.3 + gz * 1.9 + seed) - 0.5) * 6;
          const w = 14 + 6 * lh(id * 1.3 + 0.5);
          const d = 14 + 6 * lh(id * 2.3 + 0.5);
          const hitsSet = Math.abs(x) < SET.x1 + 2 + w / 2 && z + d / 2 > SET.z0 - 13 && z - d / 2 < SET.z1 + 2;
          if (hitsSet) continue;
          if ((o.carve ?? []).some((c) => x + w / 2 > c.x0 && x - w / 2 < c.x1 && z + d / 2 > c.z0 && z - d / 2 < c.z1)) continue;
          if (n.blds.some((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 2 && Math.abs(b.z - z) < (b.d + d) / 2 + 2)) continue;
          const r = Math.hypot(x, z);
          const tall = lh(gx * 9.1 + gz * 3.7 + seed);
          const top = -6 + 12 * tall + Math.min(30, r * 0.06) * tall * tall + (tall > 0.93 ? 22 : 0);
          n.blds.push({ id: id++, x, z, w, d, top, floorH: 3.1 + 0.4 * lh(id * 4.1), bay: 2.4 + 0.6 * lh(id * 5.1), share: 0.5 + lh(id * 6.1) });
        }
      n.cityGroup.add(cityMesh(n.blds));
      n.group.add(n.cityGroup);
      const sk = skylineProps(n.blds);
      n.beacons = sk.beacons;
      n.skylineGroup.add(sk.props, sk.beacons);
      n.skylineGroup.visible = false;
      n.cityGroup.add(n.skylineGroup);
    }

    // ---- the set roof
    if (o.roof !== false) {
      const geo = new THREE.PlaneGeometry(68, 32);
      if (o.reflect !== false) {
        const tw = Math.round(cin.pxW * 0.5);
        const th = Math.round(cin.pxH * 0.5);
        const shader = { ...ROOF_SHADER, uniforms: { ...THREE.UniformsUtils.clone(ROOF_SHADER.uniforms), ...LD_U, ...NU } };
        const r = new Reflector(geo, { textureWidth: tw, textureHeight: th, clipBias: 0.003, shader: shader as never, multisample: 0, color: 0x000000 });
        // share the night's uniforms (UniformsUtils.clone inside Reflector copied them): point back at the live ones
        const u = (r.material as THREE.ShaderMaterial).uniforms;
        for (const k of Object.keys(LD_U)) u[k] = (LD_U as Record<string, THREE.IUniform>)[k];
        for (const k of Object.keys(NU)) u[k] = (NU as Record<string, THREE.IUniform>)[k];
        u.uTexel.value.set(1 / tw, 1 / th);
        if (roofLookOn()) u.uRoofLook.value.set(ROOF_LOOK.streak, ROOF_LOOK.skew, ROOF_LOOK.tar, ROOF_LOOK.damp);
        // the mirror render gathers lights for its own camera; restore the lens's set afterwards
        const inner = r.onBeforeRender;
        r.onBeforeRender = function (this: Reflector, ...args: Parameters<THREE.Object3D['onBeforeRender']>) {
          inner.apply(this, args);
          NIGHT.commit(args[2]);
        } as THREE.Object3D['onBeforeRender'];
        n.reflector = r;
        r.rotation.x = -Math.PI / 2;
        r.position.set(0, 0, 2);
        r.name = 'night-roof';
        n.group.add(r);
      } else {
        const m = new THREE.Mesh(geo, ldSurface({ color: LD.roof, rough: 0.3, wet: 0.9 }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, 0, 2);
        n.group.add(m);
      }
      const P = propsGeometry(seed);
      const brick = new THREE.Mesh(P.brick, ldSurface({ color: '#3a2620', rough: 0.75, wet: 0.45, grit: 18 }));
      const steel = new THREE.Mesh(P.steel, ldSurface({ color: '#15171a', rough: 0.4, wet: 0.6 }));
      const wood = new THREE.Mesh(P.wood, ldSurface({ color: '#2a2018', rough: 0.7, wet: 0.5, grit: 6 }));
      n.group.add(brick, steel, wood);
      // the bulkhead's caged work lamp over the door
      n.lamps.push({ pos: new THREE.Vector3(16.4, 2.35, 7.5), color: lin(LD.workLamp), power: 1.6 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: lin(LD.workLamp) }));
      bulb.position.copy(n.lamps[0].pos);
      n.lampMesh = bulb;
      n.group.add(bulb);
    }

    if (o.rain !== false) {
      n.rain = rainMesh(cin.lensUniforms);
      n.group.add(n.rain);
      n.drops = lensDrops(cin.lensUniforms);
      n.group.add(n.drops);
    }
    return n;
  }

  tower(i: number) {
    return this.towers[Math.max(0, Math.min(this.towers.length - 1, i))];
  }

  private collectLamps(out: NightLight[]) {
    const k = this.k.lamps * (1 - this.k.black);
    if (k <= 0) return;
    for (const L of this.lamps) out.push({ p0: L.pos.clone(), p1: L.pos.clone(), c: L.color.clone().multiplyScalar(L.power * k) });
  }

  /** once per sub-frame, after cin.shot() */
  update(cin: Cinema, t: number, o: NightUpdate = {}) {
    pinHudPen(cin);
    const ft = o.frameT ?? t;
    const black = o.blackout ?? 0;
    this.k.black = black;
    this.k.lamps = o.lamps ?? 1;
    this.cloudBase = o.cloudBase ?? 40;
    const U = LD_U;
    U.ldTime.value = ft;
    U.ldCloudBase.value = this.cloudBase;
    const glow = (o.glow ?? 1) * (1 - black);
    U.ldBelow.value.set(0.006, 0.0042, 0.0028).multiplyScalar(glow);
    U.ldSky.value.set(0.016, 0.0125, 0.0105).multiplyScalar(glow);
    // the cloud's own light (the sky's lid and the fog a tower's top vanishes into: one colour, so the towers fade
    // into the lid they climb into); `cloudLit` lifts it and warms it toward the city's sodium
    const lit = Math.max(0, o.cloudLit ?? 1);
    const warm = Math.min(1, Math.max(0, lit - 1) * 0.6);
    U.ldEnvLift.value = 1 + Math.max(0, lit - 1) * 3;
    U.ldCloudC.value.set(0.0085 + 0.0015 * warm, 0.0068 - 0.0012 * warm, 0.006 - 0.0024 * warm).multiplyScalar((0.15 + 0.85 * glow) * lit);
    // ONE NIGHT (NIGHT_SKY): a lifted lid keeps its sodium low on the horizon and is blue-black overhead
    const one = oneNightOn() && lit > 1;
    if (one) U.ldCloudZ.value.set(NIGHT_SKY.zenith[0], NIGHT_SKY.zenith[1], NIGHT_SKY.zenith[2]).multiplyScalar((0.15 + 0.85 * glow) * (1 + NIGHT_SKY.keep * (lit - 1)));
    else U.ldCloudZ.value.set(0, 0, 0);
    U.ldCloudBand.value = one ? NIGHT_SKY.band * Math.min(1, (lit - 1) / NIGHT_SKY.ease) : 0;
    U.ldCloudDim.value = one ? (1 - NIGHT_SKY.under) * Math.min(1, (lit - 1) / NIGHT_SKY.ease) : 0;
    // the lid's light on surfaces: π × its radiance is a full overcast's irradiance on a face that looks up
    U.ldLidC.value.copy(U.ldCloudC.value).multiplyScalar(Math.PI * Math.max(0, o.lidLight ?? 0));
    U.ldHazeC.value.set(0.0017, 0.0016, 0.0018).multiplyScalar(0.2 + 0.8 * glow);
    U.ldAmb.value.set(0.0012, 0.0013, 0.0016).multiplyScalar(0.3 + 0.7 * glow);
    U.ldHaze.value = 0.006 * (o.haze ?? 1);
    U.ldScatter.value = 0.03 * (o.scatter ?? 1);
    U.ldSkyAir.value = Math.max(0, o.air ?? 0) * (1 - black);
    this.cityGroup.visible = (o.city ?? 1) > 0;
    NU.uWinLit.value = o.windows ?? 0.09;
    const sky = Math.max(0, Math.min(1, o.skyline ?? 0));
    NU.uSkyline.value = sky;
    this.skylineGroup.visible = sky > 0;
    if (this.beacons) {
      const u = (this.beacons.material as THREE.ShaderMaterial).uniforms;
      u.uViewH.value = cin.pxH;
      u.uBeatT.value = ft;
    }
    NU.uBlack.value = black;
    NU.uCloudFine.value = Math.max(0, Math.min(1, o.cloudFine ?? (lit - 1) / 0.6));
    NU.uRainK.value = o.rain ?? 1;
    NU.uFrameT.value = ft;
    NU.uWet.value = o.wet ?? 1;
    this.sky.position.copy(cin.camera.position);
    if (this.lampMesh) (this.lampMesh.material as THREE.MeshBasicMaterial).color.set(LD.workLamp).multiplyScalar(4 * this.k.lamps * (1 - black));
    if (this.drops) (this.drops.material as THREE.ShaderMaterial).uniforms.uK.value = o.lensDrops ?? 1;
    if (this.rain) {
      const u = (this.rain.material as THREE.ShaderMaterial).uniforms;
      u.uLen.value = 9 * (cin.shutter / cin.fps);
    }
    cin.scene.background = new THREE.Color(LD.night);
  }

  /** named framings (world; level or up) */
  view(name: 'rooftop' | 'row' | 'forest' | 'foot' | 'danger' | 'macroRung', portrait: boolean, i = 0, rung = 1) {
    const T = this.tower(i);
    const wp = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    switch (name) {
      case 'rooftop':
        return { pos: new THREE.Vector3(6, 1.55, 6), target: new THREE.Vector3(-8, 1.7, -12), fov: portrait ? 62 : 42 };
      case 'row':
        return { pos: new THREE.Vector3(0, 3.2, portrait ? 34 : 24), target: new THREE.Vector3(0, 8, ROW.z), fov: portrait ? 64 : 50 };
      case 'forest':
        return { pos: new THREE.Vector3(0, 16, 30), target: new THREE.Vector3(0, 26, -200), fov: portrait ? 60 : 42 };
      case 'foot': {
        const p = T ? wp(T.footFrame) : new THREE.Vector3();
        return { pos: p.clone().add(new THREE.Vector3(0, 1.3, portrait ? 9 : 6.5)), target: p.clone().add(new THREE.Vector3(0, 1.3, 0)), fov: 42 };
      }
      case 'macroRung': {
        // close and level on rung `rung` of tower i's ladder (B's: rung k at ladder-local y = k), a little left of centre
        const p = T ? T.ladderFrame.localToWorld(new THREE.Vector3(-0.3, rung, 0.08)) : new THREE.Vector3();
        const c = T ? T.ladderFrame.localToWorld(new THREE.Vector3(-0.55, rung + 0.05, portrait ? 1.6 : 1.25)) : new THREE.Vector3();
        return { pos: c, target: p, fov: portrait ? 44 : 30 };
      }
      case 'danger': {
        const p = T ? wp(T.dangerFrame) : new THREE.Vector3();
        return { pos: p.clone().add(new THREE.Vector3(0.6, 0, portrait ? 4.2 : 3.2)), target: p.clone(), fov: 40 };
      }
    }
  }
}
