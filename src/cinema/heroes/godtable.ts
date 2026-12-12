import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { NOISE } from '../glsl/common.glsl.ts';
import { buildEarth, SDF_RANGE } from './planet.ts';
import { fit3d, text3d, whenSynced, type Text3D } from '../kit/text3d.ts';
import { Dust } from '../dust.ts';
import type { Cinema } from '../cinema.ts';
import { TABLE } from '../songs/andyet/copy.ts';
import { MASK3D, HUMAN_CARVED, HUMAN_FILL } from '../songs/andyet/sections/table-masks.ts';
import { buildMaskGeometry as buildMask3D, maskMaterial3D, MASK_DEV, devMatrix } from './ay-masks.ts';
import { MIRROR_GLSL, PlaneMirror } from './ay-lacquer.ts';

/** the bits of a mask def the table needs (the sculpted 3D heads: heroes/ay-masks.ts + table-masks.ts MASK3D) */
type MaskKey = GodId | 'human';
interface MaskInfo {
  top: number;
  chainX: number;
  eye: { x: number; y: number; z: number };
}
function maskInfo(id: MaskKey): MaskInfo {
  const d = MASK3D[id];
  // the right eye's front in the mask frame (a turned head turns its eyes)
  const yw = d.yaw ?? 0;
  const ex = d.eye.x;
  const ez = d.eye.z + d.eye.r * 0.9;
  return { top: d.top, chainX: d.chainX, eye: { x: Math.cos(yw) * ex + Math.sin(yw) * ez, y: d.eye.y, z: -Math.sin(yw) * ex + Math.cos(yw) * ez } };
}
/** 3D mask geometry, built once per page per sculpt */
const MASK_GEO = new Map<MaskKey, THREE.BufferGeometry>();
function mask3DGeometry(id: MaskKey) {
  let g = MASK_GEO.get(id);
  if (!g) {
    g = buildMask3D(MASK3D[id].sculpt(), id, MASK3D[id].look.key);
    MASK_GEO.set(id, g);
  }
  return g;
}

/**
 * THE GODS' TABLE (No. 02 "And Yet"): the film's main stage.
 *
 * A great round table in a vast candlelit rotunda at night (columns lost in
 * the dark, a moonlit oculus overhead). Set into the table is THE BOARD: an
 * engraved planisphere of the Earth (polar projection: the North Pole at the
 * centre, the southern seas at the rim) that glows from within, crossed by
 * THE SPIRAL TRACK of ivory squares from the rim (2,000,000 YEARS AGO) to the
 * centre medallion (NOW). The squares are log-spaced in time: equal moves
 * cover shorter and shorter spans. A second, brighter spiral of light starts
 * at NOW and climbs off the board into the air (hidden until the bridge).
 * Six colossal carved god masks hang behind six thrones (tiger, redwood,
 * scorpion, whale, bacteria colony, smallpox virion), each with its own
 * heraldic light; a seventh small plain seat is the ape-god's (no mask: we
 * know him by his gold-ringed hand); an eighth chair slides in from the dark
 * for the new player. Candles everywhere (per-candle and global level, flare,
 * gutter). Board light layers: fires, farm fields, city lights, the Moon
 * hanging over the table.
 *
 * Everything is a pure function of the params you pass to update() (no
 * state carried between frames), so sub-frames and out-of-order frames work.
 *
 * ============================================================== THE API
 * Coordinates: world units ≈ metres. y is up. The table top and the board
 * surface are at y = 0 (GT.topY), the table centre at the origin. Seat angle
 * θ (radians) is measured around +y from +z: a point at angle θ, radius r is
 * (r·sinθ, y, r·cosθ). The default camera side is +z (the ape-god's seat,
 * θ = 0). Seen from there, screen right is +x.
 *
 * SETUP (once, in a section's setup()):
 *   const gt = await getGodTable(ctx);      // built once, shared by every section
 * EVERY SUB-FRAME (in update()):
 *   attachGodTable(gt, ctx);                 // re-parents it under your section's group
 *   gt.update({ t: sub.t, ...params });      // pose everything (see TableParams)
 *   shoot(ctx.cin, CAM.wide(ctx.cin.portrait)); // or your own cin.shot(...)
 *
 * Constants
 *   GT                  geometry: topY, R (table radius), boardR, ringR, edgeR (where hands
 *                       and cards rest at a seat), tileY (top of the track tiles: stand pieces
 *                       here), floorY, seatR, maskR, maskY, hallR
 *   GODS                ['tiger','redwood','scorpion','whale','bacteria','smallpox']
 *   SEATS               GODS + 'ape' + 'new'
 *   SEAT_ANGLE[id]      θ of each seat (ape 0; the gods round the table; 'new' squeezes in
 *                       between the ape and smallpox)
 *   GOD_COLOR[id]       heraldic light colour (THREE.Color, linear); GOD_HEX[id] for the HUD
 *   CANDLES             every candle: { pos (flame), kind 'table'|'stand'|'hall'|'ape', seat? }
 *                       (index it in TableParams.candle)
 *
 * Seats and masks
 *   seatDir(id)         unit vector from the centre toward the seat
 *   seatPos(id, r?)     point on the table top in front of the seat (default r = GT.edgeR):
 *                       where that god's hand, cards and seal go
 *   homePos(id)         { pos, yaw }: a god's own spot on the table in front of its seat (on the
 *                       wood ring, between its candles, just inside the nameplate): stand its
 *                       piece here, rotation.y = yaw shows the piece's +z to the table centre
 *   seatSurface(id)     { pos, yaw }: the centre of the seat's sitting surface (world) and the
 *                       yaw that faces the table (a figure group at pos with rotation.y = yaw
 *                       faces the centre with its +z). Table top is 0.57 above a throne seat.
 *   newChairAt(slide)   the same for the eighth chair at a slide value (0 out in the dark, 1 in
 *                       place = seatSurface('new')); sit the new player on it while it slides
 *   maskRest(id)        the mask's rest pose { pos (face centre), quat, fwd (facing) }
 *   gt.mask(id)         the mask's CURRENT pose after update() (same shape, plus eyes [L, R]
 *                       world points): aim HUD callouts or effects at it
 *
 * The spiral track (EVOLUTION'S CLOCK)
 *   TRACK               squares 0..TRACK.length-1: TRACK[i] = { p (tile top centre), tan (direction
 *                       of travel), out (unit, toward the rim), size, years, label, mark? }
 *   SQ                  named squares: SQ.start (0), SQ.fire, SQ.farms, SQ.iron, SQ.moon, SQ.now
 *                       (the centre medallion, the last index)
 *   squarePos(i)        world point on the tile top; FRACTIONAL i slides along the spiral
 *                       (use it to move a piece from square k to k+1)
 *   squareTangent(i)    direction of travel at (fractional) i; squareSize(i)
 *   TRACK2, square2Pos(i), square2Tangent(i)
 *                       the bright second spiral: index 0 is NOW (same point as SQ.now), 1.. climb
 *                       outward and upward off the board (hidden until TableParams.track2 > 0)
 *
 * Cameras (all return a CamPose { pos, tgt, fov, focus, aperture }; pass to shoot(cin, pose))
 *   CAM.wide(P)             establishing: over the ape seat, across the board to the far masks
 *   CAM.topDown(P, h?)      straight down on the whole board (h = height above it)
 *   CAM.overApe(P)          low over the ape-god's shoulder onto the rim squares
 *   CAM.square(i, P, d?)    low macro on square i (fractional ok), looking along the track
 *   CAM.mask(id, P)         up at a mask from across the table
 *   CAM.seat(id, P)         a god's-eye view: behind and below that mask, down at the board
 *   CAM.orbit(az, el, dist, tgt?, fov?)  free orbit (az like θ, el in radians above the table)
 *   lerpCam(a, b, u)        blend two poses (eased u is yours)
 *   shoot(cin, pose, { shake?, roll? })
 *
 * Lighting for your own materials (pieces, cards, hands)
 *   RIG + RIG_GLSL      the shared light rig (candles, mask lights, extra lights, moon, board glow)
 *                       as uniforms + a GLSL chunk: `${RIG_GLSL}` then
 *                       `vec3 dif, spec; rigShade(worldPos, normal, viewDir, shininess, dif, spec);`
 *                       and `rigFog(col, worldPos)`. Spread RIG into your uniforms ({ ...RIG }).
 *   gt.keyAt(p)         { dir, col, rimDir, rimCol, amb } at world point p after update(): the
 *                       dominant rig light there (unit direction toward it and its colour at p),
 *                       the moon's direction/colour as a rim, and the ambient. For materials that
 *                       take one key + one rim (e.g. CARDS_LIGHT.set({ keyDir, keyCol, rimDir })).
 *   gt.std              a group of real THREE.PointLights mirroring the candles, so
 *                       MeshStandardMaterial / MeshPhysicalMaterial objects are lit too
 *
 * TableParams (gt.update; every field optional except t; defaults in brackets)
 *   t                   time (seconds)
 *   hall [1]            visibility of the rotunda (floor, columns, far candles)
 *   moonShaft [0.5]     the cold oculus beam onto the table
 *   candles [1]         global candle level (0 = out, 1 = normal, 2 = blaze)
 *   candle(c, i)        per-candle multiplier (c = CANDLES[i])
 *   candleVisible(c, i) false hides that candle entirely (wax, flame, halo, smoke and its share of
 *                       the light): for close-ups where a near candle would fill the frame
 *   flare [0]           0..1 impulse: every flame jumps up (AND YET)
 *   gutter [0]          0..1 guttering: flames shrink and flicker (1 = out, smoking)
 *   board [1]           the board's inner glow (engraved lines lit from within)
 *   boardReveal [1]     0..1 the map lights up from the centre outward (intro)
 *   track [1]           visibility of the track tiles and labels
 *   trail [0]           squares with index < trail are gilded (passed); fractional ok
 *   squareLight(i)      extra glow for square i (0..1)
 *   track2 [0]          0..1 the bright spiral appears from NOW outward
 *   track2Light(i)      extra glow for bright square i
 *   layers              { fires, farms, cities, moon } each 0..1 (they spread as they grow;
 *                       moon lowers the Moon in over the table)
 *   masks[id]           MaskPose: { light (0..1, its candle, heraldic light and eyes),
 *                       lean, peer, laugh, recoil (0..1 each), turnTo (world point) + turn (0..1),
 *                       glow (eye glow, default = light), shake (0..1 tremble) }
 *   plates[seat]        nameplate glow 0..1 (e.g. plates: { new: 1 } lights AI)
 *   plateStand[seat]    0..1 the seat's nameplate flips up into a standing place card, large type,
 *                       turned toward plateFace[seat] (a world point, e.g. the camera) or the centre
 *   apeSeat [0]         the little candle at the ape's seat
 *   newChair [0]        0..1: the eighth chair slides in from the dark (1 = in place)
 *   newChairGlow [newChair]  its edge light (black glass; only its rounded edges glow, so a figure
 *                       seated in it separates from the back)
 *   lights              up to 4 extra point lights [{ pos, color, power, range }] (e.g. the new
 *                       player's blue light, a fire on a square)
 *   shadows             up to 12 soft contact shadows on the board [{ x, z, r, k? }] (pieces)
 *   dust [1]            motes in the moon shaft
 *   humans[id]          the human masks (outro: we take the gods' seats): one hangs beside each
 *                       god's mask, bone porcelain, no god-light. MaskPose + show (0..1, lowers it
 *                       in from the dark); light = its cold fill (default 1). gt.human(id) = pose
 *   smoke [0]           thin smoke rising from every wick (the candles out); smokeOf(c, i) per candle
 *   ember [0]           the ape-god's wick still glows (a last ember)
 *   boardCold [0]       0..1 the board's inner glow drains from gold to Cherenkov blue
 *
 * Words on the board and the plates: copy.ts TABLE (reload to see edits).
 * Mask sculpts: songs/andyet/sections/table-masks.ts.
 */

// =============================================================== constants
export type GodId = 'tiger' | 'redwood' | 'scorpion' | 'whale' | 'bacteria' | 'smallpox';
export type SeatId = GodId | 'ape' | 'new';
export const GODS: GodId[] = ['tiger', 'redwood', 'scorpion', 'whale', 'bacteria', 'smallpox'];
export const SEATS: SeatId[] = [...GODS, 'ape', 'new'];

export const GT = {
  topY: 0,
  R: 3.2,
  boardR: 2.46,
  ringR: [2.46, 2.64] as [number, number],
  edgeR: 2.92,
  tileY: 0.016,
  floorY: -1.35,
  seatR: 4.0,
  maskR: 5.25,
  maskY: 3.25,
  hallR: 13.5,
  /** the latitude at the board's rim (the map runs from the North Pole at the centre to here) */
  latRim: -62,
  /** the longitude that faces the ape-god's seat (θ = 0): Africa points at him */
  lon0: 22,
};

const SLOT = (Math.PI * 2) / 7;
export const SEAT_ANGLE: Record<SeatId, number> = {
  ape: 0,
  smallpox: SLOT,
  bacteria: 2 * SLOT,
  whale: 3 * SLOT,
  scorpion: 4 * SLOT,
  redwood: 5 * SLOT,
  tiger: 6 * SLOT,
  new: SLOT * 0.5,
};

export const GOD_HEX: Record<GodId, string> = {
  tiger: '#FF9A2E',
  redwood: '#A8C25A',
  scorpion: '#7CF04A',
  whale: '#4F6BFF',
  bacteria: '#2FE0C8',
  smallpox: '#E2B83C',
};
export const GOD_COLOR = Object.fromEntries(GODS.map((g) => [g, new THREE.Color(GOD_HEX[g]).convertSRGBToLinear()])) as Record<GodId, THREE.Color>;

const CANDLE_COL = new THREE.Color(1.0, 0.56, 0.22);
const BOARD_COL = new THREE.Color(1.0, 0.72, 0.38);
const MOON_COL = new THREE.Color(0.35, 0.5, 0.9);

export function seatDir(id: SeatId) {
  const a = SEAT_ANGLE[id];
  return new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
}
export function seatPos(id: SeatId, r = GT.edgeR) {
  return seatDir(id).multiplyScalar(r).setY(GT.topY);
}
const at = (th: number, r: number, y: number) => new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r);
/** seat surface heights above the floor and radii (thrones, the ape's stool, the eighth chair) */
/** a seat's brass nameplate: how much of its width and depth the name may fill */
const PLATE_FILL = { w: 0.8, d: 0.6 };
/** a track tile's top face, as a fraction of its square's size: along the track × across it */
const TILE_W = 0.9;
const TILE_D = 0.82;
/**
 * where a tile's number is printed, in the tile's own -0.5..0.5 units (the engraved inner border runs at
 * 0.4): within ±half along the track, and from..to across it toward the rim (the piece stands in the middle).
 * The label shrinks to fit this box (kit/text3d.ts fit3d), so a longer number can never cross the border.
 */
