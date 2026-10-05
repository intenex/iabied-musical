import * as THREE from 'three';

/**
 * THE SEAT MAP of No. 18's stadium (builder A; heroes/sd-stadium.ts re-exports all of it). Pure geometry, no
 * scene: built once at import, deterministic, the same on every frame and every machine.
 *
 * ---------------------------------------------------------------- the bowl in plan (metres, y up)
 * The field's centre spot is the origin; the field (y = 0) is the long axis along z; NORTH (the scoreboard end) is
 * −z, EAST is +x. Every terrace runs along one plan curve, a "stadium" shape (two straights joined by two half
 * circles), offset outward by d metres:
 *   - the straights: x = ±(BOWL.r0 + d), z ∈ [−BOWL.halfStraight, +BOWL.halfStraight] (±50)
 *   - the ends: half circles of radius BOWL.r0 + d round (0, ∓BOWL.halfStraight)
 * d = 0 is the front wall of the lower tier, right behind the athletics track.
 *
 * u (0..1) runs ROUND the bowl: 0 at the north end's centre (under the scoreboard), CLOCKWISE seen from above
 * (north → east → south → west), proportional to arc length on the d = 0 curve. A given u is the same radial line
 * at every depth, so a picture painted by u lines up from the front row to the back. u ≈ 0.25 is the middle of the
 * EAST stand, 0.5 the south end, 0.75 the WEST stand. On the straights one unit of u is the same length at every
 * depth (the far stand's grid is regular); in the curved ends it widens with depth (wedge sections).
 *
 * ---------------------------------------------------------------- tiers, bands, sections, rows, seats
 * 100 equal sections of 1,000 seats (25 rows × 40 seats) = 100,000. Each section is one band deep:
 *   band 0  LOWER TIER, front      sections  1–27   rows climb from the front wall (d ≈ 2) to the promenade
 *   band 1  LOWER TIER, back       sections 28–61   behind the promenade (the cross-aisle with the tunnel mouths)
 *   band 2  UPPER TIER             sections 62–100  on the balcony, overhanging the back rows of band 1
 * Section numbers run clockwise from u = 0 inside each band (section 1, 28 and 62 start at the north end). Sections
 * are equal arc lengths near their band's front (BOWL.refRow), so they don't line up between bands (as in a real
 * bowl). Seat pitch: ≈0.48 m on the straights; in the curved ends ≥ 0.45 m at the front, wider toward the back.
 * Section 37 (YOUR CARD's) is in band 1 of the east stand, the money shot's far stand.
 * row 1 = the front row of its section, 25 = the back. col 1..40 runs clockwise (with u): seen by a fan facing the
 * field, col 1 is at their right-hand end of the row. Aisles (stairs) separate the sections; every third aisle in
 * a band is a wide TUNNEL aisle with a vomitory (a tunnel mouth: a hole in the picture).
 *
 * v (0..1) runs UP the stands: 0 at the lower tier's front row, 1 at the upper tier's back row, counted in rows
 * with the promenade and the balcony as gaps (VROWS: band 0 rows sit at 0..24, band 1 at 29..53, band 2 at
 * 60..84; v = that / 84). So the gaps show as gaps in a picture painted by (u, v), as they do in a real stunt.
 *
 * ---------------------------------------------------------------- API
 *   SEATS.count                       100000
 *   SEATS.pos    Float32Array(3n)     the seat pan's centre (world, metres)
 *   SEATS.yaw    Float32Array(n)      the seat faces the field along (sin yaw, 0, cos yaw): an Object3D with
 *                                     rotation.y = yaw has its local +z toward the field (local +x = the fan's left)
 *   SEATS.sec    Uint8Array (1–100)   SEATS.row Uint8Array (1–25)   SEATS.col Uint8Array (1–40)
 *   SEATS.tier   Uint8Array (0 lower, 1 upper)   SEATS.band Uint8Array (0, 1, 2)
 *   SEATS.u, SEATS.v  Float32Array    as above
 *   SEATS.tread  Float32Array(n)      the y of the concrete tread the seat stands on (the fan's feet)
 *   seatIndex(sec, row, col) → i      = (sec−1)·1000 + (row−1)·40 + (col−1)
 *   seatFrame(i, out?) → SeatFrame    position, facing, right, quaternion, and where a card is held (below)
 *   bowlPoint(u, v, lift = 0, out?)   the bowl's seat surface at (u, v) (seat-pan height; lift raises it, e.g.
 *                                     +0.75 for the held cards' plane); gaps interpolate the structure between rows
 *   bowlFacing(u, out?)               the horizontal direction toward the field at u
 *   pathPoint(u, d)                   the plan curve at depth d: { x, z, nx, nz } (n = outward normal)
 *   uOf(x, z) / depthOf(x, z)         a plan point's u and depth d
 *   SECTIONS[sec]                     { sec, band, tier, k, u0, u1, uMid, centre (world, row 13 middle seat),
 *                                       aisleL, aisleR (widths m) }   (SECTIONS[0] is unused)
 *   sectionAt(u, band)                the section number at u in a band
 *   AISLES                            every aisle: { band, k, u, width, tunnel, secCW (the section clockwise of it) }
 *   TUNNELS                           the wide aisles' vomitories: { band, k, u, rows: [first, last], mouth (world,
 *                                     the opening's floor centre), facing }
 *   aislePoint(band, k, row, out?)    the aisle k's stair centre at a row's tread (+ along the stair: D's march)
 *   GATES                             band 0's aisle feet: the front wall's rail opens there and a flight of steps runs
 *                                     down its face to the apron: { k, u, width, top (the walkway, world), foot (the
 *                                     apron at the bottom step, world), facing } (D's march: aislePoint(0, k, row) →
 *                                     top → foot → the track)
 *   FIELD, TRACK                      the field and the athletics track (see below)
 */

