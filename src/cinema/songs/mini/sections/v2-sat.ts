import { smooth, hash } from '../../../kit/anim.ts';
import type { C2 } from './v2-ui.ts';

/**
 * M1's satellite layer (sweep 9: the map was flat dark tiles and thin lines, the plainest shot in the film): North Dakota
 * from the air, as Maps' satellite view shows it, all drawn in code in map miles at any zoom (`s` = points per mile).
 *
 *   the land     the township grid's fields by the quarter section (half a mile), each its own crop: wheat stubble, a green
 *                crop, tilled soil, pasture, sunflowers; the tractor's passes as stripes once they're big enough not to
 *                alias (SAT.stripeFrom); soil mottling over everything
 *   pivots       centre-pivot circles: a green disc, its wheel tracks, the pivot arm and its shadow, dry corners outside
 *   water        prairie-pothole sloughs with a ring of cattails, a creek with trees along it, a lake far off
 *   trees        shelterbelts along some fields' north and west edges, crowns with their shadows to the north-west
 *   roads        gravel section roads a mile apart with grassy ditches, the township line paved, a rail line on the diagonal
 *   the farm     a gravel yard, a house (a shingled gable), a red barn, a long metal machine shed, four grain bins, trees
 *
 * drawSatellite(c, s, cx, cy, farm) draws it all under the map's labels; v2-maps.ts' drawMaps calls it. Pure: a function
 * of the view only. Tweak: SAT (colours, shares, the zoom each detail comes in at).
 */
export const SAT = {
  /** the crops (sRGB 0-255) and how strongly their passes stripe them */
  crops: [
    { rgb: [164, 146, 102], stripe: 0.09 }, // wheat stubble
    { rgb: [148, 132, 94], stripe: 0.1 }, // harvested, swaths still on it
    { rgb: [86, 100, 60], stripe: 0.06 }, // a green crop (soy, canola)
    { rgb: [96, 108, 66], stripe: 0.06 },
    { rgb: [104, 88, 72], stripe: 0.12 }, // tilled soil
    { rgb: [116, 116, 82], stripe: 0.04 }, // pasture
    { rgb: [124, 120, 72], stripe: 0.07 }, // sunflowers going over
  ] as { rgb: [number, number, number]; stripe: number }[],
  /** the land between (ditches, field margins) */
  land: '#6F7148',
  /** a quarter is a centre pivot this often; its disc's green and its dry corners */
  pivotShare: 0.12,
  pivot: [82, 100, 56] as [number, number, number],
  /** the farm's own quarter (gx, gy in half-miles): never a pivot, pasture round the yard */
  home: { gx: 0, gy: 0, crop: 5 },
  /** the tractor's passes: a tile of stripes spans this many miles (4 passes); they show from `stripeFrom` pt/mile (under it,
   *  sub-pixel stripes shimmer as moiré while the map zooms), full by `stripeFull` */
  tile: 0.024,
  stripeFrom: 110,
  stripeFull: 200,
  /** the soil's mottling: a soft noise this many miles across, this strong */
  mottle: { miles: 1.1, k: 0.2 },
  /** gravel roads (miles wide), the ditches either side, the paved township line */
  road: { w: 0.0055, ditch: 0.004, gravel: '#B9AC92', ditchCol: '#56663A', paved: '#77787A', pavedW: 0.008 },
  /** shelterbelts: how often a quarter has one on its north or west edge; crown radius and spacing (miles); they show from s */
  belt: { share: 0.22, r: 0.0042, gap: 0.0062, from: 45 },
  water: '#2C3D3E',
  cattail: '#5C5C38',
  /** the shadows: the sun low in the south-east, so they fall up and left (miles per mile of height) */
  shadow: { dx: -0.6, dy: -0.75, col: 'rgba(18,20,12,0.55)' },
};

const rgb = (c: readonly number[], k = 1) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;

