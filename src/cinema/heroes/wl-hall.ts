import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HALL, HALL_U, HALL_GLSL, ROW, setHallLight, dawn, BEAM_LIFT, TREE_BAND } from './wl-light.ts';
import { ClothSurface, Linen, StitchWork, type StitchPlan, type P2, wool, STITCH } from './wl-stitch.ts';
import { WL } from '../songs/life/palette.ts';
import { borderPlan, BORDER_PANEL, type Special } from './wl-border.ts';

export * from './wl-light.ts';

/**
 * THE HALL AND THE DAWN (No. 19 "Where There's Life"; builder A owns it, every builder stands in it). A long,
 * plain civic gallery at real scale: lime-washed walls, oak floorboards, a picture rail, tall sash windows of old
 * wavy glass along the south wall, the great east window at the east end, and outside, the morning: fields, a
 * river, a town's roofs, the horizon and the real sunrise (wl-light › dawn). Along the north wall, on an oak rail
 * and linen tapes, hangs THE EMBROIDERY: one long cloth that sags between its tapes, in three runs:
 *   R1 the north wall, west → east (world x 3.0–27.5): (chronicle, x 3.0–5.5) · Panel 1 1945–52 (5.5–10) · 2 the war
 *      (10–16.5) · 3 1962 (16.5–21) · 4 1972 (21–26) · (chronicle, 26–27.5)
 *   R2 THE CROSSING SCREEN: an oak beam from the north wall out across the hall: Panel 5 (2023–26), front facing
 *      WEST, its back facing east (the morning sun comes through it: C's reveal)
 *   R3 the north wall again: Panel 6 (the procession) · 7 (live well)
 * and at the east end, before the great east window, the last panel on its slate frame (E's wl-frame).
 * World: metres; x east (west wall 0 → HALL.len), y up, z south (north wall 0 → HALL.width).
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Hall, HANGING, PANELS, panelFrame, panelPoint, panelSurface, panelAt, hallPlace, FRAMINGS,
 *            dawn, initDawn, HALL, HALL_U, HALL_GLSL, hallGrade, wlLit } from '../../../heroes/wl-hall.ts';
 *
 *   const hall = new Hall({ parts?: { room?, outside?, hanging?, motes? }, motes?: { box, n } });
 *   ctx.group.add(hall.group);                      // in setup (initDawn(ctx.clock) too)
 *   await hallWarm(ctx)                              // LAST in setup: compiles the section's shaders up front
 *   hall.update(sub.t, cin)                          // EVERY sub-frame: the dawn's light into HALL_U, the motes,
 *                                                    // the sun/sky lights for standard materials (labels)
 *   hall.addBorders(run, { x0?, x1?, bands?, skip? }) → { lower?, upper? }   // wl-d's borders on a run (run
 *                                                    // metres) with every panel's specials (BORDER_PANEL) in place;
 *                                                    // skip = panels with their own borders (default ['p7'])
 *   hall.addWork(plan, panelId, opts?) → StitchWork  // a panel's stitch plan, placed on its run (panel-local
 *                                                    // coords: x from the panel's start, y up from the hem)
 *   hall.hangLabel(lab, panelId, x)                  // a wl-label card on the wall under a panel at panel-x
 *                                                    // (centre y = LABEL.sill − lab.h/2; R2's on its post)
 *   hall.motes(box3?)                                // move the dust to where the shot is
 *   hall.air = k                                     // the shafts' strength this shot (the sunlit air; 0 = none)
 *   hall.linenOf('R1'|'R2'|'R3') → Linen             // .backlit = k ramps the sun through that run's cloth
 *
 *   HANGING = { h: 0.50, border: 0.08, bottom: 1.30, top: 1.80, rail: 1.875, tape: 0.25 }
 *     panel-local y: lower border 0..0.08 · main register 0.08..0.42 · upper border 0.42..0.50
 *   PANELS[id] = { run, x0, x1 } for 'c0' (the chronicle before Panel 1), 'p1'…'p7', 'c1' (after Panel 4)
 *   panelSurface(id) → the run's ClothSurface; panelAt(id) → [x0, 0] (a StitchWork's `at`)
 *   panelFrame(id) → { origin (world, panel (0,0) on the flat plane), right, up, normal, len }
 *   panelPoint(id, x, y) → world point on the cloth (with the sag)
 *   hallPlace(name) → { pos, normal } for 'title' (the title board on the west end of the north wall),
 *     'sampler' (south wall between windows 34 and 41), 'frame' (the slate frame's floor point; it faces −x)
 *   FRAMINGS: fixed named camera points (see below), each { pos, target, fov, pfov? }
 */

/** how strongly the sunlit air glows: the shafts through the windows (Hall.air sets it per shot) */
const AIR = 0.014;
/** the borders are built in stretches about this long (m) */
const BORDER_CHUNK = 2.5;
/** the oak benches (sweep 7): centres along the hall `x`, their line `z` (south side), seat height `seat`, the top's
 * length, depth, thickness `top` and edge radius `round`; square legs `leg` set in `inset` from the top's edges; the
 * aprons' depth `apron` and thickness `rail` under the top; the H-stretcher's section `stretch` at height `low` (m) */
export const BENCH = { x: [9.5, 16.5, 23.5], z: 8.9, seat: 0.475, len: 1.8, depth: 0.38, top: 0.055, round: 0.012, leg: 0.055, inset: 0.07, apron: 0.075, rail: 0.025, stretch: 0.035, low: 0.11 };

// ---------------------------------------------------------------- the hanging
export const HANGING = {
  /** the cloth's height (m) */
  h: 0.5,
  /** the upper and lower borders' height */
  border: 0.08,
  /** world y of the bottom hem and the top edge */
  bottom: 1.3,
  top: 1.8,
  /** world y of the oak rail's centre */
  rail: 1.875,
  /** spacing of the linen tapes (the cloth sags between them) */
  tape: 0.25,
  /** the sag between tapes (m), how far down it dies away, the soft folds */
  sag: 0.006,
  sagDecay: 0.09,
  wave: { amp: 0.004, len: 0.43 },
  /** the cloth stands this far off the wall */
  off: 0.07,
};

export interface Run {
  origin: THREE.Vector3;
  right: THREE.Vector3;
  normal: THREE.Vector3;
  len: number;
}
export const RUNS: Record<'R1' | 'R2' | 'R3', Run> = {
  R1: { origin: new THREE.Vector3(3.0, HANGING.bottom, HANGING.off), right: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), len: 24.5 },
  R2: { origin: new THREE.Vector3(29.0, HANGING.bottom, 0.5), right: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(-1, 0, 0), len: 5.0 },
  R3: { origin: new THREE.Vector3(31.0, HANGING.bottom, HANGING.off), right: new THREE.Vector3(1, 0, 0), normal: new THREE.Vector3(0, 0, 1), len: 11.5 },
};
/** each panel's stretch along its run (run-local x) */
export const PANELS: Record<string, { run: keyof typeof RUNS; x0: number; x1: number; title: string }> = {
  c0: { run: 'R1', x0: 0, x1: 2.5, title: 'the chronicle before 1945' },
  p1: { run: 'R1', x0: 2.5, x1: 7.0, title: 'Panel 1 · 1945–1952' },
  p2: { run: 'R1', x0: 7.0, x1: 13.5, title: 'Panel 2 · the war (unpicked)' },
  p3: { run: 'R1', x0: 13.5, x1: 18.0, title: 'Panel 3 · 1962' },
  p4: { run: 'R1', x0: 18.0, x1: 23.0, title: 'Panel 4 · 1972' },
  c1: { run: 'R1', x0: 23.0, x1: 24.5, title: 'the chronicle round the corner' },
  p5: { run: 'R2', x0: 0, x1: 5.0, title: 'Panel 5 · 2023–2026 (the crossing screen)' },
  p6: { run: 'R3', x0: 0, x1: 5.5, title: 'Panel 6 · now' },
  p7: { run: 'R3', x0: 5.5, x1: 11.5, title: 'Panel 7 · any day' },
};