// ---------------------------------------------------------------- the bowl's dimensions
export interface Band {
  /** 0 lower, 1 upper */
  tier: 0 | 1;
  /** sections in this band */
  sections: number;
  /** the first section's number */
  first: number;
  /** plan depth of row 1's tread front edge (m from the d = 0 curve) */
  dF: number;
  /** y of row 1's tread */
  yF: number;
  /** riser per row (m): the rake */
  riser: number;
  /** v-row of this band's row 1 (VROWS) */
  vrow: number;
  /** rows (0-based) where a tunnel aisle's vomitory opens (the pit's first and last row) */
  tunnelRows: [number, number];
}

export const BOWL = {
  /** half the straights' length (z) */
  halfStraight: 50,
  /** the ends' radius at d = 0 (and the straights' x) */
  r0: 51,
  /** tread depth per row (plan) */
  tread: 0.8,
  /** the seat pan's centre: this far back from the tread's front edge, this high above it */
  panBack: 0.44,
  panUp: 0.43,
  /** aisle widths (m at the band's middle row): stairs, and the wide tunnel aisles (every `tunnelEvery`) */
  aisle: 1.0,
  tunnelAisle: 2.8,
  tunnelEvery: 3,
  rows: 25,
  cols: 40,
  /**
   * Sections are equal arcs at this row (0-based) of their band. In the curved ends a section is a wedge, so seats
   * sit closer in the rows in front of it and wider apart behind: near the front keeps the tightest seats ≥ 0.45 m
   * apart (a 0.40 m card needs it); on the straights every row has the same pitch.
   */
  refRow: 2.5,
  bands: [
    { tier: 0, sections: 27, first: 1, dF: 2.0, yF: 1.85, riser: 0.35, vrow: 0, tunnelRows: [9, 15] },
    { tier: 0, sections: 34, first: 28, dF: 25.0, yF: 11.7, riser: 0.42, vrow: 29, tunnelRows: [0, 5] },
    { tier: 1, sections: 39, first: 62, dF: 43.2, yF: 27.3, riser: 0.55, vrow: 60, tunnelRows: [7, 12] },
  ] as Band[],
  /** the front wall (d 0..0.3) and the walkway in front of band 0's row 1 */
  frontWall: { d: 0.3, y: 1.5 },
  /** the promenade (cross-aisle) between band 0 and band 1 */
  promenade: { d0: 22.0, d1: 25.0, y: 10.6 },
  /** the upper tier's balcony front (the fascia the banners hang on), its walkway and the soffit under it */
  fascia: { d: 42.0, y0: 24.3, y1: 27.0, walk: 1.2 },
  /** band 1's back wall (the concourse) and the rim at the top of the upper tier */
  backWall: { d: 45.2 },
  rim: { d: 63.6, y: 42.6 },
  /** v-rows: the last v-row (band 2's row 25) */
  vrowMax: 84,
};

