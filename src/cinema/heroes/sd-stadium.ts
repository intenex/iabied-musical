import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Cinema } from '../cinema.ts';
import { SD } from '../songs/shut/palette.ts';
import { NOISE } from '../glsl/common.glsl.ts';
import {
  BOWL,
  TRACK,
  FIELD,
  SEATS,
  SECTIONS,
  TUNNELS,
  pathPoint,
  bowlPoint,
  seatIndex,
  seatFrame,
  treadD,
  treadY,
  perimeter,
} from './sd-stadium-map.ts';
import {
  PYLONS,
  PYLON,
  PYLON_COUNT,
  BANKS,
  LAMPS_PER_BANK,
  WARM_BANKS,
  LAMP,
  SDL_U,
  setPool,
  setExtraLights,
  poolLens,
  NIGHT_TINT,
  LIGHT_SHAPE,
  SDL_GLSL,
  SKY_HALO,
  BOARD_SPILL,
  resolveBank,
  type BankState,
} from './sd-stadium-light.ts';

import { buildAisles, buildVoms, buildRails, buildBanners, buildFacade, buildLadders, buildGates, aisleMaskTexture, visibility } from './sd-stadium-parts.ts';
import { FAR_FOLK } from './sd-cards-glsl.ts';

export * from './sd-stadium-map.ts';
export * from './sd-stadium-light.ts';
export { seatVisibility, solidAt, visibility } from './sd-stadium-parts.ts';

/**
 * THE STADIUM (No. 18 "Shut It Down"; builder A owns it, every section stands in it). A grand old two-tier concrete
 * bowl at night at real scale (metres, y up), 100,000 seats in 100 equal sections, round an athletics track and a
 * dark grass pitch, under four floodlight pylons, with the city's glow beyond the rim and the hand-operated
 * scoreboard's mount at the north end. Every piece is a pure function of what you pass to pose() (frames render out
 * of order). THE SEAT MAP (SEATS, seatIndex, seatFrame, bowlPoint, SECTIONS, AISLES, TUNNELS …) is in
 * sd-stadium-map.ts; the floodlights' banks, their strike/kill curves and the shared light (SDL_U / SDL_GLSL) in
 * sd-stadium-light.ts; both are re-exported here, so import everything from this file.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { Stadium, VIEWS, boardFrame, SEATS, seatFrame, bowlPoint, bankOn, bankOff } from '../../../heroes/sd-stadium.ts';
 *
 *   setup:   const st = await Stadium.get(ctx.cin);         // ONE stadium per film, shared by every section
 *   update:  st.attach(ctx.group);                          // (moves it into the section on screen; cheap)
 *            ctx.cin.shot(view.pos, view.target, {...});
 *            st.pose(ctx.cin, sub.t, {
 *              banks?: (pylon, bank) => BankState,           // each bank's state (default: all on). 0 = off, 1 = on;
 *                                                            //   bankOn/bankOff/bankLevel give strikes and kills
 *              haze?: 1,      // the haze in the bowl (fog and beams)        beams?: 1  // the beams' brightness
 *              sky?: 1,       // the sky and the city's glow                 city?: 1   // the city's windows
 *              near?: 0.2,    // camera near plane (far is 6000): pass 0.03 for hands-and-cards close-ups
 *            });
 *            (then setExtraLights([...]) for torches and work lamps: sd-stadium-light.ts)
 *
 *   st.root                      the whole stadium (THREE.Group)
 *   st.seats                     the 100,000 seat pans (InstancedMesh, seat i = SEATS index i; B hides it under the
 *                                fans if it likes: st.seats.visible = false)
 *   st.level(p, b)               the bank's resolved level after pose() (0..1)
 *   st.flood                     the overall flood level after pose() (0..1, mean of the banks)
 *   boardFrame                   THE SCOREBOARD's mount (for C): { position, quaternion, matrix }: origin = the bottom
 *                                centre of the board's FACE, +x right as seen from the field, +y up, +z out of the
 *                                face toward the field centre. The face is 30 m wide; it stands over the north rim.
 *   VIEWS.opposite({ u, v, portrait, fov, from })    the money shot: a long lens from the opposite stand at (u, v)
 *   VIEWS.aerial({ height, tilt, yaw, target, portrait })   high over the bowl (tilt 90 = straight down)
 *   VIEWS.pylon(p, { target, portrait })              from pylon p's service platform, under its lamps
 *   VIEWS.pitchside(u, { v, portrait, back })         on the track in front of the stand at u, looking up at it
 *   VIEWS.rowLevel(sec, row, { portrait })            along a row at seated eye height, from its aisle end
 *   VIEWS.seatPOV(sec, row, seat, { portrait, look }) a fan's eye in that seat, looking across the field
 *   VIEWS.board({ portrait, from })                   up at the scoreboard from the field
 *     each → { pos, target, fov, focus, near } (world; plain values, so you can ease between them)
 */

const lin = (hex: string) => new THREE.Color(hex);
/** the haze in each bank's beam (pose's `beams` multiplies it) */
const BEAM_DENS = 0.026;
/** the bowl's haze (exponential fog per metre, × pose's `haze`): the far stand softens a little, never milky */
const FOG_DENS = 0.0011;

// ---------------------------------------------------------------- the scoreboard's mount
const BOARD_POS = new THREE.Vector3(0, 46.5, -(BOWL.halfStraight + BOWL.r0 + BOWL.rim.d) + 4.2);
// the board's spill on the tiers under it sits at the board (BOARD_SPILL in sd-stadium-light.ts)
SDL_U.sdlSpill.value.set(BOARD_POS.x, BOARD_POS.y + BOARD_SPILL.up, BOARD_POS.z + BOARD_SPILL.out, 1);
export const boardFrame = {
  position: BOARD_POS.clone(),
  quaternion: new THREE.Quaternion(),
  matrix: new THREE.Matrix4().makeTranslation(BOARD_POS.x, BOARD_POS.y, BOARD_POS.z),
  /** the face's size as C builds it (m) */
  width: 30,
  height: 14.6,
};

// ---------------------------------------------------------------- views
export interface View {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  focus: number;
  near: number;
}
const view = (pos: THREE.Vector3, target: THREE.Vector3, fov: number, near = 0.2): View => ({ pos, target, fov, focus: pos.distanceTo(target), near });