const surfaces = new Map<string, ClothSurface>();
/** the ClothSurface of a run (shared: one per run per page) */
export function runSurface(run: keyof typeof RUNS) {
  let s = surfaces.get(run);
  if (!s) {
    const R = RUNS[run];
    s = new ClothSurface({
      origin: R.origin,
      right: R.right,
      normal: R.normal,
      sag: { spacing: HANGING.tape, depth: HANGING.sag, decay: HANGING.sagDecay, top: HANGING.h },
      wave: { amp: HANGING.wave.amp, len: HANGING.wave.len, phase: run === 'R2' ? 1.3 : run === 'R3' ? 2.1 : 0 },
    });
    surfaces.set(run, s);
  }
  return s;
}
export const panelSurface = (id: string) => runSurface(PANELS[id].run);
export const panelAt = (id: string): P2 => [PANELS[id].x0, 0];
export function panelFrame(id: string) {
  const P = PANELS[id];
  const R = RUNS[P.run];
  return { origin: R.origin.clone().addScaledVector(R.right, P.x0), right: R.right.clone(), up: new THREE.Vector3(0, 1, 0), normal: R.normal.clone(), len: P.x1 - P.x0 };
}
export function panelPoint(id: string, x: number, y: number, out = new THREE.Vector3()) {
  return panelSurface(id).point(PANELS[id].x0 + x, y, out);
}

export function hallPlace(name: 'title' | 'sampler' | 'frame') {
  if (name === 'title') return { pos: new THREE.Vector3(2.1, 1.45, 0), normal: new THREE.Vector3(0, 0, 1) };
  if (name === 'sampler') return { pos: new THREE.Vector3(37.5, 1.55, HALL.width), normal: new THREE.Vector3(0, 0, -1) };
  return { pos: new THREE.Vector3(46.4, 0, HALL.east.z), normal: new THREE.Vector3(-1, 0, 0) };
}

/** fixed named framings (world points): pass to cin.shot (pfov for 9:16) */
export const FRAMINGS = {
  /** low over the oak floor at the west end, looking down the hall to the east window */
  hallWide: { pos: new THREE.Vector3(1.6, 0.42, 7.6), target: new THREE.Vector3(48, 2.2, 5.6), fov: 34, pfov: 58 },
  /** along the north wall from the west, the hanging receding east */
  alongWall: { pos: new THREE.Vector3(2.4, 1.62, 1.6), target: new THREE.Vector3(14, 1.5, 0.1), fov: 30, pfov: 52 },
  /** the east window from mid-hall */
  eastWindow: { pos: new THREE.Vector3(30, 1.4, 7.8), target: new THREE.Vector3(48, 2.6, 5.5), fov: 30, pfov: 50 },
  /** the back of Panel 5 (from the east of the crossing screen) */
  p5Back: { pos: new THREE.Vector3(31.4, 1.55, 2.9), target: new THREE.Vector3(29.0, 1.55, 2.9), fov: 40, pfov: 62 },
};
/** a panel square-on: the camera `dist` m out from panel-x (centre of the main register) */
export function squareOn(id: string, x: number, dist: number, y = 0.25) {
  const f = panelFrame(id);
  const target = f.origin.clone().addScaledVector(f.right, x).add(new THREE.Vector3(0, y, 0));
  return { pos: target.clone().addScaledVector(f.normal, dist), target };
}

// ---------------------------------------------------------------- materials
const lin = (hex: string) => wool(hex);
/** THE WAINSCOT (sweep 8): frame-and-panel oak under the dado rail: its top, the skirting's height, the panels' pitch, the stiles' and rails' half-widths (m) */
const WAIN = { top: 1.0, skirt: 0.16, pitch: 1.05, stile: 0.05, rail: 0.05 };
/** the hanging's edges for its shadow on the wall (wl-hall HANGING) and how far the shadow falls under the hem */
const HANGING_LOOK = { bottom: 1.3, top: 1.8, shadow: 0.11 };
const SURF_VERT = /* glsl */ `
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv2 = uv; gl_Position = projectionMatrix * viewMatrix * w; }`;

