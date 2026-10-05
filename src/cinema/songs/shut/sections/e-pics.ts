import { SEATS, SECTIONS, TRACK } from '../../../heroes/sd-stadium.ts';
import { INK, CLEAR, cardsEye, type CardSection, type Picture, type Region } from '../../../heroes/sd-cards.ts';
import { NATIONS, nationOfSection, sealPixels } from '../../../heroes/sd-seals.ts';
import { SD_INK, type CardKey } from './e-inks.ts';
import { globeAbove, earthKeyAt, globeLon, type GlobeSpec, type GlobeFrame } from './e-earth.ts';

/**
 * E's PICTURES (builder E): what the cards show in chorus 3 and the outro, drawn with B's stunt helpers
 * (sd-cards-picture.ts: one cell per card) and A's seals (sd-seals.ts), plus the Earth on the field (e-earth.ts).
 * Flips are B's (the layer's flip kind gives each seat its delay); everything is a pure function of the frame time.
 */

// ---------------------------------------------------------------- the far stand (the money shot's)
/** the east stand, where chorus 3's far-stand pictures are drawn, read straight from the west stand's platform */
export const FAR_U = { u0: 0.16, u1: 0.34, uc: 0.25 };
export const FAR: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), gaps: false, name: 'chorus3/far-map' };
/** the far stand for B's pictures, which lay their content out band by band (the promenade and balcony as gaps) */
export const FAR_PIC: Region = { u0: FAR_U.u0, u1: FAR_U.u1, from: cardsEye(FAR_U.uc), name: 'chorus3/far' };
/** a third of the far stand (k = 0, 1, 2 left to right as the money shot sees it), read from the same eye */
export function farThird(k: number): Region {
  const w = (FAR_U.u1 - FAR_U.u0) / 3;
  return { u0: FAR_U.u0 + w * k, u1: FAR_U.u0 + w * (k + 1), from: cardsEye(FAR_U.uc), name: `chorus3/far-third${k}` };
}
/** the rest of the bowl (everything but the far stand; u wraps) */
export const REST: Region = { u0: FAR_U.u1, u1: FAR_U.u0, name: 'chorus3/rest' };

/** the chant on the far stand: white card-stunt capitals on red */
export function chantPicture(cards: CardSection, text: string, id: string): Picture {
  return cards.picture(FAR, (p) => p.fill(INK.red).text(text, { x: 3, y: 3, w: p.w - 6, h: p.h - 6 }, INK.white, { id }));
}

// ---------------------------------------------------------------- the nations: a seal in every section
/** the seal's size in cards (square in apparent space: a row reads a little taller than a seat is wide) */
export const SEAL = { size: 23, rowAspect: 1.05 };

/**
 * Every section shows its nation (A's nationOfSection): its emblem in the mark colour on its field colour, the
 * whole section a painted banner of cards. Stamped: the field outside a round seal turns to card stock, so each
 * section reads as a round seal pressed on paper.
 */
export function sealInk(seat: number, stamped: boolean): number {
  const sec = SEATS.sec[seat];
  const n = nationOfSection(sec);
  const N = NATIONS[n];
  const field = SD_INK[N.fieldKey] ?? INK.white;
  const mark = SD_INK[N.markKey] ?? INK.gold;
  // the section's own grid: col 1..40 left to right as the field sees it, row 1 (front) … 25 (back)
  const cx = (SEATS.col[seat] - 20.5) / SEAL.size;
  const cy = (SEATS.row[seat] - 13) / (SEAL.size / SEAL.rowAspect);
  const r = Math.hypot(cx, cy);
  if (stamped && r > 0.62) return INK.stock;
  if (stamped && r > 0.55) return mark;
  const px = Math.floor((cx + 0.5) * SEAL.size);
  const py = Math.floor((0.5 - cy) * SEAL.size);
  if (px < 0 || py < 0 || px >= SEAL.size || py >= SEAL.size) return field;
  return sealPixels(n, SEAL.size)[py * SEAL.size + px] ? mark : field;
}
void SECTIONS;

// ---------------------------------------------------------------- the whole world (chorus 3's payoff)
/** the Earth on the field: a round globe inside the track's inner kerb */
export const GLOBE: GlobeSpec = { cx: 0, cz: 0, ax: TRACK.rIn - 0.6, az: TRACK.rIn - 0.6, lat0: 18, north: [0, -1], ice: 70 };
/** the globe's centre longitude as it forms, and how far it turns per beat (deg) */
export const GLOBE_TURN = { lon0: 12, step: 4 };

let gCache: { lon: number; north: [number, number]; g: GlobeFrame } | null = null;
export function globeFrame(lon: number, north: [number, number]) {
  if (!gCache || gCache.lon !== lon || gCache.north[0] !== north[0] || gCache.north[1] !== north[1]) gCache = { lon, north, g: globeAbove({ ...GLOBE, north }, lon) };
  return gCache.g;
}
/** the field marcher's card at (x, z) in the breathe picture: the globe (north along `north`), white outside it */
export function fieldEarth(x: number, z: number, lon: number, north: [number, number] = GLOBE.north): CardKey {
  const k = earthKeyAt(x, z, globeFrame(lon, north));
  return k === null ? 'white' : k === 'ice' ? 'white' : k;
}
export { globeLon, CLEAR };