/** the athletics track (a standard 400 m, 8 lanes) and the grass inside it, at y = 0 (metres) */
export const TRACK = {
  /** half the straights (z) */
  halfStraight: 42.195,
  /** lane 1's inner kerb radius, and the outer edge of lane 8 */
  rIn: 36.5,
  rOut: 36.5 + 8 * 1.22,
  lanes: 8,
  lane: 1.22,
  /** the bends are half circles round (0, ±halfStraight) */
};
/** the football pitch inside the track (its lines are painted; the rest is grass to the kerb) */
export const FIELD = {
  /** the pitch's half length (z) and half width (x) */
  halfL: 52.5,
  halfW: 34,
  /** outside the track a strip of apron runs to the bowl's front wall (d = 0) */
};

// ---------------------------------------------------------------- the plan curve
const HL = BOWL.halfStraight;
const R0 = BOWL.r0;
/** the five pieces round the curve: NE quarter, east straight, south half, west straight, NW quarter */
const REF_LEN = [(Math.PI / 2) * R0, 2 * HL, Math.PI * R0, 2 * HL, (Math.PI / 2) * R0];
const REF_P = REF_LEN.reduce((a, b) => a + b, 0);
/** where each piece starts (m along the d = 0 curve) */
const REF_CUM = [0, 0, 0, 0, 0].map((_, i) => REF_LEN.slice(0, i).reduce((a, b) => a + b, 0));
/** the plan curve's length at depth d */
export const perimeter = (d: number) => 4 * HL + 2 * Math.PI * (R0 + d);

export interface PlanPoint {
  x: number;
  z: number;
  /** outward normal (away from the field) */
  nx: number;
  nz: number;
}

function piece(u: number): [number, number] {
  let s = (((u % 1) + 1) % 1) * REF_P;
  for (let j = 0; j < 5; j++) {
    if (s <= REF_LEN[j] || j === 4) return [j, Math.min(1, s / REF_LEN[j])];
    s -= REF_LEN[j];
  }
  return [4, 1];
}

/** the plan curve at u (0..1, clockwise from the north centre) and depth d (m outward from the front wall) */
export function pathPoint(u: number, d: number, out: PlanPoint = { x: 0, z: 0, nx: 0, nz: 0 }): PlanPoint {
  const [j, f] = piece(u);
  const R = R0 + d;
  if (j === 1 || j === 3) {
    const e = j === 1 ? 1 : -1;
    out.x = e * R;
    out.z = e * (-HL + f * 2 * HL);
    out.nx = e;
    out.nz = 0;
    return out;
  }
  const phi = j === 0 ? f * (Math.PI / 2) : j === 2 ? Math.PI / 2 + f * Math.PI : 1.5 * Math.PI + f * (Math.PI / 2);
  const cz = j === 2 ? HL : -HL;
  const s = Math.sin(phi);
  const c = -Math.cos(phi);
  out.x = R * s;
  out.z = cz + R * c;
  out.nx = s;
  out.nz = c;
  return out;
}