/** lime-wash: soft mottled chalky white, brush arcs, a little damp tide near the floor */
const WALL_FRAG = /* glsl */ `
${HALL_GLSL}
uniform vec3 uAlb; uniform vec3 uRail;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec3 n = normalize(vN);
  vec3 p = vW;
  bool lw = abs(n.z) > 0.5;
  vec2 q = lw ? p.xy : p.zy;
  // the distemper: pigment in chalk, cloudy from the brush, a little paler where it has worn
  float m = fbm3(vec3(q * 0.9, 1.0));
  float m2 = fbm3(vec3(q * 3.7, 4.0));
  float brush = vnoise(vec3(q.x * 2.5 + sin(q.y * 3.0) * 0.4, q.y * 9.0, 2.0));
  vec3 a = uAlb * (0.72 + 0.46 * m + 0.14 * m2 + 0.05 * brush);
  vec3 V = normalize(cameraPosition - p);
  float gloss = 0.0;
  // THE WAINSCOT under the dado rail on every wall below the sills: frame-and-panel oak (field raised, stiles, a skirting)
  if (p.y < ${WAIN.top.toFixed(3)} && abs(n.y) < 0.5) {
    float px = ${WAIN.pitch.toFixed(3)};
    float u = (fract(q.x / px) - 0.5) * px;
    float bx = px * 0.5 - abs(u);                         // distance from the stiles' centre lines
    float by = min(p.y - ${WAIN.skirt.toFixed(3)}, ${WAIN.top.toFixed(3)} - p.y);
    float d = min(bx - ${WAIN.stile.toFixed(3)}, by - ${WAIN.rail.toFixed(3)});    // into the panel
    float inField = smoothstep(0.0, 0.002, d);
    float bevel = smoothstep(0.0, 0.03, d);                // the sloped fielding
    float dirx = sign(u);
    vec3 nb = n;
    vec3 tx = lw ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
    if (d > 0.0 && d < 0.03) {
      if (bx - ${WAIN.stile.toFixed(3)} < by - ${WAIN.rail.toFixed(3)}) nb = normalize(n + tx * dirx * 0.55);
      else nb = normalize(n + vec3(0.0, sign(${(WAIN.top / 2 + WAIN.skirt / 2).toFixed(3)} - p.y) * -0.55, 0.0));
    }
    // the oak's grain runs up the panels and stiles, along the rails
    float vert = (bx - ${WAIN.stile.toFixed(3)} > 0.0 && by - ${WAIN.rail.toFixed(3)} < 0.0) ? 0.0 : 1.0;
    vec2 g = vert > 0.5 ? vec2(q.x * 26.0, q.y * 2.0) : vec2(q.y * 26.0, q.x * 2.0);
    float gr = vnoise(vec3(g + vec2(floor(q.x / px) * 7.3, 0.0), 3.0));
    float ring = 0.5 + 0.5 * sin(g.x * 2.0 + 5.0 * vnoise(vec3(g * 0.35, 6.0)));
    a = uRail * (0.72 + 0.34 * gr) * (0.9 + 0.12 * ring);
    a *= mix(0.72, 1.0, inField) * (0.9 + 0.1 * bevel);
    // the shadow lines at the mouldings
    a *= 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(d));
    a *= 1.0 - 0.5 * smoothstep(0.006, 0.0, abs(p.y - ${WAIN.skirt.toFixed(3)}));
    n = nb;
    gloss = 1.0;
  }
  // the cloth's shadow on the wall behind it: a soft dark edge round and under the hanging
  if (lw && p.z < 0.2) {
    float hx = max(smoothstep(2.9, 3.05, p.x) * smoothstep(27.6, 27.45, p.x), smoothstep(30.9, 31.05, p.x) * smoothstep(42.6, 42.45, p.x));
    float under = smoothstep(${(HANGING_LOOK.bottom - HANGING_LOOK.shadow).toFixed(3)}, ${HANGING_LOOK.bottom.toFixed(3)}, p.y) * smoothstep(${(HANGING_LOOK.top + 0.04).toFixed(3)}, ${HANGING_LOOK.top.toFixed(3)}, p.y);
    a *= 1.0 - 0.72 * hx * under;
  }
  // the room's corners gather shadow (floor, ceiling, the meeting walls)
  float ex = lw ? min(p.x, HALL_LEN - p.x) : min(p.z, HALL_W - p.z);
  float ao = (0.62 + 0.38 * smoothstep(0.0, 1.4, min(p.y, HALL_H - p.y))) * (0.7 + 0.3 * smoothstep(0.0, 1.1, ex));
  vec3 irr = hallIrrSoft(p, n, 0.1);
  if (wlRakeOn()) irr = wlRake(irr, p, n);
  vec3 c = a * irr * ao;
  if (gloss > 0.5) {
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    c += hallSpec(p, n, V, 0.32) * fres * 0.35;
  }
  gl_FragColor = vec4(wlSafe(hallFog(c, p)), 1.0);
}`;
/** waxed oak boards along the hall: grain, staggered butt joints, dark gaps, a soft sheen of the windows */
const FLOOR_FRAG = /* glsl */ `
${HALL_GLSL}
uniform vec3 uAlb;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main(){
  vec3 p = vW;
  vec3 n = vec3(0.0, 1.0, 0.0);
  float bw = 0.17;
  float row = floor(p.z / bw);
  float fz = fract(p.z / bw);
  float lenB = 2.2 + 1.8 * h11(row * 3.1);
  float off = h11(row * 7.7) * lenB;
  float col = floor((p.x + off) / lenB);
  float fx = fract((p.x + off) / lenB);
  float id = row * 31.0 + col * 7.0;
  float tone = 0.86 + 0.24 * h11(id);
  float grain = vnoise(vec3(p.x * 1.6 + id, fz * 22.0 + sin(p.x * 0.7 + id) * 2.0, id)) ;
  float ring = 0.5 + 0.5 * sin((fz + 0.2 * vnoise(vec3(p.x * 0.8, id, 1.0))) * 60.0 + grain * 4.0);
  vec3 a = uAlb * tone * (0.84 + 0.16 * grain) * (0.93 + 0.07 * ring);
  float gapZ = smoothstep(0.012, 0.0, min(fz, 1.0 - fz) * bw);
  float gapX = smoothstep(0.006, 0.0, min(fx, 1.0 - fx) * lenB);
  a *= 1.0 - 0.55 * max(gapZ, gapX);
  // wear down the middle of the hall, wax toward the edges
  float wear = smoothstep(4.0, 0.0, abs(p.z - 5.5)) * 0.08;
  a *= 1.0 + wear;
  n = normalize(n + vec3((grain - 0.5) * 0.04, 0.0, (ring - 0.5) * 0.03));
  vec3 V = normalize(cameraPosition - p);
  float ao = (0.6 + 0.4 * smoothstep(0.0, 0.9, min(p.z, HALL_W - p.z))) * (0.6 + 0.4 * smoothstep(0.0, 0.9, min(p.x, HALL_LEN - p.x)));
  vec3 irr = hallIrrSoft(p, n, 0.0);
  if (wlRakeOn()) irr = wlRake(irr, p, n);
  vec3 c = a * irr * ao;
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  c += hallSpec(p, n, V, 0.16 + 0.12 * grain) * fres * 0.7 * (1.0 - max(gapZ, gapX));
  gl_FragColor = vec4(wlSafe(hallFog(c, p)), 1.0);
}`;
/** painted joinery (sashes, bars, frames) and oak (the rail, the beam, the post) */
const WOOD_FRAG = /* glsl */ `
${HALL_GLSL}
uniform vec3 uAlb; uniform float uGrain; uniform float uRough; uniform float uBeam;
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float g = vnoise(vec3(vW.x * 3.0 + vW.z * 3.0, vW.y * 40.0, 1.0));
  vec3 a = uAlb * (1.0 - uGrain * 0.25 + uGrain * 0.25 * g);
  vec3 c = a * hallIrrSoft(vW, n, 0.1);
  // THE SUN IN THE WIDES (wl-light HallRake): the roof beams catch the sunlit floor's bounce on their undersides and the
  // lower half of their sides; their tops stay dark (only on the beams' material, uBeam 1, and where uBeamCol > 0)
  if (uBeam > 0.5 && uBeamCol.r + uBeamCol.g + uBeamCol.b > 1e-5) {
    float low = 1.0 - smoothstep(HALL_H - 0.34, HALL_H - 0.17, vW.y);
    float side = (1.0 - abs(n.y)) * low;
    c += a * uBeamCol * (max(-n.y, 0.0) * ${BEAM_LIFT.under.toFixed(3)} + side * ${BEAM_LIFT.side.toFixed(3)});
  }
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
  c += hallSpec(vW, n, V, uRough) * fres * 0.4;
  gl_FragColor = vec4(wlSafe(hallFog(c, vW)), 1.0);
}`;
/** old crown glass: faint reflections of the room and a seedy ripple; the view comes through */
const GLASS_FRAG = /* glsl */ `
${HALL_GLSL}
varying vec3 vW; varying vec3 vN; varying vec2 vUv2;
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float w = vnoise(vec3(vW.xy * 7.0 + vW.zy * 7.0, 3.0));
  float fres = 0.04 + 0.96 * pow(max(0.0, 1.0 - abs(dot(n, V))), 5.0);
  vec3 c = (uSkyCol * 0.35 + uBounceCol) * fres * (0.6 + 0.8 * w);
  gl_FragColor = vec4(wlSafe(c), 0.08 + fres * 0.6);
}`;
/** OUTSIDE: the morning sky (zenith → horizon, the warm band, the sun's disc), fields, a river, roofs */
const SKY_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SKY_FRAG = /* glsl */ `
${HALL_GLSL}
varying vec3 vW;
float h11(float n){ return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
void main(){
  vec3 d = normalize(vW - cameraPosition);
  // old glass: the view through the panes wobbles a little
  vec3 ro = cameraPosition;
  float tw = d.z > 0.0 ? (${HALL.width.toFixed(2)} + 0.2 - ro.z) / d.z : (d.x > 0.0 ? (${HALL.len.toFixed(2)} + 0.2 - ro.x) / d.x : 0.0);
  vec3 hw = ro + d * max(tw, 0.0);
  d = normalize(d + vec3(vnoise(vec3(hw.xy * 9.0 + hw.zy * 9.0, 5.0)) - 0.5, vnoise(vec3(hw.xy * 9.0 + hw.zy * 9.0, 9.0)) - 0.5, 0.0) * 0.012 * (1.0 - ${TREE_BAND.still.toFixed(3)} * uTree));
  float el = asin(clamp(d.y, -1.0, 1.0));
  float az = atan(d.z, d.x);
  float sunAz = atan(uSunDir.z, uSunDir.x);
  float sunEl = asin(uSunDir.y);
  float dAz = az - sunAz; dAz = atan(sin(dAz), cos(dAz));
  // the skyline: distant hills, then a town's roofs and a church-less civic tower here and there (low, ~1–2.5°)
  float hills = 0.012 + 0.01 * vnoise(vec3(az * 6.0, 1.0, 1.0)) + 0.006 * vnoise(vec3(az * 21.0, 2.0, 1.0));
  float bx = floor(az * 160.0);
  float roof = (0.016 + 0.018 * h11(bx)) * step(0.35, vnoise(vec3(az * 9.0, 4.0, 2.0)));
  float ridge = roof * (1.0 - abs(fract(az * 160.0) - 0.5) * (0.6 * h11(bx + 3.0)));
  float sky = max(hills, ridge);
  // the treeline as one soft band where a shot asks for it (wl-light TREE_BAND; uTree 0 = as drawn)
  if (uTree > 0.0) sky = mix(sky, ${TREE_BAND.el.toFixed(4)} + ${TREE_BAND.wave.toFixed(4)} * vnoise(vec3(az * 6.0, 1.0, 1.0)), uTree);
  vec3 col;
  if (el > sky) {
    float k = clamp((el - sky) / 0.5, 0.0, 1.0);
    col = mix(uHorizon, uZenith, pow(k, 0.55));
    // the warm band toward the sun (the dawn colour), stronger low and near the sun's azimuth
    float band = exp(-abs(dAz) * 1.4) * exp(-(el - sky) * 9.0);
    col += vec3(1.0, 0.62, 0.3) * band * uGlow * 1.6;
    // the hairline of dawn right on the horizon, toward the sun
    col += vec3(1.0, 0.48, 0.16) * exp(-max(el - sky, 0.0) * 120.0) * exp(-abs(dAz) * 0.8) * (0.5 + uGlow) * 5.0;
    col += vec3(1.0, 0.75, 0.45) * exp(-abs(dAz) * 3.0) * exp(-max(el - sunEl, 0.0) * 4.0) * uGlow * 0.6 * step(-0.05, sunEl);
    // thin stratus lit from below
    float cl = smoothstep(0.5, 0.85, vnoise(vec3(az * 1.6, el * 14.0, 3.0)) * 0.7 + vnoise(vec3(az * 4.0, el * 30.0, 7.0)) * 0.3) * smoothstep(0.03, 0.07, el) * smoothstep(0.2, 0.09, el);
    col = mix(col, mix(uZenith * 1.1, vec3(1.0, 0.68, 0.5) * (0.4 + uGlow), exp(-abs(dAz) * 1.2)), cl * 0.6);
    // the sun's disc (0.27°), hot, with a soft aureole
    float ang = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
    float disc = smoothstep(0.0049, 0.0044, ang);
    col += (uSunCol * 6.0 + vec3(0.6, 0.4, 0.2) * uGlow) * disc;
    col += uSunCol * 0.5 * exp(-ang * 18.0);
    // the sky is a light source: far brighter than any lit wall in the room
    col *= (1.6 + 1.6 * (1.0 - smoothstep(0.0, 0.8, uGlow))) * 3.2 * uSkyGain;
  } else {
    // the land: fields in strips, a river catching the sky, the roofs dark against the glow
    float dist = 1.0 / max(sky - el + 0.004, 0.004);
    vec3 field = mix(vec3(0.16, 0.18, 0.12), vec3(0.24, 0.22, 0.13), step(0.5, vnoise(vec3(az * 30.0, dist * 0.02, 1.0))));
    float river = smoothstep(0.012, 0.0, abs(el + 0.03 + 0.012 * sin(az * 5.0 + 1.0) - 0.004 * vnoise(vec3(az * 20.0, 1.0, 1.0)))) * step(el, hills);
    col = field * (uSkyCol * 0.9 + uSunCol * 0.08 + uEastCol * 0.4);
    col = mix(col, mix(uHorizon, uZenith, 0.3) * 0.9, river * 0.8);
    float isRoof = step(hills, el);
    col = mix(col, uZenith * 0.35 + uHorizon * 0.05, isRoof);
    if (uTree > 0.0) col = mix(col, uHorizon * ${TREE_BAND.horizon.toFixed(4)} + uSunCol * ${TREE_BAND.sun.toFixed(4)}, uTree);
    col *= 2.6;
  }
  // the hall's own air between the eye and the glass
  gl_FragColor = vec4(wlSafe(hallFog(col, cameraPosition + normalize(vW - cameraPosition) * max(tw, 0.0))), 1.0);
}`;
/** THE SHAFTS: the sunlit air, marched from the eye to the room's far surface (behind anything in the way: the
 * depth test hides the air behind a solid object, so the shafts stop at the hanging, the frame, a bench) */
