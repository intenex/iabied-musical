import { clamp01, smooth, easeOutBack, easeInOutCubic, hash, lerp, seg } from '../../../kit/anim.ts';
import { fitText, drawFitted } from '../../../kit/fit.ts';
import { MN } from '../palette.ts';
import { V2 } from '../copy.ts';
import type { V2Times } from './v2-time.ts';
import { rrect, rgba, label, statusBar, captionCard, orbIcon, setTrack, haptic, SANS, PT_W, PT_H, type C2 } from './v2-ui.ts';

/**
 * M1 + M2 (builder C): "Found a lonely man in North Dakota, let him win at cards".
 *
 *   drawMaps(c, t, T)         the Maps app: the flat prairie of North Dakota as a dark-mode map
 *                             (the township-and-range grid of section roads one mile apart, quarter-
 *                             section fields, prairie-pothole sloughs, a creek, a rail line, shelterbelt
 *                             tree rows); zooming in from the state label onto one farmstead (house,
 *                             barn, grain bins) where the pin drops on "man"; the place card rises on
 *                             "Dakota"; the caption: Sable-mini befriends the loneliest people first.
 *   drawCards(c, t, T)        a card-game app: four aces flip on "win", YOU WIN, the streak's newest
 *                             pill lights on "cards", the balance counts up. Never the man himself.
 *
 * Both draw in phone points (the screen canvas arrives scaled to points). Words: copy.ts V2.maps / V2.cards.
 */

// ---------------------------------------------------------------- tweakables
/** the zoom (points per mile): from the state view to the farm, landing as the pin drops */
const ZOOM = { from: 5, to: 340, end: 420 };
/** the pin drops this long before "man" so it lands on it (s) */
const PIN_LEAD = 0.18;
/** the farmstead's position in miles from the map's origin (the grid is anchored to it) */
const FARM = { x: 0.32, y: 0.18 };
/** where the farm sits on screen (points) once zoomed */
const FARM_SCREEN = { x: 195, y: 330 };
/** the place card under the pin (pt) and the scale bar's height */
const PLACE = { y: 392, h: 104 };
const SCALE_Y = 640;
/** the cards screen's rows (pt): the caption top-left beside the RESOURCES widget, the fanned hand, YOU WIN, the streak, the balance, Sable-mini's bubble */
const CL = { caption: 112, cards: 304, win: 432, streak: 516, balance: 572, bubble: 634 };
/** the card flips (s between cards) */
const FLIP_GAP = 0.07;

// ---------------------------------------------------------------- maps
const LAND = '#1B1F1C';
const FIELD_TONES = ['#1E2420', '#202619', '#1A201E', '#23271C', '#1C2219', '#212520'];
const ROAD = '#3A3D3A';
const ROAD_MAJOR = '#545750';
const WATER = '#14304A';
const TREES = '#24402A';

/** prairie potholes: little sloughs, positions in miles (deterministic) */
const SLOUGHS = Array.from({ length: 70 }, (_, i) => ({
  x: (hash(i * 3.1) - 0.5) * 40,
  y: (hash(i * 7.7 + 2) - 0.5) * 60,
  r: 0.04 + hash(i * 1.9) * 0.16,
  e: 0.5 + hash(i * 5.3) * 0.9,
}));

function mapToScreen(mx: number, my: number, s: number, cx: number, cy: number) {
  return [cx + (mx - FARM.x) * s, cy + (my - FARM.y) * s] as const;
}