export const VIEWS = {
  /** the money shot: from the opposite stand (u + 0.5, v `from.v`, a camera platform 1.6 m over the seats) at (u, v) */
  opposite(o: { u?: number; v?: number; portrait?: boolean; fov?: number; from?: { u?: number; v?: number; lift?: number } } = {}): View {
    const u = o.u ?? 0.25;
    const target = bowlPoint(u, o.v ?? 0.46, 0.8);
    const pos = bowlPoint(o.from?.u ?? u + 0.5, o.from?.v ?? 0.36, o.from?.lift ?? 2.2);
    return view(pos, target, o.fov ?? (o.portrait ? 30 : 21), 0.5);
  },
  /** high over the bowl: `height` m above `target`, looking down at `tilt` degrees, facing `yaw` (0 = north) */
  aerial(o: { height?: number; tilt?: number; yaw?: number; target?: THREE.Vector3Like; portrait?: boolean; fov?: number } = {}): View {
    const tilt = THREE.MathUtils.degToRad(Math.min(89.6, o.tilt ?? 52));
    const yaw = THREE.MathUtils.degToRad(o.yaw ?? 0);
    const tg = new THREE.Vector3(o.target?.x ?? 0, o.target?.y ?? 6, o.target?.z ?? 0);
    const h = o.height ?? 360;
    const dist = h / Math.sin(tilt);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(tilt), -Math.sin(tilt), -Math.cos(yaw) * Math.cos(tilt));
    return view(tg.clone().addScaledVector(dir, -dist), tg, o.fov ?? (o.portrait ? 62 : 44), 1);
  },
  /** from pylon p's service platform (just under the lamp head, on the bowl side) */
  pylon(p: number, o: { target?: THREE.Vector3Like; portrait?: boolean; fov?: number } = {}): View {
    const P = PYLONS[((p % 4) + 4) % 4];
    const inward = new THREE.Vector3(-P.head.x, 0, -P.head.z).normalize();
    const pos = P.head.clone().addScaledVector(inward, 3.2).add(new THREE.Vector3(0, -7.2, 0));
    const tg = new THREE.Vector3(o.target?.x ?? -P.head.x * 0.25, o.target?.y ?? 12, o.target?.z ?? -P.head.z * 0.25);
    return view(pos, tg, o.fov ?? (o.portrait ? 64 : 48), 0.5);
  },
  /** on the track in front of the stand at u, a camera 1.5 m up, looking up the stand at v */
  pitchside(u: number, o: { v?: number; portrait?: boolean; fov?: number; back?: number } = {}): View {
    const p = pathPoint(u, -(o.back ?? 7));
    const pos = new THREE.Vector3(p.x, 1.5, p.z);
    return view(pos, bowlPoint(u, o.v ?? 0.42), o.fov ?? (o.portrait ? 64 : 46), 0.2);
  },
  /** along a row (0-based col 0 end) at seated eye height, looking clockwise along it and a little at the field */
  rowLevel(sec: number, row: number, o: { portrait?: boolean; fov?: number; toward?: number } = {}): View {
    const a = seatFrame(seatIndex(sec, row, 1));
    const b = seatFrame(seatIndex(sec, row, 40));
    const along = b.pos.clone().sub(a.pos).normalize();
    const pos = a.eye.clone().addScaledVector(along, -1.0).addScaledVector(a.facing, 0.25).add(new THREE.Vector3(0, 0.15, 0));
    const tg = pos.clone().addScaledVector(along, 10).addScaledVector(a.facing, o.toward ?? 2.5).add(new THREE.Vector3(0, -0.6, 0));
    return view(pos, tg, o.fov ?? (o.portrait ? 60 : 42), 0.03);
  },
  /** a seated fan's eye in that seat, looking across the field (look: the far point; default the opposite stand) */
  seatPOV(sec: number, row: number, seat: number, o: { portrait?: boolean; fov?: number; look?: THREE.Vector3Like } = {}): View {
    const f = seatFrame(seatIndex(sec, row, seat));
    const tg = o.look ? new THREE.Vector3(o.look.x, o.look.y, o.look.z) : bowlPoint(f.u + 0.5, 0.35);
    return view(f.eye.clone(), tg, o.fov ?? (o.portrait ? 62 : 46), 0.03);
  },
  /** up at the scoreboard's face from the field (from: a world point; default the pitch, 70 m south of the board) */
  board(o: { portrait?: boolean; fov?: number; from?: THREE.Vector3Like } = {}): View {
    const tg = BOARD_POS.clone().add(new THREE.Vector3(0, boardFrame.height * 0.5, 0));
    const pos = o.from ? new THREE.Vector3(o.from.x, o.from.y, o.from.z) : new THREE.Vector3(0, 2.2, BOARD_POS.z + 95);
    return view(pos, tg, o.fov ?? (o.portrait ? 44 : 30), 0.5);
  },
};

// ---------------------------------------------------------------- geometry helpers
/** u samples round the bowl: dense in the curved ends, sparse on the straights */
function uSamples(endSteps = 90, straightSteps = 8): number[] {
  const P0 = perimeter(0);
  const q = ((Math.PI / 2) * BOWL.r0) / P0;
  const st = (2 * BOWL.halfStraight) / P0;
  const cuts = [0, q, q + st, 3 * q + st, 3 * q + 2 * st, 1];
  const steps = [endSteps, straightSteps, endSteps * 2, straightSteps, endSteps];
  const us: number[] = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < steps[j]; i++) us.push(cuts[j] + ((cuts[j + 1] - cuts[j]) * i) / steps[j]);
  us.push(1);
  return us;
}

interface ProfPt {
  d: number;
  y: number;
  /** the kind of the segment that STARTS here */
  k: number;
}
/** surface kinds (aKind in the concrete shader) */
const K = { tread: 0, riser: 1, wall: 2, floor: 3, soffit: 4, fascia: 5, top: 6, outside: 7 };

/** extrude a cross-section profile (d, y) round the bowl; each segment flat-shaded; the lit side is to the left of
 *  the direction of travel in (d, y) (i.e. travel up/outward for the field-facing side) */