const AIR_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const AIR_FRAG = /* glsl */ `
${HALL_GLSL}
uniform float uAirK;
varying vec3 vW;
void main(){
  if (uSunCol.r + uSunCol.g + uSunCol.b < 1e-4) discard;
  vec3 ro = cameraPosition;
  vec3 d = vW - ro;
  float L = length(d);
  vec3 rd = d / max(L, 1e-4);
  float j = fract(sin(dot(gl_FragCoord.xy + vec2(uHallTime * 61.3, uHallTime * 17.9), vec2(12.9898, 78.233))) * 43758.5453);
  float a = hallAir(ro, rd, min(L, 36.0), j);
  vec3 c = uSunCol * a * uAirK * uDust;
  gl_FragColor = vec4(wlSafe(c), 1.0);
}`;
/** dust motes: drifting, lit by the sun only where it comes through a window; a faint grey in the skylight */
const MOTE_VERT = /* glsl */ `
${HALL_GLSL}
attribute float seed; uniform float uTime; uniform vec3 uBoxMin; uniform vec3 uBoxSize;
uniform float uFocus, uCoC, uPxH; uniform mat4 uBaseView, uBaseProj;
varying float vA; varying float vSoft; varying vec3 vC;
void main(){
  vec3 p = uBoxMin + position * uBoxSize;
  p.y += mod(-uTime * 0.006 * (0.4 + seed) + seed * 9.0, 1.0) * 0.0 + sin(uTime * 0.13 + seed * 40.0) * 0.03;
  p.x += sin(uTime * 0.09 + seed * 21.0) * 0.05; p.z += cos(uTime * 0.07 + seed * 13.0) * 0.05;
  vec4 mv = uBaseView * vec4(p, 1.0);
  gl_Position = uBaseProj * mv;
  float z = max(0.1, -mv.z);
  float core = (0.6 + 1.2 * seed) * uPxH * 0.0011 / z;
  float coc = uCoC * abs(1.0 / z - 1.0 / uFocus);
  float size = max(core, coc);
  gl_PointSize = clamp(size, 1.0, 140.0);
  float lit = sunMask(p);
  vC = uSunCol * lit * 1.4 + uSkyCol * 0.06;
  vA = (0.3 + 0.7 * fract(seed * 7.3)) * clamp((core * core) / (size * size), 0.01, 1.0) * uDust;
  vSoft = clamp(coc / max(size, 1.0), 0.0, 1.0);
  if (z < 0.15) vA = 0.0;
}`;
const MOTE_FRAG = /* glsl */ `
varying float vA; varying float vSoft; varying vec3 vC;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0; if (r > 1.0) discard;
  float fall = mix(1.0 - r * r, 0.85 + 0.15 * smoothstep(0.7, 0.98, r), vSoft) * (1.0 - smoothstep(0.92, 1.0, r));
  vec3 mc = vC * vA * fall;
  gl_FragColor = vec4((any(isnan(mc)) || any(isinf(mc))) ? vec3(0.0) : mc, 1.0);
}`;