/** a plan point's u (0..1) */
export function uOf(x: number, z: number): number {
  if (Math.abs(z) <= HL) {
    if (x >= 0) return (REF_CUM[1] + (z + HL)) / REF_P;
    return (REF_CUM[3] + (HL - z)) / REF_P;
  }
  const cz = z < 0 ? -HL : HL;
  let phi = Math.atan2(x, -(z - cz));
  if (z < 0) {
    if (phi < 0) phi += 2 * Math.PI;
    if (phi <= Math.PI / 2) return (phi * R0) / REF_P;
    return (REF_CUM[4] + (phi - 1.5 * Math.PI) * R0) / REF_P;
  }
  if (phi < 0) phi += 2 * Math.PI;
  return (REF_CUM[2] + (phi - Math.PI / 2) * R0) / REF_P;
}
/** a plan point's depth d (m outward from the front wall; negative = on the track or field) */
export function depthOf(x: number, z: number): number {
  if (Math.abs(z) <= HL) return Math.abs(x) - R0;
  return Math.hypot(x, z - (z < 0 ? -HL : HL)) - R0;
}

/** arc length (m) along the depth-d curve from u = 0 to u */
export function arcAt(u: number, d: number): number {
  const [j, f] = piece(u);
  const k = (R0 + d) / R0;
  let s = 0;
  for (let i = 0; i < j; i++) s += i === 1 || i === 3 ? REF_LEN[i] : REF_LEN[i] * k;
  return s + f * (j === 1 || j === 3 ? REF_LEN[j] : REF_LEN[j] * k);
}
/** the u at arc length s (m) along the depth-d curve */
export function uAtArc(s: number, d: number): number {
  const k = (R0 + d) / R0;
  const P = perimeter(d);
  s = ((s % P) + P) % P;
  let ref = 0;
  for (let j = 0; j < 5; j++) {
    const L = j === 1 || j === 3 ? REF_LEN[j] : REF_LEN[j] * k;
    if (s <= L || j === 4) return (ref + (Math.min(s, L) / L) * REF_LEN[j]) / REF_P;
    s -= L;
    ref += REF_LEN[j];
  }
  return 1;
}

// ---------------------------------------------------------------- rows
/** a band's row r (0-based) tread: front-edge depth, y */
export const treadD = (b: Band, r: number) => b.dF + r * BOWL.tread;
export const treadY = (b: Band, r: number) => b.yF + r * b.riser;
/** the seat pan's depth and height for row r (0-based) of band b */
export const panD = (b: Band, r: number) => treadD(b, r) + BOWL.panBack;
export const panY = (b: Band, r: number) => treadY(b, r) + BOWL.panUp;
/** a band's reference-row depth (sections are equal arcs there: BOWL.refRow) */
export const refD = (b: Band) => panD(b, BOWL.refRow);

// ---------------------------------------------------------------- sections and aisles
export interface SectionInfo {
  sec: number;
  band: number;
  tier: 0 | 1;
  /** index within its band (0-based, clockwise from u = 0) */
  k: number;
  /** u range of the seats (aisle edge to aisle edge, at the middle row), and its middle */
  u0: number;
  u1: number;
  uMid: number;
  /** v range (row 1 .. row 25) */
  v0: number;
  v1: number;
  /** the middle of the section (row 13, between cols 20 and 21; seat-pan height) */
  centre: THREE.Vector3;
  /** the aisle widths on its anticlockwise (col 1) and clockwise (col 40) sides */
  aisleL: number;
  aisleR: number;
  /** seat pitch along the row on the straights (m; in the curved ends it widens toward the back) */
  pitch: number;
}
export interface Aisle {
  band: number;
  /** boundary index in its band: aisle k sits between section k−1 and section k (anticlockwise → clockwise) */
  k: number;
  u: number;
  width: number;
  tunnel: boolean;
  /** the section on its clockwise side */
  secCW: number;
  /** the section on its anticlockwise side */
  secACW: number;
}
export interface Tunnel {
  band: number;
  k: number;
  u: number;
  /** the vomitory pit's first and last row (0-based) */
  rows: [number, number];
  /** the opening's floor centre (world) */
  mouth: THREE.Vector3;
  /** horizontal, toward the field */
  facing: THREE.Vector3;
  /** the section numbers either side (painted on the tunnel's walls) */
  secCW: number;
  secACW: number;
}