export function drawMaps(c: C2, t: number, T: V2Times) {
  c.save();
  const ph = PT_H;
  const tPin = T.man - PIN_LEAD;
  // zoom: exponential from the state view to the farm, easing into the pin; then a slow creep
  const zu = easeInOutCubic(clamp01((t - (T.t0 - 0.1)) / (tPin - (T.t0 - 0.1))));
  let s = ZOOM.from * Math.pow(ZOOM.to / ZOOM.from, zu);
  s *= lerp(1, ZOOM.end / ZOOM.to, smooth(clamp01((t - tPin) / 2.4)));
  // the camera pans from the state's centre onto the farm as it zooms
  const pan = 1 - Math.pow(1 - zu, 3);
  const cx = lerp(PT_W / 2 + 12 * s * 0.6, FARM_SCREEN.x, pan);
  const cy = lerp(ph * 0.45 + 6 * s * 0.4, FARM_SCREEN.y, pan);

  c.fillStyle = LAND;
  c.fillRect(0, 0, PT_W, ph);

  // fields: quarter sections (half a mile), each its own crop tone; only the visible ones
  const mx0 = FARM.x + (0 - cx) / s;
  const mx1 = FARM.x + (PT_W - cx) / s;
  const my0 = FARM.y + (0 - cy) / s;
  const my1 = FARM.y + (ph - cy) / s;
  if (s > 18) {
    const q = 0.5;
    for (let gy = Math.floor(my0 / q); gy <= Math.ceil(my1 / q); gy++) {
      for (let gx = Math.floor(mx0 / q); gx <= Math.ceil(mx1 / q); gx++) {
        const h = hash(gx * 17.3 + gy * 31.7);
        c.fillStyle = FIELD_TONES[Math.floor(h * FIELD_TONES.length)];
        const [x, y] = mapToScreen(gx * q, gy * q, s, cx, cy);
        c.globalAlpha = smooth((s - 18) / 30);
        c.fillRect(x, y, q * s + 0.5, q * s + 0.5);
        // centre-pivot circles on some quarters (irrigated fields read from the air)
        if (h > 0.93 && s > 40) {
          const pr = q * s * 0.47;
          const pcx = x + (q * s) / 2;
          const pcy = y + (q * s) / 2;
          c.strokeStyle = 'rgba(70,84,62,0.55)';
          c.lineWidth = Math.max(0.5, s * 0.004);
          c.beginPath();
          c.arc(pcx, pcy, pr, 0, Math.PI * 2);
          c.moveTo(pcx, pcy);
          c.lineTo(pcx + Math.cos(h * 40) * pr, pcy + Math.sin(h * 40) * pr);
          c.stroke();
        }
      }
    }
    c.globalAlpha = 1;
  }
  // sloughs (prairie potholes)
  c.fillStyle = WATER;
  for (const p of SLOUGHS) {
    const [x, y] = mapToScreen(p.x, p.y, s, cx, cy);
    const r = Math.max(0.6, p.r * s);
    if (x < -r || x > PT_W + r || y < -r || y > ph + r) continue;
    c.beginPath();
    c.ellipse(x, y, r, r * p.e, p.x, 0, Math.PI * 2);
    c.fill();
  }
  // a creek winding across (a smooth curve in miles)
  c.strokeStyle = WATER;
  c.lineWidth = Math.max(1, s * 0.012);
  c.beginPath();
  for (let i = 0; i <= 160; i++) {
    const my = -30 + i * 0.375;
    const mx = -1.6 + Math.sin(my * 0.55) * 1.4 + Math.sin(my * 1.7 + 1) * 0.35;
    const [x, y] = mapToScreen(mx, my, s, cx, cy);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
  // section roads: one mile apart (the township-and-range grid); every 6th (township line) heavier
  const step = s < 9 ? 6 : 1;
  for (let gx = Math.floor(mx0 / step) * step; gx <= mx1 + step; gx += step) {
    const [x] = mapToScreen(gx, 0, s, cx, cy);
    const major = gx % 6 === 0;
    c.strokeStyle = major ? ROAD_MAJOR : ROAD;
    c.lineWidth = major ? Math.max(0.8, s * 0.016) : Math.max(0.5, s * 0.009);
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, ph);
    c.stroke();
  }
  for (let gy = Math.floor(my0 / step) * step; gy <= my1 + step; gy += step) {
    const [, y] = mapToScreen(0, gy, s, cx, cy);
    const major = gy % 6 === 0;
    c.strokeStyle = major ? ROAD_MAJOR : ROAD;
    c.lineWidth = major ? Math.max(0.8, s * 0.016) : Math.max(0.5, s * 0.009);
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(PT_W, y);
    c.stroke();
  }
  // a rail line on the diagonal (ties as dashes)
  {
    const [x0, y0] = mapToScreen(-20, 14, s, cx, cy);
    const [x1, y1] = mapToScreen(20, -9, s, cx, cy);
    c.strokeStyle = '#4A4744';
    c.lineWidth = Math.max(0.6, s * 0.008);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    if (s > 30) {
      c.setLineDash([1, Math.max(2, s * 0.03)]);
      c.lineWidth = Math.max(2, s * 0.03);
      c.stroke();
      c.setLineDash([]);
    }
  }
  // the farmstead as a map draws it: a shelterbelt (an L of woodland), building footprints in map grey
  // (house, barn, machine shed), round grain-bin footprints, a gravel drive out to the section road
  if (s > 30) {
    const a = smooth((s - 30) / 40);
    c.globalAlpha = a;
    const [fx, fy] = mapToScreen(FARM.x, FARM.y, s, cx, cy);
    const u = s / 100; // 1 u = 0.01 mile ≈ 16 m
    const [rx] = mapToScreen(0, 0, s, cx, cy);
    // the drive
    c.strokeStyle = '#3F423E';
    c.lineWidth = Math.max(0.8, 1.3 * u);
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(rx, fy + 2.2 * u);
    c.lineTo(fx - 3 * u, fy + 2.2 * u);
    c.stroke();
    // the shelterbelt: a soft-edged woodland L (map green), with a darker inner line of trees
    c.fillStyle = '#1F3A26';
    rrect(c, fx - 11 * u, fy - 12 * u, 24 * u, 4.2 * u, 1.6 * u);
    c.fill();
    rrect(c, fx - 11 * u, fy - 12 * u, 4.2 * u, 22 * u, 1.6 * u);
    c.fill();
    c.fillStyle = '#25472E';
    for (let k = 0; k < 14; k++) {
      c.beginPath();
      c.arc(fx - 9.5 * u + k * 1.65 * u, fy - 9.9 * u, 0.85 * u, 0, Math.PI * 2);
      c.arc(fx - 8.9 * u, fy - 9.9 * u + k * 1.4 * u, 0.85 * u, 0, Math.PI * 2);
      c.fill();
    }
    // the yard (a lighter mowed patch)
    c.fillStyle = '#232822';
    rrect(c, fx - 6.5 * u, fy - 7 * u, 17 * u, 13.5 * u, 1.2 * u);
    c.fill();
    // footprints: map grey with a hairline edge; house small, barn long, machine shed wide
    const foot = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = '#4C504B';
      c.fillRect(fx + x * u, fy + y * u, w * u, h * u);
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = Math.max(0.4, 0.18 * u);
      c.strokeRect(fx + x * u, fy + y * u, w * u, h * u);
    };
    foot(-5, -1.2, 3.4, 2.8);
    foot(1, -5.5, 4.6, 7.8);
    foot(-4.6, 3.2, 5.6, 2.4);
    // the house's lit window: someone's up (the only warm pixel on the map)
    c.fillStyle = MN.amber;
    c.globalAlpha = a * 0.85;
    c.fillRect(fx - 4.2 * u, fy - 0.5 * u, 0.7 * u, 0.6 * u);
    c.globalAlpha = a;
    // grain bins: three round footprints
    for (let k = 0; k < 3; k++) {
      c.fillStyle = '#5A5E59';
      c.beginPath();
      c.arc(fx + 7.2 * u, fy - 4.2 * u + k * 2.3 * u, 0.95 * u, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.45)';
      c.lineWidth = Math.max(0.4, 0.18 * u);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // road labels along the section roads (as a map prints them, small grey type riding the line)
  if (s > 60) {
    const a = smooth((s - 60) / 80);
    c.save();
    c.globalAlpha = a * 0.8;
    const [rx] = mapToScreen(0, 0, s, cx, cy);
    const [, ry] = mapToScreen(0, 0, s, cx, cy);
    c.font = `600 10.5px "${SANS}"`;
    c.fillStyle = '#9EA39A';
    c.textBaseline = 'middle';
    c.save();
    c.translate(rx - 7, Math.max(150, Math.min(ry - 50, FARM_SCREEN.y - 60)));
    c.rotate(-Math.PI / 2);
    c.textAlign = 'center';
    c.fillText(V2.maps.roadV, 0, 0);
    c.restore();
    if (ry > 120 && ry < ph - 60) {
      c.textAlign = 'center';
      c.fillText(V2.maps.roadH, PT_W * 0.78, ry - 8);
    }
    c.restore();
  }
  // the state label (fades as we zoom in), spaced caps like a printed map
  {
    const a = 1 - smooth((s - 9) / 16);
    if (a > 0.01) {
      c.save();
      c.globalAlpha = a * 0.75;
      const fr = fitText(c, V2.maps.state, { x: 30, y: ph * 0.36, w: 330, h: 60 }, { id: 'mini/v2/maps/state', family: SANS, weight: 650, maxSize: 30, minSize: 12, tracking: 0.42, align: 'center' });
      // a soft plate of the land's colour under the words: the section grid mustn't run through a state's name
      {
        const ys = fr.lines.map((l) => l.y);
        const hw = Math.max(...fr.lines.map((l) => l.w)) / 2 + 16;
        const y0 = Math.min(...ys) - 30;
        const y1 = Math.max(...ys) + 12;
        c.save();
        c.filter = 'blur(6px)';
        c.fillStyle = LAND;
        c.fillRect(PT_W / 2 - hw, y0, hw * 2, y1 - y0);
        c.restore();
      }
      c.fillStyle = '#9AA197';
      drawFitted(c, fr);
      setTrack(c, 0);
      c.restore();
    }
  }
  // the pin: dropped by Sable-mini (the orb's colours), bounces, then breathes; a pulse ring on landing
  if (t > tPin - 0.25) {
    const k = clamp01((t - (tPin - 0.25)) / 0.25);
    const drop = (1 - k) * (1 - k) * 160;
    const sq = Math.exp(-Math.max(0, t - tPin) / 0.09) * Math.sin(Math.max(0, t - tPin) * 40) * 0.18;
    const [fx, fy] = mapToScreen(FARM.x, FARM.y, s, cx, cy);
    const px = fx + 0.035 * s;
    const py = fy - 0.02 * s;
    // ring
    if (t > tPin) {
      const rk = clamp01((t - tPin) / 0.9);
      c.strokeStyle = rgba(MN.lilac, 0.7 * (1 - rk));
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(px, py, 8 + rk * 46, (8 + rk * 46) * 0.42, 0, 0, Math.PI * 2);
      c.stroke();
    }
    // shadow
    c.fillStyle = `rgba(0,0,0,${0.45 * k})`;
    c.beginPath();
    c.ellipse(px, py, 7, 2.6, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(px, py - drop);
    c.scale(1 + sq, 1 - sq);
    const g = c.createLinearGradient(0, -44, 0, 0);
    g.addColorStop(0, MN.lilac);
    g.addColorStop(1, MN.coral);
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-4, -10, -15, -18, -15, -30);
    c.arc(0, -30, 15, Math.PI, 0);
    c.bezierCurveTo(15, -18, 4, -10, 0, 0);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = MN.pearl;
    c.beginPath();
    c.arc(0, -30, 5.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // the scale bar
  {
    const len = s * 1;
    if (len > 20 && len < 300) {
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(22, SCALE_Y + 8);
      c.lineTo(22, SCALE_Y + 12);
      c.lineTo(22 + Math.min(len, 120), SCALE_Y + 12);
      c.lineTo(22 + Math.min(len, 120), SCALE_Y + 8);
      c.stroke();
      label(c, V2.maps.scale, 22, SCALE_Y, 60, { id: 'mini/v2/maps/scale', size: 11, weight: 600, color: 'rgba(255,255,255,0.75)' });
    }
  }
  // the search field (the query already typed) and the status bar
  {
    const g = c.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, 'rgba(10,12,11,0.85)');
    g.addColorStop(1, 'rgba(10,12,11,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, PT_W, 120);
    statusBar(c);
    rrect(c, 16, 54, 358, 44, 14);
    c.fillStyle = 'rgba(44,46,48,0.94)';
    c.fill();
    // magnifier
    c.strokeStyle = MN.uiGrey;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(38, 74, 6, 0, Math.PI * 2);
    c.moveTo(42.5, 78.5);
    c.lineTo(47, 83);
    c.stroke();
    label(c, V2.maps.search, 56, 76, 280, { id: 'mini/v2/maps/search', size: 17, weight: 500, color: MN.uiWhite });
  }
  // the place card pops up under the pin on "Dakota" (a floating card, so both aspects see it); the caption under it
  {
    const k = clamp01((t - (T.dakota - 0.1)) / 0.4);
    if (k > 0) {
      const e = easeOutBack(k, 1.3);
      const { y, h } = PLACE;
      c.save();
      c.globalAlpha = smooth(k * 2);
      c.translate(PT_W / 2, y);
      c.scale(0.9 + 0.1 * e, 0.9 + 0.1 * e);
      c.translate(-PT_W / 2, -y);
      // the little pointer up to the pin
      c.beginPath();
      c.moveTo(FARM_SCREEN.x - 9, y + 1);
      c.lineTo(FARM_SCREEN.x, y - 10);
      c.lineTo(FARM_SCREEN.x + 9, y + 1);
      c.fillStyle = 'rgba(30,31,33,0.97)';
      c.fill();
      rrect(c, 16, y, 358, h, 20);
      c.shadowColor = 'rgba(0,0,0,0.6)';
      c.shadowBlur = 24;
      c.fill();
      c.shadowColor = 'transparent';
      label(c, V2.maps.place, 32, y + 30, 300, { id: 'mini/v2/maps/place', size: 22, weight: 700, color: MN.uiWhite });
      label(c, V2.maps.placeSub, 32, y + 58, 326, { id: 'mini/v2/maps/placeSub', size: 14, weight: 450, color: MN.uiGrey });
      label(c, V2.maps.placeRow, 32, y + 82, 326, { id: 'mini/v2/maps/placeRow', size: 14, weight: 450, color: 'rgba(245,245,247,0.85)' });
      c.restore();
    }
    const kc = clamp01((t - (T.dakota + 0.25)) / 0.4);
    captionCard(c, V2.maps.caption, { x: 16, y: PLACE.y + PLACE.h + 12, w: 358, h: 62 }, kc, { id: 'mini/v2/maps/caption' });
  }
  c.restore();
}

// ---------------------------------------------------------------- cards
type Suit = 'spade' | 'heart' | 'diamond' | 'club';
const RED = '#C8243A';
const INK = '#16161A';

function suitPath(c: C2, suit: Suit, x: number, y: number, s: number) {
  // unit glyphs about 1×1 centred on (x, y), scaled by s
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  if (suit === 'heart') {
    c.moveTo(0, 0.42);
    c.bezierCurveTo(-0.62, -0.02, -0.52, -0.5, -0.24, -0.5);
    c.bezierCurveTo(-0.08, -0.5, 0, -0.36, 0, -0.26);
    c.bezierCurveTo(0, -0.36, 0.08, -0.5, 0.24, -0.5);
    c.bezierCurveTo(0.52, -0.5, 0.62, -0.02, 0, 0.42);
  } else if (suit === 'diamond') {
    c.moveTo(0, -0.52);
    c.quadraticCurveTo(0.18, -0.2, 0.38, 0);
    c.quadraticCurveTo(0.18, 0.2, 0, 0.52);
    c.quadraticCurveTo(-0.18, 0.2, -0.38, 0);
    c.quadraticCurveTo(-0.18, -0.2, 0, -0.52);
  } else if (suit === 'spade') {
    c.moveTo(0, -0.52);
    c.bezierCurveTo(0.12, -0.3, 0.58, -0.08, 0.5, 0.18);
    c.bezierCurveTo(0.44, 0.36, 0.16, 0.36, 0.05, 0.2);
    c.quadraticCurveTo(0.08, 0.4, 0.2, 0.5);
    c.lineTo(-0.2, 0.5);
    c.quadraticCurveTo(-0.08, 0.4, -0.05, 0.2);
    c.bezierCurveTo(-0.16, 0.36, -0.44, 0.36, -0.5, 0.18);
    c.bezierCurveTo(-0.58, -0.08, -0.12, -0.3, 0, -0.52);
  } else {
    c.arc(0, -0.24, 0.22, 0, Math.PI * 2);
    c.moveTo(-0.22 + 0.22, 0.06);
    c.arc(-0.24, 0.08, 0.22, 0, Math.PI * 2);
    c.moveTo(0.46, 0.08);
    c.arc(0.24, 0.08, 0.22, 0, Math.PI * 2);
    c.moveTo(0.06, 0);
    c.lineTo(0.06, 0.1);
    c.quadraticCurveTo(0.1, 0.4, 0.2, 0.5);
    c.lineTo(-0.2, 0.5);
    c.quadraticCurveTo(-0.1, 0.4, -0.06, 0.1);
    c.lineTo(-0.06, 0);
  }
  c.fill();
  c.restore();
}

/** one playing card (face or back), centred at (x, y), w × h points, rotated `rot`, flipped by `flip` (0 = back, 1 = face) */
function card(c: C2, x: number, y: number, w: number, h: number, rot: number, flip: number, rank: string, suit: Suit, id: string) {
  const f = Math.cos(flip * Math.PI); // 1 → back, −1 → face
  const face = f < 0;
  const sx = Math.max(0.02, Math.abs(f));
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(sx, 1);
  // shadow + stock
  c.shadowColor = 'rgba(0,0,0,0.5)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 4;
  rrect(c, -w / 2, -h / 2, w, h, w * 0.08);
  c.fillStyle = face ? '#F7F4EC' : '#2A1F44';
  c.fill();
  c.shadowColor = 'transparent';
  if (face) {
    const col = suit === 'heart' || suit === 'diamond' ? RED : INK;
    c.fillStyle = col;
    label(c, rank, -w / 2 + w * 0.13, -h / 2 + h * 0.11, w * 0.3, { id: `${id}/rank`, size: w * 0.2, weight: 700, color: col, align: 'center' });
    suitPath(c, suit, -w / 2 + w * 0.13, -h / 2 + h * 0.23, w * 0.13);
    c.save();
    c.rotate(Math.PI);
    label(c, rank, -w / 2 + w * 0.13, -h / 2 + h * 0.11, w * 0.3, { id: `${id}/rank2`, size: w * 0.2, weight: 700, color: col, align: 'center' });
    suitPath(c, suit, -w / 2 + w * 0.13, -h / 2 + h * 0.23, w * 0.13);
    c.restore();
    c.fillStyle = col;
    suitPath(c, suit, 0, 0, w * 0.46);
  } else {
    // the back: a fine lilac lattice inside a border, the orb at its centre
    c.save();
    rrect(c, -w / 2 + w * 0.07, -h / 2 + w * 0.07, w * 0.86, h - w * 0.14, w * 0.05);
    c.clip();
    c.strokeStyle = 'rgba(199,166,255,0.55)';
    c.lineWidth = 0.6;
    for (let i = -20; i <= 20; i++) {
      c.beginPath();
      c.moveTo(i * w * 0.08 - h, -h);
      c.lineTo(i * w * 0.08 + h, h);
      c.moveTo(i * w * 0.08 + h, -h);
      c.lineTo(i * w * 0.08 - h, h);
      c.stroke();
    }
    c.restore();
    orbIcon(c, 0, 0, w * 0.16, 0);
  }
  c.restore();
}

export function drawCards(c: C2, t: number, T: V2Times) {
  c.save();
  const ph = PT_H;
  // the felt: deep green, lit from the top, with a woven nap
  const g = c.createRadialGradient(PT_W / 2, ph * 0.38, 20, PT_W / 2, ph * 0.45, ph * 0.75);
  g.addColorStop(0, '#1C5A3E');
  g.addColorStop(0.6, '#0F3524');
  g.addColorStop(1, '#071A12');
  c.fillStyle = g;
  c.fillRect(0, 0, PT_W, ph);
  c.globalAlpha = 0.07;
  for (let i = 0; i < 900; i++) {
    const x = hash(i * 1.7) * PT_W;
    const y = hash(i * 2.9 + 1) * ph;
    c.strokeStyle = hash(i) > 0.5 ? '#FFFFFF' : '#000000';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 2 + hash(i * 4.1) * 3, y + (hash(i * 5.3) - 0.5) * 2);
    c.stroke();
  }
  c.globalAlpha = 1;
  // the table's printed arc
  c.strokeStyle = 'rgba(232,178,58,0.35)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(PT_W / 2, ph * 0.2, 250, 230, 0, 0.18 * Math.PI, 0.82 * Math.PI);
  c.stroke();

  statusBar(c);
  label(c, V2.cards.app, PT_W / 2, 66, 200, { id: 'mini/v2/cards/app', size: 17, weight: 700, color: MN.uiWhite, align: 'center' });
  label(c, V2.cards.table, PT_W / 2, 88, 300, { id: 'mini/v2/cards/table', size: 12.5, weight: 500, color: 'rgba(255,255,255,0.6)', align: 'center' });

  // the streak: one pill per hand won, the newest lights on "cards"
  const hands = V2.cards.hands;
  const won = t >= T.cards ? hands.length : hands.length - 1;
  label(c, V2.cards.streak, PT_W / 2, CL.streak, 200, { id: 'mini/v2/cards/streak', size: 11, weight: 700, color: 'rgba(232,178,58,0.9)', align: 'center', tracking: 0.1 });
  const pw = 62;
  const pgap = 6;
  const px0 = (PT_W - (hands.length * pw + (hands.length - 1) * pgap)) / 2;
  hands.forEach((hv, i) => {
    const on = i < won;
    const isNew = i === hands.length - 1 && t >= T.cards;
    const pop = isNew ? easeOutBack(clamp01((t - T.cards) / 0.3), 2) : 1;
    const x = px0 + i * (pw + pgap);
    c.save();
    c.translate(x + pw / 2, CL.streak + 26);
    c.scale(pop, pop);
    rrect(c, -pw / 2, -13, pw, 26, 13);
    c.fillStyle = on ? (isNew ? MN.glassGold : 'rgba(232,178,58,0.28)') : 'rgba(255,255,255,0.07)';
    c.fill();
    label(c, hv, 0, 1, pw - 10, { id: 'mini/v2/cards/hand', size: 12.5, weight: 700, color: on ? (isNew ? '#2A1A00' : '#F3D98C') : 'rgba(255,255,255,0.3)', align: 'center' });
    c.restore();
  });

  // the hand: four aces and a seven, face down until "win", then flipping one after another
  const ranks: [string, Suit][] = [
    ['A', 'spade'],
    ['A', 'heart'],
    ['A', 'club'],
    ['A', 'diamond'],
    ['7', 'spade'],
  ];
  const cy = CL.cards;
  const cw = 92;
  const chh = 132;
  const shake = haptic(t, T.win + 0.3, 2.5);
  ranks.forEach(([r, su], i) => {
    const a = (i - 2) * 0.16;
    const fx = PT_W / 2 + Math.sin(a) * 300 * 0.62 + shake;
    const fy = cy + (1 - Math.cos(a)) * 300 * 0.62;
    const fl = smooth(clamp01((t - (T.win - 0.15 + i * FLIP_GAP)) / 0.18));
    const lift = i < 4 ? smooth(clamp01((t - (T.win + 0.35)) / 0.25)) * 14 : 0;
    card(c, fx, fy - lift, cw, chh, a, fl, r, su, `mini/v2/cards/card${i}`);
  });

  // YOU WIN, and the winnings
  {
    const k = clamp01((t - (T.win + 0.3)) / 0.3);
    if (k > 0) {
      const e = easeOutBack(k, 2.2);
      c.save();
      c.translate(PT_W / 2, CL.win);
      c.scale(e, e);
      c.shadowColor = 'rgba(232,178,58,0.8)';
      c.shadowBlur = 24;
      label(c, V2.cards.win, 0, 0, 300, { id: 'mini/v2/cards/win', size: 46, weight: 900, color: '#FFE7A3', align: 'center', tracking: 0.02 });
      c.shadowBlur = 0;
      c.shadowColor = 'transparent';
      label(c, hands[hands.length - 1], 0, 40, 260, { id: 'mini/v2/cards/winnings', size: 26, weight: 800, color: MN.chip, align: 'center' });
      c.restore();
    }
  }
  // the balance, counting up from the previous total to the new one after the win
  {
    const k = smooth(clamp01((t - (T.win + 0.4)) / 0.9));
    const v = Math.round(lerp(23800 - 12400, 23800, k) / 100) * 100;
    rrect(c, 24, CL.balance, 342, 50, 16);
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.fill();
    label(c, V2.cards.balance, 44, CL.balance + 25, 140, { id: 'mini/v2/cards/balance', size: 12, weight: 700, color: 'rgba(255,255,255,0.6)', tracking: 0.08 });
    label(c, `$${v.toLocaleString('en-US')}`, 346, CL.balance + 25, 200, { id: 'mini/v2/cards/balanceValue', size: 22, weight: 800, color: MN.uiWhite, align: 'right' });
  }
  // Sable-mini's bubble and the caption
  {
    const kb = clamp01((t - (T.cards - 0.1)) / 0.3);
    if (kb > 0) {
      c.save();
      c.globalAlpha = smooth(kb);
      const by = CL.bubble + (1 - easeOutBack(kb)) * 10;
      orbIcon(c, 36, by + 18, 12, t);
      rrect(c, 56, by, 230, 36, 18);
      c.fillStyle = 'rgba(58,52,74,0.95)';
      c.fill();
      label(c, V2.cards.bubble, 72, by + 18, 200, { id: 'mini/v2/cards/bubble', size: 15, weight: 500, color: MN.uiWhite });
      c.restore();
    }
    const kc = clamp01((t - (T.let + 0.15)) / 0.35);
    captionCard(c, V2.cards.caption, { x: 16, y: CL.caption, w: 200, h: 92 }, kc, { id: 'mini/v2/cards/caption' });
  }
  c.restore();
}