function surfMat(frag: string, u: Record<string, THREE.IUniform>, o: Partial<THREE.ShaderMaterialParameters> = {}) {
  // uBeam 0 unless a material sets it: materials that share a program keep the last value uploaded otherwise
  return new THREE.ShaderMaterial({ uniforms: { ...HALL_U, uBeam: { value: 0 }, ...u }, vertexShader: SURF_VERT, fragmentShader: frag, ...o });
}

// ---------------------------------------------------------------- the hall
export interface HallOpts {
  parts?: { room?: boolean; outside?: boolean; hanging?: boolean; motes?: boolean; rails?: boolean; air?: boolean };
  /** how strongly the sunlit air glows (the shafts); default AIR */
  air?: number;
  motes?: { box?: THREE.Box3; n?: number };
}

export class Hall {
  readonly group = new THREE.Group();
  readonly linens: Linen[] = [];
  readonly works: StitchWork[] = [];
  private readonly moteMat?: THREE.ShaderMaterial;
  private readonly sunLight = new THREE.DirectionalLight(0xffffff, 0);
  private readonly skyLight = new THREE.HemisphereLight(0xffffff, 0x6b5a46, 0);
  constructor(readonly o: HallOpts = {}) {
    const P = { room: true, outside: true, hanging: true, motes: true, rails: true, air: true, ...(o.parts ?? {}) };
    if (P.outside) this.buildOutside();
    if (P.room) this.buildRoom();
    if (P.hanging) this.buildHanging(P.rails);
    if (P.motes) this.moteMat = this.buildMotes(o.motes?.n ?? 2600, o.motes?.box);
    if (P.air) this.buildAir(o.air ?? AIR);
    this.sunLight.position.set(0, 0, 0);
    this.group.add(this.sunLight, this.sunLight.target, this.skyLight);
  }

  private buildOutside() {
    const m = new THREE.ShaderMaterial({ uniforms: { ...HALL_U }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false });
    const s = new THREE.Mesh(new THREE.SphereGeometry(320, 48, 24), m);
    s.position.set(HALL.len / 2, 0, HALL.width / 2);
    s.renderOrder = -10;
    s.frustumCulled = false;
    this.group.add(s);
  }

