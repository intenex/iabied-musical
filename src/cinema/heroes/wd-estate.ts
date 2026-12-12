import * as THREE from 'three';
import { disp } from './wd-print.ts';

/**
 * THE ESTATE (No. 12; sweep 8): the chorus's "Machines doubling every day" as a thing you can see. A machine hall, one
 * sawtooth shed in the print's own pigments, stands on the plain by the works, and the whole block of them copies itself
 * beside itself on every step of the counter: 1, 2, 4, 8 … across the farms. Then "doubling every hour": the rest of the plain
 * in a breath. The estate is part of the view from then on (ch2 carries it to the wire), so every later print has it.
 *
 * It is one InstancedMesh of real 3D sheds: walls, sawtooth roofs and their glazing, a key line along every real edge (a
 * barycentric line of constant width on screen, thinning with distance), the ground's haze, the view's heat and black ink.
 *
 * Tweak: `ESTATE` (the shed's size, the pitch of the grid, where it starts, the limits of the plain), `ESTATE_INK` (pigments),
 * `GEN` (how the doubling and the floods are numbered). Who is born when is one number per shed (`order`); `front` in
 * `update` is a pure function of t, kept by the caller (estateFront in wd-chorus).
 */

/**
 * THE VALLEY AS A PRINT SEEN FROM ABOVE (sweep 10, round 4). Chorus 1's aerial (94.9-103.9, "Machines doubling every
 * day") left the woodblock for flat tan and green polygons with hairline seams and box sheds: a map, not a print. With
 * `aerial` on (a ViewParams field; ch1 sets it for that shot), the ground is cut and printed as the main sheet is:
 * furrows cut by hand in every bare field (a line that swells, wavers and skips), the crop rows heavier, the dikes as
 * real key lines of uneven weight, a wiped bokashi that takes the far fields into the paper, and the sheds with a
 * bolder key and their shadow as a second block, slipped a little off register. Everything is a function of the
 * ground's own coordinates (and the camera's height for the far band's reach): nothing moves with time.
 * `?wdaerial=0` shows the valley as it was. Recipes: songs/world/EDIT.md › Look (sweep 10, round 4).
 */
/**
 * THE SHEDS PRINTED FROM ABOVE (sweep 10, round 8, fifth stretch): in the aerial (uAerial) the sheds were still 3D
 * boxes, with a ramp up each wall, a ramp and ribs up each slate slope, blue glass glazing and blue windows. With this
 * each face is one flat ink, as a block cut for it would print it: the wall `uWall`, the side (already one ink), the roof
 * one slate ink (`roof`: where between the slope's two inks), the glazing a dark cut band (`glass`: how far toward the
 * key's ink) with its bars left as the roof's ink, the windows and door cut dark marks (the key's ink; the newest sheds'
 * machine light still glows in them, then goes). The key lines stay on every edge. Only where uAerial > 0 (chorus 1's
 * view from above, 94.9-103.9). `?wdshedprint=0` gives the landed picture.
 */