const LABEL_BOX = { half: 0.355, from: 0.17, to: 0.36 };
const SEAT_TOP = { throne: 0.78, stool: 0.69, chair: 0.76 };
const SEAT_RAD = { throne: GT.seatR, stool: GT.seatR - 0.35, chair: GT.seatR - 0.15 };
const easeSlide = (nc: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, nc)), 3);
/** the eighth chair's pose for a slide value 0..1 (its seat-surface centre and facing yaw) */
export function newChairAt(slide: number, turn = 0.6) {
  const a = SEAT_ANGLE.new;
  const e = easeSlide(slide);
  const base = at(a, SEAT_RAD.chair + (1 - e) * 6.5, GT.floorY);
  // (`turn`: how far it is turned from the table while out in the dark, rad; it swings to face the table as it arrives)
  const yaw = a + Math.PI + (1 - e) * turn;
  return { base, pos: base.clone().setY(GT.floorY + SEAT_TOP.chair), yaw };
}
export function homePos(id: SeatId) {
  const a = SEAT_ANGLE[id];
  return { pos: at(a, 2.8, GT.topY), yaw: a + Math.PI };
}
export function seatSurface(id: SeatId) {
  if (id === 'new') {
    const c = newChairAt(1);
    return { pos: c.pos, yaw: c.yaw };
  }
  const a = SEAT_ANGLE[id];
  const k = id === 'ape' ? 'stool' : 'throne';
  return { pos: at(a, SEAT_RAD[k], GT.floorY + SEAT_TOP[k]), yaw: a + Math.PI };
}

// =============================================================== the track
export interface Square {
  i: number;
  /** tile top centre (pieces stand here) */
  p: THREE.Vector3;
  /** direction of travel */
  tan: THREE.Vector3;
  /** unit vector toward the rim (in the board plane) */
  out: THREE.Vector3;
  size: number;
  years: number;
  label: string;
  mark?: 'start' | 'fire' | 'farms' | 'iron' | 'moon' | 'now';
  th: number;
  r: number;
}

const niceRound = (y: number) => {
  if (y < 100) return Math.round(y);
  const p = Math.pow(10, Math.floor(Math.log10(y)) - 1);
  return Math.round(y / p) * p;
};

function buildTrack(): Square[] {
  const R0 = 2.17;
  const R1 = 0.7;
  const GAP = 0.86;
  const s0 = 0.43;
  const s1 = 0.27;
  const raw: { th: number; r: number; size: number }[] = [];
  let th = 0;
  let r = R0;
  while (r > R1) {
    const size = s1 + (s0 - s1) * ((r - R1) / (R0 - R1));
    raw.push({ th, r, size });
    const dth = size / r;
    th += dth;
    r -= (GAP * dth) / (2 * Math.PI);
  }
  const n = raw.length; // squares before NOW
  const yMax = 2_000_000;
  const yMin = 57;
  const years = raw.map((_, i) => yMax * Math.pow(yMin / yMax, i / (n - 1)));
  const marks: Square['mark'][] = raw.map(() => undefined);
  const near = (y: number) => {
    let best = 1;
    for (let i = 1; i < n - 1; i++) if (Math.abs(Math.log(years[i] / y)) < Math.abs(Math.log(years[best] / y))) best = i;
    return best;
  };
  const M = TABLE.marks;
  const fi = near(M.fire.years);
  const fa = near(M.farms.years);
  const ir = near(M.iron.years);
  years[fi] = M.fire.years;
  years[fa] = M.farms.years;
  years[ir] = M.iron.years;
  marks[0] = 'start';
  marks[fi] = 'fire';
  marks[fa] = 'farms';
  marks[ir] = 'iron';
  marks[n - 1] = 'moon';
  const out: Square[] = raw.map((q, i) => {
    const p = at(q.th, q.r, GT.tileY);
    // tangent: derivative of (r sinθ, r cosθ) with dr/dθ = -GAP/2π
    const dr = -GAP / (2 * Math.PI);
    const tan = new THREE.Vector3(dr * Math.sin(q.th) + q.r * Math.cos(q.th), 0, dr * Math.cos(q.th) - q.r * Math.sin(q.th)).normalize();
    const o = new THREE.Vector3(Math.sin(q.th), 0, Math.cos(q.th));
    const y = years[i];
    const mk = marks[i];
    const label = mk === 'start' ? TABLE.start.join(' ') : mk === 'moon' ? M.moon.label : TABLE.yearsAgo(mk ? y : niceRound(y));
    return { i, p, tan, out: o, size: q.size, years: y, label, mark: mk, th: q.th, r: q.r };
  });
  const last = out[out.length - 1];
  out.push({ i: n, p: new THREE.Vector3(0, GT.tileY + 0.012, 0), tan: last.tan.clone(), out: last.out.clone(), size: 0.62, years: 0, label: TABLE.now, mark: 'now', th: last.th, r: 0 });
  return out;
}

export const TRACK: Square[] = buildTrack();
const idxOf = (m: Square['mark']) => TRACK.findIndex((s) => s.mark === m);
export const SQ = { start: 0, fire: idxOf('fire'), farms: idxOf('farms'), iron: idxOf('iron'), moon: idxOf('moon'), now: TRACK.length - 1 };

/** world point on the tile top at (fractional) square i: slides along the spiral */
export function squarePos(i: number, out = new THREE.Vector3()) {
  const n = TRACK.length - 1;
  const c = Math.max(0, Math.min(n, i));
  const k = Math.min(n - 1, Math.floor(c));
  const f = c - k;
  if (k === n - 1) {
    // the last step runs straight into the medallion
    return out.copy(TRACK[k].p).lerp(TRACK[n].p, f);
  }
  const a = TRACK[k];
  const b = TRACK[k + 1];
  const th = a.th + (b.th - a.th) * f;
  const r = a.r + (b.r - a.r) * f;
  return out.set(Math.sin(th) * r, GT.tileY, Math.cos(th) * r);
}
export function squareTangent(i: number) {
  const a = squarePos(i - 0.05);
  const b = squarePos(i + 0.05);
  const d = b.sub(a);
  return d.lengthSq() > 1e-10 ? d.normalize() : TRACK[Math.round(Math.max(0, Math.min(TRACK.length - 1, i)))].tan.clone();
}
export function squareSize(i: number) {
  const k = Math.max(0, Math.min(TRACK.length - 1, i));
  const a = TRACK[Math.floor(k)];
  const b = TRACK[Math.ceil(k)];
  return a.size + (b.size - a.size) * (k - Math.floor(k));
}

/** the bright second spiral: index 0 = NOW, then outward and upward off the board */
export interface Square2 {
  i: number;
  p: THREE.Vector3;
  tan: THREE.Vector3;
  size: number;
  th: number;
  r: number;
}
const track2Y = (r: number) => GT.tileY + 0.04 + 0.16 * Math.pow(Math.max(0, r - 0.45), 1.75);
function buildTrack2(): Square2[] {
  const out: Square2[] = [{ i: 0, p: TRACK[TRACK.length - 1].p.clone(), tan: new THREE.Vector3(1, 0, 0), size: 0.62, th: Math.PI, r: 0 }];
  let th = Math.PI + 0.35;
  let r = 0.62;
  const GAP2 = 1.18;
  while (r < 4.6) {
    const size = 0.3 + 0.06 * r;
    out.push({ i: out.length, p: at(th, r, track2Y(r)), tan: new THREE.Vector3(), size, th, r });
    const dth = (size * 1.08) / r;
    th += dth;
    r += (GAP2 * dth) / (2 * Math.PI);
  }
  for (let i = 1; i < out.length; i++) {
    const a = out[Math.max(1, i - 1)].p;
    const b = out[Math.min(out.length - 1, i + 1)].p;
    out[i].tan.copy(b).sub(a).normalize();
  }
  out[0].tan.copy(out[1].p).setY(0).normalize();
  return out;
}
export const TRACK2: Square2[] = buildTrack2();
export function square2Pos(i: number, out = new THREE.Vector3()) {
  const n = TRACK2.length - 1;
  const c = Math.max(0, Math.min(n, i));
  const k = Math.min(n - 1, Math.floor(c));
  const f = c - k;
  if (k === 0) return out.copy(TRACK2[0].p).lerp(TRACK2[1].p, f);
  const a = TRACK2[k];
  const b = TRACK2[k + 1];
  const th = a.th + (b.th - a.th) * f;
  const r = a.r + (b.r - a.r) * f;
  return out.set(Math.sin(th) * r, track2Y(r), Math.cos(th) * r);
}
export function square2Tangent(i: number) {
  const a = square2Pos(i - 0.05);
  const b = square2Pos(i + 0.05);
  return b.sub(a).normalize();
}

// =============================================================== candles
export interface CandleInfo {
  /** flame position (world) */
  pos: THREE.Vector3;
  kind: 'table' | 'stand' | 'hall' | 'ape';
  seat?: SeatId;
  /** wax height and radius */
  h: number;
  r: number;
  seed: number;
}
function buildCandles(): CandleInfo[] {
  const out: CandleInfo[] = [];
  const h1 = (n: number) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  // table: a trio either side of every god's nameplate, on the wood ring
  for (const g of GODS) {
    const a = SEAT_ANGLE[g];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const s = out.length;
        const da = side * (0.13 + k * 0.075);
        const r = 2.9 + (k === 1 ? 0.12 : 0);
        const h = 0.16 + 0.16 * h1(s * 3.1) + (k === 0 ? 0.08 : 0);
        out.push({ pos: at(a + da, r, h + 0.012), kind: 'table', seat: g, h, r: 0.032 + 0.01 * h1(s), seed: h1(s * 7.7) });
      }
    }
  }
  // stands: a three-branch candelabrum under every mask (it lights the mask from below)
  for (const g of GODS) {
    const a = SEAT_ANGLE[g];
    const base = at(a, 4.75, 0);
    const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    for (let k = -1; k <= 1; k++) {
      const s = out.length;
      const p = base.clone().addScaledVector(side, k * 0.26);
      p.y = 1.05 + (k === 0 ? 0.16 : 0) + 0.12;
      out.push({ pos: p, kind: 'stand', seat: g, h: 0.12, r: 0.03, seed: h1(s * 5.3) });
    }
  }
  // the ape-god's single small candle
  out.push({ pos: at(-0.2, 2.86, 0.1 + 0.012), kind: 'ape', seat: 'ape', h: 0.1, r: 0.028, seed: 0.37 });
  // hall: pricket stands between the columns, far off (depth, bokeh)
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) / 16) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const s = out.length;
      const p = at(a + (j - 1) * 0.04, 10.6 + 0.3 * h1(k), GT.floorY + 1.55 + 0.18 * (j === 1 ? 1 : 0));
      out.push({ pos: p, kind: 'hall', h: 0.1, r: 0.03, seed: h1(s * 2.9) });
    }
  }
  return out;
}
export const CANDLES: CandleInfo[] = buildCandles();

// =============================================================== light rig
const NLT = 24;
const v3s = (n: number) => Array.from({ length: n }, () => new THREE.Vector3());
/** slots: 0-5 table candle clusters (per god) · 6 ape · 7-12 mask stands · 13-18 mask colour lights · 19-22 extra · 23 the Moon */
export const RIG = {
  uLP: { value: v3s(NLT) },
  uLC: { value: v3s(NLT) },
  uLR: { value: new Array<number>(NLT).fill(3) },
  uMoonDir: { value: new THREE.Vector3(0.15, 1, 0.1).normalize() },
  uMoonCol: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
  uAmb: { value: new THREE.Vector3(0.002, 0.0024, 0.0036) },
  uFogCol: { value: new THREE.Vector3(0.0016, 0.002, 0.0034) },
  uFogD: { value: 0.035 },
  uTime: { value: 0 },
  /** the board's upward glow (colour * power) and radius */
  uBoardGlow: { value: new THREE.Vector3() },
  uBoardR: { value: GT.boardR },
};

export const RIG_GLSL = /* glsl */ `
  #define NLT ${NLT}
  uniform vec3 uLP[NLT]; uniform vec3 uLC[NLT]; uniform float uLR[NLT];
  uniform vec3 uMoonDir, uMoonCol, uAmb, uFogCol, uBoardGlow;
  uniform float uFogD, uTime, uBoardR;
  // diffuse irradiance and specular from every light in the rig at world point p
  void rigShade(vec3 p, vec3 n, vec3 v, float shin, out vec3 dif, out vec3 spec){
    dif = uAmb + uMoonCol * max(dot(n, uMoonDir), 0.0);
    spec = uMoonCol * pow(max(dot(n, normalize(uMoonDir + v)), 0.0), shin) * 0.02;
    for(int i = 0; i < NLT; i++){
      vec3 c = uLC[i];
      if(c.x + c.y + c.z <= 0.0) continue;
      vec3 d = uLP[i] - p; float r2 = dot(d, d); vec3 L = d * inversesqrt(max(r2, 1e-6));
      float R = uLR[i];
      float att = 1.0 / (1.0 + r2 / (R*R));
      float nl = max(dot(n, L), 0.0);
      dif += c * att * nl;
      vec3 h = normalize(L + v);
      spec += c * att * pow(max(dot(n, h), 0.0), shin) * (shin + 8.0) * 0.0035 * step(0.0, dot(n, L));
    }
    // the board glows upward like a disc light under the table's air
    if(p.y > -0.05){
      vec3 d = vec3(0.0, 0.0, 0.0) - p; d.y = min(d.y, -0.02);
      float r2 = dot(d, d); vec3 L = d * inversesqrt(r2);
      float lift = clamp((p.y + 0.05) / sqrt(r2), 0.0, 1.0);
      dif += uBoardGlow * lift * max(dot(n, L), 0.0) / (1.0 + r2 / (uBoardR*uBoardR*1.4));
    }
  }
  vec3 rigFog(vec3 col, vec3 w){
    float d = length(cameraPosition - w);
    return mix(col, uFogCol, 1.0 - exp(-d * uFogD));
  }
  float engr(float f, float lit, float lo, float hi){
    float w = mix(lo, hi, clamp(lit, 0.0, 1.0));
    float x = abs(fract(f) - 0.5);
    float aa = fwidth(f) * 1.2;
    float l = 1.0 - smoothstep(w*0.5 - aa, w*0.5 + aa, x);
    // fade fine line work to its average tone where it would alias
    return mix(l, w, smoothstep(0.35, 0.8, aa));
  }
`;

// =============================================================== materials
const VERT_W = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying vec3 vO;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    #ifdef USE_INSTANCING
      w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    #else
      vN = normalize(mat3(modelMatrix) * normal);
    #endif
    vW = w.xyz; vO = position;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