  private buildRoom() {
    const L = HALL.len;
    const W = HALL.width;
    const H = HALL.height;
    const T = HALL.wall;
    const WALL_QP = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('wlwall') : null;
    const wallM = surfMat(WALL_FRAG, { uAlb: { value: lin(WALL_QP ? '#' + WALL_QP : WL.gallery) }, uRail: { value: lin(WL.wainscot) } });
    const ceilM = surfMat(WALL_FRAG, { uAlb: { value: lin('#3A2A22') }, uRail: { value: lin(WL.wainscot) } });
    const floorM = surfMat(FLOOR_FRAG, { uAlb: { value: lin('#86613D') } });
    const paintM = surfMat(WOOD_FRAG, { uAlb: { value: lin(WL.wainscot) }, uGrain: { value: 0.5 }, uRough: { value: 0.35 } });
    const oakM = surfMat(WOOD_FRAG, { uAlb: { value: lin(WL.oak) }, uGrain: { value: 1 }, uRough: { value: 0.5 } });
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    // floor and ceiling
    const fl = new THREE.PlaneGeometry(L, W);
    fl.rotateX(-Math.PI / 2);
    fl.translate(L / 2, 0, W / 2);
    add(fl, floorM);
    const ce = new THREE.PlaneGeometry(L, W);
    ce.rotateX(Math.PI / 2);
    ce.translate(L / 2, H, W / 2);
    add(ce, ceilM);
    // north wall (z = 0, facing +z) and west wall (x = 0, facing +x)
    const nw = new THREE.PlaneGeometry(L, H);
    nw.translate(L / 2, H / 2, 0);
    add(nw, wallM);
    const ww = new THREE.PlaneGeometry(W, H);
    ww.rotateY(Math.PI / 2);
    ww.translate(0, H / 2, W / 2);
    add(ww, wallM);
    // south wall with the sash windows (z = W, facing −z)
    const S = HALL.south;
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, H), new THREE.Vector2(0, H)]);
    for (const x of S.x) sh.holes.push(new THREE.Path([new THREE.Vector2(x - S.w / 2, S.sill), new THREE.Vector2(x - S.w / 2, S.top), new THREE.Vector2(x + S.w / 2, S.top), new THREE.Vector2(x + S.w / 2, S.sill)]));
    const sg = new THREE.ShapeGeometry(sh);
    sg.rotateY(Math.PI);
    sg.translate(L, 0, W);
    // ShapeGeometry has no uvs we need; normals face −z after the turn
    add(sg, wallM);
    // east wall with the great window (x = L, facing −x)
    const E = HALL.east;
    const eh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W, H), new THREE.Vector2(0, H)]);
    eh.holes.push(new THREE.Path([new THREE.Vector2(E.z - E.w / 2, E.sill), new THREE.Vector2(E.z - E.w / 2, E.top), new THREE.Vector2(E.z + E.w / 2, E.top), new THREE.Vector2(E.z + E.w / 2, E.sill)]));
    const eg = new THREE.ShapeGeometry(eh);
    eg.rotateY(-Math.PI / 2);
    eg.translate(L, 0, 0);
    add(eg, wallM);
    // reveals, sashes and bars
    const boxes: THREE.BufferGeometry[] = [];
    const paint: THREE.BufferGeometry[] = [];
    const box = (into: THREE.BufferGeometry[], sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      g.translate(x, y, z);
      into.push(g);
    };
    for (const x of S.x) {
      const x0 = x - S.w / 2;
      const x1 = x + S.w / 2;
      const zc = W + T / 2;
      // the reveal (lime-washed jambs, soffit, a stone-ish sill board)
      box(boxes, 0.02, S.top - S.sill, T, x0 - 0.01, (S.sill + S.top) / 2, zc);
      box(boxes, 0.02, S.top - S.sill, T, x1 + 0.01, (S.sill + S.top) / 2, zc);
      box(boxes, S.w + 0.04, 0.02, T, x, S.top + 0.01, zc);
      box(paint, S.w + 0.1, 0.05, T + 0.08, x, S.sill - 0.025, zc - 0.04);
      // the sash: frame and glazing bars at the glass plane
      const zg = W + T * 0.45;
      const fw = 0.06;
      box(paint, fw, S.top - S.sill, 0.06, x0 + fw / 2, (S.sill + S.top) / 2, zg);
      box(paint, fw, S.top - S.sill, 0.06, x1 - fw / 2, (S.sill + S.top) / 2, zg);
      box(paint, S.w, fw, 0.06, x, S.sill + fw / 2, zg);
      box(paint, S.w, fw, 0.06, x, S.top - fw / 2, zg);
      box(paint, S.w, 0.07, 0.08, x, (S.sill + S.top) / 2, zg);
      for (let c = 1; c < S.cols; c++) box(paint, S.bar, S.top - S.sill, 0.04, x0 + (c * S.w) / S.cols, (S.sill + S.top) / 2, zg);
      for (let r = 1; r < S.rows; r++) box(paint, S.w, S.bar, 0.04, x, S.sill + (r * (S.top - S.sill)) / S.rows, zg);
    }
    {
      const z0 = E.z - E.w / 2;
      const z1 = E.z + E.w / 2;
      const xc = L + T / 2;
      box(boxes, T, E.top - E.sill, 0.02, xc, (E.sill + E.top) / 2, z0 - 0.01);
      box(boxes, T, E.top - E.sill, 0.02, xc, (E.sill + E.top) / 2, z1 + 0.01);
      box(boxes, T, 0.02, E.w + 0.04, xc, E.top + 0.01, E.z);
      box(paint, T + 0.1, 0.06, E.w + 0.12, xc - 0.05, E.sill - 0.03, E.z);
      const xg = L + T * 0.45;
      for (let c = 0; c <= E.cols; c++) box(paint, 0.06, E.top - E.sill, c === 0 || c === E.cols ? 0.08 : E.bar, xg, (E.sill + E.top) / 2, z0 + (c * E.w) / E.cols);
      for (let r = 0; r <= E.rows; r++) box(paint, 0.05, r === 0 || r === E.rows ? 0.08 : E.bar, E.w, xg, E.sill + (r * (E.top - E.sill)) / E.rows, E.z);
    }
    // the picture rail along the north wall (a small moulding) and a dado rail on the long walls
    box(paint, L, 0.035, 0.03, L / 2, 2.62, 0.015);
    box(paint, L, 0.03, 0.025, L / 2, 1.0, 0.0125);
    // the roof's tie beams across the hall, every few metres, on stone-coloured corbels
    const beams: THREE.BufferGeometry[] = [];
    for (let x = 2.0; x < L - 0.5; x += 3.5) {
      box(beams, 0.28, 0.34, W, x, H - 0.17, W / 2);
      box(beams, 0.32, 0.12, 0.3, x, H - 0.4, 0.15);
      box(beams, 0.32, 0.12, 0.3, x, H - 0.4, W - 0.15);
    }
    // shallow pilasters between the south windows
    for (let i = 0; i + 1 < S.x.length; i++) {
      const xm = (S.x[i] + S.x[i + 1]) / 2;
      // the sampler hangs on the face of the pilaster at hallPlace('sampler') (x 37.5): that one is wider
      box(boxes, Math.abs(xm - 37.5) < 0.1 ? 0.8 : 0.5, H, 0.08, xm, H / 2, W - 0.04);
    }
    const merge = (gs: THREE.BufferGeometry[]) => {
      const flat = gs.map((g) => (g.index ? g.toNonIndexed() : g));
      let n = 0;
      for (const g of flat) n += g.getAttribute('position').count;
      const pos = new Float32Array(n * 3);
      const nor = new Float32Array(n * 3);
      const uv = new Float32Array(n * 2);
      let o = 0;
      for (const g of flat) {
        pos.set(g.getAttribute('position').array as Float32Array, o * 3);
        nor.set(g.getAttribute('normal').array as Float32Array, o * 3);
        uv.set(g.getAttribute('uv').array as Float32Array, o * 2);
        o += g.getAttribute('position').count;
      }
      const m = new THREE.BufferGeometry();
      m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      return m;
    };
    add(merge(boxes), wallM);
    add(merge(paint), paintM);
    add(merge(beams), surfMat(WOOD_FRAG, { uAlb: { value: lin('#3E2C1E') }, uGrain: { value: 1 }, uRough: { value: 0.6 }, uBeam: { value: 1 } }));
    this.buildLamps(merge);
    // glass (faint reflections) in every opening
    const glassM = surfMat(GLASS_FRAG, {}, { transparent: true, depthWrite: false });
    for (const x of S.x) {
      const g = new THREE.PlaneGeometry(S.w, S.top - S.sill);
      g.rotateY(Math.PI);
      g.translate(x, (S.sill + S.top) / 2, W + T * 0.45 + 0.005);
      const m = add(g, glassM);
      m.renderOrder = 4;
    }
    {
      const g = new THREE.PlaneGeometry(E.w, E.top - E.sill);
      g.rotateY(-Math.PI / 2);
      g.translate(L + T * 0.45 + 0.005, (E.sill + E.top) / 2, E.z);
      const m = add(g, glassM);
      m.renderOrder = 4;
    }
    // three oak benches down the south side, joined (sweep 7, critic-w2 #2: they were a slab on two boards, read as
    // brown boxes): a top with softened edges, four square legs, aprons under the top, an H-stretcher low down
    const bench: THREE.BufferGeometry[] = [];
    const B = BENCH;
    for (const bx of B.x) {
      const top = new RoundedBoxGeometry(B.len, B.top, B.depth, 2, B.round);
      top.translate(bx, B.seat - B.top / 2, B.z);
      bench.push(top);
      const ly = B.seat - B.top, lx = B.len / 2 - B.inset, lz = B.depth / 2 - B.inset;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(bench, B.leg, ly, B.leg, bx + sx * lx, ly / 2, B.z + sz * lz);
      for (const sz of [-1, 1]) box(bench, lx * 2, B.apron, B.rail, bx, ly - B.apron / 2, B.z + sz * lz);
      for (const sx of [-1, 1]) box(bench, B.rail, B.apron, lz * 2, bx + sx * lx, ly - B.apron / 2, B.z);
      for (const sx of [-1, 1]) box(bench, B.stretch, B.stretch, lz * 2, bx + sx * lx, B.low, B.z);
      box(bench, lx * 2, B.stretch, B.stretch, bx, B.low, B.z);
    }
    add(merge(bench), surfMat(WOOD_FRAG, { uAlb: { value: lin('#9C7A55') }, uGrain: { value: 1 }, uRough: { value: 0.4 } }));
    this.oakM = oakM;
  }
  private oakM?: THREE.ShaderMaterial;

  /** the swan-neck picture lamps over the hanging: a wrought arm from the wall, a brass hood, the warm lamp in it */
  private buildLamps(merge: (gs: THREE.BufferGeometry[]) => THREE.BufferGeometry) {
    const iron: THREE.BufferGeometry[] = [];
    const brass: THREE.BufferGeometry[] = [];
    const glow: THREE.BufferGeometry[] = [];
    const n = Math.round((42.4 - ROW.x0) / ROW.pitch);
    const ax = new THREE.Vector3(0, ROW.aimY - ROW.y, 0.07 - ROW.z).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), ax);
    for (let k = 0; k <= n; k++) {
      const x = ROW.x0 + k * ROW.pitch;
      if (!ROW.spans.some(([a, b]) => x >= a && x <= b)) continue;
      // the arm: out from a plate on the wall, rising, then over and down into the hood
      // a plain rod, falling a little as it comes out from the wall to the hood's stem
      const rod = new THREE.CylinderGeometry(0.0065, 0.0065, 1, 8);
      const a = new THREE.Vector3(x, 2.62, 0), b = new THREE.Vector3(x, ROW.y + 0.055, ROW.z + 0.025);
      rod.scale(1, a.distanceTo(b), 1);
      rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      rod.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      iron.push(rod);
      const plate = new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16);
      plate.rotateX(Math.PI / 2);
      plate.translate(x, 2.62, 0.006);
      iron.push(plate);
      // the hood: a shallow brass shade aimed at the cloth
      const hood = new THREE.CylinderGeometry(0.03, 0.085, 0.1, 24, 1, true);
      hood.applyQuaternion(q);
      hood.translate(x, ROW.y, ROW.z);
      brass.push(hood);
      const cap = new THREE.SphereGeometry(0.03, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      cap.applyQuaternion(q);
      const up = ax.clone().multiplyScalar(-0.05);
      cap.translate(x + up.x, ROW.y + up.y, ROW.z + up.z);
      brass.push(cap);
      const bulb = new THREE.SphereGeometry(0.03, 16, 12);
      const dn = ax.clone().multiplyScalar(0.012);
      bulb.translate(x + dn.x, ROW.y + dn.y, ROW.z + dn.z);
      glow.push(bulb);
    }
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const mm = new THREE.Mesh(g, m); mm.frustumCulled = false; this.group.add(mm); return mm; };
    const dbl = { side: THREE.DoubleSide };
    add(merge(iron), surfMat(WOOD_FRAG, { uAlb: { value: lin('#20180F') }, uGrain: { value: 0 }, uRough: { value: 0.4 } }));
    add(merge(brass), surfMat(WOOD_FRAG, { uAlb: { value: lin('#A5803A') }, uGrain: { value: 0 }, uRough: { value: 0.25 } }, dbl));
    add(merge(glow), new THREE.ShaderMaterial({
      uniforms: { uRowCol: HALL_U.uRowCol },
      vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uRowCol; void main(){ gl_FragColor = vec4(uRowCol * 14.0, 1.0); }',
    }));
  }

  private buildHanging(rails: boolean) {
    const oakM = this.oakM ?? surfMat(WOOD_FRAG, { uAlb: { value: lin(WL.oak) }, uGrain: { value: 1 }, uRough: { value: 0.5 } });
    const tapeM = surfMat(WOOD_FRAG, { uAlb: { value: lin('#D8CBB0') }, uGrain: { value: 0.2 }, uRough: { value: 0.8 } });
    const rails2: THREE.BufferGeometry[] = [];
    const tapes: THREE.BufferGeometry[] = [];
    for (const key of ['R1', 'R2', 'R3'] as const) {
      const R = RUNS[key];
      const surf = runSurface(key);
      const seams = Object.values(PANELS)
        .filter((p) => p.run === key && p.x0 > 0)
        .map((p) => p.x0);
      const linen = new Linen(surf, { x0: 0, y0: 0, w: R.len, h: HANGING.h, seg: 0.03, seams, age: 0.7 });
      this.linens.push(linen);
      this.group.add(linen.mesh);
      if (!rails) continue;
      // the oak rail (a round pole on brackets for the walls; a squared beam for the crossing screen)
      const mid = R.origin.clone().addScaledVector(R.right, R.len / 2);
      const railY = HANGING.rail;
      if (key === 'R2') {
        const g = new THREE.BoxGeometry(0.12, 0.16, R.len + 0.8);
        g.translate(mid.x, 2.05, mid.z + 0.2);
        rails2.push(g);
        const post = new THREE.BoxGeometry(0.14, 2.13, 0.14);
        post.translate(mid.x, 2.13 / 2, R.origin.z + R.len + 0.55);
        rails2.push(post);
        const foot = new THREE.BoxGeometry(0.5, 0.06, 0.5);
        foot.translate(mid.x, 0.03, R.origin.z + R.len + 0.55);
        rails2.push(foot);
        // the cloth hangs from a lath under the beam
        const lath = new THREE.CylinderGeometry(0.014, 0.014, R.len + 0.1, 12);
        lath.rotateX(Math.PI / 2);
        lath.translate(mid.x, railY, mid.z);
        rails2.push(lath);
      } else {
        const g = new THREE.CylinderGeometry(0.016, 0.016, R.len + 0.12, 14);
        g.rotateZ(Math.PI / 2);
        g.translate(mid.x, railY, R.origin.z);
        rails2.push(g);
        for (let x = 0.3; x < R.len; x += 1.6) {
          const b = new THREE.BoxGeometry(0.03, 0.03, R.origin.z + 0.02);
          b.translate(R.origin.x + x, railY, (R.origin.z + 0.02) / 2);
          rails2.push(b);
        }
      }
      // the linen tapes: a loop over the rail every HANGING.tape m
      for (let x = 0; x <= R.len + 1e-6; x += HANGING.tape) {
        const top = surf.point(x, HANGING.h);
        const g = new THREE.BoxGeometry(0.018, railY - top.y + 0.02, 0.0025);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), R.normal);
        g.applyQuaternion(q);
        const c = top.clone().addScaledVector(R.normal, 0.004);
        g.translate(c.x, (railY + top.y) / 2 + 0.005, c.z);
        tapes.push(g);
      }
    }
    if (rails2.length) {
      const gs = rails2.map((g) => g.toNonIndexed());
      for (const g of gs) {
        const m = new THREE.Mesh(g, oakM);
        m.frustumCulled = false;
        this.group.add(m);
      }
    }
    for (const g of tapes) {
      const m = new THREE.Mesh(g, tapeM);
      m.frustumCulled = false;
      this.group.add(m);
    }
  }

  private buildMotes(n: number, box?: THREE.Box3) {
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const h = (k: number) => {
        const x = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
        return x - Math.floor(x);
      };
      pos.set([h(1), h(2), h(3)], i * 3);
      seed[i] = h(4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    const b = box ?? new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(HALL.len, 5, HALL.width));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, uTime: { value: 0 }, uBoxMin: { value: b.min.clone() }, uBoxSize: { value: b.getSize(new THREE.Vector3()) }, uFocus: { value: 10 }, uCoC: { value: 0 }, uPxH: { value: 1080 }, uBaseView: { value: new THREE.Matrix4() }, uBaseProj: { value: new THREE.Matrix4() } },
      vertexShader: MOTE_VERT,
      fragmentShader: MOTE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(g, m);
    pts.frustumCulled = false;
    pts.renderOrder = 6;
    this.group.add(pts);
    return m;
  }
  private airMat?: THREE.ShaderMaterial;
  private buildAir(k: number) {
    const L = HALL.len;
    const W = HALL.width;
    const H = HALL.height;
    const g = new THREE.BoxGeometry(L - 0.08, H - 0.08, W - 0.08);
    g.translate(L / 2, H / 2, W / 2);
    this.airMat = new THREE.ShaderMaterial({
      uniforms: { ...HALL_U, uAirK: { value: k } },
      vertexShader: AIR_VERT,
      fragmentShader: AIR_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(g, this.airMat);
    m.frustumCulled = false;
    m.renderOrder = 7;
    this.group.add(m);
  }
  /** the shafts' strength for this shot (0 = none; default AIR) */
  get air() {
    return this.airMat ? this.airMat.uniforms.uAirK.value : 0;
  }
  set air(k: number) {
    if (this.airMat) this.airMat.uniforms.uAirK.value = k;
  }
  /** move the dust to the shot's region */
  motes(box: THREE.Box3) {
    if (!this.moteMat) return;
    this.moteMat.uniforms.uBoxMin.value.copy(box.min);
    box.getSize(this.moteMat.uniforms.uBoxSize.value);
  }

  /** the linen of a run (e.g. to ramp R2's backlight for the reveal: hall.linenOf('R2').backlit = k) */
  linenOf(run: keyof typeof RUNS) {
    return this.linens[(['R1', 'R2', 'R3'] as const).indexOf(run)];
  }

  /** each work's detail for an eye at `eye` (the hall does it in update(); call again after cin.shot for exactness) */
  lod(eye: THREE.Vector3Like) {
    for (const w of this.works) w.autoDetail(eye);
  }

  /** a panel's stitch plan on its run (panel-local coords) */
  addWork(plan: StitchPlan, panelId: string, opts: Partial<ConstructorParameters<typeof StitchWork>[1]> = {}) {
    const at = panelAt(panelId);
    const w = new StitchWork(plan, { surface: panelSurface(panelId), ...opts, at: [at[0] + (opts.at?.[0] ?? 0), at[1] + (opts.at?.[1] ?? 0)] });
    this.works.push(w);
    this.group.add(w.group);
    return w;
  }
  /**
   * THE BORDERS (wl-d's wl-border) on a run, upper and lower, with every panel's specials (BORDER_PANEL) placed on
   * the run: x0..x1 in run metres (default the whole run; build only what the shots see). Returns the works by band.
   */
  addBorders(run: keyof typeof RUNS, o: { x0?: number; x1?: number; bands?: ('lower' | 'upper')[]; seed?: number; goldThread?: boolean; skip?: string[] } = {}) {
    const R = RUNS[run];
    const out: Partial<Record<'lower' | 'upper', StitchWork>> & { works: StitchWork[] } = { works: [] };
    // panels that carry their own borders (wl-d's Panel 7) are left out of the stretch
    const skip = o.skip ?? ['p7'];
    let ranges: [number, number][] = [[Math.max(0, o.x0 ?? 0), Math.min(R.len, o.x1 ?? R.len)]];
    for (const id of skip) {
      const P = PANELS[id];
      if (!P || P.run !== run) continue;
      ranges = ranges.flatMap(([a, b]): [number, number][] => (P.x1 <= a || P.x0 >= b ? [[a, b]] : ([[a, P.x0], [P.x1, b]] as [number, number][]).filter(([c, d]) => d - c > 0.05)));
    }
    for (const band of o.bands ?? (['lower', 'upper'] as const)) {
      const specials: Special[] = [];
      for (const [id, P] of Object.entries(PANELS)) {
        if (P.run !== run) continue;
        for (const sp of BORDER_PANEL[id]?.[band] ?? []) specials.push({ ...sp, x: sp.x + P.x0 });
      }
      // in stretches of about BORDER_CHUNK m (so a far stretch drops its detail and an off-screen one is culled)
      const chunks: [number, number][] = [];
      // a stretch never splits a special (its motif and the bar-free run round it stay in one stretch)
      const clear = (x: number) => {
        for (const sp of specials) {
          const half = ((sp.span ?? 0.5) * 0.5) + HANGING.border * 1.8;
          if (x > sp.x - half && x < sp.x + half) return sp.x + half + 0.01;
        }
        return x;
      };
      for (const [a, b] of ranges) {
        const n = Math.max(1, Math.round((b - a) / BORDER_CHUNK));
        let x0 = a;
        for (let k = 1; k <= n; k++) {
          let x1 = k === n ? b : clear(a + ((b - a) * k) / n);
          if (x1 >= b - 0.2) x1 = b;
          if (x1 > x0) chunks.push([x0, x1]);
          x0 = x1;
          if (x0 >= b) break;
        }
      }
      for (const [a, b] of chunks) {
        const plan = borderPlan({
          band,
          x0: a,
          x1: b,
          y0: band === 'lower' ? 0 : HANGING.h - HANGING.border,
          h: HANGING.border,
          specials: specials.filter((sp) => sp.x >= a && sp.x < b),
          goldThread: band === 'lower' ? (o.goldThread ?? true) : false,
          seed: (o.seed ?? 0) + (run === 'R2' ? 50 : run === 'R3' ? 90 : 0),
        });
        const w = new StitchWork(plan as unknown as StitchPlan, { surface: runSurface(run), seed: 11 + (band === 'upper' ? 1 : 0) });
        this.works.push(w);
        this.group.add(w.group);
        out.works.push(w);
        if (!out[band]) out[band] = w;
      }
    }
    return out;
  }

  /** hang a wl-label card under a panel at panel-x (its group must be added by the caller or here) */
  hangLabel(lab: { group: THREE.Object3D; h: number; set: (o: { pos: THREE.Vector3; yaw?: number }) => void }, panelId: string, x: number, sill = 0.95) {
    const f = panelFrame(panelId);
    const p = f.origin.clone().addScaledVector(f.right, x);
    const yaw = Math.atan2(f.normal.x, f.normal.z);
    if (PANELS[panelId].run === 'R2') {
      // on the crossing screen the label stands on a slim oak post's plate, just off the cloth's plane
      p.addScaledVector(f.normal, 0.02);
    } else p.z = 0;
    p.y = sill - lab.h / 2;
    lab.set({ pos: p, yaw });
    if (!lab.group.parent) this.group.add(lab.group);
  }

  /** pose the light for time t: call every sub-frame (sub.t), before anything that reads the dawn */
  update(t: number, cin?: { lensUniforms: Record<string, THREE.IUniform>; camera?: THREE.Camera }) {
    const d = setHallLight(t);
    for (const w of this.works) w.update(t);
    if (cin?.camera) this.lod(cin.camera.position);
    if (this.moteMat) {
      const u = this.moteMat.uniforms;
      u.uTime.value = t;
      // the lens's own uniform objects, not copies of their values: the camera is posed (cin.shot) and the lens
      // written (applyLens) after this runs, so copies held the frame drawn before (on a fresh page, none), and the dust
      // sat where the last frame's camera put it (frame purity, sweep 10 round 10)
      if (cin) for (const k of ['uFocus', 'uCoC', 'uPxH', 'uBaseView', 'uBaseProj'] as const) u[k] = cin.lensUniforms[k];
    }
    // standard materials (labels, props): the sun as a directional light (masked by wlLit), the sky as a hemisphere
    this.sunLight.color.copy(d.sun).multiplyScalar(0.9);
    this.sunLight.intensity = 1;
    this.sunLight.position.copy(d.sunDir).multiplyScalar(30).add(new THREE.Vector3(24, 0, 5.5));
    this.sunLight.target.position.set(24, 0, 5.5);
    this.skyLight.color.copy(d.sky).add(d.east.clone().multiplyScalar(0.5));
    this.skyLight.groundColor.copy(d.sky).multiplyScalar(0.35).add(d.bounce);
    this.skyLight.intensity = 1.0;
    return d;
  }
}

/**
 * Compile every shader of a section's scene at the end of its setup (the hall's programs are big: compiling them on
 * the first frame can stall the GPU long enough to lose that frame). Call: `await hallWarm(ctx)` last in setup.
 */
export async function hallWarm(ctx: { cin: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera }; group: THREE.Object3D }) {
  const was = ctx.group.visible;
  ctx.group.visible = true;
  try {
    const r = ctx.cin.renderer as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
    if (r.compileAsync) await r.compileAsync(ctx.cin.scene, ctx.cin.camera);
    else r.compile(ctx.cin.scene, ctx.cin.camera);
  } catch (e) {
    console.warn('[wl-hall] warm-up failed', e);
  }
  ctx.group.visible = was;
}

/** a stand-in border band (D's wl-border replaces it): divider lines and diagonal bars, in walnut and buff */
export function borderStandIn(len: number, id = 'border'): StitchPlan {
  const items: StitchPlan['items'] = [];
  const B = HANGING.border;
  const H = HANGING.h;
  for (const [y0, y1, tag] of [[0, B, 'lo'], [H - B, H, 'hi']] as const) {
    const yl = tag === 'lo' ? y1 : y0;
    items.push({ kind: 'stem', path: [[0.02, yl], [len - 0.02, yl]], color: WL.walnut, id: `${id}.${tag}.line` });
    for (let x = 0.12; x < len - 0.1; x += 0.16) items.push({ kind: 'stem', path: [[x, y0 + 0.012], [x + 0.05, y1 - 0.012]], color: WL.buff, id: `${id}.${tag}.bar` });
  }
  return { items };
}

/** the light that standard (MeshStandard) materials see is set by Hall.update; this exposes the STITCH sizes too */
export { STITCH, dawn as hallDawn };