export const SECTIONS: SectionInfo[] = [];
export const AISLES: Aisle[] = [];
export const TUNNELS: Tunnel[] = [];
/** per band: the boundary arcs (m along its reference row) of aisle centres, and each aisle's width */
const BAND_LAYOUT: { arc: number[]; width: number[]; pitch: number; dMid: number }[] = [];

/** the v of v-row p */
const vOfRow = (p: number) => p / BOWL.vrowMax;

{
  for (let b = 0; b < BOWL.bands.length; b++) {
    const B = BOWL.bands[b];
    const n = B.sections;
    const dMid = refD(B);
    const P = perimeter(dMid);
    const width = Array.from({ length: n }, (_, k) => (k % BOWL.tunnelEvery === 0 ? BOWL.tunnelAisle : BOWL.aisle));
    const sumA = width.reduce((a, w) => a + w, 0);
    const pitch = (P - sumA) / (n * BOWL.cols);
    const arc: number[] = [];
    let s = 0;
    for (let k = 0; k < n; k++) {
      arc.push(s);
      s += width[k] / 2 + BOWL.cols * pitch + width[(k + 1) % n] / 2;
    }
    BAND_LAYOUT.push({ arc, width, pitch, dMid });
    for (let k = 0; k < n; k++) {
      const sec = B.first + k;
      const a0 = arc[k] + width[k] / 2;
      const a1 = a0 + BOWL.cols * pitch;
      const u0 = uAtArc(a0, dMid);
      const u1 = uAtArc(a1, dMid);
      const uMid = uAtArc((a0 + a1) / 2, dMid);
      const pp = pathPoint(uMid, panD(B, 12));
      SECTIONS[sec] = {
        sec,
        band: b,
        tier: B.tier,
        k,
        u0,
        u1,
        uMid,
        v0: vOfRow(B.vrow),
        v1: vOfRow(B.vrow + BOWL.rows - 1),
        centre: new THREE.Vector3(pp.x, panY(B, 12), pp.z),
        aisleL: width[k],
        aisleR: width[(k + 1) % n],
        pitch,
      };
      const ua = uAtArc(arc[k], dMid);
      const tunnel = width[k] > BOWL.aisle;
      AISLES.push({ band: b, k, u: ua, width: width[k], tunnel, secCW: sec, secACW: B.first + ((k + n - 1) % n) });
      if (tunnel) {
        const [r0] = B.tunnelRows;
        const pm = pathPoint(ua, treadD(B, r0));
        TUNNELS.push({
          band: b,
          k,
          u: ua,
          rows: [...B.tunnelRows] as [number, number],
          mouth: new THREE.Vector3(pm.x, treadY(B, r0) - 2.4, pm.z),
          facing: new THREE.Vector3(-pm.nx, 0, -pm.nz),
          secCW: sec,
          secACW: B.first + ((k + n - 1) % n),
        });
      }
    }
  }
}

/** the section number at u in a band (the aisle counts with the section clockwise of it) */
export function sectionAt(u: number, band: number): number {
  const L = BAND_LAYOUT[band];
  const B = BOWL.bands[band];
  const s = arcAt(((u % 1) + 1) % 1, L.dMid);
  let k = 0;
  for (let i = 0; i < L.arc.length; i++) if (L.arc[i] <= s) k = i;
  return B.first + k;
}

// ---------------------------------------------------------------- the seats
const N = 100 * 1000;
export const SEATS = {
  count: N,
  pos: new Float32Array(N * 3),
  yaw: new Float32Array(N),
  sec: new Uint8Array(N),
  row: new Uint8Array(N),
  col: new Uint8Array(N),
  tier: new Uint8Array(N),
  band: new Uint8Array(N),
  u: new Float32Array(N),
  v: new Float32Array(N),
  tread: new Float32Array(N),
};

