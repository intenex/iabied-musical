import { SD } from '../songs/shut/palette.ts';
import { BOWL, SECTIONS } from './sd-stadium-map.ts';

/**
 * THE NATIONS (No. 18 "Shut It Down"; builder A owns it). Twelve fictional emblems, each a nation of the treaty,
 * drawn in the seal colours (SD gold, green, orange, violet, white: the nations' colours, always several at once,
 * never two sides). None is a real flag, party, movement or arrangement: each pairs one simple emblem with one field
 * colour, and no two nations share either pair.
 *
 * ---------------------------------------------------------------- API (stable; it only grows)
 *   import { NATIONS, nationOfSection, drawEmblem, drawBanner, drawWaxSeal, drawBadge, sealPixels, sealColors }
 *     from '../../../heroes/sd-seals.ts';
 *
 *   NATIONS[n]                n = 0..11: { id, emblem, field (hex), mark (hex), fieldKey, markKey } (keys name SD colours)
 *   nationOfSection(sec)      the nation whose painted banner hangs over that section (1–100); neighbours always
 *                             differ and every stretch of the bowl shows many nations
 *   NATIONS_SPREAD(k, from=0) k nations spread round the list (for a ring of watchers: never fewer than 4)
 *   drawEmblem(c, n, x, y, size, colour?, rough?)
 *                             the emblem alone, centred on (x, y) in a size × size box (canvas 2D, any scale);
 *                             rough 0..1 gives a hand-painted edge (a sign painter's brush)
 *   drawBanner(c, n, x, y, w, h, { seed, wear, number })
 *                             a painted cloth banner: the field, the emblem, a painted border, the hem's eyelets,
 *                             the weave, a little wear; `number` paints the section number in a corner
 *   drawWaxSeal(c, n | n[], x, y, r, { seed, ribbon })
 *                             a wax seal pressed with the emblem (an array of nations: a seal of several nations'
 *                             wax, swirled, with all their emblems round the rim: the treaty's, the letter's)
 *   drawBadge(c, n, x, y, r)  a small enamel lapel badge (metal rim, enamel field, the emblem raised)
 *   sealPixels(n, size)       the emblem at card-stunt resolution: Uint8Array(size·size), 0 = field card, 1 = mark
 *                             card (row 0 = top); with sealColors(n) = [field, mark] hex: B's rings and stamps
 */

export type Emblem = 'disc' | 'chevron' | 'dots' | 'bars' | 'ring' | 'diamond' | 'sun' | 'wave' | 'squares' | 'crescent' | 'triangle' | 'key';
type ColKey = 'cardGold' | 'cardGreen' | 'cardOrange' | 'cardViolet' | 'cardWhite';

export interface Nation {
  id: number;
  emblem: Emblem;
  fieldKey: ColKey;
  markKey: ColKey;
  field: string;
  mark: string;
}

const DEF: [Emblem, ColKey, ColKey][] = [
  ['disc', 'cardGreen', 'cardGold'],
  ['chevron', 'cardViolet', 'cardWhite'],
  ['dots', 'cardOrange', 'cardWhite'],
  ['bars', 'cardWhite', 'cardGreen'],
  ['ring', 'cardGold', 'cardViolet'],
  ['diamond', 'cardWhite', 'cardOrange'],
  ['sun', 'cardViolet', 'cardGold'],
  ['wave', 'cardWhite', 'cardViolet'],
  ['squares', 'cardGold', 'cardGreen'],
  ['crescent', 'cardOrange', 'cardViolet'],
  ['triangle', 'cardGreen', 'cardWhite'],
  ['key', 'cardGold', 'cardWhite'],
];

export const NATIONS: Nation[] = DEF.map(([emblem, fieldKey, markKey], id) => ({ id, emblem, fieldKey, markKey, field: SD[fieldKey], mark: SD[markKey] }));
export const NATION_COUNT = NATIONS.length;

/** the nation of a section: consecutive sections step 5 round the list (coprime with 12: all twelve in any run of
 *  12), each band offset so the tiers above and below differ too */
export function nationOfSection(sec: number): number {
  const S = SECTIONS[sec];
  if (!S) return 0;
  return (S.k * 5 + S.band * 4) % NATION_COUNT;
}
/** k nations spread round the list, starting at `from` */
export const NATIONS_SPREAD = (k: number, from = 0) => Array.from({ length: k }, (_, i) => (from + Math.round((i * NATION_COUNT) / k)) % NATION_COUNT);
export const sealColors = (n: number): [string, string] => [NATIONS[n].field, NATIONS[n].mark];

