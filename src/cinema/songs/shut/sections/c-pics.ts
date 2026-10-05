import * as THREE from 'three';
import { INK, CLEAR, DOWN, Picture, cardsEye, type CardSection, type Region, type Ink } from '../../../heroes/sd-cards.ts';
import { WORLD, paintWorld, ringInks, SITES, project } from '../../../heroes/sd-map.ts';
import { SEATS, SECTIONS } from '../../../heroes/sd-stadium.ts';
import { llDir, dirLL } from '../../../heroes/planet.ts';

/**
 * C's STUNT PICTURES (builder C), drawn at seat resolution with B's card-section helpers (heroes/sd-cards-picture.ts:
 * one cell per card; inks are the stunt's colour set). Words come from copy.ts via the callers.
 *
 *   NORTH, FAR                       the two stands C draws on: the north end under the scoreboard (read from the
 *                                    south stand's platform) and the east stand (the money shot, read from the west)
 *   wordPic(cards, R, text, o)       one huge word across a whole stand (WHEN?, WHO?, US)
 *   earthPic(cards, R, o)            THE EARTH: an orthographic globe (B's coastlines, sd-map WORLD) in sea and land
 *                                    on white card stock, an ice-blue rim of air, polar ice; read straight from R.from
 *   cellOf(cards, R, seat)           the picture cell a seat shows (for YOUR seat's ink)
 *   planesPic(cards, R, k)           v2's home-front poster: formations of white aircraft (seen from below) across
 *                                    a sea-blue sky, flip frame k (they fly one step per beat)
 *   planesInk(seat, k)               the same formations over the WHOLE bowl, per seat by (u, v): every card a plane
 *   onePercentInk(seat, sec, ...)    v2's last picture: every section dark but one, which holds the shutdown's
 *                                    little picture (a world map with its watched sites ringed) and seats to spare
 */

// ---------------------------------------------------------------- regions
/** the north end, under the scoreboard: read from the south stand's camera platform */
export const NORTH_U = { u0: 0.885, u1: 0.115, uc: 0 };
export const NORTH: Region = { u0: NORTH_U.u0, u1: NORTH_U.u1, from: cardsEye(NORTH_U.uc), gaps: false, name: 'c/north' };
/** the east stand (YOUR seat's, sec 37): the money shot from the west stand's platform */
export const FAR_U = { u0: 0.16, u1: 0.34, uc: 0.25 };
export const FAR: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), gaps: false, name: 'c/far' };
/** the east stand for round pictures (THE EARTH): the promenade and the balcony stay holes in the picture, so a
 *  circle reads round from the west stand (gaps: true) */
export const FAR_ROUND: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), name: 'c/far-round' };
/** everything else (u wraps) */
export const NOT_FAR: Region = { u0: FAR_U.u1, u1: FAR_U.u0, name: 'c/notfar' };
export const NOT_NORTH: Region = { u0: NORTH_U.u1, u1: NORTH_U.u0, name: 'c/notnorth' };

// ---------------------------------------------------------------- words
export interface WordOpts {
  id: string;
  ink?: Ink;
  bg?: Ink;
  /** inset in cells */
  pad?: number;
  /** a second, smaller line under the word (e.g. a label) */
  maxLines?: number;
}
/** one huge word across a whole stand: card-stunt capitals (B's text helper, kit/fit.ts inside) */
export function wordPic(cards: CardSection, R: Region, text: string, o: WordOpts) {
  return cards.picture(R, (p) => {
    p.fill(o.bg ?? INK.white);
    const pad = o.pad ?? 2;
    p.text(text, { x: pad, y: pad, w: p.w - pad * 2, h: p.h - pad * 2 }, o.ink ?? INK.red, { id: o.id, maxLines: o.maxLines ?? 1, tracking: 0.06 });
  });
}

// ---------------------------------------------------------------- the Earth
const MASK_W = 720;
const MASK_H = 360;
let MASK: Uint8Array | null = null;
/** an equirect land mask (row 0 = 90 N, lon −180 … 180) from B's coastlines, so C's Earth and B's map agree */
function landMask() {
  if (MASK) return MASK;
  const c = document.createElement('canvas');
  c.width = MASK_W;
  c.height = MASK_H;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const X = (lon: number) => ((lon + 180) / 360) * MASK_W;
  const Y = (lat: number) => ((90 - lat) / 180) * MASK_H;
  const fill = (polys: [number, number][][], col: string) => {
    x.fillStyle = col;
    x.beginPath();
    for (const poly of polys)
      poly.forEach(([lon, lat], i) => {
        if (i) x.lineTo(X(lon), Y(lat));
        else x.moveTo(X(lon), Y(lat));
      });
    x.fill();
  };
  x.fillStyle = '#000';
  x.fillRect(0, 0, MASK_W, MASK_H);
  fill(WORLD.land, '#fff');
  fill(WORLD.sea, '#000');
  // Antarctica (B's map stops at 55 S; a globe shows it): the ice shelf all round below 66 S
  x.fillStyle = '#808080';
  x.fillRect(0, Y(-66), MASK_W, MASK_H - Y(-66));
  const d = x.getImageData(0, 0, MASK_W, MASK_H).data;
  const m = new Uint8Array(MASK_W * MASK_H);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] > 200 ? 1 : d[i * 4] > 60 ? 2 : 0;
  MASK = m;
  return m;
}