export const seatIndex = (sec: number, row: number, col: number) => (sec - 1) * 1000 + (row - 1) * BOWL.cols + (col - 1);

{
  const pp: PlanPoint = { x: 0, z: 0, nx: 0, nz: 0 };
  for (let sec = 1; sec <= 100; sec++) {
    const S = SECTIONS[sec];
    const B = BOWL.bands[S.band];
    const L = BAND_LAYOUT[S.band];
    const a0 = L.arc[S.k] + L.width[S.k] / 2;
    for (let r = 0; r < BOWL.rows; r++) {
      const d = panD(B, r);
      const y = panY(B, r);
      const v = vOfRow(B.vrow + r);
      for (let c = 0; c < BOWL.cols; c++) {
        const u = uAtArc(a0 + (c + 0.5) * L.pitch, L.dMid);
        pathPoint(u, d, pp);
        const i = seatIndex(sec, r + 1, c + 1);
        SEATS.pos[i * 3] = pp.x;
        SEATS.pos[i * 3 + 1] = y;
        SEATS.pos[i * 3 + 2] = pp.z;
        SEATS.yaw[i] = Math.atan2(-pp.nx, -pp.nz);
        SEATS.sec[i] = sec;
        SEATS.row[i] = r + 1;
        SEATS.col[i] = c + 1;
        SEATS.tier[i] = B.tier;
        SEATS.band[i] = S.band;
        SEATS.u[i] = u;
        SEATS.v[i] = v;
        SEATS.tread[i] = treadY(B, r);
      }
    }
  }
}

// ---------------------------------------------------------------- frames
export interface SeatFrame {
  /** the seat pan's centre */
  pos: THREE.Vector3;
  /** horizontal, toward the field */
  facing: THREE.Vector3;
  /** horizontal, the fan's right hand (= −(clockwise)) */
  right: THREE.Vector3;
  up: THREE.Vector3;
  /** rotation with local +z = facing, +y = up, +x = the fan's left */
  quat: THREE.Quaternion;
  yaw: number;
  /** the tread under the fan's feet (front half of the row, centred on the seat) */
  foot: THREE.Vector3;
  /** where a seated fan holds a card up at chest/face height (its centre; card faces the field) */
  cardSeated: THREE.Vector3;
  /** where a standing fan holds it (head height) */
  cardStanding: THREE.Vector3;
  /** a seated fan's eye (for seatPOV) */
  eye: THREE.Vector3;
  sec: number;
  row: number;
  col: number;
  u: number;
  v: number;
}

/** the frame of seat i (pass `out` to reuse vectors) */
export function seatFrame(i: number, out?: SeatFrame): SeatFrame {
  const f: SeatFrame =
    out ??
    ({
      pos: new THREE.Vector3(),
      facing: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      quat: new THREE.Quaternion(),
      foot: new THREE.Vector3(),
      cardSeated: new THREE.Vector3(),
      cardStanding: new THREE.Vector3(),
      eye: new THREE.Vector3(),
    } as SeatFrame);
  const yaw = SEATS.yaw[i];
  f.pos.set(SEATS.pos[i * 3], SEATS.pos[i * 3 + 1], SEATS.pos[i * 3 + 2]);
  f.facing.set(Math.sin(yaw), 0, Math.cos(yaw));
  f.right.set(-f.facing.z, 0, f.facing.x);
  f.up.set(0, 1, 0);
  f.quat.setFromAxisAngle(f.up, yaw);
  f.yaw = yaw;
  f.foot.copy(f.pos).addScaledVector(f.facing, 0.36).setY(SEATS.tread[i]);
  f.cardSeated.copy(f.pos).addScaledVector(f.facing, 0.28).setY(f.pos.y + 0.75);
  f.cardStanding.copy(f.pos).addScaledVector(f.facing, 0.3).setY(SEATS.tread[i] + 1.62);
  f.eye.copy(f.pos).addScaledVector(f.facing, -0.04).setY(f.pos.y + 0.78);
  f.sec = SEATS.sec[i];
  f.row = SEATS.row[i];
  f.col = SEATS.col[i];
  f.u = SEATS.u[i];
  f.v = SEATS.v[i];
  return f;
}

