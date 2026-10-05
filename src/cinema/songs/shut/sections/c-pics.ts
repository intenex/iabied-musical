import * as THREE from 'three';
import { INK, CLEAR, DOWN, Picture, cardsEye, type CardSection, type Region, type Ink } from '../../../heroes/sd-cards.ts';
import { WORLD } from '../../../heroes/sd-map.ts';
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
export { INK, CLEAR, DOWN };