export const SHED_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdshedprint') === '0'),
  roof: 0.35,
  glass: 0.8,
};
export const AERIAL_PRINT = {
  on: !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('wdaerial') === '0'),
  /** the furrows in bare earth: lines per world unit, the ink's tone (x the earth) and share, a line's half weight (in
   *  furrow widths), how much it swells along its length, how far it wavers, the share the knife skips, a cut's length */
  furrow: { per: 4.2, tone: 0.6, amt: 0.85, weight: 0.1, swell: 0.6, waver: 0.22, skip: 0.22, len: 2.2 },
  /** the crop rows from above: extra ink on the rows (the locked view's stays as it is) and its tone (x the leaf) */
  rows: { amt: 0.5, tone: 0.66 },
  /** the dikes' key line: its width from..to (screen px; the locked view's is 1.6) and how often its weight changes */
  dike: { w: [2.3, 4.2], every: 0.45 },
  /** the paved lots by the works: the court's short cut marks (wd-view WORKS_PRINT.court) spread over them, this strong */
  lots: 0.75,
  /** the far band: where the wipe starts and ends (distance over the camera's height), how much of the far fields it
   *  takes into the paper, and the wipe's streak length (world units) */
  far: { from: 4.2, to: 9.5, amt: 0.8, reach: 70 },
  /** the sheds: the key's cap (screen px; 1.5 elsewhere), the shadow block's depth (world; 0.41 elsewhere), its slip
   *  off register (world x) and its ragged edge */
  shed: { key: 2.6, shade: 0.62, slip: 0.1, rag: 0.05 },
};
/** 0..1: the aerial print's share, one value for the ground and the sheds (View.update sets it from ViewParams.aerial) */
export const AERIAL_U = { value: 0 };
const af = (v: number) => v.toFixed(4);
/** the far band (0..1) at a fragment: needs `dist`, `vWorld` and the head's wdWipe */
export const AERIAL_FAR_GLSL = AERIAL_PRINT.on
  ? `smoothstep(0.0, 1.0, wdWipe(clamp((dist / max(cameraPosition.y, 1.0) - ${af(AERIAL_PRINT.far.from)}) / ${af(AERIAL_PRINT.far.to - AERIAL_PRINT.far.from)}, 0.0, 1.0), vec2(vWorld.x, -vWorld.z) / ${af(AERIAL_PRINT.far.reach)}, 31.0, 1.0)) * uAerial * ${af(AERIAL_PRINT.far.amt)}`
  : '0.0';

export const ESTATE = {
  /** one shed: width (three teeth), depth, wall height, tooth height */
  shed: { w: 2.5, d: 2.0, h: 0.82, tooth: 0.46, teeth: 3 },
  /** the grid: shed + lane */
  pitch: { x: 2.95, z: 2.55 },
  /** the first shed: on the plain left of the road, in front of the works' left wing */
  first: { x: -7.5, z: -61.0 },
  /** the plain the doubling may use (world x, z): leftward and forward first */
  plain: { x0: -210, x1: 40, z0: -235, z1: -29.6 },
  /** the stretch ch2 adds, up to the foot of the wire */
  nearZ: -3,
  /** how far a shed keeps off the road's edge, the forecourt, the halls, the shore */
  keep: { road: 1.5, shore: 2.2, hall: 1.2, pine: 1.6 },
};

/**
 * THE HEAT over the sheds (from where the heat passes wd-view TOKAMAK.shimmer, as over the fusion plants: "heat's the only wall"): a sheaf of
 * vermilion lines printed over one shed in `every` (by its place), `lift` above its roof, `lines` of them, `gap` apart, each `half` wide,
 * tapered, waved. They sway a little (`sway`). Too thin to cut at a distance, they go (`minPx`).
 */
export const ESTATE_HEAT = { every: 3, lines: 3, lift: 0.3, gap: 0.27, half: 0.86, narrow: 0.72, amp: 0.06, waves: 2.2, width: 0.03, sway: 0.06, minPx: 0.5 };

export const ESTATE_INK = {
  wall: '#B3AA98',
  wallFoot: '#8E8473',
  side: '#8A8071',
  slope: '#5F5E6A',
  slopeHi: '#74727C',
  glass: '#A9B6B4',
  glassBar: '#55606A',
  win: '#2F2E33',
  lit: '#3D7BFF',
  yard: '#B9AF99',
  yardShade: '#8F8674',
  key: '#26221D',
  far: '#A79F8E',
  heat: '#C8452A',
};

/**
 * The numbering of `order` (and so of `front`): the first shed is order 1; the block doubles at 2, 3 … `GEN.doublings` + 1;
 * the flood that takes the rest of the plain runs over `GEN.flood` more; ch2's stretch to the wire `GEN.near` more.
 */
export const GEN = { doublings: 11, flood: 6, near: 8 };
export const FRONT_DAY_END = GEN.doublings + 2;
export const FRONT_FLOOD_END = FRONT_DAY_END + GEN.flood;
export const FRONT_NEAR_END = FRONT_FLOOD_END + GEN.near;