/** the band and fractional row (0-based, may fall in a gap) for v */
function bandRow(v: number): { b0: number; r0: number; b1: number; r1: number; f: number } {
  const p = v * BOWL.vrowMax;
  const bs = BOWL.bands;
  for (let b = 0; b < bs.length; b++) {
    const lo = bs[b].vrow;
    const hi = lo + BOWL.rows - 1;
    if (p <= hi || b === bs.length - 1) {
      if (p >= lo || b === 0) return { b0: b, r0: p - lo, b1: b, r1: p - lo, f: 0 };
      // in the gap below band b: between band b−1's last row and band b's first
      const plo = bs[b - 1].vrow + BOWL.rows - 1;
      return { b0: b - 1, r0: BOWL.rows - 1, b1: b, r1: 0, f: (p - plo) / (lo - plo) };
    }
  }
  return { b0: 2, r0: 24, b1: 2, r1: 24, f: 0 };
}

/** the seat surface at (u, v) (world; seat-pan height + lift). In the promenade/balcony gaps it interpolates. */
export function bowlPoint(u: number, v: number, lift = 0, out = new THREE.Vector3()): THREE.Vector3 {
  const { b0, r0, b1, r1, f } = bandRow(v);
  const B0 = BOWL.bands[b0];
  const B1 = BOWL.bands[b1];
  const d = panD(B0, r0) * (1 - f) + panD(B1, r1) * f;
  const y = panY(B0, r0) * (1 - f) + panY(B1, r1) * f;
  const p = pathPoint(u, d);
  return out.set(p.x, y + lift, p.z);
}
/** horizontal direction toward the field at u */
export function bowlFacing(u: number, out = new THREE.Vector3()): THREE.Vector3 {
  const p = pathPoint(u, 0);
  return out.set(-p.nx, 0, -p.nz);
}

/** aisle k of a band: the stair's centre line at a row's tread (0-based row; fractional ok), world */
export function aislePoint(band: number, k: number, row: number, out = new THREE.Vector3()): THREE.Vector3 {
  const a = AISLES.find((x) => x.band === band && x.k === k)!;
  const B = BOWL.bands[band];
  const p = pathPoint(a.u, treadD(B, row) + BOWL.tread * 0.5);
  return out.set(p.x, treadY(B, Math.floor(row)) + (row % 1 >= 0.5 ? B.riser / 2 : 0), p.z);
}

// ---------------------------------------------------------------- the gates (band 0's aisles onto the apron)
/** the steps down the front wall's face at the foot of each band-0 aisle */
export const GATE = { steps: 8, run: 0.3, walkD: 1.15 };
export interface Gate {
  k: number;
  u: number;
  width: number;
  /** on the walkway behind the wall, at the aisle's foot */
  top: THREE.Vector3;
  /** on the apron at the bottom step */
  foot: THREE.Vector3;
  /** horizontal, toward the field */
  facing: THREE.Vector3;
}
export const GATES: Gate[] = AISLES.filter((a) => a.band === 0).map((a) => {
  const t = pathPoint(a.u, GATE.walkD);
  const f = pathPoint(a.u, -GATE.steps * GATE.run - 0.25);
  return {
    k: a.k,
    u: a.u,
    width: a.width,
    top: new THREE.Vector3(t.x, BOWL.frontWall.y, t.z),
    foot: new THREE.Vector3(f.x, 0, f.z),
    facing: new THREE.Vector3(-t.nx, 0, -t.nz),
  };
});
