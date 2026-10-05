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
 *   racksPic(cards, R, s)            the rules' datacenter: a row of server racks in chip blue, the watchers from
 *                                    many nations round them (seal colours), each rack numbered as it's counted
 *   garagePic(cards, R, s, words)    a garage, door up: eight finned datacenter chips on a shelf each tagged FINE,
 *                                    the ninth sliding in, a red ring snapping round the shelf
 *   verdictPic(cards, R, head, word) a small black line over one huge red word (NINE, UNWATCHED: / ILLEGAL)
 *   pagePic(cards, R, s, words)      a journal page typed in row by row, RECIPE: A SMARTER AI, and the red stamp
 */

// ---------------------------------------------------------------- regions
/** the north end, under the scoreboard: read from the south stand's camera platform */
/** the north end's middle (sections either side of the board's centre line; the money shot from the south fits it) */
export const NORTH_U = { u0: 0.915, u1: 0.085, uc: 0 };
export const NORTH: Region = { u0: NORTH_U.u0, u1: NORTH_U.u1, from: cardsEye(NORTH_U.uc), gaps: false, name: 'c/north-mid' };
/** the east stand (YOUR seat's, sec 37): the money shot from the west stand's platform */
export const FAR_U = { u0: 0.16, u1: 0.34, uc: 0.25 };
export const FAR: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), gaps: false, name: 'c/far' };
/** the east stand for round pictures (THE EARTH): the promenade and the balcony stay holes in the picture, so a
 *  circle reads round from the west stand (gaps: true) */
export const FAR_ROUND: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), name: 'c/far-round' };
/** everything else (u wraps) */
export const NOT_FAR: Region = { u0: FAR_U.u1, u1: FAR_U.u0, name: 'c/notfar' };
/**
 * 9:16: the same stands, narrower (the frame is narrow, so the picture is drawn on the middle of each stand and fills
 * the frame's width instead of shrinking to a strip). A section picks its set once in setup: stands(cin.portrait).
 */
export const NORTH_P: Region = { u0: 0.935, u1: 0.065, from: cardsEye(NORTH_U.uc), gaps: false, name: 'c/north-p' };
export const FAR_P: Region = { u0: 0.2, u1: 0.3, from: cardsEye(FAR_U.uc), gaps: false, name: 'c/far-p' };
export const FAR_ROUND_P: Region = { u0: 0.2, u1: 0.3, from: cardsEye(FAR_U.uc), name: 'c/far-round-p' };
export interface Stands {
  NORTH: Region;
  FAR: Region;
  FAR_ROUND: Region;
}
/**
 * The vertical fov (deg) that fits a region's width in the frame from `eye` looking at `target` (default the
 * region's centre), with a margin; for 9:16 pass aspect 9/16. Cached per region name, eye and aspect.
 */
const fovCache = new Map<string, number>();
export function regionFov(cards: CardSection, R: Region, eye: THREE.Vector3, aspect: number, margin = 1.1, target?: THREE.Vector3) {
  const tg = target ?? cards.regionCentre(R);
  const key = `${R.name}|${eye.x.toFixed(1)},${eye.y.toFixed(1)},${eye.z.toFixed(1)}|${tg.x.toFixed(1)},${tg.y.toFixed(1)},${tg.z.toFixed(1)}|${aspect.toFixed(3)}|${margin}`;
  const hit = fovCache.get(key);
  if (hit) return hit;
  const m = cards.regionMap(R);
  const f = tg.clone().sub(eye).normalize();
  const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
  let h = 0;
  const d = new THREE.Vector3();
  for (let k = 0; k < m.idx.length; k += 7) {
    const i = m.idx[k];
    d.set(SEATS.pos[i * 3], SEATS.pos[i * 3 + 1], SEATS.pos[i * 3 + 2]).sub(eye);
    h = Math.max(h, Math.abs(Math.atan2(d.dot(r), d.dot(f))));
  }
  const v = (2 * Math.atan(Math.tan(h * margin) / aspect) * 180) / Math.PI;
  fovCache.set(key, v);
  return v;
}

export const stands = (portrait: boolean): Stands =>
  portrait ? { NORTH: NORTH_P, FAR: FAR_P, FAR_ROUND: FAR_ROUND_P } : { NORTH, FAR, FAR_ROUND };