/** dark lacquered wood / stone / iron with engraved line work, lit by the rig */
function surfaceMaterial(o: {
  mode: 'wood' | 'stone' | 'iron' | 'brass' | 'floor' | 'column' | 'seat';
  base: THREE.ColorRepresentation;
  line?: THREE.ColorRepresentation;
  shin?: number;
  specK?: number;
  freq?: number;
  /** a flat top that mirrors the room (the lacquer, heroes/ay-lacquer.ts) */
  mirror?: PlaneMirror;
}) {
  const mode = o.mode;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...RIG,
      ...(o.mirror ? o.mirror.uniforms : {}),
      uBase: { value: new THREE.Color(o.base) },
      uLine: { value: new THREE.Color(o.line ?? 0xece6d8) },
      uShin: { value: o.shin ?? 40 },
      uSpecK: { value: o.specK ?? 1 },
      uFreq: { value: o.freq ?? 20 },
      uDim: { value: 1 },
      uGlowCol: { value: new THREE.Color(0, 0, 0) },
    },
    vertexShader: VERT_W,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase, uLine, uGlowCol; uniform float uShin, uSpecK, uFreq, uDim;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${RIG_GLSL}
      ${o.mirror ? MIRROR_GLSL : ''}
      void main(){
        vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; rigShade(vW, n, v, uShin, dif, spec);
        float lum = clamp(dot(dif, vec3(0.3, 0.5, 0.2)) * 2.5, 0.0, 1.0);
        float L = 0.0;
        vec3 base = uBase;
        ${mode === 'wood'
          ? `float rr = length(vW.xz); float ang = atan(vW.x, vW.z);
             float ring = engr(rr * uFreq + 0.6*fbm3(vW*3.0), lum, 0.03, 0.3) * 0.38;
             float rad = engr(ang * 36.0 / 6.2832, lum, 0.02, 0.12) * smoothstep(2.7, 2.75, rr) * 0.35;
             L = max(ring, rad); base *= 0.75 + 0.5*fbm3(vec3(rr*8.0, ang*2.0, 0.0));`
          : mode === 'floor'
            ? `float rr = length(vW.xz); float ang = atan(vW.x, vW.z);
               float rings = engr(rr * 1.2, lum, 0.01, 0.06);
               float joints = engr(ang * 32.0 / 6.2832, lum, 0.008, 0.05) * smoothstep(4.0, 4.2, rr);
               float tile = engr(rr * 6.0, lum, 0.0, 0.03) * 0.4;
               L = max(max(rings, joints), tile); base *= 0.7 + 0.6*fbm3(vW*0.6);`
            : mode === 'column'
              ? `float ang = atan(vO.x, vO.z); float wash = exp(-(vW.y + 1.35) / 3.2);
                 lum = max(lum, wash * 0.6);
                 L = engr(ang * 24.0 / 6.2832, lum, 0.05, 0.4) * 0.8;
                 L = max(L, engr(vO.y * 0.5, lum, 0.02, 0.1)*0.4); base *= 0.8 + 0.4*fbm3(vW*0.8);
                 dif += vec3(1.0, 0.55, 0.25) * 0.05 * wash * uDim;`
              : mode === 'seat'
                ? `// carved tracery: nested pointed arches on the throne backs, fine grain elsewhere
                   float ax = abs(vO.x);
                   float arch = max(ax, (vO.y - 2.1) * 0.62 + ax * 0.55);
                   float back = step(1.4, vO.y) * step(vO.z, -0.4);
                   L = engr(arch * uFreq * 0.22, lum, 0.05, 0.42) * back;
                   L = max(L, engr(vO.y * uFreq * 0.5 + 0.3 * sin(vO.x * 9.0), lum, 0.02, 0.25) * (1.0 - back) * 0.7);
                   base *= 0.9 + 0.25 * fbm3(vO * 6.0);`
                : mode === 'brass'
                  ? `L = engr(length(vW.xz) * uFreq, lum, 0.05, 0.25) * 0.4;`
                  : `L = engr(vO.y * uFreq, lum, 0.02, 0.18) * 0.5;`}
        vec3 col = base * dif * 1.25 + uLine * L * dif * 0.42;
        col += spec * uSpecK * (0.4 + 0.6*L) * ${mode === 'brass' ? 'vec3(1.0, 0.75, 0.42)' : 'vec3(1.0)'};
        ${o.mirror ? 'col += mirrorAt(vW, (1.0 - uMirrorK.w * clamp(L * 2.5, 0.0, 1.0)) * uMirrorW.w);' : ''}
        col += uGlowCol;
        col *= uDim;
        gl_FragColor = vec4(rigFog(col, vW), 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- board
function boardMaterial(earth: THREE.Texture, mirror: PlaneMirror) {
  const S = 12;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...RIG,
      ...mirror.uniforms,
      uEarth: { value: earth },
      uR: { value: GT.boardR },
      uLatRim: { value: GT.latRim },
      uLon0: { value: GT.lon0 },
      uSdfRange: { value: SDF_RANGE },
      uGlow: { value: 1 },
      uReveal: { value: 1 },
      uFires: { value: 0 },
      uFarms: { value: 0 },
      uCities: { value: 0 },
      uShadow: { value: Array.from({ length: S }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uTrack: { value: 1 },
      uDim: { value: 1 },
      uCold: { value: 0 },
    },
    vertexShader: VERT_W,
    fragmentShader: /* glsl */ `
      #define NS ${S}
      uniform sampler2D uEarth; uniform float uR, uLatRim, uLon0, uSdfRange, uGlow, uReveal, uFires, uFarms, uCities, uTrack, uDim, uCold;
      uniform vec4 uShadow[NS];
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${RIG_GLSL}
      ${MIRROR_GLSL}
      const vec3 GOLD0 = vec3(1.0, 0.7, 0.36);
      const vec3 BONE = vec3(0.93, 0.9, 0.85);
      #define GOLD mix(GOLD0, vec3(0.28, 0.52, 1.0), uCold)
      float lineAA(float x, float w){ float aa = fwidth(x)*1.1; return 1.0 - smoothstep(w - aa, w + aa, abs(x)); }
      vec2 llAt(vec2 q){
        float rn = length(q) / uR;
        float lat = 90.0 - rn * (90.0 - uLatRim);
        float lon = degrees(atan(q.x, q.y)) + uLon0;
        lon = mod(lon + 180.0, 360.0) - 180.0;
        return vec2(lon, lat);
      }
      vec4 earthAt(vec2 ll){ return texture2D(uEarth, vec2((ll.x + 180.0) / 360.0, (90.0 - ll.y) / 180.0)); }
      void main(){
        vec2 q = vW.xz;
        float rr = length(q);
        float rn = rr / uR;
        vec2 ll = llAt(q);
        vec4 m = earthAt(ll);
        // coast: signed distance in degrees of latitude, in board units for crisp AA
        float sdf = (m.r - 0.5) * 2.0 * uSdfRange;
        float degU = uR / (90.0 - uLatRim);
        float sdU = sdf * degU;
        float aa = fwidth(sdU) * 1.0 + 1e-4;
        float land = smoothstep(-aa, aa, sdU);
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; rigShade(vW + vec3(0.0, 0.01, 0.0), n, v, 60.0, dif, spec);
        float lum = clamp(dot(dif, vec3(0.3, 0.5, 0.2)) * 3.0, 0.0, 1.0);
        // ---- engraving
        // ocean: water-lining parallel to the coasts, fading offshore, over a fine hatch
        float wl = 0.0;
        for(int k = 1; k <= 3; k++){
          float d = sdU + float(k) * 0.011;
          wl = max(wl, lineAA(d, 0.0009) * (1.0 - float(k)*0.26));
        }
        float hatch = engr(vW.x * 70.0 + 0.4*sin(vW.z*9.0), 0.2, 0.08, 0.2) * 0.35;
        float ocean = max(wl, hatch * smoothstep(0.02, 0.09, -sdU));
        // land: diagonal hatching that rides the relief, contour lines on mountains
        float relief = m.b;
        float lh = engr((vW.x*0.7 + vW.z*0.7) * 85.0 + relief * 6.0, 0.3 + 0.7*relief, 0.06, 0.4) * 0.5;
        float contour = engr(relief * 7.0 + fbm3(vec3(q*6.0, 1.0))*0.6, 0.6, 0.04, 0.14) * smoothstep(0.08, 0.3, relief);
        float landL = max(lh, contour);
        float coastL = lineAA(sdU, 0.0022);
        // graticule: parallels (equator, tropics, polar circles, every 30°) and meridians every 30°
        float lat = ll.y; float lon = ll.x;
        float par = 0.0;
        par = max(par, lineAA((lat - 0.0) * degU, 0.0022));
        par = max(par, lineAA((abs(lat) - 23.44) * degU, 0.0012) * 0.7);
        par = max(par, lineAA((lat - 66.56) * degU, 0.0012) * 0.7);
        par = max(par, lineAA((mod(lat + 15.0, 30.0) - 15.0) * degU, 0.0008) * 0.45);
        float mer = lineAA(sin(radians(lon) * 6.0) * rr / 6.0, 0.0009) * 0.45 * smoothstep(0.05, 0.12, rr);
        float grat = max(par, mer);
        // the rim scale (degree ticks) just inside the brass
        float ang = atan(q.x, q.y);
        float ticks = lineAA(sin(ang * 180.0) * rr / 180.0, 0.0012) * step(uR - 0.06, rr) * step(rr, uR - 0.012);
        ticks = max(ticks, lineAA(rr - (uR - 0.065), 0.0012));
        // ---- colour
        vec3 oceanBase = vec3(0.0035, 0.0065, 0.016);
        vec3 landBase = vec3(0.03, 0.026, 0.02) * (0.8 + 0.4*relief);
        vec3 base = mix(oceanBase, landBase, land);
        float lines = mix(ocean * 0.55, landL * 0.8, land);
        // the reveal: the engraving lights up from the centre outward, a bright front leading
        float front = uReveal * 1.25;
        float rev = smoothstep(front, front - 0.18, rn);
        float edge = exp(-pow((rn - front + 0.06) / 0.05, 2.0)) * step(0.001, uReveal) * (1.0 - smoothstep(0.95, 1.0, uReveal));
        vec3 col = base * dif * 0.9;
        col += BONE * lines * dif * 0.7;
        col += BONE * coastL * dif * 1.1;
        col += GOLD * grat * dif * 0.5;
        // inner glow: the coasts and the graticule are lit from within
        vec3 glow = GOLD * (coastL * 0.12 + grat * 0.05 + lines * 0.014 + ticks * 0.07 + land * 0.004) + vec3(0.03, 0.06, 0.14) * 0.03 * (1.0 - land) * (0.4 + 0.6*ocean);
        col = col * (0.2 + 0.8*rev) + glow * 1.6 * uGlow * rev + GOLD * edge * 0.12 * (0.3 + coastL*2.0 + grat);
        col += spec * 0.25 * (0.3 + 0.7*(1.0-land));
        // ---- layers
        // fires: campfires spreading out of East Africa across the land
        if(uFires > 0.0){
          vec2 cell = floor(ll / vec2(3.2, 2.4));
          vec2 jit = vec2(hash12(cell), hash12(cell + 7.3));
          vec2 fl = (cell + 0.2 + 0.6*jit) * vec2(3.2, 2.4);
          vec4 fm = earthAt(fl);
          float onL = step(0.52, fm.r);
          float dAfr = length(vec2((fl.x - 36.0) * cos(radians(fl.y)), fl.y - 0.0));
          float reach = uFires * 210.0;
          float on = onL * smoothstep(reach, reach - 25.0, dAfr) * step(hash12(cell + 3.1), 0.55);
          // distance on the board to the fire point
          float rfl = (90.0 - fl.y) * degU; float afl = radians(fl.x - uLon0);
          vec2 pf = vec2(sin(afl), cos(afl)) * rfl;
          float d = length(q - pf);
          float flick = 0.7 + 0.3*sin(uTime*11.0 + hash12(cell)*30.0) * sin(uTime*7.3 + hash12(cell+1.0)*20.0);
          col += vec3(1.0, 0.45, 0.12) * on * flick * (exp(-d*d/0.00004) * 3.0 + exp(-d*d/0.0016) * 0.25);
        }
        // farms: a patchwork of hatched fields spreading out of the river valleys
        if(uFarms > 0.0){
          vec2 c2 = floor(ll / 1.4);
          float fert = smoothstep(0.03, 0.2, m.g) * land * step(abs(lat), 62.0);
          float dCres = min(min(length(vec2((lon - 44.0)*0.85, lat - 33.0)), length(vec2((lon - 112.0)*0.8, lat - 34.0)) + 18.0), length(vec2((lon + 95.0)*0.9, lat - 18.0)) + 30.0);
          float reach = uFarms * 160.0;
          float on = fert * smoothstep(reach, reach - 20.0, dCres);
          float dir = step(0.5, hash12(c2));
          float f = dir > 0.5 ? (vW.x * 0.7 + vW.z * 0.7) : (vW.x * 0.7 - vW.z * 0.7);
          float rows = engr(f * 260.0, 0.6, 0.15, 0.5);
          vec2 inC = fract(ll / 1.4);
          float border = 1.0 - smoothstep(0.0, 0.08, min(min(inC.x, inC.y), min(1.0 - inC.x, 1.0 - inC.y)));
          col += vec3(0.75, 0.62, 0.22) * on * (rows * 0.05 + border * 0.04) * (0.5 + 0.5*uGlow);
        }
        // cities: pinpoint lights where people live (brightest first)
        if(uCities > 0.0){
          vec2 c3 = floor(q / 0.011);
          vec2 pc = (c3 + 0.5 + 0.35*(vec2(hash12(c3), hash12(c3 + 5.1)) - 0.5)) * 0.011;
          vec4 cm = earthAt(llAt(pc));
          float dens = cm.g * step(0.5, cm.r);
          float thr = 1.0 - uCities;
          float on = smoothstep(thr, thr + 0.12, dens * (0.6 + 0.6*hash12(c3 + 2.2)));
          float d = length(q - pc);
          col += vec3(1.0, 0.82, 0.55) * on * (exp(-d*d/0.000006) * 2.4 + exp(-d*d/0.0003) * 0.08 * dens);
        }
        // soft contact shadows (pieces, hands)
        float occ = 1.0;
        for(int i = 0; i < NS; i++){
          vec4 s = uShadow[i];
          if(s.z <= 0.0) continue;
          float d = length(q - s.xy);
          occ *= 1.0 - s.w * exp(-d*d / (s.z*s.z));
        }
        col *= occ;
        // the lacquer mirrors the room: polished on the open sea, satin on the engraved land, matte in the cut lines
        float cut = clamp(max(max(lines, coastL), max(grat, ticks)), 0.0, 1.0);
        col += mirrorAt(vW, (1.0 - uMirrorK.w * cut) * mix(1.0, uMirrorW.z, land));
        col *= uDim;
        gl_FragColor = vec4(rigFog(col, vW), 1.0);
      }`,
  });
}

// ---------------------------------------------------------------- tiles
function tileMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...RIG, uVis: { value: 1 }, uDim: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aGlow; attribute float aPar; attribute float aMark;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vGlow; varying float vPar; varying float vMark;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vW = w.xyz; vO = position; vGlow = aGlow; vPar = aPar; vMark = aMark;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uVis, uDim;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vGlow; varying float vPar; varying float vMark;
      ${NOISE}
      ${RIG_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; rigShade(vW, n, v, 50.0, dif, spec);
        // ivory tiles, every other one a shade warmer; the special squares are gilt-edged
        vec3 ivory = mix(vec3(0.55, 0.5, 0.42), vec3(0.62, 0.54, 0.4), vPar);
        float top = smoothstep(0.6, 0.9, n.y);
        // engraved double border on the top face (local x along the track, z across, in -0.5..0.5)
        vec2 e = 0.5 - abs(vO.xz);
        float b1 = 1.0 - smoothstep(0.0, 0.012, abs(min(e.x, e.y) - 0.07));
        float b2 = 1.0 - smoothstep(0.0, 0.008, abs(min(e.x, e.y) - 0.1));
        float border = max(b1, b2*0.7) * top;
        vec3 gold = vec3(1.0, 0.7, 0.32);
        vec3 col = ivory * (dif * 1.1 + uBoardGlow * 0.5);
        col = mix(col, vec3(0.05, 0.035, 0.02) * dif * 4.0, border * (1.0 - vMark));
        col += gold * border * vMark * (dif * 3.0 + 0.04);
        col += spec * 0.5;
        // passed / lit squares: gilt glow
        col += gold * vGlow * (0.25 * top + 0.6 * border + 0.05);
        col *= uDim * uVis;
        gl_FragColor = vec4(rigFog(col, vW), 1.0);
      }`,
  });
}

function track2Material() {
  return new THREE.ShaderMaterial({
    uniforms: { uFogD: RIG.uFogD },
    vertexShader: /* glsl */ `
      attribute float aOn; attribute float aGlow;
      varying vec2 vUv; varying float vOn; varying float vGlow; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vW = w.xyz; vUv = uv; vOn = aOn; vGlow = aGlow;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFogD;
      varying vec2 vUv; varying float vOn; varying float vGlow; varying vec3 vW;
      void main(){
        if(vOn <= 0.001) discard;
        vec2 e = 0.5 - abs(vUv - 0.5);
        float m = min(e.x, e.y);
        float frame = 1.0 - smoothstep(0.0, 0.03, abs(m - 0.07));
        float inner = smoothstep(0.07, 0.2, m) * 0.12;
        vec3 cher = vec3(0.24, 0.48, 1.0);
        vec3 col = cher * (frame * 1.3 + inner * 0.4) * vOn * (1.0 + 2.5*vGlow) + vec3(0.8, 0.9, 1.0) * frame * vGlow * 2.0;
        float d = length(cameraPosition - vW);
        col *= exp(-d * uFogD * 0.5);
        // the further it climbs from NOW, the fainter (the path is a hard call)
        col *= mix(1.0, 0.4, smoothstep(1.2, 4.4, length(vW.xz)));
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}


// ---------------------------------------------------------------- flames
function flameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: RIG.uTime, uFogD: RIG.uFogD, uGutter: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 aPos; attribute float aSeed; attribute float aLevel;
      varying vec2 vUv; varying float vLevel; varying float vSeed; varying float vDist;
      uniform float uTime, uGutter;
      ${NOISE}
      void main(){
        float lv = aLevel;
        vLevel = lv; vSeed = aSeed; vUv = uv;
        // flicker: size and sway from noise of time
        float n1 = vnoise(vec3(uTime * 6.0, aSeed * 40.0, 0.0));
        float n2 = vnoise(vec3(uTime * 13.0, aSeed * 17.0, 3.0));
        float g = uGutter;
        float h = (0.085 + 0.03*n1) * (0.55 + 0.45*min(lv, 2.0)) * (1.0 - 0.55*g*(0.6 + 0.4*n2));
        float w = 0.032 * (0.7 + 0.3*min(lv, 2.0));
        vec4 c = viewMatrix * vec4(aPos, 1.0);
        float sway = (n2 - 0.5) * 0.25 * (1.0 + 2.0*g);
        vec2 off = vec2((position.x + sway * position.y) * w, position.y * h);
        // keep the flame upright in view space
        vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 rightV = normalize(cross(upV, vec3(0.0, 0.0, 1.0)));
        c.xyz += rightV * off.x + upV * off.y;
        vDist = -c.z;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vLevel; varying float vSeed; varying float vDist;
      uniform float uFogD;
      void main(){
        if(vLevel <= 0.001) discard;
        // teardrop: x in -1..1, y in 0..1 (base to tip)
        vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
        float wid = sqrt(max(0.0, p.y)) * (1.0 - p.y) * 1.9 + 0.02;
        float d = abs(p.x) / max(wid, 1e-3);
        float body = (1.0 - smoothstep(0.55, 1.0, d)) * smoothstep(0.0, 0.08, p.y) * (1.0 - smoothstep(0.85, 1.0, p.y));
        float core = (1.0 - smoothstep(0.0, 0.5, d)) * smoothstep(0.05, 0.2, p.y) * (1.0 - smoothstep(0.3, 0.6, p.y));
        vec3 col = vec3(1.0, 0.42, 0.1) * body * 5.0 + vec3(1.0, 0.85, 0.6) * core * 12.0;
        col += vec3(0.2, 0.35, 1.0) * (1.0 - smoothstep(0.0, 0.12, p.y)) * (1.0 - smoothstep(0.3, 0.8, d)) * 3.0;
        col *= min(vLevel, 2.5);
        col *= exp(-vDist * uFogD * 0.35);
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uFogD: RIG.uFogD },
    vertexShader: /* glsl */ `
      attribute vec3 aPos; attribute float aLevel; attribute float aSize;
      varying vec2 vUv; varying float vLevel; varying float vDist;
      void main(){
        vec4 c = viewMatrix * vec4(aPos, 1.0);
        c.xy += position.xy * aSize;
        vUv = uv; vLevel = aLevel; vDist = -c.z;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vLevel; varying float vDist; uniform float uFogD;
      void main(){
        float r = length(vUv - 0.5) * 2.0;
        float g = exp(-r*r*5.0) * 0.12 + exp(-r*r*40.0) * 0.25;
        vec3 col = vec3(1.0, 0.55, 0.2) * g * vLevel * (1.0 - smoothstep(0.85, 1.0, r));
        col *= exp(-vDist * uFogD * 0.3);
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function waxMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...RIG },
    vertexShader: /* glsl */ `
      attribute float aLevel; attribute float aTop;
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vLevel; varying float vTop;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vW = w.xyz; vO = position; vLevel = aLevel; vTop = aTop;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO; varying float vLevel; varying float vTop;
      ${NOISE}
      ${RIG_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; rigShade(vW, n, v, 20.0, dif, spec);
        vec3 wax = vec3(0.72, 0.64, 0.52);
        vec3 col = wax * dif * 0.9 + spec * 0.2;
        // the flame lights the wax from inside near the top (subsurface)
        float up = smoothstep(-0.4, 0.0, vO.y);
        col += vec3(1.0, 0.5, 0.18) * up * up * vLevel * 0.35;
        gl_FragColor = vec4(rigFog(col, vW), 1.0);
      }`,
  });
}

function smokeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: RIG.uTime, uFogD: RIG.uFogD, uSmokeCol: { value: new THREE.Color(0.32, 0.4, 0.55) } },
    vertexShader: /* glsl */ `
      attribute vec3 aPos; attribute float aSeed; attribute float aSmoke; attribute float aEmber;
      varying vec2 vUv; varying float vSmoke; varying float vEmber; varying float vSeed; varying float vDist;
      void main(){
        vUv = uv; vSmoke = aSmoke; vEmber = aEmber; vSeed = aSeed;
        // a ribbon that faces the camera about the vertical
        vec3 toCam = cameraPosition - aPos; toCam.y = 0.0;
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(toCam + vec3(1e-4))));
        float H = 0.62, W = 0.09;
        vec3 w = aPos + side * position.x * W + vec3(0.0, position.y * H, 0.0);
        vec4 c = viewMatrix * vec4(w, 1.0);
        vDist = -c.z;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFogD; uniform vec3 uSmokeCol;
      varying vec2 vUv; varying float vSmoke; varying float vEmber; varying float vSeed; varying float vDist;
      void main(){
        float y = vUv.y;
        float x = vUv.x * 2.0 - 1.0;
        float t = uTime;
        // a thread of smoke that curls more as it rises, and spreads
        float off = (0.28 * sin(y * 6.0 + t * 1.1 + vSeed * 20.0) * y + 0.18 * sin(y * 13.0 - t * 1.7 + vSeed * 7.0) * y * y) / 0.09 * 0.09;
        float w = 0.025 + 0.22 * y;
        float d = (x - off * 1.6) / w;
        float a = exp(-d * d) * smoothstep(0.0, 0.04, y) * pow(max(1.0 - y, 0.0), 1.6) * vSmoke;
        vec3 col = uSmokeCol * a * 0.55;
        // the last ember on the wick
        float e = exp(-(x * x * 900.0 + pow((y - 0.012) / 0.012, 2.0)));
        col += vec3(1.0, 0.32, 0.06) * e * vEmber * (2.4 + 0.6 * sin(t * 3.0 + vSeed * 9.0));
        col *= exp(-vDist * uFogD * 0.3);
        if(col.r + col.g + col.b < 1e-5) discard;
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function beamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0.5 }, uTime: RIG.uTime, uCol: { value: new THREE.Color(0.32, 0.46, 0.85) }, uNear: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vO = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uI, uTime, uNear; uniform vec3 uCol;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        float f = abs(dot(normalize(vN), v));
        // (uNear, TableParams.beamNear: the shell fades out within uNear m of the lens, so a camera that passes through
        // it gains its near wall little by little as it moves away instead of in one frame; 0 = off)
        float nearK = uNear > 0.0 ? smoothstep(0.0, uNear, length(cameraPosition - vW)) : 1.0;
        float edge = pow(f, 1.6);
        float h = clamp((vO.y + 0.5), 0.0, 1.0);
        float streak = 0.75 + 0.5 * fbm3(vec3(atan(vO.x, vO.z) * 3.0, vO.y * 2.0 - uTime*0.03, uTime*0.02));
        vec3 col = uCol * edge * streak * uI * 0.08 * (0.35 + 0.65*h) * nearK;
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function moonMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...RIG, uI: { value: 0 } },
    vertexShader: VERT_W,
    fragmentShader: /* glsl */ `
      uniform float uI;
      varying vec3 vW; varying vec3 vN; varying vec3 vO;
      ${NOISE}
      ${RIG_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 p = normalize(vO);
        // maria and craters: engraved contours on a pale disc, lit from above-left
        float mar = smoothstep(0.45, 0.62, fbm3(p * 2.2 + 3.0));
        float crat = 0.0;
        for(int k = 0; k < 3; k++){
          vec3 c = floor(p * (5.0 + float(k)*4.0));
          vec3 cp = (c + 0.5 + 0.3*(vec3(hash13(c), hash13(c+1.7), hash13(c+3.1)) - 0.5)) / (5.0 + float(k)*4.0);
          float d = length(p - normalize(cp)) * (5.0 + float(k)*4.0);
          crat = max(crat, (1.0 - smoothstep(0.0, 0.05, abs(d - 0.32))) * step(0.5, hash13(c + 9.0)));
        }
        float key = clamp(dot(n, normalize(vec3(-0.5, 0.6, 0.6))) * 0.8 + 0.25, 0.0, 1.0);
        float lines = engr(fbm3(p*3.0) * 9.0, key, 0.03, 0.25);
        vec3 col = vec3(0.75, 0.78, 0.85) * (0.12 + 0.88*key) * (1.0 - 0.35*mar);
        col += vec3(0.9) * (lines * 0.25 + crat * 0.5) * key;
        col *= uI * 0.9;
        float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
        col += vec3(0.4, 0.55, 1.0) * rim * uI * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function lightEdgeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...RIG, uGlow: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vNo;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vNo = normal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      varying vec3 vW; varying vec3 vN; varying vec3 vNo;
      ${NOISE}
      ${RIG_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        vec3 dif, spec; rigShade(vW, n, v, 160.0, dif, spec);
        // the new player's chair: black glass, nearly no fill; its rounded edges (the bevels, where the
        // object-space normal leaves the box axes) catch a thin Cherenkov line, so it reads as a cut,
        // carved shape and the figure of light separates from it
        vec3 no = abs(normalize(vNo));
        float axisK = max(max(no.x, no.y), no.z);
        float edge = 1.0 - smoothstep(0.78, 0.99, axisK);
        vec3 col = vec3(0.0025, 0.003, 0.005) * dif * 3.0 + spec * 1.4;
        float rim = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 5.0);
        vec3 cher = vec3(0.24, 0.48, 1.0);
        col += cher * uGlow * (edge * (0.75 + 0.9 * rim + 0.45 * pow(max(dot(n, v), 0.0), 2.0)) + rim * 0.1 * (1.0 - edge));
        gl_FragColor = vec4(rigFog(col, vW), 1.0);
      }`,
  });
}