export interface EarthOpts {
  /** the longitude and latitude at the disc's centre (deg) */
  lon0?: number;
  lat0?: number;
  /** the disc's centre and radius as fractions of the picture's apparent width / height (radius of the smaller) */
  cx?: number;
  cy?: number;
  r?: number;
  /** the air's rim (fraction of r) */
  air?: number;
  /** polar ice from this latitude (deg) */
  ice?: number;
  /** the ground outside the globe */
  ground?: Ink;
}
/** the globe's ink at an apparent point (dx, dy from the centre in units of r, y down) */
function globeInk(dx: number, dy: number, g: { C: THREE.Vector3; E: THREE.Vector3; N: THREE.Vector3 }, o: Required<EarthOpts>): Ink {
  const d2 = dx * dx + dy * dy;
  if (d2 > 1) return d2 < (1 + o.air) * (1 + o.air) ? INK.ice : o.ground;
  const pz = Math.sqrt(1 - d2);
  const v = new THREE.Vector3().addScaledVector(g.E, dx).addScaledVector(g.N, -dy).addScaledVector(g.C, pz);
  const ll = dirLL(v);
  if (Math.abs(ll.lat) >= o.ice) return INK.white;
  const m = landMask();
  const ix = Math.min(MASK_W - 1, Math.max(0, Math.floor(((ll.lon + 180) / 360) * MASK_W)));
  const iy = Math.min(MASK_H - 1, Math.max(0, Math.floor(((90 - ll.lat) / 180) * MASK_H)));
  const k = m[iy * MASK_W + ix];
  return k === 1 ? INK.land : k === 2 ? INK.white : INK.sea;
}
export function earthOpts(o: EarthOpts = {}): Required<EarthOpts> {
  return { lon0: 25, lat0: 18, cx: 0.5, cy: 0.5, r: 0.47, air: 0.06, ice: 74, ground: INK.white, ...o };
}
/** the globe's frame for a centre longitude/latitude */
function globeFrame(lon0: number, lat0: number) {
  const C = llDir(lon0, lat0);
  const E = llDir(lon0 + 90, 0);
  const N = new THREE.Vector3().crossVectors(C, E).normalize();
  if (N.y < 0) N.negate();
  return { C, E, N };
}
/** THE EARTH on a stand: an orthographic globe in sea and land on white stock, an ice-blue rim of air */
export function earthPic(cards: CardSection, R: Region, oo: EarthOpts = {}) {
  const o = earthOpts(oo);
  const g = globeFrame(o.lon0, o.lat0);
  return cards.picture(R, (p) => {
    const W = p.w;
    const H = p.h * p.aspect;
    const r = Math.min(W, H) * o.r;
    const cx = W * o.cx;
    const cy = H * o.cy;
    for (let y = 0; y < p.h; y++)
      for (let x = 0; x < p.w; x++) p.set(x, y, globeInk((x + 0.5 - cx) / r, ((y + 0.5) * p.aspect - cy) / r, g, o));
  });
}