type Mask = (x: number, z: number) => boolean;
export interface EstateCell {
  x: number;
  z: number;
  order: number;
}

/** every shed's place and order: a pure function of the mask (the same in every process) */
export function estateCells(free: Mask): EstateCell[] {
  const { pitch: P, plain: L, first: F } = ESTATE;
  const key = (i: number, j: number) => `${i},${j}`;
  const taken = new Map<string, number>();
  // the block: index rectangle [i0..i1] x [j0..j1] in pitches from the first shed (i grows to the left, j forward then back)
  let cols = 1;
  let rows = 1;
  let backRows = 0;
  taken.set(key(0, 0), 1);
  const maxForward = Math.floor((L.z1 - F.z) / P.z);
  for (let g = 1; g <= GEN.doublings; g++) {
    const order = g + 1;
    // copy along the shorter side, in world units, so the block stays a block (the first copy stands beside the first shed, not behind it)
    const growX = cols * P.x <= (rows + backRows) * P.z * 1.2;
    if (growX) {
      for (let i = 0; i < cols; i++) for (let j = -backRows; j < rows; j++) taken.set(key(cols + i, j), order);
      cols *= 2;
    } else {
      const n = rows + backRows;
      const forward = Math.min(n, Math.max(0, maxForward + 1 - rows));
      for (let j = 0; j < n; j++) {
        // forward while the causeway allows, the rest of the copy goes behind
        const toward = j < forward ? rows + j : -backRows - (j - forward) - 1;
        for (let i = 0; i < cols; i++) taken.set(key(i, toward), order);
      }
      rows += forward;
      backRows += n - forward;
    }
  }
  const out: EstateCell[] = [];
  const front0 = FRONT_DAY_END;
  // block centre (for the flood's distance)
  const cx = F.x - ((cols - 1) * P.x) / 2;
  const cz = F.z + ((rows - 1 - backRows) * P.z) / 2;
  const iMax = Math.ceil((F.x - L.x0) / P.x);
  const iMin = -Math.ceil((L.x1 - F.x) / P.x);
  const jMax = Math.floor((ESTATE.nearZ - F.z) / P.z);
  const jMin = -Math.ceil((F.z - L.z0) / P.z);
  let far = 1;
  for (let i = iMin; i <= iMax; i++) for (let j = jMin; j <= jMax; j++) far = Math.max(far, Math.hypot(F.x - i * P.x - cx, F.z + j * P.z - cz));
  for (let i = iMin; i <= iMax; i++) {
    for (let j = jMin; j <= jMax; j++) {
      const x = F.x - i * P.x;
      const z = F.z + j * P.z;
      if (!free(x, z)) continue;
      const got = taken.get(key(i, j));
      let order: number;
      if (got !== undefined) order = got;
      else if (z <= L.z1) {
        const d = Math.hypot((x - cx) / 1.4, z - cz) / (far / 1.2);
        order = front0 + Math.min(1, d * d * 0.4 + d * 0.6) * GEN.flood;
      } else {
        // ch2: row by row toward the wire, nearest the plain first, a hand's wobble in the front
        const u = (z - L.z1) / (ESTATE.nearZ - L.z1);
        order = FRONT_FLOOD_END + Math.min(1, u * 0.88 + 0.12 * (0.5 + 0.5 * Math.sin(x * 0.37 + z * 0.11))) * GEN.near;
      }
      out.push({ x, z, order });
    }
  }
  return out;
}

interface ShedShape {
  w: number;
  d: number;
  h: number;
  tooth: number;
  teeth: number;
}
/** a non-indexed shed: position, bary (a hidden edge keeps its component at 1), face id. `solid` drops the front wall and the yard:
 *  the body behind one of the works' flat halls (solidHall) */