// =============================================================== cameras
export interface CamPose {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov: number;
  focus: number;
  aperture: number;
}
const pose = (pos: THREE.Vector3, tgt: THREE.Vector3, fov: number, aperture = 0.03, focus?: number): CamPose => ({
  pos,
  tgt,
  fov,
  aperture,
  focus: focus ?? pos.distanceTo(tgt),
});
export const CAM = {
  wide(P = false): CamPose {
    return P
      ? pose(new THREE.Vector3(0, 4.2, 9.6), new THREE.Vector3(0, 1.1, -1.4), 52, 0.03)
      : pose(new THREE.Vector3(0, 2.9, 8.6), new THREE.Vector3(0, 0.95, -1.2), 36, 0.035);
  },
  topDown(P = false, h?: number): CamPose {
    const hh = h ?? (P ? 12.5 : 8.2);
    return pose(new THREE.Vector3(0, hh, 0.001), new THREE.Vector3(0, 0, 0), P ? 30 : 38, 0.01, hh);
  },
  overApe(P = false): CamPose {
    const s = TRACK[0].p;
    return pose(new THREE.Vector3(s.x - 0.25, 0.75, s.z + 1.55), new THREE.Vector3(s.x + 0.25, 0.02, s.z - 0.35), P ? 58 : 40, 0.02);
  },
  square(i: number, P = false, d = 0.9): CamPose {
    const p = squarePos(i);
    const tan = squareTangent(i);
    const o = p.clone().setY(0).normalize();
    const pos = p.clone().addScaledVector(tan, -d * 0.8).addScaledVector(o, d * 0.55).setY(GT.tileY + d * 0.38);
    return pose(pos, p.clone().setY(GT.tileY + 0.04), P ? 56 : 38, 0.012);
  },
  mask(id: GodId, P = false): CamPose {
    const m = maskRest(id);
    const flat = m.fwd.clone().setY(0).normalize();
    const pos = m.pos.clone().addScaledVector(flat, P ? 4.6 : 3.9).setY(m.pos.y - 0.55);
    return pose(pos, m.pos.clone(), P ? 50 : 36, 0.04);
  },
  seat(id: GodId, P = false): CamPose {
    const a = SEAT_ANGLE[id];
    const pos = at(a, 4.1, 2.1);
    return pose(pos, new THREE.Vector3(0, 0, 0).lerp(at(a, 0.6, 0), 0.4), P ? 58 : 42, 0.03);
  },
  orbit(az: number, el: number, dist: number, tgt = new THREE.Vector3(0, 0, 0), fov = 38): CamPose {
    const pos = new THREE.Vector3(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist).add(tgt);
    return pose(pos, tgt.clone(), fov, 0.03);
  },
};
export function lerpCam(a: CamPose, b: CamPose, u: number): CamPose {
  return {
    pos: a.pos.clone().lerp(b.pos, u),
    tgt: a.tgt.clone().lerp(b.tgt, u),
    fov: a.fov + (b.fov - a.fov) * u,
    focus: a.focus + (b.focus - a.focus) * u,
    aperture: a.aperture + (b.aperture - a.aperture) * u,
  };
}
export function shoot(cin: Cinema, p: CamPose, o: { shake?: THREE.Vector3; roll?: number } = {}) {
  const pos = o.shake ? p.pos.clone().add(o.shake) : p.pos;
  cin.shot(pos, p.tgt, { fov: p.fov, focus: p.focus, aperture: p.aperture, roll: o.roll });
}