/** the cell of a picture a seat shows (as B maps it), and the ink there */
export function cellOf(cards: CardSection, R: Region, p: Picture, seat: number): { x: number; y: number; ink: Ink } | null {
  const m = cards.regionMap(R);
  for (let k = 0; k < m.idx.length; k++)
    if (m.idx[k] === seat) {
      const x = Math.min(p.w - 1, Math.floor(m.px[k] * p.w));
      const y = Math.min(p.h - 1, Math.floor(m.py[k] * p.h));
      return { x, y, ink: p.get(x, y) };
    }
  return null;
}
// ---------------------------------------------------------------- v2: the planes
/** an aircraft seen from below (nose right): fuselage, wings, four engines, tailplane; in cells, centred */
function drawPlane(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  // fuselage
  c.ellipse(0, 0, 7.5, 1.05, 0, 0, Math.PI * 2);
  // wings: swept a little, tapered
  c.moveTo(1.6, -0.6);
  c.lineTo(-0.6, -7.8);
  c.lineTo(-2.0, -7.8);
  c.lineTo(-1.6, -0.6);
  c.closePath();
  c.moveTo(1.6, 0.6);
  c.lineTo(-0.6, 7.8);
  c.lineTo(-2.0, 7.8);
  c.lineTo(-1.6, 0.6);
  c.closePath();
  // tailplane
  c.moveTo(-5.4, -0.4);
  c.lineTo(-6.6, -3.0);
  c.lineTo(-7.4, -3.0);
  c.lineTo(-7.0, -0.4);
  c.closePath();
  c.moveTo(-5.4, 0.4);
  c.lineTo(-6.6, 3.0);
  c.lineTo(-7.4, 3.0);
  c.lineTo(-7.0, 0.4);
  c.closePath();
  c.fill();
  // engines on the wings
  for (const e of [-5.2, -2.6, 2.6, 5.2]) {
    c.beginPath();
    c.ellipse(0.9 - Math.abs(e) * 0.22, e, 1.1, 0.5, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
export const PLANES = {
  /** a plane's span in apparent cells, the formation's spacing (cells across, apparent cells down), the step per flip frame */
  size: 1.05,
  dx: 26,
  dy: 19,
  step: 6,
};
/** the north end's poster for flip frame k: white aircraft in staggered rows across a sea-blue sky */
export function planesPic(cards: CardSection, R: Region, k: number) {
  return cards.picture(R, (p) => {
    p.fill(INK.sea);
    p.shape((c, _W, _H, kx) => {
      c.save();
      c.scale(kx, kx);
      const H = p.h * p.aspect;
      for (let row = 0, y = PLANES.dy * 0.55; y < H + PLANES.dy; y += PLANES.dy, row++) {
        const off = ((k * PLANES.step + (row % 2) * PLANES.dx * 0.5) % PLANES.dx) - PLANES.dx;
        for (let x = off; x < p.w + PLANES.dx; x += PLANES.dx) drawPlane(c, x, y + (row % 2) * 1.5, PLANES.size);
      }
      c.restore();
    }, INK.white, 0.4);
  });
}
/** a plane's mask as a small bitmap (cells), for the whole-bowl formation */
let planeMask: { w: number; h: number; m: Uint8Array } | null = null;
function mask() {
  if (planeMask) return planeMask;
  const w = 18,
    h = 18,
    S = 8;
  const cv = document.createElement('canvas');
  cv.width = w * S;
  cv.height = h * S;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.scale(S, S);
  drawPlane(c, w / 2, h / 2, 1.05);
  const d = c.getImageData(0, 0, w * S, h * S).data;
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) a += d[((y * S + yy) * w * S + x * S + xx) * 4 + 3];
      m[y * w + x] = a / (S * S * 255) > 0.42 ? 1 : 0;
    }
  planeMask = { w, h, m };
  return planeMask;
}
/** every card in the bowl a part of the formation, flip frame k: white planes on sea, flying clockwise round */
export function planesInk(seat: number, k: number): Ink {
  const M = mask();
  // the bowl's cells: u round (≈1,400 seats a lap in the middle band), v-rows up the stands
  const U = SEATS.u[seat] * 1400 - k * PLANES.step;
  const Vr = SEATS.v[seat] * 84;
  const row = Math.floor(Vr / M.h);
  const x = (((U + (row % 2) * (M.w * 0.75)) % (M.w * 1.5)) + M.w * 1.5) % (M.w * 1.5);
  const y = Vr - row * M.h;
  const ix = Math.floor(x);
  const iy = Math.floor(M.h - 1 - y);
  if (ix >= M.w || iy < 0 || iy >= M.h) return INK.sea;
  return M.m[iy * M.w + ix] ? INK.white : INK.sea;
}

// ---------------------------------------------------------------- v2: one section = 1%
/** the one section's picture: a little world map (B's coastlines) with three of THE COUNT's sites ringed in many
 *  nations' colours, centred in the section with seats to spare round it (their cards down) */
export function onePercentPic(sec: number) {
  // the section's own grid: col 1..40 across (as the field sees it: col 1 at the fans' right, so mirrored), rows 1..25
  const p = new Picture(40, 25, 1.6);
  p.fill(DOWN);
  const r = { x: 8, y: 5, w: 24, h: 12 };
  paintWorld(p, r);
  for (const site of [0, 3, 5]) {
    const sI = SITES[site] ?? SITES[0];
    const [x, y] = project(sI.lon, sI.lat, r);
    p.rect(x - 0.5, y - 0.5, x + 1, y + 1, INK.chip);
    const inks = ringInks(site);
    p.ring(x, y, 2.2, 3.2, (a) => inks[Math.floor((a / (Math.PI * 2)) * inks.length) % inks.length]);
  }
  void sec;
  return p;
}
/** v2's last picture, per seat: black everywhere but `sec`, which shows `pic` (its own 40 × 25 grid) */
export function onePercentInk(seat: number, sec: number, pic: Picture): Ink {
  if (SEATS.sec[seat] !== sec) return INK.black;
  // col 1 is at the fans' right end of the row: as seen from the field, col 1 is on the LEFT
  const x = SEATS.col[seat] - 1;
  const y = 25 - SEATS.row[seat];
  return pic.get(x, y);
}
void SECTIONS;

export { INK, CLEAR, DOWN };