// ---------------------------------------------------------------- the emblems (unit box: −1..1)
type C2 = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** trace emblem e in the unit box (−1..1, y down); returns the fill rule */
function trace(c: C2, e: Emblem): CanvasFillRule {
  const P = Math.PI;
  c.beginPath();
  switch (e) {
    case 'disc':
      c.arc(0, 0, 0.62, 0, 2 * P);
      return 'nonzero';
    case 'ring':
      c.arc(0, 0, 0.7, 0, 2 * P);
      c.moveTo(0.42, 0);
      c.arc(0, 0, 0.42, 0, 2 * P, true);
      return 'evenodd';
    case 'chevron':
      c.moveTo(-0.8, 0.45);
      c.lineTo(0, -0.4);
      c.lineTo(0.8, 0.45);
      c.lineTo(0.8, 0.85);
      c.lineTo(0, 0.0);
      c.lineTo(-0.8, 0.85);
      c.closePath();
      return 'nonzero';
    case 'dots':
      for (let i = 0; i < 5; i++) {
        const a = -P / 2 + (i * 2 * P) / 5;
        const x = Math.cos(a) * 0.55;
        const y = Math.sin(a) * 0.55;
        c.moveTo(x + 0.2, y);
        c.arc(x, y, 0.2, 0, 2 * P);
      }
      return 'nonzero';
    case 'bars':
      c.rect(-0.82, -0.5, 1.64, 0.32);
      c.rect(-0.82, 0.18, 1.64, 0.32);
      return 'nonzero';
    case 'diamond':
      c.moveTo(0, -0.82);
      c.lineTo(0.6, 0);
      c.lineTo(0, 0.82);
      c.lineTo(-0.6, 0);
      c.closePath();
      return 'nonzero';
    case 'sun':
      c.arc(0, 0, 0.36, 0, 2 * P);
      for (let i = 0; i < 8; i++) {
        const a = (i * 2 * P) / 8;
        const w = 0.16;
        c.moveTo(Math.cos(a - w) * 0.5, Math.sin(a - w) * 0.5);
        c.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
        c.lineTo(Math.cos(a + w) * 0.5, Math.sin(a + w) * 0.5);
        c.closePath();
      }
      return 'nonzero';
    case 'wave': {
      for (const y0 of [-0.28, 0.22]) {
        const N = 24;
        for (let i = 0; i <= N; i++) {
          const x = -0.85 + (1.7 * i) / N;
          const y = y0 + Math.sin(x * 4.2) * 0.14 - 0.1;
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        for (let i = N; i >= 0; i--) {
          const x = -0.85 + (1.7 * i) / N;
          c.lineTo(x, y0 + Math.sin(x * 4.2) * 0.14 + 0.12);
        }
        c.closePath();
      }
      return 'nonzero';
    }
    case 'squares': {
      const s = 0.34;
      for (const [x, y] of [
        [0, -0.5],
        [0, 0.5],
        [-0.5, 0],
        [0.5, 0],
      ])
        c.rect(x - s / 2 - 0.02, y - s / 2 - 0.02, s + 0.04, s + 0.04);
      return 'nonzero';
    }
    case 'crescent':
      c.arc(0, 0, 0.66, 0, 2 * P);
      c.moveTo(0.22 + 0.52, -0.14);
      c.arc(0.22, -0.14, 0.52, 0, 2 * P, true);
      return 'evenodd';
    case 'triangle':
      c.moveTo(0, -0.72);
      c.lineTo(0.78, 0.6);
      c.lineTo(-0.78, 0.6);
      c.closePath();
      return 'nonzero';
    case 'key':
      // the bow (a ring), the shaft, two bits
      c.arc(-0.42, 0, 0.36, 0, 2 * P);
      c.moveTo(-0.42 + 0.17, 0);
      c.arc(-0.42, 0, 0.17, 0, 2 * P, true);
      c.rect(-0.08, -0.09, 0.92, 0.18);
      c.rect(0.5, 0.09, 0.12, 0.26);
      c.rect(0.7, 0.09, 0.12, 0.2);
      return 'evenodd';
  }
}

/** the emblem, centred on (x, y) in a size × size box; rough adds a brush edge */
export function drawEmblem(c: C2, n: number, x: number, y: number, size: number, colour?: string, rough = 0, seed = 0) {
  const N = NATIONS[((n % NATION_COUNT) + NATION_COUNT) % NATION_COUNT];
  c.save();
  c.translate(x, y);
  c.scale(size / 2, size / 2);
  c.fillStyle = colour ?? N.mark;
  const rule = trace(c, N.emblem);
  c.fill(rule);
  if (rough > 0) {
    // a sign painter's edge: the same shape stroked thin and a touch offset, twice
    c.lineJoin = 'round';
    c.strokeStyle = colour ?? N.mark;
    for (let k = 0; k < 2; k++) {
      c.save();
      c.translate((hash(seed + k * 3.1) - 0.5) * 0.02 * rough, (hash(seed + k * 7.7) - 0.5) * 0.02 * rough);
      c.globalAlpha = 0.5;
      c.lineWidth = 0.025 * rough;
      trace(c, N.emblem);
      c.stroke();
      c.restore();
    }
  }
  c.restore();
}

/** a painted cloth banner (field, emblem, border, eyelets, weave, wear) in the rect x, y, w, h */
export function drawBanner(c: C2, n: number, x: number, y: number, w: number, h: number, o: { seed?: number; wear?: number; number?: number | string } = {}) {
  const N = NATIONS[((n % NATION_COUNT) + NATION_COUNT) % NATION_COUNT];
  const seed = o.seed ?? n;
  const wear = o.wear ?? 0.5;
  c.save();
  // the cloth
  c.fillStyle = N.field;
  c.fillRect(x, y, w, h);
  // a painted border inset (the mark's colour), brushed
  const b = Math.min(w, h) * 0.06;
  c.strokeStyle = N.mark;
  c.lineWidth = b * 0.55;
  c.globalAlpha = 0.92;
  c.strokeRect(x + b, y + b, w - 2 * b, h - 2 * b);
  c.globalAlpha = 1;
  // the emblem
  const s = Math.min(w * 0.62, h * 0.74);
  drawEmblem(c, n, x + w / 2, y + h / 2, s, N.mark, 1, seed);
  // the section number, painted small in the corner
  if (o.number !== undefined) {
    c.fillStyle = N.mark;
    c.font = `800 ${Math.round(h * 0.16)}px "Big Shoulders Display", sans-serif`;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    c.fillText(String(o.number), x + b * 1.9, y + h - b * 1.9);
    c.textAlign = 'start';
  }
  // the weave: fine horizontal and vertical threads
  c.globalAlpha = 0.07;
  c.fillStyle = '#000';
  const step = Math.max(2, Math.round(h / 90));
  for (let yy = y; yy < y + h; yy += step) c.fillRect(x, yy, w, 1);
  c.globalAlpha = 0.05;
  for (let xx = x; xx < x + w; xx += step) c.fillRect(xx, y, 1, h);
  // wear: rain streaks and faded patches
  for (let i = 0; i < 18; i++) {
    const r = hash(seed * 13 + i);
    const r2 = hash(seed * 7 + i * 3.3);
    c.globalAlpha = 0.06 * wear;
    c.fillStyle = r > 0.5 ? '#000' : '#fff';
    c.fillRect(x + r2 * w, y, Math.max(1, w * 0.004), h * (0.3 + r * 0.7));
  }
  // the hem's eyelets along the top
  c.globalAlpha = 1;
  const holes = Math.max(3, Math.round(w / (h * 0.45)));
  for (let i = 0; i < holes; i++) {
    const hx = x + (w * (i + 0.5)) / holes;
    c.fillStyle = '#C9C6BC';
    c.beginPath();
    c.arc(hx, y + b * 0.45, b * 0.28, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1A1A1C';
    c.beginPath();
    c.arc(hx, y + b * 0.45, b * 0.15, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** a wax seal pressed with the emblem; several nations: swirled wax and every emblem round the rim */
export function drawWaxSeal(c: C2, ns: number | number[], x: number, y: number, r: number, o: { seed?: number; ribbon?: boolean } = {}) {
  const list = Array.isArray(ns) ? ns : [ns];
  const seed = o.seed ?? list[0];
  c.save();
  c.translate(x, y);
  // the ribbon under it
  if (o.ribbon) {
    c.fillStyle = NATIONS[list[0]].field;
    c.beginPath();
    c.moveTo(-r * 0.25, r * 0.5);
    c.lineTo(-r * 0.55, r * 1.7);
    c.lineTo(-r * 0.35, r * 1.55);
    c.lineTo(-r * 0.2, r * 1.75);
    c.lineTo(0, r * 0.5);
    c.fill();
    c.fillStyle = NATIONS[list[list.length - 1]].field;
    c.beginPath();
    c.moveTo(r * 0.25, r * 0.5);
    c.lineTo(r * 0.55, r * 1.7);
    c.lineTo(r * 0.35, r * 1.55);
    c.lineTo(r * 0.2, r * 1.75);
    c.lineTo(0, r * 0.5);
    c.fill();
  }
  // the blob: an irregular round of spilled wax
  const blob = () => {
    c.beginPath();
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const rr = r * (1 + 0.07 * Math.sin(a * 5 + seed) + 0.05 * Math.sin(a * 11 + seed * 2.1) + 0.04 * (hash(seed + i) - 0.5));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  };
  blob();
  c.save();
  c.clip();
  // swirled wax: each nation's colour as a wedge of the pour; the wedges share their spiral edges (no gaps)
  const k = list.length;
  c.fillStyle = NATIONS[list[0]].field;
  c.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
  const edge = (a: number, rho: number) => a + 0.9 * (rho / r) * (rho / r);
  for (let i = 1; i < k; i++) {
    const a0 = (i / k) * Math.PI * 2 + seed;
    const a1 = ((i + 1) / k) * Math.PI * 2 + seed;
    c.fillStyle = NATIONS[list[i]].field;
    c.beginPath();
    c.moveTo(0, 0);
    for (let j = 0; j <= 10; j++) {
      const rho = (r * 1.35 * j) / 10;
      const a = edge(a0, rho);
      c.lineTo(Math.cos(a) * rho, Math.sin(a) * rho);
    }
    for (let j = 0; j <= 10; j++) {
      const a = edge(a0, r * 1.35) + ((edge(a1, r * 1.35) - edge(a0, r * 1.35)) * j) / 10;
      c.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35);
    }
    for (let j = 10; j >= 0; j--) {
      const rho = (r * 1.35 * j) / 10;
      const a = edge(a1, rho);
      c.lineTo(Math.cos(a) * rho, Math.sin(a) * rho);
    }
    c.closePath();
    c.fill();
  }
  // the pressed disc: a recess with a raised rim
  const g = c.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,0.28)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  c.fillStyle = g;
  c.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
  c.strokeStyle = 'rgba(0,0,0,0.35)';
  c.lineWidth = r * 0.05;
  c.beginPath();
  c.arc(0, 0, r * 0.74, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = r * 0.03;
  c.beginPath();
  c.arc(-r * 0.01, -r * 0.01, r * 0.77, Math.PI * 0.9, Math.PI * 1.6);
  c.stroke();
  // the emblems: one in the middle, the rest round the rim
  const ink = 'rgba(20,14,10,0.55)';
  const hi = 'rgba(255,255,255,0.3)';
  const press = (n: number, px: number, py: number, s: number) => {
    drawEmblem(c, n, px + s * 0.03, py + s * 0.03, s, hi);
    drawEmblem(c, n, px, py, s, ink);
  };
  press(list[0], 0, 0, r * (k > 1 ? 0.62 : 0.95));
  for (let i = 1; i < k; i++) {
    const a = -Math.PI / 2 + ((i - 1) / (k - 1)) * Math.PI * 2;
    press(list[i], Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.26);
  }
  c.restore();
  blob();
  c.strokeStyle = 'rgba(0,0,0,0.3)';
  c.lineWidth = r * 0.04;
  c.stroke();
  c.restore();
}

/** a small enamel lapel badge */
export function drawBadge(c: C2, n: number, x: number, y: number, r: number) {
  const N = NATIONS[n];
  c.save();
  c.translate(x, y);
  const g = c.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, '#E8E4D8');
  g.addColorStop(0.5, '#8C877C');
  g.addColorStop(1, '#D8D2C2');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = N.field;
  c.beginPath();
  c.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  c.fill();
  drawEmblem(c, n, 0, 0, r * 1.25, N.mark);
  const sh = c.createRadialGradient(-r * 0.35, -r * 0.4, 0, 0, 0, r);
  sh.addColorStop(0, 'rgba(255,255,255,0.45)');
  sh.addColorStop(0.35, 'rgba(255,255,255,0)');
  c.fillStyle = sh;
  c.beginPath();
  c.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** the emblem at card-stunt resolution: 0 = field, 1 = mark (row-major, row 0 at the top) */
const pixCache = new Map<string, Uint8Array>();
export function sealPixels(n: number, size: number): Uint8Array {
  const key = `${n}/${size}`;
  const hit = pixCache.get(key);
  if (hit) return hit;
  const S = size * 4;
  const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S });
  const c = cv.getContext('2d') as C2;
  c.fillStyle = '#000';
  c.fillRect(0, 0, S, S);
  drawEmblem(c, n, S / 2, S / 2, S * 0.96, '#fff');
  const d = c.getImageData(0, 0, S, S).data;
  const out = new Uint8Array(size * size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let s = 0;
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) s += d[((j * 4 + y) * S + i * 4 + x) * 4];
      out[j * size + i] = s / 16 > 110 ? 1 : 0;
    }
  pixCache.set(key, out);
  return out;
}

/** the band rows a banner hangs over (for placing): the fascia (band 2) and the front wall (band 0) */
export const BANNER_ROWS = { fasciaBand: 2, frontBand: 0, rows: BOWL.rows };