function shedGeometry(S: ShedShape = ESTATE.shed, solid = false) {
  const pos: number[] = [];
  const bary: number[] = [];
  const face: number[] = [];
  const tri = (a: number[], b: number[], c: number[], f: number, hide: [boolean, boolean, boolean] = [false, false, false]) => {
    pos.push(...a, ...b, ...c);
    // component i is the distance from the edge opposite vertex i; hide[i] keeps it at 1
    const v = (i: number) => [hide[0] || i === 0 ? 1 : 0, hide[1] || i === 1 ? 1 : 0, hide[2] || i === 2 ? 1 : 0];
    bary.push(...v(0), ...v(1), ...v(2));
    face.push(f, f, f);
  };
  // a quad a-b-c-d (ccw seen from outside); the diagonal a-c is hidden
  const quad = (a: number[], b: number[], c: number[], d: number[], f: number) => {
    tri(a, b, c, f, [false, true, false]);
    tri(a, c, d, f, [false, false, true]);
  };
  const x0 = -S.w / 2;
  const x1 = S.w / 2;
  const zf = S.d / 2;
  const zb = -S.d / 2;
  const H = S.h;
  const top = H + S.tooth;
  const step = S.w / S.teeth;
  const lean = step * 0.14;
  // the front wall, without a line along its top where the teeth stand on it
  if (!solid) {
    tri([x0, 0, zf], [x1, 0, zf], [x1, H, zf], 0, [false, true, false]);
    tri([x0, 0, zf], [x1, H, zf], [x0, H, zf], 0, [true, false, true]);
  }
  // the back wall: seen only from behind, but a low view of the far rows can catch its shape
  tri([x1, 0, zb], [x0, 0, zb], [x0, H, zb], 1, [false, true, false]);
  tri([x1, 0, zb], [x0, H, zb], [x1, H, zb], 1, [true, false, true]);
  // the side walls
  quad([x1, 0, zf], [x1, 0, zb], [x1, H, zb], [x1, H, zf], 1);
  quad([x0, 0, zb], [x0, 0, zf], [x0, H, zf], [x0, H, zb], 1);
  for (let i = 0; i < S.teeth; i++) {
    const a = x0 + i * step;
    const b = x0 + (i + 1) * step;
    const c = b - lean;
    // the tooth's face on the gable, front and back
    if (!solid) tri([a, H, zf], [b, H, zf], [c, top, zf], 0, [false, false, true]);
    tri([b, H, zb], [a, H, zb], [c, top, zb], 1, [false, false, true]);
    // the long slope (slate) and the steep glazing
    quad([a, H, zf], [c, top, zf], [c, top, zb], [a, H, zb], 2);
    quad([c, top, zf], [b, H, zf], [b, H, zb], [c, top, zb], 3);
  }
  // the yard under the shed, as wide as the pitch: its own face id, no key lines except a faint lane
  const yx = ESTATE.pitch.x / 2;
  const yz = ESTATE.pitch.z / 2;
  const Y = 0.03;
  if (!solid) {
    tri([-yx, Y, yz], [yx, Y, yz], [yx, Y, -yz], 4, [true, true, true]);
    tri([-yx, Y, yz], [yx, Y, -yz], [-yx, Y, -yz], 4, [true, true, true]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  return g;
}

const VERT = /* glsl */ `
attribute vec3 aBary;
attribute float aFace;
attribute vec3 aAt;
uniform float uFront, uRiseH;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
varying float vWdAsp;
varying vec3 vBary;
varying float vFace;
varying float vAge;
varying float vRise;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  float k = clamp(uFront - aAt.z, 0.0, 1.0);
  // it rises out of the ground: quick, then settling (no overshoot: these are not toys)
  float rise = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
  vec3 p = position;
  vLocal = p;
  p.y *= rise;
  // an unborn shed's yard stays under the ground plane's print: pushed below it, not drawn
  if(k <= 0.0) p = vec3(0.0, -50.0, 0.0);
  vec4 w = modelMatrix * vec4(p.x + aAt.x, p.y, p.z + aAt.y, 1.0);
  vWorld = w.xyz;
  vUv = vec2(0.0);
  vBary = aBary;
  vFace = aFace;
  vAge = uFront - aAt.z;
  vRise = rise;
  vec4 clip = projectionMatrix * viewMatrix * w;
  vClip = clip;
  gl_Position = clip;
}`;

function frag(head: string) {
  const S = ESTATE.shed;
  return /* glsl */ `
uniform vec3 uWall, uWallFoot, uSide, uSlope, uSlopeHi, uGlass, uGlassBar, uWin, uLit, uYard, uYardShade, uKey, uFarTone;
uniform float uLitAmt, uAerial;
// SHED_PRINT: the sheds' flat inks from above (0 with ?wdshedprint=0, and wherever uAerial is 0)
#define uFlat (uAerial * ${SHED_PRINT.on ? '1.0' : '0.0'})
varying vec3 vBary;
varying float vFace;
varying float vAge;
varying float vRise;
${head}
float aaBox(vec2 q, vec2 h, vec2 fw){
  vec2 d = abs(q) - h;
  vec2 a = smoothstep(fw, -fw, d);
  return a.x * a.y;
}
void main(){
  vec2 px = wdDesignPx(vClip);
  vec3 sheet = wdSheet(px);
  vec3 paper = wdPaper(px);
  float dist = length(vWorld - cameraPosition);
  float far = smoothstep(30.0, 320.0, dist);
  // how many pixels a world unit covers here
  float wu = fwidth(vWorld.x) + fwidth(vWorld.z) * 0.5 + fwidth(vWorld.y) * 0.5 + 1e-5;
  float ppu = 1.0 / wu;
  // fresh ink on the newly born: machine light in their windows and glazing that settles over a step or two
  float age = max(0.0, vAge - 1.0);
  float lit = uLitAmt * exp(-age * 1.1);
  float face = floor(vFace + 0.5);
  vec3 col;
  if(face < 0.5){
    col = mix(uWallFoot, uWall, smoothstep(0.0, ${S.h.toFixed(3)} * 0.9, vLocal.y));
    vec3 flatWall = uWall;
    // clapboard, a finer block that goes with distance
    float bd = abs(fract(vLocal.y * 15.0) - 0.5);
    float bdw = fwidth(vLocal.y * 15.0);
    col = mix(col, uWallFoot, (1.0 - smoothstep(0.1, 0.1 + bdw * 1.4, bd)) * (1.0 - smoothstep(0.25, 0.55, bdw)) * 0.4);
    // a row of windows
    float n = 5.0;
    float cx = fract((vLocal.x / ${S.w.toFixed(3)} + 0.5) * n) - 0.5;
    float fwx = fwidth(vLocal.x) / ${S.w.toFixed(3)} * n;
    float fwy = fwidth(vLocal.y);
    float win = aaBox(vec2(cx, vLocal.y - ${(S.h * 0.5).toFixed(3)}), vec2(0.24, ${(S.h * 0.2).toFixed(3)}), vec2(fwx, fwy));
    win *= 1.0 - smoothstep(0.3, 0.8, fwx);
    // the middle bay is the door, not a window
    float notDoor = step(${(S.w / 10).toFixed(3)}, abs(vLocal.x));
    win *= notDoor;
    // their stone sills
    float sill = aaBox(vec2(cx, vLocal.y - ${(S.h * 0.27).toFixed(3)}), vec2(0.3, 0.012), vec2(fwx, fwy)) * notDoor;
    col = mix(col, uSide, sill * (1.0 - smoothstep(0.2, 0.5, fwx)) * 0.9);
    col = mix(col, mix(uWin, uLit, lit), win * 0.92);
    // the door
    float door = aaBox(vec2(vLocal.x, vLocal.y - ${(S.h * 0.3).toFixed(3)}), vec2(0.17, ${(S.h * 0.3).toFixed(3)}), vec2(fwidth(vLocal.x), fwy));
    col = mix(col, mix(uWin, uLit, lit * 0.7), door * 0.92 * (1.0 - smoothstep(0.3, 0.8, fwx)));
    // SHED_PRINT: one wall ink; windows and door as cut dark marks (the newest sheds' light still in them)
    vec3 mark = mix(uKey, uLit, lit);
    vec3 printed = mix(flatWall, mark, max(win, door * (1.0 - smoothstep(0.3, 0.8, fwx))) * 0.95);
    col = mix(col, printed, uFlat);
  } else if(face < 1.5){
    col = uSide;
  } else if(face < 2.5){
    // the slate slope, its courses wiped paler toward the ridge
    float up = clamp((vLocal.y - ${S.h.toFixed(3)}) / ${S.tooth.toFixed(3)}, 0.0, 1.0);
    col = mix(uSlope, uSlopeHi, up);
    float ribs = abs(fract(vLocal.z * 3.4) - 0.5);
    float rfw = fwidth(vLocal.z * 3.4);
    float rib = (1.0 - smoothstep(0.06, 0.06 + rfw * 1.5, ribs)) * (1.0 - smoothstep(0.25, 0.6, rfw));
    col = mix(col, uSlope * 0.72, rib * 0.5);
    col = mix(col, mix(uSlope, uSlopeHi, ${SHED_PRINT.roof.toFixed(3)}), uFlat);
  } else if(face < 3.5){
    // the glazing: panes between bars, light on the fresh ones
    float bars = abs(fract(vLocal.z * 2.6) - 0.5);
    float bfw = fwidth(vLocal.z * 2.6);
    float bar = (1.0 - smoothstep(0.07, 0.07 + bfw * 1.5, bars)) * (1.0 - smoothstep(0.25, 0.6, bfw));
    col = mix(mix(uGlass, uLit, lit), uGlassBar, bar * 0.8);
    col = mix(col, mix(mix(mix(uSlope, uSlopeHi, ${SHED_PRINT.roof.toFixed(3)}), uKey, ${SHED_PRINT.glass.toFixed(3)}), mix(uSlope, uSlopeHi, ${SHED_PRINT.roof.toFixed(3)}), bar), uFlat);
  } else {
    // the yard: packed earth, the shed's flat shadow toward the camera (the sun stands behind the works)
    float z = vLocal.z - ${(S.d / 2).toFixed(3)};
    // (AERIAL_PRINT.shed: from above the shadow is a second block, deeper, slipped off register, its edge cut by hand)
    float shD = 0.41 + ${af(AERIAL_PRINT.shed.shade - 0.41)} * uAerial + (wdNoise(vWorld.xz * 5.0) - 0.5) * ${af(AERIAL_PRINT.shed.rag)} * uAerial;
    float sh = smoothstep(shD + 0.01, shD - 0.01, z) * smoothstep(-0.02, 0.0, z) * step(abs(vLocal.x + 0.05 + ${af(AERIAL_PRINT.shed.slip)} * uAerial), ${(S.w / 2 + 0.12).toFixed(3)});
    col = mix(uYard, uYardShade, sh * 0.9);
  }
  // the block's grain, the far fade (the ground's own haze)
  float g = wdGrain(vWorld.xz * vec2(0.14, 0.09), 1.0, 0.0);
  col = mix(col, uFarTone, smoothstep(0.28, 0.75, far) * 0.75);
  col = mix(col, uPaperCol, far * 0.3);
  // AERIAL_PRINT.far: the far sheds go into the paper with the fields under them
  float aFar = ${AERIAL_FAR_GLSL};
  col = mix(col, mix(uFarTone, uPaperCol, 0.6), aFar);
  col = wdLay(sheet, col, wdTake(px, paper, g, 0.72));
  vec3 outc = face < 0.5 || face > 2.5 ? mix(wdFinish(col, sheet, px, 11.0), wdFinishH(col, sheet, px, 11.0, 0.2), lit) : wdFinish(col, sheet, px, 11.0);
  // the key: every real edge, constant on screen, thinning with distance; gone when a shed is a few pixels
  vec3 fw = fwidth(vBary) + 1e-5;
  vec3 ed = vBary / fw;
  float d = min(min(ed.x, ed.y), ed.z);
  float lw = clamp(0.042 * ppu, 0.0, 1.5 + ${af(AERIAL_PRINT.shed.key - 1.5)} * uAerial);
  float line = (1.0 - smoothstep(lw - 0.5, lw + 0.5, d)) * smoothstep(0.25, 0.7, lw) * step(0.001, uKeyPass);
  if(face > 3.5) line = 0.0;
  outc = mix(outc, mix(uKey, vec3(0.2, 0.18, 0.16), uInkOver), line * (1.0 - far * 0.5) * (1.0 - aFar * 0.7));
  gl_FragColor = vec4(wdToHDR(outc), 1.0);
}`;
}

const HEAT_VERT = /* glsl */ `
attribute vec3 aAt;
attribute float aV;
uniform float uFront, uTime, uTop;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec4 vClip;
varying vec2 vUv;
varying float vWdAsp;
varying float vV;
void main(){
  vWdAsp = projectionMatrix[1][1] / projectionMatrix[0][0];
  float k = clamp(uFront - aAt.z, 0.0, 1.0);
  vec3 p = position;
  float ph = aAt.x * 0.73 + aAt.y * 0.41;
  p.x += sin(uTime * 0.7 + ph + p.y * 2.0) * ${ESTATE_HEAT.sway.toFixed(3)};
  p.y += uTop;
  vLocal = p;
  if(k < 1.0) p = vec3(0.0, -50.0, 0.0);
  vec4 w = modelMatrix * vec4(p.x + aAt.x, p.y, p.z + aAt.y, 1.0);
  vWorld = w.xyz;
  vUv = vec2(0.0);
  vV = aV;
  vec4 clip = projectionMatrix * viewMatrix * w;
  vClip = clip;
  gl_Position = clip;
}`;

function heatFrag(head: string) {
  return /* glsl */ `
uniform vec3 uLine;
uniform float uHeatA;
varying float vV;
${head}
void main(){
  vec2 px = wdDesignPx(vClip);
  float wu = fwidth(vWorld.x) + fwidth(vWorld.y) + 1e-5;
  // how wide this line is on screen, in pixels
  float wpx = ${ESTATE_HEAT.width.toFixed(3)} * 2.0 / wu;
  float show = smoothstep(${ESTATE_HEAT.minPx.toFixed(2)} * 0.5, ${ESTATE_HEAT.minPx.toFixed(2)}, wpx);
  float fw = fwidth(vV) * 1.2 + 1e-4;
  float a = (1.0 - smoothstep(1.0 - fw, 1.0, abs(vV))) * show * uHeatA * (1.0 - uInkOver);
  if(a < 0.004) discard;
  vec3 paper = wdPaper(px);
  float g = wdGrain(vWorld.xy * vec2(1.4, 0.8), 1.0, 0.0);
  vec3 col = uLine * (0.94 + 0.06 * g + paper.x * 0.03);
  gl_FragColor = vec4(wdToHDR(col), a);
}`;
}

/** one sheaf of heat lines, in the plane z = 0, y from 0 up */
function heatGeometry() {
  const H = ESTATE_HEAT;
  const pos: number[] = [];
  const v: number[] = [];
  const idx: number[] = [];
  const N = 16;
  for (let l = 0; l < H.lines; l++) {
    const half = H.half * Math.pow(H.narrow, l);
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = (u * 2 - 1) * half;
      const y = H.lift + l * H.gap + Math.sin(u * Math.PI * 2 * H.waves + l * 1.7) * H.amp;
      const w = H.width * Math.pow(Math.sin(u * Math.PI), 0.5);
      pos.push(x, y + w, 0, x, y - w, 0);
      v.push(1, -1);
      if (i < N) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 1));
  g.setIndex(idx);
  return g;
}

export class Estate {
  readonly mesh: THREE.InstancedMesh;
  readonly material: THREE.ShaderMaterial;
  readonly heatMesh: THREE.InstancedMesh;
  readonly heatMaterial: THREE.ShaderMaterial;
  readonly cells: EstateCell[];
  constructor(common: Record<string, THREE.IUniform>, heatCommon: Record<string, THREE.IUniform>, head: string, free: Mask) {
    this.cells = estateCells(free);
    const I = ESTATE_INK;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: frag(head),
      uniforms: {
        ...common,
        uFront: { value: 0 },
        uLitAmt: { value: 1 },
        uWall: { value: disp(I.wall) },
        uWallFoot: { value: disp(I.wallFoot) },
        uSide: { value: disp(I.side) },
        uSlope: { value: disp(I.slope) },
        uSlopeHi: { value: disp(I.slopeHi) },
        uGlass: { value: disp(I.glass) },
        uGlassBar: { value: disp(I.glassBar) },
        uWin: { value: disp(I.win) },
        uLit: { value: disp(I.lit) },
        uYard: { value: disp(I.yard) },
        uYardShade: { value: disp(I.yardShade) },
        uKey: { value: disp(I.key) },
        uFarTone: { value: disp(I.far) },
        uAerial: AERIAL_U,
      },
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      extensions: { derivatives: true } as never,
    });
    const g = shedGeometry();
    const inst = new Float32Array(this.cells.length * 3);
    this.cells.forEach((c, i) => {
      inst[i * 3] = c.x;
      inst[i * 3 + 1] = c.z;
      inst[i * 3 + 2] = c.order;
    });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(inst, 3));
    this.mesh = new THREE.InstancedMesh(g, this.material, this.cells.length);
    this.mesh.frustumCulled = false;
    // the heat lines over one shed in `every`
    const hot = this.cells.filter((c) => {
      const h = Math.abs(Math.sin(c.x * 12.9898 + c.z * 78.233) * 43758.5453) % 1;
      return h < 1 / ESTATE_HEAT.every;
    });
    const hg = heatGeometry();
    const hi = new Float32Array(hot.length * 3);
    hot.forEach((c, i) => {
      hi[i * 3] = c.x;
      hi[i * 3 + 1] = c.z;
      hi[i * 3 + 2] = c.order;
    });
    hg.setAttribute('aAt', new THREE.InstancedBufferAttribute(hi, 3));
    this.heatMaterial = new THREE.ShaderMaterial({
      vertexShader: HEAT_VERT,
      fragmentShader: heatFrag(head),
      uniforms: {
        ...heatCommon,
        uFront: { value: 0 },
        uTop: { value: ESTATE.shed.h + ESTATE.shed.tooth },
        uHeatA: { value: 0 },
        uLine: { value: disp(ESTATE_INK.heat) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      extensions: { derivatives: true } as never,
    });
    this.heatMesh = new THREE.InstancedMesh(hg, this.heatMaterial, hot.length);
    this.heatMesh.frustumCulled = false;
    this.heatMesh.renderOrder = 2;
  }
  /** a solid body behind one of the works' flat halls, width w, height h, its teeth as the hall's: so a hall seen from above has a
   *  roof. Add it to the hall's group: its corner is the group's origin, the hall's front at z = 0. */
  solidHall(w: number, h: number, tooth: number, d: number) {
    const g = shedGeometry({ w, d, h, tooth, teeth: 3 }, true);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array([w / 2, -d / 2 - 0.02, -1000]), 3));
    const m = new THREE.InstancedMesh(g, this.material, 1);
    m.frustumCulled = false;
    return m;
  }
  /** front: 0 = none; see GEN. lit: 0..1 machine light in the newest sheds (only while the estate is growing). heat: 0..1 the heat lines printed */
  update(front: number, lit = 0, heat = 0) {
    this.material.uniforms.uFront.value = front;
    this.material.uniforms.uLitAmt.value = lit;
    this.mesh.visible = front > 0;
    this.heatMaterial.uniforms.uFront.value = front;
    this.heatMaterial.uniforms.uHeatA.value = heat;
    this.heatMesh.visible = front > 0 && heat > 0.002;
  }
}