function extrude(prof: ProfPt[], us: number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const ud: number[] = [];
  const kind: number[] = [];
  const vis: number[] = [];
  const idx: number[] = [];
  const pts = us.map((u) => prof.map((p) => pathPoint(u, p.d)));
  const v4 = [1, 1, 1, 1];
  const vp = new THREE.Vector3();
  /** the bowl's own shadow at a vertex (only under the upper tier's overhang can the bowl shade itself) */
  const shade = (x: number, y: number, z: number, d: number, nx: number, ny: number, nz: number) => {
    if (d > 30 && d < BOWL.backWall.d + 0.5 && y < BOWL.fascia.y0 + 1) {
      visibility(vp.set(x + nx * 0.06, y + ny * 0.06, z + nz * 0.06), v4);
      vis.push(...v4);
    } else vis.push(1, 1, 1, 1);
  };
  let base = 0;
  for (let j = 0; j < prof.length - 1; j++) {
    const a = prof[j];
    const b = prof[j + 1];
    const dd = b.d - a.d;
    const dy = b.y - a.y;
    const l = Math.hypot(dd, dy) || 1;
    const nd = -dy / l;
    const ny = dd / l;
    for (let i = 0; i < us.length; i++) {
      const pa = pts[i][j];
      const pb = pts[i][j + 1];
      pos.push(pa.x, a.y, pa.z, pb.x, b.y, pb.z);
      const nx = nd * pa.nx;
      const nz = nd * pa.nz;
      nor.push(nx, ny, nz, nx, ny, nz);
      shade(pa.x, a.y, pa.z, a.d, nx, ny, nz);
      shade(pb.x, b.y, pb.z, b.d, nx, ny, nz);
      ud.push(us[i], a.d, us[i], b.d);
      kind.push(a.k, a.k);
      if (i < us.length - 1) {
        const v0 = base + i * 2;
        // (i, a) (i, b) (i+1, a) (i+1, b): winding so the lit side faces the normal
        idx.push(v0, v0 + 2, v0 + 1, v0 + 1, v0 + 2, v0 + 3);
      }
    }
    base += us.length * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aUD', new THREE.Float32BufferAttribute(ud, 2));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  g.setAttribute('aVis', new THREE.Float32BufferAttribute(vis, 4));
  g.setIndex(idx);
  return g;
}

/** the lower tier's section: field → front wall → band 0 → promenade → band 1 → its back wall */
function lowerProfile(): ProfPt[] {
  const [A, B] = BOWL.bands;
  const P: ProfPt[] = [];
  P.push({ d: 0, y: -0.2, k: K.wall }, { d: 0, y: BOWL.frontWall.y, k: K.top }, { d: BOWL.frontWall.d, y: BOWL.frontWall.y, k: K.floor });
  const band = (b: typeof A) => {
    for (let r = 0; r < BOWL.rows; r++) {
      const d = treadD(b, r);
      const y = treadY(b, r);
      P.push({ d, y: r === 0 ? P[P.length - 1].y : y - b.riser, k: K.riser }, { d, y, k: K.tread });
    }
  };
  P.push({ d: A.dF, y: BOWL.frontWall.y, k: K.riser });
  P.pop();
  band(A);
  const endA = treadD(A, BOWL.rows);
  P.push({ d: endA, y: treadY(A, BOWL.rows - 1), k: K.riser });
  P.push({ d: endA, y: BOWL.promenade.y, k: K.floor });
  P.push({ d: B.dF, y: BOWL.promenade.y, k: K.wall });
  band(B);
  const endB = treadD(B, BOWL.rows);
  P.push({ d: endB, y: treadY(B, BOWL.rows - 1), k: K.floor });
  P.push({ d: BOWL.backWall.d, y: treadY(B, BOWL.rows - 1), k: K.wall });
  P.push({ d: BOWL.backWall.d, y: BOWL.fascia.y0 + 6, k: K.wall });
  return P;
}
/** the upper tier: its soffit (underside), the fascia, the walkway, band 2, the rim, the outside wall */
function upperProfile(): ProfPt[] {
  const C = BOWL.bands[2];
  const F = BOWL.fascia;
  const P: ProfPt[] = [];
  const endC = treadD(C, BOWL.rows);
  const yTop = treadY(C, BOWL.rows - 1);
  // the soffit, travelled from the back down to the fascia so its lit side faces down
  P.push({ d: BOWL.rim.d + 0.6, y: yTop - 7.5, k: K.soffit });
  P.push({ d: F.d + 0.4, y: F.y0, k: K.wall });
  P.push({ d: F.d, y: F.y0, k: K.fascia });
  P.push({ d: F.d, y: F.y1, k: K.top });
  P.push({ d: F.d + F.walk * 0.25, y: F.y1, k: K.floor });
  P.push({ d: C.dF, y: F.y1, k: K.riser });
  for (let r = 0; r < BOWL.rows; r++) {
    const d = treadD(C, r);
    const y = treadY(C, r);
    if (r > 0) P.push({ d, y: y - C.riser, k: K.riser });
    P.push({ d, y, k: K.tread });
  }
  P.push({ d: endC, y: yTop, k: K.floor });
  P.push({ d: BOWL.rim.d, y: yTop, k: K.wall });
  P.push({ d: BOWL.rim.d, y: BOWL.rim.y, k: K.top });
  P.push({ d: BOWL.rim.d + 0.6, y: BOWL.rim.y, k: K.outside });
  // the outer wall travels down to the ground, so its lit side faces outward
  P.push({ d: BOWL.rim.d + 0.6, y: 0, k: K.outside });
  return P;
}

// ---------------------------------------------------------------- shaders
const CONCRETE_VERT = /* glsl */ `
  attribute vec2 aUD; attribute float aKind; attribute vec4 aVis;
  varying vec3 vW; varying vec3 vN; varying vec2 vUD; varying float vKind; varying vec4 vVis;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUD = aUD; vKind = aKind; vVis = aVis;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CONCRETE_FRAG = /* glsl */ `
  ${NOISE}
  ${SDL_GLSL}
  uniform vec3 uConcrete, uDark, uSeatPaint, uNosing;
  uniform float uWet, uUpper;
  uniform sampler2D uAisle;
  uniform vec4 uBandA, uBandB, uBandC;   // per band: dF, tread, d end, unused
  varying vec3 vW; varying vec3 vN; varying vec2 vUD; varying float vKind; varying vec4 vVis;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    int kind = int(vKind + 0.5);
    // weathered concrete: cast-in-place board marks, stains, rain streaks on the vertical faces
    float big = fbm3(vW * 0.035);
    float mid = vnoise(vW * 0.6);
    float fine = vnoise(vW * 7.0);
    vec3 alb = uConcrete * (0.62 + 0.42 * big + 0.12 * mid + 0.06 * fine);
    if (abs(n.y) < 0.5) {
      // rain streaks run down the risers and walls
      float streak = vnoise(vec3(vW.x * 1.7 + vW.z * 1.7, vW.y * 0.12, 0.0));
      alb *= 0.82 + 0.25 * streak;
    }
    if (kind == 4) alb = uDark * (0.8 + 0.4 * big);            // the soffit: dark, sooted
    if (kind == 7) alb *= 0.75;                                  // the outside wall
    // wet patches on the treads and floors (it rained): darker, and mirror-glossy
    float wet = 0.0;
    if (n.y > 0.8) {
      float w = fbm3(vec3(vW.xz * 0.045, 3.1) + vec3(0.0, 0.0, big));
      wet = smoothstep(0.52, 0.62, w) * uWet;
      // water pools at the back of each tread (against the riser)
      alb *= 1.0 - 0.45 * wet;
    }
    // the aisles: a yellow nosing painted along every step's front edge (treads and the riser's lip)
    if (kind == 0 || kind == 1) {
      float d = vUD.y;
      vec4 B = uUpper > 0.5 ? uBandC : (d < uBandB.x - 0.5 ? uBandA : uBandB);
      float ch = uUpper > 0.5 ? 2.0 : (d < uBandB.x - 0.5 ? 0.0 : 1.0);
      vec4 m = texture2D(uAisle, vec2(vUD.x, 0.5));
      float inAisle = ch < 0.5 ? m.r : ch < 1.5 ? m.g : m.b;
      float f = fract((d - B.x) / B.y);
      // the tread's front 6 cm, or the riser's top 6 cm (its lip)
      float edge = kind == 0 ? step(f, 0.075) : step(B.w - 0.06, mod(vW.y - B.z, B.w));
      alb = mix(alb, uNosing * (0.75 + 0.35 * vnoise(vW * 4.0)), clamp(inAisle * edge, 0.0, 1.0) * 0.92);
      // (FAR_FOLK, sd-cards-glsl.ts) the tread between two rows of seated people is in their shade, away from the lens
      if (kind == 0) alb *= mix(1.0, ${FAR_FOLK.on ? FAR_FOLK.tread.toFixed(3) : '1.0'}, (1.0 - clamp(inAisle, 0.0, 1.0)) * smoothstep(${FAR_FOLK.treadFrom.toFixed(1)}, ${FAR_FOLK.treadTo.toFixed(1)}, length(cameraPosition - vW)));
    }
    vec3 dif, spec;
    sdlShadeV(vW, n, v, mix(8.0, 900.0, wet), vVis, dif, spec);
    // the outside wall: washed from its foot by the concourse's lamps (warm, fading up the wall, in pools)
    if (kind == 7) dif += vec3(1.0, 0.7, 0.42) * 0.55 * exp(-vW.y / 9.0) * (0.55 + 0.45 * sin(atan(vW.z, vW.x) * 70.0));
    vec3 col = alb / 3.14159 * dif + spec * mix(0.015, 0.5, wet);
    col = sdlFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

const FIELD_FRAG = /* glsl */ `
  ${NOISE}
  ${SDL_GLSL}
  uniform vec3 uGrass, uGrass2, uTrack, uLine, uApron;
  uniform float uHL, uR0, uTHL, uTIn, uTOut, uLane, uPHL, uPHW, uWet, uGlint;
  varying vec3 vW;
  float lineAA(float d, float w){ float fw = fwidth(d) * 1.2; return 1.0 - smoothstep(w - fw, w + fw, abs(d)); }
  void main(){
    vec2 p = vW.xz;
    vec3 n = vec3(0.0, 1.0, 0.0);
    vec3 v = normalize(cameraPosition - vW);
    // the track's distance from its centre line (half circles round (0, ±uTHL))
    float az = abs(p.y);
    float td = az <= uTHL ? abs(p.x) : length(vec2(p.x, az - uTHL));
    // the bowl's front wall distance
    float bd = az <= uHL ? abs(p.x) - uR0 : length(vec2(p.x, az - uHL)) - uR0;
    vec3 alb; float shin = 6.0; float specK = 0.01;
#ifdef GLINT
    float cap = 1e6;
#endif
    float big = fbm3(vec3(p * 0.05, 1.0));
    if (td < uTIn) {
      // grass, mown in stripes across the pitch
      float stripe = step(0.5, fract(p.y / 9.0));
      alb = mix(uGrass, uGrass2, stripe) * (0.8 + 0.3 * big + 0.12 * vnoise(vec3(p * 2.3, 0.0)));
      // the pitch's lines
      float L = 0.0; float w = 0.06;
      vec2 a = abs(p);
      L += lineAA(a.x - uPHW, w) * step(a.y, uPHL + w);
      L += lineAA(a.y - uPHL, w) * step(a.x, uPHW + w);
      L += lineAA(p.y, w) * step(a.x, uPHW);
      L += lineAA(length(p) - 9.15, w);
      L += lineAA(length(p) - 0.0, 0.12);
      // penalty and goal areas
      float pz = a.y - (uPHL - 16.5); L += lineAA(pz, w) * step(a.x, 20.16) * step(a.y, uPHL);
      L += lineAA(a.x - 20.16, w) * step(uPHL - 16.5, a.y) * step(a.y, uPHL);
      float gz = a.y - (uPHL - 5.5); L += lineAA(gz, w) * step(a.x, 9.16) * step(a.y, uPHL);
      L += lineAA(a.x - 9.16, w) * step(uPHL - 5.5, a.y) * step(a.y, uPHL);
      L += lineAA(length(vec2(p.x, a.y - (uPHL - 11.0))), 0.11);
      float arc = length(vec2(p.x, a.y - (uPHL - 11.0))) - 9.15; L += lineAA(arc, w) * step(a.y, uPHL - 16.5);
      alb = mix(alb, uLine * (0.85 + 0.15 * big), clamp(L, 0.0, 1.0) * 0.8);
      shin = 10.0; specK = 0.02;
    } else if (td < uTOut) {
      // the running track: lanes and their lines, damp
      float lane = (td - uTIn) / uLane;
      float lnD = (fract(lane + 0.5) - 0.5) * uLane;
      alb = uTrack * (0.78 + 0.3 * big + 0.1 * vnoise(vec3(p * 9.0, 2.0)));
      float L = lineAA(lnD, 0.025) * step(0.3, lane) * step(lane, 7.8);
      L = max(L, lineAA(td - uTIn, 0.05));
      L = max(L, lineAA(td - uTOut, 0.03));
      alb = mix(alb, uLine, L * 0.85);
      shin = 60.0; specK = 0.05 + 0.25 * uWet * smoothstep(0.45, 0.7, big);
    } else {
      // the apron to the wall: old tarmac, puddles
      alb = uApron * (0.7 + 0.4 * big);
      float pud = smoothstep(0.6, 0.66, fbm3(vec3(p * 0.11, 5.0))) * uWet;
      alb *= 1.0 - 0.5 * pud;
      shin = mix(20.0, 600.0, pud); specK = mix(0.02, 0.14, pud);
#ifdef GLINT
      // a puddle's mirror highlight at most uGlint (PoseOpts.glint; compiled in only when a pose asks for it, so the
      // default program is the one from before, bit for bit)
      cap = uGlint;
#endif
    }
    if (bd > 0.0) alb *= 0.5;
    vec3 dif, spec;
    sdlShade(vW, n, v, shin, dif, spec);
#ifdef GLINT
    vec3 col = alb / 3.14159 * dif + min(spec * specK, vec3(cap));
#else
    vec3 col = alb / 3.14159 * dif + spec * specK;
#endif
    col = sdlFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
  }`;

const SKY_FRAG = /* glsl */ `
  ${NOISE}
  ${SDL_GLSL}
  uniform vec3 uZenith, uHorizon, uCity, uDome;
  uniform float uSky, uFlood, uHaze;
  varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    float el = d.y;
    float h = clamp(el, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.45));
    // the city's sodium glow, low all round
    col += uCity * exp(-max(el, 0.0) * 9.0) * (0.8 + 0.2 * vnoise(vec3(d.xz * 4.0, 1.0)));
    // the floodlights' dome over the bowl: the haze above the stadium glows
    col += uDome * uFlood * uHaze * (0.35 + 0.65 * exp(-max(el, 0.0) * 2.2));
    // thin cloud lit from below
    vec2 cp = d.xz / max(el + 0.08, 0.05);
    float cl = smoothstep(0.45, 0.85, fbm3(vec3(cp * 0.35, 2.0)));
    col += (uCity * 0.9 + uDome * uFlood * 0.6) * cl * 0.55 * smoothstep(-0.02, 0.2, el);
    // a few stars where the sky is darkest
    vec3 sp = floor(d * 420.0);
    float s = step(0.9985, hash13(sp)) * smoothstep(0.25, 0.7, el) * (1.0 - cl);
    col += vec3(s) * 0.012;
    if (el < 0.0) col = mix(col, uHorizon * 0.4, smoothstep(0.0, -0.08, el));
    // the lamps' halos (SKY_HALO): the haze's glow toward each lamp head carries on past the rim into the sky
    col += (sdlHazeC(d) - sdlFogC) * (uHaze * ${SKY_HALO.gain.toFixed(3)} * mix(1.0, ${SKY_HALO.low.toFixed(3)}, smoothstep(0.0, 0.9, el)));
    gl_FragColor = vec4(col * uSky, 1.0);
  }`;

const CITY_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uCity, uSky;
  uniform vec3 uWall, uHaze;
  varying vec3 vW; varying vec3 vL; varying vec3 vLN; varying vec3 vSeed;
  void main(){
    vec3 n = normalize(vLN);
    vec3 col = uWall * (0.4 + 0.6 * max(n.y, 0.0) + 0.2 * abs(n.x)) * uSky;
    if (abs(n.y) < 0.5) {
      // the window grid on this face (local metres): floors 3.4 m, bays 3.1 m
      float along = abs(n.x) > 0.5 ? vL.z : vL.x;
      vec2 cell = vec2(along / 3.1, vW.y / 3.4);
      vec2 f = fract(cell);
      float win = step(0.2, f.x) * step(f.x, 0.8) * step(0.28, f.y) * step(f.y, 0.75);
      float lit = step(1.0 - vSeed.z, hash13(vec3(floor(cell), vSeed.x * 91.0 + n.x * 7.0 + n.z * 3.0)));
      vec3 wc = mix(vec3(1.0, 0.7, 0.4), vec3(0.72, 0.84, 1.0), step(0.65, hash13(vec3(floor(cell) + 3.0, vSeed.y))));
      col += wc * win * lit * 0.22 * uCity * (0.4 + 0.6 * hash13(vec3(floor(cell), 7.0)));
    }
    // the city's haze: far blocks sink into the sodium glow
    float d = length(vW.xz - cameraPosition.xz);
    col = mix(col, uHaze * uSky, 1.0 - exp(-d * 0.00085));
    gl_FragColor = vec4(col, 1.0);
  }`;

/** the ground beyond the bowl: dark plazas and streets, the city's street lamps in a loose grid, hazed with distance */
const GROUND_FRAG = /* glsl */ `
  ${NOISE}
  uniform float uCity, uSky, uCars;
  uniform vec3 uHaze;
  varying vec3 vW;
  void main(){
    vec2 p = vW.xz;
    float r = length(p * vec2(1.0, 0.82));
    float d = length(vW - cameraPosition);
    vec3 col = vec3(0.0016, 0.0017, 0.0021) * (0.7 + 0.5 * vnoise(vec3(p * 0.02, 1.0))) * uSky;
    // THE GROUND ROUND THE BOWL (sweep 8: from the air the stadium floated on black). Warm light spilling from the
    // concourse and the bowl's mouth onto the plazas, fading out; car parks of lamp pools in rows; a ring road; beyond
    // it the city's streets, lamps every 34 m with a pool of light on the road under each
    float a = 0.32; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec2 q = R * p;
    float w = max(1.2, d * 0.0016);
    // the plaza: paving catches the spill, warm near the wall, with the concourse lamps' scallops
    float spill = exp(-max(r - 205.0, 0.0) / 42.0) * smoothstep(150.0, 200.0, r);
    float pave = 0.75 + 0.25 * vnoise(vec3(p * 0.5, 3.0));
    col += vec3(1.0, 0.86, 0.72) * 0.012 * spill * pave * uCity;
    // car parks: a lamp grid 22 × 30 m in four lots on the ends and sides, each lamp a pool on the tarmac and a bright head
    vec2 lp2 = p / vec2(22.0, 30.0); vec2 lf2 = (fract(lp2) - 0.5) * vec2(22.0, 30.0);
    float lot = smoothstep(235.0, 245.0, r) * (1.0 - smoothstep(330.0, 340.0, r)) * step(0.28, abs(sin(atan(p.y, p.x) * 2.0 + 0.5)));
    col += vec3(1.0, 0.8, 0.58) * (exp(-dot(lf2, lf2) / 70.0) * 0.03 + exp(-dot(lf2, lf2) / (w * w)) * 0.6) * lot * uCity;
    // the car park's rows of parked cars, a faint glint
    float cars = step(0.62, vnoise(vec3(floor(p / vec2(3.0, 6.0)), 2.0))) * step(fract(p.y / 12.0), 0.5);
    col += vec3(0.012, 0.012, 0.014) * cars * lot * uCity * uSky;
    // the ring road, its lamps in pairs and a thread of headlights
    float ringD = abs(r - 352.0);
    float ring = 1.0 - smoothstep(5.0, 8.0 + d * 0.002, ringD);
    float ang = atan(p.y, p.x) * 352.0;
    float beads = exp(-pow(mod(ang, 30.0) - 15.0, 2.0) / (w * w * 1.5)) * (1.0 - smoothstep(0.0, 9.0, ringD));
    col += vec3(1.0, 0.62, 0.3) * (beads * 0.85 + ring * 0.008) * uCity;
    float tail = exp(-pow(mod(ang + uCars, 11.0) - 5.5, 2.0) / (w * w)) * (1.0 - smoothstep(2.0, 4.0, abs(r - 349.0)));
    float head = exp(-pow(mod(ang - uCars * 1.3, 13.0) - 6.5, 2.0) / (w * w)) * (1.0 - smoothstep(2.0, 4.0, abs(r - 355.0)));
    col += (vec3(1.0, 0.12, 0.06) * tail * 0.7 + vec3(1.0, 0.95, 0.85) * head * 0.9) * uCity;
    // the city's streets beyond it: a grid turned a little, a pool of light under every lamp
    vec2 g = q / vec2(96.0, 74.0);
    vec2 fg = abs(fract(g) - 0.5) * vec2(96.0, 74.0);
    float road = 1.0 - smoothstep(4.0, 7.0 + d * 0.002, min(fg.x, fg.y));
    vec2 lp = q / 34.0; vec2 lf = (fract(lp) - 0.5) * 34.0;
    float lamp = exp(-dot(lf, lf) / (w * w)) * road;
    float pool = exp(-dot(lf, lf) / 90.0) * road;
    float out_ = smoothstep(365.0, 385.0, r);
    // the blocks between the streets: roofs a shade lighter than the roads' dark, a little sky glow on them
    col += vec3(0.5, 0.52, 0.6) * 0.0028 * (1.0 - road) * out_ * (0.5 + 0.8 * vnoise(vec3(floor(g * 3.0), 4.0))) * uSky;
    col += vec3(1.0, 0.55, 0.22) * (lamp * 1.0 + pool * 0.03 + road * 0.006) * out_ * uCity;
    col = mix(col, uHaze * uSky, 1.0 - exp(-d * 0.00085));
    gl_FragColor = vec4(col, 1.0);
  }`;

const BEAM_FRAG = /* glsl */ `
  ${NOISE}
  uniform vec3 uApex, uDir, uCol;
  uniform float uCos, uLen, uDens, uTime;
  varying vec3 vW;
  void main(){
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vW - ro);
    float tEnd = length(vW - ro);
    vec3 co = ro - uApex;
    float cc = uCos * uCos;
    float dv = dot(rd, uDir), cv = dot(co, uDir);
    float a = dv*dv - cc, b = 2.0*(dv*cv - dot(rd, co)*cc), c = cv*cv - dot(co, co)*cc;
    float disc = b*b - 4.0*a*c;
    float t0 = 0.0, t1 = tEnd;
    bool inside0 = cv > 0.0 && cv*cv > dot(co, co)*cc;
    if (!inside0) {
      if (disc < 0.0) discard;
      float sq = sqrt(disc);
      float ta = (-b - sq) / (2.0*a), tb = (-b + sq) / (2.0*a);
      if (ta > tb) { float tt = ta; ta = tb; tb = tt; }
      bool inA = dot(co + rd*ta, uDir) > 0.0;
      t0 = inA ? max(ta, 0.0) : max(tb, 0.0);
    }
    t1 = min(t1, tEnd);
    if (t1 <= t0) discard;
    const int NS = 10;
    float dt = (t1 - t0) / float(NS);
    float jit = hash13(vec3(gl_FragCoord.xy, uTime * 61.0));
    float acc = 0.0;
    float tanA = sqrt(1.0 - cc) / uCos;
    for (int i = 0; i < NS; i++) {
      float s = t0 + (float(i) + jit) * dt;
      vec3 q = ro + rd * s;
      vec3 rel = q - uApex;
      float hh = dot(rel, uDir);
      if (hh <= 0.0 || hh > uLen) continue;
      float r = length(rel - uDir*hh) / (hh * tanA);
      float fall = (1.0 - smoothstep(0.35, 1.0, r)) * (0.6 + 0.4 * (1.0 - r*r));
      float att = 1.0 / (1.0 + hh*hh*0.0009) * (1.0 - smoothstep(uLen * 0.35, uLen * 0.86, hh));
      float nz = vnoise(q * vec3(0.06, 0.04, 0.06) + vec3(uTime*0.05, -uTime*0.03, uTime*0.02));
      float dens = 0.45 + 1.1 * smoothstep(0.25, 0.85, nz);
      acc += fall * att * dens * dt;
    }
    float cth = dot(-rd, uDir);
    float g = 0.55;
    float hg = (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*cth, 1.5) * 0.25;
    // looking up a beam from inside its cone the shaft has no sides to show: it read as a fog disc beside the lamp with
    // an edge (sweep 8, the south platform's shots). Head-on it's only the lamp's own glare and a whisper of haze
    hg *= mix(1.0, 0.05, smoothstep(0.3, 0.75, cth));
    gl_FragColor = vec4(uCol * acc * uDens * hg, 1.0);
  }`;

class Beam {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(readonly len: number, readonly angle: number) {
    const r = Math.tan(angle) * len * 1.05;
    const g = new THREE.ConeGeometry(r, len, 32, 1, true);
    g.translate(0, -len / 2, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uApex: { value: new THREE.Vector3() },
        uDir: { value: new THREE.Vector3(0, -1, 0) },
        uCol: { value: new THREE.Vector3() },
        uCos: { value: Math.cos(angle) },
        uLen: { value: len },
        uDens: { value: 0.02 },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: BEAM_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  pose(apex: THREE.Vector3, dir: THREE.Vector3, col: THREE.Color, power: number, dens: number, t: number) {
    const u = this.mat.uniforms;
    u.uApex.value.copy(apex);
    u.uDir.value.copy(dir).normalize();
    u.uCol.value.set(col.r, col.g, col.b).multiplyScalar(power);
    u.uDens.value = dens;
    u.uTime.value = t;
    this.mesh.position.copy(apex);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), u.uDir.value);
    this.mesh.visible = power * dens > 1e-5;
  }
}

/** a steel member from a to b (a box of side w), as a geometry */
function member(a: THREE.Vector3, b: THREE.Vector3, w: number): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, len, w);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

// ---------------------------------------------------------------- the stadium
export interface PoseOpts {
  banks?: (pylon: number, bank: number) => BankState;
  haze?: number;
  beams?: number;
  sky?: number;
  city?: number;
  near?: number;
  wet?: number;
  /** the brightest a puddle's mirror highlight on the apron may be (linear; undefined, the default: no cap, the ground's
   *  program as before). From a
   *  high camera a puddle mirrors a pylon's lamps as a hard white blob; about 0.02 keeps a sheen and loses the blob */
  glint?: number;
}
/** the cap's uniform while no pose asks for one (unused: the program without GLINT has no cap) */
export const GLINT_NONE = 1e6;
/**
 * pose() clears the extra lamps (sd-stadium-light › setExtraLights) before a section sets its own (sweep 10, round 9;
 * `&sdextrareset=0` on the page's address shows the before): a section that never calls setExtraLights (the intro,
 * verse 1, choruses 1 and 2) drew with whatever lamps the section drawn before it had left, so its frame depended on
 * the order the page drew frames in, not on film time alone. A section that has lamps sets them after pose(), as
 * before. Every caller is No. 18's (`git grep heroes/sd-stadium`)
 */
const EXTRA_RESET = typeof location === 'undefined' || new URLSearchParams(location.search).get('sdextrareset') !== '0';

const cache = new WeakMap<Cinema, Promise<Stadium>>();

export class Stadium {
  readonly root = new THREE.Group();
  readonly seats: THREE.InstancedMesh;
  readonly lights: THREE.SpotLight[] = [];
  /** resolved bank levels after pose() (pylon·BANKS + bank) */
  readonly levels = new Float32Array(PYLON_COUNT * BANKS);
  flood = 1;
  private concreteMat: THREE.ShaderMaterial;
  private concreteUpper: THREE.ShaderMaterial;
  private fieldMat: THREE.ShaderMaterial;
  private skyMat: THREE.ShaderMaterial;
  private cityMat: THREE.ShaderMaterial;
  private groundMat: THREE.ShaderMaterial;
  private lampGlass: THREE.InstancedMesh;
  private beams: Beam[] = [];
  private fog = new THREE.FogExp2(0x000000, 0.0016);

  /** the film's one stadium (built on first call; every section shares it) */
  static get(cin: Cinema): Promise<Stadium> {
    let p = cache.get(cin);
    if (!p) {
      p = Promise.resolve(new Stadium(cin));
      cache.set(cin, p);
    }
    return p;
  }

  private constructor(readonly cin: Cinema) {
    this.root.name = 'sd-stadium';
    const us = uSamples();

    // the concrete bowl
    this.concreteMat = new THREE.ShaderMaterial({
      uniforms: {
        ...SDL_U,
        uConcrete: { value: lin(SD.concrete) },
        uDark: { value: lin(SD.concreteDark) },
        uSeatPaint: { value: lin(SD.seat) },
        uNosing: { value: lin(SD.cardGold).multiplyScalar(0.8) },
        uWet: { value: 1 },
        uUpper: { value: 0 },
        uAisle: { value: aisleMaskTexture() },
        // per band: front-row depth, tread, the first tread's y, the riser
        uBandA: { value: new THREE.Vector4(BOWL.bands[0].dF, BOWL.tread, BOWL.bands[0].yF, BOWL.bands[0].riser) },
        uBandB: { value: new THREE.Vector4(BOWL.bands[1].dF, BOWL.tread, BOWL.bands[1].yF, BOWL.bands[1].riser) },
        uBandC: { value: new THREE.Vector4(BOWL.bands[2].dF, BOWL.tread, BOWL.bands[2].yF, BOWL.bands[2].riser) },
      },
      vertexShader: CONCRETE_VERT,
      fragmentShader: CONCRETE_FRAG,
    });
    this.concreteUpper = this.concreteMat.clone();
    this.concreteUpper.uniforms = { ...this.concreteMat.uniforms, uUpper: { value: 1 } };
    const lower = new THREE.Mesh(extrude(lowerProfile(), us), this.concreteMat);
    const upper = new THREE.Mesh(extrude(upperProfile(), us), this.concreteUpper);
    for (const m of [lower, upper]) {
      m.frustumCulled = false;
      this.root.add(m);
    }

    // the field, the track and the apron, and the ground outside
    this.fieldMat = new THREE.ShaderMaterial({
      uniforms: {
        ...SDL_U,
        uGrass: { value: lin(SD.field) },
        uGrass2: { value: lin(SD.field).multiplyScalar(0.78) },
        uTrack: { value: lin(SD.track) },
        uLine: { value: new THREE.Color(0.85, 0.86, 0.84) },
        uApron: { value: lin(SD.concreteDark) },
        uHL: { value: BOWL.halfStraight },
        uR0: { value: BOWL.r0 },
        uTHL: { value: TRACK.halfStraight },
        uTIn: { value: TRACK.rIn },
        uTOut: { value: TRACK.rOut },
        uLane: { value: TRACK.lane },
        uPHL: { value: FIELD.halfL },
        uPHW: { value: FIELD.halfW },
        uWet: { value: 1 },
        uGlint: { value: GLINT_NONE },
      },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: FIELD_FRAG,
    });
    this.fieldMat.extensions = { ...(this.fieldMat.extensions ?? {}), derivatives: true } as any;
    const fg = new THREE.PlaneGeometry(2 * (BOWL.r0 + 2), 2 * (BOWL.halfStraight + BOWL.r0 + 2), 1, 1);
    fg.rotateX(-Math.PI / 2);
    const field = new THREE.Mesh(fg, this.fieldMat);
    field.frustumCulled = false;
    this.root.add(field);
    const gg = new THREE.PlaneGeometry(6000, 6000);
    gg.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.ShaderMaterial({
      uniforms: { uCity: { value: 1 }, uSky: { value: 1 }, uCars: { value: 0 }, uHaze: { value: new THREE.Color(0.012, 0.009, 0.007) } },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GROUND_FRAG,
    });
    const ground = new THREE.Mesh(gg, this.groundMat);
    ground.position.y = -0.3;
    this.root.add(ground);

    // the seats: plastic tip-up seats on every tread
    {
      const pan = new THREE.BoxGeometry(0.42, 0.05, 0.38);
      pan.translate(0, 0, 0.02);
      const back = new THREE.BoxGeometry(0.42, 0.36, 0.035);
      back.rotateX(-0.12);
      back.translate(0, 0.2, -0.18);
      const leg = new THREE.BoxGeometry(0.36, 0.4, 0.04);
      leg.translate(0, -0.22, -0.12);
      const geo = mergeGeometries([pan, back, leg])!;
      const mat = new THREE.MeshStandardMaterial({ color: lin(SD.seat), roughness: 0.5, metalness: 0, envMap: cin.envMap, envMapIntensity: 0.015 });
      this.seats = new THREE.InstancedMesh(geo, mat, SEATS.count);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3(1, 1, 1);
      const p = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < SEATS.count; i++) {
        p.set(SEATS.pos[i * 3], SEATS.pos[i * 3 + 1], SEATS.pos[i * 3 + 2]);
        q.setFromAxisAngle(up, SEATS.yaw[i]);
        m.compose(p, q, s);
        this.seats.setMatrixAt(i, m);
      }
      this.seats.instanceMatrix.needsUpdate = true;
      this.seats.frustumCulled = false;
      this.root.add(this.seats);
    }

    // the aisle stairs, the tunnel mouths, the railings, the nations' banners, the facade, the pylons' ladders
    this.root.add(buildAisles(cin.envMap), buildVoms(cin.envMap), buildRails(cin.envMap), buildBanners(), buildFacade(), buildLadders(cin.envMap), buildGates(cin.envMap));

    // the pylons: lattice towers, the lamp heads, the lamps, their beams and lights
    {
      const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.06, 0.065, 0.07), roughness: 0.6, metalness: 0.6, envMap: cin.envMap, envMapIntensity: 0.05 });
      const parts: THREE.BufferGeometry[] = [];
      const housings: THREE.Matrix4[] = [];
      const glassM: THREE.Matrix4[] = [];
      for (const P of PYLONS) {
        const top = P.head.y - PYLON.headH / 2 - 0.5;
        const legAt = (k: number, y: number) => {
          const w = THREE.MathUtils.lerp(7, 2.6, y / top);
          const sx = k === 0 || k === 3 ? -1 : 1;
          const sz = k < 2 ? -1 : 1;
          return new THREE.Vector3(P.base.x + (sx * w) / 2, y, P.base.z + (sz * w) / 2);
        };
        const levels = 14;
        for (let k = 0; k < 4; k++) parts.push(member(legAt(k, 0), legAt(k, top), 0.45));
        for (let l = 0; l < levels; l++) {
          const y0 = (top * l) / levels;
          const y1 = (top * (l + 1)) / levels;
          for (let k = 0; k < 4; k++) {
            const k2 = (k + 1) % 4;
            parts.push(member(legAt(k, y1), legAt(k2, y1), 0.18));
            parts.push(member(legAt(k, y0), legAt(k2, y1), 0.12));
            parts.push(member(legAt(k2, y0), legAt(k, y1), 0.12));
          }
        }
        // the head: a frame facing the aim, tilted down
        const fwd = P.aim.clone().sub(P.head);
        fwd.y = 0;
        fwd.normalize();
        const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
        const tiltQ = new THREE.Quaternion().setFromAxisAngle(right, -PYLON.tilt);
        const faceN = fwd.clone().applyQuaternion(tiltQ);
        const upH = new THREE.Vector3(0, 1, 0).applyQuaternion(tiltQ);
        const W = PYLON.headW;
        const H = PYLON.headH;
        const corner = (x: number, y: number) => P.head.clone().addScaledVector(right, x).addScaledVector(upH, y);
        for (let r = 0; r <= BANKS; r++) parts.push(member(corner(-W / 2, -H / 2 + (H * r) / BANKS), corner(W / 2, -H / 2 + (H * r) / BANKS), 0.3));
        for (let c = 0; c <= 5; c++) parts.push(member(corner(-W / 2 + (W * c) / 5, -H / 2), corner(-W / 2 + (W * c) / 5, H / 2), 0.25));
        // service platform and the head's struts down to the tower
        parts.push(member(corner(-W / 2, -H / 2), legAt(0, top).lerp(legAt(1, top), 0.5), 0.3));
        parts.push(member(corner(W / 2, -H / 2), legAt(2, top).lerp(legAt(3, top), 0.5), 0.3));
        const qLamp = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), faceN);
        for (let b = 0; b < BANKS; b++) {
          const y = H / 2 - (H * (b + 0.5)) / BANKS;
          for (let l = 0; l < LAMPS_PER_BANK; l++) {
            const x = -W / 2 + (W * (l + 0.5)) / LAMPS_PER_BANK;
            const c = corner(x, y);
            const mh = new THREE.Matrix4().compose(c.clone().addScaledVector(faceN, -0.25), qLamp, new THREE.Vector3(1, 1, 1));
            housings.push(mh);
            const mg = new THREE.Matrix4().compose(c.clone().addScaledVector(faceN, 0.08), qLamp, new THREE.Vector3(1, 1, 1));
            glassM.push(mg);
          }
        }
      }
      const pyl = new THREE.Mesh(mergeGeometries(parts)!, steel);
      pyl.frustumCulled = false;
      this.root.add(pyl);
      const hg = new THREE.CylinderGeometry(0.58, 0.5, 0.6, 20);
      hg.rotateX(Math.PI / 2);
      const housing = new THREE.InstancedMesh(hg, steel, housings.length);
      housings.forEach((m, i) => housing.setMatrixAt(i, m));
      housing.frustumCulled = false;
      this.root.add(housing);
      const gl = new THREE.CircleGeometry(0.5, 24);
      this.lampGlass = new THREE.InstancedMesh(gl, new THREE.MeshBasicMaterial({ color: 0xffffff }), glassM.length);
      glassM.forEach((m, i) => this.lampGlass.setMatrixAt(i, m));
      this.lampGlass.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(glassM.length * 3), 3);
      this.lampGlass.frustumCulled = false;
      this.root.add(this.lampGlass);

      // the light: one SpotLight per pylon for three.js materials; the same numbers go to SDL_U for ours
      for (const P of PYLONS) {
        const L = new THREE.SpotLight(0xffffff, 0, 0, PYLON.cone, PYLON.penumbra, 0);
        L.position.copy(P.head);
        L.target.position.copy(P.aim);
        this.root.add(L, L.target);
        this.lights.push(L);
        for (let b = 0; b < BANKS; b++) {
          const beam = new Beam(150, 0.2);
          this.beams.push(beam);
          this.root.add(beam.mesh);
        }
      }
    }

    // the sky and the city's glow beyond the rim
    {
      this.skyMat = new THREE.ShaderMaterial({
        uniforms: {
          uZenith: { value: lin(SD.night).multiplyScalar(0.25) },
          uHorizon: { value: lin(SD.skyGlow).multiplyScalar(0.7) },
          uCity: { value: new THREE.Color(0.024, 0.014, 0.0065) },
          uDome: { value: new THREE.Color(0.006, 0.0075, 0.011) },
          uSky: { value: 1 },
          uFlood: { value: 1 },
          uHaze: { value: 1 },
          ...SDL_U,
        },
        vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * 0.99999; }`,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 64, 32), this.skyMat);
      sky.renderOrder = -10;
      sky.frustumCulled = false;
      sky.onBeforeRender = (_r, _s, cam) => {
        sky.position.copy(cam.position);
        poolLens(cam as THREE.PerspectiveCamera);
      };
      this.root.add(sky);

      // the city: blocks in a ring beyond the stadium
      const blocks: THREE.Matrix4[] = [];
      const seeds: number[] = [];
      let n = 0;
      for (let ring = 0; ring < 22; ring++) {
        const r = 520 + ring * 120;
        const count = Math.floor((2 * Math.PI * r) / 30);
        for (let k = 0; k < count; k++) {
          const h1 = Math.sin((n++ + 1) * 12.9898) * 43758.5453;
          const rnd = h1 - Math.floor(h1);
          const h2 = Math.sin(n * 78.233) * 43758.5453;
          const rnd2 = h2 - Math.floor(h2);
          if (rnd < 0.25) continue;
          const a = ((k + rnd2 * 0.6) / count) * Math.PI * 2;
          const rr = r + (rnd2 - 0.5) * 70;
          const w = 12 + rnd * 18;
          const d = 12 + rnd2 * 16;
          const tower = rnd * rnd2 > 0.9 && ring > 8;
          const h = tower ? 34 + rnd2 * 26 : 7 + Math.pow(rnd * rnd2, 1.8) * 30;
          const m = new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * rr, h / 2, Math.sin(a) * rr * 1.15), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a), new THREE.Vector3(w, h, d));
          blocks.push(m);
          // seed z: the share of lit windows (towers are offices with their lights on)
          seeds.push(rnd, rnd2, tower ? 0.42 : 0.2 + 0.08 * rnd2);
        }
      }
      this.cityMat = new THREE.ShaderMaterial({
        uniforms: { uCity: { value: 1 }, uSky: { value: 1 }, uWall: { value: new THREE.Color(0.0022, 0.0024, 0.003) }, uHaze: { value: new THREE.Color(0.012, 0.009, 0.007) } },
        vertexShader: /* glsl */ `
          attribute vec3 aSeed; varying vec3 vW; varying vec3 vL; varying vec3 vLN; varying vec3 vSeed;
          void main(){
            vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            vL = position * sc; vLN = normal;
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vSeed = aSeed;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: CITY_FRAG,
      });
      const bg = new THREE.BoxGeometry(1, 1, 1);
      const city = new THREE.InstancedMesh(bg, this.cityMat, blocks.length);
      blocks.forEach((m, i) => city.setMatrixAt(i, m));
      bg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 3));
      city.frustumCulled = false;
      this.root.add(city);
    }

    // the scoreboard's mount: two lattice legs and a platform behind the north rim
    {
      const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.05, 0.055, 0.06), roughness: 0.65, metalness: 0.5, envMap: cin.envMap, envMapIntensity: 0.05 });
      const parts: THREE.BufferGeometry[] = [];
      const B = BOARD_POS;
      const zBack = B.z - 3.4;
      for (const sx of [-1, 1]) {
        for (const dx of [-1.2, 1.2]) {
          for (const z of [zBack, zBack - 2.4]) parts.push(member(new THREE.Vector3(sx * 11 + dx, 0, z - 4), new THREE.Vector3(sx * 11 + dx, B.y, z), 0.4));
        }
        for (let l = 0; l < 10; l++) {
          const y0 = (B.y * l) / 10;
          const y1 = (B.y * (l + 1)) / 10;
          const zz = (y: number) => zBack - 4 * (1 - y / B.y);
          parts.push(member(new THREE.Vector3(sx * 11 - 1.2, y0, zz(y0)), new THREE.Vector3(sx * 11 + 1.2, y1, zz(y1)), 0.15));
          parts.push(member(new THREE.Vector3(sx * 11 + 1.2, y0, zz(y0)), new THREE.Vector3(sx * 11 - 1.2, y1, zz(y1)), 0.15));
        }
      }
      parts.push(member(new THREE.Vector3(-16, B.y - 0.3, B.z - 1), new THREE.Vector3(16, B.y - 0.3, B.z - 1), 0.6));
      parts.push(member(new THREE.Vector3(-16, B.y - 0.3, zBack), new THREE.Vector3(16, B.y - 0.3, zBack), 0.6));
      const mount = new THREE.Mesh(mergeGeometries(parts)!, steel);
      mount.frustumCulled = false;
      this.root.add(mount);
    }
  }

  /** move the stadium into the section on screen (call every update) */
  attach(group: THREE.Object3D) {
    if (this.root.parent !== group) group.add(this.root);
  }

  /** the bank's resolved level after pose() */
  level(p: number, b: number) {
    return this.levels[p * BANKS + b];
  }

  /** pose everything for sub-frame time t (call after cin.shot()) */
  pose(cin: Cinema, t: number, o: PoseOpts = {}) {
    cin.camera.near = o.near ?? 0.2;
    cin.camera.far = 6000;
    const haze = o.haze ?? 1;
    const beamK = o.beams ?? 1;
    const glass = this.lampGlass.instanceColor!;
    const col = new THREE.Color();
    const lampC = new THREE.Color();
    let sum = 0;
    for (let p = 0; p < PYLON_COUNT; p++) {
      const P = PYLONS[p];
      const acc = new THREE.Color(0, 0, 0);
      for (let b = 0; b < BANKS; b++) {
        const id = p * BANKS + b;
        const s = resolveBank(o.banks?.(p, b));
        this.levels[id] = s.level;
        sum += s.level;
        const base = WARM_BANKS.has(id) ? LAMP.warm : LAMP.cool;
        col.copy(base).lerp(LAMP.cold, s.cold * 0.85);
        acc.r += col.r * s.level;
        acc.g += col.g * s.level;
        acc.b += col.b * s.level;
        // the lamp faces: HDR glass (+ a dying lamp's orange ember)
        lampC.copy(col).multiplyScalar(28 * s.level * (1 - 0.6 * s.cold)).add(new THREE.Color().copy(LAMP.ember).multiplyScalar(6 * s.ember));
        for (let l = 0; l < LAMPS_PER_BANK; l++) {
          const i = id * LAMPS_PER_BANK + l;
          // each lamp warms at its own pace
          const jit = 1 - 0.25 * s.cold * (((l * 7 + b * 3 + p) % 5) / 4);
          glass.setXYZ(i, lampC.r * jit, lampC.g * jit, lampC.b * jit);
        }
        // the bank's beam: aimed a little differently per bank (top bank → the far stands, bottom → the field)
        const aim = P.aim.clone().lerp(new THREE.Vector3(-P.head.x * 0.55, 26 - b * 6, -P.head.z * 0.55), 1 - b / 3);
        const dir = aim.sub(P.head).normalize();
        this.beams[id].pose(P.head, dir, col, s.level, BEAM_DENS * haze * beamK, t);
      }
      acc.multiplyScalar((PYLON.power / BANKS) * LIGHT_SHAPE.share[p]);
      // a key and a fill for every stand (LIGHT_SHAPE): the stronger pylons a touch warm, the weaker ones cooler
      const tint = LIGHT_SHAPE.share[p] >= 1 ? LIGHT_SHAPE.keyTint : LIGHT_SHAPE.fillTint;
      acc.setRGB(acc.r * tint[0], acc.g * tint[1], acc.b * tint[2]);
      const L = this.lights[p];
      L.color.setRGB(acc.r, acc.g, acc.b);
      L.intensity = acc.r + acc.g + acc.b > 0 ? 1 : 0;
      L.target.updateMatrixWorld();
      // the shared uniforms
      SDL_U.sdlP.value[p].copy(P.head);
      SDL_U.sdlD.value[p].copy(P.aim).sub(P.head).normalize();
      SDL_U.sdlC.value[p].set(acc.r, acc.g, acc.b);
      SDL_U.sdlK.value[p].set(Math.cos(PYLON.cone), Math.cos(PYLON.cone * (1 - PYLON.penumbra)), 0);
      SDL_U.sdlR.value[p] = 0;
    }
    glass.needsUpdate = true;
    this.flood = sum / (PYLON_COUNT * BANKS);
    const f = this.flood;
    SDL_U.sdlTime.value = t;
    setPool({});
    if (EXTRA_RESET) setExtraLights([]);
    cin.grade.gain = NIGHT_TINT.gain;
    cin.grade.lift = NIGHT_TINT.lift;
    cin.grade.aberration = NIGHT_TINT.aberration;
    // (a section's own grade may raise these; at the default's they veiled the board's black letters grey)
    cin.grade.bloom = NIGHT_TINT.bloom;
    cin.grade.halation = NIGHT_TINT.halation;
    SDL_U.sdlAmb.value.set(0.0035, 0.004, 0.0065).multiplyScalar(o.sky ?? 1).addScalar(0.002 * f);
    const fogC = new THREE.Vector3(0.0012, 0.0014, 0.002).add(new THREE.Vector3(0.018, 0.02, 0.026).multiplyScalar(f * haze));
    SDL_U.sdlFogC.value.copy(fogC);
    SDL_U.sdlFogD.value = FOG_DENS * haze;
    this.fog.color.setRGB(fogC.x, fogC.y, fogC.z);
    this.fog.density = FOG_DENS * haze;
    cin.scene.fog = this.fog;
    cin.scene.background = new THREE.Color(0, 0, 0);
    this.concreteMat.uniforms.uWet.value = o.wet ?? 1;
    this.concreteUpper.uniforms.uWet.value = o.wet ?? 1;
    this.fieldMat.uniforms.uWet.value = o.wet ?? 1;
    this.fieldMat.uniforms.uGlint.value = o.glint ?? GLINT_NONE;
    // (the cap is compiled in only while a pose asks for it: three keeps both programs)
    if (!!this.fieldMat.defines.GLINT !== (o.glint !== undefined)) {
      if (o.glint !== undefined) this.fieldMat.defines.GLINT = '';
      else delete this.fieldMat.defines.GLINT;
      this.fieldMat.needsUpdate = true;
    }
    const su = this.skyMat.uniforms;
    su.uSky.value = o.sky ?? 1;
    su.uFlood.value = f;
    su.uHaze.value = haze;
    this.cityMat.uniforms.uCity.value = o.city ?? 1;
    this.cityMat.uniforms.uSky.value = o.sky ?? 1;
    this.groundMat.uniforms.uCity.value = o.city ?? 1;
    this.groundMat.uniforms.uSky.value = o.sky ?? 1;
    // the ring road's traffic: metres of road per second
    this.groundMat.uniforms.uCars.value = t * 9;
  }
}

/** every tunnel mouth (re-exported for convenience; see TUNNELS) */
export const tunnelMouths = () => TUNNELS.map((t) => t.mouth.clone());
/** the middle of a section (row 13), world */
export const sectionCentre = (sec: number) => SECTIONS[sec].centre.clone();