/** a quarter section's field (gx, gy in half-miles) */
function field(gx: number, gy: number) {
  // neighbouring quarters often farm the same crop (a half or a whole section in one)
  const half = hash(gx * 3.7 + gy * 11.1 + 0.3) > 0.5;
  const kx = half ? Math.floor(gx / 2) * 2 : gx;
  const h = hash(kx * 17.3 + gy * 31.7);
  const crop = Math.floor(hash(kx * 5.1 + gy * 9.7 + 3) * SAT.crops.length);
  const home = gx === SAT.home.gx && gy === SAT.home.gy;
  const pivot = !home && hash(gx * 2.3 + gy * 7.9 + 1) < SAT.pivotShare;
  const angle = hash(kx * 1.3 + gy * 4.1 + 7) > 0.5 ? 0 : 90;
  const tone = 0.92 + 0.16 * hash(gx * 9.1 + gy * 2.7 + 5);
  return { h, crop: home ? SAT.home.crop : crop, pivot, angle, tone };
}

let tiles: CanvasPattern[] | null = null;
let mottle: CanvasPattern | null = null;
function canvas(w: number, h: number) {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  return k;
}
/** each crop's tile of passes (64 px: four stripes, a little grain) and the soil's mottling, made once */
function patterns(c: C2) {
  if (tiles && mottle) return;
  tiles = SAT.crops.map((cr, i) => {
    const k = canvas(64, 64);
    const g = k.getContext('2d')!;
    const im = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const pass = Math.sin((x / 16) * Math.PI * 2 + 0.6 * Math.sin(y / 9 + i));
        const f = 1 + cr.stripe * pass + 0.05 * (hash(x * 7.1 + y * 131.3 + i * 17) - 0.5);
        const o = (y * 64 + x) * 4;
        im.data[o] = cr.rgb[0] * f;
        im.data[o + 1] = cr.rgb[1] * f;
        im.data[o + 2] = cr.rgb[2] * f;
        im.data[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    return c.createPattern(k, 'repeat')!;
  });
  {
    // smooth value noise (tileable), mid-grey: lighter and darker soil, wetter hollows
    const N = 128, G = 8;
    const k = canvas(N, N);
    const g = k.getContext('2d')!;
    const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let a = 0, amp = 1, sum = 0;
        for (let oct = 0; oct < 3; oct++) {
          const per = G * (1 << oct);
          const fx = (x / N) * per, fy = (y / N) * per;
          const ix = Math.floor(fx), iy = Math.floor(fy);
          const tx = smooth(fx - ix), ty = smooth(fy - iy);
          const w = (p: number, q: number) => hash(((ix + p) % per) * 13.7 + ((iy + q) % per) * 71.3 + oct * 5.1);
          const n = (w(0, 0) * (1 - tx) + w(1, 0) * tx) * (1 - ty) + (w(0, 1) * (1 - tx) + w(1, 1) * tx) * ty;
          a += n * amp;
          sum += amp;
          amp *= 0.5;
        }
        const m = 128 + (a / sum - 0.5) * 255;
        const o = (y * N + x) * 4;
        im.data[o] = im.data[o + 1] = im.data[o + 2] = m;
        im.data[o + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    mottle = c.createPattern(k, 'repeat')!;
  }
}

/**
 * The satellite view under the map's labels. (cx, cy) is where the farm (`farm`, miles) sits on screen at s pt/mile;
 * w, h the screen in points.
 */
export function drawSatellite(c: C2, s: number, cx: number, cy: number, farm: { x: number; y: number }, w: number, h: number) {
  patterns(c);
  const X = (mx: number) => cx + (mx - farm.x) * s;
  const Y = (my: number) => cy + (my - farm.y) * s;
  const mx0 = farm.x - cx / s, mx1 = farm.x + (w - cx) / s;
  const my0 = farm.y - cy / s, my1 = farm.y + (h - cy) / s;
  c.save();
  c.fillStyle = SAT.land;
  c.fillRect(0, 0, w, h);
  // ---- the fields: whole sections far out (each its north-west quarter's crop), quarters from s 8
  const quarters = smooth((s - 8) / 5);
  const inset = (q: number) => Math.min(0.006, 0.6 / s) * (q > 0 ? 1 : 0);
  if (quarters < 1) {
    for (let gy = Math.floor(my0); gy <= Math.ceil(my1); gy++)
      for (let gx = Math.floor(mx0); gx <= Math.ceil(mx1); gx++) {
        const f = field(gx * 2, gy * 2);
        c.fillStyle = rgb(f.pivot ? SAT.pivot : SAT.crops[f.crop].rgb, f.tone);
        c.fillRect(X(gx), Y(gy), s + 0.5, s + 0.5);
      }
  }
  if (quarters > 0) {
    c.globalAlpha = quarters;
    const q = 0.5;
    const stripes = smooth((s - SAT.stripeFrom) / (SAT.stripeFull - SAT.stripeFrom));
    const e = inset(1);
    for (let gy = Math.floor(my0 / q); gy <= Math.ceil(my1 / q); gy++)
      for (let gx = Math.floor(mx0 / q); gx <= Math.ceil(mx1 / q); gx++) {
        const f = field(gx, gy);
        const x = X(gx * q + e), y = Y(gy * q + e), ww = (q - 2 * e) * s + 0.5, hh = (q - 2 * e) * s + 0.5;
        const cr = SAT.crops[f.crop];
        c.fillStyle = rgb(cr.rgb, f.tone * (f.pivot ? 0.96 : 1));
        c.fillRect(x, y, ww, hh);
        if (stripes > 0 && !f.pivot) {
          // the passes, anchored to the map so they ride it
          const pat = tiles![f.crop];
          const k = (SAT.tile * s) / 64;
          pat.setTransform(new DOMMatrix().translateSelf(X(0), Y(0)).rotateSelf(f.angle).scaleSelf(k, k));
          c.globalAlpha = quarters * stripes * f.tone;
          c.fillStyle = pat;
          c.fillRect(x, y, ww, hh);
          c.globalAlpha = quarters;
        }
        if (f.pivot && s > 14) {
          // the centre pivot: a lusher disc in the quarter, its wheel tracks, the arm and its shadow
          const pr = q * s * 0.48, px = X((gx + 0.5) * q), py = Y((gy + 0.5) * q);
          const g = c.createRadialGradient(px, py, 0, px, py, pr);
          g.addColorStop(0, rgb(SAT.pivot, 1.08 * f.tone));
          g.addColorStop(0.8, rgb(SAT.pivot, 0.98 * f.tone));
          g.addColorStop(1, rgb(SAT.pivot, 0.86 * f.tone));
          c.fillStyle = g;
          c.beginPath();
          c.arc(px, py, pr, 0, Math.PI * 2);
          c.fill();
          if (s > 40) {
            c.strokeStyle = `rgba(150,160,110,${0.35 * smooth((s - 40) / 60)})`;
            c.lineWidth = Math.max(0.4, s * 0.0016);
            for (let r = 1; r <= 6; r++) {
              c.beginPath();
              c.arc(px, py, (pr * r) / 6.4, 0, Math.PI * 2);
              c.stroke();
            }
            const a = f.h * 40;
            const ex = px + Math.cos(a) * pr, ey = py + Math.sin(a) * pr;
            c.strokeStyle = SAT.shadow.col;
            c.lineWidth = Math.max(0.5, s * 0.003);
            c.beginPath();
            c.moveTo(px + SAT.shadow.dx * 0.004 * s, py + SAT.shadow.dy * 0.004 * s);
            c.lineTo(ex + SAT.shadow.dx * 0.004 * s, ey + SAT.shadow.dy * 0.004 * s);
            c.stroke();
            c.strokeStyle = 'rgba(205,208,200,0.85)';
            c.lineWidth = Math.max(0.4, s * 0.0018);
            c.beginPath();
            c.moveTo(px, py);
            c.lineTo(ex, ey);
            c.stroke();
            c.fillStyle = '#9C9A90';
            c.beginPath();
            c.arc(px, py, Math.max(0.6, s * 0.004), 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    c.globalAlpha = 1;
  }
  // ---- the soil's mottling over the land, riding the map
  {
    const k = (SAT.mottle.miles * s) / 128;
    mottle!.setTransform(new DOMMatrix().translateSelf(X(0), Y(0)).scaleSelf(k, k));
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = SAT.mottle.k;
    c.fillStyle = mottle!;
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }
  // ---- water: a lake far off, the sloughs with their cattails, the creek
  const blob = (mx: number, my: number, r: number, e: number, rot: number, col: string, grow = 0) => {
    const x = X(mx), y = Y(my), rr = Math.max(0.5, (r + grow) * s);
    if (x < -rr * 2 || x > w + rr * 2 || y < -rr * 2 || y > h + rr * 2) return;
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rr, rr * e, rot, 0, Math.PI * 2);
    c.fill();
  };
  for (let i = 0; i < 9; i++) blob(-34 + hash(i * 3.3) * 9, -22 + hash(i * 5.9) * 7, 1.2 + hash(i * 1.7) * 2.4, 0.5 + hash(i * 2.1) * 0.5, hash(i) * 3, SAT.water);
  for (let i = 0; i < 90; i++) {
    const x = (hash(i * 3.1) - 0.5) * 40, y = (hash(i * 7.7 + 2) - 0.5) * 60, r = 0.03 + hash(i * 1.9) * 0.14, e = 0.5 + hash(i * 5.3) * 0.9;
    if (s > 30) blob(x, y, r, e, x, SAT.cattail, 0.012);
    blob(x, y, r, e, x, SAT.water);
  }
  {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 200; i++) {
      const my = -30 + i * 0.3;
      if (my < my0 - 1 || my > my1 + 1) continue;
      pts.push([X(-1.6 + Math.sin(my * 0.55) * 1.4 + Math.sin(my * 1.7 + 1) * 0.35), Y(my)]);
    }
    const line = (col: string, wd: number) => {
      c.strokeStyle = col;
      c.lineWidth = wd;
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    };
    if (pts.length > 1) {
      if (s > 25) line('rgba(48,66,36,0.9)', Math.max(1, s * 0.03));
      line(SAT.water, Math.max(0.8, s * 0.008));
    }
  }
  // ---- shelterbelts: rows of crowns along some quarters' north and west edges
  const tree = (mx: number, my: number, r: number, j: number) => {
    const x = X(mx), y = Y(my), rr = r * s;
    c.fillStyle = SAT.shadow.col;
    c.beginPath();
    c.arc(x + SAT.shadow.dx * r * 1.6 * s, y + SAT.shadow.dy * r * 1.6 * s, rr, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(x + rr * 0.35, y + rr * 0.35, rr * 0.1, x, y, rr);
    const tone = 0.85 + 0.3 * hash(j);
    g.addColorStop(0, rgb([74, 96, 52], tone));
    g.addColorStop(1, rgb([34, 50, 28], tone));
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, rr, 0, Math.PI * 2);
    c.fill();
  };
  if (s > SAT.belt.from) {
    c.globalAlpha = smooth((s - SAT.belt.from) / 40);
    const q = 0.5, B = SAT.belt;
    for (let gy = Math.floor(my0 / q); gy <= Math.ceil(my1 / q); gy++)
      for (let gx = Math.floor(mx0 / q); gx <= Math.ceil(mx1 / q); gx++) {
        const hb = hash(gx * 6.7 + gy * 3.9 + 11);
        if (hb > B.share) continue;
        const north = hb < B.share / 2;
        const n = Math.floor(q / B.gap);
        for (let k = 0; k < n; k++) {
          const a = (k + 0.5) * B.gap + (hash(k * 1.3 + gx) - 0.5) * 0.002;
          const mx = north ? gx * q + a : gx * q + 0.012, my = north ? gy * q + 0.012 : gy * q + a;
          if (X(mx) < -5 || X(mx) > w + 5 || Y(my) < -5 || Y(my) > h + 5) continue;
          tree(mx, my, B.r * (0.8 + 0.4 * hash(k * 2.9 + gy)), k + gx * 31 + gy * 7);
        }
      }
    c.globalAlpha = 1;
  }
  // ---- roads: gravel section roads a mile apart, grassy ditches, the township line paved; then the rail line
  {
    const R = SAT.road;
    const a = smooth((s - 6) / 30);
    c.globalAlpha = a;
    const road = (vertical: boolean, at: number) => {
      const paved = at % 6 === 0;
      const wd = Math.max(0.7, (paved ? R.pavedW : R.w) * s);
      const p = vertical ? X(at) : Y(at);
      if (s > 60) {
        c.fillStyle = R.ditchCol;
        const dw = R.ditch * s;
        if (vertical) c.fillRect(p - wd / 2 - dw, 0, wd + dw * 2, h);
        else c.fillRect(0, p - wd / 2 - dw, w, wd + dw * 2);
      }
      c.fillStyle = paved ? R.paved : R.gravel;
      if (vertical) c.fillRect(p - wd / 2, 0, wd, h);
      else c.fillRect(0, p - wd / 2, w, wd);
    };
    for (let gx = Math.floor(mx0); gx <= Math.ceil(mx1); gx++) road(true, gx);
    for (let gy = Math.floor(my0); gy <= Math.ceil(my1); gy++) road(false, gy);
    c.strokeStyle = '#6A655C';
    c.lineWidth = Math.max(0.6, s * 0.006);
    c.beginPath();
    c.moveTo(X(-20), Y(14));
    c.lineTo(X(20), Y(-9));
    c.stroke();
    c.globalAlpha = 1;
  }
  c.restore();
}

/**
 * The farmstead from the air, at (fx, fy) on screen, u points per 0.01 mile (16 m), faded in by a: a gravel yard and its
 * drive out to the section road at rx, a shingled house, a red barn, a long metal machine shed, four grain bins, trees,
 * each with its shadow to the north-west.
 */
export function drawFarmstead(c: C2, fx: number, fy: number, u: number, rx: number, a: number) {
  if (a <= 0) return;
  c.save();
  c.globalAlpha = a;
  const S = SAT.shadow;
  // the drive and the yard
  c.strokeStyle = '#B4A88E';
  c.lineWidth = Math.max(0.8, 0.9 * u);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(rx, fy + 2.2 * u);
  c.lineTo(fx - 3 * u, fy + 2.2 * u);
  c.stroke();
  c.fillStyle = '#A99D84';
  c.beginPath();
  c.moveTo(fx - 7 * u, fy - 6 * u);
  c.bezierCurveTo(fx + 2 * u, fy - 8 * u, fx + 11 * u, fy - 7 * u, fx + 10.5 * u, fy - 1 * u);
  c.bezierCurveTo(fx + 10 * u, fy + 5 * u, fx + 3 * u, fy + 6.5 * u, fx - 4 * u, fy + 5.5 * u);
  c.bezierCurveTo(fx - 8 * u, fy + 4 * u, fx - 8.5 * u, fy - 3 * u, fx - 7 * u, fy - 6 * u);
  c.fill();
  // the lawn round the house
  c.fillStyle = '#6E7E46';
  c.beginPath();
  c.ellipse(fx - 3.6 * u, fy + 0.2 * u, 3.4 * u, 2.8 * u, 0.2, 0, Math.PI * 2);
  c.fill();
  // a gable roof: two slopes (the sunlit one paler), the ridge, the shadow first
  const roof = (x: number, y: number, ww: number, hh: number, lit: string, dark: string, height: number, alongX: boolean) => {
    c.fillStyle = S.col;
    c.fillRect(fx + (x + S.dx * height) * u, fy + (y + S.dy * height) * u, ww * u, hh * u);
    if (alongX) {
      c.fillStyle = dark;
      c.fillRect(fx + x * u, fy + y * u, ww * u, (hh / 2) * u);
      c.fillStyle = lit;
      c.fillRect(fx + x * u, fy + (y + hh / 2) * u, ww * u, (hh / 2) * u);
    } else {
      c.fillStyle = dark;
      c.fillRect(fx + x * u, fy + y * u, (ww / 2) * u, hh * u);
      c.fillStyle = lit;
      c.fillRect(fx + (x + ww / 2) * u, fy + y * u, (ww / 2) * u, hh * u);
    }
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = Math.max(0.3, 0.12 * u);
    c.beginPath();
    if (alongX) {
      c.moveTo(fx + x * u, fy + (y + hh / 2) * u);
      c.lineTo(fx + (x + ww) * u, fy + (y + hh / 2) * u);
    } else {
      c.moveTo(fx + (x + ww / 2) * u, fy + y * u);
      c.lineTo(fx + (x + ww / 2) * u, fy + (y + hh) * u);
    }
    c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.strokeRect(fx + x * u, fy + y * u, ww * u, hh * u);
  };
  roof(-5, -1.2, 3.4, 2.6, '#7D766E', '#57514B', 0.5, true); // the house
  roof(1, -5.5, 4.4, 7.6, '#A9503E', '#7E3528', 0.9, false); // the barn
  roof(-4.6, 3.2, 5.8, 2.2, '#C9CCCB', '#A3A7A8', 0.6, true); // the machine shed
  // the shed's corrugations
  c.strokeStyle = 'rgba(80,84,86,0.35)';
  c.lineWidth = Math.max(0.2, 0.06 * u);
  for (let k = 1; k < 18; k++) {
    const x = fx + (-4.6 + (5.8 * k) / 18) * u;
    c.beginPath();
    c.moveTo(x, fy + 3.2 * u);
    c.lineTo(x, fy + 5.4 * u);
    c.stroke();
  }
  // grain bins: silver drums, a cone with its cap, each with its shadow
  for (let k = 0; k < 4; k++) {
    const bx = fx + (7.4 - (k === 3 ? 2.3 : 0)) * u, by = fy + (-4.4 + (k === 3 ? 0 : k * 2.3)) * u, r = (k === 3 ? 1.25 : 0.95) * u;
    c.fillStyle = S.col;
    c.beginPath();
    c.arc(bx + S.dx * 1.2 * u, by + S.dy * 1.2 * u, r, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(bx + r * 0.35, by + r * 0.35, r * 0.05, bx, by, r);
    g.addColorStop(0, '#E4E6E4');
    g.addColorStop(0.6, '#B7BAB9');
    g.addColorStop(1, '#7E8282');
    c.fillStyle = g;
    c.beginPath();
    c.arc(bx, by, r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8D9190';
    c.beginPath();
    c.arc(bx, by, r * 0.18, 0, Math.PI * 2);
    c.fill();
  }
  // trees round the house: the farm's own windbreak
  for (let k = 0; k < 9; k++) {
    const x = fx + (-8.6 + (hash(k * 2.1) - 0.5) * 1.2) * u, y = fy + (-6 + k * 1.45) * u, r = (0.9 + 0.5 * hash(k * 3.7)) * u;
    c.fillStyle = S.col;
    c.beginPath();
    c.arc(x + S.dx * r * 1.5, y + S.dy * r * 1.5, r, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(x + r * 0.35, y + r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, '#4E6834');
    g.addColorStop(1, '#22341C');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}