// =============================================================== masks
export interface MaskPose {
  light?: number;
  lean?: number;
  peer?: number;
  laugh?: number;
  recoil?: number;
  turnTo?: THREE.Vector3Like;
  turn?: number;
  glow?: number;
  shake?: number;
  /** human masks: a source they look into (world point) and its light (colour x power); it lights the face from
   *  that side, with a glaze highlight (the outro: the AI's cube). Omitted = none */
  src?: THREE.Vector3Like;
  srcCol?: THREE.Color;
  /** human masks: a lit box their glaze mirrors (world centre, half extents, radiance; the outro's close: the AI's cube,
   *  traced in the porcelain as a small bright cube). Omitted = none */
  mirror?: { centre: THREE.Vector3Like; half: THREE.Vector3Like; col: THREE.Color };
  /** human masks: the source light's wrap round the face (0 = a hard terminator; default 0.25) and the glaze's crazing
   *  (0..1; it reads only at a close) */
  srcWrap?: number;
  craze?: number;
  /** human masks: the AO lifted toward the shell's rolled rim (0..1; a close's cheat: the rim's fillet baked as a dark stain) */
  aoLift?: number;
}
export interface MaskState {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  fwd: THREE.Vector3;
  eyes: [THREE.Vector3, THREE.Vector3];
}
/** a mask's anchor (the chain point above it) and its rest orientation */
function maskFrame(id: GodId) {
  const a = SEAT_ANGLE[id];
  const def = maskInfo(id);
  const anchor = at(a, GT.maskR, GT.maskY + def.top);
  // face the table centre, tipped down to look at the board
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + Math.PI);
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.2);
  return { anchor, quat: yaw.multiply(pitch), def };
}
export function maskRest(id: GodId): MaskState {
  const { anchor, quat, def } = maskFrame(id);
  const pos = new THREE.Vector3(0, -def.top, 0).applyQuaternion(quat).add(anchor);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
  const e = (s: number) => new THREE.Vector3(s * def.eye.x, def.eye.y - def.top, def.eye.z).applyQuaternion(quat).add(anchor);
  return { pos, quat, fwd, eyes: [e(-1), e(1)] };
}

/**
 * the carved human masks' chains (sweep 10 round 4): brass, so each mask reads as a thing hung over the table and not a
 * face afloat. `r` = radius (m), `col` = the brass, `k` = brightness at the mask's light 1, `link` = one link's length (m;
 * alternate links read brighter, as a chain's do), `fade` = the height over the mask at which it has sunk into the dark (m).
 */