export const NOT_NORTH: Region = { u0: NORTH_U.u1, u1: NORTH_U.u0, name: 'c/notnorth' };

// ---------------------------------------------------------------- words
/**
 * A region read from across the field maps its seats to the picture by their angle from the lens, so the upper tier
 * (farther away) covers only the middle of the picture's width: words in the top band keep this much clear each side.
 */
export const TOP_INSET = 0.13;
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
    // the upper tier is farther from the lens, so it covers only the middle of the picture's width: keep the word's
    // ends inside that (TOP_INSET each side)
    const pad = o.pad ?? 2;
    const px = Math.max(pad, p.w * TOP_INSET);
    p.text(text, { x: px, y: pad, w: p.w - px * 2, h: p.h - pad * 2 }, o.ink ?? INK.red, { id: o.id, maxLines: o.maxLines ?? 1, tracking: 0.06 });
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

/** every seat of a region and the ink its cell shows in a picture (as B maps it) */
export function inkMap(cards: CardSection, R: Region, p: Picture): Map<number, Ink> {
  const m = cards.regionMap(R);
  const out = new Map<number, Ink>();
  for (let k = 0; k < m.idx.length; k++) {
    const x = Math.min(p.w - 1, Math.floor(m.px[k] * p.w));
    const y = Math.min(p.h - 1, Math.floor(m.py[k] * p.h));
    out.set(m.idx[k], p.get(x, y));
  }
  return out;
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

// ---------------------------------------------------------------- shared drawing (apparent space, cells across)
type C2 = CanvasRenderingContext2D;
/** draw into a picture in apparent units (x cells across, y cells × aspect down), thresholded to `ink` */
function ap(p: Picture, ink: Ink, fn: (c: C2, W: number, H: number) => void, thr = 0.42) {
  p.shape(
    (c, _W, _H, kx) => {
      c.save();
      c.scale(kx, kx);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      fn(c, p.w, p.h * p.aspect);
      c.restore();
    },
    ink,
    thr,
  );
}
/** text inside an apparent box (converted to cells for B's text helper) */
function apText(p: Picture, str: string, x: number, y: number, w: number, h: number, ink: Ink, id: string, o: { maxLines?: number; align?: 'left' | 'center' | 'right' } = {}) {
  p.text(str, { x, y: y / p.aspect, w, h: h / p.aspect }, ink, { id, maxLines: o.maxLines ?? 1, align: o.align ?? 'center', pad: 0.3, tracking: 0.04 });
}
const SEAL_SET = [INK.gold, INK.green, INK.orange, INK.violet];

// ---------------------------------------------------------------- pre2: US, pointing at itself
/** a word with a big arrow either side pointing down at the stand's own people */
export function usPic(cards: CardSection, R: Region, text: string, o: { id: string; ink?: Ink; bg?: Ink; arrow?: Ink }) {
  return cards.picture(R, (p) => {
    p.fill(o.bg ?? INK.red);
    const H = p.h * p.aspect;
    apText(p, text, p.w * 0.27, H * 0.04, p.w * 0.46, H * 0.9, o.ink ?? INK.white, `${o.id}/word`);
    ap(p, o.arrow ?? INK.white, (c) => {
      for (const cx of [p.w * 0.13, p.w * 0.87]) {
        const w = p.w * 0.07;
        c.fillRect(cx - w * 0.35, H * 0.08, w * 0.7, H * 0.5);
        c.beginPath();
        c.moveTo(cx - w, H * 0.55);
        c.lineTo(cx + w, H * 0.55);
        c.lineTo(cx, H * 0.92);
        c.closePath();
        c.fill();
      }
    });
  });
}

// ---------------------------------------------------------------- rules: the datacenter
export interface RackState {
  /** 0..1 the watchers walking in round the racks */
  watchers: number;
  /** 0..1 how far the counting has got (the first rack is numbered as it starts; all by 1) */
  counted: number;
}
export const RACKS = { n: 10, w: 13, h: 44, gap: 3.5 };
export function racksPic(cards: CardSection, R: Region, s: RackState, id: string) {
  return cards.picture(R, (p) => {
    p.fill(INK.white);
    const H = p.h * p.aspect;
    // as many racks as fit the picture's width (10 across a whole stand, fewer in 9:16)
    const n = Math.max(4, Math.min(RACKS.n, Math.floor((p.w * 0.84 + RACKS.gap) / (RACKS.w + RACKS.gap))));
    const total = n * RACKS.w + (n - 1) * RACKS.gap;
    const x0 = (p.w - total) / 2;
    const y0 = H * 0.5 - RACKS.h * 0.55;
    // the floor line under the racks
    ap(p, INK.black, (c) => c.fillRect(x0 - 8, y0 + RACKS.h + 1, total + 16, 1.4));
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (RACKS.w + RACKS.gap);
      ap(p, INK.chip, (c) => c.fillRect(x, y0, RACKS.w, RACKS.h));
      // the servers' slots, white, and a status light on each
      ap(p, INK.white, (c) => {
        for (let k = 0; k < 6; k++) c.fillRect(x + 1.5, y0 + 13 + k * 4.8, RACKS.w - 3, 1.5);
      });
      if (s.counted > 0 && i < Math.min(n, Math.floor(s.counted * n) + 1)) apText(p, String(i + 1), x + 1, y0 + 1.5, RACKS.w - 2, 10.5, INK.white, `${id}/rack${i + 1}`);
    }
    // the watchers: little figures in many nations' colours, round the racks (more as they arrive)
    const nW = Math.round(s.watchers * 14);
    for (let k = 0; k < nW; k++) {
      const side = k % 2 === 0 ? -1 : 1;
      const j = Math.floor(k / 2);
      // first the two ends, then along the front
      let fx: number, fy: number;
      if (j < 2) {
        fx = side < 0 ? x0 - 7 - j * 6.5 : x0 + total + 7 + j * 6.5;
        fy = y0 + RACKS.h - 10;
      } else {
        fx = p.w / 2 + side * ((j - 2) * 13 + 6.5);
        fy = y0 + RACKS.h + 5;
      }
      const ink = SEAL_SET[k % SEAL_SET.length];
      ap(p, ink, (c) => {
        c.beginPath();
        c.arc(fx, fy, 2.2, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(fx - 3, fy + 11);
        c.lineTo(fx - 2.6, fy + 3.2);
        c.lineTo(fx + 2.6, fy + 3.2);
        c.lineTo(fx + 3, fy + 11);
        c.closePath();
        c.fill();
      });
    }
  });
}

// ---------------------------------------------------------------- rules: the garage
export interface GarageState {
  /** 0..1 the ninth chip sliding in from the right */
  nine: number;
  /** 0..1 the red ring round the shelf */
  ring: number;
}
/** a finned datacenter chip, seen from the front on the shelf: a heatsink's fins over a package, in apparent units */
function chipShape(p: Picture, x: number, y: number, w: number, h: number) {
  // the package (white edge) and the heatsink block in chip blue
  ap(p, INK.white, (c) => c.fillRect(x - 1, y - 1, w + 2, h + 2));
  ap(p, INK.chip, (c) => c.fillRect(x, y, w, h));
  // the fins: white vertical slots through the top two thirds
  ap(p, INK.white, (c) => {
    for (let k = 1; k < 5; k++) c.fillRect(x + (k * w) / 5 - 0.6, y + 1.5, 1.2, h * 0.62);
  });
}
export function garagePic(cards: CardSection, R: Region, s: GarageState, words: { fine: string; garage: string }, id: string) {
  return cards.picture(R, (p) => {
    // the north end is three bands of seats (gaps closed: ranks top to bottom), so the picture is three strips, each
    // one idea that reads from across the field: the balcony third the garage's painted sign over the rolled-up door,
    // the middle third the dark inside with the shelf and the chips, the bottom third a bracket under the first
    // eight and one big FINE
    p.fill(INK.white);
    const W = p.w;
    const H = p.h * p.aspect;
    const t3 = H / 3;
    const gx0 = W * 0.05,
      gx1 = W * 0.95;
    // the sign: white letters painted on a black board, the garage's eaves (a black band) above and below it
    ap(p, INK.black, (c) => {
      c.fillRect(gx0, t3 * 0.08, gx1 - gx0, t3 * 0.84);
    });
    apText(p, words.garage, W * TOP_INSET, t3 * 0.16, W * (1 - 2 * TOP_INSET), t3 * 0.68, INK.white, `${id}/garage`);
    // the inside: dark between two walls that run down to the floor; the rolled-up door's last slats at the top
    ap(p, INK.black, (c) => {
      c.fillRect(gx0, t3, gx1 - gx0, t3);
      c.fillRect(gx0, 2 * t3, 5, t3);
      c.fillRect(gx1 - 5, 2 * t3, 5, t3);
    });
    ap(p, INK.white, (c) => {
      for (let k = 0; k < 2; k++) c.fillRect(gx0 + 5, t3 + 2.5 + k * 4.2, gx1 - gx0 - 10, 2.2);
    });
    // the shelf near the foot of the middle third
    const sy = t3 * 1.86;
    ap(p, INK.orange, (c) => {
      c.fillRect(gx0 + 8, sy, gx1 - gx0 - 16, 2.6);
      for (const bx of [gx0 + 18, W / 2, gx1 - 18]) c.fillRect(bx - 1, sy + 2.6, 2, 4.5);
    });
    // nine slots: eight chips on the shelf, the ninth sliding in from the right
    const n = 9;
    const gap = Math.max(4, W * 0.022);
    const cw = Math.min(30, (gx1 - gx0 - 24 - gap * (n - 1)) / n);
    const ch = Math.min(t3 * 0.55, cw * 0.72);
    const total = n * cw + (n - 1) * gap;
    const cx0 = W / 2 - total / 2;
    for (let i = 0; i < 8; i++) chipShape(p, cx0 + i * (cw + gap), sy - ch - 1, cw, ch);
    if (s.nine > 0) {
      const xEnd = cx0 + 8 * (cw + gap);
      const x = xEnd + (1 - s.nine) * (gx1 - xEnd + 4);
      if (x < gx1 - 6) chipShape(p, Math.min(x, gx1 - cw - 8), sy - ch - 1, cw, ch);
    }
    // the bracket under the first eight, and FINE under it
    const bx0 = cx0,
      bx1 = cx0 + 8 * cw + 7 * gap;
    ap(p, INK.black, (c) => {
      const y = 2 * t3 + t3 * 0.1;
      c.fillRect(bx0, y, bx1 - bx0, 1.6);
      c.fillRect(bx0, y - 4, 1.6, 4);
      c.fillRect(bx1 - 1.6, y - 4, 1.6, 4);
      c.fillRect((bx0 + bx1) / 2 - 0.8, y, 1.6, 3.5);
    });
    apText(p, words.fine, bx0 + 4, 2 * t3 + t3 * 0.28, bx1 - bx0 - 8, t3 * 0.64, INK.green, `${id}/fine`);
    if (s.ring > 0) {
      // the red ring snaps round the shelf and all nine: a red frame round the inside, drawn clockwise from the top
      const x0 = gx0 + 2,
        x1 = gx1 - 2,
        y0 = t3 + 1,
        y1 = 2 * t3 - 1;
      const lw = Math.max(3.4, cw * 0.16);
      const per = 2 * (x1 - x0) + 2 * (y1 - y0);
      let left = s.ring * per;
      ap(
        p,
        INK.red,
        (c) => {
          const edge = (ax: number, ay: number, bx: number, by: number) => {
            const L = Math.hypot(bx - ax, by - ay);
            const k = Math.max(0, Math.min(1, left / L));
            left -= L;
            if (k <= 0) return;
            const ex = ax + (bx - ax) * k,
              ey = ay + (by - ay) * k;
            c.fillRect(Math.min(ax, ex) - lw / 2, Math.min(ay, ey) - lw / 2, Math.abs(ex - ax) + lw, Math.abs(ey - ay) + lw);
          };
          edge(W / 2, y0, x1, y0);
          edge(x1, y0, x1, y1);
          edge(x1, y1, x0, y1);
          edge(x0, y1, x0, y0);
          edge(x0, y0, W / 2, y0);
        },
        0.3,
      );
    }
  });
}

/** a small black line over one huge red word (the verdict in the silence) */
export function verdictPic(cards: CardSection, R: Region, head: string, word: string, id: string) {
  return cards.picture(R, (p) => {
    p.fill(INK.white);
    const H = p.h * p.aspect;
    apText(p, head, p.w * TOP_INSET, H * 0.04, p.w * (1 - 2 * TOP_INSET), H * 0.26, INK.black, `${id}/head`);
    apText(p, word, p.w * TOP_INSET * 0.6, H * 0.33, p.w * (1 - 1.2 * TOP_INSET), H * 0.64, INK.red, `${id}/word`);
  });
}

// ---------------------------------------------------------------- rules: the journal page and the stamp
export interface PageState {
  /** 0..1 rows of text typed in */
  typed: number;
  /** the stamp down */
  stamp: boolean;
}
export function pagePic(cards: CardSection, R: Region, s: PageState, words: { recipe: string; stamp: string }, id: string) {
  return cards.picture(R, (p) => {
    // the stand's three bands as the page's three parts (gaps closed: ranks top to bottom): the journal's title in
    // the balcony third, the text typed in down the other two, a figure; the stamp across the middle third
    p.fill(INK.black);
    const W = p.w;
    const H = p.h * p.aspect;
    const t3 = H / 3;
    const px0 = W * 0.1,
      px1 = W * 0.9;
    ap(p, INK.white, (c) => c.fillRect(px0, 0, px1 - px0, H));
    apText(p, words.recipe, W * TOP_INSET, t3 * 0.12, W * (1 - 2 * TOP_INSET), t3 * 0.66, INK.black, `${id}/title`);
    ap(p, INK.black, (c) => c.fillRect(px0 + 4, t3 * 0.86, px1 - px0 - 8, 1.4));
    // two columns of type, typed in row by row (the middle and bottom thirds); a figure of boxes and arrows
    const rows = 10;
    const colW = (px1 - px0 - 14) / 2;
    const shown = Math.floor(s.typed * rows * 2 + 1e-6);
    const rowY = (r: number) => t3 + 3 + r * ((2 * t3 - 6) / rows);
    ap(p, INK.black, (c) => {
      for (let k = 0; k < shown; k++) {
        const col = k >= rows ? 1 : 0;
        const r = k % rows;
        if (col === 1 && r >= 1 && r < 4) continue; // the figure's space
        const x = px0 + 5 + col * (colW + 4);
        const len = r === rows - 1 ? colW * 0.5 : colW * (0.8 + (0.2 * ((k * 7) % 5)) / 4);
        c.fillRect(x, rowY(r), len, 1.8);
      }
    });
    if (shown > rows + 2) {
      const fx = px0 + 9 + colW,
        fy = rowY(1) - 1;
      ap(p, INK.chip, (c) => {
        for (let k = 0; k < 3; k++) c.fillRect(fx + k * (colW / 3), fy, colW / 3 - 5, rowY(3) - fy);
      });
      ap(p, INK.black, (c) => {
        for (let k = 0; k < 2; k++) c.fillRect(fx + (k + 1) * (colW / 3) - 5, (fy + rowY(3)) / 2 - 0.6, 5, 1.2);
      });
    }
    if (s.stamp) {
      // the red rubber stamp, in one hit across the middle third: a thick border, the words in red, the print under it
      // blotted out by the stamp's ink pad (at card resolution a stamp has to read as one bold block)
      const sx0 = W * 0.14,
        sx1 = W * 0.86,
        sy0 = t3 + 2,
        sy1 = 2 * t3 - 2;
      ap(p, INK.red, (c) => c.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0));
      const b = Math.max(2.4, (sy1 - sy0) * 0.12);
      ap(p, INK.white, (c) => c.fillRect(sx0 + b, sy0 + b, sx1 - sx0 - 2 * b, sy1 - sy0 - 2 * b));
      apText(p, words.stamp, sx0 + b + 1.5, sy0 + b + 1, sx1 - sx0 - 2 * b - 3, sy1 - sy0 - 2 * b - 2, INK.red, `${id}/stamp`);
    }
  });
}

export { INK, CLEAR, DOWN };