const HUMAN_CHAIN = { r: 0.022, col: new THREE.Color(0.62, 0.43, 0.17), k: 0.5, link: 0.11, fade: 3.4 };
function humanChainMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uCol: { value: HUMAN_CHAIN.col.clone() } },
    vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uK; uniform vec3 uCol; varying vec3 vP; varying vec3 vN;
      void main(){
        // (the cylinder is 9 m long, centred: its foot is at local y = -4.5)
        float h = vP.y + 4.5;
        float link = 0.55 + 0.45 * smoothstep(0.3, 0.7, abs(fract(h / ${HUMAN_CHAIN.link.toFixed(3)}) - 0.5) * 2.0);
        float round = 0.35 + 0.65 * max(normalize(vN).z, 0.0);
        float fade = 1.0 - smoothstep(0.0, ${HUMAN_CHAIN.fade.toFixed(2)}, h);
        gl_FragColor = vec4(uCol * uK * link * round * fade * fade, 1.0);
      }`,
  });
}
/** the human masks hang beside each god's mask (a little round the table from it), lower and smaller */
const HUMAN_DA = 0.42;
const HUMAN_S = 0.82;
function humanFrame(id: GodId) {
  const a = SEAT_ANGLE[id] + HUMAN_DA;
  const def = maskInfo('human');
  const anchor = at(a, GT.maskR - 0.3, GT.maskY - 0.25 + def.top * HUMAN_S);
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + Math.PI);
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.22);
  return { anchor, quat: yaw.multiply(pitch), def };
}
/** a human mask's pose when fully lowered in (show = 1), before any laugh or lean: a still frame for a camera */
export function humanRest(id: GodId): MaskState {
  const { anchor, quat, def } = humanFrame(id);
  const pos = new THREE.Vector3(0, -def.top * HUMAN_S, 0).applyQuaternion(quat).add(anchor);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
  const e = (sx: number) => new THREE.Vector3(sx * def.eye.x, def.eye.y - def.top, def.eye.z).multiplyScalar(HUMAN_S).applyQuaternion(quat).add(anchor);
  return { pos, quat, fwd, eyes: [e(-1), e(1)] };
}

interface MaskObj {
  id: GodId;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  def: MaskInfo;
  state: MaskState;
  chains: THREE.Group;
  scale: number;
  /** a carved human mask's brass chains (their light follows the mask's) */
  chainMat?: THREE.ShaderMaterial;
}

// =============================================================== the hero
export interface TableParams {
  t: number;
  hall?: number;
  moonShaft?: number;
  /** the oculus beam's shell fades out within this many metres of the lens (0 = off, the default): for a camera that passes through it */
  beamNear?: number;
  candles?: number;
  candle?: (c: CandleInfo, i: number) => number;
  candleVisible?: (c: CandleInfo, i: number) => boolean;
  flare?: number;
  gutter?: number;
  board?: number;
  boardReveal?: number;
  track?: number;
  trail?: number;
  squareLight?: (i: number) => number;
  track2?: number;
  track2Light?: (i: number) => number;
  layers?: { fires?: number; farms?: number; cities?: number; moon?: number };
  masks?: Partial<Record<GodId, MaskPose>>;
  plates?: Partial<Record<SeatId, number>>;
  plateStand?: Partial<Record<SeatId, number>>;
  plateFace?: Partial<Record<SeatId, THREE.Vector3Like>>;
  apeSeat?: number;
  newChair?: number;
  newChairGlow?: number;
  /** how far the eighth chair is turned from the table while it is out in the dark (rad; default 0.6): newChairAt's `turn` */
  newChairTurn?: number;
  lights?: { pos: THREE.Vector3Like; color: THREE.Color; power: number; range?: number }[];
  shadows?: { x: number; z: number; r: number; k?: number }[];
  dust?: number;
  humans?: Partial<Record<GodId, MaskPose & { show?: number }>>;
  smoke?: number;
  smokeOf?: (c: CandleInfo, i: number) => number;
  ember?: number;
  boardCold?: number;
}

const ZERO_M4 = new THREE.Matrix4().makeScale(0, 0, 0);
const nz = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
};

export class GodTable {
  readonly root = new THREE.Group();
  /** real point lights mirroring the candles (for MeshStandardMaterial objects) */
  readonly std = new THREE.Group();
  private board!: THREE.Mesh;
  private boardMat!: THREE.ShaderMaterial;
  /** the lacquer's mirror: the board and the wood ring reflect the room (dials: LACQUER in heroes/ay-lacquer.ts) */
  readonly lacquer = new PlaneMirror(GT.topY);
  private tiles!: THREE.InstancedMesh;
  private tileGlow!: THREE.InstancedBufferAttribute;
  private tileMat!: THREE.ShaderMaterial;
  private labels: Text3D[] = [];
  private t2!: THREE.InstancedMesh;
  private t2On!: THREE.InstancedBufferAttribute;
  private t2Glow!: THREE.InstancedBufferAttribute;
  private masks = new Map<GodId, MaskObj>();
  private humanMasks = new Map<GodId, MaskObj>();
  private smoke!: THREE.Mesh;
  private smokeAmt!: THREE.InstancedBufferAttribute;
  private emberAmt!: THREE.InstancedBufferAttribute;
  private flames!: THREE.Mesh;
  private flameLevel!: THREE.InstancedBufferAttribute;
  private flameMat!: THREE.ShaderMaterial;
  private halos!: THREE.Mesh;
  private haloLevel!: THREE.InstancedBufferAttribute;
  private wax!: THREE.InstancedMesh;
  private waxRest: THREE.Matrix4[] = [];
  private waxHidden: boolean[] = [];
  private waxLevel!: THREE.InstancedBufferAttribute;
  private beam!: THREE.Mesh;
  private beamMat!: THREE.ShaderMaterial;
  private moon!: THREE.Mesh;
  private moonMat!: THREE.ShaderMaterial;
  private hallGroup = new THREE.Group();
  private hallMats: THREE.ShaderMaterial[] = [];
  private plates = new Map<SeatId, { text: Text3D; base: THREE.Color; mesh: THREE.Mesh; mat: THREE.ShaderMaterial }>();
  private stands = new Map<SeatId, { group: THREE.Group; flap: THREE.Group; text: Text3D; mat: THREE.ShaderMaterial }>();
  private newChair!: THREE.Group;
  private newChairMat!: THREE.ShaderMaterial;
  private dust!: Dust;
  private stdLights: THREE.PointLight[] = [];
  private nowMed!: THREE.Mesh;
  private nowMat!: THREE.ShaderMaterial;
  readonly ready: Promise<void>;

  constructor(readonly cin: Cinema) {
    this.root.name = 'godtable';
    this.ready = this.build();
  }

  private async build() {
    // ---- the board (planisphere)
    const earth = buildEarth(2048, 1024);
    const tex = new THREE.DataTexture(earth.data, 2048, 1024, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.boardMat = boardMaterial(tex, this.lacquer);
    const bg = new THREE.CircleGeometry(GT.boardR, 160);
    bg.rotateX(-Math.PI / 2);
    this.board = new THREE.Mesh(bg, this.boardMat);
    this.lacquer.attach(this.board);
    this.root.add(this.board);

    // ---- the table: brass ring, wood ring, moulded edge, pedestal
    const brass = surfaceMaterial({ mode: 'brass', base: 0x6b4a22, line: 0xffd7a0, shin: 60, specK: 2.2, freq: 140 });
    const wood = surfaceMaterial({ mode: 'wood', base: 0x1a0f08, line: 0xc89a62, shin: 70, specK: 1.4, freq: 64 });
    const ringProfile = [
      new THREE.Vector2(GT.ringR[0], -0.01),
      new THREE.Vector2(GT.ringR[0], 0.008),
      new THREE.Vector2(GT.ringR[0] + 0.03, 0.016),
      new THREE.Vector2(GT.ringR[1] - 0.03, 0.016),
      new THREE.Vector2(GT.ringR[1], 0.006),
      new THREE.Vector2(GT.ringR[1], -0.01),
    ];
    const ring = new THREE.Mesh(new THREE.LatheGeometry(ringProfile, 220), brass);
    this.root.add(ring);
    const top = new THREE.RingGeometry(GT.ringR[1] - 0.005, GT.R, 220, 3);
    top.rotateX(-Math.PI / 2);
    // the flat top of the wood ring is lacquered too (its own material: the moulded edge and the pedestal stay plain)
    const woodTop = surfaceMaterial({ mode: 'wood', base: 0x1a0f08, line: 0xc89a62, shin: 70, specK: 1.4, freq: 64, mirror: this.lacquer });
    const topMesh = new THREE.Mesh(top, woodTop);
    this.lacquer.attach(topMesh);
    this.root.add(topMesh);
    const edge = [
      new THREE.Vector2(GT.R, 0.0),
      new THREE.Vector2(GT.R + 0.03, -0.02),
      new THREE.Vector2(GT.R + 0.04, -0.07),
      new THREE.Vector2(GT.R + 0.01, -0.1),
      new THREE.Vector2(GT.R + 0.03, -0.16),
      new THREE.Vector2(GT.R - 0.02, -0.26),
      new THREE.Vector2(GT.R - 0.25, -0.3),
      new THREE.Vector2(0.9, -0.34),
      new THREE.Vector2(0.75, -0.5),
      new THREE.Vector2(0.62, -0.62),
      new THREE.Vector2(0.55, -0.9),
      new THREE.Vector2(0.62, -1.05),
      new THREE.Vector2(1.1, -1.2),
      new THREE.Vector2(1.25, GT.floorY + 0.06),
      new THREE.Vector2(1.3, GT.floorY),
    ];
    this.root.add(new THREE.Mesh(new THREE.LatheGeometry(edge, 200), wood));

    // ---- track tiles (instanced) and their labels
    this.tileMat = tileMaterial();
    const tg = new THREE.BoxGeometry(1, 0.016, 1, 1, 1, 1);
    tg.translate(0, -0.008, 0);
    const n = TRACK.length - 1;
    this.tiles = new THREE.InstancedMesh(tg, this.tileMat, n);
    const par = new Float32Array(n);
    const mark = new Float32Array(n);
    this.tileGlow = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const s = TRACK[i];
      const ang = Math.atan2(s.tan.x, s.tan.z) - Math.PI / 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      m4.compose(s.p, q, new THREE.Vector3(s.size * TILE_W, 1, s.size * TILE_D));
      this.tiles.setMatrixAt(i, m4);
      par[i] = i % 2;
      mark[i] = s.mark ? 1 : 0;
    }
    tg.setAttribute('aPar', new THREE.InstancedBufferAttribute(par, 1));
    tg.setAttribute('aMark', new THREE.InstancedBufferAttribute(mark, 1));
    tg.setAttribute('aGlow', this.tileGlow);
    this.root.add(this.tiles);
    const waits: Promise<void>[] = [];
    const ink = new THREE.Color(0.05, 0.035, 0.022);
    for (let i = 0; i < n; i++) {
      const s = TRACK[i];
      const ang = Math.atan2(s.tan.x, s.tan.z);
      const mk = s.mark;
      const word = mk && mk !== 'start' && mk !== 'now' ? TABLE.marks[mk].word : '';
      const str = mk === 'start' ? TABLE.start.join('\n') : word ? `${s.label}\n${word}` : s.label;
      const fs = s.size * (mk === 'start' ? 0.135 : s.label.length > 7 ? 0.165 : 0.2);
      const t = text3d(str, { font: 'serifBold', size: fs, color: ink, anchorX: 'center', anchorY: 'middle', align: 'center', lineHeight: 1.05 });
      // lying on the tile, reading along the track, upright when seen from the rim
      t.rotation.order = 'YXZ';
      t.rotation.set(-Math.PI / 2, ang - Math.PI / 2, 0);
      // on the rim side of the tile, so a piece standing in the middle never hides it from the rim
      // (across the track exactly: the spiral's radial direction leans a little along it)
      const across = s.out.clone().addScaledVector(s.tan, -s.out.dot(s.tan)).normalize();
      const L = LABEL_BOX;
      t.position.copy(s.p).addScaledVector(across, s.size * TILE_D * (L.from + L.to) / 2).setY(GT.tileY + 0.0015);
      this.root.add(t);
      this.labels.push(t);
      // shrunk to fit inside the tile's engraved inner border, whatever the number
      waits.push(whenSynced(t).then(() => void fit3d(t, s.size * TILE_W * 2 * L.half, s.size * TILE_D * (L.to - L.from))));
    }
    // NOW: a raised gilt medallion
    this.nowMat = surfaceMaterial({ mode: 'brass', base: 0x8a6428, line: 0xffe2b0, shin: 80, specK: 2.6, freq: 90 });
    const med = new THREE.CylinderGeometry(0.31, 0.33, 0.03, 96);
    med.translate(0, 0.015, 0);
    this.nowMed = new THREE.Mesh(med, this.nowMat);
    this.root.add(this.nowMed);
    const nowT = text3d(TABLE.now, { font: 'serifBold', size: 0.15, color: ink, letterSpacing: 0.08 });
    nowT.rotation.x = -Math.PI / 2;
    nowT.position.set(0, 0.0315, 0.0);
    this.root.add(nowT);
    waits.push(whenSynced(nowT));

    // ---- the bright second spiral (instanced light frames)
    const m2 = TRACK2.length;
    const pg = new THREE.PlaneGeometry(1, 1);
    pg.rotateX(-Math.PI / 2);
    this.t2On = new THREE.InstancedBufferAttribute(new Float32Array(m2), 1);
    this.t2Glow = new THREE.InstancedBufferAttribute(new Float32Array(m2), 1);
    pg.setAttribute('aOn', this.t2On);
    pg.setAttribute('aGlow', this.t2Glow);
    this.t2 = new THREE.InstancedMesh(pg, track2Material(), m2);
    for (let i = 0; i < m2; i++) {
      const s = TRACK2[i];
      const fwd = s.tan.clone();
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(up, fwd).normalize();
      const nup = new THREE.Vector3().crossVectors(fwd, side).normalize();
      const mm = new THREE.Matrix4().makeBasis(side, nup, fwd);
      q.setFromRotationMatrix(mm);
      const p = s.p.clone();
      if (i === 0) p.y += 0.035;
      m4.compose(p, q, new THREE.Vector3(i === 0 ? 0.72 : s.size * 0.86, 1, i === 0 ? 0.72 : s.size * 0.9));
      this.t2.setMatrixAt(i, m4);
    }
    this.t2.frustumCulled = false;
    this.t2.renderOrder = 2;
    this.root.add(this.t2);

    // ---- seats
    this.buildSeats(waits);

    // ---- masks (and the human masks that join them in the outro)
    for (const g of GODS) this.masks.set(g, this.makeMask(g, g, GOD_COLOR[g], false));
    const humanGeo = mask3DGeometry('human');
    for (const g of GODS) {
      const M = this.makeMask(g, 'human', new THREE.Color(0.5, 0.7, 1.0), true, humanGeo);
      M.pivot.visible = M.chains.visible = false;
      this.humanMasks.set(g, M);
    }

    // ---- smoke from the wicks (the candles out)
    this.buildSmoke();

    // ---- candles: wax, flames, halos
    const nc = CANDLES.length;
    const cg = new THREE.CylinderGeometry(1, 1.04, 1, 16, 1);
    cg.translate(0, -0.5, 0);
    this.waxLevel = new THREE.InstancedBufferAttribute(new Float32Array(nc), 1);
    cg.setAttribute('aLevel', this.waxLevel);
    cg.setAttribute('aTop', new THREE.InstancedBufferAttribute(new Float32Array(nc), 1));
    this.wax = new THREE.InstancedMesh(cg, waxMaterial(), nc);
    for (let i = 0; i < nc; i++) {
      const c = CANDLES[i];
      m4.compose(c.pos.clone().setY(c.pos.y - 0.012), new THREE.Quaternion(), new THREE.Vector3(c.r, c.h, c.r));
      this.wax.setMatrixAt(i, m4);
      this.waxRest.push(m4.clone());
      this.waxHidden.push(false);
    }
    this.root.add(this.wax);
    const fq = new THREE.PlaneGeometry(2, 1, 1, 1);
    fq.translate(0, 0.5, 0);
    const flameGeo = new THREE.InstancedBufferGeometry();
    flameGeo.index = fq.index;
    flameGeo.setAttribute('position', fq.getAttribute('position'));
    flameGeo.setAttribute('uv', fq.getAttribute('uv'));
    const aPos = new Float32Array(nc * 3);
    const aSeed = new Float32Array(nc);
    const aSize = new Float32Array(nc);
    CANDLES.forEach((c, i) => {
      aPos.set([c.pos.x, c.pos.y, c.pos.z], i * 3);
      aSeed[i] = c.seed;
      aSize[i] = c.kind === 'hall' ? 0.5 : 0.36;
    });
    this.flameLevel = new THREE.InstancedBufferAttribute(new Float32Array(nc), 1);
    flameGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
    flameGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    flameGeo.setAttribute('aLevel', this.flameLevel);
    flameGeo.instanceCount = nc;
    this.flameMat = flameMaterial();
    this.flames = new THREE.Mesh(flameGeo, this.flameMat);
    this.flames.frustumCulled = false;
    this.flames.renderOrder = 5;
    this.root.add(this.flames);
    const hq = new THREE.PlaneGeometry(1, 1);
    const haloGeo = new THREE.InstancedBufferGeometry();
    haloGeo.index = hq.index;
    haloGeo.setAttribute('position', hq.getAttribute('position'));
    haloGeo.setAttribute('uv', hq.getAttribute('uv'));
    const hPos = new Float32Array(nc * 3);
    CANDLES.forEach((c, i) => hPos.set([c.pos.x, c.pos.y + 0.05, c.pos.z], i * 3));
    this.haloLevel = new THREE.InstancedBufferAttribute(new Float32Array(nc), 1);
    haloGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(hPos, 3));
    haloGeo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 1));
    haloGeo.setAttribute('aLevel', this.haloLevel);
    haloGeo.instanceCount = nc;
    this.halos = new THREE.Mesh(haloGeo, haloMaterial());
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 4;
    this.root.add(this.halos);
    // stands: iron candelabra under each mask, pricket stands in the hall
    this.buildStands();

    // ---- the hall
    this.buildHall();

    // ---- the Moon over the table
    this.moonMat = moonMaterial();
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 64, 48), this.moonMat);
    this.root.add(this.moon);

    // ---- motes in the shaft
    this.dust = new Dust(this.cin.lensUniforms, 1400, new THREE.Vector3(7, 9, 7), new THREE.Color(0.55, 0.62, 0.9));
    this.dust.points.position.set(0, 3.2, 0);
    this.root.add(this.dust.points);

    // ---- real lights for standard materials
    for (let i = 0; i < 8; i++) {
      const L = new THREE.PointLight(0xffa060, 0, 0, 2);
      this.stdLights.push(L);
      this.std.add(L);
    }
    this.root.add(this.std);

    await Promise.all(waits);
  }

  private makeMask(id: GodId, key: MaskKey, col: THREE.Color, human: boolean, geo?: THREE.BufferGeometry): MaskObj {
    const info = maskInfo(key);
    const k = human ? HUMAN_S : 1;
    // a sculpted head (heroes/ay-masks.ts); its mouth glows from inside when it laughs
    const d3 = MASK3D[key];
    const mat = maskMaterial3D({ look: d3.look, eye: d3.eye, jaw: d3.jaw, mouth: d3.mouth, col, rig: RIG, rigGlsl: RIG_GLSL, wave: d3.wave, headYaw: d3.yaw });
    const mesh = new THREE.Mesh(geo ?? mask3DGeometry(key), mat);
    mesh.position.set(0, -info.top * k, 0);
    mesh.scale.setScalar(k);
    const pivot = new THREE.Group();
    pivot.add(mesh);
    // look-dev: float this mask in front of the camera (?maskdev=…)
    if (MASK_DEV) {
      mesh.frustumCulled = false;
      const devKey = human ? 'human' : id;
      mesh.onBeforeRender = (_r, _s, cam) => {
        if (!devMatrix(devKey, cam, mesh.matrixWorld, k, this.cin.lens.focus)) mesh.matrixWorld.makeScale(0, 0, 0);
      };
    }
    // chains up into the dark (they hang straight up from the anchor whatever the mask does)
    // (a carved human mask hangs on brass chains that show in the dark: HUMAN_CHAIN)
    const brass = human && HUMAN_CARVED ? humanChainMaterial() : undefined;
    const chainMat = brass ?? surfaceMaterial({ mode: 'iron', base: 0x120d08, line: 0xb08850, shin: 50, specK: 1.5, freq: 60 });
    const chainR = brass ? HUMAN_CHAIN.r : 0.018;
    const chains = new THREE.Group();
    for (const sx of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(chainR, chainR, 9, 6), chainMat);
      c.position.set(sx * info.chainX * k, 4.5, -0.05);
      chains.add(c);
    }
    this.root.add(chains);
    this.root.add(pivot);
    if (MASK_DEV) chains.visible = false;
    return { id, pivot, mesh, mat, def: info, state: human ? humanRest(id) : maskRest(id), chains, scale: k, chainMat: brass };
  }

  private buildSmoke() {
    const nc = CANDLES.length;
    const q = new THREE.PlaneGeometry(2, 1, 1, 1);
    q.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = q.index;
    g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('uv', q.getAttribute('uv'));
    const aPos = new Float32Array(nc * 3);
    const aSeed = new Float32Array(nc);
    CANDLES.forEach((c, i) => {
      aPos.set([c.pos.x, c.pos.y - 0.005, c.pos.z], i * 3);
      aSeed[i] = c.seed;
    });
    this.smokeAmt = new THREE.InstancedBufferAttribute(new Float32Array(nc), 1);
    this.emberAmt = new THREE.InstancedBufferAttribute(new Float32Array(nc), 1);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
    g.setAttribute('aSmoke', this.smokeAmt);
    g.setAttribute('aEmber', this.emberAmt);
    g.instanceCount = nc;
    this.smoke = new THREE.Mesh(g, smokeMaterial());
    this.smoke.frustumCulled = false;
    this.smoke.renderOrder = 6;
    this.root.add(this.smoke);
  }

  private buildSeats(waits: Promise<void>[]) {
    const seatMat = surfaceMaterial({ mode: 'seat', base: 0x160d07, line: 0xb48a58, shin: 40, specK: 1.0, freq: 70 });
    const throne = this.throneGeometry();
    const stool = this.stoolGeometry();
    for (const id of [...GODS, 'ape' as const]) {
      const a = SEAT_ANGLE[id];
      const m = new THREE.Mesh(id === 'ape' ? stool : throne, seatMat);
      m.position.copy(at(a, id === 'ape' ? SEAT_RAD.stool : SEAT_RAD.throne, GT.floorY));
      m.rotation.y = a + Math.PI;
      this.root.add(m);
    }
    // nameplates: a small brass plate on the wood ring at every seat
    const ink = new THREE.Color(0.06, 0.04, 0.02);
    for (const id of SEATS) {
      const a = SEAT_ANGLE[id];
      const mat = surfaceMaterial({ mode: 'brass', base: 0x7a5624, line: 0xffd7a0, shin: 70, specK: 2.4, freq: 200 });
      const w = id === 'new' ? 0.26 : 0.46;
      const pg = new THREE.BoxGeometry(w, 0.012, 0.11);
      pg.translate(0, 0.006, 0);
      const plate = new THREE.Mesh(pg, mat);
      const r = id === 'new' ? 2.95 : 2.98;
      plate.position.copy(at(a, r, 0));
      plate.rotation.y = a;
      this.root.add(plate);
      const txt = text3d(TABLE.plates[id], { font: 'serifBold', size: 0.06, color: ink, letterSpacing: 0.12 });
      txt.rotation.order = 'YXZ';
      txt.rotation.set(-Math.PI / 2, a, 0);
      txt.position.copy(at(a, r, 0.0135));
      this.root.add(txt);
      // inside the plate with a margin at each end, however long the creature's name
      waits.push(whenSynced(txt).then(() => void fit3d(txt, w * PLATE_FILL.w, 0.11 * PLATE_FILL.d)));
      this.plates.set(id, { text: txt, base: ink.clone(), mesh: plate, mat });
      if (id === 'new') plate.visible = txt.visible = false;
      // the standing place card the plate flips up into (plateStand): bigger type, hinged on its bottom edge
      const smat = surfaceMaterial({ mode: 'brass', base: 0x7a5624, line: 0xffd7a0, shin: 70, specK: 2.4, freq: 200 });
      const sw = id === 'new' ? 0.34 : 0.58;
      const cg = new THREE.BoxGeometry(sw, 0.22, 0.014);
      cg.translate(0, 0.11, 0);
      const card = new THREE.Mesh(cg, smat);
      const flap = new THREE.Group();
      flap.add(card);
      const stxt = text3d(TABLE.plates[id], { font: 'serifBold', size: 0.13, color: ink, letterSpacing: 0.14 });
      stxt.position.set(0, 0.11, 0.0085);
      flap.add(stxt);
      waits.push(whenSynced(stxt).then(() => void fit3d(stxt, sw * PLATE_FILL.w, 0.22 * PLATE_FILL.d)));
      const group = new THREE.Group();
      group.position.copy(at(a, r, 0.0));
      group.add(flap);
      group.visible = false;
      this.root.add(group);
      this.stands.set(id, { group, flap, text: stxt, mat: smat });
    }
    // the eighth chair: black glass, its rounded edges lit in Cherenkov (a framed back with a raised panel, a crest rail)
    this.newChairMat = lightEdgeMaterial();
    this.newChair = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03) => {
      const b = new RoundedBoxGeometry(w, h, d, 3, r);
      b.deleteAttribute('uv');
      b.translate(x, y, z);
      parts.push(b.index ? b.toNonIndexed() : b);
    };
    box(0.9, 0.08, 0.8, 0, 0.72, 0);
    box(0.9, 1.56, 0.12, 0, 1.48, -0.39, 0.055);
    box(0.6, 1.12, 0.05, 0, 1.44, -0.32, 0.024);
    box(1.0, 0.13, 0.15, 0, 2.3, -0.39, 0.06);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.06, 0.72, 0.06, sx * 0.4, 0.36, sz * 0.34, 0.02);
    this.newChair.add(new THREE.Mesh(mergeGeometries(parts)!, this.newChairMat));
    this.newChair.visible = false;
    this.root.add(this.newChair);
  }

  private throneGeometry() {
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const b = new THREE.BoxGeometry(w, h, d);
      b.translate(x, y, z);
      parts.push(b.toNonIndexed());
    };
    // seat, legs, arms (local: +z faces the table, y from the floor)
    box(1.15, 0.12, 0.95, 0, 0.72, 0);
    box(1.2, 0.6, 0.9, 0, 0.36, -0.02);
    for (const sx of [-1, 1]) {
      box(0.12, 0.36, 0.86, sx * 0.6, 0.96, 0.0);
      box(0.16, 0.08, 0.92, sx * 0.6, 1.16, 0.02);
    }
    // a tall pointed-arch back
    const s = new THREE.Shape();
    const W = 0.6;
    s.moveTo(-W, 0);
    s.lineTo(W, 0);
    s.lineTo(W, 1.55);
    s.quadraticCurveTo(W, 2.3, 0, 2.75);
    s.quadraticCurveTo(-W, 2.3, -W, 1.55);
    s.lineTo(-W, 0);
    const back = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 16 });
    back.translate(0, 0.72, -0.52);
    back.deleteAttribute('uv');
    parts.push(back.toNonIndexed());
    // a finial
    const f = new THREE.SphereGeometry(0.08, 12, 8);
    f.translate(0, 3.55, -0.45);
    parts.push(f.toNonIndexed());
    parts.forEach((p) => {
      if (p.getAttribute('uv')) p.deleteAttribute('uv');
    });
    return mergeGeometries(parts)!;
  }

  private stoolGeometry() {
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const b = new THREE.BoxGeometry(w, h, d);
      b.translate(x, y, z);
      b.deleteAttribute('uv');
      parts.push(b.toNonIndexed());
    };
    // a small plain ladder-back chair: its back just clears the table edge
    box(0.6, 0.06, 0.52, 0, 0.66, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.05, 0.66, 0.05, sx * 0.26, 0.33, sz * 0.22);
    for (const sx of [-1, 1]) box(0.055, 0.9, 0.055, sx * 0.26, 1.13, -0.24);
    for (const y of [1.0, 1.25, 1.5]) box(0.52, 0.07, 0.035, 0, y, -0.24);
    return mergeGeometries(parts)!;
  }

  private buildStands() {
    const iron = surfaceMaterial({ mode: 'iron', base: 0x0e0a07, line: 0x9a7448, shin: 50, specK: 1.6, freq: 40 });
    const parts: THREE.BufferGeometry[] = [];
    const cyl = (r: number, h: number, p: THREE.Vector3) => {
      const c = new THREE.CylinderGeometry(r, r * 1.1, h, 10);
      c.translate(p.x, p.y + h / 2, p.z);
      c.deleteAttribute('uv');
      parts.push(c);
    };
    for (const g of GODS) {
      const a = SEAT_ANGLE[g];
      const base = at(a, 4.75, GT.floorY);
      cyl(0.03, 2.45, base);
      cyl(0.16, 0.05, base);
      const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
      const arm = new THREE.CylinderGeometry(0.014, 0.014, 0.56, 6);
      arm.rotateZ(Math.PI / 2);
      arm.rotateY(Math.atan2(side.x, side.z) - Math.PI / 2);
      arm.translate(base.x, 1.05, base.z);
      arm.deleteAttribute('uv');
      parts.push(arm);
      for (let k = -1; k <= 1; k++) {
        const p = base.clone().addScaledVector(side, k * 0.26);
        p.y = 1.0 + (k === 0 ? 0.16 : 0) - 0.05;
        cyl(0.05, 0.04, p);
      }
    }
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2;
      const base = at(a, 10.6, GT.floorY);
      cyl(0.03, 1.45, base);
      cyl(0.18, 0.05, base);
    }
    const m = new THREE.Mesh(mergeGeometries(parts)!, iron);
    this.root.add(m);
  }

  private buildHall() {
    const floor = surfaceMaterial({ mode: 'floor', base: 0x0b0a0b, line: 0x8a8070, shin: 90, specK: 2.5 });
    const fg = new THREE.CircleGeometry(40, 96);
    fg.rotateX(-Math.PI / 2);
    fg.translate(0, GT.floorY, 0);
    this.hallGroup.add(new THREE.Mesh(fg, floor));
    const colMat = surfaceMaterial({ mode: 'column', base: 0x0d0c0c, line: 0x8a8070, shin: 20, specK: 0.5 });
    const NC = 16;
    const cg = new THREE.CylinderGeometry(0.78, 0.82, 26, 32, 1);
    cg.translate(0, GT.floorY + 13, 0);
    const cols = new THREE.InstancedMesh(cg, colMat, NC);
    const m4 = new THREE.Matrix4();
    for (let k = 0; k < NC; k++) {
      const a = (k / NC) * Math.PI * 2;
      m4.makeTranslation(Math.sin(a) * GT.hallR, 0, Math.cos(a) * GT.hallR);
      cols.setMatrixAt(k, m4);
    }
    this.hallGroup.add(cols);
    // plinths
    const pg = new THREE.BoxGeometry(2.0, 0.6, 2.0);
    pg.translate(0, GT.floorY + 0.3, 0);
    const plinths = new THREE.InstancedMesh(pg, colMat, NC);
    for (let k = 0; k < NC; k++) {
      const a = (k / NC) * Math.PI * 2;
      m4.makeRotationY(a).setPosition(Math.sin(a) * GT.hallR, 0, Math.cos(a) * GT.hallR);
      plinths.setMatrixAt(k, m4);
    }
    this.hallGroup.add(plinths);
    this.hallMats.push(floor, colMat);
    this.root.add(this.hallGroup);
    // the oculus beam
    this.beamMat = beamMaterial();
    const bg = new THREE.CylinderGeometry(1.6, 3.4, 22, 48, 1, true);
    this.beam = new THREE.Mesh(bg, this.beamMat);
    this.beam.position.set(0.6, 10, 0.3);
    this.beam.rotation.z = -0.04;
    this.beam.renderOrder = 3;
    this.root.add(this.beam);
  }

  /** the dominant rig light at world point p (after update): direction toward it and its colour there */
  keyAt(p: THREE.Vector3Like) {
    const LP = RIG.uLP.value;
    const LC = RIG.uLC.value;
    const LR = RIG.uLR.value;
    let best = -1;
    let bestI = 0;
    const col = new THREE.Vector3();
    const dir = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < LP.length; k++) {
      const c = LC[k];
      const s = c.x + c.y + c.z;
      if (s <= 0) continue;
      const dx = LP[k].x - p.x;
      const dy = LP[k].y - p.y;
      const dz = LP[k].z - p.z;
      const r2 = dx * dx + dy * dy + dz * dz;
      const att = 1 / (1 + r2 / (LR[k] * LR[k]));
      col.addScaledVector(c, att);
      if (s * att > bestI) {
        bestI = s * att;
        best = k;
      }
    }
    if (best >= 0) dir.copy(LP[best]).sub(p as THREE.Vector3).normalize();
    // the board's glow counts as a light from the centre of the table, below
    const bg = RIG.uBoardGlow.value;
    const bd = new THREE.Vector3(-p.x, Math.min(-0.02, -p.y), -p.z);
    const br2 = bd.lengthSq();
    const bAtt = 1 / (1 + br2 / (GT.boardR * GT.boardR * 1.4));
    if ((bg.x + bg.y + bg.z) * bAtt > bestI) dir.copy(bd.normalize());
    col.addScaledVector(bg, bAtt);
    return {
      dir,
      col: new THREE.Color(col.x, col.y, col.z),
      rimDir: RIG.uMoonDir.value.clone(),
      rimCol: new THREE.Color().setRGB(RIG.uMoonCol.value.x, RIG.uMoonCol.value.y, RIG.uMoonCol.value.z),
      amb: new THREE.Color().setRGB(RIG.uAmb.value.x, RIG.uAmb.value.y, RIG.uAmb.value.z),
    };
  }

  /** pose a mask hung from `anchor` (lean, peer, recoil, laugh, shake, turn) and export its state */
  private poseMask(M: MaskObj, mp: MaskPose, anchor: THREE.Vector3, quat: THREE.Quaternion, th: number, t: number) {
    const lean = mp.lean ?? 0;
    const peer = mp.peer ?? 0;
    const recoil = mp.recoil ?? 0;
    const laugh = mp.laugh ?? 0;
    const shakeA = mp.shake ?? 0;
    const inward = new THREE.Vector3(-Math.sin(th), 0, -Math.cos(th));
    const pos = anchor.clone().addScaledVector(inward, 0.7 * lean + 0.45 * peer - 0.6 * recoil);
    pos.y += -0.35 * lean - 0.1 * peer + 0.3 * recoil + 0.05 * laugh * Math.sin(t * 15);
    if (shakeA > 0) pos.add(new THREE.Vector3(nz(t * 23 + 1) - 0.5, nz(t * 19 + 3) - 0.5, nz(t * 21 + 5) - 0.5).multiplyScalar(0.06 * shakeA));
    let q = quat.clone();
    // turn toward a point
    if (mp.turnTo && (mp.turn ?? 1) > 0) {
      const tgt = new THREE.Vector3(mp.turnTo.x, mp.turnTo.y, mp.turnTo.z);
      const face = new THREE.Vector3(0, -M.def.top * M.scale, 0).applyQuaternion(q).add(pos);
      const dir = tgt.sub(face).normalize();
      const look = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1).applyQuaternion(q), dir);
      q = new THREE.Quaternion().slerp(look, mp.turn ?? 1).multiply(q);
    }
    const pitch = 0.38 * lean + 0.16 * peer - 0.26 * recoil + 0.03 * laugh * Math.sin(t * 15 + 1);
    const roll = 0.12 * peer * Math.sin(th * 3 + 1);
    q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, 0, roll)));
    M.pivot.position.copy(pos);
    M.pivot.quaternion.copy(q);
    M.chains.position.copy(pos);
    M.chains.quaternion.copy(quat);
    const u = M.mat.uniforms;
    u.uEyeOpen.value = 1 - 0.62 * peer + 0.25 * recoil - 0.3 * laugh;
    u.uJaw.value = laugh;
    const fpos = new THREE.Vector3(0, -M.def.top * M.scale, 0).applyQuaternion(q).add(pos);
    M.state.pos.copy(fpos);
    M.state.quat.copy(q);
    M.state.fwd.set(0, 0, 1).applyQuaternion(q);
    for (const [k, sx] of [
      [0, -1],
      [1, 1],
    ] as const) {
      M.state.eyes[k].set(sx * M.def.eye.x, M.def.eye.y - M.def.top, M.def.eye.z).multiplyScalar(M.scale).applyQuaternion(q).add(pos);
    }
  }

  /** look-dev (?maskdev=…): light the floating masks evenly */
  private devUniforms(M: MaskObj) {
    const D = MASK_DEV!;
    const u = M.mat.uniforms;
    u.uLight.value = D.light;
    u.uEyeGlow.value = D.light;
    u.uFill.value.set(D.fill, D.fill * 0.95, D.fill * 0.9);
    if (D.jaw >= 0) u.uJaw.value = D.jaw;
    if (D.open >= 0) u.uEyeOpen.value = D.open;
  }

  /** the current pose of a human mask (after update; outro) */
  human(id: GodId): MaskState {
    return this.humanMasks.get(id)!.state;
  }

  /** the current pose of a mask (after update) */
  mask(id: GodId): MaskState {
    return this.masks.get(id)!.state;
  }

  update(p: TableParams) {
    const t = p.t;
    RIG.uTime.value = t;
    this.lacquer.time = t;
    const hall = p.hall ?? 1;
    const candles = p.candles ?? 1;
    const flare = p.flare ?? 0;
    const gutter = p.gutter ?? 0;
    const masks = p.masks ?? {};
    // ---- candle levels
    const lv = (c: CandleInfo, i: number) => {
      let L = candles * (p.candle ? p.candle(c, i) : 1);
      if (c.kind === 'stand' && c.seat) L *= masks[c.seat as GodId]?.light ?? 0;
      if (c.kind === 'ape') L = (p.apeSeat ?? 0) * Math.min(1, candles + 0.2);
      if (c.kind === 'hall') L *= hall;
      L *= 1 + 0.9 * flare;
      // gutter: a deep, irregular flicker that sinks toward out
      if (gutter > 0) {
        const fl = nz(t * 9 + c.seed * 50) * nz(t * 3.7 + c.seed * 13);
        L *= Math.max(0, 1 - gutter * (0.75 + 0.5 * (1 - fl)));
      }
      return Math.max(0, L);
    };
    const shown = CANDLES.map((c, i) => (p.candleVisible ? p.candleVisible(c, i) : true));
    const levels = CANDLES.map((c, i) => (shown[i] ? lv(c, i) : 0));
    // hidden candles: the wax collapses to nothing (only touch the instances whose state changed)
    let waxDirty = false;
    for (let i = 0; i < CANDLES.length; i++) {
      const hide = !shown[i];
      if (hide === this.waxHidden[i]) continue;
      this.wax.setMatrixAt(i, hide ? ZERO_M4 : this.waxRest[i]);
      this.waxHidden[i] = hide;
      waxDirty = true;
    }
    if (waxDirty) this.wax.instanceMatrix.needsUpdate = true;
    const flick = (seed: number) => 0.85 + 0.15 * (nz(t * 8 + seed * 40) * 0.6 + nz(t * 17 + seed * 9) * 0.4);
    for (let i = 0; i < CANDLES.length; i++) {
      const f = levels[i] * flick(CANDLES[i].seed);
      this.flameLevel.setX(i, f);
      this.haloLevel.setX(i, f * (CANDLES[i].kind === 'hall' ? 0.6 : 1));
      this.waxLevel.setX(i, f);
    }
    this.flameLevel.needsUpdate = true;
    this.haloLevel.needsUpdate = true;
    this.waxLevel.needsUpdate = true;
    this.flameMat.uniforms.uGutter.value = gutter;
    // smoke from the wicks, the ape-god's last ember
    const smk = p.smoke ?? 0;
    const emb = p.ember ?? 0;
    for (let i = 0; i < CANDLES.length; i++) {
      const c = CANDLES[i];
      this.smokeAmt.setX(i, shown[i] ? (c.kind === 'hall' ? smk * 0.5 * hall : smk * (p.smokeOf ? p.smokeOf(c, i) : 1)) : 0);
      this.emberAmt.setX(i, c.kind === 'ape' && shown[i] ? emb : 0);
    }
    this.smokeAmt.needsUpdate = true;
    this.emberAmt.needsUpdate = true;
    this.smoke.visible = smk > 0.001 || emb > 0.001;

    // ---- masks
    for (const g of GODS) {
      const M = this.masks.get(g)!;
      const mp = masks[g] ?? {};
      const { anchor, quat } = maskFrame(g);
      this.poseMask(M, mp, anchor, quat, SEAT_ANGLE[g], t);
      const light = mp.light ?? 0;
      const u = M.mat.uniforms;
      u.uLight.value = light * candles * (1 - 0.7 * gutter);
      u.uEyeGlow.value = (mp.glow ?? light) * (1 + flare * 0.8) * (1 - 0.6 * gutter);
      u.uFill.value.set(0, 0, 0);
      if (MASK_DEV) this.devUniforms(M);
    }
    // look-dev: only the masks
    if (MASK_DEV) {
      const keep = new Set<THREE.Object3D>();
      for (const M of [...this.masks.values(), ...this.humanMasks.values()]) keep.add(M.pivot);
      for (const c of this.root.children) c.visible = keep.has(c);
    }
    // ---- the human masks (outro): lowered in beside the gods' masks, lit by a cold fill
    for (const g of GODS) {
      const M = this.humanMasks.get(g)!;
      const hp = p.humans?.[g];
      const show = MASK_DEV ? 1 : (hp?.show ?? 0);
      M.pivot.visible = M.chains.visible = show > 0.001;
      if (MASK_DEV) M.chains.visible = false;
      if (!M.pivot.visible) continue;
      const { anchor, quat } = humanFrame(g);
      anchor.y += 6 * Math.pow(1 - Math.min(1, show), 2);
      this.poseMask(M, hp ?? {}, anchor, quat, SEAT_ANGLE[g] + HUMAN_DA, t);
      const u = M.mat.uniforms;
      const light = hp?.light ?? 1;
      u.uLight.value = 0;
      u.uEyeGlow.value = hp?.glow ?? 0;
      u.uFill.value.set(HUMAN_FILL[0], HUMAN_FILL[1], HUMAN_FILL[2]).multiplyScalar(light);
      // their brass chains catch the same light (HUMAN_CHAIN)
      if (M.chainMat) M.chainMat.uniforms.uK.value = HUMAN_CHAIN.k * Math.min(1.5, light) * Math.min(1, show);
      if (hp?.src && hp.srcCol) {
        u.uSrcL.value.set(hp.src.x, hp.src.y, hp.src.z).sub(M.state.pos).normalize();
        u.uSrcC.value.set(hp.srcCol.r, hp.srcCol.g, hp.srcCol.b);
      } else u.uSrcC.value.set(0, 0, 0);
      const mir = hp?.mirror;
      if (mir) {
        u.uMirP.value.set(mir.centre.x, mir.centre.y, mir.centre.z);
        u.uMirH.value.set(mir.half.x, mir.half.y, mir.half.z);
        u.uMirC.value.set(mir.col.r, mir.col.g, mir.col.b);
      } else u.uMirC.value.set(0, 0, 0);
      u.uSrcW.value = hp?.srcWrap ?? 0.25;
      u.uCraze.value = hp?.craze ?? 0;
      u.uAoLift.value = hp?.aoLift ?? 0;
      if (MASK_DEV) this.devUniforms(M);
    }

    // ---- rig lights
    const LP = RIG.uLP.value;
    const LC = RIG.uLC.value;
    const LR = RIG.uLR.value;
    const setL = (k: number, pos: THREE.Vector3Like, col: THREE.Color, power: number, range: number) => {
      LP[k].set(pos.x, pos.y, pos.z);
      LC[k].set(col.r, col.g, col.b).multiplyScalar(Math.max(0, power));
      LR[k] = range;
    };
    // table clusters per god + ape
    GODS.forEach((g, k) => {
      let s = 0;
      let n = 0;
      CANDLES.forEach((c, i) => {
        if (c.kind === 'table' && c.seat === g) {
          s += levels[i] * flick(c.seed);
          n++;
        }
      });
      setL(k, at(SEAT_ANGLE[g], 2.95, 0.42), CANDLE_COL, (s / Math.max(1, n)) * 0.42, 0.95);
    });
    {
      const i = CANDLES.findIndex((c) => c.kind === 'ape');
      setL(6, CANDLES[i].pos.clone().setY(0.3), CANDLE_COL, levels[i] * flick(0.37) * 0.32, 1.15);
    }
    // masks: stand candles light from below; the heraldic light washes the face
    GODS.forEach((g, k) => {
      const mp = masks[g] ?? {};
      const light = mp.light ?? 0;
      const st = this.masks.get(g)!.state;
      const standI = CANDLES.reduce((acc, c, i) => (c.kind === 'stand' && c.seat === g ? acc + levels[i] : acc), 0) / 3;
      setL(7 + k, at(SEAT_ANGLE[g], 4.62, 1.5), CANDLE_COL, standI * 0.32, 1.1);
      // the heraldic key: above and to one side of the face, so the carving reads
      const side = new THREE.Vector3(1, 0, 0).applyQuaternion(st.quat);
      const front = st.pos.clone().addScaledVector(st.fwd, 0.55).addScaledVector(side, 1.05 * (k % 2 ? -1 : 1)).add(new THREE.Vector3(0, 0.75, 0));
      setL(13 + k, front, GOD_COLOR[g], light * candles * (1 + 0.6 * flare) * 1.4 * (1 - 0.8 * gutter), 1.1);
    });
    // extra lights
    for (let k = 0; k < 4; k++) {
      const L = p.lights?.[k];
      if (L) setL(19 + k, L.pos, L.color, L.power, L.range ?? 2);
      else LC[19 + k].set(0, 0, 0);
    }
    // the Moon
    const moonL = p.layers?.moon ?? 0;
    const moonY = 2.35 + 4.5 * Math.pow(1 - moonL, 2);
    setL(23, new THREE.Vector3(0, moonY, 0), MOON_COL, moonL * 0.8, 2.5);
    // ambient: moon shaft + hall
    const shaft = p.moonShaft ?? 0.5;
    RIG.uMoonCol.value.set(0.012, 0.018, 0.036).multiplyScalar(shaft * hall);
    RIG.uAmb.value.set(0.0026, 0.0031, 0.0048).multiplyScalar(0.4 + 0.6 * hall);
    const bglow = (p.board ?? 1) * (p.boardReveal ?? 1);
    const cold = p.boardCold ?? 0;
    RIG.uBoardGlow.value.set(BOARD_COL.r + (0.28 - BOARD_COL.r) * cold, BOARD_COL.g + (0.52 - BOARD_COL.g) * cold, BOARD_COL.b + (1.0 - BOARD_COL.b) * cold).multiplyScalar(0.07 * bglow);
    this.boardMat.uniforms.uCold.value = cold;

    // ---- board
    const bu = this.boardMat.uniforms;
    bu.uGlow.value = p.board ?? 1;
    bu.uReveal.value = p.boardReveal ?? 1;
    bu.uFires.value = p.layers?.fires ?? 0;
    bu.uFarms.value = p.layers?.farms ?? 0;
    bu.uCities.value = p.layers?.cities ?? 0;
    const sh = bu.uShadow.value as THREE.Vector4[];
    for (let i = 0; i < sh.length; i++) {
      const s = p.shadows?.[i];
      if (s) sh[i].set(s.x, s.z, s.r, s.k ?? 0.6);
      else sh[i].set(0, 0, 0, 0);
    }
    // ---- track
    const trk = p.track ?? 1;
    const trail = p.trail ?? 0;
    const rev = p.boardReveal ?? 1;
    for (let i = 0; i < TRACK.length - 1; i++) {
      const passed = Math.max(0, Math.min(1, trail - i));
      const extra = p.squareLight ? p.squareLight(i) : 0;
      this.tileGlow.setX(i, passed * 0.5 + extra);
    }
    this.tileGlow.needsUpdate = true;
    this.tileMat.uniforms.uVis.value = trk * (0.15 + 0.85 * Math.min(1, rev * 1.2));
    this.tiles.visible = trk > 0.001;
    this.labels.forEach((l) => (l.visible = trk > 0.05));
    // NOW medallion
    this.nowMat.uniforms.uGlowCol.value.setRGB(0.12, 0.07, 0.03).multiplyScalar((p.squareLight ? p.squareLight(SQ.now) : 0) + 0.15 * (p.board ?? 1));
    // bright spiral
    const t2 = p.track2 ?? 0;
    const m2 = TRACK2.length;
    for (let i = 0; i < m2; i++) {
      const on = Math.max(0, Math.min(1, t2 * (m2 + 4) - i));
      this.t2On.setX(i, on);
      this.t2Glow.setX(i, p.track2Light ? p.track2Light(i) : 0);
    }
    this.t2On.needsUpdate = true;
    this.t2Glow.needsUpdate = true;
    this.t2.visible = t2 > 0.001;

    // ---- nameplates
    for (const [id, P] of this.plates) {
      const g = p.plates?.[id] ?? 0;
      P.mat.uniforms.uGlowCol.value.setRGB(0.5, 0.32, 0.12).multiplyScalar(g * 0.25);
      if (id === 'new') {
        const on = (p.newChair ?? 0) > 0.98 || g > 0;
        P.mesh.visible = P.text.visible = on;
        P.mat.uniforms.uGlowCol.value.setRGB(0.24, 0.48, 1.0).multiplyScalar(g * 0.5);
        (P.text as unknown as { color: THREE.Color }).color = new THREE.Color().lerpColors(P.base, new THREE.Color(0.6, 0.85, 2.4), Math.min(1, g));
      } else {
        (P.text as unknown as { color: THREE.Color }).color = new THREE.Color().lerpColors(P.base, new THREE.Color(1.6, 1.0, 0.45), Math.min(1, g));
      }
    }
    // ---- standing place cards
    for (const [id, S] of this.stands) {
      const u = Math.max(0, Math.min(1, p.plateStand?.[id] ?? 0));
      S.group.visible = u > 0.001;
      const P = this.plates.get(id)!;
      if (u > 0.001) {
        P.mesh.visible = P.text.visible = false;
        const f = p.plateFace?.[id];
        const c = S.group.position;
        const yaw = f ? Math.atan2(f.x - c.x, f.z - c.z) : Math.atan2(-c.x, -c.z);
        S.group.rotation.y = yaw;
        // flips up from lying face down (toward the face point) to standing (with a small overshoot)
        const e = u < 1 ? 1 - Math.pow(1 - u, 3) * (1 - 2.2 * u * (1 - u)) : 1;
        S.flap.rotation.x = (1 - e) * (Math.PI / 2);
        const g = p.plates?.[id] ?? 0;
        S.mat.uniforms.uGlowCol.value.setRGB(0.5, 0.32, 0.12).multiplyScalar(0.05 + g * 0.25);
        (S.text as unknown as { color: THREE.Color }).color = new THREE.Color().lerpColors(P.base, new THREE.Color(1.6, 1.0, 0.45), Math.min(1, g));
      } else if (id !== 'new') P.mesh.visible = P.text.visible = true;
    }
    // ---- the eighth chair
    const nc = p.newChair ?? 0;
    this.newChair.visible = nc > 0.001;
    if (nc > 0) {
      const c = newChairAt(nc, p.newChairTurn);
      this.newChair.position.copy(c.base);
      this.newChair.rotation.y = c.yaw;
      this.newChairMat.uniforms.uGlow.value = p.newChairGlow ?? nc;
    }

    // ---- hall, beam, moon, dust
    this.hallGroup.visible = hall > 0.001;
    this.hallMats.forEach((m) => (m.uniforms.uDim.value = hall));
    this.beamMat.uniforms.uI.value = shaft * hall;
    this.beamMat.uniforms.uNear.value = p.beamNear ?? 0;
    this.beam.visible = shaft * hall > 0.001;
    this.moon.visible = moonL > 0.001;
    this.moon.position.set(0, moonY, 0);
    this.moon.rotation.y = t * 0.05;
    this.moonMat.uniforms.uI.value = moonL;
    this.dust.update(t);
    this.dust.mat.uniforms.uAmt.value = 0.55 * (p.dust ?? 1) * shaft;

    // ---- standard lights (mirror the rig's strongest sources)
    for (let k = 0; k < 8; k++) {
      const L = this.stdLights[k];
      const src = k < 7 ? k : 23;
      L.position.copy(LP[src]);
      const c = LC[src];
      const s = Math.max(c.x, c.y, c.z);
      L.color.setRGB(c.x / (s || 1), c.y / (s || 1), c.z / (s || 1));
      L.intensity = s * 4;
    }
  }
}

// =============================================================== shared instance
let shared: Promise<GodTable> | null = null;
/** the table, built once per page and shared by every section (await it in setup) */
export function getGodTable(ctx: { cin: Cinema }): Promise<GodTable> {
  if (!shared) {
    shared = (async () => {
      const gt = new GodTable(ctx.cin);
      await gt.ready;
      return gt;
    })();
  }
  return shared;
}
/** put the table under this section's group (call at the top of update) */
export function attachGodTable(gt: GodTable, ctx: { group: THREE.Group }) {
  if (gt.root.parent !== ctx.group) ctx.group.add(gt.root);
}
